/**
 * Through a hidden way into a place where something else is driven than the jet: the jet comes flying in from above, goes *poof*, and what is
 * left falls to where the chapter begins, into the water with a splash where there is some. Three seconds, before the chapter's clock starts.
 *
 *   arrive(start, { water })   start: [x, y, z, heading] · water: the height of its surface, if it falls into some
 *     → { step(s) → is it still going on?, skip() }, or null where there is no room for it
 *
 * The player's own craft is held and moved here (toybox/index.js holds the mission meanwhile); the jet is a double of the real one.
 */
import { playPoof, playSplash } from '../../audio.js';
import { scene } from '../../core/scene.js';
import { PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { filming } from '../../player/camera.js';
import { corePlaneComponents, plane } from '../../player/plane.js';
import { vehicle } from '../../player/vehicle.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';

const FLY = 1.15, FALL = 1.15, REST = 0.7, HIGH = 190, LOW = 60, RISE = 34, BACK = 105, NEAR = 48, UP = new THREE.Vector3(0, 1, 0);
const CREAM = [1, 0.97, 0.88], GOLD = [1, 0.84, 0.45], SPRAY = [0.86, 0.97, 1];
const smooth = k => k * k * (3 - 2 * k), rnd = (a, b) => a + Math.random() * (b - a);

export function arrive(start, { water = null } = {}) {
    const { solids, arena } = solidWorld(), { min, max } = arena.room, home = new THREE.Vector3(...start), heading = start[3], ahead = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
    const free = (v, r = 14) => v.x > min[0] + r && v.x < max[0] - r && v.z > min[2] + r && v.z < max[2] - r && v.y < max[1] - r && solids.hit(v.x, v.y, v.z, r, 0) === 0;
    const clear = (a, b, r) => { const n = Math.ceil(a.distanceTo(b) / 12); for (let i = 0; i <= n; i++) if (!free(a.clone().lerp(b, i / n), r)) return false; return true; };
    // As high as there is room for: above the water, where there is some
    let high = water === null ? HIGH : Math.max(LOW, water + 80 - home.y); const least = water === null ? LOW : high;
    const above = h => home.clone().setY(home.y + h); while (high > least && !clear(above(24), above(high))) high -= 12;
    if (!clear(above(24), above(high))) return null;
    const pop = above(high); let from = null;
    for (let i = 0; i < 12 && !from; i++) { const a = heading + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5, v = pop.clone().add(new THREE.Vector3(Math.sin(a) * BACK, RISE, Math.cos(a) * BACK)); if (clear(v, pop, 8)) from = v; }
    from ??= pop.clone().setY(Math.min(max[1] - 16, pop.y + RISE));
    // The camera stands to one side, where nothing is in the way
    let seat = null;
    for (const d of [60, 74, 90, 48]) for (let i = 0; i < 12 && !seat; i++) { const a = heading + 1.1 + i * Math.PI / 6, v = pop.clone().add(new THREE.Vector3(Math.sin(a) * d, 12, Math.cos(a) * d)); if (clear(v, pop, 6) && clear(v, from, 6)) seat = v; }
    if (!seat) return null;

    const jet = new THREE.Group(); for (const c of corePlaneComponents) { const m = c.clone(); m.layers.set(0); m.visible = true; jet.add(m); } jet.scale.setScalar(1.7); scene.add(jet);
    const eye = seat.clone(), look = from.clone(), _v = new THREE.Vector3(), tilt = new THREE.Quaternion(), upright = new THREE.Quaternion().setFromAxisAngle(UP, heading);
    let t = 0, popped = false, wet = false, over = false; plane.visible = false;
    jet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), pop.clone().sub(from).normalize());
    const poof = () => {
        popped = true; jet.visible = false; plane.visible = true; playPoof(); sparkle(pop, GOLD, 26);
        for (let i = 0; i < 34; i++) { const a = Math.random() * 6.283, e = rnd(-0.8, 1), c = Math.sqrt(1 - e * e), v = rnd(16, 46); emit(PUFF, pop.x, pop.y, pop.z, { vx: Math.cos(a) * c * v, vy: e * v, vz: Math.sin(a) * c * v, drag: 2.6, life: rnd(0.6, 1.3), s0: rnd(6, 10), s1: rnd(16, 26), color: CREAM, a: 0.8 }); }
    };
    const splash = () => {
        wet = true; playSplash();
        for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, r = rnd(4, 16), v = rnd(10, 34); emit(i % 3 ? PUFF : SPARK, home.x + Math.cos(a) * r, water + 2, home.z + Math.sin(a) * r, { vx: Math.cos(a) * v, vy: rnd(40, 105), vz: Math.sin(a) * v, g: 130, life: rnd(0.7, 1.4), s0: rnd(2, 4), s1: rnd(4, 9), color: SPRAY, a: 0.75 }); }
    };
    const leave = () => { over = true; scene.remove(jet); plane.visible = true; filming.now = null; };
    filming.now = camera => { camera.position.copy(eye); camera.lookAt(look); };
    return {
        skip() { if (t > 0.3 && !over) leave(); },
        step(s) {
            if (over) return false;
            t += s; state._graceTimer = 0; /* (it blinks) */ state.shootCooldown = state.bombCooldown = 5; vehicle()?.velocity?.set(0, 0, 0);
            if (t < FLY) {
                const k = t / FLY; jet.position.lerpVectors(from, pop, k); jet.rotateZ(s * 5.4); plane.position.copy(home); plane.quaternion.copy(upright); look.copy(jet.position);
            } else {
                if (!popped) poof();
                const k = Math.min(1, (t - FLY) / FALL), g = k * k * (1.9 - 0.9 * k); // falls, and is caught
                plane.position.lerpVectors(pop, home, g); if (!wet && water !== null && plane.position.y < water) splash();
                const swing = Math.sin(k * Math.PI) * (1 - k * 0.4); tilt.setFromEuler(new THREE.Euler(swing * 0.55, 0, Math.sin(k * 9) * 0.35 * (1 - k))); plane.quaternion.copy(upright).multiply(tilt);
                look.lerp(plane.position, 1 - Math.pow(0.0005, s));
                eye.y += (Math.max(home.y + 34, plane.position.y + 26) - eye.y) * (1 - Math.pow(0.02, s));
                const r = smooth(Math.min(1, Math.max(0, t - FLY - FALL * 0.8) / REST)); if (r) eye.lerp(_v.copy(home).addScaledVector(ahead, -NEAR).setY(home.y + 20), r * 0.12);
                if (k === 1 && _v.subVectors(eye, plane.position).length() < NEAR) eye.copy(plane.position).add(_v.setLength(NEAR)); // round it, not through it
            }
            plane.updateMatrixWorld(true);
            if (t > FLY + FALL + REST) leave();
            return !over;
        },
    };
}
