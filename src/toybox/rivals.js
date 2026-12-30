/**
 * The bosses that may be drawn (draw.js) instead of those of the first four places, built as those are (bosses.js, phases.js):
 * phases that open one another, and one thing to find out in each.
 *
 *   monkey  the wind-up monkey: his cymbals take every hit → without them he drums with his fists, and the key in his back keeps
 *           him going: get behind him → without it he runs down, so he leaps to the toy drum and
 *           winds himself up with every beat on it: burst it → out of time
 *   mole    he looks out of one molehill after another, a heap of sand runs ahead of him: his helmet → himself, while he is up; a
 *           bomb on the hill he is under brings him up at once → he digs in deep: turn the tap on and flood his tunnels → washed out
 *   kite    the dragon kite on its string: paper lets shots through, but it steers by the bows on its tail → it still hangs on
 *           its string: cut the knot on the climbing frame → on the loose it tears wherever it is hit
 *   drone   a quadcopter: its four rotors → it lands on nothing, it hovers on: somebody's remote control on the bed holds it up,
 *           switch that off → without a signal
 */
import { _playKeyClick, playBeamHum, playBossRoar, playGlass, playThud, playToyDrum, playWaterJet } from '../audio.js';
import { invalidateShape, shapeOf } from '../combat/hitShapes.js';
import { groundLevel } from '../config.js';
import { tr } from '../core/i18n.js';
import { scene } from '../core/scene.js';
import { PUFF, RING, SPARK, emit, explosion, sparkle } from '../effects/particles.js';
import { bombs } from '../entities/registry.js';
import { plane } from '../player/plane.js';
import { between } from '../sim/bossPace.js';
import { state } from '../state.js';
import { SHAKE, alive, armour, mount, nearest, phases, shaken, sumHp } from './phases.js';
import * as M from './rivalModels.js';
import { aimPoint, along, headingToPlayer, makeUnit, ownShot, sees, shoot, turnTo } from './toys.js';
import { trigger } from './triggers.js';
import { windKey } from './wares.js';

const TAU = Math.PI * 2, EARTH = [0.6, 0.45, 0.27], WATER = [0.6, 0.82, 1], SMOKE = [0.3, 0.3, 0.33], BLUE = [0.4, 0.62, 1], VOLT = [0.6, 0.9, 1];
const _from = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), ease = k => k * k * (3 - 2 * k), toward = (a, b, rate) => a + clamp(b - a, -rate, rate);
/** `n` shots side by side at the plane from `from` → were they fired? */
export function volley(from, n, arc, o, range = 600) {
    if (!sees(from, range)) return false;
    const at = aimPoint(from, o.speed ?? 0.8, 0.6).clone();
    for (let i = 0; i < n; i++) shoot(from, at, { damage: 8, spread: 0.02, ...o, turn: (i - (n - 1) / 2) * arc });
    return true;
}
/** `n` of them all the way round. */
export function circle(from, n, o) {
    if (state._playerDown) return;
    const at = aimPoint(from, o.speed ?? 0.7, 0.3).clone();
    for (let i = 0; i < n; i++) shoot(from, at, { damage: 7, spread: 0.01, ...o, turn: (i + 0.5) / n * TAU });
}

