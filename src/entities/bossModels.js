/**
 * Freaky mode boss models (entities/bosses.js). Each is a rig: moving joints, the simple shapes it collides with
 * (never drawn) and the detailed looks (looks/bosses.js) hung on the same joints. Each builder returns
 * { group, height, emitter, glow, parts, animate(t, b) }:
 *   group    origin at the body's centre (the boss's hit sphere); +Z faces the player
 *   emitter  Object3D its beam and shots come from
 *   head     the part that turns to aim (entities/bosses.js faceAim points it along the aim); the kraken has none
 *   glow     materials whose emissive intensity follows the charge of an attack (b.charge 0…1)
 *   parts    what can be shot off, in order: each node holds everything of that part (hit shapes and looks) and nothing
 *            else. Set visible = false and a stump, socket or scar shows underneath
 *   setOpen  (golem) k = 0…1: how far the rocks over its core stand open
 *   animate  called every step: t = seconds alive, b = the boss state (charge, enraged, attack, walking)
 */
import { offSeed } from '../core/offSeed.js';
import { glowLook, hullOnly, wear } from './looks/creature.js';
import { alienLooks, golemLooks, kaijuLooks, krakenLooks, titanLooks, zombotLooks } from './looks/bosses.js';

/** What the hit shapes are made of: nothing anyone sees. */
const HULL = offSeed(() => new THREE.MeshBasicMaterial());
/** A hit shape: a mesh that is only collided with. */
function mesh(geo, x = 0, y = 0, z = 0, parent = null) {
    const m = new THREE.Mesh(geo, HULL);
    m.position.set(x, y, z);
    parent?.add(m);
    return m;
}
const pivot = (x, y, z, parent) => { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; };
/** A chain of tapering cylinder segments; returns the joints (each the parent of the next) for waving. */
function chain(parent, n, len, r0, r1, dir = new THREE.Vector3(0, 1, 0)) {
    const joints = [];
    let p = parent;
    for (let i = 0; i < n; i++) {
        const j = new THREE.Group();
        if (i) j.position.copy(dir).multiplyScalar(len);
        p.add(j);
        const r = r0 + (r1 - r0) * (i / n), rn = r0 + (r1 - r0) * ((i + 1) / n);
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(rn, r, len, 14), HULL);
        seg.position.copy(dir).multiplyScalar(len / 2);
        seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        j.add(seg);
        joints.push(j); p = j;
    }
    return joints;
}

/** Hang the looks `name`0, `name`1 … on a chain's joints. */
const wearChain = (joints, looks, name) => joints.forEach((j, i) => wear(j, looks[name + i]));

/** The building blocks, shared with the mythical bosses (mythModels.js). */
export { chain, mesh, pivot, wearChain };

