/**
 * Who waits at the end of the deep: one of the two is drawn for a flight (toybox/draw.js).
 *
 *   spawnLady(deep)     Madame Lantern, an anglerfish out of a pram and a night lamp
 *        lights   four lights hang in the dark, one is hers. The sonar shows who is behind it; three rounds, and her lamp is out
 *        beam     blind with rage she comes after the submarine. The swan's searchlight dazzles her: she gapes, and there is her heart
 *        breath   she is the one who is afraid now: she draws in all the water there is, and her mouth stands open while she does
 *   spawnGlove(deep)    Professor Glove, a rubber glove with five arms
 *        fingers  each fingertip that is hit goes limp
 *        ears     his valve is on his back, and he always faces you: but the sonar hurts his ears
 *        rocket   the valve is off: he shoots about like a balloon
 * Both are { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js). Neither is killed: what is left of them goes to sleep.
 */
import { playBeamHum, playBossRoar, playGlass, playNote, playScreech, playWaterJet, _playToyGun } from '../../audio.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { damagePlayer } from '../../combat/collision.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene as world } from '../../core/scene.js';
import { GLOW, PUFF, RING, emit, sparkle } from '../../effects/particles.js';
import { clearWreck } from '../../entities/airUnits.js';
import { airUnits } from '../../entities/registry.js';
import { sonar } from '../../player/vehicles/sub.js';
import { plane } from '../../player/plane.js';
import { vehicle } from '../../player/vehicle.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { mount, nearest, phases, shaken } from '../phases.js';
import { aimPoint, makeUnit, ownShot, sees, shoot } from '../toys.js';
import { trigger } from '../triggers.js';
import { DEEP } from './deepMap.js';
import * as M from './deepModels.js';
import { TAU, V, burst, clamp01, ease, near, rnd } from './spaceKit.js';
import { bubbles, dress } from './waterKit.js';

const F = groundLevel, INK = [0.3, 0.2, 0.42], GOLD = [1, 0.82, 0.42], RED = [1, 0.3, 0.25], RUBBER = [0.95, 0.76, 0.25];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), LIMIT = 560;
const turnBy = (a, b, k) => { const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + Math.max(-k, Math.min(k, d)); }, toPlayer = g => Math.atan2(plane.position.x - g.position.x, plane.position.z - g.position.z);
const leave = u => { u.hp = 0; const i = airUnits.indexOf(u); if (i >= 0) airUnits.splice(i, 1); world.remove(u.group); };
const clang = at => burst(at, 3, { color: INK, v: 40, s1: 8 });
const inked = () => { ownShot('ink', { r: 5.4, make: M.ink }); ownShot('button', { r: 5.2, make: M.button }); };

