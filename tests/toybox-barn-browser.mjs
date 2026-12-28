// The barn at harvest (src/toybox/rooms/barn.js) in a browser: a scripted driver takes the tank through both draws, and the rules the
// place is built on are checked by hand. Run with `npm run test:toybox-barn`; BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveMission } from './helpers/toyboxDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8807), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms));
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(draw) {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); });
    await page.goto(`${BASE}?toybox=barn&seed=5&autostart&draw=${draw}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { keys }, { tank }, W] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'input.js', 'player/vehicles/tank.js', 'combat/weapons.js'].map(m => import(`/src/${m}`)));
        window.B = { T, state, tank, keys, W, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); state.planeHP = 100; simulate(1); } }, put(x, z, yaw, far) { plane.position.set(x, -36, z); tank.place(plane.position, yaw); tank.aimAt(yaw, far); B.run(0.1); }, fire(s) { keys.fire = true; B.run(s); keys.fire = false; } };
    });
    return page;
}

async function mission(name, draw) {
    const page = await open(draw), r = await page.evaluate(driveMission, { limit: 420, skill: 0.7, more: '/tests/helpers/barnPlans.js' });
    check(`${name}: the scripted driver finishes with stars`, r.done && r.stars >= 1 && r.times.length === 4, r); await page.context().close();
}
async function rules() {
    const page = await open('classic');
    const straw = await page.evaluate(() => {
        const b = B.T.run.room.barn, there = () => b.walls.columns.filter(c => c.there).length, all = there(); B.put(-200, -900, 0, 200); B.fire(3); const shells = all - there();
        const [r] = b.rolls; B.run(1); r.x = 0; r.z = -900; r.vx = 0; r.vz = 4; B.run(1.5); return { all, shells, bale: all - there(), open: b.walls.open(0) };
    });
    check('maze: shells stay in the straw, a rolling bale goes through it', straw.shells === 0 && straw.bale > 0 && straw.open, straw);
    const roof = await page.evaluate(async () => {
        const { landing } = await import('/src/player/vehicles/tank.js'), { camera } = await import('/src/core/scene.js'), out = []; B.T.skip(); B.run(1); B.state.missileAmmo = 2;
        for (const [x, z, off] of [[250, -190, 25], [60, -190, -25], [560, 40, 0]]) {
            const u = B.T.stage().units().find(o => o.kind === 'hatch'), g = u.group.position, yaw = Math.atan2(g.x - x, g.z - z), d = Math.hypot(g.x - x, g.z - z) + off, seen = new THREE.Vector3(); u.hp = 1e6;
            B.put(x, z, yaw, d); B.run(2, () => { B.tank.aimAt(yaw, d); B.tank.camera(1, camera); }); camera.updateMatrixWorld(true); seen.copy(g).project(camera);
            const on = landing(new THREE.Vector3()).distanceTo(g); B.state.missileAmmo = 2; B.tank.use('missile'); B.run(1.6, () => B.tank.aimAt(yaw, d)); out.push({ caught: B.tank.caught, on, hit: u.hp < 1e6, above: camera.position.y > g.y, seen: Math.abs(seen.x) < 0.8 && Math.abs(seen.y) < 0.8 }); u.hp = 60;
        }
        B.put(-640, 560, 1.57); B.run(0.2); return { out, elsewhere: B.tank.roof === null };
    });
    check('grain: near a hatch the mortar\'s ring catches on it, the camera sees the roof, and the bomb hits', roof.out.every(o => o.caught && o.on < 1 && o.hit && o.above && o.seen) && roof.elsewhere, roof);
    const grain = await page.evaluate(async () => {
        const { beginHits } = await import('/src/combat/hits.js'), hit = (u, n, w) => { const was = u.hp, h = beginHits(w); h.damage(u, n); h.finish(); return was - u.hp; }; B.run(0.1);
        const s = B.T.stage(), train = B.T.run.room.barn.train, lid = s.units().find(u => u.kind === 'hatch'), shell = hit(lid, 40, 'cannon'), mortar = hit(lid, 85, 'missile'); for (const u of s.units()) if (u.kind === 'hatch') u.hp = 0;
        let i = 0; while (!s.going() && i++ < 60) B.run(1); const started = s.going(), full = train.grain; train.grain = 0.01; const task = B.T.run.task; B.put(700, -100, 0); for (i = 0; i < 40 && train.grain > 0 && train.grain < 50; i++) B.run(1); const empty = train.grain <= 0; B.run(8); const again = train.grain;
        return { shell, mortar, started, full, empty, again, same: B.T.run.task === task, going: B.T.stage().going() };
    });
    check('grain: only the mortar opens a hatch; an empty wagon starts the stage again, not the mission', grain.shell === 0 && grain.mortar > 0 && grain.started && grain.full > 99 && grain.empty && grain.again > 60 && grain.same && grain.going, grain);
    const boss = await page.evaluate(async () => {
        const { beginHits } = await import('/src/combat/hits.js'), hit = (u, n, w) => { const was = u.hp, h = beginHits(w); h.damage(u, n); h.finish(); return was - u.hp; }; B.T.skip(); B.run(1); const b = B.T.boss(), engine = hit(b.unit, 50, 'missile'), phase = () => b.fight.index, out = [phase()];
        for (const l of b.lamps) l.unit.hp = 0; B.put(0, 1040, 0); B.run(0.3); out.push(phase());
        const barn = B.T.run.room.barn; for (let k = 0; k < 2; k++) { for (let i = 0; i < 40 && b.jams() === k; i++) { B.put(-700, 1040, 0); const g = b.body.group.position, y = b.yaw(), r = barn.rolls[0]; r.held = false; r.x = g.x + Math.sin(y) * 235; r.z = g.z + Math.cos(y) * 235; r.vx = -Math.sin(y) * 4; r.vz = -Math.cos(y) * 4; r.by = null; B.run(0.4); } B.run(4); } out.push(phase());
        return { engine, out, jams: b.jams(), mode: b.mode(), open: hit(b.unit, 50, 'missile') };
    });
    check('Bison: lamps, then two bales in his header, and only then his engine', boss.engine === 0 && boss.out.join() === '0,1,2' && boss.mode === 'spin' && boss.open === 50, boss); await page.context().close();
}
await rules(); await Promise.all([mission('hens', 'hens'), mission('billiards', 'billiards')]);
check('no errors in the page', !errors.length, errors);
await browser.close(); console.log(failures ? `${failures} failed` : 'all passed'); process.exit(failures ? 1 : 0);
