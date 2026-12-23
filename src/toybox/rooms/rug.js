/**
 * The road rug, a Toybox place in files of its own (toybox/rooms.js), driven through in a toy tank:
 *   dominoes   three things hold the gate to the town: one to shoot at, one round a corner, one behind the gate
 *   pins       ten skittles on the polished floor · jumps   hoops over the rulers, which only the spring reaches
 *   town       wind-up tanks, and a music box that winds them up again · flags   three flags to raise and to hold
 *   boss       the Crusher or the Nutcracker (rugCrusher.js, rugNutcracker.js)
 * rugMap.js has the measures, rugLook.js draws the room, rugModels.js has what moves in it, rugPlay.js says how that behaves.
 */
import { _playCollectGreen, _playKillConfirm, playNote, playRebirth } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { invalidateShape } from '../../combat/hitShapes.js';
import { createExplosion } from '../../effects/effects.js';
import { sparkle } from '../../effects/particles.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { struck, tank } from '../../player/vehicles/tank.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { hoopModel } from '../models.js';
import { STAGES, heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { crusherFigure, spawnCrusher } from './rugCrusher.js';
import { buildRug } from './rugLook.js';
import { BOX, FLAGS, HOLDS, MAT, RAMPS, REMOTE, RUG_MAP as map } from './rugMap.js';
import * as M from './rugModels.js';
import { nutcrackerFigure, spawnNutcracker } from './rugNutcracker.js';
import { V, clank, clearDrops, createRug, spawnTank, tumble } from './rugPlay.js';

const F = groundLevel, TAU = Math.PI * 2;
const _v = new THREE.Vector3();
const nearest = list => list.reduce((a, b) => (a && a.group.position.distanceToSquared(plane.position) <= b.group.position.distanceToSquared(plane.position) ? a : b), null)?.group.position ?? null;
const awake = list => list.filter(u => u.hp > 0 && !u.asleep), rid = list => { for (const u of list) if (u.hp > 0) { u.hp = 0; destroyAirUnit(u, { reward: false }); } };
const PLACE = {}; let current = null;
const rugOf = run => {
    if (run.room.rug) return run.room.rug;
    const rug = run.room.rug = current = createRug(scene), remote = M.remoteModel(); remote.root.position.set(REMOTE.x, F, REMOTE.z); remote.root.rotation.y = REMOTE.yaw; scene.add(remote.root);
    const box = M.musicBox(); box.root.position.copy(V([BOX.x, 0, BOX.z])); scene.add(box.root); rug.solids.add({ k: 'cyl', id: 'music', cx: BOX.x, cz: BOX.z, r: 38, y0: F, y1: F + 90, m: 2 });
    Object.assign(PLACE, { box, remote: Object.assign(remote, { press: 0 }) }); rug.tanks = [];
    return rug;
};

/** Something still that is shot at or lobbed at: a unit without a mind. */
const target = (mesh, at, ry, { hp = 10, only = null, name, up = 0, radius = 26 }) => {
    const group = new THREE.Group(); group.add(mesh); group.position.copy(V(at)); group.rotation.y = ry; scene.add(group);
    const u = makeUnit({ group, name, hp, color: '#ff5a4a', labelY: 0, radius, think() {}, resist: (n, weapon) => (only && !only.includes(weapon) ? 0 : n) }); u.aimUp = up; return u;
};

function dominoes(stage, { run }) {
    const rug = rugOf(run), said = [['The first row runs', 'Two more hold the book'], ['Round the corner!', 'A shell that has bounced hits half as hard again'], ['The peg is off', 'That is what the mortar is for']];
    const units = [target(M.button(), HOLDS.west, Math.PI, { name: 'Button', up: 21 }), target(M.button(), HOLDS.east, Math.PI / 2, { name: 'Button', up: 21 }), target(new THREE.Mesh(new THREE.BoxGeometry(24, 74, 24), new THREE.MeshBasicMaterial({ visible: false })).translateY(37), HOLDS.peg, 0, { name: 'Clothes peg', only: ['missile', 'bomb'] })];
    const done = [false, false, false], left = () => units.filter(u => u.hp > 0), way = ['Shoot the bullseye by the wall', 'The second bullseye hides round the corner: bounce a shell off the wall', 'The peg stands behind the book: mortar, over the top'];
    return {
        step() { units.forEach((u, i) => { if (u.hp > 0 || done[i]) return; done[i] = true; rug.let(i); banner(...said[i]); heal(10); }); },
        units: left, up: 20, fight: () => true, done: () => rug.open, count: () => `${3 - left().length}/3`,
        goal: () => (left().length ? _v.copy(left()[0].group.position).setY(F + (left()[0] === units[2] ? 170 : 40)) : V([0, 60, -26])), note: () => (left().length ? way[units.indexOf(left()[0])] : 'There it goes…'),
        end() { rid(units); rug.unlock(); },
    };
}

function pins(stage, { run }) {
    rugOf(run); const units = [], need = 16, racks = [[MAT.x, MAT.z + 20, 0], [-560, -350, -Math.PI / 2], [440, -380, 0.9]]; let sink = 0;
    const topple = (u, dx, dz, push = 1) => { const g = u.group.position, d = Math.hypot(dx, dz) || 1; u.hp = 0; u.down = true; const m = M.pin(); m.position.copy(g); m.scale.setScalar(1.1); scene.add(m); tumble(m, new THREE.Vector3(dx / d * 1.5, 1.1, dz / d * 1.5), { life: 5, floor: 9 }); u.wave = { t: 7, dx: dx / d, dz: dz / d, push }; destroyAirUnit(u, { reward: false }); u.group.visible = false; sink++; if (sink === need) _playKillConfirm(); };
    for (const [cx, cz, yaw] of racks) for (let r = 0; r < 3; r++) for (let i = 0; i <= r; i++) { // three racks of six
        const u0 = (i - r / 2) * 40, v0 = r * 34, sin = Math.sin(yaw), cos = Math.cos(yaw);
        const group = new THREE.Group(), m = M.pin(); m.scale.setScalar(1.1); group.add(m); group.position.copy(V([cx + u0 * cos + v0 * sin, 0, cz - u0 * sin + v0 * cos])); scene.add(group);
        const u = makeUnit({ group, name: 'Skittle', hp: 10, color: '#fff3dc', labelY: 0, radius: 14, resist: n => { const v = struck(group); topple.v = v ? [v.x, v.z] : null; return n; }, think(self) { const t = tank.drive, dx = group.position.x - t.x, dz = group.position.z - t.z; if (Math.hypot(dx, dz) < 27) topple(self, dx + t.vx * 12, dz + t.vz * 12, 0.6 + Math.hypot(t.vx, t.vz) * 0.5); } });
        u.cheatDeath = () => { const g = group.position, v = topple.v ?? [g.x - plane.position.x, g.z - plane.position.z]; topple(u, ...v, topple.v ? 1 : 1.6); return true; }; u.aimUp = 26; units.push(u);
    }
    const up = () => units.filter(u => !u.down);
    return {
        step(dt) { for (const u of units) if (u.wave && u.wave.t > 0 && (u.wave.t -= dt) <= 0 && u.wave.push > 0.5) // each has less of it to pass on
                 for (const o of up()) { const dx = o.group.position.x - u.group.position.x, dz = o.group.position.z - u.group.position.z, d = Math.hypot(dx, dz); if (d < 56 && (dx * u.wave.dx + dz * u.wave.dz) / d > 0.55) topple(o, dx + u.wave.dx * 20, dz + u.wave.dz * 20, u.wave.push * 0.6); } },
        units: up, up: 26, fight: () => true, done: () => sink >= need, count: () => `${Math.min(sink, need)}/${need}`, goal: () => nearest(up()), note: () => 'Shell, mortar or the spring: straight through the middle', end() { rid(up()); },
    };
}

function jumps(stage, { run }) {
    rugOf(run); let n = 0, t = 0;
    const at = RAMPS.map(r => ({ v: V([r.x + Math.sin(r.yaw) * (r.l + 34), r.h + 30, r.z + Math.cos(r.yaw) * (r.l + 34)]), yaw: r.yaw })), hoops = at.map(({ v, yaw }) => { const h = hoopModel(); h.position.copy(v); h.rotation.y = yaw; h.scale.setScalar(34); scene.add(h); return h; });
    return {
        step(dt) {
            t += dt; hoops.forEach((h, i) => { h.material.emissive.setHex(i === n ? 0xffb020 : 0); h.visible = i >= n; h.scale.setScalar(i === n ? 35 + 1.6 * Math.sin(t * 0.12) : 30); });
            if (n < at.length && !state._playerDown && plane.position.distanceToSquared(at[n].v) < 34 ** 2) { sparkle(at[n].v, [1, 0.85, 0.4], 30); _playCollectGreen(); heal(10); n++; }
        },
        done: () => n >= at.length, goal: () => at[n]?.v ?? null, count: () => `${n}/${at.length}`, note: () => 'Drive up the ruler and let the spring go at its end', end() { for (const h of hoops) { scene.remove(h); h.material.dispose(); } },
    };
}

// "Wlazł kotek na płotek", an old Polish nursery tune, as the box plays it: [midi, beats]
const TUNE = [[67, 1], [64, 1], [64, 1], [65, 1], [62, 1], [62, 1], [60, 0.5], [64, 0.5], [67, 2], [67, 1], [64, 1], [64, 1], [65, 1], [62, 1], [62, 1], [60, 0.5], [64, 0.5], [60, 2]];
const tanksOf = (rug, list, hunt) => { const units = list.map(([kind, x, z], i) => spawnTank(rug, kind, { x, z }, { hunt, wait: 100 + i * 40 })); rug.tanks.push(...units); return units; };

function town(stage, { run }) {
    const rug = rugOf(run), { box } = PLACE; rug.unlock(); rug.wound = true;
    let wait = 0, note = 0, late = false; const units = tanksOf(rug, [['scout', -160, 330], ['scout', 160, 330], ['brick', -160, 570], ['howitzer', 480, 570]]);
    const music = makeUnit({ group: box.root, name: 'Music box', hp: 320, color: '#ffd23a', labelY: 112, radius: 50, think(au, dt) {
        box.plates.rotation.y += 0.011 * dt; box.drum.rotation.y -= 0.03 * dt; box.crank.rotation.x += 0.09 * dt; if ((wait -= dt / TARGET_FPS) > 0) return;
        const [midi, beats] = TUNE[note++ % TUNE.length]; wait = beats * 0.36; playNote(midi + 12, Math.max(0.12, 0.7 - box.root.position.distanceTo(plane.position) / 1100));
    }, resist(n, weapon) {
        if (weapon !== 'bullet') return n * 0.7; const v = struck(box.root); if (!v) return n;
        const a = Math.atan2(-v.x, -v.z) - box.plates.rotation.y, third = TAU / 3, off = Math.abs(((a % third) + third * 1.5) % third - third / 2); // from the middle of the nearest plate
        if (off < 0.6) { clank(_v.copy(box.root.position).setY(F + 30)); return 0; } return n;
    } });
    music.kind = 'box'; music.aimUp = 30; invalidateShape(box.root);
    music.cheatDeath = () => { music.hp = 0.001; music.userData.decoy = true; music.resist = () => 0; music.think = () => {}; music.label.sprite.visible = false; rug.wound = false; createExplosion(_v.copy(box.root.position).setY(F + 40), 0.8); box.plates.visible = false; box.crank.visible = false; _playKillConfirm(); banner('The music has stopped', 'Nobody winds them up any more'); return true; };
    const playing = () => rug.wound;
    return {
        step() { if (!playing() && !late) { late = true; units.push(...tanksOf(rug, [['brick', 160, 570], ['scout', -480, 330], ['scout', 480, 90], ['howitzer', -480, 570]])); } },
        units: () => (playing() ? [music, ...awake(units)] : awake(units)), up: 20, fight: () => true, done: () => !playing() && late && units.every(u => u.hp <= 0), count: () => (playing() ? '♪' : `${units.filter(u => u.hp <= 0).length}/${units.length}`),
        goal: () => (playing() ? _v.copy(box.root.position).setY(F + 60) : nearest(awake(units))), note: () => (playing() ? (units.some(u => u.asleep) ? 'They are being wound up again! Stop the music box: shoot between its plates' : 'Stop the music box on the square: shoot between its plates') : 'The steel plate is only in front: flank it, bank a shell, or drop one on it'),
        end() { rug.wound = false; rid(units); clearDrops(); music.hp = 0; destroyAirUnit(music, { reward: false }); scene.add(box.root); box.root.visible = true; box.plates.visible = box.crank.visible = false; },
    };
}

function flags(stage, { run }) {
    const rug = rugOf(run); rug.unlock(); const poles = FLAGS.map(([x, z]) => { const m = M.flagModel(); m.root.position.copy(V([x, 0, z])); scene.add(m.root); return { ...m, x, z, up: 0, set: false }; });
    let t = 0; const units = tanksOf(rug, [['scout', 160, 330], ['brick', -160, 570]]), waves = [[['scout', -160, 90], ['howitzer', 160, 570]], [['brick', 480, 90], ['scout', 160, 90]], []];
    const near = (o, p) => Math.hypot(p.x - o.x, p.z - o.z) < 62, prey = () => { const o = poles.find(q => q.set) ?? null; return o; };
    return {
        step(dt, s) {
            t += dt;
            for (const o of poles) {
                const mine = !state._playerDown && near(o, tank.drive), theirs = awake(units).some(u => near(o, u.group.position)), was = o.up;
                o.up = Math.max(0, Math.min(1, o.up + (mine && !theirs ? s / 4 : theirs && !mine ? -s / 7 : 0))); o.flag.position.set(2, 30 + 70 * o.up, 0); o.flag.rotation.y = 0.5 + Math.sin(t * 0.05 + o.x) * 0.15;
                const p = o.flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 0.16 - t * 0.14) * p.getX(i) * 0.07); p.needsUpdate = true;
                if (o.up >= 1 && was < 1 && !o.set) { o.set = true; playRebirth(); heal(25); sparkle(V([o.x, 120, o.z]), [1, 0.85, 0.4], 30); const k = poles.filter(q => q.set).length; units.push(...tanksOf(rug, waves[k - 1], prey)); banner(tr`Flag ${k}/3 is up`, k < 3 ? 'They have seen it: here they come' : 'The town is yours'); }
                if (o.set && o.up <= 0) { o.set = false; banner('A flag is down!', 'Raise it again'); }
            }
        },
        units: () => awake(units), up: 20, fight: () => false, done: () => poles.every(o => o.set), count: () => `${poles.filter(o => o.set).length}/3`,
        goal: () => { const o = poles.filter(q => !q.set).sort((a, b) => Math.hypot(a.x - plane.position.x, a.z - plane.position.z) - Math.hypot(b.x - plane.position.x, b.z - plane.position.z))[0]; return o ? V([o.x, 60, o.z]) : null; },
        note: () => { const o = poles.find(q => !q.set && near(q, tank.drive)); return !o ? 'Drive up to a flag and stay by it' : awake(units).some(u => near(o, u.group.position)) ? 'Not while they are here: drive them off' : tr`Up it goes: ${Math.round(o.up * 100)}%`; },
        end() { rid(units); clearDrops(); for (const o of poles) { o.up = 1; o.flag.position.y = 100; } },
    };
}

function boss(stage, tools) {
    rugOf(tools.run).unlock(); const fight = STAGES.boss(stage, tools);
    return { ...fight, step(dt, s) { fight.step(dt, s); fight.boss.tick(dt); }, end() { fight.end?.(); clearDrops(); } };
}

export default {
    map, build: buildRug, stages: { dominoes, pins, jumps, town, flags, boss },
    bosses: {
        crusher: { name: 'THE CRUSHER', title: 'remote-controlled, out of control', make: () => spawnCrusher(current, PLACE.remote), figure: crusherFigure },
        nutcracker: { name: 'THE NUTCRACKER', title: 'he has seen harder nuts than you', make: () => spawnNutcracker(current), figure: nutcrackerFigure },
    },
    step(dt, s, run) { rugOf(run).step(s, dt); const { remote } = PLACE; remote.press = Math.max(0, remote.press - s * 0.5); remote.key.position.y = 15 - 3 * Math.min(1, remote.press * 3); },
};
