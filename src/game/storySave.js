/**
 * Where the pilot is in the Plot, kept in the browser: the story has ten chapters, more than one flight.
 *   chapter  the chapter to fly next (index into ARCS) · best  the furthest one reached (0-based) · act  the round (1, 2 …)
 * A chapter always starts from its first quest. Anything malformed in storage reads as a new story.
 */
import { storageGet, storageSet } from '../core/storage.js';
import { ARCS } from './questData.js';

const KEY = 'vibepilot_story', LAST = ARCS.length - 1;
const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : lo);

export function loadStory() {
    let s = null;
    try { s = JSON.parse(storageGet(KEY) || 'null'); } catch { /* a new story */ }
    const act = int(s?.act, 1, 99), best = act > 1 ? LAST : int(s?.best, 0, LAST);
    return { chapter: Math.min(best, int(s?.chapter, 0, LAST)), best, act };
}
export function saveStory({ chapter, act }) {
    const best = act > 1 ? LAST : Math.max(loadStory().best, chapter);
    storageSet(KEY, JSON.stringify({ chapter, best, act }));
}

let follow = null;
/** game/quests.js, once the game is there: a chosen chapter is its business (fn: chapter → was it taken?). */
export function followChapter(fn) { follow = fn; }
/** The start menu: fly chapter `n` next, one already reached. */
export function pickChapter(n) {
    if (follow) return follow(n);
    const { best, act } = loadStory();
    if (!Number.isInteger(n) || n < 0 || n > best) return false;
    saveStory({ chapter: n, act });
    return true;
}
