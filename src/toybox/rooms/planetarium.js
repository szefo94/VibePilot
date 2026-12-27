/**
 * The planetarium on a school trip, a Toybox place in files of its own (toybox/rooms.js): everything in it was built to go round.
 *   orrery    light the Sun, then wake the planets from the inside out. The last arm is empty: Pluto
 *             lies in the waste-paper basket
 *   meteors   three phases: plaster ones break in two and in two again; iron ones do not, and are pushed into the wall; the comet
 *             can only be hurt near the Sun. A planet that is hit falls down, and the Great Bear will throw it
 *   boss      Professor Nova, the star projector the comet has dripped into: bear, black hole, glare, and his head by itself
 * planetariumLook.js draws the hall, planetariumModels.js has what moves in it, planetariumPlay.js says how that behaves.
 */
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { cargo, trigger } from '../triggers.js';
import { giftShopShuttle } from '../crafts/shuttle.js';
import { buildPlanetarium } from './planetariumLook.js';
import { HALL, PLANETS, PLANETARIUM as map, SUN } from './planetariumMap.js';
import { planet } from './planetariumModels.js';
import { createHall, sky, spawnComet, spawnNova, spawnRock, split } from './planetariumPlay.js';
import { V, bossStage, clear, nearest } from './spaceKit.js';

let current = null;
function hallOf(run) {
    if (!run.room.hall) { const hall = run.room.hall = createHall(scene); run.room.hazards = hall.hazards; }
    return (current = run.room.hall);
}

function orrery(stage, { run }) {
    const hall = hallOf(run), pluto = cargo(planet(6).userData.ball, V([HALL.basket[0], 104, HALL.basket[2]])); let n = -1, over = 0, t = 0;
    const under = (o, out) => out.copy(o.at).setY(o.at.y - o.def.r - 32), sun = trigger({ at: V([0, SUN.y - SUN.r - 34, 0]), r: 42, label: 'Sun', onSet() { hall.shine(); n = 0; banner('Let there be light', 'Now wake the planets from the inside out. Fly through the ring under each: it winds the planet up.'); next(); } });
    const ring = trigger({ at: V([0, 0, 0]), r: 46, label: 'planet', onSet() {
        if (n === 6) { hall.home(); hall.light(6); pluto.dispose(); over = 0.01; banner('Pluto is back', 'A planet or not: he belongs here'); return; }
        hall.light(n); n++; if (n < 6) next(); else banner('One arm is empty', 'Somebody has thrown Pluto away. Fetch him from the waste-paper basket by the wall.');
    } });
    const next = () => { under(hall.planets[n], ring.at); ring.arm(); }; sun.arm();
    return {
        step(dt, s) {
            t += s; if (over) { over += s; return; } sun.step(dt); if (n < 0) return;
            under(hall.planets[n], ring.at); if (n === 6) { const o = hall.planets[6]; ring.at.set(Math.sin(o.a) * o.def.orbit, V([0, o.def.y - 10, 0]).y, Math.cos(o.a) * o.def.orbit); if (pluto.step(t)) { banner('Got Pluto', 'Hang him on the empty arm, the outermost of all.'); ring.arm(); } if (!pluto.held && ring.armed) ring.rest(); else if (pluto.held && !ring.armed) ring.arm(); }
            ring.step(dt);
        },
        done: () => over > 1.4, count: () => `${Math.max(0, n) + (over ? 1 : 0)}/7`, goal: () => (n < 0 ? sun.at : n === 6 && !pluto.held && !over ? pluto.at : ring.at),
        note: () => (n < 0 ? 'Light the Sun: fly through the ring that hangs under it.' : over ? 'Everything turns' : n < 6 ? tr`Now wake ${tr(PLANETS[n].id)}: fly through the ring that hangs under the planet.` : pluto.held ? 'You carry Pluto. Hang him on the empty arm, the outermost of all: fly up to its end.' : 'One planet is missing. Pluto lies in the waste-paper basket by the wall: fly there and pick him up.'),
        end() { sun.dispose(); ring.dispose(); if (!over) pluto.dispose(); },
    };
}

const WAVES = [
    { title: 'Meteors!', sub: 'These are of plaster: each breaks in two, and each half in two again. Shoot them all before they hit the planets.' },
    { title: 'Iron ones', sub: 'These are of iron, and no shot breaks them. But every hit pushes them: shoot them outwards, into the wall.' },
    { title: 'A comet', sub: 'The comet is ice all round, and shots do nothing. The Sun melts the ice, so fire when she flies close to it.' },
];
function meteors(stage, { run }) {
    const hall = hallOf(run); let n = -1, pause = 0.6, units = []; const alive = () => units.filter(u => u.hp > 0);
    const send = () => { n++; banner(WAVES[n].title, WAVES[n].sub); units = n === 0 ? [0.5, 3.6].map(a => spawnRock(hall, 2, sky(a))) : n === 1 ? [1.2, 3.3, 5.4].map(a => spawnRock(hall, 1, sky(a), true)) : [spawnComet(hall)]; };
    return {
        step(dt, s) {
            for (const u of [...units]) if (u.hp <= 0 && !u.over) { u.over = true; u.end?.(); if (n === 0) units.push(...split(hall, u)); }
            if (!alive().length && n < 2 && (pause -= s) <= 0) { pause = 1.8; send(); }
        },
        units: () => alive().filter(u => u.bare !== false), fight: () => true, done: () => n === 2 && !alive().length, count: () => tr`planets: ${hall.up().length}/7`,
        goal: () => nearest(alive()) ?? hall.planets[2].at,
        note: () => (n === 1 ? tr`PUSH the iron meteors into the wall: fly to the middle of the hall and shoot them outwards. Left: ${alive().length}.` : n === 2 ? (alive()[0]?.bare ? 'Her ice has melted: FIRE!' : 'The comet is covered in ice. Wait until she flies close to the Sun and it melts.') : tr`Shoot down the meteors, they are flying at the planets. Left: ${alive().length}.`),
        end() { for (const u of units) u.over = true; clear(units); },
    };
}

export default {
    map, craft: giftShopShuttle, build: buildPlanetarium, stages: { orrery, meteors, boss: bossStage(run => { hallOf(run); }) },
    bosses: { nova: { name: 'PROFESSOR NOVA', title: 'knows every star by name', make: () => spawnNova(current) } },
    step(dt, s, run) { const hall = hallOf(run); hall.step(s); if (!state._playerDown) hall.drag(plane.position, s); },
    downs: (p, r, run) => run.room.hall?.hits(p, r) ?? false,
};
