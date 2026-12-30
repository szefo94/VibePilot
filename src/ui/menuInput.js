/**
 * Keys and gamepad in the menus. Part of the start menu, so it is there before the game is; once the game has loaded, src/input.js flies
 * with the same pad (setFlight) and calls this from its own frame and its own key listener.
 *
 * Gamepads: the pad in use is the one whose inputs changed most recently; its controller family picks the layout and tuning the pilot
 * saved for that type (Settings → Controls → Gamepad). Layouts live in controls/padLayouts.js. In menus the D-pad or the left stick moves
 * the focus (up / down) and adjusts the focused slider, select or tab (left / right), and confirm / back follow the controller
 * (controls/prompts.js): on Nintendo pads the right button (A) confirms and the bottom one (B) goes back, elsewhere the reverse. Confirm
 * clicks the focused control and back sends Esc (game/session.js) — a pad can do nothing a click or Esc cannot.
 * A button press or a stick moved off centre makes the pad the input in use (controls/inputMode.js), which is what button prompts follow.
 *
 *   menuKey(e, actions)   a key while a menu is open; true: it was the menu's
 *   pollMenuPad()         once a frame: reads the pad in use, and drives the menu that is open
 *   setFlight(parts)      input.js: { axes(gp, kind, layout, tune), rest(), taps(gp, buttons, pressedAny, wentDown) }
 */
import { codeMap, codeOf } from '../controls/keymap.js';
import { controls, setControls } from '../controls/controls.js';
import { notePadInput } from '../controls/inputMode.js';
import { isSingleJoyCon, isSteamDeck, padFamily } from '../controls/padFamily.js';
import { buttonDown, padButtons, pickActivePad } from '../controls/padLayouts.js';
import { menuButtons, styleFor } from '../controls/prompts.js';
import { PAD_FAMILIES } from '../controls/schema.js';
import { setSetting, settings } from '../core/settings.js';
import { openFeedback } from '../feedback/window.js';
import { closeSettings, menuActivate, menuAdjust, menuBack, menuNavigate, menuOpen, menuStart, settingsOpen, startGame } from '../game/session.js';
import { state } from '../state.js';
import { setActivePadInfo, takePadButton, waitsForPadButton } from './controlsSettings.js'; // Settings → Controls (keyboard and gamepad sections)

let flight = null;
export function setFlight(parts) { flight = parts; }
const splashActive = () => !!document.getElementById('splash-screen');
/** Enter/Space on a focused button or form control belong to that control, not to global shortcuts. */
export const onControl = e => !!e.target.closest?.('button, input, select, textarea');

// --- One press, one action ---
// A Steam Deck in Desktop Mode types Enter for A and Esc for B while its pad reaches the page as well, so one press
// would confirm (or go back) twice. Whichever of the two arrives second within DOUBLE_MS is dropped: a real Enter /
// Esc that follows the pad's confirm / back is swallowed here, before any other listener; a pad confirm / back that
// follows a real Enter / Esc is skipped in pollMenuPad. Only real key presses count: a made-up event (isTrusted
// false — session.js menuBack's own Escape is one) is never timed and never swallowed. No flight key is touched.
export const DOUBLE_MS = 150;
const padMenuAt = { Enter: -Infinity, Escape: -Infinity }; // when the pad last confirmed (Enter) / went back (Escape) in a menu
const keyMenuAt = { Enter: -Infinity, Escape: -Infinity }; // when a real Enter / Esc was last pressed
const swallowing = { Enter: false, Escape: false };        // that key's press was swallowed: so are its auto-repeats
/** When a key was pressed, on performance.now()'s clock: the event's own time (a busy frame delays only its handling), else now. */
const pressTime = e => { const now = performance.now(), t = e.timeStamp; return t > 0 && t <= now ? t : now; };
document.addEventListener('keydown', e => {
    if (!e.isTrusted || !Object.hasOwn(padMenuAt, e.key)) return;
    const at = pressTime(e);
    if (e.repeat ? swallowing[e.key] : (swallowing[e.key] = Math.abs(at - padMenuAt[e.key]) < DOUBLE_MS)) {
        e.preventDefault();
        e.stopImmediatePropagation();
    } else if (!e.repeat) keyMenuAt[e.key] = at;
}, true);

