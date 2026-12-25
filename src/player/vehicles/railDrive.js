/**
 * The pure half of the engine (player/vehicles/train.js): gas and brake, and which points the one key throws. No three.js: tests run it in node.
 *
 *   gas(v, forward, dt, { top })     the speed after a step. Ahead, brake; from a standstill the brake goes on into reverse, which is slow
 *   choose(net, train, v, o)         → { node, why: 'ahead' | 'behind' | 'chaser' | 'meets', sign, armed } or null: the points the key is for now.
 *                                      set: they lie as they should for him already
 *                                      sign: which way whoever comes to them runs through (1: as we do, -1: against us); armed: we still stand on them
 *       o.chaser    a train that is after us: the points between it and our tail that lead into a dead end come before all others
 *       o.meets     { train, sign, node }: one that comes the other way, and the points it has to be turned aside at
 */
import { look } from '../../sim/rails.js';

export const PULL = 0.034, BRAKE = 0.058, ROLL = 0.006, TOP = Object.freeze({ plain: 3.8, coal: 4.4, back: 1.7 }), SEES = 560, BEHIND = 150, EARLY = 22;
const toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

export function gas(v, forward, dt, { top = TOP.plain } = {}) {
    if (forward > 0.05) return toward(v, top * forward, (v < 0 ? BRAKE : v > top * forward ? ROLL * 3 : PULL) * dt);
    if (forward < -0.05) return v > 0 ? Math.max(0, v - BRAKE * dt) : toward(v, TOP.back * forward, 0.03 * dt);
    return toward(v, 0, (v < 0 ? ROLL * 4 : ROLL) * dt);
}
const free = n => n.facing && !n.node.locked;
export function choose(net, train, v, { chaser = null, meets = null, dead = [] } = {}) {
    if (chaser) {
        const n = look(net, chaser, 1, 900).nodes.filter(q => free(q) && dead.includes(q.node.id) && q.d > EARLY)[0];
        if (n && (train.under(n.node) || behind(net, train, n.node))) return { node: n.node, why: 'chaser', sign: 1, armed: train.under(n.node), set: n.node.set === 1 };
    }
    if (meets && !meets.node.locked) return { node: meets.node, why: 'meets', sign: meets.sign, armed: false };
    const front = look(net, train, 1, SEES).nodes.find(q => free(q) && q.d > 4), back = look(net, train, -1, v < -0.05 ? SEES : BEHIND).nodes.find(q => free(q) && q.d > 2);
    if (back && (v < 0.6 || !front)) return { node: back.node, why: 'behind', sign: 1, armed: false };
    return front ? { node: front.node, why: 'ahead', sign: 1, armed: false } : null;
}
/** Have we just come over those points? */
const behind = (net, train, node) => look(net, train, -1, 700).nodes.some(q => q.node === node);
