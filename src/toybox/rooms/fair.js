/**
 * The village church fair, a Toybox place in files of its own (toybox/rooms.js), flown by helicopter (player/vehicles/heli.js).
 *   balloons | gallery   catch runaway balloons, which pull the machine up | shoot tin ducks for the first prize: the fuses
 *   merry                drop three fuses into the turning roof of the merry-go-round: with each it goes faster, and the wheel wakes
 *   fire | floss         the hose of the fire engine, from the chin of the machine | wind candy floss on a stick, circling round the bowl
 *   boss                 the Devil's Wheel (fairWheel.js)
 * fairMap.js has the fair as data, fairLook.js draws it, fairModels.js has what moves, fairPlay.js says how that behaves.
 */
import { playRebirth } from '../../audio.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { sparkle } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { heli } from '../../player/vehicles/heli.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { flat } from './christmasPlay.js';
import { buildFair } from './fairLook.js';
import { DUCKS, FAIR as map, MERRY } from './fairMap.js';
import { FUSE } from './fairModels.js';
import { ROUNDS, SHINE, createFair, shards, spawnBalloons, spawnDucks, spawnFire, spawnFloss } from './fairPlay.js';
import { spawnWheel } from './fairWheel.js';
import { V, bossStage } from './spaceKit.js';

const _g = new THREE.Vector3(), COLOR = ['the red stall', 'the blue stall', 'the yellow stall'];
let current = null;
const fairOf = run => (current = run.room.fair ??= createFair(scene)), over = (at, up) => _g.copy(at).setY(at.y + up);

function balloons(stage, { run }) {
    const fair = fairOf(run), all = spawnBalloons(); let n = 0; fair.gear(false);
    all.onTie = o => { heal(8); if (++n === 1) { fair.wake(2); banner('Tied up!', 'Two clay roosters off the toy stall want their share: they whistle, and it hurts'); } else banner('Tied up!', tr`${n} of ${all.list.length}: back at ${tr(COLOR[o.c])}`); };
    const target = () => all.next() ?? all.shop();
    return {
        all, step(dt, s) { all.step(dt, s); }, linger: (dt, s) => all.linger(dt, s), units: () => fair.fliers(), fight: () => false, done: () => all.tied() === all.list.length, count: () => `🎈 ${all.tied()}/${all.list.length}`,
        goal() { const o = target(); return o && (o.mesh ? over(o.at, -30) : _g.copy(o.at)); },
        note() { const h = all.held().length, o = target(); return o?.mesh ? (h ? tr`You carry on your string: ${h}. They pull you up. Fly into one more, or bring them down to the stalls of their colours.` : 'Fly into the string that hangs under a balloon, and the helicopter will take it along.') : o ? tr`Take the balloon down to ${tr(COLOR[o.c])}. Hover over the roof and sink into the ring: it ties itself on.` : ''; }, end: () => all.end(),
    };
}

function gallery(stage, { run }) {
    const fair = fairOf(run), ducks = spawnDucks(), front = V([DUCKS.x, 150, DUCKS.front - 190]); let woke = false; fair.gear(false);
    return {
        ducks, step(dt, s) { ducks.step(dt, s); if (ducks.round === 1 && !woke) { woke = true; fair.wake(2); } }, units: () => [...ducks.up().map(o => o.unit), ...fair.fliers()], fight: () => true, done: () => ducks.done(), count: () => `🦆 ${ducks.all.filter(o => o.down).length}/${ducks.total}`,
        goal: () => (flat(plane.position, front) > 260 ? front : ducks.up().find(o => o.group.visible)?.group.position ?? front), note: () => (ducks.round === ROUNDS.length - 1 ? 'The golden duck is out. It takes several hits before it falls.' : 'Hover in front of the wagon and shoot the tin ducks with [fire]. The gun aims by itself.'), end: () => ducks.end(),
    };
}