// --- Kaiju: a towering reptile with glowing dorsal plates and an atomic breath ---------------------------------------
export function buildKaiju() {
    const g = new THREE.Group(), L = kaijuLooks(), plate = glowLook(0x4aa8ff, 0.25);
    const body = mesh(new THREE.SphereGeometry(18, 20, 16), 0, 0, 0, g); body.scale.set(1, 1.55, 1.1); body.rotation.x = 0.18;
    mesh(new THREE.SphereGeometry(14, 16, 12), 0, -2, 8, g).scale.set(0.95, 1.5, 0.6);
    const legs = [-1, 1].map(s => {
        const hip = pivot(s * 11, -22, -2, g);
        mesh(new THREE.CylinderGeometry(7, 9, 30, 16), 0, -14, 0, hip);
        mesh(new THREE.BoxGeometry(12, 5, 18), 0, -30, 4, hip);
        return hip;
    });
    const arms = [-1, 1].map(s => {
        const sh = pivot(s * 16, 12, 8, g);
        mesh(new THREE.CylinderGeometry(2.6, 3.4, 16, 14), 0, -6, 4, sh).rotation.x = -0.9;
        for (let i = -1; i <= 1; i++) mesh(new THREE.ConeGeometry(0.9, 4, 10), i * 1.6, -11, 11, sh).rotation.x = -1.6;
        return sh;
    });
    const neck = pivot(0, 26, 6, g);
    mesh(new THREE.CylinderGeometry(7, 10, 12, 16), 0, 2, 0, neck).rotation.x = 0.4;
    const head = pivot(0, 9, 5, neck);
    mesh(new THREE.BoxGeometry(13, 10, 20), 0, 0, 4, head);
    const jaw = pivot(0, -4, -2, head);
    mesh(new THREE.BoxGeometry(11, 3.5, 18), 0, -1.5, 6, jaw);
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(1.4, 12, 10), s * 5, 2.5, 9, head); mesh(new THREE.ConeGeometry(1.6, 4, 10), s * 4, 6, -2, head).rotation.x = -0.6; }
    const emitter = pivot(0, -1, 15, head);
    // Tail: six segments trailing back and down
    const tailBase = pivot(0, -18, -14, g); tailBase.rotation.x = -2.1;
    const tail = chain(tailBase, 6, 10, 9, 2);
    // Dorsal plates down the back, in three clusters that break off one by one, and down the tail
    const parts = [0, 1, 2].map(() => pivot(0, 0, 0, g));
    for (let i = 0; i < 6; i++) { const p = mesh(new THREE.ConeGeometry(3.4 - i * 0.35, 9 - i * 0.6, 4), 0, 24 - i * 8, -14 + i * 0.8, parts[i >> 1]); p.rotation.x = -0.35; p.scale.z = 0.35; }
    tail.forEach((j, i) => { const p = mesh(new THREE.ConeGeometry(2.4 - i * 0.3, 6 - i * 0.6, 4), 0, 5, 5, j); p.scale.z = 0.35; p.rotation.x = 1.6; });
    hullOnly(g);
    wear(g, L.torso); wear(neck, L.neck); wear(head, L.head); wear(jaw, L.jaw); wearChain(tail, L, 'tail');
    legs.forEach((l, i) => wear(l, i ? L.legR : L.legL)); arms.forEach((a, i) => wear(a, i ? L.armR : L.armL));
    parts.forEach((p, i) => wear(p, L[`plates${i}Glow`], plate)); tail.forEach((j, i) => wear(j, L[`tailPlate${i}Glow`], plate));
    g.scale.setScalar(1.25);
    return {
        group: g, height: 110, emitter, head, glow: [plate], parts,
        animate(t, b) {
            tail.forEach((j, i) => { j.rotation.z = Math.sin(t * 1.4 - i * 0.7) * 0.18; });
            neck.rotation.x = -0.15 + Math.sin(t * 0.9) * 0.06 - b.charge * 0.25;
            jaw.rotation.x = 0.1 + (b.attack ? 0.45 : 0.05 * (1 + Math.sin(t * 2)));
            arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 1.6 + i * Math.PI) * 0.25; });
            legs.forEach((l, i) => { l.rotation.x = b.walking ? Math.sin(t * 2.2 + i * Math.PI) * 0.3 : 0; });
            plate.emissiveIntensity = 0.25 + b.charge * 2.5 + (b.enraged ? 0.3 * (1 + Math.sin(t * 8)) : 0);
        },
    };
}

