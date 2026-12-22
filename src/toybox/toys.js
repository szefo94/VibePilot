/**
 * The hostile toys of a Toybox mission: tin soldiers, wind-up trucks, wasps and pixel invaders — and what the bosses share with them.
 *
 *   spawnTargets(map)    put task 2's targets into the air units → them
 *   makeUnit(o)          one air unit that brings its own behaviour (`think`, called by ai.js): the core shoots it, locks on
 *                        to it and rams it as any other
 *   sees(from, range)    is the player in reach of a shot from there, with nothing solid between?
 *   shoot(from, at, o)   a shot of the enemy pool with a speed, damage and spread of its own
 *   aimPoint(from, speed, lead)   where the player will be when a shot of that speed gets there
 *   along(path, s, out)  the point `s` units along a closed path → the heading there
 *   wasp(colors)         the wasp model, for the queen too
 *   coin()               the shape of what is collected where the map has `coins` instead of marbles
 *
 * HP counts in points where one gun bullet does BULLET: a missile (80) or a bomb (40) keeps its own damage. Models are
 * baked once per kind and shared; nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, part, profile } from '../core/meshkit.js';
import { markShared } from '../core/utils.js';
import { scene } from '../core/scene.js';
import { spawnEnemyBullet } from '../combat/enemyBullets.js';
import { airUnits, enemyBullets } from '../entities/registry.js';
import { plane } from '../player/plane.js';
import { state } from '../state.js';
import { createUnitLabel } from '../ui/labels.js';
import { solidWorld } from '../world/solidWorld.js';
import { losFrom } from '../sim/planeContact.js';

export const BULLET = 10;
const UP = new THREE.Vector3(0, 1, 0);
const _to = new THREE.Vector3(), _dir = new THREE.Vector3(), _from = new THREE.Vector3(), _aim = new THREE.Vector3();

const models = new Map();
/** A shared baked model: built on first use, never disposed with a unit. */
export function model(key, build) {
    if (!models.has(key)) models.set(key, markShared(bake(build())));
    const mesh = new THREE.Mesh(models.get(key), kitMaterial({ roughness: 0.45, metalness: 0.15 }));
    mesh.castShadow = true;
    return mesh;
}
export const p = (geo, color, x = 0, y = 0, z = 0, t = {}) => part(geo, color, { x, y, z, ...t });
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, n = 12) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));

