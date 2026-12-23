/** Visual effects: explosions, tracers, muzzle flashes, pickup bursts, dying-unit blink, player debris. */
import { updateFires } from './fire.js';
import { explosionMaxSize, gravity, groundLevel } from '../config.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { unbatch } from '../core/batches.js';
import { keepDraws } from '../core/offSeed.js';
import { bombBlast, fireball, updateOrdnance } from './ordnanceFx.js';
import { playExplosion } from '../audio.js';
import { disposeGroup, randomRange } from '../core/utils.js';
import { hitMarkerEl, memDebugEl } from '../ui/dom.js';
import { craft } from '../player/craft.js';
import { vehicle } from '../player/vehicle.js';
import { _planeMaterials, _playerMuzzleLight, plane } from '../player/plane.js';
import { _fenceRegistry, activeExplosions, airUnits, bullets, collectibles, enemies, enemyBullets, groundUnits, markers, missiles } from '../entities/registry.js';
import { explosion, updateParticles } from './particles.js';
import { shakeFrom, updateShake } from './shake.js';
import { HEART_MOTION, collectibleMat, moveCollectible } from '../entities/collectibles.js';
import { moveTube, tubes } from '../entities/tubes.js';
import { heightAt } from '../world/terrain.js';
import { reducedMotion } from '../core/settings.js';
let _motionTime = 0; // seconds of flight with motion on: drives the moving hearts and tubes
const _onLoop = new WeakSet(); // hearts and tubes that have been laid on their loop once (reduced motion holds them there)

keepDraws(1); // the tracers' material (core/offSeed.js)
let _graceBlinking = false; // plane emissive currently driven by the spawn-grace blink
// --- Visual effects (ideas 1-6) ---
export const _dyingMarkers   = []; // torus rings blink-out after marker pickup (idea 2)
export const _dyingGround    = []; // ground units blink before final dispose (idea 5)
export const _dyingAirUnits  = []; // air units blink before final dispose (idea 5)
export const _dyingEnemies   = []; // enemy fighter parts blink before dispose (idea 5)
const _planeDebris    = []; // debris pieces after player destruction (idea 6)
/**
 * An explosion at `p`: fireball, smoke and sparks (effects/particles.js), and a jolt of the camera when it is close.
 * `size` scales it per weapon (1: a unit destroyed). activeExplosions keeps the recent ones for as long as the fireball lasts.
 * kind: 'bomb' adds what a bomb throws up, 'napalm' a gulp of burning fuel (effects/ordnanceFx.js).
 */
