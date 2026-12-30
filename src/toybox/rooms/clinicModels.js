/**
 * What moves in the plush clinic. Models only, origins on the ground with +z ahead unless said otherwise; clinicPlay.js and
 * clinicFever.js say what they do.
 *
 *   ambulanceModel   Pola the ambulance: { root, body, wheels, beacons, doors(k) }
 *   plushPatient(i)  one of four sneezing plushies (teddy, bunny, giraffe, doll): { root, body, head, eyes, scarf }
 *   aidStation(kind) one of three non-violent medical towers ('tea' | 'mint' | 'bell'): { root, head, accent, bar }
 *   germModel(kind)  cold bug marching down the lanes ('sneezer' | 'sniffle' | 'fever'): { root, body, eyes, cheeks }
 *   baronFever()     the sequence boss: giant shivering thermometer/hot-water-bottle golem with rising mercury column:
 *                    { root, body, head, eyes, brows, mouth, arms, legs, mercury, iceCap, quilt }
 *   stationProp(id)  3D prop standing beside each treatment pad ('ice' | 'ecg' | 'tea' | 'quilt' | 'heart')
 *
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2;
const WHITE = 0xf7f5ef, CREAM = 0xe4e0d6, RED = 0xd8322a, DEEP_RED = 0xb82620, BLUE = 0x3a82f0, SKY = 0x9fd0de;
const DARK = 0x2a2e35, RUBBER = 0x26282b, STEEL = 0xb9c2cc, GOLD = 0xf4b63c, MINT = 0x4ad69a, LAVENDER = 0xc07ef2;

const smooth = (key, build, { emissive = 0, ...look } = {}) => {
    const m = model(`clinic.${key}`, build);
    m.material.emissive.setHex(emissive);
    Object.assign(m.material, { flatShading: false, roughness: 0.56, metalness: 0.04, side: THREE.DoubleSide, ...look });
    m.userData.noHit = true;
    return m;
};
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
const group = (parent, x = 0, y = 0, z = 0) => hung(parent, new THREE.Group(), x, y, z);

const wheel = (r, w) => smooth('wheel', () => [
    p(new THREE.TorusGeometry(r - w * 0.42, w * 0.48, 12, 26), RUBBER, 0, 0, 0, { ry: Math.PI / 2 }),
    p(cyl(r * 0.62, r * 0.62, w * 0.68, 20), WHITE, 0, 0, 0, { rz: Math.PI / 2 }),
    p(cyl(r * 0.25, r * 0.25, w * 0.84, 14), RED, 0, 0, 0, { rz: Math.PI / 2 }),
    ...Array.from({ length: 14 }, (_, k) => {
        const a = (k / 14) * TAU;
        return p(cushion(w * 0.94, r * 0.14, r * 0.1, 0.5), 0x16181c, 0, Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96, { rx: a });
    }),
], { roughness: 0.84 });

// --- Pola the Ambulance -------------------------------------------------------------------------------------------------------------
export function ambulanceModel() {
    const root = new THREE.Group(), body = group(root);
    body.add(smooth('pola.body', () => [
        // Chassis & bumpers
        p(cushion(30, 7, 74, 2.4), DARK, 0, 12.5, -1),
        p(cushion(34, 5, 5.5, 2), STEEL, 0, 12, 36.5),
        p(cushion(34, 5, 5.5, 2), STEEL, 0, 12, -38.5),
        // Rounded friendly ambulance van box (white body, red medical stripe & crosses)
        p(cushion(33, 28, 48, 4.4, 0.5), WHITE, 0, 31, -10),
        p(cushion(32, 16, 26, 4.8, 0.5), WHITE, 0, 24, 22),
        p(cushion(30, 15, 22, 4.4, 0.4), WHITE, 0, 37, 19),
        p(cushion(32, 4, 68, 1.8), CREAM, 0, 47.5, -4),
        // Windscreen & cab windows
        p(cushion(26, 10.5, 4, 2), SKY, 0, 38.5, 29.2, { rx: -0.18 }),
        p(cushion(31, 9, 13, 2), SKY, 0, 38.5, 19.5),
        // Friendly grille & smiling headlights
        p(cushion(16, 5.2, 2, 1.4), DARK, 0, 22, 34.4),
        ...[-5, -1.7, 1.7, 5].map(x => p(cushion(1.2, 4, 2.2, 0.4), STEEL, x, 22, 34.8)),
        p(tube([[-7.5, 18.6, 35.2], [0, 17.2, 35.8], [7.5, 18.6, 35.2]], 0.85, 10, 6), RED),
        // Side red stripes, wheel arches & crisp red crosses on both sides + roof!
        ...[-1, 1].flatMap(s => [
            p(cyl(3.8, 3.8, 2.2, 18), 0xfff8d8, s * 11.4, 25, 34.2, { rx: Math.PI / 2 }),
            p(new THREE.TorusGeometry(4, 0.8, 8, 18), STEEL, s * 11.4, 25, 35),
            p(ball(1.5, 10), DARK, s * 10.8, 25, 35.5, { sz: 0.4 }),
            p(cushion(3, 6.5, 1.8, 0.7), DARK, s * 19, 37, 27),
            p(cushion(4.6, 1, 1, 0.4), DARK, s * 17, 39, 27),
            p(cushion(7.5, 5, 17, 2.2), DEEP_RED, s * 14.5, 19.5, 21),
            p(cushion(7.5, 5, 17, 2.2), DEEP_RED, s * 14.5, 19.5, -22),
            p(cushion(1.4, 4.4, 68, 0.6), RED, s * 16.4, 23.5, -2),
            // Side red cross
            p(cushion(1.4, 11, 3.6, 0.5), RED, s * 16.5, 35, -16),
            p(cushion(1.4, 3.6, 11, 0.5), RED, s * 16.5, 35, -16),
        ]),
        // Roof red cross & lightbar base
        p(cushion(4, 1.4, 14, 0.5), RED, 0, 50.1, -12),
        p(cushion(14, 1.4, 4, 0.5), RED, 0, 50.1, -12),
        p(cushion(22, 3.6, 7.5, 1.4), STEEL, 0, 51, 18),
        p(cushion(6, 4.2, 6.5, 1.4), WHITE, 0, 52.5, 18),
        // Tail lights
        ...[-11, 11].map(x => p(cushion(5.5, 3.8, 1.8, 0.7), 0xff5a48, x, 20, -35.5)),
    ], { metalness: 0.06, roughness: 0.38 }));

    // Flashing blue/red roof beacons (keep tall height to y = 57.5 so Garage Box3 cleanly contains roof extras!)
    const beacons = [-1, 1].map((s, i) => {
        const col = i === 0 ? BLUE : RED;
        const m = hung(body, smooth(`pola.beacon${i}`, () => [
            p(cyl(3.2, 3.4, 5.2, 16), col, 0, 2.2),
            p(ball(3.2, 14), col, 0, 4.8, 0, { sy: 0.65 }),
        ], { emissive: i === 0 ? 0x2468ff : 0xff2820, roughness: 0.25 }), s * 8.5, 51.2, 18);
        m.castShadow = false;
        return m;
    });

    // Rear ambulance doors that swing open on patient load/unload
    const leftDoor = group(body, -14.5, 31, -34.2), rightDoor = group(body, 14.5, 31, -34.2);
    leftDoor.add(smooth('pola.doorL', () => [
        p(cushion(13.6, 22, 2.4, 0.9), CREAM, 6.8, 0, 0),
        p(cushion(9, 7, 2.8, 0.7), SKY, 6.8, 4.5, -0.2),
        p(cushion(13, 3.8, 2.7, 0.5), RED, 6.8, -6.5, -0.1),
    ]));
    rightDoor.add(smooth('pola.doorR', () => [
        p(cushion(13.6, 22, 2.4, 0.9), CREAM, -6.8, 0, 0),
        p(cushion(9, 7, 2.8, 0.7), SKY, -6.8, 4.5, -0.2),
        p(cushion(13, 3.8, 2.7, 0.5), RED, -6.8, -6.5, -0.1),
    ]));

    return {
        root, body, beacons,
        wheels: [[-14.2, 21], [14.2, 21], [-14.2, -22], [14.2, -22]].map(([x, z]) => Object.assign(hung(root, wheel(11, 8.2), x, 11, z), { r: 11 })),
        doors(k) { leftDoor.rotation.y = -k * 1.45; rightDoor.rotation.y = k * 1.45; },
    };
}

// --- Plush Patients (Stage 1) -------------------------------------------------------------------------------------------------------
const PLUSH_COLORS = [0xb67b45, 0xe8d8c8, 0xf2c24a, 0xe5849c];
const SCARF_COLORS = [0xd8322a, 0x3a82f0, 0x4ad69a, 0xc07ef2];

export function plushPatient(i = 0) {
    const k = i % 4, fur = PLUSH_COLORS[k], scarf = SCARF_COLORS[k], pale = new THREE.Color(fur).lerp(new THREE.Color(0xffffff), 0.35).getHex();
    const root = new THREE.Group(), body = group(root, 0, 14, 0);
    body.add(smooth(`plush.body${k}`, () => [
        p(ball(10.5, 18), fur, 0, 0, 0, { sy: 1.12 }),
        p(ball(7.2, 16), pale, 0, -0.6, 5.2),
        ...[-1, 1].flatMap(s => [
            p(ball(4.2, 12), fur, s * 10, 2, 2, { sy: 1.4, rz: s * 0.6 }),
            p(ball(4.8, 12), fur, s * 7.2, -9, 7, { sz: 1.4 }),
            p(ball(3, 10), pale, s * 7.2, -8.5, 12.2),
        ]),
        // Cozy knitted scarf
        p(new THREE.TorusGeometry(7.2, 2.4, 8, 20), scarf, 0, 9.6, 0, { rx: Math.PI / 2 }),
        p(cushion(4.2, 10, 2, 0.8), scarf, 4.5, 4.2, 8.6, { rz: -0.2 }),
    ], { roughness: 0.9 }));

    const head = group(body, 0, 18, 0);
    head.add(smooth(`plush.head${k}`, () => [
        p(ball(8.8, 18), fur, 0, 0, 0, { sy: k === 2 ? 1.2 : 1 }),
        p(ball(4, 14), pale, 0, -1.8, 7.6),
        p(ball(1.8, 10), 0xff5a66, 0, -0.5, 10.6), // rosy sniffly nose!
        // Species ears
        ...[-1, 1].flatMap(s => k === 1
            ? [p(ball(3.2, 12), fur, s * 4.5, 11.5, 0, { sy: 2.8, rz: -s * 0.18 }), p(ball(1.8, 10), 0xf6a8b8, s * 4.5, 11.5, 1.4, { sy: 2.4, rz: -s * 0.18 })]
            : k === 2
                ? [p(cyl(1, 1.2, 6, 8), fur, s * 3.2, 10.5, 0), p(ball(2, 10), 0x7c4c24, s * 3.2, 13.8, 0)]
                : [p(ball(3.8, 12), fur, s * 6.8, 6.8, 0), p(ball(2.1, 10), pale, s * 6.8, 6.8, 1.8)]),
    ], { roughness: 0.88 }));

    const eyes = [-1, 1].map(s => hung(head, smooth('plush.eye', () => [p(ball(1.5, 10), DARK)], { roughness: 0.2 }), s * 3.2, 1.8, 7.8));
    // Little thermometer sticking out of mouth when sick
    const thermo = hung(head, smooth('plush.thermo', () => [
        p(cyl(0.65, 0.65, 8.5, 8), WHITE, 0, 0, 0, { rz: 1.2 }),
        p(ball(1.1, 8), RED, 3.6, -1.2, 0),
    ]), 4.4, -2.5, 9.6);
    return { root, body, head, eyes, thermo };
}

// --- Medical Aid Stations (Stage 2 Tower Defense) -----------------------------------------------------------------------------------
export function aidStation(kind = 'tea') {
    const root = new THREE.Group();
    const tint = kind === 'tea' ? GOLD : kind === 'mint' ? MINT : LAVENDER;
    root.add(smooth(`tower.base.${kind}`, () => [
        p(cyl(17, 19, 6, 22), WHITE, 0, 3),
        p(cyl(14.5, 16, 12, 20), tint, 0, 12),
        p(new THREE.TorusGeometry(15.2, 1.6, 8, 22), WHITE, 0, 18, 0, { rx: Math.PI / 2 }),
    ]));

    const head = group(root, 0, 20, 0);
    if (kind === 'tea') {
        // Warm Raspberry Tea Dispenser: cozy teapot dome with steaming spout!
        head.add(smooth('tower.tea', () => [
            p(ball(12, 18), 0xe8643a, 0, 10, 0, { sy: 0.86 }),
            p(cyl(6, 7.5, 4, 16), WHITE, 0, 20),
            p(ball(3, 12), GOLD, 0, 23.5),
            p(tube([[0, 10, 9], [0, 13, 17], [0, 17, 20]], 2.6, 10, 10), 0xe8643a),
            p(new THREE.TorusGeometry(6.5, 1.8, 8, 16, Math.PI), WHITE, 0, 11, -11, { ry: Math.PI / 2 }),
        ], { roughness: 0.35 }));
    } else if (kind === 'mint') {
        // Cool Mint Diffuser: glass humidifier dome with eucalyptus leaves!
        head.add(smooth('tower.mint', () => [
            p(cyl(10, 12, 14, 20), 0x8ef2d8, 0, 8),
            p(ball(10, 16), 0xcafbf0, 0, 15, 0, { sy: 0.72 }),
            p(cyl(3.2, 4.4, 7, 14), WHITE, 0, 22),
            ...[-1, 1].map(s => p(ball(4.5, 10), 0x2ea86a, s * 8, 16, 4, { sx: 1.5, sy: 0.4, rz: s * 0.4 })),
        ], { roughness: 0.25 }));
    } else {
        // Lullaby Bell Tower: brass chime bell on an arch!
        head.add(smooth('tower.bell', () => [
            ...[-1, 1].map(s => p(cyl(2, 2.4, 26, 10), WHITE, s * 10, 13)),
            p(cushion(24, 3.6, 5, 1.2), WHITE, 0, 26.5),
            p(cyl(4, 10.5, 14, 20), GOLD, 0, 14),
            p(ball(3.4, 12), RED, 0, 6.5),
            p(ball(2.8, 10), GOLD, 0, 29.5),
        ], { metalness: 0.3, roughness: 0.32 }));
    }

    // Charge bar floating above station
    const barBg = new THREE.Mesh(new THREE.BoxGeometry(22, 3, 2), new THREE.MeshBasicMaterial({ color: 0x222630 }));
    barBg.position.set(0, 54, 0); barBg.userData.noHit = true; root.add(barBg);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(20, 2.2, 2.4), new THREE.MeshBasicMaterial({ color: 0x56f0a0 }));
    bar.position.set(0, 54, 0); bar.userData.noHit = true; root.add(bar);
    return { root, head, bar };
}

// --- Cold Germs (Stage 2 enemies — cute, non-scary dust-bunny bugs) -----------------------------------------------------------------
export function germModel(kind = 'sneezer') {
    const root = new THREE.Group(), body = group(root, 0, 12, 0);
    const spec = kind === 'fever'
        ? { c: 0xe85a48, bump: 0xffa04a, r: 16, spikes: 8 }
        : kind === 'sniffle'
            ? { c: 0x5aaad8, bump: 0xa2e0ff, r: 10, spikes: 6 }
            : { c: 0x8b68c8, bump: 0xc29af0, r: 12.5, spikes: 7 };
    body.add(smooth(`germ.${kind}`, () => [
        p(ball(spec.r, 18), spec.c, 0, 0, 0, { sy: 0.88 }),
        ...Array.from({ length: spec.spikes }, (_, k) => {
            const a = (k / spec.spikes) * TAU;
            return p(ball(spec.r * 0.36, 10), spec.bump, Math.sin(a) * spec.r * 0.88, Math.sin(k * 2) * 3, Math.cos(a) * spec.r * 0.88);
        }),
        p(ball(spec.r * 0.34, 10), spec.bump, 0, spec.r * 0.78, 0),
    ], { roughness: 0.78 }));
    const eyes = [-1, 1].map(s => hung(body, smooth('germ.eye', () => [
        p(ball(3.2, 12), WHITE, 0, 0, 0, { sz: 0.55 }),
        p(ball(1.5, 10), DARK, 0, 0, 1.4, { sz: 0.55 }),
    ]), s * spec.r * 0.36, spec.r * 0.16, spec.r * 0.84));
    return { root, body, eyes };
}

// --- Baron Fever (Stage 3 Sequence Boss) --------------------------------------------------------------------------------------------
export function baronFever() {
    const root = new THREE.Group(), body = group(root, 0, 22, 0);
    // Chunky hot-water-bottle torso + knitted red/white scarf + thermometer frame on his chest!
    body.add(smooth('baron.torso', () => [
        p(cushion(50, 62, 34, 14, 0.6), 0xe24a3c, 0, 32, 0),
        p(cushion(40, 52, 36, 10, 0.5), 0xc8342a, 0, 32, 0),
        // Knitted scarf around his neck
        p(new THREE.TorusGeometry(20, 6.2, 10, 24), GOLD, 0, 64, 0, { rx: Math.PI / 2 }),
        p(cushion(9, 28, 4.5, 2), GOLD, 16, 48, 18, { rz: -0.15 }),
        p(cushion(9, 6, 4.8, 1.2), WHITE, 16.5, 42, 18.2, { rz: -0.15 }),
        // Glass thermometer casing embedded on his belly
        p(cushion(14, 46, 7, 4), WHITE, 0, 31, 17),
        p(ball(9.5, 16), RED, 0, 11, 19.5),
        ...Array.from({ length: 5 }, (_, k) => p(cushion(3.4, 1.2, 1.5, 0.3), DARK, 5.5, 19 + k * 7, 20.6)),
    ], { roughness: 0.62 }));

    // Dynamic mercury column (scales down & turns from hot red to calm green as fever drops!)
    const mercury = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.6, 36, 14),
        new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0x9a180c, roughness: 0.25 })
    );
    mercury.position.set(0, 32, 20.4);
    mercury.userData.noHit = true;
    body.add(mercury);

    const head = group(body, 0, 82, 0);
    head.add(smooth('baron.head', () => [
        p(ball(20, 20), 0xf69888, 0, 0, 0, { sy: 0.94 }),
        // Rosy feverish cheeks
        ...[-1, 1].map(s => p(ball(5.2, 12), 0xff5a5a, s * 13, -4, 14, { sz: 0.45 })),
        // Rubber hot-water-bottle stopper crown
        p(cyl(8.5, 6.2, 10, 18), 0xd8322a, 0, 20, 0),
        p(cyl(11, 10.5, 4, 18), WHITE, 0, 25, 0),
    ], { roughness: 0.65 }));

    const eyes = [-1, 1].map(s => hung(head, smooth('baron.eye', () => [
        p(ball(5.2, 16), 0xfffdf6, 0, 0, 0, { sz: 0.55 }),
        p(ball(2.6, 12), DARK, 0, 0, 2.2, { sz: 0.55 }),
        p(ball(0.9, 8), 0xffffff, 0.9, 1.1, 3.2),
    ]), s * 7.8, 3, 17));
    const brows = [-1, 1].map(s => hung(head, smooth('baron.brow', () => [p(cushion(12, 3.6, 4, 1.5), 0x6a281e)]), s * 7.8, 10.5, 18.4));
    const mouth = hung(head, smooth('baron.mouth', () => [p(ball(5.6, 14), 0x6a1c18, 0, 0, 0, { sz: 0.4 })]), 0, -9, 18.2);

    // Ice-pack cap (becomes visible after Phase 1!)
    const iceCap = hung(head, smooth('baron.iceCap', () => [
        p(ball(13.5, 16), 0x58d4f0, 0, 0, 0, { sy: 0.52 }),
        p(cyl(4, 4.4, 3.5, 14), WHITE, 0, 7.5),
    ], { roughness: 0.35 }), 0, 22, 2);
    iceCap.visible = false;

    // Cozy patch quilt draped around him when cured!
    const quilt = hung(body, smooth('baron.quilt', () => [
        p(cyl(34, 38, 38, 22), 0x76b8e8, 0, 22, 0),
        p(new THREE.TorusGeometry(35, 3, 8, 22), 0xffe08a, 0, 41, 0, { rx: Math.PI / 2 }),
    ], { roughness: 0.92 }), 0, 0, 0);
    quilt.visible = false;

    const legs = [-1, 1].map(s => {
        const g = group(root, s * 13, 22, 0);
        g.add(smooth('baron.leg', () => [
            p(cyl(6.2, 6.2, 18, 14), 0xb82e24, 0, -9),
            p(cushion(15, 7, 20, 3), 0x426ea8, 0, -18, 4), // cozy blue slippers!
        ]));
        return g;
    });
    const arms = [-1, 1].map(s => {
        const g = group(body, s * 28, 48, 0);
        g.add(smooth('baron.arm', () => [
            p(cyl(5.5, 5, 24, 14), 0xd83a2e, 0, -10, 4, { rx: 0.3 }),
            p(ball(6.4, 14), GOLD, 0, -22, 8), // mittens!
        ]));
        return g;
    });

    return { root, body, head, eyes, brows, mouth, arms, legs, mercury, iceCap, quilt };
}

// --- 3D Props beside Baron Fever's Treatment Pads (Stage 3) -------------------------------------------------------------------------
export function stationProp(id) {
    const root = new THREE.Group();
    if (id === 'ice') {
        root.add(smooth('pad.ice', () => [
            p(cushion(22, 14, 22, 4), 0x58d4f0, 0, 7),
            p(cushion(16, 4, 16, 1.5), WHITE, 0, 15),
            p(cyl(4.5, 5, 5, 14), 0x2e8ad8, 0, 18),
        ]));
    } else if (id === 'ecg') {
        root.add(smooth('pad.ecg', () => [
            p(cushion(24, 20, 16, 3), WHITE, 0, 12),
            p(cushion(18, 12, 2, 1), 0x162838, 0, 14, 8),
            p(tube([[-7, 14, 9.2], [-3, 14, 9.2], [-1, 18.5, 9.2], [1, 10, 9.2], [3, 15.5, 9.2], [7, 14, 9.2]], 0.7, 12, 6), 0x54ff98),
        ], { emissive: 0x0a2216 }));
    } else if (id === 'tea') {
        root.add(smooth('pad.tea', () => [
            p(ball(12, 18), GOLD, 0, 11, 0, { sy: 0.85 }),
            p(cyl(5.5, 6.5, 4, 14), WHITE, 0, 21),
            p(tube([[0, 11, 9], [0, 16, 18]], 2.2, 8, 8), GOLD),
        ]));
    } else if (id === 'quilt') {
        root.add(smooth('pad.quilt', () => [
            p(cushion(26, 6, 20, 2.5), LAVENDER, 0, 3),
            p(cushion(24, 6, 18, 2.5), 0xf6d48a, 0, 9),
            p(cushion(22, 6, 16, 2.5), MINT, 0, 15),
        ]));
    } else {
        // Heart cushion at center
        root.add(smooth('pad.heart', () => [
            p(ball(7, 14), 0xff6b84, -4.5, 11, 0),
            p(ball(7, 14), 0xff6b84, 4.5, 11, 0),
            p(cyl(0.5, 9.5, 13, 14), 0xff6b84, 0, 4.5, 0, { rx: Math.PI }),
        ]));
    }
    return root;
}
