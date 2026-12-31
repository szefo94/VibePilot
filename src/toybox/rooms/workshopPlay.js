/**
 * What happens in the workshop, apart from the order it happens in (workshop.js): the room as a machine with a switch, a
 * charger, a railway and a crane; the śrubodrons that undo it all; and the Driller.
 *
 *   createShop(scene)   → shop
 *     shop.step(s)      `s` seconds of the mission: lamps, charger, train, crane
 *     shop.power()      the big switch: light over the table, and the battery charges: shop.charge 0 … 1
 *     shop.depart()     the train sets off with the battery. shop.route[i] = true: point i is set for the loop; set wrong, the
 *                       train runs down the siding to its end, stands there a while and backs out again
 *     shop.train        { at, progress 0 … 1, home, branch }; shop.brake 0 … 1 is what holds the charger and the train up
 *     shop.fused        fuses in the box: shop.fuse(mesh) one more, and the lamp over its seat · shop.fuses() whatever is missing
 *     shop.arm()        the battery is in the crane · shop.haul(p, s, slow) its magnet follows the point p, takes the iron it finds there and
 *                       drops it into the scrap barrel → 'took' | 'dropped' | null; shop.irons, shop.load · shop.bare() none are left · shop.lift(p, s)   the magnet comes for what stands at p → true once it holds it
 *   spawnNuts(shop, n, about, near)   n śrubodrons that gather about the moving point about() and hold it up → units
 *   spawnDrill(shop)    the boss: { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js)
 *        pack     it rides the loop and drives screws at the plane; its steel shell takes nothing, the battery at its foot does
 *        crane    out of power it stands still on its last reserve and spins: call the crane, its magnet takes the Driller by the bit
 *        motor    it hangs on the cable, swinging and turning: the cap has come off its motor
 * Every height is measured from the floor.
 */
import { playBeamHum, playBossRoar, playScreech, playThud } from '../../audio.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { GLOW, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { createExplosion } from '../../effects/effects.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { glows } from '../../world/roomKit.js';
import { HARD } from '../../sim/solids.js';
import { solidWorld } from '../../world/solidWorld.js';
import { movables } from '../movables.js';
import { mount, phases, shaken } from '../phases.js';
import { aimPoint, along, headingToPlayer, makeUnit, sees, shoot, turnTo } from '../toys.js';
import { trigger } from '../triggers.js';
import { HALL, LINE, LOOP, RAIL, SHOP, TOP } from './workshopMap.js';
import * as M from './workshopModels.js';
import { workshopThings } from './workshopThings.js';

const F = groundLevel, TAU = Math.PI * 2, V = ([x, y, z]) => new THREE.Vector3(x, F + y, z);
const STEEL = [0.8, 0.88, 1], HOT = [1, 0.75, 0.35], VOLT = [0.5, 0.8, 1], SMOKE = [0.3, 0.3, 0.32], PAINT = [0.25, 0.5, 0.85];
const CHARGE_S = 22, GAP = 74, PACE = 42, HELD_S = 4, CARRY = 556, LEAD = GAP / 2 + 56; // LEAD: from the middle of the train to its cowcatcher
const REACH = 150, STAY = 420, FOLLOW = 230; // how near to an iron, or to the barrel, the plane has to come for the magnet to see to it, and how far it may go before the magnet follows it again; how fast that is
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _hit = {};
const near = (a, b, rate) => a + Math.max(-rate, Math.min(rate, b - a)), rnd = (a, b) => a + Math.random() * (b - a);
let rangAt = -Infinity;
const glance = at => { if (performance.now() - rangAt > 150) { rangAt = performance.now(); sparkle(at, STEEL, 6); } };
const sparks = (x, y, z, n, up = 60) => { for (let i = 0; i < n; i++) emit(SPARK, x, y, z, { vx: rnd(-70, 70), vy: rnd(0.3, 1) * up, vz: rnd(-70, 70), g: 170, life: rnd(0.4, 0.8), s0: 2.4, s1: 1, color: HOT, glow: 1 }); };

