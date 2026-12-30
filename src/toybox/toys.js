/**
 * The hostile toys of a Toybox mission: tin soldiers, wind-up trucks, wasps and pixel invaders — and what the bosses share with them.
 *
 *   spawnTargets(o)      put a fight's targets ({ kind, at | path … }: places.js) into the air units → them
 *   makeUnit(o)          one air unit that brings its own behaviour (`think`, called by ai.js): the core shoots it, locks on
 *                        to it and rams it as any other
 *   sees(from, range)    is the player in reach of a shot from there, with nothing solid between?
 *   shoot(from, at, o)   a shot of the enemy pool with a speed, damage and spread of its own
 *                        `toy`: thrown as a 'ball' (of colour `tint`), a 'clod' of earth or a wasp's 'barb' instead of a tracer
 *   ownShot(kind, o)     one more kind of `toy`, for a room in a file of its own
 *   pitchTo(from, at)    how far something along +z has to tip about x to point from there to there
 *   stinger(wasp)        how a wasp stings: she draws back, whips her tail under her at the plane, and a barb leaves the sting
 *   aimPoint(from, speed, lead)   where the player will be when a shot of that speed gets there
 *   along(path, s, out)  the point `s` units along a closed path → the heading there
 *   coin()               the shape of what is collected where the map has `coins` instead of marbles
 *
 * HP counts in points where one gun bullet does BULLET: a missile (80) or a bomb (40) keeps its own damage. The models are in
 * models.js; nothing three.js is built when this module loads.
 */
import { scene } from '../core/scene.js';
import { spawnEnemyBullet } from '../combat/enemyBullets.js';
import { GLOW, PUFF, emit } from '../effects/particles.js';
import { airUnits, enemyBullets } from '../entities/registry.js';
import { plane } from '../player/plane.js';
import { velocity } from '../player/vehicle.js';
import { state } from '../state.js';
import { createUnitLabel } from '../ui/labels.js';
import { solidWorld } from '../world/solidWorld.js';
import { losFrom } from '../sim/planeContact.js';
import { SOLDIER, TRUCK, barb, clod, invaderModel, juggleBall, soldierModel, truckModel, wasp } from './models.js';

export const BULLET = 10;
/** On while a boss lies staggered (hardmode.js): nothing here fires. */
export const hush = { on: false };
const UP = new THREE.Vector3(0, 1, 0);
const _to = new THREE.Vector3(), _dir = new THREE.Vector3(), _from = new THREE.Vector3(), _aim = new THREE.Vector3();

export function makeUnit({ group, name, hp, color, xp = 60, think, resist = null, boss = false, radius = 24, level = '', labelY = 0, part = false }) {
    const au = {
        id: THREE.MathUtils.generateUUID(), type: boss ? 'boss' : 'toy', isBoss: boss, isPart: part, group, hp, maxHp: hp, xpValue: xp, isHostile: true, collisionRadius: radius,
        label: createUnitLabel(name, level, hp, hp), baseId: null, userData: { baseId: null }, blip: { color, shape: boss ? 'ace' : 'triangle', label: boss ? name : undefined },
        think, resist: (amount, weapon) => { const n = weapon === 'bullet' ? amount * BULLET : amount; return resist ? resist(n, weapon) : n; },
    };
    if (labelY) { au.label.sprite.position.set(0, labelY, 0); group.add(au.label.sprite); } // else never shown: a boss has the bar on top
    scene.add(group);
    airUnits.push(au);
    return au;
}

