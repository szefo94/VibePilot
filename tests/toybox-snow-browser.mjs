// The snowed-in estate (src/toybox/rooms/snow.js) in a browser: a scripted driver takes the plough through the whole mission, and the
// rules the place is built on are checked by hand. Run with `npm run test:toybox-snow`; -- --only=<part> runs one of mission, rules, screen.
// BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveSnow } from './helpers/snowDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8814), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '', language = 'en') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(language => { localStorage.setItem('vibepilot_settings', JSON.stringify({ language, hintsSeen: 'kbm,touch,pad' })); localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); }, language);
    await page.goto(`${BASE}?toybox=snow&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig, snowPlough: craft }, { plane }, map] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/plough.js', 'player/plane.js', 'toybox/rooms/snowMap.js'].map(m => import(`/src/${m}`)));
        window.B = { T, keys, rig, craft, plane, map, est: () => T.run.room.estate, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } }, hold(key, s, f) { keys[key] = true; B.run(s, f); keys[key] = false; }, height: (x, z) => T.run.room.estate.snow.height(x, z), put(x, z, heading) { Object.assign(rig.t, { x, z, heading, v: 0, vx: 0, vz: 0, px: 0, pz: 0, rate: 0 }); }, press() { B.hold('fire', 0.05); B.run(0.05); } };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(driveSnow, { limit: 330 }); // (in the story one goes on after the boss)
    check('the scripted driver finishes the mission with stars, in three to five minutes', r.done && r.stars >= 2 && r.times.length === 3 && r.times.reduce((a, b) => a + b) < 300, r);
    check('Mister Drift went through all three phases and got home', ['2.0.roll', '2.1.hail', '2.2.top', '2.2.run', '2.2.home'].every(k => r.log.some(l => l.endsWith(k))), r.log);
    const end = await page.evaluate(() => { B.run(2); const e = B.est(), near = o => Math.round(Math.hypot(o.x - B.map.PLACE.x, o.z - B.map.PLACE.z)), before = e.snow.volume(); B.put(-300, 300, 0); B.hold('throttleUp', 2); return { kids: e.kids.length, men: e.men.map(m => `${m.out} ${near(m) < 220}`), lost: Math.abs(e.snow.volume() / before - 1) }; });
    check('children and snowmen stand round him at the school, and driving on takes no snow away', end.kids === 7 && end.men.every(m => m === 'party true') && end.lost < 1e-3, end); await page.context().close();
}
async function rules() {
    const page = await open();
    const start = await page.evaluate(() => { const e = B.est(), m = B.map; return { ring: e.onRing(), gritter: e.gritter.free, broom: Math.round(Math.hypot(e.broom.position.x - m.PLACE.x, e.broom.position.z - m.PLACE.z)), under: e.gritter.share(), volume: e.snow.volume() }; });
    check('from the start the roundabout is full, Salty is buried and the broom waits before the school', start.ring === 1 && !start.gritter && start.broom === 0 && start.under === 1, start);
    const sides = await page.evaluate(start => { // on the long street, northwards: +x is to his left
        const one = side => { B.run(0.1); if (!B.rig.down) B.press(); B.rig.side = side; const x = 560 + 90 * side, from = -560; B.put(x, from, 0); const at = d => { let sum = 0; for (let k = 40; k < 130; k += 10) sum += B.height(x + d, from + k); return sum / 9; }, was = [at(58), at(0), at(-58)]; B.hold('throttleUp', 3, () => { B.rig.side = side; }); return { on: [at(58), at(0), at(-58)].map((v, i) => Math.round(v - was[i])), front: Math.round(B.rig.front) }; };
        const left = one(-1), right = one(1), wall = one(0); return { left, right, wall, lost: Math.abs(B.est().snow.volume() / start - 1) };
    }, start.volume);
    check('the blade throws to the side it is set to, and straight it pushes a wall', sides.left.on[0] > 3 && sides.left.on[2] < 3 && sides.right.on[2] > 3 && sides.right.on[0] < 3 && sides.left.on[1] < -3 && sides.wall.front > sides.left.front && sides.lost < 1e-3, sides);
    const thin = await page.evaluate(() => { const e = B.est(); if (!B.rig.down) B.press(); let least = 9; for (const x of [-560, 560]) { B.put(x, 380, 0); for (let i = 0; i < 6; i++) e.snow.add(x, 470, 60000, 40); B.rig.side = 0; B.hold('throttleUp', 4, () => { B.rig.side = 0; }); least = Math.min(least, B.rig.t.v); } return { least, z: Math.round(B.rig.t.z) }; });
    check('he breaks through a heap in his way, wall or no wall', thin.least > 0.5 && thin.z > 540, thin);
    const horn = await page.evaluate(() => { const [h] = B.map.HOUSES, e = B.est(), side = -1, z = h.z + side * (h.d / 2 + 22); B.put(h.x, z - 70, 0); const was = B.height(h.x, z); B.run(0.2); B.craft.use('missile'); B.run(2); return { was, now: B.height(h.x, z), left: e.loads[0] }; });
    check('the horn brings the snow down from a roof close by', horn.now > horn.was + 4 && horn.left === 1, horn);
    const man = await page.evaluate(() => {
        B.T.skip(); B.run(0.2); const e = B.est(), [a, b, c] = e.men; B.put(c.x + 10, c.z + 130, Math.PI); const was = B.est().hits; B.run(7); const hits = e.hits - was;
        e.snow.add(a.x, a.z, 160000, 36); B.run(0.3); e.snow.take(b.x, b.z, 90, 1); B.run(0.3); return { hits, buried: a.out, starved: b.out, third: c.out, count: B.T.stage().count() };
    });
    check('a snowman hits whoever stands about; buried, or without snow, he is out', man.hits > 0 && man.buried === 'buried' && man.starved === 'starved' && !man.third && man.count === '2/5', man);
    const ball = await page.evaluate(() => {
        B.T.skip(); B.run(0.2); B.put(-560, -480, 0); const { snow } = B.est(), boss = () => B.T.boss().now, a = boss().size; for (let r = 60; r < 230; r += 20) for (let i = 0; i < 40; i++) snow.add(Math.sin(i / 6.37) * r, Math.cos(i / 6.37) * r, 2500, 20); B.run(5); const b = boss().size;
        B.run(5, () => snow.take(0, 0, 260, 1)); return { a, b, c: boss().size, mode: boss().mode };
    });
    check('his ball grows on snow and shrinks on bare road', ball.b > ball.a && ball.c < ball.b, ball);
    await page.context().close();
}
async function screen() {
    const page = await open('', 'pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; }); await wait(900);
    const text = await page.evaluate(() => document.body.innerText); check('what is said on the screen is in Polish', /Lemiesz|Słoniczk|Solniczk|piaskark/i.test(text) && !/Salty|Blade down/.test(text), text.replace(/\s+/g, ' ').slice(0, 160)); await page.context().close();
}
const PARTS = { mission, rules, screen };
try { await Promise.all(Object.entries(PARTS).filter(([name]) => !only || name === only).map(([, part]) => part())); } catch (e) { check('the test ran through', false, String(e).slice(0, 400)); }
check('no errors on the page', !errors.length, errors);
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
