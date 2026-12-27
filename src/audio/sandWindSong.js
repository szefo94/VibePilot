/**
 * The other song of the desert in a sandstorm (sandstormSong.js has the first; songs.js TAKES: one of them for each flight), in the format of songs.js: a war film's orchestra, played by toys. Asked for in the mood of the desert tanks of an
 * early Call of Duty; the melodies are the game's own. One theme goes through all of it, a rising fifth that sinks back again:
 *   fly    nobody sees anything: slow low strings, the theme far away on a horn, and with every four bars there is more of it, until the brass has it; the second
 *          round belongs to a voice in the wind
 *   fight  the column attacks: a side drum, strings that do not stop, brass; it gains with every four bars, the choir comes last
 *   boss   the Fennec, in Hijaz on D (D E♭ F♯ G A B♭ C): plucked notes with holes between them, for he listens; angry, the brass has the theme
 *   win    the storm is over, and the theme comes home in the major
 */
const THEME = 'D4:6 A4:6 G4:2 F4:2 A4:12 -:4 F4:4 Bb4:6 A4:2 G4:4 G4:4 D5:8 -:4 D5:6 C5:2 A4:4 F4:4 G4:6 Bb4:6 G4:2 F4:2 F4:6 E4:2 D4:8 E4:8 C#4:8 '
    + 'D4:6 A4:6 G4:2 F4:2 Bb4:6 D5:6 C5:4 C5:6 F5:6 E5:4 E5:8 G4:8 D5:6 Bb4:2 G4:8 F4:6 D4:6 F4:4 E4:8 A4:8 D4:14 -:2';
/** The second half of the theme, for whoever joins in only there. */
const RISE = `-:128 ${THEME.split(' ').slice(-22).join(' ')}`;
const VOICE = 'A4:16 A4:2 Bb4:2 A4:2 G4:2 A4:8 D5:12 C5:2 Bb4:2 Bb4:8 -:8 F5:8 E5:2 D5:6 G5:8 F5:2 Eb5:6 D5:12 -:4 C#5:2 D5:2 E5:4 C#5:8 '
    + 'D5:16 F5:8 D5:8 A4:8 C5:8 C5:4 E5:12 D5:8 Bb4:8 D5:8 F5:4 D5:4 E5:4 C#5:4 A4:8 D5:12 -:4';
const CHARGE = 'D4:6 A4:6 G4:2 F4:2 E4:2 F4:2 D4:8 -:4 D4:6 Bb4:6 A4:2 G4:2 A4:12 -:4 D4:6 A4:6 G4:2 F4:2 A4:4 D5:8 -:4 Bb4:6 A4:2 G4:8 E4:4 C#4:4 E4:4 A4:4 '
    + 'F4:4 Bb4:4 D5:8 E5:6 D5:2 C5:8 F5:6 E5:2 D5:4 A4:4 D5:12 -:4 Bb4:4 D5:4 G4:8 G4:4 Bb4:4 Eb5:8 E5:4 C#5:4 A4:8 A4:4 B4:2 C#5:2 E5:8';
const HIGH = '-:64 -:64 D5:16 G5:8 E5:8 A5:12 F5:4 F5:12 -:4 G5:8 Bb5:8 G5:8 Eb5:8 E5:8 A5:8 C#5:8 E5:8';
const EARS = 'D5:2 -:2 D5:2 Eb5:2 -:4 A4:2 -:2 D5:2 -:2 F#5:2 G5:2 -:8 Eb5:2 -:2 Eb5:2 G5:2 -:4 Bb5:2 A5:2 G5:2 F#5:2 Eb5:2 F#5:2 D5:4 -:4 '
    + 'D6:3 C6:3 Bb5:2 A5:4 F#5:4 G5:3 A5:3 Bb5:2 G5:4 D5:4 Eb5:3 G5:3 Bb5:2 C6:4 Bb5:4 A5:3 G5:3 F#5:2 Eb5:2 F#5:2 D5:4';
const HUNT = 'D4:6 A4:6 G4:2 F#4:2 A4:12 -:4 G4:6 Bb4:6 G4:4 F#4:4 D4:8 -:4 D5:6 C5:2 A4:8 Bb4:6 A4:2 G4:8 G4:6 Eb4:2 Bb4:8 A4:14 -:2';
const HOME = 'F4:4 Bb4:4 D5:8 E5:6 D5:2 C5:4 G4:4 A4:6 D5:6 E5:4 D5:14 -:2';
/** What comes in with the fourth, eighth and twelfth bar: `n` silent bars, then the pattern(s) in turn, sixteen bars in all. */
const after = (n, ...patterns) => Array.from({ length: 16 }, (_, i) => (i < n ? '................' : patterns[i % patterns.length]));

