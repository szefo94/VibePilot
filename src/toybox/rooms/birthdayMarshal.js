/**
 * Marshal Marzipan: a sugar soldier off the top of the cake, who has been guarding it for a week, because nobody blew out the candles and made the
 * wish. Three phases (phases.js), nobody is hurt, and the squad gets up again whatever he does:
 *   candles   the cake turns, and its five candles spit sparks: a lump of sugar puts one out. After every second one it turns the other way
 *   cover     he lets the glass cover down over himself. Its ribbon hangs over the lamp: the squad pulls it up, the catapult throws under it. He throws
 *             marzipan fruit at whoever pulls. Three times
 *   lance     he comes down with a cocktail stick and charges. It sticks in the table, and as long as it does the squad winds ribbon round him. Three
 *             times round, then he is carried to the spoon, and thrown into the softest slice of cake there is. He is asleep before he lands
 *
 *   spawnMarshal(site)   → what bosses.js asks of a boss; `now` is what the co-pilot reads
 *   idleMarshal(site)    → { step(dt) }: he stands on his cake before the fight, and looks for whoever is coming
 */
import { _playKillConfirm, _playParty, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { HAND, rig } from '../../player/vehicles/squad.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { BED, CAKE, CANDLES, LAND, ROPE, SOLID, TOP, WALL, dry } from './birthdayMap.js';
import { fruit, spark } from './birthdayModels.js';
import { crumbs, turn } from './birthdayPlay.js';
import { clearLobs, lob, warn } from './lobs.js';
import { clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.85, 0.4], CREAM = [1, 0.96, 0.9], _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** The candles: how fast the cake turns (and more for every one that is out), how near a lump must come, how often one spits, how long it flares, the ring. */
export const FLAMES = Object.freeze({ spin: 0.0052, more: 0.0008, hit: 25, every: 210, flares: 56, warn: 78, r: 42 });
/** The cover: how many men, how long they pull, how fast it comes down, from where on a lump gets under it, how long he watches them pull before he throws, the ring, how often he must be hit. */
export const COVER = Object.freeze({ men: 3, pulls: 230, falls: 420, open: 0.72, lifts: 250, every: 225, warn: 88, r: 44, hit: 34, hits: 3 });
/** The lance: how long he takes aim (and when he stops turning), how fast and how far he runs, how long it sticks, how many men how long for one turn, where he jumps down. */
export const LANCE = Object.freeze({ walks: 120, aims: 88, turns: 58, pace: 4.6, runs: 430, r: 34, stuck: 420, men: 3, winds: 140, wraps: 3, carry: 1.9, carriers: 4, from: [[-280, 440], [250, 500]] });

/** All his joints. arms: [left, right], 0 down … 1 up; lance: 0 upright … 1 levelled. */
function pose(m, t, { walk = null, lean = 0, arms = [0.1, 0.1], lance = 0, cross = 0, asleep = false, shake = 0 }) {
    const s = walk === null ? 0 : Math.sin(walk); m.legs.forEach((g, i) => { g.rotation.x = (i ? -1 : 1) * 0.7 * s; }); m.body.position.y = 19 + (walk === null ? Math.sin(t * 0.05) * 0.5 : Math.abs(Math.cos(walk)) * 2.4); m.body.position.x = shake * Math.sin(t * 1.7) * 1.5; m.body.rotation.set(-lean, 0, 0.06 * s);
    m.head.rotation.set(lean * 0.4, 0, 0.04 * Math.sin(t * 0.04)); m.lids.forEach((g, i) => { const shut = asleep || t % 190 < 6; g.scale.y = shut ? 2.6 : 1; g.position.y = shut ? 11 : 13.8 - cross * 1.6; g.rotation.z = shut ? 0 : (i ? -1 : 1) * -0.32 * cross; }); m.moustache.rotation.z = 0.08 * Math.sin(t * 0.21) * (1 + 3 * shake);
    m.arms.forEach((g, i) => { g.rotation.x = -2.8 * arms[i] + (walk === null ? 0.04 * Math.sin(t * 0.06 + i) : (i ? 1 : -1) * 0.5 * s); g.rotation.z = (i ? 1 : -1) * 0.12; }); m.lance.rotation.x = -m.arms[1].rotation.x - Math.PI / 2 * (1 - lance) + 0.06;
}
export function idleMarshal(site) {
    const m = site.marshal; let t = 0, yaw = Math.PI; return { step(dt) { t += dt; yaw = turn(yaw, Math.atan2(rig.t.x - CAKE.x, rig.t.z - CAKE.z) + 0.3 * Math.sin(t * 0.008), 0.02 * dt); m.root.position.set(CAKE.x, F + TOP, CAKE.z); m.root.rotation.y = yaw; pose(m, t, { cross: 0.6, arms: [t % 460 < 90 ? 0.8 + 0.1 * Math.sin(t * 0.4) : 0.08, 0.35] }); } };
}

export function spawnMarshal(site) {
    const m = site.marshal, { cake, dome } = site, unit = makeUnit({ group: new THREE.Group(), name: 'Marshal Marzipan', hp: 100, color: '#ff8fa6', xp: 400, boss: true, radius: 36, think() {}, resist: () => 0 }); unit.userData.decoy = true;
    const now = { mode: 'guard', x: CAKE.x, z: CAKE.z, out: 0, flare: null, throw: null, lift: 0, hits: 0, wraps: 0, k: 0, yaw: Math.PI, thrown: false }, told = {}, spare = { spark: [], fruit: [] };
    let t = 0, clock = 0, y = TOP, yaw = Math.PI, dir = 0, ran = 0, step = 0, walk = null, hop = null, spits = 120, throws = 200, lean = 0, shake = 0, tug = 0, lance = 0, arms = [0.1, 0.35], ended = false, n = 0;
    const say = (key, ...line) => { if (!told[key]) { told[key] = true; banner(...line); } }, to = mode => { now.mode = mode; clock = 0; walk = null; }, mine = () => Math.hypot(rig.t.x - now.x, rig.t.z - now.z), looks = (dt, v = 0.06) => { yaw = turn(yaw, Math.atan2(rig.t.x - now.x, rig.t.z - now.z), v * dt); };
    const shape = new THREE.Shape(); [[-11, 30], [-11, 250], [-27, 250], [0, 300], [27, 250], [11, 250], [11, 30]].forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z))); const way = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.6, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); way.renderOrder = 5; way.visible = false; way.userData.noHit = true; scene.add(way);
    const lies = () => now.mode === 'bound' || now.mode === 'carried', at = act => rig.men.filter(o => o.mode === 'sent' && o.at && o.act === act).length;

    /** Whoever was sent and stands about him: beside the cake not all of them find room at their own place. */
    const around = () => rig.men.filter(o => o.mode === 'sent' && Math.hypot(o.x - now.x, o.z - now.z) < 56).length;

    // --- 1: the candles ---------------------------------------------------------------------------------------------------------------
    function candles(dt) {
        looks(dt); clock += dt; if ((spits -= dt) <= 0 && !now.flare) { const able = cake.lit.map((_, i) => i).filter(i => cake.lit[i]); if (able.length) { const d = i => { const p = cake.at(i); return Math.hypot(p.x - rig.t.x, p.z - rig.t.z); }; now.flare = { i: able.sort((a, b) => d(a) - d(b))[0], t: 0 }; _playParty('flare'); } spits = FLAMES.every; }
        const o = now.flare; if (!o) return; if (!cake.lit[o.i]) { now.flare = null; return; } o.t += dt; cake.heat[o.i] = clamp01(o.t / FLAMES.flares); if (o.t < FLAMES.flares) return; cake.heat[o.i] = 0; now.flare = null; if (rig.t.z < WALL.z - 60) return;
        const p = cake.at(o.i), away = rig.away(), x = rig.t.x + rig.t.vx * 30, z = rig.t.z + rig.t.vz * 30, q = away.length > 4 ? rig.post : { x, z }; hurl('spark', p.x, 106, p.z, q.x, q.z, FLAMES);
    }
    function hurl(kind, fx, fy, fz, x, z, how) {
        const b = spare[kind].pop() ?? (kind === 'spark' ? spark() : fruit(n++)), mark = { x, z }; b.scale.setScalar(1.15); warn(x, z, how.r, how.warn); now.throw = mark; if (kind === 'fruit') _playParty('grunt');
        lob(b, _a.set(fx, F + fy, fz), _b.set(x, F + 6, z), { time: how.warn, up: 70, gone: q => spare[kind].push(q), land(ax, az) { if (now.throw === mark) now.throw = null; _playParty(kind === 'spark' ? 'sizzle' : 'splat'); crumbs(ax, 8, az, 14, kind === 'spark' ? [1, 0.6, 0.2] : [0.95, 0.85, 0.6], 90); addShake(0.12); rig.knock(ax, az, how.r); } });
    }
    function douse(x, z) {
        const i = cake.lit.findIndex((on, k) => { if (!on) return false; const p = cake.at(k); return Math.hypot(p.x - x, p.z - z) < FLAMES.hit; }); if (i < 0) { if (Math.hypot(x - CAKE.x, z - CAKE.z) < CAKE.r) { crumbs(x, 60, z, 8, CREAM); say('miss', 'Beside it', 'The cake turns: aim ahead of the candle, until the ring is green'); } return; }
        cake.out(i); now.out++; heal(3); _playKillConfirm(); shake = 1; const flips = now.out % 2 === 0, s = Math.sign(cake.spin); if (now.out < CANDLES.n) { cake.spin = s * (flips ? -1 : 1) * (FLAMES.spin + FLAMES.more * now.out); if (flips) { _playParty('creak'); banner('It turns the other way!', 'He kicked the stand'); } }
    }

    // --- 2: the glass cover --------------------------------------------------------------------------------------------------------------
    const rope = { of: now, x: ROPE.x, z: ROPE.z, r: 84, n: COVER.men, on: () => fight.index === 1 && now.mode !== 'falls', task: o => { const dx = ROPE.x - CAKE.x, dz = ROPE.z - CAKE.z, d = Math.hypot(dx, dz), l = (o.i >> 1) * 17 + now.lift * 26, s = (o.i % 2 ? 1 : -1) * 9; return { x: ROPE.x + dx / d * l - dz / d * s, z: ROPE.z + dz / d * l + dx / d * s, near: 8, act: 'pull', face: CAKE }; } };
    function cover(dt) {
        clock += dt; looks(dt); cake.spin = near(cake.spin, 0, 0.0002 * dt); if (now.mode === 'falls') { if (dome.y <= 0 && clock > 20) { _playParty('dome'); addShake(0.35); to('under'); now.lift = 0; } return; }
        n = at('pull'); const pulls = n >= COVER.men; now.pulling = n; dome.held = n > 0; now.lift = clamp01(now.lift + (pulls ? dt / COVER.pulls * Math.min(1.8, n / COVER.men) : -dt / COVER.falls)); dome.y = dome.to = now.lift * COVER.lifts; if (pulls && now.lift < 1 && (tug -= dt) <= 0) { tug = 22; _playParty('rope'); }
        now.open = now.lift > COVER.open; if (now.open) say('open', 'There is a gap!', 'Throw under the cover, right at him'); if ((throws -= dt * (pulls ? 1 : 0.45)) <= 0 && now.mode === 'under') {
            const sent = rig.away(), to_ = sent.length ? { x: sent.reduce((a, o) => a + o.x, 0) / sent.length, z: sent.reduce((a, o) => a + o.z, 0) / sent.length } : { x: rig.t.x + rig.t.vx * 30, z: rig.t.z + rig.t.vz * 30 }; throws = COVER.every; if (rig.t.z > WALL.z - 40) { arms[0] = 1; hurl('fruit', CAKE.x, TOP + 60, CAKE.z, to_.x, to_.z, COVER); if (sent.length) say('fruit', 'He throws fruit at whoever pulls', 'Call them back out of the ring, then send them again'); }
        }
        if (now.mode === 'hit' && clock > 70) to('under');
    }
    function under(x, z) {
        const r = Math.hypot(x - CAKE.x, z - CAKE.z); if (r > CAKE.r + 14) return; if (!now.open) { _playParty('glass'); say('glass', 'The glass is too thick', 'Send the squad to the ribbon: it pulls the cover up'); return; } if (r > COVER.hit) { crumbs(x, 90, z, 8, CREAM); return; }
        now.hits++; heal(5); to('hit'); shake = 1.6; lean = 0.6; _playParty('yelp'); _playKillConfirm(); addShake(0.25); crumbs(CAKE.x, TOP + 40, CAKE.z, 20, [1, 1, 1], 90); now.lift = Math.min(now.lift, 0.2); if (now.hits < COVER.hits) { _playParty('dome'); banner(now.hits === 1 ? 'Right on the medals!' : 'And on the hat!', 'He has pulled the cover down again'); }
    }

    // --- 3: the lance -----------------------------------------------------------------------------------------------------------------------
    const round = { of: now, get x() { return now.x; }, get z() { return now.z; }, r: 80, n: LANCE.men, on: () => fight.index === 2 && (now.mode === 'stuck' || lies()), task: o => { const a = o.i * Math.PI / 4 + (now.mode === 'stuck' ? t * 0.02 : 0), r = lies() ? 24 : 34; return { x: now.x + Math.sin(a) * r, z: now.z + Math.cos(a) * r, near: now.mode === 'carried' ? 5 : 20, act: lies() ? 'lift' : 'tie', face: now }; } };
    const free = o => { for (const [x, z, r] of SOLID) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1; if (d < r + 20) { o.x = x + dx / d * (r + 20); o.z = z + dz / d * (r + 20); } } if (Math.abs(o.z - WALL.z) < 36) o.z = WALL.z + 36; o.x = Math.max(-LAND.x + 40, Math.min(LAND.x - 40, o.x)); o.z = Math.max(WALL.z + 36, Math.min(LAND.z - 40, o.z)); dry(o, 20, true); };
    function duel(dt) {
        clock += dt; way.visible = now.mode === 'aim'; if (hop) return; const { mode } = now; site.block = mode === 'thrown' || mode === 'asleep' || mode === 'spoon' ? null : { x: now.x, z: now.z, r: 14 };
        if (mode === 'walk') { looks(dt); const d = mine(); if (d > 290 || d < 190) { const s = d > 290 ? 1 : -1, v = 1.3 * dt * s; now.x += Math.sin(yaw) * v; now.z += Math.cos(yaw) * v; free(now); walk = (walk ?? 0) + 0.15 * dt * s; if ((step -= dt) <= 0) { step = 20; _playParty('step'); } } else walk = null; if (clock > LANCE.walks) { to('aim'); _playParty('lance'); } }
        else if (mode === 'aim') { if (clock < LANCE.turns) { looks(dt, 0.1); dir = yaw; } shake = 0.8; way.position.set(now.x, F + 3, now.z); way.rotation.y = yaw; way.material.opacity = clock < LANCE.turns ? 0.4 : 0.8; if (clock > LANCE.aims) { to('charge'); ran = 0; playBossRoar(); } }
        else if (mode === 'charge') {
            const v = LANCE.pace * Math.min(1, 0.4 + clock / 20) * dt, x = now.x, z = now.z; now.x += Math.sin(dir) * v; now.z += Math.cos(dir) * v; ran += v; walk = (walk ?? 0) + 0.32 * dt; if ((step -= dt) <= 0) { step = 7; _playParty('step'); } if (Math.random() < 0.5 * dt) emit(PUFF, now.x, F + 5, now.z, { vy: 14, life: 0.7, s0: 4, s1: 12, color: CREAM, a: 0.4 });
            rig.knock(now.x + Math.sin(dir) * 20, now.z + Math.cos(dir) * 20, LANCE.r); if (mine() < 44) { const d = mine() || 1; rig.shove((rig.t.x - now.x) / d * 3.4, (rig.t.z - now.z) / d * 3.4); _playParty('down'); ran = Infinity; }
            const p = { x: now.x, z: now.z }; free(p); const blocked = Math.hypot(p.x - now.x, p.z - now.z) > 0.5; if (blocked) { now.x = x; now.z = z; free(now); } if (blocked || ran > LANCE.runs) { to('stuck'); now.k = 0; _playParty('stuck'); addShake(0.2); banner('His lance is stuck!', 'Send the squad to him with [missile], and they will tie him up with the ribbon.'); }
        }
        else if (mode === 'stuck') {
            shake = clock % 50 < 20 ? 1 : 0.2; n = around(); if (n >= LANCE.men) { now.k += dt / LANCE.winds * Math.min(1.8, n / LANCE.men); if ((tug -= dt) <= 0) { tug = 20; _playParty('rope'); } } if (now.k >= 1) { m.wraps[now.wraps].visible = true; now.wraps++; now.k = 0; heal(5); _playKillConfirm(); _playParty('yelp'); rig.recall(); if (now.wraps >= LANCE.wraps) { to('bound'); banner('Tied up like a present', 'Send the squad to him once more with [missile]: they will carry him to the catapult.'); } else { to('free'); banner(now.wraps === 1 ? 'Once round!' : 'Twice round!', 'He tears himself loose, but the ribbon stays on'); } return; }
            if (clock > LANCE.stuck) { to('free'); rig.recall(); say('late', 'He has pulled it out', 'Next time the squad has to be there sooner. Sugar on his hat makes him slower'); }
        }
        else if (mode === 'free') { shake = 0.8; if (clock > 50) to('walk'); }
        else if (mode === 'dizzy') { shake = 0.3; if (clock > 80) to('walk'); }
        else if (mode === 'bound') { shake = clock % 80 < 20 ? 1 : 0; if (around() >= Math.min(LANCE.carriers, Math.max(1, rig.away().length))) { if ((tug += dt) > 24) { to('carried'); _playParty('heave'); } } else tug = 0; }
        else if (mode === 'carried') { n = rig.away().length; if (!n) { to('bound'); return; } const d = mine(), v = LANCE.carry * dt; if (d < 74) { rig.recall(); to('spoon'); rig.cargo = { mesh: m.root, y: 0, sits: -14, land: drops }; _playParty('ready'); banner('He is in the spoon!', 'Shoot him into the soft slice of cake with the cream: [fire].'); return; } now.x += (rig.t.x - now.x) / d * v; now.z += (rig.t.z - now.z) / d * v; const p = { x: now.x, z: now.z }; free(p); now.x = p.x; now.z = p.z; if ((step -= dt) <= 0) { step = 24; _playParty('heave'); } }
        else if (mode === 'spoon') { now.x = rig.t.x; now.z = rig.t.z; if (!rig.cargo) { to('thrown'); _playParty('yelp'); } }
        else if (mode === 'asleep') { if (t % 150 < dt) _playParty('snore'); if (Math.random() < 0.03 * dt) emit(GLOW, now.x + 8, F + BED.h + 30, now.z, { vx: 6, vy: 16, life: 2.4, s0: 3, s1: 9, color: [0.8, 0.88, 1], a: 0.7 }); if (clock > 40 && !told.home) { told.home = true; _playParty('fanfare'); heal(10); banner('Asleep before he landed', 'A whole week on guard. Now somebody else can watch the cake'); sparkle(_a.set(now.x, F + 60, now.z), GOLD, 40); } if (unit.hp > 0 && clock > 200) unit.hp = 0; }
    }
    function drops(x, z) {
        scene.add(m.root); m.root.visible = true; m.root.rotation.set(0, yaw, 0); now.x = x; now.z = z; if (Math.hypot(x - BED.x, z - BED.z) < BED.r + 18) { now.x = BED.x; now.z = BED.z; to('asleep'); _playParty('splat'); _playKillConfirm(); addShake(0.2); crumbs(x, BED.h, z, 40, CREAM, 110); return; }
        free(now); to('bound'); _playParty('down'); crumbs(x, 6, z, 12, CREAM); say('beside', 'Beside it. He only bounced', 'Fetch him again. The ring turns green over the cream');
    }
    site.lands = (x, z) => {
        if (fight.index === 0) { douse(x, z); return Math.hypot(x - CAKE.x, z - CAKE.z) < CAKE.r; } if (fight.index === 1) { under(x, z); return Math.hypot(x - CAKE.x, z - CAKE.z) < CAKE.r + 14; }
        if (Math.hypot(x - now.x, z - now.z) < 36 && ['walk', 'aim', 'stuck', 'free'].includes(now.mode)) { shake = 1.6; lean = 0.4; _playParty('yelp'); crumbs(now.x, 60, now.z, 14, [1, 1, 1], 80); if (now.mode === 'stuck') clock = Math.max(0, clock - 160); else to('dizzy'); return true; } return false;
    };
    site.over = (x, z) => { const r = Math.hypot(x - CAKE.x, z - CAKE.z); return fight.index === 1 ? (r < 126 && !now.open ? Math.sqrt(Math.max(0, 1 - (r / 134) ** 2)) * 92 + 128 : r < COVER.hit ? TOP + 30 : null) : fight.index === 0 && r > 74 && r < 104 ? CANDLES.y + 26 : null; };
    site.goods = [
        { on: () => fight.index === 0, hits: (x, z, q) => cake.lit.some((on, i) => { const p = on && cake.at(i, q); return p && Math.hypot(p.x - x, p.z - z) < FLAMES.hit - 5; }) }, { on: () => fight.index === 1 && now.open, hits: (x, z) => Math.hypot(x - CAKE.x, z - CAKE.z) < COVER.hit - 4 },
        { on: () => fight.index === 2 && now.mode !== 'spoon' && !lies() && now.mode !== 'asleep', hits: (x, z) => Math.hypot(x - now.x, z - now.z) < 30 }, { on: () => now.mode === 'spoon', hits: (x, z) => Math.hypot(x - BED.x, z - BED.z) < BED.r + 10 },
    ];
    rope.mark = site.ropeMark ??= site.marker(50); round.mark = site.roundMark ??= site.marker(46); site.jobs = [rope, round];

    const mode = (list, or) => list[now.mode] ?? or;
    const fight = phases(() => unit.hp, [
        { note: () => 'Shoot sugar at the candles to put them out. The cake turns, so aim ahead of them, and press [fire] when the ring turns green.', aim: () => { const i = cake.lit.indexOf(true), p = cake.at(Math.max(0, i)); return _a.set(p.x, F + 110, p.z); }, enter() { cake.spin = FLAMES.spin; playBossRoar(); }, step: candles, done: () => now.out >= CANDLES.n && !hop },
        { title: 'He lets the cover down', sub: 'The Marshal has hidden under the glass cover. Send the squad to the end of its ribbon, so that they pull the cover up.', enter() { heal(8); now.flare = null; to('falls'); throws = COVER.every; dome.to = 0; dome.pace = 7; },
            note: () => (now.mode === 'falls' ? 'Down it comes' : now.open ? 'The cover is up. Shoot the catapult at the Marshal under it now: [fire].' : now.pulling >= COVER.men ? 'Your men are pulling the cover up. Aim at the Marshal meanwhile, so that you can shoot at once.' : now.throw && rig.sent ? 'He is throwing marzipan fruit! Call the squad back out of the red ring with [missile].' : 'Send the squad with [missile] to the end of the ribbon, so that they pull the glass cover up.'), aim: () => (now.open || now.pulling >= COVER.men ? _a.set(CAKE.x, F + TOP + 60, CAKE.z) : _a.set(ROPE.x, F + 50, ROPE.z)), step: cover, done: () => now.hits >= COVER.hits && now.mode === 'hit' && clock > 50 },
        { title: 'Down he comes, with a lance', sub: 'The Marshal charges with his lance. Get out of his way, and when the lance sticks in the table, send the squad to him.', enter() { heal(8); clearLobs(); now.throw = null; rig.recall(); dome.held = false; dome.to = dome.HANG; dome.pace = 5; const [tx, tz] = LANCE.from.reduce((a, b) => (Math.hypot(a[0] - rig.t.x, a[1] - rig.t.z) > Math.hypot(b[0] - rig.t.x, b[1] - rig.t.z) ? a : b)); hop = { x: now.x, z: now.z, tx, tz, y: TOP, t: 0, time: 56, up: 60 }; _playParty('boing'); },
            note: () => mode({ aim: 'He is aiming at you. Get out of the arrow that shows where he will charge.', charge: 'Out of his way!', stuck: 'His lance is stuck in the table! Send the squad with [missile] to tie him up with the ribbon.', bound: 'The Marshal is tied up. Send the squad to him with [missile], and they will carry him to the catapult.', carried: 'Your men are bringing the Marshal to the catapult. Stay where you are.', spoon: 'Shoot the Marshal from the catapult into the soft slice of cake with the cream: [fire].', thrown: 'He flies!', asleep: 'Sh. He is asleep' }, 'Wait until the Marshal charges, and then get out of his way.'), aim: () => (now.mode === 'spoon' ? _a.set(BED.x, F + 70, BED.z) : _a.set(now.x, F + 100, now.z)), step: duel, done: () => false },
    ]);
    const progress = () => [now.out / CANDLES.n, now.hits / COVER.hits, now.mode === 'asleep' ? 0.96 : now.mode === 'spoon' || now.mode === 'thrown' ? 0.85 : now.wraps * 0.24][fight.index];
    function moves(dt) {
        rig.look = fight.index < 2 ? 66 : 0;
        if (hop) { hop.t += dt; const k = Math.min(1, hop.t / hop.time); now.x = hop.x + (hop.tx - hop.x) * k; now.z = hop.z + (hop.tz - hop.z) * k; y = hop.y * (1 - k) + hop.up * 4 * k * (1 - k); if (k >= 1) { hop = null; y = 0; to('walk'); addShake(0.3); _playParty('slab'); } }
        now.yaw = yaw; m.root.scale.setScalar(1); if (now.mode === 'spoon' || now.mode === 'thrown') { pose(m, t, { cross: 0.2, arms: [0, 0], shake: 0.6 }); m.lance.visible = false; return; }
        const p = fight.index, sleeps = now.mode === 'asleep', tied = lies() || sleeps; lean = near(lean, now.mode === 'charge' ? -0.35 : now.mode === 'stuck' ? -0.3 : 0, 0.04 * dt); shake = near(shake, 0, 0.06 * dt); lance = near(lance, p === 2 && ['aim', 'charge', 'stuck'].includes(now.mode) ? 1 : 0, 0.06 * dt); m.lance.visible = !tied; const up = tied ? [0, 0] : p === 2 ? [0.1, 0.5] : [now.mode === 'hit' ? 0.9 : 0.12, 0.35]; arms = arms.map((v, i) => near(v, up[i], 0.05 * dt));
        m.root.position.set(now.x, F + (sleeps ? BED.h + 14 : lies() ? (now.mode === 'carried' ? 44 : 16) : y), now.z); m.root.rotation.set(tied ? -Math.PI / 2 : now.mode === 'stuck' ? 0.12 : 0, sleeps ? 0.6 : yaw, 0, 'YXZ'); pose(m, t, { walk, lean, arms, lance, cross: p === 2 ? 0.9 : 0.6, asleep: sleeps, shake });
    }
    return {
        unit, fight, gentle: true, maxHp: 100, hp: () => (unit.hp > 0 ? Math.max(1, 100 * (1 - (fight.index + progress()) / 3)) : 0), angry: () => fight.index === 1, now, reach: HAND,
        tick(dt) { t += dt; if (unit.hp > 0) fight.step(dt); moves(dt); unit.group.position.set(now.x, F + y + 60, now.z); },
        end() { ended = true; clearLobs(); way.visible = false; rig.recall(); site.block = null; site.jobs = []; site.goods = []; site.lands = site.over = null; for (const j of [rope, round]) j.mark.visible = false; },
        rest(dt) { t += dt; if (ended) { moves(dt); if (Math.random() < 0.03 * dt) emit(GLOW, now.x + 8, F + BED.h + 30, now.z, { vx: 6 + rnd(0, 3), vy: 16, life: 2.4, s0: 3, s1: 9, color: [0.8, 0.88, 1], a: 0.7 }); } },
        begins() { to('guard'); },
    };
}