// --- Kraken: a giant mantle with eight writhing tentacles ------------------------------------------------------------
export function buildKraken() {
    const g = new THREE.Group(), L = krakenLooks(), eyes = glowLook(0xffc84a, 0.9);
    const mantle = pivot(0, 26, -4, g); mantle.rotation.x = -0.25;
    mesh(new THREE.SphereGeometry(20, 24, 20), 0, 0, 0, mantle).scale.set(1, 1.75, 1.05);
    mesh(new THREE.SphereGeometry(16, 20, 16), 0, 0, 2, g).scale.set(1.1, 0.75, 1.1);
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(4.5, 20, 16), s * 10, 4, 12, g); mesh(new THREE.SphereGeometry(2, 16, 12), s * 10.5, 4.3, 16, g).scale.set(0.6, 1.4, 0.6); }
    const emitter = pivot(0, 0, 17, g), bases = [], arms = [];
    for (let i = 0; i < 8; i++) { // half a step round, so that two pairs of arms are in front
        const a = ((i + 0.5) / 8) * Math.PI * 2, base = pivot(Math.sin(a) * 12, -6, Math.cos(a) * 12, g);
        base.rotation.set(Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2);
        bases.push(base); arms.push(chain(base, 7, 7.5, 3.6, 0.8));
    }
    hullOnly(g);
    wear(mantle, L.mantle); wear(g, L.head); wear(g, L.eyesGlow, eyes); wear(g, L.pupils); arms.forEach(joints => wearChain(joints, L, 'arm'));
    g.scale.setScalar(1.3);
    return {
        group: g, height: 90, emitter, glow: [eyes], parts: [0, 7, 1, 6].map(i => bases[i]), // the four in front
        animate(t, b) {
            arms.forEach((joints, k) => joints.forEach((j, i) => { j.rotation.x = Math.sin(t * 1.7 + k + i * 0.6) * (0.22 + b.charge * 0.2); j.rotation.z = Math.cos(t * 1.3 + k * 0.7 + i * 0.5) * 0.18; }));
            mantle.rotation.x = -0.25 + Math.sin(t * 0.8) * 0.08;
            eyes.emissiveIntensity = 0.9 + b.charge * 2 + (b.enraged ? 0.6 : 0);
        },
    };
}

// --- Magma golem: basalt boulders held together by molten rock --------------------------------------------------------
export function buildGolem() {
    const g = new THREE.Group(), L = golemLooks(), lava = glowLook(0xff5a10, 1.4);
    const rockAt = (r, x, y, z, parent = g) => mesh(new THREE.DodecahedronGeometry(r, 1), x, y, z, parent).rotation.set(x * 0.13, y * 0.07, z * 0.11);
    rockAt(19, 0, 6, 0); rockAt(12, 0, -14, 2);
    // The chest core behind its two rocks, which slide apart (setOpen)
    const heart = pivot(0, 0, 0, g), core = pivot(0, 8, 15, heart), doors = [-1, 1].map(() => pivot(0, 0, 0, heart));
    mesh(new THREE.IcosahedronGeometry(6, 1), 0, 0, 0, core);
    for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(1.2, 9 + i, 1.2), -12 + i * 5, 4 + (i % 2) * 6, 15.5, g).rotation.z = i % 2 ? 0.6 : -0.5;
    const head = pivot(0, 28, 4, g);
    rockAt(8, 0, 0, 0, head);
    for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(3, 1.4, 1), s * 3.2, 1, 7.5, head);
    const mouth = pivot(0, -3, 7.5, head);
    mesh(new THREE.BoxGeometry(6, 1.2, 1), 0, 0, 0, mouth);
    const fists = [];
    const arms = [-1, 1].map(s => {
        const sh = pivot(s * 21, 14, 0, g), fist = pivot(0, 0, 0, sh);
        rockAt(7, 0, 0, 0, sh); rockAt(6, s * 2, -12, 3, sh); rockAt(8.5, s * 3, -25, 6, fist);
        mesh(new THREE.IcosahedronGeometry(3, 1), s * 3, -25, 13, fist);
        fists.push(fist);
        return sh;
    });
    const legs = [-1, 1].map(s => { const hip = pivot(s * 9, -24, 0, g); rockAt(8, 0, -6, 0, hip); rockAt(9, 0, -19, 3, hip); return hip; });
    const emitter = pivot(0, -3, 9, head);
    hullOnly(g);
    const both = (node, name, side = '') => { wear(node, L[name + side]); wear(node, L[`${name}${side}Glow`], lava); };
    wear(g, L.torso); wear(g, L.torsoGlow, lava); wear(core, L.coreGlow, lava); wear(head, L.head); wear(head, L.headGlow, lava); wear(mouth, L.mouthGlow, lava);
    ['L', 'R'].forEach((side, i) => { both(doors[i], 'door', side); both(arms[i], 'arm', side); both(fists[i], 'fist', side); wear(legs[i], L.leg); wear(legs[i], L.legGlow, lava); });
    g.scale.setScalar(1.3);
    return {
        group: g, height: 100, emitter, head, glow: [lava], parts: [...fists, heart],
        setOpen(k) { doors.forEach((d, i) => { const s = i ? 1 : -1; d.position.set(s * 6.4 * k, 0, -1.6 * k); d.rotation.y = s * 0.3 * k; }); },
        animate(t, b) {
            lava.emissiveIntensity = 1.1 + 0.4 * Math.sin(t * 3) + b.charge * 2 + (b.enraged ? 0.8 : 0);
            core.rotation.y = t * 0.7; core.scale.setScalar(1 + 0.08 * Math.sin(t * 4));
            arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 1.1 + i * Math.PI) * 0.3 - b.charge * 1.4; });
            legs.forEach((l, i) => { l.rotation.x = b.walking ? Math.sin(t * 1.8 + i * Math.PI) * 0.25 : 0; });
            head.rotation.y = Math.sin(t * 0.6) * 0.2; mouth.scale.y = 1 + b.charge * 2;
        },
    };
}

