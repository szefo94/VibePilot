/**
 * What happens in the living room, apart from the order it happens in (christmas.js) and the two bosses (christmasBosses.js).
 *
 *   createParlour(scene)   → room, the state that lasts from the first stage to the last
 *     room.step(dt, s)     the carp, the water in the air, the tree's lamps, whoever is not a boss yet
 *     room.gear(kind)      what hangs on the winch: 'harness' (up under the belly until somebody is to be fetched), 'hook', 'bucket', null
 *     room.fill            0 … 1, the bucket; it fills in the tub (room.tub: where to hover for that) and is emptied by the bomb key (room.pour)
 *     room.onWater         [fn(point, radius)]: called where a load of water lands · room.shine() the star is up: the tree lights
 *     room.stage           the music box with its dancer, and the key (story/musicBox.js; the boss is christmasDancer.js)
 *     room.general, room.cat   the sleeping figures the bosses are made of; room.golden, room.yarn, room.star: what the hook can take
 *   load(mesh, home, o)    a thing for the hook → { at, held, placed, step(dt), drop(), put(at), home }. `at` is its upper end, where the hook goes;
 *                          `tall` how far it reaches below, `heavy` 0 … 1. Let go, it falls and lies where it falls
 *   spawnPeople(room)      the gingerbread people on their perches → { list, aboard, step(dt, s), next(), home }
 *   spawnFire(room), spawnCandles(room)   the wreath on fire; candles where they should not burn
 *   spawnBomber(home, i, from)   a bombkowiec: a bauble that has had enough of hanging, circling about its place
 *   spawnEmber(from, to, onArrive)   a spark that flies to a place and does something there, unless it is shot or drenched
 * Every height is measured from the floor.
 */
import { _playCollectGreen, _playKeyClick, playGlass, playRebirth } from '../../audio.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { FIRE, GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { banner } from '../hud.js';
import { aimPoint, headingToPlayer, makeUnit, ownShot, sees, shoot, turnTo } from '../toys.js';
import { heli, rope, setTool, stow } from '../../player/vehicles/heli.js';
import { BOX, boxModel, dancerModel, keyModel } from '../story/musicBox.js';
import * as M from './christmasModels.js';
import { CANDLES, HALL, PERCH, PERCHED, ROOM, TREE, WINDOW } from './christmasMap.js';
import { TAU, V, burst, clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.84, 0.4], WATER = [0.6, 0.82, 1], STEAM = [0.9, 0.92, 0.95], CRUMB = [0.7, 0.45, 0.2], GLASS = [0.95, 0.35, 0.4];
const _v = new THREE.Vector3(), _from = new THREE.Vector3(), _w = new THREE.Vector3();
const HANG = { harness: 0, hook: 34, bucket: 38 };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
ownShot('shard', { r: 4.6, make: () => M.shard() });
ownShot('walnut', { r: 6.4, make: () => { const m = M.walnut(); m.geometry = m.geometry.clone().scale(1 / 9, 1 / 9, 1 / 9); return m; } });