export function aimPoint(from, speed, lead = 0.7) {
    const t = from.distanceTo(plane.position) / speed;
    return velocity(_aim).multiplyScalar(t * lead).add(plane.position);
}
/** Can the player be shot from `from`? Not while waiting to respawn, nor through furniture. */
export function sees(from, range = 420) {
    if (state._playerDown || from.distanceToSquared(plane.position) > range * range) return false;
    const sw = solidWorld(), q = plane.position;
    _dir.subVectors(q, from).normalize();
    return !sw || losFrom(sw.solids, from.x, from.y, from.z, _dir.x, _dir.y, _dir.z, q.x, q.y, q.z, 0);
}
const TOYS = { ball: { r: 4.4, make: juggleBall }, clod: { r: 4.8, make: clod }, barb: { r: 4.6, make: barb, straight: true } };
/** A room's own kind of thrown shot: { r: its size, make(tint): its mesh, of radius 1 with its nose at +y, straight: it does not tumble }. */
export const ownShot = (kind, o) => { TOYS[kind] = o; };
/** Dress a pooled shot as something thrown, or as the plain tracer again. */
function dress(b, kind, tint) {
    const key = kind && `${kind}${tint}`, worn = b.userData.toys ??= {};
    b.thrown = !!kind; // (for who draws the tracers: not this one)
    if (kind && !worn[key]) {
        const m = worn[key] = TOYS[kind].make(tint);
        m.scale.setScalar(TOYS[kind].r); m.castShadow = false; m.material.emissive.set(0x4a4a4a); // (seen against dark walls too)
        if (!TOYS[kind].straight) m.onBeforeRender = () => { const s = performance.now() / 1000; m.rotation.set(s * 7, tint, s * 4); };
        b.add(m);
    }
    for (const c of b.children) c.visible = kind ? c === worn[key] : !Object.values(worn).includes(c);
}
/** One shot from `from` towards `at`, turned by up to `spread` radians and by `turn` about the vertical. */
export function shoot(from, at, { speed = 0.8, damage = 8, spread = 0.03, turn = 0, rise = 0, toy = null, tint = 0 } = {}) {
    if (hush.on) return;
    _dir.subVectors(at, from).normalize();
    _dir.x += (Math.random() - 0.5) * 2 * spread; _dir.y += (Math.random() - 0.5) * 2 * spread + rise; _dir.z += (Math.random() - 0.5) * 2 * spread;
    if (turn) _dir.applyAxisAngle(UP, turn);
    _dir.normalize();
    spawnEnemyBullet(from, _to.copy(from).addScaledVector(_dir, 200));
    const b = enemyBullets[enemyBullets.length - 1];
    b.velocity.copy(_dir).multiplyScalar(speed); b.quaternion.setFromUnitVectors(UP, _dir);
    b.userData.damage = damage;
    dress(b, toy, tint);
}

/** Fire and a puff of smoke at a toy gun's muzzle. */
function flash({ x, y, z }) {
    emit(GLOW, x, y, z, { life: 0.12, s0: 5, s1: 9, color: [1, 0.75, 0.35], glow: 1 });
    emit(PUFF, x, y, z, { vy: 6, life: 0.7, s0: 2.5, s1: 8, a: 0.45 });
}

export function along(path, s, out) {
    let total = 0;
    const n = path.length, lens = path.lengths ??= path.map((a, i) => { const b = path[(i + 1) % n]; return Math.hypot(b[0] - a[0], b[2] - a[2]); });
    for (const l of lens) total += l;
    s = ((s % total) + total) % total;
    for (let i = 0; i < n; i++) {
        if (s > lens[i]) { s -= lens[i]; continue; }
        const a = path[i], b = path[(i + 1) % n], k = s / lens[i];
        out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
        return Math.atan2(b[0] - a[0], b[2] - a[2]);
    }
    return 0;
}
/** Turn `group` towards `heading` by at most `rate` radians. */
export function turnTo(group, heading, rate) {
    const d = Math.atan2(Math.sin(heading - group.rotation.y), Math.cos(heading - group.rotation.y));
    group.rotation.y += Math.max(-rate, Math.min(rate, d));
}
export const pitchTo = (from, at) => -Math.atan2(at.y - from.y, Math.hypot(at.x - from.x, at.z - from.z));
export const headingToPlayer = g => Math.atan2(plane.position.x - g.position.x, plane.position.z - g.position.z);

// --- Tin soldier: stands where it was put with his rifle lowered; brings it to his cheek when he sees the player, follows him along the barrel, and shoots now and then ---
function soldier([x, y, z, ry = 0], i) {
    const group = new THREE.Group();
    const { body, head, arms } = soldierModel(), LOW = 0.75;
    group.add(body); group.position.set(x, y, z); group.rotation.y = ry;
    let wait = 90 + i * 25, t = i, look = 0, seen = false, up = 0, tip = 0, kick = 0;
    return makeUnit({ group, name: 'Tin soldier', hp: 60, color: '#ff5a4a', labelY: 76, think(au, dt) {
        t += dt; group.position.y = y + Math.abs(Math.sin(t * 0.06)) * 1.6 * (1 - up); // a wind-up hop, but not while he aims
        _from.set(0, SOLDIER.shoulder + 7, 0).add(group.position);
        if ((look -= dt) <= 0) { look = 12; seen = sees(_from, 400); }
        const at = aimPoint(_from, 0.85), way = Math.atan2(at.x - _from.x, at.z - _from.z), off = Math.abs(Math.sin((way - group.rotation.y) / 2)), pitch = pitchTo(_from, at);
        turnTo(group, seen ? way : headingToPlayer(group), (seen ? 0.06 : 0.03) * dt);
        up = Math.max(0, Math.min(1, up + (seen ? 0.035 : -0.02) * dt)); kick = Math.max(0, kick - 0.07 * dt);
        tip += (Math.max(-1.35, Math.min(0.6, pitch)) - tip) * Math.min(1, 0.14 * dt);
        const k = up * up * (3 - 2 * up);
        arms.rotation.x = LOW + (tip - LOW) * k - kick * 0.14; arms.position.z = -3 * kick;
        head.rotation.x = Math.max(-0.75, tip * k);
        if ((wait -= dt) > 0) return;
        if (!seen || up < 1 || off > 0.1 || Math.abs(pitch - tip) > 0.2) { wait = 6; return; } // not before he has him in his sights
        group.updateWorldMatrix(true, true);
        _from.set(...SOLDIER.muzzle).applyMatrix4(arms.matrixWorld);
        shoot(_from, aimPoint(_from, 0.85), { speed: 0.85, damage: 8, spread: 0.05 }); flash(_from);
        kick = 1; wait = 130 + Math.random() * 50;
    } });
}

