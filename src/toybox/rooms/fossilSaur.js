/**
 * The Gypsosaur, whom somebody was to dig out and forgot for a whole summer. Three phases (phases.js), and no shot is fired:
 *   shell     he sits in the plaster. The bucket tears it off slab by slab, the soft ones first. His tail comes down where the ring closes;
 *             a heap of earth between him and her stops it, and it cracks a slab for her as it bounces off
 *   run       he is free, and runs round and round for joy. He hops over any hole he sees; but call him with the horn, and he comes
 *             straight at her without looking: into the hole she has dug on the way
 *   bones     he sits in it to his waist and moans: three bones are missing. They fit while he keeps still. Then he curls up, and sleeps
 *
 *   spawnSaur(site)      → what bosses.js asks of a boss; `now` is what the co-pilot reads
 *   idleSaur(site)       (dt): he breathes and blinks in his plaster before the fight begins
 */
import { _playDig, _playKillConfirm, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/excavator.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { BARREL, BASE, BLOCK, BRICKS, CAN, GNOME, KIT, LAND, POTS, TREE } from './fossilMap.js';
import { bone as boneModel } from './fossilModels.js';
import { crumble, dust, turn, wrap } from './fossilPlay.js';
import { clearLobs, lob, warn } from './lobs.js';
import { clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.85, 0.4], DOWN = -14, OUT = 26, READY = 0x7dffa0, WAIT = 0xff7a5a, _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** His tail: how often, how long the ring closes, how wide, how high a heap has to be to stop it. */
export const TAIL = Object.freeze({ every: 170, warn: 74, hit: 36, near: 122, far: 168, berm: BASE + 9, stuck: 110 });
/** Free: the circle he runs, how fast; how he comes when called; how deep a hole has to be for him to fall in. */
export const RUN = Object.freeze({ r: 230, pace: 2.5, charge: 3.5, looks: 42, bends: 0.011, far: 470, hole: BASE - 23, wide: 20, hits: 46 });
/** In the hole: how long he wriggles, how long he keeps still; how near a bone has to be held. */
export const SIT = Object.freeze({ wriggles: 140, still: 190, near: 66 });
const HARD = [BARREL, CAN, POTS, GNOME, TREE, { ...KIT, r: 60 }, { ...BRICKS, r: 50 }];

/** All his joints: `walk` where in his stride (null: standing), sway of the tail, `bend` to one side, `raise` up; the head's yaw and nod; how cross, how wide his jaw. */
function pose(m, t, { walk = null, sway = 0.12, bend = 0, raise = 0, look = 0, nod = 0, cross = 0, jaw = 0, asleep = 0, bob = 0 }) {
    m.body.position.y = 44 + (walk === null ? Math.sin(t * 0.05) * 1.2 : Math.abs(Math.sin(walk)) * 5) + bob; m.body.rotation.z = walk === null ? 0 : Math.sin(walk) * 0.05;
    m.legs.forEach((g, i) => { g.rotation.x = walk === null ? 0 : 0.6 * Math.sin(walk + (i === 0 || i === 3 ? 0 : Math.PI)); });
    m.neck.rotation.set(nod * 0.6 + 0.04 * Math.sin(t * 0.04), look * 0.5, 0); m.head.rotation.set(nod * 0.5, look * 0.6, 0.04 * Math.sin(t * 0.031)); m.jaw.rotation.x = 0.1 + jaw * 0.55;
    m.eyes.forEach(e => { e.scale.y = asleep ? 0.12 : t % 220 < 7 ? 0.1 : 1; }); m.brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * cross * 0.7; b.position.y = 17 + (cross < 0 ? 3 : 0); });
    m.tail.forEach((g, k) => { g.rotation.set(raise * (k < 2 ? 0.35 : 0.14), bend / 5 + sway * Math.sin(t * 0.07 - k * 0.7), 0); });
}
const lookAt = (m, x, z) => Math.max(-1, Math.min(1, wrap(Math.atan2(x - m.root.position.x, z - m.root.position.z) - m.root.rotation.y)));
export function idleSaur(site) { const m = site.saur; let t = 0, moan = 200; m.root.position.set(BLOCK.x, F + DOWN, BLOCK.z - OUT); m.root.rotation.y = Math.PI; return dt => { t += dt; const tug = t % 260 < 40 ? 1 : 0; pose(m, t, { sway: 0.1 + 0.14 * tug, look: lookAt(m, rig.t.x, rig.t.z), cross: -0.6, jaw: tug * 0.6 }); if ((moan -= dt) <= 0) { moan = rnd(420, 700); _playDig('moan'); } }; }

