/**
 * What the weapons do on screen, built from the particles (particles.js), the ground marks (groundMarks.js) and a few
 * falling shells. Visual only: nothing here deals damage or decides a hit.
 *
 *   muzzleBlast(at, along, speed)   the cannon fires: flash, a tongue of gas, a spent case
 *   roundStrikes(p)                 a round goes into the ground (dust) or the sea (a thin spout)
 *   motorLights(p, along)           a missile's motor catches
 *   smokeTrail(o, p, look)          the unbroken smoke behind anything that flies; `o` remembers where it was
 *   bombBlast(p)                    what a bomb adds to an explosion: earth thrown up, smoking scraps, a rising cap, a black star
 *   napalmRelease(p, v) · gelTrail(p) · gelLands(p, sea) · napalmBurns(p, r) · fireball(p)
 *   flareSalvo(follow)              eight pairs of flares from a plane, thrown out into wings; `follow()` → { position, quaternion, speed } or null
 *   updateOrdnance(dt)              per simulated step · clearOrdnance() on a world swap
 */
import { waterLevel } from '../config.js';
import { fxRandom, fxRange, offSeed } from '../core/offSeed.js';
import { scene } from '../core/scene.js';
import { heightAt } from '../world/terrain.js';
import { clearMarks, mark, updateMarks } from './groundMarks.js';
import { shellMesh } from './ordnance.js';
import { emit, FIRE, GLOW, many, PUFF, RING, SPARK } from './particles.js';

const FLASH = [1, 0.9, 0.65], HOT = [1, 0.75, 0.35], EMBER = [1, 0.55, 0.16], GAS = [0.62, 0.6, 0.57], CASE = [0.72, 0.55, 0.22], DUST = [0.55, 0.48, 0.36], EARTH = [0.27, 0.22, 0.16],
    SPRAY = [0.88, 0.95, 0.98], EXHAUST = [0.9, 0.9, 0.92], BLACK = [0.1, 0.09, 0.085], WHITE = [1, 1, 1], MAGNESIUM = [1, 0.93, 0.78];
const _n = new THREE.Vector3();
/** The ground's slope at (x, z), into _n. */
function slope(x, z, r = 4) { return _n.set(heightAt(x - r, z) - heightAt(x + r, z), 2 * r, heightAt(x, z - r) - heightAt(x, z + r)).normalize(); }

// --- Cannon ---------------------------------------------------------------------------------------------------------------
export function muzzleBlast({ x, y, z }, d, speed) {
    const vx = d.x * speed * 60, vy = d.y * speed * 60, vz = d.z * speed * 60; // it stays with the plane while it lasts
    emit(GLOW, x, y, z, { vx, vy, vz, life: 0.06, s0: 1.1, s1: 1.9, color: HOT, glow: 1 });
    emit(SPARK, x, y, z, { vx: vx + d.x * 46, vy: vy + d.y * 46, vz: vz + d.z * 46, life: 0.055, s0: 0.42, s1: 0.2, color: FLASH, glow: 1 });
    emit(PUFF, x, y, z, { vx: vx * 0.8, vy: vy * 0.8, vz: vz * 0.8, drag: 3, life: 0.4, s0: 0.2, s1: 0.9, color: GAS, a: 0.22 });
    emit(SPARK, x, y - 0.5, z - d.z, { vx: vx * 0.75 + fxRange(-3, 3), vy: vy - fxRange(4, 8), vz: vz * 0.75 + fxRange(-3, 3), g: 30, life: 0.8, s0: 0.06, s1: 0.06, color: CASE, a: 0.9 });
}
/** Whether p is under the ground or the sea, with the strike shown when `shot` has just gone in (shot.under keeps it). */
export function goesUnder(shot) {
    const p = shot.position, ground = heightAt(p.x, p.z), sea = ground < waterLevel, under = p.y <= Math.max(ground, waterLevel);
    if (under && shot.under === false) strike(p.x, Math.max(ground, waterLevel), p.z, sea);
    shot.under = under;
}
function strike(x, y, z, sea) {
    if (sea) {
        for (let i = many(4); i > 0; i--) emit(PUFF, x, y, z, { vx: fxRange(-1.2, 1.2), vy: fxRange(9, 19), vz: fxRange(-1.2, 1.2), g: 24, life: fxRange(0.6, 1), s0: 0.3, s1: 1.1, color: SPRAY, a: 0.75 });
        emit(RING, x, y + 0.2, z, { life: 0.8, s0: 0.5, s1: 3.4, color: SPRAY, a: 0.5 });
        return;
    }
    emit(GLOW, x, y + 0.4, z, { life: 0.08, s0: 1.2, s1: 2, color: HOT, glow: 1 });
    for (let i = many(3); i > 0; i--) emit(PUFF, x, y + 0.3, z, { vx: fxRange(-3, 3), vy: fxRange(4, 11), vz: fxRange(-3, 3), drag: 2, g: 5, life: fxRange(0.6, 1.2), s0: 0.4, s1: 2.1, color: DUST, a: 0.55 });
    for (let i = many(2); i > 0; i--) emit(SPARK, x, y + 0.4, z, { vx: fxRange(-14, 14), vy: fxRange(6, 18), vz: fxRange(-14, 14), g: 26, life: fxRange(0.2, 0.45), s0: 0.13, s1: 0.04, color: HOT, glow: 1 });
}

