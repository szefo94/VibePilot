/** noise(x, y): smooth repeatable noise, 0 … 1. Pure, so that a map's data can have hills (toybox/rooms/raidMap.js). */
const dot = (i, j) => { const n = Math.imul(i * 374761393 + j * 668265263 | 0, 1274126177); return ((n ^ (n >>> 13)) >>> 0) % 4096 / 4095; };
const mix = (a, b, t) => a + (b - a) * t;
export function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), e = t => t * t * (3 - 2 * t), u = e(x - i), v = e(y - j);
    return mix(mix(dot(i, j), dot(i + 1, j), u), mix(dot(i, j + 1), dot(i + 1, j + 1), u), v);
}
