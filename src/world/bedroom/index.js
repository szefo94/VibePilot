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
 *                       A place with a look of its own (src/toybox) also gives `build(arena)` → { group, blades } in place of the
 *                       greybox, `sky` (world/sky.js holdSky) and `shadows: true` to keep the sun's shadows
 *   leaveRoom()         the way back: the greybox leaves, the seam answers the islands again, the parked items return to the
 *                       front of their registries in their original order and the scene gets back the roots the park took out
 *   roomActive()        is a room in force?
 *                       enterRoom bakes the floor plan once (./floorPlan.js) and sets it as the minimap's terrain layer
 *                       (ui/terrainMap.js setMinimapLayer); leaveRoom clears it
 *   onPark(fn)          fn() runs at the start of every park, before a scene root is detached or a registry emptied. For a
 *                       module that keeps entries of a parked registry by identity — src/mp/ctf.js: its two masts in
 *                       `obstacles` — to take them out itself, so the holder only ever has what is the islands'. The park
 *                       stays wholesale: a replacement hoop pushed after the world was built is the islands' and leaves the
 *                       room with the rest. Nobody registers on a ?bedroom page (ctf.js is not loaded there)
 *   _roomDebug()        for tests: { active, parked: how many of each registry are parked, drawGroupChildren: the
 *                       greybox group's children, deltaLength: the snapshot's roots, deltaInScene: how many of them are
 *                       scene children right now — 0 while a room is active, bladesAngle: the drawn blades' angle
 *                       (radians; null before a room with a fan was drawn), floorPlan: is the plan baked? }
 *
 * What is parked: the snapshot's scene roots; ground units, fighters, obstacles, markers, collectibles, base markers,
 * base flags, tubes and searchlights wholesale; of the air units all but the proxies (another module's planes drawn as
 * air units stay); the bases and fences by id. The player's own shots in flight are removed: one must not home at a
 * parked unit. The islands' fires are held (effects/fire.js pauseFires): a damaged building's flames and smoke are drawn by
 * two clouds of their own, which no park detaches, and a napalm fire would go on taking HP off a parked unit.
 * The parked items are kept in this module (`held`) for the way back — with the scene roots the park took out
 * (`held.roots`: the snapshot's that were scene children, plus the roots of held entries added after worldReady, `held.late`).
 * The page keeps one greybox: it has one authored arena.
 * Nothing three.js is built when this module loads (a uuid drawn then would shift a seeded map): the greybox is built on
 * the first enterRoom, which by construction comes after worldReady.
 */
import { holdShadows, scene } from '../../core/scene.js';
import { disposeGroup } from '../../core/utils.js';
import { _fenceRegistry, _flagMeshes, airUnits, baseMarkers, basesById, bombs, bullets, collectibles, enemies, groundUnits, markers, missiles, napalmBombs, napalmPatches, obstacles } from '../../entities/registry.js';
import { tubes } from '../../entities/tubes.js';
import { _searchlights } from '../../entities/fences.js';
import { onHook } from '../../game/hooks.js';
import { pauseLightBudget } from '../../effects/lightBudget.js';
import { pauseFires } from '../../effects/fire.js';
import { createSolids, fanAngle } from '../../sim/solids.js';
import { setMinimapLayer } from '../../ui/terrainMap.js';
import { setRoomHold, setSolidWorld } from '../solidWorld.js';
import { holdSky } from '../sky.js';
import { setGroundOverride } from '../terrain.js';
import { setWaterVisible } from '../world.js';
import { buildGreybox } from './greybox.js';
import { bakeFloorPlan } from './floorPlan.js';

// A dark neutral: 0.00025 leaves the far wall readable where the islands' 0.00085 hazes most of it (greybox look: discretion)
const ROOM_SKY = Object.freeze({ fogDensity: 0.00025, horizon: 0x2a2826, background: 0x2a2826 });

let baseline = null; // Set of the scene's children before the world was populated
let delta = [];      // the islands' scene roots: what the world added by worldReady
let held = null;     // the parked registry items, by registry
let room = null;     // the room in force: what solidWorld() answers
let drawn = null;    // the greybox, once built: { group, blades }
let plan = null;     // the floor plan, once baked: the minimap's terrain layer while a room is active
let turning = false; // is the frame hook that turns the blades registered?

const parkers = []; // what to run before a park: the owners of registry entries the islands do not own (onPark)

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

/** The registries the island units live in, by the name `held` keeps them under (the order is the unpark's). */
const LISTS = { groundUnits, enemies, obstacles, markers, collectibles, baseMarkers, _flagMeshes, tubes, _searchlights, airUnits };
/** The entries whose scene object can be added after worldReady: a replacement hoop and its marker, a rebuilt flag, ... */
const DRAWN_LISTS = ['groundUnits', 'obstacles', 'markers', 'collectibles', '_flagMeshes', 'tubes', 'airUnits'];
const sceneObject = e => (e?.isObject3D ? e : e?.group ?? e?.mesh ?? null);

export const onPark = fn => { parkers.push(fn); };

function park() {
    for (const fn of parkers) fn(); // first: what is not the islands' leaves the registries by its owner's hand
    // Only the roots that are scene children now: one the game took out itself (a marker flown, a unit destroyed) is not
    // the park's to hold and must not come back on leave
    const roots = delta.filter(c => c.parent === scene);
    for (const c of roots) scene.remove(c);
    held = {
        groundUnits: groundUnits.splice(0), enemies: enemies.splice(0), obstacles: obstacles.splice(0), markers: markers.splice(0),
        collectibles: collectibles.splice(0), baseMarkers: baseMarkers.splice(0), _flagMeshes: _flagMeshes.splice(0),
        tubes: tubes.splice(0), _searchlights: _searchlights.splice(0),
        airUnits: takeWhere(airUnits, au => !au.proxy),
        basesById: takeKeys(basesById), _fenceRegistry: takeKeys(_fenceRegistry),
    };
    // What the islands added after worldReady is in no snapshot: a hoop and its marker spawned when a marker was flown
    // (entities/collectibles.js spawnSingleHoopWithMarker). The registries have left with the rest; the scene objects of
    // the held entries that are still scene children are detached now and kept for the way back
    held.roots = roots;
    held.late = 0;
    for (const name of DRAWN_LISTS) {
        for (const entry of held[name]) {
            const obj = sceneObject(entry);
            if (obj && obj.parent === scene) { scene.remove(obj); held.roots.push(obj); held.late++; }
        }
    }
    clearShots();
}

const count = v => (Array.isArray(v) ? v.length : Object.keys(v).length);

/** Stand the drawn blades where the engine has them at this moment (the 'frame' hook, while a room is active). */
function turnBlades() {
    if (room && drawn?.blades) drawn.blades.rotation.y = fanAngle(room.now(), room.arena.fan);
}

export function enterRoom(arena, { now = Date.now, build = buildGreybox, sky = ROOM_SKY, shadows = false } = {}) {
    if (room) return;
    park();
    room = { solids: createSolids(arena), arena, floor: arena.floor, ceiling: arena.ceiling, now };
    drawn ??= build(arena);
    scene.add(drawn.group);
    turnBlades(); // the first frame draws them where they are, not at angle 0
    if (!turning) { turning = true; onHook('frame', turnBlades); }
    setSolidWorld(room);
    setGroundOverride(arena.floor); // heightAt answers the room's floor: the safe spawn and the HUD's PULL UP read it
    setRoomHold(true); // until the caller has placed the plane in the room
    pauseLightBudget(true); // no island searchlight lends a real light to the room
    pauseFires(true);       // no island building burns in the room: its flames are not parked with it, and its fire would tick on
    setWaterVisible(false); // the sea plane lies half a unit over the floor
    holdShadows(!shadows);
    holdSky(sky);           // fog, background and no dome
    plan ??= bakeFloorPlan(arena); // the row enterRoom was given, never a descriptor off the wire
    setMinimapLayer(plan);  // the minimap shows the room's floor plan, not the islands' relief
}

/**
 * Leave the room: the islands come back whole. The reverse of enterRoom, in the order that keeps a consumer from seeing a
 * half-built world: the greybox goes, the seam answers "the islands", and the plane is held until it is placed again
 * (the next respawnPlayer clears the hold). The parked items go back to the FRONT of their registries in their original
 * order (net unit ids are array indices), whatever has been pushed meanwhile — in a multiplayer room ctf.js's two masts
 * of the room's own flags in `obstacles` — staying behind them; the by-id tables get their keys back; and the scene gets back exactly the roots
 * the park took out (never `delta` itself).
 */
export function leaveRoom() {
    if (!room) return;
    scene.remove(drawn.group);
    setSolidWorld(null);
    setGroundOverride(null);
    setRoomHold(true);
    holdShadows(false);
    holdSky(null);
    setWaterVisible(true);
    pauseLightBudget(false);
    pauseFires(false);
    setMinimapLayer(null);
    for (const [name, list] of Object.entries(LISTS)) list.unshift(...held[name]);
    Object.assign(basesById, held.basesById);
    Object.assign(_fenceRegistry, held._fenceRegistry);
    if (held.roots.length) scene.add(...held.roots); // (three's add() with no argument logs an error)
    held = null;
    room = null;
}

export const roomActive = () => room !== null;

export const _roomDebug = () => ({
    active: roomActive(),
    parked: held ? Object.fromEntries(Object.entries(held).filter(([name]) => name !== 'roots' && name !== 'late').map(([name, items]) => [name, count(items)])) : {},
    parkedFirst: held?.groundUnits[0] ?? null,
    late: held?.late ?? 0,
    drawGroupChildren: drawn?.group.children.length ?? 0,
    deltaLength: delta.length,
    deltaInScene: delta.filter(c => c.parent === scene).length,
    bladesAngle: drawn?.blades?.rotation.y ?? null,
    floorPlan: !!plan,
});
