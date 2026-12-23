/**
 * The toy tanks: Rudy, the player's own, and the wind-up tanks he meets. Tin on rubber tracks, a key in the back.
 *
 *   tankModel(look)   → { root, turret, barrel, mortar, key, tracks: [left, right], run(left, right) }
 *       root     origin on the ground under the middle, +z ahead; turret turns about y, barrel tips about x, both by their own origin
 *       run      how far each track has run
 *       mortar   only with look.mortar: a tube behind the turret, tipped about x (0 is straight up), with `round`, the shell that peeps out of it
 *       look     { hull, trim, dark, number, plate, small, howitzer, mortar }: colours, a steel plate on the front, a short fat barrel
 *   MUZZLE        the muzzle, in the barrel's own space · TUBE   the mortar's, in its own
 *   shellBall, bigShell, mineModel, keyModel     what they fire, lay, and are wound up with
 */
import { profile } from '../../core/meshkit.js';
import { ball, box, cyl, model, p } from '../../toybox/models.js';
import { cushion } from '../../world/roomKit.js';

const TAU = Math.PI * 2, BRASS = 0xe0b356, STEEL = 0xb9c4cf, RUBBER = 0x24272c;
export const RUDY = Object.freeze({ id: 'rudy', hull: 0x5f7a3a, trim: 0xd8552b, dark: 0x3d5127, number: '102', mortar: true });
export const MUZZLE = Object.freeze([0, 0, 25]), TUBE = Object.freeze([0, 17, 0]);
const smooth = (key, build, look = {}) => { const m = model(`tank.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.42, metalness: 0.25, ...look }); return m; };
const still = m => { m.userData.noHit = true; return m; };

// Seven-segment numbers: strokes of a transfer, on both sides of the turret
const STROKES = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd' }, SEG = { a: [0, 3, 0], b: [1.3, 1.5, 1], c: [1.3, -1.5, 1], d: [0, -3, 0], e: [-1.3, -1.5, 1], f: [-1.3, 1.5, 1], g: [0, 0, 0] };
const number = (text, x, y, z, s) => [...text].flatMap((ch, i) => [...STROKES[ch]].map(k => { const [u, v, up] = SEG[k]; return p(box(0.6, up ? 2.8 : 0.8, up ? 0.8 : 2.6), 0xf6efdc, x, y + v, z - s * ((i - (text.length - 1) / 2) * 4.2 + u)); }));

const hullParts = ({ hull, trim, dark, plate }) => {
    const side = [[-20, 8], [-17, 3], [17, 3], [22, 9], [15, 16], [-19, 16]]; // seen from the side: a sloped glacis in front
    const out = [p(profile(side, 17, 1), hull, 0, 0, 0, { ry: -Math.PI / 2 }), p(cushion(30, 2.6, 41, 1.2), hull, 0, 14.6, -1), p(cushion(27, 2, 12, 0.8), dark, 0, 16.4, -13)];
    for (let i = 0; i < 4; i++) out.push(p(box(15, 0.8, 1), 0x20261a, 0, 17.6, -17 + i * 2.4)); // the engine's grille
    for (const s of [-1, 1]) {
        out.push(p(cushion(8, 1.8, 43, 0.8), trim, s * 13.4, 15, 0), p(cyl(2, 2.4, 2.4, 14), BRASS, s * 6.2, 15.4, 17, { rx: Math.PI / 2 - 0.4 }), p(ball(1.7, 10), 0xfff2b8, s * 6.2, 15.7, 18.1)); // mudguards, headlamps
        out.push(p(cyl(1.3, 1.3, 9, 10), 0x6d737a, s * 9.5, 13, -21, { rx: Math.PI / 2 }), p(cyl(3.2, 3.2, 6, 14), dark, s * 5, 13, -22, { rz: Math.PI / 2 }));
        out.push(p(cushion(5, 3, 9, 0.8), 0x8a6a3f, s * 13.4, 17, -12), p(box(1, 1, 16), 0x9a7a4a, s * 13.4, 17, 6)); // a box and a spade
    }
    for (let i = 0; i < 6; i++) out.push(p(ball(0.7, 6), BRASS, -7.5 + i * 3, 9.4, 20.6)); // rivets
    if (plate) out.push(p(profile([[-14, 0], [14, 0], [12, 19], [-12, 19]], 3.4, 0.6), STEEL, 0, 4, 22, { rx: -0.32 }), ...[-1, 1].flatMap(s => [0, 1].map(k => p(ball(1.3, 8), 0x7d8792, s * 9, 8 + k * 11, 23.6 - k * 3.6))));
    return out;
};
const wheelsOf = ({ dark, trim }) => { const out = []; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) out.push(p(cyl(4.6, 4.6, 6, 18), dark, s * 13.4, 6, -14 + i * 7, { rz: Math.PI / 2 }), p(cyl(2.4, 2.4, 6.8, 12), trim, s * 13.4, 6, -14 + i * 7, { rz: Math.PI / 2 })); return out; };
const turretParts = ({ hull, dark, trim, number: n, small }) => {
    const out = [p(cyl(10.5, 12.5, 8.5, 22), hull, 0, 4.4, 0), p(cyl(9.6, 10.5, 1.6, 22), dark, 0, 9.3, 0), p(cushion(12, 6.5, 9, 2.4), hull, 0, 4.6, -11), p(cyl(4, 4.2, 2.2, 16), trim, -3.6, 10.8, -2), p(cyl(3, 3, 0.8, 16), BRASS, -3.6, 12.2, -2), p(cushion(9, 6.4, 6, 2), dark, 0, 4.4, 10.4)];
    if (!small) out.push(p(cyl(0.35, 0.5, 26, 6), 0x33383d, 6.4, 20, -9), p(ball(1.1, 8), 0xd8352f, 6.4, 33, -9));
    if (n) out.push(...[-1, 1].flatMap(s => number(n, s * 11.7, 4.6, -1, s)));
    return out;
};
const barrelParts = ({ dark, howitzer }) => (howitzer
    ? [p(cyl(5, 4.2, 15, 18), dark, 0, 0, 9, { rx: Math.PI / 2 }), p(cyl(6, 6, 3.4, 18), BRASS, 0, 0, 17, { rx: Math.PI / 2 }), p(cyl(3.7, 3.7, 0.6, 16), 0x111315, 0, 0, 18.8, { rx: Math.PI / 2 })]
    : [p(cyl(1.7, 2.2, 23, 16), dark, 0, 0, 11, { rx: Math.PI / 2 }), p(cyl(2.7, 2.7, 4.6, 16), BRASS, 0, 0, 22.4, { rx: Math.PI / 2 }), p(cyl(1.5, 1.5, 0.5, 12), 0x111315, 0, 0, 24.8, { rx: Math.PI / 2 })]);
/** The mortar: a fat tin tube on a ring and two struts, open at the top (its origin at its foot, the tube along +y). */
const mortarTube = ({ dark, trim }) => {
    const bore = new THREE.LatheGeometry([[0, 1], [3.5, 1], [3.5, 17], [4.9, 17], [4.9, 14.6], [4.3, 14.2], [4.3, 2.4], [5, 0], [0, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 22);
    return [p(bore, dark), p(cyl(5.1, 5.1, 2, 22), trim, 0, 7.6), p(cyl(5.3, 5.3, 1.1, 22), BRASS, 0, 16), ...[-1, 1].map(s => p(cyl(0.8, 0.8, 11, 8), STEEL, s * 5.4, 4.4, 1.6, { rx: 0.3 }))];
};
/** A wind-up key: two round ears on a stem along −z. */
export const keyModel = () => still(smooth('key', () => [p(cyl(1.3, 1.3, 9, 10), BRASS, 0, 0, -4, { rx: Math.PI / 2 }), ...[-1, 1].map(s => p(new THREE.TorusGeometry(4, 1.5, 8, 18), BRASS, s * 5, 0, -9.5))], { metalness: 0.7, roughness: 0.3 }));

// A track: a loop of cleats round two drums, moved along by its own length of one cleat (the eye sees it run)
const CLEATS = 22, LAP = 2 * 30 + TAU * 6.4, _m = new THREE.Matrix4();
function track(x) {
    const one = model('tank.cleat', () => [p(cushion(8.4, 1.9, 3.5, 0.6), RUBBER), p(box(8.6, 1, 1), 0x3a3f46, 0, 1.1, 0)]), mesh = new THREE.InstancedMesh(one.geometry, one.material, CLEATS);
    mesh.position.set(x, 6.6, 0); mesh.castShadow = mesh.userData.noHit = true; mesh.frustumCulled = false;
    mesh.run = d => {
        for (let i = 0; i < CLEATS; i++) {
            let s = (((i / CLEATS) * LAP + d) % LAP + LAP) % LAP, y, z, a = 0; const back = s >= LAP / 2; if (back) s -= LAP / 2;
            if (s < 30) { y = 6.4; z = s - 15; } else { a = (s - 30) / 6.4; y = Math.cos(a) * 6.4; z = 15 + Math.sin(a) * 6.4; }
            mesh.setMatrixAt(i, _m.makeRotationX(back ? a + Math.PI : a).setPosition(0, back ? -y : y, back ? -z : z));
        }
        mesh.instanceMatrix.needsUpdate = true;
    };
    mesh.run(0);
    return mesh;
}

export function tankModel(look = RUDY) {
    const root = new THREE.Group(), turret = new THREE.Group(), barrel = new THREE.Group(), key = keyModel(), tracks = [track(13.4), track(-13.4)]; // left is +x
    const id = look.id ?? 'x';
    root.add(smooth(`${id}.hull`, () => [...hullParts(look), ...wheelsOf(look)]), ...tracks, turret, key);
    turret.add(smooth(`${id}.turret`, () => turretParts(look)), barrel); turret.position.set(0, 17, -1);
    barrel.add(smooth(`${id}.barrel`, () => barrelParts(look), { metalness: 0.45 })); barrel.position.set(0, 4.8, 11);
    key.position.set(0, 11, -21);
    let mortar = null;
    if (look.mortar) {
        mortar = new THREE.Group(); const round = bigShell(); round.scale.setScalar(0.66); round.position.y = 16.4; mortar.round = round;
        mortar.add(still(smooth(`${id}.mortar`, () => mortarTube(look), { metalness: 0.45, side: THREE.DoubleSide })), round); mortar.position.set(-9, 6.4, -10); mortar.scale.setScalar(0.88); // beside the line of sight, on the side without the aerial
        turret.add(mortar);
    }
    if (look.small) root.scale.setScalar(0.8);
    return { root, turret, barrel, mortar, key, tracks, run(l, r) { tracks[0].run(l); tracks[1].run(r); } };
}

export const shellBall = tint => { const m = still(smooth(`shell${tint}`, () => [p(ball(2.6, 14), tint), p(new THREE.TorusGeometry(2.62, 0.35, 6, 20), 0xfff4d8, 0, 0, 0, { rx: Math.PI / 2 })], { roughness: 0.55, metalness: 0 })); m.material.emissive.setHex(tint).multiplyScalar(0.35); return m; };
export const bigShell = () => still(smooth('shell.big', () => [p(ball(5, 16), 0xd8552b), p(cyl(2.2, 1.4, 5, 10), BRASS, 0, -5.4, 0), ...[0, 1, 2].map(i => p(box(0.8, 5, 6), 0xf1ead9, Math.sin(i * TAU / 3) * 2.4, -6, Math.cos(i * TAU / 3) * 2.4, { ry: i * TAU / 3 }))]));
/** A mine: a bottle cap on a paper cap, its button on top. */
export const mineModel = () => still(smooth('mine', () => { const out = [p(cyl(8.6, 9.6, 3.4, 24), 0xc93a2e, 0, 1.9), p(cyl(6.8, 6.8, 0.8, 22), 0xf3e8cf, 0, 3.9), p(cyl(2.6, 2.9, 1.8, 14), 0x2c3138, 0, 4.9)]; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; out.push(p(cyl(0.8, 1.1, 3.4, 6), 0xa92d23, Math.cos(a) * 9.3, 1.8, Math.sin(a) * 9.3)); } return out; }, { metalness: 0.4 }));
