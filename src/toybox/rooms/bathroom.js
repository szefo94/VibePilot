/**
 * The bathroom, a Toybox place in files of its own (toybox/rooms.js): a pirate fleet lies stranded in the dry tub. Each
 * step makes the next one possible:
 *   taps    shoot the two wheels: the water rises, rights the boats and lifts them over the rim
 *   fleet   the boats hide in the foam the water made; the shower's lever rinses it off, for a while
 *   boss    the rubber duck: her guns, then the bath plug, then the valve in her belly on the dry bottom
 * bathroomLook.js draws the room (with bathroomShell.js, bathroomPaint.js and bathroomShine.js), bathroomModels.js what moves in it,
 * bathroomPlay.js says how that behaves.
 */
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { enemyBullets } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { STAGES } from '../stages.js';
import { trigger } from '../triggers.js';
import { buildBathroom, stirBathroom } from './bathroomLook.js';
import { BATH, createBath, spawnDuck, spawnFleet } from './bathroomPlay.js';
import { BATHROOM as map } from './bathroomMap.js';

const F = groundLevel, V = (x, y, z) => new THREE.Vector3(x, F + y, z);
/** A trigger as the pointer and the scripted pilot see a target. */
const asTarget = t => ({ group: { position: t.at }, get hp() { return t.armed ? 1 : 0; }, set hp(v) { if (v <= 0) t.rest(); } });

/** The bath and what lies in it, from the first moment on. */
let current = null;
function bathOf(run) {
    if (!run.room.bath) { run.room.bath = createBath(scene); run.room.fleet = spawnFleet(run.room.bath); }
    return (current = run.room);
}

function taps(stage, { run }) {
    const { bath } = bathOf(run), wheels = BATH.wheels.map((z, i) => trigger({ at: V(BATH.tap[0], BATH.tap[1] + 62, z), r: 34, by: 'shot', label: i ? 'cold' : 'hot', onSet() {
        bath.open(i === 0); banner(i ? 'Cold water' : 'Hot water', bath.taps[0] && bath.taps[1] ? 'The tub is filling: here they come' : i ? 'Now shoot at the red wheel of the tap.' : 'Now shoot at the blue wheel of the tap.');
    } })), targets = wheels.map(asTarget), left = () => wheels.filter(w => w.armed);
    for (const w of wheels) w.arm();
    return {
        step(dt) { for (const w of wheels) w.step(dt); }, units: () => targets, fight: () => true,
        done: () => bath.afloat && !left().length, count: () => `${bath.taps[0] + bath.taps[1]}/2`,
        goal: () => left().sort((a, b) => a.at.distanceToSquared(plane.position) - b.at.distanceToSquared(plane.position))[0]?.at ?? null,
        note: () => (left().length ? 'The ships lie on the dry bottom, and their keels stop shots. Shoot at the wheels of the taps to fill the tub.' : 'The water lifts them…'),
        end() { for (const w of wheels) w.dispose(); },
    };
}

const HIDDEN = 0.4;
function fleet(stage, { run }) {
    const { bath, fleet: boats } = bathOf(run); bath.open(true); bath.open(false);
    const lever = trigger({ at: V(BATH.lever[0], BATH.lever[1] - 60, BATH.lever[2] - 22), r: 38, by: 'shot', label: 'shower', onSet() { bath.rinse(); banner('Shower on', 'The foam is going. Mind the falling water'); } }), pull = asTarget(lever);
    const alive = () => boats.filter(u => u.hp > 0), bare = () => alive().filter(u => u.foam() < HIDDEN);
    return {
        step(dt) {
            boats.tidy();
            if (!lever.armed && !bath.rinsing && alive().some(u => u.foam() > HIDDEN)) lever.arm();
            lever.step(dt);
        },
        units: () => [...bare(), ...(bare().length < 2 || lever.armed && !bare().length ? [pull] : [])], up: 26, fight: () => true,
        done: () => !alive().length, count: () => `${boats.length - alive().length}/${boats.length}`,
        goal() { const near = bare().map(u => u.group.position).sort((a, b) => a.distanceToSquared(plane.position) - b.distanceToSquared(plane.position))[0]; return near ? near.clone().setY(near.y + 26) : lever.armed ? lever.at : null; },
        note: () => (bath.rinsing ? 'The shower has rinsed the foam off. Shoot at the ships now, before they hide again.' : bare().length ? 'Foam protects the ships from bullets. Blow it off with missiles or bombs, or turn the shower on.' : 'All the ships have hidden in the foam. Shoot at the red shower lever to rinse it off.'),
        end() { boats.tidy(); lever.dispose(); },
    };
}

/** The boss's stage is over when she has whistled her last round of the room. */
function boss(stage, tools) {
    bathOf(tools.run).bath.open(true); tools.run.room.bath.open(false);
    const fight = STAGES.boss(stage, tools), duck = fight.boss; let gone = false;
    return { ...fight, step(dt, s) { fight.step(dt, s); duck.tick(dt); if (fight.done() && !gone) gone = !duck.flight(s); }, done: () => gone };
}

export default {
    map, build: buildBathroom, stages: { taps, fleet, boss },
    bosses: { duck: { name: 'ADMIRAL QUACK', title: 'rubber, class dreadnought', make: () => spawnDuck(current.bath) } },
    step(dt, s, run) {
        const { bath } = bathOf(run), p = plane.position;
        bath.step(s); stirBathroom(s);
        for (const b of enemyBullets) if (bath.wet(b.position)) { b.life = 0; }
        if (bath.rinsing && !state._playerDown && p.y < F + 540 && Math.hypot(p.x - BATH.rose[0], p.z - BATH.rose[1]) < 58) p.y -= 30 * s; // the shower beats the plane down
    },
    downs: (p, r, run) => run.room.bath?.wet(p, r - 1) ?? false,
};
