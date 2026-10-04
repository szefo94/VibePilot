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
 *
 * Pilot identity (PROF-04, D-04, D-07): a plane wears its pilot's paint and decal (player/paint.js buildPaintedPlane, from the
 * server-cleaned peer.pilot catalog ids) with a band in its team colour on the wing tips and fin (TDM; the slot colour in other
 * modes), and its name tag shows the rank insignia before the name and the title (catalog text, never client text) under it.
 * Views are built only after worldReady: every three.js object draws Math.random for its uuid, and before the world exists
 * that is the seeded map stream (Pitfall 2) — a paint built early would move the map and break the World Manifest hash.
 */
import { camera, scene } from '../core/scene.js';
import { createExplosion } from '../effects/effects.js';
import { airUnits } from '../entities/registry.js';
import { net, serverNow } from '../net/net.js';
import { FLAGS, TEAMS } from '../net/protocol.js';
import { onHook } from '../game/hooks.js';
import { buildPaintedPlane } from '../player/paint.js';
import { COSMETICS, DEFAULT_COSMETICS } from '../career/catalog.js';
import { drawInsignia } from '../ui/insignia.js';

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

// The player's own model in the pilot's paint (player/paint.js: shared geometries and one shared material) with a band
// in the pilot's colour key (team colour in tdm)
const DEFAULT_PILOT = Object.freeze({ rank: 1, ...DEFAULT_COSMETICS });
// Made with the first remote plane, not at module load (a uuid draw there would shift the seeded ?seed= map stream)
let laserGeo = null, laserMat = null;
let worldReady = false; // no view before the world exists (see the header)
onHook('worldReady', () => { worldReady = true; });

function buildPlane(slot, pilot) {
    const g = buildPaintedPlane(pilot ?? DEFAULT_PILOT, { band: colorOf(slot) });
    laserGeo ??= new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 2), new THREE.Vector3(0, 0, 1500)]); // as player/plane.js
    laserMat ??= new THREE.LineBasicMaterial({ color: 0x00ff00 });
    const laser = new THREE.Line(laserGeo, laserMat); laser.visible = false;
    g.add(laser);
    g.userData.laser = laser;
    return g;
}

// --- Remote wing trails: a pilot's catalog trail colour (none for 'off'), like player/wingTrails.js — two Points ribbons fed
// from the plane's wing tips at most 60 times a second while it is shown; the colour ramp is filled once, nothing is
// allocated per frame (T-03-24)
const TRAIL_LENGTH = 70, TRAIL_STEP_MS = 1000 / 60;
const _tip = new THREE.Vector3(), TIP_L = new THREE.Vector3(-6, 0, 0), TIP_R = new THREE.Vector3(6, 0, 0);
let trailMat = null; // one shared material: the colours are vertex colours
function buildTrail(rgb) {
    const ribbon = () => {
        const positions = new Float32Array(TRAIL_LENGTH * 3), colors = new Float32Array(TRAIL_LENGTH * 3), geo = new THREE.BufferGeometry();
        for (let i = 0; i < TRAIL_LENGTH; i++) { // the same falloff as the own trail, by age
            const t = Math.pow(1 - i / TRAIL_LENGTH, 1.8);
            for (let c = 0; c < 3; c++) colors[i * 3 + c] = rgb[c] * t + 0.067;
        }
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geo.setDrawRange(0, 0);
        trailMat ??= new THREE.PointsMaterial({ size: 0.55, vertexColors: true, sizeAttenuation: true });
        const pts = new THREE.Points(geo, trailMat);
        pts.frustumCulled = false; pts.visible = false;
        scene.add(pts);
        return { pts, positions, count: 0 };
    };
    return { l: ribbon(), r: ribbon(), at: 0 };
}
function feedRibbon(ribbon, group, tipLocal) {
    _tip.copy(tipLocal); group.localToWorld(_tip);
    const pos = ribbon.positions;
    pos.copyWithin(3, 0, (TRAIL_LENGTH - 1) * 3);
    pos[0] = _tip.x; pos[1] = _tip.y; pos[2] = _tip.z;
    ribbon.count = Math.min(ribbon.count + 1, TRAIL_LENGTH);
    ribbon.pts.geometry.attributes.position.needsUpdate = true;
    ribbon.pts.geometry.setDrawRange(0, ribbon.count);
}
/** Per frame: extend a shown plane's trail; a hidden plane's trail is cleared (no streak across a respawn). */
function updateTrail(v, now) {
    const tr = v.trail;
    if (!tr) return;
    if (!v.shown) { if (tr.l.count) { tr.l.count = tr.r.count = 0; tr.l.pts.visible = tr.r.pts.visible = false; } return; }
    tr.l.pts.visible = tr.r.pts.visible = true;
    if (now - tr.at < TRAIL_STEP_MS) return;
    tr.at = now;
    v.group.updateMatrixWorld();
    feedRibbon(tr.l, v.group, TIP_L); feedRibbon(tr.r, v.group, TIP_R);
}
function disposeTrail(tr) {
    for (const ribbon of [tr.l, tr.r]) { scene.remove(ribbon.pts); ribbon.pts.geometry.dispose(); }
}

