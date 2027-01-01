# Changelog

## 5.27.0 - 2027-01-01

- UCM-BILL-27 (cart and checkout for webshops). New entry `@micha.bigler/ui-core-micha/shop`: a cart that survives a reload, its drawer and header button, a one-page order form and the page after the payment. The app passes the functions that talk to its server and describes its fields; all amounts come from the server. New texts `Shop.*` in `de`, `de_informal`, `en`, `fr`, `sw`, also exported as `shopTranslations` from the package root. Nothing else changes for apps that do not import the entry. Preview: `/?fixture=gu-form#shop`. Contract: see "Shop: cart and checkout" in the README.

## 5.26.0 - 2027-01-01

- UCM-CHAT-29 (chat permissions view only, and opened by the app). `ChatWorkspace` takes `chatPermissionsReadOnly` (default false): the permissions window shows the current permissions of the server, all locked, with one button that closes it; no unsaved selection is shown and nothing is sent. It is display only; the server decides what may be changed. `chatPermissionsRequest` (`{ id, chatId }`) opens the window of the current chat from the app's own control, once per `id`, and `onChatPermissionsRequestHandled({ id, opened })` answers; the focus returns to the element that had it. A chat other than the current one, a chat without settings, an archived chat and `hideChatPermissions` are answered `opened: false`. `ChatGroupGrants` takes `readOnly`, `openRequest` (`{ id }`) and `onOpenRequestHandled({ id, opened })`. Preview: `?fixture=readonly` of `#chat-grants-propose`. Apps have nothing to do; without the new props everything stays as before.
- UCM-CHART-19 (an empty series in a scatter chart). A `ScatterChart` series with `data` missing or empty no longer blanks the page. It is neither drawn nor listed in the legend, the other series keep their colours, and it appears once points arrive. A scatter chart without any point shows its axes only, without the library's English "No data to display"; a text set in `slotProps.noDataOverlay` still shows. Apps have nothing to do.
- UCM-PRIM-3 (the bottom bar on phones). The default layer of `MobileBottomNav` is now the app bar layer (`theme.zIndex.appBar`, before: drawer + 2), so an open drawer and its backdrop lie above the bar. Apps that use the default now get the bar below open drawers; an app that needs the old layer sets `zIndex`.
- UCM-AUTH-31 (account without a password). The text `MyAccount.PASSWORD_GOOGLE_ONLY` no longer names Google, in `de`, `en`, `fr` and `sw`; the key is unchanged. Apps have nothing to do.
- UCM-TEST-4 (tree-shaking test). The test has more time and removes its temporary folder with retries; no assertion changed. Apps have nothing to do.

## 5.25.0 - 2026-12-31

- UCM-AUTH-32 (sign-in that could not be checked). Until now every failure of the first question "who is signed in" counted as nobody signed in, so a used-up request limit, a server error or a missing network showed a signed-in person the sign-in form. Now only **401 or 403** mean signed out. Every other failure means **not known**: `user` stays `null`, and the shared sign-in page shows «Gerade nicht erreichbar», or «Zu viele Anfragen» for 429, with «Nochmals versuchen» (once per press) and «Anmelden» to the form. A form in use and the page after a recovery link, a provider return, a saved password or a deleted account are not replaced. After a successful new attempt the person reaches `?next=`, otherwise the router state `from`, otherwise `/`. New values of `AuthContext`: `sessionUnchecked`, `recheckSession`. New texts in `de`, `en`, `fr`, `sw`: `Auth.SESSION_*`.
  - **For app tests:** a test that lets the current-user question fail with a general error (no `response.status`) and expects the sign-in form now gets the message. Let it answer 401 or 403 instead. `checkKitIntegration` does this itself; apps change nothing for it.

## 5.24.1 - 2026-12-29

- UCM-CHAT-43 (the speaker stands in the last line of the answer). The control for reading an answer aloud had a row of its own below the answer and left large gaps in the thread. It now stands at the right end of the last line; in a full line the last word wraps together with it. After a table, code or a quote it stands right below; with sources it stands at the right end of the sources row. While reading it is only the stop sign, without a word; its accessible name and its touch size are unchanged. The text `Chat.readAloudStopLabel` is gone. Apps have nothing to do.

## 5.24.0 - 2026-12-28

- UCM-NOTIF-20 (push on this device ends with the sign-out). Until now the browser subscription outlived the sign-out: the messages of the previous account kept arriving, with a preview, and the next person got «already associated with another account» and could not stop them. Now, in every app with `AuthProvider`: **signing out** removes the device from the account (while the session still exists), drops the browser subscription and closes the messages of the app that are still shown; a failure or a missing answer of any step is ignored without a message, every step is limited in time, and the request that ends the session starts at most two seconds after the sign-out (the browser steps need no network and no service worker; `navigator.serviceWorker.getRegistration()` is asked, never `ready`). **The same person signing in again** gets push back without a question if it was on for this account at the sign-out and the browser still allows it; it opens no permission question and changes no choice of the account (a choice switched off meanwhile stays off); without a network the next start tries again; a refusal of the browser leaves push off. **Another person signing in** on a device that still holds a subscription of somebody else ends that subscription at once (decided only by a successful list of the server) and closes the shown messages; the pages of the settings and of the onboarding show the new state at once. **An expired session without a sign-out** changes nothing. A device without a push subscription and without a kept number makes no additional request. Switching push on and getting `409` (the subscription belongs to another account) drops the old subscription and tries once more with a new one; the conflict message shows only if that fails too. The onboarding step uses the shared sequence instead of its own copy. The deletion of an account keeps nothing (`logout({ accountDeleted: true })`). No server change, no new export that apps need, the look and texts are unchanged.
  - What the browser keeps after a sign-out, for the privacy statements of the apps: `localStorage` key `ucm-push-resume-account`, content the internal number (id) of the account, only if push was on for it at the sign-out. It is removed when push is on again or is switched off on this device, when another account signs in, when the browser refuses or the choice was switched off, and when the account is deleted. No name, address or subscription data.

## 5.23.0 - 2026-12-28

- UCM-CHAT-42 (reading an answer aloud with the voice of the device). In every app with the shared chat, a speaker stands below every finished answer with text, in one row with the sources entry. A click reads this answer and the control becomes «Stoppen» (accent colour); a click on it ends the reading, the next click starts from the beginning. Reading never starts by itself and ends when another answer starts, when a dictation starts (before the microphone opens), on a change of chat, when the chat closes, on sign-out and when the page is left; scrolling, new messages and older answers loading do not end it. Answers that are being written, interrupted, failed or cancelled have no speaker; archived and read-only chats have it. Only voices that the browser says work on the device (`localService === true`) are used, so no text goes to a server; natural voices come before the old synthetic ones of Apple, then the usual region (de-DE, en-GB, fr-FR, sw-KE), then the default of the device. The language of the answer decides (recognised in the browser for German, English, French and Swahili, no new dependency); a text too short to tell uses the language of the app; a longer text in another language has no speaker. Without a fitting voice, or in a browser that cannot speak, the answer looks as before; late voices are picked up as soon as the browser has them. What is read is what is seen (headings, paragraphs, lists, tables, link texts; a protected passage as its visible mark; no Markdown signs, placeholder, link addresses or sources), sentence by sentence so that a long answer is read to its end. A failure, also a reading that never began, shows «Vorlesen hat nicht geklappt.» beside the speaker (announced) and a new click tries again. Texts in `de`, `en`, `fr`, `sw`: `Chat.readAloud`, `Chat.readAloudStop`, `Chat.readAloudStopLabel`, `Chat.readAloudFailed`. No switch and no property; new registry entries `ChatThread.actions`, `ReadAloudControl.action`, `ReadAloudControl.active`, `ReadAloudControl.failed`. Preview: `?fixture=read-aloud-idle`, `read-aloud-reading`, `read-aloud-no-voice`, `read-aloud-failed` of `#chat-surface`.

## 5.22.0 - 2026-12-28

- UCM-AUTH-30 (confirming again with a password or a code). When the server asks to confirm again before a sensitive change, every app now shows the dialog «Bestätige, dass du es bist». It offers the ways the server names for the account: the password; a code by mail (for accounts without a password, sent only after «Code senden», to the address of the account if it is among the recipients, otherwise the first); the authenticator app (a recovery code also works); a passkey; for an account with recovery codes and no authenticator app, a recovery code as its own way. Works with the present and the next server version. After confirming, the change is carried out once, without a further step; «Abbrechen» or Escape leaves everything as it was (typed values kept) and shows no error message. Wrong password or code marks the field; a code that is no longer valid is emptied and «Neuen Code senden» is named; too many attempts say to try later. An account with no way to confirm is told so. Before the page leaves for Google or Microsoft to connect an account, it asks `GET /api/users/reauthentication/` and shows the dialog first on a 401 with ways; any other answer lets the page go on as before. Texts in `de`, `en`, `fr`, `sw`: new `Auth.REAUTH_*` keys (`Auth.REAUTH_TITLE`, `Auth.REAUTH_SUBTITLE` and `Auth.REAUTH_FAILED` reworded) and `Auth.RECOVERY_REQUEST_ALREADY_DECIDED`. `ReauthModal` takes an optional `accountEmail` prop; no new public export. Preview: scenes `bestaetigen`, `bestaetigenfalsch`, `bestaetigenmail`, `bestaetigencode`, `bestaetigencodefalsch`, `bestaetigenapp`, `bestaetigenohne` of `?fixture=<scene>#account-self`.

## 5.21.3 - 2026-12-28

- UCM-DEPS-1 (dependency updates). The runtime dependency `@fontsource/dm-sans` now accepts 5 or 6 (`^5.3.0 || ^6.0.0`); 6 ships WOFF2 only, no `.woff`, and `400.css` has an additional `extra` font face; the imported `400/500/600.css` entry points stay. Peer ranges unchanged. Tooling updates: `@mui/x-charts` 8.29.7, `@vitejs/plugin-react` 6.4.0, `i18next` 27.2.16, `react-i18next` 18.0.4, `typescript` 7.1.2, `vite` 8.4.6, `jsdom` 31.3.0; CI and publish use Node 26.15.1 and pnpm 12.31.0. No new export, no changed component behaviour.

## 5.21.2 - 2026-12-28

- UCM-AUTH-29 (a late start-up answer must not undo a sign-in or a sign-out). `AuthProvider` now counts the sign-ins and sign-outs of the window. An answer about the current user that was requested before a later sign-in or sign-out (separate start-up requests, combined `bootstrap` request, `refreshUser`; a user, nobody, a 401/403 or a failed request) no longer changes who is signed in, reports nothing to the offline part, and applies no notification seed or bootstrap extensions. The sign-in methods of a combined answer are still applied and `loading` ends as before. A failed combined request still falls back to the separate requests, which count as current when sent after the sign-in. No new export, no changed context value.

## 5.21.1 - 2026-12-27

- UCM-AUTH-28 (texts for two new refusals of the server core). Added in `de`, `en`, `fr`, `sw`: `Auth.OWN_RECOVERY_REQUEST` (nobody decides the own recovery request, dcm 5.15.2) and `Auth.OWN_ACCOUNT_DEACTIVATION` (nobody sets the own account inactive, dcm 5.15.1). Until now the English detail of the server appeared. No new export, no changed behaviour.

## 5.21.0 - 2026-12-27

The subscription page says that a renewal failed, until when the access lasts, and what to do.

- A running subscription whose `me.purchases` entry has `renewal_failed_at` shows «Zahlung fehlgeschlagen» (warning) instead of «Aktiv», without a renewal date, with a row «Zugang bis» while `access_until` lies ahead, and one hint that the payment method is managed at Link (`https://link.com`, new tab). «Abo kündigen» stays. The same state shows in the team management of the payer; members see nothing about it.
- No next credit and no new amount is announced for a failed renewal. Once `access_until` has passed the page treats the subscription as giving no access (read-only projects, resting balance); state, hint and cancellation stay.
- The confirmation of a failed renewal says that the subscription ends immediately, without a date, and words the consequences without a date. The page then shows the state the server returned.
- While the failed subscription is open the plans say that it has to be paid or cancelled first.
- Also without a failed renewal, a renewal, next credit, start of another subscription or expiry is no longer announced for a date that has passed; the state stays «Aktiv».
- Without `renewal_failed_at` and `access_until` in `me/` the page behaves as before, except for the past dates. New texts in `de`, `de_informal`, `en`, `fr`, `sw`.

For consuming apps: no new export; each app adopts this with its own pin bump. The new state appears once the core delivers both values (DCM-BILL-46).

## 5.20.1 - 2026-12-27

A lost connection no longer blanks the answers of a chat on the screen.

- The answers marked `protected_response` stay as they are when the socket closes with a lost connection, while the chat retries and after the last attempt, on every loaded page, however long it lasts. A close with `rate_limited` keeps them too. The notice about the lost connection with Reconnect, the blocked sending and an answer still being written behave as before.
- When the connection is back, the server's current version replaces each answer, also when it is masked or empty. Until it has arrived the previous text stays, and a late frame of the old socket never brings an older version back.
- Still removing the answers at once: `access_lost` and `session_ended` (also after a lost connection), and a change of `authorizationVersion`, which hides them until the server has answered, also while the connection is away.
- Accepted by design: if somebody loses the right to see a name exactly while their connection is away, the text already read stays until the connection is back.

For consuming apps: no new export, no server change; each app adopts this with its own pin bump.

## 5.20.0 - 2026-12-26

A sign-out without a network ends the server session at the next contact, and nobody is signed in by it.

- When the sign-out request gets no answer or a server error (status 500 and above), the shared `AuthProvider` leaves a mark in `localStorage` (`ucm-auth-signout-pending`, a random identity, no personal data). It survives a reload and closing the browser. With any other answer the sign-out is over and no mark stays. A sign-out with a network behaves as before.
- While the mark stands, the app removes the saved offline data, sends the sign-out first, before the current user or the bootstrap data is read, and shows nobody as signed in until the server confirmed it (success, or "no session": 401, 404, 410). The offline session probe and `refreshUser` do the same (`refreshUser` signs the window out and reads no user; neither restores or reports a user when a sign-out became pending while it was read). A pending sign-out is also sent when the network returns while the app is open.
- An answer to an older sign-out never clears the mark of a newer one. A window signs itself out only when its send was confirmed or is still pending, never when a new sign-in removed the mark meanwhile.
- A successful new sign-in through `login` removes the mark, so it never ends a session opened afterwards. Without usable browser storage, or when it cannot be written, the mark lives in memory until the page is reloaded.
- The sign-in entry points `loginWithPassword`, `loginWithRecoveryPassword` and `loginWithPasskey` send a pending sign-out before their first request (not in the MFA step). If it stays pending, password and passkey sign-in continue, but the 409 "already signed in" answer of `loginWithPassword` fails instead of returning the current user, and `startSocialLogin` fails instead of redirecting. Without a mark nothing changes.
- Known limit: until the device reaches the server the session still exists there.

For consuming apps:

- `logoutSession` still always resolves (it never rejects) and now returns the outcome: `'confirmed'` (success, 401, 404, 410), `'not_reached'` (no response, or status 500 and above) or `'refused'` (another status). An app that calls it directly keeps working and may read the outcome; only the shared `AuthProvider` keeps the mark. No new export, no server change; each app adopts this with its own pin bump.

## 5.19.0 - 2026-12-26

One calm chat look in every app: one header, one input frame, short model names, a readable settings window, quiet failures.

