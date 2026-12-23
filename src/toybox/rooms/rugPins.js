/**
 * The skittles of the road rug (rug.js stage `pins`): wooden, and they behave like it. One that is struck rocks over its foot, or is
 * thrown when it is struck hard, lands, slides over the polished floor and lies there; whatever stands in its way goes too.
 *
 *   rackPins(racks, { onStrike })   racks [[x, z, yaw], …], six skittles each → { units, calm(), end() }
 *       units    one air unit each, off the list the moment it goes over · calm()   has everything come to rest?
 *       onStrike a whole rack has gone within STRIKE seconds · end()   the ones still up are taken away, the others go by and by
 *   stepPins(dt, s)                 all of them, once a step (rugPlay.js), also when the stage is over
 *
 * A skittle: `dir` the way it falls, `tilt` how far (0 upright, LIES flat on its belly), `lift` its height over the floor.
 */
import { _playTank } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { PUFF, emit } from '../../effects/particles.js';
import { retireAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { blastAt, struck, tank } from '../../player/vehicles/tank.js';
import { solidWorld } from '../../world/solidWorld.js';
import { makeUnit } from '../toys.js';
import { pin } from './rugModels.js';

const F = groundLevel, SIZE = 1.1, LONG = 58 * SIZE, FOOT = 8 * SIZE, BELLY = 10 * SIZE, LIES = Math.PI / 2 + 0.1, STRIKE = 2.2, GRAVITY = 0.09, TOPPLE = 0.0021, SLIDE = 0.972;
const pins = [], _axis = new THREE.Vector3(), _hit = {}, rnd = (a, b) => a + Math.random() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let clackAt = -Infinity, clock = 0;
const clack = () => { if (performance.now() - clackAt > 35) { clackAt = performance.now(); _playTank('skittle'); } };

/** Struck along (dx, dz): `push` 0.4 a nudge that tips it, 1 a shell, 1.6 a charge. */
function strike(o, dx, dz, push) {
    if (!o.up) return;
    o.up = false; o.dir = Math.atan2(dx, dz); o.spin = rnd(-0.03, 0.03) * push; o.rate = push > 1.2 ? 0.1 : 0.012 + 0.04 * push; // (a charge turns it right over)
    o.vx = Math.sin(o.dir) * 1.5 * push; o.vz = Math.cos(o.dir) * 1.5 * push; o.vy = push > 0.8 ? 1.5 * push : 0;
    clack(); retireAirUnit(o.unit); o.rack.fell(o);
    for (let i = 0; i < 3; i++) emit(PUFF, o.x, F + 4, o.z, { vx: rnd(-20, 20), vy: 6, vz: rnd(-20, 20), life: 0.5, s0: 3, s1: 9, color: [0.8, 0.72, 0.6], a: 0.35 });
}
function pose(o) {
    const g = o.group, sin = Math.abs(Math.sin(o.tilt)), cos = Math.cos(o.tilt), over = FOOT * (1 - Math.cos(Math.min(o.tilt, LIES)));
    g.quaternion.setFromAxisAngle(_axis.set(Math.cos(o.dir), 0, -Math.sin(o.dir)), o.tilt);
    // It turns over the rim of its foot; whichever is lowest, rim, belly or head, is what touches the floor
    g.position.set(o.x + Math.sin(o.dir) * over, F + o.lift + Math.max(FOOT * sin, BELLY * sin - 15 * cos, 5 * sin - LONG * cos), o.z + Math.cos(o.dir) * over);
}
function fall(o, dt) {
    if (o.lift > 0 || o.vy > 0) { // thrown: it turns over in the air
        o.vy -= GRAVITY * dt; o.lift += o.vy * dt; o.tilt += o.rate * dt;
        if (o.lift <= 0) { o.lift = 0; o.vy = o.vy < -1 ? -o.vy * 0.35 : 0; o.rate *= 0.6; clack(); }
    } else { // over its rim, then it knocks on the floor and rocks a little
        const turned = wrap(o.tilt); if (turned < 0) { o.dir += Math.PI; o.rate = -o.rate; } o.tilt = Math.abs(turned);
        o.rate += (o.tilt < LIES ? TOPPLE * Math.max(0.25, Math.sin(o.tilt)) : -2 * TOPPLE) * dt; const was = o.tilt; o.tilt += o.rate * dt;
        if ((was - LIES) * (o.tilt - LIES) <= 0) { if (Math.abs(o.rate) > 0.03) clack(); o.tilt = LIES; o.rate = Math.abs(o.rate) > 0.02 && was < LIES ? -o.rate * 0.28 : 0; }
    }
    o.dir += o.spin * dt; const slow = o.lift > 0 ? 1 : Math.pow(SLIDE, dt); o.vx *= slow; o.vz *= slow; o.spin *= slow;
    const x = o.x + o.vx * dt, z = o.z + o.vz * dt;
    if (solidWorld()?.solids.hit(x, F + 14, z, 11, 0, _hit) === 2) { const into = o.vx * _hit.nx + o.vz * _hit.nz; if (into < 0) { o.vx -= 1.5 * into * _hit.nx; o.vz -= 1.5 * into * _hit.nz; if (into < -0.4) clack(); } } else { o.x = x; o.z = z; }
    // Whoever stands in its way
    if (o.rate === 0 && Math.hypot(o.vx, o.vz) < 0.25) return;
    const reach = Math.sin(Math.min(o.tilt, Math.PI / 2)) * LONG, sin = Math.sin(o.dir), cos = Math.cos(o.dir); if (o.lift > 40) return;
    for (const q of pins) {
        if (!q.up) continue; const dx = q.x - o.x, dz = q.z - o.z, u = Math.max(0, Math.min(reach, dx * sin + dz * cos)), off = Math.hypot(dx - sin * u, dz - cos * u);
        if (off < FOOT + 7) { strike(q, dx - sin * u * 0.4 + o.vx * 8, dz - cos * u * 0.4 + o.vz * 8, Math.max(0.35, Math.min(0.95, 0.3 + 0.4 * Math.hypot(o.vx, o.vz)))); o.vx *= 0.75; o.vz *= 0.75; }
    }
}
const still = o => o.up || (!o.lift && !o.rate && Math.hypot(o.vx, o.vz) < 0.15);

export function stepPins(dt, s) {
    const t = tank.drive; clock += s;
    for (let i = pins.length - 1; i >= 0; i--) {
        const o = pins[i]; if (o.up) continue;
        const dx = o.x + Math.sin(o.dir) * LONG / 2 - t.x, dz = o.z + Math.cos(o.dir) * LONG / 2 - t.z, d = Math.hypot(dx, dz), v = Math.hypot(t.vx, t.vz); // the tank shoves those that lie about
        if (o.lift < 1 && d < 26 && v > 0.2) { o.vx = dx / Math.max(1, d) * (0.4 + v * 0.7); o.vz = dz / Math.max(1, d) * (0.4 + v * 0.7); o.spin = rnd(-0.05, 0.05); }
        if (!still(o)) fall(o, dt); pose(o);
        if (o.left !== null && (o.left -= s) < 0.5) { o.group.scale.setScalar(Math.max(0.01, o.left * 2)); if (o.left <= 0) { scene.remove(o.group); pins.splice(i, 1); } }
    }
}

export function rackPins(racks, { onStrike } = {}) {
    const mine = [];
    for (const [cx, cz, yaw] of racks) {
        let first = 0, down = 0; const rack = { fell() { if (!down++) first = clock; if (down === 6 && clock - first < STRIKE) onStrike?.(); } };
        for (let r = 0; r < 3; r++) for (let i = 0; i <= r; i++) {
            const u = (i - r / 2) * 40, v = r * 34, sin = Math.sin(yaw), cos = Math.cos(yaw), group = new THREE.Group(), m = pin(); m.scale.setScalar(SIZE); group.add(m);
            const o = { group, rack, x: cx + u * cos + v * sin, z: cz - u * sin + v * cos, dir: 0, tilt: 0, rate: 0, spin: 0, lift: 0, vx: 0, vz: 0, vy: 0, up: true, left: null };
            group.position.set(o.x, F, o.z); let by = null;
            o.unit = makeUnit({ group, name: 'Skittle', hp: 10, color: '#fff3dc', labelY: 0, radius: 14, resist: n => { by = struck(group); return n; },
                think() { const t = tank.drive, dx = o.x - t.x, dz = o.z - t.z; if (Math.hypot(dx, dz) < 27) strike(o, dx + t.vx * 12, dz + t.vz * 12, 0.5 + Math.hypot(t.vx, t.vz) * 0.35); } });
            o.unit.aimUp = 26; o.unit.cheatDeath = () => { const at = blastAt ?? plane.position; if (!blastAt && by) strike(o, by.x, by.z, 1); else strike(o, o.x - at.x, o.z - at.z, 1.5); return true; };
            pins.push(o); mine.push(o);
        }
    }
    return { units: mine.map(o => o.unit), calm: () => mine.every(still), end() { mine.forEach((o, i) => { if (o.up) { retireAirUnit(o.unit); scene.remove(o.group); pins.splice(pins.indexOf(o), 1); } else o.left = 4 + i * 0.12; }); } };
}
