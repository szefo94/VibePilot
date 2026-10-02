/**
 * Ground-unit hitboxes: oriented boxes that turn with the unit. A baked model's part boxes (core/meshkit.js,
 * geometry.userData.boxes), else its geometry's bounding box, or the boxes listed in `mesh.userData.collisionBoxes`
 * (geometry space: { min, max } or { center, size, ry }) where those are a poor fit — the carrier's hull, deck and island. Ground units don't move, so each box's world
 * matrix is baked once. The B key draws exactly these boxes (effects/debug.js).
 */
const _p = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _one = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0);

/** Boxes of one mesh in its own geometry space: [{ half: Vector3, offset: Matrix4 }] (offset: box centre + turn). */
export function meshBoxes(mesh) {
    const list = mesh.userData.collisionBoxes;
    if (list) {
        return list.map(b => {
            const center = b.center ? new THREE.Vector3(...b.center) : new THREE.Vector3(...b.min).add(new THREE.Vector3(...b.max)).multiplyScalar(0.5);
            const half = b.size ? new THREE.Vector3(...b.size).multiplyScalar(0.5) : new THREE.Vector3(...b.max).sub(new THREE.Vector3(...b.min)).multiplyScalar(0.5);
            return { half, offset: new THREE.Matrix4().compose(center, _q.setFromAxisAngle(_up, b.ry || 0), _one) };
        });
    }
    const toPart = bb => ({ half: bb.getSize(new THREE.Vector3()).multiplyScalar(0.5), offset: new THREE.Matrix4().makeTranslation(...bb.getCenter(_c).toArray()) });
    if (mesh.geometry.userData?.boxes?.length) return mesh.geometry.userData.boxes.map(toPart);
    mesh.geometry.computeBoundingBox();
    return [toPart(mesh.geometry.boundingBox)];
}

/** Bake a unit's world-space boxes (call once its matrices are final). */
export function bakePartBoxes(unit) {
    unit.updateMatrixWorld(true);
    const out = [];
    unit.traverse(child => {
        if (!child.isMesh || child.userData.debugHelper) return;
        for (const { half, offset } of meshBoxes(child)) {
            const world = new THREE.Matrix4().multiplyMatrices(child.matrixWorld, offset);
            out.push({ half, world, inv: world.clone().invert() });
        }
    });
    // Broad phase: one sphere around every box's corners (the unit never moves), tested before any box
    const all = new THREE.Box3(), corner = new THREE.Vector3();
    for (const { half, world } of out) for (let i = 0; i < 8; i++) all.expandByPoint(corner.set(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z).applyMatrix4(world));
    out.sphere = all.isEmpty() ? null : all.getBoundingSphere(new THREE.Sphere());
    return out;
}
/** Can anything within `r` of `pos` touch the baked boxes? (cheap; false means certainly not) */
export const nearPartBoxes = (boxes, pos, r) => !boxes.sphere || boxes.sphere.center.distanceToSquared(pos) < (boxes.sphere.radius + r) ** 2;

/** Does a world AABB (a plane part) touch an oriented box? The AABB is taken as its bounding sphere. */
export function boxHitsPart(aabb, part) {
    aabb.getCenter(_c);
    const r = aabb.getSize(_p).length() / 2;
    _p.copy(_c).applyMatrix4(part.inv).clamp(_neg.copy(part.half).negate(), part.half) // nearest point of the box, box space
        .applyMatrix4(part.world);                                                      // back to world: the unit's scale counts
    return _p.distanceToSquared(_c) < r * r;
}
const _neg = new THREE.Vector3();

/** Ships are long and thin: their bounding sphere is far off the hull, so shots at them test the boxes instead. */
const PRECISE = new Set(['carrier', 'destroyer']);
/** Is `pos` within `r` of unit `u`? Ships (once baked) by their boxes, everything else by its sphere. */
export function nearGroundUnit(u, pos, r, center) {
    if (!PRECISE.has(u.userData.type) || !u.userData.partBoxes) return pos.distanceToSquared(center) < (r + u.userData.collisionRadius) ** 2;
    return u.userData.partBoxes.some(part => {
        _p.copy(pos).applyMatrix4(part.inv).clamp(_neg.copy(part.half).negate(), part.half).applyMatrix4(part.world);
        return _p.distanceToSquared(pos) < r * r;
    });
}
