/**
 * Gamepad layouts on the W3C standard mapping, the tuning applied to them, and the choice of the pad in use.
 * PURE — sibling imports only, no DOM; the pad objects, the speed and the caller's memo come in as arguments.
 *   padAxes(gp, layout, tune, speed, maxSpeed, out)   a pad's sticks and trigger → the flight axes
 *   PAD_BUTTONS                                       layout → action → the button indices that fire it
 *   padButtons(layout, tune)                          the same for one pad: the pilot's own buttons, where there are any
 *   buttonDown(gp, i)                                 a button counts as down: pressed, or pulled past half
 *   pickActivePad(pads, memo)                         the connected pad whose inputs changed most recently
 * Standard mapping: buttons 0 bottom · 1 right · 2 left · 3 top · 4 LB · 5 RB · 6 LT · 7 RT · 8 View · 9 Start ·
 * 12–15 D-pad up / down / left / right; axes 0 / 1 left stick, 2 / 3 right stick (x right, y down).
 * Layouts:
 *   arcade   left stick pitch + roll (round dead zone), right stick x yaw and y throttle, RT guns   — the default
 *   classic  left stick x yaw and y throttle, right stick roll + pitch, RT guns                    — the old mapping
 *   joycon   one Joy-Con held sideways: its stick steers, yaw follows the roll, the throttle holds a cruise speed
 *            (bottom button held = full throttle), SR guns
 * A Steam Deck's own sticks go the other way round in the Arcade layout: the left one does what W A S D do, the right one what
 * the arrows do (player/drive.js reads vehicles the same way). "Swap sticks" exchanges them again.
 * Axis signs follow flight.js: +pitch = nose down (stick down), +roll = right, +yaw = left.
 * Reads are defensive: a missing axis is 0 and a missing button is up, so a short or empty pad gives no input.
 */
import { autoThrottle, axis, coordinatedYaw, stickRadial } from './assist.js';
import { DEFAULT_PAD_TUNE } from './schema.js';

const list = (...items) => Object.freeze(items);
/** Which buttons fire an action, per layout (one press each, `fire` and `nitro` while held; `pause` is Start / pause / restart). */
export const PAD_BUTTONS = Object.freeze({
    arcade: Object.freeze({ fire: list(7), nitro: list(1), missile: list(6), flares: list(4), bomb: list(5), napalm: list(0), laser: list(2), dayNight: list(3, 8), pause: list(9) }),
    classic: Object.freeze({ fire: list(7), nitro: list(6), bomb: list(0, 1), missile: list(2), flares: list(3), napalm: list(4), laser: list(5), pause: list(9) }),
    joycon: Object.freeze({ fire: list(5), bomb: list(1), flares: list(2), napalm: list(3), missile: list(4), pause: list(8, 9) }),
});

const NONE = list(), made = new WeakMap(); // a pilot's buttons → the same with the pause button
/**
 * The buttons a pad really has: the pilot's own (tune.buttons, Settings → Controls → Gamepad), else the layout's.
 * Pause cannot be moved, and one Joy-Con always keeps its compact layout. The same object as long as nothing changes.
 * @returns {Record<string, readonly number[]>} action → button indices; an action may be missing or have none
 */
export function padButtons(layout, tune) {
    const table = Object.hasOwn(PAD_BUTTONS, layout) ? PAD_BUTTONS[layout] : PAD_BUTTONS.arcade, own = tune?.buttons;
    if (!own || layout === 'joycon') return table;
    let all = made.get(own);
    if (!all) made.set(own, all = Object.freeze({ ...own, pause: table.pause }));
    return all;
}

/** Do the sticks change places? The pilot's "Swap sticks", turned round for the Arcade layout on a Steam Deck's own controls. */
export function sticksSwapped(tune, layout, deck) { return (tune?.swapSticks === true) !== (deck === true && layout !== 'classic' && layout !== 'joycon'); }

const GUN_PULL = 0.1;  // the trigger travel that fires the guns
const DOWN_PULL = 0.5; // the travel at which an analog button counts as pressed

const clamp1 = v => Math.max(-1, Math.min(1, v));
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const axisAt = (gp, i) => num(gp?.axes?.[i]);
const buttonValue = (gp, i) => { const b = gp?.buttons?.[i]; return b ? Math.max(num(b.value), b.pressed ? 1 : 0) : 0; };

/** True while button `i` is pressed, or pulled past half its travel. A missing button is up. */
export function buttonDown(gp, i) { return buttonValue(gp, i) > DOWN_PULL; }

const _stick = [0, 0], _auto = { up: 0, down: 0 };

/**
 * A pad's sticks and gun trigger as flight axes. No pad, or a pad without the axes a layout reads, gives all zeros.
 * @param {object | null} gp a Gamepad (or anything shaped like one)
 * @param {'arcade' | 'classic' | 'joycon'} layout an unknown name flies arcade
 * @param {object} [tune] { swapSticks, invertPitch, invertYaw, sensitivity, deadzone } (schema.js DEFAULT_PAD_TUNE)
 * @param {number} [speed] the plane's speed, for the Joy-Con's automatic throttle (not a number → no automatic throttle)
 * @param {number} [maxSpeed]
 * @param {object} [out] an object to fill (pass one to avoid a per-frame allocation)
 * @param {boolean} [deck] the pad is a Steam Deck's own controls (sticksSwapped)
 * @returns {{ pitch: number, roll: number, yaw: number, throttleUp: number, throttleDown: number, shoot: boolean }}
 */
