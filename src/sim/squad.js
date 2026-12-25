/**
 * A squad and its catapult as numbers: no scene, no input, no three.js (tests/squad.mjs).
 *
 *   SLOTS                      where the eight march, [x, z] in the catapult's own frame; +z is ahead of her
 *   place(t, [x, z])           such a place in the world, for a ride { x, z, heading }
 *   walk(m, x, z, pace, dt)    m { x, z } towards there, never past it → how far it still is
 *   apart(men, r)              nobody stands in anybody else
 *   winds(n)                   how many frames the catapult takes to be wound up with n men at it
 *   flight(d), arc(d)          how long a throw over d takes, and how high it goes
 *   onPlate(plate, r, a, t)    where something on a turning plate { x, z, angle, spin } will be in t frames
 */
export const SLOTS = Object.freeze([[-30, 26], [30, 26], [-32, 0], [32, 0], [-30, -26], [30, -26], [-12, -46], [12, -46]].map(Object.freeze));
export const WIND = Object.freeze({ alone: 190, each: 13 });
export const winds = n => WIND.alone - WIND.each * Math.max(0, Math.min(SLOTS.length, n));
export const flight = d => 30 + d * 0.085, arc = d => 34 + d * 0.2;

export function place(t, [x, z]) { const s = Math.sin(t.heading), c = Math.cos(t.heading); return { x: t.x + x * c + z * s, z: t.z - x * s + z * c }; }
export function walk(m, x, z, pace, dt) {
    const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz); if (d < 1e-6) return 0;
    const k = Math.min(1, pace * dt / d); m.x += dx * k; m.z += dz * k; return d * (1 - k);
}
export function apart(men, r) {
    for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) {
        const a = men[i], b = men[j]; let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= r) continue;
        if (d < 1e-3) { dx = Math.sin(i * 2.4 + j); dz = Math.cos(i * 2.4 + j); d = 1; } const k = (r - Math.min(d, r)) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k;
    }
}
export function onPlate(plate, r, a, t = 0) { const q = plate.angle + a + plate.spin * t; return { x: plate.x + Math.sin(q) * r, z: plate.z + Math.cos(q) * r }; }
