/**
 * The song of the desert in a sandstorm, in the format of songs.js and original to the game: a column on the march that sees nothing. The mode is Hijaz
 * on D as in the sandbox (desertSong.js), but low and slow: a horn for the road, a ney somewhere in the dust, a drum for the feet. For the Fennec it
 * stops and listens: plucked notes with holes between them, and then everybody at once. When it is over the same tune comes out into the sun.
 */
const ROAD = 'D4:6 Eb4:2 F#4:4 G4:4 F#4:2 Eb4:2 D4:12 G4:6 A4:2 Bb4:4 A4:4 G4:2 F#4:4 Eb4:2 D4:8 Eb4:6 G4:2 Bb4:4 A4:2 G4:2 A4:4 F#4:4 D4:8 C4:4 Eb4:4 G4:4 F#4:2 Eb4:2 D4:12 -:4';
const DUST = 'A5:10 Bb5:2 A5:2 G5:2 F#5:8 -:8 D6:8 C6:2 Bb5:2 A5:4 G5:8 -:8 Bb5:6 A5:2 G5:4 Eb5:4 F#5:8 A5:8 G5:4 Eb5:4 C5:4 Eb5:4 D5:12 -:4';
const EARS = 'D5:2 -:2 D5:2 Eb5:2 -:4 A4:2 -:2 D5:2 -:2 F#5:2 G5:2 -:8 Eb5:2 -:2 Eb5:2 G5:2 -:4 Bb5:2 A5:2 G5:2 F#5:2 Eb5:2 F#5:2 D5:4 -:4 '
    + 'D6:3 C6:3 Bb5:2 A5:4 F#5:4 G5:3 A5:3 Bb5:2 G5:4 D5:4 Eb5:3 G5:3 Bb5:2 C6:4 Bb5:4 A5:3 G5:3 F#5:2 Eb5:2 F#5:2 D5:4';

export const desert = {
    fly: { bpm: 88, gain: 0.95, bars: ['D5', 'D5', 'Gm', 'D5', 'Eb', 'D5', 'Cm', 'D5'], parts: [
        { i: 'horn', v: 0.24, rev: 0.35, pan: -0.1, tune: ROAD },
        { i: 'ney', v: 0.2, rev: 0.55, dly: 0.25, pan: 0.25, on: '01', tune: DUST },
        { i: 'upright', bass: ['r.......r...5...', 'r.......r.r.5...'], at: 33, v: 0.36 },
        { i: 'dum', drum: ['X.....x.X.......', 'X.....x.X...x...'], v: 0.42 },
        { i: 'tek', drum: ['....x.......x.oo', '....x..o....x...'], v: 0.17, pan: 0.2, rev: 0.2 },
        { i: 'oud', bass: ['r..r..5.r..r..o.', 'r..r..5.r.5.o.5.'], at: 45, v: 0.2, pan: -0.3, from: 1 },
        { i: 'riq', drum: 'x...x...x...x.o.', v: 0.09, pan: -0.35, from: 1 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X.x.x...'], v: 0.36, rev: 0.3, from: 2 },
        { i: 'strings', arp: '0.0.0.1.0.0.0.1.', at: 50, v: 0.17, rev: 0.25, from: 2 },
        { i: 'brass', bass: 'r-------------..', at: 38, v: 0.18, rev: 0.35, from: 2 },
    ] },
    boss: { bpm: 122, bars: ['D5', 'D5', 'Eb', 'D5', 'D5', 'Gm', 'Eb', 'D5'], parts: [
        { i: 'pizz', v: 0.26, rev: 0.35, pan: 0.15, tune: EARS },
        { i: 'violin', v: 0.2, rev: 0.35, pan: -0.15, on: '01', tune: EARS },
        { i: 'oud', bass: ['r.r...r.r...5.r.', 'r.r...r.r.5.o.5.'], at: 45, v: 0.25, pan: -0.3 },
        { i: 'dum', drum: ['X.....X.X.......', 'X.....X.X.....x.'], v: 0.48 },
        { i: 'tek', drum: ['....x..o....x.oo', '..o.x..o..o.x.xx'], v: 0.2, pan: 0.25, rev: 0.15 },
        { i: 'brass', bass: ['r-----....r-r-..', 'r-------------..'], at: 38, v: 0.24, rev: 0.3 },
        { i: 'riq', drum: 'x.o.x.o.x.o.x.oo', v: 0.1, pan: -0.35, from: 1 },
        { i: 'taiko', drum: ['X.....X.X.......', 'X.....X.X...x.x.'], v: 0.42, rev: 0.3, from: 1 },
        { i: 'strings', arp: '0.0.1.0.0.0.1.0.', at: 57, v: 0.19, from: 2 },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.4, from: 2 },
    ] },
    win: { bpm: 100, bars: ['Gm', 'Cm', 'D', 'D'], parts: [
        { i: 'horn', v: 0.24, rev: 0.35, tune: 'G4:4 Bb4:4 D5:6 C5:2 Eb5:4 D5:2 C5:2 Bb4:4 G4:4 A4:4 F#4:4 G4:2 A4:2 F#4:4 D4:14 -:2' },
        { i: 'ney', v: 0.2, rev: 0.45, tune: 'G5:4 Bb5:4 D6:6 C6:2 Eb6:4 D6:2 C6:2 Bb5:4 G5:4 A5:4 F#5:4 G5:2 A5:2 F#5:4 D6:14 -:2' },
        { i: 'upright', bass: ['r-------5-------', 'r-------5-------', 'r---------------', 'r---------------'], at: 33, v: 0.4 },
        { i: 'dum', drum: ['X.......X.......', 'X.......X...x.x.', 'X.......X.......', 'X...............'], v: 0.42 },
        { i: 'riq', drum: ['x.o.x.o.x.o.x.o.', 'x.o.x.o.xxxxxxxx', 'X.......X.......', 'X...............'], v: 0.11, pan: -0.3 },
    ] },
};
