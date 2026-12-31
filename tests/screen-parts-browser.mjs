// Which panels stand on the screen (src/ui/screenParts.js) in a browser: a clean screen at the start, what matters showing by
// itself, the key for everything, the switches in Settings and that they last.
// Run with `npm run test:screen`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
/* global S: writable -- the game state, set by open() */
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

const PANELS = ['#minimap-container', '#hp-display', '#score-display', '#ammo-hud', '#motion-indicator', '#target-info', '#rival-panel', '#objective', '#toybox-hud', '#toybox-hud .tb-clock', '#toybox-hud .tb-title'];
/** The panels that can be seen. */
const seen = page => page.evaluate(list => list.filter(s => document.querySelector(s)?.getClientRects().length > 0), PANELS);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function open(query, context = { viewport: { width: 1000, height: 640 } }, stored = { graphics: 'low', muted: true }) {
    const page = await (await browser.newContext(context)).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(s => { if (!localStorage.getItem('vibepilot_settings')) localStorage.setItem('vibepilot_settings', JSON.stringify({ language: 'en', ...s })); }, stored);
    const ready = async () => { await page.waitForFunction(async () => (await import('/src/state.js')).state._gameElapsed > 20, null, { timeout: 60000, polling: 250 }); };
    await page.goto(`${BASE}${query}`); await ready();
    await page.evaluate(async () => { window.S = (await import('/src/state.js')).state; });
    return { page, ready };
}

