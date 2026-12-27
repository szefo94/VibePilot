/**
 * The song of the desert in a sandstorm, in the format of songs.js: a war film's orchestra, played by toys. Asked for in the mood of the desert tanks in Call of
 * Duty 2, with this description: a slow, heavy march, sparing drums on the downbeats, low strings and slow brass that thicken little by little; and at the end
 * noble brass, strings that carry the tune, relief. The melodies are the game's own; nothing electronic plays here.
 *   fly    the approach, in three times eight bars: basses and a great drum · a horn over them · violins, trombones, a side drum
 *   fight  the same step a little quicker: trombones, and after eight bars everybody
 *   boss   the Fennec listens: kettledrums, and plucked notes with holes between them. Angry, the march is upon him
 *   win    the tune in the major, eight bars long
 */
const rest = bars => `-:${bars * 16} `;
const LOW = 'D3:12 -:4 D3:4 E3:4 F3:8 D3:12 C3:4 D3:12 -:4 A2:4 D3:4 F3:8 G3:8 F3:4 D3:4 Eb3:8 G3:8 E3:8 C#3:8 ';
const HORN = 'D4:8 F4:4 E4:4 A4:12 G4:4 F4:6 G4:2 F4:4 D4:4 C4:12 -:4 D4:8 G4:4 A4:4 A4:8 F4:8 G4:6 Bb4:6 Eb4:4 E4:8 A4:8 ';
const HIGH = 'D5:8 F5:4 E5:4 G5:12 E5:4 F5:6 G5:2 F5:4 D5:4 C5:8 A4:8 D5:8 G5:4 A5:4 Bb5:8 F5:8 A5:6 G5:2 E5:8 D5:16';
const down = (tune, by) => tune.replace(/(?<=[A-G][#b]?)\d(?=:)/g, n => Number(n) - by); // the same, so many octaves lower
const MARCH = 'D4:6 F4:2 A4:8 G4:6 F4:2 D4:8 D4:6 G4:2 Bb4:8 A4:12 -:4 Bb4:6 A4:2 F4:8 A4:6 G4:2 C4:8 G4:6 Bb4:2 Eb4:8 E4:8 C#4:8 ';
const ONWARD = 'D5:6 F5:2 A5:8 G5:6 E5:2 C5:8 F5:6 G5:2 D5:8 F5:6 E5:2 C5:8 D5:6 G5:2 Bb5:8 A5:8 F5:8 G5:6 Bb5:2 G5:8 A5:8 E5:8';
const STEPS = 'D5:2 -:6 Eb5:2 D5:2 -:4 -:4 A4:2 -:6 D5:2 -:2 G5:2 -:6 Eb5:2 Bb4:2 -:4 -:8 F5:2 E5:2 D5:4 Bb5:2 -:6 A5:2 G5:2 -:4 -:4 A5:2 -:2 F5:4 -:4 G5:2 F5:2 Eb5:4 -:8 E5:2 -:2 C#5:4 A4:8';
const PROWL = 'D3:16 D3:8 C3:8 Eb3:16 D3:12 -:4 G3:12 F3:4 F3:8 D3:8 Eb3:12 G3:4 A2:8 C#3:8';
const HUNT = 'D4:6 F4:2 A4:8 A4:8 F4:8 G4:6 Bb4:2 G4:8 F4:4 E4:4 D4:8 D4:6 G4:2 Bb4:8 A4:8 D4:8 Eb4:6 G4:2 Bb4:8 A4:8 E4:8';
const HOME = 'F4:4 Bb4:4 D5:8 E5:6 D5:2 C5:4 G4:4 A4:4 D5:4 F#5:8 F#5:6 E5:2 D5:8 G5:6 F#5:2 D5:4 B4:4 E5:6 F#5:2 C#5:4 E5:4 D5:4 F#5:4 A5:8 D5:14 -:2';
/** A pattern for each bar: `[bars, pattern, …]` groups one after the other, the patterns of a group in turn. */
const form = (...groups) => groups.flatMap(([bars, ...list]) => Array.from({ length: bars }, (_, i) => list[i % list.length] ?? '................'));
const HELD = 'x---------------', ROOT = 'r---------------';

export const desert = {
    fly: { bpm: 66, gain: 1.15, bars: ['Dm', 'Dm', 'Bb', 'Dm', 'Dm', 'Gm', 'Eb', 'A', 'Dm', 'Dm', 'Bb', 'F', 'Gm', 'Dm', 'Eb', 'A', 'Dm', 'C', 'Bb', 'F', 'Gm', 'Bb', 'A', 'Dm'],
        dyn: [0.6, 0.6, 0.62, 0.64, 0.66, 0.7, 0.74, 0.78, 0.74, 0.76, 0.78, 0.8, 0.82, 0.84, 0.88, 0.92, 0.92, 0.94, 0.96, 0.96, 1, 1.04, 1.08, 0.9], parts: [
            { i: 'cellos', v: 0.3, rev: 0.45, rel: 0.5, pan: 0.2, tune: LOW + rest(16) },
            { i: 'cellos', v: 0.3, rev: 0.3, rel: 0.6, pan: 0.1, bass: ROOT, at: 34 },
            { i: 'cellos', v: 0.17, rev: 0.45, rel: 0.7, pan: -0.15, chord: form([4], [20, HELD]), at: 55 },
            { i: 'horn', v: 0.22, rev: 0.65, pan: -0.25, tune: rest(8) + HORN + rest(8) },
            { i: 'violins', v: 0.23, rev: 0.5, rel: 0.3, pan: -0.3, tune: rest(16) + HIGH },
            { i: 'horn', v: 0.18, rev: 0.55, pan: -0.2, tune: rest(16) + down(HIGH, 1) },
            { i: 'trombones', v: 0.2, rev: 0.5, rel: 0.4, pan: 0.25, bass: form([4], [4, '........r-------'], [8, 'r-----------....'], [8, ROOT]), at: 38 },
            { i: 'trombones', v: 0.13, rev: 0.5, rel: 0.4, pan: 0.2, chord: form([16], [8, HELD]), at: 53 },
            { i: 'warDrum', drum: form([8, 'X.......x.......'], [15, 'X.......X.......'], [1, 'X...............']), v: 0.43, rev: 0.5 },
            { i: 'timpani', bass: form([6], [2, '............r.r.'], [8, 'r...............', 'r...........r.r.'], [8, 'r.......r.......', 'r.......r...r.r.']), at: 38, v: 0.3, rev: 0.45 },
            { i: 'fieldDrum', drum: form([12], [4, '....x.......x...'], [7, '....x.......x.oo', '....x.....oox.oo'], [1]), v: 0.12, pan: 0.25, rev: 0.45 },
        ] },
    fight: { bpm: 80, gain: 1, bars: ['Dm', 'Dm', 'Gm', 'Dm', 'Bb', 'F', 'Eb', 'A', 'Dm', 'C', 'Bb', 'F', 'Gm', 'Dm', 'Eb', 'A'],
        dyn: [0.84, 0.84, 0.86, 0.86, 0.88, 0.9, 0.93, 0.96, 0.96, 0.96, 0.98, 0.98, 1, 1, 1.03, 1.06], parts: [
            { i: 'trombones', v: 0.28, rev: 0.45, rel: 0.2, pan: 0.2, tune: MARCH + down(ONWARD, 1) },
            { i: 'trumpets', v: 0.17, rev: 0.5, rel: 0.2, pan: 0.05, tune: rest(8) + down(ONWARD, 1) },
            { i: 'violins', v: 0.22, rev: 0.45, rel: 0.25, pan: -0.3, tune: rest(8) + ONWARD },
            { i: 'cellos', v: 0.3, rev: 0.3, rel: 0.3, pan: 0.15, bass: ['r-------r-------', 'r-------5-------'], at: 34 },
            { i: 'cellos', v: 0.15, rev: 0.4, rel: 0.4, pan: -0.15, chord: HELD, at: 55 },
            { i: 'strings', arp: ['0.0.1.0.0.0.1.0.', '0.0.1.0.2.0.1.0.'], at: 50, v: 0.17, rev: 0.35, pan: -0.2 },
            { i: 'warDrum', drum: 'X.......X.......', v: 0.43, rev: 0.45 },
            { i: 'timpani', bass: ['r.......r.......', 'r.......r...r.r.'], at: 38, v: 0.32, rev: 0.4 },
            { i: 'fieldDrum', drum: form([8, '....X..x....X...', '....X..x....X.xx'], [8, 'x...X..xx...X.xx', 'x...X..xx.xxX.xx']), v: 0.16, pan: 0.25, rev: 0.4 },
            { i: 'crash', drum: form([8], [1, 'x...............'], [7]), v: 0.14, rev: 0.5 },
        ] },
    boss: { bpm: 76, gain: 0.95, bars: ['Dm', 'Dm', 'Eb', 'Dm', 'Gm', 'Dm', 'Eb', 'A'], parts: [
        { i: 'pizz', v: 0.24, rev: 0.6, pan: -0.2, tune: STEPS },
        { i: 'trombones', v: 0.22, rev: 0.5, rel: 0.4, pan: 0.2, tune: PROWL },
        { i: 'cellos', v: 0.3, rev: 0.35, rel: 0.6, pan: 0.1, bass: ROOT, at: 34 },
        { i: 'violins', v: 0.08, rev: 0.6, rel: 0.8, pan: -0.3, chord: HELD, at: 74 },
        { i: 'warDrum', drum: ['X...............', 'X.......x.......'], v: 0.46, rev: 0.5, to: 1 },
        { i: 'timpani', bass: ['r.....r.........', 'r.....r.....r.r.'], at: 38, v: 0.32, rev: 0.45, to: 1 },
        { i: 'trombones', v: 0.24, rev: 0.45, rel: 0.2, from: 2, tune: HUNT },
        { i: 'trumpets', v: 0.13, rev: 0.5, rel: 0.2, pan: 0.05, from: 2, tune: HUNT },
        { i: 'cellos', v: 0.15, rev: 0.4, rel: 0.4, pan: -0.15, from: 2, chord: HELD, at: 55 },
        { i: 'warDrum', drum: 'X.......X.......', v: 0.43, rev: 0.45, from: 2 },
        { i: 'timpani', bass: ['r.......r.......', 'r.......r...r.r.'], at: 38, v: 0.32, rev: 0.4, from: 2 },
        { i: 'fieldDrum', drum: ['....X..x....X...', 'x...X..xx.xxX.xx'], v: 0.16, pan: 0.25, rev: 0.4, from: 2 },
    ] },
    win: { bpm: 80, gain: 1, bars: ['Bb', 'C', 'D', 'Bm', 'G', 'A', 'D', 'D'], dyn: [0.84, 0.88, 0.94, 0.9, 0.94, 1, 1.08, 1], parts: [
        { i: 'trumpets', v: 0.22, rev: 0.55, rel: 0.25, pan: 0.1, tune: HOME },
        { i: 'violins', v: 0.22, rev: 0.5, rel: 0.3, pan: -0.3, tune: HOME },
        { i: 'horn', v: 0.18, rev: 0.55, pan: -0.2, tune: down(HOME, 1) },
        { i: 'trombones', v: 0.15, rev: 0.5, rel: 0.5, pan: 0.25, chord: HELD, at: 52 },
        { i: 'cellos', v: 0.17, rev: 0.45, rel: 0.6, pan: -0.1, chord: HELD, at: 57 },
        { i: 'cellos', v: 0.32, rev: 0.35, rel: 0.6, pan: 0.1, bass: ROOT, at: 34 },
        { i: 'warDrum', drum: form([6, 'X.......X.......'], [2, 'X...............']), v: 0.43, rev: 0.5 },
        { i: 'timpani', bass: form([5, 'r.......r.......', 'r.......r...r.r.'], [1, 'r...r...rrrrrrrr'], [1, 'r.......r.......'], [1, 'r...............']), at: 38, v: 0.32, rev: 0.45 },
        { i: 'fieldDrum', drum: form([5, 'x...X...x...X.oo'], [1, 'x...X...ooooxxxX'], [1, 'X...X...x...X.xx'], [1, 'X...............']), v: 0.15, pan: 0.25, rev: 0.45 },
        { i: 'crash', drum: form([2], [1, 'x...............'], [3], [1, 'X...............'], [1]), v: 0.18, rev: 0.5 },
    ] },
};
