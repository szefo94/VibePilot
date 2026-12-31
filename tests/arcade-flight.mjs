// Arcade flight (src/player/arcade.js) beside the classic model, in a browser: what taps, turns, the throttle and the mouse
// do in each, and that multiplayer always flies the classic one. `npm run test:arcade-flight`; BROWSER_PATH as in browser-probes.mjs.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const PORT = 8793, BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(query, model = 'classic') {
    const page = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage();
    await page.addInitScript(m => localStorage.setItem('vibepilot_settings', JSON.stringify({ flightToybox: m, flightIslands: m })), model);
    page.on('pageerror', e => check(`${query}: no page error`, false, e.message));
    await page.addInitScript(() => { const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); });
    await page.goto(`${BASE}?${query}`);
    if (query === 'mp') { await wait(1500); return page; }
    for (let i = 0; i < 150; i++, await wait(200)) if (await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false)) break;
    await page.evaluate(() => { window.__hold = true; });
    return page;
}
/** Every manoeuvre, flown on this page one 60 fps step at a time, high over the playground. Angles in degrees, times in seconds. */
const fly = page => page.evaluate(async () => {
    const [{ updatePhysics }, { state }, { plane }, { keys }] = await Promise.all(['player/flight.js', 'state.js', 'player/plane.js', 'input.js'].map(m => import(`/src/${m}`)));
    const V = THREE.Vector3, deg = r => Math.round(r * 1800 / Math.PI) / 10, nose = () => new V(0, 0, 1).applyQuaternion(plane.quaternion);
    const bank = () => { const l = new V(1, 0, 0).applyQuaternion(plane.quaternion), u = new V(0, 1, 0).applyQuaternion(plane.quaternion); return deg(Math.atan2(l.y, u.y)); };
    const height = state.planeHP; // (nothing here may cost any)
    const start = (speed = 0.8) => { for (const k in keys) keys[k] = false; plane.position.set(-600, 200, -600); plane.quaternion.setFromAxisAngle(new V(0, 1, 0), Math.PI / 4); plane.updateMatrixWorld(true); state.pitchRate = state.rollRate = state.yawRate = 0; state._mouseNDC.x = state._mouseNDC.y = 0; updatePhysics(1); state.speed = speed; };
    // (pinned to one spot: only the attitude is of interest, and no manoeuvre may reach a wall)
    const step = (n, each) => { for (let i = 0; i < n; i++) { const p = plane.position.clone(); each?.(i); updatePhysics(1); state._mouseNDC.x *= 0.972; state._mouseNDC.y *= 0.972; /* (main.js: the classic cursor drifts back) */ plane.position.copy(p); } };
    const mouse = (x, y) => { window.dispatchEvent(new MouseEvent('mousemove', { clientX: innerWidth / 2 + x, clientY: innerHeight / 2 + y, movementX: x, movementY: y })); };
    const out = {};
    // Five short taps of an arrow, 0.1 s down and 0.3 s up, then two seconds hands off
    for (const [name, key, read] of [['pitch', 'pitchUp', () => deg(Math.asin(nose().y))], ['roll', 'rollLeft', bank]]) {
        start(); step(120, i => { keys[key] = i % 24 < 6; }); keys[key] = false; const after = read(); step(120); out[`${name}Taps`] = [after, read()];
    }
    start(); let n = 0, turned = 0; keys.pitchUp = true; while (turned < Math.PI && n < 900) { const f = nose(); step(1); turned += f.angleTo(nose()); n++; } out.halfLoop = n / 60;
    start(); n = 0; turned = 0; keys.rollRight = true; while (turned < 2 * Math.PI && n < 900) { step(1); turned += Math.abs(state.rollRate); n++; } out.fullRoll = n / 60;
    start(0.3); n = 0; keys.throttleUp = true; while (state.speed < 0.75 && n < 900) { step(1); n++; } out.toFullSpeed = n / 60;
    step(200); out.top = Math.round(state.speed * 60); keys.throttleUp = false; step(300); out.handsOff = Math.round(state.speed * 60);
    // Nitro on top of all that, for as long as it lasts, and a dive with it; what a shot from it does
    start(); step(300); const { nitro } = await import('/src/player/nitro.js'), { muzzleSpeed } = await import('/src/player/flightMode.js');
    keys.nitro = true; let most = 0, slowest = Infinity; step(170, () => { most = Math.max(most, state.speed); slowest = Math.min(slowest, muzzleSpeed() - state.speed); }); out.nitro = { top: Math.round(most * 60), left: nitro.charge, shots: slowest };
    step(400); out.nitro.after = Math.round(state.speed * 60); out.nitro.held = nitro.charge; keys.nitro = false; step(1); keys.nitro = true; step(60); out.nitro.again = nitro.on; keys.nitro = false;
    // The mouse: one push to the right, then it lies still for three seconds
    start(); const from = nose(); for (let i = 0; i < 10; i++) { mouse(classicStep(i), 0); step(1); } const early = deg(from.angleTo(nose())); step(180); const at = deg(from.angleTo(nose())); step(120); out.mouse = { early, after3s: at, after5s: deg(from.angleTo(nose())), bank: bank() };
    function classicStep(i) { return window.__arcade ? 25 : (i + 1) * 20; } // (a movement, or a place on the screen)
    // … a swipe far beyond what the view can show, six times over: it turns on and on
    if (window.__arcade) { start(); turned = 0; for (let i = 0; i < 90; i++) { if (i < 60) mouse(60, 0); const f = nose(); step(1); turned += f.angleTo(nose()); } out.swipe = deg(turned); }
    // … and a knock of a few pixels after a bank set with the keys
    start(); keys.rollLeft = true; step(20); keys.rollLeft = false; step(60); const b = bank(); mouse(4, 0); step(120); out.knock = [b, bank()];
    out.hp = state.planeHP === height; start();
    return out;
});

