/** The songs of the Toybox places in the water, in the format of songs.js. Every tune is original to the game. */

/** The lake: a barcarole, rocking like a boat at its rope. Its boss is a reel, in both senses. */
export const lake = {
    fly: { bpm: 108, bars: ['G', 'G', 'Em', 'C', 'G', 'Bm', 'C', 'D', 'Em', 'Em', 'C', 'G', 'Am', 'C', 'D', 'G'], parts: [
        { i: 'whistle', v: 0.24, rev: 0.4, dly: 0.25, on: '01', tune: 'D5:6 B4:2 G4:4 B4:4 D5:8 G5:8 E5:6 D5:2 B4:8 C5:4 E5:4 G5:8 D5:6 E5:2 D5:4 B4:4 F#5:8 D5:8 E5:4 G5:4 C6:8 A5:12 -:4 '
            + 'G5:6 F#5:2 E5:4 G5:4 B5:8 G5:8 C6:6 B5:2 G5:8 B5:4 D5:4 G5:8 A5:6 G5:2 E5:4 C5:4 E5:4 G5:4 A5:8 F#5:4 A5:4 D5:8 G5:12 -:4' },
        { i: 'pizz', arp: ['0..1..2.0..1..2.', '0..1..2.1..2..3.'], at: 60, v: 0.2, pan: -0.3 },
        { i: 'bass', bass: ['r.....5.r.....5.', 'r.....5.r...3.5.'], at: 33, v: 0.27 },
        { i: 'pad', chord: 'x---------------', at: 57, v: 0.12, rev: 0.5 },
        { i: 'musicBox', arp: '3.....4.2.....4.', at: 77, v: 0.12, pan: 0.4, rev: 0.45, dly: 0.3, from: 1 },
        { i: 'brush', drum: 'o..x..o.o..x..oo', v: 0.12, pan: 0.2, from: 1 },
        { i: 'kickSoft', drum: 'X.....x.X.......', v: 0.32, from: 1 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 62, v: 0.14, from: 2 },
        { i: 'tuba', bass: 'r...5...r...5...', at: 33, v: 0.3, from: 2 },
    ] },
    boss: { bpm: 136, bars: ['Em', 'Em', 'D', 'D', 'Em', 'Em', 'C', 'B', 'G', 'D', 'Am', 'Em', 'C', 'D', 'B', 'B'], parts: [
        { i: 'chipBass', bass: ['r.r.o.r.r.r.5.o.', 'r.r.o.r.r.3.5.o.'], at: 33, v: 0.32 },
        { i: 'whistle', v: 0.25, rev: 0.3, dly: 0.2, tune: 'E5:2 F#5:2 G5:4 E5:2 G5:2 B5:4 A5:2 G5:2 F#5:4 E5:8 D5:2 E5:2 F#5:4 D5:2 F#5:2 A5:4 G5:2 F#5:2 E5:4 D5:8 E5:2 F#5:2 G5:4 E5:2 G5:2 B5:4 E6:4 D6:4 B5:8 C6:4 B5:2 A5:2 G5:4 E5:4 F#5:4 D#5:4 B4:8 '
            + 'B5:4 G5:2 B5:2 D6:8 A5:4 F#5:2 A5:2 D6:8 C6:4 A5:2 C6:2 E6:8 B5:4 G5:2 E5:2 B4:8 G5:4 E5:4 C5:8 A5:4 F#5:4 D5:8 F#5:4 A5:4 B5:8 D#6:12 -:4' },
        { i: 'pizz', arp: ['0.2.1.2.0.2.1.3.', '0.2.1.3.2.4.3.1.'], at: 60, v: 0.22, pan: -0.35 },
        { i: 'wood', drum: 'x.oox.oox.oox.oo', v: 0.18, pan: 0.35 },
        { i: 'taiko', drum: ['X.....X.X.......', 'X.....X.X...x.x.'], v: 0.46, rev: 0.3 },
        { i: 'brass', chord: ['x---....x-x-....', 'x---....x-x-x---'], at: 57, v: 0.16, rev: 0.25, from: 1 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.2 },
        { i: 'kick', drum: ['X...X...X...X...', 'X...X...X.x.X.x.'], v: 0.5, from: 2 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.34, rev: 0.2, from: 2 },
        { i: 'hat', drum: 'x.x.x.x.x.x.x.x.', v: 0.11, from: 2, pan: 0.25 },
    ] },
    win: { bpm: 116, bars: ['C', 'D', 'G', 'G'], parts: [
        { i: 'whistle', v: 0.3, rev: 0.4, tune: 'E5:4 G5:4 C6:8 F#5:4 A5:4 D6:8 B5:4 D6:4 G5:20 -:4' },
        { i: 'musicBox', chord: ['x.......x.......', 'x.......x.......', 'x.x.x.x.x.......', '................'], at: 76, v: 0.22, rev: 0.4 },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r...5...', 'r---------------', '................'], at: 33, v: 0.38 },
        { i: 'kickSoft', drum: ['X.......X.......', 'X.......X.......', 'X...............', '................'], v: 0.34 },
    ] },
};

