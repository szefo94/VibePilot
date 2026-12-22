// Toybox missions in a browser (src/toybox): the start menu's places, every mission flown from start to finish by a
// scripted pilot (tests/helpers/toyboxPilot.mjs), crash and respawn, the clock, the results and saved stars, phone layout.
// Run with `npm run test:toybox-browser`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
//   node tests/toybox-browser.mjs --shots=DIR   also saves a screenshot of each layout
// Pages are opened with ?seed, and flown with the page's own loop on hold, one 60 fps step at a time: a flight is the
// same on every run and does not depend on how fast this machine draws.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { flyMission } from './helpers/toyboxPilot.mjs';

const shots = process.argv.find(a => a.startsWith('--shots='))?.slice(8), PORT = 8791, BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(query, { context = {}, flying = true } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 640, height: 400 }, ...context }), page = await ctx.newPage();
    page.on('pageerror', e => errors.push(`${query}: ${e.message}`));
    await page.addInitScript(() => { // window.__hold: the page's loop waits, a test steps the simulation
        const raf = window.requestAnimationFrame.bind(window), waiting = [];
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) waiting.push(f); else f(t); });
        window.__release = () => { window.__hold = false; waiting.splice(0).forEach(f => raf(f)); };
    });
    await page.goto(`${BASE}?${query}`);
    if (flying) await ready(page);
    return page;
}
async function ready(page) {
    for (let i = 0; i < 150; i++, await wait(200)) if (await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false)) return;
    throw new Error('the place was not entered');
}
const debug = (page, fn, arg) => page.evaluate(`import('/src/toybox/index.js').then(async m => (${fn})(m._toyboxDebug, ${JSON.stringify(arg ?? null)}))`);

async function menu() {
    const page = await open('toybox=sandbox', { flying: false });
    await page.waitForSelector('.place-card');
    const seen = await page.evaluate(() => ({ cards: [...document.querySelectorAll('.place-card')].map(b => [b.dataset.value, b.getAttribute('aria-pressed'), b.querySelector('.place-stars').textContent]), kind: document.querySelector('[data-action="map-kind"][aria-pressed="true"]').dataset.value,
        difficulty: getComputedStyle(document.querySelector('.difficulty-toggle')).display, summary: document.querySelector('.start-summary').textContent }));
    check('menu: three places, the page\'s one pressed, no stars yet', seen.cards.length === 3 && seen.cards[1][1] === 'true' && seen.cards.every(c => c[2] === '☆☆☆') && seen.kind === 'toybox', seen);
    check('menu: no difficulty to choose, the summary names the place', seen.difficulty === 'none' && seen.summary === 'Farm sandbox · Mission', seen.summary);
    await Promise.all([page.waitForURL(/toybox=playground/), page.click('.place-card[data-value="playground"]')]);
    await page.waitForSelector('.place-card');
    await Promise.all([page.waitForURL(u => !u.search.includes('toybox')), page.click('[data-action="map-kind"][data-value="islands"]')]);
    await page.waitForSelector('.map-pick');
    check('menu: back on the islands there are no places and the difficulty returns', await page.evaluate(() => document.querySelector('.place-list').hidden && !document.querySelector('.difficulty-toggle').hidden && !performance.getEntriesByType('resource').some(r => /toybox\/(index|places|scenery)\.js/.test(r.name))));
    await page.context().close();
}

async function mission(place) {
    const page = await open(`toybox=${place}&seed=5&autostart`);
    await page.evaluate(() => { window.__hold = true; });
    const r = await page.evaluate(flyMission, { limit: 900, skill: 0.7 });
    check(`${place}: the scripted pilot finishes the mission`, r.done && r.stars >= 1, r);
    const end = await page.evaluate(async () => {
        const { simulate } = await import('/src/game/simulation.js'), { state } = await import('/src/state.js');
        for (let i = 0; i < 300 && !state.isGameOver; i++) simulate(1);
        const el = document.getElementById('toybox-results');
        return { over: state.isGameOver, on: el?.querySelectorAll('.tb-final .on').length, rows: el?.querySelectorAll('tr').length, focus: document.activeElement?.textContent, next: !el?.querySelector('.tb-next').hidden,
            saved: JSON.parse(localStorage.getItem('vibepilot_toybox')), score: localStorage.getItem('vibepilot_hs') };
    });
    check(`${place}: results with the stars earned, saved for the menu`, end.over && end.on === r.stars && end.rows === 5 && end.saved[place]?.stars === r.stars && end.saved[place].points === r.points, end);
    check(`${place}: it leaves the islands' best score alone`, end.score === null);
    check(`${place}: ${place === 'playground' ? 'the last place has no next' : 'the next place is offered'}`, end.next === (place !== 'playground'));
    await page.evaluate(() => window.__release());
    if (place === 'room') {
        if (shots) { await page.setViewportSize({ width: 1280, height: 720 }); await wait(1500); await page.screenshot({ path: `${shots}/results.png` }); }
        await Promise.all([page.waitForURL(/toybox=sandbox/), page.click('.tb-next')]);
        await ready(page);
        check('room: Next flies the next place', await debug(page, 'T => T.place.id === "sandbox" && T.run.task === 0'));
        await page.goto(`${BASE}?toybox=room`);
        await page.waitForSelector('.place-card');
        const stars = await page.textContent('.place-card[data-value="room"] .place-stars');
        check('room: the menu shows the stars', stars.split('★').length - 1 === r.stars, stars);
    }
    await page.context().close();
}

