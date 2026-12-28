import axios from "axios";
import i18next from "i18next";
import { CSRF_URL } from "./authConfig";
import { requestReauth } from "./reauth";
import { extractAuthSignal, isNotAuthenticatedSignal, readReauthWays } from "./reauthWays";
import { reportOfflineAccountEnded } from "../offline/data/sessionHook";

const apiClient = axios.create({
  withCredentials: true,
  xsrfCookieName: "csrftoken",
  xsrfHeaderName: "X-CSRFToken",
});

apiClient.interceptors.request.use((config) => {
  const language = i18next?.isInitialized ? i18next.language : null;
  if (language) {
    config.headers = { ...config.headers, 'Accept-Language': language };
  }
  return config;
});

let redirectingToLogin = false;

function isBrowser() {
  return typeof window !== "undefined";
}

// Routen, die OHNE Login funktionieren müssen. Library-eigene Pfade sind eingefroren
// und können nicht entfernt werden — sonst würde z. B. `removePublicPath("/login")`
// auf der Login-Page selbst einen Redirect-Loop auslösen.
const BUILTIN_PUBLIC_PATHS = Object.freeze([
  "/login",
  "/signup",
  "/reset-request-password",
  "/invite",                 // /invite/:uid/:token
  "/reset",                  // /reset/:uid/:token
  "/welcome",
]);

const CONSUMER_PUBLIC_PATHS = new Set();

/**
 * Register an additional public path so a 401 on that route does not auto-redirect
 * to `/login`. Typical use: a public landing on `/` in an otherwise authenticated app.
 *
 * Accepts a `string` (matched like the builtins: exact for "/", prefix otherwise) or
 * a `RegExp` (AUTH-5) for consumers whose public area includes a dynamic segment —
 * e.g. `/<slug>`, `/<slug>/team` — that no finite set of string prefixes can describe.
 *
 * A `RegExp` is tested via `.test()` against `window.location.pathname` ONLY — never
 * against the query string or fragment. Anchor it (`^…$`): this library does not add
 * anchors for you, and an unanchored pattern like `/team` also matches `/admin/team`,
 * silently suppressing the redirect somewhere it's still needed. That failure is
 * invisible until someone opens the over-matched page anonymously and lands on a
 * blank error instead of `/login` — so test the non-matching direction too, not just
 * the intended match.
 *
 * MUST be called before the AuthProvider mounts (i.e. before `ReactDOM.render`).
 * Calling it later won't help the bootstrap probe which fires on AuthProvider mount.
 */
export function addPublicPath(path) {
  if (typeof path === "string" && path) {
    CONSUMER_PUBLIC_PATHS.add(path);
  } else if (path instanceof RegExp) {
    CONSUMER_PUBLIC_PATHS.add(path);
  }
}

/**
 * Remove a consumer-added public path. Library-internal paths are protected.
 *
 * For a `RegExp` entry, removal is by object identity (`Set.delete` uses SameValueZero
 * equality) — pass the exact same `RegExp` instance `addPublicPath` was given, not a
 * new literal that merely looks the same. Two `/^\/team$/` literals are not equal.
 */
export function removePublicPath(path) {
  CONSUMER_PUBLIC_PATHS.delete(path);
}

function isPublicSitePath(pathname) {
  return pathname === "/sites" || pathname.startsWith("/sites/");
}

// Match rule: a RegExp entry is tested against pathname only (AUTH-5). A string entry
// of exactly "/" requires strict equality (avoids matching every path with
// startsWith); other string entries keep the looser prefix match so dynamic routes
// like /invite/:uid/:token still work.
function matchesPublicPath(pathname, entry) {
  if (entry instanceof RegExp) {
    // `g`/`y` flags make `.test()` stateful (`lastIndex` advances on match), which would
    // make the same pathname alternate matched/unmatched across calls to this
    // long-lived, module-scoped RegExp — a redirect that only fires every other time.
    // Reset before every test so a consumer's flags can't leak state across calls.
    entry.lastIndex = 0;
    return entry.test(pathname);
  }
  if (entry === "/") return pathname === "/";
  return pathname.startsWith(entry);
}

function redirectToLoginOnce() {
  if (!isBrowser()) return;

  const currentPath = window.location.pathname;

  const isPublicPage =
    isPublicSitePath(currentPath) ||
    BUILTIN_PUBLIC_PATHS.some((path) => matchesPublicPath(currentPath, path)) ||
    Array.from(CONSUMER_PUBLIC_PATHS).some((path) => matchesPublicPath(currentPath, path));

  // Wenn ja: NICHT weiterleiten. Der 401 Fehler wird an die Komponente durchgereicht.
  if (isPublicPage) return;

  if (redirectingToLogin) return;
  
  redirectingToLogin = true;
  
  // Wir speichern die aktuelle Seite, um nach dem Login zurückzukehren
  // (außer wir sind schon auf Login)
  if (!currentPath.startsWith("/login")) {
      // Optional: ?next=... Logik
      // window.location.assign(`/login?next=${encodeURIComponent(currentPath)}`);
      window.location.assign("/login");
  } else {
      window.location.assign("/login");
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status ?? null;
    const data = error?.response?.data ?? {};
    const isAuthStatus = status === 401 || status === 403;
    const isNotAuthenticated = isNotAuthenticatedSignal(extractAuthSignal(data));

    // Reauthentication gate: allauth returns 401 + flows naming the ways to confirm again when the session is stale
    // before a sensitive operation (e.g. adding a passkey). Show the dialog with those ways, wait for it, then repeat
    // the request once with the same content. The dialog's own calls opt out (`skipReauth`), or they would wait for
    // themselves. `readReauthWays` holds the rule that tells a request to confirm from a signed-out session.
    const ways = error.config?.skipReauth ? null : readReauthWays(status, data);
    const needsReauth = ways !== null;

    if (needsReauth && !error.config?._reauthRetried) {
      try {
        await requestReauth(ways);
      } catch {
        // Cancelled: nothing was changed and the caller shows no error for it.
        error.reauthCancelled = true;
        return Promise.reject(error);
      }
      return apiClient({ ...error.config, _reauthRetried: true });
    }

    // Per-request opt-out: bootstrap probes (e.g. fetchCurrentUser on app start)
    // expect to handle 401 silently and must not trigger a redirect-on-mount.
    // Carried as an axios config property, so it never travels to the backend
    // (would otherwise trigger a CORS preflight on cross-origin requests).
    const skipRedirect = error?.config?.skipAuthRedirect === true;

    if (isAuthStatus && isNotAuthenticated && !needsReauth) {
      // The server says the session is not authenticated: whatever is saved on the device for the account goes.
      // A network error, a timeout, a 5xx and a 403 without this signal (permission, CSRF) never get here.
      void reportOfflineAccountEnded();
      if (!skipRedirect) redirectToLoginOnce();
    }
    return Promise.reject(error);
  }
);

function getCookie(name) {
  if (!isBrowser() || !document.cookie) return null;
  const xsrfCookies = document.cookie.split(';')
    .map(c => c.trim())
    .filter(c => c.startsWith(name + '='));
  if (xsrfCookies.length === 0) return null;
  return decodeURIComponent(xsrfCookies[0].split('=')[1]);
}

export async function ensureCsrfToken() {
  if (getCookie("csrftoken")) {
      return;
  }
  try {
    await apiClient.get(CSRF_URL);
  } catch (err) {
    console.warn("CSRF Initialization failed", err);
  }
}

export default apiClient;
