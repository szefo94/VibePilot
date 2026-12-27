/**
 * The game's instruments, computed sample by sample: there is no audio file in the game.
 *
 * Pure maths, no Web Audio and no DOM, so the same code runs in the worker (synthWorker.js) and in Node (tests/audio.mjs).
 * render(name, midi) → { rate, data: Float32Array }: one mono note or drum hit, or a seamless loop (engine, wind, surf).
 * An instrument is sampled at a few pitches (`zones`), and the player bends the nearest one to the note it needs.
 *
 *   make(f, rate, n, R)   fills n samples of a note at f Hz; R() is noise −1…1 from the instrument's own fixed stream
 *   seconds, rate         how long the sample is, and how finely it is sampled (dull sounds need less)
 *   zones                 [lowest, highest, step] in MIDI notes; none for drums and loops
 *   ring                  it fades by itself: a note's length does not cut it
 *   loop                  its end runs into its start
 */
const TAU = Math.PI * 2;
export const midiHz = m => 440 * 2 ** ((m - 69) / 12);

function stream(seed) { // mulberry32
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), s | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
}
const hash = text => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

/** A sawtooth or pulse without the harsh aliasing of a plain one (polyBLEP). */
function blep(p, dp) {
    if (p < dp) { const x = p / dp; return x + x - x * x - 1; }
    if (p > 1 - dp) { const x = (p - 1) / dp; return x * x + x + x + 1; }
    return 0;
}
function sawOsc(phase = 0) { let p = phase; return dp => { p += dp; if (p >= 1) p -= 1; return 2 * p - 1 - blep(p, dp); }; }
function pulseOsc(width, phase = 0) {
    let p = phase;
    return dp => { p += dp; if (p >= 1) p -= 1; let q = p + 1 - width; if (q >= 1) q -= 1; return (p < width ? 1 : -1) + blep(p, dp) - blep(q, dp); };
}
/** State-variable filter, stable under fast sweeps: call with (input, cutoff Hz, damping) and read .low .band .high */
function filter(rate) {
    let a = 0, b = 0;
    const me = { low: 0, band: 0, high: 0, run(x, hz, k = 1.4) {
        const g = Math.tan(Math.PI * Math.min(hz, rate * 0.45) / rate), h = 1 / (1 + g * (g + k));
        me.high = (x - (g + k) * a - b) * h; me.band = g * me.high + a; a = g * me.high + me.band; me.low = g * me.band + b; b = g * me.band + me.low;
        return me.low;
    } };
    return me;
}
const attack = (t, s) => (t < s ? t / s : 1);
const fall = (t, perSecond) => Math.exp(-t * perSecond);

// --- Builders shared by several instruments ---
/** A few saws side by side, `spread` apart: strings, pads, leads. `cut(t, f)` is the lowpass. */
const saws = (count, spread, cut, amp, { damp = 1.2, drive = 0, vibrato = 0, sub = 0 } = {}) => (f, rate, n, R) => {
    const osc = Array.from({ length: count }, (_, i) => ({ o: sawOsc((R() + 1) / 2), k: 1 + spread * (count > 1 ? 2 * i / (count - 1) - 1 : 0) })), lp = filter(rate), out = new Float32Array(n);
    for (let i = 0, ph = 0; i < n; i++) {
        const t = i / rate, bend = vibrato ? 1 + vibrato * Math.min(1, Math.max(0, (t - 0.28) * 3)) * Math.sin(TAU * 5.4 * t) : 1;
        let x = 0; for (const { o, k } of osc) x += o(f * k * bend / rate);
        x /= Math.sqrt(count); ph += f / rate;
        if (sub) x += sub * Math.sin(TAU * ph);
        x = lp.run(x, cut(t, f), damp);
        out[i] = (drive ? Math.tanh(x * drive) : x) * amp(t);
    }
    return out;
};
/**
 * A section of an orchestra: `count` players, each with an instrument of his own. They start a little apart, sway at different speeds, and are never quite in tune
 * with each other; `air` is the bow or the breath, `body` the wood or the bell they all sound through: [Hz, level], ….
 */
