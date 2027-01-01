/**
 * The World Tree, and the root of it that spans the second pass: strands of bark with light running up between them, roots as thick as houses, a
 * crown of leaves that shine by themselves, lamps of dew. Its measures are in raidMap.js (TREE, ROOTS, archOf).
 *
 *   buildTree(group)     all of it. It is seen from the other end of the valley, so it has less fog than the land
 * Nothing three.js is built when this module loads.
 */
import { part } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { inside, put, stream } from '../../world/roomKit.js';
import { grained, limb, sheets, thin, uTime, weld } from './raidKit.js';
import { leafy, lump, many, plant } from './raidLand.js';
import { PASSES, ROOTS, TREE, archOf, rootAt } from './raidMap.js';
import { lathe } from './planetariumShapes.js';

const TAU = Math.PI * 2, BARK = 0x9c8e98, BARK2 = 0x766a7c, PALE = 0xb4a8ac;
const strand = (pts, radii, k, sides) => grained(limb(pts, radii, k, sides), 210);

/** Shines by itself, and the light runs up it. */
const shining = () => thin(new THREE.MeshBasicMaterial({ vertexColors: true }), 0.15, s => {
    s.uniforms.uTime = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHigh = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying float vHigh;').replace('#include <opaque_fragment>', 'outgoingLight *= 0.72 + 0.42 * pow(0.5 + 0.5 * sin(vHigh * 0.014 - uTime * 1.3), 3.0);\n#include <opaque_fragment>');
}, 'vein');

