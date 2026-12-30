/**
 * The toy helicopter: a vehicle (player/vehicle.js), flown on Christmas Eve (toybox/rooms/christmas.js).
 *
 *   flying    it hangs still when nothing is pressed: no throttle to hold, no stall, no nose to keep up. A key asks for a speed and
 *             the machine leans into it and gets there in about a second, and needs as long to stop: that drift is what there is
 *             to learn. With something on the rope it is lazier.
 *   touching  it bounces off what it flies into, and that costs HP by how hard it was; it stands on what is under its skids.
 *             Only 0 HP brings it down.
 *   gun       in the chin, on a mount of its own: it turns by itself, a little way, to what is in front of the nose. With the mouse
 *             the pilot points it.
 *   rope      a weight on a line under the belly, a pendulum with a length that soon comes to rest: `rope`. What hangs on it is the room's business
 *             (toybox/rooms/christmasPlay.js): a harness, a bucket, a hook with a load.
 *
 *   heli      { heading, vel, landed: the id of what it stands on, or null, wash(p): how hard the rotor blows on the point p, 0 … 1,
 *             release: what the bomb key does here, set by the room, pours: that tips a bucket,
 *             trigger: what the gun does instead of firing, every step it is held → true, marks: points the gun turns to instead of enemies,
 *             muzzleOf(origin, dir): where it points }
 *   rope      { out: length asked for, len, end: the weight's place, vel, heavy: 0 … 1, tool: the mesh on it }
 *   setTool(mesh, length)    hang another thing on the rope, or null for none · stow() puts it out of sight
 * The default export is the vehicle as player/vehicle.js knows it.
 */
import { settings } from '../../core/settings.js';
import { scene } from '../../core/scene.js';
import { damagePlayer } from '../../combat/collision.js';
import { TARGET_FPS } from '../../config.js';
import { inputMode } from '../../controls/inputMode.js';
import { PUFF, emit, sparkle } from '../../effects/particles.js';
import { airUnits } from '../../entities/registry.js';
import { plane } from '../plane.js';
import { losFrom } from '../../sim/planeContact.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { BELLY, ROTOR, heliModel, ropeModel } from './heliModel.js';

/** Speeds in units and rates in radians, per 60 fps frame. */
export const FLY = Object.freeze({
    ahead: 1.4, back: 0.8, side: 1.15, lift: 0.75,
    ease: 0.045, liftEase: 0.075,       // the share of the way to the speed asked for, per frame
    turn: 0.031, turnEase: 0.14, look: 0.75, // look: how far up and down the gun can be pointed
    curve: 0.013,                       // banked at full speed it flies a curve, radians per frame on top of `turn`
    lean: 0.36, bank: 0.62,             // how far it leans at full speed
    loaded: 0.78,                       // what is left of its speed with a full load
    bump: 0.34, hurt: 26,               // a touch slower than `bump` is free; above it, HP per unit of speed
    seek: 0.32, reach: 430,             // how far off the nose the gun looks for a target by itself, and how far away
});
/** The rope: its weight, the share of its swing it loses in a frame, and when a caught hook slips free (radians off the plumb line, frames). */
const ROPE = Object.freeze({ pull: 0.09, calm: 0.06, snag: 0.6, wait: 24, free: 0.2 }), TOOL_R = 5;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), share = (k, dt) => 1 - Math.pow(1 - k, dt), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _hit = {}, UP = new THREE.Vector3(0, 1, 0);

let model = null, line = null, mark = null, byMouse = false, knock = 0, quiet = 0, pitch = 0, offset = 0, turning = 0, leanX = 0, leanZ = 0, spin = 0, disc = 0, bumped = 0, stood = 0, t = 0, snagged = 0, slipping = false;
export const heli = {
    heading: 0, vel: new THREE.Vector3(), landed: null, release: null, pours: false, carrying: null, trigger: null, marks: null,
    muzzleOf(origin, dir) { aim(origin, dir); origin.addScaledVector(dir, 4); },
    /** How hard the rotor blows at p: straight down, fading with the distance below and to the side. */
    wash(p) {
        const below = plane.position.y - p.y, off = Math.hypot(p.x - plane.position.x, p.z - plane.position.z);
        return state._playerDown || below < 0 ? 0 : clamp(1 - below / 120, 0, 1) * clamp(1.25 - off / (16 + below * 0.3), 0, 1);
    },
};
export const rope = { out: 0, len: 0, end: new THREE.Vector3(), vel: new THREE.Vector3(), heavy: 0, tool: null, slack: true };

