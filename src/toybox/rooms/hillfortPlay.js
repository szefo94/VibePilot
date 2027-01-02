/**
 * What happens at the chestnut fort, apart from the stage flow (hillfort.js) and what the Great Tortoise looks like while it fights
 * (hillfortGreat.js). The rules of the defence are numbers in sim/siege.js; here they are seen, and here the ballista drives onto things.
 *
 *   createSite()         → site
 *     siege              sim/siege.js createSiege
 *     open               false: no price tags, no smithy, no horn (before a stage and after it is lost)
 *     on                 what the ballista stands on: { what, i, price, need }: a price tag ('sling' … 'more', 'sell'), 'forge' or 'call'; or null
 *     arm()              gives the ballista its callbacks, and what it cannot drive through
 *     stepSiege(dt)      runs the siege and shows what it did → its events
 *     heard(ev)          callback for everything the rules report, also what the player has just done
 *     step(dt)           everything that is seen, in every stage and between them
 *     great              the model of the boss; until he comes he stands in front of the southern gate
 *     pads, trees        what the co-pilot and the tests ask: pads[i].tags [{ what, x, z }], more, sell
 */
import { _playHillfort } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { camera, scene } from '../../core/scene.js';
import { FIRE, GLOW, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { kids } from '../../game/kids.js';
import { rig } from '../../player/vehicles/ballista.js';
import { FOES, HORN, KINDS, POT, REACH, STEPS, TOP, TOWERS, TRAP, createSiege } from '../../sim/siege.js';
import { rangeRing } from '../rangeRing.js';
import { plateMap, plateMesh } from '../turretShop.js';
import { sway } from './hillfortLand.js';
import { crowns, shields } from './hillfortLook.js';
import { canvasTexture } from '../../world/roomKit.js';
import { boardView, boards, sheet } from './hillfortBoard.js';
import { createCrowd } from './hillfortCrowd.js';
import { BOARD, FORGE, FORT, HORN_PLATE, NODES, PADS, ROADS, TAG, TREES } from './hillfortMap.js';
import * as M from './hillfortModels.js';
import { stepOrchard } from './hillfortOrchard.js';
import { chipsOf, reachMap, stripMap, tagMap } from './hillfortSigns.js';
import { rnd } from './spaceKit.js';

const F = groundLevel, TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();
const GOLD = [1, 0.8, 0.34], LEAFY = [0.86, 0.5, 0.16], DUST = [0.66, 0.53, 0.36], MIST = [0.7, 0.9, 1], STEEL = [0.85, 0.9, 0.96], SMOKE = [0.66, 0.64, 0.62], PITCH = [1, 0.55, 0.16], WASP = [1, 0.78, 0.2], RUNE = [0.5, 0.85, 1];
const CARD = 180, NEAR = 560, SEEN = 1500, DWELL = 32, SELLS = 95, CALLS = 45, MORE = 0x4c9a58, GREY = 0x8a8a86, BLOOD = 0xc8392c;
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from)));
const from = (o, x = rig.t.x, z = rig.t.z) => Math.hypot(o.x - x, o.z - z), hex = c => `#${c.toString(16).padStart(6, '0')}`, quiet = m => { m.userData.noHit = true; m.castShadow = false; return m; };
const lit = (color, o = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o }), onFloor = { polygonOffset: true, polygonOffsetFactor: -7 };
const disc = (r0, r1, color, opacity = 0.9) => { const m = quiet(new THREE.Mesh(new THREE.RingGeometry(r0, r1, 44).rotateX(-Math.PI / 2), lit(color, { opacity, ...onFloor }))); m.renderOrder = 4; return m; };
export function dust(x, z, n = 8, v = 40, color = DUST) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU); emit(PUFF, x + Math.sin(a) * 6, F + 5, z + Math.cos(a) * 6, { vx: Math.sin(a) * v * rnd(0.4, 1), vy: rnd(6, 26), vz: Math.cos(a) * v * rnd(0.4, 1), drag: 1.6, life: rnd(0.6, 1.2), s0: 4, s1: 15, color, a: 0.5 }); } }