async function crashes() {
    const page = await open('toybox=playground&seed=5&autostart');
    await page.evaluate(() => { window.__hold = true; });
    const r = await debug(page, `async T => {
        const [{ simulate }, { plane }, { state }] = await Promise.all(['game/simulation.js', 'player/plane.js', 'state.js'].map(m => import('/src/' + m)));
        const step = n => { for (let i = 0; i < n; i++) simulate(1); };
        for (const b of T.marbles()) b.at.y += 5000; // nothing to collect meanwhile
        step(200);
        const t0 = T.run.times[0];
        plane.position.set(-475, 60, 105); step(3); // a leg of the slide
        const down = state._playerDown, crashes = T.run.crashes;
        step(100);
        const back = !state._playerDown, hp = state.planeHP, at = plane.position.toArray().map(Math.round), counted = T.run.times[0] - t0;
        // A swing's seat, once the spawn protection is over
        step(200);
        const m = T.map.movers[0]; let hit = false;
        for (let i = 0; i < 400 && !hit; i++) { plane.position.set(m.x, -50 + m.top - m.length + 2, m.z); state.speed = 0.02; simulate(1); hit = state._playerDown; }
        return { down, crashes, back, hp, at, counted, hit, total: T.run.crashes };
    }`);
    check('a crash is a wreck, then a new plane at a start pose; the clock runs on', r.down && r.crashes === 1 && r.back && r.hp === 100 && Math.abs(r.counted - 103 / 60) < 0.1, r);
    check('a moving swing is solid', r.hit && r.total === 2, r.total);
    const arrows = await debug(page, `async T => {
        const [{ pointAt }, { camera }] = await Promise.all(['toybox/hud.js', 'core/scene.js'].map(m => import('/src/' + m))), V = THREE.Vector3;
        camera.updateMatrixWorld();
        const look = (x, y, z) => { pointAt(new V(x, y, z).applyMatrix4(camera.matrixWorld)); const el = document.getElementById('toybox-pointer'), r = parseFloat(el.querySelector('.tb-arrow').style.transform.split('rotate(')[1]); return [el.classList.contains('out'), Math.round(Math.atan2(Math.sin(r), Math.cos(r)) * 180 / Math.PI)]; };
        return { ahead: look(0, 0, -200)[0], right: look(300, 0, -50), left: look(-300, 0, -50), rightBehind: look(300, 0, 50), above: look(0, 300, -50) };
    }`);
    check('the pointer: a ring ahead, at the edge an arrow the way to turn', !arrows.ahead && ['right', 'left', 'rightBehind', 'above'].every(k => arrows[k][0]) && arrows.right[1] === 90 && arrows.left[1] === -90 && arrows.rightBehind[1] === 90 && arrows.above[1] === 0, arrows);
    const paused = await debug(page, `async T => {
        const { setPaused } = await import('/src/game/session.js'), t = T.run.times[0];
        setPaused(true); window.__release(); await new Promise(r => setTimeout(r, 700));
        const still = T.run.times[0] === t; setPaused(false); return still;
    }`);
    check('a pause costs no time', paused);
    await page.context().close();
}

/** Rectangles of what is on screen, to see that nothing covers anything else. */
const overlap = (a, b) => a && b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
async function layout(tag, context, place) {
    const page = await open(`toybox=${place}&seed=5&autostart&invulnerable`, { context });
    await page.evaluate(() => localStorage.setItem('vibepilot_first_flight', '1'));
    // To the boss at once: the fullest screen a mission has
    await debug(page, 'T => { T.marbles().forEach(m => { m.at.copy(T.marbles()[0].at); }); T.run.marbles = 99; }');
    await wait(1500);
    await debug(page, 'T => { T.targets().forEach(u => { u.hp = 0; u.group.visible = false; }); }');
    for (let i = 0; i < 40 && !(await debug(page, 'T => T.run.task === 2')); i++) await wait(200);
    await page.click('#first-flight-hint button', { timeout: 2000 }).catch(() => {});
    await wait(3200);
    const rects = await page.evaluate(() => Object.fromEntries(['#toybox-hud', '#boss-frame', '#ammo-hud', '#minimap-container', '#touch-controls [data-tap="missile"]', '#touch-controls [data-tap="bomb"]'].map(s => { const el = document.querySelector(s), r = el?.getBoundingClientRect(); return [s, r && r.width && getComputedStyle(el).display !== 'none' ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null]; })));
    const names = Object.keys(rects).filter(k => rects[k]), bad = names.flatMap((a, i) => names.slice(i + 1).filter(b => overlap(rects[a], rects[b])).map(b => `${a} × ${b}`));
    check(`${tag}: strip, boss bar, ammo and minimap do not cover each other`, rects['#toybox-hud'] && rects['#boss-frame'] && !bad.length, bad.length ? { bad, rects } : undefined);
    if (shots) await page.screenshot({ path: `${shots}/${tag}-${place}.png` });
    await page.context().close();
}

// (the MSL and BOMB buttons of the phone reach towards the middle: the boss's bar must stay clear of them)
const phone = { viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const guard = (name, job) => job.catch(e => check(name, false, String(e.message ?? e).slice(0, 400)));
await Promise.all([guard('menu', menu()), guard('crashes', crashes()), ...['room', 'sandbox', 'playground'].map(p => guard(p, mission(p)))]);
await Promise.all([guard('desktop', layout('desktop', { viewport: { width: 1280, height: 720 } }, 'room')), guard('phone', layout('phone', phone, 'sandbox'))]);
check('no page errors', !errors.length, errors.length ? errors.slice(0, 5) : undefined);
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
