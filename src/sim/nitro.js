/**
 * Nitro: a store of extra push for the plane, as numbers. PURE: no imports, so that tests/nitro.mjs can load it.
 * Held, it burns for a few seconds; let go, it waits a moment and then fills up slowly. Burnt out, it lights again only
 * after the key was let go and some of it is back, so holding the key all the time gains nothing.
 */
export const NITRO = Object.freeze({
    burn: 3,        // seconds a full store lasts
    refill: 14,     // seconds to fill up from empty
    wait: 1,        // seconds after a burn before it starts to fill
    relight: 0.25,  // burnt out, this much has to be back
    rise: 0.12, fall: 0.05,         // the share of the way to full push, and back to none, covered per frame
    arcade: 0.6, classic: 0.5,      // the speed on top at full push, world units per frame (config.js maxSpeed is 0.8; arcade boost 1.5)
});
/** charge 0…1 · on: burning now · out: burnt out, not to be lit yet · power 0…1: the push, eased · extra: the speed it adds now */
export const createNitro = () => ({ charge: 1, on: false, out: false, wait: 0, power: 0, extra: 0 });
/** One simulated step of `dt` frames (60 a second). → 'lit' or 'out' in the step where that happens, else null */
export function stepNitro(n, dt, held) {
    const was = n.on; let said = null;
    if (n.out && !held && n.charge >= NITRO.relight) n.out = false;
    n.on = held && !n.out && n.charge > 0;
    if (n.on) {
        if (!was) said = 'lit';
        n.charge = Math.max(0, n.charge - dt / (NITRO.burn * 60)); n.wait = NITRO.wait * 60;
        if (n.charge === 0) { n.on = false; n.out = true; said = 'out'; }
    } else if (n.wait > 0) n.wait -= dt;
    else n.charge = Math.min(1, n.charge + dt / (NITRO.refill * 60));
    n.power += ((n.on ? 1 : 0) - n.power) * (1 - Math.pow(1 - (n.on ? NITRO.rise : NITRO.fall), dt));
    if (!n.on && n.power < 0.002) n.power = 0;
    return said;
}
