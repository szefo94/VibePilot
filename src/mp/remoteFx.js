/**
 * Other players' shots, drawn on this screen — visuals only (hits are decided by the shooter, see index.js).
 *
 *   gun      tracers from the nose of every remote plane whose snapshot says it is firing (STATE.f)
 *   missile  the pair from FIRE: drop, then accelerate and home on the target player (or fly straight)
 *   flare    the salvo of effects/ordnanceFx.js, following the plane
 *   bomb     falls under gravity and explodes at the water line
 *   napalm   a spray of burning orbs that bursts into fire at the water line
 *
 * Timing and speeds follow the real weapons (config.js), so it looks like what the shooter sees.
 */
import { MISSILE_ACCEL, MISSILE_DROP_PHASE, MISSILE_FINAL_SPEED, MISSILE_INITIAL_SPEED, bulletSpeed, gravity, missileLife, shootCooldownTime, waterLevel } from '../config.js';
import { scene } from '../core/scene.js';
import { _up3 } from '../core/scratch.js';
import { createExplosion } from '../effects/effects.js';
import { flareSalvo, gelTrail, motorLights, smokeTrail } from '../effects/ordnanceFx.js';
import { STREAK, streaks } from '../effects/shots.js';
import { fxRandom } from '../core/offSeed.js';
import { plane } from '../player/plane.js';
import { createBombMesh, createMissileMesh } from '../combat/resources.js';
import { net } from '../net/net.js';
import { peerPosition, remoteView, remoteViews } from './remotePlanes.js';
import { botViews } from './bots.js';

const TRACER_LIFE = 90;                                   // frames
const fx = [];        // { mesh, vel, life, kind, … }
const tracers = streaks([], STREAK.cannon, TRACER_LIFE), gel = streaks([], STREAK.gel); // { position, velocity, life }, drawn by effects/shots.js
const _v = new THREE.Vector3(), _fwd = new THREE.Vector3(), _to = new THREE.Vector3();

function add(mesh, props) { scene.add(mesh); fx.push({ mesh, ...props }); }
function remove(i) {
    const f = fx[i];
    scene.remove(f.mesh); // everything in it is shared
    fx.splice(i, 1);
}

// --- Gun: follows the firing flag in the snapshots ---
const gunTimers = new WeakMap(); // view → frames until its next tracer
function gunfire(dt) {
    for (const v of [...remoteViews(), ...botViews()]) { // players and the host's aces
        if (!v.firing) { gunTimers.delete(v); continue; }
        let t = (gunTimers.get(v) ?? 0) - dt;
        for (let n = 0; t <= 0 && n < 3; n++, t += shootCooldownTime) {
            _fwd.set(0, 0, 1).applyQuaternion(v.group.quaternion);
            tracers.push({ position: v.group.position.clone().addScaledVector(_fwd, 3), velocity: _fwd.clone().multiplyScalar(bulletSpeed + v.speed), life: TRACER_LIFE });
        }
        gunTimers.set(v, t);
    }
}

// --- Discrete shots from FIRE ---
export function onRemoteFire(m) {
    if (m.w === 'missile') {
        for (const p of [m.p, m.p2]) {
            if (!p) continue;
            const mesh = createMissileMesh();
            mesh.position.fromArray(p);
            const vel = new THREE.Vector3().fromArray(m.d ?? [0, 0, 1]).multiplyScalar(MISSILE_INITIAL_SPEED);
            vel.y -= 0.18;
            add(mesh, { kind: 'missile', vel, speed: MISSILE_INITIAL_SPEED, drop: MISSILE_DROP_PHASE, life: missileLife, target: m.tg ?? null });
        }
    } else if (m.w === 'flare') {
        const v = remoteView(m.from); // the pairs leave the plane as it flies on; without one, from where it fired
        const at = v ? { position: v.group.position, quaternion: v.group.quaternion, get speed() { return v.speed; } } : { position: new THREE.Vector3().fromArray(m.p), quaternion: new THREE.Quaternion(), speed: 0 };
        flareSalvo(() => (v && !v.shown ? null : at));
    } else if (m.w === 'bomb') {
        const mesh = createBombMesh();
        mesh.position.fromArray(m.p);
        add(mesh, { kind: 'bomb', vel: new THREE.Vector3().fromArray(m.v ?? [0, 0, 0]), life: 1200 });
    } else if (m.w === 'napalm') {
        const v = new THREE.Vector3().fromArray(m.v ?? [0, 0, 0.4]), speed = v.length(), d = v.normalize().toArray(); // v = heading × speed
        for (let i = 0; i < 14; i++) {
            const bias = 0.75 + Math.random() * 0.5;
            const vel = new THREE.Vector3(d[0] * bias + (Math.random() - 0.5) * 0.18, 0.04 + Math.random() * 0.14, d[2] * bias + (Math.random() - 0.5) * 0.18)
                .normalize().multiplyScalar(speed * (0.5 + Math.random() * 1.1));
            gel.push({ position: new THREE.Vector3().fromArray(m.p), velocity: vel, life: 1200, fire: i < 4, trail: 5 }); // a few gobs make the big fire bursts
        }
    }
}