/** Out of sight: after a crash, until it is hung out again. */
export function stow() { if (line) line.visible = false; if (mark) mark.visible = false; if (rope.tool) rope.tool.visible = false; }
export function setTool(mesh, length = 0) {
    if (rope.tool && rope.tool !== mesh) scene.remove(rope.tool);
    if (!mesh) stow();
    rope.tool = mesh; rope.out = length; rope.heavy = 0;
    if (mesh) { mesh.userData.noHit = true; scene.add(mesh); }
}

/** What the pilot asks for, −1 … 1 each: { ahead, side (right), lift, turn (left) }. */
const ask = { ahead: 0, side: 0, lift: 0, turn: 0 };
function readControls(dt, { forward = 0, strafe = 0, turn = 0, lift = 0, mouseX = 0, mouseY = 0 }) {
    if (!settings.mouseSteering || inputMode().kind !== 'kbm') byMouse = false;
    else if (!byMouse) { knock = knock * Math.pow(0.9, dt) + Math.hypot(mouseX, mouseY); if (knock > 0.035) { byMouse = true; knock = quiet = 0; } } // (a real movement, not a knock)
    else if (mouseX || mouseY) quiet = 0; else if ((quiet += dt) > 240 && turn) byMouse = false; // flown by keys again: the gun aims by itself
    ask.ahead = forward; ask.lift = lift;
    ask.side = strafe; ask.turn = -turn; // the rotor's tilt, and the tail
    if (byMouse) { heli.heading -= mouseX; pitch = clamp(pitch - mouseY, -FLY.look, FLY.look); }
}

/** The enemy the gun turns to by itself: in sight and nearest to the nose. */
function prey() {
    let best = null, least = FLY.seek; const S = solidWorld()?.solids, p = plane.position;
    for (const u of heli.marks ?? airUnits) {
        if (heli.marks) _v.copy(u); else { if (!(u.hp > 0) || !u.isHostile || u.group.userData.spare) continue; u.group.getWorldPosition(_v); _v.y += u.aimUp ?? 0; }
        _d.subVectors(_v, p); const far = _d.length(); if (far > FLY.reach || far < 8) continue;
        const off = Math.hypot(wrap(Math.atan2(_d.x, _d.z) - heli.heading), Math.atan2(_d.y, Math.hypot(_d.x, _d.z)) * 0.5);
        if (off < least && (!S || heli.marks || losFrom(S, p.x, p.y, p.z, _d.x / far, _d.y / far, _d.z / far, _v.x, _v.y, _v.z, 0))) { least = off; best = _w.copy(_d); }
    }
    return best;
}
function pointGun(dt) {
    const k = share(0.16, dt);
    if (byMouse) { offset += (0 - offset) * k; return; }
    const d = prey(), up = d ? -Math.atan2(d.y, Math.hypot(d.x, d.z)) : 0, side = d ? wrap(Math.atan2(d.x, d.z) - heli.heading) : 0;
    pitch += (clamp(up, -FLY.look, FLY.look) - pitch) * k; offset += (side - offset) * k;
}

