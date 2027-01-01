/**
 * The pilot's choice on whatever is flown or driven (career/garage.js has the machines, ui/garage.js the choosing): a paint in place
 * of its factory colours, an emblem on a badge, one thing to carry along. Looks only.
 *
 *   dress(model, id, look)   put look = { paint, decal, extra } on a model of the machine `id`, instead of what it wore before.
 *                            An empty look gives the factory's back. The jet's paint and emblem: player/paint.js
 *   lookOf(id)               what the career has for it
 *   dressPlayer()            what is flown now, once more: the Hangar has changed something
 *
 * A model's colours are in its corners (core/meshkit.js, core/skins.js), so a paint is the same geometry with other colours: made
 * once for a geometry and a paint and never disposed, for it shares all else with the original, which other models may show.
 */
import { COSMETICS } from '../career/catalog.js';
import { careerView } from '../career/career.js';
import { machine } from '../career/garage.js';
import { offSeed } from '../core/offSeed.js';
import { markShared } from '../core/utils.js';
import { onHook } from '../game/hooks.js';
import { worldLoaded } from '../game/worldLoad.js';
import { state } from '../state.js';
import { craft, onCraft } from './craft.js';
import { badgeMesh } from './paint.js';
import { plane } from './plane.js';
import { prop, stepProps } from './props.js';
import { skyPaint } from './skyPaint.js';
import { modelOf, onBoard, vehicle } from './vehicle.js';

const NEAR = 3 / 255; // colours are kept in bytes in some models
const factory = new WeakMap(), painted = new WeakMap(); // painted geometry → its original; original → { paint: geometry }
const light = c => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;

/** For a machine and a palette: [[factory colour, new colour] …]; darker shades of the factory's come out darker by as much. */
function swaps(m, palette) {
    return [[m.body, palette[0]], [m.trim, palette[2]]].flatMap(([from, to]) => from.map(hex => {
        const was = new THREE.Color(hex), k = Math.min(1.5, Math.max(0.3, light(was) / light(new THREE.Color(from[0]))));
        return [was, new THREE.Color(to).multiplyScalar(k)];
    }));
}
function repaint(geo, m, paint) {
    const made = painted.get(geo) ?? {}, key = `${m.id}.${paint.id}`;
    painted.set(geo, made);
    return made[key] ??= offSeed(() => {
        const col = geo.attributes.color.clone(), list = swaps(m, paint.palette);
        for (let i = 0; i < col.count; i++) {
            const r = col.getX(i), g = col.getY(i), b = col.getZ(i), hit = list.find(([c]) => Math.abs(c.r - r) < NEAR && Math.abs(c.g - g) < NEAR && Math.abs(c.b - b) < NEAR);
            if (hit) col.setXYZ(i, Math.min(1, hit[1].r), Math.min(1, hit[1].g), Math.min(1, hit[1].b));
        }
        const out = new THREE.BufferGeometry();
        for (const [name, a] of Object.entries(geo.attributes)) out.setAttribute(name, name === 'color' ? col : a);
        out.setIndex(geo.index); out.groups = geo.groups; out.userData = geo.userData;
        out.boundingBox = geo.boundingBox; out.boundingSphere = geo.boundingSphere;
        factory.set(out, geo);
        return markShared(out);
    });
}

/** Where `carrier` stands in the machine's own frame, its turning left out: { at, scale }. */
function rest(carrier, model) {
    const at = new THREE.Vector3(); let scale = 1;
    for (let o = carrier; ; o = o.parent) { at.multiplyScalar(o.scale.x).add(o.position); scale *= o.scale.x; if (o === model) return { at, scale }; }
}
function put(o, carrier, { at, scale }, [x, y, z], s, yaw) {
    o.position.set(x, y, z).sub(at).divideScalar(scale); o.scale.setScalar(s / scale); o.rotation.y = yaw * Math.PI / 180;
    carrier.add(o);
}

export function dress(model, id, look = {}) {
    const m = machine(id);
    if (!m) return;
    const paint = COSMETICS.paint.find(o => o.id === look.paint), old = [];
    model.traverse(o => {
        if (o.name === 'worn') { old.push(o); return; }
        if (!o.isMesh || o.name === 'sky' || o.isInstancedMesh || !m.body.length || !o.geometry.attributes.color) return;
        const own = factory.get(o.geometry) ?? o.geometry;
        o.geometry = paint?.palette && paint !== COSMETICS.paint[0] ? repaint(own, m, paint) : own;
        skyPaint(o, paint);
    });
    for (const o of old) o.removeFromParent();
    const extra = m.extras.find(e => e.id === look.extra), badge = m.badges.length && look.decal && look.decal !== 'none';
    if (!extra && !badge) return;
    offSeed(() => {
        const carrier = model.children[m.on] ?? model, frame = id === 'jet' ? { at: new THREE.Vector3(), scale: 1 } : rest(carrier, model);
        const wear = (o, ...where) => { if (!o) return; o.name = 'worn'; put(o, carrier, frame, ...where); };
        if (extra) wear(prop(extra.prop), extra.at, extra.s, extra.ry);
        if (badge) for (const [x, y, z, r, yaw] of m.badges) wear(badgeMesh(look.decal), [x, y, z], r, yaw);
    });
}

export const lookOf = id => careerView().garage.looks[id] ?? {};

// --- The player's own ---
let worn = null; // the group of what turns and sways on it
function own(model, id) {
    dress(model, id, lookOf(id));
    worn = null; model.traverse(o => { if (o.name === 'worn' && o.isGroup) worn = o; });
}
export function dressPlayer() {
    const v = vehicle();
    if (v) own(modelOf(v), v.id);
    else if (craft.now) own(craft.now.group, craft.now.id);
    else own(plane, 'jet');
}
onBoard(dressPlayer); onCraft(dressPlayer);
onHook('worldReady', () => requestAnimationFrame(dressPlayer)); // (after every other listener, as paint.js)
onHook('looksChanged', () => { if (worldLoaded()) dressPlayer(); });
onHook('frame', () => { if (worn && !state.isPaused) stepProps(worn, performance.now() / 1000); });
