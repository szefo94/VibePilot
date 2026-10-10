/**
 * The room's effective mode row, for every multiplayer module (src/mp).
 *
 *   curMode()             the MODES row the room plays by right now
 *   setCurrentMode(id)    the room switched to mode `id` (a rotation room's MODE message, plan 10); listeners are told
 *   onModeChange(fn)      fn(row, id) after every switch
 *   teamName(i)           team i's name in the current mode (a row's own teamNames, else TEAMS)
 *
 * Until the MODE message is wired the mode never switches: curMode() is the page's own row, MODES[net.mode]. Modules
 * written since Phase 4 read curMode() instead of MODES[net.mode], so a rotation room can switch them later without
 * touching them again. Nothing is read from `net` while this module loads — only when a function is called.
 */
import { MODES, TEAMS } from '../net/protocol.js';
import { net } from '../net/net.js';

let cur = null; // the mode a MODE message switched to; null: the page's own (written only by setCurrentMode)
const listeners = [];

/** The mode row in force: the switched-to mode, else the page's. */
export const curMode = () => MODES[cur ?? net.mode] ?? MODES[net.mode];

/** The room now plays mode `id` (a MODES key; anything else, or the mode already in force, is ignored). */
export function setCurrentMode(id) {
    if (!Object.hasOwn(MODES, id) || id === (cur ?? net.mode)) return;
    cur = id;
    for (const fn of listeners) fn(curMode(), id);
}

/** Call fn(row, id) whenever the room's mode switches. */
export function onModeChange(fn) { listeners.push(fn); }

/** Team i's name in the current mode. */
export const teamName = i => curMode().teamNames?.[i] ?? TEAMS[i]?.name ?? '';
