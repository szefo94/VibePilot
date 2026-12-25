/**
 * What there is to see of a hidden way where the place itself has nothing for it: a hole in the skirting board, light under a door. Drawn on
 * story pages only, from the first second on: whoever looks closely can wonder about it before it matters.
 *
 *   furnish(ways)   ways: route.js waysOut(place) with a `door`: { kind, at: [x, y above the floor, z], ry, glow }
 *       hole    an arched mouse hole in a wall · pit: a hole in the ground · slit: light under a door · whirl: water going round
 *       leak    floorboards broken through, with water shining and bubbling up from below
 *       smoke   a raft with a lantern on it, and a thread of smoke going up from it
 *       cloth   the corner of a tablecloth hanging down from above, with confetti under it and warm light behind it
 *       screen  a small television showing a game that nobody plays
 */
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { PUFF, RING, emit } from '../../effects/particles.js';
import { cushion } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { smooth as kit } from '../rooms/spaceKit.js';

const smooth = kit('storydoor'), DARK = 0x0a0808, WOOD = 0x8a6040;
const glowing = (geometry, color, opacity = 0.9) => { const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); m.userData.noHit = true; return m; };
const KINDS = {
    hole(glow) {
        const g = new THREE.Group(), arch = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(-w, h - w); s.absarc(0, h - w, w, Math.PI, 0, true); s.lineTo(w, 0); return new THREE.ShapeGeometry(s, 20); };
        const rim = new THREE.Mesh(arch(27, 68), new THREE.MeshStandardMaterial({ color: WOOD, roughness: 0.8 })), dark = glowing(arch(22, 62), DARK, 1), light = glowing(arch(14, 40), glow, 0.5); dark.material.depthWrite = true; rim.position.z = 0.6; dark.position.z = 1.2; light.position.z = 1.8; g.add(rim, dark, light);
        g.add(smooth('crumbs', () => Array.from({ length: 9 }, (_, i) => p(ball(1.4 + i % 3 * 0.6, 7), [0xe8c87a, 0xc8a058, 0xf0dca0][i % 3], Math.sin(i * 2.3) * 24, 1, 6 + (i * 7) % 26)))); return g;
    },
    pit(glow) { const g = new THREE.Group(), dark = glowing(new THREE.CircleGeometry(30, 32).rotateX(-Math.PI / 2), DARK, 1), light = glowing(new THREE.CircleGeometry(17, 28).rotateX(-Math.PI / 2), glow, 0.45); dark.position.y = 0.9; light.position.y = 1.3; dark.material.depthWrite = true; g.add(dark, light, smooth('rubble', () => Array.from({ length: 16 }, (_, i) => p(ball(3 + i % 4, 7), [0x8a6a44, 0x6a5034, 0xa88458][i % 3], Math.sin(i * 0.393) * (32 + i % 3 * 3), 1, Math.cos(i * 0.393) * (32 + i % 3 * 3), { sy: 0.6 })))); return g; },
    leak(glow) {
        const g = new THREE.Group(), edge = (r, k) => { const s = new THREE.Shape(); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, q = r * (1 + (i % 2 ? 0.16 : -0.1) * k + 0.06 * Math.sin(i * 2.7)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q * 1.12, Math.sin(a) * q); } return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); };
        const rim = new THREE.Mesh(edge(40, 1), new THREE.MeshStandardMaterial({ color: 0x4a2c16, roughness: 0.9 })), water = glowing(edge(33, 0.8), 0x0e4a5c, 1), light = glowing(edge(24, 0.5), glow, 0.55), core = glowing(edge(12, 0.4), 0xe8ffff, 0.5);
        rim.position.y = 0.7; water.position.y = 1.1; light.position.y = 1.5; core.position.y = 1.9; water.material.depthWrite = true; g.add(rim, water, light, core);
        g.add(smooth('splinters', () => Array.from({ length: 13 }, (_, i) => { const a = i / 13 * Math.PI * 2 + 0.2 * Math.sin(i * 5); return p(cushion(5 + i % 3 * 2, 2.2, 20 + i % 4 * 6, 0.6), [0xb4763c, 0xc98a4c, 0x9a6230][i % 3], Math.cos(a) * 42, 5 + i % 3 * 2, Math.sin(a) * 38, { ry: Math.PI / 2 - a, rx: -0.45 - i % 3 * 0.14 }); })));
        let next = 0; light.onBeforeRender = () => { const t = performance.now() / 1000, k = 1 + 0.07 * Math.sin(t * 2.1); light.scale.set(k, 1, 2 - k); core.scale.setScalar(1 + 0.25 * Math.sin(t * 1.3)); core.rotation.y = t * 0.3; if (t > next) { next = t + 0.16; const a = Math.random() * 6.283, q = Math.random() * 24; emit(RING, g.position.x + Math.cos(a) * q, g.position.y + 3, g.position.z + Math.sin(a) * q, { vy: 26, life: 1.3, s0: 1.6, s1: 3.4, color: [0.75, 0.97, 1], a: 0.8 }); } };
        return g;
    },
    slit(glow) { const g = new THREE.Group(), strip = glowing(new THREE.PlaneGeometry(210, 9), glow, 0.95), floor = glowing(new THREE.PlaneGeometry(210, 60).rotateX(-Math.PI / 2), glow, 0.22); strip.position.set(0, 5, 1); floor.position.set(0, 1.2, 31); g.add(strip, floor); return g; },
    whirl(glow) { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const r = glowing(new THREE.RingGeometry(8 + i * 9, 12.5 + i * 9, 40, 1, i * 1.3, 4.6).rotateX(-Math.PI / 2), glow, 0.95 - i * 0.12); r.position.y = 1 + i * 0.7; r.onBeforeRender = () => { r.rotation.y = performance.now() / (260 + i * 160); }; g.add(r); } return g; },
    smoke(glow) {
        const g = new THREE.Group(), light = glowing(new THREE.CircleGeometry(46, 32).rotateX(-Math.PI / 2), glow, 0.35), flame = glowing(new THREE.SphereGeometry(7, 14, 10), glow, 0.95); light.renderOrder = flame.renderOrder = 2; light.position.y = 1; flame.position.y = 26; flame.scale.y = 1.5;
        g.add(light, flame, smooth('raft', () => [...Array.from({ length: 6 }, (_, i) => p(cyl(6, 6, 74, 12), [0x7a5538, 0x8a6040, 0x6a4a32][i % 3], (i - 2.5) * 12, 4, 0, { rx: Math.PI / 2 })), ...[-24, 24].map(z => p(cushion(76, 4, 6, 1), 0xc8a878, 0, 10, z)), p(cyl(10, 11, 5, 16), 0x3a3440, 0, 14, 0), p(cyl(11, 9, 5, 16), 0x3a3440, 0, 40, 0), ...[0, 1, 2, 3].map(k => p(cyl(1, 1, 24, 6), 0x3a3440, Math.sin(k * 1.57) * 9, 27, Math.cos(k * 1.57) * 9))]));
        let next = 0; light.onBeforeRender = () => { const t = performance.now() / 1000; flame.scale.set(1 + 0.1 * Math.sin(t * 7), 1.5 + 0.2 * Math.sin(t * 11), 1); g.rotation.z = 0.03 * Math.sin(t * 0.9); if (t > next) { next = t + 0.35; emit(PUFF, g.position.x, g.position.y + 48, g.position.z, { vx: 4, vy: 26, life: 4, s0: 4, s1: 18, color: [0.62, 0.56, 0.56], a: 0.35 }); } }; return g;
    },
    cloth(glow) {
        const g = new THREE.Group(), n = 16, m = 12, pos = [], col = [], ix = [], W = 78, H = 210; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const v = j / m, u = i / n * 2 - 1, fold = Math.sin(u * 9 + v) * 5 * (0.4 + v), low = 12 + Math.abs(u) * 92, s = 0.8 + 0.2 * Math.cos(u * 9 + v), red = v > 0.86 && v < 0.94; pos.push(u * W * (1 - 0.1 * v), H - (H - low) * v, 9 + fold); col.push(...(red ? [0.62, 0.05, 0.04] : (i >> 1) + (j >> 1) & 1 ? [0.9, 0.84, 0.74] : [0.5, 0.66, 0.7]).map(k => k * s)); if (i < n && j < m) { const a = j * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(ix); geo.computeVertexNormals(); const sheet = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })); sheet.castShadow = true; sheet.userData.noHit = true;
        const back = glowing(new THREE.PlaneGeometry(190, 190), glow, 0.28), floor = glowing(new THREE.CircleGeometry(52, 32).rotateX(-Math.PI / 2), glow, 0.4); back.position.set(0, 95, 1); floor.position.set(0, 1.2, 40);
        g.add(sheet, back, floor, smooth('tabletop', () => [p(cushion(182, 9, 34, 2), WOOD, 0, H + 3, 10), ...[-60, 60].map(x => p(cushion(8, 34, 8, 2), 0x6a4630, x, H - 16, 4))]), smooth('confetti', () => [...Array.from({ length: 46 }, (_, i) => { const a = i * 2.4, r = 8 + i * 1.7; return p(cushion(5, 0.8, 4, 0.3), [0xd23f3a, 0x3a6fc0, 0x3f9a5c, 0xe8b440, 0xf08aa8][i % 5], Math.sin(a) * r, 1.4, 44 + Math.abs(Math.cos(a)) * r, { ry: i }); }), p(cushion(9, 8, 9, 1.4), 0xffffff, 30, 4, 52), p(cushion(9, 8, 9, 1.4), 0xffffff, 40, 4, 62, { ry: 0.6 })])); return g;
    },
    screen(glow) {
        const g = new THREE.Group(), pic = glowing(new THREE.PlaneGeometry(58, 40), glow, 0.95); pic.position.set(0, 46, 17.4);
        g.add(pic, smooth('tv', () => [p(cushion(76, 58, 32, 5), 0x3a3440, 0, 46, 0), p(cushion(50, 12, 28, 3), 0x5a4a3a, 0, 9, 0), p(cyl(3, 3, 4, 14), 0xffc040, 34, 34, 16.6, { rx: Math.PI / 2 }), p(cushion(26, 6, 14, 3), 0xc8ccd4, -8, 3, 40), p(ball(1.8, 8), 0xd83a4a, -2, 7, 40), p(ball(1.8, 8), 0x3a8ad8, -14, 7, 40)]));
        const bits = [[-16, 10], [-6, 10], [4, 10], [14, 10], [-11, 1], [9, 1], [-1, -12]]; for (const [x, y] of bits) { const b = glowing(new THREE.PlaneGeometry(5, 4), y < -5 ? 0xffffff : 0xff5a9a); b.position.set(x, 46 + y, 18); g.add(b); } return g;
    },
};
export function furnish(ways) {
    for (const { door } of ways) {
        if (!door) continue;
        const { kind, at, ry = 0, glow = 0xffd890 } = door, g = KINDS[kind](glow);
        g.position.set(at[0], groundLevel + at[1], at[2]); g.rotation.y = ry; scene.add(g);
    }
}
