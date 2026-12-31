/**
 * The barn at harvest, a Toybox place in files of its own (toybox/rooms.js), driven through in a toy tank:
 *   maze        a pen walled up with straw: shells do nothing to it, a round bale at full roll does. Scarecrows have their beets
 *   hens        six hens to drive into their coop · billiards   three bales into three chalk rings
 *   grain       a mortar bomb down each hatch of the granary shakes the grain into the wagon, under fire from the weathercock;
 *               then the old tractor takes it through the barn to the field: clear his road, and keep the crows off. It can be lost
 *   boss        the Bison (barnBison.js), who has waited for that grain; the more arrives, the longer he is busy with it
 * barnMap.js has the measures, barnLook.js draws the place, barnModels.js has what moves in it, barnPlay.js says how that behaves.
 */
import { _playCollectGreen, _playKillConfirm, _playKeyClick, playRebirth, playScreech } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { tank } from '../../player/vehicles/tank.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { makeUnit, turnTo } from '../toys.js';
import { bisonFigure, spawnBison } from './barnBison.js';
import { buildBarn } from './barnLook.js';
import { COOP, GRANARY, MEADOW, PEN, RINGS, ROUND, TRACTOR, WALLS, BARN_MAP as map } from './barnMap.js';
import * as M from './barnModels.js';
import { createBarn, mow, spawnCock, spawnCrow, spawnScarecrow, straw } from './barnPlay.js';
import { clearDrops } from './rugPlay.js';
import { TAU, V, bossStage, clear, near, nearest, rnd } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3(), GRAIN = [0.95, 0.72, 0.3], living = list => list.filter(u => u.hp > 0);
let current = null;
const barnOf = run => {
    if (run.room.barn) return run.room.barn;
    const barn = run.room.barn = current = createBarn(scene);
    barn.hatches = GRANARY.hatches.map(at => { const m = M.hatch(), group = new THREE.Group(); group.add(m); group.position.copy(V(at)); group.rotation.set(0.28, Math.PI, 0, 'YXZ'); scene.add(group); return { group, open: false, swing: 0 }; });
    barn.openHatch = i => { barn.hatches[i].open = true; };
    return barn;
};

function maze(stage, { run }) {
    const barn = barnOf(run), units = [], posts = [[-130, -680], [250, -420], [-40, -440]]; let said = -1, found = false;
    for (const [i, at] of posts.entries()) units.push(spawnScarecrow(barn, at, i));
    const hook = mow(() => units); barn.hooks.push(hook);
    const where = () => { const z = tank.drive.z; return z < WALLS[0].z ? 0 : z < WALLS[1].z ? 1 : z < WALLS[2].z ? 2 : 3; }, wall = () => { for (let w = where(); w < 3; w++) if (!barn.walls.open(w)) return w; return 3; };
    const lines = [['Straw stops every shell', 'But a round bale rolls. Shoot it at the wall, or ram it'], ['This wall is two bales thick', 'But for the place with the flag on it'], ['The last wall', 'Its thin place is in the middle']];
    const gate = w => { const { z, thin } = WALLS[w]; return V([thin ? (thin[0] + thin[1]) / 2 : 0, 80, z]); };
    const bale = w => { const [z0, z1] = [w ? WALLS[w - 1].z : PEN.z0, WALLS[w].z], g = gate(w), list = barn.rolls.filter(b => b.z > z0 && b.z < z1); return list.reduce((a, b) => (a && Math.hypot(a.x - g.x, a.z - g.z) <= Math.hypot(b.x - g.x, b.z - g.z) ? a : b), null); };
    return {
        step() { const w = where(); if (w > said && w < 3) { said = w; if (w) { banner(...lines[w]); heal(10); } } if (barn.wayOut() && !found && !state._playerDown && Math.hypot(tank.drive.x - TRACTOR.from[0], tank.drive.z - TRACTOR.from[1]) < 105) found = true; },
        units: () => living(units).filter(u => u.group.position.z > (WALLS[where() - 1]?.z ?? -9999) && u.group.position.z < (WALLS[where()]?.z ?? 9999)), up: 60, fight: () => false, done: () => found, count: () => `${WALLS.filter((_, w) => barn.walls.open(w)).length}/3`,
        goal: () => { const w = wall(); if (w === 3) return _v.copy(barn.train.at); const b = bale(w), g = gate(w); return b && Math.hypot(tank.drive.x - b.x, tank.drive.z - b.z) > 150 ? _v.set(b.x, F + 90, b.z) : g; },
        note: () => { const w = wall(); return w === 3 ? 'The way out is free. Drive up to old Ciapek the tractor to leave the maze.' : w === 0 ? 'Now shoot at the round bale. When it rolls fast, it will break through the wall.' : 'Look for the thin place in the wall with the flag on it. Roll a round bale in front of it and shoot the bale through.'; },
        end() { clear(units); clearDrops(); barn.hooks.splice(barn.hooks.indexOf(hook), 1); barn.clearWay(); barn.train.call(); },
    };
}

