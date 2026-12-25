/**
 * Burzymir the wrecking crane (toybox/rooms/blocks.js), as player/vehicle.js asks of one. He has no gun, and nothing here can wreck him. A ball of steel
 * hangs on his rope (sim/crane.js); what it runs into is the place's business (rig.strike, sim/blocks.js).
 *
 *   arrows, mouse     left and right turn the boom, up and down wind the rope in and out: how high the ball hits
 *   fire, held        a second rope pulls the ball back to him; let go and it swings, the harder the longer he has pulled
 *   missile           the brake off: the ball drops, straight through a roof; then the rope winds it up again
 *   flares            turbo
 *
 *   rig       what he and the place tell each other:
 *     t, y            where he is and how he moves (farmDrive.js); how high he stands (a bridge)
 *     cab, rope       how the boom is turned, how long the rope is · tip: where it begins
 *     hook            the ball, its middle (sim/crane.js); its y is measured from the ground, as is every height here
 *     pull            0 … 1: how far it is pulled back · drop: frames since the brake was let go, or −1
 *     mark            'good' | null, the colour of the ring under the ball
 *     drag            what lies before his tracks takes this share of his speed
 *     strike(hook)    told where the ball is, every step; may stop it
 *     deck(x, z)      how high the ground is there · fence(t): keeps him on it
 *     onSwing(k), onDrop()
 *     blocks          [{ x, z, r }] what he cannot drive through besides the solids
 *     shove(dx, dz), clear()
 *   aimAt({ x, z, y })       the co-pilot's hand on boom and rope (player/copilot/steer.js)
 */
import { _playEmptyClip, _playKeyClick, _playWreck } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { settings } from '../../core/settings.js';
import { PUFF, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { newHook, swing } from '../../sim/crane.js';
import { state } from '../../state.js';
import { TIP, wrecker as wreckerModel } from '../../toybox/rooms/blocksModels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { plane } from '../plane.js';
import { keepOut, newRide, roll } from './farmDrive.js';

const F = groundLevel, RIDE = 12, TURBO_FOR = 2.5 * TARGET_FPS, SEAT = { close: 0.84, normal: 1, far: 1.24 }, POINTS = [[0, 21, 22], [0, -21, 22]], EYE = { back: 256, up: 236, ahead: 150, side: 142 };
export const GEAR = Object.freeze({ speed: 2.1, back: 1.7, ease: 0.07, brake: 0.14, round: 36, creep: 0.026 });
export const BALL = 17, BOOM = Object.freeze({ out: TIP.out, up: TIP.up, turn: 0.04, soft: 0.16 }), ROPE = Object.freeze({ min: 52, max: 176, wind: 80, most: 2.2, start: 128 });
/** Pulling back: frames until it is all the way back, how far that is (radians), how hard the rope pulls, what he adds when he lets go. */
export const PULL = Object.freeze({ time: 46, angle: 1.12, hard: 0.035, whip: 1.5 });
/** The drop: how long the ball lies, how fast it is wound up again, when it may drop once more, how hard it is let go. CALM: a big swing goes on, a small one (`under` that speed) soon dies down. */
export const DROP = Object.freeze({ lies: 46, winds: 2.6, again: 60, kick: 2.6 }), CALM = Object.freeze({ own: 0.013, under: 2, small: 0.036, helped: 0.05 });
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), EXHAUST = [0.25, 0.25, 0.27];
const IDLE = 0xdfe8f0, GOOD = 0x6dff9a, BACK = 0xffb84a;

export const rig = {
    t: newRide(), y: 0, cab: 0, rope: ROPE.start, tip: { x: 0, y: TIP.up, z: 0 }, hook: newHook({ x: 0, y: TIP.up, z: 0 }, ROPE.start), pull: 0, drop: -1, slack: 0, mark: null, drag: 0, strike: null, deck: null, fence: null, onSwing: null, onDrop: null, blocks: [],
    shove(dx, dz) { rig.t.px += dx; rig.t.pz += dz; rig.pull = 0; addShake(0.35); },
    clear() { rig.strike = rig.deck = rig.fence = rig.onSwing = rig.onDrop = rig.mark = null; rig.drag = 0; rig.blocks.length = 0; },
};

