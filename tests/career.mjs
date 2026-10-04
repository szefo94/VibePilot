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
    const afterDeath = kill(t, 'p1', 25000 + 200);
    check('medalDouble', one.length === 0 && JSON.stringify(two) === '["double_kill"]' && slow.length === 0 && late.length === 0 && afterDeath.length === 0
        && JSON.stringify(t.awards().p1) === '[["double_kill",1]]', { one, two, slow, late, afterDeath });
});
guard('medalBotsGetNone', () => {
    const t = M.createMedalTracker();
    const bot = [kill(t, 'b:Żmij', 100), kill(t, 'b:Żmij', 200), kill(t, 'b:Żmij', 300, { victimTier: 'hard', weapon: 'missile' })];
    const self = kill(t, 'p1', 400, { victim: 'p1' }), none = kill(t, null, 500);
    const human = kill(t, 'p2', 600); // first blood is still there for the first pilot's kill
    check('medalBotsGetNone', bot.every(a => a.length === 0) && self.length === 0 && none.length === 0
        && JSON.stringify(human) === '["first_blood"]' && JSON.stringify(Object.keys(t.awards())) === '["p2"]', { bot, human, aw: t.awards() });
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
