/**
 * The Nutcracker, the road rug's other boss, in three phases (phases.js):
 *   drum    he keeps his drum between himself and the tank, and turns after it; the key in his back is what drives him. Drive
 *           round him, or bank a shell off a wall. Or fool him: he turns to look at every bang behind him, and stands there a while
 *   nuts    without a spring he lives on walnuts: now and then he throws his head back and opens his jaws. The mortar, into them
 *   splints his jaw is jammed and he has let go of the drum: open to every shot, and he leaps
 *
 *   spawnNutcracker(rug)   → what bosses.js asks of a boss: { unit, fight, tick(dt), end(), … }
 */
import { _playKeyClick, playBossRoar } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { createExplosion } from '../../effects/effects.js';
import { PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { canvasTexture } from '../../world/roomKit.js';
import { addShake } from '../../effects/shake.js';
import { plane } from '../../player/plane.js';
import { tank } from '../../player/vehicles/tank.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { mount, phases } from '../phases.js';
import { makeUnit, ownShot, sees, shoot, turnTo } from '../toys.js';
import { NUT, nutDrum, nutKey, nutcracker, walnut } from './rugModels.js';
import { clank, drop, hurt, shove, spiral, tumble, warn } from './rugPlay.js';

const F = groundLevel, HP = { key: 280, body: 480 }, BITES = 3, SPLINTER = [0.85, 0.6, 0.35], WOOD = [0.8, 0.72, 0.6];
const _v = new THREE.Vector3(), _from = new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a), near = (a, b, k) => a + Math.max(-k, Math.min(k, b - a)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
ownShot('walnut', { r: 6, make: walnut });
const LURE = Object.freeze({ s: 4, rest: 3, near: 20, far: 480, turn: 0.05 }); // how long he looks, how long he then minds nothing, how far he hears
const huh = () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(128, 128, c => { c.font = 'bold 118px Georgia, serif'; c.textAlign = 'center'; c.lineWidth = 12; c.strokeStyle = '#3a1c08'; c.fillStyle = '#ffd23a'; c.strokeText('?', 64, 104); c.fillText('?', 64, 104); }), depthWrite: false, depthTest: false })); m.scale.setScalar(48); m.position.set(56, 128, 0); m.visible = false; return m; };
const bigNut = () => { const m = walnut(); m.scale.setScalar(9); return m; };

/** The Nutcracker as he stands at the end of the town before his stage (toybox/waiting.js). */
export function nutcrackerFigure() {
    const m = nutcracker(), drum = nutDrum(), key = nutKey(); drum.position.set(0, 26, 36); drum.rotation.x = 0.35; key.position.set(0, 38, -24); m.body.add(drum, key);
    m.arms.forEach((a, k) => { a.rotation.set(-0.95, 0, k ? -0.3 : 0.3); }); return m.root;
}

