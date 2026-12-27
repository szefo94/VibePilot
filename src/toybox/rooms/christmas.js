/**
 * The living room on Christmas Eve, a Toybox place in files of its own (toybox/rooms.js), and the one that is flown by helicopter
 * (player/vehicles/heli.js): nearly everything in it is done with what hangs on the rope, or with the wind of the rotor.
 *   rescue | presents    fetch gingerbread people off the furniture, two at a time, and land them on the table | carry parcels on the hook
 *   fire | candles       the Advent wreath burns: water from the carp's tub | blow out six candles by hovering over them
 *   star                 hang the star on the tree: its lights come on, and wake
 *   general | cat | dancer   the boss (christmasBosses.js, christmasDancer.js)
 * christmasMap.js has the room as data, christmasLook.js draws it, christmasModels.js has what moves, christmasPlay.js says how that behaves.
 */
import { _playCollectGreen, playRebirth } from '../../audio.js';
import { damagePlayer } from '../../combat/collision.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { sparkle } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { heli, rope } from '../../player/vehicles/heli.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { spawnGeneral, spawnTom } from './christmasBosses.js';
import { spawnDancer } from './christmasDancer.js';
import { buildChristmas } from './christmasLook.js';
import { CHRISTMAS as map, GIFTS, HOMES, TREE } from './christmasMap.js';
import { parcel } from './christmasModels.js';
import { SHINE, createParlour, flat, load, shatter, spawnBomber, spawnCandles, spawnFire, spawnPeople } from './christmasPlay.js';
import { V, bossStage, clear } from './spaceKit.js';

const _g = new THREE.Vector3();
let current = null;
const roomOf = run => (current = run.room.parlour ??= createParlour(scene));
const over = (at, up) => _g.copy(at).setY(at.y + up), alive = units => units.filter(u => u.hp > 0);
/** The bombkowce of a stage: they shatter when they go. */
function squadron() {
    const units = [], broken = new Set();
    return { units, send(home, about) { units.push(spawnBomber(home, units.length, about)); }, step() { for (const u of units) if (u.hp <= 0 && !broken.has(u)) { broken.add(u); shatter(u); } }, left: () => alive(units), end() { for (const u of units) broken.add(u); clear(units); } };
}

function rescue(stage, { run }) {
    const room = roomOf(run), people = spawnPeople(room), foes = squadron(); let lifted = 0;
    people.onLift = () => { if (++lifted === 2) { foes.send([60, 330, 200]); foes.send([-300, 380, -200]); banner('Bombkowce!', 'Two baubles have had enough of hanging about'); } else banner('Up you come!', lifted === 1 ? 'There is room for two' : ''); };
    const full = () => people.aboard().length + (people.list.some(o => o.state === 'hangs') ? 1 : 0), home = () => full() === 2 || (full() && !people.next());
    return {
        people, step(dt, s) { people.step(dt, s); foes.step(); }, linger: people.linger, units: () => foes.left(), fight: () => false, done: () => people.saved() === people.list.length, count: () => `${people.saved()}/${people.list.length}`,
        goal: () => (home() ? over(people.pad, heli.landed ? 0 : 20) : people.next() ? over(people.next().perch, 80) : over(people.pad, 20)),
        note: () => (people.list.some(o => o.state === 'hangs') ? 'Hold the helicopter still. The winch is bringing the gingerbread man up.' : home() ? (heli.landed === 'table' ? 'They are getting out…' : 'The cabin is full. Land on the table, on the big H, to let them get out.') : people.below ? 'Hold the helicopter still. The harness is on its way down to the gingerbread man.' : 'Hover right over a gingerbread man, about one and a half rotor widths above him. The winch goes down by itself.'),
        end() { foes.end(); room.gear(null); people.below = null; },
    };
}

