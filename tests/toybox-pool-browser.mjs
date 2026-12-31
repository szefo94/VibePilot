// What is drawn for a Toybox mission (src/toybox/draw.js, pools.js) in a browser: the scripted pilot flies every additional task
// and every alternative, and a flight without a seed really is another one each time.
// Run with `npm run test:toybox-pool`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
//   node tests/toybox-pool-browser.mjs --only=room,kitchen   just these places · --id=mole,kite   just these stages · --shots=DIR   a picture of each (--look: and no flight)
//   --skill=0.7   how steady the pilot is
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { flyHeli } from './helpers/heliPilot.mjs';
import { sailStream } from './helpers/streamPilot.mjs';
import { flyMission } from './helpers/toyboxPilot.mjs';
import { PLACES } from '../src/toybox/catalog.js';
import { capsOf } from '../src/toybox/draw.js';

const arg = name => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const shots = arg('shots'), only = arg('only')?.split(','), onlyIds = arg('id')?.split(','), skill = +(arg('skill') ?? 0.7), PORT = +(arg('port') ?? 8795), BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(query, context = null) {
    const ctx = context ?? await browser.newContext({ viewport: shots ? { width: 1280, height: 720 } : { width: 480, height: 300 } }), page = await ctx.newPage();
    page.on('pageerror', e => errors.push(`${query}: ${e.message}`));
    await page.addInitScript(() => {
        localStorage.setItem('vibepilot_first_flight', '1');
        const raf = window.requestAnimationFrame.bind(window), waiting = [];
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) waiting.push(f); else f(t); });
        window.__release = () => { window.__hold = false; waiting.splice(0).forEach(f => raf(f)); };
    });
    await page.goto(`${BASE}?${query}`);
    let ready = false;
    for (let i = 0; i < 300 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(() => { window.__hold = true; });
    return page;
}

/** What the place has to draw from, read off the page: its map is not there without it. */
async function pool(place) {
    const page = await open(`toybox=${place}&seed=5&autostart`);
    const list = await page.evaluate(`Promise.all([import('/src/toybox/index.js'), import('/src/toybox/draw.js')]).then(([{ _toyboxDebug: T }, D]) => D.everyStage(T.map).filter(s => s.id && !T.list.some(o => o.id === s.id)).map(s => ({ id: s.id, target: s.target, boss: s.kind === 'boss' })))`);
    await page.context().close();
    return list;
}

async function fly(place, { id, target, boss }) {
    if (['rug', 'barn', 'desert', 'fair'].includes(place)) return; // tanks and the fair's helicopter need drivers of their own: toybox-tank-browser.mjs, toybox-barn-browser.mjs and toybox-fair-browser.mjs take them through every draw
    const page = await open(`toybox=${place}&seed=5&autostart&draw=${id}`);
    const at = await page.evaluate(`import('/src/toybox/index.js').then(({ _toyboxDebug: T }) => { const i = T.list.findIndex(s => s.id === '${id}'); while (T.run.task < i) T.skip(); return i; })`);
    if (shots) { await page.evaluate(() => window.__release()); await wait(6500); await page.screenshot({ path: `${shots}/${place}-${id}.png` }); await page.evaluate(() => { window.__hold = true; }); if (process.argv.includes('--look')) { await page.context().close(); return; } }
    const r = place === 'christmas' ? await page.evaluate(flyHeli, { limit: 420, tasks: at + 1 }) : await page.evaluate(place === 'stream' ? sailStream : flyMission, { limit: 420, skill, only: at });
    check(`${place}: ${id}: the scripted pilot does it, no more than half as long again as its target`, r.done && r.times[at] <= target * 1.5, { target, took: r.times[at], crashes: r.crashes, ...(r.done && !boss ? {} : { left: r.left, boss: r.boss, reasons: r.reasons, log: r.log }) });
    await page.context().close();
}

/** Without a seed it is drawn by lot, the menu names what was drawn, and a flight begun is remembered. */
async function byLot() {
    const context = await browser.newContext({ viewport: { width: 480, height: 300 } }), seen = new Set(), wrong = [];
    for (let i = 0; i < 5; i++) {
        const page = await open('toybox=room&autostart', context);
        const r = await page.evaluate(async () => {
            const [{ _toyboxDebug: T }, { simulate }] = await Promise.all(['toybox/index.js', 'game/simulation.js'].map(m => import(`/src/${m}`))); simulate(1);
            return { ids: T.list.map(s => s.id), steps: T.list.map(s => s.step), kept: JSON.parse(localStorage.getItem('vibepilot_toybox_drawn')).room, plan: (await import('/src/toybox/catalog.js')).planOf(T.place), caps: T.run.caps, own: T.map.caps, points: T.list.reduce((n, s) => n + s.points, 0), list: T.list };
        });
        seen.add(r.ids.join()); if (r.kept.join() !== r.ids.filter(Boolean).join() || r.plan.join() !== r.steps.join() || r.points !== 100 || r.caps.soft !== capsOf(r.list, r.own ?? undefined).soft) wrong.push(r);
        await page.close();
    }
    check('five flights in a row are not all the same, and the menu and the memory know what was drawn', seen.size >= 2 && !wrong.length, wrong.length ? wrong : [...seen]);
    await context.close();
}

const guard = (name, job) => job().catch(e => check(name, false, String(e.message ?? e).slice(0, 400)));
const jobs = only || onlyIds ? [] : [() => guard('by lot', byLot)];
for (const { id: place } of PLACES.filter(p => !only || only.includes(p.id))) for (const s of await pool(place)) if (!onlyIds || onlyIds.includes(s.id)) jobs.push(() => guard(`${place}: ${s.id}`, () => fly(place, s)));
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await jobs.shift()(); }));
check('no page errors', !errors.length, errors.length ? errors.slice(0, 5) : undefined);
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
