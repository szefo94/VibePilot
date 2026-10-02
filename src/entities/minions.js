/**
 * Boss minions (entities/bosses.js 'minions' attack): the kraken's squidlings, Specimen 47's facehuggers and the
 * dragon's wyrmlings.
 *
 *   flying   they home in on a pilot (slower than a missile, faster than a cruising plane) and can be shot down
 *   latched  one that reaches its pilot clings to the plane and bites: it drains MINION.drain of the pilot's max HP
 *            over MINION.latch frames, then drops off dead
 *   shake    rolling hard (MINION.shakeRate of the max roll rate, for MINION.shakeFrames) throws every latched
 *            minion off
 *
 * Targets come from `minionTargets()` (the local player; multiplayer's host adds the others through
 * setMinionTargets). Damage to a remote target goes to `remoteBite(targetId, damage)`. The host shares them
 * (minionSnapshot); the other players draw that (applyMinionSnapshot) and report hits and shakes back (hooks
 * 'minionHit', 'minionShake'), which the host applies (hitMinion, shakeOff).
 */
import { maxRollRate } from '../config.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { plane } from '../player/plane.js';
import { bullets } from './registry.js';
import { damagePlayer, removeBullet } from '../combat/collision.js';
import { createExplosion } from '../effects/effects.js';
import { difficulty } from '../core/settings.js';
import { showNotification } from '../ui/notifications.js';
import { runHooks } from '../game/hooks.js';
import { playScreech } from '../audio.js';

export const MINION = Object.freeze({ max: 8, speed: 1.15, turn: 0.045, life: 720, drain: 0.12, latch: 360, bites: 12, shakeRate: 0.7, shakeFrames: 45, hp: 3 });

const minions = []; // { kind, group, v, phase: 'fly' | 'latched', life, target, offset, bitten, hp, t, anim }
const localTarget = { id: 'local', local: true, get position() { return plane.position; }, get alive() { return !state.isGameOver && !state._playerDown; } };
let targetsFn = () => [localTarget], remoteBite = null, shake = 0, nextId = 1;
const warn = document.createElement('div');
warn.id = 'parasite-warning'; warn.hidden = true; warn.setAttribute('role', 'alert');
document.body.appendChild(warn);
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

/** Multiplayer: who minions may chase ([{ id, local, position, alive, maxHP? }] — bites drain a share of maxHP) and how bites on others are delivered. */
export function setMinionTargets(targets, onBite) { targetsFn = targets || (() => [localTarget]); remoteBite = onBite || null; }

