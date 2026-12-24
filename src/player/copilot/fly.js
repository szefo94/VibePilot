/**
 * The co-pilot at the stick of the plane: arcade flight (arcade.js) with somebody else's hand on it, and one thing no plane can
 * do: before a target it stops in the air, nose on it, for as long as the pilot needs.
 *
 *   flyCopilot(dt)          one simulated step, in place of the flight models (flight.js)
 *   copilotTrigger(dt, held)   the big key → does the gun fire in this step?
 *
 * Whatever is steered with the keys, the mouse or a stick wins at once; BACK frames after the last touch the co-pilot takes over again.
 * Where the pilot steers for good (mode.js helps), it only draws the nose to a target that is nearly in front of it: the snap.
 */
import { _gpAxes, keys } from '../../input.js';
import { settings } from '../../core/settings.js';
import { state } from '../../state.js';
import { groundLevel } from '../../config.js';
import { solidWorld } from '../../world/solidWorld.js';
import { heightAt } from '../../world/terrain.js';
import { ARCADE, muzzleSpeed } from '../flightMode.js';
import { flyArcade } from '../arcade.js';
import { plane } from '../plane.js';
import { helps, pace } from './mode.js';
import { hand, hurry, plan, think, touched, trigger } from './plan.js';
import { clear, way } from './route.js';

const BACK = 55, SNAP = 0.5, RANGE = 235, UP = new THREE.Vector3(0, 1, 0); // SNAP: radians off the nose; RANGE: it shoots from here
const _n = new THREE.Vector3(), _to = new THREE.Vector3(), _next = new THREE.Vector3(), _dir = new THREE.Vector3(), _want = new THREE.Vector3(), _side = new THREE.Vector3(), slide = new THREE.Vector3(), last = new THREE.Vector3(Infinity, 0, 0), mark = new THREE.Vector3(), goal = new THREE.Vector3(Infinity, 0, 0), away = new THREE.Vector3();
const pilot = { dir: null, speed: null, turn: 1 }, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
let round = 0, behind = 0, stale = 0, health = 0, waited = 0, leaving = 0, stuck = 0, nudge = 0, tries = 0;

/** Has the pilot a hand on the stick? A mouse that is only brushed has not. */
function onStick(dt) {
    const g = _gpAxes, m = state._mouseMove;
    nudge = nudge * Math.pow(0.9, dt) + (settings.mouseSteering ? Math.hypot(m.x, m.y) : 0);
    if (keys.pitchUp || keys.pitchDown || keys.rollLeft || keys.rollRight || keys.yawLeft || keys.yawRight || Math.abs(g.pitch) > 0.15 || Math.abs(g.roll) > 0.15 || Math.abs(g.yaw) > 0.15 || nudge > ARCADE.wake) touched('steer');
}
const low = (x, z) => (solidWorld() ? solidWorld().floor : Math.max(groundLevel, heightAt(x, z)));
/** Inside the place, and off its floor. */
function within(p) {
    const sw = solidWorld(); if (sw) { const { min, max } = sw.arena.room, e = sw.arena.edge; p.x = clamp(p.x, Math.max(min[0] + 40, -(e?.x ?? Infinity) + 10), Math.min(max[0] - 40, (e?.x ?? Infinity) - 10)); p.z = clamp(p.z, Math.max(min[2] + 40, -(e?.z ?? Infinity) + 10), Math.min(max[2] - 40, (e?.z ?? Infinity) - 10)); p.y = Math.min(p.y, Math.min(max[1], e?.top ?? Infinity) - 30); }
    p.y = Math.max(p.y, low(p.x, p.z) + 32); return p;
}

