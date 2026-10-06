// Node tests of the pilot career's pure parts: the catalog (ranks, cosmetics, medals) and the versioned save
// (sanitize, migrate, backup/corrupt handling, delta flushes, the export/import code), with a fake storage.
//   npm run test:sim   (runs after tests/sim-headless.mjs)
import * as K from '../src/career/catalog.js';
import * as S from '../src/career/save.js';
import * as M from '../src/career/medals.js';

let failures = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };
const guard = (name, fn) => { try { fn(); } catch (e) { check(name, false, e.message); } };

/** A fake storage: the same { get, set } shape as src/core/storage.js, counting writes. */
function fakeStore(entries = {}) {
    const data = new Map(Object.entries(entries));
    return {
        data, writes: 0,
        get(k) { return data.has(k) ? data.get(k) : null; },
        set(k, v) { this.writes++; data.set(k, String(v)); return true; },
    };
}
const b64url = s => Buffer.from(s, 'utf8').toString('base64url');
/** A code with a valid checksum around any JSON text (to test what the parser does with it). */
const codeFor = json => `VP1.${b64url(json)}.${S.fnv1a32(json)}`;

// --- catalog ---
guard('ranksIncreasing', () => {
    const R = K.RANKS;
    check('ranksIncreasing', R.length === 20 && R[0].xp === 0 && R.every((r, i) => r.rank === i + 1 && (i === 0 || r.xp > R[i - 1].xp))
        && R[0].name === 'Cadet' && R[19].name === 'Air Marshal', R.map(r => r.xp));
});
guard('rankBoundaries', () => {
    let ok = K.rankForXp(NaN) === 1 && K.rankForXp(-5) === 1 && K.rankForXp(0) === 1 && K.rankForXp(Infinity) === 1;
    for (let r = 2; r <= 20; r++) ok &&= K.rankForXp(K.RANKS[r - 1].xp) === r && K.rankForXp(K.RANKS[r - 1].xp - 1) === r - 1;
    const top = K.rankInfo(K.RANKS[19].xp + 5), mid = K.rankInfo(K.RANKS[1].xp);
    ok &&= top.rank === 20 && top.next === null && top.progress === 1 && mid.rank === 2 && mid.progress === 0 && mid.toNext === K.RANKS[2].xp - K.RANKS[1].xp;
    check('rankBoundaries', ok, { rank2: K.RANKS[1].xp, top: K.RANKS[19].xp });
});
guard('cosmeticsUnlockEveryRank', () => {
    const all = Object.values(K.COSMETICS).flat();
    const unlockable = all.filter(i => i.unlock > 1);
    const ranks = new Set(unlockable.map(i => i.unlock));
    let every = true;
    for (let r = 2; r <= 20; r++) every &&= ranks.has(r);
    const unique = Object.values(K.COSMETICS).every(list => new Set(list.map(i => i.id)).size === list.length);
    const defaults = Object.entries(K.DEFAULT_COSMETICS).every(([kind, id]) => K.COSMETICS[kind].some(i => i.id === id && i.unlock === 1));
    check('cosmeticsUnlockEveryRank', unlockable.length === 22 && every && unique && defaults, { unlockable: unlockable.length });
});
guard('cleanPilotClamps', () => {
    const a = K.cleanPilot({ rank: 99, paint: 'gold_leaf', title: '<b>x' });
    const b = K.cleanPilot(null);
    const c = K.cleanPilot({ rank: 1, paint: 'gold_leaf', trail: 'contrail', extra: 'x' });
    const ok = a.rank === 20 && a.paint === 'gold_leaf' && a.title === 'none' && a.decal === 'none' && a.trail === 'off'
        && b.rank === 1 && JSON.stringify(b) === JSON.stringify({ rank: 1, ...K.DEFAULT_COSMETICS })
        && c.paint === 'factory' && c.trail === 'contrail' && !('extra' in c);
    check('cleanPilotClamps', ok, { a, b, c });
});
guard('medalsCount', () => {
    const ids = K.MEDALS.map(m => m.id);
    check('medalsCount', K.MEDALS.length >= 8 && K.MEDALS.length <= 12 && new Set(ids).size === ids.length
        && K.MEDALS.every(m => m.xp > 0 && m.max >= 1), ids);
});

