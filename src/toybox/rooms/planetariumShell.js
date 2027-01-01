/**
 * The hall of the planetarium itself: the carpet, walnut up to the height of a child, the painted worlds above it, the dome with its sky and the town
 * on its horizon, the doors, the lamps along the wall.
 *
 *   buildShell(group, L, arena)   adds the surfaces to `group`, the rest to the lists of lookKit.js. In group.userData:
 *                                 `dome` the sky, which turns; `house(k)` switches on the k-th third of the house lights; `step(s)`, `shine(k)` the
 *                                 light of planetariumLight.js
 *   facing(L, a, y, r)            the placers (lookKit.js piece) of something on the wall at the angle `a`, its front to the middle
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { bake, profile } from '../../core/meshkit.js';
import { block, canvasTexture, glows, sheet } from '../../world/roomKit.js';
import { dark, house, lit, shine, stepLight } from './planetariumLight.js';
import { HALL, ROUND } from './planetariumMap.js';
import { BRIGHT, carpet, heavens, mural, skyAt, town, yarn } from './planetariumPaint.js';
import { ball, both, cushion, cyl, fine, hoop, lathe, n, rich, ringOf, rod } from './planetariumShapes.js';
import { piece, raw } from './lookKit.js';

const TAU = Math.PI * 2, { r: R, wall: H, lean: LEAN, top: TOP } = ROUND, lay = { rx: Math.PI / 2 };
const WALNUT = 0x6a452e, WALNUT2 = 0x5c3a26, DARKWOOD = 0x3f281c, BRASS = 0xb98a42, LEATHER = 0x2c5452, INK = 0x1c1e26, WHITE = 0xe8e0cc;
export const facing = (L, a, y = 0, r = R) => piece(L, Math.sin(a) * r, y, Math.cos(a) * r, { ry: a + Math.PI });

const DOME = [[R + 6, H - 6], [LEAN + 26, TOP - 20], [600, 690], [520, 780], [400, 850], [250, 896], [110, 915], [0, 920]];
/** Where the dome is at the angle a, t from the zenith to the rim, a little within it. */
const arc = DOME.map(([r, y], i) => (i ? Math.hypot(r - DOME[i - 1][0], y - DOME[i - 1][1]) : 0)).map((_, i, all) => all.slice(0, i + 1).reduce((a, b) => a + b, 0));
function onDome(a, t, k = 0.985) { const s = (1 - t) * arc.at(-1); let i = 1; while (i < arc.length - 1 && arc[i] < s) i++; const q = (s - arc[i - 1]) / (arc[i] - arc[i - 1]), r = DOME[i - 1][0] + (DOME[i][0] - DOME[i - 1][0]) * q, y = DOME[i - 1][1] + (DOME[i][1] - DOME[i - 1][1]) * q; return [Math.sin(a) * r * k, y - (1 - k) * 300, Math.cos(a) * r * k]; }

