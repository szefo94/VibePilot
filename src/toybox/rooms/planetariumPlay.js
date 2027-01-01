/**
 * What happens in the planetarium, apart from the order it happens in (planetarium.js): the orrery, the meteors, the comet and the old
 * star projector, Professor Nova.
 *
 *   createHall(scene)      → hall
 *     hall.step(s)         `s` seconds of the mission
 *     hall.planets         { def, at, lit, moving, state: 'up' | 'fall' | 'down' | 'gone' }; light(i): it glows, and goes round
 *     hall.shine()         the Sun is lit
 *     hall.knock(o)        a planet is struck off its arm; hall.fallen() those that lie about, `up()` those that still turn
 *     hall.house(k)        the house lights of a third of the hall; `lights` counts them
 *     hall.hazards()       what stands or turns in the way without being one of the solids (the scripted pilot steers clear)
 *     hall.hits(p, r)      does p touch one of those, or the middle of the black hole?
 *     hall.drag(p, s)      the black hole draws the plane in and round
 *   spawnRock(hall, size, at, iron)   a plaster meteor on its way to a planet: shot, it breaks in two smaller ones (split(u) → those);
 *                          iron does not break: shots push it, and it bursts on the wall
 *   spawnComet(hall)       round the Sun on a long ellipse, fast when near: only there her ice is off
 *   spawnNova(hall)        the boss: { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js)
 *        bear     he projects the Great Bear: seven stars; she throws stars, and the planets that were knocked down
 *        hole     a black hole over him swallows all shots; but no picture stands the light: three switches of the house lights
 *        glare    his lamp runs hot, his shutter is open, beams of light turn through the hall
 *        head     his front ball jumps off and hops round the hall
 * Every height is measured from the floor.
 */
import { playBeamHum, playBossRoar, playGlass, playNote, playScreech, playWaterJet, _playKeyClick } from '../../audio.js';
import { damagePlayer } from '../../combat/collision.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { camera, scene as world } from '../../core/scene.js';
import { createExplosion } from '../../effects/effects.js';
import { FIRE, GLOW, PUFF, RING, SPARK, emit, sparkle } from '../../effects/particles.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { airUnits } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { mount, nearest, phases, shaken } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, ownShot, pitchTo, sees, shoot, turnTo } from '../toys.js';
import { trigger } from '../triggers.js';
import { HALL, PLANETS, ROUND, SUN } from './planetariumMap.js';
import * as M from './planetariumModels.js';
import { TAU, V, burst, clamp01, ease, near, rnd } from './spaceKit.js';

const F = groundLevel, PACE = 30, STAR = [1, 0.9, 0.55], ICE = [0.75, 0.93, 1], DUST = [0.72, 0.67, 0.6], HOT = [1, 0.75, 0.35], VIOLET = [0.75, 0.5, 1], HOLE = 300;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3();
const flat = p => Math.hypot(p.x, p.z);

