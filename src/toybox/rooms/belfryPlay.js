/**
 * What happens in the church tower, apart from the order it happens in (belfry.js): the clock and its pendulums (tied to the wall until a gear lets them go), the bell, the pigeons, the
 * jackdaws, and who lives over the dial.
 *
 *   createTower(scene, dusty)  → tower: all of it is there from the first second, the clock stopped at twenty to twelve
 *     tower.step(s, dt)        `s` seconds of the mission
 *     tower.gears[i]           the three meshes; fit(i): it is on its arbor, turns, and lets pendulum i go · pull(i): it is off again, all stops
 *     tower.minute, turn(m)    what the clock shows, in minutes after noon; the hands run on to m · strike(n): it strikes n times
 *     tower.ring()             the bell swings: every flock moves on
 *     tower.open()             the shutters · flocks: [{ at: 0 | 1 | 2, flying, middle }]; scare(flock): on to its next stop
 *     tower.clear(i, k)        how clear window i is, 0 … 1
 *     tower.bird               her model and where she is: seat(k) in the house 0 … 1 on the end of her arm, doors(k); sleep(on)
 *     tower.hits(p, r)         does p touch a pendulum's bob, or her in her sleep?  hazards()  the same for the scripted pilot
 *   spawnJackdaw(tower, i)     in through the shutters; it throws the buttons it has stolen
 *   spawnCuckoo(tower)         the boss (phases.js):
 *        hours   she is behind her doors until the hands are on the hour or the half: shoot the minute hand on
 *        steal   she pulls a gear out: the clock stands still until it is back
 *        free    twelve strikes at once, and her spring breaks: out in the open she only stops for a bell. Then she must call
 * Every height is measured from the floor.
 */
import { playBossRoar, playGlass, playNote, playRebirth, playScreech, _playKeyClick } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { GLOW, RING, SPARK, emit, sparkle } from '../../effects/particles.js';
import { airUnits } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { phases } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, ownShot, pitchTo, sees, shoot, turnTo } from '../toys.js';
import { cargo, trigger } from '../triggers.js';
import { LOFT, WINDOWS } from './belfryMap.js';
import * as M from './belfryModels.js';
import { TAU, V, burst, clamp01, ease, near, pick } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.84, 0.4], STEEL = [0.8, 0.85, 1], FEATHER = [0.85, 0.87, 0.92], DUST = [0.72, 0.68, 0.6], WOOD = [0.62, 0.42, 0.25];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
const [DX, DY, DZ] = LOFT.clock.at, [, HOME_Y, WALL_Z] = LOFT.clock.door, [, OUT_Y, OUT_Z] = LOFT.clock.out, IN_Z = 596, NAP_Z = 506, PER_FLOCK = 6;
/** The call everybody knows: a falling third. */
export const call = (vol = 0.9) => { playNote(76, vol); setTimeout(() => playNote(72, vol), 260); };