// --- Missiles --------------------------------------------------------------------------------------------------------------
export function motorLights({ x, y, z }, d) {
    emit(GLOW, x, y, z, { life: 0.22, s0: 2.6, s1: 5.5, color: HOT, glow: 1 });
    for (let i = many(6); i > 0; i--) { const v = fxRange(8, 30); emit(PUFF, x, y, z, { vx: -d.x * v + fxRange(-4, 4), vy: -d.y * v + fxRange(-4, 4), vz: -d.z * v + fxRange(-4, 4), drag: 2.5, life: fxRange(0.7, 1.4), s0: 0.6, s1: 2.8, color: EXHAUST, a: 0.5 }); }
}
/** Smoke is born see-through and thickens over its first eighth (particles.js): behind something fast it is born this much earlier, or a gap would show. */
const AHEAD = 0.13;
/** Smoke from where `o` was last time to `p`, a puff every `gap` units: no beads at any speed or frame rate. */
export function smokeTrail(o, { x, y, z }, { gap = 2.4, size = 1, life = 1.9, a = 0.6 } = {}) {
    const last = o.smoke ??= new THREE.Vector3(x, y, z), dx = x - last.x, dy = y - last.y, dz = z - last.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d > 80) { last.set(x, y, z); return; } // it was put somewhere else
    if (d < gap) return;
    const n = Math.floor(d / gap);
    for (let i = 1; i <= n; i++) {
        const k = (i * gap) / d;
        emit(PUFF, last.x + dx * k, last.y + dy * k, last.z + dz * k, { vx: fxRange(-0.5, 0.5), vy: fxRange(0, 0.8), vz: fxRange(-0.5, 0.5), life, s0: 0.8 * size, s1: 2.9 * size * fxRange(0.8, 1.2), color: EXHAUST, a }, -AHEAD * life);
    }
    last.x += (dx * n * gap) / d; last.y += (dy * n * gap) / d; last.z += (dz * n * gap) / d;
    emit(GLOW, x, y, z, { life: 0.07, s0: 1.7 * size, s1: 1.1 * size, color: EMBER, a: 0.8, glow: 1 });
}

