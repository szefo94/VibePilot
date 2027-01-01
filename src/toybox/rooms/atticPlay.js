/**
 * What happens in the attic, apart from the order it happens in (attic.js): the room as a small machine with power, lamps,
 * a mirror ball and a skylight; the moths that smother a lamp; and the umbrella bat, whom only light can stop.
 *
 *   createAttic(scene)   → room
 *     room.step(s)       `s` seconds of the mission: thunder, lamps warming up, the ball turning, the sun coming in
 *     room.power()       the fuse is in: a string of lights glows and the lamps can be lit · room.cut()  he bites the string through
 *     room.lamps[i]      { at, cord, on, broken, light(), out(), smash() }; `smother` 0 … 1 is what the moths take of it
 *     room.bare()        the cloth falls off the ball and it turns · room.drop()  the ball comes down
 *     room.open()        the skylight: morning, for good · room.dawn 0 … 1
 *   spawnMoths(lamp, i)  three moths that come out of the dark for a lit lamp → units
 *   spawnBat(room)       the boss: { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js). He can be hurt only while stunned
 *        lure     he keeps behind the plane: pull a cord with him close and the lamp stuns him. It bursts when he comes to; a
 *                 lamp lit in vain he puts out again. The phase ends with his HP or with the last lamp
 *        ball     the lamps are gone: shoot the cloth off the mirror ball, its wandering spots stun him where they touch
 *        dawn     the ball is down, only his eyes are left: open the skylight, and the sun burns the silk off his ribs
 * Every height is measured from the floor.
 */
import { playBossRoar, playGlass, playScreech, playThunder } from '../../audio.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { reducedMotion } from '../../core/settings.js';
import { FIRE, GLOW, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { phases } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, sees, shoot, turnTo } from '../toys.js';
import { trigger } from '../triggers.js';
import { LIGHT, dress, spotAt, sunny } from './atticLight.js';
import { ATTIC, BEAMS, roofAt } from './atticMap.js';
import * as M from './atticModels.js';
import { createNav } from './atticNav.js';
import { atticThings } from './atticThings.js';

const F = groundLevel, TAU = Math.PI * 2, V = ([x, y, z]) => new THREE.Vector3(x, F + y, z);
const GLASS = [0.9, 0.95, 1], DUST = [0.75, 0.68, 0.55], WARM = [1, 0.8, 0.4], NIGHT = [0.5, 0.4, 0.8], STRING = [0xff6a4a, 0xffc83a, 0x5fd0ff, 0x7ae07a];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _hit = {};
const near = (a, b, rate) => a + Math.max(-rate, Math.min(rate, b - a)), rnd = (a, b) => a + Math.random() * (b - a);

/** Keep what flies under the roof, `r` clear of its boards: the engine's steps alone would let it slip in among them. */
function under(p, r) { p.x = Math.max(-690 + r, Math.min(690 - r, p.x)); p.z = Math.max(-440 + r, Math.min(440 - r, p.z)); p.y = Math.max(F + r, Math.min(F + roofAt(p.z) - r * 1.42 - 12, p.y)); return p; }

