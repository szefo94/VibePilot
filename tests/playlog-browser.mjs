// Recorded flights (src/playlog) in a real page: kept by the local server (scripts/playlog.mjs), or by the browser and given out by Settings.
//   npm run test:playlog        BROWSER_PATH as in browser-probes.mjs
/* global F -- the page's own helpers */
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { startServer } from '../scripts/serve.mjs';
import { flightsIn } from '../src/playlog/format.js';
import { metrics } from '../src/playlog/metrics.js';

const dir = await mkdtemp(join(tmpdir(), 'vp-playlog-')), site = await startServer(0, '127.0.0.1', undefined, join(dir, 'remarks'), join(dir, 'flights')), base = `http://127.0.0.1:${site.address().port}`, kept = join(dir, 'flights');
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)?.slice(0, 1500)}`}`); };
const wait = ms => new Promise(r => setTimeout(r, ms)), files = () => readdir(kept).then(f => f.sort(), () => []);
const flightAt = async place => { const f = (await files()).filter(n => n.includes(`_${place}_`)); return f.length ? flightsIn((await Promise.all(f.map(n => readFile(join(kept, n), 'utf8')))).join('')) : []; };

// The server alone
const post = (data, headers = {}) => fetch(`${base}/playlog`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof data === 'string' ? data : JSON.stringify(data) }).then(r => r.status);
const line = '{"e":"start","t":0,"place":"x"}\n', id = 'abcdef0123456789';
check('server: says that it keeps flights', (await (await fetch(`${base}/playlog`)).json()).keeps === 'flights');
check('server: another site, a form and rubbish are refused', await post({ id, text: line }, { Origin: 'http://evil.example' }) === 403 && await post('{}', { 'Content-Type': 'text/plain' }) === 415 && await post('null') === 400 && await post({ id: '../../x', text: line }) === 400 && await post({ id, text: 'hello' }) === 400);
check('server: nothing of that was written', !(await files()).length);
const pieces = await Promise.all([line, '{"e":"s","t":1}\nrubbish\n', '{"e":"end","t":2}\n'].map(text => post({ id, place: '../Etc/passwd', text }))), [only, ...more] = await files();
check('server: the pieces of a flight make one file, with a name of its own', pieces.every(s => s === 201) && !more.length && /^[\d_-]+_etc-passwd_abcdef0123456789\.jsonl$/.test(only) && (await readFile(join(kept, only), 'utf8')).split('\n').length === 4, [pieces, only, more]);
check('server: the folder is not served', (await fetch(`${base}/playlog/${only}`)).status === 404);

const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(query, { desk = true, saved = {} } = {}) {
    const context = await browser.newContext({ viewport: { width: 480, height: 270 } }), page = await context.newPage();
    page.on('pageerror', e => check(`${query}: no error`, false, e.message));
    if (!desk) await page.route('**/playlog', r => r.fulfill({ status: 404, body: 'Not found' })); // as on GitHub Pages
    await page.addInitScript(s => {
        if (location.protocol === 'about:') return;
        if (!localStorage.getItem('vibepilot_settings')) localStorage.setItem('vibepilot_settings', JSON.stringify({ language: 'en', graphics: 'low', ...s }));
        for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; // (nobody looks)
    }, saved);
    await page.goto(`${base}/?${query}&autostart`);
    await page.evaluate(async () => { window.F = { ...await import('/src/state.js') }; });
    await page.waitForFunction(() => F.state._gameElapsed > 60, null, { timeout: 60000 });
    return { page, context };
}