// --- medals (D-12): the server's tracker, fed its own kill stream ---
/** A kill's awards without the hunter medals (the default victim is a pilot, so a 5th kill also brings Pilot Hunter). */
const sans = a => a.filter(id => !id.endsWith('_hunter'));
const kill = (t, killer, at, extra = {}) => t.onKill({ killer, victim: 'p99', victimTier: null, victimHuman: true, weapon: 'bullet', at, ...extra });
guard('medalFirstBlood', () => {
    const t = M.createMedalTracker();
    const a = kill(t, 'p1', 1000), b = kill(t, 'p2', 20000), c = kill(t, 'p1', 40000);
    const aw = t.awards();
    check('medalFirstBlood', JSON.stringify(a) === '["first_blood"]' && b.length === 0 && !c.includes('first_blood')
        && JSON.stringify(aw.p1) === '[["first_blood",1]]' && !('p2' in aw), { a, b, c, aw });
});
guard('medalDouble', () => {
    const t = M.createMedalTracker();
    kill(t, 'p9', 0); // someone else takes first blood
    const one = kill(t, 'p1', 1000), two = kill(t, 'p1', 1000 + M.MULTI_KILL_MS), slow = kill(t, 'p1', 20000), late = kill(t, 'p1', 20000 + M.MULTI_KILL_MS + 1);
    t.onDeath('p1');
    const afterDeath = sans(kill(t, 'p1', 25000 + 200));
    check('medalDouble', one.length === 0 && JSON.stringify(two) === '["double_kill"]' && slow.length === 0 && late.length === 0 && afterDeath.length === 0
        && JSON.stringify(t.awards().p1.filter(e => !e[0].endsWith('_hunter'))) === '[["double_kill",1]]', { one, two, slow, late, afterDeath });
});
guard('medalBotsGetNone', () => {
    const t = M.createMedalTracker();
    const bot = [kill(t, 'b:Żmij', 100), kill(t, 'b:Żmij', 200), kill(t, 'b:Żmij', 300, { victimTier: 'hard', weapon: 'missile' })];
    const self = kill(t, 'p1', 400, { victim: 'p1' }), none = kill(t, null, 500);
    const human = kill(t, 'p2', 600); // first blood is still there for the first pilot's kill
    check('medalBotsGetNone', bot.every(a => a.length === 0) && self.length === 0 && none.length === 0
        && JSON.stringify(human) === '["first_blood"]' && JSON.stringify(Object.keys(t.awards())) === '["p2"]', { bot, human, aw: t.awards() });
});
const bot = (tier = 'medium') => ({ victim: 'b:Bies', victimTier: tier, victimHuman: false });
const count = (t, key, id) => (t.awards()[key] ?? []).find(e => e[0] === id)?.[1] ?? 0;
/** n kills by p1 far apart in time (no multi-kills), each with `extra`; → the awards of each kill. */
const spaced = (t, n, extra = {}, start = 100000) => Array.from({ length: n }, (_, i) => kill(t, 'p1', start + i * 60000, extra));
guard('medalTriple', () => {
    const t = M.createMedalTracker();
    kill(t, 'p9', 0);
    const k = [1000, 2000, 2000 + M.MULTI_KILL_MS].map(at => kill(t, 'p1', at));
    const slow = sans(kill(t, 'p1', 30000)), quick = sans(kill(t, 'p1', 31000)).filter(id => id !== 'killing_spree'); // the 5th kill is a spree too
    check('medalTriple', k[0].length === 0 && JSON.stringify(k[1]) === '["double_kill"]' && JSON.stringify(k[2]) === '["triple_kill"]'
        && slow.length === 0 && JSON.stringify(quick) === '["double_kill"]' && count(t, 'p1', 'triple_kill') === 1, { k, slow, quick });
});
guard('medalSpreeRampage', () => {
    const t = M.createMedalTracker();
    kill(t, 'p9', 0);
    const k = spaced(t, 10).map(sans);
    check('medalSpreeRampage', k.slice(0, 4).every(a => a.length === 0) && JSON.stringify(k[4]) === '["killing_spree"]'
        && k.slice(5, 9).every(a => !a.includes('killing_spree') && !a.includes('rampage')) && k[9].includes('rampage') && !k[9].includes('killing_spree')
        && count(t, 'p1', 'killing_spree') === 1 && count(t, 'p1', 'rampage') === 1, k);
});
guard('medalStreakResets', () => {
    const t = M.createMedalTracker();
    kill(t, 'p9', 0);
    const a = spaced(t, 4);
    t.onDeath('p1');
    const b = spaced(t, 4, {}, 1e6);
    t.onDeath('p2'); // another pilot's death leaves p1's streak alone
    const c = kill(t, 'p1', 2e6);
    check('medalStreakResets', [...a, ...b].every(x => !x.includes('killing_spree')) && JSON.stringify(c) === '["killing_spree"]', { a, b, c });
});
guard('medalAceSlayer', () => {
    const t = M.createMedalTracker();
    kill(t, 'p9', 0);
    const [hard, medium, human] = [kill(t, 'p1', 1e5, bot('hard')), kill(t, 'p1', 2e5, bot('medium')), kill(t, 'p1', 3e5, { victimTier: 'hard', victimHuman: true })];
    check('medalAceSlayer', JSON.stringify(hard) === '["ace_slayer"]' && medium.length === 0 && human.length === 0, { hard, medium, human });
});
guard('medalHunters', () => {
    const t = M.createMedalTracker();
    kill(t, 'p9', 0);
    t.onDeath('p1');
    const bots = [];
    for (let i = 0; i < 20; i++) { bots.push(kill(t, 'p1', 1e5 + i * 6e4, bot())); t.onDeath('p1'); } // a death after each: no streak medals
    const t2 = M.createMedalTracker();
    kill(t2, 'p9', 0);
    const humans = [];
    for (let i = 0; i < 10; i++) { humans.push(kill(t2, 'p1', 1e5 + i * 6e4)); t2.onDeath('p1'); }
    const at = (list, id) => list.map((a, i) => (a.includes(id) ? i : -1)).filter(i => i >= 0);
    check('medalHunters', JSON.stringify(at(bots, 'bot_hunter')) === '[9]' && JSON.stringify(at(humans, 'pilot_hunter')) === '[4]'
        && at(bots, 'pilot_hunter').length === 0 && at(humans, 'bot_hunter').length === 0
        && count(t, 'p1', 'bot_hunter') === 1 && count(t2, 'p1', 'pilot_hunter') === 1, { bots: at(bots, 'bot_hunter'), humans: at(humans, 'pilot_hunter') });
});
guard('medalMissileAce', () => {
    const t = M.createMedalTracker();
    kill(t, 'p9', 0);
    const other = ['bullet', 'ram', undefined, null, 'bomb'].map((weapon, i) => { const a = kill(t, 'p1', 1e5 + i * 6e4, { weapon }); t.onDeath('p1'); return a; });
    const missiles = [];
    for (let i = 0; i < 6; i++) { missiles.push(kill(t, 'p1', 1e6 + i * 6e4, { weapon: 'missile' })); t.onDeath('p1'); }
    check('medalMissileAce', other.every(a => !a.includes('missile_ace')) && missiles.map(a => a.includes('missile_ace')).join() === 'false,false,true,false,false,false'
        && count(t, 'p1', 'missile_ace') === 1, { missiles });
});
guard('medalCaps', () => {
    const t = M.createMedalTracker();
    kill(t, 'p9', 0);
    for (let i = 0; i < 8; i++) { kill(t, 'p1', 1e5 + i * 6e4); kill(t, 'p1', 1e5 + i * 6e4 + 100); t.onDeath('p1'); } // 8 doubles
    for (let i = 0; i < 6; i++) kill(t, 'p1', 1e6 + i * 100);                                                 // a long chain: triples
    t.onDeath('p1');
    for (let i = 0; i < 8; i++) { kill(t, 'p1', 2e6 + i * 6e4, bot('hard')); }                              // 8 aces
    const t2 = M.createMedalTracker();
    for (let life = 0; life < 5; life++) { spaced(t2, 10, {}, 1e5 + life * 1e6); t2.onDeath('p1'); }          // 5 sprees, 5 rampages
    const max = Object.fromEntries(K.MEDALS.map(m => [m.id, m.max]));
    check('medalCaps', count(t, 'p1', 'double_kill') === max.double_kill && count(t, 'p1', 'triple_kill') === max.triple_kill
        && count(t, 'p1', 'ace_slayer') === max.ace_slayer && count(t2, 'p1', 'killing_spree') === max.killing_spree
        && count(t2, 'p1', 'rampage') === max.rampage && count(t2, 'p1', 'first_blood') === 1, { t: t.awards(), t2: t2.awards() });
});
guard('medalReset', () => {
    const t = M.createMedalTracker();
    spaced(t, 5, bot('hard'));
    const before = Object.keys(t.awards()).length;
    t.reset();
    const after = JSON.stringify(t.awards()), again = kill(t, 'p2', 1);
    const four = spaced(t, 4, {}, 1e7); // p1's streak started over too
    check('medalReset', before === 1 && after === '{}' && JSON.stringify(again) === '["first_blood"]' && four.every(a => a.length === 0), { before, after, again });
});

