/**
 * The song of the scout camp, in the format of songs.js and original to the game: a guitar by the fire after everybody else has gone to bed, and somebody
 * who still whistles the round of the evening. For the Bonfiend the round is taken up by the fire itself: it stamps, drums on logs, and is always a little ahead.
 */
const OGNISKO = 'G4:4 B4:2 D5:2 G5:6 E5:2 D5:8 B4:4 -:4 C5:4 E5:2 D5:2 B4:4 A4:4 D5:12 -:4 '
    + 'E5:4 G5:2 E5:2 D5:4 B4:4 C5:6 D5:2 E5:8 D5:4 B4:2 A4:2 F#4:4 A4:4 G4:12 -:4';

export const camp = {
    fly: { bpm: 96, bars: ['G', 'G', 'C', 'D', 'Em', 'C', 'D', 'G'], parts: [
        { i: 'whistle', v: 0.16, rev: 0.4, pan: 0.2, on: '101', tune: OGNISKO },
        { i: 'guitar', arp: ['0.1.2.1.0.2.1.2.', '0.2.1.2.0.1.2.1.'], at: 55, v: 0.2, pan: -0.25 },
        { i: 'upright', bass: ['r.......5.......', 'r.......5...3...'], at: 31, v: 0.36 },
        { i: 'uke', chord: ['....x.x.....x.x.', '....x.x...x.x.x.'], at: 62, v: 0.1, pan: 0.35, from: 1 },
        { i: 'wood', drum: ['x.....x...x.....', 'x.....x...x...o.'], v: 0.05, pan: 0.3 },
        { i: 'brush', drum: 'x...o...x...o...', v: 0.08, pan: -0.15, from: 1 },
        { i: 'kickSoft', drum: 'x.......x.......', v: 0.22, from: 1 },
    ] },
    boss: { bpm: 138, bars: ['Em', 'Em', 'Am', 'B', 'Em', 'C', 'B', 'Em'], parts: [
        { i: 'pizz', v: 0.3, rev: 0.25, pan: 0.15, tune: 'E5:4 G5:2 B5:2 E5:4 D#5:4 E5:6 F#5:2 G5:4 -:4 A5:4 C6:2 A5:2 E5:4 G5:4 F#5:12 -:4 G5:4 F#5:2 E5:2 B5:4 G5:4 E5:4 G5:2 C6:2 B5:8 A5:4 F#5:2 D#5:2 B4:4 D#5:4 E5:12 -:4' },
        { i: 'tuba', bass: ['r..r..5.r...3...', 'r..r..5.r.3.5...'], at: 28, v: 0.36 },
        { i: 'taiko', drum: ['X..x..x.X...x...', 'X..x..x.X.x.x.x.'], v: 0.36, rev: 0.25 },
        { i: 'wood', drum: ['x.xx.xx.x.xx.xx.', 'x.xx.xx.xxx.xxxx'], v: 0.09, pan: -0.35 },
        { i: 'guitar', chord: '..x...x...x...x.', at: 55, v: 0.18, pan: 0.3 },
        { i: 'kick', drum: 'X.......X.......', v: 0.36 },
        { i: 'strings', arp: '0.1.2.1.0.1.2.1.', at: 52, v: 0.13, from: 2 },
    ] },
    win: { bpm: 92, bars: ['C', 'D', 'G', 'G'], parts: [
        { i: 'whistle', v: 0.22, rev: 0.45, tune: 'E5:4 C5:2 E5:2 G5:8 F#5:4 D5:2 F#5:2 A5:8 G5:4 D5:4 B4:4 D5:4 G5:12 -:4' },
        { i: 'guitar', arp: ['0.1.2.1.0.1.2.1.', '0.1.2.1.0.1.2.1.', '0.1.2.1.0.1.2.1.', '0...1...2.......'], at: 55, v: 0.22 },
        { i: 'upright', bass: ['r.......5.......', 'r.......5.......', 'r.......5.......', 'r-------........'], at: 31, v: 0.38 },
        { i: 'bell', arp: ['0...1...2...1...', '0...1...2...1...', '0...1...2...1...', '0...............'], at: 74, v: 0.1, rev: 0.5 },
        { i: 'brush', drum: ['x...o...x...o...', 'x...o...x...o...', 'x...o...x...o...', 'x...............'], v: 0.08 },
    ] },
};
