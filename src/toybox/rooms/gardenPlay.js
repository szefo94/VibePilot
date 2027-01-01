/**
 * What happens in the garden, apart from the order it happens in (garden.js): the bottles, the cows, the sprinkler, the tea set
 * from space and its Mother Saucer.
 *
 *   createGarden(scene)    → garden
 *     garden.step(s)       `s` seconds of the mission
 *     garden.ring(i)       bottle i sounds and lights up; garden.star(i): the star over the fence blinks in its colour
 *     garden.cows          { at, state: 'graze' | 'lift' | 'fall' | 'gone', by }: lift(cow, by), free(cow), take(cow); lost: how many are gone
 *     garden.water()       the sprinkler runs for WATER seconds; wet(p): does it reach p now?
 *     garden.pull(p, s)    the beams draw what is under them upwards: beams [{ at, r, k }]
 *     garden.gnomes        { at, state: 'stands' | 'rises' | 'gone' }; lure(i, to) sends one up into a beam
 *     garden.drowns(p, r)  is p in the paddling pool?
 *     garden.home()        the cows come back by parachute
 *   spawnSaucers(garden, n, covered)   n teacups that go for a cow each and make off with it; covered: glass that only water lifts
 *   spawnTeapot(garden)    the harvester: lifts two at a time and pulls at the plane; only the burner under it can be hurt
 *   spawnMother(garden)    the boss: { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js)
 *        lamps    three, and one more for each cow carried off
 *        greed    she comes after the plane with her beam and swallows what stands under it: lure her over two gnomes
 *        pool     choked, she lies in the paddling pool, her dome cracked
 *        jar      her pilot takes off in his jam jar
 * Every height is measured from the grass.
 */
import { playBeamHum, playBossRoar, playGlass, playNote, playScreech, playWaterJet, _playKeyClick } from '../../audio.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { createExplosion } from '../../effects/effects.js';
import { FIRE, GLOW, PUFF, RING, SPARK, emit, sparkle } from '../../effects/particles.js';
import { airUnits } from '../../entities/registry.js';
import { scene as world } from '../../core/scene.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { mount, nearest, phases, shaken } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, ownShot, sees, shoot, turnTo } from '../toys.js';
import { GARDEN } from './gardenMap.js';
import { shine } from './gardenLight.js';
import * as M from './gardenModels.js';
import { TAU, V, burst, clamp01, ease, near, pick, rnd } from './spaceKit.js';

const F = groundLevel, WATER = 11, REACH = 275, LIFT = 150;
const SPRAY = [0.7, 0.86, 1], GREEN = [0.6, 1, 0.45], GOLD = [1, 0.85, 0.4], SMOKE = [0.75, 0.78, 0.9], CHINA = [0.95, 0.96, 1], GRASS = [0.35, 0.55, 0.25];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3();

