/**
 * The aquarium in the living room, a Toybox place in files of its own (toybox/rooms.js), all of it in the submarine: a bright, busy
 * tank that begins as green soup, and the evening of a family on the other side of the glass.
 *   air      three snails sit on the air hose. Each that lets go sends a gulp of air on, and after the third the filter runs: the water clears
 *   pearls   (one of three) three pearls for the castle's gate. One is in the chest, whose lid only the air of the first stage lifts
 *   crab     (one of three) the winch's key has stuck in the hermit crab's thimble: close to him it turns until it comes out
 *   bubbles  (one of three) air lifts the gate: catch the big bubbles on their way up
 *   nets     behind the gate was Sir Swordtail. PING at a net, and he saws it open; the fish swim with the submarine from then on
 *   boss     Mr Pleco the caretaker (aquariumBoss.js), who is on his pane from the first second: the fish tickle him off it
 * Nobody is hurt: he likes algae, and he gets a job where there are plenty.
 * aquariumLook.js draws the tank, aquariumHome.js the living room, aquariumModels.js has what moves, aquariumPlay.js the tank's ways.
 */
import { playFanfare, playGlass, playNote, playRebirth, _playCollectGreen, _playSpring, _playToyGun } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, RING, emit, sparkle } from '../../effects/particles.js';
import { onHook } from '../../game/hooks.js';
import { plane } from '../../player/plane.js';
import { sonar } from '../../player/vehicles/sub.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { along, makeUnit, turnTo } from '../toys.js';
import { cargo, trigger } from '../triggers.js';
import { windKey } from '../wares.js';
import { keyCircle } from '../windUp.js';
import { spawnPleco } from './aquariumBoss.js';
import { buildAquarium } from './aquariumLook.js';
import { AQUA, AQUARIUM as map } from './aquariumMap.js';
import * as M from './aquariumModels.js';
import { createTank, leave, spawnPuffers } from './aquariumPlay.js';
import { V, bossStage, burst, clear, near, rnd } from './spaceKit.js';
import { bubbles, dress, tick } from './waterKit.js';

const F = groundLevel, AIR = [0.82, 0.97, 1], GOLD = [1, 0.85, 0.45], SLIME = [0.85, 0.8, 0.5];
let current = null;
const tankOf = run => { sonar.means = 'Sonar, close by: calls Sir Swordtail, tickles Mr Pleco'; return (current = run.room.tank ??= createTank(scene)); };
const closest = list => list.reduce((a, b) => (a && a.at.distanceToSquared(plane.position) <= b.at.distanceToSquared(plane.position) ? a : b), null);

