/**
 * The wind-up submarine (player/vehicle.js). It goes where it looks: the mouse, ↑ ↓ and the turning keys move the look, W and S
 * drive along it, and it glides to a halt by itself. It shoots corks and torpedoes; the bomb key is its sonar.
 *
 *   sonar.on(fn)     fn(position) at every ping: a room lets it show things (SONAR: how far and how fast the ring runs)
 *   sonar.means      what it is good for in this place, for the key list: the room writes it
 *   sonar.at, .r     where the ring started and how far it has come
 *   sonar.passes(p)  does the ring go over the point p in this step?
 *   lid(y)           the water's surface: it does not get out of it. Set by the room when it is entered
 */
import { _playCollectCyan, playNote } from '../../audio.js';
import { smooth } from '../../toybox/rooms/spaceKit.js';
import { ball, cyl, p } from '../../toybox/models.js';
import { cushion, tube } from '../../world/roomKit.js';
import { GLOW, PUFF, emit } from '../../effects/particles.js';
import { scene } from '../../core/scene.js';
import { state } from '../../state.js';
import { TARGET_FPS } from '../../config.js';
import { plane } from '../plane.js';
import { helm, near, pose } from './helm.js';

const TAU = Math.PI * 2, SPEED = 1.25, ASTERN = 0.6, TURN = 0.034, LIFT = 0.026;
const YELLOW = 0xf4bd2a, RED = 0xd8412f, BRASS = 0xd6a24a, GLASS = 0x9fe6ff, DARK = 0x2e3238;
export const SONAR = Object.freeze({ reach: 460, speed: 1.8, wait: 270 }); // (the ring takes 4.2 s to its end, and is not cut short by the next ping)
const aim = helm({ up: 1.05, down: 1.05 }), _d = { v: null }, listeners = [];
let screw = null, key = null, ring = null, ringR = Infinity, ringWas = 0, roof = Infinity, lean = 0, ringAt = null;

export const lid = y => { roof = y; };
export const sonar = {
    on: fn => { listeners.push(fn); },
    means: 'Sonar: shows what is hidden',
    get running() { return ringR < SONAR.reach; }, get at() { return ringAt; }, get r() { return ringR; },
    passes(q) { if (ringR >= SONAR.reach) return false; const d = q.distanceTo(ringAt); return d <= ringR && d > ringWas; },
    ping() {
        if (state.bombAmmo <= 0) return false;
        state.bombAmmo = 0; state.bombReloadTimer = SONAR.wait;
        ringAt.copy(plane.position); ringR = 6; ringWas = 0; ring.visible = true; ring.position.copy(ringAt);
        playNote(88, 0.9); playNote(76, 0.35);
        for (const fn of listeners) fn(ringAt);
        return true;
    },
};

function build() {
    const g = new THREE.Group(), kit = smooth('sub');
    const hull = kit('hull', () => [
        p(ball(6.6, 26), YELLOW, 0, 0, 0, { sz: 2.05 }), p(new THREE.TorusGeometry(6.55, 0.5, 8, 34), RED, 0, 0, 1), p(new THREE.TorusGeometry(5.4, 0.42, 8, 30), RED, 0, 0, -7.6),
        p(cushion(5.6, 7, 9.5, 2.4), YELLOW, 0, 7.4, 0.6), p(cushion(6.4, 1.2, 10.4, 0.6), RED, 0, 11, 0.6), p(cyl(0.7, 0.7, 6, 10), BRASS, 0, 13.6, 2), p(cyl(0.8, 0.8, 3, 10), BRASS, 0, 16.4, 3, { rx: Math.PI / 2 }),
        ...[-1, 1].flatMap(s => [-5, 0, 5].flatMap(z => { const r = 6.5 * Math.sqrt(1 - (z / 13.6) ** 2); return [p(new THREE.TorusGeometry(1.7, 0.45, 8, 20), BRASS, s * (r - 0.15), 1, z, { ry: Math.PI / 2 }), p(cyl(1.5, 1.5, 0.5, 18), GLASS, s * (r - 0.1), 1, z, { rz: Math.PI / 2 })]; })),
        ...[-1, 1].map(s => p(cushion(7, 0.9, 4, 0.4), RED, s * 6, 0, -9.6)), p(cushion(0.9, 7, 4, 0.4), RED, 0, 4.6, -10), p(cushion(0.9, 5, 4, 0.4), RED, 0, -4.4, -10),
        p(cyl(2.6, 3.1, 2.2, 20), BRASS, 0, 0, 13.4, { rx: Math.PI / 2 }), p(ball(2.3, 16), 0xfff3c4, 0, 0, 14.2, { sz: 0.5 }), p(tube([[-4, -5.4, 9], [-4, -7, 2], [-4, -5.6, -5]], 0.5, 10), DARK), p(tube([[4, -5.4, 9], [4, -7, 2], [4, -5.6, -5]], 0.5, 10), DARK),
    ], { roughness: 0.28 });
    screw = kit('screw', () => [p(ball(1.2, 12), BRASS), ...[0, 1, 2].map(i => p(ball(2.2, 12), BRASS, Math.sin(i / 3 * TAU) * 2.4, Math.cos(i / 3 * TAU) * 2.4, 0, { sz: 0.2, sx: 0.75, rz: -i / 3 * TAU }))], { metalness: 0.5, roughness: 0.25 });
    screw.position.z = -14.6;
    key = kit('key', () => [p(cyl(0.6, 0.6, 5, 10), BRASS, 0, 2.4), ...[-1, 1].map(s => p(new THREE.TorusGeometry(1.5, 0.5, 8, 18), BRASS, s * 1.7, 6))], { metalness: 0.5, roughness: 0.25 });
    key.position.set(0, 5, -6.4);
    g.add(hull, screw, key);
    sub.materials.push(hull.material, screw.material, key.material);
    ring = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } },
        vertexShader: 'varying vec3 n; varying vec3 v; void main() { vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
        fragmentShader: 'uniform float k; varying vec3 n; varying vec3 v; void main() { float e = pow(1.0 - abs(dot(normalize(n), normalize(v))), 3.0); gl_FragColor = vec4(vec3(0.35, 1.0, 0.85) * k * (0.05 + 0.6 * e), 1.0); }' }));
    ring.frustumCulled = false; ring.visible = false; scene.add(ring); ringAt = new THREE.Vector3(); _d.v = new THREE.Vector3();
    return g;
}

