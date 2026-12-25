// Grandma's pastry board (src/toybox/rooms/pastry.js) in a browser: a scripted driver takes the roller through the whole mission, and the
// rules the place is built on are checked by hand. Run with `npm run test:toybox-pastry`; -- --only=<part> runs one of mission, rules, cutters, boss, screen.
// BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { drivePastry } from './helpers/pastryDriver.mjs';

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
    await page.goto(`${BASE}?toybox=pastry&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig, GEAR, walekRoller: craft }, map, W, zakwas] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/roller.js', 'toybox/rooms/pastryMap.js', 'combat/weapons.js', 'toybox/rooms/pastryZakwas.js'].map(m => import(`/src/${m}`)));
        window.B = { T, keys, rig, GEAR, craft, map, W, zakwas, site: () => T.run.room.site, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } }, hold(key, s, f) { keys[key] = true; B.run(s, f); keys[key] = false; }, put(x, z, heading) { craft.place({ x, z }, heading); }, weigh(on) { if (rig.heavy !== on) { W.tryFireMissile(); B.run(0.4); } },
            /** Northwards over x, z0 to z1, with full weight or as fast as he goes. */ over(x, z0, z1, heavy) { B.weigh(heavy); B.put(x, z0, 0); keys.throttleUp = true; let k = 0; while (rig.t.z < z1 && k++ < 1200) B.run(1 / 60); keys.throttleUp = false; B.run(0.4); },
            next(n = 1) { for (let i = 0; i < n; i++) { T.skip(); B.run(0.2); } } };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(drivePastry, { limit: 420 }); // (in the story one goes on after the boss)
    const all = r.times.reduce((a, b) => a + b); check('the scripted driver finishes the mission with stars, in three to five minutes', r.done && r.stars >= 2 && all > 150 && all < 330, { ...r, log: 0 });
    check('Zakwas froze, fell in two, and lay under the cutter', ['2.0.shivers', '2.1.two', '2.2.falls', '2.2.baked'].every(k => r.log.some(l => l.endsWith(k))), r.log); check('most of the men could stand', r.men >= 4, r.men); await page.context().close();
}
async function rules() {
    const page = await open();
    const start = await page.evaluate(() => { const s = B.site(); return { share: s.dough.thin(), racks: s.cutters.filter(c => c.mode === 'rack').length, big: s.big.y, spoon: s.window.free, heavy: B.rig.heavy, flour: B.rig.flour }; });
    check('at the start the cake is thick, the cutters lie in their row, the largest hangs high, the window is shut', start.share < 0.12 && start.racks === 6 && start.big > 250 && start.spoon && !start.heavy && start.flour === 1, start);
    const flat = await page.evaluate(() => { const d = B.site().dough, at = x => d.mean(x, 0, 26); B.site().every = 0; const before = at(-200); B.over(-200, -300, 300, false); const fast = at(-200); B.over(120, -300, 300, true); return { before, fast, heavy: at(120) }; });
    check('fast he only presses it a little, with his full weight it is thin in one go', flat.fast < flat.before - 3 && flat.heavy < 8 && flat.heavy < flat.fast - 1.5, flat);
    const again = await page.evaluate(() => { const d = B.site().dough; B.weigh(true); B.over(-60, -300, 300, true); d.dust(-60, 0, 60); B.put(-400, -400, 0); B.run(85); return { bare: d.mean(120, -60, 26), floured: d.mean(-60, 0, 26) }; }); check('it rises again, under flour much later', again.bare > 11 && again.floured < 8, again);
    const flour = await page.evaluate(() => { const d = B.site().dough; B.weigh(false); B.put(0, -200, 0); B.rig.flour = 1; B.keys.throttleUp = B.keys.fire = true; B.run(2.4); B.keys.throttleUp = B.keys.fire = false; const left = B.rig.flour, lies = d.floured(0, -150); B.put(B.map.HEAP.x + 40, B.map.HEAP.z + 40, 0); B.run(1.8); return { left, lies, full: B.rig.flour }; });
    check('the flour falls behind him, and the heap fills the shaker', flour.left < 0.8 && flour.lies > 0.4 && flour.full === 1, flour);
    const blister = await page.evaluate(() => { const s = B.site(); let popped = 0, burst = 0; s.onPop = by => { if (by === 'roller') popped++; }; s.onBurst = () => burst++; B.put(-400, 380, 0); const b = s.blister(); B.run(3); B.over(b.x, b.z - 90, b.z + 60, false); const c = s.blister(), before = s.dough.mean(c.x, c.z, 50); s.dough.flat(c.x, c.z, 90, 5); B.put(c.x > 0 ? -400 : 400, 380, 0); B.run(13.5); return { popped, burst, before, high: s.dough.mean(c.x, c.z, 40) }; });
    check('a blister he drives over goes pfff; one left alone bursts and pushes the dough up', blister.popped === 1 && blister.burst === 1 && blister.high > 15, blister); await page.context().close();
}
async function cutters() {
    const page = await open(); await page.evaluate(() => { B.next(); B.run(1); B.site().every = 0; });
    const good = await page.evaluate(() => { const s = B.site(), c = s.cutters[0]; s.dough.flat(c.x, c.z, 110, 5); B.run(0.3); const green = c.thin; B.over(c.x, c.z - 130, c.z + 90, false); B.run(1.2); return { green, cut: c.mode, men: s.good().length }; }); check('from thin dough comes a man who can stand', good.green && good.cut !== 'lies' && good.men === 1, good);
    const fat = await page.evaluate(() => { const s = B.site(), c = s.cutters[2]; const thin = c.thin; B.over(c.x, c.z - 130, c.z + 150, false); B.run(1.2); const o = s.men.at(-1), x = o.x, z = o.z, runs = o.mode, was = o.good; B.run(1.5); const ran = Math.hypot(o.x - x, o.z - z); B.put(o.x, o.z - 100, 0); B.rig.t.x = o.x; B.keys.throttleUp = true; let k = 0; while (!o.good && k++ < 600) { B.rig.t.heading = Math.atan2(o.x - B.rig.t.x, o.z - B.rig.t.z); B.run(1 / 60); } B.keys.throttleUp = false; B.run(1); return { thin, was, runs, ran: Math.round(ran), good: o.good, men: s.good().length }; });
    check('from thick dough comes one who runs away, until he is rolled over', !fat.thin && !fat.was && fat.runs === 'runs' && fat.ran > 25 && fat.good && fat.men === 2, fat);
    const pricks = await page.evaluate(() => { const s = B.site(); let by = null; s.onPop = who => { by = who; }; B.put(-500, 300, 0); B.weigh(false); B.run(1); s.blister(); let t = 0; while (!by && t++ < 14) B.run(1); return { by, t }; }); check('whoever stands pricks blisters by himself', pricks.by === 'man', pricks);
    const aside = await page.evaluate(() => { const c = B.site().cutters[1], x = c.x; B.over(c.x + 52, c.z - 130, c.z + 90, false); return { moved: Math.abs(c.x - x), mode: c.mode }; }); check('who drives past a cutter only pushes it aside', aside.moved > 5 && aside.mode === 'lies', aside); await page.context().close();
}
async function boss() {
    const page = await open(); await page.evaluate(() => { B.next(2); B.run(2); B.parts = () => B.T.boss().now.parts; });
    const grows = await page.evaluate(() => { const [p] = B.parts(), was = p.s; B.put(-400, -300, 0); B.run(4); return { was, s: p.s, mode: B.T.boss().now.mode }; }); check('by the stove he grows', grows.mode === 'sits' && grows.s > grows.was + 0.1, grows);
    const push = await page.evaluate(() => { const [p] = B.parts(); p.s = 1; p.x = 0; p.z = 0; p.flat = 0; B.over(0, -200, 60, false); const fast = { z: p.z, flat: p.flat }; p.x = 0; p.z = 0; p.flat = 0; B.over(0, -200, 20, true); return { fast, slow: { z: p.z, flat: p.flat } }; }); check('fast he is pushed, slowly he is rolled flat', push.fast.z > 45 && push.fast.flat < 0.3 && push.slow.z < 30 && push.slow.flat > 0.6, push);
    const early = await page.evaluate(() => { const [p] = B.parts(), n = B.T.boss().now; p.x = 250; p.z = 40; B.put(B.map.SPOON.x, B.map.SPOON.z - 50, 0); B.run(2.5); return { open: B.site().window.open, chill: n.chill, phase: B.T.boss().fight.index }; }); check('the window alone does nothing to him by the stove', early.open > 0.9 && early.chill === 0 && early.phase === 0, early);
    const frost = await page.evaluate(() => { const [p] = B.parts(); p.x = B.map.FROST.x; p.z = B.map.FROST.z; p.flat = 0; B.put(-400, -300, 0); B.run(4); let t = 0; while (B.T.boss().now.mode !== 'one' && t++ < 6) B.run(1); return { phase: B.T.boss().fight.index, mode: B.T.boss().now.mode }; }); check('in the frost he stops growing, and hops into the middle', frost.phase === 1 && frost.mode === 'one', frost);
    const two = await page.evaluate(() => { const n = B.T.boss().now; let k = 0; while (n.mode === 'one' && k++ < 6) { const [p] = B.parts(); B.over(p.x, p.z - 90, p.z + 60, true); } const parts = B.parts().length, s = B.site(), [p, q] = B.parts(); B.put(-500, 330, 0); let t = 0; while (n.mode === 'two' && t++ < 40) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < 170) break; B.run(0.25); } const speed = flour => { for (let i = 0; i < s.dough.flour.length; i++) s.dough.flour[i] = flour; const d = Math.hypot(p.x - q.x, p.z - q.z); B.run(0.7); return d - Math.hypot(p.x - q.x, p.z - q.z); }; const mode = n.mode, bare = speed(0), held = speed(1); return { parts, mode, bare, held }; });
    check('rolled flat he falls in two, and the two creep together, but hardly through flour', two.parts === 2 && two.mode === 'two' && two.bare > 25 && two.held < two.bare * 0.35, two);
    const melt = await page.evaluate(() => { const s = B.site(), n = B.T.boss().now; s.dough.flour.fill(0); let t = 0; while (n.mode === 'two' && n.apart < 0.99 && t++ < 20) B.run(0.5); return { mode: n.mode, parts: B.parts().length, melts: n.melts }; }); check('without flour they stick together again', melt.mode === 'one' && melt.parts === 1 && melt.melts === 1, melt);
    const end = await page.evaluate(() => { const n = B.T.boss().now, s = B.site(); let k = 0; while (n.mode === 'one' && k++ < 6) { const [p] = B.parts(); B.over(p.x, p.z - 90, p.z + 60, true); } n.apart = 0.999; B.run(1); const phase = B.T.boss().fight.index, low = s.big; const before = low.y; B.put(B.map.PEG.x, B.map.PEG.z + 40, 0); B.run(1); const early = n.mode; for (const [i, p] of B.parts().entries()) { p.x = B.map.BIG.x + (i ? 30 : -30); p.z = B.map.BIG.z; p.flat = 0; } B.weigh(true); for (let i = 0; i < 3 && n.fitted < 2; i++) B.over(B.map.BIG.x, B.map.BIG.z - 110, B.map.BIG.z + 60, true); const fitted = n.fitted; B.put(B.map.PEG.x - 40, B.map.PEG.z + 40, 0); B.run(1.2); const falls = n.mode; B.run(8); return { phase, before, early, fitted, falls, done: B.T.run.done, dead: B.T.boss()?.unit.hp <= 0 }; });
    check('the peg does nothing until both lie flat under the cutter; then it falls, and he is a gingerbread man', end.phase === 2 && end.early === 'press' && end.fitted === 2 && ['falls', 'baked'].includes(end.falls) && (end.done || end.dead), end); await page.context().close();
}
async function screen() {
    const page = await open('', 'pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; const f = window.__next; if (f) window.requestAnimationFrame(f); }); await wait(900);
    const text = await page.evaluate(() => document.body.innerText); check('what is said on the screen is in Polish', /ciasto/i.test(text) && !/\bdough\b|\broller\b/i.test(text), text.replace(/\s+/g, ' ').slice(0, 160)); await page.context().close();
}
const PARTS = { mission, rules, cutters, boss, screen };
try { const todo = Object.entries(PARTS).filter(([name]) => !only || name === only); for (let i = 0; i < todo.length; i += 2) await Promise.all(todo.slice(i, i + 2).map(([, part]) => part())); } catch (e) { check('the test ran through', false, String(e).slice(0, 400)); }
check('no errors on the page', !errors.length, errors);
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
