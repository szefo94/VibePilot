/**
 * Rudy, a wind-up toy tank: the vehicle of the road rug (toybox/rooms/rug.js), as player/vehicle.js asks of one.
 *
 *   drive     W / S and A / D, tankDrive.js; the turret follows the mouse, or without one looks after the target by itself
 *   fire      a rubber shell that flies level and bounces off a wall once, worth half as much again after it. Five, then a reload
 *   missile   the mortar: over walls and houses into the ring on the floor, which the mouse pushes away and pulls near
 *   bomb      a mine behind the tank; whoever drives over it finds out
 *   flares    the spring: a leap ahead that jumps gaps and rams what is in the way
 *
 *   field     what the place tells the tank: { floorAt(x, z, y), grip(x, z), onBlast(at, r), onRam(t), onBounce(b), sight }, all optional;
 *             sight: how far the turret finds targets by itself (a sandstorm)
 *   field.game   a place where it is not a tank of war but a cue (toybox/rooms/cuePlay.js), set before it is boarded; all but `use` optional:
 *             { fly(t, dt, input) → true: it has been moved, camera(dt, camera, t) → true: it has been turned, use(action),
 *               ammo, names, keys, touchHint, labels: in place of the tank's own (player/vehicle.js) }. It has no sight and no weapons then
 *   A unit with `lobOnly` is one only the mortar can hurt, up on a roof: the ring catches on it and turns green, the camera rises until the roof can be
 *   seen, and a turret that aims by itself goes for it while there is a round in the mortar (`tank.roof`).
 *   struck(group)   the way the shell flew that hits this unit just now, or null when it is hit by something else: armour asks
 *   blast(at, r, damage, weapon)   an explosion of the tank's kind, for whoever needs one
 *                blastAt is where one is going off, while it deals its damage
 *   targetNear(from, dir, cone, range)   the hostile unit nearest to that line that can be seen
 * The dots of the sight ask a unit `sealed(dir)`: would a shell flying that way ring off it? Then they turn grey, not red.
 * Shells are bullets of the game (entities/registry.js): they hit, spark and set off triggers as those do.
 */
import { _playEmptyClip, _playKeyClick, _playTank } from '../../audio.js';
import { beginHits } from '../../combat/hits.js';
import { shapeHits } from '../../combat/hitShapes.js';
import { bulletLife, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { settings } from '../../core/settings.js';
import { createExplosion } from '../../effects/effects.js';
import { GLOW, PUFF, emit, shellBurst, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { airUnits, bullets } from '../../entities/registry.js';
import { losFrom } from '../../sim/planeContact.js';
import { state } from '../../state.js';
import { touchAim } from '../../ui/touch.js';
import { solidWorld } from '../../world/solidWorld.js';
import { copilot } from '../copilot/mode.js';
import { leadPoint, plan, snapPoint } from '../copilot/plan.js';
import { plane } from '../plane.js';
import { TANK, ahead, bounce, bump, drive, lob, newDrive, springOff } from './tankDrive.js';
import { MUZZLE, RUDY, TUBE, bigShell, mineModel, shellBall, tankModel } from './tankModel.js';

export const GUN = Object.freeze({ speed: 5, damage: 5, heavy: 4, every: 24, banked: 1.5, r: 1.6 }), MORTAR = Object.freeze({ near: 70, far: 470, r: 54, damage: 85 }), MINE = Object.freeze({ r: 30, blast: 62, damage: 90, arm: 36, most: 4 }), RAM = 45;
const RIDE = 14, EYE = Object.freeze({ back: 94, up: 58, ahead: 100 }); // plane.position is RIDE over the ground: the middle of the tank
const TINTS = [0xffc83a, 0x4aa8ff, 0xff6a4a, 0x6fe07a, 0xffffff], DUST = [0.72, 0.66, 0.56], SPARKS = [1, 0.8, 0.4];

export const field = { floorAt: null, grip: null, onBlast: null, game: null };
const t = newDrive();
let model = null, aimYaw = 0, eyeYaw = 0, knock = 0, reach = 200, turretYaw = 0, tip = 0, runL = 0, runR = 0, wait = 0, tint = 0, kick = 0, cough = 0, still = 999, lean = 0, nod = 0, jolt = 0, locked = null, look = 0, snap = true, tall = 0, lift = 0, deep = 100, aloft = 170; // lift: how far the camera has risen to see a roof; aloft, deep: how high that is, and how far away
const shells = [], lobbed = [], mines = [];
export let blastAt = null;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
const _hit = { kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), ease = (k, dt) => 1 - Math.pow(1 - k, dt);

const ground = (x, z, y = Infinity) => field.floorAt?.(x, z, y) ?? solidWorld()?.solids.floorAt(x, z, y) ?? groundLevel;
const world = { floorAt: ground, grip: (x, z) => field.grip?.(x, z) ?? 1 };

// --- What only the mortar reaches ------------------------------------------------------------------------------------------
const CATCH = 52, VIEW = 0.75; let roof = null, caught = false; // the one looked at · does the ring lie on it?
/** Of the units only the mortar can hurt, the one nearest to where the ring would lie, or null. */
function roofNear(yaw, far, cone = VIEW) {
    let best = null, least = Infinity; const x = t.x + Math.sin(yaw) * far, z = t.z + Math.cos(yaw) * far;
    for (const u of airUnits) {
        if (!u.lobOnly || !(u.hp > 0)) continue; const g = u.group.position, d = Math.hypot(g.x - t.x, g.z - t.z); if (d > MORTAR.far || d < MORTAR.near || Math.abs(wrap(Math.atan2(g.x - t.x, g.z - t.z) - yaw)) > cone) continue;
        const off = Math.hypot(g.x - x, g.z - z); if (off < least) { least = off; best = u; }
    }
    return best;
}
function lookUp() {
    const yaw = turretYaw + slant; roof = roofNear(yaw, reach); caught = false; if (!roof) return;
    const g = roof.group.position; caught = Math.hypot(g.x - t.x - Math.sin(yaw) * reach, g.z - t.z - Math.cos(yaw) * reach) < CATCH;
}

// --- Aim -------------------------------------------------------------------------------------------------------------------
export function targetNear(from, yaw, cone, range) {
    const S = solidWorld()?.solids; let best = null, least = Infinity;
    for (const u of airUnits) {
        if (!(u.hp > 0) || u.friendly || u.userData.decoy) continue;
        const g = u.group.position, dx = g.x - from.x, dz = g.z - from.z, d = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(dx, dz) - yaw));
        if (d > range || off > cone) continue;
        const cost = d + off * 260; if (cost >= least) continue;
        if (S && !losFrom(S, from.x, from.y, from.z, dx / d, 0, dz / d, g.x, from.y, g.z, 0)) continue;
        best = u; least = cost;
    }
    return best;
}
function muzzle(o, d) {
    model.root.updateWorldMatrix(true, true);
    o.set(...MUZZLE).applyMatrix4(model.barrel.matrixWorld);
    d.set(0, 0, 1).transformDirection(model.barrel.matrixWorld);
}
/**
 * The turret is the pilot's with the arrows, the mouse or the right stick, and then it stays where it is put, riding on the hull.
 * Until then, and after ALONE frames of driving on without a hand on it, it goes after the nearest thing worth a shell, else ahead.
 */
