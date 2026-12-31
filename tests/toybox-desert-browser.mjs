// The desert in a sandstorm (src/toybox/rooms/desert.js) in a browser: a scripted driver takes the tank through the whole mission, and the rules the
// place is built on are checked by hand. Run with `npm run test:toybox-desert`; -- --only=<part> runs one of mission, rules, story. BROWSER_PATH as for
// the other browser tests.
/* global B: writable, D: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveMission } from './helpers/toyboxDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8829), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms));
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); });
    await page.goto(`${BASE}?toybox=desert&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { keys }, { tank }, W] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'input.js', 'player/vehicles/tank.js', 'combat/weapons.js'].map(m => import(`/src/${m}`)));
        window.B = { T, state, tank, keys, W, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); state.planeHP = 100; simulate(1); } }, put(x, z, yaw, far) { plane.position.set(x, -36, z); tank.place(plane.position, yaw); tank.aimAt(yaw, far); B.run(0.1); }, fire(s) { keys.fire = true; B.run(s); keys.fire = false; } };
    });
    return page;
}


async function mission() {
    const page = await open(), r = await page.evaluate(driveMission, { limit: 700, skill: 0.7, more: '/tests/helpers/desertPlans.js' });
    check('the scripted driver finishes with stars', r.done && r.stars >= 1 && r.times.length === 4, r);
    const drives = (await page.evaluate(() => window.drives)).slice(1); check('fifteen seconds of driving or more from every fight to the next', drives.length === 5 && drives.every(s => s >= 15), drives); await page.context().close();
}
async function rules() {
    const page = await open();
    const start = await page.evaluate(async () => {
        const { scene } = await import('/src/core/scene.js'), { PL } = await import('/src/lang/pl.js'), { LINES, PLATOON_CAST } = await import('/src/toybox/rooms/desertTalk.js'), { WAVES } = await import('/src/toybox/rooms/desert.js'), d = B.T.run.room.desert;
        window.D = d; window.M = await import('/src/toybox/rooms/desertMap.js'); window.UNSAID = [...Object.values(LINES).flat(), ...PLATOON_CAST.flatMap(c => [c.name, c.role])].filter(t => !Object.hasOwn(PL, t)); return { friends: d.allies.length, fog: scene.fog.density, sight: B.T.run.room.desert.allies.every(a => a.hp > 0), unsaid: window.UNSAID, waves: WAVES.length };
    });
    check('three friends, a storm, and all they say is in Polish', start.friends === 3 && start.fog > 0.004 && start.sight && !start.unsaid.length, start);
    const march = await page.evaluate(() => {
        let g = B.T.goal().clone(); B.put(g.x, g.z - 60, 0); B.run(0.5); const alone = D.living().length === 0; g = B.T.goal().clone(); const out = { alone }; B.put(g.x, g.z - 60, 0); B.run(0.5); out.lit = B.T.stage().count(); out.foes = D.living().length; B.put(g.x, g.z + 20, 0); B.run(6); out.followed = D.allies.every(a => Math.hypot(a.group.position.x - B.tank.drive.x, a.group.position.z - B.tank.drive.z) < 260); return out;
    });
    check('march: lamp posts light up, somebody waits behind the second, and the friends keep up', march.lit === '2/14' && march.alone && march.foes > 0 && march.followed, march);
    const friend = await page.evaluate(() => { for (const u of D.living()) u.hp = 0; B.run(1); const a = D.allies[0]; a.take(999); B.put(a.group.position.x + 400, a.group.position.z, 0); B.run(2); const down = a.down; const p = a.group.position; B.put(p.x + 46, p.z, 0); B.run(5); return { down, up: !a.down }; });
    check('a friend whose spring has run down stands until he is wound up', friend.down && friend.up, friend);
    const well = await page.evaluate(() => {
        B.T.skip(); B.run(5); const s = B.T.stage(), task = B.T.run.task, early = s.here() || s.wave() >= 0 || D.living().length > 0, [x, z] = window.M.ROAD.at(window.M.STOPS.well - 300); B.put(x, z, 0); B.run(5.2); const full = s.water(), wave = s.wave(), came = D.living().length; s.spoil(60); const spoilt = s.water(); s.spoil(999); B.run(0.2); let i = 0; while (B.T.stage().water() <= 0 && i++ < 20) B.run(1); const back = Math.round(Math.hypot(B.tank.drive.x - window.M.WELL.x, B.tank.drive.z - window.M.WELL.z)); return { back, early, full, wave, came, spoilt, again: B.T.stage().water(), first: B.T.stage().wave() <= 0, same: B.T.run.task === task };
    });
    check('well: nobody comes before the column is there; then waves come, it can be lost, and only that stage starts again, beside the well', !well.early && well.came > 0 && well.wave === 0 && well.spoilt === well.full - 60 && well.again === well.full && well.first && well.same && well.back < 260, well);
    const raid = await page.evaluate(() => {
        B.T.skip(); B.run(0.3); const [x, z] = window.M.ROAD.at(window.M.STOPS.raid - 380); B.put(x, z, 0); B.run(2); const s = B.T.stage(), slept = s.sleeping(), quiet = D.living().every(u => u.asleep), dumps = s.units().length; s.units()[0].hp = 0; B.run(0.5); return { slept, quiet, dumps, awake: !s.sleeping() && D.living().every(u => !u.asleep), count: s.count() };
    });
    check('raid: the guards sleep until something blows up', raid.slept && raid.quiet && raid.dumps === 4 && raid.awake && raid.count === '1/4', raid);
    const on = await page.evaluate(() => { const s = B.T.stage(), task = B.T.run.task; for (let i = 0; i < 3; i++) { for (const u of s.units()) u.hp = 0; B.run(0.5); } for (const u of D.living()) u.hp = 0; B.run(1); const waits = B.T.run.task === task && !!B.T.goal() && !B.T.boss(), [x, z] = window.M.ROAD.at(window.M.STOPS.den - 380); B.put(x, z, 0); B.run(1); return { waits, boss: !!B.T.boss() }; });
    check('the Fennec waits until somebody has driven up to his den', on.waits && on.boss, on);
    const boss = await page.evaluate(async () => {
        const { beginHits } = await import('/src/combat/hits.js'), { scene } = await import('/src/core/scene.js'), { sheltered } = await import('/src/toybox/rooms/desertFennec.js'), { DEN } = await import('/src/toybox/rooms/desertMap.js');
        const hit = (u, n, w) => { const was = u.hp, h = beginHits(w); h.damage(u, n); h.finish(); return was - u.hp; }; const b = B.T.boss(), engine = hit(b.unit, 50, 'missile'), out = [b.fight.index]; for (const e of b.ears) e.unit.hp = 0; B.run(0.5); out.push(b.fight.index);
        const [rx, rz] = DEN.rocks[2], behind = sheltered(rx, rz - 60), open = sheltered(DEN.x + 90, DEN.z - 120); const { at } = b.press; B.put(at.x, at.z, 0); B.run(1); out.push(b.fight.index); B.run(8); return { engine, out, behind, open, fog: scene.fog.density, after: hit(b.unit, 50, 'missile') };
    });
    check('Fennec: his ears, then the switch, and only then his engine; a rock keeps the wind off, and the storm settles', boss.engine === 0 && boss.out.join() === '0,1,2' && boss.behind && !boss.open && boss.fog < 0.001 && boss.after > 0, boss); await page.context().close();
}
async function story() {
    const page = await open('&story'), r = await page.evaluate(async () => { const { scene } = await import('/src/core/scene.js'); B.run(4); let n = 0; scene.traverse(() => n++); return { n, task: B.T.run.task, id: B.T.place.id }; });
    check('it opens as a chapter of the story', r.id === 'desert' && r.task === 0, r); await page.context().close();
}
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(','); await Promise.all(Object.entries({ mission, rules, story }).filter(([k]) => !only || only.includes(k)).map(([, f]) => f()));
check('no errors in the page', !errors.length, errors);
await browser.close(); console.log(failures ? `${failures} failed` : 'all passed'); process.exit(failures ? 1 : 0);
