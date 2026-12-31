/**
 * Grandpa's field, a Toybox place in files of its own (toybox/rooms.js) and the quiet one among them: a day's work with three
 * machines (player/vehicles/farm.js), no gun, nothing that can wreck them. Whoever is in the way is dealt with by the work itself:
 *   plough    the tractor turns the strip. Three moles live in it: a mole crosses no furrow, so close him in and he moves out
 *   harvest   the combine cuts the wheat and carries it to the wagon. Boars hide in it and dig in their heels: the horn turns them
 *   mud       the tractor pulls Grandpa, a cow and a little car out of the lane, with feeling: the rope slips if you tug
 *   boss      the Turnip (fieldTurnip.js), for all three machines and everybody who was pulled out
 * fieldMap.js has the measures, fieldLook.js draws the place, fieldModels.js has what moves in it, fieldPlay.js says how that behaves.
 */
import { _playCollectGreen, _playEmptyClip, _playFarm, _playKillConfirm } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { SPARK, emit } from '../../effects/particles.js';
import { dress, lookOf } from '../../player/dress.js';
import { RIDE, rig } from '../../player/vehicles/farm.js';
import { banner } from '../hud.js';
import { bison, ciapek } from './barnModels.js';
import { buildField } from './fieldLook.js';
import { PARKED, STUCK, TURNIP, WAGON, FIELD_MAP as map } from './fieldMap.js';
import * as M from './fieldModels.js';
import { HEADER, ROPE, createField, createTow, glint, leash, spawnBoar, spawnMole, wheelspin } from './fieldPlay.js';
import { spawnTurnip, turnipFigure } from './fieldTurnip.js';
import { bossStage, rnd } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3(), _w = new THREE.Vector3(), GRAIN = [0.95, 0.72, 0.3], pct = k => Math.round(k * 100);
/** How much of a plot is enough; what the combine's tank holds, in cells of wheat; how fast it empties; how near the wagon. */
export const ENOUGH = 0.7, TANK = 620, POUR = 5, BESIDE = 135;
let current = null, ride = null;
const fieldOf = run => {
    if (run.room.field) return run.room.field;
    const field = run.room.field = current = createField(), put = (id, model, size) => { model.root.scale.setScalar(size); model.root.position.set(0, -RIDE, 0); dress(model.root, id, lookOf(id)); model.root.position.set(PARKED[id][0], F, PARKED[id][1]); scene.add(model.root); return [id, model.root]; };
    const t = ciapek(), p = M.plough(), l = M.loader(); p.root.position.set(0, 20, -52); p.root.rotation.x = 0.22; t.root.add(p.root); l.act(0); field.parked = [put('tractor', t, 0.62), put('combine', bison(), 0.34), put('loader', l, 0.6)];
    return field;
};
const cell = (grid, up = 30, least = 40) => { const i = grid.nearest(rig.t.x, rig.t.z, least); return i < 0 ? null : _v.set(grid.x(i), F + up, grid.z(i)); };
const closest = list => list.reduce((a, b) => (a && Math.hypot(a.x - rig.t.x, a.z - rig.t.z) <= Math.hypot(b.x - rig.t.x, b.z - rig.t.z) ? a : b), null);

function plough(stage, { run }) {
    const field = fieldOf(run), { soil } = field, moles = [[-650, -210], [-370, -40], [-610, 90]].map(([x, z], i) => spawnMole(field, x, z, i)), out = () => moles.filter(m => m.out).length, inside = () => moles.filter(m => !m.out); let said = 0;
    rig.onHorn = () => { for (const m of inside()) if (Math.hypot(m.x - rig.t.x, m.z - rig.t.z) < 280) m.startle(); };
    return {
        step(dt) { rig.load = rig.tool ? 0.22 : 0; if (rig.tool) soil.plough(rig.t, dt); for (const m of moles) m.step(dt); if (out() > said) { said = out(); banner(tr`Mole ${said}/3 moves out`, said < 3 ? 'He takes his suitcase and goes' : 'The strip is yours'); } },
        moles, done: () => soil.grid.share >= ENOUGH && out() === 3, count: () => `${Math.min(pct(soil.grid.share), pct(ENOUGH))}/${pct(ENOUGH)}% · ${out()}/3`,
        goal: () => { const m = closest(inside()); return m && (soil.grid.share >= ENOUGH || Math.hypot(m.x - rig.t.x, m.z - rig.t.z) < 260) ? _v.set(m.x, F + 56, m.z) : cell(soil.grid); },
        note: () => (!rig.tool ? 'The plough is up and does not turn the earth. Press [missile] to lower it.' : soil.grid.share >= ENOUGH ? 'Only a few moles are left. Close them in with furrows on every side, and they will move out.' : 'Drive over the field with the plough down. A mole closed in by furrows on every side moves out.'),
        end() { for (const m of moles) m.catch(); rig.clear(); }, linger(dt) { for (const m of moles) m.step(dt); },
    };
}

