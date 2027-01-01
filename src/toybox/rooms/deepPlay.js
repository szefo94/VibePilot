/**
 * What happens in the deep, apart from the order it happens in (deep.js) and its bosses (deepBosses.js): the light, the dark, and who
 * lives in it.
 *
 *   createDeep(scene)     → deep
 *     deep.step(s)        `s` seconds of the mission
 *     deep.lit(p, reach)  does the submarine's lamp fall on p now?       deep.seen(p)  the sonar's ring has just gone over p
 *     deep.light          0 … 1: how far one sees. more(k): that much brighter for good; dim(k): darker for as long as it is not 0
 *     deep.posts          the street lamps: on(i); all(on)
 *     deep.wheel          { at, spin(), turns }; deep.eye: { power(k), beam(on), inBeam(p) }: the swan's searchlight
 *     deep.lamp(p, k)     the light a boss carries
 *   spawnEels(deep, n)    sock morays: they circle where it is dark and come for the submarine. The lamp turns them back
 */
import { playNote, playScreech, _playKeyClick, _playToyGun } from '../../audio.js';
import { damagePlayer } from '../../combat/collision.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { camera } from '../../core/scene.js';
import { GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { losFrom } from '../../sim/planeContact.js';
import { lid, sonar, SONAR } from '../../player/vehicles/sub.js';
import { plane } from '../../player/plane.js';
import { sight, vehicle } from '../../player/vehicle.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { makeUnit } from '../toys.js';
import { view, wake } from './deepLook.js';
import { DEEP } from './deepMap.js';
import * as M from './deepModels.js';
import { deepThings } from './deepThings.js';
import { TAU, V, clamp01, near, pick, rnd } from './spaceKit.js';
import { WATER, bubbles, dive, dress } from './waterKit.js';

const F = groundLevel, AMBER = [1, 0.76, 0.4], COLD = [0.7, 0.9, 1], EYE = [1, 0.85, 0.35], HALF = 0.42; // the lamp's cone, radians either side
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
const DARK = new THREE.Color(0x05181f), DUSK = new THREE.Color(0x0f4654), _c = new THREE.Color();

export function createDeep(scene) {
    lid(F + DEEP.lid);
    WATER.y = F + 1600; WATER.ripples = 0;
    const add = (m, at, ry = 0) => { m.position.copy(at); m.rotation.y = ry; scene.add(m); return m; };
    const beam = M.cone(3, 92, 230); scene.add(beam);
    const posts = DEEP.posts.map(([x, z]) => ({ at: V([x + 6, 210, z]), k: 0, on: false })), scares = DEEP.scares.map(([x, y, z, what], i) => { const m = add(dress(M.scare(what)), V([x, 0, z]), pick(i) * TAU), [h, gap] = M.EYES[what]; return { m, at: V([x, h, z]), gap, calm: 0, blink: i * 0.7 }; });
    const wheel = add(dress(M.wheel()), V(DEEP.wheel)), eye = add(new THREE.Group(), V(DEEP.eye)), pane = M.glass(); eye.add(dress(M.lampEye()), pane); pane.material.emissive.set(0xffe9a8); pane.material.emissiveIntensity = 0;
    const ray = M.cone(16, 78, 820, 0xffeeb0, 0.3); eye.add(ray); ray.visible = false; const target = V(DEEP.beam); eye.lookAt(target); wheel.userData.noHit = true;
    const watchers = Array.from({ length: 7 }, (_, i) => ({ at: new THREE.Vector3(), t: i * 1.3, gap: 5 + 5 * pick(i) }));
    let t = 0, light = 0.2, want = 0.2, dark = 0, shade = 0, spin = 0.1, power = 0; const boss = { at: new THREE.Vector3(), k: 0 };
    const under = { color: 0, density: 0 };
    const deep = {
        posts, scares, get light() { return light * (1 - shade); }, more(k) { want = Math.min(1, want + k); }, dim(k) { dark = k; }, lamp(p, k) { boss.k = k; if (p) boss.at.copy(p); },
        on(i) { if (posts[i].on) return; posts[i].on = true; playNote([64, 67, 71][i], 1); sparkle(posts[i].at, AMBER, 30); }, all(on) { for (const o of posts) o.on = on; },
        wheel: { at: wheel.position, turns: 0, spin() { spin = 13; deep.wheel.turns++; } },
        eye: { at: eye.position, power(k) { power = k; }, on: false, beam(on) { deep.eye.on = on; _playKeyClick(); if (on) playNote(76); }, inBeam(p, r = 70) { if (!deep.eye.on) return false; _v.subVectors(p, eye.position); _d.subVectors(target, eye.position); const l = _d.length(); _d.divideScalar(l); const k = _v.dot(_d); return k > 40 && k < l * 1.25 && _v.addScaledVector(_d, -k).length() < r + 60 * k / l; } },
        seen: p => sonar.passes(p),
        lit(p, reach = 340) {
            if (!vehicle() || state._playerDown) return false; sight(_p, _d); _v.subVectors(p, _p); const d = _v.length(); if (d > reach || _v.dot(_d) < d * Math.cos(HALF)) return false; _v.divideScalar(d);
            const sw = solidWorld(); return !sw || losFrom(sw.solids, _p.x, _p.y, _p.z, _v.x, _v.y, _v.z, p.x, p.y, p.z, 0);
        },
        step(s) {
            t += s; const dt = s * TARGET_FPS; light = near(light, want, 0.007 * dt); shade = near(shade, dark, 0.012 * dt); const L = light * (1 - shade);
            _c.copy(DARK).lerp(DUSK, L * 0.85); under.color = _c; under.density = 0.0042 - 0.0019 * L; dive(under, under); WATER.dark = 0.64 + 0.3 * L; wake(L); view(camera.position, 2.4 / under.density + 60); things.step(s);
            // The lamp on the submarine's nose, its cone, what drifts in it
            const on = !!vehicle() && !state._playerDown; beam.visible = on; if (on) { sight(_p, _d); _p.copy(plane.position); beam.position.copy(_p).addScaledVector(_d, 14); beam.lookAt(_w.copy(beam.position).add(_d)); WATER.torch(beam.position, _d, 1); for (let i = 0; i < 2; i++) if (Math.random() < s * 26) { const k = rnd(24, 200), r = k * 0.4; emit(PUFF, beam.position.x + _d.x * k + rnd(-r, r), beam.position.y + _d.y * k + rnd(-r, r), beam.position.z + _d.z * k + rnd(-r, r), { vx: rnd(-3, 3), vy: rnd(-5, 1), vz: rnd(-3, 3), life: 2.4, s0: 0.5, s1: 0.9, color: COLD, a: 0.7, glow: 0.7 }); } } else WATER.torch(_p, _d.set(0, 0, 1), 0);
            WATER.ping(sonar.at ?? _p, sonar.r, sonar.running ? 1 - sonar.r / SONAR.reach : 0);
            // Lamps: the bell's, the posts', the swan's, a boss's
            WATER.lamp(0, _w.set(DEEP.bell[0], F + 150, DEEP.bell[1] - 100), (0.75 + 0.05 * Math.sin(t * 3)) * (1 - 0.5 * shade), AMBER); emit(GLOW, DEEP.bell[0], F + 148, DEEP.bell[1] - 80, { life: 0.06, s0: 60, s1: 60, color: AMBER, glow: 1, a: 0.35 });
            posts.forEach((o, i) => { o.k = near(o.k, o.on ? 1 : 0, 0.03 * dt); WATER.lamp(1 + i, o.at, o.k * (0.9 + 0.1 * Math.sin(t * 11 + i) * Math.sin(t * 3.7)), AMBER); if (o.k > 0.02) emit(GLOW, o.at.x, o.at.y, o.at.z, { life: 0.06, s0: 34 * o.k, s1: 70 * o.k, color: AMBER, glow: 1, a: 0.75 }); });
            pane.material.emissiveIntensity = near(pane.material.emissiveIntensity, deep.eye.on ? 2.4 : power * 0.8, 0.05 * dt); ray.visible = deep.eye.on; WATER.lamp(4, _w.copy(target), deep.eye.on ? 1.5 : 0, AMBER); WATER.lamp(5, _w.copy(eye.position).addScaledVector(_d.subVectors(target, eye.position).normalize(), 40), deep.eye.on ? 1 : power * 0.5, AMBER); WATER.lamp(6, boss.at, boss.k, AMBER);
            spin = near(spin, 0.1 + power * 1.2, 0.03 * dt); wheel.rotation.x += spin * s; if (spin > 3) bubbles(wheel.position, 1, { spread: 40, size: 2 });
            // Frights: two eyes in the dark; then the lamp falls on an old coat
            for (const o of scares) { const lit = deep.lit(o.at, 260); if (lit && !o.calm) { _playToyGun('glass'); playNote(83, 0.4); bubbles(o.at, 7); } o.calm = lit ? 6 : Math.max(0, o.calm - s); o.blink += s; if (!o.calm && plane.position.distanceToSquared(o.at) < 420 ** 2 && o.blink % 4.3 > 0.18) eyes(o.at, o.gap, 7, 0.9); }
            // Others that only look on: they are gone as soon as it gets light where they are
            for (const o of watchers) { o.t += s; const far = o.at.distanceTo(plane.position); if (!far || far > 560 || o.t > 9 || deep.lit(o.at, 400)) { o.t = rnd(-2, 0); const a = rnd(0, TAU), d = rnd(240, 400); o.at.set(plane.position.x + Math.sin(a) * d, Math.max(F + 40, plane.position.y + rnd(-60, 90)), plane.position.z + Math.cos(a) * d); if (solidWorld()?.solids.hit(o.at.x, o.at.y, o.at.z, 30, 0)) o.t = 99; } if (o.t > 0 && o.t % 3.1 > 0.15) eyes(o.at, o.gap, 3 + o.gap * 0.4, 0.75 * clamp01(o.t) * (1 - 0.75 * L)); }
            if (Math.random() < s * 9) { _w.set(plane.position.x + rnd(-320, 320), plane.position.y + rnd(-140, 200), plane.position.z + rnd(-320, 320)); emit(GLOW, _w.x, _w.y, _w.z, { vx: rnd(-4, 4), vy: rnd(-7, 3), vz: rnd(-4, 4), life: 4, s0: 1.1, s1: 1.4, color: [0.35, 0.8, 0.85], glow: 1, a: 0.5 }); }
        },
    };
    /** Two eyes at `at`, turned to the submarine. */
    function eyes(at, gap, size, a) { _v.subVectors(plane.position, at).setY(0).normalize(); for (const k of [-1, 1]) emit(GLOW, at.x + _v.z * gap * k + _v.x * 12, at.y, at.z - _v.x * gap * k + _v.z * 12, { life: 0.05, s0: size, s1: size, color: EYE, glow: 1, a }); }
    deep.eyes = eyes; const things = deepThings(scene, deep);
    return deep;
}

// --- Morays ---------------------------------------------------------------------------------------------------------------
export function spawnEels(deep, n) {
    return Array.from({ length: n }, (_, i) => {
        const { group, links, jaw } = M.eel(i); dress(group); const head = new THREE.Vector3(), v = new THREE.Vector3(), trail = links.map(() => new THREE.Vector3()); let t = i * 3, mood = 'lurk', wait = 4 + i * 2.6, a = i * 2.1, gape = 0, dread = 0;
        head.set(Math.sin(a) * 420, F + 110, Math.cos(a) * 380); trail.forEach((q, k) => q.copy(head).setZ(head.z - k * M.LINK)); group.position.copy(head); links.forEach((m, k) => m.position.set(0, 0, -k * M.LINK));
        const unit = makeUnit({ group, name: 'Sock moray', hp: 50, color: '#e8d05a', radius: 24, labelY: 34, think(au, dt) {
            const s = dt / TARGET_FPS, p = plane.position; t += s; wait -= s; const d = head.distanceTo(p), lit = deep.lit(head, 300);
            if (lit && mood !== 'flee') { dread += s * (mood === 'strike' ? 2.4 : 1); if (dread > 0.5) { mood = 'flee'; wait = 2.6; dread = 0; bubbles(head, 8); if (d < 260) playScreech('squid'); } } else dread = Math.max(0, dread - s);
            if (mood === 'lurk') { a += s * 0.35; _w.set(p.x + Math.sin(a) * 270, p.y + 30 * Math.sin(t * 0.7), p.z + Math.cos(a) * 270); if (wait <= 0 && !state._playerDown && d < 380) mood = 'strike'; }
            else if (mood === 'strike') { _w.copy(p); if (state._playerDown) { mood = 'lurk'; wait = 5; } else if (d < 27) { damagePlayer(7, head); _playToyGun('cork'); bubbles(p, 14, { spread: 10 }); mood = 'flee'; wait = 3.4; } }
            else { _w.subVectors(head, p).setLength(400).add(p); if (wait <= 0) { mood = 'lurk'; wait = 3 + rnd(0, 3); } }
            _w.x = Math.max(-740, Math.min(740, _w.x)); _w.z = Math.max(-690, Math.min(690, _w.z)); _w.y = Math.max(F + 34, _w.y);
            _d.subVectors(_w, head); const far = _d.length(); _d.multiplyScalar((mood === 'lurk' ? 0.72 : mood === 'strike' ? 1.12 : 1.5) * Math.min(1, far / 30) / Math.max(1, far)); v.lerp(_d, 1 - Math.pow(1 - (mood === 'strike' ? 0.05 : 0.035), dt)); head.addScaledVector(v, dt);
            const hit = solidWorld()?.solids; if (hit?.hit(head.x, head.y, head.z, 14, 0, _hit)) head.addScaledVector(_w.set(_hit.nx, _hit.ny, _hit.nz), _hit.depth);
            // It swims in waves, each link after the one before
            trail[0].copy(head); for (let k = 1; k < trail.length; k++) { _d.subVectors(trail[k], trail[k - 1]); const l = _d.length() || 1; trail[k].copy(trail[k - 1]).addScaledVector(_d, M.LINK / l); }
            group.position.copy(head); gape = near(gape, mood === 'strike' ? 1 : 0.12, 0.06 * dt); jaw.rotation.x = 0.75 * gape;
            links.forEach((m, k) => { const next = k ? trail[k - 1] : _w.copy(head).add(v.lengthSq() > 1e-5 ? v : _d); m.position.subVectors(trail[k], head); const side = Math.sin(t * 5 - k * 0.75) * 5 * (k / 8); _d.subVectors(next, trail[k]); m.rotation.order = 'YXZ'; m.rotation.set(-Math.atan2(_d.y, Math.hypot(_d.x, _d.z)), Math.atan2(_d.x, _d.z) + Math.cos(t * 5 - k * 0.75) * 0.2, 0); const l = Math.hypot(_d.x, _d.z) || 1; m.position.x += _d.z / l * side; m.position.z -= _d.x / l * side; });
            if (!lit && d < 420) { _v.copy(head).y += 9; deep.eyes(_v, 7, mood === 'strike' ? 9 : 5, 0.85); }
        } });
        return unit;
    });
}
const _hit = {};
