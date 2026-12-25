/**
 * The song of the dig behind the shed, in the format of songs.js and original to the game: a late-summer afternoon at a walking pace, somebody
 * whistling who has nothing else to do, and plucked strings that dig, two shovels up and one down. For the Gypsosaur the same tune is put on stilts: a marimba,
 * for bones, and wood that rattles in the off-beats, and a tuba runs after its own tail.
 */
const KOPANIE = 'C5:4 E5:2 G5:2 A5:4 G5:4 E5:6 D5:2 C5:4 -:4 D5:4 F5:2 A5:2 B5:4 A5:4 G5:12 -:4 '
    + 'C6:4 B5:2 A5:2 G5:4 E5:4 F5:6 A5:2 G5:8 E5:4 D5:2 E5:2 F5:4 D5:4 C5:12 -:4';

export const fossil = {
    fly: { bpm: 104, bars: ['C', 'C', 'Dm', 'G', 'C', 'F', 'G', 'C'], parts: [
        { i: 'whistle', v: 0.17, rev: 0.35, pan: 0.2, on: '101', tune: KOPANIE },
        { i: 'upright', bass: ['r.......5.......', 'r.......5...3...'], at: 33, v: 0.4 },
        { i: 'pizz', chord: ['....x.......x...', '....x.......x.o.'], at: 60, v: 0.16, pan: -0.3 },
        { i: 'wood', drum: ['x..o..x...o.x...', 'x..o..x...o.x.oo'], v: 0.06, pan: 0.35 },
        { i: 'brush', drum: ['x...o...x...o...', 'x...o...x..oo...'], v: 0.09, pan: -0.15, from: 1 },
        { i: 'pizz', arp: ['0.1.2.1.0.1.2.1.', '0.2.1.2.0.2.1.2.'], at: 67, v: 0.08, pan: 0.3, on: '011' },
        { i: 'kickSoft', drum: 'x.......x.......', v: 0.24, from: 1 },
    ] },
    boss: { bpm: 126, bars: ['Am', 'Am', 'Dm', 'E', 'Am', 'F', 'E', 'Am'], parts: [
        { i: 'marimba', v: 0.3, rev: 0.25, pan: 0.15, tune: 'A4:4 C5:2 E5:2 A5:4 E5:4 C5:6 B4:2 A4:4 -:4 D5:4 F5:2 A5:2 G#5:4 F5:4 E5:12 -:4 A5:4 G#5:2 A5:2 E5:4 C5:4 A5:4 F5:2 C5:2 F5:8 E5:4 F5:2 E5:2 D5:4 G#4:4 A4:12 -:4' },
        { i: 'tuba', bass: ['r...5...r...3...', 'r...5...3...5...'], at: 33, v: 0.38 },
        { i: 'kick', drum: 'X.......X.......', v: 0.42 },
        { i: 'wood', drum: ['x.xo..x.x.xo..x.', 'x.xo..x.xoxo.xxx'], v: 0.09, pan: -0.35 },
        { i: 'pizz', chord: '..x...x...x...x.', at: 60, v: 0.17, pan: 0.3 },
        { i: 'snare', drum: ['....x.......x...', '....x.......x.oo'], v: 0.12, rev: 0.2, pan: 0.1 },
        { i: 'taiko', drum: ['X...............', 'X.......x...x...'], v: 0.34, rev: 0.3, from: 1 },
        { i: 'strings', arp: '0.1.2.1.0.1.2.1.', at: 57, v: 0.12, from: 2 },
    ] },
    win: { bpm: 104, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'whistle', v: 0.24, rev: 0.4, tune: 'A5:4 F5:2 A5:2 C6:8 B5:4 G5:2 B5:2 D6:8 C6:4 G5:4 E5:4 G5:4 C6:12 -:4' },
        { i: 'pizz', chord: ['x...x...x...x...', 'x...x...x...x...', 'x...x...x...x...', 'x...............'], at: 60, v: 0.19 },
        { i: 'upright', bass: ['r.......5.......', 'r.......5.......', 'r.......5.......', 'r-------........'], at: 33, v: 0.4 },
        { i: 'wood', drum: ['x..o..x...o.x...', 'x..o..x...o.x...', 'x..o..x...o.x...', 'x...............'], v: 0.08 },
        { i: 'bell', arp: ['0...1...2...1...', '0...1...2...1...', '0...1...2...1...', '0...............'], at: 72, v: 0.12, rev: 0.5 },
    ] },
};