function wrecker() {
    let m = null, ring = null, lane = null, called = false, pulling = false, turbo = 0, shake = 0, snap = true, rate = 0, wish = 0, want = null, creak = 0, rest = 0, _v = null, _w = null, _e = null, _up = null;
    const pose = () => { const t = rig.t; plane.position.set(t.x, F + RIDE + rig.y, t.z); plane.quaternion.setFromEuler(_e.set(0, t.heading, 0)); plane.updateMatrixWorld(true); };
    const point = () => { const a = rig.t.heading + rig.cab; rig.tip.x = rig.t.x + Math.sin(a) * BOOM.out; rig.tip.y = BOOM.up + rig.y; rig.tip.z = rig.t.z + Math.cos(a) * BOOM.out; };
    function boom(dt, input) {
        const t = rig.t; let wind = -input.mouseY * ROPE.wind;
        if (want) { wish = Math.atan2(want.x - t.x, want.z - t.z) - t.heading; if (want.y !== undefined) wind = clamp(rig.tip.y - want.y - rig.rope, -1.8 * dt, 1.8 * dt); } else wish -= input.mouseX * 1.3;
        const off = wrap(wish - rig.cab), most = BOOM.turn * (want ? 0.8 : 1); if (!want) { const lead = input.byKeys ? 0.09 : 0.3; wish = rig.cab + clamp(off, -lead, lead); }
        rate = near(rate, clamp(off * (want ? 0.2 : 0.4), -most, most), BOOM.soft, dt); rig.cab = wrap(rig.cab + rate * dt); rig.rope = clamp(rig.rope + clamp(wind, -ROPE.most * dt, ROPE.most * dt), ROPE.min, ROPE.max); if (Math.abs(wind) > 0.4 && (creak -= dt) <= 0) { creak = 9; _playWreck('winch'); }
        point(); const h = rig.hook, a = t.heading + rig.cab, s = Math.sin(a), c = Math.cos(a);
        if (rig.drop >= 0) { rig.drop += dt; pulling = false; rig.pull = 0; if (rig.drop > DROP.lies) { rig.slack = Math.max(0, rig.slack - DROP.winds * dt); if ((creak -= dt) <= 0) { creak = 9; _playWreck('winch'); } if (!rig.slack) rig.drop = -1; } }
        if (pulling) { // back to him, along the boom, and still
            if (!rig.pull) _playWreck('pull'); rig.pull = Math.min(1, rig.pull + dt / PULL.time); const f = PULL.angle * (0.25 + 0.75 * rig.pull), x = rig.tip.x - s * Math.sin(f) * rig.rope, y = rig.tip.y - Math.cos(f) * rig.rope, z = rig.tip.z - c * Math.sin(f) * rig.rope, keep = Math.pow(0.86, dt); h.vx = t.vx + (h.vx - t.vx) * keep + (x - h.x) * PULL.hard * dt; h.vy = h.vy * keep + (y - h.y) * PULL.hard * dt + 0.27 * dt; h.vz = t.vz + (h.vz - t.vz) * keep + (z - h.z) * PULL.hard * dt;
        } else if (rig.pull) { const k = rig.pull; rig.pull = 0; h.vx += s * k * PULL.whip; h.vz += c * k * PULL.whip; _playWreck('swing'); rig.onSwing?.(k); }
        h.l = rig.rope + rig.slack; swing(h, rig.tip, dt, { calm: pulling ? 0 : Math.hypot(h.vx - t.vx, h.vz - t.vz) < CALM.under ? CALM.small + (want ? CALM.helped : 0) : CALM.own, low: BALL, under: () => rig.deck?.(h.x, h.z) ?? 0 }); rig.strike?.(h); want = null;
    }
    function draw(dt) {
        const h = rig.hook, { ball, rope, line } = m; _v.set(rig.tip.x, F + rig.tip.y, rig.tip.z); ball.position.set(h.x, F + h.y, h.z); _w.copy(_v).sub(ball.position); const far = _w.length() || 1; _w.divideScalar(far); ball.quaternion.setFromUnitVectors(_up, _w);
        rope.position.copy(ball.position).addScaledVector(_w, BALL + 6); rope.quaternion.copy(ball.quaternion); rope.scale.set(1, Math.max(1, far - BALL - 6), 1);
        m.nose.getWorldPosition(_v); _w.copy(ball.position).sub(_v); const d = _w.length() || 1; line.visible = rig.pull > 0; line.position.copy(_v); line.quaternion.setFromUnitVectors(_up, _w.divideScalar(d)); line.scale.set(1, d, 1);
        ring.visible = !state._playerDown; const a = rig.t.heading + rig.cab, s = Math.sin(a), c = Math.cos(a), deck = rig.y > 1 ? rig.y : 0; ring.position.set(h.x, F + 3 + deck, h.z); ring.material.color.setHex(rig.mark === 'good' ? GOOD : IDLE); ring.material.opacity = rig.mark ? 0.95 : 0.5;
        lane.visible = rig.pull > 0.05; if (lane.visible) { lane.position.set(rig.tip.x + s * 12, F + 3 + deck, rig.tip.z + c * 12); lane.rotation.y = a; lane.scale.z = rig.rope * (0.35 + 0.6 * rig.pull); lane.material.color.setHex(rig.mark === 'good' ? GOOD : BACK); lane.material.opacity = 0.35 + 0.4 * rig.pull; }
    }
    const me = {
        id: 'wrecker', name: 'Burzymir the wrecking crane', sticks: 'drive', points: POINTS.map(([x, z, r]) => [x, r - RIDE + 4, z, r]).concat([[0, 38, -6, 24]]), velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() {
            m = wreckerModel(); m.root.position.y = -RIDE; const shape = new THREE.Shape(), hole = new THREE.Path(); shape.absarc(0, 0, 21, 0, Math.PI * 2); hole.absarc(0, 0, 17.6, 0, Math.PI * 2, true); shape.holes.push(hole);
            const flat = geo => { const g = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: IDLE, transparent: true, opacity: 0.6, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); g.renderOrder = 6; g.userData.noHit = true; return g; };
            ring = flat(new THREE.ShapeGeometry(shape, 30).rotateX(-Math.PI / 2)); const way = new THREE.Shape(); [[-7, 0], [7, 0], [7, 0.8], [17, 0.8], [0, 1], [-17, 0.8], [-7, 0.8]].forEach(([x, z], i) => (i ? way.lineTo(x, -z) : way.moveTo(x, -z))); lane = flat(new THREE.ShapeGeometry(way).rotateX(-Math.PI / 2)); return m.root;
        },
        board() { rig.cab = wish = rate = 0; rig.rope = ROPE.start; rig.pull = rig.slack = rig.y = 0; rig.drop = -1; scene.add(m.ball, m.rope, m.line, ring, lane); },
        leave() { scene.remove(m.ball, m.rope, m.line, ring, lane); },
        place(position, heading) { rig.t = newRide(position.x, position.z, heading); turbo = rate = rig.pull = rig.slack = 0; rig.drop = -1; wish = rig.cab; snap = true; rig.y = rig.deck?.(position.x, position.z) ?? 0; pose(); point(); rig.hook = newHook(rig.tip, rig.rope); },
        aimAt(p) { want = p; },
        fly(dt, input) {
            pulling = called; called = false; turbo -= dt; rest -= dt; const t = rig.t; roll(t, GEAR, input, dt, { load: Math.min(0.45, rig.drag), turbo: turbo > 0 }); rig.y = near(rig.y, rig.deck?.(t.x, t.z) ?? 0, 0.3, dt); boom(dt, input);
            m.house.rotation.y = rig.cab; draw(dt); const v = Math.abs(t.v) / GEAR.speed; me.rev = near(me.rev, Math.min(1, Math.max(v, Math.abs(rate) / BOOM.turn * 0.6, rig.pull * 0.9) + (turbo > 0 ? 0.25 : 0)), 0.08, dt); shake += (0.5 + v) * dt; m.house.position.y = Math.sin(shake * 1.7) * 0.3; m.house.rotation.x = near(m.house.rotation.x, -0.03 * rig.pull, 0.15, dt);
            m.tracks.forEach((q, i) => q.run((t.v + (i ? -1 : 1) * t.rate * 18) * dt)); m.beacon.material.emissiveIntensity = Math.sin(performance.now() / 130) > 0.2 ? 1.1 : 0.1;
            const s = Math.sin(t.heading), c = Math.cos(t.heading); if (Math.random() < (turbo > 0 ? 0.8 : 0.05 + 0.12 * me.rev) * dt) emit(PUFF, t.x - s * 24, F + 70 + rig.y, t.z - c * 24, { vx: (Math.random() - 0.5) * 6, vy: 20, vz: (Math.random() - 0.5) * 6, life: 1, s0: 2, s1: turbo > 0 ? 12 : 7, color: EXHAUST, a: turbo > 0 ? 0.5 : 0.22 });
        },
        contact(solids) {
            const t = rig.t, hard = keepOut(t, POINTS, solids, rig.blocks, F); if (hard > 1.1) { addShake(0.12); _playKeyClick(); } rig.fence?.(t);
            const { min, max } = solidWorld().arena.room; t.x = clamp(t.x, min[0] + 36, max[0] - 36); t.z = clamp(t.z, min[2] + 36, max[2] - 36); pose(); me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true,
        camera(dt, camera) { // behind him and to one side, so that neither the boom nor the ball that is pulled back hides what it will hit
            const t = rig.t, k = SEAT[settings.cameraView] ?? 1, a = t.heading + rig.cab * 0.8, s = Math.sin(a), c = Math.cos(a);
            _v.set(t.x - (s * EYE.back + c * EYE.side) * k, F + rig.y + EYE.up * k, t.z - (c * EYE.back - s * EYE.side) * k); camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.91, dt)); snap = false; camera.lookAt(_w.set(t.x + s * EYE.ahead, F + 52 + rig.y, t.z + c * EYE.ahead));
        },
        aim(origin, dir) { origin.copy(plane.position); const a = rig.t.heading + rig.cab; dir.set(Math.sin(a), 0, Math.cos(a)); },
        use(action) {
            if (action === 'fire') called = true;
            if (action === 'missile') { if (rig.drop >= 0 || rest > 0) _playEmptyClip(); else { rig.drop = 0; rest = DROP.again; rig.slack = Math.max(0, rig.tip.y - rig.rope + 4); rig.hook.vy = Math.min(rig.hook.vy, -DROP.kick); _playWreck('brake'); rig.onDrop?.(); } }
            if (action === 'flares' && state.flareAmmo > 0) { state.flareAmmo = 0; state.flareReloadTimer = me.ammo.flare.reload; turbo = TURBO_FOR; _playWreck('turbo'); }
            return true;
        },
        ammo: { flare: { max: 1, reload: 5 * TARGET_FPS } }, names: { flare: 'TURBO' },
        keys: [['throttleUp throttleDown', 'Forward / backward'], ['yawLeft yawRight', 'Turn left / right'], ['rollLeft rollRight', 'Turn the boom (or the mouse)'], ['pitchUp pitchDown', 'Ball higher / lower (or the mouse)'], ['fire', 'Hold: pull the ball back. Let go: it swings'], ['missile', 'Drop the ball, straight down'], ['flares', 'Turbo']],
        touchHint: ['Stick: drive and turn', 'SWING: hold, then let go', 'Drag on the right: boom and rope'], padHint: ['Left stick: drive and turn', 'Trigger: hold and let go · right stick: boom and rope'],
        labels: { shoot: 'SWING', missile: 'PLUNGE', flare: 'TURBO' },
        sound: { wave: 'sawtooth', hz: [30, 56], cut: [180, 600], beat: [8, 18], depth: 0.7, gain: [0.024, 0.05] }, debris: [0xd8402f, 0x2a2e35, 0xf6c12a, 0xaeb8c2, 0xfff3dc, 0x26282b],
    };
    me.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3(); _up = new THREE.Vector3(0, 1, 0); _e = new THREE.Euler(0, 0, 0, 'YXZ'); return me;
}
export const burzymirCrane = wrecker();
