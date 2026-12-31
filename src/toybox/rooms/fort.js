/**
 * The living room with the blanket fort, a Toybox place in files of its own (toybox/rooms.js): mission control for a cardboard rocket.
 *   build    three pieces, each to be had in another way: out of the fort, off a balloon, off the cat's head; they are stacked on the rug
 *   launch   the television counts down, and lets the Martians of tonight's film out. While one tugs at the rocket the count runs back.
 *            Three phases: the hatch, the picture lost (turn the aerial), the fuse lit by hand
 *   boss     Titan, out of the box the rocket has knocked down; the rocket itself hangs in the lamp until he stands under it
 * fortLook.js draws the room (its shell in fortShell.js, what lies about in fortClutter.js, the pictures in fortPaint.js, what stirs by itself in
 * fortThings.js), fortModels.js has what moves in the mission, fortPlay.js says how that behaves.
 */
import { playBeamHum, playSiren, _playKeyClick } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { SPARK, emit } from '../../effects/particles.js';
import { banner } from '../hud.js';
import { trigger } from '../triggers.js';
import { cardboardShuttle } from '../crafts/cardboard.js';
import { buildFort } from './fortLook.js';
import { FORT, FUSE, LIVING_ROOM as map, ROCKET } from './fortMap.js';
import { createFort, martianWays, spawnMartians, spawnTitan } from './fortPlay.js';
import { V, asTarget, bossStage, clear, nearest, rnd } from './spaceKit.js';

const _at = new THREE.Vector3();
let current = null, away = null;
/** Where to wait: clear of the pad and with all of it in view. */
const AWAY = () => away ??= V([0, 400, -300]);
const fortOf = run => {
    run.room.hazards ??= () => current.hazards(); // (for the scripted pilot)
    return (current = run.room.fort ??= createFort(scene));
};

const FIND = ['Fly into the fort, under the blanket: the cardboard tube is in there', 'The can hangs on a balloon: shoot the balloon', 'Quietly now: the party hat is on the cat\'s head'];
function build(stage, { run }) {
    const fort = fortOf(run), { items } = fort; let i = 0, t = 0;
    const pad = trigger({ at: V([FORT.pad[0], 110, FORT.pad[2]]), r: 46, label: 'launch pad', onSet() { fort.put(i); if (++i < 3) banner(['', 'The tube stands', 'Two stages'][i], FIND[i]); else banner('The rocket stands!', 'And the cat is awake'); if (i === 1) burst.arm(); } });
    const burst = trigger({ at: fort.balloon, r: 48, by: 'shot', label: 'balloon', onSet() { fort.pop(); } }), target = asTarget(burst);
    const free = () => i !== 1 || fort.popped, item = () => items[i];
    return {
        step(dt, s) {
            t += s; pad.step(dt); if (burst.armed) burst.at.copy(fort.balloon); burst.step(dt);
            if (i > 2 || !free()) return;
            if (item().step(t)) { pad.at.setY(groundLevel + fort.top + 2 * ROCKET.half[i] + 54); pad.arm(); if (i === 2) { fort.wake(); banner('She is awake!', 'Her paw is quick: keep your distance from now on'); } }
            if (!item().held) pad.rest();
        },
        units: () => [target], fight: () => i === 1 && !fort.popped, done: () => fort.placed === 3, count: () => `${Math.min(3, i)}/3`,
        goal: () => (i > 2 ? AWAY() : !free() ? (burst.armed ? burst.at : item().at) : item().held ? pad.at : item().at),
        note: () => (i > 2 ? '' : item().held ? 'Take the part to the launch pad and fly through the ring over it.' : i === 1 && fort.popped ? 'The part has dropped to the floor beside the sofa. Fly over it to pick it up again.' : FIND[i]),
        end() { pad.dispose(); burst.dispose(); },
    };
}