/** The place to shoot from: `stand` away, on the side where a boss's part is, else on the side where the plane is. → out */
function standFor(out, stand) {
    const p = plane.position, a = plan.at; _side.subVectors(p, a).setY(0);
    if (plan.body) { _dir.subVectors(a, plan.body).setY(0); if (_dir.length() > 22) { _dir.normalize(); if (_side.normalize().dot(_dir) < 0.55) _side.copy(_dir); } }
    if (_side.lengthSq() < 1) _side.copy(_n).negate().setY(0);
    _side.normalize().applyAxisAngle(UP, round);
    return within(out.copy(a).addScaledVector(_side, stand).setY(a.y + stand * (0.16 + 0.5 * Math.abs(Math.sin(round * 1.7)))));
}
/** Before the target: still in the air (normal), or circling round it (arcade). */
function fight(dt, k) {
    const p = plane.position, a = plan.at, d = p.distanceTo(a), stand = plan.near || k.stand * (plan.foe.isBoss ? 1.5 : 1) * (stale > 0 && tries % 2 ? 0.55 : 1);
    if (stale > 0) round += clamp(1.1 - round, -0.02, 0.02) * dt; else round *= Math.pow(0.97, dt);
    standFor(_want, stand);
    const there = _want.distanceTo(p); let wrongSide = plan.body && _dir.subVectors(a, plan.body).setY(0).length() > 22 && _dir.normalize().dot(_side.subVectors(p, a).setY(0).normalize()) < -0.1;
    if (behind < 0) { behind += dt; wrongSide = false; } else if (wrongSide && d < RANGE && (behind += dt) > 260) behind = -260; else if (!wrongSide) behind = 0; // (one that turns with whoever flies round it is shot at from where one is)
    if (!plan.seen || wrongSide || d > Math.min(stand * 1.45 + 30, RANGE - 15 + (plan.foe.isBoss ? 80 : 0))) { slide.multiplyScalar(Math.pow(0.9, dt)); go(dt, k, plan.seen || wrongSide ? _want : a, true); return; }
    // Its nose on the target, and slowly to where it stands best
    pilot.dir = _dir.subVectors(a, p).normalize(); pilot.speed = 0; pilot.turn = k.turn * 1.5;
    _side.subVectors(_want, p); if (there > 1) _side.multiplyScalar(Math.min(k.slide, there * 0.02) / there);
    if (k.orbit) _side.add(_next.set(p.z - a.z, 0, a.x - p.x).multiplyScalar(k.orbit));
    _next.copy(p).addScaledVector(_side, 26 / Math.max(0.05, _side.length())); if (!clear(p, _next, 9, plan.brief.hazards)) _side.set(0, 0, 0);
    slide.lerp(_side, 1 - Math.pow(0.94, dt));
    // Shots that do nothing: another angle
    const hp = plan.brief.units.reduce((n, u) => n + Math.max(0, u.hp ?? u.userData?.hp ?? 0), plan.foe.hp ?? 0);
    if (hp < health) { stale = Math.min(0, stale); waited = 0; if (behind < 0) behind = -400; } else if (keys.fire || _gpAxes.shoot) waited += dt; health = hp; if (waited > 260) { stale = 300; waited = 0; tries++; if (tries % 3 === 0) leave(110); } stale -= dt; plan.plain = stale > 0 && tries % 2 === 1;
}
/** To a point, round what is in the way, slowing down for the corners: on the spot if need be, so it never circles its goal. */
function go(dt, k, to, brake = false) {
    const p = plane.position, d = p.distanceTo(to);
    way(p, to, _next, { hazards: plan.brief.hazards }); pilot.dir = _dir.subVectors(_next, p); const leg = pilot.dir.length(); if (leg < 0.5) pilot.dir.copy(_n); else pilot.dir.normalize();
    const off = _n.angleTo(pilot.dir), straight = clamp((Math.cos(off) - 0.55) / 0.4, 0, 1), open = hurry || (!k.stop && leg > 260);
    let v = (open ? k.boost : k.cruise) * straight; if (leg < 90) v = Math.min(v, 0.3 + leg * 0.012); if (brake) v = Math.min(v, 0.2 + d * 0.006);
    pilot.speed = Math.max(0.02, v); pilot.turn = k.turn * (off > 0.5 ? 1.7 : 1.15); slide.multiplyScalar(Math.pow(0.9, dt));
    // Not getting anywhere: out into the open for a moment, and once more
    if ((stuck += dt) > 200) { if (mark.distanceTo(p) < 24) leave(80); mark.copy(p); stuck = 0; }
}
function leave(frames) {
    leaving = frames; let best = -1; const p = plane.position;
    for (let i = 0; i < 14; i++) { _want.set(Math.sin(i * 0.9), 0.25 + 0.35 * (i % 3), Math.cos(i * 0.9)).normalize().multiplyScalar(130).add(p); within(_want); const s = (clear(p, _want, 10) ? 2 : 0) + Math.random(); if (s > best) { best = s; away.copy(_want); } }
}
/** Nothing there but a point: through it. What is still asked for after that (a trigger, something to stay at) is come back to. */
function pass(dt, k) {
    const p = plane.position; if (goal.distanceToSquared(plan.to) > 45 * 45) { goal.copy(plan.to); waited = 0; }
    const d = p.distanceTo(plan.to);
    if (plan.linger && d < Math.max(18, plan.near)) { hang(dt, k); return; }
    if (d < 20) { if ((waited += dt) > 170) { waited = 0; leave(110); } }
    go(dt, k, plan.to);
}
function hang(dt, k) { pilot.dir = _dir.copy(_n).setY(_n.y * 0.9).normalize(); pilot.speed = 0; pilot.turn = k.turn; slide.multiplyScalar(Math.pow(0.9, dt)); }

