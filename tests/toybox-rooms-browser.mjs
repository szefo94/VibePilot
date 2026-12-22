// Toybox places in files of their own (src/toybox/rooms) in a browser: each is flown from start to finish by the scripted
// pilot, and what one step does to the next is checked by hand — the consequences the missions are built on.
// Run with `npm run test:toybox-rooms`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
//   node tests/toybox-rooms-browser.mjs --shots=DIR   also saves screenshots of the bathroom's stages
/* global B: writable -- the page's own helpers, set by bathroom() */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { flyMission } from './helpers/toyboxPilot.mjs';

const shots = process.argv.find(a => a.startsWith('--shots='))?.slice(8), PORT = 8793, BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

/** A page in the place, its own loop on hold: the test steps the simulation. */
async function open(place, size = { width: 640, height: 400 }) {
    const page = await (await browser.newContext({ viewport: size })).newPage();
    page.on('pageerror', e => errors.push(`${place}: ${e.message}`));
    await page.addInitScript(() => {
        localStorage.setItem('vibepilot_first_flight', '1');
        const raf = window.requestAnimationFrame.bind(window), waiting = [];
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) waiting.push(f); else f(t); });
        window.__release = () => { window.__hold = false; waiting.splice(0).forEach(f => raf(f)); };
    });
    await page.goto(`${BASE}?toybox=${place}&seed=5&autostart`);
    let ready = false;
    for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(() => { window.__hold = true; });
    return page;
}

async function mission(place, stages) {
    const page = await open(place), r = await page.evaluate(flyMission, { limit: 600, skill: 0.7 });
    check(`${place}: the scripted pilot finishes the mission`, r.done && r.stars >= 1 && r.times.length === stages, r);
    const end = await page.evaluate(async () => {
        const { simulate } = await import('/src/game/simulation.js'), { state } = await import('/src/state.js');
        for (let i = 0; i < 300 && !state.isGameOver; i++) simulate(1);
        return { over: state.isGameOver, saved: JSON.parse(localStorage.getItem('vibepilot_toybox')) };
    });
    check(`${place}: results, saved for the menu`, end.over && end.saved[place]?.stars === r.stars, end);
    await page.context().close();
}

