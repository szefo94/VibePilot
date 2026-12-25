/**
 * The song of the block corner, in the format of songs.js and original to the game: a march for a toy orchestra with a workman's whistle in it. Under it
 * the wooden blocks count along, and every fourth bar something falls over. The Scraper gets the same tune in low brass, a storey higher every time.
 */
const MARCH = 'G4:2 G4:2 C5:4 E5:3 D5:1 C5:4 A4:4 C5:2 A4:2 G4:8 F5:3 E5:1 D5:4 B4:2 C5:2 D5:4 E5:4 C5:4 G4:4 -:4 '
    + 'G4:2 G4:2 C5:4 E5:3 F5:1 G5:4 A5:4 G5:2 E5:2 F5:8 E5:3 D5:1 C5:4 A4:2 B4:2 D5:4 C5:12 -:4';

export const blocks = {
    fly: { bpm: 112, bars: ['C', 'F', 'G', 'C', 'C', 'F', 'G', 'C'], parts: [
        { i: 'vibes', v: 0.22, rev: 0.3, pan: -0.15, on: '10', tune: MARCH },
        { i: 'pizz', v: 0.26, rev: 0.25, pan: 0.15, on: '01', tune: MARCH },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r.3.5...'], at: 31, v: 0.32 },
        { i: 'uke', chord: ['....x.......x...', '....x.......x.x.'], at: 60, v: 0.12, pan: 0.3 },
        { i: 'wood', drum: ['x.x...x.x.x...x.', 'x.x...x.x.x...x.', 'x.x...x.x.x...x.', 'x.x.xxx.x..xxxxx'], v: 0.08, pan: -0.35 },
        { i: 'kickSoft', drum: 'x.......x.......', v: 0.24, from: 1 },
        { i: 'brush', drum: '....o..o....o...', v: 0.08, pan: 0.2, from: 1 },
    ] },
    boss: { bpm: 132, bars: ['Cm', 'Cm', 'Fm', 'G', 'Cm', 'Ab', 'G', 'Cm'], parts: [
        { i: 'brass', v: 0.2, rev: 0.2, pan: 0.1, tune: 'C4:3 C4:1 Eb4:4 G4:4 Eb4:4 C5:8 -:4 G4:2 B4:2 C5:4 Ab4:4 F4:4 Ab4:4 G4:8 B4:4 D5:4 Eb5:3 D5:1 C5:4 G4:4 C5:4 Ab4:4 C5:4 Eb5:8 D5:4 B4:4 G4:4 D5:4 C5:12 -:4' },
        { i: 'tuba', bass: ['r.r.5.r.r.r.5.3.', 'r.r.5.r.r.3.5.5.'], at: 28, v: 0.38 },
        { i: 'marimba', arp: ['0.1.2.1.0.1.2.1.', '0.2.1.2.0.2.1.2.'], at: 60, v: 0.16, pan: -0.3 },
        { i: 'wood', drum: ['x.xx..x.x.xx..x.', 'x.xx..x.x.xxx.xx'], v: 0.1, pan: 0.35 },
        { i: 'taiko', drum: ['X...x...X...x.x.', 'X...x...X.x.x.x.'], v: 0.32, rev: 0.2 },
        { i: 'snareSoft', drum: ['....x.......x...', '....x.......x.xx'], v: 0.16 },
        { i: 'strings', chord: 'x-..x-..x---x-..', at: 55, v: 0.12, from: 2 },
    ] },
    win: { bpm: 104, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'vibes', v: 0.26, rev: 0.4, tune: 'A4:2 A4:2 C5:4 F5:3 E5:1 F5:4 D5:4 G5:4 B5:4 A5:2 G5:2 E5:4 G5:4 C5:8 C6:12 -:4' },
        { i: 'uke', chord: ['....x.......x...', '....x.......x...', '....x.......x...', 'x---------......'], at: 60, v: 0.14 },
        { i: 'tuba', bass: ['r...5...r...5...', 'r...5...r...5...', 'r...5...r...5...', 'r-------........'], at: 31, v: 0.34 },
        { i: 'wood', drum: ['x.x...x.x.x...x.', 'x.x...x.x.x...x.', 'x.x...x.x.x.xxxx', 'x...............'], v: 0.08 },
    ] },
};