export function createHall(scene) {
    const look = scene.getObjectByName('toybox:planetarium')?.userData ?? {}, sun = M.sun(), prof = M.nova(), sheet = M.dustSheet(); let t = 0, lit = false, heat = 0, wake = -1; scene.add(sun.ball, prof.body, sheet); prof.body.position.y = sheet.position.y = F; prof.turn.add(prof.head); prof.head.position.z = M.NOVA.reach; prof.shutter.visible = false; sheet.userData.noHit = true;
    const planets = PLANETS.map((def, i) => { const mesh = M.planet(i), arm = M.arm(i); arm.position.y = F; scene.add(mesh, arm); return { def, i, mesh, arm, a: def.at, at: mesh.position, lit: false, moving: false, state: 'up', v: 0, r: def.ring ? def.ring * 0.75 : def.r, glow: 0 }; });
    planets[6].mesh.visible = false; planets[6].state = 'gone'; // (it lies in the waste-paper basket)
    const hall = {
        planets, prof, sheet, lights: 0, hole: null, get lit() { return lit; }, wake() { if (wake < 0) wake = 0; },
        shine() { lit = true; playBeamHum(1, 0.8); burst(sun.ball.position, 30, { kind: SPARK, color: HOT, v: 170, glow: 1, s0: 6, s1: 2 }); },
        light(i) { const o = planets[i]; o.lit = o.moving = true; o.glow = 1; sparkle(o.at, STAR, 26); playNote([60, 64, 67, 69, 72, 76, 79][i]); },
        home() { const o = planets[6]; o.state = 'up'; o.mesh.visible = true; },
        up: () => planets.filter(o => o.state === 'up'), fallen: () => planets.filter(o => o.state === 'down' || o.state === 'fall'),
        knock(o) { if (o.state !== 'up') return; o.state = 'fall'; o.v = 0; o.lit = false; burst(o.at, 16, { color: DUST, v: 80 }); playScreech('gull'); },
        house(k) { hall.lights++; look.house?.(k); _playKeyClick(); playBeamHum(0.6, 0.5); },
        hazards: () => [...(wake < 0 ? [{ x: 0, z: 0, r: 104, top: 240, foot: 0 }] : []), ...planets.filter(o => o.state === 'up').map(o => ({ x: o.at.x, z: o.at.z, r: o.r + 6, top: o.at.y - F + o.def.r, foot: o.at.y - F - o.def.r })), ...(hall.hole ? [{ x: 0, z: 0, r: 60, top: HOLE + 60, foot: HOLE - 60 }] : [])],
        hits(p, r) {
            if (wake < 0 && p.y < F + 215 && flat(p) < 96 + r) return true; // (once awake he is a unit, and is rammed as any other)
            if (hall.hole && _v.set(0, F + HOLE, 0).distanceTo(p) < 40 + r) return true;
            return planets.some(o => o.state === 'up' && o.at.distanceTo(p) < o.def.r * 0.85 + r);
        },
        drag(p, s) { const h = hall.hole; if (!h) return; const k = h.k * (0.4 + 0.6 * clamp01(1 - flat(p) / 640)), d = Math.max(1, flat(p)); _v.set(p.x / d, 0, p.z / d); p.x += (-_v.x * 20 + _v.z * 24) * k * s; p.z += (-_v.z * 20 - _v.x * 24) * k * s; p.y += (F + HOLE - p.y) * 0.05 * k * s; },
        step(s) {
            t += s; heat = near(heat, lit ? 1 : 0, s * 0.8); sun.ball.material.emissiveIntensity = 0.05 + heat * (0.85 + 0.06 * Math.sin(t * 5)); sun.ball.rotation.y += s * 0.15 * heat; if (look.dome) look.dome.rotation.y += s * 0.012; look.shine?.(heat); look.step?.(s);
            if (heat > 0.05) emit(GLOW, 0, F + SUN.y, 0, { life: 0.06, s0: 250 * heat, s1: 250 * heat, color: HOT, glow: 1, a: 0.3 });
            for (const o of planets) {
                const gone = o.state !== 'up'; o.arm.rotation.y = o.a; if (o.moving) o.a += s * PACE / o.def.orbit * (hall.fast ?? 1); o.mesh.userData.ball.rotation.y += s * (o.lit ? 0.9 : 0.1);
                o.glow = near(o.glow, 0, s * 0.5); o.mesh.userData.ball.material.emissiveIntensity = o.lit ? 0.2 + o.glow : 0.04;
                if (!gone) o.at.set(Math.sin(o.a) * o.def.orbit, F + o.def.y, Math.cos(o.a) * o.def.orbit);
                else if (o.state === 'fall') { o.v += 260 * s; o.at.y -= o.v * s; const rest = F + (flat(o.at) > 325 ? 92 : 2) + o.def.r; if (o.at.y < rest) { o.at.y = rest; if (o.v > 90) { o.v *= -0.42; burst(o.at, 8, { color: DUST, v: 50 }); _playKeyClick(); } else o.state = 'down'; } }
            }
            if (wake >= 0 && wake < 1) { wake = Math.min(1, wake + s / 1.6); sheet.position.y = F + 420 * wake * wake; sheet.position.x = 300 * wake * wake; sheet.rotation.set(wake * 1.2, wake * 2, wake * 0.8); sheet.scale.set(1 + wake * 0.2, 1 - wake * 0.7, 1 + wake * 0.2); if (wake >= 1) sheet.visible = false; }
        },
    };
    return hall;
}

