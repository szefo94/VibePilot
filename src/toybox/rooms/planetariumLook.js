/**
 * The planetarium: a round hall with rows of velvet seats, posters, a lecturer's desk and showcases under a dome full of stars. The hall itself is in
 * planetariumShell.js, what stands about in planetariumClutter.js, what moves in the mission in planetariumModels.js, the light in planetariumLight.js;
 * the solids and the measures all of them follow are in planetariumMap.js.
 *
 *   buildPlanetarium   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom. In group.userData:
 *                      `dome` the painted sky, which turns; `house(k)` switches on the k-th third of the house lights; `shine(k)`, `step(s)`: the
 *                      Sun's light on everything, and what goes on by itself
 *
 * The seats are one seat drawn many times over. How fine everything is follows the graphics level (planetariumShapes.js). Every y is measured from
 * the floor. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { kitMaterial, profile } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { block, contactShadows, glows, groundShade } from '../../world/roomKit.js';
import { capture, shiny } from './bathroomShine.js';
import { bakeGrain } from './grainKit.js';
import { halves, lists, pictures, piece, plainly, slim } from './lookKit.js';
import { clutter } from './planetariumClutter.js';
import { lit } from './planetariumLight.js';
import { HALL, PLANETARIUM, ROUND, gangway } from './planetariumMap.js';
import { PICS, felt, walnut } from './planetariumPaint.js';
import { ball, both, cushion, cyl, fine, hoop, rich } from './planetariumShapes.js';
import { buildShell, facing } from './planetariumShell.js';

const TAU = Math.PI * 2, F = groundLevel, lay = { rx: Math.PI / 2 }, VELVET = 0x8e2433, VELVET2 = 0x7a1c2c, PIPING = 0xa5733a, OAK = 0x6b442e, IRON = 0x24262e, BRASS = 0xb98a42, WHITE = 0xe6e0d2, CARPET = 0x2e2a55, RED = 0xa8382c;
const WIDE = 43; // a seat as it is modelled; each row has a width of its own

/** A padded slab w × h × d, its front face (+z) swollen in `k` channels side by side. */
function quilt(w, h, d, k, deep) {
    const g = new THREE.BoxGeometry(w, h, d, k * 4, 4, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) { const u = (p.getX(i) / w + 0.5) * k, v = Math.abs(p.getY(i) / h) * 2; p.setZ(i, d / 2 - deep + deep * Math.sqrt(Math.abs(Math.sin(u * Math.PI))) * (1 - v ** 6)); }
    g.computeVertexNormals(); return g;
}
/** One seat, its foot at the origin, looking to +z: what is velvet, and what is wood and iron. */
function seat() {
    const L = lists(), t = piece(L, 0, 0, 0), w = WIDE - 9, back = { rx: -0.28 }, at = (y, z) => [57 + y * Math.cos(0.28) + z * Math.sin(0.28), -15 - y * Math.sin(0.28) + z * Math.cos(0.28)];
    t.m(rich ? quilt(w, 37, 13, 1, 4.4) : block(w, 13, 37), VELVET, 0, 31, 6, { rx: rich ? -Math.PI / 2 : 0 }); if (fine) t.p(block(w + 0.6, 1.6, 37.6), PIPING, 0, 27, 6);
    if (rich) { { const [y, z] = at(-5, 0.6); t.m(quilt(w, 42, 12, fine ? 4 : 3, 5), VELVET, 0, y, z, back); } const [y, z] = at(20, 1.6); t.m(cushion(w + 1, 13, 13, 5.4), VELVET2, 0, y, z, back); } else { const [y, z] = at(0, 0); t.m(block(w, 52, 12), VELVET, 0, y, z, back); }
    { const [y, z] = at(-3, -7); t.w(block(w + 2, 50, 3), OAK, 0, y, z, back); }
    both(s => { const x = s * (WIDE / 2 - 3); t.w(cushion(6.4, 5, 38, 2.2), OAK, x, 45, 2); t.p(rich ? profile([[-9, 0], [9, 0], [5, 5], [3.4, 26], [12, 41], [-13, 41], [-3.4, 26], [-5, 5]], 3, 0.8) : block(3.6, 42, 9), IRON, x, 1, 0, rich ? { ry: Math.PI / 2 } : { x: 0 }); if (fine) t.s(cyl(2.2, 2.2, 1.4, 12), BRASS, x, 45, 21.2, lay); });
    if (rich) { const [y, z] = at(19, -9); t.s(cyl(4, 4, 1.4, 16), BRASS, 0, y, z, { rx: Math.PI / 2 - 0.28 }); }
    return [L.matt, [...L.wood, ...L.paint, ...L.metal]].map((parts, i) => { const g = groundShade(bakeGrain(plainly(parts), 26), 40, 0.5).translate(0, -F, 0); if (i) g.deleteAttribute('uv'); return slim(g); });
}
/** Velvet: it is brightest where one looks along it. */
function velvet() {
    const m = lit(new THREE.MeshLambertMaterial({ map: felt(), vertexColors: true }), { key: 'velvet' }), before = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => { before(shader, renderer); shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', '{ float nap = 1.0 - abs(dot(normal, normalize(vViewPosition))); outgoingLight *= 0.8 + 1.5 * nap * nap * nap; }\n#include <opaque_fragment>'); };
    return m;
}
function seats(group, L) {
    const { rows, seats: count } = HALL, [plush, frame] = seat(), plushy = velvet(), iron = lit(kitMaterial({ flatShading: false, roughness: 0.42, metalness: 0.05 }), { key: 'seat' }), blocks = [[], [], [], []], e = new THREE.Euler(), q = new THREE.Quaternion();
    rows.forEach(([r, y], k) => { for (let i = 0; i < count; i++) if (!gangway(i)) {
        const a = (i + 0.5) / count * TAU, many = k ? 3 : 2, span = 2 * r * Math.tan(Math.PI / count), w = span / many;
        if (y) { const t = piece(L, Math.sin(a) * (r + 6), 0, Math.cos(a) * (r + 6), { ry: a + Math.PI }); t.m(block(span + 6, y, 92), CARPET, 0, y / 2, 0); t.s(block(span + 1, 1.6, 4), BRASS, 0, y, 44.6); t.l(block(span - 8, 1.2, 0.8), 0xc88a44, 0, y - 3.4, 46.2); }
        for (let j = 0; j < many; j++) { const u = (j - (many - 1) / 2) * w; q.setFromEuler(e.set(0, a + Math.PI, 0)); blocks[Math.floor(i / 6)].push({ m: new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(a) * (r + 23) + Math.cos(a) * u, F + y, Math.cos(a) * (r + 23) - Math.sin(a) * u), q, new THREE.Vector3(w / WIDE, 1, 1)), tone: 0.86 + 0.2 * Math.abs(Math.sin(i * 7.3 + j * 3.1 + k)) }); }
    } });
    const c = new THREE.Color(); for (const list of blocks) for (const [g, m] of [[plush, plushy], [frame, iron]]) { const mesh = new THREE.InstancedMesh(g, m, list.length); list.forEach((o, i) => { mesh.setMatrixAt(i, o.m); mesh.setColorAt(i, c.setScalar(o.tone)); }); mesh.receiveShadow = true; mesh.castShadow = m === plushy; mesh.computeBoundingSphere(); group.add(mesh); }
    // Lamps sunk into the floor along the gangways
    const lights = []; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { const a = i / 4 * TAU, r = 340 + j * 84, x = Math.sin(a) * r + Math.cos(a) * s * 41, z = Math.cos(a) * r - Math.sin(a) * s * 41, t = piece(L, x, 0, z); t.s(hoop(4.6, 1.1, 5, 18), BRASS, 0, 0.8, 0, lay); t.l(ball(4, 12), 0xffd890, 0, 0.6, 0, { sy: 0.4 }); lights.push({ at: [x, 1.2, z], w: 74, h: 74, color: 0xffb050, k: 0.3, rx: -Math.PI / 2 }); }
    return lights;
}