export function spawnNutcracker(rug) {
    const m = nutcracker(), group = m.root, g = group.position, drum = nutDrum(); drum.position.set(0, 26, 36); drum.rotation.x = 0.35; m.body.add(drum); g.set(0, F, 110); group.rotation.y = Math.PI;
    let t = 0, clock = 0, step = 0, open = 0, wants = 0, bites = 0, wait = 150, beat = 0, leap = null, sway = 0, gone = false, arrived = false, hitAt = -999, lured = 0, noise = 0; const what = huh(); group.add(what);
    rug.heard = at => { const x = at.x - g.x, z = at.z - g.z, d = Math.hypot(x, z), a = Math.atan2(x, z); if (fight.index || !arrived || lured > -LURE.rest || d < LURE.near || d > LURE.far || Math.abs(wrap(a - group.rotation.y)) < 0.7) return; lured = LURE.s; noise = a; _playKeyClick(); };
    const unit = makeUnit({ group, name: 'Nutcracker', hp: HP.body, color: '#ff5a4a', xp: 400, boss: true, radius: 60,
        resist(amount, weapon) {
            if (fight.index === 1 && weapon === 'missile' && open > 0.6) { bites++; wants = 0; clock = 0; open = 0.2; sparkle(_v.copy(g).setY(F + NUT.mouth), SPLINTER, 26); createExplosion(_v, 0.5); playBossRoar(); return 0; }
            const n = fight.take(amount); if (n) for (let i = 0; i < 3; i++) emit(SPARK, g.x, F + rnd(50, 120), g.z, { vx: rnd(-60, 60), vy: rnd(10, 60), vz: rnd(-60, 60), g: 150, life: 0.6, s0: 3, s1: 1.4, color: SPLINTER }); else clank(_v.copy(g).setY(F + 74)); return n;
        },
        think(au, dt) {
            const sec = dt / TARGET_FPS, p = plane.position, dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz), way = Math.atan2(dx, dz), i = fight.index; t += dt; clock += sec; lured -= sec; const looks = i === 0 && lured > 0; what.visible = looks; if (looks) { what.position.y = 128 + 5 * Math.sin(t * 0.15); wait = Math.max(wait, 50); }
            // He marches: stiff legs, a body that sways over the one he stands on
            const inYard = g.z < -230 || (arrived && g.z < -90), mayGo = !state._playerDown && open < 0.1 && !leap && !looks && (inYard ? d > 130 : true), pace = i === 2 ? 0.7 : 0.55;
            if (g.z < -230) arrived = true; const heading = looks ? noise : inYard ? way : Math.PI; turnTo(group, heading, (looks ? LURE.turn : inYard ? (i === 0 ? (beat > 0 ? 0.002 : 0.0085) : 0.02) : 0.03) * dt);
            if (mayGo && Math.abs(wrap(heading - group.rotation.y)) < 0.9) {
                const x = g.x + Math.sin(group.rotation.y) * pace * dt, z = g.z + Math.cos(group.rotation.y) * pace * dt; if ((z < -84 || !arrived) && !solidWorld().solids.hit(x, F + 60, z, 18, 0)) { g.x = x; g.z = z; } const was = Math.floor(step / Math.PI); step += 0.085 * dt; if (Math.floor(step / Math.PI) !== was) { _playKeyClick(); emit(PUFF, g.x, F + 3, g.z, { vy: 4, life: 0.6, s0: 4, s1: 12, color: WOOD, a: 0.3 }); }
            } else step = near(step, Math.round(step / Math.PI) * Math.PI, 0.05 * dt);
            const s = Math.sin(step); m.legs[0].rotation.x = -s * 0.42; m.legs[1].rotation.x = s * 0.42; sway = near(sway, Math.cos(step) * 0.05, 0.01 * dt); m.body.rotation.z = sway; g.y = F + Math.abs(s) * 2 + (leap?.h ?? 0); rug.scatter(g, 22);
            // Arms: on the drum, or up in the air
            beat = Math.max(0, beat - 0.05 * dt); m.arms.forEach((a, k) => { a.rotation.x = i === 2 ? -2.6 + 0.3 * Math.sin(t * 0.2 + k * 2) : -0.95 - 0.7 * beat * (Math.sin(t * 0.6 + k * Math.PI) > 0 ? 1 : 0); a.rotation.z = (k ? 1 : -1) * (i === 2 ? 0.25 : -0.3); });
            // The jaws
            if (i === 1) { wants = clock > 3.4 && clock < 7 ? 1 : 0; if (clock > 7) clock = 0; } else wants = i === 2 ? 0.7 + 0.3 * Math.sin(t * 0.4) : 0; open = near(open, wants, 0.05 * dt);
            m.head.rotation.x = -0.75 * open * (i === 1 ? 1 : 0.2); m.jaw.position.y = 14 - 13 * open; m.jaw.rotation.x = 0.3 * open; m.lever.rotation.x = -0.9 * open;
            if (i === 1 && open > 0.6 && Math.random() < 0.1 * dt) sparkle(_v.copy(g).setY(F + 150), [1, 0.9, 0.5], 1);
            if (state._playerDown) return; wait -= dt;
            if (i === 0 && wait <= 0) { _from.set(Math.sin(group.rotation.y) * 62, 26, Math.cos(group.rotation.y) * 62).add(g).setY(F + 26); if (sees(_from, 560) && Math.abs(wrap(way - group.rotation.y)) < 0.7) { beat = 1; for (const a of [-0.22, 0, 0.22]) shoot(_from, _v.set(p.x, F + 16, p.z), { speed: 1.75, damage: 11, spread: 0.02, turn: a, toy: 'walnut' }); wait = between(150); } else wait = 20; }
            if (i === 1 && open < 0.1 && wait <= 0) { for (const [x, z] of [[0, 0], ...spiral(3, 95)]) drop(_v.set(g.x, F + 130, g.z), new THREE.Vector3(p.x + x + tank.drive.vx * 45, F, p.z + z + tank.drive.vz * 45), { r: 38, damage: 13, time: rnd(88, 104), height: 120, mesh: bigNut(), spin: 0.14 }); wait = 190; }
            if (i === 2) {
                if (leap) { leap.t += dt; const k = Math.min(1, leap.t / 62); g.x = leap.x + (leap.to.x - leap.x) * k; g.z = leap.z + (leap.to.z - leap.z) * k; leap.h = 150 * 4 * k * (1 - k); if (k >= 1) { addShake(0.5); createExplosion(_v.copy(g).setY(F + 6), 0.9); if (d < 84) { hurt(18, g); shove(dx / Math.max(8, d) * 3.6, dz / Math.max(8, d) * 3.6); } leap = null; wait = 120; } }
                else if (wait <= 0) { const to = new THREE.Vector3(Math.max(-560, Math.min(560, p.x + tank.drive.vx * 30)), F, Math.max(-560, Math.min(-110, p.z + tank.drive.vz * 30))); if (solidWorld().solids.hit(to.x, F + 60, to.z, 24, 0)) wait = 15; else { leap = { t: 0, x: g.x, z: g.z, to, h: 0 }; warn(to, 76, 62); playBossRoar(); } }
            }
            if (d < 44 && !leap && t - hitAt > 60) { hitAt = t; hurt(9, g); shove(dx / d * 3, dz / d * 3); }
        } });
    unit.userData.girth = 26; unit.aimUp = 74; unit.sealed = () => fight.index < 2;
    const key = mount({ parent: m.body, mesh: nutKey(), at: [0, 38, -24], name: 'Key', hp: HP.key, color: '#ffd23a', radius: 24, labelY: 0 }); key.unit.aimUp = 0;
    const fight = phases(() => unit.hp, [
        { note: () => (lured > 0 ? 'HE LOOKS ROUND: shoot the key in his back!' : 'He turns to every bang. Drop a mortar bomb behind him with [missile], and then shoot the key in his back.'), aim: () => key.at, done: () => !key.alive, step() { key.unit.group.rotation.z += 0; } },
        { title: 'Out of spring!', sub: 'Now he cracks nuts, and has to open his jaws wide for each. Drop a mortar bomb into them then.', enter() { createExplosion(key.at, 0.7); playBossRoar(); clock = 0; wait = 90; }, note: () => (open > 0.5 ? 'HIS JAWS ARE OPEN: fire the mortar into them with [missile]!' : `${bites}/${BITES}`), aim: () => _v.copy(g).setY(F + (open > 0.5 ? NUT.mouth : 80)), done: () => bites >= BITES },
        { title: 'He has bitten on something hard!', sub: 'He has no drum and no jaw any more, so every shot hurts him. Keep firing.', floor: 0, enter() { gone = true; drum.getWorldPosition(_v); m.body.remove(drum); const loose = nutDrum(); loose.position.copy(_v); group.parent.add(loose); tumble(loose, new THREE.Vector3(Math.sin(group.rotation.y) * 2, 2.4, Math.cos(group.rotation.y) * 2), { life: 5, floor: 30 }); wait = 80; }, note: () => (leap ? 'HE LEAPS! Drive out of the ring, that is where he lands.' : 'Nothing protects him now. Fire everything you have.'), aim: () => _v.copy(g).setY(F + 74) },
    ]);
    return { unit, fight, key, open: () => open, bites: () => bites, bare: () => gone, lured: () => lured > 0, tick(dt) { if (unit.hp <= 0) return; key.seat(); fight.step(dt); },
        end() { rug.heard = null; for (let i = 0; i < 40; i++) emit(SPARK, g.x, F + rnd(20, 160), g.z, { vx: rnd(-110, 110), vy: rnd(10, 120), vz: rnd(-110, 110), g: 150, life: rnd(0.6, 1.2), s0: 4, s1: 1.5, color: SPLINTER }); },
        maxHp: HP.key + HP.body, hp: () => Math.max(0, unit.hp) + Math.max(0, key.unit.hp), angry: () => fight.index > 0 };
}