// --- Madame Lantern ---------------------------------------------------------------------------------------------------------
const LAMP = 270, HEART = 760, LAST = 320, SPOTS = [[-250, 190, -170], [230, 230, 120], [-170, 150, 230], [120, 270, -240], [330, 160, -90], [-330, 250, 40]];
export function spawnLady(deep) {
    inked(); const { group, body, jaw, heart, lamp, wheels, lids, eyes } = M.lady(); dress(group); shapeOf(group); group.position.set(0, F + 210, -300); lamp.visible = false;
    let t = 0, rise = 0, wait = 150, gape = 0, charge = 0, round = 0, ringing = 0, dazed = 0, immune = 0, shine = 0, breath = 0, inhale = 0, bites = 0; const v = new THREE.Vector3(), decoys = [], goal = V(SPOTS[0]);
    const light = mount({ parent: body, mesh: M.nightLamp(), at: M.LADY.lamp, name: 'Light', hp: LAMP, color: '#ffd27a', radius: 34, labelY: 0 }); light.unit.resist = (n, w) => { n = w === 'bullet' ? n * 10 : n; const floor = LAMP * (2 - round) / 3; return rise < 1 ? 0 : Math.max(0, Math.min(n, light.unit.hp - floor)); };
    const seat = () => { group.updateMatrixWorld(true); light.seat(); };
    /** Everybody somewhere else: hers at spot `round`, the others where nobody is. */
    function shuffle() {
        for (const o of decoys.splice(0)) if (o.unit.hp > 0) leave(o.unit);
        const list = [...SPOTS].sort(() => Math.random() - 0.5); goal.copy(V(list[0])); ringing = 0;
        for (const at of list.slice(1, 4)) { const g = new THREE.Group(); g.add(M.decoy()); g.position.copy(V(at)); const home = g.position.clone(), k = rnd(0, 9); decoys.push({ at: g.position, unit: makeUnit({ group: g, name: 'Light', hp: 20, color: '#ffd27a', xp: 0, radius: 34, think() { g.position.set(home.x + Math.sin(t * 0.6 + k) * 34, home.y + Math.sin(t * 0.9 + k) * 20, home.z + Math.cos(t * 0.5 + k) * 34); } }) }); }
    }
    const spit = (n, toy = 'ink', fan = 0.16) => { _from.set(...M.LADY.mouth).applyMatrix4(body.matrixWorld); const at = aimPoint(_from, 0.7, 0.6); for (let i = 0; i < n; i++) shoot(_from, at, { toy, speed: 0.7, damage: 8, spread: 0.03, turn: (i - (n - 1) / 2) * fan }); bubbles(_from, 10, { spread: 16 }); _playToyGun('cork'); };
    const swimTo = (q, speed, dt) => { _v.subVectors(q, group.position); const d = _v.length(); _v.multiplyScalar(Math.min(speed, d * 0.03) / Math.max(1, d)); v.lerp(_v, 1 - Math.pow(0.96, dt)); group.position.addScaledVector(v, dt); group.position.x = Math.max(-LIMIT, Math.min(LIMIT, group.position.x)); group.position.z = Math.max(-LIMIT, Math.min(LIMIT - 60, group.position.z)); group.position.y = Math.max(F + 130, Math.min(F + 440, group.position.y)); return d; };
    const beam = trigger({ at: V(DEEP.switch), r: 46, by: 'both', label: 'switch', onSet() { shine = 15; deep.eye.beam(true); banner('Searchlight on!', 'It shines across the open water. Swim so that she follows you through the beam.'); } });
    const unit = makeUnit({ group, name: 'Madame Lantern', hp: HEART, color: '#ffc85a', xp: 400, boss: true, radius: 96, resist: n => { const got = fight.take(n); if (!got) clang(group.position); if (fight.index > 0 && open()) hurt.add(n); return got; }, think(au, dt) {
        const s = dt / TARGET_FPS, i = fight.index; t += s; ringing = Math.max(0, ringing - s); immune = Math.max(0, immune - s);
        body.position.y = Math.sin(t * 1.2) * 5; for (const w of wheels) w.rotation.x += s * (0.6 + v.length() * 2);
        if (rise < 1) { rise = Math.min(1, rise + s / 2.4); group.position.y = F + 60 + 150 * ease(rise); group.rotation.y = toPlayer(group); jaw.rotation.x = 0.7 * Math.sin(rise * Math.PI); if (rise >= 1) { shuffle(); playBossRoar(); } seat(); return; }
        const face = toPlayer(group), off = Math.abs(turnBy(group.rotation.y, face, 9) - group.rotation.y);
        if (i === 0) { swimTo(_w.copy(goal).addScaledVector(_from.set(-Math.sin(group.rotation.y), -0.9, -Math.cos(group.rotation.y)), 128), 2.2, dt); group.rotation.y = turnBy(group.rotation.y, face, 0.014 * dt); if (sonar.passes(light.at)) { ringing = 5; playScreech('squid'); }
            for (const o of decoys) if (o.unit.hp > 0) glow(o.at, 1); if (light.alive) glow(light.at, 1); if (ringing) emit(RING, light.at.x, light.at.y, light.at.z, { life: 0.3, s0: 60, s1: 110, color: [0.3, 1, 0.85], glow: 1, a: 0.5 });
            for (const o of decoys) if (o.unit.hp <= 0 && !o.over) { o.over = true; burst(o.at, 26, { color: INK, v: 100, s1: 26 }); playGlass(0.5); for (let k = -1; k <= 1; k++) shoot(o.at, plane.position, { toy: 'ink', speed: 0.6, damage: 7, turn: k * 0.3 }); banner('Nobody there!', 'Only an empty lamp. The sonar shows who hides behind them'); }
            if (light.unit.hp <= LAMP * (2 - round) / 3 + 0.01) { round++; playGlass(0.8); sparkle(light.at, GOLD, 40); burst(light.at, 20, { color: GOLD, v: 110, glow: 1, s0: 4, s1: 2 }); if (round < 3) { shuffle(); banner('A hit!', 'And everybody changes places'); } } }
        else if (dazed > 0) { dazed -= s; v.multiplyScalar(Math.pow(0.93, dt)); group.position.addScaledVector(v, dt); group.rotation.y += Math.sin(t * 9) * 0.012 * dt; if (dazed <= 0) { immune = 5; spit(5, 'button', 0.2); } }
        else if (i === 1) { const d = swimTo(_w.copy(plane.position), state._playerDown ? 0 : 0.7, dt); group.rotation.y = turnBy(group.rotation.y, face, 0.03 * dt); snap(d); if (deep.eye.inBeam(group.position, 95) && !immune) { dazed = 6.5; playBossRoar(); banner('She is dazzled!', 'Her heart is a button: FIRE!'); burst(group.position, 24, { color: GOLD, v: 90, glow: 1 }); } }
        else { breath += s; const k = breath % 6.4; inhale = near(inhale, k > 1.2 && k < 4.6 && !state._playerDown ? 1 : 0, 0.05 * dt); swimTo(_w.set(Math.sin(t * 0.25) * 230, F + 230 + 40 * Math.sin(t * 0.5), Math.cos(t * 0.25) * 200 + 20), 0.9, dt); group.rotation.y = turnBy(group.rotation.y, face, 0.035 * dt); if (k > 1.2 && k - s <= 1.2) { playWaterJet(3, 0.8); playBeamHum(2.6, 0.7); }
            if (inhale > 0.1) { _from.set(...M.LADY.mouth).applyMatrix4(body.matrixWorld); _v.subVectors(_from, plane.position); const d = _v.length(); if (vehicle() && d < 420 && d > 30) plane.position.addScaledVector(_v, 0.62 * inhale * dt * (1 - d / 560) / d); for (let q = 0; q < 3; q++) { const a = rnd(0, TAU), r = rnd(60, 190); _w.set(Math.sin(a) * r, Math.cos(a) * r, rnd(130, 330)).applyMatrix4(body.matrixWorld); _v.subVectors(_from, _w); emit(PUFF, _w.x, _w.y, _w.z, { vx: _v.x, vy: _v.y, vz: _v.z, life: 0.9, s0: 4, s1: 1, color: [0.8, 0.95, 1], a: 0.5, glow: 0.5 }); } snap(d); }
            else if (k > 4.8 && k - s <= 4.8) spit(7, 'button', 0.17); }
        if (charge > 0) { charge -= s; if (charge <= 0) spit(i === 0 ? 2 : 3); } else if ((i === 0 || i === 1 && dazed <= 0) && (wait -= dt) <= 0) { if (sees(group.position, 460)) { charge = 0.7; wait = i ? 210 : 230; } else wait = 25; }
        gape = near(gape, open() ? 1 : charge > 0 ? 0.55 : 0.05, 0.05 * dt); jaw.rotation.x = 0.62 * gape; heart.visible = gape > 0.35; heart.scale.setScalar(1 + 0.1 * Math.sin(t * 8)); lids.forEach(l => { l.rotation.x = near(l.rotation.x, dazed > 0 || i === 2 ? -1.3 : -0.55, 0.06 * dt); }); for (const e of eyes) e.material.emissiveIntensity = i ? 2 : 0.6;
        if (i > 0 && off < 1.4 && !deep.lit(group.position, 420)) { _w.set(0, 40, 70).applyMatrix4(body.matrixWorld); deep.eyes(_w, 40, 24, 0.7); }
        if (shine > 0 && (shine -= s) <= 0) { deep.eye.beam(false); if (i === 1 && dazed <= 0) banner('The searchlight has gone out', 'Switch it on again'); }
        deep.lamp(light.at, i === 0 && light.alive ? 0.7 : dazed > 0 ? 0.5 : 0); seat();
    } });
    const glow = (at, k) => { emit(GLOW, at.x, at.y, at.z, { life: 0.06, s0: 40 * k, s1: 84 * k, color: GOLD, glow: 1, a: 0.7 }); }, open = () => (fight.index === 1 ? dazed > 0 : fight.index === 2 && inhale > 0.3);
    const snap = d => { if (d > 104 || state._playerDown || immune > 0) return; damagePlayer(16, group.position); bites++; immune = 2.4; _v.subVectors(plane.position, group.position).setLength(1); if (vehicle()) vehicle().velocity.addScaledVector(_v, 3); burst(plane.position, 16, { color: [0.8, 0.95, 1], v: 80 }); playScreech('gull'); };
    const hurt = shaken([{ at: group.position, get alive() { return unit.hp > 0 && open(); }, get unit() { return unit; } }], 0.35);
    const fight = phases(() => unit.hp, [
        { note: () => (rise < 1 ? 'Something is coming up…' : ringing ? 'THERE she is: shoot that lamp!' : tr`There are four lights, and only one is Madame Lantern's. Use the sonar ([bomb]) to see which, then shoot at it (${3 - round} left).`), done: () => round >= 3, aim: () => (ringing || rise < 1 ? light.at : nearest([...decoys.map(o => ({ at: o.at, alive: o.unit.hp > 0 })), light])?.at ?? light.at) },
        { title: 'Her light is out', sub: 'Madame Lantern is coming for your lamp. Swim to the swan and switch its searchlight on.', floor: LAST, open: () => dazed > 0, enter() { for (const o of decoys.splice(0)) if (o.unit.hp > 0) leave(o.unit); leave(light.unit); deep.dim(0.45); playBossRoar(); wait = 120; }, step(dt) { if (shine <= 0 && !beam.armed && dazed <= 0) beam.arm(); beam.step(dt); }, trigger: () => (beam.armed ? { at: beam.at, by: 'fly' } : null), note: () => (dazed > 0 ? 'Her mouth is open: shoot the red heart!' : beam.armed ? 'Switch the swan\'s searchlight on: swim through the switch beside it, or shoot at it.' : tr`Madame Lantern follows you. Swim across the beam of the searchlight, so that it dazzles her (${Math.ceil(shine)} s).`), aim: () => (dazed > 0 ? _w.set(...M.LADY.heart).applyMatrix4(body.matrixWorld) : beam.armed ? beam.at : _w.copy(V(DEEP.beam)).setY(F + 170)) },
        { title: 'She is afraid of the dark', sub: 'She breathes in and draws in everything around her. Keep away from her mouth, and shoot into it.', floor: 0, open: () => inhale > 0.3, enter() { beam.rest(); dazed = 0; if (shine > 0) { shine = 0; deep.eye.beam(false); } deep.dim(0.7); breath = 0; playScreech('squid'); }, note: () => (inhale > 0.3 ? 'She breathes in: full astern, and FIRE!' : 'Her mouth is shut. Wait until she opens it, then shoot inside.'), aim: () => _w.set(...M.LADY.heart).applyMatrix4(body.matrixWorld) },
    ]);
    seat();
    return { unit, fight, light, decoys, beam, open, round: () => round, dazed: () => dazed, bites: () => bites, shine: () => shine, tick(dt) { if (unit.hp > 0) { hurt.step(); fight.step(dt); } },
        end() { beam.dispose(); deep.eye.beam(false); deep.dim(0); deep.more(1); deep.all(true); for (const o of decoys.splice(0)) if (o.unit.hp > 0) leave(o.unit); if (light.alive) leave(light.unit);
            // Nobody dies down here: somebody gives her a night lamp, and she falls asleep
            const m = M.lady(); clearWreck(unit); dress(m.group); m.group.position.copy(group.position); m.group.rotation.y = group.rotation.y; for (const l of m.lids) l.rotation.x = 0.75; m.heart.visible = false; world.add(m.group); deep.lamp(_w.set(...M.LADY.lamp).applyEuler(m.group.rotation).add(group.position), 1); deep.sleeper = s => { m.group.position.y = near(m.group.position.y, F + 95, 24 * s); m.body.rotation.z = Math.sin(t += s) * 0.03; deep.lamp(_w.set(...M.LADY.lamp).applyEuler(m.group.rotation).add(m.group.position), 1); if (Math.random() < s * 2) bubbles(_w, 1, { size: 3 }); };
            banner('She was only afraid of the dark', 'And now she has a night lamp of her own'); playNote(72); playNote(76, 0.7); },
        maxHp: HEART + LAMP, hp: () => Math.max(0, unit.hp) + Math.max(0, light.unit.hp), angry: () => fight.index > 0 };
}

