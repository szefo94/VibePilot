/**
 * The snowed-in estate, a Toybox place in files of its own (toybox/rooms.js): the first morning of the winter holidays, one snow plough
 * (player/vehicles/plough.js), no gun, nothing that can wreck him. The snow does not go away: it lies where he pushed it, from the first
 * minute to the last, so that every stage begins with what the one before has left behind:
 *   dig         out to Salty, the gritter, who is snowed up; from then on she comes along behind and grits what is clear. To the salt with her
 *   snowballs   five snowmen throw from behind their fences. Bury them up to the hat, or take away the snow they make their balls of
 *   boss        Mister Drift on the roundabout (snowDrift.js): what was pushed there in the first stage, he has eaten
 * snowMap.js has the measures, snowLook.js draws the place, snowModels.js has what moves in it, snowPlay.js says how that behaves.
 */
import { _playEmptyClip, _playKillConfirm, _playSnow } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig } from '../../player/vehicles/plough.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { driftFigure, spawnDrift } from './snowDrift.js';
import { buildEstate } from './snowLook.js';
import { GRITTER, SALT, SNOW_MAP as map } from './snowMap.js';
import { createEstate } from './snowPlay.js';
import { bossStage } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3(), pct = k => Math.round(k * 100);
/** So much of what buries her may be left when she breaks free. */
export const FREE = 0.25;
let current = null;
const estateOf = run => (run.room.estate ??= current = createEstate()), shares = k => Math.min(100, pct((1 - k) / (1 - FREE)));
const horn = estate => { rig.onHorn = t => { if (!estate.horn(t)) _playEmptyClip(); }; };

function dig(stage, { run }) {
    const estate = estateOf(run), { gritter } = estate; let here = false; horn(estate); rig.blocks.push(gritter.block);
    const far = () => Math.hypot(rig.t.x - GRITTER.x, rig.t.z - GRITTER.z);
    return {
        step() {
            if (!gritter.free && gritter.share() <= FREE) { gritter.out(); _playKillConfirm(); heal(10); banner('Salty is free!', 'Salty follows you and grits whatever you clear. Clear a way to the salt store for her.'); }
            if (gritter.free && !here && estate.atSalt()) { here = true; _playSnow('meep'); _playSnow('grit'); }
        },
        estate, done: () => here, count: () => (gritter.free ? tr`roundabout ${pct(estate.onRing())}%` : tr`${shares(gritter.share())}% · roundabout ${pct(estate.onRing())}%`), goal: () => (gritter.free ? _v.set(SALT.x, F + 90, SALT.z) : _v.set(GRITTER.x, F + 80, GRITTER.z)),
        note: () => (!rig.down ? 'The blade is up. Press [fire] to lower it.' : !gritter.free ? (far() < 210 ? 'Drive round Salty with the blade down, and throw the snow outwards. The arrows set the blade.' : 'Salty is stuck in the snow. Clear the way to her. The arrows set to which side the snow goes.') : gritter.slow ? 'Salty is stuck in deep snow again. Drive back and clear the way in front of her once more.' : 'Clear a way for Salty to the salt store. Do not push the snow onto the roundabout!'),
        end() { gritter.out(); rig.clear(); },
    };
}

function snowballs(stage, { run }) {
    const estate = estateOf(run), { men } = estate; let said = 0; const left = () => men.filter(m => !m.out), out = () => 5 - left().length, close = () => left().reduce((a, b) => (a && Math.hypot(a.x - rig.t.x, a.z - rig.t.z) <= Math.hypot(b.x - rig.t.x, b.z - rig.t.z) ? a : b), null);
    horn(estate); for (const m of men) { m.awake = true; rig.blocks.push(m.block); }
    return {
        step() { if (out() > said) { said = out(); _playKillConfirm(); heal(6); const last = men.filter(m => m.out).at(-1); banner(tr`Snowman ${said}/5`, last.out === 'buried' ? 'Up to the hat. He takes it well' : 'Nothing left to throw. He takes it well'); } },
        estate, left, close, done: () => out() === 5, count: () => `${out()}/5`, goal: () => close()?.at ?? null, note: () => { const m = close(); return m && Math.hypot(m.x - rig.t.x, m.z - rig.t.z) < 190 ? tr`Push snow onto the snowman with the blade, up to his hat: ${pct(m.nearly())}%.` : 'Drive out of the red rings, snowballs land there. Bury each snowman, or clear away all the snow round him.'; },
        end() { for (const m of men) { m.awake = false; if (!m.out) m.yields('starved'); } rig.clear(); },
    };
}

const fight = bossStage(run => { const estate = estateOf(run); estate.gritter.out(); });
export default {
    map, build: buildEstate, stages: { dig, snowballs, boss(stage, tools) { const estate = estateOf(tools.run); rig.clear(); const f = fight(stage, tools); horn(estate); return { ...f, estate, fight: () => false, linger: dt => f.boss.rest(dt) }; } },
    bosses: { drift: { name: 'MISTER DRIFT', title: 'he only wanted to stand where the children are', make: () => spawnDrift(current), figure: driftFigure } },
    step(dt, s, run) { estateOf(run).step(dt, s); },
};
