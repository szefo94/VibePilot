/**
 * What happens in the desert, apart from the order it happens in (desert.js): the storm, the lamps that are seen through it, the three
 * friendly tanks and the enemy ones.
 *
 *   createDesert(scene, look)   → desert (look: desertLook.js group.userData)
 *     desert.step(s, dt)        once a step · desert.foes, desert.allies: units
 *     desert.storm              { want, thin, calm, wind }: how thick the air is to be (THICK), how much a light nearby thins it just now,
 *                               0 … 1 settled, 0 … 1 how hard it blows
 *     desert.flare(x, z)        a star shell over (x, z): whoever is under it is seen
 *     desert.burning(at)        something that burns from now on, and lights the storm
 *     desert.boom(at, r, n)     an explosion that hurts everybody near it, on both sides
 *     desert.lamp(on, color, size)   a light that shines through the dust, on a group; → { mesh, level }
 *     desert.post               (i) → [x, z] where friend i is wanted, or null: beside the player
 *     desert.target             { at, r, hit(n) } | null: what else the enemy shoots at (the well)
 *     desert.marks              what the friends shoot at besides the foes: parts of a boss, fuel · desert.quiet: they hold their fire
 *     desert.noises             [{ x, z, t }]: where somebody fired just now
 *   spawnFoe(desert, kind, [x, z], o)   'scout' quick, one shell · 'fox' two · 'plate' steel in front · 'howitzer' lobs
 *                               o: { asleep, still, wait }: asleep until desert.alarm(); it stays where it is dug in
 *   spawnAlly(desert, i)        one of the PLATOON. Without a spring left it stands still until the player drives up to it
 *
 * A storm hides who shoots, and the player must know who does. So every tank has a lamp the dust does not swallow, red or green, and an
 * enemy's muzzle glows for a moment before he fires; nobody fires from farther off than SIGHT.
 */
import { _playCollectGreen, _playKeyClick, _playTank } from '../../audio.js';
import { invalidateShape, shapeHits } from '../../combat/hitShapes.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { camera } from '../../core/scene.js';
import { colorModeEnabled } from '../../effects/colorMode.js';
import { createExplosion } from '../../effects/effects.js';
import { FIRE, GLOW, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { enemyBullets } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { field, struck, tank } from '../../player/vehicles/tank.js';
import { MUZZLE, shellBall, tankModel } from '../../player/vehicles/tankModel.js';
import { losFrom } from '../../sim/planeContact.js';
import { state } from '../../state.js';
import { updateUnitLabel } from '../../ui/labels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { makeUnit, shoot, turnTo } from '../toys.js';
import { ROAD, ground, inward, outside } from './desertMap.js';
import { clank, drop, hurt, shove, stepFlying } from './rugPlay.js';

const F = groundLevel, DRIFT = [0.86, 0.68, 0.45], SAND = [0.79, 0.6, 0.37], SMOKE = [0.26, 0.23, 0.2], GOLD = [1, 0.8, 0.4];
export const SIGHT = 330, THICK = 0.0052, CLEAR = 0.00012, GREEN = 0x1fd89a, RED = 0xff2408;
const _v = new THREE.Vector3(), _from = new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), sandAt = (x, z) => F + ground(x, z);
const seesTo = (a, x, y, z) => { const S = solidWorld()?.solids, d = Math.hypot(x - a.x, y - a.y, z - a.z) || 1; return !S || losFrom(S, a.x, a.y, a.z, (x - a.x) / d, (y - a.y) / d, (z - a.z) / d, x, y, z, 0); };

// --- Light in the dust ----------------------------------------------------------------------------------------------------------
let halo = null;
function haloTexture() {
    if (halo) return halo; const c = document.createElement('canvas'), n = c.width = c.height = 64, x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    for (const [k, a] of [[0, 1], [0.14, 0.9], [0.3, 0.32], [0.65, 0.08], [1, 0]]) g.addColorStop(k, `rgba(255,255,255,${a})`); x.fillStyle = g; x.fillRect(0, 0, n, n); return halo = new THREE.CanvasTexture(c);
}
export function lampSprite(color, size) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color, transparent: true, depthWrite: false, fog: false, blending: color === RED ? THREE.NormalBlending : THREE.AdditiveBlending })); /* (red light added to sand is only orange) */ m.scale.setScalar(size); m.userData.noHit = true; return m; }

