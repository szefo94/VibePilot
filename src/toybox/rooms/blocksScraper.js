/**
 * The Scraper: a tower with a face, who must not sleep, because somebody might be taller in the meantime. He is built of blocks himself (sim/blocks.js, a
 * `tame` house: he does not fall unless he wants to). Three phases (phases.js), and no shot is fired:
 *   floors    two of his storeys hang on a keystone behind lit windows. Broken out, the storey is gone and he is a head shorter. Meanwhile he throws
 *             blocks, and calls back those that have been knocked out of him
 *   falls     he pulls himself together, hops after the crane, leans back and falls flat upon him. While he lies there his back is up, with a keystone in it: the ball from above
 *   tallest   he makes himself taller than ever out of all that lies about, and sways. A blow the way he is swaying makes it worse, until he falls over in
 *             one piece. Lying down he is the longest in the whole nursery, and he can sleep
 *
 *   spawnScraper(site)     → what bosses.js asks of a boss; `now` is what the co-pilot reads
 *   idleScraper(site)      → { step(dt) }: he stands and nods off before the fight
 */
import { _playKillConfirm, _playWreck, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, RING, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/wrecker.js';
import { S, keyOf } from '../../sim/blocks.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { HEAD, HOME, LAND, RIVER, SQUAT, TALL } from './blocksMap.js';
import { brick, head as headModel } from './blocksModels.js';
import { dust } from './blocksPlay.js';
import { clearLobs, lob, warn } from './lobs.js';
import { clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.8, 0.35], GOOD = 0x6dff9a, BAD = 0xff5a4a, _a = new THREE.Vector3(), _b = new THREE.Vector3(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from)));
/** He throws: how often, how long he winds up, how long it flies, how wide it hits. He mends: how often, how many at once. */
export const THROW = Object.freeze({ every: 170, winds: 58, warn: 78, hit: 40 }), CALLS = Object.freeze({ every: 230, winds: 46, blocks: 2 });
/** He falls: how near he comes, how long he aims (and when he stops turning), falls, lies, gets up; how often. */
export const FALL = Object.freeze({ near: 165, hops: 34, stride: 44, aims: 96, turns: 66, drops: 30, lies: 380, rises: 54, times: 2 });
/** He sways: how long there and back, how far at first, how much a good blow adds and a bad one takes, how far is too far. */
export const SWAY = Object.freeze({ time: 210, first: 0.05, more: 0.034, less: 0.02, brink: 0.17, rests: 44, least: 1.6 });

const faceOf = site => { if (!site.face) { site.face = headModel(); scene.add(site.face.root); } return site.face; };
/** The head sits on the topmost of his storeys, wherever that is and however it leans. */
function wears(site, h, m, floor, { shut = 0, cross = 0, jaw = 0.1, arms = [0, 0], t = 0, bob = 0 }) {
    const o = site.yard.spot(h, 0, floor * S + bob, 0); m.root.position.set(o.x, F + o.y, o.z); m.root.quaternion.set(o.qx, o.qy, o.qz, o.qw); const blink = t % 230 < 8 ? 1 : shut;
    m.lids.forEach(g => { g.rotation.x = -0.75 + 2 * blink; }); m.brows.forEach((g, i) => { g.rotation.z = (i ? 1 : -1) * 0.34 * cross; g.position.y = 39 - 3 * cross; }); m.jaw.position.y = 9 - 6 * jaw; m.arms.forEach((g, i) => { g.root.rotation.x = -2.75 * arms[i] + 0.06 * Math.sin(t * 0.05 + i); g.root.rotation.z = (i ? 1 : -1) * (0.1 + 0.06 * Math.sin(t * 0.04)); });
}
const floorOf = h => { let k = 99; for (const c of h.cells.values()) if (!c.kind) k = Math.min(k, c.k); return k; }, slumpOf = h => { for (const c of h.cells.values()) if (!c.kind) return c.dy; return 0; };
export function idleScraper(site) {
    const m = faceOf(site), h = site.scraper; let t = 0; return { step(dt) { t += dt; const nod = Math.max(0, Math.sin(t * 0.012)); wears(site, h, m, floorOf(h), { shut: nod, cross: 0.3 * (1 - nod), jaw: 0.1 + 0.5 * nod, t }); } };
}

