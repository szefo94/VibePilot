/**
 * What happens in the bathroom, apart from the order it happens in (bathroom.js): the bath as a small machine with taps, foam,
 * a shower and a plug, the tin fleet that floats in it, and the rubber duck.
 *
 *   createBath(scene)   → bath
 *     bath.step(s)      `s` seconds of the mission: water rises or drains, foam grows or is rinsed off, streams, steam, boats
 *     bath.open(hot)    a tap · bath.rinse()  the shower, for RINSE_S seconds, as often as wanted · bath.pull()  the plug
 *     bath.level        the water's height over the floor · bath.wet(p, r)  is a sphere at p touching the water?
 *     bath.rinsing, bath.afloat, bath.drained
 *   spawnFleet(bath)    the five boats → units. On the dry bottom they lie keel up, and tin turned over is armour; afloat they
 *                       right themselves and sail. Foam swallows bullets: rinse it off, or blow it away with a missile or a bomb
 *   spawnDuck(bath)     the boss: { unit, fight, tick(dt), flight(s), … } as bosses.js asks of one (fight: phases.js)
 *        guns     three turrets with HP of their own; her rubber throws every shot back
 *        plug     disarmed, she rams and splashes, and cannot be hurt until the player pulls the plug
 *        valve    on the dry bottom she lies on her side and rocks: the valve in her belly is open to a shot, or under her
 *        flight(s) once the valve is gone: she whistles round the room like a balloon let go → true while she does
 * Every height is measured from the floor.
 */
import { playBossRoar, playScreech, playSiren, playWaterJet } from '../../audio.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { PUFF, RING, emit, sparkle } from '../../effects/particles.js';
import { createExplosion } from '../../effects/effects.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { airUnits } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { aimPoint, along, headingToPlayer, makeUnit, sees, shoot, turnTo } from '../toys.js';
import { phases, shaken } from '../phases.js';
import { trigger } from '../triggers.js';
import { TUB } from './bathroomLook.js';
import * as M from './bathroomModels.js';

const F = groundLevel, TAU = Math.PI * 2;
export const BATH = Object.freeze({ dry: 40, half: 112, full: 188, tap: [-448, 238, 355], wheels: [287, 423], shower: [60, 300, 600], rose: [60, 382], lever: [300, 330, 606], drain: [250, 42, 355], ring: [452, 284, 355] });
const RISE = 30, DRAIN = 24, RINSE_S = 6, FOAM_S = 13;
const SUDS = [0.95, 0.98, 1], DROP = [0.72, 0.92, 0.97], STEAM = [0.97, 0.98, 0.98], STEEL = [0.75, 0.85, 1];
const _v = new THREE.Vector3(), _from = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const near = (a, b, rate) => a + Math.max(-rate, Math.min(rate, b - a));
const rnd = (a, b) => a + Math.random() * (b - a);
let rangAt = -Infinity;
/** A shot that does nothing says so where it struck. */
function glance(at, color, n = 5) { if (performance.now() - rangAt > 150) { rangAt = performance.now(); sparkle(at, color, n); } }

