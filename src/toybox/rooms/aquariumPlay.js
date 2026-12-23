/**
 * What happens in the aquarium, apart from the order it happens in (aquarium.js) and its boss (aquariumBoss.js): the water that
 * clears, the filter, the castle's gate, the fish, the lamp, and the cat on the other side of the glass.
 *
 *   createTank(scene)      → tank
 *     tank.step(s)         `s` seconds of the mission
 *     tank.clear(k)        the water is that clear from now on: 0 green soup … 1
 *     tank.pinch[i]        where the i-th snail sits on the hose and which way: { at, ry }
 *     tank.gulp(i, then)   a gulp of air runs along the hose from snail i to the next, or into the filter; then() when it is there
 *     tank.filter(k)       0 off, 1 on, 2 on MAX
 *     tank.gate(k)         how far the castle's gate is up, 0 … 1
 *     tank.lid             { open }: the treasure chest, whose lid the air lifts every few seconds (once the filter runs)
 *     tank.lamp(on)        the lamp over the water; tank.lit
 *     tank.knight          Sir Swordtail: { at, free(), charge(at, then) }: he saws there for a while
 *     tank.shoals[i]       fish: { at, state: 'caught' | 'free' | 'tickle' }; tickle(at): all who are free go for that point; 0: no longer
 *     tank.idle            Mr Pleco on his pane before his fight: { group, spit(), leave() }
 *     tank.cat(k)          the cat bats at the glass, k seconds; tank.after: what goes on when all is over, (s) => …
 *   (a fish that gets before the camera shrinks away: it must not hide the view)
 *   seat(group, x, y, a)   Mr Pleco flat on the front glass, his head turned by a from upright
 *   spitWeed(group, n)     n balls of weed out of his mouth at the player
 *   spawnPuffers(n)        puffer fish: they swell, and one can see it coming; then their spines fly. Shot while they are fat they whizz off
 */