// --- Bombs -----------------------------------------------------------------------------------------------------------------
/** Something thrown from (x, y, z) that smokes on its way: the path is known at once, so every puff is born where it will be. */
function thrown(x, y, z, vx, vy, vz, { drag, g, life, puffs, size, color, a, ember = 0 }) {
    if (ember) emit(SPARK, x, y, z, { vx, vy, vz, drag, g, life, s0: ember, s1: ember * 0.4, color: HOT, glow: 1 });
    for (let i = 1, n = many(puffs); i <= n; i++) {
        const t = (life * i) / n, r = drag > 0 ? (1 - Math.exp(-drag * t)) / drag : t, k = 1 - i / (n + 1);
        emit(PUFF, x + vx * r, y + vy * r - 0.5 * g * t * t, z + vz * r, { vy: 0.7, life: fxRange(0.9, 1.5), s0: size * (0.35 + 0.65 * k), s1: size * (1.2 + 1.8 * k), color, a: a * (0.4 + 0.6 * k) }, t - AHEAD);
    }
}
/** Around an explosion (effects.js createExplosion), and emitted before it: the fireball is drawn over the earth it throws. */
export function bombBlast({ x, y, z }) {
    const ground = heightAt(x, z), sea = ground < waterLevel, floor = Math.max(ground, waterLevel);
    if (y - floor > 9) return; // it burst on something high up: no earth to throw
    const color = sea ? SPRAY : EARTH;
    for (let i = many(11); i > 0; i--) { // jets of earth, or of water, fanned out round the blast
        const turn = fxRandom() * 6.283, out = fxRange(12, 40), up = fxRange(32, 68);
        for (let k = 0; k < 5; k++) { const f = 1 - k * 0.17; emit(PUFF, x, floor + 0.5, z, { vx: Math.cos(turn) * out * f, vy: up * f, vz: Math.sin(turn) * out * f, drag: 0.7, g: 30, life: fxRange(1.3, 2.1), s0: 1 + k * 0.6, s1: 3 + k * 1.4, color, a: 0.85 }); }
    }
    emit(RING, x, floor + 0.8, z, { life: 0.32, s0: 3, s1: 46, color: WHITE, a: 0.35, glow: 0.7 }); // the shock runs ahead
    if (sea) return;
    for (let i = many(7); i > 0; i--) { // scraps trailing smoke
        const turn = fxRandom() * 6.283, out = fxRange(14, 34);
        thrown(x, floor + 1, z, Math.cos(turn) * out, fxRange(22, 42), Math.sin(turn) * out, { drag: 0.35, g: 28, life: fxRange(1.3, 2.1), puffs: 9, size: 0.9, color: BLACK, a: 0.5, ember: 0.4 });
    }
    for (let i = many(8); i > 0; i--) { // the cap that climbs out of the fire
        const turn = fxRandom() * 6.283, r = fxRandom() * 3;
        emit(PUFF, x + Math.cos(turn) * r, floor + 4 + fxRandom() * 8, z + Math.sin(turn) * r, { vx: Math.cos(turn) * 3, vy: fxRange(9, 15), vz: Math.sin(turn) * 3, drag: 0.5, life: fxRange(2.6, 4.2), s0: 3, s1: fxRange(8, 12), color: i % 3 ? BLACK : EARTH, a: 0.5 }, 0.45 + fxRandom() * 0.4);
    }
    mark(x, ground, z, 13, { stay: 50, normal: slope(x, z) });
}

