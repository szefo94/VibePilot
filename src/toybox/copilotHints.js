/**
 * What the co-pilot (player/copilot) has to know about a place beyond the stage's own goal: where to go instead, what to look at,
 * which key is the one just now. Only the co-pilot reads this; a room needs a file in hints/ only where goal(), fight() and
 * aimed() do not say enough.
 *
 *   await loadHints(id)   once, before the first stage
 *   special(c)            c: { b, stage, run, map, kind }, b the brief so far → null, or any of
 *       to, near      go there, and that close is there · straight: without looking for a way round
 *       face, unit    look there (and shoot, where the key says so), and whose part it is
 *       act, ready    the key just now (an action of controls/schema.js), and whether it would do anything yet
 *       tap           the key is a tool, not a shot: nothing has to be aimed at
 *       linger        there is something to stay for
 *       side          how a blade that can be set is to be set, −1 left … 1 right (player/vehicles/plough.js)
 *       arm           { x, z }: where the bucket of an arm belongs (player/vehicles/excavator.js), or the water (firetruck.js); with y the height of a magnet (crane.js) or a ball (wrecker.js) too, or the ring of the catapult (squad.js)
 *       cube          which cube is to lie in front (bintruck.js); its launcher takes `arm`, too
 *       speed, slow   on rails: how fast to run · time slows down until the key is pressed (player/copilot/time.js)
 *   standing(map, run)    what stands in the way without being one of the solids: swings, the merry-go-round, a room's own hazards
 *
 *   (`helm`: { forward, turn, strafe }, a vehicle the plan cannot steer: copilot/steer.js)
 * A file in hints/ exports by default { [kind of stage]: c => special }; `boss` for the boss.
 */
const NONE = Object.freeze([]), around = new WeakMap();
const FILES = { desert: () => import('./hints/desert.js'), pond: () => import('./hints/pond.js'), pastry: () => import('./hints/pastry.js'), blocks: () => import('./hints/blocks.js'), yard: () => import('./hints/yard.js'), birthday: () => import('./hints/birthday.js'), scrap: () => import('./hints/scrap.js'), camp: () => import('./hints/camp.js'), clinic: () => import('./hints/clinic.js'), hillfort: () => import('./hints/hillfort.js'), fossil: () => import('./hints/fossil.js'), snow: () => import('./hints/snow.js'), railway: () => import('./hints/railway.js'), field: () => import('./hints/field.js'), wheat: () => import('./hints/wheat.js'), roztocze: () => import('./hints/roztocze.js'), barn: () => import('./hints/barn.js'), billiards: () => import('./hints/cue.js'), snooker: () => import('./hints/cue.js'), hockey: () => import('./hints/hockey.js'), rug: () => import('./hints/rug.js'), sandbox: () => import('./hints/sandbox.js'), christmas: () => import('./hints/christmas.js'), fair: () => import('./hints/fair.js'), stream: () => import('./hints/water.js'), aquarium: () => import('./hints/water.js'), deep: () => import('./hints/water.js'), planetarium: () => import('./hints/planetarium.js') };
let hints = {};

export const loadHints = async id => { hints = FILES[id] ? (await FILES[id]()).default : {}; };
export const special = c => hints[c.kind]?.(c) ?? null;

export function standing(map, run) {
    if (!around.has(map)) around.set(map, (map.movers ?? []).map(m => (m.kind === 'round' ? { x: m.x, z: m.z, r: 150, top: 160 } : { x: m.x, z: m.z, r: 130, top: (m.top ?? 200) - 50 })));
    const mine = around.get(map), room = run.room.hazards?.() ?? NONE;
    const carts = run.room.barn?.blocks ?? NONE; // the tractor and its wagon
    return room.length || carts.length ? [...mine, ...room, ...carts.map(c => ({ x: c.x, z: c.z, r: c.r, top: Infinity }))] : mine;
}
