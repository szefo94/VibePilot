/**
 * Other players' planes. Each peer is drawn from the server's room snapshots, INTERP_DELAY behind the server
 * clock so there are always two snapshots to blend between: position lerp, rotation slerp. When snapshots run
 * late it extrapolates along the last velocity for up to EXTRAPOLATE_MAX, then holds.
 *
 * Each plane carries a name tag with an HP bar, sized in the world like the plane and shown only within LABEL_RANGE
 * (faded out towards its end), and the aiming laser when its pilot has it on (STATE.f). In PvP a plane is also a proxy air unit in `airUnits`, so every
 * weapon, the lock-on reticle and missile homing treat it as a target (not a teammate's, in tdm); hits.js hands its hits to `onHit`
 * (which reports them to the server) instead of damaging it locally, and flying into it calls `onRam` (in tdm a ram claim the
 * server checks: both go down, each credited with the other's kill, BOT-10).
 */
import { camera, scene } from '../core/scene.js';
import { createExplosion } from '../effects/effects.js';
import { airUnits } from '../entities/registry.js';
import { net, serverNow } from '../net/net.js';
import { FLAGS, TEAMS } from '../net/protocol.js';
import { kitMaterial } from '../core/meshkit.js';
import { playerFuselageGeo, playerTailGeo, playerWingGeo } from '../entities/models.js';

const INTERP_DELAY = 100;    // ms — two snapshots at 20 Hz, plus jitter
const EXTRAPOLATE_MAX = 250; // ms
const STALE_MS = 3000;       // no snapshot for this long: hide the plane
const LABEL_RANGE = 320, LABEL_FADE = 90; // name tags: fully visible up to RANGE − FADE, gone beyond RANGE
const COLORS = [0xff5555, 0x55aaff, 0xffcc33, 0x66dd66, 0xcc66ff, 0xff9933, 0x33dddd, 0xff66aa];
// slot: a player's colour index, 't0'/'t1' a team's colour (tdm), 'ace' an Ace Hunt ace (bots.js)
export const colorOf = slot => (slot === 'ace' ? 0xff33cc : slot === 't0' || slot === 't1' ? TEAMS[slot[1]].color : COLORS[(slot ?? 0) % COLORS.length]);
/** A player's colour key: their team's in tdm, else their slot's. */
export const colorKey = peer => (peer.team === 0 || peer.team === 1 ? `t${peer.team}` : peer.slot);
export const cssColor = slot => `#${colorOf(slot).toString(16).padStart(6, '0')}`;

// The player's own model (entities/models.js), tinted in each player's colour: the kit material's colour multiplies
// the model's white-and-grey vertex colours
const bodyMats = new Map(); // colour → material
// Made with the first remote plane, not at module load (a uuid draw there would shift the seeded ?seed= map stream)
let laserGeo = null, laserMat = null;

function buildPlane(slot) {
    const color = colorOf(slot);
    if (!bodyMats.has(color)) bodyMats.set(color, kitMaterial({ color, metalness: 0.25, roughness: 0.6 }));
    const mat = bodyMats.get(color), g = new THREE.Group();
    for (const geo of [playerFuselageGeo, playerWingGeo(-1), playerWingGeo(1), playerTailGeo]) g.add(new THREE.Mesh(geo, mat));
    laserGeo ??= new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 2), new THREE.Vector3(0, 0, 1500)]); // as player/plane.js
    laserMat ??= new THREE.LineBasicMaterial({ color: 0x00ff00 });
    const laser = new THREE.Line(laserGeo, laserMat); laser.visible = false;
    g.add(laser);
    g.userData.laser = laser;
    return g;
}

/**
 * Name tag + HP bar above the plane (bots.js reuses it for bots and aces), a little wider than its 12-unit wingspan; it
 * shrinks with distance like the plane. `bot`: a small grey BOT badge after the name, then `stars` (its tier: ★ weak,
 * ★★ average, ★★★ ace) — a bot is never shown as a player (BOT-05).
 */