/** The sticks as they lie on the toy drum until he comes for them; `at`: the middle of its skin. */
const lying = (at, off = null) => [-1, 1].map(s => { const m = M.drumStick(); m.position.set(at[0] - s * 16, at[1] + 5, at[2] - 21); if (off) m.position.sub(_v.set(...off)); m.rotation.y = s * 0.55; return m; });
const BEAT = 46, WARN = 26; // frames from beat to beat; how long he holds both sticks up before a strong one
function monkey({ at, drum, stand, reel }) {
    const group = new THREE.Group(), head = new THREE.Group(), PLATE = 110, KEY = 150, HP = 400, home = new THREE.Vector3(...at), skin = new THREE.Vector3(...drum), sticks = lying(drum), hole = M.tornSkin(); group.position.copy(home); scene.add(...sticks);
    ownShot('note', { r: 5.4, make: M.note, straight: true });
    head.position.set(...M.MONKEY.head); head.add(M.monkeyHead());
    const arms = [-1, 1].map(s => { const g = new THREE.Group(), [x, y, z] = M.MONKEY.shoulder; g.position.set(s * x, y, z); g.add(M.monkeyArm(s)); return g; });
    group.add(M.monkeyBody(), head, ...arms); shapeOf(group);
    let t = 0, clap = 0, wait = 100, still = 200, beat = BEAT, thrown = 0, hand = 0, drums = false, wound = 0, jump = null, stop = false, over = reel, t0 = 0; const raised = [0, 0];
    const plates = arms.map((arm, i) => mount({ parent: arm, mesh: M.cymbal(), at: [0, -4, M.MONKEY.reach], ry: i ? Math.PI : 0, scale: 1.15, name: 'Cymbal', hp: PLATE, color: '#ffc928', radius: 38, labelY: 44 })), shake = shaken(plates, SHAKE);
    const key = mount({ parent: group, mesh: windKey(), at: M.MONKEY.key, ry: Math.PI, scale: 1.7, name: 'Key', hp: KEY, color: '#ffc928', radius: 30, labelY: 40, open: () => fight.index === 1 });
    const chest = () => _v.copy(group.position).setY(group.position.y + 92);
    /** Hands together: what he strikes goes at the plane. */
    const strike = (dt, n, every, fists = false) => {
        if ((wait -= dt) < 26) clap = wait > 0 ? 0 : clap; // he spreads his arms before
        if (wait > 0) { clap = wait < 26 ? toward(clap, 0, 0.09 * dt) : toward(clap, 0.55, 0.03 * dt); return; }
        clap = toward(clap, 1, 0.16 * dt); if (clap < 1) return;
        _from.set(0, 96, 74).applyQuaternion(group.quaternion).add(group.position);
        emit(RING, _from.x, _from.y, _from.z, { life: 0.5, s0: 10, s1: 80, color: BLUE, a: 0.5 }); if (fists) _playKeyClick(); else playGlass(0.5);
        if (volley(_from, n, 0.13, { speed: 0.78, toy: 'note' })) thrown = 1;
        wait = every;
    };
    /** In one leap to `to`, `high` over the ground on the way → is he there? */
    const leap = (dt, to, high, frames) => {
        jump ??= { from: group.position.clone(), k: 0 }; if (jump.k >= 1) return true;
        jump.k = Math.min(1, jump.k + dt / frames); const { k } = jump, y = to[1]; home.lerpVectors(jump.from, _w.set(...to), k); home.y = y + (jump.from.y - y) * (1 - k) + high * 4 * k * (1 - k);
        group.position.copy(home); turnTo(group, Math.atan2(to[0] - jump.from.x, to[2] - jump.from.z), 0.1 * dt);
        if (k < 1) return false; playThud(0.7); for (let i = 0; i < 12; i++) emit(PUFF, to[0] + rnd(-50, 50), to[1] + 6, to[2] + rnd(-50, 50), { vx: rnd(-40, 40), vy: rnd(4, 24), vz: rnd(-40, 40), life: 0.8, s0: 6, s1: 18, a: 0.4 }); return true;
    };
    const grab = () => { drums = true; sticks.forEach((m, i) => { arms[i].add(m); m.position.set(0, -4, 54); m.rotation.set(0, 0, 0); }); _playKeyClick(); };
    /** Stick by stick he beats the drum, and each beat winds him up; now and then both at once, and the notes fly out of it. */
    const drumming = dt => {
        turnTo(group, Math.atan2(skin.x - group.position.x, skin.z - group.position.z), 0.12 * dt); const strong = wait < WARN; wait -= dt; beat -= dt;
        for (let i = 0; i < 2; i++) raised[i] = toward(raised[i], strong || (i === hand && beat < BEAT * 0.6) ? 1 : 0, (strong ? 0.07 : 0.05) * dt);
        if (strong ? wait > 0 : beat > 0) return;
        beat = BEAT; raised[0] = strong ? 0 : raised[0]; raised[1] = strong ? 0 : raised[1]; raised[hand] = 0; hand = 1 - hand; playToyDrum(strong);
        emit(RING, skin.x, skin.y + 6, skin.z, { life: 0.7, s0: 14, s1: strong ? 120 : 80, color: BLUE, a: 0.7 });
        if (strong) { volley(_from.copy(skin).setY(skin.y + 26), 5, 0.13, { speed: 0.78, toy: 'note' }); wait = between(120); }
        unit.hp = Math.min(HP + 90, unit.hp + 5); wound = 1; // the beat goes from the drum into him
        for (let i = 1; i < 9; i++) { _w.lerpVectors(skin, chest(), i / 9); emit(SPARK, _w.x, _w.y + 34 * Math.sin(i / 9 * Math.PI), _w.z, { life: 0.35 + i * 0.05, s0: 6, s1: 2, color: BLUE, glow: 1 }); } sparkle(chest(), BLUE, 6);
    };
    const burst = trigger({ at: skin.clone().setY(skin.y + 24), r: 58, by: 'both', label: 'drum', onSet() {
        explosion(burst.at, 0.9); playGlass(0.8); hole.position.copy(skin).y += 0.8; scene.add(hole); drums = false;
        for (const m of sticks) { scene.attach(m); m.position.set(skin.x + rnd(66, 90), groundLevel + 3, skin.z - rnd(66, 100)); m.rotation.set(0, rnd(0, TAU), 0); } // he drops them
        for (let i = 0; i < 16; i++) emit(PUFF, skin.x, skin.y, skin.z, { vx: rnd(-70, 70), vy: rnd(10, 90), vz: rnd(-70, 70), g: 90, life: 1.2, s0: 5, s1: 12, color: [0.95, 0.92, 0.85], a: 0.8 });
    } });
    const fight = phases(() => unit.hp, [
        { note: () => tr`He shields himself with his cymbals. Shoot at them until he drops them (${alive(plates)} left).`, aim: () => { const c = nearest(plates); return c ? _w.copy(c.at) : chest(); }, done: () => !alive(plates),
            step(dt) { turnTo(group, headingToPlayer(group), 0.008 * dt); strike(dt, 3 + 2 * (2 - alive(plates)), between(130)); } },
        { title: 'No more cymbals!', sub: 'He is driven by the wind-up key in his back. Fly round behind him and shoot at the key.', note: 'Fly round behind him and shoot at the wind-up key in his back.', aim: () => (key.alive ? _w.copy(key.at) : chest()), done: () => !key.alive,
            enter() { wait = 90; playBossRoar(); },
            step(dt) { // he turns after the plane for a while, then stands and drums
                still -= dt; if (still < -260) still = 110; if (still > 0) turnTo(group, headingToPlayer(group), 0.006 * dt);
                strike(dt, 5, between(105), true);
            } },
        { title: 'He winds himself up!', sub: 'Without his key he runs down, so he jumps to the toy drum: every beat on it winds him up again. Burst the drum.', note: () => (drums ? 'Every beat on the drum winds him up. Burst the drum: shoot at it or fly into it.' : 'He is jumping to the toy drum. Follow him!'), aim: () => burst.at, trigger: () => (burst.armed ? burst : null), done: () => burst.sets > 0,
            enter() { jump = null; wait = 200; clap = 0.2; playBossRoar(); },
            step(dt) { if (!drums) { if (!leap(dt, over, stop ? 60 : 250, stop ? 40 : 80)) return; if (!stop) { stop = true; over = stand; jump = null; return; } grab(); burst.arm(); wait = 110; return; } burst.step(dt); if (burst.armed) drumming(dt); } },
        { title: 'Out of time!', sub: 'He has neither key nor drum now, and nothing winds him up any more. Shoot at him anywhere until he stops.', floor: 0, aim: chest, note: 'OUT OF TIME — FIRE!', enter() { wait = 110; jump = null; explosion(chest(), 0.8); },
            step(dt) { // away from the broken drum, and there he reels about and claps at random
                if (!leap(dt, reel, 50, 60)) { t0 = t; return; }
                group.rotation.y += 0.02 * dt; group.rotation.z = Math.sin(t * 0.09) * 0.14; group.position.x = home.x + Math.sin((t - t0) * 0.017) * 46; group.position.z = home.z + Math.sin((t - t0) * 0.023) * 30;
                if ((wait -= dt) <= 0) { _from.copy(chest()); circle(_from, 11, { speed: 0.7, toy: 'note' }); clap = 1; playGlass(0.4); wait = between(95); } else clap = toward(clap, 0, 0.03 * dt);
                if (Math.random() < 0.2 * dt) emit(PUFF, group.position.x, group.position.y + 80, group.position.z, { vy: 26, life: 1.2, s0: 4, s1: 16, color: SMOKE, a: 0.45 });
            } },
    ]);
    const unit = makeUnit({ group, name: 'Cymbal monkey', hp: HP, color: '#ffb01e', xp: 400, boss: true, radius: 85, resist: armour(() => fight, () => _v.copy(group.position).setY(group.position.y + 90), { add: n => { if (fight.index === 0) shake.add(n); } }),
        think(au, dt) {
            t += dt; shake.step(); fight.step(dt); thrown = Math.max(0, thrown - 0.05 * dt);
            const open = 1 - clap; arms.forEach((a, i) => { const s = i ? 1 : -1; if (drums) a.rotation.set(0.22 - 0.85 * raised[i], -s * 0.12, 0); else a.rotation.set(-0.12 + 0.2 * thrown, s * (open * 1.05 - 0.42), 0); });
            head.rotation.set(Math.sin(t * 0.12) * 0.07 - thrown * 0.18, Math.sin(t * 0.05) * 0.12, Math.sin(t * 0.21) * 0.05); group.position.y = home.y + Math.abs(Math.sin(t * 0.14)) * 2; group.scale.setScalar(1 + 0.05 * wound);
            for (const c of plates) c.seat(); key.seat(); key.unit.group.children[0].rotation.z += (fight.index < 2 ? 0.05 : 0) * dt; wound = Math.max(0, wound - 0.04 * dt);
        } });
    return { unit, fight, maxHp: HP + 2 * PLATE + KEY, hp: () => unit.hp + sumHp(plates) + sumHp([key]), angry: () => fight.index === 3, end() { burst.dispose(); for (const m of sticks) m.removeFromParent(); } };
}

