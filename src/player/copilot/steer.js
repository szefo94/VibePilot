/**
 * The co-pilot at the wheel of a vehicle (player/vehicle.js). It does not drive by itself but presses what the pilot would: it writes
 * into the input that player/drive.js has just read, so a vehicle behaves as it always does.
 *
 *   steer(dt, v, input)       one simulated step, before v.fly(). The pilot's own keys win: driving and aiming each for itself
 *   lookOut(dt, v)            without the co-pilot: only finds what the aim is to snap to (the tank on a phone, settings.tankAim).
 *                             What the vehicle drives at comes first
 *   steerTrigger(dt, held)    the big key → does the gun fire in this step?
 *
 * The tank's turret and mortar snap in vehicles/tank.js, the helicopter's gun looks for its target anyway; the boat's cannon is led
 * from here, and the submarine shoots where it looks.
 */
import { _asKeys, _gpAxes, keys } from '../../input.js';
import { state } from '../../state.js';
import { touchDrive } from '../../ui/touch.js';
import { plane } from '../plane.js';
import { sight, vehicle } from '../vehicle.js';
import { steerFor } from '../vehicles/farmDrive.js';
import { helps, pace } from './mode.js';
import { hand, hurry, plan, think, touched, trigger } from './plan.js';
import { way } from './route.js';

const BACK = 55, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const _eye = new THREE.Vector3(), _nose = new THREE.Vector3(), _from = new THREE.Vector3(), _to = new THREE.Vector3(), _next = new THREE.Vector3(), _d = new THREE.Vector3(), mark = new THREE.Vector3(), prefer = new THREE.Vector3(), goal = new THREE.Vector3(Infinity, 0, 0), wish = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const _ride = { v: 0, steer: 0, leaves: 0 }; // how it rolls, for steerFor()
let kindNow = null, stuck = 0, back = 0, out = -1, side = 1, waited = 0, leaving = 0, round = 0, stale = 0, health = 0, nudge = 0;

/** What sort of thing it is, by how its keys work. `lob`: it has a mortar; `eye`: how high its gun sits. */
const KIND = {
    tank: { ground: true, reach: 480, stand: 185, lead: 5, eye: 8, lob: { near: 74, far: 460 }, shot: 0.09 },
    boat: { ground: true, reach: 250, stand: 140, eye: 12, shot: 0.12 },
    sub: { reach: 250, stand: 125, eye: 0, search: 'bomb', shot: 0.1 },
    heli: { reach: 330, stand: 170, eye: -3, shot: 0.35 },
};
const kindOf = v => KIND[v.id] ?? (v.sticks === 'drive' ? KIND.boat : v.sticks === 'dive' ? KIND.sub : KIND.heli);

function hands(input, dt) {
    const g = _gpAxes, t = touchDrive;
    if (keys.throttleUp || keys.throttleDown || keys.yawLeft || keys.yawRight || Math.abs(input.forward) > 0.15 || Math.abs(input.turn) > 0.15 || Math.abs(input.strafe) > 0.15 || Math.abs(input.lift) > 0.15) touched('steer');
    const m = Math.hypot(input.mouseX, input.mouseY); nudge = nudge * Math.pow(0.9, dt) + m;
    if (input.byKeys || Math.abs(_asKeys ? g.roll : g.yaw) > 0.2 || t.aimX || t.aimY || nudge > 0.035) touched('aim'); else input.mouseX = input.mouseY = 0; // (a mouse that is only brushed)
}

