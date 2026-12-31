/**
 * The desert in a sandstorm, a Toybox place in files of its own (toybox/rooms.js): four toy tanks follow a winding road on which nobody sees
 * farther than a few lengths, one task after the other, with a drive
 * of a quarter of a minute between the dunes from each fight to the next:
 *   march   from lamp post to lamp post, so that nobody loses the way, and through three ambushes
 *   well    hold the well against four waves; a flare goes up over the side they come from. It can be lost
 *   raid    four stacks of fuel among sleeping guards, between two searchlights. A shot wakes them, and calls the friends
 *   boss    the Fennec (desertFennec.js), who hears instead of seeing, and the fan the storm comes out of
 * desertMap.js has the measures, desertLook.js draws the place, desertPlay.js has the storm and the tanks of both sides, desertTalk.js what
 * the friends say over the radio.
 */
import { _playCollectGreen, _playKillConfirm, playSiren } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { sparkle } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { tank } from '../../player/vehicles/tank.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { spawnFennec } from './desertFennec.js';
import { buildDesert } from './desertLook.js';
import { AMBUSHES, DUMPS, GATES, LAMPS, MARCH, ROAD, STOPS, TOWERS, WAITING, WELL, DESERT_MAP as map } from './desertMap.js';
import { beam, dump, searchlight } from './desertModels.js';
import { PLATOON, SIGHT, createDesert, far, sandAt, spawnAlly, spawnFoe } from './desertPlay.js';
import { talk } from './desertTalk.js';
import { clearDrops } from './rugPlay.js';
import { bossStage, clear, rnd } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3(), GOLD = [1, 0.85, 0.4], WARM = 0xffd07a;
const at = ([x, z], up = 0) => new THREE.Vector3(x, sandAt(x, z) + up, z), closest = list => list.reduce((a, b) => (a && far(a.group.position, plane.position) <= far(b.group.position, plane.position) ? a : b), null);
let look = null, current = null;
const desertOf = run => {
    if (run.room.desert) return run.room.desert;
    const desert = run.room.desert = current = createDesert(scene, look); PLATOON.forEach((_, i) => spawnAlly(desert, i)); desert.said = (i, key) => talk(key, i);
    desert.posts = LAMPS.map(({ s, at: [x, z] }) => { const group = new THREE.Group(); group.position.copy(at([x, z], 84)); scene.add(group); const l = desert.lamp(group, 0xff9a4a, 60, [0, 0, 0], 700); l.level = 0.2; return { s, x, z, lamp: l, lit: false }; });
    desert.blink = 0;
    return desert;
};
/** Everybody has his spring wound up for what comes next. */
const rest = desert => { for (const a of desert.allies) a.wind(true); desert.post = () => null; desert.target = null; desert.marks = []; desert.quiet = false; clearDrops(); };
/** The next lamp post blinks until somebody drives up to it (or past it) → the one lit in this step, or null. `held`: not now. */
function lampLit(desert, s, held = false) {
    const next = desert.posts.find(o => !o.lit), t = tank.drive; desert.blink += s; for (const o of desert.posts) o.lamp.level = o.lit ? 1 : o === next && !held ? 0.45 + 0.35 * Math.sin(desert.blink * 5) : 0.2;
    if (!next || held || state._playerDown || (Math.hypot(t.x - next.x, t.z - next.z) > 78 && ROAD.where(t.x, t.z).s < next.s + 30)) return null;
    next.lit = true; next.lamp.mesh.material.color.setHex(WARM); next.lamp.mesh.scale.setScalar(130); sparkle(_v.set(next.x, F + 90, next.z), GOLD, 18); _playCollectGreen(); return next;
}
/**
 * The drive to the next task: from lamp post to lamp post, until the player is where the road opens into the hollow at `stop` (STOPS).
 * → { step(s), here(), goal() }; `onHere` is called once, when he gets there. A stage begins on the road, and its clock with it.
 */
