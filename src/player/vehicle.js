/**
 * What the player drives when it is not the plane: a submarine, a boat, a tank, a helicopter (single-player, the Toybox).
 * A vehicle moves by its own rules; for the plane's own flight in another shape see player/craft.js.
 *
 * `plane` (player/plane.js) stays the player's place in the world whatever is driven: the vehicle's model hangs on it, and
 * everything that asks where the player is goes on asking it. The jet's own pieces are only out of sight meanwhile.
 *
 *   vehicle()          the vehicle in force, or null: the plane
 *   board(v)           get into `v`; null: back into the plane. The caller places the player afterwards (game/respawn.js)
 *   onBoard(fn)        fn(v or null) after every change
 *   modelOf(v)         its model: the one that is boarded, made the first time somebody asks
 *   sight(origin, dir) where the guns point from and to: both are written to (the plane: its middle and its nose; a beast, player/mount.js: where its head looks)
 *   arms()             what its shots look and sound like, or the craft's
 *   velocity(out)      how the player moves, world units per 60 fps frame
 *   uses(action)       'fire' (every step while held), 'missile', 'bomb', 'flares', 'napalm' → true when the vehicle has seen to it
 *
 * A vehicle is one object, made by a module of player/vehicles/ (index.js there lists them by id). dt is in 60 fps frames,
 * speeds in world units per frame, a heading in radians about +y (0 looks along +z). Only what has no "=" is a must:
 *
 *   id, name
 *   mesh()                      its model, +z forward, +y up; asked for once, the first time it is boarded
 *   points: [[x, y, z, r], …]   its body as spheres in its own frame: what walls, toys and shots meet
 *   velocity                    a Vector3 it keeps up to date itself
 *   place(position, heading)    put down somewhere, at rest. The plane stands there already; turrets and speeds are its own
 *   fly(dt, input)              one simulated step: write plane.position and plane.quaternion. player/drive.js has the input
 *   sticks = 'drive'            what the keys and sticks mean (player/drive.js): 'drive' | 'dive' | 'hover'
 *   flat                        'hover' without a height: it never leaves the ground (ui/touch.js)
 *   aim(origin, dir) = nose     where its gun points; `sight` above asks this
 *   muzzle(out) = origin        where a shot is seen to leave
 *   contact(solids, dt, now) = bump and slide     instead of drive.js's own way with walls (sim/solids.js)
 *   bumped(speed, hit)          it ran into something at that speed (the default contact only)
 *   touch(airUnit) → true       it has dealt with this toy it ran into; else both are shoved apart and it costs a little health
 *   rails, foot(speed) → gas    it cannot be steered (the co-pilot: copilot/steer.js), and how to press the gas for a speed
 *   camera(dt, camera)          writes camera.position and turns it; else `chase`: { back, up, ahead, ease } behind the aim
 *   use(action) → true          the action is its own affair; false: the plane's weapon fires, from its sight
 *   ammo: { gun, missile, bomb, flare: { max, reload } }     of the plane's weapons it uses; reload in frames
 *   arms: { shot, missile, thrown, sounds, hits }     what it fires, where that is not the jet's: as player/craft.js; shot.own: the rounds are
 *                               drawn by the vehicle itself (effects/waterJet.js), not as streaks of light
 *   names: { gun, missile, bomb, flare }     on the ammunition display; a row without a name is hidden (default: all hidden)
 *   keys: [[actions or text, what], …]       rows of the key list (key L); an action is one of controls/schema.js
 *                                            in the vehicle's own order, the most important first; 'Mouse' counts as one, and the clicks
 *                                            (fire, missile) are added by themselves. Say what it does, not what it is called ("Horn: …"),
 *                                            at most 8 rows: the short panel shows them all. Where the meaning changes, make it a getter
 *   deckSticks: [text, text]                 padSticks for a Steam Deck (left stick, right stick), where they differ
 *   padSticks: [text, text]                  what the two sticks of a gamepad do (the one that steers first), where the rows about
 *                                            W A S D and the arrows do not say it; its buttons are read off `keys`
 *   touchHint: [line, …]                     the same for a phone
 *   labels: { shoot, missile, bomb, flare }            the buttons on a phone; one without a label is hidden (their places: controls/touchLayouts.js, by id)
 *   layout = id                              the name of its arrangement in controls/touchLayouts.js, where that changes
 *   materials: []               blink when it is hit
 *   sound: { … }                its motor (audio/motor.js); `rev`, 0…1, is read off the vehicle itself
 *   debris: [colour × 6]        what is left of it
 *   board(), leave()            told when the player gets in and out
 */
