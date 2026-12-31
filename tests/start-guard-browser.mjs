// A page that does not come up must not stay black (src/core/startGuard.js), nor one whose picture the browser has taken away
// (src/ui/pictureGuard.js); and "Fly it again" in the gamer's bedroom, where it was reported.
// Run with `npm run test:start`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
import { chromium } from 'playwright-core';
import { startServer } from '../scripts/serve.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8868), URL_ = `http://localhost:${PORT}/?toybox=gamer&autostart`;
const server = await startServer(PORT);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const pause = ms => new Promise(done => setTimeout(done, ms));

/** A page of its own, with its own storage, and how often it was loaded. */
async function open(language = 'pl') {
    const context = await browser.newContext({ viewport: { width: 640, height: 400 } });
    await context.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()); // (and a web font that does not come is no failure)
    await context.addInitScript(l => localStorage.setItem('vibepilot_settings', JSON.stringify({ language: l, graphics: 'low', muted: true })), language);
    const page = await context.newPage(), seen = { loads: 0 };
    page.on('request', r => { if (r.isNavigationRequest()) seen.loads++; });
    return { page, seen, close: () => context.close() };
}
/** Polled from here: page.waitForFunction takes an async function's promise for a yes. */
async function until(page, fn, ms = 30000) {
    for (const end = Date.now() + ms; Date.now() < end; await pause(150)) if (await page.evaluate(fn).catch(() => false)) return true;
    return false;
}
const flown = async () => (await import('/src/state.js')).state._gameElapsed > 5;
const text = (page, id) => page.evaluate(i => document.getElementById(i)?.textContent ?? null, id);