export function buildTree(group) {
    const [x, z] = TREE.at, Y = TREE.foot, R = TREE.r, H = TREE.high - Y, r = stream(71), wood = [], lit = [], at = inside(wood, x, Y, z), leaves = [], lamps = [], rich = quality().detail;
    // The trunk: plaited out of many strands
    at(lathe([[R + 66, -20], [R + 20, 60], [R - 10, 190], [R - 22, 480], [R - 18, H * 0.9], [R + 6, H * 1.12], [R - 40, H * 1.45]], 30), 0x544a5c);
    for (let k = 0; k < 15; k++) {
        const a0 = k / 15 * TAU, q0 = 21 + 7 * (k % 3), pts = Array.from({ length: 13 }, (_, i) => { const u = i / 12, a = a0 + u * 2.1 + 0.12 * Math.sin(i * 2 + k), q = (R - 14) * (1 + 0.5 * (1 - u) ** 5) + 8; return [Math.sin(a) * q, -20 + u * H * 1.3, Math.cos(a) * q]; });
        at(strand(pts, [q0 * 1.5, q0 * 1.1, q0 * 0.95, q0 * 1.08, q0 * 0.9, q0 * 1.05, q0 * 0.8], 34, 9), [BARK, PALE, BARK2][k % 3]);
        if (rich && k % 2) at(strand(pts.map(([u, y, w], i) => { const a = Math.atan2(u, w) + 0.1 * Math.sin(i * 1.3), q = Math.hypot(u, w) + q0 * 0.8; return [Math.sin(a) * q, y + 10, Math.cos(a) * q]; }), [9, 6, 8, 5, 7, 4], 30, 5), BARK2); // a creeper on it
        if (k % 2 === 0) lit.push(put(limb(pts.map(([u, y, w]) => { const a = Math.atan2(u, w) + 0.21, q = Math.hypot(u, w) + 3; return [Math.sin(a) * q, y, Math.cos(a) * q]; }), [7, 4, 5, 3, 4.4, 2.4], 34, 5), k % 4 ? 0x7af0e0 : 0xb8ffd8, x, Y, z));
    }
    for (const [i, o] of ROOTS.entries()) {
        const pts = Array.from({ length: 13 }, (_, k) => rootAt(o, k / 12)), walk = (turn, far, lift = 1) => pts.map(([a, y, b, w], k) => [a + Math.sin(k * 0.8 + turn) * w * far, y + Math.cos(k * 0.8 + turn * 2) * w * far * 0.8 * lift, b + Math.cos(k * 0.8 + turn) * w * far]);
        wood.push(put(strand(pts.map(([a, y, b]) => [a, y, b]), pts.map(q => q[3]), 26, 11), [BARK, PALE][i % 2], 0, 0, 0)); for (const s of [-1, 1]) wood.push(put(strand(walk(s, 0.7), [o.w * 0.34, o.w * 0.26, o.w * 0.2, o.w * 0.1], 22, 7), BARK2, 0, 0, 0)); if (rich) wood.push(put(strand(walk(2.6, 0.82), [o.w * 0.18, o.w * 0.12, o.w * 0.14, o.w * 0.05], 22, 5), PALE, 0, 0, 0));
        if (i < 6) lit.push(put(limb(walk(0.5, 0.9).slice(0, 10), [3.4, 2.4, 2.8, 0.1], 22, 4), 0x6ae8d8, 0, 0, 0));
    }
    // The branches, and on them clouds of leaves that shine by themselves
    const wide = TREE.wide, crown = TREE.top - Y, tones = [0x4fb49c, 0x6cc89c, 0x3f96a2, 0x9adca0, 0x5aa0c4];
    for (let k = 0; k < 19; k++) {
        const a = k * 2.4, l = r(0.55, 1) * wide * 0.86, up = r(50, 260), y = H * 0.84 + k * 17, s = Math.sin(a), c = Math.cos(a), w = 46 - k * 0.9, pts = [[s * 60, y - 120, c * 60], [s * l * 0.36, y - 10, c * l * 0.36], [s * l * 0.7, y + up * 0.55, c * l * 0.7], [s * l, y + up, c * l]]; at(strand(pts, [w, w * 0.72, w * 0.5, w * 0.16], 14, 8), k % 2 ? BARK : BARK2);
        if (rich) for (const q of [-1, 1]) { const b = a + q * 0.34; at(strand([[s * l * 0.42, y, c * l * 0.42], [Math.sin(b) * l * 0.66, y + up * 0.5 + 40, Math.cos(b) * l * 0.66], [Math.sin(b) * l * 0.94, y + up * 0.7 + 90, Math.cos(b) * l * 0.94]], [w * 0.5, w * 0.34, w * 0.1], 8, 6), BARK2); }
        for (let j = 0; j < 17; j++) { const q = r(0.42, 1.12), d = r(0, 160), b = r(0, TAU); leaves.push([x + s * l * q + Math.sin(b) * d, Y + y + up * q + r(-30, 110), z + c * l * q + Math.cos(b) * d, r(0, TAU), r(58, 118), r(32, 62), r(58, 118), tones[j % 5]]); }
        for (let j = 0; j < 7; j++) { const q = r(0.4, 1), len = r(60, 230), u = [s * l * q, y + up * q - 14, c * l * q]; at(new THREE.CylinderGeometry(1.4, 1.4, len, 3, 1, true), 0x4a7a6c, u[0], u[1] - len / 2, u[2]); lamps.push([x + u[0], Y + u[1] - len, z + u[2], 0, 11, 14, 11, j % 2 ? 0xfff0a0 : 0x9affe8]); }
    }
    for (let k = 0; k < 120; k++) { const a = r(0, TAU), d = wide * 0.8 * Math.sqrt(r(0, 1)); leaves.push([x + Math.sin(a) * d, Y + crown - 190 + 230 * Math.sqrt(1 - (d / wide) ** 2) + r(-60, 30), z + Math.cos(a) * d, r(0, TAU), r(76, 140), r(40, 74), r(76, 140), [0x6cc89c, 0x9adca0, 0xb4e8a8, 0x5ab8b8][k % 4]]); }
    const puff = plant(), few = { high: 15, medium: 11 }[quality().name] ?? 7; puff.solid('mass', lump(new THREE.IcosahedronGeometry(0.84, 0), 0.5, 0.25), 0xffffff, y => 0.52 + 0.3 * (y + 1), 1); puff.crown('leaf', stream(5), 0, 0, 0, 0.86, 0.9, 0.86, few, 0.86 * Math.sqrt(15 / few), 0.5);
    const top = many(group, puff.done(), leafy({ glow: '(vec3(0.34, 0.66, 0.62) + 0.4 * vColor.g)', fog: 0.22 }), leaves); top.castShadow = top.receiveShadow = false;
    const bulbs = many(group, new THREE.IcosahedronGeometry(1, rich ? 1 : 0), thin(new THREE.MeshBasicMaterial(), 0.15), lamps); bulbs.castShadow = bulbs.receiveShadow = false;
    // The light they all want, in a hollow of the trunk
    lit.push(put(new THREE.OctahedronGeometry(46, rich ? 1 : 0).scale(0.7, 1.7, 0.7), 0xeafff0, x, TREE.high, z + R + 36)); for (const s of [-1, 1]) at(strand([[s * 52, H - 130, R - 24], [s * 62, H - 20, R + 26], [s * 34, H + 76, R + 46], [-s * 12, H + 122, R + 34]], [15, 11, 8, 4], 16, 8), s > 0 ? PALE : BARK);
    // The root over the second pass
    const arch = archOf(PASSES[1]), over = arch.map(([a, y, b]) => [a, y, b]); wood.push(put(strand(over, arch.map(q => q[3] * 0.98), 40, 12), BARK, 0, 0, 0));
    for (const [turn, w, c] of [[0, 17, BARK2], [2.2, 12, PALE], [4.1, 9, BARK2]].slice(0, rich ? 3 : 1)) wood.push(put(strand(arch.map(([a, y, b, q], k) => [a, y + q * 0.84 * Math.sin(k * 0.6 + turn), b + q * 0.9 * Math.cos(k * 0.6 + turn)]), [w * 1.3, w, w * 0.7, w, w * 1.3], 44, 6), c, 0, 0, 0));
    lit.push(put(limb(arch.map(([a, y, b, q], k) => [a, y + q * 0.96 * Math.sin(k * 0.6 + 1.1), b + q * 0.98 * Math.cos(k * 0.6 + 1.1)]), [3, 2, 3], 44, 4), 0x6ae8d8, 0, 0, 0));
    for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const q = arch[10 + s * (k + 1)], l = 24 + 17 * ((k * 5) % 4); wood.push(put(new THREE.CylinderGeometry(0.8, 0.8, l, 3, 1, true), 0x4a7a6c, q[0], q[1] - q[3] - l / 2 + 6, q[2])); lit.push(put(new THREE.IcosahedronGeometry(5, 1), k % 2 ? 0xfff0a0 : 0x9affe8, q[0], q[1] - q[3] - l + 2, q[2])); }
    const bark = thin(new THREE.MeshLambertMaterial({ vertexColors: true, map: sheets.bark() }), 0.22, s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= texture2D(map, vMapUv).rgb * (0.62 + 0.5 * texture2D(map, vMapUv * 0.31 + 0.2).r);'); }, 'bark');
    const trunk = new THREE.Mesh(weld({ wood: wood.map(o => part(o.geo, o.color, o.t)) }, { shade: 1, scale: 2.3 }), bark); trunk.castShadow = trunk.receiveShadow = true; group.add(trunk, new THREE.Mesh(weld({ plain: lit }, { shade: 1 }), shining()));
}
