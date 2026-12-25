// A beast that is ridden (src/player/mount.js) in a browser, on the siege of Whitebell's wyvern: its weight, its speeds, the hover, the
// claws, a place's wind, a phone's stick, and its weapons' own names. `npm run test:mount`; BROWSER_PATH as in browser-probes.mjs.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const PORT = 8794, BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const page = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage();
page.on('pageerror', e => check('no page error', false, e.message));
await page.addInitScript(() => { const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); });
await page.goto(`${BASE}?toybox=whitebell&seed=5&autostart`);
for (let i = 0; i < 150; i++, await wait(200)) if (await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false)) break;

const r = await page.evaluate(async () => {
    window.__hold = true;
    const [{ updatePhysics }, { state }, { plane }, { keys, _gpAxes }, { setWind }, { wings }, { aimAt }, { sight }, { groundLevel }, { throttleTop, toggleArcade, mounted }, { autoThrottle }] = await Promise.all(
        ['player/flight.js', 'state.js', 'player/plane.js', 'input.js', 'player/mount.js', 'player/mountState.js', 'player/arcade.js', 'player/vehicle.js', 'config.js', 'player/flightMode.js', 'controls/assist.js'].map(m => import(`/src/${m}`)));
    const V = THREE.Vector3, deg = a => Math.round(a * 1800 / Math.PI) / 10, HOME = new V(-300, groundLevel + 350, 600);
    const pose = () => { const e = new THREE.Euler().setFromQuaternion(plane.quaternion, 'YXZ'); return { heading: deg(e.y), rise: deg(-e.x), lean: deg(e.z) }; };
    const start = (at = HOME) => { for (const k in keys) keys[k] = false; _gpAxes.roll = _gpAxes.pitch = 0; state.planeHP = 100; plane.position.set(0, 9999, 0); updatePhysics(1); plane.position.copy(at); plane.quaternion.setFromAxisAngle(new V(0, 1, 0), Math.PI); state.speed = 0.7; state.pitchRate = state.rollRate = state.yawRate = 0; plane.updateMatrixWorld(true); updatePhysics(1); };
    // (pinned to one spot unless `free`: only attitude, speed and what it sinks are of interest)
    const step = (n, each, free = false) => { let sunk = 0; for (let i = 0; i < n; i++) { each?.(i); const p = plane.position.clone(); updatePhysics(1); sunk += p.y - plane.position.y; if (!free) plane.position.copy(p); } return sunk; };
    const off = (a, b) => Math.abs(Math.atan2(Math.sin((a - b) / 57.2958), Math.cos((a - b) / 57.2958)) * 57.2958), out = { mounted: mounted() };
    start(); step(600); out.glide = state.speed; keys.throttleUp = true; step(300); out.beat = state.speed; out.wide = wings.wide;
    start(); keys.pitchDown = true; step(300); out.dive = state.speed; start(); keys.pitchUp = true; step(90); out.climb = [state.speed, pose().rise]; step(600); out.steepest = pose().rise;
    start(); keys.throttleDown = true; step(60); out.first = step(120); step(180); out.tired = step(120); out.hover = state.speed;
    start(); keys.rollRight = true; step(10); out.at10 = off(pose().heading, 180); step(50); out.at60 = off(pose().heading, 180); step(240); out.lean = pose().lean; keys.rollRight = false; step(120); out.level = pose().lean;
    start(); keys.yawLeft = true; step(120); out.flat = pose();
    // The head goes where the mouse points before the body does
    const want = new V(Math.sin(Math.PI - 0.4), 0, Math.cos(Math.PI - 0.4)), o = new V(), d = new V(); start(); step(12, () => aimAt(want)); sight(o, d); out.head = deg(d.angleTo(want)); out.body = deg(new V(0, 0, 1).applyQuaternion(plane.quaternion).angleTo(want)); step(400, () => aimAt(want)); out.settled = deg(new V(0, 0, 1).applyQuaternion(plane.quaternion).angleTo(want));
    // A place's wind carries it and changes nothing else
    start(); setWind((p, w) => w.set(1, 0, 0)); const x = plane.position.x; step(60, null, true); out.wind = [plane.position.x - x, state.speed]; setWind(null);
    // Along the ground at a shallow angle, and head-on into it
    const low = (rise, speed) => { start(new V(-300, groundLevel + 12, 600)); plane.quaternion.setFromEuler(new THREE.Euler(-rise, Math.PI, 0, 'YXZ')); state.speed = speed; state._graceTimer = 0; let least = 100; for (let i = 0; i < 60 && !state._playerDown; i++) { updatePhysics(1); least = Math.min(least, state.planeHP); } const down = !!state._playerDown; return { down, hp: least, y: plane.position.y - groundLevel }; };
    out.brush = low(-0.35, 0.8);
    start(); _gpAxes.roll = 0.5; step(120); out.stick = pose().lean; _gpAxes.roll = 0; const t = autoThrottle(1.2, throttleTop()); out.auto = [t.up, t.down];
    const { pullTrigger } = await import('/src/combat/weapons.js'), { bullets } = await import('/src/entities/registry.js'); start(); state.shootCooldown = 0; state.gunAmmo = state.gunMaxAmmo; for (let i = 0; i < 290; i++) pullTrigger(1, true);
    out.shots = { n: bullets.length, damage: bullets[0]?.userData.damage, heavy: bullets[0]?.userData.heavy }; for (const b of bullets.splice(0)) b.removeFromParent();
    toggleArcade(); start(); step(300); out.either = state.speed; toggleArcade();
    out.names = Object.fromEntries(['gun', 'bomb', 'missile', 'flare'].map(w => [w, document.getElementById(`${w}-bar`).closest('.ammo-row').querySelector('.ammo-label').textContent]));
    out.crash = low(-1.1, 1.3); return out;
});
const about = (v, want, by = 0.06) => Math.abs(v - want) < by;
check('hands off it glides, W beats harder, a dive is the fastest', r.mounted && about(r.glide, 0.7) && about(r.beat, 1) && about(r.dive, 1.4) && r.wide > 0.8, [r.glide, r.beat, r.dive]);
check('a climb costs speed, and there are no loops', r.climb[0] < 0.6 && r.climb[1] > 30 && r.steepest < 56, [r.climb, r.steepest]);
check('S: a hover that holds for a while, and then sinks', about(r.hover, 0.15, 0.03) && r.first < 8 && r.tired > 20, [r.hover, r.first, r.tired]);
check('it leans first and turns after, and rights itself', r.at10 < 2 && r.at60 > 15 && about(r.lean, 63, 3) && Math.abs(r.level) < 6, [r.at10, r.at60, r.lean, r.level]);
check('A / D: a flatter turn than the arrows', r.flat.lean < -20 && r.flat.lean > -40, r.flat);
check('the head is on the target before the body is, and the body gets there', r.head < 3 && r.body > 12 && r.settled < 2, [r.head, r.body, r.settled]);
check('wind carries it and leaves its own speed alone', about(r.wind[0], 60, 6) && about(r.wind[1], 0.7), r.wind);
check('a brush with the ground is pushed off, at a cost', !r.brush.down && r.brush.hp < 100 && r.brush.hp > 60 && r.brush.y > 4, r.brush);
check('head-on into it is a crash', r.crash.down, r.crash);
check('a stick half way over leans it half way, and no automatic throttle brakes it', about(r.stick, 31.5, 3) && r.auto.join() === '0,0', [r.stick, r.auto]);
check('the arcade / classic setting changes nothing', about(r.either, 0.7), r.either);
check('one shot a second, and two of them for a common enemy of 60', r.shots.n === 5 && r.shots.damage === 3 && r.shots.heavy === 8, r.shots);
check('its weapons go by their own names', Object.values(r.names).join() === 'ACID,BOULDER,SPEAR,SHRIEK', r.names);
await browser.close(); server.kill();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
