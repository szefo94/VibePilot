/**
 * Many models of the same few kinds drawn at once: the legion marches in blocks, and each man is made of several meshes. Instead of a drawing for
 * every one of them there is one InstancedMesh for each shared geometry (hillfortModels.js bakes every part once).
 *
 *   createCrowd(scene)  → { begin(), add(root), end() }   every frame: begin, add each model where it stands now, end
 *       root   a Group that is not in the scene itself; whatever is `visible` in it is drawn. The first mesh of a geometry gives the material
 *
 * Nothing three.js is built when this module loads.
 */
export function createCrowd(scene) {
    const kinds = new Map();
    /** Room for `most` of a geometry; what was there before is copied. */
    function room(geometry, material, most, shadow, was = null) {
        const mesh = new THREE.InstancedMesh(geometry, material, most); mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.userData.noHit = true; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (was) { mesh.instanceMatrix.array.set(was.instanceMatrix.array); scene.remove(was); was.dispose(); } scene.add(mesh); return mesh;
    }
    function put(o) {
        if (!o.visible) return;
        if (o.isMesh) {
            let k = kinds.get(o.geometry); if (!k) kinds.set(o.geometry, k = { mesh: room(o.geometry, o.material, 16, o.castShadow), n: 0 });
            if (k.n === k.mesh.instanceMatrix.count) k.mesh = room(o.geometry, k.mesh.material, k.n * 2, k.mesh.castShadow, k.mesh);
            o.matrixWorld.toArray(k.mesh.instanceMatrix.array, 16 * k.n++);
        }
        for (const c of o.children) put(c);
    }
    return {
        begin() { for (const k of kinds.values()) k.n = 0; },
        add(root) { root.updateMatrixWorld(true); put(root); },
        end() { for (const { mesh, n } of kinds.values()) { mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; } },
    };
}
