/**
 * The song of the plush clinic, in the format of songs.js and original to the game: a bright, reassuring nursery-hospital
 * tune with marimba, toy piano and warm upright bass. For Baron Fever, a lively heartbeat rhythm that keeps time with the
 * care sequences without ever feeling hostile.
 */
const TUNE = 'C5:4 E5:2 G5:2 A5:6 G5:2 E5:4 D5:4 C5:8 D5:4 F5:2 A5:2 G5:6 F5:2 E5:4 D5:4 B4:8 '
    + 'A5:4 G5:2 E5:2 F5:6 D5:2 E5:4 G5:4 C6:8 B5:4 A5:2 G5:2 F5:4 D5:4 E5:6 C5:2 D5:8';

export const clinic = {
    fly: { bpm: 112, bars: ['C', 'Am', 'Dm', 'G7', 'F', 'C', 'Dm', 'G7'], parts: [
        { i: 'marimba', v: 0.28, rev: 0.25, pan: 0.15, on: '101', tune: TUNE },
        { i: 'toyPiano', arp: ['0.1.2.1.0.2.1.2.', '0.2.1.2.0.1.2.3.'], at: 64, v: 0.16, pan: -0.25, rev: 0.25 },
        { i: 'upright', bass: ['r.......5.......', 'r.......5...3...'], at: 36, v: 0.36 },
        { i: 'uke', chord: ['....x.x.....x.x.', '....x.x...x.x.x.'], at: 60, v: 0.11, pan: 0.32, from: 1 },
        { i: 'wood', drum: ['x...o...x...o...', 'x...o...x.o.x.o.'], v: 0.08, pan: 0.3 },
        { i: 'brush', drum: '....x.......x...', v: 0.1, pan: -0.2, from: 1 },
        { i: 'kickSoft', drum: 'X.......X.......', v: 0.26, from: 1 },
        { i: 'bell', arp: ['0...............', '........2.......'], at: 76, v: 0.09, rev: 0.45, from: 2 },
    ] },
    boss: { bpm: 128, bars: ['Am', 'F', 'C', 'G', 'Dm', 'Am', 'F', 'E7'], parts: [
        { i: 'pizz', v: 0.28, rev: 0.25, pan: 0.15, tune: 'A5:4 E5:2 A5:2 C6:6 B5:2 A5:4 G5:4 E5:8 E5:4 A5:2 G5:2 E5:4 C5:4 D5:8 -:8 D5:4 F5:2 A5:2 C6:6 A5:2 G5:4 E5:4 A5:8 F5:4 A5:2 G5:2 E5:4 D5:4 E5:8 -:8' },
        { i: 'upright', bass: ['r..r....5.......', 'r..r....5...3...'], at: 33, v: 0.38 },
        { i: 'marimba', arp: '0.1.2.1.0.1.2.3.', at: 60, v: 0.18, pan: -0.28 },
        { i: 'wood', drum: 'x.o.x.o.x.o.x.o.', v: 0.11, pan: 0.35 },
        { i: 'kickSoft', drum: 'X..x....X..x....', v: 0.34 },
        { i: 'snareSoft', drum: ['....x.......x...', '....x.......x.xx'], v: 0.18, from: 2 },
        { i: 'strings', arp: '0.1.2.1.0.1.2.1.', at: 57, v: 0.14, from: 2 },
    ] },
    win: { bpm: 108, bars: ['F', 'G7', 'C', 'C'], parts: [
        { i: 'marimba', v: 0.32, rev: 0.3, tune: 'A5:4 F5:2 A5:2 C6:8 B5:4 G5:2 B5:2 D6:8 C6:4 G5:4 E5:4 G5:4 C6:12 -:4' },
        { i: 'toyPiano', arp: ['0.1.2.1.0.1.2.1.', '0.1.2.1.0.1.2.1.', '0.1.2.1.0.1.2.1.', '0...1...2.......'], at: 64, v: 0.2, rev: 0.3 },
        { i: 'upright', bass: ['r.......5.......', 'r.......5.......', 'r.......5.......', 'r-------........'], at: 36, v: 0.38 },
        { i: 'bell', arp: ['0...2...4...2...', '0...2...4...2...', '0...2...4...2...', '0...............'], at: 76, v: 0.12, rev: 0.5 },
    ] },
};