const NAMES = ['the red one goes on the mantelpiece', 'the blue one goes on the big box under the tree', 'the green one goes on the end of the table'];
function presents(stage, { run }) {
    const room = roomOf(run), foes = squadron(), size = [27, 21, 35]; room.gear('hook');
    const list = GIFTS.map((at, i) => { const m = parcel(i); scene.add(m); return load(m, V([at[0], size[i] + 4, at[2]]), { tall: size[i], heavy: 0.5 }); }), homes = HOMES.map(V); let n = 0;
    const held = () => list.findIndex(o => o.held), drop = () => list[held()]?.drop() ?? false; heli.release = drop;
    return {
        list, homes, step(dt) {
            foes.step();
            list.forEach((o, i) => {
                if (o.step(dt)) banner('Hooked!', NAMES[i]); const at = homes[i];
                if (o.placed || flat(o.at, at) > 24 || Math.abs(o.at.y - size[i] - at.y) > 26 || (o.held && rope.vel.length() > 0.8)) return;
                o.put(over(at, size[i])); n++; sparkle(o.at, SHINE, 26); playRebirth(); heal(15); if (n === 1) { foes.send([100, 320, 60]); foes.send([-300, 380, 200]); banner('One delivered', 'And two baubles that would like to be presents themselves'); }
            });
        },
        units: () => foes.left(), fight: () => false, done: () => n === 3, count: () => `${n}/3`,
        goal() { const h = held(); if (h >= 0) return over(homes[h], size[h] + 38); let best = null; for (const o of list) if (!o.placed && (!best || o.at.distanceTo(plane.position) < best.at.distanceTo(plane.position))) best = o; return best && over(best.at, 38); },
        note: () => (held() >= 0 ? tr`You have the ${tr(NAMES[held()])} on the hook. Fly to the place that is marked and lower it gently.` : 'Pick up a parcel: lower the hook onto the bow on top of it.'), end() { foes.end(); room.gear(null); },
    };
}

function fire(stage, { run }) {
    const room = roomOf(run), blaze = spawnFire(room), { tub } = room; let hurt = 0;
    return {
        blaze, step(dt, s) { hurt -= s; if (blaze.step(dt, s) === 'singe' && hurt <= 0) { hurt = 0.7; damagePlayer(7, plane.position); } }, units: () => blaze.units(), fight: () => false, done: () => !blaze.lit().length, count: () => `🔥 ${blaze.lit().length}`,
        goal: () => (room.fill < 0.3 ? tub : blaze.lit().length ? over(blaze.next().at, 95) : null), note: () => (blaze.fanned ? 'You are too low, and the wind of your rotor fans the flames. Climb a little.' : room.fill < 0.3 ? 'Your bucket is empty. Fly to the tub with the carp and dip the bucket into the water.' : room.fill < 1 && flat(plane.position, tub) < 100 ? 'The bucket is filling. Stay over the tub for a moment.' : 'You have water. Fly over the flames and tip the bucket with [bomb]. From higher up it spreads wider.'), end: () => blaze.end(),
    };
}
function snuff(stage, { run }) {
    roomOf(run); const six = spawnCandles(current);
    return { six, step: six.step, units: six.units, fight: () => false, done: () => !six.left().length, count: () => `🕯 ${six.left().length}`, goal: () => { const c = six.next(); return c && over(c.at, 34); }, note: () => (six.units().length ? 'A flying spark wants to light a candle again. Shoot it down before it gets there.' : 'Hover low over the flame until the wind of the rotor blows it out.'), end: () => six.end() };
}

function star(stage, { run }) {
    const room = roomOf(run), foes = squadron(), tip = V([TREE.x, TREE.tip + 34, TREE.z]), o = room.star; room.gear('hook', 30); o.idle = false; let told = false; heli.release = () => o.drop();
    return {
        step(dt) {
            foes.step(); if (o.step(dt) && !told) { told = true; _playCollectGreen(); banner('You have the star', 'Take it to the top of the tree. It is heavy, so brake in time.'); foes.send([TREE.x - 90, 470, TREE.z - 110]); foes.send([200, 420, 60]); }
            if (o.held && o.at.distanceTo(tip) < 30 && rope.vel.length() < 1) { o.put(tip); room.shine(); }
        },
        units: () => foes.left(), fight: () => false, done: () => o.placed, count: () => (o.placed ? '★' : '☆'), goal: () => (o.held ? over(tip, 36) : over(o.at, 36)), note: () => (o.held ? 'You have the star on the hook. Lower it onto the tip of the Christmas tree.' : 'The star lies in its box on the rug. Lower the hook onto its ring to pick it up.'), end() { foes.end(); room.gear(null); },
    };
}

export default {
    map, build: buildChristmas, stages: { rescue, presents, fire, snuff, star, boss: bossStage(run => { const room = roomOf(run); if (!room.star.placed) { room.star.put(V([TREE.x, TREE.tip + 34, TREE.z])); room.shine(); } }) },
    bosses: { general: { name: 'GENERAL NUT', title: 'cracks everything', make: () => spawnGeneral(current) }, cat: { name: 'THE CAT', title: 'not to be hurt, only tired out', make: () => spawnTom(current) }, dancer: { name: 'DA CAPO', title: 'the dancer from the music box', make: boss => spawnDancer(current, boss) } },
    step(dt, s, run) { roomOf(run).step(dt, s); },
};
