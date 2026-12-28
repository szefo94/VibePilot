/**
 * Hardmode in the Toybox: a boss as toybox/bosses.js has built him, given a duel (combat/duel.js) on top of his fight.
 *
 *   arm(kind, made)   → the duel, or null where he has none (duels.js). What it changes in him:
 *       his units   every hit is counted, and does as much as his state allows (unit.blow, combat/hits.js); parts too, also those of later phases
 *       his pace    he goes on more slowly while he strikes, and hardly at all while he is open. Not in a phase that is work rather than
 *                   a fight (hold the lid, carry the key): there it would only make the work longer
 *       a crash     gives him back what he had lost in this phase: his strength, his parts and his poise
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

export function arm(kind, made) {
    const plan = DUELS[kind], { unit, fight } = made; if (!plan) return null;
    disarm();
    const parts = () => airUnits.filter(u => u.isPart && u.hp > 0), phase = () => fight?.index ?? 0;
    /** Is there something of his to shoot at in this phase? Else it is work. */
    const fights = () => !fight || fight.now.floor !== undefined || parts().length > 0;
    const duel = createDuel({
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