/** Where to drive to, and how close is close enough: { near } or null to stay. */
function course(dt, kind, k, flat) {
    const p = plane.position, s = plan.brief.special;
    if (leaving > 0) { leaving -= dt; return 12; }
    if (plan.foe && plan.brief.fight && !s?.to) {
        const d = Math.hypot(plan.at.x - p.x, plan.at.z - p.z), stand = plan.near || kind.stand * (plan.foe.isBoss ? 1.25 : 1), lob = kind.lob && !plan.seen && d < kind.lob.far * 0.8 && plan.act?.ready;
        _d.set(0, 0, 0); if (plan.body) { _d.subVectors(plan.at, plan.body).setY(0); if (_d.length() < 22) _d.set(0, 0, 0); }
        const wrong = _d.lengthSq() > 0 && _d.normalize().dot(_from.subVectors(p, plan.at).setY(0).normalize()) < 0.3;
        // Shots that do nothing: from another side
        const hp = plan.brief.units.reduce((n, u) => n + Math.max(0, u.hp ?? 0), plan.foe.hp ?? 0); if (hp < health) { waited = 0; stale = Math.min(stale, 60); } else waited += dt; health = hp;
        if (waited > 420) { waited = 0; stale = 300; round += 1.1 * side; plan.plain = !plan.plain; } if ((stale -= dt) < -200) round *= Math.pow(0.99, dt);
        if ((plan.seen || lob) && !wrong && stale <= 0 && d < stand * 1.4) {
            if (d < stand * 0.45 && !flat) { wish.subVectors(p, plan.at).setY(0).setLength(stand).add(plan.at); return 10; }
            if (!k.orbit) return Infinity;
            wish.subVectors(p, plan.at).setY(0).setLength(stand).applyAxisAngle(UP, 0.45 * side).add(plan.at); return 10;
        }
        if (!plan.seen && !wrong && stale <= 0) { wish.copy(plan.at); return stand * 0.5; }
        wish.copy(wrong ? _d : _d.subVectors(p, plan.at).setY(0).normalize()).applyAxisAngle(UP, round).multiplyScalar(stand).add(plan.at); if (!flat) wish.y = plan.at.y + 30;
        return 16;
    }
    if (!plan.to) return Infinity;
    wish.copy(plan.to); if (goal.distanceToSquared(wish) > 45 * 45) { goal.copy(wish); waited = 0; }
    const d = flat ? Math.hypot(wish.x - p.x, wish.z - p.z) : wish.distanceTo(p);
    if (plan.linger) return Math.max(6, plan.near);
    if (!s && d < 20 && (waited += dt) > 200) { waited = 0; away(90); }
    return Math.max(s ? 1 : 3, plan.near);
}
function away(frames) { leaving = frames; const a = Math.random() * 6.28; wish.set(Math.sin(a) * 120, 0, Math.cos(a) * 120).add(plane.position); }

