/**
 * What the player flies when it is not the jet: a toy shuttle on the Toybox's space maps, or anything else a place brings.
 *
 * Only the look, the sound and where things leave the plane from are here (and, for a beast, how it flies). Else flight, health and the collision boxes stay
 * the jet's (player/plane.js), so a craft should keep to its size: about 11 long, 11 wide, from −0.8 to 2.3 high.
 *
 *   flyCraft({                (player/flyCraft.js)
 *     id,                     as in career/garage.js, for the pilot's own paint and trinkets (player/dress.js)
 *     group,                  the model in the plane's own frame (+Z forward, +Y up, +X the pilot's left), pieces and all
 *     materials,              its materials: they blink with the plane when it is hit
 *     step(dt, s, feel),      per simulated step, to move its parts: feel = { pitch, roll, yaw: −1…1, turn 0…1, wings (of a beast: player/mount.js), speed (1 = top
 *                             speed), power 0…1.25, brake 0|1 }
 *     nozzles: { at: [[x, y, z]…], cones: [[radius, colour], [radius, colour]] },   where the flames burn; at[0] smokes when hurt; null: no flames
 *     tips: [x, y, z],        the left wing tip, where the trail starts (the right one mirrors it)
 *     guns: [[x, y, z]…],     muzzles, fired in turn
 *     shot: { style, light, sound, leaves(p, d, speed) },   `leaves`: in place of the muzzle flash; as effects/shots.js STREAK, the colour of the flash, audio.js TOY_GUN's name
 *                             `fly(b, age)`: at every step of a round b in the air, and at 0 as it leaves, to hang a thing on it or draw a trail (effects/shots.js drawnAt)
 *     stores: [{ at, meshes }…],       up to three pairs of missiles in the order they are fired; `at` on the left side
 *     debris: [colour × 6],   what is left of it in a crash
 *     missile(i),             what is fired from stores[i], nose along +Y (default: the jet's missile)
 *     bomb(),                 what is dropped (default: the jet's bomb)
 *     cry: { name, text, short, max, reload },   what the flare key does instead, on a map without flares: its label on the HUD and on a
 *                             phone, its line in the list of keys, the word after the key in the first hint, how often, and frames to
 *                             get its breath back. What comes of it is up to the place: hook playerFired('cry')
 *     engine: { turbine, roar, rate, wind },   its sound beside the jet's (audio/engine.js); each 1 when left out
 *     names: { gun, missile, bomb, flare },    what its weapons are called, English, in capitals: on the HUD, on a phone's buttons and in the list of keys
 *                                              (as player/vehicle.js `names`); what is left out keeps the jet's name, and `cry.name` stands for the flares
 *     does: { gun, missile, bomb },            their lines in the list of keys: what they do, not only what they are called
 *     sounds: { missile(), bomb() },           what letting go of them sounds like (the gun: `shot.sound`)
 *     hits: { gun(p), missile(p), bomb(p) },   what is seen and heard where they land, in place of an explosion. The damage is the same
 *     thrown: { trail(p) },                    its missiles are thrown: no motor and no smoke, but `trail` at every step
 *     flight: { … } })                         a beast that is ridden: it flies by player/mount.js, mountState.js's MOUNT lists the numbers
 *
 * Everything but `group` may be left out. One craft per page: there is no way back to the jet.
 */
export const craft = { now: null };
const listeners = [];
/** fn(craft) once something else than the jet is flown. */
export const onCraft = fn => { listeners.push(fn); };
export const craftChanged = () => { for (const fn of listeners) fn(craft.now); };
