/**
 * Grandfather's workshop, a Toybox place in files of its own (toybox/rooms.js), where one machine sets off the next:
 *   charge   shoot the big switch: light, and the crane's battery charges, unless the śrubodrons undo the leads
 *   convoy   the toy train takes the battery round the table: set the three points before it gets there, keep the nuts off it
 *   boss     the Driller comes for its tracks: its battery, then the crane that has one now, then its bare motor
 * workshopLook.js draws the room, workshopModels.js has what moves in it, workshopPlay.js says how that behaves.
 */
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { banner } from '../hud.js';
import { STAGES } from '../stages.js';
import { trigger } from '../triggers.js';
import { buildWorkshop } from './workshopLook.js';
import { LINE, SHOP, WORKSHOP as map } from './workshopMap.js';
import { createShop, drillFigure, spawnDrill, spawnNuts } from './workshopPlay.js';

const V = ([x, y, z], up = 0) => new THREE.Vector3(x, groundLevel + y + up, z);
/** A trigger as the pointer and the scripted pilot see a target. */
const asTarget = t => ({ group: { position: t.at }, get hp() { return t.armed ? 1 : 0; }, set hp(v) { if (v <= 0) t.rest(); } });
const nearest = list => list.reduce((a, b) => (a && a.group.position.distanceToSquared(plane.position) <= b.group.position.distanceToSquared(plane.position) ? a : b), null)?.group.position ?? null;
const scatter = units => { for (const u of units) if (u.hp > 0) { u.hp = 0; destroyAirUnit(u, { reward: false }); } };
let current = null;
const shopOf = run => (current = run.room.shop ??= createShop(scene));

function charge(stage, { run }) {
    const shop = shopOf(run), over = V(SHOP.charger, 30), knife = trigger({ at: V(SHOP.knifeRing), r: 44, by: 'both', label: 'switch', onSet() { shop.power(); nuts = spawnNuts(shop, 4, () => over); banner('Power on', 'The battery is charging. Shoot the śrubodrons that want to undo its leads.'); } }), target = asTarget(knife);
    let nuts = null; knife.arm();
    const alive = () => (nuts ?? []).filter(u => u.hp > 0);
    return {
        step(dt) { knife.step(dt); shop.brake = nuts?.hold() ?? 0; }, units: () => (nuts ? alive() : [target]), fight: () => true, done: () => shop.charge >= 1, count: () => `${Math.floor(shop.charge * 100)}%`,
        goal: () => (nuts ? nearest(alive()) : knife.at), note: () => (!nuts ? 'Switch the power on: shoot the big switch on the window wall, or fly into it.' : alive().length ? tr`Śrubodrons are undoing the leads, and the battery does not charge. Shoot them. Left: ${alive().length}.` : 'Charging undisturbed…'),
        end() { knife.dispose(); shop.brake = 0; scatter(alive()); },
    };
}

const WAVES = [130, 620, 1120]; // how far the train is when three more nuts come for it
function convoy(stage, { run }) {
    const shop = shopOf(run), nuts = []; let waves = 0; shop.depart();
    const points = SHOP.signals.map((at, i) => trigger({ at: V(at, 78), r: 40, by: 'shot', label: LINE.points[i].name, onSet() { shop.set(i); banner(tr`${i + 1}. point set`, points.some(p => p.armed) ? 'The train goes on to the next signal.' : 'The line is clear'); } })), targets = points.map(asTarget);
    for (const p of points) p.arm();
    const alive = () => nuts.flat().filter(u => u.hp > 0), next = () => points.findIndex((p, i) => p.armed && LINE.points[i].s > shop.train.d - 200);
    /** The point ahead comes first, when the train is near it or nothing is at the train. */
    const urgent = () => { const i = next(); return i >= 0 && (!alive().length || LINE.points[i].s - shop.train.d < 420) ? targets[i] : null; };
    return {
        step(dt) {
            for (const p of points) p.step(dt);
            if (waves < 3 && shop.train.d > WAVES[waves]) { waves++; nuts.push(spawnNuts(shop, 3, () => shop.train.at)); }
            shop.brake = Math.min(1, nuts.reduce((n, wave) => n + wave.hold(), 0));
        },
        units: () => (urgent() ? [urgent()] : alive()), fight: () => true, done: () => shop.train.home, count: () => `${Math.floor(Math.min(1, shop.train.progress) * 100)}%`,
        goal: () => urgent()?.group.position ?? nearest(alive()) ?? shop.train.at,
        note: () => (shop.train.branch >= 0 ? tr`The points are wrong, and the train has run into the ${LINE.points[shop.train.branch].name}. Shoot the signal: the train backs out.` : urgent() ? 'The points ahead are set wrong. Shoot the red signal before the train gets there.' : alive().length ? tr`Śrubodrons are holding the train up. Shoot them. Left: ${alive().length}.` : 'The line is clear'),
        end() { for (const p of points) p.dispose(); shop.brake = 0; scatter(alive()); },
    };
}

function boss(stage, tools) {
    shopOf(tools.run).arm();
    const fight = STAGES.boss(stage, tools);
    return { ...fight, step(dt, s) { fight.step(dt, s); fight.boss.tick(dt); } };
}

export default {
    map, build: buildWorkshop, stages: { charge, convoy, boss },
    bosses: { drill: { name: 'THE DRILLER', title: 'eighteen volts of bad temper', make: () => (current.drill = spawnDrill(current)), figure: drillFigure } },
    step(dt, s, run) { shopOf(run).step(s); },
};
