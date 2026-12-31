/**
 * Boss fights in phases, each opening the next.
 *
 *   phases(hp, list)   the fight as a list → { index, count, step(dt), take(amount), note(), aim(), trigger() }
 *       A phase is { title, sub, note, aim, enter, step, open, floor, done, trigger }, all optional:
 *         floor     the boss's HP at which it ends. Only a phase with a floor lets the boss be hurt, and never below it
 *         open()    is the boss open to shots just now? (default: yes, where there is a floor)
 *         done()    what ends it instead: its parts are gone, a trigger was set off
 *         trigger() the trigger or cargo the player has to go for now (triggers.js), or null: it need not be part of the boss
 *         note, aim the line on the HUD (text or a function), and the point to go for
 *         title     shown large when the phase begins, over `sub`
 *       `hp` is a function: the boss's own HP now. `take` goes into the unit's `resist`: what gets through
 *   mount(o)           a part of a boss that is shot off by itself: a unit of its own that sits at a place of its `parent` →
 *                      { unit, alive, at, seat() }; the boss calls seat() after it has moved. `open()`: can it be hurt yet?
 *   shaken(parts, share)   lets a share of what hits the armour through to the parts
 *   nearest(parts)     the living part nearest to the plane, or null
 *   armour(fight, at, shake)   a boss's `resist`; sumHp(parts), alive(parts): what is left of them
 */
import { _playKillConfirm } from '../audio.js';
import { beginHits } from '../combat/hits.js';
import { tr } from '../core/i18n.js';
import { sparkle } from '../effects/particles.js';
import { plane } from '../player/plane.js';
import { banner } from './hud.js';
import { makeUnit } from './toys.js';

const STEEL = [0.75, 0.85, 1];
const _q = new THREE.Quaternion(), _turn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

export function phases(hp, list) {
    const me = {
        index: 0, count: list.length,
        get now() { return list[me.index]; },
        step(dt) {
            const p = me.now;
            p.step?.(dt);
            if (me.index === list.length - 1 || !(p.done ? p.done() : hp() <= p.floor)) return;
            me.index++; const next = me.now;
            next.enter?.();
            if (next.title) { banner(next.title, next.sub ?? ''); _playKillConfirm(); }
        },
        take(amount) {
            const p = me.now;
            return p.floor === undefined || (p.open && !p.open()) ? 0 : Math.max(0, Math.min(amount, hp() - p.floor));
        },
        note() { const { note } = me.now; return tr`Phase ${me.index + 1}/${list.length}: ${typeof note === 'function' ? note() : note ?? ''}`; },
        aim: () => me.now.aim(),
        trigger: () => me.now.trigger?.() ?? null,
    };
    list[0].enter?.();
    return me;
}

export function mount({ parent, mesh, at, ry = 0, scale = 1, name, hp, color, radius = 24, labelY = 30, open = null }) {
    const group = new THREE.Group(), spot = new THREE.Vector3(...at);
    group.add(mesh); group.scale.setScalar(scale);
    const me = {
        unit: makeUnit({ group, name, hp, color, labelY, radius, think() {}, resist: open && (amount => (open() ? amount : 0)) }), at: group.position,
        get alive() { return me.unit.hp > 0; },
        seat() {
            if (!me.alive) return;
            parent.updateWorldMatrix(true, false);
            group.position.copy(spot).applyMatrix4(parent.matrixWorld);
            group.quaternion.copy(parent.getWorldQuaternion(_q)).multiply(_turn.setFromAxisAngle(UP, ry));
        },
    };
    me.unit.isPart = true; // (of a boss: hardmode.js)
    me.seat();
    return me;
}
/**
 * Armour that shakes what it holds: `share` of what rings off the boss goes to the living part nearest to the plane, so
 * that fire a little off the mark is not for nothing. → { add(amount), step() }: step() deals it, outside the hit scans.
 */
export function shaken(parts, share) {
    let owed = 0;
    return { add(n) { if (parts.some(c => c.alive)) owed += n * share; }, step() {
        const c = owed > 0 && nearest(parts);
        if (c) { const hits = beginHits('missile', { echo: true }); hits.damage(c.unit, owed); hits.finish(); }
        owed = 0;
    } };
}
export function nearest(parts) {
    let best = null, bestSq = Infinity;
    for (const c of parts) { const d = c.at.distanceToSquared(plane.position); if (c.alive && d < bestSq) { bestSq = d; best = c; } }
    return best;
}

let clinkAt = -Infinity;
/** The shot rang off the armour: say so where the player looks. */
function clink(at) {
    if (performance.now() - clinkAt < 160) return;
    clinkAt = performance.now();
    sparkle(at, STEEL, 5);
}
/** A boss's `resist`: what the phase lets through; where that is nothing, a clink at `at()` and a `shake` for its parts. */
export const armour = (fight, at, shake = null) => amount => { const n = fight().take(amount); if (!(n > 0)) { clink(at()); shake?.add(amount); } return n; };
export const SHAKE = 0.35;
export const sumHp = parts => parts.reduce((sum, c) => sum + Math.max(0, c.unit.hp), 0);
export const alive = parts => parts.filter(c => c.alive).length;
