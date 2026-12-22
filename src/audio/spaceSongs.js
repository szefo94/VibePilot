/** The songs of the Toybox places with a space theme, in the format of songs.js. Every tune is original to the game. */

/** The blanket fort: a tin march for mission control, whistled. Its boss marches too, by clockwork. */
export const fort = {
    fly: { bpm: 118, bars: ['D', 'D', 'G', 'A', 'D', 'Bm', 'Em', 'A', 'G', 'G', 'D', 'Bm', 'Em', 'A', 'D', 'D'], parts: [
        { i: 'whistle', v: 0.26, rev: 0.35, dly: 0.2, on: '01', tune: 'D5:4 F#5:4 A5:8 F#5:4 A5:4 D6:8 B5:6 A5:2 G5:4 B5:4 A5:12 E5:4 D5:4 F#5:4 A5:8 F#5:4 B5:4 D6:8 E6:6 D6:2 B5:4 G5:4 A5:14 -:2 '
            + 'B5:4 D6:4 G5:8 B5:4 D6:4 E6:8 D6:6 A5:2 F#5:8 B5:6 F#5:2 D5:8 E5:4 G5:4 B5:8 C#6:4 B5:4 A5:4 G5:4 F#5:4 A5:4 D6:8 D6:12 -:4' },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r.3.5...'], at: 33, v: 0.4 },
        { i: 'pizz', arp: ['..1...2...1...2.', '..1.2.1...1.2.3.'], at: 60, v: 0.2, pan: -0.3 },
        { i: 'musicBox', arp: '3...2...4...2...', at: 77, v: 0.13, pan: 0.4, rev: 0.45, dly: 0.3 },
        { i: 'brush', drum: 'o.xoo.x.o.xoo.xo', v: 0.13, pan: 0.2 },
        { i: 'snareSoft', drum: ['x..xx.x.x..xx.x.', 'x..xx.x.x.xxx.xx'], v: 0.2, from: 1 },
        { i: 'kickSoft', drum: 'X.......X.......', v: 0.36, from: 1 },
        { i: 'brass', chord: ['x---....x---....', 'x---....x-x-x---'], at: 57, v: 0.13, from: 2, rev: 0.25 },
        { i: 'strings', arp: '0.0.0.0.1.1.2.2.', at: 62, v: 0.15, from: 2 },
        { i: 'bass', bass: 'r.r.5.r.r.r.5.o.', at: 33, v: 0.24, from: 2 },
    ] },
    boss: { bpm: 124, bars: ['Dm', 'Dm', 'Gm', 'A7', 'Dm', 'Dm', 'Bb', 'A7', 'Gm', 'Gm', 'Dm', 'Dm', 'Bb', 'C', 'A7', 'A7'], parts: [
        { i: 'chipBass', bass: ['r.r.o.r.r.r.o.5.', 'r.r.o.r.r.3.5.o.'], at: 33, v: 0.32 },
        { i: 'wood', drum: 'x.o.x.o.x.o.x.oo', v: 0.2, pan: 0.35 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x.x.'], v: 0.5, rev: 0.3 },
        { i: 'brass', v: 0.26, rev: 0.3, tune: 'D4:4 D4:2 F4:2 A4:8 G4:4 F4:2 E4:2 D4:8 G4:4 G4:2 Bb4:2 D5:8 C#5:4 A4:4 E4:8 D4:4 D4:2 F4:2 A4:8 D5:4 C5:2 A4:2 F4:8 D5:6 C5:2 Bb4:8 A4:12 -:4 '
            + 'Bb4:4 G4:4 D5:8 D5:4 Bb4:4 G4:8 A4:4 F4:4 D5:8 F5:4 E5:4 D5:8 D5:4 Bb4:4 F5:8 G5:4 E5:4 C5:8 C#5:4 E5:4 A5:8 A5:12 -:4' },
        { i: 'toyPiano', arp: ['0.3.1.4.2.4.1.3.', '0.3.1.4.2.5.4.2.'], at: 72, v: 0.15, pan: -0.35, on: '01', dly: 0.25 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.2 },
        { i: 'kick', drum: ['X...X...X...X...', 'X...X...X.x.X.x.'], v: 0.52, from: 2 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.36, rev: 0.2, from: 2 },
        { i: 'hat', drum: 'x.x.x.x.x.x.x.x.', v: 0.11, from: 2, pan: 0.25 },
    ] },
    win: { bpm: 118, bars: ['G', 'A', 'D', 'D'], parts: [
        { i: 'brass', v: 0.3, rev: 0.35, tune: 'B3:4 D4:4 G4:8 C#4:4 E4:4 A4:8 F#4:4 A4:4 D5:20 -:4' },
        { i: 'musicBox', chord: ['x.......x.......', 'x.......x.......', 'x.x.x.x.x.......', '................'], at: 76, v: 0.24, rev: 0.4 },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r...5...', 'r---------------', '................'], at: 33, v: 0.42 },
        { i: 'snareSoft', drum: ['x..xx.x.x..xx.x.', 'x..xx.x.xxxxxxxx', 'X...............', '................'], v: 0.24 },
    ] },
};

/** The garden at night: a lullaby in three over crickets, with the five notes of the bottles in it. Its boss is a tea dance gone wrong. */
export const garden = {
    fly: { bpm: 104, bars: ['C', 'C', 'Am', 'F', 'C', 'Em', 'F', 'G', 'Am', 'Am', 'F', 'C', 'Dm', 'F', 'G', 'C'], parts: [
        { i: 'musicBox', v: 0.26, rev: 0.5, dly: 0.35, on: '01', tune: 'E5:4 G5:4 C6:8 A5:4 G5:4 E5:8 C5:4 E5:4 A5:8 A5:4 G5:4 F5:8 G5:4 E5:4 C5:8 B4:4 E5:4 G5:8 A5:6 C6:2 A5:8 G5:12 -:4 '
            + 'A5:4 C6:4 E6:8 C6:4 A5:4 E5:8 F5:4 A5:4 C6:8 G5:4 E5:4 C5:8 D5:4 F5:4 A5:8 C6:4 A5:4 F5:8 D5:4 G5:4 B5:8 C6:12 -:4' },
        { i: 'pad', chord: 'x---------------', at: 57, v: 0.15, rev: 0.5 },
        { i: 'pizz', arp: ['0...2...1...2...', '0...2...1.2.3...'], at: 60, v: 0.18, pan: -0.3 },
        { i: 'bass', bass: ['r.......5.......', 'r.......5...3...'], at: 33, v: 0.26 },
        { i: 'whistle', arp: '........4.......', at: 72, v: 0.07, pan: 0.5, rev: 0.6, dly: 0.45, from: 1 },
        { i: 'brush', drum: 'o...x...o...x.o.', v: 0.11, pan: 0.2, from: 1 },
        { i: 'kickSoft', drum: 'X.......X.......', v: 0.28, from: 2 },
        { i: 'strings', arp: '0.1.2.1.0.1.2.3.', at: 62, v: 0.13, from: 2 },
        { i: 'toyPiano', arp: '4.......2.....3.', at: 77, v: 0.1, pan: 0.35, rev: 0.4, from: 2 },
    ] },
    boss: { bpm: 132, bars: ['Am', 'Am', 'F', 'E', 'Am', 'Am', 'Dm', 'E', 'F', 'G', 'C', 'Am', 'Dm', 'F', 'E', 'E'], parts: [
        { i: 'chipBass', bass: ['r.r.r.o.r.r.5.o.', 'r.r.r.o.r.3.5.o.'], at: 33, v: 0.32 },
        { i: 'whistle', v: 0.25, rev: 0.4, dly: 0.25, tune: 'A4:4 C5:4 E5:6 D5:2 C5:4 E5:4 A5:8 A5:6 G5:2 F5:4 C5:4 B4:4 E5:4 G#5:8 A5:4 E5:4 C5:6 B4:2 A4:4 C5:4 E5:8 F5:6 E5:2 D5:4 F5:4 E5:12 -:4 '
            + 'A5:4 F5:4 C5:8 B5:4 G5:4 D5:8 G5:4 E5:4 C6:8 A5:4 E5:4 C5:8 D5:4 F5:4 A5:8 C6:4 A5:4 F5:8 E5:4 G#5:4 B5:8 E5:12 -:4' },
        { i: 'toyPiano', arp: ['0.3.1.4.2.4.1.3.', '0.3.1.4.2.5.4.2.'], at: 72, v: 0.15, pan: -0.35, dly: 0.2 },
        { i: 'taiko', drum: ['X.....X...X.....', 'X.....X...X.x.x.'], v: 0.46, rev: 0.3 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.2 },
        { i: 'wood', drum: 'x.oox.oox.oox.o.', v: 0.16, pan: 0.35 },
        { i: 'brass', chord: ['x---....x-x-....', 'x---....x-x-x---'], at: 57, v: 0.16, rev: 0.25, from: 1 },
        { i: 'kick', drum: ['X...X...X...X...', 'X...X...X.x.X.x.'], v: 0.5, from: 2 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.34, rev: 0.2, from: 2 },
        { i: 'hat', drum: 'x.x.x.x.x.x.x.x.', v: 0.11, from: 2, pan: 0.25 },
    ] },
    win: { bpm: 112, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'musicBox', v: 0.34, rev: 0.45, dly: 0.25, tune: 'A4:4 C5:4 F5:8 B4:4 D5:4 G5:8 E5:4 G5:4 C6:20 -:4' },
        { i: 'strings', chord: ['x-------x-------', 'x-------x-------', 'x---------------', 'x-------........'], at: 57, v: 0.2, rev: 0.4 },
        { i: 'bass', bass: ['r...5...r...5...', 'r...5...r...5...', 'r---------------', '................'], at: 33, v: 0.34 },
        { i: 'kickSoft', drum: ['X.......X.......', 'X.......X.......', 'X...............', '................'], v: 0.34 },
    ] },
};

