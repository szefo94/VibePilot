/**
 * Procedural sound effects (Web Audio API): one function per event, built from noise and oscillators when it happens.
 * They play into the effects channel of the mixing desk (audio/mixer.js: the AudioContext, the volumes, the limiter); noise
 * buffers are made once and reused, and simultaneous voices are capped. The engine is audio/engine.js, the place's own sound
 * audio/ambience.js, the music audio/director.js.
 */
import { setSetting, settings } from './core/settings.js';
import { fxRandom, fxRange } from './core/offSeed.js';
import { audible, ctx, duckMusic, effects as master, masterLevel } from './audio/mixer.js';
import { inTune } from './audio/tuning.js';
export { engineSoundStarted, updateEngineSound } from './audio/engine.js';

const MAX_VOICES = 28;

let activeVoices = 0;
/** The master level every sound is played at right now: 0 while muted, else the volume. Read-only, for the settings audit probe. */
export function _masterLevel() { return masterLevel(); }
const noiseBuffers = new Map(); // `${duration}|${decay}` → AudioBuffer

/** Toggle mute (persisted in settings). Returns the new muted state. */
export function toggleMute() {
    setSetting('muted', !settings.muted);
    return settings.muted;
}

// Run a sound builder with the start time; skipped before unlock, while muted, or over the voice budget.
// The builder returns the node that ends last, which releases the voice.
function play(build) {
    if (!audible('effects') || activeVoices >= MAX_VOICES) return;
    try {
        const last = build(ctx.currentTime);
        activeVoices++;
        last.onended = () => { activeVoices--; };
    } catch (e) {
        console.warn('audio:', e);
    }
}
// White noise with a (1 - x)^decay envelope; decay 0 = flat
function noiseSource(duration, decay) {
    const key = `${duration}|${decay}`;
    let buf = noiseBuffers.get(key);
    if (!buf) {
        buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = (fxRandom() * 2 - 1) * (decay ? Math.pow(1 - i / data.length, decay) : 1);
        noiseBuffers.set(key, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    return src;
}
// Oscillator with an exponential frequency sweep and an attack-free exponential decay, connected to `out`
function sweep(t, type, f0, f1, sweepEnd, peak, end, out = master) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + sweepEnd);
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + end);
    osc.connect(gain); gain.connect(out);
    osc.start(t); osc.stop(t + end);
    return osc;
}

const hz = midi => 440 * 2 ** ((midi - 69) / 12);
/** Everything a sound sends here is heard from `pan` (−1 left … 1 right). */
function from(pan, out = master) {
    const node = pan && ctx.createStereoPanner?.();
    if (!node) return out;
    node.pan.value = Math.max(-0.8, Math.min(0.8, pan)); node.connect(out);
    return node;
}
/** A small bell: a sine and its bright, quickly fading overtone. */
function chime(t, midi, peak, seconds, out = master) {
    sweep(t, 'sine', hz(midi) * 3.01, hz(midi) * 3, seconds * 0.3, peak * 0.28, seconds * 0.35, out);
    return sweep(t, 'sine', hz(midi) * 1.004, hz(midi), 0.05, peak, seconds, out);
}
/** Notes one after the other, each pulled to the chord the music is on (audio/tuning.js), so pickups play along with it. */
function run(t, notes, gap, peak, seconds) { let last; notes.forEach((m, i) => { last = chime(t + i * gap, inTune(m), peak, seconds); }); return last; }

// Green heart: three warm steps up (life regained)
export function _playCollectGreen() { play(t => { sweep(t, 'triangle', hz(inTune(60)), hz(inTune(60)), 0.1, 0.12, 0.4); return run(t, [72, 76, 79], 0.075, 0.17, 0.42); }); }
// Cyan orb: one light ping; orbs taken in a row climb
let orbAt = -9, orbStep = 0;
export function _playCollectCyan() {
    play(t => { orbStep = t - orbAt < 1.6 ? Math.min(orbStep + 1, 7) : 0; orbAt = t; return chime(t, inTune(79 + orbStep * 2), 0.17, 0.3); });
}
/** One struck note of a melody the player has to repeat (midi), as clear as a bottle with water in it. */
export function playNote(midi, vol = 1) { play(t => { sweep(t, 'triangle', hz(midi), hz(midi), 0.5, 0.16 * vol, 0.7); return chime(t, midi + 12, 0.15 * vol, 0.7); }); }
// Yellow marker: two notes down, broader
export function _playCollectYellow() { play(t => { sweep(t, 'triangle', hz(inTune(67)), hz(inTune(67)), 0.1, 0.16, 0.45); return run(t, [79, 72], 0.09, 0.15, 0.5); }); }

/** An enemy gun, `near` 1 (beside the player) … 0 (at the edge of hearing), from `pan`: a dry bark, duller with distance. */
export function _playEnemyShot(near = 0.6, pan = 0) {
    play(t => {
        const out = from(pan), k = fxRange(0.86, 1.14), v = 0.35 + 0.65 * near;
        burst(t, 'bandpass', (900 + 1500 * near) * k, 420 * k, 0.9, 0.17 * v, 0.07, out);
        return sweep(t, 'triangle', 150 * k, 55, 0.07, 0.15 * v, 0.1, out);
    });
}

/** Noise through a filter that sweeps from f0 to f1, loud at once and gone after `end` seconds. */
function burst(t, type, f0, f1, q, peak, end, out = master) {
    const src = noiseSource(Math.max(0.1, Math.ceil(end * 10) / 10), 0), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + end);
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + end);
    src.connect(f); f.connect(g); g.connect(out); src.start(t); src.stop(t + end);
    return src;
}

// The cannon: a crack over a short thump, no two rounds quite alike, so that a burst rips instead of ticking
export function _playGunShot() {
    play(t => {
        const k = fxRange(0.88, 1.12);
        burst(t, 'bandpass', 2300 * k, 700 * k, 0.7, 0.2, 0.06);
        return sweep(t, 'triangle', 190 * k, 62, 0.06, 0.2, 0.085);
    });
}

/** The guns of the toy craft (player/craft.js): a cork, a tin ray gun with a falling whistle, a glassy double blip. */
const TOY_GUN = {
    cork(t, k) { burst(t, 'bandpass', 1500 * k, 420 * k, 1.6, 0.16, 0.045); return sweep(t, 'sine', 640 * k, 210 * k, 0.045, 0.2, 0.08); },
    ray(t, k) { sweep(t, 'square', 1750 * k, 260 * k, 0.11, 0.045, 0.13); return sweep(t, 'triangle', 2300 * k, 330 * k, 0.12, 0.13, 0.14); },
    spit(t, k) { burst(t, 'lowpass', 1500 * k, 260 * k, 0.6, 0.24, 0.13); return sweep(t, 'sawtooth', 300 * k, 90 * k, 0.1, 0.06, 0.14); }, // a gob of cold fire
    /** A mouthful of acid: a wet cough, and what bubbles after it. */
    acid(t, k) { burst(t, 'bandpass', 620 * k, 1500 * k, 1.1, 0.26, 0.09); burst(t + 0.03, 'highpass', 3400 * k, 5200, 0.7, 0.05, 0.2); sweep(t + 0.05, 'sine', 210 * k, 520 * k, 0.05, 0.09, 0.07); return sweep(t + 0.1, 'sine', 260 * k, 700 * k, 0.045, 0.06, 0.13); },
    /** A crossbow: the string slaps, the stock knocks, the bolt is gone. */
    bolt(t, k) { sweep(t, 'triangle', 196 * k, 138 * k, 0.05, 0.2, 0.13); sweep(t + 0.004, 'sawtooth', 392 * k, 290 * k, 0.03, 0.045, 0.07); burst(t, 'bandpass', 1500 * k, 800, 2.4, 0.3, 0.035); return burst(t + 0.02, 'bandpass', 2600 * k, 5200, 2, 0.07, 0.12); },
    /** A water cannon: a short hiss, for they follow one another closely. */
    water(t, k) { burst(t, 'bandpass', 2300 * k, 1500 * k, 0.8, 0.075, 0.12); return burst(t, 'lowpass', 640 * k, 420, 0.9, 0.07, 0.1); },
    glass(t, k) { sweep(t, 'sine', 1320 * k, 880 * k, 0.07, 0.13, 0.1); return sweep(t + 0.028, 'triangle', 1980 * k, 990 * k, 0.07, 0.07, 0.1); },
};
export function _playToyGun(kind) { play(t => TOY_GUN[kind](t, fxRange(0.93, 1.07))); }

/** The wind-up tank (player/vehicles/tank.js): each weapon is told by ear, and so is what it does on the way. */
const TANK = {
    /** The gun: a crack, the thump in the chest, and the air that rolls after it. */
    shell(t, k) { burst(t, 'highpass', 1900 * k, 900, 0.6, 0.2, 0.05); burst(t + 0.01, 'lowpass', 1100 * k, 120, 0.7, 0.42, 0.34); sweep(t, 'triangle', 310 * k, 70, 0.05, 0.16, 0.08); return sweep(t, 'sine', 165 * k, 42, 0.13, 0.5, 0.3); },
    /** The mortar: a hollow tube coughs, and rings for a moment. */
    mortar(t, k) { burst(t, 'bandpass', 420 * k, 170, 3.2, 0.85, 0.2); sweep(t, 'sine', 250 * k, 64, 0.11, 0.55, 0.26); burst(t + 0.02, 'bandpass', 760 * k, 700 * k, 14, 0.5, 0.4); return burst(t + 0.05, 'lowpass', 500, 90, 0.5, 0.2, 0.55); },
    /** Its shell comes down. */
    whistle(t, k) { const osc = ctx.createOscillator(), g = ctx.createGain(), end = 0.62; osc.type = 'sine'; osc.frequency.setValueAtTime(1750 * k, t); osc.frequency.exponentialRampToValueAtTime(620 * k, t + end); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1, t + end * 0.85); g.gain.linearRampToValueAtTime(0.0001, t + end); osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + end); return osc; },
    crump(t, k) { burst(t, 'lowpass', 900 * k, 60, 0.6, 0.5, 0.7); return sweep(t, 'sine', 120 * k, 28, 0.22, 0.55, 0.5); },
    /** A mine: tin set down on the floor, and its spring wound three clicks. */
    mine(t, k) { for (const [f, v] of [[540, 0.1], [835, 0.075], [1390, 0.045]]) sweep(t, 'square', f * k, f * k * 0.96, 0.1, v, 0.13); burst(t, 'bandpass', 1300, 500, 1.4, 0.3, 0.06); let last; for (let i = 0; i < 3; i++) last = burst(t + 0.17 + i * 0.085, 'highpass', 2600 + i * 500, 2300, 1.2, 0.17, 0.025); return last; },
    armed(t) { sweep(t, 'square', 1320, 1320, 0.05, 0.05, 0.06); return sweep(t + 0.11, 'square', 1760, 1760, 0.06, 0.055, 0.09); },
    /** It goes off: shorter and harder than the mortar, with bits of tin flying. */
    mineBlast(t, k) { burst(t, 'highpass', 1500, 700, 0.6, 0.3, 0.09); sweep(t, 'sine', 190 * k, 34, 0.14, 0.6, 0.36); let last; for (const [i, f] of [1450, 2150, 1780, 2600].entries()) last = sweep(t + 0.09 + i * 0.07, 'triangle', f * k, f * k * 0.9, 0.08, 0.06, 0.14); return last; },
    /** The spring lets go: boing. */
    spring(t, k) {
        const osc = ctx.createOscillator(), shake = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain(), end = 0.62;
        osc.type = 'triangle'; osc.frequency.setValueAtTime(135 * k, t); osc.frequency.exponentialRampToValueAtTime(430 * k, t + 0.16); osc.frequency.exponentialRampToValueAtTime(250 * k, t + end);
        shake.frequency.setValueAtTime(30, t); shake.frequency.linearRampToValueAtTime(17, t + end); depth.gain.setValueAtTime(95, t); depth.gain.exponentialRampToValueAtTime(8, t + end); shake.connect(depth); depth.connect(osc.frequency);
        g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + end); osc.connect(g); g.connect(master); burst(t, 'bandpass', 1900, 800, 2, 0.2, 0.05);
        shake.start(t); shake.stop(t + end); osc.start(t); osc.stop(t + end); return osc;
    },
    /** Rubber off a wall. */
    bounce(t, k) { burst(t, 'bandpass', 1700 * k, 900, 1.5, 0.12, 0.03); return sweep(t, 'sine', 330 * k, 560 * k, 0.05, 0.26, 0.12); },
    /** A wooden skittle is struck, or strikes another. */
    skittle(t, k) { burst(t, 'bandpass', 2100 * k, 1300 * k, 3, 0.4, 0.04); sweep(t, 'triangle', 1180 * k, 1090 * k, 0.04, 0.17, 0.09); return sweep(t, 'sine', 610 * k, 560 * k, 0.05, 0.22, 0.12); },
};
export function _playTank(kind) { counted(`tank.${kind}`); play(t => TANK[kind](t, fxRange(0.93, 1.07))); }

/** The farm (player/vehicles/farm.js, toybox/rooms/field*.js): three horns, and what goes on in a field. */
const honk = (t, notes, end) => { let last; for (const f of notes) { burst(t, 'bandpass', f * 3, f * 3, 6, 0.05, end); last = sweep(t, 'sawtooth', f, f * 0.985, end, 0.07, end); } return last; };
const FARM = {
    'horn.tractor': t => { honk(t, [392, 494], 0.12); return honk(t + 0.17, [392, 494], 0.24); },
    'horn.combine': t => honk(t, [147, 185, 220], 0.55),
    'horn.loader': t => { honk(t, [622], 0.08); return honk(t + 0.12, [622], 0.1); },
    tool: (t, k) => { burst(t, 'bandpass', 700 * k, 260, 2, 0.24, 0.12); return sweep(t, 'triangle', 150 * k, 90, 0.12, 0.16, 0.16); },
    turbo: (t, k) => { burst(t, 'bandpass', 300, 2400 * k, 1.2, 0.18, 0.7); return sweep(t, 'sawtooth', 60 * k, 130, 0.5, 0.1, 0.7); },
    snort: (t, k) => { burst(t, 'bandpass', 420 * k, 240, 3, 0.4, 0.16); return burst(t + 0.2, 'bandpass', 380 * k, 200, 3, 0.45, 0.22); },
    squeak: (t, k) => { sweep(t, 'sine', 900 * k, 1500 * k, 0.07, 0.14, 0.09); return sweep(t + 0.1, 'sine', 1300 * k, 800 * k, 0.1, 0.12, 0.13); },
    slurp: (t, k) => { burst(t, 'lowpass', 300 * k, 1500, 3, 0.3, 0.3); return sweep(t + 0.24, 'sine', 180 * k, 520 * k, 0.06, 0.3, 0.1); },
    creak: (t, k) => { sweep(t, 'sawtooth', 92 * k, 124 * k, 0.24, 0.07, 0.3); return burst(t, 'bandpass', 700 * k, 1100 * k, 9, 0.16, 0.3); },
    snap: (t, k) => { burst(t, 'highpass', 1600 * k, 900, 0.7, 0.3, 0.05); return sweep(t, 'triangle', 420 * k, 110, 0.07, 0.24, 0.12); },
    pop: (t, k) => { burst(t, 'lowpass', 900, 90, 0.7, 0.5, 0.4); return sweep(t, 'sine', 130 * k, 640 * k, 0.12, 0.42, 0.18); },
    pour: (t, k) => burst(t, 'bandpass', 3200 * k, 2600 * k, 0.8, 0.06, 0.2),
    // The harvest in Roztocze (toybox/rooms/roztocze*.js): the loader's horn, Kasztan the horse, the press at work, a knot tied, a bale that comes down
    'horn.cyclops': t => { honk(t, [277, 349], 0.16); return honk(t + 0.22, [277, 349], 0.3); },
    neigh: (t, k) => { for (let i = 0; i < 15; i++) { const f = (i < 3 ? 760 + i * 170 : 1180 - (i - 3) * 52) * k * (i % 2 ? 1.07 : 0.95), v = 0.075 * (1 - i / 20); sweep(t + i * 0.068, 'sawtooth', f, f * 0.94, 0.05, v, 0.08); sweep(t + i * 0.068, 'triangle', f * 2, f * 1.9, 0.05, v * 0.5, 0.07); } burst(t, 'bandpass', 1500 * k, 900, 2, 0.06, 0.9); return burst(t + 1.08, 'bandpass', 420 * k, 240, 3, 0.22, 0.26); },
    hoof: (t, k, loud) => { burst(t, 'bandpass', 520 * k, 260, 2, 0.16 * loud, 0.05); return sweep(t, 'sine', 125 * k, 62, 0.05, 0.22 * loud, 0.08); },
    press: (t, k) => { burst(t, 'lowpass', 420 * k, 120, 1, 0.22, 0.1); return burst(t + 0.09, 'bandpass', 1500 * k, 900, 1.4, 0.07, 0.07); },
    knot: (t, k) => { burst(t, 'bandpass', 2300 * k, 1500, 4, 0.2, 0.04); return sweep(t + 0.07, 'triangle', 620 * k, 930 * k, 0.05, 0.16, 0.12); },
    bale: (t, k) => { burst(t, 'lowpass', 340 * k, 90, 0.9, 0.5, 0.16); return burst(t + 0.02, 'highpass', 3000 * k, 2200, 0.7, 0.08, 0.14); },
    grab: (t, k) => { sweep(t, 'triangle', 170 * k, 240 * k, 0.1, 0.14, 0.18); return burst(t + 0.12, 'bandpass', 1200 * k, 700, 2.4, 0.24, 0.06); },
};
export function _playFarm(kind, loud = 1) { counted(`farm.${kind}`); play(t => FARM[kind](t, fxRange(0.94, 1.06), loud)); }

