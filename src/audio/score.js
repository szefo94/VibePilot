/**
 * Turns a section of songs.js into events by bar: score(section) → { bpm, steps, swing, bars: [[event, …], …] }.
 * An event: { step, len (steps), name, midi, vel, part }. Pure: tests/audio.mjs checks every song through it.
 */
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus4: [0, 5, 7], 5: [0, 7] };
const pitchClass = name => (PC[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? 11 : 0)) % 12;
export function chordOf(name) {
    const [, root, quality] = /^([A-G][#b]?)(.*)$/.exec(name), base = pitchClass(root);
    return { root: base, tones: QUALITY[quality].map(i => (base + i) % 12), third: (base + QUALITY[quality][1]) % 12, fifth: (base + 7) % 12 };
}
export function noteOf(name) { const [, n, octave] = /^([A-G][#b]?)(\d)$/.exec(name); return pitchClass(n) + 12 * (Number(octave) + 1); }
/** The chord's tones around `at`, lowest first: each within half an octave, so chords move little from bar to bar. */
export const voicing = (chord, at) => chord.tones.map(pc => at - 6 + ((pc - (at - 6)) % 12 + 12) % 12).sort((a, b) => a - b);
const above = (pc, at) => at + ((pc - at) % 12 + 12) % 12; // the first note of that name from `at` upwards
const LEVEL = { X: 1, x: 0.72, o: 0.42 };

export function score(section) {
    const steps = section.steps ?? 16, bars = section.bars.map(() => []);
    for (const part of section.parts) {
        const put = (bar, step, len, midi, vel) => bars[bar].push({ step, len, name: part.i, midi, vel: vel * part.v * (section.gain ?? 1) * (section.dyn?.[bar] ?? 1), part });
        if (part.tune) {
            let at = 0;
            for (const word of part.tune.trim().split(/\s+/)) {
                const [note, len] = word.split(':');
                if (note !== '-') put(Math.floor(at / steps), at % steps, Number(len), noteOf(note), at % 8 === 0 ? 1 : 0.88);
                at += Number(len);
            }
            continue;
        }
        const list = [part.drum ?? part.bass ?? part.arp ?? part.chord].flat();
        section.bars.forEach((name, bar) => {
            const chord = chordOf(name), p = list[bar % list.length];
            for (let s = 0; s < steps; s++) {
                const c = p[s];
                if (c === '.' || c === '-') continue;
                let len = 1; while (p[s + len] === '-') len++;
                const accent = s % 4 === 0 ? 1 : 0.85;
                if (part.drum) put(bar, s, 1, 0, LEVEL[c]);
                else if (part.bass) { const root = above(chord.root, part.at); put(bar, s, len, c === 'o' ? root + 12 : c === '5' ? above(chord.fifth, root) : c === '3' ? above(chord.third, root) : root, accent); }
                else { const v = voicing(chord, part.at); if (part.arp) { const k = Number(c); put(bar, s, len, v[k % v.length] + 12 * Math.floor(k / v.length), accent); } else for (const m of v) put(bar, s, len, m, accent / Math.sqrt(v.length)); }
            }
        });
    }
    for (const b of bars) b.sort((x, y) => x.step - y.step);
    return { bpm: section.bpm, steps, swing: section.swing ?? 0, bars };
}
