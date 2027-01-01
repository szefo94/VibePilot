/**
 * The stream after the storm, a Toybox place in files of its own (toybox/rooms.js), for the motor boat: the first place with a current.
 *   frogs      the storm has jammed the stick gate, and its lever wants weight: four frogs ride along on deck and hop into its basket.
 *              The gate goes up, and the pent-up water carries the boat through
 *   ducklings  below the gate the water is back, whirlpools and all: five ducklings take the boat for their mother
 *   (extra)    streamTasks.js: a canoe slalom, a ferry for snails, dragonflies in cobwebs
 *   boss       the Master Beaver (streamBoss.js), whose dam has been drowning the nest: his posts, his kegs, his fortress
 * streamMap.js has the course of the stream and the sums of its water. streamLook.js draws it (streamLand.js the ground, streamGrowth.js what grows,
 * streamWater.js the surface, streamPaint.js the textures) and streamLife.js what stirs there by itself; streamModels.js has what moves in the mission
 * (streamHulls.js: where it is hit), streamPlay.js how it behaves.
 */
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { banner } from '../hud.js';
import { trigger } from '../triggers.js';
import { spawnChief } from './streamBoss.js';
import { buildStreamLife } from './streamLife.js';
import { buildStream } from './streamLook.js';
import { DAM_S, GATE_S, POOL_S, STREAM, STREAM_MAP as map, startAt } from './streamMap.js';
import { fortress } from './streamModels.js';
import { createStream, overboard, spawnApprentices } from './streamPlay.js';
import { bossStage, clear } from './spaceKit.js';
import * as TASKS from './streamTasks.js';

let current = null, life = null;
const streamOf = run => (current = run.room.stream ??= createStream(scene));

function frogs(stage, { run }) {
    const stream = streamOf(run), { frogs: all, gate } = stream, units = spawnApprentices(stream, STREAM.apprentices); let through = 0; all.call(true);
    const lever = trigger({ at: stream.basket, r: 66, label: 'lever', onSet() { all.call(false); all.seat(); banner('Hop, hop, hop, hop!', 'Hold on tight'); } });
    return {
        step(dt, s) {
            const n = all.aboard; overboard(units);
            if (n >= STREAM.need && !lever.armed && !lever.sets) { lever.arm(); banner('Enough frogs for the lever', 'Take the frogs to the basket on the lever, at the gate.'); } else if (n < STREAM.need && lever.armed) lever.rest();
            lever.step(dt); if (lever.sets && all.seated >= STREAM.need) gate.open(); if (gate.up) through += s;
        },
        units: () => units.filter(u => u.hp > 0), done: () => through > 0.8, count: () => `${Math.min(STREAM.need, lever.sets ? STREAM.need : all.aboard)}/${STREAM.need}`, fight: () => false, up: 20,
        goal: () => (lever.sets || all.aboard >= STREAM.need ? lever.at : all.near()?.spots[all.near().k] ?? null),
        note: () => (gate.up ? 'The gate is open. Let the current carry you down the stream.' : lever.sets ? 'The frogs are heavy enough, and the lever goes down. Wait a moment…' : all.aboard >= STREAM.need ? 'You have all the frogs. Take them to the basket on the lever of the gate.' : 'Steer the boat close to a frog: it jumps aboard by itself.'),
        end() { all.call(false); all.seat(); gate.open(); lever.dispose(); clear(units); overboard(units); },
    };
}

const BELOW = [GATE_S + 110, GATE_S + 470, POOL_S - 420, POOL_S - 200].map(s => startAt(s));
function ducklings(stage, { run }) {
    const stream = streamOf(run), { brood } = stream, units = spawnApprentices(stream, STREAM.rafters, true); let was = 0, home = 0; stream.whirl(true); brood.call(true);
    return {
        starts: BELOW,
        step() { overboard(units); if (brood.home !== home) { home = brood.home; if (home < 5) banner(tr`${home} of 5 are home`, 'Listen for the others: they cheep'); } if (brood.following < was && brood.home === home && brood.following + brood.home < 5) banner('One has lost you', 'Whirlpools pull the ducklings away. Steer round them, so that none gets lost.'); was = brood.following; },
        units: () => units.filter(u => u.hp > 0), done: () => brood.home === 5, count: () => `${brood.home}/5`, fight: () => false, up: 20,
        goal: () => brood.near()?.at ?? (brood.following ? stream.nestAt : null), note: () => (brood.near() ? 'Steer close past the ducklings: they will follow your boat.' : 'The ducklings follow you. Lead them to the nest, and not too fast, or they fall behind.'),
        end() { brood.call(false); stream.whirl(false); clear(units); overboard(units); stream.want.rise = 1; banner('The water is rising!', 'His dam: the nest will be flooded'); },
    };
}

const POOL = [startAt(POOL_S - 330), startAt(DAM_S - 330)];
/** The additional tasks, all in the pool. */
const task = make => (stage, { run }) => ({ ...make(streamOf(run)), starts: POOL });
const boss = bossStage(run => { streamOf(run); });
export default {
    map, build: arena => { const out = buildStream(arena); life = buildStreamLife(out.group); return out; },
    stages: { frogs, ducklings, slalom: task(TASKS.slalom), ferry: task(TASKS.ferry), webs: task(TASKS.webs), boss: (stage, tools) => { const fight = boss(stage, tools); return Object.defineProperty(fight, 'starts', { get: () => current.boss.starts }); } },
    bosses: { beaver: { name: 'MASTER BEAVER', title: 'builds without a permit', make: () => spawnChief(current), figure: () => fortress().group } },
    step(dt, s, run) { life.step(s); streamOf(run).step(s, dt); },
};
