/**
 * The song of the sandbox, in the format of songs.js: a caravan of toys. Original to the game.
 *
 * The mode is Hijaz on D (D E♭ F♯ G A B♭ C), the drum plays maqsum (dum tek · tek dum · tek ·), its boss saidi (dum tek · dum dum · tek ·).
 */
export const sandbox = {
    fly: { bpm: 104, gain: 0.9, bars: ['D5', 'D5', 'Eb', 'D5', 'D5', 'Gm', 'Cm', 'D5', 'Gm', 'Gm', 'Cm', 'Gm', 'Eb', 'Cm', 'Eb', 'D5'], parts: [
        { i: 'oud', v: 0.36, rev: 0.25, on: '10', tune: 'A4:4 D5:6 Eb5:2 F#5:4 G5:2 F#5:2 Eb5:2 F#5:2 D5:8 G5:4 Bb5:4 A5:2 G5:2 F#5:2 G5:2 A5:12 -:4 A5:4 D6:4 C6:2 Bb5:2 A5:4 Bb5:4 A5:2 G5:2 D5:8 Eb5:4 G5:4 F#5:2 Eb5:2 C5:4 D5:12 -:4 '
            + 'D6:6 C6:2 Bb5:4 G5:4 A5:2 Bb5:2 A5:2 G5:2 D5:8 C6:6 Bb5:2 G5:4 Eb5:4 G5:2 A5:2 Bb5:4 D6:8 Eb6:4 D6:2 C6:2 Bb5:4 G5:4 C6:2 Bb5:2 A5:2 G5:2 Eb5:8 G5:4 F#5:2 G5:2 Bb5:2 A5:2 G5:2 F#5:2 Eb5:2 F#5:2 D5:8 -:4' },
        { i: 'ney', v: 0.22, rev: 0.45, dly: 0.2, pan: 0.15, on: '01', tune: 'A4:4 D5:6 Eb5:2 F#5:4 G5:2 F#5:2 Eb5:2 F#5:2 D5:8 G5:4 Bb5:4 A5:2 G5:2 F#5:2 G5:2 A5:12 -:4 A5:4 D6:4 C6:2 Bb5:2 A5:4 Bb5:4 A5:2 G5:2 D5:8 Eb5:4 G5:4 F#5:2 Eb5:2 C5:4 D5:12 -:4 '
            + 'D6:6 C6:2 Bb5:4 G5:4 A5:2 Bb5:2 A5:2 G5:2 D5:8 C6:6 Bb5:2 G5:4 Eb5:4 G5:2 A5:2 Bb5:4 D6:8 Eb6:4 D6:2 C6:2 Bb5:4 G5:4 C6:2 Bb5:2 A5:2 G5:2 Eb5:8 G5:4 F#5:2 G5:2 Bb5:2 A5:2 G5:2 F#5:2 Eb5:2 F#5:2 D5:8 -:4' },
        { i: 'oud', bass: ['r..rr.5.r..r5.o.', 'r..rr.5.r.5.o.5.'], at: 45, v: 0.24, pan: -0.3 },
        { i: 'upright', bass: 'r-----..r---5-..', at: 33, v: 0.4 },
        { i: 'dum', drum: 'X.......X.......', v: 0.42 },
        { i: 'tek', drum: ['..x...x.....x...', '..x...x...o.x.oo'], v: 0.2, pan: 0.2, rev: 0.15 },
        { i: 'tek', drum: '...o....o..o.o.o', v: 0.13, pan: 0.3, from: 1 },
        { i: 'riq', drum: 'x.o.x.o.x.o.x.oo', v: 0.09, pan: -0.35, from: 1 },
        { i: 'strings', arp: '0.0.1.1.0.0.1.1.', at: 62, v: 0.14, rev: 0.3, from: 2 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x.x.'], v: 0.36, rev: 0.2, from: 2 },
        { i: 'clap', drum: '....x.......x...', v: 0.16, rev: 0.25, from: 2 },
    ] },
    boss: { bpm: 134, bars: ['D5', 'D5', 'Eb', 'Eb', 'D5', 'D5', 'Cm', 'D5', 'Gm', 'Gm', 'D5', 'D5', 'Eb', 'Cm', 'Eb', 'D5'], parts: [
        { i: 'violin', v: 0.24, rev: 0.35, pan: 0.1, tune: 'D5:3 D5:3 F#5:2 G5:2 F#5:2 D5:4 A5:3 A5:3 G5:2 F#5:4 D5:4 Bb5:3 Bb5:3 A5:2 G5:4 Eb5:4 G5:3 F#5:3 Eb5:2 G5:4 Bb5:4 D6:3 D6:3 C6:2 Bb5:2 A5:2 F#5:4 G5:3 F#5:3 Eb5:2 D5:8 Eb5:3 G5:3 C6:2 Bb5:2 G5:2 Eb5:4 F#5:4 A5:4 D6:8 '
            + 'D6:6 Bb5:2 G5:4 D5:4 Bb5:2 A5:2 G5:4 Bb5:4 D6:4 A5:6 F#5:2 D5:8 F#5:2 G5:2 A5:4 C6:2 Bb5:2 A5:4 G5:4 Bb5:4 Eb6:4 D6:2 C6:2 C6:4 G5:4 Eb5:4 G5:4 Bb5:2 A5:2 G5:2 F#5:2 G5:4 Eb5:4 D5:4 A5:4 D6:4 -:4' },
        { i: 'oud', v: 0.26, rev: 0.2, pan: -0.15, on: '01', tune: 'D4:3 D4:3 F#4:2 G4:2 F#4:2 D4:4 A4:3 A4:3 G4:2 F#4:4 D4:4 Bb4:3 Bb4:3 A4:2 G4:4 Eb4:4 G4:3 F#4:3 Eb4:2 G4:4 Bb4:4 D5:3 D5:3 C5:2 Bb4:2 A4:2 F#4:4 G4:3 F#4:3 Eb4:2 D4:8 Eb4:3 G4:3 C5:2 Bb4:2 G4:2 Eb4:4 F#4:4 A4:4 D5:8 '
            + 'D5:6 Bb4:2 G4:4 D4:4 Bb4:2 A4:2 G4:4 Bb4:4 D5:4 A4:6 F#4:2 D4:8 F#4:2 G4:2 A4:4 C5:2 Bb4:2 A4:4 G4:4 Bb4:4 Eb5:4 D5:2 C5:2 C5:4 G4:4 Eb4:4 G4:4 Bb4:2 A4:2 G4:2 F#4:2 G4:4 Eb4:4 D4:4 A4:4 D5:4 -:4' },
        { i: 'oud', bass: ['r.rrr.r.r.rr5.r.', 'r.rrr.r.r.5.o.5.'], at: 45, v: 0.27, pan: -0.3 },
        { i: 'bass', bass: 'r.....r.r...5...', at: 33, v: 0.32 },
        { i: 'dum', drum: ['X.....X.X.......', 'X.....X.X.....x.'], v: 0.5 },
        { i: 'tek', drum: ['..xo.o.o.o.ox.oo', '..xo.o.o.oxox.xx'], v: 0.22, pan: 0.25, rev: 0.15 },
        { i: 'riq', drum: 'xoxoxoxoxoxoxoxo', v: 0.1, pan: -0.35 },
        { i: 'taiko', drum: ['X.....X.X.......', 'X.....X.X...x.x.'], v: 0.42, rev: 0.3 },
        { i: 'brass', bass: ['r-------....r-r-', 'r-------------..'], at: 38, v: 0.26, rev: 0.3 },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.46, from: 2 },
        { i: 'clap', drum: '....x.......x...', v: 0.22, from: 2, rev: 0.2 },
        { i: 'strings', arp: '0.0.1.0.0.0.1.0.', at: 57, v: 0.2, from: 2 },
    ] },
    win: { bpm: 108, bars: ['Eb', 'Cm', 'D', 'D'], parts: [
        { i: 'oud', v: 0.36, rev: 0.3, tune: 'G5:2 Bb5:2 Eb6:4 D6:4 Bb5:4 C6:2 Bb5:2 G5:4 A5:2 G5:2 Eb5:4 D5:2 F#5:2 A5:4 D6:4 F#5:4 D6:12 -:4' },
        { i: 'ney', v: 0.2, rev: 0.45, tune: 'G5:2 Bb5:2 Eb6:4 D6:4 Bb5:4 C6:2 Bb5:2 G5:4 A5:2 G5:2 Eb5:4 D5:2 F#5:2 A5:4 D6:4 F#5:4 D6:12 -:4' },
        { i: 'upright', bass: ['r-------5-------', 'r-------5-------', 'r---------------', '................'], at: 33, v: 0.42 },
        { i: 'dum', drum: ['X.......X.......', 'X.......X...x.x.', 'X.......X.......', 'X...............'], v: 0.44 },
        { i: 'tek', drum: ['..x...x.....x...', '..x...x..xxxxxxx', '..x...x.....x...', '................'], v: 0.22, pan: 0.2 },
        { i: 'riq', drum: ['x.o.x.o.x.o.x.o.', 'x.o.x.o.xxxxxxxx', 'X.......X.......', 'X...............'], v: 0.12, pan: -0.3 },
    ] },
};
