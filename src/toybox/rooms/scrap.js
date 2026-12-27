/**
 * The scrapyard, a Toybox place in files of its own (toybox/rooms.js): the gate opens at three hundred kilos, and there are only two hundred in the yard.
 * One crane with a magnet (player/vehicles/crane.js), no gun, nothing that can wreck him, nothing that can be lost. What hangs on the rope swings, and
 * what is let go in a swing flies on (sim/crane.js):
 *   weigh       a cooker, a fridge and a bath onto the scale: the press gets its current, the gate opens a crack
 *   hogs        three hedgehogs of nails that stick to the magnet and wriggle. Let go over the press: each leaves a cube, a counterweight on the crane's back
 *   boss        Klamot (scrapKlamot.js): his shield, his arms, his magnet. Every cube makes the load calmer and the tug easier
 * scrapMap.js has the measures, scrapLook.js draws the place, scrapModels.js has what moves in it, scrapPlay.js says how that behaves.
 */
import { _playKillConfirm, _playScrap } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig } from '../../player/vehicles/crane.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { idleKlamot, spawnKlamot } from './scrapKlamot.js';
import { buildScrap } from './scrapLook.js';
import { ENOUGH, FULL, PRESS, SCALE, SCRAP_MAP as map } from './scrapMap.js';
import { createSite } from './scrapPlay.js';
import { bossStage } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3(), nearest = list => list.reduce((a, b) => (a && Math.hypot(a.x - rig.t.x, a.z - rig.t.z) <= Math.hypot(b.x - rig.t.x, b.z - rig.t.z) ? a : b), null);
let current = null;
const siteOf = run => { if (!run.room.site) { run.room.site = current = createSite(); current.idle = idleKlamot(current); } return run.room.site; };
const overPress = () => _v.set(PRESS.x, F + 90, PRESS.z), overScale = () => _v.set(SCALE.x, F + 60, SCALE.z);
const NAMES = { cooker: 'The cooker', fridge: 'The fridge', tub: 'The bath, and the duck' };

function weigh(stage, { run }) {
    const site = siteOf(run), loads = site.things.filter(o => o.kind in NAMES), left = () => loads.filter(o => o.mode !== 'set'); let n = 0; site.arm(); site.wants = o => (o.kind in NAMES ? 'scale' : null); rig.onHorn = () => { site.idle?.stir(); return true; };
    site.onSet = o => { if (left().length >= 3 - n) return; n = 3 - left().length; heal(5); _playKillConfirm(); if (n < 3) banner(tr`${NAMES[o.kind]}: ${o.kg} kilos`, n === 1 ? 'The arrows pull the rope in and let it out. Switch the magnet off in a swing, and the load flies.' : 'One more'); };
    return {
        step() {}, site, left, done: () => !left().length && Math.abs(site.kg - ENOUGH) < 1, count: () => `⚖️ ${site.kg}/${FULL}`, goal: () => (site.held.length ? overScale() : nearest(left())?.at ?? null),
        note: () => (site.held.length ? 'You carry scrap. Hang it over the scale, and press [fire] to switch the magnet off.' : rig.on ? 'The magnet is too far away. Drive closer, until it hangs right over the scrap.' : 'Drive up to the scrap, hang the magnet over it, and switch it on with [fire].'),
        end() { site.onSet = null; for (const o of loads) o.loose = false; site.gateway = 0.17; site.press.power = true; _playScrap('power'); rig.clear(); banner('Two hundred. The gate opens a crack', 'And the press has current now'); },
    };
}
function hogs(stage, { run }) {
    const site = siteOf(run), left = () => site.hogs.filter(o => o.mode !== 'gone'); let n = 0; site.arm(); site.press.power = true; site.gateway = Math.max(site.gateway, 0.17); site.wants = o => (o.kind === 'hog' ? 'press' : null); for (const o of site.hogs) o.wakes(); rig.onHorn = () => { site.idle?.stir(); return true; };
    site.onPressed = () => { site.counterweight(); heal(5); _playKillConfirm(); if (++n < 3) banner(tr`Hedgehog ${n}/3`, n === 1 ? 'A counterweight: now the load swings less' : 'One more'); };
    return {
        step() {}, site, left, done: () => n === 3 && !site.press.busy, count: () => `🔩 ${n}/3`, goal: () => (site.held.length ? overPress() : nearest(left().filter(o => o.mode !== 'in'))?.at ?? null),
        note: () => (site.held.length ? (rig.mark === 'high' ? 'The load hangs too low and hits the press. Pull the rope in with the arrows, until it is over the rim.' : rig.mark === 'good' ? 'You are over the press. Press [fire] now to let go!' : 'The nail hedgehogs hang on your magnet and wriggle. Take them over the press.') : site.press.busy ? 'The press is at work' : rig.on ? 'The hedgehogs come to the magnet by themselves. Wait until they hang on it.' : 'Switch the magnet on with [fire] near the hedgehogs: nails cannot resist it.'),
        end() { site.onPressed = null; rig.clear(); },
    };
}

const fight = bossStage(siteOf);
export default {
    map, build: buildScrap,
    stages: { weigh, hogs, boss(stage, tools) { // (whoever begins here, in a test, has the yard as it would be)
        const site = siteOf(tools.run); site.arm(); site.idle = null; site.press.power = true; site.gateway = Math.max(site.gateway, 0.17); for (const o of site.things) if (o.kind === 'hog') { o.loose = false; o.awake = false; } site.wants = o => ({ klamot: 'scale', arm: 'press', bonnet: 'press', lid: 'press' })[o.kind] ?? null;
        const f = fight(stage, tools); f.boss.begins(); rig.onHorn = () => f.boss.hears(); return { ...f, site, count: () => `⚖️ ${site.kg}/${FULL}`, fight: () => false, linger: dt => f.boss.rest(dt) };
    } },
    bosses: { klamot: { name: 'KLAMOT', title: 'a hundred kilos of odd parts', make: () => spawnKlamot(current), figure: () => new THREE.Group() } }, // (he sleeps against the tyres from the start: scrapPlay.js)
    step(dt, s, run) { const site = siteOf(run); site.step(dt); site.idle?.step(dt); },
};
