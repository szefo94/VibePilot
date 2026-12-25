/**
 * The song of the birthday table, in the format of songs.js and original to the game: a march for eight pairs of tin boots, piped on a whistle over a
 * snare that is really a biscuit tin. The Marshal has the same march, with more brass and more medals on it.
 */
const MARCH = 'C5:3 C5:1 E5:4 G5:4 E5:4 F5:3 E5:1 D5:4 G4:8 A4:3 B4:1 C5:4 E5:4 D5:4 G5:6 F5:2 D5:8 '
    + 'C5:3 C5:1 E5:4 G5:4 A5:4 F5:3 G5:1 A5:4 F5:8 E5:3 G5:1 E5:4 D5:3 F5:1 D5:4 C5:4 G4:4 C5:4 -:4';

export const birthday = {
    fly: { bpm: 112, bars: ['C', 'G', 'Am', 'G', 'C', 'F', 'G', 'C'], parts: [
        { i: 'whistle', v: 0.17, rev: 0.25, pan: 0.15, on: '10', tune: MARCH },
        { i: 'toyPiano', v: 0.2, rev: 0.3, pan: -0.2, on: '01', tune: MARCH },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r.3.5...'], at: 31, v: 0.3 },
        { i: 'pizz', chord: ['....x.......x...', '....x.......x.x.'], at: 60, v: 0.13, pan: 0.35 },
        { i: 'snareSoft', drum: ['x..ox.o.x..ox.o.', 'x..ox.o.x.oox.xx'], v: 0.09, pan: -0.3 },
        { i: 'kickSoft', drum: 'x.......x.......', v: 0.24, from: 1 },
        { i: 'wood', drum: '....x.......x.x.', v: 0.06, pan: 0.3, from: 1 },
    ] },
    boss: { bpm: 126, bars: ['Cm', 'Cm', 'Ab', 'G', 'Cm', 'Fm', 'G', 'Cm'], parts: [
        { i: 'brass', v: 0.19, rev: 0.2, pan: 0.1, tune: 'C4:3 C4:1 Eb4:4 G4:4 Eb4:4 C5:6 B4:2 G4:8 Ab4:3 Ab4:1 C5:4 Eb5:4 C5:4 D5:6 B4:2 G4:8 C5:3 C5:1 Eb5:4 G5:4 Eb5:4 F5:3 Eb5:1 C5:4 Ab4:8 G4:4 B4:4 D5:4 F5:4 Eb5:6 D5:2 C5:4 -:4' },
        { i: 'tuba', bass: ['r...5...r.r.5...', 'r...5...r.3.5.5.'], at: 28, v: 0.36 },
        { i: 'toyPiano', arp: ['0.1.2.1.3.2.1.2.', '0.2.1.2.3.1.2.1.'], at: 67, v: 0.12, pan: -0.3 },
        { i: 'snareSoft', drum: ['X.oox.o.X.oox.oo', 'X.oox.o.X.xxX.xx'], v: 0.16, pan: 0.2 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x.x.'], v: 0.32, rev: 0.2 },
        { i: 'strings', chord: 'x---..x-x---..x-', at: 55, v: 0.12, from: 2 },
    ] },
    win: { bpm: 104, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'whistle', v: 0.18, rev: 0.4, tune: 'A4:3 A4:1 C5:4 F5:4 C5:4 B4:3 B4:1 D5:4 G5:4 D5:4 E5:3 G5:1 C6:4 G5:8 E5:4 G5:4 C5:4 -:4' },
        { i: 'pizz', chord: ['....x.......x...', '....x.......x...', '....x.......x...', 'x.......x.......'], at: 60, v: 0.15 },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r...5...', 'r...5...r...5...', 'r.......r.......'], at: 31, v: 0.32 },
        { i: 'snareSoft', drum: ['x..ox.o.x..ox.o.', 'x..ox.o.x..ox.o.', 'x..ox.o.x.oox.xx', 'x.......X.......'], v: 0.1 },
    ] },
};
