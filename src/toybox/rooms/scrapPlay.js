/**
 * What happens in the scrapyard, apart from the order it happens in (scrap.js) and Klamot (scrapKlamot.js).
 *
 *   createSite()        → site
 *     things            whatever the magnet can lift (makeThing): { kind, kg, r, h, x, y, z, mode, loose, root }
 *                       mode: 'lie' | 'held' | 'fly' | 'set' (on the scale) | 'in' (the press) | 'gone'; loose: does the magnet take it?
 *     hogs              the three hedgehogs of nails: things that run about (makeHog): awake, dazed
 *     add(kind, x, z, yaw)     a new thing · take(o): it hangs on the magnet at once · drop(): let go of everything
 *     toss(o, to, up, time, then)   a thing through the air by somebody else's hand
 *     press             { power, busy, pressed }: without power it gives back what falls in. onPressed(o): told what has gone
 *     kg, gateway       what lies on the scale; how far the gate is to be open, 0 … 1
 *     klamot            the model; who moves it is scrapKlamot.js, from the first second on · block: where he stands in the way, or null
 *     wants(o)          → 'press' | 'scale' | null: where o belongs now, for the ring on the ground (a stage says it)
 *     mark              the boss's own word on that ring, or null
 *     arm()             a stage begins: Gustaw's strings are the site's again
 *     thrown            how many good throws there have been, let go in a swing
 *     step(dt)          everything that moves by itself
 */
import { _playScrap } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { gustawCrane, rig } from '../../player/vehicles/crane.js';
import { fly, lands } from '../../sim/crane.js';
import { canvasTexture } from '../../world/roomKit.js';
import { banner } from '../hud.js';
import { BOARD, FULL, HEAP, HOGS, HUT, KINDS, LAND, LOADS, PRESS, SCALE, TYRE, TYRES } from './scrapMap.js';
import * as M from './scrapModels.js';
import { stepLobs } from './lobs.js';
import { clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, DUST = [0.7, 0.58, 0.44], GOLD = [1, 0.8, 0.35], UP = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _y = new THREE.Quaternion();
/** The magnet: how far to the side it reaches, and how far down. */
export const PULL = Object.freeze({ side: 20, down: 48 });
/** A hedgehog: from how far the magnet draws it, how fast it runs there and else, how long it is dazed, how hard it wriggles. */
export const HOG = Object.freeze({ drawn: 150, runs: 2.3, roams: 1.05, dazed: 110, wriggles: 1.05 });
/** The press in frames: it waits for more, shuts, opens; how many cubes go on his back. */
export const SQUEEZE = Object.freeze({ waits: 16, shuts: 42, opens: 84, most: 4 });
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from)));
export const puffs = (x, z, n, v = 40) => { for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-14, 14), F + 4, z + rnd(-14, 14), { vx: rnd(-v, v), vy: rnd(8, 30), vz: rnd(-v, v), life: rnd(0.5, 1), s0: 4, s1: 15, color: DUST, a: 0.5, drag: 1.4 }); };
export const sparks = (x, y, z, n) => { for (let i = 0; i < n; i++) emit(SPARK, x, F + y, z, { vx: rnd(-80, 80), vy: rnd(10, 90), vz: rnd(-80, 80), g: 120, life: rnd(0.3, 0.7), s0: 2.4, s1: 0.8, color: GOLD, a: 1 }); };
/** What nothing rolls or falls through: [x, z, r, h]. */
export const SOLID = [[PRESS.x, PRESS.z, PRESS.r, PRESS.rim], ...TYRES.map(o => [o.x, o.z, TYRE.r, TYRE.h]), [HEAP.x, HEAP.z, HEAP.r, 52], [HUT.x, HUT.z, 74, HUT.h], [BOARD.x, BOARD.z, 16, 80]];
/** Pushes o out of all that, r wide, and a little to one side, so that nobody walks on the spot. */
export function clearOf(o, r, y = 0, slip = 0.5) { for (const [x, z, q, h] of SOLID) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1, deep = q + r - d; if (deep > 0 && y < h) { o.x += dx / d * deep + dz / d * deep * slip; o.z += dz / d * deep - dx / d * deep * slip; } } o.x = Math.max(62 - LAND.x, Math.min(LAND.x - 62, o.x)); o.z = Math.max(62 - LAND.z, Math.min(LAND.z - 62, o.z)); }
const inPress = (x, z) => Math.hypot(x - PRESS.x, z - PRESS.z), onScale = (x, z, by = 6) => Math.abs(x - SCALE.x) < SCALE.half + by && Math.abs(z - SCALE.z) < SCALE.half + by;

