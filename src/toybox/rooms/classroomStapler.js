/**
 * The Stapler, who may come for the class in the Globe's stead (toybox/draw.js). As with the Globe, the race decides how much it has
 * on it: a strip of staples for every plate the crust would have had.
 *   strips  it snaps along before the teacher's desk; its magazine lies open only while its jaw does
 *   box     out of staples, it goes for the box on the teacher's desk: knock that off
 *   jaw     empty, its jaw will not close any more: it can only jump
 */
import { _playKeyClick, playBossRoar, playGlass } from '../../audio.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { PUFF, SPARK, emit, explosion } from '../../effects/particles.js';
import { between } from '../../sim/bossPace.js';
import { armour, mount, phases, shaken, sumHp } from '../phases.js';
import * as M from '../rivalModels.js';
import { circle, volley } from '../rivals.js';
import { along, headingToPlayer, makeUnit, ownShot, turnTo } from '../toys.js';
import { trigger } from '../triggers.js';

const _from = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), STEEL = [0.8, 0.86, 0.92];
const V = ([x, y, z]) => new THREE.Vector3(x, groundLevel + y, z), rnd = (a, b) => a + Math.random() * (b - a);
const STRIP = 45, HP = 330, PATH = [[-380, 0, -235], [380, 0, -235], [380, 0, -150], [-380, 0, -150]].map(([x, y, z]) => [x, groundLevel + y, z]), BOX = [-20, 200, -360];

/** The Stapler as it lies on the floor before its stage (toybox/waiting.js). */
export function staplerFigure() {
    const group = new THREE.Group(), jaw = M.staplerJaw(), strips = M.staplerStaples(); jaw.position.set(...M.STAPLER.hinge); jaw.rotation.x = -0.11; strips.position.set(0, 30, 22); group.scale.setScalar(1.15);
    return group.add(M.staplerBase(), jaw, strips);
}

