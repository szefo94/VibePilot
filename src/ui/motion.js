/**
 * Motion-sensor permission for tilt steering (ui/touch.js). iPhones hand out the phone's motion data only after the
 * player allows it, and only when the page asks from inside a tap: DeviceMotionEvent.requestPermission() must run
 * synchronously in the tap's handler — after an await, or on page load, the browser refuses.
 *   askMotion()             ask now. Call it FIRST in a click / touchend handler, before anything else, and only for
 *                           a tap that needs tilt. Resolves to the state below.
 *   motionPermission()      'unknown' (an iPhone that hasn't been asked on this page) · 'granted' · 'denied' ·
 *                           'insecure' (the page isn't https:// or localhost) · 'unavailable' (no motion events here)
 *   onMotionPermission(fn)  fn(state) whenever the state changes
 *   motionNeedsTap()        true while this browser wants to be asked and hasn't said yes: a tap can still turn
 *                           tilt on (the first ask, or a fresh ask after a refusal)
 * Nothing here asks on its own: loading the module only works out what can be known without asking. Only motion
 * events are asked for; the orientation fallback in touch.js listens without a permission call of its own.
 * Imports nothing.
 */

const listeners = [];
const asks = () => typeof window.DeviceMotionEvent?.requestPermission === 'function';

/** What the page can know without asking: Android and desktop browsers hand motion out freely on a secure page. */
function initial() {
    if (!window.isSecureContext) return 'insecure';
    if (!window.DeviceMotionEvent) return 'unavailable';
    return asks() ? 'unknown' : 'granted';
}
let permission = initial();

function settle(next) {
    if (next !== permission) {
        permission = next;
        for (const fn of listeners) fn(permission);
    }
    return permission;
}

export function motionPermission() { return permission; }
export function onMotionPermission(fn) { listeners.push(fn); }
export function motionNeedsTap() { return asks() && permission !== 'granted'; }

/**
 * Ask for motion access from inside a tap. The browser call is the first thing that can reach the sensor API and
 * nothing is awaited before it.
 * @returns {Promise<string>} the state afterwards (motionPermission())
 */
export function askMotion() {
    if (!window.isSecureContext) return Promise.resolve(settle('insecure'));
    const Motion = window.DeviceMotionEvent;
    if (!Motion) return Promise.resolve(settle('unavailable'));
    if (typeof Motion.requestPermission !== 'function') return Promise.resolve(settle('granted'));
    let answer;
    try { answer = Motion.requestPermission(); } catch { return Promise.resolve(settle('denied')); }
    return Promise.resolve(answer).then(a => settle(a === 'granted' ? 'granted' : 'denied'), () => settle('denied'));
}
