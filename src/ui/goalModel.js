/**
 * A child's picture of what is to be looked for (game/kids.js): the thing the task is about, cut out of the world and turning slowly on a
 * canvas: large on the card while time stands still, small beside the task in flight. No list of pictures behind it: the model is found at
 * the goal the pointer points to (player/copilot/brief.js), so a new place has its pictures without doing anything for them. Where
 * nothing of its own stands there (a field, a wall, only the ring that marks a spot), the card shows the spot itself, seen from close by.
 *   goalModel(canvas)   → { draw(brief, seconds, card): is there a picture? }   call it before the frame is drawn: it borrows the renderer
 *   _findModel(brief)   → { parts, key } or null, for probes
 * The parts are shown in plain lit materials of their own: those of the world carry fog, shadows and shader changes.
 */
import { renderer, scene } from '../core/scene.js';
import { offSeed } from '../core/offSeed.js';
import { plane } from '../player/plane.js';

const LARGEST = 110, OFF = 26;       // a model's radius at most · how far its middle may be from the goal
const LOOK_S = 1.5, TURN = 0.9;      // seconds between two looks at what the goal is · radians a second
const BACK = 0x17333d;
const NEAR_BY = 170, SWING = 0.5;     // the spot itself: from how far away, and how far to each side (radians)

const _box = new THREE.Box3(), _part = new THREE.Box3(), _s = new THREE.Sphere(), _m = new THREE.Matrix4(), _c = new THREE.Color();
const first = m => (Array.isArray(m) ? m[0] : m);
/** Something of a model: solid, or a ring to be flown through; not a glow, a trail or a shadow. */
const solid = o => o.isMesh && o.visible && !o.isInstancedMesh && !o.userData.noHit && !!o.geometry?.attributes?.position;
const ghost = o => { const m = first(o.material); return !m || m.isShaderMaterial || m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity < 0.35); };
function boxOf(o) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); return _part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); }
function partsOf(root) {
    const parts = [];
    root.traverseVisible(o => { if (solid(o) && !ghost(o)) parts.push({ geometry: o.geometry, material: first(o.material), matrix: o.matrixWorld.clone() }); });
    return parts;
}
function sphereOf(root) { _box.makeEmpty(); root.traverseVisible(o => { if (solid(o) && !ghost(o)) _box.union(boxOf(o)); }); return _box.isEmpty() ? null : _box.getBoundingSphere(_s); }

const isMark = root => { let mark = true; root.traverse(o => { if (o.isMesh && !first(o.material)?.isMeshBasicMaterial) mark = false; }); return mark; };
/** The model that stands at the goal: that of a unit, or the outermost group of the world that is about there and no larger than LARGEST. */
export function _findModel({ goal, units = [], boss = null } = {}) {
    if (!goal) return null;
    let best = null, score = Infinity;
    const offer = (root, parts, d, key) => { if (d < score && parts().length) { score = d; best = { parts: parts(), key, mark: isMark(root) }; } };
    for (const u of boss ? [...units, boss] : units) {
        const g = u?.group; if (!g?.isObject3D || g.position.distanceToSquared(goal) > 70 ** 2) continue;
        if (sphereOf(g)) offer(g, () => partsOf(g), g.position.distanceTo(goal) / 100, g.uuid);
    }
    if (best) return best;
    const visit = root => {
        for (const o of root.children) {
            if (!o.visible || o === plane) continue;
            if (o.isInstancedMesh) {
                if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
                for (let i = 0; i < Math.min(o.count, 400); i++) {
                    o.getMatrixAt(i, _m); _m.premultiply(o.matrixWorld); _s.copy(o.geometry.boundingSphere).applyMatrix4(_m); const d = _s.center.distanceTo(goal);
                    if (_s.radius < 2 || _s.radius > LARGEST || d > 12) continue;
                    const matrix = _m.clone(), color = o.instanceColor ? (o.getColorAt(i, _c), _c.clone()) : null;
                    offer(o, () => [{ geometry: o.geometry, material: first(o.material), matrix, color }], d / (_s.radius + 10), `${o.uuid} ${color?.getHexString() ?? ''}`);
                }
                continue;
            }
            const s = o.isMesh || o.children.length ? sphereOf(o) : null; if (!s) { if (o.children.length) visit(o); continue; }
            const r = s.radius, d = s.center.distanceTo(goal);
            if (d > r + OFF) { if (!o.isMesh) visit(o); continue; } // (instanced copies do not count in the size)
            if (r <= LARGEST && r > 1.5 && d < Math.max(OFF, r * 0.7)) offer(o, () => partsOf(o), d / (r + 10) + (isMark(o) ? 0.6 : 0), o.uuid); // (a mark is only a mark)
            else visit(o);
        }
    };
    visit(scene);
    return best;
}

