// The scout camp (src/toybox/rooms/camp.js) in a browser: a scripted driver takes the fire engine through the whole mission, and
// the rules the place is built on are checked by hand. Run with `npm run test:toybox-camp`; -- --only=<part> runs one of mission, rules,
// lost, boss, screen. BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveCamp } from './helpers/campDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8816), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '', language = 'en') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(language => { localStorage.setItem('vibepilot_settings', JSON.stringify({ language, hintsSeen: 'kbm,touch,pad' })); localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (window.__hold) window.__next = f; else f(t); }); }, language);
    await page.goto(`${BASE}?toybox=camp&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig, florianFiretruck: craft }, map, W] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/firetruck.js', 'toybox/rooms/campMap.js', 'combat/weapons.js'].map(m => import(`/src/${m}`)));
        const site = () => T.run.room.site;
        window.B = { T, keys, rig, craft, map, W, site, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } }, hold(key, s, f) { keys[key] = true; B.run(s, f); keys[key] = false; }, put(x, z, heading) { Object.assign(rig.t, { x, z, heading, v: 0, vx: 0, vz: 0, px: 0, pz: 0, rate: 0 }); },
            /** So many seconds of water there. */ pour(x, z, s, f) { B.run(1, () => craft.aimAt({ x, z })); B.hold('fire', s, () => { craft.aimAt({ x, z }); f?.(); }); },
            next(n = 1) { for (let i = 0; i < n; i++) { T.skip(); B.run(0.2); } } };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(driveCamp, { limit: 420 }); // (in the story one goes on after the boss)
    check('the scripted driver finishes the mission with stars, in under six minutes', r.done && r.stars >= 2 && r.losses === 0 && r.times.reduce((a, b) => a + b) < 360, { ...r, log: 0 });
    check('the Bonfiend was hungry, climbed the tower, and came home', ['2.0.run', '2.0.eat', '2.1.climb', '2.1.top', '2.2.ember', '2.2.home'].every(k => r.log.some(l => l.endsWith(k))) && r.chokes >= 3, r.log);
    const end = await page.evaluate(() => { B.run(8); const s = B.site(), R = B.map.RING, m = s.fiend.root.position; return { home: Math.hypot(m.x - R.x, m.z - R.z), sit: s.scouts.filter(o => o.mode === 'sit').map(o => Math.round(Math.hypot(o.x - R.x, o.z - R.z))), saved: s.saved, burns: s.fiend.flames[0].m.visible }; });
    check('he burns in the stone circle, and the scouts sit round him', end.home < 5 && end.burns && end.sit.length === 5 && end.sit.every(d => d < 125), end); await page.context().close();
}
async function rules() {
    const page = await open();
    const start = await page.evaluate(() => { const s = B.site(), m = s.fiend.root.position; return { tents: s.saved, left: s.left.filter(o => !o.out).length, water: B.rig.water, fiend: Math.hypot(m.x, m.z), scouts: s.scouts.map(o => o.mode) }; });
    check('from the start he dances in the glade, three campfires burn, the tank is empty, everybody sleeps', start.tents === 5 && start.left === 3 && start.water === 0 && start.fiend < 5 && start.scouts.every(m => m === 'sleep'), start);
    const tank = await page.evaluate(() => { const { PUMP, LEFT } = B.map, s = B.site(); B.put(PUMP.x - 60, PUMP.z, 0); B.run(4); const full = B.rig.water; const out = []; for (const o of LEFT) { B.put(o.x + (o.x > 0 ? -140 : 140), o.z, 0); B.run(0.2); const f = s.left.find(q => q.x === o.x && q.z === o.z); const aim = () => B.craft.aimAt({ x: o.x, z: o.z }); B.run(1, aim); let n = 0; B.keys.fire = true; while (!f.out && B.rig.water > 0 && n++ < 900) B.run(1 / 60, aim); B.keys.fire = false; out.push(f.out); } return { full, out, water: B.rig.water }; });
    check('at the pump the tank fills up, and it holds enough for two campfires, not for three', tank.full === 1 && tank.out.join() === 'true,true,false' && tank.water === 0, tank);
    const back = await page.evaluate(() => { const o = B.site().left[2], was = o.heat; B.run(12); return { was, now: o.heat }; }); check('half put out, a campfire comes back', back.now > back.was + 0.2, back);
    const ladder = await page.evaluate(() => { B.put(-100, -430, 0); B.W.tryFireMissile(); B.run(1.2); const up = B.rig.ladder; B.hold('throttleUp', 1.5); return { up, after: B.rig.ladder, z: B.rig.t.z }; }); check('the ladder goes up, and folds as soon as he is driven off', ladder.up === 1 && ladder.after < 0.05 && ladder.z > -420, ladder);
    const keys = await page.evaluate(() => { B.rig.cab = 0; B.rig.reach = 120; B.hold('rollLeft', 0.5); const cab = B.rig.cab; B.hold('pitchUp', 0.4); return { cab, reach: B.rig.reach }; }); check('left turns the cannon to the left, up sends the water farther', keys.cab > 0.3 && keys.reach > 128, keys); await page.context().close();
}
async function lost() { // the one stage that can be
    const page = await open(), r = await page.evaluate(() => { B.next(); const points = B.T.result().points, s = B.site(); B.put(-560, -420, 0); let t = 0; while (!B.T.run.lost && t++ < 180) B.run(1); const burnt = s.lost, dark = document.getElementById('toybox-lost').innerText; B.run(5); return { t, burnt, dark, task: B.T.run.task, losses: B.T.run.losses, saved: s.saved, water: B.rig.water, fire: s.grass.burning.length, points, now: B.T.result().points, first: s.left.every(o => o.out) }; });
    check('if nobody does anything all five tents burn down, but not in no time', r.burnt === 5 && r.t > 35, r); check('then only this stage begins again: tents, grass and tank as they were', r.task === 1 && r.losses === 1 && r.saved === 5 && r.water === 1 && r.fire < 8 && r.first && r.now < r.points, r);
    const scouts = await page.evaluate(() => { const s = B.site(); s.tents[0].set(1, true); s.tents[1].set(1, true); B.next(); B.run(1); return s.scouts.map(o => o.mode); }); check('a tent that has burnt sends no bucket', scouts.join() === 'out,out,carry,carry,carry', scouts); await page.context().close();
}
async function boss() {
    const page = await open(); await page.evaluate(() => B.next(2));
    const eats = await page.evaluate(() => { const s = B.site(), n = B.T.boss().now; B.put(-560, -420, 0); for (const o of s.scouts) o.sleep(); const meal = wet => { const was = n.size, meals = () => s.piles.reduce((k, o) => k + o.meals, 0), m = meals(); for (let i = 0; i < 60 * 20 && meals() === m; i++) { for (const o of s.piles) o.wet = wet; B.run(1 / 60); } return n.size - was; }; return [meal(0), meal(1)]; });
    check('dry wood makes him grow, wet wood makes him shrink', eats[0] === 1 && eats[1] === -1, eats);
    const tower = await page.evaluate(() => { const s = B.site(), n = B.T.boss().now, { TOWER } = B.map; for (let i = 0; i < 60 * 60 && B.T.boss().fight.index === 0; i++) { for (const o of s.piles) o.wet = 1; B.run(1 / 60); } let t = 0; while (n.mode !== 'top' && t++ < 60) B.run(0.5); const stand = () => { B.put(TOWER.x + 200, TOWER.z, 0); B.rig.water = 1; }; stand(); B.pour(TOWER.x, TOWER.z, 1.5); const below = n.soak; B.put(TOWER.x + 420, TOWER.z, 0); for (const thrown of [true, false]) for (let i = 0; i < 600 && !!n.throw !== thrown; i++) B.run(1 / 60); B.run(0.5); /* between two branches: one that hits folds the ladder */ stand(); B.W.tryFireMissile(); B.run(1); B.pour(TOWER.x, TOWER.z, 1); return { mode: n.mode, below, above: n.soak }; });
    check('on the tower the water gets him from the ladder, not from the ground', tower.below === 0 && tower.above > 0.05, tower);
    const ring = await page.evaluate(() => { const s = B.site(), n = B.T.boss().now, { TOWER } = B.map; let hit = 0; const was = s.hits; B.rig.up = false; B.run(1); B.put(TOWER.x + 200, TOWER.z, 0); for (let i = 0; i < 60 * 12 && !hit; i++) { B.run(1 / 60); hit = s.hits - was; } n.soak = 1.1; B.run(3); return { hit, phase: B.T.boss().fight.index, mode: n.mode }; }); check('whoever stays in the ring is hit by the branch', ring.hit === 1 && ring.phase === 2, ring);
    const ember = await page.evaluate(() => { const n = B.T.boss().now, { RING } = B.map, d = () => Math.hypot(n.x - RING.x, n.z - RING.z); B.rig.water = 1; B.put(n.x - 150, n.z - 40, 0); const f = B.T.boss(); B.pour(n.x, n.z, 0.6); const cold = n.cold, there = f.unit.hp > 0 && n.mode === 'ember'; B.run(3.5); const warm = !n.cold, was = d(); B.run(0.8, () => B.craft.aimAt(n.mark)); B.hold('fire', 1.6, () => B.craft.aimAt(n.mark)); return { cold, there, warm, was, now: d(), colds: n.colds }; });
    check('water on him only makes him cold; behind him it sends him to the stones', ember.cold && ember.there && ember.warm && ember.now < ember.was - 40, ember); await page.context().close();
}
async function screen() {
    const page = await open('', 'pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; const f = window.__next; if (f) window.requestAnimationFrame(f); }); await wait(900);
    const text = await page.evaluate(() => document.body.innerText); check('what is said on the screen is in Polish', /zbiornik|ognisk/i.test(text) && !/campfire|tank/i.test(text), text.replace(/\s+/g, ' ').slice(0, 160)); await page.context().close();
}
const PARTS = { mission, rules, lost, boss, screen };
try { await Promise.all(Object.entries(PARTS).filter(([name]) => !only || name === only).map(([, part]) => part())); } catch (e) { check('the test ran through', false, String(e).slice(0, 400)); }
check('no errors on the page', !errors.length, errors);
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