/** The planetarium: the music of the spheres, wheels within wheels. Its boss is an organ toccata by a projector with a short circuit. */
export const planetarium = {
    fly: { bpm: 96, bars: ['F', 'F', 'Dm', 'Bb', 'F', 'Am', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'F', 'Gm', 'Bb', 'C', 'F'], parts: [
        { i: 'strings', v: 0.24, rev: 0.5, on: '01', tune: 'C5:8 F5:8 A5:12 G5:4 F5:8 D5:8 D5:4 F5:4 Bb5:8 A5:12 F5:4 E5:4 C5:4 A5:8 Bb5:4 A5:4 G5:4 F5:4 G5:12 -:4 '
            + 'A5:8 D5:8 F5:12 E5:4 D5:4 F5:4 Bb5:8 A5:12 C5:4 D5:4 G5:4 Bb5:8 A5:4 G5:4 F5:4 D5:4 E5:4 G5:4 C6:8 F5:12 -:4' },
        { i: 'musicBox', arp: ['0.2.4.2.0.2.4.2.', '0.2.4.5.4.2.4.2.'], at: 72, v: 0.14, pan: -0.35, rev: 0.45, dly: 0.35 },
        { i: 'pad', chord: 'x---------------', at: 57, v: 0.15, rev: 0.5 },
        { i: 'bass', bass: ['r.......5.......', 'r.......5...3...'], at: 33, v: 0.27 },
        { i: 'toyPiano', arp: '3.....1.....2...', at: 76, v: 0.1, pan: 0.4, dly: 0.4, from: 1 },
        { i: 'wood', drum: 'x.......o.......', v: 0.14, pan: 0.3 },
        { i: 'brush', drum: 'o...x...o...x...', v: 0.11, pan: -0.2, from: 1 },
        { i: 'kickSoft', drum: 'X.......X.......', v: 0.3, from: 2 },
        { i: 'pizz', arp: '0.1.2.1.3.1.2.1.', at: 60, v: 0.18, from: 2 },
        { i: 'brass', chord: ['x-------x-------', 'x-------x---x---'], at: 57, v: 0.12, from: 2, rev: 0.3 },
    ] },
    boss: { bpm: 128, bars: ['Dm', 'Dm', 'Bb', 'A7', 'Dm', 'Gm', 'Bb', 'A7', 'F', 'C', 'Gm', 'Dm', 'Bb', 'Gm', 'A7', 'A7'], parts: [
        { i: 'chipBass', bass: ['r.r.o.r.5.r.o.r.', 'r.r.o.r.5.r.3.5.'], at: 33, v: 0.32 },
        { i: 'brass', v: 0.25, rev: 0.35, tune: 'A4:2 G4:2 A4:8 D4:4 F4:4 E4:4 D4:8 D5:4 C5:2 Bb4:2 F4:8 E4:4 G4:4 C#5:8 D5:4 A4:4 F4:4 A4:4 Bb4:4 D5:4 G4:8 F4:4 Bb4:4 D5:4 F5:4 E5:12 -:4 '
            + 'C5:4 F5:4 A4:8 G4:4 C5:4 E5:8 D5:4 Bb4:4 G4:8 F4:4 A4:4 D5:8 D5:4 F5:4 Bb4:8 G4:4 Bb4:4 D5:8 C#5:4 E5:4 A4:8 A4:12 -:4' },
        { i: 'toyPiano', arp: ['0.1.2.3.4.3.2.1.', '0.1.2.3.4.5.4.3.'], at: 72, v: 0.16, pan: -0.35, dly: 0.2 },
        { i: 'strings', arp: '0.0.1.1.2.2.3.3.', at: 57, v: 0.2 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x.x.'], v: 0.48, rev: 0.3 },
        { i: 'wood', drum: 'x.x.o.x.x.x.o.oo', v: 0.17, pan: 0.35 },
        { i: 'pad', chord: 'x---------------', at: 57, v: 0.14, rev: 0.4, from: 1 },
        { i: 'kick', drum: ['X...X...X...X...', 'X...X...X.x.X.x.'], v: 0.5, from: 2 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.35, rev: 0.2, from: 2 },
        { i: 'hat', drum: 'x.x.x.x.x.x.x.x.', v: 0.11, from: 2, pan: 0.25 },
    ] },
    win: { bpm: 104, bars: ['Bb', 'C', 'F', 'F'], parts: [
        { i: 'brass', v: 0.28, rev: 0.4, tune: 'D4:4 F4:4 Bb4:8 E4:4 G4:4 C5:8 A4:4 C5:4 F5:20 -:4' },
        { i: 'musicBox', arp: ['0.2.4.2.0.2.4.2.', '0.2.4.2.0.2.4.2.', '0.1.2.3.4.5.6...', '................'], at: 72, v: 0.2, rev: 0.45 },
        { i: 'strings', chord: ['x-------x-------', 'x-------x-------', 'x---------------', 'x-------........'], at: 57, v: 0.2, rev: 0.4 },
        { i: 'bass', bass: ['r...5...r...5...', 'r...5...r...5...', 'r---------------', '................'], at: 33, v: 0.34 },
        { i: 'kickSoft', drum: ['X.......X.......', 'X.......X.......', 'X...............', '................'], v: 0.34 },
    ] },
};