- One composer for compact and standard. `composerLayout` is still accepted and has no effect. With neither model choice nor permissions the composer is a single line.
- Model names are short and carry the version: "Sonnet 5.5", "Opus 5.5", "Haiku 5.5", "Fable 5.1", "GPT-6 Luna", "GPT-6.1 Sol", never an internal id. New public export `chatModelName(idOrLabel, label)` from `src/entries/chat.js`. A server label wins (leading Claude, Anthropic or OpenAI removed, version kept); without a label, or with the id as label, the name is built from the id; an unknown id becomes readable words.
- The settings button carries the host text (`settingsLabel`, else "Einstellungen") and is the only way into the settings. The window is called "Einstellungen für diesen Chat", keeps its header and buttons fixed while scrolling, offers "Alle wählen" / "Alle abwählen" per section, says in text why an item is unavailable, closes after saving, and stays open with the selection when saving fails. `renderSettingsExtra({ chat, close })` is an opt-in slot for a link at its end.
- `[MASKED]` in an answer shows as a grey mark "geschützt"; the stored text is unchanged.
- A failed answer is a quiet bordered note. After the notice `protected_history_unverified` it gives the reason and "In neuem Chat fragen" (no Retry; the new chat gets the question as an unsent draft) where the app lets people choose chats, not with `hideChatNavigation`. The refusal belongs to the running turn; after a reload the general note shows. Other failures keep Retry with a red sign.
- `renderEmptyChat`, `renderTurnError` and `renderAnswerExtra` keep priority. The host's empty state now sits in the middle of the thread with centred text. New opt-in slot `renderHeaderAction({ chat })` in the header, for example a Close button of a side window. Dark themes are readable; colours and type come from the host theme.
- Preview: `/?fixture=chat-maana-<gespraech|verlauf|fehler|antwortet|leer|mehrere|einstellungen|auswahl>#chat-surface`, `chat-cinevia-gespraech` and `chat-jg-gespraech`.

For consuming apps:

- Removed props: `ChatComposer` no longer takes `layout` or `hideEmptyActionsRow` (new: `hasPermissions`); `ModelPicker` no longer takes `shortLabel`. `CHAT_COMPOSER_COMPACT_ROOT_SX` and the registry entry `ChatComposer.compactRoot` are gone.
- Removed translation keys: `Chat.grants`, `Chat.grantsScope`, `Chat.grantsSaved`, `Chat.answerIncomplete`, `Chat.longChat`, `Chat.newConversation`. New keys: `Chat.settings`, `Chat.settingsTitle`, `Chat.selectAll`, `Chat.selectNone`, `Chat.protectedMark`, `Chat.protectedTitle`, `Chat.noAnswerTitle`, `Chat.noAnswerReason`, `Chat.historyUnusableTitle`, `Chat.historyUnusableReason`, `Chat.askInNewChat`.
- The gear with its number is gone, and a saved change no longer shows a "saved" line: the window closes. Tests that looked for the gear, the badge or the red alert of a failed answer need the new names.
- The consent page keeps its look.
- An app that closed its side window with its own button in the header moves it into `renderHeaderAction`. Each app adopts this with its own pin bump.

## 5.18.0 - 2026-12-25

A person speaks a chat message in the shared chat, sees it as a draft, corrects it and sends it as usual. Nothing is sent without Send, and the chat sends the text like a typed one.

- The microphone stands beside Send inside the input frame. It shows only when `GET /assistant/status/` answers `dictation.available: true` for a provider this package knows (`elevenlabs`) and the browser can record (a secure address, `MediaRecorder`, a microphone interface). With an older server, with the key absent, with `available: false`, with an unknown provider or in a browser that cannot record, the chat looks and behaves as before. It is disabled while the input is, and for a new chat that is not stored yet.
- Before the first recording a notice names ElevenLabs, the USA and that the recording may be stored there; nothing is recorded and the browser is not asked for the microphone before "Aufnahme starten". The notice is remembered per account and provider in `localStorage` (without a signed-in account, or with a storage that cannot be used, until the page is reloaded) and comes again after the storage was cleared or when the provider changes.
- Recording shows the state, the elapsed and the maximum time, Cancel and Stop; the text typed before stays visible and cannot be changed or sent meanwhile; in the last ten seconds the seconds left are shown, and at the maximum the recording stops by itself and is converted. The recognised text is added to the end of the draft and the cursor stands behind it. Cancel, also during conversion and with Escape (which does not also close an enclosing drawer or dialog), leaves the draft as it was.
- Problems are named: microphone blocked, no speech recognised, conversion failed, AI limit reached (`monthly_cap_reached`, `insufficient_tokens`); every other refusal counts as a failed conversion. "Erneut aufnehmen" starts a new attempt where it can help. A failed upload is never repeated by itself.
- The microphone is released at once on Stop, Cancel, at the maximum, on a change of chat, when the chat closes, when a sign-out starts, on a change of account and on every error. A late answer never reaches another chat or a draft that was cancelled. The recording is kept in memory only. The recorder takes the first format the browser offers (WebM or Ogg with Opus, MP4 on Safari).
- Texts in German, English, French and Swahili (`Chat.dictation.*`); `de_informal` carries the prototype wording with "du".
- New: `ChatComposer` takes an optional `dictation` property (`{ provider, maxSeconds, chatId, ready, appName, transcribe(blob, { signal }) }`), `createChatApi` has `transcribeDictation(chatId, blob, { signal })` (multipart field `audio`, answers `{ text }`; overridable like the other calls), `ChatWorkspace` takes `appName` for the notice ("<appName> behält nur den Text, den Sie senden."; without it "Die App behält nur den Text, den Sie senden.") and the preview shows every state with `/?fixture=dictation-<state>#chat-surface` (`idle`, `consent`, `recording`, `recording-draft`, `ending`, `transcribing`, `draft`, `blocked`, `empty`, `failed`, `limit`).

To adopt it an app needs django-core-micha with the dictation route (`POST /assistant/chats/{chat_id}/dictation/`) and `dictation` in the status answer switched on, then moves its pin. It passes `appName` to `ChatWorkspace` if the notice should name the app. An app that composes `ChatComposer` itself passes `dictation` and ends the dictation by changing `chatId`. An app that overrides `transcribeDictation` in its `api` keeps its own call. An app that moves the input row with its own style rule (maana: `.MuiStack-root:has(> .MuiTextField-root textarea)`) keeps working: the text field stays a direct child of the input row and the recording row lives inside the same frame.

## 5.17.0 - 2026-12-25

- Sign-in page: "Passwort vergessen?" stands below the card with the button "Neu setzen", in the same form as "Noch kein Konto? Registrieren" right below it, no longer on the label line of the password. With Tab a person goes from the address to the password, the button and the other ways to sign in, then to the lines below. `LoginContent` in a page of an app shows the line below the form when `onForgotPassword` is given, as before.

For apps with tests of their own around this page: "Passwort vergessen?" is no longer a button but the question before it; the button is called "Passwort neu setzen" (`Auth.RESET_PASSWORD_ACTION_LABEL`).

## 5.16.0 - 2026-12-25

A person deletes their own account in "Mein Konto", the same way in every app that offers it, and knows before what goes and what stays. An app shows the row by running django-core-micha 5.10.0 with account deletion switched on and moving its pin; with an older server, or with deletion switched off, the row does not appear.

- "Mein Konto", last row under "Einstellungen": "Konto löschen". Whatever has to be settled first is listed with a button that leads there. Else the row says what is deleted, that it cannot be undone and what stays without the name. Deleting needs a code by mail, together with the password or, for an account without one, a fresh confirmation with Google, Microsoft or a passkey. After adding a new address the row says from which day and time deleting works.
- Afterwards the person is signed out and on the sign-in page with the message that the account is deleted; drafts of messages and what was kept for use without a connection are removed.
- New prop `showAccountDeletion` (default `true`) on `MyAccountPage`: `false` leaves the row out.
- Profile: a long name or e-mail address wraps instead of being cut off, and the opened profile row is a region with its own name ("Dein Profil").

What changes for every app that only moves its pin:

- Sign-in pages: the title takes the page title size of the theme (`h4`, 24 px, 23 px on a phone) instead of `h5`; on a phone the content stands 24 px from both sides and the logo 32 px below the upper edge.
- Chats (with django-core-micha 5.10.0): the other person of a private chat whose account was deleted is called "Gelöschtes Konto" in the list and the messages, one sentence stands instead of the field for writing, and reactions and polls there can no longer be changed. In groups the messages of a deleted account carry the same name. "Unbekannte Person" stays for every other case.
- New export `conversationTitle(conversation, t, options)` for apps that draw the head of a chat themselves: use it there, or the head will not say "Gelöschtes Konto". `ReactionBar` and `PollCard` take `readOnly`.

For apps with tests of their own around these pages: a test that looked for the opened profile row by the region name "Profil" now finds only the section around it, and a screenshot of a sign-in page differs in title and inset.

## 5.15.0 - 2026-12-25

The label of an empty field no longer sits too low, and the sign-in pages show their fields as drawn. An app gets this by moving its pin; fields, buttons and icon buttons keep their height (40 px, 44 px on touch devices).

- Theme: the resting label of an outlined field with one line stands in the vertical middle, with a mouse and on touch devices, for text fields, selections (`TextField select` and `FormControl` + `Select`) and fields with suggestions. A raised label (focus or filled) stays where it is. Fields with several lines, `size="small"` and the filled and standard variants look as before.
- An app can still decide otherwise: a label position set at the field (`slotProps.inputLabel`) or in the app's own `MuiInputLabel` `variants`, or its own value of the custom property `--ucm-label-rest-y` (exported as `LABEL_REST_OFFSET_VAR` from the theme tokens) wins over the new default, as does a `transform` in its `MuiInputLabel.styleOverrides` (`root`, `outlined` or `formControl`) or a selector of its own. An app's own `variants` on `MuiFormControl` or `MuiInputLabel` are added to the theme's, they no longer replace them.
- Sign-in, registration, invitation, code and password pages, the embedded parts of them and the password rows of "Mein Konto": the label stands above the field at its left edge, without an asterisk; "Passwort vergessen?" stands at the right end of the label line of the password; the row of providers stands 16 px below "Anmelden", as every group of buttons inside the card is 16 px apart. Every field keeps its accessible name (a click on the label puts the cursor into the field), `required`, error text, `name`, `type` and `autocomplete`.
- New `AboveLabelField` (`src/components/AboveLabelField.jsx`); `PasswordField` takes `labelAction`.

For apps with tests of their own around these pages: the label text no longer carries an asterisk (`getByLabelText('E-Mail *')` and `/passwort \*/i` find nothing; use the label text without the asterisk).

## 5.14.0 - 2026-12-25

Signing in, registering and resetting a password look like one finished page in every app, say what to do in few words and tell people why something did not work. An app gets this by moving its pin; nothing has to change. No permission and no existing request changes.

- One card for all sign-in pages: logo, title, at most one sentence, one filled button. The logo is optional: `<AuthProvider logo="/logo.svg">` (a URL or a React node). Without it the title stands alone. `LoginContent`, `SignUpContent`, `SignupConfirmContent` and `ProfileStepContent` keep their props; embedded, they draw no card and no title.
- Sign in: address, password (with "Passwort vergessen?" and a way to show it), then Google, Microsoft and passkey in one row. Under the card what a person without an account can do, by the registration rules of the app. A wrong password marks both fields and keeps the address.
- Second step, help by the support, forgotten password, new password, expired link, invitation, registration and confirmation follow the same page. An expired password link offers a new one on the same page; after saving a password the person is on the sign-in page with a message and, where known, the address.
- A password is entered once, with its conditions beneath; the second field to repeat it is gone.
- Registration asks for what the rules need instead of letting the person choose a way. A registration link (or its QR code) asks for the address only; one that no longer works says so. Address endings are named before anything is typed.
- Opening an account with Google where registration is open: a button on the registration page and a page that asks before anything is created. Needs django-core-micha 5.9.0: with an older server the other pages work as before, but where registration is open and Google is on, the button is there and opens no account, so move both pins together.
- "Mein Konto": an account opened with Google can set its first password.
- The sign-in and account texts now say du in German and tu in French, in every app and in both German variants.

For apps with tests of their own around these pages: button and field texts changed ("Weiter" for the registration submit), the confirmation field of the password is gone, and translation keys of the old layout (subtitles, tabs, "or", password confirmation) were removed.

## 5.13.0 - 2026-12-24

The purchase before the payment page shows at one glance what a person buys, what it costs and how to go on. No change to payments, prices or rights.

- From 600 px the purchase slides in from the right as before; below 600 px it is a compact window in the middle, as high as its content. Both hold the same content in the same order, scroll inside when it does not fit, and keep the state (a running request, locked buttons, a shown error) when the width changes.
- The price comes first, as the strongest element: "CHF 39.00" with "pro Monat" for a subscription, the price alone for a package, and "inkl. MWST" below it. The currency stands once in the dialog.
- The facts are rows of label and value, read as pairs by a screen reader: Token, Plätze (with an older core Mitglieder "bis 5"), Kündigung (`legal.notice` replaces the value) and Verkäuferin; for a package Token, Gutschrift auf and Verkäuferin. A row without a value is left out.
- After the rows come the note on access, the sentence on the payment page and, directly below, the buttons "Zurück" and "Weiter zur Zahlung", aligned right. A failed start shows its message above the buttons.
- AGB, Datenschutz and Widerruf stand at the bottom (in the foot of the side panel); no usable address, no line.
- Preview scenes `kaufenteam` and `kauffehler`.
- Fixed: under React's strict mode (development builds) a failed start of the payment left the buttons locked without a message, and a successful one did not go on to the payment page.

Removed:

- The side panel over the full screen on a phone as the form of the purchase, the buttons at the foot of the side panel, the line "Zahlung in CHF" and the second and third naming of the currency ("Preise in CHF inkl. MWST") inside the purchase. The keys `Billing.PAY_IN_CURRENCY` and `Billing.BUY_CREDIT_TO` are gone; `Billing.BUY_SEATS` and `Billing.BUY_NOTICE` now hold the value without the label.

## 5.12.0 - 2026-12-24

The chat of the core reads like the messengers people know, and the list of chats shows what is new at a glance. Needs django-core-micha 5.8.0 for the new parts; an older server keeps working as before.

What is new for a reader of a chat:

