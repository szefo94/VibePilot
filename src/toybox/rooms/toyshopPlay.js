/**
 * What happens in the toy shop, apart from the order it happens in (toyshop.js): neon signs, the night express, three robots, the price
 * guns, and Mister Grabski, the claw machine.
 *
 *   createShop(scene)      → shop
 *     shop.step(s, dt)     `s` seconds of the mission
 *     shop.signs           { def, group, path, lit, light(on), flash(k) }; shop.wake(k): the k-th part of the shop comes to life
 *     shop.train           { s, go(to, speed), moving, whistle() }: along toyshopMap.js trackAt; `shop.onRattle` is called when it thunders over the machine
 *     shop.signals         the arches it stops at: { group, set(green), at }
 *     shop.robots          { state: 'boxed' | 'walk' | 'post' | 'sold', group, open(), run(points, speed), stick(): one label more }; free(): how many can lend a hand
 *     shop.posts(spot)     where the robots stand to hold the machine on `spot`
 *     shop.machine()       his model: the same one before his stage and in it
 *     shop.hazards(), shop.hits(p, r)   the train, for the scripted pilot and for the plane
 *   spawnGun(shop, i)      a price gun out of the till: she goes for a robot on the walk, else for the plane
 *   spawnGrabski(shop)     the boss: { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js)
 *        claw     his arm reaches through the whole shop; it stops, glows, darts at the plane, and hangs limp when it has missed
 *        tokens   no shot gets through his glass: he plays as long as he has tokens, and spills them when the train passes over him
 *        tilt     he hops through the shop behind his blind; where the robots get hold of him it goes up
 *        out      the glass is gone, and everybody who sat behind it leaves
 * Every height is measured from the floor.
 */
import { _playCollectYellow, _playKeyClick, playBeamHum, playBossRoar, playGlass, playNote, playRebirth, playWaterJet } from '../../audio.js';
import { damagePlayer } from '../../combat/collision.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene as world } from '../../core/scene.js';
import { FIRE, GLOW, PUFF, RING, SPARK, emit, sparkle } from '../../effects/particles.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { banner } from '../hud.js';
import { alive, mount, nearest, phases, shaken, sumHp } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, ownShot, sees, shoot, turnTo } from '../toys.js';
import { trigger } from '../triggers.js';
import { chute } from '../wares.js';
import { TAU, V, burst, ease, near, rnd } from './spaceKit.js';
import { BOXES, MACHINE, SHOP, SIGNS, TRAIN, trackAt } from './toyshopMap.js';
import * as M from './toyshopModels.js';

const F = groundLevel, GOLD = [1, 0.82, 0.35], STEEL = [0.75, 0.85, 1], WHITE = [1, 1, 1], GLASS = [0.8, 0.93, 1];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _m = new THREE.Matrix4();
export const rgb = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

