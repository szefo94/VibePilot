/**
 * The Cyclops (toybox/rooms/roztocze.js), as player/vehicle.js asks of one: a grab loader of the kind Polish farms call "cyklop", mounted on a
 * small tractor. He has no gun, and nothing here can wreck him. His arm turns all the way round, so he can load a wagon without driving to it.
 *
 *   arrows, mouse     left and right turn the arm, up and down put it out and in
 *   fire              one press: the grab goes down and takes what lies there; with something in it, it lets go, or takes more if there is more in the ring that fits
 *   missile           the horn (rig.onHorn)
 *   flares            turbo
 *
 *   rig       what he and the place tell each other:
 *     t            where he is and how he moves (farmDrive.js)
 *     cab, reach   how the arm is turned against the tractor, and how far out the grab is · at: the point under it
 *     hand         the tips of the grab, in the world
 *     full         is there something in it? The place says so
 *     busy         the grab is at work: { kind: 'take' | 'drop', t, len }, else null
 *     onTake(x, z), onDrop(x, z)    the grab closes, or opens, over that point
 *     mark(x, z)   → 'take' | 'drop' | null: what a press would do there: the colour of the ring
 *     over(x, z)   how high the ground, or what the grab has to clear, is there above the floor
 *     ground, level, onHorn, horn, blocks, shove(dx, dz), clear()    as with the farm machines (farm.js)
 *   aimAt({ x, z })          the co-pilot's hand on the arm (player/copilot/steer.js) · aimed(x, z): how far off the grab is
 */
