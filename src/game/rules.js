/**
 * Game rules: which systems a session runs. The defaults are the single-player game. Another mode (e.g. the
 * multiplayer branch) changes them with setRules() at import time, before the world is populated.
 */
export const RULES = {
    islands: true,      // the sea, the islets and all that is on them (world/populate.js) — false: nothing of them is built and no frame is drawn until the place stands (src/toybox)
    enemies: true,      // bases, fleets, squadrons (world/populate.js)
    roamingFighters: true, // the legacy fighters that wander the map and respawn at random places
    interceptors: true, // timed interceptor waves (main.js) and the I key
    ace: true,          // ace rivals: Ace Hunt and the H key (entities/rival.js)
    bosses: true,       // Freaky mode bosses and the K key (entities/bosses.js)
    mission: true,      // objective panel and "Mission complete" (game/mission.js)
    respawn: false,     // false: being shot down ends the run; true: game/respawn.js takes over
    levels: true,       // kills and pickups raise the in-flight level — false: they only count for the career (src/toybox)
    levelCap: null, // in-match level whose stats stop rising (null: no cap; multiplayer tdm sets 3, D-09)
    keepOut: [],        // sites { x, z, r } the world generator keeps bases out of — empty: no keep-out; multiplayer CTF sets the two flag sites (D-06, R1)
    hostileFire: true,  // hostile ground and air units shoot the local player — false: they are scenery; multiplayer CTF sets false while its objective runs (OQ 8)
};
export function setRules(patch) { Object.assign(RULES, patch); }