export function padAxes(gp, layout, tune, speed, maxSpeed, out = {}, deck = false) {
    const t = tune ?? DEFAULT_PAD_TUNE;
    const deadzone = num(t.deadzone), sensitivity = typeof t.sensitivity === 'number' && Number.isFinite(t.sensitivity) ? t.sensitivity : 1;
    const swapped = sticksSwapped(t, layout, deck), l = swapped ? 2 : 0, r = swapped ? 0 : 2; // first axis of the left / right stick
    const guns = padButtons(layout, t).fire ?? NONE, pulled = i => buttonValue(gp, i) > GUN_PULL;
    let pitch, roll, yaw, throttle, shoot; // throttle: < 0 = up (stick up), > 0 = down
    if (layout === 'joycon') {
        stickRadial(axisAt(gp, 0), axisAt(gp, 1), deadzone, sensitivity, _stick);
        roll = _stick[0]; pitch = _stick[1];
        yaw = coordinatedYaw(roll);
        if (buttonDown(gp, 0)) throttle = -1;
        else { autoThrottle(speed, maxSpeed, _auto); throttle = _auto.down - _auto.up; }
        shoot = guns.some(i => buttonDown(gp, i));
    } else if (layout === 'classic') {
        // the dead zone the game has always had: each axis is cut on its own, with no rescale
        const cut = v => (Math.abs(v) > deadzone ? v : 0);
        yaw = clamp1(-cut(axisAt(gp, l)) * sensitivity);
        throttle = cut(axisAt(gp, l + 1));
        roll = clamp1(cut(axisAt(gp, r)) * sensitivity);
        pitch = clamp1(cut(axisAt(gp, r + 1)) * sensitivity);
        shoot = guns.some(pulled);
    } else {
        stickRadial(axisAt(gp, l), axisAt(gp, l + 1), deadzone, sensitivity, _stick);
        roll = _stick[0]; pitch = _stick[1];
        yaw = -axis(axisAt(gp, r), deadzone, sensitivity);
        throttle = axis(axisAt(gp, r + 1), deadzone, 1);
        shoot = guns.some(pulled);
    }
    if (t.invertPitch) pitch = -pitch;
    if (t.invertYaw && layout !== 'joycon') yaw = -yaw; // a Joy-Con's yaw is not the player's: it follows the roll
    out.pitch = pitch || 0; out.roll = roll || 0; out.yaw = yaw || 0; // || 0: never −0
    out.throttleUp = throttle < 0 ? -throttle : 0;
    out.throttleDown = throttle > 0 ? throttle : 0;
    out.shoot = shoot;
    return out;
}

const MOVED = 0.2; // the travel that counts as using a button or a stick, as input.js counts it for the prompts: a worn stick's jitter stays under it
/** Where every button (0–1) and every stick axis (−1…1) of a pad is right now. */
function snapshot(gp) {
    const buttons = [], axes = [];
    for (let i = 0, n = gp.buttons?.length ?? 0; i < n; i++) buttons.push(Math.min(1, buttonValue(gp, i)));
    for (let i = 0, n = gp.axes?.length ?? 0; i < n; i++) axes.push(axisAt(gp, i));
    return { buttons, axes };
}
/**
 * Did an input of this pad travel more than MOVED since the place where it last counted? `last` keeps those places, and an
 * input is moved to its new place only when it counts. So a stick resting off centre, or one that wobbles by less than
 * MOVED around any place, never counts — however many polls it flips a rounded reading.
 */
function movedSince(gp, last) {
    let moved = false;
    const now = snapshot(gp);
    for (const kind of ['buttons', 'axes']) {
        for (let i = 0; i < now[kind].length; i++) {
            if (Math.abs(now[kind][i] - (last[kind][i] ?? 0)) > MOVED) { last[kind][i] = now[kind][i]; moved = true; }
        }
    }
    return moved;
}
const slotOf = (gp, i) => (Number.isInteger(gp.index) ? gp.index : i);
/** The connected pad in `slot`, or null. */
function padAt(pads, n, slot) {
    for (let i = 0; i < n; i++) if (pads[i]?.connected && slotOf(pads[i], i) === slot) return pads[i];
    return null;
}

/**
 * The pad in use: the connected pad whose buttons or sticks changed most recently — not slot 0. Until any pad has
 * changed, the first connected one. A null slot or a disconnected pad is skipped, so it never blocks a real pad.
 * Gamepad.timestamp is not trusted (browsers disagree about it); inputs are compared from call to call instead.
 * 'Changed' is a travel of more than 0.2 since the input last counted, not a change of a rounded reading: an idle pad whose
 * stick rests near a rounding boundary and flickers across it never takes the flight input from the pad in hand.
 * @param {ArrayLike<object | null> | null} pads navigator.getGamepads()
 * @param {{ sig: Map<number, { buttons: number[], axes: number[] }>, active: number }} memo the caller's own; start with { sig: new Map(), active: -1 }
 *   (sig: per slot, where each button and axis last counted as moved)
 * @returns {object | null} the active pad, or null when none is connected
 */
export function pickActivePad(pads, memo) {
    const n = pads && typeof pads.length === 'number' ? pads.length : 0;
    let first = null, firstSlot = -1, connected = 0;
    for (let i = 0; i < n; i++) {
        const gp = pads[i];
        if (!gp || !gp.connected) continue;
        const slot = slotOf(gp, i), last = memo.sig.get(slot);
        connected++;
        if (last === undefined) memo.sig.set(slot, snapshot(gp)); // first sight: where it rests is the baseline, not a move
        else if (movedSince(gp, last)) memo.active = slot;
        if (first === null) { first = gp; firstSlot = slot; }
    }
    // a pad that went away is forgotten: when it comes back it starts as a new pad
    if (memo.sig.size > connected) for (const slot of [...memo.sig.keys()]) if (!padAt(pads, n, slot)) memo.sig.delete(slot);
    const active = padAt(pads, n, memo.active);
    if (active) return active;
    memo.active = firstSlot;
    return first;
}
