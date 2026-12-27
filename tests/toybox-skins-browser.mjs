// The high fantasy maps' own menus and flight display (src/toybox/skins/*) in a browser: put on at Whitebell only, nothing in it
// off the screen or in the way, the weapon tiles follow the ammunition, and the keyboard still finds its way round the menus.
// Run with `npm run test:toybox-skins`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
import { spawn } from 'node:child_process';
import { chromium, devices } from 'playwright-core';

const PORT = Number(process.env.TEST_PORT ?? 8811), BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [], check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

/** Opens a page and waits for the place; at the `menu` nothing is built before Start (game/worldLoad.js), so there for the skin's wearer. */
async function open(query, context = { viewport: { width: 1280, height: 720 } }, menu = false) {
    const page = await (await browser.newContext({ locale: 'pl-PL', ...context })).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('vibepilot_first_flight', '1'));
    await page.goto(`${BASE}?${query}&seed=5`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async menu => (menu ? document.body.classList.contains('skin') : !!(await import('/src/world/solidWorld.js')).solidWorld()), menu).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => (await import('/src/core/settings.js')).setSetting('fullHud', true)); // every panel there is
    return page;
}
/** What the skin has put where: boxes on the screen, and which pairs of them cover each other. */
const layout = page => page.evaluate(() => {
    const boxes = {};
    for (const s of ['#toybox-hud', '#ammo-hud', '#minimap-container', '#motion-indicator', '.tc-weapons button', '.tc-system button']) [...document.querySelectorAll(s)].forEach((el, i) => { const b = el.getBoundingClientRect(); if (b.width && getComputedStyle(el).visibility !== 'hidden') boxes[`${s} ${i}`] = b; });
    const names = Object.keys(boxes), off = names.filter(n => boxes[n].left < 0 || boxes[n].top < 0 || boxes[n].right > innerWidth || boxes[n].bottom > innerHeight), over = [];
    names.forEach((a, i) => names.slice(i + 1).forEach(b => { const p = boxes[a], q = boxes[b]; if (a.startsWith('.tc') && b.startsWith('.tc')) return; if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) over.push([a, b]); }));
    return { seen: names.length, off, over };
});
const drawn = page => page.waitForSelector('body.skin-drawn', { state: 'attached', timeout: 60000 }).then(() => true, () => false);

async function menus() {
    const page = await open('toybox=whitebell', undefined, true);
    check('Whitebell wears the ashen skin and its pictures are drawn', await drawn(page) && await page.evaluate(() => document.body.classList.contains('skin-ashen')));
    await page.evaluate(() => document.getElementById('splash-screen')?.click()); await wait(1500);
    const framed = await page.evaluate(() => [...document.querySelectorAll('.menu-screen')].map(m => [m.id, !!m.querySelector(':scope > .sk-panel'), [...m.children].filter(c => !c.matches('.sk-panel, #start-title')).length]));
    check('every menu holds one framed panel and nothing beside it', framed.length >= 2 && framed.every(([, panel, loose]) => panel && !loose), framed);
    const walk = [];
    for (const key of ['Tab', 'Tab']) { await page.keyboard.press(key); walk.push(await page.evaluate(() => document.activeElement?.textContent.trim().slice(0, 20))); }
    check('Tab goes from button to button in the panel', walk[0] !== walk[1] && await page.evaluate(() => !!document.activeElement.closest('.sk-panel')), walk);
    const lit = await page.evaluate(() => { const b = document.querySelector('.start-tabs [aria-pressed="true"]'); return getComputedStyle(b).borderImageSource === getComputedStyle(document.documentElement).getPropertyValue('--sk-btnon'); });
    check('the tab one is on has the lit button', lit);
    await page.close();
}

