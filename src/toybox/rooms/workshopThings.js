/**
 * The little things of Grandpa's workshop that move or light up by themselves: the fire in the stove and its sparks, dust in the sunbeam, a clock
 * that keeps the time, the cat asleep in the tyres; and what wakes when the big switch is thrown: the lamp over the bench, the radio's dial, and the
 * windows and street lamps of the village on the table. None of them is solid and no shot hits them; workshopPlay.js steps them with the room.
 *
 *   workshopThings(scene)   → { step(s, power) }: `s` seconds of the mission, power 0 … 1 the light of the tubes
 *
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, part } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { glows, stream, tube } from '../../world/roomKit.js';
import { ball, cushion } from './atticClutter.js';
import { HALL, TOP } from './workshopMap.js';
import { SUN } from './workshopShell.js';
import { LAMPS, PANES } from './workshopTable.js';

const TAU = Math.PI * 2, F = groundLevel, INK = 0x15171a, FUR = 0xc9803a, PALE = 0xe8b878, WHITE = 0xf0e8da;

export function workshopThings(scene) {
    const root = new THREE.Group(), matt = kitMaterial({ flatShading: false, roughness: 0.9, metalness: 0 }); scene.add(root);
    const raw = c => new THREE.Color().setHex(c, THREE.LinearSRGBColorSpace), add = (parts, x, y, z, ry = 0, into = root) => { for (const o of parts) o.color = raw(o.color); const m = new THREE.Mesh(bake(parts), matt); m.position.set(x, y, z); m.rotation.y = ry; m.userData.noHit = true; m.receiveShadow = true; into.add(m); return m; };
    // The clock over the bench tells the real time
    const hand = (w, h, d, z, c = INK) => { const m = add([part(cushion(w, h, 1.6, 0.5), c, { y: h / 2 - d }), part(ball(w * 0.9, 8), c, { sz: 0.4 })], 446, F + 512, HALL.z - z, Math.PI); m.rotation.order = 'YXZ'; return m; }, hour = hand(4.4, 24, 5, 15), minute = hand(3, 36, 6, 16.4), second = hand(1.3, 42, 9, 17.6, 0xc4453a);
    // The cat, curled up in the pile of tyres: only its back, its head and the tip of its tail look out
    const cat = new THREE.Group(); cat.position.set(560, F + 163, -480); cat.rotation.y = -0.8; root.add(cat);
    const body = add([part(ball(40, 24), FUR, { sy: 0.72, sx: 1.1, sz: 0.86, y: -2 }), ...[-0.7, -0.3, 0.1, 0.5].map((a, i) => part(new THREE.TorusGeometry(36 - Math.abs(i - 1.5) * 2, 3.4, 6, 18, 2), 0xa8622a, { x: a * 34, y: -4, sy: 0.8, sx: 0.88, ry: Math.PI / 2 + a * 0.4, rz: 0.57, order: 'YXZ' }))], 0, 0, 0, 0, cat);
    const head = add([part(ball(17, 20), FUR, { sy: 0.88 }), part(ball(7, 12), WHITE, { x: 0, y: -4, z: 13, sx: 1.3, sy: 0.8 }), part(ball(2.2, 8), 0xd98a7a, { y: -1, z: 19.4 }), ...[-1, 1].flatMap(s => [part(new THREE.ConeGeometry(6.4, 13, 10), FUR, { x: s * 10, y: 15, z: -1, rz: -s * 0.3, sz: 0.6 }), part(new THREE.ConeGeometry(3.6, 8, 8), 0xe8a898, { x: s * 10, y: 14, z: 2, rz: -s * 0.3, sz: 0.4 }), part(tube([[s * 3.6, 3.6, 15.4], [s * 7, 2, 14.8], [s * 10, 4, 12.6]], 0.8, 8, 5), INK), ...[-1, 0, 1].map(k => part(tube([[s * 7, -4 + k, 16], [s * 24, -3 + k * 4, 14]], 0.25, 2, 4), WHITE))]), ...[-1, 0, 1].map(k => part(cushion(2.4, 8, 2, 0.8), 0xa8622a, { x: k * 5, y: 12.4, z: 8, rx: -0.6 }))], 26, 16, 24, 0.5, cat);
    const tail = add([part(tube([[0, 0, 0], [-16, 6, 14], [-10, 9, 32], [8, 8, 40]], 6, 16, 9), FUR), part(ball(6.4, 12), PALE, { x: 8, y: 8, z: 40 })], -34, 6, 6, 0, cat);
    // The fire behind the stove's bars
    const coals = new THREE.MeshBasicMaterial({ color: 0xff8a2a, fog: false }), door = new THREE.Mesh(new THREE.PlaneGeometry(62, 42), coals); door.rotation.y = Math.PI / 2; door.position.set(-575.6, F + 132, -230); door.userData.noHit = true; root.add(door);
    const warm = glows([{ at: [-566, 132, -230], w: 230, h: 200, color: 0xff7a2a, k: 0.55, ry: Math.PI / 2 }]); root.add(warm);
    // Dust drifting through the beam
    const n = { high: 150, medium: 90 }[quality().name] ?? 40, r = stream(88), seeds = Array.from({ length: n }, () => [r(10, 320), r(-140, 140), r(-96, 96), r(0, TAU), r(0.4, 1.2)]), pts = new THREE.BufferGeometry(), at = new Float32Array(n * 3); pts.setAttribute('position', new THREE.BufferAttribute(at, 3)); pts.boundingSphere = new THREE.Sphere(new THREE.Vector3(-560, F + 320, -90), 420);
    const dust = new THREE.Points(pts, new THREE.PointsMaterial({ color: 0xffe2a8, size: 1.7, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); dust.userData.noHit = true; root.add(dust);
    // What the switch wakes: one mesh of small bright things, one of their glows
    const bright = [...PANES.map(([x, y, z, a]) => part(new THREE.BoxGeometry(5.6, 6.4, 1), 0xffd880, { x, y: F + y, z, ry: a })), ...LAMPS.map(([x, y, z]) => part(new THREE.SphereGeometry(2.8, 10, 8), 0xffe6a8, { x, y: F + y, z })), part(new THREE.SphereGeometry(10, 14, 10), 0xfff0c4, { x: 270, y: F + 361, z: 560 })];
    const wake = new THREE.MeshBasicMaterial({ vertexColors: true }); for (const o of bright) o.color = raw(o.color); const lit = new THREE.Mesh(bake(bright), wake); lit.userData.noHit = true; root.add(lit);
    const halo = glows([...PANES.filter((p, i) => i % 2 === 0).map(([x, , z, a]) => ({ at: [x + Math.sin(a) * 14 + Math.cos(a) * 9, TOP + 2.4, z + Math.cos(a) * 14 - Math.sin(a) * 9], w: 54, h: 44, color: 0xffb850, k: 0.42, rx: -Math.PI / 2, ry: a })), ...LAMPS.flatMap(([x, y, z]) => [{ at: [x, TOP + 2.8, z], w: 82, h: 82, color: 0xffc060, k: 0.42, rx: -Math.PI / 2 }, ...[0, 1].map(k => ({ at: [x, y, z], w: 30, h: 30, color: 0xffc870, k: 0.5, ry: k * Math.PI / 2 }))]),
        { at: [262, 252.4, 536], w: 330, h: 150, color: 0xffd890, k: 0.42, rx: -Math.PI / 2 }, { at: [262, 400, HALL.z - 14], w: 360, h: 330, color: 0xffd890, k: 0.34, ry: Math.PI }, { at: [90, 302, 531], w: 90, h: 60, color: 0xffc060, k: 0.6, ry: Math.PI + 0.1 }]); root.add(halo);
    let t = 0, shown = -1, was = -1;
    return {
        step(s, power) {
            t += s; const now = Math.floor(Date.now() / 1000); if (now !== was) { was = now; const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; second.rotation.z = -d.getSeconds() / 60 * TAU; minute.rotation.z = -m / 60 * TAU; hour.rotation.z = -(d.getHours() % 12 + m / 60) / 12 * TAU; }
            const breath = Math.sin(t * 1.5); body.scale.set(1, 1 + 0.035 * breath, 1); head.position.y = 16 + 0.6 * breath; head.rotation.z = 0.1; const flick = Math.max(0, Math.sin(t * 0.7) - 0.9) * 10; tail.rotation.y = 0.25 * flick * Math.sin(t * 9);
            const fire = 0.72 + 0.16 * Math.sin(t * 7.3) + 0.1 * Math.sin(t * 17.1 + 1) + 0.08 * Math.sin(t * 3.1); coals.color.setRGB(1.1 * fire, 0.46 * fire * fire, 0.1 * fire); warm.material.opacity = fire;
            for (let i = 0; i < n; i++) { const [a, b, c, ph, k] = seeds[i], along = (a + t * 3 * k) % 320, y = 480 + b * 0.68 - SUN[1] * along + 7 * Math.sin(t * 0.5 * k + ph); at[i * 3] = -HALL.x - SUN[0] * along; at[i * 3 + 1] = F + y; at[i * 3 + 2] = -40 + c * 1.4 - SUN[2] * along + 9 * Math.sin(t * 0.33 * k + ph * 2); } pts.attributes.position.needsUpdate = true;
            if (power !== shown) { shown = power; wake.color.setScalar(0.3 + 0.75 * power); halo.visible = power > 0.02; halo.material.opacity = power; }
        },
    };
}
