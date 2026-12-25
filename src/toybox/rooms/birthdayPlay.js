/**
 * What happens on the birthday table, apart from the order it happens in (birthday.js) and the Marshal (birthdayMarshal.js).
 *
 *   createSite()       → site
 *     biscuits         the pile two men are stranded on: { hits, down }
 *     glass            the one over three more: { k 0 … 1, up } · bar: { k, down } the bridge · gate: { k, open }
 *     towers           the two of the wall (makeTower): { hits, down, swell }
 *     bears            jelly bears on this side of the wall · bear(x) lets one jump over it · scatter() sends them home
 *     splashes         where cream is about to come down
 *     cake             { angle, spin, lit: [5], heat: [5], out(i), at(i, t) }: its candles, and where one will be in t frames
 *     dome             { y, to }: the glass cover, over the table; `end`: where its ribbon is held
 *     marshal          the model; who moves it is birthdayMarshal.js, from the first second on
 *     jobs             [{ x, z, r, on(), task(m) }]: what the squad does where it is sent. The boss adds his own
 *     goods            [{ on(), hits(x, z, t) }]: what is worth a throw; the ring turns green over it
 *     lands            (x, z) told of every lump, for the boss → true: it was his
 *     arm(stage)       a stage begins, 0 … 2: the squad's strings are the site's, and what comes before it is done
 *     step(dt)         everything that moves by itself
 *   crumbs(x, y, z, n, color), GOOD, WORK: the ring's colours: throw here, send them here
 */
import { _playKillConfirm, _playParty } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { FIRE, PUFF, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/squad.js';
import { flight, onPlate } from '../../sim/squad.js';
import { balloons } from './birthdayLook.js';
import { BAR, BED, BISCUITS, BOLT, CAKE, CANDLES, GATE, GLASS, LAYERS, RIVER, ROPE, TOP, TOWER, TOWERS, WALL, dry } from './birthdayMap.js';
import * as M from './birthdayModels.js';
import { lob, stepLobs, warn } from './lobs.js';
import { clamp01, ease, near, rnd } from './spaceKit.js';

const F = groundLevel, CREAM = [1, 0.96, 0.9], CRUMB = [0.86, 0.62, 0.32], GOLD = [1, 0.85, 0.4], TAU = Math.PI * 2, _v = new THREE.Vector3(), _w = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export const GOOD = 0x6dff9a, WORK = 0x58b8ff;
/** How many hits bring down the biscuits and a tower. How many men, for how long: the glass, the bar, the bolt. */
export const NEED = Object.freeze({ biscuits: 3, tower: 4, glass: [4, 170], bar: [8, 170], bolt: [5, 220] });
/** A tower: how often it squirts, how long it swells, how long the ring fills, how wide it splashes, how far it reaches. */
export const CREAMS = Object.freeze({ every: 300, swell: 52, warn: 76, r: 46, reach: 560 });
/** A bear: how fast it hops, how long it draws back before it bumps into somebody, what one man does to it in a frame, how wide a lump of sugar hits. */
export const BEAR = Object.freeze({ pace: 1.5, winds: 44, near: 30, man: 1 / 150, hit: 34 });
export const crumbs = (x, y, z, n, color = CRUMB, v = 60) => { for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-12, 12), F + y + rnd(-6, 6), z + rnd(-12, 12), { vx: rnd(-v, v), vy: rnd(10, v), vz: rnd(-v, v), g: 150, life: rnd(0.6, 1.1), s0: 4, s1: 8, color, a: 0.8 }); };
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from)));
/** How high the cake is, r from its middle. */
const layer = r => { let y = CAKE.stand, top = 0; for (const [q, h] of LAYERS) { y += h; if (r < q) top = y; } return top; };

