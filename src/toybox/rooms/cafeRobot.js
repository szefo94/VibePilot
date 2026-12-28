/**
 * The Barista: the restaurant's espresso machine after the ants' scientists have been at it. He wants the castle of sugar, and he walks
 * there from the first moment to the last: whoever is too slow has lost, and begins the phase again. Three phases (phases.js):
 *   coffee    on two mechanical legs, with steam cannons for hands and a throat that spits coffee. The valves on his knees (tank)
 *   ant       he crashes, and comes on on six legs of an ant, with its jaws, letting ants out. The three scientists who steer him sit
 *             under glass on his front: each that is gone throws him back a good way (tank)
 *   android   the housing falls off, and what was built inside it takes off: first his arms, then the boiler in his chest (the jet)
 *
 *   spawnBarista(room, { ride, lose })   → what bosses.js asks of a boss: { unit, fight, tick(dt), end(), … }, and
 *       left(): how far he still is from the castle, 0 … 1 · starts(): where the player comes back to, or null · foes(): for the turrets
 */
import { _playKeyClick, playBossRoar, playExplosion, playScreech } from '../../audio.js';
import { invalidateShape } from '../../combat/hitShapes.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { createExplosion } from '../../effects/effects.js';
import { FIRE, GLOW, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { plane } from '../../player/plane.js';
import { tank } from '../../player/vehicles/tank.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { ball, cyl, p as part } from '../models.js';
import { alive, armour, mount, nearest, phases, sumHp } from '../phases.js';
import { aimPoint, makeUnit, shoot, turnTo } from '../toys.js';
import { JET, MACHINE, MARCH } from './cafeMap.js';
import * as M from './cafeModels.js';
import { spawnAnt } from './cafePlay.js';
import { STAND, capsule, panel } from './cafeRobotModel.js';
import { clearDrops, drop, hurt, shove, tumble } from './rugPlay.js';
import { burst, clamp01, clear, ease, near, rnd, smooth } from './spaceKit.js';

const F = groundLevel, HP = { knee: 300, glass: 200, arm: 230, core: 460 }, PACE = { coffee: 0.15, ant: 0.142, android: 0.165 }, HOVER = 176, CRAWL = 54;
const STEAM = [0.95, 0.96, 0.98], HOT = [1, 0.5, 0.2], BROWN = [0.36, 0.18, 0.08], BOLT = [1, 0.8, 0.45];
const _v = new THREE.Vector3(), _from = new THREE.Vector3(), _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
const valve = () => smooth('barista')('valve', () => [part(ball(15, 18), 0xff5a2a), part(new THREE.TorusGeometry(19, 4, 8, 26), 0xd9a94a), ...[0, 1, 2, 3].map(i => part(cyl(2.4, 2.4, 40, 8), 0x9a3a2a, 0, 0, 5, { rz: i * Math.PI / 4 }))], { emissive: 0x5a1604, roughness: 0.3 });
const cuff = () => smooth('barista')('cuff', () => [part(new THREE.TorusGeometry(21, 6, 10, 28), 0xff7a2a), ...[0, 1, 2].map(i => part(ball(6, 12), 0xffd23a, Math.cos(i * 2.1) * 21, Math.sin(i * 2.1) * 21, 0))], { emissive: 0x6a2404, roughness: 0.3 });

export function spawnBarista(room, { ride, lose }) {
    const m = room.machine, root = m.root, g = root.position, ants = [], count = () => ants.filter(a => a.hp > 0).length;
    let t = 0, clock = 0, scene = 'wake', way = 0, wait = 200, spit = 260, burstLeft = 0, gun = 0, warmed = 0, back = 0, charge = 0, brood = 240, cool = 0, up = 0, hitAt = -99, stagger = 0, jaws = 0.25, z = MARCH.z0, x = MARCH.x, ring = 200;
    room.brewing = false; room.seize(1);
    const unit = makeUnit({ group: root, name: 'Barista', hp: HP.core, color: '#ff6a2a', xp: 600, boss: true, radius: 110, resist: armour(() => fight, () => m.at(0, 100, 60, _v)), think() {} });
    unit.userData.decoy = true; unit.cold = 0; unit.aimUp = 130; unit.part = () => nearest(parts())?.unit ?? unit;
    const knees = [], glass = [], cuffs = []; const parts = () => [knees, glass, cuffs][fight.index]?.filter(c => c.alive) ?? [];
    const near_ = () => clamp01((z - (MARCH.z1 + MARCH.reach)) / (MARCH.z0 - MARCH.z1 - MARCH.reach));
    const shape = form => { m.dress(form); invalidateShape(root); };
    const crash = (n = 1) => { addShake(0.5); playExplosion(1, 80); burst(_v.set(g.x, F + 14, g.z), 26, { v: 160, up: 30, s0: 8, s1: 34, color: STEAM, a: 0.5 }); for (let i = 0; i < 14 * n; i++) emit(SPARK, g.x + rnd(-90, 90), g.y + rnd(20, 120), g.z + rnd(-50, 50), { vx: rnd(-120, 120), vy: rnd(20, 140), vz: rnd(-120, 120), g: 160, life: 1, s0: 3, s1: 1, color: BOLT, glow: 1 }); };
    const step = () => { addShake(Math.max(0, 0.3 - plane.position.distanceTo(g) / 1600)); _playKeyClick(); emit(PUFF, g.x + rnd(-70, 70), F + 4, g.z, { vy: 6, life: 0.9, s0: 8, s1: 26, color: [0.6, 0.5, 0.4], a: 0.35 }); };

    // --- What he throws
    function aimArms(dt, k = 0.09) {
        m.arms.forEach((a, i) => { // the forearm turns to the player wherever the body points
            if (!a.root.visible) return; a.fore.getWorldPosition(_from); const at = state._playerDown ? _v.set(g.x, F, g.z - 300) : aimPoint(_from, 2.2, 0.5); _m.lookAt(at, _from, UP); _q.setFromRotationMatrix(_m); a.fore.parent.getWorldQuaternion(_p).invert(); a.fore.quaternion.slerp(_q.premultiply(_p), 1 - Math.pow(1 - k, dt)); a.fore.position.z = 12 - (i === gun ? 8 * warmed * (burstLeft ? 1 : 0) : 0);
        });
    }
    function cannons(dt, rest) {
        if (state._playerDown || !m.arms.some(a => a.root.visible)) { burstLeft = 0; return; }
        if (burstLeft > 0) { if ((wait -= dt) > 0) return; wait = 9; burstLeft--; m.nozzle(gun, _from); shoot(_from, aimPoint(_from, 2.1, 0.6), { speed: 2.1, damage: 5, spread: 0.05, toy: 'steam' }); for (let i = 0; i < 4; i++) emit(PUFF, _from.x, _from.y, _from.z, { vx: rnd(-40, 40), vy: rnd(-10, 40), vz: rnd(-40, 40), life: 0.7, s0: 6, s1: 22, color: STEAM, a: 0.5 }); if (!burstLeft) { wait = rest; warmed = 0; } return; }
        if ((wait -= dt) > 44) return; if (wait > 43 - dt) { gun = 1 - gun; if (!m.arms[gun].root.visible) gun = 1 - gun; } warmed = 1 - Math.max(0, wait) / 44; m.nozzle(gun, _from); if (Math.random() < 0.7 * dt) emit(GLOW, _from.x, _from.y, _from.z, { life: 0.12, s0: 5 + 12 * warmed, s1: 8 + 18 * warmed, color: HOT, glow: 1 }); if (wait <= 0) { burstLeft = 5; wait = 0; }
    }
    function spitCoffee(dt, every, n) {
        if ((spit -= dt) > 0 || state._playerDown) return; spit = every; const q = plane.position; m.port(_from); for (let i = 0; i < 10; i++) emit(PUFF, _from.x, _from.y, _from.z, { vx: rnd(-20, 20), vy: rnd(10, 60), vz: -rnd(40, 120), life: 0.6, s0: 4, s1: 12, color: BROWN, a: 0.9 });
        for (let i = 0; i < n; i++) { const b = M.blob(); b.scale.setScalar(11); const to = new THREE.Vector3(q.x + tank.drive.vx * 50 * (i ? 0 : 1) + (i ? rnd(-110, 110) : 0), F, q.z + tank.drive.vz * 50 * (i ? 0 : 1) + (i ? rnd(-110, 110) : 0)); drop(_from, to, { r: 42, damage: 13, time: 78 + i * 12, height: 130, mesh: b, spin: 0.1, onLand: at => burst(at, 12, { v: 90, up: 40, s0: 4, s1: 11, color: BROWN, a: 0.8 }) }); }
    }
    const trample = (r, n) => { const q = plane.position, dx = q.x - g.x, dz = q.z - g.z, d = Math.hypot(dx, dz); if (d < r && !state._playerDown && t - hitAt > 50 && q.y < F + 60) { hitAt = t; hurt(n, g); shove(dx / Math.max(9, d) * 4, dz / Math.max(9, d) * 4); } };

    // --- How he gets on
    const pace = v => v * (unit.cold > 0 ? 0.6 : 1);
    const forms = {
        coffee(dt) {
            const limp = alive(knees) === 1 ? 0.55 : 1, v = pace(PACE.coffee) * limp, was = Math.floor(way / Math.PI); z -= v * dt; way += (0.05 * limp) * dt; if (Math.floor(way / Math.PI) !== was) step();
            m.legs.forEach((l, i) => { const a = way + i * Math.PI, dead = !knees[i].alive; l.hip.rotation.x = -Math.sin(a) * (dead ? 0.12 : 0.42); l.knee.rotation.x = (dead ? 0.1 : 0.12 + Math.max(0, -Math.cos(a)) * 0.75); });
            m.body.position.y = STAND - 7 + Math.abs(Math.cos(way)) * 6 - (limp < 1 ? 5 : 0); m.body.rotation.z = Math.sin(way) * 0.035 + (knees[0].alive === knees[1].alive ? 0 : knees[0].alive ? -0.07 : 0.07); m.body.rotation.x = 0.03; aimArms(dt); cannons(dt, 130); spitCoffee(dt, 235, 3); trample(84, 15);
            knees.forEach((k, i) => { if (!k.alive && Math.random() < 0.3 * dt) { m.legs[i].knee.getWorldPosition(_v); emit(PUFF, _v.x, _v.y, _v.z, { vx: rnd(-40, 40), vy: rnd(10, 50), vz: rnd(-40, 40), life: 0.9, s0: 5, s1: 20, color: STEAM, a: 0.5 }); } });
        },
        ant(dt, s) {
            if (stagger > 0) { stagger -= s; back = Math.max(0, back - 2 * dt); if (back > 0) z = Math.min(MARCH.z0, z + 2 * dt); m.body.rotation.z = Math.sin(t * 0.6) * 0.06; }
            else { charge -= s; const rush = charge < 0 && charge > -1; if (charge < 0.9 && charge > 0.9 - s) { playScreech('ant'); } if (charge < -1) charge = rnd(6, 8); const v = pace(rush ? 0.95 : PACE.ant) * (charge > 0 && charge < 0.9 ? 0 : 1); z -= v * dt; way += (rush ? 0.5 : 0.22) * dt; x = MARCH.x * near_() + Math.sin(t * 0.008) * 60 * near_(); jaws = near(jaws, charge < 0.9 && charge > -1 ? 0.75 : 0.25 + 0.15 * Math.sin(t * 0.1), 0.05 * dt); m.body.rotation.z = Math.sin(way) * 0.02; m.body.rotation.x = charge > 0 && charge < 0.9 ? -0.16 : near(m.body.rotation.x, 0.04, 0.02 * dt); if (rush) trample(150, 20); }
            m.body.position.y = near(m.body.position.y, CRAWL + Math.sin(way * 2) * 2, 2 * dt); m.six.forEach((l, i) => { const side = i < 3 ? -1 : 1, a = way * 1.5 + ((i + (i > 2 ? 1 : 0)) % 2) * Math.PI; l.rotation.y = -side * (i % 3 - 1) * 0.42 + Math.sin(a) * 0.2; l.rotation.z = Math.max(0, Math.cos(a)) * 0.16 * side; }); m.jaws.forEach((j, i) => { j.rotation.y = (i ? 1 : -1) * (jaws - 0.2); });
            trample(96, 10); spitCoffee(dt, 270, 2); if (!state._playerDown && (brood -= dt) < 0) { brood = 330; if (count() < 5) { m.port(_from); playScreech('ant'); ants.push(spawnAnt(room, Math.random() < 0.25 ? 'soldier' : 'worker', 2, { from: _from, onLost: gone })); burst(_from, 10, { v: 40, color: BROWN }); } }
        },
        android(dt) {
            if (back > 0) { back -= dt; z = near(z, MARCH.z0, 4.6 * dt); x = near(x, MARCH.x, 1.5 * dt); up = near(up, HOVER, 1.4 * dt); warmed = 0; } else { z -= pace(PACE.android) * dt; x = MARCH.x * near_() + Math.sin(t * 0.011) * 90 * near_(); cannons(dt, between(95, 45));
                if ((ring -= dt) < 0 && !state._playerDown) { ring = alive(cuffs) ? 300 : 170; m.core.getWorldPosition(_from); for (let i = 0; i < 9; i++) shoot(_from, aimPoint(_from, 1.25, 0.7), { speed: 1.25, damage: 9, spread: 0.01, turn: (i - 4) * 0.13, toy: 'coffee' }); burst(_from, 12, { v: 80, color: BROWN }); } }
            if (unit.userData.decoy && !alive(cuffs)) { unit.userData.decoy = false; } m.droid.position.y = up + Math.sin(t * 0.04) * 7; const way_ = state._playerDown ? Math.PI : Math.atan2(plane.position.x - g.x, plane.position.z - g.z); m.droid.rotation.y = 0; turnTo(root, way_, 0.02 * dt); aimArms(dt, 0.12);
            m.core.material.emissiveIntensity = alive(cuffs) ? 0.5 : 1.3 + 0.6 * Math.sin(t * 0.25); m.droid.rotation.x = -0.06 + 0.04 * Math.sin(t * 0.03);
            if (Math.random() < 0.9 * dt) emit(Math.random() < 0.5 ? FIRE : PUFF, g.x + rnd(-6, 6), g.y + m.droid.position.y - 34, g.z + rnd(-6, 6), { vx: rnd(-14, 14), vy: -rnd(120, 220), vz: rnd(-14, 14), drag: 1.2, life: 0.8, s0: 9, s1: 28, color: STEAM, a: 0.5 });
        },
    };
    const gone = () => fail('The ants are in!', 'They have carried the castle off from under him');
    function fail(title, sub) {
        room.castle.crumble(); lose(title, sub, () => { // back to where this phase began; what has been shot off stays off
            clear(ants); clearDrops(); room.castle.mend(); z = fight.index === 1 ? 290 : MARCH.z0; charge = 6; stagger = 0; back = 0; spit = 200; wait = 160; burstLeft = 0; place();
        });
    }
    const place = () => { g.set(x, F, z); };
    function wake(dt, s) { // up on its legs on the counter, and down among the guests
        clock += s; if (clock > 0.8 && m.form === 'machine') { room.launch(); shape('robot'); playBossRoar(); crash(); m.arms.forEach(a => a.root.scale.setScalar(0.01)); m.legs.forEach(l => l.hip.scale.setScalar(0.01)); m.lamps(0xff2a1a); }
        if (m.form !== 'robot') { m.body.position.x = Math.sin(t * 1.4) * 3; return; } const k = ease(clamp01((clock - 0.8) / 1.3)), jump = clamp01((clock - 2.6) / 0.9); m.body.position.set(0, (STAND - 7) * k, 0); for (const o of [...m.arms.map(a => a.root), ...m.legs.map(l => l.hip)]) o.scale.setScalar(Math.max(0.01, k)); aimArms(dt);
        g.set(MACHINE.x + (x - MACHINE.x) * jump, F + MACHINE.y * (1 - jump * jump), MACHINE.z + (z - MACHINE.z) * jump); if (jump > 0) m.legs.forEach(l => { l.hip.rotation.x = -0.6 * Math.sin(jump * Math.PI); l.knee.rotation.x = 1.1 * Math.sin(jump * Math.PI); }); if (jump >= 1) { scene = 'coffee'; crash(2); root.rotation.y = Math.PI; unit.userData.girth = 58; invalidateShape(root); }
    }
    m.dress('robot');
    for (const l of m.legs) knees.push(mount({ parent: l.knee, mesh: valve(), at: [0, 0, 26], name: 'Knee valve', hp: HP.knee, color: '#ff8a3a', radius: 28, labelY: 0, open: () => scene === 'coffee' }));
    m.dress('machine'); for (const k of knees) k.unit.aimUp = 0;
    const fight = phases(() => unit.hp, [
        { note: () => (scene === 'wake' ? 'It is getting up…' : 'Shoot at the glowing valves on the knees of the robot to stop it.'), aim: () => nearest(knees)?.at ?? m.at(0, 90, 0, _v), done: () => alive(knees) === 0 },
        { title: 'Down he goes. And up again, on six!', sub: 'Three ant scientists steer the robot from behind glass. Shoot at the glass to break it.', enter() {
            crash(3); clearDrops(); playBossRoar(); scene = 'ant'; shape('ant'); m.body.rotation.set(0, 0, 0); stagger = 1.8; back = 200; charge = 7; m.lamps(0x9aff3a); unit.userData.girth = 84;
            for (const x0 of [-92, 0, 92]) glass.push(mount({ parent: m.body, mesh: capsule(), at: [x0, 112, 62], name: 'Scientist', hp: HP.glass, color: '#c8ff5a', radius: 32, labelY: 0 })); for (const c of glass) c.unit.aimUp = 0;
        }, note: () => (stagger > 0 ? 'He reels back: at him!' : charge < 0.9 && charge > -1 ? 'HE CHARGES: out of his way!' : 'Shoot at the glass on the front of the robot. Each one you break throws it back from the castle.'), aim: () => nearest(glass)?.at ?? g, done: () => alive(glass) === 0 },
        { title: 'There is somebody inside!', sub: 'The robot has lost its housing, and now it flies. You go after it in the jet: shoot its steam cannons off.', floor: 0, open: () => alive(cuffs) === 0, enter() {
            crash(3); clear(ants); clearDrops(); playBossRoar(); scene = 'android'; for (let i = 0; i < 9; i++) { const o = panel(i); o.position.set(g.x + rnd(-90, 90), F + rnd(50, 170), g.z + rnd(-40, 40)); room.scene.add(o); tumble(o, new THREE.Vector3(rnd(-3, 3), rnd(2, 4.4), rnd(-3, 3)), { life: 5, floor: 10 }); }
            shape('droid'); m.body.rotation.set(0, 0, 0); m.body.position.set(0, 0, 0); m.arms.forEach(a => { a.fore.rotation.set(0, 0, 0); }); up = 40; back = 210; unit.userData.girth = 0; unit.aimUp = HOVER + 74; wait = 160;
            for (const a of m.arms) cuffs.push(mount({ parent: a.fore, mesh: cuff(), at: [0, 0, 40], name: 'Steam cannon', hp: HP.arm, color: '#ffb04a', radius: 30, labelY: 0 })); ride(null);
        }, note: () => (alive(cuffs) ? 'Shoot at the steam cannons of the robot, where they join its wrists, until they come off.' : 'The boiler in his chest lies bare: FIRE!'), aim: () => nearest(cuffs)?.at ?? m.core.getWorldPosition(_v) },
    ]);
    const crippled = new Set();
    return {
        unit, fight, knees, glass, cuffs, scene: () => scene, charge: () => charge, left: near_, foes: () => (scene === 'wake' ? [] : [...ants.filter(a => a.hp > 0), unit]), ants: () => ants.filter(a => a.hp > 0), starts: () => (scene === 'android' ? JET : null),
        _near(v) { z = v; }, // (tests)
        tick(dt) {
            if (unit.hp <= 0) return; const s = dt / TARGET_FPS; t += dt; if (unit.cold > 0) unit.cold -= dt; if (scene === 'wake') wake(dt, s); else { forms[scene](dt, s); place(); if (scene !== 'android') root.rotation.y = Math.PI; }
            for (const c of [...knees, ...glass, ...cuffs]) { if (c.alive) c.seat(); else if (!crippled.has(c)) { crippled.add(c); createExplosion(c.at, 0.9); sparkle(c.at, BOLT, 24); playBossRoar(); if (glass.includes(c) && alive(glass)) { stagger = 1.6; back = 185; charge = 5; } if (cuffs.includes(c)) { m.arms[cuffs.indexOf(c)].root.visible = false; for (const o of [0, 1, 2]) { const q = panel(o); q.scale.setScalar(0.3); q.position.copy(c.at); room.scene.add(q); tumble(q, new THREE.Vector3(rnd(-2, 2), rnd(0, 2), rnd(-2, 2)), { life: 4 }); } invalidateShape(root); } } }
            const chim = (cool -= dt) < 0; if (chim && scene !== 'android' && scene !== 'wake') { cool = 7; for (const k of [-1, 1]) { m.at(k * 128, 200, -44, _v); emit(PUFF, _v.x, _v.y, _v.z, { vx: rnd(-8, 8), vy: 46, vz: rnd(0, 30), life: 1.8, s0: 9, s1: 40, color: STEAM, a: 0.34 }); } }
            fight.step(dt); if (scene !== 'wake' && near_() <= 0) fail('He has the castle!', 'The Barista stirs it into his coffee');
        },
        end() { clear(ants); clearDrops(); crash(4); for (let i = 0; i < 8; i++) { const o = panel(i); o.position.copy(g).setY(g.y + HOVER + rnd(0, 120)); o.scale.setScalar(0.7); room.scene.add(o); tumble(o, new THREE.Vector3(rnd(-3, 3), rnd(1, 4), rnd(-3, 3)), { life: 5, floor: 8 }); } for (let i = 0; i < 40; i++) emit(PUFF, g.x + rnd(-40, 40), g.y + HOVER + rnd(-20, 160), g.z + rnd(-40, 40), { vx: rnd(-160, 160), vy: rnd(-20, 150), vz: rnd(-160, 160), drag: 1.4, life: 1.6, s0: 8, s1: 30, color: i % 2 ? BROWN : STEAM, a: 0.7 }); },
        maxHp: 2 * HP.knee + 3 * HP.glass + 2 * HP.arm + HP.core, hp: () => { const i = fight.index; return Math.max(0, unit.hp) + (i > 1 ? sumHp(cuffs) : 2 * HP.arm + (i > 0 ? sumHp(glass) : 3 * HP.glass + sumHp(knees))); }, angry: () => fight.index > 0,
    };
}

