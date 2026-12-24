/**
 * The song of Grandpa's field, in the format of songs.js and original to the game: a kujawiak, the slow, swaying one of the
 * Polish dances in three, for a whistle, a fiddle and a double bass, unhurried as the work is. For the Turnip the same band pulls
 * together: a stubborn tune that heaves on every first beat.
 */
const KUJAWIAK = 'D5:6 B4:2 D5:4 G5:8 F#5:4 E5:4 D5:2 C5:2 A4:4 B4:12 E5:6 D5:2 E5:4 D5:4 B4:4 G4:4 C#5:4 B4:2 A4:2 E5:4 D5:12 '
    + 'G5:6 F#5:2 E5:4 G5:4 E5:4 C5:4 D5:6 E5:2 D5:4 A4:8 F#5:4 E5:4 G5:4 E5:4 D5:6 C5:2 B4:4 A4:4 C5:2 B4:2 A4:4 G4:12';

export const field = {
    fly: { bpm: 104, steps: 12, bars: ['G', 'G', 'D', 'G', 'C', 'G', 'A', 'D', 'Em', 'C', 'G', 'D', 'C', 'G', 'D', 'G'], parts: [
        { i: 'whistle', v: 0.2, rev: 0.45, pan: 0.2, on: '100', tune: KUJAWIAK },
        { i: 'violin', v: 0.2, rev: 0.4, pan: -0.2, on: '010', tune: KUJAWIAK },
        { i: 'upright', bass: ['r...........', 'r.......5...'], at: 33, v: 0.4 },
        { i: 'uke', chord: ['....x...x...', '....x...x.o.'], at: 62, v: 0.15, pan: 0.3 },
        { i: 'strings', arp: ['0.1.2.1.2.1.', '0.2.1.2.1.2.'], at: 57, v: 0.09, pan: -0.3, rev: 0.3, on: '011' },
        { i: 'brush', drum: ['x...o...o...', 'x...o...o.o.'], v: 0.1, pan: 0.2 },
        { i: 'kickSoft', drum: 'x...........', v: 0.3, from: 1 },
        { i: 'clap', drum: ['............', '....o...x...'], v: 0.1, rev: 0.3, pan: -0.3, from: 1 },
        { i: 'tuba', bass: 'r.......5...', at: 33, v: 0.22, from: 2 },
    ] },
    boss: { bpm: 118, bars: ['Em', 'Em', 'B', 'Em', 'Am', 'Em', 'B', 'B', 'G', 'D', 'Am', 'Em', 'C', 'Am', 'B', 'Em'], parts: [
        { i: 'violin', v: 0.23, rev: 0.25, pan: -0.15, tune: 'E5:6 F#5:2 G5:4 E5:4 B4:6 E5:2 G5:4 B5:4 A5:4 F#5:4 D#5:4 F#5:4 E5:12 -:4 C5:6 E5:2 A5:4 E5:4 G5:6 F#5:2 E5:4 B4:4 F#5:4 D#5:4 B4:4 D#5:4 F#5:12 -:4 '
            + 'B5:6 A5:2 G5:4 D5:4 A5:6 G5:2 F#5:4 D5:4 C5:4 E5:4 A5:4 C5:4 B4:6 E5:2 G5:8 G5:6 E5:2 C5:4 E5:4 A5:6 G5:2 E5:4 C5:4 B4:4 D#5:4 F#5:4 A5:4 G5:4 F#5:4 E5:8' },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r.3.5...'], at: 33, v: 0.36 },
        { i: 'uke', chord: '..x...x...x...x.', at: 62, v: 0.17, pan: 0.3 },
        { i: 'kick', drum: 'X.......X.......', v: 0.42 },
        { i: 'snare', drum: ['..o...x...o...x.', '..o...x...o.x.x.'], v: 0.15, rev: 0.2, pan: 0.15 },
        { i: 'taiko', drum: ['X...............', 'X.......x...x...'], v: 0.36, rev: 0.3, from: 1 },
        { i: 'brass', chord: ['x---....x---....', 'x---....x-x-x---'], at: 57, v: 0.15, rev: 0.25, from: 1 },
        { i: 'clap', drum: '....x.......x...', v: 0.14, rev: 0.25, pan: -0.3, from: 1 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.15, from: 2 },
    ] },
    win: { bpm: 126, steps: 12, bars: ['C', 'D', 'G', 'G'], parts: [
        { i: 'whistle', v: 0.26, rev: 0.4, tune: 'E5:4 G5:4 C6:4 B5:2 A5:2 F#5:4 A5:4 G5:12 G5:8 -:4' },
        { i: 'uke', chord: ['x...x...x...', 'x...x...x...', 'x...x...x...', 'x...........'], at: 62, v: 0.2 },
        { i: 'upright', bass: ['r...5...5...', 'r...5...5...', 'r...5...5...', 'r-------....'], at: 33, v: 0.42 },
        { i: 'clap', drum: ['....x...x...', '....x...x...', 'x...x...x...', 'X...........'], v: 0.18, rev: 0.3 },
        { i: 'brush', drum: ['x...o.o.x...', 'x...o.o.x...', 'x.x.x.x.x.x.', 'X...........'], v: 0.14, rev: 0.25 },
    ] },
};
