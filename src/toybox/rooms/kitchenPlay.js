/**
 * What happens in the kitchen, apart from the order it happens in (kitchen.js): steam, hood and window, the pots and what
 * boils over, the pierogi, and the Mixer.
 *
 *   createKitchen(scene)   → kitchen
 *     kitchen.step(s)      `s` seconds of the mission
 *     kitchen.vent(k)      'kettle' off · 'window' open · 'hood' on: each takes a third of the steam away for good. The hood
 *                          goes on pulling: kitchen.draft(p, s) moves what flies over the stove up towards its grille
 *     kitchen.light()      the burners are lit: pots[i] = { lit, heat 0 … 1, spilt, at, knobAt }; off(i) turns one off, and the
 *                          gas it no longer burns makes the others hotter. At heat 1 a pot boils over: its flame is drowned, and
 *                          the soup lies on that part of the stove, scalding, to the end: kitchen.scalds(p, r)
 *     kitchen.onSpill      called with i when a pot boils over
 *   spawnPierogi(kitchen, i, n)   n pierogi jump out of pot i → units
 *   spawnMixer(kitchen)    the boss: { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js)
 *        tools    whisk, hook and beater, each with HP of its own; the enamel takes nothing
 *        plug     without tools it runs hot on the mains: pull the plug out of its socket
 *        motor    on its reserve it hops about the table and has to open its head to cool: the motor is open to shots then
 * Every height is measured from the floor.
 */
import { playBeamHum, playBossRoar, playScreech, playWaterJet } from '../../audio.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { FIRE, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { createExplosion } from '../../effects/effects.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { mount, nearest, phases, shaken } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, sees, shoot, turnTo } from '../toys.js';
import { trigger } from '../triggers.js';
import { COUNTER, HALL, HOOD, KITCHEN, POTS, SPOT, TABLE } from './kitchenMap.js';
import * as M from './kitchenModels.js';

const F = groundLevel, TAU = Math.PI * 2, V = ([x, y, z]) => new THREE.Vector3(x, F + y, z);
const STEAM = [0.97, 0.97, 0.95], WHITE = [1, 0.98, 0.92], STEEL = [0.85, 0.9, 1], HOT = [1, 0.7, 0.3], VOLT = [0.6, 0.85, 1], THICK = 0.0033;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _q = new THREE.Quaternion(), _hit = {};
const near = (a, b, rate) => a + Math.max(-rate, Math.min(rate, b - a)), rnd = (a, b) => a + Math.random() * (b - a);
let rangAt = -Infinity;
const glance = at => { if (performance.now() - rangAt > 150) { rangAt = performance.now(); sparkle(at, STEEL, 6); } };

