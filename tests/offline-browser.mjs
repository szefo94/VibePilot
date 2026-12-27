// Playing without a network (sw.js, src/ui/offline.js) in a browser: the copy is made, the islands and every Toybox place open with
// the server gone, a merge is seen at the next opening, and a download broken off never replaces a whole copy.
// Run with `npm run test:offline`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
// The host here behaves like GitHub Pages: an ETag and a Last-Modified that change for every file at each deploy.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { PLACES } from '../src/toybox/catalog.js';

const PORT = Number(process.env.TEST_PORT ?? 8867), BASE = `http://localhost:${PORT}/VibePilot/`, ROOT = new URL('../', import.meta.url);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css', json: 'application/json', png: 'image/png', woff2: 'font/woff2' };
const host = { deploy: Date.parse('2026-01-01T10:00:00Z'), title: 'Vibe Pilot', down: false, slow: false, broken: null, stale: null, asked: [] };
const server = createServer(async (req, res) => {
    const url = new URL(req.url, BASE), name = url.pathname.slice('/VibePilot/'.length) || 'index.html';
    if (host.down) { req.socket.destroy(); return; }
    if (host.slow) return; // never answers
    host.asked.push(name);
    try {
        if (name === host.broken) throw new Error('broken');
        let body = await readFile(new URL(name, ROOT));
        if (name === 'index.html') body = String(body).replace('<title>Vibe Pilot</title>', `<title>${host.title}</title>`);
        const written = host.deploy - (name === host.stale && !url.search ? 3600e3 : 0), etag = `W/"${(written / 1000).toString(16)}-${body.length.toString(16)}"`;
        const head = { ETag: etag, 'Last-Modified': new Date(written).toUTCString(), 'Cache-Control': 'max-age=600', 'Content-Type': TYPES[name.split('.').pop()] ?? 'text/plain' };
        if (req.headers['if-none-match'] === etag) { res.writeHead(304, head).end(); return; }
        res.writeHead(200, head).end(body);
    } catch { res.writeHead(name === host.broken ? 500 : 404).end(); }
});
await new Promise(r => server.listen(PORT, r));
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

const context = await browser.newContext({ viewport: { width: 1000, height: 640 } }), errors = [];
await context.addInitScript(() => { if (!localStorage.getItem('vibepilot_settings')) localStorage.setItem('vibepilot_settings', JSON.stringify({ language: 'en', graphics: 'low', muted: true })); });
// The web fonts come from a stand-in, so that the test needs no network of its own
const FONT = 'https://fonts.gstatic.com/s/test/v1/latin.woff2';
let fontsUp = true;
await context.route(/fonts\.(googleapis|gstatic)\.com/, r => (!fontsUp ? r.abort() : r.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, ...(r.request().url().includes('css2') ? { contentType: 'text/css', body: `/* cyrillic */\n@font-face { src: url(https://fonts.gstatic.com/s/test/v1/cyrillic.woff2) }\n/* latin */\n@font-face { src: url(${FONT}) }` } : { contentType: 'font/woff2', body: 'x' }) })));
const page = await context.newPage();
page.on('pageerror', e => errors.push(e.message));
const note = () => page.evaluate(() => { const el = document.querySelector('[data-offline="menu"]'); return el.hidden ? null : el.textContent; });
const says = (words, timeout = 90000) => page.waitForFunction(w => { const el = document.querySelector('[data-offline="menu"]'); return !el.hidden && el.textContent.startsWith(w); }, words, { timeout }).then(() => true, () => false);
const copies = () => page.evaluate(async () => Object.fromEntries(await Promise.all((await caches.keys()).map(async n => [n, (await (await caches.open(n)).keys()).length]))));
const flying = (at = page) => at.waitForFunction(async () => (await import('/VibePilot/src/state.js')).state._gameElapsed > 5, null, { timeout: 60000, polling: 250 }).then(() => true, () => false);
const list = JSON.parse(await readFile(new URL('offline-files.json', ROOT), 'utf8'));

await page.goto(BASE); await page.waitForTimeout(4500);
check('on this computer nothing is registered unless asked for', await page.evaluate(async () => !(await navigator.serviceWorker.getRegistration())) && await note() === null);

