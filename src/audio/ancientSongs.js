/**
 * Songs of old forests, courts and wars, in the format of songs.js. All original to the game.
 *
 *   playground   the climbing frame as a world tree at golden hour, holy and a little sad; its boss is the siege of it
 *   treehouse    a wood at dusk that has been awake for ever: reed flute, harp and a far voice. The Magpie is chased through it
 *   court        the brick restaurant as a golden city: harp, celesta and strings, too elegant to be quite innocent (cafeSongs.js)
 *   frozen       General Nut on Christmas Eve: a cold throne, a low choir, bells and a horn that mourns (christmasSong.js)
 *   fel          the workshop's Driller: a dark temple, low voices, hand drums, an oud, and a voice that wails (songs.js)
 */
const LAMENT = 'B4:6 E5:6 F#5:4 G5:12 F#5:4 E5:10 D5:2 C5:4 G5:12 -:4 B5:8 A5:2 G5:2 D5:4 A5:10 G5:2 F#5:4 G5:4 F#5:4 E5:8 B4:12 -:4 '
    + 'C5:6 E5:6 A5:4 C6:10 B5:2 A5:4 G5:6 A5:2 G5:4 E5:4 D5:12 -:4 E5:6 A5:6 B5:4 C6:8 B5:2 A5:2 G5:4 F#5:10 E5:2 D5:4 E5:12 -:4';
const SIEGE = 'E4:6 B4:6 A4:4 G4:4 F#4:4 E4:8 C5:6 G4:6 E4:4 F#4:4 A4:4 D5:8 E5:6 B4:6 G4:4 B4:12 A4:4 C5:4 B4:4 A4:4 E4:4 D#5:8 F#5:8 '
    + 'G5:6 D5:6 B4:4 A4:4 D5:4 F#5:8 E5:6 G5:6 E5:4 C5:4 E5:4 A5:8 B5:6 G5:6 E5:4 G5:4 E5:4 C5:8 D#5:6 F#5:6 B4:4 F#5:12 -:4';

