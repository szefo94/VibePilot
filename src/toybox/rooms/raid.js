/**
 * The raid under the World Tree, a Toybox place in files of its own (toybox/rooms.js): nine short phases in three camps, after the great
 * defences of the raid games. The moth-eaten climb out of an old wardrobe and want the light of the tree; three camps of toys stand in
 * their way, each higher up the valley. In every camp there are two waves and then a captain, in the last the lord himself.
 *   1 bears    (tin soldiers) teddies at the gate, and menders who sew them up again     2 moths     eat the banner off its mast
 *   3 captain  Frostislav or Baron Nightcap (drawn)
 *   4 spiders  (cymbal monkeys) wind the drummers in     5 giants    each bursts into three; the great drum throws them back
 *   6 captain  the Rocking Khan or Cinderbelly (drawn)
 *   7 coals    (the grove) set the roots on fire: dew from the spring     8 wyrms     carry off the fireflies who will be needed in
 *   9 boss     Archimoth, who has come a camp nearer each time
 * A camp can fall: then only that phase begins again. raidMap.js has the measures, raidLook.js draws the place, raidPlay.js and
 * raidBosses.js say how everybody behaves, raidTalk.js what they say.
 */
import { _playCollectCyan, playGlass, playWaterJet } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, SPARK, emit } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { radioStory } from '../../ui/questHud.js';
import { banner } from '../hud.js';
import { STAGES, heal } from '../stages.js';
import { trigger } from '../triggers.js';
import { spawnArchimoth, spawnFrost, spawnNightcap, spawnRogal, spawnStove } from './raidBosses.js';
import { buildRaid } from './raidLook.js';
import { CAMPS, GROVE, RAID_MAP as map, STARTS, ground } from './raidMap.js';
import { heap } from './raidModels.js';
import { GATES, createRaid, horn, raidFigure, spawnCoal, spawnCocoon, spawnMender, spawnMoth, spawnScuttle, spawnSpider, spawnTeddy, spawnWyrm } from './raidPlay.js';
import { talk } from './raidTalk.js';
import { V, bossStage, burst, clear, nearest, rnd } from './spaceKit.js';

const F = groundLevel;
let current = null, dark = null, foe = null; // the raid, what a boss calls when he has won, and the boss in hand { unit, fight, kind }
const HIGH = { archimoth: 290, frost: 170, rogal: 170, stove: 215 }, tall = (g, high) => (g.visible ? [{ x: g.position.x, z: g.position.z, r: 55, foot: 0, top: g.position.y - F + high }] : []);
const alive = list => list.filter(u => u.hp > 0), camp = () => tr`camp: ${Math.ceil(current.hold)} %`;
function raidOf(run) {
    if (!run.room.raid) { run.room.raid = createRaid(scene, run.list); run.room.hazards = () => [...tall(run.room.raid.figure('archimoth'), HIGH.archimoth), ...(foe?.unit.hp > 0 && foe.fight.trigger() ? tall(foe.unit.group, HIGH[foe.kind] ?? 0) : [])]; }
    return (current = run.room.raid);
}
/** What all nine have in common: the camp that is defended, what is said, and the way back when it falls. */
function phase(stage, { run, lose }, { title, sub, begin, ...rest }) {
    const raid = raidOf(run); raid.march(stage.camp); raid.stand(); say(stage, 0); begin(raid); let lost = false;
    const again = () => { lost = false; raid.stand(); rest.end?.(); begin(raid); };
    return { up: 26, fight: () => true, count: camp, ...rest, starts: STARTS[stage.camp],
        step(dt, s) { rest.step(dt, s); if (raid.hold <= 0 && !lost) { lost = true; lose(title, sub, again); } },
        end() { rest.end?.(); raid.foes = () => []; say(stage, 1); } };
}
const say = (stage, part) => { const lines = talk(stage.id ?? stage.kind)[part]; if (lines) radioStory(lines); };
/** The horn that opens each camp: blown, it calls the defenders to arms; if nobody blows it, they come all the same. */
function call(raid, i, sub) {
    let blown = false; const o = horn(i, () => { blown = true; raid.eager = 26; heal(10); _playCollectCyan(); for (let k = 0; k < 14; k++) { const [x, y, z] = GATES[i].on(rnd(-90, 90), 20); emit(SPARK, x, y + 60, z, { vy: 40, life: 1, s0: 4, s1: 1, color: [1, 0.85, 0.4], glow: 1 }, rnd(0, 0.5)); } banner('To arms!', sub); });
    return { get open() { return o.trigger.armed; }, at: o.trigger.at, step: dt => o.trigger.step(dt), rest: () => o.trigger.rest(), blown: () => blown, dispose: o.dispose };
}
const foremost = units => units.reduce((a, b) => (a && (a.s ?? 0) >= (b.s ?? 0) ? a : b), null)?.group.position ?? null;