// --- Keys ---
/** A key press that belongs to a menu; `actions`: what the pilot bound to it. False: it is the flight's (or the results'). */
export function menuKey(e, actions) {
    if (settingsOpen()) { if (e.key === 'Escape' && !e.repeat) closeSettings(); return true; }
    // What should change? Any time: in flight, in a menu, over the results. The letter itself must not land in the field that opens
    if (actions?.includes('feedback') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.target.closest?.('input, textarea, select')) { e.preventDefault(); openFeedback(); return true; }
    if (e.key === ' ' && menuOpen() && !onControl(e)) e.preventDefault(); // no page scroll behind menus
    if (!state.awaitingStart) return false;
    if (e.key === 'Enter' && !e.repeat && !onControl(e)) startGame();
    return true;
}
document.addEventListener('keydown', e => { if (!flight) menuKey(e, codeMap(controls().keys).get(codeOf(e))); });

// --- Gamepads ---
// The pad in use is the one whose buttons or sticks changed most recently (pickActivePad), not slot 0. Its family
// (controls/padFamily.js, from Gamepad.id) picks the pilot's tuning for that controller type; the id is never stored
const NO_PADS = Object.freeze([]);
const padMemo = { sig: new Map(), active: -1 };
const padKinds = new Map(); // slot → { id, family, single, deck }: the id is parsed once, not every frame
const _gpPrev = [];         // the active pad's button states last frame, for one-shot presses
let active = null;          // { index, id, family, layout } of the pad in use, or null
/** Every gamepad slot; an empty list when the browser has no Gamepad API or refuses the call. */
function readPads() {
    try { return navigator.getGamepads?.() ?? NO_PADS; } catch { return NO_PADS; }
}
function padKind(gp) {
    let kind = padKinds.get(gp.index);
    if (!kind || kind.id !== gp.id) {
        const family = padFamily(gp.id);
        // deck: a Steam Input pad on what looks like a Steam Deck (a guess: button names, and which stick does what)
        const deck = isSteamDeck({ family, ua: navigator.userAgent, screenW: screen.width, screenH: screen.height });
        padKinds.set(gp.index, kind = { id: gp.id, family, single: isSingleJoyCon(gp.id), deck });
    }
    return kind;
}
// Menus: the left stick moves the focus like the D-pad — the only direction control a single Joy-Con has
const STICK_STEP = 0.6, STICK_REARM = 0.3;
const stickLatch = [0, 0, 0, 0]; // per axis: the direction it last stepped in, until the stick has come back to rest
/**
 * A stick axis as menu steps: −1 or +1 once when it is pushed past STICK_STEP, then nothing while it is held. It
 * steps again only after falling back under STICK_REARM, or when thrown straight to the other side.
 */
function stickStep(gp, i) {
    const raw = gp.axes?.[i], v = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
    const dir = v > STICK_STEP ? 1 : v < -STICK_STEP ? -1 : 0;
    if (dir === 0) { if (Math.abs(v) < STICK_REARM) stickLatch[i] = 0; return 0; }
    if (dir === stickLatch[i]) return 0;
    stickLatch[i] = dir;
    return dir;
}
const STICK_MOVED = 0.2; // stick travel that counts as moving it: more than a worn stick's jitter
const padSeen = { buttons: 0, axes: [] }; // the buttons that were down, and where each stick was when it last counted
/**
 * The pad was used on this poll: a button (or a trigger) went down, or a stick moved to a place past the pilot's
 * dead zone. A button that stays held, a stick that rests off centre or trembles, and a stick let go are not "use" —
 * so a pad lying on the desk never takes the prompts (or the keyboard's throttle) away.
 */
function padUsed(gp, deadzone) {
    let down = 0, used = false;
    for (let i = 0, n = Math.min(gp.buttons?.length ?? 0, 31); i < n; i++) { const b = gp.buttons[i]; if (b && (b.pressed || b.value > 0.1)) down |= 1 << i; }
    if (down & ~padSeen.buttons) used = true;
    padSeen.buttons = down;
    for (let i = 0, n = gp.axes?.length ?? 0; i < n; i++) {
        const raw = gp.axes[i], v = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
        if (Math.abs(v - (padSeen.axes[i] ?? 0)) <= STICK_MOVED) continue;
        padSeen.axes[i] = v;
        if (Math.abs(v) > deadzone) used = true;
    }
    return used;
}
/** The button went down on this frame (down now, up on the frame before). */
const wentDown = (gp, b) => buttonDown(gp, b) && !_gpPrev[b];
/** A press of any of `buttons` on this frame. */
function pressedAny(gp, buttons) {
    if (buttons) for (const b of buttons) if (wentDown(gp, b)) return true;
    return false;
}
// One-time carry-over: Settings → Invert pitch used to flip the gamepad as well. A pilot who had it on keeps an
// inverted pad — every controller type starts with its own invert on — and can change each type from there
if (!settings.padInvertSeeded) {
    if (settings.invertPitch) setControls({ pad: Object.fromEntries(PAD_FAMILIES.map(family => [family, { invertPitch: true }])) });
    setSetting('padInvertSeeded', true);
}
// A pad that was unplugged (Steam re-creates its virtual pad on every launch) is forgotten at once
window.addEventListener('gamepaddisconnected', e => {
    const slot = e.gamepad?.index;
    padMemo.sig.delete(slot); padKinds.delete(slot);
    if (padMemo.active === slot) padMemo.active = -1;
});
/** The pad in use, for probes: { index, id, family, layout }, or null when no pad is connected. */
export function _activePad() { return active; }