export function createBath(scene) {
    const water = M.water(), steam = M.steam(), stream = M.jet(10, 1), lever = M.showerLever(), stopper = M.plug(), beads = M.chain(46), wheels = [true, false].map(M.wheel), rain = M.jet(52, 1, 0xd8f2f8);
    const put = (m, [x, y, z], ry = 0) => { m.position.set(x, F + y, z); m.rotation.y = ry; scene.add(m); return m; };
    put(M.tapStand(), BATH.tap); put(M.showerPipe(), BATH.shower); put(lever, BATH.lever); put(stopper, BATH.drain);
    wheels.forEach((w, i) => put(w, [BATH.tap[0], BATH.tap[1] + 62, BATH.wheels[i]]));
    put(stream, [-370, 300, 355]); put(rain, [BATH.rose[0], 544, BATH.rose[1]]); stream.visible = rain.visible = false; rain.material.opacity = 0.2;
    scene.add(water.mesh, steam.mesh, beads.mesh);
    const ringEnd = new THREE.Vector3(BATH.ring[0] - 22, F + 244, BATH.ring[2]), hills = [];
    let t = 0, fog = 0, swirl = 0, foam = 0, rinse = 0, spray = 0;
    const lay = () => beads.lay(_v.copy(stopper.position).setY(stopper.position.y + 22), ringEnd, bath.pulled ? 30 : -34);
    const bath = {
        level: BATH.dry, taps: [false, false], pulled: false, hills, wheels, lever, stopper,
        get rinsing() { return rinse > 0; }, get afloat() { return bath.level > BATH.full - 6; }, get drained() { return bath.pulled && bath.level <= BATH.dry + 4; },
        open(hot) { const i = hot ? 0 : 1; if (bath.taps[i]) return; bath.taps[i] = true; playWaterJet(3, 0.8); },
        rinse() { if (rinse > 0.4) return; rinse = RINSE_S; playWaterJet(RINSE_S, 0.9); },
        pull() { if (bath.pulled) return; bath.pulled = true; playScreech('gull'); playWaterJet(5, 1); },
        inTub: p => Math.abs(p.x - TUB.x) < TUB.w - 40 && Math.abs(p.z - TUB.z) < TUB.d - 40,
        wet: (p, r = 0) => bath.level > BATH.dry + 6 && bath.inTub(p) && p.y - r < F + bath.level,
        splash(x, z, size = 1) {
            const y = F + bath.level + 1;
            for (let i = Math.round(10 * size); i > 0; i--) { const a = rnd(0, TAU), v = rnd(8, 26) * size; emit(PUFF, x, y, z, { vx: Math.cos(a) * v, vy: rnd(28, 64) * size, vz: Math.sin(a) * v, g: 90, life: rnd(0.6, 1.1), s0: 2, s1: 6 * size, color: DROP, a: 0.75 }); }
            emit(RING, x, y, z, { life: 0.9, s0: 6, s1: 46 * size, color: SUDS, a: 0.6 });
        },
        step(s) {
            t += s; const n = bath.taps[0] + bath.taps[1];
            // Water: one tap fills half the tub, both all of it; with the plug out it all goes
            const goal = bath.pulled ? BATH.dry + 2 : [BATH.dry, BATH.half, BATH.full][n];
            bath.level = near(bath.level, goal, (bath.pulled ? DRAIN : RISE) * s);
            swirl = near(swirl, bath.pulled && bath.level > BATH.dry + 5 ? 1 : 0, s * 0.8);
            rinse = Math.max(0, rinse - s);
            foam = near(foam, n && !bath.pulled ? (rinse > 0 ? 0.25 : 1) : 0.12, s * (rinse > 0 ? 0.5 : 0.16));
            const pool = bath.pulled ? 0.3 + 0.7 * Math.min(1, Math.max(0, (bath.level - BATH.dry - 2) / 16)) : 1; // the last of it is a puddle round the drain
            water.mesh.scale.set(pool, 1, pool); water.mesh.position.x = TUB.x + (BATH.drain[0] - TUB.x) * (1 - pool);
            water.mesh.visible = bath.level > BATH.dry + 1; water.tick(s); water.set({ y: F + bath.level, swirl, foam, rain: rinse > 0 ? 1 : 0 });
            // The streams, the wheels still turning, the lever
            const run = n > 0; stream.visible = run; if (run) { stream.scale.set(0.7 + 0.35 * n, Math.max(4, 300 - bath.level), 0.7 + 0.35 * n); }
            wheels.forEach((w, i) => { w.userData.turn = near(w.userData.turn ?? 0, bath.taps[i] ? 7 : 0, s * 6); w.rotation.y = w.userData.turn; });
            lever.rotation.x = near(lever.rotation.x, rinse > 0 ? -2.5 : 0, s * 7);
            rain.visible = rinse > 0; rain.scale.y = 544 - bath.level;
            // Hot water steams, and the mirror mists over: somebody has drawn in it
            fog = near(fog, bath.taps[0] && bath.level > 90 ? 0.92 : 0, s * 0.09); steam.set(fog);
            // The plug flies out on its chain and hangs from the rim
            if (bath.pulled) { const k = Math.min(1, s * 3); _v.set(BATH.ring[0] - 54, F + 150 + Math.sin(t * 5) * 3, BATH.ring[2] + 18); stopper.position.lerp(_v, k); stopper.rotation.x = Math.sin(t * 4) * 0.4; }
            lay();
            if ((spray -= s) > 0) return;
            spray = 0.05;
            if (run) emit(PUFF, -370 + rnd(-9, 9), F + bath.level + 3, 355 + rnd(-9, 9), { vx: rnd(-14, 14), vy: rnd(14, 34), vz: rnd(-14, 14), g: 70, life: 0.7, s0: 2, s1: 7, color: SUDS, a: 0.6 });
            if (bath.taps[0] && !bath.pulled) emit(PUFF, rnd(-400, 400), F + bath.level + 8, TUB.z + rnd(-180, 180), { vx: rnd(-4, 4), vy: rnd(12, 24), life: rnd(2.2, 3.6), s0: 8, s1: 34, color: STEAM, a: 0.09 });
            if (rinse > 0) for (let i = 0; i < 7; i++) { const a = rnd(0, TAU), r = Math.sqrt(Math.random()) * 52; emit(PUFF, BATH.rose[0] + Math.cos(a) * r, F + 542, BATH.rose[1] + Math.sin(a) * r, { vx: Math.cos(a) * r * 2.6, vy: -190, vz: Math.sin(a) * r * 1.5, g: 260, life: 0.95, s0: 1.4, s1: 2.6, color: DROP, a: 0.8 }); }
            if (swirl > 0.3) emit(PUFF, BATH.drain[0] + rnd(-20, 20), F + bath.level + 2, BATH.drain[2] + rnd(-20, 20), { vy: rnd(8, 26), g: 50, life: 0.6, s0: 3, s1: 9, color: SUDS, a: 0.5 });
        },
    };
    lay();
    return bath;
}

