/**
 * The live pilot career: the record loaded at import (save.js), the deltas earned since the last flush, and the
 * flush points. Single-player and multiplayer both load it (main.js static import); it registers listeners only —
 * no three.js object, no src/mp or src/net import. Rank comes from lifetime XP and unlocks cosmetics only.
 *   careerView() · careerRank()            the record with pending deltas applied, and its rank info
 *   addCareerXp(a, source)                 career XP (progression.js addXP feeds it per the career mode)
 *   countKill · countDeath · countMedal · recordMatch · recordRun · noteRun · tallyDowned   stats inputs
 *     (recordRun: a co-op wave run — the match counters, a mission for a won run, the best grade per run length)
 *   nemesis() · careerPilot() · setCosmetics(c)   the most-downed-by callsign, the public look, the Hangar choice
 *   careerStars() · setLook(machine, look)   the Toybox stars that open looks, and the Hangar's choice for one machine (garage.js)
 *   setCareerControls(patch)               control choices (src/controls/controls.js is the store the game reads)
 *   setCareerMode('sp' | 'mp-match' | 'mp-free')  sp: XP 1:1 · mp-free: XP × MP_BONUS · mp-match: the server pays
 *   flush() · scheduleFlush() · requestPersist() · onCareerChange(fn) · careerReadOnly()
 *   exportCareerCode() · readImportCode(text) · applyImport(record)   the career as a code, and back
 *   previousPilot() · restorePreviousPilot()   the pilot the last import replaced, and undoing that import
 * Flush points: every 60 s of flying, game over, pagehide and visibilitychange → hidden, rank-ups, cosmetics and
 * control choices (coalesced to one flush within 1 s).
 */
import { tr } from '../core/i18n.js';
import { state } from '../state.js';
import { onHook } from '../game/hooks.js';
import { onXp } from '../game/xpFeed.js';
import { showNotification } from '../ui/notifications.js';
import { totalStars } from '../toybox/catalog.js';
import { MEDALS, MP_BONUS, RANKS, cleanCosmetics, cleanPilot, rankForXp, rankInfo } from './catalog.js';
import { mergeControls } from '../controls/schema.js';
import { CAREER_KEY, KILL_KINDS, NEWER_NOTICE, WEAPON_KEYS, addRunToDelta, applyDelta, cleanCallsign, decodeCode, exportCode, flushDelta, loadRecord, preImportRecord, replaceRecord, restorePreImport, writePrimary } from './save.js';

const MODES = new Set(['sp', 'mp-match', 'mp-free']);
const FLUSH_EVERY_S = 60, SCHEDULE_MS = 1000, MAX_FRAME_S = 0.25; // a frame after a tab switch counts at most 0.25 s

const newDelta = () => ({
    xp: 0, bestScore: 0,
    stats: { flownS: 0, sorties: 0, missions: 0, aces: 0, deaths: 0, kills: {}, weapons: {}, matches: {}, medals: {}, coop: [] }, // coop: finished runs, one a run length (save.js addRunToDelta)
    tally: {}, cosmetics: null, controls: null, garage: null, seen: null,
});

const loaded = loadRecord();
let lastLoaded = loaded.record, pending = newDelta(), mode = 'sp';
let flushTimer = 0, flightSinceFlush = 0, sortieCounted = false, acesNoted = 0, persistAsked = false;
// A newer VibePilot saved this career (source 'newer'): this page shows a best-effort view and writes nothing —
// progress stays in memory only — so the newer save is never overwritten (save.js also refuses every write).
let readOnly = loaded.source === 'newer';
const listeners = [];

/** How the career loaded this page (for probes and diagnostics). */
export const _careerLoad = { source: loaded.source, notice: loaded.notice };
// A damaged primary is repaired once (the backup, or a fresh record after the bad string was kept), so the
// player sees the notice once rather than on every load.
if (loaded.source === 'backup' || loaded.source === 'fresh') lastLoaded = writePrimary(undefined, lastLoaded);
if (loaded.notice) showNotification(loaded.notice, true, { local: true });

/** True while the stored career is from a newer save format: nothing is saved on this page. */
export function careerReadOnly() { return readOnly; }
function enterReadOnly() {
    if (readOnly) return;
    readOnly = true;
    showNotification(NEWER_NOTICE, true, { local: true });
}

/** The career as it stands: the last loaded record plus everything earned since. */
export function careerView() { return applyDelta(lastLoaded, pending); }
/** { rank, name, xp, floor, next, toNext, progress } (catalog.js rankInfo). */
export function careerRank() { return rankInfo(careerView().xp); }

export function onCareerChange(fn) { listeners.push(fn); }
function emit() {
    if (!listeners.length) return;
    const view = careerView();
    for (const fn of listeners) fn(view);
}

/** The current career mode: 'sp' | 'mp-match' | 'mp-free'. */
export function careerMode() { return mode; }
export function setCareerMode(m) { if (MODES.has(m)) mode = m; }

