/**
 * The song of the tenement yard, in the format of songs.js and original to the game: a courtyard band at five in the morning, a barrel organ under the
 * windows, a polka that has not quite woken up yet. The lids of the dustbins keep time. For the Sack the band plays the same polka far too fast, and in minor.
 */
const POLKA = 'D5:2 G5:2 G5:2 F#5:2 G5:4 D5:4 E5:2 C5:2 E5:2 G5:2 D5:6 -:2 D5:2 F#5:2 A5:2 C6:2 B5:4 A5:4 A5:2 G5:2 F#5:2 E5:2 D5:8 '
    + 'D5:2 G5:2 G5:2 F#5:2 G5:4 B5:4 C6:2 B5:2 A5:2 G5:2 E5:6 -:2 A5:2 F#5:2 D5:2 F#5:2 A5:4 C6:4 B5:2 A5:2 F#5:4 G5:8';

export const yard = {
    fly: { bpm: 112, bars: ['G', 'C', 'D', 'D', 'G', 'C', 'D', 'G'], parts: [
        { i: 'organ', v: 0.15, rev: 0.25, pan: 0.15, on: '110', tune: POLKA },
        { i: 'whistle', v: 0.13, rev: 0.4, pan: -0.25, on: '001', tune: POLKA },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r...3.5.'], at: 28, v: 0.32 },
        { i: 'uke', chord: ['..x...x...x...x.', '..x...x...x.x.x.'], at: 62, v: 0.13, pan: 0.3 },
        { i: 'wood', drum: ['x...x...x...x.o.', 'x...x...x.o.x.x.'], v: 0.06, pan: -0.35 },
        { i: 'kickSoft', drum: 'x...x...x...x...', v: 0.2, from: 1 },
        { i: 'brush', drum: '..o...o...o...o.', v: 0.09, pan: 0.2, from: 1 },
        { i: 'pizz', arp: '0...2...1...2...', at: 55, v: 0.14, pan: -0.15, from: 2 },
    ] },
    boss: { bpm: 144, bars: ['Gm', 'Gm', 'Cm', 'D', 'Gm', 'Cm', 'D', 'Gm'], parts: [
        { i: 'organ', v: 0.16, rev: 0.2, pan: 0.15, tune: 'D5:2 G5:2 G5:2 F#5:2 G5:4 D5:4 A#5:2 A5:2 G5:2 F#5:2 G5:6 -:2 D#5:2 G5:2 C6:2 A#5:2 C6:4 G5:4 F#5:2 A5:2 D5:4 C5:4 A4:4 D5:2 G5:2 A#5:2 G5:2 D6:4 A#5:4 C6:2 A#5:2 G#5:2 G5:2 D#5:6 -:2 F#5:2 D5:2 F#5:2 A5:2 C6:4 A5:4 G5:4 D5:4 G5:8' },
        { i: 'tuba', bass: ['r.r.5...r.r.5.3.', 'r.r.5...r.3.5...'], at: 28, v: 0.36 },
        { i: 'marimba', arp: ['0.1.2.1.0.2.1.2.', '0.2.1.2.0.1.2.1.'], at: 55, v: 0.15, pan: -0.3 },
        { i: 'uke', chord: '..x...x...x...x.', at: 60, v: 0.13, pan: 0.35 },
        { i: 'wood', drum: ['x.x.x.xxx.x.x.x.', 'x.x.x.xxx.xxx.xx'], v: 0.1, pan: -0.35 },
        { i: 'taiko', drum: ['X...x...X...x.x.', 'X...x...X.x.x.x.'], v: 0.32, rev: 0.2 },
        { i: 'snareSoft', drum: ['....x.......x...', '....x.......x.xx'], v: 0.16 },
        { i: 'strings', chord: 'x---....x---....', at: 55, v: 0.12, from: 2 },
    ] },
    win: { bpm: 108, bars: ['C', 'D', 'G', 'G'], parts: [
        { i: 'organ', v: 0.17, rev: 0.35, tune: 'E5:2 G5:2 C6:4 B5:2 A5:2 G5:4 F#5:2 A5:2 D6:4 C6:2 A5:2 F#5:4 G5:4 B5:4 D6:4 B5:4 G5:12 -:4' },
        { i: 'uke', chord: ['..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.', 'x---------......'], at: 62, v: 0.14 },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r...5...', 'r...5...r...5...', 'r-------........'], at: 28, v: 0.32 },
        { i: 'wood', drum: ['x...x...x...x...', 'x...x...x...x...', 'x...x...x...x...', 'x...............'], v: 0.06 },
    ] },
};
