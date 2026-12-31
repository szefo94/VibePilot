/**
 * What a Toybox mission can ask for besides shooting: something to switch on or off, and something to carry.
 *
 *   trigger({ at, r, by, label, onSet })   a marked spot that is set off by flying through it (by: 'fly', the default), by a
 *                                          shot ('shot') or either ('both') → { at, label, armed, sets, arm(), rest(), step(), dispose() }
 *       It works each time it is armed and starts at rest: arm() shows its mark (gold: fly through; red: shoot), setting it off
 *       hides the mark, counts `sets` and calls onSet(). The plane has to come from outside: whoever sits in it already does
 *       not set it off.
 *   cargo(mesh, home)                      a thing lying at `home` that the plane takes along by flying into it →
 *                                          { at, held, step(t), place(at), dispose() }; a crash puts it back where it lay
 *       An aircraft lets down a hook when it comes near, and tows the thing on a line (player/tow.js); a submarine holds it under its hull.
 *
 * Both only do something while their owner calls step() once per simulation step. Nothing three.js is built when this module loads.
 */
import { _playCollectCyan, _playCollectGreen } from '../audio.js';
import { camera, scene } from '../core/scene.js';
import { markShared } from '../core/utils.js';
import { sparkle } from '../effects/particles.js';
import { bullets, missiles } from '../entities/registry.js';
import { plane } from '../player/plane.js';
import { tow } from '../player/tow.js';
import { vehicle } from '../player/vehicle.js';
import { state } from '../state.js';

const GOLD = 0xffc83a, RED = 0xff4a3a, SPARK = [1, 0.85, 0.4], TAKE_R = 24, NEAR = 260, HELD = 0.45; // NEAR: where the hook is let down · HELD: how much smaller a thing gets under a submarine
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
let ringGeo = null, crossGeo = null;
/** Does a player's shot pass within r of `at` in this step? It is spent on it. */
function shotAt(at, r) {
    for (const b of [...bullets, ...missiles]) {
        _a.copy(b.prevPosition ?? b.position); _b.subVectors(b.position, _a);
        const k = Math.max(0, Math.min(1, _b.lengthSq() ? at.clone().sub(_a).dot(_b) / _b.lengthSq() : 0));
        if (b.life > 0 && _a.addScaledVector(_b, k).distanceToSquared(at) < r * r) { b.life = 0; return true; }
    }
    return false;
}

export function trigger({ at, r = 36, by = 'fly', label = '', onSet = () => {} }) {
    ringGeo ??= markShared(new THREE.TorusGeometry(1, 0.07, 8, 40)); crossGeo ??= markShared(new THREE.RingGeometry(0.28, 0.4, 24));
    const mark = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: by === 'fly' ? GOLD : RED, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    mark.add(new THREE.Mesh(ringGeo, mat), new THREE.Mesh(crossGeo, mat));
    mark.position.copy(at); mark.visible = false;
    scene.add(mark);
    let t = 0, outside = false;
    const me = {
        at: mark.position, label, by, armed: false, sets: 0,
        arm() { me.armed = mark.visible = true; outside = false; },
        rest() { me.armed = mark.visible = false; },
        /** → true in the step that sets it off */
        step(dt = 1) {
            if (!me.armed) return false;
            t += dt;
            mark.quaternion.copy(camera.quaternion); mark.scale.setScalar(r * (1 + 0.07 * Math.sin(t * 0.12)));
            const near = !state._playerDown && plane.position.distanceToSquared(me.at) < r * r;
            const flown = by !== 'shot' && near && outside;
            if (!near) outside = true;
            if (!flown && !(by !== 'fly' && shotAt(me.at, r * 0.8))) return false;
            me.rest(); me.sets++;
            sparkle(me.at, SPARK, 24); _playCollectCyan();
            onSet();
            return true;
        },
        dispose() { scene.remove(mark); mat.dispose(); },
    };
    return me;
}

export function cargo(mesh, home) {
    const lies = new THREE.Vector3().copy(home), size = mesh.scale.x, off = () => { if (tow.load === mesh) tow.free(); };
    mesh.position.copy(lies); scene.add(mesh);
    const me = {
        at: mesh.position, mesh, held: false, placed: false,
        /** → true in the step in which the plane takes it along */
        step(t = 0) {
            if (me.placed) return false;
            if (me.held) {
                if (state._playerDown) { me.held = false; off(); mesh.position.copy(lies); mesh.scale.setScalar(size); return false; }
                if (tow.load === mesh) return false; // (it is moved by the line)
                mesh.position.set(0, -11, -2).applyQuaternion(plane.quaternion).add(plane.position); mesh.quaternion.copy(plane.quaternion);
                return false;
            }
            mesh.rotation.set(0, t * 1.4, 0); mesh.position.y = lies.y + Math.sin(t * 2.2) * 2.5;
            if (state._playerDown) return false;
            const far = lies.distanceToSquared(plane.position), flown = !vehicle();
            if (flown && far < NEAR ** 2) tow.offer();
            if (far > TAKE_R ** 2 && !(flown && tow.hooks(mesh.position))) return false;
            me.held = true;
            if (flown) tow.take(mesh); else mesh.scale.setScalar(size * HELD);
            sparkle(lies, SPARK); _playCollectGreen();
            return true;
        },
        /** Put it down for good. */
        place(at, ry = 0) { off(); me.held = false; me.placed = true; mesh.scale.setScalar(size); mesh.position.copy(at); mesh.rotation.set(0, ry, 0); },
        dispose() { off(); scene.remove(mesh); mesh.material.dispose(); },
    };
    return me;
}