// --- save: sanitize / migrate ---
guard('sanitizeNumbers', () => {
    const tally = {};
    for (let i = 0; i < 60; i++) tally[`Pilot ${i}`] = { n: i + 1, at: i };
    const s = S.sanitize({
        v: 1, xp: NaN, extra: 1,
        stats: { sorties: -3, deaths: '7', flownS: 12.9, kills: { bot: 4, foo: 9 }, medals: { first_blood: 2, bogus: 5 } },
        nemesis: { tally },
        cosmetics: { paint: 'gold_leaf', decal: 'nope' },
    });
    const names = Object.keys(s.nemesis.tally);
    const ok = s.xp === 0 && s.stats.sorties === 0 && s.stats.deaths === 0 && s.stats.flownS === 12 && s.stats.kills.bot === 4
        && !('foo' in s.stats.kills) && !('extra' in s) && JSON.stringify(s.stats.medals) === '{"first_blood":2}'
        && names.length === 50 && names[0] === 'Pilot 59' && !names.includes('Pilot 0')
        && s.cosmetics.paint === 'factory' && s.cosmetics.decal === 'none'
        && JSON.stringify(Object.keys(s)) === JSON.stringify(Object.keys(S.emptyRecord()));
    check('sanitizeNumbers', ok, { xp: s.xp, sorties: s.stats.sorties, deaths: s.stats.deaths, tally: names.length, paint: s.cosmetics.paint });
});
guard('migrateFromBestScore', () => {
    const m = S.migrate({ xp: 10 }, { bestScore: 4321 });
    const store = fakeStore({ vibepilot_hs: '4321' });
    const loaded = S.loadRecord(store);
    const newer = S.migrate({ v: 99, xp: 5 }, { bestScore: 0 });
    check('migrateFromBestScore', m?.v === 1 && m.stats.bestScore === 4321 && loaded.source === 'migrated'
        && loaded.record.stats.bestScore === 4321 && loaded.notice === null && store.writes === 0 && newer === null,
    { source: loaded.source, best: loaded.record.stats.bestScore });
});

