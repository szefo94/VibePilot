/**
 * The best score on every map of the islands, one for Conquest and one for the Plot, kept in the browser by the map's seed.
 * (The best score of all maps is state._highScore.)
 *
 *   islandBest(seed, mode)               the best there, 0 before the first; mode: 'conquest' | 'plot'
 *   saveIslandBest(seed, mode, score)    keep `score` where it beats the best: → { record, before }
 *   bestMaps(n)                          the n maps with the highest scores: [{ seed, score }]
 *
 * Every page without a seed makes a new map, so only the MAX flown last are kept. Part of the start menu: nothing here loads
 * three.js. Anything malformed in storage reads as no result. tests/toybox.mjs checks it.
 */
import { storageGet, storageSet } from '../core/storage.js';

const KEY = 'vibepilot_island_bests', MAX = 200, MODES = ['conquest', 'plot'];
const whole = v => (Number.isSafeInteger(v) && v > 0 ? v : 0);

/** [[seed, conquest, plot]], the map flown last at the end (an object would sort its seeds). */
function load() {
    let raw = null;
    try { raw = JSON.parse(storageGet(KEY) ?? 'null'); } catch { /* damaged: start again */ }
    return Array.isArray(raw) ? raw.filter(e => Array.isArray(e) && whole(e[0])).map(e => [e[0], whole(e[1]), whole(e[2])]) : [];
}
export const islandBest = (seed, mode) => load().find(e => e[0] === seed)?.[1 + MODES.indexOf(mode)] ?? 0;

export function saveIslandBest(seed, mode, score) {
    const all = load(), i = all.findIndex(e => e[0] === seed), [entry] = i < 0 ? [[seed, 0, 0]] : all.splice(i, 1), at = 1 + MODES.indexOf(mode), before = entry[at];
    if (!whole(seed) || !whole(score)) return { record: false, before };
    entry[at] = Math.max(before, score);
    storageSet(KEY, JSON.stringify([...all, entry].slice(-MAX)));
    return { record: score > before, before };
}
export const bestMaps = n => load().map(([seed, a, b]) => ({ seed, score: Math.max(a, b) })).sort((a, b) => b.score - a.score).slice(0, n);