/** The deep: a lullaby on a music box that is running down, over a sea that breathes. Its boss is a waltz for a pram with a squeaking wheel. */
export const deep = {
    fly: { bpm: 76, bars: ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'F', 'Gm', 'A', 'Bb', 'Bb', 'F', 'Dm', 'Gm', 'Bb', 'A', 'Dm'], parts: [
        { i: 'musicBox', v: 0.24, rev: 0.6, dly: 0.45, on: '01', tune: 'A5:4 F5:4 D5:8 -:4 E5:4 F5:8 D5:4 F5:4 Bb5:8 A5:12 -:4 A5:4 F5:4 D5:8 C5:4 F5:4 A5:8 G5:4 Bb5:4 D6:8 C#6:12 -:4 '
            + 'D6:4 Bb5:4 F5:8 -:4 D5:4 F5:8 C6:4 A5:4 F5:8 A5:4 F5:4 D5:8 Bb5:4 G5:4 D5:8 F5:4 D5:4 Bb4:8 E5:4 A4:4 C#5:8 D5:12 -:4' },
        { i: 'pad', chord: 'x---------------', at: 52, v: 0.2, rev: 0.6 },
        { i: 'bass', bass: ['r...............', 'r.........5.....'], at: 33, v: 0.28 },
        { i: 'whistle', arp: '............4...', at: 72, v: 0.05, pan: 0.6, rev: 0.7, dly: 0.5 },
        { i: 'pizz', arp: ['0.......2.......', '0.......2...3...'], at: 57, v: 0.14, pan: -0.35, rev: 0.4, from: 1 },
        { i: 'taiko', drum: ['x.x.............', 'x.x.............'], v: 0.3, rev: 0.5, from: 1 },
        { i: 'strings', arp: '0...1...2...1...', at: 57, v: 0.13, rev: 0.4, from: 2 },
        { i: 'brush', drum: '....o.......o...', v: 0.09, pan: 0.2, from: 2 },
    ] },
    boss: { bpm: 126, bars: ['Dm', 'Dm', 'A7', 'A7', 'Dm', 'Dm', 'Gm', 'A7', 'Bb', 'F', 'Gm', 'Dm', 'Bb', 'Gm', 'A7', 'A7'], parts: [
        { i: 'chipBass', bass: ['r.r.r.o.r.r.5.o.', 'r.r.r.o.r.3.5.o.'], at: 33, v: 0.3 },
        { i: 'toyPiano', v: 0.26, rev: 0.35, dly: 0.25, tune: 'D5:4 F5:2 A5:2 D6:4 C#6:4 D6:4 A5:4 F5:8 E5:4 G5:2 Bb5:2 A5:4 G5:4 E5:4 C#5:4 A4:8 D5:4 F5:2 A5:2 D6:4 E6:4 F6:4 D6:4 A5:8 G5:4 Bb5:2 D6:2 G5:8 A5:12 -:4 '
            + 'F5:4 Bb5:4 D6:8 C6:4 A5:4 F5:8 Bb5:4 G5:4 D5:8 A5:4 F5:4 D5:8 D6:4 Bb5:4 F5:8 G5:4 Bb5:4 D6:8 C#6:4 E6:4 G5:8 A5:12 -:4' },
        { i: 'taiko', drum: ['X.....X...X.....', 'X.....X...X.x.x.'], v: 0.48, rev: 0.35 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.2 },
        { i: 'wood', drum: 'x...o.x...o.x.o.', v: 0.18, pan: 0.35 },
        { i: 'brass', chord: ['x---....x---....', 'x---....x-x-x---'], at: 45, v: 0.2, rev: 0.3, from: 1 },
        { i: 'kick', drum: ['X...X...X...X...', 'X...X...X.x.X.x.'], v: 0.5, from: 2 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.32, rev: 0.25, from: 2 },
        { i: 'hat', drum: 'x.x.x.x.x.x.x.x.', v: 0.1, from: 2, pan: 0.25 },
    ] },
    win: { bpm: 88, bars: ['Bb', 'C', 'F', 'F'], parts: [
        { i: 'musicBox', v: 0.34, rev: 0.55, dly: 0.3, tune: 'D5:4 F5:4 Bb5:8 E5:4 G5:4 C6:8 A5:4 C6:4 F5:20 -:4' },
        { i: 'strings', chord: ['x-------x-------', 'x-------x-------', 'x---------------', 'x-------........'], at: 57, v: 0.2, rev: 0.45 },
        { i: 'bass', bass: ['r...5...r...5...', 'r...5...r...5...', 'r---------------', '................'], at: 33, v: 0.34 },
    ] },
};
