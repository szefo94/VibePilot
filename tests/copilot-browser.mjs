// The co-pilot in a browser (src/player/copilot): every Toybox place flown with nothing but SPACE held down (helpers/oneKey.mjs), the tank's
// mortar that snaps and is given back, time that stops to let the pilot think, the keys on the screen, key G and the settings.
// Run with `npm run test:copilot`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
//   --only=playground,rug   these places · --mode=arcade   the quick mode · --variants   every stage that can be drawn, too
//   --draw=a,b  --seed=5  --limit=240   seconds for one stage or phase of a boss · --skip   go on after a stage it is stuck in · --trace=60   where it is, every so many steps
//   --story   as chapters of the story, on through a hidden way (--via=room: come in out of that one) · --no-checks   only the flights · --no-flights
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { oneKey } from './helpers/oneKey.mjs';
import { ORDER, ROUTE } from '../src/toybox/story/route.js';
import { PLACES } from '../src/toybox/catalog.js';

const arg = (name, or) => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1] ?? or;
const only = arg('only')?.split(','), STORY = process.argv.includes('--story'), MODE = arg('mode', 'normal'), PORT = Number(process.env.TEST_PORT ?? 8797), BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
let failures = 0; const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const jobs = PLACES.map(p => [p.id, arg('draw')]).filter(([id]) => !only || only.includes(id)), variants = process.argv.includes('--variants');
async function open(query, settings, { hold = true, context = {}, story } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 520 }, ...context }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(`${e.message} ${e.stack?.split('\n')[1]}`));
    await page.addInitScript(([s, story]) => {
        const raf = window.requestAnimationFrame.bind(window), waiting = [];
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) waiting.push(f); else f(t); });
        if (!localStorage.getItem('vibepilot_settings')) localStorage.setItem('vibepilot_settings', JSON.stringify({ language: 'en', hintsSeen: 'kbm,touch,pad', ...s }));
        if (story) localStorage.setItem('vibepilot_toybox_story', JSON.stringify(story));
    }, [settings, story]);
    await page.goto(`${BASE}?${query}`);
    if (query.includes('toybox')) for (let i = 0; i < 150; i++, await wait(200)) if (await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false)) break;
    if (hold) await page.evaluate(() => { window.__hold = true; });
    return { page, errors, close: () => ctx.close() };
}
async function fly(place, draw) {
    const { page, errors, close } = await open(`toybox=${place}&seed=${arg('seed', 5)}&autostart${draw ? `&draw=${draw}` : ''}${STORY ? '&story' : ''}${arg('via') ? `&via=${arg('via')}` : ''}`, { copilot: MODE }, STORY ? { story: { at: place, done: ORDER.slice(0, ORDER.indexOf(place)).filter(k => !ROUTE[k].side), found: ROUTE[place].side ? [place] : [] } } : {});
    if (variants && !draw) { // every other stage there is, a few flights more
        const lists = await page.evaluate(async () => (await import('/src/toybox/index.js'))._toyboxDebug.map.stages.filter(e => e.from || e.extra).map(e => ({ extra: !!e.extra, ids: (e.from ?? e.extra).map(o => o.id) })));
        const most = Math.max(0, ...lists.map(l => (l.extra ? 2 : l.ids.length))); for (let k = 1; k < most; k++) jobs.push([place, lists.flatMap(l => (l.extra ? l.ids : [l.ids[k] ?? l.ids[0]])).join()]);
        if (process.argv.includes('--only-variants')) { await close(); return; }
    }
    const t = Date.now(), r = await page.evaluate(oneKey, { limit: Number(arg('limit', place === 'hillfort' ? 600 : 240)), skip: process.argv.includes('--skip'), trace: Number(arg('trace', 0)), story: STORY }).catch(e => ({ error: e.message.slice(0, 600) }));
    const { spots, gaveUp, ...rest } = r;
    check(`${STORY ? 'story, ' : ''}${place}${draw ? ` (${draw})` : ''}, ${MODE}: SPACE alone flies the mission, for at least one star`, rest.done && rest.stars > 0 && !gaveUp.length && !errors.length && (!STORY || rest.searched !== null), { s: Math.round((Date.now() - t) / 1000), ...rest, ...(errors.length ? { errors } : {}) });
    for (const g of gaveUp ?? []) console.log(`   stuck ${JSON.stringify(g)}`); for (const p of spots ?? []) console.log(`   ${JSON.stringify(p)}`);
    await close();
}
let busy = 0; const lane = async () => { for (;;) { const job = jobs.shift(); if (job) { busy++; await fly(...job); busy--; } else if (busy) await wait(200); else return; } };