/** The model railway (player/vehicles/train.js, toybox/rooms/rail*.js): steel, steam, two whistles, a station bell and two mice. */
const TRAIN = {
    whistle: t => { burst(t, 'bandpass', 2600, 2300, 3, 0.06, 0.5); let last; for (const f of [740, 932, 1108]) last = sweep(t, 'triangle', f * 0.97, f, 0.4, 0.07, 0.5); return last; },
    'whistle.late': t => { burst(t, 'bandpass', 900, 760, 3, 0.1, 0.9); let last; for (const f of [233, 277, 349]) last = sweep(t, 'sawtooth', f, f * 0.94, 0.8, 0.05, 0.9); return last; },
    points: (t, k) => { burst(t, 'highpass', 1900 * k, 1200, 0.8, 0.22, 0.05); sweep(t, 'square', 330 * k, 210, 0.05, 0.07, 0.08); return burst(t + 0.07, 'bandpass', 900 * k, 500, 2, 0.4, 0.09); },
    lever: (t, k) => burst(t, 'bandpass', 1500 * k, 1100, 3, 0.25, 0.06),
    clank: (t, k) => { burst(t, 'bandpass', 620 * k, 260, 2, 0.5, 0.16); return sweep(t, 'triangle', 190 * k, 95, 0.12, 0.24, 0.2); },
    couple: (t, k) => { burst(t, 'bandpass', 1300 * k, 700, 2, 0.4, 0.07); sweep(t, 'triangle', 240 * k, 150, 0.08, 0.2, 0.12); return burst(t + 0.09, 'highpass', 2200 * k, 1600, 1, 0.24, 0.06); },
    bounce: (t, k) => { sweep(t, 'sine', 210 * k, 420 * k, 0.12, 0.28, 0.2); return burst(t, 'bandpass', 500 * k, 300, 2, 0.35, 0.12); },
    crash: (t, k) => { burst(t, 'lowpass', 1800, 130, 0.7, 0.7, 0.6); burst(t + 0.05, 'highpass', 1500 * k, 700, 0.8, 0.25, 0.3); return sweep(t, 'triangle', 150 * k, 45, 0.4, 0.4, 0.5); },
    hiss: (t, k) => { burst(t, 'highpass', 3000 * k, 1500, 0.6, 0.35, 1.4); return burst(t, 'lowpass', 700, 200, 0.8, 0.3, 0.9); },
    sand: (t, k) => burst(t, 'highpass', 4200 * k, 3000 * k, 0.7, 0.16, 0.5),
    bell: t => { let last; for (const [d, f] of [[0, 1175], [0.22, 1175], [0.44, 1568]]) { sweep(t + d, 'sine', f, f, 0.6, 0.16, 0.7); last = sweep(t + d, 'sine', f * 2.76, f * 2.76, 0.25, 0.05, 0.3); } return last; },
    tick: (t, k) => burst(t, 'bandpass', 2400 * k, 2000, 5, 0.3, 0.03),
    squeak: (t, k) => { sweep(t, 'sine', 1300 * k, 2000 * k, 0.06, 0.12, 0.08); return sweep(t + 0.1, 'sine', 1700 * k, 1200 * k, 0.08, 0.1, 0.1); },
};
export function _playTrain(kind) { counted(`train.${kind}`); play(t => TRAIN[kind](t, fxRange(0.95, 1.05))); }

/** The snowed-in estate (player/vehicles/plough.js, toybox/rooms/snow*.js): a blade on asphalt, two horns, snow that flies, lands and slides, and children. */
const SNOW = {
    blade: (t, k) => { burst(t, 'bandpass', 520 * k, 240, 2, 0.4, 0.14); return sweep(t + 0.04, 'triangle', 300 * k, 170, 0.1, 0.16, 0.14); },
    scrape: (t, k) => { burst(t, 'highpass', 2600 * k, 1800 * k, 0.6, 0.05, 0.2); return burst(t, 'bandpass', 480 * k, 360 * k, 1.2, 0.12, 0.24); },
    horn: t => { let last; for (const f of [196, 247]) last = sweep(t, 'sawtooth', f, f * 0.98, 0.35, 0.09, 0.45); return last; },
    meep: (t, k) => { let last; for (const d of [0, 0.16]) last = sweep(t + d, 'square', 620 * k, 600 * k, 0.09, 0.06, 0.11); return last; },
    turbo: (t, k) => { sweep(t, 'sawtooth', 70 * k, 170 * k, 0.5, 0.14, 0.6); return burst(t, 'lowpass', 300, 1100, 0.8, 0.22, 0.5); },
    grit: (t, k) => burst(t, 'highpass', 5200 * k, 4200 * k, 0.8, 0.07, 0.16),
    throw: (t, k) => burst(t, 'bandpass', 700 * k, 1700 * k, 1.4, 0.2, 0.16),
    splat: (t, k) => { burst(t, 'lowpass', 1500 * k, 300, 0.8, 0.45, 0.12); return burst(t + 0.02, 'highpass', 3200 * k, 2200, 0.7, 0.12, 0.14); },
    crunch: (t, k) => { for (const d of [0, 0.05, 0.11]) burst(t + d, 'bandpass', (900 - d * 2600) * k, 420, 2.4, 0.26, 0.05); return burst(t + 0.16, 'lowpass', 800 * k, 240, 1, 0.3, 0.12); },
    slide: (t, k) => { burst(t, 'lowpass', 500 * k, 1300, 0.7, 0.35, 0.7); return burst(t + 0.55, 'lowpass', 900, 160, 0.8, 0.55, 0.35); },
    rumble: (t, k) => burst(t, 'lowpass', 240 * k, 170 * k, 1, 0.3, 0.5),
    giggle: (t, k) => { let last; for (let i = 0; i < 5; i++) last = sweep(t + i * 0.085, 'triangle', (760 - i * 34) * k, (930 - i * 40) * k, 0.05, 0.12, 0.07); return last; },
    ho: (t, k) => { let last; for (const d of [0, 0.24, 0.48]) last = sweep(t + d, 'sawtooth', 150 * k, 104 * k, 0.16, 0.12, 0.2); return last; },
    oh: (t, k) => sweep(t, 'triangle', 420 * k, 190 * k, 0.4, 0.2, 0.45),
    whee: (t, k) => sweep(t, 'triangle', 500 * k, 1250 * k, 0.7, 0.13, 0.8),
    pop: (t, k) => { sweep(t, 'sine', 240 * k, 700 * k, 0.09, 0.3, 0.12); return burst(t, 'lowpass', 1200, 260, 0.8, 0.4, 0.2); },
    cheer: t => { let last; for (let i = 0; i < 9; i++) last = sweep(t + i * 0.07, 'triangle', 520 + (i * 197) % 420, 760 + (i * 131) % 460, 0.16, 0.07, 0.24); return last; },
};
export function _playSnow(kind) { counted(`snow.${kind}`); play(t => SNOW[kind](t, fxRange(0.93, 1.07))); }

/** The dig behind the shed (player/vehicles/excavator.js, toybox/rooms/fossil*.js): hydraulics, earth, water, plaster that cracks, three offended ant lions, and one who has slept badly since June. */
const DIG = {
    servo: (t, k) => sweep(t, 'sawtooth', 190 * k, 310 * k, 0.28, 0.035, 0.3),
    dig: (t, k) => { burst(t, 'lowpass', 900 * k, 260, 0.9, 0.5, 0.26); return burst(t + 0.05, 'bandpass', 2200 * k, 900, 0.8, 0.14, 0.24); },
    tip: (t, k) => { burst(t, 'lowpass', 700 * k, 200, 0.8, 0.4, 0.32); return burst(t + 0.1, 'highpass', 2400 * k, 1600, 0.6, 0.06, 0.3); },
    clink: (t, k) => { sweep(t, 'triangle', 1900 * k, 1500 * k, 0.05, 0.12, 0.09); return burst(t, 'bandpass', 2600 * k, 1500, 3, 0.16, 0.06); },
    track: (t, k) => burst(t, 'bandpass', 420 * k, 260, 3, 0.09, 0.05),
    horn: t => { let last; for (const f of [262, 330, 392]) last = sweep(t, 'square', f, f * 0.99, 0.3, 0.045, 0.4); return last; },
    turbo: (t, k) => { sweep(t, 'sawtooth', 80 * k, 190 * k, 0.5, 0.13, 0.6); return burst(t, 'lowpass', 320, 1200, 0.8, 0.2, 0.5); },
    thud: (t, k) => { sweep(t, 'sine', 130 * k, 50, 0.16, 0.4, 0.2); return burst(t, 'lowpass', 500 * k, 160, 0.8, 0.4, 0.16); },
    boom: (t, k) => { sweep(t, 'sine', 95 * k, 34, 0.4, 0.55, 0.5); return burst(t, 'lowpass', 700 * k, 120, 0.7, 0.55, 0.55); },
    trickle: (t, k) => { let last; for (let i = 0; i < 4; i++) last = sweep(t + i * 0.09, 'sine', (620 + (i * 173) % 400) * k, (900 + (i * 211) % 420) * k, 0.05, 0.04, 0.07); return last; },
    soak: (t, k) => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.1, 'sine', (300 + i * 90) * k, (520 + i * 130) * k, 0.08, 0.16, 0.1); return last; },
    crack: (t, k) => { burst(t, 'bandpass', 1800 * k, 900, 2.6, 0.4, 0.05); return burst(t + 0.05, 'highpass', 2600 * k, 1500, 0.8, 0.14, 0.12); },
    slab: (t, k) => { burst(t, 'bandpass', 1500 * k, 600, 1.8, 0.4, 0.08); burst(t + 0.07, 'lowpass', 1000 * k, 260, 0.8, 0.45, 0.3); return sweep(t + 0.08, 'triangle', 330 * k, 150, 0.12, 0.16, 0.16); },
    snap: (t, k) => { burst(t, 'bandpass', 2400 * k, 1200, 4, 0.35, 0.04); return sweep(t + 0.04, 'square', 300 * k, 130, 0.08, 0.08, 0.1); },
    huff: (t, k) => { burst(t, 'bandpass', 600 * k, 1100, 1.4, 0.24, 0.22); return sweep(t + 0.24, 'sawtooth', 210 * k, 150 * k, 0.16, 0.06, 0.2); },
    throw: (t, k) => burst(t, 'bandpass', 600 * k, 1500 * k, 1.4, 0.2, 0.16),
    swish: (t, k) => burst(t, 'bandpass', 300 * k, 900 * k, 1.2, 0.2, 0.9),
    sniff: (t, k) => { let last; for (const d of [0, 0.3, 0.6]) last = burst(t + d, 'highpass', (1500 + d * 1500) * k, 2600, 0.8, 0.1, 0.18); return last; },
    slap: (t, k) => { burst(t, 'lowpass', 1300 * k, 200, 0.8, 0.5, 0.16); return sweep(t, 'sine', 160 * k, 60, 0.12, 0.35, 0.16); },
    moan: (t, k) => { sweep(t, 'triangle', 240 * k, 330 * k, 0.4, 0.13, 0.5); return sweep(t + 0.42, 'triangle', 330 * k, 170 * k, 0.6, 0.15, 0.7); },
    huh: (t, k) => sweep(t, 'triangle', 220 * k, 460 * k, 0.2, 0.2, 0.26),
    hop: (t, k) => sweep(t, 'sine', 210 * k, 480 * k, 0.22, 0.18, 0.26),
    gallop: (t, k) => { let last; for (let i = 0; i < 8; i++) last = burst(t + i * 0.13 + (i % 2) * 0.03, 'lowpass', 520 * k, 200, 1, 0.3, 0.07); return last; },
    whoa: (t, k) => sweep(t, 'triangle', 640 * k, 170 * k, 0.5, 0.2, 0.55),
    bonk: (t, k) => { sweep(t, 'sine', 420 * k, 260 * k, 0.1, 0.35, 0.16); return burst(t, 'lowpass', 900, 260, 0.8, 0.3, 0.1); },
    grab: (t, k) => sweep(t, 'triangle', 520 * k, 780 * k, 0.09, 0.16, 0.12),
    slip: (t, k) => sweep(t, 'sine', 900 * k, 300 * k, 0.25, 0.16, 0.3),
    fit: (t, k) => { burst(t, 'bandpass', 1500 * k, 900, 3, 0.3, 0.05); sweep(t + 0.06, 'triangle', 523 * k, 523 * k, 0.1, 0.14, 0.14); return sweep(t + 0.16, 'triangle', 784 * k, 784 * k, 0.16, 0.14, 0.24); },
    yawn: (t, k) => { sweep(t, 'triangle', 260 * k, 420 * k, 0.6, 0.15, 0.7); return sweep(t + 0.6, 'triangle', 420 * k, 130 * k, 0.9, 0.15, 1); },
    snore: (t, k) => { burst(t, 'bandpass', 180 * k, 320 * k, 2, 0.2, 0.8); return sweep(t + 0.95, 'sine', 700 * k, 380 * k, 0.6, 0.05, 0.7); },
    cheer: t => { let last; for (let i = 0; i < 6; i++) last = sweep(t + i * 0.08, 'triangle', 330 + i * 62, 420 + i * 78, 0.12, 0.11, 0.2); return last; },
};
export function _playDig(kind) { counted(`dig.${kind}`); play(t => DIG[kind](t, fxRange(0.93, 1.07))); }

