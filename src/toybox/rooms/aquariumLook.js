/**
 * The aquarium from inside: the gravel, the air hose and the printed reef on the back. What stands on the gravel is in aquariumThings.js, what grows in
 * aquariumPlants.js, the surface and the glass in aquariumWater.js, what moves in the mission in aquariumModels.js, the living room beyond the glass in
 * aquariumHome.js; the solids and the measures all follow are in aquariumMap.js.
 *
 *   buildAquarium   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   hoseCurve()     the air hose's way as a curve
 *
 * Every y is measured from the gravel. Nothing three.js is built when this module loads.
 */
import { bake } from '../../core/meshkit.js';
import { contactShadows, noise, put, stream, surface } from '../../world/roomKit.js';
import { buildHome } from './aquariumHome.js';
import { FLOOR, halves, lists, ware } from './aquariumKit.js';
import { AQUA } from './aquariumMap.js';
import { PEBBLES, PICS, WARE, reef, strip } from './aquariumPaint.js';
import { plants, shade } from './aquariumPlants.js';
import { things } from './aquariumThings.js';
import { surfaceOf } from './aquariumWater.js';
import { F, level, soak, torus } from './deepKit.js';
import { pictures } from './lookKit.js';

const { x: X, z: Z } = AQUA;
export const hoseCurve = () => new THREE.CatmullRomCurve3(AQUA.hose.map(([x, y, z]) => new THREE.Vector3(x, F + y, z)), false, 'centripetal');

function gravel(group, L) {
    const { cut, many } = level(), n = Math.round(104 * cut), m = Math.round(60 * cut), P = [], C = [], U = [], I = [], a = new THREE.Color(), b = new THREE.Color(), size = WARE.gravel.size;
    // Darker under plants and round the foot of everything; in places a drift of paler sand-coloured stones
    const feet = [[...AQUA.castle, 205], [AQUA.cave[0] - 98, AQUA.cave[1], 52], [AQUA.cave[0] + 98, AQUA.cave[1], 54], [...AQUA.jug, 50], [...AQUA.jet, 44], [AQUA.root[0] - 150, AQUA.root[1], 32], [AQUA.root[0] + 122, AQUA.root[1] + 24, 32]];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
        const x = (i / n * 2 - 1) * X, z = (j / m * 2 - 1) * Z; P.push(x, F + FLOOR(x, z), z); U.push(x / size, z / size); let k = 1 - 0.7 * shade(x, z); for (const [fx, fz, r] of feet) { const d = Math.hypot(x - fx, z - fz) / r; if (d < 1.5) k = Math.min(k, 0.55 + 0.45 * Math.max(0, (d - 0.9) / 0.6)); }
        a.set(0xffffff).lerp(b.set(0xc8b48c), 0.9 * noise(x / 170 + 2, z / 170 + 9)).multiplyScalar(k * (0.96 + 0.2 * noise(x / 60, z / 60 + 30))); C.push(a.r, a.g, a.b); if (i < n && j < m) { const q = j * (n + 1) + i; I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); }
    }
    const g = new THREE.BufferGeometry(); for (const [name, data, k] of [['position', P, 3], ['color', C, 3], ['uv', U, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, k)); g.setIndex(I); g.computeVertexNormals(); const mesh = new THREE.Mesh(g, ware('gravel')); mesh.material.color.setScalar(1.15); mesh.receiveShadow = true; group.add(mesh);
    const r = stream(4); for (let i = 0; i < 90 + 330 * many; i++) { const big = i % 9 === 0, x = r(-X + 16, X - 16), z = r(-Z + 16, Z - 16), q = big ? r(10, 17) : r(4, 9); L.grit.push(put(new THREE.IcosahedronGeometry(q, big && cut > 0.6 ? 2 : 1), PEBBLES[Math.floor(r(0, 10))], x, FLOOR(x, z) + q * 0.3, z, { sy: r(0.5, 0.8), sx: r(0.8, 1.15), ry: r(0, 3), rz: r(-0.3, 0.3) })); }
}

/** The printed reef on the back glass has come off at one corner. */
function back(group) {
    const g = new THREE.PlaneGeometry(2 * X, 700, 40, 20), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / X, y = P.getY(i) / 350, k = Math.max(0, -x + y - 1.45); P.setXYZ(i, P.getX(i) + k * 150, P.getY(i) - k * 190, k * 150); } g.computeVertexNormals();
    const look = surface(reef(), 0.6); look.side = THREE.DoubleSide; look.emissive.set(0x0a2430); const m = new THREE.Mesh(g, look); m.position.set(0, F + 340, Z - 3); m.rotation.y = Math.PI; group.add(m);
}

export function buildAquarium(arena) {
    const group = new THREE.Group(), tank = new THREE.Group(), L = lists(), moss = things(L), green = plants(moss), { cut, many } = level(); gravel(tank, L); back(tank);
    const way = hoseCurve(), hose = new THREE.Mesh(new THREE.TubeGeometry(way, Math.round(170 * cut), 7, Math.round(12 * cut)), new THREE.MeshStandardMaterial({ color: 0x86d8c8, emissive: 0x12443a, roughness: 0.15 })); hose.castShadow = true; tank.add(hose);
    for (let i = 1; i < 26; i++) { const p = way.getPointAt(i / 26), d = way.getTangentAt(i / 26), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); L.iron.push({ geo: torus(7.6, 1.6, 6, 18).applyQuaternion(q).translate(p.x, p.y, p.z), color: 0xf2b82c, t: {} }); if (many > 0.5) L.iron.push({ geo: new THREE.BoxGeometry(5, 5, 3).translate(0, 9.6, 0).applyQuaternion(q).translate(p.x, p.y, p.z), color: 0xb9831a, t: {} }); }
    halves(L, tank, { rock: { silt: 0.1 }, iron: { roughness: 0.32, metalness: 0.15 }, glaze: { roughness: 0.25 }, plank: { roughness: 0.75 } });
    const lit = new THREE.Mesh(bake(L.lamp), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); lit.geometry.userData = {}; lit.userData.noHit = true; tank.add(lit);
    const signs = pictures(L.flat, PICS), { map } = signs.material; signs.material.dispose(); signs.material = soak(new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); tank.add(signs);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(44, 150), surface(strip(), 0.4)); s.position.set(X - 2, F + 440, -250); s.rotation.y = -Math.PI / 2; tank.add(s);
    tank.add(...green); tank.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) soak(o.material); });
    group.add(tank, buildHome(), contactShadows(arena.solids.filter(o => ['chest', 'diver', 'jug', 'jet', 'filter'].includes(o.id))), surfaceOf()); return { group, blades: null };
}