// --- Napalm ----------------------------------------------------------------------------------------------------------------
const shells = []; // { mesh, v, spin, life }
/** The tank splits under the plane: two halves tumble away and the gel takes fire. v: the plane's velocity per frame. */
export function napalmRelease({ x, y, z }, v) {
    offSeed(() => {
        const heading = Math.atan2(v.x, v.z);
        for (const s of [-1, 1]) {
            const mesh = shellMesh();
            mesh.position.set(x, y - 0.6, z); mesh.rotation.set(0, heading, s > 0 ? 0 : Math.PI);
            scene.add(mesh);
            shells.push({ mesh, v: new THREE.Vector3(v.x * 0.8 + Math.cos(heading) * s * 0.07, v.y - 0.02, v.z * 0.8 - Math.sin(heading) * s * 0.07), spin: s * fxRange(0.09, 0.15), life: 300 });
        }
    });
    emit(GLOW, x, y - 1, z, { vx: v.x * 60, vy: v.y * 60, vz: v.z * 60, life: 0.3, s0: 2, s1: 6, color: EMBER, glow: 1 });
    for (let i = many(8); i > 0; i--) emit(FIRE, x, y - 1, z, { vx: v.x * fxRange(35, 75) + fxRange(-4, 4), vy: fxRange(-3, 3), vz: v.z * fxRange(35, 75) + fxRange(-4, 4), drag: 0.8, life: fxRange(0.4, 0.8), s0: 0.8, s1: 2.6, a: 0.85 });
}
/** Behind a falling gob of gel. */
export const gelTrail = ({ x, y, z }) => emit(FIRE, x, y, z, { vy: 1.5, life: fxRange(0.3, 0.55), s0: 0.85, s1: 0.3, a: 0.8 });
let lastFires = []; // where marks were laid in the last half second, so that fifty gobs do not draw fifty layers
let clock = 0;
/** A gob bursts on the surface at `y`: `v` is its velocity per frame, the fire rolls on along it. */
export function gelLands(x, y, z, v, sea = false) {
    emit(GLOW, x, y + 1.5, z, { life: 0.35, s0: 3, s1: 8, color: EMBER, a: 0.6, glow: 1 });
    for (let i = many(3); i > 0; i--) emit(FIRE, x + fxRange(-3, 3), y + 1, z + fxRange(-3, 3), { vx: v.x * fxRange(12, 34), vy: fxRange(5, 14), vz: v.z * fxRange(12, 34), drag: 1.4, life: fxRange(0.7, 1.25), s0: 2, s1: fxRange(4.5, 7), a: 0.92 });
    emit(SPARK, x, y + 1, z, { vx: v.x * 30 + fxRange(-10, 10), vy: fxRange(12, 26), vz: v.z * 30 + fxRange(-10, 10), g: 24, life: fxRange(0.6, 1.2), s0: 0.28, s1: 0.06, color: HOT, glow: 1 });
    lastFires = lastFires.filter(f => clock - f.t < 45);
    if (lastFires.some(f => (f.x - x) ** 2 + (f.z - z) ** 2 < 49 && Math.abs(f.y - y) < 4)) return;
    lastFires.push({ x, y, z, t: clock });
    mark(x, y, z, 11, { burn: 2.6, stay: sea ? 0 : 35, normal: sea || Math.abs(heightAt(x, z) - y) > 0.5 ? null : slope(x, z) });
}
/** Burning ground, called every few frames: tongues of flame within `r` and the black smoke they feed. */
export function napalmBurns({ x, y, z }, r) {
    const turn = fxRandom() * 6.283, d = Math.sqrt(fxRandom()) * r, px = x + Math.cos(turn) * d, pz = z + Math.sin(turn) * d;
    emit(FIRE, px, y + 0.8, pz, { vx: fxRange(-1, 1), vy: fxRange(6, 13), vz: fxRange(-1, 1), life: fxRange(0.55, 1.05), s0: fxRange(1.8, 3.4), s1: 1.4, a: 0.92 });
    if (fxRandom() < 0.4) emit(PUFF, px, y + 5, pz, { vx: fxRange(0.5, 2.5), vy: fxRange(7, 12), vz: fxRange(-1, 1), drag: 0.35, life: fxRange(1.8, 3.2), s0: 1.6, s1: fxRange(6, 9.5), color: BLACK, a: 0.42 }, 0.25);
}
/** One big gulp of burning fuel, for a drop that is a single explosion (aces, other pilots). */
export function fireball({ x, y, z }) {
    const floor = Math.max(heightAt(x, z), waterLevel);
    for (let i = many(16); i > 0; i--) { const turn = fxRandom() * 6.283, v = fxRange(6, 24); emit(FIRE, x, floor + 1.5, z, { vx: Math.cos(turn) * v, vy: fxRange(4, 16), vz: Math.sin(turn) * v, drag: 1.3, life: fxRange(0.8, 1.6), s0: 2.4, s1: fxRange(5, 8), a: 0.92 }); }
    for (let i = many(8); i > 0; i--) emit(PUFF, x + fxRange(-7, 7), floor + 5, z + fxRange(-7, 7), { vy: fxRange(8, 14), drag: 0.35, life: fxRange(2, 3.4), s0: 2.2, s1: fxRange(7, 11), color: BLACK, a: 0.45 }, fxRandom() * 0.8);
    if (y - floor < 9) mark(x, floor, z, 15, { burn: 3, stay: heightAt(x, z) < waterLevel ? 0 : 35, normal: slope(x, z) });
}