function harvest(stage, { run }) {
    const field = fieldOf(run), { wheat } = field, boars = [0, 1, 2].map(i => spawnBoar(field, i)), need = ENOUGH * wheat.grid.total; let tank = 0, told = false, pours = 0, shut = 0;
    field.calm = false; rig.onHorn = () => { for (const b of boars) b.startle(Math.hypot(b.x - rig.t.x, b.z - rig.t.z)); };
    const by = () => Math.hypot(rig.t.x - WAGON.x, rig.t.z - WAGON.z) < BESIDE, full = () => tank >= TANK, enough = () => wheat.grid.done >= need;
    return {
        step(dt) {
            if (!full()) { tank = Math.min(TANK, tank + wheat.mow(rig.t)); if (full()) { _playEmptyClip(); banner('The tank is full', 'Drive to the wagon by the yard, stop beside it, and press [missile] to swing out the pipe.'); } }
            else if ((shut -= dt) <= 0 && wheat.grid.open(wheat.grid.at(rig.spot(HEADER.at, _w).x, _w.z))) { shut = 90; _playEmptyClip(); }
            rig.load = 0.18 * tank / TANK;
            if (rig.tool && tank > 0 && by() && Math.abs(rig.t.v) < 0.9) {
                const k = Math.min(tank, POUR * dt); tank -= k; field.wagon += k / need; const a = rig.spot(-4, _w).setY(F + 58), b = _v.set(WAGON.x, F + 48, WAGON.z);
                for (let i = 0; i < 3; i++) { const q = Math.random(); emit(SPARK, a.x + (b.x - a.x) * q, a.y + 26 * Math.sin(q * Math.PI) + (b.y - a.y) * q, a.z + (b.z - a.z) * q, { vx: rnd(-6, 6), vy: 6, vz: rnd(-6, 6), g: 60, life: 0.4, s0: 3, color: GRAIN }); }
                if ((pours -= dt) <= 0) { pours = 9; _playFarm('pour'); } if (tank <= 0) { _playCollectGreen(); told = true; if (!enough()) banner('Empty again', 'Drive back into the wheat and mow on.'); }
            }
            for (const b of boars) b.step(dt);
        },
        boars, tank: () => tank, full, by, enough, done: () => enough() && tank < 1, count: () => tr`${Math.min(pct(wheat.grid.share), pct(ENOUGH))}/${pct(ENOUGH)}% · tank ${pct(tank / TANK)}%`,
        goal: () => (full() || (enough() && tank >= 1) ? _v.set(WAGON.x, F + 90, WAGON.z) : cell(wheat.grid, 50, 60)),
        note: () => (boars.some(b => b.mode === 'snort') ? 'A boar stands in your way and will not move. Honk at him with [fire].' : full() || enough() ? (!by() ? 'The tank is full. Take the grain to the wagon by the yard.' : !rig.tool ? 'You are beside the wagon. Press [missile] to swing out the pipe and unload the grain.' : 'The grain is running into the wagon. Stand still until the tank is empty.') : told ? 'Drive back into the wheat and go on mowing.' : 'Drive through the wheat to mow it. If a boar stands in the way, honk at him with [fire].'),
        end() { for (const b of boars) b.bolt(); if (boars.length) _playKillConfirm(); field.wagon = 1; rig.clear(); }, linger(dt) { for (const b of boars) b.step(dt); },
    };
}

