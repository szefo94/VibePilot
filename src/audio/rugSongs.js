/** The song of the road rug, in the format of songs.js: a march for a tin tank, original to the game. */
import { officers } from './hauntedSongs.js';

export const rug = {
    boss_nutcracker: officers,
    fly: { bpm: 112, bars: ['C', 'C', 'G', 'G', 'C', 'C', 'F', 'G', 'F', 'C', 'F', 'C', 'Dm', 'G', 'C', 'G'], parts: [
        { i: 'toyPiano', v: 0.24, rev: 0.3, dly: 0.2, on: '01', tune: 'C5:4 E5:4 G5:4 E5:4 G5:6 E5:2 C5:8 D5:4 G5:4 B5:4 G5:4 B5:6 A5:2 G5:8 C5:4 E5:4 G5:4 C6:4 E6:6 C6:2 G5:8 A5:4 C6:4 A5:4 F5:4 G5:12 -:4 '
            + 'A5:4 F5:4 C6:8 G5:4 E5:4 C6:8 A5:4 C6:2 A5:2 F5:8 E5:4 G5:4 C5:8 D5:4 F5:4 A5:8 B5:4 A5:4 G5:4 F5:4 E5:6 G5:2 C6:4 E5:4 D5:4 G5:8 -:4' },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r.3.5...'], at: 33, v: 0.28 },
        { i: 'pizz', arp: ['..0...1...0...2.', '..0...2...1...2.'], at: 60, v: 0.18, pan: -0.3 },
        { i: 'brush', drum: 'x..ox.o.x..ox.oo', v: 0.12, pan: 0.2 },
        { i: 'kickSoft', drum: 'X.......X.......', v: 0.32, from: 1 },
        { i: 'snare', drum: ['....x.oo....x.o.', '....x.oo..x.x.oo'], v: 0.13, rev: 0.2, from: 1, pan: 0.15 },
        { i: 'whistle', arp: '4.......3...2...', at: 72, v: 0.09, pan: 0.4, rev: 0.4, from: 1 },
        { i: 'brass', chord: ['x.......x.......', 'x...x...x.......'], at: 55, v: 0.12, rev: 0.25, from: 2 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 60, v: 0.13, from: 2 },
    ] },
    boss: { bpm: 132, bars: ['Am', 'Am', 'E', 'E', 'Am', 'Am', 'Dm', 'E', 'F', 'C', 'Dm', 'Am', 'F', 'Dm', 'E', 'E'], parts: [
        { i: 'chipBass', bass: ['r.r.o.r.r.r.5.o.', 'r.r.o.r.r.3.5.o.'], at: 33, v: 0.3 },
        { i: 'toyPiano', v: 0.26, rev: 0.3, dly: 0.2, tune: 'A4:4 C5:2 E5:2 A5:4 E5:4 C6:4 B5:2 A5:2 E5:8 G#4:4 B4:2 E5:2 G#5:4 E5:4 B5:4 A5:2 G#5:2 E5:8 A4:4 C5:2 E5:2 A5:4 C6:4 E6:4 C6:4 A5:8 D6:4 A5:4 F5:4 D5:4 E5:12 -:4 '
            + 'A5:4 C6:4 F5:8 G5:4 C6:4 E5:8 F5:4 A5:4 D6:8 C6:4 A5:4 E5:8 A5:2 G5:2 F5:4 C5:8 D5:4 F5:4 A5:8 G#5:4 B5:4 E6:8 D6:4 B5:4 G#5:4 E5:4' },
        { i: 'tuba', bass: 'r...5...r...5...', at: 33, v: 0.28 },
        { i: 'snare', drum: ['x.ooX.oox.ooX.oo', 'x.ooX.oox.xxX.xx'], v: 0.22, rev: 0.2, pan: 0.15 },
        { i: 'taiko', drum: ['X.....X.X.......', 'X.....X.X...x.x.'], v: 0.44, rev: 0.3 },
        { i: 'brass', chord: ['x---....x-x-....', 'x---....x-x-x---'], at: 57, v: 0.17, rev: 0.25, from: 1 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.18 },
        { i: 'kick', drum: ['X...X...X...X...', 'X...X...X.x.X.x.'], v: 0.5, from: 2 },
        { i: 'hat', drum: 'x.x.x.x.x.x.x.x.', v: 0.11, from: 2, pan: 0.25 },
    ] },
    win: { bpm: 116, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'toyPiano', v: 0.32, rev: 0.4, tune: 'F5:4 A5:4 C6:8 G5:4 B5:4 D6:8 G5:4 E6:4 C6:20 -:4' },
        { i: 'brass', chord: ['x.......x.......', 'x.......x.......', 'x.x.x.x.x-------', '................'], at: 57, v: 0.2, rev: 0.4 },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r...5...', 'r---------------', '................'], at: 33, v: 0.38 },
        { i: 'snare', drum: ['x.ooX.oox.ooX.oo', 'x.ooX.ooxxxxXXXX', 'X...............', '................'], v: 0.24, rev: 0.25 },
    ] },
};
