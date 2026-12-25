/**
 * Time to think. When something new is asked for, the co-pilot eases time down: in its normal mode to a full stop, until the pilot
 * presses a key; in the arcade one only for a second.
 *
 *   copilotTime(dt)   main.js, once per frame: how much of the frame's time is to be simulated. The clock of a mission counts simulated
 *                     time, so thinking costs nothing. Tests that call simulate() themselves never stop
 *   stopped()         → { title, why, ready } while time stands or slows down for the pilot, else null; ready: a key goes on now
 *   goOn()            the pilot has seen enough (a tap on the card: ui/copilotHud.js)
 *
 * A child's game (game/kids.js) stops in the same way without a co-pilot, runs a little slower between the stops, and goes on only
 * when fire is pressed anew: whoever holds a key down has not read the card.
 *
 * It stops for: a new stage, a new phase of a boss, a new base; and the first time in a flight each weapon is the right one.
 */
import { _gpAxes, _mouseLMB, keys } from '../../input.js';
import { state } from '../../state.js';
import { KID, kids } from '../../game/kids.js';
import { missionBrief } from './brief.js';
import { copilot, pace } from './mode.js';
import { plan } from './plan.js';

const SETTLE = 50, LEAST = 24, HOLD = 75, SLOW = 0.3, SLOW_FOR = 65, EASY = 0.4; // frames: what is new is seen before time stops · then a press goes on after LEAST, a key held all the time after HOLD
const WEAPONS = new Set(['missile', 'bomb']);
let key = null, fresh = 0, scale = 1, hold = null, shown = 0, held = false, taught = new Set(), last = null;

const pressing = () => { const g = _gpAxes; return !!(keys.fire || _mouseLMB || g.shoot || keys.pitchUp || keys.pitchDown || keys.rollLeft || keys.rollRight || keys.yawLeft || keys.yawRight || keys.throttleUp || keys.throttleDown); };
export const stopped = () => hold && { title: hold.title, why: hold.why, ready: shown > least() };
const least = () => (kids() ? KID.least : LEAST), firing = () => !!(keys.fire || _mouseLMB || _gpAxes.shoot);
export function goOn() { if (hold && shown > least()) hold = null; }
function begin(title, why) { hold = { title, why }; shown = 0; held = true; }

export function copilotTime(dt) {
    const mode = copilot(), calm = kids(), b = mode ? plan.brief : calm ? missionBrief() : null, stops = calm || pace().stop;
    if (calm) dt *= KID.tempo;
    if ((!mode && !calm) || state._playerDown || !b) { hold = null; if (mode !== last) { key = null; taught.clear(); last = mode; } scale = 1; return dt; }
    if (mode !== last) { last = mode; key = null; }
    if (b.key !== key) { key = b.key; fresh = SETTLE; }
    if (!hold) {
        if (fresh > 0 && (fresh -= dt) <= 0) begin(b.title, b.why);
        else if (fresh <= 0 && plan.act?.ready && WEAPONS.has(plan.act.action) && !taught.has(plan.act.label)) { taught.add(plan.act.label); if (stops) begin(plan.act.label, 'This is the moment for it: the same key does it'); }
    } else {
        shown += dt; const now = calm ? firing() : pressing(), long = calm ? (mode ? KID.held : Infinity) : HOLD;
        if (stops ? (now && !held && shown > least()) || (now && shown > long) : shown > SLOW_FOR) hold = null;
        held = now;
    }
    const want = hold ? (stops ? 0 : SLOW) : b.special?.slow ? EASY : 1; // (points that matter: thrown at leisure)
    scale += (want - scale) * (1 - Math.pow(want ? 0.86 : 0.88, dt)); if (Math.abs(want - scale) < 0.03) scale = want;
    return dt * scale;
}
