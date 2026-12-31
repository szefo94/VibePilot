/**
 * What the co-pilot goes for, what it has snapped to, and which key it proposes.
 *
 *   think(dt, o)     once per simulated step, before the steering. `o`: { eye: where the gun is, aside: it may shoot at what is not
 *                    the goal (a gun that turns by itself), lead: how fast its shot is, reach, lob: { near, far }: it has a mortar,
 *                    nose: where it points now, from: a direction (unit vector) the pilot last aimed in, to prefer }
 *   plan             the answer, kept: {
 *       brief        what is to be done (brief.js)
 *       to           the point to go for, or null · linger: it is to be stayed at · near: how close is there
 *       foe          the unit the aim has snapped to, or null; at: where to aim (its lead reckoned in); seen: with nothing in between
 *       body         the boss's middle, when `at` is a part on one of its sides
 *       act          the key proposed: { action, label, ready }; action is one of controls/schema.js or 'boost'
 *       plain        set by the steering: the lead has not helped, aim at the thing itself for a while
 *       snappedAt, t when the aim last snapped to something new, and the time now, both in steps }
 *   trigger(dt, held, aligned)   the one big key → is the gun to fire in this step? The other actions it sets off by itself
 *   leadPoint(frames, out)   where the snapped thing will be by then: for what flies slower than the gun's shot
 *   snapPoint()      where the snapped aim lies, or null
 *   hand             what the pilot does himself: { steer, aim }: frames since he last touched it; touched(what)
 */
import { muzzleSpeed } from '../flightMode.js';
import { isAlive, entityPosition } from '../../entities/contract.js';
import { tryDeployFlares, tryDropBomb, tryFireMissile } from '../../combat/weapons.js';
import { playUi } from '../../audio.js';
import { state } from '../../state.js';
import { vehicle } from '../vehicle.js';
import { brief } from './brief.js';
import { seen } from './route.js';

const at = new THREE.Vector3(), to = new THREE.Vector3(), body = new THREE.Vector3(), raw = new THREE.Vector3(), was = new THREE.Vector3(), way = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
export const plan = { brief: null, to: null, linger: false, near: 0, foe: null, at, seen: false, body: null, act: null, snappedAt: -Infinity, t: 0, plain: false };
export const hand = { steer: Infinity, aim: Infinity };
export const touched = what => { hand[what] = 0; };
export const snapPoint = () => (plan.foe ? plan.at : null);
const LEAD = 110; // no farther ahead of it than this
export function leadPoint(frames, out) { return out.copy(raw).add(_w.copy(way).setY(0).multiplyScalar(calm ? 0 : frames).clampLength(0, LEAD)); }
export function clearPlan() { Object.assign(plan, { brief: null, to: null, foe: null, act: null, seen: false, body: null }); hand.steer = hand.aim = Infinity; lost = 0; cool = 0; }

let calm = false, lost = 0, look = 0, cool = 0, wasHeld = false, repeat = 0;
const pointOf = (u, up, out) => { out.copy(entityPosition(u)); out.y += u.aimUp ?? up; return out; };

/** The unit that takes the least turning and flying: { u, ok: in sight }, or null. */
function pick(b, eye, o) {
    let best = null, least = Infinity;
    for (const u of b.units) {
        if (!isAlive(u) || u.friendly || (u.userData?.decoy && !u.lobOnly)) continue;
        if (u.lobOnly && !(o.lob && state.missileAmmo > 0)) continue; // (on a roof: something else while the mortar is loaded)
        pointOf(u, b.up, _v); const d = _v.distanceTo(eye); if (o.aside && !b.fight && d > o.reach) continue;
        const ok = seen(eye, _v), turn = _w.subVectors(_v, eye).normalize().angleTo(o.from ?? o.nose);
        const cost = d + turn * (o.from ? 420 : 90) + (ok ? 0 : o.lob && d < o.lob.far ? 200 : 700) + (u === plan.foe ? -70 : 0) - (u.pulls || u.gnaws || u.lobOnly ? 500 : 0); // (first whoever is at what has to be guarded)
        if (cost < least) { least = cost; best = { u, ok }; }
    }
    return best;
}

