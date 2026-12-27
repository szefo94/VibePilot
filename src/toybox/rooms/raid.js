/**
 * The raid under the World Tree, a Toybox place in files of its own (toybox/rooms.js): nine short phases in three camps, after the great
 * defences of the raid games. The moth-eaten climb out of an old wardrobe and want the light of the tree; three camps of toys stand in
 * their way, each higher up the valley and each as large as a whole other place. In every camp there are two waves and then a captain, in the last the lord himself.
 *   1 bears    (tin soldiers) teddies at the gate, and menders who sew them up again     2 moths     eat the banner off its mast
 *   3 captain  Frostislav or Baron Nightcap (drawn)
 *   4 spiders  (cymbal monkeys) wind the drummers in     5 giants    each bursts into three; the great drum throws them back
 *   6 captain  the Rocking Khan or Cinderbelly (drawn)
 *   7 coals    (the grove) set the roots on fire: dew from the spring     8 wyrms     carry off the fireflies who will be needed in
 *   9 boss     Archimoth
 * Nobody stands about before his hour: they all come out of holes in the air (raidPortal.js), the waves by three roads at once. Between two
 * camps there is a flight in a current of warm air (raidFlight.js)
 * A camp can fall: then only that phase begins again. raidMap.js has the measures, raidLook.js draws the place, raidPlay.js and
 * raidBosses.js say how everybody behaves, raidTalk.js what they say.
 */
import { _playCollectCyan, playGlass, playWaterJet } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, SPARK, emit } from '../../effects/particles.js';
import { onHook } from '../../game/hooks.js';
import { setWind } from '../../player/mount.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { radioStory } from '../../ui/questHud.js';
import { solidWorld } from '../../world/solidWorld.js';
import { gryphon } from '../crafts/gryphon.js';
import { hills } from '../hills.js';
import { banner } from '../hud.js';
import { STAGES, heal } from '../stages.js';
import { trigger } from '../triggers.js';
import { spawnArchimoth, spawnFrost, spawnNightcap, spawnRogal, spawnStove } from './raidBosses.js';
import { journey } from './raidFlight.js';
import { buildRaid, lookFrom } from './raidLook.js';
import { CAMPS, GATES, GROVE, RAID_MAP as map, STARTS, ground } from './raidMap.js';
import { heap } from './raidModels.js';
import { createRaid, horn, lengthOf, spawnCoal, spawnCocoon, spawnMender, spawnMoth, spawnScuttle, spawnSpider, spawnTeddy, spawnWyrm } from './raidPlay.js';
import { entrance } from './raidPortal.js';
import { talk } from './raidTalk.js';
import { V, burst, clear, nearest, rnd } from './spaceKit.js';

