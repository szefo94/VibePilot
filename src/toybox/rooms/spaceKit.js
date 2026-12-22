/**
 * What the three places with a space theme share (fort.js, garden.js, planetarium.js): small helpers of their stages and models.
 *
 *   V([x, y, z])            a point with y measured from the floor
 *   near, rnd, ease, pick   a value moved by at most `rate`; a random number; a soft 0 … 1; a repeatable random number of an index
 *   asTarget(trigger)       a trigger as the pointer and the scripted pilot see a target
 *   nearest(units), clear(units)   where the living one nearest to the plane is, or null; all of them gone, unpaid
 *   smooth(room)            → (key, build, look): a baked model with round shading (toybox/models.js model)
 *   burst(at, n, o)         n particles out of a point in all directions
 *   bossStage(prepare)      the stage of a boss who is ticked once a step
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { PUFF, emit } from '../../effects/particles.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { model } from '../models.js';
import { STAGES } from '../stages.js';

export const TAU = Math.PI * 2;
export const V = ([x, y, z]) => new THREE.Vector3(x, groundLevel + y, z);
export const near = (a, b, rate) => a + Math.max(-rate, Math.min(rate, b - a)), rnd = (a, b) => a + Math.random() * (b - a), clamp01 = k => Math.max(0, Math.min(1, k)), ease = k => k * k * (3 - 2 * k);
export const pick = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

export const asTarget = t => ({ group: { position: t.at }, get hp() { return t.armed ? 1 : 0; }, set hp(v) { if (v <= 0) t.rest(); } });
export const nearest = list => list.reduce((a, b) => (a && a.group.position.distanceToSquared(plane.position) <= b.group.position.distanceToSquared(plane.position) ? a : b), null)?.group.position ?? null;
export const clear = units => { for (const u of units) if (u.hp > 0) { u.hp = 0; destroyAirUnit(u, { reward: false }); } };

export const smooth = room => (key, build, { emissive = 0, ...look } = {}) => {
    const m = model(`${room}.${key}`, build);
    Object.assign(m.material, { flatShading: false, roughness: 0.5, metalness: 0.03, side: THREE.DoubleSide, ...look });
    m.material.emissive.set(emissive);
    return m;
};
export function burst(at, n, { kind = PUFF, v = 90, up = 40, ...o } = {}) {
    for (let i = 0; i < n; i++) emit(kind, at.x, at.y, at.z, { vx: rnd(-v, v), vy: rnd(-v, v) + up, vz: rnd(-v, v), drag: 1.2, life: rnd(0.8, 1.6), s0: 5, s1: 14, a: 0.8, ...o });
}
export const bossStage = prepare => (stage, tools) => {
    prepare(tools.run);
    const fight = STAGES.boss(stage, tools);
    return { ...fight, step(dt, s) { fight.step(dt, s); fight.boss.tick(dt); } };
};