export function buildLabel(name, slot, { bot = false, stars = 0 } = {}) {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 160;
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, fog: false }));
    sprite.scale.set(14, 4.4, 1); sprite.renderOrder = 2;
    const label = { sprite, canvas, texture, name, slot, hp: -1, bot: !!bot, stars: Math.max(0, Math.min(3, stars | 0)) };
    drawLabel(label, 100);
    return label;
}
export function drawLabel(label, hp, maxHp = 100) {
    const pct = Math.max(0, Math.min(100, Math.round(hp / maxHp * 100))); // bar = share of that player's max HP
    if (pct === label.hp) return;
    label.hp = pct; hp = pct;
    const ctx = label.canvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 160);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = cssColor(label.slot); ctx.fillRect(0, 0, 14, 160);
    drawName(ctx, label);
    const x = 34, y = 100, w = 458, h = 40;
    ctx.fillStyle = 'rgba(255,68,68,0.45)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = hp > 50 ? '#00ff88' : hp > 25 ? '#ffcc00' : '#ff4444'; ctx.fillRect(x, y, w * hp / 100, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4; ctx.strokeRect(x, y, w, h);
    label.texture.needsUpdate = true;
}

/** The name line: centred; a bot's name is followed by its grey BOT badge and gold tier stars (clear, not shouting). */
function drawName(ctx, label) {
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 64px monospace'; ctx.fillStyle = '#fff';
    if (!label.bot) { ctx.textAlign = 'center'; ctx.fillText(label.name, 263, 52, 470); return; }
    const stars = '★'.repeat(label.stars);
    ctx.font = 'bold 28px sans-serif'; const badgeW = ctx.measureText('BOT').width + 16;
    ctx.font = '34px sans-serif'; const starsW = stars ? ctx.measureText(stars).width + 10 : 0;
    ctx.font = 'bold 64px monospace';
    const extra = 14 + badgeW + starsW, nameW = Math.min(ctx.measureText(label.name).width, 470 - extra);
    let x = 263 - (nameW + extra) / 2;
    ctx.textAlign = 'left'; ctx.fillText(label.name, x, 52, nameW); x += nameW + 14;
    ctx.fillStyle = 'rgba(150,150,150,0.35)'; ctx.fillRect(x, 34, badgeW, 36);
    ctx.font = 'bold 28px sans-serif'; ctx.fillStyle = '#bdbdbd'; ctx.fillText('BOT', x + 8, 53); x += badgeW + 10;
    if (stars) { ctx.font = '34px sans-serif'; ctx.fillStyle = '#e6c25a'; ctx.fillText(stars, x, 53); }
}

const views = new Map(); // peer id → { group, label, alive, name, slot, unit }
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
let onHit = null, onRam = null, targetable = false;

/**
 * PvP: make remote planes targets. `hit(peerId, amount, weapon)` is called for every hit a weapon lands on one;
 * it reports the hit, and the damage is applied by that player and comes back in the next snapshots. `ram(peerId)`
 * (optional) is called when this player flies into one (combat/collision.js proxy.ram, before its own crash).
 */
export function enablePvpTargets(hit, ram = null) { onHit = hit; onRam = ram; targetable = true; }

function viewFor(peer) {
    let v = views.get(peer.id);
    if (!v) {
        const key = colorKey(peer);
        v = { id: peer.id, group: buildPlane(key), label: buildLabel(peer.name, key), alive: true, name: peer.name, slot: key, unit: null };
        v.group.visible = v.label.sprite.visible = false;
        scene.add(v.group, v.label.sprite);
        if (targetable && !(peer.team !== null && peer.team === net.team)) { // teammates are never targets
            // A proxy air unit (entities/contract.js AirUnit shape): hits.js routes its hits to onHit, ai.js skips it
            v.unit = {
                id: `peer-${peer.id}`, type: 'fighter', group: v.group, hp: 0, maxHp: 100, xpValue: 0,
                collisionRadius: 5, wingHalfSpan: 5, wingR: 3, wingType: 'q', // the airframe spans 12 units
                isHostile: true, baseId: null, label: null, userData: { baseId: null }, shootCooldown: 0,
                proxy: { damage: (amount, weapon) => onHit?.(peer.id, amount, weapon), ram: () => onRam?.(peer.id) },
            };
            airUnits.push(v.unit);
        }
        views.set(peer.id, v);
    }
    return v;
}
function dispose(id, v) {
    scene.remove(v.group, v.label.sprite);
    v.label.texture.dispose(); v.label.sprite.material.dispose();
    if (v.unit) { const i = airUnits.indexOf(v.unit); if (i >= 0) airUnits.splice(i, 1); }
    views.delete(id);
}