export function spawnScraper(site) {
    const { yard } = site, m = faceOf(site), unit = makeUnit({ group: new THREE.Group(), name: 'The Scraper', hp: 100, color: '#8fa4ff', xp: 400, boss: true, radius: 50, think() {}, resist: () => 0 }); unit.userData.decoy = true;
    const now = { mode: 'wake', golds: 0, falls: 0, blows: 0, bad: 0, amp: 0, sway: 0, away: 0, gold: null, x: HOME.x, z: HOME.z, yaw: Math.PI, ring: null, length: 0 }, told = {}, spare = []; let h = site.scraper, t = 0, clock = 0, throws = 120, calls = CALLS.every, side = 0, arms = [0, 0], shut = 0.6, jaw = 0.2, cross = 0.6, hop = 0, lean = 0, rest = 0, axis = null, ended = false, tall = 0, headAt = 0; site.boss = now; h.led = true;
    const say = (key, ...line) => { if (!told[key]) { told[key] = true; banner(...line); } }, to = mode => { now.mode = mode; clock = 0; }, mine = () => Math.hypot(rig.t.x - h.x, rig.t.z - h.z), bearing = () => Math.atan2(rig.t.x - h.x, rig.t.z - h.z);
    const flat = (shape, color, o) => { const g = new THREE.Mesh(shape.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); g.renderOrder = 5; g.visible = false; g.userData.noHit = true; scene.add(g); return g; };
    const strip = flat(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), BAD, 0.35), here = flat(new THREE.RingGeometry(0.82, 1, 40), GOOD, 0.95), arrow = (() => { const s = new THREE.Shape(); [[-10, 40], [-10, 120], [-26, 120], [0, 165], [26, 120], [10, 120], [10, 40]].forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); return flat(new THREE.ShapeGeometry(s), GOOD, 0.8); })();
    const hide = () => { strip.visible = here.visible = arrow.visible = false; }, bump = (x, z, v) => { const dx = rig.t.x - x, dz = rig.t.z - z, d = Math.hypot(dx, dz) || 1; rig.shove(dx / d * v, dz / d * v); site.hits++; _playWreck('smash'); };
    const golds = () => [...h.cells.values()].filter(c => c.kind === 'gold');

    /** A keystone is out: its storey bursts, and he is a storey shorter. */
    const cracks = []; site.told = (kind, o) => {
        if (kind === 'break' && o.house === h && o.cell.kind === 'gold') cracks.push(o.cell.k);
        if (kind === 'slam' && o.house === h) { addShake(0.4); jaw = 1; }
    };
    function crumbles() { for (const k of cracks.splice(0)) { now.golds++; heal(5); _playKillConfirm(); _playWreck('ding'); sparkle(yard.spot(h, 0, k * S, 0) && _a.set(h.x, F + k * S + 12, h.z), GOLD, 26); if ([...h.cells.values()].some(c => c.k === k)) yard.pancake(h, k); jaw = 1; now.cracked = 60; return true; } return false; }

    // --- 1: storey by storey -------------------------------------------------------------------------------------------------------------------------
    function floors(dt) {
        clock += dt; h.yaw = turn(h.yaw, bearing(), 0.006 * dt); h.moved = true; if (!crumbles() && !golds().length && now.golds < 2) { now.golds = 2; now.cracked = 60; _playWreck('ding'); } /* (one that came down with its storey counts, too) */ const g = golds()[0]; now.gold = g ?? null; here.visible = false;
        if (now.mode === 'wake') { shut = near(shut, 0, 0.02 * dt); if (clock > 60) to('stand'); arms = [0, 0]; return; }
        if ((throws -= dt) <= 0 && now.mode === 'stand') { to('wind'); side = 1 - side; const x = rig.t.x + rig.t.vx * 40, z = rig.t.z + rig.t.vz * 40; now.ring = { x, z, t: THROW.winds + THROW.warn }; warn(x, z, THROW.hit, THROW.winds + THROW.warn); _playWreck('wind'); }
        if ((calls -= dt) <= 0 && now.mode === 'stand' && h.lost.length) { to('call'); _playWreck('call'); emit(RING, h.x, F + 60, h.z, { life: 0.8, s0: 40, s1: 260, color: [0.7, 0.8, 1], a: 0.6 }); say('call', 'He calls his blocks back', 'Hit the same place again before the hole is closed'); }
        if (now.ring && (now.ring.t -= dt) <= 0) now.ring = null; arms = arms.map((v, i) => near(v, now.mode === 'call' ? 1 : now.mode === 'wind' && i === side ? clamp01(clock / 40) * 0.95 : 0, 0.07 * dt));
        if (now.mode === 'call' && clock > CALLS.winds) { yard.recall(h, CALLS.blocks); calls = CALLS.every; to('stand'); }
        if (now.mode === 'wind' && clock > THROW.winds) { throws_(now.ring); throws = THROW.every; to('stand'); }
        cross = near(cross, 0.8, 0.03 * dt);
    }
    function throws_(ring) {
        if (!ring) return; const b = spare.pop() ?? brick(); m.arms[side].hand.getWorldPosition(_a); _playWreck('fling');
        lob(b, _a, _b.set(ring.x, F + 12, ring.z), { time: THROW.warn, up: 70, gone: q => spare.push(q), land(x, z) { _playWreck('hit'); addShake(0.16); dust(x, 4, z, 5, 60); if (Math.hypot(rig.t.x - x, rig.t.z - z) < THROW.hit + 18) { bump(x, z, 3); say('ring', 'Out of the red ring!', 'What hits you makes you lose your swing'); } } });
    }

    // --- Between two phases ------------------------------------------------------------------------------------------------------------------------------
    /** The old one comes apart, and a new one is made of everything there is. */
    function remakes(plan, more) {
        hide(); h.lean = null; const old = h, x = Math.max(-240, Math.min(240, old.x)), z = Math.max(430, Math.min(540, old.z)), floor = floorOf(old); for (const c of [...old.cells.values()]) if (c.kind) { c.home = null; yard.loosen(old, c, rnd(-2, 2), rnd(0.5, 2), rnd(-2, 2)); } yard.remove(old); headAt = floor;
        h = site.scraper = yard.shell({ x, z, yaw: old.yaw, w: plan.layers[0][0].length, d: plan.layers[0].length, led: true, from: null, ...more }); yard.gather(h, plan, site.draws); for (const c of h.cells.values()) if (!c.kind) c.hidden = true;
        tall = plan.layers.length - HEAD; lean = 0; to('build'); shut = 0; jaw = 1; now.gold = null; _playWreck('call');
    }
    /** The head rides up on what is finished of him → is he ready? */
    function builds(dt) { let k = 0; while (k < tall && [...Array(h.w * h.d)].every((_, i) => h.cells.has(keyOf(i % h.w, k, Math.floor(i / h.w))))) k++; headAt = near(headAt, k, 0.09 * dt); arms = arms.map(v => near(v, 1, 0.05 * dt)); if (k < tall || headAt !== k) if (clock < 500) return false; headAt = tall; return true; }

    // --- 2: he falls upon you ----------------------------------------------------------------------------------------------------------------------------
    /** Over his front edge (a > 0) or his back one, a radians. */
    const tips = a => { const e = 1.5 * S; h.lean = Math.abs(a) < 0.001 ? null : { ux: 0, uz: Math.sign(a), px: 0, py: 0, pz: Math.sign(a) * e, a: Math.abs(a) }; h.moved = true; };
    /** The next keystone: in his back, one storey up, where he cannot reach it. */
    function hides() {
        const c = h.cells.get(keyOf(1, 1, 0)); if (c?.kind === 'gold') { now.gold = c; return; } if (c) yard.loosen(h, c, -Math.sin(h.yaw) * 2, 1.5, -Math.cos(h.yaw) * 2);
        h.lost = h.lost.filter(q => !(q.i === 1 && q.k === 1 && q.j === 0)); const g = { i: 1, k: 1, j: 0, k0: 1, kind: 'gold', color: 0xffffff, hp: Infinity, max: 1.1, dy: 0, home: h }; h.cells.set(keyOf(1, 1, 0), g); site.draws(g); now.gold = g;
    }
    function falls(dt) {
        clock += dt; here.visible = false; if (now.mode === 'build') { if (builds(dt)) { hop = 0; to('hop'); } return; } if (crumbles()) { now.falls++; now.gold = null; if (now.falls < FALL.times) say('once', 'His back is cracked!', 'He gets up. Once more'); if (now.mode === 'flat') clock = FALL.lies; }
        for (const o of yard.houses) if (o !== h && o.mode === 'stand' && !o.stiff && Math.hypot(o.x - h.x, o.z - h.z) < 110 && (now.mode === 'hop' || now.mode === 'flat' && clock < 2)) for (const [x, z] of now.mode === 'flat' ? [1, 2, 3, 4, 5].map(k => [h.x + Math.sin(h.yaw) * k * 34, h.z + Math.cos(h.yaw) * k * 34]) : [[h.x + Math.sin(h.yaw) * 44, h.z + Math.cos(h.yaw) * 44]]) if (Math.hypot(o.x - x, o.z - z) < 80 && rest <= 0) { yard.hit(o, x, 40, z, 3.4, Math.sin(h.yaw), 0, Math.cos(h.yaw), 40); rest = 14; } rest -= dt;
        if (now.mode === 'hop') {
            strip.visible = false; h.yaw = turn(h.yaw, bearing(), 0.03 * dt); hop += dt; const k = (hop % FALL.hops) / FALL.hops, far = mine(); h.y = Math.sin(k * Math.PI) * 22; if (far > FALL.near - 20) { const v = FALL.stride / FALL.hops * dt; h.x += Math.sin(h.yaw) * v; h.z += Math.cos(h.yaw) * v; } h.x = Math.max(80 - LAND.x, Math.min(LAND.x - 80, h.x)); h.z = Math.max(RIVER.z1 + 90, Math.min(LAND.north - 80, h.z)); h.moved = true; yard.push(h.x, h.z, 50, 0, 0);
            if (hop - dt < Math.floor(hop / FALL.hops) * FALL.hops) { _playWreck('stomp'); addShake(0.18); dust(h.x, 2, h.z, 4, 70); } if (clock > 60 && far < FALL.near && k < 0.1 && Math.abs(wrap(bearing() - h.yaw)) < 0.3 || clock > 620) { h.y = 0; if (!now.gold || !h.cells.has(keyOf(1, 1, 0))) hides(); to('aim'); _playWreck('creak'); }
            arms = arms.map(v => near(v, 0.35, 0.05 * dt)); cross = 1;
        } else if (now.mode === 'aim') {
            if (clock < FALL.turns) h.yaw = turn(h.yaw, bearing(), 0.022 * dt); lean = near(lean, -0.2, 0.004 * dt); tips(lean); now.length = height() * S + 24; strip.visible = true; strip.position.set(h.x + Math.sin(h.yaw) * 36, F + 3, h.z + Math.cos(h.yaw) * 36); strip.scale.set(84, 1, now.length); strip.rotation.y = h.yaw; strip.rotation.x = 0; strip.material.opacity = clock < FALL.turns ? 0.28 : 0.4 + 0.2 * Math.sin(clock * 0.6); arms = arms.map(v => near(v, 1, 0.05 * dt)); jaw = 0.8;
            if (clock > FALL.aims) { to('drop'); _playWreck('topple'); }
        } else if (now.mode === 'drop') {
            const k = clamp01(clock / FALL.drops); tips(lean + (Math.PI / 2 - lean) * k * k * k); if (k < 1) return; strip.visible = false; to('flat'); _playWreck('slam'); addShake(0.8); for (let i = 1; i < 7; i++) dust(h.x + Math.sin(h.yaw) * (30 + i * 24), 2, h.z + Math.cos(h.yaw) * (30 + i * 24), 4, 110, 1.3);
            const s = Math.sin(h.yaw), c = Math.cos(h.yaw), dx = rig.t.x - h.x, dz = rig.t.z - h.z, along = dx * s + dz * c, across = dx * c - dz * s; if (along > 0 && along < now.length + 60 && Math.abs(across) < 72) { rig.shove(Math.sign(across || 1) * c * 7 + s * 2, -Math.sign(across || 1) * s * 7 + c * 2); site.hits++; say('flat', 'Out of the red strip!', 'He falls where he looked last. Beside it nothing happens to you'); } else say('miss', 'He missed you!', 'His back is up: the ball over the gold, and drop it');
        } else if (now.mode === 'flat') {
            shut = near(shut, 0.6, 0.02 * dt); jaw = 0.5; arms = arms.map(v => near(v, 0.9, 0.05 * dt)); const g = now.gold; if (g && h.cells.get(keyOf(g.i, g.k, g.j)) === g) { if (g.hp === Infinity) g.hp = g.max; const o = yard.at(h, g); now.at = { x: o.x, y: o.y, z: o.z }; here.visible = true; here.position.set(o.x, F + o.y + 14, o.z); here.scale.setScalar(26 * (1 + 0.08 * Math.sin(t * 0.15))); if (Math.random() < 0.2 * dt) emit(GLOW, o.x + rnd(-10, 10), F + o.y + 14, o.z + rnd(-10, 10), { vy: 24, life: 1, s0: 3, s1: 1, color: GOLD, a: 0.9 }); }
            if (clock > FALL.lies) { if (now.gold) now.gold.hp = Infinity; now.at = null; to('rise'); _playWreck('creak'); }
        } else if (now.mode === 'rise') { const k = clamp01(clock / FALL.rises); tips(Math.PI / 2 * (1 - k * k * (3 - 2 * k))); shut = near(shut, 0, 0.03 * dt); if (k === 1) { lean = 0; tips(0); if (h.lost.length) yard.recall(h, 4); to('hop'); hop = 0; } }
    }
    const height = () => h.height();

    // --- 3: taller than ever -------------------------------------------------------------------------------------------------------------------------------
    function grows() { remakes(TALL, { id: 'tall', stiff: true }); h.onPush = blow; }
    function sways(dt) {
        clock += dt; rest -= dt; if (now.mode === 'build') { if (builds(dt)) { to('sway'); now.amp = SWAY.first; now.phase = 0; axis = null; _playWreck('roar'); say('tall', 'Taller than everybody!', 'But he sways. Hit him the way he is swaying, and it gets worse'); } return; }
        if (now.mode === 'sway') {
            const was = Math.sin(now.phase); now.phase += Math.PI * 2 / SWAY.time * dt; const s = Math.sin(now.phase); if (!axis || Math.sign(was) !== Math.sign(s)) { const a = Math.atan2(h.x - rig.t.x, h.z - rig.t.z); if (!axis || Math.abs(wrap(a - axis.a)) > 0.35) axis = { a }; _playWreck('creak'); } // away from the crane, and back to him
            const a = now.amp * s, back = Math.sign(a) || 1, wx = Math.sin(axis.a) * back, wz = Math.cos(axis.a) * back, cy = Math.cos(h.yaw), sy = Math.sin(h.yaw), ux = wx * cy - wz * sy, uz = wx * sy + wz * cy; h.lean = { ux, uz, px: ux * S, py: 0, pz: uz * S, a: Math.abs(a) }; h.moved = true; now.away = Math.cos(now.phase); now.sway = a;
            const good = now.away > 0.12; arrow.visible = true; arrow.position.set(h.x, F + 3, h.z); arrow.rotation.y = axis.a + (now.away > 0 ? 0 : Math.PI); arrow.material.color.setHex(good ? GOOD : BAD); arms = arms.map((v, i) => near(v, 0.5 + 0.45 * Math.sin(now.phase + i * Math.PI), 0.06 * dt)); jaw = 0.4 + 0.5 * now.amp / SWAY.brink; cross = 1 - 2 * now.amp / SWAY.brink; if (mine() < 74) bump(h.x, h.z, 3);
            if (now.amp >= SWAY.brink && s > 0.3 && now.away > 0) { h.led = false; h.onPush = null; yard.fell(h, Math.sin(axis.a), Math.cos(axis.a), 0.014); h.lean.a = Math.max(0.03, a); to('timber'); arrow.visible = false; _playWreck('topple'); banner('Timber!', ''); }
            return;
        }
        if (now.mode === 'timber') { jaw = 1; cross = -0.8; arms = arms.map(v => near(v, 1, 0.08 * dt)); if (h.mode === 'lie') { to('lies'); addShake(1); for (let i = 1; i < 9; i++) dust(h.x + Math.sin(axis.a) * i * 27, 2, h.z + Math.cos(axis.a) * i * 27, 4, 110, 1.4); } else if (clock > 400) to('lies'); return; }
        if (now.mode === 'lies') { shut = near(shut, 1, 0.012 * dt); jaw = 0.2 + 0.2 * Math.sin(t * 0.05); cross = near(cross, 0, 0.03 * dt); arms = arms.map(v => near(v, 0.05, 0.02 * dt)); if (clock > 60 && !told.long) { told.long = true; heal(10); _playKillConfirm(); _playWreck('fanfare'); banner('Lying down he is the longest!', 'In the whole nursery. And now he can sleep'); sparkle(m.root.position, GOLD, 40); } snores(dt); if (unit.hp > 0 && clock > 250) unit.hp = 0; }
    }
    const snores = dt => { if (Math.random() < 0.03 * dt) emit(GLOW, m.root.position.x, m.root.position.y + 40, m.root.position.z, { vx: 6, vy: 18, life: 2.4, s0: 4, s1: 11, color: [0.8, 0.88, 1], a: 0.6 }); };
    /** The ball has hit the tower: with the sway, or against it? */
    function blow(dx, dz, v) {
        if (now.mode !== 'sway' || rest > 0 || v < SWAY.least) return; rest = SWAY.rests; const with_ = (dx * Math.sin(axis.a) + dz * Math.cos(axis.a)) * Math.sign(now.away); _playWreck('smash');
        if (with_ > 0.25 && Math.abs(now.away) > 0.1) { now.blows++; now.amp += SWAY.more * Math.min(1.35, v / 3.6); heal(4); emit(RING, h.x, F + 150, h.z, { life: 0.5, s0: 40, s1: 170, color: [0.5, 1, 0.6], a: 0.8 }); _playWreck('ding'); if (now.amp < SWAY.brink) banner(now.blows === 1 ? 'He sways more!' : 'Nearly!', 'Hit him once more, the same way.'); }
        else { now.bad++; now.amp = Math.max(SWAY.first, now.amp - SWAY.less); say('against', 'That steadied him', 'Wait until he leans away from you: the green arrow'); }
    }

    const fight = phases(() => unit.hp, [
        { note: () => (now.mode === 'call' ? 'The Scraper is calling his blocks back. Hit the keystone quickly, before he is complete again.' : now.ring ? 'Out of the red ring!' : 'A gold keystone holds the storey behind the lit windows. Hit it with the ball to knock it out.'), aim: () => _a.set(h.x, F + ((now.gold?.k ?? 2) + 0.5) * S, h.z), enter() { playBossRoar(); }, step: floors, done: () => now.golds >= 2 && !h.slumps && (now.cracked -= 1) < 0 },
        { title: 'Now he falls for you', sub: 'The Scraper will throw himself down on you. Drive off the red strip, and when he lies there, drop the ball on the gold block on his back.', enter() { heal(8); clearLobs(); now.ring = null; remakes(SQUAT, { id: 'scraper', tame: true }); },
            note: () => (now.mode === 'build' ? 'He is building himself up' : now.mode === 'aim' || now.mode === 'drop' ? 'Out of the red strip!' : now.mode === 'flat' ? 'The Scraper is lying down. Bring the ball over the gold block on his back and drop it with [missile].' : 'The Scraper is coming to throw himself on you. Drive aside, so that he falls beside you.'), aim: () => (now.at ? _a.set(now.at.x, F + now.at.y + 20, now.at.z) : _a.set(h.x, F + 170, h.z)), step: falls, done: () => now.falls >= FALL.times && now.mode === 'hop' && !h.slumps },
        { title: 'He takes everything there is', sub: 'He has made himself taller than ever, and he sways. Hit him the way he is swaying, until he falls over.', enter() { heal(8); grows(); },
            note: () => ({ build: 'He is building himself up', timber: 'There he goes!', lies: 'Sh. He sleeps' })[now.mode] ?? (now.away > 0.12 ? 'He is leaning away from you. Hit him now to push him over.' : 'He is swaying back towards you. Keep the ball pulled back, and wait until he leans away.'), aim: () => _a.set(h.x, F + (now.mode === 'lies' ? 60 : 200), h.z), step: sways, done: () => false },
    ]);
    const progress = () => [now.golds / 2, now.falls / FALL.times, now.mode === 'lies' ? 0.97 : clamp01((now.amp - SWAY.first) / (SWAY.brink - SWAY.first)) * 0.85][fight.index];
    return {
        unit, fight, gentle: true, maxHp: 100, hp: () => (unit.hp > 0 ? Math.max(1, 100 * (1 - (fight.index + progress()) / 3)) : 0), angry: () => fight.index === 1, now, house: () => h,
        tick(dt) {
            t += dt; if (unit.hp > 0) fight.step(dt); now.x = h.x; now.z = h.z; now.yaw = h.yaw; now.height = h.height(); jaw = near(jaw, 0.15, 0.02 * dt);
            const floor = now.mode === 'build' ? headAt : fight.index === 2 ? tall : floorOf(h); wears(site, h, m, floor, { shut, cross, jaw, arms, t, bob: fight.index === 2 || now.mode === 'build' ? 0 : slumpOf(h) }); if (fight.index < 2 && now.mode !== 'flat') yard.feet(h, rig.blocks); unit.group.position.set(m.root.position.x, m.root.position.y + 20, m.root.position.z);
        },
        end() { ended = true; clearLobs(); hide(); rig.clear(); }, rest(dt) { t += dt; if (ended) snores(dt); }, begins() { to('wake'); },
    };
}
