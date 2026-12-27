/**
 * Grandma's pastry board, a Toybox place in files of its own (toybox/rooms.js): a winter evening, yeast dough, a tin road roller (player/vehicles/roller.js).
 * No gun, nothing that can wreck him, nothing that can be lost. On a road what is flat stays flat; dough rises again (sim/dough.js), so one works against time:
 *   rollout     the whole cake thin. Blisters swell in it; what bursts pushes the dough up again
 *   cutters     six cutters. Under a cutter the dough has to be thin: such a gingerbread man stands up and helps. A fat one runs away, until he is rolled
 *   boss        Zakwas (pastryZakwas.js): warmth, two of him, and flat at last. Every man of the second stage guards the border in his second phase
 * pastryMap.js has the measures, pastryLook.js draws the place, pastryModels.js has what moves in it, pastryPlay.js says how that behaves.
 */
import { _playKillConfirm } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig } from '../../player/vehicles/roller.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { buildPastry } from './pastryLook.js';
import { CAKE, PASTRY_MAP as map } from './pastryMap.js';
import { createSite } from './pastryPlay.js';
import { spawnZakwas, zakwasFigure } from './pastryZakwas.js';
import { bossStage } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3(), pct = k => Math.round(100 * k);
/** So much of the cake has to be thin at the same time; how often a blister comes in the first two stages. */
export const DONE = Object.freeze({ share: 0.7, first: 420, second: 480 });
let current = null;
const siteOf = run => (run.room.site ??= current = createSite());
const mine = o => Math.hypot(o.x - rig.t.x, o.z - rig.t.z), nearest = list => list.reduce((a, b) => (a && mine(a) <= mine(b) ? a : b), null);

function rollout(stage, { run }) {
    const site = siteOf(run), { dough } = site; let share = 0, look = 0, spot = null; site.every = DONE.first;
    site.onPop = by => { if (by === 'roller') { heal(2); site.say('pop', 'Pfff!', 'Roll over the blisters before they burst'); } };
    site.onBurst = () => site.say('burst', 'A blister has burst', 'It pushes the dough up again. Those with a red ring are about to');
    /** Where most of what is thick lies, not too far away. */
    const thick = () => { let best = null, most = 0; for (let i = 0; i < 40; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 40) * 0.98, x = CAKE.x + Math.sin(a) * q * CAKE.a, z = CAKE.z + Math.cos(a) * q * CAKE.b, h = dough.mean(x, z, 40); if (h <= 8.5) continue; const v = h - mine({ x, z }) * 0.02; if (!best || v > most) { most = v; best = { x, z }; } } return best; };
    return {
        step(dt) { if ((look -= dt) > 0) return; look = 12; share = dough.thin(); spot = thick(); }, site, share: () => share, done: () => share >= DONE.share, count: () => tr`${pct(share)}% of ${pct(DONE.share)}%`, goal: () => { const b = nearest(site.bubbles.filter(o => o.late)) ?? spot; return b ? _v.set(b.x, F + 60, b.z) : null; },
        note: () => (site.bubbles.some(b => b.late) ? 'A blister in the dough is about to burst. Drive over it quickly to flatten it!' : rig.heavy ? 'Roll slowly, and the dough gets flat. Hold [fire] to strew flour behind you: on flour it rises more slowly.' : Math.abs(rig.t.v) > 1.5 ? 'You are too fast to get the dough flat. Slow down, or press [missile] to put your full weight on it.' : 'Drive over the whole cake. The slower you go, the flatter it gets. Hurry, for it rises again!'),
        end() { rig.clear(); banner('The whole cake is thin', 'The dough is flat. Now drive over the cutters quickly, before it rises.'); },
    };
}
function cutters(stage, { run }) {
    const site = siteOf(run), { cutters: six, men } = site, left = () => six.filter(c => c.mode === 'lies'), fat = () => men.filter(o => !o.good && (o.mode === 'runs' || o.mode === 'rises')), used = () => six.filter(c => c.mode === 'cuts' || c.mode === 'used').length; site.every = DONE.second; for (const c of six) c.jumps();
    site.onPop = by => { if (by === 'man') site.say('prick', 'He has pricked a blister', 'Whoever can stand, helps'); };
    site.onCut = (c, o) => { _playKillConfirm(); if (o.good) { heal(5); if (used() < 6) banner(tr`Gingerbread man ${site.good().length}`, site.good().length === 1 ? 'He can stand! From now on he pricks blisters for you' : ''); } else site.say('fat', 'Too thick!', 'He runs away. Roll over him, and he is thin enough after all'); };
    site.onMended = () => { heal(3); _playKillConfirm(); banner('Now he is thin enough', 'And not even cross with you'); }; site.onFled = () => site.say('fled', 'He has jumped off the board', 'One guard fewer for later');
    return {
        step() {}, site, left, fat, done: () => used() === 6 && !fat().length && !men.some(o => o.mode === 'rises'), count: () => tr`${used()}/6 · standing: ${site.good().length}`, goal: () => { const o = fat()[0] ?? nearest(left()); return o ? _v.set(o.x, F + 60, o.z) : null; },
        note: () => { if (fat().length) return 'The fat gingerbread man is running away. Drive after him and roll over him.'; const c = nearest(left()); return !c ? '' : c.thin ? 'The dough is thin enough and the ring is green. Now drive over the middle of the cutter.' : tr`The dough is still too thick round this cutter. Roll it flat beside it first: ${pct(Math.min(1, 8.6 / c.thick))}%.`; },
        end() { rig.clear(); banner(tr`${site.good().length} of six can stand`, 'They will hold the border for you. And in the bowl something wakes up'); },
    };
}

const fight = bossStage(siteOf);
export default {
    map, build: buildPastry,
    stages: { rollout, cutters, boss(stage, tools) { // (whoever begins here, in a test, finds the board as it would be)
        const site = siteOf(tools.run); site.calm(); for (const c of site.cutters) if (c.mode === 'rack') c.mode = 'used'; rig.clear(); const f = fight(stage, tools); return { ...f, site, fight: () => false, linger: dt => f.boss.rest(dt), count: () => { const { index } = f.boss.fight, { now } = f.boss; return index === 0 ? `❄️ ${pct(now.chill)}%` : index === 1 ? `↔️ ${pct(now.apart)}%` : `🍪 ${now.fitted}/2`; } };
    } },
    bosses: { zakwas: { name: 'ZAKWAS', title: 'three days by the warm stove', make: () => spawnZakwas(current), figure: zakwasFigure } },
    step(dt, s, run) { siteOf(run).step(dt); },
};