/** The scout camp (player/vehicles/firetruck.js, toybox/rooms/camp*.js): a fire engine, fire in dry grass, sparks on two legs, and a campfire that would rather not be alone. */
const CAMP = {
    ladder: (t, k) => { let last; for (let i = 0; i < 6; i++) last = burst(t + i * 0.09, 'bandpass', (1100 + i * 130) * k, 900, 5, 0.16, 0.05); sweep(t, 'sawtooth', 130 * k, 220 * k, 0.5, 0.03, 0.55); return last; },
    siren: t => { let last; for (let i = 0; i < 2; i++) { sweep(t + i * 0.8, 'triangle', 466, 466, 0.3, 0.07, 0.4); last = sweep(t + i * 0.8 + 0.4, 'triangle', 622, 622, 0.3, 0.07, 0.4); } return last; },
    glug: (t, k) => { sweep(t, 'sine', 210 * k, 380 * k, 0.09, 0.2, 0.12); return sweep(t + 0.14, 'sine', 260 * k, 470 * k, 0.09, 0.15, 0.12); },
    full: (t, k) => { sweep(t, 'triangle', 660 * k, 660 * k, 0.08, 0.13, 0.14); return sweep(t + 0.1, 'triangle', 990 * k, 990 * k, 0.12, 0.13, 0.26); },
    crackle: (t, k) => { let last; for (let i = 0; i < 4; i++) last = burst(t + fxRange(0, 0.3), 'highpass', (1700 + i * 500) * k, 1500, 1, fxRange(0.04, 0.12), 0.03); return last; },
    hiss: (t, k) => burst(t, 'highpass', 3800 * k, 1700, 0.6, 0.2, 0.7),
    fizz: (t, k) => { sweep(t, 'triangle', 900 * k, 300 * k, 0.12, 0.09, 0.14); return burst(t, 'highpass', 4600 * k, 2400, 0.7, 0.16, 0.3); },
    soak: (t, k) => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.09, 'sine', (330 + i * 90) * k, (560 + i * 130) * k, 0.07, 0.16, 0.1); return last; },
    hop: (t, k) => sweep(t, 'triangle', 620 * k, 1100 * k, 0.1, 0.06, 0.13),
    patter: (t, k) => burst(t, 'bandpass', 1500 * k, 900, 3, 0.12, 0.04),
    alarm: t => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.16, 'square', 784, 700, 0.1, 0.05, 0.13); return last; },
    collapse: (t, k) => { burst(t, 'lowpass', 1100 * k, 180, 0.7, 0.42, 0.5); let last; for (let i = 0; i < 5; i++) last = burst(t + 0.08 + i * 0.07, 'bandpass', (900 - i * 90) * k, 500, 4, 0.2, 0.05); return last; },
    scoop: (t, k) => burst(t, 'bandpass', 700 * k, 1500 * k, 1.4, 0.12, 0.2),
    pour: (t, k) => { burst(t, 'bandpass', 1800 * k, 700, 1, 0.22, 0.4); return sweep(t + 0.1, 'sine', 300 * k, 520 * k, 0.16, 0.13, 0.2); },
    fling: (t, k) => { burst(t, 'bandpass', 500 * k, 1700 * k, 1.2, 0.26, 0.28); return sweep(t, 'sawtooth', 160 * k, 330 * k, 0.2, 0.06, 0.24); },
    thump: (t, k) => { sweep(t, 'sine', 130 * k, 50, 0.14, 0.36, 0.2); return burst(t, 'lowpass', 900 * k, 220, 0.8, 0.32, 0.24); },
    ouch: (t, k) => { burst(t, 'highpass', 3200 * k, 1500, 0.6, 0.24, 0.5); return sweep(t, 'square', 330, 200, 0.18, 0.06, 0.22); },
    step: (t, k) => { sweep(t, 'sine', 110 * k, 54, 0.09, 0.26, 0.12); return burst(t, 'bandpass', 800 * k, 400, 2, 0.1, 0.05); },
    hungry: (t, k) => { sweep(t, 'sawtooth', 90 * k, 150 * k, 0.4, 0.12, 0.5); return burst(t, 'lowpass', 300 * k, 700 * k, 0.8, 0.26, 0.5); },
    munch: (t, k) => { let last; for (let i = 0; i < 5; i++) last = burst(t + i * 0.2, 'bandpass', (1300 + (i % 2) * 500) * k, 600, 2.4, 0.32, 0.07); return last; },
    grow: (t, k) => { sweep(t, 'sawtooth', 80 * k, 210 * k, 0.5, 0.14, 0.6); return burst(t, 'lowpass', 400, 1500 * k, 0.7, 0.4, 0.6); },
    choke: (t, k) => { let last; for (let i = 0; i < 3; i++) { burst(t + i * 0.2, 'bandpass', (900 - i * 120) * k, 420, 1.6, 0.34, 0.12); last = sweep(t + i * 0.2, 'square', (230 - i * 20) * k, 130 * k, 0.09, 0.07, 0.12); } burst(t + 0.5, 'highpass', 3600 * k, 1600, 0.6, 0.2, 0.7); return last; },
    climb: (t, k) => { let last; for (let i = 0; i < 9; i++) last = burst(t + i * 0.14, 'bandpass', (420 + i * 40) * k, 300, 4, 0.3, 0.05); return last; },
    whoa: (t, k) => sweep(t, 'triangle', 640 * k, 170 * k, 0.5, 0.2, 0.55),
    whimper: (t, k) => { sweep(t, 'triangle', 720 * k, 900 * k, 0.14, 0.12, 0.2); return sweep(t + 0.24, 'triangle', 900 * k, 520 * k, 0.3, 0.12, 0.36); },
    home: t => { let last; for (const [i, f] of [392, 494, 587, 784].entries()) last = sweep(t + i * 0.12, 'triangle', f, f, 0.2, 0.12, 0.5); return last; },
    cheer: t => { let last; for (let i = 0; i < 9; i++) last = sweep(t + i * 0.07, 'triangle', 480 + (i * 197) % 420, 700 + (i * 131) % 460, 0.16, 0.07, 0.24); return last; },
};
export function _playCamp(kind) { counted(`camp.${kind}`); play(t => CAMP[kind](t, fxRange(0.93, 1.07))); }

/** Hockey on hovercraft (toybox/rooms/hockeyPlay.js); v: how hard, 0 … 1. What the ice, the blower and the horn sound like is POND. */
const HOCKEY_SFX = {
    shot(t, k) { sweep(t, 'triangle', 260 * k, 780 * k, 0.05, 0.2, 0.09); sweep(t, 'sine', 150 * k, 52, 0.12, 0.4, 0.18); return burst(t, 'bandpass', 2300 * k, 900, 1.6, 0.3, 0.07); },
    miss: (t, k) => sweep(t, 'triangle', 240 * k, 520 * k, 0.07, 0.13, 0.12),
    hit(t, k, v) { sweep(t, 'triangle', 860 * k, 420 * k, 0.03, 0.05 + 0.14 * v, 0.06); return burst(t, 'bandpass', 1800 * k, 900, 2, 0.05 + 0.18 * v, 0.05); },
    board(t, k, v) { sweep(t, 'sine', 180 * k, 74, 0.09, 0.08 + 0.3 * v, 0.16); return burst(t, 'lowpass', 1300 * k, 320, 0.9, 0.06 + 0.24 * v, 0.1); },
    post(t, k) { sweep(t, 'triangle', 1480 * k, 1460 * k, 0.05, 0.16, 0.5); return sweep(t, 'sine', 2210 * k, 2200 * k, 0.04, 0.07, 0.4); },
    whistle(t) { let last; for (let i = 0; i < 9; i++) last = sweep(t + i * 0.045, 'square', i % 2 ? 2350 : 2080, i % 2 ? 2120 : 2330, 0.02, 0.035, 0.05); return last; },
    cheer(t, k) { burst(t, 'bandpass', 900 * k, 1500 * k, 0.6, 0.16, 1.5); burst(t + 0.15, 'bandpass', 1700 * k, 1100, 0.9, 0.08, 1.3); let last; for (let i = 0; i < 7; i++) last = sweep(t + 0.05 + i * 0.13, 'triangle', (560 + (i * 173) % 300) * k, (820 + (i * 97) % 260) * k, 0.08, 0.05, 0.14); return last; },
    tick: t => chime(t, inTune(76), 0.09, 0.16),
};
export function _playHockey(kind, v = 0.5) { counted(`hockey.${kind}`); play(t => HOCKEY_SFX[kind](t, fxRange(0.94, 1.06), v)); }

/** Billiards and snooker with balls of pressed straw (toybox/rooms/cuePlay.js); v: how hard, 0 … 1. Straw does not click: it thumps, dry and short, and rustles. */
const CUE_SFX = {
    hit(t, k, v) { burst(t, 'bandpass', 900 * k, 260, 0.9, 0.12 + 0.2 * v, 0.09); return sweep(t, 'triangle', (150 + 90 * v) * k, 58, 0.08, 0.16 + 0.2 * v, 0.17); },
    knock(t, k, v) { burst(t, 'highpass', 2400 * k, 4200, 0.7, 0.03 + 0.07 * v, 0.05); burst(t, 'bandpass', 1250 * k, 520, 2.2, 0.05 + 0.24 * v, 0.045); return sweep(t, 'sine', 310 * k, 170, 0.04, 0.03 + 0.16 * v, 0.08); },
    rail(t, k, v) { burst(t, 'lowpass', 700 * k, 180, 0.7, 0.04 + 0.2 * v, 0.14); return sweep(t, 'sine', 118 * k, 62, 0.09, 0.05 + 0.2 * v, 0.15); },
    pot(t, k) { burst(t, 'bandpass', 520 * k, 180, 1, 0.2, 0.22); sweep(t + 0.06, 'sine', 190 * k, 70, 0.14, 0.24, 0.24); return chime(t + 0.1, inTune(79), 0.09, 0.4); },
    good: t => run(t, [72, 76, 79], 0.07, 0.13, 0.4),
    tick: t => chime(t, inTune(84), 0.08, 0.14),
    no: t => run(t, [60, 57], 0.1, 0.12, 0.25),
    hop(t, k) { burst(t, 'bandpass', 400 * k, 1500, 1.2, 0.1, 0.16); return sweep(t, 'triangle', 170 * k, 470 * k, 0.16, 0.1, 0.2); },
    land(t, k) { burst(t, 'lowpass', 900 * k, 200, 0.6, 0.12, 0.1); return sweep(t, 'sine', 130 * k, 60, 0.06, 0.13, 0.12); },
    dig(t, k) { let last; for (let i = 0; i < 3; i++) last = burst(t + i * 0.05, 'bandpass', (420 + i * 90) * k, 180, 1.1, 0.13, 0.06); return last; },
    pop(t, k) { burst(t, 'bandpass', 700 * k, 1700, 1.2, 0.14, 0.1); return sweep(t, 'sine', 170 * k, 620 * k, 0.09, 0.24, 0.12); },
    tumble(t, k) { let last; for (let i = 0; i < 7; i++) { burst(t + i * 0.06, 'bandpass', (900 - i * 70) * k, 240, 0.9, 0.13 - i * 0.01, 0.12); last = sweep(t + i * 0.06, 'triangle', (190 - i * 14) * k, 62, 0.06, 0.12, 0.12); } return last; },
    hoof(t, k, v) { burst(t, 'bandpass', 620 * k, 240, 1.4, 0.03 + 0.09 * v, 0.05); return sweep(t, 'sine', 120 * k, 62, 0.04, 0.03 + 0.1 * v, 0.07); },
    baa(t, k, v) { let last; for (let i = 0; i < 9; i++) last = sweep(t + i * 0.055, 'sawtooth', (i % 2 ? 268 : 312) * k, (i % 2 ? 290 : 284) * k * (1 - 0.012 * i), 0.05, (0.028 + 0.03 * v) * Math.min(1, (i + 1) / 2) * (1 - i / 12), 0.075); return last; }, // the ram, trembling as they do
};
export function _playCue(kind, v = 0.5) { counted(`cue.${kind}`); play(t => CUE_SFX[kind](t, fxRange(0.93, 1.07), v)); }

/** The plush clinic (player/vehicles/ambulance.js, toybox/rooms/clinic*.js): Pola's siren, care pulse, medical aid stations and Baron Fever's chimes. */
const CLINIC_SFX = {
    care: (t, k) => { sweep(t, 'triangle', 520 * k, 780 * k, 0.09, 0.14, 0.18); return sweep(t + 0.08, 'sine', 780 * k, 1040 * k, 0.12, 0.11, 0.22); },
    pulse: (t, k) => { sweep(t, 'sine', 660 * k, 660 * k, 0.06, 0.14, 0.1); return sweep(t + 0.12, 'sine', 880 * k, 880 * k, 0.08, 0.14, 0.16); },
    siren: t => { sweep(t, 'triangle', 587, 587, 0.18, 0.08, 0.22); return sweep(t + 0.22, 'triangle', 784, 784, 0.22, 0.08, 0.26); },
    pickup: (t, k) => { let last; for (const [i, f] of [523, 659, 784].entries()) last = sweep(t + i * 0.07, 'triangle', f * k, f * k, 0.09, 0.13, 0.16); return last; },
    build: (t, k) => { sweep(t, 'sine', 240 * k, 420 * k, 0.09, 0.18, 0.14); return sweep(t + 0.09, 'triangle', 660 * k, 880 * k, 0.12, 0.14, 0.22); },
    calm: (t, k) => sweep(t, 'sine', 440 * k, 880 * k, 0.12, 0.1, 0.16),
    puff: (t, k) => burst(t, 'bandpass', 2200 * k, 1200, 1.4, 0.1, 0.12),
    chime: (t, k) => sweep(t, 'triangle', 988 * k, 988 * k, 0.12, 0.1, 0.28),
    cough: (t, k) => { sweep(t, 'sawtooth', 190 * k, 110 * k, 0.12, 0.12, 0.16); return burst(t + 0.04, 'bandpass', 900 * k, 450, 1.5, 0.18, 0.14); },
    shiver: (t, k) => { let last; for (let i = 0; i < 4; i++) last = sweep(t + i * 0.07, 'triangle', (260 + (i % 2) * 50) * k, (240 + (i % 2) * 50) * k, 0.05, 0.09, 0.08); return last; },
    note: (t, k, hz = 523.25) => { sweep(t, 'triangle', hz, hz, 0.18, 0.16, 0.34); return sweep(t, 'sine', hz * 2, hz * 2, 0.1, 0.07, 0.22); },
    wrong: t => { sweep(t, 'square', 220, 185, 0.14, 0.07, 0.18); return sweep(t + 0.16, 'square', 175, 145, 0.18, 0.07, 0.22); },
    pop: (t, k) => { sweep(t, 'sine', 420 * k, 1500 * k, 0.05, 0.2, 0.07); return burst(t, 'highpass', 3400 * k, 2600, 1, 0.12, 0.05); },
    rip: (t, k) => burst(t, 'bandpass', 1500 * k, 3600 * k, 1.4, 0.16, 0.16),
    gate: (t, k) => { sweep(t, 'triangle', 330 * k, 494 * k, 0.1, 0.16, 0.14); return burst(t + 0.13, 'bandpass', 1500 * k, 700, 3, 0.26, 0.05); },
    wave: t => { let last; for (const [i, f] of [392, 330, 262].entries()) last = sweep(t + i * 0.16, 'triangle', f, f * 0.97, 0.16, 0.16, 0.26); return last; },
    sneeze: (t, k) => { sweep(t, 'sine', 300 * k, 620 * k, 0.3, 0.12, 0.34); burst(t + 0.36, 'bandpass', 2400 * k, 700, 1, 0.36, 0.22); return sweep(t + 0.36, 'sawtooth', 320 * k, 120 * k, 0.12, 0.12, 0.18); },
    cured: t => { let last; for (const [i, f] of [523, 659, 784, 1046].entries()) last = sweep(t + i * 0.11, 'triangle', f, f, 0.2, 0.15, 0.45); return last; },
};
export function _playClinic(kind, hz) { counted(`clinic.${kind}`); play(t => CLINIC_SFX[kind](t, fxRange(0.95, 1.05), hz)); }