export const PLATOON = Object.freeze([
    { name: 'Cap', id: 'cap', hull: 0x4f7a6a, trim: 0xe0b356, dark: 0x2f4c42, number: '103', slot: [98, 34] },
    { name: 'Thimble', id: 'thimble', hull: 0x7a7f86, trim: 0x5dbf9a, dark: 0x4a4f56, number: '104', slot: [-98, 34] },
    { name: 'Screw', id: 'screw', hull: 0x5f7a3a, trim: 0xe07a3a, dark: 0x3d5127, number: '105', slot: [178, -12] },
].map(Object.freeze));
const NEEDS = 1.3, SPRING = 140; // seconds beside a tank that has run down to wind it up; how much it takes

export function createDesert(scene, look) {
    const lamps = [], fires = [], shells = [], flares = [], hum = { shots: 0, lobs: 0 };
    field.floorAt = (x, z) => sandAt(x, z); field.grip = (x, z) => (outside(x, z) > 0 ? 0.5 : 0.85); field.sight = SIGHT;
    const storm = { want: THICK, thin: 0, calm: 0, wind: 0.3, density: THICK, t: 0 }, dust = new THREE.Color(0xc9975a), bright = new THREE.Color(0xe8d3a6), warm = new THREE.Color(0xf0b46a), air = new THREE.Color();
    const desert = {
        foes: [], allies: [], storm, noises: [], target: null, post: () => null, woken: false, look,
        lamp(on, color, size, at = [0, 0, 0], reach = 560) { const mesh = lampSprite(color, size); mesh.position.set(...at); on.add(mesh); const l = { mesh, level: 1, reach }; lamps.push(l); return l; },
        unlamp(l) { l.mesh.removeFromParent(); l.mesh.material.dispose(); lamps.splice(lamps.indexOf(l), 1); },
        noise(x, z, friend = false) { desert.noises.push({ x, z, t: storm.t, friend }); if (desert.noises.length > 12) desert.noises.shift(); },
        flare(x, z) { const mesh = lampSprite(0xfff0c0, 210); mesh.position.set(x, F + 60, z); scene.add(mesh); flares.push({ mesh, t: 0 }); _playTank('mortar'); },
        burning(at, size = 1) { const mesh = lampSprite(0xff8a30, 260 * size); mesh.position.set(at.x, at.y + 34, at.z); scene.add(mesh); fires.push({ at: at.clone(), size, mesh }); },
        boom(at, r, n) {
            createExplosion(at, r / 45); _playTank('mineBlast');
            for (const u of [...desert.foes]) if (u.hp > 0 && far(u.group.position, at) < r) harm(u, n * (far(u.group.position, at) < r * 0.6 ? 1 : 0.6));
            for (const a of desert.allies) if (far(a.group.position, at) < r) a.take(n * 0.4);
            const d = far(plane.position, at); if (d < r) { hurt(Math.round(30 * (1 - 0.6 * d / r)), at); shove((plane.position.x - at.x) / Math.max(8, d) * 2.4, (plane.position.z - at.z) / Math.max(8, d) * 2.4); }
        },
        /** A shell of a friendly tank. */
        fire(from, yaw, up, tint, damage) { const mesh = shellBall(tint); mesh.position.copy(from); scene.add(mesh); shells.push({ mesh, v: new THREE.Vector3(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up)).multiplyScalar(3.6), life: 110, damage }); },
        alarm() { if (desert.woken) return false; desert.woken = true; for (const u of desert.foes) u.wake?.(); return true; },
        living: () => desert.foes.filter(u => u.hp > 0), near: (p, r) => desert.living().filter(u => far(u.group.position, p) < r),
        step(s, dt) {
            storm.t += s; desert.foes = desert.foes.filter(u => u.hp > 0); stepFlying(dt, s); stepShells(dt); stepStorm(dt); stepLights(s, dt); stops(); listen();
            // Nobody leaves the road: the sand of the dunes runs down with him
            const t = tank.drive, o = outside(t.x, t.z); if (o > 6 && !state._playerDown) { const k = Math.min(3, (o - 6) * 0.05) * dt, [x, z] = inward(t.x, t.z); t.x += x * k; t.z += z * k; if (Math.random() < 0.3 * dt) emit(PUFF, t.x, t.y + 3, t.z, { vy: 5, life: 0.8, s0: 3, s1: 9, color: SAND, a: 0.4 }); }
        },
    };
    function stepShells(dt) {
        for (let i = shells.length - 1; i >= 0; i--) {
            const b = shells[i], p = b.mesh.position; _from.copy(p); p.addScaledVector(b.v, dt); b.life -= dt;
            const foe = desert.foes.concat(desert.marks ?? []).find(u => u.hp > 0 && (shapeHits(u.group, p, 5) || shapeHits(u.group, _v.lerpVectors(_from, p, 0.5), 5))), hit = {};
            if (foe) { if (foe.sealed?.(b.v)) clank(p); else harm(foe, b.damage); }
            if (!foe && b.life > 0 && p.y > sandAt(p.x, p.z) && solidWorld().solids.segment(_from.x, _from.y, _from.z, p.x, p.y, p.z, 1.6, 0, hit) === 0) continue;
            if (b.life > 0) { sparkle(p, GOLD, 5); puffs(p, 3); } scene.remove(b.mesh); b.mesh.material.dispose(); shells.splice(i, 1);
        }
    }
    /** Shells end in the banks of sand, and those of the enemy in whomever they were meant for. */
    function stops() {
        for (const b of tank.shells) if (b.life > 0 && b.position.y < sandAt(b.position.x, b.position.z)) { b.life = 0; puffs(b.position, 5); }
        for (const b of enemyBullets) {
            const p = b.position; if (b.life <= 0) continue;
            if (p.y < sandAt(p.x, p.z)) { b.life = 0; puffs(p, 3); continue; }
            const T = desert.target; if (T && Math.hypot(p.x - T.at.x, p.z - T.at.z) < T.r && p.y < T.at.y + 120) { T.hit(b.userData.damage); b.life = 0; createExplosion(p, 0.3); continue; }
            for (const a of desert.allies) if (!a.down && Math.abs(p.y - a.group.position.y - 16) < 24 && far(p, a.group.position) < 23) { a.take(b.userData.damage); b.life = 0; createExplosion(p, 0.25); break; }
        }
    }
    /** What the player fires is heard. */
    function listen() { const t = tank.drive, n = tank.shells.length, m = tank.lobbed.length; if (n > hum.shots || m > hum.lobs) desert.noise(t.x, t.z); hum.shots = n; hum.lobs = m; }
    function stepStorm(dt) {
        const gust = 0.5 + 0.5 * Math.sin(storm.t * 0.55) * Math.sin(storm.t * 0.23 + 1), k = storm.calm;
        storm.density += ((storm.want * (1 + 0.32 * gust) * (1 - 0.42 * storm.thin)) * (1 - k) + CLEAR * k - storm.density) * Math.min(1, 0.05 * dt);
        air.copy(dust).lerp(warm, 0.5 * storm.thin).lerp(bright, k); scene.fog.density = storm.density; scene.fog.color.copy(air); if (scene.background?.isColor && !colorModeEnabled()) scene.background.copy(air);
        look.room.visible = k > 0.01; const wind = storm.wind * (1 - k); look.fan.rotation.z -= (0.02 + 0.5 * wind) * (k > 0.9 ? 0.05 : 1) * dt;
        const blow = (0.35 + 0.65 * wind) * (1 - k) * quality().particles, p = plane.position; if (blow <= 0) return;
        for (let n = 1.1 * blow * dt; n > 0; n--) { if (Math.random() > n) break; const x = p.x + rnd(-260, 260), z = p.z + rnd(60, 420); emit(PUFF, x, sandAt(x, z) + rnd(4, 70), z, { vx: rnd(-24, 24), vy: rnd(-4, 6), vz: -rnd(110, 190) * (0.6 + 0.6 * wind), life: rnd(1.6, 2.8), s0: rnd(12, 24), s1: rnd(40, 80), color: DRIFT, a: 0.2 }); }
        for (let n = 2.4 * blow * dt; n > 0; n--) { if (Math.random() > n) break; const x = p.x + rnd(-150, 150), z = p.z + rnd(-40, 240); emit(SPARK, x, sandAt(x, z) + rnd(2, 60), z, { vx: rnd(-10, 10), vy: rnd(-6, 4), vz: -rnd(170, 260) * (0.6 + 0.7 * wind), life: rnd(0.6, 1.1), s0: 0.45, s1: 0.3, color: [0.93, 0.78, 0.52], a: 0.7 }); }
    }
    function stepLights(s, dt) {
        const p = plane.position; let thin = 0;
        for (const l of lamps) { l.mesh.getWorldPosition(_v); l.mesh.material.opacity = l.level * clamp(1.5 * (1 - far(_v, p) / l.reach), 0, 1) * (1 - 0.6 * storm.calm); }
        for (const o of fires) { const d = far(o.at, p); o.mesh.material.opacity = clamp(1.3 - d / 900, 0, 0.8) * (0.8 + 0.2 * Math.sin(storm.t * 11 + o.at.x)) * (1 - 0.7 * storm.calm); thin = Math.max(thin, 1 - d / 420); if (d < 800 && Math.random() < 0.35 * dt) { emit(FIRE, o.at.x + rnd(-12, 12), o.at.y + 6, o.at.z + rnd(-12, 12), { vz: -14, vy: rnd(24, 44), life: rnd(0.7, 1.3), s0: 9 * o.size, s1: 17 * o.size }); if (Math.random() < 0.4) emit(PUFF, o.at.x, o.at.y + 40, o.at.z, { vz: -40, vy: 40, life: 2.6, s0: 12, s1: 44, color: SMOKE, a: 0.4 }); } }
        for (let i = flares.length - 1; i >= 0; i--) {
            const o = flares[i], m = o.mesh; o.t += s; const up = Math.min(1, o.t / 0.9); m.position.y = F + 60 + 210 * up * (2 - up) - Math.max(0, o.t - 0.9) * 14; m.position.z -= 6 * s; const lit = o.t < 0.9 ? 0.35 : Math.min(1, (o.t - 0.9) * 4) * clamp((11 - o.t) / 2, 0, 1); m.material.opacity = lit * (0.86 + 0.14 * Math.random());
            thin = Math.max(thin, lit * clamp(1.4 - far(m.position, p) / 600, 0, 1)); if (Math.random() < 0.3 * dt) emit(PUFF, m.position.x, m.position.y, m.position.z, { vz: -30, vy: 6, life: 1.8, s0: 4, s1: 15, color: [0.95, 0.9, 0.8], a: 0.35 }); if (o.t > 11) { scene.remove(m); m.material.dispose(); flares.splice(i, 1); }
        }
        storm.thin += (clamp(thin, 0, 1) - storm.thin) * Math.min(1, 0.06 * dt);
    }
    return desert;
}
export const puffs = (p, n, color = SAND) => { for (let i = 0; i < n; i++) emit(PUFF, p.x + rnd(-4, 4), p.y + 3, p.z + rnd(-4, 4), { vx: rnd(-26, 26), vy: rnd(8, 34), vz: rnd(-26, 26), life: rnd(0.6, 1.2), s0: 4, s1: 14, color, a: 0.5 }); };
/** Damage by somebody else than the player: no hit marker, nothing earned. `least`: what it leaves a unit with; `proof()`: not now. */
export function harm(u, n) { if (!(u.hp > 0) || u.proof?.()) return; u.hp = Math.max(u.least ?? 0, u.hp - n); if (u.label) updateUnitLabel(u.label, u.hp); if (u.hp <= 0 && !u.cheatDeath?.()) { destroyAirUnit(u, { reward: false }); createExplosion(u.group.position, 0.8); } }

