// The frozen pond (src/toybox/rooms/pond.js) in a browser: a scripted driver takes the hovercraft through the whole mission, and the rules the
// place is built on are checked by hand. Run with `npm run test:toybox-pond`; -- --only=<part> runs one of mission, rules, game, boss, screen.
// BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { drivePond } from './helpers/pondDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8821), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '', language = 'en') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(language => { localStorage.setItem('vibepilot_settings', JSON.stringify({ language, hintsSeen: 'kbm,touch,pad' })); localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (window.__hold) window.__next = f; else f(t); }); }, language);
    await page.goto(`${BASE}?toybox=pond&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig, pufek: craft }, map, play, pike] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/hovercraft.js', 'toybox/rooms/pondMap.js', 'toybox/rooms/pondPlay.js', 'toybox/rooms/pondPike.js'].map(m => import(`/src/${m}`)));
        window.B = { T, keys, rig, craft, map, play, pike, site: () => T.run.room.site, now: () => T.boss().now, run(s, f) { for (let i = 0; i < Math.round(s * 60); i++) { f?.(); simulate(1); } }, hold(key, s, f) { keys[key] = true; B.run(s, f); keys[key] = false; }, put(x, z, heading) { craft.place({ x, z }, heading); },
            /** With his back to (x, z), `gap` south of it, he blows for s seconds; `stands`: he is put back every step. */ blow(x, z, gap, s, stands = true) { const at = z - gap; B.put(x, at, Math.PI); B.hold('fire', s, () => { if (stands) { rig.t.x = x; rig.t.z = at; rig.t.vx = rig.t.vz = 0; rig.t.heading = Math.PI; } }); },
            until(f, s) { let k = 0; while (!f() && k++ < s * 60) B.run(1 / 60); return f(); }, next(n = 1) { for (let i = 0; i < n; i++) { T.skip(); B.run(0.2); } } };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(drivePond, { limit: 420 }), all = r.times.reduce((a, b) => a + b); // (in the story one goes on after the boss)
    check('the scripted driver finishes the mission with stars, in two to five and a half minutes', r.done && r.stars >= 2 && all > 110 && all < 330, { ...r, log: 0 });
    check('the pike hit three boulders, was thrown onto the ice, wound up and freed', ['2.0.dizzy3', '2.1.thrown', '2.2.winds', '2.2.pulls', '2.2.free', '2.2.home'].every(k => r.log.some(l => l.endsWith(k))), r.log); await page.context().close();
}
async function rules() {
    const page = await open();
    const start = await page.evaluate(() => { const s = B.site(); return { lit: s.lanterns.filter(l => l.lit).length, fish: s.fish.m.root.visible, under: s.fish.under, bob: s.line.bob.visible, penguins: s.flock.length }; }); check('at the start four lanterns are out, and somebody with a line behind him already swims below', start.lit === 0 && start.fish && start.under && start.bob && start.penguins === 5, start);
    const glides = await page.evaluate(() => { B.put(0, -400, 0); B.hold('throttleUp', 3); const v = B.rig.t.v, z = B.rig.t.z; B.run(1.2); return { v, on: B.rig.t.z - z, left: B.rig.t.v }; }); check('he glides on when the key is let go', glides.v > 1.8 && glides.on > 90 && glides.left > 0.5, glides);
    const front = await page.evaluate(() => { const [l] = B.site().lanterns, was = B.site().powder.mean(l.x, l.z, 26); B.put(l.x, l.z - 110, 0); B.hold('fire', 1.5, () => { B.rig.t.x = l.x; B.rig.t.z = l.z - 110; B.rig.t.vx = B.rig.t.vz = 0; }); return { was, now: B.site().powder.mean(l.x, l.z, 26) }; }); check('blowing with his nose to the heap does nothing', Math.abs(front.now - front.was) < 0.01, front);
    const back = await page.evaluate(() => { const s = B.site(), [l] = s.lanterns; let t = 0; while (!l.lit && t++ < 14) B.blow(l.x, l.z, 96, 1); B.run(1.5); return { t, lit: l.lit, k: l.k, count: B.T.stage().count() }; }); check('with his back to it the lantern comes out, and lights up', back.lit && back.t >= 2 && back.k > 0.5 && back.count === '1/4', back);
    const bump = await page.evaluate(() => { const s = B.site(), was = s.hits; B.put(-60, 330, 0); const hit = s.bump(-60, 330, 58, 3.6); B.run(0.3); const up = B.rig.t.y; B.run(2.5); const late = s.bump(300, 0, 58, 3.6); return { hit, up, down: B.rig.t.y, late, hits: s.hits - was }; }); check('a bump from below throws him up, and he comes down unharmed; out of the ring it does nothing', bump.hit && bump.up > 20 && bump.down === 0 && !bump.late && bump.hits === 1, bump);
    const shore = await page.evaluate(() => { B.put(600, 0, Math.PI / 2); B.hold('throttleUp', 4); return B.map.onIce(B.rig.t.x, B.rig.t.z); }); check('he cannot leave the pond', shore < 1, shore); await page.context().close();
}
async function game() {
    const page = await open(); await page.evaluate(() => { B.next(); B.until(() => B.site().puck.on, 5); B.run(1); });
    const push = await page.evaluate(() => { const { puck } = B.site(), x = puck.x; B.put(x - 140, 0, Math.PI / 2); B.hold('throttleUp', 1.6); return { x, now: puck.x }; }); check('the bumper sends the puck ahead', push.now > push.x + 60, push);
    const wind = await page.evaluate(() => { const s = B.site(), g = B.map.GOAL; s.puck.on = false; B.run(0.1); const [o] = s.flock; o.x = 380; o.z = 0; B.put(280, 0, -Math.PI / 2); const stands = () => { B.rig.t.x = o.x - 95; B.rig.t.z = o.z; B.rig.t.vx = B.rig.t.vz = 0; B.rig.t.heading = -Math.PI / 2; }; B.hold('fire', 0.2, stands); const first = o.stands; B.hold('fire', 1.2, stands); const x = o.x; B.run(0.5); const down = !o.stands; B.run(5); return { first, down, x, up: o.stands, goal: g.x }; }); check('the blower bowls a penguin over, not at once, and he gets up again', wind.first && wind.down && wind.up, wind);
    const goal = await page.evaluate(() => { const s = B.site(), was = s.goals, shoot = () => { B.until(() => s.puck.on, 5); B.run(1); s.flock.forEach(o => o.falls(0, 0)); Object.assign(s.puck, { x: 440, z: 0, vx: 7, vz: 0 }); s.flock.forEach((o, i) => { o.x = 420; o.z = 200 + i * 30; }); B.until(() => !s.puck.on, 2); }; s.puck.drop(); shoot(); const one = s.goals, more = (B.until(() => s.puck.on, 5), s.flock.filter(o => o.plays).length); shoot(); shoot(); return { was, one, more, all: s.goals, over: B.until(() => B.T.run.task === 2, 6), friends: s.flock.every(o => o.friend) }; }); check('a goal counts, one more penguin comes; after three they are on his side', goal.one === goal.was + 1 && goal.more === 4 && goal.all === 3 && goal.over && goal.friends, goal);
    await page.context().close(); const again = await open();
    const stuck = await again.evaluate(() => { B.next(); const s = B.site(), { puck } = s; B.until(() => puck.on, 5); B.run(1); B.put(-600, 0, 0); s.flock.forEach(o => { o.plays = false; }); Object.assign(puck, { x: 0, z: 380, vx: 0, vz: 0 }); B.run(8); const early = puck.z; B.run(3); return { early, x: puck.x, z: puck.z, why: s.unstuck }; }); check('a puck stuck somewhere is dropped in the middle again', stuck.early > 300 && Math.hypot(stuck.x - 60, stuck.z) < 20, stuck);
    const tired = await again.evaluate(() => { const s = B.site(); s.guards(3); const was = s.flock.filter(o => o.plays).length; B.run(40, () => { if (s.puck.on) Object.assign(s.puck, { x: 0, z: 100, vx: 0, vz: 0 }); }); return { was, now: s.flock.filter(o => o.plays).length }; }); check('whoever cannot score for a long while has one penguin fewer before him', tired.was === 3 && tired.now === 2, tired); await again.context().close();
}
async function boss() {
    const page = await open(); await page.evaluate(() => { B.next(2); B.run(1); });
    const ice = await page.evaluate(() => { B.put(-60, -120, 0); const hits = B.site().hits; B.until(() => B.now().mode === 'stays', 12); B.until(() => B.now().mode === 'rests', 4); return { hits: B.site().hits - hits, bonked: B.now().bonked }; }); check('over plain ice he throws the hovercraft up, and nothing happens to him', ice.hits === 1 && ice.bonked === 0, ice);
    const stone = await page.evaluate(() => { const out = []; B.run(3); for (let n = 0; n < 3; n++) { const b = B.site().boulders.find(o => o.whole); B.put(b.x, b.z, 0); if (!B.until(() => B.now().mode === 'stays', 14)) break; B.put(b.x > 0 ? b.x - 220 : b.x + 220, b.z, 0); B.until(() => B.now().mode === 'dizzy', 4); out.push(B.now().bonked, b.whole); B.run(4); } return { out, phase: B.T.boss().fight.index }; }); check('three times he runs his head into a boulder, if one leaves in time', JSON.stringify(stone.out) === '[1,false,2,false,3,false]' && stone.phase === 1, stone);
    const leap = await page.evaluate(() => { const { HOLE } = B.map, stand = () => { const n = B.now(), a = n.leap ? n.leap.a + Math.PI / 2 : 0; B.rig.t.x = HOLE.x + Math.sin(a) * 126; B.rig.t.z = HOLE.z + Math.cos(a) * 126; B.rig.t.vx = B.rig.t.vz = 0; B.rig.t.heading = a; }; B.until(() => B.now().mode === 'flies', 12); B.until(() => B.now().mode === 'rests', 4); const calm = B.now().thrown; const modes = []; for (let n = 0; n < 3; n++) { B.until(() => (stand(), B.now().mode === 'flies'), 10); B.keys.fire = true; B.until(() => (stand(), B.now().mode !== 'flies'), 4); B.keys.fire = false; modes.push(B.now().mode, B.now().thrown); B.run(3.4); } B.until(() => B.T.boss().fight.index === 2, 6); return { calm, modes, phase: B.T.boss().fight.index }; }); check('he leaps unharmed until the jet is held on him; then he lands on the ice, three times', leap.calm === 0 && JSON.stringify(leap.modes) === '["thrown",1,"thrown",2,"thrown",3]' && leap.phase === 2, leap);
    const hook = await page.evaluate(() => { const { FLOAT, POST } = B.map; B.run(3); B.put(FLOAT.x, FLOAT.z, 0); B.until(() => B.now().mode === 'winds', 3); const has = B.now().held; let a = Math.atan2(FLOAT.x - POST.x, FLOAT.z - POST.z), k = 0; const w = B.now(); const lap = dir => { a += dir * 0.05; B.rig.t.x = POST.x + Math.sin(a) * 100; B.rig.t.z = POST.z + Math.cos(a) * 100; B.rig.t.vx = B.rig.t.vz = 0; }; while (w.turns < 1 && k++ < 900) { lap(-1); B.run(1 / 60); } const one = w.turns; for (let i = 0; i < 70; i++) { lap(1); B.run(1 / 60); } const less = w.turns; k = 0; while (w.mode === 'winds' && k++ < 900) { lap(-1); B.run(1 / 60); } const pulls = w.mode; B.until(() => w.mode === 'free', 16); return { has, one, less, pulls, mode: w.mode, hook: B.site().fish.m.hook.visible }; }); check('the line twice round the post, back again unwinds it; the penguins pull, and the hook is out', hook.has && hook.one >= 1 && hook.less < hook.one - 0.3 && hook.pulls === 'pulls' && hook.mode === 'free' && !hook.hook, hook);
    const home = await page.evaluate(() => { const { HOLE } = B.map, w = B.now(); let k = 0; B.keys.fire = true; while (w.mode === 'free' && k++ < 1800) { const f = w.fish, dx = f.x - HOLE.x, dz = f.z - HOLE.z, d = Math.hypot(dx, dz), t = B.rig.t; t.x = f.x + dx / d * 96; t.z = f.z + dz / d * 96; t.vx = t.vz = 0; t.heading = Math.atan2(dx, dz); B.run(1 / 60); } B.keys.fire = false; const mode = w.mode; B.run(7); return { s: k / 60, mode, done: B.T.run.done, dead: B.T.boss() ? B.T.boss().unit.hp <= 0 : true, fresh: B.site().fresh }; }); check('blown back into the water he swims a lap, and the hole freezes over', home.mode === 'home' && home.s < 25 && (home.done || home.dead) && home.fresh > 0.2, home); await page.context().close();
}
async function screen() {
    const page = await open('', 'pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; const f = window.__next; if (f) window.requestAnimationFrame(f); }); await wait(900);
    const text = await page.evaluate(() => document.body.innerText); check('what is said on the screen is in Polish', /latarni/i.test(text) && !/\blantern|\bhovercraft\b|\bblow\b/i.test(text), text.replace(/\s+/g, ' ').slice(0, 160)); await page.context().close();
}
const PARTS = { mission, rules, game, boss, screen };
try { const todo = Object.entries(PARTS).filter(([name]) => !only || name === only); for (let i = 0; i < todo.length; i += 2) await Promise.all(todo.slice(i, i + 2).map(([, part]) => part())); } catch (e) { check('the test ran through', false, String(e).slice(0, 400)); }
check('no errors on the page', !errors.length, errors);
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