const ALONE = 240, WAKE = 0.035; // WAKE: a real movement of the mouse, not a knock
/**
 * With the co-pilot (player/copilot) turret and mortar ring snap to its target. The arrows, the mouse or the right stick have them
 * back at once: they return to where the pilot last put them and go on from there. REST frames after his hand has gone they snap again;
 * after FORGET frames his place is forgotten, and he would take over from where they point.
 * On a phone (settings.tankAim 'auto') they snap as well, `thumb`: to a target, else to the goal of the stage. A drag takes over from
 * where they point, and has them for longer, THUMB: the same thumb still has to get to the button. The ring goes ahead of what moves.
 */
const REST = 45, THUMB = 100, FORGET = 300, NEAR = 60, own = { yaw: 0, reach: 200 };
let snapped = false, free = Infinity, slant = 0, blocked = false, past = 0, check = 0; // slant: the ring beside the barrel's line, ahead of a target · blocked: no round gets there from here · past: how far beyond it to throw
/** Where a round thrown `far` along `yaw` comes down, or bursts on something in its way. */
function comesDown(yaw, far, out) {
    const S = solidWorld()?.solids, { height } = lob(far), to = _to.set(t.x + Math.sin(yaw) * far, 0, t.z + Math.cos(yaw) * far); to.y = ground(to.x, to.z, t.y + 400);
    const from = model.mortar.localToWorld(_from.set(...TUBE)); _was.copy(from);
    for (let i = 1; i <= ARC; i++) {
        const k = i / ARC; out.lerpVectors(from, to, k).y += 4 * height * k * (1 - k);
        if (k > 0.06 && S && S.segment(_was.x, _was.y, _was.z, out.x, out.y, out.z, 3, 0, _hit) !== 0) return out.lerpVectors(_was, out, Math.max(0, _hit.t));
        _was.copy(out);
    }
    return out;
}
const ARC = 18, PAST = [0, 14, 28, 42, -14, -28], _from = new THREE.Vector3(), _to = new THREE.Vector3(), _was = new THREE.Vector3(), _end = new THREE.Vector3();
/** Over what stands before `foe`: straight at `at` if that hurts it, else a little farther or nearer, by the edge of the blast. */
function overWall(foe, at, yaw, far) {
    const moves = !foe.group || Math.hypot(at.x - foe.group.position.x, at.z - foe.group.position.z) > 6;
    for (const more of PAST) {
        const d = far + more; if (d < MORTAR.near || d > MORTAR.far) continue;
        comesDown(yaw, d, _end); if (moves ? _end.distanceTo(at) < MORTAR.r * 0.9 : shapeHits(foe.group, _end, MORTAR.r * 0.9)) { past = more; blocked = false; return; }
    }
    past = 0; blocked = true;
}
const goalPoint = () => { const g = plan.brief?.goal; return g && Math.hypot(g.x - t.x, g.z - t.z) > NEAR ? g : null; };
function snapTurret(input, dt, thumb = false) {
    const rest = thumb ? THUMB : REST; let aside = 0;
    const mx = input.mouseX, my = input.mouseY; knock = knock * Math.pow(0.9, dt) + Math.hypot(mx, my);
    if (input.byKeys || knock > WAKE) {
        if (snapped || free > FORGET) { if (thumb || free > FORGET) { own.yaw = wrap(turretYaw + slant); own.reach = reach; } snapped = false; }
        free = 0; own.yaw = wrap(own.yaw - mx); own.reach = clamp(own.reach * Math.exp(my * 1.6), MORTAR.near, MORTAR.far);
    } else free += dt;
    const hidden = thumb && plan.foe && Math.hypot(plan.at.x - t.x, plan.at.z - t.z) > (field.sight ?? Infinity); // in the dust the thumb finds nobody the eye cannot
    const at = free > rest ? (hidden ? null : snapPoint()) ?? (thumb ? goalPoint() : null) : null; let far = own.reach; still = free > rest ? 999 : 0;
    if (at) { snapped = true; aimYaw = Math.atan2(at.x - t.x, at.z - t.z); far = clamp(Math.hypot(at.x - t.x, at.z - t.z), MORTAR.near, MORTAR.far); }
    if (at && thumb && plan.foe && !hidden) { // a round from the mortar is a second and more on its way
        leadPoint(lob(far).time, _w); far = Math.hypot(_w.x - t.x, _w.z - t.z); if ((check -= dt) <= 0) { check = 8; overWall(plan.foe, _w, Math.atan2(_w.x - t.x, _w.z - t.z), far); } far = clamp(far + past, MORTAR.near, MORTAR.far); aside = clamp(wrap(Math.atan2(_w.x - t.x, _w.z - t.z) - aimYaw), -0.7, 0.7);
    }
    else { past = check = 0; blocked = false; }
    if (at) { /* it points there */ } else if (free > FORGET) aimYaw = t.heading; else { snapped = false; aimYaw = own.yaw; }
    slant = free === 0 ? 0 : slant + (aside - slant) * ease(0.2, dt); reach += (far - reach) * ease(0.2, dt); turretYaw = wrap(turretYaw + clamp(wrap(aimYaw - turretYaw), -0.075 * dt, 0.075 * dt));
    let up = 0; if (at) up = clamp(Math.atan2(at.y - (t.y + 22), Math.hypot(at.x - t.x, at.z - t.z)), -0.14, 0.8);
    tip += (up - tip) * ease(0.2, dt); locked = thumb && at && !hidden && plan.foe?.group ? plan.foe : null;
}
function steerTurret(input, dt) {
    const thumbs = touchAim();
    if (copilot() || thumbs === 'auto') { snapTurret(input, dt, !copilot()); return; }
    slant = 0; past = check = 0; blocked = false; if (thumbs === 'stick') still = 0; // a stick of its own: it stays where it is put
    let mx = input.mouseX, my = input.mouseY;
    if (still > ALONE && !input.byKeys && (knock = knock * Math.pow(0.9, dt) + Math.hypot(mx, my)) < WAKE) mx = my = 0;
    if (mx || my) {
        if (still > ALONE) aimYaw = turretYaw; // taken over where it points
        still = knock = 0; aimYaw = wrap(aimYaw - mx); reach = clamp(reach * Math.exp(my * 1.6), MORTAR.near, MORTAR.far);
    } else if (input.fire && still <= ALONE) still = 0; else if (input.forward || still > ALONE) still += dt;
    const alone = still > ALONE;
    if ((look -= dt) <= 0) { look = 8; _o.copy(plane.position).y += 8; locked = targetNear(_o, alone ? t.heading : aimYaw, alone ? 1.1 : 0.1, field.sight ?? 620); }
    if (alone) {
        const g = (state.missileAmmo > 0 && roofNear(t.heading, 200, 1.1) || locked)?.group.position, want = g ? Math.atan2(g.x - t.x, g.z - t.z) : t.heading;
        aimYaw = wrap(aimYaw + clamp(wrap(want - aimYaw), -0.045 * dt, 0.045 * dt));
        if (g) reach += (clamp(Math.hypot(g.x - t.x, g.z - t.z), MORTAR.near, MORTAR.far) - reach) * ease(0.1, dt);
    }
    turretYaw = wrap(turretYaw + clamp(wrap(aimYaw - turretYaw), -0.075 * dt, 0.075 * dt));
    // The barrel finds the height by itself: what is in its line, up or down a step
    let up = 0; if (locked?.hp > 0) { const g = locked.group.position, h = g.y + (locked.aimUp ?? 14) - (t.y + 22); up = clamp(Math.atan2(h, Math.hypot(g.x - t.x, g.z - t.z)), -0.14, 0.8); }
    tip += (up - tip) * ease(0.2, dt);
}
/** Where the ring lies: the mortar's landing place. */
export function landing(out) { if (caught && roof.hp > 0) return out.copy(roof.group.position); const yaw = turretYaw + slant; out.set(t.x + Math.sin(yaw) * reach, 0, t.z + Math.cos(yaw) * reach); out.y = ground(out.x, out.z, Infinity > t.y ? t.y + 400 : t.y); return out; }

