/**
 * The song of the field on fire, in the format of songs.js and original to the game: an oberek, the quickest of the Polish dances in three, as a
 * village band would play it with one eye on the smoke, over a drone that shimmers like the air at noon. For Lady Midday the dance turns into a
 * whirl that does not let anybody sit down; at the end it rains, and the band plays it in major.
 */
const OBEREK = 'A5:2 B5:2 C6:2 B5:2 A5:2 G#5:2 A5:4 E5:4 E5:4 F5:2 G5:2 A5:2 G5:2 F5:2 D5:2 E5:8 -:4 '
    + 'C5:2 D5:2 E5:4 A5:4 G5:2 F5:2 E5:4 G5:4 F5:2 E5:2 D5:2 C5:2 B4:2 D5:2 E5:12 '
    + 'A5:2 B5:2 C6:4 A5:4 B5:2 A5:2 G5:4 E5:4 A5:2 G5:2 F5:4 D5:4 G5:2 F5:2 E5:4 C5:4 '
    + 'F5:2 E5:2 D5:2 F5:2 A5:4 G#5:2 F5:2 E5:2 G#5:2 B5:4 A5:2 E5:2 C5:2 E5:2 A5:4 A5:8 -:4';
const WHIRL = 'E5:1 F5:1 E5:1 D5:1 C5:2 E5:2 A5:2 E5:2 G#5:1 A5:1 G#5:1 F5:1 E5:2 G#5:2 B5:4 C6:2 B5:1 A5:1 B5:2 A5:1 G5:1 A5:4 G#5:2 E5:2 F5:2 D5:2 E5:4 '
    + 'A5:1 B5:1 C6:1 B5:1 A5:2 F5:2 D5:4 G5:1 A5:1 B5:1 A5:1 G5:2 E5:2 C5:4 F5:2 E5:1 D5:1 E5:2 D5:1 C5:1 B4:4 E5:2 G#5:2 B5:2 G#5:2 E5:4';

export const wheat = {
    fly: { bpm: 126, steps: 12, bars: ['Am', 'Am', 'Dm', 'E', 'Am', 'C', 'Dm', 'E', 'Am', 'Em', 'Dm', 'C', 'Dm', 'E', 'Am', 'Am'], parts: [
        { i: 'violin', v: 0.19, rev: 0.4, pan: -0.2, on: '101', tune: OBEREK },
        { i: 'whistle', v: 0.16, rev: 0.4, pan: 0.2, on: '010', tune: OBEREK },
        { i: 'strings', arp: ['0-----1-----', '1-----2-----'], at: 57, v: 0.1, pan: -0.3, rev: 0.5, dly: 0.2 },
        { i: 'upright', bass: ['r...........', 'r.......5...'], at: 33, v: 0.4 },
        { i: 'uke', chord: ['....x...x...', '....x.o.x...'], at: 62, v: 0.13, pan: 0.3 },
        { i: 'brush', drum: ['x...o...o...', 'x...o.o.o...'], v: 0.1, pan: 0.2 },
        { i: 'kickSoft', drum: 'x...........', v: 0.3, from: 1 },
        { i: 'tom', drum: ['x.......x...', 'x...x...x.x.'], v: 0.18, rev: 0.25, from: 1 },
        { i: 'taiko', drum: ['X...........', 'X.......x...'], v: 0.28, rev: 0.3, from: 2 },
        { i: 'snare', drum: '....o...x...', v: 0.12, from: 2 },
    ] },
    boss: { bpm: 138, steps: 12, bars: ['Am', 'E', 'Am', 'E', 'Dm', 'C', 'Dm', 'E'], parts: [
        { i: 'violin', v: 0.23, rev: 0.25, pan: -0.15, tune: WHIRL },
        { i: 'upright', bass: ['r...5...5...', 'r...5...3...'], at: 33, v: 0.42 },
        { i: 'uke', chord: '....x...x...', at: 62, v: 0.17, pan: 0.3 },
        { i: 'kick', drum: 'X...........', v: 0.42 },
        { i: 'snare', drum: ['....o...x...', '....o...x.x.'], v: 0.15, rev: 0.2, pan: 0.15 },
        { i: 'taiko', drum: ['X...........', 'X...x...x...'], v: 0.34, rev: 0.3, from: 1 },
        { i: 'strings', arp: '0.1.2.1.2.1.', at: 57, v: 0.15, from: 1 },
        { i: 'brass', chord: ['x-------....', 'x---....x---'], at: 57, v: 0.15, rev: 0.25, from: 2 },
        { i: 'clap', drum: '....x...x...', v: 0.13, rev: 0.25, pan: -0.3, from: 2 },
    ] },
    win: { bpm: 120, steps: 12, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'violin', v: 0.24, rev: 0.4, tune: 'A5:2 B5:2 C6:4 A5:4 B5:2 A5:2 G5:4 B5:4 C6:12 C6:8 -:4' },
        { i: 'uke', chord: ['x...x...x...', 'x...x...x...', 'x...x...x...', 'x...........'], at: 62, v: 0.2 },
        { i: 'upright', bass: ['r...5...5...', 'r...5...5...', 'r...5...5...', 'r-------....'], at: 33, v: 0.42 },
        { i: 'clap', drum: ['....x...x...', '....x...x...', 'x...x...x...', 'X...........'], v: 0.18, rev: 0.3 },
        { i: 'brush', drum: ['x.o.o.o.x.o.', 'x.o.o.o.x.o.', 'x.x.x.x.x.x.', 'X...........'], v: 0.15, rev: 0.3 },
    ] },
};