// --- TITAN-9: a rampaging mech with shoulder missile pods, a reactor on its back and an eye laser ------------------------
export function buildRobot() {
    const g = new THREE.Group(), L = titanLooks(), visor = glowLook(0xff2a2a, 1.4), vent = glowLook(0xffa040, 0.6), plasma = glowLook(0x40c8ff, 1.2);
    mesh(new THREE.BoxGeometry(30, 24, 18), 0, 12, 0, g);
    mesh(new THREE.BoxGeometry(20, 8, 14), 0, -4, 0, g);
    const head = pivot(0, 28, 1, g);
    mesh(new THREE.BoxGeometry(12, 9, 11), 0, 0, 0, head);
    mesh(new THREE.BoxGeometry(10, 2.4, 0.8), 0, 0.5, 5.6, head);
    mesh(new THREE.CylinderGeometry(0.3, 0.3, 8, 8), 4, 8, -2, head);
    const pods = [-1, 1].map(s => {
        const pod = pivot(s * 18, 26, -2, g);
        mesh(new THREE.BoxGeometry(9, 8, 12.4), 0, 0, 0.2, pod);
        return pod;
    });
    const reactor = pivot(0, 14, -13, g);
    mesh(new THREE.BoxGeometry(14, 14, 7), 0, 0, 0, reactor);
    const arms = [-1, 1].map(s => {
        const sh = pivot(s * 19, 16, 0, g);
        mesh(new THREE.BoxGeometry(7, 16, 7), 0, -8, 0, sh);
        const fore = pivot(0, -16, 0, sh);
        mesh(new THREE.BoxGeometry(8, 14, 8), 0, -7, 2, fore);
        mesh(new THREE.CylinderGeometry(1.6, 1.6, 10, 16), 0, -10, 9, fore).rotation.x = Math.PI / 2;
        return { sh, fore };
    });
    const legs = [-1, 1].map(s => {
        const hip = pivot(s * 8, -8, 0, g);
        mesh(new THREE.BoxGeometry(8, 20, 9), 0, -10, 0, hip);
        const knee = pivot(0, -20, 0, hip);
        mesh(new THREE.BoxGeometry(9, 20, 10), 0, -10, 1, knee);
        mesh(new THREE.BoxGeometry(11, 4, 16), 0, -21, 3, knee);
        return { hip, knee };
    });
    const emitter = pivot(0, 0.5, 6.5, head);
    hullOnly(g);
    wear(g, L.torso); wear(g, L.ventsGlow, vent); wear(head, L.head); wear(head, L.visorGlow, visor); wear(reactor, L.reactor); wear(reactor, L.reactorGlow, plasma);
    pods.forEach(p => wear(p, L.pod)); arms.forEach(({ sh, fore }) => { wear(sh, L.upper); wear(fore, L.fore); }); legs.forEach(({ hip, knee }) => { wear(hip, L.thigh); wear(knee, L.shin); });
    g.scale.setScalar(1.35);
    return {
        group: g, height: 110, emitter, head, pods, glow: [visor], parts: [...pods, reactor],
        animate(t, b) {
            const w = b.walking ? 1 : 0.15;
            legs.forEach(({ hip, knee }, i) => { const ph = t * 2.4 + i * Math.PI; hip.rotation.x = Math.sin(ph) * 0.35 * w; knee.rotation.x = Math.max(0, -Math.sin(ph)) * 0.5 * w; });
            arms.forEach(({ sh, fore }, i) => { sh.rotation.x = -Math.sin(t * 2.4 + i * Math.PI) * 0.3 * w - b.charge * 0.6; fore.rotation.x = -0.4; });
            head.rotation.y = Math.sin(t * 0.7) * 0.3;
            visor.emissiveIntensity = 1.4 + b.charge * 3 + (b.enraged ? Math.abs(Math.sin(t * 10)) : 0);
            vent.emissiveIntensity = 0.6 + b.charge; plasma.emissiveIntensity = 1.2 + 0.3 * Math.sin(t * 5) + b.charge * 1.5;
            pods.forEach(p => { p.rotation.x = b.attack === 'missiles' ? -0.5 : 0; });
        },
    };
}