/** A title id → its catalog text ('' for none or unknown): a tag never shows text a client sent. */
const titleText = id => COSMETICS.title.find(t => t.id === id)?.text ?? '';
const LABEL_W = 512, LABEL_H = 200;

/**
 * Name tag + HP bar above the plane (bots.js reuses it for bots and aces), a little wider than its 12-unit wingspan; it
 * shrinks with distance like the plane. A player: `rank` (1..20) draws the insignia before the name, `title` (a catalog id)
 * a smaller italic line under it. `bot`: a small grey BOT badge after the name, then `stars` (its tier: ★ weak,
 * ★★ average, ★★★ ace) — a bot is never shown as a player (BOT-05). `nemesis`: the pilot's nemesis bot (bots.js; set
 * label.nemesis and label.hp = -1 to redraw) — a red ☠ before the name.
 */
export function buildLabel(name, slot, { bot = false, stars = 0, rank = 0, title = '', nemesis = false } = {}) {
    const canvas = document.createElement('canvas'); canvas.width = LABEL_W; canvas.height = LABEL_H;
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, fog: false }));
    sprite.scale.set(14, 14 * LABEL_H / LABEL_W, 1); sprite.renderOrder = 2;
    const r = Number.isFinite(rank) ? Math.max(0, Math.min(20, Math.floor(rank))) : 0;
    const label = { sprite, canvas, texture, name, slot, hp: -1, bot: !!bot, stars: Math.max(0, Math.min(3, stars | 0)),
        rank: bot ? 0 : r, title: bot ? '' : titleText(title), titleId: bot ? 'none' : (COSMETICS.title.some(t => t.id === title) ? title : 'none'), nemesis: !!nemesis };
    drawLabel(label, 100);
    return label;
}
export function drawLabel(label, hp, maxHp = 100) {
    const pct = Math.max(0, Math.min(100, Math.round(hp / maxHp * 100))); // bar = share of that player's max HP
    if (pct === label.hp) return;
    label.hp = pct; hp = pct;
    const ctx = label.canvas.getContext('2d');
    ctx.clearRect(0, 0, LABEL_W, LABEL_H);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, LABEL_W, LABEL_H);
    ctx.fillStyle = cssColor(label.slot); ctx.fillRect(0, 0, 14, LABEL_H);
    drawName(ctx, label);
    if (label.title) { // the catalog title, smaller and in italics under the name
        ctx.font = 'italic 34px sans-serif'; ctx.fillStyle = '#e6c25a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label.title, 263, 112, 470);
    }
    const x = 34, y = 142, w = 458, h = 40;
    ctx.fillStyle = 'rgba(255,68,68,0.45)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = hp > 50 ? '#00ff88' : hp > 25 ? '#ffcc00' : '#ff4444'; ctx.fillRect(x, y, w * hp / 100, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4; ctx.strokeRect(x, y, w, h);
    label.texture.needsUpdate = true;
}

/**
 * The name line: centred; a bot's name is followed by its grey BOT badge and gold tier stars (clear, not shouting); the
 * pilot's nemesis has a red skull before its name.
 */