function drive(desert, stop, onHere) {
    let here = false; const ahead = () => desert.posts.find(o => !o.lit && o.s < stop);
    return {
        here: () => here, goal() { const o = ahead(); return o ? _v.set(o.x, F + 84, o.z) : _v.copy(at(ROAD.at(stop), 40)); },
        step(s) { if (here) return true; lampLit(desert, s); if (state._playerDown || ROAD.where(tank.drive.x, tank.drive.z).s < stop - STOPS.near) return false; for (const o of desert.posts) if (o.s < stop) { o.lit = true; o.lamp.level = 1; } here = true; onHere?.(); return true; },
    };
}
const FOLLOW = 'Follow the road between the dunes, from one lamp post to the next.';
/** The nearest enemy who can be made out, else `other`. */
const towards = (desert, other, r = SIGHT) => { const u = closest(desert.living().filter(o => !o.asleep)); return u && far(u.group.position, plane.position) < r ? _v.copy(u.group.position).setY(u.group.position.y + 20) : other; };

function march(stage, { run }) {
    const desert = desertOf(run), posts = desert.posts.slice(0, MARCH), dark = () => posts.filter(o => !o.lit); let t = 0, said = false;
    const ambush = (s, list) => { list.forEach(([kind, d, on]) => spawnFoe(desert, kind, ROAD.at(s + on, d), { wait: 35 })); banner('Ambush!', 'Watch for the red lamps in the dust. A muzzle glows before it fires.'); playSiren(); talk('ambush', 1); };
    return {
        step(dt, s) {
            t += s; if (t > 2 && !said) { said = true; talk('march', 0); }
            const lit = dark().length ? lampLit(desert, s, desert.living().length > 0) : null; if (!lit) return; heal(8); // (nobody drives on with an enemy at his back)
            const n = AMBUSHES.findIndex(a => Math.abs(a - lit.s) < 1); if (n >= 0) ambush(lit.s, WAITING[n]);
        },
        units: () => desert.living(), fight: () => desert.near(plane.position, SIGHT).length > 0, up: 15, done: () => !dark().length && !desert.living().length, count: () => `${posts.length - dark().length}/${posts.length}`,
        goal: () => { const o = desert.living().length ? null : dark()[0]; return towards(desert, o ? _v.set(o.x, F + 84, o.z) : closest(desert.living())?.group.position ?? null); },
        note: () => (desert.living().length ? 'Enemy tanks! Shoot at the red lamps in the dust with [fire]. Your three tanks shoot as well.' : 'Drive up to the blinking lamp post. It lights up and shows your column the way.'),
        end() { clear(desert.foes); rest(desert); },
    };
}