// --- Dots along the shell's path, its bounce included, and the ring of the mortar -------------------------------------------
const DOTS = 44, GAP = 13, FACING = new THREE.Vector3(0, 0, 1), LINE = { straight: 0xfff0b8, banked: 0x62e6ff, hit: 0xff4a1e, sealed: 0x93a4b8, empty: 0x8a8f96 }, _c = new THREE.Color(); let dots = null, ghost = null, ring = null, spot = null;
/** The unit a shell meets at `at`: rather one it hurts than the armour round it. */
function met(at) {
    let armour = null;
    for (const u of airUnits) {
        if (!(u.hp > 0) || u.friendly || (u.userData.decoy && !u.sealed) || !shapeHits(u.group, at, 3)) continue;
        if (!u.sealed?.(_d)) return u; armour = u;
    }
    return armour;
}
function sight() {
    if (!dots) {
        dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false }), DOTS); dots.frustumCulled = false;
        ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); // seen through what the mortar goes over
        ring.renderOrder = 5;
        for (let i = 0; i < 4; i++) { const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.3).rotateX(-Math.PI / 2), ring.material); tick.rotation.y = i * Math.PI / 2; tick.position.set(Math.sin(i * Math.PI / 2) * 0.72, 0, Math.cos(i * Math.PI / 2) * 0.72); ring.add(tick); }
        spot = new THREE.Mesh(new THREE.RingGeometry(3.4, 5, 24), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); spot.renderOrder = 4; // where it comes off the wall
        ghost = new THREE.InstancedMesh(dots.geometry, dots.material.clone(), DOTS); ghost.instanceMatrix = dots.instanceMatrix; ghost.material.depthTest = false; ghost.material.opacity = 0.4; ghost.frustumCulled = false; ghost.renderOrder = 4; // the same dots, faint, through whatever hides them: the way round a corner
        scene.add(dots, ghost, ring, spot);
    }
    const S = solidWorld()?.solids, on = plane.visible && !state._playerDown && !state.isGameOver; dots.visible = ghost.visible = ring.visible = on; spot.visible = false; if (!on || !S) return;
    muzzle(_o, _d);
    let left = 0, bounced = DOTS, end = null;
    for (let i = 0; i < DOTS; i++) {
        _v.copy(_o).addScaledVector(_d, GAP);
        if (left > 0 || S.segment(_o.x, _o.y, _o.z, _v.x, _v.y, _v.z, GUN.r, 0, _hit) === 0) _o.copy(_v);
        else if (bounced < DOTS || Math.abs(_hit.ny) > 0.7) left = 1;
        else { _o.addScaledVector(_d, _hit.t * GAP).addScaledVector(_w.set(_hit.nx, _hit.ny, _hit.nz), 0.4); bounce(_d, _w, _d); bounced = i; spot.visible = true; spot.position.copy(_o); spot.quaternion.setFromUnitVectors(FACING, _w.normalize()); }
        const s = left || (bounced < DOTS && Math.hypot(_o.x - t.x, _o.z - t.z) < 28) ? 0 : bounced < DOTS ? 1.7 - 0.6 * i / DOTS : 1.05 - 0.4 * i / DOTS;
        if (!left && (end = met(_o))) left = 1; // as far as it flies
        dots.setMatrixAt(i, _m.makeScale(s, s, s).setPosition(_o));
    }
    const on_ = caught && roof.hp > 0, flat = !(state.gunAmmo > 0) ? LINE.empty : !end ? 0 : end.sealed?.(_d) ? LINE.sealed : LINE.hit; // red: this one will hurt; grey: it will ring off
    for (let i = 0; i < DOTS; i++) dots.setColorAt(i, _c.setHex(flat || (i >= bounced ? LINE.banked : LINE.straight)));
    dots.instanceMatrix.needsUpdate = dots.instanceColor.needsUpdate = true; ghost.instanceColor = dots.instanceColor; spot.material.color.setHex(flat || LINE.banked);
    landing(ring.position).y += on_ ? 9 : 1.2; const ready = state.missileAmmo > 0 && !blocked; ring.scale.setScalar(MORTAR.r * (ready ? on_ ? 0.95 : 0.72 : 0.5)); ring.material.color.setHex(!ready ? 0x8a8f96 : on_ ? 0x5dff7a : 0xffc83a); ring.material.opacity = ready ? 0.85 : 0.35;
}

