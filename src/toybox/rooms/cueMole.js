/**
 * Szufla the mole, who lives under the two tables of straw: whatever goes down a pocket he shoots out again, into the trough of whoever potted
 * it, or back onto its place when it comes back into the game.
 *
 *   moleModel()          → { root, step(dt, up, lift) }: his middle at 0, 0, +z forward; up: 0 under the ground … 1 out to the waist;
 *                          lift: 0 paws down … 1 over his head
 *   mole(home, size)     → { give(b, x, z, to, back), step(dt), busy(), clear(), up, thrown }
 *       home             who puts him into the scene: called with his root, once
 *       give             b: a ball (cueModels.js pressedBall), x, z: the pocket it went down, to(): where to, { x, z, y } over the ground, asked
 *                        when it is thrown; back: it comes back into the game. Those go first
 *       busy(any)        is a ball that comes back still on its way? any: or any other
 *   While he has a ball, or it is in the air, b.held is true and he alone places it.
 * Nothing three.js is built when this module loads.
 */
import { _playCue } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, part } from '../../core/meshkit.js';
import { offSeed } from '../../core/offSeed.js';
import { PUFF, emit } from '../../effects/particles.js';
import { ball, cushion, cyl } from '../../world/roomKit.js';

const F = groundLevel, FUR = 0x5f4a42, DARK = 0x4a3932, PINK = 0xe79a8e, SOIL = [0.36, 0.25, 0.15], RISE = 10, AIM = 7, AIR = 30, LINGER = 9, SINK = 8, TOP = 62;

export function moleModel() {
    return offSeed(() => {
        const mat = kitMaterial({ flatShading: false, roughness: 0.95, metalness: 0 }), mesh = list => { const m = new THREE.Mesh(bake(list), mat); m.castShadow = m.receiveShadow = true; m.userData.noHit = true; return m; };
        const trunk = [part(ball(1, 20), FUR, { y: 10, sx: 17, sy: 28, sz: 16 }), part(ball(1, 16), 0x8a7060, { y: 6, z: 4.5, sx: 12, sy: 20, sz: 13 })];
        trunk.push(part(ball(1, 14), FUR, { y: 25, z: 11, sx: 9, sy: 7.5, sz: 11 }), part(ball(1, 12), PINK, { y: 24.4, z: 20, sx: 5.4, sy: 4.4, sz: 5 }), part(ball(1, 8), 0xfff0ea, { x: -1.6, y: 26.6, z: 23, sx: 1.3, sy: 0.9, sz: 0.9 }));
        trunk.push(part(cushion(4.6, 4.2, 1.6, 0.6), 0xfff8e8, { y: 18.6, z: 17.4 }));
        for (const s of [-1, 1]) {
            trunk.push(part(new THREE.TorusGeometry(4.6, 1, 8, 20), 0x8a5a2a, { x: s * 5.6, y: 32, z: 13.6, ry: s * 0.25 }), part(ball(1, 12), 0xeaf4f6, { x: s * 5.6, y: 32, z: 13, sx: 4.2, sy: 4.2, sz: 1.6, ry: s * 0.25 }), part(ball(1.7, 10), 0x14100c, { x: s * 5.2, y: 31.6, z: 14.4 })); // goggles
            for (const k of [-1, 0, 1]) trunk.push(part(cyl(0.22, 0.12, 9, 4), 0x2a201a, { x: s * 9, y: 23.4 + k * 1.7, z: 18, rz: s * (Math.PI / 2 + k * 0.22) }));
        }
        const hat = 0xf0b429; trunk.push(part(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), hat, { y: 33, sx: 15.5, sy: 13, sz: 15.5, rx: -0.12 }), part(cyl(18, 18.6, 1.8, 24), hat, { y: 33.4, rx: -0.12 }), part(cushion(3, 3, 26, 1.2), 0xd2951a, { y: 45.2, z: -0.5, rx: -0.12 }), part(cyl(4, 4.6, 4, 14), 0x6a6a70, { y: 39, z: 14.4, rx: Math.PI / 2 }), part(ball(3.4, 12), 0xfffbe0, { y: 39, z: 16.4, sz: 0.5 }));
        const arms = [-1, 1].map(s => { const g = mesh([part(cyl(4.6, 5.4, 15, 12), DARK, { y: 7 }), part(cushion(12, 11, 5, 2.2), PINK, { y: 18 }), ...[-1, 0, 1].map(k => part(cyl(0.5, 1.7, 6, 7), 0xfff0dc, { x: k * 3.8, y: 25.4, rz: -k * 0.16 }))]); g.position.set(s * 15, 17, 3); return g; });
        const root = new THREE.Group(), body = new THREE.Group(); body.add(mesh(trunk), ...arms); root.add(body); root.visible = false; let t = 0, lift = 0;
        return { root, step(dt, up, want) { t += dt; lift += (want - lift) * (1 - 0.6 ** dt); root.visible = up > 0; body.position.y = -66 + 68 * up; body.scale.y = 1 + 0.03 * Math.sin(t * 0.3); arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = -s * (2.1 - 1.75 * lift); a.rotation.x = 0.5 * (1 - lift); }); } };
    });
}