/** Who comes: [from which of the GATES, how many seconds after the wave before at the latest, who, and who from the opposite side at the same time]. */
export const WAVES = Object.freeze([[0, 3, ['scout', 'scout']], [1, 16, ['fox', 'scout']], [2, 16, ['fox', 'plate']], [0, 18, ['howitzer', 'scout', 'scout']], [1, 20, ['fox', 'fox'], ['scout', 'fox']]].map(Object.freeze));
const SAYS = { both: ['They come from both sides!', 'The last wave: one flare in the west, one in the east. Take one side, your friends take the other.'], north: ['They come from the north!', 'The flare is over the road ahead. Put yourself between them and the well.'], west: ['They come from the west!', 'The flare is on the left as you look north. Put yourself between them and the well.'], east: ['They come from the east!', 'The flare is on the right as you look north. Put yourself between them and the well.'] };
function well(stage, { run, lose }) {
    const desert = desertOf(run), FULL = 180, POSTS = [[-105, 95], [120, 60], [10, -125]]; let hp = FULL, wave = -1, wait = WAVES[0][1], due = null; const road = drive(desert, STOPS.well, () => { talk('well', 2); desert.post = i => [WELL.x + POSTS[i][0], WELL.z + POSTS[i][1]]; });
    const from = (gate, kinds) => { const [x, z] = GATES[gate].at; kinds.forEach((kind, i) => { const q = (i - (kinds.length - 1) / 2) * 76; spawnFoe(desert, kind, gate ? [x, z + q] : [x + q, z], { wait: 55 }); }); };
    const target = desert.target = { at: at([WELL.x, WELL.z]), r: WELL.r + 14, hit(n) { hp = Math.max(0, hp - n); } };
    const reset = () => { clear(desert.foes); clearDrops(); for (const a of desert.allies) a.wind(true); hp = FULL; wave = -1; wait = WAVES[0][1]; due = null; };
    const atWell = stage.starts?.filter(([x, , z]) => Math.hypot(x - WELL.x, z - WELL.z) < 300);
    return {
        get starts() { return road.here() ? atWell : undefined; }, // (once he has been there, a lost well or a lost tank begins again beside it, not back on the road)
        step(dt, s) {
            if (!road.step(s)) return;
            if (hp <= 0) { lose('The well is lost!', 'Without water no column gets through the desert', reset); return; }
            if (due !== null && (due -= s) <= 0) { due = null; const [gate, , kinds, more] = WAVES[wave]; from(gate, kinds); if (more) from(3 - gate, more); return; }
            if (due !== null || wave >= WAVES.length - 1) return; wait -= s; if (wait > 0 && (wave < 0 || desert.living().length)) return;
            wave++; const [gate, , , more] = WAVES[wave]; desert.flare(...GATES[gate].at); if (more) desert.flare(...GATES[3 - gate].at); banner(...SAYS[more ? 'both' : GATES[gate].name]); due = 1.4; wait = WAVES[wave + 1]?.[1] ?? 0;
        },
        units: () => desert.living(), fight: () => desert.living().length > 0, up: 15, done: () => wave === WAVES.length - 1 && due === null && !desert.living().length, here: road.here, count: () => !road.here() ? '' : tr`Well ${Math.ceil(hp / FULL * 100)}% · wave ${Math.max(1, wave + 1)}/${WAVES.length}`,
        goal: () => !road.here() ? road.goal() : closest(desert.living())?.group.position ?? (due === null ? target.at : _v.set(GATES[WAVES[wave][0]].at[0], F + 40, GATES[WAVES[wave][0]].at[1])), water: () => hp, spoil: n => target.hit(n), wave: () => wave,
        note: () => (!road.here() ? FOLLOW : hp < FULL * 0.4 ? 'The well will not take much more! Shoot the tanks that stand nearest to it with [fire].' : desert.allies.some(a => a.down) ? 'One of your tanks has run down. Drive up close to it and stay there, and you wind it up again.' : 'Stay near the well and shoot the enemy tanks with [fire] before they shoot at it.'),
        end() { clear(desert.foes); rest(desert); banner('The well is saved', 'Drink up, and on to the north'); },
    };
}

