/**
 * What the buttons of the controller in use are called, and which of them confirm and go back in menus.
 * PURE — sibling imports only, no DOM; the pad's family and the saved prompt style come in as arguments.
 *   PROMPT_STYLES                 the styles a player can pick in Settings → Button prompts (besides Auto)
 *   GLYPHS                        style → standard button index → the name printed on that button
 *   glyph(style, index)           one button's name ('' when the style has no name for it)
 *   styleFor(pad, promptStyle)    the style to show: the player's pick, else a guess from the pad
 *   menuButtons(style)            { confirm, back } as standard button indices
 * Standard mapping: 0 bottom · 1 right · 2 left · 3 top · 4 / 5 bumpers · 6 / 7 triggers · 8 View · 9 Start.
 * Nintendo prints A on the right button and B on the bottom one, and confirms with A: on the 'nintendo' style (and
 * on a single Joy-Con) the right button confirms and the bottom one goes back. Every other style confirms with the
 * bottom button. Windows XInput and Steam Input hide a pad's real brand, so the guess can be wrong: the player's
 * pick always wins, for the names and for confirm / back alike.
 */

/** The styles offered in Settings → Button prompts, after Auto. */
export const PROMPT_STYLES = Object.freeze(['xbox', 'playstation', 'nintendo', 'deck']);

const names = (...list) => Object.freeze(Object.fromEntries(list.map((name, index) => [index, name])));
/**
 * Button names per style, by standard button index (0–9). 'joycon' is internal — one Joy-Con held sideways, named
 * by position because its printed letters point the wrong way; it is never offered as a setting.
 */
export const GLYPHS = Object.freeze({
    xbox: names('A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu'),
    playstation: names('✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options'),
    nintendo: names('B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+'),
    deck: names('A', 'B', 'X', 'Y', 'L1', 'R1', 'L2', 'R2', 'View', 'Menu'),
    joycon: Object.freeze({ 0: 'bottom button', 1: 'right button', 2: 'left button', 3: 'top button', 4: 'SL', 5: 'SR', 8: '+ or − button', 9: '+ or − button' }),
});

/** The name of standard button `index` in `style`; '' for a button or a style without one. */
export function glyph(style, index) {
    if (typeof style !== 'string' || !Object.hasOwn(GLYPHS, style)) return '';
    const table = GLYPHS[style];
    return Object.hasOwn(table, index) ? table[index] : '';
}

/**
 * The prompt style to show for a pad.
 * @param {{ family?: string, deck?: boolean, single?: boolean }} [pad] the pad in use: its family
 *   (padFamily.js), whether it is a Steam Deck's own controls, whether it is one Joy-Con on its own
 * @param {string} [promptStyle] the saved Button prompts setting; one of PROMPT_STYLES wins over the guess,
 *   'auto' (or anything else) leaves it to the pad
 * @returns {'xbox' | 'playstation' | 'nintendo' | 'deck' | 'joycon'}
 */
export function styleFor(pad, promptStyle = 'auto') {
    if (PROMPT_STYLES.includes(promptStyle)) return promptStyle;
    const { family, deck, single } = pad ?? {};
    if (single === true) return 'joycon';
    if (family === 'switch') return 'nintendo';
    if (family === 'playstation') return 'playstation';
    if (family === 'steam' && deck === true) return 'deck';
    return 'xbox';
}

const NINTENDO_MENU = Object.freeze({ confirm: 1, back: 0 });
const DEFAULT_MENU = Object.freeze({ confirm: 0, back: 1 });
/** Which buttons confirm and go back in menus: the right and the bottom one on Nintendo pads, the reverse elsewhere. */
export function menuButtons(style) {
    return style === 'nintendo' || style === 'joycon' ? NINTENDO_MENU : DEFAULT_MENU;
}
