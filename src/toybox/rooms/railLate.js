/**
 * The Late One: a black express without a driver, who has been trying to make up the same delay for years. He has a face at either
 * end, so he never needs to turn. Nobody shoots at him; he is worn out by the railway itself, in three phases (phases.js):
 *   chase     he sits on our tail. Points thrown behind us send him into a siding; at the end of each he loses a plate of his armour.
 *             There are three, and none works twice
 *   headon    now he comes the other way, on the same track. Out of his way into a passing loop, and the far points against him: he
 *             goes under the water crane on the other track, and cools down. Twice
 *   runaway   the water has got into his brakes. He runs round the outer ring, and the old line leads to a viaduct without its middle.
 *             Overtake him on the inner ring, get out in front of him, let him come up gently and couple; then sand, and the brakes
 *
 *   createLate(room)      → { m, train, v, step(dt) }: from the first second he goes round outside
 *   spawnLate(room)       → what bosses.js asks of a boss
 */
import { _playKillConfirm, _playTrain, playBossRoar } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { PUFF, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { PULL } from '../../player/vehicles/railDrive.js';
import { ENGINE, rig, seat } from '../../player/vehicles/train.js';
import { createTrain, gap, look } from '../../sim/rails.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { makeUnit } from '../toys.js';
import { DEAD_ENDS, LOOPS } from './railwayMap.js';
import * as M from './railModels.js';
import { chase, clear, isTrack, mend, sparks, steam, toward } from './railPlay.js';

export const LONG = 106, PACE = Object.freeze({ lap: 2.5, join: 5.6, chase: 4.8, far: 7.5, headon: 3.3, out: 3.4, laps: 3.2, faster: 0.12, push: 3.7, tow: 4.4 }), WANT = Object.freeze({ plain: 200, asleep: 250, lunge: 70 }), LUNGE = Object.freeze({ every: 400, warn: 45, lasts: 100 });
export const LURK = 560, GENTLE = 0.9, STOPS = Object.freeze({ flat: 2.7, bare: 0.0075, sand: 0.0135 });
const F = groundLevel, SOOT = [0.2, 0.19, 0.21], _p = {}, _q = {}, _a = new THREE.Vector3(), HEAD = { x: 0, y: 0, z: 0 };

export function createLate(room) {
    const m = M.late(), train = createTrain(room.net, { track: 'o1', s: 700, dir: 1, length: LONG }); scene.add(m.root); let puff = 0, sway = 0, t = 0;
    const me = {
        m, train, v: PACE.lap, laps: 0, act: null, mood: 0.1, shut: 0.35, back: false, glad: false, coupled: false,
        /** He goes on by himself, whoever thinks for him (`act`) or nobody. */
        step(dt) {
            t += dt; const was = train.track.id;
            if (me.act) me.act(dt); else if (!me.coupled) { me.v = toward(me.v, PACE.lap + Math.min(0.8, me.laps * 0.12), 0.02 * dt); }
            const way = me.coupled ? rig.gone : me.v * dt, gone = train.move(way); me.stopped = Math.abs(gone) < Math.abs(way) - 0.01; if (was === 'o4' && train.track.id !== 'o4') me.laps++;
            seat(m.root, train, 0, LONG); m.roll(gone); const k = Math.min(1, Math.abs(me.v) / 4); sway += gone; m.body.rotation.z = Math.sin(sway * 0.08) * 0.022 * k; m.body.position.y = Math.abs(Math.sin(sway * 0.1)) * 0.8 * k;
            const [front, rear] = m.faces, blink = t % 260 < 8 ? 0.6 : 0; front.set(me.back ? 0.2 : me.mood, me.back ? 1 : Math.min(1, me.shut + blink), me.glad); rear.set(me.back ? 1 : 0.3, me.back ? 0.12 + blink : 1); m.lamps.forEach((l, i) => { l.material.emissiveIntensity = (i === 1) === me.back ? 0.95 + 0.3 * Math.sin(t * 0.3) : 0.05; });
            if ((puff -= dt * (0.3 + k)) <= 0) { puff = 7; for (const b of me.back ? [LONG - 19] : [19]) { train.spot(b, _p); emit(PUFF, _p.x, F + _p.y + 68, _p.z, { vx: (Math.random() - 0.5) * 10, vy: 34, vz: (Math.random() - 0.5) * 10, life: 1.8, s0: 5, s1: 22, color: me.glad ? [0.9, 0.9, 0.95] : SOOT, a: 0.5, drag: 0.5 }); } }
        },
    };
    return me;
}

export function spawnLate(room) {
    const { net, late, mice, cranes } = room, { m, train } = late, P = net.points, now = { mode: 'join', plates: 3, cooled: 0, rams: 0, left: Infinity, good: false, coupled: false, room };
    let t = 0, lunge = 0, wait = 0, spur = null, quiet = 0, loop = null, mending = null, over = 0, brakes = false, warned = false, told = false;
    const unit = makeUnit({ group: new THREE.Group(), name: 'The Late One', hp: 100, color: '#7a8adf', xp: 400, boss: true, radius: 50, think() {}, resist: () => 0 }); unit.userData.decoy = true;
    const whistle = () => { _playTrain('whistle.late'); train.spot(late.back ? LONG : 0, _p); steam(_p, 60, 5); }, lead = back => { train.spot(back ? LONG : 0, HEAD); return HEAD; };
    const lock = (id, rest = 0) => { P[id].locked = true; P[id].rest = rest; }, open = id => { P[id].locked = false; };
    const mine = () => rig.train.track.id, hit = () => { // is any of him in any of us?
        for (let b = 6; b < LONG; b += 23) { train.spot(b, _p); for (let c = 6; c < rig.train.length; c += 33) { rig.train.spot(c, _q); if (Math.hypot(_p.x - _q.x, _p.z - _q.z) < 33 && Math.abs(_p.y - _q.y) < 34) return true; } } return false;
    };

    // --- 1: on our tail -----------------------------------------------------------------------------------------------------------------------------
    function hunt(dt) {
        t += dt; const on = train.track.id, g = gap(net, train, 1, rig.train, 2400), asleep = rig.has('sleeper'); now.gap = g;
        quiet -= dt; if (now.mode === 'join') { const wait_ = on === 'x2' && !clear(P.SW, 640); late.v = wait_ ? toward(late.v, 0, 0.16 * dt) : chase(late.v, g, 330, rig.v, PACE.join, dt); if (on[0] === 'm') { now.mode = 'chase'; lock('OSW'); whistle(); playBossRoar(); } return; }
        rig.chaser = now.mode === 'chase' && g !== null && g < 900 ? train : null; rig.view = rig.chaser ? 'back' : 'near';
        if (now.mode === 'chase') {
            if (on[0] === 'f') { now.mode = 'spur'; spur = on; late.mood = 0; _playTrain('hiss'); return; }
            if (g !== null && g < 420) { lunge += dt; if (lunge > LUNGE.every && lunge - dt <= LUNGE.every) whistle(); if (lunge > LUNGE.every + LUNGE.warn + LUNGE.lasts) lunge = asleep ? -120 : 0; }
            const at = lunge > LUNGE.every + LUNGE.warn; late.mood = at ? 1 : 0.7; late.v = chase(late.v, g, at ? WANT.lunge : asleep ? WANT.asleep : WANT.plain, rig.v, mine()[0] === 'f' ? PACE.lap : g === null || g > 620 ? PACE.far : PACE.chase, dt);
            if (g !== null && g < 5 && quiet <= 0) { quiet = 50; late.v = Math.max(0, rig.v * 0.5); rig.v = Math.min(5, rig.v + 1.3); lunge = 0; addShake(0.4); _playTrain('clank'); sparks(lead(false), 10); if (++now.rams >= 3) { now.rams = 0; room.home = room.haven(train); room.bump('He has pushed you off the rails', 'Back to the last station'); } else banner(tr`Bump ${now.rams}/3!`, 'He is behind you and pushes. Do not stand still, drive on.'); }
        } else if (now.mode === 'spur') {
            late.v = toward(late.v, 4.6, 0.1 * dt); if (!late.stopped) return;
            const mineToo = mine() === spur; late.v = 0; now.mode = 'stun'; wait = 75; addShake(0.7); _playTrain('crash'); steam(lead(false), 20, 16); room.ends[spur].soft.scale.set(1.15, 0.55, 1.15); if (mineToo) return;
            const p = m.plates[3 - now.plates]; now.plates--; p.visible = false; const f = M.plate(); m.root.updateMatrixWorld(true); p.getWorldPosition(f.position); f.rotation.copy(m.root.rotation); scene.add(f); room.plates.push({ m: f, vx: Math.cos(m.root.rotation.y) * 1.6, vz: -Math.sin(m.root.rotation.y) * 1.6, vy: 3.2 });
            lock(spur.toUpperCase()); _playKillConfirm(); banner(tr`A plate is off! ${3 - now.plates}/3`, now.plates ? 'Under it he is blue. This siding is blocked now, take another' : 'That was the last one');
        } else if (now.mode === 'stun') { late.shut = 0.8; if ((wait -= dt) <= 0 && clear(P[spur.toUpperCase()])) { now.mode = 'back'; late.shut = 0.25; } }
        else if (now.mode === 'back') {
            late.v = toward(late.v, -2.8, 0.06 * dt); const node = P[spur.toUpperCase()]; if (on[0] !== 'f' && !train.under(node)) { node.set = 0; node.rest = 0; if (now.plates && look(net, train, 1, 300).nodes.some(q => q.node === node && q.d > 40)) { now.mode = 'chase'; late.v = 0; lunge = 0; whistle(); } }
        }
    }
    function fall(dt) { for (const p of room.plates) if (p.vy !== undefined) { p.vy -= 0.16 * dt; p.m.position.x += p.vx * dt; p.m.position.z += p.vz * dt; p.m.position.y += p.vy * dt; p.m.rotation.z += 0.07 * dt; if (p.m.position.y < F + 15 && p.vy < 0) { p.m.position.y = F + 15; p.m.rotation.set(0, p.m.rotation.y, 0); if (Math.abs(p.vy) > 1) { p.vy *= -0.35; _playTrain('clank'); } else delete p.vy; } } }

    // --- 2: from the front ----------------------------------------------------------------------------------------------------------------------------
    const inside = l => l.tracks.includes(mine());
    function meet(dt) {
        t += dt; quiet -= dt; const ahead = look(net, train, -1, 1500).nodes.find(q => q.facing && LOOPS.some(l => l.out === q.node.id)); const next = ahead && LOOPS.find(l => l.out === ahead.node.id); now.at = next ? { loop: next, d: ahead.d } : null;
        if (now.mode === 'back') { now.mode = 'roam'; now.passed = null; }
        if (now.mode === 'roam') {
            late.v = toward(late.v, -PACE.headon, 0.05 * dt);
            if (next && next !== now.passed && ahead.d <= LURK) { now.mode = 'lurk'; wait = 0; loop = next; }
        } else if (now.mode === 'lurk') {
            const near = ahead && ahead.d < LURK - 90; late.v = toward(late.v, near ? 2.6 : 0, 0.12 * dt); wait += dt; // (too near: he takes a run-up first)
            if (t % 26 < dt) sparks(lead(true), 3); const there = inside(loop) && look(net, rig.train, -1, 60).free > 0;
            if ((there && !near) || wait > 13 * TARGET_FPS) { now.mode = 'charge'; whistle(); const node = P[loop.out]; if (there && !train.under(node)) { node.set = loop.tracks.indexOf(mine()); if (node.set < 0) node.set = 0; } if (there && !told) { told = true; banner('He is coming down your track!', 'Throw the points on the far side with [fire], and he will go under the water crane.'); } }
        } else if (now.mode === 'charge') {
            late.v = toward(late.v, -PACE.headon * (wait > 13 * TARGET_FPS ? 0.8 : 1), 0.022 * dt);
            const c = cranes.find(q => q.l === loop); train.spot(LONG / 2, _p);
            if (c.full >= 1 && Math.abs(_p.x) < 16 && loop.tracks.includes(train.track.id)) { c.full = 0; now.cooled++; late.v = -1.5; _playTrain('hiss'); steam(_p, 50, 34, { v: 50, s1: 30, life: 2.4, a: 0.7 }); steam(_p, 60, 14, { color: [0.6, 0.8, 1], v: 30 }); addShake(0.35); _playKillConfirm(); banner(tr`Psssh! Cooled ${now.cooled}/2`, now.cooled < 2 ? 'This crane is empty for a while. To the other passing loop!' : ''); }
            const into = P[loop.into]; if (!loop.tracks.includes(train.track.id) && !train.under(into) && !train.under(P[loop.out]) && !look(net, train, -1, LURK + 100).nodes.some(q => q.node.id === loop.out)) { now.passed = loop; now.mode = now.cooled >= 2 ? 'done' : 'roam'; loop = null; }
        }
        const node = loop && P[loop.out]; rig.meets = node && inside(loop) && now.mode !== 'roam' && !train.under(node) && look(net, train, -1, 1200).nodes.some(q => q.node === node) ? { node, sign: -1 } : null;
        rig.view = 'wide'; if (quiet <= 0 && hit()) { quiet = 200; room.home = room.haven(train); room.bump('Head to head!', 'Be on the other track when he comes', () => { quiet = 60; }); }
    }

    // --- 3: without brakes ------------------------------------------------------------------------------------------------------------------------------
    /** How long we need for `d` with the gas full on. */
    const eta = d => { const v = Math.max(0, rig.v), up = (rig.top - v) / PULL, there = (v + rig.top) / 2 * up; return there >= d ? (Math.sqrt(v * v + 2 * PULL * d) - v) / PULL : up + (d - there) / rig.top; };
    const outer = () => isTrack(rig.train, 'o', 'x'), onRamp = () => mine() === 'v1';
    function runaway(dt) {
        t += dt; quiet -= dt; const on = train.track.id; rig.view = 'wide'; now.coupled = late.coupled;
        if (now.mode === 'halt') { late.v = toward(late.v, 0, 0.03 * dt); if ((wait -= dt) <= 0 && late.v === 0) { now.mode = 'out'; late.back = false; late.mood = 0; late.shut = 0; whistle(); } return; }
        const g = gap(net, train, 1, rig.train, 1500); now.gap = g;
        if (now.mode === 'out') {
            for (const l of LOOPS) if (inside(l) && !train.under(P[l.into]) && look(net, train, 1, 260).nodes.some(q => q.node.id === l.into)) P[l.into].set = 1 - l.tracks.indexOf(mine());
            late.v = chase(late.v, g, 150, rig.v, PACE.out, dt); const se = look(net, train, 1, 320).nodes.find(q => q.node === P.SE); if (se && !rig.train.under(P.SE)) P.SE.set = P.SE.rest = 1; else if (!se && !train.under(P.SE)) P.SE.set = P.SE.rest = 0;
            if (on[0] === 'o') { now.mode = 'laps'; late.laps = 0; P.SE.set = P.SE.rest = 0; open('SE'); banner('He cannot stop!', 'Overtake him on the inner ring, and then drive out through the points in front of him.'); } return;
        }
        if (now.mode === 'laps') {
            const top = PACE.laps + Math.min(0.5, late.laps * PACE.faster), d = look(net, train, 1, 5200).nodes.find(q => q.node === P.OSE)?.d ?? null, m_ = look(net, rig.train, 1, 5200).nodes.find(q => q.node === P.SE)?.d ?? null;
            late.v = toward(late.v, (over -= dt) > 0 ? top - 1.2 : top, 0.05 * dt); late.mood = 0; late.shut = 0;
            // Would we come out in front of him, and not too far?
            const mineT = m_ === null ? null : eta(m_ + 370), space = d === null || mineT === null ? null : d - mineT * late.v - rig.train.length; now.space = space; now.soon = m_ !== null && m_ < 420; now.good = space !== null && space > 120 && space < 3400; P.SE.locked = outer();
            const theirs = look(net, train, 1, 420).nodes.some(q => q.node === P.OSW) || train.under(P.OSW); if (outer() && !theirs) open('OSW'); else { lock('OSW'); if (!rig.train.under(P.OSW) && !train.under(P.OSW)) P.OSW.set = 0; }
            const behind = outer() ? gap(net, rig.train, 1, train, 900) : null; now.behind = behind !== null && g === null;
            if (behind !== null && behind < 4) { rig.v = Math.max(0, late.v - 1.2); addShake(0.3); _playTrain('clank'); banner('Not from behind', 'You have to be in front of him, and he has to come up to you from behind.'); }
            if (g !== null && g < 4 && outer()) {
                const rel = late.v - rig.v; if (rel <= GENTLE) { late.coupled = true; now.mode = 'tow'; brakes = false; warned = false; _playTrain('couple'); _playKillConfirm(); lock('OSW'); lock('SE'); lock('OLD', 1); rig.sand = rig.has('sand') ? { on: false } : null; rig.hand = pull; banner('Coupled! He is taking the old line', rig.sand ? 'There is a gap in the viaduct. Hold [fire] to strew sand, and brake in time!' : 'There is a gap in the viaduct, and you have no sand, so brake early!'); return; }
                late.v = Math.max(0, rig.v - 0.4); rig.v = Math.min(4.8, rig.v + 0.9); over = 130; addShake(0.45); _playTrain('bounce'); sparks(lead(false), 12); banner('Too hard! He has bounced off', 'Drive nearly as fast as he does, and let him come up gently.');
            } else if (quiet <= 0 && g === null && behind === null && isTrack(rig.train, 'x', 'o') && hit()) { quiet = 200; room.home = room.haven(train); room.bump('He was beside you, not behind you', 'Look at the plan of the line before you go out', () => { quiet = 60; }); }
        } else if (now.mode === 'tow') {
            late.mood = 0.1; late.v = rig.v; now.left = onRamp() ? rig.train.track.length - rig.train.s : Infinity; const v = rig.v, a = rig.has('sand') ? STOPS.sand : STOPS.bare; now.need = v * v / (2 * a);
            if (rig.sand?.on && Math.random() < 0.7 * dt) { for (const s of [-1, 1]) { rig.train.spot(ENGINE + 30, _p); emit(PUFF, _p.x + Math.cos(_p.h) * 13 * s, F + _p.y + 6, _p.z - Math.sin(_p.h) * 13 * s, { vx: (Math.random() - 0.5) * 24, vy: 14, vz: (Math.random() - 0.5) * 24, life: 0.8, s0: 2, s1: 9, color: [0.93, 0.82, 0.52], a: 0.6 }); } if (t % 28 < dt) _playTrain('sand'); }
            if (brakes && Math.random() < 0.8 * dt) { train.spot(Math.random() * LONG, _p); sparks(_p, 2); } if (!warned && now.left < now.need + 330) { warned = true; whistle(); }
            if (now.left < 6) { off(); room.home = room.haven(train); room.bump('One wheel over the edge', 'He backs away, and off he goes again. Brake sooner', () => { train.put({ track: 'o1', s: 300, dir: 1 }); late.v = PACE.laps; late.coupled = false; now.mode = 'laps'; quiet = 60; P.OLD.rest = 0; open('SE'); }); return; }
            if (onRamp() && v <= 0.02 && brakes) { off(); now.mode = 'saved'; wait = 0; late.glad = true; late.shut = 0.5; _playTrain('bell'); room.runs = true; train.spot(50, _p); mending = mend(room, _a.set(_p.x, F + _p.y, _p.z)); for (const p of room.plates) p.m.visible = false; banner('On time. For the first time', 'The clock is running again'); }
        } else if (now.mode === 'saved') { rig.v = 0; wait += dt; late.shut = Math.min(1, 0.5 + wait / 260); if (t % 40 < dt) _playTrain('tick'); if (mending(dt) && wait > 200 && unit.hp > 0) unit.hp = 0; }
    }
    /** Both of them on one pair of brakes: he pushes, and on the flat he is the stronger. */
    function pull(v, input, dt) {
        if (room.held > 0 || now.mode === 'saved') return 0; brakes = input.forward < -0.05 || !!rig.sand?.on; if (!brakes) return toward(v, onRamp() ? PACE.push : PACE.tow, 0.02 * dt);
        return onRamp() ? Math.max(0, v - (rig.sand?.on ? STOPS.sand : STOPS.bare) * dt) : v > STOPS.flat ? Math.max(STOPS.flat, v - 0.03 * dt) : v;
    }
    const off = () => { rig.sand = null; rig.hand = stay; };
    const stay = (v, input, dt) => { if (room.held > 0 || now.mode === 'saved') return 0; rig.hand = null; return Math.max(0, v); };

    const hp = () => (unit.hp <= 0 ? 0 : 100 - (3 - now.plates) * 14 - now.cooled * 14 - (late.coupled ? 12 : 0));
    const spurs = () => DEAD_ENDS.filter(id => !P[id].locked), sees = () => rig.pick?.why === 'chaser';
    const nearest = ids => { const n = look(net, rig.train, 1, 5200).nodes.find(q => ids.includes(q.node.id)); return n ? room.near(n.node) : null; }, at = (o, up = 70) => (o ? _a.set(o.x, F + o.y + up, o.z) : null);
    const loopNote = () => { const l = LOOPS.find(inside); if (l && now.mode === 'charge' && loop === l) return P[l.out].set === l.tracks.indexOf(mine()) ? 'He is on YOUR track: throw the far points!' : 'Stand still: he passes beside you'; if (l) return cranes.find(c => c.l === l).full < 1 ? 'This crane is empty: on to the other loop' : 'Stop here, before the far points'; return 'Into the next passing loop, before he comes'; };
    const fight = phases(() => unit.hp, [
        { note: () => (now.mode === 'join' ? 'He is coming in from the outer ring, behind you. Drive on!' : now.mode === 'chase' ? (sees() ? (rig.armed ? 'You have thrown the points. They will change as soon as you are past them.' : 'NOW press [fire] to throw the points behind you!') : tr`Drive past the entry to a siding, and then throw its points behind you with [fire]: he will run into it. ${3 - now.plates}/3`) : now.mode === 'spur' ? 'He is right behind you. Throw the points with [fire], and he goes into the siding!' : 'Drive on to the next siding, before he comes back.'), aim: () => at(nearest(spurs())) ?? at(lead(false)),
            enter() { mice.flee(); late.act = hunt; for (const id of DEAD_ENDS) { open(id); P[id].set = P[id].rest = 0; } for (const id of ['S1', 'N1', 'S2', 'N2', 'W1', 'W2', 'W3']) lock(id); P.OSW.set = P.OSW.rest = 1; whistle(); }, step: fall, done: () => !now.plates && now.mode === 'back' && train.track.id[0] === 'm' && !DEAD_ENDS.some(id => train.under(P[id])) },
        { title: 'He has a second face!', sub: 'Now he comes towards you, on your own track. Drive onto a passing loop, and send him under the water crane with the points.', enter() { late.act = meet; late.back = true; rig.chaser = rig.armed = null; for (const id of ['S1', 'N1', 'S2', 'N2']) open(id); for (const id of DEAD_ENDS) lock(id); playBossRoar(); },
            note: loopNote, aim: () => at(nearest(['S1', 'N1'])) ?? at(lead(true)), step: fall, done: () => now.mode === 'done' },
        { title: 'The water is in his brakes', sub: 'He runs for the old line, and its viaduct has no middle. Get in front of him, couple up, and brake for both of you.', enter() { late.act = runaway; now.mode = 'halt'; wait = 80; rig.meets = null; sparks(lead(true), 20); },
            note: () => (now.mode === 'halt' || now.mode === 'out' ? 'He turns back, and past you to the outer ring' : now.mode === 'laps' ? (outer() ? (now.behind ? 'From behind you cannot help him. Go back in through the points and overtake him on the inner ring.' : now.gap === null ? 'He is far behind you. Slow down and let him come up.' : tr`He is coming up behind you: ${Math.round(now.gap)}. Drive as fast as he does, or a little slower, so that he couples up.`) : now.good ? 'NOW he is well behind you: throw the points with [fire] and drive out onto his track!' : now.soon ? (now.space > 0 ? 'He has only just gone by. Wait here a moment, until he is far enough away.' : 'He is too near to drive out now. Stop here before the points and wait.') : 'Overtake him on the inner ring, it is shorter. Full speed!') : now.mode === 'tow' ? (now.left === Infinity ? 'Do not brake yet. Sand and brakes hold only uphill, on the old line.' : tr`${Math.round(now.left)} to the gap · you need ${Math.round(now.need)}${now.left < now.need + 220 ? tr` · BRAKE!` : ''}`) : 'On time'),
            aim: () => (now.mode === 'laps' && !outer() ? at(room.near(P.SE)) : now.mode === 'tow' ? _a.set(-100, F + 150, 10) : at(lead(false), 90)), step: fall },
    ]);
    return {
        unit, fight, gentle: true, maxHp: 100, hp, angry: () => fight.index === 1, now, end() { for (const k of ['chaser', 'meets', 'sand', 'hand']) rig[k] = null; rig.view = 'near'; late.act = null; if (now.mode !== 'saved') { room.runs = true; const all = mend(room, _a.set(-100, F + 90, 80)); while (!all(60)); } },
        tick(dt) { fight.step(dt); train.spot(LONG / 2, _p); unit.group.position.set(_p.x, F + _p.y + 40, _p.z); },
    };
}