export function createTower(scene, dusty = false) {
    const look = scene.getObjectByName('toybox:belfry')?.userData ?? {}; let t = 0, power = 0, on = 0, strikes = 0, beat = 0, open = 0, opening = false, swing = 0, swung = 0;
    const add = (mesh, at) => { mesh.position.copy(V(at)); scene.add(mesh); return mesh; };
    const gears = LOFT.gears.map((at, i) => { const g = M.gear(i); g.userData.noHit = true; return add(g, at); }), fitted = [false, false, false], hands = M.hands(); add(hands.minute, [DX, DY, DZ - 13]); add(hands.hour, [DX, DY, DZ - 8]);
    const pendulums = LOFT.pendulums.map((o, i) => { const side = i % 2 ? -1 : 1, x = Math.sin(LOFT.swing) * o.len, y = o.y - Math.cos(LOFT.swing) * o.len, rope = add(M.lash(470 - x), [side * (x + LOFT.bob), y, o.z]); rope.rotation.y = side < 0 ? Math.PI : 0; rope.userData.noHit = true; return { ...o, side, mesh: add(M.pendulum(o.len), [0, o.y, o.z]), rope, phase: 0, on: false, bob: new THREE.Vector3(side * x, F + y, o.z) }; });
    const bell = M.bell(), axle = [0, 706, -400]; add(bell.swing, axle); add(bell.clapper, axle);
    const S = LOFT.shutters, leaves = [-1, 1].map(s => add(M.shutter(s), [S.at[0] - 14, S.at[1], S.at[2] + s * S.w / 2])), latch = add(M.latch(), [S.at[0] - 24, S.at[1], S.at[2]]);
    const leafs = [-1, 1].map(s => { const m = add(M.doorLeaf(s), [s * 60, HOME_Y, WALL_Z - 8]); m.rotation.y = 0; return m; });
    const bird = M.cuckoo(), arm = M.arm(); arm.userData.noHit = true; scene.add(bird.group, arm); let ajar = 1, drop = -1;

    // --- The pigeons: three flocks, one mesh for all bodies and two for the wings ---
    const parts = M.pigeonParts(), many = LOFT.roosts.length * PER_FLOCK, look3 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), mesh = [parts.body, ...parts.wings].map(g => { const m = new THREE.InstancedMesh(g, look3, many); m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; });
    const flocks = LOFT.roosts.map((stops, k) => ({ k, at: 0, flying: 0, to: 0, middle: new THREE.Vector3(), birds: Array.from({ length: PER_FLOCK }, (_, i) => ({ i, ry: pick(k * 9 + i) * TAU, late: pick(k * 31 + i) * 0.5, from: new THREE.Vector3(), to: new THREE.Vector3(), at: new THREE.Vector3() })), stops }));
    const spot = (f, stop, i, out) => { if (stop === 2) return out.copy(V([S.at[0] + 24, S.at[1] - 80 + 160 * pick(i * 3 + f.k), S.at[2] - 70 + 140 * pick(i * 5 + f.k)])); const [a, b] = f.stops[stop], u = i / (PER_FLOCK - 1); return out.set(a[0] + (b[0] - a[0]) * u, F + 11 + a[1], a[2] + (b[2] - a[2]) * u); };
    const rest = f => { f.middle.set(0, 0, 0); for (const b of f.birds) { spot(f, f.at, b.i, b.at); f.middle.addScaledVector(b.at, 1 / PER_FLOCK); } }; flocks.forEach(rest);
    const scare = f => { if (f.flying || f.at === 2) return false; f.to = f.at === 1 ? (opening ? 2 : 0) : 1; f.flying = 0.001; for (const b of f.birds) { b.from.copy(b.at); spot(f, f.to, b.i, b.to); } burst(f.middle, 10, { color: FEATHER, v: 60, up: 30, g: 40, s0: 3, s1: 3, life: 1.8 }); playScreech('gull'); return true; };
    const stepFlocks = s => {
        let n = 0; for (const f of flocks) {
            if (f.flying && (f.flying += s) > 2.9) { f.flying = 0; f.at = f.to; rest(f); }
            for (const b of f.birds) {
                const k = f.flying ? clamp01((f.flying - b.late) / 2.3) : 0, u = ease(k), up = k > 0 && k < 1, flap = up ? Math.sin(t * 26 + b.i) : 0;
                if (f.flying) { b.at.lerpVectors(b.from, b.to, u); b.at.y += Math.sin(u * Math.PI) * (f.to === 2 ? 50 : 90 + b.i * 9); b.at.x += Math.sin(u * Math.PI) * Math.sin(b.i * 2) * 30; }
                const ry = f.flying ? Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z) : b.ry + 0.4 * Math.sin(t * 0.7 + b.i * 2), nod = up ? -0.2 : 0.14 * Math.max(0, Math.sin(t * 3 + b.i * 1.7)), size = f.at === 2 || (f.to === 2 && k >= 1 && f.flying) ? 0 : 1.15;
                _m.compose(b.at, _q.setFromEuler(_e.set(nod, ry, 0, 'YXZ')), _s.setScalar(size)); mesh[0].setMatrixAt(n, _m);
                for (const j of [0, 1]) { const side = j ? 1 : -1, out = up ? 1 : 0.28; _v.set(side * (up ? 5 : 7), 3, 0).applyQuaternion(_q).multiplyScalar(size).add(b.at); const q2 = _q.clone().multiply(new THREE.Quaternion().setFromEuler(_e.set(0, up ? 0 : side * 1.35, side * (up ? flap * 0.9 : -0.35), 'YXZ'))); _m.compose(_v, q2, _s.set(size * (0.35 + 0.65 * out), size, size)); mesh[1 + j].setMatrixAt(n, _m); }
                n++;
            }
        }
        for (const m of mesh) m.instanceMatrix.needsUpdate = true;
    };

    const tower = {
        gears, fitted, pendulums, flocks, scare, bird, arm, minute: 700, goal: 700, get rang() { return swung; }, get opening() { return opening; }, get striking() { return strikes > 0; }, awake: false, out: 0,
        fit(i) { fitted[i] = true; pendulums[i].on = true; playRebirth(); burst(gears[i].position, 14, { kind: SPARK, color: GOLD, v: 90, glow: 1, s0: 4, s1: 1 }); },
        pull(i) { fitted[i] = false; for (const o of pendulums) o.on = false; }, go() { gears.forEach((g, i) => { fitted[i] = true; g.position.copy(V(LOFT.arbors[i])); }); for (const o of pendulums) o.on = true; },
        turn(m) { tower.goal = Math.max(tower.goal, m); }, strike(n) { strikes = n; beat = 0; },
        ring() { swing = 1; swung++; playNote(50, 1.5); playNote(57, 0.9); playNote(38, 1.2); for (let i = 0; i < 3; i++) emit(RING, 0, F + 590, -400, { life: 0.9 + i * 0.3, s0: 40, s1: 260 + i * 110, color: GOLD, glow: 1, a: 0.6 }, i * 0.18); for (const f of flocks) scare(f); },
        open() { opening = true; _playKeyClick(); playScreech('gull'); drop = 0; }, clear(i, k) { look.clean?.(i, k); },
        tip: out => { const a = tower.minute / 60 * TAU; return out.set(DX - Math.sin(a) * 122, F + DY + Math.cos(a) * 122, DZ - 34); },
        /** 0: in her house, 1: out on the end of her arm */
        seat(k) { tower.out = k; const g = bird.group; g.position.set(0, F + HOME_Y - 24 + (OUT_Y - HOME_Y + 24) * k, IN_Z + (OUT_Z - IN_Z) * k); g.rotation.set(0, Math.PI, 0); g.visible = g.position.z < 572; tower.reach(); },
        reach(shown = true) { const g = bird.group, l = WALL_Z - 4 - g.position.z - 34; arm.visible = shown && l > 6; if (!arm.visible) return; arm.position.set(0, F + HOME_Y - 24, WALL_Z - 4); arm.lookAt(g.position.x, g.position.y, g.position.z + 30); arm.scale.z = Math.max(0.02, l / M.ARM); },
        doors(k) { ajar = k; },
        sleep(yes) { bird.lids.visible = bird.cap.visible = yes; tower.awake = !yes; if (yes) { bird.group.position.set(0, F + HOME_Y - 24, NAP_Z); bird.group.rotation.set(0, Math.PI, 0); bird.group.visible = true; bird.head.rotation.set(0.42, 0, 0.16); bird.wings.forEach((m, i) => { m.rotation.z = i ? -1.25 : 1.25; }); bird.jaw.rotation.x = 0; tower.reach(); ajar = 1; } },
        hits(p, r) {
            for (const o of pendulums) if (o.on) { if (Math.abs(p.z - o.bob.z) < 13 + r && Math.hypot(p.x - o.bob.x, p.y - o.bob.y) < LOFT.bob - 3 + r) return true; }
            return !tower.awake && bird.group.position.distanceTo(p) < 34 + r;
        },
        hazards: () => [...pendulums.filter(o => o.on).flatMap(o => { const wide = Math.sin(LOFT.swing) * o.len; return [-1, -0.5, 0, 0.5, 1].map(k => ({ x: k * wide, z: o.z, r: 52, top: o.y - o.len + 54 + wide * wide * k * k / 2 / o.len, foot: o.y - o.len - 54 })); }), ...(tower.awake ? [] : [{ x: 0, z: NAP_Z, r: 46, top: HOME_Y + 60, foot: HOME_Y - 70 }])],
        step(s, dt = 1) {
            t += s; power = near(power, fitted.every(Boolean) ? 1 : fitted.some(Boolean) ? 0.45 : 0, s * 0.8); on += s * power;
            gears.forEach((g, i) => { if (fitted[i]) g.rotation.set(0, 0, (i === 1 ? -1 : 1) * on * 0.9 + (i === 1 ? TAU / 44 : 0)); });
            const was = tower.minute; tower.minute = Math.min(tower.goal, tower.minute + s * Math.max(10, (tower.goal - tower.minute) * 1.6)); hands.minute.rotation.z = tower.minute / 60 * TAU; hands.hour.rotation.z = tower.minute / 720 * TAU; if (Math.floor(was / 2.5) !== Math.floor(tower.minute / 2.5)) _playKeyClick();
            if (strikes > 0 && (beat -= s) <= 0) { strikes--; beat = 0.42; playNote(57, 0.9); emit(RING, 0, F + DY, DZ - 20, { life: 0.7, s0: 60, s1: 330, color: GOLD, glow: 1, a: 0.35 }); }
            for (const o of pendulums) { if (o.on) { o.phase += s * TAU / LOFT.period; o.rope.visible = false; } const a = LOFT.swing * o.side * Math.cos(o.phase); o.mesh.rotation.z = a; o.bob.set(Math.sin(a) * o.len, F + o.y - Math.cos(a) * o.len, o.z); }
            swing = near(swing, 0, s * 0.16); const b = 0.55 * ease(swing) * Math.sin(t * 3.4); bell.swing.rotation.x = b; bell.clapper.rotation.x = b * 1.35 + 0.02 * Math.sin(t); if (swing > 0.3 && Math.abs(b) > 0.5 * ease(swing) && Math.random() < s * 1.6) playNote(50, 0.5 * swing);
            if (opening && open < 1) { open = Math.min(1, open + s / 1.5); look.noon?.(ease(open)); } leaves.forEach((m, i) => { m.rotation.y = (i ? 1 : -1) * (1.85 * ease(open) + (open >= 1 ? 0.03 * Math.sin(t * 1.3 + i) : 0)); });
            if (drop >= 0 && latch.position.y > F + 6) { drop += 420 * s; latch.position.y = Math.max(F + 6, latch.position.y - drop * s); latch.position.x -= 30 * s; latch.rotation.x += 3 * s; if (latch.position.y <= F + 6) { latch.rotation.set(0, 0.4, Math.PI / 2); burst(latch.position, 8, { color: DUST, v: 60 }); playGlass(0.2); } }
            leafs.forEach((m, i) => { const w = (i ? -1 : 1) * 2.1 * ajar; m.rotation.y = near(m.rotation.y, w, s * 9); });
            if (!tower.awake) { const k = Math.sin(t * 1.5); bird.body.scale.set(1 + 0.012 * k, 1 + 0.025 * k, 1 + 0.012 * k); bird.head.position.y = 52 + 1.6 * k; if (Math.random() < s * 0.9) emit(GLOW, 30, F + HOME_Y + 40, NAP_Z - 30, { vx: 16, vy: 26, life: 2, s0: 3, s1: 12, color: [0.8, 0.9, 1], glow: 1, a: 0.5 }); }
            stepFlocks(s);
        },
    };
    tower.sleep(true); if (dusty) WINDOWS.forEach((_, i) => tower.clear(i, 0));
    return tower;
}

