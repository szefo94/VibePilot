/**
 * The song of the living-room aquarium, in the format of songs.js; the tune is original to the game. In calm water a slow waltz of
 * vibes, harp and bubbles, warm as the room beyond the glass. Mr Pleco gets a caretaker's march: a tuba in slippers, and a bunch of keys.
 */
export const aquarium = {
    fly: { bpm: 88, steps: 12, bars: ['Fmaj7', 'G', 'Em7', 'Am7', 'Dm7', 'G', 'Cmaj7', 'Cmaj7', 'Fmaj7', 'G', 'Em7', 'Am7', 'Dm7', 'Fmaj7', 'Gsus4', 'G'], parts: [
        { i: 'vibes', v: 0.27, rev: 0.55, dly: 0.3, tune: 'A5:4 C6:4 E6:4 D6:6 B5:6 G5:4 B5:4 D6:4 C6:6 A5:6 F5:4 A5:4 C6:4 B5:6 G5:6 E5:4 G5:4 B5:4 G5:8 -:4 '
            + 'C6:4 A5:2 C6:2 E6:4 D6:4 B5:2 D6:2 G6:4 E6:4 D6:4 B5:4 C6:4 E6:4 A5:4 A5:4 F5:4 D5:4 C6:4 A5:4 E5:4 G5:4 C6:4 D6:4 B5:8 -:4' },
        { i: 'harp', arp: ['0.1.2.3.2.1.', '0.2.1.3.2.4.'], at: 57, v: 0.18, pan: -0.3, rev: 0.45 },
        { i: 'nebula', chord: 'x-----------', at: 57, v: 0.17, rev: 0.5, rel: 1.2 },
        { i: 'sub', bass: 'r-----------', at: 33, v: 0.24, rel: 0.5 },
        { i: 'bubble', drum: ['..o.....x.o.', '......o.....', 'o..o......x.', '.....o..o...'], v: 0.15, pan: 0.45, rev: 0.6, dly: 0.35 },
        { i: 'gurgle', drum: ['............', '............', '............', '....x.......', '............', '............', '........o...', '............'], v: 0.14, pan: -0.5, rev: 0.6 },
        { i: 'musicBox', arp: ['............', '....3...4...'], at: 76, v: 0.1, pan: 0.3, rev: 0.6, dly: 0.3, on: '01' },
        { i: 'pizz', chord: '....x...x...', at: 60, v: 0.15, pan: 0.25, rev: 0.3, from: 1 },
        { i: 'bass', bass: 'r...........', at: 33, v: 0.24, from: 1 },
        { i: 'marimba', arp: '0.1.2.1.3.1.', at: 60, v: 0.17, pan: -0.2, rev: 0.3, from: 2 },
        { i: 'kickSoft', drum: 'X...........', v: 0.32, from: 2 },
        { i: 'shaker', drum: 'o...x...x.o.', v: 0.07, from: 2 },
    ] },
    boss: { bpm: 126, bars: ['Am', 'Am', 'Dm', 'E', 'Am', 'F', 'Dm', 'E', 'C', 'G', 'Dm', 'Am', 'F', 'Dm', 'E', 'E'], parts: [
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r.r.5...'], at: 33, v: 0.36 },
        { i: 'marimba', v: 0.29, rev: 0.3, dly: 0.15, tune: 'A4:4 C5:2 E5:2 A5:4 E5:4 C5:4 E5:2 C5:2 A4:8 D5:4 F5:2 A5:2 D6:4 A5:4 G#5:4 B5:4 E5:8 A5:2 E5:2 C5:2 E5:2 A5:4 C6:4 C6:4 A5:4 F5:8 F5:4 A5:4 D5:4 F5:4 E5:4 G#5:4 B5:4 -:4 '
            + 'E5:4 G5:2 C6:2 E6:4 C6:4 D6:4 B5:4 G5:8 F5:4 A5:2 D6:2 F6:4 D6:4 E6:4 C6:4 A5:8 C6:4 A5:2 C6:2 F6:4 C6:4 D6:4 A5:4 F5:8 E5:2 G#5:2 B5:2 E6:2 G#5:4 B5:4 E5:12 -:4' },
        { i: 'pizz', chord: '..x...x...x...x.', at: 60, v: 0.2, pan: -0.3 },
        { i: 'bubble', drum: ['....o.......x.o.', '..o.....o.......'], v: 0.18, pan: 0.45, rev: 0.5, dly: 0.25 },
        { i: 'wood', drum: 'x...x.o.x...x.oo', v: 0.16, pan: 0.3 },
        { i: 'bell', arp: ['................', '3.......4.......'], at: 79, v: 0.06, pan: 0.4, rev: 0.4 }, // his keys
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x...'], v: 0.36, rev: 0.3 },
        { i: 'vibes', arp: '0.2.1.2.0.2.1.3.', at: 64, v: 0.13, pan: 0.2, rev: 0.4 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.2, from: 2 },
        { i: 'brass', chord: ['x---....x-x-....', 'x---....x-x-x---'], at: 57, v: 0.14, rev: 0.25, from: 2 },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.42, from: 2 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.28, rev: 0.2, from: 2 },
    ] },
    win: { bpm: 100, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'vibes', v: 0.34, rev: 0.5, dly: 0.25, tune: 'A5:4 C6:4 F6:8 B5:4 D6:4 G6:8 E6:4 C6:4 G5:4 E5:4 C6:12 -:4' },
        { i: 'harp', arp: ['0.1.2.3.4.3.2.1.', '0.1.2.3.4.3.2.1.', '0.1.2.3.4.5.6.7.', '................'], at: 57, v: 0.24, rev: 0.4 },
        { i: 'bass', bass: ['r...5...r...5...', 'r...5...r...5...', 'r---------------', '................'], at: 33, v: 0.34 },
        { i: 'bubble', drum: ['..o...o...o...o.', '..o...o...o.o.o.', 'o.o.o.o.o.o.o.o.', '..o.....o.......'], v: 0.2, pan: 0.3, rev: 0.5 },
    ] },
};
