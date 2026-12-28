/**
 * The planetarium's craft: the plastic space shuttle from the gift shop. White above, black tiles below, a hold that opens.
 *
 * What moves: the hold's doors swing open when a bomb goes (and stay open at a crawl), and the astronaut in it stands up
 * and waves; elevons, a rudder that splits in two for a brake, engine bells that swing with the turn, little puffs from the
 * thrusters at the nose and the tail whenever it rolls or turns.
 */
import { body, cap, foil, ringZ, skin } from '../../core/loft.js';
import { at, ball, bar, boxAt, CHROME, GLASS, mark, MATT, METAL, P, pipe, PLASTIC, Pm, side, tubeX, tubeY, tubeZ, turned } from '../../core/skins.js';
import { emit, PUFF } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { pieces, rack, skinOf, to } from './craftKit.js';

const WHITE = 0xf2f1ec, TILE = 0x23252b, TILE2 = 0x2f3239, GREY = 0x9aa0a8, RED = 0xd23a30, BLUE = 0x2456b8, GOLD = 0xd9a93a, SUIT = 0xf4f4f0, ORANGE = 0xf08a24;
const SEG = 48, MID = { w: 1.12, top: 1.4, bottom: -0.72, n: 2.7 }, HINGE = 0.34, BAY = [1.6, -2.7];
const NOSE = [{ z: 5.15, w: 0.05, top: -0.22, bottom: -0.32 }, { z: 5.0, w: 0.3, top: 0.02, bottom: -0.48 }, { z: 4.5, w: 0.62, top: 0.34, bottom: -0.63, n: 2.1 }, { z: 3.8, w: 0.88, top: 0.66, bottom: -0.7, n: 2.2 }, { z: 3.2, w: 1.0, top: 0.94, bottom: -0.72, n: 2.3 }, { z: 2.55, w: 1.09, top: 1.33, bottom: -0.72, n: 2.5 }, { z: BAY[0], ...MID }];
const TAIL = [{ z: BAY[1], ...MID }, { z: -3.6, ...MID }, { z: -4.15, w: 1.05, top: 1.3, bottom: -0.6, n: 2.7 }];
const BELLS = [[-0.52, 0.02], [0.52, 0.02], [0, 0.72]];

