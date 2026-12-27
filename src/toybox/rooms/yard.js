/**
 * The yard of the tenement house, a Toybox place in files of its own (toybox/rooms.js): five in the morning, six bins, seven rats, and a sack nobody
 * has taken out since Christmas. One garbage truck (player/vehicles/bintruck.js), no gun but the cubes she presses, nothing that can wreck her,
 * nothing that can be lost: when a kind of cube has run out the caretaker brings another bin, and that only takes time:
 *   round       six bins. Three stand there; one is on a balcony (paper knocks it down), one behind a padlock (metal), one under a rat (peel)
 *   gang        rats on skateboards pull the cubes out at the back. A sharp turn throws them off, and their boards make good metal
 *   boss        the Sack (yardSack.js): his string, his maw, and what he was made of
 * yardMap.js has the measures, yardLook.js draws the place, yardModels.js has what moves in it, yardPlay.js says how that behaves.
 */
import { _playKillConfirm } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig, stefaTruck } from '../../player/vehicles/bintruck.js';
import { put } from '../../sim/cubes.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { bossStage } from './spaceKit.js';
import { buildYard } from './yardLook.js';
import { BALCONY, GRATE, YARD_MAP as map } from './yardMap.js';
import { createSite } from './yardPlay.js';
import { idleSack, spawnSack } from './yardSack.js';

const F = groundLevel, _v = new THREE.Vector3(), up = (o, y = 60) => (o ? _v.set(o.x, F + y, o.z) : null), nearest = list => list.reduce((a, b) => (a && Math.hypot(a.x - rig.t.x, a.z - rig.t.z) <= Math.hypot(b.x - rig.t.x, b.z - rig.t.z) ? a : b), null);
let current = null;
const siteOf = run => { if (!run.room.site) { run.room.site = current = createSite(); current.idle = idleSack(current); } return run.room.site; };
const KEY = { balcony: 'paper', grate: 'metal', rat: 'bio' }, COLOR = { paper: 'blue', metal: 'yellow', bio: 'brown' };
const FIRST = { paper: ['Paper: a blue cube', 'Light: it flies far and high, and knocks things down'], metal: ['Metal: a yellow cube', 'Heavy: it flies low and short, and smashes things'], bio: ['Peel: a brown cube', 'It stinks. Rats love it'] };

