/**
 * Randomness that must not touch the seeded map.
 *
 * Math.random is one seeded stream (debug/seed-random.js), and every page on a map must draw the same numbers from it
 * in the same order: multiplayer clients build the same islands that way. three.js draws from it as well — each
 * Object3D, geometry, material and texture takes a uuid — so a purely visual object created while a page loads would
 * move every base that is placed after it.
 *
 *   offSeed(fn)   run `fn` with Math.random on a private stream: build visual-only three.js objects in here
 *   holdSeed()   the same until the function it returns is called: the world waits behind the start menu (game/worldLoad.js)
 *   fxRandom()    a number 0…1 from that private stream: particles, shake, flicker
 */
let s = (window.__vpSeed ?? 1) ^ 0x5bd1e995;
export function fxRandom() { // mulberry32, like the map's own stream
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const fxRange = (min, max) => min + (max - min) * fxRandom();

export function offSeed(fn) {
    const seeded = Math.random;
    Math.random = fxRandom;
    try { return fn(); } finally { Math.random = seeded; }
}
export function holdSeed() {
    const seeded = Math.random;
    Math.random = fxRandom;
    return () => { Math.random = seeded; };
}
/** What stands in for `n` three.js objects that used to be made on the seeded stream: takes the four draws each of their uuids took. */
export function keepDraws(n) { for (let i = 0; i < n * 4; i++) Math.random(); }