// --- The fleet ---------------------------------------------------------------------------------------------------------
const OUTER = [[-310, 0, 240], [0, 0, 236], [310, 0, 240], [340, 0, 355], [310, 0, 470], [0, 0, 474], [-310, 0, 470], [-340, 0, 355]], INNER = [[-190, 0, 330], [0, 0, 326], [190, 0, 330], [200, 0, 355], [190, 0, 380], [0, 0, 384], [-190, 0, 380], [-200, 0, 355]];
const LENGTH = 1500; // of OUTER, about: the gunboats keep their distance on it
/** Rock what floats at (x, z): pitch and roll by the same slow waves everywhere. */
const rock = (g, t, k = 1) => { g.rotation.x = Math.sin(t * 1.3 + g.position.z * 0.02) * 0.05 * k; g.rotation.z = Math.sin(t * 1.7 + g.position.x * 0.02) * 0.07 * k; };

export function spawnFleet(bath) {
    const boat = (i, flag) => {
        const group = new THREE.Group(), mesh = flag ? M.pirate() : M.gunboat(i), hill = M.foamHill(i), path = flag ? INNER : OUTER, SIZE = flag ? 1.1 : 1.3, KEEL = flag ? 30 : 21;
        mesh.scale.setScalar(SIZE); group.add(mesh); group.rotation.order = 'YXZ';
        let s = flag ? 0 : i * LENGTH / 4, t = i * 1.7, wait = 150 + i * 45, over = 1, k = 0;
        group.rotation.y = along(path, s, group.position); group.position.y = F + BATH.dry + KEEL; group.rotation.z = Math.PI * 0.94; shapeOf(group);
        hill.scale.setScalar(0.001); group.parent?.add(hill);
        const unit = makeUnit({ group, name: flag ? 'Pirate flagship' : 'Tin gunboat', hp: flag ? 200 : 80, color: '#ff6a4a', labelY: flag ? 150 : 86, radius: flag ? 60 : 40, xp: flag ? 150 : 60,
            resist: (amount, weapon) => {
                if (over > 0.4) { glance(_v.copy(group.position).setY(group.position.y + 16), STEEL); return 0; }
                if (k < 0.4) return amount;
                if (weapon !== 'bullet') { k = 0; hill.userData.held = 5; for (let j = 0; j < 14; j++) emit(PUFF, group.position.x, group.position.y + 20, group.position.z, { vx: rnd(-50, 50), vy: rnd(10, 60), vz: rnd(-50, 50), drag: 1.5, life: 1, s0: 6, s1: 14, color: SUDS, a: 0.8 }); return amount * 0.6; }
                glance(_v.copy(group.position).setY(group.position.y + 34), SUDS); return 0;
            },
            think(au, dt) {
                const sec = dt / TARGET_FPS; t += sec;
                const afloat = bath.level > BATH.dry + KEEL + 14;
                over = near(over, afloat ? 0 : 1, sec * 0.7);
                if (over < 0.3) s += (flag ? 0.2 : 0.3) * dt;
                const way = along(path, s, _v), y = F + Math.max(BATH.dry + KEEL * (0.45 + 0.55 * over), bath.level + 3 + Math.sin(t * 1.6) * 1.6);
                group.position.set(_v.x, y, _v.z);
                const yaw = group.rotation.y; rock(group, t, 1 - over); group.rotation.y = yaw; group.rotation.z += over * Math.PI * 0.94;
                turnTo(group, way, 0.03 * dt);
                // Foam gathers over a boat unless the shower is on it
                hill.userData.held = Math.max(0, (hill.userData.held ?? 0) - sec);
                k = bath.rinsing ? near(k, 0, sec / 1.6) : near(k, afloat && !hill.userData.held ? 1 : 0, sec / FOAM_S * 1.6);
                hill.visible = k > 0.03; hill.scale.setScalar((flag ? 1.9 : 1.35) * Math.max(0.001, k)); hill.position.set(group.position.x, F + bath.level - 3, group.position.z); hill.rotation.y = t * 0.1 + i;
                if (over > 0.1 || (wait -= dt) > 0) return;
                _from.set(0, flag ? 70 : 44, flag ? 70 : 74).applyQuaternion(group.quaternion).add(group.position);
                if (!sees(_from, 470)) { wait = 20; return; }
                const at = aimPoint(_from, 0.85), n = flag ? 3 : 1;
                for (let j = 0; j < n; j++) shoot(_from, at, { speed: 0.85, damage: 8, spread: 0.04, turn: (j - (n - 1) / 2) * 0.12 });
                wait = (flag ? 170 : 200) + Math.random() * 70;
            } });
        group.parent.add(hill); bath.hills.push(hill);
        unit.foam = () => k; unit.hill = hill;
        return unit;
    };
    const fleet = [0, 1, 2, 3].map(i => boat(i, false)); fleet.push(boat(4, true));
    /** The foam of a boat that has gone down goes too. */
    fleet.tidy = () => { for (const u of fleet) if (u.hp <= 0 && u.hill.parent) { bath.splash(u.group.position.x, u.group.position.z, 1.4); u.hill.parent.remove(u.hill); } };
    return fleet;
}

