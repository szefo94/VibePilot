// Grandpa's field (src/toybox/rooms/field.js) in a browser: a scripted farmhand does the whole day's work, and the rules the place is
// built on are checked by hand. Run with `npm run test:toybox-field`; BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { workField } from './helpers/fieldDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8809), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms));
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open() {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); });
    await page.goto(`${BASE}?toybox=field&seed=5&autostart`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig }, map, { newRide }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/farm.js', 'toybox/rooms/fieldMap.js', 'player/vehicles/farmDrive.js'].map(m => import(`/src/${m}`)));
        window.B = { T, keys, rig, map, field: () => T.run.room.field, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } }, put(x, z, heading = 0) { rig.t = newRide(x, z, heading); },
            honk() { keys.fire = true; B.run(0.1); keys.fire = false; B.run(0.1); }, drive(s, f) { keys.throttleUp = true; B.run(s, f); keys.throttleUp = false; } };
    });
    return page;
}

async function mission() {
    const page = await open(), r = await page.evaluate(workField, { limit: 480 });
    check('the scripted farmhand finishes the day with stars, and nothing breaks', r.done && r.stars >= 2 && r.times.length === 4 && r.crashes === 0, r);
    check('the Turnip went through all her phases', [0, 1, 2, 3].every(k => r.log.some(l => l.endsWith(`phase ${k}`))), r.log); await page.context().close();
}
async function fields() {
    const page = await open();
    const mole = await page.evaluate(() => {
        const s = B.T.stage(), { grid } = B.field().soil, m = s.moles[0]; B.run(0.5); const roomy = m.out; grid.mark(m.x, m.z - 90, Math.PI / 2, 12, 400); grid.mark(m.x, m.z + 90, Math.PI / 2, 12, 400); B.run(1); const two = m.out; grid.mark(m.x - 80, m.z, 0, 12, 200); grid.mark(m.x + 80, m.z, 0, 12, 200); B.run(1);
        B.put(-240, -440, 0); B.run(0.2); const done0 = grid.done; B.drive(2); const up = grid.done - done0; B.put(-240, -350, 0); B.rig.tool = true; B.drive(2); return { roomy, two, four: m.out, up, down: grid.done - done0, moles: s.count() };
    });
    check('a mole with room stays, one closed in by furrows moves out', !mole.roomy && !mole.two && mole.four, mole); check('the plough turns the earth only when it is down', mole.up === 0 && mole.down > 20, mole);
    const corn = await page.evaluate(() => {
        B.T.skip(); B.run(0.2); const s = B.T.stage(), { grid } = B.field().wheat, W = B.map.WAGON; let i = 0; while (!s.full() && i++ < 40) { B.put(240 + (i % 6) * 90, -350, 0); for (const b of s.boars) b.startle(0); B.drive(4); }
        const full = s.tank(), done = grid.done; B.put(760, -350, 0); B.drive(3); const more = grid.done - done; B.put(W.x - 60, W.z + 70, 0); B.run(1); const shut = s.tank(); B.rig.tool = true; B.run(3); const poured = full - s.tank(); return { full, more, shut, poured, wagon: B.field().wagon };
    });
    check('a full tank cuts no more; it empties beside the wagon, pipe out', corn.full >= 620 && corn.more === 0 && corn.shut === corn.full && corn.poured > 500 && corn.wagon > 0.3, corn);
    const boar = await page.evaluate(() => {
        const meet = honk => { const b = B.T.stage().boars.find(o => !o.out); for (let i = 0; i < 900 && b.mode !== 'snort'; i++) { if (i % 30 === 0) { B.put(b.x, b.z - 120, 0); B.rig.tool = false; } B.run(1 / 60); } const met = b.mode === 'snort'; if (honk) B.honk(); let pushed = 0; for (let i = 0; i < 150; i++) { B.run(1 / 60); pushed = Math.max(pushed, B.rig.mud); } return { met, pushed, mode: b.mode }; };
        return [meet(true), meet(false)];
    });
    check('a boar who digs in his heels charges, unless the horn is quicker', boar[0].met && boar[0].pushed === 0 && boar[1].met && boar[1].pushed > 0, boar); await page.context().close();
}
async function pulling() {
    const page = await open();
    const tow = await page.evaluate(() => {
        B.T.skip(); B.run(0.2); B.T.skip(); B.run(0.2); const s = B.T.stage(), o = B.field().stuck[0]; B.put(o.x + 40, o.z - 60, 0.5); B.run(0.2); const on = s.on() === o, lines = { slip: 0 }; let had = on;
        B.keys.throttleUp = true; for (let i = 0; i < 700 && !lines.slip && !o.free; i++) { B.run(1 / 60); if (had && !s.on() && !o.free) lines.slip = i; had = !!s.on(); } B.keys.throttleUp = false; const lost = o.free;
        for (let i = 0; i < 3000 && !o.free; i++) { if (!s.on()) { if (i % 60 === 0) B.put(o.x + 40, o.z - 60, 0.5); B.keys.throttleUp = false; } else B.keys.throttleUp = !(s.tow.holds && s.tow.strain > 0.2); B.run(1 / 60); } B.keys.throttleUp = false; return { on, ...lines, lost, free: o.free };
    });
    check('the rope goes on by itself, slips if one only pulls, and holds with feeling', tow.on && tow.slip > 0 && !tow.lost && tow.free, tow);
    const slap = await page.evaluate(() => { B.T.skip(); B.run(0.2); const b = B.T.boss(); let warned = 0, mud = 0; for (let i = 0; i < 500 && !mud; i++) { B.put(0, 400, 0); B.run(1 / 60); if (b.now.slap) warned++; mud = B.rig.mud; } return { warned, mud, hp: b.hp() }; });
    check('she slaps whoever stands still, a good second after her ring appears', slap.warned >= 60 && slap.mud > 0 && slap.hp > 390, slap);
    const rest = await page.evaluate(workField, { limit: 200, until: 2 }); const pull = await page.evaluate(() => {
        const b = B.T.boss(), n = b.now, away = () => { B.keys.throttleUp = !(n.tow.holds && n.tow.strain > 0.2); }; B.put(0, 465, Math.PI); B.run(0.2, away); B.run(25, () => { if (!n.hitched) B.put(0, 465, Math.PI); away(); }); const alone = n.pulled, stalled = n.stalled; B.keys.throttleUp = false; B.honk(); return { alone, stalled, crew: n.crew, index: b.fight.index };
    });
    check('alone she cannot be pulled; the horn brings help', rest.log.some(l => l.endsWith('phase 1')) && Math.abs(pull.alone - 0.3) < 0.01 && pull.stalled && pull.crew === 1 && pull.index === 2, pull); await page.context().close();
}
await Promise.all([mission(), fields(), pulling()]);
check('no errors in the page', !errors.length, errors);
await browser.close(); console.log(failures ? `${failures} failed` : 'all passed'); process.exit(failures ? 1 : 0);