export const playground = {
    fly: { bpm: 80, gain: 0.8, bars: ['Em', 'Em', 'C', 'C', 'G', 'D', 'Em', 'Em', 'Am', 'Am', 'C', 'G', 'Am', 'C', 'Bm', 'Em'], parts: [
        { i: 'soprano', tune: LAMENT, v: 0.22, rev: 0.7, dly: 0.2, on: '10' },
        { i: 'violin', tune: LAMENT, v: 0.15, rev: 0.6, pan: 0.15, on: '01' },
        { i: 'harp', arp: ['0.1.2.3.4.3.2.1.', '0.2.1.3.2.4.3.2.'], at: 57, v: 0.2, pan: -0.3, rev: 0.45, dly: 0.2 },
        { i: 'choir', chord: 'x---------------', at: 57, v: 0.13, rev: 0.7, rel: 0.9 },
        { i: 'nebula', chord: 'x---------------', at: 52, v: 0.2, rev: 0.4, rel: 1.3 },
        { i: 'sub', bass: 'r---------------', at: 31, v: 0.28, rel: 0.6 },
        { i: 'horn', arp: ['................', '................', '................', '0-----1---2-----'], at: 55, v: 0.12, pan: 0.35, rev: 0.7, from: 1 },
        { i: 'taiko', drum: ['X...............', '................'], v: 0.26, rev: 0.6, from: 1 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.17, rev: 0.3, from: 2 },
        { i: 'taiko', drum: ['......x.X...x...', 'X.....x.X...x.xx'], v: 0.34, rev: 0.4, from: 2 },
    ] },
    boss: { bpm: 116, gain: 0.82, bars: ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'Am', 'B', 'G', 'D', 'C', 'Am', 'Em', 'C', 'B', 'B'], parts: [
        { i: 'horn', tune: SIEGE, v: 0.32, rev: 0.45 },
        { i: 'soprano', v: 0.17, rev: 0.7, on: '01', tune: 'B5:16 G5:16 E5:16 F#5:16 G5:16 B5:16 C6:16 B5:16 B5:16 A5:16 G5:16 A5:16 B5:16 G5:16 F#5:16 D#5:12 -:4' },
        { i: 'choir', chord: ['x-------x-------', 'x-------x---x---'], at: 60, v: 0.22, rev: 0.6 },
        { i: 'taiko', drum: ['X..x..X.X..x..x.', 'X..x..X.X.x.x.xx'], v: 0.56, rev: 0.4 },
        { i: 'strings', arp: ['0.0.1.0.2.0.1.0.', '0.0.1.0.2.0.3.2.'], at: 52, v: 0.27, rev: 0.25, pan: -0.2 },
        { i: 'brass', bass: ['r---------------', 'r-------5---r---'], at: 36, v: 0.28, rev: 0.4 },
        { i: 'sub', bass: 'r---------------', at: 31, v: 0.26 },
        { i: 'crash', drum: ['X...............', ...Array(7).fill('................')], v: 0.24, rev: 0.5 },
        { i: 'tom', drum: ['..x...x...x.x.x.', '..x.x.x...x.xxxx'], v: 0.3, rev: 0.3, pan: 0.3, from: 2 },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.46, from: 2 },
        { i: 'snare', drum: ['....x.oo....x.o.', '....x.oo..x.xxxx'], v: 0.28, rev: 0.3, from: 2 },
        { i: 'violin', arp: '4---3---2---3---', at: 64, v: 0.13, rev: 0.4, from: 2 },
    ] },
    win: { bpm: 92, gain: 0.75, bars: ['C', 'D', 'E', 'E'], parts: [
        { i: 'soprano', v: 0.27, rev: 0.7, tune: 'E5:4 G5:4 C6:8 F#5:4 A5:4 D6:8 B5:8 G#5:4 B5:4 E6:12 -:4' },
        { i: 'choir', chord: ['x---------------', 'x---------------', 'x---------------', 'x-----------....'], at: 60, v: 0.26, rev: 0.6, rel: 0.6 },
        { i: 'horn', chord: ['x-------x-------', 'x-------x-------', 'x---------------', '................'], at: 52, v: 0.2, rev: 0.5 },
        { i: 'harp', arp: ['0.1.2.3.4.3.2.1.', '0.1.2.3.4.3.2.1.', '0.1.2.3.4.5.6...', '................'], at: 57, v: 0.24, pan: -0.3, rev: 0.45 },
        { i: 'sub', bass: ['r---------------', 'r---------------', 'r---------------', '................'], at: 31, v: 0.34 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x.xx', 'X...............', '................'], v: 0.42, rev: 0.5 },
    ] },
};

const DUSK = 'F#5:6 D5:2 B4:8 D5:4 F#5:4 B5:8 A5:2 B5:2 D6:6 B5:6 G5:12 -:4 A5:6 F#5:2 D5:8 E5:4 A5:4 C#6:8 B5:6 A5:2 G5:4 E5:4 F#5:12 -:4 '
    + 'B5:4 D6:4 G5:8 E5:6 C#5:2 A5:8 F#5:4 B5:4 D6:4 C#6:2 B5:2 A5:12 -:4 G5:6 F#5:2 E5:8 D5:4 G5:4 B5:8 C#6:6 B5:2 A5:4 E5:4 B4:12 -:4';
const CHASE = 'B4:4 D5:4 F#5:8 E5:4 D5:2 C#5:2 B4:8 G5:4 B5:4 D6:8 C#6:6 B5:2 A5:8 B5:4 F#5:4 D5:4 F#5:4 B5:12 -:4 G5:4 E5:4 B5:8 A#5:4 C#6:4 F#5:8 '
    + 'D6:6 B5:2 G5:8 E6:6 C#6:2 A5:8 F#5:4 A5:4 D6:8 D6:4 B5:4 F#5:8 E5:4 G5:4 B5:8 D6:4 B5:4 G5:8 C#6:8 A#5:8 F#5:12 -:4';
