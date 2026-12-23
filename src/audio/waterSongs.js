/** The songs of the Toybox places in the water, in the format of songs.js. Every tune is original to the game. */

const LADY = 'G5:6 Ab5:2 G5:4 Eb5:4 D5:2 Eb5:2 C5:4 Ab5:6 G5:2 Eb5:4 D5:4 F5:4 B5:4 C6:6 B5:2 C6:4 Ab5:4 F5:4 C5:4 Eb5:4 Ab5:4 C6:4 B5:8 G5:4 '
    + 'Bb5:6 G5:2 Eb5:4 F5:4 D5:4 Bb5:4 Ab5:6 G5:2 F5:4 G5:4 Eb5:4 C5:4 F5:4 Ab5:4 Db6:4 D6:4 B5:4 G5:4 Eb5:4 G5:4 C6:4 B5:8 -:4';

/** The lake: under water a slow song of bubbles, on it a barcarole, rocking like a boat at its rope. Its boss is a reel, in both senses. */
export const lake = {
    under: { bpm: 76, bars: ['Gmaj7', 'Cmaj7', 'Gmaj7', 'Cmaj7', 'Em7', 'Cmaj7', 'Am7', 'Dsus4', 'Em7', 'Am7', 'Cmaj7', 'Gmaj7', 'Am7', 'Bm7', 'Cmaj7', 'Dsus4'], parts: [
        { i: 'vibes', v: 0.26, rev: 0.6, dly: 0.35, tune: 'B4:8 D5:8 E5:12 -:4 F#5:6 D5:6 B4:4 G4:12 -:4 B4:6 E5:6 G5:4 E5:16 C5:6 E5:6 A5:4 G5:8 D5:4 -:4 G5:8 B5:8 A5:12 -:4 G5:6 E5:6 B4:4 D5:12 -:4 E5:6 G5:6 C6:4 B5:8 F#5:8 E5:6 G5:6 B5:4 A5:12 -:4' },
        { i: 'nebula', chord: 'x---------------', at: 59, v: 0.24, rev: 0.5, rel: 1.3 },
        { i: 'sub', bass: 'r---------------', at: 31, v: 0.24, rel: 0.6 },
        { i: 'marimba', arp: ['0..1..2..3..2.1.', '0..2..1..3..4.2.'], at: 59, v: 0.13, pan: -0.3, rev: 0.45, dly: 0.25 },
        { i: 'bubble', drum: ['..o.......x..o..', '......o.........', 'o..o........o...', '.........o..x...'], v: 0.13, pan: 0.45, rev: 0.6, dly: 0.35 },
        { i: 'gurgle', drum: ['................', '....x...........', '................', '................', '................', '................', '..........o.....', '................'], v: 0.17, pan: -0.5, rev: 0.6 },
        { i: 'glass', arp: ['3---------------', '................'], at: 74, v: 0.06, pan: 0.25, rev: 0.7, from: 1 },
        { i: 'kickSoft', drum: 'X.....x.X.......', v: 0.3, from: 2 },
        { i: 'pizz', arp: '0.1.2.1.3.1.2.1.', at: 62, v: 0.14, pan: 0.3, rev: 0.3, from: 2 },
        { i: 'shaker', drum: 'o.x.o.x.o.x.o.x.', v: 0.06, from: 2 },
    ] },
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

/**
 * The deep, at night: a sonar that listens into the dark (always the same note, and what comes back of it), a sea that breathes, and
 * now and then a music box far down. The sonar is lower and softer than the one the player sends out. Its bosses are gentry
 * (Madame Lantern, Professor Glove): a waltz in a sunken ballroom, kin to those of hauntedSongs.js.
 */
export const deep = {
    fly: { bpm: 64, gain: 0.85, bars: ['Dm', 'Dm', 'Bbmaj7', 'Bbmaj7', 'Gm', 'Gm', 'Asus4', 'A', 'Dm', 'Eb', 'Dm', 'Dm', 'Bb', 'Gm', 'Asus4', 'A'], parts: [
        { i: 'sonar', v: 0.28, rev: 0.7, dly: 0.35, tune: 'A5:2 -:14 -:16 A5:2 -:14 -:16 A5:2 -:14 -:16 A5:2 -:14 -:16 A5:2 -:14 -:16 A5:2 -:14 -:16 A5:2 -:14 -:16 A5:2 -:14 -:16' },
        { i: 'sonar', v: 0.07, rev: 0.9, pan: 0.6, tune: '-:16 -:4 A5:2 -:10 -:16 -:16 -:16 -:10 A5:2 -:4 -:16 -:16 -:16 -:2 A5:2 -:12 -:16 -:16 -:16 -:8 A5:2 -:6 -:16 -:16' },
        { i: 'nebula', chord: 'x---------------', at: 50, v: 0.27, rev: 0.6, rel: 1.5 },
        { i: 'sub', bass: 'r---------------', at: 31, v: 0.34, rel: 0.7 },
        { i: 'musicBox', v: 0.15, rev: 0.75, dly: 0.5, pan: -0.25, on: '01', tune: 'A5:6 F5:6 D5:4 E5:4 F5:8 -:4 D5:6 F5:6 C6:4 A5:12 -:4 Bb5:6 G5:6 D5:4 G5:4 Bb5:8 -:4 A5:8 E5:8 C#5:12 -:4 D5:6 F5:6 A5:4 Bb5:6 G5:6 Eb5:4 A5:12 -:4 F5:6 E5:2 D5:8 Bb5:6 F5:6 D5:4 G5:6 D5:6 Bb4:4 E5:8 D5:8 C#5:12 -:4' },
        { i: 'glass', arp: ['................', '2---------------', '................', '3-----------....'], at: 69, v: 0.08, pan: 0.35, rev: 0.8, on: '10' },
        { i: 'gurgle', drum: ['................', '................', '................', '........o.......'], v: 0.13, pan: 0.5, rev: 0.7 },
        { i: 'kickSoft', drum: 'x.o.............', v: 0.32, rev: 0.4, from: 1 },
        { i: 'taiko', drum: ['X.....x.........', 'X.....x.....x...'], v: 0.32, rev: 0.6, from: 2 },
        { i: 'strings', arp: '0.0.1.1.0.0.2.2.', at: 52, v: 0.16, rev: 0.4, from: 2 },
        { i: 'bass', bass: 'r.r.r.r.r.r.r.5.', at: 33, v: 0.2, from: 2 },
    ] },
    boss: { bpm: 138, steps: 12, bars: ['Cm', 'Cm', 'Ab', 'G7', 'Cm', 'Fm', 'Ab', 'G7', 'Eb', 'Bb', 'Fm', 'Cm', 'Db', 'G7', 'Cm', 'G7'], parts: [
        { i: 'harpsichord', v: 0.28, rev: 0.5, dly: 0.15, on: '10', tune: LADY },
        { i: 'violin', v: 0.23, rev: 0.55, on: '01', tune: LADY },
        { i: 'sonar', v: 0.16, rev: 0.6, tune: 'G5:2 -:10 -:12 -:12 -:12 G5:2 -:10 -:12 -:12 -:12 G5:2 -:10 -:12 -:12 -:12 -:12 G5:2 -:10 -:12 -:12' },
        { i: 'organ', bass: 'r-----------', at: 36, v: 0.22, rev: 0.45 },
        { i: 'tuba', bass: ['r---........', '5---........'], at: 33, v: 0.34 },
        { i: 'pizz', chord: '....x...x...', at: 60, v: 0.22, pan: -0.3, rev: 0.4 },
        { i: 'glass', chord: 'x-----------', at: 67, v: 0.1, pan: 0.3, rev: 0.7, rel: 0.4 },
        { i: 'taiko', drum: ['X...........', 'X.......x.x.'], v: 0.46, rev: 0.5 },
        { i: 'bubble', drum: ['..........o.', '............', '....o.......', '......x..o..'], v: 0.15, pan: 0.5, rev: 0.6 },
        { i: 'choir', chord: 'x-----------', at: 60, v: 0.17, rev: 0.6, from: 2, rel: 0.3 },
        { i: 'strings', arp: '0.0.1.1.2.2.', at: 57, v: 0.2, from: 2 },
        { i: 'kick', drum: 'X...x...x...', v: 0.42, from: 2 },
        { i: 'snare', drum: ['....x...x...', '....x...x.xx'], v: 0.24, rev: 0.35, from: 2 },
    ] },
    win: { bpm: 88, bars: ['Bb', 'C', 'F', 'F'], parts: [
        { i: 'musicBox', v: 0.34, rev: 0.55, dly: 0.3, tune: 'D5:4 F5:4 Bb5:8 E5:4 G5:4 C6:8 A5:4 C6:4 F5:20 -:4' },
        { i: 'strings', chord: ['x-------x-------', 'x-------x-------', 'x---------------', 'x-------........'], at: 57, v: 0.2, rev: 0.45 },
        { i: 'bass', bass: ['r...5...r...5...', 'r...5...r...5...', 'r---------------', '................'], at: 33, v: 0.34 },
    ] },
};
