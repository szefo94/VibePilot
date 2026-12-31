// The field on fire (src/toybox/rooms/wheat.js) in a browser: a scripted driver takes all four machines through the whole mission, and
// the rules the place is built on are checked by hand. Run with `npm run test:toybox-wheat`; -- --only=<part> runs one of mission, rules,
// lost, boss, screen. BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveWheat } from './helpers/wheatDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8839), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '', language = 'en') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(language => { localStorage.setItem('vibepilot_settings', JSON.stringify({ language, hintsSeen: 'kbm,touch,pad' })); localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (window.__hold) window.__next = f; else f(t); }); }, language);
    await page.goto(`${BASE}?toybox=wheat&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig: farm }, { rig: shovel }, { rig: truck, florianFiretruck: engine }, map, play, W] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/farm.js', 'player/vehicles/excavator.js', 'player/vehicles/firetruck.js', 'toybox/rooms/wheatMap.js', 'toybox/rooms/wheatPlay.js', 'combat/weapons.js'].map(m => import(`/src/${m}`)));
        window.B = { T, keys, farm, shovel, truck, map, play, W, site: () => T.run.room.site, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } }, put(rig, x, z, heading) { Object.assign(rig.t, { x, z, heading, v: 0, vx: 0, vz: 0, px: 0, pz: 0, rate: 0 }); },
            /** So many seconds of water there. */ pour(x, z, s) { B.run(1, () => engine.aimAt({ x, z })); keys.fire = true; B.run(s, () => engine.aimAt({ x, z })); keys.fire = false; },
            next(n = 1) { for (let i = 0; i < n; i++) { T.skip(); B.run(0.2); } } };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(driveWheat, { limit: 420 }); // (in the story one goes on after the boss)
    check('the scripted driver finishes the mission with stars, in under five minutes, and loses no stage', r.done && r.stars >= 2 && r.losses === 0 && r.times.reduce((a, b) => a + b) < 300, { ...r, log: 0 });
    check('all four machines, then the whirl, the mirage and the sheaf', ['combine', 'tractor', 'excavator', 'firetruck', 'whirl', 'mirage', 'asks', 'glad'].every(k => r.log.some(l => l.endsWith(`.${k}`))) && r.drinks === 3 && r.finds === 3, r.log);
    const end = await page.evaluate(() => { const s = B.site(); B.run(2); return { sheaf: s.sheaf.ribbon.visible, quails: s.quails.every(q => q.there), burns: s.wheat.burning.length }; }); check('at the end the sheaf stands with a ribbon, the quails beside it, and nothing burns', end.sheaf && end.quails && end.burns === 0, end); await page.context().close();
}
async function rules() {
    const page = await open(), start = await page.evaluate(() => { const s = B.site(), m = s.lady.root.position; return { fire: s.wheat.burning.length, meadow: s.meadow.burning.length, lady: [m.x, m.z], plugs: s.plugs.filter(o => o.done).length, saved: s.saved, tight: s.tight() }; });
    check('from the start both fires burn, and Lady Midday stands in the wheat', start.fire > 10 && start.meadow > 5 && start.lady.join() === '0,420' && start.plugs === 0 && start.saved === 1 && !start.tight, start);
    const quail = await page.evaluate(() => { const s = B.site(), q = s.quails[0]; B.put(B.farm, q.x + 110, q.z, -Math.PI / 2); B.keys.throttleUp = true; B.run(3); B.keys.throttleUp = false; const held = B.farm.t.x > q.x; B.keys.fire = true; B.run(0.1); B.keys.fire = false; const off = q.away; B.run(6); return { held, off, there: q.there }; });
    check('the combine does not drive over the quails, and the horn sends them to the green corner', quail.held && quail.off && quail.there, quail);
    const strip = await page.evaluate(() => { const s = B.site(), { WHEAT } = B.map, end = WHEAT.x0 + WHEAT.nx * 20; s.mowRest(); const stubble = s.tight(); for (let x = WHEAT.x0; x < end + 60; x += 6) s.plough({ x, z: 160, heading: Math.PI / 2, v: 2 }, 1); const whole = s.tight(), open = s.openAt().length; const i = s.wheat.at(-10, 150), c = i % WHEAT.nx; for (let b = 0; b < WHEAT.nz; b++) if (s.kind[b * WHEAT.nx + c] === 2) { s.kind[b * WHEAT.nx + c] = 1; s.wheat.fuel[b * WHEAT.nx + c] = 0.4; } return { stubble, whole, open, gap: s.tight(), at: s.openAt().length }; });
    check('stubble does not hold the fire, a ploughed strip does, one gap undoes it', !strip.stubble && strip.whole && strip.open === 0 && !strip.gap && strip.at >= 1, strip);
    const ditch = await page.evaluate(() => { B.next(); const s = B.site(), before = s.flooded(B.map.DITCH.from, B.map.DITCH.corner), o = s.plugs[0], was = s.earth.mean(o.x, o.z, 20); B.put(B.shovel, o.x, o.z - 88, 0); B.shovel.cab = 0; B.shovel.reach = 88; B.keys.fire = true; B.run(0.1); B.keys.fire = false; B.run(1); return { before, was, now: s.earth.mean(o.x, o.z, 20), load: B.shovel.load }; });
    check('the excavator takes earth out of the old ditch', !ditch.before && ditch.now < ditch.was - 4 && ditch.load > 0.3, ditch);
    const straw = await page.evaluate(() => { B.next(); const s = B.site(), full = () => { B.put(B.truck, 232, -180, 0); B.run(4); return B.truck.water; }, water = full(); B.put(B.truck, 0, -330, 0); B.pour(0, -170, 1.2); s.straw(0, -170); s.straw(140, -170); B.run(3.2); const wet = s.wheat.fire[s.wheat.at(0, -170)], dry = s.wheat.fire[s.wheat.at(140, -170)]; return { water, wet, dry }; });
    check('the tank fills beside the ditch; burning straw lights dry wheat, not wet wheat', straw.water === 1 && straw.wet === 0 && straw.dry > 0, straw);
    const roof = await page.evaluate(() => { const s = B.site(), o = s.barn.spots[1]; s.barn.light(o.x, o.z); B.run(2); const burnt = s.barn.burn; B.truck.water = 1; B.put(B.truck, o.x, o.z + 170, Math.PI); B.pour(o.x, o.z, 3); return { burnt, heat: o.heat }; });
    check('the thatch burns, and water from the yard puts it out', roof.burnt > 0 && roof.heat === 0, roof); await page.context().close();
}
async function lost() { // the first three stages can be
    const page = await open(), wait = () => page.evaluate(() => { const n = B.T.run.losses; let t = 0; while (!B.T.run.lost && t++ < 240) B.run(1); const said = document.getElementById('toybox-lost')?.innerText; B.run(5); return { t, said, task: B.T.run.task, more: B.T.run.losses - n, fire: B.play.front(B.site().wheat), saved: B.site().saved }; });
    await page.evaluate(() => { for (let k = 0; k < 20; k++) B.site().mow({ x: 180 - k * 12, z: 130, heading: -Math.PI / 2 }); }); const mown = await page.evaluate(() => B.site().mown), belt = await wait(), after = await page.evaluate(() => B.site().mown); check('nobody ploughs: the fire comes over the belt, but not in no time; what was mown stays', belt.more === 1 && belt.t > 60 && belt.t < 220 && belt.task === 0 && belt.fire > 500 && after >= mown && mown > 0.1, { belt, mown, after });
    await page.evaluate(() => B.next()); const ditch = await wait(); check('nobody digs: the fire jumps the dry ditch, and the stage begins again', ditch.more === 1 && ditch.t > 60 && ditch.task === 1, ditch);
    await page.evaluate(() => B.next()); const barn = await wait(); check('nobody pours: the barn or the wheat is lost, and all of it is back', barn.more === 1 && barn.t > 25 && barn.task === 2 && barn.saved === 1, barn); await page.context().close();
}
async function boss() {
    const page = await open(); await page.evaluate(() => B.next(3)); await page.evaluate(() => B.run(2.5));
    const push = await page.evaluate(() => { const n = B.T.boss().now; B.truck.water = 1; const was = n.x; B.put(B.truck, n.x - 140, n.z, Math.PI / 2); const x = n.x, z = n.z; B.pour(x, z, 0.8); return { was, now: n.x }; }); check('water pushes the whirlwind away from the jet', push.now > push.was + 40, push);
    const drink = await page.evaluate(() => { const n = B.T.boss().now; for (let i = 0; i < 3; i++) { n.x = 264; n.z = -60; B.run(2); } return { drinks: n.drinks, phase: B.T.boss().fight.index, shadows: n.figures.filter(o => o.m.shadow.visible).length, real: n.figures.filter(o => o.real).length }; }); check('three times in the ditch, and there are four of her, one with a shadow', drink.drinks === 3 && drink.phase === 1 && drink.shadows === 1 && drink.real === 1, drink);
    const air = await page.evaluate(() => { const n = B.T.boss().now, s = B.site(); B.run(2.2); const wet = o => { for (let i = 0; i < 90 && !o.gone && n.figures.includes(o); i++) { s.wetter?.(o.x, o.z, 1, 0); B.run(1 / 60); } }; wet(n.figures.find(o => !o.real)); const wrong = n.wrong, finds = n.finds; for (let i = 0; i < 3; i++) { wet(n.figures.find(o => o.real)); B.run(2.2); } return { wrong, finds, after: n.finds, phase: B.T.boss().fight.index, rides: s.rides }; }); check('hot air vanishes and does not count; the real one found three times, the combine comes', air.wrong === 1 && air.finds === 0 && air.after === 3 && air.phase === 2 && air.rides === 'combine', air);
    const sheaf = await page.evaluate(() => { const { PLOT } = B.map, s = B.site(), hp = B.T.boss().hp(); for (let a = 0; a < 6.3; a += 0.1) for (const r of [60, 100]) s.mow({ x: PLOT.x + Math.sin(a) * r, z: PLOT.z + Math.cos(a) * r, heading: a + Math.PI / 2 }); B.run(0.2); const kept = s.kind[s.wheat.at(PLOT.x, PLOT.z)] === 0, glad = B.T.boss().now.mode; B.run(8); return { hp, kept, glad, done: B.T.run.done }; }); check('the green corner mown, she is glad, and the mission is over', sheaf.glad === 'glad' && sheaf.done, sheaf); await page.context().close();
}
async function screen() {
    const page = await open('', 'pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; const f = window.__next; if (f) window.requestAnimationFrame(f); }); await wait(900);
    const text = await page.evaluate(() => document.body.innerText); check('what is said on the screen is in Polish', /pszenic/i.test(text) && !/wheat|plough/i.test(text), text.replace(/\s+/g, ' ').slice(0, 160)); await page.context().close();
}
const PARTS = { mission, rules, lost, boss, screen };
try { await Promise.all(Object.entries(PARTS).filter(([name]) => !only || name === only).map(([, part]) => part())); } catch (e) { check('the test ran through', false, String(e).slice(0, 400)); }
check('no errors on the page', !errors.length, errors);
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