const seenRank = () => Math.max(lastLoaded.seen.rank, pending.seen?.rank ?? 0);

/** Add career XP (already multiplied for the mode); a new rank is announced once and saved soon. */
export function addCareerXp(a, source = 'other') {
    if (typeof a !== 'number' || !Number.isFinite(a) || a <= 0) return;
    pending.xp += a;
    const rank = rankForXp(lastLoaded.xp + pending.xp);
    if (rank > seenRank()) {
        pending.seen = { rank };
        showNotification(tr`RANK UP — ${RANKS[rank - 1].name}`, true, { local: true });
        scheduleFlush();
    }
}

/** A kill by this pilot: kind 'unit' | 'ace' | 'bot' | 'pilot'; weapon 'bullet'/'gun' | 'missile' | 'bomb' | 'napalm' | 'ram'. */
export function countKill(kind, weapon) {
    const k = pending.stats.kills, w = pending.stats.weapons, key = weapon === 'bullet' ? 'gun' : weapon;
    if (KILL_KINDS.includes(kind)) k[kind] = (k[kind] ?? 0) + 1;
    if (WEAPON_KEYS.includes(key)) w[key] = (w[key] ?? 0) + 1;
}
export function countDeath() { pending.stats.deaths++; }
export function countMedal(id, n = 1) {
    if (!MEDALS.some(m => m.id === id) || !(n > 0)) return;
    pending.stats.medals[id] = (pending.stats.medals[id] ?? 0) + n;
}
/** A finished multiplayer match: 'win' | 'loss' | 'draw' (results are a flush point). */
export function recordMatch(result) {
    const m = pending.stats.matches, key = { win: 'wins', loss: 'losses', draw: 'draws' }[result];
    if (!key) return;
    m.played = (m.played ?? 0) + 1;
    m[key] = (m[key] ?? 0) + 1;
    flush();
}
/**
 * A finished co-op wave run (D-29): { waves: 5 … 8, grade: 'S' … 'D', lone: a lone-wolf room, won } — a match played and
 * won or lost (never a draw), a mission completed when it was won, and the grade kept as that run length's best when it
 * is better than the one held (save.js addRunToDelta; the results are a flush point).
 */
export function recordRun(run) {
    addRunToDelta(pending, run);
    flush();
}
/** The end of a single-player run. `aces` = aces downed on this page so far (respawnHere continues a run). */
export function noteRun({ score = 0, victory = false, aces = 0 } = {}) {
    if (Number.isFinite(score) && score > pending.bestScore) pending.bestScore = score;
    if (victory) pending.stats.missions++;
    if (Number.isFinite(aces) && aces > acesNoted) { pending.stats.aces += aces - acesNoted; acesNoted = aces; }
}
/** This pilot was downed by `callsign` (the nemesis tally). */
export function tallyDowned(callsign) {
    const name = cleanCallsign(callsign);
    if (!name) return;
    const cur = Object.hasOwn(pending.tally, name) ? pending.tally[name] : { n: 0, at: 0 };
    pending.tally[name] = { n: cur.n + 1, at: Math.max(cur.at, Date.now()) };
}
/** The callsign that downed this pilot most often (latest first on a tie): { callsign, n, at } or null. */
export function nemesis() {
    const top = Object.entries(careerView().nemesis.tally)[0]; // sanitize sorts by n, then most recent
    return top ? { callsign: top[0], ...top[1] } : null;
}
/** The pilot's public look: { rank, paint, decal, title, trail, stars? }. */
export function careerPilot() {
    const view = careerView();
    return cleanPilot({ rank: rankForXp(view.xp), ...view.cosmetics, stars: view.garage.stars });
}
const looks = () => (pending.garage ??= { stars: 0, looks: {} });
/** All stars of the Toybox: this browser's results, or more where an imported pilot brought them. The record learns of them here. */
export function careerStars() {
    const now = totalStars(), had = careerView().garage.stars;
    if (now > had) looks().stars = now;
    return Math.max(now, had);
}
/** The Hangar's choice for a machine of career/garage.js: { paint, decal, extra }, what is left out as the factory's. */
export function setLook(id, look) {
    careerStars();
    looks().looks[id] = { ...look };
    emit();
    scheduleFlush();
}
/** The Hangar choice; locked or unknown ids fall back to the defaults. */
export function setCosmetics(c) {
    const stars = careerStars(), view = careerView();
    pending.cosmetics = cleanCosmetics({ ...view.cosmetics, ...(c && typeof c === 'object' ? c : {}) }, rankForXp(view.xp), stars);
    emit();
    scheduleFlush();
}
/**
 * Control choices (schema.js mergeControls): the patch's valid parts replace the current ones, e.g.
 * { touch: { preset: 'pro' } }. A read-only career keeps them in memory, as it does cosmetics.
 */