// --- Meteors ------------------------------------------------------------------------------------------------------------------
const ROCK_HP = [10, 20, 50];
/** From high up by the dome, at angle `a`. */
export const sky = a => V([Math.sin(a) * 560, 540, Math.cos(a) * 560]);
export function spawnRock(hall, size, at, iron = false, push = null) {
    const group = new THREE.Group(), mesh = M.rock(size, iron), r = M.ROCK[size]; group.add(mesh); group.position.copy(at); shapeOf(group); const v = push?.clone() ?? new THREE.Vector3(), spin = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); let to = null, shy = push ? 1.4 : 0;
    const speed = [0.8, 0.72, 0.6][size] * (iron ? 0.9 : 1);
    const unit = makeUnit({ group, name: iron ? 'Iron meteorite' : 'Meteor', hp: iron ? 100 : ROCK_HP[size], color: iron ? '#9fb0c4' : '#d8b890', labelY: r + 14, radius: r, resist: iron ? n => { _v.subVectors(group.position, plane.position).setY(0).normalize(); v.addScaledVector(_v, Math.min(2.4, n * 0.075)); v.clampLength(0, 3.4); emit(SPARK, group.position.x, group.position.y, group.position.z, { vx: rnd(-60, 60), vy: rnd(0, 60), vz: rnd(-60, 60), life: 0.4, s0: 4, s1: 1, color: HOT, glow: 1 }); return 0; } : null, think(au, dt) {
        const s = dt / TARGET_FPS, p = group.position; mesh.rotation.x += spin.x * s; mesh.rotation.y += spin.y * s; mesh.rotation.z += spin.z * s; shy = Math.max(0, shy - s);
        if (to?.state !== 'up') to = hall.up().reduce((x, y) => (!x || y.at.distanceToSquared(p) < x.at.distanceToSquared(p) ? y : x), null);
        if (to) { const b = to.a + (to.moving ? 1 : 0) * PACE / to.def.orbit * to.at.distanceTo(p) / (speed * TARGET_FPS); _v.set(Math.sin(b) * to.def.orbit, to.at.y, Math.cos(b) * to.def.orbit).sub(p); } else _v.set(-p.z, F + 330 - p.y, p.x); const d = to ? to.at.distanceTo(p) : 0; _v.multiplyScalar(speed / Math.max(1, _v.length()));
        if (shy <= 0) { if (iron) { v.multiplyScalar(0.985 ** dt); v.addScaledVector(_v, 0.017 * dt); } else v.lerp(_v, Math.min(1, 0.03 * dt)); }
        p.addScaledVector(v, dt); p.y = Math.max(F + 130 + r, p.y); const out = flat(p), wall = (p.y > F + ROUND.wall ? ROUND.lean : ROUND.r) - r;
        if (out > wall) { const away = (v.x * p.x + v.z * p.z) / out; if (iron && away > 0.7) { createExplosion(p, 1); burst(p, 24, { color: [0.55, 0.6, 0.68], v: 160, g: 160, s0: 8, s1: 4 }); au.hp = 0; destroyAirUnit(au, { reward: true }); return; } p.x *= wall / out; p.z *= wall / out; if (away > 0) { v.x -= 1.6 * away * p.x / out; v.z -= 1.6 * away * p.z / out; } }
        if (Math.random() < s * (iron ? 10 : 6)) emit(iron ? FIRE : PUFF, p.x + rnd(-r, r) * 0.5, p.y + rnd(-r, r) * 0.5, p.z + rnd(-r, r) * 0.5, { vx: -v.x * 20, vy: 8 - v.y * 20, vz: -v.z * 20, life: iron ? 0.6 : 1.4, s0: r * 0.3, s1: r * (iron ? 0.1 : 0.7), color: iron ? undefined : DUST, a: 0.5 });
        if (to && shy <= 0 && d < r + to.def.r) { hall.knock(to); if (iron) { v.set(p.x, 0, p.z).setLength(0.9); shy = 1.2; } else { au.hp = 0; destroyAirUnit(au, { reward: false }); au.spent = true; burst(p, 14, { color: DUST, v: 90 }); } }
    } });
    unit.size = size; unit.iron = iron; return unit;
}
export function split(hall, u) {
    if (u.iron || u.spent || !u.size) return []; const p = u.group.position, a = Math.atan2(p.x - plane.position.x, p.z - plane.position.z); burst(p, 14, { color: DUST, v: 100 });
    return [-1, 1].map(s => spawnRock(hall, u.size - 1, _w.copy(p).add(_v.set(Math.cos(a) * s * 16, 0, -Math.sin(a) * s * 16)), false, _from.set(Math.cos(a) * s * 1.1, 0.2 * s, -Math.sin(a) * s * 1.1)));
}
export function spawnComet(hall) {
    ownShot('ice', { r: 6, make: M.iceShot, straight: true });
    const { group, core, ice } = M.comet(), P = 230, E = 0.55; let a = Math.PI + 0.3, turn = 0.6, t = 0, wait = 90, bare = 0; const place = () => { const r = P / (1 + E * Math.cos(a)), b = a + turn; group.position.set(Math.sin(b) * r, F + 288 + 26 * Math.sin(t * 0.9), Math.cos(b) * r); return r; }; place(); shapeOf(group);
    const unit = makeUnit({ group, name: 'Comet', hp: 110, color: '#9fe4ff', labelY: 58, radius: 42, resist: n => { if (bare > 0.5) return n; burst(group.position, 3, { kind: SPARK, color: ICE, v: 60, glow: 1, s0: 4, s1: 1 }); return 0; }, think(au, dt) {
        const s = dt / TARGET_FPS; t += s; let r = place(); a += s * 23000 / (r * r); if (a > 3 * Math.PI) { a -= TAU; turn += 1.1; } r = place(); bare = near(bare, r < 385 ? 1 : 0, s * 2.4); au.bare = bare > 0.5; ice.visible = bare < 0.98; ice.scale.setScalar(1 - 0.45 * bare); core.rotation.y = headingToPlayer(group); ice.rotation.y += s * 0.6; ice.rotation.x += s * 0.3;
        // Her tail always points away from the Sun, and is the longer the nearer she is
        const p = group.position, d = Math.max(1, flat(p)), hot = clamp01(1.5 - d / 330), n = 1 + Math.round(3 * hot); for (let i = 0; i < n; i++) emit(GLOW, p.x + rnd(-14, 14), p.y + rnd(-14, 14), p.z + rnd(-14, 14), { vx: p.x / d * rnd(120, 220) * (0.5 + hot), vy: rnd(-8, 8), vz: p.z / d * rnd(120, 220) * (0.5 + hot), life: 0.9, s0: 24, s1: 6, color: Math.random() < 0.3 ? [1, 1, 1] : [0.45, 0.75, 1], glow: 1, a: 0.35 });
        if (bare > 0.4 && Math.random() < s * 14) emit(PUFF, p.x + rnd(-20, 20), p.y - 20, p.z + rnd(-20, 20), { vy: -10, g: 200, life: 1, s0: 4, s1: 6, color: ICE, a: 0.8 });
        if ((wait -= dt) > 0) return; _from.copy(p); if (!sees(_from, 520)) { wait = 20; return; } const at = aimPoint(_from, 0.85); for (const k of [-1, 0, 1]) shoot(_from, at, { toy: 'ice', speed: 0.85, damage: 7, spread: 0.03, turn: k * 0.11 }); playGlass(0.2); wait = 110;
    } });
    unit.end = () => { const p = group.position; playWaterJet(1.6, 0.8); for (let i = 0; i < 70; i++) { const k = i / 70; emit(PUFF, p.x * (1 - k), p.y - 60 * k, p.z * (1 - k), { vx: rnd(-20, 20), vy: rnd(-10, 40), vz: rnd(-20, 20), g: 190, life: 1.6, s0: 5, s1: 9, color: ICE, a: 0.7, glow: 1 }); } };
    return unit;
}