function sky(group, arena) {
    const g = lathe(DOME, 80), p = g.attributes.position, uv = g.attributes.uv, rows = DOME.length;
    for (let i = 0; i < p.count; i++) { const k = Math.floor(i / rows) / (p.count / rows - 1); uv.setXY(i, ...skyAt(k * TAU, 1 - arc[i % rows] / arc.at(-1))); }
    const dome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: heavens(), side: THREE.DoubleSide, fog: false })); dome.position.y = arena.floor; group.add(dome);
    // The brightest stars are points of their own: sharp at any distance, and they twinkle
    const at = [], look = [], tints = [[1, 0.95, 0.84], [0.78, 0.87, 1], [1, 0.82, 0.66]], list = rich ? BRIGHT : BRIGHT.filter((_, i) => i % 3 === 0); for (const [a, t, size, tint] of list) { at.push(...onDome(a, t)); look.push(...tints[tint % 3], size); }
    const stars = new THREE.BufferGeometry(), time = { value: 0 }; stars.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); stars.setAttribute('look', new THREE.Float32BufferAttribute(look, 4));
    const points = new THREE.Points(stars, new THREE.ShaderMaterial({
        uniforms: { uTime: time, uDim: { value: 1 }, uSize: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */`attribute vec4 look; uniform float uTime, uSize; varying vec3 vTint; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float w = 0.72 + 0.28 * sin(uTime * (1.3 + fract(position.x * 0.37) * 2.6) + position.z); vTint = look.rgb * w; gl_PointSize = max(2.0, look.w * uSize * (0.85 + 0.3 * w) * 700.0 / max(200.0, -mv.z)); }`,
        fragmentShader: /* glsl */`uniform float uDim; varying vec3 vTint; void main() { vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0, k = exp(-d * d * 9.0) * 1.3 + 0.35 * max(0.0, 1.0 - d) * max(0.0, 1.0 - 9.0 * min(abs(q.x), abs(q.y))); gl_FragColor = vec4(vTint * k * uDim, 1.0); }`,
    })); points.frustumCulled = false; points.onBeforeRender = renderer => { points.material.uniforms.uSize.value = renderer.getPixelRatio() * renderer.domElement.clientHeight / 720 || 1; }; dome.add(points);
    const roofs = new THREE.Mesh(new THREE.CylinderGeometry(R - 8, R - 8, 58, n(72), 1, true), new THREE.MeshBasicMaterial({ map: town(), transparent: true, side: THREE.BackSide, fog: false })); roofs.material.map.repeat.x = 2; roofs.position.y = arena.floor + H + 32; roofs.renderOrder = -2; group.add(roofs);
    return { dome, points, time, roofs };
}

function walls(group, L, arena) {
    const floor = sheet(1400, 1400, lit(new THREE.MeshLambertMaterial({ map: carpet() }), { pile: rich ? yarn() : null, key: 'floor' }), 0, 0, 0); group.add(floor);
    // The painting, brighter where the light of the cove falls on it from above and dark towards the panels
    const g = new THREE.CylinderGeometry(R + 2, R + 2, H - 110, n(80), 6, true), p = g.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const k = p.getY(i) / (H - 110) + 0.5, v = 0.66 + 0.2 * k + 0.3 * k ** 4; col.push(v, v * 0.98, v * 1.02); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const wall = new THREE.Mesh(g, lit(new THREE.MeshLambertMaterial({ map: mural(), vertexColors: true, side: THREE.BackSide }), { key: 'wall' })); wall.position.y = arena.floor + 110 + (H - 110) / 2; wall.receiveShadow = true; group.add(wall);
    // Panels of walnut, each with its frame, a rail of brass over them
    const door = a => Math.abs(Math.sin(a)) * R < 84, wide = TAU * R / 60; for (let i = 0; i < 60; i++) { const a = (i + 0.5) / 60 * TAU; if (door(a)) continue; const t = facing(L, a, 0, R - 1); t.w(block(wide + 1, 106, 7), i % 2 ? WALNUT : WALNUT2, 0, 55, 0); if (!rich) continue; t.w(block(wide - 16, 70, 4), i % 2 ? 0x74503a : 0x6c4832, 0, 58, 4); for (const y of [20, 96]) t.w(block(wide - 10, 4, 4), DARKWOOD, 0, y, 5.4); if (fine) both(s => t.w(block(3.4, 74, 4), DARKWOOD, s * (wide / 2 - 6.5), 58, 5.4)); }
    const round = (list, r, q, y, color, sides = 7, k = 96) => facing({ ...L, metal: list }, 0, y, 0).s(hoop(r, q, sides, k), color, 0, 0, 0, lay); round(L.metal, R - 5, 4, 111, BRASS); round(L.metal, R - 5, 2, 103, BRASS, 5); round(L.matt, R - 4, 7, 5, INK, 6);
    // The cornice under the dome: two mouldings, teeth between them, and the strip of light it hides
    round(L.metal, R - 6, 6, H - 4, BRASS, 8); round(L.wood, R - 4, 4, H - 20, DARKWOOD, 6); round(L.lamp, R - 1, 2.2, H - 13, 0x8a7fd8, 5); for (let i = 0; i < (rich ? 90 : 40); i++) { const a = i / (rich ? 90 : 40) * TAU; facing(L, a, H + 5, R - 9).w(block(rich ? 15 : 24, 9, 15), i % 2 ? WALNUT : DARKWOOD); }
}

