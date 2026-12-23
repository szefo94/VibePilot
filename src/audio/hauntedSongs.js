/**
 * Songs for haunted houses and their gentry, in the format of songs.js: harpsichord, pipe organ, a fiddle and a music box in three-four
 * time. Merry, but nobody has danced here for a hundred years. Original to the game.
 *
 *   attic      the stormy attic and its Count Brolly
 *   officers   a mazurka for the two nutcrackers (General Nut on Christmas Eve, the Nutcracker on the road rug)
 * The gentry of the deep have theirs in waterSongs.js, Professor Nova his organ in spaceSongs.js.
 */
const WALTZ = 'A4:2 B4:2 C5:4 E5:4 A5:6 E5:2 C5:4 B4:2 C5:2 D5:4 G#5:4 A5:8 -:4 G5:4 E5:4 C5:4 D5:2 E5:2 F5:4 B5:4 B5:6 G#5:2 E5:4 C5:2 B4:2 A4:4 -:4 '
    + 'C6:6 A5:2 F5:4 G5:6 E5:2 C5:4 F5:2 E5:2 D5:4 A5:4 E5:8 -:4 F5:4 D5:4 Bb5:4 G#5:2 F5:2 E5:4 D5:4 C5:2 D5:2 E5:2 D5:2 C5:2 B4:2 A4:8 -:4';
const COUNT = 'D5:6 E5:2 F5:4 A5:8 F5:4 G5:6 A5:2 Bb5:4 A5:4 G5:4 E5:4 F5:6 E5:2 D5:4 D6:8 Bb5:4 Bb5:6 G5:2 Eb5:4 C#5:4 E5:4 A5:4 '
    + 'C6:6 A5:2 F5:4 E5:4 G5:4 C6:4 Bb5:6 A5:2 G5:4 F5:4 A5:4 D6:4 D6:2 C6:2 Bb5:4 F5:4 G5:4 Bb5:4 Eb6:4 E6:4 C#6:4 A5:4 G5:4 E5:4 C#5:4';

export const attic = {
    fly: { bpm: 122, steps: 12, bars: ['Am', 'Am', 'E7', 'Am', 'C', 'G7', 'E7', 'Am', 'F', 'C', 'Dm', 'Am', 'Bb', 'E7', 'Am', 'Am'], parts: [
        { i: 'musicBox', tune: WALTZ, v: 0.27, rev: 0.5, dly: 0.2, on: '100' },
        { i: 'violin', tune: WALTZ, v: 0.19, rev: 0.45, on: '010' },
        { i: 'harpsichord', tune: WALTZ, v: 0.24, rev: 0.4, on: '001' },
        { i: 'upright', bass: ['r-----------', '5-----------'], at: 33, v: 0.42 },
        { i: 'harpsichord', chord: '....x...x...', at: 60, v: 0.22, pan: -0.3, rev: 0.35 },
        { i: 'glass', chord: 'x-----------', at: 69, v: 0.07, pan: 0.3, rev: 0.7, rel: 0.6 },
        { i: 'pizz', arp: ['..2.3...4...', '..3.2...1...'], at: 64, v: 0.15, pan: 0.35, rev: 0.3, from: 1 },
        { i: 'wood', drum: ['x.......x...', 'x.....x...o.'], v: 0.1, from: 1, pan: 0.45, rev: 0.5 },
        { i: 'organ', chord: 'x-----------', at: 57, v: 0.12, rev: 0.5, from: 2, rel: 0.2 },
        { i: 'taiko', drum: ['X...........', 'X.......x...'], v: 0.34, from: 2, rev: 0.4 },
        { i: 'snareSoft', drum: '....x...x...', v: 0.13, from: 2, rev: 0.3 },
    ] },
    boss: { bpm: 150, steps: 12, bars: ['Dm', 'Dm', 'Gm', 'A7', 'Dm', 'Bb', 'Eb', 'A7', 'F', 'C', 'Gm', 'Dm', 'Bb', 'Eb', 'A7', 'A7'], parts: [
        { i: 'organ', tune: COUNT, v: 0.24, rev: 0.5, on: '01' },
        { i: 'violin', tune: COUNT, v: 0.25, rev: 0.4, pan: 0.15, on: '10' },
        { i: 'organ', bass: 'r-----------', at: 38, v: 0.24, rev: 0.4 },
        { i: 'harpsichord', arp: ['0.1.2.3.2.1.', '0.2.1.3.2.4.'], at: 62, v: 0.25, pan: -0.3, rev: 0.3 },
        { i: 'tuba', bass: ['r---........', '5---........'], at: 33, v: 0.36 },
        { i: 'pizz', chord: '....x...x...', at: 62, v: 0.2, pan: 0.3, rev: 0.3 },
        { i: 'choir', chord: 'x-----------', at: 62, v: 0.17, rev: 0.6, rel: 0.3 },
        { i: 'taiko', drum: ['X...........', 'X.......x.x.'], v: 0.46, rev: 0.45 },
        { i: 'bell', arp: ['0...........', '............', '............', '............'], at: 74, v: 0.13, rev: 0.6 },
        { i: 'strings', arp: ['0.1.2.3.2.1.', '0.1.2.1.2.1.'], at: 57, v: 0.24, from: 2, rev: 0.3 },
        { i: 'kick', drum: 'X...x...x...', v: 0.42, from: 2 },
        { i: 'snare', drum: ['....x...x...', '....x...x.xx'], v: 0.24, from: 2, rev: 0.3 },
    ] },
    win: { bpm: 112, steps: 12, bars: ['F', 'G', 'A', 'A'], parts: [
        { i: 'musicBox', v: 0.32, rev: 0.6, tune: 'C6:4 F6:4 A6:4 B6:4 G6:4 D6:4 C#6:4 E6:4 A6:12 -:4' },
        { i: 'harpsichord', arp: ['0.1.2.3.2.1.', '0.1.2.3.2.1.', '0.1.2.3.4.5.', '6...........'], at: 60, v: 0.22, rev: 0.4, pan: -0.25 },
        { i: 'organ', chord: ['x-----------', 'x-----------', 'x-----------', 'x-------....'], at: 57, v: 0.17, rev: 0.6 },
        { i: 'upright', bass: ['r-----------', 'r-----------', 'r-----------', '------------'], at: 33, v: 0.45 },
    ] },
};