// --- save: load / flush ---
const good = (xp, extra = {}) => JSON.stringify({ ...S.emptyRecord(), xp, ...extra });
guard('backupRestore', () => {
    const store = fakeStore({ [S.CAREER_KEY]: '{broken', [S.BACKUP_KEY]: good(3000) });
    const loaded = S.loadRecord(store);
    // and a normal write backs up the previous good primary first
    const store2 = fakeStore({ [S.CAREER_KEY]: good(500) });
    const before = store2.get(S.CAREER_KEY);
    const after = S.flushDelta(store2, { xp: 25 });
    check('backupRestore', loaded.source === 'backup' && loaded.record.xp === 3000 && /restored/.test(loaded.notice)
        && store2.get(S.BACKUP_KEY) === before && after.xp === 525 && JSON.parse(store2.get(S.CAREER_KEY)).xp === 525,
    { source: loaded.source, notice: loaded.notice });
});
guard('corruptKept', () => {
    const store = fakeStore({ [S.CAREER_KEY]: '{"v":1,"xp":', [S.BACKUP_KEY]: 'also bad', vibepilot_hs: '77' });
    const loaded = S.loadRecord(store);
    // a damaged primary is never backed up over a good backup
    const store2 = fakeStore({ [S.CAREER_KEY]: 'junk', [S.BACKUP_KEY]: good(800) });
    S.flushDelta(store2, { xp: 1 });
    check('corruptKept', loaded.source === 'fresh' && store.get(S.CORRUPT_KEY) === '{"v":1,"xp":' && loaded.record.xp === 0
        && loaded.record.stats.bestScore === 77 && /damaged/.test(loaded.notice)
        && JSON.parse(store2.get(S.BACKUP_KEY)).xp === 800 && JSON.parse(store2.get(S.CAREER_KEY)).xp === 801,
    { source: loaded.source });
});
// CR-01: a save from a newer format is never treated as damaged, and this client never writes over it
guard('newerSaveKept', () => {
    const v2 = JSON.stringify({ ...S.emptyRecord(), v: 2, xp: 9000, future: { a: 1 } });
    const v1 = good(500);
    // A: newer primary, older backup → read-only view of the newer save; every write path refuses
    const a = fakeStore({ [S.CAREER_KEY]: v2, [S.BACKUP_KEY]: v1 });
    const la = S.loadRecord(a);
    const flushed = S.flushDelta(a, { xp: 50, stats: { kills: { bot: 3 } } });
    const repaired = S.writePrimary(a, S.emptyRecord());
    const replaced = S.replaceRecord(a, { ...S.emptyRecord(), xp: 77 });
    const aKept = a.writes === 0 && a.get(S.CAREER_KEY) === v2 && a.get(S.BACKUP_KEY) === v1 && a.get(S.CORRUPT_KEY) === null;
    // B: both newer → still 'newer', nothing moved to CORRUPT_KEY, no fresh pilot written
    const b = fakeStore({ [S.CAREER_KEY]: v2, [S.BACKUP_KEY]: v2 });
    const lb = S.loadRecord(b);
    S.flushDelta(b, { xp: 1 });
    // C: damaged primary, newer backup → read-only, the primary isn't "repaired" over the newer backup
    const c = fakeStore({ [S.CAREER_KEY]: '{oops', [S.BACKUP_KEY]: v2 });
    const lc = S.loadRecord(c);
    S.flushDelta(c, { xp: 1 });
    // D: good v1 primary, newer backup → the primary flushes, but the newer backup is not rotated away
    const d = fakeStore({ [S.CAREER_KEY]: v1, [S.BACKUP_KEY]: v2 });
    const ld = S.flushDelta(d, { xp: 5 });
    // E: a damaged primary restored from the backup is also kept under CORRUPT_KEY
    const e = fakeStore({ [S.CAREER_KEY]: '{"v":1,"xp":', [S.BACKUP_KEY]: v1 });
    const le = S.loadRecord(e);
    const ok = la.source === 'newer' && la.record.xp === 9000 && /newer VibePilot/.test(la.notice)
        && flushed.xp === 9000 && repaired.xp === 9000 && replaced === null && aKept
        && lb.source === 'newer' && b.writes === 0 && b.get(S.CORRUPT_KEY) === null
        && lc.source === 'newer' && c.writes === 0 && c.get(S.CAREER_KEY) === '{oops'
        && ld.xp === 505 && d.get(S.BACKUP_KEY) === v2 && JSON.parse(d.get(S.CAREER_KEY)).xp === 505
        && le.source === 'backup' && e.get(S.CORRUPT_KEY) === '{"v":1,"xp":'
        && S.isNewerFormat({ v: 2 }) && !S.isNewerFormat({ v: 1 }) && !S.isNewerFormat({ v: '2' }) && !S.isNewerFormat(null);
    check('newerSaveKept', ok, { a: [la.source, a.writes, flushed.xp, replaced], b: [lb.source, b.writes], c: [lc.source, c.writes], d: ld.xp, e: le.source });
});
// WR-01: the pilot an import replaced survives later saves, and restoring it keeps the imported one in turn
guard('importKeepsPrevious', () => {
    const store = fakeStore({ [S.CAREER_KEY]: good(500) });
    const none = S.preImportRecord(store);
    S.replaceRecord(store, { ...S.emptyRecord(), xp: 50000 });
    for (let i = 0; i < 3; i++) S.flushDelta(store, { xp: 1 }); // the saves after an import rotate the backup, never the kept pilot
    const kept = S.preImportRecord(store)?.xp, backup = JSON.parse(store.get(S.BACKUP_KEY)).xp;
    const back = S.restorePreImport(store);
    const swapped = { now: JSON.parse(store.get(S.CAREER_KEY)).xp, aside: S.preImportRecord(store)?.xp };
    const again = S.restorePreImport(store)?.xp; // the undo can be undone
    // a newer-format pilot under the key is never overwritten; nothing to restore → null
    const v2 = JSON.stringify({ ...S.emptyRecord(), v: 2, xp: 7 });
    const s2 = fakeStore({ [S.CAREER_KEY]: good(10), [S.PREIMPORT_KEY]: v2 });
    S.replaceRecord(s2, { ...S.emptyRecord(), xp: 20 });
    const empty = S.restorePreImport(fakeStore({ [S.CAREER_KEY]: good(10) }));
    check('importKeepsPrevious', none === null && kept === 500 && backup === 50002 && back?.xp === 500 && swapped.now === 500
        && swapped.aside === 50003 && again === 50003 && s2.get(S.PREIMPORT_KEY) === v2 && S.preImportRecord(s2) === null && empty === null,
    { kept, backup, back: back?.xp, swapped, again });
});
guard('emptyFlushNoWrite', () => {
    const store = fakeStore({ [S.CAREER_KEY]: good(1200) });
    const before = store.get(S.CAREER_KEY), writes = store.writes;
    S.flushDelta(store, {});
    S.flushDelta(store, { xp: 0, stats: { kills: {} }, tally: {} });
    S.flushDelta(store, { bestScore: 0 });
    check('emptyFlushNoWrite', store.writes === writes && store.get(S.CAREER_KEY) === before && store.get(S.BACKUP_KEY) === null, { writes: store.writes });
});
guard('twoWritersMerge', () => {
    const store = fakeStore();
    // tab A loaded the (empty) career and earns 100; tab B earns 200 and flushes first; then A flushes
    const tabA = S.loadRecord(store).record;
    S.flushDelta(store, { xp: 200, stats: { kills: { bot: 1 } }, tally: { 'Żmij': { n: 1, at: 5 } } });
    const merged = S.flushDelta(store, { xp: 100, stats: { kills: { bot: 2 } }, tally: { 'Żmij': { n: 2, at: 3 } } });
    const stored = JSON.parse(store.get(S.CAREER_KEY));
    check('twoWritersMerge', tabA.xp === 0 && merged.xp === 300 && stored.xp === 300 && stored.stats.kills.bot === 3
        && stored.nemesis.tally['Żmij'].n === 3 && stored.nemesis.tally['Żmij'].at === 5, { xp: stored.xp });
});