// --- What it fires ------------------------------------------------------------------------------------------------------------
/** One round out of the magazine; the last one starts the reload. */
const spend = weapon => { if (state[`${weapon}Ammo`] > 0 && --state[`${weapon}Ammo`] === 0) state[`${weapon}ReloadTimer`] = tank.ammo[weapon].reload; };
const smoke = (at, n, speed = 30, color = DUST) => { for (let i = 0; i < n; i++) emit(PUFF, at.x, at.y, at.z, { vx: (Math.random() - 0.5) * speed, vy: 6 + Math.random() * speed * 0.5, vz: (Math.random() - 0.5) * speed, life: 0.5 + Math.random() * 0.5, s0: 3, s1: 9, color, a: 0.45 }); };
function fire() {
    if (wait > 0) return;
    if (state.gunAmmo <= 0) { wait = 20; state._emptyClipFlash = 8; _playEmptyClip(); return; }
    spend('gun');
    wait = GUN.every; kick = 1; muzzle(_o, _d);
    const b = new THREE.Object3D(), ball = shellBall(TINTS[tint = (tint + 1) % TINTS.length]);
    b.add(ball); b.position.copy(_o); b.prevPosition = b.position.clone(); b.velocity = _d.clone().multiplyScalar(GUN.speed); b.life = Math.max(bulletLife, 130); b.under = false; b.bounced = false; b.own = true; b.landed = shellBurst; // (not one for the plane's pool)
    b.userData = { type: 'bullet', collisionRadius: 2.6, damage: GUN.damage, heavy: GUN.heavy };
    bullets.push(b); shells.push(b); scene.add(b);
    emit(GLOW, _o.x, _o.y, _o.z, { life: 0.14, s0: 8, s1: 15, color: SPARKS, glow: 1 }); smoke(_o, 4, 22);
    t.vx -= Math.sin(turretYaw) * 0.35; t.vz -= Math.cos(turretYaw) * 0.35; nod -= 0.05; // it kicks
    _playTank('shell');
}
/** A shell meets a wall: the first time it comes back off it (the path since its last step is still to be judged by combat/collision.js). */
function bounceShells(S) {
    for (let i = shells.length - 1; i >= 0; i--) {
        const b = shells[i], a = b.prevPosition;
        if (!b.parent || b.life <= 0) { shells.splice(i, 1); continue; }
        if (b.bounced || !S || S.segment(a.x, a.y, a.z, b.position.x, b.position.y, b.position.z, GUN.r, 0, _hit) === 0) continue;
        if (_hit.ny > 0.7) continue;
        b.position.lerpVectors(a, b.position, Math.max(0, _hit.t)); b.position.addScaledVector(_w.set(_hit.nx, _hit.ny, _hit.nz), 0.5); b.prevPosition.copy(b.position);
        bounce(b.velocity, _w, b.velocity); b.bounced = true; b.userData.damage *= GUN.banked; b.userData.heavy *= GUN.banked; b.life = Math.max(b.life, 90);
        sparkle(b.position, SPARKS, 5); _playTank('bounce'); field.onBounce?.(b);
    }
}
export function struck(group) {
    let best = null, least = 70 * 70;
    for (const b of shells) { if (bullets.includes(b)) continue; const d = b.position.distanceToSquared(group.position); if (d < least + 60 * 60 && (!best || d < least)) { least = d; best = b; } }
    return best ? best.velocity : null;
}
export function blast(at, r, damage, weapon) {
    createExplosion(at, r / 30, weapon === 'bomb' ? 'bomb' : ''); smoke(at, 8, 60); _playTank(weapon === 'bomb' ? 'mineBlast' : 'crump'); blastAt = at;
    const hits = beginHits(weapon); for (const u of [...airUnits]) if (u.hp > 0 && shapeHits(u.group, at, r)) hits.damage(u, damage); hits.finish(); blastAt = null;
    field.onBlast?.(at, r); addShake(Math.max(0, 0.35 - at.distanceTo(plane.position) / 900));
}
function mortar() {
    const mesh = bigShell(), from = model.mortar.localToWorld(_o.set(...TUBE)).clone(), to = landing(new THREE.Vector3()); scene.add(mesh); mesh.position.copy(from);
    lobbed.push({ mesh, from, to, t: 0, ...lob(Math.hypot(to.x - t.x, to.z - t.z)) }); nod -= 0.12; cough = 1; smoke(from, 8, 26); emit(GLOW, from.x, from.y, from.z, { life: 0.12, s0: 7, s1: 12, color: SPARKS, glow: 1 }); _playTank('mortar');
}
function stepLobbed(dt, S) {
    for (let i = lobbed.length - 1; i >= 0; i--) {
        const s = lobbed[i]; s.t += dt; if (!s.heard && s.time - s.t < 37) { s.heard = true; _playTank('whistle'); } const k = Math.min(1, s.t / s.time); _v.copy(s.mesh.position);
        s.mesh.position.lerpVectors(s.from, s.to, k).y += 4 * s.height * k * (1 - k);
        s.mesh.quaternion.setFromUnitVectors(UP, _w.subVectors(s.mesh.position, _v).normalize());
        const p = s.mesh.position, wall = k > 0.06 && S && S.segment(_v.x, _v.y, _v.z, p.x, p.y, p.z, 3, 0, _hit) !== 0;
        if (Math.random() < 0.5 * dt) emit(PUFF, p.x, p.y, p.z, { life: 0.5, s0: 2, s1: 5, a: 0.3 });
        if (k < 1 && !wall) continue;
        scene.remove(s.mesh); lobbed.splice(i, 1); blast(p.clone(), MORTAR.r, MORTAR.damage, 'missile');
    }
}
function layMine() {
    const mesh = mineModel(), x = t.x - Math.sin(t.heading) * 30, z = t.z - Math.cos(t.heading) * 30; mesh.position.set(x, ground(x, z, t.y + TANK.step), z); scene.add(mesh);
    mines.push({ mesh, wait: MINE.arm }); if (mines.length > MINE.most) scene.remove(mines.shift().mesh); _playTank('mine');
}
function stepMines(dt) {
    for (let i = mines.length - 1; i >= 0; i--) {
        const m = mines[i], p = m.mesh.position; if ((m.wait -= dt) > 0) continue; if (!m.armed) { m.armed = true; _playTank('armed'); }
        m.mesh.material.emissive.setHex(Math.sin(performance.now() / 160) > 0.6 ? 0x661008 : 0);
        if (!airUnits.some(u => u.hp > 0 && !u.friendly && !u.userData.decoy && shapeHits(u.group, p, MINE.r * 0.6))) continue;
        scene.remove(m.mesh); mines.splice(i, 1); blast(p.clone().setY(p.y + 4), MINE.blast, MINE.damage, 'bomb');
    }
}
function spring() { springOff(t); smoke(_o.set(t.x, t.y + 4, t.z), 10, 40); for (let i = 0; i < 6; i++) emit(GLOW, t.x, t.y + 14, t.z, { vx: (Math.random() - 0.5) * 60, vy: 20, vz: (Math.random() - 0.5) * 60, life: 0.4, s0: 4, s1: 1, color: SPARKS, glow: 1 }); _playTank('spring'); }

