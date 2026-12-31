/**
 * What the gamer's bedroom looks like (the other places draw themselves in rooms/), and the moving pieces of a map.
 *
 *   buildPlace(id, map)      → (arena) => { group, blades }: the `build` of world/bedroom/index.js enterRoom
 *   placeMovers(map, t)      stand the moving pieces (the playground's swings and riders) where they are `t` seconds into the mission
 *   moverHit(map, t, p, r)   is a sphere of radius r at p touching one of them?
 *
 * Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../core/meshkit.js';
import { groundLevel } from '../config.js';
import { drawCan } from '../world/bedroom/furniture.js';
import { buildBedroom } from '../world/bedroom/look.js';
import { dockModel, switchPlate, switchRocker } from './models.js';
import { ball, block, cyl, put } from '../world/roomKit.js';

const F = groundLevel, TAU = Math.PI * 2;

/** Stand a model from models.js in the place. */
function stand(group, mesh, [x, y, z], ry = 0) { mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.receiveShadow = true; group.add(mesh); return mesh; }

// --- Moving pieces ---
const swingAt = (m, t) => m.swing * Math.sin(t / m.period * TAU + m.phase);
const roundAt = (m, t) => t / m.period * TAU + (m.turned ?? 0); // `turned`: what the wasp queen's fight has spun it by
export function placeMovers(map, t) {
    for (const m of map.movers ?? []) if (m.mesh) { if (m.kind === 'swing') m.mesh.rotation.x = -swingAt(m, t); else m.mesh.rotation.y = roundAt(m, t); }
}
export function moverHit(map, t, p, r) {
    for (const m of map.movers ?? []) {
        if (m.kind === 'swing') { // the seat; its thin ropes forgive
            const a = swingAt(m, t), dx = Math.abs(p.x - m.x) - 28, dy = p.y - (F + m.top - m.length * Math.cos(a)), dz = p.z - (m.z + m.length * Math.sin(a));
            if (Math.max(0, dx) ** 2 + dy ** 2 + Math.max(0, Math.abs(dz) - 12) ** 2 < (r + 5) ** 2) return true;
        } else for (let i = 0; i < m.n; i++) {
            const a = roundAt(m, t) + i / m.n * TAU, dx = p.x - m.x - Math.sin(a) * m.r, dy = p.y - F - m.y - 6, dz = p.z - m.z - Math.cos(a) * m.r;
            if (dx * dx + dy * dy + dz * dz < (r + 24) ** 2) return true;
        }
    }
    return false;
}

/** The other places build their own looks (rooms/*.js). */
export const buildPlace = (id, map) => arena => gamerRoom(arena, map);