export function spawnSaur(site) {
    const { earth, saur: m, slabs, bones, now } = site, unit = makeUnit({ group: new THREE.Group(), name: 'The Gypsosaur', hp: 100, color: '#e8dcb8', xp: 400, boss: true, radius: 50, think() {}, resist: () => 0 }); unit.userData.decoy = true; const told = {}, block = { x: 0, z: 0, r: 0 };
    Object.assign(now, { mode: 'shell', x: BLOCK.x, z: BLOCK.z - OUT, holes: [], put: 0, still: false }); let t = 0, clock = 0, yaw = Math.PI, walk = 0, quiet = 0, jaw = 0.4, strike = null, wait = 150, hop = null, look = 0, out = 0, scan = 0, a = Math.PI, moan = 0, y = DOWN, ended = 0, run = 0; const gems = [], rings = [];
    const say = (key, ...line) => { if (!told[key]) { told[key] = true; banner(...line); } }, mine = (x, z) => Math.hypot(rig.t.x - x, rig.t.z - z), left = () => slabs.filter(o => o.on), high = (x, z) => earth.height(x, z);
    const free = (x, z) => ({ x: Math.max(-LAND.x + 70, Math.min(LAND.x - 70, x)), z: Math.max(-LAND.z + 70, Math.min(LAND.z - 70, z)) });
    /** She is caught: through the air, away from there. */
    function caught(x, z, far) { if (rig.air) return; const d = mine(x, z) || 1, p = free(rig.t.x + (rig.t.x - x) / d * far, rig.t.z + (rig.t.z - z) / d * far); site.hits++; rig.spill(); rig.toss(p.x, p.z, 38); _playDig('thud'); }

    // --- 1: the plaster ---------------------------------------------------------------------------------------------------------------------------------
    const slabAt = (x, z) => { const d = Math.hypot(x - BLOCK.x, z - BLOCK.z); if (d < 30 || d > 128) return null; const q = Math.atan2(x - BLOCK.x, z - BLOCK.z), o = left().reduce((p, c) => (!p || Math.abs(wrap(c.a - q)) < Math.abs(wrap(p.a - q)) ? c : p), null); return o && Math.abs(wrap(o.a - q)) < 0.5 ? o : null; };
    const tears = (x, z) => { const o = slabAt(x, z); return o && { x: o.x, z: o.z, y: F + 30, r: 26, kind: 'scrape', color: o.soft ? READY : 0xffe27a, go() { if (o.tear()) { jaw = 1; heal(3); if (left().length === 5) _playDig('moan'); } } }; };
    function shell(dt) {
        clock += dt; wait -= dt; const d = mine(BLOCK.x, BLOCK.z), q = Math.atan2(rig.t.x - BLOCK.x, rig.t.z - BLOCK.z), side = wrap(q - yaw - Math.PI); look = near(look, lookAt(m, rig.t.x, rig.t.z), 0.05 * dt);
        if (!strike && wait <= 0 && d < 260 && !rig.air) { const r = Math.max(TAIL.near, Math.min(TAIL.far, d)), tail = Math.abs(side) < 1.9; strike = { x: BLOCK.x + Math.sin(q) * r, z: BLOCK.z + Math.cos(q) * r, q, r, side, tail, t: 0, stuck: 0 }; warn(strike.x, strike.z, TAIL.hit, TAIL.warn); _playDig(tail ? 'swish' : 'sniff'); }
        if (strike) {
            strike.t += dt; if (strike.stuck) { if (strike.t > TAIL.warn + TAIL.stuck) { strike = null; wait = TAIL.every * 0.7; } return; }
            if (strike.t >= TAIL.warn) {
                const s = Math.sin(strike.q), c = Math.cos(strike.q); let most = 0; for (let r = 88; r <= strike.r + 14; r += 8) most = Math.max(most, high(BLOCK.x + s * r, BLOCK.z + c * r)); addShake(0.25); _playDig('slap'); dust(strike.x, F + 4, strike.z, 14, 60);
                if (most >= TAIL.berm) { strike.stuck = 1; now.stopped = (now.stopped ?? 0) + 1; const o = slabAt(strike.x, strike.z) ?? left()[0]; o?.tear(); say('berm', 'The heap has stopped it!', 'And his own plaster cracks. That is how it is done'); _playDig('moan'); return; }
                if (mine(strike.x, strike.z) < TAIL.hit + 8) { caught(BLOCK.x, BLOCK.z, 90); say('tail', 'Out of the ring!', 'Or tip a heap of earth between him and you'); } strike = null; wait = TAIL.every * rnd(0.85, 1.15);
            }
        }
    }

    // --- 2: free ------------------------------------------------------------------------------------------------------------------------------------------------
    /** In a bow through the air from where he is to there. */
    const leap = (x, z, to, up, time, then) => { hop = { x0: now.x, z0: now.z, y0: y, x, z, y: to, up, time, t: 0, then }; };
    const shown = i => rings[i] ??= (() => { const g = new THREE.Mesh(new THREE.RingGeometry(27, 31, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: READY, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false })); g.renderOrder = 5; g.userData.noHit = true; scene.add(g); return g; })();
    const bad = (x, z) => earth.mean(x, z, RUN.wide) <= RUN.hole;
    /** What she has dug that is deep enough, one for each hole. */
    function find() { now.holes = []; for (let i = site.digs.length - 1; i >= 0 && now.holes.length < 6; i--) { const p = site.digs[i]; if (now.holes.every(o => Math.hypot(o.x - p.x, o.z - p.z) > 44) && bad(p.x, p.z)) now.holes.push(p); } for (let i = 0; i < 6; i++) { const p = now.holes[i]; if (p || rings[i]) { const g = shown(i); g.visible = !!p; if (p) g.position.set(p.x, F + 3, p.z); } } }
    const horn = () => { if (now.mode !== 'lap') return now.mode === 'look' || now.mode === 'charge'; now.mode = 'look'; clock = 0; _playDig('huh'); jaw = 0.8; return true; };
    function tramples(x, z) { const got = high(x, z) > BASE + 5 ? earth.scoop({ x, z, heading: yaw, half: 24, long: 24, to: BASE + 1 }) : 0; if (got > 400) { for (let i = 0; i < 4; i++) { const q = rnd(0, 6.28); earth.add(x + Math.sin(q) * 46, z + Math.cos(q) * 46, got / 4, 26); } dust(x, F + 8, z, 6, 60); } }
    function runs(dt) {
        clock += dt; quiet -= dt; if (now.mode !== 'fall' && (scan -= dt) <= 0) { scan = 12; find(); }
        if (hop) return;
        if (now.mode === 'lap') { a += RUN.pace * dt / RUN.r; now.x = BLOCK.x + Math.sin(a) * RUN.r; now.z = BLOCK.z + Math.cos(a) * RUN.r; yaw = turn(yaw, a + Math.PI / 2, 0.12 * dt); walk += 0.2 * dt; look = near(look, 0.3 * lookAt(m, rig.t.x, rig.t.z), 0.05 * dt); const q = a + 46 / RUN.r, x = BLOCK.x + Math.sin(q) * RUN.r, z = BLOCK.z + Math.cos(q) * RUN.r; if (earth.mean(x, z, 16) < BASE - 13) { a += 116 / RUN.r; leap(BLOCK.x + Math.sin(a) * RUN.r, BLOCK.z + Math.cos(a) * RUN.r, 0, 34, 40, () => dust(now.x, F + 4, now.z, 8, 40)); _playDig('hop'); say('hops', 'He looks where he runs', 'He would not if you called him: use the horn'); return; } }
        else if (now.mode === 'look') { const h = Math.atan2(rig.t.x - now.x, rig.t.z - now.z); yaw = turn(yaw, h, 0.14 * dt); look = 0; if (clock > RUN.looks) { now.mode = 'charge'; run = 0; clock = 0; yaw = h; _playDig('gallop'); } }
        else if (now.mode === 'charge') {
            const h = Math.atan2(rig.t.x - now.x, rig.t.z - now.z), d = mine(now.x, now.z); if (d > 90) yaw = turn(yaw, h, RUN.bends * dt); const v = RUN.charge * Math.min(1, 0.35 + clock / 30) * dt; now.x += Math.sin(yaw) * v; now.z += Math.cos(yaw) * v; run += v; walk += 0.32 * dt; jaw = 0.8; if (Math.random() < 0.5 * dt) dust(now.x, F + 4, now.z, 1, 30);
            const s = Math.sin(yaw), c = Math.cos(yaw); if (bad(now.x, now.z)) { falls(now.x, now.z); return; } if (bad(now.x + s * 16, now.z + c * 16)) { falls(now.x + s * 16, now.z + c * 16); return; }
            const hard = HARD.some(o => Math.hypot(now.x - o.x, now.z - o.z) < o.r + 40), end = Math.abs(now.x) > LAND.x - 56 || Math.abs(now.z) > LAND.z - 56; if (hard || end) { _playDig('bonk'); addShake(0.3); sparkle(_a.set(now.x + s * 60, F + 60, now.z + c * 60), GOLD, 14); now.x -= s * 12; now.z -= c * 12; } if (hard || end || run > RUN.far) { now.mode = 'back'; clock = 0; }
        } else if (now.mode === 'back') { const q = Math.atan2(now.x - BLOCK.x, now.z - BLOCK.z), tx = BLOCK.x + Math.sin(q + 0.35) * RUN.r, tz = BLOCK.z + Math.cos(q + 0.35) * RUN.r, h = Math.atan2(tx - now.x, tz - now.z); if (clock > 40) { yaw = turn(yaw, h, 0.09 * dt); now.x += Math.sin(h) * 2 * dt; now.z += Math.cos(h) * 2 * dt; walk += 0.18 * dt; if (Math.abs(Math.hypot(now.x - BLOCK.x, now.z - BLOCK.z) - RUN.r) < 5) { a = Math.atan2(now.x - BLOCK.x, now.z - BLOCK.z); now.mode = 'lap'; } } }
        y = near(y, Math.max(-24, high(now.x, now.z) - BASE), 2 * dt); tramples(now.x, now.z); if (mine(now.x, now.z) < RUN.hits && quiet <= 0 && now.mode !== 'look') { quiet = 80; caught(now.x, now.z, 100); say('bump', 'Out of his way!', 'Stand behind the hole, not in front of it'); }
    }
    function falls(x, z) { now.mode = 'fall'; for (const g of rings) g.visible = false; _playDig('whoa'); jaw = 1; leap(x, z, earth.mean(x, z, 18) - BASE - 12, 24, 26, () => { now.mode = 'sit'; clock = 0; _playDig('boom'); addShake(0.6); dust(x, F + 8, z, 34, 100); Object.assign(block, { x, z, r: 42 }); }); }

    // --- 3: what is missing --------------------------------------------------------------------------------------------------------------------------------------------
    const grabs = (x, z) => {
        if (rig.bone !== null) { if (now.mode !== 'sit' || Math.hypot(x - now.x, z - now.z) > SIT.near) return null; return { x: now.x, z: now.z, y: F + 62, r: 40, kind: 'fit', color: now.still ? READY : WAIT, go: fits }; }
        const o = bones.find(b => b.there && !b.flying && Math.hypot(b.x - x, b.z - z) < 38); return o ? { x: o.x, z: o.z, y: F + earth.height(o.x, o.z) - BASE + 8, r: 24, kind: 'grab', go() { o.there = false; o.m.visible = false; rig.bone = o.k; _playDig('grab'); } } : null;
    };
    const lands = (o, x, z) => { const p = free(x, z); o.x = p.x; o.z = p.z; o.there = true; o.m.visible = true; o.flying = false; };
    function fits() {
        const k = rig.bone, o = bones[k]; rig.bone = null;
        if (!now.still && !(clock > SIT.wriggles + SIT.still && clock % (SIT.wriggles + SIT.still) < 24)) { const q = rnd(-0.7, 0.7) + Math.atan2(rig.t.x - now.x, rig.t.z - now.z), p = free(now.x + Math.sin(q) * 150, now.z + Math.cos(q) * 150); o.flying = true; o.there = true; lob(o.m, _a.set(now.x, F + 60, now.z), _b.set(p.x, F + 6, p.z), { time: 40, up: 50, gone() { scene.add(o.m); lands(o, p.x, p.z); } }); _playDig('slip'); say('slip', 'It slips off: he wriggles', 'Wait until he keeps still'); return; }
        const g = boneModel(k, true); m.sockets[k].add(g); gems.push(g); now.put++; _playDig('fit'); _playKillConfirm(); m.sockets[k].getWorldPosition(_a); sparkle(_a, GOLD, 30); heal(8); jaw = 0.6; clock = SIT.wriggles; // (that feels good: he keeps still a while)
        if (now.put < 3) banner(tr`Bone ${now.put}/3 is in its place`, ['A plate for his back', 'A rib. He can breathe again', 'The spike of his tail'][k]);
    }
    /** She has tipped it out somewhere else: there it lies. */
    const tips = (x, z) => { if (rig.bone === null) return; const o = bones[rig.bone]; rig.bone = null; lands(o, x, z); _playDig('clink'); };
    function sits(dt) {
        clock += dt; now.still = now.mode === 'sit' && clock % (SIT.wriggles + SIT.still) >= SIT.wriggles; look = near(look, now.mode === 'sit' ? lookAt(m, rig.t.x, rig.t.z) : 0.9, 0.05 * dt); if (now.mode === 'sit' && !now.still && (moan -= dt) <= 0) { moan = 210; _playDig('moan'); }
        if (now.mode === 'sit' && now.put === 3) { now.mode = 'sleep'; clock = 0; banner('Nothing is missing any more', 'He turns round once, and once more'); _playDig('yawn'); site.lions.forEach((o, i) => { const q = yaw + (i - 1) * 0.9; o.goes(now.x + Math.sin(q) * 128, now.z + Math.cos(q) * 128); }); }
        if (now.mode === 'sleep') { out = clamp01((clock - 40) / 110); yaw += clock < 100 ? 0.063 * dt : 0; if (clock > 150 && !ended) { ended = 1; _playDig('snore'); } if (clock > 250 && unit.hp > 0) unit.hp = 0; }
    }

    const target = () => { const o = left().sort((p, q) => q.soft - p.soft || mine(p.x, p.z) - mine(q.x, q.z))[0]; return _a.set(o?.x ?? BLOCK.x, F + 96, o?.z ?? BLOCK.z); }, wantsBone = () => bones.filter(b => b.there).sort((p, q) => mine(p.x, p.z) - mine(q.x, q.z))[0];
    now.target = () => left().sort((p, q) => q.soft - p.soft || mine(p.x, p.z) - mine(q.x, q.z))[0]; now.wants = wantsBone; Object.defineProperty(now, 'strike', { get: () => strike, configurable: true });
    const fight = phases(() => unit.hp, [
        { note: () => { const o = left(), s = o.filter(q => q.soft).length; return strike?.stuck ? 'His tail is stuck and he cannot hit you. Now tear off the plaster, quickly!' : s ? tr`Tear off the soft plaster with [fire]: it is dark and wet. Slabs left: ${s}.` : tr`The rest of the plaster is hard and needs three scrapes for each slab, with [fire]. Slabs left: ${o.length}.`; }, aim: target,
            enter() { playBossRoar(); rig.find = tears; const n = site.softs(); if (n >= 5) banner('The water has done half the work', 'Five slabs are soft: one scrape each'); else if (n < 4) banner('Hardly any of it is soft', 'Hard plaster takes three scrapes'); }, step: shell, done: () => !left().length },
        { title: 'Out! After a whole summer!', sub: 'And off he runs, without looking where he goes. Dig a hole in his way, stand behind it, and call him with the horn.', enter() { strike = null; clearLobs(); site.free(); rig.find = null; heal(10); crumble(BLOCK.x, F + 30, BLOCK.z, 40, 120); _playDig('cheer'); now.mode = 'climb'; a = Math.PI; leap(BLOCK.x, BLOCK.z - RUN.r, 0, 90, 66, () => { now.mode = 'lap'; clock = 0; yaw = Math.PI; addShake(0.3); dust(now.x, F + 4, now.z, 14, 60); }); rig.onHorn = horn; },
            note: () => (now.mode === 'charge' ? 'He runs straight at you! Stay behind the hole.' : now.mode === 'look' ? 'He has heard the horn and is turning round. Stay behind the hole.' : now.holes.length ? 'The hole is deep enough. Drive round behind it, so that it lies between you and him, and sound the horn with [missile].' : 'Dig a hole near his way with [fire]: twice in the same place, so that it is deep enough.'), aim: () => { const p = now.holes[0]; return p ? _a.set(p.x, F + 40, p.z) : _a.set(now.x, F + 120, now.z); }, step: runs, done: () => now.mode === 'sit' },
        { title: 'He sits in it to his waist, and moans', sub: 'Three of his bones are missing. Fetch them from the funnels of the ant lions, and put them in while he keeps still.', enter() { clearLobs(); rig.onHorn = null; rig.blocks.push(block); rig.find = grabs; rig.onTip = tips; heal(10); clock = 0; now.still = false; },
            note: () => (now.mode === 'sleep' ? 'Shhh' : rig.bone === null ? tr`Fetch the bones from the funnels of the ant lions: drive up and pick one up with [fire]. You have ${now.put}/3.` : now.still ? 'He keeps still. Now put the bone in with [fire]!' : mine(now.x, now.z) < 170 ? 'He wriggles. Wait beside him until he keeps still, and only then put the bone in.' : 'You have a bone. Take it to him and stop beside him.'), aim: () => { const o = rig.bone === null && now.mode === 'sit' ? wantsBone() : null; return o ? _a.set(o.x, F + 50, o.z) : _a.set(now.x, F + 130, now.z); }, step: sits, done: () => false },
    ]);
    const progress = () => [1 - left().reduce((n, o) => n + clamp01(o.left / 3), 0) / 8, now.holes.length ? 0.5 : 0, now.put / 3][fight.index];
    function moves(dt) {
        if (hop) { hop.t += dt; const k = Math.min(1, hop.t / hop.time); now.x = hop.x0 + (hop.x - hop.x0) * k; now.z = hop.z0 + (hop.z - hop.z0) * k; y = hop.y0 + (hop.y - hop.y0) * k + hop.up * 4 * k * (1 - k); if (k >= 1) { const { then, y: to } = hop; hop = null; y = to; then?.(); } }
        m.root.position.set(now.x, F + y, now.z); m.root.rotation.y = yaw; const p = fight.index, up = strike ? (strike.stuck ? 0 : strike.t < TAIL.warn - 10 ? clamp01(strike.t / 40) : 0) : 0;
        if (p === 0) pose(m, t, { bend: strike?.tail ? -strike.side * 1.35 : 0, raise: strike?.tail ? up * 1.6 - (up ? 0 : 0.3) : 0, look, nod: strike && !strike.tail ? (up ? -0.7 * up : 0.6) : 0, cross: 0.5, jaw: Math.max(jaw, up * 0.6), sway: strike?.stuck ? 0.03 : 0.12 });
        else if (now.mode === 'sleep') { pose(m, t, { bend: 2.7 * out, look: -0.9 * out, nod: 0.55 * out, cross: -0.4, jaw: clock < 60 ? 0.8 : 0, asleep: clock > 110 ? 1 : 0, sway: 0.12 * (1 - out) }); if (clock > 150 && Math.random() < 0.03 * dt) emit(GLOW, now.x + Math.sin(yaw) * 60, F + 70, now.z + Math.cos(yaw) * 60, { vy: 16, vx: 6, life: 2, s0: 3, s1: 7, color: [0.8, 0.9, 1], a: 0.6 }); }
        else pose(m, t, { walk: now.mode === 'lap' || now.mode === 'charge' || now.mode === 'back' ? walk : null, look, nod: now.mode === 'charge' ? 0.35 : now.mode === 'sit' && !now.still ? -0.2 : 0, cross: now.mode === 'sit' ? -0.8 : -0.2, jaw: Math.max(jaw, now.mode === 'sit' && !now.still ? 0.4 + 0.2 * Math.sin(t * 0.2) : 0.15), sway: now.mode === 'sit' ? (now.still ? 0.03 : 0.3) : 0.2, bob: now.mode === 'sit' && !now.still ? Math.sin(t * 0.6) * 2.5 : 0 });
        if (now.mode === 'sit' && !now.still) m.body.rotation.z = Math.sin(t * 0.35) * 0.13; jaw = Math.max(0, jaw - 0.02 * dt);
    }
    return {
        unit, fight, gentle: true, maxHp: 100, hp: () => (unit.hp > 0 ? Math.max(1, 100 * (1 - (fight.index + progress()) / 3)) : 0), angry: () => fight.index === 1, now,
        tick(dt) { t += dt; if (unit.hp > 0) fight.step(dt); moves(dt); unit.group.position.set(now.x, F + 60, now.z); },
        end() { clearLobs(); for (const g of rings) scene.remove(g); rig.clear(); }, rest(dt) { t += dt; clock += dt; moves(dt); if ((moan -= dt) <= 0) { moan = 190; _playDig('snore'); } },
    };
}