// --- Professor Glove ---------------------------------------------------------------------------------------------------------
const TIP = 75, VALVE = 400, FLIGHT = 200;
export function spawnGlove(deep) {
    inked(); const { group, monocle, valve, fingers } = M.glove(), G = M.GLOVE; group.scale.setScalar(1.25); dress(group); shapeOf(group); group.position.set(0, F + 90, -300);
    let t = 0, rise = 0, wait = 160, lash = -1, reach = 0, stun = 0, deaf = 0, path = 0, puff = 0, warned = 0; const v = new THREE.Vector3(), limp = fingers.map(() => 0), dir = new THREE.Vector3(), q = new THREE.Quaternion(), tail = new THREE.Vector3();
    const tips = fingers.map((f, i) => mount({ parent: f[G.joints - 1], mesh: tip(), at: [0, 0, 17], name: 'Fingertip', hp: TIP, color: '#ffe08a', radius: 26, labelY: 30, scale: 1.1, open: () => rise >= 1 && i >= 0 }));
    function tip() { return M.ink().clone(); }
    for (const o of tips) { o.unit.group.children.forEach(m => { if (m.isMesh) { m.scale.setScalar(11); m.material = m.material.clone(); m.material.color.set(0xffffff); m.material.emissive.set(0xa03020); } }); }
    const seat = () => { group.updateMatrixWorld(true); for (const o of tips) o.seat(); };
    /** Fingers as ropes: out from the palm, waving; the one that lashes goes for the submarine; the limp ones hang. */
    function wave(s) {
        fingers.forEach((links, f) => { const a = (f - 2) * 0.62, alive = tips[f].alive; limp[f] = near(limp[f], alive && fight.index < 1 ? 0 : 1, 0.6 * s); const L = limp[f], lashK = lash === f ? reach : 0;
            tail.set(Math.sin(a) * 58, -Math.cos(a) * 58, 6); for (let k = 0; k < links.length; k++) {
                const w = Math.sin(t * 2.2 - k * 0.7 + f * 1.3) * 0.34, e = Math.cos(t * 1.7 - k * 0.6 + f) * 0.3; dir.set(Math.sin(a * 1.5 + w), -Math.cos(a * 1.5 + w) * 0.5 + 0.1 * k, 0.5 + e); dir.lerp(_v.set(Math.sin(a) * 0.4, -1, 0.1 * Math.sin(t + k)), L); if (lashK) { _v.copy(plane.position); group.worldToLocal(_v).sub(tail).normalize(); dir.lerp(_v, lashK * 0.85); } dir.normalize();
                const m = links[k]; m.position.copy(tail).addScaledVector(dir, G.joint / 2); m.quaternion.copy(q.setFromUnitVectors(_w.set(0, 0, 1), dir)); m.scale.setScalar(1 - 0.35 * L); tail.addScaledVector(dir, G.joint * (1 + 0.35 * lashK) * (1 - 0.2 * L)); } });
    }
    const unit = makeUnit({ group, name: 'Professor Glove', hp: VALVE, color: '#f0c23a', xp: 400, boss: true, radius: 84, resist: n => {
        if (fight.index === 0) share.add(n); if (fight.index === 1) { _v.subVectors(plane.position, group.position).setY(0).normalize(); const back = -(_v.x * Math.sin(group.rotation.y) + _v.z * Math.cos(group.rotation.y)); if (back < -0.2) { clang(group.position); if (++warned === 6) banner('Rubber!', 'It bounces off. His valve is on his back: use the sonar ([bomb]), and swim round behind him.'); return 0; } } return fight.take(n);
    }, think(au, dt) {
        const s = dt / TARGET_FPS, i = fight.index; t += s; stun = Math.max(0, stun - s); deaf = Math.max(0, deaf - s);
        if (rise < 1) { rise = Math.min(1, rise + s / 2.4); group.position.y = F + 90 + 170 * ease(rise); group.rotation.y = toPlayer(group); wave(s); seat(); if (rise >= 1) playBossRoar(); return; }
        if (sonar.passes(group.position) && !deaf && i === 1) { stun = 11; deaf = 12; playScreech('squid'); banner('His poor ears!', 'He cannot turn now. Swim round behind him.'); burst(group.position, 16, { color: [0.4, 1, 0.9], v: 80, glow: 1 }); }
        if (i === 2) { rocket(s, dt); wave(s); seat(); return; }
        _w.set(Math.sin(t * 0.22) * 190, F + 250 + 30 * Math.sin(t * 0.6), Math.cos(t * 0.17) * 170); if (!stun) { _v.subVectors(_w, group.position); const d = _v.length(); _v.multiplyScalar(Math.min(0.6, d * 0.02) / Math.max(1, d)); v.lerp(_v, 0.04 * dt); group.position.addScaledVector(v, dt); group.rotation.y = turnBy(group.rotation.y, toPlayer(group), (i ? 0.034 : 0.022) * dt); } group.rotation.z = stun ? Math.sin(t * 14) * 0.08 : Math.sin(t * 0.8) * 0.06; monocle.position.y = 14 - (stun ? 26 * clamp01(stun) : 0);
        if (i === 0) { if (lash >= 0) { reach = near(reach, wait > 0 ? 1 : 0, 0.028 * dt); wait -= dt; if (reach > 0.85 && tips[lash].alive && tips[lash].at.distanceTo(plane.position) < 40 && !state._playerDown) { damagePlayer(10, group.position); bubbles(plane.position, 12); wait = 0; } if (wait <= 0 && reach < 0.05) { lash = -1; wait = 100; } } else if ((wait -= dt) <= 0) { const o = nearest(tips); if (o && sees(group.position, 330)) { lash = tips.indexOf(o); wait = 85; } else if (sees(group.position, 460)) { squirt(3); wait = between(130); } else wait = 25; } }
        else if (!stun && (wait -= dt) <= 0) { if (sees(group.position, 460)) { squirt(++puff % 3 ? 3 : 8); wait = between(120); } else wait = 25; }
        wave(s); seat(); if (!deep.lit(group.position, 420)) { _w.set(0, 17, 60).applyMatrix4(group.matrixWorld); deep.eyes(_w, 26, 17, 0.6); }
    } });
    /** Ink out of the cuff on top of him. */
    const squirt = n => { _from.set(0, 112, 10).applyMatrix4(group.matrixWorld); const at = aimPoint(_from, 0.7, 0.6); for (let k = 0; k < n; k++) shoot(_from, at, { toy: 'ink', speed: 0.7, damage: 7, spread: 0.03, turn: (k - (n - 1) / 2) * 0.17 }); burst(_from, 12, { color: INK, v: 50, s1: 18 }); _playToyGun('cork'); };
    function rocket(s, dt) {
        path += s; const a = path * 0.9, r = 230 + 90 * Math.sin(path * 1.7); _w.set(Math.sin(a) * r, F + 240 + 110 * Math.sin(path * 1.3), Math.cos(a) * r * 0.9); _v.subVectors(_w, group.position); group.position.lerp(_w, Math.min(1, 2.2 * s)); group.rotation.set(Math.sin(path * 4) * 0.6, Math.atan2(_v.x, _v.z), path * 5); group.scale.setScalar(1.25 * (0.62 + 0.38 * unit.hp / FLIGHT)); _from.set(0, 14, -56).applyMatrix4(group.matrixWorld); bubbles(_from, Math.random() < 30 * s ? 3 : 1, { size: 3, spread: 12 });
        if ((wait -= dt) <= 0 && !state._playerDown) { shoot(group.position, plane.position, { toy: 'ink', speed: 0.65, damage: 7, spread: 0.05 }); wait = between(80); }
    }
    const share = shaken(tips, 0.3), hurt = shaken([{ at: group.position, get alive() { return unit.hp > 0 && fight.index > 0; }, get unit() { return unit; } }], 0);
    const left = () => tips.filter(o => o.alive).length;
    const fight = phases(() => unit.hp, [
        { note: () => (rise < 1 ? 'Something is coming up…' : tr`Shoot at the glowing fingertips of Professor Glove until they go out (${left()} left).`), done: () => rise >= 1 && !left(), aim: () => nearest(tips)?.at ?? group.position },
        { title: 'He turns nothing but his front to you', sub: 'His weak spot is the valve on his back. The sonar hurts his ears: use it ([bomb]), and swim round behind him while he covers them.', floor: FLIGHT, enter() { lash = -1; wait = 140; playBossRoar(); }, note: () => (stun ? 'He covers his ears: round to his back, and FIRE!' : deaf ? 'The valve is on his back. Swim round behind him and shoot at it.' : 'Use the sonar ([bomb]). It hurts his ears, and while he covers them he cannot turn.'), aim: () => _w.set(0, 14, -58).applyMatrix4(group.matrixWorld) },
        { title: 'Pffffffft!', sub: 'The valve is off, and the escaping air blows him about. Follow him and shoot until he sinks.', floor: 0, enter() { valve.visible = false; path = Math.atan2(group.position.x, group.position.z) / 0.9; wait = 80; playWaterJet(3, 1); burst(group.position, 40, { color: RUBBER, v: 150 }); }, note: 'He is losing air: FIRE!', aim: () => group.position },
    ]);
    wave(0); seat();
    return { unit, fight, tips, stun: () => stun, tick(dt) { if (unit.hp > 0) { share.step(); hurt.step(); fight.step(dt); } },
        end() { for (const o of tips) if (o.alive) leave(o.unit); deep.dim(0); deep.more(1); deep.all(true); burst(group.position, 40, { color: RED, v: 150 });
            const m = M.glove(), b = M.bow(); clearWreck(unit); m.group.add(b); b.position.set(0, 72, 40); b.scale.setScalar(1.6); m.valve.visible = false; dress(m.group); m.fingers.forEach((links, f) => links.forEach((o, k) => { const a = (f - 2) * 0.5; o.position.set(Math.sin(a) * (58 + k * 22), -Math.cos(a) * (58 + k * 22), 10 * Math.sin(k)); o.rotation.set(Math.PI / 2, 0, 0); o.scale.setScalar(0.7); })); m.group.position.copy(group.position); m.group.rotation.y = toPlayer(group); m.group.scale.setScalar(0.85); world.add(m.group); let w = 0; deep.sleeper = s => { w += s; m.group.position.y = near(m.group.position.y, F + 150, 30 * s); m.group.rotation.z = Math.sin(w * 1.4) * 0.1; };
            banner('He only wanted to shake hands', 'With a bow on he is quite presentable'); playNote(72); playNote(79, 0.7); },
        maxHp: VALVE + 5 * TIP, hp: () => Math.max(0, unit.hp) + tips.reduce((n, o) => n + Math.max(0, o.unit.hp), 0), angry: () => fight.index > 0 };
}