- A chat opens at the first new message (marked "Neu") or at the end; older messages load when scrolling up without a jump; whoever reads further up stays there when something arrives and sees that there is something new. Days are small headings (Heute, Gestern), several messages of one person carry the name once, there are no lines between messages. Own messages stand right.
- Answers stand at their time with a quote (name and one line); tapping the quote leads to the message, also if it was not loaded, and marks it for a moment. Nothing unfolds any more; every message can be answered.
- Read marks: one grey tick for sent and two green ones for read between two people; in other chats the double tick with read and total (only where the server gives the numbers), opening a window with the names. They change live.
- One field with plus (Ankündigung, Datei, Umfrage as the person may), growing to six lines; Enter sends on a computer, makes a new line on a phone. Text, answer, files and a failed send belong to their chat and are there again after changing chats; a message that could not be sent offers to try again. Drafts are emptied when another person signs in or the person signs out.
- Announcements: a window with Titel and Text (and the box for the mail where the server offers it), a card in the chat and a narrow bar below the header while the newest one is out of sight.
- Polls keep the own vote after a reload; a tap votes, a second one takes back.
- Menu of a message: the button is always visible (also right click and long press open it) and offers Antworten, Reagieren (one thumb, the own one marked and taken back, also after a reload), Kopieren, Wer hat gelesen?, Bearbeiten, Umfrage beenden and Löschen. Deleting asks first and says when a mail already went out. Live frames no longer wipe the own reaction or the own vote.
- List of chats: a row shows picture or icon, name, the last message in words ("Du: ...", "Anna: ...", "Ankündigung: ...", "Umfrage: ..."), time (clock time, Gestern, date), the number of new messages or "stumm". The name of the other person of a direct chat comes from the server. Chats that were put away can be shown and brought back (menu of the row); a live `conversation_archived` frame applies `archived` true or false. A live `conversation_upsert` that may change the order reads the first page of the list again without losing the pages already read.
- A chat without belonging works without an error, counts nothing as new and follows new messages while open. After a break the missing messages follow without a gap or a double. A first load that fails says so and offers to try again.
- Texts in German (du), English, French and Swahili with singular and plural.
- Messages a chat loads are also in the provider's cache, so reactions, edits, deletes and votes work on them after a reload and a page never overwrites what arrived while it was requested. A failed catch-up leaves the chat counting as having newer messages. A new field with a new request replaces the text of a chat's draft; the windows for an announcement and a poll belong to their chat and keep one request id per content until a send succeeded. The provider's cache is emptied when another person signs in or the person signs out. The context of `useMessaging()` gives `mergeLoadedMessages(messages, snapshot)`.

What an app may set (all optional, nothing changes without them):

- `listMessages(conversationId, { cursor, limit, includeReplies, latest, before, after, around })`; new calls `getConversation(conversationId)` and `getReadStatusBatch(messageIds)`; `getAnnouncementMail` for the box of the mail.
- `Thread`: `fillHeight`. `MessageBubble`: `showSenderName`, `highlighted`. `ReadTicks`: `message`. The context of `useMessaging()` gives `showArchivedConversations(shown)`.
- `ConversationList`: `arrangeRows(conversations, { unreadFor })` returns ordered, optionally named and unfoldable groups `{ key, label?, conversations, collapsible?, defaultCollapsed? }`; `resolveConversationPicture(conversation)` gives an image address. `resolveManagedLabel` still wins for the name; `resolveDirectUserName` is the fallback where the server gives no name.
- New export `ConversationRow` to place rows into the app's own groups (`conversation`, `selected`, `unread`, `onOpen`, `onOpenMenu`, `picture`, `resolveManagedLabel`, `resolveDirectUserName`).

Removed:

- The row of icons above the field, the choice of emojis for text and for reactions (`QUICK_EMOJIS` of the module `ReactionBar` is gone; `ReactionBar` keeps accepting `expanded` and `onExpandedChange` without effect), the unfolding of answers, the lines between messages (`THREAD_DAY_SEPARATOR_SX`), the style constants `COMPOSER_EMOJI_BUTTON_SX` and `COMPOSER_SEND_BUTTON_SX` with the entries `Composer.emojiAction`, `Composer.sendAction` and `Thread.daySeparator` of `KIT_COMPONENT_SX_REGISTRY` (their controls are gone), actions that appeared only under the mouse, and the button to end a poll inside the poll card (it is in the menu of the message; `PollCard` keeps accepting `canClose`).

Older server (for example django-core-micha 5.4.1): the chat works as before without the new parts, including the thread toggle to reach answers; nothing new is offered or called, and no error shows for a missing part.

Moving an app over:

- Additive: every name the package exports and every property of an exported component is still accepted; only the style registry loses the entries named under Removed. For the new parts the server needs django-core-micha >= 5.8.0.

## 5.11.0 (2026-12-24) - UCM-PWA-1

Apps can open and stay useful without a network. One shared part gives opening without a network, content saved per account, a queue for actions and calm notices. What is saved and what may be done without a network stays the app's decision.

