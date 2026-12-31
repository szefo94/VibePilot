// The farm sandbox (src/toybox/rooms/sandbox.js) in a browser: a scripted driver and a pilot take it from the convoy to the boss, and
// the rules of the siege (shells, turrets, the flag, losing, the wall) are checked by hand. Run with `npm run test:toybox-sandbox`;
// BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveMission } from './helpers/toyboxDriver.mjs';
import { flyMission } from './helpers/toyboxPilot.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8801), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms));
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); });
    await page.goto(`${BASE}?toybox=sandbox&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { tank }, { vehicle }, { beginHits }, { solidWorld }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'player/vehicles/tank.js', 'player/vehicle.js', 'combat/hits.js', 'world/solidWorld.js'].map(m => import(`/src/${m}`)));
        window.B = { T, state, plane, tank, vehicle, run(s) { for (let i = 0; i < s * 60; i++) { state.planeHP = 100; simulate(1); } }, put(x, z, yaw = 0) { plane.position.set(x, T.map.arena.floor + 14, z); tank.place(plane.position, yaw); }, hit(u, n) { const h = beginHits('missile'); h.damage(u, n); h.finish(); }, until(f, s) { for (let i = 0; i < s * 4 && !f(); i++) B.run(0.25); return !!f(); }, wall: () => solidWorld().solids.segment(-300, T.map.arena.floor + 40, 160, -120, T.map.arena.floor + 40, 160, 2, 0, {}) !== 0 };
    });
    return page;
}
async function mission(name, query) {
    const page = await open(query), legs = [await page.evaluate(driveMission, { limit: 420, skill: 0.7, debug: process.argv.includes('--log') })]; legs.push(await page.evaluate(flyMission, { limit: 300, skill: 0.8 }));
    const r = legs.at(-1), more = await page.evaluate(() => ({ losses: B.T.run.losses, targets: B.T.list.map(s => s.target), turrets: B.T.run.room.sandbox.shop.spots.map(o => o.kind), shells: B.T.run.room.sandbox.shells })); if (process.argv.includes('--log')) console.log(JSON.stringify(legs, null, 1));
    check(`${name}: tank, then plane: the scripted players finish with stars`, r.done && r.stars >= 1, { ...r, log: undefined, ...more }); await page.context().close();
}
async function rules() {
    let page = await open();
    const convoy = await page.evaluate(() => {
        const S = B.T.run.room.sandbox, u = B.T.units()[0], start = S.shells; B.put(0, 100); B.hit(u, 9999); B.run(3); const lie = S.lies.left, g = u.group.position; B.put(g.x, g.z); B.run(3); return { tank: B.vehicle() === B.tank, start, lie, got: S.shells };
    });
    check('convoy: a stopped truck spills its seashells, and the tank picks them up', convoy.tank && convoy.start === 0 && convoy.lie >= 14 && convoy.got > 7, convoy);
    const siege = await page.evaluate(() => {
        B.T.skip(); const S = B.T.run.room.sandbox, had = S.shells, spot = S.shop.spots[0], tag = spot.tags[0].mesh.position, points = B.T.result().points; B.run(0.5); B.put(tag.x, tag.z); B.run(1.2); const bought = [spot.kind, had - S.shells];
        const circle = [spot.ring.radius(), spot.ring.material.color.getHex()]; S.shop.build(0, null); S.shells = 5; B.put(tag.x, tag.z); B.run(1.2); circle.push(spot.ring.radius()); const poor = spot.kind, wall = B.wall(); B.put(-600, -600);
        const pulled = B.until(() => S.flag.up < 0.9, 60), lost = B.until(() => B.T.run.lost, 60); B.run(4); return { had, bought, circle, poor, wall, pulled, lost, again: [B.T.run.task, S.flag.up, S.shells === had, B.T.run.losses], fewer: points - B.T.result().points };
    });
    check('siege: a turret costs shells; whoever does nothing loses the flag, and begins only this stage again', siege.had >= 70 && siege.bought.join() === 'gun,30' && siege.poor === null && siege.wall && siege.pulled && siege.lost && siege.again.join() === '1,1,true,1' && siege.fewer > 0, siege);
    check('the turret shows how far it reaches: a dashed circle that goes with it', siege.circle[0] > 200 && siege.circle[1] > 0 && siege.circle[2] === 0, siege.circle);
    const flag = await page.evaluate(() => { const S = B.T.run.room.sandbox; B.put(0, 100); B.until(() => B.T.units().length > 3, 15); S.flag.up = 0.5; B.run(4); const up = S.flag.up, u = B.T.units()[0], g = u.group.position, l = S.lies.left; B.put(-600, -600); B.hit(u, 999); B.run(0.5); return { up, shells: S.lies.left - l, toppled: u.hp <= 0 && !!g }; });
    check('siege: the flag goes up again when nobody pulls, and the fallen leave shells', flag.up > 0.6 && flag.shells >= 3 && flag.toppled, flag); await page.context().close();
    page = await open();
    const call = await page.evaluate(() => { B.T.skip(); const st = B.T.stage(); B.run(4); const early = st.call; B.put(-600, -600); B.until(() => B.T.run.room.sandbox.flag.up < 0.95, 60); const at = st.call; B.run(2); return { early, at, held: st.call, text: st.count() }; });
    check('siege: the call for the plane goes on by itself, and is cut off while they pull at the flag', call.early > 0.03 && call.at > call.early && call.held === call.at && call.text.startsWith('📻'), call); await page.context().close();
    for (const name of ['digger', 'mole']) {
        page = await open(`&draw=${name}`);
        const r = await page.evaluate(() => { const last = B.T.list.length - 1; while (B.T.list[B.T.run.task].kind !== 'siege') B.T.skip(); const st = B.T.stage(); B.until(() => { for (const u of B.T.units()) if (u.hp > 0) B.hit(u, 9999); return !B.wall(); }, 90); const open = !B.wall(), siege = B.T.run.task < last, held = st.done?.(); B.until(() => B.T.run.task === last, 10); B.run(2); const b = B.T.boss(), g = b.unit.group.position; return { open, siege, held, plane: B.vehicle() === null, boss: b.unit.name, at: [Math.round(g.x), Math.round(g.z)] }; });
        check(`${name}: the west wall falls when the castle is held, and the boss is there, for the plane`, r.open && r.siege && r.plane && Math.hypot(r.at[0] + 290, r.at[1] - 160) < 200, r); await page.context().close();
    }
}
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7), jobs = { rules, digger: () => mission('digger', '&draw=digger'), mole: () => mission('mole', '&draw=mole') };
await Promise.all(Object.entries(jobs).filter(([n]) => !only || n === only).map(([n, f]) => f().catch(e => check(n, false, String(e.message ?? e).slice(0, 500)))));
check('no errors in the page', !errors.length, errors.slice(0, 5));
await browser.close(); console.log(failures ? `${failures} failed` : 'all passed'); process.exit(failures ? 1 : 0);
