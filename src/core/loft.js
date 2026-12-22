/**
 * Smooth modelling: skins stretched over cross-sections, for models that need curves (core/meshkit.js is the faceted kit).
 * Every function returns an indexed geometry with smooth normals; sharp edges are made by using separate skins.
 */

/** A smooth curve through [t, v] points that never overshoots them (monotone cubic); t in ascending order. */
export function curve(points) {
    const n = points.length, slope = [], m = [];
    for (let i = 0; i < n - 1; i++) slope.push((points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]));
    for (let i = 0; i < n; i++) {
        const a = slope[Math.max(0, i - 1)], b = slope[Math.min(n - 2, i)];
        m.push(a * b <= 0 ? 0 : (2 * a * b) / (a + b));
    }
    return t => {
        if (t <= points[0][0]) return points[0][1];
        if (t >= points[n - 1][0]) return points[n - 1][1];
        let i = 0;
        while (t > points[i + 1][0]) i++;
        const h = points[i + 1][0] - points[i][0], u = (t - points[i][0]) / h, u2 = u * u, u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * points[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * points[i + 1][1] + (u3 - u2) * h * m[i + 1];
    };
}

/**
 * A skin over rings of points (arrays of [x, y, z], all the same length). `closed` joins each ring's end to its start.
 * Rings that run anticlockwise seen from the front (ringZ) and follow each other to the back face outward; `flip` turns the skin inside out.
 */
export function skin(rings, { closed = true, flip = false } = {}) {
    const n = rings[0].length, pos = rings.flat(2), index = [];
    for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < (closed ? n : n - 1); k++) {
        const a = r * n + k, b = r * n + (k + 1) % n, c = a + n, d = b + n;
        if (flip) index.push(a, b, c, b, d, c); else index.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    g.userData.around = closed ? n : n - 1; // faces per ring: two triangles each, in order (entities/fighterModel.js paints by them)
    return g;
}

/** A flat cap over one ring: it closes the back of a body, or with `flip` the front. */
export function cap(ring, flip = false) {
    const c = [0, 1, 2].map(i => ring.reduce((s, p) => s + p[i], 0) / ring.length);
    return skin([ring, ring.map(() => c)], { flip });
}

/**
 * A ring round the Z axis: a superellipse from `bottom` to `top`, half as wide as 2·`w`. `n` 2 is an ellipse, larger
 * is squarer. `rake` leans it: z moves by that much per unit of height.
 */
export function ringZ(z, { x = 0, w, top, bottom, n = 2, rake = 0 }, seg) {
    const cy = (top + bottom) / 2, h = (top - bottom) / 2, soft = v => Math.sign(v) * Math.abs(v) ** (2 / n);
    return Array.from({ length: seg }, (_, k) => {
        const a = (k / seg) * Math.PI * 2, y = h * soft(Math.sin(a));
        return [x + w * soft(Math.cos(a)), cy + y, z + rake * y];
    });
}

/** A body along Z from stations { z, w, top, bottom, n?, x?, rake? } (z descending: nose first), smoothed into `rings` rings. */
export function body(stations, { seg = 24, rings = 32, x = 0, flip = false } = {}) {
    const asc = [...stations].reverse(), first = stations[0].z, last = asc[0].z;
    const get = (key, def) => curve(asc.map(s => [s.z, s[key] ?? def]));
    const w = get('w'), top = get('top'), bottom = get('bottom'), n = get('n', 2), rake = get('rake', 0);
    // rings where the stations are, evenly many between them, so every station's shape is met exactly
    const zs = [];
    for (let i = 0; i < stations.length - 1; i++) {
        const a = stations[i].z, b = stations[i + 1].z, k = Math.max(1, Math.round((rings * (a - b)) / (first - last)));
        for (let j = 0; j < k; j++) zs.push(a + ((b - a) * j) / k);
    }
    zs.push(last);
    return skin(zs.map(z => ringZ(z, { x, w: w(z), top: top(z), bottom: bottom(z), n: n(z), rake: rake(z) }, seg)), { flip });
}

// Airfoil: chord position (0 leading edge … 1 trailing edge) → half thickness (0…1)
const FOIL = [[0, 0], [0.012, 0.3], [0.05, 0.58], [0.14, 0.85], [0.32, 1], [0.55, 0.86], [0.78, 0.5], [1, 0.05]];
/**
 * A wing, fin or tailplane from sections { at, lead, trail, thick, lift? } along its span: `at` along +X, the chord along
 * Z, `thick` the greatest thickness, `lift` its height. The last section is closed.
 */
export function foil(sections) {
    const ring = ({ at, lead, trail, thick, lift = 0 }) => {
        const p = (c, h) => [at, lift + (h * thick) / 2, lead + (trail - lead) * c];
        return [...FOIL.map(([c, h]) => p(c, h)), ...FOIL.slice(1).reverse().map(([c, h]) => p(c, -h))];
    };
    const rings = sections.map(ring);
    return [skin(rings), cap(rings[rings.length - 1])];
}