- New: sub-path `@micha.bigler/ui-core-micha/offline` with `enableOffline`, saved content (`saveContent`, `getContent`, `listContent`, `removeContent`), the account calls (`setOfflineAccount`, `removeOfflineData`), the queue (`enqueueAction`, `flushQueue`, `listQueueResults`, ...), the hooks `useOnline`, `useContentAge` and `useWaitingCount`, and the notices `OfflineNotice` (bar, window, message after reconnecting), `OfflineNeedCard`, `NeedsNetwork` and `OfflineButton`.
- New: worker files `sw-offline.js` and `sw-offline-off.js` beside `sw.js` (unchanged); an app copies all three verbatim into `public/`. `sw-offline-off.js` creates its marker before it removes anything, keeps the marker, and finishes a removal that was cut short when a page says hello.
- New: sub-path `/offline-vite` (the build helper, Node only) and `/offline-check` (`checkOfflineSetup` for an app's tests, Node only).
- New: texts `Offline.*` as `offlineTranslations` (de du, en, fr, sw, singular and plural); exported from the root and part of `uiCoreTranslations`.
- Changed: `package.json` `sideEffects` lists the new worker files and the offline modules that register at import.

Moving an app over:

- Additive: an app that does not call `enableOffline` registers, saves and shows nothing. To use it, the server needs the matching django-core-micha, the app copies the three worker files, adds `offlineManifestPlugin` to its build and calls `enableOffline()`. Roll back only through the server setting `DCM_OFFLINE_SAVING=False`, never by removing files alone.

## 5.10.0 (2026-12-24) - UCM-CHART-20

An app can show how it is used: how many people open it and its areas, from the numbers that django-core-micha 5.6.0 counts.

- New: `ActivityOverview` in `@micha.bigler/ui-core-micha/charts`. One component gives the number of people for Week, Month (chosen first) or Year with the difference to the span before, the bars per day or month, a comparison of objects, the areas, the window of one object and a footnote. Loading, nothing counted yet and a failed load are three different states; a failed load offers to try again.
- New: `useActivityVisit` in the package root reports that an area was shown, once per person, area and day in the browser window. It needs no chart library.
- New: texts `ActivityOverview.*` in `chartsTranslations` (de, en, fr, sw).

Moving an app over:

- Additive: nothing to change for an app that does not use it. To use it, the server needs django-core-micha >= 5.6.0, the app installs `@mui/x-charts` for the charts entry, and it places `ActivityOverview` and calls `useActivityVisit` where an area is shown. An app that builds its translations from `uiCoreTranslations` or `chartsTranslations` has the texts already.

## 5.9.2 (2026-12-24) - UCM-BILL-24

Numbers appear the way Switzerland writes them: "1'140 Token", "2.5 Stunden", "CHF 39.00" instead of "1.140", "2,5" and "39,00 CHF".

- Changed: German (also `de_informal`) and French use the formats of `de-CH` and `fr-CH` in the billing components, the receipts, and the balance, estimates and usage limit of the chat. In French this also writes the date of a receipt as "14.10.2026" instead of "14/10/2026". English and Swahili are unchanged.

Moving an app over:

- Nothing to set. An app that tests a formatted number or amount in German or French adapts the expected text. An app that formats token amounts itself uses `de-CH` and `fr-CH` as well, so that both look the same.

## 5.9.1 (2026-12-24) - UCM-BILL-23

The balance of a subscription with seats has one name everywhere: "Gemeinsames Guthaben" (en "Shared balance", fr "Solde commun", sw "Salio la pamoja") instead of "Teampool". Wording only, in all languages; the keys and their placeholders stay.

- Changed: `Billing.TEAM_POOL`, `Billing.PAYING_SOURCE_TEAM_POOL`, `Billing.PROJECT_VIA_TEAM`, `Billing.PROJECT_BALANCE_POOL`, `Billing.PROJECT_POOL_AND_OWN_EMPTY`, `Billing.PROJECT_POOL_EMPTY` and `Billing.PROJECT_POOL_NOTE`.

Moving an app over:

- An app that overrides these keys to avoid "Teampool" can drop the overrides. An app that tests the old wording adapts its tests.

## 5.9.0 (2026-12-23) - UCM-BILL-22

The subscription page says what a person needs to know about tokens before spending or buying them, and follows the approved design where 5.8.0 left it.

- Where projects count by their owner, the own tokens say when they pay: for the payer of a subscription with seats "Zählen, wenn das gemeinsame Guthaben nicht reicht, und in Projekten anderer.", for the holder of a seat "Zählen in deinen eigenen Projekten und wenn das gemeinsame Guthaben nicht reicht." The sentence stands once, beside the statement on expiry, and is missing without a shared balance.
- While the data about seats load or after they failed to load, a person who pays with tokens and has neither a running subscription nor a running trial reads on the page and in the purchase that tokens alone give no access and that this takes the trial, a subscription or a seat. Buying stays possible.
- New optional `legal.cancellationHref` beside `termsHref` and `privacyHref`, checked the same way. The link "Widerruf" stands with the other legal links in "Gut zu wissen" and in the purchase; without the input nothing is shown.
- The token prices are one table: a row per model with input and output per million tokens in columns of their own, then a row per transcription provider with the price of 30 minutes. At 375 px it does not scroll sideways.
- Gone: the group label ("User") beside "Guthaben" and the line "Rückerstattung über Stripe/Link" in the panel. The rule on refunds stays in "Gut zu wissen". The group label stays in the usage view and in the administration.
- French: all texts of `billingTranslations` address the person with "vous".

Moving an app over:

- Pass `legal.cancellationHref` (the app's page on withdrawal and refunds) to show the link "Widerruf".
- The keys `Billing.REFUND_VIA_STRIPE`, `Billing.PRICES_PER_ACTION`, `Billing.PRICE_ROW` and `Billing.PRICE_AUDIO_LABEL` are removed; new keys are `Billing.TOKENS_NEED_ANY`, `Billing.BALANCE_OWN_PAYER`, `Billing.LEGAL_CANCELLATION` and `Billing.PRICES_MODEL`, `_INPUT`, `_OUTPUT`, `_SPEECH`, `_SPEECH_UNIT`. `Billing.BALANCE_OWN_MEMBER` has a new wording. An app that overrides `Billing.*` keys takes them over with `uiCoreTranslations`.
- An app that tests the token prices by their text rows reads the table instead (`table`, `row`, `columnheader`, `rowheader`).

## 5.8.0 (2026-12-23) - UCM-BILL-21, UCM-CHAT-27

### UCM-CHAT-27

The message field of the shared chat shows one focus frame.

- The field draws no outline of its own, also not on focus. Before, the theme's focus rule drew a second frame inside the input row, and the first letter of the placeholder lay on it. The frame of the row with its glow stays the sign of keyboard focus.

### UCM-BILL-21

The subscription page is rebuilt: a person sees at a glance which subscription they have, who has a seat and what tokens cost.

- One panel on top holds the subscription or trial with its main action and what is left. Below follow the persons of the subscription, the subscriptions to choose, buying tokens, the other subscription, the token prices and "Gut zu wissen" with the legal links. The currency stands once in the head of the page.
- Where `GET team/` answers `projects_by_owner: true`, seats are managed on the page: the payer takes a seat back and gives one with "Platz vergeben", the holder of a seat gives it back. Without that field the team card and "Team verwalten" stay.
- Each subscription and package names "Mindestens N Stunden Transkription", calculated from the served transcription prices.
- Buying tokens stays possible for everybody who pays with tokens; without a subscription, trial or seat the page and the purchase say before the payment that tokens alone give no access.
- While a subscription runs, the other one is only named with the reason why it cannot be chosen yet. The list of features inside an offer and the footer below the page are gone. The purchase and the persons to give a seat to open in a side panel.
- Fixes: the reason for a disabled "Abonnieren" is linked to its button; a rejecting `onChanged` after accept or decline shows a notice instead of an unhandled rejection; the cancel dialog stops waiting for the reload after 10 seconds; a screen reader hears the usage figures once.

Moving an app over:

- New optional prop `back` (`{ href, onClick, label }`) for the way back; `legal.notice` for the app's own notice period. `featureLabels` is ignored.
- New optional prop `seats` of `InvitationSection`.
- New calls `getTeamPeople()` and `giveSeat(userId)` on the billing API. An app that passes its own `api` object provides both; seats by project owner need a core with `GET team/people/` and `POST team/seats/`.
- New texts in `billingTranslations`. An app that overrides `Billing.*` keys or registers translations itself takes them over with `uiCoreTranslations`.
- An app that tests or walks the page by the region "Angebote" uses "Abo wählen", "Token kaufen" and "Anderes Abo"; that region remains only for an app without offers.

## 5.7.1 (2026-12-23) - UCM-CHAT-38, UCM-BILL-20

### UCM-BILL-20

The subscription page states the price a person really pays.

- The `prices` of a catalogue entry are read as integers in minor units, as the service delivers them: `{ "chf": 1000 }` is CHF 10.00. Before, offers and the purchase dialog showed every price one hundred times too high. An app that passes its own `me` answers to the page uses minor units in `prices`.
- In the token prices a Claude or GPT model id without a label of the app reads as a product name, for example "Claude Opus 5.5" or "GPT 6.1 Terra".

### UCM-CHAT-38

The model and effort chosen in the shared chat are stored again with dcm 5.

- A change is sent as `model` and `effort`; before, dcm 5 refused it.
- Opening a chat shows the stored choice, or the server's default, and no longer writes one.
- Sending waits until a changed choice is stored.
- Changes made in quick succession are stored one after another and build on each other.
- The chat window no longer calls the removed `assistant/limit/` endpoint. The whole limit display is gone: the meter, the "limit reached" text with its reset date, and the block of the input at the limit. `getLimit` stays on the API client.
- API overrides passed to `ChatWorkspace` use the dcm 5 form for chats, the catalogue default and updates.

## 5.7.0 (2026-12-23) - UCM-CHAT-37

An app can embed the shared chat as a single conversation with its own start and composer text. The new inputs are optional.

### Moving an app over

- Pass `hideChatNavigation` and choose the conversation with `activeChatId`. Connection notices still appear.
- Pass `hideModelPicker` to remove model choice, including from the credit notice. The stored model is used while available, with the server's default as the fallback. Pass `hideChatPermissions` to hide the permission control.
- Provide `renderEmptyChat({ chat, send, canSend })` for a conversation without messages. The composer stays at the bottom. Use `send(text)` on a user action and `canSend` to disable that action when sending is unavailable.
- Pass localized `composerPlaceholder` and `composerAriaLabel` to `ChatWorkspace` to name the field in the app's own words.
- On the messaging `Composer`, pass `composerPrefill={{ id, conversationId, text }}` and `onComposerPrefillHandled={({ id, applied }) => ...}`. Each new request ID can fill the matching conversation's empty field once. The person can edit and send the draft.
- Without any new input one thing differs on the messaging `Composer`: a send that finishes after the conversation was changed no longer clears the field, the files or the reply target of the conversation now shown.

## 5.6.0 (2026-12-22) - UCM-AUTH-22

Correction of "Verwaltung" after acceptance. New inputs are optional.

- The list and the person show the name of a role in the language of the page instead of its code (new texts `PeopleAdmin.ROLE_*`); a code nobody named is shown as it is. Sorting by role follows the shown name. The server still gets the code.
- At desktop width each row begins with the initials of the person.
- Columns of an app (`extraColumns`) can be sorted by their heading, as in the old list (by `getSortValue` or `sortValue` when the column has one; `sortable: false` switches it off).
- In a narrow container on a wide screen the list takes its narrow form. Screen readers hear the column of each value in a wide row.
- An app action in the person panel that reads the list again leaves the panel open, and `await reloadUsers()` resolves with the new list.
- No frame around the recovery codes block in "Mein Konto".
- A CSV file whose first line is an address containing "email" no longer loses that address (also in the old bulk tab).

### Moving an app over

- `roleLabels={{ coach: t('...') }}` on `PeoplePage`, `PeopleList` and `PersonPanel` names the app's roles; its names win over the package's.
- `<PeopleList loadUsers={() => fetchTeamMembers(teamId)} usersKey={teamId} />` shows the app's own people. `loadUsers` is async and returns the users; another `usersKey` starts anew. Without `loadUsers` the app-wide list is read. Who may see whom stays the server's decision.
- When you place the parts yourself and an action should read the list again without closing the person, pass `reloadRef={ref}` to `PeopleList` and `onReload={() => ref.current?.()}` to `PersonPanel`. Without `onReload`, `reloadUsers` calls `onChanged` as before.

## 5.5.0 (2026-12-22) - UCM-AUTH-23

- Added Sign-in rules and Support tabs to `PeoplePage` for users with the corresponding rights. The Support tab shows the open request count. The rules tab shows read-only states for viewers and lets editors manage registration methods and two-step verification.
- Added `SignInRules`, `AccessCodes`, `SignupQr`, `SupportRequests` and `SupportHelpers` as standalone exports. `SignInRules` and `SupportRequests` take the rights of the signed-in user. Pass `qrRuleContent` to replace the QR controls in the rules tab, `supportedRegistrationRules` to restrict the rules shown and the ways of inviting, and `registrationContext` to pass app context when creating a QR code.
- The invitation panel offers email, access codes and QR codes as allowed by the app's policy and the user's rights.
- Requiring the second step for everyone also raises the administrators' requirement; the rules tab never lowers that one.
- New texts `Rules.*` in de, en, fr and sw (German says du, French tu; there is no formal variant), as the bundle `signInAdminTranslations` (part of `uiCoreTranslations`; an app that composes single bundles has to add it).
- `rules` and `support` are now tab values of `PeoplePage`; an `extraTabs` entry with one of them is dropped for users with that right.
- Added the `account-rules` preview entry with fixtures `regeln`, `codes`, `code`, `qr`, `support` and `anfrage`.

## 5.4.0 (2026-12-22) - UCM-AUTH-22

A new page "Verwaltung" for the people of an app and their invitations, and the same list, person and invitation as parts for an app's own areas (teams, courses, Ressorts). It is opt-in: `AccountPage` and `UserListComponent` are unchanged, and an app that does not use the new exports sees no difference. No server change is needed.

- New page `PeoplePage` with the tab Personen. A person sees the page and each tab only with the right for it (`can_view_users`; inviting needs `can_send_invites` and the rule `allow_admin_invite`); without any right the page says so. An app adds tabs with `extraTabs`. The tabs Anmelderegeln and Support follow later.
- New part `PeopleList`: search by name or address, the filter "Noch nie angemeldet", sorting by name, role and last sign-in (people who never signed in stay last when sorting by last sign-in), 25, 50 or 100 per page with range and total. It reads the whole list at once, as the old list does.
- New part `PersonPanel`: a person at the side with role, what the app adds, Speichern and deleting after a question; for somebody who never signed in, sending the invitation again and copying its link.
- New part `InvitePanel`: one or several addresses (comma or line break) or a CSV file; the button says how many go out; the result stands per address and failed addresses stay for a second try. A second click or a repeated address sends nothing twice.
- New call `fetchInviteLink(userId)` (`GET users/<id>/invite-link/`). The link is fetched on the click, handed to the clipboard and not kept.
- The old list and the bulk tab now take their conditions (`canEditUser`, `canDeleteUser`, own-row rule, extra column values) and the CSV reading from shared modules; their behaviour, inputs and look are unchanged.
- New texts `PeopleAdmin.*`, `Auth.INVITE_LINK_FAILED`, `Auth.USE_PASSWORD_RESET` and `Auth.RANK_INSUFFICIENT` in de, en, fr and sw, with du and tu.
- Preview page: entry `account-people` with `?fixture=personen|viele|person|eingeladen|einladen`.

### Moving an app over

1. Route the page, and take the same conditions as for the old list.

```jsx
<Route path="/admin" element={(
  <PeoplePage
    extraColumns={columns}
    extraRowActions={actions}
    canEditUser={canEditUser}
    canDeleteUser={canDeleteUser}
    inviteFields={[{ key: 'team', label: t('...'), options: teams, required: true }]}
    inviteFn={(email, { team }) => inviteToTeam(email, team)}
    extraTabs={[{ value: 'teams', label: t('...'), visible: ({ perms }) => perms.can_view_teams, render: () => <TeamsAdmin /> }]}
  />
)} />
```

Sending an invitation again uses `resendInvite(user)` if the page gets one; else `inviteFn(email, {})`, only when `inviteFn` is given and the app declares no `inviteFields`; else the server's invitation. An app with `inviteFields` passes `resendInvite` for its own way of sending again.

2. In an area of its own, place the parts: `<PeopleList onOpenPerson={setPerson} onInvite={() => setInviting(true)} currentUser={user} />`, `<PersonPanel user={person} currentUser={user} canInvite={...} onClose={...} onChanged={...} />`, `<InvitePanel open={inviting} onClose={...} />`. The parts work without the page. `PersonPanel` offers the link with the right to invite of `currentUser`, and sending again only when `canInvite` (default `true`; pass the rule `allow_admin_invite`) is not `false`.
3. Remove the tabs Benutzer and Einladen of `AccountPage` from the navigation once the page is in place. In the new page the role is changed in the person's panel, not inside the list. Inviting sits on the list, so somebody who may invite but not see people keeps the old tab or gets `InvitePanel` placed by the app.

## 5.3.0 (2026-12-22) - UCM-AUTH-21

A new page "My account" for everything a person sets for themself. It is opt-in: `AccountPage` is unchanged, and an app that does not use the new exports sees no difference. No server change is needed.

- New page `MyAccountPage`: boxes for profile, sign-in, settings and the app's own rows. Each row shows the present state and opens in place, one at a time; a row is openable by address (`?row=<key>`). Managing other people is not part of it.
- Each topic is also exported on its own, without the frame of the page: `AccountNameSettings`, `AccountPasswordSettings`, `AccountTwoFactorSettings`, `AccountPasskeySettings`, `AccountConnectionSettings`, `AccountPrivacySettings`.
- New hook `useAccountLanguage`: the shared way to save and restore the language of an account for the app's language picker.
- New texts `MyAccount.*`, `Auth.CONNECTIONS_LIST_FAILED` and `Auth.SOCIAL_DISCONNECT_FAILED` in de, en, fr and sw.

### Moving an app over

1. Route the person's own settings to the new page. Keep `AccountPage` on a second route for managing users, invitations and support.

```jsx
<Route path="/account" element={(
  <MyAccountPage
    appName="JG"
    profileContent={<PictureSettings />}
    notifications={{ state: notificationSummary, content: <NotificationSettings /> }}
    appRows={[
      { key: 'departments', label: t('...'), state: departmentSummary, to: '/account/departments' },
      { key: 'calendar', label: t('...'), visible: ({ user }) => user.can_manage, content: <CalendarSettings /> },
    ]}
  />
)} />
<Route path="/admin/account" element={<AccountPage />} />
```

2. Turn each former extra tab for a person's own settings into an app row: `key`, `label`, optional `state` and `visible`, and either `content` (opens in place) or `to` (leads to a page). `label`, `state`, `visible` and `content` may be functions of `{ user, t }`. The keys `profile`, `password`, `two-factor`, `passkeys`, `connections`, `notifications` and `privacy` are taken.
3. Former addresses keep working on the new page: `?tab=security` opens the password, `?from=recovery` and `?from=weak_login` open the second step with a notice (the passkeys when the app offers passkeys but no authenticator app), `?tab=<app row key>` opens that row (a row with `to` leads to its page). The sign-in pages still send to `/account?tab=security&from=...`, so keep the new page on `/account`. Point mails to `/account?row=<key>`. Former management addresses (`?tab=users`, `?tab=invite`, `?tab=access`, `?tab=support`) open nothing on the new page, so an app keeps them on the old page or redirects them.
4. The privacy row appears inside a `PrivacyProvider` whose manifest has optional purposes. The legacy consent checkboxes are not on the new page, so move to the central privacy choice first.
5. Language: in the component that holds the picker and stays mounted (the header), replace the app's own effect and save call by the hook. An app that keeps its own solution does not call it.

```jsx
const { language, changeLanguage } = useAccountLanguage();
<Select value={language} onChange={(event) => changeLanguage(event.target.value)}>...</Select>
```

6. Differences to the old page: no tabs, no passkey name to type, no user name field, no privacy or cookie consent checkboxes.
7. Statement texts: an app without a `PrivacyProvider` still shows its privacy and cookie statement, collapsed below the name in the opened profile; the check boxes do not come along. Pass `showProfileStatements={false}` when the app has no statement endpoints.

## 5.2.0 (2026-12-22) - UCM-NOTIF-19

Both features are opt-in; without the new props nothing changes.

- New optional `NotificationSettings` prop `groups`: a short list of switch, selection and push rows, one box per group, without page heading. Each change is stored at once.
- New optional `NotificationBell` prop `grouped`: reminders under "To do", other messages under "New", each with unread mark, context and due date or age.
- New optional `NotificationBell` prop `onOpenSettings`: a gear button that leads to the app's settings. `grouped` and `onOpenSettings` both show the bell as a panel instead of the menu, with a close button and with unread mark, context and due date or age on each entry.
- The due date and the context line need django-core-micha 5.2.0; without them an entry shows its age.

```jsx
<NotificationSettings groups={[
  { rows: [
    { type: 'switch', category: 'important', channel: 'email', label: t('...'), help: t('...') },
    { type: 'push', label: t('...') },
  ] },
  { title: 'Chat', rows: [{ type: 'select', category: 'messaging', label: t('...') }] },
]} />
<NotificationBell grouped onOpenSettings={() => navigate('/account/notifications')} resolveLink={navigate} />
```

## 5.1.0 (2026-12-22) - UCM-BILL-18

- **Changed choice on a model switch.** The model picker now preselects a model's `default_effort` (served by django-core-micha 5.0.0) on the first choice and on every switch to another model, even if the new model also has the previous effort. A saved, valid selection stays. Without a released `default_effort` nothing changes.
- `ProjectBillingSection` shows the month's USD consumption against the monthly cap for a project paid by the user's own account.
- New optional `ProjectBillingSection` prop `hidePoolNotice` leaves out the notice about the exhausted team pool.
- `ProjectBillingSection` reports a failed reload and offers a retry; `useProjectSource` additionally returns `error`.

## 5.0.0 (2026-12-22) - UCM-BILL-15, UCM-BILL-16

**Billing details and team name (UCM-BILL-16).** Each new field is optional; without it the page is unchanged.

- The subscription card shows the paid price per month and, for a refunded subscription, the refund date.
- A received invitation shows the end of the team's period, with the product name when the catalogue holds one team product.
- The team page shows when the pool tokens expire, and the payer can rename the team (API client method `renameTeam(name)`).
- "Tokenpreise" lists the speech routes with their price for 30 minutes.
- Fixed: after cancel, accept, decline, remove or rename the keyboard focus is no longer lost, and the cancel dialog stays until the reload has finished.
- New optional `InvitationSection` props `teamProductName` and `onAnswered`.
- The new details require django-core-micha 5.0.0.

**Breaking**

- Removed exports and components: `PlanPicker`, `SubscriptionSection`, `WithdrawalSection`, `WithdrawalDialog`, `FreeAccessSwitch`, `BillingAccessCell`, `useBillingUsersColumn`, `ContractSummary`, `CancellationDialog`, `DeclarationForm`, `DeclarationConfirm`, `TeamBillingSection`, `TeamCheckout`, `TeamSubscription`, `TeamSubscriptionView`, `TokenOriginTable`, `publishedOffers`, with their kit sx entries and translation keys.
- Removed the `AccountPage` props `billingUsers` and `billingOperator`.
- `OperatorOverview` no longer shows the Free access line, and `useOperatorAccounts` no longer returns `setFreeAccess`.
- Removed API client methods: portal, seats, withdrawals, contracts, declarations, free access, team subscription and contextual checkout.
- New client contract: `startCheckout({ productId, currency, locale })`, `startTrial`, `cancelPurchase`, `resumePurchase`, the team methods (`getTeam`, `invite`, `withdrawInvitation`, `acceptInvitation`, `declineInvitation`, `removeMember`, `leaveTeam`, `bindProject`, `unbindProject`, `getTeamSources`) and `listGroups` / `setGroup`.
- Receipt capture codes: `spend_cap_reached` is replaced by `monthly_cap_reached` and `insufficient_tokens`.
- From UCM-CHAT-36, landed without a version bump: `ObjectScopePicker` and its kit sx entry are removed, `ConsentSections` is renamed `GrantsBody`, the `Chat.objects*` and `Chat.grants*` keys are removed, and the chat dialog renders `ExternalAi.*` strings, so a host loads `uiCoreTranslations`.
- `useBilling(api, scopeKey, teamScope)` is now `useBilling(api)`.
- Removed from the billing `format.js`: `formatPrice`, `formatShortDate`, `formatTeamInstant`, `formatDateTime` (the chart `formatShortDate` export stays).
- Removed from the billing `api.js`: `isTeamUuid`, `hasProjectEndpoint`.
- Removed the export `createCheckoutIdempotencyKey`.

**Added**

- The optional `subscriptionHref` prop of `ReceiptCaptureCard` and the optional `allowedHosts` prop of `SubscriptionPage`, and the optional props `me` (team plan name and renewal date in the pool card) and `payerEmail` of `TeamManagement`.

- `SubscriptionPage`, `TeamManagement`, `TeamSection`, `InvitationSection`, `PayingSourceBadge`, `ProjectBillingSection`, `useProjectSource`, `useTeam`, `useTeamSources`, `CheckoutStatus`.
- `UserGroupSelect` and `useUserGroups`.
- A group column in `UserListComponent` for superusers (props `groupColumn`, `groupApi`; on `AccountPage` `userListGroupColumn`, `userListGroupApi`).

**Requires** django-core-micha with the simplified billing app API (DCM-BILL-27 to -30), the next major.

## 4.50.1 - UCM-AUTH-19

Security (S279): `verifyResetToken` and `setNewPassword` encode `uid` and `token` with `encodeURIComponent` when they build the API path and refuse an empty, `.` or `..` segment without sending a request. `PasswordInvitePage` checks that both contain only letters, digits, `-` and `_` before any request; a reset or invite link that fails the check shows the existing invalid-link state. Valid links behave as before. Apps adopt the fix with their next pin bump.

## 4.50.0 - UCM-BILL-12, UCM-BILL-13, UCM-CHAT-32 through UCM-CHAT-35

- Billing shows the selected team's package, remaining balance and individual allowance separately from personal credit. Team seat controls use the server's authorization and capacity checks.
- Account billing supports published offers, contextual checkout confirmation, fractional balances and project-specific subscriptions.
- Chat keeps model selection and retries on the assigned funding route. The workspace also updates chat titles, source interactions, columns and reply captions.
- The new billing and managed chat features target django-core-micha 3.72.0. Team checkout requires a scoped app API and matching team and attempt metadata. Existing personal clients keep their current API.

## 4.49.2 - UCM-RCPT-3

`ReceiptCaptureCard`: the recognition frames lie on the receipt photo (portrait and landscape); the preview wrapper takes the image's own size instead of the card width.

## 4.49.1 - UCM-CHAT-31

`ExternalAiConsent`: the card keeps one 640 px width from 688 px viewports up, regardless of its content.

## 4.49.0 - UCM-CHAT-30

`ExternalAiConsent` is redesigned: one padded card with chips in sections, «Nur lesen», per-scope «Alle | Auswahl», nothing preselected. Keys: removed `ExternalAi.requestedAccess`; new `readOnly`, `fromScope`, `projectWide`, `selection`.

## 4.48.0 - UCM-CHAT-28

`ChatGroupGrants` and `ExternalAiConsent` let a user choose the objects of an
app-declared object scope: a scope row with count or all state, an in-place
picker (search, «Alle», «Keine», checklist) and a count chip on the groups that
use the scope. Whenever the catalogue has scopes, every chat save carries the
selection of every scope (`object_selection`); the consent form posts it as a
JSON string. Catalogues without scopes render and save exactly as before.
`ChatGroupGrants` is now exported from the chat sub-path entry.
New translation keys: `Chat.objects*`, `ExternalAi.objects*`,
`ExternalAi.namesMasked`. Requires django-core-micha 3.62.0 or later for scoped
catalogues.

## 4.47.0 - UCM-DEP-6

The `react-i18next` peer range now also accepts `^18.0.0`
(`^16.3.5 || ^17.0.0 || ^18.0.0`); the `i18next` peer range stays
`>= 26.2.0`. Note that react-i18next 18 itself needs i18next 27.0.1 or later,
so an app moving to react-i18next 18 moves to i18next 27 first. The package is
built and tested against i18next 27 and react-i18next 18. No export or
behaviour of this package changed.

## 4.46.0 - UCM-CHAT-25

Add `ExternalAiConsent` and `ExternalAiConnections` for the DCM 3.52 external
AI connection contract: a signed-in consent card with one project and the
catalogue groups, and an opt-in account section listing active connections
with revocation. Hidden unless the app opts in; existing consumers need no
change.

## 4.45.0 - UCM-CHAT-24

Display server-authorised protected assistant replies in the shared chat.
Apps can change the optional `ChatWorkspace.authorizationVersion` prop when
the active chat's authorization changes to refresh its protected replies.

## 4.44.1 - UCM-CHAT-23

Keep the managed chat model divider stable while sending and show the selected
family when it changes between completed replies.

## 4.44.0 - UCM-TEST-2

Add the Playwright `e2e` entry with a shared privacy banner choice helper.

## 4.43.0 - UCM-NOTIF-18

The canonical copyable push service worker now supports DCM-provided localized
`open` and `done` notification actions. `open` retains same-origin navigation;
`done` obtains a per-click masked CSRF token and posts the opaque completion
token without opening an app window. Existing base-only push payloads retain
their display and tap-to-open behaviour. Gustav can pin this additive release.

## 4.42.0 - UCM-CHAT-21

In managed mode the chat model picker lists the offered families grouped by
provider (OpenAI: Astra, Sol, Terra, Luna; Claude: Fable, Opus, Sonnet,
Haiku), one row per provider/family, and sends the stable public ID
`provider:family` with the effort. Route, account, billing and model-version
fields of the catalogue are neither rendered nor kept, so a route-only change
keeps the explicit selection. Requires the managed public catalogue of
django-core-micha 3.32.0 (`entries[].{id, provider, family, efforts}`); the
unmanaged picker is unchanged.

## 4.41.0 - UCM-CHAT-22

Chat workspaces support per-chat permission groups, including explicit
reauthorization when access has been withdrawn and restored.

## 4.40.3 - UCM-NOTIF-17

Notification feed, unread count and pagination state are cleared before the
first committed render for a different account. Delayed operations from the
previous account cannot restore its state or request further feed pages.

## 4.40.2 - UCM-SHELL-10

Notification and account menu buttons include their visible unread count or
avatar initials in their accessible names while retaining their existing
menu behavior.

## 4.40.1 - UCM-AUTH-18

The English, French and Swahili signup password-too-short messages now match the existing local and server error wording.

## 4.40.0 - UCM-NOTIF-16

The notification bell pages through the inbox with a Load more control, offers a bulk mark-all-read
action when the backend advertises `capabilities.mark_all_seen`, reconciles the unread count from the
server and refreshes on the `notification.inbox_changed` realtime message. Notification state is keyed
by account, so a late response of a previous account never populates the next one. The notification
settings show a per-category channel matrix (inherit, enabled, disabled) from
`/api/notifications/preferences/channel-matrix/`. Requires django-core-micha 3.41.0 or newer for
paging, bulk marking and the matrix. Against an older backend the bell keeps the scoped
mark-loaded-as-read behaviour (no `capabilities.mark_all_seen`) and the matrix shows its retryable
load error. Existing context keys are unchanged.

## 4.39.0 - UCM-CHAT-20

Chat workspaces refresh managed model catalogues in the foreground and identify the source when
display labels collide. A revoked selection follows the server's eligible standard without
persisting a new explicit choice. Requires a source-aware DCM catalogue for managed behavior.

## 4.37.1 - UCM-AUTH-16

Setup wizard step labels use a wider three-column layout on narrow screens, keeping longer labels readable while retaining the desktop row and existing navigation behavior.

## 4.37.0 - UCM-CHAT-18

`ChatWorkspace` and `ChatThread` accept the optional `showReplyCaption` (default `true`). With `false` the line under a finished
reply (model, effort and, when `usageToTokens` is given, the token count) is not shown. Existing callers keep the line.

## 4.36.0 - KZ-UI-2

Account invitation controls wait for a usable policy. Failed and denied invitation or
support loads have distinct states, and retryable failures can recover without showing
an empty result. `AccountPage` accepts the optional `userListCompact` prop, and
`UserListComponent` accepts `compact`, to display a responsive directory with last
login and accessible row details. Existing callers retain the default table.

## 4.35.1 - UCM-PRIV-6

`PublicFooter` is compact on phones: below the `sm` breakpoint the identity block (logo, tagline, copyright) is hidden,
the links sit in one centred, tightly spaced wrapping row (smaller type, 28 px rows), so the footer no longer takes
three tall rows. From `sm` up it stays one line. No API change.

## 4.35.0 - UCM-PRIV-6

Removal, released as a minor because no consumer imports the removed names and all consumers pin exact versions: the
detailed privacy settings dialog is gone. `PrivacySettingsDialog` and `PrivacySettingsPanel` are no longer
exported, `UserMenu` no longer takes a `legal` prop and shows no legal or privacy entries, and `usePrivacy()` no longer
returns `settingsOpen` or `closeSettings`. The only privacy choices are the banner's two buttons ("Necessary only" /
"Allow all", applied to every optional purpose). `openSettings()` and `PrivacySettingsLink` keep their names and now
re-show that banner, so a choice can be changed later from the footer; they appear only when the app has optional
purposes (`usePrivacy().hasOptionalPurposes`). The banner has no "Settings" button and carries the privacy notice link.
`AccountPage` in `privacyMode="central"` shows the same two buttons in its profile section (replacing the 4.34.0 inline
panel). `PublicFooter` is one compact line (identity left, legal links and the settings entry right, wrapping on narrow
screens, `mt: auto` so it sits at the bottom of a column-flex page). Migration: remove `legal` from `UserMenu` call sites
and any header or menu entry that duplicates the footer; no consumer imported the removed exports.

## 4.34.0 - UCM-PRIV-5

With `privacyMode="central"`, `AccountPage` now renders the privacy choices (the same panel as the settings dialog,
including the notice link) directly in the profile tab, below the form, when the host has a `PrivacyProvider`; the
profile form no longer shows its own notice-link block there. `PrivacyBanner` no longer moves focus to its title when it
first appears, so the title shows no focus ring on first load; it remains a labelled region whose buttons are reached in
the normal tab order. Escape still dismisses it. Consumers without `privacyMode="central"` and without a provider are unchanged.

## 4.33.1 - UCM-PRIV-4

`AccountPage` now accepts `privacyMode` (default `'legacy'`, unchanged) and forwards it to `ProfileComponent`. With
`privacyMode="central"` the account profile has no privacy-statement or convenience-cookie checkbox, requests no legacy
statements and sends neither legacy field; name editing and the central privacy notice link are unchanged, also while the
manifest loads or fails. Omitting the prop keeps the legacy behaviour until UCM-PRIV-2. This closes the 4.32.0/4.33.0 gap where
only the standalone profile components could select the central contract.

## 4.33.0 - UCM-PRIV-3

Adds the opt-in `PublicFooter` and provider-independent `useLegalEntries` helpers, `UserMenu`'s additive `legal` prop, and
the `Privacy.LEGAL_*` labels for central documents, host-local legal links and settings. Public footers retain legal links
without a privacy provider; authenticated consumers can expose the same destinations and app settings through the menu.
Existing consumers are unchanged when they do not opt in. `PrivacyFooterLinks` remains available for compatibility.

## 4.32.0 - UCM-PRIV-1

Adds opt-in shared privacy choices for hosts on `django-core-micha` >= 3.22.0: `PrivacyProvider`, `usePrivacy`, the
choice banner, purpose settings, notice/settings links, `createPrivacyApi`, and purpose-aware service lifecycle helpers.
Adoption is explicit; no privacy dialog is mounted in an app unless the host adopts these exports. `OnboardingProvider`
and the profile components accept `privacyMode="central"` to replace the legacy privacy/cookie prompts while preserving
name completion and separate terms acceptance. Legacy exports and default behavior remain available and are deprecated
where replaced. Adds `Privacy.*` translations and the privacy playground entry.

## 4.31.0 - UCM-BILL-11

Contract status, cancellation and withdrawal declarations, and the full-refund withdrawal view, against the django-core-micha
DCM-BILL-8 endpoints (`contracts/`, `contracts/<reference>/cancel|withdraw/`, `public/declarations/`, `public/declarations/confirm/`).
New opt-in exports `ContractSummary`, `CancellationDialog` ("Verträge hier kündigen" / "Jetzt kündigen"), `DeclarationForm` (public
cancellation or withdrawal without login, saveable localised acknowledgement) and `DeclarationConfirm`; `createBillingApi` gains
`listContracts`, `cancelContract`, `withdrawContract`, `primeDeclarationCsrf`, `submitDeclaration`, `confirmDeclaration`.
`SubscriptionSection` shows the owner's contracts when the server offers them (a 404 renders nothing). Withdrawal rows and previews with
`policy: "full"` use the server deadline, the label "Vertrag widerrufen" and show paid, previously refunded and refund amounts plus the
refund status instead of the time/token breakdown; legacy rows are unchanged. `PlanPicker` shows an annual plan's monthly continuation
(price plus applicable taxes, allowance, monthly cancellable). Translations only add keys; no existing text changed.

## 4.30.0 - UCM-CHAT-19

`ChatComposer` `layout="compact"` without `context`: the `actions` (the model picker) now sit in the input row before Send/Stop and
no context row is rendered, which saves a row of about 35 px on a phone. They shrink and clip (max 45% of the row) before the input
or Send is pushed out, so nothing wraps at 320 px. With a `context` the layout is unchanged (context row, actions at its end), as
are the standard layout, the notice and the usage limit. Every compact consumer without context gets the new arrangement with its next
pin bump.

## 4.29.2 - UCM-CHAT-16 follow-up

The narrow thread no longer has a viewport-height floor (`min-height: 50vh`, 4.29.0): in a host box shorter than that floor plus the
header, notice and composer the composer and the long-conversation banner were pushed out of the workspace (Maana staging, 375x812:
nobody could write a message). The thread is flexible again (`flex: 1`, `min-height: 0`), so header, notice and composer always fit
inside the workspace; how much of the screen the conversation gets is the host's choice of the workspace's height. Header (44 px
when narrow) and the wrapping notice from 4.29.0 stay.

## 4.29.1 - UCM-CHAT-17

New optional `ChatWorkspace` prop `isChatInUse(chat)`: an app returns `true` for a chat without messages that it created on purpose
(Maana: a chat with released excerpts). Since 4.29.0 a chat without a turn is hidden from the list and reused by "New chat"; a chat
marked in use stays listed, is never read as empty and is never reused, also when it becomes in use while it is open and empty (a
release into the open new chat). Read at every render and decision. Without the prop nothing changes from 4.29.0. Found by the
independent review of the Maana pin bump to 4.29.0. Also: a whitespace fix in `CHAT_WORKSPACE_SIDE_PANEL_SX` (no change of value).

## 4.29.0 - UCM-CHAT-16

Chat opens at its end, no empty chat entries, usable thread on phones. Found in the Maana staging acceptance of 2026-11-03.

- **Opening position.** The thread's bottom pin could be lost on open: the scroll event of the first move to the (still estimated)
  bottom arrives a frame later, when off-screen turns (`content-visibility`) have taken their real height, and was read as the
  reader leaving the bottom. The thread now remembers the position it set itself and ignores that event; only the reader moving
  away unpins, being near the bottom pins again. The scroll region sets `overflow-anchor: none` (browser scroll anchoring would
  move it a second time). Position-on-prepend and follow-only-at-bottom are unchanged.
- **Empty chats.** `ChatWorkspace` does not list a chat that has no turn. "New chat" creates the chat as before but lists it only
  from its first message on; pressing it while an empty chat is open (or exists) shows that chat instead of creating another.
  Chats that still carry the server's default title ("New chat", not named by the person) are read once (first page of turns) and
  hidden when empty; a failed read keeps the chat listed, a chat with a streaming or failed first turn is listed from the send.
- **Narrow screens (the workspace's narrow layout).** The thread keeps at least 45 % of the screen height, the header is 44 px, and
  the composer notice (long-conversation banner) wraps below the small breakpoint instead of being cut mid-word; its action stays
  beside it. From the small breakpoint up the notice is the one-line ellipsis as before.

No new props, no API change.

## 4.28.0 - UCM-CHAT-15

New optional `ChatWorkspace` prop `onComposeStart({ chatId })`: called when the composer of a shown chat gains focus
and when its draft goes from empty to non-empty, once each until the draft is cleared again (sent or emptied); never
per keystroke and without re-rendering the workspace. `ChatComposer` takes the matching optional `onComposeStart()`.
A shown chat now costs one catalogue request: the general catalogue is requested only while no chat is shown (at start
only when no `activeChatId` names a chat, and again when the requested chat cannot be shown); the picker-open and
after-turn refreshes are unchanged.

## 4.27.1 - UCM-CHAT-14 follow-up

The thread's bottom pin no longer depends on scroll events: switching chats re-pins explicitly, and the thread also
observes its own scroll region, so a chat mounted in a hidden host panel goes to the bottom when the panel is shown.
Found in the Maana staging acceptance of 4.27.0 (thread opened far above the bottom after mounting in a not-yet-shown
tab, and after switching chats).

## 4.27.0 - UCM-CHAT-14

Typing in a long chat relayouts only the composer. The thread's scroll region and the wide side panel are CSS
containment boundaries (`contain: strict`), the composer roots `contain: layout paint`, and each turn has
`content-visibility: auto` with `contain-intrinsic-size: auto 320px`, so the browser lays out only turns near the
viewport. Because off-screen turns take their real height only once rendered, the thread follows content growth with a
ResizeObserver while it is pinned to the bottom (opening a chat and streaming stay at the bottom). No visual change. In
the dev harness (`#chat-long-thread`, ~6,300 elements, dev build) a keystroke went from a 30-44 ms median to 6-7 ms and
the forced layout after a value change costs about 1 ms; the staging acceptance is measured after the consumer pin bump.

## 4.26.0 - UCM-CHAT-13

Typing in `ChatWorkspace` re-renders only the composer: the draft now lives in `ChatComposer`, so a keystroke no
longer re-renders the thread, `renderAnswerExtra`, `renderComposerContext` / `renderComposerExtra` or `sidePanel`
(Maana staging, 4.25.0: 780 ms median per keystroke in a ~50-turn chat with the side panel open). `ChatComposer` is
uncontrolled when `value` is not given — `onSend(text)` then receives the text and the draft clears when it returns
`true` — and new optional `draftRequest` (`{ seq, text }`) / `onDraftRequestApplied` carry a host prefill; with
`value`/`onChange` it stays controlled as before. Prefill, focus, send/clear, chat switch, Enter/Shift+Enter, Stop and
the blocked states are unchanged.

## 4.25.0 - UCM-CHAT-12

Visible change in every app: the chat model picker is a compact panel. Title "Modell"; a flat model list without
quality groups or hints; one line per model with one short muted cost value ("Abo", "≈ 2–6k Token" or the cost dots);
no provider line and no per-answer average cost; effort "Aufwand" with Low · Medium · High · Max in every language and
no hint sentence; the balance caption stays. The long-conversation alert is no longer inside the picker (the
composer's notice is unchanged). The panel is a ~300 px popover on wide viewports and a bottom sheet only below `md`,
whatever the chat container's width: `ChatWorkspace` no longer passes `sheet`, and `ModelPicker`'s `longChat` /
`onNewChat` props are gone (the explicit `sheet` prop is removed as well). The trigger label and thread captions keep their
localised effort names. New keys `Chat.subscriptionShort`, `Chat.estimateTokensShort`; `Chat.pickerTitle` shortened;
removed `Chat.level.*`, `Chat.levelHint.*`, `Chat.by`, `Chat.effortQuestion`, `Chat.effortHint(Tokens)`,
`Chat.noTokenSubscription`, `Chat.estimateTokens`, `Chat.estimatePerAnswer`.

## 4.24.0 - UCM-CHAT-11

Visible change in every app: the chat thread no longer shows the "N earlier messages left out" chip. The server
still trims the history and still sends the `history_trimmed` notice; `ChatWorkspace` ignores it. Removed with it:
the `ChatThread` prop `trimmedCount` (an old caller passing it sees no effect), the export `CHAT_THREAD_TRIMMED_SX`,
the public kit-sx registry entry `ChatThread.trimmed` in `CHAT_KIT_SX_REGISTRY`, `CHAT_NOTICE_CODES`, and the keys
`Chat.historyTrimmed_one` / `_other`. No consuming app (maana, cockpit, hram, survey_app) referenced any of them.

## 4.23.0 - UCM-CHAT-10

`ChatWorkspace` (and `ChatThread`) accept an optional `renderTurnError({ turn, chat, retry })`. For a failed or
cancelled turn with an error code, a returned node replaces the generic "answer could not be completed" alert; `null`
(or no prop) keeps the generic alert. `retry` re-sends the turn and is `undefined` where the thread is read-only.
Interrupted turns and every other state are unchanged.

## 4.22.0 - UCM-CHAT-9

Chat pieces for the DCM-CHAT-16 server data; without that data nothing changes. `ChatWorkspace` reads the per-user
period limit (`api.getLimit()`, `GET <apiBase>limit/`; a missing route counts as no limit) and passes it to
`ChatComposer`'s new `usageLimit` prop: a usage meter ("<used> of <limit> USD") below the limit, and at the limit a
disabled composer with "Monthly/Daily limit reached" and the reset date. Answers keep their stored tool steps
(`turn.tool_steps`) as chips after reload. The model picker shows "≈ <cost> USD per answer" from
`average_cost_usd_micros`. Visible change in every app: Markdown links in answers are links now. App links
(same origin) go through the new `ChatWorkspace` / `MarkdownReply` prop `onNavigate(path)` when given, external http(s)
links open in a new tab, and every other scheme stays text as before.

## 4.21.0 - UCM-SHELL-9

`AccountPage` accepts an optional `groups` declaration (`[{ key, label, order?, tabs?, visible? }]`) that replaces the
kit's My account / Management / Help groups: app labels, order, built-in tabs placed in any declared group (their own
permission checks unchanged), `extraTabs[].group` naming any declared key, and a `visible(context)` rule that hides a
group together with its tabs (also for `?tab=`). Empty groups stay hidden; unplaced tabs land in "More". Without
`groups` nothing changes.

## 4.20.0 - UCM-AUTH-15

`SignUpContent` and `SignUpPage` accept an optional `preferredSignupMode`: when the server offers that mode it is shown
first and preselected, otherwise it is ignored and the server order applies (a QR link still selects the QR mode).
Visible change in every app: the submit button of open self-signup (`self_signup_open`) now reads "Konto anlegen" /
"Create account" (new key `Auth.SIGNUP_SUBMIT_OPEN`); access-code, e-mail-domain and QR signup keep "Einladung
anfordern" / "Request invitation".

## 4.19.0 - UCM-CHAT-8

`ChatWorkspace` starts the status, catalogue and both chat-list requests together on mount and on every scope change,
instead of waiting for the status first; when the status is not `available` (or fails) the other answers are discarded
and the unavailable or error state is shown as before. New optional prop `preloadedChats` (`{ scope, results, next }`):
an active list the app already loaded for the same `scope` replaces the active-list request at the start; the archived
list is still requested, and later reloads are unchanged. Every consumer now sends catalogue and list requests also when
the assistant is not configured.

## 4.18.0 - UCM-BILL-10

`AccountPage` accepts an optional `billingOperator({ user, account }) => boolean` and passes it as the operator rule to
the billing users columns it builds when `billingUsers` is set, so status, badge and the "Ohne Abo" switch follow the
app's rule. Without the prop the superuser default stays; with `billingUsers` off nothing changes.

## 4.17.0 - UCM-BILL-9

Users tab, every app: the billing access column is a short coloured status (`accountAccessText` now returns
"Freigeschaltet", "{plan name} · bis {short date}", "Team · bis {date}", "Schreibgeschützt" or "Betreiber"; plan names from
`getMe().plans`, neutral `Billing.OP_SUBSCRIPTION` when missing, never the key) and the free-access switch moved to its own
"Ohne Abo" column without a visible label (`FreeAccessSwitch` option `hideLabel`; "–" for subscription, team and operator
rows); grant and revoke dialogs unchanged. `useBillingUsersColumn` returns two columns and takes `isOperator` (default
`user.is_superuser`). The built-in delete in `UserListComponent` is an icon button named "Löschen – {name}" and is shown
disabled on the own row instead of hidden; confirmation, permissions and app row actions unchanged. New `formatShortDate`.
New keys `Billing.OP_FREE_ACCESS_SHORT`, `OP_TEAM`, `OP_OPERATOR`, `OP_SUBSCRIPTION`, `OP_NO_SUBSCRIPTION`,
`OP_FREE_ACCESS_FOR`, `Common.DELETE_FOR`.

## 4.16.0 - UCM-CHAT-7

Opt-in compact chat composer: `ChatWorkspace` props `composerLayout` (`'standard'` default, `'compact'`) and
`renderComposerContext({ chat })`; `ChatComposer` props `layout`, `context`, `notice`; `ModelPicker` prop `shortLabel`.
Compact: a non-wrapping context row (host content, model choice at its end), a full-width input with an icon Send that
becomes Stop while running, the short model label, and the long-chat hint as one dismissible line per chat
(`Chat.longChatShort` with "Neuer Chat"). New keys `Chat.longChatShort`, `Chat.stopAnswer`, `Chat.dismissNotice`.
Without the option the composer, its texts and `renderComposerExtra` are unchanged.

## 4.15.0 - UCM-PERF-4

Opt-in `AuthProvider` prop `bootstrap` (`true` for `/api/bootstrap/`, or a same-origin path; requires
`django-core-micha` >= 3.17.0): the app shell starts from one bootstrap request instead of CSRF, `users/current`,
`auth-methods`, feed and unread count; `NotificationsProvider` takes its initial feed and count from it once for the same
person and still opens the WebSocket only after that. Any bootstrap failure falls back to the separate start requests
exactly once. New hook `useBootstrapExtension(name)` for dcm bootstrap provider payloads. Without the prop nothing
changes.

## 4.14.0 - UCM-PERF-5

New `installChunkLoadRecovery({ guardWindowMs?, reload? })` and `isChunkLoadError(error)`. Installed once at app
startup, a failed chunk load after a deploy (Vite `vite:preloadError` or an unhandled dynamic-import rejection whose
error is a fetch failure) reloads the page once; a repeat within the guard window (default 60 s, held in
`sessionStorage` across the reload) does not, and without usable storage nothing reloads. Module evaluation errors and
all other errors are left alone. Additive; nothing changes for apps that do not install it.

## 4.13.0 - UCM-AUTH-14

Composable account and profile steps for a page-based setup wizard; all additive. New exports: `SetupWizardShell`
(host-controlled single-column frame with step list, title, error, content and one action row), `SignUpContent`,
`SignupConfirmContent`, `LoginContent` (the existing page controllers without page framing; `LoginPage`, `SignUpPage`
and `SignupConfirmPage` now wrap them and behave as before), `ProfileStepContent` (names, one required statement,
optional convenience cookies, host draft bound to the person), `createTermsApi` / `defaultTermsApi`, and
`createCheckoutIdempotencyKey`. `createBillingApi()` gains `startCheckout(planKey, { context, idempotencyKey })` and
`resolveCheckoutAttempt(reference)`; `startCheckout(planKey)` sends exactly `{ plan_key }` as before. Terms acceptance
and contextual checkout require `django-core-micha` >= 3.16.0; everything else works with the existing DCM versions.
Continuations are same-origin paths only and never bypass recovery or required-security redirects. New keys
`Auth.PROVIDER_TRANSITION`, `CONFIRMATION_EMAIL_INSTRUCTION`, `TERMS_*`, `PRIVACY_*`, `CONVENIENCE_COOKIES_LABEL`,
`PROFILE_NAME_REQUIRED`, `Onboarding.COMPLETED`, `Onboarding.BACK` (de, de_informal where it addresses the person, en,
fr, sw). The dev harness has a `setup-wizard` entry (`#setup-wizard` opens it alone at the browser viewport).

## 4.12.0 - UCM-BILL-8

`SubscriptionSection` accepts an optional `onChoosePlan` callback for apps that have their own plan page. With it, the
read-only state (no access) shows the "access ended" banner and one button "Abo waehlen" (`Billing.CHOOSE_PLAN`) that
calls `onChoosePlan()`, instead of the inline plan picker; the banner's "Abo erneuern" action calls it too (when an app
passes both `onRenew` and `onChoosePlan`, `onChoosePlan` wins for the banner action). Without the prop nothing
changes: the inline picker and the existing `onRenew` behaviour stay. The active-subscription view is untouched.

## 4.11.0 - UCM-BILL-7

An entry of `AccountPage`'s `extraTabs` accepts an optional `group` naming one of the kit's navigation groups:
`my-account` (Profil, Sicherheit), `management` (Benutzer, Einladen) or `help` (Support). With it the tab appears in
that group after the kit's own tabs (in the order of `extraTabs`), in the desktop sidebar and in the phone navigation;
without `group`, or with `more` or an unknown value, it stays in "Weitere" as before. The kit's own tabs, their order
and labels are unchanged.

## 4.10.0 - UCM-BILL-6

The account section matches the Maana prototype in three places, against `django-core-micha` >= 3.13.0 (DCM-BILL-6).
The token balance is broken down by origin in a small table "Herkunft / verbleibend / gültig": one row per grant
(Kontingent, Paket, Gutschrift, Test-Guthaben, by `tokens.grants[].origin`) and the team pool (`tokens.pool`, "Team-Pool"),
each with the remaining amount, "verfällt am {Datum}" or "verfällt nicht" and a thin bar of the remaining share (on a
phone the validity moves under the row). A seat holder sees "Platz im Team-Paket von {Name}" (`seat.payer_name`) under
"Team-Platz bis {Datum}". The section "Käufe" lists every purchase of the withdrawal list: eligible ones with "Vertrag
hier widerrufen" and "bis {Datum}", withdrawn ones with "Widerrufen am {Datum}", ones past the period with
"Widerrufsfrist abgelaufen", other reasons without an action. With an older dcm (no `origin`, `pool` or `payer_name`)
the section shows today's display. New keys `Billing.ORIGIN_*`, `EXPIRES_ON`, `NEVER_EXPIRES`, `ORIGIN_LINE`,
`SEAT_PAYER`, `PURCHASES`, `WITHDRAWN_ON`, `WITHDRAWAL_PERIOD_OVER` (de, de_informal, en, fr, sw).

## 4.9.0 - UCM-BILL-5

Informal German for the whole billing surface: every `Billing.*` key now has a `de_informal` value (the "du" form where
the text addresses the person, identical to `de` otherwise), selected through the kit's existing German variant
mechanism. In German the seat is a "Platz" everywhere ("Sitzplatz" is gone: `Billing.SEATS_ADD` "Platz vergeben",
`Billing.TEAM_SEATS` "Plaetze im Team-Paket", `Billing.ERROR_SEAT_LIMIT` "Alle Plaetze sind belegt.", the seat counts).
New optional prop `seatCandidates` on `SubscriptionSection`: an array of `{ id, name, email? }` from the app. With it the
seat assignment is a select "Teammitglied waehlen" plus the button "Platz vergeben" (people who already hold a seat are
not offered; the chosen id goes to the existing `api.addSeat({ userId })`), and a team without a free seat shows only
"Alle Plaetze sind belegt." Without the prop the free text field stays exactly as before. New key `Billing.SEAT_PICK`.

## 4.8.1 - UCM-RCPT-2

`ReceiptReviewDialog` matches its prototype again. Each recognised field is one row with the columns label, value and action and a divider between rows (the label above the value on phones); the "uncertain" chip is a soft warning tint beside the action (under the value on phones); the sheet on phones is as high as its content up to the available height, with full-width actions stacked as "Alle uebernehmen", "Nur leere Felder", "Schliessen"; the wide dialog is 640 px wide with a 640 px maximum height; the currency is shown with the amount (a receipt that has a currency but no amount keeps a currency row) and applying the amount hands over amount and currency; the date has a four-digit year in the active language (the picker follows). The review no longer prints line items of the form through string conversion: both the recognised and the current items are lists, blank rows count as empty. "Only empty fields" never overwrites a filled currency. Props and the `onApply` contract are unchanged.

## 4.8.0 - UCM-BILL-2

Operator surfaces for billing and a fuller "Abo" section, against the `django-core-micha` operator endpoints
(DCM-BILL-5, dcm >= 3.7.0). `OperatorOverview` (month selector; active accounts by source, new and ended subscriptions,
packages sold, tokens granted, used and expired, AI cost and cost per token, AI cost by model) is read-only and renders
nothing without the operator right or without billing. `useBillingUsersColumn` gives the shared Users tab the column
"Zugang" (plan and end date, team seat, free access, read-only) with the switch "Ohne Abo freigeschaltet" per account
(`FreeAccessSwitch`: a mandatory reason when switching on, a confirmation when switching off; the switch only shows what
the server confirmed); `AccountPage` takes the new optional prop `billingUsers` (`true` or a billing api) and adds the
column, without it nothing changes and no request is made. `SubscriptionSection` shows plan name and period with
"renews" or "ends", the token grants with remaining amount and expiry, for a team payer "n of m seats used" with the
holders' names, and for a seat holder "team seat until"; a `me/` without the new keys renders as before.
`createBillingApi` gets `getOperatorOverview`, `listOperatorAccounts`, `grantFreeAccess`, `revokeFreeAccess`; new keys
`Billing.OP_*`.

## 4.7.1 - UCM-BILL-4

The withdrawal dialog no longer says the subscription will not renew for a token package: for `kind: token_package` it says that the unused tokens of the purchase are removed (`Billing.WITHDRAWAL_EFFECT_TOKENS`, de, de_informal, en, fr, sw).

## 4.7.0 - UCM-RCPT-1

Shared receipt capture and review, against the `django-core-micha` receipts module (DCM-RCPT-1; `consent/` and `read/`
under `apiBase`, default `/api/receipts/`). `ReceiptCaptureCard` offers the camera (`capture="environment"`) and a file
button for JPG, PNG, HEIC and PDF, scales large JPEG and PNG files on the device (HEIC and PDF pass through; at most
10 MB), shows the progress while the receipt is read and the recognised boxes on the image, and the edge states (no
consent, nothing recognised, recognition unavailable, file not readable). Without consent it shows the consent switch
and, when the host gives `onUploadOnly`, an upload-only path. `ReceiptReviewDialog` (a sheet on phones) lists each
recognised value next to the form's current one with "Apply", "Only empty fields" and "Apply all"; the host passes its
form values, field labels and extra fields and receives only the chosen values (`onApply(values, { mode })`).
`ReceiptPicker` selects among several receipts in one photo (low confidence starts unselected). `ReceiptConsentSwitch`
reads and writes the user's own consent and works on a profile page too; the text names the `provider` the host passes.
Also `useReceiptConsent`, `createReceiptsApi` / `defaultReceiptsApi` (every function overridable), `receiptFileProblem`,
`prepareReceiptFile` and `receiptsTranslations` (de/en/fr/sw, part of `uiCoreTranslations`). The kit stores nothing; the
app keeps its form and its files.

## 4.6.0 - UCM-CHAT-6

Plain model choice, summary and cost on the shared chat surface, against `django-core-micha` 3.5.0 (DCM-CHAT-13).
`ModelPicker` moves next to "Send" (new `ChatComposer` prop `actions`) and shows only the models the server offers,
grouped by quality level (`level`), with the known name, "by <provider>", an estimate "about x-y tokens per reply" (a
relative three-step scale when the server sends no tokens, "no tokens, Claude subscription" for subscription entries)
and the effort in words (Quick, Thorough, Very thorough, Maximum); the groups by driver, the "pay per use" chip and
the old effort labels are removed (keys `Chat.driver.*`, `Chat.payPerUse` gone). The catalogue is requested with the
chat (`getCatalogue({ chat })`, `?chat=<id>`) so the estimate follows the chat's length; a stored selection the
catalogue no longer offers is replaced once by the default. New optional `ChatWorkspace` props: `tokenBalance`
(footer "Balance"), `usageToTokens(usage)` (per-reply cost "<model> - <effort> - n tokens" under a reply) and
`longChatTokens` (default 40000, 0 turns it off; a notice above the composer and in the picker with "New
conversation"). `ChatThread` shows the server's summary collapsed as "Summary up to here" before the first newer turn
(plain text), from the turns page, the `history` frame and the `summarised` notice. Without the new props behaviour as
in 4.5.x apart from the picker's new look.

## 4.5.0 - UCM-BILL-3

"Withdraw contract here" for EU/EEA consumers, against the `django-core-micha` 3.5.0 withdrawal API
(`withdrawal/`, `withdrawal/<id>/preview/`, `POST withdrawal/<id>/`). `WithdrawalSection` lists only the purchases the
server calls eligible, with the 14-day deadline (purchase date plus 14 days) and a button; `WithdrawalDialog` shows the
server's refund amount and a calculation composed from the server's numbers (`describeCalculation`), confirms exactly
once and shows the result. The kit never decides eligibility or the amount itself; a 409 shows "not possible". The
section is part of `SubscriptionSection` (prop `withdrawal`, default `true`, `false` hides it). `createBillingApi`
gets `listWithdrawals`, `previewWithdrawal`, `confirmWithdrawal`; `formatPrice` takes an optional currency and
`formatDateTime` is new. New keys `Billing.WITHDRAWAL_*` (de formal, de_informal, en, fr, sw).

## 4.4.0 - UCM-BILL-1

Subscription and token surfaces in the main entry, against the `django-core-micha` billing API (DCM-BILL-1, `me/`,
`checkout/`, `portal/`, `team/seats/`; base path `apiBase`, default `/api/billing/`). `PlanPicker` (monthly/yearly
switch when both exist, team packages with seats and term, token packages with `kinds`) continues to Stripe Checkout:
the checkout and portal links are followed only when the server returns an `https://` URL, through an injectable
`redirect`. `SubscriptionSection` is the account section "Abo": the state comes only from the server (active
subscription with end date and customer portal, team payer with seat management, team member, free access, ended
access with `AccessEndedBanner` and renewal, token balance and "buy a package"). Also `TokenBalanceBadge`,
`TokenCostPreview` (the cost, alternatives and balance the app passes in), `useBilling`, `createBillingApi` /
`defaultBillingApi` and `billingTranslations` (de/en/fr/sw, part of `uiCoreTranslations`). The operator overview and the
"free access" switch are not part of this release (UCM-BILL-2, no API yet). The server does not send the plan name,
token expiry or seat-holder names, so none are shown.

## 4.3.0 - UCM-CHAT-5

`ChatWorkspace` gets three optional props; without them it behaves as in 4.2.x. `getSendContext()` (synchronous, no
arguments) is called once per `send` frame, right before it is sent, for every route: the composer, `send(text)` from
the answer slot, `sendRequest` and the retry of a failed turn. A plain object is sent as `context` on the frame
(`{ type: 'send', message, context }`, read by `django-core-micha` 3.3.0, DCM-CHAT-11); `undefined` or `null` sends no
`context`; anything else, or a thrown error, sends nothing, keeps the draft and shows the generic action-error notice
(a failed retry also keeps the failed turn on screen). The surface does not interpret or size-check the context; the core
answers `invalid_frame` for a bad or oversized one. The context never appears in the displayed turn text.
`sendRequest` (`{ id, text }`) sends `text` as the next message of the shown chat, like a typed send including
`getSendContext`. Each new `id` is handled once; with no chat shown, an archived chat, no connection, a running turn,
blank text or `activeChatId` `null` it is not sent. A request that arrives together with an `activeChatId` switch waits
for that chat. `onSendRequestHandled({ id, sent })` is called once per request so a host can fall back to
`composerPrefill` when `sent` is `false`. Give every request a fresh `id` (a counter); an `id` that was answered earlier
is treated as the same request and ignored.

## 4.2.0 - UCM-CHAT-4

`ChatWorkspace` takes two optional props so a host can control which chat is shown. `activeChatId` shows that chat
(`null` shows none, `undefined`, the default, keeps the selection internal); an id that is not in the loaded lists
triggers one reload of the lists, and an id that still cannot be found leaves the normal no-chat state. It is applied
only when the prop value changes, so a host that echoes `onActiveChatChange` back causes no extra requests.
`onActiveChatChange(chatId)` is called when the id of the shown chat changes (selection, creation, deletion as `null`,
a change driven by `activeChatId`), not for the initial state with no chat and not when the shown chat is only
archived, renamed or updated.
`composerPrefill` (`{ id, text }`) puts the text into the composer of the shown chat and focuses it; each new `id` is
applied (the same text twice, if asked twice), and a request with no chat shown, for an archived chat, or while
`activeChatId` is `null` is ignored. A prefill sent together with an `activeChatId` switch waits for the requested chat.
`renderAnswerExtra` additionally receives `send(text)`, which sends the text as the next message exactly like a typed
send, and `canSend` (false while a turn runs, for an archived chat and while disconnected). `ChatComposer` takes an
optional `inputRef`. Switching chats now clears the previous chat's content before paint.
Without the new props nothing changes.

## 4.1.0 - UCM-CHAT-3

Extension points on the `/chat` surface; with none of the new props `ChatWorkspace` renders and behaves as in 4.0.x.
New `ChatWorkspace` props: `scope` (now also sent on the chat lists and the status request), `unavailableReasonText`
(object or function mapping the server's `unavailable` reason to the app's text; generic fallback otherwise),
`sidePanel(chat)` with `sidePanelLabel` (a column next to the thread, a sheet in the narrow and compact layouts),
`renderAnswerExtra({ turn, chat, appFrames })` (under each answer, with the `app` frames that arrived during that turn),
`renderComposerExtra({ chat })`, `onAppFrame({ name, payload, chatId, turnId })`, and `layout` (`'viewport'` default,
`'container'` follows the container width below `compactBelow` px, `'compact'` always narrow). `ModelPicker` takes an
optional `sheet` boolean. A `history_trimmed` notice shows a quiet chip with the number of left-out messages. New texts
`Chat.notAvailableHere`, `Chat.historyTrimmed_one/_other` and the fallback `Chat.sidePanel` (de/en/fr/sw). Built
against the `django-core-micha` DCM-CHAT-10 contract.

## 4.0.1 - UCM-DEP-3

The `exports` map no longer lists `./package.json`; the public entries are exactly `.`, `./charts`, `./chat` and `./markdown`.

## 4.0.0 - UCM-DEP-2

Breaking: a consumer installs only the peers of the features it imports. The package gets an `exports` map, so deep
imports such as `.../dist/...` no longer resolve. Only `dist`, `README.md` and `CHANGELOG.md` are published.

Peers: `react-helmet` is gone (the seven auth/account pages render a native React 19 `<title>`, text unchanged).
`@mui/icons-material` is now a required peer (it was used at runtime but only a devDependency), same range as
`@mui/material`. `i18next` is `>= 26.2.0`. `@mui/x-charts`, `react-markdown` and `remark-gfm` are optional peers,
needed only for the sub-paths below. `react-markdown` and `remark-gfm` are no longer dependencies.
`qrcode.react` stays a required peer: `AccountPage` renders `QrSignupManager`, so QR stays in the main entry.

| Old import (main entry) | New import | Optional peers needed |
|---|---|---|
| `ChartFrame`, `BarChart`, `LineChart`, `TimeSeriesChart`, `ScatterChart`, `ScatterReferenceCurve`, `ScatterReferenceLine`, `scaleBubbleRadius` | `@micha.bigler/ui-core-micha/charts` | `@mui/x-charts` |
| `ChatWorkspace`, `ChatList`, `ChatThread`, `ChatComposer`, `ModelPicker`, `useChatSocket`, `createChatApi`, `defaultChatApi` | `@micha.bigler/ui-core-micha/chat` | `react-markdown`, `remark-gfm` |
| `MarkdownReply` | `@micha.bigler/ui-core-micha/markdown` | `react-markdown`, `remark-gfm` |

Unchanged in the main entry: `getNeutralChartPalette`, `useNeutralChartPalette`, the `formatShort*` and chart
formatter helpers, `yearTickInterval`, `chartsTranslations`, `chatTranslations`, auth, messaging, notifications,
onboarding, layout and theme exports.

`KIT_COMPONENT_SX_REGISTRY` now lists only components of the main entry. The sx registry entries of the moved
components are `CHARTS_KIT_SX_REGISTRY` (from `/charts`) and `CHAT_KIT_SX_REGISTRY` (from `/chat`); concatenate them
where a check needs the full set. The theme (`createAppTheme`) no longer reaches charts, chat or markdown modules.

## 3.14.4 - UCM-DEP-1

Dependency updates. The runtime dependency `@fontsource/dm-sans` moves to ^5.3.0; the peer dependency ranges are
unchanged. Tooling: TypeScript 7 (`moduleResolution: Bundler` in `tsconfig.build.json`), vitest 5, jsdom 30, pnpm 12
and updated GitHub Actions in both workflows. No source or API change.

## 3.14.3 - UCM-CHAT-1 publish fix

3.14.0 to 3.14.2 were never published: `themeCompleteness` rejected the chat components' inline `sx` on baseline-styled
MUI components. The chat surface now follows the kit convention (exported top-level `sx` constants registered in
`KIT_COMPONENT_SX_REGISTRY`; no `sx` that repeats a theme value such as the button minimum height). No behaviour
change; this release contains everything from 3.14.0 to 3.14.2.

## 3.14.2 - UCM-CHAT-2

The chat model picker shows readable, translated names for the drivers `claude_cli`, `anthropic_api` and
`openai_api` as group heading and accessible name (`Chat.driver.<id>`, de/en/fr/sw). An unknown driver id still
appears as its raw id. No other chat text or behaviour changes.

## 3.14.1 - UCM-CHAT-1 post-landing review

`ChatThread` starts at most one older-turns request at a time, also for rapid scroll events. `ModelPicker` shows no
trailing separator when a chat has no effort set.

## 3.14.0 - UCM-CHAT-1

New shared AI chat surface. `ChatWorkspace` shows the user's chats (rename, archive, restore, delete), streams
answers into a thread, renders them as Markdown (no raw HTML, no images, links as text), shows the sources of each
answer as chips and lets the user pick model and effort per chat. The parts are exported on their own:
`ChatList`, `ChatThread`, `ChatComposer`, `ModelPicker`, `MarkdownReply`, `useChatSocket`.
`createChatApi(overrides, { apiBase })` returns the full default REST client; overriding one function keeps the
others. Strings are in `chatTranslations` (de, en, fr, sw), included in `uiCoreTranslations`. Adds the dependencies
`react-markdown` and `remark-gfm`. The wire shape (URLs, frame and field names) is isolated in `src/chat/wire.js`
and follows `django-core-micha/DCM-CHAT-1`.

## 3.13.2 - UCM-AUTH-13

`ProfileComponent` preserves edited names and consent values when the same person's
context data refreshes. Untouched fields still receive server updates. Account changes
and logout reset the form, keeping edits and consent isolated between people.

## 3.13.1 - UCM-SHELL-8

`SectionNav` now renders grouped and overview navigation buttons inside list items on
desktop and in the mobile drawer. Selection, callbacks, labels and spacing are preserved.

## 3.13.0 - UCM-AUTH-12

`AccountPage` accepts `showProfileStatements` (default `true`). Set it to `false` in consumers
without privacy/cookie statement endpoints to suppress the statement panels and their requests.
Both existing consent controls and their submitted values remain available.

## 3.12.0 - UCM-THEME-18

The shared type scale now uses h1–h5 sizes of 36/32/28/24/20px, h4 steps to 23px below `sm`, and subtitle1 is 13px; every adopted app changes on its next bump, with hram, jg-ferien, kerzenziehen, spesix, and fitness-monitor moving screen titles from h5 to h4, while survey_app should remove its 800/700 weights and h4 `2.125rem`/400 override and decide its h3 page titles (24px to 28px), closing the held `SVA-THEME-1` typography revert. An app h4 `fontSize` override retains the baseline’s 23px mobile step (survey_app currently sets `2.125rem`); heading weights are fixed at 600, so apps should not override them per level. All other adopted apps need only bump; webshop-guenter, Kira, Cinevia, and Gustav are unaffected.

## 3.11.2 — UCM-THEME-16

The "Signup Access / valid until" box in `QrSignupManager` now takes `background.subtle` instead of the fixed light `grey.50`,
so its text stays readable in dark mode (2.00:1 before). In light the ground moves from `#FAFAFA` to `#F4F5F6` (1.05:1 step).
The white ground behind the QR code itself is unchanged on purpose.

## 3.11.1 — UCM-I18N-5

`UserListComponent`'s pagination range text ("1–4 of 4") now goes through `labelDisplayedRows`,
translated in all four supported locales (de/fr/en/sw), including the "more than" wording for an
unbounded count. Previously only `labelRowsPerPage` was translated, so MUI's English default leaked
through regardless of locale.

## 3.11.0 — UCM-THEME-14

Added dark-mode composition to `createAppTheme` from the central dark token baseline, including own-surface
contrast derivation, safe primary/status colours, adaptive data series, dark overlays, scrim, and autofill.
The light theme output remains unchanged.

## 3.10.0 — UCM-TEST-1

Added the exported `checkKitIntegration` consumer check for app i18n, providers, kit page rendering, and auth error translation wiring.

## 3.9.1 — UCM-AUTH-11

`UserListComponent` no longer offers an administrator the delete action for their own account, including when a consumer-supplied `canDeleteUser` callback returns true.

## 3.9.0 — UCM-AUTH-10

Kit auth errors now resolve through explicit backend i18n keys, field-specific keys, code translations,
backend messages, and caller defaults, so a raw backend code is never shown. The auth API client also sends
the active UI language as `Accept-Language` on every request, and the auth catalog now includes field-specific
`invalid` and `required` messages for kit-submitted fields in all four supported languages.

## 3.8.0 — UCM-THEME-15

`createAppTheme` can now derive baseline status `main` colours and control-border colours against the theme's own
page background when their WCAG contrast would otherwise fail. Values that already pass remain byte-identical, and
app-supplied values are unchanged. When a status `main` is derived, its `light` and `dark` shades move with it too,
so components using `error.dark` for hover may change on tinted pages.

Only notable, user-facing changes. Not every version — see `WORK_ORDERS.md` for the full history.

## 3.7.0

- `UCM-PRIM-2`: Added the `EmptyState` primitive with icon, title, description, action, and theme tokens.
- `UCM-SHELL-7`: Improved `UserMenu` avatar-initial contrast to at least 4.5:1 against `primary.main` on any theme.
- `UCM-MSG-20`: Kept `Composer` usable at 375px, rendered only safe `http`/`https` message links, and added
  read-ratio tooltip behavior that hides when there are no recipients.
- `UCM-AUTH-9`: Kept the password-invite form visible after server-side password rejection, made success wait for
  an explicit login action, explained disabled self-signup, and confirmed successful role changes.
- `UCM-I18N-4`: Added the `createUiCoreTranslations({ germanVariant })` factory for informal German and translated
  hard-coded user/admin messages across all four locales.

## 3.6.0 — AUTH-8

**Behavior change, not purely additive — re-check error displays after adopting this version.**
`extractErrorInfo` (`src/utils/auth-errors.js`) previously returned the hardcoded, untranslated
literal `'GENERIC'` as the `.code` for ANY backend error shaped `{"detail": "..."}` — Django's
generic error format, produced by DRF's `Throttled`/`Http404`/`PermissionDenied` and any unhandled
`APIException`. This unconditionally overrode every caller's own, properly translated
`defaultCode` (all 39 call sites in this repo already pass one). Fixed: the `{detail}` fallback now
returns `code: null`, so `normaliseApiError`'s existing `info.code || defaultCode` correctly falls
back to the caller's default instead. `.message` still carries the raw `detail` text unchanged.

Also closes 7 translation gaps found while auditing every `defaultCode` in use (`Auth.RECOVERY_LOGIN_FAILED`,
`Auth.USER_LIST_FAILED`, `Auth.USER_DELETE_FAILED`, `Auth.USER_ROLE_UPDATE_FAILED`,
`Auth.USER_SUPPORT_UPDATE_FAILED`, `Auth.PASSKEY_CANCELLED`, `Auth.MFA_CHALLENGE_FAILED`) — these
existed as fallback codes in the source but had no translation entry in any of the 4 shipped
locales, so they would have rendered as a raw, untranslated key even with the code-precedence fix
above. All 39 in-use `defaultCode` values are now confirmed translated in `de`/`en`/`fr`/`sw`.

## 3.5.1 — AUTH-7

`loginWithPassword`'s "already authenticated" (409) retry — the re-fetch of the current user when
allauth reports a still-valid session — no longer lets a second failure (e.g. the account's own
request quota being exhausted elsewhere) escape as a raw, unnormalised error. It now goes through
the same `normaliseApiError` path every other login failure already uses, so the caller (any app's
`LoginPage`) gets a `.code` it can translate instead of a bare exception. The success path (409 +
successful retry) is byte-identical; no prop/behavior contract changed for any existing caller.

## 3.5.0 — MSG-19

`DirectMessageLauncher`'s recipient picker is now a searchable MUI `Autocomplete` instead of a
flat, unfiltered list — the same "a picker without search stops working long before the list feels
long" pattern already established elsewhere in this fleet. The public prop contract (`candidates`,
`scope`, `onOpen`) and the selection/scope-resolution logic are unchanged; only the picker's own
rendering changed. One new i18n key, `MessagingDirect.NO_MATCHES` (shown when a typed query
matches nothing), plus a reworded `MessagingDirect.CANDIDATES` (now an instruction-style field
label, "Select recipient", rather than the old `<List aria-label>` text) — both in all four
languages this repo ships (de/en/fr/sw).

## 3.4.0 — AUTH-6

`QrSignupManager` gains two optional props, both backward-compatible (existing callers keep
today's behaviour unchanged): `registrationContext` (merged into the generated QR's
`registration_context`, letting a consumer scope the signup to e.g. a specific department) and
`defaultMaxRedemptions` (overrides the component's own low default, for a poster-scale code meant
to be scanned by many people). Fixed in the same change: a context change combined with a
previously-customized redemption count could fire a redundant `createSignupQr` call.

## 3.3.1 — UCM-CHART-18

**Exported PNGs no longer contain interactive controls — buttons, drill-down links, and the like
are gone from the image, while an interactive chart legend (MUI's own, e.g. a
`toggleVisibilityOnClick` legend) keeps every pixel of its swatch and label — only its
clickability is dropped, which a static image never had anyway. A rotated element (e.g. a legend
swatch drawn as a diamond) now exports rotated instead of square.** Since `3.3.0` the PNG export
rasterises `ChartFrame`'s whole `chartRef` box, which wraps a panel's `children` — any button or
link a panel renders alongside its chart (an info affordance, a "view details" link) was
rasterised straight into every exported image. Fixed generically here rather than by moving each
panel's controls elsewhere: an exported image should show what the chart *communicates*, not what
can be *clicked*, and that is a property of the element kind, not of any one panel's layout
choices. `transform` was also missing from the properties this package inlines onto an export, so
a CSS-rotated element silently lost its rotation; both exports (SVG and PNG) now carry it.

This is a patch, not a minor: it repairs behaviour `3.3.0` itself introduced (interactive controls
were never meant to appear in an export) rather than changing what a correctly-shaped export
contains.

## 3.3.0 — UCM-CHART-17

**The PNG export now includes the legend, size key, and footnotes — the SVG export still doesn't,
deliberately.** Both exports used to clone-and-serialise the same raw `<svg>`: no theme styles
carried over (a standalone viewer applied bare SVG defaults, the "graphically massively different"
symptom reported), and only the chart itself was captured — a panel's hand-built HTML legend and
its size-key SVG (rendered as siblings of the chart since `HRAM-RES-39`/`HRAM-VIS-2`) were silently
dropped from every export.

The two formats now keep two different, explicit promises instead of one broken shared one:

- **Export SVG** — the chart's own vector surface, with computed styles (font, colour, stroke)
  inlined so it renders correctly standalone. Chart only, no legend — that's what a portable,
  editable vector file is for.
- **Export PNG** — the whole card as shown: chart, legend, size key, footnotes. Rasterises the
  actual container instead of the chart's SVG alone.

Both buttons now carry a tooltip stating the difference, since the label alone no longer says so.

No new dependency: both paths route through the platform's own SVG → `Image` → `<canvas>`
pipeline. The PNG path specifically loads its intermediate SVG via a `data:` URI rather than a
`blob:` URL — an `<svg>` containing a `<foreignObject>` (needed to rasterise arbitrary HTML)
taints the canvas unconditionally in Chrome when loaded via `blob:`, confirmed live; a `data:` URI
does not.

## 3.2.1 — UCM-CHART-16

**A horizontal-axis chart with a title, or a large-enough tick font, could render every tick
label blank.** The x-axis tick band reserved a flat, font-size-independent floor; MUI's own
internal fit check (`shortenLabels`, against `tickLabelsMaxHeight`) blanks every tick label the
moment the real rendered text is even slightly taller than that floor leaves room for once MUI's
own tick/gap overhead — and, when a title shares the same band, its own gap too — is subtracted.
Correctly positioned tick marks with zero visible label text is the exact, easy-to-misread
signature; two hram consumers had independently patched around it with the same empirically
measured `height: 56` before this was traced to its shared-core cause.

The band is now derived from the actual tick font size (and whether an axis title shares it)
instead of the flat floor, matching MUI's real fit check rather than only its generic default.
Patch, not minor: this repairs existing behaviour — the SAME size tokens render at the SAME
heights (`UCM-CHART-15` is untouched) — the only change is the flat tick band growing by a few
pixels on charts that were previously either mis-sized or silently blanking their labels. The
rotated-tick path (`xLabels: "angled"`) is unaffected.

## 3.2.0 — UCM-CHART-15

**Breaking visual change: every existing chart using a `size` token — including the default
`standard` size — becomes 80px taller; `standard` is now 400px.** The chart `size` scale shifts
up one step and gains two new steps above the old ceiling:

| token | before | after |
|---|---|---|
| `compact` | 240px | **320px** |
| `standard` | 320px | **400px** |
| `tall` | 400px | **480px** |
| `extra_tall` | — | **560px** (new) |
| `super_tall` | — | **640px** (new) |

This redraws every chart already using a `size` token, in every consumer on `ui-core-micha` `3.x`.
The 10-unit step is unchanged; every value stays a clean multiple of the theme's 8px spacing unit.

**Why:** `tall` was the tallest token available, and hram had already needed the documented
`height` px escape to get past it — a scale that forces its own escape ends too early.
`standard`'s old 320px value was a migration guardrail from `UCM-CHART-12` (pinned to the
pre-existing deployed default so that migration did not itself redraw anything), not a design
verdict on its own merits; the operator judged the whole scale too cramped on its own merits and
chose to correct it now, before the fourteen remaining apps still on `2.x` migrate onto it.