// --- Models ------------------------------------------------------------------------------------------------------------
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, flatShading: true, ...o });
const glow = color => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.3, flatShading: true });
function squidling() {
    const g = new THREE.Group(), skin = mat(0xc04a7a), eye = glow(0xffe27a);
    const mantle = new THREE.Mesh(new THREE.SphereGeometry(1.1, 14, 10), skin); mantle.scale.set(1, 1.7, 1); mantle.position.z = -0.8; mantle.rotation.x = Math.PI / 2; g.add(mantle);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), eye); e.position.set(s * 0.6, 0.3, 0.5); g.add(e); }
    const arms = [];
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 2.4, 8), skin);
        arm.geometry.translate(0, -1.2, 0); arm.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.6); arm.rotation.x = -Math.PI / 2;
        g.add(arm); arms.push(arm);
    }
    return { group: g, animate: (t, latched) => arms.forEach((a, i) => { a.rotation.y = Math.sin(t * (latched ? 22 : 9) + i) * 0.5; }) };
}
function facehugger() {
    const g = new THREE.Group(), flesh = mat(0xd8c49a, { roughness: 0.4 }), dark = mat(0x8a7350), eye = glow(0x8aff66);
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.1, 14, 10), flesh); body.scale.set(1, 0.45, 1.2); g.add(body);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), eye); e.position.set(s * 0.4, 0.4, 0.9); g.add(e); }
    const legs = [];
    for (let i = 0; i < 8; i++) {
        const side = i < 4 ? -1 : 1, k = i % 4, leg = new THREE.Group();
        leg.position.set(side * 0.8, 0, 0.7 - k * 0.5);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.4, 8), dark); upper.position.x = side * 0.6; upper.rotation.z = side * 1.2;
        const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.2, 8), dark); lower.position.set(side * 1.2, -0.45, 0); lower.rotation.z = -side * 0.4;
        leg.add(upper, lower); g.add(leg); legs.push(leg);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.2, 3.2, 8), flesh); tail.position.z = -2.4; tail.rotation.x = Math.PI / 2; g.add(tail);
    return { group: g, animate: (t, latched) => { legs.forEach((l, i) => { l.rotation.z = Math.sin(t * (latched ? 16 : 7) + i) * 0.35; }); tail.rotation.y = Math.sin(t * 6) * 0.4; } };
}
function wyrmling() { // the dragon's brood: a small red drake on flapping wings
    const g = new THREE.Group(), scale = mat(0x9a2418), dark = mat(0x3a100a), wingMat = mat(0x6a1a12, { side: THREE.DoubleSide }), eye = glow(0xffd23a), ember = glow(0xff6a1a);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 10), scale); body.scale.set(0.9, 0.8, 1.8); g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 1.1), scale); head.position.set(0, 0.4, 1.7); g.add(head);
    const throat = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), ember); throat.position.set(0, 0.1, 2.25); g.add(throat);
    for (const s of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), eye); e.position.set(s * 0.25, 0.6, 2.1); g.add(e);
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.6, 6), dark); horn.position.set(s * 0.25, 0.85, 1.4); horn.rotation.x = -1; g.add(horn);
    }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.6, 8), scale); tail.position.z = -2.4; tail.rotation.x = -Math.PI / 2; g.add(tail);
    const wings = [-1, 1].map(s => {
        const w = new THREE.Group(); w.position.set(s * 0.5, 0.4, 0.3);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.4, s * 2.6, 0.2, -0.2, s * 2.2, 0, -1.2, 0, 0, 0.4, s * 2.2, 0, -1.2, 0, 0, -0.9], 3));
        geo.computeVertexNormals();
        w.add(new THREE.Mesh(geo, wingMat)); g.add(w); w.userData.side = s;
        return w;
    });
    return { group: g, animate: (t, latched) => { const f = Math.sin(t * (latched ? 26 : 14)); wings.forEach(w => { w.rotation.z = -w.userData.side * f * 0.7; }); tail.rotation.y = Math.sin(t * 5) * 0.3; } };
}
const MODELS = { squid: squidling, hugger: facehugger, wyrmling };
const MINION_NAMES = { squid: 'SQUIDLING', hugger: 'FACEHUGGER', wyrmling: 'WYRMLING' };

// --- Behaviour -----------------------------------------------------------------------------------------------------

/** Launch `count` minions of `kind` ('squid' | 'hugger') from `from`, aimed roughly at the nearest target. */
export function spawnMinions(kind, from, count) {
    for (let i = 0; i < count && minions.length < MINION.max; i++) {
        const { group, animate } = MODELS[kind]();
        group.position.copy(from).add(_v.set((Math.random() - 0.5) * 8, Math.random() * 4, (Math.random() - 0.5) * 8));
        group.scale.setScalar(1.6);
        scene.add(group);
        const target = nearestTarget(group.position);
        const v = target ? _w.subVectors(target.position, group.position).normalize().multiplyScalar(0.7).add(_v.set((Math.random() - 0.5) * 0.6, 0.35, (Math.random() - 0.5) * 0.6)) : _w.set(0, 0.5, 0);
        minions.push({ id: nextId++, kind, group, v: v.clone(), phase: 'fly', life: MINION.life, target, offset: null, bitten: 0, hp: MINION.hp, t: Math.random() * 5, anim: animate });
    }
}
function nearestTarget(p) {
    let best = null, bestD = Infinity;
    for (const t of targetsFn()) { const d = t.alive ? t.position.distanceTo(p) : Infinity; if (d < bestD) { bestD = d; best = t; } }
    return best;
}
function kill(i, splat = true) {
    const m = minions[i];
    if (splat) createExplosion(m.group.position, 0.5);
    scene.remove(m.group);
    minions.splice(i, 1);
}
/** Remove them all (the boss is gone). */
export function clearMinions() { for (let i = minions.length - 1; i >= 0; i--) kill(i, false); }

