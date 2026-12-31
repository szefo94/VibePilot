/**
 * The field on fire, a Toybox place in files of its own (toybox/rooms.js): Grandpa's wheat on the hottest day of August. Four machines, no gun,
 * nothing that can wreck them. Fire goes where there is something to burn (sim/grassFire.js), and each stage takes that away from it in another way:
 *   belt     bare earth: the combine mows a strip right across the wheat, the tractor ploughs it. Quails sit in it: the horn sends them off
 *   ditch    water: no plough gets through the stony meadow, so the excavator digs the old ditch free, from the pond to the yard
 *   barn     wet straw: burning straw flies over both. The fire engine fills up at the very ditch, and wets the rings before it lands
 *   boss     Lady Midday (wheatNoon.js), who guards the corn. She wants her rest and the last sheaf
 * The first three can be lost, and begin again by themselves; what has been mown, ploughed and dug stays so.
 * wheatMap.js has the measures, wheatLook.js draws the place, wheatModels.js has what moves in it, wheatPlay.js says how that behaves.
 */
import { _playCamp, _playKillConfirm } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig as shovel } from '../../player/vehicles/excavator.js';
import { rig as farm } from '../../player/vehicles/farm.js';
import { rig as truck } from '../../player/vehicles/firetruck.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { bossStage, clamp01, rnd } from './spaceKit.js';
import { buildWheat } from './wheatLook.js';
import { BARN, BELT, DITCH, POND, WHEAT_MAP as map } from './wheatMap.js';
import { idleLady, spawnLady } from './wheatNoon.js';
import { createSite, front } from './wheatPlay.js';

const F = groundLevel, _v = new THREE.Vector3(), pct = k => Math.round(k * 100), HORN = { does: 'Horn: sends the quails out of the wheat', says: 'HORN: sends the quails out of the wheat' };
/** How much of the belt has to be mown. How fast the fire comes: `near` (share of its speed) once it is as good as there, `far` from there on at full speed. */
export const ENOUGH = 0.93, PACE = Object.freeze({ near: 0.32, far: 230 });
/** When burning straw comes, in frames; how many pieces fall in the wheat, and how many on the roof. */
export const GUSTS = Object.freeze([[90, 2, 0], [660, 3, 0], [1260, 2, 1], [1880, 4, 0], [2520, 3, 1], [3180, 4, 2]].map(Object.freeze)), LEAST = 0.4;
/** The fire takes its time where the work is not done yet. */
export const paceOf = (z, line) => Math.max(PACE.near, Math.min(1, (z - line) / PACE.far));
let current = null, ride = null;
const siteOf = run => { if (!run.room.site) { run.room.site = current = createSite(); current.idle = idleLady(current); } return run.room.site; };
const near = (list, t) => list.reduce((a, b) => (a && Math.hypot(a.x - t.x, a.z - t.z) <= Math.hypot(b.x - t.x, b.z - t.z) ? a : b), null);