export function steer(dt, v, input) {
    const kind = kindNow = kindOf(v), k = pace(), p = plane.position, flat = kind.ground ? v.rideAt : null;
    hands(input, dt); sight(_eye, _nose);
    const own = v.ownAim; _eye.copy(p).y += kind.eye;
    think(dt, { eye: _eye, nose: _nose, from: own == null ? null : prefer.set(Math.sin(own), 0, Math.cos(own)), aside: v.id !== 'sub', reach: kind.reach, lead: kind.lead ?? 1.8, lob: kind.lob, search: kind.search, still: plan.brief?.boss && kind.lob });
    if (!plan.brief || state._playerDown) return;
    if (v.rails) { if (helps() === 'all' && hand.steer > BACK) input.forward = v.foot(plan.brief.special?.speed ?? 0); return; } // on rails: only the gas
    _d.set(0, 0, 1).applyQuaternion(plane.quaternion); const heading = Math.atan2(_d.x, _d.z), help = helps();
    const { helm } = plan.brief.special ?? {}; // what glides is steered by whoever knows it (toybox/hints/pond.js): { forward, turn, strafe }
    if (help === 'all' && hand.steer > BACK) { if (helm) Object.assign(input, helm); else drive(dt, v, input, kind, k, flat, heading); }
    if (help === 'all' && hand.aim > 45 && plan.brief.special?.side !== undefined) v.set?.(plan.brief.special.side); // a blade that can be set (vehicles/plough.js)
    if (hand.aim > 45 && plan.brief.special?.cube) v.choose?.(plan.brief.special.cube); // a rack with something to choose from (vehicles/bintruck.js)
    if (hand.aim > 45 && plan.brief.special?.arm) v.aimAt?.(plan.brief.special.arm); // an arm with a bucket (vehicles/excavator.js), however much help there is
    // The aim of what has no eye of its own
    if (v.id === 'tank' || v.sticks === 'hover' || hand.aim < 45) return;
    if (plan.foe && plan.at.distanceTo(_eye) < kind.reach * 1.2 && (v.sticks !== 'dive' || plan.seen && (help === 'all' ? hand.steer > BACK : hand.steer > 10 && _nose.angleTo(_d.subVectors(plan.at, _eye)) < 0.5))) point(input, plan.at, 0.12, dt);
}
export function lookOut(dt, v) {
    const kind = kindOf(v); sight(_eye, _nose); _eye.copy(plane.position).y += kind.eye;
    think(dt, { eye: _eye, nose: _nose, from: prefer.set(0, 0, 1).applyQuaternion(plane.quaternion), aside: true, reach: kind.reach, lead: kind.lead ?? 1.8, lob: kind.lob, still: plan.brief?.boss && kind.lob });
}
/** Turns the aim to `at` as the mouse would. */
function point(input, at, gain, dt) {
    _d.subVectors(at, _eye); const yaw = wrap(Math.atan2(_d.x, _d.z) - Math.atan2(_nose.x, _nose.z)), rise = Math.atan2(_d.y, Math.hypot(_d.x, _d.z)) - Math.asin(clamp(_nose.y, -1, 1));
    input.mouseX = clamp(-yaw * gain, -0.05, 0.05) * dt; input.mouseY = clamp(rise * gain, -0.04, 0.04) * dt;
}

