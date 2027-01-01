/**
 * The song of the chestnut fort, in the format of songs.js and original to the game: a round dance in the old Dorian mode for a pipe and a fiddle
 * over a drone, as it might have been danced round a fire, with a frame drum and a harp. For the Great Tortoise the legion's drums and brass march
 * over it, and the pipe answers from behind the palisade.
 */
const PIPE = 'D5:4 F5:2 A5:2 G5:4 F5:2 E5:2 C5:4 E5:2 G5:2 E5:4 C5:4 D5:4 F5:2 A5:2 D6:4 C6:2 A5:2 A5:2 C6:2 A5:2 E5:2 A5:8 '
    + 'F5:4 A5:2 C6:2 A5:4 F5:4 G5:4 B5:2 D6:2 B5:4 G5:4 A5:2 G5:2 F5:2 E5:2 D5:4 A4:4 C5:2 D5:2 E5:4 D5:8';
const FIDDLE = 'A4:8 D5:4 A4:4 G4:8 C5:8 A4:8 F4:4 A4:4 C5:8 A4:8 A4:8 C5:8 B4:8 D5:8 F4:8 A4:8 G4:8 A4:8';

export const hillfort = {
    fly: { bpm: 104, bars: ['Dm', 'C', 'Dm', 'Am', 'F', 'G', 'Dm', 'Dm'], parts: [
        { i: 'ney', v: 0.2, rev: 0.35, pan: 0.15, on: '101', tune: PIPE },
        { i: 'violin', v: 0.13, rev: 0.3, pan: -0.25, from: 1, tune: FIDDLE },
        { i: 'harp', arp: ['0.1.2.1.0.1.2.1.', '0.2.1.2.0.2.1.2.'], at: 57, v: 0.17, pan: -0.15, rev: 0.3 },
        { i: 'cellos', bass: 'r---------------', at: 38, v: 0.16 },
        { i: 'dum', drum: ['X.....x.X.......', 'X.....x.X...x...'], v: 0.3 },
        { i: 'tek', drum: ['...x..x...x.x.x.', '...x..x...x.x.xx'], v: 0.1, pan: 0.3, from: 1 },
        { i: 'wood', drum: '....x.......x...', v: 0.07, pan: -0.35, from: 2 },
    ] },
    boss: { bpm: 116, bars: ['Dm', 'Dm', 'C', 'C', 'F', 'G', 'Am', 'Dm'], parts: [
        { i: 'trombones', v: 0.24, rev: 0.25, pan: -0.15, tune: 'D4:6 D4:2 F4:4 A4:4 D4:6 D4:2 A4:8 E4:6 E4:2 G4:4 C5:4 G4:8 E4:8 F4:6 F4:2 A4:4 C5:4 B4:8 G4:8 E4:6 E4:2 A4:4 C5:4 A4:8 D4:8' },
        { i: 'ney', v: 0.19, rev: 0.35, pan: 0.25, from: 1, tune: 'A5:4 F5:2 D5:2 F5:4 A5:4 D6:8 A5:8 G5:4 E5:2 C5:2 E5:4 G5:4 C6:8 G5:8 A5:4 C6:2 A5:2 F5:4 A5:4 B5:4 D6:2 B5:2 G5:8 C6:4 A5:2 E5:2 A5:4 C6:4 D6:8 A5:8' },
        { i: 'tuba', bass: ['r...r...5...r...', 'r...r...5.r.r...'], at: 38, v: 0.34 },
        { i: 'fieldDrum', drum: ['x..xx..xx.x.x.x.', 'x..xx..xx.xxxxx.'], v: 0.13, pan: 0.2 },
        { i: 'warDrum', drum: ['X.......X.......', 'X.......X...x...'], v: 0.34 },
        { i: 'strings', arp: '0.1.2.1.0.1.2.1.', at: 50, v: 0.13, from: 1 },
    ] },
    win: { bpm: 112, bars: ['F', 'G', 'Dm', 'Dm'], parts: [
        { i: 'ney', v: 0.24, rev: 0.35, tune: 'A5:4 F5:2 A5:2 C6:8 B5:4 G5:2 B5:2 D6:8 F6:4 E6:2 D6:2 A5:4 F5:4 D5:12 -:4' },
        { i: 'harp', arp: ['0.1.2.1.0.1.2.1.', '0.1.2.1.0.1.2.1.', '0.1.2.1.0.1.2.1.', '0...1...2.......'], at: 57, v: 0.22, rev: 0.35 },
        { i: 'cellos', bass: 'r---------------', at: 38, v: 0.2 },
        { i: 'dum', drum: ['X...x.x.X...x.x.', 'X...x.x.X...x.x.', 'X...x.x.X...x.x.', 'X...............'], v: 0.32 },
    ] },
};
