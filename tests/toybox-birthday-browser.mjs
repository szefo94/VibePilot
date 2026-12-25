// The birthday table (src/toybox/rooms/birthday.js) in a browser: a scripted driver takes the squad and its catapult through the whole mission, and
// the rules the place is built on are checked by hand. Run with `npm run test:toybox-birthday`; -- --only=<part> runs one of mission, rules,
// lost, boss, screen. BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveBirthday } from './helpers/birthdayDriver.mjs';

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
    await page.goto(`${BASE}?toybox=birthday&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig, buttonSquad: craft }, map, W] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/squad.js', 'toybox/rooms/birthdayMap.js', 'combat/weapons.js'].map(m => import(`/src/${m}`)));
        const site = () => T.run.room.site;
        window.B = { T, keys, rig, craft, map, W, site, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } }, hold(key, s, f) { keys[key] = true; B.run(s, f); keys[key] = false; }, put(x, z, heading) { Object.assign(rig.t, { x, z, heading, v: 0, vx: 0, vz: 0, px: 0, pz: 0, rate: 0 }); },
            /** The ring there, and a lump of sugar if `o` is 'throw', the squad if it is 'send'; then so many seconds. */
            aim(x, z, s = 1.2) { B.run(s, () => craft.aimAt({ x, z })); }, act(o, x, z, s = 1) { B.aim(x, z); if (o === 'throw') { let n = 0; while (rig.wound < 1 && n++ < 300) B.run(1 / 60, () => craft.aimAt({ x, z })); keys.fire = true; B.run(0.05, () => craft.aimAt({ x, z })); keys.fire = false; } else W.tryFireMissile(); B.run(s); },
            next(n = 1) { for (let i = 0; i < n; i++) { T.skip(); B.run(0.2); } } };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(driveBirthday, { limit: 420 }); // (in the story one goes on after the boss)
    check('the scripted driver finishes the mission with stars, in under six minutes', r.done && r.stars >= 2 && r.losses === 0 && r.times.reduce((a, b) => a + b) < 360, { ...r, log: 0 });
    check('the Marshal guarded his candles, hid under glass, charged, was carried and fell asleep', ['2.0.guard', '2.1.under', '2.1.hit', '2.2.charge', '2.2.stuck', '2.2.bound', '2.2.carried', '2.2.spoon', '2.2.asleep'].every(k => r.log.some(l => l.endsWith(k))), r.log);
    const end = await page.evaluate(() => { B.run(6); const m = B.site().marshal, { BED } = B.map, p = m.root.position; return { home: Math.hypot(p.x - BED.x, p.z - BED.z), there: m.root.visible && !!m.root.parent, lies: m.root.rotation.x, lit: B.site().cake.left() }; });
    check('he sleeps in the cream, and the candles are out', end.home < 5 && end.there && end.lies < -1 && end.lit === 0, end); await page.context().close();
}
async function rules() {
    const page = await open();
    const start = await page.evaluate(() => { const s = B.site(), m = s.marshal.root.position, { CAKE } = B.map; return { men: B.rig.men.map(o => o.mode[0]).join(''), lit: s.cake.left(), he: Math.hypot(m.x - CAKE.x, m.z - CAKE.z), towers: s.towers.length }; });
    check('from the start he stands on his cake, five candles burn, and three men are here', start.men === 'wwwwwwww' && start.lit === 5 && start.he < 5 && start.towers === 2 && await page.evaluate(() => B.rig.with().length === 3), start);
    const juice = await page.evaluate(() => { B.put(300, -230, 0); B.hold('throttleUp', 3); return B.rig.t.z; }); check('the juice stops the catapult', juice < -150, juice);
    const few = await page.evaluate(() => { const { GLASS } = B.map; B.put(GLASS.x - 20, GLASS.z - 170, 0); B.run(3); B.act('send', GLASS.x, GLASS.z, 7); return { k: B.site().glass.k, up: B.site().glass.up, men: B.site().glass.men }; }); check('three men are too few for the glass', !few.up && few.k === 0 && few.men === 3, few);
    const pile = await page.evaluate(() => { const { BISCUITS } = B.map; B.rig.recall(); B.put(BISCUITS.x, BISCUITS.z - 180, 0); B.run(2); B.act('throw', BISCUITS.x, BISCUITS.z, 1.5); B.act('throw', BISCUITS.x, BISCUITS.z, 1.5); const one = B.site().biscuits.down; B.act('throw', BISCUITS.x, BISCUITS.z, 1.5); return { one, two: B.site().biscuits.down, men: B.rig.with().length }; }); check('three lumps of sugar bring the biscuits down, and two men with them', !pile.one && pile.two && pile.men === 5, pile);
    const glass = await page.evaluate(() => { const { GLASS } = B.map; B.put(GLASS.x - 20, GLASS.z - 170, 0); B.run(4); B.act('send', GLASS.x, GLASS.z, 9); return { up: B.site().glass.up, men: B.rig.found().length }; }); check('five lift it, and then there are eight', glass.up && glass.men === 8, glass);
    const wind = await page.evaluate(() => { const time = () => { B.rig.wound = 0; let n = 0; while (B.rig.wound < 1 && n++ < 400) B.run(1 / 60); return n; }; B.rig.recall(); B.put(0, -330, 0); B.run(6); const all = time(); B.act('send', 0, -100, 2); const none = time(); B.rig.recall(); return { all, none }; }); check('with the squad at it the catapult is ready much sooner than without', wind.all < 100 && wind.none > 140, wind);
    const bridge = await page.evaluate(() => { const { BAR } = B.map; B.put(0, BAR.z - 170, 0); B.run(4); B.act('send', BAR.x, BAR.z - 40, 10); const s = B.site(), down = s.bar.down; B.rig.recall(); B.put(0, -230, 0); B.run(2); B.hold('throttleUp', 3); B.run(2); return { down, z: B.rig.t.z, men: B.rig.men.filter(o => o.z > -120).length }; }); check('all eight push the chocolate over, and the squad walks across the juice on it', bridge.down && bridge.z > -60 && bridge.men === 8, bridge);
    const keys = await page.evaluate(() => { B.rig.cab = 0; B.rig.reach = 150; B.hold('rollLeft', 0.5); const cab = B.rig.cab; B.hold('pitchUp', 0.4); return { cab, reach: B.rig.reach }; }); check('left moves the ring to the left, up moves it farther away', keys.cab > 0.3 && keys.reach > 158, keys); await page.context().close();
}
async function lost() { // the one stage that can be
    const page = await open(), r = await page.evaluate(() => { B.next(); const points = B.T.result().points, s = B.site(), { TOWERS } = B.map; B.put(TOWERS[0].x, TOWERS[0].z - 200, 0); B.run(1); B.act('throw', TOWERS[0].x, TOWERS[0].z, 1.5); const hits = s.towers[0].hits; for (const m of B.rig.men) B.rig.knock(m.x, m.z, 3, true); B.run(0.2); const over = !!B.T.run.lost, dark = document.getElementById('toybox-lost').innerText; B.run(5); return { hits, over, dark, task: B.T.run.task, losses: B.T.run.losses, still: s.towers[0].hits, men: B.rig.standing().length, points, now: B.T.result().points }; });
    check('when all eight lie down, the stage is lost', r.over && /eight/i.test(r.dark), r); check('then only this stage begins again, and the tower keeps its cracks', r.task === 1 && r.losses === 1 && r.hits === 1 && r.still === 1 && r.men === 8 && r.now < r.points, r);
    const shield = await page.evaluate(() => { for (const o of B.site().towers) o.on = false; B.run(2); B.W.tryDeployFlares(); B.run(0.2); const t = B.rig.t, safe = B.rig.knock(t.x, t.z, 80); B.run(4); const open = B.rig.knock(t.x, t.z, 80); B.run(6); return { safe, open, up: B.rig.standing().length }; }); check('behind their shields nobody falls over; without them they do, and get up again', shield.safe === 0 && shield.open > 4 && shield.up === 8, shield);
    const bears = await page.evaluate(() => { const s = B.site(), t = B.rig.t; s.clear(); B.put(0, 0, 0); B.run(3); const b = s.bear(60); B.run(1.2); b.hurt(1); B.run(0.1); const one = s.bears.filter(o => o === b).length, c = s.bear(-60); B.run(1.2); B.aim(c.x, c.z); B.W.tryFireMissile(); let n = 0; while (!c.dead && n++ < 900) { B.rig.post.x = c.x; B.rig.post.z = c.z; B.run(1 / 60); } return { one, dead: c.dead, n, z: t.z }; }); check('the squad beats a bear it is sent at', bears.one === 0 && bears.dead && bears.n > 20 && bears.n < 600, bears);
    const gate = await page.evaluate(() => { const s = B.site(), { BOLT } = B.map; for (const o of s.towers) while (!o.down) o.hit(); s.clear(); B.rig.recall(); B.rig.rouse(); B.put(0, -10, 0); B.run(4); const shut = !s.gate.open; B.act('send', BOLT.x, BOLT.z - 16, 11); return { shut, open: s.gate.open, task: B.T.run.task }; }); check('with both towers down the squad pulls the bolt out of the gate', gate.shut && gate.open && gate.task === 2, gate); await page.context().close();
}
async function boss() {
    const page = await open(); await page.evaluate(() => { B.next(2); B.put(0, 250, 0); B.run(2); });
    const one = await page.evaluate(async () => { const { flight } = await import('/src/sim/squad.js'), s = B.site(), t = B.rig.t, spin = [Math.sign(s.cake.spin)]; let shots = 0; const put = () => { let best = null; for (let i = 0; i < 5; i++) { if (!s.cake.lit[i]) continue; const p = s.cake.at(i, 45), q = s.cake.at(i, flight(Math.hypot(p.x - t.x, p.z - t.z))); if (!best || Math.hypot(q.x - t.x, q.z - t.z) < Math.hypot(best.x - t.x, best.z - t.z)) best = q; } return best; }; const green = new Set(); for (let k = 0; k < 60 * 60 && B.T.boss().fight.index === 0; k++) { B.rig.rouse(); const p = put(); if (!p) { B.run(1 / 60); continue; } B.craft.aimAt(p); if (B.rig.wound >= 1 && Math.hypot(B.rig.at.x - p.x, B.rig.at.z - p.z) < 6) { green.add(B.rig.tint); B.keys.fire = true; shots++; } B.run(1 / 60); B.keys.fire = false; if (Math.sign(s.cake.spin) !== spin.at(-1) && s.cake.spin) spin.push(Math.sign(s.cake.spin)); } return { left: s.cake.left(), spin, shots, green: green.size, phase: B.T.boss().fight.index }; });
    check('sugar puts the candles out, and after every second one the cake turns the other way', one.left === 0 && one.spin.length === 3 && one.shots <= 11 && one.phase === 1, one);
    const two = await page.evaluate(() => { const s = B.site(), n = B.T.boss().now, { CAKE, ROPE } = B.map; B.rig.rouse(); B.put(0, 250, 0); B.run(4); B.act('throw', CAKE.x, CAKE.z, 1.5); const closed = n.hits; B.act('send', ROPE.x, ROPE.z, 0.1); let k = 0; while (!n.open && k++ < 900) { for (const m of B.rig.men) if (m.mode === 'down') { m.mode = 'sent'; m.y = 0; } B.rig.sent = true; B.run(1 / 60); } const lift = s.dome.y; B.act('throw', CAKE.x, CAKE.z, 0.9); return { closed, open: k < 900, lift, hits: n.hits }; });
    check('the glass keeps the sugar out; when the squad has pulled it up, he is hit', two.closed === 0 && two.open && two.lift > 150 && two.hits === 1, two);
    const three = await page.evaluate(() => { const b = B.T.boss(), n = b.now, { BED } = B.map; n.hits = 3; n.mode = 'hit'; B.run(3); let k = 0; const until = m => { k = 0; while (n.mode !== m && k++ < 60 * 25) B.run(1 / 60); return n.mode === m; }; const wraps = []; for (let i = 0; i < 6 && n.wraps < 3; i++) { until('stuck'); B.rig.rouse(); B.rig.recall(); B.run(0.1); B.rig.at.x = n.x; B.rig.at.z = n.z; B.rig.sent = false; B.craft.use('missile'); let q = 0; while (n.mode === 'stuck' && q++ < 600) B.run(1 / 60); wraps.push(n.wraps); } const bound = n.mode; B.rig.recall(); B.run(0.1); B.rig.at.x = n.x; B.rig.at.z = n.z; B.craft.use('missile'); const carried = until('spoon'); B.act('throw', BED.x, BED.z, 2.5); return { phase: b.fight.index, wraps, bound, carried, mode: n.mode, at: [B.rig.t.x, B.rig.t.z].map(Math.round) }; });
    check('stuck he is wound up in ribbon, three times; then they carry him to the spoon', three.phase === 2 && three.wraps.at(-1) === 3 && three.bound === 'bound' && three.carried, three); check('and he flies', ['asleep', 'bound', 'thrown'].includes(three.mode), three); await page.context().close();
}
async function screen() {
    const page = await open('', 'pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; const f = window.__next; if (f) window.requestAnimationFrame(f); }); await wait(900);
    const text = await page.evaluate(() => document.body.innerText); check('what is said on the screen is in Polish', /herbatnik|oddział/i.test(text) && !/biscuit|squad/i.test(text), text.replace(/\s+/g, ' ').slice(0, 160)); await page.context().close();
}
const PARTS = { mission, rules, lost, boss, screen };
try { await Promise.all(Object.entries(PARTS).filter(([name]) => !only || name === only).map(([, part]) => part())); } catch (e) { check('the test ran through', false, String(e).slice(0, 400)); }
check('no errors on the page', !errors.length, errors);
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
