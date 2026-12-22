/**
 * Mythical boss models (entities/bosses.js), built the same way and with the same contract as bossModels.js:
 * { group, height, emitter, head, glow, parts, animate(t, b) } — plus `heads` / `emitters` for the hydra (every head aims,
 * shots come from each in turn).
 *
 *   dragon   VYRMATHRAX   a winged fire-wyrm: horned head on a long neck, bat wings with finger bones, spiked tail
 *   serpent  LEVIATHAN    a sea serpent: a frilled head rearing on its neck, coils arching out of the waves
 *   phoenix  PYRRHAX      a firebird: blazing wings of long feathers, a crest of flame and streaming tail plumes
 *   hydra    THE HYDRA    a squat marsh beast with three heads on swaying necks
 */
import { chain, mesh, pivot, wearChain } from './bossModels.js';
import { glowLook, hullOnly, wear } from './looks/creature.js';
import { DRAGON_NECK, DRAGON_TAIL, HYDRA_TAIL, PHOENIX_NECK, SERPENT_NECK, dragonLooks, hydraLooks, hydraNeck, phoenixLooks, serpentLooks } from './looks/myths.js';

/** A flat triangle fan from pts[0] through the rest: what a wing is hit by. */
function membrane(pts, parent) {
    const pos = [];
    for (let i = 1; i < pts.length - 1; i++) pos.push(...pts[0], ...pts[i], ...pts[i + 1]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return mesh(geo, 0, 0, 0, parent);
}
/** A bone (cylinder) from a to b, inside `parent`. */
function bone(a, b, r0, r1, parent) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), m = mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 8), 0, 0, 0, parent);
    m.position.copy(A).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}
/** The end of a chain (where the next part attaches). */
function chainEnd(joints, dir, len) { const p = new THREE.Group(); p.position.copy(dir).multiplyScalar(len); joints[joints.length - 1].add(p); return p; }

// --- Dragon: VYRMATHRAX, the Ember Wyrm ------------------------------------------------------------------------------
export function buildDragon() {
    const g = new THREE.Group(), L = dragonLooks(), fire = glowLook(0xff7a1a, 0.4), trunk = pivot(0, 0, 0, g);
    mesh(new THREE.SphereGeometry(11, 22, 16), 0, 0, 0, trunk).scale.set(1, 0.9, 2.1);
    mesh(new THREE.SphereGeometry(7.5, 18, 12), 0, -3.5, 11, trunk).scale.set(1, 0.8, 1.3); // the furnace in its chest
    const neck = chain(pivot(0, 4, 18, trunk), 4, 6.5, 5.6, 3.6, DRAGON_NECK), head = chainEnd(neck, DRAGON_NECK, 6.5);
    mesh(new THREE.BoxGeometry(7, 6, 10), 0, 0, 3, head);
    mesh(new THREE.BoxGeometry(5, 3.6, 8), 0, -0.6, 10.5, head);
    const jaw = pivot(0, -2.6, 5, head);
    mesh(new THREE.BoxGeometry(4.6, 1.4, 10), 0, 0, 4.5, jaw);
    for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.9, 12, 10), s * 2.9, 1.4, 6.5, head);
    const emitter = pivot(0, -1.4, 15, head);
    const wings = [-1, 1].map(s => {
        const sh = pivot(s * 7, 7, 6, trunk), tip = [s * 38, 4, -2];
        bone([0, 0, 0], tip, 2, 0.9, sh);
        membrane([[0, 0, 0], tip, [s * 43, 0, -13], [s * 33, -1, -27], [s * 20, -1, -25], [s * 8, -1, -18], [0, 0, -12]], sh);
        sh.userData.side = s;
        return sh;
    });
    // Tail with a spade, and tucked legs
    const tail = chain(pivot(0, -1, -21, trunk), 7, 5.5, 4.6, 0.9, DRAGON_TAIL), spade = chainEnd(tail, DRAGON_TAIL, 5.5);
    membrane([[0, 0, 0], [-3.5, 0, -2], [0, 0, -6], [3.5, 0, -2]], spade);
    const legs = [[-6, 10], [6, 10], [-7, -10], [7, -10]].map(([x, z]) => {
        const leg = pivot(x, -7, z, trunk);
        mesh(new THREE.CylinderGeometry(1.8, 2.4, 9, 10), 0, -4, 0, leg).rotation.x = 0.6;
        leg.rotation.x = -0.5;
        return leg;
    });
    hullOnly(g);
    wear(trunk, L.torso); wear(trunk, L.furnaceGlow, fire); wearChain(neck, L, 'neck'); wear(head, L.head); wear(head, L.nostrilsGlow, fire); wear(jaw, L.jaw);
    wings.forEach((w, i) => wear(w, i ? L.wingR : L.wingL)); wearChain(tail, L, 'tail'); wear(spade, L.spade); legs.forEach(l => wear(l, L.leg));
    g.scale.setScalar(1.3);
    return {
        group: g, height: 70, emitter, head, glow: [fire], parts: wings,
        animate(t, b) {
            const flap = Math.sin(t * (b.enraged ? 4.4 : 3.1));
            wings.forEach(w => { w.rotation.z = -w.userData.side * flap * 0.55; w.rotation.y = w.userData.side * 0.12 * Math.cos(t * 3.1); });
            trunk.position.y = -flap * 1.2;
            tail.forEach((j, i) => { j.rotation.y = Math.sin(t * 1.6 - i * 0.6) * 0.16; j.rotation.x = Math.sin(t * 1.1 - i * 0.5) * 0.06; });
            neck.forEach((j, i) => { j.rotation.y = Math.sin(t * 0.9 - i * 0.5) * 0.05; });
            jaw.rotation.x = 0.1 + (b.attack ? 0.55 : 0.05 * (1 + Math.sin(t * 2)));
            fire.emissiveIntensity = 0.4 + b.charge * 3 + (b.enraged ? 0.6 * (1 + Math.sin(t * 9)) : 0);
        },
    };
}

