/**
 * The first-flight controls hint (#first-flight-hint): one small panel that names the controls of the input in use,
 * off until it is asked for (Settings → Show controls hint again), then shown once per input mode on this device.
 *   keyboard and mouse   the pilot's own key bindings (and the mouse, while mouse steering is on)
 *   touch                the phone preset being flown (the stick, while a tilt preset is not live)
 *   gamepad              the layout the pad in use flies — Arcade, Classic, or a single Joy-Con's compact one — with
 *                        that controller's button names (Settings → Button prompts overrides the guess)
 * It appears on the first flight frames of a mode that has not been shown yet, and goes away on a click or tap on it
 * (Got it), on Enter, or by itself after HINT_SECONDS of flight. Flight time is simulated time — the growth of
 * state._gameElapsed — so it is the same at 30 fps, and it stands still in menus, in pause and after a crash;
 * style.css hides the panel while a menu is open (body.menu-open) and it comes back for the time that is left.
 * A mode that was dismissed or ran out is kept in settings.hintsSeen: on this device, not in the career — it is
 * about this device's inputs and stays out of export codes. Settings → Show controls hint again empties the list.
 * Another input taken up in mid-flight (keyboard → gamepad, gamepad → touch) puts its own hint in the panel if that
 * mode has not been seen; the hint it replaces is not counted as seen and starts over when its input is back.
 * The hint never gets in the way: it does not pause the game, never takes the focus, and stops no key, button,
 * stick or touch (no preventDefault, no stopPropagation) — a click on it reaches the game as well.
 * Settings → Show the keys (settings.showKeys, key L) keeps the panel open: with a keyboard it then lists every key and what
 * it does on this page and in the flight model in force (controls/prompts.js keyTable). Got it reads Hide and turns it off.
 *   _hintState()   { showing, kind, seconds } for probes
 * All text comes from controls/prompts.js hintLines and is set as text, never as markup. No three.js object, no
 * random number, no src/mp or src/net import.
 */
import { TARGET_FPS } from '../config.js';
import { onLanguage, tr } from '../core/i18n.js';
import { state } from '../state.js';
import { onHook } from '../game/hooks.js';
import { HINT_KINDS, onSettingChange, setSetting, settings } from '../core/settings.js';
import { inputMode, onInputModeChange, promptStyleNow } from '../controls/inputMode.js';
import { padButtons } from '../controls/padLayouts.js';
import { hintLines, keyTable } from '../controls/prompts.js';
import { fitTouchSize } from '../controls/assist.js';
import { controls, onControlsChange, touchPreset, touchTune } from '../controls/controls.js';
import { FLIGHT_SETTING, ONLINE, arcade, mounted } from '../player/flightMode.js';
import { craft, onCraft } from '../player/craft.js';
import { onBoard, vehicle } from '../player/vehicle.js';
import { partShown } from './screenParts.js';
import { splashActive } from './splash.js';
import { showNotification } from './notifications.js';

const HINT_SECONDS = 12, REREAD = 30; // flight seconds before the hint leaves by itself · frames after which a vehicle's rows are read again

const make = (tag, props) => Object.assign(document.createElement(tag), props);
const el = make('div', { id: 'first-flight-hint', hidden: true });
el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
const list = make('ul', {}), button = make('button', { type: 'button', tabIndex: -1, textContent: 'Got it' });
// tabIndex -1: Tab never reaches it — the hint is not part of any menu
el.append(make('div', { className: 'ffh-title', textContent: 'Controls' }), list, button);
document.body.appendChild(el);

let kind = null;      // the input mode whose hint is showing, or null
let seconds = 0;      // flight seconds it has shown for
let frames = 0;       // frames it has shown for in a vehicle (REREAD)
let lastElapsed = 0;  // state._gameElapsed when the timer last looked
let shownText = '';   // the lines on screen (the DOM is touched only when they change)
let drawnPreset = ''; // the phone preset the lines were last made for
let pressed = null;   // the mode that was showing when a finger or the mouse went down on the panel
let layoutMap = null; // the browser's keyboard layout map, once it has answered (controls/keymap.js codeLabel)
let seenFrom = null, seenKinds = []; // settings.hintsSeen as a list, re-read only when the setting changed

const flying = () => !state.awaitingStart && !state.isPaused && !state.isGameOver && !splashActive;
/** Has this mode's hint been dismissed or run out on this device? */
function seen(mode) {
    if (settings.hintsSeen !== seenFrom) { seenFrom = settings.hintsSeen; seenKinds = seenFrom.split(','); }
    return seenKinds.includes(mode);
}
/**
 * The phone preset on screen: what ui/touch.js laid the overlay out for — the Arcade stick while a saved Tilt or
 * Hybrid preset is not live (not allowed, or no sensor data) — else the saved preset.
 */
const flownPreset = () => document.getElementById('touch-controls')?.dataset.preset ?? touchPreset();

/** What hintLines needs to know: the bindings, the phone preset, the layout the pad in use flies, its button names. */
function context() {
    const mode = inputMode(), pads = controls().pad;
    const tune = mode.family !== null && Object.hasOwn(pads, mode.family) ? pads[mode.family] : null;
    const layout = mode.single ? 'joycon' : tune?.layout ?? 'arcade'; // one Joy-Con flies its own compact layout
    return {
        keys: controls().keys, mouseSteering: settings.mouseSteering, layoutMap, arcade: arcade(), toybox: FLIGHT_SETTING === 'flightToybox', online: ONLINE, vehicle: vehicle(), cry: craft.now?.cry, names: craft.now?.names, does: craft.now?.does, mount: mounted(), radar: partShown('hudRadar'),
        preset: flownPreset(), wheels: settings.touchWheels,
        layout, buttons: padButtons(layout, tune),
        swapSticks: !mode.single && tune?.swapSticks === true, deck: mode.deck,
        style: promptStyleNow(),
    };
}

