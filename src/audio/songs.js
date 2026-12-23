/**
 * The soundtrack, written as data. Every tune is original to the game.
 *
 * SONGS: one song per place, each with sections:
 *   menu   the start menu (the islands' song only)          win / lose   a short ending, played once
 *   fly    calm flight, in layers: level 0 quiet · 1 flying low or near trouble · 2 a fight (when there is no `fight`)
 *   fight  a fight (level 2)                                 boss         a boss: level 1, and 2 once it is angry
 *
 * A section: { bpm, gain, steps, swing, bars: ['Dm', …] one chord a bar, parts: [ … ] }. `gain` evens out the songs' loudness;
 * a bar has `steps` sixteenths (16; 12 is a waltz).
 * A part: { i: instrument (synth.js), v: volume, pan, from / to: levels it plays at, on: which rounds of the section ('01' = every
 * second one), rev / dly: how much goes to the reverb and the echo } and one of
 *   drum   'X.o.x...'  hits: X loud, x normal, o soft
 *   bass   'r-5.o.3.'  the chord's root, fifth, octave above, third, from the note `at` upwards
 *   arp    '0.1.2-4.'  chord tones counted upwards from around `at`
 *   chord  'x---..x.'  the whole chord around `at`
 *   tune   'A4:4 -:2 …' notes with their length in steps, over the whole section
 * In the patterns '-' holds the note before it and '.' is silence; a list of patterns gives one per bar, in turn.
 */
import { cafe } from './cafeSongs.js';
import { christmas } from './christmasSong.js';
import { fort, garden, planetarium } from './spaceSongs.js';
import { rug } from './rugSongs.js';
import { deep, lake } from './waterSongs.js';

const FLY_TUNE = 'A4:6 D5:6 E5:4 F5:8 E5:4 D5:4 C5:12 A4:4 G4:8 C5:8 A4:6 D5:6 F5:4 G5:6 F5:6 D5:4 D5:6 C5:6 Bb4:4 A4:16 '
    + 'F5:6 D5:6 Bb4:4 C5:6 E5:6 G5:4 A5:8 F5:4 E5:4 F5:6 C5:6 A4:4 Bb4:6 D5:6 F5:4 E5:6 D5:2 C5:8 D5:8 E5:8 C#5:12 -:4';
const FLY_BARS = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A', 'Bb', 'C', 'Dm', 'F', 'Bb', 'C', 'Asus4', 'A'];

const islands = {
    menu: { bpm: 92, gain: 0.84, bars: FLY_BARS, parts: [
        { i: 'pad', chord: 'x---------------', at: 60, v: 0.5, rev: 0.5 },
        { i: 'sub', bass: 'r---------------', at: 33, v: 0.5 },
        { i: 'bell', tune: FLY_TUNE, v: 0.34, rev: 0.6, dly: 0.35 },
        { i: 'keys', arp: '0.1.2.3.4.3.2.1.', at: 58, v: 0.16, pan: 0.35, dly: 0.4, on: '01' },
        { i: 'tom', drum: ['................', '..........x.xxX.'], v: 0.3, rev: 0.5, on: '01' },
        { i: 'kickSoft', drum: 'X.......X.......', v: 0.4, on: '01' },
        { i: 'hat', drum: 'o.o.x.o.o.o.x.o.', v: 0.08, on: '01', pan: -0.2 },
    ] },
    fly: { bpm: 116, gain: 0.84, bars: FLY_BARS, parts: [
        { i: 'pad', chord: 'x---------------', at: 60, v: 0.42, rev: 0.4 },
        { i: 'keys', arp: ['0.1.2.3.4.3.2.1.', '0.2.1.3.2.4.3.1.'], at: 58, v: 0.17, pan: 0.35, dly: 0.35 },
        { i: 'sub', bass: 'r---------------', at: 33, v: 0.45, to: 0 },
        { i: 'kickSoft', drum: 'X.........x.....', v: 0.35, to: 0 },
        { i: 'shaker', drum: 'o.o.x.o.o.o.x.oo', v: 0.09, pan: -0.3 },
        { i: 'bell', tune: FLY_TUNE, v: 0.24, rev: 0.6, dly: 0.35, on: '010', to: 0 },
        { i: 'bass', bass: ['r.r.r.r.r.r.r.o.', 'r.r.r.r.r.r.5.o.'], at: 33, v: 0.4, from: 1 },
        { i: 'kick', drum: 'X.......X.x.....', v: 0.62, from: 1 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X...', '....X.......X...', '....X.......X.xx'], v: 0.42, from: 1, rev: 0.25 },
        { i: 'hat', drum: 'x.o.x.o.x.o.x.o.', v: 0.12, pan: 0.2, from: 1 },
        { i: 'guitarLead', tune: FLY_TUNE, v: 0.27, rev: 0.3, dly: 0.3, on: '01', from: 1 },
        { i: 'guitarMute', bass: ['r..r..r.r..r..r.'], at: 38, v: 0.2, pan: -0.4, from: 1 },
    ] },
    fight: { bpm: 132, gain: 0.7, bars: ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'F', 'Gm', 'A', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'A', 'A'], parts: [
        { i: 'bass', bass: 'rrrrrrrrrrrrrror', at: 33, v: 0.38 },
        { i: 'kick', drum: ['X..x..X...X.x...', 'X..x..X...X..x..'], v: 0.68 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X...', '....X.......X...', '....X..x..X.XxXx'], v: 0.5, rev: 0.25 },
        { i: 'hat', drum: 'x.x.x.x.x.x.x.x.', v: 0.14, pan: 0.2 },
        { i: 'crash', drum: ['X...............', ...Array(7).fill('................')], v: 0.3, rev: 0.3, pan: -0.3 },
        { i: 'guitarMute', bass: 'r.rr.rr.r.rr.rr.', at: 38, v: 0.34, pan: -0.45 },
        { i: 'guitar', bass: ['r---------------', 'r-----r---------'], at: 38, v: 0.24, pan: 0.45, rev: 0.15 },
        { i: 'strings', arp: '0.2.1.2.3.2.1.2.', at: 65, v: 0.15, rev: 0.3, on: '10' },
        { i: 'guitarLead', v: 0.33, rev: 0.25, dly: 0.25, on: '01', tune: 'D5:3 D5:3 F5:2 E5:2 D5:2 A4:4 C5:3 C5:3 D5:2 A4:8 F5:3 F5:3 G5:2 F5:4 D5:4 E5:6 D5:2 C5:4 E5:4 A5:6 G5:2 F5:4 D5:4 F5:3 G5:3 A5:2 C6:8 '
            + 'Bb5:6 A5:2 G5:4 D5:4 E5:4 A5:4 C#6:4 E6:4 D6:6 Bb5:6 F5:4 E5:6 G5:6 C6:4 A5:12 F5:4 D5:3 F5:3 A5:2 D6:8 Bb5:6 A5:2 F5:4 D5:4 C5:4 E5:4 G5:4 C6:4 C#6:8 E6:8 A5:12 -:4' },
        { i: 'lead', v: 0.16, rev: 0.4, pan: 0.15, on: '10', tune: 'A5:16 F5:16 D5:16 E5:16 F5:16 A5:16 Bb5:16 C#6:16 D6:16 C6:16 A5:16 F5:16 F5:16 G5:16 A5:16 C#6:16' },
    ] },
    boss: { bpm: 144, gain: 0.64, bars: ['Dm', 'Dm', 'Eb', 'Eb', 'Dm', 'Dm', 'Bb', 'A', 'Gm', 'Gm', 'Dm', 'Dm', 'Eb', 'Eb', 'A', 'A'], parts: [
        { i: 'strings', arp: ['0.0.1.0.0.2.0.1.', '0.0.1.0.2.0.3.2.'], at: 50, v: 0.34, rev: 0.2, pan: -0.25 },
        { i: 'strings', arp: '..3...3...3...33', at: 60, v: 0.24, rev: 0.3, pan: 0.3 },
        { i: 'taiko', drum: ['X..x..x.X..x..x.', 'X..x..x.X.x.xxXx'], v: 0.62, rev: 0.3 },
        { i: 'brass', bass: ['r---------------', '........r---o---'], at: 38, v: 0.4, rev: 0.3 },
        { i: 'choir', chord: 'x---------------', at: 62, v: 0.26, rev: 0.6 },
        { i: 'sub', bass: 'r---------------', at: 33, v: 0.35 },
        { i: 'crash', drum: ['X...............', ...Array(7).fill('................')], v: 0.3, rev: 0.4 },
        { i: 'brass', v: 0.32, rev: 0.4, pan: 0.1, on: '01', tune: 'D4:6 A4:6 G#4:4 A4:16 G4:6 Bb4:6 Eb5:4 D5:4 Bb4:4 G4:8 A4:6 D5:6 F5:4 E5:4 D5:4 A4:8 Bb4:6 D5:6 F5:4 E5:8 C#5:8 '
            + 'D5:6 Bb4:6 G4:4 D5:16 F5:6 D5:6 A4:4 D5:16 Eb5:6 Bb4:6 G4:4 Bb4:8 Eb5:8 E5:12 C#5:4 A4:16' },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.55, from: 2 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.42, rev: 0.25, from: 2 },
        { i: 'guitarMute', bass: 'rrrrrrrrrrrrrrrr', at: 38, v: 0.3, from: 2, pan: -0.4 },
        { i: 'hatOpen', drum: '..x...x...x...x.', v: 0.12, from: 2 },
    ] },
    win: { bpm: 116, gain: 0.7, bars: ['Bb', 'C', 'D', 'D'], parts: [
        { i: 'guitarLead', v: 0.32, rev: 0.4, dly: 0.3, tune: 'D5:4 F5:4 Bb5:8 C6:4 G5:4 E6:8 D6:28 -:4' },
        { i: 'guitar', bass: ['r---------------', 'r---------------', 'r---------------', '----------------'], at: 38, v: 0.32, pan: -0.3 },
        { i: 'brass', chord: ['x---------------', 'x---------------', 'x---------------', '----------------'], at: 58, v: 0.24, rev: 0.4 },
        { i: 'kick', drum: ['X.......X.......', 'X.......X.......', 'X...............', '................'], v: 0.6 },
        { i: 'snare', drum: ['....X.......X...', '....X...X.XxXXXX', 'X...............', '................'], v: 0.45, rev: 0.3 },
        { i: 'crash', drum: ['X...............', '................', 'X...............', '................'], v: 0.36, rev: 0.4 },
    ] },
    lose: { bpm: 76, bars: ['Dm', 'Bb', 'Gm', 'Dm'], parts: [
        { i: 'pad', chord: 'x---------------', at: 58, v: 0.5, rev: 0.6 },
        { i: 'keys', v: 0.34, rev: 0.6, dly: 0.3, tune: 'A4:6 D5:6 E5:4 F5:12 D5:4 D5:6 Bb4:6 G4:4 A4:12 -:4' },
        { i: 'sub', bass: 'r---------------', at: 33, v: 0.45 },
        { i: 'taiko', drum: ['X...............', '................'], v: 0.4, rev: 0.6 },
    ] },
};