// --- export / import code ---
const sample = () => S.applyDelta(S.emptyRecord(), {
    xp: 12345, bestScore: 999, stats: { sorties: 3, kills: { ace: 2 }, medals: { first_blood: 1 } },
    tally: { 'Żmij': { n: 4, at: 1700000000000 }, 'Upiór': { n: 2, at: 1700000000500 } },
});
guard('exportRoundTrip', () => {
    const rec = sample(), code = S.exportCode(rec), back = S.decodeCode(code);
    check('exportRoundTrip', typeof code === 'string' && code.startsWith('VP1.') && back.ok === true
        && JSON.stringify(back.record) === JSON.stringify(S.sanitize(rec)) && back.record.nemesis.tally['Żmij'].n === 4
        && back.record.nemesis.tally['Upiór'].n === 2, { length: code?.length });
});
guard('exportStable', () => {
    const rec = sample();
    const a = S.exportCode(rec), b = S.exportCode(JSON.parse(JSON.stringify(rec)));
    const r1 = S.decodeCode(a), r2 = S.decodeCode(` ${a.slice(0, 20)}\n${a.slice(20)} `); // whitespace from copy/paste is ignored
    check('exportStable', a === b && r1.ok && r2.ok && JSON.stringify(r1.record) === JSON.stringify(r2.record));
});
guard('importRejects', () => {
    const code = S.exportCode(sample());
    const last = code.at(-1), flipped = code.slice(0, -1) + (last === '0' ? '1' : '0');
    const cases = {
        flipped,
        prefix: 'VP2.' + code.slice(4),
        huge: codeFor(JSON.stringify({ ...S.emptyRecord(), pad: 'x'.repeat(70 * 1024) })),
        garbage: 'hello world',
        empty: '',
        notObject: codeFor('[1,2,3]'),
        badJson: codeFor('{"v":1,'),
        newer: codeFor(JSON.stringify({ ...S.emptyRecord(), v: 2 })),
        nonString: 42,
    };
    const results = Object.fromEntries(Object.entries(cases).map(([k, c]) => [k, S.decodeCode(c)]));
    const ok = Object.values(results).every(r => r && r.ok === false && typeof r.error === 'string' && r.error.length > 0 && !('record' in r));
    check('importRejects', ok, Object.fromEntries(Object.entries(results).map(([k, r]) => [k, r?.error ?? r])));
});
guard('noProtoPollution', () => {
    const attacks = [
        '{"v":1,"xp":5,"__proto__":{"polluted":1}}',
        '{"v":1,"xp":5,"stats":{"constructor":{"prototype":{"polluted":1}}}}',
        '{"v":1,"xp":5,"nemesis":{"tally":{"__proto__":{"n":3,"at":1}}}}',
        '{"v":1,"xp":5,"cosmetics":{"paint":{"toString":"x"}}}',
    ];
    const results = attacks.map(json => S.decodeCode(codeFor(json)));
    check('noProtoPollution', results.every(r => r.ok === false) && Object.prototype.polluted === undefined && ({}).polluted === undefined,
        results.map(r => r.error));
});
guard('exportOnlyRecord', () => {
    const rec = { ...sample(), settings: { volume: 1 }, vibepilot_mp_name: 'Red Ghost', callsign: 'x' };
    const code = S.exportCode(rec);
    const payload = JSON.parse(Buffer.from(code.split('.')[1], 'base64url').toString('utf8'));
    const back = S.decodeCode(code);
    const keys = JSON.stringify(Object.keys(S.emptyRecord()));
    check('exportOnlyRecord', JSON.stringify(Object.keys(payload)) === keys && back.ok && JSON.stringify(Object.keys(back.record)) === keys
        && !/settings|vibepilot_|callsign/.test(JSON.stringify(payload)), Object.keys(payload));
});

console.log(failures ? `\n${failures} career check(s) failed` : '\nall career checks passed');
process.exit(failures ? 1 : 0);
