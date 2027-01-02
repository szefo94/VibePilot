/**
 * The ballista of the chestnut fort (toybox/rooms/hillfort.js), as player/vehicle.js asks of one: a big crossbow on four wheels with two chestnut
 * men to wind it. Nothing here can wreck it; a stone that lands on it only jams the bow for a while.
 *
 *   W A S D            drive and turn
 *   arrows, mouse      turn the bow. It snaps onto what it nearly points at; left alone, it follows the nearest enemy by itself
 *   fire               a bolt, as often as the bow is wound
 *   missile            a pot of burning pitch to where the bow aims, farther or nearer
 *   flares             the carnyx, a war horn: wakes towers that a stone has put out of work, and hurries those around
 *
 *   rig       what it and the fort tell each other:
 *     t                 where it is and how it moves (farmDrive.js)
 *     cab, yaw          how the bow is turned on it, and in the world · at: where a pot would come down
 *     level             how good the bow is (sim/siege.js BOW) · jam: frames until it works again · wound: 0 … 1
 *     targets()         [{ x, z, r, first, rest }] what it may snap onto, given by the fort; `first`: rather this than what walks; `rest`: only when the player points at it
 *     onBolt(x, z, yaw), onPot(x, z), onHorn(x, z)      callbacks of the stage; without one the key does nothing
 *     look              { eye, at, fov }: the camera looks there instead, as narrow as `fov` says; null: back behind the ballista
 *     high              seen from high up, to look over several lanes; false: from right behind the bow (the camera key, viewKey)
 *     blocks            [{ x, z, r }] what it cannot drive through besides the solids
 *     shove(dx, dz), clear()
 *   aimAt({ x, z })     the co-pilot's hand on the bow (player/copilot/steer.js)
 */