const F = groundLevel;
let current = null, dark = null, foe = null; // the raid, what a boss calls when he has won, and the boss in hand { unit, fight, kind }
const HIGH = { archimoth: 290, frost: 170, rogal: 170, stove: 215 }, tall = (g, high) => (g.visible ? [{ x: g.position.x, z: g.position.z, r: 55, foot: 0, top: g.position.y - F + high }] : []);
onHook('playerFired', weapon => { if (weapon === 'cry') current?.cry(); });
const alive = list => list.filter(u => u.hp > 0), camp = () => tr`camp: ${Math.ceil(current.hold)} %`;
function raidOf(run) {
    if (!run.room.raid) { hills(solidWorld(), (x, z) => F + ground(x, z)); run.room.raid = createRaid(scene, run.list[0].camp); setWind(run.room.raid.current.wind); run.room.hazards = () => (foe?.unit.hp > 0 && foe.unit.group.visible && foe.fight.trigger() ? tall(foe.unit.group, HIGH[foe.kind] ?? 0) : []); }
    return (current = run.room.raid);
}
/** A stage in a camp the player has not reached yet begins with the way there: `make` is called when he has. */
function there(stage, tools, make) {
    const raid = raidOf(tools.run); if (raid.camp >= stage.camp) return make();
    raid.march(stage.camp); radioStory(talk(`way${stage.camp}`)[0]); let way = journey(raid, stage.camp), now = null;
    const on = () => now ?? way;
    return {
        get starts() { return on().starts; }, get up() { return now ? now.up : 0; }, step(dt, s) { if (now) { now.step(dt, s); return; } way.step(s); if (way.done()) { way.end(); raid.portals.move(stage.camp); now = make(); } }, done: () => !!now && now.done(),
        end() { (now ?? way).end(); if (!now) raid.portals.move(stage.camp); }, units: () => on().units(), goal: () => on().goal(), fight: () => !!now && now.fight(), note: () => on().note(), count: () => now?.count() ?? '', get way() { return !now; }, get boss() { return now?.boss; },
    };
}
/** What the phases have in common: the camp that is defended, what is said, the holes they come out of, and the way back when it falls. */
const phase = (stage, tools, make) => there(stage, tools, () => {
    const raid = raidOf(tools.run), { title, sub, begin, doors = [0, 1, 2], ...rest } = make(raid); let lost = false; const start = () => { for (const i of doors) raid.portals.doors[i].open(); begin(raid); }; raid.stand(); say(stage, 0); start();
    const again = () => { lost = false; raid.stand(); rest.end?.(); start(); };
    return { up: 26, fight: () => true, count: camp, ...rest, starts: STARTS[stage.camp],
        step(dt, s) { rest.step(dt, s); if (raid.hold <= 0 && !lost) { lost = true; tools.lose(title, sub, again); } },
        end() { rest.end?.(); raid.foes = () => []; raid.portals.shut(); say(stage, 1); } };
});
const say = (stage, part) => { const lines = talk(stage.id ?? stage.kind)[part]; if (lines) radioStory(lines); };
/** The horn that opens each camp: blown, it calls the defenders to arms; if nobody blows it, they come all the same. */
function call(raid, i, sub) {
    let blown = false; const o = horn(i, () => { blown = true; raid.eager = 26; heal(10); _playCollectCyan(); for (let k = 0; k < 14; k++) { const [x, y, z] = GATES[i][k % 3].on(rnd(-60, 60), 6); emit(SPARK, x, y + 60, z, { vy: 40, life: 1, s0: 4, s1: 1, color: [1, 0.85, 0.4], glow: 1 }, rnd(0, 0.5)); } banner('To arms!', sub); });
    return { get open() { return o.trigger.armed; }, at: o.trigger.at, step: dt => o.trigger.step(dt), rest: () => o.trigger.rest(), blown: () => blown, dispose: o.dispose };
}
const foremost = units => units.reduce((a, b) => (a && (a.s ?? 0) >= (b.s ?? 0) ? a : b), null)?.group.position ?? null;

