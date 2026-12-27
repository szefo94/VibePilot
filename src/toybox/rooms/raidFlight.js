/**
 * From one camp to the next in the raid under the World Tree: the camp behind burns, its people march up the valley, and a current of warm
 * air over their heads carries whoever flies in it.
 *
 *   createCurrent()      → { on: the current that blows, 0 (to the monkeys), 1 (to the grove) or -1, wind(position, out), step(s) }
 *     wind(position, out)  how the air moves there, in units per frame of 60 to the second: added to the player's way, not to his speed
 *   journey(raid, i)     the flight to camp i → { step(s), done(), goal(), units(), note(), starts, end() }; a few of the moth-eaten fly along
 */
import { damagePlayer } from '../../combat/collision.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { scene } from '../../core/scene.js';
import { PUFF, emit } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { aimPoint, makeUnit, sees, shoot, turnTo } from '../toys.js';
import { CAMPS, STARTS } from './raidMap.js';
import { moth } from './raidModels.js';
import { V, clamp01, clear, near, nearest, rnd } from './spaceKit.js';

const F = groundLevel, STUFF = [0.92, 0.88, 0.78], WIDE = 150, BLOWS = 0.7;
const PATHS = [
    [[-110, 330, 1780], [-60, 380, 1480], [0, 425, 1160], [-60, 390, 880], [-130, 350, 620], [-60, 340, 420]],
    [[90, 340, -330], [70, 320, -700], [0, 310, -1080], [40, 370, -1400], [20, 390, -1650], [0, 380, -1800]],
].map(p => new THREE.CatmullRomCurve3(p.map(([x, y, z]) => new THREE.Vector3(x, F + y, z))));
const STEPS = 48, spots = PATHS.map(c => c.getSpacedPoints(STEPS)), ways = PATHS.map(c => Array.from({ length: STEPS + 1 }, (_, i) => c.getTangentAt(i / STEPS)));
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

/** The spot of current `i` nearest to p: { n: which of them, d: how far }. */
const here = { n: 0, d: 0 };
function closest(i, p) { let best = Infinity; spots[i].forEach((q, n) => { const d = q.distanceToSquared(p); if (d < best) { best = d; here.n = n; } }); here.d = Math.sqrt(best); return here; }

export function createCurrent() {
    const N = 90, mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 1.3, 1), new THREE.MeshBasicMaterial({ color: 0xbfeee0, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }), N), wisps = Array.from({ length: N }, () => ({ u: Math.random(), a: rnd(0, 6.28), r: rnd(16, WIDE * 0.9), l: rnd(26, 90), v: rnd(0.8, 1.3) })); let k = 0, last = 0, t = 0;
    mesh.frustumCulled = false; mesh.visible = false; mesh.userData.noHit = true; scene.add(mesh);
    const me = {
        on: -1,
        wind(p, out) {
            out.set(0, 0, 0); if (me.on < 0 || k < 0.05) return out;
            const { n, d } = closest(me.on, p); if (d > WIDE || n >= STEPS) return out;
            const f = k * BLOWS * (1 - (d / WIDE) ** 3); return out.copy(ways[me.on][n]).multiplyScalar(f).addScaledVector(_v.subVectors(spots[me.on][n], p).addScaledVector(ways[me.on][n], -_v.dot(ways[me.on][n])), 0.0022 * k);
        },
        step(s) {
            k = near(k, me.on < 0 ? 0 : 1, s * 0.6); if (me.on >= 0) last = me.on; mesh.visible = k > 0.02; if (!mesh.visible) return; t += s;
            const c = PATHS[last], L = c.getLength(); mesh.material.opacity = 0.34 * k;
            wisps.forEach((w, i) => { w.u += 105 * w.v * s / L; if (w.u > 1) { w.u = 0; w.a = rnd(0, 6.28); } const n = Math.min(STEPS, Math.floor(w.u * STEPS)), way = ways[last][n]; c.getPointAt(w.u, _v); const a = w.a + 0.3 * Math.sin(t * 0.7 + i); _v.x += Math.cos(a) * w.r; _v.y += Math.sin(a) * w.r * 0.7; const fade = Math.min(1, w.u * 9, (1 - w.u) * 9); mesh.setMatrixAt(i, _m.compose(_v, _q.setFromUnitVectors(Z, way), _s.set(fade, fade, w.l * fade + 0.01))); }); mesh.instanceMatrix.needsUpdate = true;
        },
    };
    return me;
}