/** The child's room: a music box waltz. Its boss is the same nursery, gone wrong. */
const room = {
    fly: { bpm: 126, steps: 12, bars: ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'G', 'C', 'C'], parts: [
        { i: 'musicBox', v: 0.34, rev: 0.35, tune: 'E5:4 G5:4 C6:4 C6:4 A5:8 A5:4 C6:4 A5:4 G5:8 D5:4 E5:4 G5:4 E5:4 B5:4 G5:8 A5:4 F5:4 C5:4 D5:12 C6:8 A5:4 B5:4 G5:4 E5:4 A5:8 F5:4 G5:12 F5:4 A5:4 D6:4 D6:4 B5:4 G5:4 C6:12 -:12' },
        { i: 'toyPiano', chord: '....x...x...', at: 64, v: 0.15, pan: 0.3, rev: 0.2 },
        { i: 'upright', bass: 'r-----------', at: 36, v: 0.4 },
        { i: 'pizz', arp: ['0.1.2.3.2.1.', '0.2.1.3.2.1.'], at: 60, v: 0.2, pan: -0.35, from: 1, rev: 0.2 },
        { i: 'brush', drum: '....x...x...', v: 0.1, from: 1 },
        { i: 'wood', drum: ['............', '........x.x.'], v: 0.12, from: 1, pan: 0.4 },
        { i: 'kickSoft', drum: 'X...........', v: 0.45, from: 2 },
        { i: 'snareSoft', drum: ['....x...x...', '....x...x.xx'], v: 0.2, from: 2 },
        { i: 'strings', arp: '0.0.1.1.2.2.', at: 67, v: 0.13, from: 2, rev: 0.2 },
    ] },
    boss: { bpm: 168, steps: 12, bars: ['Am', 'Am', 'E', 'E', 'Dm', 'Am', 'E', 'Am', 'F', 'F', 'Am', 'Am', 'Dm', 'Dm', 'E', 'E'], parts: [
        { i: 'tuba', bass: ['r---....5---', 'r---....3---'], at: 33, v: 0.5 },
        { i: 'pizz', chord: '....x...x...', at: 62, v: 0.3, rev: 0.2 },
        { i: 'toyPiano', v: 0.32, rev: 0.3, tune: 'A5:4 E5:4 A5:4 C6:8 A5:4 G#5:4 E5:4 B5:4 E6:12 D6:4 A5:4 F5:4 C6:4 A5:4 E5:4 E5:4 G#5:4 B5:4 A5:12 C6:4 A5:4 F5:4 A5:8 C6:4 E6:4 C6:4 A5:4 E5:12 F5:4 A5:4 D6:4 F6:8 D6:4 E6:4 B5:4 G#5:4 E5:12' },
        { i: 'wood', drum: ['x.o.x.o.x.o.', 'x.o.x.o.x.xx'], v: 0.16, pan: 0.35 },
        { i: 'taiko', drum: ['X...........', 'X.......x.x.'], v: 0.5, rev: 0.25 },
        { i: 'snareSoft', drum: '....x...x...', v: 0.2 },
        { i: 'strings', arp: '0.0.0.1.1.1.', at: 57, v: 0.26, from: 2, rev: 0.2 },
        { i: 'brass', bass: ['r-----------', '............'], at: 45, v: 0.26, from: 2, rev: 0.3 },
    ] },
    win: { bpm: 126, steps: 12, bars: ['F', 'G', 'C', 'C'], parts: [
        { i: 'musicBox', v: 0.36, rev: 0.4, tune: 'A5:4 C6:4 F6:4 G6:4 D6:4 B5:4 C6:20 -:4' },
        { i: 'toyPiano', chord: ['x---x---x---', 'x---x---x---', 'x-----------', '------------'], at: 64, v: 0.22, rev: 0.3 },
        { i: 'upright', bass: ['r-----------', 'r-----------', 'r-----------', '------------'], at: 36, v: 0.45 },
        { i: 'snareSoft', drum: ['x...x...x...', 'x.x.x.x.xxxx', 'X...........', '............'], v: 0.22 },
    ] },
};