export const treehouse = {
    fly: { bpm: 74, gain: 0.78, bars: ['Bm', 'Bm', 'G', 'G', 'D', 'A', 'Em', 'Bm', 'G', 'A', 'Bm', 'D', 'Em', 'G', 'A', 'Bm'], parts: [
        { i: 'ney', tune: DUSK, v: 0.21, rev: 0.6, dly: 0.25, on: '10' },
        { i: 'soprano', tune: DUSK, v: 0.12, rev: 0.8, dly: 0.2, on: '01' },
        { i: 'harp', arp: ['0...2...3...1...', '0..1..2..3..4.2.'], at: 59, v: 0.22, pan: -0.3, rev: 0.5, dly: 0.3 },
        { i: 'nebula', chord: 'x---------------', at: 54, v: 0.27, rev: 0.5, rel: 1.4 },
        { i: 'sub', bass: 'r---------------', at: 31, v: 0.26, rel: 0.6 },
        { i: 'glass', arp: ['................', '....3-----------'], at: 71, v: 0.07, pan: 0.4, rev: 0.8, from: 1 },
        { i: 'wood', drum: ['................', '..........x..o..', '................', '....x...........'], v: 0.09, pan: 0.5, rev: 0.8, dly: 0.4, from: 1 },
        { i: 'taiko', drum: ['x.....o.........', '................'], v: 0.2, rev: 0.6, from: 1 },
        { i: 'pizz', arp: '0.1.2.1.3.1.2.1.', at: 62, v: 0.16, pan: 0.3, rev: 0.3, from: 2 },
        { i: 'conga', drum: ['x..o..x...o.x...', 'x..o..x.o.o.x.xo'], v: 0.2, pan: -0.2, rev: 0.35, from: 2 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.13, rev: 0.3, from: 2 },
    ] },
    boss: { bpm: 134, gain: 0.83, bars: ['Bm', 'Bm', 'G', 'A', 'Bm', 'Bm', 'Em', 'F#', 'G', 'A', 'D', 'Bm', 'Em', 'G', 'F#', 'F#'], parts: [
        { i: 'ney', tune: CHASE, v: 0.25, rev: 0.45, on: '10' },
        { i: 'violin', tune: CHASE, v: 0.24, rev: 0.4, on: '01' },
        { i: 'harp', arp: ['0.2.1.3.2.4.3.1.', '0.2.1.3.2.4.5.3.'], at: 59, v: 0.24, pan: -0.3, rev: 0.3 },
        { i: 'pizz', arp: ['0...2...1...2.1.', '0...2...1.2.3.2.'], at: 59, v: 0.22, pan: 0.3, rev: 0.2 },
        { i: 'upright', bass: ['r-----r-5---r---', 'r-----r-5---3-5-'], at: 33, v: 0.4 },
        { i: 'conga', drum: ['x..o..x.x..o..x.', 'x..o..x.x.x.x.xx'], v: 0.26, pan: -0.25, rev: 0.2 },
        { i: 'taiko', drum: ['X.....x.X.......', 'X.....x.X...x.x.'], v: 0.46, rev: 0.4 },
        { i: 'choir', chord: 'x---------------', at: 59, v: 0.16, rev: 0.6, rel: 0.4 },
        { i: 'strings', arp: '0.0.1.0.2.0.1.0.', at: 57, v: 0.22, from: 2, rev: 0.2 },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.44, from: 2 },
        { i: 'horn', bass: 'r-------5-------', at: 40, v: 0.2, rev: 0.4, from: 2 },
    ] },
    win: { bpm: 92, gain: 0.8, bars: ['G', 'A', 'D', 'D'], parts: [
        { i: 'ney', v: 0.25, rev: 0.6, dly: 0.2, tune: 'B4:4 D5:4 G5:8 C#5:4 E5:4 A5:8 F#5:4 A5:4 D6:20 -:4' },
        { i: 'harp', arp: ['0.1.2.3.4.3.2.1.', '0.1.2.3.4.3.2.1.', '0.1.2.3.4.5.6...', '................'], at: 57, v: 0.26, pan: -0.3, rev: 0.45 },
        { i: 'choir', chord: ['x---------------', 'x---------------', 'x---------------', 'x-----------....'], at: 59, v: 0.2, rev: 0.6, rel: 0.6 },
        { i: 'sub', bass: ['r---------------', 'r---------------', 'r---------------', '................'], at: 31, v: 0.34 },
    ] },
};

