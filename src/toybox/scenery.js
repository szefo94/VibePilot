/**
 * The moving pieces of a Toybox map (the playground's swings and riders). What a place looks like is in rooms/.
 *
 *   placeMovers(map, t)      stand the pieces where they are `t` seconds into the mission
 *   moverHit(map, t, p, r)   is a sphere of radius r at p touching one of them?
 *
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../config.js';

const F = groundLevel, TAU = Math.PI * 2;

// --- Moving pieces ---
const swingAt = (m, t) => m.swing * Math.sin(t / m.period * TAU + m.phase);
const roundAt = (m, t) => t / m.period * TAU + (m.turned ?? 0); // `turned`: what the wasp queen's fight has spun it by
export function placeMovers(map, t) {
    for (const m of map.movers ?? []) if (m.mesh) { if (m.kind === 'swing') m.mesh.rotation.x = -swingAt(m, t); else m.mesh.rotation.y = roundAt(m, t); }
}
export function moverHit(map, t, p, r) {
    for (const m of map.movers ?? []) {
        if (m.kind === 'swing') { // the seat; its thin ropes forgive
            const a = swingAt(m, t), dx = Math.abs(p.x - m.x) - 28, dy = p.y - (F + m.top - m.length * Math.cos(a)), dz = p.z - (m.z + m.length * Math.sin(a));
            if (Math.max(0, dx) ** 2 + dy ** 2 + Math.max(0, Math.abs(dz) - 12) ** 2 < (r + 5) ** 2) return true;
        } else for (let i = 0; i < m.n; i++) {
            const a = roundAt(m, t) + i / m.n * TAU, dx = p.x - m.x - Math.sin(a) * m.r, dy = p.y - F - m.y - 6, dz = p.z - m.z - Math.cos(a) * m.r;
            if (dx * dx + dy * dy + dz * dz < (r + 24) ** 2) return true;
        }
    }
    return false;
}
