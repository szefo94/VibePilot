/**
 * The song of the harvest in Roztocze, in the format of songs.js and original to the game: a slow walking dance in three over a drone, as the
 * reapers might have sung it on the way home, for a fiddle, a pipe and low strings that lie there like the hills. While the bales are loaded the
 * storm comes nearer (`boss`, though there is no boss: director.js setMood): the same band hurries, with thunder in the big drum.
 */
const HOME = 'D5:4 E5:2 F5:4 E5:2 D5:4 A4:8 C5:4 D5:2 E5:4 G5:2 E5:4 D5:8 F5:4 G5:2 A5:4 G5:2 F5:4 C5:8 E5:4 C5:2 D5:2 E5:4 A4:8 -:4 '
    + 'A5:4 G5:2 F5:4 E5:2 D5:4 F5:8 G5:4 E5:2 C5:4 D5:2 E5:4 G5:8 F5:4 E5:2 D5:4 F5:2 G5:4 D5:8 E5:4 G5:2 E5:4 C5:2 D5:8 -:4';
const HURRY = 'D5:2 F5:2 A5:2 F5:2 D5:2 F5:2 A5:4 G5:2 F5:2 D5:4 G5:2 A5:2 G5:2 F5:2 D5:4 A5:2 F5:2 D5:4 A4:4 '
    + 'F5:2 A5:2 C6:4 A5:2 F5:2 C5:2 E5:2 G5:4 E5:2 C5:2 E5:2 G5:2 A5:2 G5:2 E5:4 A5:4 D5:8';

export const roztocze = {
    fly: { bpm: 96, steps: 12, bars: ['Dm', 'Dm', 'C', 'Dm', 'F', 'F', 'Am', 'Am', 'Dm', 'Dm', 'C', 'C', 'Bb', 'Gm', 'C', 'Dm'], parts: [
        { i: 'violin', v: 0.2, rev: 0.5, pan: -0.2, on: '101', tune: HOME },
        { i: 'ney', v: 0.17, rev: 0.5, pan: 0.2, on: '010', tune: HOME },
        { i: 'bows', chord: 'x-----------', at: 45, v: 0.1, rev: 0.5 },
        { i: 'upright', bass: ['r...........', 'r.......5...'], at: 33, v: 0.38 },
        { i: 'harp', arp: ['0...1...2...', '0...2...1...'], at: 57, v: 0.13, pan: 0.3, rev: 0.4 },
        { i: 'fieldDrum', drum: ['x.......o...', 'x...o...o...'], v: 0.12, rev: 0.3, from: 1 },
        { i: 'brush', drum: 'x...o...o...', v: 0.09, pan: 0.2, from: 1 },
        { i: 'tuba', bass: 'r.......5...', at: 33, v: 0.2, from: 2 },
    ] },
    boss: { bpm: 132, steps: 12, bars: ['Dm', 'Dm', 'Gm', 'Dm', 'F', 'C', 'Am', 'Dm'], parts: [
        { i: 'violin', v: 0.22, rev: 0.3, pan: -0.15, tune: HURRY },
        { i: 'upright', bass: ['r...5...5...', 'r...5...3...'], at: 33, v: 0.42 },
        { i: 'uke', chord: '....x...x...', at: 62, v: 0.15, pan: 0.3 },
        { i: 'warDrum', drum: ['X...........', 'X.......x...'], v: 0.32, rev: 0.4 },
        { i: 'fieldDrum', drum: ['x..xx...x...', 'x..xx..xx.x.'], v: 0.15, rev: 0.2, pan: 0.15 },
        { i: 'strings', arp: '0.1.2.1.2.1.', at: 57, v: 0.13, from: 1 },
        { i: 'bows', chord: 'x-----------', at: 45, v: 0.13, rev: 0.4, from: 1 },
    ] },
    win: { bpm: 112, steps: 12, bars: ['Bb', 'C', 'F', 'F'], parts: [
        { i: 'violin', v: 0.24, rev: 0.4, tune: 'D5:2 F5:2 Bb5:4 F5:4 E5:2 G5:2 C6:4 G5:4 A5:12 F5:8 -:4' },
        { i: 'uke', chord: ['x...x...x...', 'x...x...x...', 'x...x...x...', 'x...........'], at: 62, v: 0.2 },
        { i: 'upright', bass: ['r...5...5...', 'r...5...5...', 'r...5...5...', 'r-------....'], at: 33, v: 0.42 },
        { i: 'clap', drum: ['....x...x...', '....x...x...', 'x...x...x...', 'X...........'], v: 0.16, rev: 0.3 },
    ] },
};
