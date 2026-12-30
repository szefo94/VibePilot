/**
 * What happens in the plush clinic, apart from the stage flow (clinic.js) and Baron Fever (clinicFever.js). The rules of the defence are
 * numbers in sim/clinic.js; here they are seen, and here Pola drives onto things.
 *
 *   createSite()         → site
 *     patients           the four plushies (PATIENTS): mode 'sick' | 'aboard' | 'clinic' | 'cheer'
 *     ward               sim/clinic.js createWard · stepWard(dt) runs it and shows what it did
 *     mode               'triage' | 'ward' | 'boss': set with to(mode). Price tags and levers work in 'ward' only; the stations stay for the boss
 *     on                 the price tag Pola stands on: { i, what, price, need }, or null · bought, flipped: callbacks of the stage
 *     stations           what stands at Baron Fever's care pads (STATIONS): flashStation(id), setStationBeam(id, 0 … 1), showStations(on)
 *     baron, block       his model, and the circle nobody drives through where he is
 *     arm(handlers)      wires Pola's CARE / PULSE / SIREN for a stage, and what she cannot drive through
 *     step(dt)           plushies, curtains, the lights on the clinic's string (as many as it has health), shots in the air
 */
import { _playClinic } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { camera, scene } from '../../core/scene.js';
import { GLOW, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { kids } from '../../game/kids.js';
import { rig } from '../../player/vehicles/ambulance.js';
import { CHARGE, GERMS, BASES, TOP, createWard } from '../../sim/clinic.js';
import { canvasTexture, tube } from '../../world/roomKit.js';
import { rangeRing } from '../rangeRing.js';
import { plateMap, plateMesh } from '../turretShop.js';
import { lights } from './clinicLook.js';
import { BED, CENTER, CLINIC, GATES, LAND, NODES, PADS, PATIENTS, PHARMACY, ROADS, STATION_LIST, TAG } from './clinicMap.js';
import * as M from './clinicModels.js';
import { WINDOW, curtains } from './clinicRoom.js';
import { rnd } from './spaceKit.js';

const F = groundLevel, TAU = Math.PI * 2, _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
const MINT_RGB = [0.35, 0.92, 0.66], BLUE_RGB = [0.38, 0.76, 1], GOLD_RGB = [1, 0.82, 0.36], PINK_RGB = [1, 0.56, 0.68], TEA_RGB = [1, 0.66, 0.3], GREY_RGB = [0.72, 0.76, 0.84], SNOW_RGB = [0.95, 0.98, 1];
const DWELL = 33, LEVER = 18, CRATE = Object.freeze({ wait: 14 * 60, holds: 25, r: 62 }), MORE_TINT = 0x4c9a58;

export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from)));
const from = (o, x = rig.t.x, z = rig.t.z) => Math.hypot(o.x - x, o.z - z), hex = c => `#${c.toString(16).padStart(6, '0')}`;
const quiet = m => { m.userData.noHit = true; m.castShadow = false; return m; };

function flatRing(r0, r1, color, opacity = 0.9) {
    const m = quiet(new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5 })));
    m.renderOrder = 2; return m;
}

/** One of Baron Fever's care pads: its prop is there from the start; ring and beam light up when it is its turn. */
function makeStationVisual(st) {
    const group = new THREE.Group(), glow = new THREE.Group(); group.position.set(st.x, F, st.z);
    const disc = quiet(new THREE.Mesh(new THREE.CircleGeometry(st.r, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }))); disc.position.y = 2.4;
    const ring = flatRing(st.r - 5, st.r, st.color, 0.95); ring.position.y = 2.8;
    const beam = quiet(new THREE.Mesh(new THREE.CylinderGeometry(st.r * 0.52, st.r * 0.76, 150, 24, 1, true), new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))); beam.position.y = 75; beam.renderOrder = 5;
    const prop = M.stationProp(st.id), heart = st.id === 'heart'; prop.position.set(heart ? 0 : Math.sign(st.x) * (st.r + 24), 0, heart ? -st.r - 20 : Math.sign(st.z - CENTER.z) * 12); prop.rotation.y = heart ? 0 : -Math.sign(st.x) * Math.PI / 2;
    glow.add(disc, ring, beam); glow.visible = false; group.add(glow, prop); scene.add(group);
    return { id: st.id, st, group, glow, disc, ring, beam, prop, flash: 0 };
}

