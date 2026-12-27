// The church tower (src/toybox/rooms/belfry*.js) in a browser: its chain by hand, each step on what the one before has changed, and a
// whole mission by the scripted pilot, with each of the tasks that may be drawn.
// Run with `npm run test:toybox-belfry`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
//   node tests/toybox-belfry-browser.mjs --shots=DIR   also saves screenshots
/* global B: writable -- the page's own helpers, set by bench() */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium, devices } from 'playwright-core';
import { flyMission } from './helpers/toyboxPilot.mjs';

const shots = process.argv.find(a => a.startsWith('--shots='))?.slice(8), PORT = Number(process.env.TEST_PORT ?? 8806), BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [], check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

/** A page in the tower with its own loop on hold, and helpers in window.B. */
async function open(draw = '', context = { ...(shots ? { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 } : { viewport: { width: 640, height: 400 } }) }) {
    const page = await (await browser.newContext(context)).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
        localStorage.setItem('vibepilot_first_flight', '1');
        const raf = window.requestAnimationFrame.bind(window), waiting = [];
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) waiting.push(f); else f(t); });
        window.__release = () => { window.__hold = false; waiting.splice(0).forEach(f => raf(f)); };
    });
    await page.goto(`${BASE}?toybox=belfry&seed=5&autostart${draw && `&draw=${draw}`}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { beginHits }, { airUnits, bullets }, { LOFT }, { groundLevel: F }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'combat/hits.js', 'entities/registry.js', 'toybox/rooms/belfryMap.js', 'config.js'].map(m => import(`/src/${m}`)));
        window.B = { T, F, LOFT, state, plane, airUnits, park: [-440, 520, -560], tower: () => T.run.room.tower,
            run(sec) { for (let i = 0; i < sec * 60; i++) { plane.position.set(B.park[0], F + B.park[1], B.park[2]); state.planeHP = 100; state._graceTimer = 5; simulate(1); } },
            go([x, y, z], sec = 0.1) { const was = B.park; B.park = [x, y, z]; B.run(sec); B.park = was; }, // fly to a point and back out of it
            hit(u, n) { const was = u.hp, h = beginHits('bullet'); h.damage(u, n); h.finish(); return was - u.hp; },
            fire(at) { const b = Object.assign(new THREE.Object3D(), { life: 5, velocity: new THREE.Vector3(), userData: {} }); b.position.copy(at); bullets.push(b); B.run(0.02); const i = bullets.indexOf(b); if (i >= 0) bullets.splice(i, 1); } };
    });
    const shot = async (name, from, to) => { if (!shots) return; const data = await page.evaluate(async ([from, to]) => {
        const { renderer, scene, camera } = await import('/src/core/scene.js'), { drawParticles } = await import('/src/effects/particles.js');
        camera.position.set(from[0], from[1] + B.F, from[2]); camera.lookAt(to[0], to[1] + B.F, to[2]); drawParticles(); scene.updateMatrixWorld(true); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.92); }, [from, to]);
        writeFileSync(`${shots}/${name}.jpg`, Buffer.from(data.split(',')[1], 'base64')); };
    return { page, shot };
}

async function chain() {
    const { page, shot } = await open();
    const shut = await page.evaluate(() => { B.run(0.5); const t = B.tower(), f = t.flocks[0]; B.go([0, 260, 470], 0.1); B.run(4); const first = f.at; B.go([480, 230, -400], 0.02); B.run(4); return { asleep: !t.awake, first, back: f.at, open: t.opening }; });
    check('pigeons: with the shutters closed they only change places, and come back', shut.asleep && shut.first === 1 && shut.back === 0 && !shut.open, shut);
    await shot('wieza-1-strych', [-190, 330, -540], [40, 420, 540]);
    const latch = await page.evaluate(() => { B.go(B.LOFT.shutters.latch); B.run(2); return B.tower().opening; });
    check('pigeons: the latch opens the shutters', latch);
    const bell = await page.evaluate(() => { B.run(3); const t = B.tower(), task = B.T.run.task; B.go(B.LOFT.bell.ring); B.run(1); const flying = t.flocks.filter(f => f.flying).length; B.run(4); return { task, flying, at: t.flocks.map(f => f.at) }; });
    check('pigeons: the bell sends all flocks on at once', bell.task === 0 && bell.flying === 3 && bell.at.every(a => a === 1), bell);
    const out = await page.evaluate(() => { B.run(2); B.go(B.LOFT.bell.ring); B.run(1.2); return B.T.run.task; }); await shot('wieza-2-golebie', [180, 330, -330], [520, 320, -400]);
    const gone = await page.evaluate(() => { B.run(3); const t = B.tower(); return { task: B.T.run.task, tied: t.pendulums.every(o => !o.on) }; });
    check('pigeons: rung twice, the loft is empty; the pendulums are still tied up', out === 0 && gone.task === 1 && gone.tied, gone);

    const safe = await page.evaluate(() => { const t = B.tower(); return t.pendulums.map(o => t.hits(o.bob, 4)); });
    check('gears: a tied pendulum harms nobody', safe.every(h => !h), safe);
    const gears = await page.evaluate(() => { const t = B.tower(), out = []; for (let i = 0; i < 3; i++) { B.go(B.LOFT.gears[i]); const held = B.T.stage().note(); B.go(B.LOFT.fit[i]); B.run(1); out.push([t.fitted.filter(Boolean).length, t.pendulums.filter(o => o.on).length, B.T.units().length, held.startsWith('You have the gear')]); } return { out, deadly: t.pendulums.every(o => t.hits(o.bob, 4)), rod: t.hits({ x: 0, y: B.F + 700, z: 0 }, 4) }; });
    check('gears: each one fitted sets a pendulum swinging and brings more jackdaws', JSON.stringify(gears.out.map(o => o.slice(0, 3))) === '[[1,1,1],[2,2,3],[3,3,3]]' && gears.out.every(o => o[3]), gears.out);
    check('gears: the bobs are deadly, the rods are not', gears.deadly && !gears.rod);
    const struck = await page.evaluate(async () => { const { simulate } = await import('/src/game/simulation.js'); const n = B.T.run.crashes, o = B.tower().pendulums[1]; B.run(0.1); B.state._graceTimer = 0; B.plane.position.copy(o.bob); simulate(1); return { down: !!B.state._playerDown, crashes: B.T.run.crashes - n }; });
    check('gears: a plane struck by a bob goes down', struck.down && struck.crashes === 1, struck);
    const noon = await page.evaluate(() => { B.run(3); return { task: B.T.run.task, minute: Math.round(B.tower().minute), awake: B.tower().awake }; });
    check('gears: the clock goes, it is twelve, and she wakes', noon.task === 2 && noon.minute === 720 && noon.awake, noon);

    const open1 = await page.evaluate(() => { B.run(3); const b = B.T.boss(); return { out: b.now.out, hurt: B.hit(b.unit, 5) }; });
    check('cuckoo: on the hour she is out and can be hurt', open1.out && open1.hurt === 50, open1);
    await shot('wieza-3-kukulka', [-150, 520, 130], [0, 545, 440]);
    const inside = await page.evaluate(() => { B.run(13); const b = B.T.boss(); return { out: b.now.out, hurt: B.hit(b.unit, 5), hand: b.now.hand.armed, shotOnly: B.T.stage().fight() }; });
    check('cuckoo: behind her doors nothing hurts her, and the minute hand can be shot', !inside.out && inside.hurt === 0 && inside.hand && inside.shotOnly, inside);
    const hand = await page.evaluate(() => { const b = B.T.boss(), t = B.tower(), was = t.goal; B.fire(b.now.hand.at); const once = t.goal - was; B.run(2.5); B.fire(b.now.hand.at); B.run(3); return { once, goal: t.goal % 30, out: b.now.out }; });
    check('cuckoo: two shots at the hand and it is half past: she has to come out', hand.once > 0 && hand.goal === 0 && hand.out, hand);
    const alone = await page.evaluate(() => { B.run(14); let n = 0; const b = B.T.boss(); while (!b.now.out && n < 70) { B.run(1); n++; } return n; });
    check('cuckoo: the hands get there by themselves too, only slowly', alone > 20 && alone < 70, alone);
    const theft = await page.evaluate(() => { const b = B.T.boss(), t = B.tower(); B.hit(b.unit, 999); B.run(3.2); const at = t.pendulums.map(o => o.bob.x); B.run(1); return { phase: b.fight.index, still: t.pendulums.every((o, i) => !o.on && o.bob.x === at[i]), fitted: t.fitted[1], hurt: B.hit(b.unit, 5), harmless: !t.hits(t.pendulums[0].bob, 4) }; });
    check('cuckoo: she throws a gear away: clock and pendulums stand still, and nothing hurts her', theft.phase === 1 && theft.still && !theft.fitted && theft.hurt === 0 && theft.harmless, theft);
    await shot('wieza-4-trybik', [-60, 190, -330], [-240, 80, 100]);
    const back = await page.evaluate(() => { const b = B.T.boss(), t = B.tower(); B.go(B.LOFT.thrown); const held = b.now.gear.held; B.go(B.LOFT.fit[1]); let n = 0; while (b.fight.index < 2 && n++ < 30) B.run(0.5); B.run(3); return { held, phase: b.fight.index, going: t.pendulums.every(o => o.on), free: b.now.free, twelve: t.minute % 720 }; });
    check('cuckoo: the gear back in its place, it is twelve, and she flies free', back.held && back.phase === 2 && back.going && back.free && back.twelve === 0, back);
    const called = await page.evaluate(() => { const b = B.T.boss(); let n = 0; while ((b.now.calling || b.now.dazed || !b.now.rope.armed) && n++ < 200) B.run(0.1); const tough = B.hit(b.unit, 2); B.go(B.LOFT.bell.ring, 0.05); B.run(0.2); return { tough, calling: b.now.calling, soft: B.hit(b.unit, 2) }; });
    check('cuckoo: hard to hurt in the air; when the bell rings she must call, and is not', called.tough > 0 && called.tough < 10 && called.calling && called.soft === 20, called);
    await shot('wieza-5-wolna', [-330, 470, 330], [60, 420, -60]);
    const dazed = await page.evaluate(() => { const b = B.T.boss(); let n = 0; while (!b.now.dazed && n++ < 900) B.run(0.1); return { sec: n / 10, dazed: b.now.dazed }; });
    check('cuckoo: sooner or later a pendulum hits her', dazed.dazed, dazed);
    const night = await page.evaluate(() => { const b = B.T.boss(); for (let i = 0; i < 6; i++) B.hit(b.unit, 999); B.run(0.2); const home = b.now.home, early = B.T.run.done; B.run(2.6); const asleep = !B.tower().awake; B.run(2); return { home, early, asleep, done: B.T.run.done, left: B.airUnits.length }; });
    check('cuckoo: nobody is blown up: she goes home and back to sleep', night.home && !night.early && night.asleep && night.done && !night.left, night);
    await shot('wieza-6-spi', [-60, 600, 270], [0, 640, 540]);
    await page.context().close();
}

async function windows() {
    const { page, shot } = await open('dust');
    await page.evaluate(() => { B.run(0.5); }); await shot('wieza-7-kurz', [-300, 330, -200], [520, 330, 200]);
    const clean = await page.evaluate(() => { B.T.skip(); const counts = []; for (const [x, z] of [[455, 0], [455, 400], [-455, -400], [-455, 0], [-455, 400]]) { B.go([x, 330, z], 1.4); counts.push(B.T.run.task === 1 ? B.T.stage().count() : 'done'); } return counts; });
    check('dust: flown along, each of the five windows is clear again', clean.join() === '1/5,2/5,3/5,4/5,done', clean);
    await shot('wieza-8-czyste', [-300, 330, -200], [520, 330, 200]);
    await page.context().close();
}

/** What a phone shows: the plane's own touch layout, and the words of the stage beside it. */
async function phone() {
    const { page } = await open('', { ...devices['iPhone 14 landscape'], defaultBrowserType: undefined, locale: 'pl-PL' });
    await page.evaluate(() => { B.run(0.2); window.__release(); }); await wait(2500);
    const seen = await page.evaluate(() => { const r = [...document.querySelectorAll('[id*=touch] button, [class*=touch] button, .tc-btn')].filter(e => e.offsetParent), w = innerWidth, h = innerHeight; return { size: [w, h], text: document.body.innerText.includes('okiennice'), buttons: r.length }; });
    check('phone: the stage speaks Polish on a small screen', seen.text, seen);
    if (shots) await page.screenshot({ path: `${shots}/wieza-9-telefon.png` });
    await page.context().close();
}

async function mission(draw, skill) {
    const { page } = await open(draw), r = await page.evaluate(flyMission, { limit: 600, skill });
    check(`mission${draw && ` with ${draw}`}: the scripted pilot finishes it`, r.done && r.stars >= 1, r);
    await page.context().close();
}

const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(','), parts = { chain, windows, phone, plain: () => mission('', 0.7), dust: () => mission('dust', 1), mice: () => mission('mice', 0.7), candles: () => mission('candles', 0.7) };
for (const [name, part] of Object.entries(parts)) if (!only || only.includes(name)) await part();
check('no errors in the page', !errors.length, errors);
await browser.close(); server.kill();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