export function goalModel(canvas) {
    const g = canvas.getContext('2d');
    let stage = null, eye = null, turn = null, key = '', until = 0, angle = 0, on = false, mark = false;
    const away = new THREE.Vector3();
    let spot = null; // made in build(), off the seed: a camera draws random numbers for its id, and the seeded world would shift
    function build() {
        spot = new THREE.PerspectiveCamera(42, 1, 1, 6000);
        stage = new THREE.Scene(); stage.background = new THREE.Color(BACK); eye = new THREE.PerspectiveCamera(30, 1, 0.1, 100); eye.position.set(0, 1.5, 5); eye.lookAt(0, 0, 0);
        const sun = new THREE.DirectionalLight(0xfff2d8, 0.62); sun.position.set(2, 4, 5);
        turn = new THREE.Group(); stage.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 0.6), sun, turn);
    }
    const paint = ({ material: m, geometry, color }) => new THREE.MeshLambertMaterial({ color: color ? color.clone().multiply(m.color ?? new THREE.Color(0xffffff)) : m.color ?? 0xffffff, map: m.map ?? null, vertexColors: m.vertexColors && !!geometry.attributes.color,
        emissive: m.isMeshBasicMaterial ? m.color : m.emissive ?? 0, emissiveMap: m.emissiveMap ?? null, emissiveIntensity: m.isMeshBasicMaterial ? 0.6 : m.emissiveIntensity ?? 1, side: m.side, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest });
    function put(found) {
        for (const o of turn.children) o.material.dispose(); // (the geometry is the world's)
        turn.clear(); _box.makeEmpty();
        for (const p of found.parts) {
            const o = new THREE.Mesh(p.geometry, paint(p)); o.matrixAutoUpdate = false; o.matrix.copy(p.matrix); turn.add(o);
            if (!p.geometry.boundingBox) p.geometry.computeBoundingBox(); _box.union(_part.copy(p.geometry.boundingBox).applyMatrix4(p.matrix));
        }
        _box.getBoundingSphere(_s); const k = 1.22 / _s.radius;
        _m.makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-_s.center.x, -_s.center.y, -_s.center.z));
        for (const o of turn.children) o.matrix.premultiply(_m);
    }
    /** From where the player is, a little above, swinging from side to side: that side is open. */
    function look(goal, s) {
        away.subVectors(plane.position, goal).setY(0); if (away.lengthSq() < 1) away.set(0, 0, 1);
        const far = Math.min(NEAR_BY, Math.max(90, away.length() * 0.8)), a = Math.atan2(away.x, away.z) + Math.sin(s) * SWING;
        spot.position.set(goal.x + Math.sin(a) * far, goal.y + far * 0.42, goal.z + Math.cos(a) * far); spot.lookAt(goal); spot.updateMatrixWorld();
        return spot;
    }
    function render(what, eye) {
        const ratio = renderer.getPixelRatio(), full = renderer.domElement, px = Math.min(canvas.width, full.width, full.height), size = px / ratio;
        renderer.setViewport(0, 0, size, size); renderer.setScissor(0, 0, size, size); renderer.setScissorTest(true);
        const shadows = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
        renderer.render(what, eye);
        renderer.shadowMap.autoUpdate = shadows; renderer.setScissorTest(false); renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
        g.drawImage(full, 0, full.height - px, px, px, 0, 0, canvas.width, canvas.height);
    }
    return {
        draw(brief, s, card) {
            until -= s; angle += s * TURN;
            if (!brief?.goal) { key = ''; return on = false; }
            offSeed(() => {
                if (!stage) build();
                if (until <= 0 || !key.startsWith(brief.key)) {
                    until = LOOK_S; const found = _findModel(brief), next = `${brief.key} ${found?.key ?? ''}`;
                    if (next !== key) { key = next; on = !!found; mark = !!found?.mark; if (found) put(found); }
                }
                if (card && (!on || mark)) { // (the cone over the goal is as large as the player needs it, and would fill a picture from close by)
                    const cones = scene.children.filter(o => o.name === 'target-cone' && o.visible);
                    for (const o of cones) o.visible = false;
                    render(scene, look(brief.goal, angle));
                    for (const o of cones) o.visible = true;
                }
                else if (on) { turn.rotation.y = angle; render(stage, eye); }
            });
            return on || card;
        },
    };
}