function makePatient(i) {
    const p = PATIENTS[i], m = M.plushPatient(i), bed = { x: CLINIC.x + (i - 1.5) * 66, z: 636 }, ring = flatRing(28, 34, 0x52e0a0, 0.9);
    ring.position.set(p.x, F + 3, p.z); scene.add(m.root, ring); m.root.position.set(p.x, F, p.z);
    let t = i * 27, sneeze = 40 + i * 25, up = 0;
    const show = (x, z, yaw, y = 0) => { me.x = x; me.z = z; up = y; m.root.visible = true; ring.visible = false; m.thermo.visible = false; m.root.position.set(x, F + up, z); m.root.rotation.y = yaw; };
    const me = {
        i, id: p.id, name: p.name, x: p.x, z: p.z, mode: 'sick', at: new THREE.Vector3(p.x, F + 52, p.z),
        board() { me.mode = 'aboard'; m.root.visible = ring.visible = false; sparkle(_v.set(me.x, F + 26, me.z), MINT_RGB, 16); },
        deliver() { me.mode = 'clinic'; show(bed.x, bed.z, Math.PI, 24); sparkle(_v.set(me.x, F + 50, me.z), GOLD_RGB, 20); },
        cheerAround(cx, cz) { me.mode = 'cheer'; const a = i / 4 * TAU + 0.55; show(cx + Math.sin(a) * 96, cz + Math.cos(a) * 96, a + Math.PI); },
        step(dt) {
            t += dt; if (me.mode === 'aboard') return;
            if (me.mode === 'sick') {
                m.root.rotation.y = turn(m.root.rotation.y, Math.atan2(rig.t.x - me.x, rig.t.z - me.z), 0.06 * dt);
                const windup = sneeze < 18 ? Math.sin((1 - sneeze / 18) * Math.PI) : 0; m.body.position.y = 14 + Math.sin(t * 0.06) * 0.8; m.head.rotation.x = 0.08 * Math.sin(t * 0.06) - windup * 0.36; ring.scale.setScalar(1 + 0.08 * Math.sin(t * 0.1));
                if ((sneeze -= dt) <= 0) { sneeze = 120 + rnd(0, 70); const a = m.root.rotation.y; for (let k = 0; k < 7; k++) emit(PUFF, me.x + Math.sin(a) * 12, F + 34, me.z + Math.cos(a) * 12, { vx: Math.sin(a) * rnd(30, 80) + rnd(-12, 12), vy: rnd(-4, 16), vz: Math.cos(a) * rnd(30, 80) + rnd(-12, 12), drag: 2, life: 0.9, s0: 2, s1: 9, color: BLUE_RGB, a: 0.55 }); }
                return;
            }
            const cheer = me.mode === 'cheer', hop = cheer ? Math.abs(Math.sin(t * 0.14 + i)) * 12 : 0; m.root.position.y = F + up + hop; m.head.rotation.x = cheer ? 0 : 0.14 + 0.05 * Math.sin(t * 0.04 + i); m.head.rotation.z = 0.1 * Math.sin(t * (cheer ? 0.14 : 0.03) + i);
        },
    };
    return me;
}