export function createShop(scene) {
    const add = (m, at, ry = 0) => { m.position.copy(V(at)); m.rotation.y = ry; scene.add(m); return m; };
    const knife = add(M.knife(), [SHOP.knife[0] + 16, SHOP.knife[1] - 38, SHOP.knife[2]]), cell = add(M.battery(), [SHOP.charger[0] - 4, TOP + 28, 0]), engine = add(M.engine(), [0, RAIL, 0]), wagon = add(M.wagon(), [0, RAIL, 0]);
    knife.rotation.z = -1.1; cell.material.emissive.set(0x000000);
    // Two lamp tubes and the light they throw on the table: dark until the switch is thrown
    const tubes = [-90, 90].map(z => { const m = add(new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 400, 12), new THREE.MeshBasicMaterial({ color: 0x5a5f62 })), [60, 660, z]); m.rotation.z = Math.PI / 2; return m; });
    const pool = glows([{ at: [30, TOP + 1.6, 0], w: 1180, h: 660, color: 0xe6f0ff, k: 0.3, rx: -Math.PI / 2 }, ...[-90, 90].map(z => ({ at: [60, 656, z], w: 760, h: 200, color: 0xe6f0ff, k: 0.4, rx: Math.PI / 2 }))]); pool.visible = false; scene.add(pool);
    const signals = SHOP.signals.map((at, i) => { const [tx, tz] = LINE.points[i].to, ry = Math.atan2(-tz, tx) + (i === 1 ? Math.PI / 2 : 0); add(M.signal(), at, Math.atan2(at[0] < 0 ? 0 : i === 1 ? 1 : 0, i === 1 ? 0 : Math.sign(at[2]))); const [bad, good] = [false, true].map(ok => add(M.arm(ok), [at[0], at[1] + 78, at[2]], ry)); good.visible = false; return { bad, good }; });
    // The crane: bridge along x, trolley along z, the magnet on its cable
    const span = 2 * HALL.z - 40, bridge = add(M.bridge(span), [SHOP.magnet[0], 622, 0]), trolley = add(M.trolley(), [SHOP.magnet[0], 566, 0]), magnet = add(M.hook(), SHOP.magnet), cable = add(M.cable(), SHOP.magnet), panel = add(M.button(), [SHOP.button[0], SHOP.button[1] + 20, SHOP.button[2]]);
    const where = { x: SHOP.magnet[0], y: SHOP.magnet[1], z: 0 }, ride = { d: LINE.start, branch: -1, turned: 1, held: 0, stand: 0 };
    const things = workshopThings(scene); let t = 0, lit = 0, spray = 0;
    // The fuse box, and what the Driller has put up before himself
    add(M.fuseBox(), SHOP.fuseBox); const lamps = [-44, 0, 44].map(z => add(M.fuseLamp(), [SHOP.fuseBox[0] + 14, SHOP.fuseBox[1] + 24, SHOP.fuseBox[2] + z])), solids = movables(solidWorld());
    const irons = SHOP.irons.map(([kind, x, y, z]) => {
        const mesh = add(M[kind](), [x, y, z]), low = F + y - M.IRON[kind]; mesh.castShadow = true;
        return { kind, mesh, at: mesh.position, gone: false, solid: solids.add(kind === 'plate' ? { k: 'box', id: 'iron.plate', min: [x - 64, low, z - 5], max: [x + 64, low + 200, z + 5], m: HARD } : { k: 'cyl', id: 'iron.weight', cx: x, cz: z, r: 33, y0: low, y1: F + y, m: HARD }) };
    });
    let aim = null; // what the magnet is about to see to
    const free = o => { if (o.solid) solids.remove(o.solid); o.solid = null; }, falling = [];
    /** The point `d` along the loop, or down the siding the train is in → the heading there. */
    const on = (d, out) => {
        const i = ride.branch, p = LINE.points[i];
        if (i < 0 || d < p.s) return along(LOOP, d, out);
        along(LOOP, p.s, out); out.x += p.to[0] * (d - p.s); out.z += p.to[1] * (d - p.s); return Math.atan2(...p.to);
    };
    const stand = (m, d) => { const a = on(d, _v); m.position.set(_v.x, F + RAIL, _v.z); m.rotation.y = a; };
    const shop = {
        on: false, fused: 0, irons, load: null, charge: 0, brake: 0, going: false, armed: false, taken: false, holding: null, route: [false, false, false], signals, magnet, engine, wagon, train: { at: wagon.position, home: false, branch: -1, get progress() { return ride.d / LINE.stop; }, get d() { return ride.d; } },
        power() { if (shop.on) return; shop.on = true; sparks(SHOP.knife[0] + 20, F + SHOP.knife[1], SHOP.knife[2], 24); playBeamHum(2, 0.8); },
        fuse(mesh) {
            const i = shop.fused++, [x, y, z] = SHOP.fuseBox; mesh.position.copy(V([x + 24, y - 8, z + (i - 1) * 44])); mesh.rotation.set(0, 0, -Math.PI / 2); scene.add(mesh);
            lamps[i].material.color.set(0x7dff8a); lamps[i].material.emissive.set(0x2fbf4a); sparks(x + 34, F + y, z + (i - 1) * 44, 14);
        },
        fuses() { while (shop.fused < lamps.length) shop.fuse(M.fuse()); },
        fill() { shop.power(); shop.charge = 1; }, depart() { shop.fill(); shop.going = true; },
        set(i) { shop.route[i] = true; signals[i].bad.visible = false; signals[i].good.visible = true; },
        /** The battery is in the crane, and the train stands out of the way in the saw's siding. */
        arm() { if (shop.armed) return; shop.armed = true; shop.going = false; shop.train.home = true; cell.visible = false; [0, 1, 2].forEach(shop.set); ride.branch = 0; stand(engine, LINE.points[0].s + 152); stand(wagon, LINE.points[0].s + 78); sparkle(V(SHOP.magnet), VOLT, 30); },
        haul(p, s, slow = 0) {
            const { load } = shop, far = o => (o === aim ? STAY : REACH), [bx, by, bz] = SHOP.bin, flat = (x, z) => Math.hypot(p.x - x, p.z - z), rate = FOLLOW * (1 - 0.65 * slow) * s;
            const iron = load ? null : irons.filter(o => !o.gone).sort((a, b) => flat(a.at.x, a.at.z) - flat(b.at.x, b.at.z)).find(o => flat(o.at.x, o.at.z) < far(o)), home = load && flat(bx, bz) < far('bin') + 30;
            aim = iron ?? (home ? 'bin' : null);
            if (load && where.y < 440 && !(home && Math.hypot(where.x - bx, where.z - bz) < 6)) { where.y = near(where.y, 440, 170 * s); if (where.y < 400) return null; } // first up, then away
            const x = iron ? iron.at.x : home ? bx : Math.max(-640, Math.min(640, p.x)), z = iron ? iron.at.z : home ? bz : Math.max(-520, Math.min(520, p.z)), d = Math.hypot(x - where.x, z - where.z), k = Math.min(1, rate / Math.max(1e-6, d)); where.x += (x - where.x) * k; where.z += (z - where.z) * k;
            if (Math.hypot(where.x - x, where.z - z) > 5 || !(iron || home)) { where.y = near(where.y, load ? 470 : 520, 170 * s); return null; }
            const down = iron ? iron.at.y - F + 6 : by + M.IRON[load.kind] * 0.75; where.y = near(where.y, down, 240 * s); if (Math.abs(where.y - down) > 3) return null;
            if (iron) { free(iron); iron.gone = true; shop.load = iron; sparkle(iron.at, VOLT, 26); playBeamHum(0.9, 0.8); playThud(0.6); return 'took'; }
            falling.push({ mesh: load.mesh, v: 0, to: F + 24 + M.IRON[load.kind] + 22 * falling.length }); shop.load = null; return 'dropped';
        },
        bare() { shop.load = null; for (const o of irons) { free(o); if (!falling.some(f => f.mesh === o.mesh)) scene.remove(o.mesh); o.gone = true; } },
        lift(p, s) {
            if (shop.holding) return true;
            where.x = near(where.x, p.x, 330 * s); where.z = near(where.z, p.z, 330 * s);
            if (Math.hypot(where.x - p.x, where.z - p.z) > 6) return false;
            where.y = near(where.y, p.y - F, 200 * s); if (Math.abs(where.y - (p.y - F)) > 3) return false;
            shop.holding = true; sparkle(p, VOLT, 30); playBeamHum(1.2, 0.9); return true;
        },
        hoist(s) { where.y = near(where.y, CARRY, 90 * s); where.x = near(where.x, 0, 70 * s); where.z = near(where.z, 0, 70 * s); },
        step(s) {
            t += s;
            knife.rotation.z = near(knife.rotation.z, shop.on ? 0 : -1.1, s * 7);
            lit = near(lit, shop.on ? 1 : 0, s * 1.4); const k = lit < 1 && lit > 0 ? (Math.sin(t * 47) > 0.1 ? lit : lit * 0.3) : lit; // they flicker once and burn
            for (const m of tubes) m.material.color.setRGB(0.1 + 1.0 * k, 0.11 + 1.05 * k, 0.12 + 1.1 * k); pool.visible = k > 0.02; pool.material.opacity = k; things.step(s, k);
            if (shop.on && shop.charge < 1) { shop.charge = Math.min(1, shop.charge + s / CHARGE_S * (1 - 0.8 * shop.brake)); if (Math.random() < s * 8 * (1 - shop.brake)) sparkle(_v.copy(cell.position).setY(F + TOP + 70), VOLT, 1); }
            cell.material.emissive.setRGB(0.02, 0.22 * shop.charge * (shop.charge < 1 ? 0.6 + 0.4 * Math.sin(t * 9) : 1), 0.05 * shop.charge);
            // The train
            if (!shop.armed) {
                if (shop.going && !shop.train.home) {
                    const pace = PACE * (1 - 0.7 * shop.brake), p = LINE.points[ride.branch];
                    if (ride.stand > 0) { // at the siding's end: what stands there has a go at it
                        ride.stand -= s; on(ride.d + LEAD, _w);
                        if (ride.branch === 1) { if (Math.random() < s * 12) emit(PUFF, _w.x, F + TOP + 16, _w.z, { vx: rnd(-30, 30), vy: rnd(10, 50), vz: rnd(-30, 30), g: 110, life: 0.9, s0: 4, s1: 8, color: PAINT, a: 0.9 }); } else if (Math.random() < s * 20) sparks(_w.x, F + TOP + 26, _w.z, 2, 90);
                        if (ride.stand <= 0) ride.turned = -1;
                    } else if (ride.branch >= 0) {
                        ride.d += pace * ride.turned * s;
                        if (ride.turned > 0 && ride.d >= p.s + LINE.siding[ride.branch] + 16 - LEAD) { ride.stand = HELD_S; playScreech('gull'); }
                        else if (ride.turned < 0 && ride.d < p.s - LEAD - 1) { ride.branch = -1; ride.turned = 1; }
                    } else {
                        const was = ride.d; ride.d = Math.min(LINE.stop, ride.d + pace * s);
                        const i = LINE.points.findIndex(o => was + LEAD < o.s && ride.d + LEAD >= o.s); if (i >= 0 && !shop.route[i]) ride.branch = i;
                        if (ride.d >= LINE.stop) { shop.train.home = true; sparkle(wagon.position, VOLT, 30); }
                    }
                    if ((spray -= s) <= 0) { spray = 0.16; _v.set(0, 72, 24).applyQuaternion(engine.quaternion).add(engine.position); emit(PUFF, _v.x, _v.y, _v.z, { vx: rnd(-3, 3), vy: 24, life: 1.5, s0: 4, s1: 15, color: STEEL, a: 0.4 }); }
                }
                shop.train.branch = ride.branch; stand(engine, ride.d + GAP / 2 + 12); stand(wagon, ride.d - GAP / 2 + 12);
                if (shop.going) { cell.position.copy(wagon.position).setY(F + RAIL + 19); cell.rotation.y = wagon.rotation.y; }
            }
            bridge.position.x = where.x; trolley.position.set(where.x, F + 566, where.z);
            if (!shop.holding) { magnet.position.set(where.x + Math.sin(t * 1.1) * 3, F + where.y, where.z + Math.cos(t * 0.9) * 3); magnet.quaternion.identity(); }
            if (shop.load) { const m = shop.load.mesh; m.position.copy(magnet.position).y -= 6; m.rotation.x = Math.sin(t * 2.3) * 0.05; m.rotation.z = Math.cos(t * 1.9) * 0.05; }
            for (const f of falling) if (f.mesh.position.y > f.to) { f.v += 520 * s; f.mesh.position.y = Math.max(f.to, f.mesh.position.y - f.v * s); f.mesh.rotation.z = near(f.mesh.rotation.z, 0.16, s); if (f.mesh.position.y === f.to) { playThud(1); sparks(SHOP.bin[0], F + SHOP.bin[1], SHOP.bin[2], 22, 110); } }
            _v.set(where.x, F + 614, where.z); _w.set(0, 34, 0).applyQuaternion(magnet.quaternion).add(magnet.position).sub(_v); cable.position.copy(_v); cable.scale.y = _w.length(); cable.quaternion.setFromUnitVectors(_from.set(0, -1, 0), _w.normalize());
            panel.rotation.z = Math.sin(t * 0.8) * 0.03;
        },
        where,
    };
    return shop;
}

