/**
 * Lady Midday (południca), who walks through the corn at noon, when everybody should be lying in the shade. This year nobody rested, and nobody
 * left her the last sheaf. Three phases (phases.js), and no shot is fired:
 *   whirl     she is a whirlwind of fire, and glides back to the middle of the field. Water pushes her: three times into the ditch, and each time she drinks
 *   mirage    the air shimmers, and there are four of her. Only the real one has a shadow. The others are nothing but heat
 *   sheaf     she has cooled down, and tells what she wants: the combine mows round the last sheaf, and leaves it standing
 *
 *   spawnLady(site, ride)   → what bosses.js asks of a boss; `now` is what the co-pilot reads
 *   idleLady(site)          → { step(dt) }: she stands in the burning field before the fight, and looks on
 */
import { _playCamp, _playKillConfirm, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, SPARK, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig as farm } from '../../player/vehicles/farm.js';
import { JET, rig as truck } from '../../player/vehicles/firetruck.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { brand } from './campModels.js';
import { steam, turn } from './campPlay.js';
import { clearLobs, lob, warn } from './lobs.js';
import { clamp01, near, rnd } from './spaceKit.js';
import { PLOT } from './wheatMap.js';
import { lady, whirl } from './wheatModels.js';

const F = groundLevel, WET = [0.7, 0.9, 1], _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** The whirl: where she glides back to and how fast, how fast water pushes her, how often into the ditch, how near is too near; what she throws. */
export const WHIRL = Object.freeze({ x: 20, z: -70, back: 0.24, push: 2.1, drinks: 3, hot: 50, every: 290, warn: 105, hit: 42, costs: 0.14 });
/** The mirage: how many of her, how far from the middle, how fast they go round, how much water one takes, how often the real one has to be found. */
export const MIRAGE = Object.freeze({ x: -40, z: -70, count: 4, far: 150, turns: 0.0034, drinks: 64, finds: 3, rests: 110, costs: 0.12 });
/** The last plot: how much of it has to be mown. */
export const SHEAF = Object.freeze({ mown: 0.86, rains: 270 });

/** All her joints: arms 0 down … 1 wide; cross −1 … 1; how open her mouth is; how strongly she sways. */
function pose(m, t, { arms = 0.15, cross = 0, open = 0.3, sway = 1, sad = 0 }) {
    m.body.position.y = 7 + Math.sin(t * 0.045) * 3.4; m.body.rotation.z = 0.035 * sway * Math.sin(t * 0.03); m.body.rotation.x = 0.03 * Math.sin(t * 0.021); m.skirt.rotation.y = 0.1 * Math.sin(t * 0.026); m.hair.rotation.x = -0.05 - 0.07 * sway * (1 + Math.sin(t * 0.06)) / 2; m.hair.rotation.z = 0.05 * sway * Math.sin(t * 0.041);
    m.arms.forEach((g, i) => { const s = i ? 1 : -1; g.rotation.z = s * (0.2 + 1.25 * arms + 0.06 * Math.sin(t * 0.05 + i)); g.rotation.x = -0.25 - 0.2 * arms; }); m.eyes.forEach(e => { e.scale.y = t % 230 < 7 ? 0.1 : 1 - 0.35 * sad; }); m.brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * (0.45 * cross); b.position.y = 5.2 - 0.8 * Math.max(0, cross); }); m.mouth.scale.set(1, 0.25 + open, 1);
}
const face = (m, x, z, dt, k = 0.05) => { m.root.rotation.y = turn(m.root.rotation.y, Math.atan2(x - m.root.position.x, z - m.root.position.z), k * dt); };

export function idleLady(site) {
    const m = site.lady = lady(); let t = 0; m.root.position.set(0, F, 420); m.root.rotation.y = Math.PI; m.root.scale.setScalar(1.35); scene.add(m.root);
    return { step(dt) { t += dt; const r = site.rides === 'firetruck' ? truck.t : farm.t; face(m, r.x, r.z, dt, 0.02); pose(m, t, { cross: 0.7, arms: 0.35 + 0.2 * Math.sin(t * 0.013), open: 0.2 }); m.glow(0.25 + 0.1 * Math.sin(t * 0.05), 0.86 + 0.12 * Math.sin(t * 0.07)); m.shadow.visible = true; } };
}