const MAZURKA = 'E5:3 F#5:1 G5:4 B5:4 E6:6 D6:2 B5:4 C6:3 B5:1 A5:4 E5:4 D#5:4 F#5:4 B5:4 G5:3 A5:1 B5:4 E5:4 G5:4 E5:4 C6:4 A5:3 G5:1 F5:4 C6:4 B5:8 F#5:4 '
    + 'D6:3 C6:1 B5:4 G5:4 A5:4 F#5:4 D5:4 C6:3 B5:1 A5:4 C6:4 B5:4 G5:4 E5:4 E5:4 G5:4 C6:4 F5:4 A5:4 C6:4 D#6:3 C6:1 B5:4 A5:4 F#5:4 D#5:4 B4:4';
export const officers = { bpm: 154, steps: 12, bars: ['Em', 'Em', 'Am', 'B7', 'Em', 'C', 'F', 'B7', 'G', 'D', 'Am', 'Em', 'C', 'F', 'B7', 'B7'], parts: [
    { i: 'harpsichord', tune: MAZURKA, v: 0.3, rev: 0.35, on: '10' },
    { i: 'violin', tune: MAZURKA, v: 0.24, rev: 0.4, pan: 0.15, on: '01' },
    { i: 'organ', chord: ['....x-..x-..', '....x-..x---'], at: 60, v: 0.17, rev: 0.45, pan: -0.15 },
    { i: 'tuba', bass: ['r---........', '5---........'], at: 33, v: 0.38 },
    { i: 'upright', bass: ['r...5.5.o...', 'r...5.5.3.5.'], at: 33, v: 0.36 },
    { i: 'musicBox', arp: ['4.......3...', '5.....4.3...'], at: 76, v: 0.13, pan: 0.4, rev: 0.5, dly: 0.25 },
    { i: 'snareSoft', drum: ['x..xx...x...', 'x..xx...x.xx'], v: 0.22, rev: 0.25, pan: 0.15 },
    { i: 'wood', drum: 'x.o.x.xoo.x.', v: 0.15, pan: -0.35 },
    { i: 'taiko', drum: ['X...........', 'X.......x...'], v: 0.44, rev: 0.4 },
    { i: 'choir', chord: 'x-----------', at: 60, v: 0.17, rev: 0.6, from: 2, rel: 0.3 },
    { i: 'strings', arp: '0.0.1.1.2.2.', at: 57, v: 0.2, from: 2 },
    { i: 'kick', drum: ['X.......X...', 'X...X...X...'], v: 0.46, from: 2 },
] };
