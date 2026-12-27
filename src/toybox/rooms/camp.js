/**
 * The scout camp by the lake, a Toybox place in files of its own (toybox/rooms.js): everybody is asleep, and nobody has put out the campfire.
 * One fire engine (player/vehicles/firetruck.js), no gun, nothing that can wreck it. Fire creeps through dry grass and stops at wet grass
 * (sim/grassFire.js), and what has burnt or is wet stays so:
 *   embers      an empty tank, and three campfires left burning. A full tank is enough for two
 *   meadow      sparks hop to the tents and set the grass on fire. With the last of them out it burns down where it is. The one stage that can be lost: when all five tents have burnt, it begins again
 *   boss        the Bonfiend (campBonfiend.js): hungry, then up the tower, then small. Every tent that still stands sends a scout with a bucket
 * campMap.js has the measures, campLook.js draws the place, campModels.js has what moves in it, campPlay.js says how that behaves.
 */
import { _playCamp, _playKillConfirm } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig } from '../../player/vehicles/firetruck.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { idleFiend, spawnFiend } from './campBonfiend.js';
import { buildCamp } from './campLook.js';
import { CAMP_MAP as map, HOME, PUMP } from './campMap.js';
import { createSite } from './campPlay.js';
import { bossStage, rnd } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3(), pct = k => Math.round(k * 100), far = o => Math.hypot(o.x - rig.t.x, o.z - rig.t.z), nearest = list => list.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
/** When he shakes sparks off, in frames, and how many. */
export const WAVES = Object.freeze([[60, 4], [900, 3], [1800, 4], [2640, 4]]);
let current = null;
const siteOf = run => { if (!run.room.site) { run.room.site = current = createSite(); current.idle = idleFiend(current); } return run.room.site; };
const pumpAt = () => _v.set(PUMP.x, F + 60, PUMP.z);

function embers(stage, { run }) {
    const site = siteOf(run); let said = 0, full = false; site.arm(); rig.water = 0; const left = () => site.left.filter(o => !o.out), outs = () => 3 - left().length;
    return {
        step() { if (!full && rig.water >= 1) { full = true; heal(4); banner('The tank is full', 'It holds enough for two campfires. Stop pouring as soon as one is out.'); } if (outs() > said) { said = outs(); _playKillConfirm(); heal(6); if (said < 3) banner(tr`Campfire ${said}/3 is out`, said === 1 ? 'Properly out: it does not even smoke' : 'One more'); } },
        site, left, done: () => outs() === 3, count: () => `🔥 ${outs()}/3 💧 ${pct(rig.water)}%`, goal: () => (rig.water < 0.1 || rig.filling ? pumpAt() : nearest(left())?.at ?? null),
        note: () => (rig.filling ? 'The tank is filling with water. Stay at the pump until it is full.' : rig.water < 0.1 ? 'The tank is empty. Drive to the pump at the jetty to fill it with water.' : 'Hold [fire] and pour water on the campfire until it is quite out. If you stop too early, it flares up again.'),
        end() { rig.clear(); },
    };
}

function meadow(stage, { run, lose }) {
    const site = siteOf(run), { grass, tents, idle } = site; let t = 0, wave = 0, lost = 0, over = false, kept = null; site.arm(); rig.water = 1; for (const o of site.left) if (!o.out) { o.heat = 0; o.wets(o.x, o.z, 1); } kept = site.save();
    const start = () => { t = 0; wave = 0; lost = 0; over = false; grass.tame = false; rig.water = 1; }, burning = () => tents.filter(o => o.lit), quiet = () => wave >= WAVES.length && !site.sparks.length && !grass.burning.length;
    /** What is most urgent now: a tent that burns, a spark, the fire nearest to a tent. */
    const urgent = () => { const b = nearest(burning()); if (b) return b.at; const s = nearest(site.sparks); if (s) return s.at; const i = grass.nearest(rig.t.x, rig.t.z); return i < 0 ? null : _v.set(grass.x(i), F + 40, grass.z(i)); };
    return {
        step(dt) {
            if (over) return; t += dt; const w = WAVES[wave]; if (w && t >= w[0]) { for (let k = 0; k < w[1]; k++) { const a = ((k + 0.5) / w[1] - 0.5) * 4.4 + rnd(-0.3, 0.3), d = rnd(150, 215); idle.shake(HOME.x + Math.sin(a) * d, HOME.z + Math.cos(a) * d); } if (wave) banner('He shakes himself again', 'More sparks. Do not let them get to dry grass'); wave++; }
            if (!grass.tame && wave >= WAVES.length && t > WAVES.at(-1)[0] + 60 && !site.sparks.length) { grass.tame = true; if (grass.burning.length) banner('The last spark is out, and the wind drops', 'What still burns goes no farther. Look after the tents'); }
            if (site.lost > lost) { lost = site.lost; if (lost < 5) banner(tr`A tent has burnt down: ${5 - lost} left`, 'Nobody was hurt. But there goes a bucket'); }
            if (lost === 5) { over = true; _playCamp('collapse'); lose('All five tents have burnt down', 'The scouts sit in the lake up to their necks. Once more', () => { site.load(kept); start(); }); }
        },
        site, urgent, burning, done: () => !over && quiet(), count: () => `⛺ ${site.saved}/5 ✨ ${site.sparks.length} 💧 ${pct(rig.water)}%`, goal: () => (rig.water < 0.06 || rig.filling && rig.water < 0.9 ? pumpAt() : urgent()),
        note: () => (grass.tame && !burning().length ? 'The fire is burning down. Stay near the tents until it is over.' : rig.filling ? 'The tank is filling with water. Stay at the pump until it is full.' : rig.water < 0.06 ? 'The tank is empty. Drive quickly to the pump at the jetty and fill it.' : burning().length ? 'A tent is on fire! Drive up to it and pour water on it: hold [fire].' : site.sparks.length ? 'Put out the sparks and wet the dry grass in front of the tents. Fire cannot cross wet grass.' : grass.burning.length ? 'No more sparks are coming. Now put out what still burns in the grass.' : 'Use the quiet moment to wet the grass in front of the tents, for more sparks are coming.'),
        end() { site.stop(); rig.clear(); for (const o of tents) if (!o.gone) o.burn = 0; if (site.saved === 5) banner('All five tents are standing', 'Every scout will come with a bucket'); },
    };
}

const fight = bossStage(siteOf);
export default {
    map, build: buildCamp, stages: { embers, meadow, boss(stage, tools) { const site = siteOf(tools.run); site.arm(); site.idle = null; site.stop(); rig.water = Math.max(rig.water, 0.6); const f = fight(stage, tools); f.boss.begins(); return { ...f, site, count: () => `💧 ${pct(rig.water)}%`, fight: () => false, linger: dt => f.boss.rest(dt) }; } },
    bosses: { bonfiend: { name: 'THE BONFIEND', title: 'nobody put him out, so he got up', make: () => spawnFiend(current), figure: () => new THREE.Group() } }, // (he dances in the glade from the start: campPlay.js)
    step(dt, s, run) { const site = siteOf(run); site.step(dt); site.idle?.step(dt); },
};
