/**
 * The pike, and why he is so cross. Three phases (phases.js), and no shot is fired:
 *   below    he rams the ice from below, wherever the hovercraft is. A ring follows it, then it stays, red: whoever has stopped over a boulder and leaves
 *            just then lets him run his head into it. Three boulders
 *   leaps    the ice in the middle is gone. He leaps across the hole in an arc one can see beforehand; the blower, held on him in mid-leap, throws him
 *            onto the ice. Twice he slides back in
 *   hook     an old hook sits in his mouth. The float picked up, his line led twice round the post: the penguins take the end and pull. Then he is blown
 *            back into the water, gently
 * In the morning the hole has frozen over again.
 *
 *   pikeFigure()      he as he is drawn before the fight (toybox/waiting.js)
 *   spawnPike(site)   → what bosses.js asks of a boss; `now` is what the co-pilot reads
 */
import { _playKillConfirm, _playPond, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, RING, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/hovercraft.js';
import { inJet, newLine, slide, turnsOf, wind } from '../../sim/ice.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { clearLobs, lob } from './lobs.js';
import { FLOAT, HOLE, LIE, POST, inHole } from './pondMap.js';
import * as M from './pondModels.js';
import { far, keepOn, puffs, splash, turn } from './pondPlay.js';
import { near, rnd } from './spaceKit.js';

const F = groundLevel, TAU = Math.PI * 2, GOLD = [1, 0.85, 0.4], WET = [0.7, 0.86, 1], _a = new THREE.Vector3(), _b = new THREE.Vector3(), _v = new THREE.Vector3();
/** From below: how long the ring follows, how long it stays, how long he needs before the next; how wide the blow; how near a boulder; how far away one has to be; how high it throws. */
export const RAM = Object.freeze({ follows: 104, stays: 84, rests: 130, r: 60, stone: 46, clear: 64, up: 4.2, dizzy: 170 });
/** The leaps: the warning, how long one takes, how high, how long he stays away; how much of the jet in one leap throws him; how often he has to be thrown. */
export const LEAP = Object.freeze({ warn: 118, time: 108, up: 150, rests: 96, air: 24, times: 3, hit: 46 });
/** The hook: how near the float one picks it up, how far the line lets one go, how many turns; how often the penguins pull, and how long each pull takes. */
export const HOOK = Object.freeze({ takes: 50, free: 330, round: 168, turns: 2, pulls: 3, pull: 62 });
/** On his way home: how strongly the jet moves him, what he does himself. */
export const HOME = Object.freeze({ blown: 0.05, flops: 0.35, keeps: 0.972 });

export function pikeFigure() { const m = M.pike(), g = new THREE.Group(); let t = 0; m.root.position.y = 34; g.add(m.root); m.skin.onBeforeRender = () => { t++; m.pose(t, { swim: 0.6, jaw: 0.2 + 0.15 * Math.sin(t * 0.03), cross: 0.9 }); }; return g; }

export function spawnPike(site) {
    const { fish, line } = site, unit = makeUnit({ group: new THREE.Group(), name: 'Pike', hp: 100, color: '#9fc06a', xp: 400, boss: true, radius: 60, think() {}, resist: () => 0 }); unit.userData.decoy = true;
    const now = { mode: 'hunts', ring: { x: 0, z: 0, t: 0, red: false }, bonked: 0, leap: null, thrown: 0, air: 0, turns: 0, held: false, pulls: 0, x: 0, z: 0, foe: null }; let t = 0, clock = 0, ended = false, wound = null, tug = 0, roll = 0, high = 0; const me = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0 };
    const to = mode => { now.mode = mode; clock = 0; }; fish.calm = false; fish.prowls = false;
    const ring = (r0, r1, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: o, depthWrite: false, depthTest: false })); m.renderOrder = 5; m.visible = false; m.userData.noHit = true; scene.add(m); return m; };
    const rim = ring(0.93, 1, 0.95), fill = ring(0, 1, 0.26), arc = Array.from({ length: 13 }, () => { const m = M.bubble(); m.visible = false; scene.add(m); return m; }), stars = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(4.4), new THREE.MeshBasicMaterial({ color: 0xffe070 })); m.visible = false; m.userData.noHit = true; scene.add(m); return m; });

    // --- 1: from below ---------------------------------------------------------------------------------------------------------------------------------
    const stoneAt = (x, z) => site.boulders.find(b => b.whole && Math.hypot(b.x - x, b.z - z) < RAM.stone) ?? null;
    function below(dt) {
        clock += dt; const r = now.ring, { t: ride } = rig;
        if (now.mode === 'dizzy') { fish.goes(fish.x + Math.sin(t * 0.03) * 60, fish.z + Math.cos(t * 0.03) * 60, 0.7, dt); fish.y = near(fish.y, -40, 0.5 * dt); if (clock > RAM.dizzy) { to(now.bonked >= site.boulders.length ? 'enough' : 'rests'); } return; }
        if (now.mode === 'enough') return;
        if (now.mode === 'hunts' || now.mode === 'rests') { // he circles, then he goes for it
            fish.y = near(fish.y, -44, 0.8 * dt); fish.goes(ride.x + Math.sin(t * 0.02) * 190, ride.z + Math.cos(t * 0.02) * 190, 3.6, dt, 0.05); rim.visible = fill.visible = false; if (clock > RAM.rests && ride.y < 1) { to('follows'); r.x = ride.x; r.z = ride.z; _playPond('hum'); } return;
        }
        if (now.mode === 'follows') {
            const k = 1 - Math.pow(0.86, dt); r.x += (ride.x + ride.vx * 12 - r.x) * k; r.z += (ride.z + ride.vz * 12 - r.z) * k; r.red = false; fish.goes(r.x, r.z, 5, dt, 0.09); if (clock > RAM.follows) { r.red = true; const b = stoneAt(r.x, r.z); if (b) { r.x = b.x; r.z = b.z; } to('stays'); _playPond('alarm'); }
        } else { fish.goes(r.x, r.z, 5, dt, 0.12); if (clock > RAM.stays - 16) { fish.y = near(fish.y, -18, 2 * dt); fish.x += (r.x - fish.x) * 0.2 * dt; fish.z += (r.z - fish.z) * 0.2 * dt; } if (clock > RAM.stays) { strikes(); return; } }
        r.t = clock; now.foe = now.mode === 'stays' ? r : null; for (const m of [rim, fill]) { m.visible = true; m.position.set(r.x, F + 3 + (stoneAt(r.x, r.z) ? 7 : 0), r.z); m.material.color.setHex(now.mode === 'stays' ? 0xff4a34 : stoneAt(ride.x, ride.z) ? 0x5fe08a : 0xffb040); } rim.scale.setScalar(RAM.r * (1 + 0.04 * Math.sin(t * 0.4))); fill.scale.setScalar(RAM.r * (now.mode === 'stays' ? Math.min(1, clock / RAM.stays) : 0.2));
    }
    function strikes() {
        const r = now.ring, b = stoneAt(r.x, r.z), away_ = Math.hypot(rig.t.x - r.x, rig.t.z - r.z); rim.visible = fill.visible = false; now.foe = null;
        if (b && away_ > RAM.clear) { b.breaks(); now.bonked++; to('dizzy'); _playPond('bonk'); _playKillConfirm(); addShake(0.6); heal(6); puffs(b.x, 10, b.z, 34, 150, [0.78, 0.8, 0.86]); sparkle(_a.set(b.x, F + 20, b.z), GOLD, 26); emit(RING, b.x, F + 4, b.z, { life: 0.8, s0: 14, s1: 120, color: GOLD, a: 0.9 }); if (now.bonked < 3) banner(tr`Bonk! ${now.bonked}/3`, now.bonked === 1 ? 'That was a boulder, and it was harder than his head' : ''); return; }
        const hit = site.bump(r.x, r.z, RAM.r, RAM.up); to('rests'); if (hit && b) site.say('late', 'Too late by a moment', 'Leave the boulder as soon as the ring turns red'); else if (!b) site.say('stone', 'Here the ice is only ice', 'Wait for him over one of the three boulders');
    }

    // --- 2: leaps --------------------------------------------------------------------------------------------------------------------------------------
    const point = (l, k, out) => { const y = LEAP.up * 4 * k * (1 - k); return out.set(l.x0 + (l.x1 - l.x0) * k, F - 24 + y * 1.12, l.z0 + (l.z1 - l.z0) * k); };
    function plans() { // across the middle, so that the hovercraft is beside his way and not under it
        const a = Math.atan2(rig.t.x - HOLE.x, rig.t.z - HOLE.z) + (now.thrown % 2 ? -1 : 1) * (Math.PI / 2 + rnd(-0.2, 0.2)), s = Math.sin(a), c = Math.cos(a), q = 0.8 / Math.hypot(s / HOLE.a, c / HOLE.b); now.leap = { x0: HOLE.x - s * q, z0: HOLE.z - c * q, x1: HOLE.x + s * q, z1: HOLE.z + c * q, mx: HOLE.x, mz: HOLE.z, a, k: 0 }; now.air = 0; to('warns'); _playPond('gurgle');
    }
    function leaps(dt) {
        clock += dt; rig.behind = now.mode !== 'opens' && now.mode !== 'beached'; const l = now.leap; now.foe = null;
        if (now.mode === 'opens') { fish.goes(HOLE.x, HOLE.z, 3, dt, 0.06); if (clock > 80) plans(); return; }
        if (now.mode === 'rests') { fish.y = near(fish.y, -50, dt); fish.goes(HOLE.x + Math.sin(t * 0.02) * 120, HOLE.z + Math.cos(t * 0.02) * 90, 3, dt, 0.06); if (clock > LEAP.rests && rig.t.y < 1) plans(); return; }
        if (now.mode === 'warns') {
            fish.goes(l.x0, l.z0, 5, dt, 0.09); fish.y = near(fish.y, -44, dt); if (clock > LEAP.warn - 30) { fish.x += (l.x0 - fish.x) * 0.14 * dt; fish.z += (l.z0 - fish.z) * 0.14 * dt; fish.heading = turn(fish.heading, l.a, 0.2 * dt); } arc.forEach((m, i) => { const k = (i + 1) / 14; m.visible = clock > 6 + i * 3; point(l, k, m.position); m.scale.setScalar(4.6 + 1.6 * Math.sin(t * 0.25 - i * 0.7)); }); now.foe = l;
            if (Math.random() < 0.5 * dt) emit(RING, l.x0 + rnd(-20, 20), F, l.z0 + rnd(-20, 20), { life: 0.8, s0: 3, s1: 26, color: WET, a: 0.8 }); if (clock > LEAP.warn) { for (const m of arc) m.visible = false; to('flies'); fish.under = false; splash(l.x0, l.z0, 34, 150); _playPond('leap'); } return;
        }
        if (now.mode === 'flies') {
            l.k = clock / LEAP.time; point(l, Math.min(1, l.k), _a); me.x = _a.x; me.z = _a.z; high = _a.y - F; me.yaw = l.a; roll = 0; const s = rig.jet ? Math.max(inJet(rig.jet, me.x, me.z), inJet(rig.jet, me.x - Math.sin(l.a) * 60, me.z - Math.cos(l.a) * 60) * 0.8) : 0; now.foe = l;
            if (s > 0.12 && high > 4) { now.air += dt * (0.7 + 0.6 * s); if (Math.random() < 0.6 * dt) puffs(me.x, high, me.z, 1, 40, WET); }
            if (now.air > LEAP.air) { const { dx, dz } = rig.jet; now.thrown++; me.vx = dx * 5.6; me.vz = dz * 5.6; to('thrown'); _playPond('oof'); _playKillConfirm(); addShake(0.4); heal(5); return; }
            if (high < 70 && Math.hypot(rig.t.x - me.x, rig.t.z - me.z) < LEAP.hit && rig.t.y < 8) { site.hits++; rig.toss(3.4, Math.sin(l.a) * 1.4, Math.cos(l.a) * 1.4, 0.07); _playPond('boing'); }
            if (l.k >= 1) { fish.under = true; Object.assign(fish, { x: me.x, z: me.z, y: -40, heading: l.a }); splash(me.x, me.z, 30, 130); site.say('miss', 'He leaps as he pleases', 'Your back to his arc, and the blower on while he is in the air'); to('rests'); } return;
        }
        if (now.mode === 'thrown') { // over the rim, onto the ice, and there he lies like a fish
            high = Math.max(0, high - (1 + clock * 0.09) * dt); if (inHole(me.x, me.z, 1.42)) { const q = Math.hypot(me.vx, me.vz) || 1; me.vx += me.vx / q * 0.1 * dt; me.vz += me.vz / q * 0.1 * dt; } slide(me, high > 0 ? 1 : 0.985, dt); keepOn(me, 60); roll += 0.12 * dt * (high > 0 ? 1 : 0.2); if (high <= 0 && !now.landed) { now.landed = true; _playPond('flop'); addShake(0.4); puffs(me.x, 4, me.z, 26, 110); if (now.thrown < LEAP.times) banner('On the ice!', now.thrown === 1 ? 'He is as slippery as soap, and slides back in. Once more!' : 'And in he goes again. Now he is getting tired'); }
            if (clock > 105) { now.landed = false; if (now.thrown >= LEAP.times) to('beached'); else to('back'); } return;
        }
        if (now.mode === 'back') { const dx = HOLE.x - me.x, dz = HOLE.z - me.z, d = Math.hypot(dx, dz); me.yaw = turn(me.yaw, Math.atan2(dx, dz), 0.09 * dt); me.x += dx / d * 3.6 * dt; me.z += dz / d * 3.6 * dt; high = Math.abs(Math.sin(clock * 0.16)) * 9; roll = near(roll, 0, 0.1 * dt); if (inHole(me.x, me.z, 0.78)) { fish.under = true; Object.assign(fish, { x: me.x, z: me.z, y: -36, heading: me.yaw }); splash(me.x, me.z); to('rests'); } }
    }

    // --- 3: the hook -----------------------------------------------------------------------------------------------------------------------------------
    const mouth = out => { fish.m.root.updateMatrixWorld(true); return fish.m.mouth(out); };
    /** The cord: from his mouth to the float; from his mouth round the post to whoever holds it. */
    function cord(pts) {
        const n = pts.length, from = mouth(_a), end = now.held ? _b.set(rig.t.x - Math.sin(rig.t.heading) * 44, F + 24, rig.t.z - Math.cos(rig.t.heading) * 44) : now.mode === 'pulls' ? _b.set(now.end.x, F + 20, now.end.z) : _b.set(FLOAT.x, F + 5, FLOAT.z), turned = wound ? Math.abs(wound.sum) : 0;
        if (!wound || turned < 1.2) { for (let i = 0; i < n; i++) { const k = i / (n - 1); pts[i].lerpVectors(from, end, k); pts[i].y -= 4 * k * (1 - k) * (now.held ? 4 : 12); if (pts[i].y < F + 1.4) pts[i].y = F + 1.4; } }
        else { const s = Math.sign(wound.sum), r = POST.r + 2, m = n - 6, a0 = wound.from + s * 1.2, a1 = wound.at - s * 1.2; for (let i = 0; i < n; i++) { if (i < 3) { pts[i].lerpVectors(from, _v.set(POST.x + Math.sin(a0) * r, F + 34, POST.z + Math.cos(a0) * r), i / 3); } else if (i >= n - 3) { _v.set(POST.x + Math.sin(a1) * r, F + 26, POST.z + Math.cos(a1) * r); pts[i].lerpVectors(_v, end, (i - n + 4) / 3); } else { const k = (i - 3) / (m - 1), a = wound.from + s * (1.2 + Math.max(0, turned - 2.4) * k); pts[i].set(POST.x + Math.sin(a) * r, F + 34 - 8 * k - 5 * Math.sin(k * 9), POST.z + Math.cos(a) * r); } } }
        const b = line.bob; b.visible = now.mode !== 'gone'; b.position.copy(end); b.rotation.set(now.held ? 0.5 : 1.1, t * 0.01, 0.3);
    }
    function hooked(dt) {
        clock += dt; now.foe = null; const lies = now.mode === 'waits' || now.mode === 'winds' || now.mode === 'pulls'; if (lies) { me.x = near(me.x, LIE.x, 2.4 * dt); me.z = near(me.z, LIE.z, 2.4 * dt); me.yaw = turn(me.yaw, LIE.heading, 0.03 * dt); roll = near(roll, 0, 0.03 * dt); high = 0; me.vx = me.vz = 0; }
        if (now.mode === 'waits') { const at = Math.hypot(me.x - LIE.x, me.z - LIE.z) < 4; if (at && Math.hypot(rig.t.x - FLOAT.x, rig.t.z - FLOAT.z) < HOOK.takes) { now.held = true; mouth(_a); wound = newLine(POST, _a.x, _a.z); wind(wound, POST, rig.t.x, rig.t.z); to('winds'); _playPond('take'); sparkle(_a.set(FLOAT.x, F + 14, FLOAT.z), GOLD, 14); site.say('float', 'You have the line', 'Twice round the old post with it'); } return; }
        if (now.mode === 'winds') {
            wind(wound, POST, rig.t.x, rig.t.z); const was = Math.floor(now.turns); now.turns = turnsOf(wound); if (Math.floor(now.turns) > was && now.turns < HOOK.turns) { _playPond('tug'); banner('Once round!', 'Go round the post once more, the same way.'); } const on = Math.abs(wound.sum) > 1.6; rig.tether = on ? { x: POST.x, z: POST.z, r: HOOK.round - 14 * now.turns } : { x: POST.x, z: POST.z, r: HOOK.free };
            if (now.turns >= HOOK.turns) { now.held = false; rig.tether = null; now.pulls = 0; tug = 0; const a = wound.at, s = Math.sin(a), c = Math.cos(a); now.end = { x: POST.x + s * 66, z: POST.z + c * 66 }; site.flock.forEach((o, i) => { o.post = { x: POST.x + s * (66 + i * 27), z: POST.z + c * (66 + i * 27) }; o.face = POST; }); now.pull = { s, c }; to('pulls'); _playPond('giggle'); heal(5); banner('The penguins have the end', 'All together now: heave!'); } return;
        }
        if (now.mode === 'pulls') {
            if (!now.ready) { if (site.flock.every(o => o.there) || clock > 420) { now.ready = true; clock = 0; } return; } tug += dt; const k = tug / HOOK.pull; if (k >= 1) { tug = 0; now.pulls++; if (now.pulls >= HOOK.pulls) { pops(); return; } } if (tug <= dt * 1.5) { _playPond('heave'); addShake(0.12); } const lean = Math.sin(Math.min(1, k * 1.6) * Math.PI) * 13; site.flock.forEach((o, i) => { o.post = { x: POST.x + now.pull.s * (66 + i * 27 + lean), z: POST.z + now.pull.c * (66 + i * 27 + lean) }; }); now.end = { x: POST.x + now.pull.s * (66 + lean), z: POST.z + now.pull.c * (66 + lean) }; return;
        }
        if (now.mode === 'free') { // home he goes: he does what he can, the rest is air
            const dx = HOLE.x - me.x, dz = HOLE.z - me.z, d = Math.hypot(dx, dz) || 1; if (rig.jet) { const s = Math.max(inJet(rig.jet, me.x, me.z), inJet(rig.jet, me.x + Math.sin(me.yaw) * 70, me.z + Math.cos(me.yaw) * 70), inJet(rig.jet, me.x - Math.sin(me.yaw) * 70, me.z - Math.cos(me.yaw) * 70)); now.blown = s > 0.05; me.vx += rig.jet.dx * s * HOME.blown * dt; me.vz += rig.jet.dz * s * HOME.blown * dt; } else now.blown = false;
            const flop = Math.max(0, Math.sin(clock * 0.09)); me.vx += dx / d * HOME.flops * 0.03 * flop * dt; me.vz += dz / d * HOME.flops * 0.03 * flop * dt; high = flop * 7; if (flop > 0.98 && Math.random() < 0.2 * dt) _playPond('flop'); me.yaw = turn(me.yaw, Math.atan2(dx, dz), 0.014 * dt); slide(me, HOME.keeps, dt); keepOn(me, 50);
            if (inHole(me.x, me.z, 0.86)) { fish.under = true; Object.assign(fish, { x: me.x, z: me.z, y: -30, heading: me.yaw, v: 2 }); splash(me.x, me.z, 44, 150); to('home'); _playPond('fanfare'); } return;
        }
        if (now.mode === 'home') { // one lap, a bow, and the frost closes the hole behind him
            if (clock < 150) { fish.goes(HOLE.x + Math.sin(t * 0.03) * 130, HOLE.z + Math.cos(t * 0.03) * 90, 3, dt, 0.08); fish.y = near(fish.y, -22, dt); } else { site.freezes = true; fish.goes(HOLE.x + Math.sin(t * 0.012) * 380, HOLE.z + Math.cos(t * 0.012) * 330, 2.4, dt, 0.04); fish.y = near(fish.y, -40, 0.4 * dt); }
            if (clock > 40 && !ended) { ended = true; _playKillConfirm(); heal(10); sparkle(_a.set(HOLE.x, F + 40, HOLE.z), GOLD, 50); banner('The hook is out', 'So that was it. Anybody would be cross'); for (const o of site.flock) o.cheers(9999); } if (clock > 170 && !now.froze) { now.froze = true; _playPond('freeze'); } if (clock > 340 && unit.hp > 0) unit.hp = 0;
        }
    }
    function pops() {
        to('free'); _playPond('pop'); _playKillConfirm(); addShake(0.3); heal(6); mouth(_a); sparkle(_a, GOLD, 40); fish.m.hook.visible = false; line.path = null; line.cord.mesh.visible = false; line.bob.visible = false; line.step = () => {}; const h = M.float(); lob(h, _a, _b.set(POST.x + now.pull.s * 200, F + 6, POST.z + now.pull.c * 200), { time: 60, up: 120, land(x, z) { h.visible = true; h.position.set(x, F + 6, z); h.rotation.set(1.2, 0, 0.4); scene.add(h); } });
        for (const o of site.flock) { o.post = null; o.cheers(150); } banner('Pop! The hook is out', 'Now blow him back into the water. Gently!');
    }

    const fight = phases(() => unit.hp, [
        { note: () => (now.mode === 'dizzy' ? 'He sees stars' : now.mode === 'stays' ? stoneAt(now.ring.x, now.ring.z) ? 'He is about to jump out there. Drive away quickly!' : 'The ring is red: he breaks through the ice here. Drive out of it!' : stoneAt(rig.t.x, rig.t.z) ? 'You are standing over a boulder, and he aims at you. Wait until the ring turns red, and then drive away.' : 'Drive over a boulder under the ice and wait for him there. He will bang his head on it.'), aim: () => { const b = nearestStone(); return now.mode === 'dizzy' || !b ? _a.set(fish.x, F + 60, fish.z) : _a.set(b.x, F + 60, b.z); }, enter() { playBossRoar(); }, step: below, done: () => now.mode === 'enough' },
        { title: 'The ice in the middle is gone!', sub: 'He leaps out of the hole. Keep your back to him and blow at him while he is in the air, so that he falls onto the ice.', enter() { clearLobs(); now.foe = null; rim.visible = fill.visible = false; to('opens'); site.wants = 1; _playPond('shatter'); addShake(0.7); for (let i = 0; i < 5; i++) splash(HOLE.x + rnd(-150, 150), HOLE.z + rnd(-110, 110), 16, 130); },
            note: () => (now.mode === 'thrown' ? 'There he goes!' : now.mode === 'back' ? 'He slides back into the water' : now.mode === 'warns' ? 'The bubbles show from where he will leap. Turn your back to them and wait.' : now.mode === 'flies' ? 'He is in the air. Hold [fire] and blow!' : 'Stand beside the hole with your back to the middle of it, and wait for him to leap.'), aim: () => (now.mode === 'flies' || now.mode === 'thrown' ? _a.set(me.x, F + high + 30, me.z) : _a.set(HOLE.x, F + 60, HOLE.z)), step: leaps, done: () => now.mode === 'beached' },
        { title: 'There is a hook in his mouth', sub: 'He has a hook in his mouth, that is why he is so cross! Drive over the float at the end of his line, to take it.', enter() { heal(8); clearLobs(); rig.behind = false; now.foe = null; to('waits'); fish.under = false; line.path = cord; line.ends = 'lies'; site.flock.forEach((o, i) => { o.post = { x: POST.x - 150 - i * 30, z: POST.z + 70 + (i % 2) * 30 }; o.face = POST; }); },
            note: () => (now.mode === 'waits' ? 'Drive over the red and white float, to take the end of the line.' : now.mode === 'winds' ? tr`Drive round the old post, always the same way, to wind the line round it. Rounds: ${Math.floor(now.turns * 10) / 10}/2.` : now.mode === 'pulls' ? 'Heave! Heave!' : now.mode === 'free' ? 'He is free now. Turn your back to him and hold [fire], to blow him gently into the hole.' : 'There he swims'), aim: () => (now.mode === 'waits' ? _a.set(FLOAT.x, F + 60, FLOAT.z) : now.mode === 'winds' ? _a.set(POST.x, F + 120, POST.z) : _a.set(me.x, F + 70, me.z)), step: hooked, done: () => false },
    ]);
    function nearestStone() { return site.boulders.filter(b => b.whole).sort((a, b) => far(a, rig.t) - far(b, rig.t))[0] ?? null; } now.stone = nearestStone; now.fish = me; now.stoneAt = stoneAt;
    const progress = () => [now.bonked / 3, now.thrown / LEAP.times * 0.9, now.mode === 'home' ? 0.97 : now.mode === 'free' ? 0.7 : now.mode === 'pulls' ? 0.55 : now.turns * 0.22 + (now.held ? 0.08 : 0)][fight.index];
    return {
        unit, fight, gentle: true, maxHp: 100, hp: () => (unit.hp > 0 ? Math.max(1, 100 * (1 - (fight.index + Math.min(0.99, progress())) / 3)) : 0), angry: () => fight.index === 1, now,
        tick(dt) {
            t += dt; if (unit.hp > 0) fight.step(dt); const dizzy = now.mode === 'dizzy' ? 1 : 0, out = !fish.under; now.x = out ? me.x : fish.x; now.z = out ? me.z : fish.z; now.high = out ? high : 0;
            fish.pose = dizzy ? { swim: 0.3, dizzy: 1, jaw: 0.5, cross: -0.3 } : ended ? { jaw: 0.3, cross: -0.6 } : fight.index === 0 && now.mode === 'stays' ? { jaw: 0.6, cross: 1, swim: 1.4 } : {};
            if (out) { // in the air, or on the ice on his side
                const { root } = fish.m, flies = now.mode === 'flies', k = now.leap?.k ?? 0, lying = !flies && high < 20; root.position.set(me.x, F + high + (flies ? 0 : 19), me.z); root.rotation.set(flies ? -1.05 * Math.cos(Math.min(1, k) * Math.PI) * 0.95 : 0, me.yaw, lying ? 0.25 * Math.sin(t * 0.1) + 0.5 * Math.sin(roll) : roll); const pull = now.mode === 'pulls' && now.ready ? Math.sin(Math.min(1, tug / HOOK.pull * 1.6) * Math.PI) : 0;
                fish.m.pose(t, flies ? { swim: 1.3, arch: 0.9 - Math.abs(k - 0.5), jaw: 0.8, cross: 1 } : { swim: now.mode === 'free' ? 0.8 : 0.35 + 0.5 * Math.max(0, Math.sin(t * 0.03)), arch: -0.25 * Math.max(0, Math.sin(t * 0.09)), jaw: 0.25 + 0.6 * pull + 0.1 * Math.sin(t * 0.1), cross: now.mode === 'free' ? -0.7 : fight.index === 2 ? -0.5 : 0.5, shut: pull > 0.3 ? 1 : 0 }); if (Math.random() < 0.05 * dt && lying) emit(GLOW, me.x + rnd(-60, 60), F + 30, me.z + rnd(-20, 20), { vy: 10, life: 0.6, s0: 2, s1: 0.5, color: WET, a: 0.8 });
            }
            stars.forEach((m, i) => { m.visible = !!dizzy && clock < RAM.dizzy; const a = t * 0.08 + i / 5 * TAU; m.position.set(now.ring.x + Math.sin(a) * 34, F + 52 + Math.sin(t * 0.1 + i) * 5, now.ring.z + Math.cos(a) * 34); m.rotation.y = t * 0.1; }); unit.group.position.set(now.x, F + 40, now.z); if (Math.random() < 0.08 * dt && fish.under && fight.index < 2) emit(PUFF, fish.x, F + 3, fish.z, { vy: 6, life: 0.7, s0: 2, s1: 6, color: WET, a: 0.3 });
        },
        end() { clearLobs(); rig.clear(); rim.visible = fill.visible = false; }, rest() {},
    };
}
