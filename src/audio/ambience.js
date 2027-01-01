/**
 * What a place sounds like when nothing happens: a quiet bed, and small sounds of its own now and then.
 *   islands: the sea when flying low over it, crickets over land at night · indoors: the room, a clock, a dripping tap, a
 *   computer, rain on the attic's roof · outdoors: birds. A Toybox place without an entry gets the plain room.
 */
import { fxRandom, fxRange } from '../core/offSeed.js';
import { audible, ctx, effects } from './mixer.js';
import { sample, want } from './samples.js';

/** One short sound of a place at time t: a sine that glides through `path` ([seconds, Hz], …), once per entry of `times`. */
function chirp(t, path, peak, pan, times = [0]) {
    const out = ctx.createStereoPanner?.() ?? ctx.createGain();
    if (out.pan) out.pan.value = pan;
    out.connect(effects);
    let osc;
    for (const at of times) {
        osc = ctx.createOscillator(); const g = ctx.createGain(), end = path.at(-1)[0];
        path.forEach(([s, hz], i) => (i ? osc.frequency.exponentialRampToValueAtTime(hz, t + at + s) : osc.frequency.setValueAtTime(hz, t + at)));
        g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(peak, t + at + end * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + at + end);
        osc.connect(g); g.connect(out); osc.start(t + at); osc.stop(t + at + end + 0.02);
    }
    osc.onended = () => out.disconnect();
}
const side = () => fxRange(-0.8, 0.8);
const birds = { every: [2.5, 7], play(t) {
    const f = fxRange(2300, 3900), n = 1 + Math.floor(fxRandom() * 4);
    chirp(t, fxRandom() < 0.5 ? [[0, f], [0.05, f * 1.35], [0.12, f * 0.9]] : [[0, f * 1.2], [0.09, f * 0.8]], 0.022, side(), Array.from({ length: n }, (_, i) => i * fxRange(0.13, 0.2)));
} };
const bubbles = { every: [1.2, 4.5], play(t) { const f = fxRange(300, 620); chirp(t, [[0, f], [0.09, f * 1.9]], 0.03, side(), Array.from({ length: 2 + Math.floor(fxRandom() * 5) }, (_, i) => i * fxRange(0.09, 0.15))); } };
const only = (when, s) => ({ every: s.every, play(t, air) { if (when(air)) s.play(t); } });
let tock = 0;
const clock = { every: [1, 1], play(t) { const f = tock++ % 2 ? 1900 : 2300; chirp(t, [[0, f], [0.012, f * 0.7]], 0.02, 0.4); } };
const drip = { every: [1.6, 6], play(t) { const f = fxRange(700, 1300); chirp(t, [[0, f], [0.03, f * 0.8], [0.09, f * 1.9]], 0.035, side(), fxRandom() < 0.3 ? [0, 0.17] : [0]); } };
const beeps = { every: [6, 15], play(t) { const f = fxRange(900, 1500); chirp(t, [[0, f], [0.05, f]], 0.008, -0.5, [0, 0.09, 0.21].slice(0, 1 + Math.floor(fxRandom() * 3))); } };
const creak = { every: [7, 18], play(t) { const f = fxRange(150, 260); chirp(t, [[0, f], [0.25, f * 1.3], [0.5, f * 0.9]], 0.03, side()); } };
const moan = { every: [9, 20], play(t) { const f = fxRange(70, 120); chirp(t, [[0, f], [0.9, f * 1.7], [2.2, f * 0.8]], 0.05, side()); } }; // something large, far away
const horns = { every: [11, 24], play(t) { const f = fxRange(150, 190); chirp(t, [[0, f], [0.35, f * 1.01], [1.5, f]], 0.022, side(), [0, 1.7].slice(0, 1 + Math.floor(fxRandom() * 2))); } }; // of an army

let wet = 0;
/** How hard it rains there, 0 … 1 (toybox/rooms/roztoczePlay.js). */
export const rainFalls = k => { wet = k; };

