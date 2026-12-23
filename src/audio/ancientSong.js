/**
 * The song of the playground, in the format of songs.js: the climbing frame as a world tree at golden hour, old, holy and a little sad,
 * and its boss as the siege of it. A lone voice, a choir, harp, horns and war drums. Original to the game.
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