/** A flat ring on the table that says: here is work for the squad. */
function marker(r) { const m = new THREE.Mesh(new THREE.RingGeometry(r - 4, r, 48, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: WORK, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 2; m.userData.noHit = true; m.visible = false; scene.add(m); return m; }

function makeTower(site, i) {
    const { x, z } = TOWERS[i], m = M.tower(i), spare = []; m.root.position.set(x, F, z); scene.add(m.root); let clock = 110 + i * CREAMS.every / 2, yaw = Math.PI, shake = 0, fall = 0; m.top.rotation.y = yaw;
    const me = {
        i, x, z, hits: 0, down: false, swell: 0, on: false, at: _v.clone().set(x, F + 130, z), clear: () => { clock = 110 + i * CREAMS.every / 2; me.swell = 0; },
        hit() { if (me.down) return; me.hits++; shake = 24; _playParty('crumble'); crumbs(x, 90, z, 16); addShake(0.15); if (me.hits < NEED.tower) return; me.down = true; me.swell = 0; fall = 1; _playParty('slab'); _playKillConfirm(); addShake(0.4); crumbs(x, 60, z, 40, CRUMB, 110); crumbs(x, 80, z, 20, CREAM, 100); },
        step(dt) {
            shake = Math.max(0, shake - dt); m.whole.rotation.z = shake * 0.004 * Math.sin(shake * 1.3) + me.hits * 0.03 * (i ? 1 : -1); if (fall > 0) { fall = Math.max(0, fall - dt / 34); m.whole.scale.y = Math.max(0.02, fall * fall); m.whole.rotation.z = (1 - fall) * 0.5; if (!fall) { m.whole.visible = false; m.ruin.visible = true; } else if (fall < 0.4) m.ruin.visible = true; } if (me.down) return;
            const t = rig.t, d = Math.hypot(t.x - x, t.z - z); yaw = turn(yaw, Math.atan2(t.x - x, t.z - z), 0.03 * dt); m.top.rotation.y = yaw; if (!me.on || t.z > WALL.z || d > CREAMS.reach) { me.swell = Math.max(0, me.swell - dt / 40); } else if ((clock -= dt) <= CREAMS.swell) {
                if (!me.swell) _playParty('swell'); me.swell = clamp01(1 - clock / CREAMS.swell); if (clock <= 0) { clock = CREAMS.every * rnd(0.9, 1.15); squirts(); }
            }
            m.drop.scale.setScalar(Math.max(0.01, me.swell * 1.1)); m.top.scale.set(1 + 0.16 * me.swell, 1 - 0.1 * me.swell, 1 + 0.16 * me.swell);
        },
    };
    function squirts() {
        const t = rig.t, away = rig.away(), who = away.length > 3 && Math.random() < 0.4 ? { x: rig.post.x, z: rig.post.z } : { x: t.x + t.vx * 26, z: t.z + t.vz * 26 }, b = spare.pop() ?? M.blob(); me.swell = 0; b.scale.setScalar(1.3); const mark = { x: who.x, z: who.z }; site.splashes.push(mark); warn(who.x, who.z, CREAMS.r, CREAMS.warn, 0xff7a9a); m.nozzle.localToWorld(_v.set(0, 0, 20)); _playParty('squirt');
        lob(b, _v, _w.set(who.x, F + 4, who.z), { time: CREAMS.warn, up: 80, gone: q => spare.push(q), land(ax, az) { site.splashes.splice(site.splashes.indexOf(mark), 1); _playParty('splat'); crumbs(ax, 8, az, 16, CREAM, 90); site.puddle(ax, az); addShake(0.12); rig.knock(ax, az, CREAMS.r); } });
    }
    return me;
}
function makeBear(site, x, id) {
    const m = M.bear(id); scene.add(m.root); let hop = null, clock = rnd(10, 40), yaw = Math.PI, y = 0, ouch = 0, whom = null;
    const me = { id, x, z: WALL.z + 60, hp: 1, dead: false, home: false, wind: 0, at: new THREE.Vector3(), vx: 0, vz: 0 }, leap = (tx, tz, up, time) => { hop = { x: me.x, z: me.z, tx, tz, up, t: 0, time }; yaw = Math.atan2(tx - me.x, tz - me.z); me.vx = (tx - me.x) / time; me.vz = (tz - me.z) / time; _playParty('boing'); }; leap(x, WALL.z - 56, 96, 52);
    me.hurt = n => { if (me.dead) return; me.hp -= n; ouch = 6; if (me.hp > 0) return; me.dead = true; scene.remove(m.root); _playParty('squish'); crumbs(me.x, 16, me.z, 18, m.color, 80); site.squashed++; };
    me.remove = () => { me.dead = true; scene.remove(m.root); };
    me.step = dt => {
        ouch = Math.max(0, ouch - dt); if (hop) { hop.t += dt; const k = Math.min(1, hop.t / hop.time); me.x = hop.x + (hop.tx - hop.x) * k; me.z = hop.z + (hop.tz - hop.z) * k; y = hop.up * 4 * k * (1 - k); if (k >= 1) { hop = null; y = 0; me.vx = me.vz = 0; clock = me.home ? 0 : rnd(10, 22); if (me.home && me.z > WALL.z) { me.remove(); return; } } }
        else if (me.home) { if (me.z > WALL.z - 90) leap(me.x, WALL.z + 60, 96, 52); else leap(me.x, me.z + 60, 26, 24); }
        else if (whom) { // it draws back, and bumps
            me.wind += dt; if (whom.mode === 'down' || Math.hypot(whom.x - me.x, whom.z - me.z) > 60) { whom = null; me.wind = 0; } else { yaw = turn(yaw, Math.atan2(whom.x - me.x, whom.z - me.z), 0.2 * dt); if (me.wind > BEAR.winds) { const hit = rig.knock(whom.x, whom.z, 9), a = yaw + Math.PI; whom = null; me.wind = 0; leap(me.x + Math.sin(a) * (hit ? 46 : 84), me.z + Math.cos(a) * (hit ? 46 : 84), 24, 26); clock = 50; } }
        } else if ((clock -= dt) <= 0) {
            let best = null, far = Infinity; for (const o of rig.standing()) { const d = Math.hypot(o.x - me.x, o.z - me.z); if (d < far) { far = d; best = o; } } if (!best) { clock = 20; return; } if (far < BEAR.near) { whom = best; me.wind = 0; } else { const a = Math.atan2(best.x - me.x, best.z - me.z) + rnd(-0.25, 0.25), d = Math.min(far - 16, 48); leap(me.x + Math.sin(a) * d, me.z + Math.cos(a) * d, 24, d / BEAR.pace); }
        }
        const squash = hop ? 1.08 : 1 - 0.2 * Math.max(0, Math.min(1, (me.wind || (clock < 12 ? 12 - clock : 0) * 2) / 30)); m.root.position.set(me.x, F + y, me.z); m.root.rotation.y = yaw; m.root.rotation.x = whom ? -0.3 * me.wind / BEAR.winds : 0; m.root.scale.set(2 - squash, squash * (ouch ? 0.9 : 1), 2 - squash); m.arms.forEach((g, k) => { g.rotation.x = whom ? -2 : hop ? -1.2 : -0.2 + 0.1 * Math.sin(performance.now() / 200 + k); }); me.at.set(me.x, F + 40, me.z);
    };
    return me;
}
/** Work for n men that takes t frames: it goes on as long as enough of them have come to their places, and sinks back slowly. */
const works = (o, act, [n, t], dt) => { const k = rig.men.filter(m => m.mode === 'sent' && m.at && m.act === act && m.job?.of === o).length; o.men = k; const was = o.k; o.k = clamp01(o.k + (k >= n ? dt / t * Math.min(1.4, k / n) : -dt / 160)); if (k >= n && Math.floor(was * 5) !== Math.floor(o.k * 5)) _playParty('heave'); return o.k >= 1; };

export function createSite() {
    const site = { stage: 0, jobs: [], goods: [], bears: [], squashed: 0, lands: null, over: null, task: null, puddles: [], splashes: [] }, add = o => { scene.add(o); return o; }; let tick = 0;
    // --- The south of the table
    const pile = M.biscuits(), cup = M.glass(), slab = M.bar(); for (const [m, at] of [[pile.root, BISCUITS], [cup, GLASS], [slab, BAR]]) { m.position.set(at.x, F, at.z); add(m); }
    const biscuits = site.biscuits = { ...BISCUITS, hits: 0, down: false, fall: 0, hit() { if (biscuits.down) return; biscuits.hits++; _playParty('crumble'); crumbs(BISCUITS.x, 70, BISCUITS.z, 16); biscuits.shake = 20; if (biscuits.hits < NEED.biscuits) return; site.fells(); _playParty('slab'); addShake(0.25); crumbs(BISCUITS.x, 40, BISCUITS.z, 30, CRUMB, 100); _playKillConfirm(); } };
    site.fells = () => { biscuits.down = true; for (const i of [3, 4]) { const o = rig.men[i]; rig.join(o); o.y = 0; } };
    const glass = site.glass = { ...GLASS, k: 0, up: false }, bar = site.bar = { x: BAR.x, z: BAR.z - 30, k: 0, down: false, fall: 0 }, WAITS = { 3: [BISCUITS.x - 9, BISCUITS.z - 4], 4: [BISCUITS.x + 10, BISCUITS.z + 5], 5: [GLASS.x - 14, GLASS.z - 8], 6: [GLASS.x + 14, GLASS.z - 6], 7: [GLASS.x, GLASS.z + 14] };
    site.lifts = () => { glass.up = true; for (const i of [5, 6, 7]) rig.join(rig.men[i]); }; site.bridges = () => { bar.down = true; };
    // --- The wall
    const door = add(M.gate()), rock = add(M.bolt()), gate = site.gate = { x: BOLT.x, z: BOLT.z - 12, k: 0, open: false, fall: 0 }; door.position.set(0, F, WALL.z); rock.position.set(0, F + 46, WALL.z - 17); site.opens = () => { gate.open = true; };
    site.towers = TOWERS.map((_, i) => makeTower(site, i)); let ids = 0; site.bear = x => { const b = makeBear(site, x, ids++); site.bears.push(b); return b; }; site.scatter = () => { for (const b of site.bears) b.home = true; }; site.clear = () => { for (const b of site.bears.splice(0)) b.remove(); site.splashes.length = 0; };
    site.puddle = (x, z) => { const m = site.puddles.length > 11 ? site.puddles.shift() : add(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.4 }))); m.userData.noHit = true; m.scale.set(rnd(22, 32), 2.4, rnd(20, 30)); m.rotation.y = rnd(0, 3); m.position.set(x, F, z); m.receiveShadow = true; site.puddles.push(m); };
    // --- The cake
    const tort = M.cake(), plate = { x: CAKE.x, z: CAKE.z, angle: 0.3, spin: 0 }; tort.root.position.set(CAKE.x, F, CAKE.z); add(tort.root);
    const cake = site.cake = { get angle() { return plate.angle; }, get spin() { return plate.spin; }, set spin(v) { plate.spin = v; }, lit: tort.candles.map(() => true), heat: tort.candles.map(() => 0), at: (i, t = 0) => onPlate(plate, CANDLES.r, tort.candles[i].a, t), left: () => cake.lit.filter(Boolean).length, out(i) { cake.lit[i] = false; cake.heat[i] = 0; const { x, z } = cake.at(i); _playParty('sizzle'); for (let k = 0; k < 12; k++) emit(PUFF, x + rnd(-4, 4), F + 100, z + rnd(-4, 4), { vx: rnd(-10, 10), vy: rnd(20, 50), vz: rnd(-10, 10), life: rnd(1, 2), s0: 4, s1: 16, color: [0.75, 0.75, 0.8], a: 0.5 }); } };
    const cover = M.dome(), HANG = 380, HOOK = 770, dome = site.dome = { y: HANG, to: HANG, pace: 2, HANG, end: { x: ROPE.x, z: ROPE.z } }; add(cover.root); const cord = new THREE.MeshStandardMaterial({ color: 0xe0384a, roughness: 0.5, emissive: 0x30060a }), ribbons = [0, 1, 2].map(() => add(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 1, 8), cord)));
    const span = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(0.5); _dir.copy(b).sub(a); m.scale.y = _dir.length(); m.quaternion.setFromUnitVectors(UP, _dir.normalize()); }, _dir = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(); const tail = add(new THREE.Mesh(new THREE.TorusGeometry(13, 2.4, 8, 26), cord)); tail.rotation.x = Math.PI / 2;
    site.marshal = M.marshal(); add(site.marshal.root);

    // --- What the squad does where it is sent -------------------------------------------------------------------------------------------------------
    const JOBS = [
        { of: glass, x: GLASS.x, z: GLASS.z, r: 96, n: NEED.glass[0], on: () => site.stage === 0 && !glass.up, task: o => { const a = o.i * TAU / 8 + 0.3; return { x: GLASS.x + Math.sin(a) * (GLASS.r + 13), z: GLASS.z + Math.cos(a) * (GLASS.r + 13), near: 6, act: 'lift', face: GLASS }; } },
        { of: bar, x: BAR.x, z: BAR.z - 34, r: 84, n: NEED.bar[0], on: () => site.stage === 0 && !bar.down, task: o => ({ x: BAR.x - 49 + o.i * 14, z: BAR.z - BAR.thick - 14, near: 6, act: 'push', face: { x: BAR.x - 49 + o.i * 14, z: 400 } }) },
        { of: gate, x: BOLT.x, z: BOLT.z - 16, r: 84, n: NEED.bolt[0], on: () => site.stage === 1 && !gate.open && site.towers.every(o => o.down), task: o => ({ x: 74 + (o.i % 4) * 17, z: BOLT.z - 4 - (o.i >> 2) * 17, near: 7, act: 'pull', face: { x: -400, z: BOLT.z } }) },
    ];
    for (const j of JOBS) j.mark = marker(j.r * 0.62); const all = () => [...JOBS, ...site.jobs], jobAt = (x, z) => all().find(j => j.on() && Math.hypot(j.x - x, j.z - z) < j.r) ?? null; site.jobAt = jobAt; site.marker = marker;
    const task = o => {
        const { post } = rig, j = jobAt(post.x, post.z); if (j) { const q = j.task(o); return q && { ...q, of: j.of }; } let best = null, far = 150; for (const b of site.bears) { const d = Math.hypot(b.x - post.x, b.z - post.z); if (!b.dead && !b.home && d < 170 && Math.hypot(b.x - o.x, b.z - o.z) < far + (d > 130 ? 0 : 60)) { far = Math.hypot(b.x - o.x, b.z - o.z); best = b; } }
        return best && { x: best.x + Math.sin(o.i * 0.785) * 20, z: best.z + Math.cos(o.i * 0.785) * 20, near: 9, act: 'fight', face: best, of: best };
    };
    const over = (x, z) => { const own = site.over?.(x, z); if (own !== undefined && own !== null) return own; const r = Math.hypot(x - CAKE.x, z - CAKE.z), h = layer(r); if (h) return h; for (const o of site.towers) if (!o.down && Math.hypot(x - o.x, z - o.z) < TOWER.r) return TOWER.h; if (!biscuits.down && Math.hypot(x - BISCUITS.x, z - BISCUITS.z) < BISCUITS.r) return BISCUITS.h; if (!glass.up && Math.hypot(x - GLASS.x, z - GLASS.z) < GLASS.r - 8) return GLASS.h; return Math.hypot(x - BED.x, z - BED.z) < BED.r - 6 ? BED.h : 0; };
    function lands(x, z) {
        if (site.lands?.(x, z)) return; if (!biscuits.down && Math.hypot(x - BISCUITS.x, z - BISCUITS.z) < BISCUITS.r + 14) { biscuits.hit(); return; } if (!glass.up && Math.hypot(x - GLASS.x, z - GLASS.z) < GLASS.r) { _playParty('glass'); site.pinged = true; return; }
        for (const o of site.towers) if (!o.down && Math.hypot(x - o.x, z - o.z) < TOWER.r + 14) { o.hit(); return; } for (const b of site.bears) if (!b.dead && Math.hypot(x - b.x, z - b.z) < BEAR.hit) b.hurt(1);
    }
    const goods = [
        { on: () => !biscuits.down, hits: (x, z) => Math.hypot(x - BISCUITS.x, z - BISCUITS.z) < BISCUITS.r + 12 }, { on: () => site.stage === 1, hits: (x, z) => site.towers.some(o => !o.down && Math.hypot(x - o.x, z - o.z) < TOWER.r + 12) },
        { on: () => site.bears.length > 0, hits: (x, z, t) => site.bears.some(b => !b.dead && Math.hypot(b.x + b.vx * t * 0.5 - x, b.z + b.vz * t * 0.5 - z) < BEAR.hit - 6) },
    ];
    /** Off the juice; and nobody squeezes in behind the bar while it stands, or through the gate before it is open. */
    const hold = (o, r) => { if (!bar.down && Math.abs(o.x) < BAR.half + r && o.z > BAR.z - BAR.thick - r && o.z < 0) { o.z = BAR.z - BAR.thick - r; return true; } if (gate.fall < 0.8 && Math.abs(o.x) < GATE.half + 4 && o.z > WALL.z - 14 - r) { o.z = WALL.z - 14 - r; return true; } return dry(o, r, bar.fall >= 1); };
    site.arm = stage => {
        rig.clear(); site.stage = stage; site.jobs = []; site.goods = []; site.lands = site.over = null; rig.task = task; rig.over = over; rig.onLand = lands; rig.hold = hold;
        if (!stage) { for (const [i, [x, z]] of Object.entries(WAITS)) { const o = rig.men[i]; Object.assign(o, { mode: 'wait', x, z, y: +i < 5 ? BISCUITS.h : 0, yaw: Math.PI }); } }
        else { if (!biscuits.down) site.fells(); if (!glass.up) site.lifts(); if (!bar.down) site.bridges(); biscuits.fall = glass.fall = bar.fall = 1; const back = rig.men.filter(o => o.mode === 'wait'); back.forEach(o => rig.join(o)); } // (a stage may begin where it stands in the menu)
        if (stage > 1) { for (const o of site.towers) if (!o.down) { o.hits = NEED.tower - 1; o.hit(); } if (!gate.open) site.opens(); site.clear(); } for (const o of site.towers) o.on = stage === 1;
    };
    const ring = (x, z, r) => ({ x, z, r });
    function blocks() { const b = rig.blocks; b.length = rig.lanes.length = 0; if (bar.fall >= 1) rig.lanes.push({ z: (RIVER.z0 + RIVER.z1) / 2, half: BAR.half }); if (gate.fall >= 0.8) rig.lanes.push({ z: WALL.z, half: GATE.half }); if (!biscuits.down) b.push(ring(BISCUITS.x, BISCUITS.z, BISCUITS.r)); if (!glass.up) b.push(ring(GLASS.x, GLASS.z, GLASS.r)); if (!bar.down) b.push(...[-34, 0, 34].map(x => ring(x, BAR.z - 8, 15))); if (gate.fall < 0.8) b.push(...[-31, 0, 31].map(x => ring(x, WALL.z, 21))); if (site.block) b.push(site.block); }
    site.step = dt => {
        tick += dt; blocks(); stepLobs(dt); for (const o of balloons) { o.t += dt; o.mesh.position.y = o.y + 14 * Math.sin(o.t * 0.012); o.mesh.rotation.z = 0.05 * Math.sin(o.t * 0.009); }
        biscuits.shake = Math.max(0, (biscuits.shake ?? 0) - dt); biscuits.fall = near(biscuits.fall, biscuits.down ? 1 : 0, dt / 34); pile.layers.forEach((m, k) => { const f = ease(biscuits.fall), a = k * 2.2, d = 24 + k * 6; m.position.set(Math.sin(a) * d * f + Math.sin(k * 2.1) * 3 + biscuits.shake * 0.1 * Math.sin(tick + k), (k + 0.5) * BISCUITS.h / 7 * (1 - f) + (5 + (k % 3) * 5) * f, Math.cos(a) * d * f); m.rotation.z = f * 0.3 * Math.sin(k * 5); });
        for (const i of [3, 4]) { const o = rig.men[i]; if (o.mode === 'wait') o.y = BISCUITS.h + (biscuits.shake ? 2 * Math.abs(Math.sin(tick)) : 0); }
        if (!glass.up) { if (works(glass, 'lift', NEED.glass, dt)) { site.lifts(); _playParty('glass'); _playKillConfirm(); addShake(0.2); sparkle(_v.set(GLASS.x, F + 40, GLASS.z), GOLD, 16); } cup.position.y = F + 12 * glass.k; cup.rotation.z = 0.06 * Math.sin(tick * 0.3) * glass.k; } else { glass.fall = near(glass.fall ?? 0, 1, dt / 46); const f = ease(glass.fall); cup.position.set(GLASS.x + 104 * f, F + 12 * (1 - f) + (GLASS.r - 4) * f + 40 * f * (1 - f), GLASS.z + 30 * f); cup.rotation.z = -Math.PI / 2 * f; }
        if (!bar.down && works(bar, 'push', NEED.bar, dt)) { site.bridges(); _playParty('heave'); } if (bar.down && bar.fall < 1) { bar.v = (bar.v ?? 0.006) + 0.0011 * dt; bar.fall = Math.min(1, bar.fall + bar.v * dt); if (bar.fall >= 1) { _playParty('slab'); _playKillConfirm(); addShake(0.5); for (const s of [-1, 1]) crumbs(BAR.x + s * 50, 6, -112, 14, [0.8, 0.1, 0.25], 90); } } slab.rotation.x = Math.PI / 2 * (bar.down ? bar.fall : 0.07 * bar.k); slab.position.y = F + (bar.down ? -8 * bar.fall : 0);
        if (site.stage === 1 && !gate.open && site.towers.every(o => o.down) && works(gate, 'pull', NEED.bolt, dt)) { site.opens(); _playParty('slab'); _playKillConfirm(); } rock.position.x = 150 * ease(gate.k) + (gate.open ? 40 : 0); if (gate.open) { gate.k = 1; gate.fall = near(gate.fall, 1, dt / 44); rock.position.y = F + 46 - 40 * ease(gate.fall); rock.position.z = WALL.z - 17 - 34 * gate.fall; if (gate.fall >= 1 && !gate.told) { gate.told = true; addShake(0.35); crumbs(0, 6, WALL.z + 50, 22); } } door.rotation.x = Math.PI / 2 * ease(gate.fall) ** 2; door.position.y = F - 5 * gate.fall;
        for (const o of site.towers) o.step(dt); for (const b of site.bears) b.step(dt); if (site.bears.some(b => b.dead)) site.bears = site.bears.filter(b => !b.dead);
        for (const o of rig.men) if (o.mode === 'sent' && o.act === 'fight' && o.at && o.job?.of?.hurt) { o.job.of.hurt(BEAR.man * dt); if (Math.random() < 0.05 * dt) _playParty('ping'); }
        plate.angle += plate.spin * dt; tort.root.rotation.y = plate.angle; tort.candles.forEach((o, i) => { const h = cake.heat[i], f = o.flame; f.visible = cake.lit[i]; if (!f.visible) return; const s = 1 + 1.3 * h; f.scale.set(s, s * (1 + 0.14 * Math.sin(tick * 0.3 + i * 2)), s); f.rotation.x = -plate.spin * 12; if (h > 0.2 && Math.random() < h * dt) { const p = cake.at(i); emit(FIRE, p.x, F + 110, p.z, { vy: 40, life: 0.5, s0: 5, s1: 2, color: [1, 0.6, 0.2], a: 0.7 }); } });
        dome.y = near(dome.y, dome.to, dome.pace * dt); cover.root.position.set(CAKE.x, F + dome.y, CAKE.z); const top = _a.set(CAKE.x, F + dome.y + cover.h - 6, CAKE.z), hook = _b.set(CAKE.x, F + HOOK, CAKE.z); span(ribbons[0], top, hook); const hold = _v.set(dome.end.x, F + (dome.held ? 16 : 6), dome.end.z); span(ribbons[1], hook, hold); tail.position.copy(hold); tail.position.y = F + 3; ribbons[2].visible = false;
        for (const j of all()) if (j.mark) { j.mark.visible = j.on(); j.mark.position.set(j.x, F + 2.6, j.z); j.mark.rotation.y += 0.006 * dt; j.mark.scale.setScalar(1 + 0.04 * Math.sin(tick * 0.08)); }
        const { x, z } = rig.at, t = flight(rig.reach); rig.tint = [...goods, ...site.goods].some(g => g.on() && g.hits(x, z, t)) ? GOOD : !rig.sent && jobAt(x, z) ? WORK : null;
    };
    site.TOP = TOP; site.GATE = GATE; site.second = TARGET_FPS; return site;
}
