/**
 * The song of the church tower, in the format of songs.js: a small organ, a choir somewhere below, and a clock that keeps the time.
 * Original to the game. The cuckoo's falling third is in all three sections: from the music box in flight, from everybody in her fight.
 */
const VESPERS = 'A5:4 F5:4 D5:4 E5:2 F5:2 G5:4 E5:4 C5:8 D5:4 F5:4 Bb5:6 A5:2 A5:4 F5:4 C5:8 Bb5:4 G5:4 D5:4 G5:2 A5:2 F5:6 E5:2 D5:8 D5:4 F5:4 D5:4 Bb4:4 C#5:4 E5:4 A5:8 '
    + 'D6:4 A5:4 F5:4 A5:4 C6:4 G5:4 E5:8 Bb5:4 F5:4 D5:4 F5:4 A5:6 G5:2 F5:4 C5:4 G5:4 Bb5:4 D6:4 Bb5:4 A5:4 E5:4 C#5:4 E5:4 F5:4 D5:4 A4:4 D5:4 D5:12 -:4';
const ON_THE_HOUR = 'A5:2 F5:4 A5:2 F5:4 D5:4 A5:2 F5:4 D5:2 E5:2 F5:2 A5:4 Bb5:2 F5:4 D5:2 F5:4 Bb5:4 A5:2 E5:4 C#5:2 E5:4 A4:4 D6:2 A5:4 F5:2 A5:4 D5:4 C6:2 A5:4 F5:2 A5:4 C6:4 Bb5:2 G5:4 D5:2 G5:4 Bb5:4 A5:4 C#6:4 E6:4 A5:4 '
    + 'D6:4 Bb5:4 F5:4 Bb5:4 E6:4 C6:4 G5:4 C6:4 F6:4 D6:4 A5:4 D6:4 D6:2 C6:2 Bb5:2 A5:2 G5:2 F5:2 E5:2 D5:2 G5:4 Bb5:4 D6:8 F5:4 A5:4 D6:8 E5:4 A5:4 C#6:8 A5:2 G5:2 F5:2 E5:2 C#5:8';

export const belfry = {
    fly: { bpm: 96, steps: 16, bars: ['Dm', 'C', 'Bb', 'F', 'Gm', 'Dm', 'Bb', 'A', 'Dm', 'C', 'Bb', 'F', 'Gm', 'A', 'Dm', 'Dm'], parts: [
        { i: 'organ', tune: VESPERS, v: 0.2, rev: 0.6, on: '10' },
        { i: 'soprano', tune: VESPERS, v: 0.15, rev: 0.7, on: '01' },
        { i: 'choir', chord: 'x---------------', at: 57, v: 0.13, rev: 0.7, rel: 0.6 },
        { i: 'harp', arp: ['0.1.2.3.4.3.2.1.', '0.2.1.3.2.4.3.2.'], at: 57, v: 0.2, pan: -0.3, rev: 0.45 },
        { i: 'wood', drum: 'x...o...x...o...', v: 0.12, pan: 0.45, rev: 0.4 },
        { i: 'musicBox', arp: ['................', '........2.1.....', '................', '....2.1.........'], at: 76, v: 0.17, pan: 0.35, rev: 0.6, dly: 0.25 },
        { i: 'bell', arp: ['0...............', '................', '................', '................'], at: 62, v: 0.1, rev: 0.8 },
        { i: 'organ', bass: ['r---------------', 'r-------5-------'], at: 38, v: 0.17, rev: 0.5, from: 1 },
        { i: 'strings', chord: 'x---------------', at: 60, v: 0.14, rev: 0.5, from: 1, rel: 0.4 },
        { i: 'taiko', drum: ['X.......x.......', 'X.......x...o.x.'], v: 0.3, from: 2, rev: 0.45 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.17, from: 2, rev: 0.3 },
    ] },
    boss: { bpm: 140, steps: 16, bars: ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'F', 'Gm', 'A', 'Bb', 'C', 'Dm', 'Dm', 'Gm', 'Dm', 'A', 'A'], parts: [
        { i: 'harpsichord', tune: ON_THE_HOUR, v: 0.28, rev: 0.35, on: '10' },
        { i: 'organ', tune: ON_THE_HOUR, v: 0.22, rev: 0.5, on: '01' },
        { i: 'musicBox', tune: ON_THE_HOUR, v: 0.13, rev: 0.5, dly: 0.2, pan: 0.3 },
        { i: 'organ', chord: ['x-------x---x---', 'x-------x-------'], at: 57, v: 0.14, rev: 0.5, pan: -0.15 },
        { i: 'wood', drum: 'X.o.x.o.X.o.x.o.', v: 0.2, pan: 0.4, rev: 0.25 },
        { i: 'tuba', bass: ['r---..5-..r-5...', 'r---..5-..r-3.5.'], at: 33, v: 0.34 },
        { i: 'pizz', arp: ['..2...1...2...1.', '..3...2...3...1.'], at: 62, v: 0.18, pan: 0.3, rev: 0.3 },
        { i: 'taiko', drum: ['X.....x.X.......', 'X.....x.X...x.x.'], v: 0.44, rev: 0.4 },
        { i: 'bell', arp: ['0...............', '................'], at: 62, v: 0.13, rev: 0.7 },
        { i: 'choir', chord: 'x---------------', at: 60, v: 0.17, rev: 0.6, from: 2, rel: 0.3 },
        { i: 'strings', arp: ['0.1.2.1.0.1.2.1.', '0.1.2.3.2.1.2.1.'], at: 57, v: 0.23, from: 2, rev: 0.3 },
        { i: 'kick', drum: 'X...x...X...x...', v: 0.42, from: 2 },
        { i: 'snare', drum: ['....x.......x...', '....x.......x.xx'], v: 0.22, from: 2, rev: 0.3 },
    ] },
    win: { bpm: 112, steps: 16, bars: ['Bb', 'C', 'D', 'D'], parts: [
        { i: 'organ', v: 0.24, rev: 0.6, tune: 'Bb5:4 D6:4 F6:8 C6:4 E6:4 G5:8 A5:4 F#5:4 A5:4 F#5:4 D6:12 -:4' },
        { i: 'musicBox', v: 0.24, rev: 0.6, tune: '-:16 -:16 A5:4 F#5:4 A5:4 F#5:4 D6:12 -:4' },
        { i: 'choir', chord: ['x---------------', 'x---------------', 'x---------------', 'x-----------....'], at: 60, v: 0.2, rev: 0.7 },
        { i: 'bell', arp: ['0.......2.......', '0.......2.......', '0...2...1...2...', '0...............'], at: 62, v: 0.17, rev: 0.7 },
        { i: 'organ', bass: ['r---------------', 'r---------------', 'r---------------', 'r-----------....'], at: 38, v: 0.22, rev: 0.5 },
        { i: 'taiko', drum: ['X...............', 'X.......x.x.x.x.', 'X...............', 'X...............'], v: 0.35, rev: 0.5 },
    ] },
};