function mole({ hills, tap, path }) {
    const group = new THREE.Group(), HELMET = 170, HP = 430, DEEP = 170, SIZE = 1.25, holes = hills.map(h => { const m = M.molehill(); m.scale.setScalar(SIZE); m.position.set(...h); scene.add(m); return m; }), run = M.molehill(); run.scale.set(0.55, 0.7, 0.55); run.visible = false; scene.add(run);
    const hands = [-1, 1].map(s => { const h = M.moleHand(s); h.position.set(s * 40, 14, 14); return h; }); group.add(M.mole(), ...hands); group.scale.setScalar(SIZE); shapeOf(group);
    let t = 0, at = 0, to = 0, up = 0, clock = 60, isUp = false, wait = 50, flood = 0, s = 0, walk = 0, free = false, dazed = 0; const place = holes[0].position.clone(); group.position.copy(place).setY(place.y - 160);
    const helmet = mount({ parent: group, mesh: M.moleHelmet(), at: [0, 83, 0], scale: SIZE, name: 'Helmet', hp: HELMET, color: '#ffc928', radius: 46, labelY: 60, open: () => up > 0.7 });
    const crumbs = (q, n, v = 60) => { for (let i = 0; i < n; i++) emit(PUFF, q.x + rnd(-30, 30), q.y + 14, q.z + rnd(-30, 30), { vx: rnd(-v, v), vy: rnd(20, v * 1.6), vz: rnd(-v, v), g: 130, life: 0.9, s0: 4, s1: 10, color: EARTH, a: 0.75 }); };
    const rise = () => { isUp = true; wait = 34; crumbs(place, 26); playBossRoar(); };
    const face = () => _w.copy(group.position).setY(place.y + 45 + 65 * up);
    const fling = (dt, n, every) => { if (up < 0.95 || (wait -= dt) > 0) return; _from.set(0, 80, 72).applyQuaternion(group.quaternion).add(group.position); wait = volley(_from, n, 0.1, { speed: 0.72, toy: 'clod', spread: 0.05 }, 640) ? every : 14; hands.forEach(h => { h.rotation.x = -1.3; }); };
    /** Up for a while, then under the sand to the next hill; a bomb on that one brings him up at once, and dizzy. */
    const dig = (dt, { stay, n, every }) => {
        turnTo(group, headingToPlayer(group), 0.03 * dt);
        if (isUp) { if (dazed > 0) { dazed -= dt; group.rotation.z = Math.sin(t * 0.14) * 0.16; } else { group.rotation.z = 0; fling(dt, n, every); } if ((clock -= dt) <= 0) { isUp = false; clock = 120; at = to; to = (at + 1 + Math.floor(Math.random() * (holes.length - 1))) % holes.length; crumbs(place, 14); } return; }
        if (up > 0) return;
        clock -= dt; const k = ease(clamp(1 - clock / 120, 0, 1)); place.lerpVectors(holes[at].position, holes[to].position, k); run.visible = k < 1; run.position.copy(place); run.rotation.y = t * 0.05; if (Math.random() < 0.4 * dt) crumbs(place, 1, 26);
        const hit = bombs.find(b => b.position.y < place.y + 46 && Math.hypot(b.position.x - place.x, b.position.z - place.z) < 75);
        if (clock <= 0 || hit) { run.visible = false; group.position.x = place.x; group.position.z = place.z; dazed = hit ? 200 : 0; rise(); clock = hit ? stay + 160 : stay; }
    };
    const valve = trigger({ at: new THREE.Vector3(...tap.ring), r: 46, by: 'both', label: 'Tap', onSet() { flood = 0.01; playWaterJet(3, 1); } });
    const fight = phases(() => unit.hp, [
        { note: () => (up > 0.7 ? 'HE IS UP: knock his helmet off!' : 'The mole is under the sand. Follow the running heap, and shoot when he comes up.'), aim: () => (up > 0.3 && helmet.alive ? _w.copy(helmet.at) : face()), done: () => !helmet.alive, step(dt) { dig(dt, { stay: 330, n: 4, every: between(95) }); } },
        { title: 'Off with his helmet!', sub: 'He has lost his helmet, so your shots hurt him now, but only above ground. Drop a bomb with [bomb] on the running heap to drive him out.', floor: DEEP, open: () => up > 0.7, note: () => (dazed > 0 ? 'DIZZY — FIRE!' : up > 0.7 ? 'HE IS UP — FIRE!' : 'The mole is under the sand. Drop a bomb with [bomb] on the running heap to drive him out.'), aim: face, step(dt) { dig(dt, { stay: 270, n: 5, every: between(80) }); } },
        { title: 'He digs in deep!', sub: 'The mole hides in his tunnels. Fly to the garden tap and turn it on: the water will drive him out.', note: () => (flood ? 'The water rises in his tunnels…' : 'Turn on the garden tap to flood his tunnels: shoot at it or fly into it.'), aim: () => (flood ? face() : valve.at), trigger: () => (valve.armed ? valve : null), done: () => flood >= 150,
            enter() { isUp = false; group.rotation.z = 0; valve.arm(); run.visible = false; },
            step(dt) {
                valve.step(dt); if (!flood) { if (Math.random() < 0.06 * dt) crumbs(holes[Math.floor(Math.random() * holes.length)].position, 8); return; }
                flood += dt; if (tap.wheel) tap.wheel.rotation.y += 0.12 * dt;
                holes.forEach((h, i) => { if (flood > 30 + i * 14) for (let k = 0; k < 2; k++) emit(PUFF, h.position.x + rnd(-10, 10), h.position.y + 16, h.position.z + rnd(-10, 10), { vx: rnd(-24, 24), vy: rnd(90, 170), vz: rnd(-24, 24), g: 190, life: 1.3, s0: 4, s1: 11, color: WATER, a: 0.65 }); });
            } },
        { title: 'Flushed out!', sub: 'The mole is wet and has nowhere to dig. Follow him and shoot until he gives up.', floor: 0, note: 'OUT IN THE OPEN — FIRE!', aim: face,
            enter() { free = isUp = true; wait = 60; let best = Infinity; for (let k = 0; k < 2600; k += 20) { along(path, k, _v); const d = _v.distanceToSquared(group.position); if (d < best) { best = d; s = k; } } playBossRoar(); crumbs(group.position, 30, 90); },
            step(dt) {
                walk = (walk + dt) % 440; const pace = walk < 130 ? 0.9 : 0; s += pace * dt; const way = along(path, s, _v); group.position.x += (_v.x - group.position.x) * Math.min(1, 0.03 * dt); group.position.z += (_v.z - group.position.z) * Math.min(1, 0.03 * dt); turnTo(group, pace ? way : headingToPlayer(group), 0.07 * dt); // a run, then he stops to throw
                group.rotation.z = Math.sin(t * 0.16) * 0.1; if (!pace) fling(dt, 6, between(70)); if (Math.random() < 0.3 * dt) emit(PUFF, group.position.x + rnd(-30, 30), place.y + 60, group.position.z + rnd(-30, 30), { vy: -10, g: 90, life: 0.7, s0: 2, s1: 4, color: WATER, a: 0.7 });
            } },
    ]);
    const unit = makeUnit({ group, name: 'Mole', hp: HP, color: '#b98f58', xp: 400, boss: true, radius: 70, resist: armour(() => fight, () => _v.copy(group.position).setY(place.y + 90)),
        think(au, dt) {
            t += dt; fight.step(dt); up = toward(up, isUp ? 1 : 0, 0.035 * dt); group.position.y = place.y - 160 + (free ? 262 : 182) * ease(up) + (free ? Math.abs(Math.sin(t * 0.2)) * 7 : 0);
            hands.forEach((h, i) => { h.rotation.x = toward(h.rotation.x, Math.sin(t * 0.1 + i * 2) * 0.25, 0.05 * dt); }); helmet.seat();
        } });
    return { unit, fight, maxHp: HP + HELMET, hp: () => unit.hp + sumHp([helmet]), angry: () => fight.index === 3, end() { valve.dispose(); scene.remove(run); } };
}