export function spawnStapler(room) {
    room.settle(true); const n = room.plates, group = new THREE.Group(), jaw = new THREE.Group(); jaw.position.set(...M.STAPLER.hinge); jaw.add(M.staplerJaw()); group.add(M.staplerBase(), jaw); group.scale.setScalar(1.15);
    ownShot('staple', { r: 5, make: M.staple });
    const box = M.stapleBox(); box.position.copy(V(BOX)); scene.add(box); const slip = { v: null };
    let s = 680, t = 0, open = 0, wide = false, clock = 80, wait = 70, hop = 0, tall = 0, leap = 0; group.rotation.y = along(PATH, s, group.position); shapeOf(group);
    const strips = mount({ parent: group, mesh: M.staplerStaples(), at: [0, 30, 22], scale: 1.15, name: 'Staples', hp: STRIP * n, color: '#c8d4dc', radius: 40, labelY: 40, open: () => open > 0.45 }), shake = shaken([strips], 0.6), left = () => Math.max(0, Math.ceil(strips.unit.hp / STRIP));
    const mouth = () => _from.set(0, 52, 92).applyQuaternion(group.quaternion).add(group.position), mid = () => _w.set(0, 34 + 100 * Math.sin(0.95 * open) * 0.8, -74 + 85 * Math.cos(0.95 * open)).multiplyScalar(1.15).applyQuaternion(group.quaternion).add(group.position); // the middle of its jaw
    /** Snap, snap, a hop ahead with each; now and then it stands, turns to the plane and gapes. */
    const walk = (dt, { stay, go, shots, every }) => {
        clock -= dt; if (clock <= 0) { wide = !wide; clock = wide ? stay : go; wait = 30; if (!wide) _playKeyClick(); }
        if (wide) { hop = 0; tall *= 0.8; turnTo(group, headingToPlayer(group), 0.05 * dt); if (open > 0.8 && (wait -= dt) <= 0) wait = volley(mouth(), shots, 0.1, { speed: 0.85, toy: 'staple' }, 640) ? every : 14; return; }
        hop += dt / 26; tall = Math.abs(Math.sin(hop * Math.PI)) * 26; s += 1.15 * dt; turnTo(group, along(PATH, s, _v), 0.1 * dt); group.position.x = _v.x; group.position.z = _v.z;
    };
    const push = trigger({ at: V([BOX[0], BOX[1] + 48, BOX[2] + 8]), r: 44, by: 'both', label: 'box of staples', onSet() { slip.v = new THREE.Vector3(0, 1.2, 1.7); playGlass(0.6); for (let i = 0; i < 24; i++) emit(SPARK, push.at.x, push.at.y - 20, push.at.z, { vx: rnd(-90, 90), vy: rnd(20, 120), vz: rnd(-20, 120), g: 190, life: 1.1, s0: 3, s1: 2, color: STEEL, glow: 0.6 }); } });
    const fight = phases(() => unit.hp, [
        { note: () => (open > 0.45 ? tr`IT GAPES: into the staples! (${left()} of ${n} strips left)` : tr`Steel protects the Stapler. Wait until it opens its mouth, and shoot at the staples (${left()} of ${n} strips left).`), aim: () => (strips.alive ? _w.copy(strips.at).setY(strips.at.y + 14) : mid()), done: () => !strips.alive, step(dt) { walk(dt, { stay: 300, go: 130, shots: 4, every: between(75) }); } },
        { title: 'Out of staples!', sub: 'The Stapler wants new staples from the box on the teacher\'s desk. Knock the box off before it gets there.', note: 'Knock the box of staples off the teacher\'s desk: shoot at it or fly into it.', aim: () => push.at, trigger: () => (push.armed ? push : null), done: () => push.sets > 0, enter() { push.arm(); playBossRoar(); wide = false; clock = 999; },
            step(dt) { push.step(dt); walk(dt, { stay: 100, go: 160, shots: 2, every: between(70) }); } },
        { title: 'Its jaw is jammed!', sub: 'The Stapler has jammed and cannot close its mouth. Shoot into it.', floor: 0, note: () => (leap > 0 ? 'IT JUMPS — KEEP HIGH!' : 'JAMMED OPEN — FIRE!'), aim: mid, enter() { wide = true; explosion(mid(), 0.7); clock = 160; },
            step(dt) {
                if (leap > 0) { leap = Math.max(0, leap - dt / 80); tall = Math.sin(leap * Math.PI) * 120; s += 1.7 * dt; turnTo(group, along(PATH, s, _v), 0.1 * dt); group.position.x = _v.x; group.position.z = _v.z; if (!leap) { _playKeyClick(); circle(mid(), 11, { speed: 0.72, toy: 'staple' }); for (let i = 0; i < 12; i++) emit(PUFF, group.position.x, group.position.y + 6, group.position.z, { vx: rnd(-90, 90), vy: rnd(5, 24), vz: rnd(-90, 90), life: 1, s0: 5, s1: 20, a: 0.4 }); } return; }
                tall = 0; turnTo(group, headingToPlayer(group), 0.03 * dt); if ((clock -= dt) <= 0) { clock = 300; leap = 1; }
            } },
    ]);
    const unit = makeUnit({ group, name: 'Stapler', hp: HP, color: '#ff5a4a', xp: 400, boss: true, radius: 90, resist: armour(() => fight, () => _v.copy(group.position).setY(group.position.y + 50), { add: k => { if (open > 0.45 && fight.index === 0) shake.add(k); } }), // (a hit in its mouth reaches the staples)
        think(au, dt) {
            t += dt; shake.step(); fight.step(dt); const want = wide ? 1 : 0.12 + 0.2 * Math.abs(Math.sin(hop * Math.PI)); open += (want - open) * Math.min(1, 0.09 * dt); jaw.rotation.x = -0.95 * open - (fight.index === 2 ? Math.abs(Math.sin(t * 0.4)) * 0.06 : 0); group.position.y = groundLevel + tall; strips.seat();
            if (slip.v) { slip.v.y -= 0.06 * dt; box.position.addScaledVector(slip.v, dt); box.rotation.x += 0.07 * dt; if (box.position.y < groundLevel + 4) { box.position.y = groundLevel + 2; box.rotation.x = Math.PI; slip.v = null; _playKeyClick(); } }
        } });
    return { unit, fight, maxHp: HP + n * STRIP, hp: () => unit.hp + sumHp([strips]), angry: () => fight.index > 0, tick() {}, end() { push.dispose(); } };
}
