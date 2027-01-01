// The Polish version without a browser (src/core/i18n.js, src/lang): nothing the game says through tr() is left in English, and
// the dictionary's templates take the values they are given.
//   node tests/i18n.mjs       (part of npm run test:sim)
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fromEnglish, inEnglish, localize, setLanguage, tr } from '../src/core/i18n.js';
import { count, plural } from '../src/lang/plural.js';
import { KIDS } from '../src/lang/kids.js';
import { PL } from '../src/lang/pl.js';
import { ARCS } from '../src/game/questData.js';
import { ALT, POOLS } from '../src/toybox/pools.js';
import { BRIEFS } from '../src/toybox/briefs.js';
import { PLACES } from '../src/toybox/catalog.js';
import { craftName } from '../src/ui/craftIcons.js';
import { COSMETICS, MEDALS, RANKS } from '../src/career/catalog.js';
import { GARAGE } from '../src/career/garage.js';
import { MODES, TEAMS } from '../src/net/protocol.js';
import { keyTable } from '../src/controls/prompts.js';

const acorn = createRequire(createRequire(import.meta.url).resolve('eslint'))('acorn');
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const missing = keys => [...new Set(keys)].filter(k => /\p{L}{2}/u.test(k) && !Object.hasOwn(PL, k) && !Object.hasOwn(PL, k.trim()));

// Every tr`…` and tr('…') of the source
const used = [];
for (const file of readdirSync(new URL('../src', import.meta.url), { recursive: true }).filter(f => f.endsWith('.js') && !/^(lang|core[\\/]i18n)/.test(f))) {
    (function walk(n) {
        if (!n || typeof n !== 'object') return;
        if (Array.isArray(n)) { n.forEach(walk); return; }
        if (n.type === 'TaggedTemplateExpression' && n.tag.name === 'tr') used.push(n.quasi.quasis.map(q => q.value.cooked).reduce((out, s, i) => `${out}{${i - 1}}${s}`));
        if (n.type === 'CallExpression' && n.callee.name === 'tr') {
            const a = n.arguments[0];
            for (const v of a.type === 'ConditionalExpression' ? [a.consequent, a.alternate] : [a]) if (v.type === 'Literal') used.push(v.value);
        }
        for (const key in n) walk(n[key]);
    })(acorn.parse(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }));
}
check('the source has texts to translate', used.length > 300, used.length);
check('every text shown through tr() has a Polish form', !missing(used).length, missing(used));