function kite({ at, knot }) {
    const group = new THREE.Group(), BOW = 55, BOWS = 5, HP = 440, home = new THREE.Vector3(...at), tie = new THREE.Vector3(...knot), LINE = 14, trail = []; group.add(M.kite()); group.position.copy(home).add(_v.set(170, 20, 0)); shapeOf(group);
    ownShot('dart', { r: 5, make: M.dart, straight: true });
    let t = 0, a = 0, wait = 110, dive = 0, diveIn = 420, loose = false, spin = 0; const target = new THREE.Vector3(), prev = new THREE.Vector3();
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINE * 3), 3)), new THREE.LineBasicMaterial({ color: 0xf6f1e4 })); line.frustumCulled = false; line.userData.noHit = true; scene.add(line);
    const tail = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(BOWS * 8 * 3), 3)), line.material); tail.frustumCulled = false; tail.userData.noHit = true; scene.add(tail);
    const bows = Array.from({ length: BOWS }, (_, i) => { const g = new THREE.Group(); g.add(M.kiteBow(i)); g.scale.setScalar(1.35); g.position.copy(group.position); const one = makeUnit({ group: g, name: 'Bow', part: true, hp: BOW, color: '#6ab0ff', radius: 30, labelY: 22, think() {} }); return { unit: one, at: g.position, get alive() { return one.hp > 0; } }; });
    for (let i = 0; i < BOWS * 8 + 8; i++) trail.push(group.position.clone().add(new THREE.Vector3(0, -80 - i * 2, 0)));
    const heart = () => _w.copy(group.position).setY(group.position.y + 8);
    const fly = (dt, { pace, turn, dives, wide = 1 }) => {
        a += turn * dt; _w.set(Math.sin(a) * 190 * wide, Math.sin(a * 2.3) * 34, Math.sin(a * 2) * 130 * wide).add(home);
        if (dives && (diveIn -= dt) <= 0 && !state._playerDown) { dive = 100; diveIn = dives; target.copy(aimPoint(group.position, 1, 0.5)); target.y = Math.max(target.y, home.y - 70); playBossRoar(); }
        if (dive > 0) { dive -= dt; if (target.distanceTo(home) < 320) _w.copy(target); }
        if (group.position.distanceTo(plane.position) < 140) { dive = 0; _w.copy(group.position).multiplyScalar(2).sub(plane.position); _w.y = Math.max(_w.y, home.y - 60); } // the wind lifts it over the plane
        prev.copy(group.position); _v.subVectors(_w, prev); const d = _v.length(); if (d > 0.01) group.position.addScaledVector(_v, Math.min(d, (dive > 0 ? 1.15 : pace) * dt) / d);
        group.position.y = clamp(group.position.y, groundLevel + 140, groundLevel + 370);
        turnTo(group, headingToPlayer(group), 0.03 * dt); spin = loose ? spin + 0.02 * dt : Math.sin(t * 0.03) * 0.3; group.rotation.z = loose ? Math.sin(spin) * 0.9 : spin;
    };
    const spit = (dt, n, every) => { if ((wait -= dt) > 0) return; _from.set(0, -20, 16).applyQuaternion(group.quaternion).add(group.position); wait = volley(_from, n, 0.09, { speed: 0.85, toy: 'dart' }) ? every : 15; };
    const cut = trigger({ at: tie, r: 46, by: 'both', label: 'knot', onSet() { sparkle(tie, [1, 0.9, 0.7], 20); } });
    const fight = phases(() => unit.hp, [
        { note: () => tr`The kite is made of paper, so your shots go straight through it. Shoot the bows off its tail (${alive(bows)} left).`, aim: () => { const c = nearest(bows); return c ? _w.copy(c.at) : heart(); }, done: () => !alive(bows), step(dt) { fly(dt, { pace: 0.7, turn: 0.005 }); spit(dt, 3, between(125)); } },
        { title: 'It cannot steer any more!', sub: 'The kite is still held up by its string. Fly to the climbing frame and cut the knot there: shoot at it or fly through it.', note: 'Cut the string of the kite: shoot at the knot on the climbing frame, or fly through it.', aim: () => cut.at, trigger: () => (cut.armed ? cut : null), done: () => cut.sets > 0, enter() { cut.arm(); }, step(dt) { cut.step(dt); fly(dt, { pace: 0.9, turn: 0.007, dives: 330 }); spit(dt, 5, between(110)); } },
        { title: 'On the loose!', sub: 'Without its string the kite tears easily. Shoot at any part of it.', floor: 0, aim: heart, note: () => (dive > 0 ? 'DIVING — BREAK!' : 'IT TEARS — FIRE!'), enter() { loose = true; line.visible = false; playBossRoar(); }, step(dt) { fly(dt, { pace: 0.85, turn: 0.008, dives: 300, wide: 1.15 }); spit(dt, 7, between(95)); if (Math.random() < 0.15 * dt) emit(PUFF, group.position.x, group.position.y, group.position.z, { vx: rnd(-30, 30), vy: rnd(-10, 20), vz: rnd(-30, 30), g: 14, life: 2, s0: 3, s1: 4, color: Math.random() < 0.5 ? [0.9, 0.25, 0.2] : [1, 0.8, 0.3], a: 0.9 }); } },
    ]);
    const unit = makeUnit({ group, name: 'Dragon kite', hp: HP, color: '#ff5a3a', xp: 400, boss: true, radius: 75, resist: armour(() => fight, () => _v.copy(group.position)),
        think(au, dt) {
            t += dt; fight.step(dt);
            // The tail follows the way the kite has flown; the string sags from the knot
            _v.set(0, -88, 0).applyQuaternion(group.quaternion).add(group.position); trail[0].copy(_v);
            for (let i = 1; i < trail.length; i++) { _v.subVectors(trail[i], trail[i - 1]); _v.y -= 0.12 * dt; _v.x += Math.sin(t * 0.06 + i * 0.4) * 0.06; const d = _v.length() || 1; trail[i].copy(trail[i - 1]).addScaledVector(_v, Math.min(d, 6.2) / d); trail[i].y = Math.max(trail[i].y, groundLevel + 26); }
            bows.forEach((b, i) => { if (b.alive) { b.at.copy(trail[6 + i * 8]); b.unit.group.rotation.set(0, t * 0.02 + i, Math.sin(t * 0.05 + i) * 0.4); } });
            const q = tail.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setXYZ(i, trail[i].x, trail[i].y, trail[i].z); q.needsUpdate = true;
            const l = line.geometry.attributes.position; for (let i = 0; i < LINE; i++) { const k = i / (LINE - 1); _v.lerpVectors(tie, group.position, k); l.setXYZ(i, _v.x, _v.y - Math.sin(k * Math.PI) * 22, _v.z); } l.needsUpdate = true;
        } });
    return { unit, fight, maxHp: HP + BOWS * BOW, hp: () => unit.hp + sumHp(bows), angry: () => loose, end() { cut.dispose(); scene.remove(line, tail); } };
}

