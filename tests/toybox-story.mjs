// The Toybox's story without a browser (src/toybox/story): the road holds together, every hidden way can be reached, and everything said is in Polish.
//   node tests/toybox-story.mjs       (part of npm run test:sim)
import { createSolids } from '../src/sim/solids.js';
import { PL } from '../src/lang/pl.js';
import { PLACES as ALL } from '../src/toybox/catalog.js';
import { drawStages, everyStage } from '../src/toybox/draw.js';
import { MAPS as FIRST } from '../src/toybox/places.js';
import { STARTS } from '../src/toybox/rooms/raidMap.js'; // (its last camp: from the first one the search would be too long)
import { END_S, find, levelAt } from '../src/toybox/rooms/streamMap.js';
import { CAST } from '../src/toybox/story/cast.js';
import { LULLABY, SNAPS_AT } from '../src/toybox/story/lullaby.js';
import { MAIN, ORDER, PIECES, ROUTE, SIDES, waysOut } from '../src/toybox/story/route.js';
import { finish, go, guestsOf, reached, restart, saga } from '../src/toybox/story/save.js';
import { CHAPTERS } from '../src/toybox/story/script.js';

const PLACES = ALL.filter(p => !p.versus); // the games against Kostek are no chapters

const MOOD_NAMES = ['calm', 'glad', 'worried', 'angry', 'sad', 'shock']; // ui/portraits.js, which needs a page
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const mapOf = async id => FIRST[id] ?? Object.values(await import(`../src/toybox/rooms/${id}Map.js`)).find(m => m?.arena);

// --- The road ---
check('the story goes through every place of the Toybox once', PLACES.every(p => ROUTE[p.id]) && ORDER.length === PLACES.length, PLACES.filter(p => !ROUTE[p.id]).map(p => p.id));
const walked = []; for (let id = 'room'; id && walked.length < 40; id = ROUTE[id].next) walked.push(id);
check('the main road leads from the bedroom to Christmas Eve', walked.join() === MAIN.join() && walked.at(-1) === 'christmas', walked);
check('a side leaves its chapter by a way out there, and leads back to the road', SIDES.every(id => ROUTE[ROUTE[id].from].exits[id] && MAIN.includes(ROUTE[id].next) && ORDER.indexOf(ROUTE[id].next) > ORDER.indexOf(id)));
check('every chapter has its main way out, first in the list, and none back', ORDER.every(id => { const out = waysOut(id); return ROUTE[id].next ? out[0].main && out.filter(w => w.main).length === 1 && out.every(w => ORDER.indexOf(w.to) > ORDER.indexOf(id)) : !out.length; }));
check('every piece of the music box is found once, on the main road', Object.keys(PIECES).every(k => MAIN.filter(id => ROUTE[id].gain === k).length === 1) && SIDES.every(id => !ROUTE[id].gain));
check('eleven guests with a dish each: twelve plates with the last one', SIDES.filter(id => ROUTE[id].guest?.dish).length === 11);
const comb = Object.values(PIECES).map(p => p.note).filter(n => n !== undefined);
check('the seven teeth are the notes of the lullaby, no more and no fewer', comb.length === 7 && LULLABY.every(([midi]) => comb.includes(midi % 12)) && comb.every(n => LULLABY.some(([midi]) => midi % 12 === n)));
check('it breaks off before its end', SNAPS_AT > 8 && SNAPS_AT < LULLABY.length - 2);

// --- The script ---
const said = [];
for (const id of ORDER) {
    const ch = CHAPTERS[id], map = await mapOf(id), steps = PLACES.find(p => p.id === id).steps, all = everyStage(map), list = drawStages(map, steps, { want: ch.draw ?? [] }), keys = new Set(list.flatMap(s => [s.id, s.kind]).filter(Boolean).concat(id === 'room' ? 'lullaby' : []));
    check(`${id}: what the chapter draws is there to be drawn`, (ch.draw ?? []).every(d => all.some(s => s.id === d) && list.some(s => s.id === d)), [ch.draw, list.map(s => s.id ?? s.kind)]);
    check(`${id}: every line belongs to a stage of the chapter`, [...Object.keys(ch.why ?? {}), ...Object.keys(ch.step ?? {}), ...Object.keys(ch.before)].every(k => keys.has(k)), [Object.keys(ch.why ?? {}), Object.keys(ch.before), [...keys]]);
    check(`${id}: a riddle for every way out`, Object.keys(ROUTE[id].exits).join() === Object.keys(ch.clues).join());
    const lines = [...ch.intro, ...Object.values(ch.before).flat(), ...ch.outro];
    check(`${id}: somebody speaks, with a face for the mood`, lines.length > 2 && lines.every(([who, mood, text]) => CAST[who] && MOOD_NAMES.includes(mood) && text.length < 190), lines.filter(([who, mood, text]) => !CAST[who] || !MOOD_NAMES.includes(mood) || text.length >= 190));
    said.push(ROUTE[id].title, ...Object.values(ch.why ?? {}), ...Object.values(ch.step ?? {}), ...Object.values(ch.clues), ...lines.map(l => l[2]), ...(ROUTE[id].guest ? [ROUTE[id].guest.dish, ROUTE[id].guest.name] : []));
}
said.push(...Object.values(PIECES).map(p => p.name), ...Object.values(CAST).flatMap(c => [c.name, c.role]));
check('everything said in the story is in Polish', said.length > 250 && said.every(t => Object.hasOwn(PL, t)), said.filter(t => !Object.hasOwn(PL, t)));