// A download broken off, then going on
host.broken = 'src/toybox/rooms/pond.js';
await page.goto(`${BASE}?offline`);
await page.waitForFunction(() => document.querySelector('[data-offline="settings"]').textContent.startsWith('Not saved'), null, { timeout: 90000 });
const half = Object.values(await copies())[0];
check('a download that fails is not called ready', half > 0 && await note() === null, half);
host.broken = null; host.asked = [];
check('it goes on by itself and says when it is done', await says('Ready to play offline'), await note());
check('from where it stopped', !Object.keys(await copies()).some(n => n.includes('undefined')) && host.asked.length < list.files.length - half + 10, { asked: host.asked.length, had: half });
const first = await copies(), files = Object.entries(first).find(([n]) => n.startsWith('vibepilot-game-'))[1];
check('every file is in the copy', files === list.files.length + 1, files); // and the mark that it is whole
check('and the latin web fonts', await page.evaluate(async f => !!(await caches.match(f)) && !(await caches.match(f.replace('latin', 'cyrillic'))), FONT));

// The same version: the copy serves, the network only says which version it is
host.asked = [];
await page.goto(`${BASE}?offline&autostart&seed=5`); check('the same version plays', await flying());
check('and downloads nothing again', host.asked.every(n => ['index.html', 'sw.js', 'feedback'].includes(n)), [...new Set(host.asked)]);

// No network at all
host.down = true; fontsUp = false;
await page.goto(`${BASE}?offline`); check('without a network the menu opens and says so', await says('No network'), await note());
await page.click('[data-action="map-kind"][data-value="toybox"]'); await page.click('.entry-list [data-value="attic"]'); await page.click('[data-action="start"]');
await page.waitForURL(/toybox=attic/); check('a Toybox mission starts from the menu', await flying(), page.url());
await page.reload(); check('and after a reload', await flying());
await page.goto(`${BASE}index.html?autostart&seed=5`); check('the islands fly', await flying());
const stuck = [];
const places = process.argv.includes('--quick') ? ['pond'] : PLACES.map(p => p.id); // --quick: one place stands for all
await Promise.all(Array.from({ length: 3 }, async () => {
    const tab = await context.newPage(); tab.on('pageerror', e => errors.push(e.message));
    for (let id; (id = places.pop());) { await tab.goto(`${BASE}?toybox=${id}&autostart&seed=5`); if (!(await flying(tab))) stuck.push(id); }
    await tab.close();
}));
check(`all ${PLACES.length} Toybox places fly`, !stuck.length, stuck);
await page.goto(`${BASE}?toybox=rug&story&autostart`); check('a chapter of the story flies', await flying());

// A network that does not answer (a train, a hotel)
host.down = false; host.slow = true;
const t0 = Date.now();
await page.goto(`${BASE}?offline&autostart&seed=5`); check('a dead network holds the page up for seconds only', await flying() && Date.now() - t0 < 30000, Date.now() - t0);
host.slow = false;

// A merge: seen at the first opening, and the copy follows
host.deploy += 86400e3; host.title = 'Vibe Pilot 2'; host.stale = 'src/config.js'; host.asked = [];
await page.goto(`${BASE}?offline`);
check('a new version shows at the first opening', await page.title() === 'Vibe Pilot 2', await page.title());
const until = Date.now() + 90000;
let names = []; while (Date.now() < until && !(names = Object.keys(await copies()).filter(n => n.startsWith('vibepilot-game-'))).every(n => !(n in first))) await page.waitForTimeout(300);
check('the new copy replaces the old one', names.length === 1 && !(names[0] in first), names);
check('a file the way there still had old was asked for again', host.asked.filter(n => n === 'src/config.js').length >= 2);
host.down = true;
await page.goto(`${BASE}?offline&autostart&seed=5`); check('and plays without a network', await flying() && await page.title() === 'Vibe Pilot 2');

// A new version whose download breaks: the last whole copy stays
host.down = false; host.deploy += 86400e3; host.title = 'Vibe Pilot 3'; host.stale = null; host.broken = 'src/toybox/rooms/pond.js';
await page.goto(`${BASE}?offline`); await page.waitForTimeout(12000);
check('online it is the newest all the same', await page.title() === 'Vibe Pilot 3');
host.down = true;
await page.goto(`${BASE}?toybox=pond&autostart&seed=5`); check('a broken update leaves the last whole copy', await flying() && await page.title() === 'Vibe Pilot 2', await page.title());
check('no page errors', !errors.length, errors);

await browser.close(); server.close(); server.closeAllConnections();
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