// --- How a wind-up tank gets about, whoever's it is ---------------------------------------------------------------------------------
/** → drive(want, speed, turn, dt, others): towards the heading `want`, round rocks and other tanks, up and down the dunes. `r`: how wide it is. */
export function chassis(m, r = 17) {
    const g = m.root; let v = 0, run = 0, side = Math.random() < 0.5 ? -1 : 1, dodge = 0, held = 0;
    const blocked = (a, d) => solidWorld().solids.hit(g.position.x + Math.sin(a) * d, F + 34, g.position.z + Math.cos(a) * d, r + 3, 0) !== 0;
    return {
        get speed() { return v; },
        drive(want, speed, turn, dt, others) {
            const p = g.position; if (dodge > 0) dodge -= dt;
            if (speed > 0) { if (blocked(want, r * 3.4)) { if (dodge <= 0) side = blocked(want + side * 0.9, r * 3.8) ? -side : side; dodge = 26; } if (dodge > 0) want += side * 1.05; }
            turnTo(g, want, turn * dt); const off = Math.abs(wrap(want - g.rotation.y)); v += ((off > 0.8 ? speed * 0.25 : speed) - v) * Math.min(1, 0.07 * dt); run += v * dt;
            const x0 = p.x, z0 = p.z; p.x += Math.sin(g.rotation.y) * v * dt; p.z += Math.cos(g.rotation.y) * v * dt;
            for (const o of others) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), least = (o.r ?? 50) + r - 17; if (d < least && d > 0.1) { p.x += dx / d * Math.min(1.1 * dt, least - d); p.z += dz / d * Math.min(1.1 * dt, least - d); } }
            const o = outside(p.x, p.z) + r; if (o > 0) { const k = Math.min(o, 1.6 * dt), [x, z] = inward(p.x, p.z); p.x += x * k; p.z += z * k; }
            if (solidWorld().solids.hit(p.x, F + 34, p.z, r, 0) !== 0) { p.x = x0; p.z = z0; if ((held += dt) > 40) { held = 0; dodge = 50; side = -side; } }
            p.y = sandAt(p.x, p.z); const s = Math.sin(g.rotation.y), c = Math.cos(g.rotation.y); g.rotation.x += (-Math.atan2(sandAt(p.x + s * 15, p.z + c * 15) - sandAt(p.x - s * 15, p.z - c * 15), 30) - g.rotation.x) * Math.min(1, 0.2 * dt);
            m.run(run, run); m.key.rotation.z += (0.03 + 0.05 * Math.abs(v)) * dt; if (Math.abs(v) > 0.5 && Math.random() < 0.1 * dt) emit(PUFF, p.x - s * 20, p.y + 3, p.z - c * 20, { vy: 4, life: 0.9, s0: 3, s1: 9, color: SAND, a: 0.3 });
        },
    };
}
/** Swing the turret towards `yaw` in the world → how far it still has to go. */
export function swing(m, yaw, rate, dt) { const off = wrap(yaw - m.root.rotation.y - m.turret.rotation.y); m.turret.rotation.y += clamp(off, -rate * dt, rate * dt); return Math.abs(off); }
export const muzzleOf = m => { m.root.updateWorldMatrix(true, true); return _from.set(...MUZZLE).applyMatrix4(m.barrel.matrixWorld); };
export function flash(at) { emit(GLOW, at.x, at.y, at.z, { life: 0.16, s0: 12, s1: 22, color: GOLD, glow: 1 }); puffs(at, 3, [0.7, 0.64, 0.55]); }