export function createShop(scene) {
    const look = () => scene.getObjectByName('toybox:toyshop')?.userData; let t = 0, grabski = null, awake = 0, jolt = 0;
    const signs = SIGNS.map(def => { const n = M.neon(def); n.group.position.copy(V(def.at)); n.group.rotation.y = def.ry; scene.add(n.group); return { def, ...n, lit: false, k: 0 }; });
    for (const o of signs) o.at = (k, out) => { o.path(k, out); return out.applyQuaternion(o.group.quaternion).add(o.group.position); };
    const cars = [M.engine(), M.wagon(0), M.wagon(1), M.wagon(2)]; for (const m of cars) { m.userData.noHit = true; scene.add(m); }
    const signals = TRAIN.signals.map(s => { const m = M.signal(); m.group.rotation.y = trackAt(s, m.group.position); scene.add(m.group); return { ...m, s, at: m.group.position.clone().setY(F + 462) }; });
    const train = { s: TRAIN.tunnel, v: 0, to: TRAIN.tunnel, top: 0, get moving() { return Math.abs(train.to - train.s) > 1; }, go(to, top = 2.6) { train.to = to; train.top = top; }, whistle() { for (const n of [76, 79, 84]) playNote(n, 0.7); playWaterJet(0.5, 0.25); } };
    const shop = {
        signs, train, signals, onRattle: null, get awake() { return awake > 0; },
        wake(k) { look()?.wake(k); if (k === 1) for (const o of robots) o.glow = true; if (k === 2) { awake = 0.001; playBossRoar(); } },
        machine: () => (grabski ??= M.machine()), jolt() { jolt = 1; },
        free: () => robots.filter(o => o.state === 'post').length,
        posts: ([x, , z], ry) => [-0.95, 0, 0.95].map(a => [x + Math.sin(ry + a) * 128, 0, z + Math.cos(ry + a) * 128]),
        hazards: () => cars.map(({ position: q }) => ({ x: q.x, z: q.z, r: 30, top: 462, foot: 396 })),
        hits: (p, r) => p.y > F + 398 - r && p.y < F + 456 + r && cars.some(({ position: q }) => Math.hypot(p.x - q.x, p.z - q.z) < 21 + r),
        step(s, dt) {
            t += s;
            for (const o of signs) { o.k = near(o.k, o.lit ? 1 : 0, s * 1.6); if (o !== shop.racing) o.light(o.lit ? o.k * (o.k < 1 ? (Math.sin(t * 47) > -0.2 ? 1 : 0.25) : 0.94 + 0.06 * Math.sin(t * 9 + o.def.at[0])) : 0); }
            moveTrain(s, dt); for (const o of robots) o.step(s, dt);
            if (!shop.fighting && grabski) { awake = awake > 0 ? Math.min(1, awake + s * 0.7) : 0; jolt = Math.max(0, jolt - s * 1.6); grabski.blink(1 - ease(awake) * (Math.sin(t * 0.8) > 0.97 ? 0.3 : 0.85)); if (Math.floor(t * 6) !== Math.floor((t - s) * 6)) grabski.bulbs(t, awake > 0.4); grabski.group.position.y = F + 26 * Math.sin(jolt * Math.PI); }
        },
    };
    function moveTrain(s, dt) {
        const was = train.s, left = train.to - train.s, dir = Math.sign(left), want = Math.min(train.top, 0.35 + Math.abs(left) * 0.02);
        train.v = train.moving ? near(train.v, want, 0.045 * dt) : 0; train.s += dir * Math.min(Math.abs(left), train.v * dt);
        cars.forEach((m, i) => { m.rotation.y = trackAt(train.s - i * M.WAGON, m.position); m.rotation.z = train.v > 0.4 ? Math.sin(t * 13 + i) * 0.012 * train.v : 0; m.visible = m.position.z > -470 || m.position.x < 600; });
        if (train.moving && Math.random() < s * 14) { _v.set(...M.SMOKE).applyQuaternion(cars[0].quaternion).add(cars[0].position); emit(PUFF, _v.x, _v.y, _v.z, { vx: rnd(-8, 8), vy: 34, vz: rnd(-8, 8), life: 1.5, s0: 5, s1: 24, color: [0.85, 0.86, 0.9], a: 0.45 }); }
        if (train.moving && Math.floor(train.s / 90) !== Math.floor(was / 90)) _playKeyClick();
        if ((was - TRAIN.over) * (train.s - TRAIN.over) < 0) { shop.jolt(); shop.onRattle?.(); }
    }
    const robots = BOXES.map((def, i) => {
        const r = M.robot(i), box = M.carton(i), at = V(def.at); box.group.position.copy(at); box.group.rotation.y = def.ry; r.group.position.copy(at).y += 5; r.group.rotation.y = def.ry; r.group.scale.setScalar(0.92); scene.add(r.group, box.group);
        let way = [], speed = 1.4, gait = 0, up = 0;
        const me = { i, def, group: r.group, box, state: 'boxed', labels: 0, glow: false, hold: false, get at() { return r.group.position; }, get arrived() { return !way.length; },
            /** Out of the box and over the edge of what it stands on. */
            open() { me.state = 'walk'; box.film.visible = false; r.head.rotation.x = -0.3; me.run([...def.walk, shop.posts(MACHINE.home, MACHINE.ry)[i]], 1.4); playNote(72 + i * 4); },
            run(points, pace) { way = points.map(V); speed = pace; },
            stick() { if (me.state !== 'walk') return; me.labels++; sparkle(_v.copy(me.at).setY(me.at.y + 60), [1, 0.5, 0.15], 8); _playKeyClick(); if (me.labels >= LABELS) { me.state = 'sold'; way = []; r.tag.visible = true; banner('SOLD!', 'That robot will not help you against the machine'); playNote(48); } },
            step(s, dt) {
                const g = r.group, moving = way.length > 0 && me.state !== 'boxed';
                if (moving) { const to = way[0]; _v.subVectors(to, g.position); const drop = g.position.y > to.y + 1, flat = Math.hypot(_v.x, _v.z), step = speed * dt; turnTo(g, Math.atan2(_v.x, _v.z), 0.16 * dt); if (flat <= step) { g.position.x = to.x; g.position.z = to.z; if (!drop) way.shift(); } else { g.position.x += _v.x / flat * step; g.position.z += _v.z / flat * step; } if (drop && (flat < 55 || me.fell)) { me.fell = (me.fell ?? 0) + 0.12 * dt; g.position.y = Math.max(to.y, g.position.y - me.fell * dt); if (g.position.y === to.y) burst(g.position, 8, { color: [0.7, 0.65, 0.6], v: 50 }); } if (!way.length && me.state === 'walk') { me.state = 'post'; playRebirth(); } }
                else if (me.state === 'post') turnTo(g, Math.atan2(shop.spot.x - g.position.x, shop.spot.z - g.position.z), 0.15 * dt);
                gait += moving ? s * (6 + speed * 3) : 0; const k = moving ? 0.55 : 0; r.legs.forEach((m, n) => { m.rotation.x = Math.sin(gait + n * Math.PI) * k; }); up = near(up, me.hold ? 1 : 0, s * 5); r.arms.forEach((m, n) => { m.rotation.x = Math.sin(gait + (1 - n) * Math.PI) * k * (1 - up) - 1.75 * up; }); r.key.rotation.z = me.state === 'sold' ? 0 : t * (moving ? 4 : me.state === 'boxed' ? 0 : 1); r.head.rotation.set(me.state === 'sold' ? 0.45 : 0, me.state === 'boxed' ? me.glow ? Math.sin(t * 1.4 + i) * 0.5 : 0 : 0, moving ? Math.sin(gait) * 0.08 : 0); g.rotation.z = moving ? Math.sin(gait) * 0.05 : 0;
            } };
        return me;
    });
    shop.robots = robots; shop.spot = V(MACHINE.home); return shop;
}