/** The chestnut fort (player/vehicles/ballista.js, toybox/rooms/hillfort*.js): a wooden bow, slings, wasps, tin that rattles, and a carnyx. */
const HILLFORT_SFX = {
    bolt: (t, k) => { burst(t, 'bandpass', 1500 * k, 420, 1.4, 0.24, 0.07); sweep(t, 'triangle', 196 * k, 98 * k, 0.1, 0.24, 0.22); return burst(t + 0.02, 'highpass', 2600 * k, 5200, 0.8, 0.07, 0.16); },
    lob: (t, k) => { sweep(t, 'sine', 160 * k, 420 * k, 0.16, 0.2, 0.22); return burst(t, 'bandpass', 500 * k, 1600 * k, 1.1, 0.16, 0.22); },
    blaze: (t, k) => { burst(t, 'lowpass', 900 * k, 260, 0.7, 0.32, 0.6); return sweep(t, 'sine', 130 * k, 50, 0.16, 0.24, 0.22); },
    carnyx: t => { for (const [i, f] of [147, 220, 294].entries()) { sweep(t + i * 0.2, 'sawtooth', f, f * 1.01, 0.3, 0.075, 0.42); sweep(t + i * 0.2, 'square', f * 0.5, f * 0.505, 0.3, 0.035, 0.42); } return sweep(t + 0.6, 'sawtooth', 294, 277, 0.6, 0.085, 0.8); },
    sling: (t, k) => burst(t, 'bandpass', 1900 * k, 800, 2, 0.07, 0.05),
    throw: (t, k) => { burst(t, 'bandpass', 480 * k, 1500 * k, 1.2, 0.17, 0.18); return sweep(t, 'triangle', 130 * k, 230 * k, 0.1, 0.1, 0.14); },
    buzz: (t, k) => { let last; for (let i = 0; i < 4; i++) last = sweep(t + i * 0.06, 'sawtooth', (i % 2 ? 205 : 232) * k, (i % 2 ? 228 : 208) * k, 0.06, 0.03, 0.08); return last; },
    thud: (t, k) => { sweep(t, 'sine', 118 * k, 44, 0.11, 0.3, 0.16); return burst(t, 'lowpass', 900 * k, 240, 0.8, 0.18, 0.1); },
    clank: (t, k) => { sweep(t, 'triangle', 1310 * k, 1240 * k, 0.05, 0.08, 0.16); return burst(t, 'bandpass', 3000 * k, 1600, 4, 0.12, 0.05); },
    fall: (t, k) => { let last; for (let i = 0; i < 4; i++) last = sweep(t + i * 0.045, 'triangle', (1560 - i * 190) * k, (1480 - i * 190) * k, 0.04, 0.085 - i * 0.014, 0.12); return last; },
    snap: (t, k) => { burst(t, 'highpass', 2400 * k, 1400, 1, 0.26, 0.05); return sweep(t + 0.03, 'triangle', 340 * k, 120 * k, 0.12, 0.16, 0.2); },
    creak: (t, k) => { let last; for (let i = 0; i < 5; i++) last = sweep(t + i * 0.07, 'sawtooth', (92 + i * 9) * k, (104 + i * 10) * k, 0.05, 0.04, 0.07); return last; },
    build: (t, k) => { let last; for (let i = 0; i < 3; i++) { burst(t + i * 0.12, 'bandpass', (880 + i * 130) * k, 420, 2.4, 0.26, 0.05); last = sweep(t + i * 0.12, 'triangle', (230 + i * 60) * k, (190 + i * 55) * k, 0.05, 0.16, 0.1); } return last; },
    coins: (t, k) => { let last; for (let i = 0; i < 4; i++) last = burst(t + i * 0.05, 'bandpass', (1100 + i * 140) * k, 700, 5, 0.22, 0.04); return last; },
    forge: (t, k) => { let last; for (let i = 0; i < 3; i++) { sweep(t + i * 0.2, 'triangle', 1760 * k, 1720 * k, 0.06, 0.13, 0.4); last = burst(t + i * 0.2, 'bandpass', 2900 * k, 1300, 3, 0.2, 0.06); } return last; },
    march: t => { let last; for (let i = 0; i < 4; i++) { sweep(t + i * 0.19, 'sine', i % 2 ? 92 : 110, 52, 0.09, 0.26, 0.14); last = burst(t + i * 0.19, 'bandpass', 1500, 800, 2, 0.07, 0.05); } return last; },
    alarm: t => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.17, 'square', i % 2 ? 311 : 262, i % 2 ? 300 : 254, 0.13, 0.07, 0.17); return last; },
    crash: (t, k) => { sweep(t, 'sine', 110 * k, 40, 0.2, 0.36, 0.28); burst(t, 'lowpass', 1500 * k, 260, 0.7, 0.36, 0.45); let last; for (let i = 0; i < 5; i++) last = sweep(t + 0.05 + i * 0.07, 'triangle', (1180 - i * 150) * k, (1120 - i * 150) * k, 0.05, 0.1, 0.2); return last; },
};
export function _playHillfort(kind) { counted(`hillfort.${kind}`); play(t => HILLFORT_SFX[kind](t, fxRange(0.94, 1.06))); }

/** The scrapyard (player/vehicles/crane.js, toybox/rooms/scrap*.js): a magnet, what sticks to it, a press, and a heap of odd parts that walks. */
const SCRAP = {
    on: (t, k) => { sweep(t, 'square', 110 * k, 220 * k, 0.12, 0.07, 0.16); return burst(t, 'bandpass', 2600 * k, 900, 3, 0.2, 0.05); },
    off: (t, k) => { sweep(t, 'square', 220 * k, 90 * k, 0.12, 0.06, 0.16); return burst(t, 'bandpass', 1700 * k, 600, 3, 0.18, 0.05); },
    hum: t => { sweep(t, 'sawtooth', 100, 100, 0.7, 0.02, 0.8); return sweep(t, 'sine', 200, 200, 0.7, 0.03, 0.8); },
    winch: (t, k) => burst(t, 'bandpass', 900 * k, 700, 6, 0.09, 0.04),
    horn: t => { sweep(t, 'sawtooth', 233, 233, 0.4, 0.1, 0.5); return sweep(t, 'sawtooth', 294, 294, 0.4, 0.08, 0.5); },
    turbo: (t, k) => { sweep(t, 'sawtooth', 80 * k, 200 * k, 0.5, 0.08, 0.6); return burst(t, 'lowpass', 500, 1600 * k, 0.8, 0.2, 0.5); },
    clank: (t, k) => { sweep(t, 'triangle', 1240 * k, 1180 * k, 0.05, 0.13, 0.22); return burst(t, 'bandpass', 3100 * k, 1500, 4, 0.24, 0.06); },
    clang: (t, k) => { sweep(t, 'triangle', 620 * k, 590 * k, 0.08, 0.15, 0.34); sweep(t, 'triangle', 987 * k, 950 * k, 0.06, 0.07, 0.24); return burst(t, 'bandpass', 2200 * k, 900, 2, 0.26, 0.1); },
    crash: (t, k) => { sweep(t, 'sine', 120 * k, 46, 0.18, 0.36, 0.24); burst(t, 'lowpass', 1500 * k, 260, 0.7, 0.4, 0.4); let last; for (let i = 0; i < 4; i++) last = sweep(t + 0.05 + i * 0.08, 'triangle', (840 - i * 130) * k, (800 - i * 130) * k, 0.05, 0.09, 0.2); return last; },
    nails: (t, k) => { let last; for (let i = 0; i < 3; i++) last = burst(t + i * 0.035, 'highpass', (4200 + i * 700) * k, 3600, 2, 0.05, 0.025); return last; },
    weigh: (t, k) => { sweep(t, 'sine', 150 * k, 70, 0.14, 0.3, 0.2); return sweep(t + 0.12, 'triangle', 880, 880, 0.1, 0.12, 0.3); },
    count: t => sweep(t, 'square', 1500, 1500, 0.02, 0.02, 0.03),
    gate: (t, k) => sweep(t, 'sawtooth', 190 * k, 260 * k, 0.2, 0.025, 0.24),
    power: t => { sweep(t, 'sawtooth', 50, 100, 0.8, 0.09, 0.9); return burst(t, 'bandpass', 3000, 1400, 4, 0.2, 0.08); },
    fallin: (t, k) => { sweep(t, 'triangle', 420 * k, 260 * k, 0.12, 0.13, 0.24); return burst(t, 'lowpass', 1200 * k, 300, 1, 0.3, 0.2); },
    spit: (t, k) => { sweep(t, 'sine', 180 * k, 460 * k, 0.14, 0.24, 0.18); return burst(t, 'bandpass', 700 * k, 1500 * k, 1, 0.22, 0.2); },
    press: (t, k) => { sweep(t, 'sawtooth', 70 * k, 120 * k, 0.6, 0.1, 0.66); return burst(t, 'highpass', 3000 * k, 1800, 0.6, 0.1, 0.6); },
    crunch: (t, k) => { sweep(t, 'sine', 100 * k, 38, 0.2, 0.4, 0.28); let last; for (let i = 0; i < 6; i++) last = burst(t + i * 0.04, 'bandpass', (1900 - i * 210) * k, 700, 2, 0.3, 0.06); return last; },
    pop: (t, k) => { sweep(t, 'sine', 300 * k, 900 * k, 0.08, 0.24, 0.1); return sweep(t + 0.09, 'triangle', 1320 * k, 1320 * k, 0.06, 0.09, 0.2); },
    step: (t, k) => { sweep(t, 'sine', 120 * k, 56, 0.08, 0.2, 0.11); return burst(t, 'bandpass', 1500 * k, 700, 4, 0.08, 0.04); },
    rev: (t, k) => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.3, 'sawtooth', (70 + i * 18) * k, (130 + i * 34) * k, 0.18, 0.1, 0.26); return last; },
    charge: (t, k) => { sweep(t, 'sawtooth', 110 * k, 260 * k, 0.6, 0.13, 0.7); return burst(t, 'lowpass', 700, 1800 * k, 0.8, 0.26, 0.6); },
    boing: (t, k) => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.13, 'sine', (150 - i * 14) * k, (340 - i * 60) * k, 0.1, 0.26 - i * 0.07, 0.15); return last; },
    rip: (t, k) => { burst(t, 'bandpass', 1300 * k, 3400 * k, 1.4, 0.34, 0.2); return sweep(t + 0.14, 'triangle', 740 * k, 700 * k, 0.07, 0.15, 0.36); },
    screw: (t, k) => { let last; for (let i = 0; i < 5; i++) last = burst(t + i * 0.09, 'bandpass', (1500 + i * 160) * k, 600, 6, 0.18, 0.05); return last; },
    wind: (t, k) => sweep(t, 'sawtooth', 90 * k, 240 * k, 0.8, 0.07, 0.9),
    fling: (t, k) => { burst(t, 'bandpass', 500 * k, 1900 * k, 1.2, 0.26, 0.26); return sweep(t, 'triangle', 300 * k, 620 * k, 0.16, 0.1, 0.2); },
    grumble: (t, k) => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.13, 'sawtooth', (150 - i * 16) * k, (104 + (i % 2) * 40) * k, 0.1, 0.1, 0.13); return last; },
    ready: t => sweep(t, 'triangle', 1175, 1175, 0.06, 0.14, 0.2),
    yank: (t, k) => { sweep(t, 'sine', 460 * k, 120 * k, 0.16, 0.26, 0.22); return burst(t, 'bandpass', 2600 * k, 800, 2, 0.24, 0.12); },
    whoa: (t, k) => { sweep(t, 'triangle', 330 * k, 560 * k, 0.2, 0.14, 0.24); return sweep(t + 0.22, 'triangle', 560 * k, 150 * k, 0.4, 0.16, 0.5); },
    squeak: (t, k) => { sweep(t, 'triangle', 900 * k, 1400 * k, 0.07, 0.1, 0.1); return sweep(t + 0.12, 'triangle', 1100 * k, 800 * k, 0.09, 0.09, 0.13); },
    fanfare: t => { let last; for (const [i, f] of [392, 523, 659, 784].entries()) last = sweep(t + i * 0.13, 'square', f, f, 0.2, 0.06, i === 3 ? 0.6 : 0.2); return last; },
};
export function _playScrap(kind) { counted(`scrap.${kind}`); play(t => SCRAP[kind](t, fxRange(0.93, 1.07))); }

/** The birthday table (player/vehicles/squad.js, toybox/rooms/birthday*.js): boots of tin, a catapult out of a teaspoon, jelly, cream and glass. */
const PARTY = {
    step: (t, k) => burst(t, 'bandpass', 2300 * k, 1400, 5, 0.05, 0.03),
    creak: (t, k) => burst(t, 'bandpass', 620 * k, 480, 9, 0.07, 0.07),
    ready: (t, k) => { burst(t, 'bandpass', 1900 * k, 1200, 5, 0.12, 0.03); return sweep(t + 0.03, 'triangle', 880 * k, 880 * k, 0.04, 0.07, 0.09); },
    twang: (t, k) => { sweep(t, 'triangle', 190 * k, 92 * k, 0.12, 0.26, 0.24); burst(t, 'bandpass', 800 * k, 2400 * k, 1.2, 0.24, 0.16); return sweep(t + 0.05, 'triangle', 1480 * k, 1420 * k, 0.05, 0.07, 0.3); },
    sugar: (t, k) => { sweep(t, 'sine', 240 * k, 90, 0.07, 0.24, 0.1); return burst(t, 'highpass', 3200 * k, 2400, 0.8, 0.2, 0.09); },
    go: t => { let last; for (const [i, f] of [1568, 2093].entries()) last = sweep(t + i * 0.09, 'square', f, f * 1.02, 0.06, 0.05, i ? 0.24 : 0.09); return last; },
    back: t => { let last; for (const [i, f] of [2093, 1568, 1568].entries()) last = sweep(t + i * 0.09, 'square', f, f, 0.05, 0.05, i > 1 ? 0.2 : 0.07); return last; },
    shield: (t, k) => { let last; for (let i = 0; i < 4; i++) last = sweep(t + i * 0.03, 'triangle', (1250 + i * 90) * k, (1210 + i * 90) * k, 0.03, 0.08, 0.14); return last; },
    ping: (t, k) => { sweep(t, 'triangle', 1700 * k, 1660 * k, 0.04, 0.14, 0.24); return burst(t, 'highpass', 4200 * k, 3200, 1, 0.1, 0.03); },
    down: (t, k) => { let last; for (let i = 0; i < 3; i++) last = burst(t + i * 0.07, 'bandpass', (2500 - i * 500) * k, 1100, 4, 0.2 - i * 0.05, 0.05); return last; },
    up: (t, k) => { sweep(t, 'triangle', 660 * k, 990 * k, 0.06, 0.1, 0.1); return sweep(t + 0.08, 'triangle', 1320 * k, 1320 * k, 0.05, 0.09, 0.14); },
    boing: (t, k) => sweep(t, 'sine', 170 * k, 420 * k, 0.1, 0.13, 0.14),
    squish: (t, k) => { sweep(t, 'sine', 520 * k, 140 * k, 0.12, 0.24, 0.17); return burst(t, 'lowpass', 1300 * k, 420, 3, 0.24, 0.13); },
    swell: (t, k) => { sweep(t, 'sine', 130 * k, 260 * k, 0.5, 0.1, 0.55); return burst(t, 'lowpass', 500, 1200 * k, 2, 0.12, 0.5); },
    squirt: (t, k) => { sweep(t, 'sine', 420 * k, 180 * k, 0.14, 0.18, 0.18); return burst(t, 'bandpass', 900 * k, 2100 * k, 1.6, 0.3, 0.18); },
    splat: (t, k) => { sweep(t, 'sine', 190 * k, 70, 0.1, 0.26, 0.14); return burst(t, 'lowpass', 1500 * k, 380, 1.4, 0.32, 0.18); },
    crumble: (t, k) => { let last; for (let i = 0; i < 7; i++) last = burst(t + i * 0.05, 'bandpass', (1500 - i * 130) * k, 600, 1.8, 0.28, 0.08); sweep(t, 'sine', 120 * k, 50, 0.2, 0.26, 0.3); return last; },
    glass: (t, k) => { sweep(t, 'sine', 2093 * k, 2093 * k, 0.3, 0.12, 0.9); return sweep(t, 'sine', 3140 * k, 3140 * k, 0.2, 0.05, 0.6); },
    heave: (t, k) => { sweep(t, 'sawtooth', 120 * k, 150 * k, 0.16, 0.05, 0.2); return burst(t, 'lowpass', 700 * k, 500, 1, 0.14, 0.14); },
    slab: (t, k) => { sweep(t, 'sine', 95 * k, 34, 0.24, 0.5, 0.36); return burst(t, 'lowpass', 900 * k, 200, 0.8, 0.44, 0.3); },
    flare: (t, k) => { burst(t, 'bandpass', 700 * k, 2600 * k, 1, 0.22, 0.4); return sweep(t, 'triangle', 300 * k, 900 * k, 0.4, 0.05, 0.45); },
    sizzle: (t, k) => { burst(t, 'highpass', 5200 * k, 2200, 0.8, 0.24, 0.5); return sweep(t, 'sine', 700 * k, 300 * k, 0.12, 0.1, 0.16); },
    dome: (t, k) => { sweep(t, 'sine', 1046 * k, 1046 * k, 0.6, 0.18, 1.5); sweep(t, 'sine', 2510 * k, 2510 * k, 0.4, 0.07, 1.1); return sweep(t, 'sine', 110 * k, 60, 0.14, 0.3, 0.2); },
    rope: (t, k) => burst(t, 'bandpass', 420 * k, 760 * k, 6, 0.12, 0.12),
    lance: (t, k) => { burst(t, 'bandpass', 600 * k, 2600 * k, 1.2, 0.26, 0.24); return sweep(t, 'sawtooth', 160 * k, 320 * k, 0.3, 0.07, 0.36); },
    stuck: (t, k) => { let last; for (let i = 0; i < 4; i++) last = sweep(t + i * 0.09, 'triangle', (420 - i * 24) * k, (330 - i * 20) * k, 0.05, 0.16 - i * 0.03, 0.1); return last; },
    grunt: (t, k) => { let last; for (let i = 0; i < 2; i++) last = sweep(t + i * 0.15, 'sawtooth', (170 - i * 26) * k, (118 - i * 14) * k, 0.1, 0.1, 0.14); return last; },
    yelp: (t, k) => { sweep(t, 'triangle', 330 * k, 720 * k, 0.12, 0.15, 0.16); return sweep(t + 0.16, 'triangle', 720 * k, 380 * k, 0.16, 0.13, 0.2); },
    snore: (t, k) => { burst(t, 'lowpass', 340 * k, 620 * k, 3, 0.16, 0.6); return sweep(t + 0.75, 'sine', 620 * k, 480 * k, 0.4, 0.04, 0.5); },
    fanfare: t => { let last; for (const [i, f] of [523, 523, 659, 784, 1046].entries()) last = sweep(t + i * 0.13, 'square', f, f, 0.18, 0.055, i === 4 ? 0.7 : 0.17); return last; },
};
export function _playParty(kind) { counted(`party.${kind}`); play(t => PARTY[kind](t, fxRange(0.93, 1.07))); }

