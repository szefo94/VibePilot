/**
 * Input shaping shared by the phone overlay and gamepads. PURE — no imports, no DOM, no random draws; speeds come in
 * as parameters. Every function gives exactly 0 for no input, so a device that isn't there changes nothing.
 *   axis(v, deadzone, sensitivity)                  one axis: scaled dead zone, then sensitivity, clamped to ±1
 *   stickRadial(x, y, deadzone, sensitivity, out)   a stick: the dead zone is a circle, the direction is kept
 *   autoThrottle(speed, maxSpeed, out)              hold a cruise speed → { up, down }, each 0…1
 *   coordinatedYaw(roll)                            a little yaw with the roll, so turns stay coordinated
 *   YAW_MIX · CRUISE · THROTTLE_BAND                0.2 · 0.75 · 0.1 (the last two are fractions of maxSpeed)
 * Axis signs follow flight.js: +roll = right, +yaw = left.
 */

export const YAW_MIX = 0.2;        // the share of roll that also yaws (the tilt steering's value)
export const CRUISE = 0.75;        // automatic throttle holds this fraction of maxSpeed (a first estimate; tuned from play)
export const THROTTLE_BAND = 0.1;  // full throttle or brake this fraction of maxSpeed away from cruise

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * One axis with a scaled dead zone: nothing up to and including the dead zone, then a ramp from 0 (no jump at the
 * edge) that reaches ±1 × sensitivity at full deflection, clamped to ±1.
 * @param {number} v raw deflection, −1…1
 * @param {number} deadzone 0…<1
 * @param {number} sensitivity multiplier on the shaped value
 */
/**
 * The button size a phone screen can really hold (WR-07). The weapon row sits above the right-hand controls and keeps
 * clear of the Ace Hunt panel (to y = 119) and the objective line; the first-flight hint needs 160 px between the left
 * stick and the row. Both limits shrink with the screen, so on a short or narrow phone a bigger size is held at what
 * fits: (height - 146) / 214 and (width - 248) / 408, measured on 844 x 390 and 667 x 375 at the sizes 1, 1.25 and 1.5.
 * Sizes up to 1.0 are never touched, and a tablet or any roomy screen gets the size it asked for.
 * @param {number} size the chosen button size
 * @param {number} width the window's inner width (px)
 * @param {number} height the window's inner height (px)
 * @returns {number} the size to draw: size, or less where the screen cannot hold it
 */
export function fitTouchSize(size, width, height) {
    if (!(size > 1) || !(width > 0) || !(height > 0)) return size;
    const fits = Math.min((height - 146) / 214, (width - 248) / 408);
    return Math.min(size, Math.max(1, Math.floor(fits * 100) / 100));
}

export function axis(v, deadzone, sensitivity) {
    const a = Math.abs(v);
    if (!(a > deadzone) || !(deadzone < 1)) return 0;
    return clamp(Math.sign(v) * (a - deadzone) / (1 - deadzone) * sensitivity, -1, 1);
}

/**
 * A two-axis stick with a round dead zone: the deflection's length is shaped like axis() and its direction is kept,
 * so a diagonal push isn't squared off.
 * @param {number[]} [out] a two-element array to fill (pass one to avoid a per-frame allocation)
 * @returns {number[]} [x', y'], each −1…1
 */
export function stickRadial(x, y, deadzone, sensitivity, out = [0, 0]) {
    const m = Math.hypot(x, y);
    if (!(m > deadzone) || !(deadzone < 1)) { out[0] = out[1] = 0; return out; }
    const k = Math.min(1, (m - deadzone) / (1 - deadzone)) * sensitivity / m;
    out[0] = clamp(x * k, -1, 1); out[1] = clamp(y * k, -1, 1);
    return out;
}

/**
 * Automatic throttle: push towards CRUISE × maxSpeed, harder the further the speed is from it.
 * @param {{ up: number, down: number }} [out] an object to fill (pass one to avoid a per-frame allocation)
 * @returns {{ up: number, down: number }} each 0…1; both 0 exactly at cruise
 */
export function autoThrottle(speed, maxSpeed, out = { up: 0, down: 0 }) {
    out.up = out.down = 0;
    if (!(maxSpeed > 0) || !Number.isFinite(speed)) return out;
    const off = (CRUISE * maxSpeed - speed) / (THROTTLE_BAND * maxSpeed); // > 0: too slow
    out.up = clamp(off, 0, 1); out.down = clamp(-off, 0, 1);
    return out;
}

/** The yaw that goes with a roll: +yaw is left, so a right roll yaws right. No roll → 0. */
export function coordinatedYaw(roll) { return -roll * YAW_MIX || 0; }
