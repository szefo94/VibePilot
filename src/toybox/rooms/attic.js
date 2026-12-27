/**
 * The attic in a storm, a Toybox place in files of its own (toybox/rooms.js), played with light. Each step makes the next one
 * possible:
 *   fuses   by lightning: fetch the spare fuse and put it in the box; the power is back and the cords of the lamps show
 *   lamps   pull three cords; each lamp lights its corner for good and brings the moths that smother it
 *   boss    the umbrella bat puts the lights out and can only be hurt in light: a lamp, the mirror ball, the morning sun
 * atticLook.js draws the room, atticLight.js lights it, atticModels.js has what moves in it, atticPlay.js says how that behaves.
 */
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { STAGES } from '../stages.js';
import { cargo, trigger } from '../triggers.js';
import { buildAttic } from './atticLook.js';
import { ATTIC, ATTIC_MAP as map } from './atticMap.js';
import { fuse } from './atticModels.js';
import { createAttic, spawnBat, spawnMoths } from './atticPlay.js';

const V = ([x, y, z]) => new THREE.Vector3(x, groundLevel + y, z);
let current = null;
const atticOf = run => (current = run.room.attic ??= createAttic(scene));
const nearest = points => points.reduce((a, b) => (a && a.distanceToSquared(plane.position) <= b.distanceToSquared(plane.position) ? a : b), null);

function fuses(stage, { run }) {
    const room = atticOf(run), spare = cargo(fuse(), V(ATTIC.fuse)); let t = 0;
    const box = trigger({ at: V(ATTIC.fuseRing), r: 44, label: 'fuse box', onSet() { spare.place(V([662, 304, -130])); room.fused = true; room.power(); banner('Power!', 'The cords of the lamps are showing'); } });
    return {
        step(dt, s) { t += s; if (spare.step(t)) { banner('Got the fuse', 'Take it to the fuse box on the opposite wall.'); box.arm(); } if (spare.held) box.step(dt); else if (box.armed) box.rest(); if (spare.held && !box.armed) box.arm(); },
        done: () => room.powered, goal: () => (spare.held ? box.at : spare.at), count: () => `${+spare.held}/2`,
        note: () => (spare.held ? 'You have the fuse. Take it to the fuse box on the opposite wall and fly into the box.' : 'Fly to the big trunk and pick up the spare fuse that lies on it.'), end() { box.dispose(); },
    };
}

function lamps(stage, { run }) {
    const room = atticOf(run), swarms = [null, null, null]; room.power();
    const cords = room.lamps.map((lamp, i) => trigger({ at: lamp.cord, r: 38, label: 'lamp', onSet() { lamp.light(); swarms[i] = spawnMoths(lamp, i); banner(tr`Lamp ${swarms.filter(Boolean).length} of 3`, 'Here come the moths'); } }));
    for (const c of cords) c.arm();
    const moths = () => swarms.flatMap(s => s ?? []).filter(u => u.hp > 0), clear = i => swarms[i] && swarms[i].every(u => u.hp <= 0), lit = () => cords.filter((c, i) => clear(i)).length;
    return {
        step(dt) {
            for (const c of cords) c.step(dt);
            // A moth is all dust: flown into, it is gone and the plane is not
            if (!state._playerDown) for (const u of moths()) if (u.group.position.distanceToSquared(plane.position) < 68 ** 2) { u.hp = 0; destroyAirUnit(u, { reward: false }); }
            room.lamps.forEach((l, i) => { l.smother = swarms[i]?.cover() ?? 0; });
        },
        units: moths, fight: () => moths().length > 0, done: () => lit() === 3, count: () => `${lit()}/3`,
        goal: () => nearest(moths().length ? moths().map(u => u.group.position) : cords.filter(c => c.armed).map(c => c.at)) ?? cords[0].at,
        note: () => (moths().length ? tr`Moths are smothering the light of the lamp. Shoot them down before it goes out (${moths().length} left).` : 'Fly through the next pull cord to light the lamp.'), end() { for (const c of cords) c.dispose(); for (const l of room.lamps) l.smother = 0; },
    };
}

function boss(stage, tools) {
    const room = atticOf(tools.run); for (const l of room.lamps) l.smother = 0;
    const fight = STAGES.boss(stage, tools);
    return { ...fight, step(dt, s) { fight.step(dt, s); fight.boss.tick(dt); } };
}

export default {
    map, build: buildAttic, stages: { fuses, lamps, boss },
    bosses: { bat: { name: 'COUNT BROLLY', title: 'opens only at night', make: () => (current.bat = spawnBat(current)) } },
    step(dt, s, run) { const room = atticOf(run); room.step(s); room.torch(); },
};
