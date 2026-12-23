/**
 * The song of the stream after the storm, in the format of songs.js: a valley in the first sun, for fiddle, harp and a low drone, the
 * water in the harp. The Master Beaver has a work song: hammer, saw and tuba, and everybody on the beat. Original to the game.
 */
const FIDDLE = 'A4:4 D5:4 E5:2 F#5:6 E5:2 D5:2 A4:4 D5:8 B4:4 D5:4 G5:6 F#5:2 F#5:8 D5:4 A4:4 B4:4 D5:4 F#5:6 E5:2 D5:6 B4:2 G4:8 A4:4 D5:4 E5:8 E5:2 C#5:2 A4:8 -:4 '
    + 'G5:6 A5:2 B5:4 G5:4 A5:8 F#5:4 D5:4 E5:4 G5:4 B5:4 G5:4 F#5:6 E5:2 D5:4 B4:4 D5:4 G5:4 B4:8 A4:4 D5:4 F#5:8 E5:4 D5:4 A4:4 E5:4 D5:12 -:4';
const WORK = 'B4:3 B4:1 D5:4 F#5:4 D5:4 E5:2 D5:2 B4:4 F#4:4 B4:4 C#5:3 C#5:1 E5:4 A5:4 E5:4 D5:4 C#5:2 D5:2 B4:8 G5:3 G5:1 F#5:2 E5:2 D5:4 B4:4 A5:3 A5:1 G5:2 F#5:2 E5:4 C#5:4 D5:4 F#5:4 B5:6 A5:2 F#5:4 D5:4 B4:4 -:4 '
    + 'A5:4 F#5:2 A5:2 D6:8 C#6:4 A5:4 E5:8 G5:4 E5:2 G5:2 B5:8 F#5:4 D5:4 B4:8 B4:2 D5:2 G5:4 B5:4 G5:4 E5:4 G5:4 B5:8 A#5:4 F#5:4 C#5:8 F#5:4 A#5:4 C#6:4 -:4';

export const stream = {
    fly: { bpm: 88, gain: 0.9, bars: ['D', 'D', 'G', 'D', 'Bm', 'G', 'Asus4', 'A', 'G', 'D', 'Em', 'Bm', 'G', 'D', 'Asus4', 'D'], parts: [
        { i: 'violin', v: 0.24, rev: 0.5, dly: 0.12, on: '01', tune: FIDDLE },
        { i: 'whistle', v: 0.1, rev: 0.55, dly: 0.3, on: '0001', tune: FIDDLE },
        { i: 'harp', arp: ['0.1.2.3.4.3.2.1.', '0.2.1.3.2.4.3.2.'], at: 57, v: 0.22, pan: -0.3, rev: 0.4, dly: 0.2 },
        { i: 'pad', chord: 'x---------------', at: 54, v: 0.2, rev: 0.55, rel: 1 },
        { i: 'sub', bass: 'r---------------', at: 33, v: 0.32, rel: 0.5 },
        { i: 'bubble', drum: ['......o.........', '..o.......o...o.', '................', '.....o....o.....'], v: 0.1, pan: 0.45, rev: 0.5 },
        { i: 'wood', drum: ['....o.......o...', '....o.......o.o.'], v: 0.1, pan: 0.35, rev: 0.3, from: 1 },
        { i: 'upright', bass: ['r.....5.r.......', 'r.....5.r...3.5.'], at: 33, v: 0.28, from: 1 },
        { i: 'kickSoft', drum: 'X.......X.x.....', v: 0.3, from: 1 },
        { i: 'uke', chord: ['..x...x...x...x.', '..x...x...x.x.x.'], at: 60, v: 0.12, pan: 0.3, from: 2 },
        { i: 'shaker', drum: 'o.x.o.x.o.x.o.xo', v: 0.07, pan: -0.3, from: 2 },
    ] },
    boss: { bpm: 126, gain: 0.85, bars: ['Bm', 'Bm', 'A', 'Bm', 'G', 'A', 'Bm', 'Bm', 'D', 'A', 'Em', 'Bm', 'G', 'Em', 'F#', 'F#'], parts: [
        { i: 'violin', v: 0.25, rev: 0.25, pan: 0.1, tune: WORK },
        { i: 'tuba', bass: ['r-..5-..r-..5-..', 'r-..5-..r-..3.5.'], at: 33, v: 0.42 },
        { i: 'uke', chord: '..x...x...x...x.', at: 60, v: 0.2, pan: -0.35 },
        { i: 'wood', drum: ['X...x...X...x.x.', 'X...x...X.x.x.xx'], v: 0.24, pan: 0.35, rev: 0.15 }, // the hammer
        { i: 'shaker', drum: 'o.x.o.x.o.x.o.x.', v: 0.13, pan: -0.25 }, // the saw
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x...'], v: 0.44, rev: 0.25 },
        { i: 'choir', chord: ['x---....x---....', '................'], at: 54, v: 0.18, rev: 0.4 }, // heave … ho
        { i: 'brass', bass: ['r---............', '........r-r-....'], at: 45, v: 0.24, rev: 0.25, from: 2 },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.42, from: 2 },
        { i: 'snareSoft', drum: ['....X.......X...', '....X.......X.xx'], v: 0.3, from: 2 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 59, v: 0.15, rev: 0.2, from: 2 },
    ] },
    win: { bpm: 104, bars: ['G', 'A', 'D', 'D'], parts: [
        { i: 'violin', v: 0.3, rev: 0.45, tune: 'B4:4 D5:4 G5:8 C#5:4 E5:4 A5:8 F#5:4 A5:4 D6:20 -:4' },
        { i: 'harp', arp: ['0.1.2.3.4.3.2.1.', '0.1.2.3.4.3.2.1.', '0.1.2.3.4.5.6.7.', '................'], at: 57, v: 0.26, rev: 0.45 },
        { i: 'tuba', bass: ['r-..5-..r-..5-..', 'r-..5-..r-..5-..', 'r---------------', '................'], at: 33, v: 0.4 },
        { i: 'wood', drum: ['X...x...X...x...', 'X...x...X.x.x.xx', 'X...............', '................'], v: 0.2, pan: 0.3 },
        { i: 'kickSoft', drum: ['X.......X.......', 'X.......X.......', 'X...............', '................'], v: 0.36 },
    ] },
};