// --- The ways out: in the open, and to be reached from where the player starts ---
for (const id of ORDER) {
    const map = await mapOf(id), { arena } = map, S = createSolids(arena), { max } = arena.room, edge = arena.edge, F = arena.floor, last = drawStages(map, PLACES.find(p => p.id === id).steps, { want: CHAPTERS[id].draw ?? [] }).at(-1);
    const craft = last.vehicle === undefined ? map.vehicle ?? 'jet' : last.vehicle ?? 'jet', STEP = 18, r = craft === 'heli' ? 12 : craft === 'tank' ? 13 : 9, farm = ['tractor', 'combine', 'loader', 'cyclops', 'train', 'plough', 'excavator', 'firetruck', 'ambulance', 'ballista', 'crane', 'bintruck', 'roller', 'hovercraft', 'wrecker', 'squad'].includes(craft), ground = craft === 'tank' || craft === 'boat' || farm;
    const wide = [edge ? edge.x : max[0] - 10, edge ? edge.z : max[2] - 10], top = edge ? F + edge.top : max[1] - 12;
    const free = (x, y, z) => Math.abs(x) <= wide[0] && Math.abs(z) <= wide[1] && y < top && (craft === 'boat' ? find(x, z).e < -20 : y > F + 8 && S.hit(x, y, z, r, 0) === 0);
    const start = (craft === 'boat' ? map.starts.at(-1) : id === 'raid' ? STARTS[2][0] : map.starts[0]), y0 = craft === 'tank' || farm ? F + 16 : start[1], seen = new Set(), key = (i, j, k) => `${i},${j},${k}`, queue = [[0, 0, 0]], left = new Map(waysOut(id).map(w => [w.to, w]));
    seen.add(key(0, 0, 0));
    for (let n = 0; n < queue.length && left.size && n < 900000; n++) {
        const [i, j, k] = queue[n], x = start[0] + i * STEP, y = y0 + j * STEP, z = start[2] + k * STEP;
        for (const [to, w] of left) if (Math.hypot(x - w.at[0], ground ? 0 : y - F - w.at[1], z - w.at[2]) < w.r - 2) left.delete(to);
        for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], ...(ground ? [] : [[0, 1, 0], [0, -1, 0]])]) {
            const q = key(i + a, j + b, k + c); if (seen.has(q)) continue; seen.add(q);
            if (free(x + a * STEP, y + b * STEP, z + c * STEP)) queue.push([i + a, j + b, k + c]);
        }
    }
    check(`${id}: every hidden way can be reached (${craft})`, !left.size, [...left.keys()]);
    const near = waysOut(id).filter(w => map.starts.some(s => Math.hypot(s[0] - w.at[0], s[1] - F - w.at[1], s[2] - w.at[2]) < w.r + 60));
    check(`${id}: nobody begins in one`, !near.length, near.map(w => w.to));
}
{ const { at, r } = ROUTE.stream.exits.lake; check('stream: the way out lies on the water', Math.abs(at[1] - levelAt(END_S, { gate: 1, dam: 1, rise: 0, surge: 0 })) < r / 2 && find(at[0], at[2]).e < 0, levelAt(END_S, { gate: 1, dam: 1, rise: 0, surge: 0 })); }

// --- What is kept ---
restart();
check('it begins in the bedroom, with nothing found', saga().at === 'room' && reached().join() === 'room' && guestsOf().length === 0);
finish('room');
check('a boss beaten opens the next chapter of the road, and only that', reached().join() === 'room,rug' && saga().at === 'rug', reached());
go('aquarium');
check('a side found stays open, and is where one goes on', reached().join() === 'room,aquarium,rug' && saga().at === 'aquarium', reached());
finish('aquarium');
check('who was put to sleep there comes to supper', guestsOf().join() === 'aquarium' && saga().at === 'rug', [guestsOf(), saga().at]);
for (const id of MAIN) finish(id);
check('at the end the story is over, and every chapter of the road stays open', saga().ended && MAIN.every(id => reached().includes(id)));
restart();

console.log(failures ? `\n${failures} failure(s)` : '\nAll good');
process.exit(failures ? 1 : 0);