const GOLD = 'A4:4 C5:2 E5:2 A5:8 G#5:2 A5:2 B5:2 C6:2 A5:8 C6:6 A5:2 F5:8 B5:4 G5:4 D5:8 E5:4 A5:4 C6:4 E6:4 D6:6 C6:2 A5:8 B5:2 C6:2 B5:2 A5:2 G#5:8 E5:12 -:4 '
    + 'F5:4 A5:4 C6:8 E6:6 D6:2 C6:4 G5:4 D6:4 A5:4 F5:8 E5:2 F5:2 E5:2 D5:2 C5:8 A5:6 C6:2 F6:8 D6:4 F5:4 A5:8 G#5:4 B5:4 E6:8 A5:12 -:4';
export const court = { bpm: 90, gain: 0.7, bars: ['Am', 'Am', 'F', 'G', 'Am', 'Dm', 'E', 'E', 'F', 'C', 'Dm', 'Am', 'F', 'Dm', 'E', 'Am'], parts: [
    { i: 'violin', tune: GOLD, v: 0.18, rev: 0.5, on: '100' },
    { i: 'musicBox', tune: GOLD, v: 0.2, rev: 0.55, dly: 0.25, on: '010' },
    { i: 'vibes', tune: GOLD, v: 0.2, rev: 0.5, on: '001' },
    { i: 'harp', arp: ['0.1.2.3.4.3.2.1.', '0.2.1.3.2.4.5.4.'], at: 57, v: 0.24, pan: -0.3, rev: 0.4, dly: 0.15 },
    { i: 'choir', chord: 'x---------------', at: 60, v: 0.1, rev: 0.7, rel: 0.9 },
    { i: 'nebula', chord: 'x---------------', at: 52, v: 0.16, rev: 0.4, rel: 1.2 },
    { i: 'upright', bass: ['r-------5-------', 'r-------5---3---'], at: 33, v: 0.36 },
    { i: 'glass', arp: ['................', '................', '........4-------', '................'], at: 72, v: 0.07, pan: 0.45, rev: 0.7 },
    { i: 'riq', drum: ['x...o...x...o...', 'x...o...x...o.o.'], v: 0.07, pan: 0.35, rev: 0.3, from: 1 },
    { i: 'dum', drum: ['x.........x.....', 'x.........x...o.'], v: 0.24, rev: 0.3, from: 1 },
    { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 60, v: 0.15, rev: 0.25, from: 2 },
    { i: 'kickSoft', drum: 'X.......X.......', v: 0.36, from: 2 },
    { i: 'tek', drum: ['....x.......x.o.', '....x..o....x.oo'], v: 0.15, pan: 0.2, rev: 0.2, from: 2 },
] };

export const frozen = { bpm: 96, gain: 0.88, bars: ['Cm', 'Cm', 'Ab', 'Bb', 'Cm', 'Fm', 'Ab', 'G', 'Eb', 'Bb', 'Fm', 'Cm', 'Ab', 'Fm', 'G', 'G'], parts: [
    { i: 'horn', v: 0.3, rev: 0.6, tune: 'C4:8 G4:8 Eb4:6 D4:2 C4:8 Ab4:8 C5:8 Bb4:6 Ab4:2 F4:8 G4:8 C5:8 C5:4 Ab4:4 F4:8 Eb5:8 C5:8 B4:12 -:4 Eb5:6 D5:2 Bb4:8 D5:8 F5:8 F5:6 Eb5:2 C5:8 G4:12 -:4 C5:8 Eb5:8 F5:8 Ab5:8 G5:8 D5:8 B4:12 -:4' },
    { i: 'soprano', v: 0.16, rev: 0.8, dly: 0.2, on: '01', tune: 'G5:16 Eb5:16 C6:16 Bb5:16 G5:16 Ab5:16 Eb5:16 D5:16 Bb5:16 F5:16 Ab5:16 G5:16 C6:16 Ab5:16 G5:16 D5:12 -:4' },
    { i: 'choir', chord: 'x---------------', at: 51, v: 0.28, rev: 0.7, rel: 0.6 },
    { i: 'sub', bass: 'r---------------', at: 31, v: 0.34 },
    { i: 'strings', arp: ['0.0.0.0.1.1.1.1.', '0.0.0.0.2.2.1.1.'], at: 48, v: 0.26, rev: 0.3, pan: -0.2 },
    { i: 'bell', arp: ['0...............', '................'], at: 72, v: 0.16, rev: 0.8, pan: 0.2 },
    { i: 'taiko', drum: ['X.........x.X...', 'X.........x.X.xx'], v: 0.54, rev: 0.5 },
    { i: 'glass', arp: ['4-------3-------', '5-------4-------'], at: 72, v: 0.08, pan: 0.4, rev: 0.7 },
    { i: 'snare', drum: ['x..xx...x..xx.x.', 'x..xx...x.x.xxxx'], v: 0.2, rev: 0.4, from: 2 },
    { i: 'brass', bass: ['r-------------..', 'r-------5-------'], at: 36, v: 0.28, rev: 0.45, from: 2 },
    { i: 'kick', drum: 'X.....X.X.....X.', v: 0.46, from: 2 },
] };