/** Padded doors with brass studs and round windows, behind which the light of the cloakroom burns. */
function doors(group, L) {
    for (const a of [0, Math.PI]) {
        const t = facing(L, a, 0, R - 6); both(s => {
            t.m(cushion(63, 198, 9, 3), LEATHER, s * 32.4, 100, 0); for (let y = 0; y < 8; y++) for (let x = 0; x < 3; x++) { if (y > 4 && y < 7 && rich) continue; if (rich) { t.m(cushion(18, 21, 4, 2, 1.6), y % 2 ? 0x316060 : LEATHER, s * 32.4 + (x - 1) * 19, 20 + y * 23, 4); if (fine) t.s(ball(1.5, 7), BRASS, s * 32.4 + (x - 1) * 19 + 9.5, 31 + y * 23, 6.4); } }
            t.s(hoop(16, 3, 8, 30), BRASS, s * 32.4, 146, 7); t.l(cyl(15, 15, 2, 28), 0xe8b468, s * 32.4, 146, 5.4, lay); t.m(block(1.6, 30, 2), 0x4a3424, s * 32.4, 146, 7); t.m(block(30, 1.6, 2), 0x4a3424, s * 32.4, 146, 7);
            t.s(cushion(6, 46, 3, 1.4), BRASS, s * 9, 96, 6); t.s(rod([[s * 9, 78, 7], [s * 9, 82, 13], [s * 9, 110, 13], [s * 9, 114, 7]], 2.2, 14), 0xd8b46a); t.s(block(58, 15, 2), BRASS, s * 32.4, 12, 5.6);
            t.w(cushion(13, 216, 15, 3), DARKWOOD, s * 72, 108, 0); t.s(cushion(3, 206, 3, 1), BRASS, s * 66, 104, 8); });
        t.w(cushion(160, 13, 17, 3), DARKWOOD, 0, 213, 0); t.s(block(150, 2.4, 3), BRASS, 0, 205, 8);
        const sign = canvasTexture(256, 96, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#15955a'); g.addColorStop(1, '#0c6e42'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#eafff2'; c.lineWidth = 4; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#eafff2'; c.font = '700 44px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('WYJŚCIE', w / 2, 64); }); sign.colorSpace = THREE.NoColorSpace;
        t.m(cushion(102, 42, 12, 3), INK, 0, 242, -2); group.add(sheet(96, 36, new THREE.MeshBasicMaterial({ map: sign }), Math.sin(a) * (R - 13), 242, Math.cos(a) * (R - 13), { rx: 0, ry: a + Math.PI }));
        if (a) { t.s(hoop(25, 3, 8, 36), BRASS, 0, 294, 4); t.m(cyl(24, 24, 5, 30), WHITE, 0, 294, 1, lay); t.stick('clock', 46, 46, 0, 294, 4); }
        else if (rich) both(s => t.s(hoop(4, 1, 5, 14), BRASS, s * 60, 262, 2));
        // A fire extinguisher by its hook
        const e = facing(L, a + 0.158, 0, R - 15); e.p(lathe([[0, 28], [8, 28], [9, 31], [9, 66], [6, 74], [3, 77], [0, 77]], 20), 0xa8281e); e.p(cyl(2.4, 2.4, 9, 10), INK, 0, 80, 0); e.p(rod([[2, 82, 1], [11, 80, 3], [12, 60, 3], [10, 42, 3]], 1.5, 12, 6), INK); e.p(block(11, 2.4, 3), INK, 3, 85, 0, { rz: 0.3 }); e.m(block(9, 13, 0.6), WHITE, 0, 52, 8.8);
    }
}

/** Fifteen lamps on the wall, in three lots, dark until somebody finds the switches. */
function lamps(group, L, { dome, points, roofs }) {
    const lots = [0, 1, 2].map(k => { const parts = [], g = [], own = { ...L, lamp: parts }, b0 = HALL.switches[k][0]; for (let i = -2; i <= 2; i++) {
        const a = b0 + i * TAU / 15 + TAU / 30, x = Math.sin(a), z = Math.cos(a), t = facing(own, a, 300, R - 8); t.s(profile([[-5, -34], [5, -34], [12, 20], [0, 30], [-12, 20]], 4, 1.4), BRASS, 0, 0, 2); t.s(lathe([[0, -14], [5, -12], [9, -2], [13, 8], [14, 11], [11, 11], [0, 4]], 20), BRASS, 0, 0, 9, { sz: 0.8 }); t.s(ball(3.4, 10), BRASS, 0, -18, 9);
        for (const [j, w, h] of [[0, 9, 42], [-1, 8, 34], [1, 8, 34], [-2, 7, 25], [2, 7, 25]]) t.l(cushion(w, h, 7 - Math.abs(j), 2.6), j ? 0xf2e2bc : 0xffffff, j * 7.6, 10 + h / 2 - Math.abs(j), 8 - Math.abs(j), { rz: -j * 0.1 }); // petals of milk glass
        g.push({ at: [x * (R - 4), 352, z * (R - 4)], w: 420, h: 420, color: 0xffdca0, k: 0.55, ry: a + Math.PI }, { at: [x * 470, 6, z * 470], w: 620, h: 620, color: 0xffd8a0, k: 0.16, rx: -Math.PI / 2 }); }
        for (const o of parts) o.color = raw(o.color); const bulbs = new THREE.Mesh(bake(parts), new THREE.MeshBasicMaterial({ vertexColors: true, color: raw(0x3a3a4c) })), light = glows(g); light.visible = false; group.add(bulbs, light); return { bulbs, light }; }); let n3 = 0;
    dark(); group.userData.house = k => { lots[k].bulbs.material.color.copy(raw(0xfff0cc)); lots[k].light.visible = true; n3++; house(k); dome.material.color.setScalar(1 - 0.17 * n3); roofs.material.color.setScalar(1 - 0.1 * n3); points.material.uniforms.uDim.value = 1 - 0.27 * n3; };
}

export function buildShell(group, L, arena) {
    walls(group, L, arena); const heaven = sky(group, arena); doors(group, L); lamps(group, L, heaven);
    group.userData.dome = heaven.dome; group.userData.shine = shine; group.userData.step = s => { heaven.time.value += s; stepLight(s); };
    // What the orrery hangs from: a tube of brass out of the zenith, collars, the wheel with teeth that drives the arms
    const t = piece(L, 0, 0, 0); t.s(cyl(9, 9, 420, 20), BRASS, 0, 690, 0); t.s(lathe([[10, 0], [44, 2], [47, 6], [44, 11], [30, 16], [16, 22], [11, 34], [10, 34]], 36), BRASS, 0, 598, 0); t.s(lathe([[9, 0], [15, 2], [15, 8], [9, 10]], 24), 0xd8b46a, 0, 660, 0); t.s(lathe([[9, 0], [18, 3], [18, 12], [9, 16]], 24), 0xd8b46a, 0, 780, 0); t.s(lathe([[9, 0], [30, 8], [52, 30], [56, 40]], 32), BRASS, 0, 876, 0); t.s(cyl(37, 37, 5, 40), 0x8c6a34, 0, 590, 0);
    for (let i = 0; i < (rich ? 30 : 12); i++) { const a = i / (rich ? 30 : 12) * TAU; t.s(block(4.4, 5, 5), 0x8c6a34, Math.sin(a) * 38.6, 590, Math.cos(a) * 38.6, { ry: a }); } if (rich) { for (const [x, y] of ringOf(8, a => [Math.sin(a) * 22, Math.cos(a) * 22])) t.s(ball(2, 7), 0x5a4424, x, 608, y); }
}
