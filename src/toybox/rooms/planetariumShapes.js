/**
 * The shapes the planetarium is put together from, as fine as the graphics level asks for. On "low" round things have less than half of their corners,
 * padded ones become plain boxes with bevelled edges, and what is small is left out (`rich`, `fine`).
 *
 *   rich, fine             not "low": small things are worth drawing; "high": even the smallest
 *   n(k)                   so many of k corners as the level allows, at least 5
 *   ball, cushion, cyl, lathe, hoop, rod, cone      spheres, padded boxes, cylinders, turned shapes, tori, bent rods, cones
 *   ringOf(k, fn), both(fn)      lists: fn(angle, i) k times round; fn(−1), fn(1)
 * Nothing three.js is built when this module loads.
 */
import { quality } from '../../core/quality.js';
import { block, cushion as padded, tube } from '../../world/roomKit.js';

const level = quality().name, N = { high: 1, medium: 0.7 }[level] ?? 0.45, TAU = Math.PI * 2;
export const rich = level !== 'low', fine = level === 'high';
export const n = k => Math.max(5, Math.round(k * N));
export const ball = (r, k = 14) => { const w = n(Math.min(k, 7 + r * 0.8)); return new THREE.SphereGeometry(r, w, Math.max(4, Math.round(w * 0.7))); };
export const cushion = (w, h, d, r = 6, puff = 0) => (!rich || (r <= 3 && !puff) ? block(w, h, d) : padded(w, h, d, r, puff));
export const cyl = (a, b, h, k = 16, open = false) => new THREE.CylinderGeometry(a, b, h, n(k), 1, open);
export const lathe = (points, k = 26) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-3), y)), n(k));
export const hoop = (r, q, a = 7, b = 30, arc = TAU) => new THREE.TorusGeometry(r, q, n(a), n(b), arc);
export const cone = (r, h, k = 12) => new THREE.ConeGeometry(r, h, n(k));
export const rod = (points, r, k = 12, sides = 7) => tube(points, r, n(k), n(sides));
export const ringOf = (k, fn) => Array.from({ length: k }, (_, i) => fn(i / k * TAU, i));
export const both = fn => [fn(-1), fn(1)];