function hens(stage, { run }) {
    barnOf(run); const need = 6, flock = []; let t = 0;
    for (let i = 0; i < need; i++) { const m = M.hen(i), x = rnd(MEADOW.x0 + 30, MEADOW.x0 + 150), z = -150 + i * 62; m.root.position.set(x, F, z); m.root.rotation.y = rnd(0, TAU); scene.add(m.root); flock.push({ ...m, x, z, to: [x, z], fear: 0, home: false, seed: i * 1.7, calm: 0 }); }
    const [mx, mz] = COOP.mouth, out = () => flock.filter(h => !h.home), feathers = h => { for (let k = 0; k < 7; k++) emit(PUFF, h.x, F + 22, h.z, { vx: rnd(-30, 30), vy: rnd(8, 34), vz: rnd(-30, 30), life: 1.2, s0: 2, s1: 4, color: [0.96, 0.93, 0.86], a: 0.8, g: 14 }); };
    return {
        step(dt) {
            t += dt; const p = tank.drive;
            for (const h of flock) {
                const g = h.root.position; if (h.home) { h.x += (COOP.x - 6 + Math.sin(h.seed) * 22 - h.x) * 0.02 * dt; h.z += (COOP.z + Math.cos(h.seed) * 16 - h.z) * 0.02 * dt; g.set(h.x, F + 3, h.z); if (Math.hypot(h.x - COOP.x, h.z - COOP.z) < 44) h.root.visible = false; continue; }
                const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1, bang = tank.shells.find(b => Math.hypot(b.position.x - h.x, b.position.z - h.z) < 60), was = h.fear;
                if (bang && h.fear < 1) { h.fear = 1.6; h.dir = Math.atan2(h.x - bang.position.x, h.z - bang.position.z); feathers(h); playScreech(); } else if (d < 150 && !state._playerDown) h.fear = Math.max(h.fear, 1.05 - d / 210); else h.fear = Math.max(0, h.fear - 0.012 * dt);
                let vx = 0, vz = 0; const cx = mx - h.x, cz = mz - h.z, cd = Math.hypot(cx, cz) || 1;
                if (h.fear > 0.05) { const a = h.fear > 1.05 ? h.dir : Math.atan2(dx, dz), v = 0.5 + 1.1 * Math.min(1, h.fear); vx = Math.sin(a) * v; vz = Math.cos(a) * v; if (cd < 230 && cx * vx + cz * vz > 0) { vx += cx / cd * 0.9; vz += cz / cd * 0.9; } if (was <= 0.05) _playKeyClick(); } // near the coop she thinks of it herself
                else { const ax = h.to[0] - h.x, az = h.to[1] - h.z, ad = Math.hypot(ax, az); if (ad > 6) { vx = ax / ad * 0.28; vz = az / ad * 0.28; } else if ((h.calm -= dt) <= 0) { h.calm = rnd(80, 240); h.to = [h.x + rnd(-60, 60), h.z + rnd(-60, 60)]; } }
                for (const o of flock) if (o !== h && !o.home) { const ox = h.x - o.x, oz = h.z - o.z, od = Math.hypot(ox, oz); if (od < 24 && od > 0.1) { vx += ox / od * 0.4; vz += oz / od * 0.4; } }
                h.x = Math.max(MEADOW.x0, Math.min(MEADOW.x1, h.x + vx * dt)); h.z = Math.max(MEADOW.z0, Math.min(MEADOW.z1, h.z + vz * dt)); const S = solidWorld().solids, hit = {}; if (S.hit(h.x, F + 20, h.z, 14, 0, hit)) { h.x += (hit.nx ?? 0) * (hit.depth ?? 0); h.z += (hit.nz ?? 0) * (hit.depth ?? 0); }
                const v = Math.hypot(vx, vz), run2 = t * (0.12 + v * 0.35) + h.seed; if (v > 0.05) turnTo(h.root, Math.atan2(vx, vz), 0.16 * dt); h.legs.forEach((l, i) => { l.rotation.x = v > 0.05 ? Math.sin(run2 + i * Math.PI) * 0.7 : 0; }); h.head.rotation.x = v > 0.05 ? Math.sin(run2 * 2) * 0.16 : Math.max(0, Math.sin(t * 0.06 + h.seed)) * 1.3; g.set(h.x, F + Math.abs(Math.sin(run2)) * Math.min(3, v * 2), h.z);
                if (Math.hypot(h.x - mx, h.z - mz) < COOP.r) { h.home = true; h.root.rotation.y = Math.PI / 2; feathers(h); _playCollectGreen(); heal(6); sparkle(_v.set(mx, F + 60, mz), [1, 0.85, 0.4], 16); }
            }
        },
        units: () => [], fight: () => false, done: () => !out().length, count: () => `${need - out().length}/${need}`, goal: () => { const h = out().reduce((a, b) => (a && Math.hypot(a.x - tank.drive.x, a.z - tank.drive.z) < Math.hypot(b.x - tank.drive.x, b.z - tank.drive.z) ? a : b), null); return h ? _v.set(h.x, F + 50, h.z) : null; },
        flock: out, note: () => 'Drive up behind a hen, and she will run ahead of you. Herd her like that up the ramp into the coop.', end() { for (const h of flock) scene.remove(h.root); },
    };
}