export function makeUnit({ group, name, hp, color, xp = 60, think, resist = null, boss = false, radius = 24, level = '', labelY = 0 }) {
    const au = {
        id: THREE.MathUtils.generateUUID(), type: boss ? 'boss' : 'toy', isBoss: boss, group, hp, maxHp: hp, xpValue: xp, isHostile: true, collisionRadius: radius,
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
    return _aim.set(0, 0, 1).applyQuaternion(plane.quaternion).multiplyScalar(state.speed * t * lead).add(plane.position);
}
/** Can the player be shot from `from`? Not while waiting to respawn, nor through furniture. */
export function sees(from, range = 420) {
    if (state._playerDown || from.distanceToSquared(plane.position) > range * range) return false;
    const sw = solidWorld(), q = plane.position;
    _dir.subVectors(q, from).normalize();
    return !sw || losFrom(sw.solids, from.x, from.y, from.z, _dir.x, _dir.y, _dir.z, q.x, q.y, q.z, 0);
}
/** One shot from `from` towards `at`, turned by up to `spread` radians and by `turn` about the vertical. */
export function shoot(from, at, { speed = 0.8, damage = 8, spread = 0.03, turn = 0, rise = 0 } = {}) {
    _dir.subVectors(at, from).normalize();
    _dir.x += (Math.random() - 0.5) * 2 * spread; _dir.y += (Math.random() - 0.5) * 2 * spread + rise; _dir.z += (Math.random() - 0.5) * 2 * spread;
    if (turn) _dir.applyAxisAngle(UP, turn);
    _dir.normalize();
    spawnEnemyBullet(from, _to.copy(from).addScaledVector(_dir, 200));
    const b = enemyBullets[enemyBullets.length - 1];
    b.velocity.copy(_dir).multiplyScalar(speed); b.quaternion.setFromUnitVectors(UP, _dir);
    b.userData.damage = damage;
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
export const headingToPlayer = g => Math.atan2(plane.position.x - g.position.x, plane.position.z - g.position.z);

// --- Tin soldier: stands where it was put, turns to the player and shoots now and then ---
const soldierParts = () => {
    const RED = 0xd8352f, NAVY = 0x263a63, SKIN = 0xf0c39a, GOLD = 0xf0b92e, out = [p(cyl(15, 17, 4, 16), 0x3f8d4b, 0, 2)];
    for (const s of [-1, 1]) out.push(p(box(6, 18, 7), NAVY, s * 4.2, 13), p(box(6.5, 5, 10), 0x1b1b1f, s * 4.2, 6, 1.5), p(box(4.5, 15, 5), RED, s * 11, 29, 1, { rz: s * 0.12 }), p(ball(2.6, 8), SKIN, s * 12, 20, 2), p(box(6, 2, 7), GOLD, s * 9, 37));
    out.push(p(cyl(7.5, 9, 18, 12), RED, 0, 30), p(box(3, 18, 1.5), 0xffffff, 0, 30, 8.4, { rz: 0.6 }), p(cyl(9.2, 9.2, 2.4, 12), GOLD, 0, 22), p(ball(6.4), SKIN, 0, 44), p(cyl(7, 6.6, 15, 14), 0x1b1b1f, 0, 55), p(cyl(6.8, 6.8, 2, 14), GOLD, 0, 48.6), p(ball(2, 6), RED, 0, 63, 3));
    out.push(p(cyl(1.1, 1.1, 34, 6), 0x5b4a42, 12, 27, 9, { rx: Math.PI / 2 - 0.15 }), p(cyl(0.7, 0.7, 12, 6), 0xc9d2d8, 12, 30, 30, { rx: Math.PI / 2 - 0.15 }));
    return out;
};
function soldier([x, y, z, ry = 0], i) {
    const group = new THREE.Group();
    group.add(model('soldier', soldierParts)); group.position.set(x, y, z); group.rotation.y = ry;
    let wait = 90 + i * 25, t = i;
    return makeUnit({ group, name: 'Tin soldier', hp: 60, color: '#ff5a4a', labelY: 76, think(au, dt) {
        t += dt; group.position.y = y + Math.abs(Math.sin(t * 0.06)) * 1.6; // a wind-up hop
        turnTo(group, headingToPlayer(group), 0.03 * dt);
        if ((wait -= dt) > 0) return;
        _from.set(12, 32, 38).applyQuaternion(group.quaternion).add(group.position);
        if (!sees(_from, 380)) { wait = 20; return; }
        shoot(_from, aimPoint(_from, 0.85), { speed: 0.85, damage: 8, spread: 0.05 });
        wait = 130 + Math.random() * 50;
    } });
}

// --- Wind-up truck: drives round in a convoy with a pea-shooter on its bed ---
const truckParts = i => {
    const C = [0xd8413a, 0x3b78c9, 0xf0b92e, 0x4ea45a, 0xe07a30][i % 5], out = [p(box(24, 6, 54), 0x3a3f45, 0, 11), p(box(23, 19, 17), C, 0, 23, 17), p(box(20, 9, 1.5), 0xbfe3f2, 0, 27, 26), p(box(23, 9, 9), C, 0, 17, 29), p(box(24, 14, 30), 0xd8c08a, 0, 21, -9), p(cyl(12, 12, 30, 14), 0xf1ead9, 0, 28, -9, { rx: Math.PI / 2 })];
    for (const s of [-1, 1]) { for (const z of [-17, 19]) out.push(p(cyl(8, 8, 6, 14), 0x1f2124, s * 12, 8, z, { rz: Math.PI / 2 }), p(cyl(3.6, 3.6, 7, 8), 0xf0b92e, s * 12, 8, z, { rz: Math.PI / 2 })); out.push(p(ball(2.4, 8), 0xfff2b8, s * 8, 17, 34)); }
    out.push(p(cyl(1.6, 1.6, 12, 6), 0xc9d2d8, 0, 24, -29, { rx: Math.PI / 2 }), p(box(20, 9, 2.5), 0xf0b92e, 0, 24, -36), p(cyl(3, 4, 7, 8), 0x3a3f45, 0, 44, -6), p(cyl(1.8, 1.8, 18, 8), 0x3a3f45, 0, 47, 3, { rx: Math.PI / 2 - 0.3 }));
    return out;
};
function truck(path, i) {
    const group = new THREE.Group();
    group.add(model(`truck${i % 5}`, () => truckParts(i)));
    let s = -i * 105, wait = 120 + i * 40;
    group.rotation.y = along(path, s, group.position);
    return makeUnit({ group, name: 'Wind-up truck', hp: 100, color: '#ff8a3a', labelY: 66, think(au, dt) {
        s += 0.34 * dt;
        turnTo(group, along(path, s, group.position), 0.05 * dt);
        if ((wait -= dt) > 0) return;
        _from.set(0, 52, 8).applyQuaternion(group.quaternion).add(group.position);
        if (!sees(_from, 380)) { wait = 20; return; }
        shoot(_from, aimPoint(_from, 0.85), { speed: 0.85, damage: 8, spread: 0.06 });
        wait = 170 + Math.random() * 60;
    } });
}

// --- Wasp: hovers about its place, and comes at a plane that gets near ---
export function wasp({ body = 0xf2b61d, stripe = 0x241c14 } = {}) {
    const root = new THREE.Group();
    root.add(model(`wasp${body}`, () => {
        const out = [p(ball(8), body, 0, 0, 6, { sz: 1.15 }), p(ball(6.4), stripe, 0, 1, 17), p(cyl(1.4, 0.2, 9, 6), stripe, 0, -5, -31, { rx: -Math.PI / 2 - 0.25 })];
        [[8.4, -4], [9, -10], [8.2, -16], [6.4, -21], [4, -26]].forEach(([r, z], i) => out.push(p(cyl(r, r * 0.94, 6.4, 12), i % 2 ? stripe : body, 0, -i * 0.8, z, { rx: Math.PI / 2 })));
        for (const s of [-1, 1]) { out.push(p(ball(2.9, 8), 0xb3261e, s * 4.4, 2.6, 20), p(cyl(0.5, 0.5, 11, 4), stripe, s * 3, 8, 23, { rx: 0.7, rz: -s * 0.4 })); for (const z of [2, 7, 11]) out.push(p(cyl(0.6, 0.6, 13, 4), stripe, s * 8, -9, z, { rz: s * 0.6 })); }
        return out;
    }));
    const wings = [-1, 1].map(s => {
        const w = new THREE.Mesh(models.get('wing') ?? models.set('wing', markShared(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2).scale(14, 1, 6).translate(14, 0, 0))).get('wing'),
            new THREE.MeshStandardMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, roughness: 0.2, depthWrite: false }));
        w.position.set(s * 3, 8, 6); w.scale.x = s; w.userData.noHit = true;
        root.add(w); return w;
    });
    return { root, flap: t => wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.25 + 0.75 * Math.sin(t * 1.9)); }) };
}
export function spawnWasp([x, y, z], i, { hp = 50, name = 'Wasp' } = {}) {
    const { root: group, flap } = wasp(), home = new THREE.Vector3(x, y, z), sw = solidWorld();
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
        if ((wait -= dt) > 0) return;
        _from.set(0, -4, 26).applyQuaternion(group.quaternion).add(group.position);
        if (!sees(_from, 330)) { wait = 20; return; }
        shoot(_from, aimPoint(_from, 0.95), { speed: 0.95, damage: 7, spread: 0.05 });
        wait = 150 + Math.random() * 70;
    } });
}

