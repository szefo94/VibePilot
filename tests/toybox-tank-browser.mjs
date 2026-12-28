// The road rug (src/toybox/rooms/rug.js) in a browser: a scripted driver takes the tank through both ways, and the rules the
// place is built on are checked by hand. Run with `npm run test:toybox-tank`; BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveMission } from './helpers/toyboxDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8796), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms));
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(draw) {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); });
    await page.goto(`${BASE}?toybox=rug&seed=5&autostart&draw=${draw}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { keys }, { tank }, W, { solidWorld }, { beginHits }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'input.js', 'player/vehicles/tank.js', 'combat/weapons.js', 'world/solidWorld.js', 'combat/hits.js'].map(m => import(`/src/${m}`)));
        window.B = { solid: (x, z) => solidWorld().solids.hit(x, -30, z, 10, 0) > 0, hurt(u) { const h = beginHits('missile'); h.damage(u, 9999); h.finish(); }, T, state, tank, keys, W, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); state.planeHP = 100; simulate(1); } }, put(x, z, yaw, far) { plane.position.set(x, -36, z); tank.place(plane.position, yaw); tank.aimAt(yaw, far); B.run(0.1); }, fire(s) { keys.fire = true; B.run(s); keys.fire = false; } };
    });
    return page;
}

async function mission(name, draw, stages) {
    const page = await open(draw), r = await page.evaluate(driveMission, { limit: 420, skill: 0.7 });
    check(`${name}: the scripted driver finishes with stars`, r.done && r.stars >= 1 && r.times.length === stages, r); await page.context().close();
}
async function rules() {
    let page = await open('town');
    const gate = await page.evaluate(() => {
        const [west, east, peg] = B.T.units(), hp = u => u.hp; B.put(480, -260, 1.06); B.fire(2.6); const bank = hp(east) <= 0;
        B.put(0, -185, 0, 90); B.fire(2); const low = hp(peg); B.put(0, -185, 0, 250); B.W.tryFireMissile(); B.run(2); const over = hp(peg) <= 0, shut = !B.T.run.room.rug.open;
        B.put(-560, -250, Math.atan2(-40, 184)); B.fire(1); const last = hp(west) <= 0; B.run(8); return { bank, low, over, shut, last, open: B.T.run.room.rug.open, task: B.T.run.task };
    });
    check('gate: a shell off the wall gets round the corner, only the mortar gets the peg, and three make the atlas fall', gate.bank && gate.low === 10 && gate.over && gate.shut && gate.last && gate.open && gate.task === 1, gate);
    const town = await page.evaluate(() => {
        const scout = B.T.units().find(u => u.kind === 'scout'), kill = () => { scout.hp = 0; return scout.cheatDeath(); }, slept = kill() && scout.asleep; B.put(0, -300, 0); B.run(14); const back = !scout.asleep && scout.hp > 1;
        const box = B.T.units().find(u => u.kind === 'box'); const stood = B.solid(0, 210); B.hurt(box); B.run(0.2); const gone = stood && !B.solid(0, 210); kill(); return { gone, slept, back, still: B.T.run.room.rug.wound };
    });
    check('town: a stopped tank is wound up again while the music plays, and not after; where the music box stood there is room again', town.gone && town.slept && town.back && !town.still, town); await page.context().close();
    page = await open('pins,nutcracker');
    const nut = await page.evaluate(async () => {
        const cross = [430, -255], [, east] = B.T.units(); B.put(...cross, Math.atan2(697 - cross[0], -142 - cross[1])); B.fire(1.5); const bank = east.hp <= 0;
        B.T.skip(); B.run(1); const list = B.T.units(), models = list.map(u => u.group); B.put(0, -480, 0, 205); B.W.tryFireMissile(); B.run(5); const gone = list.map((u, i) => (u.hp <= 0 ? models[i] : null)).filter(Boolean), fell = gone.length, lie = gone.every(g => g.parent && g.visible && Math.abs(new THREE.Vector3(0, 1, 0).applyQuaternion(g.quaternion).y) < 0.2 && g.position.y < -30);
        B.T.skip(); B.run(1); B.T.skip(); B.run(14); const b = B.T.boss(), g = b.unit.group, t = B.tank.drive, back = () => Math.cos(g.rotation.y - Math.atan2(t.x - g.position.x, t.z - g.position.z)); B.put(150, -200, 0); B.run(8);
        const d = Math.hypot(g.position.x - t.x, g.position.z - t.z), before = back(), sealed = b.unit.sealed() && !b.key.unit.sealed; B.tank.aimAt(Math.atan2(g.position.x - t.x, g.position.z - t.z), d + 110); B.run(0.6); B.W.tryFireMissile(); B.run(2.8);
        return { bank, fell, lie, before, after: back(), lured: b.lured(), sealed };
    });
    check('from the chalk cross a shell finds the hidden bullseye', nut.bank, nut);
    check('skittles that are hit fall over and stay in sight', nut.fell >= 5 && nut.lie, nut);
    check('nutcracker: a mortar shell behind him turns his back to the tank', nut.before > 0.7 && nut.after < -0.7 && nut.lured && nut.sealed, nut); await page.context().close();
    page = await open('crusher');
    const boss = await page.evaluate(async () => {
        const { beginHits } = await import('/src/combat/hits.js'), hit = (u, n, w) => { const was = u.hp, h = beginHits(w); h.damage(u, n); h.finish(); return was - u.hp; }; B.T.skip(); B.T.skip(); B.run(1); const b = B.T.boss(), armour = hit(b.unit, 50, 'missile'), shut = hit(b.pack.unit, 50, 'missile');
        b.pack.unit.hp = 0; B.run(0.2); const key = B.T.goal(); B.put(key.x, key.z - 60, 0); B.keys.throttleUp = true; B.run(2); B.keys.throttleUp = false; B.run(6); return { armour, shut, phase: b.fight.index, mode: b.mode(), open: hit(b.unit, 50, 'missile') };
    });
    check('crusher: nothing gets through until he is dazed; his remote control turns him over', boss.armour === 0 && boss.shut === 0 && boss.phase === 2 && boss.mode === 'over' && boss.open === 50, boss); await page.context().close();
}
await Promise.all([rules(), mission('bowling, town, Crusher', 'pins,town,crusher', 4), mission('hoops, flags, Nutcracker', 'jumps,flags,nutcracker', 4)]);
check('no errors in the page', !errors.length, errors);
await browser.close(); console.log(failures ? `${failures} failed` : 'all passed'); process.exit(failures ? 1 : 0);
