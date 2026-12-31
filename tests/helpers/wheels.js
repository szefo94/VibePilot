/**
 * How the scripted drivers steer what has wheels, loaded inside the page: it turns only while it rolls, so the keys are those of
 * player/vehicles/farmDrive.js steerFor().
 *
 *   wheelKeys(keys, t, gear, { on, off, d, near, rear, back, turn })   presses the four driving keys. on: is there somewhere to go?
 *       back > 0: stuck, so the other way than it was trying, on the lock `turn` · does nothing for a gear with a pivot (tracks)
 */
import { steerFor } from '/src/player/vehicles/farmDrive.js';

let tried = 1;
export function wheelKeys(keys, t, gear, { on, off, d, near = 8, rear = false, heads = false, back = 0, turn = 1 }) {
    if (!gear || gear.pivot) return;
    let s = { forward: 0, turn: 0 };
    if (back > 0) s = { forward: -tried, turn }; else if (on) { s = steerFor(t, gear, off, d, { near, rear, heads }); tried = s.forward; }
    keys.throttleUp = s.forward > 0; keys.throttleDown = s.forward < 0; keys.yawLeft = s.turn < -0.13; keys.yawRight = s.turn > 0.13;
}
