/**
 * Dogfighter callsign words ("Ghost Hornet", "Crimson Baron"…), shared by the browser (random names for players,
 * src/mp/callsigns.js) and the server (names for its bots).
 *
 *   CALLSIGN_FIRST · CALLSIGN_SECOND   20 + 20 words: 400 names, each within LIMITS.nameMax and unchanged by cleanName
 *   pickCallsign(rng, taken)           a name not in `taken` (a Set of lowercased names), or null when all 400 are taken
 *
 * Pure: no storage, no crypto; the random source comes from the caller (the server: the room's rng).
 */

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