// --- What lies on the ground ---------------------------------------------------------------------------------------------------------------
/** A plate that shows its picture as it is painted, in any light: what is written on it has to be read. `can`: dimmed when one cannot pay for it. */
const signMesh = map => { const m = plateMesh(map); map.colorSpace = THREE.NoColorSpace; m.material.dispose(); m.material = new THREE.MeshBasicMaterial({ map, color: 0xe6e0d4, transparent: true, fog: false, polygonOffset: true, polygonOffsetFactor: -4 }); return m; };
const affordable = (m, can) => { m.material.color.setHex(can ? 0xe6e0d4 : 0x9c978e); m.material.opacity = can ? 1 : 0.78; };
const MORE_ICON = (c, m) => { c.beginPath(); c.moveTo(m, 36); c.lineTo(m + 50, 92); c.lineTo(m + 20, 92); c.lineTo(m + 20, 132); c.lineTo(m - 20, 132); c.lineTo(m - 20, 92); c.lineTo(m - 50, 92); c.fill(); };
const tintOf = what => (what === 'more' ? MORE : what === 'sell' ? GREY : what === 'forge' ? 0xc06a24 : M.TINT[what]);
function makePad(p, i, maps) {
    const tag = (what, a, map, far = TAG.out) => { const m = signMesh(map); m.position.set(p.x + Math.sin(a) * far, F + 2.6, p.z + Math.cos(a) * far); m.visible = false; scene.add(m); return { what, mesh: m, dwell: 0, x: m.position.x, z: m.position.z, size: 0 }; };
    const out = Math.atan2(p.x, p.z), circle = rangeRing(0xffffff); circle.position.set(p.x, F + 3.2, p.z); scene.add(circle);
    const strip = signMesh(maps.sell); strip.geometry = new THREE.PlaneGeometry(1, 148 / 384).rotateX(-Math.PI / 2); strip.visible = false; scene.add(strip);
    return { i, p, tags: KINDS.map((k, n) => tag(k, out + Math.PI + n * TAU / 5, maps.of(k, 1))), more: [2, 3].map(() => tag('more', out + Math.PI / 2, maps.sell)), sell: tag('sell', out - Math.PI / 2, maps.sell), strip, circle, model: null, kind: null, level: 0, kick: 0, grow: 1 };
}
/** Small arrows that run along the roads the next wave takes; the eagles' way is blue and in the air. */
function makeArrows() {
    const MOST = 360, STEP = 190, shape = new THREE.Shape(); [[-9, -7], [0, 3], [9, -7], [9, -1], [0, 10], [-9, -1]].forEach(([x, y], i) => shape[i ? 'lineTo' : 'moveTo'](x, y));
    const mesh = quiet(new THREE.InstancedMesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), lit(0xffffff, { opacity: 0.9, ...onFloor }), MOST)); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.count = 0; scene.add(mesh); const at = {};
    return (ways, t) => {
        mesh.visible = ways.length > 0; if (!mesh.visible) return; let n = 0; const seen = new Set(), sky = ways.includes('sky'); for (const way of ways) for (let node = way; ROADS.out[node][0]; node = ROADS.out[node][0].to) seen.add(ROADS.out[node][0]);
        mesh.material.opacity = 0.7 + 0.2 * Math.sin(t * 0.09);
        for (const e of seen) { const air = sky && e.from === 'sky'; for (let s = (t * 1.9) % STEP; s < e.len && n < MOST; s += STEP) { ROADS.at(e, s, at); mesh.setMatrixAt(n, _m.compose(_v.set(at.x, F + (air ? 60 : 3.4), at.z), _q.setFromAxisAngle(UP, at.yaw), _s.setScalar((air ? 2.8 : 2.4) * Math.min(1, s / 60, (e.len - s) / 60)))); mesh.setColorAt(n++, _c.setHex(air ? 0x3f9ae8 : 0xe0342a)); } }
        mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
}
/** How much is left of whoever has been hit: small bars that face the camera. */
function makeBars() {
    const MOST = 140, mesh = quiet(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), lit(0xffffff, { depthTest: false, fog: false }), MOST * 2)); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.count = 0; scene.add(mesh);
    return (foes, high) => {
        let n = 0; const side = _s.set(1, 0, 0).applyQuaternion(camera.quaternion), sx = side.x, sz = side.z; const bar = (x, y, z, w, k, color) => { mesh.setMatrixAt(n, _m.compose(_v.set(x, y, z), camera.quaternion, _s.set(w + 2, 5.4, 1))); mesh.setColorAt(n++, _c.setHex(0x241c16)); mesh.setMatrixAt(n, _m.compose(_v.set(x - sx * w * (1 - k) / 2, y, z - sz * w * (1 - k) / 2), camera.quaternion, _s.set(Math.max(0.01, w * k), 3.2, 1))); mesh.setColorAt(n++, _c.setHex(color)); };
        for (const f of foes) { if (f.hp >= f.maxHp || f.kind === 'great' || n > MOST * 2 - 2) continue; const k = f.hp / f.maxHp; bar(f.x, F + high(f) + 8, f.z, 16 + f.r, k, k > 0.5 ? 0xe8503a : 0xf0a03a); }
        mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
}
/** What flies: { mesh, from, to, time, up, done, spin }. Meshes of a kind are used again. */
function makeShots() {
    const flying = [], spare = {}, make = { nut: M.nutlet, husk: M.husk, wasps: M.wasps, stone: M.stone, bolt: M.bolt, pot: M.pot, apple: () => M.apple(Math.floor(rnd(0, 3))) };
    return {
        fire(kind, a, b, { time = 16, up = 0, done = null, spin = 0.2, scale = 1, lies = 0 } = {}) { const m = spare[kind]?.pop() ?? quiet(make[kind]()); m.visible = true; m.scale.setScalar(scale); m.position.set(...a); m.rotation.set(0, Math.atan2(b[0] - a[0], b[2] - a[2]), 0); scene.add(m); flying.push({ kind, m, a, b, time, up, done, spin, lies, scale, t: 0 }); },
        step(dt) {
            for (let i = flying.length - 1; i >= 0; i--) {
                const o = flying[i]; o.t += dt; const k = Math.min(1, o.t / o.time), { m, a, b } = o;
                if (o.t < o.time) { m.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + o.up * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k); if (o.kind === 'bolt') { m.rotation.x = o.up ? -0.5 * (1 - 2 * k) : 0; } else if (o.kind !== 'wasps') m.rotation.x += o.spin * dt; if (o.kind === 'pot') emit(FIRE, m.position.x, m.position.y + 6, m.position.z, { life: 0.3, s0: 6, s1: 2, color: PITCH, a: 0.9 }); continue; }
                if (o.done) { o.done(); o.done = null; } const left = o.time + o.lies - o.t; if (left > 0) { m.position.set(...b); m.scale.setScalar(o.scale * Math.min(1, left / 30)); continue; }
                flying.splice(i, 1); scene.remove(m); (spare[o.kind] ??= []).push(m);
            }
        },
    };
}