function merry(stage, { run }) {
    const fair = fairOf(run), seats = [null, null, null], top = map.arena.floor + MERRY.canopy[2]; fair.gear(true); for (const o of fair.fuses) o.idle = false;
    const held = () => fair.fuses.find(o => o.held), open = () => seats.flatMap((o, i) => (o ? [] : [i])), socket = () => { const p = plane.position; return open().map(i => fair.socket(i)).reduce((a, b) => (a && flat(a, p) <= flat(b, p) ? a : b), null); }; heli.release = () => held()?.drop() ?? false;
    const loose = () => fair.fuses.filter(o => !o.placed).reduce((a, b) => (a && a.at.distanceTo(plane.position) <= b.at.distanceTo(plane.position) ? a : b), null);
    const SAID = [['It turns!', 'Two more. And two more roosters have heard the music'], ['Faster!', 'Over there: the big wheel opens its eyes'], ['Full speed!', 'Every lamp is lit. Perhaps that was one fuse too many']];
    return {
        step(dt) {
            for (const o of fair.fuses) {
                if (o.placed) continue; if (o.step(dt)) banner('Hooked!', !fair.power ? 'Take it to the merry-go-round and lower it onto a gold ring on the roof.' : 'Hold it low over the rim of the turning roof, and a gold ring will come round under it.'); const foot = o.at.y - FUSE, d = Math.hypot(o.at.x - MERRY.x, o.at.z - MERRY.z);
                if (!o.held && Math.abs(foot - top) < 4 && d < MERRY.canopy[0]) { const a = Math.atan2(o.at.x - MERRY.x, o.at.z - MERRY.z) + fair.rate * dt; o.at.x = MERRY.x + Math.sin(a) * d; o.at.z = MERRY.z + Math.cos(a) * d; } // (it lies there and turns with it)
                if (!o.held && d < 140 && foot < map.arena.floor + 60) { o.at.copy(o.home); banner('Under the seats', 'The raffle man has put the fuse back on his counter. Fetch it from there again.'); continue; }
                const i = foot < top + 20 && foot > top - 16 ? open().find(k => flat(fair.socket(k), o.at) < 24) : undefined; if (i === undefined) continue;
                o.put(fair.socket(i)); seats[i] = fair.seated[i] = o; playRebirth(); heal(12); sparkle(o.at, SHINE, 30); banner(...SAID[fair.power]); fair.power++; if (fair.power === 1) fair.wake(2);
            }
        },
        units: () => fair.fliers(), fight: () => false, done: () => fair.power >= 3, count: () => `⚡ ${fair.power}/3`, goal: () => (held() ? over(socket(), FUSE + 40) : loose() && over(loose().at, 36)), note: () => (held() ? (!fair.power ? 'Take it to the merry-go-round and lower it onto a gold ring on the roof.' : 'Hang low over the edge of the turning roof and wait there, until a gold ring comes round under the fuse.') : 'Fly over the counter of the raffle and lower the rope, until it hooks a fuse by its ring.'), end() { fair.gear(false); heli.release = null; },
    };
}

function fire(stage, { run }) {
    const fair = fairOf(run), blaze = spawnFire(fair); let t = 0; fair.gear(false);
    return {
        blaze, step(dt, s) { t += s; blaze.step(dt, s); if (t > 5) fair.pop(dt, s); }, units: () => fair.fliers(), fight: () => blaze.held, done: () => !blaze.lit().length, count: () => `🔥 ${blaze.lit().length}`, goal: () => (blaze.held ? blaze.next()?.at ?? null : blaze.take.at),
        note: () => (!blaze.held ? 'Fly to the fire engine and lower the rope onto the gold ring: there you pick up the hose.' : blaze.fanned ? 'TOO CLOSE! Your rotor fans the flames. Back off a little and pour from there.' : fair.lid > 0.5 ? 'The popcorn kettle shoots at you. Pour water on it, too: hold [fire].' : 'Hold [fire] to pour water on the stall. The hose aims at the flames by itself.'), end: () => blaze.end(),
    };
}

function floss(stage, { run }) {
    const fair = fairOf(run); fair.gear(false); const pink = spawnFloss(fair); let t = 0;
    return {
        pink, step(dt, s) { t += s; pink.step(dt, s); if (t > 5) fair.pop(dt, s); }, units: () => fair.fliers(), fight: () => false, done: () => pink.done(), count: () => `🍭 ${pink.n()}/3`, goal: () => (pink.full() ? over(pink.stand(), 36) : over(pink.bowl, 54)),
        note: () => (pink.full() ? 'The candy floss is ready. Lower the stick onto the stand by the tables.' : pink.blown ? 'TOO LOW! The wind of your rotor blows the sugar away. Climb a little.' : pink.winding ? tr`Good. Go on flying round the bowl in the same circle, until the floss is wound up: ${Math.round(pink.wound * 100)}%.` : 'Lower the stick to the rim of the bowl and fly round the bowl in a circle: the floss winds itself up.'), end: () => pink.end(),
    };
}

/** The boss needs all three fuses in, however the fight is come by; and who is left of the roosters takes his seat. */
const ready = run => { const fair = fairOf(run); fair.fuses.forEach((o, i) => { if (!o.placed) { o.put(fair.socket(i)); fair.seated[i] = o; } }); fair.power = 3; fair.fight = true; fair.board(); };

export default {
    map, build: buildFair, stages: { balloons, gallery, merry, fire, floss, boss: bossStage(ready) },
    bosses: { wheel: { name: 'THE DEVIL\'S WHEEL', title: 'has had too much power', make: () => spawnWheel(current) } },
    step(dt, s, run) { const fair = fairOf(run); fair.step(dt, s); shards(fair); },
};
