/** Which chord the music is on, so that a pickup or a fanfare can be in tune with it (audio.js). */
let chord = null; // { root, tones } pitch classes (score.js chordOf), or null: no music, every note as written
export function setTuning(c) { chord = c; }
/** The chord tone nearest to a MIDI note. */
export function inTune(midi) {
    if (!chord) return midi;
    for (const d of [0, 1, -1, 2, -2, 3, -3]) if (chord.tones.includes((midi + d) % 12)) return midi + d;
    return midi;
}
