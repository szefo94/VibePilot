/**
 * The tree house, a Toybox place in files of its own (toybox/rooms.js), defended against a whole summer:
 *   ladder  ants come up through the hatch. Three turns of the crank pull the ladder up and the lid falls shut; ants at the winch
 *           gnaw at the rope, and it runs back by a turn
 *   waves   each ring of the bell opens a shutter for good, and lets in what waits there: hornets, paper planes, both
 *   boss    the Magpie: hurt, she drops what she stole; back on the shelf it fights for the player
 * treehouseLook.js draws the room, treehouseModels.js has what moves in it, treehousePlay.js says how that behaves.
 */
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { STAGES } from '../stages.js';
import { trigger } from '../triggers.js';
import { buildTreehouse } from './treehouseLook.js';
import { HUT, TREEHOUSE as map } from './treehouseMap.js';
import { createHut, spawnAnts, spawnDarts, spawnHornets, spawnMagpie } from './treehousePlay.js';

const V = ([x, y, z]) => new THREE.Vector3(x, groundLevel + y, z);
/** A trigger as the pointer and the scripted pilot see a target. */
const asTarget = t => ({ group: { position: t.at }, get hp() { return t.armed ? 1 : 0; }, set hp(v) { if (v <= 0) t.rest(); } });
const nearest = list => list.reduce((a, b) => (a && a.group.position.distanceToSquared(plane.position) <= b.group.position.distanceToSquared(plane.position) ? a : b), null)?.group.position ?? null;
const clear = units => { for (const u of units) if (u.hp > 0) { u.hp = 0; destroyAirUnit(u, { reward: false }); } };
let current = null;
const hutOf = run => (current = run.room.hut ??= createHut(scene));

function ladder(stage, { run }) {
    const hut = hutOf(run), ants = spawnAnts(hut, 3), alive = () => ants.filter(u => u.hp > 0); let wait = 0, best = 0;
    const crank = trigger({ at: V(HUT.crank), r: 44, by: 'both', label: 'crank', onSet() {
        hut.wind(); wait = 3.5; const more = hut.level > best && hut.level < 3; best = Math.max(best, hut.level); if (more) ants.push(...spawnAnts(hut, 2)); // (none for a turn done twice)
        banner(['', 'One turn', 'Two turns', 'Ladder up, lid shut!'][hut.level], more ? 'More ants jump across. Shoot them off the winch, or they will bite through its rope.' : hut.level < 3 ? 'Shoot the ants off the winch, or they will bite through its rope.' : 'Nobody else gets in. Now those inside');
    } }), target = asTarget(crank); crank.arm();
    return {
        step(dt, s) {
            crank.step(dt); if (!crank.armed && hut.level < 3 && (wait -= s) <= 0) crank.arm();
            if (hut.gnawed >= 1) { if (hut.slip()) banner('The rope slips!', 'The ants at the winch gnaw at it'); else hut.gnawed = 0; }
        },
        units: () => [...(crank.armed ? [target] : []), ...alive()], up: 16, fight: () => true, done: () => hut.shut && !alive().length, count: () => `${hut.level}/3`,
        goal: () => (crank.armed && alive().length < 5 ? crank.at : nearest(alive())),
        note: () => (hut.level === 3 ? tr`Shoot the ants that have got inside. Left: ${alive().length}.` : hut.gnawed > 0.5 && hut.level ? 'THEY GNAW AT THE ROPE of the ladder: shoot them off the winch!' : crank.armed ? 'Turn the winch to pull the ladder up: shoot its crank, or fly through it.' : 'The ladder is coming up. Shoot the ants on the winch meanwhile.'),
        end() { crank.dispose(); clear(ants); },
    };
}

const WAVES = [
    { title: 'From the west: hornets', sub: 'They come in with the setting sun behind them, so they are hard to see. Shoot them all.', come: () => spawnHornets(0, [[-330, 420, -60], [-300, 470, 130], [-360, 340, 200]]) },
    { title: 'From the garden: paper planes', sub: 'They fly in through the open shutter. Shoot them, or fly right into them.', come: () => spawnDarts(1, 5) },
    { title: 'From the east: all of them', sub: 'The last shutter is opening. Shoot whatever comes in.', come: () => [...spawnHornets(2, [[360, 420, -300], [300, 470, -90]]), ...spawnDarts(2, 4)] },
];
function waves(stage, { run }) {
    const hut = hutOf(run), units = []; hut.level = 3; let n = 0, coming = 0;
    const alive = () => units.filter(u => u.hp > 0), bell = trigger({ at: V(HUT.bell).setY(groundLevel + HUT.bell[1] - 60), r: 48, by: 'both', label: 'bell', onSet() { hut.open(n); banner(WAVES[n].title, WAVES[n].sub); coming = 1.1; } }), target = asTarget(bell); bell.arm();
    return {
        step(dt, s) {
            bell.step(dt); if (coming > 0 && (coming -= s) <= 0) units.push(...WAVES[n++].come());
            if (!bell.armed && coming <= 0 && n < 3 && !alive().length) bell.arm();
            // Paper: flown into, it is crumpled and the plane is not
            if (!state._playerDown) for (const u of alive()) if (u.maxHp === 20 && u.group.position.distanceToSquared(plane.position) < 62 ** 2) clear([u]);
        },
        units: () => (bell.armed ? [target] : alive()), fight: () => true, done: () => n === 3 && !alive().length, count: () => `${n}/3`,
        goal: () => (bell.armed ? bell.at : nearest(alive())), note: () => (bell.armed ? tr`Ring the bell to call ${['the first', 'the second', 'the last'][n]} wave: shoot it or fly into it. That shutter stays open.` : tr`Shoot down everything that has flown in. Left of this wave: ${alive().length}.`),
        end() { bell.dispose(); clear(units); },
    };
}

function boss(stage, tools) {
    hutOf(tools.run);
    const fight = STAGES.boss(stage, tools);
    return { ...fight, step(dt, s) { fight.step(dt, s); fight.boss.tick(dt); } };
}

export default {
    map, build: buildTreehouse, stages: { ladder, waves, boss },
    bosses: { magpie: { name: 'THE MAGPIE', title: 'what shines is hers', make: () => spawnMagpie(current) } },
    step(dt, s, run) { hutOf(run).step(s); },
    downs: (p, r, run) => run.room.hut?.blocks(p, r) ?? false,
};
