/**
 * The block corner, a Toybox place in files of its own (toybox/rooms.js): a town of building blocks that has to go back into its chest before Monday.
 * One wrecking crane (player/vehicles/wrecker.js), and houses that come down as houses do (sim/blocks.js): what hangs on nothing falls, a storey with too
 * much on it gives way, what leans out topples, and strikes its neighbour.
 *   wreck       three condemned houses. Granny's cottage in between is to stay: whoever hits it waits until it has put itself together
 *   bridge      two chimneys do not break, they fall over whole: across the river they make a bridge
 *   boss        the Scraper (blocksScraper.js), who has to be the tallest: his keystones, his falls, and how he grows out of all that lies about
 * blocksMap.js has the measures, blocksLook.js draws the place, blocksModels.js has what moves in it, blocksPlay.js says how that behaves.
 */
import { _playKillConfirm } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig } from '../../player/vehicles/wrecker.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { buildBlocks } from './blocksLook.js';
import { BLOCKS_MAP as map, RIVER } from './blocksMap.js';
import { createSite } from './blocksPlay.js';
import { idleScraper, spawnScraper } from './blocksScraper.js';
import { bossStage } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3(), nearest = list => list.reduce((a, b) => (a && Math.hypot(a.house.x - rig.t.x, a.house.z - rig.t.z) <= Math.hypot(b.house.x - rig.t.x, b.house.z - rig.t.z) ? a : b), null);
let current = null;
const siteOf = run => { if (!run.room.site) { run.room.site = current = createSite(); current.idle = idleScraper(current); } return run.room.site; };

function wreck(stage, { run }) {
    const site = siteOf(run), left = () => site.condemned.filter(o => !o.down); site.arm(); let n = 0;
    site.onDown = o => { n++; heal(5); _playKillConfirm(); if (n < 3) banner(tr`${o.name}: down!`, n === 1 ? 'The key for the drop sends the ball straight through a roof' : 'One more house'); };
    return {
        step() { const o = nearest(left()); rig.mark = o && site.aims(o.house.x, o.house.z, 44) ? 'good' : null; }, site, left, done: () => !left().length && !site.hurt, count: () => `🏚️ ${3 - left().length}/3`, goal: () => nearest(left())?.at ?? _v.set(site.cottage.x, F + 90, site.cottage.z),
        note: () => (!left().length ? 'Granny\'s cottage is putting itself together. A moment' : rig.pull ? 'Let go!' : site.hurt ? 'Granny\'s cottage is putting itself together again' : 'Boom towards the red cross. Hold the key, let go: the ball swings'), end() { site.onDown = null; rig.clear(); },
    };
}
function bridge(stage, { run }) {
    const site = siteOf(run), left = () => site.chimneys.filter(o => !o.done); site.arm(); for (const o of site.condemned) o.down = true;
    site.onSpan = n => { heal(5); _playKillConfirm(); banner(n === 1 ? 'It lies across the river!' : 'A bridge!', n === 1 ? 'Now the other one beside it' : 'The planks come by themselves. Drive over'); };
    return {
        step() { const o = nearest(left()); rig.mark = o && rig.t.z < o.house.z && site.aims(o.house.x, o.house.z, 18) ? 'good' : null; }, site, left, done: () => site.open && rig.t.z > RIVER.z1 + 96, count: () => `🌉 ${2 - left().length}/2`, goal: () => nearest(left())?.at ?? _v.set(0, F + 50, 340),
        note: () => (left().length ? (left().some(o => o.house.mode === 'lie') ? 'It fell the wrong way. It gets up again' : rig.t.z > left()[0].house.z - 90 ? 'From the south: it falls the way it is hit' : 'High up is best: hit it towards the river') : site.open ? 'Over the bridge' : 'The planks are coming'), end() { site.onSpan = null; rig.clear(); },
    };
}

const fight = bossStage(siteOf);
export default {
    map, build: buildBlocks,
    stages: { wreck, bridge, boss(stage, tools) { // (whoever begins here, in a test, has the bridge)
        const site = siteOf(tools.run); site.arm(); for (const o of site.condemned) o.down = true; if (!site.open) site.bridge(true); site.idle = null;
        const f = fight(stage, tools); f.boss.begins(); return { ...f, site, fight: () => false, linger: dt => f.boss.rest(dt) };
    } },
    bosses: { scraper: { name: 'THE SCRAPER', title: 'nobody may be taller', make: () => spawnScraper(current), figure: () => new THREE.Group() } }, // (he stands there from the start: blocksPlay.js)
    step(dt, s, run) { const site = siteOf(run); site.step(dt); site.idle?.step(dt); },
};