// --- Wind-up truck: drives round in a convoy with a pea-shooter on its bed ---
/** `plated`: behind steel, which bullets only scratch. */
function truck(path, i, plated) {
    const group = new THREE.Group();
    const { body, gun, axles } = truckModel(i, plated);
    group.add(body);
    let s = -i * 105, wait = 120 + i * 40;
    group.rotation.y = along(path, s, group.position);
    return makeUnit({ group, name: plated ? 'Armoured truck' : 'Wind-up truck', hp: plated ? 160 : 100, color: plated ? '#9fb4c4' : '#ff8a3a', labelY: 66, resist: plated ? (amount, weapon) => (weapon === 'bullet' ? amount * 0.4 : amount) : null, think(au, dt) {
        s += 0.34 * dt;
        turnTo(group, along(path, s, group.position), 0.05 * dt);
        for (const a of axles) a.rotation.x = s / TRUCK.wheel;
        _from.set(0, TRUCK.gun, -6).applyQuaternion(group.quaternion).add(group.position);
        const at = aimPoint(_from, 0.85);
        gun.rotation.set(Math.max(-1.3, Math.min(0.15, pitchTo(_from, at))), Math.atan2(at.x - _from.x, at.z - _from.z) - group.rotation.y, 0, 'YXZ');
        if ((wait -= dt) > 0) return;
        group.updateWorldMatrix(true, true); _from.set(...TRUCK.muzzle).applyMatrix4(gun.matrixWorld);
        if (!sees(_from, 380)) { wait = 20; return; }
        shoot(_from, aimPoint(_from, 0.85), { speed: 0.85, damage: 8, spread: 0.06 }); flash(_from);
        wait = 170 + Math.random() * 60;
    } });
}

/**
 * The stinging of a wasp (models.js wasp). `busy`; start(); step(dt, pitch) → true in the moment the sting is out and the barb should
 * go, `pitch` being how far she has to tip to face the plane. STING.lead: how many frames that is after start().
 */
export const STING = Object.freeze({ lead: 25, draw: 18, hold: 34, end: 58 });
export function stinger(wasp) {
    const REST = [0, 0, 0], DRAWN = [0.5, 0.35, -7], OUT = [-2.15, -0.6, 11]; // tail, body, along her front
    const ease = u => u * u * (3 - 2 * u), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    let t = -1;
    return {
        get busy() { return t >= 0; },
        start() { t = 0; },
        rest() { t = -1; wasp.pose(0, 0, 0); },
        step(dt, pitch = 0) {
            if (t < 0) return false;
            const was = t; t += dt;
            const { lead, draw, hold, end } = STING, out = t < draw ? 0 : t < lead ? (t - draw) / (lead - draw) : t < hold ? 1 : Math.max(0, 1 - (t - hold) / (end - hold));
            const p = t < draw ? mix(REST, DRAWN, ease(t / draw)) : t < hold ? mix(DRAWN, OUT, out * out) : mix(REST, OUT, ease(out));
            wasp.pose(p[0], p[1] + Math.max(-0.9, Math.min(0.9, pitch)) * out, p[2]);
            if (t >= end) { t = -1; wasp.pose(0, 0, 0); }
            return was < lead && t >= lead;
        },
    };
}