const SPOT = 58; // the radius of a searchlight on the sand
function raid(stage, { run }) {
    const desert = desertOf(run); let t = 0, gone = 0, relief = false, cheered = false; desert.woken = false;
    const road = drive(desert, STOPS.raid, () => { desert.quiet = true; desert.post = i => ROAD.at(STOPS.raid - 330 - (i === 1 ? 50 : 0), [-80, 0, 80][i]); talk('raid', 0); }), on = drive(desert, STOPS.den);
    const GUARDS = [['fox', DUMPS[0], [70, 30]], ['scout', DUMPS[1], [-80, -10]], ['howitzer', DUMPS[3], [-90, 40]], ['fox', DUMPS[2], [80, -20]], ['scout', DUMPS[3], [-20, -90]]];
    for (const [kind, [x, z], [dx, dz]] of GUARDS) spawnFoe(desert, kind, [x + dx, z + dz], { asleep: true, heading: rnd(-2.4, 2.4) });
    const stacks = DUMPS.map(spot => { const group = new THREE.Group(); group.add(dump()); group.position.copy(at(spot)); group.rotation.y = spot[0]; const u = makeUnit({ group, name: 'Fuel dump', hp: 80, color: '#ffb02a', labelY: 70, radius: 34, think() {} }); u.userData.girth = 30; u.aimUp = 18; u.kind = 'dump'; u.lamp = desert.lamp(group, 0xff6a2a, 44, [0, 60, 0], 460); return u; });
    const lights = TOWERS.map(([x, z], i) => { const cone = beam(), head = searchlight(), top = new THREE.Vector3(x, F + 104, z), pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffdc90, transparent: true, opacity: 0.2, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); head.position.copy(top); cone.position.copy(top); pool.scale.setScalar(SPOT); scene.add(cone, head, pool); return { cone, head, pool, top, i, lamp: desert.lamp(head, 0xffe6a8, 70, [0, -10, 0], 700) }; });
    const left = () => stacks.filter(u => u.hp > 0), over = () => !left().length && !desert.living().length, DOWN = new THREE.Vector3(0, -1, 0);
    const wake = (title, sub) => { if (!desert.alarm()) return; banner(title, sub); playSiren(); desert.quiet = false; desert.marks = stacks; desert.post = () => null; talk('awake', 1); };
    return {
        step(dt, s) {
            t += s; road.step(s); if (over()) on.step(s);
            for (const o of lights) {
                const a = t * (o.i ? -0.34 : 0.4) + o.i * 2, r = 175 + 60 * Math.sin(t * 0.23 + o.i), q = o.pool.position; if (desert.woken) { q.x += (plane.position.x - q.x) * 0.02 * dt; q.z += (plane.position.z - q.z) * 0.02 * dt; } else q.set(o.top.x + Math.sin(a) * r, 0, o.top.z + Math.cos(a) * r); q.y = sandAt(q.x, q.z) + 3;
                const d = _v.subVectors(q, o.top), l = d.length(); o.cone.scale.set(SPOT, l, SPOT); o.cone.quaternion.setFromUnitVectors(DOWN, d.normalize()); o.head.quaternion.copy(o.cone.quaternion);
                if (!desert.woken && !state._playerDown && far(q, plane.position) < SPOT) wake('They have seen you!', 'The guards wake up, and your friends come to help. Shoot the stacks of barrels.');
            }
            const loud = desert.noises.at(-1); if (loud && desert.storm.t - loud.t < 0.2 && desert.living().some(u => u.asleep && Math.hypot(u.group.position.x - loud.x, u.group.position.z - loud.z) < SIGHT)) wake('The guards are awake!', 'Your friends come to help. Shoot the stacks of barrels.');
            for (const u of stacks) if (u.hp <= 0 && !u.burnt) { u.burnt = true; gone++; desert.unlamp(u.lamp); const p = u.group.position.clone(); wake('The guards are awake!', 'Your friends come to help. Shoot the stacks of barrels.'); desert.boom(p.clone().setY(p.y + 20), 120, 90); desert.burning(p); _playKillConfirm(); heal(8); if (gone === 3 && !relief) { relief = true; for (const [kind, d] of [['fox', -70], ['scout', 0], ['fox', 80]]) spawnFoe(desert, kind, ROAD.at(STOPS.raid + 330, d), { wait: 60 }); banner(tr`Fuel dump ${gone}/${DUMPS.length} is burning`, 'More enemy tanks come from the north to save the last one'); } else if (left().length) banner(tr`Fuel dump ${gone}/${DUMPS.length} is burning`, 'The fire lights up the dust around it'); }
            if (!cheered && over()) { cheered = true; desert.post = () => null; banner('The fuel dump is burning', 'Without fuel nobody will follow you'); }
            if (desert.woken) for (const o of stacks) if (o.hp > 0 && far(o.group.position, plane.position) > 900) o.hp = 80;
        },
        here: road.here, units: () => (!road.here() ? [] : left().length ? left() : desert.living()), fight: () => !left().length && desert.living().length > 0, up: 18, done: () => over() && on.here(), count: () => (road.here() && !over() ? `${gone}/${DUMPS.length}` : ''), lights: () => lights.map(o => o.pool.position), sleeping: () => !desert.woken,
        goal: () => { if (!road.here()) return road.goal(); if (over()) return on.goal(); const u = closest(left()); if (!u) return closest(desert.living())?.group.position ?? null; return u ? _v.copy(u.group.position).setY(u.group.position.y + 40) : null; },
        note: () => (!road.here() || over() ? FOLLOW : !left().length ? 'All the fuel is burning. Shoot the last enemy tanks with [fire] before they get away.' : !desert.woken ? 'The guards are asleep. Keep out of the round lights, and shoot the first stack of barrels with [fire] from as close as you dare.' : 'Shoot the red stacks of barrels with [fire] or [missile]. The explosion hits tanks that stand near it, yours too.'),
        end() { for (const o of lights) { desert.unlamp(o.lamp); scene.remove(o.cone, o.head, o.pool); } clear(desert.foes); rest(desert); },
    };
}

export default {
    map, build: arena => { const built = buildDesert(arena); look = built.group.userData; return built; },
    step(dt, s, run) { desertOf(run).step(s, dt); },
    stages: { march, well, raid, boss: bossStage(run => { const desert = desertOf(run); rest(desert); talk('boss', 2); }) },
    bosses: { fennec: { name: 'THE FENNEC', title: 'the tank that hears everything', make: () => spawnFennec(current) } },
};