/** Per rendered frame; dt in 60 fps frames. */
export function updateRemoteFx(dt) {
    gunfire(dt);
    for (let i = fx.length - 1; i >= 0; i--) {
        const f = fx[i], p = f.mesh.position;
        f.life -= dt;
        if (f.kind === 'missile') {
            if (f.drop > 0) { f.drop -= dt; f.vel.y -= 0.045 * dt; }
            else {
                const flame = f.mesh.userData.flame;
                if (!flame.visible) { flame.visible = true; motorLights(p, _v.copy(f.vel).normalize()); }
                flame.scale.set(1, 2.6 + 1.2 * fxRandom(), 1);
                f.speed = Math.min(MISSILE_FINAL_SPEED, f.speed + MISSILE_ACCEL * dt);
                const target = f.target === null ? null : f.target === net.id ? plane.position : peerPosition(f.target);
                if (target) f.vel.lerp(_to.subVectors(target, p).normalize().multiplyScalar(f.speed), Math.min(1, 0.09 * dt));
                else f.vel.lerp(_v.copy(f.vel).normalize().multiplyScalar(f.speed), Math.min(1, 0.08 * dt));
                if (target && p.distanceToSquared(target) < 36) { createExplosion(p, 0.8); remove(i); continue; }
            }
            p.addScaledVector(f.vel, dt);
            f.mesh.quaternion.setFromUnitVectors(_up3, _v.copy(f.vel).normalize());
            if (f.drop <= 0) smokeTrail(f, _to.copy(p).addScaledVector(_v, -3.2));
            if (f.life <= 0 || p.y < waterLevel) { createExplosion(p, 0.8); remove(i); continue; }
        } else { // bomb: falls until the water line
            f.vel.y -= gravity * dt;
            p.addScaledVector(f.vel, dt);
            f.mesh.quaternion.setFromUnitVectors(_fwd.set(0, 0, 1), _v.copy(f.vel).normalize());
            if (p.y <= waterLevel) { createExplosion(p, 1.5, 'bomb'); remove(i); continue; }
        }
        if (f.life <= 0) remove(i);
    }
    for (let i = tracers.length - 1; i >= 0; i--) { const t = tracers[i]; t.position.addScaledVector(t.velocity, dt); if ((t.life -= dt) <= 0) tracers.splice(i, 1); }
    for (let i = gel.length - 1; i >= 0; i--) {
        const g = gel[i];
        g.velocity.y -= gravity * dt; g.position.addScaledVector(g.velocity, dt);
        if ((g.trail -= dt) <= 0) { g.trail = 7; gelTrail(g.position); }
        if (g.position.y <= waterLevel) { if (g.fire) createExplosion(g.position, 0.8, 'napalm'); gel.splice(i, 1); }
        else if ((g.life -= dt) <= 0) gel.splice(i, 1);
    }
}

/** Remove everything (connection lost). */
export function clearRemoteFx() { for (let i = fx.length - 1; i >= 0; i--) remove(i); tracers.length = gel.length = 0; }
