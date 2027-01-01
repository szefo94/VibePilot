/**
 * The little things of the living room that move or light up by themselves: fairy lights in the fort, the beam of the torch left on in it, the clock
 * that keeps the time, a shooting star over the town, dust in the lamp's light, what the television throws on the floor. None of them is solid and no
 * shot hits them; fortPlay.js steps them with the room.
 *
 *   fortThings(scene)   → { step(s, tv) }: `s` seconds of the mission, `tv` the mode of the television ('off', 'count', 'snow', 'face')
 *
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, part } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { glows, put, stream, tube } from '../../world/roomKit.js';
import { ball, cushion } from './atticClutter.js';
import { LIVING } from './fortMap.js';

const TAU = Math.PI * 2, F = groundLevel, INK = 0x2a2f4a, HUES = [0xffd27a, 0xff8f6a, 0x8fd0ff], GLOW = { count: [0.35, 0.75, 1], snow: [0.7, 0.75, 0.85], face: [1, 0.35, 0.28] };
const raw = c => new THREE.Color().setHex(c, THREE.LinearSRGBColorSpace), still = o => { o.userData.noHit = true; return o; };

export function fortThings(scene) {
    const root = new THREE.Group(), matt = kitMaterial({ flatShading: false, roughness: 0.7, metalness: 0 }); scene.add(root);
    const add = (parts, material = matt) => { for (const o of parts) if (typeof o.color === 'number') o.color = raw(o.color); const m = still(new THREE.Mesh(bake(parts), material)); root.add(m); return m; };
    // Fairy lights along the front edge of the quilt and down both its sides, in three circuits
    const bulbs = [[], [], []], halo = [[], [], []], wire = [], string = (at, n, k0) => { wire.push(put(tube(Array.from({ length: 41 }, (_, i) => at(i / 40)), 0.9, 80, 4), 0x2c4a34, 0, 0, 0)); for (let i = 0; i < n; i++) { const [x, y, z] = at((i + 0.5) / n), k = (i + k0) % 3; wire.push(put(new THREE.CylinderGeometry(1.7, 2, 4.4, 7), 0x2c4a34, x, y - 2.4, z)); bulbs[k].push(put(ball(3.4, 9), HUES[k], x, y - 7.6, z, { sy: 1.4 })); if ((i + k0) % 2) continue; for (const ry of [0, Math.PI / 2]) halo[k].push({ at: [x, y - 7.6, z], w: 48, h: 48, color: HUES[k], k: 0.42, ry }); } };
    string(u => [-226 + 452 * u, 321 - 15 * Math.abs(Math.sin(u * TAU * 1.5)), 181], 21, 0); for (const s of [-1, 1]) string(u => [s * 222, 292 - 34 * u - 11 * Math.abs(Math.sin(u * TAU)), 222 + 232 * u], 12, s + 1);
    add(wire); const lights = bulbs.map((list, i) => { const m = add(list, new THREE.MeshBasicMaterial({ vertexColors: true })), h = still(glows(halo[i])); root.add(h); return { m, h }; });
    // The torch on the floor shines at the sofa: a soft cone, brightest at the glass
    const cone = new THREE.CylinderGeometry(11, 62, 150, 28, 5, true).translate(0, -75, 0), p = cone.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = 0.2 * (1 + p.getY(i) / 150) ** 1.7; col.set([k, k * 0.86, k * 0.56], i * 3); } cone.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const light = { vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }, beam = still(new THREE.Mesh(cone, new THREE.MeshBasicMaterial(light))); beam.position.set(60 + Math.sin(2.5) * 36, F + 8.6, 270 + Math.cos(2.5) * 36); beam.rotation.set(-Math.PI / 2, 2.5, 0, 'YXZ'); beam.renderOrder = 2; root.add(beam);
    // The clock between the posters
    const hand = (w, h, d, z, c = INK) => { const m = add([part(cushion(w, h, 1.4, 0.5), c, { y: h / 2 - d }), part(ball(w * 0.9, 8), c, { sz: 0.4 })]); m.position.set(0, F + 512, -LIVING.z + z); return m; }, hour = hand(3.6, 21, 4, 10), minute = hand(2.6, 31, 5, 11.4), second = hand(1.1, 36, 8, 12.6, 0xd2503f);
    // A shooting star behind the window
    const trail = new THREE.PlaneGeometry(210, 7, 12, 1), q = trail.attributes.position, fade = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) { const k = ((q.getX(i) + 105) / 210) ** 2; q.setY(i, q.getY(i) * k); fade.fill(k, i * 3, i * 3 + 3); } trail.setAttribute('color', new THREE.BufferAttribute(fade, 3));
    const comet = still(new THREE.Mesh(trail, new THREE.MeshBasicMaterial({ ...light, color: 0xe8f2ff }))); comet.rotation.set(0, Math.PI, -0.42, 'YXZ'); comet.visible = false; root.add(comet);
    // Dust round the lamp in the corner; the television's light on what is before it
    const n = { high: 90, medium: 60 }[quality().name] ?? 24, r = stream(88), seeds = Array.from({ length: n }, () => [r(-150, 190), r(-250, 70), r(-190, 80), r(0, TAU), r(0.4, 1.2)]), pts = new THREE.BufferGeometry(), at = new Float32Array(n * 3); pts.setAttribute('position', new THREE.BufferAttribute(at, 3)); pts.boundingSphere = new THREE.Sphere(new THREE.Vector3(-480, F + 330, 380), 320);
    root.add(still(new THREE.Points(pts, new THREE.PointsMaterial({ color: 0xffdca0, size: 1.7, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))));
    const screen = still(glows([{ at: [-22, 202, -412], w: 330, h: 270, color: 0xffffff, k: 0.3 }, { at: [-22, 3.8, -330], w: 520, h: 300, color: 0xffffff, k: 0.34, rx: -Math.PI / 2 }, { at: [-22, 119.6, -430], w: 300, h: 60, color: 0xffffff, k: 0.4, rx: -Math.PI / 2 }])); root.add(screen);
    let t = 0, was = -1;
    return {
        step(s, tv) {
            t += s; const now = Math.floor(Date.now() / 1000); if (now !== was) { was = now; const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; second.rotation.z = -d.getSeconds() / 60 * TAU; minute.rotation.z = -m / 60 * TAU; hour.rotation.z = -(d.getHours() % 12 + m / 60) / 12 * TAU; }
            lights.forEach(({ m, h }, i) => { const k = 0.72 + 0.28 * Math.sin(t * 1.5 + i * TAU / 3); m.material.color.setScalar(k); h.material.opacity = k; });
            const f = (t % 11) / 0.9; comet.visible = f < 1; if (comet.visible) { const k = Math.floor(t / 11) % 3; comet.position.set(190 - k * 130 - 330 * f, F + 640 - k * 34 - 147 * f, LIVING.z + 540); comet.material.opacity = Math.sin(f * Math.PI); }
            for (let i = 0; i < n; i++) { const [a, b, c, ph, k] = seeds[i]; at[i * 3] = -545 + a + 12 * Math.sin(t * 0.3 * k + ph); at[i * 3 + 1] = F + 440 + ((b + 250 + t * 4 * k) % 320) - 250; at[i * 3 + 2] = 430 + c + 12 * Math.sin(t * 0.24 * k + ph * 2); } pts.attributes.position.needsUpdate = true;
            const glow = GLOW[tv]; screen.visible = !!glow; if (glow) screen.material.color.setRGB(...glow).multiplyScalar(tv === 'snow' ? 0.75 + 0.25 * Math.sin(t * 31) * Math.sin(t * 17) : 0.92 + 0.08 * Math.sin(t * 9));
        },
    };
}