// --- Price tags, levers, arrows ---------------------------------------------------------------------------------------------------------
const tintOf = what => (what === 'more' ? MORE_TINT : M.TINT[what]);
/** What lies round a pad: four tags in a cross, or one for the next level. */
function makePad(p, i, maps) {
    const tag = (what, a, map) => { const m = plateMesh(map); m.rotation.y = Math.PI; /* read from the door */ m.position.set(p.x + Math.sin(a) * TAG.out, F + 2.6, p.z + Math.cos(a) * TAG.out); m.visible = false; scene.add(m); return { what, mesh: m, dwell: 0, x: m.position.x, z: m.position.z, size: 0 }; };
    const out = Math.atan2(-p.x, 60 - p.z), circle = rangeRing(0xffffff); circle.position.set(p.x, F + 3.2, p.z); scene.add(circle); // (the way to the next level lies on the inner side, where Pola comes from)
    return { i, p, tags: BASES.map((k, n) => tag(k, Math.PI / 4 + n * Math.PI / 2, maps[k])), more: [2, 3].map(n => tag('more', out, maps[n])), circle, model: null, kind: null, level: 0, kick: 0 };
}
function makeGate(g) {
    const node = NODES[g.node], ways = g.ways.map(to => {
        const e = ROADS.edges.find(o => o.from === g.node && o.to === to), q = ROADS.at(e, 62, {}), side = Math.sign((g.x - q.x) * Math.cos(q.yaw) - (g.z - q.z) * Math.sin(q.yaw)) || 1, px = -Math.cos(q.yaw) * side, pz = Math.sin(q.yaw) * side; // from its post across the road
        const b = M.barrier(); b.root.position.set(q.x - px * 40, F, q.z - pz * 40); b.root.rotation.y = Math.atan2(-pz, px); scene.add(b.root); return { ...b, x: q.x - px * 40, z: q.z - pz * 40 };
    });
    const map = canvasTexture(256, 256, (c, w) => { const m = w / 2; c.fillStyle = '#fbf3df'; c.beginPath(); c.arc(m, m, m - 2, 0, TAU); c.fill(); c.lineWidth = 20; c.strokeStyle = c.fillStyle = '#c8392c'; c.beginPath(); c.arc(m, m, m - 13, 0, TAU); c.stroke(); c.lineCap = 'round'; c.lineWidth = 20; for (const s of [-1, 1]) { c.save(); c.translate(m, m); c.scale(s, s); c.beginPath(); c.arc(0, 0, 52, -2.7, -0.5); c.stroke(); c.beginPath(); c.moveTo(70, -12); c.lineTo(30, -26); c.lineTo(62, -58); c.fill(); c.restore(); } });
    const plate = plateMesh(map); plate.position.set(g.x, F + 2.6, g.z); plate.scale.setScalar(g.r); scene.add(plate);
    for (const o of ways) { const yarn = quiet(new THREE.Mesh(tube([[g.x, 2, g.z], [(g.x + o.x) / 2 + (node[1] - g.z) * 0.12, 2, (g.z + o.z) / 2 + (g.x - node[0]) * 0.12], [o.x, 2, o.z]], 1.5, 20, 6), new THREE.MeshStandardMaterial({ color: 0xc8392c, roughness: 0.95 }))); yarn.position.y = F; scene.add(yarn); }
    return { g, ways, plate, dwell: 0, left: true, lift: ways.map(() => 0) };
}
/** Small arrows that run along the roads the next wave will take: red ones obey the gates, blue ones slip under them. */
function makeArrows() {
    const MOST = 260, STEP = 58, shape = new THREE.Shape(); [[-9, -7], [0, 3], [9, -7], [9, -1], [0, 10], [-9, -1]].forEach(([x, y], i) => shape[i ? 'lineTo' : 'moveTo'](x, y));
    const mesh = quiet(new THREE.InstancedMesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7 }), MOST)); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.count = 0; scene.add(mesh); // (+z is ahead)
    let key = '', paths = [];
    function routes(ward) {
        const now = `${ward.wave}/${ward.gates.map(g => g.shut)}`; if (now === key) return; key = now; const list = ward.waves[ward.wave]?.list ?? []; paths = [];
        for (const slips of [false, true]) {
            const seen = new Set(), walk = node => { const gate = ward.gates.find(g => g.node === node); for (const e of ROADS.out[node]) if (!seen.has(e) && (slips || !gate || e.to !== gate.ways[gate.shut])) { seen.add(e); walk(e.to); } };
            for (const [, way, kind] of list) if (!!GERMS[kind].slips === slips) walk(way);
            for (const e of seen) paths.push({ e, slips });
        }
    }
    const at = {};
    return {
        show(ward, t, on) {
            mesh.visible = on; if (!on) return; routes(ward); let n = 0; mesh.material.opacity = 0.72 + 0.2 * Math.sin(t * 0.09);
            for (const { e, slips } of paths) for (let s = (t * 0.9) % STEP; s < e.len && n < MOST; s += STEP) {
                if (e.hide && s > e.hide[0] * e.len && s < e.hide[1] * e.len) continue;
                ROADS.at(e, s, at); const side = slips ? 11 : -11; _m.compose(_v.set(at.x + Math.cos(at.yaw) * side, F + 3.4, at.z - Math.sin(at.yaw) * side), _q.setFromAxisAngle(UP, at.yaw), _s.setScalar(Math.min(1, s / 30, (e.len - s) / 30)));
                mesh.setMatrixAt(n, _m); mesh.setColorAt(n++, _c.setHex(slips ? 0x2f8fe0 : 0xe0344a));
            }
            mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        },
    };
}
/** How much is left of a germ that has been hit: small bars that face the camera. */
function makeBars() {
    const MOST = 80, mesh = quiet(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, fog: false }), MOST * 2)); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.count = 0; scene.add(mesh);
    return germs => {
        let n = 0; const side = _s.set(1, 0, 0).applyQuaternion(camera.quaternion), sx = side.x, sz = side.z;
        for (const g of germs) {
            if (g.hidden || (g.hp >= g.maxHp && g.skin === GERMS[g.kind].skin) || n > MOST * 2 - 2) continue; const w = 14 + g.r, k = g.skin ? g.skin / GERMS[g.kind].skin : g.hp / g.maxHp, y = F + g.r * 2 + 26;
            mesh.setMatrixAt(n, _m.compose(_v.set(g.x, y, g.z), camera.quaternion, _s.set(w + 2, 5.4, 1))); mesh.setColorAt(n++, _c.setHex(0x20242e));
            mesh.setMatrixAt(n, _m.compose(_v.set(g.x - sx * w * (1 - k) / 2, y, g.z - sz * w * (1 - k) / 2), camera.quaternion, _s.set(w * k, 3.2, 1))); mesh.setColorAt(n++, _c.setHex(g.skin ? 0x9fdcff : k > 0.5 ? 0xff7a8c : 0x6fe0a0));
        }
        mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
}