// --- Śrubodrons ---------------------------------------------------------------------------------------------------------------
export function spawnNuts(shop, n, about, reach = 100) {
    const units = Array.from({ length: n }, (_, i) => {
        const group = new THREE.Group(), wings = M.nutWings(), a0 = i / n * TAU + n; group.add(M.nutBody(), wings); wings.position.y = 20; group.rotation.order = 'YXZ'; group.scale.setScalar(1.15);
        const S = solidWorld()?.solids, c = about(); group.position.set(Math.max(-620, Math.min(620, c.x + Math.cos(a0) * 380)), F + 470 + i * 30, Math.max(-420, Math.min(420, c.z + Math.sin(a0) * 380))); shapeOf(group);
        let t = i * 31, wait = 170 + i * 55;
        return makeUnit({ group, name: 'Śrubodron', hp: 40, color: '#ffcf5a', labelY: 46, radius: 24, think(au, dt) {
            t += dt; wings.rotation.y = t * 0.7;
            const a = a0 + t * 0.012, at = about();
            _v.set(at.x + Math.cos(a) * 62, at.y + 78 + 16 * Math.sin(t * 0.04 + i), at.z + Math.sin(a) * 62).sub(group.position); const d = _v.length(); group.position.addScaledVector(_v, Math.min(1, 1.5 * dt / Math.max(1, d)));
            if (S?.hit(group.position.x, group.position.y, group.position.z, 20, 0, _hit)) group.position.addScaledVector(_w.set(_hit.nx, _hit.ny, _hit.nz), _hit.depth);
            turnTo(group, headingToPlayer(group), 0.06 * dt); group.rotation.x = Math.min(0.4, d * 0.003); group.rotation.z = Math.sin(t * 0.07) * 0.14;
            if (d < 40 && Math.random() < 0.02 * dt) sparks(at.x, at.y + 34, at.z, 2, 40); // at work with its claws
            if ((wait -= dt) > 0) return;
            _from.set(0, 0, 24).applyQuaternion(group.quaternion).add(group.position); if (!sees(_from, 420)) { wait = 20; return; }
            shoot(_from, aimPoint(_from, 0.85), { speed: 0.85, damage: 7, spread: 0.05 }); wait = 190 + Math.random() * 80;
        } });
    });
    /** How many of them are at it, as a share of three. */
    units.hold = () => Math.min(1, units.filter(u => u.hp > 0 && u.group.position.distanceTo(about()) < reach + 20).length / 3);
    return units;
}

