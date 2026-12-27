/**
 * Plays the songs (songs.js): a sequencer that hands notes to Web Audio a little ahead of time.
 *
 *   const p = createPlayer(context, out);
 *   p.want({ song, section, level })   what should be playing. A section changes at the next bar line, a level at the next
 *                                      half bar; the way into a fight or a boss is marked with a cymbal
 *   p.sting(song, 'win')               a short ending, played once, then what is wanted
 *   p.run(until)                       schedule everything up to that context time
 *   p.key()                            { root, tones } of the chord now, so that pickup sounds can be in tune
 *
 * It works on any BaseAudioContext, so a recording uses exactly what the game plays (tests/audio-browser.mjs).
 */
import { fxRandom, fxRange } from '../core/offSeed.js';
import { sample, want as wantSamples } from './samples.js';
import { chordOf, score } from './score.js';
import { INSTRUMENTS } from './synth.js';
import { SONGS } from './songs.js';

const scores = new Map();
/** A song's section worked out into bars, or null if it has none by that name. */
function scoreOf(song, section) {
    const key = `${song}/${section}`;
    if (!scores.has(key)) scores.set(key, SONGS[song][section] ? score(SONGS[song][section]) : null);
    return scores.get(key);
}
/** Every sample a section needs: [name, midi]. */
export const kit = (song, section) => (scoreOf(song, section)?.bars.flat() ?? []).map(e => [e.name, e.midi]);

/** Two seconds of a soft hall, made once per context. */
function hall(context) {
    const n = Math.floor(context.sampleRate * 2.2), buffer = context.createBuffer(2, n, context.sampleRate);
    for (let c = 0; c < 2; c++) {
        const d = buffer.getChannelData(c); let low = 0;
        for (let i = 0; i < n; i++) { const u = i / n; low += (fxRandom() * 2 - 1 - low) * (0.55 - 0.42 * u); d[i] = low * (1 - u) ** 2.6 * Math.min(1, i / 500); } // darker as it fades
    }
    const node = context.createConvolver(); node.buffer = buffer;
    return node;
}

export function createPlayer(context, out) {
    const gain = (value, to) => { const g = context.createGain(); g.gain.value = value; g.connect(to); return g; };
    const bus = gain(1, out), space = hall(context), rev = gain(1, space);
    const echo = context.createDelay(1.5), dull = context.createBiquadFilter(), dly = gain(1, echo); // each echo is duller than the last
    dull.type = 'lowpass'; dull.frequency.value = 2600;
    space.connect(gain(0.9, bus));
    echo.connect(dull); dull.connect(gain(0.36, echo)); dull.connect(gain(0.55, bus)); dull.connect(gain(0.2, rev));

    const strips = new Map(); // one panner and its sends per place in the mix
    const strip = part => {
        const id = `${part.pan ?? 0}|${part.rev ?? 0}|${part.dly ?? 0}`;
        if (!strips.has(id)) {
            const g = context.createGain(), pan = context.createStereoPanner?.();
            if (pan) { pan.pan.value = part.pan ?? 0; g.connect(pan); pan.connect(bus); } else g.connect(bus);
            if (part.rev) g.connect(gain(part.rev, rev));
            if (part.dly) g.connect(gain(part.dly, dly));
            strips.set(id, g);
        }
        return strips.get(id);
    };
    let wanted = null, now = null, queue = null, bar = 0, step = 0, round = 0, time = 0, level = 0, chord = null, notes = 0;

    function note(e, at, stepS) {
        const s = sample(e.name, e.midi);
        if (!s) return; // not rendered yet: the part joins when it is
        const inst = INSTRUMENTS[e.name], src = context.createBufferSource(), g = context.createGain(), t = at + (inst.zones ? fxRandom() * 0.006 : 0);
        src.buffer = s.buffer; src.playbackRate.value = s.rate;
        g.gain.setValueAtTime(e.vel * fxRange(0.9, 1.04), t);
        const full = s.buffer.duration / s.rate;
        let end = full;
        if (inst.zones && !inst.ring) { // held as long as it is written, then let go
            const hold = Math.min(full - 0.03, e.len * stepS * 0.96), release = Math.min(full - hold, e.part.rel ?? (e.len > 8 ? 0.35 : 0.07));
            if (hold + release < full || e.part.rel) { g.gain.setValueAtTime(e.vel, t + hold); g.gain.linearRampToValueAtTime(0, t + hold + release); end = hold + release; }
        }
        src.connect(g); g.connect(strip(e.part)); src.start(t); src.stop(t + end);
        src.onended = () => g.disconnect();
        notes++;
    }
    const same = (a, b) => a && b && a.song === b.song && a.section === b.section;
    function enter(next, marked) {
        now = { ...next, score: scoreOf(next.song, next.section) }; bar = step = round = 0; level = next.level;
        echo.delayTime.setTargetAtTime(60 / now.score.bpm * 0.75, time, 0.05);
        if (marked) note({ name: 'crash', midi: 0, vel: 0.34, len: 1, part: { rev: 0.4 } }, time, 0);
    }
    const mark = section => section === 'fight' || section.startsWith('boss');

    return {
        bus,
        want(w) {
            if (w && !scoreOf(w.song, w.section)) w = { ...w, section: 'fly' };
            if (w && !same(w, wanted)) wantSamples(kit(w.song, w.section));
            wanted = w;
        },
        /** Once, and then on with what is wanted. (A boss beaten and the mission won are one ending, not two.) */
        sting(song, section) { if (scoreOf(song, section) && !(now?.once && same(now, { song, section })) && !same(queue, { song, section })) { wantSamples(kit(song, section)); queue = { song, section, level: 2, once: true }; } },
        run(until) {
            const start = context.currentTime;
            if (time < start) { time = start + 0.06; if (now) step = 0; } // the first note, or back from a sleep: from the top of the bar
            while (time < until) {
                if (queue && (!now || step % 4 === 0)) { enter(queue, false); queue = null; }
                else if (!now || (step === 0 && !now.once && !same(now, wanted))) { if (!wanted) { now = null; chord = null; time = 0; return; } enter(wanted, now && mark(wanted.section)); }
                const { bpm, steps, swing, bars } = now.score, stepS = 60 / bpm / 4;
                if (!now.once && step % 8 === 0) level = wanted?.level ?? level;
                if (step === 0) chord = chordOf(SONGS[now.song][now.section].bars[bar]);
                for (const e of bars[bar]) {
                    if (e.step !== step) continue;
                    const { from = 0, to = 9, on } = e.part;
                    if (level < from || level > to || (on && on[round % on.length] === '0')) continue;
                    note(e, time + (step % 4 === 2 ? swing * 2 * stepS : 0), stepS);
                }
                time += stepS;
                if (++step < steps) continue;
                step = 0;
                if (++bar < bars.length) continue;
                bar = 0; round++;
                if (now.once) { if (!wanted) { now = null; time = 0; return; } enter(wanted, false); }
            }
        },
        key: () => chord,
        /** For tests: what plays, and how many notes have been handed over so far. */
        status: () => ({ song: now?.song ?? null, section: now?.section ?? null, level, bar, round, notes }),
    };
}