// --- The price guns -------------------------------------------------------------------------------------------------------------
const LABELS = 4, GUN_HP = 30;
export function spawnGun(shop, i) {
    ownShot('label', { r: 7, make: M.label });
    const { group, roll, fans } = M.priceGun(), out = V([-168, 200, 436]); group.position.copy(out); shapeOf(group); let t = i * 1.7, wait = 110 + i * 20, stuck = 100, kick = 0;
    return makeUnit({ group, name: 'Price gun', hp: GUN_HP, color: '#ffb02e', labelY: 40, radius: 26, think(au, dt) {
        const s = dt / TARGET_FPS; t += s; kick = Math.max(0, kick - s * 4); for (const f of fans) f.rotation.y += 0.9 * dt;
        const prey = shop.robots.filter(o => o.state === 'walk').reduce((a, b) => (a && a.at.distanceToSquared(group.position) <= b.at.distanceToSquared(group.position) ? a : b), null), a = t * 0.7 + i * 2.1;
        if (prey) _v.set(Math.sin(a) * 62, 104, Math.cos(a) * 62).add(prey.at); else _v.set(Math.sin(a) * 210, 40, Math.cos(a) * 210).add(plane.position);
        _v.x = Math.max(-600, Math.min(620, _v.x)); _v.z = Math.max(-470, Math.min(500, _v.z)); _v.y = Math.max(F + 95, Math.min(F + 370, _v.y)); if (!prey) _v.y = Math.max(F + 250, _v.y);
        _w.subVectors(_v, group.position); _w.multiplyScalar(Math.min(1, (prey ? 1.7 : 1.1) * dt / Math.max(1, _w.length()))); if (!solidWorld()?.solids.hit(group.position.x + _w.x, group.position.y + _w.y, group.position.z + _w.z, 14, 0)) group.position.add(_w); else group.position.y += 0.9 * dt;
        const at = prey ? _w.copy(prey.at).setY(prey.at.y + 48) : _w.copy(plane.position); turnTo(group, Math.atan2(at.x - group.position.x, at.z - group.position.z), 0.12 * dt); group.rotation.x = near(group.rotation.x, Math.atan2(group.position.y - at.y, Math.hypot(at.x - group.position.x, at.z - group.position.z)) - kick * 0.3, 0.05 * dt); roll.rotation.x += kick * 0.4;
        group.updateMatrixWorld(true); _from.set(...M.MUZZLE).applyMatrix4(group.matrixWorld);
        if (prey) { if (group.position.distanceTo(prey.at) < 150 && (stuck -= dt) <= 0) { stuck = 130; kick = 1; for (let n = 0; n < 5; n++) emit(PUFF, _from.x + (at.x - _from.x) * n / 5, _from.y + (at.y - _from.y) * n / 5, _from.z + (at.z - _from.z) * n / 5, { life: 0.25, s0: 5, s1: 3, color: [1, 0.5, 0.15], a: 0.9 }); prey.stick(); } return; }
        if ((wait -= dt) > 0 || state._playerDown) return; if (!sees(_from, 380)) { wait = 20; return; }
        shoot(_from, aimPoint(_from, 0.85), { toy: 'label', speed: 0.85, damage: 6, spread: 0.05 }); _playKeyClick(); kick = 1; wait = 150 + rnd(0, 60);
    } });
}