const skinColor = ([x, y, z], [, ny], k) => {
    if (y < -0.28 || ny < -0.35) return (Math.floor(z * 2.6) + k) % 3 ? TILE : TILE2;
    if (z > 4.62) return GREY;
    if (z > 2.62 && z < 3.3 && y > 0.68) return k % 4 === 0 ? WHITE : TILE; // the windows, six across
    if (y < -0.12) return RED;
    if (y < 0.0) return BLUE;
    return WHITE;
};
function hull() {
    const lower = ringZ(0, MID, SEG).slice(SEG / 2).concat([ringZ(0, MID, SEG)[0]]), inner = ringZ(0, { ...MID, w: 1.02, top: 1.3, bottom: -0.5 }, SEG), tray = inner.slice(SEG / 2).concat([inner[0]]);
    const steps = Array.from({ length: 13 }, (_, i) => BAY[0] + ((BAY[1] - BAY[0]) * i) / 12), along = (ring, flip) => skin(steps.map(z => ring.map(([x, y]) => [x, y, z])), { closed: false, flip });
    const parts = [
        P(body(NOSE, { seg: SEG, rings: 34 }), skinColor, PLASTIC), P(body(TAIL, { seg: SEG, rings: 10 }), skinColor, PLASTIC), P(cap(ringZ(-4.15, TAIL[2], SEG)), TILE, MATT),
        P(along(lower), (p, n) => skinColor(p, n, Math.round(p[0] * 7) + 20), PLASTIC),
        // The hold: gold foil, ribs, a bulkhead at each end
        P(along(tray, true), GOLD, CHROME), P(at(cap(ringZ(0, { ...MID, w: 1.1, top: 1.38 }, SEG)), 0, 0, BAY[0] - 0.005), GREY, METAL), P(at(cap(ringZ(0, { ...MID, w: 1.1, top: 1.38 }, SEG), true), 0, 0, BAY[1] + 0.005), GREY, METAL),
        ...[1.0, 0.1, -0.8, -1.7].map(z => P(pipe(tray.filter((_, i) => i % 3 === 0).map(([x, y]) => [x * 0.985, y + 0.01, z]), 0.035, 6), GREY, METAL)),
        P(at(tubeZ(0.3, 0.3, 1.2, 20), 0, 0.0, -1.75), SUIT, PLASTIC), P(at(tubeZ(0.31, 0.31, 0.12, 20), 0, 0, -1.4), GOLD, CHROME), P(at(ball(0.3, 1, 1, 0.5), 0, 0, -1.15), GOLD, CHROME), // a telescope for up there
        ...[-1, 1].map(s => P(boxAt(0.5, 0.02, 0.9, s * 0.6, 0.04, -1.75), 0x27408f, GLASS)),
        // Pods beside the fin, thrusters at the nose, the seam a plastic toy has, and its two screws
        ...[-1, 1].flatMap(s => [
            P(at(ball(0.42, 0.85, 0.85, 2.3, 20, 14), s * 0.72, 1.08, -3.55), WHITE, PLASTIC), P(at(tubeZ(0.14, 0.22, 0.32, 16), s * 0.72, 1.05, -4.5), GREY, METAL),
            ...[4.2, 4.0].map(z => P(at(ball(0.055), s * (z > 4.1 ? 0.71 : 0.79), 0.12, z), TILE, MATT)), P(at(tubeX(0.09, 0.09, 0.02, 12), s * 1.115, 0.55, -3.3), GREY, METAL),
            P(at(tubeZ(0.07, 0.07, 0.8, 12), s * 0.62, -0.16, 4.45), GREY, METAL), P(at(tubeZ(0.1, 0.1, 0.16, 12), s * 0.62, -0.16, 4.86), RED, PLASTIC),
            Pm(at(mark('star', 0.55, 0.55).rotateY(s * Math.PI / 2), s * 1.125, 0.42, 2.25), BLUE),
        ]),
    ];
    for (const g of foil([{ at: 0, lead: -2.1, trail: -4.05, thick: 0.24 }, { at: 0.5, lead: -2.75, trail: -4.05, thick: 0.2 }, { at: 1.42, lead: -3.55, trail: -4.35, thick: 0.13 }, { at: 1.48, lead: -3.75, trail: -4.3, thick: 0.04 }])) parts.push(P(at(g.rotateZ(Math.PI / 2), 0, 1.28, 0), ([, y]) => (y > 2.45 ? RED : y > 2.25 ? BLUE : WHITE), PLASTIC));
    for (const s of [-1, 1]) for (const g of foil([
        { at: 0.8, lead: 2.3, trail: -3.35, thick: 0.34, lift: -0.46 }, { at: 1.35, lead: 1.35, trail: -3.35, thick: 0.32, lift: -0.46 }, { at: 2.1, lead: -0.35, trail: -3.35, thick: 0.28, lift: -0.45 },
        { at: 4.85, lead: -2.35, trail: -3.4, thick: 0.14, lift: -0.4 }, { at: 5.0, lead: -2.65, trail: -3.35, thick: 0.05, lift: -0.4 },
    ])) parts.push(P(side(s, g), ([x, y, z], [, ny]) => (ny < 0.02 ? ((Math.floor(x * 2.4) + Math.floor(z * 2.4)) % 3 ? TILE : TILE2) : Math.abs(x) > 4.6 ? RED : WHITE), PLASTIC));
    for (const s of [-1, 1]) parts.push(Pm(at(mark(s > 0 ? 'roundel' : 'star', 1.15, 1.15).rotateX(-Math.PI / 2 + 0.03), s * 2.35, -0.285, -2.1), BLUE));
    return parts;
}
/** A door: a quarter of the round top, white outside and silver inside, on its hinge at the side. */
function door(s) {
    const ring = ringZ(0, MID, SEG).slice(0, SEG / 4 + 1).map(([x, y]) => [x + 0.012 - MID.w, y + 0.012 - HINGE]), inside = ring.map(([x, y]) => [x - 0.05, y - 0.05]);
    const skinOn = (r, flip) => skin([BAY[0], -0.55, BAY[1]].map(z => r.map(([x, y]) => [x, y, z])), { closed: false, flip });
    return [P(side(s, skinOn(ring)), WHITE, PLASTIC), P(side(s, skinOn(inside, true)), 0xc9ced6, CHROME), ...[1.2, 0.1, -1.0, -2.1].map(z => P(side(s, pipe(ring.map(([x, y]) => [x - 0.06, y - 0.06, z]), 0.03, 6, 12)), GREY, METAL)),
        P(side(s, skin([ring, inside].map(r => r.map(([x, y]) => [x, y, BAY[0]])), { closed: false })), WHITE, PLASTIC), P(side(s, skin([ring, inside].map(r => r.map(([x, y]) => [x, y, BAY[1]])), { closed: false, flip: true })), WHITE, PLASTIC)];
}
const elevon = s => foil([{ at: 1.3, lead: 0.05, trail: -0.85, thick: 0.16 }, { at: 4.55, lead: 0.05, trail: -0.5, thick: 0.1 }]).map(g => P(side(s, g), (p, [, ny]) => (ny < 0.02 ? TILE : BLUE), PLASTIC));
const half = s => [P(at(boxAt(0.05, 0.95, 0.5, s * 0.03, 0.55, -0.24), 0, 0, 0), (p, n) => (n[0] * s > 0.5 ? WHITE : RED), PLASTIC)];
const bells = () => BELLS.flatMap(([x, y]) => [
    P(at(turned([[0.14, 0], [0.17, -0.12], [0.3, -0.4], [0.4, -0.78]], 28).rotateX(Math.PI / 2), x, y, 0), GREY, METAL), P(at(turned([[0.38, -0.78], [0.27, -0.4], [0.12, -0.1]], 28).rotateX(Math.PI / 2), x, y, 0), 0x17181b, MATT),
    ...[0.32, 0.56].map(z => P(at(new THREE.TorusGeometry(z > 0.5 ? 0.35 : 0.28, 0.02, 6, 26), x, y, -z), 0xc3c8ce, METAL))]);