/** One simulation step: speed, attitude and place. */
function fly(dt, input) {
    t += dt; readControls(dt, input);
    const load = 1 - (1 - FLY.loaded) * rope.heavy, v = heli.vel;
    const quick = clamp((v.x * Math.sin(heli.heading) + v.z * Math.cos(heli.heading)) / FLY.ahead, 0, 1);
    turning += (ask.turn * FLY.turn - ask.side * FLY.curve * quick - turning) * share(FLY.turnEase, dt); heli.heading = wrap(heli.heading + turning * dt);
    const s = Math.sin(heli.heading), c = Math.cos(heli.heading), k = share(FLY.ease * load, dt);
    let ahead = ask.ahead * (ask.ahead > 0 ? FLY.ahead : FLY.back) * load, up = ask.lift * FLY.lift * load; const side = ask.side * FLY.side * load;
    if (byMouse && ask.ahead) { up += -Math.sin(pitch) * ahead * 0.8; ahead *= Math.cos(pitch); } // it goes where the pilot looks
    if (heli.landed && up <= 0) { ahead = 0; up = -0.06; } // on its skids it stands, and does not slide about
    v.x += (s * ahead - c * side - v.x) * k; v.z += (c * ahead + s * side - v.z) * k; v.y += (clamp(up, -FLY.lift, FLY.lift) - v.y) * share(FLY.liftEase, dt);
    plane.position.addScaledVector(v, dt);
    pointGun(dt);
    plane.quaternion.setFromAxisAngle(UP, heli.heading);
    if (model) pose(dt, s, c, v);
}
function pose(dt, s, c, v) {
    const fwd = v.x * s + v.z * c, side = -v.x * c + v.z * s, k = share(0.1, dt);
    leanX += ((heli.landed ? 0 : FLY.lean * (fwd / FLY.ahead * 0.6 + ask.ahead * 0.4)) - leanX) * k;
    leanZ += ((heli.landed ? 0 : FLY.bank * (side / FLY.side * 0.6 + ask.side * 0.4) - turning * 4 * clamp(fwd, 0, 1)) - leanZ) * k;
    const idle = heli.landed ? 0 : 0.012;
    model.group.rotation.set(leanX + Math.sin(t * 0.05) * idle, 0, leanZ + Math.sin(t * 0.037) * idle, 'YXZ');
    // The rotor tilts first and the machine follows under it
    disc += ((heli.landed ? 0 : ask.side * 0.2) - disc) * share(0.25, dt); model.rotor.rotation.order = 'ZXY'; model.rotor.rotation.z = disc;
    spin += 0.62 * dt; model.rotor.rotation.y = spin; model.tail.rotation.x = spin * 1.7;
    model.chin.quaternion.copy(model.group.quaternion).invert().multiply(_q.setFromEuler(_e.set(pitch, offset, 0)));
}

/** The points of the machine that can touch something: the belly, and the rim of the rotor. */
const PROBES = [[0, -1, 0, BELLY], [0, 0, -9, 2], ...Array.from({ length: 8 }, (_, i) => [Math.sin(i * Math.PI / 4) * ROTOR.r, ROTOR.y, Math.cos(i * Math.PI / 4) * ROTOR.r, 1])];
/** Against the room, after the step: pushed out of what it is in, bounced, hurt by a hard knock, or stood on its skids. */
function contact(solids, dt) {
    bumped -= dt; if ((stood -= dt) <= 0) heli.landed = null;
    const p = plane.position, s = Math.sin(heli.heading), c = Math.cos(heli.heading);
    for (let round = 0; round < 3; round++) {
        let deep = 0, n = null, id = null;
        for (const [x, y, z, r] of PROBES) {
            if (solids.hit(p.x + x * c + z * s, p.y + y, p.z - x * s + z * c, r, 0, _hit) && _hit.depth > deep) { deep = _hit.depth; n = _w.set(_hit.nx, _hit.ny, _hit.nz); id = _hit.id; }
        }
        if (!n) return;
        p.addScaledVector(n, deep + 0.01);
        const into = -heli.vel.dot(n);
        if (n.y > 0.7) { heli.landed = id; stood = 9; if (into > 0) heli.vel.addScaledVector(n, into); heli.vel.x *= 0.8; heli.vel.z *= 0.8; }
        else if (into > 0) heli.vel.addScaledVector(n, into * 1.5);
        if (into > FLY.bump * (n.y > 0.7 ? 1.7 : 1) && bumped <= 0) {
            bumped = 40; _v.copy(p).addScaledVector(n, -8); sparkle(_v, [1, 0.8, 0.5], 12);
            if (damagePlayer(Math.round(into * FLY.hurt), _v)) return;
        }
    }
}

