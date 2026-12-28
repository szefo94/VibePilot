/** Player weapon actions: gun, bombs, missiles, napalm, flares. */
import { BOMB_RELOAD_TIME, FLARE_DURATION, FLARE_RELOAD_TIME, GUN_RELOAD_TIME, MISSILE_DROP_PHASE, MISSILE_INITIAL_SPEED, MISSILE_RELOAD_TIME, NAPALM_RELOAD_TIME, bombAoERadius, bombCooldownTime, bombDamage, bulletDamage, bulletLife, missileLife, shootCooldownTime } from '../config.js';
import { mounted, muzzleSpeed } from '../player/flightMode.js';
import { blown, flightNumbers } from '../player/mountState.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { _bombDroop, _bombOffset, _sv1, _sv2, _sv3, _up3, _wv1 } from '../core/scratch.js';
import { _playBombDrop, _playEmptyClip, _playFlare, _playGunShot, _playToyGun, _playMissileLaunch, _playNapalmDrop } from '../audio.js';
import { craft } from '../player/craft.js';
import { arms, reloadOf, sight, uses, vehicle } from '../player/vehicle.js';
import { _playerMuzzleLight, plane } from '../player/plane.js';
import { bombs, bullets, missiles, napalmBombs } from '../entities/registry.js';
import { entityPosition, isAlive, lockTarget } from '../entities/contract.js';
import { bombRadius, createBombMesh, createMissileMesh } from './resources.js';
import { flareSalvo, muzzleBlast, napalmRelease } from '../effects/ordnanceFx.js';
import { STREAK, streaks } from '../effects/shots.js';
import { MISSILE_PAIRS, noseSide } from '../entities/fighterModel.js';
import { keepDraws, offSeed } from '../core/offSeed.js';
import { runHooks } from '../game/hooks.js';

// A round is a point in the scene; the streak of light is drawn by effects/shots.js, all of them in one call
export const _playerBulletPool = [];
streaks(bullets, STREAK.cannon, bulletLife);
streaks(napalmBombs, STREAK.gel);
keepDraws(2); // the round's own geometry and material, once (core/offSeed.js)
const GUN_PORT = new THREE.Vector3(noseSide(-0.3, 3.35) + 0.06, -0.3, 3.7); // on the left cheek (entities/fighterModel.js)
let barrel = 0; // of a craft with several guns
const GUN_LIGHT = 0xffa500, FLARE_LIGHT = 0xfff0d0;

// --- Single-press weapon actions (shared by keyboard, mouse and gamepad) ---
// Each checks ammo/cooldown, fires, and starts the reload when the magazine empties.
export function tryDropBomb() {
    if (uses('bomb')) return;
    if (state.bombCooldown > 0 || state.bombAmmo <= 0) return;
    dropBomb(); state.bombCooldown = bombCooldownTime;
    if (--state.bombAmmo <= 0) state.bombReloadTimer = reloadOf('bomb', BOMB_RELOAD_TIME);
}
export function tryFireMissile() {
    if (uses('missile')) return;
    if (state.missileAmmo <= 0) return;
    fireMissile();
    if (--state.missileAmmo <= 0) state.missileReloadTimer = reloadOf('missile', MISSILE_RELOAD_TIME);
}
export function tryDeployFlares() {
    if (uses('flares')) return;
    if (state.flareAmmo <= 0) return;
    const cry = craft.now?.cry; // a beast has no flares, but a voice
    if (!cry) { state.flareTimer = FLARE_DURATION; deployFlareEffect(); }
    runHooks('playerFired', cry ? 'cry' : 'flare', { p: plane.position });
    if (--state.flareAmmo <= 0) state.flareReloadTimer = reloadOf('flare', cry?.reload ?? FLARE_RELOAD_TIME);
}
export function tryDropNapalm() {
    if (uses('napalm')) return;
    if (state.napalmAmmo <= 0) return;
    dropNapalm();
    if (--state.napalmAmmo <= 0) state.napalmReloadTimer = NAPALM_RELOAD_TIME;
}

