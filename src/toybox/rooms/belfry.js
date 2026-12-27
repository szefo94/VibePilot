/**
 * The loft of a church tower, a Toybox place in files of its own (toybox/rooms.js): Gothic, stained glass, and a clock that has not gone
 * for a hundred years. Each thing done is what the next one needs:
 *   pigeons   they nest in the clock. The shutters have to be open first; then flock by flock, or all at once with the bell
 *   gears     three of them are missing, each one put back sets a pendulum swinging. Jackdaws come in by the open shutters
 *   boss      the clock goes, so the cuckoo wakes. She only comes out on the hour: the player moves the hands
 * belfryLook.js draws the loft, belfryModels.js has what moves in it, belfryPlay.js says how that behaves.
 */
import { _playCollectGreen, playNote } from '../../audio.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { PUFF, emit, sparkle } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { cargo, trigger } from '../triggers.js';
import { buildBelfry } from './belfryLook.js';
import { BELFRY as map, GLASS, LOFT, WINDOWS } from './belfryMap.js';
import { createTower, spawnCuckoo, spawnJackdaw } from './belfryPlay.js';
import { V, bossStage, clear } from './spaceKit.js';

const SHY = 125, GLINT = [1, 0.85, 0.4], DUST = [0.75, 0.7, 0.6];
let current = null;
function towerOf(run) {
    if (!run.room.tower) { const tower = run.room.tower = createTower(scene, run.list.some(o => o.kind === 'dust')); run.room.hazards = tower.hazards; }
    return (current = run.room.tower);
}
const closest = (list, at) => list.reduce((a, b) => (a && at(a).distanceToSquared(plane.position) <= at(b).distanceToSquared(plane.position) ? a : b), null);

function pigeons(stage, { run }) {
    const tower = towerOf(run), left = () => tower.flocks.filter(f => f.at < 2), gone = () => 3 - left().length; let said = false, bellWait = 0;
    const latch = trigger({ at: V(LOFT.shutters.latch), r: 54, by: 'both', label: 'latch', onSet() { tower.open(); banner('Fresh air!', 'Now fly close past the pigeons, and they will flutter out of the window.'); } }); latch.arm();
    const bell = trigger({ at: V(LOFT.bell.ring), r: 52, by: 'both', label: 'bell', onSet() { tower.ring(); bellWait = 5; } });
    return {
        step(dt, s) {
            latch.step(dt); bell.step(dt); if (tower.opening && !bell.armed && (bellWait -= s) <= 0) bell.arm();
            if (!state._playerDown) for (const f of left()) if (!f.flying && f.birds.some(b => b.at.distanceToSquared(plane.position) < SHY ** 2)) { const shut = f.at === 1 && !tower.opening; if (tower.scare(f)) { _playCollectGreen(); if (shut && !said) { said = true; banner('The shutters are closed', 'The pigeons cannot get out. Open the shutters first: fly through the ring at the latch.'); } } }
        },
        done: () => !left().length, count: () => `${gone()}/3`, note: () => (!tower.opening ? 'Open the shutters, so that the pigeons can get out: fly through the ring at the latch.' : tr`Fly close to the pigeons to scare them out of the tower (flocks left: ${left().length}). If you hit the bell, all of them fly up at once.`),
        goal: () => (!tower.opening ? latch.at : closest(left().filter(f => !f.flying), f => f.middle)?.middle ?? V([300, 360, -400])), end() { latch.dispose(); bell.dispose(); },
    };
}

const FIRST = [['One gear is in', 'It drives a pendulum: mind your head'], ['Two are in', 'And here are the jackdaws, for whatever glitters'], ['It goes!', 'Twenty minutes to twelve, for a hundred years. Not any more']];
function gears(stage, { run }) {
    const tower = towerOf(run), things = tower.gears.map((mesh, i) => cargo(mesh, V(LOFT.gears[i]))), slots = things.map((c, i) => trigger({ at: V(LOFT.fit[i]), r: 52, label: 'clockwork', onSet() { put(i); } })); let n = 0, t = 0, over = 0, birds = [];
    const held = () => things.findIndex(c => c.held);
    const put = i => { things[i].place(V(LOFT.arbors[i])); tower.fit(i); heal(20); banner(...FIRST[n]); n++; if (n < 3) birds.push(...Array.from({ length: n }, (_, k) => spawnJackdaw(tower, birds.length + k))); else { tower.turn(720); over = 0.01; } };
    return {
        step(dt, s) {
            t += s; if (over) { over += s; return; } const was = held(); for (const [i, c] of things.entries()) { if (was >= 0 && was !== i && !c.placed) continue; if (c.step(t)) { banner('Got a gear', 'Take it into the clockwork: fly through the ring under the dial.'); break; } }
            const now = held(); slots.forEach((o, i) => { if (i === now && !o.armed) o.arm(); else if (i !== now && o.armed) o.rest(); }); if (now >= 0) slots[now].step(dt);
        },
        units: () => birds.filter(u => u.hp > 0), done: () => over > 2.6, count: () => `${n}/3`, note: () => (over ? 'The hands run on to twelve…' : held() >= 0 ? 'You have the gear. Take it into the clockwork: fly through the ring under the dial.' : [
            'Find the three missing gears: one is on the organ, one over the angel and one in the jackdaws\' nest.', 'Fetch the next gear. Keep clear of the swinging pendulum weights, for they destroy your plane.', 'Fetch the last gear. If the jackdaws attack you, shoot at them.'][n]),
        goal() { const k = held(); return k >= 0 ? slots[k].at : closest(things.filter(c => !c.placed), c => c.at)?.at ?? V([0, 400, 200]); },
        end() { for (const o of slots) o.dispose(); clear(birds); },
    };
}

/** Along the glass, close by: the slipstream does the rest. */
function dust(stage, { run }) {
    const tower = towerOf(run), panes = WINDOWS.map((o, i) => ({ ...o, i, k: 0, at: V([o.x - Math.sign(o.x) * 66, 330, o.z]) })), left = () => panes.filter(o => o.k < 1);
    return {
        step(dt, s) {
            if (state._playerDown) return; const p = plane.position;
            for (const o of left()) if (Math.abs(p.x - o.x) < 112 && Math.abs(p.z - o.z) < GLASS.w / 2 + 30 && p.y < o.at.y + 300) {
                o.k = Math.min(1, o.k + s / 1.1); tower.clear(o.i, o.k); for (let n = 0; n < 2; n++) emit(PUFF, o.x - Math.sign(o.x) * 12, p.y - 60 + Math.random() * 150, p.z - 40 + Math.random() * 80, { vx: -Math.sign(o.x) * 40, vy: 14, life: 1.6, s0: 8, s1: 30, color: DUST, a: 0.4 });
                if (o.k >= 1) { sparkle(o.at, GLINT, 30); playNote([60, 64, 67, 72, 76][5 - left().length - 1] ?? 60); heal(5); }
            }
        },
        done: () => !left().length, count: () => `${5 - left().length}/5`, note: () => 'Fly close along the dusty stained-glass windows. The wind of your plane blows the dust off them.', goal: () => closest(left(), o => o.at)?.at ?? null,
    };
}

export default {
    map, build: buildBelfry, stages: { pigeons, gears, dust, boss: bossStage(run => { towerOf(run).go(); }) },
    bosses: { cuckoo: { name: 'HER PUNCTUALITY', title: 'on the hour, and on the half', make: () => spawnCuckoo(current) } },
    step(dt, s, run) { towerOf(run).step(s, dt); },
    downs: (p, r, run) => run.room.tower?.hits(p, r) ?? false,
};
