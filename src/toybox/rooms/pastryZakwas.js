/**
 * Zakwas, Grandma's sourdough: three days by the warm stove, and nobody has baked anything of him. Three phases (phases.js), and no shot is fired. What is
 * slow rolls him flat, what is fast pushes him (rig.slows):
 *   warm     he climbs out of his bowl and grows by the stove. Pushed under the window, and the spoon in its handle knocked: in the frost he stops growing
 *   two      rolled flat he falls into two, and the two creep together again. Flour between them holds them up, every gingerbread man of the second stage
 *            stands on the border and strikes back. Kept apart long enough they grow tired
 *   flat     both under the largest cutter: pushed into its shadow, rolled out there. Then the peg that holds its string
 * He becomes a gingerbread man as big as a door, and is proud of it.
 *
 *   zakwasFigure()       he as he sits in his bowl from the start (toybox/waiting.js)
 *   spawnZakwas(site)    → what bosses.js asks of a boss; `now` is what the co-pilot reads
 */
import { _playKillConfirm, _playPastry, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/roller.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { clearLobs, lob, warn } from './lobs.js';
import { BIG, BOWL, FROST, PEG, SPOON } from './pastryMap.js';
import * as M from './pastryModels.js';
import { beside, far, keepOn, puffs, turn, under } from './pastryPlay.js';
import { clamp01, ease, near, rnd } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.85, 0.4], FROSTY = [0.8, 0.92, 1], TAU = Math.PI * 2, _a = new THREE.Vector3(), _b = new THREE.Vector3(), { DRUMS } = M;
/** Under the roller: how fast he gets flat (slow, under full weight) and round again; how far a push slides him to the side. */
export const ROLLED = Object.freeze({ slow: 0.009, heavy: 0.016, back: 0.0045, slides: 0.16 });
/** By the stove: where he sits, how fast he grows there and up to what, what rolling takes off, how fast he crawls back; how long the window stays open, how long the frost needs. */
export const WARMED = Object.freeze({ x: 320, z: 50, r: 200, grows: 0.00055, most: 1.6, takes: 0.0026, least: 0.9, crawls: 0.25, open: 960, chills: 110 });
/** In two: how flat he has to be to part, how far they are thrown, how fast they creep, how much flour holds them up and how fast they eat it; how long apart is enough, how much of it is left when they meet; a man's blow and how long he is dizzy after it. */
export const PARTED = Object.freeze({ at: 0.72, thrown: 15, creeps: 0.6, flour: 0.1, eats: 0.003, apart: 900, keeps: 0.6, meets: 64, blow: 4.6, dizzy: 400 });
/** Under the cutter: how near its middle, how flat; how fast one gets round again inside and outside. */
export const PRESSED = Object.freeze({ r: 84, flat: 0.86, inside: 0.0007, outside: 0.009, crawls: 0.2 });
export const SPIT = Object.freeze({ every: 270, warn: 74, hit: 40, sticks: 100 });

export function zakwasFigure() { const m = M.zakwas(), g = new THREE.Group(); let t = 0; m.root.position.y = -26; m.root.scale.setScalar(0.96); g.add(m.root); m.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); m.root.children[0].children[0].onBeforeRender = () => { t++; m.pose(t, { cross: 0.4, jaw: 0.15 + 0.12 * Math.sin(t * 0.03), look: Math.sin(t * 0.012), pant: 0.2 }); }; return g; }