import { _playEmptyClip, _playHillfort, _playKeyClick } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { settings } from '../../core/settings.js';
import { PUFF, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { kids } from '../../game/kids.js';
import { BOW, POT, REACH } from '../../sim/siege.js';
import { state } from '../../state.js';
import { showNotification } from '../../ui/notifications.js';
import { ballistaModel } from '../../toybox/rooms/hillfortModels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { plane } from '../plane.js';
import { keepOut, newRide, roll, turnWheels, wheeled } from './farmDrive.js';

const F = groundLevel, RIDE = 12, SEAT = { close: 0.82, normal: 1, far: 1.28 }, POINTS = [[0, 20, 16], [0, 0, 16], [0, -22, 16]], EYE = { back: 84, up: 62, ahead: 330, over: 24 }, ABOVE = { back: 262, up: 290, ahead: 170, over: 12 };
export const GEAR = wheeled({ speed: 8.2, back: 5.2, ease: 0.085, brake: 0.18, steers: 30, fixed: -30 });
/** How near it has to point to snap on, how long the hand has to rest until the bow looks for somebody itself, how fast it turns then. */
export const AIM = Object.freeze({ snap: 0.16, child: 0.36, rests: 80, turn: 0.07 });
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export const rig = {
    t: newRide(), cab: 0, yaw: 0, at: { x: 0, z: 0 }, level: 1, jam: 0, wound: 1, high: true, blocks: [], targets: null, onBolt: null, onPot: null, onHorn: null, look: null,
    shove(dx, dz) { rig.t.px += dx; rig.t.pz += dz; addShake(0.3); },
    clear() { rig.look = rig.targets = rig.onBolt = rig.onPot = rig.onHorn = null; rig.blocks.length = 0; rig.jam = 0; },
};

function makeBallista() {
    let m = null, snap = true, idle = 999, cool = 0, blow = 0, lift = 0, lean = 0, height = 0, glance = 0, seen = null, open = 0, wide = 75, turned = 0, round = 0, reach = 240, want = null, ring = null, line = null, click = 0, _v = null, _w = null, _e = null;
    const pose = () => { const t = rig.t; plane.position.set(t.x, F + RIDE, t.z); plane.quaternion.setFromEuler(_e.set(0, t.heading, 0)); plane.updateMatrixWorld(true); };
    const list = () => rig.targets?.() ?? [], bearing = o => Math.atan2(o.x - rig.t.x, o.z - rig.t.z), dist = o => Math.hypot(o.x - rig.t.x, o.z - rig.t.z);
    /** The one the bow nearly points at, or null. */
    function caught() { let best = null, least = kids() ? AIM.child : AIM.snap; for (const o of list()) { const d = dist(o); if (d > REACH || d < 12) continue; const off = Math.abs(wrap(bearing(o) - rig.t.heading - rig.cab)) - (o.r ?? 10) / d; if (off < least) { least = off; best = o; } } return best; }
    const closest = () => list().reduce((a, o) => { if (o.rest) return a; const d = dist(o) - (o.first ? 60 : 0); return d < REACH && (!a || d < a.d) ? { d, o } : a; }, null)?.o ?? null;
    function aim(dt, input) {
        const pushed = Math.abs(input.mouseX) > 0.004 || Math.abs(input.mouseY) > 0.02; idle = pushed ? 0 : idle + dt; const before = rig.t.heading + rig.cab; let to = null;
        if (want) { to = want; idle = AIM.rests; } else if (pushed) { rig.cab = wrap(rig.cab - input.mouseX * 1.35); reach = clamp(reach + input.mouseY * 180, 70, POT.range); } else if (idle > AIM.rests) to = closest();
        if (to) { rig.cab = wrap(rig.cab + clamp(wrap(bearing(to) - before), -AIM.turn * dt, AIM.turn * dt)); reach = near(reach, clamp(dist(to), 70, POT.range), 0.15, dt); }
        want = null; const o = caught(); rig.caught = o; rig.yaw = o ? bearing(o) : rig.t.heading + rig.cab; const r = o && !pushed ? clamp(dist(o), 70, POT.range) : reach; rig.at.x = rig.t.x + Math.sin(rig.yaw) * r; rig.at.z = rig.t.z + Math.cos(rig.yaw) * r;
    }
    function shoot() {
        if (!rig.onBolt) return; if (rig.jam > 0) { if (click <= 0) { click = 26; _playEmptyClip(); } return; } if (cool > 0) return;
        cool = BOW[rig.level].rate; rig.wound = 0; addShake(0.05); _playHillfort('bolt'); rig.onBolt(rig.t.x + Math.sin(rig.yaw) * 20, rig.t.z + Math.cos(rig.yaw) * 20, rig.yaw);
    }
    function marks() { // a line of sight on the ground, and the ring where pitch would land
        const on = !!rig.onBolt && !state._playerDown; line.visible = on; ring.visible = on && !!rig.onPot; if (!on) return; const far = rig.caught ? Math.min(REACH, dist(rig.caught)) : REACH;
        line.position.set(rig.t.x + Math.sin(rig.yaw) * 34, F + 3.4, rig.t.z + Math.cos(rig.yaw) * 34); line.rotation.y = rig.yaw; line.scale.z = Math.max(4, far - 34); line.material.color.setHex(rig.jam > 0 ? 0x8a8a8a : rig.caught ? 0xff8a3a : 0xfff0c0); line.material.opacity = rig.caught ? 0.75 : 0.4;
        const ready = state.missileAmmo > 0; ring.position.set(rig.at.x, F + 3.6, rig.at.z); ring.scale.setScalar(ready ? POT.r : 12); ring.material.color.setHex(ready ? 0xff8a3a : 0x9a9488); ring.material.opacity = ready ? 0.6 : 0.35;
    }
    const me = {
        id: 'ballista', name: 'The ballista', sticks: 'drive', gear: GEAR, points: POINTS.map(([x, z, r]) => [x, r - RIDE + 4, z, r]).concat([[0, 20, 6, 16]]), velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() {
            m = ballistaModel(); m.root.position.y = -RIDE; const flatLook = { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8 };
            ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff8a3a, ...flatLook })); line = new THREE.Mesh(new THREE.PlaneGeometry(3, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xfff0c0, ...flatLook })); for (const o of [ring, line]) { o.renderOrder = 6; o.userData.noHit = true; o.visible = false; } return m.root;
        },
        board() { rig.cab = 0; reach = 240; scene.add(ring, line); }, leave() { scene.remove(ring, line); },
        place(position, heading) { rig.t = newRide(position.x, position.z, heading); rig.cab = 0; turned = 0; idle = 999; cool = 0; rig.wound = 1; snap = true; pose(); },
        aimAt(p) { want = p; }, aimed: (x, z) => Math.abs(wrap(Math.atan2(x - rig.t.x, z - rig.t.z) - rig.yaw)) < 0.05,
        fly(dt, input) {
            const t = rig.t; click -= dt; blow = Math.max(0, blow - dt); roll(t, GEAR, input, dt); plane.position.set(t.x, F + RIDE, t.z); aim(dt, input); cool = Math.max(0, cool - dt); rig.wound = 1 - cool / BOW[rig.level].rate; marks();
            turned += wrap(rig.yaw - t.heading - turned) * (1 - Math.pow(0.6, dt)); const v = Math.abs(t.v) / GEAR.speed, k = rig.wound; lift += v * 0.3 * dt; lean = near(lean, clamp(-t.rate * t.v * 0.9, -0.08, 0.08), 0.14, dt); me.rev = near(me.rev, v, 0.09, dt);
            m.body.position.y = Math.sin(lift * 1.3) * 0.5 * v; m.body.rotation.z = lean; m.bow.rotation.y = turned; m.bow.rotation.x = -0.05 - 0.12 * Math.max(0, 1 - k * 5); m.bow.position.z = 2 - 3 * Math.max(0, 1 - k * 5) * Math.cos(turned); m.draw(rig.jam > 0 ? 0.25 : Math.min(1, k * 1.15)); m.loaded(k > 0.55 && rig.jam <= 0); m.level(rig.level); turnWheels(m.wheels, t, GEAR, dt);
            m.crew.forEach((c, i) => { const s = k < 0.99 ? Math.sin(k * 20 + i * Math.PI) : 0; c.arms.forEach((a, j) => { a.rotation.x = blow > 0 && !i ? -2.4 : -0.9 + 0.6 * s * (j ? 1 : -1); }); c.head.rotation.y = 0.5 * Math.sin(lift * 0.2 + i * 2 + performance.now() / 1400); });
            if (rig.jam > 0 && Math.random() < 0.3 * dt) emit(PUFF, t.x, F + 34, t.z, { vy: 16, life: 0.9, s0: 3, s1: 12, color: [0.6, 0.56, 0.5], a: 0.5 });
            if (v > 0.4 && Math.random() < 0.2 * dt) emit(PUFF, t.x - Math.sin(t.heading) * 26 + (Math.random() - 0.5) * 30, F + 3, t.z - Math.cos(t.heading) * 26 + (Math.random() - 0.5) * 30, { vy: 7, life: 0.8, s0: 2, s1: 8, color: [0.6, 0.47, 0.3], a: 0.26 });
        },
        contact(solids) {
            const t = rig.t, hard = keepOut(t, POINTS, solids, rig.blocks, F); if (hard > 1.1) { addShake(0.1); _playKeyClick(); }
            const { min, max } = solidWorld().arena.room; t.x = clamp(t.x, min[0] + 34, max[0] - 34); t.z = clamp(t.z, min[2] + 34, max[2] - 34); pose(); me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true,
        camera(dt, camera) { // behind it, high up or right over the crew's heads, and round to where the bow points: the lower, the more
            const t = rig.t, k = SEAT[settings.cameraView] ?? 1, turnTo = clamp(turned, -1.9, 1.9) * (0.62 - 0.4 * height); round = snap ? turnTo : near(round, turnTo, 0.06, dt); const a = t.heading + round, s = Math.sin(a), c = Math.cos(a); height = snap ? +rig.high : near(height, rig.high ? 1 : 0, 0.05, dt); const at = key => EYE[key] + (ABOVE[key] - EYE[key]) * height;
            _v.set(t.x - s * at('back') * k, F + at('up') * k, t.z - c * at('back') * k); _w.set(t.x + s * at('ahead'), F + at('over'), t.z + c * at('ahead')); glance = snap ? 0 : near(glance, rig.look ? 1 : 0, 0.09, dt); open = snap ? 0 : near(open, rig.look && glance > 0.9 ? 1 : 0, 0.1, dt); if (rig.look?.fov) wide = rig.look.fov; if (rig.look) { seen.copy(rig.look.at); _v.copy(rig.look.eye); } camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(rig.look ? 0.9 : 0.92, dt)); snap = false; camera.lookAt(_w.lerp(seen, glance));
        },
        /** The spyglass: how narrow the view is now (player/camera.js); null: as always. */
        fov: usual => (open > 0.004 ? usual * Math.pow(wide / usual, open) : null),
        /** The camera key, and VIEW on a phone: from above ↔ right behind the bow. */
        view() { rig.high = !rig.high; return rig.high ? 'Camera: above the field' : 'Camera: right behind the ballista'; },
        viewKey: 'Camera: above the field or right behind the ballista',
        aim(origin, dir) { origin.copy(plane.position); dir.set(Math.sin(rig.yaw), 0, Math.cos(rig.yaw)); },
        use(action) {
            if (action === 'fire') shoot();
            if (action === 'missile' && rig.onPot && state.missileAmmo > 0) { state.missileAmmo = 0; state.missileReloadTimer = me.ammo.missile.reload; _playHillfort('lob'); rig.onPot(rig.at.x, rig.at.z); }
            if (action === 'flares' && rig.onHorn && state.flareAmmo > 0) { state.flareAmmo = 0; state.flareReloadTimer = me.ammo.flare.reload; blow = 70; _playHillfort('carnyx'); rig.onHorn(rig.t.x, rig.t.z); }
            if (action === 'bomb') showNotification(me.view(), false, { local: true });
            return true;
        },
        ammo: { missile: { max: 1, reload: 12 * TARGET_FPS }, flare: { max: 1, reload: 15 * TARGET_FPS } }, names: { missile: 'TAR', flare: 'CARNYX' },
        keys: [['throttleUp yawLeft throttleDown yawRight', 'Drive and turn. Drive onto a price tag to buy'], ['rollLeft rollRight pitchUp pitchDown Mouse', 'Turn the bow. Left alone, it aims by itself'], ['fire', 'Hold: shoot bolts, also at the red discs in the apple trees'], ['missile', 'Pot of burning pitch: it lands in the orange ring'], ['flares', 'War horn: wakes the towers near you and hurries them for a while']],
        touchHint: ['Stick: drive and turn. Drive onto a price tag to buy', 'BOLT: hold it down. The bow aims by itself', 'TAR: a burning pot into the orange ring', 'CARNYX: wakes the towers near you and hurries them', 'CAMERA: above the field or right behind the ballista', 'Drag on the right: turn the bow yourself'],
        labels: { shoot: 'BOLT', missile: 'TAR', flare: 'CARNYX', bomb: 'CAMERA' },
        sound: { wave: 'triangle', hz: [30, 58], cut: [160, 480], beat: [7, 16], depth: 0.7, gain: [0.014, 0.034] }, debris: [0x8a6844, 0x6a4c32, 0xe2c490, 0x3f6fb0, 0x6b2f14, 0xe2b048],
    };
    me.velocity = new THREE.Vector3(); seen = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3(); _e = new THREE.Euler(0, 0, 0, 'YXZ'); return me;
}
export const chestnutBallista = makeBallista();