const astronaut = () => [
    P(at(ball(0.24, 1, 1.15, 0.8, 18, 12), 0, 0.3, 0), SUIT, PLASTIC), P(boxAt(0.36, 0.42, 0.2, 0, 0.34, -0.22), 0xdadfe3, PLASTIC), P(boxAt(0.2, 0.12, 0.05, 0, 0.34, 0.19), GREY, METAL), P(at(ball(0.03), 0.05, 0.36, 0.22), RED, PLASTIC),
    P(at(ball(0.25, 1, 1, 1, 20, 14), 0, 0.72, 0), SUIT, PLASTIC), P(at(ball(0.2, 1, 0.85, 0.7, 18, 12), 0, 0.72, 0.12), GOLD, GLASS), P(at(tubeY(0.2, 0.2, 0.06, 18), 0, 0.53, 0), GREY, METAL),
    P(pipe([[-0.22, 0.44, 0], [-0.36, 0.28, 0.1], [-0.3, 0.12, 0.26]], 0.075), SUIT, PLASTIC), ...[-1, 1].map(s => P(pipe([[s * 0.1, 0.1, 0], [s * 0.12, -0.25, 0.03]], 0.1), SUIT, PLASTIC)),
];
const wave = () => [P(pipe([[0, 0, 0], [0.16, 0.12, 0], [0.2, 0.36, 0.02]], 0.075), SUIT, PLASTIC), P(at(ball(0.095), 0.2, 0.42, 0.02), ORANGE, PLASTIC)];
const rocket = color => [
    P(turned([[0.3, -2.4], [0.46, -1.2], [0.5, 0.2], [0.4, 1.5]], 20), WHITE, PLASTIC), P(turned([[0.4, 1.5], [0.24, 2.3], [0.01, 2.8]], 20), color, PLASTIC), P(at(tubeY(0.34, 0.4, 0.4, 16), 0, -2.5, 0), GREY, METAL),
    P(at(tubeX(0.2, 0.2, 1.02, 14), 0, 0.5, 0), 0x74c4ec, GLASS), ...[0, 1, 2, 3].map(k => P(new THREE.ExtrudeGeometry(new THREE.Shape([[0.4, -0.9], [1.05, -2.0], [1.05, -2.7], [0.3, -2.1]].map(p => new THREE.Vector2(...p))), { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05).rotateY(k * Math.PI / 2), color, PLASTIC)),
];

const _p = new THREE.Vector3(), _d = new THREE.Vector3();
/** A breath of gas out of a thruster at (x, y, z) along (dx, dy). */
function puff(x, y, z, dx, dy) {
    plane.localToWorld(_p.set(x, y, z)); _d.set(dx, dy, 0).applyQuaternion(plane.quaternion).multiplyScalar(26);
    plane.getWorldDirection(_v).multiplyScalar(state.speed * 60);
    emit(PUFF, _p.x, _p.y, _p.z, { vx: _v.x + _d.x, vy: _v.y + _d.y, vz: _v.z + _d.z, drag: 1.5, life: 0.28, s0: 0.12, s1: 0.75, color: [0.95, 0.97, 1], a: 0.5 });
}
const _v = new THREE.Vector3();

export function giftShopShuttle() {
    const group = new THREE.Group(), skin = skinOf(), side2 = s => [s * MID.w, HINGE, 0];
    const m = pieces(() => ({
        hull: { parts: hull() }, doorL: { parts: door(1), at: side2(1) }, doorR: { parts: door(-1), at: side2(-1) },
        elevonL: { parts: elevon(1), at: [0, -0.44, -3.4] }, elevonR: { parts: elevon(-1), at: [0, -0.44, -3.4] }, brakeL: { parts: half(1), at: [0, 1.4, -4.08] }, brakeR: { parts: half(-1), at: [0, 1.4, -4.08] },
        bells: { parts: bells(), at: [0, 0, -4.12] }, man: { parts: astronaut(), at: [0, 0, 0.75] }, arm: { parts: wave(), at: [0.2, 0.46, 0] },
        crane: { parts: [P(bar([0, 0, 0], [0, 0, -2.6], 0.05), WHITE, PLASTIC), P(at(ball(0.09), 0, 0, 0), GREY, METAL), P(at(ball(0.08), 0, 0, -2.6), GREY, METAL), P(at(tubeZ(0.1, 0.07, 0.24, 12), 0, 0, -2.75), ORANGE, PLASTIC)], at: [-0.86, 0.42, 1.2] },
    }), skin, group);
    m.man.add(m.arm); m.man.rotation.y = Math.PI; // he looks back, at the player
    const rockets = rack([[2.0, -0.95, -1.2], [2.85, -0.92, -1.8], [3.7, -0.88, -2.4]], [RED, BLUE, ORANGE].map(rocket), skin, group);
    let t = 0, open = 0, hold = 0, bombs = state.bombAmmo, roll = 0, pitch = 0, yaw = 0, brake = 0, gas = 0;
    return {
        id: 'shuttle', group, materials: [skin], ...rockets, tips: [4.95, -0.4, -3.1], guns: [[0.62, -0.16, 5.0], [-0.62, -0.16, 5.0]],
        nozzles: { at: BELLS.map(([x, y]) => [x, y, -4.86]), cones: [[0.33, 0x5aa8ff], [0.2, 0xeaf6ff]] },
        shot: { style: { color: [0.35, 0.85, 1], width: 0.4, length: 7 }, light: 0x7fd8ff, sound: 'glass' }, debris: [WHITE, WHITE, TILE, WHITE, RED, BLUE],
        engine: { turbine: 0.5, roar: 1.25, rate: 0.7 }, open: () => open,
        step(dt, s, f) {
            t += s;
            if (state.bombAmmo < bombs) hold = 2.2;
            bombs = state.bombAmmo; hold -= s;
            open = to(open, hold > 0 || f.speed < 0.42 ? 1 : 0, 0.09, dt);
            m.doorL.rotation.z = -1.95 * open; m.doorR.rotation.z = 1.95 * open;
            m.man.position.y = -0.05 + 0.75 * open; m.arm.rotation.z = open * (0.25 + 0.45 * Math.sin(t * 8)); m.crane.rotation.set(0.75 * open, 0.35 * open * Math.sin(t * 1.3), 0);
            roll = to(roll, f.roll, 0.2, dt); pitch = to(pitch, f.pitch, 0.2, dt); yaw = to(yaw, f.yaw, 0.15, dt); brake = to(brake, f.brake, 0.12, dt);
            m.elevonL.rotation.x = 0.45 * (pitch - roll); m.elevonR.rotation.x = 0.45 * (pitch + roll);
            m.brakeL.rotation.y = -0.4 * yaw - 0.7 * brake; m.brakeR.rotation.y = -0.4 * yaw + 0.7 * brake;
            m.bells.rotation.set(0.14 * pitch, 0.14 * yaw, 0);
            if ((gas -= dt) <= 0) {
                gas = 4;
                if (Math.abs(f.yaw) > 0.35) puff(-Math.sign(f.yaw) * 0.8, 0.12, 4.1, -Math.sign(f.yaw), 0);
                if (Math.abs(f.roll) > 0.35) puff(Math.sign(f.roll) * 1.0, 1.1, -3.4, 0, 1);
            }
        },
    };
}