function drone({ at, remote }) {
    const group = new THREE.Group(), body = new THREE.Group(), ROTOR = 95, HP = 440, home = new THREE.Vector3(...at), lying = M.remote(); lying.position.set(...remote.at); lying.rotation.y = remote.ry; scene.add(lying);
    body.add(M.droneBody()); body.scale.setScalar(1.15); group.add(body); group.position.copy(home).setY(home.y - 60); shapeOf(group);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 10), new THREE.MeshBasicMaterial({ color: 0x5dff7a })); beacon.position.y = 62; lying.add(beacon);
    let t = 0, a = 0, wait = 130, burst = 0, lost = false, drop = 0, hum = 0; const A = M.DRONE.arm;
    const rotors = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, z], i) => ({ x, z, ...parts(i, x, z) }));
    function parts(i, x, z) { const m = mount({ parent: body, mesh: M.droneRotor(i), at: [x * A, 17, z * A], scale: 1.15, name: 'Rotor', hp: ROTOR, color: '#2fe0ff', radius: 36, labelY: 26 }); return { m }; }
    const mounts = rotors.map(r => r.m), shake = shaken(mounts, SHAKE), mid = () => _w.copy(group.position);
    const fly = (dt, pace, y) => {
        a += pace * dt; _v.set(home.x + Math.sin(a) * 215, y + Math.sin(t * 0.03) * 16, home.z + Math.cos(a) * 330); const k = Math.min(1, 0.025 * dt); group.position.lerp(_v, k);
        turnTo(group, headingToPlayer(group), 0.045 * dt);
        // It hangs over to where a rotor is missing
        let rx = 0, rz = 0; for (const r of rotors) if (!r.m.alive && !lost) { rx += r.z * 0.13; rz -= r.x * 0.13; } if (lost) { rx = Math.sin(t * 0.07) * 0.45; rz = Math.cos(t * 0.09) * 0.45; }
        body.rotation.x = toward(body.rotation.x, rx, 0.02 * dt); body.rotation.z = toward(body.rotation.z, rz, 0.02 * dt);
    };
    const guns = (dt, n, every) => {
        if ((wait -= dt) > 0) return; if (!burst) burst = n; _from.set(burst % 2 ? 16 : -16, -10, 56).applyQuaternion(group.quaternion).add(group.position);
        if (!volley(_from, 1, 0, { speed: 0.95, damage: 7, spread: 0.035 }, 560)) { burst = 0; wait = 18; return; }
        emit(SPARK, _from.x, _from.y, _from.z, { life: 0.12, s0: 7, s1: 3, color: VOLT, glow: 1 }); wait = --burst ? 9 : every;
    };
    const off = trigger({ at: new THREE.Vector3(...remote.ring), r: 46, by: 'both', label: 'remote control', onSet() { beacon.material.color.setHex(0x331111); sparkle(off.at, VOLT, 30); playBeamHum(0.8, 1); explosion(off.at, 0.5); } });
    const fight = phases(() => unit.hp, [
        { note: () => tr`Shoot at the rotors of the drone until they come off (${alive(mounts)} left).`, aim: () => { const c = nearest(mounts); return c ? _w.copy(c.at) : mid(); }, done: () => !alive(mounts), step(dt) { fly(dt, 0.0055 + 0.0012 * (4 - alive(mounts)), home.y); guns(dt, 4 + 4 - alive(mounts), between(100)); } },
        { title: 'It flies on without them!', sub: 'The drone is still steered by remote control, and that lies on the bed. Fly there and switch it off.', note: 'Switch off the remote control on the bed to stop the drone: shoot at it or fly into it.', aim: () => off.at, trigger: () => (off.armed ? off : null), done: () => off.sets > 0, enter() { off.arm(); playBossRoar(); },
            step(dt) { off.step(dt); fly(dt, 0.008, home.y + 20); guns(dt, 7, between(85)); if ((hum -= dt) <= 0) { hum = 8; const k = Math.random(); _v.lerpVectors(off.at, group.position, k); emit(RING, _v.x, _v.y, _v.z, { life: 0.5, s0: 4, s1: 18, color: [0.4, 1, 0.5], a: 0.5 }); } } },
        { title: 'No signal!', sub: 'Without its signal the drone staggers through the air. Shoot at it now.', floor: 0, aim: mid, note: 'NO SIGNAL — FIRE!', enter() { lost = true; wait = 70; explosion(group.position, 0.7); },
            step(dt) { fly(dt, 0.0075, home.y - 30 + Math.sin(t * 0.05) * 34); group.rotation.y += 0.05 * dt; if ((drop -= dt) <= 0) { drop = between(100); circle(group.position, 12, { speed: 0.72 }); } if (Math.random() < 0.35 * dt) emit(PUFF, group.position.x, group.position.y + 12, group.position.z, { vy: 20, life: 1.3, s0: 5, s1: 20, color: SMOKE, a: 0.5 }); if (Math.random() < 0.1 * dt) sparkle(group.position, VOLT, 4); } },
    ]);
    const unit = makeUnit({ group, name: 'Racing drone', hp: HP, color: '#ff3d9a', xp: 400, boss: true, radius: 80, resist: armour(() => fight, () => _v.copy(group.position), { add: n => { if (fight.index === 0) shake.add(n); } }),
        think(au, dt) { t += dt; shake.step(); fight.step(dt); beacon.scale.setScalar(lost ? 1 : 1 + 0.35 * Math.sin(t * 0.2)); group.updateMatrixWorld(true); for (const r of rotors) { r.m.seat(); if (r.m.alive) r.m.unit.group.children[0].rotation.y += 0.7 * dt * (r.x * r.z); } } });
    return { unit, fight, maxHp: HP + 4 * ROTOR, hp: () => unit.hp + sumHp(mounts), angry: () => fight.index > 0, end() { off.dispose(); invalidateShape(group); } };
}