export function createKitchen(scene) {
    const add = (m, at, ry = 0) => { m.position.copy(V(at)); m.rotation.y = ry; scene.add(m); return m; };
    const kettle = add(M.kettle(), [470, COUNTER.y, 530]), dial = add(M.knob(3), [470, COUNTER.y - 38, SPOT.knobZ + 16]), sashes = [-1, 1].map(s => { const o = M.sash(s); add(o.group, [-HALL.x + 16, 466, 60 + s * 140], Math.PI / 2); return o; }), cord = add(M.cord(), SPOT.cord);
    const colors = POTS.map(q => new THREE.Color(q.soup)), pots = POTS.map((q, i) => {
        const at = [q.x, COUNTER.y + 6, 540]; add(M.pot(i), at);
        const o = { lit: false, heat: 0, spilt: false, out: 0, flame: add(M.flame(), [q.x, COUNTER.y + 2, 540]), lid: add(M.lid(i), [q.x, COUNTER.y + 73, 540]), soup: add(M.soup(i), [q.x, COUNTER.y + 52, 540]), knob: add(M.knob(i), [q.x, SPOT.knobY, SPOT.knobZ + 18]), spill: M.spill(i), at: V([q.x, COUNTER.y + 70, 540]), knobAt: V([q.x, SPOT.knobY, SPOT.knobZ]), rgb: colors[i].toArray() };
        o.flame.visible = false; o.spill.visible = false; scene.add(o.spill); return o;
    });
    const vents = { kettle: false, window: false, hood: false }, fog = scene.fog;
    let t = 0, thick = 1, open = 0, spray = 0, gas = 1;
    const k = {
        vents, pots, sashes: sashes.map(o => o.group), cooking: false, onSpill: null, get steam() { return thick; }, get clear() { return thick < 0.05; },
        vent(name) { if (vents[name]) return; vents[name] = true; if (name === 'window') playScreech('gull'); else if (name === 'hood') playBeamHum(3, 0.7); else playWaterJet(0.8, 0.5); },
        light() { if (k.cooking) return; for (const n of Object.keys(vents)) k.vent(n); k.cooking = true; for (const o of pots) { o.lit = true; o.flame.visible = true; } },
        off(i) { const o = pots[i]; if (!o.lit) return; o.lit = false; gas += 0.12; playWaterJet(0.5, 0.4); },
        /** Everything off (the boss's stage begun by itself). */
        settle() { k.light(); for (const o of pots) o.lit = false; },
        draft(p, s) { if (!vents.hood || Math.abs(p.x - HOOD.x) > HOOD.w / 2 + 10 || p.z < 440 || p.y < F + COUNTER.y) return; p.y = Math.min(F + HOOD.y - 3, p.y + 26 * s); },
        scalds: (p, r) => pots.some(o => o.spilt && Math.abs(p.x - o.at.x) < 116 + r && p.z + r > COUNTER.front && p.y - r < F + COUNTER.y + 40 && p.y > F + COUNTER.y - 70),
        step(s) {
            t += s; const left = 3 - Object.values(vents).filter(Boolean).length;
            thick = near(thick, left / 3, s * 0.16);
            fog.density = KITCHEN.sky.fogDensity + (THICK - KITCHEN.sky.fogDensity) * thick; // (the room's own fog: no cost beyond what it has)
            // The window is shut, its panes misted over; its leaves swing into the room, past the end and back, and the steam goes out through it
            if (vents.window) open += s; const e = open ? 1 - Math.exp(-2.2 * open) * Math.cos(3 * open) : 0;
            sashes.forEach((o, i) => { o.group.rotation.y = Math.PI / 2 + (i ? -1 : 1) * (1.6 * e + 0.03 * Math.min(1, open) * Math.sin(t * 1.3 + i)); o.mist(Math.max(0, 1 - open / 2)); });
            if (open > 0 && open < 5 && Math.random() < s * 24) emit(PUFF, -HALL.x + rnd(90, 200), F + 466 + rnd(-90, 90), 60 + rnd(-110, 110), { vx: -rnd(60, 110), vy: rnd(0, 14), life: 1.4, s0: 12, s1: 34, color: STEAM, a: 0.3 });
            dial.rotation.z = near(dial.rotation.z, vents.kettle ? 0 : 1.6, s * 6); cord.position.y = F + SPOT.cord[1] + (vents.hood ? -7 : 0) + Math.sin(t * 2) * 0.8; kettle.rotation.z = vents.kettle ? 0 : Math.sin(t * 41) * 0.02;
            for (const o of pots) {
                const i = pots.indexOf(o);
                if (o.lit) { o.heat = Math.min(1, o.heat + s / POTS[i].seconds * gas); if (o.heat >= 1) { o.lit = false; o.spilt = true; o.spill.visible = true; o.out = 0.01; playWaterJet(2.4, 1); k.onSpill?.(i); } } else o.heat = near(o.heat, 0.12, s * 0.12);
                o.flame.visible = o.lit; if (o.lit) { o.flame.scale.set(1, 0.85 + 0.3 * Math.sin(t * 23 + i * 2), 1); }
                o.knob.rotation.z = near(o.knob.rotation.z, o.lit ? 1.6 : 0, s * 7); o.out = o.out ? Math.min(1, o.out + s * 0.9) : 0; o.spill.scale.set(0.3 + 0.7 * o.out, 1, 0.5 + 0.5 * o.out);
                const boil = Math.max(0, o.heat - 0.35) / 0.65, jump = boil * boil * Math.abs(Math.sin(t * (9 + 12 * boil) + i)); // its lid says how near it is
                o.lid.position.y = F + COUNTER.y + 73 + jump * 15; o.lid.rotation.set(Math.sin(t * 19 + i) * 0.24 * jump, o.lid.rotation.y + boil * s * 0.8, Math.cos(t * 17 + i) * 0.24 * jump); o.soup.position.y = F + COUNTER.y + 48 + 18 * boil; o.soup.rotation.y = t * 0.5;
                if (boil > 0.3 && Math.random() < s * 14 * boil) emit(PUFF, o.at.x + rnd(-30, 30), o.at.y + 6, 540 + rnd(-30, 30), { vx: rnd(-6, 6), vy: rnd(20, 44), life: 1.4, s0: 6, s1: 24, color: STEAM, a: 0.22 });
                if (boil > 0.75 && Math.random() < s * 16) emit(PUFF, o.at.x + rnd(-40, 40), o.at.y, 540 - rnd(20, 42), { vx: rnd(-10, 10), vy: rnd(10, 40), vz: -rnd(10, 40), g: 130, life: 0.8, s0: 3, s1: 5, color: o.rgb, a: 0.9 });
                if (o.spilt && Math.random() < s * 9) emit(PUFF, o.at.x + rnd(-110, 110), F + COUNTER.y + 12, 540 + rnd(-60, 40), { vy: rnd(14, 34), life: 1.5, s0: 7, s1: 26, color: STEAM, a: 0.25 });
            }
            if ((spray -= s) > 0) return; spray = 0.05;
            if (!vents.kettle) emit(PUFF, 470, F + COUNTER.y + 70, 460, { vx: rnd(-12, 12), vy: rnd(24, 50), vz: -rnd(50, 90), drag: 0.6, life: 1.6, s0: 5, s1: 42, color: STEAM, a: 0.35 });
            if (vents.hood) { const x = rnd(-200, 200); emit(PUFF, x, F + COUNTER.y + 90 + rnd(0, 40), rnd(490, 580), { vx: -x * 0.2, vy: rnd(80, 120), life: 1.2, s0: 5, s1: 15, color: STEAM, a: thick > 0.1 ? 0.3 : 0.1 }); }
            if (thick > 0.05 && open > 0.5) emit(PUFF, -540, F + rnd(380, 560), 60 + rnd(-90, 90), { vx: -rnd(60, 100), life: 1, s0: 14, s1: 30, color: STEAM, a: 0.25 });
        },
    };
    return k;
}

