/**
 * World Manifest (BOT-09): this client's terrain, enemy unit table and pickup points, so the server can fly bots over
 * the same world (server/world.mjs). Built once on the worldReady hook (after the terrain pads are applied), hashed
 * with src/net/hash.js, and reported to the server (WORLD_HASH) once per connection.
 *
 *   upload    the room has no manifest yet: the server answers WORLD_NEED { token } and we POST the manifest to
 *             /world on the same host as text/plain (a CORS simple request, so no preflight from another origin)
 *   check     WORLD_OK: our map is the room's · WORLD_BAD: it differs (another build or seed) — the player is told
 *
 * Unit ids follow src/mp/coop.js: 'g<i>' over groundUnits, then 'a<i>' over the non-proxy airUnits, in build order.
 */
import { airUnits, collectibles, groundUnits, markers } from '../entities/registry.js';
import { groundUnitWorldPos } from '../combat/damage.js';
import { onHook } from '../game/hooks.js';
import { terrainFields } from '../world/terrain.js';
import { showNotification } from '../ui/notifications.js';
import { MSG, WORLD } from '../net/protocol.js';
import { manifestHash } from '../net/hash.js';
import { net, netSend, onNet } from '../net/net.js';

let manifest = null, hash = null;
const st = { sent: false, uploaded: false, ok: false, bad: false };

const r2 = v => +(+v).toFixed(2);
const xyz = (x, y, z) => [r2(x), r2(y), r2(z)];

/** Base64 of a field's heights as little-endian Int16 decimetres (WORLD.heightScale), clamped to the Int16 range. */
function encodeHeights(h) {
    const view = new DataView(new ArrayBuffer(h.length * 2));
    for (let k = 0; k < h.length; k++) view.setInt16(k * 2, Math.max(-32768, Math.min(32767, Math.round(h[k] * WORLD.heightScale))), true);
    const bytes = new Uint8Array(view.buffer);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); // in chunks: no argument-count overflow
    return btoa(bin);
}

/** This client's World Manifest and its hash: { manifest, h }. Call after worldReady. */
export function buildManifest() {
    const fields = terrainFields().map(f => ({ x0: f.x0, z0: f.z0, nx: f.nx, nz: f.nz, h: encodeHeights(f.h) }));
    const ids = new Map(groundUnits.map((u, i) => [u, `g${i}`])); // protectors by their net id
    const units = groundUnits.map((u, i) => {
        const d = u.userData, p = groundUnitWorldPos(u);
        return { n: `g${i}`, kind: String(d.type), p: xyz(p.x, p.y, p.z), r: d.collisionRadius ?? 0, hp: d.maxHp ?? d.hp ?? 0, xp: d.xpValue ?? 0,
            hostile: !!d.isHostile, bombOnly: !!d.bombOnly, protector: (d.protector && ids.get(d.protector)) ?? null };
    });
    airUnits.filter(a => !a.proxy).forEach((a, i) => {
        const p = a.group.position;
        units.push({ n: `a${i}`, kind: String(a.type), p: xyz(p.x, p.y, p.z), r: a.collisionRadius ?? 0, hp: a.maxHp ?? a.hp ?? 0, xp: a.xpValue ?? 0,
            hostile: !!a.isHostile, bombOnly: false, protector: null, air: true });
    });
    // Collectibles bob and swirl: their spawn point (origin) is the same on every client at any time
    const pickups = {
        collectibles: collectibles.map(c => { const d = c.userData; return xyz(d.originX ?? c.position.x, d.originY ?? c.position.y, d.originZ ?? c.position.z); }),
        markers: markers.map(m => xyz(m.position.x, m.position.y, m.position.z)),
    };
    const m = { v: WORLD.version, seed: window.__vpSeed >>> 0, mode: net.mode, fields, units, pickups };
    return { manifest: m, h: manifestHash(m) };
}

/** The server's HTTP origin from net.url: ws → http, wss → https, path dropped. */
function httpOrigin() {
    const u = new URL(net.url, location.href);
    return `${u.protocol === 'wss:' ? 'https:' : u.protocol === 'ws:' ? 'http:' : u.protocol}//${u.host}`;
}

function report() {
    if (!manifest || st.sent || net.status !== 'online') return;
    netSend(MSG.WORLD_HASH, { h: hash });
    st.sent = true;
}

export function startWorldManifest() {
    onHook('worldReady', () => {
        if (manifest) return;
        ({ manifest, h: hash } = buildManifest());
        report();
    });
    onNet('online', () => { st.sent = false; st.ok = false; st.bad = false; report(); }); // once per connection
    onNet('offline', () => { st.sent = false; });
    onNet(MSG.WORLD_NEED, m => {
        if (!manifest || typeof m.token !== 'string') return;
        const room = `${net.mode}:${net.room}`;
        fetch(`${httpOrigin()}/world?room=${encodeURIComponent(room)}&token=${encodeURIComponent(m.token)}`,
            { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(manifest) })
            .then(r => { if (r.ok) st.uploaded = true; else console.warn('world upload:', r.status); })
            .catch(e => console.warn('world upload:', e));
    });
    onNet(MSG.WORLD_OK, () => { st.ok = true; st.bad = false; });
    onNet(MSG.WORLD_BAD, m => {
        st.bad = true; st.ok = false;
        console.warn(`world: my map ${m.h} differs from the room's ${m.room}`);
        showNotification('⚠ Your map differs from the room’s — reload the page', true, { local: true });
    });
}

/** For tests and debugging: what this client has reported and heard back. */
export const worldManifestState = () => ({ h: hash, ...st });