/** The yard of the tenement house (player/vehicles/bintruck.js, toybox/rooms/yard*.js): a garbage truck and what she shoots, rats, and the Sack. */
const YARD = {
    arm: (t, k) => { sweep(t, 'sawtooth', 90 * k, 170 * k, 0.4, 0.05, 0.46); return burst(t, 'highpass', 2600 * k, 1800, 0.6, 0.08, 0.3); },
    hum: (t, k) => sweep(t, 'sawtooth', 120 * k, 150 * k, 0.24, 0.025, 0.3),
    press: (t, k) => { burst(t, 'bandpass', 1500 * k, 500, 1.6, 0.26, 0.26); sweep(t, 'sine', 120 * k, 54, 0.2, 0.26, 0.24); return sweep(t + 0.24, 'triangle', 660 * k, 880 * k, 0.07, 0.12, 0.2); },
    bin: (t, k) => { sweep(t, 'triangle', 250 * k, 170 * k, 0.06, 0.18, 0.14); return burst(t, 'bandpass', 900 * k, 400, 1.6, 0.2, 0.08); },
    lid: (t, k) => { burst(t, 'bandpass', 700 * k, 300, 1.4, 0.3, 0.12); return sweep(t, 'sine', 160 * k, 70, 0.1, 0.3, 0.16); },
    swap: (t, k) => { burst(t, 'bandpass', 2200 * k, 1300, 4, 0.12, 0.04); return burst(t + 0.08, 'bandpass', 1500 * k, 900, 4, 0.14, 0.05); },
    turbo: (t, k) => { sweep(t, 'sawtooth', 80 * k, 200 * k, 0.5, 0.08, 0.6); return burst(t, 'lowpass', 500, 1600 * k, 0.8, 0.2, 0.5); },
    shoot_paper: (t, k) => { burst(t, 'highpass', 1600 * k, 3600 * k, 0.7, 0.2, 0.22); return sweep(t, 'sine', 260 * k, 620 * k, 0.12, 0.2, 0.16); },
    shoot_metal: (t, k) => { sweep(t, 'sine', 190 * k, 56, 0.14, 0.4, 0.2); burst(t, 'lowpass', 1500 * k, 300, 0.8, 0.34, 0.16); return sweep(t + 0.03, 'triangle', 740 * k, 700 * k, 0.05, 0.1, 0.3); },
    shoot_bio: (t, k) => { sweep(t, 'sine', 340 * k, 130 * k, 0.14, 0.28, 0.2); return burst(t, 'lowpass', 900 * k, 300, 1.2, 0.26, 0.14); },
    splat: (t, k) => { burst(t, 'lowpass', 1100 * k, 240, 1, 0.42, 0.18); return sweep(t, 'sine', 210 * k, 80, 0.1, 0.2, 0.14); },
    thud: (t, k) => { sweep(t, 'sine', 140 * k, 66, 0.1, 0.24, 0.12); return burst(t, 'lowpass', 600 * k, 240, 0.8, 0.18, 0.1); },
    clang: (t, k) => { sweep(t, 'triangle', 620 * k, 590 * k, 0.08, 0.15, 0.34); return burst(t, 'bandpass', 2200 * k, 900, 2, 0.26, 0.1); },
    crash: (t, k) => { sweep(t, 'sine', 120 * k, 46, 0.18, 0.36, 0.24); burst(t, 'lowpass', 1500 * k, 260, 0.7, 0.4, 0.34); return sweep(t + 0.12, 'triangle', 540 * k, 500 * k, 0.06, 0.1, 0.24); },
    smash: (t, k) => { let last; for (let i = 0; i < 5; i++) last = sweep(t + i * 0.05, 'triangle', (1040 - i * 120) * k, (980 - i * 120) * k, 0.05, 0.12, 0.26); burst(t, 'bandpass', 2600 * k, 900, 1.4, 0.36, 0.14); return last; },
    whistle: (t, k) => { sweep(t, 'sine', 1500 * k, 2100 * k, 0.12, 0.1, 0.16); return sweep(t + 0.18, 'sine', 2100 * k, 1300 * k, 0.24, 0.1, 0.3); },
    squeak: (t, k) => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.09, 'triangle', (1900 + i * 160) * k, (2500 - i * 200) * k, 0.05, 0.07, 0.07); return last; },
    roll: (t, k) => { burst(t, 'bandpass', 700 * k, 520, 2, 0.07, 0.16); return burst(t + 0.13, 'bandpass', 1500 * k, 900, 5, 0.05, 0.03); },
    grab: (t, k) => { burst(t, 'bandpass', 1300 * k, 600, 3, 0.2, 0.06); return sweep(t + 0.05, 'triangle', 420 * k, 520 * k, 0.05, 0.12, 0.1); },
    steal: (t, k) => { let last; for (const [i, f] of [660, 784, 988].entries()) last = sweep(t + i * 0.07, 'square', f * k, f * k, 0.05, 0.05, 0.08); return last; },
    spill: (t, k) => { let last; for (let i = 0; i < 4; i++) last = burst(t + i * 0.08, 'bandpass', (1700 - i * 260) * k, 600, 3, 0.22 - i * 0.03, 0.06); sweep(t, 'sine', 300 * k, 120 * k, 0.14, 0.18, 0.2); return last; },
    crunch: (t, k) => { sweep(t, 'sine', 100 * k, 38, 0.2, 0.36, 0.28); let last; for (let i = 0; i < 5; i++) last = burst(t + i * 0.05, 'bandpass', (1900 - i * 210) * k, 700, 2, 0.26, 0.06); return last; },
    door: (t, k) => { sweep(t, 'sawtooth', 210 * k, 330 * k, 0.3, 0.03, 0.36); return burst(t + 0.36, 'lowpass', 600 * k, 200, 1, 0.24, 0.1); },
    grumble: (t, k) => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.15, 'sawtooth', (112 - i * 10) * k, (78 + (i % 2) * 26) * k, 0.12, 0.09, 0.15); return last; },
    boing: (t, k) => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.13, 'sine', (150 - i * 14) * k, (340 - i * 60) * k, 0.1, 0.26 - i * 0.07, 0.15); return last; },
    stomp: (t, k) => { sweep(t, 'sine', 100 * k, 36, 0.24, 0.46, 0.32); return burst(t, 'lowpass', 500 * k, 160, 0.7, 0.36, 0.3); },
    gnaw: (t, k) => { let last; for (let i = 0; i < 3; i++) last = burst(t + i * 0.06, 'bandpass', (2300 + i * 200) * k, 1300, 5, 0.12, 0.03); return last; },
    snap: (t, k) => { burst(t, 'highpass', 2400 * k, 1200, 0.8, 0.34, 0.06); return sweep(t, 'triangle', 880 * k, 240 * k, 0.16, 0.2, 0.24); },
    fling: (t, k) => { burst(t, 'bandpass', 500 * k, 1900 * k, 1.2, 0.26, 0.26); return sweep(t, 'triangle', 300 * k, 620 * k, 0.16, 0.1, 0.2); },
    roar: (t, k) => { sweep(t, 'sawtooth', 130 * k, 58 * k, 0.8, 0.16, 0.9); return burst(t, 'lowpass', 900 * k, 240, 0.8, 0.4, 0.8); },
    breath: t => burst(t, 'bandpass', 300, 1100, 0.8, 0.24, 0.9),
    suck: (t, k) => { sweep(t, 'sine', 90 * k, 130 * k, 0.5, 0.12, 0.62); return burst(t, 'bandpass', 520 * k, 900 * k, 0.8, 0.24, 0.62); },
    gulp: (t, k) => { sweep(t, 'sine', 300 * k, 90 * k, 0.16, 0.34, 0.2); return sweep(t + 0.16, 'sine', 120 * k, 220 * k, 0.08, 0.24, 0.12); },
    spit: (t, k) => { sweep(t, 'sine', 150 * k, 460 * k, 0.14, 0.3, 0.18); return burst(t, 'bandpass', 700 * k, 1700 * k, 1, 0.34, 0.22); },
    choke: (t, k) => { let last; for (let i = 0; i < 4; i++) last = sweep(t + i * 0.14, 'sawtooth', (150 + i * 16) * k, (90 + i * 10) * k, 0.08, 0.13, 0.1); burst(t, 'lowpass', 800 * k, 300, 1.4, 0.3, 0.2); return last; },
    ready: t => sweep(t, 'triangle', 1175, 1175, 0.06, 0.14, 0.2),
    burst: (t, k) => { sweep(t, 'sine', 170 * k, 30, 0.4, 0.5, 0.5); burst(t, 'lowpass', 3200 * k, 300, 0.6, 0.5, 0.5); return burst(t + 0.1, 'highpass', 2000 * k, 900, 0.6, 0.2, 0.5); },
    squeal: (t, k) => { sweep(t, 'triangle', 700 * k, 1300 * k, 0.1, 0.13, 0.14); return sweep(t + 0.16, 'triangle', 1200 * k, 600 * k, 0.14, 0.12, 0.2); },
    pant: (t, k) => { let last; for (let i = 0; i < 4; i++) last = burst(t + i * 0.17, 'bandpass', (i % 2 ? 900 : 1300) * k, 700, 1.6, 0.13, 0.1); return last; },
    tap: (t, k) => burst(t, 'bandpass', 800 * k, 500, 3, 0.08, 0.04),
    fanfare: t => { let last; for (const [i, f] of [392, 494, 587, 784].entries()) last = sweep(t + i * 0.13, 'square', f, f, 0.2, 0.06, i === 3 ? 0.6 : 0.2); return last; },
};
export function _playYard(kind) { counted(`yard.${kind}`); play(t => YARD[kind](t, fxRange(0.93, 1.07))); }

