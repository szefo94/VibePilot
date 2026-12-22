/**
 * The one AudioContext and the mixing desk.
 *
 *   effects ─┐                         every short sound (audio.js, `master` there), the engine and the place's own sound
 *   music ───┴─ mix ─ limiter ─ output   the limiter only catches what would clip; the output is the Volume slider and Mute
 *
 * The context is made on the player's first gesture (the browsers' autoplay rule) and sleeps while the page is hidden.
 * `ctx` and `effects` are null until then: whoever makes sound checks audible() first, or waits for onAudio.
 */
import { onSettingChange, settings } from '../core/settings.js';

export let ctx = null, effects = null, music = null;
let output = null, dip = null;
const waiting = [];

export const masterLevel = () => (settings.muted ? 0 : settings.volume);
/** Can a sound on this channel ('effects' | 'music') be heard at all? */
export const audible = channel => !!ctx && ctx.state === 'running' && masterLevel() > 0 && settings[channel === 'music' ? 'musicVolume' : 'effectsVolume'] > 0;
/** Runs `fn` once there is an AudioContext. */
export function onAudio(fn) { if (ctx) fn(); else waiting.push(fn); }

/** The desk on any context: the page's own, or an OfflineAudioContext that writes a recording (tests/audio-browser.mjs). */
export function buildDesk(context) {
    const gain = value => { const g = context.createGain(); g.gain.value = value; return g; };
    const desk = { effects: gain(1), music: gain(1), dip: gain(1), output: gain(1) }, limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -5; limiter.knee.value = 4; limiter.ratio.value = 14; limiter.attack.value = 0.002; limiter.release.value = 0.16;
    desk.music.connect(desk.dip); desk.dip.connect(limiter); desk.effects.connect(limiter);
    limiter.connect(desk.output); desk.output.connect(context.destination);
    return desk;
}

function unlock() {
    if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        ctx = new AudioCtx();
        const desk = buildDesk(ctx);
        ({ effects, music, dip, output } = desk);
        output.gain.value = masterLevel(); effects.gain.value = settings.effectsVolume; music.gain.value = settings.musicVolume;
        for (const fn of waiting.splice(0)) fn();
    }
    if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
}
for (const type of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(type, unlock, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { // no engine and no music from a tab or a phone screen that is away
    if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
});
onSettingChange(key => {
    if (!ctx) return;
    if (key === 'muted' || key === 'volume') output.gain.setTargetAtTime(masterLevel(), ctx.currentTime, 0.02);
    if (key === 'effectsVolume') effects.gain.setTargetAtTime(settings.effectsVolume, ctx.currentTime, 0.02);
    if (key === 'musicVolume') music.gain.setTargetAtTime(settings.musicVolume, ctx.currentTime, 0.05);
});

/** The music steps back for a loud moment (0…1) and returns within a second. */
export function duckMusic(amount, at = ctx?.currentTime ?? 0) {
    if (!dip) return;
    dip.gain.setTargetAtTime(1 - 0.6 * Math.min(1, amount), at, 0.015);
    dip.gain.setTargetAtTime(1, at + 0.16, 0.28);
}

/** For tests/audio-browser.mjs: the page's own output, to record from. */
export const _desk = () => ({ output, dip });
