/**
 * The input in use: what the player touched last — keyboard and mouse, the touch screen, or a gamepad (and which
 * kind). Button prompts and hints follow it (ui/promptHints.js). A browser module (it listens on `document`);
 * single-player and multiplayer both use it; no src/mp or src/net import.
 *   inputMode()                          { kind: 'kbm' | 'touch' | 'pad', family, deck, single } — read it, never change it
 *   onInputModeChange(fn)                fn(mode) when kind, family, deck or single really changes
 *   notePadInput(family, deck, single)   input.js: a button was pressed or a stick moved off centre on the pad in use
 *   promptStyleNow()                     the prompt style to show (controls/prompts.js styleFor + Settings → Button prompts)
 * `family`, `deck` and `single` describe the pad that was used last (family is null until one has been): they stay
 * when the player goes back to the keyboard, so the gamepad lines still describe that pad.
 * What counts as use:
 *   keyboard / mouse   a real key press or mouse button, or the mouse moving more than a few pixels
 *   touch              a touch on the screen
 *   gamepad            a button pressed or a stick moved past its dead zone — a browser shows a pad only after
 *                      its first press, so prompts switch on that press, never at load
 * What does not: a made-up key event (the gamepad's own "back" is an Escape made by session.js); a held key's
 * auto-repeat; the mouse events a browser makes out of a tap; and a key that arrives in the same moment as gamepad
 * input — a Steam Deck in Desktop Mode types Enter, Esc and the arrow keys for the buttons its pad also reports.
 * The key listener is on `document` in the capture phase: input.js stops bound keys, and dialogs stop every key.
 */
import { settings } from '../core/settings.js';
import { styleFor } from './prompts.js';

const MOUSE_MOVE_PX = 6;      // mouse travel that counts as using the mouse …
const MOUSE_MOVE_MS = 500;    // … when it adds up without a pause this long
const AFTER_TOUCH_MS = 1000;  // mouse events this soon after a touch were made by the browser from the tap
const AFTER_PAD_MS = 150;     // a key this soon after gamepad input is the same press, typed by the pad

// A phone starts on touch: ui/touch.js marks the body on a touch-first device (the same test, should this run first)
const touchFirst = document.body.classList.contains('touch') || !!globalThis.matchMedia?.('(pointer: coarse)').matches;
let mode = Object.freeze({ kind: touchFirst ? 'touch' : 'kbm', family: null, deck: false, single: false });
const listeners = [];
let touchAt = -Infinity, padAt = -Infinity; // when the screen was last touched / the pad last had input
let moved = 0, movedAt = -Infinity;         // mouse travel since it last paused
let lastX = null, lastY = null;             // where the mouse was at its last event

function set(kind, family = mode.family, deck = mode.deck, single = mode.single) {
    if (kind === mode.kind && family === mode.family && deck === mode.deck && single === mode.single) return;
    mode = Object.freeze({ kind, family, deck, single });
    moved = 0;
    for (const fn of listeners) fn(mode);
}

/** The input in use (a frozen object, replaced when it changes). */
export function inputMode() { return mode; }

/** fn(mode) whenever the input in use really changes: another kind, or another kind of pad. */
export function onInputModeChange(fn) { listeners.push(fn); }

/**
 * The pad in use was just used (input.js calls this from its poll when a button goes down or a stick moves off
 * centre). Cheap when nothing changes: no object is made.
 * @param {string} family controls/padFamily.js padFamily
 * @param {boolean} deck a Steam Deck's own controls
 * @param {boolean} single one Joy-Con on its own
 */
export function notePadInput(family, deck, single) {
    padAt = performance.now();
    set('pad', family, !!deck, !!single);
}

/** The prompt style for the pad used last: the player's Button prompts pick, else a guess from that pad. */
export function promptStyleNow() { return styleFor(mode, settings.promptStyle); }

const sinceTouch = () => performance.now() - touchAt;
document.addEventListener('keydown', e => {
    if (e.isTrusted && !e.repeat && performance.now() - padAt >= AFTER_PAD_MS) set('kbm');
}, true);
document.addEventListener('mousedown', e => {
    if (e.isTrusted && sinceTouch() >= AFTER_TOUCH_MS) set('kbm');
}, true);
document.addEventListener('mousemove', e => {
    // travel is measured between this event and the one before it, whatever the mode was then
    const step = lastX === null ? 0 : Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY);
    lastX = e.clientX; lastY = e.clientY;
    if (mode.kind === 'kbm' || !e.isTrusted || sinceTouch() < AFTER_TOUCH_MS) return;
    const now = performance.now();
    if (now - movedAt > MOUSE_MOVE_MS) moved = 0; // a nudge long ago is not this movement
    movedAt = now;
    moved += step;
    if (moved > MOUSE_MOVE_PX) set('kbm');
}, { capture: true, passive: true });
for (const type of ['touchstart', 'touchend']) {
    document.addEventListener(type, () => {
        touchAt = performance.now();
        set('touch');
    }, { capture: true, passive: true });
}
