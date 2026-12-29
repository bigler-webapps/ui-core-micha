// Preview fixtures of reading an answer aloud: `/?fixture=read-aloud-<state>#chat-surface`.
// A simulated speech output stands in for the voices of the device: a German and an English voice that work on the
// device, an online German voice that the chat must not take, and no Swahili voice. The states are reached by
// clicking the real speaker: in `reading` the simulated voice starts and never ends, in `failed` it reports an error.

export const READ_ALOUD_STATES = ['idle', 'reading', 'no-voice', 'failed', 'last-line', 'last-line-reading'];
export const readAloudStateOf = (fixture) => {
  const state = typeof fixture === 'string' && fixture.startsWith('read-aloud-') ? fixture.slice('read-aloud-'.length) : null;
  return READ_ALOUD_STATES.includes(state) ? state : null;
};

const source = (label) => ({ label, folder: 'Interviews', reference: `Interviews/${label}` });
const GERMAN_TURN = {
  id: 1,
  seq: 1,
  user_text: 'Welche Themen kommen in den Interviews häufig vor?',
  assistant_text: 'In den freigegebenen Passagen geht es vor allem um **Zugang und Kosten**. Drei Punkte kommen immer wieder vor:\n\n- Der Weg zur nächsten Klinik dauert oft über eine Stunde.\n- Die Fahrt kostet für viele mehr als die Behandlung.\n- Am Wochenende ist niemand erreichbar.\n\nSoll ich dir die Fundstellen zusammenstellen?',
  state: 'completed',
  sources: [source('Interview 1'), source('Interview 2'), source('Interview 3')],
};
const ENGLISH_TURN = {
  id: 2,
  seq: 2,
  user_text: 'Please answer in English: what do people say about the cost?',
  assistant_text: 'Most people talk about transport, not about the treatment itself. Two of them borrowed money from relatives to pay for the trip.',
  state: 'completed',
  sources: [source('Interview 1'), source('Interview 4')],
};
const SWAHILI_TURN = {
  id: 1,
  seq: 1,
  user_text: 'Wie sagt es die Person im zweiten Interview selbst?',
  assistant_text: 'Safari ya kwenda hospitali ni ndefu, na nauli ni ghali kuliko matibabu.',
  state: 'completed',
  sources: [source('Interview 2')],
};

// Answers without sources that end in different ways: a short line, a full line, a list, a table and code.
const LAST_LINE_TURNS = [
  'Die Anreise ist am Freitag um 18 Uhr. Bring bitte einen Schlafsack und gute Schuhe mit.',
  'Am Samstag wandern wir zum See. Das Mittagessen nehmen wir mit, und am Abend grillieren wir alle zusammen beim Haus am Waldrand.',
  'Das brauchst du:\n\n- Schlafsack\n- Regenjacke\n- Taschenlampe',
  'So sieht der Samstag aus:\n\n| Zeit | Programm |\n| --- | --- |\n| 09:00 | Wanderung |\n| 18:00 | Grillieren |',
  'Der Befehl dafür:\n\n```\nnpm run build\n```',
].map((text, index) => ({ id: index + 1, seq: index + 1, user_text: ['Wann geht es los?', 'Und am Samstag?', 'Was nehme ich mit?', 'Gibt es ein Programm?', 'Und der Befehl?'][index], assistant_text: text, state: 'completed', sources: [] }));

export const readAloudTurnsOf = (state) => (state?.startsWith('last-line') ? LAST_LINE_TURNS : state === 'no-voice' ? [SWAHILI_TURN] : [GERMAN_TURN, ENGLISH_TURN]);

const voice = (name, lang, localService, isDefault = false) => ({ name, lang, localService, default: isDefault, voiceURI: name });
const VOICES = [voice('Anna', 'de-DE', true, true), voice('Google Deutsch', 'de-DE', false), voice('Daniel', 'en-GB', true)];

let installed = false;

/** Installs the simulated speech output once per page (before the workspace renders). */
export function installReadAloudSimulation(state) {
  if (installed) return;
  installed = true;
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  // A browser has `speechSynthesis` as a getter only, so it is redefined rather than assigned.
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: {
      getVoices: () => VOICES,
      addEventListener() {},
      removeEventListener() {},
      cancel() {},
      speak(utterance) {
        setTimeout(() => {
          if (state === 'failed') utterance.onerror?.({ error: 'synthesis-failed' });
          else utterance.onstart?.({});
        }, 0);
      },
    },
  });
}

let driven = false;

/** Clicks the speaker below the first answer, so that `reading` and `failed` appear without a click of the viewer. */
export async function driveReadAloudFixture(host, state) {
  if (driven || !['reading', 'failed', 'last-line-reading'].includes(state)) return;
  driven = true;
  const started = Date.now();
  for (;;) {
    const button = host.querySelector('button[aria-label="Antwort vorlesen"]');
    if (button) { button.click(); return; }
    if (Date.now() - started > 10000) throw new Error('The fixture did not reach its state.');
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
}