// --- The duck ------------------------------------------------------------------------------------------------------------
const GUN_HP = 120, VALVE_HP = 330, GUNS = [[0, 86, 14, 0], [-19, 86, -32, -0.6], [19, 86, -32, 0.6]];
const POND = [[-290, 0, 330], [-150, 0, 285], [0, 0, 330], [150, 0, 285], [290, 0, 330], [290, 0, 385], [150, 0, 425], [0, 0, 380], [-150, 0, 425], [-290, 0, 385]];
export function spawnDuck(bath) {
    const group = new THREE.Group(), head = new THREE.Group(), hat = M.duckHat(); group.rotation.order = 'YXZ';
    head.add(M.duckHead(), hat); hat.position.set(0, 68, -4); head.position.set(0, 62, 52); group.add(M.duckBody(), head);
    let s = 0, t = 0, wait = 150, ram = 260, dash = 0, roll = 0, spin = 0, quack = 0, rise = 0, surge = 0;
    const dashTo = new THREE.Vector3();
    group.rotation.y = along(POND, s, group.position); group.position.y = F + bath.level - 90; shapeOf(group);
    const body = makeUnit({ group, name: 'Rubber duck', hp: 1000, color: '#ffce2e', xp: 0, boss: true, radius: 90, think() {},
        resist: amount => { if (open()) { belly.add(amount); return 0; } glance(_v.copy(group.position).setY(group.position.y + 70), [1, 0.85, 0.3], 7); if (quack <= 0) { quack = 0.5; } return 0; } }); // rubber
    const guns = GUNS.map(([x, y, z, a], i) => {
        const g = new THREE.Group(), barrel = M.duckBarrel(); g.add(M.duckTurret(), barrel); g.rotation.order = 'YXZ';
        return { g, barrel, x, y, z, a, wait: 120 + i * 45, unit: makeUnit({ group: g, name: 'Gun turret', part: true, hp: GUN_HP, color: '#ff5a5a', labelY: 48, radius: 24, think() {}, resist: amount => (rise < 1 ? 0 : amount) }) };
    });
    const valve = new THREE.Group(); valve.add(M.duckValve()); valve.scale.setScalar(1.35);
    const belly = shaken([{ at: valve.position, get alive() { return unit.hp > 0; }, get unit() { return unit; } }], 0.5); // a shot at her belly beside the valve does half
    const left = () => guns.filter(g => g.unit.hp > 0).length, part = () => (fight.index === 1 && bath.pulled ? 'drain' : ['guns', 'plug', 'valve'][fight.index]), open = () => fight.index === 2 && roll > 0.8;
    const ring = trigger({ at: new THREE.Vector3(BATH.ring[0], F + BATH.ring[1], BATH.ring[2]), r: 38, by: 'shot', label: 'plug', onSet() { bath.pull(); playSiren(); } });
    const seat = () => {
        group.updateMatrixWorld(true);
        for (const g of guns) if (g.unit.hp > 0) { g.g.position.set(g.x, g.y, g.z).applyMatrix4(group.matrixWorld); g.g.quaternion.setFromRotationMatrix(group.matrixWorld).multiply(_q.setFromEuler(_e.set(0, g.a, 0))); }
        valve.position.set(0, -1, 4).applyMatrix4(group.matrixWorld); valve.quaternion.setFromRotationMatrix(group.matrixWorld).multiply(_q.setFromEuler(_e.set(Math.PI / 2, 0, 0)));
    };
    const splashFan = (n, arc) => { // she beats the water: a fan of drops at the plane
        _from.set(group.position.x, F + bath.level + 60, group.position.z).addScaledVector(_v.set(Math.sin(group.rotation.y), 0, Math.cos(group.rotation.y)), 100);
        if (state._playerDown || !sees(_from, 640)) return;
        const at = aimPoint(_from, 0.75, 0.6); for (let i = 0; i < n; i++) shoot(_from, at, { speed: 0.75, damage: 8, spread: 0.03, turn: (i - (n - 1) / 2) * arc });
    };
    const sail = dt => {
        if (dash > 0) { // straight at where the plane is over the water
            dash -= dt; _v.subVectors(dashTo, group.position).setY(0); const d = _v.length(); if (d < 14) dash = 0; else group.position.addScaledVector(_v, Math.min(d, 1.5 * dt) / d);
            turnTo(group, Math.atan2(_v.x, _v.z), 0.09 * dt); surge -= dt; if (surge <= 0) { surge = 7; bath.splash(group.position.x, group.position.z, 0.9); }
            return;
        }
        s += (0.26 + 0.07 * (3 - left())) * dt; const way = along(POND, s, _v), d = Math.hypot(_v.x - group.position.x, _v.z - group.position.z), k = d > 6 ? Math.min(1, 0.9 * dt / d) : 1;
        group.position.x += (_v.x - group.position.x) * k; group.position.z += (_v.z - group.position.z) * k; turnTo(group, way, 0.035 * dt);
    };
    const unit = makeUnit({ group: valve, name: 'Rubber duck', hp: VALVE_HP, color: '#ffce2e', xp: 400, boss: true, radius: 30,
        resist: amount => { const n = fight.take(amount); if (!n && fight.index === 2) glance(valve.position, [1, 0.85, 0.3]); return n; },
        think(au, dt) {
            const sec = dt / TARGET_FPS; t += sec; quack -= sec; rise = Math.min(1, rise + sec * 0.5);
            const angry = 3 - left(), phase = part();
            if (phase === 'guns' || phase === 'plug') {
                sail(dt); rock(group, t, 1); group.position.y = F + bath.level - 14 + Math.sin(t * 1.4) * 2.5 - 90 * (1 - rise) ** 2;
                head.rotation.y = Math.max(-1, Math.min(1, Math.atan2(Math.sin(headingToPlayer(group) - group.rotation.y), Math.cos(headingToPlayer(group) - group.rotation.y))));
            }
            if (phase === 'guns') {
                for (const g of guns) {
                    if (g.unit.hp <= 0) continue;
                    const want = Math.atan2(plane.position.x - g.g.position.x, plane.position.z - g.g.position.z) - group.rotation.y, d = Math.atan2(Math.sin(want - g.a), Math.cos(want - g.a)); g.a += Math.max(-0.03 * dt, Math.min(0.03 * dt, d));
                    g.barrel.position.z = near(g.barrel.position.z, 0, 0.4 * dt);
                    if (rise < 1 || (g.wait -= dt) > 0) continue;
                    _from.set(0, 20, 56).applyQuaternion(g.g.quaternion).add(g.g.position);
                    if (Math.abs(d) > 0.4 || !sees(_from, 620)) { g.wait = 12; continue; }
                    const at = aimPoint(_from, 0.9, 0.7); for (const side of [-1, 1]) shoot(_from, at, { speed: 0.9, damage: 8, spread: 0.02, turn: side * 0.035 });
                    g.barrel.position.z = -9; g.wait = between(175 - 40 * angry);
                }
            } else if (phase === 'plug') {
                if ((ram -= dt) <= 0 && !state._playerDown) { ram = 250; dash = 130; dashTo.set(Math.max(-300, Math.min(300, plane.position.x)), 0, Math.max(300, Math.min(410, plane.position.z))); playScreech('gull'); }
                if ((wait -= dt) <= 0) { splashFan(7, 0.12); wait = between(130); }
            } else if (phase === 'drain') { // round and round, down with the water
                spin += dt * (0.02 + 0.05 * (1 - (bath.level - BATH.dry) / (BATH.full - BATH.dry))); const far = Math.max(0, (bath.level - BATH.dry) / (BATH.full - BATH.dry)) * 130, x = BATH.drain[0] - 60 + Math.cos(spin) * far, z = BATH.drain[2] + Math.sin(spin) * far * 0.6;
                group.position.x += (x - group.position.x) * Math.min(1, 0.05 * dt); group.position.z += (z - group.position.z) * Math.min(1, 0.05 * dt); group.position.y = F + Math.max(BATH.dry + 14, bath.level - 14); group.rotation.y += 0.05 * dt; rock(group, t, 3); head.rotation.y = Math.sin(t * 9) * 0.5;
            } else if (phase === 'valve') { // upside down on her head, belly up; now and then she rolls back over it
                const down = t % 8.5 > 6.3; roll = near(roll, down ? 0 : 1, sec * (down ? 1.3 : 0.9));
                const e = roll * roll * (3 - 2 * roll); group.rotation.y = near(group.rotation.y % TAU, Math.PI / 2, sec * 3); group.rotation.x = Math.sin(t * 7) * 0.04 * e; group.rotation.z = 2.6 * e + Math.sin(t * 5) * 0.05; group.position.y = F + BATH.dry + 14 + 122 * e;
                head.rotation.y = Math.sin(t * 6) * 0.35;
                if ((wait -= dt) <= 0) { wait = between(au.hp < VALVE_HP / 2 ? 85 : 120); _from.copy(group.position); _from.y += 110; if (sees(_from, 640)) { const at = aimPoint(_from, 0.7, 0.4); for (let i = 0; i < 6; i++) shoot(_from, at, { speed: 0.6 + Math.random() * 0.3, damage: 7, spread: 0.14 }); } }
            }
            seat(); valve.visible = fight.index === 2;
        } });
    const fight = phases(() => unit.hp, [
        { note: () => tr`Bullets bounce off the rubber. Shoot at the guns until all of them are gone (${left()} left).`, done: () => !left(),
            aim() { const g = guns.filter(o => o.unit.hp > 0).sort((a, b) => a.g.position.distanceToSquared(plane.position) - b.g.position.distanceToSquared(plane.position))[0]; return g ? _v.copy(g.g.position).setY(g.g.position.y + 16) : _v.copy(group.position); } },
        { title: 'Disarmed', sub: 'The duck has no guns left, but it still floats. Shoot at the gold ring to pull the plug and let the water out.', enter() { playBossRoar(); ram = 60; ring.arm(); bath.splash(group.position.x, group.position.z, 2); },
            note: () => (bath.pulled ? 'Down she goes…' : 'Pull the plug to let the water out: shoot at the gold ring at the end of the tub.'), trigger: () => (ring.armed ? ring : null), done: () => bath.drained, aim: () => (ring.armed ? ring.at : _v.copy(group.position).setY(group.position.y + 60)), step: dt => ring.step(dt) },
        { title: 'Aground', sub: 'The tub is empty, and the duck shows the valve in its belly. Dive into the tub and shoot at the valve.', floor: 0, open, enter() { t = 0; wait = 90; dash = 0; createExplosion(_v.copy(group.position).setY(group.position.y + 40), 0.8); }, note: () => (open() ? 'THE VALVE — FIRE!' : 'The duck is lying on its valve. Wait until it turns over, then shoot at the valve.'), aim: () => _v.copy(valve.position) },
    ]);
    seat(); valve.visible = false;
    let air = 0; const vel = new THREE.Vector3(), way = new THREE.Vector3();
    return {
        unit, fight, body, guns, tick(dt) { if (unit.hp > 0) { belly.step(); fight.step(dt); } }, end: () => ring.dispose(),
        maxHp: VALVE_HP + GUN_HP * 3, hp: () => Math.max(0, unit.hp) + guns.reduce((n, g) => n + Math.max(0, g.unit.hp), 0), angry: () => fight.index > 0,
        flight(sec) {
            if (!air) { air = 0.001; if (airUnits.includes(body)) airUnits.splice(airUnits.indexOf(body), 1); vel.set(-60, 260, -160); playScreech('gull'); }
            air += sec; if (air > 3.2) { if (group.parent) { createExplosion(group.position, 0.5); group.parent.remove(group); } return false; }
            way.set(Math.sin(air * 5.3) * 420, F + 420 + Math.sin(air * 7.1) * 190, Math.cos(air * 4.1) * 380).sub(group.position); vel.addScaledVector(way, sec * 5).multiplyScalar(1 - sec * 1.6);
            group.position.addScaledVector(vel, sec); group.rotation.x += sec * 9; group.rotation.z += sec * 13; const k = Math.max(0.16, 1 - air / 3.5); group.scale.set(k, k * (1 + 0.2 * Math.sin(air * 40)), k);
            for (let i = 0; i < 2; i++) emit(PUFF, group.position.x, group.position.y, group.position.z, { vx: -vel.x * 0.4, vy: -vel.y * 0.4, vz: -vel.z * 0.4, drag: 2, life: 0.8, s0: 5, s1: 16, color: STEAM, a: 0.6 });
            return true;
        },
    };
}