// --- 1: teddies at the tin gate, and she who mends them -------------------------------------------------------------------------
function bears(stage, tools) {
    const WAVES = [[0, [[0, -16], [0, 16], [0, 0]]], [16, [[1, -14], [1, 14], [1, 0]], [1, 26]], [36, [[2, -14], [2, 14], [0, -12], [0, 12]], [2, 30]]], roads = CAMPS[0].roads; // [when, [road, side] of each, the mender's]
     let raid, bugle, units, heaps, t, sent, over;
    const begin = r => { raid = r; units = []; heaps = []; t = sent = 0; over = 0; raid.foes = () => units; bugle?.dispose(); bugle = call(raid, 0, 'The tin soldiers load faster now'); };
    const bear = (i, o) => { const u = spawnTeddy(raid, i, { path: roads[o.gate], ...o }); u.lane = o; u.look = i; units.push(u); return u; };
    const fell = u => { const mesh = heap(), at = u.group.position.clone(); at.y = F + ground(at.x, at.z); mesh.position.copy(at); scene.add(mesh); const h = { at, mesh, k: 0, t: 0, done: false, back() { gone(h); bear(u.look, { ...u.lane, s: u.s, hp: 40 }); burst(at, 12, { color: [0.92, 0.88, 0.78], v: 46 }); if (!raid.told) { raid.told = true; banner('She has sewn him up again!', 'Shoot the MENDER with the needle first.'); } } }; heaps.push(h); };
    const gone = h => { h.done = true; scene.remove(h.mesh); }, menders = () => units.filter(u => u.hp > 0 && u.name === 'Mender'), close = () => menders().filter(u => u.group.position.distanceTo(plane.position) < 420), beating = () => units.filter(u => u.hp > 0 && u.there); // (at a gate)
    return phase(stage, tools, () => ({ title: 'The tin gate has fallen', sub: 'The soldiers wind each other up and defend the gate once more. Help them again.', begin,
        step(dt, s) {
            t += s; bugle.step(dt); if (t > 16 && bugle.open) bugle.rest(); if (sent === 0 && !bugle.blown() && t < 9) return;
            if (sent && sent < WAVES.length && !alive(units).length) t = Math.max(t, WAVES[sent][0] - 1); // (nobody left: the next at once)
            while (sent < WAVES.length && t > WAVES[sent][0] + 1) { const [, lanes, seam] = WAVES[sent++]; lanes.forEach(([gate, side], i) => bear(sent * 4 + i, { gate, side, s: i % 2 * 26 })); if (seam) units.push(spawnMender(raid, sent, { path: roads[seam[0]], side: seam[1], heaps })); }
            for (const u of units) if (u.hp <= 0 && !u.over) { u.over = true; if (u.name !== 'Mender') fell(u); }
            for (const h of heaps) if (!h.done && ((h.t += s) > 14 || (!menders().length && h.t > 5))) gone(h);
            if (sent === WAVES.length && !alive(units).length) over += s; else over = 0;
        },
        done: () => over > 0.6, units: () => { const m = close(); return m.length ? m : alive(units); }, goal: () => (bugle.open && !alive(units).length ? bugle.at : nearest(close()) ?? nearest(beating()) ?? foremost(units.filter(u => u.hp > 0 && u.name !== 'Mender')) ?? nearest(menders()) ?? bugle.at), fight: () => alive(units).length > 0,
        note: () => (bugle.open && !alive(units).length ? 'Fly through the ring over the BUGLE: it calls the soldiers, and the camp wakes up.' : beating().length && !close().length ? 'They are at the GATE already. Shoot them before they break it down.' : menders().length ? 'The MENDER sews the fallen up again. Shoot her first.' : 'Teddies come up the road. Shoot them before they get to the gate.'),
        end() { bugle?.dispose(); for (const h of heaps ?? []) if (!h.done) gone(h); clear(units ?? []); },
    }));
}
// --- 2: clothes moths on the banner --------------------------------------------------------------------------------------------
function moths(stage, tools) {
    let raid, units, t, sent; const N = [5, 6], begin = r => { raid = r; units = []; t = sent = 0; raid.foes = () => units.filter(u => u.sat); };
    return phase(stage, tools, () => ({ title: 'The banner is gone', sub: 'The moths have eaten the banner to the last thread. The camp hangs up its spare one: guard this one better.', begin, up: 0,
        step(dt, s) { t += s; if (sent < 2 && t > [1, 13][sent]) { for (let i = 0; i < N[sent]; i++) units.push(spawnMoth(raid, i + sent * 5)); sent++; } },
        done: () => sent === 2 && !alive(units).length, units: () => alive(units), goal: () => nearest(alive(units)) ?? raid.banner.at, count: () => tr`banner: ${Math.ceil(current.hold)} %`,
        note: () => (units.some(u => u.hp > 0 && u.sat) ? 'They are EATING the banner! Shoot them, or fly past so close that your wind blows them off.' : 'Clothes moths are flying at the banner on the mast. Shoot them on the way.'), end() { clear(units ?? []); },
    }));
}
// --- 3 and 6: a captain of the moth-eaten ---------------------------------------------------------------------------------------
/** The fight itself, behind the hole he steps out of. */
function fightOf(stage, tools, fight, kind) {
    const raid = current, { boss } = fight, comes = entrance(raid, boss, stage.camp), status = boss.status; foe = { unit: boss.unit, fight: boss.fight, kind }; boss.status = () => (comes.out ? status() : null);
    return { ...fight, starts: STARTS[stage.camp], step(dt, s) { comes.step(s); if (!comes.out) return; fight.step(dt, s); boss.tick(dt); }, done: () => comes.out && fight.done(), fight: () => comes.out && fight.fight(), goal: () => (comes.out ? fight.goal() : raid.portals.rift.at), note: () => (comes.out ? fight.note() : 'Moths are eating a HOLE in the sky. Keep your distance: somebody big will come out of it.'), end() { fight.end(); comes.end(); say(stage, 1); } };
}
const captain = (stage, tools) => there(stage, tools, () => { raidOf(tools.run).stand(); say(stage, 0); return fightOf(stage, tools, STAGES.boss({ boss: stage.captain }, tools), stage.captain.kind); });
// --- 4: yarn spiders and the drummers -------------------------------------------------------------------------------------------
/** The great drum: over it, and everything on the road feels it. */
const bigDrum = (raid, onBeat) => trigger({ at: raid.drum.root.position.clone().add(new THREE.Vector3(0, 52, 0)), r: 40, label: 'drum', onSet() { raid.beat(); onBeat(); } });
function spiders(stage, tools) {
    const WAVES = [[0, [[0, -10], [0, 10], [1, 0]]], [12, [[1, -10], [1, 10], [2, 0]]], [25, [[2, -10], [2, 10], [0, 0], [1, 0]]]], roads = CAMPS[1].roads.map((r, i) => [...r, GATES[1][i].on(0, -40).filter((_, k) => k !== 1)]); let raid, bongo, units, skins, t, sent, big, rest;
    const begin = r => { raid = r; units = []; skins = []; t = sent = rest = 0; raid.foes = () => units; bongo?.dispose(); bongo = call(raid, 1, 'The monkeys beat their cymbals to pieces'); big?.dispose(); big = bigDrum(raid, () => { rest = 9; for (const u of alive(units)) u.stun(5); banner('BOOM!', 'The spiders have forgotten which leg comes next'); }); big.arm(); };
    const free = () => raid.players.filter(d => !d.wrapped).length;
    return phase(stage, tools, () => ({ title: 'Not a cymbal to be heard', sub: 'All the drummers are wound in yarn. They cut each other out and begin again: shoot the spiders sooner.', begin, up: 22,
        step(dt, s) {
            t += s; bongo.step(dt); if (t > 16 && bongo.open) bongo.rest(); big.step(dt); if (!big.armed && (rest -= s) <= 0) big.arm(); if (sent === 0 && !bongo.blown() && t < 9) return;
            while (sent < WAVES.length && t > WAVES[sent][0] + 1) { const lanes = WAVES[sent++][1]; lanes.forEach(([gate, side], i) => units.push(spawnSpider(raid, sent * 3 + i, { path: roads[gate], side }))); }
            for (const d of raid.players) if (d.wrapped && !skins.some(u => u.of === d && u.hp > 0)) { const u = spawnCocoon(raid, d); skins.push(u); banner('A drummer is wound in!', 'Shoot the yarn off him, and he will drum again.'); }
            for (const u of skins) if (u.hp <= 0 && !u.over) { u.over = true; u.of.wrapped = false; u.of.k = 0; playGlass(0.2); burst(u.of.at, 26, { color: [0.85, 0.3, 0.4], v: 90, s0: 3, s1: 7 }); }
            raid.hold = 100 * free() / raid.players.length;
        },
        done: () => sent === WAVES.length && !alive(units).length, units: () => [...alive(units), ...alive(skins)], fight: () => alive(units).length > 0, goal: () => (bongo.open && !alive(units).length ? bongo.at : nearest(alive(skins)) ?? nearest(alive(units)) ?? bongo.at), count: () => tr`drummers: ${free()}/${raid.players.length}`,
        note: () => (bongo.open && !alive(units).length ? 'Fly through the ring over the little DRUM: it calls the monkeys to the camp.' : alive(skins).length ? 'A drummer is wound in yarn. Shoot the YARN off him, and he will drum again.' : big.armed ? 'Yarn spiders are coming! Fly over the GREAT DRUM on its tower: its boom makes them stagger. Then shoot them.' : 'Yarn spiders are after the drummers. Shoot them before they wind them in.'),
        end() { bongo?.dispose(); big?.dispose(); clear([...units ?? [], ...skins ?? []]); },
    }));
}
// --- 5: patchwork giants ----------------------------------------------------------------------------------------------------------
function giants(stage, tools) {
    const roads = CAMPS[1].roads, near = u => u.s > lengthOf(roads[u.gate]) - 250; let raid, units, t, sent, big, rest, t0; // (each of the three by a road of his own)
    const begin = r => { raid = r; units = []; t = sent = rest = 0; t0 = 0; raid.foes = () => units; big?.dispose(); big = bigDrum(raid, () => { rest = 11; for (const u of alive(units)) u.push?.(u.name === 'Patchwork giant' ? 105 : 160); banner('BOOM!', 'That has thrown them back down the road'); }); big.arm(); };
    const large = () => alive(units).filter(u => u.name === 'Patchwork giant');
    return phase(stage, tools, () => ({ title: 'The gate is firewood', sub: 'The gate has fallen. The monkeys build it up again: this time shoot the bears further from it.', begin,
        step(dt, s) {
            t += s; big.step(dt); if (!big.armed && (rest -= s) <= 0) big.arm();
            while (sent < 3 && t > [1, 13, 26][sent]) { units.push(Object.assign(spawnTeddy(raid, sent, { path: roads[sent], gate: sent, giant: true }), { gate: sent })); sent++; }
            for (const u of [...units]) if (u.hp <= 0 && !u.over) { u.over = true; if (u.name !== 'Patchwork giant') continue; const at = u.group.position.clone().setY(u.group.position.y + 70); burst(at, 40, { color: [0.92, 0.88, 0.78], v: 130, s0: 6, s1: 18 }); for (let i = 0; i < 3; i++) units.push(Object.assign(spawnTeddy(raid, t0++, { path: roads[u.gate], gate: u.gate, s: Math.max(0, u.s - 20 + i * 14), side: (i - 1) * 14, hp: 40, fall: at }), { gate: u.gate })); if (t0 < 4) banner('He was only stitched together', 'And now there are three of them'); }
        },
        done: () => sent === 3 && !alive(units).length, units: () => alive(units), up: 30, goal: () => { const g = large().find(near); return (g && big.armed ? big.at : null) ?? foremost(alive(units)) ?? V([GATES[1][0].x, 180, GATES[1][0].z]); },
        note: () => (big.armed && alive(units).some(near) ? 'They are close to the gate. Fly over the GREAT DRUM on its tower: the boom throws them back.' : large().length ? 'The GIANT is three bears in one. Shoot him down on the road, as far from the gate as you can.' : 'The giant has fallen apart into small bears. Shoot them quickly, before they get to the gate.'), end() { big?.dispose(); clear(units ?? []); },
    }));
}
// --- 7: coals on the roots ----------------------------------------------------------------------------------------------------------
function coals(stage, tools) {
    let raid, bell, spring, scuttles, units, t, dew, rest, n; const at = V([GROVE.pond[0], CAMPS[2].top + 44, GROVE.pond[1]]), lit = () => raid.fires.filter(f => f.lit);
    const begin = r => {
        raid = r; units = []; t = dew = rest = n = 0; bell?.dispose(); bell = call(raid, 2, 'The gnomes are up, every one of them'); spring?.dispose(); spring = trigger({ at, r: 42, label: 'dew', onSet() { dew = 3; rest = 1.5; playWaterJet(0.5); burst(at, 20, { color: [0.6, 0.9, 1], v: 60, up: 50, g: 90, s0: 5, s1: 3 }); } }); spring.arm();
        const aim = () => { const free = raid.fires.map((f, i) => i).filter(i => !raid.fires[i].lit && !units.some(u => u.hp > 0 && u.root === i)); return free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * raid.fires.length); };
        const fire = from => { const i = aim(), u = spawnCoal(raid, from, raid.fires[i].at, { land: () => raid.kindle(i) }); u.root = i; n++; units.push(u); }; scuttles = [1, 2].map(k => spawnScuttle(raid, CAMPS[2].roads[k][2], fire, 2 + 3 * (k - 1))); raid.foes = () => scuttles;
    };
    const left = () => alive(scuttles), burning = () => lit().reduce((a, b) => (a && a.at.distanceTo(plane.position) <= b.at.distanceTo(plane.position) ? a : b), null)?.at, over = q => q && q.clone().setY(q.y + 80);
    return phase(stage, tools, () => ({ doors: [], title: 'The roots are burning', sub: 'The roots have burnt. The gnomes carry water all night, and you try once more: put the fires out sooner.', begin,
        step(dt, s) {
            t += s; bell.step(dt); if (t > 14 && bell.open) bell.rest(); spring.step(dt); if (dew < 3 && !spring.armed && (rest -= s) <= 0) spring.arm();
            for (const u of units) if (u.spent && u.hp > 0) clear([u]); raid.hold = Math.max(0, raid.hold - lit().length * 0.6 * s);
            if (dew > 0 && !state._playerDown) { const p = plane.position; if (Math.random() < 0.5) emit(GLOW, p.x + rnd(-6, 6), p.y - 5, p.z + rnd(-6, 6), { vy: -10, life: 0.5, s0: 2 + dew * 1.5, s1: 1, color: [0.6, 0.9, 1], glow: 1 }); if (raid.fires.some(f => f.lit && p.y - f.at.y < 120 && Math.hypot(p.x - f.at.x, p.z - f.at.z) < 75) && raid.douse(p, 75)) { dew--; playWaterJet(0.4); _playCollectCyan(); } }
            if (raid.eager > 0 && lit().length > 2 && Math.random() < s * 0.12) raid.douse(lit()[0].at, 4);
        },
        done: () => !left().length && !lit().length && !alive(units).length, units: () => [...alive(units), ...left()], up: 24, fight: () => (lit().length < 3 && left().length > 0) || (!lit().length && alive(units).length > 0),
        goal: () => (bell.open && !n ? bell.at : lit().length && (lit().length > 2 || !left().length) ? (dew ? over(burning()) : at) : nearest(left()) ?? nearest(alive(units)) ?? at), count: () => tr`tree: ${Math.ceil(raid.hold)} % · dew ${dew}/3`,
        note: () => (bell.open && !n ? 'Fly through the ring over the DEW BELL: it wakes the gnomes.' : lit().length > 2 || (lit().length && !left().length) ? (dew ? tr`You carry dew. Fly low over the BURNING ROOTS, and it falls by itself. Roots on fire: ${lit().length}.` : 'The roots are burning. Fetch DEW to put them out: fly through the ring over the spring.') : left().length ? 'Now shoot the two COAL SCUTTLES, one on each side: they throw burning coals at the roots. You can shoot the coals in the air, too.' : 'One more dragon is in the air. Shoot the jars off it.'),
        end() { bell?.dispose(); spring?.dispose(); clear([...units ?? [], ...scuttles ?? []]); for (const f of raid?.fires ?? []) f.lit = false; },
    }));
}
// --- 8: coat-hanger wyrms with the fireflies ------------------------------------------------------------------------------------
function wyrms(stage, tools) {
    let raid, units, jars; const begin = r => { raid = r; jars = 0; units = [0, 1].map(i => spawnWyrm(raid, i, () => { jars++; raid.glow(jars); if (jars === 3) banner('Half of them are free', 'They fly up to the crown and wait'); })); raid.foes = () => []; };
    const parts = () => units.flatMap(u => (u.hp > 0 ? (u.left() ? u.jars.filter(j => j.alive).map(j => j.unit) : [u]) : []));
    return phase(stage, tools, () => ({ doors: [], title: '', sub: '', begin, up: 0, step() {}, done: () => !alive(units).length, units: parts, goal: () => nearest(parts()), count: () => tr`fireflies: ${jars}/6`,
        note: () => (jars < 6 ? 'The dragons are of wire, and every shot goes through. Shoot the JARS off the hangers, to free the fireflies.' : 'The jars are gone, and nothing holds them together. Now shoot the DRAGONS themselves.'), end() { for (const u of units) clear([...u.jars.map(j => j.unit), u]); raid.glow(6); } }));
}

export default {
    map, build: buildRaid, craft: gryphon, skin: 'grove', // (the look of the HUD: toybox/skins)
    stages: { bears, moths, captain, spiders, giants, coals, wyrms, boss: (stage, tools) => there(stage, tools, () => { dark = tools.lose; const raid = raidOf(tools.run); raid.stand(); raid.glow(6); say(stage, 0); return fightOf(stage, tools, STAGES.boss(stage, tools), 'archimoth'); }) },
    bosses: {
        frost: { name: 'FROSTISLAV', title: 'forgotten at the bottom of the freezer', make: () => spawnFrost(current) },
        nightcap: { name: 'BARON NIGHTCAP', title: 'he sings you to sleep', make: () => spawnNightcap(current) },
        rogal: { name: 'THE ROCKING KHAN', title: 'now he does the riding', make: () => spawnRogal(current) },
        stove: { name: 'CINDERBELLY', title: 'the stove from the nursery', make: () => spawnStove(current) },
        archimoth: { name: 'ARCHIMOTH', title: 'lord of the moth-eaten', make: () => spawnArchimoth(current, dark) },
    },
    step(dt, s, run) { raidOf(run).step(dt, s); lookFrom(plane.position.x, plane.position.z); },
};
