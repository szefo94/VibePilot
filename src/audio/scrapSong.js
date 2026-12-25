/**
 * The song of the scrapyard, in the format of songs.js and original to the game: a tango for a crane, played on what lay about. It drags its left foot, and
 * the drums are lids and pipes. Klamot dances it, too: he leans back as far as he can, and whoever lets go of him first has won.
 */
const TANGO = 'E5:3 D#5:1 E5:4 C5:4 A4:4 B4:2 C5:2 E5:4 A4:8 F5:3 E5:1 F5:4 D5:4 A4:4 E5:6 C5:2 A4:8 '
    + 'G#4:4 B4:4 E5:3 D5:1 B4:4 C5:6 B4:2 A4:8 D5:3 C5:1 B4:4 G#4:4 E4:4 A4:12 -:4';

export const scrap = {
    fly: { bpm: 106, bars: ['Am', 'Am', 'Dm', 'Am', 'E', 'Am', 'E', 'Am'], parts: [
        { i: 'pizz', v: 0.26, rev: 0.25, pan: 0.15, on: '10', tune: TANGO },
        { i: 'vibes', v: 0.18, rev: 0.35, pan: -0.2, on: '01', tune: TANGO },
        { i: 'upright', bass: ['r-....5.r...5...', 'r-....5.r...3.5.'], at: 31, v: 0.4 },
        { i: 'uke', chord: ['....x.....x.x...', '....x.....x...x.'], at: 60, v: 0.12, pan: 0.35 },
        { i: 'wood', drum: ['x..x..x...x.....', 'x..x..x...x.x.o.'], v: 0.07, pan: -0.35 },
        { i: 'kickSoft', drum: 'x.....x.x...x...', v: 0.24, from: 1 },
        { i: 'brush', drum: '..o...o...o...o.', v: 0.08, pan: 0.2, from: 1 },
    ] },
    boss: { bpm: 128, bars: ['Am', 'Am', 'Dm', 'E', 'Am', 'F', 'E', 'Am'], parts: [
        { i: 'brass', v: 0.2, rev: 0.2, pan: 0.1, tune: 'A4:4 -:2 A4:2 C5:4 B4:2 A4:2 E5:8 -:4 D#5:2 E5:2 F5:4 -:2 F5:2 E5:4 D5:4 G#4:6 B4:2 E5:8 A5:4 -:2 G5:2 E5:4 C5:4 F5:4 E5:2 C5:2 A4:8 B4:4 D5:4 G#4:4 E4:4 A4:12 -:4' },
        { i: 'tuba', bass: ['r..r..5.r...5.3.', 'r..r..5.r.3.5...'], at: 28, v: 0.38 },
        { i: 'marimba', arp: ['0.1.2.1.0.2.1.2.', '0.2.1.2.0.1.2.1.'], at: 57, v: 0.16, pan: -0.3 },
        { i: 'wood', drum: ['x..x..x.x..x..x.', 'x..x..x.x.xxx.x.'], v: 0.1, pan: 0.35 },
        { i: 'taiko', drum: ['X.....x.X...x...', 'X.....x.X.x.x.x.'], v: 0.32, rev: 0.2 },
        { i: 'snareSoft', drum: ['....x.....x.x...', '....x.....x.x.xx'], v: 0.16 },
        { i: 'strings', chord: 'x-----..x---x-..', at: 55, v: 0.12, from: 2 },
    ] },
    win: { bpm: 100, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'vibes', v: 0.26, rev: 0.4, tune: 'A4:3 G4:1 A4:4 C5:4 F5:4 E5:3 D5:1 B4:4 D5:4 G5:4 E5:6 C5:2 G5:8 C6:12 -:4' },
        { i: 'uke', chord: ['....x.....x.x...', '....x.....x.x...', '....x.....x.x...', 'x---------......'], at: 60, v: 0.14 },
        { i: 'upright', bass: ['r-....5.r...5...', 'r-....5.r...5...', 'r-....5.r...5...', 'r-------........'], at: 31, v: 0.4 },
        { i: 'wood', drum: ['x..x..x...x.....', 'x..x..x...x.....', 'x..x..x...x.....', 'x...............'], v: 0.07 },
    ] },
};
