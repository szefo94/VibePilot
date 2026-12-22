/**
 * Procedural game sound effects (Web Audio API). One shared AudioContext is created on the first user
 * gesture (browser autoplay policy); every sound routes through a master gain with a persisted mute,
 * noise buffers are generated once and reused, and simultaneous voices are capped.
 */
import { onSettingChange, setSetting, settings } from './core/settings.js';
import { fxRandom, fxRange } from './core/offSeed.js';

const MAX_VOICES = 24;

let ctx = null, master = null, activeVoices = 0;
const masterGain = () => (settings.muted ? 0 : settings.volume);
/** The master level every sound is played at right now: 0 while muted, else the volume. Read-only, for the settings audit probe. */
export function _masterLevel() { return masterGain(); }
const noiseBuffers = new Map(); // `${duration}|${decay}` → AudioBuffer

function unlock() {
    if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        ctx = new AudioCtx();
        master = ctx.createGain();
        master.gain.value = masterGain();
        master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}
for (const type of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(type, unlock, { capture: true, passive: true });

/** Toggle mute (persisted in settings). Returns the new muted state. */
export function toggleMute() {
    setSetting('muted', !settings.muted);
    return settings.muted;
}
onSettingChange(key => {
    if ((key === 'muted' || key === 'volume') && master) master.gain.setTargetAtTime(masterGain(), ctx.currentTime, 0.02);
});

// Run a sound builder with the start time; skipped before unlock, while muted, or over the voice budget.
// The builder returns the node that ends last, which releases the voice.
function play(build) {
    if (!ctx || ctx.state !== 'running' || masterGain() === 0 || activeVoices >= MAX_VOICES) return;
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

// Green heart collectible — warm ascending C-E-G arpeggio (life gain feel)
export function _playCollectGreen() {
    play(t => {
        let last;
        [523, 659, 784].forEach((freq, i) => {
            const t0 = t + i * 0.07;
            const osc = ctx.createOscillator(), gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t0);
            gain.gain.setValueAtTime(0, t0);
            gain.gain.linearRampToValueAtTime(0.18, t0 + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
            osc.connect(gain); gain.connect(master);
            osc.start(t0); osc.stop(t0 + 0.25);
            last = osc;
        });
        return last;
    });
}

// Cyan tube orb — sharper higher ping (1100→550 Hz), shorter
export function _playCollectCyan() {
    play(t => sweep(t, 'sine', 1100, 550, 0.1, 0.18, 0.14));
}

// Yellow marker — warmer triangle wave, lower pitch (523→262 Hz), longer decay
export function _playCollectYellow() {
    play(t => sweep(t, 'triangle', 523, 262, 0.22, 0.25, 0.28));
}

// Enemy shot — short sawtooth "pew" (400→80 Hz, 90 ms)
export function _playEnemyShot() {
    play(t => sweep(t, 'sawtooth', 400, 80, 0.09, 0.10, 0.1));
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

export function _playPlayerHit() {
    play(t => {
        // Low thud — sine sweep downward; each layer ends on its own schedule
        const thud = sweep(t, 'sine', 130, 35, 0.18, 0.5, 0.22);
        // Short noise transient layered on top
        const src = noiseSource(0.05, 4);
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.35, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        src.connect(noiseGain); noiseGain.connect(master);
        src.start(t);
        return thud;
    });
}

// Kill confirmation — two quick rising pings, distinct from the hit click
export function _playKillConfirm() {
    play(t => {
        sweep(t, 'sine', 880, 1100, 0.06, 0.12, 0.09);
        return sweep(t + 0.07, 'sine', 1320, 1760, 0.06, 0.12, 0.12);
    });
}

// --- Continuous engine hum and wind (review §5.3): pitch and level follow airspeed; wind rises at high speed ---
let engine = null, engineUpdateAt = 0;
function createEngine() {
    const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 45;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 380;
    const engineGain = ctx.createGain(); engineGain.gain.value = 0;
    osc.connect(tone); tone.connect(engineGain); engineGain.connect(master); osc.start();
    const wind = noiseSource(2, 0); wind.loop = true;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.8;
    const windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(band); band.connect(windGain); windGain.connect(master); wind.start();
    return { osc, engineGain, windGain };
}
/** speedFraction: airspeed / max cruise speed (dives exceed 1); active: false in menus, while paused and after the run. */
export function updateEngineSound(speedFraction, active) {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now < engineUpdateAt) return; // ~10 automation updates per second is plenty
    engineUpdateAt = now + 0.1;
    if (!engine) { if (!active) return; engine = createEngine(); }
    const f = Math.max(0, Math.min(1.5, speedFraction));
    engine.osc.frequency.setTargetAtTime(38 + 70 * f, now, 0.2);
    engine.engineGain.gain.setTargetAtTime(active ? 0.03 + 0.04 * f : 0, now, 0.25);
    engine.windGain.gain.setTargetAtTime(active && f > 0.6 ? Math.min(0.08, (f - 0.6) * 0.12) : 0, now, 0.3);
}
export const engineSoundStarted = () => !!engine;

// --- Freaky mode (ui/bossHud.js): an air-raid siren when a boss appears, and its roar ---
export function playSiren() {
    play(t => {
        const osc = ctx.createOscillator(), gain = ctx.createGain(), lp = ctx.createBiquadFilter();
        osc.type = 'sawtooth'; lp.type = 'lowpass'; lp.frequency.value = 1800;
        for (let i = 0; i < 3; i++) { osc.frequency.setValueAtTime(420, t + i * 0.9); osc.frequency.linearRampToValueAtTime(980, t + i * 0.9 + 0.55); osc.frequency.linearRampToValueAtTime(420, t + i * 0.9 + 0.9); }
        gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.09, t + 0.25);
        gain.gain.setValueAtTime(0.09, t + 2.4); gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
        osc.connect(lp); lp.connect(gain); gain.connect(master);
        osc.start(t); osc.stop(t + 2.8);
        return osc;
    });
}
export function playBossRoar() {
    play(t => {
        const src = noiseSource(1.6, 1.2), lp = ctx.createBiquadFilter(), g = ctx.createGain();
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(160, t + 1.5);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
        src.connect(lp); lp.connect(g); g.connect(master); src.start(t);
        sweep(t, 'sawtooth', 110, 48, 1.3, 0.12, 1.5);
        return src;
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