export function createParlour(scene) {
    const add = (m, at, ry = 0) => { m.position.copy(at); m.rotation.y = ry; scene.add(m); return m; };
    const tools = { harness: M.harness(), hook: M.hook(), bucket: M.bucket() }, tree = M.firTree(); scene.add(tree.group); tree.light(0);
    const [wx, wy, wz] = ROOM.wreath; add(M.wreath(ROOM.wreathR), V([wx, wy - 14, wz])); const flames = [0, 1, 2, 3].map(i => { const a = i * TAU / 4 + 0.78, at = V([wx + Math.sin(a) * ROOM.wreathR, wy + 4, wz + Math.cos(a) * ROOM.wreathR]), h = [44, 36, 28, 50][i]; if (i === 2) { const c = add(M.candle('w2', h), at.setY(F + wy + 12)); c.rotation.z = Math.PI / 2 - 0.2; return null; } add(M.candle(`w${i}`, h), at); return add(M.wick(), at.clone().setY(at.y + h + 3)); });
    const water = add(M.pond(), V([ROOM.tub[0], ROOM.water, ROOM.tub[2]])), fish = add(M.carp(), V([ROOM.tub[0], ROOM.water - 16, ROOM.tub[2]])); water.scale.setScalar(ROOM.tubR - 2);
    const evening = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, map: rays() })); add(evening, V([WINDOW.x - 60, WINDOW.y + 84, HALL.z - 5]), Math.PI);
    const general = M.general(); add(general.group, V(ROOM.nut), Math.PI); general.arms[0].add(general.sabre); general.sabre.position.set(0, -70, 0); general.sabre.rotation.x = 0.9; general.jaw.position.y = 14;
    const cat = M.cat(); sleep(cat); add(cat.group, V([ROOM.chair[0] - 14, ROOM.chair[1], ROOM.chair[2]]), -Math.PI / 2);
    const box = boxModel(), dancer = dancerModel(), winder = keyModel(); add(box.group, V(ROOM.box)); add(dancer.group, V([ROOM.box[0], BOX.seat, ROOM.box[2]])); winder.visible = false; winder.rotation.z = Math.PI / 2; winder.position.x = 32;
    let t = 0, glow = 0; const drops = [];
    const room = {
        kind: null, fill: 0, tub: V([ROOM.tub[0], 125, ROOM.tub[2]]), onWater: [], lit: false, general, cat, asleep: true, drill: true, tree,
        stage: { box, dancer, winder, idle: true, seated: false, key: load(add(keyModel(), V(ROOM.key)), V([ROOM.key[0], 36, ROOM.key[2]]), { tall: 34, heavy: 0.35, idle: true }) },
        golden: ROOM.golden.map(at => load(add(M.walnut(true), V(at)), V([at[0], at[1] + 10, at[2]]), { tall: 24, heavy: 0.45, idle: true })),
        yarn: load(add(M.yarn(), V(ROOM.yarn)), V([ROOM.yarn[0], 29, ROOM.yarn[2]]), { tall: 29, heavy: 0.25, idle: true }), star: load(M.starTop(), V([ROOM.star[0], 48, ROOM.star[2]]), { tall: 44, heavy: 0.5, idle: true }),
        gear(kind, length = HANG[kind] ?? 0) { room.kind = kind; room.fill = 0; const tool = tools[kind]; setTool(tool?.group ?? tool ?? null, length); heli.pours = kind === 'bucket'; heli.release = heli.pours ? room.pour : null; if (tool?.water) tool.water.visible = false; },
        /** The bucket is tipped: all of it goes at once, with the bucket's own speed. */
        pour() {
            if (room.fill < 0.25) return false;
            drops.push({ at: rope.end.clone().setY(rope.end.y - 14), v: rope.vel.clone().multiplyScalar(0.8), amount: room.fill, high: rope.end.y });
            room.fill = rope.heavy = 0; tools.bucket.water.visible = false; _playCollectGreen(); return true;
        },
        shine() { room.lit = true; playRebirth(); burst(V([TREE.x, TREE.tip, TREE.z]), 40, { kind: GLOW, v: 120, color: GOLD, glow: 1, s0: 7, s1: 1 }); },
        step(dt, s) {
            if (state._playerDown) stow();
            t += s; const a = t * 0.42, r = 46 + 10 * Math.sin(t * 0.7);
            fish.position.set(ROOM.tub[0] + Math.sin(a) * r, F + ROOM.water - 15 + 2 * Math.sin(t), ROOM.tub[2] + Math.cos(a) * r); fish.rotation.set(0, a + Math.PI / 2 + 0.16 * Math.sin(t * 5), 0); water.position.y = F + ROOM.water + 0.5 * Math.sin(t * 2.1);
            for (const [i, f] of flames.entries()) if (f) { f.scale.set(1, 1 + 0.16 * Math.sin(t * 11 + i * 2), 1); f.rotation.z = 0.08 * Math.sin(t * 7 + i); }
            glow = near(glow, room.lit ? 1 : 0, s * 0.8); if (glow) { tree.light(glow * (0.8 + 0.2 * Math.sin(t * 3))); evening.material.opacity = glow * (0.85 + 0.15 * Math.sin(t * 5)); }
            if (room.asleep) { cat.body.scale.y = 0.86 + 0.02 * Math.sin(t * 1.5); cat.tail.forEach((l, i) => { l.rotation.y = 0.36 + 0.07 * Math.sin(t * 0.9 - i * 0.5); }); }
            if (room.stage.idle || room.stage.seated) { dancer.turn.rotation.y = room.stage.seated ? 0.25 * Math.sin(t * 0.8) : t * 0.5; dancer.pose(0.25 + 0.1 * Math.sin(t)); }
            if (room.kind === 'bucket') bucket(dt, s);
            for (const d of [...drops]) fall(d, dt);
        },
    };
    function bucket(dt, s) {
        const e = rope.end, wet = !state._playerDown && flat(e, water.position) < ROOM.tubR - 12 && e.y - 14 < F + ROOM.water; tools.bucket.water.visible = room.fill > 0.1;
        if (state._playerDown) { room.fill = rope.heavy = 0; return; }
        if (wet && room.fill < 1) { room.fill = Math.min(1, room.fill + s / 0.7); rope.heavy = room.fill; if (Math.random() < 0.5 * dt) emit(PUFF, e.x + rnd(-8, 8), F + ROOM.water + 2, e.z + rnd(-8, 8), { vx: rnd(-22, 22), vy: rnd(20, 60), vz: rnd(-22, 22), g: 130, life: 0.6, s0: 2, s1: 4, color: WATER, a: 0.8 }); if (room.fill === 1) { _playCollectGreen(); banner('Bucket full', 'Fly over the target, and then tip the bucket with [bomb].'); } }
        else if (room.fill > 0.2 && Math.random() < 0.12 * dt) emit(PUFF, e.x, e.y - 22, e.z, { g: 130, life: 0.8, s0: 1.4, s1: 1, color: WATER, a: 0.8 });
    }
    function fall(d, dt) {
        d.v.y -= 0.06 * dt; d.at.addScaledVector(d.v, dt); for (let k = 0; k < 5 * dt; k++) emit(PUFF, d.at.x + rnd(-7, 7), d.at.y + rnd(-9, 12), d.at.z + rnd(-7, 7), { vx: rnd(-10, 10) + d.v.x * 50, vy: d.v.y * 55, vz: rnd(-10, 10) + d.v.z * 50, g: 60, life: 0.5, s0: 4, s1: 7, color: WATER, a: 0.75 });
        const hit = room.onWater.some(fn => fn.early?.(d.at)); if (!hit && d.at.y > F + 6 && !solidWorld()?.solids.hit(d.at.x, d.at.y, d.at.z, 6, 0)) return;
        drops.splice(drops.indexOf(d), 1); const r = Math.min(66, 38 + (d.high - d.at.y) * 0.22); // from higher up it splashes wider
        burst(d.at, 34, { v: 80, up: 60, g: 170, life: 0.9, s0: 3, s1: 7, color: WATER, a: 0.8 }); playGlass(0.25); for (const fn of [...room.onWater]) fn(d.at, r);
    }
    scene.add(room.star.mesh); room.gear(null);
    return room;
}
/** Curled up: legs away, head on the paws. */
export function sleep(cat) { cat.group.scale.setScalar(0.82); cat.legs.forEach(l => { l.visible = false; }); cat.body.position.y = 30; cat.body.rotation.set(0, 0, 0); cat.head.position.set(26, 0, 66); cat.head.rotation.set(0.25, 0.5, 0.15); cat.eyes.open.visible = false; cat.eyes.shut.visible = true; cat.tail.forEach(l => l.rotation.set(0, 0.36, 0)); }
export function wake(cat) { cat.group.scale.setScalar(1); cat.legs.forEach(l => { l.visible = true; l.rotation.set(0, 0, 0); }); cat.body.position.y = M.CAT.hip; cat.body.scale.y = 1; cat.head.position.set(0, 32, 82); cat.head.rotation.set(0, 0, 0); cat.eyes.open.visible = true; cat.eyes.shut.visible = false; }
function rays() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 62); g.addColorStop(0, '#ffffff'); g.addColorStop(0.08, '#fff6d8'); g.addColorStop(0.2, 'rgba(255,226,150,0.35)'); g.addColorStop(1, 'rgba(255,226,150,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.fillStyle = 'rgba(255,248,220,0.85)'; for (const a of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) { const l = a % (Math.PI / 2) ? 30 : 60; x.save(); x.translate(64, 64); x.rotate(a); x.beginPath(); x.moveTo(-l, 0); x.lineTo(0, 2.4); x.lineTo(l, 0); x.lineTo(0, -2.4); x.fill(); x.restore(); } return new THREE.CanvasTexture(c);
}

