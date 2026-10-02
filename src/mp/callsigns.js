/**
 * Random dogfighter callsigns ("Ghost Hornet", "Crimson Baron"…) for players who haven't picked one.
 * Every combination fits the 16-character name limit.
 */
import { storageGet, storageSet } from '../core/storage.js';
import { CALLSIGN_FIRST, CALLSIGN_SECOND } from '../net/callsigns.js'; // one word list for players and the server's bots

const KEY = 'vibepilot_mp_name';

// crypto, not Math.random: the game seeds Math.random with the map, so every player on a map would get the same name
const pick = list => list[crypto.getRandomValues(new Uint32Array(1))[0] % list.length];
export const randomCallsign = () => `${pick(CALLSIGN_FIRST)} ${pick(CALLSIGN_SECOND)}`;

export const savedCallsign = () => storageGet(KEY);
export const saveCallsign = name => storageSet(KEY, name);

/** The remembered callsign, or a new random one (remembered from now on). */
export function defaultCallsign() {
    let name = savedCallsign();
    if (!name) { name = randomCallsign(); saveCallsign(name); }
    return name;
}