/** What the stations send out. Shapes are shared; each is taken off the scene when it has arrived. */
function makeShots() {
    const flying = [], basic = color => new THREE.MeshBasicMaterial({ color }), ball = (r, n = 14) => new THREE.SphereGeometry(r, n, 10), tea = [ball(5), new THREE.MeshStandardMaterial({ color: 0xc8641e, roughness: 0.1, emissive: 0x7a3000 })];
    const note = new THREE.Shape(); note.absellipse(0, 0, 5, 3.8, 0, TAU, false, 0.4); const notes = [new THREE.ExtrudeGeometry(note, { depth: 2, bevelEnabled: false }), new THREE.BoxGeometry(1.5, 17, 2).translate(4, 8.4, 1), new THREE.BoxGeometry(8, 3, 2).rotateZ(-0.5).translate(7.4, 14.6, 1)], violet = [0xb98cf4, 0x8f6ad8, 0xe0a0f0].map(basic);
    const strip = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), gauze = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide, map: canvasTexture(64, 512, (c, w, h) => { c.fillStyle = '#e8b48c'; c.fillRect(0, 0, w, h); c.fillStyle = '#fbf4e4'; for (let i = 0; i < 4; i++) c.fillRect(8, i * 128 + 40, w - 16, 48); c.fillStyle = 'rgba(140,84,50,0.6)'; for (let i = 0; i < 32; i++) for (const x of [16, 32, 48]) { if ((i * 16) % 128 > 32 && (i * 16) % 128 < 92) continue; c.beginPath(); c.arc(x, i * 16 + 8, 3, 0, TAU); c.fill(); } }) });
    const add = (mesh, o) => { quiet(mesh); scene.add(mesh); flying.push({ mesh, t: 0, ...o }); };
    return {
        orb(a, b, color, time = 18, up = 34, done = null) { const m = new THREE.Mesh(tea[0], typeof color === 'number' ? basic(color) : tea[1]); m.position.set(...a); add(m, { time, step(k) { m.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + up * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k); }, done: done ?? (() => emit(SPARK, ...b, { vy: 18, life: 0.45, s0: 4, s1: 1, color: MINT_RGB, a: 0.9 })) }); },
        note(path, y) { const m = new THREE.Group(), mat = violet[Math.floor(rnd(0, 3))]; for (const g of notes) m.add(quiet(new THREE.Mesh(g, mat))); const legs = path.length - 1; add(m, { time: 9 * legs, step(k) { const q = k * legs, i = Math.min(legs - 1, Math.floor(q)), u = q - i, [x0, z0] = path[i], [x1, z1] = path[i + 1]; m.position.set(x0 + (x1 - x0) * u, F + (i ? 26 : y + (26 - y) * u) + 26 * 4 * u * (1 - u), z0 + (z1 - z0) * u); m.quaternion.copy(camera.quaternion); m.rotateZ(0.4 * Math.sin(q * 6)); }, done: null }); },
        strip(x, y, z, yaw, long) { const m = new THREE.Mesh(strip, gauze); m.position.set(x, y, z); m.rotation.y = yaw; add(m, { time: 26, step(k) { const g = Math.min(1, k / 0.25), f = Math.max(0, (k - 0.55) / 0.45); m.scale.set(17 * (1 - f), 1, long * g); m.position.y = y + (F + 14 - y) * g - 10 * f; }, done: null }); },
        step(dt) { for (let i = flying.length - 1; i >= 0; i--) { const o = flying[i]; o.t += dt; const k = Math.min(1, o.t / o.time); o.step(k); if (k >= 1) { scene.remove(o.mesh); flying.splice(i, 1); o.done?.(); } } },
    };
}

