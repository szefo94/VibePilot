// The harvest in Roztocze (src/toybox/rooms/roztocze.js) in a browser: a scripted driver mows, presses and loads, once with small bales and the
// Cyclops and once with big ones and the fork, and the rules the place is built on are checked by hand. Run with `npm run test:toybox-roztocze`;
// -- --only=<part> runs one of mission, fork, mow, press, load, screen. BROWSER_PATH as for the other browser tests.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveRoztocze } from './helpers/roztoczeDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8847), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '', language = 'en') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(language => { localStorage.setItem('vibepilot_settings', JSON.stringify({ language, hintsSeen: 'kbm,touch,pad' })); localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (window.__hold) window.__next = f; else f(t); }); }, language);
    await page.goto(`${BASE}?toybox=roztocze&seed=5&autostart${more}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig: farm, pipeAt }, { rig: arm, cyclopsLoader }, map, play, W, { vehicle }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/farm.js', 'player/vehicles/cyclops.js', 'toybox/rooms/roztoczeMap.js', 'toybox/rooms/roztoczePlay.js', 'combat/weapons.js', 'player/vehicle.js'].map(m => import(`/src/${m}`)));
        window.B = { T, keys, farm, pipeAt, arm, map, play, vehicle, site: () => T.run.room.site, run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } }, put(rig, x, z, heading) { Object.assign(rig.t, { x, z, heading, v: 0, vx: 0, vz: 0, px: 0, pz: 0, rate: 0 }); },
            fire() { keys.fire = true; B.run(0.1); keys.fire = false; B.run(0.1); }, missile() { W.tryFireMissile(); B.run(0.1); }, drive(s) { keys.throttleUp = true; B.run(s); keys.throttleUp = false; },
            /** The Cyclops' arm over that point, as the co-pilot's hand puts it there. */ point(x, z) { B.run(1.5, () => cyclopsLoader.aimAt({ x, z })); },
            next(n = 1) { for (let i = 0; i < n; i++) { T.skip(); B.run(0.2); } } };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(driveRoztocze, { limit: 420 }), sum = r.times.reduce((a, b) => a + b);
    check('the scripted driver mows, presses small bales and loads them with the Cyclops: three stars, in under six minutes', r.done && r.stars === 3 && sum < 360 && r.bales[0] >= 24, { ...r, log: 0 }); if (!r.done) console.log(r.log.slice(-12).join('\n'));
    const end = await page.evaluate(() => { const s = B.site(); B.run(3); return { wreath: s.wagon.wreath.visible, wet: s.wet, wisps: s.wisps, loaded: s.bales.loaded, home: s.wagon.to === B.map.ROAD.home }; }); check('at the end: the wreath, the rain, the wagon on its way home, lights on the kurgans', end.wreath && end.wet > 0.9 && end.wisps && end.home, end);
    const out = await page.evaluate(async () => { const { ROUTE } = await import('/src/toybox/story/route.js'), [x, , z] = ROUTE.roztocze.exits.kitchen.at; B.run(9); const t = B.vehicle().id === 'cyclops' ? B.arm : B.farm; B.put(t, x, z + 200, Math.PI); B.run(1); B.put(t, x, z, Math.PI); B.run(0.5); const to = JSON.parse(localStorage.getItem('vibepilot_toybox_story') ?? 'null')?.at ?? null; return { search: !!B.T.run.after || B.T.run.done, to, text: document.body.innerText.includes('kitchen') }; }); check('in the story, the way out at the kurgan is found', out.search && (out.to === 'kitchen' || out.text), out); await page.context().close();
}
async function fork() {
    const page = await open(); await page.evaluate(() => B.next()); const r = await page.evaluate(driveRoztocze, { limit: 420, round: true, fork: true });
    check('it can be done with big round bales and the fork on the tractor, too', r.done && r.bales[1] >= 8 && r.loaded >= 24, { ...r, log: 0 }); if (!r.done) console.log(r.log.slice(-12).join('\n')); await page.context().close();
}
async function mow() {
    const page = await open();
    const pipe = await page.evaluate(async () => { // the end of the pipe itself, as it is drawn
        const { plane } = await import('/src/player/plane.js'), V = THREE.Vector3; B.put(B.farm, 0, -520, 0); B.run(0.2); const tip = () => { let far = null, most = -1; plane.updateMatrixWorld(true); plane.traverse(o => { if (!o.isMesh || !o.geometry.attributes.position) return; let turned = false; for (let p = o; p && p !== plane; p = p.parent) if (Math.abs(p.rotation.y - B.pipeAt(B.farm.tool ? 1 : 0)) < 0.02) turned = true; if (!turned) return; const a = o.geometry.attributes.position, v = new V(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); const d = Math.hypot(v.x - B.farm.t.x, v.z - B.farm.t.z); if (d > most) { most = d; far = v.clone(); } } }); return far && [far.x - B.farm.t.x, far.z - B.farm.t.z]; };
        const put = tip(); B.missile(); B.run(2); const out = tip(), s = B.farm.spout(new V()); return { put, out, grain: [s.x - B.farm.t.x, s.z - B.farm.t.z] };
    });
    check('the unloading pipe swings outwards: its end is far out on the right of the combine, and the grain falls from there', pipe.out && pipe.out[0] < -55 && Math.abs(pipe.out[1]) < 25 && Math.hypot(pipe.out[0] - pipe.grain[0], pipe.out[1] - pipe.grain[1]) < 14 && Math.abs(pipe.put[0]) < 30, pipe);
    const straw = await page.evaluate(() => { B.missile(); B.run(1); B.put(B.farm, -300, -300, 0); B.drive(6); const list = B.site().straw.pieces; return { n: list.length, off: Math.max(...list.map(o => Math.abs(o.x + 300))), done: B.site().crop.grid.done, y: B.farm.t.z }; });
    check('straw lies exactly where the combine has driven', straw.n > 10 && straw.off < 4 && straw.done > 40, straw);
    const lean = await page.evaluate(async () => { const { plane } = await import('/src/player/plane.js'), at = (x, z) => { B.put(B.farm, x, z, 0); B.run(0.1); return plane.position.y - B.map.height(x, z); }; return { low: at(20, -520), high: at(-390, 20), up: B.map.height(-390, 20) }; }); check('on a hill it stands on the hill', lean.up > 60 && Math.abs(lean.low - lean.high) < 2, lean);
    const kurgan = await page.evaluate(() => { const k = B.map.KURGANS[1]; B.put(B.farm, k.x, k.z - 150, 0); B.drive(4); return Math.hypot(B.farm.t.x - k.x, B.farm.t.z - k.z) - k.r; }); check('nobody drives over a kurgan', kurgan > 0, kurgan);
    const gait = await page.evaluate(() => {
        const s = B.site(), h = s.wagon.horse, at = new THREE.Vector3(), r = { gaits: {}, slip: 0, bent: 0, steps: 0 }, old = h.legs.map(() => null); r.gaits[h.gait()] = 1; s.wagon.call({ x: 200, z: 0 });
        for (let i = 0; i < 420; i++) { B.run(1 / 60); r.gaits[h.gait()] = 1; h.legs.forEach((l, k) => { l.foot.getWorldPosition(at); const was = old[k]; old[k] = l.was ? { x: at.x, z: at.z } : null; r.bent = Math.max(r.bent, Math.abs(l.low.rotation.x)); if (h.gait() === 'trots' && was && l.was) { r.slip += Math.hypot(at.x - was.x, at.z - was.z); r.steps++; } }); }
        r.slip /= r.steps || 1; r.went = s.wagon.s; B.run(6); r.last = h.gait(); return r;
    }); check('Kasztan walks, trots and stands, and a hoof on the ground stays about where it is', gait.gaits.stands && gait.gaits.walks && gait.gaits.trots && gait.last === 'stands' && gait.steps > 100 && gait.slip < 0.5 && gait.bent > 0.5, gait);
    const called = await page.evaluate(() => { const s = B.site(); B.put(B.farm, 160, 0, Math.PI / 2); B.fire(); B.run(14); return { there: s.wagon.there, z: s.wagon.z }; }); check('the horn calls the wagon along the road to the place beside the combine', called.there && Math.abs(called.z) < 60, called);
    const load = await page.evaluate(() => { const s = B.site(), st = B.T.stage(), w = s.wagon, a = B.map.roadAt(w.s).a; for (let x = -460; x < 460 && !st.full(); x += 12) for (const z of [-200, -120, 200]) { const g = s.crop.mow; void g; B.put(B.farm, x, z, Math.PI / 2); B.run(1 / 60); } const full = st.tank(), stand = side => { B.put(B.farm, w.x + Math.cos(a) * 66 * side, w.z - Math.sin(a) * 66 * side, a); B.run(0.2); }; stand(-1); if (!B.farm.tool) B.missile(); B.run(3); const wrong = st.tank(); stand(1); B.run(4); return { full, wrong, after: st.tank(), grain: w.grain }; });
    check('grain only runs when the wagon stands on the right, under the pipe', load.full > 0.9 && load.wrong === load.full && load.after < 0.05 && load.grain > 0.25, load); await page.context().close();
}
async function press() {
    const page = await open(), r = await page.evaluate(() => {
        B.next(); const s = B.site(), F = s.bales, row = s.straw.pieces.filter(o => o.z < -150), z = row[0].z; B.put(B.farm, -470, z, Math.PI / 2); s.press.on(); B.drive(7); const small = F.map(b => b.kind), left = s.straw.share; B.missile(); s.press.chamber = 0; const next = s.straw.left().filter(o => o.z > -140)[0].z; B.put(B.farm, -470, next, Math.PI / 2); s.press.on(); B.drive(7); const full = s.press.full, before = F.filter(b => b.kind === 'round').length; B.run(3); return { small, left, full, before, after: F.filter(b => b.kind === 'round').length };
    }); check('small bales drop out while it drives; a big one only once it stands still', r.small.length >= 3 && r.small.every(k => k === 'square') && r.full && r.before === 0 && r.after === 1, r);
    const roll = await page.evaluate(() => { const s = B.site(), h = B.map.HILLS[0], b = s.bales.add('round', h.x + 200, h.z, Math.PI / 2), y0 = B.map.height(b.x, b.z), x0 = b.x; B.run(9); const flat = s.bales.add('round', -10, -520, 0), was = flat.z; B.run(3); return { went: Math.abs(b.x - x0), down: y0 - B.map.height(b.x, b.z), flat: Math.abs(flat.z - was) }; }); check('a round bale rolls down a hill, and stays where it is flat', roll.went > 60 && roll.down > 8 && roll.flat < 2, roll); await page.context().close();
}
async function load() {
    const page = await open(); await page.evaluate(() => B.next(2));
    const change = await page.evaluate(() => { const was = B.vehicle().id; B.fire(); B.run(1); const now = B.vehicle().id; B.missile(); B.run(1); const back = B.vehicle().id; B.fire(); B.run(1); return { was, now, back, last: B.vehicle().id, label: B.vehicle().labels?.missile }; }); check('a honk beside the other machine changes over, and back again', change.was === 'tractor' && change.now === 'cyclops' && change.back === 'tractor' && change.last === 'cyclops', change);
    const grab = await page.evaluate(() => { const s = B.site(), F = s.bales, { x, z } = B.arm.t; for (const k of [0, 1, 2]) F.add('square', x + 90, z + 10 + k * 30, 0); const n = []; for (const k of [0, 1, 2]) { B.point(x + 90, z + 10 + k * 30); B.fire(); B.run(1); n.push(F.held.length); } B.put(B.arm, s.wagon.x + 100, s.wagon.z, 0); B.point(s.wagon.x, s.wagon.z); B.fire(); B.run(1); return { n, held: F.held.length, loaded: F.loaded }; });
    check('the Cyclops takes up to three small bales, and puts them on the wagon', grab.n.at(-1) === 3 && grab.held === 0 && grab.loaded === 3, grab); await page.context().close();
}
async function screen() {
    const page = await open('', 'pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; const f = window.__next; if (f) window.requestAnimationFrame(f); }); await wait(900);
    const text = await page.evaluate(() => document.body.innerText); check('what is said on the screen is in Polish', /pszenic/i.test(text) && !/wheat|combine/i.test(text), text.replace(/\s+/g, ' ').slice(0, 160)); await page.context().close();
}
const PARTS = { mission, fork, mow, press, load, screen };
try { await Promise.all(Object.entries(PARTS).filter(([name]) => !only || name === only).map(([, part]) => part())); } catch (e) { check('the test ran through', false, String(e).slice(0, 400)); }
check('no errors on the page', !errors.length, errors);
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
