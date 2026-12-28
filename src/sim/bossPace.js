/**
 * How often a boss attacks: one curve for all of them, so that there is time to see an attack, get out of its way and answer it.
 *
 *   between(frames, busy)   the pause before his next attack, for the pause he was built with. `busy`: frames he spends on it besides
 *                           the pause (winding up, whirling, a burst of shots), which count as part of the round
 *
 * The fast ones are slowed the most: a round of half a second becomes 1.8 s, one of a second 2 s, one of 1.75 s 2.3 s; whoever takes
 * 2.7 s or more keeps his pace. The order stays, so a boss still hurries towards his end. The numbers in the bosses' own files are the
 * original, fast ones. Hardmode has a curve of its own, a little quicker (setPace): there he announces his great blows besides (sim/duel.js).
 */
export const PACE = Object.freeze({ least: 100, share: 0.375 });
export const HARD_PACE = Object.freeze({ least: 80, share: 0.45 });
let pace = PACE;
export const setPace = p => { pace = p; };
export const between = (frames, busy = 0) => Math.max(frames, pace.least + pace.share * (frames + busy) - busy);