function makeThing(site, kind, x, z, yaw = 0, model = null) {
    const { kg, r, h } = KINDS[kind], root = model?.root ?? new THREE.Group(); if (!model) root.add(M.thing(kind)); scene.add(root);
    const me = { kind, kg, r, h, x, y: 0, z, vx: 0, vy: 0, vz: 0, yaw, mode: 'lie', loose: true, root, slot: null, at: new THREE.Vector3(x, F + 50, z), k: 0, i: 0, spin: 0 };
    me.seat = () => { root.position.set(me.x, F + me.y, me.z); root.quaternion.setFromAxisAngle(UP, me.yaw); me.at.set(me.x, F + me.y + me.h + 30, me.z); };
    me.remove = () => { me.mode = 'gone'; me.slot = null; scene.remove(root); };
    /** It has come to rest: on the scale it slides to a free place. */
    me.rests = () => { me.y = 0; me.vx = me.vy = me.vz = 0; me.mode = 'lie'; const free = onScale(me.x, me.z) && site.wants(me) === 'scale' && SCALE.slots.filter(s => !site.things.some(o => o.slot === s)).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; if (free) { me.slot = free; me.mode = 'set'; _playScrap('weigh'); site.onSet?.(me); } };
    me.step = dt => {
        if (me.mode === 'held' || me.mode === 'in' || me.mode === 'gone' || me.mode === 'toss') return;
        if (me.mode === 'set') { me.x = near(me.x, me.slot.x, 1.2 * dt); me.z = near(me.z, me.slot.z, 1.2 * dt); me.y = near(me.y, 3, 0.4 * dt); me.seat(); return; }
        if (me.mode === 'fly') {
            const was = me.y; fly(me, dt); me.yaw += me.spin * dt; const d = inPress(me.x, me.z);
            if (d < PRESS.mouth && was > PRESS.rim - 16 && me.vy < 0 || d < PRESS.mouth - 6) { if (me.y < PRESS.rim - 8) { me.mode = 'in'; me.y = Math.max(3, me.y); site.press.takes(me); return; } } // through the mouth
            else if (d < PRESS.r + 8 && me.y < PRESS.rim && was >= PRESS.rim - 14) { const q = d || 1; me.vx = (me.x - PRESS.x) / q * 1.5; me.vz = (me.z - PRESS.z) / q * 1.5; me.vy = 1.8; me.y = PRESS.rim; _playScrap('clang'); sparks(me.x, me.y, me.z, 8); } // on the rim
            else clearOf(me, me.r * 0.7, me.y, 0);
            if (me.y <= 0) {
                const hard = -me.vy; me.y = 0; if (hard > 1.4) { _playScrap(me.kg > 40 ? 'crash' : 'clang'); puffs(me.x, me.z, 8); addShake(me.kg > 40 ? 0.12 : 0.05); } me.vy = hard > 2.4 ? hard * 0.26 : 0; const grip = Math.pow(onScale(me.x, me.z) ? 0.6 : me.vy ? 0.8 : 0.88, dt); me.vx *= grip; me.vz *= grip; me.spin *= grip;
                if (!me.vy && Math.hypot(me.vx, me.vz) < 0.25) me.rests();
            }
            me.seat(); return;
        }
        // Gustaw pushes aside what lies in his way
        if (me.kind !== 'hog') { const t = rig.t, dx = me.x - t.x, dz = me.z - t.z, d = Math.hypot(dx, dz) || 1, deep = me.r + 34 - d; if (deep > 0) { me.x += dx / d * deep; me.z += dz / d * deep; } clearOf(me, me.r); } me.seat();
    };
    me.seat(); return me;
}