import { playBeamHum, playCat, playNote, playRebirth, playWaterJet, _playKeyClick, _playToyGun } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { camera } from '../../core/scene.js';
import { GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { airUnits } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { SONAR, lid, sonar } from '../../player/vehicles/sub.js';
import { HARD } from '../../sim/solids.js';
import { canvasTexture, stream } from '../../world/roomKit.js';
import { solidWorld } from '../../world/solidWorld.js';
import { movables } from '../movables.js';
import { aimPoint, makeUnit, ownShot, sees, shoot } from '../toys.js';
import { CATS } from './aquariumHome.js';
import { hoseCurve } from './aquariumLook.js';
import { AQUA } from './aquariumMap.js';
import * as M from './aquariumModels.js';
import { cat } from './christmasModels.js';
import { TAU, V, burst, clamp01, ease, near, rnd } from './spaceKit.js';
import { WATER, bubbles, dive, dress } from './waterKit.js';

const F = groundLevel, AIR = [0.82, 0.97, 1], LEAF = [0.45, 0.72, 0.25], WARM = [1, 0.8, 0.45];
const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _r = new THREE.Quaternion(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export const leave = u => { u.hp = 0; const i = airUnits.indexOf(u); if (i >= 0) airUnits.splice(i, 1); u.group.removeFromParent(); };

// --- Mr Pleco's ways, which he has before his fight too ---
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
export function seat(group, x, y, a, off = 34) {
    _z.set(Math.sin(a), Math.cos(a), 0); _y.set(0, 0, 1); _x.crossVectors(_y, _z); group.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); group.position.set(x, F + y, -AQUA.z + off);
}
export function spitWeed(group, n = 3, { speed = 0.72, damage = 7, fan = 0.17 } = {}) {
    _p.set(0, 18, 122).applyMatrix4(group.matrixWorld); const at = aimPoint(_p, speed, 0.5); for (let i = 0; i < n; i++) shoot(_p, at, { toy: 'algae', speed, damage, spread: 0.03, turn: (i - (n - 1) / 2) * fan }); burst(_p, 10, { color: LEAF, v: 50, s1: 12 }); _playToyGun('cork');
}
/** His gills glow green before he spits: k 0 … 1. */
export const gills = (group, k) => { for (const g of M.PLECO.gills) { _p.set(...g).applyMatrix4(group.matrixWorld); emit(GLOW, _p.x, _p.y, _p.z, { life: 0.06, s0: 16 + 40 * k, s1: 30 + 50 * k, color: [0.55, 1, 0.25], glow: 1, a: 0.35 + 0.5 * k }); } };

/** Fourteen fish as one: they keep about `at`, each in a place of its own that wanders. */
function flock(scene, color, n, at) {
    const model = M.fish(color), mesh = new THREE.InstancedMesh(model.geometry, model.material, n), one = Array.from({ length: n }, (_, i) => ({ p: V(at).add(_v.set(rnd(-20, 20), rnd(-20, 20), rnd(-20, 20))), v: new THREE.Vector3(0.1, 0, 0.1), a: i * 2.4, k: rnd(0.5, 1), size: rnd(1, 1.4) }));
    dress(mesh); mesh.frustumCulled = false; scene.add(mesh); let t = rnd(0, 9);
    return { mesh, step(s, to, r, pace) { t += s; const dt = s * TARGET_FPS; one.forEach((o, i) => {
        const a = o.a + t * (0.5 + 0.9 * pace) * (i % 2 ? 1 : 0.8), k = r * o.k; _q.set(to.x + Math.sin(a) * k, to.y + Math.sin(t * 1.1 + o.a * 3) * k * 0.8, to.z + Math.cos(a) * k); _v.subVectors(_q, o.p); const d = _v.length(); _v.multiplyScalar(Math.min(0.5 + pace * 1.9, d * 0.06) / Math.max(1, d)); o.v.lerp(_v, 1 - Math.pow(0.93, dt)); o.p.addScaledVector(o.v, dt); o.p.y = Math.max(F + 12, Math.min(F + AQUA.water - 12, o.p.y));
        if (o.v.lengthSq() > 1e-4) { _v.copy(o.v).setY(o.v.y * 0.6).normalize(); _m.lookAt(_v, _s.set(0, 0, 0), UP); _r.setFromRotationMatrix(_m); } else _r.identity();
        mesh.setMatrixAt(i, _m.compose(o.p, _r.multiply(_rq.setFromAxisAngle(UP, Math.sin(t * 13 * o.k + o.a) * 0.22)), _s.setScalar(o.size * clamp01((o.p.distanceTo(camera.position) - 26) / 30)))); }); mesh.instanceMatrix.needsUpdate = true; } };
}
const _rq = new THREE.Quaternion();

export function createTank(scene) {
    lid(F + AQUA.water); ownShot('algae', { r: 5.6, make: M.algae }); ownShot('spine', { r: 4.6, make: M.spine, straight: true });
    const add = (m, at, ry = 0) => { m.position.copy(V(at)); m.rotation.y = ry; scene.add(m); return m; }, solids = movables(solidWorld()), GREEN = new THREE.Color(0x6d9440), BLUE = new THREE.Color(0x86ccd6), DUSK = new THREE.Color(0x2c4a5a), color = new THREE.Color();
    let t = 0, clear = 0, want = 0, power = 0, spin = 0, turn = 0, lamp = 1, taps = 0;

    // The panes. Fog stops at the glass, so that the room beyond stays a room: each pane covers it by as much water as lies before it
    const panes = [[2 * AQUA.x, [0, 0, -AQUA.z], 0], [2 * AQUA.z, [AQUA.x, 0, 0], -Math.PI / 2], [2 * AQUA.z, [-AQUA.x, 0, 0], Math.PI / 2]].map(([w, at, ry]) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 770), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uFog: { value: scene.fog.color }, uD: { value: 0 }, uTop: { value: F + AQUA.water + 8 } },
            vertexShader: 'varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
            fragmentShader: 'uniform vec3 uFog; uniform float uD, uTop; varying vec3 w; void main() { float d = distance(w, cameraPosition) * uD, gloss = 0.05 * smoothstep(0.55, 1.0, sin((w.x + w.z) * 0.006 + w.y * 0.004)); float a = w.y < uTop ? 1.0 - 0.94 * exp(-d * d) : 0.05; gl_FragColor = vec4(mix(uFog, vec3(1.0), gloss), min(1.0, a + gloss)); }' }));
        m.position.set(at[0], F + 382, at[2]); m.rotation.y = ry; m.renderOrder = -1; scene.add(m); return m;
    });
    const film = canvasTexture(1024, 512, (ctx, w, h) => { const r = stream(71); for (let i = 0; i < 520; i++) { const x = r(0, w), y = h - r(0, 1) ** 1.6 * h, q = r(14, 60), g = ctx.createRadialGradient(x, y, 0, x, y, q), a = r(0.1, 0.4); g.addColorStop(0, `rgba(${r(70, 110)},${r(120, 160)},40,${a})`); g.addColorStop(1, 'rgba(90,140,40,0)'); ctx.fillStyle = g; ctx.fillRect(x - q, y - q, 2 * q, 2 * q); } });
    const slime = panes.map((o, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(i ? 2 * AQUA.z : 2 * AQUA.x, AQUA.water), new THREE.MeshBasicMaterial({ map: film, transparent: true, depthWrite: false })); m.position.copy(o.position).setY(F + AQUA.water / 2); m.position.x *= 0.998; m.position.z *= 0.998; m.rotation.y = o.rotation.y; scene.add(m); return m; });

    // Air: the hose, a gulp in it, the filter with its wheel, the cage it sucks at
    const hose = hoseCurve(), fine = hose.getSpacedPoints(400), uOf = i => { const q = V(AQUA.hose[i]); let best = 0; fine.forEach((o, k) => { if (o.distanceToSquared(q) < fine[best].distanceToSquared(q)) best = k; }); return best / 400; }, stops = AQUA.snails.map(uOf), length = hose.getLength(), gulps = [];
    const pinch = stops.map(u => { const d = hose.getTangentAt(u); return { at: hose.getPointAt(u), ry: Math.atan2(d.x, d.z) }; });
    const { x: fx, z: fz, r: fr, y: fy, h: fh } = AQUA.filter, tin = new THREE.Mesh(new THREE.CylinderGeometry(fr - 2, fr - 2, fh - 40, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xcdeee4, transparent: true, opacity: 0.26, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false })); tin.position.set(fx, F + fy + (fh - 40) / 2, fz); scene.add(tin);
    const fan = add(dress(M.wheel()), [fx, fy + 70, fz]), cage = add(dress(M.cage()), AQUA.intake), mouth = V(AQUA.mouth), into = V(AQUA.intake); cage.lookAt(mouth); fan.scale.setScalar(2.2);
    const wool = add(dress(M.algae()), [fx, fy + 24, fz]); wool.scale.set(54, 22, 54);

    // The castle's gate and Sir Swordtail, the chest's lid, the ring on its cord, the lamp
    const bars = add(dress(M.portcullis()), AQUA.gate), hood = add(dress(M.chestLid()), [AQUA.chest[0], 44, AQUA.chest[1] - 33]), ring = add(dress(M.ringPull()), AQUA.cord); let lift = 0, up = 0; ring.userData.noHit = true;
    const door = solids.add({ k: 'box', id: 'gate', min: [AQUA.gate[0] - 5, F, AQUA.gate[2] - 42], max: [AQUA.gate[0] + 5, F + 108, AQUA.gate[2] + 42], m: HARD });
    const tube = new THREE.Mesh(new THREE.BoxGeometry(AQUA.lamp.half * 2 - 60, 5, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); tube.position.set(0, F + AQUA.lamp.y + 3, AQUA.lamp.z); scene.add(tube);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 40, 6), new THREE.MeshStandardMaterial({ color: 0xf4f0e4 })); rope.position.set(0, F + 582, AQUA.lamp.z); scene.add(rope);
    const sir = M.knight(); dress(sir.group); sir.group.position.copy(V([AQUA.gate[0] - 9, 50, AQUA.gate[2]])); scene.add(sir.group); let mood = 'locked', job = null; const sv = new THREE.Vector3();
    const knight = { at: sir.group.position, get busy() { return !!job; }, get isFree() { return mood === 'free'; }, free() { if (mood === 'free') return; mood = 'free'; sparkle(knight.at, WARM, 30); playNote(72); playNote(79, 0.7); }, charge(at, then) { job = { at, then, t: 0 }; } };
    function swim(s) {
        const dt = s * TARGET_FPS, g = sir.group; g.scale.setScalar(Math.max(0.05, clamp01((g.position.distanceTo(camera.position) - 34) / 40))); sir.tail.rotation.y = Math.sin(t * (job ? 22 : 7)) * (job ? 0.35 : 0.25); sir.fins.forEach((f, i) => { f.rotation.y = (i ? 1 : -1) * (0.5 + 0.3 * Math.sin(t * 9)); });
        if (mood !== 'free') { g.rotation.y = Math.sin(t * 0.8) > 0 ? near(g.rotation.y, 0, 0.1 * dt) : near(g.rotation.y, Math.PI, 0.1 * dt); g.position.y = F + 50 + Math.sin(t * 1.7) * 8; g.position.z = AQUA.gate[2] + Math.sin(t * 0.8 - 1.5) * 12; return; }
        if (job) { _q.copy(job.at); const d = g.position.distanceTo(_q); if (d < 60) { job.t += s; if (job.t % 0.3 < s) { _playKeyClick(); burst(_q, 6, { color: LEAF, v: 70, s1: 10 }); } _q.x += Math.sin(job.t * 13) * 38; if (job.t > 1.6) { const { then } = job; job = null; then(); return; } } _v.subVectors(_q, g.position); }
        else { _q.set(-60, -14, 42).applyQuaternion(plane.quaternion).add(plane.position); _v.subVectors(_q, g.position); }
        const d = _v.length(); _v.multiplyScalar(Math.min(job ? 4.4 : 1.7, d * 0.05) / Math.max(1, d)); sv.lerp(_v, 1 - Math.pow(0.9, dt)); g.position.addScaledVector(sv, dt); if (sv.length() > 0.12) { _v.copy(g.position).add(sv); _m.lookAt(_v, g.position, UP); _r.setFromRotationMatrix(_m); g.quaternion.slerp(_r, 1 - Math.pow(0.86, dt)); }
    }

    // The fish: three shoals in their nets, and the small blue ones who live here
    const shoals = AQUA.nets.map((at, i) => { const { group, bag } = M.net(); dress(group); add(group, at); return { i, at: V(at), group, bag, state: 'caught', fall: 0, fish: flock(scene, M.SHOALS[i], 14, at) }; }), locals = flock(scene, 0x46e0ff, 12, [-420, 330, -260]); let tickle = null;
    function fish(s) {
        for (const o of shoals) {
            if (o.state === 'caught') { o.group.rotation.y = Math.sin(t * 0.5 + o.i) * 0.3; o.bag.scale.setScalar(1 + 0.03 * Math.sin(t * 3 + o.i)); o.fish.step(s, o.at, 34, 0.25); continue; }
            if (o.fall < 1) { o.fall = Math.min(1, o.fall + s / 1.6); o.bag.scale.set(1 + o.fall * 0.5, 1 - o.fall * 0.9, 1 + o.fall * 0.5); o.bag.position.y = -(o.at.y - F - 8) * o.fall * o.fall; }
            if (tickle) o.fish.step(s, tickle, 84, 1); else { _p.set((o.i - 1) * 78, o.i === 1 ? -44 : -14, 46).applyQuaternion(plane.quaternion).add(plane.position); o.fish.step(s, _p.clone(), 26, 0.7); }
        }
        locals.step(s, _p.set(Math.sin(t * 0.11) * 480, F + 320 + 90 * Math.sin(t * 0.17), Math.cos(t * 0.13) * 270).clone(), 120, 0.35);
    }

    // Mr Pleco on his pane, busy from the first second; and the cat, who has noticed
    const him = M.pleco(); dress(him.group); scene.add(him.group); const [gx, gy] = AQUA.glass; let ground = solids.add({ k: 'box', id: 'boss.waiting', min: [gx - 58, F + gy - 118, -AQUA.z], max: [gx + 58, F + gy + 118, -AQUA.z + 62], m: HARD }), spit = 0;
    const idle = { group: him.group, spit() { spit = 0.9; }, leave() { if (ground) solids.remove(ground); ground = null; scene.remove(him.group); } };
    const tom = cat(); tom.group.scale.setScalar(4.2); tom.group.position.set(CATS[0], F, CATS[1]); tom.group.rotation.y = 0.24; tom.eyes.shut.visible = false; tom.group.traverse(o => { if (o.isMesh) { o.material.fog = false; o.castShadow = false; } }); scene.add(tom.group); let look = 0, nod = 0;
    function watch(s) {
        tom.tail.forEach((l, i) => { l.rotation.x = 0.26 - i * 0.02; l.rotation.y = Math.sin(t * (taps > 0 ? 5 : 1.6) - i * 0.5) * 0.24; }); const dx = plane.position.x - CATS[0], dz = plane.position.z - CATS[1] - 340; look = near(look, Math.max(-0.95, Math.min(0.95, Math.atan2(dx, dz) - 0.24)), 1.6 * s); nod = near(nod, Math.max(-0.5, Math.min(0.5, Math.atan2(F + 410 - plane.position.y, Math.hypot(dx, dz)))), 1.2 * s); tom.head.rotation.set(nod, look, 0); tom.eyes.shut.visible = t % 6.1 < 0.16; tom.eyes.open.visible = !tom.eyes.shut.visible;
        taps = Math.max(0, taps - s); tom.legs[1].rotation.x = near(tom.legs[1].rotation.x, taps > 0 ? -1.55 + 0.3 * Math.sin(t * 9) : 0, 6 * s);
    }

    const water = { color, density: 0 }, over = { color, density: 0.0004 };
    const tank = {
        pinch, mouth, into, shoals, knight, idle, scene, after: null,
        clear(k) { want = Math.max(want, k); }, get clarity() { return clear; },
        gulp(i, then) { gulps.push({ u: stops[i], to: stops[i + 1] ?? 1, then }); playWaterJet(0.7, 0.4); },
        filter(k) { if (k && !power) { playBeamHum(2, 0.7); playRebirth(); } if (k > power && k === 2) playWaterJet(3, 1); power = k; }, get power() { return power; },
        gate(k) { lift = Math.max(lift, k); }, get gateUp() { return up; },
        lid: { open: 0 }, lamp(on) { tank.lit = on; _playKeyClick(); if (on) playNote(84, 0.5); }, lit: true, ring,
        tickle(at) { tickle = at || null; }, cat(k) { if (taps <= 0) playCat('meow'); taps = k; },
        step(s) {
            t += s; const dt = s * TARGET_FPS; clear = near(clear, want, 0.3 * s); lamp = near(lamp, tank.lit ? 1 : 0, 2.2 * s); const L = 0.32 + 0.68 * lamp, k = ease(clear);
            color.copy(GREEN).lerp(BLUE, k).lerp(DUSK, (1 - lamp) * 0.85); water.density = (0.0031 - 0.00235 * k) * (1 + 0.5 * (1 - lamp)); dive(water, over); for (const p of panes) p.material.uniforms.uD.value = water.density; for (const m of slime) m.material.opacity = (1 - k) * 0.85;
            WATER.dark = L * (0.82 + 0.18 * k); WATER.ripples = lamp * (0.2 + 0.4 * k); tube.material.color.setScalar(0.25 + 0.75 * lamp); WATER.ping(sonar.at ?? _p, sonar.r, sonar.running ? 0.5 * (1 - sonar.r / SONAR.reach) : 0);
            // Air on its way through the hose
            for (const g of [...gulps]) { g.u += s * 330 / length; hose.getPointAt(Math.min(1, g.u), _p); emit(GLOW, _p.x, _p.y + 2, _p.z, { life: 0.09, s0: 34, s1: 54, color: AIR, glow: 1, a: 0.8 }); bubbles(_p, 1, { spread: 8, size: 2.6 }); if (g.u >= g.to) { gulps.splice(gulps.indexOf(g), 1); g.then?.(); } }
            // The filter: its wheel, the stream into the cage, what comes back clean over the top
            spin = near(spin, [0, 5, 16][power], 6 * s); turn += spin * s; fan.rotation.z = turn; cage.rotation.z = turn * 0.1 * (power === 2 ? 1 : 0); wool.position.y = F + fy + 26 + 4 * Math.sin(t * 2) * clamp01(power);
            if (power) { const n = power === 2 ? 3 : Math.random() < s * 14 ? 1 : 0; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), r = rnd(14, power === 2 ? 120 : 60), f = rnd(60, power === 2 ? 260 : 130); _v.subVectors(mouth, into).normalize(); _p.copy(into).addScaledVector(_v, f).add(_q.set(Math.sin(a) * r * 0.7, Math.cos(a) * r, Math.sin(a) * r * 0.7)); _v.subVectors(into, _p); emit(PUFF, _p.x, _p.y, _p.z, { vx: _v.x, vy: _v.y, vz: _v.z, life: 0.95, s0: power * 1.6, s1: 0.6, color: AIR, a: 0.5, glow: 0.5 }); }
                if (Math.random() < s * 16) bubbles(_p.set(fx + rnd(-40, 40), F + fy + rnd(40, 200), fz + rnd(-40, 40)), 1, { spread: 6, size: 2.4, life: 2.6 }); if (Math.random() < s * 12) bubbles(_p.set(fx - 112, F + AQUA.water - 30, fz - 40), 2, { spread: 16, size: 3, up: 20 }); }
            // Springs, and the lid that goes with them
            const breath = t % 5.4, open = power > 0 && breath < 3.1 ? 1 : 0; tank.lid.open = near(tank.lid.open, open, 2.6 * s); hood.rotation.x = -1.15 * ease(tank.lid.open); if (open && Math.random() < s * 26) bubbles(_p.set(AQUA.chest[0] + rnd(-36, 36), F + 60, AQUA.chest[1] + 18), 1, { spread: 8, size: 3.4, up: 60, life: 4 }); if (power) for (const q of AQUA.springs.slice(1)) if (Math.random() < s * 5) bubbles(_p.copy(V(q)), 1, { spread: 5, size: 2.8, up: 60, life: 5 });
            if (up !== lift) { const was = up; up = near(up, lift, 0.55 * s); if (Math.floor(was * 14) !== Math.floor(up * 14)) _playKeyClick(); bars.position.y = F + 100 * ease(up); door.min[1] = F + 100 * up; door.max[1] = F + 108 + 100 * up; }
            ring.position.y = F + AQUA.cord[1] + (tank.tug ?? 0) + Math.sin(t * 1.3) * 2; ring.rotation.y = Math.sin(t * 0.7) * 0.5;
            if (ground) { const c = him, a = 0.22 + Math.sin(t * 0.5) * 0.16; seat(c.group, gx + Math.sin(t * 0.33) * 26, gy + Math.sin(t * 0.5) * 16, a); face(c, t, s, { suck: 1 }); if (Math.random() < s * 3) bubbles(_p.set(gx, F + gy + 120, -AQUA.z + 40), 1, { size: 2 }); _p.set(...M.PLECO.lamp).applyMatrix4(c.group.matrixWorld); WATER.lamp(0, _p.addScaledVector(_v.subVectors(_p, c.group.position).normalize(), 40), 0.4, WARM); emit(GLOW, _p.x, _p.y, _p.z, { life: 0.06, s0: 40, s1: 90, color: WARM, glow: 1, a: 0.6 }); if (spit > 0) { gills(c.group, 1 - spit / 0.9); if ((spit -= s) <= 0 && sees(_p, 640)) spitWeed(c.group, 3); } }
            WATER.lamp(1, _q.set(-300, F + 90, AQUA.castle[1]), 0.2 * L, WARM);
            swim(s); fish(s); watch(s); tank.after?.(s, dt);
        },
    };
    return tank;
}