// --- Jackdaws: thieves with an eye for what glitters ---
export function spawnJackdaw(tower, i) {
    ownShot('button', { r: 6.5, make: M.button });
    const { group, wings } = M.jackdaw(), S = LOFT.shutters.at; group.position.copy(V([S[0] - 10, S[1] + i * 40, S[2]])); let t = i * 2, a = 2.2 + i * 1.6, k = 0, wait = 150 + i * 70, dive = 0; const start = group.position.clone();
    return makeUnit({ group, name: 'Jackdaw', hp: 30, color: '#c8cce0', labelY: 32, radius: 24, think(au, dt) {
        const s = dt / TARGET_FPS, p = group.position; t += s; k = Math.min(1, k + s / 2); a += s * (0.42 + 0.06 * i); dive = Math.max(0, dive - s);
        _w.set(Math.sin(a) * 330, F + 350 + 50 * Math.sin(t * 0.8 + i), Math.cos(a) * 130 - 60); _v.copy(p); p.lerpVectors(start, _w, ease(k)); const heading = Math.atan2(p.x - _v.x, p.z - _v.z); turnTo(group, wait < 26 ? headingToPlayer(group) : heading, 0.12 * dt); group.rotation.z = wait < 26 ? 0 : -0.3 * k;
        for (const [n, m] of wings.entries()) m.rotation.z = (n ? 1 : -1) * (wait < 26 ? 0.75 : 0.55 * Math.sin(t * 13 + i)); // (wings up: about to throw)
        if (wait < 26 && Math.random() < 0.3 * dt) { _from.set(0, 8, 36).applyMatrix4(group.matrixWorld); emit(GLOW, _from.x, _from.y, _from.z, { life: 0.2, s0: 12, s1: 4, color: GOLD, glow: 1 }); }
        if ((wait -= dt) > 0) return; wait = 150; if (state._playerDown) return; _from.set(0, 8, 36).applyMatrix4(group.matrixWorld); if (!sees(_from, 520)) { wait = 40; return; }
        shoot(_from, aimPoint(_from, 0.85), { toy: 'button', tint: i, speed: 0.85, damage: 7, spread: 0.04 }); playScreech('gull');
    } });
}

