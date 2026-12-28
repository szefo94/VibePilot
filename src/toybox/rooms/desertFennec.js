/**
 * The Fennec, a command tank with the ears of a desert fox, in three phases (phases.js):
 *   ears    he sees no more in the storm than the player does, but he hears: his shells come down where somebody fired last. Shoot, and be gone.
 *           Shoot both ears off
 *   fan     deaf, he turns the fan up. Its gusts push whoever stands in the open back down the valley; behind a rock there is none. From
 *           shelter to shelter to the big red switch
 *   duel    the storm settles, and there is a workshop round the desert. Steel in front, his engine at the back: he can only turn to one of the
 *           four tanks at a time
 *
 *   spawnFennec(desert)   → what bosses.js asks of a boss: { unit, fight, tick(dt), end(), … }
 */
import { playBossRoar, playSiren, _playTank } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { createExplosion } from '../../effects/effects.js';
import { GLOW, PUFF, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { plane } from '../../player/plane.js';
import { struck, tank } from '../../player/vehicles/tank.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { alive, mount, nearest, phases, sumHp } from '../phases.js';
import { makeUnit, sees, shoot } from '../toys.js';
import { trigger } from '../triggers.js';
import { DEN, outside } from './desertMap.js';
import { FENNEC, ear, engine, fennec, knob } from './desertModels.js';
import { SIGHT, THICK, chassis, far, flash, muzzleOf, puffs, sandAt, swing } from './desertPlay.js';
import { clank, drop, hurt, shove } from './rugPlay.js';

const F = groundLevel, HP = { ear: 200, engine: 520 }, AMBER = 0xffb02a, SMOKE = [0.3, 0.27, 0.24], GUST = { blow: 3.4, lull: 2.8, push: 0.15 };
const _v = new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a), S = FENNEC.scale;
/** Is there a rock, or anything else, between (x, z) and the wind out of the north? */
export const sheltered = (x, z) => solidWorld().solids.segment(x, F + 24, z, x, F + 24, z + 150, 6, 0, {}) !== 0;

