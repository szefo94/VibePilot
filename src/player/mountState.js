/** What the rest of the game asks of a beast that is ridden (player/mount.js flies it), apart from it so that anybody can import this. */
import { craft } from './craft.js';

/** The numbers of a beast that names none of its own (`flight` of player/craft.js): speeds in world units and angles in radians, per 60 fps frame. */
export const MOUNT = Object.freeze({
    glide: 0.7, beat: 1.0, dive: 1.4, hover: 0.15, // speeds: hands off, W held, in the steepest dive, S held
    climb: 0.9,      // what height costs: of the speed squared, for a climb straight up
    heft: 70,        // frames until most of a change of speed is through
    lean: 1.1, flat: 0.5,           // the lean of ← / → (and of the mouse), and of A / D
    swing: 0.0075, settle: 0.135,   // how hard it throws itself over, how soon that is spent: the build-up of a turn
    turn: 0.019,     // the turn on its side
    pitch: 0.017,    // nose up and down
    up: 0.95, down: 1.15,           // the steepest climb and dive
    slowTurn: 0.6,   // how much tighter it turns on spread wings
    sink: 0.45,      // how fast it drops when the wings do not carry it
    breath: 210,     // frames it can hover
    neck: 0.5,       // how far off its own way the head can look
    claws: 0.72,     // up to this steepness (sine) a wall is pushed off
    shots: 60,       // frames between two shots of the gun: one a second
    shot: 3, heavy: 8,              // the damage of one: two for a common enemy; and to the big ones (combat/collision.js)
    pace: 6.2, rest: 3.0,           // wingbeats, radians per second: hard and at rest
});
let numbers = null, from = null, head = null;
/**
 * What the wings are doing, for the model (craft.step's `feel.wings`), the camera and the sound: `phase` of the beat, `stroke` −1 … 1 where
 * the wing is, `wide` 0 … 1 how far it swings, `effort` 0 … 1, `spread` 0 … 1 gliding, `flare` 0 … 1 standing on them, `yaw` and `rise` where
 * the head looks off the body (radians, + left and up), `lean` + to the right.
 */
export const wings = { phase: 0, stroke: 0, wide: 0.5, effort: 0.3, spread: 0, flare: 0, yaw: 0, rise: 0, lean: 0 };
export const flightNumbers = () => { if (from !== craft.now) { from = craft.now; numbers = { ...MOUNT, ...from?.flight }; } return numbers; };
/** The wind that carries it just now (mount.js setWind): what is thrown from its back is in it, too. */
export const blown = new THREE.Vector3();
/** Which way its head looks, a unit vector in the world: where it spits. */
export const look = out => head(out);
export const onLook = fn => { head = fn; };