{ // the islands
    const { page, ready } = await open('?autostart&seed=5');
    check('islands: only the objective and the weapons at the start', same(await seen(page), ['#ammo-hud', '#objective']), await seen(page));
    await page.evaluate(() => { S.planeHP -= 5; }); await wait(400);
    check('health shows after a hit', (await seen(page)).includes('#hp-display'));
    await page.waitForFunction(() => !document.body.classList.contains('hp-matters'), null, { timeout: 20000 });
    check('and goes again', !(await seen(page)).includes('#hp-display'));
    await page.evaluate(() => { S.planeHP = S.maxHP * 0.4; }); await wait(400);
    await page.waitForTimeout(3500);
    check('it stays while low', (await seen(page)).includes('#hp-display'));
    await page.evaluate(async () => { (await import('/src/core/settings.js')).setSetting('hudWeapons', false); S.planeHP = S.maxHP; S.gunAmmo = 0; S.gunReloadTimer = 600; }); await wait(400);
    const deck = await page.evaluate(() => [...document.querySelectorAll('.ammo-row')].filter(r => r.getClientRects().length).map(r => r.querySelector('.ammo-fill').id));
    check('an empty gun shows its row alone', same(deck, ['gun-bar']), deck);
    await page.evaluate(async () => (await import('/src/core/settings.js')).setSetting('hudWeapons', true));
    await page.keyboard.press('Digit0'); await wait(300);
    const all = await seen(page);
    check('the key shows everything', ['#minimap-container', '#hp-display', '#score-display', '#ammo-hud', '#motion-indicator', '#target-info', '#rival-panel', '#objective'].every(s => all.includes(s)), all);
    const ink = () => page.evaluate(() => { const c = document.getElementById('minimap'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 400) if (d[i]) n++; return n; });
    await wait(600); check('the radar is drawn once it is on', await ink() > 0);
    await page.keyboard.press('Digit0'); await wait(300);
    check('and puts it away', !(await seen(page)).includes('#minimap-container'));
    await page.evaluate(async () => (await import('/src/game/session.js')).setPaused(true));
    await page.click('#paused [data-action="settings"]'); await page.click('#settings-screen > summary'); await page.click('[data-setting="hudRadar"]');
    await page.reload(); await ready();
    check('a panel switched on lasts, alone', same(await seen(page), ['#minimap-container', '#ammo-hud', '#objective']), await seen(page));
    await page.context().close();
}
{ // a Toybox place
    const { page } = await open('?toybox=room&autostart&seed=5');
    await page.waitForFunction(() => document.querySelector('.tb-title')?.getClientRects().length > 0, null, { timeout: 60000 }); // the flight in comes first
    check('toybox: only the task and the weapons at the start', same(await seen(page), ['#ammo-hud', '#toybox-hud', '#toybox-hud .tb-title']), await seen(page));
    const strip = await page.evaluate(async () => {
        const { updateHud } = await import('/src/toybox/hud.js'), out = [], base = { seconds: 60, overtime: false, title: 'x', note: '', count: '', share: 0.5, toys: 0 };
        const look = s => { updateHud({ ...base, ...s }); out.push(document.querySelector('.tb-clock').getClientRects().length > 0); };
        look({ stars: 3, left: 40 }); look({ stars: 3, left: 10 }); look({ stars: 2, left: 90 }); look({ stars: 2, left: 90, seconds: 70 });
        return out;
    });
    check('the stars and the clock come when a star is about to go, and as it goes', same(strip, [false, true, true, false]), strip);
    await page.context().close();
}
{ // what to press for each weapon, and a flight without any aids
    const { page } = await open('?autostart&seed=5');
    const deck = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ammo-row')].filter(r => r.getClientRects().length).map(r => [r.querySelector('.ammo-label').textContent, r.querySelector('kbd').textContent])));
    const keys = await deck();
    check('each weapon has its key', same(keys, { GUN: 'Space', BOMB: 'E', MISSILE: 'R', FLARES: 'Q', NAPALM: 'X', NITRO: 'L Shift' }), keys);
    await page.evaluate(async () => (await import('/src/controls/controls.js')).setControls({ keys: { missile: ['Digit7'] } }));
    check('another key bound shows at once', (await deck()).MISSILE === '7', await deck());
    await page.evaluate(async () => (await import('/src/controls/inputMode.js')).notePadInput('steam', true, false));
    const pad = await deck();
    check('a gamepad shows its buttons', same(pad, { GUN: 'R2', BOMB: 'R1', MISSILE: 'L2', FLARES: 'L1', NAPALM: 'A', NITRO: 'B' }), pad);
    check('no controls hint by itself', await page.evaluate(() => document.getElementById('first-flight-hint').hidden));
    const jet = await page.evaluate(async () => { (await import('/src/core/settings.js')).setSetting('hudRadar', true); const w = () => document.getElementById('minimap-container').offsetWidth, plane = w(); document.body.classList.add('own-vehicle'); const vehicle = w(); document.body.classList.remove('own-vehicle'); return { plane, vehicle }; });
    check('the radar is smaller in the plane', jet.plane > 0 && jet.plane < jet.vehicle * 0.85, jet);
    await page.context().close();
}
{ // a profile from before: every panel up, the key list and the reference panels too
    const { page, ready } = await open('?toybox=sandbox&autostart&seed=5', undefined, { fullHud: true, hudWeapons: false, showKeys: true, showReferencePanels: true, hintsSeen: '', graphics: 'low', muted: true });
    const look = () => page.evaluate(async () => { const s = (await import('/src/core/settings.js')).settings; return Object.fromEntries(['fullHud', 'hudRadar', 'hudWeapons', 'hudHealth', 'hudMotion', 'showKeys', 'showReferencePanels', 'hintsSeen'].map(k => [k, s[k]])); });
    const now = await look();
    check('an old profile: the aids go, the rest stays', same(now, { fullHud: false, hudRadar: true, hudWeapons: true, hudHealth: true, hudMotion: false, showKeys: false, showReferencePanels: false, hintsSeen: 'kbm,touch,pad' }), now);
    await page.evaluate(async () => { const { setSetting } = await import('/src/core/settings.js'); setSetting('hudMotion', true); setSetting('hudWeapons', false); });
    await page.reload(); await ready();
    const later = await look();
    check('only once: what the player chooses afterwards lasts', later.hudMotion && !later.hudWeapons, later);
    await page.context().close();
}
{ // a phone
    const { page } = await open('?autostart&seed=5', { ...devices['iPhone 14 Pro landscape'] });
    check('phone: only the objective', same(await seen(page), ['#objective']), await seen(page));
    const covered = await page.evaluate(async () => {
        const { radioSay } = await import('/src/ui/questHud.js');
        radioSay({ name: 'Tower', role: 'Control', color: '#9fe8ff' }, 'A long line, to see how far down the panel of the one who speaks can reach on a small screen.');
        await new Promise(r => setTimeout(r, 4500));
        const box = s => document.querySelector(s).getBoundingClientRect(), a = box('#quest-comms'), sharing = [];
        for (const s of ['.tc-left', '.tc-weapons', '.tc-system', '#objective']) { const b = box(s); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) sharing.push(s); }
        return { shown: a.width > 0, sharing };
    });
    check('phone: who speaks takes the radar\'s place, clear of the controls', covered.shown && !covered.sharing.length, covered);
    await page.context().close();
}
check('no page errors', errors.length === 0, errors);
await browser.close();
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
