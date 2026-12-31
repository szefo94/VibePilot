/**
 * What is thrown in an arc, and the ring on the ground that says where it will come down.
 *
 *   warn(x, z, r, time, color, y, tilt)   a ring that fills up in `time` frames, on the ground or so high on a slope
 *   lob(mesh, from, to, o)         a mesh of the caller's, `o.time` frames long, `o.up` higher in the middle; o.land(x, z) when it comes down,
 *                                  o.meets(p) true: it was stopped on the way; o.gone(mesh) when it has left the scene, for whoever keeps spares
 *   stepLobs(dt), clearLobs()
 */
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';

const rings = [], shots = [];
export function warn(x, z, r, time, color = 0xff5a3a, y = 0, tilt = 0) {
    const make = (a, b, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, depthTest: false })); m.position.set(x, groundLevel + y + 3, z); m.scale.setScalar(r); m.rotation.x = tilt; m.renderOrder = 5; m.userData.noHit = true; scene.add(m); return m; };
    rings.push({ out: make(0.9, 1, 0.95), fill: make(0, 1, 0.3), t: 0, time, r });
}
export function lob(m, from, to, { time = 40, up = 40, land = null, meets = null, gone = null } = {}) { m.visible = true; m.position.copy(from); scene.add(m); shots.push({ m, from: from.clone(), to: to.clone(), t: 0, time, up, land, meets, gone }); }
const drop = i => { const [o] = shots.splice(i, 1); o.m.visible = false; scene.remove(o.m); o.gone?.(o.m); };
export function stepLobs(dt) {
    for (let i = rings.length - 1; i >= 0; i--) { const o = rings[i]; o.t += dt; o.fill.scale.setScalar(Math.max(0.01, o.r * Math.min(1, o.t / o.time))); if (o.t >= o.time) { scene.remove(o.out, o.fill); rings.splice(i, 1); } }
    for (let i = shots.length - 1; i >= 0; i--) { const o = shots[i]; o.t += dt; const k = Math.min(1, o.t / o.time); o.m.position.lerpVectors(o.from, o.to, k).y += o.up * 4 * k * (1 - k); o.m.rotation.x += 0.2 * dt; if (o.meets?.(o.m.position)) { drop(i); continue; } if (k >= 1) { const { x, z } = o.to; drop(i); o.land?.(x, z); } }
}
export function clearLobs() { for (const o of rings.splice(0)) scene.remove(o.out, o.fill); while (shots.length) drop(shots.length - 1); }