// --- Specimen 47: an escaped alien with glowing sacs, claws and a stinger ------------------------------------------------
export function buildAlien() {
    const g = new THREE.Group(), L = alienLooks(), acid = glowLook(0x55ee44, 1.2);
    mesh(new THREE.SphereGeometry(12, 20, 16), 0, 0, 0, g).scale.set(1, 0.9, 1.8);
    mesh(new THREE.SphereGeometry(10, 20, 16), 0, 2, -20, g).scale.set(1, 0.9, 1.4);
    const sacs = [];
    for (let i = 0; i < 5; i++) { const sac = pivot(i % 2 ? 4 : -4, 9, -14 - i * 3, g); mesh(new THREE.SphereGeometry(2.4, 16, 12), 0, 0, 0, sac); sacs.push(sac); }
    const head = pivot(0, 6, 18, g);
    mesh(new THREE.ConeGeometry(6, 22, 16), 0, 4, -6, head).rotation.x = -1.9;
    const jaw = pivot(0, -2, 4, head);
    mesh(new THREE.BoxGeometry(6, 2.5, 9), 0, -1, 3, jaw);
    for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(1.2, 12, 10), s * 3, 1.5, 6, head);
    const emitter = pivot(0, -1, 9, head);
    const limbs = [];
    for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1, hip = pivot(side * 9, -2, 8 - Math.floor(i / 2) * 9, g);
        mesh(new THREE.CylinderGeometry(1.4, 2, 18, 12), side * 6, 4, 0, hip).rotation.z = -side * 1.1;
        mesh(new THREE.CylinderGeometry(0.6, 1.4, 22, 12), side * 15, -9, 0, hip).rotation.z = side * 0.35;
        limbs.push(hip);
    }
    const tailBase = pivot(0, 4, -32, g); tailBase.rotation.x = -1.2;
    const tail = chain(tailBase, 6, 6, 3, 0.8), tip = tail[tail.length - 1];
    mesh(new THREE.ConeGeometry(1.4, 6, 12), 0, 6, 0, tip);
    hullOnly(g);
    wear(g, L.torso); wear(head, L.head); wear(head, L.eyesGlow, acid); wear(jaw, L.jaw); wearChain(tail, L, 'tail'); wear(tip, L.stingGlow, acid);
    sacs.forEach(s => wear(s, L.sacGlow, acid)); limbs.forEach((l, i) => wear(l, i % 2 ? L.limbR : L.limbL));
    g.scale.setScalar(1.4);
    return {
        group: g, height: 70, emitter, head, glow: [acid], parts: sacs,
        animate(t, b) {
            sacs.forEach((s, i) => s.scale.setScalar(1 + 0.25 * Math.sin(t * 4 + i) + b.charge * 0.5));
            tail.forEach((j, i) => { j.rotation.x = Math.sin(t * 2 - i * 0.6) * 0.25; j.rotation.z = Math.cos(t * 1.4 - i * 0.5) * 0.2; });
            limbs.forEach((l, i) => { l.rotation.x = Math.sin(t * (b.walking ? 5 : 1.5) + i) * 0.25; });
            jaw.rotation.x = b.attack ? 0.6 : 0.1 + 0.1 * Math.sin(t * 3);
            head.rotation.y = Math.sin(t * 1.1) * 0.25;
            acid.emissiveIntensity = 1.2 + b.charge * 2.5 + (b.enraged ? 0.8 : 0);
        },
    };
}