function about(L) {
    const { r: R } = ROUND;
    for (const [a, y] of HALL.switches) { const t = facing(L, a, y, R - 6); t.s(cushion(54, 76, 5, 3), BRASS, 0, 0, 0); t.p(cushion(46, 68, 9, 4), WHITE, 0, 0, 1); t.p(block(28, 44, 4), IRON, 0, 2, 5); t.p(cushion(22, 36, 11, 4), 0xf4efe0, 0, 2, 6, { rx: -0.2 }); t.p(ball(5, 14), RED, 0, 29, 6); t.l(ball(2.6, 10), 0xff7a5a, 0, 29, 9.4); if (rich) for (const s of [-1, 1]) for (const q of [-1, 1]) t.s(ball(2, 8), BRASS, s * 18, q * 29, 5.6, { sz: 0.5 }); }
    ['solar', 'moon', 'cosmonaut', 'signs'].forEach((name, i) => {
        const a = [0.733, 2.41, 4.503, 5.34][i], t = facing(L, a, 235, R - 5); t.w(block(134, 176, 4), 0x2c1e18, 0, 0, -1); t.stick(name, 126, 168, 0, 0, 1.6); both(s => { t.w(cushion(9, 186, 9, 3), 0x4a3022, s * 67, 0, 1); t.w(cushion(144, 9, 9, 3), 0x4a3022, 0, s * 89, 1); t.s(block(2, 170, 3), BRASS, s * 61.6, 0, 3.4); t.s(block(124, 2, 3), BRASS, 0, s * 83.6, 3.4); });
        t.s(cyl(2, 2, 15, 9), BRASS, 0, 97, 5, { rx: 0.9 }); t.s(cyl(3.6, 3.6, 62, 14), BRASS, 0, 101, 11, { rz: Math.PI / 2 }); t.l(block(56, 1.6, 4), 0xffeec8, 0, 97.6, 11);
    });
}