/** Interpolated pose of the samples at server time `t` into group; returns the sample, or null if there is no data. */
export function sampleAt(samples, t, group) {
    const n = samples.length;
    if (!n) return null;
    let i = n - 1;
    while (i > 0 && samples[i].t > t) i--;
    const s0 = samples[i], s1 = samples[i + 1];
    if (s1 && t >= s0.t) { // between two snapshots
        const k = (t - s0.t) / (s1.t - s0.t);
        group.position.lerpVectors(_a.fromArray(s0.p), _b.fromArray(s1.p), k);
        group.quaternion.slerpQuaternions(_qa.fromArray(s0.q), _qb.fromArray(s1.q), k);
        return s0.alive && s1.alive ? s0 : (s0.alive ? s1 : s0); // report "down" as soon as either side is down
    }
    if (t > s0.t && n > 1) { // past the newest: extrapolate briefly along the last velocity
        const prev = samples[n - 2], ext = Math.min(t - s0.t, EXTRAPOLATE_MAX) / (s0.t - prev.t);
        group.position.fromArray(s0.p).addScaledVector(_b.fromArray(s0.p).sub(_a.fromArray(prev.p)), s0.alive && prev.alive ? ext : 0);
    } else group.position.fromArray(s0.p);
    group.quaternion.fromArray(s0.q);
    return s0;
}

/** Once per rendered frame. */
export function updateRemotePlanes() {
    const now = serverNow(), t = now - INTERP_DELAY;
    for (const peer of net.peers.values()) {
        const v = viewFor(peer);
        const s = sampleAt(peer.samples, t, v.group);
        const newest = peer.samples[peer.samples.length - 1];
        const alive = s ? s.alive : null;
        const shown = alive === true && now - newest.t < STALE_MS;
        if (v.alive && alive === false) createExplosion(v.group.position, 1); // shot down / crashed
        if (alive !== null) v.alive = alive;
        v.group.visible = shown; v.label.sprite.visible = false;
        v.group.userData.laser.visible = shown && ((newest.f ?? 0) & FLAGS.laser) !== 0;
        if (shown) { // name tag only up close, fading out towards LABEL_RANGE
            const d = camera.position.distanceTo(v.group.position), fade = Math.min(1, (LABEL_RANGE - d) / LABEL_FADE);
            v.label.sprite.visible = fade > 0;
            if (fade > 0) { v.label.sprite.material.opacity = fade; v.label.sprite.position.copy(v.group.position).y += 5; drawLabel(v.label, newest.hp ?? 100, newest.mh ?? 100); }
        }
        if (v.unit) v.unit.hp = shown ? Math.max(1, newest.hp ?? 100) : 0; // hp 0 = not targetable (down, respawning, stale)
        v.shown = shown; v.firing = shown && ((newest.f ?? 0) & FLAGS.gun) !== 0; v.speed = newest?.s ?? 0; v.maxHp = newest?.mh ?? 100; // no snapshot yet for a player who just joined
    }
    for (const [id, v] of views) if (!net.peers.has(id)) dispose(id, v);
}

/** Every remote plane view: { group, shown, firing, speed, … } (remoteFx.js draws their gunfire). */
export const remoteViews = () => views.values();

/** Current world position of a peer's plane (for hit-direction arcs), or null. */
export const peerPosition = id => views.get(id)?.group.position ?? null;

/** Minimap blips for visible peers (game/hooks.js 'radarBlips'). */
export function remoteRadarBlips(blips) {
    for (const v of views.values()) {
        if (v.group.visible) blips.push({ wx: v.group.position.x, wz: v.group.position.z, color: cssColor(v.slot), shape: 'ace', label: v.name });
    }
}

/** Remove every remote plane (connection lost). */
export function clearRemotePlanes() { for (const [id, v] of views) dispose(id, v); }
