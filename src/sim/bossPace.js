/**
 * How often a boss attacks: one curve for all of them, so that there is time to see an attack, get out of its way and answer it.
 *
 *   between(frames, busy)   the pause before his next attack, for the pause he was built with. `busy`: frames he spends on it besides
 *                           the pause (winding up, whirling, a burst of shots), which count as part of the round
 *
 * The fast ones are slowed the most: a round of half a second becomes 1.8 s, one of a second 2 s, one of 1.75 s 2.3 s; whoever takes
 * 2.7 s or more keeps his pace. The order stays, so a boss still hurries towards his end. The numbers in the bosses' own files are the
 * original, fast ones: a hard mode can hand them through as they are.
 */
export const PACE = Object.freeze({ least: 100, share: 0.375 });
export const between = (frames, busy = 0) => Math.max(frames, PACE.least + PACE.share * (frames + busy) - busy);
