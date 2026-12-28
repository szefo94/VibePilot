/**
 * Hela the excavator (toybox/rooms/fossil.js), as player/vehicle.js asks of one. She has no gun, and nothing here can wreck her. What she
 * digs out of the earth (sim/snow.js) she carries, and it lies where she tips it out.
 *
 *   arrows, mouse     left and right turn her cab, up and down put the bucket out and in
 *   fire              one press: the empty bucket digs, the full one is tipped out. Over something of its own it does that instead (rig.find)
 *   missile           the horn (rig.onHorn)
 *   flares            turbo
 *
 *   rig       what she and the dig tell each other:
 *     t            where she is and how she moves (farmDrive.js)
 *     field, base  the earth, and its height where the ground is
 *     cab, reach   how the cab is turned on the tracks, and how far out the bucket is; at: where on the ground it would go down now
 *     load, bone   how full the bucket is, 0 … 1; or which bone lies in it, else null
 *     find(x, z)   → what is there for the bucket besides earth: { x, y, z, r, kind: 'scrape' | 'grab' | 'fit', go() }, or null. go() is called when it gets there
 *     onDig(x, z, volume), onTip(x, z, volume)     told where she has dug or tipped out
 *     busy         the bucket is at work: { kind, x, z, t, len }, else null
 *     blocks       [{ x, z, r }] what she cannot drive through besides the solids
 *     quiet        true: nobody here minds her horn, so the key list does not name it
 *     toss(x, z, frames)     through the air to there · spill(): half of what is in the bucket falls out · shove(dx, dz), clear()
 *   aimAt({ x, z })          the co-pilot's hand on the arm (player/copilot/steer.js) · aimed(x, z): how far off the bucket is
 */
import { _playDig, _playEmptyClip, _playKeyClick } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { settings } from '../../core/settings.js';
import { PUFF, RING, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { state } from '../../state.js';
import { ARM, bone as boneModel, digger } from '../../toybox/rooms/fossilModels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { plane } from '../plane.js';
import { keepOut, newRide, roll } from './farmDrive.js';

const F = groundLevel, RIDE = 12, HONK = 40, TURBO_FOR = 2.5 * TARGET_FPS, SEAT = { close: 0.82, normal: 1, far: 1.28 }, POINTS = [[0, 15, 19], [0, -15, 19]], EYE = { back: 172, up: 176, ahead: 66 };
export const GEAR = Object.freeze({ speed: 2.15, back: 1.8, ease: 0.09, brake: 0.16, round: 32, creep: 0.034 });
/** Her bucket: half as wide and half as long as its cut, how deep one goes, and what it holds. How fast cab and arm follow the co-pilot. */
export const BUCKET = Object.freeze({ half: 22, long: 27, deep: 18, full: 36000, least: 2600 }), HAND = Object.freeze({ turn: 0.075, out: 2.6 });
const LASTS = { dig: 34, tip: 24, scrape: 30, grab: 24, fit: 26 }, HITS = { dig: 15, tip: 9, scrape: 14, grab: 12, fit: 13 }, QUEUE = 14; // frames; HITS: when it happens; QUEUE: so long before its end a press is kept
const EARTH = [0.43, 0.29, 0.17], SMOKE = [0.25, 0.25, 0.27], DIG = 0xffe27a, TIP = 0xffa24a, OWN = 0x7dffa0;
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), step = (a, b, most) => a + clamp(b - a, -most, most);

export const rig = {
    t: newRide(), field: null, base: 0, cab: 0, reach: 84, at: { x: 0, z: 0 }, load: 0, bone: null, find: null, onDig: null, onTip: null, onHorn: null, busy: null, blocks: [], air: null, hits: 0, quiet: false,
    ground: (x, z) => (rig.field ? F - rig.base + rig.field.height(x, z) : F),
    toss(x, z, frames = 44) { if (rig.air) return; rig.air = { from: [rig.t.x, rig.t.z], to: [x, z], t: 0, frames }; rig.t.v = 0; rig.busy = null; addShake(0.35); },
    spill() { if (rig.load > 0 && rig.field) { rig.field.add(rig.at.x, rig.at.z, rig.load * 0.5 * BUCKET.full, 24); rig.load *= 0.5; if (rig.load < 0.2) rig.load = 0; } },
    shove(dx, dz) { rig.t.px += dx; rig.t.pz += dz; addShake(0.25); },
    clear() { rig.onHorn = rig.find = rig.onDig = rig.onTip = null; rig.blocks.length = 0; rig.quiet = false; },
};

