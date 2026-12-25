// The game for children (src/game/kids.js) in a browser: the menu, the card that waits, plain words, the slower and kinder flight, the results.
// Run with `npm run test:kids`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs). --shots=<folder> keeps pictures.
import { spawn } from 'node:child_process';
import { chromium, devices } from 'playwright-core';

const PORT = Number(process.env.TEST_PORT ?? 8823), BASE = `http://localhost:${PORT}/index.html`, SHOTS = process.argv.find(a => a.startsWith('--shots='))?.slice(8);
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [], check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
async function open(query, kids = true, context = { viewport: { width: 1280, height: 720 } }) {
    const page = await (await browser.newContext(context)).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(on => { if (!localStorage.getItem('vibepilot_settings')) localStorage.setItem('vibepilot_settings', JSON.stringify({ language: 'pl', graphics: 'low', muted: true, hintsSeen: 'kbm,touch,pad', kids: on })); }, kids);
    await page.goto(`${BASE}${query}`);
    return page;
}
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.jpg`, type: 'jpeg', quality: 88 });
const card = page => page.waitForSelector('#copilot-hud .cp-card:not([hidden])', { timeout: 90000 });
const words = t => t.split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length;

{ // the menu
    const page = await open('?toybox=room&seed=5', false);
    await page.waitForSelector('#start-menu:not([hidden]) .place-card', { timeout: 90000 });
    await page.waitForFunction(() => !document.getElementById('splash-screen'), null, { timeout: 60000 });
    const look = () => page.evaluate(() => ({ first: [...document.querySelectorAll('.place-card')].slice(0, 5).map(b => b.dataset.value), all: document.querySelectorAll('.place-card').length, groups: document.querySelectorAll('.entry-list .mode-group').length, about: document.querySelector('.brief-about').textContent, facts: document.querySelector('.brief-facts').textContent }));
    const before = await look();
    await page.click('[data-action="kids"]'); const after = await look();
    check('off: every place in its old order, with how hard it is', before.groups === 0 && before.first[0] === 'tale' && before.facts.includes('●○○'), before);
    check('on: the easy places come first, and none is missing', after.groups === 3 && after.first.join() === 'room,playground,gamer,classroom,stream' && after.all === before.all, after);
    check('on: a short sentence instead of the long brief', words(after.about) <= 11 && !after.facts.includes('→') && before.facts.includes('→'), after);
    await shot(page, 'menu');
    await page.click('[data-action="kids"]'); check('and off again', (await look()).about === before.about);
    await page.context().close();
}
{ // the flight
    const page = await open('?toybox=room&seed=5&autostart'); await card(page); await wait(400);
    const read = () => page.evaluate(async () => { const { _toyboxDebug: T } = await import('/src/toybox/index.js'); return { t: T.run.t, card: !document.querySelector('#copilot-hud .cp-card').hidden && !document.querySelector('#copilot-hud').hidden, why: document.querySelector('.cp-card span').textContent, how: document.querySelectorAll('.cp-how li').length, note: document.querySelector('.tb-note').textContent }; });
    const a = await read(); await shot(page, 'karta'); await wait(1500); const b = await read();
    check('time stands still under the card', a.card && b.card && a.t === b.t, [a, b]);
    check('it says what the keys do, the first time', a.how === 2, a.how);
    const picture = () => page.evaluate(() => { const c = document.querySelector('.goal-model'), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set(); let sum = 0; for (let i = 0; i < px.length; i += 404) { seen.add(`${px[i] >> 4},${px[i + 1] >> 4},${px[i + 2] >> 4}`); sum += px[i] * (i % 9973); } return { shown: !c.hidden, home: c.parentElement.className || c.parentElement.id, colors: seen.size, sum }; });
    const p = await picture(); await wait(700); const q = await picture();
    check('what is looked for turns on the card', p.shown && p.home === 'cp-card' && p.colors > 3 && p.sum !== q.sum, [p, q]);
    await page.keyboard.down('ArrowLeft'); await wait(2500); const c = await read(); await page.keyboard.up('ArrowLeft');
    check('a key held for steering does not put it away', c.card, c);
    await page.keyboard.press('Space', { delay: 250 }); await page.waitForFunction(() => document.querySelector('#copilot-hud').hidden, null, { timeout: 20000 });
    await wait(1500); const d = await read();
    check('fire does, and the flight goes on', !d.card && d.t > a.t && d.note.length > 3, d);
    const small = await picture(); check('and beside the task in flight', small.shown && small.home === 'toybox-hud' && small.colors > 3, small);
    const pain = await page.evaluate(async () => { const { damagePlayer } = await import('/src/combat/collision.js'), { state } = await import('/src/state.js'); state._graceTimer = 0; state.planeHP = 100; damagePlayer(20, new THREE.Vector3(500, 200, 0)); return 100 - state.planeHP; });
    check('half the damage', pain === 10, pain);
    await page.evaluate(async () => (await import('/src/toybox/index.js'))._toyboxDebug.skip()); await card(page); await wait(400);
    const e = await read(); check('the next task stops it again, without the keys', e.card && e.how === 0, e);
    await page.keyboard.press('Space', { delay: 250 }); await wait(1500); await shot(page, 'lot');
    await page.evaluate(async () => { const { _toyboxDebug: T } = await import('/src/toybox/index.js'), { simulate } = await import('/src/game/simulation.js'); while (!T.run.done) T.skip(); for (let i = 0; i < 400; i++) simulate(1); });
    await page.waitForSelector('#toybox-results', { timeout: 30000 }); await wait(1500); await shot(page, 'wynik');
    const r = await page.evaluate(() => ({ table: document.querySelector('#toybox-results table').getClientRects().length, buttons: [...document.querySelectorAll('#toybox-results button')].filter(x => x.getClientRects().length).map(x => x.textContent) }));
    check('the results: stars and where to go, the next easy place first', r.table === 0 && r.buttons.length === 3 && /plac zabaw/i.test(r.buttons[0]), r);
    await page.context().close();
}
{ // hints that stay, and the bale that made one flicker
    const page = await open('?toybox=barn&seed=5&autostart'); await card(page);
    const n = await page.evaluate(async () => {
        const { updateHud } = await import('/src/toybox/hud.js'), note = document.querySelector('.tb-note'), show = text => { updateHud({ stars: 3, seconds: 1, overtime: false, title: 'x', note: text, count: '', left: null, share: 1, toys: 0 }); return note.textContent; };
        await new Promise(r => setTimeout(r, 3600));
        return [show('One two three four five 1'), show('Six seven eight nine ten'), show('One two three four five 2'), show('NOW: run away from it all')];
    });
    check('a hint stays until it can be read; a count goes on, a shout comes at once', n.join('|') === 'One two three four five 1|One two three four five 1|One two three four five 2|NOW: run away from it all', n);
    await page.context().close();
}
{ // everybody else, and a phone
    const page = await open('?toybox=room&seed=5&autostart', false);
    await page.waitForFunction(async () => (await import('/src/state.js')).state._gameElapsed > 150, null, { timeout: 90000, polling: 300 });
    check('switched off, nothing stops', await page.evaluate(() => document.querySelector('#copilot-hud').hidden && !document.body.classList.contains('kids')));
    await page.context().close();
    const iphone = { ...devices['iPhone 14 landscape'], defaultBrowserType: undefined }, phone = await open('?toybox=room&seed=5&autostart', true, iphone); await card(phone); await wait(900); await shot(phone, 'telefon');
    const box = await phone.evaluate(() => { const r = document.querySelector('#copilot-hud').getBoundingClientRect(); return [r.left >= 0, r.top >= 0, r.right <= innerWidth, r.bottom <= innerHeight, Math.round(r.height), innerHeight]; });
    check('the card fits a phone', box.slice(0, 4).every(Boolean), box);
    await phone.tap('#copilot-hud .cp-card b'); await phone.waitForFunction(() => document.querySelector('#copilot-hud').hidden, null, { timeout: 20000 }).then(() => check('and a tap goes on', true), () => check('and a tap goes on', false));
    await wait(1500); await shot(phone, 'telefon-lot');
    await phone.context().close();
}
check('no page errors', !errors.length, errors);
await browser.close();
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
