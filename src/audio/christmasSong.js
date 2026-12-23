/** Christmas Eve (toybox/rooms/christmas.js), in the format of songs.js: a carol in three, original to the game. The cat gets a mazurka, General Nut the officers' ball (hauntedSongs.js). */
import { officers } from './hauntedSongs.js';

export const christmas = {
    boss_general: officers,
    fly: { bpm: 108, steps: 12, bars: ['G', 'G', 'C', 'G', 'Em', 'Am', 'D', 'G', 'C', 'G', 'Am', 'Em', 'C', 'G', 'D', 'G'], parts: [
        { i: 'musicBox', v: 0.27, rev: 0.45, dly: 0.25, on: '01', tune: 'D5:4 G5:4 B5:4 A5:6 G5:2 D5:4 E5:4 G5:4 C6:4 B5:12 G5:4 B5:4 E6:4 D6:6 C6:2 A5:4 F#5:4 A5:4 D5:4 G5:8 -:4 '
            + 'E5:4 G5:4 C6:4 D6:6 B5:2 G5:4 A5:4 C6:4 E6:4 B5:12 C6:4 A5:4 G5:4 B5:6 A5:2 G5:4 A5:4 F#5:4 D5:4 G5:8 -:4' },
        { i: 'pizz', arp: ['0...2...3...', '0...2...1...'], at: 60, v: 0.2, pan: -0.3 },
        { i: 'pad', chord: 'x-----------', at: 57, v: 0.13, rev: 0.45 },
        { i: 'bass', bass: ['r-------....', '5-------....'], at: 33, v: 0.27 },
        { i: 'bell', arp: '4...........', at: 77, v: 0.1, pan: 0.4, rev: 0.5 },
        { i: 'shaker', drum: 'x.o.x.o.x.o.', v: 0.09, pan: 0.25, from: 1 },
        { i: 'strings', arp: '0.1.2.1.3.2.', at: 62, v: 0.14, from: 1 },
        { i: 'kickSoft', drum: 'X...........', v: 0.34, from: 2 },
        { i: 'brush', drum: '....x...x.o.', v: 0.14, from: 2 },
        { i: 'brass', chord: '....x-..x-..', at: 57, v: 0.12, from: 2, rev: 0.25 },
    ] },
    boss: { bpm: 158, steps: 12, bars: ['Em', 'Em', 'Am', 'B7', 'Em', 'Em', 'C', 'B7', 'G', 'D', 'Am', 'Em', 'C', 'Am', 'B7', 'B7'], parts: [
        { i: 'chipBass', bass: ['r...5.5.o...', 'r...5.5.3.5.'], at: 33, v: 0.32 },
        { i: 'whistle', v: 0.25, rev: 0.35, dly: 0.2, tune: 'E5:3 F#5:1 G5:4 B5:4 E5:3 F#5:1 G5:8 A5:3 G5:1 E5:4 C5:4 D#5:4 F#5:4 B4:4 E5:3 F#5:1 G5:4 B5:4 E6:4 D6:4 B5:4 C6:3 B5:1 A5:4 G5:4 F#5:8 -:4 '
            + 'B5:3 C6:1 D6:4 G5:4 A5:3 B5:1 A5:4 F#5:4 C6:3 B5:1 A5:4 E5:4 G5:4 B5:4 E5:4 E6:3 D6:1 C6:4 G5:4 A5:3 B5:1 C6:4 E6:4 D#6:4 B5:4 F#5:4 B5:8 -:4' },
        { i: 'toyPiano', arp: ['0.3.2.4.3.5.', '0.3.2.4.5.3.'], at: 72, v: 0.14, pan: -0.35, dly: 0.2 },
        { i: 'taiko', drum: ['X...x...x...', 'X...x...X.x.'], v: 0.46, rev: 0.3 },
        { i: 'wood', drum: 'x.o.x.xoo.x.', v: 0.18, pan: 0.35 },
        { i: 'strings', arp: '0.0.1.1.2.2.', at: 57, v: 0.2 },
        { i: 'brass', chord: ['....x-..x-..', '....x-..x.x.'], at: 57, v: 0.16, from: 1, rev: 0.25 },
        { i: 'kick', drum: ['X.......X...', 'X...X...X...'], v: 0.5, from: 2 },
        { i: 'snare', drum: ['....X...x...', '....X...X.xx'], v: 0.34, from: 2, rev: 0.2 },
        { i: 'hat', drum: 'x.x.x.x.x.x.', v: 0.11, from: 2, pan: 0.25 },
    ] },
    win: { bpm: 108, steps: 12, bars: ['C', 'D', 'G', 'G'], parts: [
        { i: 'musicBox', v: 0.32, rev: 0.45, dly: 0.2, tune: 'E5:4 G5:4 C6:4 F#5:4 A5:4 D6:4 B5:4 D6:4 G6:12 -:4' },
        { i: 'brass', chord: ['x---x---x---', 'x---x---x---', 'x-----------', 'x-------....'], at: 57, v: 0.18, rev: 0.4 },
        { i: 'bass', bass: ['r...5...5...', 'r...5...5...', 'r-----------', '............'], at: 33, v: 0.36 },
        { i: 'shaker', drum: ['x.o.x.o.x.o.', 'x.o.x.o.x.o.', 'x.x.x.x.x.x.', '............'], v: 0.12 },
        { i: 'kickSoft', drum: ['X...........', 'X...........', 'X...........', '............'], v: 0.36 },
    ] },
};
