/**
 * Dogfighter callsign words ("Ghost Hornet", "Crimson Baron"…), shared by the browser (random names for players,
 * src/mp/callsigns.js) and the server (names for its bots).
 *
 *   CALLSIGN_FIRST · CALLSIGN_SECOND   20 + 20 words: 400 names, each within LIMITS.nameMax and unchanged by cleanName
 *   pickCallsign(rng, taken)           a name not in `taken` (a Set of lowercased names), or null when all 400 are taken
 *   cleanNemesis(name)                 the canonical spelling of a pool name or a single-player ace callsign, or null —
 *                                      the only names HELLO.nem may give a server bot (PROF-05, D-13; never free text)
 *
 * Pure: no storage, no crypto; the random source comes from the caller (the server: the room's rng).
 */
import { ACE_CALLSIGNS } from '../career/catalog.js';

export const CALLSIGN_FIRST = Object.freeze(['Red', 'Ghost', 'Iron', 'Silver', 'Rogue', 'Crimson', 'Shadow', 'Thunder', 'Steel', 'Storm', 'Night', 'Wild', 'Lone', 'Blaze', 'Sky', 'Black', 'Frost', 'Golden', 'Mad', 'Swift']);
export const CALLSIGN_SECOND = Object.freeze(['Baron', 'Viper', 'Falcon', 'Hawk', 'Eagle', 'Maverick', 'Ace', 'Raptor', 'Hornet', 'Wolf', 'Phantom', 'Talon', 'Spitfire', 'Mustang', 'Tomcat', 'Corsair', 'Jester', 'Warhawk', 'Cobra', 'Kestrel']);

const RANDOM_TRIES = 20;

/** A free callsign: up to RANDOM_TRIES random draws (two rng() each), then the first free one in table order. */
export function pickCallsign(rng, taken = new Set()) {
    const free = name => !taken.has(name.toLowerCase());
    for (let i = 0; i < RANDOM_TRIES; i++) {
        const name = `${CALLSIGN_FIRST[Math.floor(rng() * CALLSIGN_FIRST.length)]} ${CALLSIGN_SECOND[Math.floor(rng() * CALLSIGN_SECOND.length)]}`;
        if (free(name)) return name;
    }
    for (const a of CALLSIGN_FIRST) for (const b of CALLSIGN_SECOND) if (free(`${a} ${b}`)) return `${a} ${b}`;
    return null;
}

/** Every name a nemesis may carry, by its lowercased NFC form → the canonical spelling: the 400 pool names and the SP aces. */
const NEMESIS_NAMES = new Map([...CALLSIGN_FIRST.flatMap(a => CALLSIGN_SECOND.map(b => `${a} ${b}`)), ...ACE_CALLSIGNS]
    .map(n => [n.normalize('NFC').toLowerCase(), n]));

/** A nemesis callsign from a client (HELLO.nem): its canonical spelling when it is a pool or SP ace callsign (case-insensitive, NFC), else null. */
export function cleanNemesis(name) {
    if (typeof name !== 'string' || name.length > 40) return null;
    return NEMESIS_NAMES.get(name.normalize('NFC').trim().toLowerCase()) ?? null;
}