export function createAttic(scene) {
    const add = (m, at) => { m.position.copy(V(at)); scene.add(m); return m; };
    const lever = add(M.fuseLever(), [684, 264, -130]), ball = add(M.mirrorBall(), ATTIC.ball), cloth = add(M.ballCloth(), ATTIC.ball), leaf = M.skylight(), shaft = M.sunShaft([-0.22, -0.78, -0.58], 520);
    add(M.fuseBox(), ATTIC.fuseBox); add(shaft.mesh, [ATTIC.skylight[0], ATTIC.skylight[1], ATTIC.skylight[2]]); shaft.set(0);
    add(leaf.group, [ATTIC.skylight[0], roofAt(ATTIC.skylight[2]), ATTIC.skylight[2]]);
    // The string of coloured lights along the beams: one mesh of small bulbs
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(4.5, 10, 8), new THREE.MeshBasicMaterial(), BEAMS.length * 9), m4 = new THREE.Matrix4(), tint = new THREE.Color();
    BEAMS.forEach((x, j) => { for (let i = 0; i < 9; i++) bulbs.setMatrixAt(j * 9 + i, m4.makeTranslation(x + 13, F + 424 - Math.abs(Math.sin(i * Math.PI / 2)) * 12, -200 + i * 50)); });
    const string = k => { for (let i = 0; i < bulbs.count; i++) bulbs.setColorAt(i, tint.set(STRING[i % 4]).multiplyScalar(0.06 + 1.1 * k)); bulbs.instanceColor.needsUpdate = true; };
    bulbs.frustumCulled = false; string(0); scene.add(bulbs);
    const lamps = ATTIC.lamps.map(({ kind, at, cord }, i) => {
        const look = { bulb: M.lampBulb, stand: M.lampShade, paper: M.lampPaper }[kind](), glow = M.glowing(13), pull = M.cord(40);
        add(look, at); add(glow.mesh, at); add(pull, [cord[0], cord[1] + 46, cord[2]]);
        const lamp = {
            at: V(at), cord: V(cord), on: false, broken: false, smother: 0, k: 0, tug: 0,
            light() { lamp.on = true; lamp.tug = 1; }, out() { lamp.on = false; },
            smash() { if (lamp.broken) return; lamp.broken = true; lamp.on = false; glow.mesh.visible = false; sparkle(lamp.at, GLASS, 34); playGlass(); for (let j = 0; j < 12; j++) emit(SPARK, lamp.at.x, lamp.at.y, lamp.at.z, { vx: rnd(-60, 60), vy: rnd(-20, 70), vz: rnd(-60, 60), g: 160, life: 0.9, s0: 2.4, s1: 1, color: WARM, glow: 1 }); },
            step(s) {
                lamp.k = near(lamp.k, lamp.on ? 1 - 0.82 * lamp.smother : 0, s * 3.2); lamp.tug = near(lamp.tug, 0, s * 2.4);
                LIGHT.lamp(i, lamp.k); glow.set(lamp.k); pull.position.y = lamp.cord.y + 46 - 16 * Math.sin(lamp.tug * Math.PI); pull.rotation.z = lamp.tug * 0.3 * Math.sin(t * 9);
            },
        };
        return lamp;
    });
    const things = atticThings(scene);
    let t = 0, bolt = 1.2, flash = 0, glowK = 0, spin = 0, spots = 0, fall = 0, shed = 0, swing = 0;
    const room = {
        lamps, skylight: leaf.group, powered: false, uncovered: false, dropped: false, opened: false, dawn: 0, get spinning() { return room.uncovered && !room.dropped; },
        power() { room.powered = true; sparkle(V(ATTIC.fuseRing), WARM, 20); },
        cut() { room.powered = false; }, bare() { room.uncovered = true; }, open() { room.opened = true; },
        drop() { room.uncovered = room.dropped = true; },
        step(s) {
            t += s; things.step(s, room);
            // Lightning: one soft flash every few seconds, weaker where motion is to be reduced. It ends with the night
            if ((bolt -= s) <= 0 && !room.opened) { bolt = rnd(4.5, 7.5); flash = 1; playThunder(room.powered ? 0.35 : 0.6); }
            flash = Math.max(0, flash - s * 0.85);
            room.dawn = near(room.dawn, room.opened ? 1 : 0, s * 0.4); const e = room.dawn * room.dawn * (3 - 2 * room.dawn);
            LIGHT.flash = flash * flash * (reducedMotion() ? 0.35 : 0.9) * (1 - e); LIGHT.dawn = e; sunny(e); shaft.set(e);
            // The window: the handle turns, the leaf comes loose with a jolt and swings out over the roof, and the light comes in behind it
            if (room.opened) { if (!swing) playScreech('gull'); swing += s; if (swing > 0.35 && swing - s <= 0.35) { playGlass(0.25); for (let i = 0; i < 26; i++) emit(PUFF, ATTIC.skylight[0] + rnd(-90, 90), F + ATTIC.skylight[1] - 14 + rnd(-60, 60), ATTIC.skylight[2] - 14 + rnd(-60, 60), { vx: rnd(-20, 20), vy: -rnd(20, 90), vz: -rnd(20, 90), drag: 1.2, life: 1.8, s0: 5, s1: 22, color: DUST, a: 0.4 }); } }
            const u = Math.max(0, swing - 0.35) / 1.5; leaf.set({ handle: Math.min(1, swing / 0.3), open: u <= 0 ? 0 : 1 - Math.exp(-3.2 * u) * Math.cos(5.2 * u), flash: flash * flash * (reducedMotion() ? 0.4 : 1), dawn: e, t });
            const g = near(glowK, room.powered ? 1 : 0, s * 1.6); if (g !== glowK) string(g); glowK = g; LIGHT.glow = g;
            lever.rotation.z = near(lever.rotation.z, room.fused ? 0.9 : 0, s * 5);
            for (const l of lamps) l.step(s);
            // The ball: its cloth slips off, it turns and throws spots; dropped, it is gone in splinters
            if (room.uncovered && cloth.visible) { shed += s; cloth.position.y -= shed * 340 * s; cloth.rotation.z += s * 0.7; if (cloth.position.y < F + 20) { cloth.visible = false; for (let i = 0; i < 10; i++) emit(PUFF, ATTIC.ball[0], F + 6, ATTIC.ball[2], { vx: rnd(-50, 50), vy: rnd(4, 18), vz: rnd(-50, 50), drag: 2, life: 1.6, s0: 8, s1: 24, color: DUST, a: 0.35 }); } }
            spots = near(spots, room.spinning ? 1 : 0, s * 1.4); spin += s * 0.55 * spots; ball.rotation.y = -spin; LIGHT.spots(spots, spin);
            if (room.dropped && ball.visible) { fall += s; ball.position.y -= fall * 620 * s; if (ball.position.y < F + 44) { ball.visible = false; playGlass(); sparkle(ball.position, GLASS, 60); for (let i = 0; i < 40; i++) emit(SPARK, ball.position.x, F + 30, ball.position.z, { vx: rnd(-150, 150), vy: rnd(20, 170), vz: rnd(-150, 150), g: 220, life: rnd(0.8, 1.5), s0: 3.4, s1: 1.5, color: i % 3 ? GLASS : [1, 0.6, 0.9], glow: 1 }); } }
            if (e > 0.2 && Math.random() < s * 14) { const k = Math.random() * 380; emit(GLOW, ATTIC.skylight[0] - k * 0.22 + rnd(-80, 80), F + ATTIC.skylight[1] - k * 0.78, ATTIC.skylight[2] - k * 0.58 + rnd(-60, 60), { vx: rnd(-4, 4), vy: rnd(-3, 5), life: 3, s0: 1.2, s1: 1.2, color: WARM, a: 0.6, glow: 1 }); } // dust in the sun
        },
        /** The plane's torch: strong in the dark, nothing by day. */
        torch() { _v.set(0, 0, 1).applyQuaternion(plane.quaternion); LIGHT.torch(plane.position, _v, state._playerDown ? 0 : 1 - 0.8 * room.dawn); },
    };
    return room;
}

