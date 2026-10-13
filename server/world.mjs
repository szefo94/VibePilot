// A room's World Manifest (BOT-09): the terrain, enemy units and pickup points the first client built from the room's
// map seed, uploaded once over HTTP (server.mjs POST /world) and then held by the server for its bots (heightAt).
//
//   upload   the server asks one client (WORLD_NEED) with a single-use token bound to the room and that client,
//            valid WORLD.tokenTtlMs; the upload must hash (src/net/hash.js) to what that client reported (WORLD_HASH)
//   check    every client's reported hash is compared with the room's: 'ok', 'bad' (counted) or 'pending'
//   reset    server.mjs drops a manifest most of the room disagrees with (reset(wanted)) and asks again (WR-06)
//   validate validateManifest() builds a fresh object field by field from the parsed JSON, so nothing from the body
//            (a __proto__ key, extra fields) reaches the stored world; every count, size and number is bounded
//
// The RoomWorld contract RoomSim reads: { ready, heightAt(x, z), units: [{ n, kind, position, r, hp, maxHp, xp,
// hostile, bombOnly, protector, air }], pickups: { collectibles: Vector3[], markers: Vector3[] }, unit(n), canDamage(n, w) }.
//
// Unit HP (BOT-08): once ready, the units table is the room's truth. damageUnit(n, dmg, w) checks a hit with the shared
// rule (src/sim/combatRules.js canDamageUnit: dead, a living protector, bombOnly) and applies it; server.mjs relays the
// resulting hp to every player. Damage logged before the manifest arrived is applied once, by applyDamageLog.
//
// An authored arena (Phase 8: the bedroom, src/sim/bedroom.js) needs no manifest: createAuthoredWorld(arena, { epochAt })
// builds the same contract from the arena row itself and is ready from creation. No terrain fields, units or pickups; an
// upload is refused (409) and reset() empties nothing. What it adds for the sim:
//   authored            true
//   solids              the solid-volume engine over the row (src/sim/solids.js createSolids): hit, segment, floorAt, fan
//   heightAt(x, z, yFrom?)  with two arguments the room's floor, always — furniture never enters the brain's "ground", or a
//                       bot could not fly under a desk; with a height, the highest surface at or below it (floorAt)
//   floorAt(x, z, yFrom)    that surface query by its own name
//   floor · ceiling · groundMargin · patrolY   the row's vertical limits and bot heights
//   epochAt · toEpoch(simMs)   the sim steps on performance.now() stamps; the fan turns on epoch milliseconds, so every
//                       client can draw the angle the bots die to. epochAt is the offset between the two, worked out
//                       each time it is asked for: it follows the wall clock, so a step of that clock (NTP's first
//                       sync on a Pi that booted with a wrong one) moves the fan on the server as it moves it on
//                       every client (review WR-06). A value passed in is kept as it is: that is for tests (they pass 0)
import { randomUUID } from 'node:crypto';
import { Vector3 } from '../three.module.min.js';
import { heightAt as heightAtFields } from '../src/sim/heightField.js';
import { canDamageUnit } from '../src/sim/combatRules.js';
import { createSolids } from '../src/sim/solids.js';
import { MODES, UNIT_ID, VALIDATION, WORLD } from '../src/net/protocol.js';
import { manifestHash } from '../src/net/hash.js';

const XZ_LIMIT = VALIDATION.maxX + 1000;                                // ±(MAP_BOUNDARY + 1000)
const Y_MIN = VALIDATION.minY - 1000, Y_MAX = VALIDATION.maxY + 1000;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
const KIND = /^[\w .-]{1,24}$/;

const isObj = o => o !== null && typeof o === 'object' && !Array.isArray(o);
const finite = v => typeof v === 'number' && Number.isFinite(v);
const inXZ = v => finite(v) && Math.abs(v) <= XZ_LIMIT;
const okPoint = p => Array.isArray(p) && p.length === 3 && inXZ(p[0]) && finite(p[1]) && p[1] >= Y_MIN && p[1] <= Y_MAX && inXZ(p[2]);
const okAmount = v => finite(v) && v >= 0 && v <= 1e6;