/** The gamer's bedroom is the multiplayer Bedroom (world/bedroom/look.js) with more in it: what the plain extras lack. */
function gamerRoom(arena, map) {
    const { group, blades } = buildBedroom(arena), still = [], BLACK = 0x15161c, WHITE = 0xf4f1ea;
    // The amplifier's cloth and knobs, the guitar on the wall behind it, speakers
    still.push(put(block(4, 78, 96), 0x6a6478, 327, 48, 350), put(block(4, 18, 96), 0xc9a35a, 327, 104, 350));
    for (let i = 0; i < 5; i++) still.push(put(cyl(4, 4, 5, 10), BLACK, 324, 104, 318 + i * 16, { rz: Math.PI / 2 }));
    const g = (geo, color, y, z, x = 372, t = {}) => still.push(put(geo, color, x, y, z, { ry: Math.PI / 2, order: 'YXZ', ...t }));
    g(profile([[-34, -8], [-26, -38], [26, -38], [34, -8], [22, 14], [36, 46], [20, 52], [8, 26], [-8, 26], [-22, 60], [-36, 52], [-22, 14]], 16, 2), 0xd8412f, 44, 470); g(profile([[-20, -20], [20, -20], [14, 18], [-12, 22]], 2), WHITE, 46, 470, 362);
    g(block(11, 150, 9), 0x8d5d36, 146, 470, 370); g(block(18, 32, 9), 0x2b1d16, 234, 470, 370); for (const y of [30, 48]) g(block(24, 7, 4), BLACK, y, 470, 360);
    for (const s of [-1, 1]) for (const [y, r] of [[322, 15], [358, 8]]) still.push(put(cyl(r, r, 3, 20), 0x4b4e60, s * 160, y, 765, { rx: Math.PI / 2 }), put(ball(r * 0.4, 8), 0xffb648, s * 160, y, 764));
    // The skateboard's wheels and grip, the globe's land, books' backs, cans, paper beside the bin
    const c = Math.cos(0.25), n = Math.sin(0.25);
    still.push(put(block(40, 1.4, 164), BLACK, 330, 20.6, -90, { ry: 0.25 }));
    for (const z of [-56, 56]) for (const x of [-15, 15]) still.push(put(cyl(7, 7, 9, 12), WHITE, 330 + x * c + z * n, 7, -90 - x * n + z * c, { rz: Math.PI / 2, ry: 0.25, order: 'YXZ' }));
    for (let i = 0; i < 6; i++) { const a = i * 2.2, u = -0.6 + i * 0.24, r = Math.sqrt(1 - u * u) * 19; still.push(put(ball(9, 8), 0x6cc070, -378 + Math.cos(a) * r, 372 + u * 19, -66 + Math.sin(a) * r)); }
    for (let i = 0; i < 4; i++) still.push(put(block(2, 60 - (i % 2) * 8, 10), [WHITE, 0xf0b92e, 0x3b78c9, WHITE][i], -358, 378, 148 + i * 14.5));
    drawCan(still, -300, 0, 560, 0x9dff5a, { ry: 2.6 }); drawCan(still, -262, 0, 548, 0xff3d9a, { ry: 3.6 });
    for (const [x, z, r] of [[-310, 455, 9], [-322, 508, 8], [-290, 482, 7]]) still.push(put(new THREE.IcosahedronGeometry(r, 0), WHITE, x, r - 1, z));
    still.push(put(cyl(40, 40, 5, 22), 0x7a80a0, -355, 74, 470), put(cyl(34, 34, 2, 22), BLACK, -355, 76, 470), put(new THREE.IcosahedronGeometry(12, 0), WHITE, -350, 78, 462));
    gameConsole(group, still, map.console);
    stand(group, dockModel(), map.dock.at, map.dock.ry);
    map.dock.lamp = new THREE.Mesh(new THREE.BoxGeometry(50, 4, 2), new THREE.MeshStandardMaterial({ color: 0x18201c, emissive: 0x0f5a2a })); // green while it has power
    group.add(map.dock.lamp); map.dock.lamp.position.set(map.dock.at[0] - 2, F + 66, map.dock.at[2]); map.dock.lamp.rotation.y = map.dock.ry;
    const plate = stand(group, switchPlate(), map.socket.at, map.socket.ry);
    map.socket.rocker = switchRocker(); map.socket.rocker.rotation.x = -0.2; plate.add(map.socket.rocker);
    const mesh = new THREE.Mesh(bake(still), kitMaterial({ roughness: 0.6, metalness: 0, flatShading: false }));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return { group, blades };
}

/** The games console on the shelf, its front to the room (+x): a slot for each cartridge, and a lamp before it that the delivery lights. */
function gameConsole(group, still, desk) {
    const X = -380, Z = desk.z, DARK = 0x2a2c38, PALE = 0xc9cbd6, BLACK = 0x0d0e12, RED = 0xd8413a;
    const at = (geo, color, dx, y, dz, t) => still.push(put(geo, color, X + dx, y, Z + dz, t));
    for (const dx of [-24, 24]) for (const dz of [-44, 44]) at(cyl(4, 4, 3, 10), BLACK, dx, 343.5, dz); // feet
    at(block(60, 9, 106), DARK, 0, 349, 0); // the body, a step in, and the pale deck on it
    at(block(57, 2, 103), BLACK, 0, 353.5, 0); at(block(60, 6, 106), PALE, 0, 357, 0);
    at(new THREE.BoxGeometry(1, 1.6, 98), 0x2fe0ff, 29.8, 353.8, 0); // a stripe across the front
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) at(new THREE.BoxGeometry(5, 6, 1), BLACK, -18 + i * 9, 349, s * 53); // vents
    // The front: power and reset, two controller ports
    at(cyl(3.6, 3.6, 3, 14), RED, 30.5, 349, -38, { rz: Math.PI / 2 }); at(new THREE.BoxGeometry(2, 3, 9), PALE, 30.2, 349, -26);
    for (const dz of [14, 34]) { at(block(3, 6, 13), BLACK, 29.6, 349, dz); for (let i = -1; i <= 1; i++) at(new THREE.BoxGeometry(1, 1.4, 1.4), 0x8a8f9c, 31.2, 349, dz + i * 3.4); }
    for (const z of desk.slots) { // the slots' collars, open in the middle
        at(block(17, 3, 32), DARK, 0, 360.5, z - Z); at(new THREE.BoxGeometry(9, 0.8, 27), BLACK, 0, 362, z - Z);
    }
    const lamp = (color, emissive, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(4, 1.6, 12), new THREE.MeshStandardMaterial({ color, emissive })); m.position.set(X + 19, F + 360.8, z); group.add(m); return m; };
    desk.lamps.splice(0, Infinity, ...desk.slots.map(z => lamp(0x4a4e5e, 0x000000, z)));
    const power = lamp(0x18301f, 0x18d860, Z - 50); power.scale.set(1, 1, 0.35); power.position.x = X + 24;
}