export const desertWind = {
    fly: { bpm: 76, gain: 1, bars: ['Dm', 'Dm', 'Bb', 'Gm', 'Dm', 'Eb', 'Dm', 'A', 'Dm', 'Bb', 'F', 'C', 'Gm', 'Bb', 'A', 'D5'], parts: [
        { i: 'bows', v: 0.2, rev: 0.4, rel: 0.9, chord: after(4, 'x---------------'), at: 53 },
        { i: 'bows', v: 0.3, rev: 0.25, rel: 0.7, bass: 'r---------------', at: 38 },
        { i: 'horn', v: 0.25, rev: 0.55, pan: -0.15, on: '10', tune: THEME },
        { i: 'brass', v: 0.17, rev: 0.5, pan: 0.15, on: '10', tune: RISE },
        { i: 'choir', v: 0.13, rev: 0.6, rel: 0.9, chord: after(8, 'x---------------'), at: 57 },
        { i: 'soprano', v: 0.2, rev: 0.7, dly: 0.2, pan: 0.2, on: '01', tune: VOICE },
        { i: 'strings', arp: ['0.......0.0.0...', '0.......0...0.0.'], at: 50, v: 0.13, rev: 0.3, pan: 0.2 },
        { i: 'taiko', drum: after(4, 'X...............', 'X.........o.x...'), v: 0.32, rev: 0.5 },
        { i: 'dum', drum: ['X.....x.X.......', 'X.....x.X...x...'], v: 0.24, on: '01', rev: 0.2 },
        { i: 'fieldDrum', drum: ['................', '........o.o.oooo'], v: 0.1, pan: 0.3, rev: 0.4 },
        { i: 'riq', drum: '....x.......x.o.', v: 0.07, pan: -0.35, on: '01' },
    ] },
    fight: { bpm: 112, gain: 0.9, bars: ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'Dm', 'Gm', 'A', 'Bb', 'C', 'Dm', 'Dm', 'Gm', 'Eb', 'A', 'A'], parts: [
        { i: 'strings', arp: ['0.000.000.000.10', '0.000.000.001.20'], at: 50, v: 0.24, rev: 0.2, pan: -0.15 },
        { i: 'strings', arp: after(4, '3.333.333.234.33'), at: 50, v: 0.15, rev: 0.25, pan: 0.25 },
        { i: 'bows', v: 0.26, rev: 0.2, rel: 0.3, bass: ['r---------------', 'r-------r---5---'], at: 38 },
        { i: 'brass', v: 0.25, rev: 0.4, pan: 0.1, tune: CHARGE },
        { i: 'tuba', bass: after(4, 'r.....r.r.......', 'r.....r.r...5...'), at: 33, v: 0.28 },
        { i: 'fieldDrum', drum: ['X..xX.x.X..xX.xx', 'X..xX.x.X.xxoooo', 'X..xX.x.X..xX.xx', 'X..xX.x.oooxxxXX'], v: 0.2, pan: 0.2, rev: 0.25 },
        { i: 'taiko', drum: ['X.......X.....x.', 'X.......X...x.x.'], v: 0.4, rev: 0.35 },
        { i: 'tom', drum: after(8, '..x...x...x.x...', '..x...x.x.x.xxxx'), v: 0.24, pan: -0.25, rev: 0.3 },
        { i: 'choir', chord: after(8, 'x---------------'), at: 60, v: 0.13, rev: 0.5, rel: 0.4 },
        { i: 'violin', v: 0.13, rev: 0.45, pan: -0.3, tune: HIGH },
        { i: 'crash', drum: after(8, 'x...............', '................', '................', '................'), v: 0.14, rev: 0.3 },
    ] },
    boss: { bpm: 118, gain: 0.92, bars: ['D5', 'D5', 'Eb', 'D5', 'D5', 'Gm', 'Eb', 'D5'], parts: [
        { i: 'pizz', v: 0.24, rev: 0.4, pan: 0.15, tune: EARS },
        { i: 'oud', v: 0.2, rev: 0.25, pan: -0.25, on: '01', tune: EARS },
        { i: 'bows', v: 0.3, rev: 0.25, rel: 0.4, bass: ['r---------------', 'r-------------..'], at: 38 },
        { i: 'strings', arp: ['0..0..0.0..0..0.', '0..0..0.0.0.1.1.'], at: 50, v: 0.2, rev: 0.2 },
        { i: 'dum', drum: ['X.....X.X.......', 'X.....X.X.....x.'], v: 0.36 },
        { i: 'fieldDrum', drum: ['....x.......x...', '....x.....ooxxXX'], v: 0.15, pan: 0.25, rev: 0.3, to: 1 },
        { i: 'fieldDrum', drum: ['X..xX.x.X..xX.xx', 'X..xX.x.oooxxxXX'], v: 0.2, pan: 0.2, rev: 0.25, from: 2 },
        { i: 'taiko', drum: ['X.....X.X.......', 'X.....X.X...x.x.'], v: 0.4, rev: 0.3 },
        { i: 'brass', v: 0.25, rev: 0.4, from: 2, tune: HUNT },
        { i: 'brass', bass: ['r---............', 'r---......r-r-..'], at: 38, v: 0.22, rev: 0.35, to: 1 },
        { i: 'tuba', bass: 'r.....r.r...5...', at: 33, v: 0.28, from: 2 },
        { i: 'choir', chord: 'x---------------', at: 57, v: 0.13, rev: 0.5, rel: 0.4, from: 2 },
    ] },
    win: { bpm: 84, bars: ['Bb', 'C', 'D', 'D'], parts: [
        { i: 'brass', v: 0.22, rev: 0.45, tune: HOME },
        { i: 'horn', v: 0.18, rev: 0.45, pan: -0.2, tune: HOME },
        { i: 'bows', v: 0.24, rev: 0.35, rel: 1.2, chord: 'x---------------', at: 55 },
        { i: 'bows', v: 0.3, rev: 0.25, rel: 1.2, bass: 'r---------------', at: 38 },
        { i: 'choir', v: 0.16, rev: 0.55, rel: 1.2, chord: 'x---------------', at: 62 },
        { i: 'fieldDrum', drum: ['x.......x...oooo', 'x.......ooooxxxX', 'X...............', '................'], v: 0.16, pan: 0.2, rev: 0.35 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x.x.', 'X...............', 'X...............'], v: 0.42, rev: 0.45 },
        { i: 'crash', drum: ['................', '................', 'X...............', '................'], v: 0.22, rev: 0.4 },
    ] },
};
