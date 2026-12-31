/**
 * The Toaster, who may stand on the kitchen table in the Mixer's stead (toybox/draw.js):
 *   levers  two of them throw the toast; the enamel throws every shot back
 *   slots   no levers, but it is still hot: the slots glow, and what comes in from above hurts it. A bomb does best
 *   plug    it draws all it can: pull the plug, as the Mixer's
 *   springs cold, it hops about on what is left of its springs
 */
import { playBeamHum, playBossRoar } from '../../audio.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { FIRE, PUFF, SPARK, emit, explosion } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { SHAKE, alive, armour, mount, nearest, phases, shaken, sumHp } from '../phases.js';
import * as M from '../rivalModels.js';
import { circle, volley } from '../rivals.js';
import { headingToPlayer, makeUnit, ownShot, turnTo } from '../toys.js';
import { trigger } from '../triggers.js';
import { COUNTER, SPOT, TABLE } from './kitchenMap.js';
import { cable, plated, plug as plugModel } from './kitchenModels.js';

const _from = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), SMOKE = [0.32, 0.31, 0.3], VOLT = [0.6, 0.85, 1], CRUMB = [0.75, 0.5, 0.25];
const V = ([x, y, z]) => new THREE.Vector3(x, groundLevel + y, z), rnd = (a, b) => a + Math.random() * (b - a);
const LEVER = 150, HP = 500, HOT = 370, SIZE = 1.1;

/** The Toaster as it stands on the table before its stage (toybox/waiting.js). */
export function toasterFigure() {
    const group = new THREE.Group(), glow = M.toasterGlow(); glow.position.y = 110; glow.material.emissiveIntensity = 0.05; group.scale.setScalar(SIZE);
    return group.add(plated(M.toasterBody()), glow, ...[-1, 1].map(s => { const lever = M.toasterLever(); lever.position.set(s * 86, 66, 0); lever.rotation.y = s < 0 ? Math.PI : 0; return lever; }));
}