// --- The Driller ---------------------------------------------------------------------------------------------------------------
const PACK_HP = 520, MOTOR_HP = 480, SIZE = 1.15;
/** The Driller as it stands on the bench before its stage (toybox/waiting.js). */
export function drillFigure() {
    const D = M.DRILL, group = new THREE.Group(), chuck = M.drillChuck(), pack = M.drillPack(); chuck.position.set(0, D.axis, D.chuck); pack.position.set(...D.pack); group.scale.setScalar(SIZE);
    return group.add(M.drillCart(), M.drillBody(), chuck, pack);
}

export function spawnDrill(shop) {
    const group = new THREE.Group(), top = new THREE.Group(), chuck = M.drillChuck(), cart = M.drillCart(), D = M.DRILL; group.rotation.order = 'YXZ'; group.scale.setScalar(SIZE);
    top.add(M.drillBody(), chuck); chuck.position.set(0, D.axis, D.chuck); group.add(cart, top);
    let s = LINE.length * 0.5, t = 0, wait = 150, burst = 0, spin = 0.2, speed = 0, lifted = 0, swing = 0, kick = 260, yaw = 0, whirl = 0, taken = false, from0 = 0;
    group.rotation.y = along(LOOP, s, group.position); group.position.y = F + RAIL; shapeOf(group);
    const body = makeUnit({ group, name: 'Driller', hp: 2000, color: '#2fd0c8', xp: 0, boss: true, radius: 90, think() {}, resist: amount => { if (fight.index === 2) motorShare.add(amount); else if (fight.index === 0) packShare.add(amount); glance(_v.copy(group.position).setY(group.position.y + 120)); return 0; } });
    const pack = mount({ parent: top, mesh: M.drillPack(), at: D.pack, scale: SIZE, name: 'Battery', hp: PACK_HP, color: '#ff5a4a', radius: 36, labelY: 0 }), packShare = shaken([pack], 0.25);
    const motor = new THREE.Group(), glow = M.drillMotor(); motor.add(glow); motor.scale.setScalar(SIZE * 1.1); motor.visible = false;
    const motorShare = shaken([{ at: motor.position, get alive() { return unit.hp > 0; }, get unit() { return unit; } }], 0.5); // it shakes the motor on its bearings
    const call = trigger({ at: V(SHOP.button), r: 46, by: 'both', label: 'crane', onSet() { taken = true; playBeamHum(1.5, 0.9); } });
    const bit = () => _w.set(0, D.axis, D.chuck + D.bit).applyQuaternion(top.getWorldQuaternion(_q)).multiplyScalar(SIZE).add(group.position); // the tip of it
    /** On the magnet: the truck stays on the rails, the rest is one piece from now on. */
    const hold = () => { from0 = shop.where.y; cart.position.copy(group.position); cart.rotation.y = group.rotation.y; cart.scale.setScalar(SIZE); group.parent.add(cart); yaw += group.rotation.y; top.rotation.set(0, 0, 0); };
    const screws = (n, arc, damage = 8) => { const from = _from.copy(bit()); if (state._playerDown || !sees(from, 640)) return false; const at = aimPoint(from, 0.95, 0.65); for (let i = 0; i < n; i++) shoot(from, at, { speed: 0.95, damage, spread: 0.02, turn: (i - (n - 1) / 2) * arc }); return true; };
    const round = n => { const from = _from.copy(group.position).setY(group.position.y + (fight.index === 2 ? 40 : 170)); const at = aimPoint(from, 0.7, 0.3); if (!state._playerDown) for (let i = 0; i < n; i++) shoot(from, at, { speed: 0.7, damage: 7, spread: 0.01, turn: (i + 0.5) / n * TAU }); };
    const seat = () => { group.updateMatrixWorld(true); pack.seat(); motor.position.set(0, D.axis, D.motor - 4).applyMatrix4(top.matrixWorld); top.getWorldQuaternion(motor.quaternion); motor.updateMatrixWorld(true); };
    const unit = makeUnit({ group: motor, name: 'Motor', hp: MOTOR_HP, color: '#2fd0c8', xp: 400, boss: true, radius: 40, resist: amount => { const n = fight.take(amount); if (!n) glance(_v.copy(group.position).setY(group.position.y + 120)); return n; },
        think(au, dt) {
            const sec = dt / TARGET_FPS, i = fight.index; t += sec;
            spin = near(spin, burst > 0 || i === 1 && !shop.holding ? 1.1 : i === 2 ? 0.05 + 0.6 * whirl : 0.18, 0.02 * dt); chuck.rotation.z += spin * dt;
            if (i < 2) { // on the rails: riding, then running down
                speed = near(speed, i === 0 ? 0.5 : 0, 0.006 * dt); s += speed * dt;
                const way = along(LOOP, s, _v); group.position.set(_v.x, F + RAIL, _v.z); turnTo(group, way, 0.05 * dt);
                const want = headingToPlayer(group) - group.rotation.y; if (i === 0) yaw += Math.max(-0.035 * dt, Math.min(0.035 * dt, Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)))); else if (!taken) yaw += 0.006 * dt; // (without its battery it cannot aim)
                if (!shop.holding) top.rotation.set(0, yaw, 0);
            }
            if (i === 0) { if (burst > 0) { const was = Math.floor(burst / 12); burst -= dt; if (Math.floor(burst / 12) !== was) screws(2, 0.07); } else if ((wait -= dt) <= 0) { if (sees(_from.copy(bit()), 640)) { burst = 48; wait = 150; } else wait = 15; } }
            if (i === 1) { if (Math.random() < sec * 16) emit(PUFF, group.position.x + rnd(-14, 14), group.position.y + 60, group.position.z + rnd(-14, 14), { vy: rnd(20, 40), life: 1.4, s0: 6, s1: 22, color: SMOKE, a: 0.4 }); if (!taken && (wait -= dt) <= 0) { round(9); wait = between(140); }
                if (taken) { if (!shop.holding && shop.lift(_v.copy(bit()).setY(_w.y + 6), sec)) hold(); } }
            if (shop.holding) { // by its bit, nose up, off the truck: a pendulum that turns on its cable
                shop.hoist(sec); lifted = Math.min(1, (shop.where.y - from0) / (CARRY - 2 - from0)); // the nose goes up as it rises
                if (i === 2) { kick -= dt; if (kick <= 0) { kick = 330; whirl = 1; swing = 1; playBossRoar(); round(12); } whirl = near(whirl, 0, sec * 0.5); if (unit.hp < MOTOR_HP / 2 && Math.random() < sec * 10) sparks(motor.position.x, motor.position.y, motor.position.z, 1, 30); if ((wait -= dt) <= 0) { round(7); wait = 170; } }
                swing = near(swing, 0.35, sec * 0.25); yaw += (0.006 + 0.05 * whirl) * lifted * dt; const ax = Math.sin(t * 1.5) * 0.17 * swing * lifted, az = Math.cos(t * 1.15) * 0.17 * swing * lifted, c = shop.where, long = 614 - c.y;
                shop.magnet.position.set(c.x + Math.sin(az) * long, F + 614 - Math.cos(ax) * Math.cos(az) * long, c.z - Math.sin(ax) * long); shop.magnet.rotation.set(ax, 0, az);
                // the body from the magnet down, its bit at the magnet: +z of the drill points up
                const e = lifted * lifted * (3 - 2 * lifted); group.quaternion.setFromEuler(_e.set(-Math.PI / 2 * e, yaw, 0, 'YXZ')).premultiply(shop.magnet.quaternion);
                _v.set(0, D.axis, D.chuck + D.bit).multiplyScalar(SIZE).applyQuaternion(group.quaternion); group.position.copy(shop.magnet.position).sub(_v).y -= 6;
            }
            seat(); motor.visible = i === 2;
        } });
    const fight = phases(() => unit.hp, [
        { note: () => 'It is steel all over, and shots bounce off. Shoot the red battery at its foot.', done: () => !pack.alive, aim: () => _w.copy(pack.at), enter() { sparks(group.position.x, F + TOP + 20, group.position.z, 20); } },
        { title: 'Out of power!', sub: 'It runs on its last reserve. Call the crane, which will lift it: shoot the button that hangs over the table, or fly into it.', enter() { createExplosion(pack.at, 0.7); playBossRoar(); burst = 0; wait = 70; call.arm(); },
            note: () => (!taken ? 'CALL THE CRANE: shoot the button that hangs over the table, or fly into it.' : 'The magnet is on its way…'), trigger: () => (call.armed ? call : null), done: () => lifted >= 1, aim: () => (call.armed ? call.at : _w.copy(group.position).setY(group.position.y + 120)), step: dt => call.step(dt) },
        { title: 'On the hook!', sub: 'The magnet has pulled the cap off its motor. Shoot the bare copper: every hit counts.', floor: 0, enter() { wait = 120; kick = 300; swing = 1; }, note: () => (whirl > 0.3 ? 'IT KICKS — KEEP AWAY!' : 'The copper motor is bare. Shoot at it.'), aim: () => _w.copy(motor.position) },
    ]);
    seat();
    return { unit, fight, body, pack, tick(dt) { if (unit.hp > 0) { packShare.step(); motorShare.step(); fight.step(dt); } }, end() { call.dispose(); for (let i = 0; i < 24; i++) emit(GLOW, group.position.x, group.position.y, group.position.z, { vx: rnd(-90, 90), vy: rnd(-30, 90), vz: rnd(-90, 90), life: 0.8, s0: 6, s1: 2, color: HOT, glow: 1 }); },
        maxHp: MOTOR_HP + PACK_HP, hp: () => Math.max(0, unit.hp) + Math.max(0, pack.unit.hp), angry: () => fight.index > 0 };
}
