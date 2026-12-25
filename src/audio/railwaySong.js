/**
 * The song of the cellar railway, in the format of songs.js and original to the game: a train beat on brushes under a whistle and a
 * fiddle, as easy as a Sunday round the layout. For the Late One the same beat gets steam up: a minor tune that keeps running after
 * its own first bar and never quite catches it.
 */
const ROUND = 'D5:4 B4:2 D5:2 G5:4 D5:4 B4:4 D5:4 G5:8 E5:4 C5:2 E5:2 G5:4 E5:4 D5:4 B4:4 D5:8 F#5:4 D5:2 F#5:2 A5:4 F#5:4 G5:4 E5:4 C5:8 B4:4 D5:4 G5:4 D5:4 A4:4 D5:4 F#5:8 '
    + 'G5:4 D5:2 G5:2 B5:4 G5:4 D5:4 G5:4 B5:8 C6:4 G5:2 E5:2 G5:4 C6:4 B5:4 G5:4 D5:8 E5:4 G5:4 B5:4 G5:4 E5:4 G5:4 C6:8 A5:4 F#5:2 A5:2 D5:4 F#5:4 G5:12 -:4';

export const railway = {
    fly: { bpm: 112, bars: ['G', 'G', 'C', 'G', 'D', 'C', 'G', 'D', 'G', 'G', 'C', 'G', 'Em', 'C', 'D', 'G'], parts: [
        { i: 'whistle', v: 0.18, rev: 0.4, pan: 0.2, on: '100', tune: ROUND },
        { i: 'violin', v: 0.18, rev: 0.35, pan: -0.2, on: '010', tune: ROUND },
        { i: 'upright', bass: ['r...5...r...5...', 'r...5...r.3.5...'], at: 33, v: 0.4 },
        { i: 'brush', drum: ['x.ooX.oox.ooX.oo', 'x.ooX.oox.ooX.xo'], v: 0.11, pan: 0.15 },
        { i: 'uke', chord: ['..x...x...x...x.', '..x...x...x.o.x.'], at: 62, v: 0.14, pan: 0.3 },
        { i: 'wood', drum: '....x.......x...', v: 0.08, pan: -0.35 },
        { i: 'strings', arp: ['0...1...2...1...', '0...2...1...2...'], at: 57, v: 0.08, pan: -0.3, rev: 0.3, on: '011' },
        { i: 'kickSoft', drum: 'x.......x.......', v: 0.28, from: 1 },
        { i: 'pizz', arp: '0.1.2.1.0.1.2.1.', at: 60, v: 0.1, pan: 0.35, from: 1 },
        { i: 'tuba', bass: 'r.......5.......', at: 33, v: 0.24, from: 2 },
        { i: 'snare', drum: 'o.ooX.ooo.ooX.oo', v: 0.09, rev: 0.15, from: 2 },
    ] },
    boss: { bpm: 132, bars: ['Em', 'Em', 'C', 'D', 'Em', 'Am', 'B', 'B', 'Em', 'G', 'C', 'D', 'Am', 'C', 'B', 'Em'], parts: [
        { i: 'violin', v: 0.22, rev: 0.25, pan: -0.15, tune: 'E5:6 G5:2 B5:4 G5:4 E5:4 B4:4 E5:8 C5:6 E5:2 G5:4 E5:4 D5:4 F#5:4 A5:8 B5:6 G5:2 E5:4 G5:4 A5:4 E5:4 C5:8 D#5:6 F#5:2 B5:4 F#5:4 D#5:12 -:4 '
            + 'E5:2 E5:2 G5:4 B5:4 E5:4 D5:4 G5:4 B5:8 C6:6 G5:2 E5:4 G5:4 A5:4 F#5:4 D5:8 C5:4 E5:4 A5:4 E5:4 G5:4 E5:4 C5:8 B4:4 D#5:4 F#5:4 B5:4 E5:12 -:4' },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r.3.5...'], at: 33, v: 0.34 },
        { i: 'brush', drum: 'x.ooX.oox.ooX.oo', v: 0.15, pan: 0.2 },
        { i: 'snare', drum: ['o.ooX.ooo.ooX.oo', 'o.ooX.ooo.ooX.xx'], v: 0.13, rev: 0.2, pan: 0.1 },
        { i: 'kick', drum: 'X.......X.......', v: 0.4 },
        { i: 'uke', chord: '..x...x...x...x.', at: 62, v: 0.14, pan: 0.3 },
        { i: 'brass', chord: ['x---....x---....', 'x---....x-x-x---'], at: 57, v: 0.14, rev: 0.25, from: 1 },
        { i: 'taiko', drum: ['X...............', 'X.......x...x...'], v: 0.32, rev: 0.3, from: 1 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.14, from: 2 },
    ] },
    win: { bpm: 120, bars: ['C', 'D', 'G', 'G'], parts: [
        { i: 'whistle', v: 0.25, rev: 0.4, tune: 'E5:4 G5:4 C6:4 G5:4 F#5:4 A5:4 D5:4 A5:4 G5:4 B5:4 D6:8 G5:12 -:4' },
        { i: 'uke', chord: ['x...x...x...x...', 'x...x...x...x...', 'x...x...x...x...', 'x...............'], at: 62, v: 0.19 },
        { i: 'upright', bass: ['r...5...r...5...', 'r...5...r...5...', 'r...5...r...5...', 'r-----------....'], at: 33, v: 0.42 },
        { i: 'brush', drum: ['x.ooX.oox.ooX.oo', 'x.ooX.oox.ooX.oo', 'x.o.X.o.x...X...', 'X...............'], v: 0.14, rev: 0.25 },
        { i: 'bell', arp: ['................', '................', '0.......2.......', '0...............'], at: 72, v: 0.14, rev: 0.5 },
    ] },
};