// --- Loads ----------------------------------------------------------------------------------------------------------------------
export function load(mesh, home, { tall = 30, heavy = 0.4, idle = false, what = '' } = {}) {
    let v = 0, loose = false; mesh.position.copy(home); mesh.userData.noHit = true; // loose: just let go, and still beside the hook
    const me = {
        mesh, at: mesh.position, home: home.clone(), held: false, placed: false, what, idle, v: 0,
        /** → true in the step in which the hook takes it */
        step(dt) {
            if (me.placed) return false;
            if (me.held) { if (state._playerDown) { me.drop(); return false; } mesh.position.copy(rope.end); mesh.position.y -= 6; mesh.quaternion.copy(rope.tool.quaternion); return false; }
            const S = solidWorld().solids, floor = S.floorAt(me.at.x, me.at.z, me.at.y - tall + 8) + tall;
            if (me.at.y > floor + 0.3) { v += 0.05 * dt; me.at.y = Math.max(floor, me.at.y - v * dt); if (me.at.y === floor && v > 0.6) { _playKeyClick(); burst(me.at.clone().setY(floor - tall + 3), 6, { v: 30, up: 10, s0: 2, s1: 6, color: STEAM, a: 0.4 }); } } else { me.at.y = floor; v = 0; }
            mesh.rotation.set(0, mesh.rotation.y, 0);
            if (loose && me.at.distanceTo(rope.end) > 24) loose = false;
            if (me.idle || loose || state._playerDown || !rope.tool || rope.len < 12 || heli.carrying || me.at.distanceTo(rope.end) > 17) return false;
            me.held = true; heli.carrying = me; rope.heavy = heavy; sparkle(me.at, GOLD, 14); _playCollectGreen(); return true;
        },
        drop() { if (!me.held) return false; me.held = false; loose = true; heli.carrying = null; rope.heavy = 0; v = Math.max(0, -rope.vel.y); return true; },
        put(at, ry = 0) { me.drop(); me.placed = true; mesh.position.copy(at); mesh.rotation.set(0, ry, 0); },
        back() { me.drop(); me.placed = false; mesh.position.copy(me.home); v = 0; },
    };
    return me;
}

