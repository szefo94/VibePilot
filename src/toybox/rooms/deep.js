/**
 * The deep, a Toybox place in files of its own (toybox/rooms.js), all of it in the submarine: dark water, a lamp, a sonar.
 *   home     three lost toys sit somewhere in the dark. A ping shows them; each that is brought to the diving bell lights a street lamp
 *   shy      (additional) keep the lamp on the fish that have forgotten how to glow
 *   pearl    (additional) take the pearl to the clam, which snaps shut again and again
 *   seek     (additional, toybox/tasks.js) the bottle post
 *   wreck    cut the weed off the swan's paddle wheel, swim through it till the searchlight burns
 *   boss     Madame Lantern or Professor Glove (deepBosses.js)
 * It is a ghost train for children: whatever looks out of the dark turns out to be an old coat, and nobody is killed.
 * deepLook.js draws the place, deepModels.js has what moves in it, deepPlay.js the light and the morays, waterKit.js is the water.
 */
import { playFanfare, playGlass, playNote } from '../../audio.js';
import { TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, emit, sparkle } from '../../effects/particles.js';
import { sonar } from '../../player/vehicles/sub.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { makeUnit } from '../toys.js';
import { cargo, trigger } from '../triggers.js';
import { spawnGlove, spawnLady } from './deepBosses.js';
import { buildDeep } from './deepLook.js';
import { DEEP, DEEP_MAP as map } from './deepMap.js';
import * as M from './deepModels.js';
import { createDeep, spawnEels } from './deepPlay.js';
import { V, bossStage, burst, clear, near, nearest } from './spaceKit.js';
import { bubbles, dress, sunk, tick } from './waterKit.js';

let current = null;
const deepOf = run => { sonar.means = 'Sonar: finds the lost toys. Try it on the boss, too'; return (current = run.room.deep ??= createDeep(scene)); };
const PINGED = [0.35, 1, 0.85], SHOWN = 14; // seconds a ping lasts on the pointer
const own = mesh => { dress(mesh); mesh.material = sunk(mesh.material.clone()); return mesh; };
/** The one of `list` ({ at }) nearest to the submarine, or null. */
const closest = list => list.reduce((a, b) => (a && a.at.distanceToSquared(plane.position) <= b.at.distanceToSquared(plane.position) ? a : b), null);

const NAMES = ['The bath duck', 'The tin robot', 'The rag bear'], SOBS = [[79, 76], [67, 64], [59, 56]];
function home(stage, { run }) {
    const deep = deepOf(run), lost = DEEP.lost.map((at, i) => ({ i, shown: 0, sob: i, c: cargo(own(M.LOST[i]()), V(at)), get at() { return this.c.at; } })), eels = spawnEels(deep, 3); let n = 0, t = 0, idle = 0, rang = false, faint = 0;
    const held = () => lost.find(o => o.c.held), left = () => lost.filter(o => !o.c.placed), door = trigger({ at: V(DEEP.door), r: 56, label: 'diving bell', onSet() {
        const o = held(); if (!o) return; o.c.place(V([DEEP.bell[0] + (n - 1) * 34, 108, DEEP.bell[1] - 78]), Math.PI); o.c.mesh.scale.setScalar(0.8); deep.on(o.i); deep.more(0.16); n++; idle = 0; banner(tr`${tr(NAMES[o.i])} is safe`, n < 3 ? 'And a lamp has come on out there' : 'All three are home. How bright it is!');
    } });
    return {
        step(dt, s) {
            t += s; idle += s;
            if (!held()) { if (door.armed) door.rest(); for (const o of lost) if (o.c.step(t)) { banner(NAMES[o.i], 'Take it home, to the diving bell'); break; } } else { for (const o of lost) o.c.step(t); if (held() && !door.armed) door.arm(); door.step(dt); }
            // A ring that has found nobody still brings back an echo: which way to swim
            faint = Math.max(0, faint - s); if (rang && !sonar.running && !held() && !left().some(o => o.shown)) { closest(left()).shown = 7; faint = 7; } rang = sonar.running;
            for (const o of left()) { if (o.c.held) continue; if (deep.seen(o.at)) { o.shown = SHOWN; idle = faint = 0; playNote(SOBS[o.i][0], 0.7); } o.shown = Math.max(0, o.shown - s); if (o.shown) emit(GLOW, o.at.x, o.at.y, o.at.z, { life: 0.08, s0: 46 + 20 * Math.sin(t * 6), s1: 66, color: PINGED, glow: 1, a: 0.5 }); const d = o.at.distanceTo(plane.position); if ((o.sob -= s) <= 0 && d < 420) { o.sob = 2.6; const k = (1 - d / 420) ** 1.5; playNote(SOBS[o.i][0], 0.5 * k); setTimeout(() => playNote(SOBS[o.i][1], 0.45 * k), 260); } }
        },
        units: () => eels, done: () => n === 3, count: () => `${n}/3`, fight: () => false, goal: () => (held() ? door.at : closest(idle > 40 ? left() : left().filter(o => o.shown))?.at ?? null),
        note: () => (held() ? 'You have found one! Take it to the diving bell, where the lamps are on.' : faint ? 'The sonar has caught a faint echo. Swim that way and use the sonar again with [bomb].' : left().some(o => o.shown) ? 'The sonar has found a toy. Follow the arrow to it.' : idle > 40 ? 'The toy is near. Swim where the arrow points.' : idle > 9 ? 'There is nobody near. Swim on and use the sonar ([bomb]) again.' : 'Somebody is crying in the dark. Use the sonar ([bomb]) to find out where.'),
        end() { door.dispose(); clear(eels); deep.more(0.1); },
    };
}

