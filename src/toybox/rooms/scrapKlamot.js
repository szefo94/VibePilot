/**
 * Klamot: a heap of odd parts on two legs, exactly a hundred kilos, who does not want to be weighed. Three phases (phases.js), and no shot is fired:
 *   shield    he charges behind the bonnet of a car. A stack of tyres in his way, and he is stuck: then the magnet pulls it off him. Twice
 *   arms      the magnet pulls his arms off, but he runs after them and screws them on again. In the press they are gone for good
 *   tug       he pulls out a magnet of his own and stands before the press. They pull at each other, and when he leans back farthest one lets go: he
 *             falls. The second time he falls in. What comes out is a cube with two eyes, and it weighs a hundred kilos: onto the scale with it
 *
 *   spawnKlamot(site)     → what bosses.js asks of a boss; `now` is what the co-pilot reads
 *   idleKlamot(site)      → { step(dt) }: he sleeps against the tyres before the fight
 */
import { _playKillConfirm, _playScrap, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/crane.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { clearLobs, lob, warn } from './lobs.js';
import { FULL, KINDS, LAND, NAP, PRESS, SCALE, TYRE, TYRES } from './scrapMap.js';
import { junk } from './scrapModels.js';
import { SOLID, clearOf, puffs, sparks, turn, wrap } from './scrapPlay.js';
import { clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.8, 0.35], GOOD = 0x6dff9a, BAD = 0xff5a4a, _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** Behind his shield: how long he walks, takes aim (and when he stops turning), how fast and far he runs, how long he is stuck, how long the magnet pulls, from how near. */
export const CHARGE = Object.freeze({ walks: 80, aims: 86, turns: 56, pace: 4.4, runs: 640, stuck: 330, pulls: 38, near: 62, hit: 58 });
/** His arms: how long the magnet pulls, from how near; how he throws; how fast he runs after an arm, how high he reaches, and in a leap; how long he mourns. */
export const ARMS = Object.freeze({ pulls: 34, near: 46, every: 150, winds: 92, warn: 74, hit: 40, pace: 1.75, high: 78, leap: 122, leaps: 170, grief: 110 });
/** The tug: from how near the magnets hold, how long he leans back, how long he can hold it (and for every cube), how hard he pulls (and less for every cube), how often he has to fall. */
export const TUG = Object.freeze({ near: 92, leans: 120, holds: 36, cube: 15, drags: 0.66, eased: 0.15, yard: 92, falls: 2, from: PRESS.r + 58, back: 22 });
const FRONT = 54; // his magnet, ahead of him

/** All his joints. lean: over backwards (+) or forwards, sit 0 … 1, arms: [left, right], 0 down … 1 up. */
function pose(m, t, { walk = null, lean = 0, sit = 0, arms = [0.1, 0.1], cross = 0, jaw = 0.2, asleep = 0, nod = 0, shake = 0 }) {
    const s = walk === null ? 0 : Math.sin(walk); m.legs.forEach((g, i) => { g.rotation.x = -1.45 * sit + (i ? -1 : 1) * 0.7 * s; g.position.y = 23 - 14 * sit; }); m.body.position.y = 24 - 15 * sit + (walk === null ? Math.sin(t * 0.05) * 0.5 : Math.abs(Math.cos(walk)) * 3.4); m.body.position.x = shake * Math.sin(t * 1.6) * 1.6; m.body.rotation.set(-lean, 0, walk === null ? 0 : 0.07 * s);
    m.head.rotation.set(lean * 0.5 + nod, 0, 0.04 * Math.sin(t * 0.04)); m.lids.forEach((g, i) => { g.position.y = asleep ? 8.4 : t % 210 < 7 ? 8 : 14.6 - cross * 2.2; g.rotation.z = asleep ? 0 : (i ? -1 : 1) * cross * -0.3; g.scale.y = asleep || t % 210 < 7 ? 2.2 : 1; }); m.jaw.position.y = -6 - jaw * 5;
    m.arms.forEach((g, i) => { g.rotation.x = -2.7 * arms[i] + (walk === null ? 0.05 * Math.sin(t * 0.06 + i) : (i ? 1 : -1) * 0.6 * s); g.rotation.z = (i ? 1 : -1) * 0.14; });
}
export function idleKlamot(site) {
    const m = site.klamot; let t = 0, up = 0; m.root.position.set(NAP.x, F, NAP.z); m.root.rotation.y = Math.PI; site.block = { x: NAP.x, z: NAP.z, r: 30, h: 84 };
    return { stir() { if (!up) _playScrap('grumble'); up = 90; }, step(dt) { t += dt; up = Math.max(0, up - dt); pose(m, t, { sit: 1, lean: 0.42 + 0.02 * Math.sin(t * 0.04), nod: up ? -0.2 : -0.1 + 0.05 * Math.sin(t * 0.04), jaw: up ? 0.2 : 0.4 + 0.35 * Math.sin(t * 0.04), asleep: up ? 0 : 1, arms: [0.12, 0.12] }); if (!up && Math.random() < 0.02 * dt) emit(GLOW, NAP.x + 10, F + 88, NAP.z - 10, { vx: 6, vy: 16, life: 2.4, s0: 3, s1: 9, color: [0.8, 0.88, 1], a: 0.6 }); } };
}

export function spawnKlamot(site) {
    const m = site.klamot, unit = makeUnit({ group: new THREE.Group(), name: 'Klamot', hp: 100, color: '#ffa64a', xp: 400, boss: true, radius: 40, think() {}, resist: () => 0 }); unit.userData.decoy = true;
    const now = { mode: 'rise', x: NAP.x, z: NAP.z, plates: 0, lost: 0, falls: 0, lean: 0, arm: null, ring: null, linked: false, window: false, cube: null, foe: null, hits: 0, stolen: 0, front: { x: 0, z: 0 }, yaw: Math.PI, have: [true, true] }, told = {}, { have } = now, spare = [];
    let t = 0, clock = 0, yaw = Math.PI, walk = null, pull = 0, dir = 0, ran = 0, step = 0, hop = null, y = 0, throws = 70, side = 0, leap = 0, leaped = 60, held = 0, ended = false, sit = 1, lean = 0.4, arms = [0.1, 0.1], shake = 0;
    const say = (key, ...line) => { if (!told[key]) { told[key] = true; banner(...line); } }, mine = () => Math.hypot(rig.t.x - now.x, rig.t.z - now.z), hook = (x, z) => Math.hypot(rig.hook.x - x, rig.hook.z - z), to = mode => { now.mode = mode; clock = 0; walk = null; };
    const flat = (shape, color, o) => { const g = new THREE.Mesh(shape.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); g.renderOrder = 5; g.visible = false; g.userData.noHit = true; scene.add(g); return g; };
    const arrow = new THREE.Shape(); [[-13, 34], [-13, 250], [-30, 250], [0, 300], [30, 250], [13, 250], [13, 34]].forEach(([x, z], i) => (i ? arrow.lineTo(x, -z) : arrow.moveTo(x, -z)));
    const marks = { way: flat(new THREE.ShapeGeometry(arrow), BAD, 0.6), here: flat(new THREE.RingGeometry(0.9, 1, 44), GOOD, 0.95), tyres: TYRES.map(() => flat(new THREE.RingGeometry(TYRE.r + 8, TYRE.r + 13, 44), 0xffd86a, 0.9)) }, hide = () => { marks.way.visible = marks.here.visible = false; for (const g of marks.tyres) g.visible = false; };
    const ring = (x, z, r, color = GOOD) => { const g = marks.here; g.visible = true; g.position.set(x, F + 3, z); g.scale.setScalar(r * (1 + 0.05 * Math.sin(t * 0.15))); g.material.color.setHex(color); };
    const goes = (x, z, v, dt) => { const a = Math.atan2(x - now.x, z - now.z), d = Math.hypot(x - now.x, z - now.z); yaw = turn(yaw, a, 0.13 * dt); now.x += Math.sin(a) * Math.min(d, v * dt); now.z += Math.cos(a) * Math.min(d, v * dt); clearOf(now, 24); walk = (walk ?? 0) + 0.12 * v * dt; if ((step -= dt) <= 0) { step = 26 / v; _playScrap('step'); } return d; };
    const looks = (dt, v = 0.07) => { yaw = turn(yaw, Math.atan2(rig.t.x - now.x, rig.t.z - now.z), v * dt); };
    /** Gustaw is hit: he is pushed, and the magnet goes out. */
    function bump(x, z, v) { const dx = rig.t.x - x, dz = rig.t.z - z, d = Math.hypot(dx, dz) || 1; rig.shove(dx / d * v, dz / d * v); rig.off(); now.hits++; addShake(0.4); _playScrap('crash'); sparks((x + rig.t.x) / 2, 30, (z + rig.t.z) / 2, 16); }

    // --- 1: behind the bonnet --------------------------------------------------------------------------------------------------------------------
    const plate = () => ['bonnet', 'lid'][now.plates];
    function charge(dt) {
        clock += dt; for (const g of marks.tyres) { g.visible = now.mode === 'walk' || now.mode === 'aim'; g.rotation.y += 0.01 * dt; } marks.way.visible = now.mode === 'aim'; marks.here.visible = false; site.mark = null; for (const o of site.things) if (o.loose && o.mode === 'lie' && (o.kind === 'bonnet' || o.kind === 'lid')) o.loose = false; // (or the magnet would find it instead of him)
        if (now.mode === 'rise') { looks(dt, 0.05); sit = clamp01(1 - clock / 50); if (clock > 70) to('walk'); }
        else if (now.mode === 'walk') { const d = mine(); if (d > 330) goes(rig.t.x, rig.t.z, 1.5, dt); else { walk = null; looks(dt); } if (clock > CHARGE.walks && d < 430) { to('aim'); _playScrap('rev'); } }
        else if (now.mode === 'aim') { if (clock < CHARGE.turns) { looks(dt, 0.09); dir = yaw; } shake = 1; marks.way.position.set(now.x, F + 3, now.z); marks.way.rotation.y = yaw; marks.way.material.opacity = clock < CHARGE.turns ? 0.4 : 0.8; if ((step -= dt) <= 0) { step = 14; _playScrap('step'); puffs(now.x, now.z, 2); } if (clock > CHARGE.aims) { to('charge'); ran = 0; _playScrap('charge'); } }
        else if (now.mode === 'charge') {
            const v = CHARGE.pace * Math.min(1, 0.4 + clock / 24) * dt; now.x += Math.sin(dir) * v; now.z += Math.cos(dir) * v; ran += v; walk = (walk ?? 0) + 0.3 * dt; yaw = dir; if (Math.random() < 0.5 * dt) puffs(now.x, now.z, 1); if ((step -= dt) <= 0) { step = 7; _playScrap('step'); }
            const into = SOLID.find(([x, z, r]) => Math.hypot(now.x - x, now.z - z) < r + 24), wall = Math.abs(now.x) > LAND.x - 40 || Math.abs(now.z) > LAND.z - 40;
            if (into && TYRES.some(o => o.x === into[0] && o.z === into[1])) { yaw = Math.atan2(into[0] - now.x, into[1] - now.z); to('stuck'); pull = 0; _playScrap('boing'); addShake(0.35); puffs(now.x, now.z, 14, 70); banner('He is stuck in the tyres!', rig.load ? 'First drop what you carry with [fire], and then hang the magnet over him.' : 'Switch the magnet on with [fire] and hang it right over him.'); }
            else if (into || wall) { clearOf(now, 26); to('dizzy'); _playScrap('crash'); addShake(0.25); sparks(now.x, 40, now.z, 12); }
            else if (mine() < CHARGE.hit) { bump(now.x, now.z, 5); to('dizzy'); say('hit', 'He does not steer', 'Get a stack of tyres between you and him'); }
            else if (ran > CHARGE.runs) to('dizzy');
        }
        else if (now.mode === 'dizzy') { shake = 0.4; if (clock > 60) to('walk'); }
        else if (now.mode === 'stuck') {
            shake = clock % 60 < 24 ? 1 : 0.2; ring(now.x, now.z, 46); const at = hook(now.x, now.z) < CHARGE.near; if (at && !rig.load) site.mark = 'good';
            if (at && rig.on && !rig.load) { pull += dt; shake = 1.4; if (Math.random() < 0.4 * dt) sparks(now.x, 50, now.z, 2); if (pull > CHARGE.pulls) { off(); return; } } else pull = Math.max(0, pull - dt * 0.5);
            if (clock > CHARGE.stuck) { const back = yaw + Math.PI; now.x += Math.sin(back) * 14; now.z += Math.cos(back) * 14; to('dizzy'); _playScrap('boing'); say('free', 'He is free again', 'Next time the magnet has to be there sooner'); }
        }
        else if (now.mode === 'ouch') { looks(dt); if (clock > 40 && now.plates < 2 && !m.shields[plate()].visible) { m.shields[plate()].visible = true; _playScrap('clank'); banner('He has another one!', 'The lid of a boot. Once more'); } if (clock > 90) to('walk'); }
    }
    function off() { // the shield comes off, and hangs on the magnet
        const kind = plate(); m.shields[kind].visible = false; const o = site.add(kind, now.x, now.z, yaw); o.y = 40; o.k = 0; site.take(o); now.plates++; const back = yaw + Math.PI; now.x += Math.sin(back) * 20; now.z += Math.cos(back) * 20; to('ouch'); heal(5); _playScrap('rip'); _playKillConfirm(); addShake(0.3); sparks(now.x, 50, now.z, 24); if (now.plates === 1 && rig.cubes < 4) say('bonus', 'The bonnet is off!', 'In the press it makes one more counterweight. If you like');
    }

    // --- 2: spare parts ----------------------------------------------------------------------------------------------------------------------------
    const shoulder = (i, v) => { const s = i ? 1 : -1; return v.set(now.x + Math.cos(yaw) * 26 * s, 52, now.z - Math.sin(yaw) * 26 * s); };
    function spares(dt) {
        clock += dt; site.mark = null; marks.here.visible = false; const o = now.arm; leaped -= dt; leap = Math.max(0, leap - dt);
        if (now.throw && (now.throw.t -= dt) <= 0) now.throw = null;
        if (o) {
            if (o.mode === 'gone' || o.mode === 'in') { if (now.mode === 'after') to('grief'); return; }
            const d = Math.hypot(o.x - now.x, o.z - now.z), up = leap > 0 ? ARMS.leap : ARMS.high; if (clock < 50) { looks(dt); return; } ring(o.x, o.z, 26, d < 130 ? BAD : 0xffd86a);
            if (d > 26) goes(o.x, o.z, ARMS.pace * (leap > 0 ? 1.3 : 1), dt); else walk = null; if (d < 70 && o.y > ARMS.high && leaped <= 0) { leaped = ARMS.leaps; leap = 34; _playScrap('boing'); }
            if (d < 44 && o.y < up && o.mode !== 'toss') { const i = now.out; site.lose(o); o.remove(); have[i] = true; m.arms[i].visible = true; now.arm = null; now.stolen++; pull = 0; to('walk'); _playScrap('screw'); sparks(now.x, 52, now.z, 14); say('back', 'He has screwed it on again', 'Hold it high, and be quick: into the press with it'); } return;
        }
        if (now.mode === 'grief') { shake = 0.5; if (clock > ARMS.grief) to('walk'); return; }
        const d = mine(); if (d < 74) { bump(now.x, now.z, 3.6); say('near', 'Too close!', 'The boom is long: keep your distance'); }
        if (now.mode === 'walk') { if (d > 220) goes(rig.t.x, rig.t.z, 1.25, dt); else { walk = null; looks(dt); } if ((throws -= dt) <= 0 && d < 420) { to('wind'); side = have[0] && (have[1] ? Math.random() < 0.5 : true) ? 0 : 1; const x = rig.t.x + rig.t.vx * 34, z = rig.t.z + rig.t.vz * 34; now.throw = { x, z, t: ARMS.winds + ARMS.warn }; _playScrap('wind'); } }
        else if (now.mode === 'wind') {
            looks(dt); if (clock >= ARMS.winds) {
                const { x, z } = now.throw, b = spare.pop() ?? junk(); warn(x, z, ARMS.hit, ARMS.warn); now.throw.t = ARMS.warn; shoulder(side, _a).y = F + 100; _playScrap('fling');
                lob(b, _a, _b.set(x, F + 6, z), { time: ARMS.warn, up: 60, gone: q => spare.push(q), land(ax, az) { _playScrap('clang'); addShake(0.16); puffs(ax, az, 9); if (Math.hypot(rig.t.x - ax, rig.t.z - az) < ARMS.hit + 16) { bump(ax, az, 3); say('gear', 'Out of the ring!', 'What hits you switches the magnet off'); } } }); throws = ARMS.every; to('walk');
            }
        }
        // The magnet at one of his shoulders
        let at = -1, best = ARMS.near; if (!rig.load) for (const i of [0, 1]) if (have[i]) { const p = shoulder(i, _a), q = hook(p.x, p.z); if (q < best) { best = q; at = i; } } if (at < 0) { const i = have[0] ? (have[1] && hook(shoulder(1, _a).x, _a.z) < hook(shoulder(0, _b).x, _b.z) ? 1 : 0) : 1, p = shoulder(i, _a); ring(p.x, p.z, 24); }
        now.at = at; if (at >= 0) { site.mark = 'good'; if (rig.on) { pull += dt * (now.mode === 'wind' ? 1.7 : 1); shake = 1.2; if (Math.random() < 0.4 * dt) sparks(_a.x, 60, _a.z, 2); if (pull > ARMS.pulls) tears(at); return; } } pull = Math.max(0, pull - dt);
    }
    function tears(i) { const p = shoulder(i, _a), o = site.add('arm', p.x, p.z, yaw); o.y = 40; have[i] = false; m.arms[i].visible = false; now.arm = o; now.out = i; site.take(o); site.mark = rig.mark = null; pull = 0; now.throw = null; to('after'); heal(4); _playScrap('rip'); addShake(0.25); sparks(p.x, 56, p.z, 20); banner('His arm is off!', 'Take it to the press, before he gets it back.'); }

    // --- 3: magnet against magnet ----------------------------------------------------------------------------------------------------------------------
    const radius = () => TUG.from - TUG.back * now.falls;
    function tug(dt) {
        clock += dt; marks.here.visible = false; site.mark = null; if (hop) return; const f = now.front;
        if (now.mode === 'pressed' || now.mode === 'cube' || now.mode === 'home') { block(dt); return; }
        const a0 = Math.atan2(now.x - PRESS.x, now.z - PRESS.z), want = Math.atan2(rig.t.x - PRESS.x, rig.t.z - PRESS.z);
        if (now.mode === 'back') { const x = PRESS.x + Math.sin(want) * radius(), z = PRESS.z + Math.cos(want) * radius(); if (goes(x, z, 2.6, dt) < 40 || clock > 420) { to('pulls'); now.x = PRESS.x + Math.sin(a0) * radius(); now.z = PRESS.z + Math.cos(a0) * radius(); m.horseshoe.visible = true; m.hatch.rotation.y = -2; _playScrap('boing'); } return; }
        if (now.mode === 'stagger') { shake = 1; lean = near(lean, 0.75 * Math.cos(clock * 0.09), 0.05 * dt); if (clock > 110) to('pulls'); return; }
        // He keeps the press behind him
        if (!now.linked) { const a = turn(a0, want, 0.011 * dt); if (Math.abs(wrap(want - a0)) > 0.03) walk = (walk ?? 0) + 0.16 * dt; else walk = null; now.x = PRESS.x + Math.sin(a) * radius(); now.z = PRESS.z + Math.cos(a) * radius(); yaw = turn(yaw, a, 0.12 * dt); }
        f.x = now.x + Math.sin(yaw) * FRONT; f.z = now.z + Math.cos(yaw) * FRONT; const d = hook(f.x, f.z), was = now.linked; now.linked = rig.on && !rig.load && d < TUG.near && (was || clock > 30);
        if (now.linked) {
            if (!was) { held = 0; walk = null; _playScrap('clank'); sparks(f.x, 45, f.z, 12); say('tug', 'Magnet against magnet!', 'He leans back to pull. When he leans back farthest, let go'); }
            held += dt; const h = rig.hook, k = Math.min(1, held / TUG.leans); now.lean = k * k * (3 - 2 * k); const over = held - TUG.leans * 0.86, open = TUG.holds + TUG.cube * rig.cubes; now.window = over > 0 && over < open; lean = near(lean, now.lean * 0.85, 0.05 * dt); shake = now.window ? 1.2 : 0.3; h.vx += (f.x - h.x) * 0.012 * dt; h.vz += (f.z - h.z) * 0.012 * dt;
            const dx = now.x - rig.t.x, dz = now.z - rig.t.z, q = Math.hypot(dx, dz) || 1, v = Math.max(0.1, TUG.drags - TUG.eased * rig.cubes) * dt; rig.t.x += dx / q * v; rig.t.z += dz / q * v; if (Math.random() < 0.35 * dt) { const s = Math.random(); emit(GLOW, h.x + (f.x - h.x) * s, F + 42 + rnd(-8, 8), h.z + (f.z - h.z) * s, { life: 0.4, s0: 3, s1: 7, color: now.window ? [0.4, 1, 0.6] : [0.5, 0.8, 1], a: 0.9 }); }
            site.mark = now.window ? 'good' : 'high'; ring(f.x, f.z, now.window ? 34 : 22, now.window ? GOOD : BAD); if (now.window && !told.w) { told.w = true; _playScrap('ready'); } if (!now.window) told.w = false;
            if (over >= open) { _playScrap('yank'); bump(now.x, now.z, -2.6); now.linked = false; clock = -30; say('late', 'Too late: he has pulled you off your wheels', 'Let go while the ring is green'); } else if (q < TUG.yard) { bump(now.x, now.z, 4.4); now.linked = false; clock = -30; say('reel', 'He has reeled you in', 'Drive backwards while you pull'); }
        } else {
            if (was && now.window) { now.window = false; now.lean = 0; now.falls++; heal(6); _playScrap('whoa'); addShake(0.3); if (now.falls >= TUG.falls) { to('tumble'); site.block = null; hop = { x: now.x, z: now.z, t: 0, time: 46, up: 46, then: lands_ }; m.horseshoe.visible = false; hide(); } else { to('stagger'); const a = a0; now.x = PRESS.x + Math.sin(a) * radius(); now.z = PRESS.z + Math.cos(a) * radius(); banner('He nearly fell in!', 'Once more'); } return; }
            if (was) { _playScrap('grumble'); say('early', 'Too soon', 'He was not leaning back yet. Wait for the green ring'); } now.window = false; now.lean = 0; lean = near(lean, 0, 0.03 * dt); if (now.mode === 'pulls') ring(f.x, f.z, 30, 0xffd86a);
        }
        if (mine() < 70) bump(now.x, now.z, 3.4);
    }
    /** Head over heels into the press, which knows what to do. */
    function lands_() { to('pressed'); y = 0; site.press.takes({ kind: 'himself', kg: 100, r: 20, h: 96, x: PRESS.x, y: 0, z: PRESS.z, loose: false, root: m.root, seat() {}, remove() { m.root.visible = false; } }); }
    site.onPressed = o => {
        if (o.kind === 'bonnet' || o.kind === 'lid' || o.kind === 'hog') { site.counterweight(); return; } if (o.kind === 'arm') { now.arm = null; now.lost++; heal(5); _playKillConfirm(); if (now.lost === 1) banner('That one is gone for good', 'Now knock down the other tower.'); return; }
        const c = site.add('klamot', PRESS.x, PRESS.z, -Math.PI / 2); c.y = 20; c.seat(); c.loose = false; now.cube = c; site.toss(c, { x: PRESS.out.x - 24, z: PRESS.out.z }, 70, 54, () => { c.loose = true; if (now.mode !== 'cube') { to('cube'); banner('A cube with two eyes', tr`It weighs exactly ${KINDS.klamot.kg} kilos. Pick it up with the magnet and put it onto the scale.`); _playScrap('squeak'); } }); _playScrap('pop');
    };
    function block(dt) {
        const c = now.cube; if (!c) return; now.x = c.x; now.z = c.z; if (now.mode === 'cube') { if (c.mode === 'lie' && t % 170 < dt) { c.vy = 1.7; c.mode = 'fly'; _playScrap('squeak'); } if (c.mode !== 'set') { ring(SCALE.x, SCALE.z, 70, 0xffd86a); return; } c.loose = false; to('home'); }
        if (clock > 34 && !told.home) { told.home = true; site.gateway = 1; _playKillConfirm(); _playScrap('fanfare'); heal(10); banner(tr`${FULL} kilos!`, 'The gate opens. And he fits in, for the first time in his life'); sparkle(_a.set(SCALE.x, F + 60, SCALE.z), GOLD, 40); }
        if (Math.random() < 0.05 * dt) emit(GLOW, c.x + rnd(-14, 14), F + 40, c.z + rnd(-14, 14), { vy: 22, life: 1.4, s0: 3, s1: 1, color: GOLD, a: 0.9 }); if (unit.hp > 0 && clock > 230) unit.hp = 0;
    }
    const mode = (list, or) => list[now.mode] ?? or;
    const fight = phases(() => unit.hp, [
        { note: () => mode({ stuck: rig.load ? 'First drop what you carry with [fire], and then hang the magnet over him.' : 'He is stuck in the tyres! Hang the magnet right over him, and switch it on with [fire].', charge: 'Out of his way!', ouch: 'You have torn off a plate. Drop it with [fire]: he is not finished yet.' }, 'He charges in a straight line. Stand so that a stack of tyres is between you and him, and he will get stuck.'), aim: () => _a.set(now.x, F + 100, now.z), enter() { playBossRoar(); }, step: charge, done: () => now.plates >= 2 && now.mode === 'ouch' && clock > 60 },
        { title: 'Now he throws spare parts', sub: 'His arms come off now. Hold the magnet to one of his shoulders, and take the arm to the press.', enter() { hide(); heal(8); to('walk'); throws = 90; },
            note: () => (now.arm ? (now.arm.mode === 'in' ? 'The press is at work' : now.arm.mode === 'held' ? 'You have his arm. Carry it to the press, high enough to get over the rim, and drop it in with [fire].' : 'His arm lies on the ground. Pick it up with the magnet again, before he does!') : rig.load ? 'The magnet is busy. Press [fire] to drop what you carry.' : now.mode === 'grief' ? 'That was his favourite arm' : 'Switch the magnet on with [fire] and hold it to the shoulder in the ring.'), aim: () => (now.arm?.mode === 'held' ? _a.set(PRESS.x, F + 90, PRESS.z) : _a.set(now.arm?.x ?? now.x, F + 100, now.arm?.z ?? now.z)), step: spares, done: () => now.lost >= 2 && now.mode === 'grief' && clock > 50 },
        { title: 'He has a magnet, too!', sub: 'He has a magnet, too, and stands with his back to the press. Pull backwards, and switch your magnet off when he leans back farthest: he will fall in.', enter() { hide(); clearLobs(); now.throw = null; heal(8); to('back'); },
            note: () => mode({ stagger: 'He nearly fell into the press. Do the same once more.', tumble: 'There he goes!', pressed: 'Crunch', cube: now.cube?.mode === 'held' ? 'You have the cube that he was. Put it onto the scale: hang it over it and press [fire].' : 'He has become a cube. Pick it up with the magnet: [fire].', home: 'Three hundred. Exactly' }, now.linked ? (now.window ? 'NOW press [fire] to let go!' : 'The magnets hold each other. Drive backwards and pull, and wait until he leans back.') : rig.load ? 'The magnet is busy. Press [fire] to drop what you carry.' : 'Switch your magnet on with [fire] and drive up to his magnet.'), aim: () => (now.mode === 'cube' ? (now.cube.mode === 'held' ? _a.set(SCALE.x, F + 60, SCALE.z) : now.cube.at) : _a.set(now.x, F + 100, now.z)), step: tug, done: () => false },
    ]);
    const progress = () => [now.plates / 2, now.lost / 2, now.mode === 'home' ? 0.96 : now.mode === 'cube' || now.mode === 'pressed' ? 0.75 : now.falls * 0.3][fight.index];
    function moves(dt) {
        now.yaw = yaw;         if (hop) { hop.t += dt; const k = Math.min(1, hop.t / hop.time); now.x = hop.x + (PRESS.x - hop.x) * k; now.z = hop.z + (PRESS.z - hop.z) * k; y = hop.up * 4 * k * (1 - k) + 4 * k; lean = 0.85 + 1.5 * k; if (k >= 1) { const { then } = hop; hop = null; then(); } }
        if (now.cube || now.mode === 'pressed') { site.block = null; return; } if (!hop && site.block) { site.block.x = now.x; site.block.z = now.z; site.block.r = 24; }
        const p = fight.index, high = leap > 0 ? Math.sin(leap / 34 * Math.PI) * 26 : 0, wind = now.mode === 'wind' ? clamp01(clock / 40) : 0, run = now.mode === 'charge'; if (p < 2 && now.mode !== 'rise') { lean = near(lean, run ? -0.3 : now.mode === 'stuck' ? -0.2 : now.arm && clock > 50 ? -0.12 : 0, 0.04 * dt); sit = near(sit, 0, 0.05 * dt); } if (now.mode === 'rise') lean = 0.4 * sit;
        const up = now.arm && clock > 50 ? 0.75 : now.mode === 'grief' || now.mode === 'stagger' || hop ? 0.9 : p === 0 && m.shields[plate()]?.visible && now.mode !== 'rise' ? 0.5 : 0.08; arms = arms.map((v, i) => near(v, wind && i === side ? 0.95 * wind : up, 0.07 * dt));
        m.root.position.set(now.x, F + y + high, now.z); m.root.rotation.y = yaw; pose(m, t, { walk, lean, sit, arms, cross: now.mode === 'grief' ? -0.8 : 0.8, jaw: now.mode === 'grief' || now.mode === 'stagger' || hop || run ? 0.9 : 0.25 + 0.15 * Math.sin(t * 0.1), shake }); shake = near(shake, 0, 0.08 * dt); m.horseshoe.scale.z = 1 + (now.linked ? 0.35 * now.lean : 0.08 * Math.sin(t * 0.1)); m.front.position.z = 31 + (now.mode === 'aim' ? 3 * Math.sin(t * 0.8) : 0);
        if (Math.random() < 0.06 * dt) emit(GLOW, now.x - Math.sin(yaw) * 14, F + 82, now.z - Math.cos(yaw) * 14, { vy: 18, life: 1.1, s0: 3, s1: 9, color: [0.4, 0.38, 0.38], a: 0.35 });
    }
    return {
        unit, fight, gentle: true, maxHp: 100, hp: () => (unit.hp > 0 ? Math.max(1, 100 * (1 - (fight.index + progress()) / 3)) : 0), angry: () => fight.index === 1, now,
        tick(dt) { t += dt; if (unit.hp > 0) fight.step(dt); moves(dt); unit.group.position.set(now.x, F + y + 60, now.z); },
        /** The horn: he does not like it, and charges at once. */
        hears() { if (fight.index === 0 && now.mode === 'walk' && mine() < 520) { to('aim'); _playScrap('rev'); return true; } return fight.index > 0; },
        end() { ended = true; clearLobs(); hide(); site.mark = null; rig.clear(); }, rest(dt) { t += dt; if (ended && now.cube && Math.random() < 0.03 * dt) emit(GLOW, now.cube.x, F + 50, now.cube.z, { vy: 20, life: 1.6, s0: 3, s1: 1, color: GOLD, a: 0.9 }); },
        begins() { to('rise'); },
    };
}