/** What his face and fins do: `suck` on the glass, `mad`, `giggle` (0 … 1 each). */
export function face(m, t, s, { suck = 0, mad = 0, giggle = 0, swim = 0 } = {}) {
    const beat = t * (giggle ? 17 : swim ? 6 : 1.7); m.tail.rotation.y = Math.sin(beat) * (0.18 + 0.3 * swim + 0.3 * giggle); m.fins.forEach((f, i) => { f.rotation.z = (i ? 1 : -1) * (0.12 + (0.14 + 0.5 * giggle) * Math.sin(beat + i * giggle * 2)); }); m.sail.rotation.z = Math.sin(t * 1.1) * 0.06;
    m.mouth.scale.setScalar(1 + (suck ? 0.09 * Math.sin(t * 5) : 0) + 0.3 * giggle + 0.18 * mad); m.lids.forEach(l => { l.rotation.x = near(l.rotation.x, giggle ? 1.2 : mad ? 0.55 : -0.35, 5 * s); });
    m.group.updateMatrixWorld(true); _v.copy(plane.position); m.group.worldToLocal(_v).normalize(); m.pupils.forEach((p, i) => p.position.set((i ? 1 : -1) * 3 + _v.x * 6.4, _v.y * 6.4 + 2, Math.max(0.5, _v.z) * 7));
}