// --- Sea serpent: LEVIATHAN, Serpent of the Abyss --------------------------------------------------------------------
export function buildSerpent() {
    const g = new THREE.Group(), L = serpentLooks(), lume = glowLook(0x7af7ff, 0.5);
    // The neck rears out of the water at the group's origin
    const neck = chain(g, 5, 8, 7, 4.4, SERPENT_NECK), head = chainEnd(neck, SERPENT_NECK, 8);
    mesh(new THREE.SphereGeometry(5.5, 20, 14), 0, 1, 3, head).scale.set(1, 0.8, 1.6);
    mesh(new THREE.ConeGeometry(3.2, 9, 14), 0, 0, 11, head).rotation.x = Math.PI / 2;
    const jaw = pivot(0, -2, 5, head);
    mesh(new THREE.ConeGeometry(2.6, 9, 12), 0, -0.6, 4.5, jaw).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) {
        mesh(new THREE.SphereGeometry(1.1, 12, 10), s * 3.6, 2.6, 7, head);
        membrane([[s * 4, 1, 0], [s * 11, 6, -4], [s * 12, 0, -7], [s * 10, -4, -5], [s * 4, -2, -1]], head); // side frills
    }
    const emitter = pivot(0, -0.6, 15, head);
    // Coils arching out of the waves behind it, and a tail fin
    const waves = [], coils = [];
    for (let i = 0; i < 4; i++) {
        const wave = pivot(0, 0, -16 - i * 19, g), coil = pivot(0, 0, 0, wave);
        wave.rotation.y = Math.PI / 2;
        mesh(new THREE.TorusGeometry(10 - i * 1.4, 4.4 - i * 0.6, 14, 28, Math.PI), 0, 0, 0, coil);
        waves.push(wave); coils.push(coil);
    }
    const tailFin = pivot(0, 0, -96, g);
    membrane([[0, 0, 0], [0, 10, -6], [0, 2, -12], [0, -2, -8]], tailFin);
    hullOnly(g);
    wearChain(neck, L, 'neck'); neck.forEach((j, i) => wear(j, L[`lamps${i}Glow`], lume)); wear(head, L.head); wear(jaw, L.jaw); wear(tailFin, L.tailFin);
    coils.forEach((c, i) => { wear(c, L[`coil${i}`]); wear(c, L[`coilLamps${i}`], lume); wear(waves[i], L[`stump${i}`]); });
    g.scale.setScalar(1.3);
    return {
        group: g, height: 60, emitter, head, glow: [lume], parts: [...coils].reverse(), // from the tail end
        animate(t, b) {
            waves.forEach((w, i) => { w.position.y = Math.sin(t * 1.3 - i * 0.9) * 2.4 - 1; });
            tailFin.rotation.y = Math.sin(t * 2) * 0.4;
            neck.forEach((j, i) => { j.rotation.z = Math.sin(t * 0.8 - i * 0.6) * 0.05; });
            jaw.rotation.x = 0.08 + (b.attack ? 0.5 : 0.04 * (1 + Math.sin(t * 2.5)));
            lume.emissiveIntensity = 0.5 + b.charge * 2.5 + 0.3 * Math.sin(t * 3) + (b.enraged ? 0.6 : 0);
        },
    };
}