import { state } from '../state.js';
import { wingTrailL, wingTrailR } from './wingTrails.js';
import { craft } from './craft.js';
import { mounted } from './flightMode.js';
import { look } from './mountState.js';
import { _planeMaterials, aimingLaser, plane } from './plane.js';

const HIDDEN = 30, WEAPONS = ['gun', 'missile', 'bomb', 'flare', 'napalm']; // HIDDEN: a layer no camera draws
const listeners = [], models = new WeakMap();
let now = null, jet = null, model = null;

export const vehicle = () => now;
export const onBoard = fn => { listeners.push(fn); };
export const uses = action => !!now?.use?.(action);
/** What sets its shots apart from the jet's: craft.js has the fields. Of the vehicle, else of the craft; null: as the jet's. */
export const arms = () => (now ? now.arms ?? null : craft.now);
/** Frames the weapon's reload takes: the vehicle's own number, else the plane's. */
export const reloadOf = (weapon, frames) => now?.ammo?.[weapon]?.reload ?? frames;

export function sight(origin, dir) {
    origin.copy(plane.position); dir.set(0, 0, 1).applyQuaternion(plane.quaternion);
    if (now) now.aim?.(origin, dir); else if (mounted()) look(dir); // a beast spits where it looks
}
export const velocity = out => (now ? out.copy(now.velocity) : out.set(0, 0, 1).applyQuaternion(plane.quaternion).multiplyScalar(state.speed));

/** The jet's pieces come and go by themselves (flames, emblems, arrows): out of sight by layer, whatever `visible` says. Every frame. */
export function hideJet() {
    if (now) for (const c of plane.children) if (c !== model && !c.isLight) c.traverse(o => { if (o.layers.mask !== 1 << HIDDEN) o.layers.set(HIDDEN); });
}
function showJet() { for (const c of plane.children) c.traverse(o => { if (o.layers.mask === 1 << HIDDEN) o.layers.set(0); }); }

export function modelOf(v) {
    if (!models.has(v)) models.set(v, v.mesh());
    return models.get(v);
}

function magazines(ammo) {
    jet ??= Object.fromEntries(WEAPONS.map(w => [w, state[`${w}MaxAmmo`]]));
    for (const w of WEAPONS) {
        state[`${w}MaxAmmo`] = state[`${w}Ammo`] = ammo ? ammo[w]?.max ?? 0 : jet[w];
        state[`${w}ReloadTimer`] = 0;
    }
    state.shootCooldown = state.bombCooldown = 0;
}

export function board(v) {
    if (v === now) return;
    if (now) { plane.remove(model); for (const m of now.materials ?? []) { m.emissive?.setHex(0); _planeMaterials.splice(_planeMaterials.indexOf(m), 1); } now.leave?.(); }
    now = v; model = null;
    if (v) {
        model = modelOf(v); plane.add(model); _planeMaterials.push(...(v.materials ?? []));
        hideJet();
    } else showJet();
    wingTrailL.pts.visible = wingTrailR.pts.visible = !v;
    aimingLaser.visible = !v && aimingLaser.visible;
    magazines(v ? v.ammo ?? {} : null);
    state.speed = state.pitchRate = state.rollRate = state.yawRate = 0;
    v?.board?.();
    for (const fn of listeners) fn(v);
}