const SNAIL = 60, OUT = 2.8, IN = 1.3, FRIGHT = 25, ROUND = 30; // its hp; seconds it looks out and hides; what it takes before it hides; how big its shell is
function air(stage, { run }) {
    const tank = tankOf(run), rolling = []; let now = 0, t = 0, over = 0, running = false;
    const snails = tank.pinch.map(({ at, ry }, i) => {
        const m = M.snail(i); dress(m.group); const group = new THREE.Group(); group.add(m.group); group.position.copy(at).y += 5; group.rotation.y = ry; m.group.scale.setScalar(1.15); let out = i ? 0 : 1, wait = OUT, seen = i === 0, sore = 0;
        const o = { i, m, at: group.position, unit: makeUnit({ group, name: 'Snail', hp: SNAIL, color: '#ffb84a', radius: 34, labelY: 66, resist: n => { if (now !== i || running || out < 0.5) { sparkle(group.position, [0.9, 0.9, 1], 3); return 0; } sore += n; if (sore >= FRIGHT) { seen = false; wait = IN; sore = 0; } return n; }, think(au, dt) {
            const s = dt / TARGET_FPS; if (now === i && !running && (wait -= s) <= 0) { seen = !seen; wait = seen ? OUT : IN; sore = 0; }
            out = near(out, seen && now === i ? 1 : 0, 5 * s); m.soft.scale.set(0.5 + 0.5 * out, 0.6 + 0.4 * out, 0.35 + 0.65 * out); m.soft.position.z = -8 * (1 - out); m.eyes.visible = out > 0.3; m.shell.rotation.x = Math.sin(t * 2 + i) * 0.04; m.shell.position.y = -5 * (1 - out); m.group.rotation.z = Math.sin(t * 1.3 + i) * 0.05;
            if (Math.random() < s * 2.4) bubbles(group.position, 1, { size: 1.6 });
        } }) }; return o;
    });
    function lets(o) {
        // Its own shell rolls off, turning about its middle; taken out of the unit, or the unit's wreck would blink on beside it
        const m = new THREE.Group(), { group, soft, shell } = o.m; shell.localToWorld(m.position.set(0, 26, -4)); scene.add(m); m.attach(group); rolling.push({ m, soft, v: _v.subVectors(o.at, plane.position).setY(0).setLength(1.5).clone(), t: 0 }); burst(o.at, 16, { color: SLIME, v: 70 }); _playToyGun('glass'); heal(10);
        running = true; tank.gulp(o.i, () => { running = false; now++; tank.clear([0, 0.34, 0.62, 1][now]); if (now < 3) { playNote([67, 71][now - 1]); banner(now === 1 ? 'The air runs on…' : 'And on…', now === 1 ? 'Now swim on to the next snail.' : 'One more, and the filter has it'); } else { over = 0.01; tank.filter(1); playFanfare('small'); banner('The filter is running!', 'Look: somebody lives out there'); } });
    }
    const roll = s => { for (const r of rolling) if (r.t < 3) {
        r.t += s; const { m, soft, v } = r, p = m.position, go = Math.max(0, 1 - r.t / 3) * 60 * s, x = p.x, z = p.z;
        soft.scale.multiplyScalar(Math.max(0, 1 - 12 * s)); if (r.t > 0.25) soft.visible = false;
        p.set(Math.max(-780, Math.min(780, x + v.x * go)), Math.max(Math.min(p.y, F + ROUND), p.y - 40 * s), Math.max(-430, Math.min(430, z + v.z * go)));
        const way = Math.hypot(p.x - x, p.z - z); if (way > 0) m.rotateOnWorldAxis(_v.set(p.z - z, 0, x - p.x).divideScalar(way), way / ROUND);
    } };
    const left = () => snails.filter(o => o.i === now && o.unit.hp > 0);
    return {
        step(dt, s) { t += s; if (over) { over += s; roll(s); return; } for (const o of snails) if (o.unit.hp <= 0 && !o.gone) { o.gone = true; lets(o); } roll(s); },
        linger: (dt, s) => roll(s), up: 24, units: () => left().map(o => o.unit), fight: () => left().length > 0, done: () => over > 2.6, count: () => `${now}/3`,
        goal: () => { const o = snails[Math.min(now, 2)]; return over ? null : _g.copy(o.at).setY(o.at.y + 24); },
        note: () => (over ? 'The water is clearing' : running ? 'The hose is free and the bubbles are moving. Swim after them to the next snail.' : 'A snail is blocking the air hose. Shoot it when it looks out of its shell, for the shell stops your shots.'),
        end() { for (const o of snails) if (o.unit.hp > 0) leave(o.unit); tank.clear(1); if (!tank.power) tank.filter(1); },
    };
}
const _v = new THREE.Vector3(), _g = new THREE.Vector3();

/** The gate is up: out comes Sir Swordtail. What the three stages before it have in common. */
function gateway(tank, foes) {
    let over = 0;
    return { get over() { return over; }, open() { if (over) return; over = 0.01; tank.gate(1); }, step(s) { if (over) { if (tank.gateUp > 0.75 && !tank.knight.isFree) { tank.knight.free(); playFanfare('small'); banner('Sir Swordtail is free!', 'He swims with you, and his sword is sharp'); } if (tank.knight.isFree) over += s; } }, done: () => over > 1.6, end() { tank.gate(1); tank.knight.free(); clear(foes); } };
}

