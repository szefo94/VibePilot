// The brick restaurant (src/toybox/rooms/cafe.js) in a browser: scripted players take it through all of its vehicles, and the
// rules it is built on (the castle, the shop, losing) are checked by hand. Run with `npm run test:toybox-cafe`; BROWSER_PATH as
// for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { flyHeli } from './helpers/heliPilot.mjs';
import { driveMission } from './helpers/toyboxDriver.mjs';
import { flyMission } from './helpers/toyboxPilot.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8797), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms));
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open() {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); });
    await page.goto(`${BASE}?toybox=cafe&seed=5&autostart`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { tank }, { vehicle }, { beginHits }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'player/vehicles/tank.js', 'player/vehicle.js', 'combat/hits.js'].map(m => import(`/src/${m}`)));
        window.B = { T, state, plane, vehicle, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); state.planeHP = 100; simulate(1); } }, put(x, z, yaw = 0) { plane.position.set(x, -36, z); tank.place(plane.position, yaw); }, hit(u, n) { const h = beginHits('missile'); h.damage(u, n); h.finish(); }, until(f, s) { for (let i = 0; i < s * 4 && !f(); i++) B.run(0.25); return f(); } };
    });
    return page;
}

async function mission() {
    const page = await open(), legs = [];
    legs.push(await page.evaluate(flyHeli, { limit: 200, tasks: 1, cruise: 410 })); legs.push(await page.evaluate(driveMission, { limit: 420, skill: 0.7, debug: !!process.argv[2] })); legs.push(await page.evaluate(flyMission, { limit: 240, skill: 0.8 }));
    const r = legs.at(-1), losses = await page.evaluate(() => B.T.run.losses); if (process.argv[2]) console.log(JSON.stringify(legs, null, 1));
    check('helicopter, tank and jet: the scripted players finish with stars', r.done && r.stars >= 1 && r.times.length === 4, { ...r, losses }); await page.context().close();
}
async function rules() {
    let page = await open();
    const cubes = await page.evaluate(() => {
        B.T.skip(); const C = B.T.run.room.cafe; B.until(() => B.T.units().some(u => u.mode === 'run'), 8); const u = B.T.units().find(o => o.mode === 'run'); B.hit(u, 999); const paid = C.sugar; B.run(5); const lot = C.castle.built;
        B.put(-840, -560); const raged = B.until(() => B.T.units().some(o => o.mode === 'rage'), 40), before = C.castle.built; const melted = B.until(() => B.T.stage().melted() > 0, 30); return { paid, lot, raged, melted, before, after: C.castle.built };
    });
    check('sugar monsters: a dead one builds a lot of the castle and pays; an enraged one dissolves and leaves nothing', cubes.paid === 16 && cubes.lot === 1 && cubes.raged && cubes.melted && cubes.after === cubes.before, cubes);
    const ants = await page.evaluate(() => {
        B.T.skip(); const C = B.T.run.room.cafe, had = C.sugar, tag = C.shop.spots[0].tags[0].mesh.position, points = B.T.result().points; B.run(1); B.put(tag.x, tag.z); B.run(1.2); const bought = [C.shop.spots[0].kind, had - C.sugar]; const circle = [C.shop.spots[0].ring.radius(), C.shop.spots[0].ring.material.color.getHex()]; C.shop.build(0, null); C.sugar = 5; B.put(tag.x, tag.z); B.run(1.2); circle.push(C.shop.spots[0].ring.radius()); const poor = C.shop.spots[0].kind;
        B.put(-840, -560); const lost = B.until(() => B.T.run.lost, 70), left = C.castle.left; B.run(4); return { bought, circle, poor, lost: !!lost, left, again: [B.T.run.task, C.castle.left, C.sugar === had, B.T.run.losses], fewer: points - B.T.result().points };
    });
    check('ants: a turret costs sugar; whoever does nothing loses the castle, and begins the stage again', ants.bought[0] && ants.bought[1] >= 25 && ants.poor === null && ants.lost && ants.left === 0 && ants.again.join() === '2,1,true,1' && ants.fewer > 0, ants); check('the turret shows how far it reaches: a dashed circle that goes with it', ants.circle[0] > 200 && ants.circle[1] > 0 && ants.circle[2] === 0, ants.circle); await page.context().close();
    page = await open();
    const boss = await page.evaluate(() => {
        B.T.skip(); B.T.skip(); B.T.skip(); B.run(5); const b = B.T.boss(), was = b.unit.hp; B.hit(b.unit, 60); const armour = b.unit.hp === was, from = b.left(); B.put(-840, -560); B.run(8); const nearer = b.left() < from;
        B.hit(b.knees[0].unit, 999); b._near(-442); const lost = !!B.until(() => B.T.run.lost, 5); B.run(4); const again = [b.scene(), b.knees[0].alive, b.left() > 0.9]; B.hit(b.knees[1].unit, 999); B.run(3); const ant = b.scene(), at = b.left(); b._near(0); B.run(0.2); const close = b.left(); B.hit(b.glass[0].unit, 999); B.run(2); const thrown = b.left() - close;
        for (const c of b.glass) B.hit(c.unit, 999); B.run(1); const jet = [b.scene(), B.vehicle() === null, B.plane.position.y > 150]; const core = b.unit.hp; B.hit(b.unit, 60); const shut = b.unit.hp === core; for (const c of b.cuffs) B.hit(c.unit, 999); B.run(0.5); B.hit(b.unit, 9999); B.run(4); return { armour, nearer, lost, again, ant, at, thrown, jet, shut, done: B.T.run.done };
    });
    check('Barista: he walks to the castle and can win; legs, ant, android; each scientist throws him back; the jet for the end', boss.armour && boss.nearer && boss.lost && boss.again.join() === 'coffee,false,true' && boss.ant === 'ant' && boss.thrown > 0.15 && boss.jet.join() === 'android,true,true' && boss.shut && boss.done, boss); await page.context().close();
}
await Promise.all([rules(), mission()]);
check('no errors in the page', !errors.length, errors);
await browser.close(); console.log(failures ? `${failures} failed` : 'all passed'); process.exit(failures ? 1 : 0);