/** Curled up until its stage begins; then it rolls about, and to every magnet that is on. */
function makeHog(site, i) {
    const m = M.hog(i), home = HOGS[i], me = makeThing(site, 'hog', home.x, home.z, i * 2, m), lie = me.step; let roll = 0, walk = 0, goal = null, t = i * 40, tap = 0; me.loose = false; me.awake = false; me.dazed = 0; me.m = m;
    me.wakes = () => { if (me.awake) return; me.awake = me.loose = true; me.dazed = 30 + i * 20; };
    me.step = dt => {
        t += dt; const curled = !me.awake || me.mode !== 'lie' || me.dazed > 0; m.face.visible = !curled || me.mode === 'held'; m.legs.forEach((g, k) => { g.visible = !curled; g.rotation.x = Math.sin(walk + (k % 3 ? 0 : Math.PI)) * 0.7; }); m.body.position.y = curled ? 13 : 14 + Math.abs(Math.sin(walk)) * 1.6;
        if (me.mode === 'held') { m.body.rotation.set(0.3 * Math.sin(t * 0.5 + i), t * 0.02, 0.35 * Math.sin(t * 0.37 + i)); return; }
        if (me.mode !== 'lie') { m.body.rotation.x += 0.12 * dt; lie(dt); return; }
        if (!me.awake) { m.body.rotation.set(0, 0, 0); m.body.scale.setScalar(1 + 0.02 * Math.sin(t * 0.05)); lie(dt); return; }
        if (me.dazed > 0) { me.dazed -= dt; m.body.rotation.x *= Math.pow(0.9, dt); m.body.rotation.z = 0.2 * Math.sin(t * 0.4); lie(dt); return; }
        const h = rig.hook, dx = h.x - me.x, dz = h.z - me.z, d = Math.hypot(dx, dz) || 1, drawn = rig.on && d < HOG.drawn && !site.big(); let a, v;
        if (drawn) { a = Math.atan2(dx, dz); v = Math.min(d / dt, HOG.runs); if (d < 26 && h.y < 90) { site.take(me); return; } }
        else { if (!goal || Math.hypot(goal.x - me.x, goal.z - me.z) < 24 || goal.t < 0) goal = { x: rnd(-440, 440), z: rnd(-380, 240), t: 420 }; goal.t -= dt; a = Math.atan2(goal.x - me.x, goal.z - me.z); v = HOG.roams; const away = Math.hypot(rig.t.x - me.x, rig.t.z - me.z); if (away < 64) { a = Math.atan2(me.x - rig.t.x, me.z - rig.t.z); v = 2.2; } }
        me.yaw = turn(me.yaw, a, 0.16 * dt); me.x += Math.sin(a) * v * dt; me.z += Math.cos(a) * v * dt; walk += 0.2 * v * dt; clearOf(me, me.r); m.body.rotation.set(drawn ? (roll += 0.16 * dt) : roll = 0, 0, 0); if (drawn) { m.face.visible = false; m.legs.forEach(g => { g.visible = false; }); } if ((tap -= dt) <= 0) { tap = drawn ? 9 : 16; if (Math.hypot(rig.t.x - me.x, rig.t.z - me.z) < 420) _playScrap('nails'); } me.seat();
    };
    return me;
}