/** Grandma's pastry board (player/vehicles/roller.js, toybox/rooms/pastry*.js): a tin roller, everything dough can do, tin cutters, and Zakwas. */
const PASTRY = {
    knead: (t, k) => { sweep(t, 'sine', 130 * k, 72 * k, 0.12, 0.13, 0.16); return burst(t, 'lowpass', 520 * k, 200, 1.2, 0.15, 0.18); },
    squish: (t, k) => { sweep(t, 'sine', 240 * k, 120 * k, 0.09, 0.08, 0.1); return burst(t, 'bandpass', 700 * k, 360, 1.6, 0.1, 0.12); },
    shove: (t, k) => { sweep(t, 'triangle', 110 * k, 160 * k, 0.2, 0.07, 0.24); return burst(t, 'lowpass', 460 * k, 260, 1, 0.12, 0.22); },
    dust: (t, k) => burst(t, 'highpass', 3600 * k, 2600, 0.6, 0.06, 0.18),
    empty: (t, k) => { burst(t, 'bandpass', 2600 * k, 2000, 4, 0.08, 0.03); return burst(t + 0.09, 'bandpass', 2200 * k, 1700, 4, 0.07, 0.03); },
    full: t => { sweep(t, 'triangle', 660, 660, 0.05, 0.1, 0.1); return sweep(t + 0.1, 'triangle', 990, 990, 0.05, 0.1, 0.18); },
    down: (t, k) => { sweep(t, 'sine', 150 * k, 58, 0.12, 0.36, 0.2); return burst(t + 0.05, 'bandpass', 900 * k, 400, 1.4, 0.24, 0.12); },
    up: (t, k) => { sweep(t, 'triangle', 180 * k, 380 * k, 0.12, 0.12, 0.16); return burst(t, 'bandpass', 1300 * k, 800, 2, 0.12, 0.08); },
    turbo: (t, k) => { sweep(t, 'sawtooth', 76 * k, 190 * k, 0.5, 0.07, 0.6); return burst(t, 'lowpass', 500, 1500 * k, 0.8, 0.2, 0.5); },
    pop: (t, k) => { sweep(t, 'sine', 300 * k, 760 * k, 0.05, 0.22, 0.08); return burst(t + 0.03, 'highpass', 1500 * k, 900, 0.8, 0.14, 0.22); },
    prick: (t, k) => sweep(t, 'triangle', 1400 * k, 2000 * k, 0.03, 0.1, 0.06),
    creak: (t, k) => { let last; for (let i = 0; i < 4; i++) last = sweep(t + i * 0.09, 'sine', (150 + i * 34) * k, (210 + i * 40) * k, 0.06, 0.12, 0.08); return last; },
    burst: (t, k) => { sweep(t, 'sine', 210 * k, 48, 0.2, 0.42, 0.26); return burst(t, 'lowpass', 2100 * k, 300, 0.8, 0.4, 0.26); },
    clink: (t, k) => { sweep(t, 'triangle', 1560 * k, 1530 * k, 0.05, 0.14, 0.3); return sweep(t + 0.05, 'triangle', 2340 * k, 2300 * k, 0.04, 0.07, 0.26); },
    cut: (t, k) => { burst(t, 'bandpass', 1900 * k, 700, 1.6, 0.26, 0.1); sweep(t, 'sine', 170 * k, 70, 0.1, 0.32, 0.14); return sweep(t + 0.04, 'triangle', 1180 * k, 1150 * k, 0.04, 0.1, 0.24); },
    giggle: (t, k) => { let last; for (let i = 0; i < 4; i++) last = sweep(t + i * 0.09, 'triangle', (720 + (i % 2) * 180) * k, (900 + (i % 2) * 120) * k, 0.05, 0.1, 0.06); return last; },
    oh: (t, k) => sweep(t, 'triangle', 520 * k, 260 * k, 0.2, 0.16, 0.24),
    whack: (t, k) => { burst(t, 'bandpass', 1500 * k, 700, 2, 0.3, 0.06); return sweep(t, 'triangle', 700 * k, 300 * k, 0.08, 0.16, 0.12); },
    sash: (t, k) => { burst(t, 'bandpass', 800 * k, 420, 1.6, 0.34, 0.14); sweep(t, 'sine', 140 * k, 80, 0.1, 0.28, 0.16); return sweep(t + 0.12, 'sawtooth', 240 * k, 420 * k, 0.26, 0.025, 0.36); },
    shut: (t, k) => { burst(t, 'lowpass', 700 * k, 240, 1, 0.34, 0.14); return sweep(t, 'triangle', 420 * k, 400 * k, 0.05, 0.08, 0.2); },
    wind: (t, k) => { sweep(t, 'sine', 420 * k, 640 * k, 0.7, 0.02, 1.2); return burst(t, 'bandpass', 500 * k, 1100 * k, 1.4, 0.16, 1.2); },
    freeze: (t, k) => { let last; for (let i = 0; i < 6; i++) last = sweep(t + i * 0.07, 'triangle', (1500 + (i * 317) % 900) * k, (1480 + (i * 317) % 900) * k, 0.05, 0.08, 0.3); burst(t, 'highpass', 4200, 2600, 0.8, 0.1, 0.5); return last; },
    gurgle: (t, k) => { let last; for (let i = 0; i < 4; i++) last = sweep(t + i * 0.12 + (i % 2) * 0.03, 'sine', (90 + (i * 37) % 60) * k, (190 + (i * 53) % 90) * k, 0.07, 0.17, 0.09); return last; },
    boing: (t, k) => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.12, 'sine', (160 - i * 14) * k, (330 - i * 60) * k, 0.1, 0.24 - i * 0.06, 0.14); return last; },
    plop: (t, k) => { sweep(t, 'sine', 260 * k, 60, 0.14, 0.44, 0.22); return burst(t, 'lowpass', 900 * k, 220, 1, 0.34, 0.22); },
    spit: (t, k) => { sweep(t, 'sine', 150 * k, 420 * k, 0.12, 0.26, 0.16); return burst(t, 'bandpass', 600 * k, 1500 * k, 1, 0.24, 0.16); },
    splat: (t, k) => { burst(t, 'lowpass', 1200 * k, 240, 1, 0.4, 0.18); return sweep(t, 'sine', 220 * k, 80, 0.1, 0.22, 0.14); },
    split: (t, k) => { sweep(t, 'sine', 380 * k, 90, 0.2, 0.3, 0.28); burst(t, 'bandpass', 1500 * k, 400, 1.4, 0.34, 0.22); return sweep(t + 0.16, 'sine', 120 * k, 300 * k, 0.12, 0.24, 0.16); },
    merge: (t, k) => { sweep(t, 'sine', 300 * k, 110 * k, 0.24, 0.3, 0.3); return sweep(t + 0.22, 'sine', 90 * k, 200 * k, 0.14, 0.28, 0.2); },
    ready: t => { sweep(t, 'triangle', 784, 784, 0.06, 0.14, 0.16); return sweep(t + 0.12, 'triangle', 1175, 1175, 0.06, 0.14, 0.24); },
    twang: (t, k) => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.05, 'triangle', (330 - i * 50) * k, (300 - i * 50) * k, 0.04, 0.16, 0.3); return last; },
    clang: (t, k) => { let last; for (const [i, f] of [520, 783, 1131, 1490].entries()) last = sweep(t + i * 0.008, 'triangle', f * k, f * 0.985 * k, 0.05, 0.14 - i * 0.02, 0.9 - i * 0.14); burst(t, 'lowpass', 1600 * k, 260, 0.8, 0.44, 0.2); sweep(t, 'sine', 120 * k, 40, 0.18, 0.44, 0.26); return last; },
    fanfare: t => { let last; for (const [i, f] of [523, 659, 784, 1047].entries()) last = sweep(t + i * 0.14, 'square', f, f, 0.2, 0.06, i === 3 ? 0.6 : 0.2); return last; },
};
export function _playPastry(kind) { counted(`pastry.${kind}`); play(t => PASTRY[kind](t, fxRange(0.93, 1.07))); }
/** The frozen pond (player/vehicles/hovercraft.js, toybox/rooms/pond*.js): a cushion of air, ice, a puck, plush penguins, and the pike. */
const POND = {
    blow: (t, k) => { burst(t, 'bandpass', 900 * k, 1500 * k, 0.8, 0.13, 0.26); return burst(t, 'highpass', 2600 * k, 1800, 0.6, 0.04, 0.24); },
    turbo: (t, k) => { sweep(t, 'sawtooth', 90 * k, 240 * k, 0.5, 0.06, 0.6); return burst(t, 'bandpass', 500, 1900 * k, 0.8, 0.22, 0.55); },
    flop: (t, k) => { sweep(t, 'sine', 170 * k, 54, 0.14, 0.36, 0.2); return burst(t, 'lowpass', 1100 * k, 260, 0.9, 0.28, 0.2); },
    bump: (t, k) => { sweep(t, 'sine', 210 * k, 120 * k, 0.1, 0.22, 0.14); return burst(t, 'lowpass', 700 * k, 300, 1, 0.12, 0.12); },
    lit: t => { let last; for (const [i, f] of [660, 880, 1175].entries()) last = sweep(t + i * 0.08, 'triangle', f, f, 0.05, 0.13, 0.4); burst(t, 'highpass', 2400, 1500, 0.7, 0.08, 0.3); return last; },
    puck: (t, k) => { sweep(t, 'triangle', 900 * k, 420 * k, 0.03, 0.2, 0.06); return burst(t, 'bandpass', 1900 * k, 900, 2, 0.24, 0.05); },
    horn: (t, k) => { sweep(t, 'sawtooth', 233, 231, 0.7, 0.07, 0.9); sweep(t, 'sawtooth', 294, 291, 0.7, 0.05, 0.9); return sweep(t, 'square', 117 * k, 116 * k, 0.7, 0.05, 0.9); },
    giggle: (t, k) => { let last; for (let i = 0; i < 4; i++) last = sweep(t + i * 0.09, 'triangle', (640 + (i % 2) * 210) * k, (860 + (i % 2) * 90) * k, 0.05, 0.1, 0.06); return last; },
    oh: (t, k) => sweep(t, 'triangle', 600 * k, 280 * k, 0.2, 0.15, 0.24),
    heave: (t, k) => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.02, 'triangle', (300 + i * 90) * k, (430 + i * 110) * k, 0.18, 0.09, 0.3); burst(t + 0.05, 'bandpass', 420 * k, 260, 5, 0.16, 0.34); return last; },
    hum: (t, k) => { sweep(t, 'sine', 62 * k, 110 * k, 0.7, 0.3, 0.9); return sweep(t, 'triangle', 124 * k, 205 * k, 0.7, 0.05, 0.9); },
    alarm: t => { sweep(t, 'triangle', 740, 740, 0.06, 0.14, 0.12); return sweep(t + 0.14, 'triangle', 740, 740, 0.06, 0.14, 0.16); },
    boom: (t, k) => { sweep(t, 'sine', 120 * k, 34, 0.24, 0.5, 0.36); burst(t, 'lowpass', 900 * k, 200, 0.8, 0.36, 0.3); let last; for (let i = 0; i < 5; i++) last = sweep(t + 0.04 + i * 0.05, 'triangle', (2300 - i * 260) * k, (1200 - i * 90) * k, 0.03, 0.07, 0.12); return last; },
    boing: (t, k) => { let last; for (let i = 0; i < 3; i++) last = sweep(t + i * 0.12, 'sine', (170 - i * 14) * k, (350 - i * 60) * k, 0.1, 0.22 - i * 0.05, 0.14); return last; },
    bonk: (t, k) => { sweep(t, 'sine', 190 * k, 58, 0.16, 0.5, 0.24); sweep(t, 'triangle', 640 * k, 610 * k, 0.06, 0.2, 0.34); return burst(t, 'lowpass', 1700 * k, 300, 0.8, 0.44, 0.34); },
    shatter: (t, k) => { let last; for (let i = 0; i < 12; i++) last = sweep(t + i * 0.055, 'triangle', (2600 - (i * 397) % 1400) * k, (1500 - (i * 211) % 700) * k, 0.03, 0.09, 0.16); burst(t, 'lowpass', 1500 * k, 160, 0.7, 0.5, 0.8); sweep(t, 'sine', 100 * k, 30, 0.4, 0.5, 0.6); return last; },
    splash: (t, k) => { sweep(t, 'sine', 300 * k, 90, 0.16, 0.2, 0.22); burst(t, 'lowpass', 1500 * k, 420, 0.7, 0.4, 0.4); return burst(t + 0.12, 'highpass', 2000 * k, 1300, 0.6, 0.14, 0.5); },
    gurgle: (t, k) => { let last; for (let i = 0; i < 5; i++) last = sweep(t + i * 0.11, 'sine', (120 + (i * 37) % 70) * k, (260 + (i * 53) % 120) * k, 0.07, 0.15, 0.09); return last; },
    leap: (t, k) => { sweep(t, 'sine', 180 * k, 520 * k, 0.4, 0.16, 0.5); return burst(t, 'bandpass', 500 * k, 1600 * k, 0.9, 0.24, 0.6); },
    oof: (t, k) => { sweep(t, 'sawtooth', 210 * k, 92 * k, 0.26, 0.12, 0.34); return burst(t, 'lowpass', 900 * k, 240, 0.9, 0.36, 0.24); },
    take: t => { sweep(t, 'triangle', 587, 587, 0.05, 0.13, 0.1); return sweep(t + 0.09, 'triangle', 880, 880, 0.05, 0.13, 0.2); },
    tug: (t, k) => { sweep(t, 'sawtooth', 130 * k, 190 * k, 0.24, 0.04, 0.3); return burst(t, 'bandpass', 520 * k, 380 * k, 7, 0.18, 0.28); },
    pop: (t, k) => { sweep(t, 'sine', 260 * k, 980 * k, 0.06, 0.3, 0.09); sweep(t + 0.08, 'triangle', 1760, 1740, 0.05, 0.12, 0.6); return burst(t, 'bandpass', 1400 * k, 800, 1, 0.24, 0.1); },
    freeze: (t, k) => { let last; for (let i = 0; i < 8; i++) last = sweep(t + i * 0.09, 'triangle', (1400 + (i * 317) % 1000) * k, (1380 + (i * 317) % 1000) * k, 0.05, 0.07, 0.34); burst(t, 'highpass', 4200, 2600, 0.8, 0.08, 0.8); return last; },
    fanfare: t => { let last; for (const [i, f] of [392, 523, 659, 784].entries()) last = sweep(t + i * 0.14, 'square', f, f, 0.2, 0.06, i === 3 ? 0.6 : 0.2); return last; },
};
export function _playPond(kind) { counted(`pond.${kind}`); play(t => POND[kind](t, fxRange(0.93, 1.07))); }
/** The block corner (player/vehicles/wrecker.js, toybox/rooms/blocks*.js): a ball of steel on a rope, wooden blocks that break and tumble, and the Scraper. */
const WRECK = {
    winch: (t, k) => { sweep(t, 'sawtooth', 96 * k, 108 * k, 0.12, 0.022, 0.15); return burst(t, 'bandpass', 1900 * k, 1500, 6, 0.03, 0.03); },
    pull: (t, k) => { sweep(t, 'sawtooth', 70 * k, 170 * k, 0.7, 0.05, 0.76); return burst(t, 'bandpass', 700 * k, 1500 * k, 3, 0.07, 0.7); },
    swing: (t, k) => { sweep(t, 'sine', 90 * k, 170 * k, 0.3, 0.16, 0.5); return burst(t, 'bandpass', 260 * k, 900 * k, 0.9, 0.3, 0.55); },
    brake: (t, k) => { burst(t, 'highpass', 2200 * k, 1200, 0.7, 0.16, 0.12); return sweep(t, 'sine', 420 * k, 110 * k, 0.34, 0.16, 0.38); },
    turbo: (t, k) => { sweep(t, 'sawtooth', 70 * k, 180 * k, 0.5, 0.08, 0.6); return burst(t, 'lowpass', 460, 1500 * k, 0.8, 0.2, 0.5); },
    thud: (t, k) => { sweep(t, 'sine', 120 * k, 48, 0.14, 0.34, 0.18); return burst(t, 'lowpass', 460 * k, 200, 0.8, 0.2, 0.12); },
    hit: (t, k) => { sweep(t, 'sine', 140 * k, 40, 0.18, 0.46, 0.24); sweep(t, 'triangle', 380 * k, 230 * k, 0.05, 0.2, 0.1); return burst(t, 'bandpass', 1100 * k, 420, 1.2, 0.42, 0.18); },
    smash: (t, k) => { sweep(t, 'sine', 130 * k, 32, 0.3, 0.54, 0.4); let last; for (let i = 0; i < 6; i++) last = sweep(t + 0.03 + i * 0.045, 'triangle', (520 - i * 50 + (i % 2) * 90) * k, (300 - i * 20) * k, 0.04, 0.15, 0.08); burst(t, 'lowpass', 2600 * k, 260, 0.7, 0.5, 0.4); return last; },
    creak: (t, k) => { sweep(t, 'sawtooth', 150 * k, 88 * k, 0.5, 0.05, 0.6); return burst(t, 'bandpass', 640 * k, 380 * k, 9, 0.2, 0.55); },
    crush: (t, k) => { sweep(t, 'sine', 96 * k, 30, 0.4, 0.52, 0.55); burst(t, 'lowpass', 1500 * k, 180, 0.7, 0.5, 0.6); let last; for (let i = 0; i < 7; i++) last = burst(t + i * 0.06, 'bandpass', (1300 - i * 120) * k, 500, 2.4, 0.2, 0.05); return last; },
    topple: (t, k) => { sweep(t, 'sawtooth', 118 * k, 54 * k, 0.9, 0.09, 1); return burst(t, 'bandpass', 420 * k, 900 * k, 1.2, 0.22, 0.95); },
    slam: (t, k) => { sweep(t, 'sine', 92 * k, 26, 0.46, 0.6, 0.6); burst(t, 'lowpass', 1900 * k, 140, 0.6, 0.56, 0.8); return burst(t + 0.08, 'highpass', 1800 * k, 900, 0.6, 0.1, 0.6); },
    rumble: (t, k) => { sweep(t, 'sine', 84 * k, 40, 0.24, 0.28, 0.3); return burst(t, 'lowpass', 620 * k, 160, 0.8, 0.28, 0.36); },
    home: (t, k) => { sweep(t, 'triangle', 480 * k, 640 * k, 0.05, 0.13, 0.1); return burst(t, 'bandpass', 1500 * k, 900, 3, 0.12, 0.04); },
    clack: (t, k) => { sweep(t, 'triangle', 620 * k, 400 * k, 0.03, 0.12, 0.06); return burst(t, 'bandpass', 1700 * k, 900, 3.5, 0.13, 0.035); },
    ding: t => { sweep(t, 'triangle', 988, 988, 0.08, 0.14, 0.22); return sweep(t + 0.09, 'triangle', 1480, 1480, 0.08, 0.14, 0.42); },
    wind: (t, k) => { sweep(t, 'sine', 130 * k, 260 * k, 0.6, 0.16, 0.7); return burst(t, 'bandpass', 300 * k, 800 * k, 1.2, 0.16, 0.7); },
    call: (t, k) => { let last; for (const [i, f] of [262, 330, 392].entries()) last = sweep(t + i * 0.12, 'square', f * k, f * k, 0.1, 0.05, 0.2); return last; },
    fling: (t, k) => { burst(t, 'bandpass', 420 * k, 1700 * k, 1.2, 0.28, 0.28); return sweep(t, 'triangle', 220 * k, 520 * k, 0.18, 0.12, 0.24); },
    stomp: (t, k) => { sweep(t, 'sine', 88 * k, 30, 0.26, 0.5, 0.34); burst(t, 'lowpass', 460 * k, 150, 0.7, 0.36, 0.28); return burst(t + 0.05, 'bandpass', 1300 * k, 700, 3, 0.1, 0.05); },
    roar: (t, k) => { sweep(t, 'sawtooth', 110 * k, 50 * k, 0.9, 0.17, 1); sweep(t, 'square', 165 * k, 74 * k, 0.9, 0.05, 1); return burst(t, 'lowpass', 800 * k, 220, 0.8, 0.4, 0.9); },
    fanfare: t => { let last; for (const [i, f] of [392, 523, 659, 784].entries()) last = sweep(t + i * 0.14, 'square', f, f, 0.2, 0.06, i === 3 ? 0.7 : 0.22); return last; },
};
export function _playWreck(kind) { counted(`wreck.${kind}`); play(t => WRECK[kind](t, fxRange(0.93, 1.07))); }

/** The spring of a wind-up toy: `slip` (it gives way: v how loud), `wind` (one tooth of the ratchet, higher the fuller it is: v 0…1), `ready`. */
const SPRING_SFX = {
    slip: (t, k, v) => { burst(t, 'bandpass', 2600 * k, 900, 3, 0.3 * v, 0.05); let last; for (let i = 0; i < 5; i++) last = sweep(t + 0.04 + i * 0.045, 'triangle', (620 - i * 85) * k, (400 - i * 60) * k, 0.04, 0.13 * v, 0.07); return last; },
    wind: (t, k, v) => { burst(t, 'bandpass', 2300 + 1500 * v, 1700, 4, 0.2, 0.03); return sweep(t, 'triangle', (300 + 420 * v) * k, (330 + 460 * v) * k, 0.03, 0.07, 0.05); },
    ready: (t, k) => { let last; for (const [i, f] of [784, 988, 1175, 1568].entries()) last = sweep(t + i * 0.07, 'triangle', f, f, 0.1, 0.14, 0.3); burst(t, 'bandpass', 3000 * k, 1800, 3, 0.2, 0.05); return last; },
};
export function _playSpring(kind, v = 1) { counted(`spring.${kind}`); play(t => SPRING_SFX[kind](t, fxRange(0.97, 1.03), v)); }

export function _playKeyClick() {
    play(t => {
        const src = noiseSource(0.04, 8);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        src.connect(gain); gain.connect(master);
        src.start(t);
        return src;
    });
}

// Bomb: the rack lets go with a clunk, then the whistle falls away
export function _playBombDrop() {
    play(t => {
        burst(t, 'bandpass', 900, 300, 2, 0.35, 0.07);
        sweep(t, 'square', 120, 60, 0.05, 0.09, 0.07);
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(1350, t + 0.08); osc.frequency.exponentialRampToValueAtTime(420, t + 1.3);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.085, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0005, t + 1.35);
        osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + 1.4);
        return osc;
    });
}

// Missile: off the rail with a clack; a third of a second later, when it has dropped clear (config.js MISSILE_DROP_PHASE), the motor catches
export function _playMissileLaunch() {
    play(t => {
        burst(t, 'bandpass', 1500, 500, 2, 0.3, 0.06);
        const on = t + 0.35, dur = 1.9, src = noiseSource(dur, 0), bp = ctx.createBiquadFilter(), hiss = ctx.createGain();
        bp.type = 'bandpass'; bp.Q.value = 0.5;
        bp.frequency.setValueAtTime(700, on); bp.frequency.exponentialRampToValueAtTime(2600, on + 0.12); bp.frequency.exponentialRampToValueAtTime(420, on + dur);
        hiss.gain.setValueAtTime(0.0001, on); hiss.gain.exponentialRampToValueAtTime(0.6, on + 0.05);
        hiss.gain.linearRampToValueAtTime(0.32, on + 0.35); hiss.gain.exponentialRampToValueAtTime(0.001, on + dur);
        src.connect(bp); bp.connect(hiss); hiss.connect(master); src.start(on); src.stop(on + dur);
        sweep(on, 'sine', 150, 38, 0.25, 0.45, 0.34);
        return src;
    });
}