// --- Wasp: hovers about its place, and comes at a plane that gets near ---
export function spawnWasp([x, y, z], i, { hp = 50, name = 'Wasp' } = {}) {
    const her = wasp(), { root: group, flap } = her, sting = stinger(her), home = new THREE.Vector3(x, y, z), sw = solidWorld();
    group.position.copy(home);
    let t = i * 50, wait = 150 + i * 30, dart = 0;
    return makeUnit({ group, name, hp, color: '#ffd23a', labelY: 22, think(au, dt) {
        t += dt; flap(t);
        const near = !state._playerDown && home.distanceTo(plane.position) < 210;
        dart = Math.max(0, Math.min(1, dart + (near ? 0.006 : -0.012) * dt)); // it comes up to 90 u out of its place
        _to.set(Math.sin(t * 0.021) * 26, Math.sin(t * 0.034) * 13, Math.cos(t * 0.017) * 26).add(home);
        if (dart > 0) { _dir.subVectors(plane.position, home); _to.addScaledVector(_dir, Math.min(1, 90 / Math.max(1, _dir.length())) * dart); }
        _dir.subVectors(_to, group.position).multiplyScalar(Math.min(1, 0.03 * dt));
        if (!sw?.solids.hit(group.position.x + _dir.x, group.position.y + _dir.y, group.position.z + _dir.z, 14, 0)) group.position.add(_dir); // (it does not fly into the furniture)
        turnTo(group, headingToPlayer(group), 0.05 * dt);
        if (sting.step(dt, sting.busy ? pitchTo(group.position, plane.position) : 0)) {
            her.tip(_from); shoot(_from, aimPoint(_from, 0.95), { speed: 0.95, damage: 7, spread: 0.05, toy: 'barb' });
            wait = 150 + Math.random() * 70;
        }
        if ((wait -= dt) > STING.lead || sting.busy) return;
        if (sees(_from.set(0, -4, 26).applyQuaternion(group.quaternion).add(group.position), 330)) sting.start(); else wait = STING.lead + 20;
    } });
}

// --- Pixel invaders: out of the arcade game, in rank and file. They step from side to side together, faster the fewer are left ---
function invaders({ at, march, from }) {
    const COLORS = [0xff3d9a, 0x5dff7a, 0x2fe0ff, 0xffd23a], squad = [], drill = { x: 0, dir: 1, wait: 40, beat: 0 };
    /** The whole squad's next step: 12 units to one side, and at the end of the line about turn. */
    const step = dt => {
        if ((drill.wait -= dt) > 0) return;
        drill.wait += 12 + 30 * squad.filter(u => u.hp > 0).length / squad.length;
        if (Math.abs(drill.x + drill.dir * 12) > march) drill.dir *= -1;
        drill.x += drill.dir * 12; drill.beat ^= 1;
    };
    at.forEach(([x, y, z], i) => {
        const group = new THREE.Group(), color = COLORS[Math.floor(i / 4) * 2 + i % 2];
        const { body, legs } = invaderModel(color);
        for (const m of [body, ...legs]) { m.material.emissive.set(color).multiplyScalar(0.35); group.add(m); }
        legs[1].userData.noHit = true;
        group.position.set(...(from ?? [x, y, z])); group.rotation.y = Math.PI; if (from) group.scale.setScalar(0.1);
        let wait = 130 + i * 37, out = 0;
        squad.push(makeUnit({ group, name: 'Pixel invader', hp: 50, color: css(color), labelY: 32, think(au, dt) {
            if (squad.find(u => u.hp > 0) === au) step(dt); // one beats time for all
            if (from && (out = Math.min(1, out + dt / (70 + i * 16))) < 1) { // out of the screen, one after the other
                const k = out * out * (3 - 2 * out);
                group.scale.setScalar(0.1 + 0.9 * k); group.position.set(from[0] + (x + drill.x - from[0]) * k, from[1] + (y - from[1]) * k, from[2] + (z - from[2]) * k);
                return;
            }
            group.position.x += (x + drill.x - group.position.x) * Math.min(1, 0.35 * dt);
            legs[0].visible = !drill.beat; legs[1].visible = !!drill.beat;
            turnTo(group, headingToPlayer(group), 0.03 * dt);
            if ((wait -= dt) > 0) return;
            _from.set(0, -8, 14).applyQuaternion(group.quaternion).add(group.position);
            if (!sees(_from, 420)) { wait = 20; return; }
            shoot(_from, aimPoint(_from, 0.8), { speed: 0.8, damage: 7, spread: 0.05 });
            wait = 230 + Math.random() * 110;
        } }));
    });
    return squad;
}
const css = n => `#${n.toString(16).padStart(6, '0')}`;

export function spawnTargets(targets) {
    if (targets.kind === 'invader') return invaders(targets);
    if (targets.kind === 'soldier') return targets.at.map(soldier);
    if (targets.kind === 'truck') return Array.from({ length: targets.count }, (_, i) => truck(targets.path, i, targets.plated?.includes(i)));
    return targets.at.map((at, i) => spawnWasp(at, i));
}

/** An arcade coin with a rim and a star-shaped hole punched through its middle, standing on edge. */
export function coin() {
    const disc = r => new THREE.Shape().absarc(0, 0, r, 0, Math.PI * 2, false), hole = new THREE.Path(), face = disc(9);
    for (let i = 0; i <= 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 2 : 4.6; hole[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    face.holes.push(hole);
    return new THREE.ExtrudeGeometry(face, { depth: 2, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.7, bevelSegments: 1, curveSegments: 14 }).translate(0, 0, -1);
}
/** A slow turn and bob for what is there to be picked up. */
export const bob = (mesh, y, t) => { mesh.rotation.y = t * 1.4; mesh.position.y = y + Math.sin(t * 2.2) * 2.5; };
