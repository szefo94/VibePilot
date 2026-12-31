/**
 * Pufek the hovercraft (toybox/rooms/pond.js), as player/vehicle.js asks of one: a toy on a cushion of air. No gun, and nothing here can wreck him.
 * He has nothing to brake with but his fan: he glides (sim/ice.js glide), and whoever wants to stop has to think of it early.
 *
 *   fire              held: the blower, a jet of air behind him. It carries whatever lies there, and pushes him ahead a little
 *   flares            turbo
 *   the arrows        lean him over, and he slips sideways
 *
 *   rig       what the hovercraft and the pond tell each other:
 *     t           where he is and how he moves; y, vy: how high he has been thrown
 *     jet         the jet of this step (sim/ice.js inJet), or null: the blower is off · blown: frames it has been on
 *     pond        the oval he cannot leave, or null · under(x, z): something flat below him there, its height (the room sets it)
 *     tether      { x, z, r }: a line holds him no farther than r from there, or null
 *     behind      what counts lies behind him: the camera stays back and up (the room sets it)
 *     blocks      [{ x, z, r }] what he cannot drive through besides the solids
 *     toss(up, dx, dz, spin)      something has hit him from below
 *     spot(ahead, out), shove(dx, dz), clear()     as with the other machines
 *     game        a place where he plays by other rules (hockey: toybox/rooms/hockeyPlay.js), set before he is boarded, or null:
 *                 { fly(t, dt, input) → true: it has moved him, walls and all, and set `jet` · turbo: is he quicker just now · camera(dt, camera, t, snap) → true:
 *                   it has turned it · use(action) · ammo, names, keys, labels, touchHint: in place of his own (player/vehicle.js) }
 *   jetPuffs(jet, dt)     what one sees of a jet, his or another's
 */
import { _playKeyClick, _playPond } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { settings } from '../../core/settings.js';
import { PUFF, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { BLOWER, GEAR, glide, keepIn } from '../../sim/ice.js';
import { state } from '../../state.js';
import { hovercraft as model } from '../../toybox/rooms/pondModels.js';
import { plane } from '../plane.js';
import { keepOut } from './farmDrive.js';

const F = groundLevel, RIDE = 12, TURBO_FOR = 2 * TARGET_FPS, REACH = { close: 0.8, normal: 1, far: 1.3 }, POINTS = [[0, 26, 27], [0, -24, 27]], WHITE = [0.95, 0.97, 1];
/** The camera, and where it goes while he blows: back and up, to see what is behind him. */
const EYE = Object.freeze({ back: 168, up: 142, ahead: 80 }), LOOK = Object.freeze({ back: 330, up: 268, ahead: -96 });
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), mix = (a, b, k) => a + (b - a) * k;
const newGlide = (x = 0, z = 0, heading = 0) => ({ x, z, heading, rate: 0, v: 0, vx: 0, vz: 0, y: 0, vy: 0, spin: 0 });

export { BLOWER, GEAR };
export const rig = {
    t: newGlide(), jet: null, blown: 0, pond: null, under: null, tether: null, behind: false, blocks: [], game: null,
    spot: (ahead, out) => out.set(rig.t.x + Math.sin(rig.t.heading) * ahead, F, rig.t.z + Math.cos(rig.t.heading) * ahead),
    shove(dx, dz) { rig.t.vx += dx; rig.t.vz += dz; addShake(0.2); },
    toss(up, dx = 0, dz = 0, spin = 0) { const { t } = rig; t.vy = up; t.vx += dx; t.vz += dz; t.spin = spin; addShake(0.45); },
    clear() { rig.tether = null; rig.behind = false; rig.blocks.length = 0; },
};