const sub = {
    id: 'sub', name: 'Submarine', sticks: 'dive', points: [[0, 0, 6.5, 6.4], [0, 0, -6.5, 6.4], [0, 8, 1, 4]],
    velocity: null, rev: 0, materials: [], mesh: build,
    place(position, heading) { aim.yaw = heading; aim.pitch = 0; lean = 0; },
    fly(dt, input) {
        const v = sub.velocity, d = _d.v;
        aim.turn(input.mouseX + input.turn * TURN * dt, input.mouseY + input.lift * LIFT * dt);
        if (!input.mouseY && !input.lift) aim.pitch = near(aim.pitch, 0, 0.004, dt); // (it trims itself, slowly)
        aim.dir(d);
        const want = input.forward * (input.forward > 0 ? SPEED : ASTERN);
        v.lerp(d.multiplyScalar(want), 1 - Math.pow(1 - (want ? 0.05 : 0.03), dt));
        plane.position.addScaledVector(v, dt);
        if (plane.position.y > roof - 9) { plane.position.y = roof - 9; v.y = Math.min(0, v.y); }
        lean = near(lean, Math.max(-0.5, Math.min(0.5, input.turn * 0.3 + input.mouseX * 6)), 0.08, dt);
        pose(plane, aim.pitch, aim.yaw, lean);
        const quick = v.length() / SPEED;
        sub.rev = near(sub.rev, Math.max(quick, Math.abs(input.forward)), 0.08, dt);
        screw.rotation.z += (0.05 + 0.6 * sub.rev) * dt * (input.forward < 0 ? -1 : 1); key.rotation.y += (0.02 + 0.09 * sub.rev) * dt;
        if (Math.random() < (0.05 + 0.5 * sub.rev) * dt) { d.set(0, 0, -15).applyQuaternion(plane.quaternion).add(plane.position); emit(PUFF, d.x, d.y, d.z, { vx: Math.random() * 8 - 4, vy: 14, vz: Math.random() * 8 - 4, life: 1.3, s0: 0.7, s1: 2.6, color: [0.8, 0.95, 1], a: 0.5 }); }
        ringWas = ringR;
        if (ringR < SONAR.reach) { ringR += SONAR.speed * dt; ring.scale.setScalar(ringR); ring.material.uniforms.k.value = Math.max(0, 1 - ringR / SONAR.reach); } else ring.visible = false;
    },
    bumped(speed, n) { if (speed > 0.35) { for (let i = 0; i < 6; i++) emit(GLOW, plane.position.x - n.x * 8, plane.position.y - n.y * 8, plane.position.z - n.z * 8, { vx: Math.random() * 40 - 20, vy: Math.random() * 40 - 10, vz: Math.random() * 40 - 20, life: 0.5, s0: 1.2, s1: 0.4, color: [1, 0.9, 0.6], glow: 1 }); _playCollectCyan(); } },
    aim(origin, dir) { aim.dir(dir); origin.copy(plane.position); },
    muzzle(out) { aim.dir(_d.v); out.copy(plane.position).addScaledVector(_d.v, 15); },
    chase: { back: 62, up: 19, ahead: 70, ease: 0.12 }, sightAt: 240,
    use: action => (action === 'bomb' ? (sonar.ping(), true) : action === 'flares' || action === 'napalm'),
    ammo: { gun: { max: 40, reload: 1.6 * TARGET_FPS }, missile: { max: 2, reload: 6 * TARGET_FPS }, bomb: { max: 1, reload: SONAR.wait } },
    names: { gun: 'CORK', missile: 'TORP', bomb: 'SONAR' },
    get keys() { return [['throttleUp throttleDown', 'Ahead / astern'], ['yawLeft yawRight pitchUp pitchDown Mouse', 'Turn, up and down'], ['fire', 'Cork gun'], ['missile', 'Torpedo: finds its target by itself'], ['bomb', sonar.means]]; },
    get touchHint() { return ['Stick: turn, up and down', 'Lever on the right: the engine. It stays where you put it', sonar.means]; }, padSticks: ['Turn, up and down', 'Ahead / astern'], deckSticks: ['Ahead / astern, and turn', 'Turn, up and down'],
    labels: { shoot: 'CORK', missile: 'TORP', bomb: 'SONAR' },
    sound: { wave: 'triangle', hz: [46, 78], cut: [240, 620], beat: [5, 13], depth: 0.6, gain: [0.05, 0.13] },
    debris: [YELLOW, YELLOW, RED, BRASS, GLASS, RED],
    board() { state.bombAmmo = 1; }, leave() { ringR = Infinity; ring.visible = false; },
};
sub.velocity = new THREE.Vector3();
export default sub;