// --- Moths -----------------------------------------------------------------------------------------------------------------
export function spawnMoths(lamp, n) {
    const units = [0, 1, 2].map(i => {
        const group = new THREE.Group(), left = M.mothWing(n + i), right = M.mothWing(n + i), a0 = i / 3 * TAU + n; left.scale.x = -1; group.add(M.mothBody(), left, right); group.rotation.order = 'YXZ'; group.scale.setScalar(1.15);
        const S = solidWorld()?.solids, mid = lamp.at.z - Math.sign(lamp.at.z) * Math.min(50, Math.abs(lamp.at.z)), home = new THREE.Vector3(Math.max(-600, Math.min(600, lamp.at.x + Math.cos(a0) * 330)), F + 250 + 30 * i, Math.sin(a0) * 180);
        group.position.copy(home); shapeOf(group); let t = i * 40, wait = 160 + i * 50, come = 0, lure = 0;
        return makeUnit({ group, name: 'Moth', hp: 30, color: '#ffc27a', labelY: 26, radius: 22, think(au, dt) {
            const sec = dt / TARGET_FPS; t += dt; come = Math.min(1, come + sec * 0.4);
            const flap = Math.sin(t * 0.55) * 0.95; left.rotation.z = -flap; right.rotation.z = flap;
            const a = a0 + t * 0.013 * (i % 2 ? 1 : -1), r = 74 + 26 * Math.sin(t * 0.037 + i * 2);
            _v.set(lamp.at.x + Math.cos(a) * r, lamp.at.y + 40 * Math.sin(t * 0.029 + i * 1.7), mid + Math.sin(a) * r);
            const drawn = !state._playerDown && _v.distanceToSquared(plane.position) < 280 ** 2; lure = near(lure, drawn ? 0.6 : 0, sec * 0.5); _v.lerp(plane.position, lure).sub(group.position); // the plane carries a light too
            const d = _v.length(); group.position.addScaledVector(_v, Math.min(1, (1.25 + 0.3 * come) * dt / Math.max(1, d)));
            if (S?.hit(group.position.x, group.position.y, group.position.z, 12, 0, _hit)) group.position.addScaledVector(_w.set(_hit.nx, _hit.ny, _hit.nz), _hit.depth);
            under(group.position, 18);
            turnTo(group, Math.atan2(_v.x, _v.z), 0.09 * dt); group.rotation.x = 0.25 * Math.sin(t * 0.06);
            if (Math.random() < sec * 3) emit(PUFF, group.position.x, group.position.y - 4, group.position.z, { vy: -7, life: 1.3, s0: 2, s1: 5, color: DUST, a: 0.3 });
            if ((wait -= dt) > 0) return;
            _from.copy(group.position); if (!sees(_from, 380)) { wait = 20; return; }
            shoot(_from, aimPoint(_from, 0.8), { speed: 0.8, damage: 6, spread: 0.07 }); wait = 230 + Math.random() * 90;
        } });
    });
    for (const u of units) dress(u.group);
    /** How much of the lamp they cover: each that has got to it takes a third. */
    units.cover = () => units.filter(u => u.hp > 0 && u.group.position.distanceToSquared(lamp.at) < 150 ** 2).length / 3;
    return units;
}