/** The sandbox: marimba in the sun. */
const sandbox = {
    fly: { bpm: 112, swing: 0.16, bars: ['G', 'F', 'C', 'G', 'G', 'F', 'C', 'D', 'Em', 'C', 'G', 'D', 'Em', 'C', 'D', 'D'], parts: [
        { i: 'marimba', v: 0.36, rev: 0.2, tune: 'D5:2 G5:2 B5:4 A5:2 G5:2 D5:4 C5:2 F5:2 A5:4 G5:2 F5:2 C5:4 E5:2 G5:2 C6:4 B5:2 A5:2 G5:4 B5:6 G5:2 D5:8 D5:2 G5:2 B5:4 D6:4 B5:4 A5:4 F5:4 C6:4 A5:4 G5:2 E5:2 G5:4 C6:4 E5:4 F#5:4 A5:4 D5:8 '
            + 'G5:6 E5:2 B5:8 C6:4 G5:4 E5:8 D5:4 G5:4 B5:4 D6:4 A5:12 F#5:4 G5:6 B5:2 E6:8 E6:4 C6:4 G5:8 F#5:4 A5:4 D6:4 A5:4 D6:12 -:4' },
        { i: 'marimba', arp: ['0..1..2.0..1..2.', '0..2..1.0..2.1..'], at: 55, v: 0.2, pan: -0.35 },
        { i: 'upright', bass: ['r-----5-r---....', 'r-----5-r---5-3-'], at: 31, v: 0.45 },
        { i: 'shaker', drum: 'x.o.x.o.x.o.x.oo', v: 0.12, pan: 0.35 },
        { i: 'conga', drum: ['x..o..x...o.x.x.', 'x..o..x.o.o.x.xo'], v: 0.24, pan: -0.2, from: 1 },
        { i: 'uke', chord: '..x-..x-..x-..x-', at: 65, v: 0.2, pan: 0.3, from: 1 },
        { i: 'wood', drum: 'x..x..x...x.x...', v: 0.1, from: 1, pan: 0.5 },
        { i: 'kick', drum: 'X..x..x.X..x..x.', v: 0.42, from: 2 },
        { i: 'clap', drum: '....x.......x...', v: 0.2, from: 2, rev: 0.2 },
        { i: 'strings', arp: '0.0.0.1.1.1.2.2.', at: 62, v: 0.13, from: 2 },
    ] },
    boss: { bpm: 138, bars: ['Em', 'Em', 'F', 'F', 'Em', 'Em', 'C', 'B', 'Am', 'Am', 'Em', 'Em', 'F', 'F', 'B', 'B'], parts: [
        { i: 'tom', drum: ['X..xx.x.X..xx.xx', 'X..xx.x.X.xxX.xx'], v: 0.46, rev: 0.2 },
        { i: 'taiko', drum: 'X.......X.......', v: 0.5, rev: 0.3 },
        { i: 'marimba', arp: ['0.0.1.0.2.0.1.0.', '0.0.1.0.2.0.3.2.'], at: 52, v: 0.34 },
        { i: 'brass', bass: ['r-------....r-r-', 'r-------------..'], at: 40, v: 0.32, rev: 0.3 },
        { i: 'shaker', drum: 'xoxoxoxoxoxoxoxo', v: 0.12, pan: 0.3 },
        { i: 'strings', v: 0.26, rev: 0.3, on: '01', tune: 'B5:4 G5:4 E5:4 B4:4 E5:4 G5:4 B5:8 A5:4 F5:4 C5:4 F5:4 A5:4 C6:4 A5:8 G5:4 B5:4 E6:4 B5:4 G5:8 E5:8 C6:4 G5:4 E5:4 G5:4 F#5:4 D#5:4 B4:8 '
            + 'C6:4 A5:4 E5:4 A5:4 C6:4 E6:4 C6:8 B5:4 G5:4 E5:4 G5:4 B5:8 E5:8 A5:4 C6:4 F6:4 C6:4 A5:8 F5:8 D#5:4 F#5:4 B5:4 D#6:4 B5:16' },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.5, from: 2 },
        { i: 'clap', drum: '....x.......x...', v: 0.26, from: 2, rev: 0.2 },
    ] },
    win: { bpm: 112, bars: ['C', 'D', 'G', 'G'], parts: [
        { i: 'marimba', v: 0.4, rev: 0.25, tune: 'E5:2 G5:2 C6:4 E6:8 F#5:2 A5:2 D6:4 F#6:8 G6:4 D6:4 B5:4 D6:4 G6:12 -:4' },
        { i: 'uke', chord: ['x-x-x-x-x-x-x-x-', 'x-x-x-x-x-x-x-x-', 'x---------------', '................'], at: 65, v: 0.24 },
        { i: 'upright', bass: ['r-------5-------', 'r-------5-------', 'r---------------', '........r-......'], at: 31, v: 0.45 },
        { i: 'conga', drum: ['x..x..x.x..x..x.', 'x..x..x.x.xxxxxx', 'X...............', '........x.......'], v: 0.28 },
    ] },
};

