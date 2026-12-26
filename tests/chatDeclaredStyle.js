// jsdom cannot lay out a grid. These helpers read what the rendered element's emotion class declares, so a test can tell
// a one-line composer ("field controls") from a two-row one.
const sheetText = () => [...document.querySelectorAll('style')].map((node) => node.textContent).join('\n').replace(/\s*([:;{}])\s*/g, '$1');

/** The declarations of the element's own emotion classes, joined into one string without spaces around ":" and ";". */
export function declaredStyle(element) {
  const text = sheetText();
  return element.className.split(/\s+/).filter((name) => name.startsWith('css-')).map((name) => {
    const match = new RegExp(`\\.${name.replace(/[^\w-]/g, '\\$&')}\\{([^}]*)\\}`).exec(text);
    return match ? match[1] : '';
  }).join(';');
}

/** The grid that holds the text field and the controls: parent of the field's wrapper. */
export const composerGrid = (input) => input.closest('.MuiTextField-root').parentElement;