// --- Pierogi ----------------------------------------------------------------------------------------------------------------
export function spawnPierogi(kitchen, i, n) {
    const from = kitchen.pots[i].at, solids = solidWorld()?.solids;
    playWaterJet(0.7, 0.6); for (let k = 0; k < 20; k++) emit(PUFF, from.x, from.y, from.z, { vx: rnd(-50, 50), vy: rnd(60, 130), vz: rnd(-80, 10), g: 170, life: 0.9, s0: 3, s1: 6, color: kitchen.pots[i].rgb, a: 0.9 });
    return Array.from({ length: n }, (_, j) => {
        const group = new THREE.Group(), { body, edge } = M.pierog(), home = new THREE.Vector3(from.x * 1.5 + (j - (n - 1) / 2) * 130, F + 410 + (j % 2) * 60, 290 - (i % 2) * 90); group.add(body, edge); edge.position.y = 6; group.rotation.order = 'YXZ'; group.scale.setScalar(1.1);
        group.position.copy(from); group.rotation.y = Math.PI; shapeOf(group);
        let t = i * 40 + j * 23, wait = 150 + j * 60, up = 0;
        return makeUnit({ group, name: 'Pieróg', hp: 50, color: '#ffe0a0', labelY: 44, radius: 28, think(au, dt) {
            t += dt; up = Math.min(1, up + dt / 70); edge.rotation.x = Math.sin(t * 0.5) * 0.5; edge.scale.y = 1 + 0.25 * Math.sin(t * 0.5);
            _v.copy(home); _v.x += Math.sin(t * 0.019) * 90; _v.y += Math.sin(t * 0.05) * 16; _v.z += Math.cos(t * 0.015) * 60;
            if (up < 1) { const e = up * up * (3 - 2 * up); group.position.lerpVectors(from, _v, e).y += Math.sin(Math.PI * up) * 40 * (1 - up); } // out of the pot in a leap, clear of the hood
            else { _v.sub(group.position); const d = _v.length(); group.position.addScaledVector(_v, Math.min(1, 1.1 * dt / Math.max(1, d))); if (solids?.hit(group.position.x, group.position.y, group.position.z, 22, 0, _hit)) group.position.addScaledVector(_w.set(_hit.nx, _hit.ny, _hit.nz), _hit.depth); }
            turnTo(group, headingToPlayer(group), 0.06 * dt); group.rotation.z = Math.sin(t * 0.06) * 0.16;
            if (up < 1 || (wait -= dt) > 0) return;
            _from.set(0, -6, 26).applyQuaternion(group.quaternion).add(group.position); if (!sees(_from, 440)) { wait = 20; return; }
            const at = aimPoint(_from, 0.8); for (const s of [-1, 1]) shoot(_from, at, { speed: 0.8, damage: 6, spread: 0.03, turn: s * 0.05 }); wait = 190 + Math.random() * 80;
        } });
    });
}

