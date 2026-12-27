// What the keys and the mouse do in the Toybox vehicles, with real key presses in a real page. Run with `npm run test:vehicle-controls`; BROWSER_PATH as in browser-probes.mjs.
/* global V, go -- the page's own helpers */
import { chromium } from 'playwright-core';
import { startServer } from '../scripts/serve.mjs';

const site = await startServer(0), only = process.argv[2];
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

async function open(query, start = false) {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    page.on('pageerror', e => check(`${query}: no error`, false, e.message));
    await page.goto(`http://127.0.0.1:${site.address().port}/?${query}${start ? '' : '&autostart'}`);
    await page.waitForFunction(() => document.querySelector('canvas'), null, { timeout: 60000 });
    await page.evaluate(async () => {
        await (await import('/src/game/worldLoad.js')).loadGame(); // (the start menu opens without it)
        window.V = { ...await import('/src/state.js'), ...await import('/src/player/vehicle.js'), ...await import('/src/player/plane.js'), ...await import('/src/core/scene.js'), ...await import('/src/player/vehicles/heli.js') };
        window.look = () => {
            const v = V.vehicle(), e = V.camera.getWorldDirection(new THREE.Vector3()), o = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(0, 0, 1).applyQuaternion(V.plane.quaternion); V.sight(o, d);
            return { hull: Math.atan2(q.x, q.z), eye: Math.atan2(e.x, e.z), gun: v?.turret ?? Math.atan2(d.x, d.z), reach: v?.reach, x: V.plane.position.x, z: V.plane.position.z, held: !!document.pointerLockElement, paused: V.state.isPaused, t: V.state._gameElapsed, ndc: { ...V.state._mouseNDC } };
        };
    });
    if (!start) await page.waitForFunction(() => V.state._gameElapsed > 2, null, { timeout: 60000 }); // the place has been entered
    const look = () => page.evaluate(() => window.look());
    /** Hold a key for so many simulated frames: this machine may draw few of them a second. */
    const hold = async (key, frames = 40) => {
        const a = await look(); if (key) await page.keyboard.down(key);
        await page.waitForFunction(t => V.state._gameElapsed >= t, a.t + frames, { timeout: 60000 });
        const b = await look(); if (key) await page.keyboard.up(key);
        return { a, b, hull: wrap(b.hull - a.hull), gun: wrap(b.gun - a.gun), eye: wrap(b.eye - a.eye), side: (b.x - a.x) * -Math.cos(a.hull) + (b.z - a.z) * Math.sin(a.hull) };
    };
    return { page, look, hold };
}

const tests = {
    async tank() {
        const { page, look, hold } = await open('toybox=rug');
        const left = await hold('ArrowLeft'); check('tank: the left arrow turns the turret left, not the hull', left.gun > 0.4 && Math.abs(left.hull) < 0.02, left);
        const rest = await hold(null, 90); check('tank: and there it stays', Math.abs(rest.gun) < 0.15, rest);
        const eye = await look(); check('tank: the view goes with the turret', Math.abs(wrap(eye.eye - eye.gun)) < 0.15, eye);
        const right = await hold('ArrowRight'); check('tank: the right arrow turns it right', right.gun < -0.4 && Math.abs(right.hull) < 0.02, right);
        const d = await hold('KeyD'); check('tank: D turns the hull right, turret and view with it', d.hull < -0.5 && Math.abs(wrap(d.gun - d.hull)) < 0.2 && d.eye < -0.35, d);
        const up = await hold('ArrowUp', 15); check('tank: the up arrow sends the ring farther', up.b.reach > up.a.reach + 10 && Math.hypot(up.b.x - up.a.x, up.b.z - up.a.z) < 3, [up.a.reach, up.b.reach]);
        const held = await look(); check('tank: the first key holds the mouse', held.held, held);
        const b = await look(); await page.mouse.move(420, 180); await page.mouse.move(520, 180); await hold(null, 30); const c = await look();
        check('tank: the mouse turns the turret still', wrap(c.gun - b.gun) < -0.1, [b.gun, c.gun]);
        await page.evaluate(() => document.exitPointerLock()); await page.waitForTimeout(400);
        check('tank: letting go of the mouse (Esc) pauses', (await look()).paused, await look());
        await page.close();
    },
    async heli() {
        const { page, hold } = await open('toybox=christmas');
        await hold('ArrowUp', 60); // off the ground
        await page.mouse.move(300, 180); await page.mouse.move(420, 180); await hold(null, 20); // the mouse has been touched: it used to change the keys
        const bank = await hold('ArrowRight', 50), roll = await page.evaluate(() => V.vehicle().mesh().rotation.z);
        check('helicopter: the right arrow tilts it and slides it right, the nose stays', bank.side > 12 && Math.abs(bank.hull) < 0.12, bank);
        check('helicopter: one sees it bank', roll > 0.2, roll);
        await hold(null, 60);
        const a = await hold('KeyA', 40); check('helicopter: A turns the nose left, also after the mouse', a.hull > 0.6 && Math.abs(a.side) < 15, a);
        await hold(null, 60);
        await page.keyboard.down('KeyW'); await hold(null, 40); const curve = await hold('ArrowLeft', 40); await page.keyboard.up('KeyW');
        check('helicopter: at speed the arrow flies a curve', curve.hull > 0.12, curve);
        await page.close();
    },
    async boat() {
        const { page, hold } = await open('toybox=lake');
        await page.evaluate(async () => { const { board } = V, b = (await import('/src/player/vehicles/boat.js')).default; board(b); b.place(V.plane.position, 0); });
        const l = await hold('ArrowLeft', 20); check('boat: the arrow turns the cannon', l.gun > 0.2 && Math.abs(l.hull) < 0.05, l);
        await page.close();
    },
    async plane() { // classic flight, from the menu
        const { page, look, hold } = await open('mode=islands&seed=5&flight=classic', true);
        await page.evaluate(() => document.querySelector('#splash-screen')?.remove());
        await page.evaluate(async () => { const s = await import('/src/game/session.js'); window.go = s.startGame; addEventListener('keydown', () => go(), { once: true, capture: true }); });
        await page.keyboard.press('KeyM'); await hold(null, 10);
        const h = await look(); check('plane: the press that starts the game holds the mouse', h.held && !h.paused, h);
        await page.mouse.move(300, 180); await page.mouse.move(600, 180); const m = await look();
        check('plane: the cursor of classic flight goes by movement and stays in its circle', m.ndc.x > 0.2 && Math.hypot(m.ndc.x, m.ndc.y) <= 0.7201, m.ndc);
        await page.close();
    },
};
await Promise.all(Object.entries(tests).filter(([n]) => !only || n === only).map(([n, run]) => run().catch(e => check(`${n} ran to its end`, false, e.message))));
await browser.close(); site.close();
console.log(failures ? `${failures} failure(s)` : 'all passed'); process.exit(failures ? 1 : 0);