export function createGarden(scene) {
    const add = (m, at, ry = 0) => { m.position.copy(at); m.rotation.y = ry; scene.add(m); return m; };
    const bottles = GARDEN.bottles.map((at, i) => { const { glass, water } = M.bottle(i), g = new THREE.Group(); g.add(water, glass); add(g, V([at[0], at[1] + 48, at[2]])); return { g, water, glow: 0, at: V(at) }; });
    const cows = GARDEN.cows.map(([x, z], i) => { const g = new THREE.Group(), { body, head } = M.cow(i); g.add(body, head); add(g, V([x, 2, z]), pick(i + 3) * TAU); return { g, head, at: g.position, home: g.position.clone(), ry: g.rotation.y, state: 'graze', by: null, v: 0, t: i * 2 }; });
    const gnomes = GARDEN.gnomes.map(([x, z], i) => { const m = add(M.gnome(i, true), V([x, 10, z]), Math.atan2(-x, 40 - z)); m.userData.noHit = true; return { m, at: m.position, state: 'stands', k: 0, to: null, from: m.position.clone() }; });
    const jets = add(M.sprinkler(), V([GARDEN.sprinkler[0], 0, GARDEN.sprinkler[2]])), starAt = V(GARDEN.star), [px, pz, pr, ph] = GARDEN.pool; let t = 0, left = 0, blink = 0, tint = GREEN, homing = false;
    const garden = {
        bottles, cows, gnomes, beams: [], lost: 0, get raining() { return left > 0; },
        ring(i) { bottles[i].glow = 1; playNote(GARDEN.notes[i]); sparkle(bottles[i].at, M.TUNES[i][1], 10); },
        star(i) { blink = 1; tint = M.TUNES[i][1]; },
        lift(c, by) { c.state = 'lift'; c.by = by; playScreech('gull'); }, free(c) { if (c.state === 'lift') { c.state = 'fall'; c.v = 0; c.by = null; } },
        take(c) { c.state = 'gone'; c.by = null; c.g.visible = false; garden.lost++; },
        water() { left = WATER; playWaterJet(2.4, 0.7); }, wet: p => left > 0 && left < WATER - 0.6 && Math.hypot(p.x - GARDEN.sprinkler[0], p.z - GARDEN.sprinkler[2]) < REACH && p.y < F + 330,
        pull(p, s) { for (const b of garden.beams) if (p.y < b.at.y - 80 && Math.hypot(p.x - b.at.x, p.z - b.at.z) < b.r) p.y += 24 * b.k * s; },
        lure(i, to) { const o = gnomes[i]; if (o.state === 'stands') { o.state = 'rises'; o.to = to; o.k = 0; } },
        drowns: (p, r) => p.y - r < F + ph - 10 && Math.hypot(p.x - px, p.z - pz) < pr - 8,
        home() { if (homing) return; homing = true; cows.forEach((c, i) => { if (c.state !== 'gone') return; c.state = 'fall'; c.v = 0; c.slow = true; c.g.visible = true; c.at.set(c.home.x, F + 330 + i * 30, c.home.z); }); },
        step(s) {
            t += s;
            bottles.forEach((o, i) => { o.glow = Math.max(0, o.glow - s * 1.3); o.water.material.emissiveIntensity = 0.12 + 1.1 * o.glow; o.g.rotation.z = Math.sin(t * 0.8 + i) * 0.03 + Math.sin(t * 17) * 0.1 * o.glow; if (o.glow > 0.05) shine(o.at, M.TUNES[i][1], 2.6 * o.glow, 330); if (o.glow > 0.5) emit(GLOW, o.at.x, o.at.y, o.at.z, { life: 0.1, s0: 40, s1: 54, color: M.TUNES[i][1], glow: 1, a: 0.35 }); });
            blink = Math.max(0, blink - s * 1.6); if (blink > 0.05) emit(GLOW, starAt.x, starAt.y, starAt.z, { life: 0.07, s0: 60 + 130 * blink, s1: 60 + 130 * blink, color: tint, glow: 1, a: 0.9 }); else emit(GLOW, starAt.x, starAt.y, starAt.z, { life: 0.07, s0: 34, s1: 34, color: [1, 1, 0.9], glow: 1, a: 0.8 });
            for (const c of cows) graze(c, s);
            for (const o of gnomes) if (o.state === 'rises') { o.k = Math.min(1, o.k + s / 1.3); const to = o.to(); o.m.position.lerpVectors(o.from, to, o.k * o.k); o.m.rotation.x += s * 3; o.m.rotation.z += s * 2; if (o.k >= 1) { o.state = 'gone'; o.m.visible = false; } }
            if (left > 0) { left -= s; jets.rotation.y += s * 3.4; for (const side of [-1, 1]) for (let i = 0; i < 4; i++) { const a = jets.rotation.y + side * Math.PI / 2 + rnd(-0.08, 0.08), v = rnd(110, 178); emit(PUFF, jets.position.x + Math.sin(a) * 26, F + 36, jets.position.z + Math.cos(a) * 26, { vx: Math.sin(a) * v, vy: rnd(150, 215), vz: Math.cos(a) * v, g: 150, life: 1.9, s0: 4, s1: 10, color: SPRAY, a: 0.5, glow: 1 }); } }
            if (Math.random() < s * 3) { const a = rnd(0, TAU), r = rnd(150, 620); emit(GLOW, Math.sin(a) * r, F + rnd(20, 130), Math.cos(a) * r, { vx: rnd(-14, 14), vy: rnd(-5, 9), vz: rnd(-14, 14), life: 2.6, s0: 3, s1: 5, color: [0.85, 1, 0.4], glow: 1, a: 0.8 }); } // fireflies
        },
    };
    function graze(c, s) {
        c.t += s;
        if (c.state === 'graze') { const nod = clamp01(Math.sin(c.t * 0.5) * 3); c.head.rotation.x = 0.75 * nod + 0.05 * Math.sin(c.t * 5) * nod; c.head.position.y = 41 - 13 * nod; c.head.rotation.y = Math.sin(c.t * 0.9) * 0.4 * (1 - nod); c.g.rotation.set(0, c.ry, 0); }
        else if (c.state === 'lift') { const to = c.by(); c.at.x += (to.x - c.at.x) * Math.min(1, 2 * s); c.at.z += (to.z - c.at.z) * Math.min(1, 2 * s); c.at.y += 25 * s; c.g.rotation.y += s * 1.8; c.g.rotation.z = Math.sin(c.t * 5) * 0.3; c.head.rotation.x = Math.sin(c.t * 9) * 0.4; }
        else if (c.state === 'fall') { c.v = c.slow ? -46 : c.v - 330 * s; c.at.y += c.v * s; c.at.x += (c.home.x - c.at.x) * Math.min(1, 2.4 * s); c.at.z += (c.home.z - c.at.z) * Math.min(1, 2.4 * s); c.g.rotation.z *= 0.95; if (c.at.y <= c.home.y) { c.at.copy(c.home); c.state = 'graze'; c.slow = false; burst(c.at, 10, { color: GRASS, v: 40, up: 20 }); _playKeyClick(); } }
    }
    return garden;
}

