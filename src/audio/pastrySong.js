/**
 * The song of Grandma's pastry board, in the format of songs.js and original to the game: a kitchen waltz, hummed over the dough by somebody who has all evening,
 * on an accordion and a music box, with the rolling pin for a drum. For Zakwas the same kitchen, but everything in it rises.
 */
const WALTZ = 'E5:4 G5:4 E5:4 C5:6 D5:2 E5:4 F5:4 A5:4 F5:4 D5:8 G5:4 E5:4 G5:4 C6:4 A5:6 G5:2 E5:4 F5:4 E5:4 D5:4 G5:12 '
    + 'A5:4 C6:4 A5:4 G5:6 E5:2 G5:4 D5:4 G5:4 B5:4 C6:6 B5:2 A5:4 A5:2 G5:2 F5:4 A5:4 G5:4 E5:4 C5:4 D5:4 F5:4 B4:4 C5:12';
const SWELLS = 'A4:2 C5:2 E5:4 D5:2 C5:2 A4:4 E5:2 E5:2 A5:4 G5:2 E5:2 C5:4 F5:2 A5:2 C6:4 A5:2 F5:2 C5:4 E5:2 G#5:2 B5:4 G#5:4 E5:4 '
    + 'A5:2 C6:2 A5:4 E5:2 C5:2 A4:4 D5:2 F5:2 A5:4 F5:2 D5:2 A4:4 B4:2 E5:2 G#5:4 B5:4 E5:4 C5:4 E5:4 A4:8';

export const pastry = {
    fly: { bpm: 138, steps: 12, bars: ['C', 'C', 'F', 'G', 'C', 'Am', 'Dm', 'G', 'F', 'C', 'G', 'Am', 'F', 'C', 'G', 'C'], parts: [
        { i: 'organ', v: 0.15, rev: 0.3, pan: 0.15, on: '110', tune: WALTZ },
        { i: 'musicBox', v: 0.15, rev: 0.4, pan: -0.2, on: '011', tune: WALTZ },
        { i: 'upright', bass: ['r...........', '5...........'], at: 34, v: 0.34 },
        { i: 'pizz', chord: '....x...x...', at: 58, v: 0.14, pan: 0.25 },
        { i: 'wood', drum: ['....o...o...', '....o...o.o.'], v: 0.07, pan: -0.35 },
        { i: 'brush', drum: 'x...o...o...', v: 0.1, pan: 0.2, from: 1 },
        { i: 'kickSoft', drum: 'x...........', v: 0.22, from: 1 },
        { i: 'uke', arp: '0.1.2.1.2.1.', at: 58, v: 0.1, pan: -0.15, from: 2 },
    ] },
    boss: { bpm: 126, bars: ['Am', 'Am', 'F', 'E', 'Am', 'Dm', 'E', 'Am'], parts: [
        { i: 'organ', v: 0.17, rev: 0.25, pan: 0.1, tune: SWELLS },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r.r.5...'], at: 33, v: 0.36 },
        { i: 'gurgle', drum: ['x.......x.......', 'x.....x.x.......'], v: 0.16, pan: -0.3 },
        { i: 'marimba', arp: ['0.1.2.1.0.1.2.1.', '0.2.1.2.0.2.1.2.'], at: 57, v: 0.14, pan: 0.3 },
        { i: 'wood', drum: 'x.x.x.x.x.x.xxx.', v: 0.09, pan: -0.35 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x.x.'], v: 0.32, rev: 0.2 },
        { i: 'snareSoft', drum: ['....x.......x...', '....x.......x.xx'], v: 0.15 },
        { i: 'strings', chord: 'x-------x-------', at: 56, v: 0.13, from: 2 },
    ] },
    win: { bpm: 132, steps: 12, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'organ', v: 0.17, rev: 0.35, tune: 'A5:4 C6:4 A5:4 G5:4 B5:4 D6:4 C6:4 G5:4 E5:4 C5:12' },
        { i: 'musicBox', v: 0.15, rev: 0.4, tune: 'A5:4 C6:4 A5:4 G5:4 B5:4 D6:4 C6:4 G5:4 E5:4 C5:12' },
        { i: 'upright', bass: ['r...........', 'r...........', 'r...........', 'r-----------'], at: 34, v: 0.34 },
        { i: 'pizz', chord: ['....x...x...', '....x...x...', '....x...x...', 'x...........'], at: 58, v: 0.14 },
    ] },
};
