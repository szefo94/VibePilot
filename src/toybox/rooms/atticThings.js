/**
 * The little things of the attic that move by themselves: the clock that keeps the time, the record that turns once there is power, a leak and its
 * bucket, a mouse and a spider. None of them is solid and no shot hits them; atticPlay.js steps them with the room.
 *
 *   atticThings(scene)   → { step(s, { powered, dawn }) }: `s` seconds of the mission
 *
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, part } from '../../core/meshkit.js';
import { tube } from '../../world/roomKit.js';
import { ball, cushion, lathe } from './atticClutter.js';
import { dress } from './atticLight.js';

const TAU = Math.PI * 2, F = groundLevel, BRASS = 0xae8238, INK = 0x15171a, GREY = 0x6a615c, HOLE = 60, WAY = [-190, 200];

export function atticThings(scene) {
    const root = new THREE.Group(), shine = kitMaterial({ flatShading: false, roughness: 0.42, metalness: 0 }); shine.userData.glint = true;
    const add = (parts, x = 0, y = 0, z = 0, ry = 0, into = root) => { const m = new THREE.Mesh(bake(parts), shine); m.position.set(x, y, z); m.rotation.y = ry; m.userData.noHit = true; into.add(m); return m; };
    // The clock: its hands turn before the face, its pendulum behind the little door
    const clock = new THREE.Group(); clock.position.set(652, F, 90); clock.rotation.y = -Math.PI / 2; root.add(clock);
    const hour = add([part(cushion(3.4, 20, 1.6, 0.6), INK, { y: 9 }), part(ball(3, 10), INK, { y: 13, sz: 0.3 })], 0, 318, 41, 0, clock), minute = add([part(cushion(2.4, 30, 1.4, 0.5), INK, { y: 13 }), part(ball(2.6, 12), BRASS, { z: 1 })], 0, 318, 43, 0, clock);
    const pendulum = add([part(new THREE.CylinderGeometry(0.9, 0.9, 104, 6), BRASS, { y: -52 }), part(new THREE.CylinderGeometry(13, 13, 3, 26), BRASS, { y: -108, rx: Math.PI / 2 }), part(new THREE.TorusGeometry(10, 0.9, 6, 26), 0xe0c070, { y: -108, z: 2 })], 0, 250, 36.5, 0, clock);
    // The record: a scratch across it shows that it turns
    const record = add([part(new THREE.CylinderGeometry(29, 29, 1.6, 40), INK), ...[14, 19, 24].map(r => part(new THREE.TorusGeometry(r, 0.35, 4, 36), 0x3a3d44, { y: 0.9, rx: Math.PI / 2 })), part(new THREE.CylinderGeometry(9.6, 9.6, 1.9, 24), 0xa83c30), part(cushion(8, 0.8, 2.4, 0.3), 0xeee2c8, { x: 4.4, y: 1 }), part(cushion(13, 0.4, 0.8, 0.2), 0x6a6e78, { x: 19, y: 1, ry: 0.3 }), part(ball(1.8, 8), BRASS, { y: 1.6 })], -480, F + 115, -370);
    // The leak: drops from the roof into an enamel pail
    add([part(lathe([[0, 2], [15, 2], [16, 0], [21, 28], [22.4, 30], [20.4, 30], [15, 4]], 24), 0xd9d4c6), part(new THREE.TorusGeometry(21.6, 1.1, 6, 26), 0x2f4a78, { y: 30, rx: Math.PI / 2 }), part(tube([[-21, 27, 0], [-22, 16, 14], [0, 4, 28], [22, 16, 14], [21, 27, 0]], 0.9, 20, 5), 0x8a9094)], 250, F, 418);
    const water = new THREE.Mesh(new THREE.CircleGeometry(19, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4a6470, roughness: 0.15 })); water.material.userData.glint = true; water.position.set(250, F + 23, 418); root.add(water);
    const drop = add([part(ball(2, 10), 0xb8d4e4, { sy: 1.7 })], 250, F, 418), ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fc4d8, transparent: true, opacity: 0, depthWrite: false })); ring.position.set(250, F + 23.6, 418); root.add(ring);
    // The mouse lives behind the south wall
    const mouse = new THREE.Group(); mouse.position.set(HOLE, F, 446); root.add(mouse); const EAR = 0xb08a80;
    add([part(ball(6.4, 16), GREY, { y: 6, sz: 1.45, sy: 0.95 }), part(ball(4.4, 14), GREY, { y: 6.4, z: 9.4, sz: 1.35 }), part(ball(1, 8), 0x2a1a1a, { y: 6, z: 15.4 }), ...[-1, 1].flatMap(s => [part(ball(3, 12), EAR, { x: s * 3.6, y: 11, z: 6.6, sz: 0.35 }), part(ball(0.9, 8), INK, { x: s * 2.7, y: 8, z: 12.4 }), part(ball(1.7, 8), EAR, { x: s * 3.4, y: 1.2, z: 5, sz: 1.5 }), part(ball(1.9, 8), EAR, { x: s * 4, y: 1.2, z: -4, sz: 1.6 })])], 0, 0, 0, 0, mouse);
    const tail = add([part(tube([[0, 0, 0], [2, -2, -8], [-2, -3, -16], [2, -2, -25]], 0.7, 14, 5), EAR)], 0, 5, -8, 0, mouse);
    // The spider on its thread
    const spider = add([part(new THREE.CylinderGeometry(0.25, 0.25, 300, 4), 0xc8ccd6, { y: 152 }), part(ball(4.4, 14), 0x2a2228, { sy: 1.15 }), part(ball(2.8, 12), 0x3a2f36, { y: -5.6 }), ...[-1, 1].map(s => part(ball(0.8, 6), 0xe8e0d0, { x: s * 1.2, y: -7, z: 2.2 })), ...Array.from({ length: 8 }, (_, i) => { const s = i % 2 ? 1 : -1, k = (i >> 1) - 1.5; return part(tube([[s * 2, -3, k], [s * 8, 2 + Math.abs(k), k * 4], [s * 11, -6 - k * 2, k * 6]], 0.5, 6, 4), 0x2a2228); })], -668, F + 330, 70, Math.PI / 2);
    dress(root); scene.add(root);
    let t = 0, spin = 0, turn = 0, rest = 3, goal = HOLE, fall = 0, was = -1;
    return {
        step(s, { powered, dawn }) {
            t += s; pendulum.rotation.z = 0.1 * Math.sin(t * Math.PI);
            const now = Math.floor(Date.now() / 1000); if (now !== was) { was = now; const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; minute.rotation.z = -m / 60 * TAU; hour.rotation.z = -(d.getHours() % 12 + m / 60) / 12 * TAU; }
            spin += ((powered ? 1 : 0) - spin) * Math.min(1, s * 0.9); turn -= s * spin * 5.2; record.rotation.set(0, 0.3 + turn, 0.012 * spin);
            // A drop hangs at the roof, falls, and its ring runs out over the water; after the storm it drips no more
            fall += s / 1.7; const k = Math.min(1, Math.max(0, fall - 0.55) / 0.26), gone = Math.max(0, fall - 0.81) / 0.6; drop.visible = fall < 0.81 && dawn < 0.9; drop.position.y = F + 236 - 213 * k * k; drop.scale.setScalar(Math.min(1, 0.2 + fall * 1.5)); ring.scale.setScalar(2 + 16 * Math.min(1, gone)); ring.material.opacity = fall > 0.81 && dawn < 0.9 ? 0.6 * Math.max(0, 1 - gone) : 0; if (fall > 1.42) fall = 0;
            // The mouse: a dash along the wall, a stop to sniff, and home again
            const x = mouse.position.x, d = goal - x;
            if (Math.abs(d) > 1) { const dir = Math.sign(d); mouse.position.x += dir * Math.min(Math.abs(d), s * 95); mouse.position.y = F + Math.abs(Math.sin(t * 26)) * 1.2; mouse.rotation.y = dir * Math.PI / 2; tail.rotation.y = 0.25 * Math.sin(t * 22); }
            else if ((rest -= s) < 0) { goal = goal === HOLE ? WAY[Math.random() < 0.5 ? 0 : 1] + Math.random() * 40 - 20 : HOLE; rest = goal === HOLE ? 5 + Math.random() * 5 : 1.6; }
            else { mouse.position.y = F; mouse.rotation.y += Math.sin(t * 5) * s * 0.7; tail.rotation.y = 0.5 * Math.sin(t * 3); }
            mouse.visible = !(goal === HOLE && Math.abs(x - HOLE) < 2);
            spider.position.y = F + 300 + 34 * Math.sin(t * 0.32) + 5 * Math.sin(t * 1.9); spider.rotation.y = Math.PI / 2 + 0.7 * Math.sin(t * 0.5);
        },
    };
}
