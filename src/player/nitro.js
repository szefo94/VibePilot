/**
 * The plane's nitro (rules and numbers: sim/nitro.js): the key `nitro`, a pad's button, NITRO on a phone. Every aircraft of the
 * single-player game has it; a beast that is ridden and the vehicles have none, and online the server knows no such speed.
 * flight.js takes `extra` off the speed before a flight model runs and puts it back on after, so neither model knows of it.
 */
import { playNitro } from '../audio.js';
import { state } from '../state.js';
import { NITRO, createNitro, stepNitro } from '../sim/nitro.js';
import { craft } from './craft.js';
import { ONLINE } from './online.js';

export const nitro = createNitro();
/** Has what is flown here any? (A vehicle has not: who asks knows whether one is driven.) */
export const hasNitro = () => !ONLINE && !craft.now?.flight;
/** The speed without the nitro's share: what an automatic throttle has to go by, or it would brake against it. */
export const ownSpeed = () => state.speed - nitro.extra;
/** A new flight begins: full, and nothing burning. */
export function freshNitro() { Object.assign(nitro, createNitro()); }
/** One simulated step. `arcade`: which flight model it pushes; `share` 0…1: how much of the push is wanted (the co-pilot slows down before a target). */
export function burnNitro(dt, held, arcade, share = 1) {
    const said = stepNitro(nitro, dt, held);
    if (said) playNitro(said);
    nitro.extra = nitro.power * share * (arcade ? NITRO.arcade : NITRO.classic);
}