const tests = {
    /** A boss in hardmode, to the end of the mission. */
    async boss() {
        const { page, context } = await open('toybox=kitchen&seed=3&playlog&who=test', { saved: { bossMode: 'hard' } });
        await page.keyboard.down('KeyW'); await page.keyboard.down('Space'); await wait(700); await page.keyboard.up('Space');
        await page.evaluate(async () => { F.t = (await import('/src/toybox/index.js'))._toyboxDebug; F.duel = (await import('/src/toybox/hardmode.js')).duelNow; while (!F.t.stage().boss) F.t.skip();
            const { plane } = await import('/src/player/plane.js'), { onHook } = await import('/src/game/hooks.js'); // held in the air before him until he has struck
            onHook('step', () => { if (F.let) return; const b = F.t.stage().boss?.unit.group.position; if (b) { plane.position.set(b.x * 0.4, b.y + 60, b.z * 0.4 + 120); F.state._graceTimer = 0; F.state.planeHP = 100; } }); });
        await page.waitForFunction(() => F.duel()?.blowNow?.meshes && F.duel().blowNow.stage === 'lock', null, { timeout: 40000, polling: 'raf' });
        await page.keyboard.down('KeyD'); await page.waitForFunction(() => F.duel()?.tally.hit + F.duel()?.tally.dodged > 0 || F.state._playerDown, null, { timeout: 30000 });
        await page.keyboard.up('KeyD'); await page.keyboard.up('KeyW'); await wait(300);
        const said = await page.evaluate(() => { F.t.skip(); return F.t.run.list.length; });
        await page.waitForSelector('#toybox-results'); await wait(1500);
        const list = await flightAt('kitchen'), f = list[0] ?? [], m = metrics(f), of = e => f.filter(ev => ev.e === e);
        check('boss: one flight, from its start to its end', list.length === 1 && of('start').length === 1 && f.at(-1)?.e === 'end' && m.done && m.stars >= 1, [list.length, f.at(-1)]);
        check('boss: who, where and how', m.place === 'kitchen' && m.hard && m.who === 'test' && m.input === 'kbm' && of('start')[0].build, of('start'));
        check('boss: every stage, and where the goal is', m.stages.length >= 2 && m.stages.at(-1).i === said - 1 && of('goal').length > 0 && of('goal').every(g => typeof g.seen === 'boolean'), [m.stages, of('goal')]);
        const down = of('key').filter(k => k.d).map(k => k.a), up = of('key').filter(k => !k.d).map(k => k.a);
        check('boss: the keys, each pressed and let go', ['throttleUp', 'fire'].every(a => down.includes(a)) && down.length === up.length, of('key'));
        const gaps = of('s').slice(1).map((s, i) => s.t - of('s')[i].t), lock = of('tell').find(t => t.st === 'lock');
        check('boss: samples ten times a second, every step after a flash', of('s').length > 20 && Math.max(...gaps) < 0.2 && of('s').filter(s => s.t > lock?.t && s.t < lock.t + 0.5).length > 6, [of('s').length, Math.max(...gaps), lock]);
        check('boss: the blow is announced, locks and goes', !!lock && ['warn', 'gone'].every(st => of('tell').some(t => t.st === st && t.k === lock.k)), of('tell'));
        check('boss: the answer to it is measured', m.dodge.n >= 1 && m.dodge.moved >= 1, m.dodge);
        check('boss: rounds fired are counted', of('s').some(s => s.n[0] > 0));
        await context.close();
    },
    /** Left in the middle: what was recorded is not lost. */
    async left() {
        const { page, context } = await open('toybox=rug&seed=3&playlog'); await wait(800);
        await page.goto('about:blank'); await wait(800);
        const f = (await flightAt('rug'))[0] ?? [], end = f.at(-1); check('left: the flight ends where the page was closed', f[0]?.e === 'start' && f[0].craft === 'tank' && end?.e === 'end' && !end.done, [f[0], end]);
        await context.close();
    },
    async islands() {
        const { page, context } = await open('mode=islands&seed=5&playlog'); await wait(500);
        await page.evaluate(async () => (await import('/src/game/gameOver.js')).triggerGameOver());
        let f = []; for (let i = 0; i < 40 && f.at(-1)?.e !== 'end'; i++) { await wait(500); [f = []] = await flightAt('islands'); } // (the server is asked while the world is built)
        check('islands: shot down is the end of the flight', f.some(e => e.e === 'down') && f.at(-1)?.e === 'end' && f.at(-1).done === false, f.at(-1));
        await context.close();
    },
    /** A test's page is not recorded by itself; nor is one where it is switched off. */
    async quiet() {
        for (const [query, saved, place] of [['toybox=attic&seed=3', {}, 'attic'], ['toybox=room&seed=3&playlog', { playLog: 'off' }, 'room']]) {
            const { page, context } = await open(query, { saved }); await page.goto('about:blank'); await wait(500);
            check(`quiet: ${query} leaves nothing`, !(await flightAt(place)).length); await context.close();
        }
    },
    /** Without the local server: in the browser, once it is switched on. */
    async browser() {
        const { page, context } = await open('toybox=garden&seed=3&playlog', { desk: false }); await page.goto(`${base}/?toybox=garden`);
        await page.waitForSelector('#start-menu [data-action="settings"]'); await page.click('#start-menu [data-action="settings"]'); await wait(300);
        check('browser: by itself nothing is kept there', !(await page.isVisible('#playlog-kept')));
        await page.selectOption('[data-setting="playLog"]', 'on');
        await page.goto(`${base}/?toybox=garden&seed=3&playlog&autostart`); await page.evaluate(async () => { window.F = { ...await import('/src/state.js') }; }); await page.waitForFunction(() => F.state._gameElapsed > 120, null, { timeout: 60000 }); await wait(7000);
        await page.goto(`${base}/?toybox=garden`); await page.waitForSelector('#start-menu [data-action="settings"]'); await page.click('#start-menu [data-action="settings"]');
        await page.waitForSelector('#playlog-kept:not([hidden])', { timeout: 5000 });
        const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-playlog="save"]')]), list = flightsIn(await readFile(await download.path(), 'utf8'));
        check('browser: switched on, a flight is kept, and Settings gives it out', /^vibepilot-playlog-[\d-]+\.jsonl$/.test(download.suggestedFilename()) && list.length === 1 && list[0].at(-1).e === 'end' && list[0].some(e => e.e === 's'), [download.suggestedFilename(), list.map(f => f.at(-1))]);
        await page.click('[data-playlog="delete"]'); const asked = await page.textContent('[data-playlog="delete"]'), still = await page.isVisible('#playlog-kept'); await page.click('[data-playlog="delete"]'); await wait(300);
        check('browser: they are deleted at the second press', /again/.test(asked) && still && !(await page.isVisible('#playlog-kept')), [asked, still]);
        check('browser: nothing went to the server', !(await flightAt('garden')).length);
        await context.close();
    },
};
const some = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(','), run = Object.entries(tests).filter(([n]) => !some || some.includes(n));
for (let i = 0; i < run.length; i += 2) await Promise.all(run.slice(i, i + 2).map(([n, test]) => test().catch(e => check(`${n} ran to its end`, false, e.message))));
await browser.close(); site.close(); await rm(dir, { recursive: true });
console.log(failures ? `${failures} failure(s)` : 'all passed'); process.exit(failures ? 1 : 0);