function belt(stage, tools) {
    const { run, lose } = tools, site = siteOf(run); let ploughs = false, closed = false, over = false, told = 0, scan = 0, open = [], t = 0; ride = tools.ride; site.arm(farm); site.rides = 'combine'; farm.horn = HORN; farm.lock = true;
    farm.onHorn = r => { for (const q of site.quails) if (!q.away && Math.hypot(q.x - r.x, q.z - r.z) < 230) { q.goes(); heal(3); if (++told === 1) banner('Off they go', 'The quails move to the green corner, where the last sheaf will stand'); } };
    const waiting = () => site.quails.find(q => !q.away && Math.hypot(q.x - farm.t.x, q.z - farm.t.z) < 190);
    return {
        site, get ploughs() { return ploughs; }, open: () => open, waiting,
        step(dt) {
            if (over) return; t += dt; if (!ploughs) site.mow(farm.t); else { farm.load = farm.tool ? 0.16 : 0; if (farm.tool) site.plough(farm.t, dt); } if ((scan -= dt) <= 0) { scan = 12; if (ploughs) { closed = site.tight(); open = site.openAt(); } }
            if (!ploughs && site.mown >= ENOUGH) { ploughs = true; site.mowRest(); for (const q of site.quails) q.goes(); farm.load = 0; farm.lock = false; farm.onHorn = farm.horn = null; site.rides = 'tractor'; ride('tractor'); _playKillConfirm(); heal(8); banner('Mown! Now the plough', 'Stubble still burns, only less. Lower the plough and turn over one strip from end to end.'); scan = 0; open = site.openAt(); }
            const z = front(site.wheat); site.pace.wheat = closed ? 1.8 : paceOf(z, BELT.z1 + 10) * (t < 240 ? 0.7 : 1);
            if (z < BELT.z0 - 10) { over = true; _playCamp('collapse'); lose('The fire has come over the belt', 'What you have mown and ploughed stays. Close the gaps, and it cannot pass', () => { site.kindle(); over = false; t = 0; }); }
        },
        done: () => !over && ploughs && closed, count: () => (ploughs ? `🚩 ${open.length ? Math.round((1 - open.length / 46) * 100) : 100}%` : `🌾 ${Math.min(100, Math.round(site.mown / ENOUGH * 100))}%`),
        goal() { if (ploughs) { const o = near(open, farm.t); return o && _v.set(o.x, F + 40, o.z); } const q = waiting(); if (q) return _v.set(q.x, F + 50, q.z); const i = site.standing(), o = near(i.map(k => ({ x: site.wheat.x(k), z: site.wheat.z(k) })).filter(p => Math.hypot(p.x - farm.t.x, p.z - farm.t.z) > 60), farm.t); return o && _v.set(o.x, F + 50, o.z); },
        note: () => (!ploughs ? (waiting() ? 'A quail family is sitting in the wheat right in front of you. Honk with [fire], and they will move away.' : 'Mow the wheat between the red flags and the fire, right across the field. Drive over it with the combine.') : !farm.tool ? 'The plough is up. Press [missile] to lower it, then drive along the belt.' : open.length > 8 ? 'Plough one strip through the stubble, from one end of the field to the other. Fire cannot cross bare earth.' : 'There are still gaps in the ploughed strip. Close them where the flags are red.'),
        end() { closed = true; site.pace.wheat = 1.8; farm.clear(); farm.lock = false; banner('The belt holds', 'Behind it the wheat is safe. But look to the east'); }, linger() { site.pace.wheat = 1.8; },
    };
}

function ditch(stage, tools) {
    const { run, lose } = tools, site = siteOf(run), { plugs } = site; let over = false, said = 0, wet = false, scan = 0, all = false; site.sprung(1); site.arm(shovel); site.rides = 'excavator';
    const left = () => plugs.filter(o => !o.done), line = POND.z + 20;
    return {
        site, left,
        step(dt) {
            if (over) return; if ((scan -= dt) <= 0) { scan = 15; wet = site.flooded(DITCH.from, DITCH.corner); all = wet && site.flooded(DITCH.corner, DITCH.long - 20); }
            const n = plugs.length - left().length; if (n > said) { said = n; heal(5); _playKillConfirm(); if (n < plugs.length) banner(tr`The ditch is free: ${n}/${plugs.length}`, n === 1 ? 'Look, the water comes after you' : 'On to the next red flags'); else banner('Free from end to end', 'Now let the water run'); }
            const z = front(site.meadow); site.pace.meadow = wet ? 1.8 : 0.85 * paceOf(z, line + 10);
            if (z < line - 20) { over = true; _playCamp('collapse'); lose('The fire has jumped the dry ditch', 'What you have dug stays dug. This time the water will be there first', () => { site.kindleMeadow(); over = false; }); }
        },
        done: () => !over && all && !left().length, count: () => `🚩 ${plugs.length - left().length}/${plugs.length}`, goal: () => near(left(), shovel.t)?.at ?? null,
        note: () => (!left().length ? 'Everything is dug. The water is running down to the yard.' : shovel.load > 0 ? 'The bucket is full. Turn the cab away from the ditch and tip the earth out with [fire].' : 'Dig with [fire] where the red flags stand, until the ditch is as deep there as on both sides.'),
        end() { site.pace.meadow = 1.8; shovel.clear(); banner('Water all the way to the yard', 'No fire gets across that, and one can fill a tank there'); }, linger() { site.pace.meadow = 1.8; },
    };
}