// --- 1: teddies at the tin gate, and she who mends them -------------------------------------------------------------------------
function bears(stage, tools) {
    const WAVES = [[0, [-24, 0, 24]], [11, [-26, 0, 26], 34], [24, [-30, -10, 10, 30], -34]], path = CAMPS[0].way; let raid, bugle, units, heaps, t, sent, over;
    const begin = r => { raid = r; units = []; heaps = []; t = sent = 0; over = 0; raid.foes = () => units; bugle?.dispose(); bugle = call(raid, 0, 'The tin soldiers load faster now'); };
    const bear = (i, o) => { const u = spawnTeddy(raid, i, { path, ...o }); u.lane = o.side; u.look = i; units.push(u); return u; };
    const fell = u => { const mesh = heap(), at = u.group.position.clone(); at.y = F + ground(at.x, at.z); mesh.position.copy(at); scene.add(mesh); const h = { at, mesh, k: 0, t: 0, done: false, back() { gone(h); bear(u.look, { side: u.lane, s: u.s, hp: 40 }); burst(at, 12, { color: [0.92, 0.88, 0.78], v: 46 }); if (!raid.told) { raid.told = true; banner('She has sewn him up again!', 'Get the MENDER with the needle first'); } } }; heaps.push(h); };
    const gone = h => { h.done = true; scene.remove(h.mesh); }, menders = () => units.filter(u => u.hp > 0 && u.name === 'Mender');
    return phase(stage, tools, { title: 'The tin gate has fallen', sub: 'The soldiers wind each other up and try again', begin,
        step(dt, s) {
            t += s; bugle.step(dt); if (t > 16 && bugle.open) bugle.rest(); if (sent === 0 && !bugle.blown() && t < 9) return;
            while (sent < WAVES.length && t > WAVES[sent][0] + 1) { const [, lanes, seam] = WAVES[sent++]; lanes.forEach((side, i) => bear(sent * 4 + i, { side, s: i % 2 * 26 })); if (seam) units.push(spawnMender(raid, sent, { path, side: seam, heaps })); }
            for (const u of units) if (u.hp <= 0 && !u.over) { u.over = true; if (u.name !== 'Mender') fell(u); }
            for (const h of heaps) if (!h.done && ((h.t += s) > 14 || (!menders().length && h.t > 5))) gone(h);
            if (sent === WAVES.length && !alive(units).length) over += s; else over = 0;
        },
        done: () => over > 0.6, units: () => { const m = menders(); return m.length ? m : alive(units); }, goal: () => (bugle.open && !alive(units).length ? bugle.at : nearest(menders()) ?? foremost(alive(units)) ?? bugle.at), fight: () => alive(units).length > 0,
        note: () => (bugle.open && !alive(units).length ? 'Fly through the ring over the BUGLE: the camp will wake up' : menders().length ? 'The MENDER sews the fallen up again: get her first' : 'Teddies on the road: keep them off the gate'),
        end() { bugle?.dispose(); for (const h of heaps ?? []) if (!h.done) gone(h); clear(units ?? []); },
    });
}
// --- 2: clothes moths on the banner --------------------------------------------------------------------------------------------
function moths(stage, tools) {
    let raid, units, t, sent; const N = [5, 6], begin = r => { raid = r; units = []; t = sent = 0; raid.foes = () => units.filter(u => u.sat); };
    return phase(stage, tools, { title: 'The banner is gone', sub: 'Eaten to the last thread. They hang up the spare one', begin, up: 0,
        step(dt, s) { t += s; if (sent < 2 && t > [1, 13][sent]) { for (let i = 0; i < N[sent]; i++) units.push(spawnMoth(raid, i + sent * 5)); sent++; } },
        done: () => sent === 2 && !alive(units).length, units: () => alive(units), goal: () => nearest(alive(units)) ?? raid.banner.at, count: () => tr`banner: ${Math.ceil(current.hold)} %`,
        note: () => (units.some(u => u.hp > 0 && u.sat) ? 'They are EATING the banner: shoot them, or fly past so close that they are blown off' : 'Clothes moths, straight for the banner on the mast'), end() { clear(units ?? []); },
    });
}
// --- 3 and 6: a captain of the moth-eaten ---------------------------------------------------------------------------------------
function captain(stage, tools) {
    const raid = raidOf(tools.run); raid.march(stage.camp); raid.stand(); say(stage, 0); const fight = STAGES.boss({ boss: stage.captain }, tools); foe = { unit: fight.boss.unit, fight: fight.boss.fight, kind: stage.captain.kind };
    return { ...fight, starts: STARTS[stage.camp], step(dt, s) { fight.step(dt, s); fight.boss.tick(dt); }, end() { fight.end(); say(stage, 1); } };
}
// --- 4: yarn spiders and the drummers -------------------------------------------------------------------------------------------
/** The great drum: over it, and everything on the road feels it. */
const bigDrum = (raid, onBeat) => trigger({ at: raid.drum.root.position.clone().add(new THREE.Vector3(0, 52, 0)), r: 40, label: 'drum', onSet() { raid.beat(); onBeat(); } });
function spiders(stage, tools) {
    const WAVES = [[0, [-20, 6, 28]], [12, [-24, 0, 24]], [25, [-28, -8, 12, 30]]], path = [...CAMPS[1].way, GATES[1].on(0, 60).filter((_, i) => i !== 1)]; let raid, bongo, units, skins, t, sent, big, rest;
    const begin = r => { raid = r; units = []; skins = []; t = sent = rest = 0; raid.foes = () => units; bongo?.dispose(); bongo = call(raid, 1, 'The monkeys beat their cymbals to pieces'); big?.dispose(); big = bigDrum(raid, () => { rest = 9; for (const u of alive(units)) u.stun(5); banner('BOOM!', 'The spiders have forgotten which leg comes next'); }); big.arm(); };
    const free = () => raid.players.filter(d => !d.wrapped).length;
    return phase(stage, tools, { title: 'Not a cymbal to be heard', sub: 'All wound in. They cut each other out, and begin again', begin, up: 22,
        step(dt, s) {
            t += s; bongo.step(dt); if (t > 16 && bongo.open) bongo.rest(); big.step(dt); if (!big.armed && (rest -= s) <= 0) big.arm(); if (sent === 0 && !bongo.blown() && t < 9) return;
            while (sent < WAVES.length && t > WAVES[sent][0] + 1) { const lanes = WAVES[sent++][1]; lanes.forEach((side, i) => units.push(spawnSpider(raid, sent * 3 + i, { path, side }))); }
            for (const d of raid.players) if (d.wrapped && !skins.some(u => u.of === d && u.hp > 0)) { const u = spawnCocoon(raid, d); skins.push(u); banner('A drummer is wound in!', 'Shoot the yarn off him'); }
            for (const u of skins) if (u.hp <= 0 && !u.over) { u.over = true; u.of.wrapped = false; u.of.k = 0; playGlass(0.2); burst(u.of.at, 26, { color: [0.85, 0.3, 0.4], v: 90, s0: 3, s1: 7 }); }
            raid.hold = 100 * free() / raid.players.length;
        },
        done: () => sent === WAVES.length && !alive(units).length, units: () => [...alive(units), ...alive(skins)], fight: () => alive(units).length > 0, goal: () => (bongo.open && !alive(units).length ? bongo.at : nearest(alive(skins)) ?? nearest(alive(units)) ?? bongo.at), count: () => tr`drummers: ${free()}/${raid.players.length}`,
        note: () => (bongo.open && !alive(units).length ? 'Through the ring over the little DRUM: call the monkeys' : alive(skins).length ? 'Shoot the YARN off the drummer who is wound in' : big.armed ? 'Yarn spiders! The GREAT DRUM on its tower makes them stagger: fly over it' : 'Yarn spiders are after the drummers: shoot them'),
        end() { bongo?.dispose(); big?.dispose(); clear([...units ?? [], ...skins ?? []]); },
    });
}
// --- 5: patchwork giants ----------------------------------------------------------------------------------------------------------
function giants(stage, tools) {
    const path = CAMPS[1].way; let raid, units, t, sent, big, rest, t0;
    const begin = r => { raid = r; units = []; t = sent = rest = 0; t0 = 0; raid.foes = () => units; big?.dispose(); big = bigDrum(raid, () => { rest = 11; for (const u of alive(units)) u.push?.(u.name === 'Patchwork giant' ? 105 : 160); banner('BOOM!', 'That has thrown them back down the road'); }); big.arm(); };
    const large = () => alive(units).filter(u => u.name === 'Patchwork giant');
    return phase(stage, tools, { title: 'The gate is firewood', sub: 'The monkeys build it up again, faster this time', begin,
        step(dt, s) {
            t += s; big.step(dt); if (!big.armed && (rest -= s) <= 0) big.arm();
            while (sent < 3 && t > [1, 13, 26][sent]) { units.push(spawnTeddy(raid, sent, { path, side: [0, -18, 18][sent], giant: true })); sent++; }
            for (const u of [...units]) if (u.hp <= 0 && !u.over) { u.over = true; if (u.name !== 'Patchwork giant') continue; const at = u.group.position.clone().setY(u.group.position.y + 70); burst(at, 40, { color: [0.92, 0.88, 0.78], v: 130, s0: 6, s1: 18 }); for (let i = 0; i < 3; i++) units.push(spawnTeddy(raid, t0++, { path, s: Math.max(0, u.s - 20 + i * 14), side: (i - 1) * 26, hp: 40, fall: at })); if (t0 < 4) banner('He was only stitched together', 'And now there are three of them'); }
        },
        done: () => sent === 3 && !alive(units).length, units: () => alive(units), up: 30, goal: () => { const g = large().find(u => u.s > 190); return (g && big.armed ? big.at : null) ?? foremost(alive(units)) ?? V([GATES[1].x, 120, GATES[1].z]); },
        note: () => (big.armed && alive(units).some(u => u.s > 190) ? 'They are close: beat the GREAT DRUM on its tower, it throws them back' : large().length ? 'Three bears in one: bring the GIANT down on the road, far from the gate' : 'The small ones, quickly'), end() { big?.dispose(); clear(units ?? []); },
    });
}
// --- 7: coals on the roots ----------------------------------------------------------------------------------------------------------
function coals(stage, tools) {
    let raid, bell, spring, scuttle, units, t, dew, rest, n; const at = V([GROVE.pond[0], CAMPS[2].top + 44, GROVE.pond[1]]), lit = () => raid.fires.filter(f => f.lit);
    const begin = r => {
        raid = r; units = []; t = dew = rest = n = 0; bell?.dispose(); bell = call(raid, 2, 'The gnomes are up, every one of them'); spring?.dispose(); spring = trigger({ at, r: 42, label: 'dew', onSet() { dew = 3; rest = 1.5; playWaterJet(0.5); burst(at, 20, { color: [0.6, 0.9, 1], v: 60, up: 50, g: 90, s0: 5, s1: 3 }); } }); spring.arm();
        const aim = () => { const free = raid.fires.map((f, i) => i).filter(i => !raid.fires[i].lit && !units.some(u => u.hp > 0 && u.root === i)); return free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * raid.fires.length); };
        scuttle = spawnScuttle(raid, [330, -236], from => { const i = aim(), u = spawnCoal(raid, from, raid.fires[i].at, { land: () => raid.kindle(i) }); u.root = i; n++; units.push(u); }); raid.foes = () => [scuttle];
    };
    const burning = () => lit().reduce((a, b) => (a && a.at.distanceTo(plane.position) <= b.at.distanceTo(plane.position) ? a : b), null)?.at, over = q => q && q.clone().setY(q.y + 40);
    return phase(stage, tools, { title: 'The roots are burning', sub: 'The gnomes carry water all night. Once more', begin,
        step(dt, s) {
            t += s; bell.step(dt); if (t > 14 && bell.open) bell.rest(); spring.step(dt); if (dew < 3 && !spring.armed && (rest -= s) <= 0) spring.arm();
            for (const u of units) if (u.spent && u.hp > 0) clear([u]); raid.hold = Math.max(0, raid.hold - lit().length * 0.95 * s);
            if (dew > 0 && !state._playerDown) { const p = plane.position; if (Math.random() < 0.5) emit(GLOW, p.x + rnd(-6, 6), p.y - 5, p.z + rnd(-6, 6), { vy: -10, life: 0.5, s0: 2 + dew * 1.5, s1: 1, color: [0.6, 0.9, 1], glow: 1 }); if (p.y - F < CAMPS[2].top + 110 && raid.douse(p, 46)) { dew--; playWaterJet(0.4); _playCollectCyan(); } }
            if (raid.eager > 0 && lit().length > 2 && Math.random() < s * 0.12) raid.douse(lit()[0].at, 4);
        },
        done: () => scuttle.hp <= 0 && !lit().length && !alive(units).length, units: () => [...alive(units), ...alive([scuttle])], up: 24, fight: () => (lit().length < 2 && scuttle.hp > 0) || (!lit().length && alive(units).length > 0),
        goal: () => (bell.open && !n ? bell.at : lit().length && (lit().length > 1 || scuttle.hp <= 0) ? (dew ? over(burning()) : at) : scuttle.hp > 0 ? scuttle.group.position : nearest(alive(units)) ?? at), count: () => tr`tree: ${Math.ceil(raid.hold)} % · dew ${dew}/3`,
        note: () => (bell.open && !n ? 'Through the ring over the DEW BELL: wake the gnomes' : lit().length ? (dew ? tr`Low over the BURNING ROOTS: the dew falls by itself (${lit().length} on fire)` : 'Fetch DEW: fly through the ring over the spring') : scuttle.hp > 0 ? 'Now silence the COAL SCUTTLE by the suitcase. Its coals can be shot in the air, too' : 'One more in the air'),
        end() { bell?.dispose(); spring?.dispose(); clear([...units ?? [], ...scuttle ? [scuttle] : []]); for (const f of raid?.fires ?? []) f.lit = false; },
    });
}
// --- 8: coat-hanger wyrms with the fireflies ------------------------------------------------------------------------------------
function wyrms(stage, tools) {
    let raid, units, jars; const begin = r => { raid = r; jars = 0; units = [0, 1].map(i => spawnWyrm(raid, i, () => { jars++; raid.glow(jars); if (jars === 3) banner('Half of them are free', 'They fly up to the crown and wait'); })); raid.foes = () => []; };
    const parts = () => units.flatMap(u => (u.hp > 0 ? (u.left() ? u.jars.filter(j => j.alive).map(j => j.unit) : [u]) : []));
    return phase(stage, tools, { title: '', sub: '', begin, up: 0, step() {}, done: () => !alive(units).length, units: parts, goal: () => nearest(parts()), count: () => tr`fireflies: ${jars}/6`,
        note: () => (jars < 6 ? 'Every shot goes through the wire. Shoot the JARS off its hangers' : 'Nothing left to hold it together: shoot the WYRMS themselves'), end() { for (const u of units) clear([...u.jars.map(j => j.unit), u]); raid.glow(6); } });
}

