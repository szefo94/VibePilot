/**
 * What happens in the tree house, apart from the order it happens in (treehouse.js): the ladder and its winch, the ants, the
 * bell and the shutters, the paper planes, and the Magpie.
 *
 *   createHut(scene)     → hut
 *     hut.step(s)        `s` seconds of the mission
 *     hut.wind()         one turn of the crank: the ladder comes up by a third. hut.slip(): it runs back by one. At 3 the lid falls
 *                        shut for good: hut.shut
 *     hut.reopen()       when all is over the lid opens again, slowly: the way out
 *     hut.ring()         the bell; hut.open(i) slides the shutter of window i away, for good
 *   spawnAnts(hut, n)    out of the hatch, on foot to the winch, where they rear up and bite at the rope: hut.gnawed (1: it slips)
 *   spawnDarts(i, n)     paper planes in through window i: quick, thin, and gone when the plane flies into them
 *   spawnHornets(i, homes)   hornets in through window i, each to a place of its own
 *   spawnMagpie(hut)     the boss: { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js). She holds one treasure
 *        at a time and lets go of it when she is hurt. Back on the shelf, each works for the player to the end:
 *        torch        its beam follows her. She cannot resist what shines: caught in it she hangs in the air and stares into it
 *        slingshot    shoots acorns at her
 *        Left lying, a treasure is stolen again, and she has got her breath back.
 * Every height is measured from the floor.
 */
import { playGlass, playScreech, _playFarm, _playKeyClick, _playMissileLaunch } from '../../audio.js';
import { beginHits } from '../../combat/hits.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, sees, shoot, spawnWasp, turnTo } from '../toys.js';
import { cargo, trigger } from '../triggers.js';
import * as M from './treehouseModels.js';
import { HALL, HUT, OPEN, WINDOWS } from './treehouseMap.js';
import { treehouseThings } from './treehouseThings.js';

const F = groundLevel, V = ([x, y, z]) => new THREE.Vector3(x, F + y, z);
const DUST = [0.86, 0.74, 0.55], BLACK = [0.12, 0.13, 0.2], WHITE = [1, 1, 0.97], GOLD = [1, 0.84, 0.4];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _aim = new THREE.Vector3(), _q = new THREE.Quaternion();
const near = (a, b, rate) => a + Math.max(-rate, Math.min(rate, b - a)), rnd = (a, b) => a + Math.random() * (b - a), ease = k => k * k * (3 - 2 * k);
const PULLEY = [-250, 596, -400], TOP = [44, 178, 312, 446], LEAN = -1.66; // the ladder's upper end above the floor, by turns of the crank (at the last it hangs clear of the lid); how the open lid leans