**This is a breaking change shipped as a minor**, by explicit operator decision (`2026-08-24`),
against the Expertenchat's recommendation of a major. No consuming app is on `3.x` except hram, so
the practical blast radius is one application; hram's own adoption and visual verification is a
separate, deliberate work order (`HRAM-CHT-5`), not automatic from this release.

## 3.1.2 — UCM-CHART-14 follow-up

**The census script shipped in `3.1.1` worked; its test suite never ran.** `scripts/chart-api-census.mjs`
began with `#!/usr/bin/env node`. Node strips a shebang when executing a file directly, so the script
behaved correctly and its output was trustworthy — but Vite's module runner does not strip it, so any
test importing the module died at collection with `SyntaxError: Invalid or unexpected token`. The
suite reported `1 failed | 2 passed` with **0 of its 22 census tests collected**.

- Shebang removed; the script is invoked as `node scripts/chart-api-census.mjs <workspace-root>`, which
  is how it was already documented and run. A comment in its place records why: a shebang is invisible
  to direct execution but breaks any loader that pulls the file through an ESM graph, so re-adding one
  fails nothing user-facing and only takes out the tests.
- No change to the census logic, its output, or anything in the published runtime surface. The 22
  fixture tests were already correct; they now execute (118 passing across the chart suite, up from 96).

