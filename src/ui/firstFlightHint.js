/**
 * The first-flight controls hint (#first-flight-hint): one small panel that names the controls of the input in use,
 * shown once per input mode on this device.
 *   keyboard and mouse   the pilot's own key bindings (and the mouse, while mouse steering is on)
 * It appears on the first flight frames of a mode that has not been shown yet, and goes away on a click or tap on it
 * (Got it), on Enter, or by itself after HINT_SECONDS of flight. Flight time is simulated time — the growth of
 * state._gameElapsed — so it is the same at 30 fps, and it stands still in menus, in pause and after a crash;
 * style.css hides the panel while a menu is open (body.menu-open) and it comes back for the time that is left.
 * A mode that was dismissed or ran out is kept in settings.hintsSeen: on this device, not in the career — it is
 * about this device's inputs and stays out of export codes.
 * The hint never gets in the way: it does not pause the game, never takes the focus, and stops no key, button,
 * stick or touch (no preventDefault, no stopPropagation) — a click on it reaches the game as well.
 *   _hintState()   { showing, kind, seconds } for probes
 * All text comes from controls/prompts.js hintLines and is set as text, never as markup. No three.js object, no
 * random number, no src/mp or src/net import.
 */
import { TARGET_FPS } from '../config.js';
import { state } from '../state.js';
import { onHook } from '../game/hooks.js';
import { HINT_KINDS, setSetting, settings } from '../core/settings.js';
import { inputMode, promptStyleNow } from '../controls/inputMode.js';
import { hintLines } from '../controls/prompts.js';
import { controls, touchPreset } from '../controls/controls.js';
import { splashActive } from './splash.js';

const HINT_SECONDS = 12; // flight seconds before the hint leaves by itself

const make = (tag, props) => Object.assign(document.createElement(tag), props);
const el = make('div', { id: 'first-flight-hint', hidden: true });
el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
const list = make('ul', {});
// tabIndex -1: Tab never reaches it — the hint is not part of any menu
el.append(make('div', { className: 'ffh-title', textContent: 'Controls' }), list, make('button', { type: 'button', tabIndex: -1, textContent: 'Got it' }));
document.body.appendChild(el);

let kind = null;      // the input mode whose hint is showing, or null
let seconds = 0;      // flight seconds it has shown for
let lastElapsed = 0;  // state._gameElapsed when the timer last looked
let shownText = '';   // the lines on screen (the DOM is touched only when they change)
let layoutMap = null; // the browser's keyboard layout map, once it has answered (controls/keymap.js codeLabel)
let seenFrom = null, seenKinds = []; // settings.hintsSeen as a list, re-read only when the setting changed

const flying = () => !state.awaitingStart && !state.isPaused && !state.isGameOver && !splashActive;
/** Has this mode's hint been dismissed or run out on this device? */
function seen(mode) {
    if (settings.hintsSeen !== seenFrom) { seenFrom = settings.hintsSeen; seenKinds = seenFrom.split(','); }
    return seenKinds.includes(mode);
}

/** What hintLines needs to know: the bindings, the phone preset, the layout the pad in use flies, its button names. */
function context() {
    const mode = inputMode(), pads = controls().pad;
    const tune = mode.family !== null && Object.hasOwn(pads, mode.family) ? pads[mode.family] : null;
    return {
        keys: controls().keys, mouseSteering: settings.mouseSteering, layoutMap,
        preset: touchPreset(),
        layout: mode.single ? 'joycon' : tune?.layout ?? 'arcade', // one Joy-Con flies its own compact layout
        style: promptStyleNow(),
    };
}

/** Write a mode's lines into the panel; false when there are none (then nothing is shown). */
function draw(mode) {
    const lines = hintLines(mode, context());
    if (!lines.length) return false;
    const text = lines.join('\n');
    if (text !== shownText) {
        shownText = text;
        list.replaceChildren(...lines.map(line => make('li', { textContent: line })));
    }
    return true;
}
function show(mode) {
    if (!draw(mode)) return;
    kind = mode; seconds = 0; lastElapsed = state._gameElapsed;
    el.hidden = false;
}
function hide() {
    if (el.contains(document.activeElement)) document.activeElement.blur(); // a click may have focused Got it
    kind = null; seconds = 0;
    el.hidden = true;
}
/** Dismissed or run out: the hint leaves and its mode is not shown again on this device. */
function finish() {
    const done = kind;
    if (done === null) return;
    hide();
    if (!seen(done)) setSetting('hintsSeen', HINT_KINDS.filter(mode => mode === done || seen(mode)).join(','));
}

/** For probes: is a hint up, for which input mode, and how many flight seconds it has used. */
export function _hintState() { return { showing: kind !== null, kind, seconds }; }

el.addEventListener('click', finish); // anywhere on the panel, Got it included; the click is left to travel on
// Capture phase: dialogs stop keys, and input.js stops bound ones. Enter is never a flight key (controls/keymap.js)
document.addEventListener('keydown', e => { if (e.isTrusted && e.key === 'Enter' && !e.repeat && flying()) finish(); }, true);

onHook('frame', () => {
    if (!flying()) return;
    const mode = inputMode().kind;
    if (mode !== kind && !seen(mode)) show(mode);
    if (kind === null) return;
    const elapsed = state._gameElapsed;
    if (elapsed > lastElapsed) seconds += (elapsed - lastElapsed) / TARGET_FPS;
    lastElapsed = elapsed;
    if (seconds >= HINT_SECONDS) finish();
});

// Key labels as printed on the player's own keyboard, where the browser knows the layout (Chrome, Edge)
navigator.keyboard?.getLayoutMap?.().then(map => { layoutMap = map; if (kind !== null) draw(kind); }, () => {});
