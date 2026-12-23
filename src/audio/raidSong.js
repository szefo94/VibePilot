/**
 * The song of the raid under the World Tree, in the format of songs.js: a night watch. Original to the game.
 * In flight a lullaby for voice and flute over harp and low strings, for this is where the night lamps shine; the nearer the fight, the
 * more drums come under it. For the captains and their lord the same lullaby is turned into a march in a darker key.
 */
const LULLABY = 'A4:6 C5:2 E5:8 F5:4 E5:4 D5:4 C5:4 G4:6 B4:2 D5:8 E5:12 -:4 A4:6 C5:2 F5:8 G5:4 F5:4 E5:4 C5:4 D5:6 E5:2 B4:8 A4:12 -:4 '
    + 'E5:6 G5:2 C6:8 B5:4 G5:4 E5:4 G5:4 A5:6 F5:2 C5:8 D5:12 -:4 F5:6 E5:2 D5:8 C5:4 D5:4 E5:4 A4:4 B4:6 D5:2 G#4:8 A4:12 -:4';
const MARCH = 'A4:4 A4:2 C5:2 E5:4 D#5:4 F5:6 E5:2 C5:8 B4:4 B4:2 D5:2 F5:4 E5:4 G#4:8 B4:4 E5:4 A4:4 A4:2 C5:2 F5:4 E5:4 D5:6 F5:2 A5:8 G#5:4 F5:4 E5:4 D5:4 E5:12 -:4 '
    + 'C5:4 E5:4 A5:8 G5:6 E5:2 C5:8 D5:4 F5:4 Bb5:8 A5:6 F5:2 D5:8 E5:4 E5:2 F5:2 E5:4 D5:4 C5:6 D5:2 E5:8 F5:4 D5:4 B4:4 G#4:4 A4:12 -:4';
const lower = tune => tune.replace(/([A-G][#b]?)(\d)/g, (all, n, o) => n + (o - 1));

export const raid = {
    fly: { bpm: 76, gain: 0.8, bars: ['Am', 'F', 'G', 'C', 'Am', 'F', 'E', 'Am', 'C', 'Em', 'F', 'G', 'Dm', 'Am', 'E', 'Am'], parts: [
        { i: 'soprano', tune: LULLABY, v: 0.2, rev: 0.7, dly: 0.2, on: '10' },
        { i: 'violin', tune: LULLABY, v: 0.15, rev: 0.65, pan: 0.2, on: '01' },
        { i: 'horn', tune: lower(LULLABY), v: 0.16, rev: 0.6, from: 1 },
        { i: 'harp', arp: ['0.2.1.3.2.4.3.1.', '0.1.3.2.4.2.3.1.'], at: 57, v: 0.2, pan: -0.3, rev: 0.5, dly: 0.2 },
        { i: 'choir', chord: 'x---------------', at: 55, v: 0.14, rev: 0.7, rel: 0.9 },
        { i: 'bell', arp: ['................', '........3.......', '................', '....4...........'], at: 69, v: 0.1, rev: 0.8, pan: 0.35 },
        { i: 'sub', bass: 'r---------------', at: 31, v: 0.27, rel: 0.6 },
        { i: 'taiko', drum: ['X.........x.....', 'X.........x...x.'], v: 0.28, rev: 0.55, from: 1 },
        { i: 'strings', arp: '0.0.2.0.1.0.2.0.', at: 52, v: 0.2, rev: 0.3, from: 2, pan: -0.15 },
        { i: 'taiko', drum: ['X..x..x.X..x..x.', 'X..x..x.X.x.x.xx'], v: 0.4, rev: 0.4, from: 2 },
        { i: 'snareSoft', drum: ['x..x..x.x..x..xx', 'x..x..x.x.xxx.x.'], v: 0.18, rev: 0.3, from: 2, pan: 0.2 },
    ] },
    boss: { bpm: 122, gain: 0.8, bars: ['Am', 'F', 'Bb', 'E', 'Am', 'Dm', 'E', 'E', 'Am', 'C', 'Bb', 'Dm', 'E', 'F', 'E', 'Am'], parts: [
        { i: 'brass', tune: lower(MARCH), v: 0.29, rev: 0.45 },
        { i: 'violin', tune: MARCH, v: 0.17, rev: 0.45, on: '01' },
        { i: 'soprano', v: 0.17, rev: 0.7, on: '10', tune: 'E5:16 F5:16 D5:16 E5:16 A5:16 A5:16 G#5:16 B5:16 C6:16 G5:16 F5:16 A5:16 G#5:16 A5:16 B5:16 A5:12 -:4' },
        { i: 'choir', chord: ['x-------x---x---', 'x-----x-x-------'], at: 57, v: 0.23, rev: 0.6 },
        { i: 'taiko', drum: ['X.xX..X.X.xX..x.', 'X.xX..X.X.x.xxxx'], v: 0.52, rev: 0.4 },
        { i: 'strings', arp: ['0.0.1.0.2.0.1.0.', '0.0.2.0.1.0.3.2.'], at: 52, v: 0.26, rev: 0.25, pan: -0.2 },
        { i: 'tuba', bass: ['r---r-..r---5-..', 'r---r-..r-5-r-..'], at: 33, v: 0.33, rev: 0.3 },
        { i: 'sub', bass: 'r---------------', at: 31, v: 0.24 },
        { i: 'bell', arp: ['0...............', '................'], at: 57, v: 0.15, rev: 0.8 },
        { i: 'crash', drum: ['X...............', ...Array(7).fill('................')], v: 0.22, rev: 0.5 },
        { i: 'snare', drum: ['x..xx.x.x..xx.x.', 'x..xx.x.x.xxx.xx'], v: 0.17, rev: 0.3, from: 2 },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.42, from: 2 },
        { i: 'horn', chord: ['x-------........', '........x-------'], at: 55, v: 0.2, rev: 0.5, from: 2 },
    ] },
    win: { bpm: 80, gain: 0.78, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'soprano', v: 0.22, rev: 0.7, tune: 'A4:6 C5:2 F5:8 G5:6 F5:2 D5:8 E5:6 G5:2 C6:8 C6:12 -:4' },
        { i: 'horn', v: 0.26, rev: 0.6, tune: 'F4:8 A4:8 G4:8 B4:8 C5:16 E5:12 -:4' },
        { i: 'choir', chord: ['x---------------', 'x---------------', 'x---------------', 'x-----------....'], at: 57, v: 0.26, rev: 0.6, rel: 0.6 },
        { i: 'harp', arp: ['0.1.2.3.4.3.2.1.', '0.1.2.3.4.3.2.1.', '0.1.2.3.4.3.4.3.', '4...............'], at: 60, v: 0.22, pan: -0.3, rev: 0.5 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x.x.', 'X...x...X.x.x.xx', 'X...............'], v: 0.42, rev: 0.5 },
        { i: 'tuba', bass: ['r-------r-------', 'r-------r-------', 'r---------------', 'r-----------....'], at: 31, v: 0.32, rev: 0.4 },
        { i: 'bell', arp: ['0...............', '0...............', '0.......2.......', '4...............'], at: 69, v: 0.16, rev: 0.8 },
        { i: 'crash', drum: ['................', '................', 'X...............', '................'], v: 0.22, rev: 0.6 },
    ] },
};