const HITCH = 82, BACK = 14, COMES = 0.42;
function mud(stage, { run }) {
    const field = fieldOf(run), { stuck, rope } = field, tow = createTow(), left = () => stuck.filter(o => !o.free), blocks = stuck.filter(o => !o.free).map(o => ({ o, r: 24, get x() { return o.x; }, get z() { return o.z; } })); let on = null, loose = 0;
    rig.blocks.push(...blocks); rig.lock = true; rig.tool = false;
    const who = { grandpa: 'Grandpa is out!', cow: 'The cow is out!', car: 'The little car is out!' };
    return {
        step(dt) {
            loose -= dt; rig.load = STUCK.some(p => Math.hypot(p.x - rig.t.x, p.z - rig.t.z) < p.r) ? 0.35 : 0;
            if (!on) { rope.hide(); const o = closest(left()); if (o && loose <= 0 && Math.hypot(o.x - rig.t.x, o.z - rig.t.z) < HITCH) { on = o; _playFarm('tool'); } return; }
            const taut = leash(on.x, on.z, ROPE), pulling = taut && rig.t.v > 0.25, k = tow.step(dt, pulling), h = rig.spot(-36, _w); if (pulling) wheelspin(dt);
            const dx = h.x - on.x, dz = h.z - on.z, d = Math.hypot(dx, dz) || 1; on.yaw = Math.atan2(dx, dz);
            if (k === 1) { on.x += dx / d * COMES * dt; on.z += dz / d * COMES * dt; }
            if (k === -1) { const bx = on.x0 - on.x, bz = on.z0 - on.z, b = Math.hypot(bx, bz) || 1, s = Math.min(b, BACK); on.x += bx / b * s; on.z += bz / b * s; on = null; loose = 60; rig.t.v *= 0.3; banner('The rope has slipped off', 'Pull while the rope is green. When it turns red, take your foot off, or it will snap.'); return; }
            rope.between(_v.set(on.x, F + 20, on.z), h.setY(F + 15), tow.holds ? 0.35 + 0.65 * tow.strain : tow.strain);
            if (Math.hypot(on.x - on.x0, on.z - on.z0) > on.r + 8) { const o = on; on = null; loose = 40; rope.hide(); rig.blocks.splice(rig.blocks.findIndex(b => b.o === o), 1); field.release(o); banner(who[o.who], left().length ? 'He will wait for you by the vegetable patch' : 'Everybody is waiting by the vegetable patch'); }
            else if (tow.holds) glint(on.x, F + 60, on.z);
        },
        tow, on: () => on, left, done: () => !left().length, count: () => `${3 - left().length}/3`, goal: () => { const o = on ?? closest(left()); return o ? _v.set(o.x, F + 80, o.z) : null; },
        note: () => (!on ? 'Drive up close to the one who is stuck. The rope ties itself on.' : tow.holds ? 'The mud holds fast. Ease off now, or the rope will snap!' : 'The mud gives way. Drive on and pull!'), end() { rope.hide(); for (const o of left()) field.release(o); rig.clear(); },
    };
}

const fight = bossStage(run => { const field = fieldOf(run); for (const o of field.stuck) { if (!o.free) field.release(o); if (Math.hypot(o.x - TURNIP[0], o.z - TURNIP[1]) > 600) [o.x, o.z] = o.to; } });
function boss(stage, tools) { fieldOf(tools.run); ride = tools.ride; rig.clear(); const f = fight(stage, tools); rig.onHorn = () => f.boss.horn(); return { ...f, linger: dt => f.boss.rest(dt) }; }

export default {
    map, build: buildField, stages: { plough, harvest, mud, boss },
    bosses: { turnip: { name: 'THE TURNIP', title: 'nobody has pulled her up yet', make: () => spawnTurnip(current, id => ride(id)), figure: turnipFigure } },
    step(dt, s, run) { const field = fieldOf(run); field.step(dt, s); for (const [id, root] of field.parked) root.visible = rig.id !== id; },
};