export function createSite() {
    const siege = createSiege({ roads: ROADS, pads: PADS, traps: TREES.map(o => ({ x: o.x, z: o.z, at: o.at })), ease: kids() ? 0.62 : 1 }), lost = [];
    const paint = (what, price, icon = what) => plateMap(icon, price, { coin: M.acornCoin, icons: M.TAG_ICONS, tint: hex(tintOf(what)) }), maps = { sell: paint('sell', '+70%') }, kept = new Map(), once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };
    /** The price tag of a tower at a level: what it is, what it costs, and under it the signs of what it will do. */
    maps.of = (kind, level) => once(`${kind}/${level}`, () => tagMap({ icon: level > 1 ? MORE_ICON : M.TAG_ICONS[kind], tint: hex(level > 1 ? MORE : M.TINT[kind]), price: String(level > 1 ? STEPS[level].cost : TOWERS[kind].cost), chips: chipsOf(sheet(kind), level), coin: M.acornCoin }));
    maps.strip = (kind, level) => once(`strip ${kind}/${level}`, () => stripMap(chipsOf(sheet(kind), level), hex(M.TINT[kind]))); maps.reach = (kind, level) => once(`reach ${kind}/${level}`, () => reachMap(chipsOf(sheet(kind), level)[0][1], hex(M.TINT[kind])));
    const wear = (mesh, map) => { if (mesh.material.map !== map) { map.colorSpace = THREE.NoColorSpace; mesh.material.map = map; } }, crowd = createCrowd(scene), edge = signMesh(maps.reach('sling', 1)); edge.scale.setScalar(34); edge.visible = false; scene.add(edge);
    const pads = PADS.map((p, i) => makePad(p, i, maps)), arrows = makeArrows(), bars = makeBars(), shots = makeShots(), great = M.greatTortoise(); great.root.position.set(NODES.gate[0], F, NODES.gate[1] - 150); scene.add(great.root);
    const plate = (o, map) => { const m = plateMesh(map); m.position.set(o.x, F + 2.6, o.z); m.scale.setScalar(o.r); scene.add(m); return { ...o, mesh: m, dwell: 0, left: true }; };
    const forgeMaps = [60, 110].map(n => paint('forge', n)), forge = plate(FORGE, forgeMaps[0]), horn = plate(HORN_PLATE, plateMap('call', '+ 1/s', { coin: M.acornCoin, tint: hex(BLOOD), icons: { call(c, m) { c.lineWidth = 15; c.beginPath(); c.moveTo(m - 46, 124); c.quadraticCurveTo(m + 10, 118, m + 14, 64); c.stroke(); c.beginPath(); c.moveTo(m - 2, 66); c.lineTo(m + 30, 66); c.lineTo(m + 52, 34); c.lineTo(m - 20, 40); c.fill(); } } }));
    const sign = plate(BOARD, canvasTexture(256, 256, (c, w) => { const m = w / 2; c.fillStyle = '#fbf3df'; c.beginPath(); c.arc(m, m, m - 2, 0, TAU); c.fill(); c.lineWidth = 20; c.strokeStyle = c.fillStyle = '#8a5a2a'; c.beginPath(); c.arc(m, m, m - 13, 0, TAU); c.stroke(); c.textAlign = 'center'; c.font = `800 ${190}px Georgia, serif`; c.fillText('?', m, 194); })), page = boards();
    const trees = TREES.map((o, i) => { const net = M.appleNet(), sign = disc(3, 11, 0xd8281e, 1), eye = disc(0, 4.4, 0xfff2dc, 1), mark = disc(TRAP.r - 3, TRAP.r, 0xd8502a, 0.5), board = quiet(new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 2.6, 28), new THREE.MeshStandardMaterial({ color: 0xf2e2bc, roughness: 0.8 }))), face = new THREE.Group(); board.rotation.x = Math.PI / 2; sign.rotation.x = eye.rotation.x = Math.PI / 2; sign.position.z = 1.6; eye.position.z = 1.7; face.add(board, sign, eye); face.position.set(o.x, F + 46, o.z); net.root.position.set(o.at.x, F + 78, o.at.z); mark.position.set(o.at.x, F + 3.2, o.at.z); scene.add(net.root, face, mark); return { ...o, i, net, face, mark, sign, grow: 1, swing: 0 }; });
    const foes = new Map(), waiting = [], fires = new Map(), stones = new Map(), huts = Array.from({ length: 5 }, (_, i) => { const a = FORT.gate * Math.PI / 180 + Math.PI / 5 + i * TAU / 5; return [Math.sin(a) * 47 * FORT.size, Math.cos(a) * 47 * FORT.size]; });
    let t = 0, queued = '', hush = 0;
    /** Where the camera looks, on the ground. */
    const ahead = () => { camera.getWorldDirection(_v); return Math.atan2(_v.x, _v.z); };

    const blocks = () => { rig.blocks.length = 0; rig.blocks.push(...siege.towers.filter(o => o.level).map(o => ({ x: o.x, z: o.z, r: TAG.solid }))); if (site.block) rig.blocks.push(site.block); };
    const now = (kind, every = 0) => { if (every && t < hush) return; hush = t + every; _playHillfort(kind); };

    /** A tag turns to the camera, and the lower the camera is, the more it tips up towards it: it is to be read from right behind the bow as well. */
    function lean(m, much, r) { const d = _v.copy(camera.position).sub(m.position), tip = much * Math.max(0, Math.PI / 2 - Math.atan2(d.y, Math.hypot(d.x, d.z))) * 0.72; m.rotation.set(tip, ahead() + Math.PI, 0, 'YXZ'); m.position.y = F + 2.6 + Math.sin(tip) * r; }
    // --- What the ballista drives onto
    function shop(dt) {
        site.on = null; const open = site.open && !siege.lost;
        for (const v of pads) {
            const o = siege.towers[v.i], offers = open ? siege.offers(v.i) : [], near = from(v.p) < NEAR, seen = near || from(v.p) < SEEN;
            for (const tag of [...v.tags, ...v.more, v.sell]) {
                const sells = tag.what === 'sell', shown = seen && offers.includes(tag.what) && (tag.what !== 'more' || v.more.indexOf(tag) === o.level - 1) && (!sells || near), price = shown ? siege.price(tag.what, v.i) : 0, can = siege.acorns >= price, on = shown && from(tag) < TAG.r - 4, need = sells ? SELLS : DWELL;
                if (shown && tag.what === 'more') wear(tag.mesh, maps.of(o.kind, o.level + 1)); tag.size += ((shown ? (near ? 1 : 0.72) * (sells ? 0.6 : 1) : 0) - tag.size) * Math.min(1, 0.16 * dt); tag.mesh.visible = tag.size > 0.05; if (!tag.mesh.visible) { tag.dwell = 0; continue; }
                tag.dwell = on && can && !tag.used ? tag.dwell + dt : 0; if (!on) tag.used = false; if (on && !tag.used) site.on = { i: v.i, what: tag.what, price, need: Math.max(0, price - siege.acorns) };
                lean(tag.mesh, near && !on ? 1 : 0, TAG.r * tag.size); tag.mesh.scale.setScalar(TAG.r * tag.size * (on && can ? 1.2 - 0.3 * tag.dwell / need : 1)); affordable(tag.mesh, can);
                if (tag.dwell >= need) { const got = siege.buy(v.i, tag.what); for (const q of [...v.tags, ...v.more, v.sell]) { q.dwell = 0; q.used = true; } if (got.ok) { site.bought?.(got); blocks(); } }
            }
        }
        for (const [o, what, price, need] of [[forge, 'forge', siege.forgeCost, DWELL], [horn, 'call', 0, CALLS]]) {
            const works = open && (what === 'forge' ? price > 0 : siege.wave < siege.waves.length && !siege.coming && siege.wait > 90), can = works && siege.acorns >= price, on = open && from(o) < o.r + 4; if (!on) o.left = true; o.dwell = on && o.left && can ? o.dwell + dt : 0;
            o.mesh.rotation.y = rig.t.heading + Math.PI; o.mesh.scale.setScalar(o.r * (on && can ? 1.2 - 0.3 * o.dwell / need : 1)); o.mesh.material.opacity = can ? 1 : 0.42; if (what === 'forge') { o.mesh.visible = price > 0; const map = forgeMaps[siege.bow - 1]; if (map && o.mesh.material.map !== map) o.mesh.material.map = o.mesh.material.emissiveMap = map; }
            if (on && works && o.left) site.on = { i: -1, what, price, need: Math.max(0, price - siege.acorns) };
            if (o.dwell >= need) { o.dwell = 0; o.left = false; if (what === 'forge') { if (siege.forge()) site.forged?.(siege.bow); } else siege.call(); }
        }
    }

    /** The card of the tower the ballista is at, or the whole table at the notice board. */
    let beside = null; const view = { eye: new THREE.Vector3(), at: new THREE.Vector3(), fov: 75 }; if (!document.getElementById('spyglass')) document.body.append(Object.assign(document.createElement('div'), { id: 'spyglass' }));
    function read() {
        const at = site.open && !siege.lost && from(BOARD) < BOARD.r + 8; siege.reading = at; rig.look = at ? boardView(camera, view) : null; document.body.classList.toggle('at-board', at); sign.mesh.rotation.y = rig.t.heading + Math.PI; sign.mesh.scale.setScalar(BOARD.r * (at ? 1.12 : 1));
        const pad = site.open && !at ? pads.find(v => from(v.p) < CARD) : null; if (!pad) { beside = null; page.card(site.open && !at && siege.forgeCost && from(FORGE) < FORGE.r + 26 ? 'bow' : null, siege.bow); return; }
        const o = siege.towers[pad.i]; if (o.level) { beside = null; page.card(o.kind, o.level); return; }
        const near = pad.tags.reduce((a, b) => (from(b) < from(a) ? b : a)); if (!beside || !pad.tags.includes(beside) || from(near) < from(beside) - 9) beside = near; page.card(beside.what, 0);
    }

    // --- What the rules did
    const top = (v, o) => { const [, my, mz] = v.model.muzzle, s = Math.sin(o.yaw), c = Math.cos(o.yaw); return [o.x + s * mz, F + my, o.z + c * mz]; }, high = f => foes.get(f.id)?.high ?? 40, body = f => F + (FOES[f.kind].flies ? 92 : f.kind === 'great' ? 50 : Math.min(26, high(f) * 0.5));
    const seen = {
        shot({ tower: o, kind, x, z, foe, level }) {
            const v = pads[o.i]; if (!v.model) return; v.kick = 1; const a = top(v, o);
            if (kind === 'sling') { shots.fire('nut', a, [x, body(foe), z], { time: 9, scale: 0.9 + 0.25 * level, done: () => emit(SPARK, x, body(foe), z, { vy: 20, life: 0.3, s0: 4, s1: 1, color: GOLD }) }); now('sling', 5); }
            if (kind === 'husk') { shots.fire('husk', a, [x, F + 8, z], { time: 20, up: 44, scale: 0.9 + 0.25 * level, done: () => { dust(x, z, 7, 60, LEAFY); now('thud', 4); } }); now('throw', 8); }
            if (kind === 'hive') { shots.fire('wasps', a, [x, body(foe) + 8, z], { time: 22, up: 16, scale: 1.1 + 0.3 * level }); now('buzz', 20); }
            if (kind === 'ring') { const r = siege.reach(kind, level); for (let i = 0; i < 2; i++) { const b = rnd(0, TAU), d = r * Math.sqrt(rnd(0.04, 1)); emit(PUFF, o.x + Math.sin(b) * d, F + 7, o.z + Math.cos(b) * d, { vx: rnd(-8, 8), vy: 3, vz: rnd(-8, 8), life: 1.8, s0: 12, s1: 34, color: MIST, a: 0.17 }); } }
        },
        bolt({ x, z, yaw, far, hit }) { const s = Math.sin(yaw), c = Math.cos(yaw), d = Math.min(REACH, far); shots.fire('bolt', [x + s * 14, F + 30, z + c * 14], [x + s * d, F + (hit ? 20 : 8), z + c * d], { time: Math.max(3, d / 30), scale: 0.9 + 0.12 * siege.bow, lies: hit ? 0 : 50, done: () => { if (hit) { for (let i = 0; i < 6; i++) emit(SPARK, x + s * d, F + 22, z + c * d, { vx: rnd(-60, 60), vy: rnd(0, 60), vz: rnd(-60, 60), g: 90, life: 0.4, s0: 3, s1: 1, color: STEEL }); now('clank', 4); } else dust(x + s * d, z + c * d, 3, 20); } }); },
        pot({ x, z }) { for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), d = POT.r * Math.sqrt(rnd(0, 1)); emit(FIRE, x + Math.sin(a) * d, F + 6, z + Math.cos(a) * d, { vx: Math.sin(a) * 20, vy: rnd(20, 70), vz: Math.cos(a) * 20, drag: 1, life: rnd(0.5, 1), s0: 9, s1: 22, color: PITCH, a: 0.95 }); } addShake(0.2); now('blaze'); },
        horn({ x, z, n }) { for (let i = 0; i < 3; i++) site.pulse(x, z, 0xf0b840, HORN.r, i * 9); for (const o of siege.towers) if (o.blown > 0) sparkle(_v.set(o.x, F + 44, o.z), GOLD, 12); site.blew?.(n); },
        trap({ trap }) { const o = trees[trap.i]; o.grow = 0; o.net.root.visible = false; sparkle(_v.set(trap.x, F + 46, trap.z), LEAFY, 14); for (let i = 0; i < 17; i++) { const a = i * 2.4, d = TRAP.r * 0.85 * Math.sqrt((i + 0.5) / 17); shots.fire('apple', [trap.at.x + Math.sin(a) * 12, F + 70 + (i % 5) * 7, trap.at.z + Math.cos(a) * 12], [trap.at.x + Math.sin(a) * d, F + 7, trap.at.z + Math.cos(a) * d], { time: 14 + (i % 6) * 3, lies: 90 + i * 4, done: () => { dust(trap.at.x + Math.sin(a) * d, trap.at.z + Math.cos(a) * d, 2, 26); if (i % 4 === 0) { now('thud', 2); addShake(0.18); } } }); } now('snap'); },
        ripe({ trap }) { trees[trap.i].net.root.visible = true; },
        fall({ foe, lucky }) { const y = body(foe); for (let i = 0; i < 9; i++) emit(SPARK, foe.x, y, foe.z, { vx: rnd(-70, 70), vy: rnd(10, 90), vz: rnd(-70, 70), g: 140, life: 0.7, s0: 3.6, s1: 1.4, color: i % 3 ? STEEL : GOLD }); dust(foe.x, foe.z, 4, 30); const m = foes.get(foe.id); if (m && foe.kind !== 'great') { m.dying = 40; lost.push(m); foes.delete(foe.id); } if (lucky) sparkle(_v.set(foe.x, y + 16, foe.z), GOLD, 6); now('fall', 5); },
        leak({ foe }) { addShake(0.5); for (let i = 0; i < 16; i++) emit(PUFF, foe.x + rnd(-20, 20), F + 20, foe.z + rnd(-20, 20), { vy: rnd(10, 50), life: 1.3, s0: 8, s1: 28, color: SMOKE, a: 0.5 }); now('alarm'); },
        aims({ foe }) { emit(GLOW, foe.x, F + 60, foe.z, { life: 1, s0: 10, s1: 26, color: PITCH, a: 0.7 }); now('creak'); }, throws() { now('throw'); },
        lands({ x, z, hit }) { dust(x, z, 12, 80); addShake(hit ? 0.7 : 0.25); now('thud'); if (hit) site.hit?.(); }, out({ tower: o }) { dust(o.x, o.z, 10, 50, SMOKE); site.silenced?.(o); },
        build({ tower: o }) { sparkle(_v.set(o.x, F + 40, o.z), GOLD, 26); dust(o.x, o.z, 8, 50); now('build'); }, sold({ tower: o }) { dust(o.x, o.z, 12, 60); sparkle(_v.set(o.x, F + 20, o.z), GOLD, 16); now('coins'); blocks(); }, forged() { sparkle(_v.set(rig.t.x, F + 40, rig.t.z), PITCH, 30); now('forge'); },
        called() { now('carnyx'); }, wave() { now('march'); },
    };
    const pulses = []; const ripple = Array.from({ length: 5 }, () => { const m = disc(0.94, 1, 0xffffff, 0.9); m.visible = false; scene.add(m); return m; });

    function show(dt) {
        let rim = false; crowd.begin();
        for (const v of pads) {
            const o = siege.towers[v.i]; if (v.kind !== o.kind) { if (v.model) v.model = null; v.kind = o.kind; v.level = 0; v.model = o.kind ? M.tower(o.kind) : null; if (v.model) { v.model.root.position.set(o.x, F, o.z); v.model.head.rotation.y = o.yaw || Math.atan2(-o.x, -o.z);} }
            const on = site.on?.i === v.i && site.on.what !== 'sell' ? site.on : null, what = on && on.what !== 'more' ? on.what : o.kind, level = on ? o.level + 1 : o.level, near = from(v.p) < CARD;
            if (!what || !(on || near || site.rings)) v.circle.reach(0); else { v.circle.material.color.setHex(M.TINT[what]); const far = siege.reach(what, Math.min(TOP, level)), a = ahead(); v.circle.reach(far).strong(!!on || near); if (on || near) { rim = true; wear(edge, maps.reach(what, Math.min(TOP, level))); edge.position.set(o.x + Math.sin(a) * far, F, o.z + Math.cos(a) * far); lean(edge, 1, 34); } }
            v.strip.visible = !!o.level && site.open && from(v.p) < SEEN; if (v.strip.visible) { const a = ahead(); wear(v.strip, maps.strip(o.kind, o.level)); v.strip.position.set(o.x - Math.sin(a) * 50, F, o.z - Math.cos(a) * 50); lean(v.strip, 1, 20); v.strip.scale.setScalar(104); v.strip.material.opacity = o.out > 0 ? 0.35 : 1; }
            if (!v.model) continue; if (v.level !== o.level) { v.model.level(v.level = o.level); v.grow = 0; } v.grow = Math.min(1, v.grow + 0.05 * dt); const size = 0.94 + 0.08 * o.level; v.model.root.scale.setScalar(size * (v.grow < 1 ? 1 + 0.35 * Math.sin(v.grow * 9) * (1 - v.grow) : 1));
            v.kick = Math.max(0, v.kick - (o.kind === 'husk' ? 0.022 : 0.05) * dt); if (v.model.turns) v.model.head.rotation.y = turn(v.model.head.rotation.y, o.yaw || v.model.head.rotation.y, 0.2 * dt); v.model.pose(o.out > 0 ? 0 : v.kick, o.out > 0 ? 0 : t); v.model.root.rotation.z += ((o.out > 0 ? 0.16 : 0) - v.model.root.rotation.z) * Math.min(1, 0.12 * dt);
            if (o.out > 0 && Math.random() < 0.12 * dt) emit(PUFF, o.x + rnd(-10, 10), F + 40, o.z + rnd(-10, 10), { vy: 20, life: 1.1, s0: 4, s1: 15, color: SMOKE, a: 0.5 }); if (o.blown > 0 && Math.random() < 0.14 * dt) emit(GLOW, o.x + rnd(-16, 16), F + rnd(10, 50), o.z + rnd(-16, 16), { vy: 22, life: 0.6, s0: 4, s1: 1, color: GOLD, a: 0.9 });
            crowd.add(v.model.root);
        }
        edge.visible = rim; const there = new Set(); for (const f of siege.foes) { there.add(f.id); if (f.kind === 'great') continue; let m = foes.get(f.id); if (!m) { m = M.foeModel(f.kind); m.walk = rnd(0, 6); m.y = m.body.position.y; foes.set(f.id, m); m.root.position.set(f.x, F, f.z); m.root.rotation.y = f.yaw; } pose(m, f, dt); crowd.add(m.root); }
        for (const [id] of foes) if (!there.has(id)) foes.delete(id);
        for (let i = lost.length - 1; i >= 0; i--) { const m = lost[i]; m.dying -= dt; const k = 1 - m.dying / 40; m.root.rotation.x = -1.5 * Math.min(1, k * 2.2); m.root.position.y = F + (k > 0.6 ? -40 * (k - 0.6) : 0) - (m.lift > 50 ? 80 * k : 0); if (m.dying <= 0) lost.splice(i, 1); else crowd.add(m.root); }
        bars(siege.foes, high);
        for (const p of siege.fires) if (Math.random() < 0.9 * dt) { const a = rnd(0, TAU), d = p.r * Math.sqrt(rnd(0, 1)); emit(FIRE, p.x + Math.sin(a) * d, F + 3, p.z + Math.cos(a) * d, { vy: rnd(16, 40), life: 0.7, s0: 8, s1: 3, color: PITCH, a: 0.85 }); if (!fires.has(p.id)) { const m = disc(0, p.r, 0x2a1a10, 0.5); m.position.set(p.x, F + 2.9, p.z); scene.add(m); fires.set(p.id, m); } }
        for (const [id, m] of fires) { const p = siege.fires.find(o => o.id === id); if (p) m.material.opacity = 0.55 * Math.min(1, p.t / 40); else { scene.remove(m); m.geometry.dispose(); m.material.dispose(); fires.delete(id); } }
        for (const q of siege.stones) { let m = stones.get(q.id); if (!m) { m = { stone: quiet(M.stone()), ring: disc(0.9, 1, 0xff4030, 0.95), fill: disc(0, 1, 0xff4030, 0.22) }; if (q.kind === 'great') m.stone.scale.setScalar(1.5); m.ring.position.set(q.x, F + 4, q.z); m.fill.position.set(q.x, F + 3.9, q.z); m.ring.scale.setScalar(44); scene.add(m.stone, m.ring, m.fill); stones.set(q.id, m); } const k = 1 - q.t / q.time; m.stone.position.set(q.x0 + (q.x - q.x0) * k, F + 46 * (1 - k) + 6 + 130 * 4 * k * (1 - k), q.z0 + (q.z - q.z0) * k); m.stone.rotation.x += 0.16 * dt; m.fill.scale.setScalar(Math.max(0.01, 44 * k)); }
        for (const [id, m] of stones) if (!siege.stones.some(q => q.id === id)) { scene.remove(m.stone, m.ring, m.fill); stones.delete(id); }
        // Before a wave: arrows along its roads, and one of each kind waiting where they will come in
        const soon = site.open && !siege.coming && siege.next.length > 0 && !siege.lost && siege.wait < 20.1 * 60, ways = soon ? siege.next : []; arrows(ways, t); const key = soon ? `${siege.n}/${siege.wave}` : '';
        if (key !== queued) { queued = key; waiting.length = 0; const kinds = {}; if (soon) for (const [, way, kind] of siege.waves[siege.wave].list) if (kind !== 'great') (kinds[way] ??= new Set()).add(kind); for (const [way, set] of Object.entries(kinds)) { const e = ROADS.out[way][0], q = ROADS.at(e, 0, {}); let back = 26; for (const kind of set) { const m = M.foeModel(kind); back += FOES[kind].r; m.root.position.set(q.x - Math.sin(q.yaw) * back, F, q.z - Math.cos(q.yaw) * back); back += FOES[kind].r + 12; m.root.rotation.y = q.yaw; m.y = m.body.position.y; m.walk = back; waiting.push(m); } } }
        waiting.forEach((m, i) => { m.body.position.y = m.y + Math.abs(Math.sin(t * 0.08 + i * 2)) * 3; m.pose?.(t, { aims: 0, throws: 0 }); crowd.add(m.root); }); crowd.end();
        for (const o of trees) { const q = siege.traps[o.i], ripe = q.wait <= 0; o.swing += dt; if (ripe) o.net.root.visible = true; o.grow = Math.min(1, o.grow + 0.03 * dt); if (ripe && o.net.root.visible) { o.net.root.scale.setScalar(0.4 + 0.6 * o.grow); o.net.root.rotation.z = 0.05 * Math.sin(o.swing * 0.03 + o.i); } o.mark.visible = ripe && site.open; o.mark.material.opacity = 0.3 + 0.15 * Math.sin(t * 0.08); o.sign.material.color.setHex(ripe ? 0xe0281e : 0x8a8078); o.face.rotation.y = turn(o.face.rotation.y, Math.atan2(rig.t.x - o.x, rig.t.z - o.z), 0.08 * dt); o.face.scale.setScalar(ripe ? 1 + 0.07 * Math.sin(t * 0.12) : 0.86); }
        // The village: its shields, the smoke of its hearths, darker when it has been hurt
        const left = Math.ceil(siege.health / siege.maxHealth * shields.length); shields.forEach((m, i) => { const up = i < left; if (m.userData.up === undefined) { m.userData.up = true; m.userData.y = m.position.y; } if (m.userData.up && !up) dust(m.position.x * FORT.size, m.position.z * FORT.size, 6, 30); m.userData.up = up; m.position.y += ((up ? m.userData.y : F + 3) - m.position.y) * Math.min(1, 0.1 * dt); });
        if (Math.random() < 0.1 * dt) { const [x, z] = huts[Math.floor(rnd(0, 5))]; emit(PUFF, x, F + 60 * FORT.size, z, { vx: 5, vy: 26, life: 3, s0: 6, s1: 32, color: siege.health < 40 ? [0.3, 0.28, 0.27] : [0.86, 0.84, 0.8], a: 0.32 }); } if (Math.random() < 0.3 * dt) { const a = FORT.gate * Math.PI / 180; emit(FIRE, Math.sin(a) * 24 * FORT.size + rnd(-4, 4), F + 9, Math.cos(a) * 24 * FORT.size + rnd(-4, 4), { vy: 42, life: 0.5, s0: 8, s1: 1.5, color: PITCH, a: 0.9 }); }
        for (let i = pulses.length - 1; i >= 0; i--) if ((pulses[i].t += dt) > 34) pulses.splice(i, 1); ripple.forEach((m, i) => { const q = pulses[i], k = q ? Math.max(0, q.t) / 34 : 0; m.visible = !!q && q.t > 0; if (m.visible) { m.position.set(q.x, F + 4.4, q.z); m.scale.setScalar(20 + (q.r - 20) * (1 - (1 - k) ** 2)); m.material.color.setHex(q.color); m.material.opacity = 0.85 * (1 - k); } });
        // The leaves of an apple tree between the eye and the ballista: one sees through them
        for (const c of crowns) { const ax = camera.position.x, az = camera.position.z, dx = rig.t.x - ax, dz = rig.t.z - az, k = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.z - az) * dz) / (dx * dx + dz * dz || 1))), hides = Math.hypot(ax + dx * k - c.x, az + dz * k - c.z) < 130; c.mesh.material.opacity += ((hides ? 0.16 : 1) - c.mesh.material.opacity) * Math.min(1, 0.1 * dt); c.mesh.material.alphaTest = 0.45 * c.mesh.material.opacity; c.mesh.material.depthWrite = c.mesh.material.opacity > 0.9; }
        // Leaves that fall
        if (Math.random() < 0.12 * dt) { const a = rnd(0, TAU), d = rnd(40, 480); emit(PUFF, rig.t.x + Math.sin(a) * d, F + rnd(120, 220), rig.t.z + Math.cos(a) * d, { vx: rnd(8, 24), vy: rnd(-40, -24), vz: rnd(-10, 10), life: 4.5, s0: 3.4, s1: 3, color: [rnd(0.7, 0.95), rnd(0.36, 0.6), 0.14], a: 0.9 }); }
    }
    function pose(m, f, dt) {
        const k = FOES[f.kind], still = f.stun > 0 || f.aims > 0, pace = still ? 0 : (f.slow > 0 ? f.pace : 1) * (f.quick > 0 ? 1.2 : 1); m.walk += (0.05 + k.speed * 0.085) * pace * dt; const s = Math.sin(m.walk), v = k.speed * pace; m.root.position.set(f.x, F, f.z); m.root.rotation.y = turn(m.root.rotation.y, f.yaw, 0.14 * dt);
        m.legs.forEach((g, i) => { g.rotation.x = (i % 2 ? -0.6 : 0.6) * (i > 1 && i % 4 > 1 ? -s : s); }); m.body.position.y = m.y + (k.flies ? 5 * Math.sin(m.walk * 0.7) : m.rolls.length ? 0.5 * Math.abs(s) : 2.2 * Math.abs(s)); m.body.rotation.z = f.stun > 0 ? 0.16 * Math.sin(t * 0.3) : m.rolls.length ? 0.01 * s : 0.05 * s; m.body.rotation.y = f.stun > 0 ? 0.3 * Math.sin(t * 0.2) : 0; for (const w of m.rolls) w.rotation.x += v / w.r * dt; m.pose?.(t, f);
        if (f.venom > 0 && Math.random() < 0.16 * dt) emit(SPARK, f.x + rnd(-10, 10), body(f) + rnd(0, 18), f.z + rnd(-10, 10), { vx: rnd(-30, 30), vy: rnd(-20, 30), vz: rnd(-30, 30), life: 0.4, s0: 3, s1: 2, color: WASP }); if (f.slow > 0 && Math.random() < 0.08 * dt) emit(GLOW, f.x + rnd(-8, 8), F + 10, f.z + rnd(-8, 8), { vy: 12, life: 0.6, s0: 3, s1: 1, color: RUNE, a: 0.8 }); if (!k.flies && v > 1 && Math.random() < 0.03 * dt) emit(PUFF, f.x, F + 3, f.z, { vy: 6, life: 0.7, s0: 3, s1: 9, color: DUST, a: 0.3 });
    }
    /** What the bow may snap onto; an apple net only by itself when it would catch somebody. */
    function targets() {
        const list = siege.foes.filter(f => f.hp > 0).map(f => ({ x: f.x, z: f.z, r: f.r, foe: f })); for (const q of siege.traps) if (q.wait <= 0) { const n = siege.foes.filter(f => !FOES[f.kind].flies && Math.hypot(f.x - q.at.x, f.z - q.at.z) < TRAP.r * 0.8).reduce((a, f) => a + (f.maxHp > 300 ? 3 : 1), 0); list.push({ x: q.x, z: q.z, r: 11, first: n >= 3, rest: n < 3, trap: q }); } return list;
    }

    const told = ev => { seen[ev.type]?.(ev); site.heard?.(ev); };
    const site = {
        siege, pads, trees, page, forge, horn, great, shots, open: false, rings: false, on: null, block: null, bought: null, forged: null, blew: null, hit: null, silenced: null, heard: null, blocks, targets,
        pulse(x, z, color, r = 100, late = 0) { pulses.push({ x, z, color, r, t: -late }); },
        arm() { rig.clear(); blocks(); rig.targets = targets; rig.onBolt = (x, z, yaw) => siege.bolt(x, z, yaw); rig.onPot = (x, z) => { const a = [rig.t.x, F + 36, rig.t.z]; shots.fire('pot', a, [x, F + 6, z], { time: 30, up: 60, done: () => siege.pot(x, z) }); }; rig.onHorn = (x, z) => siege.horn(x, z); site.open = true; },
        disarm() { rig.clear(); site.open = false; site.on = rig.look = null; page.hide(); document.body.classList.remove('at-board'); },
        /** What the player does is told between two steps of the rules: shown at once. */
        tell() { for (const ev of siege.events.splice(0)) told(ev); },
        stepSiege(dt) { site.tell(); siege.player = rig.t; const events = siege.step(dt).splice(0); for (const ev of events) told(ev); return events; },
        step(dt) { t += dt; sway.value = t * 0.03; rig.level = siege.bow; rig.jam = siege.jam; shop(dt); read(); site.tell(); show(dt); shots.step(dt); stepOrchard(dt, rig.t); },
        from: o => from(o), up: (x, y, z) => _w.set(x, F + y, z),
    };
    return site;
}
