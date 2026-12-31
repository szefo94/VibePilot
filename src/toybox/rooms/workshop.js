/**
 * Grandfather's workshop, a Toybox place in files of its own (toybox/rooms.js), where one machine sets off the next:
 *   fuses    three fuses lie about the room: carry them to the box one by one, past the śrubodrons that sit on it
 *   charge   shoot the big switch: light, and the crane's battery charges, unless the śrubodrons undo the leads
 *   convoy   the toy train takes the battery round the table: set the three points before it gets there, keep the nuts off it
 *   hoist    the crane has power, and its magnet follows the plane: lift the Driller's barricade away, piece by piece, into the barrel
 *   boss     the Driller comes for its tracks: its battery, then the crane that has one now, then its bare motor
 * workshopLook.js draws the room (its shell in workshopShell.js, the table in workshopTable.js, the pictures in workshopPaint.js, what stirs by itself
 * in workshopThings.js), workshopModels.js has what moves in it, workshopPlay.js says how that behaves.
 */
import { playRebirth } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { banner } from '../hud.js';
import { STAGES } from '../stages.js';
import { cargo, trigger } from '../triggers.js';
import { buildWorkshop } from './workshopLook.js';
import { LINE, SHOP, WORKSHOP as map } from './workshopMap.js';
import { fuse } from './workshopModels.js';
import { createShop, drillFigure, spawnDrill, spawnNuts } from './workshopPlay.js';

const V = ([x, y, z], up = 0) => new THREE.Vector3(x, groundLevel + y + up, z);
/** A trigger as the pointer and the scripted pilot see a target. */
const asTarget = t => ({ group: { position: t.at }, get hp() { return t.armed ? 1 : 0; }, set hp(v) { if (v <= 0) t.rest(); } });
const nearest = list => list.reduce((a, b) => (a && a.group.position.distanceToSquared(plane.position) <= b.group.position.distanceToSquared(plane.position) ? a : b), null)?.group.position ?? null;
const scatter = units => { for (const u of units) if (u.hp > 0) { u.hp = 0; destroyAirUnit(u, { reward: false }); } };
let current = null;
const shopOf = run => (current = run.room.shop ??= createShop(scene));

function fuses(stage, { run }) {
    const shop = shopOf(run), things = SHOP.fuses.map(at => cargo(fuse(), V(at))), about = V([SHOP.fuseBox[0] + 105, SHOP.fuseBox[1] - 60, SHOP.fuseBox[2]]), nuts = []; let n = 0, t = 0;
    const alive = () => nuts.flat().filter(u => u.hp > 0), held = () => things.find(c => c.held), taken = () => nuts.some(w => w.hold() > 0); // they sit on the box: nothing goes in
    const box = trigger({ at: V(SHOP.fuseRing), r: 44, label: 'fuse box', onSet() {
        const c = held(); c.place(c.at); shop.fuse(c.mesh); n++; playRebirth();
        if (n < things.length) banner(tr`Fuse ${n} of ${things.length} is in`, 'Fly to the next one.'); else banner('The fuses are in', 'Now the big switch works again.');
    } });
    return {
        step(dt, s) {
            t += s;
            if (held()) for (const c of things) c.step(t); else for (const c of things) if (c.step(t)) { nuts.push(spawnNuts(shop, 2, () => about)); banner('Got the fuse', 'Take it to the fuse box beside the big switch.'); break; } // one at a time
            const open = held() && !taken(); if (open && !box.armed) box.arm(); else if (!open && box.armed) box.rest(); if (open) box.step(dt);
        },
        units: () => (held() && taken() ? alive() : []), fight: () => !!held() && taken(), done: () => n === things.length, count: () => `${n}/${things.length}`,
        goal: () => (!held() ? things.filter(c => !c.placed).sort((a, b) => a.at.distanceToSquared(plane.position) - b.at.distanceToSquared(plane.position))[0]?.at ?? null : taken() ? nearest(alive()) : box.at),
        note: () => (!held() ? 'Fly to a fuse and pick it up. You can carry only one at a time.' : taken() ? tr`Śrubodrons are sitting on the fuse box, and the fuse will not go in. Shoot them. Left: ${alive().length}.` : 'You have a fuse. Take it to the fuse box beside the big switch and fly into the ring.'),
        end() { box.dispose(); scatter(alive()); for (const c of things) if (!c.placed) c.dispose(); shop.fuses(); },
    };
}

