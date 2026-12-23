/**
 * The songs of the Toybox places with a space theme, in the format of songs.js. Every tune is original to the game.
 *
 * All three are ambient: wide pads that melt into each other, few and long notes, a lot of echo, no drums until there is a fight.
 */

/** The blanket fort: how far away the stars are, from under a blanket. An electric piano and somebody whistling. Its boss runs on synthesizers. */
export const fort = {
    fly: { bpm: 72, gain: 0.85, bars: ['Bm', 'Bm', 'Gmaj7', 'Gmaj7', 'D', 'D', 'A', 'A', 'Em7', 'Em7', 'Bm', 'Bm', 'Gmaj7', 'A', 'D', 'D'], parts: [
        { i: 'keys', v: 0.27, rev: 0.6, dly: 0.5, tune: 'F#5:8 D5:8 B4:12 -:4 D5:8 F#5:8 B5:12 -:4 A5:8 F#5:8 D5:12 -:4 E5:8 C#5:8 A4:12 -:4 G5:8 B5:8 E5:12 -:4 F#5:8 B5:8 D6:12 -:4 B5:8 F#5:8 A5:8 E5:8 F#5:8 A5:8 D5:12 -:4' },
        { i: 'nebula', chord: 'x---------------', at: 55, v: 0.32, rev: 0.5, rel: 1.4 },
        { i: 'sub', bass: 'r---------------', at: 31, v: 0.3, rel: 0.6 },
        { i: 'whistle', arp: ['................', '........3.......', '................', '....4...........'], at: 72, v: 0.06, pan: 0.5, rev: 0.8, dly: 0.6, on: '01' },
        { i: 'musicBox', arp: ['....4.......5...', '..3.......4.....'], at: 74, v: 0.08, pan: -0.45, rev: 0.6, dly: 0.5, from: 1 },
        { i: 'kickSoft', drum: 'X.......X.......', v: 0.34, from: 2 },
        { i: 'bass', bass: 'r.r.r.r.r.r.r.o.', at: 33, v: 0.2, from: 2 },
        { i: 'pizz', arp: '0.1.2.1.3.1.2.1.', at: 62, v: 0.15, pan: 0.3, dly: 0.35, from: 2 },
        { i: 'hat', drum: 'x.o.x.o.x.o.x.o.', v: 0.05, pan: 0.2, from: 2 },
    ] },
    boss: { bpm: 118, bars: ['Bm', 'Bm', 'G', 'G', 'Em', 'Em', 'F#', 'F#', 'Bm', 'A', 'G', 'D', 'Em', 'G', 'F#', 'F#'], parts: [
        { i: 'lead', v: 0.25, rev: 0.45, dly: 0.35, tune: 'B4:8 F#5:8 D5:6 C#5:2 B4:8 G5:8 D5:8 B5:6 A5:2 G5:8 E5:8 B5:8 G5:6 F#5:2 E5:8 F#5:8 C#5:8 A#5:12 -:4 D6:8 B5:8 C#6:6 B5:2 A5:8 B5:8 G5:8 A5:6 G5:2 F#5:8 G5:8 E5:8 D6:8 B5:8 C#6:8 A#5:8 F#5:12 -:4' },
        { i: 'bass', bass: ['r.rrr.rrr.rrr.or', 'r.rrr.rrr.rr5.o.'], at: 33, v: 0.34 },
        { i: 'nebula', chord: 'x---------------', at: 55, v: 0.24, rev: 0.4, rel: 0.7 },
        { i: 'keys', arp: ['0.1.2.3.4.3.2.1.', '0.2.1.3.2.4.3.5.'], at: 66, v: 0.15, pan: -0.35, dly: 0.4 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x.x.'], v: 0.46, rev: 0.45 },
        { i: 'hat', drum: 'x.o.x.o.x.o.x.o.', v: 0.09, pan: 0.25 },
        { i: 'choir', chord: 'x---------------', at: 62, v: 0.17, rev: 0.6, from: 1, rel: 0.4 },
        { i: 'kick', drum: ['X...X...X...X...', 'X...X...X.x.X.x.'], v: 0.5, from: 2 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.32, rev: 0.35, from: 2 },
        { i: 'brass', bass: 'r-------------..', at: 40, v: 0.22, rev: 0.4, from: 2 },
    ] },
    win: { bpm: 96, bars: ['G', 'A', 'D', 'D'], parts: [
        { i: 'keys', v: 0.34, rev: 0.5, dly: 0.3, tune: 'B4:4 D5:4 G5:8 C#5:4 E5:4 A5:8 F#5:4 A5:4 D6:20 -:4' },
        { i: 'nebula', chord: ['x---------------', 'x---------------', 'x---------------', 'x-----------....'], at: 57, v: 0.3, rev: 0.5, rel: 1 },
        { i: 'whistle', v: 0.13, rev: 0.6, dly: 0.3, tune: '-:16 -:16 -:8 F#5:4 A5:4 D6:12 -:4' },
        { i: 'sub', bass: ['r---------------', 'r---------------', 'r---------------', '................'], at: 31, v: 0.34 },
        { i: 'kickSoft', drum: ['X.......X.......', 'X.......X.......', 'X...............', '................'], v: 0.34 },
    ] },
};

/** The garden at night: the five notes of the bottles (E A G C C), played on wet glass to somebody very far away. Its boss answers on a theremin. */
export const garden = {
    fly: { bpm: 66, gain: 0.8, bars: ['Am', 'Am', 'Fmaj7', 'Fmaj7', 'C', 'C', 'G', 'G', 'Am', 'Em', 'Fmaj7', 'C', 'Dm', 'Fmaj7', 'Gsus4', 'G'], parts: [
        { i: 'glass', v: 0.24, rev: 0.6, dly: 0.45, tune: 'E5:4 A5:4 G5:8 C5:4 C6:12 A5:8 E5:8 C5:12 -:4 E5:4 G5:4 C6:8 G5:12 -:4 D5:8 B4:8 G5:12 -:4 A5:4 C6:4 E6:8 B5:8 G5:8 A5:4 G5:4 E5:8 C5:12 -:4 D5:8 F5:8 A5:12 G5:4 G5:4 D5:4 C5:8 B4:12 -:4' },
        { i: 'nebula', chord: 'x---------------', at: 57, v: 0.3, rev: 0.5, rel: 1.5 },
        { i: 'sub', bass: 'r---------------', at: 33, v: 0.28, rel: 0.6 },
        { i: 'musicBox', arp: ['..4...3.....5...', '....5.....3.....'], at: 74, v: 0.09, pan: -0.4, rev: 0.6, dly: 0.5 },
        { i: 'theremin', arp: ['................', '................', '................', '....3-------....'], at: 69, v: 0.06, pan: 0.45, rev: 0.8, dly: 0.4, on: '01' },
        { i: 'vibes', arp: '0...2...1...3...', at: 62, v: 0.11, pan: 0.3, rev: 0.5, from: 1 },
        { i: 'kickSoft', drum: 'X.....x.X.......', v: 0.32, from: 2 },
        { i: 'pizz', arp: '0.1.2.1.0.1.2.3.', at: 62, v: 0.15, pan: -0.25, dly: 0.35, from: 2 },
        { i: 'bass', bass: 'r.r.r.r.5.r.o.r.', at: 33, v: 0.18, from: 2 },
        { i: 'brush', drum: '....x.......x.o.', v: 0.09, from: 2 },
    ] },
    boss: { bpm: 122, bars: ['Am', 'Am', 'F', 'F', 'Dm', 'Dm', 'E', 'E', 'Am', 'G', 'F', 'C', 'Dm', 'Bb', 'E', 'E'], parts: [
        { i: 'theremin', v: 0.28, rev: 0.5, dly: 0.3, tune: 'E5:4 A5:4 G5:4 C5:4 C6:12 -:4 A5:8 F5:8 C6:6 A5:2 F5:8 F5:4 A5:4 D6:8 A5:8 D5:8 E5:8 G#5:8 B5:12 -:4 E6:8 C6:8 D6:6 B5:2 G5:8 C6:8 A5:8 G5:6 E5:2 C5:8 D5:4 F5:4 A5:8 D6:8 Bb5:8 B5:8 G#5:8 E5:12 -:4' },
        { i: 'bass', bass: ['r.r.o.r.r.r.o.r.', 'r.r.o.r.r.r.5.o.'], at: 33, v: 0.34 },
        { i: 'nebula', chord: 'x---------------', at: 57, v: 0.22, rev: 0.4, rel: 0.7 },
        { i: 'glass', arp: ['4-------3-------', '5-------4-------'], at: 72, v: 0.08, pan: 0.4, rev: 0.6 },
        { i: 'harpsichord', arp: ['0.3.1.4.2.4.1.3.', '0.3.1.4.2.5.4.2.'], at: 69, v: 0.14, pan: -0.35, dly: 0.3 },
        { i: 'taiko', drum: ['X.....X...X.....', 'X.....X...X.x.x.'], v: 0.46, rev: 0.4 },
        { i: 'wood', drum: 'x.oox.oox.oox.o.', v: 0.12, pan: 0.35, rev: 0.3 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 57, v: 0.18, from: 2 },
        { i: 'kick', drum: ['X...X...X...X...', 'X...X...X.x.X.x.'], v: 0.5, from: 2 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.32, rev: 0.3, from: 2 },
        { i: 'hat', drum: 'x.x.x.x.x.x.x.x.', v: 0.1, from: 2, pan: 0.25 },
    ] },
    win: { bpm: 112, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'musicBox', v: 0.34, rev: 0.45, dly: 0.25, tune: 'A4:4 C5:4 F5:8 B4:4 D5:4 G5:8 E5:4 G5:4 C6:20 -:4' },
        { i: 'strings', chord: ['x-------x-------', 'x-------x-------', 'x---------------', 'x-------........'], at: 57, v: 0.2, rev: 0.4 },
        { i: 'bass', bass: ['r...5...r...5...', 'r...5...r...5...', 'r---------------', '................'], at: 33, v: 0.34 },
        { i: 'kickSoft', drum: ['X.......X.......', 'X.......X.......', 'X...............', '................'], v: 0.34 },
    ] },
};