// --- Flares ----------------------------------------------------------------------------------------------------------------
const SALVO = Object.freeze({ pairs: 8, every: 4, drag: 1.0, g: 11, life: 2.6 }); // pairs, frames between them, 1/s, units/s², s
const salvos = []; // { follow, left, wait, onPop }
const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();
/** `onPop`: called as each pair leaves (the player's own: light and sound). */
export function flareSalvo(follow, onPop = null) { salvos.push({ follow, left: SALVO.pairs, wait: 0, onPop }); }
function popPair(s, at) {
    const k = 1 - s.left / SALVO.pairs, carry = (at.speed ?? 0) * 60, p = at.position; // k: 0 for the first pair, up to 1
    _f.set(0, 0, 1).applyQuaternion(at.quaternion); _r.set(1, 0, 0).applyQuaternion(at.quaternion); _u.set(0, 1, 0).applyQuaternion(at.quaternion);
    // The first pairs fly widest and highest, the last ones low and close: together they draw a pair of wings
    const out = 34 - 20 * k + fxRange(-1.5, 1.5), up = 13 - 17 * k + fxRange(-1.5, 1.5);
    for (const side of [-1, 1]) {
        const x = p.x + _r.x * side * 1.2 - _f.x * 2.5, y = p.y + _r.y * side * 1.2 - _f.y * 2.5 - 0.3, z = p.z + _r.z * side * 1.2 - _f.z * 2.5;
        flare(x, y, z, _f.x * (carry - 7) + _r.x * side * out + _u.x * up, _f.y * (carry - 7) + _r.y * side * out + _u.y * up, _f.z * (carry - 7) + _r.z * side * out + _u.z * up);
    }
}
function flare(x, y, z, vx, vy, vz) {
    const { drag, g } = SALVO, life = SALVO.life * fxRange(0.85, 1.1), path = { vx, vy, vz, drag, g };
    for (let i = 1, n = many(16); i <= n; i++) { // smoke, thick near the start and drawn thin
        const t = life * 0.85 * (i / n) ** 1.25, r = (1 - Math.exp(-drag * t)) / drag, k = i / n;
        emit(PUFF, x + vx * r, y + vy * r - 0.5 * g * t * t, z + vz * r, { vy: 0.5, life: fxRange(1.2, 2), s0: 0.8, s1: 2.5 - 0.9 * k, color: WHITE, a: 0.36 - 0.14 * k }, t - AHEAD * 1.5);
        if (i % 5 === 2) emit(SPARK, x + vx * r, y + vy * r - 0.5 * g * t * t, z + vz * r, { vx: fxRange(-5, 5), vy: fxRange(-3, 5), vz: fxRange(-5, 5), g: 12, life: 0.5, s0: 0.14, s1: 0.03, color: MAGNESIUM, glow: 1 }, t);
    }
    // The burning head last: it is drawn over its own smoke
    emit(GLOW, x, y, z, { ...path, life, s0: 1.5, s1: 1, color: WHITE, glow: 1 });
    emit(GLOW, x, y, z, { ...path, life, s0: 3.3, s1: 2.1, color: MAGNESIUM, a: 0.7, glow: 1 });
    emit(GLOW, x, y, z, { life: 0.12, s0: 1.4, s1: 3, color: HOT, glow: 1 }); // the charge that throws it
}

export function updateOrdnance(dt) {
    clock += dt;
    updateMarks(dt);
    for (let i = salvos.length - 1; i >= 0; i--) {
        const s = salvos[i];
        for (s.wait -= dt; s.wait <= 0 && s.left > 0; s.wait += SALVO.every) {
            const at = s.follow();
            if (!at) { s.left = 0; break; } // the plane is gone
            popPair(s, at); s.onPop?.(); s.left--;
        }
        if (s.left <= 0) salvos.splice(i, 1);
    }
    for (let i = shells.length - 1; i >= 0; i--) {
        const s = shells[i], p = s.mesh.position;
        s.v.y -= 0.008 * dt; p.addScaledVector(s.v, dt); s.mesh.rotateX(s.spin * dt); s.mesh.rotateZ(s.spin * 0.6 * dt);
        if ((s.life -= dt) <= 0 || p.y < Math.max(heightAt(p.x, p.z), waterLevel)) { scene.remove(s.mesh); shells.splice(i, 1); }
    }
}
export function clearOrdnance() {
    for (const s of shells.splice(0)) scene.remove(s.mesh);
    salvos.length = lastFires.length = 0;
    clearMarks();
}
/** For tests. */
export const ordnanceStats = () => ({ shells: shells.length, salvos: salvos.length });
