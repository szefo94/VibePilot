/**
 * The toy shop at night, a Toybox place in files of its own (toybox/rooms.js), flown in a tin rocket off its own shelf (crafts/tinRocket.js).
 *   express   three neon signs: a spark runs through each tube, and the plane has to be at the other end before it. Each sign wakes a
 *             part of the shop: the railway, the robots, and the claw machine. Then the night express wants its two signals green
 *   robots    shoot the cellophane off three boxes and keep the price guns off the robots on their way through the shop: one with four
 *             labels on it is sold, and will be missing in the end
 *   boss      Mister Grabski, the claw machine: claw, tokens (the express shakes them out of him), tilt (the robots hold him), and out
 * toyshopLook.js draws the shop, toyshopModels.js has what moves in it, toyshopPlay.js says how that behaves.
 */
import { playBeamHum, playNote } from '../../audio.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, SPARK, emit, sparkle } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { tinRocket } from '../crafts/tinRocket.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { trigger } from '../triggers.js';
import { V, bossStage, burst, clear, nearest } from './spaceKit.js';
import { buildToyshop } from './toyshopLook.js';
import { TOYSHOP as map, TRAIN } from './toyshopMap.js';
import { CARTON } from './toyshopModels.js';
import { createShop, rgb, spawnGrabski, spawnGun } from './toyshopPlay.js';

let current = null;
const shopOf = run => (run.room.shop ??= current ??= createShop(scene)); // (it is there already: his figure was asked for first)
const RACE_S = 13;

const LIT = [
    ['All aboard!', 'The railway has power again'], ['Three pairs of eyes light up', 'The robots are awake. But they are still in their boxes'], ['Now you have done it', 'The machine in the corner has opened its eyes'],
];
function express(stage, { run }) {
    const shop = shopOf(run), spot = new THREE.Vector3(); run.room.hazards = shop.hazards; let n = 0, racing = false, left = 0, from = 0, way = 0, over = 0;
    const ends = () => shop.signs[n].def.ends.map(V), ring = trigger({ at: V([0, 0, 0]), r: 44, label: 'electrode', onSet() { if (n > 2) return; if (!racing) { racing = true; left = RACE_S; shop.racing = shop.signs[n]; ring.at.copy(ends()[1 - from]); ring.arm(); playBeamHum(0.8, 0.6); } else lit(); } });
    const next = () => { const at = ends(); from = at[0].distanceToSquared(plane.position) <= at[1].distanceToSquared(plane.position) ? 0 : 1; ring.at.copy(at[from]); ring.arm(); };
    const stop = () => { racing = false; shop.racing = null; shop.signs[Math.min(2, n)].spark.visible = false; };
    function lit() {
        const o = shop.signs[n], c = rgb(o.def.color); stop(); o.lit = true; shop.wake(n); heal(10); for (let k = 0; k <= 12; k++) sparkle(o.at(k / 12, spot), c, 4); [0, 4, 7].forEach(k => playNote(60 + n * 2 + k)); banner(...LIT[n]); n++;
        if (n < 3) next(); else { shop.train.whistle(); shop.train.go(TRAIN.signals[0] - 60); toSignal(0); }
    }
    let arch = -1; const toSignal = k => { arch = k; gate.at.copy(shop.signals[k].at); gate.arm(); };
    const gate = trigger({ at: V([0, 0, 0]), r: 44, label: 'signal', onSet() {
        shop.signals[arch].set(true); heal(5); if (arch === 0) { shop.train.go(TRAIN.signals[1] - 60); toSignal(1); } else { arch = 2; shop.train.go(TRAIN.station, 3.2); shop.train.whistle(); }
    } });
    shop.onRattle = () => banner('Did you see that?', 'He jumps when the express passes over him, and something jingles');
    return {
        step(dt, s) {
            ring.step(dt); gate.step(dt); if (arch === 2 && !shop.train.moving) over += s;
            if (!racing) { way = 0; return; }
            left -= s; way = 1 - left / RACE_S; const o = shop.signs[n], c = rgb(o.def.color), k = from ? 1 - way : way; o.at(k, spot); o.spark.visible = true; o.path(k, o.spark.position); o.light(0.12 + 0.55 * way * (0.6 + 0.4 * Math.random()));
            emit(GLOW, spot.x, spot.y, spot.z, { life: 0.1, s0: 90, s1: 70, color: c, glow: 1, a: 0.8 }); if (Math.random() < s * 30) emit(SPARK, spot.x, spot.y, spot.z, { vx: Math.random() * 120 - 60, vy: Math.random() * 80, vz: Math.random() * 120 - 60, g: 160, life: 0.5, s0: 3, s1: 1, color: c, glow: 1 });
            if (left <= 0) { stop(); banner('Too late: the spark has gone out', 'Try once more, and be at the other end before the spark.'); next(); }
        },
        done: () => over > 0.3, count: () => (n < 3 ? `${n}/3` : `${Math.max(0, arch)}/2`), goal: () => (n < 3 ? ring.at : arch < 2 ? gate.at : shop.spot),
        note: () => (racing ? tr`RACE THE SPARK! Fly to the other end of the neon sign before it gets there. You have ${Math.max(0, Math.ceil(left))} s.` : n < 3 ? 'Fly through the ring at one end of the neon sign: that starts a spark. Then race it to the other end.' : arch < 2 ? 'The express is waiting. Fly through its red signal, and it will go green.' : 'The express is on its way to the station'),
        begun: next, state: () => ({ n, racing, left, arch }), end() { stop(); ring.dispose(); gate.dispose(); for (const o of shop.signs) if (!o.lit) { o.lit = true; } if (n < 3) for (let k = n; k < 3; k++) shop.wake(k); shop.train.go(TRAIN.station, 6); for (const o of shop.signals) o.set(true); shop.onRattle = null; },
        armed: () => ring.armed,
    };
}

