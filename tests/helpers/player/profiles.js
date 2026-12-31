/**
 * Three players as numbers: what a person of that sort can do with eyes and hands. The scripted pilots (tests/helpers/*.mjs) know the way
 * and what to shoot at; what stands here comes between them and the game (human.js, seat.js).
 *
 * Measured by others: reaction times and the mouse of children (SOURCES). Everything marked "guess" is Claude's estimate, to be replaced by
 * what the logs of real players say. ms: milliseconds.
 *
 *   react      [middle, spread] ms from a flash that was expected to the first movement · choose: the same when it comes as a surprise
 *   lag        ms by which hand and eye trail behind while following something (guess)
 *   correct    ms between two corrections of the mouse (guess) · miss: error of one, in radians, [always, per radian moved] · hand: radians a frame
 *   apm        key and button presses a minute at most, over a few seconds; corrections of the mouse are not counted
 *   fingers    keys held at once, besides the mouse and its buttons
 *   lapse      [how often a minute, how long in s] the mind is elsewhere (guess); in a fight a third as often
 *   scan       looks a second · field: degrees round the point looked at within which something catches the eye · small: size in pixels noticed half as well as a large thing (guesses)
 *   memory     s for which something is remembered that is out of sight (guess)
 *   knows      [at first, after practice, how fast it is learnt] the share of blows answered in the right way (guess)
 *   bullets    share of the shots coming at the player that are dodged on purpose (guess) · tactics: chance a second to use the missile when the guard is cracked (guess)
 */
const f = o => Object.freeze(o);
export const PROFILES = f({
    child: f({ name: 'child, 6-8', apm: 50, react: [380, 100], choose: [800, 185], lag: 330, correct: 420, miss: [0.035, 0.3], hand: 0.05, fingers: 1, lapse: [2.5, 1.6], scan: 2.2, field: 9, small: 40, memory: 2, knows: [0.1, 0.55, 0.06], bullets: 0.1, tactics: 0.05 }),
    teen: f({ name: 'teenager', apm: 150, react: [290, 60], choose: [560, 113], lag: 210, correct: 260, miss: [0.018, 0.16], hand: 0.09, fingers: 3, lapse: [1, 1], scan: 3.5, field: 13, small: 26, memory: 4, knows: [0.25, 0.85, 0.12], bullets: 0.4, tactics: 0.35 }),
    adult: f({ name: 'adult who plays a lot', apm: 250, react: [240, 40], choose: [420, 80], lag: 150, correct: 180, miss: [0.01, 0.1], hand: 0.14, fingers: 4, lapse: [0.3, 0.7], scan: 4.5, field: 17, small: 20, memory: 8, knows: [0.4, 0.95, 0.2], bullets: 0.7, tactics: 0.8 }),
});
/** No limits at all: the scripted pilot as it is, with the dodges. For comparison. */
export const MACHINE = f({ name: 'no limits', apm: 1e9, react: [17, 0], choose: [17, 0], lag: 0, correct: 16, miss: [0, 0], hand: 9, fingers: 9, lapse: [0, 0], scan: 1e6, field: 1e6, small: 0, memory: 1e9, knows: [1, 1, 1], bullets: 1, tactics: 1 });

export const SOURCES = f({
    react: 'child 380 (SD about 100) and choose 800 (185) at 7-9 years, teen 290 (60) and 560 (113) at 13-15: https://pmc.ncbi.nlm.nih.gov/articles/PMC4378532/table/tbl2; adult: guess',
    mouse: 'children of 6-8 2.7-3.1 bits/s, adults 3.7-4.5: https://pmc.ncbi.nlm.nih.gov/articles/PMC8197934/',
});

/** `apm:50,lapse:0/0` → the profile with these put in place of its own. */
export function withChanges(profile, text) {
    const out = { ...profile };
    for (const part of (text ?? '').split(',').filter(Boolean)) {
        const [key, value] = part.split(':'); if (!(key in profile) || key === 'name') throw new Error(`no such number: ${key}`);
        const v = value.split('/').map(Number); if (v.some(Number.isNaN) || v.length !== (Array.isArray(profile[key]) ? profile[key].length : 1)) throw new Error(`${key} takes ${Array.isArray(profile[key]) ? profile[key].length : 1} number(s)`);
        out[key] = v.length > 1 ? v : v[0];
    }
    return out;
}