/** Off the field without a bang: it has got what it came for. */
function leave(unit) { unit.hp = 0; world.remove(unit.group); const i = airUnits.indexOf(unit); if (i >= 0) airUnits.splice(i, 1); }
const SUGAR = { toy: 'sugar', speed: 0.8, damage: 7 };

// --- Teacups -----------------------------------------------------------------------------------------------------------------
export function spawnSaucers(garden, n, covered = false) {
    ownShot('sugar', { r: 5, make: M.sugar }); const taken = new Set();
    return Array.from({ length: n }, (_, i) => {
        const group = new THREE.Group(), { body, alien } = M.saucer(i + (covered ? 1 : 0)), glass = covered ? M.cover() : null, ray = M.beam(12, 34, LIFT); group.add(body, alien, ray); if (glass) { glass.userData.noHit = true; group.add(glass); } ray.position.y = -10; ray.visible = false;
        const from = V([(i - (n - 1) / 2) * 330, 560, -620 - i * 40]); group.position.copy(from); shapeOf(group);
        let t = i * 3, wait = 120 + i * 50, cow = null, dry = covered ? 1 : 0, tilt = 0, off = false, numb = 0; const v = new THREE.Vector3();
        const free = () => garden.cows.filter(c => c.state === 'graze' && !taken.has(c));
        const drop = () => { if (cow) { taken.delete(cow); garden.free(cow); cow = null; } };
        const unit = makeUnit({ group, name: 'Teacup', hp: covered ? 70 : 60, color: covered ? '#8fd0ff' : '#a8ff6a', labelY: covered ? 84 : 74, radius: 48, resist: a => { if (dry > 0.5) { for (let k = 0; k < 3; k++) emit(SPARK, group.position.x + rnd(-40, 40), group.position.y + rnd(0, 50), group.position.z + rnd(-40, 40), { vx: rnd(-50, 50), vy: rnd(0, 50), vz: rnd(-50, 50), life: 0.4, s0: 3, s1: 1, color: SPRAY, glow: 1 }); return 0; } return a; }, think(au, dt) {
            const s = dt / TARGET_FPS; t += s; body.rotation.y += s * 2.2; alien.rotation.y = headingToPlayer(group); alien.position.y = 36 + Math.sin(t * 4) * 1.5;
            if (covered && garden.wet(group.position) && dry > 0.5) { dry = 0; numb = 5; drop(); playGlass(0.5); burst(group.position, 16, { color: SPRAY, v: 110, g: 120 }); au.bare = true; } else if (dry < 0.5 && covered && !garden.raining && (dry += s * 0.09) >= 0.5) { dry = 1; au.bare = false; }
            if (glass) { glass.visible = dry > 0.5; }
            if (off) { v.lerp(_v.set(from.x * 0.2, 0, -1).setLength(1.7).setY(1.1), 0.03 * dt); group.position.addScaledVector(v, dt); if (group.position.y > F + 640) leave(au); return; }
            if (!cow) { const list = free(); if (list.length) { cow = list.reduce((a, b) => (a.at.distanceToSquared(group.position) < b.at.distanceToSquared(group.position) ? a : b)); taken.add(cow); } }
            if (cow) _w.copy(cow.home).setY(F + LIFT + 22 + (i % 2) * 14); else _w.set(Math.sin(t * 0.5 + i * 2) * 260, F + 230, 40 + Math.cos(t * 0.5 + i * 2) * 200);
            _v.subVectors(_w, group.position); const d = _v.length(); _v.multiplyScalar(Math.min(1.25, d * 0.03) / Math.max(1, d)); v.lerp(_v, Math.min(1, 0.05 * dt)); if (cow?.state !== 'lift') group.position.addScaledVector(v, dt); else group.position.y = _w.y + Math.sin(t * 3) * 2;
            tilt = near(tilt, cow?.state === 'lift' ? 0 : 0.28, 0.01 * dt); group.rotation.set(v.z * tilt, 0, -v.x * tilt);
            if (cow && cow.state === 'graze' && d < 12 && (numb -= s) <= 0) { garden.lift(cow, () => group.position); playBeamHum(0.5, 0.6); }
            ray.visible = cow?.state === 'lift'; if (ray.visible) ray.run(t);
            if (cow?.state === 'lift' && cow.at.y > group.position.y - 44) { garden.take(cow); burst(group.position, 14, { color: GREEN, v: 60 }); cow = null; off = true; ray.visible = false; playScreech('gull'); return; }
            if ((wait -= dt) > 0) return; _from.set(0, -4, 0).add(group.position); if (!sees(_from, 420)) { wait = 20; return; }
            const at = aimPoint(_from, 0.8); _v.subVectors(at, _from).setLength(48); shoot(_from.add(_v), at, { ...SUGAR, spread: 0.05 }); emit(PUFF, _from.x, _from.y, _from.z, { vy: 6, life: 0.5, s0: 3, s1: 10, color: CHINA, a: 0.6 }); _playKeyClick(); wait = cow?.state === 'lift' ? 230 : 150 + Math.random() * 60;
        } });
        unit.bare = !covered; unit.drop = drop; return unit;
    });
}