// --- Professor Nova ------------------------------------------------------------------------------------------------------------
const STAR_HP = 20, BODY = 420, HEAD = 230, RAYS = 6;
export function spawnNova(hall) {
    ownShot('star', { r: 7, make: M.starShot }); ownShot('planet', { r: 15, make: M.planetShot });
    const { body: group, turn, head, lids, shutter } = hall.prof, { group: bear, figure, rods } = M.bear(), hole = M.hole(), rays = new THREE.Group(); world.add(bear, hole.group, rays); bear.visible = hole.group.visible = rays.visible = false; hole.group.position.set(0, F + HOLE, 0);
    turn.remove(head); shapeOf(group); shapeOf(head); const beams = Array.from({ length: RAYS }, (_, i) => { const m = M.ray(i), e = [0.06, 0.32, 0.16, 0.45, 0.1, 0.26][i], g = new THREE.Group(); g.rotation.set(-e, i / RAYS * TAU, 0, 'YXZ'); m.scale.set(1, 1, 700); g.add(m); rays.add(g); return m; });
    let t = 0, rise = 0, a = 2.2, wait = 170, volley = 0, burn = 0, sore = 0, hop = -1, path = 0, loose = 0; const top = new THREE.Vector3(), jump = new THREE.Vector3(), out = new THREE.Vector3();
    const spark = at => { for (let i = 0; i < 3; i++) emit(SPARK, at.x + rnd(-40, 40), at.y + rnd(-30, 30), at.z + rnd(-40, 40), { vx: rnd(-70, 70), vy: rnd(0, 70), vz: rnd(-70, 70), life: 0.4, s0: 3, s1: 1, color: STAR, glow: 1 }); };
    const body = makeUnit({ group, name: 'Projector', hp: 5000, color: '#7fb4ff', boss: true, xp: 0, radius: 110, think() {}, resist: n => { if (fight.index === 2) hurt.add(n); else spark(top); return 0; } });
    const stars = M.BEAR.stars.map(([z, y], i) => Object.assign(mount({ parent: bear, mesh: M.star(), at: [0, y, z], name: 'Star', hp: STAR_HP, color: '#ffe89a', radius: 26, labelY: 26, scale: 1.2 }), { out: false })), left = () => stars.filter(o => o.alive).length;
    const switches = HALL.switches.map(([b, y], k) => trigger({ at: V([Math.sin(b) * 640, y, Math.cos(b) * 640]), r: 60, by: 'both', label: 'light switch', onSet() { hall.house(k); hole.group.scale.setScalar(1 - 0.24 * hall.lights); if (hall.hole) hall.hole.k = 0.8 - 0.25 * hall.lights; } }));
    const nextSwitch = () => switches.filter(o => o.armed).reduce((x, y) => (x && x.at.distanceToSquared(plane.position) <= y.at.distanceToSquared(plane.position) ? x : y), null);
    /** The front ball where the neck holds it, looking at the plane. */
    const seat = () => { group.updateMatrixWorld(true); if (fight.index < 3) { turn.getWorldPosition(top); head.position.set(0, 0, M.NOVA.reach).applyMatrix4(turn.matrixWorld); head.rotation.set(pitchTo(head.position, plane.position), headingToPlayer(head), 0, 'YXZ'); } bear.updateMatrixWorld(true); for (const o of stars) o.seat(); };
    const unit = makeUnit({ group: head, name: 'Professor Nova', hp: BODY, color: '#7fb4ff', xp: 400, boss: true, radius: 48, resist: n => { if (fight.index < 2) spark(head.position); return fight.take(n); },
        think(au, dt) {
            const s = dt / TARGET_FPS, i = fight.index; t += s; if (rise < 1) { rise = Math.min(1, rise + s / 2); turn.rotation.x = 0.5 * (1 - ease(rise)); if (rise >= 1) { playBossRoar(); shutter.visible = true; } }
            if (i < 3) { _v.copy(plane.position); turnTo(group, Math.atan2(_v.x, _v.z), (i === 2 ? 0.004 : 0.02) * dt); lids.rotation.x = Math.sin(t * 0.9) > 0.97 ? 0.8 : 0; }
            if (i === 0) stalk(s, dt); else if (i === 1) swallow(s, dt); else if (i === 2) glare(s, dt); else flee(s, dt);
            seat();
        } });
    /** The bear walks round him on nothing, turns on the plane now and then, and throws. */
    function stalk(s, dt) {
        if (rise < 1) return; bear.visible = true; loose = Math.min(1, loose + s * 0.6); a += s * 0.12; const r = 330 + 40 * Math.sin(t * 0.5); bear.position.set(Math.sin(a) * r, F + 262 + 14 * Math.abs(Math.sin(t * 2.4)), Math.cos(a) * r); bear.rotation.set(0.05 * Math.sin(t * 2.4), a + Math.PI / 2, 0.06 * Math.sin(t * 1.2), 'YXZ'); figure.material.opacity = loose * (0.35 + 0.65 * left() / 7) * (0.9 + 0.1 * Math.sin(t * 23)); figure.scale.set(1, 1 + 0.015 * Math.sin(t * 2.4), 1);
        for (const o of stars) if (!o.alive && !o.out) { o.out = true; for (const [p, q] of rods) { const n = stars[p] === o ? stars[q] : stars[q] === o ? stars[p] : null; if (n?.alive) { n.unit.hp = Math.min(n.unit.hp, STAR_HP / 2); sparkle(n.at, STAR, 10); } } } // (a star that goes out dims those it is joined to)
        for (const [p, q, m] of rods) m.visible = stars[p].alive && stars[q].alive; for (const o of stars) if (o.alive && Math.random() < s * 3) emit(GLOW, o.at.x, o.at.y, o.at.z, { life: 0.3, s0: 50, s1: 20, color: STAR, glow: 1, a: 0.35 });
        for (let k = 0; k < 2; k++) { const q = Math.random(); emit(GLOW, head.position.x + (bear.position.x - head.position.x) * q, head.position.y + (bear.position.y - head.position.y) * q, head.position.z + (bear.position.z - head.position.z) * q, { life: 0.4, s0: 6 + 40 * q, s1: 6 + 44 * q, color: [0.4, 0.6, 1], glow: 1, a: 0.12 }); } // the light he throws her with
        if ((wait -= dt) > 0 || state._playerDown) return; _from.set(...M.BEAR.mouth).applyMatrix4(bear.matrixWorld); const dead = hall.fallen()[0];
        if (dead && ++volley % 2) { dead.state = 'gone'; dead.mesh.visible = false; shoot(_from, aimPoint(_from, 0.75), { toy: 'planet', tint: dead.i, speed: 0.75, damage: 16, spread: 0.01 }); playBossRoar(); burst(dead.at, 10, { color: DUST, v: 60 }); wait = between(110); return; }
        const o = nearest(stars); if (!o) return; _from.copy(o.at); const at = aimPoint(_from, 0.85); for (const k of [-1, 0, 1]) shoot(_from, at, { toy: 'star', speed: 0.85, damage: 7, spread: 0.03, turn: k * 0.12 }); _playKeyClick(); wait = between(95);
    }
    /** What the hole takes does not come back: no shot reaches him. Light is all it cannot stand. */
    function swallow(s, dt) {
        hole.disc.rotation.z += s * 1.6; hole.halo.quaternion.copy(camera.quaternion); const k = hole.group.scale.x; for (let n = 0; n < 2; n++) { const b = rnd(0, TAU), r = rnd(160, 420); emit(GLOW, Math.sin(b) * r, F + HOLE + rnd(-60, 60), Math.cos(b) * r, { vx: -Math.sin(b) * r * 0.8 + Math.cos(b) * 90, vy: 0, vz: -Math.cos(b) * r * 0.8 - Math.sin(b) * 90, life: 1.1, s0: 9 * k, s1: 2, color: VIOLET, glow: 1, a: 0.7 }); }
        for (const o of switches) { o.step(dt); if (o.armed) emit(GLOW, o.at.x, o.at.y, o.at.z, { life: 0.08, s0: 60 + 16 * Math.sin(t * 6), s1: 60, color: [1, 0.35, 0.25], glow: 1, a: 0.5 }); }
        if ((wait -= dt) > 0 || state._playerDown) return; _from.copy(head.position); const at = aimPoint(_from, 0.8); for (const n of [-1, 1]) shoot(_from, at, { toy: 'star', speed: 0.8, damage: 7, spread: 0.04, turn: n * 0.08 }); wait = between(120);
    }
    /** All his holes ajar: spokes of light turn through the hall. They glow faintly before they burn. */
    function glare(s, dt) {
        rays.visible = true; group.position.y = near(group.position.y, F + 60, 0.6 * dt); burn = Math.min(1, burn + s / 2.4); rays.position.copy(top); rays.rotation.y += s * 0.42 * burn; sore = Math.max(0, sore - s); turn.rotation.z = Math.sin(t * 19) * 0.03; for (const m of beams) { m.material.opacity = burn < 1 ? 0.1 + 0.08 * Math.sin(t * 20) : 0.55 + 0.1 * Math.sin(t * 31); }
        if (Math.random() < s * 16) emit(PUFF, top.x + rnd(-30, 30), top.y + 30, top.z + rnd(-30, 30), { vy: 40, life: 1.6, s0: 8, s1: 26, color: [0.4, 0.4, 0.45], a: 0.5 });
        if (burn >= 1 && sore <= 0 && !state._playerDown && state._graceTimer <= 0) for (const m of beams) { m.parent.getWorldDirection(_v); _w.subVectors(plane.position, top); const d = _w.dot(_v); if (d > 40 && _w.addScaledVector(_v, -d).length() < 13) { damagePlayer(12, top); sparkle(plane.position, HOT, 12); sore = 0.8; break; } }
        if ((wait -= dt) > 0 || state._playerDown) return; _from.copy(head.position); shoot(_from, aimPoint(_from, 0.8), { toy: 'star', speed: 0.8, damage: 7, spread: 0.05 }); wait = between(80);
    }
    /** His head, off its neck, in hops round the hall. */
    function flee(s, dt) {
        if (hop < 0) hop = 0; const was = Math.floor(hop); hop += s * 0.72; path += s * 0.34; const b = path, r = 262 + 34 * Math.sin(path * 2.3); _v.set(Math.sin(b) * r, F + 60 + 205 * Math.sin((hop % 1) * Math.PI), Math.cos(b) * r); jump.lerpVectors(out, _v, clamp01(hop / 0.6)); head.position.copy(jump); head.rotation.set(Math.sin(hop * Math.PI * 2) * 0.35, headingToPlayer(head), Math.sin(t * 7) * 0.15, 'YXZ'); const land = 1 - 0.25 * Math.max(0, 1 - Math.abs((hop % 1) - 0.02) * 14); head.scale.set(2 - land, land, 2 - land);
        if (Math.floor(hop) > was) { burst(head.position, 12, { color: DUST, v: 90 }); emit(RING, head.position.x, F + 6, head.position.z, { life: 0.6, s0: 20, s1: 170, color: STAR, glow: 1 }); if (!state._playerDown && ++volley % 2) { _from.copy(head.position); for (let k = 0; k < 9; k++) shoot(_from, _w.set(Math.sin(k / 9 * TAU) * 300, 120, Math.cos(k / 9 * TAU) * 300).add(_from), { toy: 'star', speed: 0.8, damage: 7 }); playGlass(0.4); } }
        if ((wait -= dt) > 0 || state._playerDown) return; _from.copy(head.position); shoot(_from, aimPoint(_from, 0.85), { toy: 'star', speed: 0.85, damage: 7, spread: 0.04 }); wait = between(75);
    }
    const share = shaken(stars, 0.25), hurt = shaken([{ at: head.position, get alive() { return unit.hp > 0 && fight.index === 2; }, get unit() { return unit; } }], 1);
    const fight = phases(() => unit.hp, [
        { note: () => tr`The Great Bear is only a picture made of light. Shoot out her seven stars. Stars left: ${left()}.`, done: () => rise >= 1 && !left(), aim: () => (nearest(stars)?.at ?? top) },
        { title: 'A black hole', sub: 'The black hole swallows every shot meant for him, and it pulls at you, too. No picture stands the light: shoot the three switches by the wall.', enter() { bear.visible = false; for (const [, , m] of rods) m.visible = false; hole.group.visible = true; hall.hole = { k: 0.8 }; for (const o of switches) o.arm(); playBeamHum(1.8, 1.2); wait = 130; }, trigger: () => { const o = nextSwitch(); return o && { at: o.at, by: 'shot' }; }, done: () => hall.lights >= 3, note: () => tr`Switch on the HOUSE LIGHTS: shoot the three switches by the wall (${hall.lights} of 3). Fly wide round the hole.`, aim: () => nextSwitch()?.at ?? top, step: () => {} },
        { title: 'His lamp runs hot', sub: 'The Professor\'s shutter is open: shoot at him. Keep out of the beams, they burn.', floor: HEAD, enter() { hall.hole = null; hole.group.visible = shutter.visible = false; wait = 110; createExplosion(hole.group.position, 1.2); playBossRoar(); }, note: () => (burn < 1 ? 'The beams are warming up. Look for a gap between them and fly into it.' : 'FIRE at the Professor! Stay between the beams and turn along with them.'), aim: () => top },
        { title: 'He has lost his head', sub: 'Only his head is left, and it hops round the hall by itself. Fly after it and shoot it.', floor: 0, open: () => hop > 0.9, enter() { rays.visible = false; out.copy(head.position); path = Math.atan2(out.x, out.z); body.hp = 0; const i = airUnits.indexOf(body); if (i >= 0) airUnits.splice(i, 1); world.add(group); createExplosion(out, 1.2); playGlass(0.8); turn.rotation.x = 0.7; wait = 90; }, note: () => 'Fly after the hopping head and shoot it!', aim: () => head.position },
    ]);
    seat(); hall.wake(); playBeamHum(1, 0.6);
    return { unit, fight, body, stars, switches, left, tick(dt) { if (unit.hp > 0) { share.step(); if (fight.index === 2) hurt.step(); fight.step(dt); } },
        end() { hall.hole = null; for (const m of [bear, hole.group, rays]) world.remove(m); for (const o of switches) o.dispose(); hall.fast = 2.4; burst(head.position, 50, { kind: SPARK, color: STAR, v: 200, glow: 1, s0: 7, s1: 2 }); emit(RING, head.position.x, head.position.y, head.position.z, { life: 0.8, s0: 20, s1: 200, color: STAR, glow: 1 }); },
        maxHp: BODY + 7 * STAR_HP, hp: () => Math.max(0, unit.hp) + stars.reduce((n, o) => n + Math.max(0, o.unit.hp), 0), angry: () => fight.index > 0 };
}