/** The bathroom's chain, step by step: what is armour, what is hidden, what kills, before and after each switch. */
async function bathroom() {
    const page = await open('bathroom', shots ? { width: 1280, height: 720 } : undefined);
    await page.evaluate(async () => {
        const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { beginHits }, { airUnits }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'combat/hits.js', 'entities/registry.js'].map(m => import(`/src/${m}`)));
        // The plane is parked high in a corner; a shot is dealt where it is told
        window.B = { T, state, plane, airUnits, park: [-420, 480, -420],
            run(sec) { for (let i = 0; i < sec * 60; i++) { plane.position.set(...B.park); state.planeHP = 100; simulate(1); } },
            hit(u, n, weapon = 'bullet') { const was = u.hp, h = beginHits(weapon); h.damage(u, n); h.finish(); return was - u.hp; },
            async shoot(at) { const { bullets } = await import('/src/entities/registry.js'); bullets.push(Object.assign(new THREE.Object3D(), { life: 5, velocity: new THREE.Vector3(), userData: {} })); bullets.at(-1).position.copy(at); T.stage().step(1); bullets.pop(); } };
    });
    const shot = async (name, from, to) => { if (!shots) return; const data = await page.evaluate(async ([from, to]) => {
        const { renderer, scene, camera } = await import('/src/core/scene.js'), { drawParticles } = await import('/src/effects/particles.js');
        camera.position.set(from[0], from[1] - 50, from[2]); camera.lookAt(to[0], to[1] - 50, to[2]); drawParticles(); scene.updateMatrixWorld(true); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.9); }, [from, to]);
        (await import('node:fs')).writeFileSync(`${shots}/${name}.jpg`, Buffer.from(data.split(',')[1], 'base64')); };

    const dry = await page.evaluate(() => { B.run(1); const r = B.T.run.room; return { level: r.bath.level, hurt: r.fleet.map(u => B.hit(u, 1)), wet: r.bath.wet({ x: 0, y: 0, z: 355 }) }; });
    check('bathroom: the tub is dry, and a boat turned over takes no harm', dry.level === 40 && dry.hurt.every(h => h === 0) && !dry.wet, dry);
    await shot('bathroom-1-dry', [330, 420, 30], [-60, 60, 400]);
    const half = await page.evaluate(async () => { const t = B.T.units()[0].group.position; await B.shoot(t); B.run(6); return { taps: B.T.run.room.bath.taps, level: Math.round(B.T.run.room.bath.level), task: B.T.run.task }; });
    check('bathroom: one tap fills half the tub and the stage goes on', half.taps.filter(Boolean).length === 1 && half.level === 112 && half.task === 0, half);
    const full = await page.evaluate(async () => { const t = B.T.units().find(u => u.hp > 0).group.position; await B.shoot(t); B.run(4); const task = B.T.run.task; B.run(11); const r = B.T.run.room; return { task, foam: r.fleet.map(u => u.foam()), hurt: r.fleet.map(u => B.hit(u, 1)) }; });
    check('bathroom: both taps float the fleet, and its foam swallows bullets', full.task === 1 && full.foam.every(f => f > 0.9) && full.hurt.every(h => h === 0), full);
    await shot('bathroom-2-foam', [330, 420, 30], [-60, 150, 400]);
    const blast = await page.evaluate(() => { const u = B.T.run.room.fleet[0]; return { first: B.hit(u, 10, 'missile'), foam: u.foam(), then: B.hit(u, 1) }; });
    check('bathroom: a missile blows the foam off a boat', blast.first > 0 && blast.foam === 0 && blast.then > 0, blast);
    const rinsed = await page.evaluate(async () => { const { bath, fleet } = B.T.run.room; B.run(0.1); await B.shoot(B.T.units().at(-1).group.position); const on = bath.rinsing; B.run(3); const bare = fleet.every(u => u.foam() === 0); const hurt = fleet.map(u => B.hit(u, 1) > 0); B.run(16); return { on, bare, hurt, back: Math.min(...fleet.filter(u => u.hp > 0).map(u => u.foam())) }; });
    check('bathroom: the shower bares them all, and the foam comes back', rinsed.on && rinsed.bare && rinsed.hurt.every(Boolean) && rinsed.back > 0.5, rinsed);
    const drowned = await page.evaluate(async () => { const { simulate } = await import('/src/game/simulation.js'); B.state._graceTimer = 0; const n = B.T.run.crashes; B.plane.position.set(-420 + 60, 100, 250); simulate(1); const down = B.state._playerDown; B.run(3); return { down, n, now: B.T.run.crashes }; });
    check('bathroom: the water is deadly', drowned.down && drowned.now === drowned.n + 1, drowned);
    const duck = await page.evaluate(() => { B.T.skip(); B.run(5); const b = B.T.boss(); return { phase: b.fight.index, body: B.hit(b.body, 50), valve: B.hit(b.unit, 50), gun: B.hit(b.guns[0].unit, 5) }; });
    check('bathroom: rubber throws every shot back, her guns do not', duck.phase === 0 && duck.body === 0 && duck.valve === 0 && duck.gun === 50, duck);
    await shot('bathroom-3-duck', [-100, 330, 60], [60, 200, 400]);
    const plug = await page.evaluate(async () => {
        const b = B.T.boss(); for (const g of b.guns) B.hit(g.unit, 999); B.run(0.5); const before = { phase: b.fight.index, trigger: !!b.trigger(), valve: B.hit(b.unit, 50) };
        const { bullets } = await import('/src/entities/registry.js'); const s = Object.assign(new THREE.Object3D(), { life: 5, velocity: new THREE.Vector3(), userData: {} }); s.position.copy(b.trigger().at); bullets.push(s); b.tick(1); bullets.splice(bullets.indexOf(s), 1);
        B.run(2.5); const mid = B.T.run.room.bath.level; return { ...before, pulled: B.T.run.room.bath.pulled, mid };
    });
    check('bathroom: disarmed she still cannot be hurt; the plug drains the tub', plug.phase === 1 && plug.trigger && plug.valve === 0 && plug.pulled && plug.mid < 160, plug);
    await shot('bathroom-4-drain', [330, 480, 60], [200, 80, 370]);
    const valve = await page.evaluate(() => { B.run(7); const b = B.T.boss(), r = { phase: b.fight.index, wet: B.T.run.room.bath.wet({ x: 0, y: 5, z: 355 }), open: 0, shut: 0 }; for (let i = 0; i < 20; i++) { B.run(0.5); if (B.hit(b.unit, 0.1) > 0) r.open++; else r.shut++; } return r; });
    check('bathroom: aground her valve is open, and now and then under her; the dry tub can be flown into', valve.phase === 2 && !valve.wet && valve.open > 8 && valve.shut > 2, valve);
    await page.evaluate(() => { for (let i = 0; i < 40 && !(B.hit(B.T.boss().unit, 0.01) > 0); i++) B.run(0.25); });
    await shot('bathroom-5-valve', [250, 420, 110], [200, 110, 360]);
    const over = await page.evaluate(() => { for (let i = 0; i < 40 && B.T.boss().unit.hp > 0; i++) { B.hit(B.T.boss().unit, 999); B.run(0.25); } const flying = !B.T.run.done; B.run(4); return { flying, done: B.T.run.done, left: B.airUnits.length }; });
    check('bathroom: she whistles off before the mission ends, and nobody is left', over.flying && over.done && over.left === 0, over);
    await page.context().close();
}

const guard = (name, job) => job.catch(e => check(name, false, String(e.message ?? e).slice(0, 500)));
await Promise.all([guard('bathroom mission', mission('bathroom', 3)), guard('bathroom chain', bathroom())]);
check('no page errors', !errors.length, errors.length ? errors.slice(0, 5) : undefined);
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