export function jetPuffs({ x, z, dx, dz }, dt) {
    const way = Math.atan2(dx, dz); for (let i = 0; i < 3; i++) if (Math.random() < 0.8 * dt) { const a = (Math.random() - 0.5) * 0.55, v = 260 + Math.random() * 130, ds = Math.sin(way + a), dc = Math.cos(way + a), off = (Math.random() - 0.5) * 30; emit(PUFF, x + ds * 8 - dz * off, F + 8 + Math.random() * 18, z + dc * 8 + dx * off, { vx: ds * v, vy: 6 + Math.random() * 14, vz: dc * v, life: 0.55, s0: 3, s1: 15, color: WHITE, a: 0.34, drag: 0.8 }); }
}
const OWN = Object.freeze({ // what rig.game may replace
    ammo: { flare: { max: 1, reload: 5 * TARGET_FPS } }, names: { flare: 'TURBO' }, labels: { shoot: 'BLOW', flare: 'TURBO' },
    keys: [['throttleUp yawLeft throttleDown yawRight', 'Drive and turn. He glides on, so brake early'], ['rollLeft rollRight', 'Lean over: slip sideways'], ['fire', 'Hold: the blower, behind you'], ['flares', 'Turbo: a short burst of speed']],
    touchHint: ['Left stick: drive and turn. He glides on, so brake early', 'Right stick: slip sideways', 'BLOW: hold it down. The air goes out behind you'],
});

