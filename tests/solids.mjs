// Headless tests of the solid-volume engine (src/sim/solids.js), the bedroom's authored data (src/sim/bedroom.js) and the
// path from that data to a server bot that dies on furniture. Plain Node: no browser, no sockets.
//   node tests/solids.mjs   (part of npm run test:sim)
import { Vector3 } from '../three.module.min.js';
import { groundLevel } from '../src/config.js';
import { ARENAS, zoneOf } from '../src/net/arena.js';
import { mulberry32 } from '../src/sim/rng.js';
import { createAuthoredWorld } from '../server/world.mjs';
import { createRoomSim } from '../server/sim/roomSim.mjs';

let failures = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };

const A = ARENAS.bedroom;
const r2 = v => +v.toFixed(2);
const finite = b => [...b.ace.group.position.toArray(), ...b.ace.group.quaternion.toArray()].every(Number.isFinite);

// --- The tracer: authored data → engine → authored world → room sim → a bot that dies on the desk ------------------
// These checks measure the kill, not the steering, so the brain's steering aids are taken out of the sim: the arena's
// soft turn-back line, and (once a later plan gives the brain one) the solids' avoidance. The sim's own kills read the
// world and the arena it closed over, never the adapter.
/** A bedroom room of one hand-placed bot: { sim, world, bot, events }. */
function tracerRoom(seed, spec) {
    const events = [], world = createAuthoredWorld(A, { epochAt: 0 });
    const sim = createRoomSim({ world, rng: mulberry32(seed), onEvent: ev => events.push(ev), arena: A });
    delete sim.adapter.arena;
    if (sim.adapter.volume) sim.adapter.volume.avoid = () => {};
    const bot = sim.addBot({ name: 'Probe', team: 0, tierName: 'medium', farms: false, quiet: true, ...spec });
    return { sim, world, bot, events };
}

/**
 * The desk run: a bot heading +x at y 60 through the open strip west of the desk, into the west face of desk.leftPanel at
 * x −231 (104 u away); its rally point lies 296 u beyond that face, in the under-desk gap, so it holds its course and its
 * height all the way (a rally is dropped within 250 u of its point, and y 60 is inside the band the brain keeps to by itself).
 */
function deskRun(seed) {
    const { sim, bot, events } = tracerRoom(seed, { p: [-340, 60, 700], q: [0, Math.SQRT1_2, 0, Math.SQRT1_2], rally: true, waypoint: new Vector3(60, 60, 700) });
    let allFinite = true, frame = -1;
    for (let i = 1; i <= 240 && frame < 0; i++) {
        sim.step(1);
        allFinite &&= finite(bot);
        if (events.length) frame = i;
    }
    const p = bot.ace.group.position;
    return { events, frame, allFinite, at: [r2(p.x), r2(p.y), r2(p.z)], alive: bot.alive };
}

{   // tracerBotHitsDesk: exactly one botDown — a crash on the desk's end panel, where the panel is
    const run = deskRun(1), ev = run.events[0];
    const downs = run.events.filter(e => e.type === 'botDown');
    check('tracerBotHitsDesk', run.events.length === 1 && downs.length === 1 && ev.crash === true && ev.solid === 'desk.leftPanel' && ev.by === null && !('col' in ev)
        && run.at[0] > -240 && run.at[0] < -231 && Math.abs(run.at[1] - 60) <= 2 && run.allFinite && !run.alive,
    { frame: run.frame, at: run.at, event: ev ?? null, events: run.events.length, allFinite: run.allFinite });
}

{   // tracerBotHitsWall: the room shell kills by itself, and before the arena's wall could — 3.5 u from the east wall's
    // inner face the bot is down after one step, where zoneOf still says safe. No flight is involved
    const { sim, bot, events } = tracerRoom(1, { p: [409, 60, 0], q: [0, 0, 0, 1], rally: false });
    sim.step(1);
    const ev = events[0], p = bot.ace.group.position, zone = zoneOf(A, p.x, p.z);
    check('tracerBotHitsWall', events.length === 1 && ev.type === 'botDown' && ev.crash === true && ev.solid === 'room' && !bot.alive && zone === 'safe' && finite(bot),
        { event: ev ?? null, at: [r2(p.x), r2(p.y), r2(p.z)], zone });
}

{   // tracerDeterministic: the same seed, the same frame
    const a = deskRun(1), b = deskRun(1);
    check('tracerDeterministic', a.frame > 0 && a.frame === b.frame && a.at.join() === b.at.join(), { frames: [a.frame, b.frame], at: [a.at, b.at] });
}

{   // engineDeskPoint: the engine on the desk's bare left end, and the two readings of the ground — a surface under a
    // height (floorAt) and the brain's floor (heightAt with no height: the room's floor, whatever stands there)
    const world = createAuthoredWorld(A, { epochAt: 0 }), S = world.solids, out = { id: null };
    const inSlab = S.hit(-170, 240, 700, 1, 0, out), slabId = out.id, above = S.hit(-170, 400, 700, 1, 0);
    const deskTop = S.floorAt(-170, 700, 775), bedTop = S.floorAt(0, -650, 775), ground = world.heightAt(0, 0), underDesk = world.heightAt(-170, 700, 200);
    check('engineDeskPoint', inSlab === 2 && slabId === 'desk.top' && above === 0 && deskTop === 247 && bedTop === 115 && ground === groundLevel
        && world.heightAt(-170, 700) === groundLevel && underDesk === groundLevel && world.heightAt(-170, 700, 775) === 247,
    { inSlab, slabId, above, deskTop, bedTop, ground, underDesk });
}

process.exit(failures ? 1 : 0);
