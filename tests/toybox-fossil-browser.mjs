// The dig behind the shed (src/toybox/rooms/fossil.js) in a browser: a scripted driver takes the excavator through the whole mission, and
// the rules the place is built on are checked by hand. Run with `npm run test:toybox-fossil`; -- --only=<part> runs one of mission, rules,
// boss, screen. BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveFossil } from './helpers/fossilDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8815), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '', language = 'en') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(language => { localStorage.setItem('vibepilot_settings', JSON.stringify({ language, hintsSeen: 'kbm,touch,pad' })); localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (window.__hold) window.__next = f; else f(t); }); }, language);
    await page.goto(`${BASE}?toybox=fossil&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig, helaExcavator: craft }, map, W] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/excavator.js', 'toybox/rooms/fossilMap.js', 'combat/weapons.js'].map(m => import(`/src/${m}`)));
        const site = () => T.run.room.site;
        window.B = { T, keys, rig, craft, map, W, site, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } }, hold(key, s, f) { keys[key] = true; B.run(s, f); keys[key] = false; }, height: (x, z) => site().earth.height(x, z), put(x, z, heading) { rig.air = rig.busy = null; Object.assign(rig.t, { x, z, heading, v: 0, vx: 0, vz: 0, px: 0, pz: 0, rate: 0 }); }, press() { B.hold('fire', 0.05); B.run(0.7); },
            /** The bucket there, one press. */ at(x, z) { B.run(1.2, () => craft.aimAt({ x, z })); B.hold('fire', 0.05, () => craft.aimAt({ x, z })); B.run(0.8); } };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(driveFossil, { limit: 330 }); // (in the story one goes on after the boss)
    check('the scripted driver finishes the mission with stars, in under five minutes', r.done && r.stars >= 2 && r.times.length === 3 && r.times.reduce((a, b) => a + b) < 300, r);
    check('the Gypsosaur ran, came when he was called, fell in and fell asleep', ['2.0.shell', '2.1.lap', '2.1.look', '2.1.charge', '2.2.sit', '2.2.sleep'].every(k => r.log.some(l => l.endsWith(k))), r.log);
    const end = await page.evaluate(() => { B.run(4); const s = B.site(); return { bones: s.saur.sockets.map(g => g.children.length), lions: s.lions.map(o => Math.round(Math.hypot(o.px - s.now.x, o.pz - s.now.z))), eyes: s.saur.eyes[0].scale.y }; });
    check('all three bones are on him, his eyes are shut, the ant lions stand round him', end.bones.every(n => n === 1) && end.eyes < 0.2 && end.lions.every(d => d < 180), end); await page.context().close();
}
async function rules() {
    const page = await open();
    const start = await page.evaluate(() => { const s = B.site(); return { slabs: s.slabs.length, soft: s.softs(), next: Math.round(s.next().s), lions: s.lions.map(o => o.out), block: s.block.r, saur: s.saur.root.position.distanceTo({ x: B.map.BLOCK.x, y: s.saur.root.position.y, z: B.map.BLOCK.z }) }; });
    check('from the start he sits in his plaster, the three in their funnels, and no ditch is dug', start.slabs === 8 && start.soft === 0 && start.next < 60 && !start.lions.some(Boolean) && start.block > 80 && start.saur < 40, start);
    const bucket = await page.evaluate(() => { const s = B.site(), was = s.earth.volume(), { BASE } = B.map; B.put(-60, -330, 0); B.at(-60, -240); const hole = B.height(-60, -240), load = B.rig.load, taken = was - s.earth.volume(); B.at(30, -330); return { hole: BASE - hole, load, taken: Math.round(taken), after: B.rig.load, heap: B.height(30, -330) - BASE, lost: Math.abs(s.earth.volume() / was - 1) }; });
    check('the bucket digs a hole, carries the earth, and leaves it where it is tipped out', bucket.hole > 12 && bucket.load > 0.3 && bucket.taken > 10000 && bucket.after === 0 && bucket.heap > 8 && bucket.lost < 1e-3, bucket);
    const drive = await page.evaluate(() => { B.put(-60, -420, 0); B.hold('throttleUp', 3); return { z: Math.round(B.rig.t.z) }; }); check('she drives through hole and heap and is not stuck', drive.z > -150, drive);
    const keys = await page.evaluate(() => { B.put(-60, -330, 0); B.rig.cab = 0; B.rig.reach = 80; B.hold('rollLeft', 0.5); const cab = B.rig.cab; B.hold('pitchUp', 0.4); const out = B.rig.reach; B.hold('pitchDown', 3); return { cab, out, least: B.rig.reach }; }); check('left turns the cab to the left, up puts the bucket out, and it stays off her tracks', keys.cab > 0.3 && keys.out > 86 && keys.least >= 46, keys);
    const pit = await page.evaluate(() => { B.T.skip(); B.run(0.2); const [o, p] = B.site().lions, was = B.site().hits; B.put(o.x + 70, o.z, 0); B.run(2.2); const slid = B.site().hits > was, out = Math.hypot(B.rig.t.x - o.x, B.rig.t.z - o.z); B.put(-60, -330, 0); for (let i = 0; i < 4; i++) B.site().earth.add(p.x, p.z, 36000, 27); B.run(0.5); return { slid, out: Math.round(out), first: o.out, second: p.out, bone: B.site().bones[1].there, count: B.T.stage().count() }; });
    check('too near a funnel the sand takes her down, and he throws her out', pit.slid && pit.out > 80, pit); check('a funnel that is full is left, and the bone stays', !pit.first && pit.second && pit.bone && pit.count === '1/3', pit);
    const horn = await page.evaluate(() => { B.rig.onHorn = () => { B.horn = true; return true; }; B.W.tryFireMissile(); return B.horn === true; }); check('the horn is heard', horn); await page.context().close();
}
async function boss() {
    const page = await open(); await page.evaluate(() => { B.T.skip(); B.run(0.2); B.T.skip(); B.run(0.2); });
    const tail = await page.evaluate(() => {
        const s = B.site(), { BLOCK, BASE } = B.map, hits = s.hits, stand = () => { B.rig.t.x = BLOCK.x; B.rig.t.z = BLOCK.z + 175; B.rig.t.heading = Math.PI; }; stand(); B.run(5, () => { if (!B.rig.air) stand(); }); const caught = s.hits > hits;
        for (let i = 0; i < 3; i++) s.earth.add(BLOCK.x, BLOCK.z + 122, 30000, 26); B.run(0.5); const high = B.height(BLOCK.x, BLOCK.z + 122) - BASE, h2 = s.hits; const left = () => s.slabs.reduce((n, o) => n + o.left, 0), was = left(); B.run(6, () => { if (!B.rig.air) stand(); }); return { caught, high, stopped: s.now.stopped ?? 0, more: s.hits - h2, cracked: was - left() };
    });
    check('his tail catches whoever stays in the ring', tail.caught, tail); check('a heap of earth stops it, and it cracks his plaster', tail.stopped > 0 && tail.cracked > 0 && tail.more === 0, tail);
    const slabs = await page.evaluate(() => { const s = B.site(), o = s.slabs.filter(q => q.on), [a, b] = o; a.wet = 1; a.left = 3; b.left = 3; const n = (q) => { let k = 0; while (q.on && k < 9) { q.tear(); k++; } return k; }; return [n(a), n(b)]; }); check('soft plaster takes one scrape, hard plaster three', slabs[0] === 1 && slabs[1] === 3, slabs);
    const run = await page.evaluate(() => {
        const s = B.site(), { BLOCK } = B.map, b = B.T.boss(); for (const o of s.slabs) if (o.on) o.off(); B.put(BLOCK.x, BLOCK.z - 420, 0); B.run(3); const phase = b.fight.index; for (let i = 0; i < 2; i++) s.earth.scoop({ x: BLOCK.x, z: BLOCK.z - 230, heading: 0, half: 26, long: 26, to: 8 }); s.digs.push({ x: BLOCK.x, z: BLOCK.z - 230 }); let hop = false; B.run(11, () => { hop ||= s.now.z < BLOCK.z - 150 && s.saur.root.position.y > B.craft.sightAt + 60; }); const still = s.now.mode, holes = s.now.holes.length;
        B.put(BLOCK.x, BLOCK.z - 330, 0); let called = 0; for (let i = 0; i < 60 * 30 && s.now.mode !== 'sit'; i++) { if (s.now.mode === 'lap' && s.now.z > BLOCK.z + 200 && Math.abs(s.now.x - BLOCK.x) < 14) { called++; B.W.tryFireMissile(); } B.run(1 / 60, () => { if (!B.rig.air) B.put(BLOCK.x, BLOCK.z - 330, 0); }); } return { phase, still, holes, called, mode: s.now.mode };
    });
    check('free, he hops over the hole on his way; called, he falls into it', run.phase === 1 && run.still === 'lap' && run.holes >= 1 && run.called >= 1 && run.mode === 'sit', run);
    const bones = await page.evaluate(() => { const s = B.site(), n = s.now; B.run(0.3); B.put(n.x, n.z - 92, 0); const go = still => { B.run(9, () => { B.craft.aimAt({ x: n.x, z: n.z }); }); let k = 0; for (const want of [!still, still]) while (n.still !== want && k++ < 900) B.run(1 / 60, () => B.craft.aimAt({ x: n.x, z: n.z })); B.run(0.2, () => B.craft.aimAt({ x: n.x, z: n.z })); B.hold('fire', 0.05, () => B.craft.aimAt({ x: n.x, z: n.z })); B.run(1.5); }; s.bones[1].there = false; B.rig.bone = 1; go(false); const slipped = { put: n.put, there: s.bones[1].there }; B.rig.bone = 1; s.bones[1].there = false; go(true); return { slipped, put: n.put }; });
    check('a bone slips off while he wriggles, and fits while he keeps still', bones.slipped.put === 0 && bones.slipped.there && bones.put === 1, bones); await page.context().close();
}
async function screen() {
    const page = await open('', 'pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; const f = window.__next; if (f) window.requestAnimationFrame(f); }); await wait(900);
    const text = await page.evaluate(() => document.body.innerText); check('what is said on the screen is in Polish', /kałuż|chorągiewk/i.test(text) && !/Open the puddle|plaster/i.test(text), text.replace(/\s+/g, ' ').slice(0, 160)); await page.context().close();
}
const PARTS = { mission, rules, boss, screen };
try { await Promise.all(Object.entries(PARTS).filter(([name]) => !only || name === only).map(([, part]) => part())); } catch (e) { check('the test ran through', false, String(e).slice(0, 400)); }
check('no errors on the page', !errors.length, errors);
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
