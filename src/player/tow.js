/**
 * The tow line of the plane: a hook on a string under its belly, and what hangs on it behind the plane (toybox/triggers.js cargo).
 *
 *   tow.offer()          something to fetch lies close by: the hook is let out. To be said again at every step, or it is wound in
 *   tow.take(mesh)       the hook has caught `mesh`. The line is then as long as it was far away and is wound in, and the thing shrinks to SPAN on the way
 *   tow.free()           it is off the hook
 *   tow.line()           is it to be seen?
 *   tow.load             the mesh on the hook, or null
 *   tow.hooks(at)        does the hook touch the point `at`?
 *
 * Only a look: neither the line nor the load collides with anything, and they never hold the plane back. The numbers are in sim/tow.js. The camera
 * stands farther off while something is towed (camera.js), so that the load is in the picture and the way ahead stays clear.
 */
import { scene } from '../core/scene.js';
import { onHook } from '../game/hooks.js';
import { newTow, trail } from '../sim/tow.js';
import { state } from '../state.js';
import { solidWorld } from '../world/solidWorld.js';
import { plane } from './plane.js';

const BELLY = new THREE.Vector3(0, -0.9, -1.2), UP = new THREE.Vector3(0, 1, 0);
const LINE = 9, BARE = 6, EYE = 1.5;       // from the belly to the top of the load; to the bare hook; how tall the hook is
const OUT = 0.25, IN = 0.7, HOLD = 8;      // units a frame it is let out and wound in; steps the hook stays out after the last offer
const SPAN = 9, SHRINK = 0.9;              // how big the longest side of a load gets, about the plane's own size; the share of its size left after a frame
const REACH = 9;                            // how close to the hook a thing is caught
const _tip = new THREE.Vector3(), _end = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _yaw = new THREE.Quaternion();
let line = null, hook = null, body = null, len = 0, wanted = 0, tall = 0, size = 1, turn = 0;

function build() {
    const steel = new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.7, roughness: 0.3 }), red = new THREE.MeshStandardMaterial({ color: 0xe2432f, roughness: 0.5 });
    line = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 6).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0xf0dfb4, roughness: 0.9, emissive: 0x4a4030 }));
    // The origin of the hook is where the line ends; the bend below it opens to the front
    hook = new THREE.Group();
    hook.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), red), new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 8).translate(0, -0.5, 0), steel),
        new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 8, 18, Math.PI * 1.35).rotateZ(Math.PI * 0.65).rotateY(Math.PI / 2).translate(0, -1.1, 0), steel));
    for (const o of [line, hook]) { o.userData.noHit = true; o.visible = false; scene.add(o); o.traverse(m => { m.userData.noHit = true; m.frustumCulled = false; }); }
    onHook('step', step);
}

/** A mesh at the scale 1 and not turned: { top, how far it reaches above its origin; span, its longest side }. */
function measure(mesh) {
    const box = new THREE.Box3(), was = mesh.quaternion.clone(), scale = mesh.scale.x;
    mesh.quaternion.identity(); mesh.scale.setScalar(1); mesh.updateWorldMatrix(true, true); box.setFromObject(mesh);
    const top = Math.max(0, box.max.y - mesh.getWorldPosition(_end).y), span = Math.max(0.01, ...box.getSize(_d).toArray());
    mesh.quaternion.copy(was); mesh.scale.setScalar(scale); mesh.updateWorldMatrix(false, true);
    return { top, span };
}

function step(dt) {
    const gone = state._playerDown;
    wanted = Math.max(0, wanted - dt);
    if (tow.load) { const now = tow.load.scale.x; tow.load.scale.setScalar(size + (now - size) * Math.pow(SHRINK, dt)); }
    const high = tow.load ? tall * tow.load.scale.x : 0, to = tow.load ? LINE + high : wanted > 0 ? BARE : 0;
    if (gone) len = 0; else len += Math.max(-IN * dt, Math.min(OUT * dt, to - len));
    line.visible = hook.visible = len > 0.3;
    if (!line.visible) { body = null; return; }
    _tip.copy(BELLY).applyQuaternion(plane.quaternion).add(plane.position);
    body ??= newTow(_tip, len);
    const S = solidWorld()?.solids, under = S ? S.floorAt(body.x, body.z, body.y + 4) + (tow.load ? high : EYE) : -Infinity;
    trail(body, _tip, len, dt, under);
    _d.subVectors(_tip, _end.copy(body)); const far = Math.max(0.01, _d.length()); _d.divideScalar(far);
    // The hook and the load are in line with the string, and turn after the plane's nose
    const nose = Math.atan2(2 * (plane.quaternion.x * plane.quaternion.z + plane.quaternion.w * plane.quaternion.y), 1 - 2 * (plane.quaternion.x ** 2 + plane.quaternion.y ** 2));
    turn += Math.atan2(Math.sin(nose - turn), Math.cos(nose - turn)) * (1 - Math.pow(0.92, dt));
    _q.setFromUnitVectors(UP, _d); hook.quaternion.copy(_q).multiply(_yaw.setFromAxisAngle(UP, turn));
    if (tow.load) { tow.load.position.copy(_end); tow.load.quaternion.copy(hook.quaternion); _end.addScaledVector(_d, high); }
    hook.position.copy(_end); if (tow.load) hook.position.addScaledVector(_d, EYE);
    line.position.copy(_tip); line.quaternion.copy(_q); line.scale.set(1, Math.max(0.01, _tip.distanceTo(hook.position)), 1);
}

export const tow = {
    load: null,
    offer() { if (!line) build(); wanted = HOLD; },
    hooks: at => !!body && !tow.load && len > BARE * 0.7 && at.distanceToSquared(_end.copy(body)) < REACH * REACH,
    take(mesh) {
        if (!line) build();
        const { top, span } = measure(mesh); tall = top; size = Math.min(mesh.scale.x, SPAN / span); tow.load = mesh;
        _tip.copy(BELLY).applyQuaternion(plane.quaternion).add(plane.position);
        len = Math.max(EYE, _tip.distanceTo(mesh.position)); body = { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z, vx: 0, vy: 0, vz: 0 }; turn = mesh.rotation.y;
    },
    line: () => !!line?.visible,
    free() { tow.load = null; len = Math.min(len, LINE); },
};