const FROM = 10, HOLD = [6, 3, 0]; // where the count stops for each phase
function launch(stage, { run }) {
    const fort = fortOf(run); fort.settle(); const units = [], alive = () => units.filter(u => u.hp > 0);
    let n = -1, count = FROM, shown = FROM, lit = 0, hold = false, wave = 0;
    const send = k => { units.push(...spawnMartians(fort, martianWays(wave++, k))); };
    const tv = trigger({ at: V(FORT.knob), r: 44, by: 'both', label: 'television', onSet() { n = 0; fort.show('count', FROM); playBeamHum(0.6, 1); send(3); banner('T minus ten…', 'But tonight\'s film is about Martians. While one tugs at the rocket, the count runs back'); } });
    const aerial = trigger({ at: V(FORT.aerial), r: 46, label: 'aerial', onSet() { n = 1; hold = false; fort.show('count', Math.ceil(count)); send(3); banner('The picture is back', 'And so are they: keep them off the rocket'); } });
    const fuse = trigger({ at: V(FUSE.at(-1)), r: 44, by: 'both', label: 'fuse', onSet() { lit = 0.01; banner('Ignition!', 'It burns down to the rocket: get away from the pad'); playSiren(); } });
    const targets = [tv, aerial, fuse].map(asTarget), armed = () => [tv, aerial, fuse].find(o => o.armed); tv.arm();
    return {
        step(dt, s) {
            tv.step(dt); aerial.step(dt); fuse.step(dt);
            fort.pull = alive().filter(u => u.tugs).length;
            if (lit) { lit += s; const at = fort.fuse.getPoint(Math.max(0, 1 - lit / 1.6), _at); for (let i = 0; i < 2; i++) emit(SPARK, at.x, at.y, at.z, { vx: rnd(-60, 60), vy: rnd(10, 80), vz: rnd(-60, 60), g: 120, life: 0.6, s0: 4, s1: 1, color: [1, 0.8, 0.3], glow: 1 }); if (lit > 1.6) fort.launch(); return; }
            if (n < 0 || hold) return;
            count = Math.min(FROM, Math.max(HOLD[n], count + s * (fort.pull ? 0.35 : -0.75)));
            if (Math.ceil(count) !== shown) { shown = Math.ceil(count); fort.show('count', shown); _playKeyClick(); }
            if (count > HOLD[n] || alive().length) return;
            hold = true;
            if (n === 0) { fort.show('snow'); aerial.arm(); banner('Picture lost!', 'Without the count nothing starts: turn the aerial, fly between its rods'); }
            else { fort.show('count', 3); fuse.arm(); send(2); banner('Three… and it hangs', 'The last three seconds are yours: light the fuse, on the toy blocks before the rocket'); }
        },
        units: () => [...targets.filter(o => o.hp), ...alive()], up: 30, fight: () => !armed() || armed().by !== 'fly' || false, done: () => fort.fallen,
        count: () => (n < 0 ? 'T−10' : lit ? 'T−0' : `T−${shown}`), goal: () => (lit ? AWAY() : armed()?.at ?? nearest(alive()) ?? AWAY()),
        note: () => (lit ? 'The rocket is about to start. Fly away from the pad, or its flames will catch you!' : tv.armed ? 'Switch the television on: shoot its knob, or fly into it.' : aerial.armed ? 'The picture is gone, and the count has stopped. Fly between the two rods of the aerial on the television.' : fuse.armed ? 'LIGHT THE FUSE! Its end lies on the toy blocks before the rocket: shoot it.' : fort.pull ? tr`Martians tug at the rocket (${fort.pull}), and the count runs BACK. Shoot them off.` : tr`Shoot the Martians before they get to the rocket. In the air now: ${alive().length}.`),
        end() { fort.pull = 0; for (const o of [tv, aerial, fuse]) o.dispose(); clear(units); },
    };
}

export default {
    map, craft: cardboardShuttle, build: buildFort, stages: { build, launch, boss: bossStage(run => { const fort = fortOf(run); fort.settle(); fort.launch(); }) },
    bosses: { titan: { name: 'TITAN 3000', title: 'batteries not included', make: () => spawnTitan(current) } },
    step(dt, s, run) { fortOf(run).step(s); },
    downs: (p, r, run) => run.room.fort?.blocks(p, r) ?? false,
};
