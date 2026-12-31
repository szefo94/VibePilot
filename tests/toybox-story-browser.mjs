// The Toybox's story (src/toybox/story) in a browser: every chapter opens with its own stages and speakers, goes on searching after its boss, and lets
// the player out by each of its hidden ways; the first evening, the finale and the menu. Run with `npm run test:toybox-story`; BROWSER_PATH as in browser-probes.mjs.
//   --only=room,lake   these chapters alone · --only=chapters, arrival, menu, finale   one part
import { PLACES } from '../src/toybox/catalog.js';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { CHAPTERS } from '../src/toybox/story/script.js';
import { MAIN, ORDER, ROUTE, SIDES, waysOut } from '../src/toybox/story/route.js';
import { flyHeli } from './helpers/heliPilot.mjs';

const GUESTS = SIDES.filter(id => ROUTE[id].guest);
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',') ?? null, part = name => !only || only.includes(name);
const PORT = Number(process.env.TEST_PORT ?? 8803), BASE = `http://localhost:${PORT}/index.html`, KEY = 'vibepilot_toybox_story';
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [], check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(query, saved = null) {
    const page = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage(); page.on('pageerror', e => errors.push(`${query}: ${e.message}`));
    await page.addInitScript(([key, value]) => {
        if (value && !sessionStorage.getItem('begun')) { sessionStorage.setItem('begun', '1'); localStorage.setItem(key, JSON.stringify(value)); }
        const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); });
    }, [KEY, saved]);
    await page.goto(`${BASE}?${query}`);
    await page.evaluate(async () => { await (await import('/src/game/worldLoad.js')).loadGame(); }); // (the start menu opens without it)
    for (let i = 0; i < 200; i++, await wait(200)) if (await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false)) break;
    await page.evaluate(async () => {
        window.__hold = true; const [{ _toyboxDebug: T }, { simulate }, { plane }, { state }, { board, vehicle }, { respawnPlayer }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'player/plane.js', 'state.js', 'player/vehicle.js', 'game/respawn.js'].map(m => import(`/src/${m}`)));
        window.B = { T, plane, state, board, /** Craft that keep their own place (tank, boat) are put there as after a crash. */ put(at) { if (vehicle()) respawnPlayer(new THREE.Vector3(...at), new THREE.Quaternion()); }, run(s) { for (let i = 0; i < s * 60; i++) simulate(1); }, stay(at, s) { for (let i = 0; i < s * 60 && !state.isGameOver; i++) { plane.position.set(...at); state._graceTimer = 2; simulate(1); } } };
    });
    return page;
}
const stored = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);