## 3.1.1 — UCM-CHART-14

**Corrects a wrong record from `3.1.0`, and a runtime error message that stated the opposite of
what actually happened. No API change in this version.**

`3.1.0` (`UCM-CHART-13`) removed `ChartFrame`'s `height` and `aspect` props, and claimed — in the
docblock, in `docs/CHART-LAYOUT.md`, and in the commit message — that no consumer passed `aspect`.
**That measurement was false.** A parser-based census (`scripts/chart-api-census.mjs`, ground truth
over a `head`-truncated grep that had missed them) found **four live call sites in
fitness-monitor** (`BodyHistoryPage.jsx` ×2, `EnvironmentPage.jsx` ×2) that do pass `aspect`, and
whose cards visibly change shape once `3.1.0`+ is adopted — `aspect` was genuinely applied
(`aspectRatio` on the card box) through `3.0.1`, not a no-op.

**The removal itself is not reverted** — the operator confirmed this stands. What changes here:

- The dev-mode error `<ChartFrame>` throws when a caller still passes `aspect` no longer claims the
  prop "was never applied". It now says plainly that it WAS applied, that this is a real visible
  change, and that `size` on the chart inside the frame is the replacement if a chart's own height
  was meant.
- The false "no consumer passes it" claim is corrected — not deleted — everywhere it shipped
  (`ChartFrame.jsx`'s docblock, `docs/CHART-LAYOUT.md`, `tests/ChartFrame.test.jsx`'s comment) so
  the record shows what was measured, both times.