export function createHut(scene) {
    const add = (m, at, ry = 0) => { m.position.copy(V(at)); m.rotation.y = ry; scene.add(m); return m; };
    const ladder = add(M.ladder(), [-250, TOP[0], -400]), drum = add(M.drum(), [HUT.winch[0], 118, HUT.winch[2]]), lid = add(M.lid(), [HUT.hatch[0], 6, HUT.hatch[2] - 92]), bell = add(M.bell(), HUT.bell), ropes = [M.rope(), M.rope()], things = treehouseThings(scene);
    lid.rotation.x = LEAN; for (const r of ropes) scene.add(r);
    const span = (r, a, b) => { r.position.copy(a); r.scale.set(1, a.distanceTo(b), 1); r.quaternion.setFromUnitVectors(_v.set(0, 1, 0), _w.subVectors(b, a).normalize()); };
    span(ropes[1], V([HUT.winch[0], 130, HUT.winch[2]]), V(PULLEY));
    const shutters = WINDOWS.map(({ at, ry }, i) => { const m = add(M.shutter(i), at, ry); return { m, open: false, k: 0, base: m.position.clone().add(_v.set(Math.sin(ry) * 25, 8, Math.cos(ry) * 25)), along: new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry)) }; });
    let y = TOP[0], t = 0, swing = 0, fall = 0, opening = false, groan = 0; const teeth = new Map();
    const hut = {
        level: 0, gnawed: 0, shutters, lid, get shut() { return fall >= 1; },
        /** The lid, as long as it stands open, is as hard as a wall. */
        blocks: (p, r) => !fall && Math.abs(p.x - HUT.hatch[0]) < 90 + r && Math.abs(p.z - HUT.hatch[2] + 106) < 14 + r && p.y - r < F + 188,
        wind() { hut.level = Math.min(3, hut.level + 1); hut.gnawed = 0; _playKeyClick(); },
        slip() { if (hut.level === 3 || !hut.level) return false; hut.level--; hut.gnawed = 0; for (let i = 0; i < 16; i++) emit(PUFF, HUT.winch[0] + rnd(-40, 40), F + 130, HUT.winch[2] + 30, { vx: rnd(-40, 40), vy: rnd(0, 50), vz: rnd(10, 60), life: 0.8, s0: 3, s1: 10, color: DUST, a: 0.6 }); return true; },
        /** Ant k at the rope for s seconds. One alone gets nowhere; two and more are through in a while. */
        gnaw(k, s) { teeth.set(k, t); let n = 0; for (const at of teeth.values()) if (t - at < 0.1) n++; if (n > 1) hut.gnawed += s / 16; },
        ring() { swing = 1; playGlass(0.5); },
        reopen() { if (hut.level === 3) opening = true; },
        open(i) { if (!shutters[i].open) { shutters[i].open = true; hut.ring(); } },
        settle() { hut.level = 3; for (let i = 0; i < 3; i++) shutters[i].open = true; },
        step(s) {
            t += s; const to = TOP[hut.level], was = y; y = near(y, to, s * (to < y ? 270 : 96)); drum.rotation.x += (y - was) * 0.025; ladder.position.y = F + y; ladder.rotation.z = Math.sin(t * 1.7) * 0.02;
            span(ropes[0], ladder.position, V(PULLEY));
            if (opening && y >= TOP[3]) { // it creaks up, and the evening shines in from below
                fall = Math.max(0, fall - s / 4.5); lid.rotation.x = LEAN * (1 - ease(fall)); if (fall > 0 && (groan -= s) <= 0) { groan = 0.8; _playFarm('creak'); }
                if (Math.random() < s * (fall > 0 ? 26 : 5)) emit(PUFF, HUT.hatch[0] + rnd(-70, 70), F + 4, HUT.hatch[2] + rnd(-70, 70), { vy: rnd(14, 40), life: 1.6, s0: 4, s1: 14, color: GOLD, a: 0.3 });
            } else if (hut.level === 3 && y >= TOP[3] && fall < 1) { fall = Math.min(1, fall + s * 1.1); lid.rotation.x = LEAN * (1 - fall * fall * fall); if (fall >= 1) for (let i = 0; i < 30; i++) emit(PUFF, HUT.hatch[0] + rnd(-100, 100), F + 6, HUT.hatch[2] + rnd(-100, 100), { vx: rnd(-50, 50), vy: rnd(5, 40), vz: rnd(-50, 50), drag: 1.4, life: 1.2, s0: 6, s1: 24, color: DUST, a: 0.5 }); }
            swing = Math.max(0, swing - s * 0.4); bell.rotation.x = Math.sin(t * 9) * 0.6 * swing;
            for (const o of shutters) { o.k = near(o.k, o.open ? 1 : 0, s * 0.8); o.m.position.copy(o.base).addScaledVector(o.along, (OPEN.w + 8) * ease(o.k)); }
            things.step(s, shutters.map(o => o.k));
        },
    };
    hut.step(0); return hut;
}