export const fel = { bpm: 112, bars: ['Dm', 'Dm', 'Eb', 'Dm', 'Gm', 'Dm', 'Eb', 'A', 'Dm', 'Cm', 'Bb', 'Dm', 'Gm', 'Eb', 'A', 'A'], parts: [
    { i: 'soprano', v: 0.21, rev: 0.7, dly: 0.2, on: '10', tune: 'D5:10 Eb5:2 D5:4 A4:12 -:4 Bb4:4 D5:2 Eb5:10 D5:12 -:4 G5:6 F5:2 D5:8 F5:6 Eb5:2 D5:8 G5:8 Eb5:8 C#5:12 -:4 A5:10 G5:2 F5:4 Eb5:6 D5:2 C5:8 D5:4 F5:4 Bb5:8 A5:12 -:4 Bb5:6 A5:2 G5:8 G5:4 Eb5:4 Bb4:8 A4:4 C#5:4 E5:8 C#5:12 -:4' },
    { i: 'oud', v: 0.3, rev: 0.35, on: '01', tune: 'D4:10 Eb4:2 D4:4 A3:12 -:4 Bb3:4 D4:2 Eb4:10 D4:12 -:4 G4:6 F4:2 D4:8 F4:6 Eb4:2 D4:8 G4:8 Eb4:8 C#4:12 -:4 A4:10 G4:2 F4:4 Eb4:6 D4:2 C4:8 D4:4 F4:4 Bb4:8 A4:12 -:4 Bb4:6 A4:2 G4:8 G4:4 Eb4:4 Bb3:8 A3:4 C#4:4 E4:8 C#4:12 -:4' },
    { i: 'choir', chord: 'x---------------', at: 51, v: 0.24, rev: 0.6, rel: 0.6 },
    { i: 'nebula', bass: 'r---------------', at: 38, v: 0.26, rev: 0.3, rel: 0.8 },
    { i: 'brass', bass: ['r-----------....', '............r-r-'], at: 33, v: 0.26, rev: 0.4 },
    { i: 'taiko', drum: ['X..x..x.X.......', 'X..x..x.X..x..xx'], v: 0.54, rev: 0.4 },
    { i: 'dum', drum: 'X..X..X...X.X...', v: 0.32, pan: -0.2 },
    { i: 'tek', drum: ['..o..o..x..o..oo', '..o..o..x.oo.xxx'], v: 0.18, pan: 0.3, rev: 0.25 },
    { i: 'hatOpen', drum: ['....x...........', '............x...'], v: 0.1, pan: 0.4, rev: 0.6 }, // iron on iron
    { i: 'strings', arp: ['0.0.1.0.0.0.1.0.', '0.0.1.0.2.0.1.0.'], at: 50, v: 0.26, from: 2, rev: 0.2 },
    { i: 'kick', drum: 'X...X...X...X...', v: 0.46, from: 2 },
    { i: 'guitarMute', bass: 'r.rr..r.r.rr..r.', at: 38, v: 0.2, pan: -0.4, from: 2 },
] };