// Texts that live in data and go through tr() where they are shown
const PROSE = new Set(['name', 'title', 'item', 'text', 'say', 'role', 'intro', 'brief', 'done', 'outro']);
const prose = [];
(function walk(v, key) {
    if (typeof v === 'string') { if (/ /.test(v) || (PROSE.has(key) && !/^[a-z]+$/.test(v))) prose.push(v); } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, Array.isArray(v) ? key : k);
})(ARCS);
const NAMES = new Set(['GORGAZON', 'KRAKOTH', 'MAGMAROK', 'TITAN-9', 'VYRMATHRAX', 'PYRRHAX']); // the same in both languages
check('the whole story is in Polish', prose.length > 150 && !missing(prose).filter(k => !NAMES.has(k)).length, missing(prose));
check('the Toybox menu is in Polish', !missing(PLACES.flatMap(p => [p.name, p.hint, ...p.steps])).length, missing(PLACES.flatMap(p => [p.name, p.hint, ...p.steps])));
const briefs = Object.values(BRIEFS).flatMap(b => [b.about, b.foe, ...b.rides.map(craftName)]), modes = [];
(function walk(n) { // the modes of the start menu: every text handed to mode(…) and online(…)
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (n.type === 'CallExpression' && ['mode', 'online'].includes(n.callee.name)) modes.push(...n.arguments.slice(1).filter(a => a.type === 'Literal').map(a => a.value));
    for (const k in n) walk(n[k]);
})(acorn.parse(readFileSync(new URL('../src/ui/startFlow.js', import.meta.url), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }));
check('what the start menu says about the missions is in Polish', briefs.length > 70 && modes.length > 40 && !missing([...briefs, ...modes, 'Goal', 'Against', 'You are in', 'Best']).length, missing([...briefs, ...modes, 'Goal', 'Against', 'You are in', 'Best']));
// What may be drawn (toybox/pools.js), and the files whose texts all go through tr() where they are shown
const drawn = [], FILES = ['rooms/cuePlace', 'rooms/billiardsMap', 'rooms/snookerMap', 'rooms/cueTexts', 'rooms/cuePlay', 'rooms/cuePanel', 'rooms/hockeyMap', 'rooms/hockeyPlay', 'rooms/hockeyPanel', 'rooms/roztoczeMap', 'rooms/roztocze', 'rooms/roztoczePlay', '../player/vehicles/cyclops', 'rooms/wheatMap', 'rooms/wheat', 'rooms/wheatPlay', 'rooms/wheatNoon', 'rooms/desertMap', 'rooms/desert', 'rooms/desertFennec', 'rooms/desertPlay', '../player/vehicles/hovercraft', 'rooms/pondMap', 'rooms/pond', 'rooms/pondPlay', 'rooms/pondPike', '../player/vehicles/roller', 'rooms/pastryMap', 'rooms/pastry', 'rooms/pastryPlay', 'rooms/pastryZakwas', '../player/vehicles/wrecker', 'rooms/blocksMap', 'rooms/blocks', 'rooms/blocksPlay', 'rooms/blocksScraper', '../player/vehicles/bintruck', 'rooms/yardMap', 'rooms/yard', 'rooms/yardPlay', 'rooms/yardSack', '../player/vehicles/squad', 'rooms/birthdayMap', 'rooms/birthday', 'rooms/birthdayPlay', 'rooms/birthdayMarshal', '../player/vehicles/crane', 'rooms/scrapMap', 'rooms/scrap', 'rooms/scrapPlay', 'rooms/scrapKlamot', '../player/vehicles/firetruck', 'rooms/campMap', 'rooms/camp', 'rooms/campPlay', 'rooms/campBonfiend', '../player/vehicles/ballista', 'rooms/hillfortMap', 'rooms/hillfort', 'rooms/hillfortPlay', 'rooms/hillfortGreat', '../player/vehicles/ambulance', 'rooms/clinicMap', 'rooms/clinic', 'rooms/clinicPlay', 'rooms/clinicFever', '../player/vehicles/excavator', 'rooms/fossilMap', 'rooms/fossil', 'rooms/fossilPlay', 'rooms/fossilSaur', '../player/vehicles/farm', '../player/vehicles/train', '../player/vehicles/plough', 'rooms/snowMap', 'rooms/snow', 'rooms/snowPlay', 'rooms/snowDrift', 'rooms/railwayMap', 'rooms/railway', 'rooms/railPlay', 'rooms/railLate', 'rooms/fieldMap', 'rooms/field', 'rooms/fieldPlay', 'rooms/fieldTurnip', 'tasks', 'rivals', 'rooms/kitchenToaster', 'rooms/classroomStapler', 'rooms/toyshop', 'rooms/toyshopPlay', 'rooms/toyshopMap', 'rooms/belfryMap', 'rooms/belfry', 'rooms/belfryPlay', 'rooms/stream', 'rooms/streamPlay', 'rooms/streamTasks', 'rooms/streamBoss', 'rooms/whitebellMap', 'rooms/whitebell', 'rooms/whitebellPlay', 'rooms/raidMap', 'rooms/raid', 'rooms/raidPlay', 'rooms/raidBosses', 'rooms/raidTalk', 'rooms/christmasDancer', 'story/prologue', 'story/index'], SHOWN = new Set(['name', 'title', 'sub', 'note', 'step', 'why', 'where', 'what', 'thing', 'label']);
for (const s of [...Object.values(POOLS).flat(), ...Object.values(ALT).flatMap(a => Object.values(a))]) drawn.push(s.step, s.why, s.name ?? '', ...(s.kind === 'tidy' ? [s.what, s.where] : []));
for (const file of FILES) (function walk(n, key) {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(x => walk(x, key)); return; }
    if (n.type === 'ImportDeclaration') return;
    if (n.type === 'Literal' && typeof n.value === 'string' && ((/\p{L}{2,} /u.test(n.value) && !/^(throttle|yaw|roll|pitch)/.test(n.value)) || key === 'label' || (SHOWN.has(key) && !/^[a-z]+$/.test(n.value)))) drawn.push(n.value);
    if (n.type === 'Property') { walk(n.value, n.key.name); return; }
    for (const k in n) walk(n[k], key);
})(acorn.parse(readFileSync(new URL(`../src/toybox/${file}.js`, import.meta.url), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }));
check('the tasks and bosses that may be drawn are in Polish', drawn.length > 150 && !missing(drawn).length, missing(drawn));
const career = [...RANKS.map(r => r.name), ...MEDALS.flatMap(m => [m.name, m.desc]), ...Object.values(COSMETICS).flat().map(c => c.name), ...GARAGE.flatMap(m => [craftName(m.id), ...m.extras.map(e => e.name)]), 'Islands and Toybox', 'Toybox: armed', 'Toybox: toy craft', 'Toybox: machines', 'Extra', 'None'];
check('ranks, medals and looks are in Polish', !missing(career).length, missing(career));
check('modes and teams are in Polish', !missing([...Object.values(MODES).map(m => m.label), ...TEAMS.map(t => t.name)]).length);
const rows = [true, false].flatMap(arcade => [true, false].flatMap(mouseSteering => keyTable({ arcade, mouseSteering }).map(([, what]) => what)));
check('the list of all keys is in Polish', rows.length > 60 && !missing(rows).length, missing(rows));
const holes = t => [...new Set(t.match(/\{\d+\}/g) ?? [])].sort().join();
const wrong = Object.entries(PL).filter(([en, pl]) => typeof pl === 'string' && [...pl.matchAll(/\{\d+\}/g)].some(m => !en.includes(m[0]))).map(([en]) => en);
check('no Polish text asks for a value it does not get', !wrong.length, wrong);
const dropped = Object.entries(PL).filter(([en, pl]) => typeof pl === 'string' && holes(en) !== holes(pl)).map(([en]) => en);
check('the only value a text drops is an English ending or a singular', dropped.every(k => /\w\{\d\}|\{0\} (points|times)|\{0\} WIN/.test(k)), dropped);

