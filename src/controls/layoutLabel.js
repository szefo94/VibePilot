/**
 * Key names for notifications and hints: the letter printed on the player's own keyboard where the browser can say so
 * (navigator.keyboard.getLayoutMap — Chrome and Edge), else keymap.js's built-in table. The map is asked for once; a
 * hint drawn before it answers is drawn again through onLayoutMap.
 *   keyLabel(code)     the key's label as plain text (set it with textContent)
 *   layoutMap()        the browser's map, or null before it has answered / where there is none
 *   onLayoutMap(fn)    call fn once the map has answered
 */
import { codeLabel } from './keymap.js';

let map = null;
const waiting = [];
navigator.keyboard?.getLayoutMap?.().then(m => { map = m; for (const fn of waiting) fn(); }, () => {});

export const layoutMap = () => map;
export const keyLabel = code => codeLabel(code, map);
export function onLayoutMap(fn) { waiting.push(fn); }
