// The yard of the tenement house (src/toybox/rooms/yard.js) in a browser: a scripted driver takes the garbage truck through the whole mission, and the
// rules the place is built on are checked by hand. Run with `npm run test:toybox-yard`; -- --only=<part> runs one of mission, rules, gang, boss, screen.
// BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveYard } from './helpers/yardDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8818), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '', language = 'en') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(language => { localStorage.setItem('vibepilot_settings', JSON.stringify({ language, hintsSeen: 'kbm,touch,pad' })); localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (window.__hold) window.__next = f; else f(t); }); }, language);
    await page.goto(`${BASE}?toybox=yard&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig, stefaTruck: craft }, map, cubes, W, play] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/bintruck.js', 'toybox/rooms/yardMap.js', 'sim/cubes.js', 'combat/weapons.js', 'toybox/rooms/yardPlay.js'].map(m => import(`/src/${m}`)));
        window.B = { T, keys, rig, craft, map, cubes, W, play, site: () => T.run.room.site, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } }, hold(key, s, f) { keys[key] = true; B.run(s, f); keys[key] = false; }, put(x, z, heading) { craft.place({ x, z }, heading); },
            /** Exactly these cubes on the roof, the last one in front. */ load(...list) { rig.rack.list.length = 0; for (const k of list) cubes.put(rig.rack, k); craft.recount(); },
            /** Aims at p and shoots the next cube; back when it has come down. */ shoot(p) { B.run(1.2, () => craft.aimAt(p)); keys.fire = true; B.run(0.05, () => craft.aimAt(p)); keys.fire = false; B.run(1.4); },
            next(n = 1) { for (let i = 0; i < n; i++) { T.skip(); B.run(0.2); } } };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(driveYard, { limit: 400 }); // (in the story one goes on after the boss)
    check('the scripted driver finishes the mission with stars, in three to five minutes or a little less', r.done && r.stars >= 2 && r.times.reduce((a, b) => a + b) < 300, { ...r, log: 0 });
    check('the Sack was untied, stopped up and sorted', ['2.0.gnawed', '2.0.loose', '2.1.draws', '2.1.chokes', '2.2.sorting', '2.2.home'].every(k => r.log.some(l => l.endsWith(k))), r.log);
    const end = await page.evaluate(() => { B.run(1); return B.T.boss()?.now.bags.map(o => o.mode); }); check('all three small bags sit in their containers', end?.length === 3 && end.every(m => m === 'in'), end); await page.context().close();
}
async function rules() {
    const page = await open();
    const start = await page.evaluate(() => { const s = B.site(), p = s.sack.root.position; return { full: s.bins.filter(b => b.full).length, open: s.bins.filter(b => b.open).length, rack: B.rig.rack.list.length, sack: Math.hypot(p.x - B.map.SKIP.x, p.z - B.map.SKIP.z), crews: s.crews.every(o => o.mode === 'wait') }; });
    check('from the start the Sack sits on his skip and the rats on their wall; six bins, three within reach', start.full === 6 && start.open === 3 && start.rack === 0 && start.sack < 5 && start.crews, start);
    const arm = await page.evaluate(() => { const b = B.map.BINS[0]; B.put(b.x + 50, b.z, 0); B.run(1.6); return { rack: [...B.rig.rack.list], left: B.site().bins.filter(o => o.full).length }; });
    check('who stops beside a bin gets a cube of its kind, without a key', arm.rack.join() === 'paper' && arm.left === 5, arm);
    const order = await page.evaluate(() => { B.put(40, -100, 0); B.load('paper', 'metal', 'bio'); const front = () => B.cubes.next(B.rig.rack), a = front(); B.W.tryFireMissile(); B.run(0.1); const b = front(); return { a, b, n: B.rig.rack.list.length }; });
    check('the last one loaded is the next one out, and a key brings another to the front', order.a === 'bio' && order.b !== 'bio' && order.n === 3, order);
    const reach = await page.evaluate(() => { const far = kind => { B.put(40, -400, 0); B.load(kind); B.keys.pitchUp = true; B.run(3); B.keys.pitchUp = false; return Math.round(Math.hypot(B.rig.at.x - B.rig.t.x, B.rig.at.z - B.rig.t.z)); }; return { paper: far('paper'), metal: far('metal') }; });
    check('paper flies much farther than metal', reach.paper > reach.metal * 1.3, reach);
    const wrong = await page.evaluate(() => { const g = B.map.GRATE; B.put(g.x, g.z - 150, 0); B.load('paper'); B.shoot({ x: g.x, z: g.z }); const after = B.site().grate.broken; B.load('metal'); B.shoot({ x: g.x, z: g.z }); return { after, now: B.site().grate.broken }; });
    check('the padlock laughs at paper, and breaks under metal', !wrong.after && wrong.now, wrong);
    const high = await page.evaluate(() => { const b = B.map.BALCONY; B.put(b.x, b.z - 230, 0); B.load('paper'); B.shoot({ x: b.x, z: b.z }); B.run(1); return B.site().bins.find(o => o.kind === 'metal' && Math.abs(o.x - b.x) < 5).open; }); check('paper knocks the bin off the balcony', high, high);
    const fat = await page.evaluate(() => { const b = B.site().bins.find(o => o.lock === 'rat'); B.put(b.x - 170, b.z, Math.PI / 2); B.load('bio'); B.shoot({ x: b.x - 60, z: b.z - 20 }); B.run(0.6); return { open: b.open, mush: B.site().mushes.length }; }); check('peel fetches the fat rat down from the bin', fat.open && fat.mush === 1, fat);
    const keeper = await page.evaluate(() => { const s = B.site(); for (const b of s.bins) if (b.kind === 'bio') b.full = false; for (const c of [...s.cubes]) c.mode = 'gone'; B.load('paper', 'paper', 'paper', 'metal', 'metal', 'metal'); s.needs = () => ['bio']; B.put(-300, -200, 0); let t = 0; while (!s.bins.some(b => b.extra && b.open) && t++ < 30) B.run(1); const b = s.bins.find(o => o.extra); B.put(b.x - 50, b.z, 0); B.run(1.6); return { t, front: B.cubes.next(B.rig.rack), n: B.rig.rack.list.length, bins: b.full }; });
    check('what has run out the caretaker brings, and a full roof makes room for it', keeper.t < 30 && keeper.front === 'bio' && keeper.n === 6 && !keeper.bins, keeper); await page.context().close();
}
async function gang() {
    const page = await open(); await page.evaluate(() => { B.next(); });
    const pull = await page.evaluate(() => { const s = B.site(); B.put(0, -250, 0); B.load('paper', 'metal'); let t = 0; while (!s.crews.some(o => o.mode === 'loot') && t++ < 60 * 40) B.run(1 / 60); const o = s.crews.find(q => q.mode === 'loot'); return { t, left: B.rig.rack.list.length, took: o?.cube?.kind }; });
    check('whoever stands still loses a cube, the one at the back', pull.left === 1 && pull.took === 'paper', pull);
    const smell = await page.evaluate(() => { const s = B.site(), o = s.crews.find(q => q.mode === 'loot'); B.put(o.x - 150, o.z, Math.PI / 2); B.load('bio'); const at = () => B.craft.aimAt(o); B.run(0.4, at); B.keys.fire = true; B.run(0.05, at); B.keys.fire = false; B.run(1.2); return { mode: o.mode, cube: !!o.cube }; }); check('peel gets them off their skateboard, and the cube is free again', smell.mode === 'empty' && !smell.cube, smell);
    const board = await page.evaluate(() => { const s = B.site(), o = s.crews.find(q => q.mode === 'empty'); B.load(); B.put(o.x - 48, o.z, 0); B.run(1.5); return { mode: o.mode, rack: [...B.rig.rack.list] }; }); check('the skateboard becomes a yellow cube', board.mode === 'out' && board.rack.includes('metal'), board);
    const turn = await page.evaluate(() => { const s = B.site(), o = s.crews.find(q => q.mode === 'wait'); s.hurry = true; B.put(-100, -380, 0); B.load('paper'); let t = 0; while (o.mode !== 'hold' && t++ < 60 * 40) B.run(1 / 60); const was = o.mode; B.put(-380, -300, 0); o.x = -380; o.z = -360; B.keys.throttleUp = true; B.run(1); const on = o.on; B.keys.yawLeft = true; let k = 0, one = 0; while (o.mode !== 'empty' && k++ < 60 * 8) { B.run(1 / 60); if (o.on === 1) one = 1; } B.keys.throttleUp = B.keys.yawLeft = false; return { was, on, one, mode: o.mode, s: k / 60 }; });
    check('a sharp turn throws one rat off, going on with it the other one too', turn.was === 'hold' && turn.on === 2 && turn.one === 1 && turn.mode === 'empty', turn); await page.context().close();
}
async function boss() {
    const page = await open(); await page.evaluate(() => { B.next(2); B.run(1.5); });
    const knot = await page.evaluate(() => { const n = B.T.boss().now, at = () => B.craft.aimAt(n); const go = kind => { B.run(0.4); B.put(0, 130, 0); B.load(kind); B.run(1, at); B.keys.fire = true; B.run(0.05, at); B.keys.fire = false; B.run(1.2); return n.mode; }; const metal = go('metal'); let bio = 'tied'; for (let i = 0; i < 6 && bio === 'tied'; i++) bio = go('bio'); B.put(400, -300, 0); B.run(9); return { metal, bio, strands: n.strands }; });
    check('metal bounces off the knot, peel brings the rats, and they gnaw one winding through', knot.metal === 'tied' && knot.bio === 'gnawed' && knot.strands === 1, knot);
    const maw = await page.evaluate(() => { const b = B.T.boss(), n = b.now, till = (f, s = 30) => { let t = 0; while (!f() && t++ < s * 60) B.run(1 / 60, () => { rigAt(); }); return f(); }; let far = 300; const rigAt = () => { const a = Math.atan2(-n.x, -n.z - 1); B.rig.t.x = n.x + Math.sin(a) * far; B.rig.t.z = n.z + Math.cos(a) * far; B.rig.t.px = B.rig.t.pz = 0; B.craft.aimAt(n.maw); };
        n.strands = 3; n.mode = 'loose'; till(() => b.fight.index === 1); far = 160; till(() => n.mode === 'draws'); const shot = kind => { B.load(kind); B.keys.fire = true; B.run(0.05, rigAt); B.keys.fire = false; till(() => false, 1.2); return n.plugs; };
        const early = shot('metal'); till(() => n.open); const paper = shot('paper'); till(() => !n.open); till(() => n.open); const metal = shot('metal'); return { phase: b.fight.index, early, paper, metal, mode: n.mode }; });
    check('a shut mouth takes nothing, an open one swallows paper, and a yellow cube sticks', maw.phase === 1 && maw.early === 0 && maw.paper === 0 && maw.metal === 1, maw);
    const bite = await page.evaluate(() => { const n = B.T.boss().now; let t = 0; while (n.mode !== 'draws' && t++ < 1800) B.run(1 / 60); B.put(n.x + 130 * Math.sin(1), n.z - 130 * Math.cos(1), 0); B.load('paper', 'paper', 'paper'); t = 0; while (n.mode === 'draws' && t++ < 600) B.run(1 / 60); const was = n.mode; B.run(1); return { was, rack: B.rig.rack.list.length, d: Math.round(Math.hypot(B.rig.t.x - n.x, B.rig.t.z - n.z)) }; });
    check('who stands too near is drawn in, spat out again, and two cubes lie about', bite.was === 'bites' && bite.rack === 1 && bite.d > 100, bite);
    const bags = await page.evaluate(() => { const b = B.T.boss(), n = b.now; B.put(500, -400, 0); n.plugs = 3; n.mode = 'chokes'; let t = 0; while (b.fight.index < 2 && t++ < 600) B.run(1 / 60); B.run(1.2); const o = n.bags.find(q => q.kind === 'metal'), s = B.site(); const x = o.x, z = o.z; B.put(x - 160, z, 0); B.run(0.8); const ran = Math.hypot(o.x - x, o.z - z); B.run(0.05); B.put(o.x > 0 ? o.x - 50 : o.x + 50, o.z, 0); B.run(0.7); const held = B.rig.hand?.kind; const wrong = s.boxes.paper, right = s.boxes.metal; B.put(wrong.x + 90, wrong.z, 0); B.run(1.2); const still = B.rig.hand?.kind; B.put(right.x + 90, right.z, 0); B.run(1.2); return { n: n.bags.length, ran: Math.round(ran), held, still, sorted: n.sorted, mode: o.mode }; });
    check('three small bags run from the truck; the arm keeps one until it is beside the right container', bags.n === 3 && bags.ran > 20 && bags.held === 'metal' && bags.still === 'metal' && bags.sorted === 1 && bags.mode === 'in', bags); await page.context().close();
}
async function screen() {
    const page = await open('', 'pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; const f = window.__next; if (f) window.requestAnimationFrame(f); }); await wait(900);
    const text = await page.evaluate(() => document.body.innerText); check('what is said on the screen is in Polish', /kub(eł|ł)/i.test(text) && !/\bbins?\b|\bcube\b/i.test(text), text.replace(/\s+/g, ' ').slice(0, 160)); await page.context().close();
}
const PARTS = { mission, rules, gang, boss, screen };
try { const todo = Object.entries(PARTS).filter(([name]) => !only || name === only); for (let i = 0; i < todo.length; i += 2) await Promise.all(todo.slice(i, i + 2).map(([, part]) => part())); } catch (e) { check('the test ran through', false, String(e).slice(0, 400)); }
check('no errors on the page', !errors.length, errors);
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