export function spawnLady(site, ride) {
    const real = site.lady ?? lady(), storm = whirl(), others = Array.from({ length: MIRAGE.count - 1 }, () => { const m = lady(); m.shadow.visible = false; m.glow(0, 0); scene.add(m.root); return m; }), all = [real, ...others]; scene.add(real.root, storm.root); storm.root.visible = false;
    const unit = makeUnit({ group: new THREE.Group(), name: 'Lady Midday', hp: 100, color: '#ffcf5a', xp: 400, boss: true, radius: 48, think() {}, resist: () => 0 }); unit.userData.decoy = true;
    const now = { mode: 'comes', x: real.root.position.x, z: real.root.position.z, drinks: 0, finds: 0, wrong: 0, figures: [], throw: null, get share() { return site.plot.share; } }, told = {}, spare = []; let t = 0, clock = 0, wet = 0, cool = 0, throws = 150, hop = null, y = 0, spin = 0, rest = 0, fizz = 0, rains = false;
    const say = (key, ...line) => { if (!told[key]) { told[key] = true; banner(...line); } }, mine = (x = now.x, z = now.z) => Math.hypot(truck.t.x - x, truck.t.z - z);
    const flat = (r, color) => { const g = new THREE.Mesh(new THREE.RingGeometry(r - 4, r, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false })); g.renderOrder = 5; g.visible = false; g.userData.noHit = true; scene.add(g); return g; }, round = flat(PLOT.r + 6, 0x6dff9a), keep = flat(PLOT.keep, 0xffd86a);
    const leap = (x, z, up, time, then) => { hop = { x0: now.x, z0: now.z, x, z, up, time, t: 0, then }; };

    // --- 1: the whirlwind ------------------------------------------------------------------------------------------------------------------------
    function drinks() {
        now.drinks++; wet = 0; cool = now.drinks / WHIRL.drinks; steam(now.x, F + 20, now.z, 26, 60); for (let k = 0; k < 24; k++) emit(PUFF, now.x + rnd(-20, 20), F + 4, now.z + rnd(-20, 20), { vx: rnd(-50, 50), vy: rnd(60, 130), vz: rnd(-50, 50), g: 150, life: 1.1, s0: 4, s1: 9, color: WET, a: 0.8 }); _playCamp('choke'); addShake(0.3); heal(4);
        if (now.drinks < WHIRL.drinks) banner(['', 'She has drunk, and cools down a little', 'More blue than red already'][now.drinks], 'She glides back to the middle of the field. Push her again'); leap(WHIRL.x, WHIRL.z, 70, 70, () => { throws = 120; });
    }
    function blows(dt) {
        clock += dt; if (hop) return; const { t: r } = truck, dx = now.x - r.x, dz = now.z - r.z, d = Math.hypot(dx, dz) || 1;
        if (now.mode === 'comes') { now.mode = 'whirl'; leap(WHIRL.x, WHIRL.z, 60, 90, () => { playBossRoar(); throws = 170; }); return; }
        wet = Math.max(0, wet - dt); if (wet > 0) { now.x += dx / d * WHIRL.push * dt; now.z += dz / d * WHIRL.push * dt; if ((fizz -= dt) <= 0) { fizz = 22; _playCamp('hiss'); steam(now.x, F + 50, now.z, 3, 30); } } else { const hx = WHIRL.x + 50 * Math.sin(clock * 0.011) - now.x, hz = WHIRL.z + 60 * Math.cos(clock * 0.008) - now.z, h = Math.hypot(hx, hz) || 1, v = Math.min(h, WHIRL.back * dt); now.x += hx / h * v; now.z += hz / h * v; }
        now.x = Math.max(-640, now.x); now.z = Math.max(-275, Math.min(170, now.z)); if (now.x > 262 && now.z < 175) { drinks(); return; } now.x = Math.min(now.x, 266);
        if (mine() < WHIRL.hot + 14 && site.scorch(now.x, now.z, 0.1)) say('hot', 'Too close, that is hot!', 'It costs you water. The jet reaches farther than she does');
        flings(dt, now, d);
    }
    /** Burning straw flies from there to where he is about to be; a ring shows where. */
    function flings(dt, from, d) {
        const { t: r } = truck; if ((throws -= dt) > 0 || d > 520) return;
        throws = WHIRL.every * rnd(0.9, 1.15); const x = r.x + r.vx * 40, z = r.z + r.vz * 40, b = spare.pop() ?? brand(); b.scale.setScalar(1.4); warn(x, z, WHIRL.hit, WHIRL.warn); now.throw = { x, z, t: WHIRL.warn }; _playCamp('fling');
        lob(b, _a.set(from.x, F + 110, from.z), _b.set(x, F + 6, z), { time: WHIRL.warn, up: 60, gone: q => spare.push(q), land(ax, az) { _playCamp('thump'); addShake(0.2); for (let k = 0; k < 10; k++) emit(SPARK, ax, F + 6, az, { vx: rnd(-60, 60), vy: rnd(20, 80), vz: rnd(-60, 60), g: 90, life: 0.8, s0: 3, s1: 1, color: [1, 0.6, 0.2], a: 1 }); if (mine(ax, az) < WHIRL.hit + 12) { site.shoved = 0; site.scorch(ax, az, WHIRL.costs); say('straw', 'Out of the ring!', 'The ring fills up before the burning straw comes down'); } } });
    }

    // --- 2: four of her ----------------------------------------------------------------------------------------------------------------------------
    function deal() { const start = rnd(0, 6.28), who = [0, 1, 2, 3].sort(() => Math.random() - 0.5); now.figures = who.map((k, i) => ({ m: all[k], real: k === 0, a: start + i * Math.PI / 2, soak: 0, gone: false, see: 0, x: 0, z: 0 })); rest = MIRAGE.rests; now.mode = 'mirage'; for (const o of now.figures) seat(o, 1); }
    function seat(o, dt) { o.a += MIRAGE.turns * (1 + 0.5 * now.finds) * dt; o.x = MIRAGE.x + Math.sin(o.a) * MIRAGE.far; o.z = MIRAGE.z + Math.cos(o.a) * MIRAGE.far * 0.8; o.m.root.position.set(o.x, F, o.z); if (o.real) { now.x = o.x; now.z = o.z; } }
    function shimmer(dt) {
        clock += dt; if (hop) return; rest = Math.max(0, rest - dt); const from = now.figures[Math.floor(clock / 40) % 4]; if (!from.gone) flings(dt, from, mine(from.x, from.z)); // (any of the four may throw: it gives nobody away)
        for (const o of now.figures) {
            seat(o, dt); o.see = near(o.see, o.gone ? 0 : 1, 0.02 * dt); face(o.m, truck.t.x, truck.t.z, dt, 0.2); o.m.shadow.visible = o.real; o.m.shadow.material.opacity = 0.62 * o.see; if (o.real) site.shade.value.set(o.x, o.z, 78, 0.86 * o.see); /* (it lies on the ears of the wheat as well) */ o.m.glow(0.3 + clamp01(o.soak / MIRAGE.drinks) * 0.5, o.see * (o.gone ? 1 : 0.94 + 0.05 * Math.sin(t * 0.07 + o.a))); o.soak = Math.max(0, o.soak - 0.2 * dt); if (o.gone || o.soak < MIRAGE.drinks || rest > 0) continue;
            if (o.real) { now.finds++; steam(o.x, F + 50, o.z, 26, 60); _playCamp('choke'); heal(5); addShake(0.25); cool = 1; if (now.finds < MIRAGE.finds) { banner(tr`Found: ${now.finds}/${MIRAGE.finds}`, 'She mixes with the others once more. Look for the shadow'); for (const q of now.figures) q.m.glow(0, 0); deal(); } return; }
            o.gone = true; now.wrong++; _playCamp('fizz'); for (let k = 0; k < 26; k++) emit(SPARK, o.x, F + rnd(10, 100), o.z, { vx: rnd(-90, 90), vy: rnd(-10, 90), vz: rnd(-90, 90), g: 60, life: 1, s0: 4, s1: 1, color: [1, 0.75, 0.3], a: 1 }); if (mine(o.x, o.z) < 235) { site.shoved = 0; site.scorch(o.x, o.z, MIRAGE.costs); } say('air', 'Nothing but hot air', 'The real one has a shadow at her feet, the others have none');
        }
    }

    // --- 3: the last sheaf ------------------------------------------------------------------------------------------------------------------------------
    const STAND = { x: PLOT.x - 40, z: PLOT.z + PLOT.r + 62 };
    function asks(dt) {
        clock += dt; if (hop) return; const a = now.mode === 'glad'; round.visible = keep.visible = !a; round.position.set(PLOT.x, F + 3, PLOT.z); keep.position.copy(round.position); keep.scale.setScalar(1 + 0.05 * Math.sin(t * 0.12));
        if (a) { if (clock > 60 && !rains) { rains = true; _playCamp('cheer'); banner('Thunder, and then rain', 'She has gone to lie down in the shade'); } if (rains) site.rain(dt); if (clock > SHEAF.rains && unit.hp > 0) unit.hp = 0; return; }
        site.mow(farm.t); if (Math.hypot(farm.t.x - PLOT.x, farm.t.z - PLOT.z) < PLOT.keep + 48) say('keep', 'Not the middle!', 'The last sheaf stays standing. It is hers, and the quails live there');
        if (site.plot.share >= SHEAF.mown) { now.mode = 'glad'; clock = 0; site.sheaf.ribbon.visible = true; site.glint(PLOT.x, F + 50, PLOT.z, [1, 0.85, 0.4], 40); _playKillConfirm(); _playCamp('home'); heal(10); banner('The last sheaf is hers', 'She ties a red ribbon round it, and a wind comes up that smells of rain'); }
    }

    site.wetter = (x, z, dt) => { const p = fight.index; if (p === 0 && !hop && Math.hypot(x - now.x, z - now.z) < JET.r + 30) wet = 9; if (p === 1 && rest <= 0) for (const o of now.figures) if (!o.gone && Math.hypot(x - o.x, z - o.z) < JET.r + 12) o.soak += 1.2 * dt; };
    const dry = () => (truck.filling ? 'The tank is filling with water. Stay beside the ditch until it is full.' : truck.water < 0.05 ? 'The tank is empty. Drive up to the ditch, and it fills by itself.' : null);
    const fight = phases(() => unit.hp, [
        { note: () => dry() ?? 'Water pushes her away from you. Get to her far side and drive her into the ditch with the jet: hold [fire].', aim: () => _a.set(now.x, F + 90, now.z), step: blows, done: () => now.drinks >= WHIRL.drinks && !hop },
        { title: 'Which of them is she?', sub: 'The hot air plays tricks: there are four of her. Only the real one casts a shadow. Pour water on that one.', enter() { clearLobs(); now.throw = null; steam(now.x, F + 60, now.z, 40, 90); storm.root.visible = false; heal(8); deal(); },
            note: () => dry() ?? 'Look at the ground: only the real Lady Midday has a shadow at her feet. Pour water on her with [fire].', aim: () => _a.set(MIRAGE.x, F + 100, MIRAGE.z) /* (which one it is he has to see for himself) */, step: shimmer, done: () => now.finds >= MIRAGE.finds },
        { title: 'Now she can talk', sub: 'In the old days people left her the last sheaf. Mow the green corner all round with the combine, but leave the sheaf in the middle.', enter() {
            for (const o of now.figures) if (!o.real) o.m.glow(0, 0); site.shade.value.w = 0; truck.clear(); site.wetter = null; now.mode = 'asks'; clock = 0; leap(STAND.x, STAND.z, 60, 90, () => {}); site.arm(farm); farm.lock = true; farm.blocks.push({ x: PLOT.x, z: PLOT.z, r: PLOT.keep - 4 }); site.rides = 'combine'; ride('combine'); heal(8); },
            note: () => (now.mode === 'glad' ? 'Shhh. She has shut her eyes' : 'Mow the wheat inside the green ring with the combine. Leave the sheaf in the yellow ring standing.'), aim: () => (now.mode === 'glad' ? _a.set(PLOT.x, F + 70, PLOT.z) : _a.set(PLOT.x, F + 60, PLOT.z)), step: asks, done: () => false },
    ]);
    const progress = () => [now.drinks / WHIRL.drinks, now.finds / MIRAGE.finds, now.mode === 'glad' ? 0.96 : clamp01(site.plot.share / SHEAF.mown) * 0.9][fight.index];
    function moves(dt) {
        if (hop) { hop.t += dt; const k = Math.min(1, hop.t / hop.time), e = k * k * (3 - 2 * k); now.x = hop.x0 + (hop.x - hop.x0) * e; now.z = hop.z0 + (hop.z - hop.z0) * e; y = hop.up * 4 * k * (1 - k); if (k >= 1) { const { then } = hop; hop = null; y = 0; then(); } }
        if (now.throw && (now.throw.t -= dt) <= 0) now.throw = null; const p = fight.index;
        if (p === 0) { spin += dt * (wet > 0 ? 1.6 : 1); storm.root.visible = now.mode === 'whirl'; storm.root.position.set(now.x, F + y, now.z); storm.spin(spin, clamp01(cool + (wet > 0 ? 0.2 : 0))); real.root.position.set(now.x, F + y + 16, now.z); real.root.rotation.y += 0.05 * dt; pose(real, t, { arms: 0.95, cross: 1, open: 1, sway: 2 }); real.glow(0.8 * (1 - cool), 1); real.shadow.visible = false; if (Math.random() < 0.5 * dt) { const a = rnd(0, 6.28); emit(cool > 0.6 ? PUFF : GLOW, now.x + Math.sin(a) * 40, F + rnd(4, 100), now.z + Math.cos(a) * 40, { vx: Math.cos(a) * 60, vy: 34, vz: -Math.sin(a) * 60, life: 0.9, s0: 4, s1: 2, color: cool > 0.6 ? WET : [1, 0.6, 0.2], a: 0.8 }); } return; }
        if (p === 1) { for (const [i, o] of now.figures.entries()) pose(o.m, t + i * 37, { arms: 0.5 + 0.3 * Math.sin(t * 0.03 + i), cross: 0.8, open: 0.5 }); return; }
        real.root.position.set(now.x, F + y, now.z); real.shadow.visible = true; real.shadow.material.opacity = 0.5; const r = farm.t, glad = now.mode === 'glad'; if (glad) face(real, PLOT.x, PLOT.z, dt); else face(real, r.x, r.z, dt); pose(real, t, { arms: glad ? 0.1 : 0.3 + 0.2 * Math.sin(t * 0.04), cross: glad ? -0.7 : -0.2, open: glad ? 0.1 : 0.3 + 0.3 * Math.sin(t * 0.13), sad: glad ? 1 : 0 }); real.glow(0, 1);
    }
    return {
        unit, fight, gentle: true, maxHp: 100, hp: () => (unit.hp > 0 ? Math.max(1, 100 * (1 - (fight.index + progress()) / 3)) : 0), angry: () => fight.index === 1, now,
        tick(dt) { t += dt; if (unit.hp > 0) fight.step(dt); moves(dt); unit.group.position.set(now.x, F + y + 70, now.z); },
        end() { clearLobs(); round.visible = keep.visible = false; site.wetter = null; truck.clear(); farm.clear(); farm.lock = false; }, rest(dt) { t += dt; clock += dt; moves(dt); site.rain(dt); },
        begins() { site.glint(now.x, F + 90, now.z); },
    };
}