export default {
    map, build: buildRaid, stages: { bears, moths, captain, spiders, giants, coals, wyrms, boss: (stage, tools) => { dark = tools.lose; const made = bossStage(run => { const raid = raidOf(run); raid.march(2); raid.stand(); raid.glow(6); say(stage, 0); })(stage, tools); foe = { unit: made.boss.unit, fight: made.boss.fight, kind: 'archimoth' }; return { ...made, starts: STARTS[2], end() { made.end(); say(stage, 1); } }; } },
    bosses: {
        frost: { name: 'FROSTISLAV', title: 'forgotten at the bottom of the freezer', figure: () => raidFigure('frost'), make: () => spawnFrost(current) },
        nightcap: { name: 'BARON NIGHTCAP', title: 'he sings you to sleep', figure: () => raidFigure('nightcap'), make: () => spawnNightcap(current) },
        rogal: { name: 'THE ROCKING KHAN', title: 'now he does the riding', figure: () => raidFigure('rogal'), make: () => spawnRogal(current) },
        stove: { name: 'CINDERBELLY', title: 'the stove from the nursery', figure: () => raidFigure('stove'), make: () => spawnStove(current) },
        archimoth: { name: 'ARCHIMOTH', title: 'lord of the moth-eaten', make: () => spawnArchimoth(current, dark) },
    },
    step(dt, s, run) { raidOf(run).step(dt, s); },
};