/** The playground at golden hour: ukulele and a whistle. */
const playground = {
    fly: { bpm: 122, swing: 0.2, bars: ['D', 'Bm', 'G', 'A', 'D', 'Bm', 'G', 'A', 'G', 'A', 'F#m', 'Bm', 'G', 'A', 'D', 'D'], parts: [
        { i: 'uke', chord: ['x-..x-x-..x-x-..', 'x-..x-x-..x-x-x-'], at: 66, v: 0.24, pan: -0.25 },
        { i: 'upright', bass: ['r---..5-r---....', 'r---..5-r---3-5-'], at: 33, v: 0.45 },
        { i: 'whistle', v: 0.15, rev: 0.4, dly: 0.15, on: '01', tune: 'F#5:4 A5:4 D6:6 -:2 B5:6 A5:2 F#5:6 -:2 G5:4 B5:4 D6:4 B5:4 A5:12 -:4 F#5:4 A5:4 D6:4 F#6:4 D6:6 B5:2 F#5:8 G5:4 B5:4 A5:4 G5:4 E5:12 -:4 '
            + 'B5:6 D6:2 G6:6 -:2 E6:6 C#6:2 A5:6 -:2 A5:4 C#6:4 F#6:4 C#6:4 D6:8 B5:6 -:2 B5:4 D6:4 B5:4 G5:4 A5:4 C#6:4 E6:4 C#6:4 D6:14 -:2 -:16' },
        { i: 'brush', drum: '....x.......x...', v: 0.13 },
        { i: 'keys', arp: '0...2...1...3...', at: 62, v: 0.12, pan: 0.35, dly: 0.3, on: '10' },
        { i: 'kickSoft', drum: 'X.....x.X.......', v: 0.45, from: 1 },
        { i: 'clap', drum: '....x.......x...', v: 0.18, from: 1, rev: 0.2 },
        { i: 'shaker', drum: 'x.o.x.o.x.o.x.o.', v: 0.11, from: 1, pan: 0.3 },
        { i: 'guitarMute', bass: 'r.r.r.r.r.r.r.5.', at: 38, v: 0.16, from: 2, pan: 0.3 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.28, from: 2, rev: 0.2 },
        { i: 'tom', drum: ['................', '..........x.xxx.'], v: 0.3, from: 2 },
    ] },
    boss: { bpm: 150, bars: ['Bm', 'Bm', 'G', 'G', 'Em', 'Em', 'F#', 'F#', 'Bm', 'Bm', 'A', 'A', 'G', 'G', 'F#', 'F#'], parts: [
        { i: 'bass', bass: 'r.r.r.r.r.r.r.o.', at: 35, v: 0.4 },
        { i: 'strings', arp: ['0.1.2.1.0.1.2.1.', '0.1.2.1.3.2.1.2.'], at: 59, v: 0.28, rev: 0.2, pan: -0.2 },
        { i: 'kick', drum: 'X..x..X.X..x..X.', v: 0.52 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.34, rev: 0.2 },
        { i: 'brass', bass: ['r-----------....', '................'], at: 40, v: 0.3, rev: 0.3 },
        { i: 'uke', chord: '..x...x...x...x.', at: 66, v: 0.16, pan: 0.35 },
        { i: 'lead', v: 0.24, rev: 0.3, dly: 0.2, on: '01', tune: 'B5:6 F#5:6 D5:4 F#5:8 B5:8 D6:6 B5:6 G5:4 B5:16 G5:6 B5:6 E6:4 B5:8 G5:8 F#5:4 A#5:4 C#6:4 F#6:4 C#6:16 D6:6 B5:6 F#5:4 D6:16 C#6:6 A5:6 E5:4 C#6:16 B5:6 D6:6 G6:4 D6:8 B5:8 A#5:8 C#6:8 F#5:16' },
        { i: 'guitarMute', bass: 'r.rr.rr.r.rr.rr.', at: 38, v: 0.3, from: 2, pan: -0.4 },
        { i: 'choir', chord: 'x---------------', at: 62, v: 0.2, from: 2, rev: 0.5 },
    ] },
    win: { bpm: 122, bars: ['G', 'A', 'D', 'D'], parts: [
        { i: 'whistle', v: 0.19, rev: 0.4, tune: 'B5:4 D6:4 G6:8 A6:4 E6:4 C#6:8 D6:28 -:4' },
        { i: 'uke', chord: ['x-x-x-x-x-x-x-x-', 'x-x-x-x-x-x-x-x-', 'x---------------', '................'], at: 66, v: 0.28 },
        { i: 'upright', bass: ['r-------5-------', 'r-------5-------', 'r---------------', '................'], at: 33, v: 0.45 },
        { i: 'clap', drum: ['....x.......x...', '....x...x.x.x.x.', 'X...............', '................'], v: 0.24, rev: 0.3 },
    ] },
};

/** The gamer's bedroom: a chiptune, down to the two square waves, the triangle and the noise. */
const gamer = {
    fly: { bpm: 136, bars: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E', 'F', 'G', 'Am', 'C', 'F', 'G', 'E', 'E'], parts: [
        { i: 'chip', arp: '0123012301230123', at: 69, v: 0.09, pan: -0.35 },
        { i: 'chipBass', bass: ['r.r.o.r.r.r.o.r.', 'r.r.o.r.r.5.o.5.'], at: 33, v: 0.32 },
        { i: 'chipLead', v: 0.17, dly: 0.25, on: '01', tune: 'A5:4 C6:2 E6:6 D6:2 C6:2 C6:6 A5:2 F5:8 G5:4 E5:4 C6:6 B5:2 B5:6 A5:2 G5:4 D5:4 A5:4 C6:2 E6:6 G6:4 F6:6 C6:2 A5:8 B5:4 D6:4 G6:4 D6:4 E6:12 -:4 '
            + 'C6:4 A5:4 F6:8 D6:4 B5:4 G6:8 E6:6 C6:2 A5:8 G5:4 C6:4 E6:4 G6:4 F6:6 E6:2 C6:4 A5:4 G5:4 B5:4 D6:4 F6:4 E6:12 D6:4 B5:4 G#5:4 E5:4 -:4' },
        { i: 'kickSoft', drum: 'X.......X.......', v: 0.4, to: 0 },
        { i: 'hat', drum: 'x.o.x.o.x.o.x.o.', v: 0.12, pan: 0.25 },
        { i: 'kick', drum: ['X...X...X...X...', 'X...X...X...X.x.'], v: 0.52, from: 1 },
        { i: 'snareSoft', drum: '....X.......X...', v: 0.3, from: 1 },
        { i: 'pad', chord: 'x---------------', at: 57, v: 0.24, from: 1, rev: 0.3 },
        { i: 'chip', arp: '..2...3...2...4.', at: 76, v: 0.08, from: 2, pan: 0.4, dly: 0.3 },
        { i: 'bass', bass: 'rrrrrrrrrrrrrrrr', at: 33, v: 0.24, from: 2 },
        { i: 'hatOpen', drum: '..x...x...x...x.', v: 0.12, from: 2 },
    ] },
    boss: { bpm: 164, bars: ['Am', 'Am', 'Bb', 'Bb', 'Am', 'Am', 'F', 'E', 'Dm', 'Dm', 'Am', 'Am', 'Bb', 'Bb', 'E', 'E'], parts: [
        { i: 'chipBass', bass: 'r.rr.rr.r.rr.ror', at: 33, v: 0.4 },
        { i: 'chip', arp: '0102010201020103', at: 69, v: 0.12, pan: -0.3 },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.55 },
        { i: 'snare', drum: ['....X.......X...', '....X.......XxXx'], v: 0.34, rev: 0.15 },
        { i: 'hat', drum: 'xoxoxoxoxoxoxoxo', v: 0.13, pan: 0.25 },
        { i: 'chipLead', v: 0.2, dly: 0.2, tune: 'A5:2 E5:2 A5:2 C6:2 E6:8 C6:2 A5:2 C6:2 E6:2 A6:8 Bb5:2 F5:2 Bb5:2 D6:2 F6:8 D6:4 Bb5:4 F5:8 A5:2 E5:2 A5:2 C6:2 E6:4 A6:4 E6:4 C6:4 A5:8 C6:4 A5:4 F5:8 E5:4 G#5:4 B5:4 E6:4 '
            + 'F6:6 D6:6 A5:4 D6:8 F6:8 E6:6 C6:6 A5:4 E6:16 D6:4 F6:4 Bb6:4 F6:4 D6:8 Bb5:8 B5:4 E6:4 G#6:4 E6:4 B6:12 -:4' },
        { i: 'bass', bass: 'r.r.r.r.r.r.r.r.', at: 33, v: 0.3, from: 2 },
        { i: 'guitar', bass: 'r---------------', at: 38, v: 0.22, from: 2, pan: 0.35 },
    ] },
    win: { bpm: 136, bars: ['F', 'G', 'A', 'A'], parts: [
        { i: 'chipLead', v: 0.22, dly: 0.25, tune: 'C6:2 F6:2 A6:4 F6:4 A6:4 D6:2 G6:2 B6:4 G6:4 B6:4 C#7:2 A6:2 E6:2 A6:2 C#7:8 A6:12 -:4' },
        { i: 'chip', arp: ['0123012301230123', '0123012301230123', '0123456789......', '................'], at: 69, v: 0.12 },
        { i: 'chipBass', bass: ['r.r.o.r.r.r.o.r.', 'r.r.o.r.r.r.o.r.', 'r---------------', 'r---............'], at: 33, v: 0.4 },
        { i: 'kick', drum: ['X...X...X...X...', 'X...X...X.X.X.X.', 'X...............', '................'], v: 0.5 },
    ] },
};

