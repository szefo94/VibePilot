/**
 * How the things of the tasks and the bosses who take turns are put together (waresLook.js, rivalLooks.js): parts of the look kit (core/skins.js) that
 * may also wear a picture of warePaint.js.
 *
 *   parts(finish, ...list)   p(geometry, colour, x, y, z, t) as in models.js → parts for core/skins.js look(). Besides its place, `t` may say
 *                            `finish`   of this part, if not the usual one (or FINISHES for its colour)
 *                            `pic`      a picture, and `lay`, how it lies: 'uv' (default for labels: as the shape has it), 'x' 'y' 'z' (flat, seen
 *                                       from that side), 'grain' (default for surfaces: at its own scale, its v along the longest side)
 *   worn(mesh, parts, …)     see wares.js: a mesh is drawn as the baked look and wears the sheet
 *   band(r0, r1, h, pic, …)  a label round a tin, `k` times round, its middle to +z · card(w, h, pic, …) a flat picture facing +z
 *   eyes, curve, dome, gem …     shapes that come back
 * A colour is as it is named, and darker on the underside. Nothing three.js is built when this module loads.
 */
import { CHROME, LAMP, MATT, METAL, P, PLAIN, PLASTIC, look, newLookMaterial, smooth } from '../core/skins.js';
import { offSeed } from '../core/offSeed.js';
import { model, p } from './models.js';
import { raw } from './rooms/lookKit.js';
import { ball, cyl, lathe, n, rich } from './rooms/planetariumShapes.js';
import { SURFACES, region, sheet, whiteSpot } from './warePaint.js';

export const TAU = Math.PI * 2, lie = { rx: Math.PI / 2 }, side = { rz: Math.PI / 2 };
export const STEEL = 0xaab3ba, BRASS = 0xc89a46, GOLD = 0xdcaf4e, DARK = 0x2b2c33, RUBBER = 0x26272b, WHITE = 0xf1ece0;
const FINISHES = new Map([[STEEL, CHROME], [BRASS, [0.55, 0.28, 0, 1, 0, 0]], [GOLD, [0.55, 0.28, 0, 1, 0, 0]], [RUBBER, MATT]]);
export const mixed = (a, b, t) => raw(a).lerp(raw(b), Math.max(0, Math.min(1, t)));
/** A colour that depends on the place: fn([x, y, z], [nx, ny, nz]) → THREE.Color. */
export const tinted = fn => smooth((q, m) => fn(q, m).multiplyScalar(0.84 + 0.08 * (1 + m[1])));
const even = hex => { const c = raw(hex), out = new THREE.Color(); return smooth((q, m) => out.copy(c).multiplyScalar(0.84 + 0.08 * (1 + m[1]))); };

let turn = 0;
/** Lay a picture of the sheet on a shape. */
function dress(geo, pic, lay = SURFACES[pic] ? 'grain' : 'uv') {
    const [u0, v0, w, h] = region(pic), g = geo.index ? geo.toNonIndexed() : geo, q = g.attributes.position, uv = new Float32Array(q.count * 2); g.userData = { ...geo.userData, pic: true };
    if (g !== geo) geo.dispose();
    g.computeBoundingBox(); const { min, max } = g.boundingBox, lo = min.toArray(), ext = [max.x - lo[0], max.y - lo[1], max.z - lo[2]].map(e => Math.max(e, 1e-3));
    const put = (i, a, b) => { uv[i * 2] = u0 + Math.max(0, Math.min(1, a)) * w; uv[i * 2 + 1] = v0 + Math.max(0, Math.min(1, b)) * h; };
    if (lay === 'uv') { const old = g.attributes.uv; for (let i = 0; i < q.count; i++) put(i, old.getX(i), old.getY(i)); }
    else if (lay === 'grain') { // a surface is never repeated, or its edge would show: a longer thing gets it larger
        const long = ext.indexOf(Math.max(...ext)), size = Math.max(SURFACES[pic], ext[long]), at = (i, k) => (q.getComponent(i, k) - lo[k]) / size, slack = k => 1 - ext[k] / size; turn = (turn + 0.377) % 1;
        for (let i = 0; i < q.count; i += 3) {
            const e = [0, 1, 2].map(k => q.getComponent(i + 1, k) - q.getComponent(i, k)), f = [0, 1, 2].map(k => q.getComponent(i + 2, k) - q.getComponent(i, k)), m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]].map(Math.abs), flat = m.indexOf(Math.max(...m));
            let [a, b] = [[1, 2], [0, 2], [0, 1]][flat]; if (a === long) [a, b] = [b, a];
            for (let k = i; k < i + 3; k++) put(k, at(k, a) + slack(a) * turn, at(k, b) + slack(b) * ((turn * 1.7) % 1));
        }
    } else for (let i = 0; i < q.count; i++) { const [x, y, z] = [0, 1, 2].map(k => (q.getComponent(i, k) - lo[k]) / ext[k]); if (lay === 'z') put(i, x, y); else if (lay === 'y') put(i, x, 1 - z); else put(i, 1 - z, y); }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
}
export function parts(usual, ...list) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    return list.flat(Infinity).filter(Boolean).map(({ geo, color, t }) => {
        const g = t.pic ? dress(geo, t.pic, t.lay) : geo;
        g.applyMatrix4(m.compose(new THREE.Vector3(t.x ?? 0, t.y ?? 0, t.z ?? 0), q.setFromEuler(e.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, t.order ?? 'XYZ')), new THREE.Vector3(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1)));
        return P(g, typeof color === 'number' ? even(color) : color, t.finish ?? FINISHES.get(color) ?? usual);
    });
}
/** A mesh hit by the parts of `hull` (null: by nothing) and drawn as those of `drawn()`, sheet and all. */
export function worn(key, hull, drawn, { emissive = 0, side: faces = THREE.FrontSide, tile = 40 } = {}) {
    const draw = () => look(drawn(), { tile, sheet: whiteSpot() }), m = hull ? model(key, hull, () => offSeed(draw)) : offSeed(() => model(key, () => [p(new THREE.OctahedronGeometry(1), WHITE)], draw)); // a seeded map stays as it was
    m.material.dispose(); m.material = offSeed(() => newLookMaterial({ map: sheet(), side: faces, alphaTest: 0.5 })); m.material.emissive.set(emissive);
    if (!hull) m.userData.noHit = true;
    return m;
}