// --- The tank: the mortar snaps, the arrows have it back --------------------------------------------------------------------------------
async function tank() {
    const { page, errors, close } = await open('toybox=rug&seed=5&autostart&draw=pins', { copilot: 'normal', copilotHelp: 'speed' });
    const r = await page.evaluate(async () => {
        const [{ tank }, { simulate }, { keys }, { plan }, { settings }] = await Promise.all(['player/vehicles/tank.js', 'game/simulation.js', 'input.js', 'player/copilot/plan.js', 'core/settings.js'].map(m => import(`/src/${m}`))), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
        const run = n => { for (let i = 0; i < n; i++) simulate(1); }, off = () => (plan.foe ? wrap(Math.atan2(plan.at.x - tank.drive.x, plan.at.z - tank.drive.z) - tank.turret) : null), far = () => Math.hypot(plan.at.x - tank.drive.x, plan.at.z - tank.drive.z);
        run(160); const first = { snapped: tank.snapped, off: off(), reach: tank.reach - far() };
        keys.rollRight = true; run(30); keys.rollRight = false; const steered = { snapped: tank.snapped, off: off() }; run(12); const own = tank.turret - 0; const kept = { snapped: tank.snapped, off: off() };
        run(140); const again = { snapped: tank.snapped, off: off() };
        keys.rollRight = true; run(2); keys.rollRight = false; run(30); const back = { snapped: tank.snapped, from: wrap(tank.turret - own) }; // to where he had it, not on from the target
        settings.copilot = 'off'; keys.rollRight = true; run(30); keys.rollRight = false; run(20); const alone = tank.turret; run(60);
        return { first, steered, kept, again, back, alone: wrap(tank.turret - alone) };
    });
    check('tank: the barrel and the mortar ring snap to the target', r.first.snapped && Math.abs(r.first.off) < 0.05 && Math.abs(r.first.reach) < 25, r.first);
    check('tank: an arrow takes them off it at once', !r.steered.snapped && Math.abs(r.steered.off) > 0.3 && !r.kept.snapped, [r.steered, r.kept]);
    check('tank: let alone they snap again', r.again.snapped && Math.abs(r.again.off) < 0.05, r.again);
    check('tank: the next arrow has them back where they were steered to', !r.back.snapped && Math.abs(r.back.from) < 0.2, r.back);
    check('tank: without the co-pilot nothing snaps', Math.abs(r.alone) < 0.05 && !errors.length, [r.alone, errors]); await close();
}
// --- Time to think, the keys, key G ---------------------------------------------------------------------------------------------------
async function screen() {
    const { page, errors, close } = await open('toybox=playground&seed=5&autostart&draw=wasps', { copilot: 'normal' }, { hold: false }), look = () => page.evaluate(async () => {
        const { state } = await import('/src/state.js'), q = s => { const el = document.querySelector(s); return el && el.getClientRects().length ? el.textContent : null; }, r = document.querySelector('#copilot-hud .cp-big').getBoundingClientRect();
        return { t: state._gameElapsed, card: q('#copilot-hud .cp-card b'), key: q('#copilot-hud .cp-big kbd'), what: q('#copilot-hud .cp-big span'), who: q('.cp-who'), x: (r.left + r.right) / 2 / innerWidth, y: (r.top + r.bottom) / 2 / innerHeight };
    });
    await page.waitForSelector('#copilot-hud .cp-card:not([hidden])', { timeout: 60000 }); await wait(2500); const a = await look(); await wait(1200); const b = await look();
    check('normal: at a new stage time stands still, and the card says what is asked for', a.card === 'Race through the hoops' && b.t === a.t, [a, b]);
    check('the key to press is named near the middle of the screen', b.key === 'Space' && b.what === 'Go on' && Math.abs(b.x - 0.5) < 0.02 && b.y > 0.5 && b.y < 0.8, b);
    await page.keyboard.press('Space', { delay: 300 }); await wait(2500); const c = await look(); check('one press and it goes on', c.card === null && c.t > b.t && c.what === 'Faster', c);
    await page.keyboard.press('KeyG'); await wait(500); const d = await look(), kept = await page.evaluate(() => JSON.parse(localStorage.getItem('vibepilot_settings')).copilot); check('G: on to the arcade mode, kept for the next time', kept === 'arcade' && /arcade/.test(d.who), [kept, d.who]);
    await page.waitForFunction(async () => (await import('/src/player/copilot/time.js')).stopped() === null, null, { timeout: 20000 }).catch(() => {}); const e = await look(); await wait(1500); const f = await look(); check('arcade: it goes on by itself', f.t > e.t + 5, [e.t, f.t]);
    await page.keyboard.press('KeyG'); await wait(700); const g = await look(); check('G once more: the plane is the pilot\'s own again', g.who === null && g.key === null, g);
    check('no errors', !errors.length, errors); await close();
}
// --- Hits, and who flies alone -----------------------------------------------------------------------------------------------------------
async function rules() {
    const { page, errors, close } = await open('toybox=room&seed=5&autostart', { copilot: 'off' });
    const r = await page.evaluate(async () => {
        const [{ damagePlayer }, { state }, { settings }, { plane }, { simulate }, { plan }, { showResults }, S] = await Promise.all(['combat/collision.js', 'state.js', 'core/settings.js', 'player/plane.js', 'game/simulation.js', 'player/copilot/plan.js', 'toybox/hud.js', 'core/settings.js'].map(m => import(`/src/${m}`)));
        const hit = () => { state._graceTimer = 0; state.planeHP = 100; damagePlayer(20, plane.position); return 100 - state.planeHP; };
        for (let i = 0; i < 60; i++) simulate(1); const off = { hit: hit(), brief: plan.brief };
        settings.copilot = 'normal'; const normal = hit(); settings.copilot = 'arcade'; const arcade = hit();
        showResults({ place: 'x', stars: 3, points: 90, seconds: 60, rows: [], record: false, next: null, cap: 300, grow: 'steer' }); const b = document.querySelector('.tb-grow button'), ask = document.querySelector('.tb-grow span').textContent; b.click();
        return { off, normal, arcade, ask, help: S.settings.copilotHelp };
    });
    check('without the co-pilot: full damage, and it does not think', r.off.hit === 20 && r.off.brief === null, r.off);
    check('with it hits hurt less, in the calm mode least', r.normal === 7 && r.arcade === 12, r);
    check('after a good flight the pilot is offered the next control', /steer yourself/.test(r.ask) && r.help === 'steer' && !errors.length, [r, errors]); await close();
}
if (!process.argv.includes('--no-checks')) await Promise.all([tank(), screen(), rules()]);
if (process.argv.includes('--no-flights')) jobs.length = 0;
await Promise.all([lane(), lane(), lane()]);
await browser.close(); console.log(failures ? `\n${failures} failed` : '\nall passed'); process.exit(failures ? 1 : 0);