async function flight() {
    const page = await open('toybox=whitebell&autostart'); await drawn(page); await wait(1500);
    const at = await layout(page);
    check('in flight nothing is off the screen or over something else', at.seen >= 4 && !at.off.length && !at.over.length, at);
    const tiles = () => page.evaluate(() => [...document.querySelectorAll('.ammo-row[data-weapon]')].map(r => ({ weapon: r.dataset.weapon, key: r.querySelector('kbd').textContent, rounds: r.querySelector('em').textContent, ready: Number(r.style.getPropertyValue('--ready')), empty: r.classList.contains('empty') })));
    const full = await tiles();
    check('each weapon has its key and its rounds', full.length === 4 && full.every(t => t.key && Number(t.rounds) > 0 && t.ready === 1), full);
    await page.evaluate(async () => { const { state } = await import('/src/state.js'); state.bombAmmo = 0; state.bombReloadTimer = 6000; state.planeHP = 20; });
    await page.waitForFunction(() => document.querySelector('.ammo-row.empty') && document.querySelector('.sk-hp.low'), null, { timeout: 20000 }).catch(() => {});
    await page.evaluate(async () => { const { state } = await import('/src/state.js'); state.bombReloadTimer = 3000; });
    await page.waitForFunction(() => Math.abs(document.querySelector('.ammo-row.empty')?.style.getPropertyValue('--ready') - 0.5) < 0.1, null, { timeout: 20000 }).catch(() => {});
    const half = (await tiles()).find(t => t.weapon === 'bomb'), hp = await page.evaluate(() => [document.querySelector('.sk-hp').className, document.querySelector('.sk-hp b').textContent]);
    check('an empty one counts down and uncovers as it is reloaded', half.empty && Math.abs(half.ready - 0.5) < 0.1 && Number(half.rounds) > 0, half);
    check('the mount\'s health is named, and warns when low', /low/.test(hp[0]) && /^Wiwerna\d+$/.test(hp[1]), hp);
    await page.keyboard.press('Escape'); await wait(600);
    const paused = await page.evaluate(() => ({ focus: document.activeElement?.closest('#paused') !== null, map: getComputedStyle(document.getElementById('minimap-container')).visibility }));
    check('pause: a button has the focus and the radar is put away', paused.focus && paused.map === 'hidden', paused);
    await page.evaluate(async () => { const hud = await import('/src/toybox/hud.js'), { PLACE } = await import('/src/toybox/places.js'); document.getElementById('paused').style.display = 'none'; hud.showResults({ place: PLACE, stars: 2, points: 78, seconds: 251, rows: [], record: true, next: null, cap: 300 }); });
    const results = await page.evaluate(() => { const r = document.getElementById('toybox-results'); return r && { panel: !!r.querySelector(':scope > .sk-panel'), focus: r.contains(document.activeElement) }; });
    check('results: framed as they are made, and a button keeps the focus', !!results?.panel && results.focus, results);
    await page.close();
}

async function phone() {
    const page = await open('toybox=whitebell&autostart', devices['iPhone 13 landscape']); await drawn(page); await wait(1500);
    const at = await layout(page);
    check('phone: nothing is off the screen or over something else', at.seen >= 8 && !at.off.length && !at.over.length, at);
    const pictures = await page.evaluate(() => [...document.querySelectorAll('.tc-weapons button')].filter(b => b.offsetParent && b.querySelector('.tc-rounds')?.textContent).map(b => [b.dataset.tap ?? b.dataset.hold, /^url\("blob:/.test(getComputedStyle(b).backgroundImage), b.offsetWidth]));
    check('phone: each weapon\'s button has its picture and is wide enough for a thumb', pictures.length === 4 && pictures.every(([, picture, wide]) => picture && wide >= 44), pictures);
    await page.close();
}

async function others() {
    const page = await open('toybox=playground&autostart'); await wait(500);
    const plain = await page.evaluate(() => ({ skin: document.body.className.includes('skin'), panels: document.querySelectorAll('.sk-panel, .sk-hp').length, sheet: [...document.styleSheets].some(s => s.href?.includes('skins.css')) }));
    check('another place keeps the common look', !plain.skin && !plain.panels && !plain.sheet, plain);
    await page.close();
}

// Two pages at a time: more of them starve each other
await Promise.all([menus().then(others), flight().then(phone)]);
check('no page errors', !errors.length, errors);
await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
