/**
 * The song of the frozen pond, in the format of songs.js and original to the game: an organ at the edge of the ice, played with cold fingers while people find
 * their seats, over a bass that skates. For the pike the same evening from below: glass, slow water, and something that goes round and round.
 */
const RINK = 'D5:4 G5:2 A5:2 B5:4 G5:4 C6:4 B5:2 A5:2 G5:4 E5:4 D5:4 G5:2 A5:2 B5:4 D6:4 A5:12 D5:4 B5:4 B5:2 A5:2 G5:4 D5:4 E5:4 G5:4 C6:4 B5:2 A5:2 A5:4 F#5:4 D5:4 F#5:2 A5:2 G5:12 D5:4 '
    + 'E5:4 G5:4 B5:6 A5:2 G5:4 E5:4 C5:4 E5:4 D5:4 G5:4 B5:6 A5:2 A5:8 F#5:4 A5:4 B5:4 G5:4 E5:4 G5:2 B5:2 C6:4 A5:4 E5:4 A5:4 D6:4 C6:2 A5:2 F#5:4 A5:4 G5:12 D5:4';
const BELOW = 'E5:6 G5:2 B5:8 E5:6 G5:2 F#5:2 G5:2 B5:4 C6:6 B5:2 G5:4 E5:4 D#5:6 F#5:2 B4:8 G5:4 B5:4 E6:6 D6:2 C6:6 B5:2 A5:4 E5:4 F#5:4 A5:4 B5:4 D#5:4 E5:12 B4:4';

export const pond = {
    fly: { bpm: 126, bars: ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G', 'Em', 'C', 'G', 'D', 'Em', 'Am', 'D', 'G'], parts: [
        { i: 'organ', v: 0.16, rev: 0.3, pan: 0.1, on: '110', tune: RINK },
        { i: 'glass', v: 0.12, rev: 0.45, pan: -0.25, on: '011', tune: RINK },
        { i: 'upright', bass: ['r...5...r...5...', 'r...5...r.r.5...'], at: 34, v: 0.32 },
        { i: 'pizz', chord: '..x...x...x...x.', at: 58, v: 0.12, pan: 0.25 },
        { i: 'brush', drum: 'x.x.x.x.x.x.x.xx', v: 0.09, pan: 0.2, from: 1 },
        { i: 'kickSoft', drum: 'x.......x.......', v: 0.22, from: 1 },
        { i: 'clap', drum: ['....x.......x...', '....x.......x.x.'], v: 0.07, pan: -0.3, from: 2 },
        { i: 'vibes', arp: '0...1...2...1...', at: 62, v: 0.09, rev: 0.4, pan: -0.15, from: 2 },
    ] },
    boss: { bpm: 112, bars: ['Em', 'Em', 'C', 'B', 'Em', 'Am', 'B', 'Em'], parts: [
        { i: 'glass', v: 0.16, rev: 0.5, pan: 0.12, tune: BELOW },
        { i: 'organ', v: 0.09, rev: 0.4, pan: -0.15, from: 1, tune: BELOW },
        { i: 'tuba', bass: ['r.......5.......', 'r.......5...r...'], at: 33, v: 0.36 },
        { i: 'gurgle', drum: ['x...........x...', 'x.....x.........'], v: 0.14, pan: -0.3 },
        { i: 'vibes', arp: ['0.1.2.1.0.1.2.1.', '0.2.1.2.0.2.1.2.'], at: 58, v: 0.1, rev: 0.3, pan: 0.3 },
        { i: 'taiko', drum: ['X.....x.X.......', 'X.....x.X...x.x.'], v: 0.32, rev: 0.25 },
        { i: 'brush', drum: 'x.x.x.x.x.x.x.x.', v: 0.08, pan: 0.25 },
        { i: 'strings', chord: 'x-------x-------', at: 55, v: 0.13, from: 2 },
    ] },
    win: { bpm: 126, bars: ['C', 'D', 'G', 'G'], parts: [
        { i: 'organ', v: 0.17, rev: 0.35, tune: 'E5:4 G5:4 C6:4 E6:4 D6:4 C6:2 A5:2 F#5:4 A5:4 B5:4 G5:4 D5:4 B4:4 G5:16' },
        { i: 'glass', v: 0.13, rev: 0.45, tune: 'E5:4 G5:4 C6:4 E6:4 D6:4 C6:2 A5:2 F#5:4 A5:4 B5:4 G5:4 D5:4 B4:4 G5:16' },
        { i: 'upright', bass: ['r...5...r...5...', 'r...5...r...5...', 'r...5...r...5...', 'r---------------'], at: 34, v: 0.34 },
        { i: 'pizz', chord: ['..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.', 'x...............'], at: 58, v: 0.13 },
    ] },
};