// --- Her Punctuality ----------------------------------------------------------------------------------------------------------
const HP = 640, HALF = 390, STAY = 12, CALL = 7, TOUGH = 0.35;
export function spawnCuckoo(tower) {
    ownShot('egg', { r: 8, make: M.egg });
    const { bird } = tower, { group, body, head, jaw, wings, lids, cap, tail, spring } = bird, p = group.position, first = Math.ceil(tower.goal / 30) * 30;
    let t = 0, k = 0, stay = STAY + 1, wait = 110, peek = 0, volley = 0, cool = 0, slow = 0, called = 0, theft = -1, gear = null, slot = null, path = 0, loose = 0, calling = 0, dazed = 0, chime = 24, bellWait = 0, home = -1, sung = 0, done = false, wake = 0, rang = tower.rang; const start = p.clone(), fell = new THREE.Vector3(), thrown = V(LOFT.thrown), from = new THREE.Vector3();
    tower.turn(first); tower.sleep(false); lids.visible = cap.visible = false; playBossRoar(); burst(p, 14, { color: FEATHER, v: 90 });
    const hand = trigger({ at: tower.tip(_v).clone(), r: 46, by: 'shot', label: 'minute hand', onSet() { tower.turn(Math.min(Math.floor(tower.goal / 30) * 30 + 30, tower.goal + 15)); cool = 40; playNote(64, 0.8); } });
    const rope = trigger({ at: V(LOFT.bell.ring), r: 60, by: 'both', label: 'bell', onSet() { tower.ring(); bellWait = 9; } });
    const isOut = () => k > 0.75 && fight.index === 0, held = () => calling > 0 || dazed > 0;
    const mouth = out => out.set(0, -2, 46).applyMatrix4(head.matrixWorld);
    const fan = (n, step, speed = 0.8) => { mouth(_from); const at = aimPoint(_from, speed); for (let i = 0; i < n; i++) shoot(_from, at, { toy: 'egg', tint: volley + i, speed, damage: 8, spread: 0.02, turn: (i - (n - 1) / 2) * step }); volley++; jaw.rotation.x = 0.7; };
    /** She calls the hour: beak wide open, wings up, rings of sound. */
    const cry = s => { sung -= s; if (sung <= 0) { sung = 1.15; call(); jaw.rotation.x = 0.8; mouth(_from); emit(RING, _from.x, _from.y, _from.z, { life: 0.7, s0: 14, s1: 130, color: GOLD, glow: 1, a: 0.7 }); } };
    const unit = makeUnit({ group, name: 'The cuckoo', hp: HP, color: '#ffc84a', xp: 400, boss: true, radius: 46, resist(n) {
        const got = home >= 0 ? 0 : fight.take(fight.index === 2 && !held() ? n * TOUGH : n); if (!(got > 0)) sparkle(p, STEEL, 5); else if (Math.random() < 0.3) burst(p, 2, { color: FEATHER, v: 60, g: 40, s0: 4, s1: 4 }); return got;
    }, think(au, dt) {
        const s = dt / TARGET_FPS; t += s; fight.step(dt); jaw.rotation.x = near(jaw.rotation.x, 0, s * 1.6); wake = Math.min(1, wake + s);
        if (home >= 0) sleepy(s); else [hours, steal, free][fight.index](s, dt);
        const up = fight.index === 2 && home < 0 ? (calling > 0 ? 0.9 : dazed > 0 ? -0.5 : 0.65 * Math.sin(t * 11)) : home >= 0 ? 0.4 * Math.sin(t * 7) * (home < 1 ? 1 : 0) - 0.5 : isOut() ? 0.5 + 0.25 * Math.sin(t * 9) : -0.6; wings.forEach((m, i) => { m.rotation.z = near(m.rotation.z, (i ? 1 : -1) * up, s * 9); });
        if (home < 0) { const d = Math.atan2(Math.sin(headingToPlayer(group) - group.rotation.y), Math.cos(headingToPlayer(group) - group.rotation.y)); head.rotation.y = near(head.rotation.y, Math.max(-1, Math.min(1, d)), s * 4); _v.copy(p).setY(p.y + 52); head.rotation.x = near(head.rotation.x, Math.max(-0.6, Math.min(0.6, pitchTo(_v, plane.position))), s * 3); head.rotation.z = dazed > 0 ? 0.3 * Math.sin(t * 6) : near(head.rotation.z, 0, s); }
        tail.rotation.x = 0.35 + 0.14 * Math.sin(t * 5);
        if (hand.armed) tower.tip(hand.at); hand.step(dt); rope.step(dt);
    } });

    /** In and out by the clock. The hands creep on by themselves: a shot at the big one is faster. */
    function hours(s, dt) {
        const due = tower.minute >= tower.goal - 0.01 && tower.goal % 30 === 0;
        if (stay > 0 && due) { // she is out
            hand.rest(); tower.doors(1); if (wake < 1 && k < 0.4) k = 0.36; k = near(k, 1, s / 0.55); stay -= s; tower.seat(k); body.rotation.x = 0.12 * Math.sin(t * 9) * k; if (k < 1) return; cry(s);
            if ((wait -= dt) <= 0 && !state._playerDown) { fan(volley % 2 ? 5 : 3, 0.13); wait = between(88); }
            if (stay <= 0) { slow = tower.goal; called++; peek = 170; } return;
        }
        k = near(k, 0, s / 0.5); peek -= dt; const look = peek < 60 ? 0.24 : 0; if (k <= look) k = near(k, look, s / 0.25); if (peek < 60 && k < look) k = Math.min(look, k + s / 0.3); tower.seat(k); tower.doors(k > 0.04 ? 0.9 : 0);
        if (peek < 24 && peek + dt >= 24 && !state._playerDown) fan(1, 0, 0.75); if (peek <= 0) peek = 200;
        if (stay <= 0) { if (tower.minute >= tower.goal - 0.01) { slow += s * 0.7; if (slow >= tower.goal + 5) { tower.turn(tower.goal + 5); slow = tower.goal; } } if (tower.goal > called * 30 + first - 30 && tower.goal % 30 === 0) { stay = STAY; wait = 70; sung = 0; hand.rest(); return; } }
        if ((cool -= dt) <= 0 && !hand.armed && stay <= 0) hand.arm();
    }
    /** Down on her arm to the clockwork, a gear in her beak, and away with it. */
    function steal(s, dt) {
        if (theft < 2.6) {
            theft += s; const g = tower.gears[1], [x, y, z] = LOFT.arbors[1]; _w.copy(V([x, y + 40, z - 60])); tower.doors(1);
            if (theft < 0.8) { p.lerpVectors(from, _w, ease(theft / 0.8)); body.rotation.x = 0.7 * theft / 0.8; }
            else if (theft < 1.6) { if (tower.fitted[1]) { tower.pull(1); playGlass(0.8); burst(g.position, 26, { kind: SPARK, color: GOLD, v: 140, glow: 1, s0: 5, s1: 1 }); } const u = (theft - 0.8) / 0.8; p.lerpVectors(_w, _v.copy(V([0, OUT_Y, 430])), ease(u)); body.rotation.x = 0.7 * (1 - u); g.position.copy(p); g.position.y -= 40; g.position.z -= 40; fell.copy(g.position); }
            else { const u = Math.min(1, theft - 1.6); g.position.lerpVectors(fell, thrown, u); g.position.y += Math.sin(u * Math.PI) * 130; g.rotation.x += s * 9; k = 0.75 * (1 - u); tower.seat(k); }
            if (theft < 1.6) tower.reach();
            if (theft >= 2.6) { gear = cargo(tower.gears[1], thrown); slot = trigger({ at: V(LOFT.fit[1]), r: 52, label: 'clockwork', onSet() { gear.place(V(LOFT.arbors[1])); tower.go(); tower.turn(Math.ceil((tower.goal + 1) / 720) * 720); playRebirth(); } }); burst(thrown, 16, { color: DUST, v: 90 }); playGlass(0.4); peek = 120; }
            return;
        }
        gear.step(t); if (gear.held && !slot.armed && !gear.placed) slot.arm(); else if (!gear.held && slot.armed) slot.rest(); slot.step(dt);
        peek -= dt; const look = peek < 80 ? 0.3 : 0; k = near(k, look, s / 0.9); tower.seat(k); tower.doors(k > 0.04 ? 1 : 0); if (peek < 26 && peek + dt >= 26 && !state._playerDown) fan(3, 0.12, 0.8); if (peek <= 0) peek = 170;
    }
    /** Loose in the loft. A bell is stronger than she is: the clock's own, now and then, or the big one whenever it is rung. */
    function free(s, dt) {
        loose = Math.min(1, loose + s / 1.6); bellWait -= s; if (tower.rang > rang) { rang = tower.rang; calling = CALL; sung = 0; } if (!held() && (chime -= s) <= 0) { chime = 24; tower.strike(3); calling = 3.4; sung = 0; }
        if (!rope.armed && bellWait <= 0 && loose >= 1 && calling <= 0) rope.arm(); tower.reach(false); spring.rotation.x = 0.4 * Math.sin(t * 13); spring.rotation.y = 0.3 * Math.cos(t * 9);
        if (calling > 0) { calling -= s; cry(s); turnTo(group, headingToPlayer(group), 0.05 * dt); body.rotation.set(0, 0, 0); return; }
        if (dazed > 0) { dazed -= s; group.rotation.y += s * 5; body.rotation.z = 0.25 * Math.sin(t * 8); if (Math.random() < s * 12) sparkle(_v.copy(p).setY(p.y + 90), GOLD, 1); return; }
        path += s * 0.28; _w.set(Math.sin(path) * 300, F + 385 + 62 * Math.sin(path * 1.7), 300 * Math.cos(path)); _v.copy(p); p.lerpVectors(start, _w, ease(loose)); if (loose >= 1) p.copy(_w); turnTo(group, Math.atan2(p.x - _v.x, p.z - _v.z), 0.09 * dt); body.rotation.x = near(body.rotation.x, 0.22, s); body.rotation.z = -0.25;
        for (const o of tower.pendulums) if (o.on && Math.abs(p.z - o.z) < 46 && Math.hypot(p.x - o.bob.x, p.y - o.bob.y) < 82) { dazed = 3.6; playGlass(0.7); burst(p, 20, { color: FEATHER, v: 130 }); path += 0.35; start.copy(p); loose = 0.001; return; }
        if ((wait -= dt) <= 0 && !state._playerDown) { fan(volley % 3 === 2 ? 5 : 3, 0.12, 0.9); wait = between(96); }
    }
    /** She has been out long enough. Back to bed. */
    function sleepy(s) {
        home += s; if (home < 1.8) { p.lerpVectors(from, _w.copy(V([0, HOME_Y - 24, NAP_Z])), ease(home / 1.8)); turnTo(group, Math.PI, 0.09 * s * TARGET_FPS); body.rotation.set(0, 0, 0); return; }
        if (!done) { if (tower.awake) { tower.sleep(true); spring.visible = false; head.rotation.y = 0; tower.strike(3); sparkle(p, GOLD, 30); call(0.6); } else if (home > 3.4) { done = true; airUnits.splice(airUnits.indexOf(unit), 1); unit.hp = 0; } }
    }
    const fight = phases(() => unit.hp, [
        { floor: HALF, open: isOut, note: () => (isOut() ? 'CUCKOO! She is out: FIRE!' : stay > 0 ? 'The clock is about to strike. Get ready, the cuckoo is coming out in a moment.' : tr`The cuckoo only comes out on the hour and the half. Shoot at the minute hand to move it on (minutes to go: ${Math.ceil(30 - tower.goal % 30)}).`), aim: () => (stay > 0 ? p : tower.tip(_v)), trigger: () => (stay > 0 ? null : { at: tower.tip(_v), by: 'shot' }) },
        { title: 'Time stands still', sub: 'She has pulled a gear out, and the clock has stopped. Find the gear and bring it back to the clockwork.', enter() { hand.rest(); theft = 0; from.copy(p); playBossRoar(); }, done: () => !!gear?.placed && tower.minute >= tower.goal - 0.01, note: () => (gear?.placed ? 'The hands run on to twelve…' : gear?.held ? 'You have the gear. Take it back into the clockwork: fly through the ring.' : 'The gear lies on the floor under the windows. Fly to it and pick it up.'), aim: () => (gear?.placed ? _v.copy(p) : gear?.held ? slot.at : thrown), trigger: () => (gear?.held ? slot : { at: thrown }) },
        { title: 'Twelve o\'clock, and her spring breaks!', sub: 'Now the cuckoo flies free, and it is hard to hurt her. Ring the bell: then she has to call, and you can shoot.', floor: 1, enter() { tower.strike(12); tower.doors(1); spring.visible = true; group.visible = true; tower.seat(0.3); start.copy(p); rang = tower.rang; chime = 26; wait = 150; bellWait = 0; playBossRoar(); burst(p, 24, { color: WOOD, v: 140 }); }, note: () => (calling > 0 ? 'She has to call: FIRE!' : dazed > 0 ? 'The pendulum has hit her: FIRE!' : rope.armed ? 'Ring the bell to make her stop and call: fly close under it, or shoot at it.' : 'The bell is still swinging and cannot be rung yet. Keep shooting at her meanwhile.'), aim: () => (rope.armed && !held() ? rope.at : p), trigger: () => (rope.armed && !held() ? rope : null) },
    ]);
    const tick = () => { if (home < 0 && fight.index === 2 && unit.hp <= 1.5) { home = 0; from.copy(p); hand.rest(); rope.rest(); calling = dazed = 0; group.visible = true; for (const e of [spring]) e.visible = false; } };
    return { unit, fight, gentle: true, tick, maxHp: HP, hp: () => (done ? 0 : Math.max(home >= 0 ? 1 : 0, unit.hp)), angry: () => fight.index === 2, now: { get out() { return isOut(); }, get calling() { return calling > 0; }, get dazed() { return dazed > 0; }, get free() { return fight.index === 2 && p.z < WALL_Z - 60; }, get home() { return home >= 0; }, get gear() { return gear; }, get slot() { return slot; }, hand, rope },
        end() { hand.dispose(); rope.dispose(); slot?.dispose(); } };
}