// --- Ants ---------------------------------------------------------------------------------------------------------------------
let marched = 0;
const SEATS = [[0, 74, Math.PI], [-42, 74, Math.PI], [42, 74, Math.PI], [-94, 6, Math.PI / 2], [94, 6, -Math.PI / 2]]; // round the winch, from its middle, and the way they face there
export function spawnAnts(hut, n) {
    return Array.from({ length: n }, (_, j) => {
        const k = marched++, group = new THREE.Group(), { body, legs, jaws } = M.ant(), [sx, sz, face] = SEATS[k % SEATS.length], seat = V([HUT.winch[0] + sx, 0, HUT.winch[2] + sz]), bend = V([-120 + (k % 3) * 50, 0, -250 - (k % 4) * 30]), from = V([HUT.hatch[0] + (k % 3 - 1) * 48, -34, HUT.hatch[2]]);
        const front = new THREE.Group(); front.add(body, ...jaws); jaws.forEach((m, i) => { m.position.set((i ? 1 : -1) * M.ANT_JAWS[0], M.ANT_JAWS[1], M.ANT_JAWS[2]); }); group.add(front, ...legs); for (const l of [...legs, ...jaws]) l.userData.noHit = true; group.scale.setScalar(1.15); group.position.copy(from); group.rotation.y = Math.PI / 2; shapeOf(group);
        let t = j * 17, late = j * 55, leg = 0, wait = 160 + j * 70, bitten = 0;
        return makeUnit({ group, name: 'Ant', hp: 20, color: '#ff7a4a', labelY: 46, radius: 26, think(au, dt) {
            if ((late -= dt) > 0) return;
            t += dt; const to = leg === 0 ? _v.set(from.x, F, from.z) : leg === 1 ? _v.copy(bend) : _v.copy(seat); to.sub(group.position); const d = to.length();
            if (leg < 3) { group.position.addScaledVector(to, Math.min(1, (leg ? 0.62 : 0.5) * dt / Math.max(0.01, d))); if (leg) turnTo(group, Math.atan2(to.x, to.z), 0.09 * dt); if (d < 3) leg++; }
            else { // up on its hind legs: it draws back with its jaws wide open, lunges, and snaps them shut. Chips fly at every bite
                turnTo(group, face, 0.09 * dt); hut.gnaw(k, dt / TARGET_FPS); const beat = (t / 34) % 1, lunge = beat < 0.6 ? -ease(beat / 0.6) : beat < 0.72 ? -1 + 2.3 * (beat - 0.6) / 0.12 : 1.3 * (1 - (beat - 0.72) / 0.28), wide = beat < 0.66 ? 0.75 * ease(Math.min(1, beat / 0.5)) : 0;
                front.rotation.x = -0.42 + 0.2 * lunge; front.position.set(0, 7, 5 * lunge); jaws.forEach((m, i) => { m.rotation.y = (i ? 1 : -1) * wide; });
                const n = Math.floor(t / 34 + 0.34); if (n !== bitten) { bitten = n; _from.set(0, 34, 40).applyQuaternion(group.quaternion).add(group.position); for (let i = 0; i < 5; i++) emit(PUFF, _from.x, _from.y, _from.z, { vx: rnd(-45, 45), vy: rnd(15, 60), vz: rnd(-45, 45), g: 130, life: 0.6, s0: 2.4, s1: 1.6, color: DUST, a: 0.95 }); if (_from.distanceTo(plane.position) < 380) _playFarm('snap'); }
            }
            const w = leg < 3 ? 0.5 : 0.22; legs.forEach((l, i) => { l.rotation.y = Math.sin(t * w + i * Math.PI) * 0.22; l.position.y = Math.max(0, Math.cos(t * w + i * Math.PI)) * 3; }); body.position.y = Math.abs(Math.sin(t * w)) * 1.5; if (leg < 3) jaws.forEach((m, i) => { m.rotation.y = (i ? 1 : -1) * (0.2 + 0.2 * Math.sin(t * 0.2)); });
            if (leg < 1 || (wait -= dt) > 0) return;
            _from.set(0, 26, 34).applyQuaternion(group.quaternion).add(group.position); if (!sees(_from, 420)) { wait = 25; return; }
            shoot(_from, aimPoint(_from, 0.7), { speed: 0.7, damage: 5, spread: 0.06 }); wait = 210 + Math.random() * 90;
        } });
    });
}