function shy(stage, { run }) {
    const deep = deepOf(run), fish = DEEP.shy.map((at, i) => { const m = own(M.shyFish(i)); m.position.copy(V(at)); m.scale.setScalar(1.3); scene.add(m); return { m, at: m.position, home: V(at), k: 0, on: false, a: i * 2, i }; }), eels = spawnEels(deep, 2); let t = 0;
    const left = () => fish.filter(o => !o.on), swim = s => { t += s; for (const o of fish) { o.a += s * (o.on ? 0.7 : 0.35); const r = o.on ? 70 : 30, x = o.home.x + Math.sin(o.a) * r, z = o.home.z + Math.cos(o.a) * r; o.m.rotation.y = Math.atan2(x - o.at.x, z - o.at.z) + Math.sin(t * 9 + o.i) * 0.12; o.at.set(x, o.home.y + Math.sin(t + o.i) * 12, z); o.m.material.emissiveIntensity = o.on ? 1 : 0.05 + o.k * 0.8; if (o.on) emit(GLOW, o.at.x, o.at.y, o.at.z, { life: 0.06, s0: 46, s1: 60, color: o.m.material.emissive.toArray(), glow: 1, a: 0.5 }); } };
    return {
        step(dt, s) { swim(s); for (const o of left()) { const lit = deep.lit(o.at, 290); o.k = Math.max(0, Math.min(1, o.k + (lit ? s / 0.9 : -s / 6))); if (lit && Math.random() < s * 14) sparkle(o.at, o.m.material.emissive.toArray(), 1); if (o.k >= 1) { o.on = true; deep.more(0.04); playNote([67, 71, 74, 79][fish.length - 1 - left().length]); burst(o.at, 18, { color: o.m.material.emissive.toArray(), v: 70, glow: 1 }); } } },
        linger(dt, s) { swim(s); }, units: () => eels, fight: () => false, done: () => !left().length, count: () => `${fish.length - left().length}/${fish.length}`, gaze: true, goal: () => closest(left())?.at ?? null, note: () => (left().some(o => o.k > 0) ? 'The fish is beginning to glow. Keep your lamp on it a little longer.' : 'Turn your lamp on the fish and hold it there until the fish glows by itself.'), end() { clear(eels); },
    };
}

