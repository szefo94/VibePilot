/**
 * What the vehicles have in common (player/vehicle.js): an aim kept as two angles, and a hand for pilots without a mouse.
 *
 *   helm({ up, down, side })   an aim: { yaw, pitch }, pitch up to `up` and `down` radians, yaw up to `side` either way (default: all round)
 *     turn(dx, dy)             moves it, + is right and up
 *     dir(out, heading = 0)    as a unit vector, its yaw counted from `heading`
 *     seek(from, dt, heading)  with neither mouse nor right stick in use, and HAND frames after the last turn(), it goes to the
 *                              enemy nearest ahead by itself → is there one?
 *   near(a, b, share, dt)      a value drawn towards another by a share of the way per frame
 *   pose(o, pitch, yaw, roll)   turns `o`: nose up, to the left, right side down
 *   angle(a)                   the same angle within ±π
 */
import { settings } from '../../core/settings.js';
import { inputMode } from '../../controls/inputMode.js';
import { entityPosition, isHostile, lockTarget } from '../../entities/contract.js';

export const near = (a, b, share, dt) => a + (b - a) * (1 - Math.pow(1 - share, dt));
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
let _e = null;
export const pose = (o, pitch, yaw, roll = 0) => o.quaternion.setFromEuler((_e ??= new THREE.Euler()).set(-pitch, yaw, roll, 'YXZ'));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), REACH = 420, CONE = 1.1, HAND = 150;

export function helm({ up = 1, down = 1, side = Infinity } = {}) {
    let d = null, hand = 0;
    const me = {
        yaw: 0, pitch: 0,
        turn(dx, dy) { if (dx || dy) hand = HAND; me.yaw = side === Infinity ? angle(me.yaw - dx) : clamp(me.yaw - dx, -side, side); me.pitch = clamp(me.pitch + dy, -down, up); },
        dir: (out, heading = 0) => out.set(Math.sin(heading + me.yaw) * Math.cos(me.pitch), Math.sin(me.pitch), Math.cos(heading + me.yaw) * Math.cos(me.pitch)),
        seek(from, dt, heading = 0) {
            if (settings.mouseSteering && inputMode().kind === 'kbm' || inputMode().kind === 'pad') return false;
            if (hand > 0) { hand -= dt; return false; }
            d ??= new THREE.Vector3();
            const e = lockTarget(from, me.dir(d, heading));
            if (e && isHostile(e)) {
                d.subVectors(entityPosition(e), from);
                const yaw = angle(Math.atan2(d.x, d.z) - heading), flat = Math.hypot(d.x, d.z);
                if (d.length() < REACH && Math.abs(yaw) < Math.min(side, CONE)) {
                    me.yaw = me.yaw + angle(yaw - me.yaw) * (1 - Math.pow(0.88, dt)); me.pitch = near(me.pitch, clamp(Math.atan2(d.y, flat), -down, up), 0.12, dt);
                    return true;
                }
            }
            me.yaw = near(me.yaw, 0, 0.06, dt); me.pitch = near(me.pitch, 0, 0.06, dt);
            return false;
        },
    };
    return me;
}