// --- The bat ---------------------------------------------------------------------------------------------------------------
const HP = 600, LURED = 420, SPOTTED = 230, STUN_LAMP = 9, STUN_SPOT = 5, REACH = 340, BURN_S = 3.4;
export function spawnBat(room) {
    const group = new THREE.Group(), wings = [1, -1].map(s => { const w = new THREE.Group(), ribs = M.batRibs(), silk = M.batSilk(); w.add(ribs, silk); w.scale.x = s; w.position.set(0, 4, 0); w.rotation.order = 'YXZ'; group.add(w); return { w, silk, s }; });
    group.add(M.batBody(), M.batEyes()); group.rotation.order = 'YXZ'; group.position.copy(V(ATTIC.stand)).setY(F + 150); shapeOf(group); dress(group);
    let t = 0, stun = 0, immune = 0, wait = 200, shy = 0, shyIn = 9, rise = 0, burn = 0, latest = null, lampS = 0, orbit = 0, glanceAt = 0, pale = 0;
    const vel = new THREE.Vector3(), to = new THREE.Vector3(), S = solidWorld()?.solids;
    const cords = room.lamps.map((lamp, i) => trigger({ at: lamp.cord, r: 38, by: 'fly', label: 'lamp', onSet() { lamp.light(); latest = lamp; lampS = BURN_S; for (const c of cords) c.rest(); } })), left = () => room.lamps.filter(l => !l.broken).length;
    const knot = trigger({ at: V(ATTIC.knot), r: 48, by: 'shot', label: 'cloth', onSet() { room.bare(); } }), latch = trigger({ at: V(ATTIC.latch), r: 46, by: 'both', label: 'skylight', onSet() { room.open(); } });
    const dazzle = (sec, at) => { stun = sec; vel.set(0, 0, 0); playScreech('gull'); sparkle(at, WARM, 26); }, open = () => stun > 0 || (fight.index === 2 && room.dawn > 0.5);
    const closest = list => list.reduce((a, b) => (a && a.at.distanceToSquared(plane.position) <= b.at.distanceToSquared(plane.position) ? a : b), null);
    // His ways through the room: over the furniture, under the beams, and nowhere he does not fit
    const nav = S && createNav(S, { min: [-630, F + 150, -310], max: [630, F + 375, 330], step: 45, room: 52 }), goal = new THREE.Vector3(), leg = new THREE.Vector3(), lastAt = new THREE.Vector3(); let plan = 0, stuck = 0, detour = 0, fleeing = false;
    const fly = (dt, top, turn = 0.05) => { // towards `to` by a way that is free, and never into the plane
        const sec = dt / TARGET_FPS, off = group.position.distanceTo(plane.position), close = off < (room.dawn > 0.5 ? 165 : 215) && !state._playerDown; if (close) top = room.dawn > 0.5 ? 0.75 : 1.9;
        if (close !== fleeing) { fleeing = close; plan = 0; }
        if ((plan -= sec) <= 0 && nav) { plan = 0.27; if (close) nav.away(group.position, plane.position, goal); else if (detour <= 0) nav.settle(to, goal); nav.next(group.position, goal, leg); }
        // Should he hang all the same, he gives up on that goal for a moment and makes for the open middle
        detour -= sec; if (lastAt.distanceTo(group.position) > 14) { lastAt.copy(group.position); stuck = 0; }
        else if (goal.distanceTo(group.position) > 70 && (stuck += sec) > 1) { stuck = 0; detour = 2; goal.set(0, F + 285, 60); plan = 0; }
        _v.subVectors(leg, group.position); const d = _v.length(), far = goal.distanceTo(group.position); _v.multiplyScalar(Math.min(top, far * 0.03) / Math.max(1, d)); vel.lerp(_v, Math.min(1, (top > 1.5 ? 0.14 : 0.07) * dt)); group.position.addScaledVector(vel, dt);
        for (let i = 0; i < 2 && S?.hit(group.position.x, group.position.y, group.position.z, 40, 0, _hit); i++) group.position.addScaledVector(_w.set(_hit.nx, _hit.ny, _hit.nz), _hit.depth + 0.2);
        under(group.position, 50);
        turnTo(group, vel.lengthSq() > 0.05 && far > 120 ? Math.atan2(vel.x, vel.z) : headingToPlayer(group), turn * dt); group.rotation.z = near(group.rotation.z, Math.max(-0.5, Math.min(0.5, -vel.x * Math.cos(group.rotation.y) + vel.z * Math.sin(group.rotation.y))), 0.03 * dt);
    };
    const unit = makeUnit({ group, name: 'Count Brolly', hp: HP, color: '#a45cff', xp: 400, boss: true, radius: 70,
        resist: amount => { const n = fight.take(amount); if (!n && t - glanceAt > 0.16) { glanceAt = t; sparkle(group.position, NIGHT, 6); } return n; },
        think(au, dt) {
            const sec = dt / TARGET_FPS, i = fight.index; t += sec; rise = Math.min(1, rise + sec * 0.7); immune -= sec;
            const p = plane.position, was = stun; stun = Math.max(0, stun - sec);
            const spread = stun > 0 ? 0.12 + 0.1 * Math.sin(t * 34) : 0.15 + 0.6 * Math.sin(t * (7 + 3 * vel.length())); for (const { w, s } of wings) { w.rotation.z = s * spread; w.scale.set(s * (0.25 + 0.75 * rise), 1, 1); }
            pale = near(pale, stun > 0 || room.dawn > 0.5 ? 1 : 0, sec * 2.5); for (const { silk: { night } } of wings) { night.t.value = t; night.pale.value = pale; } // light drives the night out of his wings
            if (stun > 0) { // held by the light: he hangs there, shaking
                group.position.y += Math.sin(t * 40) * 0.25 * dt; group.rotation.x = Math.sin(t * 31) * 0.09; if (Math.random() < sec * 9) sparkle(_v.copy(group.position).setY(group.position.y + 40), WARM, 2);
                return;
            }
            group.rotation.x = near(group.rotation.x, 0, 0.03 * dt);
            if (was > 0) { if (i === 0 && latest) latest.smash(); latest = null; immune = 1; wait = 70; playBossRoar(); }
            if (i === 0) { // behind the plane, now and then off to the far end to think about it
                if ((shyIn -= sec) <= 0) { shy = 2.6; shyIn = rnd(10, 13); } shy = Math.max(0, shy - sec);
                if (shy > 0 || state._playerDown) to.set(p.x > 0 ? -430 : 430, F + 380, 40 * Math.sin(t)); else to.set(0, 0.12, -1).applyQuaternion(plane.quaternion).multiplyScalar(235).add(p);
                to.y = Math.max(F + 170, Math.min(F + 400, to.y)); fly(dt, 0.95);
            } else if (i === 1) { orbit += dt * 0.0026; to.set(Math.cos(orbit) * 330, F + 300 + 70 * Math.sin(orbit * 2.3), 20 + Math.sin(orbit) * 190); fly(dt, 0.65); if (room.spinning && immune <= 0 && spotAt(group.position)) dazzle(STUN_SPOT, group.position); }
            else if (room.dawn < 0.5) { orbit += dt * 0.005; to.set(Math.cos(orbit) * 260, F + 250, Math.sin(orbit) * 170); fly(dt, 0.8); }
            else { // no shadow left to hide in: the silk burns away
                if (burn < 1) { burn = Math.min(1, burn + sec * 0.6); for (const { silk } of wings) { silk.scale.setScalar(1 - 0.25 * burn); silk.material.color.setScalar(1 - 0.85 * burn); silk.visible = burn < 1; } for (let k = 0; k < 2; k++) emit(FIRE, group.position.x + rnd(-90, 90), group.position.y + rnd(0, 26), group.position.z + rnd(-70, 70), { vy: rnd(10, 40), life: 0.7, s0: 7, s1: 2, color: WARM, glow: 1 }); }
                orbit += dt * 0.0026; to.set(Math.cos(orbit) * 330, F + 280 + 90 * Math.sin(orbit * 3.1), Math.sin(orbit * 1.4) * 190); fly(dt, 0.5);
            }
            if ((wait -= dt) > 0 || rise < 1) return;
            _from.set(0, 0, 62).applyQuaternion(group.quaternion).add(group.position); if (!sees(_from, 520)) { wait = 15; return; }
            const at = aimPoint(_from, 0.85, 0.6), n = i === 1 ? 5 : 3; for (let k = 0; k < n; k++) shoot(_from, at, { speed: 0.85, damage: 7, spread: 0.02, turn: (k - (n - 1) / 2) * 0.13 }); // a shriek
            sparkle(_from, NIGHT, 8); wait = between(i === 2 ? 95 : 165);
        } });
    const goCord = () => closest(cords.filter(c => c.armed));
    const fight = phases(() => unit.hp, [
        { floor: LURED, open: () => stun > 0, done: () => unit.hp <= LURED || (!left() && stun <= 0), enter() { playScreech('gull'); for (const l of room.lamps) l.out(); room.cut(); },
            note: () => (stun > 0 ? 'The light holds him — FIRE!' : lampS > 0 ? 'He is too far from the lamp for its light to reach him. Lure him closer.' : tr`Lure the Count to a lamp, then fly through its cord to switch it on (${left()} left).`),
            trigger: () => (stun > 0 ? null : goCord()), aim: () => (stun > 0 ? _w.copy(group.position) : goCord()?.at ?? _w.copy(group.position)),
            step(dt) {
                for (const c of cords) c.step(dt);
                if (lampS > 0 && stun <= 0) { lampS -= dt / TARGET_FPS; if (latest && rise >= 1 && latest.at.distanceToSquared(group.position) < REACH * REACH) { lampS = 0; dazzle(STUN_LAMP, latest.at); } else if (lampS <= 0) { latest?.out(); latest = null; } }
                if (stun <= 0 && lampS <= 0) cords.forEach((c, i) => { if (!c.armed && !room.lamps[i].broken) c.arm(); });
            } },
        { title: 'He smashed the lamps', sub: 'One light is left: the mirror ball under the cloth. Shoot at the red knot to pull the cloth off.', floor: SPOTTED, open: () => stun > 0, enter() { stun = 0; latest = null; for (const c of cords) c.rest(); for (const l of room.lamps) l.smash(); knot.arm(); playBossRoar(); },
            note: () => (stun > 0 ? 'A spot has caught him — FIRE!' : room.uncovered ? 'Spots of light wander about the attic. Wait until one of them touches the Count, then shoot.' : 'Shoot at the red knot in the middle under the cloth to uncover the mirror ball.'), trigger: () => (knot.armed ? knot : null), aim: () => (knot.armed ? knot.at : _w.copy(group.position)), step: dt => knot.step(dt) },
        { title: 'Lights out', sub: 'The storm is over, and it is light outside. Open the skylight to let the light in.', floor: 0, open, enter() { stun = 0; wait = 60; knot.rest(); room.drop(); latch.arm(); playBossRoar(); },
            note: () => (room.opened ? 'Nowhere left to hide — FIRE!' : 'Open the skylight to let the light in: shoot at its latch or fly into it.'), trigger: () => (latch.armed ? latch : null), aim: () => (latch.armed ? latch.at : _w.copy(group.position)), step: dt => latch.step(dt) },
    ]);
    return { unit, fight, tick(dt) { if (unit.hp > 0) fight.step(dt); }, end() { for (const c of [...cords, knot, latch]) c.dispose(); }, maxHp: HP, hp: () => Math.max(0, unit.hp), angry: () => fight.index > 0, get stunned() { return stun > 0; } };
}