const players = (count, { spread, cut, amp, vibrato = [0.004, 5], late = 0.03, air = 0.05, body = [], damp = 1.1 }) => (f, rate, n, R) => {
    const all = Array.from({ length: count }, (_, i) => ({ o: sawOsc((R() + 1) / 2), k: 1 + spread * (count > 1 ? 2 * i / (count - 1) - 1 : 0), hz: vibrato[1] * (1 + 0.14 * R()), at: R() * 3, from: late * (R() + 1) / 2 }));
    const lp = filter(rate), hiss = filter(rate), box = body.map(([hz, a]) => ({ hz, a, q: filter(rate) }));
    return Float32Array.from({ length: n }, (_, i) => {
        const t = i / rate, deep = vibrato[0] * Math.min(1, Math.max(0, (t - 0.25) * 2)); let x = 0;
        for (const p of all) if (t >= p.from) x += p.o(f * p.k * (1 + deep * Math.sin(TAU * p.hz * t + p.at)) / rate) * attack(t - p.from, 0.05);
        x = lp.run(x / Math.sqrt(count), cut(t, f), damp); hiss.run(R(), Math.min(5000, f * 5), 0.9); x += air * hiss.band * (0.6 + 0.8 * fall(t, 9));
        let y = x * 0.6; for (const b of box) { b.q.run(x, b.hz, 0.5); y += b.a * b.q.band; } return y * amp(t);
    });
};
/** Struck bars, tines and music boxes: partials [ratio, level, decay per second]. */
const struck = (partials, { hit = 0, tremolo = 0 } = {}) => (f, rate, n, R) => {
    const out = new Float32Array(n), lp = filter(rate);
    for (let i = 0; i < n; i++) {
        const t = i / rate; let x = 0;
        for (const [k, a, d] of partials) if (f * k < rate * 0.45) x += a * Math.sin(TAU * f * k * t) * fall(t, d);
        if (hit) x += hit * lp.run(R(), 2500) * fall(t, 160);
        out[i] = x * attack(t, 0.0015) * (tremolo ? 1 - tremolo * (0.5 + 0.5 * Math.sin(TAU * 5.2 * t)) : 1);
    }
    return out;
};
/** An overdriven guitar through a speaker: `notes` as ratios of f, `amp(t)` before the drive, so it stays fat while it fades. */
const guitar = (notes, drive, bright, amp, vibrato = 0) => (f, rate, n, R) => {
    const osc = notes.flatMap(k => [1, 1.0035].map(d => ({ o: sawOsc((R() + 1) / 2), k: k * d }))), pre = filter(rate), cab = filter(rate), cab2 = filter(rate), low = filter(rate), out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const t = i / rate, bend = vibrato ? 1 + vibrato * Math.min(1, Math.max(0, (t - 0.3) * 3)) * Math.sin(TAU * 5.1 * t) : 1;
        let x = 0; for (const { o, k } of osc) x += o(f * k * bend / rate);
        pre.run(x / Math.sqrt(osc.length), 160, 1.4); // tighten the low end before the drive
        const y = Math.tanh(pre.high * drive * amp(t)), z = cab2.run(cab.run(y, bright, 1.1), bright * 1.25, 1.3);
        low.run(z, 85, 1.4); out[i] = low.high * Math.min(1, amp(t) * 5) * attack(t, 0.003);
    }
    return out;
};
/** Two-operator FM. index(t) is how bright. */
const fm = (ratio, index, amp) => (f, rate, n) => Float32Array.from({ length: n }, (_, i) => { const t = i / rate; return amp(t) * Math.sin(TAU * f * t + index(t) * Math.sin(TAU * f * ratio * t)); });
/** Noise through a filter: hats, shakers, brushes. */
const hiss = (band, hz, damp, amp) => (f, rate, n, R) => { const q = filter(rate); return Float32Array.from({ length: n }, (_, i) => { const t = i / rate; q.run(R(), typeof hz === 'function' ? hz(t) : hz, damp); return q[band] * amp(t); }); };
/** Metal: six clashing squares and noise. */
const metal = (hz, decay, noise) => (f, rate, n, R) => {
    const q = filter(rate), osc = [205, 304, 370, 523, 540, 800].map(h => ({ o: pulseOsc(0.5), h: h * 2.1 }));
    return Float32Array.from({ length: n }, (_, i) => { const t = i / rate; let x = noise * R(); for (const { o, h } of osc) x += o(h / rate) * 0.3; q.run(x, hz, 1.2); return q.high * (0.6 * fall(t, decay) + 0.4 * fall(t, decay * 4)); });
};
/** A drum skin: a sine that drops from f1 to f0. */
const skin = (f0, f1, drop, decay, { noise = 0, noiseHz = 1800, noiseDecay = 40, drive = 1.4 } = {}) => (f, rate, n, R) => {
    const q = filter(rate); let p = 0;
    return Float32Array.from({ length: n }, (_, i) => { const t = i / rate; p += (f0 + (f1 - f0) * fall(t, drop)) / rate; return Math.tanh(drive * (Math.sin(TAU * p) * fall(t, decay) + noise * q.run(R(), noiseHz) * fall(t, noiseDecay))); });
};
/** A plucked string (Karplus–Strong). */
const plucked = (damp, bright) => (f, rate, n, R) => {
    const len = rate / f - 0.5, size = Math.floor(len), frac = len - size, ring = new Float32Array(size + 1), out = new Float32Array(n), lp = filter(rate);
    for (let i = 0; i < ring.length; i++) ring[i] = lp.run(R(), bright);
    for (let i = 0, at = 0, last = 0; i < n; i++) {
        const a = ring[at], b = ring[(at + 1) % ring.length], x = a + (b - a) * (1 - frac);
        out[i] = x; ring[at] = damp * 0.5 * (x + last); last = x; at = (at + 1) % ring.length;
    }
    return out;
};
/** Several voices at once, each [ratio of f, level, maker]. */
const together = voices => (f, rate, n, R) => { const out = new Float32Array(n); for (const [k, a, make] of voices) make(f * k, rate, n, R).forEach((x, i) => { out[i] += a * x; }); return out; };
/** Breath over a tone that is blown or bowed into being: partials [ratio, level], vibrato [depth, Hz, from second]. */
const blown = (partials, rise, breath, [deep, hz, from], scoop = 0) => (f, rate, n, R) => {
    const q = filter(rate); let p = 0;
    return Float32Array.from({ length: n }, (_, i) => {
        const t = i / rate; p += f * (1 - scoop * fall(t, 30)) * (1 + deep * Math.min(1, Math.max(0, t - from) * 3) * Math.sin(TAU * hz * t)) / rate;
        let x = 0; for (const [k, a] of partials) if (f * k < rate * 0.45) x += a * Math.sin(TAU * k * p);
        if (breath) { q.run(R(), f * 2, 0.5); x += breath * q.band * (0.5 + fall(t, 12)); }
        return x * attack(t, rise);
    });
};
/** Air bubbles: [start, Hz, level], each a chirp upwards. */
const bubbles = list => (f, rate, n) => { const out = new Float32Array(n); for (const [at, hz, a] of list) for (let i = Math.floor(at * rate), p = 0; i < n; i++) { const t = i / rate - at; if (t > 0.25) break; p += hz * (1 + 7 * t) / rate; out[i] += a * Math.sin(TAU * p) * attack(t, 0.008) * fall(t, 22); } return out; };
/** Endless noise, shaped by `shape(noise, t, rate)`; render() joins its ends. */
const bed = shape => (f, rate, n, R) => { const run = shape(rate); return Float32Array.from({ length: n }, (_, i) => run(R, i / rate)); };

