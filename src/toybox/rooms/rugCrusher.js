/**
 * The Crusher, a remote-controlled monster truck from under the sofa, in three phases (phases.js):
 *   ram     he drives at whatever he sees, and nothing goes through his bodywork. Lured into something hard he is dazed, and
 *           the lid at his back springs open: the battery
 *   key     on his spare battery he cannot be hurt at all. The remote control lies by the sofa: drive over its key, and he goes
 *           into reverse, up a ramp, and over
 *   belly   on his back, spinning on his roof: his motor lies open to the sky. Shells from the side hit tyres; the mortar does not
 *
 *   spawnCrusher(rug, remote)   → what bosses.js asks of a boss: { unit, fight, tick(dt), end(), … }
 */
import { playBossRoar, playSiren } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { createExplosion } from '../../effects/effects.js';
import { GLOW, PUFF, SPARK, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { plane } from '../../player/plane.js';
import { tank } from '../../player/vehicles/tank.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { mount, phases, shaken } from '../phases.js';
import { makeUnit, turnTo } from '../toys.js';
import { trigger } from '../triggers.js';
import { PARKED, REMOTE } from './rugMap.js';
import { CRUSHER, crusher, crusherMotor, crusherPack } from './rugModels.js';
import { V, clank, drop, hurt, shove, spiral } from './rugPlay.js';

const F = groundLevel, HP = { pack: 200, motor: 400 }, SMOKE = [0.3, 0.3, 0.32], HOT = [1, 0.7, 0.3], YARD = { x: 640, z0: -590, z1: -78 }, OVER = [-60, -330];
const _v = new THREE.Vector3(), _hit = {}, rnd = (a, b) => a + Math.random() * (b - a), near = (a, b, k) => a + Math.max(-k, Math.min(k, b - a)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** The Crusher as he is parked before his stage (toybox/waiting.js): his lamps are out. */
export function crusherFigure() { const m = crusher(); for (const l of m.lamps) l.material.color.setRGB(0.15, 0.14, 0.1); return m.root; }

export function spawnCrusher(rug, remote) {
    const m = crusher(), group = m.root, g = group.position; group.rotation.order = 'YXZ';
    g.set(PARKED[0], F, PARKED[1]); group.rotation.y = 0;
    let mode = 'enter', clock = 0, speed = 0, t = 0, tip = 0, spin = 0, throwIn = 150, hitAt = -999, steer = 0;
    const to = next => { mode = next; clock = 0; };
    const body = makeUnit({ group, name: 'Crusher', hp: 9999, color: '#b06aff', xp: 0, boss: true, radius: 70, think() {}, resist: (amount, weapon) => { if (fight.index === 2 && weapon === 'bullet') scratch.add(amount); clank(_v.copy(g).setY(F + 50)); return 0; } });
    body.userData.girth = 46; body.userData.wreck = true; body.userData.decoy = true; body.sealed = () => true;
    const pack = mount({ parent: m.body, mesh: crusherPack(), at: [0, 42, -53], name: 'Battery', hp: HP.pack, color: '#ffd23a', radius: 24, labelY: 0, open: () => mode === 'dazed' });
    pack.unit.aimUp = 0; pack.unit.group.visible = false;
    const motor = new THREE.Group(); motor.add(crusherMotor()); motor.visible = false; const scratch = shaken([{ at: motor.position, get alive() { return unit.hp > 0; }, get unit() { return unit; } }], 0.6);
    const call = trigger({ at: V([REMOTE.x, 26, REMOTE.z]), r: 38, label: 'reverse', onSet() { remote.press = 1; playSiren(); to('reverse'); } });
    const wheel = d => { for (const w of m.wheels) w.rotation.x += d / CRUSHER.wheel; };
    const lid = k => { m.cover.rotation.x = near(m.cover.rotation.x, -1.9 * k, 0.12); };
    const blocked = (x, z, yaw, s) => { const S = solidWorld().solids, fx = Math.sin(yaw) * s, fz = Math.cos(yaw) * s; for (const [a, b] of [[46, 0], [38, 26], [38, -26]]) if (S.hit(x + fx * a + fz * b, F + 40, z + fz * a - fx * b, 14, 0, _hit) === 2) return true; return x < -YARD.x || x > YARD.x || z < YARD.z0 || z > YARD.z1; };
    const smoke = (n, up) => { if (Math.random() < n) emit(PUFF, g.x + rnd(-16, 16), F + up, g.z + rnd(-16, 16), { vy: rnd(14, 34), life: 1.2, s0: 5, s1: 18, color: SMOKE, a: 0.4 }); };
    const stars = () => { const a = t * 0.12; for (const k of [0, 2.1, 4.2]) emit(GLOW, g.x + Math.cos(a + k) * 26, F + 100, g.z + Math.sin(a + k) * 26, { life: 0.12, s0: 5, s1: 3, color: [1, 0.9, 0.4], glow: 1 }); };

    const unit = makeUnit({ group: motor, name: 'Motor', hp: HP.motor, color: '#b06aff', xp: 400, boss: true, radius: 34, resist: (amount, weapon) => fight.take(amount * (weapon === 'bullet' ? 0.35 : 1)), think(au, dt) {
        const sec = dt / TARGET_FPS, p = plane.position, dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz), way = Math.atan2(dx, dz); t += dt; clock += sec; m.aerial.rotation.x = -speed * 0.12 + Math.sin(t * 0.2) * 0.05;
        const lit = mode === 'aim' ? (Math.sin(t * 0.7) > 0 ? 1 : 0.2) : mode === 'dazed' || mode === 'over' ? 0.15 : 0.8; for (const l of m.lamps) l.material.color.setRGB(lit, lit * 0.92 * (mode === 'aim' ? 0.4 : 1), lit * 0.62 * (mode === 'aim' ? 0.3 : 1));
        const drive = (yaw, want, ease) => { speed = near(speed, want, ease * dt); const x = g.x + Math.sin(yaw) * speed * dt, z = g.z + Math.cos(yaw) * speed * dt; wheel(speed * dt); if (blocked(x, z, yaw, Math.sign(speed) || 1)) return false; g.x = x; g.z = z; return true; };
        if (mode !== 'enter') { g.x = Math.max(-YARD.x, Math.min(YARD.x, g.x)); g.z = Math.max(YARD.z0, Math.min(YARD.z1, g.z)); }
        rug.scatter(g, 40); lid(mode === 'dazed' ? 1 : 0); m.body.rotation.x = near(m.body.rotation.x, mode === 'aim' ? 0.05 * Math.sin(t * 0.9) : -speed * 0.02, 0.02 * dt); m.body.rotation.z = near(m.body.rotation.z, steer * speed * 0.5, 0.01 * dt);
        if (mode === 'enter') { drive(0, 1.6, 0.05); if (g.z > -470) { to('hunt'); playBossRoar(); } }
        else if (mode === 'hunt') { // he comes about, until he has the tank in front of him
            const off = wrap(way - group.rotation.y); steer = Math.max(-1, Math.min(1, off * 2)); turnTo(group, way, 0.028 * dt); if (!drive(group.rotation.y, d > 230 ? 1.3 : 0.7, 0.04)) { speed = 0; const yaw = group.rotation.y, out = blocked(g.x, g.z, yaw, -1) ? Math.atan2(-g.x, -330 - g.z) : yaw + Math.PI; g.x += Math.sin(out) * 1.5 * dt; g.z += Math.cos(out) * 1.5 * dt; } // stuck: back, or wherever the middle of the yard is
            if (Math.abs(off) < 0.12 && clock > 1.1 && !state._playerDown && d < 560) to('aim');
        } else if (mode === 'aim') { speed = near(speed, 0, 0.08 * dt); steer = 0; if (clock < 0.55) turnTo(group, way, 0.03 * dt); wheel(3 * dt); for (const s of [-1, 1]) if (Math.random() < 0.5 * dt) emit(PUFF, g.x - Math.sin(group.rotation.y) * 50 + Math.cos(group.rotation.y) * 38 * s, F + 5, g.z - Math.cos(group.rotation.y) * 50 - Math.sin(group.rotation.y) * 38 * s, { vx: -Math.sin(group.rotation.y) * 40, vy: 14, vz: -Math.cos(group.rotation.y) * 40, life: 0.8, s0: 5, s1: 16, color: SMOKE, a: 0.4 }); if (clock > 0.95) { to('charge'); } }
        else if (mode === 'charge') { // straight on: that is all he can do
            if (!drive(group.rotation.y, fight.index ? 4.4 : 4, 0.14)) { const hard = Math.abs(speed); addShake(0.4); createExplosion(_v.set(g.x + Math.sin(group.rotation.y) * 60, F + 34, g.z + Math.cos(group.rotation.y) * 60), 0.5); speed = 0; if (hard > 2 && fight.index === 0) to('dazed'); else { to('back'); } } else if (clock > 3.2) to('hunt');
        } else if (mode === 'dazed') { stars(); smoke(0.15 * dt, 60); if (clock > 5.4) to('back'); }
        else if (mode === 'back') { drive(group.rotation.y, -1.5, 0.05); if (clock > 1) to('hunt'); }
        else if (mode === 'reverse') { // the red key: backwards, wherever he looks, to the wedge in the middle of the yard
            const a = Math.atan2(g.x - OVER[0], g.z - OVER[1]); turnTo(group, a, 0.07 * dt); speed = near(speed, 4.2, 0.1 * dt); const left = Math.hypot(g.x - OVER[0], g.z - OVER[1]), k = Math.min(1, speed * dt / Math.max(left, 0.1)); g.x += (OVER[0] - g.x) * k; g.z += (OVER[1] - g.z) * k; wheel(-speed * dt);
            for (let i = 0; i < 2; i++) emit(SPARK, g.x + rnd(-30, 30), F + 5, g.z + rnd(-30, 30), { vx: rnd(-60, 60), vy: rnd(20, 70), vz: rnd(-60, 60), g: 160, life: 0.5, s0: 2.4, s1: 1, color: HOT, glow: 1 }); if (left < 14 || clock > 5) to('flip');
        } else if (mode === 'flip') { const k = Math.min(1, clock / 1.1); tip = Math.PI * k; group.rotation.x = -tip; g.y = F + Math.sin(k * Math.PI) * 120 + 84 * k; if (k >= 1) { addShake(0.6); createExplosion(_v.copy(g).setY(F + 6), 1); playBossRoar(); to('over'); throwIn = 130; } }
        else if (mode === 'over') { // on his roof, his wheels in the air
            spin = near(spin, 0.012 + 0.045 * (1 - unit.hp / HP.motor), 0.0006 * dt); group.rotation.y += spin * dt; wheel(rnd(3, 6) * dt); g.x += Math.sin(t * 0.011) * 0.7 * dt; g.z += Math.cos(t * 0.014) * 0.55 * dt; smoke(0.25 * dt, 80);
            if ((throwIn -= dt) <= 0) { throwIn = between(190 - 70 * (1 - unit.hp / HP.motor)); const n = unit.hp < HP.motor / 2 ? 5 : 3; for (const [x, z] of spiral(n, rnd(60, 130))) drop(_v.set(g.x, F + 90, g.z), _v.clone().set(p.x + x + tank.drive.vx * 40, F, p.z + z + tank.drive.vz * 40), { r: 36, damage: 12, time: 85 + rnd(0, 20), height: 150 }); drop(_v.set(g.x, F + 90, g.z), new THREE.Vector3(p.x + tank.drive.vx * 40, F, p.z + tank.drive.vz * 40), { r: 36, damage: 12, height: 150 }); }
        }
        if (d < 66 && !state._playerDown && t - hitAt > 50 && ((mode === 'charge' && speed > 1.5) || mode === 'reverse' || (mode === 'over' && d < 58))) { hitAt = t; hurt(mode === 'over' ? 8 : 26, g); shove(dx / d * 4.5, dz / d * 4.5); addShake(0.3); }
        if (fight.index < 2 && mode === 'dazed' && !pack.alive) to('back');
        pack.unit.group.visible = pack.alive && m.cover.rotation.x < -0.3; pack.seat(); group.updateMatrixWorld(true); motor.position.set(0, 16, 0).applyMatrix4(group.matrixWorld); motor.quaternion.copy(group.quaternion); motor.visible = mode === 'over'; motor.updateMatrixWorld(true);
    } });
    unit.userData.decoy = true; unit.aimUp = 0;
    const fight = phases(() => unit.hp, [
        { note: () => (mode === 'dazed' ? 'He is DAZED, and his battery is open. Drive behind him and shoot it!' : mode === 'charge' || mode === 'aim' ? 'HE CHARGES! Drive out of his way at the last moment, and he hits what is behind you.' : 'His drum stops your shells. Stand in front of something hard, and he will charge into it.'), aim: () => (mode === 'dazed' ? pack.at : _v.copy(g).setY(F + 60)), done: () => !pack.alive },
        { title: 'Spare battery!', sub: 'Somebody has left his remote control by the sofa. Drive over its red key, and he will go into reverse.', enter() { createExplosion(pack.at, 0.8); playBossRoar(); call.arm(); }, step: dt => call.step(dt), trigger: () => (call.armed ? call : null), aim: () => (call.armed ? call.at : _v.copy(g).setY(F + 60)), done: () => mode === 'over',
            note: () => (call.armed ? 'Drive over the red key of the remote control by the sofa.' : 'REVERSE!') },
        { title: 'Wheels up!', sub: 'His motor lies open to the sky. Drop mortar bombs into it from above with [missile].', floor: 0, enter() { unit.userData.decoy = false; }, note: () => 'Fire the mortar into his belly with [missile]. Ordinary shells only scratch him.', aim: () => motor.position },
    ]);
    return { unit, fight, body, pack, mode: () => mode, tick(dt) { if (unit.hp <= 0) return; scratch.step(); fight.step(dt); }, end() { call.dispose(); for (let i = 0; i < 30; i++) emit(GLOW, g.x, F + 60, g.z, { vx: rnd(-110, 110), vy: rnd(0, 120), vz: rnd(-110, 110), life: 0.9, s0: 7, s1: 2, color: HOT, glow: 1 }); },
        maxHp: HP.pack + HP.motor, hp: () => Math.max(0, unit.hp) + Math.max(0, pack.unit.hp), angry: () => fight.index > 0 };
}