/** The bathroom: a bossa for vibraphone and bubbles, with a wet echo. */
const bathroom = {
    fly: { bpm: 124, bars: ['Fmaj7', 'Fmaj7', 'Gm7', 'C7', 'Am7', 'Dm7', 'Gm7', 'C7', 'Bbmaj7', 'C7', 'Am7', 'Dm7', 'Gm7', 'C7', 'Fmaj7', 'Fmaj7'], parts: [
        { i: 'vibes', v: 0.3, rev: 0.6, dly: 0.25, tune: 'C5:6 E5:6 A5:4 G5:6 E5:2 C5:8 Bb5:6 G5:6 D5:4 E5:12 -:4 G5:6 E5:6 C6:4 A5:8 F5:8 Bb5:6 A5:2 G5:4 F5:4 E5:12 -:4 D6:6 A5:6 F5:4 E5:4 G5:4 Bb5:8 C6:6 G5:6 E5:4 F5:12 -:4 D5:4 F5:4 Bb5:4 D6:4 C6:6 Bb5:2 G5:8 A5:16 -:16' },
        { i: 'uke', chord: ['x-..x-..x-..x-..', '..x-..x-x-..x-..'], at: 62, v: 0.17, pan: -0.3, rev: 0.3 },
        { i: 'upright', bass: 'r-----5-5-----r-', at: 33, v: 0.45 },
        { i: 'shaker', drum: 'xoxoxoxoxoxoxoxo', v: 0.08, pan: 0.35 },
        { i: 'bubble', drum: ['..........o.....', '....x...........', '................', '......x..o......'], v: 0.2, pan: 0.5, rev: 0.7, dly: 0.4 },
        { i: 'wood', drum: ['x..x..x...x..x..', 'x..x..x...x.x...'], v: 0.11, pan: 0.25, from: 1, rev: 0.4 },
        { i: 'conga', drum: ['......x.......xx', '......x.....x.xx'], v: 0.24, pan: -0.2, from: 1, rev: 0.2 },
        { i: 'kickSoft', drum: 'X.....x.X.....x.', v: 0.4, from: 1 },
        { i: 'snareSoft', drum: '....x.......x...', v: 0.2, from: 2 },
        { i: 'marimba', arp: '0.2.1.3.2.4.3.1.', at: 65, v: 0.16, from: 2, pan: 0.3, rev: 0.4 },
    ] },
    boss: { bpm: 146, bars: ['Dm', 'Dm', 'Gm', 'Gm', 'A', 'A', 'Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'Eb', 'Eb', 'A', 'A'], parts: [
        { i: 'tuba', bass: ['r---..5-r---..3-', 'r---..5-r-5-3---'], at: 33, v: 0.45, rev: 0.2 },
        { i: 'marimba', arp: ['0.1.2.1.3.2.1.2.', '0.1.2.1.4.3.2.1.'], at: 60, v: 0.3, rev: 0.4, pan: -0.25 },
        { i: 'taiko', drum: ['X.....x.X.....x.', 'X.....x.X.x.x.xx'], v: 0.5, rev: 0.4 },
        { i: 'shaker', drum: 'xoxoxoxoxoxoxoxo', v: 0.11, pan: 0.3 },
        { i: 'bubble', drum: ['x...............', '........x..x.x..'], v: 0.22, rev: 0.6, dly: 0.4 },
        { i: 'vibes', v: 0.32, rev: 0.5, on: '01', tune: 'D5:4 F5:4 A5:8 F5:4 D5:4 A4:8 D5:4 G5:4 Bb5:8 G5:16 C#5:4 E5:4 A5:8 G5:4 E5:4 C#5:8 D5:4 F5:4 A5:4 D6:4 A5:16 Bb5:4 F5:4 D5:8 F5:4 Bb5:4 D6:8 D6:4 Bb5:4 G5:8 D5:16 Eb5:4 G5:4 Bb5:8 Eb6:4 Bb5:4 G5:8 E5:4 A5:4 C#6:8 E6:12 -:4' },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.48, from: 2 },
        { i: 'strings', arp: '0.0.0.0.1.1.1.1.', at: 57, v: 0.26, from: 2, rev: 0.3 },
        { i: 'brass', bass: ['r-----------....', '................'], at: 38, v: 0.28, from: 2, rev: 0.4 },
    ] },
    win: { bpm: 124, bars: ['Gm7', 'C7', 'Fmaj7', 'Fmaj7'], parts: [
        { i: 'vibes', v: 0.36, rev: 0.6, tune: 'D5:4 F5:4 Bb5:8 C6:4 E6:4 G6:8 A6:28 -:4' },
        { i: 'uke', chord: ['x-..x-..x-..x-..', 'x-..x-..x-x-x-x-', 'x---------------', '................'], at: 62, v: 0.22, rev: 0.3 },
        { i: 'upright', bass: ['r-----5-5-----r-', 'r-----5-5-----r-', 'r---------------', '................'], at: 33, v: 0.45 },
        { i: 'bubble', drum: ['....x.......x...', '..x..x..x.x.x.x.', 'x..x..x..x......', '................'], v: 0.24, rev: 0.6, dly: 0.4 },
    ] },
};

/** The attic: dust, moonlight and an old celesta. */
const attic = {
    fly: { bpm: 100, steps: 12, bars: ['Am', 'Dm', 'E', 'Am', 'F', 'Dm', 'E', 'E', 'C', 'G', 'Am', 'Em', 'F', 'Dm', 'E', 'Am'], parts: [
        { i: 'keys', arp: ['0.1.2.3.2.1.', '0.2.1.3.2.1.'], at: 57, v: 0.2, rev: 0.5, pan: -0.25 },
        { i: 'musicBox', v: 0.26, rev: 0.6, dly: 0.3, on: '01', tune: 'E5:6 A5:6 D6:4 A5:4 F5:4 G#5:8 B5:4 A5:12 C6:6 A5:6 F5:4 A5:4 D6:4 E6:8 D6:4 B5:12 E6:6 C6:6 D6:6 B5:6 C6:8 A5:4 G5:4 B5:8 A5:4 C6:4 F6:4 D6:8 A5:4 G#5:8 B5:4 A5:12' },
        { i: 'pad', chord: 'x-----------', at: 57, v: 0.3, rev: 0.6 },
        { i: 'upright', bass: 'r-----------', at: 33, v: 0.4 },
        { i: 'pizz', chord: '....x...x...', at: 64, v: 0.18, from: 1, rev: 0.3 },
        { i: 'wood', drum: ['x.......x...', 'x.....x.....'], v: 0.12, from: 1, pan: 0.4, rev: 0.5 },
        { i: 'strings', arp: '0.0.1.1.2.2.', at: 64, v: 0.18, from: 2, rev: 0.3 },
        { i: 'taiko', drum: ['X...........', 'X.......x...'], v: 0.36, from: 2, rev: 0.4 },
    ] },
    boss: { bpm: 156, steps: 12, bars: ['Dm', 'Dm', 'Gm', 'Gm', 'A7', 'A7', 'Dm', 'Dm', 'Bb', 'Bb', 'F', 'F', 'Gm', 'Gm', 'A7', 'A7'], parts: [
        { i: 'tuba', bass: ['r---........', '5---........'], at: 33, v: 0.46 },
        { i: 'pizz', chord: '....x...x...', at: 62, v: 0.28, rev: 0.4 },
        { i: 'choir', chord: 'x-----------', at: 62, v: 0.2, rev: 0.6 },
        { i: 'musicBox', v: 0.34, rev: 0.6, dly: 0.2, tune: 'D6:8 A5:4 F6:8 D6:4 Bb5:8 D6:4 G6:12 E6:8 C#6:4 G6:4 E6:4 C#6:4 D6:4 F6:4 A6:4 D6:12 D6:8 F6:4 Bb6:8 F6:4 C6:8 F6:4 A6:12 Bb6:4 G6:4 D6:4 Bb5:4 D6:4 G6:4 E6:4 G6:4 C#6:4 A5:12' },
        { i: 'taiko', drum: ['X...........', 'X.......x.x.'], v: 0.48, rev: 0.5 },
        { i: 'wood', drum: 'x...o.x.o...', v: 0.13, pan: 0.4, rev: 0.5 },
        { i: 'strings', arp: ['0.1.2.3.2.1.', '0.1.2.1.2.1.'], at: 57, v: 0.28, from: 2, rev: 0.3 },
        { i: 'brass', bass: ['r-----------', '............'], at: 38, v: 0.28, from: 2, rev: 0.4 },
    ] },
    win: { bpm: 100, steps: 12, bars: ['F', 'G', 'A', 'A'], parts: [
        { i: 'musicBox', v: 0.34, rev: 0.6, tune: 'C6:4 F6:4 A6:4 B6:4 G6:4 D6:4 C#6:4 E6:4 A6:12 -:4' },
        { i: 'pad', chord: ['x-----------', 'x-----------', 'x-----------', '------------'], at: 57, v: 0.4, rev: 0.6 },
        { i: 'upright', bass: ['r-----------', 'r-----------', 'r-----------', '------------'], at: 33, v: 0.45 },
    ] },
};