const held = (a, level, d) => t => attack(t, a) * (level + (1 - level) * fall(t, d));
export const INSTRUMENTS = {
    // --- Drums ---
    kick: { seconds: 0.4, make: skin(47, 190, 34, 8, { noise: 0.5, noiseHz: 3500, noiseDecay: 220, drive: 1.8 }) },
    kickSoft: { seconds: 0.3, make: skin(52, 120, 40, 13, { drive: 1.1 }) },
    snare: { seconds: 0.42, make: (f, rate, n, R) => { // the gated snare of the eighties: a wall of noise, cut off dead
        const q = filter(rate), body = skin(178, 330, 45, 17)(f, rate, n, R);
        return body.map((x, i) => { const t = i / rate, gate = t < 0.2 ? 0.42 + 0.58 * fall(t, 22) : 0.42 * fall(t - 0.2, 60); q.run(R(), 900, 1.2); return Math.tanh(0.9 * x + 1.1 * q.high * gate); });
    } },
    fieldDrum: { seconds: 0.36, make: (f, rate, n, R) => { // the side drum of a marching band: a tight skin, and wires that rattle on
        const q = filter(rate), w = filter(rate);
        return Float32Array.from({ length: n }, (_, i) => { const t = i / rate, r = R(); q.run(r, 1700, 1.1); w.run(r, 5200, 1.2); return Math.tanh(1.3 * (0.7 * Math.sin(TAU * (182 + 60 * fall(t, 60)) * t) * fall(t, 26) + 1.1 * q.band * fall(t, 30) + 0.8 * w.band * fall(t, 13))); });
    } },
    snareSoft: { seconds: 0.22, make: (f, rate, n, R) => { const q = filter(rate); return Float32Array.from({ length: n }, (_, i) => { const t = i / rate; q.run(R(), 2600, 1); return 0.7 * q.band * fall(t, 24) + 0.5 * Math.sin(TAU * 200 * t) * fall(t, 38); }); } },
    clap: { seconds: 0.3, make: hiss('band', 1350, 0.6, t => (t < 0.03 ? fall(t % 0.011, 190) : fall(t - 0.03, 19))) },
    hat: { seconds: 0.09, make: metal(7600, 52, 1.4) },
    hatOpen: { seconds: 0.4, make: metal(7000, 9, 1.4) },
    crash: { seconds: 2, make: metal(4200, 2.4, 2.4) },
    tom: { seconds: 0.5, make: skin(88, 200, 13, 7.5, { noise: 0.5, noiseDecay: 14, drive: 1.6 }) },
    taiko: { seconds: 0.9, make: skin(54, 118, 22, 5, { noise: 0.9, noiseHz: 700, noiseDecay: 26, drive: 2.1 }) },
    shaker: { seconds: 0.12, make: hiss('high', 5600, 1.1, t => attack(t, 0.028) * fall(Math.max(0, t - 0.028), 46)) },
    brush: { seconds: 0.28, make: hiss('band', 3800, 1.4, t => attack(t, 0.03) * fall(t, 13)) },
    wood: { seconds: 0.12, make: struck([[1, 1, 48], [1.52, 0.6, 60]].map(([k, a, d]) => [k * 880 / 440, a, d]), { hit: 0.4 }) },
    conga: { seconds: 0.35, make: skin(205, 262, 60, 13, { noise: 0.4, noiseHz: 2200, noiseDecay: 90, drive: 1.1 }) },
    bubble: { seconds: 0.16, make: (f, rate, n) => { let p = 0; return Float32Array.from({ length: n }, (_, i) => { const t = i / rate; p += (420 + 5200 * t) / rate; return Math.sin(TAU * p) * attack(t, 0.006) * fall(t, 24); }); } },
    gurgle: { seconds: 1.3, make: bubbles([[0, 240, 1], [0.13, 330, 0.8], [0.22, 290, 0.6], [0.41, 460, 0.7], [0.5, 380, 0.5], [0.68, 560, 0.5], [0.83, 700, 0.35], [0.98, 620, 0.25]]) },
    // The goblet drum of the Middle East: `dum` in the middle of the skin, `tek` on its rim; and the jingles of the riq
    dum: { seconds: 0.55, make: skin(88, 142, 40, 8.5, { noise: 0.35, noiseHz: 900, noiseDecay: 70, drive: 1.3 }) },
    tek: { seconds: 0.2, make: (f, rate, n, R) => { const q = filter(rate); return Float32Array.from({ length: n }, (_, i) => { const t = i / rate; q.run(R(), 2900, 0.5); return 0.8 * q.band * fall(t, 75) + (0.5 * Math.sin(TAU * 690 * t) + 0.35 * Math.sin(TAU * 1130 * t)) * fall(t, 42); }); } },
    riq: { seconds: 0.3, make: (f, rate, n, R) => { const q = filter(rate); return Float32Array.from({ length: n }, (_, i) => { const t = i / rate; q.run(R(), 6800, 0.7); let x = q.band; for (const hz of [5230, 6470, 7910, 9350]) x += 0.22 * Math.sin(TAU * hz * t); return x * attack(t, 0.004) * (0.6 * fall(t, 34) + 0.4 * fall(t, 13)); }); } },
    // --- Basses ---
    bass: { zones: [28, 56, 4], seconds: 1.1, make: saws(2, 0.003, (t, f) => 240 + f * 2 + 2300 * fall(t, 9), held(0.004, 0.55, 3), { damp: 0.8, sub: 0.7, drive: 1.5 }) },
    sub: { zones: [26, 50, 6], seconds: 4.4, rate: 22050, make: saws(2, 0.002, (t, f) => 170 + f, t => attack(t, 0.03), { sub: 1 }) },
    upright: { zones: [28, 55, 5], seconds: 1.3, rate: 22050, ring: true, make: struck([[1, 1, 2.6], [2, 0.5, 5], [3, 0.22, 9], [4.02, 0.1, 14]], { hit: 0.5 }) },
    tuba: { zones: [28, 55, 5], seconds: 0.8, rate: 22050, make: saws(2, 0.002, (t, f) => f * 3 + 500 * fall(t, 7), held(0.022, 0.5, 6), { damp: 1, sub: 0.5 }) },
    chipBass: { zones: [28, 55, 5], seconds: 0.8, make: (f, rate, n) => Float32Array.from({ length: n }, (_, i) => { const t = i / rate, p = (f * t) % 1; return Math.round((4 * Math.abs(p - 0.5) - 1) * 7) / 7 * held(0.002, 0.7, 5)(t); }) },
    // --- Held sounds ---
    pad: { zones: [45, 77, 4], seconds: 4.6, rate: 24000, make: saws(6, 0.008, (t, f) => 500 + f * 1.4 + 700 * Math.sin(Math.min(1, t / 2.6) * Math.PI / 2), t => attack(t, 0.4), { damp: 1.5 }) },
    choir: { zones: [45, 77, 4], seconds: 4.2, rate: 24000, make: (f, rate, n, R) => {
        const raw = saws(5, 0.007, () => 5000, t => attack(t, 0.22), { vibrato: 0.004 })(f, rate, n, R), q = [[680, 1], [1120, 0.6], [2650, 0.25]].map(([hz, a]) => ({ v: filter(rate), hz, a }));
        return raw.map(x => q.reduce((sum, { v, hz, a }) => { v.run(x, hz, 0.22); return sum + a * v.band * 0.4; }, 0));
    } },
    soprano: { zones: [59, 88, 4], seconds: 3.6, rate: 32000, make: (f, rate, n, R) => { // one voice on "ah"
        const raw = saws(2, 0.0015, () => 6000, t => attack(t, 0.16), { vibrato: 0.011 })(f, rate, n, R), body = filter(rate), q = [[850, 0.9], [1250, 0.6], [2900, 0.3]].map(([hz, a]) => ({ v: filter(rate), hz, a }));
        return raw.map(x => q.reduce((sum, { v, hz, a }) => { v.run(x, hz, 0.35); return sum + a * v.band * 0.4; }, 0.8 * body.run(x, f * 1.3, 1)));
    } },
    horn: { zones: [38, 82, 4], seconds: 3.6, make: saws(3, 0.0025, (t, f) => f * 1.4 + 900 * attack(t, 0.14) * (0.5 + 0.5 * fall(t, 1.8)), held(0.07, 0.8, 1.5), { damp: 1.3, drive: 1.1 }) },
    bows: { zones: [36, 72, 4], seconds: 4.6, rate: 24000, make: saws(5, 0.005, (t, f) => 700 + f * 3.6 * (0.6 + 0.4 * attack(t, 0.5)), t => attack(t, 0.26) * (0.86 + 0.14 * Math.sin(TAU * 0.31 * t)), { vibrato: 0.003, damp: 1 }) }, // many bows, drawn slowly
    // An orchestra: many players each, slow to speak (`players`)
    cellos: { zones: [33, 69, 4], seconds: 4.6, rate: 24000, make: players(7, { spread: 0.0045, cut: (t, f) => 1500 + f * 4.5 * (0.6 + 0.4 * attack(t, 0.6)), amp: t => attack(t, 0.2) * (0.8 + 0.2 * attack(t, 1.4)), vibrato: [0.0045, 5.1], air: 0.07, body: [[230, 0.45], [480, 0.35], [1150, 0.2]] }) },
    violins: { zones: [55, 91, 4], seconds: 4.2, rate: 32000, make: players(9, { spread: 0.005, cut: (t, f) => 2200 + f * 3 * (0.6 + 0.4 * attack(t, 0.4)), amp: t => attack(t, 0.13) * (0.82 + 0.18 * attack(t, 1)), vibrato: [0.007, 5.7], air: 0.06, body: [[480, 0.3], [1100, 0.3], [2700, 0.25]] }) },
    trombones: { zones: [33, 69, 4], seconds: 4.2, rate: 24000, make: players(4, { spread: 0.0025, cut: (t, f) => f * 2 + 2300 * attack(t, 0.12) * (0.55 + 0.45 * fall(t, 1.6)), amp: held(0.075, 0.82, 1.2), vibrato: [0.0015, 4.6], late: 0.018, air: 0.03, body: [[380, 0.4], [820, 0.3]] }) },
    trumpets: { zones: [50, 82, 4], seconds: 3.6, rate: 32000, make: players(3, { spread: 0.002, cut: (t, f) => f * 2 + 2600 * attack(t, 0.07) * (0.6 + 0.4 * fall(t, 2)), amp: held(0.04, 0.82, 1.5), vibrato: [0.003, 5.2], late: 0.014, air: 0.03, body: [[1200, 0.35], [2300, 0.2]] }) },
    timpani: { zones: [36, 57, 3], seconds: 2.2, rate: 24000, ring: true, make: struck([[1, 1, 2.1], [1.5, 0.55, 2.8], [1.99, 0.35, 3.6], [2.44, 0.2, 5], [0.5, 0.18, 9]], { hit: 0.5 }) },
    warDrum: { seconds: 1.9, rate: 24000, make: skin(47, 82, 16, 2.6, { noise: 0.55, noiseHz: 240, noiseDecay: 9, drive: 1.3 }) }, // the great drum, felt more than heard
    strings: { zones: [45, 89, 4], seconds: 0.5, make: saws(5, 0.006, (t, f) => 1500 + f * 2, t => attack(t, 0.014) * fall(Math.max(0, t - 0.05), 7)) },
    brass: { zones: [33, 77, 4], seconds: 3.2, make: saws(4, 0.004, (t, f) => f * 1.5 + 2600 * attack(t, 0.09) * (0.45 + 0.55 * fall(t, 2.2)), held(0.03, 0.75, 2), { drive: 1.7, damp: 1 }) },
    lead: { zones: [57, 93, 4], seconds: 2.6, make: saws(3, 0.004, (t, f) => 1700 + f * 2, held(0.012, 0.8, 2), { vibrato: 0.006, damp: 1 }) },
    guitarLead: { zones: [57, 93, 4], seconds: 2.8, make: guitar([1], 5, 3300, held(0.004, 0.7, 1.4), 0.007) },
    guitar: { zones: [33, 57, 3], seconds: 2.6, make: guitar([1, 1.4983, 2], 5.5, 3000, t => 0.25 + 0.75 * fall(t, 1.3)) },
    guitarMute: { zones: [33, 57, 3], seconds: 0.24, make: guitar([1, 1.4983], 5, 1500, t => fall(t, 17)) },
    ney: { zones: [60, 88, 4], seconds: 2.6, make: blown([[1, 1], [2, 0.34], [3, 0.2], [4, 0.05]], 0.06, 0.5, [0.009, 5, 0.22], 0.05) }, // a reed flute
    violin: { zones: [55, 91, 4], seconds: 2.8, make: saws(2, 0.0012, (t, f) => 1500 + f * 1.6, held(0.07, 0.85, 2), { vibrato: 0.0075, damp: 0.8 }) },
    theremin: { zones: [57, 91, 5], seconds: 3.4, make: blown([[1, 1], [2, 0.22], [3, 0.07]], 0.14, 0, [0.013, 5.3, 0.12], 0.06) },
    organ: { zones: [36, 88, 4], seconds: 4.2, rate: 32000, make: together([[1, 1, blown([[1, 1], [2, 0.7], [3, 0.35], [4, 0.45], [6, 0.2], [8, 0.22]], 0.025, 0.12, [0, 1, 9])], [1.003, 0.6, blown([[1, 1], [2, 0.5], [4, 0.3]], 0.05, 0, [0, 1, 9])]]) },
    nebula: { zones: [38, 74, 4], seconds: 6.5, rate: 22050, make: saws(7, 0.011, (t, f) => 260 + f * 1.1 + 900 * Math.sin(Math.min(1, t / 5) * Math.PI) ** 2, t => attack(t, 1.3), { damp: 1.2, sub: 0.5 }) }, // a pad that opens and closes like a slow breath
    glass: { zones: [57, 93, 4], seconds: 5, rate: 32000, make: together([[1, 1, blown([[1, 1], [2, 0.12], [3.01, 0.05]], 0.24, 0.03, [0.002, 4, 0.5])], [1.004, 0.7, blown([[1, 1], [2, 0.06]], 0.4, 0, [0, 1, 9])]]) }, // a wet finger round a rim
    whistle: { zones: [67, 96, 5], seconds: 2, make: (f, rate, n, R) => { const q = filter(rate); let p = 0; return Float32Array.from({ length: n }, (_, i) => { const t = i / rate; p += f * (1 - 0.05 * fall(t, 40)) * (1 + 0.006 * attack(t, 0.35) * Math.sin(TAU * 5.6 * t)) / rate; q.run(R(), f, 0.12); return attack(t, 0.035) * (Math.sin(TAU * p) + 0.09 * Math.sin(2 * TAU * p) + 0.05 * q.band); }); } },
    chip: { zones: [52, 96, 6], seconds: 1, make: (f, rate, n) => { const o = pulseOsc(0.25); return Float32Array.from({ length: n }, (_, i) => { const t = i / rate; return o(f * (1 + 0.005 * attack(t, 0.25) * Math.sin(TAU * 6 * t)) / rate) * Math.ceil(15 * held(0.002, 0.4, 5)(t)) / 15; }); } },
    chipLead: { zones: [57, 96, 5], seconds: 1.6, make: (f, rate, n) => { const o = pulseOsc(0.5); return Float32Array.from({ length: n }, (_, i) => { const t = i / rate; return o(f * (1 + 0.008 * Math.min(1, Math.max(0, t - 0.15) * 5) * Math.sin(TAU * 6 * t)) / rate) * held(0.002, 0.65, 3)(t); }); } },
    // --- Struck and plucked ---
    keys: { zones: [48, 88, 5], seconds: 2.2, ring: true, make: (f, rate, n) => { const body = fm(1, t => 0.9 * fall(t, 3), t => attack(t, 0.002) * fall(t, 2.1))(f, rate, n), tine = fm(14, t => 0.6 * fall(t, 14), t => 0.22 * fall(t, 9))(f, rate, n); return body.map((x, i) => x + tine[i]); } },
    bell: { zones: [60, 96, 5], seconds: 2.8, ring: true, make: fm(3.5, t => 2.2 * fall(t, 3.2), t => attack(t, 0.002) * fall(t, 1.9)) },
    musicBox: { zones: [67, 100, 5], seconds: 1.8, ring: true, make: struck([[1, 1, 2.8], [2.99, 0.28, 6], [5.42, 0.16, 12], [8.8, 0.07, 26]], { hit: 0.25 }) },
    toyPiano: { zones: [55, 96, 5], seconds: 1.1, ring: true, make: struck([[1, 1, 5], [2.74, 0.5, 8], [5.35, 0.22, 15], [0.5, 0.12, 7]], { hit: 0.6 }) },
    marimba: { zones: [45, 93, 5], seconds: 0.8, ring: true, make: struck([[1, 1, 7], [3.93, 0.3, 19], [9.6, 0.1, 46]], { hit: 0.35 }) },
    vibes: { zones: [52, 92, 5], seconds: 2.4, ring: true, make: struck([[1, 1, 1.7], [3.98, 0.16, 5], [9.9, 0.05, 20]], { tremolo: 0.35 }) },
    oud: { zones: [40, 84, 4], seconds: 1.5, ring: true, make: together([[1, 1, plucked(0.99, 2600)], [1.0022, 0.8, plucked(0.988, 1900)]]) }, // strings in pairs
    harp: { zones: [45, 88, 4], seconds: 2.4, ring: true, make: plucked(0.998, 1900) },
    harpsichord: { zones: [40, 90, 5], seconds: 1.5, ring: true, make: together([[1, 1, plucked(0.995, 9000)], [2.002, 0.4, plucked(0.992, 9000)]]) },
    sonar: { zones: [62, 86, 6], seconds: 3.6, rate: 24000, ring: true, make: (f, rate, n) => Float32Array.from({ length: n }, (_, i) => { const t = i / rate; let x = 0; for (const [at, a] of [[0, 1], [0.62, 0.24], [1.24, 0.08]]) if (t > at) x += a * Math.sin(TAU * f * (t - at)) * attack(t - at, 0.012) * (0.75 * fall(t - at, 6) + 0.25 * fall(t - at, 1.5)); return x; }) }, // a ping, and what comes back of it
    uke: { zones: [55, 84, 3], seconds: 1.1, ring: true, make: plucked(0.993, 3200) },
    pizz: { zones: [45, 84, 4], seconds: 0.5, ring: true, make: plucked(0.965, 2200) },
    // --- Beds: seamless loops for the engine (engine.js) and for places (ambience.js) ---
    turbine: { seconds: 2, loop: true, make: (f, rate, n) => Float32Array.from({ length: n }, (_, i) => { const t = i / rate; let x = 0; for (const [hz, a, w] of [[660, 1, 1.5], [664.5, 0.8, 0], [1327, 0.55, 2], [1991, 0.4, 3], [2650, 0.22, 0.5], [3318, 0.16, 2.5]]) x += a * Math.sin(TAU * hz * t) * (1 - 0.25 * (1 + Math.sin(TAU * w * t)) / 2); return x; }) },
    roar: { seconds: 3.5, loop: true, rate: 32000, make: bed(rate => { const a = filter(rate), b = filter(rate), slow = filter(rate); return R => { const w = R(), rumble = a.run(w, 170, 0.7), body = b.run(w, 750, 1.2), grit = 1 + 9 * slow.run(R(), 26, 1.2); return (2.6 * rumble + 0.8 * body) * grit; }; }) },
    wind: { seconds: 4, loop: true, rate: 32000, make: bed(rate => { const a = filter(rate); return (R, t) => { a.run(R(), 800 * (1 + 0.35 * Math.sin(TAU * t / 2) * Math.sin(TAU * t / 4)), 0.8); return a.band; }; }) },
    surf: { seconds: 8, loop: true, rate: 24000, make: bed(rate => { const a = filter(rate), b = filter(rate); return (R, t) => { const w = R(), s = 0.5 - 0.5 * Math.cos(TAU * t / 8), s2 = 0.5 - 0.5 * Math.cos(TAU * (t / 4 + 0.3)); return a.run(w, 260 + 900 * s * s, 1.4) * (0.35 + s * s) + 0.35 * b.run(R(), 1700, 1.4) * s2 * s2 * s2; }; }) },
    crickets: { seconds: 4, loop: true, rate: 24000, make: (f, rate, n) => Float32Array.from({ length: n }, (_, i) => { const t = i / rate; let x = 0; for (const [hz, per, off] of [[4150, 0.8, 0], [4420, 1, 0.37], [3880, 4 / 3, 0.61]]) { const u = (t / per + off) % 1; if (u < 0.34) x += Math.sin(TAU * hz * t) * Math.max(0, Math.sin(TAU * u * per * 26)) * Math.sin(Math.PI * u / 0.34); } return x; }) },
    rain: { seconds: 5, loop: true, rate: 32000, make: bed(rate => { const a = filter(rate), b = filter(rate); let drop = 0; return R => { drop *= 0.9965; if (R() > 0.9985) drop = 1; b.run(R(), 2100, 0.9); return 0.5 * a.run(R(), 3800, 1.4) + 1.1 * b.band * drop; }; }) }, // on roof tiles
    room: { seconds: 4, loop: true, rate: 16000, make: bed(rate => { const a = filter(rate); return (R, t) => a.run(R(), 190, 1.4) + 0.04 * Math.sin(TAU * 100 * t); }) },
    computer: { seconds: 4, loop: true, rate: 24000, make: bed(rate => { const a = filter(rate); return (R, t) => a.run(R(), 620, 1.2) + 0.05 * Math.sin(TAU * 118 * t) + 0.03 * Math.sin(TAU * 236 * t) + 0.012 * Math.sin(TAU * 1180 * t); }) },
};

