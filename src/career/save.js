/**
 * The pilot career record: one versioned JSON object in browser storage, with a backup copy and a migration chain.
 *   CAREER_KEY 'vibepilot_career'          the record (format 1): v, xp, stats, nemesis, cosmetics, controls, garage, seen, updatedAt
 *   BACKUP_KEY 'vibepilot_career_bak'      the previous good record, written before every primary write
 *   CORRUPT_KEY 'vibepilot_career_corrupt' a damaged primary kept for recovery before it is repaired
 *   PREIMPORT_KEY 'vibepilot_career_preimport' the pilot the last import replaced — no save rotates it, so it can be restored
 *   preImportRecord · restorePreImport              that pilot, and swapping it back in (the imported one is kept in turn)
 *   emptyRecord · migrate · sanitize · applyDelta   pure record logic (sanitize builds a fresh object, known keys only)
 *   COOP_LENGTHS · GRADES · addRunToDelta            the co-op section: run lengths, grades worst to best, a finished run into a delta
 *   isNewerFormat(raw)                              a record written by a newer VibePilot (v > FORMAT)
 *   loadRecord(store) · flushDelta(store, delta)    storage I/O; `store` = { get, set } (Node tests pass a fake)
 *   writePrimary · replaceRecord                    repair a damaged primary · apply an import (old primary → backup)
 * A save from a newer format is never treated as damaged: this client loads a best-effort view of it, read-only
 * (source 'newer'), and writes no career key while it is there — the newer client's save stays intact.
 *   exportCode(record) · decodeCode(text)           'VP1.<base64url UTF-8 JSON>.<fnv1a>' — only the record goes in
 * Rank is never stored: it is derived from xp (catalog.js rankForXp). Nothing here throws; storage failures warn.
 * `controls` (the pilot's control choices: phone preset and tuning, gamepad tuning per family, key bindings —
 * src/controls/schema.js cleanControls) joined the record inside format 1: a record without it loads with the
 * defaults, and an older VibePilot simply drops the section on its next write — nothing else in the career changes.
 * `stats.coop` (04-08, D-29) joined the same way, inside format 1: { best: { '5' | '6' | '7' | '8': { grade, lone } } } — the
 * best grade of a co-op wave run for each run length, with the lone-wolf mark. A record without it loads with an empty
 * section (no run flown yet) and everything else as it was; an older VibePilot drops the section on its next write.
 * `garage` joined the same way: { stars, looks: { machine: { paint, decal, extra } } }, the looks of every machine but the jet's paint and
 * decal (those are `cosmetics`), and the Toybox stars that opened them, so that an exported pilot keeps what they earned.
 */
import { storageGet, storageSet } from '../core/storage.js';
import { MAX_RANK, MEDALS, clampStars, cleanCosmetics, rankForXp, unlocked } from './catalog.js';
import { GARAGE, cleanLook } from './garage.js';
import { cleanControls, mergeControls } from '../controls/schema.js';

export const CAREER_KEY = 'vibepilot_career', BACKUP_KEY = 'vibepilot_career_bak', CORRUPT_KEY = 'vibepilot_career_corrupt';
export const PREIMPORT_KEY = 'vibepilot_career_preimport';
const LEGACY_BEST_KEY = 'vibepilot_hs'; // format 0: only the best score existed (game/gameOver.js)
const FORMAT = 1, XP_MAX = 1e9, TALLY_MAX = 50, CALLSIGN_MAX = 24;
export const KILL_KINDS = Object.freeze(['unit', 'ace', 'bot', 'pilot']);
export const WEAPON_KEYS = Object.freeze(['gun', 'missile', 'bomb', 'napalm', 'ram']);
const MATCH_KEYS = ['played', 'wins', 'losses', 'draws'];
/** The co-op run lengths the career keeps a best grade for (waves; src/net/coopRun.js COOP.minWaves … maxWaves — single-player never loads src/net). */
export const COOP_LENGTHS = Object.freeze(['5', '6', '7', '8']);
/** A run's grades, worst to best (coopRun.js gradeRun). */
export const GRADES = Object.freeze(['D', 'C', 'B', 'A', 'S']);
const COUNTERS = ['flownS', 'sorties', 'missions', 'aces', 'deaths'];
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const DEFAULT_STORE = Object.freeze({ get: storageGet, set: storageSet });