function validField(f) {
    if (!isObj(f)) return null;
    const { x0, z0, nx, nz, h } = f;
    if (!inXZ(x0) || !inXZ(z0) || !Number.isInteger(nx) || !Number.isInteger(nz) || nx < 2 || nz < 2 || nx > WORLD.maxDim || nz > WORLD.maxDim) return null;
    const bytes = nx * nz * 2;
    if (typeof h !== 'string' || h.length !== 4 * Math.ceil(bytes / 3) || !BASE64.test(h)) return null;
    const raw = Buffer.from(h, 'base64');
    if (raw.length !== bytes) return null;
    const heights = new Float32Array(nx * nz);
    for (let k = 0; k < heights.length; k++) heights[k] = raw.readInt16LE(k * 2) / WORLD.heightScale;
    return { x0, z0, nx, nz, h, heights };
}

function validUnit(u) {
    if (!isObj(u)) return null;
    const { n, kind, p, r, hp, xp, hostile, bombOnly, protector } = u;
    if (typeof n !== 'string' || !UNIT_ID.test(n) || typeof kind !== 'string' || !KIND.test(kind) || !okPoint(p)) return null;
    if (!okAmount(r) || !okAmount(hp) || !okAmount(xp) || typeof hostile !== 'boolean' || typeof bombOnly !== 'boolean') return null;
    if (protector !== null && (typeof protector !== 'string' || !UNIT_ID.test(protector))) return null;
    return { n, kind, p: [p[0], p[1], p[2]], r, hp, xp, hostile, bombOnly, protector, air: n[0] === 'a' };
}

function validPoints(list) {
    if (list === undefined) return [];
    if (!Array.isArray(list) || list.length > WORLD.maxPickups || !list.every(okPoint)) return null;
    return list.map(p => [p[0], p[1], p[2]]);
}

/**
 * A checked copy of a parsed manifest, or null. Built field by field (never spread or assigned from `obj`):
 * { v, seed, mode, fields: [{ x0, z0, nx, nz, h (base64), heights: Float32Array }], units: [...], pickups: { collectibles, markers } }.
 * Zero fields is invalid; zero units is fine (shared skies has no enemies).
 */
export function validateManifest(obj) {
    if (!isObj(obj) || obj.v !== WORLD.version) return null;
    const { seed, mode, fields, units, pickups } = obj;
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || typeof mode !== 'string' || !Object.hasOwn(MODES, mode)) return null;
    if (!Array.isArray(fields) || fields.length < 1 || fields.length > WORLD.maxFields) return null;
    if (units !== undefined && (!Array.isArray(units) || units.length > WORLD.maxUnits)) return null;
    if (pickups !== undefined && !isObj(pickups)) return null;
    const out = { v: WORLD.version, seed, mode, fields: [], units: [], pickups: { collectibles: [], markers: [] } };
    for (const f of fields) { const v = validField(f); if (!v) return null; out.fields.push(v); }
    const ids = new Set();
    for (const u of units ?? []) {
        const v = validUnit(u);
        if (!v || ids.has(v.n)) return null;
        ids.add(v.n); out.units.push(v);
    }
    const collectibles = validPoints(pickups?.collectibles), markers = validPoints(pickups?.markers);
    if (!collectibles || !markers) return null;
    out.pickups.collectibles = collectibles; out.pickups.markers = markers;
    return out;
}

/**
 * The enemy units' HP (BOT-08) over `units` (RoomWorld.units entries: { n, hp, maxHp, bombOnly, protector, ... }), which it
 * changes in place. The room world uses one; headless tests can put one on a stand-in world.
 *   unit(n)                  the entry for net id n, or null (an id it doesn't list, e.g. a quest spawn g5000+)
 *   canDamage(n, w)          src/sim/combatRules.js canDamageUnit with the protector's live hp; false for unknown ids
 *   damageUnit(n, dmg, w)    a hit, checked and applied in arrival order → hp after it (0 = destroyed), or null (dropped:
 *                            unknown id, already dead, a living protector, bombOnly vs a gun)
 *   unitHp()                 { n: hp } for every damaged unit (WELCOME.unitHp)
 *   applyDamageLog(log)      damage logged before the manifest (server.mjs room.units: { n: { weapon: total } }), applied once
 */
