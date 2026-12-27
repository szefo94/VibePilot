// The church fair (src/toybox/rooms/fair.js) in a browser: a scripted pilot flies both draws from start to finish, and the rules the
// place is built on are checked by hand. Run with `npm run test:toybox-fair`; BROWSER_PATH as in browser-probes.mjs.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { flyFair } from './helpers/fairPilot.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8797), BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [], check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(draw) {
    const page = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage(); page.on('pageerror', e => errors.push(`${draw}: ${e.message}`));
    await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); });
    await page.goto(`${BASE}?toybox=fair&draw=${draw}&autostart`);
    for (let i = 0; i < 150; i++, await wait(200)) if (await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false)) break;
    await page.evaluate(async () => { // B: what the checks by hand need
        window.__hold = true; const [{ _toyboxDebug: T }, { simulate }, { plane }, { heli, rope }, { groundLevel: F }, M] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'player/plane.js', 'player/vehicles/heli.js', 'config.js', 'toybox/rooms/fairMap.js'].map(m => import(`/src/${m}`)));
        window.B = { T, M, F, heli, rope, p: plane.position, run(s) { for (let i = 0; i < Math.round(s * 60); i++) simulate(1); }, /** Held in the air at a point for s seconds. */ stay(x, y, z, s) { for (let i = 0; i < s * 60; i++) { plane.position.set(x, F + y, z); heli.vel.set(0, 0, 0); simulate(1); } } };
    });
    return page;
}

const flights = ['balloons,fire', 'gallery,floss'].map(async draw => {
    const page = await open(draw), r = await page.evaluate(flyFair, { limit: 420 });
    check(`${draw}: the scripted pilot finishes with a star, through every phase of the wheel`, r.done && r.stars >= 1 && r.log.filter(([k]) => k.startsWith('3.')).length === 3, r);
    await page.context().close();
});

const page = await open('balloons,fire');
const roosters = await page.evaluate(() => { const { B } = window; for (let i = 0; i < 3; i++) B.T.skip(); B.run(1); const fair = B.T.run.room.fair; fair.wake(2); fair.board(); B.run(20); const alive = fair.flock.filter(u => u.hp > 0); return { n: alive.length, riders: [...fair.riders.keys()], near: alive.map(u => Math.round(u.group.position.distanceTo(fair.seat(u.ride)))) }; });
check('roosters who got away ride in the golden gondolas', roosters.n === 2 && roosters.riders.length === 2 && roosters.near.every(d => d < 60), roosters);
const drop = await page.evaluate(() => { const { B } = window, fair = B.T.run.room.fair, boss = B.T.boss(), at = () => { const c = fair.wheel.cars.find(o => !o.off && o.gold && Math.sin(o.i / 8 * Math.PI * 2 + fair.wheel.turn) > 0.9); return c && fair.seat(c.i); }; for (let i = 0; i < 200 && !B.heli.carrying; i++) { const q = at(); if (boss.now.held) { B.heli.vel.y = 0.7; B.run(0.1); } else if (q) B.stay(q.x, q.y - B.F + 24 + 46, q.z, 0.2); else B.run(0.2); } const had = !!B.heli.carrying; B.heli.release(); B.run(0.5); return { had, again: !!B.heli.carrying, hp: boss.hp() }; });
check('a gondola comes off on the hook, and stays off it once let go', drop.had && !drop.again && drop.hp === 275, drop);
const plumb = await page.evaluate(async () => {
    const { B } = window, { heli, rope, p } = B, { keys } = await import('/src/input.js'), { solidWorld } = await import('/src/world/solidWorld.js'), { state } = await import('/src/state.js'), S = solidWorld().solids; B.T.run.room.fair.gear(true);
    const tilt = () => Math.round(Math.atan2(Math.hypot(rope.end.x - p.x, rope.end.z - p.z), p.y - 6 - rope.end.y) * 57.3), fly = (s, ...held) => { for (const k of held) keys[k] = true; for (let i = 0; i < s * 60; i++) { state.planeHP = 100; B.run(1 / 60); } for (const k of held) keys[k] = false; };
    p.set(0, B.F + 330, 0); heli.vel.set(0, 0, 0); heli.heading = 0; fly(3); fly(2, 'throttleUp'); const steady = tilt(); fly(2); const stopped = tilt();
    // Low over the floor there is no room for the whole line; and thrown up over the machine the hook comes back
    let spot = null; for (let x = -300; x <= 300 && !spot; x += 30) for (let z = -300; z <= 300 && !spot; z += 30) if (S.floorAt(x, z, B.F + 300) === B.F && !S.hit(x, B.F + 26, z, 24, 0)) spot = [x, z];
    p.set(spot[0], B.F + 25, spot[1]); heli.vel.set(0, 0, 0); rope.end.set(spot[0] + 36, B.F + 5, spot[1]); rope.vel.set(0, 0, 0); fly(2); const low = tilt();
    B.stay(0, 330, 0, 3); rope.end.set(0, B.F + 330 + 30, 0); rope.vel.set(1, 0, 0); B.stay(0, 330, 0, 3); return { steady, stopped, low, over: tilt(), len: Math.round(rope.len) };
});
check('the hook hangs under the helicopter: in steady flight, two seconds after stopping, low over the floor, and thrown over the top', plumb.len === 40 && plumb.steady <= 15 && plumb.stopped <= 5 && plumb.low <= 5 && plumb.over <= 5, plumb);
const wind = await page.evaluate(() => { const { B } = window, fair = B.T.run.room.fair, boss = B.T.boss(), { x, y, z } = B.M.WHEEL; for (const c of fair.wheel.cars) if (c.gold && !c.off) { c.off = true; fair.loosen(c); c.group.visible = false; } B.run(1); const phase = boss.fight.index; B.stay(x + 138, y + 178, z, 2); const braked = boss.now.speed; B.stay(x - 138, y + 178, z, 2); return { phase, braked, driven: boss.now.speed }; });
check('the rotor brakes the wheel on the side that comes up, and drives it on the other', wind.phase === 1 && wind.braked < 0.9 && wind.driven > wind.braked, wind);
const shock = await page.evaluate(async () => { const { B } = window, boss = B.T.boss(), { state } = await import('/src/state.js'), { x, y, z } = B.M.WHEEL; for (let i = 0; i < 40 && boss.fight.index < 2; i++) B.stay(x + 138, y + 178, z, 0.5); const [px, py, pz] = B.M.WHEEL.ring; B.run(0.1); for (let i = 0; i < 60 && !boss.now.held; i++) B.stay(px, py + 46, pz, 0.1); const held = boss.now.held, hp = state.planeHP; for (let i = 0; i < 80 && boss.now.held; i++) B.run(0.1); return { phase: boss.fight.index, held, let: !boss.now.held, hurt: hp - state.planeHP, alive: boss.unit.hp > 0 }; });
check('whoever holds on to the plug under the red lamp gets a shock', shock.phase === 2 && shock.held && shock.let && shock.hurt >= 10 && shock.alive, shock);
await Promise.all(flights);
check('no errors on the pages', !errors.length, errors);
await browser.close(); server.kill();
console.log(failures ? `\n${failures} failed` : '\nall passed'); process.exit(failures ? 1 : 0);