/** One pair of flares leaves: a thud of the charge and the fizz of burning magnesium. */
export function _playFlare() {
    play(t => {
        sweep(t, 'sine', 240, 80, 0.06, 0.22, 0.09);
        return burst(t + 0.02, 'highpass', 2600, 5200, 0.6, 0.07, 0.6);
    });
}

const SOUND_SPEED = 480; // world units per second: a far blast is seen first, then heard
let boomFree = 0;
/** An explosion of `size` (effects.js createExplosion), `dist` world units from the player. */
export function playExplosion(size, dist) {
    if (!ctx || dist > 1100 || ctx.currentTime < boomFree) return; // a chain of blasts is heard as a few
    boomFree = ctx.currentTime + 0.045;
    play(now => {
        const t = now + dist / SOUND_SPEED, near = 1 - dist / 1150, peak = Math.min(0.75, 0.24 + 0.24 * size) * near * near, end = 0.7 + 0.6 * Math.min(2, size);
        duckMusic(peak * 1.3, t);
        if (dist < 260) burst(t, 'highpass', 1400, 500, 0.5, peak * 0.4, 0.12); // the crack, only close by
        sweep(t, 'sine', 95, 26, 0.35, peak * 0.9, 0.55);
        return burst(t, 'lowpass', 300 + 1500 * near, 70, 0.4, peak, end);
    });
}

export function _playEmptyClip() { // A11
    play(t => {
        // Dry metallic tick — short noise transient, no tone
        const src = noiseSource(0.025, 1);
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3000;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.22, t);
        src.connect(hp); hp.connect(g); g.connect(master);
        src.start(t);
        return src;
    });
}

// Napalm: the tank splits and the fuel goes up with a long, soft roar
export function _playNapalmDrop() {
    play(t => {
        burst(t, 'bandpass', 1100, 350, 1.5, 0.3, 0.08);
        sweep(t + 0.05, 'sawtooth', 85, 34, 0.5, 0.16, 0.6);
        const src = noiseSource(1.7, 0), lp = ctx.createBiquadFilter(), g = ctx.createGain();
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(260, t); lp.frequency.exponentialRampToValueAtTime(1300, t + 0.35); lp.frequency.exponentialRampToValueAtTime(180, t + 1.6);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6, t + 0.3); g.gain.exponentialRampToValueAtTime(0.001, t + 1.65);
        src.connect(lp); lp.connect(g); g.connect(master); src.start(t);
        return src;
    });
}

/** The nitro: 'lit' with a thump and a rush of blue flame, 'out' with a cough. */
export function playNitro(what) {
    counted(`nitro.${what}`);
    play(t => {
        const k = fxRange(0.94, 1.06);
        if (what === 'out') { burst(t, 'bandpass', 700 * k, 180, 1.2, 0.22, 0.14); return burst(t + 0.11, 'bandpass', 480 * k, 120, 1.2, 0.14, 0.16); }
        sweep(t, 'sine', 130 * k, 42, 0.16, 0.34, 0.24); burst(t, 'bandpass', 500 * k, 2600 * k, 0.8, 0.26, 0.7);
        return sweep(t, 'sawtooth', 180 * k, 640 * k, 0.5, 0.03, 0.6);
    });
}

/** A hit on the player's plane: the thud through the airframe, torn metal and a rattle; it is felt more than anything else. */
export function _playPlayerHit() {
    play(t => {
        const k = fxRange(0.9, 1.12);
        duckMusic(0.5, t);
        burst(t, 'bandpass', 2600 * k, 900, 1.2, 0.34, 0.07);
        for (const [f, v] of [[613, 0.07], [977, 0.055], [1571, 0.035]]) sweep(t + 0.004, 'square', f * k, f * k * 0.97, 0.2, v, 0.16);
        burst(t + 0.05, 'lowpass', 700, 160, 0.8, 0.3, 0.3);
        return sweep(t, 'sine', 140, 34, 0.18, 0.55, 0.32);
    });
}
/** A hit confirmed: a tick with a little metal in it, never twice at the same pitch. */
export function playHitMark() {
    play(t => { const k = fxRange(0.94, 1.08); burst(t, 'highpass', 3200, 2600, 0.8, 0.13, 0.025); return sweep(t, 'triangle', 1750 * k, 1250 * k, 0.03, 0.13, 0.05); });
}
// Kill confirmed: a low punch under two bright steps up, in the music's key
export function _playKillConfirm() {
    play(t => { sweep(t, 'sine', 210, 70, 0.08, 0.2, 0.12); chime(t, inTune(81), 0.13, 0.16); return chime(t + 0.075, inTune(88), 0.14, 0.34); });
}

// --- Events of the flight (audio/director.js calls these from the game's hooks) ---
/** A short brass call in the music's key: 'small' a quest or a stage · 'big' a base or a level. */
export function playFanfare(size = 'small') {
    play(t => {
        const lp = ctx.createBiquadFilter(), notes = size === 'big' ? [60, 64, 67, 72] : [67, 72], gap = 0.11;
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(3200, t + gap * notes.length); lp.connect(master);
        let last;
        notes.forEach((m, i) => { const end = i === notes.length - 1 ? 0.9 : 0.22, f = hz(inTune(m)); sweep(t + i * gap, 'sawtooth', f, f, 0.1, 0.09, end, lp); last = sweep(t + i * gap, 'sawtooth', f * 1.006, f * 1.006, 0.1, 0.09, end, lp); });
        return last;
    });
}
/** The radio opens: a click of the squelch, a breath of static and the two tones of a call. */
export function playRadio() {
    play(t => { burst(t, 'bandpass', 1900, 1700, 1.6, 0.13, 0.12); sweep(t + 0.09, 'square', 1180, 1180, 0.03, 0.035, 0.07); return sweep(t + 0.17, 'square', 1570, 1570, 0.03, 0.035, 0.09); });
}
/** Ground proximity: the rising whoop of a cockpit. */
export function playPullUp() { play(t => { sweep(t, 'square', 480, 1150, 0.26, 0.045, 0.34); return sweep(t, 'sawtooth', 482, 1155, 0.26, 0.045, 0.34); }); }
/** Badly hurt: two beats of a tired heart. */
export function playHeartbeat() { play(t => { sweep(t, 'sine', 74, 44, 0.1, 0.4, 0.16); return sweep(t + 0.21, 'sine', 66, 40, 0.1, 0.28, 0.18); }); }
/** Something fast goes by: `near` 0…1, from `pan` to the other side, its pitch falling as it leaves. */
export function playFlyby(near, pan) {
    play(t => {
        const node = ctx.createStereoPanner?.(), v = 0.1 + 0.25 * near;
        if (node) { node.pan.setValueAtTime(pan * 0.8, t); node.pan.linearRampToValueAtTime(-pan * 0.5, t + 0.7); node.connect(master); }
        const src = noiseSource(0.9, 0), bp = ctx.createBiquadFilter(), g = ctx.createGain(), k = fxRange(0.85, 1.15);
        bp.type = 'bandpass'; bp.Q.value = 0.8; bp.frequency.setValueAtTime(1500 * k, t); bp.frequency.exponentialRampToValueAtTime(380 * k, t + 0.6);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.88);
        src.connect(bp); bp.connect(g); g.connect(node ?? master); src.start(t); src.stop(t + 0.9);
        return src;
    });
}
/** A round that missed by little. */
export function playWhizz(pan) { play(t => { const k = fxRange(0.8, 1.25); return burst(t, 'bandpass', 3400 * k, 1100 * k, 5, 0.2, 0.11, from(pan)); }); }
/** Shot down where the flight goes on: the power runs out. */
export function playDown() { play(t => { duckMusic(1, t); sweep(t, 'sawtooth', 320, 38, 1.1, 0.1, 1.2); return burst(t, 'lowpass', 900, 90, 0.7, 0.4, 1.3); }); }
/** Menus: 'move' the focus or the pointer reaches a control · 'click' it is used. */
export function playUi(kind) { play(t => (kind === 'click' ? (sweep(t, 'triangle', 620, 930, 0.04, 0.09, 0.09), burst(t, 'highpass', 4000, 3000, 0.7, 0.05, 0.02)) : sweep(t, 'sine', 1240, 1180, 0.02, 0.025, 0.035))); }

// --- Freaky mode (ui/bossHud.js): an air-raid siren when a boss appears, and its roar ---
export function playSiren() {
    play(t => {
        const lp = ctx.createBiquadFilter(), gain = ctx.createGain(); let last;
        lp.type = 'lowpass'; lp.frequency.value = 1500; lp.connect(gain); gain.connect(master);
        for (const k of [1, 1.335]) { // two horns a fourth apart, as on a real mast
            const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.setValueAtTime(190 * k, t);
            for (let i = 0; i < 2; i++) { osc.frequency.exponentialRampToValueAtTime(520 * k, t + i * 1.4 + 0.8); osc.frequency.exponentialRampToValueAtTime(330 * k, t + i * 1.4 + 1.4); }
            osc.connect(lp); osc.start(t); osc.stop(t + 3); last = osc;
        }
        gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.085, t + 0.3);
        gain.gain.setValueAtTime(0.085, t + 2.3); gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.95);
        return last;
    });
}
/** A giant's roar: a throat (a growl that shakes thirty times a second) under breath, with weight below both. */
export function playBossRoar() {
    play(t => {
        const k = fxRange(0.85, 1.12), end = 1.8, throat = ctx.createOscillator(), shake = ctx.createOscillator(), depth = ctx.createGain(), mouth = ctx.createBiquadFilter(), g = ctx.createGain();
        duckMusic(0.8, t);
        throat.type = 'sawtooth'; throat.frequency.setValueAtTime(78 * k, t); throat.frequency.linearRampToValueAtTime(128 * k, t + 0.35); throat.frequency.exponentialRampToValueAtTime(46 * k, t + end);
        shake.frequency.value = 31 * k; depth.gain.value = 26; shake.connect(depth); depth.connect(throat.frequency);
        mouth.type = 'bandpass'; mouth.Q.value = 1.1; mouth.frequency.setValueAtTime(320, t); mouth.frequency.linearRampToValueAtTime(820 * k, t + 0.4); mouth.frequency.exponentialRampToValueAtTime(210, t + end);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.14); g.gain.setValueAtTime(0.5, t + 0.7); g.gain.exponentialRampToValueAtTime(0.0005, t + end);
        const breath = noiseSource(end, 0); breath.connect(mouth); throat.connect(mouth); mouth.connect(g); g.connect(master);
        throat.start(t); throat.stop(t + end); shake.start(t); shake.stop(t + end); breath.start(t); breath.stop(t + end);
        sweep(t, 'sine', 62, 30, 1.2, 0.3, 1.5);
        return throat;
    });
}