/** The rope and what hangs on it, after the machine has moved. */
function swing(dt) {
    const p = plane.position, e = rope.end, S = solidWorld()?.solids;
    rope.len += clamp(rope.out - rope.len, -1.1 * dt, 1.1 * dt);
    line ??= scene.add(ropeModel()) && scene.children.at(-1);
    const shown = !!rope.tool && !state._playerDown && (rope.len >= 5 || rope.out > 0); line.visible = shown; spot(shown && rope.len > 10); if (rope.tool) rope.tool.visible = shown;
    // No more line out than there is room for under the belly: the rest would lie about somewhere to the side
    _d.set(p.x, p.y - 6, p.z); const l = Math.min(rope.len, S ? Math.max(1, _d.y - S.floorAt(p.x, p.z, _d.y) - TOOL_R) : Infinity);
    if (shown && rope.len >= 4 && l < 4) { e.copy(_d).y -= l; rope.vel.copy(heli.vel); snagged = 0; slipping = false; hang(); return; }
    if (rope.len < 4 || !shown) { e.copy(p).y -= 7 + rope.len; rope.vel.copy(heli.vel); if (shown) hang(); return; }
    // It loses its swing against the machine, not against the room: in steady flight it hangs straight down
    const keep = Math.pow(1 - ROPE.calm, dt);
    rope.vel.sub(heli.vel).multiplyScalar(keep).add(heli.vel); rope.vel.y -= ROPE.pull * dt;
    _v.copy(e); e.addScaledVector(rope.vel, dt);
    const touch = !!S?.hit(e.x, e.y, e.z, TOOL_R, 0, _hit); if (touch && !slipping) e.addScaledVector(_w.set(_hit.nx, _hit.ny, _hit.nz), _hit.depth);
    _w.subVectors(e, _d); const far = _w.length(), aside = Math.atan2(Math.hypot(_w.x, _w.z), -_w.y);
    rope.slack = far < l * 0.97;
    if (far > l) e.copy(_d).addScaledVector(_w, l / far);
    // Caught on a shelf or a roof and dragged along: after a moment it slips off, through the thing, back under the belly
    snagged = touch && aside > ROPE.snag ? snagged + dt : 0; if (snagged > ROPE.wait) slipping = true; else if (aside < ROPE.free) slipping = false;
    rope.vel.subVectors(e, _v).divideScalar(Math.max(0.01, dt)); if (rope.vel.length() > 2.2) rope.vel.setLength(2.2);
    hang();
}
/** A thin ring on whatever is right under the load: from behind and above nobody can tell how far down that is. */
function spot(shown) {
    mark ??= scene.add(new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.6, depthWrite: false }))) && scene.children.at(-1);
    mark.visible = shown; if (!shown) return;
    const e = rope.end, low = solidWorld()?.solids.floorAt(e.x, e.z, e.y + 6) ?? e.y; mark.userData.noHit = true; mark.position.set(e.x, low + 1.2, e.z); mark.scale.setScalar(5 + 9 * clamp((e.y - low) / 160, 0, 1));
}
function hang() {
    _d.set(plane.position.x, plane.position.y - 6, plane.position.z); _w.subVectors(rope.end, _d); const far = Math.max(0.5, _w.length());
    line.position.copy(_d); line.scale.set(1, far, 1); line.quaternion.setFromUnitVectors(UP, _w.divideScalar(-far)); line.quaternion.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), 0));
    rope.tool.position.copy(rope.end); rope.tool.quaternion.copy(line.quaternion).multiply(_q.setFromAxisAngle(UP, heli.heading));
}

/** Behind and above by the heading, not by the gun; from higher up, looking down at it, while something hangs on the rope. */
const eye = new THREE.Vector3(), look = new THREE.Vector3(); let down = 0;
const CHASE = Object.freeze({ close: 0.75, normal: 1, far: 1.4 });
function follow(dt, camera) {
    down += ((rope.tool && rope.len > 8 ? 1 : 0) - down) * share(0.03, dt);
    const s = Math.sin(heli.heading), c = Math.cos(heli.heading), k = CHASE[settings.cameraView] ?? 1, back = (44 + 14 * down) * k, up = (15 + 31 * down) * k, p = plane.position, tip = byMouse ? pitch : pitch * 0.35;
    eye.set(p.x - s * back, p.y + up + Math.sin(tip) * back * 0.7, p.z - c * back);
    const ahead = 40 - 22 * down; look.set(p.x + s * ahead, p.y + 2 - 24 * down - Math.sin(tip) * 46, p.z + c * ahead);
    camera.position.lerp(eye, share(0.12, dt)); camera.lookAt(look);
}

function place(position, heading) {
    plane.position.copy(position); plane.quaternion.setFromAxisAngle(UP, heading); heli.heading = heading;
    heli.vel.set(0, 0, 0); heli.landed = null; pitch = offset = turning = leanX = leanZ = 0; byMouse = false;
    rope.len = Math.min(rope.len, 4); rope.end.copy(plane.position).y -= 10; rope.vel.set(0, 0, 0); snagged = 0; slipping = false;
}

