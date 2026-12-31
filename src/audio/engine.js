/**
 * The jet: four seamless beds (synth.js), mixed by how it is flown.
 *   turbine   the whine of the fans: its pitch follows the speed          roar      the core, always there
 *   burner    the same roar, brighter and louder, with the throttle open  wind      over the canopy: speed, and harder in a tight turn
 */
import { audible, ctx, effects, onAudio } from './mixer.js';
import { sample, want } from './samples.js';

let beds = null, updateAt = 0;
function bed(name, type, hz, q) {
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = sample(name).buffer; src.loop = true;
    filter.type = type; filter.frequency.value = hz; filter.Q.value = q; gain.gain.value = 0;
    src.connect(filter); filter.connect(gain); gain.connect(effects); src.start();
    return { src, filter, gain };
}
onAudio(() => want([['turbine', 0], ['roar', 0], ['wind', 0]]));

/**
 * Once per rendered frame. speedFraction: airspeed / max cruise speed (dives exceed 1); active: false in menus, while paused
 * and after the run; `feel`: { power: throttle 0…1.25, g: how hard the plane turns 0…1, nitro: its push 0…1 } (player/exhaust.js);
 * the last one a craft's own voice beside the jet's (player/craft.js `engine`).
 */
export function updateEngineSound(speedFraction, active, { power = 0.5, g = 0, nitro = 0 } = {}, { turbine = 1, roar = 1, rate = 1, wind = 1 } = {}) {
    if (!audible('effects')) return;
    const now = ctx.currentTime;
    if (now < updateAt) return; // ~12 automation updates per second is plenty
    updateAt = now + 0.08;
    if (!beds) {
        if (!active || !sample('turbine') || !sample('roar') || !sample('wind')) return;
        beds = { turbine: bed('turbine', 'lowpass', 2400, 0.5), roar: bed('roar', 'lowpass', 420, 0.5), burner: bed('roar', 'bandpass', 620, 0.4), wind: bed('wind', 'lowpass', 2600, 0.3) };
        beds.burner.src.playbackRate.value = 0.83; // the same bed twice, out of step
    }
    const f = Math.max(0, Math.min(1.8, speedFraction)), burn = Math.max(0, Math.min(1, (power - 0.7) / 0.5)), on = active ? 1 : 0;
    const to = (param, value, s) => param.setTargetAtTime(value, now, s);
    to(beds.turbine.src.playbackRate, rate * (0.62 + 0.42 * f + 0.1 * burn + 0.22 * nitro), 0.3); to(beds.turbine.filter.frequency, 1100 + 1700 * f, 0.3); to(beds.turbine.gain.gain, on * turbine * (0.02 + 0.014 * f), 0.25);
    to(beds.roar.filter.frequency, 260 + 330 * f, 0.25); to(beds.roar.gain.gain, on * roar * (0.1 + 0.07 * f), 0.25);
    to(beds.burner.gain.gain, on * roar * 0.2 * burn * (1 + 0.8 * nitro), 0.12);
    to(beds.wind.src.playbackRate, 0.75 + 0.4 * f + 0.2 * g, 0.2); to(beds.wind.gain.gain, on * wind * Math.min(0.2, 0.09 * Math.max(0, f - 0.45) + 0.13 * Math.max(0, g - 0.3) * Math.min(1, f)), 0.15);
}
export const engineSoundStarted = () => !!beds;