export function createSite() {
    const ward = createWard({ roads: ROADS, pads: PADS, gates: GATES, clinic: CLINIC, ease: kids() ? 0.62 : 1 });
    const patients = PATIENTS.map((_, i) => makePatient(i)), baron = M.baronFever(); scene.add(baron.root);
    const paint = (what, price) => plateMap(what, price, { coin: M.plasterCoin, icons: M.TAG_ICONS, tint: hex(tintOf(what)) }), maps = Object.fromEntries(BASES.map(k => [k, paint(k, ward.price(k, 0))]));
    for (const n of [2, 3]) { ward.towers[0].level = n - 1; maps[n] = paint('more', ward.price('more', 0)); } ward.towers[0].level = 0;
    const pads = PADS.map((p, i) => makePad(p, i, maps)), gates = ward.gates.map(makeGate), arrows = makeArrows(), bars = makeBars(), shots = makeShots();
    const clinicRing = flatRing(CLINIC.r - 6, CLINIC.r, 0x52e0a0, 0.85); clinicRing.position.set(CLINIC.x, F + 3.6, CLINIC.z); scene.add(clinicRing);
    const tin = M.supplyTin(), tinRing = flatRing(50, 56, 0x38a876, 0.85); tin.position.set(PHARMACY.x, F, PHARMACY.z); tinRing.position.set(PHARMACY.x, F + 3, PHARMACY.z); tin.visible = tinRing.visible = false; scene.add(tin, tinRing);
    const stations = Object.fromEntries(STATION_LIST.map(st => [st.id, makeStationVisual(st)]));
    const germs = new Map(), waiting = [], pools = new Map(), poolShape = new THREE.CircleGeometry(1, 30).rotateX(-Math.PI / 2); let queued = -1;
    let t = 0, tinCool = 0, flutter = 0, sound = 0;

    const blocks = () => { rig.blocks.length = 0; rig.blocks.push(site.block, ...ward.towers.filter(o => o.level).map(o => ({ x: o.x, z: o.z, r: TAG.solid }))); };

    // --- What Pola drives onto
    function shop(dt) {
        site.on = null; const open = site.mode === 'ward' && !ward.lost;
        for (const v of pads) {
            const offers = open ? ward.offers(v.i) : [], near = from(v.p) < 250;
            for (const tag of [...v.tags, ...v.more]) {
                const now = offers.includes(tag.what) && (tag.what !== 'more' || v.more.indexOf(tag) === ward.towers[v.i].level - 1), price = now ? ward.price(tag.what, v.i) : 0, can = ward.supplies >= price, on = now && from(tag) < TAG.r + 5;
                tag.size += ((now ? (near ? 1 : 0.62) : 0) - tag.size) * Math.min(1, 0.16 * dt); tag.mesh.visible = tag.size > 0.05; if (!tag.mesh.visible) { tag.dwell = 0; continue; }
                tag.dwell = on && can ? tag.dwell + dt : 0; if (on) site.on = { i: v.i, what: tag.what, price, need: Math.max(0, price - ward.supplies) };
                tag.mesh.scale.setScalar(TAG.r * tag.size * (on && can ? 1.2 - 0.26 * tag.dwell / DWELL : 1)); tag.mesh.material.opacity = can ? 1 : 0.4; tag.mesh.material.emissiveIntensity = on ? 0.9 : 0.35;
                if (tag.dwell >= DWELL) { tag.dwell = 0; const got = ward.buy(v.i, tag.what); if (got.ok) { site.bought?.(got); blocks(); } }
            }
        }
        for (const o of gates) {
            const on = open && from(o.g) < o.g.r + 4; if (!on) o.left = true; o.dwell = on && o.left ? o.dwell + dt : 0; o.plate.scale.setScalar(o.g.r * (on ? 1.12 : 1)); o.plate.material.opacity = open ? 1 : 0.5;
            if (o.dwell >= LEVER) { o.dwell = 0; o.left = false; ward.flip(o.g.i); site.flipped?.(o.g); }
        }
        if (open) { tin.visible = tinRing.visible = tinCool <= 0; if (tinCool > 0) tinCool -= dt; else if (from(PHARMACY) < CRATE.r) { tinCool = CRATE.wait; ward.supplies += CRATE.holds; sparkle(_v.set(PHARMACY.x, F + 28, PHARMACY.z), GOLD_RGB, 20); _playClinic('pickup'); } } else tin.visible = tinRing.visible = false;
    }

    // --- What the rules did
    const now = (kind, every) => { if (t < sound) return; sound = t + every; _playClinic(kind); };
    function shot({ tower, kind, x, z, path, toX, toZ, level }) {
        const v = pads[tower.i]; v.kick = 1; const [, my, mz] = v.model.muzzle, up = v.model.head.position.y - 22, s = Math.sin(tower.yaw), c = Math.cos(tower.yaw), at = [tower.x + s * mz, F + my + up, tower.z + c * mz];
        if (kind === 'tea') { shots.orb(at, [x, F + 6, z], 'tea', 12, 40, () => { for (let i = 0; i < 9; i++) emit(PUFF, x, F + 8, z, { vx: rnd(-70, 70), vy: rnd(20, 60), vz: rnd(-70, 70), g: 90, drag: 1, life: 0.6, s0: 3, s1: 7, color: TEA_RGB, a: 0.8 }); }); now('puff', 7); }
        if (kind === 'mint') { const reach = ward.reach(kind, level); for (let i = 0; i < 3; i++) { const a = rnd(0, TAU), d = reach * Math.sqrt(rnd(0.05, 1)); emit(PUFF, tower.x + Math.sin(a) * d, F + rnd(5, 16), tower.z + Math.cos(a) * d, { vx: rnd(-8, 8), vy: 5, vz: rnd(-8, 8), life: 1.5, s0: 8, s1: 24, color: MINT_RGB, a: 0.2 }); } emit(PUFF, ...at, { vx: s * 60, vy: 8, vz: c * 60, drag: 1.4, life: 1.1, s0: 4, s1: 18, color: MINT_RGB, a: 0.5 }); }
        if (kind === 'bell') { shots.note(path, my + up); now('chime', 7); }
        if (kind === 'plaster') { shots.strip(at[0], at[1] - 12, at[2], tower.yaw, Math.hypot(toX - at[0], toZ - at[2])); now('rip', 7); }
    }
    const seen = {
        shot,
        wobble({ x, z, germ }) { emit(GLOW, x, F + germ.r * 1.6, z, { life: 0.3, s0: 14, s1: 24, color: BLUE_RGB, a: 0.5 }); },
        pop({ x, z }) { sparkle(_v.set(x, F + 24, z), BLUE_RGB, 18); now('pop', 0); },
        calm({ x, z, germ }) { sparkle(_v.set(x, F + 18, z), MINT_RGB, 12); for (let i = 0; i < 5; i++) emit(PUFF, x, F + germ.r, z, { vx: rnd(-40, 40), vy: rnd(10, 50), vz: rnd(-40, 40), drag: 2, life: 0.8, s0: 5, s1: 13, color: GREY_RGB, a: 0.5 }); now('calm', 5); },
        leak() { sparkle(_v.set(CLINIC.x, F + 36, CLINIC.z), PINK_RGB, 22); for (let i = 0; i < 12; i++) emit(PUFF, CLINIC.x + rnd(-60, 60), F + 20, CLINIC.z + 60, { vx: rnd(-20, 20), vy: rnd(10, 40), life: 1.1, s0: 8, s1: 24, color: PINK_RGB, a: 0.45 }); now('cough', 0); },
        cough({ germ, tower }) { for (let i = 0; i < 12; i++) { const k = rnd(0.3, 1.1); emit(PUFF, germ.x, F + 18, germ.z, { vx: (tower.x - germ.x) * k + rnd(-20, 20), vy: rnd(0, 26), vz: (tower.z - germ.z) * k + rnd(-20, 20), drag: 0.8, life: 1.1, s0: 5, s1: 20, color: GREY_RGB, a: 0.6 }); } now('cough', 0); },
        build({ tower }) { sparkle(_v.set(tower.x, F + 32, tower.z), GOLD_RGB, 26); _playClinic('build'); }, upgrade(ev) { seen.build(ev); },
        recharge({ tower }) { sparkle(_v.set(tower.x, F + 36, tower.z), BLUE_RGB, 14); },
        mend() { sparkle(_v.set(CLINIC.x, F + 34, CLINIC.z), MINT_RGB, 8); },
        gate() { _playClinic('gate'); }, wave() { _playClinic('wave'); },
    };

    function show(dt) {
        for (const v of pads) {
            const o = ward.towers[v.i];
            if (v.kind !== o.kind) { if (v.model) scene.remove(v.model.root); v.kind = o.kind; v.level = 0; v.model = o.kind ? M.aidStation(o.kind) : null; if (v.model) { v.model.root.position.set(o.x, F, o.z); v.model.head.rotation.y = Math.atan2(CENTER.x - o.x, CENTER.z - o.z); scene.add(v.model.root); } }
            const on = site.on?.i === v.i ? site.on : null, what = on && on.what !== 'more' ? on.what : o.kind, level = on ? o.level + 1 : o.level;
            if (!what) v.circle.reach(0); else { v.circle.material.color.setHex(M.TINT[what]); v.circle.reach(ward.reach(what, Math.min(TOP, level))).strong(!!on || from(v.p) < 110); }
            if (!v.model) continue;
            if (v.level !== o.level) { v.model.level(v.level = o.level); v.grow = 0; } v.grow = Math.min(1, (v.grow ?? 1) + 0.05 * dt); v.model.root.scale.setScalar(v.grow < 1 ? 1 + 0.35 * Math.sin(v.grow * 9) * (1 - v.grow) : 1);
            v.kick = Math.max(0, v.kick - 0.05 * dt); if (o.kind !== 'bell') v.model.head.rotation.y = turn(v.model.head.rotation.y, o.yaw || v.model.head.rotation.y, 0.2 * dt); v.model.pose(v.kick, t);
            const k = o.charge / CHARGE; v.model.charge(k, o.boost > 0 ? 0x4aa8ff : k < 0.35 ? 0xff7a40 : 0x56f0a0); v.model.bar.scale.setScalar(o.boost > 0 ? 1 + 0.08 * Math.sin(t * 0.3) : 1); v.model.scarf.visible = o.hushed > 0; v.model.scarf.position.y = v.model.head.position.y + 6;
        }
        for (const o of gates) o.ways.forEach((w, i) => { o.lift[i] += ((o.g.shut === i ? 0 : 1.2) - o.lift[i]) * Math.min(1, 0.14 * dt); w.arm.rotation.z = o.lift[i]; });
        // The germs themselves
        const there = new Set();
        for (const g of ward.germs) { there.add(g.id); let m = germs.get(g.id); if (!m) { m = M.germModel(g.kind); m.step = rnd(0, 6); scene.add(m.root); germs.set(g.id, m); } pose(m, g, dt); }
        for (const [id, m] of germs) if (!there.has(id)) { scene.remove(m.root); germs.delete(id); }
        bars(ward.germs);
        const wet = new Set(); for (const p of ward.pools) { wet.add(p.id); let m = pools.get(p.id); if (!m) { m = quiet(new THREE.Mesh(poolShape, new THREE.MeshStandardMaterial({ color: 0xb8601c, roughness: 0.08, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }))); m.position.set(p.x, F + 2.9, p.z); m.scale.setScalar(p.r); scene.add(m); pools.set(p.id, m); } m.material.opacity = 0.5 * Math.min(1, p.t / 60); }
        for (const [id, m] of pools) if (!wet.has(id)) { scene.remove(m); m.material.dispose(); pools.delete(id); }
        // Before a wave: arrows along its roads, and one of each kind waiting where they will come in
        const soon = site.mode === 'ward' && !ward.idle && ward.next.length > 0 && ward.wait < 15.1 * 60 && !ward.lost; arrows.show(ward, t, soon); const want = soon ? ward.wave : -1;
        if (want !== queued) {
            queued = want; for (const o of waiting) scene.remove(o.root); waiting.length = 0; const kinds = {}; if (soon) for (const [, way, kind] of ward.waves[ward.wave].list) (kinds[way] ??= new Set()).add(kind);
            for (const [way, set] of Object.entries(kinds)) { const [x, z] = NODES[way], q = ROADS.at(ROADS.out[way][0], 0, {}); let back = 52; for (const kind of set) { const m = M.germModel(kind); back += m.r; m.root.position.set(x - Math.sin(q.yaw) * back, F, z - Math.cos(q.yaw) * back); back += m.r + 12; m.root.rotation.y = q.yaw; m.step = back; scene.add(m.root); waiting.push(m); } }
        }
        waiting.forEach((m, i) => { m.body.position.y = m.lift + Math.abs(Math.sin(t * 0.1 + i * 2)) * 7; m.body.rotation.y = 0.3 * Math.sin(t * 0.04 + i); });
        for (const p of patients) if (p.mode === 'clinic' && ward.health < 30 && Math.random() < 0.004 * dt) emit(PUFF, p.x, F + 60, p.z - 10, { vz: -30, life: 0.8, s0: 3, s1: 10, color: BLUE_RGB, a: 0.5 });
    }
    function pose(m, g, dt) {
        const speed = g.still || g.stun > 0 ? 0 : g.slow > 0 ? 0.5 : 1; m.step += (0.09 + GERMS[g.kind].speed * 0.14) * speed * dt; const s = Math.sin(m.step), hop = Math.abs(s) * (g.kind === 'sniffle' ? 7 : g.kind === 'flu' ? 2.5 : 4);
        m.root.visible = !g.hidden; m.root.position.set(g.x, F, g.z); m.root.rotation.y = turn(m.root.rotation.y, g.still ? Math.atan2(rig.t.x - g.x, rig.t.z - g.z) : g.yaw, 0.16 * dt); m.body.position.y = m.lift + (g.still ? Math.abs(Math.sin(t * 0.08 + g.id)) * 5 : hop);
        m.legs[0].rotation.x = 0.62 * s; m.legs[1].rotation.x = -0.62 * s; m.body.rotation.z = g.stun > 0 ? Math.sin(t * 0.3) * 0.26 : 0.09 * s; m.body.rotation.x = g.kind === 'cougher' && g.cough < 24 ? -0.4 * Math.sin(g.cough / 24 * Math.PI) : 0;
        m.root.scale.setScalar(0.84 + 0.16 * Math.max(0, g.hp / g.maxHp)); if (m.shell) { m.shell.visible = g.skin > 0; m.shell.scale.set(1 + 0.05 * Math.sin(t * 0.14 + g.id), 1 - 0.05 * Math.sin(t * 0.14 + g.id), 1); }
        if (g.hidden) return; if (g.slow > 0 && Math.random() < 0.1 * dt) emit(GLOW, g.x + rnd(-10, 10), F + 18, g.z + rnd(-10, 10), { vy: 10, life: 0.5, s0: 2.5, s1: 0.8, color: MINT_RGB, a: 0.75 });
        if (g.kind === 'fever' && Math.random() < 0.07 * dt) emit(PUFF, g.x, F + 48, g.z, { vy: 24, life: 0.9, s0: 4, s1: 13, color: SNOW_RGB, a: 0.35 });
    }

    const site = {
        patients, ward, pads, stations, baron, gates, mode: 'triage', on: null, bought: null, flipped: null,
        block: { x: BED.x - 24, z: BED.z + 10, r: BED.r + 8 }, hits: 0, idle: null,
        get rescued() { return patients.filter(o => o.mode === 'clinic' || o.mode === 'cheer').length; },
        get aboard() { return patients.filter(o => o.mode === 'aboard').length; },
        get crateReady() { return tinCool <= 0; },
        fireOrb: (x0, y0, z0, x1, y1, z1, color, time) => shots.orb([x0, y0, z0], [x1, y1, z1], color, time),
        arm({ onCare = null, onPulse = null, onSiren = null } = {}) { rig.clear(); blocks(); rig.onCare = onCare; rig.onPulse = onPulse; rig.onSiren = onSiren; },
        to(mode) { site.mode = mode; rig.high = mode === 'ward'; if (mode === 'boss') ward.rest(); },
        restart() { tinCool = 0; blocks(); },
        showStations(on) { for (const v of Object.values(stations)) v.glow.visible = on; },
        flashStation(id) { if (stations[id]) stations[id].flash = 1; },
        setStationBeam(id, level) { const v = stations[id]; if (!v) return; v.beam.material.opacity = level; v.disc.material.opacity = 0.16 + 0.5 * level; v.ring.scale.setScalar(1 + 0.12 * level); },
        setClinicRing(color, visible = true) { clinicRing.visible = visible; clinicRing.material.color.setHex(color); },
        stepWard(dt) { site.tell(); const events = ward.step(dt).splice(0); for (const ev of events) seen[ev.type]?.(ev); return events; },
        /** What Pola does herself is told between two steps: shown at once. */
        tell() { for (const ev of ward.events.splice(0)) seen[ev.type]?.(ev); },
        step(dt) {
            t += dt; for (const o of patients) o.step(dt); shop(dt); site.tell(); show(dt); shots.step(dt);
            if (tin.visible) { tin.rotation.y += 0.02 * dt; tin.position.y = F + 5 + 3 * Math.sin(t * 0.07); tinRing.scale.setScalar(1 + 0.05 * Math.sin(t * 0.14)); }
            for (const v of Object.values(stations)) { v.flash = Math.max(0, v.flash - 0.05 * dt); v.prop.position.y = v.flash * 12; v.prop.scale.setScalar(1 + 0.12 * v.flash); }
            // The string over the clinic: one bulb for every eleventh of its health
            const lit = Math.ceil(ward.health / 100 * lights.length); lights.forEach((m, i) => { m.userData.tint ??= m.material.color.getHex(); m.material.color.setHex(i < lit ? m.userData.tint : 0x3c4250); if (i < lit) m.material.color.multiplyScalar(0.92 + 0.14 * Math.sin(t * 0.05 + i * 1.7)); });
            if ((flutter -= dt) <= 0) { flutter = 2; for (const { mesh, base, s } of curtains) { const p = mesh.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], k = Math.min(1, -y / 600), u = Math.sin(t * 0.03 + x * 0.02 * s), gust = 0.6 + 0.4 * Math.sin(t * 0.011); p.setZ(i, base[i * 3 + 2] + k * k * gust * (46 + 34 * u + 12 * Math.sin(t * 0.07 + x * 0.05))); } p.needsUpdate = true; } }
            if (Math.random() < 0.22 * dt) emit(PUFF, -LAND.x - 420 + rnd(-20, 60), F + rnd(WINDOW.y0 + 60, WINDOW.y0 + WINDOW.h), WINDOW.z + rnd(-160, 160), { vx: rnd(40, 110), vy: rnd(-46, -20), vz: rnd(-20, 20), life: 5, s0: 2.6, s1: 1.4, color: SNOW_RGB, a: 0.85 });
        },
    };
    return site;
}