/** One of the moths that fly along: keeps ahead of the player and spits fluff. */
function outrider(i, camp) {
    const { root, wings } = moth(i), side = i % 2 ? 1 : -1; let t = i, wait = 100 + 40 * i; const v = new THREE.Vector3(), { n } = closest(camp - 1, plane.position), at = spots[camp - 1][Math.min(STEPS, n + 12)]; root.position.set(at.x + side * 170, at.y + 60, at.z);
    const unit = makeUnit({ group: root, name: 'Clothes moth', hp: 20, color: '#d8b878', labelY: 22, radius: 20, xp: 20, think(au, dt) {
        const s = dt / TARGET_FPS; t += s; const o = closest(camp - 1, plane.position).n, q = spots[camp - 1][Math.min(STEPS, o + 7)];
        _v.set(q.x + side * (60 + 30 * Math.sin(t * 0.9 + i)), q.y + 26 * Math.sin(t * 1.3 + i * 2), q.z).sub(root.position); const d = _v.length(); v.lerp(_v.multiplyScalar(Math.min(2.1, d * 0.03) / Math.max(1, d)), Math.min(1, 0.05 * dt)); root.position.addScaledVector(v, dt); turnTo(root, Math.atan2(plane.position.x - root.position.x, plane.position.z - root.position.z), 0.1 * dt);
        const f = Math.sin(t * 24) * 0.8; wings[0].rotation.z = -f; wings[1].rotation.z = f; if ((wait -= dt) > 0 || state._playerDown) return; if (sees(root.position, 330)) shoot(root.position, aimPoint(root.position, 0.9), { toy: 'fluff', speed: 0.9, damage: 5, spread: 0.05 }); wait = 130 + 60 * Math.random();
        if (root.position.distanceTo(plane.position) < 16) damagePlayer(4, root.position);
    } });
    unit.name = 'Clothes moth'; unit.aimUp = 0; return unit;
}

export function journey(raid, i) {
    const units = [], to = V([CAMPS[i].at[0], 0, CAMPS[i].at[1]]), from = to.distanceTo(plane.position); let t = 0, sent = 0; raid.current.on = i - 1;
    const alive = () => units.filter(u => u.hp > 0), flat = () => Math.hypot(plane.position.x - to.x, plane.position.z - to.z);
    return {
        starts: [...STARTS[i], ...STARTS[i - 1]],
        step(s) { t += s; if (sent < 2 && t > 3 && clamp01((from - flat()) / from) > [0.06, 0.34][sent]) { sent++; for (let k = 0; k < 3; k++) units.push(outrider(sent * 3 + k, i)); } if (Math.random() < s * 9 && raid.current.wind(plane.position, _s).lengthSq() > 0.2) emit(PUFF, plane.position.x + rnd(-50, 50), plane.position.y + rnd(-26, 26), plane.position.z + rnd(-50, 50), { vx: _s.x * 90, vy: _s.y * 90, vz: _s.z * 90, life: 0.9, s0: 1.5, s1: 4, color: STUFF, a: 0.4 }); },
        done: () => flat() < 640 || t > 75, units: alive,
        /** The next stretch of the current, or a moth that is near. */
        goal: () => { const m = nearest(alive()); if (m && m.distanceTo(plane.position) < 200) return m; const { n } = closest(i - 1, plane.position); return spots[i - 1][Math.min(STEPS, n + 8)]; },
        note: () => (closest(i - 1, plane.position).d < WIDE ? 'The warm wind carries you. Stay in it, up the valley, to the next camp.' : 'Fly into the stream of WARM AIR over the road: it carries you to the next camp.'),
        end() { raid.current.on = -1; clear(units); },
    };
}