// --- The harvester -----------------------------------------------------------------------------------------------------------
export function spawnTeapot(garden) {
    ownShot('drop', { r: 5.4, make: M.drop, straight: true });
    const group = new THREE.Group(), pot = M.teapot(), ray = M.beam(34, 92, 196, 0xffd27a); pot.scale.setScalar(1.15); ray.position.y = -52; group.add(pot, ray); group.position.copy(V([0, 600, -640])); shapeOf(group);
    let t = 0, wait = 130, load = [], hold = 4, pour = 0; const beam = { at: group.position, r: 78, k: 1 }, over = new THREE.Vector3();
    const body = makeUnit({ group, name: 'Teapot', hp: 999, color: '#ffd27a', radius: 90, labelY: 0, resist: () => { emit(SPARK, group.position.x + rnd(-50, 50), group.position.y + rnd(0, 60), group.position.z + rnd(-50, 50), { vy: 30, life: 0.35, s0: 3, s1: 1, color: CHINA, glow: 1 }); return 0; }, think(au, dt) {
        const s = dt / TARGET_FPS; t += s; const list = garden.cows.filter(c => c.state === 'graze'); if (!load.length && list.length && (hold -= s) <= 0) { const a = list[0], b = list.slice(1).reduce((x, y) => (!x || y.home.distanceTo(a.home) < x.home.distanceTo(a.home) ? y : x), null); load = [a, b].filter(Boolean); }
        over.set(0, 0, 0); if (load.length) { for (const c of load) over.add(c.home); over.divideScalar(load.length); } else over.set(Math.sin(t * 0.4) * 200, 0, 60 + Math.cos(t * 0.4) * 160); over.y = F + 262 + Math.sin(t * 1.3) * 6;
        _v.subVectors(over, group.position); const d = _v.length(); group.position.addScaledVector(_v, Math.min(1.3 * dt, d * 0.03 * dt) / Math.max(1, d)); if (load.length && load[0].state === 'graze' && d < 14) { for (const c of load) garden.lift(c, () => _w.copy(c.home).lerp(group.position, 0.45)); playBeamHum(1.2, 0.8); }
        const pulls = load.some(c => c.state === 'lift'); ray.visible = pulls; beam.on = pulls; if (pulls) ray.run(t * 0.7); const i = garden.beams.indexOf(beam); if (pulls && i < 0) garden.beams.push(beam); if (!pulls && i >= 0) garden.beams.splice(i, 1);
        if (pulls && load[0].at.y > group.position.y - 78) { for (const c of load) if (c.state === 'lift') garden.take(c); burst(group.position, 20, { color: GREEN, v: 80 }); load = []; hold = 5; }
        turnTo(group, headingToPlayer(group), 0.03 * dt); pour = Math.max(0, pour - 0.02 * dt); pot.rotation.x = 0.5 * Math.sin(Math.min(1, pour) * Math.PI); group.updateMatrixWorld(true); lamp.seat();
        if ((wait -= dt) > 0) return; _from.set(...M.POT.spout).applyMatrix4(pot.matrixWorld); if (!sees(_from, 460)) { wait = 20; return; } pour = 1; const at = aimPoint(_from, 0.8); for (let k = -1; k <= 1; k++) shoot(_from, at, { toy: 'drop', speed: 0.8, damage: 7, spread: 0.03, turn: k * 0.1 }); playWaterJet(0.4, 0.4); for (let k = 0; k < 6; k++) emit(PUFF, _from.x, _from.y, _from.z, { vx: rnd(-12, 12), vy: rnd(14, 34), vz: rnd(-12, 12), life: 1.2, s0: 4, s1: 16, a: 0.4 }); wait = 130;
    } });
    const lamp = mount({ parent: pot, mesh: M.burner(), at: M.POT.flame, scale: 1.15, name: 'Burner', hp: 170, color: '#ff9a3a', radius: 34, labelY: -40 });
    lamp.unit.end = () => { for (const c of load) garden.free(c); load = []; garden.beams.length = 0; if (body.hp > 0) { createExplosion(group.position, 1.4); playGlass(1); burst(group.position, 40, { color: CHINA, v: 190, g: 170, s0: 8, s1: 5 }); leave(body); } };
    return lamp.unit;
}

