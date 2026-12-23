/**
 * The brick restaurant (toybox/rooms/cafe.js), in the format of songs.js, original to the game: a slow swing for the coffee, and
 * a tango for the Barista, which is his step.
 */
export const cafe = {
    fly: { bpm: 104, bars: ['F', 'Dm', 'Gm', 'C', 'F', 'Dm', 'Gm', 'C', 'Bb', 'F', 'Bb', 'F', 'Gm', 'C', 'F', 'C'], parts: [
        { i: 'whistle', v: 0.13, rev: 0.4, dly: 0.2, on: '01', tune: 'A4:6 C5:2 F5:6 E5:2 D5:8 A4:8 Bb4:6 D5:2 G5:6 F5:2 E5:8 -:8 A4:6 C5:2 F5:6 A5:2 G5:4 F5:4 D5:8 Bb4:4 D5:4 F5:4 D5:4 C5:12 -:4 '
            + 'D5:6 F5:2 Bb5:8 A5:6 F5:2 C5:8 D5:4 F5:4 A5:4 G5:4 F5:12 -:4 G5:6 F5:2 D5:4 Bb4:4 C5:4 E5:4 G5:8 F5:12 -:4 E5:4 D5:4 C5:8' },
        { i: 'tuba', bass: ['r...3...5...3...', 'r...3...5.....3.'], at: 33, v: 0.26 },
        { i: 'brush', drum: ['x..ox...x..ox..o', 'x..ox...x..ox.oo'], v: 0.13, pan: 0.2 },
        { i: 'pizz', arp: ['....0.1.....2.1.', '....2.1.....0.1.'], at: 60, v: 0.18, pan: -0.3 },
        { i: 'kickSoft', drum: 'X.......X.......', v: 0.26, from: 1 },
        { i: 'toyPiano', chord: ['....x.....x.....', '....x.....x..x..'], at: 60, v: 0.09, rev: 0.3, pan: 0.3, from: 1 },
        { i: 'strings', arp: '0...1...2...1...', at: 60, v: 0.11, rev: 0.3, from: 2 },
        { i: 'snare', drum: ['....x.......x...', '....x.......x.oo'], v: 0.1, rev: 0.2, from: 2 },
    ] },
    boss: { bpm: 126, bars: ['Dm', 'Dm', 'A', 'A', 'Dm', 'Dm', 'Gm', 'A', 'Bb', 'F', 'Gm', 'Dm', 'Bb', 'Gm', 'A', 'A'], parts: [
        { i: 'chipBass', bass: ['r.....r.5...r...', 'r.....r.5...3.r.'], at: 33, v: 0.32 },
        { i: 'strings', v: 0.24, rev: 0.3, dly: 0.15, tune: 'A4:6 G#4:2 A4:4 D5:4 F5:6 E5:2 D5:8 E5:6 D5:2 C#5:4 A4:4 G5:4 F5:2 E5:2 C#5:8 A4:6 G#4:2 A4:4 D5:4 A5:6 G5:2 F5:8 G5:4 Bb5:4 A5:4 G5:4 A5:12 -:4 '
            + 'D5:4 F5:4 Bb5:8 A5:4 F5:4 C5:8 Bb4:4 D5:4 G5:8 F5:4 E5:4 D5:8 F5:2 G5:2 F5:4 D5:8 G5:4 F5:4 D5:8 C#5:4 E5:4 A5:8 G5:4 E5:4 C#5:4 A4:4' },
        { i: 'tuba', bass: 'r.....r.5...5...', at: 33, v: 0.26 },
        { i: 'snare', drum: ['x...x...x...x.xx', 'x...x...x..xxxxx'], v: 0.2, rev: 0.2, pan: 0.15 },
        { i: 'pizz', arp: '0.1.2.1.0.1.2.1.', at: 57, v: 0.18, pan: -0.25 },
        { i: 'taiko', drum: ['X.....X.X.......', 'X.....X.X...x.x.'], v: 0.42, rev: 0.3 },
        { i: 'brass', chord: ['x.....x.x...x...', 'x.....x.x...x-x-'], at: 57, v: 0.16, rev: 0.25, from: 1 },
        { i: 'kick', drum: ['X...X...X...X...', 'X...X...X...X.X.'], v: 0.48, from: 2 },
        { i: 'hat', drum: '..x...x...x...x.', v: 0.12, from: 2, pan: 0.25 },
    ] },
    win: { bpm: 112, bars: ['Bb', 'C', 'F', 'F'], parts: [
        { i: 'whistle', v: 0.18, rev: 0.4, tune: 'D5:4 F5:4 Bb5:8 E5:4 G5:4 C6:8 A5:4 C6:4 F5:20 -:4' },
        { i: 'brass', chord: ['x.......x.......', 'x.......x.......', 'x..x..x.x-------', '................'], at: 57, v: 0.2, rev: 0.4 },
        { i: 'tuba', bass: ['r...3...5...3...', 'r...3...5...3...', 'r---------------', '................'], at: 33, v: 0.36 },
        { i: 'brush', drum: ['x..ox..ox..ox..o', 'x..ox..ox..oxxxx', 'X...............', '................'], v: 0.22, rev: 0.25 },
    ] },
};
