/**
 * How far the Toybox's story has come, in the browser's storage under a key of its own.
 *
 *   saga()          { at: the chapter to go on with, done: [ids], found: [ids of sides whose way was found], ended }
 *   reached()       the chapters that can be flown, in the order of the road
 *   guestsOf()      the sides that are done: who comes to supper · pieces(done)   the pieces of the music box that go with them
 *   finish(id)      its boss is beaten: the next chapter of the road is open, found or not
 *   go(id)          through a hidden way into that chapter (or chosen in the menu) · restart()
 */
import { storageGet, storageSet } from '../../core/storage.js';
import { MAIN, ORDER, ROUTE } from './route.js';

const KEY = 'vibepilot_toybox_story';
const ids = list => (Array.isArray(list) ? ORDER.filter(id => list.includes(id)) : []);
export function saga() {
    let raw = null;
    try { raw = JSON.parse(storageGet(KEY) ?? 'null'); } catch { /* damaged: from the beginning */ }
    const done = ids(raw?.done), found = ids(raw?.found), me = { at: raw?.at, done, found, ended: done.includes(MAIN.at(-1)) };
    if (!open(me).includes(me.at)) me.at = open(me).findLast(id => !ROUTE[id].side);
    return me;
}
const open = ({ done, found }) => ORDER.filter(id => id === MAIN[0] || done.includes(id) || found.includes(id) || done.some(d => ROUTE[d].next === id));
const keep = ({ at, done, found }) => storageSet(KEY, JSON.stringify({ at, done, found }));

export const reached = () => open(saga());
export const guestsOf = (done = saga().done) => done.filter(id => ROUTE[id].guest);
export const pieces = (done = saga().done) => done.map(id => ROUTE[id].gain).filter(Boolean);
export function finish(id) { const s = saga(); if (!s.done.includes(id)) s.done.push(id); s.at = ROUTE[id].next ?? id; keep(s); }
export function go(id) { const s = saga(); if (ROUTE[id].side && !s.found.includes(id)) s.found.push(id); s.at = id; keep(s); }
export const restart = () => keep({ at: MAIN[0], done: [], found: [] });
