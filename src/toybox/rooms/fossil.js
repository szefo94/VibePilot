/**
 * The dig behind the shed, a Toybox place in files of its own (toybox/rooms.js): somebody got a dig-out-a-dinosaur kit and forgot it in the
 * garden for a whole summer. One excavator (player/vehicles/excavator.js), no gun, nothing that can wreck her. The earth she digs lies where
 * she tips it out, from the first minute to the last, so every stage begins with what the one before has left behind:
 *   ditch       water from the rain barrel to the plaster, for wet plaster is soft. It only runs downhill
 *   funnels     three ant lions sit on a bone each. Fill the funnel, and he leaves, offended
 *   boss        the Gypsosaur (fossilSaur.js): out of the plaster, into a hole, and whole again
 * fossilMap.js has the measures, fossilLook.js draws the place, fossilModels.js has what moves in it, fossilPlay.js says how that behaves.
 */
import { _playKillConfirm } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig } from '../../player/vehicles/excavator.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { buildGarden } from './fossilLook.js';
import { BLOCK, FOSSIL_MAP as map } from './fossilMap.js';
import { createSite } from './fossilPlay.js';
import { idleSaur, spawnSaur } from './fossilSaur.js';
import { bossStage } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3(), pct = k => Math.round(k * 100);
/** So many slabs have to be soft for the first stage; the fifth comes by itself if one goes on. */
export const SOFT = 4;
let current = null;
const siteOf = run => { if (!run.room.site) { run.room.site = current = createSite(); current.idle = idleSaur(current); } return run.room.site; };

function ditch(stage, { run }) {
    const site = siteOf(run); let said = false; site.arm();
    return {
        step() { if (!said && site.softs() > 0) { said = true; _playKillConfirm(); heal(6); banner('The water is there!', 'The plaster drinks it, and turns dark and soft'); } },
        site, done: () => site.softs() >= SOFT, count: () => tr`${site.softs()}/${SOFT} soft`, goal: () => { const p = site.next(); return p ? _v.set(p.x, F + 40, p.z) : _v.set(BLOCK.x, F + 120, BLOCK.z); },
        note: () => (site.next() ? (rig.load > 0 ? 'Do not put the earth back into the ditch. Turn the arm and tip it out beside the string with [fire].' : site.next().s < 60 ? 'The ditch is ready. Now open the puddle: dig with [fire] where the red flags stand.' : 'Dig with [fire] where the red flags stand: there the ditch is still too shallow for the water.') : 'The ditch is deep enough all the way. Wait until the water has run through it.'),
        end() { rig.clear(); },
    };
}

function funnels(stage, { run }) {
    const site = siteOf(run), { lions } = site; let said = 0; site.arm(); for (const o of lions) o.awake = true; const left = () => lions.filter(o => !o.out), far = o => Math.hypot(o.x - rig.t.x, o.z - rig.t.z), close = () => left().reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
    return {
        step() { for (const o of lions) if (!o.out && o.nearly() >= 1) o.leaves(); if (site.outs() > said) { said = site.outs(); _playKillConfirm(); heal(6); banner(tr`Funnel ${said}/3 is full`, ['He leaves in a huff. The bone stays', 'The second one goes, too. With his nose in the air', 'And the last. All three bones are there'][said - 1]); } },
        site, left, close, done: () => site.outs() === 3, count: () => `${site.outs()}/3`, goal: () => close()?.at ?? null,
        note: () => { const o = close(); return !o ? '' : far(o) < 96 ? 'You are too close, and the sand slides down under you. Reverse at full throttle!' : rig.load > 0 ? tr`Reach out with the arm over the funnel and tip the earth in with [fire]: ${pct(o.nearly())}% full.` : 'Scoop up some earth with [fire], a heap beside the ditch will do. Do not drive too near the funnels.'; },
        end() { for (const o of lions) { o.awake = false; if (!o.out) o.leaves(); } rig.clear(); },
    };
}

const fight = bossStage(siteOf);
export default {
    map, build: buildGarden, stages: { ditch, funnels, boss(stage, tools) { const site = siteOf(tools.run); site.arm(); site.idle = null; for (const o of site.lions) if (!o.out) o.leaves(); const f = fight(stage, tools); return { ...f, site, fight: () => false, linger: dt => f.boss.rest(dt) }; } },
    bosses: { saur: { name: 'THE GYPSOSAUR', title: 'all summer in plaster, and three bones short', make: () => spawnSaur(current), figure: () => new THREE.Group() } }, // (he sits in the plaster from the start: fossilPlay.js)
    step(dt, s, run) { const site = siteOf(run); site.step(dt); site.idle?.(dt); },
};
