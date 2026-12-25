// The scrapyard (src/toybox/rooms/scrap.js) in a browser: a scripted driver takes the crane through the whole mission, and the rules the
// place is built on are checked by hand. Run with `npm run test:toybox-scrap`; -- --only=<part> runs one of mission, rules, boss, screen.
// BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveScrap } from './helpers/scrapDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8817), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '', language = 'en') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(language => { localStorage.setItem('vibepilot_settings', JSON.stringify({ language, hintsSeen: 'kbm,touch,pad' })); localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (window.__hold) window.__next = f; else f(t); }); }, language);
    await page.goto(`${BASE}?toybox=scrap&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig, gustawCrane: craft, BOOM }, map, W] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/crane.js', 'toybox/rooms/scrapMap.js', 'combat/weapons.js'].map(m => import(`/src/${m}`)));
        window.B = { T, keys, rig, craft, map, W, site: () => T.run.room.site, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } }, hold(key, s, f) { keys[key] = true; B.run(s, f); keys[key] = false; }, put(x, z, heading) { craft.place({ x, z }, heading); },
            /** The magnet's own key. */ press() { B.run(0.1); B.hold('fire', 0.05); B.run(0.05); },
            /** Gustaw stands beside p, the magnet over it, and hangs still. */ over(p, y = 70, side = 0) { B.put(p.x + Math.sin(side) * BOOM.out, p.z + Math.cos(side) * BOOM.out, side + Math.PI); rig.cab = 0; B.run(2.5, () => craft.aimAt({ x: p.x, z: p.z, y })); },
            next(n = 1) { for (let i = 0; i < n; i++) { T.skip(); B.run(0.2); } } };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(driveScrap, { limit: 320 }); // (in the story one goes on after the boss)
    check('the scripted driver finishes the mission with stars, in under five minutes', r.done && r.stars >= 2 && r.times.reduce((a, b) => a + b) < 300, { ...r, log: 0 });
    check('three hundred kilos lie on the scale, and three cubes on the crane', r.kg === 300 && r.cubes === 3, [r.kg, r.cubes]);
    check('Klamot was stuck, lost his arms, fell in and was weighed', ['2.0.stuck', '2.1.after', '2.1.grief', '2.2.stagger', '2.2.tumble', '2.2.cube', '2.2.home'].every(k => r.log.some(l => l.endsWith(k))), r.log);
    const end = await page.evaluate(() => { B.run(4); return { gate: B.site().gateway, shown: !!B.site().things.find(o => o.kind === 'klamot') }; }); check('the gate is open, and he sits on the scale', end.gate === 1 && end.shown, end); await page.context().close();
}
async function rules() {
    const page = await open();
    const start = await page.evaluate(() => { const s = B.site(), k = s.klamot.root.position; return { kg: s.kg, gate: s.gateway, power: s.press.power, hogs: s.hogs.filter(o => !o.awake).length, nap: Math.hypot(k.x - B.map.NAP.x, k.z - B.map.NAP.z) }; });
    check('from the start he sleeps at the tyres, the hedgehogs are curled up, the press has no current', start.kg === 0 && start.gate === 0 && !start.power && start.hogs === 3 && start.nap < 5, start);
    const lift = await page.evaluate(() => { const o = B.site().things.find(q => q.kind === 'cooker'); B.over(o); B.press(); B.run(0.3); const held = o.mode; B.hold('pitchUp', 1); const y = o.y; B.press(); B.run(2); return { held, y, after: o.mode, on: B.rig.on }; });
    check('one press of the key and it hangs on the magnet, the rope lifts it, one more and it falls', lift.held === 'held' && lift.y > 25 && lift.after === 'lie' && !lift.on, lift);
    const throwing = await page.evaluate(() => { const o = B.site().things.find(q => q.kind === 'cooker'); const go = swing => { B.over(o); B.press(); B.run(0.4); B.run(1, () => B.craft.aimAt({ x: B.rig.tip.x, z: B.rig.tip.z, y: 84 })); if (swing) B.hold('rollLeft', 0.55); else B.run(0.55); const at = { x: B.rig.tip.x, z: B.rig.tip.z }; B.press(); B.run(2.5); return Math.round(Math.hypot(o.x - at.x, o.z - at.z)); }; return { still: go(false), swing: go(true) }; });
    check('let go in a swing it flies on, let go at rest it falls straight down', throwing.still < 22 && throwing.swing > throwing.still + 20, throwing);
    const press = await page.evaluate(() => { const s = B.site(), o = s.things.find(q => q.kind === 'cooker'); o.x = -190; o.z = -230; B.over(o); B.press(); B.run(0.3); B.over(B.map.PRESS, 104, -1.2); const mark = B.rig.on; B.press(); B.run(0.6); const into = o.mode; B.run(4); return { mark, into, after: o.mode, pressed: s.press.pressed }; });
    check('without current the press gives everything back', press.into === 'in' && press.after === 'lie' && press.pressed === 0, press);
    const scale = await page.evaluate(() => { const s = B.site(), o = s.things.find(q => q.kind === 'cooker'); B.over(o, 70, Math.PI); B.press(); B.run(0.3); B.over(B.map.SCALE, 70, Math.PI); const good = B.rig.mark; B.press(); B.run(2); return { good, kg: s.kg }; }); check('over the scale the ring is green, and what falls there is weighed', scale.good === 'good' && scale.kg === 60, scale);
    const hog = await page.evaluate(() => { B.next(); const s = B.site(), o = s.hogs[0]; B.run(2); B.rig.off(); B.over({ x: 70, z: -340 }, 50); o.x = -40; o.z = -340; const was = o.mode; B.press(); B.run(3); return { was, now: o.mode, load: B.rig.load?.kg }; }); check('a hedgehog comes to the magnet by itself', hog.was === 'lie' && hog.now === 'held' && hog.load >= 20, hog); await page.context().close();
}
async function boss() {
    const page = await open(); await page.evaluate(() => B.next(2));
    const charge = await page.evaluate(() => { const n = B.T.boss().now, T = B.map.TYRES[2]; const wait = m => { let t = 0; while (n.mode !== m && t++ < 60 * 20) B.run(1 / 60); return n.mode === m; }; B.put(0, 200, 0); wait('charge'); const was = n.hits; let t = 0; while (n.mode === 'charge' && t++ < 300) B.run(1 / 60); const hit = n.hits - was; let stuck = false; for (let i = 0; i < 4 && !stuck; i++) { const a = Math.atan2(T.x - n.x, T.z - n.z); B.put(T.x + Math.sin(a) * 104, T.z + Math.cos(a) * 104, 0); wait('charge'); let k = 0; while (n.mode === 'charge' && k++ < 300) B.run(1 / 60); stuck = n.mode === 'stuck'; } B.over(n, 84, Math.atan2(n.x - T.x, n.z - T.z)); const before = n.plates; B.press(); B.run(1.2); return { hit, stuck, before, plates: n.plates }; });
    check('he runs into whoever stands still, but a stack of tyres in his way holds him, and the magnet takes his shield', charge.hit === 1 && charge.stuck && charge.before === 0 && charge.plates === 1, charge);
    const arms = await page.evaluate(() => { const b = B.T.boss(), n = b.now; n.plates = 2; n.mode = 'ouch'; B.run(4); const phase = b.fight.index; const tear = () => { for (let i = 0; i < 40 && !n.arm; i++) { const s = n.have[0] ? -1 : 1, p = { x: n.x + Math.cos(n.yaw) * 26 * s, z: n.z - Math.sin(n.yaw) * 26 * s }; B.over(p, 78, n.yaw); if (!B.rig.on) B.press(); B.run(0.9, () => B.craft.aimAt({ ...p, y: 78 })); } return n.arm; };
        const o = tear(); B.press(); B.run(6); const back = n.have.filter(Boolean).length, stolen = n.stolen; const q = tear(); q.x = B.map.PRESS.x; q.z = B.map.PRESS.z; B.site().lose(q); B.site().press.takes(q); q.mode = 'in'; B.run(3); return { phase, torn: !!o, back, stolen, lost: n.lost, have: n.have.filter(Boolean).length }; });
    check('an arm that is dropped before him he screws on again, one in the press is gone', arms.phase === 1 && arms.torn && arms.back === 2 && arms.stolen >= 1 && arms.lost === 1 && arms.have === 1, arms);
    const tug = await page.evaluate(() => { const b = B.T.boss(), n = b.now; n.lost = 2; n.arm = null; n.mode = 'grief'; for (let i = 0; i < 600 && b.fight.index < 2; i++) B.run(1 / 60); let t = 0; while (n.mode !== 'pulls' && t++ < 600) B.run(1 / 60); const link = () => { for (let i = 0; i < 20 && !n.linked; i++) { B.rig.off(); B.over(n.front, 64, n.yaw); B.press(); B.run(0.2); } return n.linked; };
        const tied = link(); B.run(0.2); B.press(); const early = n.falls; B.run(1); link(); B.rig.cubes = 3; let k = 0; const hold = () => B.craft.aimAt({ ...n.front, y: 62 }); while (!n.window && k++ < 200) B.run(1 / 60, hold); const lean = n.lean; B.press(); B.run(0.2); return { tied, early, lean, falls: n.falls }; });
    check('let go too early nothing happens, let go when he leans back farthest he falls', tug.tied && tug.early === 0 && tug.lean > 0.85 && tug.falls === 1, tug); await page.context().close();
}
async function screen() {
    const page = await open('', 'pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; const f = window.__next; if (f) window.requestAnimationFrame(f); }); await wait(900);
    const text = await page.evaluate(() => document.body.innerText); check('what is said on the screen is in Polish', /magnes/i.test(text) && !/magnet\b|scale/i.test(text), text.replace(/\s+/g, ' ').slice(0, 160)); await page.context().close();
}
const PARTS = { mission, rules, boss, screen };
try { await Promise.all(Object.entries(PARTS).filter(([name]) => !only || name === only).map(([, part]) => part())); } catch (e) { check('the test ran through', false, String(e).slice(0, 400)); }
check('no errors on the page', !errors.length, errors);
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