export function think(dt, o) {
    const b = plan.brief = brief(), { eye } = o; calm = !!o.still; plan.t += dt; hand.steer += dt; hand.aim += dt; cool -= dt;
    if (!b) { clearPlan(); return plan; }
    const s = b.special, target = b.boss && b.fight ? b.boss : null;
    plan.linger = !!s?.linger; plan.near = s?.near ?? 0; plan.body = null;
    let foe = null, ok = false;
    if (s?.face) { raw.copy(s.face); foe = s.unit ?? b.boss ?? PLACE_; ok = seen(eye, raw); }
    else if (target && b.goal) {
        raw.copy(b.goal); foe = target; ok = seen(eye, raw);
        plan.body = body.copy(entityPosition(target));
    } else if (b.fight || o.aside) {
        if ((look -= dt) <= 0 || !plan.foe || !isAlive(plan.foe)) { look = 10; const p = pick(b, eye, o); lost = !p || p.ok ? 0 : lost; chosen = p; }
        if (chosen && isAlive(chosen.u)) { foe = chosen.u; ok = chosen.ok; pointOf(foe, b.up, raw); }
    }
    if (foe !== plan.foe) { plan.foe = foe; way.set(0, 0, 0); was.copy(raw); if (foe) { plan.snappedAt = plan.t; playUi('hover'); } } else if (foe && dt > 0) {
        _v.subVectors(raw, was).divideScalar(dt); was.copy(raw); if (_v.lengthSq() < 9) way.lerp(_v, 0.12); // (a jump is another part, not a speed)
    }
    plan.seen = !!foe && ok;
    if (foe) { at.copy(raw); if (!o.still && ok && !plan.plain) at.addScaledVector(way, Math.min(60, raw.distanceTo(eye) / (o.lead ?? muzzleSpeed()))); }
    // Where to
    if (s?.to) plan.to = to.copy(s.to); else if (b.fight && foe) plan.to = to.copy(raw); else plan.to = b.goal ? to.copy(b.goal) : null;
    plan.act = propose(b, o);
    return plan;
}
let chosen = null;
const PLACE_ = Object.freeze({ hp: 1, userData: {} }); // something to aim at that is nobody

// --- The key ---------------------------------------------------------------------------------------------------------------
// (the buttons on a phone are short; here there is room)
const WORDS = { SHELL: 'Shoot', CHARGE: 'Charge', GUN: 'Shoot', CORK: 'Shoot', WATER: 'Water', ROCKET: 'Rocket', ACORN: 'Acorn', MORTAR: 'Mortar', TORP: 'Torpedo', SONAR: 'Sonar', DROP: 'Let go', MINE: 'Mine', SPRING: 'Jump', LADDER: 'Ladder', MAGNET: 'Magnet', CUBE: 'Shoot', FLOUR: 'Flour', BLOW: 'Blow', WEIGHT: 'Weight', SWING: 'Swing', PLUNGE: 'Drop', THROW: 'Throw', SQUAD: 'Squad', SHIELDS: 'Shields', CARE: 'Care', PULSE: 'Pulse', SIREN: 'Siren' };
const PLANE = { fire: 'Shoot', missile: 'Rocket', bomb: 'Bomb', flares: 'Flares', boost: 'Faster' }, LABEL = { fire: 'shoot', missile: 'missile', bomb: 'bomb', flares: 'flare' };
/** What an action is called on the big key: by the vehicle's own button, where it has one. */
export const labelOf = action => { const own = action !== 'boost' && vehicle()?.labels?.[LABEL[action]]; return own ? WORDS[own] ?? own : PLANE[action]; };
const ammo = { missile: 'missileAmmo', bomb: 'bombAmmo', flares: 'flareAmmo', fire: 'gunAmmo' };
export const loaded = action => action === 'boost' || (state[ammo[action]] > 0 && (action !== 'bomb' || state.bombCooldown <= 0));
/** Hard enough for a rocket? (HP counts in points where a bullet does 10 in the Toybox; the islands' tanks have less.) */
const tough = u => !!u && (u.isBoss || (u.hp ?? u.userData?.hp ?? 0) >= 40);

function propose(b, o) {
    const say = (action, ready = loaded(action)) => ({ action, label: labelOf(action), ready });
    if (b.special?.act) return { ...say(b.special.act, b.special.ready ?? loaded(b.special.act)), tap: !!b.special.tap };
    if (b.aimed) return say('bomb');
    const d = plan.foe ? plan.at.distanceTo(o.eye) : Infinity;
    if (plan.foe && o.lob) { // behind a wall, or behind armour a shell rings off: over it
        const armour = plan.foe.sealed?.(_v.subVectors(plan.at, o.eye).normalize());
        if ((!plan.seen || armour || plan.foe.lobOnly) && d > o.lob.near && d < o.lob.far) return say('missile');
    }
    if (plan.foe && plan.seen && d < o.reach) {
        if (!o.lob && cool <= 0 && tough(plan.foe) && state.missileAmmo > 0 && state.missileMaxAmmo > 0 && d > 60) return say('missile');
        if (o.lob && cool <= 0 && tough(plan.foe) && state.missileAmmo > 0 && d > o.lob.near && d < o.lob.far) return say('missile');
        return state.gunMaxAmmo > 0 ? say('fire') : null;
    }
    if (!plan.to && o.search && loaded(o.search)) return say(o.search);
    return plan.to && !o.noBoost ? say('boost') : null;
}

const TAPS = { missile: tryFireMissile, bomb: tryDropBomb, flares: tryDeployFlares };
/** Is the big key speeding things up just now? */
export let hurry = false;
export function trigger(dt, held, aligned) {
    const pressed = held && !wasHeld, a = plan.act; wasHeld = held; repeat = held ? repeat - dt : 0; hurry = held && a?.action === 'boost';
    if (!held || !a || a.action === 'boost') return held && !a;
    if (a.action === 'fire') return (aligned || !!a.tap) && a.ready;
    if ((pressed || repeat <= 0) && a.ready && (aligned || a.tap || a.action !== 'missile')) { repeat = 28; if (a.action === 'missile') cool = 100; TAPS[a.action]?.(); }
    return a.action === 'missile' && aligned && plan.seen; // (the gun goes on between the rockets)
}