// --- Shapes ---
export const band = (r0, r1, h, pic, x, y, z, { k = 2, color = 0xffffff, from = 0, ...t } = {}) => Array.from({ length: k }, (_, i) => p(new THREE.CylinderGeometry(r0, r1, h, Math.max(4, Math.round(n(32) / k)), 1, true, from + (i - 0.5) * TAU / k, TAU / k), color, x, y, z, { pic, finish: PLASTIC, ...t }));
export const card = (w, h, pic, x, y, z, t = {}) => p(new THREE.PlaneGeometry(w, h), t.color ?? 0xffffff, x, y, z, { pic, finish: PLAIN, ...t });
/** The smooth line through [[r, y] …], `k` points to each piece. */
export const curve = (points, k = 4) => { const s = new THREE.SplineCurve(points.map(q => new THREE.Vector2(...q))), N = (points.length - 1) * (rich ? k : Math.max(1, Math.round(k / 2))); return Array.from({ length: N + 1 }, (_, i) => { const q = s.getPoint(i / N); return [Math.max(0, q.x), q.y]; }); };
export const spun = (points, k = 28, fine = 4) => lathe(curve(points[0][1] > points.at(-1)[1] ? [...points].reverse() : points, fine), k);
/** A turned shape with corners, from either end. */
export const cut = (points, k = 28) => lathe(points[0][1] > points.at(-1)[1] ? [...points].reverse() : points, k);
export const dome = (r, k = 20, part = 0.5) => new THREE.SphereGeometry(r, n(k), n(k * 0.5), 0, TAU, 0, Math.PI * part);
/** Something flat cut out of a plan [[x, y] …], `d` thick along z, its edges bevelled by `b`. `holes`: plans too. */
export function plan(points, d, b = 0.5, holes = []) {
    const s = new THREE.Shape(points.map(q => new THREE.Vector2(...q))); for (const q of holes) s.holes.push(new THREE.Path(q.map(v => new THREE.Vector2(...v))));
    return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: rich ? 2 : 1 }).translate(0, 0, b - d / 2);
}
/** An eye of glass looking along +z: [x, y, z] its middle, `to` a push of the pupil. */
export const eye = (x, y, z, r, { iris = 0x6a4426, to = [0, 0], white = WHITE } = {}) => [p(ball(r, 18), white, x, y, z, { finish: CHROME_EYE }), p(ball(r * 0.64, 14), iris, x + to[0] * r, y + to[1] * r, z + r * 0.5, { finish: CHROME_EYE, sz: 0.9 }), p(ball(r * 0.42, 12), 0x141318, x + to[0] * r * 1.1, y + to[1] * r * 1.1, z + r * 0.76, { finish: CHROME_EYE }), p(ball(r * 0.15, 6), 0xffffff, x + to[0] * r - r * 0.2, y + to[1] * r + r * 0.26, z + r * 1.1, { finish: LAMP })];
const CHROME_EYE = [0.5, 0.12, 0, 1, 0, 0];
/** A wheel about the x axis, `w` wide: a tyre with a tread, a dished rim, spokes, a nut. */
export function wheel(r, w, rim, { spokes = 5, x = 0, y = 0, z = 0, lugs = 14 } = {}) {
    const q = r * 0.64, h = w / 2, out = [p(cut([[q, -h], [r * 0.9, -h], [r, -h * 0.7], [r, h * 0.7], [r * 0.9, h], [q, h], [q, -h]], 26), RUBBER, x, y, z, side), p(cyl(q, q, w * 0.66, 20), rim, x, y, z, side)];
    for (const s of [-1, 1]) {
        out.push(p(new THREE.TorusGeometry(q * 0.96, r * 0.07, rich ? 6 : 4, n(24)), STEEL, x + s * h * 0.86, y, z, { ry: TAU / 4 }), p(ball(r * 0.17, 8), STEEL, x + s * h * 0.84, y, z));
        if (rich) for (let i = 0; i < spokes; i++) out.push(p(new THREE.BoxGeometry(w * 0.12, q * 0.94, r * 0.17), WHITE, x + s * h * 0.72, y + Math.cos(i / spokes * TAU) * q * 0.48, z + Math.sin(i / spokes * TAU) * q * 0.48, { rx: i / spokes * TAU }));
    }
    if (rich) for (let i = 0; i < lugs; i++) out.push(p(new THREE.BoxGeometry(w * 0.9, r * 0.1, r * 0.17), RUBBER, x, y + Math.cos(i / lugs * TAU) * r, z + Math.sin(i / lugs * TAU) * r, { rx: i / lugs * TAU }));
    return out;
}
export { CHROME, LAMP, MATT, METAL, PLAIN, PLASTIC };
