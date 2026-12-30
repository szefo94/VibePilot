// The rules of a hardmode boss fight as numbers (src/sim/duel.js), the scripts of all bosses and the records, without a browser.
//   node tests/duel.mjs       (part of npm run test:sim)
import { DUEL, FEATS, POISE, ballHits, bandHits, createPoise, factor, featAt, lanceHits, lockFor, needs, reach, script } from '../src/sim/duel.js';
import { FEATS_OF, TOUGH } from '../src/toybox/duelPlaces.js';
import { DUELS } from '../src/toybox/duels.js';
import { drawStages } from '../src/toybox/draw.js';
import { HARD_PACE, PACE, between, setPace } from '../src/sim/bossPace.js';
const kept = {}; globalThis.localStorage = { getItem: k => kept[k] ?? null, setItem(k, v) { kept[k] = String(v); }, removeItem(k) { delete kept[k]; } };
const { PLACES, bestOf, resultId, saveResult, totalStars } = await import('../src/toybox/catalog.js'), { MAPS } = await import('../src/toybox/places.js');

let failures = 0; const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
/** So many frames of a rotation: `every` frames a quick shot (0: none), at `heavies` a missile. → the frame he staggered at, or null */
function fight(frames, every, heavies = []) {
    const p = createPoise();
    for (let t = 0; t < frames; t++) { p.step(1); if (every && t % every === 0 && p.quick()) return t; if (heavies.includes(t) && p.heavy()) return t; }
    return null;
}
const at = (n, step) => Array.from({ length: n }, (_, i) => (i + 1) * step);

// --- Poise: a rotation does it, one weapon alone hardly ---
const both = fight(3000, 6, at(12, 170)), gun = fight(3000, 6), missiles = fight(3000, 0, at(12, 170));
check('gun and missile in turn stagger him within ten seconds', both !== null && both <= 600, { both });
check('either alone takes twice as long', (gun ?? 3000) > 2 * both && (missiles ?? 3000) > 2 * both, { both, gun, missiles });
check('a cannon with one shot a second cracks him as well as a machine gun', (() => { const a = createPoise(), b = createPoise(); for (let t = 0; t < 120; t++) { a.step(1); b.step(1); if (t % 6 === 0) a.quick(); if (t % 60 === 0) b.quick(); } return b.cracks > a.cracks * 0.5; })());
const parry = createPoise(); parry.step(1); parry.cracks = DUEL.parry;
check('a heavy hit on good cracks while a blow is locked is a parry', !createPoise().heavy(true) && parry.heavy(true));
const tired = createPoise(); tired.step(1); tired.heavy(); const was = tired.left; for (let t = 0; t < POISE.calm + 600; t++) tired.step(1);
check('left alone he finds his balance again', tired.left > was);
check('what gets through: little on his guard, much when he is open', factor('rest') === DUEL.hold && factor('blow') < 1 && factor('winded') > 1 && factor('stagger') > factor('winded'));

// --- Blows: a dodge that begins with the flash gets out of it, at any speed ---
const speeds = [0.35, 0.5, 0.7, 1, 1.4];
check('a lance can be dodged from the flash on, with time to react', speeds.every(v => reach(v, lockFor(v) - 8) > needs(6.5)), speeds.map(v => [v, reach(v, lockFor(v) - 8), needs(6.5)]));
const o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 1 };
check('a lance strikes what is on its line, and not behind him or beside it', lanceHits(o, d, 300, 8, { x: 5, y: 5, z: 200 }) && !lanceHits(o, d, 300, 8, { x: 14, y: 0, z: 200 }) && !lanceHits(o, d, 300, 8, { x: 0, y: 0, z: -20 }));
check('a wave passes under who climbs, and through its gap', bandHits(o, 98, 104, 15, null, 0, { x: 100, y: 0, z: 0 }) && !bandHits(o, 98, 104, 15, null, 0, { x: 100, y: 25, z: 0 }) && !bandHits(o, 98, 104, 15, Math.PI / 2, 0.3, { x: 100, y: 0, z: 0 }) && bandHits(o, 98, 104, 15, 0, 0.3, { x: 100, y: 0, z: 0 }));
check('a ball ends where it is drawn', ballHits(o, 20, { x: 24, y: 0, z: 0 }) && !ballHits(o, 20, { x: 26, y: 0, z: 0 }));