async function chapter(id) {
    const before = ORDER.slice(0, ORDER.indexOf(id)).filter(k => !ROUTE[k].side), ways = waysOut(id);
    for (const [n, way] of (ways.length ? ways : [null]).entries()) {
        const page = await open(`toybox=${id}&story&autostart`, { at: id, done: before, found: ROUTE[id].side ? [id] : [] });
        const r = await page.evaluate(async way => {
            const { B } = window, { T } = B, F = T.map.arena.floor; B.run(0.5); const said = [...document.querySelectorAll('#story-log p')].length, list = T.list.map(s => s.id ?? s.kind), boss = T.list.at(-1).kind;
            for (let i = 0; i < T.list.length; i++) { T.skip(); B.run(0.2); } B.run(2.2);
            const after = T.run.after, out = { list, boss, said, searching: !!after, over: B.state.isGameOver, lines: [...document.querySelectorAll('#story-log p')].length };
            if (!after) return out;
            B.run(1); out.hums = !!after.heard; out.pointed = !!after.goal(); out.note = after.note(); out.crashes = T.run.crashes;
            const at = [way.at[0], F + way.at[1], way.at[2]]; if (T.place.id === 'cafe') B.board(null); /* (his last phase does) */ if (T.place.id === 'railway') { const [{ rig }, { keys }] = await Promise.all([import('/src/player/vehicles/train.js'), import('/src/input.js')]); rig.put('v1', 1500); keys.throttleUp = true; B.run(14); keys.throttleUp = false; } /* (it cannot leave its rails) */ else { B.put(at); B.stay(at, 4); } out.through = B.state.isGameOver; return out;
        }, way);
        await page.evaluate(() => { window.__hold = false; }); await wait(300);
        const end = await page.evaluate(() => ({ title: document.querySelector('#toybox-results h2')?.textContent, next: document.querySelector('.tb-next')?.textContent, story: document.querySelector('.tb-story')?.innerText })), kept = await stored(page);
        if (!n) check(`${id}: the chapter has its stages, the boss last, and somebody speaks`, (r.boss === 'boss' || PLACES.find(p => p.id === id).calm) && (CHAPTERS[id].draw ?? []).every(d => r.list.includes(d)) && r.said >= 1 && r.lines > r.said && end.title === ROUTE[id].title, { ...r, ...end });
        if (way) check(`${id}: the hidden way leads to ${way.to}`, r.searching && !r.pointed && r.through && kept.at === way.to && kept.done.includes(id) && !!end.next, { kept: kept.at, next: end.next, note: r.note, through: r.through, story: end.story });
        else check(`${id}: the story ends here`, !r.searching && r.over && kept.done.includes(id) && !end.next?.trim().length, [r, kept.done.length, end.story]);
        await page.context().close();
    }
}