/** Grandpa's workshop: he whistles while he works; the clockwork ticks along in swing. */
const workshop = {
    fly: { bpm: 118, swing: 0.22, bars: ['G', 'G', 'C', 'C', 'D7', 'D7', 'G', 'G', 'Em', 'Em', 'A7', 'A7', 'C', 'D7', 'G', 'G'], parts: [
        { i: 'whistle', v: 0.14, rev: 0.35, on: '01', tune: 'D5:4 G5:4 B5:2 D6:2 B5:4 G5:8 D5:8 E5:4 G5:4 C6:2 E6:2 C6:4 G5:12 -:4 A5:4 C6:4 F#5:4 A5:4 D6:6 C6:2 A5:8 B5:4 D6:4 G5:4 B5:4 D5:12 -:4 '
            + 'E5:4 G5:4 B5:4 E6:4 B5:8 G5:8 C#6:4 A5:4 E6:4 C#6:4 A5:12 -:4 G5:4 C6:4 E6:4 G6:4 F#6:4 D6:4 C6:4 A5:4 G5:14 -:2 -:16' },
        { i: 'upright', bass: ['r-----..5-----..', 'r-----..5---3---'], at: 31, v: 0.46 },
        { i: 'uke', chord: '....x-......x-x-', at: 65, v: 0.2, pan: -0.3 },
        { i: 'wood', drum: 'x...o...x...o...', v: 0.12, pan: 0.45, rev: 0.2 },
        { i: 'pizz', arp: ['0...1...2...1...', '0...2...1.2.3...'], at: 60, v: 0.18, pan: 0.25, on: '10' },
        { i: 'brush', drum: '....x..o....x..o', v: 0.12, from: 1 },
        { i: 'hat', drum: ['x.......x.......', 'x.......x...x.x.'], v: 0.07, from: 1, pan: 0.3 },
        { i: 'tuba', bass: 'r--.....5--.....', at: 31, v: 0.24, from: 1 },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.4, from: 2 },
        { i: 'snareSoft', drum: ['....x.......x...', '....x.......x.xx'], v: 0.24, from: 2 },
        { i: 'marimba', arp: '0.1.2.1.0.1.2.3.', at: 67, v: 0.16, from: 2, pan: -0.2 },
    ] },
    boss: { bpm: 140, bars: ['Gm', 'Gm', 'Eb', 'Eb', 'Cm', 'Cm', 'D7', 'D7', 'Gm', 'Gm', 'F', 'F', 'Eb', 'Eb', 'D7', 'D7'], parts: [
        { i: 'tuba', bass: 'r---5---r---5---', at: 31, v: 0.46 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X.x.x...'], v: 0.5, rev: 0.25 },
        { i: 'hatOpen', drum: '....X.......X...', v: 0.14, rev: 0.4, pan: 0.35 },
        { i: 'wood', drum: 'x.oox.oox.oox.oo', v: 0.14, pan: -0.4 },
        { i: 'pizz', arp: ['0.1.2.1.3.2.1.2.', '0.1.2.1.0.1.2.3.'], at: 62, v: 0.32, rev: 0.2 },
        { i: 'strings', v: 0.26, rev: 0.3, on: '01', tune: 'G5:4 D5:4 G5:4 Bb5:4 D6:8 Bb5:8 Bb5:4 G5:4 Eb5:4 G5:4 Bb5:16 C6:4 G5:4 C6:4 Eb6:4 C6:8 G5:8 F#5:4 A5:4 C6:4 D6:4 F#5:12 -:4 '
            + 'D6:4 Bb5:4 G5:4 Bb5:4 D6:16 C6:4 A5:4 F5:4 A5:4 C6:16 Bb5:4 G5:4 Eb5:4 G5:4 Bb5:8 Eb6:8 D6:4 C6:4 A5:4 F#5:4 D5:12 -:4' },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.5, from: 2 },
        { i: 'snareSoft', drum: ['..x...x...x...x.', '..x...x...x.xxxx'], v: 0.24, from: 2 },
        { i: 'brass', bass: ['r-----------....', '................'], at: 43, v: 0.28, from: 2, rev: 0.3 },
    ] },
    win: { bpm: 118, bars: ['C', 'D7', 'G', 'G'], parts: [
        { i: 'whistle', v: 0.18, rev: 0.4, tune: 'E5:4 G5:4 C6:4 E6:4 F#6:4 D6:4 A6:8 G6:28 -:4' },
        { i: 'uke', chord: ['x-x-x-x-x-x-x-x-', 'x-x-x-x-x-x-x-x-', 'x---------------', '................'], at: 65, v: 0.26 },
        { i: 'tuba', bass: ['r---5---r---5---', 'r---5---r---5---', 'r---------------', '................'], at: 31, v: 0.4 },
        { i: 'snareSoft', drum: ['....x.......x...', '....x...x.x.xxxx', 'X...............', '................'], v: 0.26 },
    ] },
};

