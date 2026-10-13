/**
 * Entering an authored room (the bedroom) on a page whose base world is the seeded islands.
 *
 * The islands are built once at load and have no teardown, so they are parked, not destroyed: their scene roots are
 * detached (nothing of them is drawn or traversed) and their units leave the registries (nothing of them is aimed at,
 * collided with or counted). The room is then drawn as a greybox (./greybox.js) and put in force through the seam every
 * consumer asks (../solidWorld.js).
 *
 *   captureBaseline()   remember what the scene holds before the world is populated: lights, sky, sea, the plane, pools.
 *                       Called by the importing module when it is evaluated — before main.js runs createAllUnits
 *   snapshotWorld()     everything added to the scene since: the islands' roots. To be called from the LAST worldReady
 *                       hook (hooks run in the order they were added), so nothing built on that hook is missed
 *   enterRoom(arena, { now })   park the islands, build the collision engine the server builds (createSolids over the
 *                       same row), draw the greybox and put the room in force. `now()` gives epoch milliseconds, the
 *                       fan's clock (D-07): every frame the drawn blades are turned to fanAngle(now(), arena.fan), the
 *                       angle the engine's own blade test stands at for the same moment. The room is held (roomHold)
 *                       until the caller has placed the plane in it: until then the plane stands at the islands'
 *                       coordinates. Nothing happens if a room is active
 *   roomActive()        is a room in force?
 *   _roomDebug()        for tests: { active, parked: how many of each registry are parked, drawGroupChildren: the
 *                       greybox group's children, deltaLength: the snapshot's roots, deltaInScene: how many of them are
 *                       scene children right now — 0 while a room is active, bladesAngle: the drawn blades' angle
 *                       (radians; null before a room with a fan was drawn) }
 *
 * What is parked: the snapshot's scene roots; ground units, fighters, obstacles, markers, collectibles, base markers,
 * base flags, tubes and searchlights wholesale; of the air units all but the proxies (another module's planes drawn as
 * air units stay); the bases and fences by id. The player's own shots in flight are removed: one must not home at a
 * parked unit. The parked items are kept in this module (`held`) for the way back.
 * The page keeps one greybox: it has one authored arena.
 * Nothing three.js is built when this module loads (a uuid drawn then would shift a seeded map): the greybox is built on
 * the first enterRoom, which by construction comes after worldReady.
 */
import { scene } from '../../core/scene.js';
import { disposeGroup } from '../../core/utils.js';
import { _fenceRegistry, _flagMeshes, airUnits, baseMarkers, basesById, bombs, bullets, collectibles, enemies, groundUnits, markers, missiles, napalmBombs, napalmPatches, obstacles } from '../../entities/registry.js';
import { tubes } from '../../entities/tubes.js';
import { _searchlights } from '../../entities/fences.js';
import { onHook } from '../../game/hooks.js';
import { createSolids, fanAngle } from '../../sim/solids.js';
import { setRoomHold, setSolidWorld } from '../solidWorld.js';
import { buildGreybox } from './greybox.js';

let baseline = null; // Set of the scene's children before the world was populated
let delta = [];      // the islands' scene roots: what the world added by worldReady
let held = null;     // the parked registry items, by registry
let room = null;     // the room in force: what solidWorld() answers
let drawn = null;    // the greybox, once built: { group, blades }
let turning = false; // is the frame hook that turns the blades registered?

export function captureBaseline() { baseline = new Set(scene.children); }

export function snapshotWorld() { delta = baseline ? scene.children.filter(c => !baseline.has(c)) : []; }

/** Take every own key out of a by-id table: → the entries, as an object. */
function takeKeys(table) {
    const out = {};
    for (const key of Object.keys(table)) { out[key] = table[key]; delete table[key]; }
    return out;
}
/** Take the items that pass `test` out of a list, the rest keeping their order: → the items taken, in theirs. */
function takeWhere(list, test) {
    const out = [];
    for (let i = list.length - 1; i >= 0; i--) if (test(list[i])) out.unshift(list.splice(i, 1)[0]);
    return out;
}

/** Remove the player's shots in flight, as combat/projectiles.js removes each kind when it is spent. */
function clearShots() {
    for (const b of bullets.splice(0)) {
        if (b.tracer) { scene.remove(b.tracer); b.tracer.geometry.dispose(); b.tracer = null; }
        scene.remove(b);
    }
    for (const b of bombs.splice(0)) scene.remove(b);
    for (const m of missiles.splice(0)) { scene.remove(m); disposeGroup(m); }
    for (const b of napalmBombs.splice(0)) { scene.remove(b); b.material.dispose(); }
    for (const p of napalmPatches.splice(0)) { scene.remove(p.mesh); p.mesh.material.dispose(); }
}

function park() {
    for (const c of delta) scene.remove(c);
    held = {
        groundUnits: groundUnits.splice(0), enemies: enemies.splice(0), obstacles: obstacles.splice(0), markers: markers.splice(0),
        collectibles: collectibles.splice(0), baseMarkers: baseMarkers.splice(0), _flagMeshes: _flagMeshes.splice(0),
        tubes: tubes.splice(0), _searchlights: _searchlights.splice(0),
        airUnits: takeWhere(airUnits, au => !au.proxy),
        basesById: takeKeys(basesById), _fenceRegistry: takeKeys(_fenceRegistry),
    };
    clearShots();
}

const count = v => (Array.isArray(v) ? v.length : Object.keys(v).length);

/** Stand the drawn blades where the engine has them at this moment (the 'frame' hook, while a room is active). */
function turnBlades() {
    if (room && drawn?.blades) drawn.blades.rotation.y = fanAngle(room.now(), room.arena.fan);
}

export function enterRoom(arena, { now = Date.now } = {}) {
    if (room) return;
    park();
    room = { solids: createSolids(arena), arena, floor: arena.floor, ceiling: arena.ceiling, now };
    drawn ??= buildGreybox(arena);
    scene.add(drawn.group);
    turnBlades(); // the first frame draws them where they are, not at angle 0
    if (!turning) { turning = true; onHook('frame', turnBlades); }
    setSolidWorld(room);
    setRoomHold(true); // until the caller has placed the plane in the room
}

export const roomActive = () => room !== null;

export const _roomDebug = () => ({
    active: roomActive(),
    parked: held ? Object.fromEntries(Object.entries(held).map(([name, items]) => [name, count(items)])) : {},
    drawGroupChildren: drawn?.group.children.length ?? 0,
    deltaLength: delta.length,
    deltaInScene: delta.filter(c => c.parent === scene).length,
    bladesAngle: drawn?.blades?.rotation.y ?? null,
});