// --- The enemy ----------------------------------------------------------------------------------------------------------------------------
export const KINDS = Object.freeze({
    scout: { name: 'Desert scout', hp: 40, speed: 1.3, turn: 0.05, every: 120, range: 130, damage: 6, look: { id: 'dscout', hull: 0xc98a3c, trim: 0x5a2a20, dark: 0x7a4a1e, small: true }, aim: 0.05 },
    fox: { name: 'Desert tank', hp: 100, speed: 0.8, turn: 0.026, every: 150, range: 200, damage: 10, look: { id: 'dfox', hull: 0x9a5a34, trim: 0x3a2c28, dark: 0x5a3220 }, aim: 0.035 },
    plate: { name: 'Steel-plated tank', hp: 100, speed: 0.6, turn: 0.016, every: 150, range: 220, damage: 12, look: { id: 'dplate', hull: 0x74402e, trim: 0xb9c4cf, dark: 0x40241c, plate: true }, aim: 0.03 },
    howitzer: { name: 'Howitzer', hp: 100, speed: 0.4, turn: 0.02, every: 230, range: 290, damage: 14, look: { id: 'dhow', hull: 0x7a6a4a, trim: 0xc23c2c, dark: 0x4a3f2c, howitzer: true }, aim: 0.03 },
});
export function spawnFoe(desert, kind, [x, z], { asleep = false, still = false, wait = 70, heading = null } = {}) {
    const K = KINDS[kind], m = tankModel(K.look), group = m.root, body = chassis(m), steel = kind === 'plate', lobs = kind === 'howitzer';
    group.rotation.order = 'YXZ'; group.position.set(x, sandAt(x, z), z); group.rotation.y = heading ?? Math.atan2(plane.position.x - x, plane.position.z - z);
    let load = wait + rnd(0, 40), warned = 0, look = 0, prey = null, seen = false, kick = 0, side = Math.random() < 0.5 ? -1 : 1, turnIn = rnd(120, 260), t = rnd(0, 90);
    const lamp = desert.lamp(m.turret, RED, 54, [0, 15, -3]), glare = desert.lamp(m.barrel, 0xffa040, 1, [0, 0, 27]); glare.level = 0;
    const facing = v => -(v.x * Math.sin(group.rotation.y) + v.z * Math.cos(group.rotation.y)) / (Math.hypot(v.x, v.z) || 1), PLATE = 0.55;
    /** Whom to shoot at: the player, a friend of his, or what they have come for. */
    function choose() {
        const eye = _v.set(group.position.x, group.position.y + 26, group.position.z).clone(), list = desert.allies.filter(a => !a.down).map(a => ({ at: a.group.position, k: 1.25 })); if (!state._playerDown) list.push({ at: plane.position, k: 1, me: true }); if (desert.target) list.push({ at: desert.target.at, k: 0.7, well: true });
        prey = list.reduce((a, b) => (a && far(a.at, group.position) * a.k <= far(b.at, group.position) * b.k ? a : b), null); seen = !!prey && far(prey.at, group.position) < SIGHT && (lobs || prey.well || seesTo(eye, prey.at.x, prey.at.y + (prey.me ? 0 : 14), prey.at.z));
    }
    const au = makeUnit({ group, name: K.name, hp: K.hp, color: '#ff5a3a', radius: 26, xp: 60,
        resist(n, weapon) {
            const v = weapon === 'bullet' ? struck(group) : null; if (steel && v && facing(v) > PLATE) { clank(_v.set(Math.sin(group.rotation.y) * 24, 14, Math.cos(group.rotation.y) * 24).add(group.position)); return 0; }
            return asleep || (steel && v && facing(v) < -0.5) ? n * 2 : n;
        },
        think(self, dt) {
            t += dt; self.noBlip = far(group.position, plane.position) > SIGHT + 60; lamp.level = asleep ? 0.25 + 0.1 * Math.sin(t * 0.03) : 0.9; if (asleep) { if (Math.random() < 0.008 * dt) emit(PUFF, group.position.x, group.position.y + 44, group.position.z, { vx: 6, vy: 14, life: 2, s0: 3, s1: 8, color: [0.9, 0.9, 1], a: 0.5 }); m.barrel.rotation.x = 0.16; return; }
            if ((look -= dt) <= 0) { look = 12; choose(); } if ((turnIn -= dt) <= 0) { turnIn = rnd(150, 320); side = -side; }
            kick = Math.max(0, kick - 0.07 * dt); m.barrel.position.z = 11 - 5 * kick; m.barrel.rotation.x = lobs ? -0.75 : 0; if (!prey) return;
            const g = group.position, d = far(prey.at, g), way = Math.atan2(prey.at.x - g.x, prey.at.z - g.z), close = seen && d < K.range + (prey.well ? 10 : 0), stay = still || (warned > 0 && kind !== 'scout');
            const want = close ? (steel || prey.well ? way : way + side * 1.35) : way, go = stay || (close && (steel || lobs || prey.well)) ? 0 : close ? K.speed * 0.7 : K.speed;
            body.drive(still && !steel ? group.rotation.y : want, go, K.turn, dt, [...desert.foes.filter(o => o !== self && o.hp > 0).map(o => o.group.position), ...desert.allies.map(a => a.group.position)]);
            const lead = prey.me ? d / 2.3 * 0.55 : 0, tx = prey.at.x + tank.drive.vx * lead, tz = prey.at.z + tank.drive.vz * lead, off = swing(m, seen ? Math.atan2(tx - g.x, tz - g.z) : group.rotation.y, K.aim, dt);
            load -= dt;
            if (warned > 0) { // the muzzle glows: that is how he is found
                warned -= dt; glare.level = 1; glare.mesh.scale.setScalar(26 + 34 * (1 - warned / 30)); if (warned > 0) return;
                glare.level = 0; load = K.every * rnd(0.85, 1.25); kick = 1; const at = muzzleOf(m).clone(); flash(at); desert.noise(g.x, g.z);
                if (lobs) { drop(at, new THREE.Vector3(tx + rnd(-26, 26), sandAt(tx, tz), tz + rnd(-26, 26)), { damage: K.damage, time: 100, onLand: p => { for (const a of desert.allies) if (far(a.group.position, p) < 46) a.take(K.damage); if (desert.target && far(desert.target.at, p) < 60) desert.target.hit(K.damage); puffs(p, 6); } }); return; }
                shoot(at, _v.set(tx, prey.me ? prey.at.y : prey.at.y + 16, tz).clone(), { speed: 2.3, damage: K.damage, spread: 0.022, toy: 'ball', tint: 0 }); return;
            }
            if (load <= 0) { if (seen && off < 0.1) warned = 30; else load = 8; }
        } });
    au.userData.girth = 20; au.aimUp = 15; au.kind = kind; au.sealed = v => steel && facing(v) > PLATE;
    Object.defineProperty(au, 'asleep', { get: () => asleep }); au.wake = () => { if (!asleep) return; asleep = false; m.barrel.rotation.x = 0; load = rnd(60, 140); };
    au.cheatDeath = () => { desert.unlamp(lamp); desert.unlamp(glare); return false; }; invalidateShape(group); desert.foes.push(au); return au;
}