const classic = await open('toybox=playground&seed=5&autostart'), old = await fly(classic);
const page = await open('toybox=playground&seed=5&autostart', 'arcade'); await page.evaluate(() => { window.__arcade = true; });
const now = await fly(page);
console.log('classic', JSON.stringify(old)); console.log('arcade ', JSON.stringify(now));
check('classic: taps are taken back by the levelling (what the proposal is about)', Math.abs(old.pitchTaps[1]) < 5 && Math.abs(old.rollTaps[1]) < 5, [old.pitchTaps, old.rollTaps]);
check('arcade: taps add up and stay', Math.abs(now.pitchTaps[0]) > 20 && Math.abs(now.pitchTaps[1] - now.pitchTaps[0]) < 3 && Math.abs(now.rollTaps[0]) > 40 && Math.abs(now.rollTaps[1] - now.rollTaps[0]) < 5, [now.pitchTaps, now.rollTaps]);
check('arcade: half a loop, a roll and full speed all take less time', now.halfLoop < old.halfLoop && now.fullRoll < old.fullRoll && now.toFullSpeed < old.toFullSpeed);
check('arcade: it cruises by itself, faster than the classic top speed', now.handsOff === 60 && now.top === 90 && now.handsOff > old.top - 1);
for (const [name, o] of [['classic', old], ['arcade', now]]) {
    check(`${name}: nitro is a good deal faster than full throttle, and it runs out`, o.nitro.top > o.top * 1.35 && o.nitro.left < 0.1 && o.nitro.after <= o.top + 1, [o.top, o.nitro]);
    check(`${name}: no shot is overtaken on nitro; let go and pressed again it burns again`, o.nitro.shots > 0.4 && o.nitro.again, o.nitro);
}
check('arcade: the plane goes where the mouse pointed and stays, wings level', Math.abs(now.mouse.after3s - 40) < 3 && Math.abs(now.mouse.after5s - now.mouse.after3s) < 1 && Math.abs(now.mouse.bank) < 2, now.mouse);
check('arcade: a long swipe keeps it turning', now.swipe > 150, now.swipe);
check('arcade: a knock of the mouse does not level the wings', Math.abs(now.knock[1] - now.knock[0]) < 3, now.knock);
const mode = p => p.evaluate(async () => (await import('/src/player/flightMode.js')).arcade());
check('each page flies the model its setting names', !await mode(classic) && await mode(page));
// The switch and the key list, with the page's own loop running
const live = await open('toybox=playground&seed=5&autostart', 'arcade'); await live.evaluate(() => { window.__hold = false; });
await live.close(); const real = await (await browser.newContext({ viewport: { width: 1100, height: 700 } })).newPage(); real.on('pageerror', e => check('no page error', false, e.message));
await real.goto(`${BASE}?toybox=playground&seed=5&autostart`); await wait(4000);
await real.evaluate(async () => { const { setSetting } = await import('/src/core/settings.js'); setSetting('fullHud', true); setSetting('hintsSeen', ''); }); await wait(300); // the list keeps clear of the radar; the controls hint, asked for
const set = () => real.evaluate(async () => ({ ...(({ flightToybox, flightIslands, showKeys }) => ({ flightToybox, flightIslands, showKeys }))((await import('/src/core/settings.js')).settings), stored: JSON.parse(localStorage.getItem('vibepilot_settings') ?? '{}').flightToybox ?? null }));
const panel = () => real.evaluate(() => { const e = document.getElementById('first-flight-hint'), r = e.getBoundingClientRect(), m = document.getElementById('minimap')?.getBoundingClientRect(); return { on: e.offsetParent !== null || getComputedStyle(e).display !== 'none', pinned: e.classList.contains('pinned'), rows: e.querySelectorAll('li').length, text: e.innerText, bottom: Math.round(r.bottom), mapTop: m ? Math.round(m.top) : null }; });
check('a new player flies arcade in the Toybox and classic on the islands', (s => s.flightToybox === 'arcade' && s.flightIslands === 'classic')(await set()), await set());
check('the first-flight hint speaks of boost and brake', /W boost/.test((await panel()).text));
const store = () => real.evaluate(async () => { const { nitro } = await import('/src/player/nitro.js'), row = document.getElementById('nitro-bar').closest('.ammo-row'); return { on: nitro.on, charge: nitro.charge, seen: row.offsetParent !== null, key: row.querySelector('kbd').textContent, says: row.innerText.replace(/\s+/g, ' ') }; });
const rested = await store(); await real.keyboard.down('Shift'); await wait(900); const lit = await store(); if (process.argv[2]) await real.screenshot({ path: `${process.argv[2]}/nitro.png` }); await real.keyboard.up('Shift'); await wait(300); const unlit = await store();
check('Shift burns the nitro, and the panel shows it', !rested.on && lit.on && lit.charge < rested.charge && lit.seen && lit.key === 'L Shift' && !unlit.on, [rested, lit, unlit]);
await real.keyboard.press('KeyL'); await wait(700); const list = await panel();
if (process.argv[2]) await real.screenshot({ path: `${process.argv[2]}/keys.png` });
check('L opens the full list, in arcade words, clear of the minimap', list.on && list.pinned && list.rows === 20 && /Boost while held/.test(list.text) && !/Napalm/.test(list.text) && (list.mapTop === null || list.bottom <= list.mapTop), list);
await real.keyboard.press('KeyY'); await wait(700); const s2 = await set(), l2 = await panel();
check('Y switches the Toybox only, keeps the choice, and the list follows', s2.flightToybox === 'classic' && s2.stored === 'classic' && s2.flightIslands === 'classic' && /Speed up/.test(l2.text), s2);
await real.keyboard.press('KeyL'); await wait(500); check('L closes it again', !(await panel()).on && !(await set()).showKeys);
const paced = await real.evaluate(async () => { const { _toyboxDebug: T } = await import('/src/toybox/index.js'); return [T.run.times[0], T.run.quick[0], T.run.quickRate]; });
check('arcade seconds counted for more, and stopped doing so in classic flight', paced[1] > 0 && paced[1] < paced[0] * 0.7 && paced[2] === 0, paced);
const mp = await open('mp', 'arcade'); check('multiplayer never flies arcade', !await mode(mp));
check('… and has no nitro', await mp.evaluate(async () => !(await import('/src/player/nitro.js')).hasNitro()));

await browser.close(); server.kill();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