function hovercraft() {
    let m = null, blows = false, turbo = 0, snap = true, hiss = 0, lift = 0, lean = 0, pitch = 0, view = 0, age = 0, _v = null, _w = null;
    const pose = () => { const { t } = rig; plane.position.set(t.x, F + RIDE + lift + t.y, t.z); plane.quaternion.setFromEuler(new THREE.Euler(pitch, t.heading, lean, 'YXZ')); plane.updateMatrixWorld(true); };
    function blower(dt) {
        const { t } = rig, s = Math.sin(t.heading), c = Math.cos(t.heading);
        if (!blows) { rig.jet = null; rig.blown = 0; return; }
        rig.jet = { x: t.x - s * BLOWER.behind, z: t.z - c * BLOWER.behind, dx: -s, dz: -c, reach: BLOWER.reach, near: BLOWER.near, wide: BLOWER.wide }; rig.blown += dt;
        if ((hiss -= dt) <= 0) { hiss = 11; _playPond('blow'); }
        jetPuffs(rig.jet, dt);
    }
    const me = {
        id: 'hovercraft', name: 'Pufek the hovercraft', sticks: 'hover', flat: true, points: POINTS.map(([x, z, r]) => [x, r - RIDE, z, r]), velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() { m = model(); m.root.position.y = -RIDE; return m.root; },
        board() { rig.clear(); rig.jet = null; blows = false; view = 0; },
        place(position, heading) { rig.t = newGlide(position.x, position.z, heading); rig.jet = null; rig.blown = 0; turbo = 0; lean = pitch = lift = 0; snap = true; pose(); },
        fly(dt, input) {
            turbo = Math.max(0, turbo - dt); age += dt; const { t } = rig, air = t.y > 6;
            const own = !!rig.game?.fly(t, dt, input); if (own) turbo = rig.game.turbo ? 1 : 0; else { blower(dt); glide(t, GEAR, air ? { forward: 0, turn: 0, strafe: 0 } : input, dt, { turbo: turbo > 0, push: blows && !air ? BLOWER.recoil : 0 }); t.spin *= Math.pow(0.965, dt); t.heading += t.spin * dt; } blows = false;
            if (t.y > 0 || t.vy > 0) { t.y += t.vy * dt; t.vy -= 0.16 * dt; if (t.y <= 0) { t.y = 0; t.vy = t.vy < -1.6 ? -t.vy * 0.32 : 0; _playPond('flop'); for (let i = 0; i < 10; i++) { const a = i * 0.628; emit(PUFF, t.x + Math.sin(a) * 30, F + 4, t.z + Math.cos(a) * 30, { vx: Math.sin(a) * 70, vy: 8, vz: Math.cos(a) * 70, life: 0.6, s0: 3, s1: 11, color: WHITE, a: 0.6 }); } } }
            // Over a stone, or whatever else lies flat, the cushion lifts him
            lift = near(lift, rig.under?.(t.x, t.z) ?? 0, 0.14, dt); const side = -t.vx * Math.cos(t.heading) + t.vz * Math.sin(t.heading), ask = input.strafe ?? 0;
            lean = near(lean, Math.max(-0.3, Math.min(0.3, ask * 0.2 - t.rate * 2.2)), 0.1, dt); pitch = near(pitch, input.forward * 0.05 + (rig.jet ? 0.05 : 0), 0.08, dt);
            me.rev = near(me.rev, Math.min(1, 0.25 + 0.5 * Math.abs(input.forward) + 0.2 * Math.abs(ask) + (rig.jet ? 0.35 : 0) + (turbo > 0 ? 0.3 : 0)), 0.08, dt);
            m.pose(age, { rev: me.rev, turn: input.turn, blow: rig.jet ? 1 : 0, ask }, dt);
            // Powder from under his skirt, more of it where he drifts sideways
            if (!air && Math.random() < (0.1 + 0.16 * Math.hypot(t.vx, t.vz) + 0.3 * Math.abs(side)) * dt) { const a = Math.random() * 6.283; emit(PUFF, t.x + Math.sin(a) * 38, F + 3, t.z + Math.cos(a) * 42, { vx: Math.sin(a) * 40 + t.vx * 30, vy: 6, vz: Math.cos(a) * 40 + t.vz * 30, life: 0.7, s0: 2, s1: 10, color: WHITE, a: 0.4 }); }
            if (turbo > 0 && Math.random() < 0.8 * dt) { _v.set((Math.random() - 0.5) * 30, 22, -44).applyQuaternion(plane.quaternion).add(plane.position); emit(PUFF, _v.x, _v.y, _v.z, { vy: 10, life: 0.8, s0: 4, s1: 14, color: [1, 0.86, 0.6], a: 0.5 }); }
        },
        contact(solids) {
            if (rig.game) { pose(); me.velocity.set(rig.t.vx, 0, rig.t.vz); return; }
            const { t } = rig, hard = keepOut(t, POINTS, solids, rig.blocks, F); let hit = hard; if (hard > 0.02) { t.vx *= 0.55; t.vz *= 0.55; }
            if (rig.pond) hit = Math.max(hit, keepIn(t, rig.pond, 40, BLOWER.bounce));
            if (rig.tether) { const { x, z, r } = rig.tether, dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz) || 1; if (d > r) { const nx = dx / d, nz = dz / d, out = t.vx * nx + t.vz * nz; if (out > 0) { t.vx -= nx * out; t.vz -= nz * out; } const pull = Math.min(d - r, 1.6); t.x -= nx * pull; t.z -= nz * pull; } }
            if (hit > 1.2) { addShake(Math.min(0.3, 0.07 * hit)); _playKeyClick(); _playPond('bump'); } pose(); me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true,
        camera(dt, camera) {
            if (rig.game?.camera?.(dt, camera, rig.t, snap)) { snap = false; return; }
            const { t } = rig, k = REACH[settings.cameraView] ?? 1, s = Math.sin(t.heading), c = Math.cos(t.heading); view = near(view, rig.behind || rig.jet && rig.blown > 8 ? 1 : 0, rig.jet ? 0.06 : 0.035, dt);
            const back = mix(EYE.back, LOOK.back, view) * k, up = mix(EYE.up, LOOK.up, view) * k, ahead = mix(EYE.ahead, LOOK.ahead, view);
            _v.set(t.x - s * back, F + up, t.z - c * back); camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.91, dt)); snap = false; camera.lookAt(_w.set(t.x + s * ahead, F + 8, t.z + c * ahead));
        },
        aim(origin, dir) { origin.copy(plane.position); dir.set(Math.sin(rig.t.heading), 0, Math.cos(rig.t.heading)); },
        use(action) {
            if (rig.game) { rig.game.use(action); return true; }
            if (action === 'fire') blows = true;
            if (action === 'flares' && state.flareAmmo > 0) { state.flareAmmo = 0; state.flareReloadTimer = me.ammo.flare.reload; turbo = TURBO_FOR; _playPond('turbo'); }
            return true;
        },
        get ammo() { return rig.game?.ammo ?? OWN.ammo; }, get names() { return rig.game?.names ?? OWN.names; }, get labels() { return rig.game?.labels ?? OWN.labels; }, get keys() { return rig.game?.keys ?? OWN.keys; }, get touchHint() { return rig.game?.touchHint ?? OWN.touchHint; },
        get layout() { return rig.game?.layout ?? 'hovercraft'; },
        padSticks: ['Drive and slip sideways. He glides on, so brake early', 'Turn'], deckSticks: ['Drive and turn. He glides on, so brake early', 'Slip sideways'],
        sound: { wave: 'triangle', hz: [58, 104], cut: [260, 900], beat: [17, 31], depth: 0.4, gain: [0.03, 0.058] }, debris: [0xe8542f, 0xfff3e0, 0x2f3a4c, 0xf0b832, 0x4a5464, 0x26282b],
    };
    me.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3(); return me;
}
export const pufek = hovercraft();
