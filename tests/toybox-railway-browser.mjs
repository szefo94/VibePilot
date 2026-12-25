// The cellar railway (src/toybox/rooms/railway.js) in a browser: a scripted driver takes the train through the whole mission, with the
// sand and without it, and the rules the place is built on are checked by hand. Run with `npm run test:toybox-railway`; -- --only=<part>
// runs one of mission, nosand, rules, screen. BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveTrain } from './helpers/railDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8813), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); });
    await page.goto(`${BASE}?toybox=railway&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig }, { plane }, map] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/train.js', 'player/plane.js', 'toybox/rooms/railwayMap.js'].map(m => import(`/src/${m}`)));
        window.B = { T, keys, rig, plane, map, line: () => T.run.room.rail, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } }, hold(key, s, f) { keys[key] = true; B.run(s, f); keys[key] = false; }, press() { B.hold('fire', 0.05); B.run(0.05); } };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(driveTrain, { limit: 400 }); // (in the story one goes on after the boss)
    check('the scripted driver finishes the mission with stars, and never collides', r.done && r.stars >= 2 && r.times.length === 3 && r.bumps === 0 && r.wagons.length === 3, r);
    check('the Late One went through all three phases and stopped', ['2.0.spur', '2.1.charge', '2.2.laps', '2.2.tow', '2.2.saved'].every(k => r.log.some(l => l.endsWith(k))), r.log);
    const after = await page.evaluate(() => { B.keys.throttleUp = true; const seen = new Set(); let far = Infinity; B.run(14, () => { seen.add(B.rig.train.track.id); far = Math.min(far, Math.hypot(B.plane.position.x - 205, B.plane.position.z + 450)); }); B.keys.throttleUp = false; return { seen: [...seen], far: Math.round(far), runs: B.line().runs }; });
    check('the clock runs, his plates have mended the viaduct, and one can drive on over it and through the tunnel', after.runs && after.seen.includes('v0') && after.seen.includes('v2') && after.far < 48, after); await page.context().close();
}
async function nosand() {
    const page = await open(); await page.evaluate(driveTrain, { limit: 200, only: 1 }); const lost = await page.evaluate(() => { while (B.rig.cars.some(c => c.kind === 'sand')) B.rig.unhook(); return B.rig.cars.map(c => c.kind); }), r = await page.evaluate(driveTrain, { limit: 330 });
    check('without the sand it can be done as well', r.done && !lost.includes('sand') && r.log.some(l => l.endsWith('2.2.saved')), { lost, ...r }); await page.context().close();
}
async function rules() {
    const page = await open();
    const start = await page.evaluate(() => ({ late: B.line().late.train.track.id, runs: B.line().runs, node: B.rig.pick?.node.id, y: Math.round(B.plane.position.y - B.map.RAIL_MAP.arena.floor) }));
    check('from the start he goes round outside, the clock stands and the engine is on its rails', start.late[0] === 'o' && !start.runs && start.y === 12, start);
    const wagon = await page.evaluate(() => {
        const w = B.line().wagons.find(q => q.kind === 'coal'), { train } = B.rig, t = 'w1', back = v => { train.put({ track: t, s: 340, dir: 1 }); B.rig.v = v; w.train.put({ track: t, s: 205, dir: 1 }); w.v = 0; B.run(3, () => { if (w.state === 'waits' && B.rig.v < 0) B.rig.v = v; }); return w.state; };
        const fast = back(-1.6), at = Math.round(w.train.s), top = B.rig.top, slow = back(-0.7); return { fast, at, slow, top, now: B.rig.top, long: train.length };
    });
    check('too fast and the wagon bounces off, slowly and it is hooked on; with the coal she runs faster', wagon.fast === 'waits' && wagon.at < 205 && wagon.slow === 'hooked' && wagon.now > wagon.top && wagon.long === 142, wagon);
    const key = await page.evaluate(() => { B.rig.put('m5', 20); B.rig.v = 2; B.run(0.1); const p = B.rig.net.points.F1, a = p.set; B.press(); const b = p.set; B.press(); return { pick: B.rig.pick?.node.id, a, b, c: p.set }; });
    check('one press throws the points ahead, another throws them back', key.pick === 'F1' && key.a === 0 && key.b === 1 && key.c === 0, key);
    const mice = await page.evaluate(() => {
        for (const w of B.line().wagons) if (w.state === 'waits') { w.state = 'hooked'; B.rig.hook({ kind: w.kind, root: w.m.root, roll: w.m.roll, w }); } B.run(0.2);
        const { mice: m } = B.line(), near = (track, s) => { m.awake = true; m.mode = 'chase'; m.train.put({ track, s, dir: 1 }); };
        B.rig.put('m6', 250); near('m5', 60); B.run(0.1); const pick = `${B.rig.pick?.node.id} ${B.rig.pick?.why}`; B.press(); B.hold('throttleUp', 5); const fooled = m.fooled, still = B.rig.cars.length;
        B.rig.put('m8', 600); near('m8', 200); B.run(9); return { pick, fooled, still, left: B.rig.cars.map(c => c.kind), mode: m.mode, load: m.load?.kind };
    });
    check('points thrown behind us send the mice to the cheese', mice.pick === 'F1 chaser' && mice.fooled === 1 && mice.still === 3, mice);
    check('whoever stands about loses the last wagon to them', mice.left.length === 2 && !!mice.load, mice);
    await page.context().close();
}
async function screen() {
    const page = await open('&lang=pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; }); await wait(900);
    const plan = await page.evaluate(() => { const c = document.getElementById('rail-plan'), r = c?.getBoundingClientRect(); return { shown: !!c && getComputedStyle(c).display !== 'none', x: r?.x, right: innerWidth - r?.right, w: r?.width }; });
    check('the plan of the line is on the screen, and all of it', plan.shown && plan.x >= 0 && plan.right >= 0 && plan.w > 80, plan); await page.context().close();
}
const PARTS = { mission, nosand, rules, screen };
try { await Promise.all(Object.entries(PARTS).filter(([name]) => !only || name === only).map(([, part]) => part())); } catch (e) { check('the test ran through', false, String(e).slice(0, 400)); }
check('no errors on the page', !errors.length, errors);
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