/** The sampled pitch nearest to a note (0 for what has no pitch). */
export function zoneOf(name, midi) {
    const z = INSTRUMENTS[name].zones;
    return z ? z[0] + z[2] * Math.round((Math.min(z[1], Math.max(z[0], midi)) - z[0]) / z[2]) : 0;
}
const LOUD = 0.25; // every sample is brought to this level (RMS over its loudest 50 ms), so a part's volume means the same for all
export function render(name, midi = 0) {
    const inst = INSTRUMENTS[name], rate = inst.rate ?? 44100, n = Math.floor(inst.seconds * rate), blend = inst.loop && !['turbine', 'crickets'].includes(name) ? Math.floor(rate * 0.25) : 0;
    const raw = inst.make(inst.zones ? midiHz(midi) : 440, rate, n + blend, stream(hash(name) + midi)), data = raw.slice(0, n);
    for (let i = 0; i < blend; i++) { const u = i / blend; data[i] = raw[i] * Math.sqrt(u) + raw[n + i] * Math.sqrt(1 - u); } // the tail past the end is laid over the start
    if (!inst.loop) for (let i = 0, slow = 0; i < n; i++) { slow += (data[i] - slow) * 130 / rate; data[i] -= slow; } // no offset, nothing below 20 Hz: it only eats headroom
    const win = Math.floor(rate * 0.05); let best = 1e-9, peak = 1e-9;
    for (let i = 0; i + win <= n; i += win >> 1) { let e = 0; for (let k = i; k < i + win; k++) e += data[k] * data[k]; best = Math.max(best, e / win); }
    for (const x of data) peak = Math.max(peak, Math.abs(x));
    const gain = Math.min(LOUD / Math.sqrt(best), 0.98 / peak), fade = inst.loop ? 0 : Math.floor(rate * 0.02);
    for (let i = 0; i < n; i++) data[i] *= gain * (n - i < fade ? (n - i) / fade : 1);
    return { rate, data };
}