const PLACES = {
    islands: { beds: ['surf', 'crickets'], mix: ({ low, water, night }) => [0.13 * low * water, night ? 0.02 * low * (1 - water) : 0] },
    room: { beds: ['room'], mix: () => [0.03], now: [clock] },
    sandbox: { beds: ['wind'], mix: () => [0.022], now: [birds] },
    playground: { beds: ['wind'], mix: () => [0.018], now: [birds] },
    gamer: { beds: ['computer'], mix: () => [0.04], now: [beeps] },
    bathroom: { beds: ['room'], mix: () => [0.035], now: [drip] },
    attic: { beds: ['rain', 'wind'], mix: () => [0.05, 0.02], now: [creak] },
    kitchen: { beds: ['room'], mix: () => [0.035], now: [clock, drip] },
    treehouse: { beds: ['wind', 'crickets'], mix: () => [0.025, 0.006], now: [birds, creak] },
    classroom: { beds: ['room'], mix: () => [0.03], now: [clock] },
    fort: { beds: ['room', 'computer'], mix: () => [0.03, 0.012], now: [clock, creak] },
    garden: { beds: ['wind', 'crickets'], mix: () => [0.02, 0.03], now: [creak] },
    planetarium: { beds: ['room', 'computer'], mix: () => [0.025, 0.014], now: [creak] },
    lake: { beds: ['wind', 'surf', 'room'], mix: ({ under }) => (under ? [0, 0.012, 0.06] : [0.014, 0.05, 0]), now: [only(a => !a.under, birds), only(a => !a.under, drip), only(a => a.under, bubbles)] },
    deep: { beds: ['computer', 'room'], mix: () => [0.02, 0.03], now: [creak, bubbles, moan] },
    aquarium: { beds: ['room', 'computer'], mix: () => [0.035, 0.008], now: [bubbles, clock] },
    stream: { beds: ['surf', 'wind'], mix: () => [0.05, 0.012], now: [birds, drip, bubbles] },
    christmas: { beds: ['room', 'wind'], mix: () => [0.03, 0.01], now: [clock] },
    railway: { beds: ['room'], mix: () => [0.035], now: [drip, creak] }, // (its clock stands still)
    snow: { beds: ['wind'], mix: () => [0.03], now: [birds] },
    pond: { beds: ['wind'], mix: () => [0.026], now: [creak] },
    camp: { beds: ['wind', 'crickets', 'surf'], mix: () => [0.012, 0.03, 0.008], now: [creak] },
    clinic: { beds: ['room'], mix: () => [0.032], now: [clock] },
    hillfort: { beds: ['wind', 'crickets'], mix: () => [0.026, 0.006], now: [birds, creak] },
    pastry: { beds: ['room', 'wind'], mix: () => [0.03, 0.008], now: [clock] },
    birthday: { beds: ['room'], mix: () => [0.05], now: [clock, creak] },
    yard: { beds: ['wind'], mix: () => [0.018], now: [birds, drip] },
    blocks: { beds: ['room'], mix: () => [0.03], now: [birds, creak] },
    scrap: { beds: ['wind'], mix: () => [0.022], now: [creak, birds] },
    fossil: { beds: ['wind', 'crickets'], mix: () => [0.016, 0.014], now: [birds, drip] },
    field: { beds: ['wind', 'crickets'], mix: () => [0.02, 0.008], now: [birds] },
    wheat: { beds: ['wind', 'crickets'], mix: () => [0.026, 0.02], now: [birds] },
    roztocze: { beds: ['wind', 'crickets', 'rain'], mix: () => [0.022 + 0.03 * wet, 0.014 * (1 - wet), 0.09 * wet], now: [only(() => wet < 0.2, birds)] },
    desert: { beds: ['wind'], mix: () => [0.075], now: [creak, moan] },
    billiards: { beds: ['wind', 'crickets'], mix: () => [0.018, 0.01], now: [birds] },
    snooker: { beds: ['crickets', 'wind'], mix: () => [0.03, 0.01], now: [creak] },
    hockey: { beds: ['wind'], mix: () => [0.022], now: [creak] },
    barn: { beds: ['wind', 'crickets'], mix: () => [0.022, 0.012], now: [birds] },
    rug: { beds: ['room'], mix: () => [0.03], now: [clock, birds] },
    toyshop: { beds: ['room', 'wind'], mix: () => [0.028, 0.012], now: [clock, creak] },
    belfry: { beds: ['wind', 'room'], mix: () => [0.022, 0.02], now: [clock, creak] },
    cafe: { beds: ['room'], mix: () => [0.035], now: [clock, drip] },
    fair: { beds: ['wind'], mix: () => [0.02], now: [birds] },
    whitebell: { beds: ['wind'], mix: () => [0.05], now: [horns, moan] },
    raid: { beds: ['wind'], mix: () => [0.045], now: [birds, moan] },
    workshop: { beds: ['room'], mix: () => [0.035], now: [clock, creak] },
};
let beds = null, due = [], updateAt = 0;
/** Once per rendered frame. `air`: { low 1 at the ground … 0 high up, water 1 over the sea … 0 inland, night, under: in the submarine }. */
export function updateAmbience(place, active, air) {
    if (!audible('effects')) return;
    const now = ctx.currentTime, p = PLACES[place] ?? PLACES.room;
    if (now < updateAt) return;
    updateAt = now + 0.15;
    if (!beds) {
        want(p.beds.map(name => [name, 0]));
        if (!active || !p.beds.every(name => sample(name))) return;
        beds = p.beds.map(name => { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = sample(name).buffer; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(effects); src.start(); return g; });
        due = (p.now ?? []).map(() => now + 1);
    }
    p.mix(air).forEach((v, i) => beds[i].gain.setTargetAtTime(active ? v : 0, now, 0.5));
    if (active) p.now?.forEach((s, i) => { if (now >= due[i]) { due[i] = now + fxRange(...s.every); s.play(now + 0.02, air); } });
}