export function flyCopilot(dt) {
    const p = plane.position, k = pace(), help = helps();
    if (last.distanceToSquared(p) > 400) { slide.set(0, 0, 0); round = behind = stale = waited = leaving = stuck = 0; } // placed somewhere else
    _n.set(0, 0, 1).applyQuaternion(plane.quaternion); onStick(dt);
    think(dt, { eye: p, nose: _n, reach: RANGE + (plan.foe?.isBoss ? 80 : 0), lead: muzzleSpeed() });
    pilot.dir = pilot.speed = null; pilot.turn = k.turn;
    const mine = hand.steer < BACK, near = plan.foe && plan.seen && p.distanceTo(plan.at) < RANGE * 1.2;
    if (help === 'all' && !mine) {
        if (leaving > 0) { leaving -= dt; go(dt, k, away); if (p.distanceTo(away) < 26) leaving = 0; } else if (plan.foe && !plan.brief.special?.to && (plan.brief.fight || plan.brief.special?.face)) fight(dt, k); else if (plan.to) pass(dt, k); else hang(dt, k);
    } else {
        slide.multiplyScalar(Math.pow(0.9, dt));
        const off = plan.foe && plan.seen ? _n.angleTo(_to.subVectors(plan.at, p)) : Infinity;
        if (hand.steer > 10 && off < SNAP && near) pilot.dir = _dir.copy(_to).normalize();
        else if (!plan.brief?.fight && plan.to && hand.steer > 10 && _n.angleTo(_to.subVectors(plan.to, p)) < SNAP * 0.8 && _to.length() < 260 && _to.length() > 30 && clear(p, plan.to, 8)) pilot.dir = _dir.copy(_to).normalize();
        if (help !== 'speed') pilot.speed = near && off < SNAP ? 0.02 + 0.5 * clamp((p.distanceTo(plan.at) - k.stand * (plan.foe.isBoss ? 1.5 : 1)) / 120, 0, 1) : keys.throttleDown ? 0.25 : hurry || keys.throttleUp ? k.boost : k.cruise * (mine ? 0.75 : 1);
    }
    flyArcade(dt, pilot);
    p.addScaledVector(slide, dt); last.copy(p);
}
/** The gun fires once the nose is on the target; and where nothing is snapped to, as the pilot wants. */
export function copilotTrigger(dt, held) {
    if (!plan.foe) return trigger(dt, held, false);
    _n.set(0, 0, 1).applyQuaternion(plane.quaternion); const d = _to.subVectors(plan.at, plane.position).length();
    return trigger(dt, held, _n.angleTo(_to) < 0.07 + 24 / d);
}
