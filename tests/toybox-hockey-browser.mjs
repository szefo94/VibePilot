// Hockey on hovercraft (src/toybox/rooms/hockeyPlay.js) in a browser: a whole match with the keys a player has, a lost one, the camera, the card, the waits,
// the co-pilot (a match to five: to two it is down to luck), a phone. Run with `npm run test:toybox-hockey`; --only=match|lost|keys|copilot|phone; BROWSER_PATH as for the others.
/* global H: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const PORT = Number(process.env.TEST_PORT ?? 8842), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',');
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' }); process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(query, settings = {}, device = { viewport: { width: 480, height: 300 } }) {
    const page = await (await browser.newContext(device)).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(s => { localStorage.setItem('vibepilot_first_flight', '1'); if (Object.keys(s).length) localStorage.setItem('vibepilot_settings', JSON.stringify(s)); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(function go(t) { if (window.__hold) raf(go); else f(t); }); }, settings);
    await page.goto(`${BASE}?toybox=hockey&seed=5&autostart${query}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { state }, { keys }, { hockey }, { createBot, LEVELS }, { camera }, W, { vehicle }, { rig }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'input.js', 'toybox/rooms/hockeyPlay.js', 'sim/hockeyBot.js', 'core/scene.js', 'combat/weapons.js', 'player/vehicle.js', 'player/vehicles/hovercraft.js'].map(f => import(`/src/${f}`)));
        const s = hockey(), run = (n = 1) => { for (let i = 0; i < n; i++) { simulate(1); vehicle().camera(1, camera); } }, until = (f, most = 6000) => { let i = 0; while (!f() && i++ < most) run(); return i < most; }, hold = (k, n) => { keys[k] = true; run(n); keys[k] = false; run(2); };
        const press = (plus, minus, v, k) => { keys[plus] = v > k; keys[minus] = v < -k; };
        window.H = { T, s, state, keys, W, camera, rig, run, until, hold,
            /** Somebody at the keys, who thinks like the bot but has only keys: all or nothing. */
            play(level, over, most = 40000) { let bot = createBot(0, LEVELS[level]), of = s.m, n = 0; while (!over() && n++ < most) { if (of !== s.m) { of = s.m; bot = createBot(0, LEVELS[level]); } const q = bot.think(s.m, 1); press('throttleUp', 'throttleDown', q.forward, 0.3); press('yawRight', 'yawLeft', q.turn, 0.25); press('rollRight', 'rollLeft', q.strafe, 0.4); keys.fire = q.shoot; if (q.blow) W.tryFireMissile(); if (q.turbo) W.tryDeployFlares(); run(); } for (const k in keys) keys[k] = false; return n < most; } };
    });
    return page;
}
async function match() {
    const page = await open('&bot=easy&goals=3'), team = await page.evaluate(() => { const { s } = H, at = s.others.map(o => o.model.root.position.x); return { crafts: s.m.crafts.length, minds: s.minds.map(Boolean), levels: s.minds.slice(1).map(b => b.level.look), at, name: document.getElementById('cue-panel').textContent }; }); check('two against two: Iskra beside the player, two rivals, and she is no worse than fair', team.crafts === 4 && team.minds.join() === 'false,true,true,true' && team.levels[1] < team.levels[0] && team.levels[0] === team.levels[2] && team.at[1] < 0 && team.at[0] > 0 && team.at[2] > 0 && /Iskra.*Mrozek, Szron/.test(team.name), team);
    const r = await page.evaluate(() => { const { s, T } = H, over = H.play('good', () => T.run.done || T.run.lost); return { over, done: T.run.done, score: s.m.score, stars: T.result().stars, clock: s.m.clock / 60, time: T.run.times[0], all: T.run.t, crashes: T.run.crashes, hidden: document.getElementById('cue-panel').hidden }; });
    check('a player with the keys wins the match with stars', r.done && r.score[0] === 3 && r.stars >= 1 && !r.crashes && r.hidden, r); check('the clock runs only while the puck is in play', Math.abs(r.time - r.clock) < 1 && r.time < r.all - 6, r); await page.context().close();
}
async function lost() {
    const page = await open('&goals=2&bot=good'), r = await page.evaluate(() => { const { s, T } = H; H.until(() => T.run.lost, 20000); const text = document.getElementById('toybox-lost').textContent, was = s.m.score.join(); H.until(() => !T.run.lost, 1500); H.run(30); return { text, was, losses: T.run.losses, now: s.m.score.join(), time: T.run.times[0], at: [H.rig.t.x, H.rig.t.z], mode: s.m.mode }; });
    check('strong rivals beat a player who does nothing, it says why, and a new match begins', r.text.length > 40 && r.was.endsWith(',2') && r.losses === 1 && r.now === '0,0' && r.time < 1 && r.mode === 'face' && Math.abs(r.at[0] + 200) < 2, r); await page.context().close();
}
async function keys() {
    const page = await open(''), r = await page.evaluate(() => {
        const { s, rig, W, state } = H, card = document.getElementById('cue-rules'), first = !card.hidden, level = s.level; s.minds.fill(null); H.until(() => s.m.mode === 'play'); H.run(3); const away = card.hidden; const him = s.m.crafts[1].t; Object.assign(him, { x: 300, z: 250 });
        const x0 = rig.t.x; H.hold('throttleUp', 40); const drove = rig.t.x - x0, h0 = rig.t.heading; H.hold('yawRight', 20); const right = rig.t.heading - h0; rig.t.vx = rig.t.vz = 0; rig.t.rate = 0; rig.t.heading = Math.PI / 2; const z0 = rig.t.z; H.hold('rollRight', 40); const slipped = rig.t.z - z0;
        Object.assign(rig.t, { x: -100, z: 0, heading: Math.PI / 2, vx: 0, vz: 0, rate: 0 }); Object.assign(s.m.puck, { x: -36, z: 0, vx: 0, vz: 0 }); H.run(5); const has = s.m.crafts[0].has; H.keys.fire = true; H.run(2); const v = s.m.puck.vx, empty = state.gunAmmo, park = () => Object.assign(s.m.puck, { x: -300, z: 200, vx: 0, vz: 0 }); park(); H.run(90); const again = state.gunAmmo; H.keys.fire = false;
        W.tryFireMissile(); H.run(3); const jet = !!rig.jet, blow = state.missileAmmo; H.run(60); const off = !rig.jet; const top = () => { let m = 0; for (let i = 0; i < 70; i++) { H.keys.throttleUp = true; H.run(); m = Math.max(m, Math.hypot(rig.t.vx, rig.t.vz)); } H.keys.throttleUp = false; return m; }; Object.assign(rig.t, { x: -500, z: 100, heading: Math.PI / 2, vx: 0, vz: 0 }); park(); const slow = top(); park(); Object.assign(rig.t, { x: -500, z: 100, heading: Math.PI / 2, vx: 0, vz: 0 }); W.tryDeployFlares(); const fast = top();
        Object.assign(rig.t, { x: 0, z: 0, heading: Math.PI / 2, vx: 0, vz: 0, rate: 0 }); Object.assign(s.m.puck, { x: -300, z: 0, vx: 0, vz: 0 }); s.m.still.t = 0; H.run(60); const ahead = H.camera.position.x; W.tryDropBomb(); H.run(120); const behind = H.camera.position.x;
        return { first, level, away, drove, right, slipped, has, v, empty, again, jet, blow, off, slow, fast, ahead, behind };
    });
    check('the card of rules is there on the first visit, against the weakest rivals, and goes when the puck drops', r.first && r.level === 0 && r.away, r); check('W drives, D turns right, the right arrow slips right', r.drove > 15 && r.right < -0.2 && r.slipped > 10, r);
    check('the key shoots the puck, once for each press, and is ready again', r.has && r.v > 7 && r.empty === 0 && r.again === 1, r); check('the gust and the turbo do what they say', r.jet && r.blow === 0 && r.off && r.fast > r.slow * 1.25, r); check('the camera looks ahead, or at the puck', r.ahead < -100 && r.behind > 100, r); await page.context().close();
}
async function help() {
    const page = await open('', { copilot: 'normal', copilotHelp: 'all' }), r = await page.evaluate(async () => { const { copilot } = await import('/src/player/copilot/mode.js'), { s, T } = H; if (!copilot()) return { off: true }; let shots = 0, was = 0; H.keys.fire = true; H.until(() => { const w = s.m.crafts[0].wait.shot; if (w > was) shots++; was = w; return T.run.done || T.run.lost; }, 40000); return { shots, done: T.run.done, score: s.m.score }; });
    check('with the co-pilot one key, held, plays the match', !r.off && r.shots > 1 && r.score[0] > 0 && r.done, r); await page.context().close();
}
async function phone() {
    const page = await open('', {}, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); await page.evaluate(() => { window.__hold = false; }); await page.touchscreen.tap(400, 200); await wait(300);
    const r = await page.evaluate(() => { const shown = [...document.querySelectorAll('.tc-weapons button')].filter(b => b.offsetParent && b.getBoundingClientRect().width > 0).map(b => { const q = b.getBoundingClientRect(); return { text: b.textContent.trim(), x: q.x, y: q.y, r: q.right, b: q.bottom, w: q.width }; }), card = document.getElementById('cue-rules').getBoundingClientRect(); return { shown, card: { t: card.top, b: card.bottom, h: innerHeight } }; });
    const own = r.shown.filter(b => /SHOT|BLOW|TURBO|CAMERA/.test(b.text)), clash = own.flatMap((a, i) => own.slice(i + 1).filter(b => Math.hypot((a.x + a.r) / 2 - (b.x + b.r) / 2, (a.y + a.b) / 2 - (b.y + b.b) / 2) < (a.w + b.w) / 2 - 1).map(b => [a.text, b.text])); check('a phone has all four buttons, on the screen and apart', own.length === 4 && !clash.length && own.every(b => b.x >= 0 && b.r <= 844 && b.b <= 390), { own, all: r.shown.map(b => b.text), clash }); check('and the card of rules fits', r.card.t >= 0 && r.card.b <= r.card.h, r.card); await page.context().close();
}
const parts = { match, lost, keys, copilot: help, phone };
await Promise.all(Object.entries(parts).filter(([name]) => !only || only.includes(name)).map(([name, part]) => part().catch(e => check(name, false, e.message.slice(0, 400)))));
check('no page errors', !errors.length, errors.slice(0, 5));
await browser.close(); console.log(failures ? `\n${failures} failed` : '\nall passed'); process.exit(failures ? 1 : 0);