function billiards(stage, { run }) {
    const barn = barnOf(run), balls = ROUND.rings.map(at => barn.roll(at)), rings = RINGS.map(([x, z]) => { const m = new THREE.Mesh(new THREE.RingGeometry(50, 57, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false })); m.position.set(x, F + 1.4, z); scene.add(m); return { x, z, m, ball: null }; }); let t = 0;
    const away = () => rings.filter(r => !r.ball), loose = () => barn.rolls.filter(b => b.x > MEADOW.x0 - 90 && b.z < MEADOW.z1 + 90 && !rings.some(r => r.ball === b));
    return {
        step(dt) {
            t += dt;
            for (const b of loose()) if (!b.held) { if (b.x > MEADOW.x1 - 90) b.vx -= 0.03 * dt; if (b.z > MEADOW.z1 - 20) b.vz -= 0.03 * dt; } // the ground rises towards the fence: none is out of reach there
            for (const r of rings) {
                for (const b of loose().concat(r.ball ?? [])) if (Math.hypot(b.x - r.x, b.z - r.z) < 66) { b.vx += (r.x - b.x) * 0.0022 * dt; b.vz += (r.z - b.z) * 0.0022 * dt; } // a dip in the ground
                if (r.ball && Math.hypot(r.ball.x - r.x, r.ball.z - r.z) > 66) { r.ball.held = false; r.ball = null; banner('It has rolled out', 'Gently past the others'); }
                if (!r.ball) for (const b of loose()) { const d = Math.hypot(b.x - r.x, b.z - r.z), v = Math.hypot(b.vx, b.vz); if (d < 58) { b.held = true; if (v < 0.35) { r.ball = b; _playCollectGreen(); heal(10); sparkle(_v.set(r.x, F + 70, r.z), [1, 0.85, 0.4], 24); if (!away().length) _playKillConfirm(); break; } } else if (b.held && !rings.some(q => Math.hypot(b.x - q.x, b.z - q.z) < 66)) b.held = false; }
                r.m.material.color.setHex(r.ball ? 0x8be06a : 0xffffff); r.m.scale.setScalar(r.ball ? 1 : 1 + 0.04 * Math.sin(t * 0.09));
            }
        },
        units: () => [], fight: () => false, done: () => !away().length, count: () => `${3 - away().length}/3`, rings: away, loose,
        goal: () => { const r = away()[0]; if (!r) return null; const b = loose().reduce((a, c) => (a && Math.hypot(a.x - r.x, a.z - r.z) <= Math.hypot(c.x - r.x, c.z - r.z) ? a : c), null); return b && Math.hypot(tank.drive.x - b.x, tank.drive.z - b.z) > 140 ? _v.set(b.x, F + 90, b.z) : _v.set(r.x, F + 60, r.z); },
        note: () => 'Put one bale into every ring. A shell sends it rolling fast, and the tank can push it gently.', end() { for (const r of rings) { scene.remove(r.m); r.m.material.dispose(); } for (const b of balls) { b.held = false; b.home = null; } },
    };
}

