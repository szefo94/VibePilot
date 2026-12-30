/**
 * Hardmode in the Toybox: a boss as toybox/bosses.js has built him, given a duel (combat/duel.js) on top of his fight.
 *
 *   arm(kind, made)   → the duel, or null where he has none (duels.js). What it changes in him:
 *       his units   every hit is counted, and does as much as his state allows (unit.blow, combat/hits.js); parts too, also those of later phases
 *       his pace    he goes on more slowly while he strikes, and hardly at all while he is open. Not in a phase that is work rather than
 *                   a fight (hold the lid, carry the key): there it would only make the work longer
 *       a crash     gives him back what he had lost in this phase: his strength, his parts and his poise
 *       more of him he has TOUGH times his strength, and does two things with the room he is in (duelPlaces.js)
 *   placed(spec, unit)  one of these with its furniture looked up
 *   duelStatus()      for his bar: the duel's status while there is one
 */
import { createDuel } from '../combat/duel.js';
import { damagePlayer } from '../combat/collision.js';
import { airUnits } from '../entities/registry.js';
import { hardMode } from '../game/hardmode.js';
import { onHook } from '../game/hooks.js';
import { vehicle, velocity } from '../player/vehicle.js';
import { losFrom } from '../sim/planeContact.js';
import { state } from '../state.js';
import { updateUnitLabel } from '../ui/labels.js';
import { solidWorld } from '../world/solidWorld.js';
import { FEATS_OF, TOUGH } from './duelPlaces.js';
import { DUELS } from './duels.js';
import { hush } from './toys.js';

const RANGE = 650, _d = new THREE.Vector3();
let live = null;

/** Nothing solid between the two points: furniture is cover, but not what he sits in himself (a clock, a dam, a hill of earth). */
export function clear(from, to) {
    const sw = solidWorld(); if (!sw) return true;
    const far = _d.subVectors(to, from).length(); _d.normalize(); let out = 0;
    while (out < Math.min(200, far) && sw.solids.hit(from.x + _d.x * out, from.y + _d.y * out, from.z + _d.z * out, 0.5, 0) !== 0) out += 20;
    return losFrom(sw.solids, from.x + _d.x * out, from.y + _d.y * out, from.z + _d.z * out, _d.x, _d.y, _d.z, to.x, to.y, to.z, 0);
}

const _q = new THREE.Vector3();
/** A solid of the map as a place: its middle, half its width, foot and top. */
function thing(o) {
    if (o.k === 'box') return { x: (o.min[0] + o.max[0]) / 2, z: (o.min[2] + o.max[2]) / 2, r: Math.max(o.max[0] - o.min[0], o.max[2] - o.min[2]) / 2, y0: o.min[1], y1: o.max[1] };
    if (o.k === 'cyl') return { x: o.cx, z: o.cz, r: o.r, y0: o.y0, y1: o.y1 };
    const h = o.k === 'sph' ? [o.r, o.r, o.r] : o.half; return { x: o.c[0], z: o.c[2], r: Math.max(h[0], h[2]), y0: o.c[1] - h[1], y1: o.c[1] + h[1] };
}
/** A feat of duelPlaces.js with its things looked up in the room as it is now: points in the world. */
export function placed(spec, unit) {
    const sw = solidWorld(), all = sw.arena.solids, floor = sw.arena.floor, above = o => new THREE.Vector3(o.x, spec.low ? floor + 4 : o.y1 + 24, o.z), named = id => all.find(o => o.id === id);
    const by = ([prefix, n]) => all.filter(o => o.id?.startsWith(prefix)).map(thing).sort((a, b) => Math.hypot(a.x - unit.group.position.x, a.z - unit.group.position.z) - Math.hypot(b.x - unit.group.position.x, b.z - unit.group.position.z)).slice(0, n);
    const at = (spec.at ?? []).flatMap(q => (typeof q === 'string' ? named(q) ? [above(thing(named(q)))] : [] : [new THREE.Vector3(q[0], floor + q[1], q[2])])).concat(spec.near ? by(spec.near).map(above) : []);
    return { ...spec, at, y: spec.y === undefined ? undefined : floor + spec.y, high: spec.high === undefined ? undefined : floor + spec.high, behind: (spec.behind ?? []).map(q => (typeof q === 'string' ? named(q) && thing(named(q)) : new THREE.Vector3(q[0], floor + q[1], q[2]))).filter(Boolean).concat(spec.nearBehind ? by(spec.nearBehind) : []) };
}

export function arm(kind, made) {
    const plan = DUELS[kind], { unit, fight } = made; if (!plan) return null;
    disarm();
    const parts = () => airUnits.filter(u => u.isPart && u.hp > 0), phase = () => fight?.index ?? 0;
    /** Is there something of his to shoot at in this phase? Else it is work. */
    const fights = () => !fight || fight.now.floor !== undefined || parts().length > 0;
    const duel = createDuel({
        tough: TOUGH[kind] ?? 2, feats: FEATS_OF[kind], resolve: spec => placed(spec, unit), fights: () => plan.works || fights(), box: () => solidWorld().arena.room, free: (p, r) => solidWorld().solids.hit(p.x, p.y, p.z, r, 0) === 0, shelter: (a, b) => !clear(_q.copy(a), b),
        heal: n => { unit.hp = Math.min(had, unit.hp + n * unit.maxHp); },
        script: plan.script, size: plan.size, range: RANGE * plan.size, phase, velocity, clear, hurt: damagePlayer,
        at: out => out.copy(unit.group.position).setY(unit.group.position.y + plan.up), flat: () => vehicle()?.sticks === 'drive',
        alive: () => !state._playerDown && state._graceTimer <= 0 && !state.isGameOver, ready: () => !unit.away,
    });
    let began = phase(), had = unit.hp, inside = false;
    const slow = f => function (...args) { const i = args.length - 1; if (!inside && live === me && fights()) args[i] *= duel.tempo; const was = inside; inside = true; try { return f.apply(this, args); } finally { inside = was; } };
    unit.think = slow(unit.think); if (fight) fight.step = slow(fight.step);
    const me = live = {
        duel, unit,
        step(dt) {
            if (unit.hp <= 0 || !airUnits.includes(unit) || !hardMode()) { disarm(); return; }
            if (phase() !== began) { began = phase(); had = unit.hp; }
            for (const u of airUnits) if ((u.isBoss || u.isPart) && u.blow !== duel.blow) u.blow = duel.blow;
            duel.step(dt); hush.on = duel.state === 'stagger';
        },
        again() {
            unit.hp = had; for (const u of parts()) { u.hp = u.maxHp; updateUnitLabel(u.label, u.hp); }
            duel.rest();
        },
        status: () => ({ ...duel.status(), guard: fights() }),
        end() { duel.stop(); for (const u of airUnits) if (u.blow === duel.blow) u.blow = null; },
    };
    return duel;
}
function disarm() { live?.end(); live = null; hush.on = false; }

export const duelStatus = () => live?.status() ?? null;
export const duelNow = () => live?.duel ?? null;
onHook('step', dt => live?.step(dt));
onHook('playerDown', () => live?.again());