export function pollMenuPad() {
    const gp = pickActivePad(readPads(), padMemo);
    if (!gp) {
        flight?.rest();
        if (active) { active = null; _gpPrev.length = 0; setActivePadInfo(null); }
        return;
    }
    const kind = padKind(gp), tune = controls().pad[kind.family]; // the cached controls: a tuning change applies on the next frame
    const layout = kind.single ? 'joycon' : tune.layout, buttons = padButtons(layout, tune);
    if (!active || active.index !== gp.index || active.id !== gp.id || active.layout !== layout) {
        if (active?.index !== gp.index) { _gpPrev.length = 0; stickLatch.fill(0); } // another pad took over: its held buttons count as fresh presses
        active = { index: gp.index, id: gp.id, family: kind.family, layout };
        setActivePadInfo(active); // Settings → Controls → Gamepad shows it (only when it changes)
    }
    if (padUsed(gp, tune.deadzone)) notePadInput(kind.family, kind.deck, kind.single); // prompts follow the input in use
    flight?.axes(gp, kind, layout, tune);
    // One-shot actions — only on a button press (not while held)
    const stepX = stickStep(gp, 0), stepY = stickStep(gp, 1); // read on every poll: a stick held on the way into a menu has already stepped
    // Confirm and back by the controller's family — or by Settings → Button prompts, when the player set one
    const { confirm, back } = menuButtons(styleFor(kind, settings.promptStyle));
    // One press, one action: a real Enter / Esc a moment ago has already done this press's job
    const now = performance.now();
    const waiting = waitsForPadButton(); // Settings waits for a button to give an action to
    if (!waiting && now - keyMenuAt.Enter < DOUBLE_MS && buttonDown(gp, confirm)) _gpPrev[confirm] = true;
    if (!waiting && now - keyMenuAt.Escape < DOUBLE_MS && buttonDown(gp, back)) _gpPrev[back] = true;
    if (waiting) { // whatever goes down now is that button, and no menu's
        const button = gp.buttons.findIndex((_, i) => wentDown(gp, i));
        if (button >= 0) { padMenuAt.Enter = padMenuAt.Escape = now; takePadButton(button); } // (the Enter or Esc a Deck types with it is dropped)
    } else if (!splashActive()) {
        // Start → begin / pause / resume / restart after game over (never underneath an open dialog)
        if (pressedAny(gp, buttons.pause)) menuStart();
        if (menuOpen()) {
            if (wentDown(gp, 12) || stepY < 0) menuNavigate(-1);           // D-pad or left stick up
            if (wentDown(gp, 13) || stepY > 0) menuNavigate(1);            // D-pad or left stick down
            if (wentDown(gp, 14) || stepX < 0) menuAdjust(-1);             // D-pad or left stick left: a slider, a select, a tab
            if (wentDown(gp, 15) || stepX > 0) menuAdjust(1);              // D-pad or left stick right
            if (wentDown(gp, confirm)) { padMenuAt.Enter = now; menuActivate(); }   // confirm → click the focused control
            else if (wentDown(gp, back)) { padMenuAt.Escape = now; menuBack(); }    // back → what Esc does
        } else flight?.taps(gp, buttons, pressedAny, wentDown);
    }
    // Save button states for next frame edge detection
    const n = gp.buttons?.length ?? 0;
    for (let i = 0; i < n; i++) _gpPrev[i] = buttonDown(gp, i);
    _gpPrev.length = n;
}
/** boot.js: the menu's own frames, until the game has its own (main.js animate → input.js pollGamepad). */
export function runMenuPad() {
    if (flight) return;
    pollMenuPad();
    requestAnimationFrame(runMenuPad);
}
