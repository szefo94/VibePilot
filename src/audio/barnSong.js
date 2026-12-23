/**
 * The song of the barn at harvest, in the format of songs.js: a village band on a wagon, original to the game. An oberek, the
 * quick round dance of Mazovia in three, for a fiddle, a double bass and a drum; for the Bison the same band plays a heavy polka.
 */
const OBEREK = 'A5:2 F#5:2 D5:4 F#5:4 A5:2 B5:2 A5:4 F#5:4 E5:2 F#5:2 G5:2 F#5:2 E5:4 F#5:4 D5:8 B5:2 A5:2 G5:4 B5:4 A5:2 G5:2 F#5:4 A5:4 G5:2 F#5:2 E5:4 C#5:4 D5:8 A4:4 '
    + 'B4:2 D5:2 F#5:4 B5:4 B5:2 A5:2 G5:4 D5:4 A5:2 G5:2 F#5:4 D5:4 E5:8 A4:4 G5:2 A5:2 B5:4 G5:4 F#5:2 G5:2 A5:4 D5:4 C#5:2 E5:2 G5:2 E5:2 C#5:4 D5:12';

export const barn = {
    fly: { bpm: 162, steps: 12, bars: ['D', 'D', 'A', 'D', 'G', 'D', 'A', 'D', 'Bm', 'G', 'D', 'A', 'G', 'D', 'A', 'D'], parts: [
        { i: 'violin', v: 0.22, rev: 0.3, pan: -0.15, on: '110', tune: OBEREK },
        { i: 'whistle', v: 0.12, rev: 0.4, pan: 0.3, on: '001', tune: OBEREK },
        { i: 'upright', bass: ['r...........', 'r.......5...'], at: 33, v: 0.42 },
        { i: 'uke', chord: ['....x...x...', '....x...x.x.'], at: 62, v: 0.17, pan: 0.3 },
        { i: 'brush', drum: ['x...o...x...', 'x...o.o.x...'], v: 0.12, pan: 0.2 },
        { i: 'kickSoft', drum: 'X...........', v: 0.34, from: 1 },
        { i: 'clap', drum: ['............', '....x...x...'], v: 0.12, rev: 0.3, pan: -0.3, from: 1 },
        { i: 'strings', arp: ['0.1.2.1.2.1.', '0.2.1.2.1.2.'], at: 57, v: 0.13, pan: -0.3, from: 1 },
        { i: 'tuba', bass: 'r.......5...', at: 33, v: 0.26, from: 2 },
        { i: 'snare', drum: ['x...o.o.X...', 'x.o.o.o.X.o.'], v: 0.16, rev: 0.2, pan: 0.15, from: 2 },
    ] },
    boss: { bpm: 138, bars: ['Am', 'Am', 'E', 'Am', 'Dm', 'Am', 'E', 'E', 'F', 'C', 'Dm', 'Am', 'Dm', 'Am', 'E', 'E'], parts: [
        { i: 'violin', v: 0.24, rev: 0.25, pan: -0.15, tune: 'A4:2 B4:2 C5:2 D5:2 E5:4 A5:4 G5:2 E5:2 C5:2 E5:2 A4:8 B4:2 C5:2 D5:2 E5:2 G#5:4 B5:4 A5:4 E5:4 C5:8 F5:2 E5:2 D5:2 F5:2 A5:4 D5:4 E5:2 D5:2 C5:2 E5:2 A5:8 G#5:2 B5:2 G#5:2 E5:2 D5:4 B4:4 E5:12 -:4 '
            + 'C6:2 A5:2 F5:4 A5:2 C6:2 A5:4 G5:2 E5:2 C5:4 E5:2 G5:2 E5:4 F5:2 A5:2 D6:4 A5:2 F5:2 D5:4 E5:2 A5:2 C6:4 A5:8 D6:2 A5:2 F5:4 D5:4 F5:4 C6:2 A5:2 E5:4 C5:4 E5:4 B4:2 D5:2 G#5:2 B5:2 E5:2 G#5:2 B5:2 D6:2 E6:8 E5:4 -:4' },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r.3.5...'], at: 33, v: 0.36 },
        { i: 'chipBass', bass: 'r.r.r.r.r.r.5.5.', at: 33, v: 0.16 },
        { i: 'uke', chord: '..x...x...x...x.', at: 62, v: 0.18, pan: 0.3 },
        { i: 'kick', drum: 'X...x...X...x...', v: 0.46 },
        { i: 'snare', drum: ['..x...x...x...x.', '..x...x...x.x.xx'], v: 0.2, rev: 0.2, pan: 0.15 },
        { i: 'brass', chord: ['x---....x-x-....', 'x---....x-x-x---'], at: 57, v: 0.17, rev: 0.25, from: 1 },
        { i: 'taiko', drum: ['X.......X.......', 'X.....X.X...x.x.'], v: 0.42, rev: 0.3, from: 1 },
        { i: 'clap', drum: '....x.......x...', v: 0.16, rev: 0.25, pan: -0.3, from: 2 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.17, from: 2 },
    ] },
    win: { bpm: 168, steps: 12, bars: ['G', 'A', 'D', 'D'], parts: [
        { i: 'violin', v: 0.3, rev: 0.35, tune: 'G5:2 A5:2 B5:4 D6:4 C#6:2 B5:2 A5:4 E5:4 F#5:2 A5:2 D6:8 D6:8 -:4' },
        { i: 'uke', chord: ['x...x...x...', 'x...x...x...', 'x...x...x...', 'x...........'], at: 62, v: 0.22 },
        { i: 'tuba', bass: ['r...5...5...', 'r...5...5...', 'r...5...5...', 'r-------....'], at: 33, v: 0.36 },
        { i: 'clap', drum: ['....x...x...', '....x...x...', 'x...x...x...', 'X...........'], v: 0.2, rev: 0.3 },
        { i: 'snare', drum: ['x...o.o.X...', 'x...o.o.X...', 'x.x.x.x.xxxx', 'X...........'], v: 0.18, rev: 0.25 },
    ] },
};
