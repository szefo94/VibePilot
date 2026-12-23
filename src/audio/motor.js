/**
 * The motor of whatever is driven in place of the plane (player/vehicle.js `sound`): two detuned waves through a filter,
 * chopped by the turning of a screw, a rotor or an exhaust.
 *   { wave: 'sawtooth', hz: [idle, full], cut: [idle, full], beat: [idle, full], depth: 0…1, gain: [idle, full] }
 */
import { audible, ctx, effects } from './mixer.js';

let on = null, nextAt = 0;
function build(s) {
    const a = ctx.createOscillator(), b = ctx.createOscillator(), beat = ctx.createOscillator(), depth = ctx.createGain(), chop = ctx.createGain(), filter = ctx.createBiquadFilter(), out = ctx.createGain();
    a.type = b.type = s.wave ?? 'sawtooth'; b.detune.value = 14; beat.type = 'sine'; filter.type = 'lowpass'; filter.Q.value = 0.8;
    chop.gain.value = 1 - (s.depth ?? 0.4) / 2; depth.gain.value = (s.depth ?? 0.4) / 2; out.gain.value = 0;
    beat.connect(depth); depth.connect(chop.gain); a.connect(filter); b.connect(filter); filter.connect(chop); chop.connect(out); out.connect(effects);
    for (const o of [a, b, beat]) o.start();
    return { sound: s, a, b, beat, filter, out, stop() { out.gain.setTargetAtTime(0, ctx.currentTime, 0.15); for (const o of [a, b, beat]) o.stop(ctx.currentTime + 1); } };
}
/** Once per rendered frame: `sound` of what is driven, or null; `rev` 0…1. */
export function updateMotor(sound, rev = 0, active = true) {
    if (on && on.sound !== sound) { on.stop(); on = null; }
    if (!sound || !audible('effects')) return;
    const now = ctx.currentTime;
    if (now < nextAt) return;
    nextAt = now + 0.06;
    on ??= build(sound);
    const at = ([lo, hi]) => lo + (hi - lo) * Math.max(0, Math.min(1, rev)), to = (p, v) => p.setTargetAtTime(v, now, 0.12);
    to(on.a.frequency, at(sound.hz)); to(on.b.frequency, at(sound.hz) * 1.5); to(on.beat.frequency, at(sound.beat ?? [6, 18])); to(on.filter.frequency, at(sound.cut ?? [300, 900]));
    to(on.out.gain, active ? at(sound.gain ?? [0.03, 0.07]) : 0);
}
