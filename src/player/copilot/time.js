/**
 * Time to think. When something new is asked for, the co-pilot eases time down: in its normal mode to a full stop, until the pilot
 * presses a key; in the arcade one only for a second.
 *
 *   copilotTime(dt)   main.js, once per frame: how much of the frame's time is to be simulated. The clock of a mission counts simulated
 *                     time, so thinking costs nothing. Tests that call simulate() themselves never stop
 *   stopped()         → { title, why, ready } while time stands or slows down for the pilot, else null; ready: a key goes on now
 *   goOn()            the pilot has seen enough (a tap on the card: ui/copilotHud.js)
 *
 * It stops for: a new stage, a new phase of a boss, a new base; and the first time in a flight each weapon is the right one.
 */
import { _gpAxes, _mouseLMB, keys } from '../../input.js';
import { state } from '../../state.js';
import { copilot, pace } from './mode.js';
import { plan } from './plan.js';

const SETTLE = 50, LEAST = 24, HOLD = 75, SLOW = 0.3, SLOW_FOR = 65, EASY = 0.4; // frames: what is new is seen before time stops · then a press goes on after LEAST, a key held all the time after HOLD
const WEAPONS = new Set(['missile', 'bomb']);
let key = null, fresh = 0, scale = 1, hold = null, shown = 0, held = false, taught = new Set(), last = null;

const pressing = () => { const g = _gpAxes; return !!(keys.fire || _mouseLMB || g.shoot || keys.pitchUp || keys.pitchDown || keys.rollLeft || keys.rollRight || keys.yawLeft || keys.yawRight || keys.throttleUp || keys.throttleDown); };
export const stopped = () => hold && { title: hold.title, why: hold.why, ready: shown > LEAST };
export function goOn() { if (hold && shown > LEAST) hold = null; }
function begin(title, why) { hold = { title, why }; shown = 0; held = true; }

export function copilotTime(dt) {
    const mode = copilot(), b = plan.brief;
    if (!mode || state._playerDown || !b) { hold = null; if (mode !== last) { key = null; taught.clear(); last = mode; } scale = 1; return dt; }
    if (mode !== last) { last = mode; key = null; }
    if (b.key !== key) { key = b.key; fresh = SETTLE; }
    if (!hold) {
        if (fresh > 0 && (fresh -= dt) <= 0) begin(b.title, b.why);
        else if (fresh <= 0 && plan.act?.ready && WEAPONS.has(plan.act.action) && !taught.has(plan.act.label)) { taught.add(plan.act.label); if (pace().stop) begin(plan.act.label, 'This is the moment for it: the same key does it'); }
    } else {
        shown += dt; const now = pressing();
        if (pace().stop ? (now && !held && shown > LEAST) || (now && shown > HOLD) : shown > SLOW_FOR) hold = null;
        held = now;
    }
    const want = hold ? (pace().stop ? 0 : SLOW) : b.special?.slow ? EASY : 1; // (points that matter: thrown at leisure)
    scale += (want - scale) * (1 - Math.pow(want ? 0.86 : 0.88, dt)); if (Math.abs(want - scale) < 0.03) scale = want;
    return dt * scale;
}