// --- Boss attack sounds (entities/bosses.js, entities/minions.js, ui/bossHud.js) -------------------------------------
// `vol` (0…1) is how loud at the player: far bosses are quieter (bossVolume). Every call is counted in soundCounts —
// even when muted or before the audio unlocks — so tests can check each event plays its sound once.
export const soundCounts = {};
const counted = name => { soundCounts[name] = (soundCounts[name] ?? 0) + 1; };
/** Loudness of something `dist` world units from the player. */
export const bossVolume = dist => Math.max(0.25, Math.min(1, 1 - dist / 1600));
/** A held noise band (breath, jet) with a soft attack and release; returns the source. */
function heldNoise(t, seconds, vol, type, f0, f1, q, peak) {
    const src = noiseSource(Math.max(0.3, seconds), 0), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + seconds);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * vol, t + 0.12);
    g.gain.setValueAtTime(peak * vol, t + Math.max(0.15, seconds - 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    src.connect(f); f.connect(g); g.connect(master); src.start(t); src.stop(t + seconds);
    return src;
}
/** Fire breath: a roaring hiss over a low rumble, held while it fires. */
export function playFireBreath(seconds, vol = 1) {
    counted('fireBreath');
    play(t => { sweep(t, 'sawtooth', 75, 55, seconds, 0.07 * vol, seconds); return heldNoise(t, seconds, vol, 'bandpass', 700, 1100, 0.8, 0.3); });
}
/** The sea serpent's water jet: a sharp, high hiss. */
export function playWaterJet(seconds, vol = 1) {
    counted('waterJet');
    play(t => heldNoise(t, seconds, vol, 'highpass', 1800, 2600, 0.7, 0.18));
}
/** A beam (kaiju, robot, zombot): a low, buzzing hum. */
export function playBeamHum(seconds, vol = 1) {
    counted('beamHum');
    play(t => {
        const lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 900;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 * vol, t + 0.1);
        g.gain.setValueAtTime(0.09 * vol, t + Math.max(0.12, seconds - 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
        lp.connect(g); g.connect(master);
        let last = null;
        for (const [type, f] of [['sawtooth', 92], ['square', 184.6]]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + seconds); last = o; }
        return last;
    });
}
/** A bulb or a mirror ball breaking: a burst of high splinters. */
export function playGlass(vol = 1) {
    counted('glass');
    play(t => { let last = null; [2900, 4100, 3400, 5200, 2500].forEach((f, i) => { last = sweep(t + i * 0.035, 'triangle', f, f * 0.8, 0.12, 0.07 * vol, 0.16); }); heldNoise(t, 0.3, vol, 'highpass', 3000, 5000, 0.6, 0.16); return last; });
}
/** Thunder over the attic (toybox/rooms/atticPlay.js): a crack and a long roll. */
export function playThunder(vol = 1) {
    counted('thunder');
    play(t => { heldNoise(t, 0.35, vol, 'lowpass', 1600, 500, 0.5, 0.22); return heldNoise(t + 0.15, 2.6, vol, 'lowpass', 240, 70, 0.6, 0.5); });
}
/** One beat of a pair of great leather wings (toybox/crafts/wyvern.js). */
export function playWingbeat(vol = 1) {
    counted('wingbeat');
    play(t => { const k = fxRange(0.9, 1.1); sweep(t, 'sine', 92 * k, 44, 0.16, 0.1 * vol, 0.22); burst(t, 'bandpass', 240 * k, 620 * k, 0.7, 0.16 * vol, 0.24); return burst(t + 0.05, 'bandpass', 900 * k, 300, 0.8, 0.05 * vol, 0.2); });
}
/** What a beast's rider lets go of, and what comes of it (toybox/crafts/wyvern.js): nothing here has an engine or a fuse. */
const BEAST = {
    /** Acid on stone, wood or armour: it spits, sizzles and gives off a last bubble. */
    sizzle(t, k, v) { burst(t, 'bandpass', 900 * k, 380, 1.2, 0.2 * v, 0.07); burst(t + 0.02, 'highpass', 5200 * k, 2600, 0.8, 0.13 * v, 0.55); return sweep(t + 0.12, 'sine', 300 * k, 820 * k, 0.05, 0.05 * v, 0.45); },
    /** The beast heaves: a grunt from deep in the chest, and claws that let go of rock. */
    heave(t, k, v) {
        const o = ctx.createOscillator(), q = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(74 * k, t); o.frequency.linearRampToValueAtTime(112 * k, t + 0.1); o.frequency.exponentialRampToValueAtTime(52 * k, t + 0.42);
        q.type = 'bandpass'; q.Q.value = 1.4; q.frequency.setValueAtTime(330, t); q.frequency.linearRampToValueAtTime(620, t + 0.12); q.frequency.linearRampToValueAtTime(260, t + 0.42);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45); o.connect(q); q.connect(g); g.connect(master); o.start(t); o.stop(t + 0.46);
        burst(t, 'bandpass', 480, 700, 0.8, 0.12 * v, 0.35); burst(t + 0.1, 'bandpass', 1500 * k, 700, 1.6, 0.22 * v, 0.1); return burst(t + 0.2, 'bandpass', 1100 * k, 500, 1.8, 0.14 * v, 0.1);
    },
    /** A boulder comes down: the ground gives, the rock breaks, and the pieces roll. */
    rockfall(t, k, v) {
        sweep(t, 'sine', 88 * k, 27, 0.3, 0.75 * v, 0.6); burst(t, 'lowpass', 1300, 110, 0.7, 0.6 * v, 0.4); burst(t, 'bandpass', 2100 * k, 600, 0.9, 0.3 * v, 0.13); let last = null;
        for (let i = 0; i < 9; i++) { const at = t + 0.12 + i * 0.075 + fxRange(0, 0.05), s = (1 - i / 11) * v; last = burst(at, 'bandpass', fxRange(700, 2200), 420, 2.4, 0.26 * s, 0.07); }
        return last;
    },
    /** An arm goes over, and a long shaft cuts the air. */
    hurl(t, k, v) { burst(t, 'bandpass', 380 * k, 900, 1, 0.16 * v, 0.12); burst(t + 0.06, 'bandpass', 900 * k, 3200 * k, 2.2, 0.3 * v, 0.2); return burst(t + 0.2, 'bandpass', 2900 * k, 1100, 3, 0.13 * v, 0.4); },
    /** The point goes in, and the shaft hums. */
    impale(t, k, v) { burst(t, 'bandpass', 1700 * k, 500, 1.3, 0.4 * v, 0.07); sweep(t, 'sine', 170 * k, 60, 0.07, 0.5 * v, 0.16); sweep(t + 0.02, 'triangle', 118 * k, 112 * k, 0.4, 0.16 * v, 0.42); return sweep(t + 0.02, 'triangle', 126 * k, 119 * k, 0.4, 0.13 * v, 0.42); },
    /** A bolt goes into wood or straw. */
    thunk(t, k, v) { burst(t, 'bandpass', 1250 * k, 480, 1.6, 0.2 * v, 0.05); return sweep(t, 'triangle', 240 * k, 150 * k, 0.05, 0.14 * v, 0.1); },
    /** A storm hammer strikes: iron rings, and a small thunder breaks out of it. */
    storm(t, k, v) {
        for (const [f, a, d] of [[523, 0.2, 0.9], [1187, 0.12, 0.6], [1930, 0.07, 0.4]]) sweep(t, 'sine', f * k, f * k * 0.995, d * 0.4, a * v, d);
        burst(t, 'highpass', 5200, 1900, 0.7, 0.4 * v, 0.07); let last = null; for (let i = 0; i < 5; i++) last = burst(t + 0.03 + i * 0.05 + fxRange(0, 0.02), 'bandpass', fxRange(2200, 5200), 900, 1.4, (0.3 - 0.05 * i) * v, 0.05);
        sweep(t, 'sine', 110 * k, 34, 0.2, 0.55 * v, 0.4); heldNoise(t + 0.08, 1.1, v, 'lowpass', 420, 80, 0.6, 0.3); return last;
    },
    /** A barrel is let go: hoops creak, a strap slaps, and what is in it slops. */
    barrel(t, k, v) { sweep(t, 'sawtooth', 150 * k, 105 * k, 0.12, 0.07 * v, 0.2); burst(t + 0.05, 'bandpass', 900 * k, 420, 2.2, 0.3 * v, 0.08); return burst(t + 0.14, 'lowpass', 620 * k, 240, 1.4, 0.2 * v, 0.24); },
    /** It bursts: staves crack, and the fire takes a deep breath and runs out over the ground. */
    blaze(t, k, v) {
        burst(t, 'bandpass', 1700 * k, 500, 1.2, 0.5 * v, 0.08); burst(t + 0.05, 'bandpass', 2300 * k, 800, 2, 0.26 * v, 0.06); sweep(t + 0.03, 'sine', 96 * k, 30, 0.26, 0.6 * v, 0.5);
        heldNoise(t + 0.03, 1.5, v, 'lowpass', 1500, 260, 0.6, 0.42); let last = null; for (let i = 0; i < 9; i++) last = burst(t + 0.3 + i * 0.11 + fxRange(0, 0.07), 'highpass', fxRange(2200, 4200), 1500, 1, 0.1 * v * (1 - i / 11), 0.03); return last;
    },
    /** A great bird, content or at work: a low chirr in the throat. */
    chirr(t, k, v) { let last = null; for (let i = 0; i < 6; i++) last = sweep(t + i * 0.055, 'sawtooth', (230 + 14 * i) * k, (190 + 10 * i) * k, 0.02, 0.035 * v, 0.05); heldNoise(t, 0.6, v, 'bandpass', 620 * k, 380 * k, 1.4, 0.06); return last; },
    /** Breath through a long throat, in or out. */
    breath(t, k, v) { heldNoise(t, 0.75, v, 'bandpass', 340 * k, 620 * k, 1.3, 0.12); return heldNoise(t + 0.7, 0.95, v, 'bandpass', 560 * k, 210 * k, 1.1, 0.15); },
    /** Claws and shoulder against stone. */
    scrape(t, k, v) { burst(t, 'lowpass', 700, 120, 0.7, 0.45 * v, 0.2); return burst(t + 0.03, 'bandpass', 2600 * k, 1500 * k, 5, 0.3 * v, 0.28); },
};
let sizzled = 0;
/** One of them, `dist` world units from the player. */
export function playBeast(kind, dist = 0) {
    if (dist > 900) return;
    if (kind === 'sizzle') { const now = ctx?.currentTime ?? 0; if (now - sizzled < 0.07) return; sizzled = now; } // a mouthful is heard as a few
    counted(`beast.${kind}`); play(t => BEAST[kind](t + dist / SOUND_SPEED, fxRange(0.92, 1.08), (1 - dist / 950) ** 2));
}
/** The shriek of the Ashen Rider: two voices that slide past each other, and a cold breath under them. */
export function playShriek(vol = 1) {
    counted('shriek');
    play(t => {
        duckMusic(0.6, t); let last = null;
        for (const [f, d, pan] of [[1480, 1.5, -0.3], [1570, 1.42, 0.3], [740, 1.3, 0]]) { const o = ctx.createOscillator(), q = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner?.() ?? ctx.createGain(); if (p.pan) p.pan.value = pan; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.6, t); o.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.22); o.frequency.linearRampToValueAtTime(f * 1.1, t + 0.8); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + d); q.type = 'bandpass'; q.frequency.value = 2100; q.Q.value = 0.8; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11 * vol, t + 0.09); g.gain.setValueAtTime(0.11 * vol, t + 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(q); q.connect(g); g.connect(p); p.connect(master); o.start(t); o.stop(t + d); last ??= o; }
        heldNoise(t, 1.2, vol, 'bandpass', 1400, 3200, 1.6, 0.07); return last;
    });
}
/** The cry of the gryphon: an eagle's, far too large: it falls, breaks twice, and a lion growls under it. */
export function playGryphonCry(vol = 1) {
    counted('gryphonCry');
    play(t => {
        duckMusic(0.5, t); let last = null;
        for (const [at, f, d, a] of [[0, 1950, 0.75, 0.15], [0.62, 1750, 0.3, 0.1], [0.9, 1600, 0.45, 0.08]]) for (const off of [1, 1.507]) { const o = ctx.createOscillator(), shake = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain(), q = ctx.createBiquadFilter(), T = t + at; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * off * 0.7, T); o.frequency.exponentialRampToValueAtTime(f * off * 1.15, T + 0.07); o.frequency.exponentialRampToValueAtTime(f * off * 0.62, T + d); shake.frequency.value = 37; depth.gain.value = f * 0.05; shake.connect(depth); depth.connect(o.frequency); q.type = 'bandpass'; q.frequency.value = 2500; q.Q.value = 1.1; g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(a * vol, T + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, T + d); o.connect(q); q.connect(g); g.connect(master); o.start(T); shake.start(T); o.stop(T + d); shake.stop(T + d); last = o; }
        sweep(t + 0.05, 'sawtooth', 92, 58, 0.7, 0.12 * vol, 1.1); heldNoise(t, 1.1, vol, 'bandpass', 2100, 1200, 1.2, 0.09); return last;
    });
}
/** A great bronze bell (toybox/rooms/whitebellPlay.js): its partials, each with a slow beat. */
export function playGreatBell(vol = 1, hz = 98) {
    counted('greatBell');
    play(t => { let last = null; for (const [k, a, d] of [[0.5, 0.5, 5], [1, 1, 4], [1.19, 0.6, 3], [1.5, 0.4, 2.4], [2, 0.7, 2.6], [2.74, 0.35, 1.4], [4.07, 0.2, 0.8]]) for (const w of [1, 1.004]) last = sweep(t, 'sine', hz * k * w, hz * k * w * 0.999, d, 0.09 * a * vol, d); burst(t, 'bandpass', 2400, 900, 1, 0.08 * vol, 0.07); return last; });
}
/** Wood and iron on a gate, or stone on stone. */
export function playThud(vol = 1) {
    counted('thud');
    play(t => { burst(t, 'lowpass', 900, 90, 0.7, 0.5 * vol, 0.4); burst(t + 0.02, 'bandpass', 1900, 500, 1.2, 0.1 * vol, 0.12); return sweep(t, 'sine', 110, 34, 0.22, 0.6 * vol, 0.55); });
}

/** One toy turns into another: a cork, and a cloud. */
/** A child's tin drum: `strong` with both sticks. */
export function playToyDrum(strong = false) { counted('toyDrum'); play(t => { const k = strong ? 0.85 : fxRange(0.96, 1.08); sweep(t, 'sine', 230 * k, 118 * k, 0.09, strong ? 0.4 : 0.26, 0.2); return burst(t, 'bandpass', 1500 * k, 700, 1.2, strong ? 0.2 : 0.12, 0.09); }); }
export function playPoof(vol = 1) { counted('poof'); play(t => { sweep(t, 'sine', 210, 720, 0.07, 0.3 * vol, 0.1); burst(t, 'bandpass', 900, 2600, 1.4, 0.2 * vol, 0.12); return burst(t + 0.03, 'lowpass', 2400, 260, 0.6, 0.42 * vol, 0.5); }); }
/** Something falls into the water. */
export function playSplash(vol = 1) { counted('splash'); play(t => { sweep(t, 'sine', 190, 52, 0.16, 0.4 * vol, 0.22); burst(t, 'lowpass', 1500, 300, 0.6, 0.5 * vol, 0.35); return burst(t + 0.08, 'bandpass', 3200, 1100, 0.8, 0.2 * vol, 0.8); }); }

/** The phoenix's nova: a rising whoosh as the ring of fire bursts out. */
export function playNova(vol = 1) {
    counted('nova');
    play(t => heldNoise(t, 0.7, vol, 'bandpass', 300, 2600, 1.4, 0.35));
}
/** The phoenix reborn: a quick flare of rising tones. */
export function playRebirth() {
    counted('rebirth');
    play(t => { let last = null; [330, 440, 554, 659, 880, 1109].forEach((f, i) => { last = sweep(t + i * 0.07, 'triangle', f, f * 1.02, 0.4, 0.12, 0.5); }); return last; });
}
/** A minion latching on: a screech (a squelch for the kraken's squidlings). */
export function playScreech(kind) {
    counted('screech');
    play(t => (kind === 'squid' ? sweep(t, 'sawtooth', 620, 180, 0.25, 0.1, 0.3) : sweep(t, 'sawtooth', 1900, 850, 0.22, 0.09, 0.3)));
}

/** The small voices of the stream (toybox/rooms/streamPlay.js): 'frog', 'duckling', 'duck' or 'beaver'. */
export function playCritter(kind, vol = 1) {
    counted(kind);
    play(t => {
        const k = fxRange(0.9, 1.12), v = 0.12 * vol; let last = null;
        if (kind === 'frog') for (let i = 0; i < 7; i++) last = sweep(t + i * 0.026, 'square', 210 * k + i * 14, 120 * k, 0.02, v * 0.6, 0.032);
        else if (kind === 'duckling') for (let i = 0; i < 2; i++) last = sweep(t + i * 0.11, 'sine', 2300 * k, 3300 * k, 0.05, v * 0.8, 0.09);
        else if (kind === 'duck') for (let i = 0; i < 3; i++) { sweep(t + i * 0.19, 'square', 540 * k, 380 * k, 0.12, v * 0.35, 0.14); last = sweep(t + i * 0.19, 'sawtooth', 270 * k, 190 * k, 0.12, v * 0.6, 0.15); }
        else for (let i = 0; i < 4; i++) last = sweep(t + i * 0.075, 'sawtooth', (330 + 60 * (i % 2)) * k, 210 * k, 0.05, v * 0.6, 0.07); // he chatters through his teeth
        return last;
    });
}

/** The cat (toybox/rooms/christmasBosses.js): 'meow', 'hiss' or 'purr'. */
export function playCat(kind) {
    soundCounts[kind] = (soundCounts[kind] ?? 0) + 1;
    play(t => {
        if (kind === 'hiss') return burst(t, 'highpass', 2600, 4200, 0.8, 0.16, 0.5);
        if (kind === 'purr') { let end = t; for (let i = 0; i < 40; i++) end = sweep(t + i * 0.045, 'sawtooth', 62, 48, 0.03, 0.07, 0.04); return end; }
        sweep(t, 'sawtooth', 430, 760, 0.18, 0.06, 0.24); return sweep(t + 0.2, 'sawtooth', 760, 380, 0.34, 0.07, 0.4);
    });
}

// --- Missile warning tone (ui/threatTone.js): 0 off · 1 slow beeps · 2 fast beeps · 3 solid tone ---
let warn = null;
function createWarn() {
    const osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.value = 1000;
    const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2600;
    const gain = ctx.createGain(); gain.gain.value = 0;
    osc.connect(soft); soft.connect(gain); gain.connect(master); osc.start();
    return { osc, gain, phase: 0, on: false, level: 0 };
}
/** level: 0–3 (ui/threatTone.js THREAT); seconds: time since the last call, for the beep rhythm. */
export function updateWarningTone(level, seconds) {
    if (!ctx || ctx.state !== 'running') return;
    if (!warn) { if (!level) return; warn = createWarn(); }
    const now = ctx.currentTime;
    if (level !== warn.level) { warn.level = level; warn.phase = 0; warn.osc.frequency.setTargetAtTime([1000, 950, 1200, 1400][level], now, 0.01); }
    const rate = [0, 2.2, 7.5, 0][level]; // beeps per second
    let on = level === 3;
    if (rate) { warn.phase = (warn.phase + seconds * rate) % 1; on = warn.phase < 0.42; }
    if (on !== warn.on) { warn.on = on; warn.gain.gain.setTargetAtTime(on ? 0.055 : 0, now, 0.005); }
}

// --- Radio voices (hook 'talk', ui/questHud.js): a garbled syllable for each opening of the mouth ---
/** Who speaks how: [pitch in Hz, how much it wanders, first and second formant]; any other face gets the ace's voice. */
const VOICES = { cole: [112, 0.1, 560, 1250], voss: [205, 0.14, 640, 1700], archivist: [150, 0.06, 480, 1500], otto: [128, 0.3, 700, 1150], rook: [92, 0.08, 430, 980], unknown: [70, 0.03, 380, 820], signal: [330, 0.5, 900, 2300], ace: [165, 0.18, 610, 1400],
    'raid.button': [122, 0.16, 520, 1500], 'raid.tamtam': [290, 0.35, 780, 2100], 'raid.moss': [178, 0.22, 600, 1450], 'raid.frost': [96, 0.1, 350, 2300], 'raid.nightcap': [140, 0.28, 460, 1100], 'raid.rogal': [84, 0.22, 620, 1050], 'raid.stove': [62, 0.08, 400, 760], 'raid.archimoth': [74, 0.12, 450, 1700] };
export function playSyllable(face) {
    play(t => {
        const [f0, wander, a, b] = VOICES[face] ?? VOICES.ace, f = f0 * fxRange(1 - wander, 1 + wander), end = fxRange(0.07, 0.12), k = fxRange(0.8, 1.25);
        const osc = ctx.createOscillator(), g = ctx.createGain(), radio = ctx.createBiquadFilter();
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(f * 1.06, t); osc.frequency.linearRampToValueAtTime(f * 0.95, t + end);
        radio.type = 'highpass'; radio.frequency.value = 380; radio.connect(master);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.015); g.gain.linearRampToValueAtTime(0.0001, t + end); g.connect(radio);
        for (const hzOf of [a * k, b / k]) { const vowel = ctx.createBiquadFilter(); vowel.type = 'bandpass'; vowel.Q.value = 5; vowel.frequency.value = hzOf; osc.connect(vowel); vowel.connect(g); }
        osc.start(t); osc.stop(t + end);
        return osc;
    });
}
/** The voice of a face that belongs to one place only (ui/portraits.js addFace). */
export const addVoice = (face, voice) => { VOICES[face] = voice; };