/** Grandma's kitchen: a Sunday-morning polka between the pots. */
const kitchen = {
    fly: { bpm: 120, bars: ['F', 'F', 'C7', 'C7', 'Gm', 'C7', 'F', 'F', 'Bb', 'Bb', 'F', 'Dm', 'Gm', 'C7', 'F', 'F'], parts: [
        { i: 'marimba', v: 0.34, rev: 0.2, on: '01', tune: 'C5:4 F5:2 A5:2 C6:4 A5:4 F5:4 A5:4 C5:8 E5:4 G5:2 Bb5:2 C6:4 Bb5:4 G5:12 -:4 Bb5:4 D6:2 Bb5:2 G5:4 D5:4 E5:4 G5:4 C6:4 Bb5:4 A5:4 C6:4 F5:8 F5:12 -:4 '
            + 'D6:4 Bb5:4 F5:4 Bb5:4 D6:8 Bb5:8 C6:4 A5:4 F5:4 A5:4 A5:4 F5:4 D5:8 Bb5:4 G5:4 D5:4 G5:4 G5:4 E5:4 C5:4 E5:4 F5:14 -:2 -:16' },
        { i: 'uke', chord: '..x-..x-..x-..x-', at: 65, v: 0.2, pan: -0.3 },
        { i: 'tuba', bass: ['r--...5--...r--.', 'r--...5--...3--.'], at: 33, v: 0.3 },
        { i: 'toyPiano', arp: ['................', '........4.3.2.1.'], at: 70, v: 0.16, pan: 0.35, rev: 0.3 },
        { i: 'brush', drum: '..x...x...x...x.', v: 0.12 },
        { i: 'wood', drum: ['x.....x.....x...', 'x.....x...x.x.x.'], v: 0.11, from: 1, pan: 0.45 },
        { i: 'kickSoft', drum: 'X.......X.......', v: 0.42, from: 1 },
        { i: 'pizz', arp: '0.1.2.1.0.1.2.1.', at: 62, v: 0.17, from: 1, pan: 0.2 },
        { i: 'snareSoft', drum: ['..x...x...x...x.', '..x...x...x.xxxx'], v: 0.2, from: 2 },
        { i: 'bubble', drum: ['x..x....x.......', '..x...x...x..x..'], v: 0.18, from: 2, rev: 0.4 },
        { i: 'strings', arp: '0.0.0.0.1.1.1.1.', at: 65, v: 0.14, from: 2 },
    ] },
    boss: { bpm: 152, bars: ['Dm', 'Dm', 'A7', 'A7', 'Dm', 'Dm', 'Gm', 'Gm', 'Bb', 'Bb', 'Gm', 'Gm', 'A7', 'A7', 'Dm', 'Dm'], parts: [ // the mixer turns: everything goes round and round
        { i: 'bass', bass: 'r.r.r.r.r.r.r.r.', at: 33, v: 0.34 },
        { i: 'pizz', arp: ['0.1.2.3.2.1.0.1.', '0.1.2.3.4.3.2.1.'], at: 57, v: 0.3, rev: 0.2 },
        { i: 'tuba', bass: ['r-----..r-----..', 'r-----..5---3---'], at: 33, v: 0.36 },
        { i: 'taiko', drum: ['X.....x.X.....x.', 'X.....x.X.x.x.x.'], v: 0.46, rev: 0.2 },
        { i: 'wood', drum: 'xoxoxoxoxoxoxoxo', v: 0.13, pan: 0.35 },
        { i: 'marimba', v: 0.34, rev: 0.25, on: '01', tune: 'D5:2 F5:2 A5:2 D6:2 A5:4 F5:4 D6:8 A5:8 C#6:2 A5:2 G5:2 E5:2 C#5:4 E5:4 A5:16 F5:2 A5:2 D6:2 F6:2 D6:4 A5:4 F6:8 D6:8 Bb5:4 D6:4 G6:4 D6:4 Bb5:8 G5:8 '
            + 'D6:4 Bb5:4 F5:4 Bb5:4 D6:8 F6:8 G6:4 D6:4 Bb5:4 G5:4 D6:16 C#6:4 E6:4 G6:4 E6:4 C#6:8 A5:8 D6:4 A5:4 F5:4 A5:4 D5:12 -:4' },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.5, from: 2 },
        { i: 'snare', drum: ['....X.......X...', '....X.......X.xx'], v: 0.3, from: 2, rev: 0.15 },
        { i: 'strings', arp: '0101010101010101', at: 62, v: 0.2, from: 2 },
    ] },
    win: { bpm: 120, bars: ['Bb', 'C7', 'F', 'F'], parts: [
        { i: 'marimba', v: 0.4, rev: 0.25, tune: 'D5:2 F5:2 Bb5:4 D6:8 E5:2 G5:2 C6:4 E6:8 F6:4 C6:4 A5:4 C6:4 F6:12 -:4' },
        { i: 'uke', chord: ['..x-..x-..x-..x-', '..x-..x-x-x-x-x-', 'x---------------', '................'], at: 65, v: 0.26 },
        { i: 'tuba', bass: ['r---5---r---5---', 'r---5---r---5---', 'r---------------', '................'], at: 33, v: 0.36 },
        { i: 'snareSoft', drum: ['..x...x...x...x.', '..x...x.x.x.xxxx', 'X...............', '................'], v: 0.24 },
    ] },
};

/** The tree house: a scouts' march at sunset. */
const treehouse = {
    fly: { bpm: 108, swing: 0.12, bars: ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'A', 'Bm', 'F#m', 'G', 'D', 'Em', 'A', 'D', 'D'], parts: [
        { i: 'uke', chord: ['x---..x-x-x-..x-', 'x---..x-x-..x-x-'], at: 64, v: 0.22, pan: -0.3 },
        { i: 'uke', arp: '0.1.2.1.3.1.2.1.', at: 60, v: 0.15, pan: 0.35, rev: 0.2 },
        { i: 'upright', bass: ['r-----..5---r---', 'r-----..5-..3-5-'], at: 33, v: 0.44 },
        { i: 'whistle', v: 0.15, rev: 0.45, dly: 0.2, on: '01', tune: 'A5:6 D6:2 F#6:4 D6:4 E6:6 C#6:2 A5:8 B5:6 D6:2 F#6:4 D6:4 B5:12 -:4 A5:6 D6:2 F#6:4 A6:4 E6:12 C#6:4 D6:6 B5:2 G5:4 B5:4 C#6:12 -:4 '
            + 'D6:6 B5:2 F#5:4 B5:4 C#6:6 A5:2 F#5:8 G5:4 B5:4 D6:4 G6:4 F#6:12 -:4 E6:6 B5:2 G5:4 B5:4 C#6:4 E6:4 A5:4 C#6:4 D6:14 -:2 -:16' },
        { i: 'shaker', drum: 'o.o.x.o.o.o.x.o.', v: 0.1, pan: 0.3 },
        { i: 'snareSoft', drum: ['x..xx.x.x..xx.x.', 'x..xx.x.x.xxxxxx'], v: 0.12, from: 1, rev: 0.3 },
        { i: 'kickSoft', drum: 'X.......X.......', v: 0.45, from: 1 },
        { i: 'conga', drum: ['......x.......x.', '......x.....x.xx'], v: 0.2, from: 1, pan: -0.2 },
        { i: 'taiko', drum: ['X.......X.......', 'X.......X...x.x.'], v: 0.34, from: 2, rev: 0.3 },
        { i: 'strings', arp: '0.0.1.1.2.2.1.1.', at: 62, v: 0.16, from: 2, rev: 0.2 },
        { i: 'clap', drum: '....x.......x...', v: 0.18, from: 2, rev: 0.2 },
    ] },
    boss: { bpm: 158, swing: 0.1, bars: ['Bm', 'Bm', 'Em', 'Em', 'F#7', 'F#7', 'Bm', 'Bm', 'G', 'G', 'D', 'D', 'Em', 'Em', 'F#7', 'F#7'], parts: [ // a thief on tiptoe
        { i: 'pizz', arp: ['0...2...1...2.1.', '0...2...1.2.3.2.'], at: 59, v: 0.34, rev: 0.2 },
        { i: 'upright', bass: ['r---5---r---5---', 'r---5---r-3-5---'], at: 33, v: 0.48 },
        { i: 'uke', chord: '....x-......x-..', at: 66, v: 0.22, pan: 0.35 },
        { i: 'conga', drum: ['x..o..x.x..o..x.', 'x..o..x.x.x.x.xx'], v: 0.28, pan: -0.25 },
        { i: 'shaker', drum: 'xoxoxoxoxoxoxoxo', v: 0.11, pan: 0.3 },
        { i: 'whistle', v: 0.16, rev: 0.3, on: '01', tune: 'F#5:4 B5:4 D6:2 C#6:2 B5:4 F#6:8 D6:8 E6:4 B5:4 G5:2 B5:2 E6:4 G6:8 E6:8 C#6:4 A#5:4 F#5:4 A#5:4 E6:8 C#6:8 D6:4 B5:4 F#5:4 B5:4 B5:12 -:4 '
            + 'G5:4 B5:4 D6:4 G6:4 D6:16 F#6:4 D6:4 A5:4 D6:4 F#6:16 G6:4 E6:4 B5:4 E6:4 G6:8 E6:8 F#6:4 C#6:4 A#5:4 C#6:4 F#5:12 -:4' },
        { i: 'taiko', drum: 'X.......X.......', v: 0.44, rev: 0.3 },
        { i: 'kick', drum: 'X...X...X...X...', v: 0.48, from: 2 },
        { i: 'snareSoft', drum: ['x..xx.x.x..xx.x.', 'x..xx.x.x.xxxxxx'], v: 0.22, from: 2 },
        { i: 'strings', arp: '0.0.1.0.2.0.1.0.', at: 59, v: 0.24, from: 2, rev: 0.2 },
    ] },
    win: { bpm: 108, bars: ['G', 'A', 'D', 'D'], parts: [
        { i: 'whistle', v: 0.19, rev: 0.45, tune: 'D6:6 B5:2 G6:8 E6:6 C#6:2 A6:8 F#6:4 A6:4 D6:20 -:4' },
        { i: 'uke', chord: ['x-x-x-x-x-x-x-x-', 'x-x-x-x-x-x-x-x-', 'x---------------', '................'], at: 64, v: 0.27 },
        { i: 'upright', bass: ['r-------5-------', 'r-------5-------', 'r---------------', '................'], at: 33, v: 0.45 },
        { i: 'snareSoft', drum: ['x..xx.x.x..xx.x.', 'x..xx.x.xxxxxxxx', 'X...............', '................'], v: 0.22, rev: 0.3 },
    ] },
};