const put = (mesh, [x, y, z], ry = 0, scale = 1) => { mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.scale.setScalar(scale); return mesh; };
/** As they stand before their stage (waiting.js), put together as they are above. */
function stillMonkey({ wait, drum }) {
    const [x, y, z] = M.MONKEY.shoulder;
    return new THREE.Group().add(M.monkeyBody(), put(M.monkeyHead(), M.MONKEY.head), put(windKey(), M.MONKEY.key, Math.PI, 1.7), ...[-1, 1].map((s, i) => put(new THREE.Group(), [s * x, y, z], s * 0.55).add(M.monkeyArm(s), put(M.cymbal(), [0, -4, M.MONKEY.reach], i ? Math.PI : 0, 1.15))), ...lying(drum, wait.at));
}
function stillDrone() {
    const A = M.DRONE.arm, group = new THREE.Group(); group.scale.setScalar(1.15);
    return group.add(M.droneBody(), ...[[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, z], i) => put(M.droneRotor(i), [x * A, 17, z * A])));
}

export const RIVALS = {
    monkey: { name: 'CYMBAL MONKEY', title: 'never misses a beat', make: monkey, figure: stillMonkey },
    mole: { name: 'THE MOLE', title: 'owner of the ground below', make: mole },
    kite: { name: 'THE DRAGON KITE', title: 'paper, string and bad manners', make: kite },
    drone: { name: 'THE RACING DRONE', title: 'four rotors, no licence', make: drone, figure: stillDrone },
};