function drive(dt, v, input, kind, k, flat, heading) {
    const p = plane.position, close = course(dt, kind, k, flat), quick = hurry || !k.stop || plan.brief.special ? 1 : 0.85;
    if (flat) { _from.copy(p).y = flat(p.x, p.z) ?? p.y; _to.copy(wish).y = _from.y; } else { _from.copy(p); _to.copy(wish); }
    const d = _from.distanceTo(_to), look = plan.brief.special?.face ?? (plan.foe && plan.at.distanceTo(p) < kind.reach * 1.2 && plan.seen ? plan.at : null);
    if (v.sticks === 'hover') { hover(dt, input, close === Infinity, d, look, heading, quick, v); return; }
    if (close === Infinity || d < close) { // there: only its face to the target
        if (look && v.sticks === 'dive') return;
        if (flat && Math.hypot(v.velocity.x, v.velocity.z) > 0.25 && v.id === 'boat') input.forward = -0.4;
        return;
    }
    if (plan.brief.special?.straight) _next.copy(_to); else way(_from, _to, _next, { flat, hazards: plan.brief.hazards }); _d.subVectors(_next, _from);
    const off = wrap(Math.atan2(_d.x, _d.z) - heading), leg = _d.length(); if (leg < 0.5) return; // (the way is still being looked for)
    _ride.v = v.velocity.x * Math.sin(heading) + v.velocity.z * Math.cos(heading);
    if ((stuck += dt) > 70) { if (mark.distanceTo(p) < 7) { back = 45; side = -side; out = v.gear && _ride.v < -0.05 ? 1 : -1; _ride.leaves = 0; } mark.copy(p); stuck = 0; }
    if (back > 0) { back -= dt; input.forward = out; input.turn = side; return; }
    if (v.sticks === 'dive') {
        input.turn = clamp(-off * 2.2, -1, 1); _nose.set(0, 0, 1).applyQuaternion(plane.quaternion);
        input.lift = clamp((Math.atan2(_d.y, Math.hypot(_d.x, _d.z)) - Math.asin(clamp(_nose.y, -1, 1))) * 3, -1, 1);
        if (Math.hypot(_d.x, _d.z) < 14) input.turn *= 0.3;
        input.forward = Math.max(0, Math.cos(off)) ** 2 * quick * clamp(0.25 + leg / 60, 0.3, 1); return;
    }
    if (plan.brief.special?.rear && leg < 90 && Math.abs(off) > 1.9) { input.turn = clamp(-wrap(off + Math.PI) * 2.4, -1, 1); input.forward = -clamp(0.35 + leg / 70, 0.4, 1); return; } // a short way back, for whoever has a boom of one length
    if (v.gear && !v.gear.pivot) { // on wheels: it turns only while it rolls
        const s = steerFor(_ride, v.gear, off, leg, { near: Math.max(4, _next.distanceTo(_to) < 1 ? close : 4), rear: plan.brief.special?.rear, heads: plan.brief.special?.heads });
        input.turn = s.turn; input.forward = s.forward * quick * clamp(0.35 + leg / 70, 0.4, 1) * (s.forward > 0 ? clamp(Math.cos(off), 0.7, 1) : 1); return;
    }
    // Backwards when that is shorter, forwards else; on the spot round a corner
    input.turn = clamp(-off * 2.4, -1, 1);
    const straight = v.id === 'tank' ? clamp((Math.cos(off) - 0.5) * 2, 0, 1) : clamp(Math.cos(off), 0.3, 1);
    input.forward = straight * quick * clamp(0.35 + leg / 70, 0.4, 1);
}
/** The helicopter: any way it likes, its nose where there is something to see. */
function hover(dt, input, stay, d, look, heading, quick, v) {
    const p = plane.position, s = Math.sin(heading), c = Math.cos(heading), vel = v.velocity; let x = 0, y = 0, z = 0;
    if (!stay) { if (plan.brief.special?.straight) _next.copy(wish); else way(p, wish, _next, { hazards: plan.brief.hazards }); _d.subVectors(_next, p); const flat = Math.hypot(_d.x, _d.z), last = _next.distanceTo(wish) < 1, pace_ = Math.min(1.35 * quick, last ? flat * 0.024 : Math.max(0.5, flat * 0.03)); if (flat > 0.5) { x = _d.x / flat * pace_; z = _d.z / flat * pace_; } y = clamp(_d.y * 0.03, -0.72, 0.72); }
    const ax = x + (x - vel.x) * 1.5, az = z + (z - vel.z) * 1.5;
    input.forward = clamp((ax * s + az * c) / 1.4, -1, 1); input.strafe = clamp((-ax * c + az * s) / 1.15, -1, 1); input.lift = clamp((y + (y - vel.y) * 1.2) / 0.75, -1, 1);
    const at = look ?? (!stay && Math.hypot(wish.x - p.x, wish.z - p.z) > 60 ? _next : null);
    input.turn = at ? clamp(-wrap(Math.atan2(at.x - p.x, at.z - p.z) - heading) * 1.6, -1, 1) : 0;
}

export function steerTrigger(dt, held) {
    if (!plan.foe || !plan.brief) return trigger(dt, held, false);
    const kind = kindNow ?? KIND.tank, v = vehicle(); sight(_eye, _nose); _d.subVectors(plan.at, _eye); const d = _d.length();
    if (kind.lob && plan.act?.action === 'missile') return trigger(dt, held, Math.abs(wrap(Math.atan2(_d.x, _d.z) - Math.atan2(_nose.x, _nose.z))) < 0.06 && Math.abs(v.reach - Math.hypot(plan.at.x - plane.position.x, plan.at.z - plane.position.z)) < 14);
    const off = v.sticks === 'hover' ? Math.abs(wrap(Math.atan2(_d.x, _d.z) - Math.atan2(_nose.x, _nose.z))) : _nose.angleTo(_d); // (the helicopter's gun finds the height by itself)
    return trigger(dt, held, off < kind.shot + 18 / d);
}