function robots(stage, { run }) {
    const shop = shopOf(run), guns = []; run.room.hazards = shop.hazards;
    const boxes = shop.robots.map(o => {
        // The unit is the box about its middle, so that it is aimed at there; what is left of it stays where it stood
        const group = new THREE.Group(), { box } = o, at = box.group.position.clone(); group.position.copy(at).y += CARTON.h / 2; group.rotation.y = box.group.rotation.y; box.group.position.set(0, -CARTON.h / 2, 0); box.group.rotation.y = 0; group.add(box.group);
        const unit = makeUnit({ group, name: 'Cellophane', hp: 40, color: '#bfe8ff', labelY: CARTON.h / 2 + 16, radius: 46, think() {} });
        return { o, unit, at, ry: group.rotation.y, open: false };
    });
    const put = b => { b.open = true; b.o.box.group.position.copy(b.at); b.o.box.group.rotation.y = b.ry; scene.add(b.o.box.group); b.o.open(); };
    const alive = () => guns.filter(u => u.hp > 0), walking = () => shop.robots.some(o => o.state === 'walk'), shut = () => boxes.filter(b => !b.open);
    return {
        step(dt, s) {

            for (const b of boxes) if (!b.open && b.unit.hp <= 0) { put(b); burst(b.unit.group.position, 24, { kind: SPARK, color: [0.8, 0.93, 1], v: 130, s0: 5, s1: 2, glow: 1 }); for (let k = 0; k < 2; k++) guns.push(spawnGun(shop, guns.length)); if (guns.length === 2) banner('Price guns!', 'They fly out of the till. A robot with four labels on it is sold'); }
        },
        units: () => [...alive(), ...(walking() ? [] : shut().map(b => b.unit))], fight: () => true, done: () => !shut().length && !walking() && !alive().length,
        goal: () => nearest(alive()) ?? nearest(shut().map(b => b.unit)) ?? shop.spot, count: () => tr`free: ${shop.free()}/3`,
        note: () => (walking() ? tr`PRICE GUNS stick labels on the robot. Shoot them before it has four labels. Guns left: ${alive().length}.` : alive().length ? tr`Shoot down the flying price guns. Left: ${alive().length}.` : 'A robot is packed in a box. Shoot the cellophane off it, to set it free.'),
        end() { clear(guns); for (const b of boxes) if (!b.open) { b.unit.hp = 0; clear([b.unit]); scene.remove(b.unit.group); put(b); } for (const o of shop.robots) if (o.state === 'walk') { o.run([], 1); o.state = 'post'; o.group.position.copy(V(shop.posts([shop.spot.x, 0, shop.spot.z], -2.2)[o.i])); } },
    };
}

export default {
    map, craft: tinRocket, build: buildToyshop, stages: { express: (stage, tools) => { const me = express(stage, tools); me.begun(); return me; }, robots, boss: bossStage(run => { run.room.hazards = shopOf(run).hazards; }) },
    bosses: { claw: { name: 'MISTER GRABSKI', title: 'one token, one go, no refunds', make: () => spawnGrabski(current), figure: () => (current = createShop(scene)).machine().group } },
    step(dt, s, run) { shopOf(run).step(s, dt); },
    downs: (p, r, run) => run.room.shop?.hits(p, r) ?? false,
};
