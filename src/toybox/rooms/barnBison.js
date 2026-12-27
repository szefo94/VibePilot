/**
 * The Bison, a combine harvester who has not had enough, in three phases (phases.js):
 *   lamps    he hunts by the light of his four lamps: whoever is in it he drives at. The header in front of him stops shells, the
 *            lamps sit above it. First he eats the grain that was tipped out for him, the longer the more of it there is
 *   header   in the dark he goes by ear, faster, and eats every bale that lies in his way. One that comes ROLLING at him gets
 *            under the reel: he chokes. Twice, and the header is done for. Behind him he drops new bales all the time
 *   engine   he turns on the spot, his jammed header towards the tank, and spits grain from his unloading pipe: a jet that sweeps.
 *            While it runs he hardly turns: the time to get round him. The fan of his engine lies open at his back
 *
 *   spawnBison(barn)   → what bosses.js asks of a boss: { unit, fight, tick(dt), end(), … }
 */
import { _playBombDrop, _playKillConfirm, playBossRoar, playSiren } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { createExplosion } from '../../effects/effects.js';
import { GLOW, PUFF, SPARK, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { gentle } from '../../player/copilot/mode.js';
import { plane } from '../../player/plane.js';
import { tank } from '../../player/vehicles/tank.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { alive, mount, nearest, phases, sumHp } from '../phases.js';
import { makeUnit, ownShot, shoot, turnTo } from '../toys.js';
import { FIELD, HEAP, ROLL, WAITS } from './barnMap.js';
import { BISON, SPOUT, bison, engine, lamp } from './barnModels.js';
import { hurt, pushBox, shove, straw } from './barnPlay.js';
import { clank } from './rugPlay.js';
import { clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, HP = { lamp: 80, jam: 90, engine: 400 }, JAMS = 2, SMOKE = [0.16, 0.15, 0.15], GRAIN = [0.95, 0.72, 0.3], HOT = [1, 0.6, 0.25], BEAM = { reach: 460, half: 0.42 };
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** The Bison as he stands in the field before his stage (toybox/waiting.js): lamps out, his beacon going round. */
export function bisonFigure() {
    const m = bison(); m.root.rotation.order = 'YXZ'; for (const at of BISON.lamps) { const l = lamp(); l.position.set(...at); l.scale.setScalar(1.3); l.glass.color.setHex(0x5a5648); m.body.add(l); }
    m.beacon.onBeforeRender = () => { const k = Math.sin(performance.now() / 260) > 0.2 ? 1 : 0.25; m.beacon.material.color.setRGB(k, 0.55 * k, 0.06); };
    return m.root;
}
/** A lamp's light on the ground: a wedge that is brightest at him. */
function beam() {
    const n = 14, P = [0, 0, 0], C = [1, 1, 1], I = [], { reach, half } = BEAM; for (let i = 0; i <= n; i++) { const a = (i / n * 2 - 1) * half, edge = 1 - Math.abs(i / n * 2 - 1); for (const k of [0.45, 1]) { P.push(Math.sin(a) * reach * k, 0, Math.cos(a) * reach * k); const v = k < 1 ? 0.6 * Math.min(1, edge * 3) : 0; C.push(v, v, v); } }
    for (let i = 0; i < n; i++) { const a = 1 + i * 2; I.push(0, a, a + 2, a, a + 1, a + 3, a, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffd873, vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(0, 3, 150); m.userData.noHit = true; return m;
}

export function spawnBison(barn) {
    const m = bison(), group = m.root, g = group.position, train = barn.train; group.rotation.order = 'YXZ'; g.set(WAITS[0], F, WAITS[1]); group.rotation.y = Math.PI;
    let mode = 'bait', clock = 0, t = 0, speed = 0, reel = 0, jams = 0, hitAt = -999, laid = 260, sway = 0, spit = 0, spitIn = 150, pipe = Math.PI, heard = null, said = false; const meal = train.heap.visible ? 2.5 + train.grain * 0.055 : 0;
    const to = next => { mode = next; clock = 0; };
    const light = beam(); group.add(light);
    const body = makeUnit({ group, name: 'Bison', hp: 9999, color: '#5a9aff', xp: 0, boss: true, radius: 150, think() {}, resist: () => { clank(_v.copy(g).setY(F + 90)); return 0; } }); body.userData.decoy = true;
    const lamps = BISON.lamps.map(at => { const mesh = lamp(), part = mount({ parent: m.body, mesh, at, scale: 1.3, name: 'Lamp', hp: HP.lamp, color: '#ffe27a', radius: 20, labelY: 0 }); part.unit.aimUp = 0; mesh.add(new THREE.Mesh(new THREE.SphereGeometry(19, 10, 8).translate(0, 0, 8), new THREE.MeshBasicMaterial({ visible: false }))); part.glass = mesh.glass; return part; });
    const motor = new THREE.Group(); motor.add(engine());
    ownShot('grain', { r: 2.4, make: () => new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5).scale(0.7, 1.4, 0.7), new THREE.MeshStandardMaterial({ color: 0xe0a53a, roughness: 0.8 })) });
    const at = (x, y, z, out = _v) => out.set(x, y, z).applyMatrix4(m.body.matrixWorld), smoke = (n, [x, y, z], up = 40) => { if (Math.random() < n) { const q = at(x + rnd(-10, 10), y, z + rnd(-10, 10)); emit(PUFF, q.x, q.y, q.z, { vx: rnd(-8, 8), vy: rnd(up * 0.6, up), vz: rnd(-8, 8), life: 1.5, s0: 7, s1: 26, color: SMOKE, a: 0.5 }); } };
    /** Is it before his header? → how far to its side */
    const mouth = (x, z, r) => { const dx = x - g.x, dz = z - g.z, s = Math.sin(group.rotation.y), c = Math.cos(group.rotation.y), u = dx * c - dz * s, w = dx * s + dz * c; return Math.abs(u) < BISON.header[0] + r * 0.4 && w > 90 && w < BISON.header[2] + r ? u : null; };
    const layBale = () => { if (barn.rolls.filter(b => b.z > FIELD.z0 - 60).length > 6) return; const s = Math.sin(group.rotation.y), c = Math.cos(group.rotation.y), b = barn.roll([g.x - s * 236, g.z - c * 236], false); b.yaw = group.rotation.y; b.vx = -s * 1.1; b.vz = -c * 1.1; b.by = 'bison'; straw(b.root.position, 22); _playBombDrop(); };
    const eats = (b, v) => {
        if (unit.hp <= 0) return false; const u = mouth(b.x, b.z, ROLL.r); if (u === null) return false;
        const s = Math.sin(group.rotation.y), c = Math.cos(group.rotation.y), toHim = -(b.vx * s + b.vz * c);
        if (fight.index === 1 && b.by !== 'bison' && v > 0.8 && toHim > 0.3 && mode !== 'choke') { barn.unroll(b, true); jams++; to('choke'); speed = 0; addShake(0.5); createExplosion(at(u, 40, 170), 0.5); playSiren(); if (jams < JAMS) banner('He chokes on it!', 'Once more'); return true; }
        b.vx = s * 1.6 + c * Math.sign(u || 1) * 2; b.vz = c * 1.6 - s * Math.sign(u || 1) * 2; b.by = 'bison'; return true;
    };
    barn.hooks.push(eats);
    const go = (yaw, want, ease, dt) => { speed = near(speed, want, ease * dt); g.x += Math.sin(yaw) * speed * dt; g.z += Math.cos(yaw) * speed * dt; const x = clamp(g.x, -FIELD.x, FIELD.x), z = clamp(g.z, FIELD.z0, FIELD.z1), out = x !== g.x || z !== g.z; g.x = x; g.z = z; return !out; };

    const unit = makeUnit({ group: motor, name: 'Engine', hp: HP.engine, color: '#5a9aff', xp: 400, boss: true, radius: 40, resist: amount => { const n = fight.take(amount); if (n <= 0) clank(motor.position); return n; }, think(au, dt) {
        const sec = dt / TARGET_FPS, p = plane.position, dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz), way = Math.atan2(dx, dz), yaw = group.rotation.y, off = wrap(way - yaw), down = state._playerDown; t += dt; clock += sec;
        const sees = !down && fight.index === 0 && Math.abs(off) < BEAM.half && d < BEAM.reach + 150;
        if (mode === 'bait') { // straight for the heap, and nothing else in his head
            const hx = HEAP[0] - g.x, hz = HEAP[1] - g.z, hd = Math.hypot(hx, hz), heap = train.heap; if (!heap.visible) to('hunt'); else if (hd > 176) { const w = Math.atan2(hx, hz); turnTo(group, w, 0.022 * dt); go(group.rotation.y, Math.abs(wrap(w - group.rotation.y)) < 0.6 ? 1.5 : 0, 0.04, dt); clock = 0; }
            else { speed = near(speed, 0, 0.08 * dt); reel += 0.1 * dt; const k = clamp01(1 - clock / Math.max(0.1, meal)); heap.scale.y = Math.max(1, heap.scale.y * (1 - 0.004 * dt)); heap.visible = k > 0; if (Math.random() < 0.5 * dt) emit(SPARK, HEAP[0] + rnd(-40, 40), F + 16, HEAP[1] + rnd(-40, 40), { vx: rnd(-20, 20), vy: rnd(20, 50), vz: rnd(-20, 20), g: 80, life: 0.8, s0: 2.4, color: GRAIN }); if (k <= 0) { to('hunt'); playBossRoar(); banner('He has eaten up', 'Now he is looking for you. Do not drive into his light.'); } }
        } else if (mode === 'hunt') {
            if (fight.index === 0) { sway += dt; const roam = Math.atan2(-g.x, 690 - g.z); if (sees) { turnTo(group, way, 0.0058 * dt); go(yaw, 1.35, 0.03, dt); if (!said) { said = true; playSiren(); } } else { said = false; turnTo(group, d < 520 && !down ? way : roam + Math.sin(sway * 0.008) * 0.9, 0.0055 * dt); go(yaw, 0.55, 0.03, dt); } }
            else { if (!down && (tank.shells.length || d < 280 || !heard)) heard = [p.x, p.z]; const w = heard ? Math.atan2(heard[0] - g.x, heard[1] - g.z) : yaw; speed = near(speed, 0.3, 0.05 * dt); turnTo(group, w, 0.024 * gentle() * dt); if (Math.abs(wrap(w - group.rotation.y)) < 0.1 && clock > 1) to('aim'); }
        } else if (mode === 'aim') { speed = near(speed, 0, 0.08 * dt); reel += 0.25 * dt; if (clock > 0.7 / gentle()) { to('charge'); playBossRoar(); } }
        else if (mode === 'charge') { turnTo(group, way, 0.003 * dt); if (!go(yaw, (jams ? 2.9 : 2.5) * Math.sqrt(gentle()), 0.06, dt) || clock > 3.4) to('turn'); }
        else if (mode === 'turn') { turnTo(group, Math.atan2(-g.x, 700 - g.z), 0.02 * dt); go(yaw, -0.6, 0.06, dt); if (clock > 1.3) { heard = null; to('hunt'); } }
        else if (mode === 'choke') { speed = 0; m.body.rotation.z = Math.sin(t * 1.3) * 0.018; smoke(0.7 * dt, [0, 50, 140], 60); smoke(0.4 * dt, [40, 206, -110], 90); if (Math.random() < 0.4 * dt) { const q = at(rnd(-110, 110), 40, 170); emit(SPARK, q.x, q.y, q.z, { vx: rnd(-50, 50), vy: rnd(20, 80), vz: rnd(-50, 50), g: 150, life: 0.5, s0: 2.6, s1: 1, color: HOT, glow: 1 }); } if (clock > 3 && jams < JAMS) { m.body.rotation.z = 0; heard = null; to('hunt'); } }
        else if (mode === 'spin') { // he cannot drive with it: he turns, and spits
            m.body.rotation.z = Math.sin(t * 0.8) * 0.006; speed = 0; const left = unit.hp / HP.engine; turnTo(group, way, (spit > 0 ? 0.0012 : 0.0034 + 0.0008 * (1 - left)) * gentle() * dt); smoke(0.18 * dt, [0, 50, 150], 40); smoke((0.1 + 0.4 * (1 - left)) * dt, [0, 120, -176], 60);
            const want = wrap(way - group.rotation.y), swing = wrap(want - pipe); pipe += clamp(swing, -0.03 * dt, 0.03 * dt); m.pipe.rotation.y = pipe; m.pipe.rotation.x = 0.16;
            if (spit > 0) { spit -= dt; const q = m.pipe.localToWorld(_w.set(...SPOUT)); for (let i = 0; i < 2; i++) emit(SPARK, q.x, q.y, q.z, { vx: Math.sin(yaw + pipe) * 120 + rnd(-16, 16), vy: rnd(-6, 24), vz: Math.cos(yaw + pipe) * 120 + rnd(-16, 16), g: 110, life: 1, s0: 2.6, color: GRAIN }); if (Math.floor(spit / 7) !== Math.floor((spit + dt) / 7) && d > 70) { const a = yaw + pipe + Math.sin(spit * 0.09) * 0.2; shoot(q, _v.set(q.x + Math.sin(a) * d, F + 14, q.z + Math.cos(a) * d), { speed: 2.4, damage: 4, spread: 0.03, toy: 'grain' }); } if (spit <= 0) spitIn = 120 + 60 * left; }
            else if (!down && (spitIn -= dt) <= 0 && Math.abs(swing) < 0.25) { spit = 100; _playBombDrop(); } else if (spitIn < 40) { const q = m.pipe.localToWorld(_w.set(...SPOUT)); emit(GLOW, q.x, q.y, q.z, { life: 0.1, s0: 7, s1: 13, color: HOT, glow: 1 }); }
        }
        // Whoever gets under the header, or is run over
        const u = mouth(p.x, p.z, 14); if (!down && u !== null && t - hitAt > 80 && mode !== 'choke' && mode !== 'spin') { hitAt = t; if (mode !== 'bait') to('turn'); hurt(mode === 'charge' ? 18 : 12, g); shove(Math.sin(yaw) * 4 + Math.cos(yaw) * Math.sign(u) * 4, Math.cos(yaw) * 4 - Math.sin(yaw) * Math.sign(u) * 4); addShake(0.35); }
        pushBox({ x: g.x, z: g.z, yaw: group.rotation.y }, BISON.half, BISON.back, 100); pushBox({ x: g.x, z: g.z, yaw: group.rotation.y }, BISON.header[0], 100, BISON.header[2] - 20);
        if (fight.index === 1 && (laid -= dt) <= 0 && mode !== 'choke') { laid = 300; layBale(); }
        // How he looks at it
        for (const w of m.wheels) w.rotation.x += (speed + (mode === 'spin' ? 0.5 : 0)) / w.r * dt; reel += (mode === 'choke' || mode === 'spin' ? 0 : 0.03 + Math.abs(speed) * 0.045) * dt; m.reel.rotation.x = reel; m.header.position.y = near(m.header.position.y, mode === 'spin' ? 28 : mode === 'charge' ? 30 : 36, 0.3 * dt); if (mode === 'spin') m.header.rotation.z = near(m.header.rotation.z, 0.09, 0.004 * dt);
        if (mode !== 'spin' && mode !== 'choke') m.body.position.y = Math.abs(Math.sin(t * 0.6)) * 0.8 * Math.min(1, 0.4 + Math.abs(speed)); if (Math.abs(speed) > 0.4 && Math.random() < 0.6 * dt) { const q = at(rnd(-50, 50), 30, -196); emit(PUFF, q.x, q.y, q.z, { vx: rnd(-14, 14), vy: rnd(4, 20), vz: rnd(-14, 14), life: 1.3, s0: 8, s1: 28, color: [0.86, 0.72, 0.42], a: 0.4 }); }
        const lit = alive(lamps), blink = sees && Math.sin(t * 0.5) > 0; light.material.color.setHex(sees ? 0xff9a4a : 0xffd873); light.material.opacity = lit ? 0.16 + 0.1 * lit : 0; light.visible = lit > 0; for (const l of lamps) l.glass.color.setRGB(blink ? 1 : 1, blink ? 0.6 : 0.95, blink ? 0.3 : 0.75); const k = Math.sin(t * 0.2) > 0 ? 1 : 0.25; m.beacon.material.color.setRGB(k, 0.55 * k, 0.06);
        group.updateMatrixWorld(true); for (const l of lamps) l.seat(); motor.position.set(...BISON.engine).applyMatrix4(m.body.matrixWorld); motor.quaternion.copy(group.quaternion); motor.updateMatrixWorld(true);
    } });
    unit.userData.decoy = true; unit.aimUp = -30;
    const rolling = () => nearest(barn.rolls.filter(b => b.z > FIELD.z0 - 100).map(b => ({ at: b.root.position, alive: true })))?.at ?? g;
    const fight = phases(() => unit.hp, [
        { note: () => (mode === 'bait' ? 'The Bison is eating grain and does not look round. Use the moment and shoot out his lamps.' : 'Shoot out the four lamps of the Bison. Keep out of their light, or he will see you.'), aim: () => nearest(lamps)?.at ?? g, done: () => !alive(lamps) },
        { title: 'Lights out!', sub: 'Without lamps he goes by ear and swallows everything on his way. Shoot a round bale into his mouth to choke him.', enter() { if (mode === 'bait') train.heap.visible = false; to('hunt'); heard = null; playBossRoar(); laid = 60; }, note: () => (mode === 'choke' ? 'HE CHOKES!' : 'Get behind a round bale and shoot at it, so that it rolls into the mouth of the Bison and chokes him.'), aim: () => (mode === 'choke' ? _w.copy(g).setY(F + 60) : rolling()), done: () => jams >= JAMS && clock > 1.6 },
        { title: 'The header is jammed!', sub: 'He has choked, and his engine lies open at the back. Drive round behind him and shoot at it.', floor: 0, enter() { to('spin'); unit.userData.decoy = false; _playKillConfirm(); m.body.rotation.z = 0; }, note: () => 'Drive round behind the Bison and shoot at the fan at his back.', aim: () => motor.position },
    ]);
    return { unit, fight, body, lamps, mode: () => mode, jams: () => jams, yaw: () => group.rotation.y, tick(dt) { if (unit.hp > 0) fight.step(dt); },
        end() { const i = barn.hooks.indexOf(eats); if (i >= 0) barn.hooks.splice(i, 1); createExplosion(_v.copy(g).setY(F + 100), 1.6); for (let k = 0; k < 6; k++) straw(_v.set(g.x + rnd(-90, 90), F + rnd(40, 170), g.z + rnd(-90, 90)), 40, 130, 160); },
        maxHp: HP.lamp * 4 + HP.jam * JAMS + HP.engine, hp: () => Math.max(0, unit.hp) + sumHp(lamps) + HP.jam * (JAMS - Math.min(JAMS, jams)), angry: () => fight.index > 0 };
}