// --- Driving ------------------------------------------------------------------------------------------------------------------
function pose(dt) {
    const s = Math.sin(t.heading), c = Math.cos(t.heading), at = (f, r) => ground(t.x + s * f + c * r, t.z + c * f - s * r, t.y + TANK.step + 6);
    const lift = t.air ? clamp(t.vy * 0.2, -0.35, 0.35) : clamp(Math.atan2(at(15, 0) - at(-15, 0), 30), -0.6, 0.6), roll = t.air ? 0 : clamp(Math.atan2(at(0, 12) - at(0, -12), 24), -0.5, 0.5);
    lean += (roll - lean) * ease(0.25, dt); nod += (lift - nod) * ease(0.2, dt); jolt *= Math.pow(0.86, dt);
    plane.position.set(t.x, t.y + RIDE, t.z);
    plane.quaternion.setFromEuler(new THREE.Euler(-nod, t.heading, lean + Math.sin(performance.now() / 34) * 0.004 * Math.min(1, Math.abs(ahead(t))), 'YXZ'));
    plane.updateMatrixWorld(true);
    model.turret.rotation.y = wrap(turretYaw - t.heading); kick = Math.max(0, kick - 0.09 * dt);
    model.barrel.rotation.x = -tip + (-nod) * -Math.cos(model.turret.rotation.y); model.barrel.position.z = 11 - 5 * kick * kick;
    const arc = lob(reach); cough = Math.max(0, cough - 0.07 * dt); model.mortar.rotation.x = Math.atan2(reach, 4 * arc.height) + 0.12; model.mortar.position.y = 6.4 - 3 * cough * cough; model.mortar.round.visible = state.missileAmmo > 0 && cough < 0.3; // it leans the way it will throw
    const v = ahead(t); runL += (v - t.rate * 13.4) * dt; runR += (v + t.rate * 13.4) * dt; model.run(runL, runR); model.key.rotation.z += (0.02 + Math.abs(v) * 0.05 + (t.spring > 0 ? 0.6 : 0)) * dt;
    if (!t.air && Math.abs(v) > 0.9 && Math.random() < 0.12 * dt) for (const r of [-13, 13]) emit(PUFF, t.x - s * 20 + c * r, t.y + 2, t.z - c * 20 - s * r, { vy: 4, life: 0.6, s0: 1.5, s1: 5, color: DUST, a: 0.25 });
}