// --- Puffer fish ------------------------------------------------------------------------------------------------------------
const FAT = 1.15; // seconds it takes one to swell
export function spawnPuffers(n) {
    const loose = [], units = Array.from({ length: n }, (_, i) => {
        const m = M.puffer(); dress(m.group); const g = m.group, v = new THREE.Vector3(); let t = i * 3, wait = 2.6 + i * 2.2, fat = 0, hold = 0, pop = false, a = i * 2.6; g.position.set(i % 2 ? -640 : 560, F + 180 + 60 * i, i % 2 ? 20 : -300);
        const unit = makeUnit({ group: g, name: 'Puffer', hp: 50, color: '#ffc04a', radius: 30, labelY: 40, resist: k => { if (unit.hp - k > 0) return k; pop = true; return 0; }, think(au, dt) {
            const s = dt / TARGET_FPS, p = plane.position; t += s;
            if (pop) { leave(unit); burst(g.position, 14, { color: AIR, v: 90 }); _playToyGun('cork'); playWaterJet(0.6, 0.5); const o = M.puffer(); dress(o.group); o.group.position.copy(g.position); g.parent?.remove(g); plane.parent.add(o.group); loose.push({ o, t: 0, a: Math.atan2(p.x - g.position.x, p.z - g.position.z) + Math.PI, fat }); return; }
            a += s * 0.3; _q.set(p.x + Math.sin(a + i * Math.PI) * 170, p.y + 24 * Math.sin(t * 0.8), p.z + Math.cos(a + i * Math.PI) * 170); _q.x = Math.max(-AQUA.x + 50, Math.min(AQUA.x - 50, _q.x)); _q.z = Math.max(-AQUA.z + 60, Math.min(AQUA.z - 50, _q.z)); _q.y = Math.max(F + 50, Math.min(F + AQUA.water - 50, _q.y));
            _v.subVectors(_q, g.position); const far = _v.length(); _v.multiplyScalar(hold ? 0 : Math.min(0.62, far * 0.02) / Math.max(1, far)); v.lerp(_v, 1 - Math.pow(0.95, dt)); _p.copy(g.position).add(v); if (!solidWorld()?.solids.hit(_p.x, _p.y, _p.z, 24, 0)) g.position.addScaledVector(v, dt); else g.position.y += 0.5 * dt;
            g.rotation.y = near(g.rotation.y, Math.atan2(p.x - g.position.x, p.z - g.position.z), 0.06 * dt); m.tail.rotation.y = Math.sin(t * 9) * 0.4; m.fins.forEach((f, k) => { f.rotation.y = (k ? 1 : -1) * (0.5 + 0.4 * Math.sin(t * 14)); });
            if (hold) { hold += s; fat = Math.min(1, hold / FAT); if (hold > FAT) { hold = 0; wait = 4.2 + rnd(0, 1.4); for (let k = 0; k < 12; k++) { const u = 1 - 2 * (k + 0.5) / 12, b = k * 2.4, c = Math.sqrt(1 - u * u); _p.set(Math.sin(b) * c, u, Math.cos(b) * c).multiplyScalar(60).add(g.position); shoot(g.position, _p, { toy: 'spine', speed: 0.8, damage: 6, spread: 0 }); } shoot(g.position, p, { toy: 'spine', speed: 0.8, damage: 6, spread: 0.02 }); _playToyGun('glass'); } } else { fat = near(fat, 0, 2.4 * s); if ((wait -= s) <= 0) { if (sees(g.position, 280)) { hold = 0.01; playNote(50, 0.5); } else wait = 0.4; } }
            swell(m, fat, t);
        } });
        return unit;
    });
    const swell = (m, k, t) => { const e = ease(k), w = 1 + 1.05 * e + (k > 0.2 ? 0.04 * Math.sin(t * 40) : 0); m.ball.scale.setScalar(w); m.spines.scale.setScalar(0.62 + 1.25 * e); m.spines.visible = k > 0.05; m.eyes.scale.setScalar(1 + 0.8 * e); m.fins.forEach((f, i) => { f.position.x = (i ? 1 : -1) * 14 * w; }); m.tail.position.z = -16 * w; };
    /** Air goes out of them, and off they go in rings. */
    units.drift = s => { for (const l of [...loose]) { l.t += s; const g = l.o.group, k = 1 - l.t / 1.7; if (k <= 0) { g.removeFromParent(); loose.splice(loose.indexOf(l), 1); continue; } l.a += s * 5 * Math.sin(l.t * 7); g.position.x += Math.sin(l.a) * 330 * s; g.position.z += Math.cos(l.a) * 330 * s; g.position.y += (90 + 120 * Math.sin(l.t * 9)) * s; g.rotation.set(l.t * 9, l.a, l.t * 13); swell(l.o, k * Math.max(0.35, l.fat), l.t); bubbles(g.position, 1, { size: 3 }); } };
    return units;
}