// --- The three friends ----------------------------------------------------------------------------------------------------------------------
export function spawnAlly(desert, i) {
    const P = PLATOON[i], m = tankModel(P), group = m.root, body = chassis(m); let load = 60 + i * 50, look = 0, foe = null, kick = 0, wound = 0, t = i * 40, spare = 0;
    group.rotation.order = 'YXZ'; const p = group.position, lamp = desert.lamp(m.turret, GREEN, 36, [0, 15, -3], 640);
    /** His place beside the player, as the road goes; on a narrow stretch they close up. */
    const beside = () => { const h = ROAD.where(plane.position.x, plane.position.z), s = h.s + P.slot[1], room = -outside(...ROAD.at(s)) - 40; return ROAD.at(s - (Math.abs(P.slot[0]) > room ? 70 : 0), clamp(h.d + P.slot[0], -room, room)); };
    const place = () => { const [x, z] = beside(); p.set(x, sandAt(x, z), z); group.rotation.y = tank.drive.heading; }; place();
    const au = makeUnit({ group, name: P.name, hp: SPRING, color: '#5dffc0', labelY: 50, radius: 26, think(self, dt) {
        t += dt; kick = Math.max(0, kick - 0.07 * dt); m.barrel.position.z = 11 - 5 * kick; const near = far(p, plane.position); if (spare > 0) spare -= dt;
        group.visible = camera.position.distanceTo(p) > 92; // right before the lens he would hide what shoots
        if (au.down) { // run down: whoever drives up to him winds him up again
            m.turret.rotation.x += (0.14 - m.turret.rotation.x) * 0.1; lamp.level = Math.sin(t * 0.14) > 0 ? 1 : 0.1; if (Math.random() < 0.1 * dt) emit(PUFF, p.x, p.y + 26, p.z, { vy: 16, vz: -16, life: 1.3, s0: 4, s1: 14, color: SMOKE, a: 0.4 });
            if (near < 64 && !state._playerDown) { if (Math.floor(wound * 5) !== Math.floor((wound + dt / TARGET_FPS) * 5)) _playKeyClick(); wound += dt / TARGET_FPS; m.key.rotation.z += 0.32 * dt; if (wound > NEEDS) au.wind(); } else wound = Math.max(0, wound - dt / TARGET_FPS); return;
        }
        lamp.level = 0.85; const want = desert.post(i), ahead = Math.hypot(tank.drive.vx, tank.drive.vz) > 0.4 || !want ? 1 : 0, slot = want ?? beside();
        if (near > 760) { place(); return; } // he was lost in the storm, and has found the way
        if ((look -= dt) <= 0) { look = 14; const eye = new THREE.Vector3(p.x, p.y + 24, p.z); foe = desert.living().concat(desert.marks?.filter(u => u.hp > 0) ?? []).filter(u => !u.asleep && far(u.group.position, p) < SIGHT - 20).sort((a, b) => far(a.group.position, p) - far(b.group.position, p)).find(u => seesTo(eye, u.group.position.x, u.group.position.y + (u.aimUp ?? 15), u.group.position.z)) ?? null; }
        const dx = slot[0] - p.x, dz = slot[1] - p.z, d = Math.hypot(dx, dz), hold = d < 34 || (foe && d < 130 && !want);
        body.drive(hold ? (foe ? Math.atan2(foe.group.position.x - p.x, foe.group.position.z - p.z) : ahead ? tank.drive.heading : group.rotation.y) : Math.atan2(dx, dz), hold ? 0 : d > 70 ? 2.1 : 1.4, 0.045, dt, [{ x: plane.position.x, z: plane.position.z, r: 62 }, ...desert.allies.filter(a => a !== au).map(a => a.group.position), ...desert.living().map(u => u.group.position)]);
        const f = foe?.hp > 0 ? foe.group.position : null, off = swing(m, f ? Math.atan2(f.x - p.x, f.z - p.z) : group.rotation.y, 0.045, dt); if ((load -= dt) > 0 || !f || off > 0.06 || desert.quiet) return;
        load = rnd(120, 190); kick = 1; const at = muzzleOf(m).clone(), a = Math.atan2(f.x - at.x, f.z - at.z); flash(at); _playTank('bounce'); desert.noise(p.x, p.z, true); desert.fire(at, a + rnd(-0.03, 0.03), Math.atan2(f.y + (foe.aimUp ?? 15) - at.y, Math.hypot(f.x - at.x, f.z - at.z)), 0x5dffc0, 16);
    } });
    Object.assign(au, { friendly: true, isHostile: false, down: false, kind: 'ally', index: i, noLock: true,
        take(n) { if (au.down || spare > 0) return; au.hp = Math.max(1, au.hp - n); updateUnitLabel(au.label, au.hp); if (au.hp > 1) return; au.down = true; wound = 0; createExplosion(p, 0.5); desert.said?.(i, 'down'); },
        wind(quiet = false) { const was = au.down; au.down = false; au.hp = SPRING; spare = 90; updateUnitLabel(au.label, SPRING); m.turret.rotation.x = 0; if (was) { _playCollectGreen(); sparkle(_v.copy(p).setY(p.y + 40), GOLD, 16); if (!quiet) desert.said?.(i, 'up'); } } });
    au.userData.girth = 20; invalidateShape(group); desert.allies.push(au); return au;
}
