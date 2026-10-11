/**
 * The room's effective mode row, for every multiplayer module (src/mp).
 *
 *   curMode()             the MODES row the room plays by right now
 *   setCurrentMode(id)    the room switched to mode `id` (tests and plan-01 callers; a real switch is the server's MODE message)
 *   onModeChange(fn)      fn(row, id) after every switch — the MODE message of a rotation room (a one-step rotation's new
 *                         match, which keeps its mode, is announced too: the per-mode state starts afresh each time)
 *   teamName(i)           team i's name in the current mode (a row's own teamNames, else TEAMS)
 *
 * net.js is the single owner of `net.cur` — the mode of the step in force, set by WELCOME and by MODE, null in a room that
 * does not rotate — and has stored it, with the teams, the arena and the rules, before it emits MODE. This module only reads
 * it, so there is no module-level mode variable here and nothing is read from `net` while the module loads: curMode() is
 * `MODES[net.cur ?? net.mode]` whenever it is called. Its own MODE listener (registered first, at load) fans the switch out
 * to onModeChange's listeners (ctf.js, waveHud.js, careerLink.js, …) before any module's own MODE handler runs.
 * Import direction: this file imports ../net/protocol.js and ../net/net.js; nothing under src/net imports it back (a cycle
 * would run this body while `net` is still in its temporal dead zone).
 *
 * A page opened in a rotation room starts every module once, from the rotation row (MODES.rotation, the superset: teams,
 * server bots, a match, an arena); each module then asks curMode() for what it needs at the moment.
 */
import { MODES, MSG, TEAMS } from '../net/protocol.js';
import { net, onNet } from '../net/net.js';

const listeners = [];

/** The mode row in force: the step's (a rotation room), else the page's. */
export const curMode = () => MODES[net.cur ?? net.mode] ?? MODES[net.mode];

function notify(id) { for (const fn of listeners) fn(curMode(), id); }

/** The room now plays mode `id` (a MODES key; anything else, or the mode already in force, is ignored). net.cur is stored here, as net.js would. */
export function setCurrentMode(id) {
    if (!Object.hasOwn(MODES, id) || id === (net.cur ?? net.mode)) return;
    net.cur = id;
    notify(id);
}

/** Call fn(row, id) whenever the room's mode switches. */
export function onModeChange(fn) { listeners.push(fn); }

// net.js has dropped a bad MODE before this runs, and has stored the new step: the listeners read the new state
onNet(MSG.MODE, m => notify(m.cur));

/** Team i's name in the current mode. */
export const teamName = i => curMode().teamNames?.[i] ?? TEAMS[i]?.name ?? '';
