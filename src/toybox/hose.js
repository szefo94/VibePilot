/**
 * The garden hose of the sandbox: it hangs on the tap until the plane flies through its ring, then it trails behind the plane,
 * all the way from the tap, and rains water on whatever the plane flies over.
 *
 *   hose({ at, ry, ring, wheel }, { onTake })   (places.js TAP_AT) →
 *        arm()          offer it: the ring at its nozzle. A crash drops it: the reel winds it in, and it is offered again
 *        step(dt)       once per simulation step, for as long as it is to move
 *        held, valve    is the plane carrying it? · its trigger (triggers.js)
 *        wets(p, r)     does the water land within r of p (seen from above)?
 *        high           is the plane so high that the water never gets down?
 *        close()        done with it: the water stops, and it falls to the ground
 *
 *   flexTube(points, radius, material)   a tube along points that move, for other hoses → { mesh, draw() }
 *
 * The hose is a rope of points that keep their distance, fall, lie on the ground and catch on what is solid. Only its look:
 * nothing collides with it, and it never holds the plane back.
 */
import { playWaterJet } from '../audio.js';
import { groundLevel } from '../config.js';
import { scene } from '../core/scene.js';
import { PUFF, emit } from '../effects/particles.js';
import { plane } from '../player/plane.js';
import { state } from '../state.js';
import { solidWorld } from '../world/solidWorld.js';
import { TAP, hoseNozzle, hoseReel } from './models.js';
import { trigger } from './triggers.js';

const UP = new THREE.Vector3(0, 1, 0), HANG = new THREE.Vector3(0, -4.5, -1), WATER = [0.62, 0.84, 1];
const NODES = 56, SIDES = 7, HOSE_R = 3, THIN = 0.7, SLACK = 1.05, IDLE = 130; // IDLE: the length that hangs between tap and nozzle
const DROPS = 14, JET = 2.6, FALL = 0.05, REACH = 290;               // the water's speed out of the nozzle, its pull downwards (per frame), how far down it stays together
const REEL_IN = 11, SETTLE = 300;                                    // how fast the dropped end comes home · frames until a hose left lying is at rest
const REST = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2); // on the tap the nozzle stands up, the hose coming from below
const _d = new THREE.Vector3(), _n = new THREE.Vector3(), _b = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion();

/** A tube along points that move: `radius(i)` at each of them. → { mesh, draw() } */
export function flexTube(points, radius, material, stripe = null) {
    const n = points.length, pos = new Float32Array(n * SIDES * 3), nor = new Float32Array(n * SIDES * 3), index = [], g = new THREE.BufferGeometry();
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < SIDES; k++) { const a = i * SIDES + k, b = i * SIDES + (k + 1) % SIDES; index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(index);
    if (stripe) { const [base, line] = stripe.map(c => new THREE.Color(c)); g.setAttribute('color', new THREE.Float32BufferAttribute(points.flatMap(() => Array.from({ length: SIDES }, (_, k) => (k % 3 ? base : line).toArray()).flat()), 3)); }
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false; mesh.userData.noHit = true;
    return { mesh, draw() {
        for (let i = 0; i < n; i++) {
            const p = points[i], r = radius(i);
            _d.subVectors(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]);
            if (_d.lengthSq() < 1e-6) _d.set(0, 0, 1); else _d.normalize();
            _n.crossVectors(_d, Math.abs(_d.y) > 0.95 ? _v.set(1, 0, 0) : UP).normalize(); _b.crossVectors(_d, _n);
            for (let k = 0; k < SIDES; k++) {
                const a = k / SIDES * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), o = (i * SIDES + k) * 3;
                for (const [j, x] of ['x', 'y', 'z'].entries()) { const m = _n[x] * c + _b[x] * s; nor[o + j] = m; pos[o + j] = p[x] + m * r; }
            }
        }
        g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    } };
}