function makePress(site) {
    const m = M.press(); m.root.position.set(PRESS.x, F, PRESS.z); scene.add(m.root); let t = 0, k = 0, blink = 0, batch = [];
    const me = {
        power: false, pressed: 0, get busy() { return batch.length > 0; },
        takes(o) { batch.push(o); if (t < SQUEEZE.waits) t = 0; o.loose = false; _playScrap('fallin'); },
        step(dt) {
            blink += dt; m.lamp.material.color.setHex(me.power ? 0x5fe88a : 0xff6a50); m.lamp.material.emissive.setHex(me.power ? 0x20c050 : 0xc02010); m.lamp.material.emissiveIntensity = batch.length && Math.sin(blink * 0.5) > 0 ? 2 : 0.9;
            for (const o of batch) { o.x = near(o.x, PRESS.x, 0.8 * dt); o.z = near(o.z, PRESS.z, 0.8 * dt); o.y = near(o.y, 3, 2.4 * dt); o.seat(); }
            if (!batch.length) { t = 0; k = near(k, 0, 0.05 * dt); m.squeeze(k); return; } const was = t; t += dt; const hits = at => was < at && t >= at, w = SQUEEZE.waits;
            if (!me.power) { if (t > 40) { for (const o of batch.splice(0)) { o.loose = true; site.toss(o, { x: PRESS.out.x - 40 - rnd(0, 30), z: PRESS.out.z + rnd(-50, 50) }, 60, 46); } _playScrap('spit'); banner('The press has no current yet', 'It gives everything back'); } return; }
            if (hits(w)) _playScrap('press'); if (t > w && t < w + SQUEEZE.shuts) { k = clamp01((t - w) / SQUEEZE.shuts); for (const o of batch) o.root.scale.set(1 - 0.5 * k, 1 - 0.25 * k, 1 - 0.5 * k); }
            if (hits(w + SQUEEZE.shuts)) { addShake(0.3); _playScrap('crunch'); sparks(PRESS.x, 40, PRESS.z, 26); puffs(PRESS.x, PRESS.z, 10, 90); for (const o of batch) o.root.visible = false; }
            if (t > w + SQUEEZE.shuts + 14) k = near(k, 0, 0.05 * dt); m.squeeze(k);
            if (t >= w + SQUEEZE.opens) { for (const o of batch.splice(0)) { o.remove(); me.pressed++; site.onPressed?.(o); } t = 0; }
        },
    };
    return me;
}

/** The big display, and the gate that listens to it. */
function makeBoard(site) {
    let shown = -1, now = 0, was = '', lit = 0, map = null; const paint = (c, w, h) => { c.fillStyle = '#14181c'; c.fillRect(0, 0, w, h); const full = shown >= FULL, ink = full ? '#6dff9a' : shown ? '#ffc23a' : '#ff6a50'; c.fillStyle = ink; c.font = `bold ${h * 0.6}px monospace`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(String(Math.max(0, shown)), 262, 88); c.font = `bold ${h * 0.236}px monospace`; c.textAlign = 'left'; c.fillText(`/ ${FULL} kg`, 276, 106); c.fillStyle = '#2c343b'; c.fillRect(24, 172, w - 48, 22); c.fillStyle = ink; c.fillRect(24, 172, (w - 48) * clamp01(shown / FULL), 22); };
    map = canvasTexture(512, 212, paint); const board = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(BOARD.w + 12, BOARD.h + 12, 9), new THREE.MeshStandardMaterial({ color: 0xf6c12a, roughness: 0.6 })), face = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), new THREE.MeshBasicMaterial({ map })); face.rotation.y = Math.PI; face.position.z = -4.8; board.add(box, face); board.position.set(BOARD.x, F + BOARD.y, BOARD.z); board.rotation.y = 0.22; box.castShadow = true; scene.add(board); for (const o of [box, face]) o.userData.noHit = true;
    const gate = M.gate(); gate.root.position.y = F; scene.add(gate.root); let open = 0;
    return dt => { now = near(now, site.kg, 1.9 * dt); const n = Math.round(now); if (n !== shown) { shown = n; const text = String(n); if (text !== was) { was = text; paint(map.image.getContext('2d'), 512, 212); map.needsUpdate = true; if ((lit -= 1) <= 0) { lit = 9; _playScrap('count'); } } } if (Math.abs(open - site.gateway) > 0.001) { open = near(open, site.gateway, 0.006 * dt); gate.open(open); if (Math.random() < 0.04 * dt) _playScrap('gate'); } };
}

