/**
 * The song of the snowed-in estate, in the format of songs.js and original to the game: a sleigh ride in three, for a whistle, a fiddle and
 * plucked strings under a wood block that trots along. For Mister Drift the same sleigh gets a snowball's weight: a heavy, good-humoured stamp that
 * keeps rolling downwards and gathers up another instrument at every turn.
 */
const KULIG = 'A5:4 F5:4 D5:4 A5:4 A5:4 G5:4 F5:4 G5:4 A5:4 D5:12 Bb5:4 G5:4 E5:4 Bb5:4 A5:4 G5:4 A5:8 G5:4 F5:12 '
    + 'A5:4 F5:4 D5:4 D6:4 C6:4 A5:4 Bb5:4 A5:4 G5:4 A5:12 G5:4 F5:4 E5:4 C#5:4 E5:4 A5:4 D5:8 E5:4 D5:8 -:4';

export const snow = {
    fly: { bpm: 126, steps: 12, bars: ['Dm', 'Dm', 'Gm', 'Dm', 'Gm', 'C', 'F', 'F', 'Dm', 'F', 'Gm', 'F', 'Gm', 'A', 'Dm', 'Dm'], parts: [
        { i: 'whistle', v: 0.17, rev: 0.45, pan: 0.2, on: '100', tune: KULIG },
        { i: 'violin', v: 0.18, rev: 0.4, pan: -0.2, on: '010', tune: KULIG },
        { i: 'upright', bass: ['r...........', 'r.......5...'], at: 33, v: 0.38 },
        { i: 'pizz', chord: ['....x...x...', '....x...x.o.'], at: 60, v: 0.15, pan: 0.3 },
        { i: 'bell', arp: ['0...........', '........2...'], at: 74, v: 0.07, rev: 0.5, pan: 0.35 },
        { i: 'wood', drum: ['x.o.x.o.x.o.', 'x.o.x.o.x.oo'], v: 0.06, pan: -0.35 },
        { i: 'strings', arp: ['0.1.2.1.2.1.', '0.2.1.2.1.2.'], at: 57, v: 0.08, pan: -0.3, rev: 0.3, on: '011' },
        { i: 'brush', drum: ['x...o...o...', 'x...o...o.o.'], v: 0.1, pan: 0.2, from: 1 },
        { i: 'kickSoft', drum: 'x...........', v: 0.28, from: 1 },
        { i: 'tuba', bass: 'r.......5...', at: 33, v: 0.22, from: 2 },
    ] },
    boss: { bpm: 112, bars: ['Dm', 'Dm', 'Gm', 'A', 'Dm', 'Bb', 'A', 'A', 'F', 'C', 'Gm', 'Dm', 'Bb', 'Gm', 'A', 'Dm'], parts: [
        { i: 'violin', v: 0.22, rev: 0.25, pan: -0.15, tune: 'D6:4 A5:4 F5:4 D5:4 F5:6 E5:2 D5:8 Bb5:4 G5:4 D5:4 G5:4 A5:6 G5:2 E5:8 D6:4 A5:4 F5:4 D5:4 Bb5:4 F5:4 D5:4 F5:4 C#5:6 E5:2 A5:8 A5:12 -:4 '
            + 'C6:6 A5:2 F5:4 A5:4 G5:6 E5:2 C5:8 Bb5:4 A5:4 G5:4 D5:4 F5:6 E5:2 D5:8 D5:4 F5:4 Bb5:4 D6:4 G5:4 Bb5:4 D6:4 Bb5:4 A5:4 E5:4 C#5:4 E5:4 D5:12 -:4' },
        { i: 'tuba', bass: ['r.......5.......', 'r.......5...3...'], at: 33, v: 0.4 },
        { i: 'kick', drum: 'X.......X.......', v: 0.42 },
        { i: 'pizz', chord: '....x.......x...', at: 60, v: 0.17, pan: 0.3 },
        { i: 'wood', drum: ['x.o.x.o.x.o.x.o.', 'x.o.x.o.x.o.x.oo'], v: 0.07, pan: -0.35 },
        { i: 'snare', drum: ['....x.......x...', '....x.......x.oo'], v: 0.13, rev: 0.2, pan: 0.1 },
        { i: 'taiko', drum: ['X...............', 'X.......x...x...'], v: 0.36, rev: 0.3, from: 1 },
        { i: 'brass', chord: ['x---....x---....', 'x---....x-x-x---'], at: 57, v: 0.14, rev: 0.25, from: 1 },
        { i: 'strings', arp: '2.1.0.1.2.1.0.1.', at: 57, v: 0.13, from: 2 },
    ] },
    win: { bpm: 126, steps: 12, bars: ['Bb', 'C', 'F', 'F'], parts: [
        { i: 'whistle', v: 0.24, rev: 0.4, tune: 'D5:4 F5:4 Bb5:4 C6:4 G5:4 E5:4 F5:4 A5:4 C6:4 F6:8 -:4' },
        { i: 'pizz', chord: ['x...x...x...', 'x...x...x...', 'x...x...x...', 'x...........'], at: 62, v: 0.19 },
        { i: 'upright', bass: ['r.......5...', 'r.......5...', 'r.......5...', 'r-------....'], at: 33, v: 0.4 },
        { i: 'wood', drum: ['x.o.x.o.x.o.', 'x.o.x.o.x.o.', 'x.o.x.o.x.o.', 'x...........'], v: 0.08 },
        { i: 'bell', arp: ['0...1...2...', '0...1...2...', '0...1...2...', '0...........'], at: 74, v: 0.13, rev: 0.5 },
    ] },
};