export function spawnFennec(desert) {
    const m = fennec(), group = m.root, g = group.position, body = chassis(m, 32), { storm } = desert; group.rotation.order = 'YXZ'; g.set(DEN.lair[0], sandAt(...DEN.lair), DEN.lair[1]); group.rotation.y = Math.PI;
    let t = 0, clock = 0, load = 110, warned = 0, kick = 0, heard = null, lastNoise = 0, perk = 0, stop = null, prey = null, preyIn = 0, volley = 0, gust = 0, blowing = false, over = false, hitAt = -999;
    const eyes = m.eyes.map((e, i) => desert.lamp(m.turret, AMBER, 60, [(i ? 1 : -1) * 5.6, 7.9, 16], 640)), glare = desert.lamp(m.barrel, 0xffa040, 1, [0, 0, 27], 700); glare.level = 0;
    const hull = makeUnit({ group, name: 'Fennec', hp: 9999, color: '#ffb02a', xp: 0, boss: true, radius: 60, think() {}, resist() { clank(_v.set(g.x, g.y + 40, g.z)); return 0; } });
    hull.userData.girth = FENNEC.girth; hull.userData.wreck = hull.userData.decoy = true; hull.sealed = () => true; hull.blip = { color: '#ffb02a', shape: 'ace' };
    const ears = FENNEC.ears.map((at, i) => { const e = mount({ parent: m.turret, mesh: ear(i ? -1 : 1), at, scale: S, name: 'Ear', hp: HP.ear, color: '#ffb02a', radius: 30, labelY: 0 }); e.unit.aimUp = 24; e.unit.userData.wreck = false; return e; });
    const box = knob(), [kx, kz] = DEN.knob; box.root.position.set(kx, sandAt(kx, kz), kz); scene.add(box.root);
    const press = trigger({ at: new THREE.Vector3(kx, sandAt(kx, kz) + 16, kz), r: 46, label: 'red switch', onSet() { box.button.position.y = 10; over = true; _playTank('spring'); } });
    const facing = v => -(v.x * Math.sin(group.rotation.y) + v.z * Math.cos(group.rotation.y)) / (Math.hypot(v.x, v.z) || 1);
    const rear = new THREE.Group(); rear.add(engine()); rear.scale.setScalar(S);
    const others = () => [{ x: plane.position.x, z: plane.position.z, r: 66 }, ...desert.allies.map(a => ({ x: a.group.position.x, z: a.group.position.z, r: 66 }))];
    /** A shell out of the gun, after the muzzle has glowed. → true in the step it is fired */
    const gun = (dt, at, damage) => {
        if (warned <= 0) return false; warned -= dt; glare.level = 1; glare.mesh.scale.setScalar(50 + 60 * (1 - warned / 40)); if (warned > 0) return false;
        glare.level = 0; kick = 1; const from = muzzleOf(m).clone(); flash(from); _playTank('shell'); if (at) shoot(from, _v.copy(at).clone(), { speed: 2.5, damage, spread: 0.018, toy: 'ball', tint: 0 }); return true;
    };
    /** Three lobbed shells round (x, z). */
    const salvo = (x, z, time = 84) => { const from = _v.set(g.x, g.y + 60, g.z).clone(); _playTank('mortar'); for (const [dx, dz] of [[0, 0], [rnd(40, 70), rnd(-40, 40)], [rnd(-70, -40), rnd(-40, 40)]]) drop(from, new THREE.Vector3(x + dx, sandAt(x + dx, z + dz), z + dz), { r: 42, damage: 14, time: time + rnd(0, 18), height: 170, onLand: p => { puffs(p, 6); for (const a of desert.allies) if (far(a.group.position, p) < 42) a.take(12); } }); };

    const listen = (dt, sec) => { // he goes about his den and turns his ears to every shot
        const last = desert.noises.at(-1); if (last && last.t > lastNoise && !(last.friend && Math.random() < 0.6)) { heard = { x: last.x, z: last.z, me: !last.friend }; perk = 1; } if (last) lastNoise = Math.max(lastNoise, last.t); perk = Math.max(0, perk - 0.4 * sec);
        if (!stop || far(stop, g) < 60 || clock > 9) { clock = 0; const a = rnd(0, 6.28), r = rnd(60, 190); stop = { x: DEN.x + Math.sin(a) * r, z: DEN.z + Math.cos(a) * r }; }
        body.drive(Math.atan2(stop.x - g.x, stop.z - g.z), warned > 0 || perk > 0.5 ? 0 : 0.6, 0.014, dt, others());
        const p = plane.position, close = !state._playerDown && far(p, g) < 150, at = close ? p : heard; if (!at) { swing(m, group.rotation.y + 0.7 * Math.sin(t * 0.012), 0.02, dt); return; }
        const off = swing(m, Math.atan2(at.x - g.x, at.z - g.z), 0.045, dt); load -= dt; if (gun(dt, close ? p : null, 14)) { load = 150; if (!close && heard) salvo(heard.x, heard.z); heard = null; return; }
        if (load <= 0 && off < 0.12 && warned <= 0) warned = close ? 40 : 22;
    };
    const blow = (dt, sec) => { // the fan at full: gusts and lulls
        gust += sec; const now = gust % (GUST.blow + GUST.lull) > GUST.lull; if (now !== blowing) { blowing = now; if (now) playSiren(); } storm.wind += ((blowing ? 1 : 0.25) - storm.wind) * Math.min(1, 0.06 * dt); storm.want = blowing ? THICK * 1.35 : THICK * 0.95;
        const d = tank.drive, k = Math.max(0, storm.wind - 0.4) / 0.6; if (k > 0 && !state._playerDown && Math.hypot(d.x - DEN.x, d.z - DEN.z) < 460 && !sheltered(d.x, d.z)) { d.vz -= GUST.push * k * dt; d.vx += Math.sin(t * 0.2) * 0.02 * k * dt; if (Math.random() < 0.02 * dt) addShake(0.08); }
        const [x, z] = DEN.guard, away = Math.hypot(x - g.x, z - g.z); if (away > 30) body.drive(Math.atan2(x - g.x, z - g.z), 1.5, 0.03, dt, others()); else body.drive(Math.PI, 0, 0.03, dt, []);
        const p = plane.position; swing(m, Math.atan2(p.x - g.x, p.z - g.z), 0.03, dt); load -= dt; if (gun(dt, p, 12)) { load = 190; return; } if (load <= 0 && warned <= 0 && away < 60 && sees(_v.set(g.x, g.y + 50, g.z), SIGHT)) warned = 40;
    };
    const duel = (dt, sec) => {
        storm.calm = Math.min(1, storm.calm + sec / 4.5); storm.wind = Math.max(0, storm.wind - 0.5 * sec); if (storm.calm > 0.6) { desert.quiet = false; }
        if ((preyIn -= sec) <= 0 || (prey && (prey.down || (prey === tank && state._playerDown)))) { const list = [...desert.allies.filter(a => !a.down), ...(state._playerDown ? [] : [tank, tank])].filter(o => o !== prey); prey = list[Math.floor(Math.random() * list.length)] ?? tank; preyIn = rnd(4.5, 7); }
        const at = prey === tank ? plane.position : prey?.group.position; if (!at) return; const d = far(at, g), way = Math.atan2(at.x - g.x, at.z - g.z), mad = unit.hp < HP.engine / 2;
        body.drive(way, warned > 0 || d < 150 ? 0 : mad ? 0.95 : 0.75, mad ? 0.014 : 0.0115, dt, others()); const off = swing(m, way, 0.026, dt); load -= dt;
        if (gun(dt, _v.set(at.x, sandAt(at.x, at.z) + 15, at.z).clone(), 16)) { load = between(mad ? 85 : 120, 40); if (++volley % 3 === 0 && prey === tank) salvo(at.x + tank.drive.vx * 50, at.z + tank.drive.vz * 50, 92); return; } if (load <= 0 && off < 0.1 && warned <= 0) warned = 40;
    };
    const unit = makeUnit({ group: rear, name: 'Fennec', hp: HP.engine, color: '#ffb02a', xp: 400, boss: true, radius: 40, resist(n, weapon) { const v = weapon === 'bullet' ? struck(rear) : null; if (v && facing(v) > -0.1) { clank(rear.position); return 0; } return fight.take(n); }, think(au, dt) {
        const sec = dt / TARGET_FPS; t += dt; clock += sec; kick = Math.max(0, kick - 0.06 * dt); m.barrel.position.z = 11 - 5 * kick; m.tail.rotation.z = 0.25 * Math.sin(t * 0.05); m.tail.rotation.x = 0.1 * Math.sin(t * 0.031);
        [listen, blow, duel][fight.index](dt, sec);
        for (const l of eyes) l.level = (fight.index ? 0.8 : 0.95) * (1 - 0.4 * storm.calm); const p = plane.position, d = far(p, g); if (d < 62 && !state._playerDown && t - hitAt > 60 && Math.abs(body.speed) > 0.5) { hitAt = t; hurt(12, g); shove((p.x - g.x) / d * 3, (p.z - g.z) / d * 3); }
        if (unit.hp < HP.engine * 0.6 && Math.random() < 0.3 * dt) emit(PUFF, rear.position.x, rear.position.y + 10, rear.position.z, { vy: 26, life: 1.6, s0: 6, s1: 20, color: SMOKE, a: 0.45 });
        group.updateMatrixWorld(true); for (const e of ears) e.seat(); rear.position.set(...FENNEC.engine).applyMatrix4(group.matrixWorld); rear.quaternion.copy(group.quaternion); rear.updateMatrixWorld(true);
    } });
    unit.userData.decoy = true; unit.aimUp = 0; unit.least = 1; unit.proof = () => fight.index < 2; unit.sealed = v => facing(v) > -0.1;
    desert.marks = ears.map(e => e.unit); desert.quiet = false;
    const fight = phases(() => unit.hp, [
        { note: () => (heard?.me ? 'He has heard you, and his shells are on their way. DRIVE ON, out of the red rings!' : 'The Fennec fires at every noise. Shoot at his ears with [fire], and leave the place at once.'), aim: () => nearest(ears)?.at ?? g, done: () => !alive(ears) },
        { title: 'He hears nothing now!', sub: 'So he has turned the wind up to full. Hide behind a rock from every gust, and drive on between the gusts, to the big red switch in the north.', enter() { playBossRoar(); createExplosion(_v.set(g.x, g.y + 80, g.z), 0.8); warned = 0; glare.level = 0; heard = null; gust = 0; desert.quiet = true; desert.marks = []; desert.post = i => { const [x, z] = DEN.rocks[i]; return [x, z - 74]; }; press.arm(); },
            step: dt => press.step(dt), trigger: () => (press.armed ? press : null), aim: () => press.at, done: () => over,
            note: () => (!blowing ? 'NOW! The wind has dropped. Drive on to the next rock, or to the red switch.' : sheltered(tank.drive.x, tank.drive.z) ? 'You are safe behind this rock. Wait until the gust is over.' : 'A GUST! Drive behind a rock, or it will push you back.') },
        { title: 'The storm settles', sub: 'His front is steel, but the engine at his back is not. Drive round behind him while he turns to your friends, and shoot at it with [fire] or [missile].', floor: 0, enter() { playSiren(); unit.userData.decoy = false; warned = 0; glare.level = 0; load = 160; desert.marks = [unit]; for (const a of desert.allies) a.wind(true); desert.post = i => { const a = group.rotation.y + Math.PI + [0.9, -0.9, 2.4][i], r = 215, x = g.x + Math.sin(a) * r, z = g.z + Math.cos(a) * r; return outside(x, z) < -30 ? [x, z] : [DEN.x + [150, -150, 0][i], DEN.z + [0, 0, -200][i]]; }; },
            note: () => (prey && prey !== tank ? 'He has turned to one of your friends. Drive round behind him and shoot at the engine at his back.' : 'He is after you! Get round him, he turns slowly. The mortar ([missile]) reaches his engine from above.'), aim: () => rear.position },
    ]);
    return { unit, fight, ears, hull, press, group, body: hull, blowing: () => blowing, yaw: () => group.rotation.y, prey: () => prey, tick(dt) { if (unit.hp > 0) fight.step(dt); },
        end() { press.dispose(); storm.calm = 1; desert.marks = []; desert.post = () => null; hull.hp = 0; for (const l of [...eyes, glare]) desert.unlamp(l); for (let i = 0; i < 30; i++) emit(GLOW, g.x, g.y + 40, g.z, { vx: rnd(-110, 110), vy: rnd(0, 120), vz: rnd(-110, 110), life: 0.9, s0: 7, s1: 2, color: [1, 0.7, 0.3], glow: 1 }); },
        maxHp: HP.ear * 2 + HP.engine, hp: () => Math.max(0, unit.hp) + sumHp(ears), angry: () => fight.index > 0 };
}