/** The planetarium: a dark dome, and the planets on their slow way round. Its boss, a professor of the old school, plays a toccata on a pipe organ. */
export const planetarium = {
    fly: { bpm: 66, gain: 0.8, bars: ['Dm', 'Dm', 'Bbmaj7', 'Bbmaj7', 'F', 'F', 'C', 'C', 'Gm7', 'Gm7', 'Dm', 'Dm', 'Bbmaj7', 'C', 'Am', 'Am'], parts: [
        { i: 'glass', v: 0.22, rev: 0.65, dly: 0.45, on: '10', tune: 'A5:12 F5:4 D5:16 F5:12 D5:4 C5:12 -:4 A4:8 C5:8 F5:12 -:4 E5:8 G5:8 C5:12 -:4 Bb5:12 G5:4 D5:16 F5:8 A5:8 D5:12 -:4 D6:12 A5:4 G5:16 E5:8 C5:8 A4:12 -:4' },
        { i: 'violin', v: 0.13, rev: 0.7, dly: 0.35, on: '01', tune: 'A5:12 F5:4 D5:16 F5:12 D5:4 C5:12 -:4 A4:8 C5:8 F5:12 -:4 E5:8 G5:8 C5:12 -:4 Bb5:12 G5:4 D5:16 F5:8 A5:8 D5:12 -:4 D6:12 A5:4 G5:16 E5:8 C5:8 A4:12 -:4' },
        { i: 'nebula', chord: 'x---------------', at: 55, v: 0.34, rev: 0.55, rel: 1.5 },
        { i: 'sub', bass: 'r---------------', at: 31, v: 0.32, rel: 0.6 },
        { i: 'musicBox', arp: ['0...2...4...2...', '1...3...5...3...'], at: 72, v: 0.09, pan: -0.35, rev: 0.6, dly: 0.45, from: 1 },
        { i: 'bell', arp: ['................', '................', '..........3.....', '................'], at: 74, v: 0.08, pan: 0.5, rev: 0.8, dly: 0.5 },
        { i: 'choir', chord: 'x---------------', at: 60, v: 0.1, rev: 0.7, from: 2, rel: 0.8 },
        { i: 'kickSoft', drum: 'X.......X.......', v: 0.34, from: 2 },
        { i: 'keys', arp: '0.1.2.1.3.1.2.1.', at: 62, v: 0.13, pan: 0.3, dly: 0.4, from: 2 },
        { i: 'bass', bass: 'r.r.r.r.r.r.5.r.', at: 33, v: 0.18, from: 2 },
    ] },
    boss: { bpm: 126, bars: ['Dm', 'Dm', 'Bb', 'A7', 'Dm', 'Gm', 'Bb', 'A7', 'F', 'C', 'Gm', 'Dm', 'Bb', 'Gm', 'A7', 'A7'], parts: [
        { i: 'organ', v: 0.28, rev: 0.55, tune: 'A4:2 G4:2 A4:8 D4:4 F4:4 E4:4 D4:8 D5:4 C5:2 Bb4:2 F4:8 E4:4 G4:4 C#5:8 D5:4 A4:4 F4:4 A4:4 Bb4:4 D5:4 G4:8 F4:4 Bb4:4 D5:4 F5:4 E5:12 -:4 '
            + 'C5:4 F5:4 A4:8 G4:4 C5:4 E5:8 D5:4 Bb4:4 G4:8 F4:4 A4:4 D5:8 D5:4 F5:4 Bb4:8 G4:4 Bb4:4 D5:8 C#5:4 E5:4 A4:8 A4:12 -:4' },
        { i: 'organ', bass: ['r---------------', 'r-------5-------'], at: 38, v: 0.24, rev: 0.4 },
        { i: 'harpsichord', arp: ['0.1.2.3.4.3.2.1.', '0.1.2.3.4.5.4.3.'], at: 67, v: 0.2, pan: -0.35, rev: 0.3 },
        { i: 'nebula', chord: 'x---------------', at: 57, v: 0.18, rev: 0.4, rel: 0.7 },
        { i: 'strings', arp: '0.0.1.1.2.2.3.3.', at: 57, v: 0.17, pan: 0.25 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x.x.'], v: 0.46, rev: 0.45 },
        { i: 'wood', drum: 'x.x.o.x.x.x.o.oo', v: 0.12, pan: 0.35, rev: 0.3 },
        { i: 'choir', chord: 'x---------------', at: 62, v: 0.16, rev: 0.6, from: 1, rel: 0.4 },
        { i: 'kick', drum: ['X...X...X...X...', 'X...X...X.x.X.x.'], v: 0.5, from: 2 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.32, rev: 0.3, from: 2 },
        { i: 'hat', drum: 'x.x.x.x.x.x.x.x.', v: 0.1, from: 2, pan: 0.25 },
    ] },
    win: { bpm: 104, bars: ['Bb', 'C', 'F', 'F'], parts: [
        { i: 'brass', v: 0.28, rev: 0.4, tune: 'D4:4 F4:4 Bb4:8 E4:4 G4:4 C5:8 A4:4 C5:4 F5:20 -:4' },
        { i: 'musicBox', arp: ['0.2.4.2.0.2.4.2.', '0.2.4.2.0.2.4.2.', '0.1.2.3.4.5.6...', '................'], at: 72, v: 0.2, rev: 0.45 },
        { i: 'strings', chord: ['x-------x-------', 'x-------x-------', 'x---------------', 'x-------........'], at: 57, v: 0.2, rev: 0.4 },
        { i: 'bass', bass: ['r...5...r...5...', 'r...5...r...5...', 'r---------------', '................'], at: 33, v: 0.34 },
        { i: 'kickSoft', drum: ['X.......X.......', 'X.......X.......', 'X...............', '................'], v: 0.34 },
    ] },
};