function pearls(stage, { run }) {
    const tank = tankOf(run), foes = spawnPuffers(2), way = gateway(tank, foes), things = AQUA.pearls.map((at, i) => { const mesh = M.pearl(); dress(mesh); mesh.scale.setScalar(1.25); return { i, c: cargo(mesh, V(at)), get at() { return this.c.at; } }; }); let n = 0, t = 0;
    const held = () => things.find(o => o.c.held), left = () => things.filter(o => !o.c.placed), shut = o => o.i === 2 && !o.c.held && tank.lid.open < 0.6;
    const door = trigger({ at: V(AQUA.door), r: 44, label: 'gate', onSet() { const o = held(); if (!o) return; o.c.place(V([AQUA.locks[n][0] + 6, AQUA.locks[n][1], AQUA.locks[n][2]])); n++; tank.gate(n / 3 * 0.85); playRebirth(); heal(15); if (n < 3) banner(n === 1 ? 'The gate has moved' : 'One pearl to go', 'Somebody behind the bars is waving'); else way.open(); } });
    return {
        step(dt, s) {
            t += s; foes.drift(s); way.step(s); if (way.over) return;
            if (!held()) { if (door.armed) door.rest(); for (const o of left()) { const closed = shut(o); o.c.mesh.visible = !closed; if (!closed && o.c.step(t)) { banner('A pearl!', 'Take it to the castle gate and put it into the lock.'); break; } } } else { for (const o of things) o.c.step(t); if (held() && !door.armed) door.arm(); door.step(dt); }
            for (const o of left()) if (o.c.mesh.visible && !o.c.held) emit(GLOW, o.at.x, o.at.y, o.at.z, { life: 0.06, s0: 40, s1: 62, color: [1, 0.85, 0.97], glow: 1, a: 0.45 });
        },
        linger: (dt, s) => foes.drift(s), units: () => foes, fight: () => false, done: way.done, count: () => `${n}/3`, goal: () => (way.over ? tank.knight.at : held() ? door.at : closest(left())?.at ?? null),
        note: () => (way.over ? 'The gate is up' : held() ? 'You have the pearl. Take it to the castle gate and put it into the lock above it.' : closest(left())?.i === 2 ? (tank.lid.open > 0.6 ? 'The chest is open. Swim in quickly and take the pearl before the lid shuts.' : 'A pearl lies in the chest. Wait beside it: every few seconds air lifts the lid, and you can take the pearl.') : 'Find three pearls and take each to the castle gate: one is on the tallest tower, one in the cave and one in the chest.'),
        end() { door.dispose(); way.end(); },
    };
}

const SLOW = 0.4, LEAN = 0.5; // the crab's walk · how far his thimble leans back: the key is stuck in its top
/** The winch's key has stuck in his thimble. It jams again and again: then he stands, tugs at it with both claws and nearly falls over. Close to him it turns, until it comes out. */
function crab(stage, { run }) {
    const tank = tankOf(run), foes = spawnPuffers(2), way = gateway(tank, foes), m = M.crab(), key = windKey(), body = new THREE.Group(); m.group.add(key); body.add(m.group); dress(body); m.group.scale.setScalar(1.35); key.scale.setScalar(0.66); body.traverse(o => { o.userData.noHit = true; }); scene.add(body);
    const ring = keyCircle(), foot = new THREE.Vector3(); let s1 = 0, t = 0, pace = SLOW, walk = 60, jam = 0, long = 1, free = false; key.rotation.x = -Math.PI / 2 - LEAN;
    const go = (want, dt) => {
        t += dt; pace += (want - pace) * Math.min(1, 0.1 * dt); s1 += pace * dt; const a = along(stage.path, s1, body.position), tug = jam > 0 ? Math.sin((1 - jam / long) * Math.PI) * (1 - ring.wound * 0.6) : 0; turnTo(body, a + Math.PI / 2, 0.12 * dt); foot.copy(body.position).y = F + 4;
        body.position.y = F + 4 + Math.abs(Math.sin(t * 0.3)) * 2; m.group.rotation.z = Math.sin(t * 0.55) * 0.32 * tug; m.group.rotation.x = -0.22 * tug; const out = ring.wound * 7 - 6; key.position.set(Math.sin(t * 1.3) * 0.8 * tug, 47 + Math.cos(LEAN) * out, -29 - Math.sin(LEAN) * out);
        m.legs.forEach((l, i) => { l.rotation.z = Math.sin(t * (tug ? 1.1 : pace > 0.5 ? 0.67 : 0.42) + i * 1.7) * 0.42; }); m.claws.forEach((c, i) => { c.rotation.x = -0.5 - 0.35 * Math.sin(t * (tug ? 0.5 : 0.09) + i) - 0.9 * tug; });
    };
    go(SLOW, 99);
    return {
        step(dt, s) {
            foes.drift(s); way.step(s); if (free) { go(SLOW * 1.5, dt); return; }
            if (jam > 0) { jam = Math.max(0, jam - dt); if (Math.random() < 0.15 * dt) bubbles(body.position, 1, { size: 2 }); }
            else if ((walk -= dt) <= 0) { jam = long = 70 + Math.random() * 30; walk = 80 + Math.random() * 60 + ring.wound * 90; burst(body.position, 8, { color: [0.85, 0.8, 0.65], v: 40 }); _playSpring('slip', Math.max(0.15, 1 - plane.position.distanceTo(body.position) / 700)); }
            const turn = ring.step(dt, foot, 84); go(jam > 0 ? 0 : turn ? SLOW * 0.6 : SLOW, dt); key.rotation.z += (turn ? 0.1 + 0.2 * turn : jam > long * 0.6 ? -0.5 : 0) * dt;
            if (ring.wound < 1) return;
            free = true; jam = 0; key.visible = false; ring.dispose(); _playSpring('ready'); burst(body.position, 14, { color: AIR, v: 80 }); way.open(); banner('The key!', 'It fits the winch: up goes the gate');
        },
        linger(dt, s) { go(SLOW * 1.5, dt); foes.drift(s); }, units: () => foes, fight: () => false, done: way.done, count: () => `${Math.floor(ring.wound * 100)}%`, goal: () => (free ? tank.knight.at : ring.top),
        note: () => (free ? 'The gate is up' : ring.close ? 'The key is turning! Stay inside the circle: the nearer you are to the crab, the faster it comes loose.' : 'The key is stuck in the crab\'s thimble. Swim into the circle round him and stay there: the key then turns by itself, and it does not matter if you swim out for a while.'), end() { if (!free) ring.dispose(); key.visible = false; way.end(); },
    };
}