export function spawnZakwas(site) {
    const { dough, window: win, big } = site, unit = makeUnit({ group: new THREE.Group(), name: 'Zakwas', hp: 100, color: '#f0d898', xp: 400, boss: true, radius: 50, think() {}, resist: () => 0 }); unit.userData.decoy = true;
    const now = { mode: 'climbs', parts: [], chill: 0, apart: 0, fitted: 0, foe: null, line: null, melts: 0 }, middle = new THREE.Vector3(); let t = 0, clock = 0, spits = 200, shout = 0, gurgle = 0, giant = null, ended = false, side = 0; const spare = [];
    const to = mode => { now.mode = mode; clock = 0; }, wide = p => 47 * p.s * (1 + 0.5 * p.flat), high = p => 78 * p.s * (1 - 0.88 * p.flat);
    function part(x, z, s) { const m = M.zakwas(); m.root.position.set(x, F, z); scene.add(m.root); const p = { m, x, y: 0, z, s, flat: 0, vx: 0, vz: 0, yaw: Math.PI, hop: null, fits: false, cold: 0, press: false, held: false, shout: 0 }; now.parts.push(p); return p; }
    part(BOWL.x, BOWL.z, 0.96).y = BOWL.h - 26;
    const hops = (p, x, z, up, time, then) => { p.hop = { x: p.x, y: p.y, z: p.z, gx: x, gz: z, up, time, t: 0, then }; _playPastry('boing'); };

    /** The roller and one of him: slow it goes over him, fast it pushes him along. */
    function meets(p, dt) {
        p.press = false; if (p.hop) return; const { t: ride } = rig, r = wide(p), { u, f } = beside(p.x, p.z), v = ride.v; if (Math.abs(u) > DRUMS.half + r * 0.72 || Math.abs(f) > DRUMS.at + DRUMS.r + r * 0.9) return;
        const s = Math.sin(ride.heading), c = Math.cos(ride.heading);
        if (rig.slows() || p.flat > 0.45 || p.fits) {
            if (Math.abs(v) < 0.05 || !under(p.x, p.z, r * 0.45)) return; p.press = true; rig.load = Math.max(rig.load, 0.2 * (1 - p.flat)); p.flat = Math.min(1, p.flat + (rig.heavy ? ROLLED.heavy : ROLLED.slow) * dt); if ((side -= dt) <= 0) { side = 20; _playPastry('knead'); } return;
        }
        const reach = DRUMS.at + DRUMS.r + r * 0.72, ahead = f > 0 ? 1 : -1, deep = reach - Math.abs(f); if (deep <= 0 || ahead * v <= 0.05) return;
        if (Math.abs(u) > DRUMS.half) { const out = Math.sign(u) * Math.min(DRUMS.half + r * 0.72 - Math.abs(u), 1.2 * Math.abs(v) * dt); p.x -= c * out; p.z += s * out; return; } // (past him: he is only shoved aside)
        p.x += s * ahead * deep; p.z += c * ahead * deep; const slide = Math.abs(u) > 12 ? Math.sign(u) * Math.abs(v) * ROLLED.slides * Math.min(1, Math.abs(u) / 50) * dt : 0; p.x -= c * slide; p.z += s * slide; rig.load = Math.max(rig.load, 0.12 + 0.55 * Math.max(0, p.s - 1)); if ((side -= dt) <= 0) { side = 26; _playPastry('shove'); }
    }
    function moves(p, dt) {
        if (p.hop) { const h = p.hop; h.t += dt; const k = Math.min(1, h.t / h.time); p.x = h.x + (h.gx - h.x) * k; p.z = h.z + (h.gz - h.z) * k; p.y = h.y * (1 - k) + h.up * 4 * k * (1 - k); if (k >= 1) { p.hop = null; p.y = 0; p.flat = Math.max(p.flat, 0.35); _playPastry('plop'); addShake(0.3); puffs(p.x, 8, p.z, 14, 90); h.then?.(); } return; }
        p.x += p.vx * dt; p.z += p.vz * dt; const keep = Math.pow(0.9, dt); p.vx *= keep; p.vz *= keep; keepOn(p, 40);
    }
    const crawls = (p, x, z, v, dt) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1; if (d > 6) { const k = Math.min(d, v * (1 - p.flat) * dt); p.x += dx / d * k; p.z += dz / d * k; } };

    /** A lump of himself, where the roller will be. */
    function spit(dt, every = SPIT.every) {
        if (now.foe && (now.foe.t -= dt) <= 0) now.foe = null; if ((spits -= dt) > 0) return; const p = now.parts.filter(o => o.flat < 0.4 && !o.hop && !o.fits).sort((a, b) => far(b, rig.t) - far(a, rig.t))[0]; spits = every * rnd(0.85, 1.2); if (!p) return;
        const x = rig.t.x + rig.t.vx * 34, z = rig.t.z + rig.t.vz * 34, b = spare.pop() ?? M.blob(); b.scale.setScalar(1); now.foe = { x, z, t: SPIT.warn }; warn(x, z, SPIT.hit, SPIT.warn); p.shout = 1; _playPastry('spit');
        lob(b, _a.set(p.x, F + high(p), p.z), _b.set(x, F + 6, z), { time: SPIT.warn, up: 80, gone: q => spare.push(q), land(ax, az) { _playPastry('splat'); puffs(ax, 8, az, 9, 70); const d = Math.hypot(rig.t.x - ax, rig.t.z - az); if (d < SPIT.hit + 16) { site.hits++; rig.shove((rig.t.x - ax) / (d || 1) * 1.6, (rig.t.z - az) / (d || 1) * 1.6, SPIT.sticks); site.say('sticky', 'Dough on your drums!', 'It falls off by itself, but until then you are slow. Stay out of the red rings'); } else dough.puff(ax, az, 46); } });
    }

    // --- 1: by the stove ------------------------------------------------------------------------------------------------------------------------------
    function warm(dt) {
        clock += dt; const p = now.parts[0]; if (now.mode === 'climbs') { if (clock > 40 && !p.hop) hops(p, WARMED.x, WARMED.z, 60, 46, () => to('sits')); return; } if (now.mode === 'shivers') return;
        spit(dt); const stove = Math.hypot(p.x - WARMED.x, p.z - WARMED.z) < WARMED.r, frost = Math.hypot(p.x - FROST.x, p.z - FROST.z) < FROST.r; now.stove = stove; now.frost = frost; now.far = Math.hypot(p.x - FROST.x, p.z - FROST.z);
        if (p.press) p.s = Math.max(WARMED.least, p.s - WARMED.takes * dt); else if (stove && !win.left) p.s = Math.min(WARMED.most, p.s + WARMED.grows * dt * (1 - p.flat)); if (!p.press) p.flat = Math.max(0, p.flat - ROLLED.back * dt); crawls(p, WARMED.x, WARMED.z, WARMED.crawls * (!frost ? 1 : win.open > 0.5 ? 0.15 : 0.35), dt); // (the floor there is cold: he gets stiff)
        if (p.s > 1.35) site.say('grows', 'By the stove he grows faster than you can roll', 'Push him away from the warmth: fast, without the weight');
        if (win.free && far(rig.t, SPOON) < SPOON.r + 42) { win.knock(WARMED.open); if (!frost) site.say('early', 'The window is open, but he is not under it', 'Out there it is freezing. Push him into the blue light, then the spoon'); }
        if (win.open > 0.5 && frost) { now.chill = Math.min(1, now.chill + dt / WARMED.chills); if (Math.random() < 0.4 * dt) puffs(p.x, 60 * p.s, p.z, 1, 30, FROSTY); if (now.chill >= 1) { to('shivers'); _playPastry('freeze'); heal(8); } } else now.chill = Math.max(0, now.chill - dt / 500); p.cold = now.chill;
    }

    // --- 2: one and one ---------------------------------------------------------------------------------------------------------------------------------
    function border(x, z, a) { // the men take their places across the way between the two
        const men = site.good(); now.line = { x, z, a }; men.forEach((o, i) => { const q = (i - (men.length - 1) / 2) * 40; o.post = { x: x + Math.sin(a) * q, z: z + Math.cos(a) * q }; });
    }
    function splits(p) {
        const a = rig.t.heading, s = Math.sin(a), c = Math.cos(a); p.s = 0.8; p.flat = 0.3; const q = part(p.x, p.z, 0.8); q.flat = 0.3; q.cold = p.cold; q.yaw = p.yaw; for (const [o, k] of [[p, -1], [q, 1]]) { o.x -= c * 40 * k; o.z += s * 40 * k; o.vx = -c * PARTED.thrown * k; o.vz = s * PARTED.thrown * k; }
        to('two'); _playPastry('split'); addShake(0.4); puffs(p.x, 20, p.z, 22, 120); border((p.x + q.x) / 2, (p.z + q.z) / 2, a); heal(4); site.say('split', 'Two of him!', site.good().length ? 'Flour between them, quickly. Your gingerbread men hold the border' : 'Flour between them, quickly, or they stick together again');
    }
    function two(dt) {
        clock += dt; const [p, q] = now.parts; spit(dt, 320); if (now.mode === 'hops') return;
        if (now.mode === 'one') { if (!p.press) p.flat = Math.max(0, p.flat - ROLLED.back * 0.7 * dt); crawls(p, 0, 40, 0.25, dt); if (p.flat >= PARTED.at) splits(p); return; }
        if (now.mode !== 'two') return; const d = far(p, q);
        for (const [o, e] of [[p, q], [q, p]]) {
            if (!o.press) o.flat = Math.max(0, o.flat - ROLLED.back * 0.5 * dt); const dx = (e.x - o.x) / d, dz = (e.z - o.z) / d, r = wide(o) * 0.8, ax = o.x + dx * r, az = o.z + dz * r; o.held = dough.floured(ax, az) > 0.12 || dough.floured(ax + dx * 14, az + dz * 14) > 0.12; if (o.held) dough.sweep(ax + dx * 6, az + dz * 6, 34, PARTED.eats * dt); crawls(o, e.x, e.z, PARTED.creeps * (o.held ? PARTED.flour : 1), dt);
            for (const g of site.good()) if (g.ready && g.post && g.mode === 'helps' && Math.hypot(g.x - o.x, g.z - o.z) < r + 24) { g.whacks(PARTED.dizzy); o.vx -= dx * PARTED.blow; o.vz -= dz * PARTED.blow; o.shout = 0.7; break; }
        }
        if (d > 120) now.apart = Math.min(1, now.apart + dt / PARTED.apart * (p.held && q.held ? 1.25 : 1)); now.gap = d;
        if (d < PARTED.meets) { const o = now.parts.pop(); scene.remove(o.m.root); p.x = (p.x + o.x) / 2; p.z = (p.z + o.z) / 2; p.s = 1.1; p.flat = 0; now.apart *= PARTED.keeps; to('one'); now.melts++; for (const g of site.men) g.post = null; _playPastry('merge'); puffs(p.x, 30, p.z, 12, 60); banner('One again!', 'Roll him flat once more, and then strew the flour between the two parts more quickly.'); }
    }

    // --- 3: under the cutter -----------------------------------------------------------------------------------------------------------------------------
    function flat(dt) {
        clock += dt; if (now.mode === 'falls') { if (big.down) lands(); return; } if (now.mode === 'baked') { baked(); return; }
        spit(dt, 320); const [one, other] = now.parts, gap = far(one, other); if (gap < 46) for (const [o, e] of [[one, other], [other, one]]) if (!o.fits && !o.hop) { o.x += (gap > 1 ? (o.x - e.x) / gap : o === one ? 1 : -1) * 0.6 * dt; o.z += (gap > 1 ? (o.z - e.z) / gap : 0) * 0.6 * dt; } // (side by side)
        for (const p of now.parts) {
            if (p.fits) { p.flat = near(p.flat, 1, 0.02 * dt); continue; } const e = far(p, BIG), inside = e < PRESSED.r; p.inside = inside; if (!p.press) p.flat = Math.max(0, p.flat - (inside ? PRESSED.inside : PRESSED.outside) * dt); if (!inside || p.flat < 0.3) crawls(p, WARMED.x, WARMED.z, PRESSED.crawls, dt);
            if (inside && p.flat >= PRESSED.flat) { p.fits = true; now.fitted++; _playPastry('ready'); _playKillConfirm(); heal(5); sparkle(_a.set(p.x, F + 20, p.z), GOLD, 20); banner(tr`Flat ${now.fitted}/2`, now.fitted === 1 ? 'Now knock down the other chimney beside it.' : 'Everything lies under the cutter. Now knock over the peg that holds its string!'); }
        }
        if (now.fitted === 2 && far(rig.t, PEG) < PEG.r + 44) { to('falls'); big.drops(); puffs(PEG.x, 20, PEG.z, 8, 60); }
    }
    function lands() {
        to('baked'); _playPastry('clang'); addShake(0.7); puffs(BIG.x, 10, BIG.z, 40, 170, [1, 0.99, 0.95]); for (const p of now.parts) p.m.root.visible = false; for (let i = 0; i < dough.h.length; i++) if (site.shape(dough.x(i), dough.z(i))) dough.h[i] = 0; site.mark(false); site.repaint();
        giant = M.giant(); giant.root.position.set(BIG.x, F + 9, BIG.z - BIG.r * 0.95); giant.stand(0); scene.add(giant.root); if (Math.hypot(rig.t.x - BIG.x, rig.t.z - BIG.z) < 170) { const d = far(rig.t, BIG) || 1; rig.shove((rig.t.x - BIG.x) / d * 7, (rig.t.z - BIG.z) / d * 7); }
    }
    function baked() {
        if (clock > 36 && !now.up) { now.up = true; big.rises(); }
        const k = clamp01((clock - 84) / 70); giant.stand(ease(k)); if (k > 0) giant.root.rotation.y = ease(k) * Math.atan2(rig.t.x - BIG.x, rig.t.z - BIG.z); giant.root.position.y = F + 9 * (1 - k) + (ended ? Math.abs(Math.sin(t * 0.12)) * 10 : 0);
        if (k >= 1 && !ended) { ended = true; _playPastry('fanfare'); _playKillConfirm(); addShake(0.3); heal(10); sparkle(_a.set(BIG.x, F + 250, BIG.z - 90), GOLD, 60); banner('A gingerbread man as big as a door', 'That was all he wanted: to become something'); site.good().forEach((o, i) => { const a = i / 6 * TAU; o.post = { x: BIG.x + Math.sin(a) * 150, z: BIG.z - 90 + Math.cos(a) * 110 }; o.cheers(9999); }); }
        if (clock > 330 && unit.hp > 0) unit.hp = 0;
    }

    const weigh = () => (rig.heavy ? 'Take your weight off, and push him' : null), press = () => (rig.heavy ? null : 'Your full weight on, and slowly over him');
    const fight = phases(() => unit.hp, [
        { note: () => { const p = now.parts[0]; if (now.mode !== 'sits') return 'He is climbing out of his bowl'; if (win.left && now.frost) return 'The frost has him. Keep him there!'; if (now.frost) return 'He lies under the window. Now drive into the spoon that holds the window shut, and knock it out of the handle!'; if (win.left) return weigh() ?? 'The window is open and cold air comes in. Push him in front of it.'; return p.s > 1.4 ? 'He is too heavy to push. Drive over him slowly first, to roll him flat.' : weigh() ?? 'Drive into him and push him away from the stove, into the blue light under the window.'; },
            aim: () => { const p = now.parts[0]; return now.frost && !win.left ? _a.set(SPOON.x, F + 80, SPOON.z) : _a.set(p.x, F + 100 * p.s + 30, p.z); }, enter() { playBossRoar(); }, step: warm, done: () => now.mode === 'shivers' && clock > 50 },
        { title: 'He has stopped growing!', sub: 'The frost has made him stiff. Press [missile] for your full weight, and roll him flat slowly.', enter() { const p = now.parts[0]; clearLobs(); now.foe = null; p.s = 1.1; win.stays = 0.35; to('hops'); hops(p, -30, 20, 120, 56, () => to('one')); }, note: () => (now.mode === 'two' ? (rig.flour < 0.08 ? 'You are out of flour. Drive over the heap beside the sack to fill up.' : now.parts.some(p => !p.held) ? tr`Hold [fire] and strew flour between the two parts, so that they do not grow together. Apart: ${Math.round(100 * now.apart)}%.` : tr`They are stuck in the flour and cannot get together. Strew on with [fire]. Apart: ${Math.round(100 * now.apart)}%.`) : press() ?? tr`Drive slowly over him until he is flat: ${Math.round(100 * Math.min(1, now.parts[0].flat / PARTED.at))}%.`),
            aim: () => { const [p, q] = now.parts; return q ? _a.set((p.x + q.x) / 2, F + 70, (p.z + q.z) / 2) : _a.set(p.x, F + 110, p.z); }, step: two, done: () => now.mode === 'two' && now.apart >= 1 },
        { title: 'Both of them are soft and tired', sub: 'He has come apart. Push the pieces into the shadow of the largest cutter, which hangs on a string, and roll them flat there.', enter() { heal(8); clearLobs(); now.foe = null; for (const g of site.men) g.post = null; big.low = 210; site.mark(true); to('press'); _playPastry('gurgle'); },
            note: () => { if (now.mode === 'falls' || now.mode === 'baked') return 'Now!'; if (now.fitted === 2) return 'Everything is ready. Drive into the peg that holds the string, and the cutter will fall.'; const p = nearestLoose(); return !p ? '' : p.inside ? press() ?? tr`Drive slowly over him until he is flat: ${Math.round(100 * Math.min(1, p.flat / PRESSED.flat))}%.` : p.flat > 0.45 ? 'He is too flat to be pushed. Wait a moment until he is round again.' : weigh() ?? 'Drive into him and push him into the shadow of the cutter.'; },
            aim: () => { if (now.fitted === 2) return now.mode === 'press' ? _a.set(PEG.x, F + 90, PEG.z) : _a.set(BIG.x, F + 120, BIG.z); const p = nearestLoose() ?? now.parts[0]; return _a.set(p.x, F + 90, p.z); }, step: flat, done: () => false },
    ]);
    function nearestLoose() { return now.parts.filter(p => !p.fits).sort((a, b) => far(a, rig.t) - far(b, rig.t))[0] ?? null; } now.loose = nearestLoose;
    const progress = () => [now.mode === 'shivers' ? 1 : 0.55 * clamp01(1 - ((now.far ?? 520) - FROST.r) / 380) + 0.45 * now.chill, (now.mode === 'two' ? 0.15 : 0) + 0.85 * now.apart, now.mode === 'baked' ? 0.97 : now.fitted * 0.4 + 0.3 * Math.max(0, ...now.parts.filter(p => !p.fits && p.inside).map(p => p.flat))][fight.index];
    rig.under = (x, z) => { let y = 0; for (const p of now.parts) { const d = Math.hypot(x - p.x, z - p.z), r = wide(p); if (!p.hop && p.m.root.visible && d < r && (p.press || p.flat > 0.45)) y = Math.max(y, high(p) * 0.85 * Math.sqrt(1 - (d / r) ** 2)); } return Math.min(46, y); };
    return {
        unit, fight, gentle: true, maxHp: 100, hp: () => (unit.hp > 0 ? Math.max(1, 100 * (1 - (fight.index + Math.min(0.99, progress())) / 3)) : 0), angry: () => fight.index === 1 || now.parts[0].s > 1.3, now,
        tick(dt) {
            t += dt; for (const p of now.parts) meets(p, dt); if (unit.hp > 0) fight.step(dt); for (const p of now.parts) moves(p, dt); shout = Math.max(0, shout - 0.02 * dt); const ph = fight.index; middle.set(0, 0, 0); if ((gurgle -= dt) <= 0) { gurgle = rnd(200, 380); if (now.mode !== 'baked') _playPastry('gurgle'); }
            now.parts.forEach((p, i) => {
                middle.x += p.x / now.parts.length; middle.z += p.z / now.parts.length; p.shout = Math.max(0, p.shout - 0.02 * dt); p.yaw = turn(p.yaw, Math.atan2(rig.t.x - p.x, rig.t.z - p.z), 0.05 * dt * (1 - p.flat)); const y = p.hop ? 0 : p.fits ? 6 : Math.max(0, dough.height(p.x, p.z) * 0.6 * (1 - p.flat * 0.4)); p.cold = near(p.cold, ph ? 0.55 : now.chill, 0.02 * dt); p.m.tint(p.cold);
                p.m.root.position.set(p.x, F + p.y + y, p.z); p.m.root.rotation.y = p.yaw; p.m.root.scale.setScalar(p.s); p.m.pose(t + i * 60, { flat: p.flat, jaw: Math.max(p.shout, p.press ? 0.9 : 0.18), cross: p.fits ? -0.4 : ph === 2 ? -0.1 : 0.7, wave: p.hop ? 1 : 0.35 + 0.5 * p.shout, pant: ph === 2 ? 1 : 0.3, shake: now.mode === 'shivers' || (now.chill > 0.1 && !ph) ? 1.6 : 0 });
            });
            unit.group.position.set(middle.x, F + 60, middle.z);
        },
        end() { clearLobs(); rig.clear(); }, rest(dt) { t += dt; if (giant) giant.root.position.y = F + Math.abs(Math.sin(t * 0.08)) * 6; },
    };
}