// --- The gingerbread people -----------------------------------------------------------------------------------------------------
const SEATS = 2;
export function spawnPeople(room) {
    const order = PERCH.map((at, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).slice(0, PERCHED).map(([, i]) => i);
    const list = order.map((i, k) => { const mesh = M.gingerbread(k); mesh.position.copy(V(PERCH[i])); mesh.scale.setScalar(1.15); mesh.userData.noHit = true; plane.parent.add(mesh); return { mesh, perch: V(PERCH[i]), state: 'waits', k, hold: 0, hop: 0 }; });
    let t = 0, out = 0, busy = true; room.gear('harness'); heli.release = null; const pad = V(ROOM.pad), aboard = () => list.filter(o => o.state === 'aboard');
    const me = {
        list, aboard, pad, saved: () => list.filter(o => o.state === 'home').length, onLift: null, below: null,
        step(dt, s) {
            t += s; const p = plane.position, full = aboard().length + (list.some(o => o.state === 'hangs') ? 1 : 0) >= SEATS; me.below = null;
            if (state._playerDown) for (const o of list) if (o.state === 'aboard' || o.state === 'hangs') { o.state = 'waits'; o.mesh.visible = true; } // they had umbrellas, and climbed straight back up
            for (const o of list) {
                if (o.state === 'waits') {
                    const at = o.mesh.position.copy(o.perch), d = flat(p, at), high = p.y - at.y; at.y += Math.abs(Math.sin(t * 5 + o.k)) * 4; o.mesh.rotation.set(0, Math.atan2(p.x - at.x, p.z - at.z), Math.sin(t * 9 + o.k) * 0.12); // waving
                    if (!full && d < 24 && high > 34 && high < 125) { me.below = o; if (rope.end.distanceTo(_v.copy(o.perch).setY(o.perch.y + 28)) < 14) { o.state = 'hangs'; _playCollectGreen(); sparkle(rope.end, GOLD, 10); me.onLift?.(o); } }
                } else if (o.state === 'hangs') {
                    o.mesh.position.copy(rope.end).y -= 30; o.mesh.rotation.set(0, t * 2, 0); if (rope.len < 5) { o.state = 'aboard'; o.mesh.visible = false; _playKeyClick(); }
                } else if (o.state === 'hops') {
                    o.hop = Math.min(1, o.hop + s * 1.8); o.mesh.position.lerpVectors(o.from, o.seat, o.hop).y += Math.sin(o.hop * Math.PI) * 26; if (o.hop === 1) { o.state = 'home'; _playCollectGreen(); }
                } else if (o.state === 'home') { o.mesh.position.y = o.seat.y + Math.abs(Math.sin(t * 4 + o.k * 2)) * (room.lit ? 7 : 2); }
            }
            if (!busy) return;
            rope.out = list.some(o => o.state === 'hangs') ? 0 : me.below ? p.y - 6 - (me.below.perch.y + 27) : 0;
            const down = heli.landed === 'table' && flat(p, pad) < 52;
            if (!down) out = 0; else if ((out += s) > 0.35) { const o = aboard()[0]; if (o) { out = 0; const n = list.filter(q => q.seat).length, a = 0.7 + n * 1.35; o.state = 'hops'; o.hop = 0; o.mesh.visible = true; o.from = p.clone(); o.from.y -= 5; o.seat = pad.clone().add(_v.set(Math.sin(a) * 82, -2, Math.cos(a) * 74)); } }
        },
        /** The perch to fly to next: the nearest. */
        next() { let best = null; for (const o of list) if (o.state === 'waits' && (!best || o.perch.distanceTo(plane.position) < best.perch.distanceTo(plane.position))) best = o; return best; },
        /** All home: they stay and wave, and the winch is free for other things. */
        linger(dt, s) { busy = false; me.step(dt, s); }, clear() { for (const o of list) if (o.state !== 'home') { o.mesh.visible = false; o.state = 'gone'; } },
    };
    return me;
}

// --- Fire -----------------------------------------------------------------------------------------------------------------------
const burn = (at, k, dt) => { if (Math.random() < 0.34 * dt * (0.5 + k)) emit(FIRE, at.x + rnd(-7, 7), at.y + rnd(0, 5), at.z + rnd(-7, 7), { vx: rnd(-5, 5), vy: rnd(34, 62) * (0.6 + 0.5 * k), vz: rnd(-5, 5), life: rnd(0.45, 0.75), s0: 10 * (0.6 + 0.5 * k), s1: 3, a: 0.95 }); if (Math.random() < 0.04 * dt) emit(PUFF, at.x, at.y + 44, at.z, { vy: 38, life: 2, s0: 7, s1: 24, color: [0.2, 0.18, 0.18], a: 0.3 }); };
export function spawnFire(room) {
    const [wx, wy, wz] = ROOM.wreath, N = 8, embers = []; let spread = 12, send = 7, fanned = false;
    const flames = Array.from({ length: N }, (_, i) => { const a = i / N * TAU + 0.4; return { at: V([wx + Math.sin(a) * ROOM.wreathR, wy + 10, wz + Math.cos(a) * ROOM.wreathR]), k: i < 4 ? 0.8 : 0, wet: 0 }; });
    const lit = () => flames.filter(f => f.k > 0), catchFire = i => { for (const d of [1, N - 1]) { const f = flames[(i + d) % N]; if (!f.k && f.wet <= 0) { f.k = 0.3; return true; } } return false; };
    const splash = (at, r) => { let n = 0; for (const f of flames) if (f.at.distanceTo(at) < r + 12) { if (f.k) { n++; burst(f.at, 7, { v: 22, up: 50, life: 1.4, s0: 6, s1: 22, color: STEAM, a: 0.5 }); } f.k = 0; f.wet = 14; } if (n) banner(['', 'One flame out', 'Two flames out', 'Three flames out'][n] ?? 'A good load!', lit().length ? 'Fly back to the tub and dip the bucket in once more.' : ''); };
    splash.early = at => flames.some(f => flat(f.at, at) < 26 && Math.abs(at.y - f.at.y) < 14); // the wreath stands out over the edge
    room.onWater.push(splash); room.gear('bucket');
    return {
        flames, lit, units: () => embers.filter(u => u.hp > 0), get fanned() { return fanned; }, 
        /** The flame to pour on: the one with the most burning beside it, and of those the nearest. */
        next() { let best = null, most = -1; flames.forEach((f, i) => { if (!f.k) return; const n = (flames[(i + 1) % N].k > 0) + (flames[(i + N - 1) % N].k > 0) - f.at.distanceTo(plane.position) / 1000; if (n > most) { most = n; best = f; } }); return best; },
        step(dt, s) {
            fanned = false;
            for (const f of flames) { f.wet -= s; if (!f.k) continue; const w = heli.wash(f.at); if (w > 0.34) { fanned = true; f.k = Math.min(1.5, f.k + s * w); spread -= s * w; } else f.k = near(f.k, 0.9, s * 0.12); burn(f.at, f.k, dt); }
            if ((spread -= s) <= 0 && lit().length) { spread = 13; for (let i = 0, a = Math.floor(rnd(0, N)); i < N; i++) if (flames[(a + i) % N].k && catchFire((a + i) % N)) break; }
            if ((send -= s) <= 0 && lit().length) { send = 8; if (embers.filter(u => u.hp > 0).length < 2) embers.push(spawnEmber(room, lit()[0].at, () => _w.copy(plane.position), null)); }
            // Flying into the flames singes
            if (!state._playerDown) for (const f of lit()) if (flat(f.at, plane.position) < 20 && plane.position.y - f.at.y < 46 * f.k && plane.position.y > f.at.y - 8 && Math.random() < 0.05 * dt) return 'singe';
            return null;
        },
        end() { room.onWater.splice(room.onWater.indexOf(splash), 1); for (const u of embers) { u.hp = 0; destroyAirUnit(u, { reward: false }); } room.gear(null); },
    };
}
export function spawnCandles(room) {
    const list = CANDLES.map((at, i) => { const h = 30 + (i * 7) % 16, mesh = M.candle(`c${i % 3}`, 30 + ((i % 3) * 7) % 16, [0xf1e4c2, 0xc8242c, 0x2f7a46][i % 3]), top = V([at[0], at[1] + 30 + ((i % 3) * 7) % 16 + 4, at[2]]), flame = M.wick(); mesh.position.copy(V(at)); flame.position.copy(top); flame.scale.setScalar(1.7); plane.parent.add(mesh, flame); return { at: top, k: 1, lit: true, flame, h }; }), embers = []; let send = 12, t = 0; room.gear(null);
    return {
        list, left: () => list.filter(c => c.lit), units: () => embers.filter(u => u.hp > 0),
        next: () => list.filter(c => c.lit).reduce((a, b) => (a && a.at.distanceTo(plane.position) < b.at.distanceTo(plane.position) ? a : b), null),
        step(dt, s) {
            t += s;
            for (const c of list) {
                if (c.lit) { const w = heli.wash(c.at); c.k = near(c.k, w > 0.3 ? 0 : 1, s * (w > 0.3 ? 0.5 + w : 0.5)); if (c.k <= 0) { c.lit = false; _playCollectGreen(); burst(c.at, 10, { v: 12, up: 34, life: 1.6, s0: 3, s1: 14, color: STEAM, a: 0.5 }); } }
                c.flame.visible = c.lit; c.flame.scale.set(1.7, 1.7 * (0.3 + 0.7 * c.k) * (1 + 0.1 * Math.sin(t * 12 + c.h)), 1.7); c.flame.rotation.z = (1 - c.k) * 0.9 * Math.sin(t * 24);
            }
            if ((send -= s) <= 0) { send = 13; const out = list.filter(c => !c.lit), from = list.find(c => c.lit); if (out.length && from && !embers.some(u => u.hp > 0)) { const c = out[Math.floor(rnd(0, out.length))]; embers.push(spawnEmber(room, from.at, () => c.at, () => { c.lit = true; c.k = 1; banner('It burns again!', 'Shoot the sparks down before they get there'); })); banner('A spark!', 'It is off to light a candle again: shoot it down'); } }
        },
        end() { for (const u of embers) { u.hp = 0; destroyAirUnit(u, { reward: false }); } },
    };
}
export function spawnEmber(room, from, to, onArrive) {
    const group = new THREE.Group(); group.add(M.ember()); group.position.copy(from).y += 26; shapeOf(group); let t = 0, wait = 150; const v = new THREE.Vector3(0, 0.6, 0);
    const wet = (at, r) => { if (u.hp > 0 && group.position.distanceTo(at) < r + 20) { u.hp = 0; destroyAirUnit(u); } }; room.onWater.push(wet);
    const u = makeUnit({ group, name: 'Spark', hp: 20, color: '#ff9a3a', labelY: 26, radius: 14, xp: 30, think(au, dt) {
        t += dt; _v.copy(to()); if (!onArrive) _v.add(_w.set(Math.sin(t * 0.013 + from.x) * 130, 40 + Math.sin(t * 0.03) * 26, Math.cos(t * 0.011) * 130)); _v.y += onArrive ? 6 : 0; _v.sub(group.position); const d = _v.length(); v.lerp(_v.normalize().multiplyScalar(onArrive ? 0.42 : 0.62), Math.min(1, 0.04 * dt)); group.position.addScaledVector(v, dt);
        const S = solidWorld()?.solids, hit = {}; if (S?.hit(group.position.x, group.position.y, group.position.z, 9, 0, hit)) group.position.addScaledVector(_w.set(hit.nx, hit.ny, hit.nz), hit.depth);
        turnTo(group, headingToPlayer(group), 0.1 * dt); if (Math.random() < 0.3 * dt) emit(FIRE, group.position.x, group.position.y, group.position.z, { vy: 16, life: 0.4, s0: 6, s1: 1, a: 0.8 });
        if (onArrive) { if (d < 12) { onArrive(); u.hp = 0; destroyAirUnit(u, { reward: false }); } return; }
        if ((wait -= dt) > 0) return; _from.copy(group.position); if (!sees(_from, 330)) { wait = 30; return; } shoot(_from, aimPoint(_from, 0.8), { speed: 0.8, damage: 5, spread: 0.06 }); wait = 190 + Math.random() * 80;
    } });
    return u;
}

// --- Bombkowce -----------------------------------------------------------------------------------------------------------------
export function spawnBomber(home, i, about = null) {
    const group = new THREE.Group(), { body, rotor } = M.bomber(i), at = V(home); group.add(body, rotor); group.position.set(TREE.x - 150, F + 420, TREE.z - 150); shapeOf(group); let t = i * 70, wait = 200 + i * 60; const v = new THREE.Vector3();
    return makeUnit({ group, name: 'Bombkowiec', hp: 30, color: '#ff5a6a', labelY: 46, radius: 22, think(au, dt) {
        t += dt; rotor.rotation.y = t * 0.5; const c = about?.() ?? at; _v.set(c.x + Math.sin(t * 0.009 + i * 2) * 120, c.y + 30 + Math.sin(t * 0.02) * 34, c.z + Math.cos(t * 0.009 + i * 2) * 120).sub(group.position); const d = _v.length(); v.lerp(_v.multiplyScalar(Math.min(0.72, d * 0.02) / Math.max(1, d)), Math.min(1, 0.05 * dt)); group.position.addScaledVector(v, dt);
        const S = solidWorld()?.solids, hit = {}; if (S?.hit(group.position.x, group.position.y, group.position.z, 20, 0, hit)) group.position.addScaledVector(_w.set(hit.nx, hit.ny, hit.nz), hit.depth); group.position.y = Math.min(group.position.y, F + HALL.h - 40);
        turnTo(group, headingToPlayer(group), 0.05 * dt); group.rotation.z = Math.sin(t * 0.05) * 0.12;
        if ((wait -= dt) > 0) return; _from.set(0, -7, 24).applyQuaternion(group.quaternion).add(group.position); if (!sees(_from, 420)) { wait = 24; return; }
        shoot(_from, aimPoint(_from, 0.8), { speed: 0.8, damage: 7, spread: 0.05, toy: 'shard' }); wait = 200 + Math.random() * 90;
    } });
}
export const shatter = u => { burst(u.group.position, 26, { v: 110, up: 20, g: 120, life: 1, s0: 4, s1: 1.5, color: GLASS, a: 1 }); playGlass(0.5); };
export { CRUMB, GOLD as SHINE, STEAM, TARGET_FPS as FPS, clamp01, flat };