/** Phones: style.css keeps the panel off the controls at the button size really drawn (touch.js: the chosen size held at what the screen fits). */
function setScale(preset) { el.style.setProperty('--tc-scale', String(fitTouchSize(touchTune(preset).size, window.innerWidth, window.innerHeight))); }
/** Write a mode's lines into the panel; false when there are none (then nothing is shown). */
function draw(mode) {
    const ctx = context(), pinned = settings.showKeys, table = pinned && mode === 'kbm' ? keyTable(ctx) : null, lines = table ? table.map(row => row.join(' ')) : hintLines(mode, ctx);
    if (!lines.length) return false;
    drawnPreset = ctx.preset;
    setScale(ctx.preset);
    el.classList.toggle('pinned', pinned); button.textContent = tr(pinned ? 'Hide' : 'Got it');
    const text = lines.join('\n');
    if (text !== shownText) {
        shownText = text;
        list.replaceChildren(...lines.map((line, i) => {
            if (!table) return make('li', { textContent: line });
            const li = make('li', {}); li.append(make('span', { className: 'key', textContent: table[i][0] }), ` ${table[i][1]}`); return li;
        }));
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
    kind = null; seconds = 0; pressed = null;
    el.hidden = true;
}
/** Dismissed or run out: the hint leaves, and `mode` (the one that was showing) is not shown again on this device. */
function finish(mode = kind) {
    if (mode === null) return;
    hide();
    if (settings.showKeys) setSetting('showKeys', false);
    if (!seen(mode)) setSetting('hintsSeen', HINT_KINDS.filter(k => k === mode || seen(k)).join(','));
}
/** The input in use, if its hint has not been seen yet, takes the panel (from another mode's hint, too). */
function follow() {
    const mode = inputMode().kind;
    if (mode !== kind && (settings.showKeys || !seen(mode))) show(mode);
}

/** The controls of whatever is flown or driven just now, by the input in use: for the card of ui/copilotHud.js. */
export const controlLines = () => hintLines(inputMode().kind, context());

/** For probes: is a hint up, for which input mode, and how many flight seconds it has used. */
export function _hintState() { return { showing: kind !== null, kind, seconds }; }

// A click or tap anywhere on the panel, Got it included; the event is left to travel on. The press itself can be
// new input (a tap on a laptop's touch screen) and swap the lines under the finger: what was pressed is what the
// player read, so that mode is the one that counts as seen.
el.addEventListener('pointerdown', () => { pressed = kind; });
el.addEventListener('click', () => finish(pressed ?? kind));
// Capture phase: dialogs stop keys, and input.js stops bound ones. Enter is never a flight key (controls/keymap.js)
document.addEventListener('keydown', e => { if (e.isTrusted && e.key === 'Enter' && !e.repeat && flying() && !settings.showKeys) finish(); }, true);

onHook('frame', () => {
    if (!flying()) return;
    follow();
    if (kind === null) return;
    if (kind === 'touch' && flownPreset() !== drawnPreset) draw(kind); // tilt came alive, or fell back to the stick
    if (vehicle() && ++frames % REREAD === 0) draw(kind); // what its keys do changes with the stage (a rope, a hose, sand)
    if (settings.showKeys) return; // it stays
    const elapsed = state._gameElapsed;
    if (elapsed > lastElapsed) seconds += (elapsed - lastElapsed) / TARGET_FPS;
    lastElapsed = elapsed;
    if (seconds >= HINT_SECONDS) finish();
});

/** In or out of a vehicle: other controls, so what is showing is written anew. */
onCraft(() => { if (kind) draw(kind); });
onBoard(() => { if (kind !== null) draw(kind); });
onLanguage(() => { if (kind !== null) draw(kind); });
window.addEventListener('resize', () => { if (kind !== null) setScale(flownPreset()); });
onInputModeChange(() => {
    if (flying()) follow();
    if (kind !== null) draw(kind); // another kind of pad has other button names
});
onControlsChange(() => { if (kind !== null) draw(kind); }); // other keys, another phone preset, another pad layout
onSettingChange(key => {
    if (key === 'hintsSeen') { if (settings.hintsSeen === '') hide(); } // asked for again: every hint starts over
    else if (key === 'showKeys') {
        if (settings.showKeys) hide(); // the next frame of flight shows it in its new form
        else finish();                 // the full list was read: the short hint does not come back after it
    }
    else if (kind !== null && (key === 'promptStyle' || key === 'mouseSteering' || key === 'touchWheels' || key === 'tankAim' || key === FLIGHT_SETTING)) draw(kind);
});

// Settings → Show controls hint again
document.addEventListener('click', e => {
    if (!e.target.closest?.('[data-action="reset-hints"]')) return;
    setSetting('hintsSeen', '');
    showNotification('The controls hint will show on your next flight', false, { local: true });
});

// Key labels as printed on the player's own keyboard, where the browser knows the layout (Chrome, Edge)
navigator.keyboard?.getLayoutMap?.().then(map => { layoutMap = map; if (kind !== null) draw(kind); }, () => {});
