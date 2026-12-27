/**
 * The frozen pond, a Toybox place in files of its own (toybox/rooms.js): a winter evening, a match that was to be played, something large under the ice, and
 * a toy hovercraft (player/vehicles/hovercraft.js). No gun, nothing that can wreck him, nothing that can be lost. He glides and hardly brakes, and what he blows
 * away lies behind him: so everything is done with one's back to it.
 *   lanterns    four lanterns under heaps of snow. Round one that burns the ice is clear, and one sees who swims there
 *   match       three goals against the penguins, who guard all together. Afterwards they are on his side
 *   boss        the pike (pondPike.js): from below, out of the hole, and the hook. Without the penguins nobody would hold the line
 * pondMap.js has the measures, pondLook.js draws the place, pondModels.js has what moves in it, pondPlay.js says how that behaves.
 */
import { _playKillConfirm, _playPond } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { sparkle } from '../../effects/particles.js';
import { rig } from '../../player/vehicles/hovercraft.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { buildPond } from './pondLook.js';
import { BOULDERS, FACE_OFF, GOAL, HEAP, POND_MAP as map } from './pondMap.js';
import { pikeFigure, spawnPike } from './pondPike.js';
import { createSite, puffs } from './pondPlay.js';
import { bossStage } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3();
/** Goals to score, how many penguins stand before each of them; after how long without one a penguin is out of breath and sits out;
 *  how long the puck may be stuck in one place, and be played without a goal, until it is dropped in the middle again. */
export const GOALS = Object.freeze({ wanted: 3, guards: [3, 4, 5], tires: 30 * 60, stuck: 9 * 60, fresh: 65 * 60 });
let current = null;
const siteOf = run => (run.room.site ??= current = createSite());
const mine = o => Math.hypot(o.x - rig.t.x, o.z - rig.t.z);

function lanterns(stage, { run }) {
    const site = siteOf(run), left = () => site.lanterns.filter(l => !l.lit), next = () => left().sort((a, b) => mine(a) - mine(b))[0] ?? null; site.fish.prowls = true;
    site.onLit = () => { heal(4); _playKillConfirm(); const n = 4 - left().length; if (n === 1) banner('It burns!', 'The ice round it is clear. And something large swims below'); else if (n < 4) banner(tr`Lantern ${n}/4`, ''); }; site.onStrike = () => site.say('strike', 'Something comes from below', 'Out of the blue ring: he bumps against the ice');
    return {
        step() {}, site, left, next, done: () => !left().length, count: () => `${4 - left().length}/4`, goal: () => { const l = next(); return l ? _v.set(l.x, F + 60, l.z) : null; },
        note: () => { const l = next(); if (!l) return ''; const d = mine(l); return d > 240 ? 'Drive to the next heap of snow. Pufek glides on for a long way, so brake early.' : rig.jet ? tr`Keep blowing with [fire] until the lantern is free. Snow left: ${Math.max(0, Math.round(100 * (l.thick - HEAP.thin) / (HEAP.h * 0.9 - HEAP.thin)))}%.` : 'Turn your back to the heap and hold [fire]: Pufek blows backwards.'; },
        end() { rig.clear(); banner('Now one can see him', 'As long as a rowing boat, and he trails a line. But first there is a match'); },
    };
}
function match(stage, { run }) {
    const site = siteOf(run), { puck } = site; let pause = 70, long = 0, lies = 0, round = 0; const spot = { x: 0, z: 0 }; site.goals = 0; site.fish.prowls = false; site.guards(GOALS.guards[0]);
    site.onFall = () => site.say('fall', 'They are made of plush', 'The blower bowls them over, and they need a while to get up');
    site.onGoal = () => { site.goals++; _playPond('horn'); _playKillConfirm(); heal(5); sparkle(_v.set(GOAL.x + 10, F + 40, puck.z), [1, 0.85, 0.4], 34); puffs(GOAL.x + 20, 10, puck.z, 14, 80); pause = 130; if (site.goals < GOALS.wanted) banner(tr`Goal! ${site.goals}/${GOALS.wanted}`, site.goals === 1 ? 'Now there are four of them' : 'And now all five'); };
    /** Wherever it has got stuck, for whatever reason: nobody has to wait for ever. */
    function unstick(dt) {
        round += dt; lies += dt; if (Math.hypot(puck.x - spot.x, puck.z - spot.z) > 60) { spot.x = puck.x; spot.z = puck.z; lies = 0; }
        if (round < GOALS.fresh && (lies < GOALS.stuck || Math.hypot(puck.x - FACE_OFF.x, puck.z - FACE_OFF.z) < 90)) return;
        site.unstuck = { x: Math.round(puck.x), z: Math.round(puck.z), lies: Math.round(lies), round: Math.round(round) }; lies = round = 0; puck.drop(); banner('A new face-off', 'The puck comes from above');
    }
    return {
        step(dt) { if (puck.on) { unstick(dt); long += dt; const n = GOALS.guards[site.goals], out = Math.min(n - 1, Math.floor(long / GOALS.tires)); if (site.flock.filter(o => o.plays).length > n - out) { site.guards(n - out); site.say('tired', 'One of them is out of breath', 'Plush is warm. The gap before the goal grows'); } } if (puck.on || site.goals >= GOALS.wanted) { pause = site.goals >= GOALS.wanted ? pause - dt : pause; return; } if ((pause -= dt) <= 0) { site.guards(GOALS.guards[site.goals]); long = lies = round = 0; puck.drop(); } },
        site, done: () => site.goals >= GOALS.wanted && pause < 80, count: () => `${site.goals}/${GOALS.wanted}`, goal: () => (puck.on ? _v.set(puck.x, F + 60, puck.z) : null),
        note: () => (!puck.on ? 'The puck comes from above' : puck.x > 300 ? 'Turn your back to the goal and hold [fire]: you blow the puck in, and the penguins with it.' : 'Get the puck into the goal. Push it with your bumper, or turn your back to it and blow with [fire].'),
        end() { site.joins(); for (const o of site.flock) o.cheers(200); rig.clear(); puck.gone(); puck.m.visible = false; banner('Well played', 'They are on your side now. And below somebody has had enough of the noise'); },
    };
}

const fight = bossStage(siteOf);
export default {
    map, build: buildPond,
    stages: { lanterns, match, boss(stage, tools) { // (whoever begins here, in a test, finds the pond as it would be)
        const site = siteOf(tools.run); for (const l of site.lanterns) l.lights(true); site.onLit = null; site.joins(); site.puck.gone(); site.puck.m.visible = false; rig.clear(); const f = fight(stage, tools); return { ...f, site, fight: () => false, linger: dt => f.boss.rest(dt), count: () => { const { index } = f.boss.fight, { now } = f.boss; return index === 0 ? `🪨 ${now.bonked}/${BOULDERS.length}` : index === 1 ? `💨 ${now.thrown}/3` : `🪝 ${Math.min(2, Math.floor(now.turns))}/2`; } };
    } },
    bosses: { pike: { name: 'THE PIKE', title: 'somebody large under the ice', make: () => spawnPike(current), figure: pikeFigure } },
    step(dt, s, run) { siteOf(run).step(dt); },
};