export function createUnitTable(units) {
    const byId = new Map(units.map(u => [u.n, u]));
    const view = { hp: 0, bombOnly: false, protector: null }; // canDamageUnit's argument, reused
    const table = {
        unit: n => byId.get(n) ?? null,
        canDamage(n, w) {
            const u = byId.get(n);
            if (!u) return false;
            view.hp = u.hp; view.bombOnly = u.bombOnly; view.protector = u.protector ? byId.get(u.protector) ?? null : null;
            const ok = canDamageUnit(view, w);
            view.protector = null;
            return ok;
        },
        damageUnit(n, dmg, w) {
            if (!table.canDamage(n, w) || !(dmg > 0)) return null;
            const u = byId.get(n);
            u.hp = Math.max(0, Math.round((u.hp - dmg) * 100) / 100);
            return u.hp;
        },
        unitHp() {
            const out = {};
            for (const u of units) if (u.hp < u.maxHp) out[u.n] = u.hp;
            return out;
        },
        /**
         * Passes repeat while any entry still applies, so a protected unit's damage counts once its protector's has taken
         * it down, whatever order the log lists them in; what never applies (dead, protected, wrong weapon) is dropped.
         * → the ids of the log the table lists (it owns their HP from now on).
         */
        applyDamageLog(log) {
            const left = [];
            for (const [n, byWeapon] of Object.entries(log ?? {})) {
                if (!byId.has(n)) continue;
                for (const [w, total] of Object.entries(byWeapon)) if (total > 0) left.push([n, w, total]);
            }
            const ids = new Set(left.map(e => e[0]));
            for (let progress = true; progress && left.length;) {
                progress = false;
                for (let i = left.length - 1; i >= 0; i--) {
                    const [n, w, total] = left[i];
                    if (!table.canDamage(n, w)) continue;
                    table.damageUnit(n, total, w);
                    left.splice(i, 1);
                    progress = true;
                }
            }
            return [...ids];
        },
    };
    return table;
}

/** One room's world: empty until a client uploads the manifest, then ready (see the module comment). */
/** `expect: { seed, mode }` (optional): an upload for another map or mode is refused (400). */
export function createRoomWorld({ key = '', log = () => {}, expect = null } = {}) {
    let token = null; // { id, clientId, expires }: the one live upload token, or null
    let table = createUnitTable([]); // the units' HP (BOT-08), once ready
    const live = now => !!token && now < token.expires;
    const world = {
        key,
        ready: false,
        hash: null,
        /** Height fields for heightAt: [{ x0, z0, nx, nz, h: Float32Array }]. */
        fields: [],
        units: [],
        pickups: { collectibles: [], markers: [] },
        seed: null,
        mismatches: 0,   // clients whose hash differed from the room's
        uploading: false, // a POST /world is being read (one at a time per room)
        lastHolder: null, // the client last asked to upload (the next ask prefers someone else)
        uploader: null,   // the client whose upload is the room's world
        wanted: null,     // after a reset: the hash the next upload should come from (server.mjs offerUpload)
        get status() { return world.ready ? 'ready' : live(Date.now()) ? 'pending' : 'empty'; },
        heightAt: (x, z) => heightAtFields(world.fields, x, z),
        /** A fresh single-use upload token for `clientId` (replaces any older one). */
        requestUpload(clientId, now = Date.now()) {
            token = { id: randomUUID(), clientId, expires: now + WORLD.tokenTtlMs };
            world.lastHolder = clientId;
            return token.id;
        },
        /** The client holding a live token, or null (none, used or expired). */
        tokenHolder: (now = Date.now()) => (live(now) ? token.clientId : null),
        /** The client `t` was issued to if it is the live token, else null (does not use it up). */
        checkToken: (t, now = Date.now()) => (typeof t === 'string' && live(now) && t === token.id ? token.clientId : null),
        /** Forget the live token (an upload with it failed): the next WORLD_NEED goes out with a new one. */
        dropToken() { token = null; },
        /**
         * Take an upload: uses the token up whatever the outcome. `claimedHash` is the uploader's WORLD_HASH.
         * → { code: 200, h } stored; 403 bad / expired / used token; 409 already ready; 400 bad JSON, invalid, or a hash ≠ claimedHash.
         */
        acceptUpload(t, body, claimedHash, now = Date.now()) {
            if (world.checkToken(t, now) === null) return { code: 403, why: 'token' };
            const uploaderId = token.clientId;
            token = null;
            if (world.ready) return { code: 409, why: 'already ready' };
            let parsed;
            try { parsed = JSON.parse(body); } catch { return { code: 400, why: 'bad JSON' }; }
            const m = validateManifest(parsed);
            if (!m) return { code: 400, why: 'invalid manifest' };
            if (expect && (m.seed !== expect.seed || m.mode !== expect.mode)) return { code: 400, why: `map ${m.mode}/${m.seed} ≠ room ${expect.mode}/${expect.seed}` };
            const h = manifestHash(m);
            if (h !== claimedHash) return { code: 400, why: `hash ${h} ≠ reported ${claimedHash}` };
            world.fields = m.fields.map(f => ({ x0: f.x0, z0: f.z0, nx: f.nx, nz: f.nz, h: f.heights }));
            world.units = m.units.map(u => ({ n: u.n, kind: u.kind, position: new Vector3(u.p[0], u.p[1], u.p[2]), r: u.r, hp: u.hp, maxHp: u.hp, xp: u.xp,
                hostile: u.hostile, bombOnly: u.bombOnly, protector: u.protector, air: u.air }));
            table = createUnitTable(world.units);
            world.pickups = { collectibles: m.pickups.collectibles.map(p => new Vector3(p[0], p[1], p[2])), markers: m.pickups.markers.map(p => new Vector3(p[0], p[1], p[2])) };
            world.seed = m.seed;
            world.hash = h;
            world.uploader = uploaderId;
            world.wanted = null;
            world.ready = true;
            log(`world ${key}: ${h} (${m.fields.length} fields, ${m.units.length} units)`);
            return { code: 200, h };
        },
        /**
         * Drop the manifest (WR-06: most of the room has another map): no terrain, units or pickups until the next upload,
         * which should hash to `wanted`. The unit table starts again from that upload.
         */
        reset(wanted = null) {
            Object.assign(world, { ready: false, hash: null, fields: [], units: [], pickups: { collectibles: [], markers: [] }, seed: null, uploader: null, wanted });
            table = createUnitTable([]);
            token = null;
        },
        /** A client's reported hash against the room's: 'ok', 'bad' or 'pending' (no manifest yet). */
        checkHash: h => (!world.ready ? 'pending' : h === world.hash ? 'ok' : 'bad'),
        // The unit table (BOT-08): see createUnitTable; empty until the upload
        unit: n => table.unit(n),
        canDamage: (n, w) => table.canDamage(n, w),
        damageUnit: (n, dmg, w) => table.damageUnit(n, dmg, w),
        unitHp: () => table.unitHp(),
        applyDamageLog: log => table.applyDamageLog(log),
    };
    return world;
}