// --- What comes in through the windows ----------------------------------------------------------------------------------------
export const spawnHornets = (i, homes) => homes.map((at, j) => { const u = spawnWasp(V(at).toArray(), j, { hp: 30, name: 'Hornet' }); u.group.position.copy(V(WINDOWS[i].out)).add(_v.set(0, (j % 2) * 40 - 20, (j - 1) * 26 * (i === 1 ? 0 : 1))); if (i === 1) u.group.position.x += (j - 1) * 26; return u; });
export function spawnDarts(i, n) {
    const { out, ry } = WINDOWS[i];
    return Array.from({ length: n }, (_, j) => {
        const group = new THREE.Group(), v = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), side = j % 2 ? 1 : -1; group.rotation.order = 'YXZ'; group.add(M.dart(j)); group.scale.setScalar(1.05); group.position.copy(V(out)); group.rotation.y = ry; group.visible = false; shapeOf(group);
        let t = j * 31, late = j * 26, wait = 200 + j * 50, a = Math.atan2(out[2], out[0]) + side * 0.5;
        return makeUnit({ group, name: 'Paper plane', hp: 20, color: '#dff2ff', labelY: 26, xp: 30, radius: 30, think(au, dt) {
            if ((late -= dt) > 0) return;
            t += dt; group.visible = true; a += side * dt * 0.0017;
            const r = 330 + 60 * Math.sin(t * 0.011 + j); _w.set(Math.cos(a) * r, F + 420 + 85 * Math.sin(t * 0.017 + j * 1.3), Math.sin(a) * r).sub(group.position); // round the room, up and down like paper
            const s = Math.min(0.72, 0.3 + _w.length() * 0.006); v.lerp(_w.normalize(), Math.min(1, 0.05 * dt)); group.position.addScaledVector(v, s * dt);
            const head = Math.atan2(v.x, v.z), turn = Math.atan2(Math.sin(head - group.rotation.y), Math.cos(head - group.rotation.y)); group.rotation.y += turn * Math.min(1, 0.12 * dt); group.rotation.x = -Math.asin(Math.max(-0.7, Math.min(0.7, v.y))); group.rotation.z = near(group.rotation.z, -turn * 4 + Math.sin(t * 0.13) * 0.2, 0.05 * dt);
            if ((wait -= dt) > 0) return;
            _from.copy(group.position).addScaledVector(v, 40); if (!sees(_from, 360)) { wait = 25; return; }
            shoot(_from, aimPoint(_from, 0.85), { speed: 0.85, damage: 5, spread: 0.07 }); wait = 230 + Math.random() * 110;
        } });
    });
}