/** The gun, once per simulated step. The cooldown keeps its remainder, so the fire rate is the same at any frame rate (≤ 3 shots per step). */
export function pullTrigger(dt, held) {
    state.shootCooldown -= dt;
    if (!held) { state.shootCooldown = Math.max(0, state.shootCooldown); return; }
    if (vehicle() && state.gunMaxAmmo <= 0) return; // it has none
    const pause = mounted() ? flightNumbers().shots : shootCooldownTime;
    for (let shots = 0; shots < 3 && state.shootCooldown <= 0; shots++) {
        if (state.gunAmmo > 0) { fireBullet(); state.shootCooldown += pause; if (--state.gunAmmo <= 0) state.gunReloadTimer = reloadOf('gun', GUN_RELOAD_TIME); }
        else { state._emptyClipFlash = 8; state.shootCooldown = shootCooldownTime; _playEmptyClip(); break; } // V13 / A11
    }
    state.shootCooldown = Math.max(state.shootCooldown, -shootCooldownTime); // don't bank shots past the cap
}

// --- Actions & Events ---
export function fireBullet() {
    const b = _playerBulletPool.pop() || offSeed(() => new THREE.Object3D());
    sight(b.position, _sv1); b.position.addScaledVector(_sv1, 3);
    b.velocity = _sv1.clone().multiplyScalar(muzzleSpeed()); // clone needed — velocity persists on bullet
    const beast = mounted() ? flightNumbers() : null; if (beast) b.velocity.add(blown);
    (b.prevPosition || (b.prevPosition = new THREE.Vector3())).copy(b.position); // pooled bullets: reset swept segment
    b.life = bulletLife; b.under = false;
    b.userData = { type: 'bullet', collisionRadius: .3, damage: Math.round((beast?.shot ?? bulletDamage) * state.playerDamageMultiplier), heavy: beast && Math.round(beast.heavy * state.playerDamageMultiplier) };
    bullets.push(b); scene.add(b);
    // The round flies down the middle of the plane, where the sight is; it is drawn leaving the gun and sliding onto that line
    const own = arms(), gun = own?.guns?.[barrel++ % own.guns.length]; b.thrown = !!own?.shot?.own;
    if (vehicle()) { _sv2.copy(b.position); vehicle().muzzle?.(_sv2); }
    else (gun ? _sv2.set(...gun) : _sv2.copy(GUN_PORT)).applyMatrix4(plane.matrixWorld);
    if (own?.shot?.leaves) own.shot.leaves(_sv2, _sv1, state.speed); else muzzleBlast(_sv2, _sv1, state.speed);
    (b.muzzle ??= new THREE.Vector3()).copy(_sv2).sub(b.position);
    b.muzzle.addScaledVector(_sv1, -b.muzzle.dot(_sv1));
    own?.shot?.fly?.(b, 0);
    if (own?.shot?.sound) _playToyGun(own.shot.sound); else _playGunShot();
    _playerMuzzleLight.color.setHex(own?.shot?.light ?? GUN_LIGHT); _playerMuzzleLight.intensity = 2.5; // V13
    runHooks('playerFired', 'gun', { p: b.position, d: _sv1 });
}
export function dropBomb() {
    const b = offSeed(craft.now?.bomb ?? createBombMesh);
    b.quaternion.copy(plane.quaternion);
    _wv1.set(0, 0, 1).applyQuaternion(plane.quaternion); // forward direction
    b.position.copy(plane.position).add(_bombOffset);
    b.velocity = _wv1.clone().multiplyScalar(state.speed).add(_bombDroop);
    b.userData = { type: 'bomb', collisionRadius: bombRadius, damage: Math.round(bombDamage * state.playerDamageMultiplier), aoERadius: bombAoERadius };
    bombs.push(b); scene.add(b);
    if (craft.now?.sounds?.bomb) craft.now.sounds.bomb(); else _playBombDrop();
    runHooks('playerFired', 'bomb', { p: b.position, v: b.velocity });
}
export const LAUNCH_SCALE = 0.4;
const THROWN = Object.freeze({ speed: 1.7, free: 5 }); // what is thrown (craft.js `thrown`) leaves the hand fast, and homes after so many frames
/** Missile pairs still under the plane, 1…3 while any is left: a magazine larger than three pairs empties them in step. */
export const pairsLeft = () => Math.ceil(MISSILE_PAIRS.length * Math.min(1, state.missileAmmo / state.missileMaxAmmo));
export function fireMissile() {
    // Home on what the lock-on reticle shows: the target nearest the nose, else the nearest (entities/contract.js)
    const v = vehicle();
    sight(_sv2, _sv1);
    const entity = lockTarget(_sv2, _sv1);
    const target = entity && { pos: () => entityPosition(entity), alive: () => isAlive(entity) };
    sight(_wv1, _sv1); // forward
    // The pair that goes is the one that disappears from under the plane (player/stores.js)
    const i = MISSILE_PAIRS.length - Math.max(1, pairsLeft()), [x, y, z] = craft.now?.stores?.[i]?.at ?? MISSILE_PAIRS[i];
    if (v) { v.muzzle?.(_wv1); _sv3.copy(_wv1); } // (a vehicle fires them one by one)
    else { _wv1.set(-x, y, z).applyMatrix4(plane.matrixWorld); _sv3.set(x, y, z).applyMatrix4(plane.matrixWorld); }
    const own = arms(), thrown = own?.thrown;
    const spawnOne = (origin) => {
        const m = own?.missile?.(i) ?? createMissileMesh();
        m.position.copy(origin);
        m.scale.setScalar(LAUNCH_SCALE); // it hangs at the plane's scale and grows to its own as it drops
        // Initial velocity: slow forward + downward drop
        m.velocity = _sv1.clone().multiplyScalar(thrown ? THROWN.speed : MISSILE_INITIAL_SPEED);
        if (!thrown) m.velocity.y -= 0.18;
        m.target = target; m.userData.thrown = thrown;
        m.life = missileLife;
        m.speed = thrown ? THROWN.speed : MISSILE_INITIAL_SPEED;
        m.dropPhase = thrown ? THROWN.free : MISSILE_DROP_PHASE;
        if (thrown) m.scale.setScalar(1);
        _sv2.copy(m.velocity).normalize();
        m.quaternion.setFromUnitVectors(_up3, _sv2);
        missiles.push(m); scene.add(m);
    };
    spawnOne(_wv1); // lTip
    if (!v) spawnOne(_sv3); // rTip
    if (own?.sounds?.missile) own.sounds.missile(); else _playMissileLaunch();
    runHooks('playerFired', 'missile', { origins: [_wv1, _sv3], d: _sv1, target: entity });
}
export function dropNapalm() {
    _wv1.set(0, 0, 1).applyQuaternion(plane.quaternion); // forward
    const fwdX = _wv1.x, fwdZ = _wv1.z;
    for (let _ci = 0; _ci < 50; _ci++) {
        const orb = offSeed(() => new THREE.Object3D()); // drawn as a streak of burning gel (effects/shots.js)
        orb.position.copy(plane.position).add(_bombOffset);
        const spd = state.speed * (0.5 + Math.random() * 1.1);
        const sx = (Math.random() - 0.5) * 0.18, sz = (Math.random() - 0.5) * 0.18;
        const fwdBias = 0.75 + Math.random() * 0.5; // strong forward bias
        orb.velocity = new THREE.Vector3(fwdX * fwdBias + sx, 0.04 + Math.random() * 0.14, fwdZ * fwdBias + sz)
            .normalize().multiplyScalar(spd).add(_bombDroop.clone().multiplyScalar(0.2));
        orb.userData = { isNapalmCluster: true, trail: _ci % 3 ? Infinity : 4 + _ci % 5 }; // one in three leaves flames behind it
        napalmBombs.push(orb); scene.add(orb);
    }
    napalmRelease(plane.position, _sv2.copy(_wv1).multiplyScalar(state.speed));
    _playNapalmDrop();
    runHooks('playerFired', 'napalm', { p: plane.position, d: _wv1, speed: state.speed });
}
const own = { position: plane.position, quaternion: plane.quaternion, get speed() { return state.speed; } };
export function deployFlareEffect() {
    flareSalvo(() => (state._playerDown || state.isGameOver ? null : own), () => {
        _playFlare();
        _playerMuzzleLight.color.setHex(FLARE_LIGHT); _playerMuzzleLight.intensity = 5;
    });
}
