/**
 * The song of the rink behind the school, in the format of songs.js and original to the game: a ska for a rink organ and a brass band in mittens, for whoever
 * skates fast. There is no boss here: `boss` is the same tune, quicker and with more drums, for whoever plays the songs one after the other.
 */
const SKATE = 'C5:2 E5:2 G5:4 A5:2 G5:2 E5:4 F5:2 A5:2 C6:4 B5:2 A5:2 G5:4 E5:2 G5:2 C6:4 B5:2 G5:2 E5:4 D5:4 F5:2 A5:2 G5:8 '
    + 'A5:4 C6:2 B5:2 A5:4 E5:4 F5:4 A5:2 G5:2 F5:4 C5:4 D5:2 F5:2 A5:4 G5:2 F5:2 D5:4 G5:4 B5:2 D6:2 B5:4 -:4';
const BARS = ['C', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'G'];
const band = [
    { i: 'organ', v: 0.16, rev: 0.3, pan: 0.1, on: '10', tune: SKATE },
    { i: 'whistle', v: 0.16, rev: 0.35, pan: -0.2, on: '01', tune: SKATE },
    { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r.3.5...'], at: 34, v: 0.34 },
    { i: 'pizz', chord: '..x...x...x...x.', at: 60, v: 0.14, pan: 0.28 },
    { i: 'brush', drum: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.xx'], v: 0.09, pan: 0.2 },
    { i: 'kickSoft', drum: 'x.......x.......', v: 0.26, from: 1 },
    { i: 'clap', drum: ['....x.......x...', '....x.....x.x...'], v: 0.09, pan: -0.3, from: 1 },
];

export const hockey = {
    fly: { bpm: 140, bars: BARS, parts: band },
    boss: { bpm: 154, bars: BARS, parts: [...band, { i: 'snareSoft', drum: ['....x.......x...', '....x.......x.xx'], v: 0.14, rev: 0.2 }] },
    win: { bpm: 144, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'organ', v: 0.18, rev: 0.35, tune: 'A5:4 C6:4 A5:4 F5:4 B5:4 D6:4 B5:4 G5:4 C6:4 G5:4 E5:4 G5:4 C6:12 -:4' },
        { i: 'whistle', v: 0.14, rev: 0.4, tune: 'C6:4 F5:4 C6:4 A5:4 D6:4 G5:4 D6:4 B5:4 E6:4 C6:4 G5:4 C6:4 E6:12 -:4' },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r...5...', 'r...5...r...5...', 'r---------------'], at: 34, v: 0.36 },
        { i: 'pizz', chord: ['..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.', 'x...............'], at: 60, v: 0.15 },
        { i: 'clap', drum: ['....x.......x...', '....x.......x...', 'x...x...x...x...', 'x...............'], v: 0.14, rev: 0.3 },
    ] },
};