// --- Phoenix: PYRRHAX, the Undying Phoenix ---------------------------------------------------------------------------
export function buildPhoenix() {
    const g = new THREE.Group(), L = phoenixLooks(), flame = glowLook(0xff5a10, 1.0), crest = glowLook(0xffc040, 0.9), trunk = pivot(0, 0, 0, g);
    mesh(new THREE.SphereGeometry(6.5, 20, 14), 0, 0, 0, trunk).scale.set(0.85, 0.85, 1.9);
    mesh(new THREE.SphereGeometry(4.6, 16, 12), 0, -2, 6, trunk).scale.set(1, 0.9, 1.2); // blazing breast
    const neck = chain(pivot(0, 3, 11, trunk), 2, 4, 3.6, 2.8, PHOENIX_NECK), head = chainEnd(neck, PHOENIX_NECK, 4);
    mesh(new THREE.SphereGeometry(3.4, 16, 12), 0, 0, 1, head);
    mesh(new THREE.ConeGeometry(1.3, 5, 10), 0, -0.5, 5.5, head).rotation.x = Math.PI / 2;
    const emitter = pivot(0, -0.5, 8, head);
    // Wings of long feathers fanning out, flame at the tips
    const wings = [-1, 1].map(s => {
        const sh = pivot(s * 5.5, 3, 4, trunk);
        bone([0, 0, 0], [s * 17, 1, -1], 1.6, 0.9, sh);
        for (let k = 0; k < 9; k++) { // rooted along the bone: inner feathers sweep back, the outer ones fan outward
            const len = 10 + k * 1.3, dir = new THREE.Vector3(s * (0.12 + k * 0.12), -0.04, -1).normalize(), f = mesh(new THREE.ConeGeometry(1.5, len, 8), 0, 0, 0, sh);
            f.position.set(s * (1.5 + k * 1.9), 0.6, -0.6 - k * 0.05).addScaledVector(dir, len / 2);
            f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
            f.scale.set(1, 1, 0.3);
        }
        sh.userData.side = s;
        return sh;
    });
    // Tail plumes streaming behind
    const plumes = Array.from({ length: 5 }, (_, i) => {
        const p = pivot((i - 2) * 1.6, -1, -12, trunk), len = 20 + (2 - Math.abs(i - 2)) * 6;
        mesh(new THREE.ConeGeometry(1.4, len, 8), 0, 0, -len / 2, p).rotation.x = -Math.PI / 2;
        p.rotation.y = (i - 2) * 0.16;
        return p;
    });
    hullOnly(g);
    wear(trunk, L.torso); wear(trunk, L.breastGlow, flame); wearChain(neck, L, 'neck'); wear(head, L.head); wear(head, L.eyesGlow, crest); wear(head, L.crestGlow, crest);
    wings.forEach((w, i) => { wear(w, i ? L.wingR : L.wingL); wear(w, i ? L.wingRGlow : L.wingLGlow, flame); });
    plumes.forEach((p, i) => { if (i % 2) wear(p, L[`plume${i}`], flame); else wear(p, L[`plume${i}`]); wear(p, L.eyeletGlow, crest).position.set(0, 1.4, -20 - (2 - Math.abs(i - 2)) * 6); });
    g.scale.setScalar(1.5);
    return {
        group: g, height: 50, emitter, head, glow: [flame, crest], parts: [],
        animate(t, b) {
            const flap = Math.sin(t * (b.enraged ? 4.8 : 3.4));
            wings.forEach(w => { w.rotation.z = -w.userData.side * flap * 0.6; });
            trunk.position.y = -flap * 0.8;
            plumes.forEach((p, i) => { p.rotation.x = Math.sin(t * 2.6 + i) * 0.12; p.rotation.y = (i - 2) * 0.16 + Math.sin(t * 1.9 + i * 1.3) * 0.1; });
            flame.emissiveIntensity = 1.1 + 0.4 * Math.sin(t * 13) + b.charge * 2 + (b.enraged ? 0.8 : 0);
            crest.emissiveIntensity = 1 + 0.5 * Math.sin(t * 9 + 1) + b.charge * 1.5;
        },
    };
}