// --- Every boss has a script of his own ---
const odd = []; for (const [kind, { script: phases }] of Object.entries(DUELS)) { try { if (phases.length < 3 || !phases.every(p => script(p).every(c => c.length))) odd.push(kind); } catch (e) { odd.push(`${kind}: ${e.message}`); } }
check('every script can be read, one for each of three phases or more', !odd.length, odd);
check('no two bosses strike alike', new Set(Object.values(DUELS).map(p => p.script.join('/'))).size === Object.keys(DUELS).length);
check('nobody holds a blow back in his very first combo, except those who are known for it', Object.values(DUELS).filter(p => p.script[0].split('|')[0].includes('~')).length < 10);

// --- What he does with his room ---
const places = Object.fromEntries(await Promise.all(PLACES.map(async p => [p.id, MAPS[p.id] ?? Object.values(await import(new URL(`../src/toybox/rooms/${p.id}Map.js`, import.meta.url)).catch(() => ({}))).find(v => v?.arena)])));
const lost = [], seenKinds = new Set();
for (const map of Object.values(places)) for (const s of map?.stages.flatMap(e => e.from ?? e.extra ?? [e]) ?? []) {
    const kind = (s.boss ?? s.captain)?.kind, ids = map.arena.solids.map(q => q.id ?? ''); if (!FEATS_OF[kind]) continue; seenKinds.add(kind);
    for (const q of FEATS_OF[kind]) { for (const id of [...(q.at ?? []), ...(q.behind ?? [])]) if (typeof id === 'string' && !ids.includes(id)) lost.push(`${kind}: ${id}`); for (const by of [q.near, q.nearBehind]) if (by && ids.filter(id => id.startsWith(by[0])).length < by[1]) lost.push(`${kind}: ${by[0]} × ${by[1]}`); }
}
check('every thing a boss uses stands in his room', !lost.length && seenKinds.size === Object.keys(FEATS_OF).length, { lost, missing: Object.keys(FEATS_OF).filter(k => !seenKinds.has(k)) });
check('every boss with a duel does two different things with his room, and says what to do', Object.keys(DUELS).every(k => FEATS_OF[k]?.length === 2 && FEATS_OF[k][0].kind !== FEATS_OF[k][1].kind && FEATS_OF[k].every(q => FEATS[q.kind] && q.say)));
check('no two bosses say the same', new Set(Object.values(FEATS_OF).flat().map(q => q.say)).size === 2 * Object.keys(FEATS_OF).length);
check('a boss is stronger than usual, but not without end', Object.entries(TOUGH).every(([k, n]) => DUELS[k] && n > 1 && n <= 4));
check('his first feat is learnt first, his second next, then they take turns', featAt(0, 0) === 0 && featAt(0, 1) === 0 && featAt(1, 0) === 1 && featAt(1, 1) === 0 && featAt(2, 0) === 1);

// --- The draw, the pace and the records ---
const map = { stages: [{ kind: 'task', points: 50, target: 60 }, { from: [{ id: 'cat', kind: 'boss', boss: { kind: 'cat' }, points: 50, target: 100 }, { id: 'jack', kind: 'boss', boss: { kind: 'jack' }, points: 50, target: 100 }] }] };
const boss = o => drawStages(map, ['a', 'b'], o)[1];
check('hardmode draws a boss with a duel, and gives the fight more time', Array.from({ length: 30 }, () => boss({ hard: true })).every(s => s.id === 'jack' && s.target === 260) && boss({ want: 'classic' }).target === 100 && boss({ hard: true, want: ['cat'] }).id === 'cat');
setPace(HARD_PACE); const quick = between(60); setPace(PACE);
check('his small attacks come a little quicker in hardmode', quick < between(60) && quick >= 80);
const place = PLACES[0], hard = resultId(place, 0, true);
saveResult(place.id, { stars: 1, points: 40, seconds: 200, toys: 0 }); saveResult(hard, { stars: 2, points: 70, seconds: 300, toys: 1 });
check('hardmode has a record of its own; winning there counts for the normal stars too, once', bestOf(hard).points === 70 && bestOf(place.id).stars === 2 && totalStars() === 2);
saveResult(place.id, { stars: 3, points: 95, seconds: 100, toys: 0 });
check('a normal flight leaves the hardmode record alone', bestOf(hard).stars === 2 && bestOf(place.id).points === 95);
console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