export function createExplosion(p, size = 1, kind = '') {
    if (kind === 'bomb') { bombBlast(p); explosion(p, size * 1.4); } // its blast reaches 50 units: show it
    else { explosion(p, size); if (kind === 'napalm') fireball(p); }
    if (size >= 0.5) { shakeFrom(p, size); playExplosion(size, plane.position.distanceTo(p)); }
    activeExplosions.push({ maxSize: explosionMaxSize * size, life: 60 });
}
export function updateExplosions(dt) { // §4.5: frame-rate independent
    for (let i = activeExplosions.length - 1; i >= 0; i--) if ((activeExplosions[i].life -= dt) <= 0) activeExplosions.splice(i, 1);
}
export function updateEffects(dt) {
    updateParticles(dt); updateOrdnance(dt); updateShake(dt);
    updateFires(dt); // burning buildings, napalm, smouldering wrecks (effects/fire.js)
    // ── Heart collectible spin + bob + heartbeat glow ─────────────
    state._heartbeatPhase += 0.028 * dt; // ~1 beat per 3.5 s
    // double-thump: two quick peaks close together, then rest
    const _hbRaw = Math.sin(state._heartbeatPhase) * 0.5 + Math.sin(state._heartbeatPhase * 2.1) * 0.5;
    const _hbGlow = Math.max(0, _hbRaw); // 0..1 positive-only pulse
    const _hbIntensity = 0.25 + _hbGlow * 1.4;
    collectibleMat.emissiveIntensity = _hbIntensity;
    // Reduced motion (core/settings.js): hearts and tubes hold a place on their loop — no drift, sway, swirl or turning
    // constellation — and their clock stands still, so they move on from that place when motion is back. They still
    // spin, bob and glow. Each one is laid on its loop once, at the clock's time, even when motion is reduced from the
    // start: its start place (home, origin) is not a point of the loop, and switching motion on later would jump it there.
    const _still = reducedMotion();
    if (!_still) _motionTime += dt / 60;
    for (let i = 0; i < collectibles.length; i++) {
        const _hc = collectibles[i];
        _hc.rotation.y += 0.018 * dt;
        _hc.userData.bobPhase += 0.022 * dt;
        if (!_still) moveCollectible(_hc, _motionTime); // its constellation turning, its own swirl (entities/collectibles.js)
        else if (!_onLoop.has(_hc)) { moveCollectible(_hc, _motionTime); _onLoop.add(_hc); } // reduced from the start: once, onto the loop
        _hc.position.y = Math.max(_hc.userData.originY + Math.sin(_hc.userData.bobPhase) * 2.5, heightAt(_hc.position.x, _hc.position.z) + HEART_MOTION.clearance);
    }
    // Tubes drift and sway; their hearts slide, bob and glow
    for (const _tb of tubes) {
        if (!_tb.completed) {
            if (!_still) moveTube(_tb, _motionTime);
            else if (!_onLoop.has(_tb)) { moveTube(_tb, _motionTime); _onLoop.add(_tb); } // reduced from the start: once, onto the loop
        }
        for (const _tc of _tb.collectibles) {
            _tc.rotation.y += 0.018 * dt;
            if (_tc.userData.bobPhase !== undefined) {
                _tc.userData.bobPhase += 0.022 * dt;
                _tc.position.y = _tc.userData.originY + Math.sin(_tc.userData.bobPhase) * 2.5;
            }
            if (_tc.material && _tc.material.emissiveIntensity !== undefined) _tc.material.emissiveIntensity = _hbIntensity;
        }
    }
    // ── Idea 2: Dying markers (torus blink-out over 3 s) ─────────
    for (let i = _dyingMarkers.length - 1; i >= 0; i--) {
        const d = _dyingMarkers[i];
        d.timer -= dt;
        const bp = Math.max(2, Math.round(d.timer * 0.22));
        d.mesh.visible = (Math.floor(d.timer) % (bp * 2)) < bp;
        if (d.timer <= 0) { disposeGroup(d.mesh); scene.remove(d.mesh); _dyingMarkers.splice(i, 1); } // torus + its axis line
    }
    // ── Idea 5: Dying ground units (blink then dispose) ──────────
    for (let i = _dyingGround.length - 1; i >= 0; i--) {
        const d = _dyingGround[i];
        d.timer -= dt;
        const bp = Math.max(2, Math.round(d.timer * 0.22));
        d.mesh.visible = (Math.floor(d.timer) % (bp * 2)) < bp;
        if (d.timer <= 0) { disposeGroup(d.mesh); d.mesh.parent?.remove(d.mesh); _dyingGround.splice(i, 1); }
    }
    // ── Idea 5: Dying air units ───────────────────────────────────
    for (let i = _dyingAirUnits.length - 1; i >= 0; i--) {
        const d = _dyingAirUnits[i];
        d.timer -= dt;
        const bp = Math.max(2, Math.round(d.timer * 0.22));
        d.group.visible = (Math.floor(d.timer) % (bp * 2)) < bp;
        if (d.timer <= 0) { disposeGroup(d.group); scene.remove(d.group); _dyingAirUnits.splice(i, 1); }
    }
    // ── Idea 5: Dying enemy fighter parts ────────────────────────
    for (let i = _dyingEnemies.length - 1; i >= 0; i--) {
        const d = _dyingEnemies[i];
        d.timer -= dt;
        const bp = Math.max(2, Math.round(d.timer * 0.22));
        const vis = (Math.floor(d.timer) % (bp * 2)) < bp;
        d.parts.forEach(p => p.visible = vis);
        if (d.timer <= 0) { d.parts.forEach(p => { unbatch(p); p.geometry.dispose(); scene.remove(p); }); if (d.mat) d.mat.dispose(); _dyingEnemies.splice(i, 1); }
    }
    // ── Idea 6: Plane debris physics ─────────────────────────────
    for (let i = _planeDebris.length - 1; i >= 0; i--) {
        const d = _planeDebris[i];
        d.velocity.y -= gravity * dt * 0.45;
        d.mesh.position.addScaledVector(d.velocity, dt);
        d.mesh.rotation.x += d.angVel.x * dt;
        d.mesh.rotation.y += d.angVel.y * dt;
        d.mesh.rotation.z += d.angVel.z * dt;
        d.life -= dt;
        if (d.mesh.position.y < groundLevel + 1 || d.life <= 0) {
            scene.remove(d.mesh); d.mesh.geometry.dispose(); d.mesh.material.dispose(); _planeDebris.splice(i, 1);
        }
    }
    // ── Spawn grace period — white blink while invincible (timer ticks in main.js) ──
    if (state._graceTimer > 0) {
        const glow = Math.floor(state._graceTimer * 8) % 2 === 0; // 4 Hz blink
        _planeMaterials.forEach(m => m.emissive.setHex(glow ? 0xffffff : 0x000000));
        _graceBlinking = true;
    } else if (_graceBlinking) {
        _planeMaterials.forEach(m => m.emissive.setHex(0x000000));
        _graceBlinking = false;
    }
    // ── Idea 3: Player blink-on-damage ───────────────────────────
    if (state._playerBlinkTimer > 0) {
        state._playerBlinkTimer = Math.max(0, state._playerBlinkTimer - dt);
        const isRed = Math.floor(state._playerBlinkTimer / 3) % 2 === 0;
        _planeMaterials.forEach(m => m.emissive.setHex(isRed ? 0xff1100 : 0x000000));
        if (state._playerBlinkTimer <= 0) _planeMaterials.forEach(m => m.emissive.setHex(0x000000));
    }
    // ── Idea 4: Hit-confirm crosshair ────────────────────────────
    if (state._hitMarkerTimer > 0) {
        state._hitMarkerTimer = Math.max(0, state._hitMarkerTimer - dt);
        hitMarkerEl.style.opacity = state._hitMarkerTimer > 0 ? '1' : '0';
    }
    if (state._killMarkerTimer > 0) state._killMarkerTimer = Math.max(0, state._killMarkerTimer - dt);
    hitMarkerEl.classList.toggle('kill', state._killMarkerTimer > 0); // kills flash gold and larger
    // ── G20: streak multiplier display decay ─────────────────────
    // ── V13: muzzle light decay ───────────────────────────────────
    if (_playerMuzzleLight.intensity > 0) _playerMuzzleLight.intensity = Math.max(0, _playerMuzzleLight.intensity - 0.45 * dt);
    // ── V13: empty-clip flash ─────────────────────────────────────
    if (state._emptyClipFlash > 0) state._emptyClipFlash = Math.max(0, state._emptyClipFlash - dt);
    // ── Idea 10: Memory / entity debug panel ─────────────────────
    state._memDebugTimer = Math.max(0, state._memDebugTimer - dt);
    if (state._memDebugTimer <= 0 && memDebugEl.classList.contains('active')) {
        state._memDebugTimer = 120;
        let html = '<strong>MEM</strong><br>';
        if (performance.memory) {
            html += `heap: ${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)}` +
                    `/${(performance.memory.totalJSHeapSize / 1048576).toFixed(0)} MB<br>`;
        }
        const fencePosts = Object.values(_fenceRegistry).reduce((s, r) => s + r.posts.length, 0);
        // [label, value, unit]
        const counts = [
            ['scene',      scene.children.length,                                          'obj'],
            ['fencePosts', fencePosts,                                                     'meshes'],
            ['ground',     groundUnits.length,                                             'units'],
            ['air',        airUnits.length,                                                'units'],
            ['enemies',    enemies.length,                                                 'units'],
            ['bullet',     bullets.length,                                                 'proj'],
            ['eBullet',    enemyBullets.length,                                            'proj'],
            ['missiles',   missiles.length,                                                'proj'],
            ['expl',       activeExplosions.length,                                        'fx'],
            ['collect',    collectibles.length,                                            'items'],
            ['markers',    markers.length,                                                  'items'],
            ['tubeOrbs',   tubes.reduce((s, t) => s + t.collectibles.length, 0),          'items'],
        ].filter(c => c[1] > 0).sort((a, b) => b[1] - a[1]);
        html += counts.map(([n, v, u]) => `${n}: <b>${v}</b> ${u}`).join('<br>');
        memDebugEl.innerHTML = html;
    }
}
// Idea 6: shatter plane into tumbling debris pieces
export function spawnPlaneDebris() {
    plane.visible = false;
    const fwd   = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(plane.quaternion);
    const up    = new THREE.Vector3(0, 1, 0).applyQuaternion(plane.quaternion);
    const colors = vehicle()?.debris ?? craft.now?.debris ?? [0xffffff, 0xffffff, 0x001f5a, 0xffffff, 0x333344, 0xffffff];
    for (let _i = 0; _i < 6; _i++) {
        const geo = new THREE.BoxGeometry(randomRange(1.5, 4.5), randomRange(0.15, 0.6), randomRange(1, 4.5));
        const mat = new THREE.MeshStandardMaterial({ color: colors[_i] });
        const m = new THREE.Mesh(geo, mat);
        m.position.copy(plane.position)
            .addScaledVector(right, randomRange(-4.5, 4.5))
            .addScaledVector(fwd,   randomRange(-2, 3))
            .addScaledVector(up,    randomRange(-0.5, 2));
        m.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        scene.add(m);
        _planeDebris.push({
            mesh: m,
            velocity: new THREE.Vector3(
                (Math.random() - 0.5) * 0.45 + fwd.x * state.speed * 0.4,
                0.08 + Math.random() * 0.28,
                (Math.random() - 0.5) * 0.45 + fwd.z * state.speed * 0.4
            ),
            angVel: new THREE.Vector3(
                (Math.random() - 0.5) * 0.13,
                (Math.random() - 0.5) * 0.13,
                (Math.random() - 0.5) * 0.13
            ),
            life: 150 + ~~(Math.random() * 90)
        });
    }
}