const SKULL = '☠', SKULL_RED = '#ff3b3b';
function drawName(ctx, label) {
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 56px sans-serif'; const skullW = label.nemesis ? ctx.measureText(SKULL).width + 12 : 0;
    ctx.font = 'bold 64px monospace'; ctx.fillStyle = '#fff';
    if (!label.bot) { // a player: the rank insignia, then the name, centred together
        const ins = label.rank >= 1 ? 64 : 0, gap = ins ? 14 : 0;
        const nameW = Math.min(ctx.measureText(label.name).width, 470 - ins - gap - skullW);
        let x = 263 - (skullW + ins + gap + nameW) / 2;
        x = drawSkull(ctx, label, x, skullW);
        if (ins) { drawInsignia(ctx, label.rank, x, 20, ins); x += ins + gap; }
        ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 64px monospace'; ctx.fillText(label.name, x, 52, nameW);
        return;
    }
    const stars = '★'.repeat(label.stars);
    ctx.font = 'bold 28px sans-serif'; const badgeW = ctx.measureText('BOT').width + 16;
    ctx.font = '34px sans-serif'; const starsW = stars ? ctx.measureText(stars).width + 10 : 0;
    ctx.font = 'bold 64px monospace';
    const extra = 14 + badgeW + starsW, nameW = Math.min(ctx.measureText(label.name).width, 470 - extra - skullW);
    let x = 263 - (skullW + nameW + extra) / 2;
    x = drawSkull(ctx, label, x, skullW);
    ctx.font = 'bold 64px monospace'; ctx.fillStyle = '#fff';
    ctx.textAlign = 'left'; ctx.fillText(label.name, x, 52, nameW); x += nameW + 14;
    ctx.fillStyle = 'rgba(150,150,150,0.35)'; ctx.fillRect(x, 34, badgeW, 36);
    ctx.font = 'bold 28px sans-serif'; ctx.fillStyle = '#bdbdbd'; ctx.fillText('BOT', x + 8, 53); x += badgeW + 10;
    if (stars) { ctx.font = '34px sans-serif'; ctx.fillStyle = '#e6c25a'; ctx.fillText(stars, x, 53); }
}
/** The nemesis skull at x (when the label has one); returns where the rest of the line starts. */
function drawSkull(ctx, label, x, w) {
    if (!label.nemesis) return x;
    ctx.font = 'bold 56px sans-serif'; ctx.fillStyle = SKULL_RED; ctx.textAlign = 'left';
    ctx.fillText(SKULL, x, 54);
    return x + w;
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
        const key = colorKey(peer), pilot = peer.pilot ?? DEFAULT_PILOT;
        v = { id: peer.id, group: buildPlane(key, pilot), label: buildLabel(peer.name, key, { rank: pilot.rank, title: pilot.title }), alive: true, name: peer.name, slot: key, unit: null,
            pilot, band: colorOf(key), trail: null };
        const rgb = COSMETICS.trail.find(t => t.id === pilot.trail)?.color; // 'off' (or unknown): no trail
        if (rgb) v.trail = buildTrail(rgb);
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
    if (v.trail) disposeTrail(v.trail);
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
    if (!worldReady) return; // peers wait for the world (no view, no three.js object yet)
    const now = serverNow(), t = now - INTERP_DELAY, wall = performance.now();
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
        updateTrail(v, wall);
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

/** Tests: what each remote plane shows — { id, paint, decal, trail, band (colour number), rank, title (id) }. */
export function _remoteDebug() {
    return [...views.values()].map(v => ({ id: v.id, paint: v.pilot.paint, decal: v.pilot.decal, trail: v.pilot.trail, band: v.band, rank: v.label.rank, title: v.label.titleId,
        tagTitle: v.label.title, decalMesh: !!v.group.getObjectByName('decal'), bandMesh: !!v.group.getObjectByName('band'),
        trailPoints: v.trail ? v.trail.l.count : -1, trailShown: !!v.trail?.l.pts.visible }));
}

/** Remove every remote plane (connection lost). */
export function clearRemotePlanes() { for (const [id, v] of views) dispose(id, v); }