/** Every step (entities/bosses.js). */
export function updateMinions(dt) {
    // Rolling hard shakes latched minions off the local plane
    shake = Math.abs(state.rollRate) > maxRollRate * MINION.shakeRate ? shake + dt : Math.max(0, shake - dt * 0.5);
    let onMe = 0, worst = 0;
    for (let i = minions.length - 1; i >= 0; i--) {
        const m = minions[i], g = m.group;
        m.t += dt / 60; m.life -= dt;
        m.anim(m.t, m.phase === 'latched');
        if (m.phase === 'fly') {
            if (!m.target?.alive) m.target = nearestTarget(g.position);
            if (m.target) { // home in, with a wobble
                _v.subVectors(m.target.position, g.position).normalize().multiplyScalar(MINION.speed);
                m.v.lerp(_v, MINION.turn * dt);
                m.v.x += Math.sin(m.t * 7) * 0.01; m.v.y += Math.cos(m.t * 5) * 0.01;
            }
            g.position.addScaledVector(m.v, dt);
            g.lookAt(_w.copy(g.position).add(m.v));
            // Shot down by the player's bullets
            for (let b = bullets.length - 1; b >= 0; b--) if (bullets[b].position.distanceTo(g.position) < 3) { removeBullet(bullets[b], b); m.hp--; }
            if (m.hp <= 0 || m.life <= 0) { kill(i); continue; }
            if (m.target && m.target.position.distanceTo(g.position) < 5) { // it latches on
                m.phase = 'latched'; m.life = MINION.latch;
                m.offset = new THREE.Vector3((Math.random() - 0.5) * 8, 0.8, (Math.random() - 0.5) * 3);
                // One notice per wave: not again while another is already biting (the warning bar counts them)
                if (m.target.local) playScreech(m.kind);
                if (m.target.local && !minions.some(o => o !== m && o.phase === 'latched' && o.target?.local)) showNotification(`⚠ A ${MINION_NAMES[m.kind] ?? 'PARASITE'} LATCHED ON — ROLL HARD!`, true, { local: true });
            }
        } else {
            const t = m.target;
            if (!t?.alive) { kill(i); continue; }
            // Ride the plane (the local one exactly; a remote one by its position)
            if (t.local) { g.position.copy(m.offset).applyMatrix4(plane.matrixWorld); g.quaternion.copy(plane.quaternion); }
            else g.position.copy(t.position).add(m.offset);
            // Bite: MINION.drain of max HP over the latch, in MINION.bites bites
            const every = MINION.latch / MINION.bites, before = Math.floor((MINION.latch - m.life - dt) / every), now = Math.floor((MINION.latch - m.life) / every);
            if (now > before && m.bitten < MINION.bites) {
                m.bitten++;
                const dmg = Math.max(1, Math.round(((t.maxHP ?? state.maxHP) * MINION.drain * difficulty().enemyDamage) / MINION.bites));
                if (t.local) damagePlayer(dmg, g.position); else remoteBite?.(t.id, dmg);
            }
            if (t.local) { onMe++; worst = Math.max(worst, 1 - m.life / MINION.latch); }
            if (m.life <= 0 || (t.local && shake > MINION.shakeFrames)) {
                if (t.local && m.life > 0) showNotification('Shook it off!', false, { local: true });
                kill(i);
            }
        }
    }
    if (shake > MINION.shakeFrames && !onMe) shake = 0;
    warn.hidden = !onMe;
    if (onMe) warn.textContent = `⚠ ${onMe} PARASITE${onMe > 1 ? 'S' : ''} BITING — ROLL HARD TO SHAKE ${onMe > 1 ? 'THEM' : 'IT'} OFF ${'▮'.repeat(Math.ceil((1 - worst) * 6))}`;
}