export const buildPlanetarium = arena => {
    const group = new THREE.Group(), L = lists(), { r: R } = ROUND; group.name = 'toybox:planetarium'; group.userData.floor = arena.floor;
    buildShell(group, L, arena); const low = seats(group, L); about(L); clutter(L);
    const sides = { side: THREE.DoubleSide }, plain = map => { map.colorSpace = THREE.NoColorSpace; return map; }, kit = o => kitMaterial({ flatShading: false, ...sides, ...o });
    group.add(...halves(L.wood, lit(new THREE.MeshLambertMaterial({ map: plain(walnut()), vertexColors: true, ...sides }), { key: 'wood' }), 120), ...halves(L.matt, lit(new THREE.MeshLambertMaterial({ map: felt(), vertexColors: true, ...sides }), { key: 'matt' }), 44),
        ...halves(L.paint, lit(shiny(kit({ roughness: 0.34, metalness: 0 }), 0.4), { key: 'paint' }), 1), ...halves(L.metal, lit(shiny(kit({ roughness: 0.3, metalness: quality().detail ? 0.6 : 0.15 }), 1.5), { key: 'metal' }), 1));
    const glass = halves(L.glass, shiny(kit({ roughness: 0.06, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false }), 0.9), 1, false), lamp = new THREE.MeshBasicMaterial({ vertexColors: true }); for (const m of glass) m.renderOrder = 3;
    const flat = pictures(L.flat, PICS); lit(flat.material, { key: 'flat' }); group.add(...glass, ...halves(L.lamp, lamp, 1, false), flat, contactShadows(arena.solids.filter(s => !/^(wall|dome|row)/.test(s.id))));
    // Light that lies on things: under the picture lamps, on the desk, on the stone in its case, on the floor by the doors, round the rim of the dome
    group.add(glows([...low, ...[0.733, 2.41, 4.503, 5.34].map(a => ({ at: [Math.sin(a) * (R - 9), 268, Math.cos(a) * (R - 9)], w: 210, h: 210, color: 0xffcf90, k: 0.42, ry: a + Math.PI })), { at: [540, 120, 344], w: 150, h: 150, color: 0xbfe4ff, k: 0.3, ry: Math.atan2(-540, -344) }, ...[1, -1].flatMap(s => [{ at: [0, 1.4, s * 640], w: 260, h: 150, color: 0x40e090, k: 0.3, rx: -Math.PI / 2 }, { at: [0, 242, s * (R - 14)], w: 220, h: 130, color: 0x40e090, k: 0.25, ry: s > 0 ? Math.PI : 0 }, { at: [0, 1.6, s * 610], w: 180, h: 230, color: 0xffb060, k: 0.14, rx: -Math.PI / 2 }]), { at: [HALL.desk[0] + 36, 92, HALL.desk[1] - 18], w: 110, h: 80, color: 0xffd890, k: 0.6, rx: -Math.PI / 2 }, { at: [0, 1, 0], w: 700, h: 700, color: 0x8a90ff, k: 0.12, rx: -Math.PI / 2 }]));
    capture(group, PLANETARIUM.sky, [lamp], [], { from: [0, 300, 0], sharp: false });
    return { group, blades: null };
};