// --- Mister Grabski -------------------------------------------------------------------------------------------------------------
const TALON = 60, BODY = 340, NEED = 6, REACH = 640, HOP_S = 1.25;
export function spawnGrabski(shop) {
    ownShot('capsule', { r: 8, make: M.capsule });
    const me = shop.machine(), { group } = me, hand = M.claw(), rope = M.rope(), home = V(MACHINE.home), top = new THREE.Vector3(); group.position.copy(home); group.rotation.set(0, MACHINE.ry, 0); shapeOf(group); world.add(hand.group, rope); hand.group.position.copy(home).add(_v.set(-60, 380, -60)); shop.fighting = true; shop.spot.copy(home);
    let t = 0, wait = 150, spread = 0, mode = 'hover', clock = 1.6, going = 0, got = 0, spot = 0, act = 'held', left = 0, blind = 0, cracks = 0, lean = 0, freed = 0, over = 0, tint = 0; const dive = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3(), tokens = [], loose = [];
    const fingers = M.TALONS.map((at, i) => { const mesh = M.talon(), hinge = new THREE.Group(); hinge.add(mesh); return Object.assign(mount({ parent: hand.group, mesh: hinge, at, ry: i * TAU / 3, name: 'Talon', hp: TALON, color: '#ff8a7a', labelY: 18, radius: 34 }), { mesh, gone: false }); });
    const signal = trigger({ at: V([215, 520, 545]), r: 46, by: 'both', label: 'signal', onSet() { shop.train.whistle(); shop.train.go(shop.train.s > TRAIN.over ? TRAIN.tunnel : TRAIN.station, 5); for (const o of shop.signals) o.set(true); banner('Green light', 'Here comes the express. Watch his pockets'); } });
    const unit = makeUnit({ group, name: 'Mister Grabski', hp: BODY, color: '#ff5a8a', xp: 400, boss: true, radius: 100, resist: n => { const k = fight.take(n); if (!(k > 0) && Math.random() < 0.5) sparkle(_w.copy(group.position).setY(group.position.y + 200), STEEL, 4); if (!(k > 0) && fight.index === 0) share.add(n); return k; },
        think(au, dt) {
            const s = dt / TARGET_FPS, i = fight.index; t += s; if (Math.floor(t * 9) !== Math.floor((t - s) * 9)) me.bulbs(t, i < 3, i > 0); me.blink(i === 3 ? 1 : Math.sin(t * 0.9) > 0.98 ? 1 : i === 2 ? 0.45 : 0.12);
            _v.subVectors(plane.position, group.position); const side = Math.max(-1, Math.min(1, Math.sin(Math.atan2(_v.x, _v.z) - group.rotation.y))); for (const e of me.eyes) e.pupil.position.set(side * 7, Math.max(-5, Math.min(5, _v.y * 0.02 - 4)), 11);
            me.stick.rotation.set(Math.sin(t * 5) * 0.4 * (i < 2 ? 1 : 0.2), 0, Math.cos(t * 3.7) * 0.4);
            if (i === 0) reach(s, dt); else if (i === 1) spill(s, dt); else if (i === 2) tilt(s, dt); else leave(s, dt);
            group.updateMatrixWorld(true); hand.group.updateMatrixWorld(true); for (const o of fingers) o.seat();
        } });
    /** His arm: from the hole in his roof in a bow to the claw. */
    function draw() {
        top.set(0, M.GRAB.top + 6, 0).applyQuaternion(group.quaternion).add(group.position); const q = hand.group.position, mid = _w.addVectors(top, q).multiplyScalar(0.5); mid.y = Math.min(F + SHOP.h - 30, Math.max(top.y, q.y) + 110);
        for (let n = 0; n < M.LINKS; n++) { const k = n / (M.LINKS - 1), a = (1 - k) ** 2, b = 2 * k * (1 - k), c = k * k; _m.makeTranslation(top.x * a + mid.x * b + q.x * c, top.y * a + mid.y * b + (q.y + 14) * c, top.z * a + mid.z * b + q.z * c); rope.setMatrixAt(n, _m); } rope.instanceMatrix.needsUpdate = true;
    }
    const inside = q => { q.x = Math.max(-600, Math.min(620, q.x)); q.y = Math.max(F + 110, Math.min(F + 560, q.y)); q.z = Math.max(-470, Math.min(470, q.z)); _w.subVectors(q, home).setY(0); if (_w.length() > REACH) { _w.setLength(REACH); q.x = home.x + _w.x; q.z = home.z + _w.z; } return q; };
    function reach(s, dt) {
        const q = hand.group.position, lamp = hand.lamp.material.color; clock -= s; spread = near(spread, mode === 'aim' || mode === 'dive' ? 1 : mode === 'hang' ? 0.15 : 0.45, s * 4);
        if (mode === 'hover') { // it hangs about between the plane and its master, a little above
            _v.subVectors(home, plane.position).setY(0).setLength(200).add(plane.position); _v.y = plane.position.y + 95; inside(_v); _v.sub(q); const d = _v.length(); q.addScaledVector(_v, Math.min(1, 1.25 * dt / Math.max(1, d))); lamp.setHex(0x8a2a20); hand.group.rotation.y += 0.01 * dt;
            if (clock <= 0 && !state._playerDown && q.distanceTo(plane.position) < 340 && sees(q, 360)) { mode = 'aim'; clock = 0.8; playBeamHum(0.7, 0.7); }
        } else if (mode === 'aim') { lamp.setHex(Math.sin(t * 40) > 0 ? 0xff3020 : 0xffd0a0); emit(GLOW, q.x, q.y - 40, q.z, { life: 0.07, s0: 90, s1: 90, color: [1, 0.25, 0.15], glow: 1, a: 0.5 }); if (clock <= 0) { mode = 'dive'; dive.subVectors(aimPoint(q, 2.3, 0.8), q).normalize(); going = 360; _playKeyClick(); } }
        else if (mode === 'dive') {
            const step = 2.5 * dt; _v.copy(q).addScaledVector(dive, step); going -= step;
            if (!state._playerDown && state._graceTimer <= 0 && _w.copy(q).setY(q.y - 34).distanceTo(plane.position) < 36) { damagePlayer(14, q); sparkle(plane.position, GOLD, 14); going = 0; playGlass(0.3); }
            const hit = solidWorld()?.solids.hit(_v.x, _v.y - 40, _v.z, 16, 0) || _v.y < F + 92; if (!hit) q.copy(_v); if (hit || going <= 0) { mode = 'hang'; clock = 2.1; if (hit) burst(q, 10, { color: STEEL, v: 80 }); }
        } else { lamp.setHex(0x203040); hand.group.rotation.z = Math.sin(t * 6) * 0.2; if (clock <= 0) { mode = 'hover'; clock = 1.5; hand.group.rotation.z = 0; } }
        fingers.forEach(o => { o.mesh.rotation.x = -0.75 * spread; if (!o.alive && !o.gone) { o.gone = true; burst(o.at, 12, { kind: SPARK, color: GOLD, v: 120, glow: 1, s0: 5, s1: 1 }); } }); draw(); throwing(dt, 170, 1);
    }
    /** What comes out of his mouth: capsules, `n` abreast. */
    function throwing(dt, pause, n) {
        if ((wait -= dt) > 0 || state._playerDown) return; _from.set(...M.GRAB.chute).applyQuaternion(group.quaternion).add(group.position); if (!sees(_from, 620)) { wait = 20; return; }
        const at = aimPoint(_from, 0.9); for (let k = 0; k < n; k++) shoot(_from, at, { toy: 'capsule', tint: tint++ % 4, speed: 0.9, damage: 7, spread: 0.03, turn: (k - (n - 1) / 2) * 0.13 }); emit(PUFF, _from.x, _from.y, _from.z, { life: 0.5, s0: 10, s1: 26, a: 0.5 }); _playKeyClick(); wait = pause;
    }
    function spill(s, dt) {
        turnTo(group, headingToPlayer(group), 0.008 * dt); signal.step(dt); if (!signal.armed && !shop.train.moving && !tokens.length && got < NEED) { signal.arm(); for (const o of shop.signals) o.set(false); }
        lean = Math.max(0, lean - s * 1.3); group.position.y = home.y + 34 * Math.sin(lean * Math.PI); group.rotation.z = Math.sin(lean * 14) * 0.07 * lean;
        for (const o of [...tokens]) {
            o.t += s; const k = Math.min(1, o.t / 0.9); o.mesh.position.lerpVectors(o.from, o.to, k).y += 150 * 4 * k * (1 - k) * 0.5; if (k === 1) o.mesh.position.y = o.to.y + 34 * Math.abs(Math.sin((o.t - 0.9) * 2.6)); o.mesh.rotation.y += 0.07 * dt; if (Math.random() < s * 3) emit(GLOW, o.mesh.position.x, o.mesh.position.y, o.mesh.position.z, { life: 0.4, s0: 40, s1: 20, color: GOLD, glow: 1, a: 0.35 });
            if (k < 1 || state._playerDown || o.mesh.position.distanceTo(plane.position) > 38) continue;
            got++; sparkle(o.mesh.position, GOLD, 18); _playCollectYellow(); world.remove(o.mesh); tokens.splice(tokens.indexOf(o), 1);
        }
        throwing(dt, between(115), 3);
    }
    /** The express thunders over him: he jumps, and out come four of his tokens. */
    shop.onRattle = () => {
        if (fight.index !== 1) return; lean = 1; playGlass(0.4); emit(RING, group.position.x, F + 6, group.position.z, { life: 0.6, s0: 30, s1: 220, color: GOLD, glow: 1 }); _from.set(44, 106, 80).applyQuaternion(group.quaternion).add(group.position);
        for (let k = 0; k < 4; k++) { const a = MACHINE.ry + (k - 1.5) * 0.5, r = 200 + (k % 2) * 60, mesh = M.token(); world.add(mesh); tokens.push({ mesh, t: -0.1 * k, from: _from.clone(), to: V([home.x + Math.sin(a) * r, 78, home.z + Math.cos(a) * r]) }); }
    };
    function gather() { const posts = shop.posts(MACHINE.spots[spot], group.rotation.y); shop.robots.forEach((o, i) => { if (o.state === 'post') { o.hold = false; o.run([posts[i]], 3.4); } }); }
    function tilt(s, dt) {
        const crew = shop.robots.filter(o => o.state === 'post'); left -= s; const n = Math.min(3, Math.floor((1 - unit.hp / BODY) * 4)); if (n > cracks) { cracks = n; me.cracks(n); playGlass(0.8); burst(_w.copy(group.position).setY(group.position.y + 200), 16, { kind: SPARK, color: GLASS, v: 140, s0: 5, s1: 2, glow: 1 }); }
        if (act === 'held') { // the blind is up
            blind = near(blind, 0, s * 4); for (const o of crew) o.hold = true; group.rotation.z = Math.sin(t * 11) * 0.05; group.rotation.x = Math.sin(t * 8.3) * 0.03; throwing(dt, between(95), 3); if (left <= 0) { act = 'crouch'; left = 0.45; for (const o of crew) o.hold = false; }
        } else if (act === 'crouch') { blind = near(blind, 1, s * 5); group.scale.y = near(group.scale.y, 0.86, s * 0.6); if (left <= 0) { act = 'hop'; left = HOP_S; from.copy(group.position); to.copy(V(MACHINE.spots[spot])); shop.spot.copy(to); gather(); playBeamHum(0.5, 0.6); burst(group.position, 10, { v: 80 }); } }
        else if (act === 'hop') {
            group.scale.y = near(group.scale.y, 1.04, s * 2); const k = 1 - Math.max(0, left) / HOP_S; group.position.lerpVectors(from, to, k).y += 4 * 95 * k * (1 - k); turnTo(group, headingToPlayer(group), 0.03 * dt); group.rotation.z = 0.12 * Math.sin(k * Math.PI);
            if (left <= 0) { group.position.copy(to); group.scale.y = 1; act = 'free'; left = 2.4; spot = (spot + 1) % MACHINE.spots.length; emit(RING, to.x, F + 6, to.z, { life: 0.6, s0: 30, s1: 260, color: GOLD, glow: 1 }); burst(to, 16, { color: [0.7, 0.62, 0.52], v: 110 }); playGlass(0.3); if (!state._playerDown) { _from.copy(to).setY(F + 70); for (let k = 0; k < 9; k++) shoot(_from, _w.set(Math.sin(k / 9 * TAU) * 300, 90, Math.cos(k / 9 * TAU) * 300).add(_from), { toy: 'capsule', tint: k % 4, speed: 0.75, damage: 7 }); } }
        } else if (left <= 0 || (crew.length && crew.every(o => o.arrived))) { act = 'held'; left = 2.6 + 1.3 * crew.length; } // (alone, out of breath, he lifts it for a moment, too)
        me.blind(blind);
    }
    /** Everybody who sat behind the glass leaves by parachute. */
    function leave(s, dt) {
        over += s; blind = near(blind, 0, s * 4); me.blind(blind); group.rotation.z = near(group.rotation.z, 0.09, s * 0.2); if (Math.random() < s * 8) emit(PUFF, group.position.x + rnd(-50, 50), group.position.y + 340, group.position.z + rnd(-50, 50), { vy: 40, life: 1.6, s0: 8, s1: 30, color: [0.45, 0.45, 0.5], a: 0.5 });
        while (freed < 10 && over > 0.1 + freed * 0.13) { const mesh = M.plushie(freed), a = freed * 2.4; mesh.position.copy(group.position).y += 190; mesh.userData.noHit = true; world.add(mesh); loose.push({ mesh, v: new THREE.Vector3(Math.sin(a) * 1.9, 3.4 + (freed % 3) * 0.5, Math.cos(a) * 1.9), top: null }); me.plush.children[freed].visible = false; freed++; playNote(60 + [0, 4, 7, 9, 12, 16, 19, 21, 24, 28][freed - 1], 0.6); }
        for (const o of loose) { o.v.y -= 0.07 * dt; if (o.v.y < -0.5) { o.v.y = -0.5; o.v.x *= 0.97; o.v.z *= 0.97; if (!o.top) { o.top = chute(loose.indexOf(o)); o.top.position.y = 62; o.mesh.add(o.top); } } o.mesh.position.addScaledVector(o.v, dt); o.mesh.position.y = Math.max(F + 2, o.mesh.position.y); o.mesh.rotation.y += 0.02 * dt; }
        if (over > 3 && unit.hp > 0) { unit.hp = 0; destroyAirUnit(unit, { reward: true }); }
    }
    const share = shaken(fingers, 0.2), next = () => tokens.filter(o => o.t > 0.9).reduce((a, b) => (a && a.mesh.position.distanceToSquared(plane.position) <= b.mesh.position.distanceToSquared(plane.position) ? a : b), null), glassAt = () => _v.copy(group.position).setY(group.position.y + 190).clone();
    const fight = phases(() => unit.hp, [
        { note: () => (mode === 'aim' ? 'The place under the claw glows: it strikes there. OUT OF THE WAY!' : mode === 'hang' ? tr`The claw has missed and hangs limp. Shoot its talons now! Left: ${alive(fingers)}.` : tr`Shoot the talons off the claw that hangs over you. Left: ${alive(fingers)}.`), done: () => !alive(fingers), aim: () => (nearest(fingers)?.at ?? hand.group.position) },
        { title: 'Nobody touches the glass', sub: 'His blind stops every shot, but he only plays while he has tokens. Send the express over his head: he jumps and loses some.', enter() { signal.arm(); wait = 120; for (const o of shop.signals) o.set(false); world.remove(rope); burst(hand.group.position, 30, { kind: FIRE, v: 120 }); hand.group.visible = false; playBossRoar(); },
            done: () => got >= NEED, trigger: () => { const o = signal.armed ? null : next(); return signal.armed ? { at: signal.at, by: 'fly' } : { at: o ? o.mesh.position : _w.copy(home).add(_v.set(-190, 230, -150)).clone(), by: 'fly' }; }, aim: () => (signal.armed ? signal.at : next()?.mesh.position ?? _w.copy(home).add(_v.set(-190, 230, -150)).clone()),
            note: () => (signal.armed ? 'Set the SIGNAL by the station to green, to send the express off: fly through it or shoot it.' : tokens.length ? tr`He has dropped TOKENS. Fly into them before he takes them back. You have ${got} of ${NEED}.` : 'The express is coming. Stay close: he will jump and drop his tokens.') },
        { title: 'TILT!', sub: 'He has no tokens left and comes for you himself. Fire while his blind is up. The more robots hold him, the longer that is.', floor: 1, open: () => act === 'held' && blind < 0.35, enter() { for (const o of tokens.splice(0)) world.remove(o.mesh); signal.rest(); left = 2.6 + 1.3 * shop.free(); act = 'held'; group.position.y = home.y; playBossRoar(); wait = 80; },
            note: () => (act === 'held' ? shop.free() ? tr`The robots have him: FIRE! (${shop.free()} of 3 holding on)` : 'He is out of breath and his blind is up: FIRE!' : 'His blind is down and stops your shots. Wait until he has jumped and landed.'), aim: glassAt },
        { title: 'Out of order', sub: 'Every prize wins today', enter() { me.cracks(0); me.glass.visible = false; for (let k = 0; k < 3; k++) playGlass(1); burst(glassAt(), 70, { kind: SPARK, color: GLASS, v: 230, s0: 7, s1: 2, glow: 1 }); burst(glassAt(), 30, { color: WHITE, v: 120 }); for (const o of shop.robots) if (o.state === 'post') o.hold = true; group.scale.y = 1; }, note: 'The glass is gone: everybody out!', aim: glassAt },
    ]);
    hand.group.updateMatrixWorld(true); draw(); playBeamHum(1, 0.6);
    return { unit, fight, fingers, tokens, signal, gentle: true, hand: hand.group, act: () => act, mode: () => mode, got: () => got, tick(dt) { if (unit.hp > 0) { share.step(); fight.step(dt); } },
        end() { world.add(group); group.position.y = F; signal.dispose(); world.remove(hand.group, rope); for (const o of tokens) world.remove(o.mesh); shop.onRattle = null; for (const o of shop.signals) o.set(true); },
        maxHp: BODY + 3 * TALON, hp: () => (fight.index === 3 ? 0 : Math.max(0, unit.hp) + sumHp(fingers)), angry: () => fight.index > 0 };
}