function barn(stage, { run, lose }) {
    const site = siteOf(run), { wheat, barn: roof } = site; let t = 0, gust = 0, waits = 900, over = false, kept = null; site.sprung(2); site.sprung(3); site.rake(); site.arm(truck); site.rides = 'firetruck'; truck.water = 0; site.pace.wheat = 0.62; site.pace.meadow = 1.8; wheat.tame = false; kept = wheat.save();
    const start = () => { t = 0; gust = 0; over = false; wheat.tame = false; roof.clear(); roof.told = false; }, quiet = () => gust >= GUSTS.length && !site.straws.length && !wheat.burning.length && !roof.lit().length;
    const blow = ([, n, top]) => { for (let k = 0; k < n; k++) site.straw(((k + 0.5) / n - 0.5) * 420 - 10 + rnd(-40, 40), rnd(-230, -90)); for (let k = 0; k < top; k++) site.straw(BARN.x + (top > 1 ? (k ? 70 : -70) : rnd(-1, 1) < 0 ? -60 : 60) + rnd(-20, 20), BARN.z + 42, true); };
    /** What is most urgent now: the roof, straw about to land, the fire in the wheat. */
    const urgent = () => { const a = near(roof.lit(), truck.t); if (a) return a.at; const top = site.straws.find(o => o.roof); if (top) return top.at; const i = wheat.nearest(truck.t.x, truck.t.z); if (i >= 0) return _v.set(wheat.x(i), F + 40, wheat.z(i)); return near(site.straws, truck.t)?.at ?? null; };
    const fill = () => { const p = site.spring(); return _v.set(p.x, F + 40, p.z); };
    return {
        site, urgent, quiet,
        step(dt) {
            if (over) return; if ((waits -= dt) <= 0 || truck.water > 0.6 || t > 0) t += dt; /* (first there is time to fill the tank) */ const g = GUSTS[gust]; if (g && t >= g[0]) { gust++; blow(g); banner(gust === 1 ? 'Burning straw in the air!' : g[2] > 1 ? 'The strongest gust yet' : 'Another gust', gust === 1 ? 'The rings show where it will land. Wet the straw there first, and nothing happens' : g[2] ? 'Some of it flies to the roof of the barn' : 'Watch the rings'); }
            if (gust >= GUSTS.length && !site.straws.length && !wheat.tame && t > GUSTS.at(-1)[0] + 500) { wheat.tame = true; if (wheat.burning.length) banner('The wind drops', 'What still burns goes no farther'); }
            if (roof.lit().length && !roof.told) { roof.told = true; banner('The barn is on fire!', 'Drive up close and pour water on the roof'); }
            if (roof.burn >= 1 || site.saved < LEAST) { over = true; _playCamp('collapse'); lose(roof.burn >= 1 ? 'The barn has burnt down' : 'Too much of the wheat has burnt', roof.burn >= 1 ? 'Everybody is out, and Ciapek too. Once more' : 'There would be no bread from that. Once more', () => { site.calm(); wheat.load(kept); start(); }); }
        },
        done: () => !over && quiet(), count: () => `🌾 ${pct(site.saved)}% 🏠 ${pct(1 - roof.burn)}% 💧 ${pct(truck.water)}%`, goal: () => (truck.water < 0.05 || truck.filling && truck.water < 0.9 ? fill() : urgent() ?? (truck.water < 0.8 ? fill() : null)),
        note: () => (truck.filling ? 'The tank is filling with water. Stay beside the ditch until it is full.' : truck.water < 0.05 ? 'The tank is empty. Drive up to the ditch, and it fills by itself.' : roof.lit().length ? 'The thatched roof is on fire! Drive up to the barn and pour water on it: hold [fire].' : site.straws.length ? 'Burning straw is coming down. Pour water into the red rings before it lands: hold [fire].' : wheat.burning.length ? 'The wheat is on fire. Pour water on the flames before they spread: hold [fire].' : 'A quiet moment. Fill the tank at the ditch, for the wind is not done yet.'),
        end() { wheat.tame = true; truck.clear(); const k = pct(site.saved); banner(tr`${k}% of the wheat is saved`, k > 95 ? 'And hardly a straw of the roof is singed' : 'That is enough for bread until next summer'); },
    };
}

const fight = bossStage(siteOf);
export default {
    map, build: buildWheat, stages: { belt, ditch, barn, boss(stage, tools) { const site = siteOf(tools.run); ride = tools.ride; site.sprung(3); site.arm(truck); site.rides = 'firetruck'; site.idle = null; truck.water = Math.max(truck.water, 0.7); const f = fight(stage, tools); f.boss.begins(); return { ...f, site, count: () => (site.rides === 'combine' ? `🌾 ${pct(clamp01(site.plot.share / 0.86))}%` : `💧 ${pct(truck.water)}%`), fight: () => false, linger: dt => f.boss.rest(dt) }; } },
    bosses: { midday: { name: 'LADY MIDDAY', title: 'nobody has rested at noon', make: () => spawnLady(current, id => ride(id)), figure: () => new THREE.Group() } }, // (she stands in the wheat from the start: wheatNoon.js)
    step(dt, s, run) { const site = siteOf(run); site.step(dt); site.idle?.step(dt); },
};