function excavator() {
    let m = null, marks = null, bones = null, latch = false, called = false, queued = false, honk = 0, turbo = 0, shake = 0, snap = true, lift = 0, pitch = 0, bank = 0, turned = 0, hinge = 60, curl = 1, out = 84, want = null, special = null, rattle = 0, _v = null, _w = null, _e = null;
    const pose = () => { const t = rig.t; plane.position.set(t.x, F + RIDE + lift, t.z); plane.quaternion.setFromEuler(_e.set(pitch, t.heading, bank)); plane.updateMatrixWorld(true); };
    const aim = () => { const a = rig.t.heading + rig.cab; rig.at.x = rig.t.x + Math.sin(a) * rig.reach; rig.at.z = rig.t.z + Math.cos(a) * rig.reach; return a; };
    const crumbs = (x, y, z, n, v, color = EARTH) => { for (let i = 0; i < n; i++) emit(PUFF, x + (Math.random() - 0.5) * 34, y + Math.random() * 8, z + (Math.random() - 0.5) * 34, { vx: (Math.random() - 0.5) * v, vy: Math.random() * v, vz: (Math.random() - 0.5) * v, g: 130, life: 0.5 + Math.random() * 0.4, s0: 2.5, s1: 6, color, a: 0.85 }); };
    function press() {
        if (rig.air) return; if (rig.busy) { queued = rig.busy.len - rig.busy.t < QUEUE; return; }
        const a = aim(), own = rig.find?.(rig.at.x, rig.at.z) ?? null, holds = rig.load > 0 || rig.bone !== null, kind = own && (own.kind === 'fit' ? rig.bone !== null : !holds) ? own.kind : holds ? 'tip' : 'dig';
        const to = kind === own?.kind ? own : rig.at; rig.busy = { kind, own: kind === own?.kind ? own : null, x: to.x, z: to.z, y: own && kind === own.kind ? own.y : null, a, reach: Math.hypot(to.x - rig.t.x, to.z - rig.t.z), t: 0, len: LASTS[kind], done: false }; _playDig('servo');
    }
    /** The bucket has got there. */
    function works(b) {
        const y = rig.ground(b.x, b.z);
        if (b.own) { b.own.go(); return; }
        if (b.kind === 'tip') {
            if (rig.bone !== null) { rig.onTip?.(b.x, b.z, 0); return; }
            const volume = rig.load * BUCKET.full; rig.load = 0; rig.field?.add(b.x, b.z, volume, 27); _playDig('tip'); crumbs(b.x, y + 16, b.z, 14, 40); rig.onTip?.(b.x, b.z, volume); return;
        }
        if (!rig.field) return; const got = rig.field.scoop({ x: b.x, z: b.z, heading: b.a, half: BUCKET.half, long: BUCKET.long, to: Math.max(0, rig.field.mean(b.x, b.z, 16) - BUCKET.deep), most: BUCKET.full });
        if (got < BUCKET.least) { if (got) rig.field.add(b.x, b.z, got, 20); _playDig('clink'); addShake(0.12); return; }
        rig.load = Math.max(0.35, got / BUCKET.full); _playDig('dig'); crumbs(b.x, y + 3, b.z, 12, 46); addShake(0.06); rig.onDig?.(b.x, b.z, got);
    }
    /** The arm: where it is while nothing happens, and while it digs, tips, scrapes, reaches. */
    function arm(dt) {
        const b = rig.busy, over = rig.ground(rig.at.x, rig.at.z) - F - lift, full = rig.load > 0 || rig.bone !== null; let y = Math.max(over, 0) + (full ? 46 : 36), c = full ? 1 : 0.25, r = rig.reach;
        if (b) {
            b.t += dt; const k = Math.min(1, b.t / b.len), floor = rig.ground(b.x, b.z) - F - lift + 19;
            if (b.kind === 'dig') { r = b.reach + (k < 0.3 ? 16 : 16 - 42 * Math.min(1, (k - 0.3) / 0.45)); y = k < 0.75 ? floor - 5 : floor + 30; c = k < 0.3 ? -0.1 : Math.min(1, (k - 0.3) * 2); }
            else if (b.kind === 'tip') { r = b.reach; y = floor + 24; c = k < 0.75 ? -1 : 0.2; }
            else if (b.kind === 'scrape') { r = b.reach + (k < 0.4 ? 14 : -14); y = (b.y ?? floor + F) - F - lift + (k < 0.4 ? 26 : 2); c = k < 0.4 ? -0.3 : 0.7; }
            else { r = b.reach; y = (b.y ?? floor + F) - F - lift + (k < 0.6 ? 14 : 36); c = b.kind === 'fit' ? (k < 0.6 ? -0.4 : 0.2) : k < 0.5 ? -0.2 : 1; }
            if (!b.done && b.t >= HITS[b.kind]) { b.done = true; works(b); } if (b.t >= b.len) { rig.busy = null; if (queued) { queued = false; press(); } }
        }
        const q = b ? 0.24 : 0.16; hinge = near(hinge, y, q, dt); curl = near(curl, c, q, dt); out = near(out, clamp(r, 34, ARM.far + 6), b ? 0.24 : 0.4, dt); m.pose({ reach: out, y: hinge, curl, load: rig.load });
        bones.forEach((o, k) => { o.visible = rig.bone === k; });
    }
    /** Where the bucket would go down, and what it would do there. */
    function mark() {
        const own = special && (special.kind === 'fit' ? rig.bone !== null : rig.load <= 0 && rig.bone === null) ? special : null, full = rig.load > 0 || rig.bone !== null, { cut, ring, star } = marks; cut.visible = ring.visible = star.visible = false; if (rig.air || rig.busy || state._playerDown) return;
        if (own) { star.visible = true; star.position.set(own.x, own.y + 2, own.z); star.scale.setScalar((own.r ?? 24) * (1 + 0.08 * Math.sin(performance.now() / 110))); star.material.color.setHex(own.color ?? OWN); return; }
        const g = full ? ring : cut, { x, z } = rig.at; g.visible = true; let y = -Infinity; for (const [p, q] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) y = Math.max(y, rig.ground(x + p, z + q)); g.position.set(x, y + 2, z); g.rotation.y = rig.t.heading + rig.cab;
    }
    const me = {
        id: 'excavator', name: 'Hela the excavator', sticks: 'drive', points: POINTS.map(([x, z, r]) => [x, r - RIDE + 4, z, r]).concat([[0, 34, -6, 22]]), velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() {
            m = digger(); m.root.position.y = -RIDE; bones = [0, 1, 2].map(k => { const o = boneModel(k); o.visible = false; o.rotation.x = 0.4; m.hold.add(o); return o; });
            const flat = (shape, color, o = 0.9) => { const g = new THREE.Mesh(shape.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); g.renderOrder = 6; g.visible = false; g.userData.noHit = true; return g; };
            const frame = new THREE.Shape(), hole = new THREE.Path(), w = BUCKET.half, l = BUCKET.long, round = (s, a, b, r) => { s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); }; round(frame, w, l, 8); round(hole, w - 3, l - 3, 6); frame.holes.push(hole);
            marks = { cut: flat(new THREE.ShapeGeometry(frame), DIG), ring: flat(new THREE.RingGeometry(23, 26.5, 40), TIP), star: flat(new THREE.RingGeometry(0.84, 1, 40), OWN) }; return m.root;
        },
        board() { rig.cab = 0; rig.reach = 84; rig.load = 0; rig.bone = null; rig.busy = rig.air = null; scene.add(marks.cut, marks.ring, marks.star); },
        leave() { scene.remove(marks.cut, marks.ring, marks.star); },
        place(position, heading) { rig.t = newRide(position.x, position.z, heading); rig.air = rig.busy = null; turbo = 0; snap = true; lift = rig.field ? rig.ground(position.x, position.z) - F : 0; pose(); aim(); },
        aimAt(p) { want = p; }, aimed: (x, z) => Math.hypot(rig.at.x - x, rig.at.z - z),
        get holds() { return rig.load > 0 || rig.bone !== null; },
        fly(dt, input) {
            if (!called) latch = false; called = false; honk -= dt; turbo -= dt; const t = rig.t, air = rig.air;
            if (air) {
                air.t += dt; const k = Math.min(1, air.t / air.frames); t.x = air.from[0] + (air.to[0] - air.from[0]) * k; t.z = air.from[1] + (air.to[1] - air.from[1]) * k; t.v = t.vx = t.vz = t.px = t.pz = 0; t.heading += 0.03 * Math.sin(k * Math.PI) * dt; lift = near(lift, rig.ground(t.x, t.z) - F, 0.3, dt) + Math.sin(k * Math.PI) * 9 * dt;
                if (k >= 1) { rig.air = null; _playDig('thud'); crumbs(t.x, rig.ground(t.x, t.z) + 4, t.z, 14, 50); }
            } else {
                roll(t, GEAR, input, dt, { load: 0.12 * rig.load + (rig.busy ? 0.25 : 0), turbo: turbo > 0 });
                if (want && !rig.busy) { const dx = want.x - t.x, dz = want.z - t.z; rig.cab = wrap(rig.cab + clamp(wrap(Math.atan2(dx, dz) - t.heading - rig.cab), -HAND.turn * dt, HAND.turn * dt)); rig.reach = step(rig.reach, clamp(Math.hypot(dx, dz), ARM.near, ARM.far), HAND.out * dt); }
                else if (!rig.busy) { rig.cab = wrap(rig.cab - input.mouseX * 1.35); rig.reach = clamp(rig.reach + input.mouseY * 78, ARM.near, ARM.far); }
                const g = (x, z) => { const s = Math.sin(t.heading), c = Math.cos(t.heading); return rig.ground(t.x + x * c + z * s, t.z - x * s + z * c) - F; }, a = g(-18, 22), b = g(18, 22), c = g(-18, -22), d = g(18, -22), tilt = 0.32;
                lift = near(lift, (a + b + c + d) / 4, 0.2, dt); pitch = near(pitch, clamp((c + d - a - b) / 88, -tilt, tilt), 0.18, dt); bank = near(bank, clamp((b + d - a - c) / 72, -tilt, tilt), 0.18, dt);
            }
            want = null; aim(); special = rig.find?.(rig.at.x, rig.at.z) ?? null; turned = turned + wrap((rig.busy ? rig.busy.a - t.heading : rig.cab) - turned) * (1 - Math.pow(0.55, dt)); m.house.rotation.y = turned; arm(dt); mark();
            const v = Math.abs(t.v) / GEAR.speed; me.rev = near(me.rev, Math.min(1, Math.max(v, rig.busy ? 0.75 : 0) + (turbo > 0 ? 0.25 : 0)), 0.08, dt); shake += (0.5 + v) * dt; m.house.position.y = Math.sin(shake * 1.7) * 0.35;
            const s = Math.sin(t.heading), c = Math.cos(t.heading); m.wheels.forEach((w, i) => { w.rotation.x += (t.v + (i < 4 ? 1 : -1) * t.rate * 20) / w.r * dt; }); m.beacon.material.emissiveIntensity = Math.sin(performance.now() / 130) > 0.2 ? 1.1 : 0.1;
            if (v > 0.3 && !air && (rattle -= dt) <= 0) { rattle = 16 / Math.max(0.4, v); _playDig('track'); }
            if (v > 0.35 && Math.random() < 0.3 * dt) emit(PUFF, t.x - s * 26 + (Math.random() - 0.5) * 44, rig.ground(t.x, t.z) + 3, t.z - c * 26 + (Math.random() - 0.5) * 44, { vy: 8, life: 0.8, s0: 2, s1: 9, color: [0.68, 0.54, 0.36], a: 0.35 });
            if (Math.random() < (turbo > 0 ? 0.8 : 0.06 + 0.12 * me.rev) * dt) { _v.set(-13, 64, -20).applyAxisAngle(_w.set(0, 1, 0), t.heading + turned).add(plane.position); emit(PUFF, _v.x, _v.y - RIDE, _v.z, { vx: (Math.random() - 0.5) * 6, vy: 20, vz: (Math.random() - 0.5) * 6, life: 1, s0: 2, s1: turbo > 0 ? 12 : 7, color: SMOKE, a: turbo > 0 ? 0.5 : 0.25 }); }
        },
        contact(solids) {
            const t = rig.t; if (!rig.air) { const hard = keepOut(t, POINTS, solids, rig.blocks, F); if (hard > 1.1) { addShake(0.12); _playKeyClick(); } }
            const { min, max } = solidWorld().arena.room; t.x = clamp(t.x, min[0] + 34, max[0] - 34); t.z = clamp(t.z, min[2] + 34, max[2] - 34); pose(); me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true,
        camera(dt, camera) { // behind her, and a little round to where the arm works
            const t = rig.t, k = SEAT[settings.cameraView] ?? 1, a = t.heading + clamp(turned, -1.8, 1.8) * 0.28, s = Math.sin(a), c = Math.cos(a), y = F + Math.max(-14, lift * 0.6);
            _v.set(t.x - s * EYE.back * k, y + EYE.up * k, t.z - c * EYE.back * k); camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.91, dt)); snap = false; camera.lookAt(_w.set(t.x + s * EYE.ahead, y + 6, t.z + c * EYE.ahead));
        },
        aim(origin, dir) { origin.copy(plane.position); const a = rig.t.heading + rig.cab; dir.set(Math.sin(a), 0, Math.cos(a)); },
        use(action) {
            if (action === 'fire') { called = true; if (!latch) { latch = true; press(); } }
            if (action === 'missile' && honk <= 0) { honk = HONK; _playDig('horn'); emit(RING, rig.t.x, F + 34, rig.t.z, { life: 0.7, s0: 20, s1: 230, color: [1, 0.9, 0.6], a: 0.5 }); if (rig.onHorn?.(rig.t) === false) _playEmptyClip(); }
            if (action === 'flares' && state.flareAmmo > 0) { state.flareAmmo = 0; state.flareReloadTimer = me.ammo.flare.reload; turbo = TURBO_FOR; _playDig('turbo'); }
            return true;
        },
        ammo: { flare: { max: 1, reload: 5 * TARGET_FPS } }, names: { flare: 'TURBO' },
        get keys() { return [['throttleUp yawLeft throttleDown yawRight', 'Drive and turn'], ['rollLeft rollRight pitchUp pitchDown Mouse', 'Turn the cab, bucket out and in'], ['fire', 'Dig; with a full bucket: tip it out'], ...(rig.quiet ? [] : [['missile', 'Horn: the Gypsosaur, once he runs, comes charging at it']]), ['flares', 'Turbo: a short burst of speed']]; },
        get touchHint() { return ['Stick: drive and turn', 'BUCKET: dig, or tip it out', ...(rig.quiet ? [] : ['HORN: the Gypsosaur comes charging at it']), 'Drag on the right: where the bucket goes']; },
        labels: { shoot: 'BUCKET', missile: 'HORN', flare: 'TURBO' },
        sound: { wave: 'sawtooth', hz: [32, 58], cut: [180, 600], beat: [9, 19], depth: 0.75, gain: [0.024, 0.05] }, debris: [0x1f9c98, 0x2a2e35, 0xf6b52a, 0xaeb8c2, 0xfff3dc, 0x26282b],
    };
    me.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3(); _e = new THREE.Euler(0, 0, 0, 'YXZ'); return me;
}
export const helaExcavator = excavator();