/** For tests and the multiplayer host: the minions in flight or latched. */
export const minionList = () => minions;

// --- Multiplayer ---------------------------------------------------------------------------------------------------------
/** Host: [[id, kind, x, y, z, latched, targetId]] for the others. */
export const minionSnapshot = () => minions.map(m => [m.id, m.kind, ...m.group.position.toArray().map(v => +v.toFixed(1)), m.phase === 'latched' ? 1 : 0, m.target?.id ?? null]);
/** Host: another player shot one down. */
export function hitMinion(id) { const i = minions.findIndex(m => m.id === id); if (i >= 0) kill(i); }
/** Host: another player rolled hard — everything latched on them falls off. */
export function shakeOff(targetId) { for (let i = minions.length - 1; i >= 0; i--) if (minions[i].phase === 'latched' && minions[i].target?.id === targetId) kill(i); }

const ghosts = new Map(); // others: id → { kind, group, anim, offset, t, seen }
let ghostShake = 0;
/**
 * Others: draw the host's minions. `mine(targetId)` says whether a target is this player: those latched on it ride
 * this plane and show the warning; rolling hard reports a shake ('minionShake'); bullets report hits ('minionHit').
 */
export function applyMinionSnapshot(list, mine) {
    const seen = new Set();
    for (const [id, kind, x, y, z, latched, targetId] of list) {
        seen.add(id);
        let gh = ghosts.get(id);
        if (!gh) { const { group, animate } = MODELS[kind](); group.scale.setScalar(1.6); scene.add(group); gh = { group, anim: animate, offset: new THREE.Vector3((Math.random() - 0.5) * 8, 0.8, (Math.random() - 0.5) * 3), t: Math.random() * 5 }; ghosts.set(id, gh); }
        const was = gh.mine;
        gh.latched = !!latched; gh.mine = latched && mine(targetId); gh.to = new THREE.Vector3(x, y, z);
        if (gh.mine && !was) playScreech(kind); // the host's minion just latched on us
    }
    for (const [id, gh] of ghosts) if (!seen.has(id)) { createExplosion(gh.group.position, 0.5); scene.remove(gh.group); ghosts.delete(id); }
}
/** Others: every step. */
export function updateMinionGhosts(dt) {
    let onMe = 0;
    for (const [id, gh] of ghosts) {
        gh.t += dt / 60; gh.anim(gh.t, gh.latched);
        if (gh.mine) { onMe++; gh.group.position.copy(gh.offset).applyMatrix4(plane.matrixWorld); gh.group.quaternion.copy(plane.quaternion); continue; }
        if (gh.to) { const prev = gh.group.position.clone(); gh.group.position.lerp(gh.to, Math.min(1, 0.25 * dt)); if (prev.distanceToSquared(gh.group.position) > 1e-4) gh.group.lookAt(gh.group.position.clone().add(gh.group.position.clone().sub(prev))); }
        if (!gh.latched) for (let b = bullets.length - 1; b >= 0; b--) if (bullets[b].position.distanceTo(gh.group.position) < 3) { removeBullet(bullets[b], b); runHooks('minionHit', id); }
    }
    ghostShake = onMe && Math.abs(state.rollRate) > maxRollRate * MINION.shakeRate ? ghostShake + dt : 0;
    if (ghostShake > MINION.shakeFrames) { ghostShake = 0; runHooks('minionShake'); showNotification('Shook it off!', false, { local: true }); }
    warn.hidden = !onMe;
    if (onMe) warn.textContent = `⚠ ${onMe} PARASITE${onMe > 1 ? 'S' : ''} BITING — ROLL HARD TO SHAKE ${onMe > 1 ? 'THEM' : 'IT'} OFF`;
}
/** Others: forget every ghost (host gone or the boss is down). */
export function clearMinionGhosts() { for (const gh of ghosts.values()) scene.remove(gh.group); ghosts.clear(); warn.hidden = true; }