export function createSite() {
    const site = { things: [], hogs: [], klamot: M.klamot(), block: null, mark: null, gateway: 0, thrown: 0, onPressed: null, onSet: null, wants: () => null, told: {} }; scene.add(site.klamot.root); const held = []; let kick = 0, odd = false; const tosses = [], couriers = [];
    site.add = (kind, x, z, yaw = 0) => { const o = makeThing(site, kind, x, z, yaw); site.things.push(o); return o; }; site.press = makePress(site); const board = makeBoard(site);
    for (const [kind, x, z, yaw] of LOADS) site.add(kind, x, z, yaw); site.hogs = HOGS.map((_, i) => makeHog(site, i)); site.things.push(...site.hogs);
    Object.defineProperties(site, { kg: { get: () => site.things.reduce((n, o) => n + (o.mode === 'set' ? o.kg : 0), 0) }, held: { get: () => held } });
    site.big = () => held.some(o => o.kind !== 'hog');
    const weigh = () => { rig.load = held.length ? { kg: held.reduce((n, o) => n + o.kg, 0), low: Math.max(...held.map(o => o.h)) } : null; };
    site.take = o => { if (held.includes(o)) return; held.push(o); o.mode = 'held'; o.slot = null; o.k = 0; o.from = { x: o.x, y: o.y, z: o.z }; o.i = held.length - 1; o.spin = 0; weigh(); _playScrap('clank'); sparks(o.x, o.y + o.h, o.z, 6); site.onTake?.(o); };
    /** Everything falls, and flies on as fast as it was swinging. */
    site.drop = () => { const h = rig.hook, v = Math.hypot(h.vx, h.vz); for (const o of held.splice(0)) { o.mode = 'fly'; o.vx = h.vx; o.vy = Math.min(2.5, h.vy); o.vz = h.vz; o.spin = v > 1.5 ? rnd(-0.06, 0.06) : 0; o.fast = v; o.from2 = { x: o.x, z: o.z }; if (o.kind === 'hog') o.dazed = HOG.dazed; } weigh(); };
    site.lose = o => { const i = held.indexOf(o); if (i >= 0) held.splice(i, 1); o.mode = 'lie'; weigh(); };
    site.toss = (o, to, up = 40, time = 40, then = null) => { o.mode = 'toss'; tosses.push({ o, x: o.x, y: o.y, z: o.z, to, up, time, t: 0, then }); };
    /** A cube flies out of the press and onto Gustaw's back. */
    site.counterweight = () => { if (rig.cubes + couriers.length >= SQUEEZE.most) return; const mesh = M.cube(rig.cubes + couriers.length); scene.add(mesh); couriers.push({ mesh, t: 0 }); _playScrap('pop'); };
    const reach = o => { const h = rig.hook, d = Math.hypot(h.x - o.x, h.z - o.z), gap = h.y - (o.y + o.h); return d < PULL.side + o.r * 0.6 && gap < PULL.down && gap > -16 ? d : Infinity; };
    const under = (x, z) => {
        const d = inPress(x, z); let y = d < PRESS.mouth ? 3 : d < PRESS.r ? PRESS.rim : onScale(x, z, 0) ? 3 : 0; for (const [ox, oz, r, h] of SOLID.slice(1)) if (Math.hypot(ox - x, oz - z) < r) y = Math.max(y, h); if (site.block && Math.hypot(site.block.x - x, site.block.z - z) < site.block.r * 0.7) y = Math.max(y, site.block.h ?? 90);
        if (!held.length) for (const o of site.things) if ((o.mode === 'lie' || o.mode === 'set') && Math.hypot(o.x - x, o.z - z) < o.r) y = Math.max(y, o.y + o.h); return y;
    };
    site.arm = () => { rig.clear(); rig.under = under; rig.onSwitch = on => { if (!on) site.drop(); }; site.mark = null; };
    /** The ring on the ground: what would happen now. */
    function marks() {
        if (site.mark) { rig.mark = site.mark; return; } const h = rig.hook, o = held[0]; rig.mark = null; if (!o) { if (site.things.some(q => q.loose && (q.mode === 'lie' || q.mode === 'set' && q.loose) && reach(q) < Infinity)) rig.mark = 'grab'; return; }
        const where = site.wants(o), low = h.y - rig.load.low; if (where === 'scale') { if (onScale(rig.land.x, rig.land.z, -4)) rig.mark = 'good'; return; } if (where !== 'press') return;
        const p = lands({ ...h, y: low }, PRESS.rim), d = inPress(p.x, p.z); if (low < PRESS.rim) { if (inPress(h.x, h.z) < PRESS.r + 50) rig.mark = 'high'; } else if (d < PRESS.mouth - 6) rig.mark = 'good';
    }
    site.aims = () => rig.mark === 'good';
    site.step = dt => {
        rig.blocks.length = 0; for (const o of site.things) if (o.mode === 'set') rig.blocks.push({ x: o.slot.x, z: o.slot.z, r: o.r }); if (site.block) rig.blocks.push(site.block);
        const h = rig.hook; if (rig.on && !site.big()) { let best = null, far = Infinity; for (const o of site.things) if (o.loose && o.kind !== 'hog' && !held.length && (o.mode === 'lie' || o.mode === 'set')) { const d = reach(o); if (d < far) { far = d; best = o; } } if (best) site.take(best); }
        // What hangs there: under the magnet, along the rope
        _w.set(rig.tip.x - h.x, rig.tip.y - h.y, rig.tip.z - h.z).normalize(); _q.setFromUnitVectors(UP, _w); held.forEach((o, i) => { o.k = Math.min(1, o.k + dt / 9); const a = i * 2.1, off = held.length > 1 ? 11 : 0; _v.set(Math.sin(a) * off, -o.h - (i ? 3 : 0), Math.cos(a) * off).applyQuaternion(_q); o.x = h.x + _v.x; o.y = Math.max(0, h.y + _v.y); o.z = h.z + _v.z; o.root.position.set(o.from.x + (o.x - o.from.x) * o.k, F + o.from.y + (o.y - o.from.y) * o.k, o.from.z + (o.z - o.from.z) * o.k); o.root.quaternion.copy(_q).multiply(_y.setFromAxisAngle(UP, o.yaw)); o.at.set(o.x, F + o.y + o.h + 40, o.z); });
        const nails = held.filter(o => o.kind === 'hog').length; if (nails && (kick -= dt) <= 0) { kick = 34; const a = rnd(0, 6.28), k = HOG.wriggles * (0.7 + 0.3 * nails); h.vx += Math.sin(a) * k; h.vz += Math.cos(a) * k; _playScrap('nails'); }
        for (const o of site.things) o.step(dt); if (site.things.some(o => o.mode === 'gone')) site.things = site.things.filter(o => o.mode !== 'gone');
        for (const q of tosses.slice()) { q.t += dt; const k = Math.min(1, q.t / q.time), { o } = q; o.x = q.x + (q.to.x - q.x) * k; o.z = q.z + (q.to.z - q.z) * k; o.y = q.y * (1 - k) + q.up * 4 * k * (1 - k); o.yaw += 0.08 * dt; o.seat(); if (k >= 1) { tosses.splice(tosses.indexOf(q), 1); o.y = 0; o.mode = 'lie'; _playScrap('clang'); puffs(o.x, o.z, 8); q.then?.(); } }
        for (const c of couriers.slice()) { c.t += dt; const k = Math.min(1, c.t / 52); gustawCrane.seat(rig.cubes + couriers.indexOf(c), _v); c.mesh.position.set(PRESS.x + (_v.x - PRESS.x) * k, F + 30 + (_v.y - F - 30) * k + 90 * 4 * k * (1 - k), PRESS.z + (_v.z - PRESS.z) * k); c.mesh.rotation.x += 0.16 * dt; if (k >= 1) { couriers.splice(couriers.indexOf(c), 1); scene.remove(c.mesh); rig.cubes++; gustawCrane.shows(rig.cubes); _playScrap('clank'); sparkle(_v, GOLD, 14); site.onCube?.(rig.cubes); } }
        site.press.step(dt); board(dt); stepLobs(dt); marks();
        const on = onScale(rig.t.x, rig.t.z, 0); if (on && !odd && !site.told.crane) { site.told.crane = true; banner('Cranes do not count', tr`It has to be ${FULL} kilos of scrap.`); } odd = on;
    };
    return site;
}
