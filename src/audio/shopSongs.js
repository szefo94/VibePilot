/**
 * The toy shop at night (toybox/rooms/toyshop.js), in the format of songs.js, original to the game: a clockwork lullaby in which one toy
 * after the other joins in, and for Mister Grabski a fairground galop that runs a little too fast.
 */
const LULLABY = 'G5:4 E5:4 C5:4 D5:6 E5:2 G5:4 A5:4 F5:4 C5:4 B4:8 -:4 G5:4 E5:4 C5:4 C6:6 B5:2 A5:4 D6:4 F#5:4 A5:4 G5:8 -:4 '
    + 'A5:4 C6:4 A5:4 G5:6 E5:2 C5:4 F5:4 A5:4 F5:4 E5:8 -:4 F5:4 D5:4 A4:4 G#4:4 B4:4 E5:4 D5:4 F5:4 B4:4 C5:8 -:4';
const GALOP = 'E5:2 D#5:2 E5:2 C5:2 A4:4 E5:4 F5:2 E5:2 D5:2 C5:2 B4:4 -:4 D5:2 C#5:2 D5:2 B4:2 G#4:4 D5:4 E5:2 D5:2 C5:2 B4:2 A4:4 -:4 '
    + 'A5:2 G#5:2 A5:2 E5:2 C5:4 A5:4 Bb5:2 A5:2 G5:2 F5:2 D5:4 -:4 E5:2 F5:2 F#5:2 G5:2 G#5:4 B5:4 A5:4 E5:4 A5:4 -:4 '
    + 'C6:4 G5:2 A5:2 G5:4 E5:4 B5:4 G5:2 F5:2 D5:4 G5:4 A5:4 E5:2 F5:2 E5:4 C5:4 G#5:4 E5:2 F#5:2 G#5:4 B5:4 '
    + 'F5:2 A5:2 D6:4 C6:2 A5:2 F5:4 E5:2 A5:2 C6:4 B5:2 A5:2 E5:4 F5:2 E5:2 D#5:2 E5:2 G#5:4 B5:4 A5:4 A4:4 A5:4 -:4';
export const toyshop = {
    fly: { bpm: 104, steps: 12, gain: 0.9, bars: ['C', 'G', 'F', 'G', 'C', 'Am', 'D', 'G', 'F', 'C', 'Dm', 'C', 'Dm', 'E7', 'G7', 'C'], parts: [
        { i: 'musicBox', tune: LULLABY, v: 0.3, rev: 0.5, dly: 0.25 },
        { i: 'nebula', chord: 'x-----------', at: 55, v: 0.16, rev: 0.5, rel: 1 },
        { i: 'wood', drum: ['x.....o.....', 'x.....o.....'], v: 0.07, pan: 0.5, rev: 0.4 },
        { i: 'upright', bass: ['r-----------', '5-----------'], at: 33, v: 0.32 },
        { i: 'toyPiano', chord: '....x...x...', at: 67, v: 0.13, pan: -0.35, rev: 0.25, from: 1 },
        { i: 'pizz', arp: ['0...2...1...', '0...1...2...'], at: 55, v: 0.2, pan: 0.25, rev: 0.2, from: 1 },
        { i: 'whistle', tune: LULLABY, v: 0.06, rev: 0.6, dly: 0.3, pan: 0.35, on: '01', from: 1 },
        { i: 'tuba', bass: ['r---........', '5---........'], at: 33, v: 0.28, from: 2 },
        { i: 'snareSoft', drum: ['x...x.x.x...', 'x...x.x.xxx.'], v: 0.17, rev: 0.2, from: 2 },
        { i: 'marimba', arp: '0.1.2.3.2.1.', at: 60, v: 0.17, pan: -0.2, from: 2 },
        { i: 'brush', drum: '....x...x...', v: 0.13, from: 2 },
    ] },
    boss: { bpm: 164, gain: 0.85, bars: ['Am', 'E7', 'E7', 'Am', 'Am', 'Dm', 'E7', 'Am', 'C', 'G', 'Am', 'E7', 'Dm', 'Am', 'E7', 'Am'], parts: [
        { i: 'organ', tune: GALOP, v: 0.2, rev: 0.25, on: '10' },
        { i: 'toyPiano', tune: GALOP, v: 0.3, rev: 0.2 },
        { i: 'violin', tune: GALOP, v: 0.2, rev: 0.3, pan: 0.2, on: '01' },
        { i: 'tuba', bass: 'r...5...r...5...', at: 33, v: 0.38 },
        { i: 'harpsichord', chord: '..x...x...x...x.', at: 60, v: 0.2, pan: -0.3, rev: 0.15 },
        { i: 'wood', drum: ['x.xxx.xxx.xxx.xx', 'x.xxx.xxx.x.x.x.'], v: 0.12, pan: 0.4 },
        { i: 'snareSoft', drum: ['..x...x...x...x.', '..x...x...x.xxxx'], v: 0.2, rev: 0.2 },
        { i: 'glass', arp: ['4-------3-------', '3-------2-------'], at: 74, v: 0.07, rev: 0.6, pan: 0.3 },
        { i: 'crash', drum: ['X...............', ...Array(7).fill('................')], v: 0.2, rev: 0.3 },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.46, from: 2 },
        { i: 'brass', chord: ['x.......x.......', 'x.......x...x-x-'], at: 57, v: 0.17, rev: 0.3, from: 2 },
        { i: 'chipBass', bass: 'r.r.5.5.r.r.5.o.', at: 33, v: 0.2, from: 2 },
    ] },
    win: { bpm: 126, steps: 12, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'musicBox', v: 0.34, rev: 0.5, tune: 'A5:4 C6:4 F6:4 G6:4 D6:4 B5:4 C6:4 E6:4 G6:12 -:4' },
        { i: 'toyPiano', arp: ['0.1.2.3.2.1.', '0.1.2.3.2.1.', '0.1.2.3.4.5.', '6...........'], at: 60, v: 0.24, pan: -0.25, rev: 0.3 },
        { i: 'tuba', bass: ['r---5---5---', 'r---5---5---', 'r-----------', '............'], at: 33, v: 0.34 },
        { i: 'snareSoft', drum: ['x...x.x.x...', 'x.x.x.x.xxx.', 'X...........', '............'], v: 0.22, rev: 0.25 },
        { i: 'bell', arp: ['............', '............', '4...........', '............'], at: 76, v: 0.16, rev: 0.6 },
    ] },
};
