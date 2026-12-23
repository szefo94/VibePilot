/**
 * The song of the siege of Whitebell, in the format of songs.js: high fantasy. Original to the game.
 * In flight the white city sings its hymn, horn and voice by turns, over harp and bells; the nearer the fight, the more of the host's
 * march comes up from under it. The king's fight is that hymn in minor, at a march; the end belongs to the wicked.
 */
const HYMN = 'F#5:6 E5:2 D5:4 A4:4 D5:4 F#5:4 A5:8 G5:6 E5:2 C5:8 D5:4 B4:4 G4:4 B4:4 D5:6 F#5:2 B5:8 A5:4 F#5:4 C#5:8 B4:4 D5:4 G5:6 F#5:2 E5:12 -:4 '
    + 'A5:6 F#5:2 D5:4 F#5:4 G5:4 E5:4 C6:8 B5:6 A5:2 G5:4 D5:4 F#5:4 A5:4 D6:8 B5:6 G5:2 E5:4 G5:4 F#5:4 D5:4 B4:8 D5:6 E5:2 A4:8 C#5:4 E5:4 A5:4 -:4';
const MARCH = 'D5:6 F5:2 A5:4 F5:4 E5:4 D5:4 A4:8 Bb4:4 D5:4 F5:6 D5:2 E5:4 G5:4 C5:8 A5:6 G5:2 F5:4 D5:4 C5:4 F5:4 A5:8 Bb5:6 A5:2 G5:4 D5:4 E5:4 C#5:4 A4:8 '
    + 'F5:4 Bb5:4 D6:8 C6:6 A5:2 F5:8 G5:4 C6:4 E6:8 D6:6 A5:2 F5:4 D5:4 G5:4 Bb5:4 D6:4 Bb5:4 F5:6 D5:2 Bb4:8 A4:4 C#5:4 E5:4 G5:4 A5:12 -:4';
const lower = tune => tune.replace(/([A-G][#b]?)(\d)/g, (all, n, o) => n + (o - 1));

export const whitebell = {
    fly: { bpm: 84, gain: 0.8, bars: ['D', 'D', 'C', 'G', 'Bm', 'F#m', 'G', 'A', 'D', 'C', 'G', 'D', 'Em', 'Bm', 'Asus4', 'A'], parts: [
        { i: 'horn', tune: lower(HYMN), v: 0.3, rev: 0.6, on: '10' },
        { i: 'soprano', tune: HYMN, v: 0.19, rev: 0.7, on: '01' },
        { i: 'violin', tune: HYMN, v: 0.1, rev: 0.6, pan: 0.2, from: 1 },
        { i: 'choir', chord: 'x---------------', at: 57, v: 0.15, rev: 0.7, rel: 0.8 },
        { i: 'harp', arp: ['0.1.2.3.4.3.2.1.', '0.2.1.3.2.4.3.2.'], at: 57, v: 0.18, pan: -0.3, rev: 0.45 },
        { i: 'bell', arp: ['0...............', '................', '................', '2...............'], at: 62, v: 0.12, rev: 0.8, pan: 0.3 },
        { i: 'sub', bass: 'r---------------', at: 31, v: 0.28, rel: 0.6 },
        { i: 'taiko', drum: ['X.......x.......', 'X.......x...x.x.'], v: 0.28, rev: 0.5 },
        { i: 'tuba', bass: ['r---....r---....', 'r---....r---5---'], at: 33, v: 0.28, rev: 0.35, from: 1 },
        { i: 'strings', arp: '0.0.1.0.2.0.1.0.', at: 52, v: 0.2, rev: 0.3, from: 1, pan: -0.2 },
        { i: 'taiko', drum: ['X..x..X.X..x..x.', 'X..x..X.X.x.x.xx'], v: 0.42, rev: 0.4, from: 2 },
        { i: 'snareSoft', drum: ['x..xx.x.x..xx.x.', 'x..xx.x.x.xxx.xx'], v: 0.2, rev: 0.3, from: 2, pan: 0.2 },
        { i: 'brass', chord: ['x---....x-x-x---', 'x---....x-------'], at: 50, v: 0.18, rev: 0.45, from: 2 },
    ] },
    boss: { bpm: 126, gain: 0.8, bars: ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'F', 'Gm', 'A', 'Bb', 'F', 'C', 'Dm', 'Gm', 'Bb', 'A', 'A'], parts: [
        { i: 'brass', tune: lower(MARCH), v: 0.3, rev: 0.45 },
        { i: 'violin', tune: MARCH, v: 0.17, rev: 0.45, on: '01' },
        { i: 'soprano', v: 0.17, rev: 0.7, on: '10', tune: 'A5:16 F5:16 D5:16 E5:16 F5:16 A5:16 Bb5:16 A5:16 Bb5:16 C6:16 G5:16 A5:16 Bb5:16 D6:16 C#6:16 A5:12 -:4' },
        { i: 'choir', chord: ['x-------x-------', 'x-----x-x---x---'], at: 60, v: 0.23, rev: 0.6 },
        { i: 'taiko', drum: ['X..x..X.X..x..x.', 'X..x..X.X.x.x.xx'], v: 0.52, rev: 0.4 },
        { i: 'strings', arp: ['0.0.1.0.2.0.1.0.', '0.0.1.0.2.0.3.2.'], at: 52, v: 0.26, rev: 0.25, pan: -0.2 },
        { i: 'tuba', bass: ['r---r-..r---5-..', 'r---r-..r-5-r-..'], at: 33, v: 0.34, rev: 0.3 },
        { i: 'sub', bass: 'r---------------', at: 31, v: 0.24 },
        { i: 'bell', arp: ['0...............', '................'], at: 62, v: 0.16, rev: 0.8 },
        { i: 'crash', drum: ['X...............', ...Array(7).fill('................')], v: 0.22, rev: 0.5 },
        { i: 'snare', drum: ['x..xx.x.x..xx.x.', 'x..xx.x.x.xxx.xx'], v: 0.17, rev: 0.3, from: 2 },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.42, from: 2 },
        { i: 'horn', chord: ['x-------........', '........x-------'], at: 57, v: 0.2, rev: 0.5, from: 2 },
        { i: 'organ', chord: 'x---------------', at: 50, v: 0.13, rev: 0.6, from: 2 },
    ] },
    win: { bpm: 88, gain: 0.76, bars: ['Gm', 'Bb', 'C', 'D'], parts: [
        { i: 'brass', v: 0.3, rev: 0.6, tune: 'D4:4 G4:4 Bb4:8 F4:4 Bb4:4 D5:8 E4:4 G4:4 C5:8 D5:12 -:4' },
        { i: 'soprano', v: 0.2, rev: 0.7, tune: '-:16 -:8 D5:8 E5:4 G5:4 C6:8 D6:12 -:4' },
        { i: 'choir', chord: ['x---------------', 'x---------------', 'x---------------', 'x-----------....'], at: 57, v: 0.27, rev: 0.6, rel: 0.6 },
        { i: 'taiko', drum: ['X.....x.X.......', 'X.....x.X...x.x.', 'X.x.X.x.X.x.X.xx', 'X...............'], v: 0.5, rev: 0.5 },
        { i: 'tuba', bass: ['r-------r-------', 'r-------r-------', 'r---r---r---r---', 'r-----------....'], at: 31, v: 0.36, rev: 0.4 },
        { i: 'bell', arp: ['0.......0.......', '0.......0.......', '0...0...0...0...', '0...............'], at: 62, v: 0.17, rev: 0.8 },
        { i: 'crash', drum: ['................', '................', '................', 'X...............'], v: 0.28, rev: 0.6 },
    ] },
};