// --- Hydra: three heads on swaying necks -----------------------------------------------------------------------------
export function buildHydra() {
    const g = new THREE.Group(), L = hydraLooks(), venom = glowLook(0x9cff3a, 0.5);
    mesh(new THREE.SphereGeometry(16, 22, 16), 0, 0, 0, g).scale.set(1.2, 0.85, 1.4);
    mesh(new THREE.SphereGeometry(12, 18, 12), 0, -5, 6, g).scale.set(1.1, 0.7, 1.2);
    const legs = [[-14, 10], [14, 10], [-14, -10], [14, -10]].map(([x, z]) => {
        const hip = pivot(x, -6, z, g);
        mesh(new THREE.CylinderGeometry(4, 5, 16, 12), 0, -8, 0, hip);
        return hip;
    });
    const tail = chain(pivot(0, -2, -20, g), 6, 6, 5, 1, HYDRA_TAIL);
    const roots = [], heads = [], emitters = [], necks = [], jaws = [];
    for (const k of [-1, 0, 1]) {
        const root = pivot(k * 8, 8, 16, g), neck = chain(root, 4, 7, 4.2, 2.8, hydraNeck(k)), head = chainEnd(neck, hydraNeck(k), 7), jaw = pivot(0, -2.2, 4, head);
        mesh(new THREE.BoxGeometry(5, 4.4, 8), 0, 0, 2.5, head);
        mesh(new THREE.BoxGeometry(4, 2.6, 6), 0, -0.5, 8.5, head);
        mesh(new THREE.BoxGeometry(3.6, 1.2, 8.5), 0, 0, 4, jaw);
        for (const s of [-1, 1]) membrane([[s * 2.4, 1, -1], [s * 7, 5, -4], [s * 6.5, -1, -5]], head); // frill
        roots.push(root); heads.push(head); emitters.push(pivot(0, -1, 12, head)); necks.push(neck); jaws.push(jaw);
    }
    hullOnly(g);
    wear(g, L.torso); legs.forEach((l, i) => wear(l, i % 2 ? L.legR : L.legL)); wearChain(tail, L, 'tail');
    heads.forEach((h, n) => { wearChain(necks[n], L, `neck${n}_`); wear(h, L[`head${n}`]); wear(h, L.venomGlow, venom); wear(jaws[n], L.jaw); });
    g.scale.setScalar(1.25);
    return {
        group: g, height: 80, emitter: emitters[1], head: heads[1], heads, emitters, glow: [venom], parts: [roots[0], roots[2]], // the middle head stays
        animate(t, b) {
            necks.forEach((neck, k) => neck.forEach((j, i) => { j.rotation.z = Math.sin(t * 1.2 + k * 2.1 + i * 0.5) * 0.09; j.rotation.x = Math.sin(t * 0.9 + k + i * 0.4) * 0.05; }));
            jaws.forEach((jaw, k) => { jaw.rotation.x = 0.1 + (b.attack ? 0.5 : 0.1 * (1 + Math.sin(t * 2.2 + k * 1.7))); });
            legs.forEach((l, i) => { l.rotation.x = b.walking ? Math.sin(t * 2 + i * Math.PI / 2) * 0.25 : 0; });
            tail.forEach((j, i) => { j.rotation.y = Math.sin(t * 1.4 - i * 0.6) * 0.15; });
            venom.emissiveIntensity = 0.5 + b.charge * 2.5 + (b.enraged ? 0.6 * (1 + Math.sin(t * 7)) : 0);
        },
    };
}