export function hose(tap, { onTake = () => {} } = {}) {
    const from = new THREE.Vector3(...TAP.spout).applyAxisAngle(UP, tap.ry).add(_v.set(...tap.at)), home = new THREE.Vector3(...tap.ring), end = home.clone(), solids = () => solidWorld()?.solids;
    const nodes = Array.from({ length: NODES }, (_, i) => from.clone().lerp(home, i / (NODES - 1))), was = nodes.map(p => p.clone()), drops = Array.from({ length: DROPS }, () => new THREE.Vector3());
    const line = flexTube(nodes, i => Math.min(HOSE_R, THIN + 0.03 * nodes[i].distanceTo(end) + (HOSE_R - THIN) * (1 - near)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }), [0x2f9a4a, 0xf2d13c]);
    const stream = flexTube(drops, i => 0.8 + 6 * (i / DROPS) ** 1.2, new THREE.MeshStandardMaterial({ color: 0x9ad6ff, transparent: true, opacity: 0.55, roughness: 0.08, emissive: 0x24587c, depthWrite: false }));
    const nozzle = hoseNozzle(), reel = hoseReel();
    line.mesh.castShadow = true; stream.mesh.visible = false; nozzle.userData.noHit = reel.userData.noHit = true;
    reel.position.set(...tap.at); reel.rotation.y = tap.ry;
    scene.add(line.mesh, stream.mesh, nozzle, reel);
    let length = IDLE, near = 0, t = 0, still = 0, sound = 0, away = false, fall = 0, closed = false;
    const land = new THREE.Vector3();
    const me = {
        held: false, high: false, wet: false,
        valve: trigger({ at: home, r: 42, label: 'Tap', onSet() { me.held = true; sound = 0; onTake(); } }),
        arm() { me.valve.arm(); },
        wets: (p, r) => me.held && me.wet && Math.hypot(land.x - p.x, land.z - p.z) < r,
        close() { closed = true; still = SETTLE; letGo(); },
        step(dt) {
            t += dt;
            if (closed && (still -= dt) <= 0) return;
            if (me.held && state._playerDown) letGo();
            if (me.held) {
                end.copy(HANG).applyQuaternion(plane.quaternion).add(plane.position);
                if (tap.wheel) tap.wheel.rotation.y += 0.05 * dt;
            } else if (closed) { // it drops where it was let go
                fall += 0.05 * dt; end.y = Math.max(groundAt(end) + HOSE_R, end.y - fall * dt);
            } else {
                const d = _v.subVectors(home, end).length();
                if (away) { end.addScaledVector(_v, Math.min(1, REEL_IN * dt / Math.max(d, 1e-3))); if (d < 1) { away = false; me.valve.arm(); } }
                else end.set(home.x, home.y + Math.sin(t * 0.05) * 3, home.z);
                me.valve.step(dt);
            }
            near += ((me.held ? 1 : 0) - near) * Math.min(1, 0.06 * dt); // on the plane it is small and thin: the camera looks along it
            rope(dt); line.draw();
            nozzle.position.copy(end); nozzle.scale.setScalar(1 - 0.65 * near);
            if (me.held) nozzle.quaternion.copy(plane.quaternion);
            else nozzle.quaternion.slerp(_q.setFromAxisAngle(UP, tap.ry).multiply(REST), Math.min(1, 0.1 * dt));
            water(dt);
        },
    };
    function letGo() { if (!me.held) return; me.held = me.wet = me.high = false; away = !closed; fall = 0; }
    const groundAt = p => solids()?.floorAt(p.x, p.z, p.y + 4) ?? groundLevel;
    /** The rope: every point goes on as it went and falls, then the distances are put right from both ends. */
    function rope(dt) {
        const S = solids(), straight = from.distanceTo(end), last = NODES - 1;
        length = Math.max(IDLE, straight * SLACK, length - 3 * dt);
        const gap = length / last;
        for (let i = 1; i < last; i++) {
            const p = nodes[i], w = was[i];
            _v.subVectors(p, w).multiplyScalar(0.94); w.copy(p);
            p.add(_v); p.y -= 0.09 * dt;
        }
        nodes[0].copy(from); nodes[last].copy(end);
        for (let k = 0; k < 14; k++) for (let j = 0; j < last; j++) {
            const i = k % 2 ? last - 1 - j : j, a = nodes[i], b = nodes[i + 1]; // (to and fro: a pull runs all the way along in one go)
            _v.subVectors(b, a); const d = _v.length();
            if (d <= gap) continue; // slack: a hose is not a chain of rods
            _v.multiplyScalar((d - gap) / d);
            if (i === 0) b.sub(_v); else if (i + 1 === last) a.add(_v); else { a.addScaledVector(_v, 0.5); b.addScaledVector(_v, -0.5); }
        }
        for (let i = 1; i < last; i++) {
            const p = nodes[i], w = was[i];
            if (S && p.y > groundLevel + HOSE_R && S.hit(p.x, p.y, p.z, HOSE_R, 0) !== 0) { // it catches on what is solid, or slides up over it
                if (S.hit(w.x, w.y, w.z, HOSE_R, 0) === 0) p.copy(w); else p.y += 5 * dt;
            }
            if (p.y < groundLevel + HOSE_R) { p.y = groundLevel + HOSE_R; w.lerp(p, 0.5); } // (and rubs on the ground)
        }
    }
    /** The water: out of the nozzle, down, and splashing where it lands. */
    function water(dt) {
        stream.mesh.visible = me.held;
        if (!me.held) return;
        _d.set(0, 0, 1).applyQuaternion(plane.quaternion).setY(0).multiplyScalar(0.25);
        _n.set(0, -2, 0.5).applyQuaternion(plane.quaternion).add(end); // the spout
        const ground = groundAt(_n), drop = Math.min(REACH, _n.y - ground), time = (Math.sqrt(JET * JET + 2 * FALL * Math.max(0, drop)) - JET) / FALL;
        for (let i = 0; i < DROPS; i++) {
            const u = i / (DROPS - 1) * time, sway = Math.sin(t * 0.35 - u * 0.3) * u * 0.05;
            drops[i].set(_n.x + _d.x * u + sway, _n.y - JET * u - FALL * u * u / 2, _n.z + _d.z * u + sway);
        }
        land.copy(drops[DROPS - 1]);
        me.high = _n.y - ground > REACH; me.wet = !me.high;
        stream.draw();
        for (let i = 0; i < 2; i++) emit(PUFF, land.x + (Math.random() - 0.5) * 16, land.y + 2, land.z + (Math.random() - 0.5) * 16, { vx: (Math.random() - 0.5) * 40, vy: me.high ? -10 : 26, vz: (Math.random() - 0.5) * 40, g: 60, life: 0.6, s0: 2.5, s1: me.high ? 14 : 8, color: WATER, a: 0.55 });
        if ((sound -= dt) <= 0) { sound = 60; playWaterJet(1.25, 0.45); }
    }
    for (let i = 0; i < 160; i++) rope(1); // it hangs at rest when the mission begins
    line.draw(); nozzle.position.copy(end); nozzle.quaternion.setFromAxisAngle(UP, tap.ry).multiply(REST);
    return me;
}

/** A ring in the air round what is to be watered, filling up as it gets done: → { mesh, show(at, k), dispose() } */
export function washRing(r) {
    const N = 72, ring = (w, color, opacity) => new THREE.Mesh(new THREE.RingGeometry(r - w, r + w, N, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
    const mesh = new THREE.Group(), all = ring(2, 0xffc83a, 0.75), part = ring(5, 0x4ab8ff, 0.95);
    part.position.y = 1; mesh.userData.noHit = true; mesh.add(all, part); scene.add(mesh);
    return { mesh, show(at, k) { mesh.position.copy(at); part.geometry.setDrawRange(0, Math.round(k * N) * 6); }, dispose() { scene.remove(mesh); for (const m of [all, part]) { m.geometry.dispose(); m.material.dispose(); } } };
}