function round(stage, { run }) {
    const site = siteOf(run), six = site.bins.filter(b => !b.extra), left = () => six.filter(b => b.full); site.arm(); const seen = {}, locked = () => six.filter(b => b.full && KEY[b.lock]);
    site.needs = () => (six.some(b => b.open) ? [] : locked().map(b => KEY[b.lock]));
    site.onBin = b => { heal(3); _playKillConfirm(); const n = 6 - left().length; if (!seen[b.kind]) { seen[b.kind] = true; banner(...FIRST[b.kind]); } else if (!b.extra && n < 6) banner(tr`Bin ${n}/6`, ''); };
    /** Something to pick up that opens the next one. */
    const loose = () => { const l = locked(); return l.length && !six.some(b => b.open) && !l.some(b => rig.rack.list.includes(KEY[b.lock])) ? nearest([...site.cubes.filter(c => c.mode === 'lie' && l.some(b => KEY[b.lock] === c.kind)), ...site.bins.filter(b => b.extra && b.open)]) : null; };
    const next = () => nearest(six.filter(b => b.open)) ?? loose() ?? nearest(locked().filter(b => rig.rack.list.includes(KEY[b.lock]))) ?? nearest(locked()), place = b => (b?.lock === 'balcony' ? { x: BALCONY.x, z: BALCONY.z } : b?.lock === 'grate' ? GRATE : b);
    return {
        step() {}, site, left, next, done: () => !left().length && !rig.busy, count: () => `🗑️ ${6 - left().length}/6`, goal: () => { const b = next(); return b ? up(place(b), b.lock === 'balcony' ? BALCONY.y + 50 : 60) : null; },
        note: () => { const b = next(), kind = KEY[b?.lock]; if (rig.busy) return 'Up it goes'; if (!b) return 'Look about you'; if (!kind) return 'Stop beside the bin: the arm picks it up by itself.'; if (!rig.rack.list.includes(kind)) return { paper: 'You need a blue cube. The caretaker puts out a bin: fetch it.', metal: 'You need a yellow cube. The caretaker puts out a bin: fetch it.', bio: 'You need a brown cube. The caretaker puts out a bin: fetch it.' }[kind]; if (rig.rack.list.at(-1) !== kind) return { blue: 'Press [missile] until the blue cube is in front.', yellow: 'Press [missile] until the yellow cube is in front.', brown: 'Press [missile] until the brown cube is in front.' }[COLOR[kind]]; return { balcony: 'This bin stands on a balcony. Shoot it down with a blue cube of paper: [fire].', grate: 'This bin is behind a padlock. Smash it with a yellow cube of metal: [fire].', rat: 'Somebody is sitting on this bin. Shoot a brown cube of peel beside it with [fire], and he will jump down to it.' }[b.lock]; },
        end() { rig.clear(); banner('That was the round', 'But somebody on the wall has been counting your cubes'); },
    };
}
function gang(stage, { run }) {
    const site = siteOf(run), left = () => site.crews.filter(o => o.mode !== 'out'); let n = 0, idle = 0; site.arm(); for (const o of site.crews) o.wakes(); for (const o of site.mushes) o.left = Math.min(o.left, 60); const some = m => site.crews.filter(o => o.mode === m);
    site.onShed = () => site.say('shed', 'One is off!', 'The other one holds on. Turn again');
    site.onGrab = () => site.say('grab', 'They are hanging on!', 'Turn sharply at full speed: that throws them off');
    site.onSpill = (o, why) => { heal(2); site.say('spill', why === 'bio' ? 'They have smelled the peel' : 'Off they go!', 'Quick, take the skateboard before they are back'); };
    site.onLoot = () => site.say('loot', 'They have pulled out a cube!', 'After them, before they reach their hole in the wall'); site.onStolen = () => site.say('stolen', 'One cube fewer', 'What they steal you will not have for the Sack');
    site.onBoard = () => { heal(5); _playKillConfirm(); if (++n < 3) banner(tr`Skateboard ${n}/3`, n === 1 ? 'That makes a yellow cube. You will need it' : 'One more'); };
    return {
        step(dt) { idle = site.crews.every(o => o.mode === 'out' || o.mode === 'wait') ? idle + dt : 0; site.hurry = n > 0 && idle > 110; /* (nobody is about: the next one does not wait) */ }, site, left, done: () => n === 3 && !rig.busy, count: () => `🛹 ${n}/3`,
        goal: () => { const o = nearest(some('empty')) ?? nearest(some('loot')); return o ? o.at : null; },
        note: () => (some('empty').length ? 'A skateboard lies there. Stop beside it: Stefa makes a yellow cube of it.' : some('hold').length ? 'The rats are hanging on at the back. Turn sharply at full speed to shake them off!' : some('loot').length ? 'The rats have stolen a cube! Drive after them: if you touch them, they drop it.' : some('ride').length ? 'The rats are coming. Shake them off, or shoot a brown cube onto the ground with [fire]: it draws them away.' : 'The rats are getting ready up there on the wall. Watch them.'),
        end() { site.hurry = false; rig.clear(); banner('No more skateboards', 'The rats go home on foot. And on the skip something stirs'); },
    };
}

const fight = bossStage(siteOf);
export default {
    map, build: buildYard,
    stages: { round, gang, boss(stage, tools) { // (whoever begins here, in a test, has the yard as it would be)
        const site = siteOf(tools.run); site.arm(); site.idle = null; if (site.crews.some(o => o.mode !== 'out')) { for (const o of site.crews) if (o.mode !== 'out') { o.tipped(); } for (const b of site.bins) { b.full = false; if (b.lock === 'balcony') { b.lock = null; b.seat(); } b.lock = null; } if (!site.grate.broken) site.grate.breaks(); put(rig.rack, 'bio'); stefaTruck.recount(); }
        const f = fight(stage, tools), { now } = f.boss; f.boss.begins(); site.needs = () => (f.boss.fight.index === 0 && (now.mode !== 'gnawed' || now.strands < 2) ? ['bio'] : f.boss.fight.index === 1 ? ['metal'] : []); site.onBrought = b => site.say('brought', b.kind === 'bio' ? 'The caretaker has put out a brown bin' : 'The caretaker has put out a yellow bin', 'He is by his door, beside the archway');
        return { ...f, site, fight: () => false, linger: dt => f.boss.rest(dt), count: () => ['🧵 ', '🟡 ', '♻️ '][f.boss.fight.index] + `${[now.strands, now.plugs, now.sorted][f.boss.fight.index]}/3` };
    } },
    bosses: { sack: { name: 'THE SACK', title: 'not taken out since Christmas', make: () => spawnSack(current), figure: () => new THREE.Group() } }, // (he sits on his skip from the start: yardPlay.js)
    step(dt, s, run) { const site = siteOf(run); site.step(dt); site.idle?.step(dt); },
};