// "Press [bomb]": the names that controls/keyNames.js puts in when the text is shown
const keysOf = t => [...new Set(t.match(/\[[a-z]+\]/g) ?? [])].sort().join(), known = t => /^(\[(fire|missile|bomb|flares)\],?)*$/.test(keysOf(t));
const keyed = Object.entries(PL).filter(([en, pl]) => typeof pl === 'string' && (keysOf(en) || keysOf(pl)));
check('a text that names a key names the same one in Polish, and one there is', keyed.length > 50 && keyed.every(([en, pl]) => keysOf(en) === keysOf(pl) && known(en)), keyed.filter(([en, pl]) => keysOf(en) !== keysOf(pl) || !known(en)));
check('and so do the plain words', Object.values(KIDS).every(known), Object.values(KIDS).filter(t => !known(t)));

// The plain words for children (lang/kids.js)
const plain = Object.entries(KIDS), long = plain.filter(([, pl]) => pl.split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length > 11).map(([, pl]) => pl);
check('the plain words are for texts that exist, and with their values', !plain.some(([en]) => !Object.hasOwn(PL, en)) && plain.every(([en, pl]) => holes(en) === holes(pl) || en.startsWith('Phase {0}')), plain.filter(([en]) => !Object.hasOwn(PL, en)).map(([en]) => en));
check('and they are short', !long.length, long);
const unsaid = PLACES.filter(p => !Object.hasOwn(KIDS, BRIEFS[p.id].about)).map(p => p.id);
check('every place has a plain sentence in the menu', !unsaid.length, unsaid);

// Plurals and values
check('plurals: 1, 2–4, 5 and more, and the teens', [0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 112].map(n => plural(n, 'a', 'b', 'c')).join('') === 'cabbccccc' + 'bcc', [0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 112].map(n => plural(n, 'a', 'b', 'c')).join(''));
check('plurals: a number already written out', count('1 234', 'punkt', 'punkty', 'punktów') === '1 234 punkty');
const [n, base] = [3, 'Airbase Alpha'];
check('English is the text itself', tr`◆ ${base} ELIMINATED  +${n} XP` === '◆ Airbase Alpha ELIMINATED  +3 XP');
setLanguage('pl');
const shown = tr`◆ ${base} ELIMINATED  +${n} XP`;
check('Polish translates the values too', shown === '◆ Lotnisko Alfa — ZNISZCZONO  +3 XP', shown);
check('a key is not a compass point', tr`${'E'} throttle`.startsWith('E '));
check('what has no translation stays as it is', tr('No such text') === 'No such text' && tr(null) === null);
// Between players: out in English, in by its template
check('a notification travels in English', inEnglish(shown) === '◆ Airbase Alpha ELIMINATED  +3 XP', inEnglish(shown));
check('and is shown in Polish', fromEnglish('◆ Airbase Alpha ELIMINATED  +3 XP') === shown, fromEnglish('◆ Airbase Alpha ELIMINATED  +3 XP'));
check('a text of no template is left alone', fromEnglish('gg <b>wp</b> {0}') === 'gg <b>wp</b> {0}');
setLanguage('en');
check('and back', tr('Main menu') === 'Main menu' && typeof localize === 'function');

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
