/**
 * The songs of the two games on straw, in the format of songs.js and original to the game. Billiards: a farmyard skiffle for whistle, ukulele and
 * double bass. Snooker: an evening waltz of a different sort, slow and in four, for vibraphone and brushes, so that one can think. Neither place
 * has a boss: `boss` is the same tune with a drum under it, for whoever plays the songs one after the other.
 */
const YARD = 'B5:3 A5:1 G5:4 D5:4 G5:4 B5:4 G5:4 E5:8 C6:3 B5:1 A5:4 E5:4 A5:4 A5:4 F#5:4 D5:8 D6:3 B5:1 G5:4 B5:4 D6:4 E6:4 B5:4 G5:8 E5:4 G5:4 C6:4 E6:4 D6:4 A5:4 F#5:4 D5:4';
const EVENING = 'F5:6 A5:2 D5:8 B4:4 D5:4 F5:8 E5:6 G5:2 C5:8 A4:4 C5:4 E5:8 A5:6 F5:2 D5:8 F5:4 D5:4 B4:8 C5:6 E5:2 G5:8 E5:4 C#5:4 A4:8';

const yard = [
    { i: 'whistle', v: 0.2, rev: 0.35, pan: -0.12, on: '10', tune: YARD },
    { i: 'marimba', v: 0.2, rev: 0.25, pan: 0.2, on: '01', tune: YARD },
    { i: 'upright', bass: ['r...5...r...5...', 'r...5...r.3.5...'], at: 33, v: 0.4 },
    { i: 'uke', chord: ['..x...x...x...x.', '..x...x...x.x.x.'], at: 60, v: 0.15, pan: 0.32 },
    { i: 'brush', drum: ['x...x...x...x...', 'x...x...x..xx...'], v: 0.1, pan: -0.25 },
    { i: 'wood', drum: ['....o.......o...', '....o.....o.o...'], v: 0.08, pan: 0.3, from: 1 },
    { i: 'kickSoft', drum: 'X.......X.......', v: 0.24, from: 1 },
];
const evening = [
    { i: 'vibes', v: 0.26, rev: 0.45, pan: 0.1, tune: EVENING },
    { i: 'upright', bass: ['r.......5.......', 'r.....3.5.......'], at: 33, v: 0.38 },
    { i: 'keys', chord: ['....x-----......', '......x---....x-'], at: 57, v: 0.13, pan: -0.28, rev: 0.3 },
    { i: 'brush', drum: ['x...x.x.x...x.x.', 'x...x.x.x..xx.x.'], v: 0.09, pan: -0.2 },
    { i: 'harp', arp: ['................', '0.1.2.3.........'], at: 64, v: 0.1, pan: 0.35, rev: 0.5, from: 1 },
    { i: 'kickSoft', drum: 'x.........x.....', v: 0.16, from: 1 },
];
const drums = [{ i: 'snareSoft', drum: ['....x.......x...', '....x.......x.x.'], v: 0.14, rev: 0.2 }, { i: 'clap', drum: '............x...', v: 0.08, pan: -0.3, from: 2 }];

export const billiards = {
    fly: { bpm: 126, bars: ['G', 'Em', 'Am', 'D', 'G', 'Em', 'C', 'D'], parts: yard },
    boss: { bpm: 138, bars: ['G', 'Em', 'Am', 'D', 'G', 'Em', 'C', 'D'], parts: [...yard, ...drums] },
    win: { bpm: 132, bars: ['C', 'D', 'G', 'G'], parts: [
        { i: 'whistle', v: 0.28, rev: 0.35, tune: 'E5:4 G5:4 C6:4 E6:4 D6:4 A5:4 F#5:4 A5:4 B5:4 D6:4 G5:8 G5:12 -:4' },
        { i: 'uke', chord: ['x...x...x...x...', 'x...x...x...x...', 'x...x...x.......', 'x...............'], at: 60, v: 0.2 },
        { i: 'upright', bass: ['r...5...r...5...', 'r...5...r...5...', 'r...5...r.......', 'r-------........'], at: 33, v: 0.4 },
        { i: 'clap', drum: ['....x.......x...', '....x.......x...', 'x...x...x.......', 'X...............'], v: 0.18, rev: 0.3 },
    ] },
};
export const snooker = {
    fly: { bpm: 84, bars: ['Dm', 'G7', 'C', 'Am', 'Dm', 'G7', 'C', 'A7'], parts: evening },
    boss: { bpm: 96, bars: ['Dm', 'G7', 'C', 'Am', 'Dm', 'G7', 'C', 'A7'], parts: [...evening, ...drums] },
    win: { bpm: 96, bars: ['F', 'G7', 'C', 'C'], parts: [
        { i: 'vibes', v: 0.34, rev: 0.4, tune: 'A5:4 F5:4 C5:4 F5:4 B5:4 G5:4 D5:4 G5:4 C6:8 G5:4 E5:4 C5:12 -:4' },
        { i: 'keys', chord: ['x-------x-------', 'x-------x-------', 'x---------------', 'x---------------'], at: 57, v: 0.16, rev: 0.3 },
        { i: 'upright', bass: ['r.......5.......', 'r.......5.......', 'r.......5.......', 'r-------........'], at: 33, v: 0.4 },
        { i: 'harp', arp: ['0.1.2.3.4.3.2.1.', '0.1.2.3.4.3.2.1.', '0.1.2.3.4.5.6...', '0...............'], at: 60, v: 0.14, rev: 0.5 },
    ] },
};
