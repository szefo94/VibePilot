// The siege of Whitebell (src/toybox/rooms/whitebell*.js) in a browser: its chain by hand, each step on what the one before has
// changed, and a whole mission by the scripted pilot, with each of the tasks that may be drawn.
// Run with `npm run test:toybox-whitebell`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
//   node tests/toybox-whitebell-browser.mjs --only=chain,king --shots=DIR   some of the parts only; also saves screenshots
/* global B: writable -- the page's own helpers, set by open() */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium, devices } from 'playwright-core';
import { flyMission } from './helpers/toyboxPilot.mjs';

const shots = process.argv.find(a => a.startsWith('--shots='))?.slice(8), PORT = Number(process.env.TEST_PORT ?? 8807), BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [], check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

/** A page on the battlefield with its own loop on hold, and helpers in window.B. */
async function open(draw = '', context = { ...(shots ? { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 } : { viewport: { width: 640, height: 400 } }) }) {
    const page = await (await browser.newContext(context)).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
        localStorage.setItem('vibepilot_first_flight', '1');
        const raf = window.requestAnimationFrame.bind(window), waiting = [];
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) waiting.push(f); else f(t); });
        window.__release = () => { window.__hold = false; waiting.splice(0).forEach(f => raf(f)); };
    });
    await page.goto(`${BASE}?toybox=whitebell&seed=5&autostart${draw && `&draw=${draw}`}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { beginHits }, { airUnits, bullets }, { groundLevel: F }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'combat/hits.js', 'entities/registry.js', 'config.js'].map(m => import(`/src/${m}`)));
        window.B = { T, F, state, plane, airUnits, park: [0, 420, 700], battle: () => T.run.room.battle, named: name => T.units().filter(u => u.hp > 0 && u.name === name),
            run(sec) { for (let i = 0; i < sec * 60; i++) { plane.position.set(B.park[0], F + B.park[1], B.park[2]); state.planeHP = 100; state._graceTimer = 5; simulate(1); } },
            go([x, y, z], sec = 0.1) { const was = B.park; B.park = [x, y, z]; B.run(sec); B.park = was; }, // fly to a point and back out of it
            to(v, sec) { B.go([v.x, v.y - F, v.z], sec); },
            hit(u, n) { const was = u.hp, h = beginHits('bullet'); h.damage(u, n); h.finish(); return was - u.hp; },
            fire(at) { const b = Object.assign(new THREE.Object3D(), { life: 5, velocity: new THREE.Vector3(), userData: {} }); b.position.copy(at); bullets.push(b); B.run(0.02); const i = bullets.indexOf(b); if (i >= 0) bullets.splice(i, 1); } };
    });
    const shot = async (name, from, to) => { if (!shots) return; const data = await page.evaluate(async ([from, to]) => {
        const { renderer, scene, camera } = await import('/src/core/scene.js'), { drawParticles } = await import('/src/effects/particles.js');
        camera.position.set(from[0], from[1] + B.F, from[2]); camera.up.set(0, 1, 0); camera.lookAt(to[0], to[1] + B.F, to[2]); drawParticles(); scene.updateMatrixWorld(true); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.92); }, [from, to]);
        writeFileSync(`${shots}/${name}.jpg`, Buffer.from(data.split(',')[1], 'base64')); };
    return { page, shot };
}

async function chain() {
    const { page, shot } = await open('drums');
    const first = await page.evaluate(() => { B.run(2); return { burning: B.battle().beacons.map(b => b.burning) }; });
    check('beacons: one burns, and the other two wait for its fire', first.burning.join() === 'true,false,false', first);
    await shot('bialodzwon-1-pole', [30, 210, 560], [0, 120, -400]);
    const lit = await page.evaluate(() => { B.run(24); return { burning: B.battle().beacons.map(b => b.burning), riders: B.named('Torch-bearer').length }; });
    check('beacons: a torch-bearer nobody stops lights the next one', lit.burning[1] && lit.burning[0], lit);
    const out = await page.evaluate(() => { const b = B.battle(); B.to(b.beacons[0].at); B.to(b.beacons[1].at); const r = B.named('Torch-bearer')[0]; if (r) B.hit(r, 99); B.run(0.2); return { rider: !!r, burning: b.beacons.map(o => o.burning), help: b.help, task: B.T.run.task }; });
    check('beacons: the wings put them out, and a rider shot down lights nothing', out.burning.every(b => !b) && out.rider, out);
    check('beacons: one that has burnt too long has called for a falcon rider', out.help >= 1, out.help);

    const drums = await page.evaluate(() => { B.run(2.5); const b = B.battle(), slow = b.pulled, task = B.T.run.task; for (const d of b.drums) B.to(d.at); B.run(0.2); return { task, slow, fast: b.pulled }; });
    check('drums: four drums awake, and the ram is pulled faster', drums.task === 1 && drums.slow === 1 && drums.fast > 1.2, drums);
    await shot('bialodzwon-2-bebny', [20, 46, 300], [-80, 18, 235]);

    const road = await page.evaluate(() => { B.run(4); const b = B.battle(), at = b.ram.at.z; B.run(8); return { task: B.T.run.task, moved: at - b.ram.at.z, hp: b.ram.hp }; });
    check('ram: it rolls, and the trebuchets hit it', road.task === 2 && road.moved > 40, road);
    await shot('bialodzwon-3-taran', [70, 26, 190], [0, 18, 100]);
    const lost = await page.evaluate(() => { const b = B.battle(); let n = 0; while (b.ram.hp > 0 && n++ < 200) B.run(1); const sec = n; B.run(0.2); let m = 0; while (b.ram.hp <= 0 && m++ < 20) B.run(1); return { sec, again: b.ram.hp, task: B.T.run.task, back: b.ram.s }; });
    check('ram: left alone it is lost, and only this stage begins again', lost.sec < 200 && lost.again > 60 && lost.task === 2, lost);
    const waits = await page.evaluate(() => { const b = B.battle(); for (const u of B.named('Trebuchet')) B.hit(u, 999); let n = 0; while (!b.ram.there && n++ < 90) B.run(1); B.run(3); return { there: b.ram.there, pushed: b.ram.pushed, bridged: b.bridged, hp: b.ram.hp }; });
    check('ram: at the moat it waits for the bridge', waits.there && !waits.pushed && !waits.bridged && waits.hp > 60, waits);
    const bridge = await page.evaluate(async () => { const { GATE } = await import('/src/toybox/rooms/whitebellMap.js'), b = B.battle(), at = GATE.wheels.map(([x, y, z]) => new THREE.Vector3(x, B.F + y, z + 4)); B.fire(at[0]); const one = b.bridged; B.run(1); B.fire(at[1]); B.run(3); return { one, two: b.bridged }; });
    check('ram: both chain wheels, and the bridge comes down', !bridge.one && bridge.two, bridge);
    const gate = await page.evaluate(() => { const b = B.battle(); let n = 0; while (!B.named('Knight').length && n++ < 20) B.run(0.5); B.run(3); return { knights: B.named('Knight').length, pushed: b.ram.pushed, hp: b.ram.hp }; });
    check('ram: at the gate the knights make a sally', gate.knights >= 2 && gate.pushed === 1, gate);
    await shot('bialodzwon-4-brama', [58, 44, 60], [0, 26, -60]);
    await page.evaluate(async () => (await import('/src/core/settings.js')).setSetting('fullHud', true)); // every panel there is
    const shriek = await page.evaluate(async () => { const { tryDeployFlares } = await import('/src/combat/weapons.js'); const u = B.named('Knight')[0], was = B.park; B.park = [u.group.position.x, 90, u.group.position.z]; B.run(0.05); const had = B.state.flareAmmo; tryDeployFlares(); const at = u.group.position.clone(); B.run(1.5); const moved = at.distanceTo(u.group.position); B.park = was; return { had, left: B.state.flareAmmo, row: document.getElementById('flare-bar').closest('.ammo-row').offsetParent !== null, scared: B.battle().scared(u.group.position), moved }; });
    check('the shriek: whoever is near stands still for it', shriek.had === 2 && shriek.left === 1 && shriek.row && shriek.scared && shriek.moved < 3, shriek);
    const open1 = await page.evaluate(() => { const b = B.battle(); let n = 0; while (!b.open && n++ < 120) { B.run(0.5); for (const u of [...B.named('Knight'), ...B.named('Cauldron')]) B.hit(u, 999); } return { open: b.open, hp: b.ram.hp }; });
    check('ram: five blows, and the gate is open', open1.open && open1.hp > 0, open1);
    await page.evaluate(() => B.run(2)); await shot('bialodzwon-5-wdarcie', [40, 40, 70], [0, 16, -70]);
    await page.context().close();
}

async function king() {
    const { page, shot } = await open('drums');
    const wake = await page.evaluate(() => { B.run(0.5); for (const b of B.battle().beacons) b.out(); B.T.skip(); B.run(3); B.T.skip(); B.run(3); B.T.skip(); let n = 0; while (!B.T.boss() && n++ < 40) B.run(0.5); B.run(3); const b = B.T.boss(); return { boss: b?.unit.blip.label, hurt: B.hit(b.unit, 3), lamps: b.lamps.length }; });
    check('king: while the lamps burn nothing hurts him', wake.boss === 'The First King' && wake.hurt === 0, wake);
    await shot('bialodzwon-6-krol', [-20, 330, -190], [0, 290, -400]);
    const lamps = await page.evaluate(() => { const b = B.T.boss(); for (const o of b.lamps) B.hit(o.unit, 999); B.run(3); return { phase: b.fight.index, hurt: B.hit(b.unit, 3) }; });
    check('king: three lamps out, and he raises his shield', lamps.phase === 1 && lamps.hurt === 0, lamps);
    const swing = await page.evaluate(() => { const b = B.T.boss(), was = B.park; B.park = [-20, 330, -210]; let n = 0; while (!b.aloft() && n++ < 200) B.run(0.1); B.run(0.9); B.park = was; return { aloft: b.aloft(), sec: n / 10 }; });
    check('king: his blow is announced', swing.aloft && swing.sec < 12, swing); await shot('bialodzwon-7-cios', [-60, 340, -190], [0, 290, -400]);
    const clasps = await page.evaluate(() => { const b = B.T.boss(); for (const o of b.clasps) B.hit(o.unit, 999); B.run(1.5); return { phase: b.fight.index, hurt: B.hit(b.unit, 3), armed: b.lure.armed }; });
    check('king: three clasps gone, so is the shield; his armour is not, and the bell tower is the way', clasps.phase === 2 && clasps.hurt === 0 && clasps.armed, clasps);
    const bell = await page.evaluate(() => { const b = B.T.boss(), seen = []; for (let i = 0; i < 2; i++) { let n = 0; while (!b.lure.armed && n++ < 100) B.run(0.1); B.to(b.lure.at); B.run(1.6); seen.push(b.tower.hits()); } return seen; });
    check('king: lured, he hits the tower himself, twice', bell.join() === '1,2', bell);
    await page.evaluate(() => B.run(0.7)); await shot('bialodzwon-8-dzwonnica', [-150, 330, -210], [-20, 290, -400]);
    const knee = await page.evaluate(() => { B.run(4); const b = B.T.boss(); return { phase: b.fight.index, down: b.tower.down(), hurt: B.hit(b.unit, 3) }; });
    check('king: the bell brings him to his knee, and now he can be hurt', knee.phase === 3 && knee.down && knee.hurt > 0, knee); await shot('bialodzwon-9-kolano', [30, 320, -250], [0, 275, -400]);
    const won = await page.evaluate(() => { const b = B.T.boss(); let n = 0; while (b.unit.hp > 0 && n++ < 40) { B.hit(b.unit, 99); B.run(0.2); } B.run(6); return { done: B.T.run.done, left: B.airUnits.filter(u => u.hp > 0).map(u => u.name) }; });
    check('king: he falls, and the wicked have won', won.done && !won.left.length, won);
    await page.context().close();
}

/** What a phone shows: the plane's own touch layout, and the words of the stage beside it. */
async function phone() {
    const { page } = await open('', { ...devices['iPhone 14 landscape'], defaultBrowserType: undefined, locale: 'pl-PL' });
    await page.evaluate(() => { B.run(0.2); window.__release(); }); await wait(2500);
    const text = await page.evaluate(() => document.body.innerText), cry = await page.evaluate(() => { const b = document.querySelector('#touch-controls [data-tap="flare"]'); return { text: b.textContent, seen: getComputedStyle(b).visibility === 'visible' && b.offsetWidth > 20 }; });
    check('phone: a button for the shriek', cry.seen && cry.text.startsWith('WRZASK'), cry);
    check('phone: the stage speaks Polish on a small screen', /skrzyd|płomie/i.test(text));
    if (shots) await page.screenshot({ path: `${shots}/bialodzwon-telefon.png` });
    await page.context().close();
}

async function mission(draw, skill) {
    const { page } = await open(draw), r = await page.evaluate(flyMission, { limit: 600, skill });
    check(`mission${draw && ` with ${draw}`}, skill ${skill}: the scripted pilot finishes it`, r.done && r.stars >= 1, r);
    await page.context().close();
}

const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(','), parts = { chain, king, phone, drums: () => mission('drums', 1), banners: () => mission('banners', 0.7) };
for (const [name, part] of Object.entries(parts)) if (!only || only.includes(name)) await part();
check('no errors in the page', !errors.length, errors);
await browser.close(); server.kill();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