function charge(stage, { run }) {
    const shop = shopOf(run), over = V(SHOP.charger, 30); shop.fuses();
    const knife = trigger({ at: V(SHOP.knifeRing), r: 44, by: 'both', label: 'switch', onSet() { shop.power(); nuts = spawnNuts(shop, 4, () => over); banner('Power on', 'The battery is charging. Shoot the śrubodrons that want to undo its leads.'); } }), target = asTarget(knife);
    let nuts = null, more = null, second = false; knife.arm();
    const alive = () => [...nuts ?? [], ...more ?? []].filter(u => u.hp > 0);
    return {
        step(dt) {
            knife.step(dt); if (!second && shop.charge >= 0.5) { second = true; more = spawnNuts(shop, 4, () => over); banner('More of them!', 'They are after the leads again.'); }
            shop.brake = Math.min(1, (nuts?.hold() ?? 0) + (more?.hold() ?? 0));
        }, units: () => (nuts ? alive() : [target]), fight: () => true, done: () => shop.charge >= 1, count: () => `${Math.floor(shop.charge * 100)}%`,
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

function hoist(stage, { run }) {
    const shop = shopOf(run), all = shop.irons.length, nuts = [], swarm = () => nuts.push(spawnNuts(shop, 3, () => shop.magnet.position)); let n = 0; shop.arm();
    const alive = () => nuts.flat().filter(u => u.hp > 0), bin = V(SHOP.bin, 110), above = o => o.at.clone().setY(groundLevel + 440);
    return {
        step(dt, s) {
            shop.brake = Math.min(1, nuts.reduce((k, wave) => k + wave.hold(), 0));
            const did = shop.haul(plane.position, s, shop.brake); if (!did) return;
            if (did === 'took') { if (nuts.length < 2) swarm(); banner('The magnet has it!', 'Fly over the blue barrel in the corner to drop it in.'); }
            else if (++n === all) banner('Nothing left to hide behind', 'The Driller has only his steel shell now'); else banner(tr`${n} of ${all} in the barrel`, 'Fly back to the bench for the next piece.');
        },
        units: alive, fight: () => alive().length > 0 && shop.brake > 0, done: () => n === all, count: () => `${n}/${all}`,
        goal: () => (shop.brake > 0 ? nearest(alive()) : null) ?? (shop.load ? bin : shop.irons.filter(o => !o.gone).map(above).sort((a, b) => a.distanceToSquared(plane.position) - b.distanceToSquared(plane.position))[0] ?? null),
        note: () => (shop.brake > 0 ? tr`Śrubodrons are hanging on the magnet and slow it down. Shoot them. Left: ${alive().length}.` : shop.load ? 'The magnet follows you. Fly over the BLUE BARREL in the corner and wait until it has dropped its load.' : 'The magnet follows you. Fly over the irons on the bench and stay there until it has taken one.'),
        end() { shop.brake = 0; shop.bare(); scatter(alive()); },
    };
}

function boss(stage, tools) {
    const shop = shopOf(tools.run); shop.arm(); shop.bare();
    const fight = STAGES.boss(stage, tools);
    return { ...fight, step(dt, s) { fight.step(dt, s); fight.boss.tick(dt); } };
}

export default {
    map, build: buildWorkshop, stages: { fuses, charge, convoy, hoist, boss },
    bosses: { drill: { name: 'THE DRILLER', title: 'eighteen volts of bad temper', make: () => (current.drill = spawnDrill(current)), figure: drillFigure } },
    step(dt, s, run) { shopOf(run).step(s); },
};
