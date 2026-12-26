/**
 * The cone over the next thing to do: bright, see-through, point down, rising and sinking and slowly turning, so that the
 * goal is found in the world itself and not only by the pointer on the screen.
 *
 *   targetCone()          → { show(pos, units?), hide(), mesh }: a cone of its own, hidden until the first show()
 *   show(pos, units)      once per frame: over that world position; null hides it. When the position is that of one of
 *                         `units` ({ group }), the cone stands over the top of its model and not over its feet
 *
 * It keeps a size on the screen from far away, fades before it can fill the view, and shines faintly through what stands
 * in front of it. It is never hit by anything, and with reduced motion it stands still.
 */
import { offSeed } from '../core/offSeed.js';
import { camera, scene } from '../core/scene.js';
import { reducedMotion } from '../core/settings.js';

const COLOR = 0xffe600, RIM = 0xffae00;
const SOLID = 0.62, BEHIND = 0.2;                   // opacity in plain sight · behind something
const SMALL = 18, LARGE = 150, ON_SCREEN = 0.11;    // its height in world units, and as a share of the distance in between
const NEAR = 1.3, CLEAR = 2.6;                      // from the camera, in cone heights: gone within the first, whole from the second
const GAP = 8, LIFT = 0.45, SWINGS = 0.75;          // over the target · how far it rises, in cone heights · swings a second
const TALLEST = 260, MEASURE_MS = 500;              // a model's height counts up to this · and is measured this often

/** Point at the origin, one unit tall, the flat end up; the colour runs from amber at the point to yellow at the top. */
function shape() {
    const g = new THREE.ConeGeometry(0.4, 1, 10).rotateX(Math.PI).translate(0, 0.5, 0), y = g.attributes.position, low = new THREE.Color(RIM), high = new THREE.Color(COLOR), c = new THREE.Color(), colors = [];
    for (let i = 0; i < y.count; i++) colors.push(...c.lerpColors(low, high, Math.min(1, y.getY(i) * 1.5)).toArray());
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
}
const paint = more => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false, ...more });

const _box = new THREE.Box3(), _part = new THREE.Box3();
/** How far the visible model of a unit reaches over its own position; some units are only a place, without a model. */
function tallness(group) {
    if (!group.isObject3D) return 0;
    _box.makeEmpty();
    group.traverseVisible(o => {
        if (!o.isMesh || o.isInstancedMesh || o.userData.noHit) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        _box.union(_part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
    });
    return _box.isEmpty() ? 0 : Math.min(TALLEST, Math.max(0, _box.max.y - group.position.y));
}

export function targetCone() {
    let mesh = null, seen = null, tall = 0, measured = -Infinity;
    function build() {
        const g = shape();
        mesh = new THREE.Group(); mesh.name = 'target-cone';
        mesh.add(new THREE.Mesh(g, paint({ side: THREE.DoubleSide })), new THREE.Mesh(g, paint({ depthFunc: THREE.GreaterDepth })));
        for (const m of mesh.children) { m.userData.noHit = true; m.renderOrder = 4; }
        scene.add(mesh);
    }
    const hide = () => { if (mesh) mesh.visible = false; };
    function show(pos, units = []) {
        if (!pos) { hide(); return; }
        if (!mesh) offSeed(build);
        const now = performance.now(), unit = units.find(u => u.group && u.group.position.distanceToSquared(pos) < 1) ?? null;
        if (unit !== seen || now - measured > MEASURE_MS) { seen = unit; measured = now; tall = unit ? tallness(unit.group) : 0; }
        const far = camera.position.distanceTo(pos), h = Math.min(LARGE, Math.max(SMALL, far * ON_SCREEN)), still = reducedMotion(), s = now / 1000;
        mesh.position.set(pos.x, pos.y + tall + GAP + h * LIFT * (still ? 0.5 : 0.5 + 0.5 * Math.sin(s * SWINGS * Math.PI * 2)), pos.z);
        mesh.scale.setScalar(h); mesh.rotation.y = still ? 0 : s * 1.4;
        const whole = Math.min(1, Math.max(0, (camera.position.distanceTo(mesh.position) / h - NEAR) / (CLEAR - NEAR)));
        mesh.visible = whole > 0;
        mesh.children[0].material.opacity = SOLID * whole; mesh.children[1].material.opacity = BEHIND * whole;
    }
    return { show, hide, get mesh() { return mesh; } };
}