export function setCareerControls(patch) {
    pending.controls = mergeControls(careerView().controls, patch);
    emit();
    scheduleFlush();
}

/**
 * Commit pending deltas onto the latest stored record (whole XP and seconds; fractions stay pending). While the
 * stored career is from a newer format nothing is written: the pending progress stays in this page's view only.
 */
export function flush() {
    if (flushTimer) { clearTimeout(flushTimer); flushTimer = 0; }
    const now = loadRecord();
    if (now.source === 'newer') {
        enterReadOnly();
        lastLoaded = now.record;
        emit();
        return careerView();
    }
    const delta = pending;
    pending = newDelta();
    const xp = Math.floor(delta.xp), flown = Math.floor(delta.stats.flownS);
    pending.xp = delta.xp - xp; pending.stats.flownS = delta.stats.flownS - flown;
    delta.xp = xp; delta.stats.flownS = flown;
    lastLoaded = flushDelta(undefined, delta);
    emit();
    return careerView();
}
/** One flush within SCHEDULE_MS, however many calls. */
export function scheduleFlush() {
    if (!flushTimer) flushTimer = setTimeout(() => { flushTimer = 0; flush(); }, SCHEDULE_MS);
}

// --- Moving the career between devices (the Pilot tab, 03-04, confirms before applyImport) ---
/** The stored career as a code (pending progress is flushed first). */
export function exportCareerCode() {
    flush();
    return exportCode(lastLoaded);
}
/** A pasted code → decodeCode's result; when ok, also { from, to } rank info for the confirmation. Changes nothing. */
export function readImportCode(text) {
    const res = decodeCode(text);
    return res.ok ? { ...res, from: careerRank(), to: rankInfo(res.record.xp) } : res;
}
/**
 * Replace the career with an imported record. The current pilot's pending progress is saved first, then that pilot
 * is kept aside (save.js PREIMPORT_KEY) for restorePreviousPilot. Returns the new view, or null (nothing changed)
 * while the stored career is from a newer format.
 */
export function applyImport(record) {
    flush();
    return swapIn(replaceRecord(undefined, record));
}
/** The pilot the last import replaced, as rank info ({ rank, name, xp, … }), or null when there is none. */
export function previousPilot() {
    const prev = preImportRecord();
    return prev ? rankInfo(prev.xp) : null;
}
/** Undo the last import: the previous pilot flies again, and the current one is kept aside in turn. → the view, or null. */
export function restorePreviousPilot() {
    flush();
    return swapIn(restorePreImport());
}
function swapIn(stored) {
    if (!stored) { if (loadRecord().source === 'newer') enterReadOnly(); return null; }
    lastLoaded = stored;
    pending = newDelta();
    emit();
    return careerView();
}

/**
 * Ask the browser to keep the career (navigator.storage.persist) — call from a user gesture only (Start, Hangar):
 * Firefox shows a prompt. Once per page, and only when the API exists and storage isn't persistent already.
 */
export async function requestPersist() {
    if (persistAsked) return false;
    persistAsked = true;
    try {
        const s = typeof navigator !== 'undefined' ? navigator.storage : undefined;
        if (!s?.persist || !s.persisted) return false;
        if (await s.persisted()) return true;
        return await s.persist();
    } catch { return false; }
}

// --- Listeners (registered at load) ---
onXp((a, source) => {
    if (mode === 'sp') addCareerXp(a, source);
    else if (mode === 'mp-free') addCareerXp(a * MP_BONUS, source);
    // mp-match: the server pays match XP (it calls addCareerXp itself)
});

onHook('frame', rawDelta => {
    if (state.isPaused || state.isGameOver || state.awaitingStart) return;
    const dt = Math.min(MAX_FRAME_S, Math.max(0, Number.isFinite(rawDelta) ? rawDelta : 0));
    if (!sortieCounted) { sortieCounted = true; pending.stats.sorties++; }
    pending.stats.flownS += dt;
    flightSinceFlush += dt;
    if (flightSinceFlush >= FLUSH_EVERY_S) { flightSinceFlush = 0; flush(); }
});

onHook('playerKill', (target, weapon, kind) => {
    if (mode === 'sp' || mode === 'mp-free') countKill(kind, weapon);
});

onHook('gameOver', ({ victory = false, aces = 0 } = {}) => {
    noteRun({ score: state.score, victory, aces });
    if (!victory) countDeath();
    flush();
});

addEventListener('pagehide', () => flush());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
// Another tab wrote the career: start from its record (this tab's pending deltas land on it at the next flush).
// When that tab runs a newer VibePilot, this page turns read-only and never writes over its save.
addEventListener('storage', e => {
    if (e.key !== CAREER_KEY && e.key !== null) return;
    const now = loadRecord();
    lastLoaded = now.record;
    if (now.source === 'newer') enterReadOnly();
    emit();
});
