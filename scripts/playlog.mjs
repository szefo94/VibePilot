// Recordings of flights (src/playlog/record.js).
//
// 1. For the local server (serve.mjs): keeps them in playlog/, one file for a flight, JSON lines. The folder is not in git.
//      GET  /playlog    { "keeps": "flights", "version": the commit that is played }
//      POST /playlog    { id, place, text } → the piece is added to that flight's file
// 2. As a program: how was it played?
//      npm run playlog                       everything in playlog/
//      npm run playlog -- <file> …           those files (also the one that Settings → Save the recordings gives)
//      --json   the metrics of every flight (src/playlog/metrics.js)      --flights   a line for every flight, not for every place
import { appendFile, mkdir, readFile, readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ID, cleanText, flightsIn } from '../src/playlog/format.js';
import { metrics, pool } from '../src/playlog/metrics.js';
import { answerDesk, stamp } from './desk.mjs';
import { version } from './feedback.mjs';

const BODY_MAX = 5e6, FILE_MAX = 40e6, KEPT_MAX = 2000;

async function keep(raw, dir) {
    if (typeof raw?.id !== 'string' || !ID.test(raw.id) || typeof raw.text !== 'string') return [400, { error: 'no flight' }];
    const text = cleanText(raw.text);
    if (!text) return [400, { error: 'no events' }];
    await mkdir(dir, { recursive: true });
    const files = (await readdir(dir)).filter(f => f.endsWith('.jsonl'));
    let file = files.find(f => f.endsWith(`_${raw.id}.jsonl`));
    if (!file) {
        if (files.length >= KEPT_MAX) return [507, { error: 'the folder is full' }];
        const [day, hour] = stamp(), place = String(raw.place ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'game';
        file = `${day}_${hour.join('-')}_${place}_${raw.id}.jsonl`;
    } else if ((await stat(join(dir, file))).size + text.length > FILE_MAX) return [507, { error: 'the flight is too long' }];
    await appendFile(join(dir, file), text);
    return [201, { file }];
}
let last = Promise.resolve(); // one after another: two pieces of a new flight at once would make two files
/** Answer a request to /playlog; flights go to `dir`. */
export const playlogDesk = (req, res, dir) => answerDesk(req, res, { name: 'playlog', says: async () => ({ keeps: 'flights', version: await version() }), max: BODY_MAX, keep: raw => (last = last.catch(() => {}).then(() => keep(raw, dir))) });

const cell = v => (v === null || v === undefined ? '–' : String(v)), clock = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
async function report(args) {
    const flags = new Set(args.filter(a => a.startsWith('--'))), dir = fileURLToPath(new URL('../playlog', import.meta.url)); let files = args.filter(a => !a.startsWith('--'));
    if (!files.length) files = (await readdir(dir).catch(() => [])).filter(f => f.endsWith('.jsonl')).sort().map(f => join(dir, f));
    const flights = []; for (const f of files) flights.push(...flightsIn(await readFile(f, 'utf8')).map(metrics));
    if (flags.has('--json')) { console.log(JSON.stringify(flights, null, 1)); return; }
    if (!flights.length) { console.log('No recordings. Play with npm run serve, or give the file saved in Settings → Game.'); return; }
    const rows = (flags.has('--flights') ? flights.flatMap(m => pool([m])) : pool(flights)).map(g => ({
        place: g.place + (g.hard ? ' (hard)' : ''), who: g.who || '–', input: g.input, 'done': `${g.done}/${g.flights}`, '★': g.stars, time: clock(g.seconds), APM: g.apm, keys: g.keys, 'dodge ms': cell(g.dodgeMs), spread: g.dodgeSpread?.join('–') ?? '–', 'blows hit': g.blows ? `${g.struck}/${g.blows}` : '–',
        'turn ms': cell(g.turnMs), 'find ms': cell(g.findMs), 'hits a round': cell(g.accuracy), 'hurt/min': g.hitsPerMin, crashes: g.downs, lost: g.lost,
    }));
    const heads = Object.keys(rows[0]), wide = heads.map(h => Math.max(h.length, ...rows.map(r => String(r[h]).length)));
    for (const r of [Object.fromEntries(heads.map(h => [h, h])), ...rows]) console.log(heads.map((h, i) => String(r[h]).padEnd(wide[i])).join('  ').trimEnd());
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await report(process.argv.slice(2));
