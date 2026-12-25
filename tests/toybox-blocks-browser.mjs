// The block corner (src/toybox/rooms/blocks.js) in a browser: a scripted driver takes the wrecking crane through the whole mission, and the rules the
// place is built on are checked by hand. Run with `npm run test:toybox-blocks`; -- --only=<part> runs one of mission, rules, bridge, boss, screen.
// BROWSER_PATH as for the other browser tests.
/* global B: writable, until: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveBlocks } from './helpers/blocksDriver.mjs';
import { RIVER } from '../src/toybox/rooms/blocksMap.js';

const PORT = Number(process.env.TEST_PORT ?? 8819), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '', language = 'en') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(language => { localStorage.setItem('vibepilot_settings', JSON.stringify({ language, hintsSeen: 'kbm,touch,pad' })); localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (window.__hold) window.__next = f; else f(t); }); }, language);
    await page.goto(`${BASE}?toybox=blocks&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig, burzymirCrane: craft, BOOM }, map, W] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/wrecker.js', 'toybox/rooms/blocksMap.js', 'combat/weapons.js'].map(m => import(`/src/${m}`)));
        window.B = { T, keys, rig, craft, map, W, BOOM, site: () => T.run.room.site, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } }, hold(key, s, f) { B.run(s, () => { keys[key] = true; f?.(); }); keys[key] = false; }, put(x, z, heading) { craft.place({ x, z }, heading); },
            /** One swing at p, y high, from `by` away on the side `side` (an angle, seen from p; Math.PI: from the south). */
            swing(p, { y = 60, by = 160, side = Math.PI, power = 0.9 } = {}) { B.put(p.x + Math.sin(side) * by, p.z + Math.cos(side) * by, side + Math.PI); rig.cab = 0; const aim = () => craft.aimAt({ x: p.x, z: p.z, y }); B.run(1.2, aim); B.hold('fire', power, aim); B.run(2.4); },
            next(n = 1) { for (let i = 0; i < n; i++) { T.skip(); B.run(0.2); } } };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(driveBlocks, { limit: 320 }); // (in the story one goes on after the boss)
    check('the scripted driver finishes the mission with stars, in under five minutes', r.done && r.stars >= 2 && r.times.reduce((a, b) => a + b) < 300, { ...r, log: 0 });
    check('the Scraper lost two storeys, fell upon us, grew, swayed and fell', ['2.0.stand', '2.1.flat', '2.1.rise', '2.2.build', '2.2.sway', '2.2.timber', '2.2.lies'].every(k => r.log.some(l => l.endsWith(k))), r.log);
    const end = await page.evaluate(() => { B.run(4); const s = B.site(); return { lies: s.scraper.mode, cottage: s.cottage.share(), open: s.open }; }); check('he lies there, Granny has her cottage and the river its bridge', end.lies === 'lie' && end.cottage === 1 && end.open, end); await page.context().close();
}
async function rules() {
    const page = await open();
    const start = await page.evaluate(() => { const s = B.site(); return { whole: s.yard.houses.every(h => h.share() === 1 && h.mode === 'stand'), rubble: s.yard.rubble.length, open: s.open, boss: s.scraper.x === B.map.HOME.x && s.face.root.position.y > B.map.BLOCKS_MAP.arena.floor + 100 }; });
    check('from the start every house stands, and the Scraper on his square', start.whole && !start.rubble && !start.open && start.boss, start);
    const key = await page.evaluate(() => { const { rig } = B; B.put(150, -450, 0); B.run(1); const rest = Math.hypot(rig.hook.vx, rig.hook.vz); B.hold('fire', 0.9); const back = rig.hook.z - rig.tip.z, pull = rig.pull; let far = -999; B.run(1.4, () => { far = Math.max(far, rig.hook.z - rig.tip.z); }); return { rest, back, pull, far }; });
    check('held, the key pulls the ball back; let go, it swings through to the other side', key.rest < 0.5 && key.back < -60 && key.pull === 1 && key.far > 50, key);
    const power = await page.evaluate(() => { const s = B.site(), o = s.condemned.find(q => q.house.id === 'tower').house, first = { x: o.x, z: o.z }; B.swing(first, { power: 0.05 }); const soft = o.share(); B.swing(first); return { soft, hard: o.share(), rubble: s.yard.rubble.length }; });
    check('a short pull hardly scratches the wall, a long one breaks it', power.soft > 0.9 && power.hard < power.soft - 0.05 && power.rubble > 4, power);
    const drop = await page.evaluate(() => { const s = B.site(), o = s.condemned.find(q => q.house.id === 'gate').house, top = o.height(); B.put(o.x, o.z - B.BOOM.out, 0); B.rig.cab = 0; B.run(2, () => B.craft.aimAt({ x: o.x + 40, z: o.z, y: 146 })); const was = o.share(); B.W.tryFireMissile(); B.run(0.2); const slack = B.rig.slack; B.run(5); return { top, was, now: o.share(), slack, after: B.rig.slack }; });
    check('dropped, the ball goes through what is under it, and the rope winds it up again', drop.now < drop.was && drop.slack > 0 && drop.after === 0, drop);
    const granny = await page.evaluate(() => { const s = B.site(), c = s.cottage; B.swing(c, { y: 50 }); const was = c.share(), hurt = s.hurt, down = s.condemned.filter(o => o.down).length; B.put(0, -540, 0); B.run(22); return { was, hurt, down, now: c.share(), after: s.hurt }; });
    check('Granny\'s cottage puts itself together again', granny.was < 1 && granny.hurt && granny.now === 1 && !granny.after, granny);
    const feet = await page.evaluate(() => { const o = B.site().others[0]; B.put(o.x, o.z - 200, 0); B.rig.cab = 1.5; B.hold('throttleUp', 3); return Math.hypot(B.rig.t.x - o.x, B.rig.t.z - o.z); }); check('one cannot drive through a house that stands', feet > 60, feet); await page.context().close();
}
async function bridge() {
    const page = await open(); await page.evaluate(() => B.next());
    const water = await page.evaluate(() => { B.put(200, -60, 0); B.hold('throttleUp', 4); return B.rig.t.z; }); check('the crane does not swim', water < RIVER.z0, water);
    const wrong = await page.evaluate(() => { const o = B.site().chimneys[0], h = o.house; B.site().yard.fell(h, -1, 0, 0.05); let i = 0; while (h.mode !== 'lie' && i++ < 600) B.run(1 / 60); const lay = h.mode; B.run(3); return { lay, done: o.done, now: h.mode, open: B.site().open }; }); check('a chimney that fell the wrong way gets up again', wrong.lay === 'lie' && !wrong.done && wrong.now === 'stand' && !wrong.open, wrong);
    const over = await page.evaluate(() => { const s = B.site(); for (const o of s.chimneys) for (let i = 0; i < 4 && !o.done; i++) { B.swing({ x: o.x, z: 18 }, { y: 92, by: 152 }); B.run(2); } const both = s.chimneys.every(o => o.done); B.run(3); B.put(0, -90, 0); B.rig.cab = 0; let top = 0; const stage = B.T.run.task; B.hold('throttleUp', 4.5, () => { top = Math.max(top, B.rig.y); }); return { both, open: s.open, top, z: B.rig.t.z, stage, now: B.T.run.task }; });
    check('two over the river make a bridge, and it carries him to the other side', over.both && over.open && over.top > 20 && over.z > RIVER.z1 && over.now === over.stage + 1, over); await page.context().close();
}
async function boss() {
    const page = await open(); await page.evaluate(() => B.next(2));
    const waits = () => page.evaluate(() => { window.until = (m, s = 25) => { const n = B.T.boss().now; let i = 0; while (n.mode !== m && i++ < s * 60) B.run(1 / 60); return n.mode === m; }; }); await waits();
    const blocks = await page.evaluate(() => { const b = B.T.boss(), n = b.now, s = B.site(); B.run(1.5); const h = b.house(), was = h.height(); let k = 0; while (!n.golds && k++ < 8) B.swing({ x: n.x, z: n.z }, { y: (n.gold.k + 0.5) * 24, by: 164 }); B.run(2); const lower = h.height(), hole = h.lost.length; until('call'); until('stand'); B.run(1.5); return { was, golds: n.golds, lower, hole, broken: s.broken, blows: k }; });
    check('with a keystone gone he is a storey shorter', blocks.golds === 1 && blocks.lower === blocks.was - 1, blocks);
    const falls = await page.evaluate(() => { const b = B.T.boss(), n = b.now, s = B.site(); let k = 0; while (b.fight.index < 1 && k++ < 10) { if (n.gold) B.swing({ x: n.x, z: n.z }, { y: (n.gold.k + 0.5) * 24, by: 164 }); else B.run(1); } const phase = b.fight.index; B.put(n.x + Math.sin(n.yaw) * 150, n.z + Math.cos(n.yaw) * 150, n.yaw + Math.PI); const hits = s.hits; until('drop'); until('flat', 3); B.run(0.2); const hit = s.hits - hits; until('rise', 8); until('aim'); until('flat', 5); const at = n.at ?? (B.run(0.1), n.at), was = n.falls; B.put(at.x, at.z - B.BOOM.out, 0); B.rig.cab = 0; B.run(1.6, () => B.craft.aimAt({ x: n.at.x, z: n.at.z, y: 100 })); B.W.tryFireMissile(); B.run(1); return { phase, hit, was, falls: n.falls }; });
    check('whoever stays on the red strip is swept aside, and the ball dropped on his back cracks it', falls.phase === 1 && falls.hit >= 1 && falls.falls === falls.was + 1, falls);
    const sway = await page.evaluate(() => { const b = B.T.boss(), n = b.now; n.falls = 2; let i = 0; while (b.fight.index < 2 && i++ < 900) B.run(1 / 60); until('sway'); const tall = b.house().height(), first = n.amp, h = b.house(), push = s => { let i = 0; while (Math.sign(n.away) !== s || Math.abs(n.away) < 0.6) { if (i++ > 400) break; B.run(1 / 60); } const dx = h.x - B.rig.t.x, dz = h.z - B.rig.t.z, d = Math.hypot(dx, dz); h.onPush(dx / d, dz / d, 3.6, 90); B.run(0.9); return n.amp; }; B.put(n.x, n.z - 170, 0); B.run(3); const good = push(1), bad = push(-1); for (let i = 0; i < 6 && n.mode === 'sway'; i++) push(1); until('lies', 8); return { tall, first, good, bad, mode: n.mode }; });
    check('he builds himself up; a blow with his sway makes it worse, one against it better, and in the end he lies down', sway.tall >= 9 && sway.good > sway.first && sway.bad < sway.good && sway.mode === 'lies', sway); await page.context().close();
}
async function screen() {
    const page = await open('', 'pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; const f = window.__next; if (f) window.requestAnimationFrame(f); }); await wait(900);
    const text = await page.evaluate(() => document.body.innerText); check('what is said on the screen is in Polish', /kul[aęi]/i.test(text) && !/\bball\b|houses/i.test(text), text.replace(/\s+/g, ' ').slice(0, 160)); await page.context().close();
}
const PARTS = { mission, rules, bridge, boss, screen };
const todo = Object.entries(PARTS).filter(([name]) => !only || name === only).map(([, part]) => part), lane = async () => { while (todo.length) await todo.shift()(); }; // (two pages at a time)
try { await Promise.all([lane(), lane()]); } catch (e) { check('the test ran through', false, String(e).slice(0, 400)); }
check('no errors on the page', !errors.length, errors);
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