/** Dust, or whatever lies there, blown outward by the rotor when it is low over something: a few puffs a second. */
function blow(dt, color = [0.85, 0.85, 0.9]) {
    const p = plane.position, S = solidWorld()?.solids; if (!S || state._playerDown || Math.random() > 0.3 * dt) return;
    const low = S.floorAt(p.x, p.z, p.y), high = p.y - low; if (high > 60) return;
    const a = Math.random() * Math.PI * 2; emit(PUFF, p.x + Math.cos(a) * 10, low + 2, p.z + Math.sin(a) * 10, { vx: Math.cos(a) * 46, vy: 5, vz: Math.sin(a) * 46, drag: 1.6, life: 0.9, s0: 2, s1: 9, color, a: 0.35 * (1 - high / 60) });
}

/** Where the gun shoots from and to. */
function aim(origin, direction) {
    direction.set(0, 0, 1).applyEuler(_e.set(pitch, heli.heading + offset, 0));
    origin.set(0, -3.2, 5.4).applyAxisAngle(UP, heli.heading).add(plane.position);
}
/** What the bomb key does with the rope is the room's business; the machine carries no flares and no napalm. */
function use(action) {
    if (action === 'fire') return heli.trigger?.() ?? false;
    if (action === 'bomb') heli.release?.();
    return action !== 'fire' && action !== 'missile';
}

const drops = () => (heli.pours ? 'Tip the bucket: all of it at once' : 'Let go of what hangs on the rope');

export default {
    id: 'heli', name: 'Rescue helicopter', sticks: 'hover', velocity: heli.vel,
    points: [[0, -1, 1, 6], [0, 4, -11, 2.6], [0, ROTOR.y, 0, 4], ...[-1, 1].map(s => [s * 7, ROTOR.y, 0, 2])],
    mesh() { model ??= heliModel(); return model.group; },
    place, fly, use, aim, camera: follow, contact(solids, dt) { contact(solids, dt); swing(dt); blow(dt); },
    muzzle(out) { aim(out, _d); out.addScaledVector(_d, 4); },
    get rev() { return heli.landed ? 0.15 : 0.45 + 0.3 * ask.lift + 0.25 * Math.min(1, heli.vel.length() / FLY.ahead); },
    leave() { setTool(null); heli.pours = false; heli.release = heli.carrying = heli.trigger = heli.marks = null; }, sightAt: 220,
    ammo: { gun: { max: 90, reload: 1.4 * TARGET_FPS }, missile: { max: 4, reload: 7 * TARGET_FPS } },
    names: { gun: 'GUN', missile: 'ROCKET' },
    get keys() {
        return [['throttleUp yawLeft throttleDown yawRight', 'Forward, back, turn'], ['pitchUp pitchDown', 'Climb / sink. It hovers by itself'], ['rollLeft rollRight', 'Tilt the rotor: sideways, or a curve'], ['Mouse', 'Turn and aim'],
            ...(heli.release ? [['bomb', drops()]] : []), ['fire', heli.trigger ? 'Hold: water' : 'Gun: it aims by itself, or by mouse'], ['missile', 'Rocket: finds its target by itself']];
    },
    get touchHint() { return ['Left stick: forward, back and turn', 'Right stick: climb, sink and bank', ...(heli.release ? [heli.pours ? 'DROP tips the bucket: all of it at once' : 'It hovers by itself. DROP lets go of the load'] : ['It hovers by itself']), ...(heli.trigger ? ['GUN: hold it down, water'] : [])]; },
    padSticks: ['Forward, back, sideways', 'Turn, climb and sink'],
    deckSticks: ['Forward, back, turn', 'Sideways, climb and sink'],
    labels: { shoot: 'GUN', missile: 'ROCKET', bomb: 'DROP' },
    sound: { wave: 'sawtooth', hz: [46, 64], cut: [240, 620], beat: [15, 21], depth: 0.9, gain: [0.05, 0.085] },
    debris: [0xc8242c, 0xf8f6f0, 0x28539c, 0xf0bf48, 0xc8242c, 0xbcc5cc],
};