import { _playFarm, _playKeyClick } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { settings } from '../../core/settings.js';
import { PUFF, RING, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { state } from '../../state.js';
import { ARM, SIZE, cyclops as model } from '../../toybox/rooms/roztoczeModels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { plane } from '../plane.js';
import { climb, lie } from './farm.js';
import { keepOut, newRide, roll, turnWheels, wheeled } from './farmDrive.js';

const F = groundLevel, RIDE = 12, HONK = 40, TURBO_FOR = 2 * TARGET_FPS, SEAT = { close: 0.82, normal: 1, far: 1.28 }, POINTS = [[0, 20, 15], [0, -18, 20]], EYE = { back: 178, up: 172, ahead: 60 };
export const GEAR = wheeled({ speed: 1.8, back: 1.4, ease: 0.07, brake: 0.14, steers: 22.3, fixed: -16.7, lock: 0.64 });
/** How long the grab is at work, and when in that time it closes or opens. How fast the arm follows the co-pilot. How high the grab hangs over what is under it. */
export const GRAB = Object.freeze({ take: 42, shuts: 20, drop: 24, opens: 9, turn: 0.07, out: 2.4, hangs: 38 });
const COLOR = { take: 0x7dffa0, drop: 0x6dc8ff }, IDLE = 0xffe27a, SMOKE = [0.25, 0.25, 0.27];
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export const rig = {
    t: newRide(), cab: 0.9, reach: 96, at: { x: 0, z: 0 }, hand: { x: 0, y: 0, z: 0 }, full: false, busy: null, onTake: null, onDrop: null, mark: null, over: null, ground: null, onHorn: null, horn: null, blocks: [],
    level: (x, z) => F + (rig.ground?.(x, z) ?? 0),
    shove(dx, dz) { rig.t.px += dx; rig.t.pz += dz; addShake(0.25); },
    clear() { rig.onTake = rig.onDrop = rig.mark = rig.over = rig.onHorn = rig.horn = null; rig.blocks.length = 0; },
};
const post = t => [t.x + Math.sin(t.heading) * ARM.back, t.z + Math.cos(t.heading) * ARM.back];
/** Which way and how far the arm has to go for the grab to be over (x, z): { cab, reach }. */
export function armTo(t, x, z) { const [px, pz] = post(t); return { cab: wrap(Math.atan2(x - px, z - pz) - t.heading), reach: Math.hypot(x - px, z - pz) }; }

function cyclops() {
    let m = null, ring = null, latch = false, called = false, honk = 0, turbo = 0, shake = 0, snap = true, turned = 0.9, out = 96, high = 60, shut = 0, want = null, _v = null, _w = null; const on = { y: F, pitch: 0, roll: 0, up: 0 }, _e = new THREE.Euler(0, 0, 0, 'YXZ');
    const pose = () => { const t = rig.t; lie(t, rig.level, on); plane.position.set(t.x, on.y + RIDE, t.z); plane.quaternion.setFromEuler(_e.set(on.pitch, t.heading, on.roll)); plane.updateMatrixWorld(true); };
    const aim = () => { const a = rig.t.heading + rig.cab, [px, pz] = post(rig.t); rig.at.x = px + Math.sin(a) * rig.reach; rig.at.z = pz + Math.cos(a) * rig.reach; };
    const over = (x, z) => F + (rig.over?.(x, z) ?? rig.ground?.(x, z) ?? 0);
    function press() { if (rig.busy) return; const kind = rig.full && rig.mark?.(rig.at.x, rig.at.z) !== 'take' ? 'drop' : 'take'; rig.busy = { kind, t: 0, len: GRAB[kind], done: false, x: rig.at.x, z: rig.at.z }; _playFarm('grab'); }
    function arm(dt) {
        const b = rig.busy; let floor = over(rig.at.x, rig.at.z), y = floor + GRAB.hangs, close = rig.full ? 0.72 : 0.1;
        if (b) {
            b.t += dt; if (b.kind === 'take') { y = b.t < GRAB.shuts + 5 ? floor + 2 : floor + GRAB.hangs; close = b.t < GRAB.shuts - 5 ? 0 : rig.full || b.t < GRAB.shuts + 10 ? 0.72 : 0.1; } else { y = floor + GRAB.hangs - 12; close = b.t < GRAB.opens ? 0.72 : 0; }
            if (!b.done && b.t >= (b.kind === 'take' ? GRAB.shuts : GRAB.opens)) { b.done = true; if (b.kind === 'take') rig.onTake?.(b.x, b.z); else rig.onDrop?.(b.x, b.z); } if (b.t >= b.len) rig.busy = null;
        }
        // The arm is drawn on a machine that leans; its grab hangs over the same point all the same
        turned += wrap(rig.cab - turned) * (1 - Math.pow(0.5, dt)); out = near(out, rig.reach, 0.4, dt); high = near(high, y - on.y, b ? 0.22 : 0.14, dt); shut = near(shut, close, 0.3, dt);
        m.house.rotation.y = turned; const lean = Math.sin(on.pitch) * -Math.cos(turned) * out + Math.sin(on.roll) * Math.sin(turned) * out; m.pose({ reach: out, y: high - lean + Math.sin(on.pitch) * ARM.back, shut });
        const a = rig.t.heading + turned, [px, pz] = post(rig.t); rig.hand.x = px + Math.sin(a) * out; rig.hand.z = pz + Math.cos(a) * out; rig.hand.y = on.y + high;
    }
    const me = {
        id: 'cyclops', name: 'The Cyclops, a loader with a grab', sticks: 'drive', gear: GEAR, points: POINTS.map(([x, z, r]) => [x, r - RIDE + 6, z, r]).concat([[0, 34, -30, 20]]), velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() {
            m = model(); m.root.position.y = -RIDE; m.root.scale.setScalar(SIZE);
            const shape = new THREE.RingGeometry(17, 20.5, 40).rotateX(-Math.PI / 2); ring = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: IDLE, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); ring.add(new THREE.Mesh(new THREE.CircleGeometry(2.6, 16).rotateX(-Math.PI / 2), ring.material)); ring.renderOrder = 6; ring.userData.noHit = true; return m.root;
        },
        board() { rig.cab = turned = 0.9; rig.reach = out = 96; rig.busy = null; rig.full = false; scene.add(ring); },
        leave() { scene.remove(ring); rig.busy = null; },
        place(position, heading) { rig.t = newRide(position.x, position.z, heading); turbo = 0; snap = true; pose(); aim(); },
        aimAt(p) { want = p; }, aimed: (x, z) => Math.hypot(rig.at.x - x, rig.at.z - z), get holds() { return rig.full; },
        fly(dt, input) {
            if (!called) latch = false; called = false; honk -= dt; turbo -= dt; const t = rig.t;
            roll(t, GEAR, input, dt, { load: Math.min(0.7, (rig.ground ? climb(on.up * Math.sign(t.v || 1), 0) : 0) + (rig.busy ? 0.3 : 0)), turbo: turbo > 0 });
            if (!rig.busy) {
                if (want) { const w = armTo(t, want.x, want.z); rig.cab = wrap(rig.cab + clamp(wrap(w.cab - rig.cab), -GRAB.turn * dt, GRAB.turn * dt)); rig.reach += clamp(clamp(w.reach, ARM.near, ARM.far) - rig.reach, -GRAB.out * dt, GRAB.out * dt); }
                else { rig.cab = wrap(rig.cab - input.mouseX * 1.35); rig.reach = clamp(rig.reach + input.mouseY * 80, ARM.near, ARM.far); }
            }
            want = null; aim(); arm(dt); const what = rig.busy ? null : rig.mark?.(rig.at.x, rig.at.z) ?? null; ring.visible = !state._playerDown; ring.position.set(rig.at.x, over(rig.at.x, rig.at.z) + 2.5, rig.at.z); ring.material.color.setHex(COLOR[what] ?? IDLE); ring.material.opacity = what ? 0.95 : 0.6; ring.scale.setScalar(what ? 1.1 + 0.08 * Math.sin(performance.now() / 110) : 1);
            const v = Math.abs(t.v) / GEAR.speed; me.rev = near(me.rev, Math.min(1, Math.max(v, rig.busy ? 0.7 : 0) + (turbo > 0 ? 0.3 : 0)), 0.08, dt); shake += (0.5 + v) * dt; m.body.position.y = Math.sin(shake * 1.7) * 0.5; turnWheels(m.wheels, t, GEAR, dt, SIZE);
            const s = Math.sin(t.heading), c = Math.cos(t.heading); if (v > 0.4 && Math.random() < 0.2 * dt) emit(PUFF, t.x - s * 24 + (Math.random() - 0.5) * 34, on.y + 3, t.z - c * 24 + (Math.random() - 0.5) * 34, { vy: 8, life: 0.8, s0: 2, s1: 8, color: [0.72, 0.62, 0.46], a: 0.32 });
            if (Math.random() < (turbo > 0 ? 0.9 : 0.05 + 0.14 * me.rev) * dt) { _v.set(5, 54, 25).applyQuaternion(plane.quaternion).add(plane.position); emit(PUFF, _v.x, _v.y - RIDE, _v.z, { vx: (Math.random() - 0.5) * 6, vy: 22, vz: (Math.random() - 0.5) * 6, life: 1.1, s0: 2, s1: turbo > 0 ? 13 : 8, color: SMOKE, a: turbo > 0 ? 0.5 : 0.26 }); }
        },
        contact(solids) {
            const t = rig.t, hard = keepOut(t, POINTS, solids, rig.blocks, rig.level(t.x, t.z)); if (hard > 1.1) { addShake(0.12); _playKeyClick(); }
            const { min, max } = solidWorld().arena.room; t.x = clamp(t.x, min[0] + 34, max[0] - 34); t.z = clamp(t.z, min[2] + 34, max[2] - 34); pose(); me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true,
        camera(dt, camera) { // behind him and rather high, a good way round to where the grab hangs
            const t = rig.t, k = SEAT[settings.cameraView] ?? 1, a = t.heading + clamp(turned, -2.4, 2.4) * 0.45, s = Math.sin(a), c = Math.cos(a); _v.set(t.x - s * EYE.back * k, 0, t.z - c * EYE.back * k); _v.y = Math.max(on.y + EYE.up * k, rig.level(_v.x, _v.z) + 60); camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.91, dt)); snap = false; camera.lookAt(_w.set(t.x + s * EYE.ahead, on.y + 8, t.z + c * EYE.ahead));
        },
        aim(origin, dir) { origin.copy(plane.position); const a = rig.t.heading + rig.cab; dir.set(Math.sin(a), 0, Math.cos(a)); },
        use(action) {
            if (action === 'fire') { called = true; if (!latch) { latch = true; press(); } }
            if (action === 'missile' && honk <= 0) { honk = HONK; _playFarm('horn.cyclops'); emit(RING, rig.t.x, on.y + 34, rig.t.z, { life: 0.7, s0: 20, s1: 210, color: [1, 0.9, 0.5], a: 0.5 }); rig.onHorn?.(rig.t); }
            if (action === 'flares' && state.flareAmmo > 0) { state.flareAmmo = 0; state.flareReloadTimer = me.ammo.flare.reload; turbo = TURBO_FOR; _playFarm('turbo'); }
            return true;
        },
        ammo: { flare: { max: 1, reload: 5 * TARGET_FPS } }, names: { flare: 'TURBO' },
        keys: [['throttleUp yawLeft throttleDown yawRight', 'Drive and turn'], ['rollLeft rollRight pitchUp pitchDown Mouse', 'Arm left and right, out and in'], ['fire', 'Grab: takes the bales in the ring, and lets go of them'], ['missile', 'Horn: calls the wagon; beside the tractor you change over to it'], ['flares', 'Turbo: a short burst of speed']],
        touchHint: ['Stick: drive and turn', 'GRAB: takes the bales in the ring, and lets go of them', 'HORN: calls the wagon; beside the tractor you change over to it', 'Drag on the right: the arm'],
        labels: { shoot: 'GRAB', missile: 'HORN', flare: 'TURBO' },
        sound: { wave: 'square', hz: [30, 60], cut: [170, 560], beat: [8, 20], depth: 0.85, gain: [0.022, 0.05] }, debris: [0x4f7ea8, 0xf0b32a, 0x2a2e35, 0xaeb8c0, 0xf3e6c6, 0x26282b],
    };
    me.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3(); return me;
}
export const cyclopsLoader = cyclops();