const LOADED = { missile: ['missile', mortar], bomb: ['bomb', layMine], flares: ['flare', spring] };
/** Metal on metal costs nobody anything, unless the spring is behind it. */
function ram(unit) {
    if (t.spring <= 0 || state._gameElapsed - (rammed.get(unit) ?? -99) < 36) return;
    rammed.set(unit, state._gameElapsed); const hits = beginHits('missile'); hits.damage(unit, RAM); hits.finish();
    t.vx *= -0.4; t.vz *= -0.4; t.spring = 0; addShake(0.2); _playKeyClick();
}
const OWN = Object.freeze({ // what field.game may replace
    ammo: { gun: { max: 5, reload: 80 }, missile: { max: 2, reload: 260 }, bomb: { max: 3, reload: 420 }, flare: { max: 1, reload: 170 } },
    names: { gun: 'SHELL', missile: 'MORTAR', bomb: 'MINE', flare: 'SPRING' },
    keys: [['throttleUp yawLeft throttleDown yawRight', 'Drive and turn'], ['rollLeft rollRight pitchUp pitchDown Mouse', 'Turret, and how far the mortar throws. Left alone, the turret aims by itself'], ['fire', 'Shell: bounces off a wall once'], ['missile', 'Mortar: over walls, into the ring'], ['flares', 'Spring: leap and ram'], ['bomb', 'Mine, laid behind you']],
    labels: { shoot: 'SHELL', missile: 'MORTAR', bomb: 'MINE', flare: 'SPRING' },
});
const rammed = new WeakMap(); // when each was last run into