// --- Pixel invaders: out of the arcade game, in rank and file. They step from side to side together, faster the fewer are left ---
const SPRITE = ['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#'], LEGS = [['#.#.....#.#', '...##.##...'], ['..#.....#..', '.##.....##.']];
/** A sprite as blocks, one for each run of pixels in a row. */
function voxels(rows, color, cell = 4.4, top = 4) {
    const out = [];
    rows.forEach((row, j) => { for (const m of row.matchAll(/#+/g)) out.push(p(box(m[0].length * cell, cell, 10), color, (m.index + m[0].length / 2 - row.length / 2) * cell, (top - j - 0.5) * cell)); });
    return out;
}
function invaders({ at, march }) {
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
        const body = model(`invader${color}`, () => voxels(SPRITE, color)), legs = LEGS.map((rows, k) => model(`invaderLegs${k}${color}`, () => voxels(rows, color, 4.4, -2)));
        for (const m of [body, ...legs]) { m.material.emissive.set(color).multiplyScalar(0.35); group.add(m); }
        legs[1].userData.noHit = true;
        group.position.set(x, y, z); group.rotation.y = Math.PI;
        let wait = 130 + i * 37;
        squad.push(makeUnit({ group, name: 'Pixel invader', hp: 50, color: css(color), labelY: 32, think(au, dt) {
            if (squad.find(u => u.hp > 0) === au) step(dt); // one beats time for all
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

export function spawnTargets({ targets }) {
    if (targets.kind === 'invader') return invaders(targets);
    if (targets.kind === 'soldier') return targets.at.map(soldier);
    if (targets.kind === 'truck') return Array.from({ length: targets.count }, (_, i) => truck(targets.path, i));
    return targets.at.map((at, i) => spawnWasp(at, i));
}

// --- The hidden toys: a paper boat, a spinning top, a rubber duck ---
export function lostToy(i) {
    const mesh = model(`lost${i}`, () => [
        () => [p(ball(8), 0xffd23a, 0, 0, 0, { sz: 1.25, sy: 0.85 }), p(ball(5.4), 0xffd23a, 0, 8, 6), p(cyl(0.6, 2.4, 5, 8), 0xf0702e, 0, 7.5, 12.6, { rx: Math.PI / 2 }), p(ball(1, 6), 0x1b1b1f, 2.6, 9.6, 10.6), p(ball(1, 6), 0x1b1b1f, -2.6, 9.6, 10.6), p(ball(3, 8), 0xffc21a, 0, 3, -10, { rx: 0.6, sz: 1.4 })],
        () => [p(cyl(12, 2, 9, 18), 0xd8413a), p(cyl(12.3, 12.3, 3, 18), 0xf0b92e, 0, 5), p(cyl(6, 12, 4, 18), 0x3b78c9, 0, 8), p(cyl(1.2, 1.2, 11, 8), 0xf1ead9, 0, 14), p(ball(2.4, 8), 0xd8413a, 0, 20), p(cyl(2, 0.3, 5, 8), 0xc9d2d8, 0, -7)],
        () => [p(profile([[-15, 4], [15, 4], [9, -6], [-9, -6]], 11), 0xf7f5ee), p(profile([[-8, 0], [8, 0], [0, 14]], 2), 0xeef4f8, 0, 4), p(profile([[0, 0], [8, 3], [0, 6]], 1), 0xd8413a, 0, 17)],
    ][i % 3]());
    mesh.scale.setScalar(1.15);
    mesh.material.emissive.set(0x554422);
    return mesh;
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