const cases = {
    async 'one file fails once'() {
        const { page, seen, close } = await open();
        await page.route('**/src/toybox/briefs.js', r => (seen.loads > 1 ? r.continue() : r.abort())); // (all of the first load: a failed preload alone is asked for again by the browser)
        await page.goto(URL_);
        check('a file that did not arrive: the page loads again by itself and flies', await until(page, flown), { loads: seen.loads });
        check('… with one reload and no panel', seen.loads === 2 && await text(page, 'start-trouble') === null);
        await close();
    },
    async 'one file never comes'() {
        const { page, seen, close } = await open(); let broken = true;
        await page.route('**/src/toybox/index.js', r => (broken ? r.abort() : r.continue())); // (a dynamic import)
        await page.goto(URL_);
        check('a file that never arrives: a panel says so, in Polish', await until(page, () => !!document.getElementById('start-trouble')) && (await text(page, 'start-trouble')).startsWith('Gra się nie wczytała'), await text(page, 'start-trouble'));
        await pause(3000);
        check('… and it does not go round and round', seen.loads === 2, { loads: seen.loads });
        broken = false; await page.click('#start-trouble button');
        check('… its button brings the game', await until(page, flown));
        await close();
    },
    async 'one file hangs'() {
        const { page, seen, close } = await open('en'); let go;
        const held = new Promise(done => { go = done; });
        await page.route('**/src/toybox/index.js', async r => { await held; await r.continue(); });
        await page.goto(URL_, { waitUntil: 'commit' });
        check('a file that keeps the page waiting: the panel offers to load again', await until(page, () => !!document.getElementById('start-trouble')) && (await text(page, 'start-trouble')).startsWith('Still loading'));
        go();
        check('… and goes when the file comes after all', await until(page, flown) && await text(page, 'start-trouble') === null && seen.loads === 1);
        await close();
    },
    // A Toybox place builds no islands and never shows the open sea on its way: its name stands there until the place is drawn
    async 'no islands before a place'() {
        const { page, close } = await open('en');
        await page.addInitScript(() => { // what is on the page whenever something has been drawn (the sea is drawn by a shader with uShore)
            const S = window.__seen = { drawnBare: 0, sea: false, cover: null };
            new MutationObserver(() => { S.cover ??= document.getElementById('place-cover')?.textContent ?? null; }).observe(document, { childList: true, subtree: true });
            const source = WebGL2RenderingContext.prototype.shaderSource, draw = WebGL2RenderingContext.prototype.drawElements;
            WebGL2RenderingContext.prototype.shaderSource = function (s, text) { S.sea ||= text.includes('uShore'); return source.call(this, s, text); };
            WebGL2RenderingContext.prototype.drawElements = function (...a) { if (!window.__vpPerf?.snapshot().timings['startup.playableAt']) S.drawnBare++; return draw.apply(this, a); };
        });
        await page.goto(URL_);
        const up = await until(page, flown), seen = await page.evaluate(async () => ({ ...window.__seen, gone: !document.getElementById('place-cover'), islets: (await import('/src/world/world.js')).islets.length }));
        check('a Toybox place comes without the islands: none built, no sea, nothing drawn before it stands', up && !seen.islets && !seen.sea && !seen.drawnBare, seen);
        check('… its name is there meanwhile, and gone with the first picture', /Loading/.test(seen.cover ?? '') && seen.gone);
        await page.goto(URL_.replace('toybox=gamer&', '')); await until(page, flown);
        const isles = await page.evaluate(async () => ({ ...window.__seen, islets: (await import('/src/world/world.js')).islets.length }));
        check('… and the islands are what they were', isles.islets === 10 && isles.sea && isles.cover === null, isles);
        await close();
    },
    async 'the picture is lost'() {
        const { page, close } = await open();
        await page.goto(URL_); await until(page, flown);
        const lose = () => page.evaluate(async () => { const { renderer } = await import('/src/core/scene.js'); window.__lose = renderer.getContext().getExtension('WEBGL_lose_context'); window.__lose.loseContext(); });
        const paused = async () => (await import('/src/state.js')).state.isPaused;
        await lose(); check('a lost picture pauses the flight', await until(page, paused, 3000));
        await page.evaluate(() => window.__lose.restoreContext()); await pause(2600);
        check('… given back at once, there is no panel', await text(page, 'picture-lost') === null);
        const drawn = await page.evaluate(async () => { const { renderer, scene, camera } = await import('/src/core/scene.js'); renderer.render(scene, camera); const gl = renderer.getContext(), px = new Uint8Array(4 * 64 * 64); gl.readPixels(200, 150, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, px); return new Set(px).size; });
        check('… and the room is drawn again', drawn > 4, drawn);
        await lose(); check('not given back: a panel says so', await until(page, () => !!document.getElementById('picture-lost'), 6000) && (await text(page, 'picture-lost')).startsWith('Obraz zniknął'), await text(page, 'picture-lost'));
        await page.click('#picture-lost button'); check('… its button brings the game', await until(page, flown));
        await close();
    },
    // The step back off the guard entry (game/session.js offBackGuard) that answers just after the page went without it calls the new page off
    async 'late step back'() {
        for (const late of [505, 515, 530, 2505, 2515, 2530]) {
            const { page, close } = await open();
            await page.goto(URL_); await until(page, flown); await page.keyboard.press('KeyW');
            const guarded = await page.evaluate(() => !!history.state?.vpFlight);
            await page.evaluate(async ms => { window.__old = true; const back = history.back.bind(history); history.back = () => setTimeout(back, ms); (await import('/src/game/session.js')).restart(); }, late).catch(() => {});
            check(`a step back that answers after ${late} ms: the new flight still comes`, guarded && await until(page, () => !window.__old, 14000) && await until(page, flown));
            await close();
        }
    },
    async 'fly it again'() {
        const { page, seen, close } = await open(), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(URL_);
        for (let i = 1; i <= 3; i++) {
            await until(page, flown); await page.keyboard.press('KeyW'); // a real key: the back guard's entry (ui/phoneGuard.js)
            await until(page, async () => { const { _toyboxDebug: T } = await import('/src/toybox/index.js'); if (!T.run.done) T.skip(); return !!document.getElementById('toybox-results'); });
            await page.evaluate(() => { window.__old = true; });
            await page.click('#toybox-results [data-action="restart"]');
            check(`"Fly it again" ${i} flies again`, await until(page, () => !window.__old) && await until(page, flown) && seen.loads === i + 1, { loads: seen.loads });
        }
        check('no page errors', !errors.length, errors);
        await close();
    },
};
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
for (const [name, run] of Object.entries(cases)) if (!only || name.includes(only)) await run().catch(e => check(name, false, e.message));

await browser.close(); server.close(); server.closeAllConnections();
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
