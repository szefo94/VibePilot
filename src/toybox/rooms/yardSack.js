/**
 * The Sack: nobody has taken him out since Christmas, and so he has grown. Three phases (phases.js):
 *   string    he is tied up, the knot sways on top of him. Metal rings off it, but where a brown cube has hit the rats gnaw: three windings, three cubes
 *   maw       untied, he draws in everything that lies about, and the truck too. While he draws he is open: three yellow cubes stop him up
 *   sorted    he bursts, and what was in him was only badly sorted: three small bags run off. The arm catches them, each goes into its own container
 *
 *   spawnSack(site)     → what bosses.js asks of a boss; `now` is what the co-pilot reads
 *   idleSack(site)      → { step(dt) }: he sits on his skip before the fight and watches
 */
import { _playKillConfirm, _playYard, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/bintruck.js';
import { draught } from '../../sim/cubes.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { clearLobs, lob, warn } from './lobs.js';
import { clamp01, near, rnd } from './spaceKit.js';
import { CONTAINERS, SKIP } from './yardMap.js';
import * as M from './yardModels.js';
import { clearOf, far, puffs, sparks, turn, wrap } from './yardPlay.js';

const F = groundLevel, GOLD = [1, 0.8, 0.35], WIND = [0.85, 0.88, 0.95], GOOD = 0x6dff9a, _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** Tied up: how far the knot sways and how fast, from how near a cube hits it, how long the rats gnaw; how often he throws, how long the ring warns, how wide it hits. */
export const KNOT = Object.freeze({ sways: 30, pace: 0.03, hit: 38, gnaws: 170, y: 94 }), THROWS = Object.freeze({ every: 230, warn: 90, hit: 40 });
/** Untied: how long he takes a breath (jaw half open: the warning), draws (and how long until he is wide open), chokes and rests (long enough to fetch a yellow cube and bring it to the front), how much stronger he draws after each cube; how near his mouth a cube has to come; from how near he bites, how many cubes that costs; how near he draws what lies about. */
export const MAW = Object.freeze({ breath: 80, opens: 92, draws: 270, chokes: 84, rests: 300, grows: 0.12, hit: 54, bites: 92, costs: 2, stops: 104, ahead: 40, y: 52, plugs: 3 });
/** The small ones: from how near they run, how fast; how long until they are out of breath, and for how long; how long a cube dazes them. */
export const BAG = Object.freeze({ fears: 240, runs: 2.15, strolls: 0.8, wind: 250, pants: 105, dazed: 200, hit: 40 });
/** Where he sits, one after the other. */
export const SEATS = Object.freeze([{ x: SKIP.x, z: SKIP.z, y: SKIP.h }, { x: -40, z: 60, y: 0 }, { x: 70, z: -150, y: 0 }, { x: 0, z: 40, y: 0 }, { x: 330, z: 40, y: 0 }, { x: 60, z: -250, y: 0 }]);

/** All his joints. sway −1 … 1, press 0 … 1 squashed, wide 0 … 1 the eyes, jaw 0 … 1. */
function pose(m, t, { sway = 0, press = 0, cross = 0, jaw = 0.2, look = 0, swell = 0, shake = 0 }) {
    m.body.rotation.set(0.03 * Math.sin(t * 0.031), 0, -0.2 * sway); m.body.scale.set(1 + 0.12 * press, 1 - 0.16 * press + 0.015 * Math.sin(t * 0.06), 1 + 0.12 * press); m.body.position.x = shake * Math.sin(t * 1.7) * 2; m.swell(swell); m.neck.rotation.z = -0.34 * sway; m.neck.scale.y = 1 + 0.06 * Math.sin(t * 0.09);
    const shut = t % 190 < 7; m.eyes.forEach(g => { g.position.x = Math.sign(g.position.x) * 15 + look * 2; }); m.lids.forEach((g, i) => { g.position.y = shut ? 7 : 15 - cross * 2; g.rotation.z = (i ? -1 : 1) * cross * -0.34; }); m.mouth.scale.y = 0.4 + jaw * 1.4;
}
export function idleSack(site) {
    const m = site.sack; let t = 0, hum = 200; m.root.position.set(SKIP.x, F + SKIP.h, SKIP.z); m.root.rotation.y = Math.PI;
    return { step(dt) { t += dt; const a = Math.atan2(rig.t.x - SKIP.x, rig.t.z - SKIP.z); m.root.rotation.y = turn(m.root.rotation.y, Math.PI + 0.5 * wrap(a - Math.PI), 0.02 * dt); pose(m, t, { sway: 0.25 * Math.sin(t * 0.02), cross: 0.5, jaw: 0.15 + 0.15 * Math.sin(t * 0.04) }); if ((hum -= dt) <= 0) { hum = rnd(500, 900); if (Math.hypot(rig.t.x - SKIP.x, rig.t.z - SKIP.z) < 420) _playYard('grumble'); } } };
}

/** One of the three he was made of. */
function makeBag(site, kind, from, a) {
    const m = M.bag(kind), box = site.boxes[kind]; scene.add(m.root); let yaw = a, walk = 0, wind = 60, pant = 0, dazed = 0, hop = { ...from, t: 0, to: { x: from.x + Math.sin(a) * 210, z: from.z + Math.cos(a) * 210 } }, t = 0, tap = 0, goal = null; clearOf(hop.to, 26, 0);
    const me = { kind, x: from.x, y: 0, z: from.z, r: 15, keeps: true, stops: false, mode: 'flies', get dazed() { return dazed > 0 || pant > 0; }, at: new THREE.Vector3(),
        held(gx, gy, gz) { me.mode = me.mode === 'in' ? 'in' : 'held'; me.x = gx; me.z = gz; m.root.position.set(gx, gy - 24, gz); m.root.rotation.set(0.14 * Math.sin(t * 0.5), rig.t.heading, 0.2 * Math.sin(t * 0.37)); }, daze() { dazed = BAG.dazed; _playYard('squeal'); sparkle(_a.set(me.x, F + 50, me.z), GOLD, 12); },
        home() { me.mode = 'in'; box.wants = 0.45; m.root.position.set(box.x + 8, F + 34, box.z); m.root.rotation.set(0, Math.PI / 2, 0); m.root.scale.setScalar(0.9); for (const g of m.legs) g.visible = false; },
        step(dt) {
            t += dt; if (me.mode === 'in') { m.body.position.y = 8 + Math.abs(Math.sin(t * 0.09)) * 3; return; } if (me.mode === 'held') { m.legs.forEach((g, k) => { g.rotation.x = Math.sin(t * 0.6 + k * Math.PI) * 0.8; }); me.at.set(me.x, F + 60, me.z); return; }
            if (hop) { hop.t += dt; const k = Math.min(1, hop.t / 48); me.x = hop.x + (hop.to.x - hop.x) * k; me.z = hop.z + (hop.to.z - hop.z) * k; m.root.position.set(me.x, F + 40 * (1 - k) + 110 * 4 * k * (1 - k), me.z); m.root.rotation.x = 6.28 * k; if (k >= 1) { hop = null; me.mode = 'free'; m.root.rotation.x = 0; } me.at.copy(m.root.position); return; }
            const d = far(me, rig.t); let v = 0, to = yaw; if (dazed > 0) dazed -= dt; else if (pant > 0) { if ((pant -= dt) <= 0) wind = 0; }
            else if (d < BAG.fears) { v = BAG.runs; to = Math.atan2(me.x - rig.t.x, me.z - rig.t.z); for (const o of site.boxesList) { const q = far(me, o); if (q < 90) to = turn(to, Math.atan2(me.x - o.x, me.z - o.z), 0.8 * (1 - q / 90)); } if (Math.abs(me.x) > 560 || Math.abs(me.z) > 460) to = turn(to, Math.atan2(-me.x, -me.z), 1.25); if ((wind += dt) > BAG.wind) { pant = BAG.pants; _playYard('pant'); } }
            else { wind = Math.max(0, wind - dt); if (!goal || far(goal, me) < 30 || (goal.t -= dt) < 0) goal = { x: rnd(-420, 480), z: rnd(-400, 200), t: 300 }; to = Math.atan2(goal.x - me.x, goal.z - me.z); v = BAG.strolls; }
            if (v) { yaw = turn(yaw, to, 0.12 * dt); me.x += Math.sin(yaw) * v * dt; me.z += Math.cos(yaw) * v * dt; clearOf(me, 17); walk += 0.17 * v * dt; if ((tap -= dt) <= 0) { tap = 20 / v; if (d < 380) _playYard('tap'); } } else if (Math.random() < 0.1 * dt) emit(GLOW, me.x + rnd(-14, 14), F + 46, me.z + rnd(-14, 14), { vy: 12, life: 0.7, s0: 3, s1: 1, color: GOLD, a: 0.9 });
            const s = v ? Math.sin(walk) : 0; m.root.position.set(me.x, F + Math.abs(s) * 4, me.z); m.root.rotation.set(0, yaw, 0.08 * s); m.legs.forEach((g, k) => { g.rotation.x = (k ? -1 : 1) * 0.9 * s; }); m.body.scale.set(1, me.dazed ? 0.9 + 0.08 * Math.sin(t * 0.25) : 1, 1); me.at.set(me.x, F + 60, me.z);
        } };
    return me;
}

export function spawnSack(site) {
    const m = site.sack, unit = makeUnit({ group: new THREE.Group(), name: 'The Sack', hp: 100, color: '#8fb0d8', xp: 400, boss: true, radius: 50, think() {}, resist: () => 0 }); unit.userData.decoy = true;
    const now = { mode: 'rise', x: SKIP.x, z: SKIP.z, y: SKIP.h, yaw: Math.PI, strands: 0, plugs: 0, sorted: 0, hits: 0, bitten: 0, knot: { x: SKIP.x, z: SKIP.z }, maw: { x: 0, z: 0 }, foe: null, bags: [], open: false, gnaw: 0 };
    let t = 0, clock = 0, sway = 0, throws = 60, hop = null, swell = 0, press = 0, jaw = 0.2, shake = 0, howl = 0, ended = false, seat = 0, flung = 0; const spare = [];
    const to = mode => { now.mode = mode; clock = 0; }, flat = (r0, r1, color) => { const g = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); g.renderOrder = 5; g.visible = false; g.userData.noHit = true; scene.add(g); return g; }, ring = flat(0.9, 1, GOOD);
    const marks = (x, y, z, r, color = GOOD) => { ring.visible = true; ring.position.set(x, F + y, z); ring.scale.setScalar(r * (1 + 0.05 * Math.sin(t * 0.15))); ring.material.color.setHex(color); };
    const hops = n => { seat = n; const q = SEATS[n]; hop = { x: now.x, y: now.y, z: now.z, q, t: 0 }; site.block = null; _playYard('boing'); }, looks = (dt, v = 0.03) => { now.yaw = turn(now.yaw, Math.atan2(rig.t.x - now.x, rig.t.z - now.z), v * dt); };
    /** The truck is hit: pushed, and something falls off. */
    function bump(x, z, v, costs) { const dx = rig.t.x - x, dz = rig.t.z - z, d = Math.hypot(dx, dz) || 1; rig.shove(dx / d * v, dz / d * v); now.hits++; addShake(0.35); puffs(rig.t.x, rig.t.z, 8, 60); return site.spill(costs); }
    /** The rats come for whatever smells of peel, and go home when it is gone. */
    function rats(dt) {
        const busy = now.mode === 'gnawed' && !hop; site.rats.forEach((o, i) => { if (busy) { const a = i / 6 * 6.28, r = now.y ? 70 : 52; if (o.mode === 'gnaw') { const k = i / 6 * 6.28 + t * 0.012; o.x = now.knot.x + Math.sin(k) * 15; o.z = now.knot.z + Math.cos(k) * 15; o.y = now.y + KNOT.y - 6 + Math.sin(t * 0.4 + i) * 2; o.yaw = k + Math.PI; return; } if (o.hops) return; o.mode = 'run'; if (o.goes(now.x + Math.sin(a) * r, now.z + Math.cos(a) * r, 4.4, dt, 26)) o.jump(now.knot.x + Math.sin(a) * 15, now.y + KNOT.y - 6, now.knot.z + Math.cos(a) * 15, 26, () => { o.mode = 'gnaw'; }); } else if (o.mode === 'gnaw') { o.mode = 'run'; o.jump(now.x + Math.sin(i) * 86, 0, now.z + Math.cos(i) * 86, 24); } else if (o.mode === 'run' && !o.hops && o.homeward(dt)) o.mode = 'sit'; });
        return site.rats.filter(o => o.mode === 'gnaw').length;
    }

    // --- 1: the string ---------------------------------------------------------------------------------------------------------------------------
    function string(dt) {
        clock += dt; const biting = rats(dt); looks(dt); ring.visible = false; if (hop) return; throws -= dt;
        if (now.mode === 'rise') { if (clock > 50) to('tied'); return; }
        if (now.mode === 'gnawed') {
            sway = near(sway, 0.25 * Math.sin(t * 0.2), 0.05 * dt); if (biting) { now.gnaw += dt * Math.min(1, biting / 4); shake = 0.6; if ((howl -= dt) <= 0) { howl = 16; _playYard('gnaw'); } if (Math.random() < 0.3 * dt) emit(PUFF, now.knot.x + rnd(-8, 8), F + now.y + KNOT.y, now.knot.z + rnd(-8, 8), { vx: rnd(-20, 20), vy: 12, vz: rnd(-20, 20), g: 60, life: 0.7, s0: 2, s1: 3, color: [0.85, 0.66, 0.4], a: 0.9 }); }
            if (now.gnaw > KNOT.gnaws) { m.strands[2 - now.strands].visible = false; now.strands++; now.gnaw = 0; heal(5); _playYard('snap'); _playKillConfirm(); addShake(0.3); throws = 100; if (now.strands < 3) { banner(tr`String ${now.strands}/3`, now.strands === 1 ? 'He is coming down from his skip!' : 'One more'); to('tied'); hops(now.strands); } else { m.knot.visible = false; to('loose'); } } return;
        }
        if (now.mode === 'loose') return; sway = Math.sin(t * KNOT.pace) * (now.strands ? 1 : 0.8); marks(now.knot.x, now.y + KNOT.y + 2, now.knot.z, KNOT.hit * 0.8, 0xffd86a); if (throws <= 0) flings();
        if (now.y === 0 && far(rig.t, now) < 78) { bump(now.x, now.z, 4.4, 0); press = 1; _playYard('boing'); }
    }
    function flings() { // whatever he finds in himself
        throws = THROWS.every - 14 * now.strands; press = 0.8; const x = rig.t.x + rig.t.vx * 40, z = rig.t.z + rig.t.vz * 40, b = spare.pop() ?? M.litter(flung++); now.foe = { x, z, t: THROWS.warn }; warn(x, z, THROWS.hit, THROWS.warn); _playYard('fling');
        lob(b, _a.set(now.x, F + now.y + 80, now.z), _b.set(x, F + 6, z), { time: THROWS.warn, up: 90, gone: q => spare.push(q), land(ax, az) { now.foe = null; _playYard('splat'); puffs(ax, az, 9); if (Math.hypot(rig.t.x - ax, rig.t.z - az) < THROWS.hit + 14 && bump(ax, az, 2.6, 1)) site.say('hit', 'A cube has fallen off!', 'Nothing is lost: drive past it and she takes it again'); } });
    }

    // --- 2: the maw -------------------------------------------------------------------------------------------------------------------------------
    function maw(dt) {
        clock += dt; rats(dt); now.open = now.mode === 'draws' && clock > MAW.opens; ring.visible = false; if (hop) return; const d = far(rig.t, now);
        if (now.mode === 'loose') { if (clock > 70) to('rests'); } // (first a rest: the cubes for the string were brown ones)
        else if (now.mode === 'breath') { looks(dt, 0.06); press = near(press, 0.9, 0.05 * dt); jaw = near(jaw, 0.5, 0.02 * dt); if (clock < dt * 1.5) _playYard('breath'); if (clock > MAW.breath) { to('draws'); howl = 0; } }
        else if (now.mode === 'draws') {
            looks(dt, 0.02); jaw = near(jaw, 1, 0.5 / MAW.opens * dt); press = 0; shake = 0.35; if ((howl -= dt) <= 0) { howl = 34; _playYard('suck'); } marks(now.maw.x, MAW.y + 26, now.maw.z, now.open ? 34 : 20, now.open ? GOOD : 0xff5a4a); if (now.open && clock - dt <= MAW.opens) _playYard('ready');
            const v = draught(d) * (1 + MAW.grows * now.plugs) * Math.min(1, clock / 40) * dt; if (d > 1) rig.drawn((now.x - rig.t.x) / d * v * 0.1, (now.z - rig.t.z) / d * v * 0.1);
            for (const c of site.cubes) if (c.mode === 'lie') { const q = far(c, now); if (q < MAW.stops) continue; const k = draught(q) * 1.3 * dt; c.x += (now.x - c.x) / q * k; c.z += (now.z - c.z) / q * k; } // (up to his feet, where the arm can have it again: only what is shot goes in)
            for (let i = 0; i < 2; i++) if (Math.random() < 0.7 * dt) { const a = now.yaw + rnd(-1.5, 1.5), r = rnd(140, 400), q = r / 46; emit(PUFF, now.x + Math.sin(a) * r, F + rnd(4, 60), now.z + Math.cos(a) * r, { vx: -Math.sin(a) * r * 1.1, vy: rnd(-4, 24), vz: -Math.cos(a) * r * 1.1, life: Math.min(0.85, q), s0: 3, s1: 5, color: WIND, a: 0.55 }); }
            if (d < MAW.bites) { now.bitten++; to('bites'); _playYard('gulp'); bump(now.x, now.z, 0, 0); } else if (clock > MAW.draws) to('rests');
        }
        else if (now.mode === 'bites') { jaw = 0.2; press = 0.6; const a = Math.atan2(rig.t.x - now.x, rig.t.z - now.z); rig.t.px = rig.t.pz = 0; rig.t.v *= Math.pow(0.7, dt); if (clock > 34) { bump(now.x - Math.sin(a), now.z - Math.cos(a), 15, MAW.costs); _playYard('spit'); press = 0; site.say('bite', 'He has spat you out!', 'Keep your distance, and drive away from him while he draws'); to('rests'); } }
        else if (now.mode === 'chokes') { shake = 1.4; jaw = 0.5; swell = near(swell, now.plugs / MAW.plugs, 0.02 * dt); if (Math.random() < 0.3 * dt) emit(PUFF, now.maw.x, F + MAW.y, now.maw.z, { vx: rnd(-20, 20), vy: 20, vz: rnd(-20, 20), life: 0.8, s0: 4, s1: 12, color: WIND, a: 0.5 }); if (clock > MAW.chokes) { to('rests'); hops(3 + now.plugs); } }
        else if (now.mode === 'rests') { if (now.plugs && clock > 30 && clock - dt <= 30) flings(); looks(dt, 0.04); jaw = near(jaw, 0.35, 0.02 * dt); press = near(press, 0.3 + 0.2 * Math.sin(t * 0.14), 0.03 * dt); if (clock > MAW.rests) to('breath'); }
        if (d < 76 && now.mode !== 'bites') bump(now.x, now.z, 3.4, 0);
    }
    function swallows(c) {
        c.mode = 'gone'; scene.remove(c.root); if (c.kind !== 'metal') { _playYard('gulp'); site.say('soft', 'Down it goes, and nothing happens', 'Only a yellow one is hard enough to stick'); return; }
        now.plugs++; to('chokes'); heal(5); _playYard('choke'); _playKillConfirm(); addShake(0.3); sparks(now.maw.x, MAW.y, now.maw.z, 18); if (now.plugs < MAW.plugs) banner(tr`Stopped up ${now.plugs}/3`, now.plugs === 1 ? 'He swells. Shoot two more yellow cubes into his mouth.' : 'Shoot one more in, and he bursts.');
    }

    // --- 3: sorted --------------------------------------------------------------------------------------------------------------------------------
    function burst() {
        hop = null; clearLobs(); to('sorting'); ring.visible = false; m.root.visible = false; site.block = null; now.open = false; _playYard('burst'); addShake(0.6); puffs(now.x, now.z, 26, 160, [0.35, 0.38, 0.45]); sparkle(_a.set(now.x, F + 60, now.z), GOLD, 40);
        now.bags = CONTAINERS.map(({ kind }, i) => makeBag(site, kind, { x: now.x, z: now.z }, now.yaw + 1.2 + i * 2.1)); site.lifts = () => (rig.hand ? [] : now.bags.filter(o => o.mode === 'free')); for (const o of site.mushes) o.left = Math.min(o.left, 60);
    }
    function sorting(dt) {
        clock += dt; rats(dt); ring.visible = false; for (const o of now.bags) o.step(dt); const o = rig.hand; for (const k in site.boxes) if (!now.bags.some(b => b.kind === k && b.mode === 'in')) site.boxes[k].wants = o?.kind === k ? 1 : 0;
        if (o) { const box = site.boxes[o.kind]; marks(box.x + 60, 3, box.z, 46); if (!rig.gives && far(rig.t, box) < 122) { _playYard('hum'); rig.give({ x: box.x, y: 74, z: box.z }, () => { o.home(); now.sorted++; heal(6); _playYard('lid'); _playKillConfirm(); sparkle(_a.set(box.x, F + 80, box.z), GOLD, 26); if (now.sorted < 3) banner(tr`Sorted ${now.sorted}/3`, now.sorted === 1 ? 'Two more bags are running about. Catch them, too.' : 'One more'); else { to('home'); } }); } }
        if (now.mode === 'home') {
            if (clock - dt <= 30 && clock > 30) { _playYard('fanfare'); heal(10); banner('Taken out at last', 'He was never bad. Only badly sorted'); site.keeper.cheer = 400; for (const b of CONTAINERS) sparkle(_a.set(b.x, F + 90, b.z), GOLD, 30); }
            if (unit.hp > 0 && clock > 230) unit.hp = 0;
        }
    }
    site.catches = c => {
        if (hop) return false; const p = fight.index;
        if (p === 0 && now.mode === 'tied') { if (far(c, now.knot) > KNOT.hit) return false; if (c.kind === 'bio') { c.mode = 'gone'; scene.remove(c.root); now.gnaw = 0; to('gnawed'); _playYard('splat'); puffs(now.knot.x, now.knot.z, 6, 40, [0.55, 0.68, 0.25]); site.rats[0].squeals(); site.say('gnaw', 'Peel on the knot!', 'That brings the rats. Keep clear while they gnaw'); return true; } sparks(now.knot.x, now.y + KNOT.y, now.knot.z, 8); _playYard(c.kind === 'metal' ? 'clang' : 'thud'); site.say('hard', 'The knot is too hard for that', 'But who has sharp teeth, and comes for brown cubes?'); site.falls(c, now.x, now.z, 104); return true; }
        if (p === 1) { if (far(c, now.maw) > MAW.hit && far(c, now) > 50) return false; if (now.open) { swallows(c); return true; } _playYard('boing'); press = 0.8; site.falls(c, now.x, now.z, 110); site.say('shut', 'His mouth is shut', 'Wait until the ring in it is green'); return true; }
        if (p === 2) { const o = now.bags.filter(b => b.mode === 'free').find(b => far(b, c) < BAG.hit); if (o) o.daze(); return false; } return false;
    };
    site.overs = (x, z) => { if (hop || !ring.visible) return null; const p = fight.index; if (p === 0 && far({ x, z }, now.knot) < KNOT.hit + 6) return now.y + KNOT.y; if (p === 1 && (far({ x, z }, now.maw) < MAW.hit || far({ x, z }, now) < 50)) return MAW.y; return null; };
    const mode = (list, or) => list[now.mode] ?? or, brown = () => (rig.rack.list.includes('bio') ? (rig.rack.list.at(-1) === 'bio' ? 'Brown cube onto the knot' : 'Press [missile] until the brown cube is in front.') : 'You need a brown cube. The caretaker puts out a bin: fetch it.'), yellow = () => (rig.rack.list.includes('metal') ? (rig.rack.list.at(-1) === 'metal' ? 'Yellow cube into his mouth, NOW' : 'Press [missile] until the yellow cube is in front.') : 'You need a yellow cube: pick one up');
    const fight = phases(() => unit.hp, [
        { note: () => mode({ gnawed: 'The rats are gnawing at him. Keep clear of what he throws meanwhile.' }, brown()), aim: () => _a.set(now.x, F + now.y + 120, now.z), enter() { playBossRoar(); }, step: string, done: () => now.mode === 'loose' && clock > 40 && !hop },
        { title: 'He is untied!', sub: 'He draws in everything, and you too. Shoot a yellow cube into his mouth while it is open: metal sticks in it.', enter() { m.maw.visible = true; m.neck.visible = m.face.visible = false; _playYard('roar'); addShake(0.4); clearLobs(); now.foe = null; heal(8); to('loose'); hops(3); }, note: () => mode({ draws: now.open ? yellow() : 'He draws in the air! Drive away from him, and shoot when the ring is green.', chokes: 'It sticks! He swells', bites: 'Caught!' }, rig.rack.list.includes('metal') ? 'He is about to open his mouth. Get a yellow cube to the front with [missile].' : yellow()), aim: () => _a.set(now.x, F + 120, now.z), step: maw, done: () => now.plugs >= MAW.plugs && now.mode === 'chokes' && clock > 60 },
        { title: 'He was only badly sorted', sub: 'He has burst into three small bags. Stop beside each to pick it up, and take it to the container of its colour.', enter: () => { heal(8); burst(); }, note: () => (now.mode === 'home' ? 'All sorted' : rig.hand ? { paper: 'This bag is paper. Take it to the blue container.', metal: 'This bag is metal. Take it to the yellow container.', bio: 'This bag is peel. Take it to the brown container.' }[rig.hand.kind] : 'Drive up beside one of the bags: the arm catches it. They run away, but they tire quickly.'), aim: () => { const o = rig.hand; if (o) { const b = site.boxes[o.kind]; return _a.set(b.x, F + 90, b.z); } const b = now.bags.filter(q => q.mode !== 'in').sort((p, q) => far(p, rig.t) - far(q, rig.t))[0]; return b ? b.at : _a.set(now.x, F + 60, now.z); }, step: sorting, done: () => false },
    ]);
    const progress = () => [(now.strands + clamp01(now.gnaw / KNOT.gnaws) * 0.9) / 3, now.plugs / 3, now.mode === 'home' ? 0.96 : now.sorted / 3][fight.index];
    function moves(dt) {
        if (hop) { hop.t += dt; const k = Math.min(1, hop.t / 52); now.x = hop.x + (hop.q.x - hop.x) * k; now.z = hop.z + (hop.q.z - hop.z) * k; now.y = hop.y + (hop.q.y - hop.y) * k + 90 * 4 * k * (1 - k); press = k < 0.1 ? 0.5 : -0.4 * Math.sin(k * Math.PI); if (k >= 1) { hop = null; now.y = SEATS[seat].y; press = 1; _playYard('stomp'); addShake(0.45); puffs(now.x, now.z, 16, 90); for (const c of site.cubes) if (c.mode === 'lie' && far(c, now) < 74) { const a = Math.atan2(c.x - now.x, c.z - now.z); c.x = now.x + Math.sin(a) * 96; c.z = now.z + Math.cos(a) * 96; } if (far(rig.t, now) < 90) bump(now.x, now.z, 6, 0); } }
        if (now.foe && (now.foe.t -= dt) <= 0) now.foe = null;
        const s = Math.sin(now.yaw), c = Math.cos(now.yaw), off = -KNOT.sways * sway; now.knot.x = now.x - c * off; now.knot.z = now.z + s * off; now.maw.x = now.x + s * MAW.ahead; now.maw.z = now.z + c * MAW.ahead;
        if (fight.index < 2) { site.block = hop || now.y ? null : { x: now.x, z: now.z, r: 46 }; if (now.mode !== 'draws') { press = near(press, 0, 0.03 * dt); jaw = near(jaw, 0.25, 0.02 * dt); } if (fight.index === 1) sway = near(sway, 0, 0.05 * dt); m.root.position.set(now.x, F + now.y, now.z); m.root.rotation.y = now.yaw; pose(m, t, { sway, press, cross: 0.9, jaw, swell, shake }); m.maw.scale.setScalar(0.55 + 0.45 * jaw); shake = near(shake, 0, 0.06 * dt); }
    }
    site.boxesList = Object.values(site.boxes);
    return {
        unit, fight, gentle: true, maxHp: 100, hp: () => (unit.hp > 0 ? Math.max(1, 100 * (1 - (fight.index + progress()) / 3)) : 0), angry: () => fight.index === 1, now,
        tick(dt) { t += dt; if (unit.hp > 0) fight.step(dt); moves(dt); unit.group.position.set(now.x, F + now.y + 60, now.z); },
        end() { ended = true; clearLobs(); ring.visible = false; site.catches = site.overs = null; rig.clear(); }, rest(dt) { t += dt; if (ended) for (const o of now.bags) o.step(dt); }, begins() { to('rise'); },
    };
}