/**
 * The world of an authored arena (an ARENAS row with `authored`: the bedroom): the RoomWorld contract with no manifest,
 * ready from creation (see the module comment). `epochAt`: epoch ms at the sim clock's zero. Left out, it is the wall
 * clock less the monotonic one, read at every use (WR-06: never latched, so it follows a step of the wall clock); a
 * headless test passes 0 and drives the clock itself, and that value stays fixed. No message can set it.
 * Every function member is a closure that never reads `this`: callers hand `world.heightAt` on unbound.
 */
export function createAuthoredWorld(arena, { epochAt } = {}) {
    const live = epochAt === undefined;
    const offset = () => (live ? Date.now() - performance.now() : epochAt);
    const solids = createSolids(arena), table = createUnitTable([]);
    const floorAt = (x, z, yFrom) => solids.floorAt(x, z, yFrom);
    return {
        key: arena.id,
        authored: true,
        ready: true,
        hash: null,
        fields: [],
        units: [],
        pickups: { collectibles: [], markers: [] },
        seed: null,
        mismatches: 0,
        uploading: false,
        lastHolder: null,
        uploader: null,
        wanted: null,
        status: 'ready',
        /** The floor alone without a height (the brain's ground); with one, the highest surface at or below it. */
        heightAt: (x, z, yFrom) => (yFrom === undefined ? arena.floor : solids.floorAt(x, z, yFrom)),
        requestUpload: () => null,
        tokenHolder: () => null,
        checkToken: () => null,
        dropToken() {},
        acceptUpload: () => ({ code: 409, why: 'authored world' }),
        /** An authored world is never emptied: there is no upload to ask for again. */
        reset() {},
        checkHash: () => 'ok',
        // The unit table over no units: every id is unknown, nothing can be damaged
        unit: n => table.unit(n),
        canDamage: (n, w) => table.canDamage(n, w),
        damageUnit: (n, dmg, w) => table.damageUnit(n, dmg, w),
        unitHp: () => table.unitHp(),
        applyDamageLog: log => table.applyDamageLog(log),
        // What the sim reads of the room itself
        solids,
        floorAt,
        floor: arena.floor,
        ceiling: arena.ceiling,
        groundMargin: arena.groundMargin,
        patrolY: arena.patrolY,
        /** The offset as it is now (a getter: whoever reads `world.epochAt` gets today's, not creation's). */
        get epochAt() { return offset(); },
        toEpoch: simMs => offset() + simMs,
    };
}