// --- The Mother Saucer --------------------------------------------------------------------------------------------------------
const LAMP_HP = 65, PILOT = 520, JAR = 190, GNOMES = 2;
export function spawnMother(garden) {
    ownShot('sugar', { r: 5, make: M.sugar });
    const { group, spin, bowl, holes, belly } = M.mother(), D = M.MOTHER, count = 3 + Math.min(3, garden.lost), ray = M.beam(38, 96, 300); ray.position.y = -36; ray.visible = false; group.add(ray); group.position.copy(V([0, 620, -900])); shapeOf(group);
    const jar = new THREE.Group(), little = M.pod(); jar.add(little.body, little.jar); const [px, pz] = GARDEN.pool;
    let t = 0, rise = 0, a = 0, wait = 150, volley = 0, hang = 0, eaten = 0, victim = -1, swoon = 0, fall = -1, fly = 0, path = 0; const v = new THREE.Vector3(), beam = { at: group.position, r: 80, k: 1.1 }, crash = new THREE.Vector3(), out = new THREE.Vector3();
    const ringing = at => { for (let i = 0; i < 2; i++) emit(SPARK, at.x + rnd(-90, 90), at.y + rnd(-10, 40), at.z + rnd(-90, 90), { vx: rnd(-60, 60), vy: rnd(10, 60), vz: rnd(-60, 60), life: 0.4, s0: 3, s1: 1, color: CHINA, glow: 1 }); };
    const body = makeUnit({ group, name: 'Mother Saucer', hp: 5000, color: '#a8ff6a', xp: 0, boss: true, radius: 150, think() {}, resist: n => { if (fight.index === 2) hurt.add(n); else if (fight.index === 0) share.add(n); if (fight.index !== 2) ringing(group.position); return 0; } });
    const lamps = Array.from({ length: count }, (_, i) => { const b = i / count * TAU; return Object.assign(mount({ parent: spin, mesh: M.lamp(), at: [Math.sin(b) * D.rim, 14, Math.cos(b) * D.rim], name: 'Lamp', hp: LAMP_HP, color: '#c8ff8a', radius: 26, labelY: 30 }), { lit: 0 }); }), share = shaken(lamps, 0.25), left = () => lamps.filter(o => o.alive).length;
    const gnomesLeft = () => garden.gnomes.map((o, i) => ({ i, o })).filter(({ o }) => o.state === 'stands'), bait = () => gnomesLeft().reduce((x, y) => (x && x.o.at.distanceToSquared(plane.position) <= y.o.at.distanceToSquared(plane.position) ? x : y), null)?.o ?? null;
    const seat = () => { group.updateMatrixWorld(true); for (const o of lamps) o.seat(); if (fight.index < 3) { jar.position.set(0, 66, 0).applyMatrix4(spin.matrixWorld); jar.quaternion.copy(group.quaternion); jar.rotateY(headingToPlayer(jar)); } };
    /** After what is at `x`, `z`, but never into the tree, and not over the edge of the garden. */
    const chase = (x, z, speed, dt) => { _v.set(Math.max(-290, Math.min(330, x)), 0, Math.max(-250, Math.min(370, z))); _v.x -= group.position.x; _v.z -= group.position.z; const d = _v.length(); _v.multiplyScalar(Math.min(speed, d * 0.03) / Math.max(1, d)); v.lerp(_v, Math.min(1, 0.03 * dt)); group.position.addScaledVector(v, dt); group.rotation.set(v.z * 0.22, 0, -v.x * 0.22); };
    const unit = makeUnit({ group: jar, name: 'Mother Saucer', hp: PILOT, color: '#a8ff6a', xp: 400, boss: true, radius: 40, resist: n => { if (fight.index < 2) ringing(jar.position); return fight.take(n); },
        think(au, dt) {
            const s = dt / TARGET_FPS, i = fight.index; t += s; spin.rotation.y += s * [0.5, 0.9, 2.4, 0][i]; holes.material.emissiveIntensity = i > 2 ? 0 : 0.7 + 0.5 * Math.sin(t * (3 + 3 * i));
            if (rise < 1) { rise = Math.min(1, rise + s * 0.28); group.position.lerpVectors(_v.set(0, F + 640, -900), _w.set(0, F + D.height, -60), ease(rise)); seat(); if (rise >= 1) playBossRoar(); return; }
            if (i === 0) { a += s * 0.35; chase(Math.sin(a) * 210, 20 + Math.cos(a) * 170, 0.8, dt); group.position.y = near(group.position.y, F + D.height - 40 + 24 * Math.sin(t * 0.8), 0.5 * dt); for (const o of lamps) { o.lit = Math.max(0, o.lit - 0.02 * dt); if (o.alive && o.lit > 0) emit(GLOW, o.at.x, o.at.y + 8, o.at.z, { life: 0.08, s0: 22 + 40 * (1 - o.lit), s1: 30, color: GREEN, glow: 1, a: 0.6 }); }
                if ((wait -= dt) <= 0 && !state._playerDown) { const o = nearest(lamps); if (!o) return; if (!o.charge) { o.charge = true; o.lit = 1; wait = 26; } else { o.charge = false; _from.copy(o.at).y += 8; const at = aimPoint(_from, 0.95), n = ++volley % 3 ? 2 : 4; for (let k = 0; k < n; k++) shoot(_from, at, { ...SUGAR, speed: 0.95, spread: 0.02, turn: (k - (n - 1) / 2) * 0.09 }); _playKeyClick(); wait = between(70 + 8 * left(), 26); } }
            } else if (i === 1) greed(s, dt);
            else if (i === 2) wreck(s, dt);
            else flee(s, dt);
            seat();
        } });
    /** She wants the plane: what stands under her beam goes up with it. */
    function greed(s, dt) {
        ray.visible = swoon <= 0; ray.run(t); beam.k = swoon <= 0 ? 1.1 : 0; group.position.y = near(group.position.y, F + D.height - (swoon > 0 ? 26 * Math.sin(swoon * 9) : 0), 0.7 * dt);
        if (swoon > 0) { swoon -= s; group.rotation.z = Math.sin(swoon * 7) * 0.24 * swoon; if (Math.random() < s * 30) emit(FIRE, group.position.x + rnd(-60, 60), group.position.y - 20, group.position.z + rnd(-60, 60), { vy: 30, life: 0.6, s0: 9, s1: 3, a: 0.9 }); return; }
        if (victim >= 0) { if (garden.gnomes[victim].state === 'gone') { victim = -1; eaten++; swoon = 2.6; createExplosion(_v.copy(group.position).setY(group.position.y - 20), 1.1); playGlass(1); burst(_v, 30, { color: [0.6, 0.6, 0.58], v: 150, g: 160, s0: 7, s1: 4 }); } group.position.addScaledVector(v, dt * 0.2); return; }
        if (state._playerDown) chase(0, 20, 0.5, dt); else chase(plane.position.x, plane.position.z, 0.66, dt);
        const under = gnomesLeft().find(({ o }) => Math.hypot(o.at.x - group.position.x, o.at.z - group.position.z) < 74); if (under) { if ((hang += s) > 0.35) { hang = 0; victim = under.i; garden.lure(victim, () => _w.copy(group.position).setY(group.position.y - 40)); playBeamHum(1, 1); } } else hang = 0;
        if ((wait -= dt) <= 0 && !state._playerDown) { const b = t * 2; _from.set(Math.sin(b) * 120, -6, Math.cos(b) * 120).add(group.position); const at = aimPoint(_from, 0.75, 0.4); for (let k = -1; k <= 1; k++) shoot(_from, at, { ...SUGAR, speed: 0.75, spread: 0.03, turn: k * 0.16 }); wait = between(100); }
    }
    function wreck(s, dt) {
        ray.visible = false;
        if (fall >= 0 && fall < 1) { fall = Math.min(1, fall + s / 1.9); group.position.lerpVectors(crash, _v.set(px, F + 62, pz), fall); group.position.y += Math.sin(fall * Math.PI) * 60; group.rotation.set(0.2 * fall, 0, 0.9 * Math.sin(fall * 7) * (1 - fall) + 0.24 * fall); emit(PUFF, group.position.x, group.position.y, group.position.z, { vy: 20, life: 2, s0: 20, s1: 60, color: SMOKE, a: 0.5 });
            if (fall >= 1) { playWaterJet(2, 1); createExplosion(group.position, 1.4); for (let k = 0; k < 90; k++) { const b = rnd(0, TAU), w = rnd(60, 210); emit(PUFF, px + Math.sin(b) * 90, F + 50, pz + Math.cos(b) * 90, { vx: Math.sin(b) * w, vy: rnd(120, 300), vz: Math.cos(b) * w, g: 260, life: 1.8, s0: 7, s1: 15, color: SPRAY, a: 0.6, glow: 1 }); } } return; }
        group.position.y = F + 62 + Math.sin(t * 2.2) * 4; group.rotation.x = 0.2 + Math.sin(t * 1.7) * 0.05; if (Math.random() < s * 20) emit(SPARK, group.position.x + rnd(-60, 60), group.position.y + 60, group.position.z + rnd(-60, 60), { vx: rnd(-60, 60), vy: rnd(40, 110), vz: rnd(-60, 60), g: 160, life: 0.7, s0: 3, s1: 1, color: GOLD, glow: 1 }); if (Math.random() < s * 14) { const b = spin.rotation.y; emit(PUFF, px + Math.sin(b) * 140, F + 60, pz + Math.cos(b) * 140, { vx: Math.sin(b) * 120, vy: 90, vz: Math.cos(b) * 120, g: 150, life: 1.4, s0: 5, s1: 14, color: SPRAY, a: 0.6 }); }
        if ((wait -= dt) <= 0 && !state._playerDown) { _from.copy(group.position).y += 84; const at = aimPoint(_from, 0.75, 0.4), n = ++volley % 3 ? 3 : 10; for (let k = 0; k < n; k++) shoot(_from, at, { ...SUGAR, speed: 0.75, spread: 0.03, turn: n > 3 ? k / n * TAU : (k - 1) * 0.15 }); wait = between(n > 3 ? 95 : 65); }
    }
    /** Round the garden in his jar, and sugar lumps behind him for whoever follows. */
    function flee(s, dt) {
        fly = Math.min(1, fly + s * 0.7); path += s * 0.17; const b = path * TAU / 3, r = 300 + 60 * Math.sin(path * 5); _v.set(60 + Math.sin(b) * r, F + 265 + 60 * Math.sin(path * 7), 20 + Math.cos(b) * r * 0.9); _w.lerpVectors(out, _v, ease(fly)); const vx = _w.x - jar.position.x, vz = _w.z - jar.position.z; jar.position.copy(_w); jar.rotation.set(vz * 0.25, Math.atan2(vx, vz), -vx * 0.25 + Math.sin(t * 5) * 0.12);
        emit(FIRE, jar.position.x, jar.position.y - 20, jar.position.z, { vx: rnd(-10, 10), vy: -60, vz: rnd(-10, 10), life: 0.4, s0: 12, s1: 3, a: 0.9 }); if (Math.random() < s * 12) emit(PUFF, jar.position.x, jar.position.y - 26, jar.position.z, { vy: -10, life: 1.8, s0: 8, s1: 26, color: SMOKE, a: 0.4 });
        if ((wait -= dt) <= 0 && !state._playerDown) { _from.copy(jar.position); const at = aimPoint(_from, 0.8); for (const k of [-1, 1]) shoot(_from, at, { ...SUGAR, spread: 0.05, turn: k * 0.05 }); wait = between(85); }
    }
    const hurt = shaken([{ at: jar.position, get alive() { return unit.hp > 0 && fight.index === 2; }, get unit() { return unit; } }], 0.6);
    const fight = phases(() => unit.hp, [
        { note: () => tr`She is china all round, and shots bounce off. Shoot out the lamps on her rim. Lamps left: ${left()}.`, done: () => rise >= 1 && !left(), aim: () => (nearest(lamps)?.at ?? group.position) },
        { title: 'She wants you on her plate', sub: 'Her beam swallows whatever is under it, and she follows you. Lead her over the garden gnomes: concrete will lie heavy in her belly.', enter() { garden.beams.push(beam); playBeamHum(1.6, 1.2); playBossRoar(); wait = 120; }, done: () => eaten >= GNOMES && swoon <= 1.4, trigger: () => { const o = bait(); return o && victim < 0 && swoon <= 0 ? { at: o.at, by: 'fly' } : null; }, note: () => (victim >= 0 ? 'She is swallowing a gnome. Stay near until it is gone!' : swoon > 0 ? tr`That gnome was heavy. Lead her to the next one. Swallowed: ${eaten} of ${GNOMES}.` : tr`Fly low over a GNOME: she follows you and sucks it up with her beam. Swallowed: ${eaten} of ${GNOMES}.`), aim: () => { const o = bait(); return o ? _w.copy(o.at).setY(F + 170) : group.position; } },
        { title: 'Splashdown!', sub: 'She has fallen into the paddling pool, and her glass dome is cracked. Fire at the dome.', floor: JAR, open: () => fall >= 1, enter() { garden.beams.length = 0; crash.copy(group.position); fall = 0; wait = 150; ray.visible = false; playScreech('gull'); }, note: () => (fall < 1 ? 'She is going down!' : 'Her dome is cracked: FIRE!'), aim: () => _w.set(0, 60, 0).add(group.position) },
        { title: 'The pilot bails out', sub: 'The captain is getting away in a jam jar. Fly after him and shoot the jar down!', floor: 0, enter() { out.copy(jar.position); fly = 0; path = 0.7; bowl.visible = holes.visible = false; body.hp = 0; const i = airUnits.indexOf(body); if (i >= 0) airUnits.splice(i, 1); createExplosion(group.position, 1.3); playGlass(1); burst(jar.position, 40, { color: [0.8, 0.84, 0.88], v: 190, g: 170, s0: 7, s1: 4 }); wait = 90; }, note: () => 'Fly after the jam jar and shoot it down!', aim: () => _w.copy(jar.position).setY(jar.position.y + 14) },
    ]);
    seat();
    return { unit, fight, body, lamps, count, eaten: () => eaten, afloat: () => fall >= 1, tick(dt) { if (unit.hp > 0) { share.step(); hurt.step(); fight.step(dt); } },
        end() { garden.beams.length = 0; world.remove(group); garden.home(); burst(jar.position, 40, { kind: SPARK, color: GREEN, v: 190, glow: 1, s0: 6, s1: 2 }); emit(RING, jar.position.x, jar.position.y, jar.position.z, { life: 0.8, s0: 20, s1: 190, color: GREEN, glow: 1 }); },
        maxHp: PILOT + count * LAMP_HP, hp: () => Math.max(0, unit.hp) + lamps.reduce((n, o) => n + Math.max(0, o.unit.hp), 0), angry: () => fight.index > 0, belly };
}