// --- The Magpie ---------------------------------------------------------------------------------------------------------------
const HP = 540, SIZE = 1.12, NAMES = ['torch', 'slingshot', 'alarm clock'], PACE = [0.5, 0.6, 0.7];
export function spawnMagpie(hut) {
    hut.settle();
    const group = new THREE.Group(), head = M.birdHead(), tail = M.birdTail(), B = M.BIRD; group.rotation.order = 'YXZ'; group.scale.setScalar(SIZE);
    head.position.set(...B.neck); tail.position.set(...B.tail); group.add(M.birdBody(), head, tail);
    const wings = [1, -1].map(s => { const w = new THREE.Group(), hand = new THREE.Group(), side = new THREE.Group(); hand.add(M.birdHand()); hand.position.set(...B.wrist); w.add(M.birdWing(), hand); side.add(w); side.scale.x = s; side.position.set(s * B.shoulder[0], B.shoulder[1], B.shoulder[2]); group.add(side); return { w, hand }; });
    const loot = [0, 1, 2].map(i => { const m = M.treasure(i); m.userData.noHit = true; m.scale.setScalar(0.8); m.position.set(0, -62, -4); m.visible = i === 0; group.add(m); return m; });
    group.position.copy(V(WINDOWS[2].out)); shapeOf(group);
    const spare = [1, 2].map(i => { const m = M.treasure(i); m.position.copy(V([HUT.nest[0] + (i === 1 ? -20 : 24), HUT.nest[1] + 36, HUT.nest[2] + (i === 1 ? 14 : -10)])); m.rotation.set(-0.4, i, 0.3); return m; });
    let a = Math.atan2(-160, 560), t = 0, wait = 200, lies = 0, dazzled = 0, rest = 0, glare = 0, sling = 200, shown = 0, flap = 0;
    const off = new THREE.Vector3(), v = new THREE.Vector3(-0.4, 0, 0), fixed = [null, null, null]; let item = null, held = 0;
    const peg = i => V([HUT.pegs[i], HUT.shelf[1] + [24, 46, 34][i], -520]);
    const shelf = trigger({ at: V(HUT.drop), r: 50, label: 'shelf', onSet() { const m = item.mesh, i = held; item.place(peg(i), 0); fixed[i] = m; item = null; playGlass(0.6); banner(i ? 'Slingshot back!' : 'Torch back!', i ? 'It shoots at her for you' : 'She cannot resist what shines: caught in its beam, she stops and stares into it.'); } });
    const drop = i => { loot[i].visible = false; const m = M.treasure(i); m.scale.setScalar(1.2); m.position.copy(group.position); group.parent.add(m); item = cargo(m, V(HUT.spots[i])); held = i; lies = 0; playScreech('gull'); banner(tr`She has let go of the ${NAMES[i]}!`, 'Take it to the shelf over the crates before she comes back for it.'); sparkle(item.at, GOLD, 30); for (let k = 0; k < 24; k++) emit(PUFF, group.position.x, group.position.y, group.position.z, { vx: rnd(-90, 90), vy: rnd(-20, 90), vz: rnd(-90, 90), g: 40, drag: 1.5, life: 1.8, s0: 7, s1: 5, color: k % 2 ? BLACK : WHITE, a: 0.9 }); };
    const beam = M.beam(); beam.visible = false;
    const pull = new THREE.Vector3(-420, F + 380, -300), acorns = [];
    const unit = makeUnit({ group, name: 'Magpie', hp: HP, color: '#6fb4ff', xp: 400, boss: true, radius: 70, resist: amount => { const n = fight.take(amount); if (!n) sparkle(group.position, WHITE, 3); return n; },
        think(au, dt) {
            const sec = dt / TARGET_FPS, i = fight.index; t += sec; shown = Math.min(1, shown + sec * 0.5);
            const pace = PACE[i] * (dazzled > 0 ? 0.12 : 1); dazzled -= sec; rest -= sec;
            // Her round goes about the trunk, below its branch; what lies about for too long she fetches
            const fetch = item && !item.held && !item.placed && lies > 13; a += pace * dt / 390;
            _v.set(Math.cos(a) * 395 - 15, F + 390 - 95 * Math.cos(a - 0.78) + 30 * Math.sin(t * 0.9), Math.sin(a) * 375); if (fetch) _v.copy(item.at).y += 58;
            // She keeps out of the plane's way
            _w.subVectors(group.position, plane.position); const d = _w.length(), scare = !fetch && !state._playerDown && dazzled <= 0 ? Math.max(0, 1 - Math.max(0, d - 90) / 110) : 0; _w.y = Math.abs(_w.y) + 20; off.lerp(_w.normalize().multiplyScalar(scare * 120), Math.min(1, 0.05 * dt)); _v.add(off);
            _v.x = near(0, _v.x, HALL.x - 110); _v.z = near(0, _v.z, HALL.z - 110); _v.y = Math.max(F + 130, Math.min(F + 540, _v.y));
            _w.subVectors(_v, group.position); const gap = _w.length(), speed = dazzled > 0 ? 0.08 : Math.min(pace * (fetch ? 1.5 : 1.7), 0.05 + gap * 0.03); v.lerp(_w.normalize().multiplyScalar(speed), Math.min(1, 0.08 * dt)); group.position.addScaledVector(v, dt);
            if (fetch && gap < 26) { item.dispose(); item = null; loot[held].visible = true; unit.hp = Math.min(HP, unit.hp + 70); playScreech('gull'); banner(tr`She has the ${NAMES[held]} again!`, 'And she has got her breath back'); }
            const lamp = fixed[0]?.position, aimed = dazzled > 0 ? Math.atan2(lamp.x - group.position.x, lamp.z - group.position.z) : i === 2 ? headingToPlayer(group) : Math.atan2(v.x, v.z), before = group.rotation.y; turnTo(group, aimed, 0.05 * dt); const turn = group.rotation.y - before;
            group.rotation.z = near(group.rotation.z, dazzled > 0 ? Math.sin(t * 1.8) * 0.1 : -turn * 14, 0.03 * dt); group.rotation.x = near(group.rotation.x, dazzled > 0 ? 0.12 : -v.y * 0.6, 0.02 * dt);
            flap += sec * (dazzled > 0 ? 5 : 6 + 2.4 * i); const b = Math.sin(flap); for (const { w, hand } of wings) { w.rotation.z = 0.1 + 0.55 * b; hand.rotation.z = 0.35 * Math.sin(flap - 0.9); } tail.rotation.x = 0.12 * Math.sin(flap - 1.6); tail.rotation.y = turn * 8;
            if (dazzled > 0 && Math.random() < 0.25 * dt) { _from.set(rnd(-14, 14), 8, 24).applyQuaternion(head.getWorldQuaternion(_q)).add(group.position); emit(SPARK, _from.x, _from.y, _from.z, { vy: 16, life: 0.6, s0: 2.6, s1: 0.6, color: GOLD, glow: 1 }); } // stars in her eyes
            head.rotation.y = near(head.rotation.y, dazzled > 0 ? 0 : Math.max(-1, Math.min(1, Math.atan2(Math.sin(headingToPlayer(group) - group.rotation.y), Math.cos(headingToPlayer(group) - group.rotation.y)))), 0.06 * dt); head.rotation.z = dazzled > 0 ? 0.3 : 0; loot[held].rotation.z = Math.sin(t * 5) * 0.2;
            if (shown < 1 || dazzled > 0 || fetch || (wait -= dt) > 0) return;
            _from.set(0, 0, 60).applyQuaternion(head.getWorldQuaternion(_q)).add(group.position); if (!sees(_from, 520)) { wait = 20; return; }
            const at = aimPoint(_from, 0.85), n = 3 + 2 * i; for (let k = 0; k < n; k++) shoot(_from, at, { speed: 0.85, damage: 6, spread: 0.02, turn: (k - (n - 1) / 2) * 0.13 }); _playMissileLaunch(); wait = item ? 230 : between(170 - 20 * i);
        } });
    group.parent.add(beam, ...spare);
    /** The torch turns after her, slower than she flies; full in its beam she sees nothing. */
    const shine = dt => { const m = fixed[0]; if (!m) return; m.scale.setScalar(1.2); beam.visible = true; pull.lerp(group.position, Math.min(1, 0.02 * dt)); m.lookAt(pull); beam.position.copy(m.position); beam.quaternion.copy(m.quaternion); const far = group.position.distanceTo(m.position); beam.scale.set(far + 260, far + 260, far + 260);
        const on = pull.distanceTo(group.position) < 80 && rest <= 0; glare = on ? glare + dt / TARGET_FPS : 0; beam.material.opacity = dazzled > 0 ? 0.6 : 0.34; if (glare > 1.2) { dazzled = 3.2; rest = 10; glare = 0; playScreech('gull'); } };
    const pelt = dt => { const m = fixed[1]; if (m) { m.scale.setScalar(1.1); m.lookAt(_v.copy(group.position).setY(m.position.y)); if ((sling -= dt) <= 0) { sling = 230; const o = M.acorn(); o.position.copy(m.position).y += 40; group.parent.add(o); acorns.push({ o, from: o.position.clone(), k: 0 }); _playKeyClick(); } }
        for (const c of [...acorns]) { c.k = Math.min(1, c.k + dt / 44); c.o.position.lerpVectors(c.from, group.position, c.k).y += Math.sin(c.k * Math.PI) * 26; c.o.rotation.x += 0.3 * dt; if (c.k < 1) continue; acorns.splice(acorns.indexOf(c), 1); c.o.removeFromParent(); for (let k = 0; k < 10; k++) emit(SPARK, group.position.x, group.position.y, group.position.z, { vx: rnd(-70, 70), vy: rnd(-20, 80), vz: rnd(-70, 70), g: 120, life: 0.6, s0: 3, s1: 1, color: GOLD, glow: 1 }); const h = beginHits('missile'); h.damage(unit, 16); h.finish(); } };
    const errand = i => ({ floor: HP * (1 - (i + 1) / 3), open: () => !item,
        note: () => (item ? (item.held ? tr`Take the ${NAMES[i]} TO THE SHELF over the crates, and fly up to it.` : lies > 9 ? tr`QUICK, pick up the ${NAMES[i]}: she is coming back for it!` : tr`She has dropped the ${NAMES[i]}. Fly into it to pick it up.`) : tr`She is carrying your ${NAMES[i]} off to her nest. Shoot at her until she lets go.`),
        step(dt) { if (!item && unit.hp <= HP * (1 - (i + 1) / 3) + 0.01 && !fixed[i]) drop(i); if (!item) return; if (item.step(t)) { shelf.arm(); banner(tr`Got the ${NAMES[i]}`, 'Take it to the shelf over the crates.'); } lies = item.held ? 0 : lies + dt / TARGET_FPS; if (item.held) { if (!shelf.armed) shelf.arm(); shelf.step(dt); } else if (shelf.armed) shelf.rest(); },
        trigger: () => (item ? (item.held ? shelf : item) : null), done: () => !!fixed[i], aim: () => (item ? (item.held ? shelf.at : item.at) : _aim.copy(group.position)) });
    const next = (i, title, sub) => ({ title, sub, enter() { loot[i].visible = true; held = i; spare[i - 1].visible = false; sparkle(spare[i - 1].position, GOLD, 16); wait = 120; } });
    const fight = phases(() => unit.hp, [errand(0), { ...errand(1), ...next(1, 'She has the slingshot', 'The torch follows her. While she stares into its light, shoot her.') },
        { ...next(2, 'The alarm clock is hers yet', 'Torch and slingshot are on your side now'), floor: 0, note: () => (dazzled > 0 ? 'SHE STARES INTO THE LIGHT — FIRE!' : 'You have all your treasures back but the last. Shoot her down to get it.'), aim: () => _aim.copy(group.position) }]);
    return { unit, fight, body: unit, item: () => item, dazzled: () => dazzled > 0, fixed, tick(dt) { if (unit.hp <= 0) return; fight.step(dt); shine(dt); pelt(dt); },
        end() { hut.reopen(); shelf.dispose(); beam.visible = false;
            if (fixed[0]) { const l = fixed[0]; l.position.copy(V(HUT.nest)).add(_v.set(0, 14, 0)); l.rotation.set(-Math.PI / 2, 0, 0); beam.visible = true; beam.position.copy(l.position); beam.quaternion.copy(l.quaternion); beam.scale.setScalar(190); beam.material.opacity = 0.5; } // she may keep the torch: nobody has to be afraid of the dark
            for (const c of acorns) c.o.removeFromParent(); const m = M.treasure(2); m.position.copy(peg(2)); plane.parent.add(m); sparkle(m.position, GOLD, 40); playGlass(0.8); for (let i = 0; i < 46; i++) emit(PUFF, group.position.x, group.position.y, group.position.z, { vx: rnd(-130, 130), vy: rnd(-10, 130), vz: rnd(-130, 130), g: 36, drag: 1.5, life: 2.6, s0: 9, s1: 6, color: i % 2 ? BLACK : WHITE, a: 0.95 }); },
        maxHp: HP, angry: () => fight.index > 1 };
}
