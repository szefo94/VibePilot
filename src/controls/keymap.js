/**
 * Key bindings: the pure logic between a pilot's stored bindings (schema.js: action → KeyboardEvent.code list) and
 * the keyboard. PURE — sibling imports only, no DOM, no browser globals — so the Node tests can load it.
 *   RESERVED                    codes that can never be bound: Escape (pause / back), Enter (start / confirm), Tab
 *   DEBUG_CODES                 codes of the fixed debug shortcuts (B hitboxes, M memory, N wing trails, C colour
 *                               lines, I interceptor wave, P profiler); a binding on one of them silences that shortcut
 *   codeOf(event)               the key's code: KeyboardEvent.code, or — on a keyboard that sends none — the code its
 *                               printed key stands for (a letter, a digit, Space, an arrow, Shift …), else ''
 *   bindable(code)              may this code be bound? (a storable code that is not reserved)
 *   codeMap(bindings)           Map code → actions bound to it, in ACTIONS order (reserved or unusable codes left out)
 *   conflicts(bindings)         [{ code, actions, debug }] for a code with two or more actions, or on a debug key
 *   actionLabel(action)         the action's name for the player ("Pitch up")
 *   codeLabel(code, layoutMap)  the key's label: the letter printed on the player's keyboard when a layout map knows
 *                               it (navigator.keyboard.getLayoutMap()), else a built-in US table, else the code
 * A key bound to two actions is allowed and drives both; the Settings section flags it. Nothing here throws.
 */
import { tr } from '../core/i18n.js';
import { ACTIONS, CODE_RE } from './schema.js';

export const RESERVED = new Set(['Escape', 'Enter', 'NumpadEnter', 'Tab']);
export const DEBUG_CODES = new Set(['KeyB', 'KeyM', 'KeyN', 'KeyC', 'KeyI', 'KeyP']);

// Keys that name themselves (KeyboardEvent.key → the code a standard keyboard would send), for a keyboard whose events carry no code
const KEY_CODES = Object.freeze({
    ' ': 'Space', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight',
    Shift: 'ShiftLeft', Control: 'ControlLeft', Alt: 'AltLeft', Escape: 'Escape', Enter: 'Enter', Tab: 'Tab',
    Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
    '-': 'Minus', '=': 'Equal', '[': 'BracketLeft', ']': 'BracketRight', '\\': 'Backslash', ';': 'Semicolon', "'": 'Quote',
    '`': 'Backquote', ',': 'Comma', '.': 'Period', '/': 'Slash',
});
/**
 * The code of a key event. Android's software keyboards, several remote-desktop and TV-box keyboards and synthetic key
 * events send an empty (or "Unidentified") code with a real key; those fall back to the code the key would have on a
 * US keyboard, so the default bindings still fly the plane there. A keyboard with no codes binds by its printed letter.
 * @param {{ code?: string, key?: string }} e a KeyboardEvent (or anything shaped like one)
 * @returns {string} the code, or '' when the key names no known one
 */
export function codeOf(e) {
    const code = typeof e?.code === 'string' ? e.code : '';
    if (code && code !== 'Unidentified') return code;
    const key = typeof e?.key === 'string' ? e.key : '';
    if (key.length === 1) {
        const upper = key.toUpperCase();
        if (upper >= 'A' && upper <= 'Z') return `Key${upper}`;
        if (key >= '0' && key <= '9') return `Digit${key}`;
    }
    return Object.hasOwn(KEY_CODES, key) ? KEY_CODES[key] : '';
}

/** May `code` be bound to an action? A storable KeyboardEvent.code that is not one of the reserved keys. */
export function bindable(code) {
    return typeof code === 'string' && CODE_RE.test(code) && !RESERVED.has(code);
}

/**
 * Which actions each key drives.
 * @param {object} bindings action → code list (schema.js `keys` shape); anything else gives an empty map
 * @returns {Map<string, string[]>} code → actions in ACTIONS order. A reserved or unusable code in a stored list is
 *   left out, so a hand-edited or imported career can never take Escape, Enter or Tab away from the menus.
 */
export function codeMap(bindings) {
    const map = new Map();
    for (const action of ACTIONS) {
        const codes = bindings !== null && typeof bindings === 'object' && Object.hasOwn(bindings, action) ? bindings[action] : null;
        if (!Array.isArray(codes)) continue;
        for (const code of codes) {
            if (!bindable(code)) continue;
            const actions = map.get(code);
            if (!actions) map.set(code, [action]);
            else if (!actions.includes(action)) actions.push(action);
        }
    }
    return map;
}

/**
 * Bindings the player should know about: a key that drives two or more actions, or one that sits on a debug key.
 * @returns {{ code: string, actions: string[], debug: boolean }[]} in the order the keys first appear
 */
export function conflicts(bindings) {
    const out = [];
    for (const [code, actions] of codeMap(bindings)) {
        const debug = DEBUG_CODES.has(code);
        if (actions.length > 1 || debug) out.push({ code, actions, debug });
    }
    return out;
}

const ACTION_LABELS = Object.freeze({
    pitchUp: 'Pitch up', pitchDown: 'Pitch down', rollLeft: 'Roll left', rollRight: 'Roll right',
    yawLeft: 'Yaw left', yawRight: 'Yaw right', throttleUp: 'Throttle up', throttleDown: 'Throttle down', fire: 'Fire guns', nitro: 'Nitro',
    missile: 'Missiles', bomb: 'Bomb', flares: 'Flares', napalm: 'Napalm', laser: 'Aiming laser',
    dayNight: 'Day / night', mute: 'Mute', aceSpawn: 'Spawn an ace', bossSummon: 'Summon a boss',
    camera: 'Camera distance', radar: 'Radar range', flightModel: 'Arcade / classic flight', copilot: 'Co-pilot: normal / arcade / off', keyList: 'Show the keys', feedback: 'Give feedback', fullHud: 'All panels / clean screen',
});
/** The action's name as the player reads it; an unknown action gives its own name back. */
export function actionLabel(action) {
    return Object.hasOwn(ACTION_LABELS, action) ? tr(ACTION_LABELS[action]) : String(action);
}

// Keys with a name of their own, and the US symbol of each punctuation key
const CODE_LABELS = Object.freeze({
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Space',
    ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt',
    Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'",
    Backquote: '`', Comma: ',', Period: '.', Slash: '/',
    NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .',
    CapsLock: 'Caps Lock', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End',
    PageUp: 'Page Up', PageDown: 'Page Down',
});
const SHAPES = Object.freeze([[/^Key([A-Z])$/, ''], [/^Digit([0-9])$/, ''], [/^Numpad([0-9])$/, 'Num ']]);

/**
 * A key's label for the player.
 * @param {string} code KeyboardEvent.code
 * @param {{ get(code: string): string | undefined }} [layoutMap] the browser's keyboard layout map, when it has one —
 *   its value is the character printed on the player's own keyboard (a single letter is shown in upper case)
 * @returns {string} always plain text; the caller sets it with textContent
 */
export function codeLabel(code, layoutMap) {
    const name = String(code);
    const printed = typeof layoutMap?.get === 'function' ? layoutMap.get(name) : undefined;
    if (typeof printed === 'string' && printed.trim() !== '') return printed.length === 1 ? printed.toUpperCase() : printed;
    if (Object.hasOwn(CODE_LABELS, name)) return tr(CODE_LABELS[name]);
    for (const [shape, prefix] of SHAPES) {
        const m = shape.exec(name);
        if (m) return prefix + m[1];
    }
    return name;
}