function pearl(stage, { run }) {
    const deep = deepOf(run), { group, lid } = M.clam(); dress(group); group.position.copy(V([DEEP.clam[0], 0, DEEP.clam[1]])); group.rotation.y = 0.4; scene.add(group); const it = cargo(own(M.pearl()), V(DEEP.pearl)), eels = spawnEels(deep, 2), mouth = V([DEEP.clam[0], 54, DEEP.clam[1]]); let t = 0, open = 0, done = 0, told = false;
    const gape = s => { t += s; const want = done ? 1 : t % 4.4 < 2.6 ? 1 : 0, was = open; open = near(open, want, (want ? 1.6 : 5) * s); lid.rotation.x = -1.05 * open - 0.04; if (was > 0.1 && open <= 0.1) { playGlass(0.25); bubbles(mouth, 8, { spread: 20 }); } if (done) emit(GLOW, mouth.x, mouth.y - 14, mouth.z, { life: 0.06, s0: 40, s1: 60, color: [1, 0.85, 0.95], glow: 1, a: 0.6 }); };
    return {
        step(dt, s) { gape(s); if (done) { done += s; return; } if (it.step(t)) banner('The pearl', 'Now take it to the clam, and slip it in while the clam is open.');
            if (!it.held || state._playerDown) return; const d = plane.position.distanceTo(mouth); if (d > 48) { told = false; return; } if (open > 0.55) { it.place(mouth.clone().setY(mouth.y - 20)); done = 0.01; deep.more(0.1); playFanfare('small'); banner('It smiles!', 'As far as a clam can'); } else if (!told) { told = true; playGlass(0.4); banner('Shut!', 'Wait until it opens'); } },
        linger(dt, s) { gape(s); }, units: () => eels, fight: () => false, done: () => done > 1.4, count: () => (done ? '1/1' : '0/1'), goal: () => (it.held ? mouth : it.at), note: () => (it.held ? open > 0.55 ? 'The clam is open. Swim in and put the pearl inside.' : 'The clam is shut. Wait beside it until it opens.' : 'The pearl has rolled off to the wreck. Swim there and pick it up.'), end() { clear(eels); },
    };
}

const SPINS = 3;
function wreck(stage, { run }) {
    const deep = deepOf(run), knots = DEEP.knots.map((at, i) => { const group = new THREE.Group(), m = dress(M.knot()); group.add(m); group.position.copy(V(at)); let t = i; return makeUnit({ group, name: 'Weed', hp: 45, color: '#8fd05a', radius: 28, labelY: 34, think(au, dt) { t += dt / TARGET_FPS; m.rotation.set(Math.sin(t) * 0.12, Math.sin(t * 0.6) * 0.3, 0); m.scale.setScalar(1.1 + 0.05 * Math.sin(t * 2)); } }); }), eels = spawnEels(deep, 2); let turns = 0, over = 0, told = false; const cut = () => knots.filter(u => u.hp > 0);
    const hub = trigger({ at: deep.wheel.at.clone(), r: 50, label: 'paddle wheel', onSet() { turns++; deep.wheel.spin(); deep.eye.power(turns / SPINS); deep.more(0.05); playNote([60, 64, 67][turns - 1]); bubbles(deep.wheel.at, 24, { spread: 40, size: 3 }); if (turns < SPINS) hub.arm(); else { over = 0.01; deep.eye.beam(true); playFanfare('small'); banner('Let there be light!', 'And what was that, there, in the beam?'); } } });
    return {
        step(dt, s) { if (over) { over += s; return; } if (!cut().length) { if (!told) { told = true; hub.arm(); banner('The wheel is free', 'Swim through the wheel, there and back, until the lamp burns.'); } hub.step(dt); } },
        units: () => [...cut(), ...eels.filter(u => u.hp > 0)], fight: () => cut().length > 0, done: () => over > 2.4, count: () => (told ? `${turns}/${SPINS}` : `${3 - cut().length}/3`), goal: () => (cut().length ? nearest(cut()) : hub.at), note: () => (over ? 'It shines!' : cut().length ? tr`Weed is blocking the paddle wheel. Shoot it off (${cut().length} left).` : tr`Swim through the paddle wheel to turn it (${SPINS - turns} more times).`),
        end() { hub.dispose(); clear(knots); clear(eels); deep.eye.beam(false); deep.eye.power(1); },
    };
}

export default {
    map, build: buildDeep, stages: { home, shy, pearl, wreck, boss: bossStage(run => { deepOf(run); }) },
    bosses: { lantern: { name: 'MADAME LANTERN', title: 'she leaves the light on for you', make: () => spawnLady(current) }, glove: { name: 'PROFESSOR GLOVE', title: 'five fingers and a monocle', make: () => spawnGlove(current) } },
    step(dt, s, run) { tick(s); const deep = deepOf(run); deep.step(s); deep.sleeper?.(s); },
};