/** The classroom: the bell has gone, and somebody runs along the desks. Its boss is the whole world: slow and huge. */
const classroom = {
    fly: { bpm: 132, bars: ['C', 'Am', 'Dm', 'G7', 'C', 'Am', 'Dm', 'G7', 'F', 'F', 'C', 'Am', 'Dm', 'G7', 'C', 'C'], parts: [
        { i: 'toyPiano', v: 0.3, rev: 0.25, on: '01', tune: 'G5:2 E5:2 G5:4 C6:4 G5:4 A5:2 E5:2 A5:4 C6:8 D6:2 A5:2 F5:4 A5:4 D6:4 B5:4 G5:4 D5:8 G5:2 E5:2 G5:4 C6:4 E6:4 E6:4 C6:4 A5:8 F5:4 A5:4 D6:4 A5:4 G5:12 -:4 '
            + 'A5:4 C6:4 F6:4 C6:4 A5:8 F5:8 G5:4 C6:4 E6:4 C6:4 A5:4 C6:4 E5:8 D5:4 F5:4 A5:4 D6:4 B5:4 D6:4 G5:4 B5:4 C6:14 -:2 -:16' },
        { i: 'pizz', arp: ['0.2.1.2.0.2.1.2.', '0.2.1.2.3.2.1.2.'], at: 60, v: 0.22, pan: -0.3 },
        { i: 'upright', bass: ['r---5---r---5---', 'r---5---r-3-5---'], at: 36, v: 0.42 },
        { i: 'musicBox', chord: ['x...............', '................'], at: 79, v: 0.16, pan: 0.4, rev: 0.4 },
        { i: 'wood', drum: 'x.x.o.x.x.x.o.x.', v: 0.11, pan: 0.35 },
        { i: 'kickSoft', drum: 'X...X...X...X...', v: 0.36, from: 1 },
        { i: 'clap', drum: '....x.......x...', v: 0.16, from: 1, rev: 0.15 },
        { i: 'marimba', arp: '..2...3...2...4.', at: 67, v: 0.17, from: 1, pan: 0.25 },
        { i: 'snareSoft', drum: ['....x.......x..x', '....x.......xxxx'], v: 0.24, from: 2 },
        { i: 'bass', bass: 'r.r.r.r.r.r.r.o.', at: 33, v: 0.24, from: 2 },
        { i: 'strings', arp: '0.0.0.0.1.1.1.1.', at: 64, v: 0.14, from: 2 },
    ] },
    boss: { bpm: 112, bars: ['Cm', 'Cm', 'G7', 'G7', 'Cm', 'Cm', 'F', 'G7', 'Eb', 'Eb', 'Bb', 'Bb', 'Fm', 'Fm', 'G7', 'G7'], parts: [
        { i: 'brass', bass: ['r---------------', 'r-------5-------'], at: 36, v: 0.4, rev: 0.4 },
        { i: 'sub', bass: 'r---------------', at: 31, v: 0.34 },
        { i: 'choir', chord: 'x---------------', at: 63, v: 0.24, rev: 0.6 },
        { i: 'taiko', drum: ['X.........x.X...', 'X.........x.X.xx'], v: 0.58, rev: 0.4 },
        { i: 'strings', arp: ['0.0.1.1.2.2.1.1.', '0.0.1.1.2.2.3.3.'], at: 55, v: 0.26, rev: 0.3 },
        { i: 'musicBox', v: 0.24, rev: 0.5, dly: 0.3, on: '01', tune: 'G5:8 C6:4 Eb6:4 G6:16 F6:8 D6:4 B5:4 D6:16 Eb6:8 C6:4 G5:4 C6:16 A5:4 C6:4 F6:8 D6:4 B5:4 G5:8 G6:8 Eb6:4 Bb5:4 G5:16 F6:8 D6:4 Bb5:4 F5:16 Ab5:4 C6:4 F6:8 Ab6:16 G6:8 F6:4 D6:4 B5:12 -:4' },
        { i: 'kick', drum: 'X.....X.X.....X.', v: 0.5, from: 2 },
        { i: 'snare', drum: ['........X.......', '........X...X.xx'], v: 0.4, rev: 0.3, from: 2 },
        { i: 'hat', drum: 'x.o.x.o.x.o.x.o.', v: 0.12, from: 2, pan: 0.25 },
    ] },
    win: { bpm: 132, bars: ['F', 'G7', 'C', 'C'], parts: [
        { i: 'toyPiano', v: 0.36, rev: 0.3, tune: 'A5:2 C6:2 F6:4 C6:4 A5:4 B5:2 D6:2 G6:4 D6:4 B5:4 C6:4 E6:4 G6:4 E6:4 C6:12 -:4' },
        { i: 'musicBox', chord: ['x.......x.......', 'x.......x.......', 'x.x.x.x.x.......', '................'], at: 76, v: 0.26, rev: 0.4 },
        { i: 'upright', bass: ['r---5---r---5---', 'r---5---r---5---', 'r---------------', '................'], at: 36, v: 0.45 },
        { i: 'snareSoft', drum: ['....x.......x...', '....x...x.x.xxxx', 'X...............', '................'], v: 0.26 },
    ] },
};

export const SONGS = { cafe, lake, deep, rug, kitchen, treehouse, classroom, fort, garden, planetarium, christmas, islands, workshop, room, sandbox, playground, gamer, bathroom, attic };
/** The song of a Toybox place; a new place without its own borrows the child's room until it has one. */
export const songOf = place => (Object.hasOwn(SONGS, place) ? place : place === 'islands' ? 'islands' : 'room');