const NEED = 6, RISE = 42;
function lifts(stage, { run }) {
    const tank = tankOf(run), foes = spawnPuffers(2), way = gateway(tank, foes), list = []; let n = 0, t = 0, wait = 0.4, from = 0;
    const pop = (o, got) => { o.gone = true; scene.remove(o.m); bubbles(o.at, 22, { spread: 26, size: 3.4 }); if (got) { n++; tank.gate(n / NEED * 0.9); _playCollectGreen(); heal(4); sparkle(o.at, AIR, 16); const at = o.at.clone(), to = V(AQUA.gate); for (let i = 0; i < 12; i++) emit(GLOW, at.x, at.y, at.z, { vx: (to.x - at.x) / 1.1 + rnd(-20, 20), vy: (F + 90 - at.y) / 1.1 + rnd(-20, 20), vz: (to.z - at.z) / 1.1 + rnd(-20, 20), life: 1.1, s0: 9, s1: 4, color: AIR, glow: 1, a: 0.8 }); if (n >= NEED) { way.open(); banner('Up it goes!', 'All that air under the gate'); } } else playGlass(0.15); };
    /** Where one is met on its way up: the first that can still be reached. */
    const ahead = () => { let best = null, soon = Infinity; for (const o of list) { if (o.gone) continue; const d = o.at.distanceTo(plane.position), y = o.at.y + RISE * Math.min(6, d / 66); if (y < F + 540 && d < soon) { soon = d; best = _g.set(o.at.x, y, o.at.z); } } return best; };
    const drift = s => { t += s; for (const o of list) if (!o.gone) { o.t += s; const g = Math.min(1, o.t / 0.9); o.at.y += RISE * g * s; o.at.x = o.x + Math.sin(o.t * 1.1 + o.x) * 22; o.at.z = o.z + Math.cos(o.t * 0.9 + o.z) * 16; o.m.scale.set(30 + Math.sin(t * 4 + o.x), 30 - Math.sin(t * 4 + o.x), 30).multiplyScalar(g); if (o.at.y > F + AQUA.water - 22) pop(o, false); } };
    return {
        step(dt, s) {
            drift(s); foes.drift(s); way.step(s); if (way.over) return;
            if ((wait -= s) <= 0 && list.filter(o => !o.gone).length < 3) { const [x, y, z] = AQUA.springs[from++ % 3], m = M.bubble(); m.position.copy(V([x, y + 24, z])); scene.add(m); list.push({ m, at: m.position, x, z, t: 0, gone: false }); wait = 2.6; bubbles(m.position, 10, { spread: 16, size: 3 }); playNote(60 + from % 5 * 2, 0.4); }
            if (!state._playerDown) for (const o of list) if (!o.gone && o.at.distanceToSquared(plane.position) < 46 * 46) pop(o, true);
        },
        linger(dt, s) { drift(s); foes.drift(s); }, units: () => foes, fight: () => false, done: way.done, count: () => `${n}/${NEED}`, goal: () => (way.over ? tank.knight.at : ahead() ?? _g.copy(V(AQUA.springs[from % 3])).setY(F + 200)),
        note: () => (way.over ? 'The gate is up' : 'Swim into the big bubbles before they reach the surface. They rise in turn from the chest, the diver and the jug.'), end() { for (const o of list) if (!o.gone) pop(o, false); way.end(); },
    };
}