// --- The Mixer ---------------------------------------------------------------------------------------------------------------
const TOOL_HP = 130, MOTOR_HP = 300, SIZE = 1.25, TOOLS = ['Whisk', 'Dough hook', 'Beater'];
/** The Mixer as it stands on the table before its stage (toybox/waiting.js). */
export function mixerFigure() {
    const D = M.MIX, put = (mesh, at) => { mesh.position.set(...at); return mesh; }, group = new THREE.Group(), head = put(new THREE.Group(), D.hinge), hub = put(new THREE.Group(), D.tools); group.scale.setScalar(SIZE);
    for (let i = 0; i < 3; i++) { const b = i / 3 * TAU, tool = put(M.mixerTool(i), [Math.sin(b) * 8, -Math.cos(b) * 8, 0]); tool.rotation.set(0, 0, b, 'ZYX'); hub.add(tool); }
    head.add(M.mixerHead(), hub); return group.add(M.mixerBase(), put(M.mixerBowl(), D.bowl), head);
}

export function spawnMixer(kitchen) {
    const group = new THREE.Group(), head = new THREE.Group(), carrier = new THREE.Group(), D = M.MIX; group.rotation.order = 'YXZ'; group.scale.setScalar(SIZE);
    group.add(M.mixerBase(), head); const bowl = M.mixerBowl(); bowl.position.set(...D.bowl); group.add(bowl); head.position.set(...D.hinge); head.add(M.mixerHead(), carrier); carrier.position.set(...D.tools);
    const home = V([TABLE.x, TABLE.y, TABLE.z]); let t = 0, spin = 0.05, wait = 150, slam = 0, lift = 0, hop = 0, a = 0, cooling = 0;
    group.position.copy(home); shapeOf(group);
    const cord = M.cable('on', [[0, TABLE.y + 12, TABLE.z + 90], [40, TABLE.y + 6, TABLE.z + 200], [70, TABLE.y - 20, TABLE.z + 252], [90, 60, TABLE.z + 290], [130, 5, 220], [200, 5, 380], [236, 40, 452], [242, 200, 454], [250, COUNTER.y + 12, 462], [280, COUNTER.y + 6, 520], [SPOT.socket[0], SPOT.socket[1] - 40, 566], [SPOT.socket[0], SPOT.socket[1], 566]]), off = M.cable('off', [[0, TABLE.y + 12, TABLE.z + 90], [40, TABLE.y + 6, TABLE.z + 200], [70, TABLE.y - 20, TABLE.z + 252], [90, 60, TABLE.z + 290], [130, 5, 220], [200, 5, 330], [120, 5, 390], [20, 5, 350]]), plug = M.plug();
    plug.position.copy(V([SPOT.socket[0], SPOT.socket[1], 580])); off.visible = false;
    const body = makeUnit({ group, name: 'Mixer', hp: 2000, color: '#ff5a4a', xp: 0, boss: true, radius: 100, think() {}, resist: amount => { (fight.index === 2 ? motorShare : toolShare).add(amount); glance(_v.copy(group.position).setY(group.position.y + 170)); return 0; } });
    group.parent.add(cord, off, plug);
    const tools = [0, 1, 2].map(i => { const b = i / 3 * TAU, mesh = M.mixerTool(i); mesh.rotation.set(0, 0, b, 'ZYX'); // like the blades of a propeller
        const o = mount({ parent: carrier, mesh, at: [Math.sin(b) * 8, -Math.cos(b) * 8, 0], scale: SIZE, name: TOOLS[i], hp: TOOL_HP, color: '#ffd05a', radius: 30, labelY: 26 }); o.mid = out => out.set(0, -44 * SIZE, 0).applyQuaternion(mesh.getWorldQuaternion(_q)).add(o.at); return o; }), toolShare = shaken(tools, 0.25);
    const motor = new THREE.Group(); motor.add(M.mixerMotor()); motor.scale.setScalar(SIZE);
    const isOpen = () => fight.index === 2 && lift > 0.6, motorShare = shaken([{ at: motor.position, get alive() { return unit.hp > 0 && isOpen(); }, get unit() { return unit; } }], 0.4);
    const left = () => tools.filter(o => o.alive).length;
    const pull = trigger({ at: V(SPOT.socket), r: 40, by: 'both', label: 'plug', onSet() { cord.visible = false; off.visible = true; plug.position.copy(V([10, 9, 348])); plug.rotation.y = 2; for (let i = 0; i < 26; i++) emit(SPARK, SPOT.socket[0], F + SPOT.socket[1], 575, { vx: rnd(-80, 80), vy: rnd(-20, 90), vz: -rnd(20, 90), g: 170, life: 0.7, s0: 2.6, s1: 1, color: VOLT, glow: 1 }); playBeamHum(0.8, 1); } });
    const mouth = () => _from.set(0, 34, 128).applyQuaternion(group.quaternion).add(group.position).setY(group.position.y + 185);
    const spit = (n, arc) => { const from = mouth(); if (state._playerDown || !sees(from, 640)) return false; const at = aimPoint(from, 0.85, 0.65); for (let i = 0; i < n; i++) shoot(from, at, { speed: 0.85, damage: 7, spread: 0.03, turn: (i - (n - 1) / 2) * arc }); return true; };
    const ring = n => { _from.copy(group.position).setY(group.position.y + 120); if (state._playerDown) return; const at = aimPoint(_from, 0.7, 0.3); for (let i = 0; i < n; i++) shoot(_from, at, { speed: 0.7, damage: 7, spread: 0.01, turn: (i + 0.5) / n * TAU }); for (let i = 0; i < 16; i++) emit(PUFF, group.position.x, group.position.y + 60, group.position.z, { vx: rnd(-120, 120), vy: rnd(10, 60), vz: rnd(-120, 120), drag: 1.6, life: 1.6, s0: 10, s1: 40, color: WHITE, a: 0.4 }); };
    const seat = () => { group.updateMatrixWorld(true); for (const o of tools) o.seat(); motor.position.set(...D.motor).applyMatrix4(group.matrixWorld); motor.quaternion.copy(group.quaternion); motor.updateMatrixWorld(true); };
    const unit = makeUnit({ group: motor, name: 'Mixer', hp: MOTOR_HP, color: '#ff5a4a', xp: 400, boss: true, radius: 40, resist: amount => { const n = fight.take(amount); if (!n) glance(motor.position); return n; },
        think(au, dt) {
            const sec = dt / TARGET_FPS, i = fight.index; t += sec;
            const fast = i === 1 ? 0.3 : i === 2 ? 0.02 : 0.03 + 0.015 * (3 - left()); spin = near(spin, fast, 0.003 * dt); carrier.rotation.z += spin * dt; for (const o of tools) if (o.alive) o.unit.group.children[0].rotation.y -= 0.3 * dt;
            if (i < 2) { turnTo(group, headingToPlayer(group), (i ? 0.03 : 0.018) * dt); group.position.set(home.x + (i ? Math.sin(t * 47) * 2.4 : 0), home.y, home.z + (i ? Math.cos(t * 41) * 2.4 : 0)); }
            if (i === 0) { if ((wait -= dt) <= 0) wait = spit(3 + (3 - left()), 0.1) ? between(130) : 15; if ((slam += dt) > 420) { slam = 0; ring(9); playBossRoar(); } }
            if (i === 1) { if ((wait -= dt) <= 0) { ring(11); wait = between(120); } if (Math.random() < sec * 14) emit(FIRE, group.position.x + rnd(-20, 20), group.position.y + 200, group.position.z + rnd(-20, 20), { vy: 20, life: 0.5, s0: 6, s1: 2, a: 0.9 }); }
            if (i === 2) { // hop, hop, stop and open to cool
                cooling -= dt; if (cooling < -230) cooling = 250; const cool = cooling > 0; lift = near(lift, cool ? 1 : 0, sec * 1.8);
                if (!cool && lift < 0.1) { hop += dt / 34; const j = hop % 1; a += dt * 0.014; group.position.set(home.x + Math.sin(a) * 86, home.y + Math.sin(j * Math.PI) * 34, home.z + Math.cos(a) * 86); turnTo(group, a + Math.PI / 2, 0.06 * dt); } else group.position.y = near(group.position.y, home.y, 1.4 * dt);
                if (cool && Math.random() < sec * 18) emit(PUFF, motor.position.x + rnd(-16, 16), motor.position.y + 20, motor.position.z + rnd(-16, 16), { vy: rnd(30, 60), life: 1.1, s0: 5, s1: 18, color: STEAM, a: 0.4 });
                if ((wait -= dt) <= 0) { if (cool) ring(7); else spit(4, 0.12); wait = between(105); }
            }
            head.rotation.x = -1.15 * lift + (i === 1 ? Math.sin(t * 31) * 0.05 : 0); group.rotation.z = i === 1 ? Math.sin(t * 37) * 0.03 : 0; bowl.rotation.y = t; seat(); motor.visible = i === 2;
        } });
    const fight = phases(() => unit.hp, [
        { note: () => tr`It is enamel all over, and shots bounce off. Shoot the tools it mixes with. Tools left: ${left()}.`, done: () => !left(), aim: () => { const o = nearest(tools); return o ? o.mid(_w) : _w.copy(group.position); } },
        { title: 'Overheating!', sub: 'It draws all the current it can get. Pull its plug out of the wall, beside the hood: shoot it or fly into it.', enter() { createExplosion(_v.copy(group.position).setY(group.position.y + 130), 0.8); playBossRoar(); wait = 70; pull.arm(); }, note: () => 'PULL THE PLUG: it is in the wall to the right of the stove. Shoot it or fly into it.', trigger: () => (pull.armed ? pull : null), done: () => !pull.armed && pull.sets > 0, aim: () => pull.at, step: dt => pull.step(dt) },
        { title: 'On reserve', sub: 'It has to open its head to cool down, and then its motor is bare. Shoot only at that moment.', floor: 0, open: isOpen, enter() { cooling = 200; wait = 100; a = Math.atan2(group.position.x - home.x, group.position.z - home.z); playScreech('gull'); }, note: () => (isOpen() ? 'THE MOTOR — FIRE!' : 'Its head is shut, and shots do nothing. Wait until it has to cool down and opens it.'), aim: () => _w.copy(motor.position) },
    ]);
    seat(); motor.visible = false;
    return { unit, fight, body, tools, tick(dt) { if (unit.hp > 0) { toolShare.step(); motorShare.step(); fight.step(dt); } }, end() { pull.dispose(); for (let i = 0; i < 40; i++) emit(PUFF, group.position.x, group.position.y + 100, group.position.z, { vx: rnd(-140, 140), vy: rnd(20, 150), vz: rnd(-140, 140), drag: 1.4, g: 30, life: 2, s0: 12, s1: 46, color: i % 3 ? WHITE : HOT, a: 0.5 }); },
        maxHp: MOTOR_HP + 3 * TOOL_HP, hp: () => Math.max(0, unit.hp) + tools.reduce((n, o) => n + Math.max(0, o.unit.hp), 0), angry: () => fight.index > 0 };
}
