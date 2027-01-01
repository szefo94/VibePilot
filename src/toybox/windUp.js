/**
 * A key that turns by itself while the player stays close to it: the wind-up toys (toybox/tasks.js wind) and the hermit crab of the
 * aquarium (rooms/aquarium.js).
 *
 *   keyCircle()        a dashed circle on the floor to stay in, and a dial over the key that fills up →
 *        step(dt, at, up)   once per simulation step: `at` the foot of whoever has the key, `up` how high over it the dial hangs →
 *                           how fast the key turns now: 0 outside, else WIND.slow … 1
 *        wound, close       how far it is, 0 … 1 (never lost again) · is the player inside?
 *        top                where the dial is: the goal to show
 *        dispose()
 *
 * Nothing three.js is built when this module loads.
 */
import { _playSpring } from '../audio.js';
import { camera, scene } from '../core/scene.js';
import { sparkle } from '../effects/particles.js';
import { plane } from '../player/plane.js';
import { state } from '../state.js';
import { washRing } from './hose.js';
import { rangeRing } from './rangeRing.js';
import { heal } from './stages.js';

export const WIND = Object.freeze({ r: 120, high: 150, full: 55, slow: 0.45, s: 7 }); // the circle to stay in and how high it reaches · nearer than `full` the key turns at its fastest, at the edge at `slow` of that · seconds at the fastest
const GOLD = [1, 0.85, 0.4], FACE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2); // FACE: a flat ring turned to the camera

export function keyCircle() {
    const dial = washRing(24), circle = rangeRing(0xffc83a).reach(WIND.r), top = new THREE.Vector3(); let click = 0; scene.add(circle);
    const pull = q => {
        const p = plane.position, away = Math.hypot(p.x - q.x, p.z - q.z); if (state._playerDown || away > WIND.r || Math.abs(p.y - q.y) > WIND.high) return 0;
        return 1 - (1 - WIND.slow) * Math.min(1, Math.max(0, (away - WIND.full) / (WIND.r - WIND.full)));
    };
    const me = {
        wound: 0, close: false, top,
        step(dt, at, up) {
            const turn = me.wound < 1 ? pull(at) : 0; me.close = turn > 0; top.copy(at).y += up;
            if (turn) {
                const was = me.wound; me.wound = Math.min(1, was + turn * dt / 60 / WIND.s);
                if ((click -= turn * dt) <= 0) { click = 9; _playSpring('wind', me.wound); }
                if (Math.floor(was * 4) !== Math.floor(me.wound * 4)) { heal(5); sparkle(top, GOLD, 12); }
            }
            dial.show(top, me.wound); dial.mesh.quaternion.copy(camera.quaternion).multiply(FACE);
            circle.position.copy(at).y += 3; circle.material.color.setHex(me.close ? 0x5dff7a : 0xffc83a); circle.strong(me.close);
            return turn;
        },
        dispose() { dial.dispose(); scene.remove(circle); for (const m of [circle, ...circle.children]) { m.geometry.dispose(); m.material.dispose(); } },
    };
    return me;
}