export function mole(home, size = 1) {
    const model = moleModel(), top = TOP * size, deep = 66 * size; model.root.scale.setScalar(size); home(model.root); let queue = [], air = [], job = null, t = 0, up = 0, lift = 0, at = null;
    const clods = (x, z, n) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = 14 + Math.random() * 14; emit(PUFF, x + Math.sin(a) * q, F + 4, z + Math.cos(a) * q, { vx: Math.sin(a) * 40, vy: 40 + Math.random() * 50, vz: Math.cos(a) * 40, life: 0.7, s0: 4, s1: 8, color: SOIL, a: 0.8, g: 150 }); } };
    const self = {
        thrown: 0, get up() { return up; }, get at() { return at; },
        give(b, x, z, to, back = false) { const next = { b, x, z, to, back }; b.held = true; b.high = 0; b.mesh.visible = false; if (back) queue.splice(queue.filter(q => q.back).length, 0, next); else queue.push(next); },
        busy: (any = false) => [job, ...queue, ...air].some(q => q && (any || q.back)),
        clear() { queue = []; air = []; job = null; up = lift = 0; at = null; model.step(1, 0, 0); },
        step(dt) {
            if (!job && queue.length) {
                const [next] = queue; if (at && (at.x !== next.x || at.z !== next.z) && up > 0) up = Math.max(0, up - 1.6 * dt / SINK); // first down here, and through the ground to the other pocket
                else { job = queue.shift(); t = up * RISE; if (!up) { clods(job.x, job.z, 12); _playCue('dig'); } at = { x: job.x, z: job.z }; }
            }
            if (job) {
                t += dt; up = Math.max(up, Math.min(1, t / RISE)); lift = 1; const goal = job.to(), { b } = job; b.mesh.visible = true; model.root.rotation.y = Math.atan2(goal.x - at.x, goal.z - at.z);
                const dip = Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - RISE) / AIM)) * Math.PI)) * 14; b.show(at.x, at.z, top - deep * (1 - up) - dip); model.root.position.y = F - dip * 0.5;
                if (t >= RISE + AIM) { const far = Math.hypot(goal.x - at.x, goal.z - at.z); air.push({ ...job, x: at.x, z: at.z, goal, k: 0, long: AIR + far * 0.012, high: 90 + far * 0.16 }); job = null; t = 0; self.thrown++; _playCue('pop'); clods(at.x, at.z, 5); }
            } else if (!queue.length && up > 0) { t += dt; lift = t < LINGER ? 0.8 : 0; if (t > LINGER) up = Math.max(0, up - dt / SINK); } // he looks after it, and is gone
            for (let i = air.length - 1; i >= 0; i--) {
                const f = air[i]; f.k = Math.min(1, f.k + dt / f.long); const { k, b, goal } = f, x = f.x + (goal.x - f.x) * k, z = f.z + (goal.z - f.z) * k; b.roll((goal.x - f.x) / f.long * 1.4, (goal.z - f.z) / f.long * 1.4, dt); b.show(x, z, top + (goal.y - top) * k + f.high * 4 * k * (1 - k));
                if (k >= 1) { b.held = false; b.lay(goal.yaw ?? 0); b.show(goal.x, goal.z, goal.y); _playCue('land'); for (let j = 0; j < 5; j++) emit(PUFF, goal.x + (Math.random() - 0.5) * 34, F + goal.y + 4, goal.z + (Math.random() - 0.5) * 34, { vy: 12, life: 0.6, s0: 4, s1: 12, color: [0.93, 0.76, 0.4], a: 0.45 }); air.splice(i, 1); }
            }
            if (at) { model.root.position.x = at.x; model.root.position.z = at.z; } model.step(dt, up, lift);
        },
    };
    return self;
}
