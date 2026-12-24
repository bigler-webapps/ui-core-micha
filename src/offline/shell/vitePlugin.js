/*
 * Build helper: names the parts of the app for the offline worker. It is a plain Vite plugin
 * object (no import of vite, no dependency) that runs only in `vite build`.
 *
 * It adds one JSON block to every built html page:
 *
 *   <script id="ucm-offline-manifest" type="application/json">
 *     {"v":1,"build":"lq3k9x1a-3f2a9c","parts":["/static/assets/index-AbCd.js", ...],"notOwn":["/admin/","/media/"]}
 *   </script>
 *
 * Format (version 1)
 * - v: always 1. A worker ignores a block with another number.
 * - build: 1 to 64 characters of A-Z a-z 0-9 _ -. A new build is a new saved version; the worker
 *   detects it from the page the server serves, never from a new worker file.
 * - parts: URL paths, each starting with a single "/", in the canonical form of `new URL(p).pathname`
 *   (percent-encoded), no query, no "#", never /api, /api/... or /__ucm-offline__/... (the plugin
 *   throws instead of naming them). At most 5000 (the plugin throws above). Every file the build
 *   emitted (scripts, styles, fonts, images; no .map, no .html) plus the `include` paths. The worker
 *   fetches them without credentials and saves nothing else.
 * - notOwn: path prefixes that are not the app's own (API, admin, files, downloads). A navigation to
 *   them is never answered with the saved app. The worker always treats /api/ and /static/ as not
 *   its own in addition.
 *
 * The app check verifies that every named part exists in the build output.
 * Parts outside the bundle (files of the public folder) must be listed in `include`; give them a
 * name that changes with their content, because a saved version is only renewed per build.
 */

const DEFAULT_EXCLUDE = [/\.map$/i, /\.html?$/i, /^\/[^?#]*\/\.vite\//];
const BUILD_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

const MAX_PARTS = 5000;
// The worker never saves these: `/api`, `/api/...`, `/__ucm-offline__` and `/__ucm-offline__/...`.
const isReservedPath = (path) => /^\/(api|__ucm-offline__)(\/|$)/.test(path);

const canonicalPath =(path) => new URL(path, 'http://offline.invalid').pathname;

const hashOf = (text) => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
};

const matches = (rule, path) => (typeof rule === 'string' ? rule === path : rule.test(path));

/**
 * Creates the Vite plugin that writes the offline manifest block into the built pages.
 *
 * @param {object} [options]
 * @param {string[]} [options.include] Extra part paths that are not in the bundle, e.g. `/static/icon-192.png`.
 * @param {Array<string|RegExp>} [options.exclude] Part paths to leave out: a string must equal the path,
 *   a RegExp is tested against it. `.map` and `.html` files are always left out.
 * @param {string[]} [options.notOwn] Path prefixes that are not the app's own. Defaults to
 *   `['/admin/', '/media/']`; give the full list when the app has other server addresses (downloads, files).
 * @param {string} [options.build] Build name (see format). Defaults to the build time plus a hash of the parts.
 * @param {string} [options.base] Public base of the built files, e.g. `/static/`. Defaults to Vite's `base`,
 *   which must then be an absolute path.
 * @returns {{ name: string, apply: 'build', configResolved: Function, buildStart: Function, transformIndexHtml: object }}
 */
export function offlineManifestPlugin({ include = [], exclude = [], notOwn = ['/admin/', '/media/'], build, base } = {}) {
  let resolvedBase = base;
  let startedAt = '';

  const baseOf = () => {
    const value = resolvedBase;
    if (typeof value !== 'string' || !/^\/[^?#]*$/.test(value)) {
      throw new Error('ucm offline manifest: the base must be an absolute path such as "/static/"; pass the `base` option.');
    }
    return value.endsWith('/') ? value : `${value}/`;
  };

  return {
    name: 'ucm-offline-manifest',
    apply: 'build',
    configResolved(config) {
      if (resolvedBase === undefined) resolvedBase = config.base;
    },
    buildStart() {
      startedAt = Date.now().toString(36);
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        if (!context || !context.bundle) return html;
        const prefix = baseOf();
        const rules = DEFAULT_EXCLUDE.concat(exclude);
        const emitted = Object.keys(context.bundle).map((fileName) => canonicalPath(prefix + fileName));
        const extra = include.map((path) => {
          if (typeof path !== 'string' || path.charAt(0) !== '/' || path.charAt(1) === '/') {
            throw new Error(`ucm offline manifest: include paths must start with a single "/": ${String(path)}`);
          }
          return canonicalPath(path);
        });
        if (!Array.isArray(notOwn) || !notOwn.every((entry) => typeof entry === 'string' && entry.charAt(0) === '/')) {
          throw new Error('ucm offline manifest: every notOwn entry must be a string that starts with "/".');
        }
        const parts = Array.from(new Set(emitted.concat(extra)))
          .filter((path) => !rules.some((rule) => matches(rule, path)))
          .sort();
        if (!parts.length) throw new Error('ucm offline manifest: the build has no parts to name.');
        if (parts.length > MAX_PARTS) throw new Error(`ucm offline manifest: the build has ${parts.length} parts; the worker ignores more than ${MAX_PARTS}.`);
        const reserved = parts.find(isReservedPath);
        if (reserved) throw new Error(`ucm offline manifest: the part ${reserved} is below /api/ or /__ucm-offline__/, which the worker never saves.`);
        const name = build || `${startedAt || Date.now().toString(36)}-${hashOf(parts.join('\n'))}`;
        if (!BUILD_PATTERN.test(name)) throw new Error('ucm offline manifest: the build name may use only A-Z a-z 0-9 _ - (at most 64).');
        const manifest = { v: 1, build: name, parts, notOwn };
        return {
          html,
          tags: [{
            tag: 'script',
            attrs: { id: 'ucm-offline-manifest', type: 'application/json' },
            // "<" is escaped so the data can never end its own block.
            children: JSON.stringify(manifest).replace(/</g, '\\u003c'),
            injectTo: 'head-prepend',
          }],
        };
      },
    },
  };
}
