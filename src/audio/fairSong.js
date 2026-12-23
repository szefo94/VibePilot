/**
 * The church fair (toybox/rooms/fair.js), in the format of songs.js, original to the game: a village band on a cart plays an oberek, all
 * oompah and clarinet; for the Devil's Wheel a barrel organ that somebody turns much too fast.
 */
const OBEREK = 'D5:2 G5:2 B5:4 A5:2 G5:2 B5:4 G5:4 D5:4 E5:2 G5:2 C6:4 B5:2 A5:2 B5:6 A5:2 G5:4 D5:2 G5:2 B5:4 D6:4 B5:4 G5:4 E5:4 C6:2 B5:2 A5:4 E5:4 F#5:4 A5:8 '
    + 'G5:2 E5:2 G5:4 C6:4 B5:2 A5:2 G5:4 D5:4 A5:2 B5:2 C6:4 E6:4 D6:4 A5:4 F#5:4 B5:3 B5:3 D6:2 B5:4 C6:4 G5:4 E5:4 F#5:2 G5:2 A5:4 C6:4 G5:8 -:4';
const ORGAN = 'A4:2 C5:2 E5:4 D#5:2 E5:2 C5:4 A4:2 C5:2 E5:4 A5:8 G#5:2 F5:2 E5:4 D5:2 B4:2 G#4:4 E5:6 F5:2 E5:8 A4:2 C5:2 E5:4 D#5:2 E5:2 A5:4 C6:4 B5:2 A5:2 E5:8 F5:4 D5:4 A5:4 F5:4 E5:4 G#5:4 B5:8 '
    + 'C6:6 A5:2 F5:8 G5:4 E5:4 C5:8 D5:4 F5:4 A5:6 G5:2 E5:4 C5:4 A4:8 A5:2 G5:2 F5:4 C5:8 D5:2 E5:2 F5:4 A5:8 G#5:4 F5:2 E5:2 D5:4 B4:4 E5:12 -:4';

export const fair = {
    fly: { bpm: 172, steps: 12, bars: ['G', 'G', 'C', 'G', 'G', 'Em', 'Am', 'D', 'C', 'G', 'Am', 'D', 'G', 'C', 'D', 'G'], parts: [
        { i: 'tuba', bass: ['r---........', '5---........'], at: 31, v: 0.34 },
        { i: 'organ', chord: '....x...x...', at: 58, v: 0.13, pan: -0.2 },
        { i: 'whistle', tune: OBEREK, v: 0.17, rev: 0.3, on: '01', to: 0 },
        { i: 'organ', tune: OBEREK, v: 0.2, rev: 0.2, pan: 0.15, from: 1 },
        { i: 'whistle', tune: OBEREK, v: 0.13, rev: 0.3, on: '01', pan: -0.3, from: 1 },
        { i: 'brush', drum: '....x...x.o.', v: 0.16, pan: 0.25 },
        { i: 'kickSoft', drum: 'X...........', v: 0.36 },
        { i: 'brass', chord: '....x...x...', at: 55, v: 0.12, rev: 0.2, from: 1 },
        { i: 'snare', drum: ['X...x...x...', 'X...x.x.x...', 'X...x...x...', 'X...x.x.xxxx'], v: 0.2, from: 2 },
        { i: 'bell', arp: '0...1...2...', at: 72, v: 0.08, rev: 0.4, on: '01' },
    ] },
    boss: { bpm: 152, bars: ['Am', 'Am', 'E', 'E', 'Am', 'Am', 'Dm', 'E', 'F', 'C', 'Dm', 'Am', 'F', 'Dm', 'E', 'E'], parts: [
        { i: 'tuba', bass: 'r...5...r...5...', at: 33, v: 0.34 },
        { i: 'organ', tune: ORGAN, v: 0.24, rev: 0.25 },
        { i: 'organ', chord: '..x...x...x...x.', at: 57, v: 0.13, pan: -0.25 },
        { i: 'musicBox', arp: '0.1.2.3.2.1.2.1.', at: 72, v: 0.12, pan: 0.3, dly: 0.2 },
        { i: 'kick', drum: 'X.......X.......', v: 0.46 },
        { i: 'snare', drum: ['....x.......x...', '....x.......x.xx'], v: 0.26, rev: 0.2 },
        { i: 'taiko', drum: ['X.....x.X.......', 'X.....x.X...x.x.'], v: 0.34, rev: 0.3, from: 2 },
        { i: 'whistle', tune: ORGAN.replace(/G#4/g, 'G#5'), v: 0.1, rev: 0.3, from: 2 },
        { i: 'hat', drum: '..x...x...x...x.', v: 0.12, pan: 0.25, from: 2 },
    ] },
    win: { bpm: 160, steps: 12, bars: ['G', 'C', 'D', 'G'], parts: [
        { i: 'whistle', v: 0.18, rev: 0.4, tune: 'G5:4 B5:4 D6:4 E6:4 C6:4 G5:4 F#5:4 A5:4 D6:4 G5:8 -:4' },
        { i: 'brass', chord: ['x...x...x...', 'x...x...x...', 'x...x...x...', 'x-------....'], at: 55, v: 0.2, rev: 0.4 },
        { i: 'tuba', bass: ['r---5---5---', 'r---5---5---', 'r---5---5---', 'r-------....'], at: 31, v: 0.36 },
        { i: 'snare', drum: ['X...x...x...', 'X...x...x...', 'X.xxx.xxxxxx', 'X...........'], v: 0.24, rev: 0.25 },
    ] },
};