export function spawnToaster() {
    const group = new THREE.Group(), glow = M.toasterGlow(), home = V([TABLE.x, TABLE.y, TABLE.z]); group.scale.setScalar(SIZE); glow.position.y = 110; group.add(plated(M.toasterBody()), glow); group.position.copy(home); shapeOf(group);
    ownShot('toast', { r: 7, make: M.toast });
    const far = [[90, 60, TABLE.z + 290], [130, 5, 220], [200, 5, 380], [236, 40, 452], [242, 200, 454], [250, COUNTER.y + 12, 462], [280, COUNTER.y + 6, 520], [SPOT.socket[0], SPOT.socket[1] - 40, 566], [SPOT.socket[0], SPOT.socket[1], 566]];
    const cord = cable('toaster', [[0, TABLE.y + 10, TABLE.z - 30], [40, TABLE.y + 5, TABLE.z + 200], [70, TABLE.y - 20, TABLE.z + 252], ...far]), plug = plugModel(); plug.position.copy(V([SPOT.socket[0], SPOT.socket[1], 580])); scene.add(cord, plug);
    let t = 0, wait = 120, pop = 0, hop = 0, a = 0, jump = 0;
    const levers = [-1, 1].map(s => mount({ parent: group, mesh: M.toasterLever(), at: [s * 86, 66, 0], ry: s < 0 ? Math.PI : 0, scale: SIZE, name: 'Lever', hp: LEVER, color: '#ff5a4a', radius: 30, labelY: 34 })), shake = shaken(levers, SHAKE);
    const top = () => _w.copy(group.position).setY(group.position.y + 100), above = () => { _v.subVectors(plane.position, top()); return _v.y > 0.24 * _v.length(); };
    const toast = (n, arc) => { _from.copy(group.position).setY(group.position.y + 134); if (!volley(_from, n, arc, { speed: 0.72, toy: 'toast', damage: 9 }, 640)) return false; pop = 1; for (let i = 0; i < 8; i++) emit(PUFF, _from.x + rnd(-50, 50), _from.y - 10, _from.z + rnd(-16, 16), { vy: rnd(20, 60), life: 0.9, s0: 3, s1: 9, color: CRUMB, a: 0.7 }); return true; };
    const pull = trigger({ at: V(SPOT.socket), r: 40, by: 'both', label: 'plug', onSet() { cord.visible = false; plug.position.copy(V([250, 9, 420])); plug.rotation.y = 2; for (let i = 0; i < 26; i++) emit(SPARK, SPOT.socket[0], groundLevel + SPOT.socket[1], 575, { vx: rnd(-80, 80), vy: rnd(-20, 90), vz: -rnd(20, 90), g: 170, life: 0.7, s0: 2.6, s1: 1, color: VOLT, glow: 1 }); playBeamHum(0.8, 1); } });
    const smoke = k => { if (Math.random() < k) emit(PUFF, group.position.x + rnd(-50, 50), group.position.y + 118, group.position.z + rnd(-20, 20), { vy: rnd(24, 46), life: 1.6, s0: 6, s1: 26, color: SMOKE, a: 0.4 }); };
    const fight = phases(() => unit.hp, [
        { note: () => tr`It is enamel all round, and shots bounce off. Shoot off the levers on its sides. Levers left: ${alive(levers)}.`, aim: () => { const c = nearest(levers); return c ? _w.copy(c.at) : top(); }, done: () => !alive(levers), step(dt) { turnTo(group, headingToPlayer(group), 0.012 * dt); if ((wait -= dt) <= 0) wait = toast(2 + 2 * (2 - alive(levers)), 0.12) ? between(120) : 15; } },
        { title: 'The toast is stuck!', sub: 'The slots on top of it glow. Fly over it and shoot into them from above, or drop bombs with [bomb].', floor: HOT, open: above, note: () => (above() ? 'INTO THE SLOTS — FIRE!' : 'You are too low. Climb over it: the slots can be hit only from above.'), aim: top, enter() { playBossRoar(); wait = 90; },
            step(dt) { turnTo(group, headingToPlayer(group), 0.008 * dt); smoke(0.12 * dt); if ((wait -= dt) <= 0) { _from.copy(group.position).setY(group.position.y + 100); circle(_from, 9, { speed: 0.7, toy: 'toast' }); pop = 1; wait = between(140); } } },
        { title: 'It burns the toast!', sub: 'It draws all the current it can get. Pull its plug out of the wall, beside the hood: shoot it or fly into it.', note: 'PULL THE PLUG: it is in the wall to the right of the stove. Shoot it or fly into it.', aim: () => pull.at, trigger: () => (pull.armed ? pull : null), done: () => pull.sets > 0, enter() { pull.arm(); explosion(top(), 0.8); },
            step(dt) { pull.step(dt); smoke(0.4 * dt); if (Math.random() < 0.3 * dt) emit(FIRE, group.position.x + rnd(-50, 50), group.position.y + 118, group.position.z + rnd(-20, 20), { vy: 34, life: 0.6, s0: 8, s1: 2, a: 0.9 }); if ((wait -= dt) <= 0) { if (!toast(5, 0.11)) wait = 15; else wait = between(110); } } },
        { title: 'Cold!', sub: 'Only its springs hold it together now. Hit it anywhere, every shot counts.', floor: 0, note: 'ON ITS LAST SPRINGS — FIRE!', aim: () => _w.copy(group.position).setY(group.position.y + 60), enter() { wait = 60; playBossRoar(); },
            step(dt) { hop += dt / 40; jump = Math.abs(Math.sin(hop * Math.PI)); a += 0.013 * dt; const r = Math.min(80, hop * 14); group.position.x = home.x + Math.sin(a) * r; group.position.z = home.z + (Math.cos(a)) * r; group.rotation.y += 0.02 * dt; smoke(0.15 * dt); if ((wait -= dt) <= 0) wait = toast(4, 0.14) ? between(85) : 12; } },
    ]);
    const unit = makeUnit({ group, name: 'Toaster', hp: HP, color: '#9fd0c4', xp: 400, boss: true, radius: 95, resist: armour(() => fight, () => _v.copy(group.position).setY(group.position.y + 70), { add: n => { if (fight.index === 0) shake.add(n); } }),
        think(au, dt) {
            t += dt; shake.step(); fight.step(dt); pop = Math.max(0, pop - 0.06 * dt); const i = fight.index, hot = i === 1 || i === 2;
            group.position.y = home.y + (i === 3 ? jump * 44 : pop * 5); group.rotation.z = i === 2 ? Math.sin(t * 0.7) * 0.02 : i === 3 ? Math.sin(hop * Math.PI) * 0.1 : 0;
            glow.material.emissiveIntensity = i === 3 ? 0.05 : hot ? 1.1 + 0.4 * Math.sin(t * 0.15) : 0.35; glow.position.y = 110 + pop * 4; for (const c of levers) c.seat();
        } });
    return { unit, fight, maxHp: HP + 2 * LEVER, hp: () => unit.hp + sumHp(levers), angry: () => fight.index > 1, tick() {}, end() { pull.dispose(); cord.visible = false; } };
}
