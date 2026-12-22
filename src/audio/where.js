/** Where a sound comes from, seen from the plane's own seat: −1 left … 1 right (0 for straight ahead or behind). */
import { plane } from '../player/plane.js';

const _right = new THREE.Vector3(), _to = new THREE.Vector3();
export function panOf(position) {
    _to.copy(position).sub(plane.position);
    const d = _to.length();
    return d < 1 ? 0 : -_to.dot(_right.set(1, 0, 0).applyQuaternion(plane.quaternion)) / d; // the nose is +z, so the plane's own +x points left
}