/** FNV-1a 32 of a string (UTF-16 code units) as 8 lowercase hex characters — a copy of src/net/hash.js (SP never loads src/net). */
export function fnv1a32(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
}

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const obj = v => (isObj(v) ? v : {});
/** Own properties only: a damaged or hostile record can't reach anything through its prototype. */
const own = (o, k) => (isObj(o) && Object.hasOwn(o, k) ? o[k] : undefined);
/** A stored count: finite, ≥ 0, whole; anything else (NaN, strings, negatives) → 0. */
const count = (v, max = Number.MAX_SAFE_INTEGER) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.floor(Math.max(0, v))) : 0);
/** A delta amount: finite and > 0, else 0 (fractions allowed; sanitize floors the result). */
const amount = v => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** A nemesis callsign as stored: NFC, ≤ 24 printable characters (letters, digits, space, _ . ' -); else ''. */
export function cleanCallsign(name) {
    if (typeof name !== 'string') return '';
    const n = name.normalize('NFC').trim();
    return n.length <= CALLSIGN_MAX && /^[\p{L}\p{N} _.'-]+$/u.test(n) && !FORBIDDEN_KEYS.has(n) ? n : '';
}

export function emptyRecord() {
    return {
        v: FORMAT, xp: 0,
        stats: {
            flownS: 0, sorties: 0, bestScore: 0, missions: 0, aces: 0, deaths: 0,
            kills: { unit: 0, ace: 0, bot: 0, pilot: 0 },
            weapons: { gun: 0, missile: 0, bomb: 0, napalm: 0, ram: 0 },
            matches: { played: 0, wins: 0, losses: 0, draws: 0 },
            medals: {},
            coop: { best: {} },
        },
        nemesis: { tally: {} },
        cosmetics: cleanCosmetics(null, 1),
        controls: cleanControls(undefined),
        garage: { stars: 0, looks: {} },
        seen: { rank: 1 },
        updatedAt: 0,
    };
}

const pickCounts = (src, keys) => Object.fromEntries(keys.map(k => [k, count(own(src, k))]));

function cleanTally(t) {
    const merged = new Map();
    for (const [k, e] of Object.entries(obj(t))) {
        const name = cleanCallsign(k), n = count(own(e, 'n')), at = count(own(e, 'at'));
        if (!name || n <= 0) continue;
        const cur = merged.get(name);
        merged.set(name, cur ? { n: cur.n + n, at: Math.max(cur.at, at) } : { n, at });
    }
    // keep the highest counts; a stable order so the same record always serialises the same way
    const top = [...merged].sort((a, b) => b[1].n - a[1].n || b[1].at - a[1].at || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).slice(0, TALLY_MAX);
    return Object.fromEntries(top);
}

/** The best co-op grades as stored: a fresh object with the known run lengths only, in one order; each a grade of GRADES and a real boolean. */
function cleanBest(b) {
    const out = {};
    for (const k of COOP_LENGTHS) {
        const e = own(b, k), grade = own(e, 'grade');
        if (GRADES.includes(grade)) out[k] = { grade, lone: own(e, 'lone') === true };
    }
    return out;
}
/** A run length as the section's key ('5' … '8') from a number or a string, else ''. */
const lengthKey = w => { const k = typeof w === 'number' && Number.isInteger(w) ? String(w) : typeof w === 'string' ? w : ''; return COOP_LENGTHS.includes(k) ? k : ''; };
/** The better of a kept best `cur` ({ grade, lone } or null) and a run's grade: the higher grade wins; at the same grade the lone-wolf mark is gained, never lost. */
function bestOf(cur, grade, lone) {
    if (!cur || GRADES.indexOf(grade) > GRADES.indexOf(cur.grade)) return { grade, lone };
    return grade === cur.grade && lone && !cur.lone ? { grade, lone: true } : cur;
}
/**
 * A finished co-op run into a pending delta (career.js recordRun; pure, so Node can test it): a match played and won or
 * lost — a run is never a draw —, a mission completed when it was won, and its grade for its length. The delta's
 * stats.coop is a list with one entry a run length: a second run before the next save is merged here by the same rule.
 * A run without a known length or grade (a room that ended before its run began) still counts as a match.
 */
export function addRunToDelta(delta, run) {
    const s = delta.stats, m = s.matches, r = obj(run), won = own(r, 'won') === true;
    m.played = (m.played ?? 0) + 1;
    if (won) { m.wins = (m.wins ?? 0) + 1; s.missions = (s.missions ?? 0) + 1; } else m.losses = (m.losses ?? 0) + 1;
    const waves = lengthKey(own(r, 'waves')), grade = own(r, 'grade');
    if (!waves || !GRADES.includes(grade)) return;
    if (!Array.isArray(s.coop)) s.coop = [];
    const i = s.coop.findIndex(e => e.waves === waves), best = bestOf(i < 0 ? null : s.coop[i], grade, own(r, 'lone') === true);
    const entry = { waves, grade: best.grade, lone: best.lone };
    if (i < 0) s.coop.push(entry); else s.coop[i] = entry;
}

/** The garage as stored: the Toybox stars seen so far, and for each known machine a look that is open and not the factory's (career/garage.js). */
function cleanGarage(g, xp) {
    const stars = clampStars(own(g, 'stars')), rank = rankForXp(xp), looks = {};
    for (const { id } of GARAGE) {
        const l = own(own(g, 'looks'), id), look = isObj(l) && cleanLook(id, { paint: own(l, 'paint'), decal: own(l, 'decal'), extra: own(l, 'extra') }, it => unlocked(it, rank, stars));
        if (look) looks[id] = look;
    }
    return { stars, looks };
}

/** A fresh record from known keys only: every number clamped, medal ids from MEDALS, locked cosmetics reset, controls whitelisted, co-op grades whitelisted. */
export function sanitize(raw) {
    const r = obj(raw), s = obj(own(r, 'stats'));
    const xp = count(own(r, 'xp'), XP_MAX);
    const medals = {};
    for (const m of MEDALS) { const n = count(own(own(s, 'medals'), m.id)); if (n > 0) medals[m.id] = n; }
    const seenRank = count(own(own(r, 'seen'), 'rank')), garage = cleanGarage(own(r, 'garage'), xp);
    return {
        v: FORMAT, xp,
        stats: {
            flownS: count(own(s, 'flownS')), sorties: count(own(s, 'sorties')), bestScore: count(own(s, 'bestScore')),
            missions: count(own(s, 'missions')), aces: count(own(s, 'aces')), deaths: count(own(s, 'deaths')),
            kills: pickCounts(own(s, 'kills'), KILL_KINDS),
            weapons: pickCounts(own(s, 'weapons'), WEAPON_KEYS),
            matches: pickCounts(own(s, 'matches'), MATCH_KEYS),
            medals,
            coop: { best: cleanBest(own(own(s, 'coop'), 'best')) },
        },
        nemesis: { tally: cleanTally(own(own(r, 'nemesis'), 'tally')) },
        cosmetics: cleanCosmetics(own(r, 'cosmetics'), rankForXp(xp), garage.stars),
        controls: cleanControls(own(r, 'controls')),
        garage,
        seen: { rank: Math.min(MAX_RANK, Math.max(1, seenRank)) },
        updatedAt: count(own(r, 'updatedAt')),
    };
}

/** A parsed record from a newer save format than this client knows (its `v` is a number above FORMAT). */
export function isNewerFormat(raw) {
    const v = own(raw, 'v');
    return typeof v === 'number' && v > FORMAT;
}

/**
 * Bring a parsed record to the current format; null when it can't be (not an object, or a newer/unknown version —
 * check isNewerFormat first: a newer record is not damaged and must not be overwritten).
 * Format 0 (no `v`): only the legacy best score existed — seeded from `legacy.bestScore`.
 */
export function migrate(raw, legacy = { bestScore: 0 }) {
    if (!isObj(raw)) return null;
    let rec = raw;
    const v = own(rec, 'v');
    if (v === undefined || v === 0) {
        const s = obj(own(rec, 'stats'));
        rec = { ...rec, v: 1, stats: { ...s, bestScore: Math.max(count(own(s, 'bestScore')), count(own(legacy, 'bestScore'))) } };
    }
    return own(rec, 'v') === FORMAT ? rec : null;
}

/**
 * The record with a delta added (a fresh, sanitized object; the input is not changed). A delta may carry
 * xp, bestScore (max), stats counters (kills/weapons/matches/medals sub-counts), tally ({ callsign: { n, at } }:
 * n adds, at = max), cosmetics (replaces the given kinds), controls (schema.js mergeControls: the given parts replace
 * the current ones, so a whole section replaces all of it and a partial one leaves the rest alone), garage ({ stars: max,
 * looks: { machine: look }: each replaces that machine's) and seen ({ rank }: max).
 * stats.coop is a finished co-op run { waves, grade, lone } — or a short list of them, one a run length: the better grade
 * is kept for that length (at the same grade a lone-wolf run marks it); anything that is not such a run changes nothing.
 */
export function applyDelta(record, delta) {
    const r = sanitize(record), d = obj(delta), ds = obj(own(d, 'stats'));
    r.xp += amount(own(d, 'xp'));
    r.stats.bestScore = Math.max(r.stats.bestScore, amount(own(d, 'bestScore')));
    for (const k of COUNTERS) r.stats[k] += amount(own(ds, k));
    for (const [group, keys] of [['kills', KILL_KINDS], ['weapons', WEAPON_KEYS], ['matches', MATCH_KEYS]]) {
        for (const k of keys) r.stats[group][k] += amount(own(own(ds, group), k));
    }
    for (const m of MEDALS) {
        const n = amount(own(own(ds, 'medals'), m.id));
        if (n > 0) r.stats.medals[m.id] = (r.stats.medals[m.id] ?? 0) + n;
    }
    const runs = own(ds, 'coop');
    for (const run of Array.isArray(runs) ? runs.slice(0, COOP_LENGTHS.length) : [runs]) { // one run, or one a run length — never read past that
        const k = lengthKey(own(run, 'waves')), grade = own(run, 'grade');
        if (!k || !GRADES.includes(grade)) continue;
        r.stats.coop.best[k] = bestOf(Object.hasOwn(r.stats.coop.best, k) ? r.stats.coop.best[k] : null, grade, own(run, 'lone') === true);
    }
    for (const [k, e] of Object.entries(obj(own(d, 'tally')))) {
        const name = cleanCallsign(k), n = amount(own(e, 'n')), at = amount(own(e, 'at'));
        if (!name || (!n && !at)) continue;
        const cur = Object.hasOwn(r.nemesis.tally, name) ? r.nemesis.tally[name] : { n: 0, at: 0 };
        r.nemesis.tally[name] = { n: cur.n + n, at: Math.max(cur.at, at) };
    }
    const cos = own(d, 'cosmetics');
    if (isObj(cos)) for (const kind of Object.keys(r.cosmetics)) if (typeof own(cos, kind) === 'string') r.cosmetics[kind] = cos[kind];
    const ctl = own(d, 'controls');
    if (isObj(ctl)) r.controls = mergeControls(r.controls, ctl);
    const garage = own(d, 'garage');
    if (isObj(garage)) {
        r.garage.stars = Math.max(r.garage.stars, clampStars(own(garage, 'stars')));
        for (const { id } of GARAGE) if (isObj(own(own(garage, 'looks'), id))) r.garage.looks[id] = garage.looks[id];
    }
    const seen = own(own(d, 'seen'), 'rank');
    if (typeof seen === 'number' && Number.isFinite(seen)) r.seen.rank = Math.max(r.seen.rank, seen);
    return sanitize(r);
}

function legacyBest(store) {
    const raw = store.get(LEGACY_BEST_KEY);
    const n = typeof raw === 'string' && /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
    return Number.isSafeInteger(n) ? n : 0;
}

function write(store, key, value) {
    try {
        if (store.set(key, value) === false) console.warn(`career: ${key} kept in memory only (storage unavailable)`);
    } catch (e) { console.warn('career:', e); }
}

export const NEWER_NOTICE = 'This pilot was saved by a newer VibePilot — reload to update. Progress here is not saved until then';

/** A stored string → { newer, record } (a newer format gets a best-effort read-only view), or null when damaged. */
function parseStored(text, legacy) {
    if (typeof text !== 'string') return null;
    try {
        const raw = JSON.parse(text);
        if (isNewerFormat(raw)) return { newer: true, record: sanitize(raw) };
        const rec = migrate(raw, legacy);
        return rec ? { newer: false, record: sanitize(rec) } : null;
    } catch { return null; }
}

const storedIsNewer = text => parseStored(text, { bestScore: 0 })?.newer === true;

/**
 * The stored record → { record, source, notice }. source: 'primary' (it loaded), 'newer' (the primary — or, when
 * the primary is damaged or missing, the backup — was written by a newer VibePilot: the record is a best-effort
 * view and nothing may be written while this holds), 'backup' (the primary was damaged or missing and the backup
 * loaded; a damaged primary string is kept under CORRUPT_KEY first), 'fresh' (both damaged: the bad primary string
 * is kept under CORRUPT_KEY first), 'migrated' (no career yet: format 0 from the legacy best score). notice: a line
 * for the player, or null.
 */
export function loadRecord(store = DEFAULT_STORE) {
    const legacy = { bestScore: legacyBest(store) };
    const primary = store.get(CAREER_KEY);
    const hasPrimary = typeof primary === 'string';
    const keepCorrupt = () => { if (hasPrimary && store.get(CORRUPT_KEY) !== primary) write(store, CORRUPT_KEY, primary); };
    const fromPrimary = parseStored(primary, legacy);
    if (fromPrimary) return { record: fromPrimary.record, source: fromPrimary.newer ? 'newer' : 'primary', notice: fromPrimary.newer ? NEWER_NOTICE : null };
    const fromBackup = parseStored(store.get(BACKUP_KEY), legacy);
    if (fromBackup?.newer) return { record: fromBackup.record, source: 'newer', notice: NEWER_NOTICE };
    if (fromBackup) {
        keepCorrupt();
        return { record: fromBackup.record, source: 'backup', notice: hasPrimary ? 'Pilot save was damaged — restored from backup' : 'Pilot save was missing — restored from backup' };
    }
    const fresh = sanitize(migrate({}, legacy));
    if (!hasPrimary) return { record: fresh, source: 'migrated', notice: null };
    keepCorrupt();
    return { record: fresh, source: 'fresh', notice: 'Pilot save was damaged — starting a new pilot; the damaged copy was kept' };
}

/** The previous good primary becomes the backup — unless the backup holds a newer-format save (never overwritten). */
function rotateBackup(store) {
    if (!storedIsNewer(store.get(BACKUP_KEY))) write(store, BACKUP_KEY, store.get(CAREER_KEY));
}

/**
 * Write a record as the primary (no backup step): repairing a damaged primary after loadRecord, or an import.
 * Refused (returns the stored newer view, writes nothing) when the stored career is from a newer format.
 */
export function writePrimary(store = DEFAULT_STORE, record) {
    const now = loadRecord(store);
    if (now.source === 'newer') return now.record;
    const rec = sanitize(record);
    write(store, CAREER_KEY, JSON.stringify(rec));
    return rec;
}

/**
 * Replace the career with another record (an import): the career it replaces is kept under PREIMPORT_KEY, which no
 * flush rotates, so it can be restored later (restorePreImport); a good primary also becomes the backup as usual.
 * Returns the record now stored, or null (nothing written) when the stored career is from a newer format.
 */
export function replaceRecord(store = DEFAULT_STORE, record) {
    const now = loadRecord(store);
    if (now.source === 'newer') return null;
    if (!storedIsNewer(store.get(PREIMPORT_KEY))) write(store, PREIMPORT_KEY, JSON.stringify(now.record));
    if (now.source === 'primary') rotateBackup(store);
    const rec = sanitize(record);
    rec.seen.rank = Math.max(rec.seen.rank, rankForXp(rec.xp)); // an imported rank is not announced as a rank-up
    return writePrimary(store, rec);
}

/** The pilot the last import replaced (PREIMPORT_KEY), sanitized; null when there is none (or it can't be read). */
export function preImportRecord(store = DEFAULT_STORE) {
    const p = parseStored(store.get(PREIMPORT_KEY), { bestScore: 0 });
    return p && !p.newer ? p.record : null;
}

/**
 * Undo an import: the pilot it replaced becomes the career again, and the current one takes its place under
 * PREIMPORT_KEY (so the undo can be undone the same way). Returns the record now stored, or null (nothing written)
 * when there is no previous pilot or the stored career is from a newer format.
 */
export function restorePreImport(store = DEFAULT_STORE) {
    const prev = preImportRecord(store);
    return prev ? replaceRecord(store, prev) : null;
}

/**
 * Commit a delta onto the LATEST stored record, synchronously (no await between the read and the write, so a
 * pagehide flush completes): read → apply → back up the previous good primary → write. Another tab's progress
 * stored meanwhile is kept, since only this delta is added. A delta that changes nothing writes nothing, and
 * nothing is written over a newer-format save (source 'newer': the stored view comes back, the delta is not applied).
 * Returns the record now stored.
 */
export function flushDelta(store = DEFAULT_STORE, delta) {
    const loaded = loadRecord(store);
    if (loaded.source === 'newer') return loaded.record;
    const next = applyDelta(loaded.record, delta);
    if (JSON.stringify(next) === JSON.stringify(loaded.record)) return loaded.record;
    next.updatedAt = Date.now();
    if (loaded.source === 'primary') rotateBackup(store);
    write(store, CAREER_KEY, JSON.stringify(next));
    return next;
}

// --- Export / import code: 'VP1.' + base64url(UTF-8 JSON of the sanitized record) + '.' + FNV-1a 32 of the JSON ---
const CODE_PREFIX = 'VP1.', CODE_MAX = 65536, CHUNK = 0x8000;

function toBase64Url(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** base64url → UTF-8 text; throws on anything that is not valid base64url of valid UTF-8. */
function fromBase64Url(text) {
    if (!/^[A-Za-z0-9_-]*$/.test(text)) throw new Error('not base64url');
    const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}

/** The career as a code to copy to another device. Holds only the sanitized record — no other storage key. */
export function exportCode(record) {
    const json = JSON.stringify(sanitize(record)); // sanitize builds every object in a fixed key order: same record → same code
    return `${CODE_PREFIX}${toBase64Url(json)}.${fnv1a32(json)}`;
}

/**
 * A pasted code → { ok: true, record } or { ok: false, error }. Whitespace is ignored. Refused: over 64 KB, a wrong
 * prefix, a checksum mismatch, JSON carrying prototype keys (__proto__ / constructor / prototype) or objects with
 * their own toString / valueOf, a newer format. The record comes out migrated and sanitized into a fresh object.
 */
export function decodeCode(text) {
    const fail = error => ({ ok: false, error });
    if (typeof text !== 'string') return fail('not a VibePilot pilot code');
    const code = text.replace(/\s+/g, '');
    if (code.length > CODE_MAX) return fail('too long');
    if (!code.startsWith(CODE_PREFIX)) return fail('not a VibePilot pilot code');
    const parts = code.slice(CODE_PREFIX.length).split('.');
    if (parts.length !== 2 || !/^[0-9a-f]{8}$/.test(parts[1])) return fail('damaged code');
    let json;
    try { json = fromBase64Url(parts[0]); } catch { return fail('damaged code'); }
    if (fnv1a32(json) !== parts[1]) return fail('damaged code');
    let unsafe = false;
    const reviver = (k, v) => {
        if (FORBIDDEN_KEYS.has(k) || (isObj(v) && (Object.hasOwn(v, 'toString') || Object.hasOwn(v, 'valueOf')))) { unsafe = true; return undefined; }
        return v;
    };
    let raw;
    try { raw = JSON.parse(json, reviver); } catch { return fail('damaged code'); }
    if (unsafe) return fail('unsafe code');
    if (!isObj(raw)) return fail('damaged code');
    if (isNewerFormat(raw)) return fail('made by a newer version of VibePilot');
    const rec = migrate(raw, { bestScore: 0 });
    if (!rec) return fail('damaged code');
    return { ok: true, record: sanitize(rec) };
}
