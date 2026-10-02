/**
 * Per-room random numbers for the shared simulation.
 *
 *   mulberry32(seed)   a generator function returning floats in [0, 1), like Math.random
 *
 * Same algorithm and seed handling as the seeded Math.random of src/debug/seed-random.js (a classic script,
 * so it cannot import this module): seed 0 falls back to 1, and equal seeds give equal sequences. The server
 * gives each room its own generator; single-player keeps drawing from the seeded Math.random.
 */

/** A mulberry32 generator for `seed` (coerced to uint32; 0 → 1). */
export function mulberry32(seed) {
    let s = (seed >>> 0) || 1;
    return function () {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