export const tank = {
    id: 'tank', name: 'Wind-up tank', sticks: 'drive', points: [[0, 0, 11, 14], [0, 0, -11, 14], [0, 10, 0, 10]], velocity: new THREE.Vector3(), rev: 0, materials: [],
    mesh() { if (!model) { model = tankModel(RUDY); model.root.position.y = -RIDE; model.root.traverse(o => { if (o.material?.emissive && !tank.materials.includes(o.material)) tank.materials.push(o.material); }); } return model.root; },
    get drive() { return t; }, get turret() { return turretYaw; },     /** How high its body is there, or null where it cannot climb to (player/copilot/steer.js). */
    rideAt(x, z) { const y = ground(x, z, t.y + 13); return Math.abs(y - t.y) > 14 ? null : y + 31; },
    get reach() { return reach; }, get snapped() { return snapped; }, get blocked() { return blocked; }, get roof() { return roof; }, get caught() { return caught; },
    /** Where the pilot last had it pointed, while that is remembered (player/copilot/steer.js). */
    get ownAim() { return free < FORGET ? own.yaw : null; }, get locked() { return locked; }, mines, shells, lobbed,
    /** For the tests and the scripted driver: point the turret as the mouse would. */
    aimAt(yaw, distance = reach) { aimYaw = wrap(yaw); reach = clamp(distance, MORTAR.near, MORTAR.far); still = 0; },
    place(position, heading) {
        Object.assign(t, newDrive(position.x, ground(position.x, position.z, position.y + TANK.step), position.z, heading));
        aimYaw = turretYaw = eyeYaw = heading; knock = 0; tip = lean = nod = kick = 0; locked = null; still = 999; free = Infinity; slant = 0; snapped = false; snap = true; tank.velocity.set(0, 0, 0); pose(1);
    },
    fly(dt, input) {
        if (field.game?.fly?.(t, dt, input)) { aimYaw = turretYaw = eyeYaw = own.yaw = t.heading; tip = field.game.tip ?? 0; pose(dt); settle(dt, input); return; }
        wait = Math.max(0, wait - dt); const S = solidWorld()?.solids;
        steerTurret(input, dt); lookUp(); turning.forward = input.forward; turning.turn = -input.turn;
        const was = t.heading; drive(t, turning, dt, world); const by = t.heading - was; aimYaw = wrap(aimYaw + by); turretYaw = wrap(turretYaw + by); own.yaw = wrap(own.yaw + by); eyeYaw = wrap(eyeYaw + by); // it rides on the hull
        eyeYaw = wrap(eyeYaw + wrap((still > ALONE ? t.heading + 0.35 * wrap(aimYaw - t.heading) : aimYaw) - eyeYaw) * ease(0.16, dt)); // by itself it does not drag the view along
        if (t.landed > 0.5) { smoke(_o.set(t.x, t.y + 3, t.z), 8, 40); addShake(0.12); _playKeyClick(); }
        bounceShells(S); stepLobbed(dt, S); stepMines(dt); pose(dt); settle(dt, input);
    },
    contact(solids, dt, now) {
        const hard = field.game?.held ? 0 : Math.max(bump(t, solids, now), pushOff());
        if (hard > 1.3 && jolt < 0.1) { jolt = 1; addShake(Math.min(0.3, hard * 0.07)); _playKeyClick(); field.onRam?.(t, hard); }
        plane.position.set(t.x, t.y + RIDE, t.z); tank.velocity.set(t.vx, 0, t.vz);
    },
    touch: () => true, // pushOff above has seen to it
    camera(dt, camera) {
        if (field.game?.camera?.(dt, camera, t)) return;
        const s = Math.sin(eyeYaw), c = Math.cos(eyeYaw), far = (reach - MORTAR.near) / (MORTAR.far - MORTAR.near), up = EYE.up + 16 * far, k = snap ? 1 : ease(0.2, dt); snap = false;
        tall += ((locked?.hp > 0 && locked.aimUp > 60 && locked.group.position.distanceTo(plane.position) < 320 ? 1 : 0) - tall) * ease(0.05, dt); // a giant: farther back, and up to his face
        lift += ((roof?.hp > 0 ? 1 : 0) - lift) * (k === 1 ? 1 : ease(0.05, dt)); // over the eaves, to see what lies on the roof and the ring with it
        const back = EYE.back + 50 * tall + 40 * lift, d = roof?.hp > 0 ? (aloft = roof.group.position.y - t.y, Math.hypot(roof.group.position.x - t.x, roof.group.position.z - t.z)) : EYE.ahead;
        deep += (d - deep) * ease(0.05, dt); const ahead = EYE.ahead + (deep - EYE.ahead) * lift, low = 20 - 10 * (1 - far) + 44 * tall;
        _v.set(t.x - s * back, t.y + up - 14 * tall + (aloft + 60 - up) * lift, t.z - c * back); camera.position.lerp(_v, k);
        _w.set(t.x + s * ahead, t.y + low + (aloft * 0.72 - low) * lift, t.z + c * ahead); camera.lookAt(_w);
        sight();
    },
    aim(origin, dir) { muzzle(origin, dir); }, sightAt: 0,
    use(action) {
        if (field.game) { field.game.use(action); return true; }
        if (action === 'fire') fire();
        const own = LOADED[action]; if (own && state[`${own[0]}Ammo`] > 0) { spend(own[0]); own[1](); }
        return true;
    },
    get ammo() { return field.game?.ammo ?? OWN.ammo; },
    get names() { return field.game?.names ?? OWN.names; },
    get keys() { return field.game?.keys ?? OWN.keys; },
    get touchHint() { return field.game?.touchHint ?? ['Stick: drive and turn', settings.tankAim === 'stick' ? 'Right stick: turret, and how far the mortar throws' : 'Turret and mortar snap to the target, or drag on the right', 'MORTAR: over walls, into the ring', 'SPRING: leap and ram', 'MINE: laid behind you']; },
    get labels() { return field.game?.labels ?? OWN.labels; },
    sound: { wave: 'square', hz: [44, 88], cut: [180, 620], beat: [9, 26], depth: 0.8, gain: [0.012, 0.04] },
    debris: [0x5f7a3a, 0x43572a, 0xd8552b, 0xdcae52, 0x2a2e35, 0xf5ead0],
    leave() { if (dots) dots.visible = ghost.visible = ring.visible = spot.visible = false; for (const list of [lobbed, mines]) for (const o of list.splice(0)) scene.remove(o.mesh); shells.length = 0; },
};
const turning = { forward: 0, turn: 0 };
const settle = (dt, input) => { tank.rev += (Math.max(Math.min(1, Math.abs(ahead(t)) / TANK.speed), Math.abs(input.turn) * 0.5) - tank.rev) * ease(0.1, dt); };
/** Out of the units that stand in the way: `userData.girth` is how wide one is. */
function pushOff() {
    let hard = 0;
    for (const u of airUnits) {
        const r = u.userData.girth; if (!r || !(u.hp > 0 || u.userData.wreck)) continue;
        const g = u.group.position, dx = t.x - g.x, dz = t.z - g.z, d = Math.hypot(dx, dz), least = r + 17;
        if (d >= least || d < 0.01 || Math.abs(g.y - t.y) > 40) continue;
        const nx = dx / d, nz = dz / d; t.x += nx * (least - d); t.z += nz * (least - d);
        const into = -(t.vx * nx + t.vz * nz); if (into > 0) { if (t.spring > 0) ram(u); else { t.vx += nx * into; t.vz += nz * into; } hard = Math.max(hard, into); }
    }
    return hard;
}
export default tank;