const HEARS = 320;
function nets(stage, { run }) {
    const tank = tankOf(run), { shoals, knight, idle } = tank, foes = spawnPuffers(1), queue = []; let spit = 5, over = 0, tried = 0;
    const left = () => shoals.filter(o => o.state === 'caught'), free = () => shoals.length - left().length, call = o => queue.includes(o), calling = () => { const o = closest(left().filter(q => !call(q))); return !!o && o.at.distanceTo(plane.position) < HEARS * 0.8; };
    const loose = o => { o.state = 'free'; queue.splice(queue.indexOf(o), 1); burst(o.at, 26, { color: [0.45, 0.72, 0.25], v: 130, s1: 16 }); sparkle(o.at, GOLD, 24); [0, 1, 2].forEach(i => setTimeout(() => playNote([67, 71, 74][i] + free() * 2, 0.7), i * 90)); heal(10); if (left().length) banner(free() === 1 ? 'They are out!' : 'And the next ones', 'They swim along with you'); };
    return {
        step(dt, s) {
            foes.drift(s); if (over) { over += s; return; }
            for (const o of left()) if (!call(o) && sonar.passes(o.at)) { if (sonar.r < HEARS) queue.push(o); else if (++tried === 2) banner('Too far away', 'Sir Swordtail cannot hear you from there. Use the sonar with [bomb] close to a net.'); }
            if (queue.length && !knight.busy) { const o = queue[0]; knight.charge(o.at, () => loose(o)); playNote(79, 0.8); }
            for (const o of queue) emit(RING, o.at.x, o.at.y, o.at.z, { life: 0.3, s0: 60, s1: 110, color: [0.3, 1, 0.85], glow: 1, a: 0.4 });
            if ((spit -= s) <= 0) { spit = 5.5; if (!state._playerDown) idle.spit(); }
            if (!left().length) { over = 0.01; playFanfare('small'); banner('All the fish are free', 'And they know where he is ticklish'); }
        },
        linger: (dt, s) => foes.drift(s), units: () => foes, fight: () => false, done: () => over > 1.8, count: () => `${free()}/3`, aimed: calling, goal: () => closest(left().filter(o => !call(o)))?.at ?? closest(left())?.at ?? null,
        note: () => (over ? 'Forty-two friends' : queue.length ? 'Sir Swordtail is sawing the net open. Wait a moment until the fish are free.' : calling() ? 'You are close enough. Use the sonar ([bomb]) now, and Sir Swordtail will cut the net.' : 'Swim up to the net of weed and use the sonar ([bomb]). That tells Sir Swordtail to cut the net.'), end() { for (const o of left()) o.state = 'free'; clear(foes); },
    };
}

// When the mission is over its steps are too, but not the life in the tank: behind the results Mr Pleco starts work
let flown = null;
onHook('frame', raw => { if (!flown?.done || state.isPaused) return; const s = Math.min(0.05, raw); tick(s); current.step(s); });

export default {
    map, build: buildAquarium, stages: { air, pearls, crab, bubbles: lifts, nets, boss: bossStage(run => { tankOf(run); }) },
    bosses: { pleco: { name: 'MR PLECO', title: 'he calls it cleaning', make: () => spawnPleco(current) } },
    step(dt, s, run) { flown = run; tick(s); tankOf(run).step(s); },
};