/** When the crows come, in seconds from the tractor's start: [second, how many]. The weathercock, while he is up, calls one more each time. */
export const FLIGHTS = Object.freeze([[3, 1], [10, 2], [19, 2], [28, 3], [38, 3], [50, 4], [64, 4], [80, 5], [100, 5], [120, 6]]);
const PECK = 1.2; // what one crow eats in a second
function grain(stage, { run, lose }) {
    const barn = barnOf(run), { train } = barn; if (train.mode === 'parked') train.call(); barn.clearWay();
    const cock = spawnCock(); let birds = [], t = 0, next = 0, flown = 0, going = false, pour = 0, robbed = false;
    const lids = GRANARY.hatches.map(([x, y, z]) => { const group = new THREE.Group(); group.add(new THREE.Mesh(new THREE.BoxGeometry(44, 16, 40), new THREE.MeshBasicMaterial({ visible: false }))); group.position.copy(V([x, y - 4, z - 20])); scene.add(group); const u = makeUnit({ group, name: 'Hatch', hp: 60, color: '#ffd23a', labelY: 0, radius: 30, think() {}, resist: (n, weapon) => (weapon === 'missile' || weapon === 'bomb' ? n : 0) }); u.aimUp = 0; u.userData.decoy = true; u.kind = 'hatch'; u.lobOnly = true; return u; });
    const shut = () => lids.filter(u => !u.done);
    function opened(i) { lids[i].done = true; barn.openHatch(i); const p = lids[i].group.position; for (let k = 0; k < 26; k++) emit(SPARK, p.x + rnd(-14, 14), p.y, p.z - 14, { vx: rnd(-50, 50), vy: rnd(40, 110), vz: rnd(-50, 50), g: 120, life: 1.1, s0: 2.6, color: GRAIN }); _playKillConfirm(); heal(8); pour += 100 / 3; banner(tr`Hatch ${3 - shut().length}/3 is open`, shut().length ? 'The grain runs down the chute' : 'That was the last of them'); }
    const eat = dt => { train.grain -= PECK * dt / TARGET_FPS; robbed = true; };
    const start = () => { t = 0; next = 0; going = true; clear(birds); birds = []; train.go(); banner('Off he goes, through the barn', 'Clear the bales out of his way, and keep the crows off the grain'); };
    const reset = () => { clear(birds); birds = []; train.reset(); train.grain = 100; start(); };
    return {
        step(dt, s) {
            lids.forEach((u, i) => { if (u.hp <= 0 && !u.done) opened(i); });
            if (pour > 0 && train.mode === 'hitched') { const k = Math.min(pour, 9 * s); pour -= k; train.grain = Math.min(100, train.grain + k); const [x, y, z] = GRANARY.chute; for (let i = 0; i < 3; i++) emit(SPARK, x + rnd(-6, 6), F + y - 24, z - 44 + rnd(-6, 6), { vx: rnd(-8, 8), vy: -20, vz: -12 + rnd(-8, 8), g: 150, life: 0.45, s0: 2.8, color: GRAIN }); }
            if (!going) { if (!shut().length && pour <= 0.01 && train.mode === 'hitched') { train.grain = 100; start(); } return; }
            t += s; while (next < FLIGHTS.length && FLIGHTS[next][0] <= t && train.mode === 'going') { const n = FLIGHTS[next++][1] + (cock.hp > 0 ? 1 : 0); for (let i = 0; i < n; i++) birds.push(spawnCrow(barn, flown++, eat)); if (cock.hp > 0) playScreech(); }
            if (train.grain <= 0) { train.grain = 0; lose('The wagon is empty!', 'The crows have had the lot', reset); }
        },
        units: () => (going ? living(birds) : [...shut(), ...living([cock])]), up: 14, fight: () => birds.some(u => u.hp > 0 && u.sits), done: () => train.mode === 'there', count: () => (going ? `${Math.max(0, Math.round(train.grain))}%` : `${3 - shut().length}/3`), quiet: () => false, going: () => going, cock,
        goal: () => { if (!going) return shut().length ? _v.copy(shut()[0].group.position).setY(shut()[0].group.position.y + 20) : _v.copy(train.wagonAt); const b = nearest(living(birds).filter(u => u.sits)); return train.blocked ? _v.set(train.blocked.x, F + 90, train.blocked.z) : b ?? _v.copy(train.wagonAt); },
        note: () => (!going ? (shut().length ? 'The grain has stuck in the granary. Fire the mortar ([missile]) at the three hatches in its roof to get it moving.' : 'The grain is running into the wagon. Wait a moment until it is full.') : train.blocked ? 'A bale is blocking Ciapek\'s way. Shoot at it to push it aside.' : train.waits ? 'You are standing in Ciapek\'s way. Drive aside so that he can go on.' : birds.some(u => u.hp > 0 && u.sits) ? 'Crows are eating the grain! Shoot them off the wagon.' : robbed ? 'Stay by the wagon and guard the grain until Ciapek has arrived.' : 'Drive ahead of Ciapek and shoot the bales off his road.'),
        end() {
            clear(birds); clear([cock]); clear(lids); lids.forEach((_, i) => barn.openHatch(i)); const left = going ? Math.max(12, train.grain) : 60; train.finish(); train.grain = left; train.tip(left / 100); playRebirth(); straw(train.heap.position, 20);
        },
    };
}

const fight = bossStage(run => { const barn = barnOf(run); barn.clearWay(); if (barn.train.mode !== 'there') { barn.train.finish(); barn.train.grain = 60; barn.train.tip(0.6); } });
function boss(stage, tools) { const f = fight(stage, tools); return { ...f, end() { f.end?.(); clearDrops(); } }; }

export default {
    map, build: buildBarn, stages: { maze, hens, billiards, grain, boss },
    bosses: { bison: { name: 'THE BISON', title: 'a combine harvester who has not had enough', make: () => spawnBison(current), figure: bisonFigure } },
    step(dt, s, run) {
        const barn = barnOf(run); barn.step(dt, s);
        for (const h of barn.hatches) if (h.open && h.swing < 1) { h.swing = near(h.swing, 1, 0.05 * dt); h.group.rotation.x = 0.28 - 2.1 * h.swing; if (Math.random() < 0.5) emit(GLOW, h.group.position.x, h.group.position.y, h.group.position.z - 20, { life: 0.4, s0: 6, s1: 2, color: GRAIN, a: 0.5 }); }
    },
};
