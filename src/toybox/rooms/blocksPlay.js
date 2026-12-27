/**
 * What happens in the block corner, apart from the order it happens in (blocks.js) and the Scraper (blocksScraper.js).
 *
 *   createSite()        → site
 *     yard              all that is built of blocks, and what has come off it (sim/blocks.js); drawn here, one instance for every block
 *     condemned         [{ house, name, flag, down }] · cottage: Granny's · hurt: is it being put together again?
 *     chimneys          [{ house, done }] done: it lies over the river · open: the bridge can be driven on
 *     bridge(now)       both chimneys lie, and the planks come (now: at once)
 *     draws(cell)       a block that has not been there before gets its instance
 *     arm()             a stage begins: Burzymir's strings are the site's again
 *     hits              how often something came down on him
 *     onDown(o), onSpan(n)   told by the stages
 *     told(kind, o)     the boss listens to the yard, too
 *     step(dt)
 */
import { _playWreck } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { PUFF, RING, SPARK, emit, many, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/wrecker.js';
import { S, createYard } from '../../sim/blocks.js';
import { banner } from '../hud.js';
import { BODY, BRIDGE, CHIMNEYS, CONDEMNED, COTTAGE, HOME, OTHERS, RIVER } from './blocksMap.js';
import { KIND, blockOf, flag, plank } from './blocksModels.js';
import { stepLobs } from './lobs.js';
import { clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, ROOM_FOR = 420, DUST = [0.93, 0.89, 0.8], GOLD = [1, 0.8, 0.35], _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4(), _c = new THREE.Color();
/** A condemned house is down when no more than this share of it stands; how long the cottage waits before it is mended, and how long a block takes. */
export const DOWN = 0.3, MEND = Object.freeze({ waits: 110, every: 13 }), AGAIN = 100;
export const dust = (x, y, z, n, v = 50, size = 1) => { for (let i = many(n); i > 0; i--) { const a = rnd(0, 6.28), q = rnd(0.2, 1) * v; emit(PUFF, x + Math.sin(a) * 10, F + y + rnd(0, 8), z + Math.cos(a) * 10, { vx: Math.sin(a) * q, vy: rnd(6, 30), vz: Math.cos(a) * q, life: rnd(1.2, 2.8), s0: 10 * size, s1: rnd(34, 62) * size, color: DUST, a: 0.6, drag: 1.4 }); } };
const chips = (x, y, z, color, n, v) => { _c.setHex(color); const tint = [_c.r, _c.g, _c.b]; for (let i = many(n); i > 0; i--) emit(SPARK, x + rnd(-8, 8), F + y + rnd(-8, 8), z + rnd(-8, 8), { vx: rnd(-1, 1) * 30 * v, vy: rnd(0, 1) * 34 * v, vz: rnd(-1, 1) * 30 * v, g: 150, life: rnd(0.5, 1.2), s0: 5.2, s1: 2, color: tint, a: 1 }); };

/** Every block is an instance of its kind, and keeps it for good (cell.slot). */
function painter(yard) {
    const kinds = Object.fromEntries(KIND.map(kind => { const { geometry, material } = blockOf(kind), mesh = new THREE.InstancedMesh(geometry, material, ROOM_FOR); mesh.count = 0; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.noHit = true; scene.add(mesh); return [kind, mesh]; }));
    const set = (c, o, q) => { const mesh = kinds[c.kind]; if (!mesh) return; mesh.setMatrixAt(c.slot, _m.compose(_v.set(o.x, F + o.y, o.z), q, _s)); mesh.instanceMatrix.needsUpdate = true; };
    return {
        draws(c) { const mesh = kinds[c.kind]; if (!mesh || c.slot !== undefined || mesh.count >= ROOM_FOR) return; c.slot = mesh.count++; _c.setHex(c.color); const k = 1 + 0.07 * Math.sin(c.slot * 12.9); mesh.setColorAt(c.slot, _c.multiplyScalar(k)); mesh.instanceColor.needsUpdate = true; },
        step() {
            for (const h of yard.houses) if (h.moved) { h.moved = false; for (const c of h.cells.values()) if (c.kind) { const o = yard.at(h, c); set(c, o, _q.set(o.qx, o.qy, o.qz, o.qw)); } }
            for (const o of yard.rubble) if (o.moved) { o.moved = false; if (o.cell.kind) set(o.cell, o, _q.set(...o.q)); }
        },
    };
}

export function createSite() {
    const heard = [], site = { condemned: [], chimneys: [], others: [], open: false, hurt: false, hits: 0, broken: 0, onDown: null, onSpan: null, told: null, boss: null, once: {} }; let quiet = 0, fell = 0, shoved = 0, mend = 0, crumbs = 0;
    const yard = site.yard = createYard({ on(kind, o) { heard.push([kind, { ...o }]); } }), paint = painter(yard); site.draws = paint.draws;
    const build = plan => { const h = yard.add(plan); for (const c of h.cells.values()) paint.draws(c); return h; };
    for (const plan of CONDEMNED) { const house = build(plan), f = flag(); f.root.position.set(house.x, F + house.height() * S + 34, house.z); scene.add(f.root); site.condemned.push({ house, name: plan.name, flag: f, down: false, at: new THREE.Vector3(house.x, F + house.height() * S + 20, house.z) }); }
    site.cottage = build(COTTAGE); site.others = OTHERS.map(build); site.chimneys = CHIMNEYS.map(plan => ({ house: build(plan), done: false, wrong: 0, x: plan.x, at: new THREE.Vector3(plan.x, F + 230, plan.z) }));
    site.scraper = build({ id: 'scraper', x: HOME.x, z: HOME.z, yaw: Math.PI, tame: true, ...BODY });
    const planks = []; for (let i = 0; i < 12; i++) { const m = plank(); m.visible = false; scene.add(m); planks.push({ m, z: BRIDGE.z0 + 54 + i * 21.5, t: -1 }); }

    /** What the yard says: seen, heard, and felt by whoever stands too near. */
    function hears(kind, o) {
        const { x, y, z, v, n, cell } = o; site.told?.(kind, o);
        if (kind === 'break') { site.broken++; if (crumbs++ < 14) { chips(x, y, z, cell.color, 5, Math.min(2.4, 0.7 + v * 0.3)); if (cell.kind === 'pane' || cell.kind === 'lit') chips(x, y, z, 0xd8f0ff, 3, 2); if (crumbs % 2 === 0) dust(x, y, z, 1, 34, 0.9); } }
        else if (kind === 'hit') { _playWreck(n > 5 ? 'smash' : n ? 'hit' : 'thud'); addShake(Math.min(0.5, 0.07 * v + 0.02 * n)); if (n) { dust(x, y, z, 8 + n, 80); emit(RING, x, F + y, z, { life: 0.3, s0: 14, s1: 60 + n * 4, color: [1, 0.96, 0.85], a: 0.7 }); } }
        else if (kind === 'bump') _playWreck('thud');
        else if (kind === 'creak') _playWreck('creak');
        else if (kind === 'crush') { _playWreck('crush'); dust(x, y, z, 22, 130, 1.2); }
        else if (kind === 'topple') { _playWreck('topple'); }
        else if (kind === 'slam') { _playWreck(n > 5 || v > 4 ? 'slam' : 'rumble'); addShake(Math.min(0.6, 0.05 * n + 0.04 * v)); dust(x, Math.min(y, 14), z, 8 + 1.5 * n, 80 + 14 * v, 1.3); const d = Math.hypot(rig.t.x - x, rig.t.z - z); if (d < 74 && n > 2 && shoved <= 0) { shoved = 60; site.hits++; rig.shove((rig.t.x - x) / (d || 1) * 3.4, (rig.t.z - z) / (d || 1) * 3.4); if (!site.once.hat) { site.once.hat = true; banner('Mind your hard hat!', 'Stand where the house does not fall'); } } }
        else if (kind === 'lie') { _playWreck('slam'); addShake(0.6); for (let i = 0; i < 9; i++) dust(x + rnd(-60, 60), 2, z + rnd(-60, 60), 2, 80, 1.2); }
        else if (kind === 'home') { _playWreck('home'); sparkle(_v.set(x, F + y, z), GOLD, 3); }
        else if (kind === 'clack' && fell <= 0) { fell = 3; _playWreck('clack'); }
    }
    /** Granny's house is not condemned: her blocks go home by themselves. It takes a while. */
    function minds(dt) {
        const h = site.cottage, away = h.cells.size < h.full || [...h.cells.values()].some(c => c.k !== c.k0); site.hurt = away; if (!away) { quiet = 0; return; } if (!site.once.granny) { site.once.granny = true; banner('Not that one!', 'Granny lives there. Now her cottage has to be put together again'); }
        if (yard.houses.some(q => q.from === h)) { quiet = 0; return; } if ((quiet += dt) < MEND.waits) return; if (h.lost.length || [...h.cells.values()].some(c => c.k !== c.k0)) { if (quiet - dt < MEND.waits) yard.restore(h); if ((mend -= dt) <= 0) { mend = MEND.every; yard.recall(h, 1); } } else if (!yard.rubble.some(o => o.home?.h === h)) quiet = 0;
    }
    /** A chimney that lies over the river stays there; one that lies anywhere else gets up again. */
    function spans(dt) {
        for (const o of site.chimneys) {
            const h = o.house; if (o.done) { h.x = near(h.x, o.x, 0.5 * dt); h.yaw = near(h.yaw, o.yaw, 0.012 * dt); h.moved ||= h.x !== o.x || h.yaw !== o.yaw; continue; } if (h.mode === 'topple') o.at.set(h.x, F + 60, h.z); if (h.mode !== 'lie') { o.at.set(h.x, F + 230, h.z); if (h.lost.length && h.mode === 'stand' && (mend -= dt) <= 0) { mend = 5; yard.recall(h, 1); } continue; }
            const a = Math.atan2(h.lean.ux, h.lean.uz) + h.yaw; if (Math.abs(a) < 0.62) { o.done = true; o.yaw = h.yaw - a; const n = site.chimneys.filter(q => q.done).length; _playWreck('ding'); site.onSpan?.(n); if (n === 2) site.bridge(); } else if ((o.wrong += dt) > AGAIN) { o.wrong = 0; yard.restore(h); banner('It fell the wrong way', 'The chimney gets up again. Drive to the south of it and hit it towards the river.'); }
        }
        for (const [i, o] of planks.entries()) if (o.t >= 0 && o.t < 1) { o.m.visible = o.t > 0 || i === 0; o.t = Math.min(1, o.t + dt / 30); const k = o.t; o.m.position.set(0, F + BRIDGE.h - 3 + 120 * (1 - k) ** 2, o.z); o.m.rotation.set(0, (1 - k) * 0.8, 0); if (k === 1) { _playWreck('clack'); dust(0, BRIDGE.h, o.z, 2, 40); if (i === planks.length - 1) site.open = true; } } else if (o.t < 0 && o.wait > 0 && (o.wait -= dt) <= 0) o.t = 0;
    }
    site.bridge = (now = false) => {
        if (now) for (const o of site.chimneys) if (!o.done) { const h = o.house; for (const c of h.lost.splice(0)) { const i = yard.rubble.findIndex(q => q.cell === c); if (i >= 0) yard.rubble.splice(i, 1); h.cells.set((c.i + 4) + (c.k0 + 4) * 64 + (c.j + 4) * 4096, c); } yard.fell(h, 0, 1); h.mode = 'lie'; h.lean.a = Math.PI / 2; h.x = o.x; o.done = true; o.yaw = h.yaw; }
        planks.forEach((o, i) => { if (o.t >= 0 && !now) return; if (now) { o.t = 1; o.m.visible = true; o.m.position.set(0, F + BRIDGE.h - 3, o.z); o.m.rotation.set(0, 0, 0); } else o.wait = 26 + i * 6; }); if (now) site.open = true;
    };
    const deck = (x, z) => (!site.open || Math.abs(x) > BRIDGE.half ? 0 : BRIDGE.h * clamp01(Math.min(z - BRIDGE.z0, BRIDGE.z1 - z) / BRIDGE.ramp));
    /** Out of the water, and along the planks. */
    function fence(t) {
        const lo = RIVER.z0 - 38, hi = RIVER.z1 + 38, on = site.open && rig.y > 1 && t.z > BRIDGE.z0 + 10 && t.z < BRIDGE.z1 - 10; if (on) { t.x = Math.max(-BRIDGE.half + 32, Math.min(BRIDGE.half - 32, t.x)); return; }
        if (t.z <= lo || t.z >= hi) return; if (site.open && Math.abs(t.x) < BRIDGE.half - 24) return; t.z = t.z < (lo + hi) / 2 ? lo : hi; t.v *= 0.9;
    }
    site.arm = () => { rig.clear(); rig.strike = h => { h.r = 17; yard.strike(h); }; rig.deck = deck; rig.fence = fence; rig.onSwing = null; site.told = null; };
    /** Would the ball hit what is wanted now? A green lane says yes. */
    site.aims = (x, z, wide = 40) => { const a = rig.t.heading + rig.cab, s = Math.sin(a), c = Math.cos(a), dx = x - rig.t.x, dz = z - rig.t.z, along = dx * s + dz * c; return Math.abs(dx * c - dz * s) < wide && along > 118 && along < 118 + rig.rope * 0.95; };
    site.step = dt => {
        fell -= dt; shoved -= dt; crumbs = 0; rig.blocks.length = 0; for (const h of yard.houses) if (h.mode === 'stand' && !(h === site.scraper && site.boss) && Math.hypot(h.x - rig.t.x, h.z - rig.t.z) < 170) yard.feet(h, rig.blocks);
        if (site.open && rig.y < 4) for (const s of [-1, 1]) for (let z = RIVER.z1 + 20; z < BRIDGE.z1 - 40; z += 24) rig.blocks.push({ x: s * 48, z, r: 12 });
        const { t } = rig, n = rig.y > 4 ? 0 : yard.push(t.x + Math.sin(t.heading) * 14, t.z + Math.cos(t.heading) * 14, 32, t.vx, t.vz) + yard.push(t.x - Math.sin(t.heading) * 18, t.z - Math.cos(t.heading) * 18, 30, t.vx, t.vz); rig.drag = near(rig.drag, Math.min(0.42, n * 0.06), 0.02 * dt);
        yard.step(dt); for (const [kind, o] of heard.splice(0)) hears(kind, o); minds(dt); spans(dt); stepLobs(dt); paint.step();
        for (const o of site.condemned) { const { root, cross } = o.flag; cross.rotation.y += 0.025 * dt; if (o.down) { root.position.y += 1.6 * dt; root.scale.multiplyScalar(Math.pow(0.94, dt)); if (root.scale.x < 0.02) root.visible = false; continue; } const top = F + o.house.height() * S; root.position.y = near(root.position.y, top + 34, 2 * dt); o.at.y = top + 10; if (o.house.share() <= DOWN && !yard.houses.some(q => q.from === o.house)) { o.down = true; sparkle(root.position, GOLD, 30); _playWreck('ding'); site.onDown?.(o); } }
    };
    return site;
}