// --- Stahlmond Zombot: an iron robo-zombie from the dark side of the Moon, flying on rocket thrusters ------------------
export function buildZombot() {
    const g = new THREE.Group(), L = zombotLooks(), eye = glowLook(0xff2020, 2), flame = glowLook(0xff8a2a, 2.2);
    mesh(new THREE.BoxGeometry(22, 26, 14), 0, 0, 0, g);
    mesh(new THREE.BoxGeometry(24, 4, 15), 0, -14, 0, g); // moon-dust belt
    const head = pivot(0, 19, 1, g);
    mesh(new THREE.SphereGeometry(7, 20, 16), 0, 0, 0, head);
    mesh(new THREE.BoxGeometry(10, 4, 4), 0, -4, 5, head); // iron jaw plate
    mesh(new THREE.SphereGeometry(2.6, 20, 16), 3, 1.5, 6, head);
    mesh(new THREE.SphereGeometry(7.6, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0, 1, 0, head);
    mesh(new THREE.ConeGeometry(1.4, 7, 12), 0, 11, 0, head); // spike
    const emitter = pivot(3, 1.5, 8, head);
    const cannonArm = pivot(-14, 8, 0, g);
    mesh(new THREE.BoxGeometry(7, 16, 7), 0, -6, 0, cannonArm);
    mesh(new THREE.CylinderGeometry(2.6, 3.2, 16, 16), 0, -14, 7, cannonArm).rotation.x = Math.PI / 2;
    const clawArm = pivot(14, 8, 0, g);
    mesh(new THREE.CylinderGeometry(2.4, 3, 18, 14), 0, -8, 2, clawArm);
    for (let i = -1; i <= 1; i++) mesh(new THREE.ConeGeometry(0.9, 6, 10), i * 2, -19, 4, clawArm).rotation.x = Math.PI;
    const flames = [], rockets = [-1, 1].map(s => {
        const rocket = pivot(s * 6, 2, -10, g), burn = pivot(0, -13, 0, rocket);
        mesh(new THREE.CylinderGeometry(3, 3.6, 14, 16), 0, 0, 0, rocket);
        mesh(new THREE.ConeGeometry(2.8, 12, 16), 0, 0, 0, burn).rotation.x = Math.PI;
        flames.push(burn);
        return rocket;
    });
    hullOnly(g);
    wear(g, L.torso); wear(head, L.head); wear(head, L.lensGlow, eye); wear(cannonArm, L.cannon); wear(clawArm, L.claw);
    rockets.forEach(r => wear(r, L.rocket)); flames.forEach(f => { wear(f, L.flameGlow, flame).castShadow = false; });
    g.scale.setScalar(1.45);
    return {
        group: g, height: 75, emitter, head, glow: [eye], flies: true, parts: [...rockets, cannonArm],
        animate(t, b) {
            flames.forEach((f, i) => { f.scale.set(1, 0.8 + 0.4 * Math.abs(Math.sin(t * 23 + i * 2)), 1); });
            cannonArm.rotation.x = -0.4 - b.charge * 0.9 + Math.sin(t * 1.3) * 0.1;
            clawArm.rotation.x = Math.sin(t * 2.1) * 0.4; clawArm.rotation.z = 0.2 + Math.sin(t * 3.3) * 0.15;
            head.rotation.z = Math.sin(t * 2.7) * 0.12; head.rotation.y = Math.sin(t * 0.9) * 0.3;
            eye.emissiveIntensity = 2 + b.charge * 3 + (b.enraged ? 1.5 * Math.abs(Math.sin(t * 12)) : 0);
        },
    };
}
