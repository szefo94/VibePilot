/**
 * Grandpa's lullaby: original to the game, in G major, three beats to the bar. It is the thread of the story: it breaks off in the first
 * chapter, hums from the hidden ways after that, and sounds to its end only on Christmas Eve.
 *
 *   LULLABY        [midi, beats] · SNAPS_AT: the note after which it broke off, in the middle of a bar
 *   musicBox(strike, o)   plays it note by note, strike(midi, volume) being audio.js playNote → { step(s): the note struck now, or null; index; done }
 *                  o: { beat: seconds, from, to, teeth: the pitch classes there are teeth for (others only tick), shift: semitones, vol(): 0 … 1 }
 */
export const LULLABY = Object.freeze([
    [67, 1], [71, 1], [74, 1], [76, 2], [74, 1], [72, 1], [71, 1], [69, 1], [71, 3],
    [67, 1], [71, 1], [74, 1], [79, 2], [78, 1], [76, 1], [74, 1], [69, 1], [74, 3],
    [76, 1], [72, 1], [67, 1], [74, 2], [71, 1], [72, 1], [69, 1], [66, 1], [67, 3],
].map(Object.freeze));
export const SNAPS_AT = 14;

export function musicBox(strike, { beat = 0.42, from = 0, to = LULLABY.length, teeth = null, shift = 0, vol = () => 1 } = {}) {
    let wait = 0;
    const me = {
        index: from, beat, shift, get done() { return me.index >= to && wait <= 0; },
        step(s) {
            if ((wait -= s) > 0 || me.index >= to) return null;
            const note = LULLABY[me.index++], v = vol(), whole = !teeth || teeth.has(note[0] % 12); wait = note[1] * me.beat;
            if (v > 0.02) strike(note[0] + me.shift, v * (whole ? 1 : 0.3)); // a missing tooth: the pin only brushes past
            return note;
        },
        rewind(at = from) { me.index = at; wait = 0; },
    };
    return me;
}