- A new dev script, `scripts/chart-api-census.mjs`, parses (does not grep) every sibling repo's use
  of the four chart presets and `ChartFrame`, reporting exactly which of `aspect`/`height`/
  `minHeight`/`margin`/`xAxisAngle` each call site still carries, with file:line. Not part of the
  package's runtime surface — a workspace-local tool for the next migration WO.

**This is a patch, not a major**, even though an applied prop was removed: no consumer has crossed
`3.1.0` yet (hram is on `3.0.1`, fitness-monitor on `3.0.1` in its working tree, jg-ferien on
`2.41.1`), and the break is not silent — `assertRemovedChartProp` throws in dev at the exact call
site, which is what a major version's "read the release notes" warning exists to approximate in the
first place. Migrating fitness-monitor's four call sites is `FM-CHART-1`'s scope, not this one's.

## 3.1.0 — UCM-CHART-13

`ChartFrame` no longer accepts `height` or `aspect` — only `minHeight` (the card floor) is applied.
Both now throw a dev-mode error naming the replacement. See `3.1.1` above for a correction to this
version's own release notes.

## 3.0.1 — UCM-CHART-12 (fix round)

Follow-up fixes to `3.0.0`'s chart layout model after a second, independent review round: a
secondary (right-positioned) y-axis's width is now accounted for, `xLabels="auto"` decides rotation
from the label's real measured width rather than a character count, a blank-formatted y-axis
collapses its reserved band to zero the same way the x-axis case does, and the resolver now reserves
space for wherever a legend actually renders (`slotProps.legend.position`), not just the
`legendPosition` prop alone.

## 3.0.0 — UCM-CHART-12

**Breaking.** One layout model replaces the chart presets' `minHeight`/`height`/`aspect`/`margin`/an
implicit rotation prop with `resolveChartLayout`, driven by `size`
(`"compact"`|`"standard"`|`"tall"`, + a `height` px escape) and `xLabels`
(`"auto"`|`"horizontal"`|`"angled"`). Every reserved band now derives from its own content and
collapses to zero when empty. See `docs/CHART-LAYOUT.md` for the full migration guide.