const jobs = ORDER.filter(id => !only || only.includes(id) || only.includes('chapters')).map(id => () => chapter(id));
if (part('evening')) jobs.push(async () => {
    const page = await open('toybox=room&story&autostart', null), r = await page.evaluate(() => {
        const { B } = window, { T } = B, out = { first: T.list[0].kind }; B.run(0.5); const at = T.goal(); out.goal = !!at; B.stay([at.x, at.y + 80, at.z - 60], 0.3); B.stay(at.toArray(), 0.3); out.now = T.stage().now(); for (let i = 0; i < 30 && T.run.task === 0; i++) B.run(0.5); out.task = T.run.task; out.t = Math.round(T.run.t);
        for (let i = 0; i < 3; i++) { T.skip(); B.run(0.2); } B.run(3); out.first30 = !!T.run.after.goal(); for (let i = 0; i < 92; i++) { B.stay([-60, 280, 420], 1); } out.shown = !!T.run.after.goal(); return out;
    });
    check('the first evening: the lullaby is started, breaks off, and the marbles begin', r.first === 'lullaby' && r.goal && r.now === 'plays' && r.task === 1 && r.t < 20, r);
    check('who does not find the way is shown it after a minute and a half', !r.first30 && r.shown, r);
    await page.context().close();
});
if (part('arrival')) jobs.push(async () => {
    const at = { at: 'aquarium', done: ['room'], found: ['aquarium'] }, page = await open('toybox=aquarium&story&via=room&autostart', at), r = await page.evaluate(() => {
        const { B } = window, { T } = B, out = { on: !!T.arrival(), hidden: !B.plane.visible, high: 0 }; for (let i = 0; i < 40 && T.arrival(); i++) { B.run(0.1); if (B.plane.visible) out.high = Math.max(out.high, B.plane.position.y - T.map.arena.floor); if (T.run.t && T.arrival()) out.early = true; }
        B.run(0.5); return { ...out, over: !T.arrival(), craft: T.run.t > 0, y: B.plane.position.y - T.map.arena.floor };
    });
    check('out of the hole in the floor the jet turns into the submarine over the water and falls in, before the clock starts', r.on && r.hidden && r.high > 620 && !r.early && r.over && r.craft && Math.abs(r.y - 230) < 20, r); await page.context().close();
    const again = await open('toybox=aquarium&story&via=room&autostart', at), k = await again.evaluate(() => {
        const { B } = window, { T } = B, key = (type, repeat = false) => document.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ', repeat, bubbles: true })), out = {};
        B.run(0.5); key('keydown', true); B.run(0.5); out.carried = !!T.arrival(); // held since the page before
        key('keyup'); B.run(0.1); out.released = !!T.arrival(); key('keydown'); B.run(0.1); out.pressed = !!T.arrival(); key('keyup'); return out;
    });
    check('a fire key still held from before does not skip the arrival, a new press does', k.carried && k.released && !k.pressed, k); await again.context().close();
    const plain = await open('toybox=aquarium&story&autostart', at); check('from the menu the chapter begins at once', await plain.evaluate(() => !window.B.T.arrival())); await plain.context().close();
});
if (part('finale')) for (const guests of [0, 11]) jobs.push(async () => {
    const page = await open('toybox=christmas&story&autostart', { at: 'christmas', done: [...MAIN.slice(0, -1), ...GUESTS.slice(0, guests)], found: GUESTS.slice(0, guests) });
    await page.evaluate(() => { for (let i = 0; i < 3; i++) { window.B.T.skip(); window.B.run(0.2); } });
    const mirrors = await page.evaluate(() => window.B.T.boss().mirrors.length), r = await page.evaluate(flyHeli, { limit: 240 });
    check(`finale with ${guests} guests: the scripted pilot dances with her to the end`, r.done && mirrors === (guests ? 3 : 6), { mirrors, ...r });
    await page.evaluate(() => { window.B.run(3); window.__hold = false; }); await wait(300);
    const told = await page.evaluate(() => ({ dishes: document.querySelectorAll('.tb-story dt').length, text: document.querySelector('.tb-story p').textContent }));
    check(`finale with ${guests} guests: the table is laid for them`, told.dishes === guests + 1, told);
    await page.context().close();
});
if (part('menu')) jobs.push(async () => {
    const page = await open('toybox=kitchen', { at: 'rug', done: ['room'], found: ['aquarium'] });
    await page.evaluate(() => { window.__hold = false; });
    const line = () => page.evaluate(() => [document.querySelector('.brief-name').textContent, document.querySelector('.chapter-name').textContent, document.querySelector('.story-chapter').hidden, [...document.querySelectorAll('.story-chapter button')].map(b => b.disabled).join()]);
    check('the Toybox\'s list begins with the story, and a place of its own has no chapters', await page.evaluate(() => document.querySelector('.place-card').dataset.value === 'tale' && document.querySelector('.story-chapter').hidden));
    await page.click('.place-card[data-value="tale"]'); const at = await line();
    check('the story goes on where it was left', at[0] === 'The Broken Lullaby' && at[1].includes(ROUTE.rug.title) && !at[2] && at[3] === 'false,true', at);
    await page.click('.story-chapter button'); const back = await line();
    check('◀ leafs back to a side that was found, on the same page', back[1].includes(ROUTE.aquarium.title) && /toybox=kitchen/.test(page.url()), back);
    await Promise.all([page.waitForURL(/toybox=aquarium.*story.*autostart/), page.click('#start-menu [data-action="start"]')]);
    check('Start flies that chapter', true);
    await page.goto(`${BASE}?toybox=aquarium&story`); await page.waitForSelector('.place-card');
    check('a chapter\'s own page opens on the story', (await line())[1].includes(ROUTE.aquarium.title));
    await page.click('.place-card[data-value="aquarium"]'); await Promise.all([page.waitForURL(u => /toybox=aquarium/.test(u) && !/story/.test(u)), page.click('#start-menu [data-action="start"]')]);
    check('the same place as a mission of its own leaves the story', true);
    await page.context().close();
});
const LANES = Number(process.env.LANES ?? 3);
await Promise.all(Array.from({ length: LANES }, async () => { while (jobs.length) await jobs.shift()().catch(e => check('a part of the test ran to its end', false, e.message)); }));
check('no errors on the pages', !errors.length, errors);
await browser.close(); server.kill();
console.log(failures ? `\n${failures} failed` : '\nall passed'); process.exit(failures ? 1 : 0);
