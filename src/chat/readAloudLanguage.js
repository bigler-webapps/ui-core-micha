// Which language an answer is written in: German, English, French or Swahili, decided from common words alone
// (no dependency, no server). A wrong guess would read the text with a foreign voice, so doubt means "none".

export const READ_ALOUD_LANGUAGES = ['de', 'en', 'fr', 'sw'];

// The most common words of each language. A word that several lists share counts for each of them only in part.
const WORDS = {
  de: 'der die das und ist sind war nicht kein keine ein eine einer einen einem eines mit von für auf auch es sich den dem des zu im am um zum zur sind wird werden wurde hat haben kann können ich du wir sie er ihr mir dir oder aber wenn dass wie noch nur nach bei aus über vor mehr sehr immer wieder alle allem diese dieser dieses hier dort dann doch schon als so bitte danke gerne ja nein was wer wo gibt eins zwei drei vier fünf sechs sieben acht neun zehn',
  en: 'the and is are was were of to in on at that it for with as be this these have has had not no you your they their from but which can will would should about what when where there here been more most some any all one two into than them then if or so do does did we our i he she his her its my me yes please thank',
  fr: 'le la les de des du un une et est sont été en dans pour pas ne que qui quoi avec sur au aux ce cette ces ils elles nous vous je il elle on mais ou où plus par être avoir ont fait peut très comme aussi leur leurs sans entre son sa ses se si tout tous toute oui non bien voici merci chez dont a y n l d c j qu beaucoup moins personne rien jamais toujours aussi donc alors',
  sw: 'na ya wa kwa ni la za katika kuwa hii huu hizo hizi hiyo hilo kwamba lakini au pia sana kama yake wake wao yao zao sisi yetu hata bado kuliko zaidi watu wengi kila ili ambao ambayo ambalo hakuna cha vya mimi wewe yeye tu je ndiyo hapana habari asante sasa tena baada kabla siku mwaka kwenda safari nauli ndefu ghali',
};
// The same for other languages that answers may be written in: a text where one of them leads has no speaker.
const OTHER_WORDS = {
  es: 'el la los las de del que y en un una unos es son por para con no se su sus más pero como muy esta este estos hay fue sin sobre también porque cuando donde qué sí ya está están al lo le',
  it: 'il lo la i gli le di del della che e è in un una per con non si sono più ma come anche questo questa nel nella sul al alla da dei degli delle molto sono perché quando dove',
  pt: 'o a os as de do da dos das que e é em um uma para com não se mais mas como muito também esta este são no na nos nas por porque quando onde já está ao',
  nl: 'de het een en is zijn van in dat niet voor op met ook aan maar als bij nog naar wordt worden deze dit om er ze hij wij ik je u te die dan meer veel',
};
const LANGUAGE_SETS = Object.entries({ ...WORDS, ...OTHER_WORDS }).map(([lang, list]) => [lang, new Set(list.split(' '))]);
const SHARED = LANGUAGE_SETS.reduce((counts, [, set]) => {
  for (const word of set) counts.set(word, (counts.get(word) || 0) + 1);
  return counts;
}, new Map());
// Letters that give a language away.
const MARKS = { de: /[äöüß]/g, fr: /[èêëçœùî]/g, es: /[ñ¿¡]/g, pt: /[ãõ]/g };

const MIN_WORDS = 4;
const SHORT_TEXT_WORDS = 8;
const MIN_SHARE = 0.15; // the common words of a language make up far more of a real text than this
const LEAD = 1.3;

const wordsOf = (text) => String(text || '').toLowerCase().match(/\p{L}+/gu) || [];

/**
 * The language of `text`: `'de' | 'en' | 'fr' | 'sw'`, `fallback` when the text is too short to tell,
 * and `null` when a longer text is none of the four (or not clear).
 */
export function recogniseLanguage(text, fallback = null) {
  const words = wordsOf(text);
  if (words.length < MIN_WORDS) return fallback;
  const lower = String(text).toLowerCase();
  const scores = LANGUAGE_SETS.map(([lang, set]) => {
    let hits = 0;
    for (const word of words) if (set.has(word)) hits += 1 / SHARED.get(word);
    if (MARKS[lang]) hits += Math.min(2, (lower.match(MARKS[lang]) || []).length) * 0.5;
    return { lang, hits };
  }).sort((a, b) => b.hits - a.hits);
  const [best, second] = scores;
  const short = words.length < SHORT_TEXT_WORDS;
  if (best.hits === 0) return short ? fallback : null;
  const needed = short ? 0.3 : Math.max(1, words.length * MIN_SHARE);
  if (best.hits < needed || best.hits < second.hits * LEAD) return null;
  return READ_ALOUD_LANGUAGES.includes(best.lang) ? best.lang : null;
}

/** The language of the app as one of the four, or `null`. */
export function appLanguageOf(language) {
  const code = String(language || '').toLowerCase().split(/[-_]/)[0];
  return READ_ALOUD_LANGUAGES.includes(code) ? code : null;
}
