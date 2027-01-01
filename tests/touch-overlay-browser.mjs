// The phone overlay (src/ui/touch.js) with real fingers in a real page: every craft is driven with it. Run with `npm run test:touch`
// (one part: `npm run test:touch -- tank`); BROWSER_PATH as in browser-probes.mjs. SHOTS=folder keeps a picture of each craft.
/* global V -- the page's own helpers */
import { chromium } from 'playwright-core';
import { startServer } from '../scripts/serve.mjs';

const site = await startServer(0), only = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const INSETS = { left: 47, right: 47, bottom: 21, top: 0 }; // an iPhone with a notch, held sideways, in Safari with its bar

async function open(query, { width = 844, height = 340, insets = INSETS } = {}) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, locale: 'pl-PL' }), page = await context.newPage(), cdp = await context.newCDPSession(page);
    page.on('pageerror', e => check(`${query}: no error`, false, e.message));
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
    await page.goto(`http://127.0.0.1:${site.address().port}/?${query}&autostart&invulnerable`);
    await page.waitForFunction(() => document.querySelector('#touch-controls'), null, { timeout: 60000 });
    await page.evaluate(async () => {
        window.V = { ...await import('/src/state.js'), ...await import('/src/player/vehicle.js'), ...await import('/src/player/plane.js'), ...await import('/src/ui/touch.js'), ...await import('/src/entities/registry.js') };
    });
    await page.waitForFunction(() => V.state._gameElapsed > 2, null, { timeout: 60000 });
    const fingers = new Map();
    const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers].map(([id, [x, y]]) => ({ id, x, y })) });
    const t = {
        page, close: () => context.close(),
        down: (id, x, y) => { fingers.set(id, [x, y]); return send('touchStart'); },
        async move(id, x, y) { const [a, b] = fingers.get(id); for (let i = 1; i <= 4; i++) { fingers.set(id, [a + (x - a) * i / 4, b + (y - b) * i / 4]); await send('touchMove'); } },
        up: id => { fingers.delete(id); return send('touchEnd'); },
        async allUp() { fingers.clear(); await send('touchEnd'); },
        middle: sel => page.evaluate(s => { const r = document.querySelector(`#touch-controls ${s}`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; }, sel),
        frames: n => page.evaluate(() => V.state._gameElapsed).then(from => page.waitForFunction(at => V.state._gameElapsed >= at, from + n, { timeout: 60000 })),
        look: () => page.evaluate(() => {
            const v = V.vehicle(), o = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(0, 0, 1).applyQuaternion(V.plane.quaternion), p = V.plane.position; V.sight(o, d);
            return { id: v?.id ?? 'plane', hull: Math.atan2(q.x, q.z), gun: v?.turret ?? Math.atan2(d.x, d.z), reach: v?.reach, snapped: v?.snapped, x: p.x, y: p.y, z: p.z, speed: V.state.speed, rounds: V.state.gunAmmo, axes: { ...V.touchAxes }, drive: { ...V.touchDrive } };
        }),
        /** What happens in n frames → before, after, and the way made ahead and to the right of where it pointed. */
        async over(n) { const a = await t.look(); await t.frames(n); const b = await t.look(), dx = b.x - a.x, dz = b.z - a.z; return { a, b, turned: wrap(b.hull - a.hull), ahead: dx * Math.sin(a.hull) + dz * Math.cos(a.hull), right: dz * Math.sin(a.hull) - dx * Math.cos(a.hull), up: b.y - a.y }; },
    };
    return t;
}
/** Everything on the overlay and round it: on screen, clear of the notch and of each other. */
async function tidy(t, name, insets = INSETS) {
    await t.page.evaluate(async () => (await import('/src/core/settings.js')).setSetting('fullHud', true)); // every panel there is
    await t.page.click('#first-flight-hint button', { timeout: 1500 }).catch(() => {});
    if (process.env.SHOTS) await t.page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
    const bad = await t.page.evaluate(insets => {
        const box = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width && s.display !== 'none' && s.visibility !== 'hidden' ? r : null; };
        const round = e => e.matches('.tc-wheel, .tc-weapons button'), all = [...document.querySelectorAll('.tc-wheel, .tc-weapons button, .tc-lever, .tc-system button, #minimap-container, #toybox-hud, #player-stats, #objective, #boss-frame, #rival-panel')].map(e => [e, box(e)]).filter(([, r]) => r), out = [];
        const say = e => e.id || e.dataset.tap || e.dataset.hold || e.dataset.activate || e.className;
        for (const [i, [e, r]] of all.entries()) {
            if (r.left < insets.left - 1 || r.right > innerWidth - insets.right + 1 || r.bottom > innerHeight - insets.bottom + 1 || r.top < 0) out.push(`${say(e)} off`);
            const name = e.querySelector('.tc-name'); if (name && name.scrollWidth > r.width) out.push(`${say(e)} text`);
            for (const [f, q] of all.slice(i + 1)) {
                if (Math.min(r.right, q.right) - Math.max(r.left, q.left) <= 2 || Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) <= 2) continue;
                if (round(e) && round(f) && Math.hypot(r.x + r.width / 2 - q.x - q.width / 2, r.y + r.height / 2 - q.y - q.height / 2) >= (r.width + q.width) / 2) continue;
                if (e.matches('.tc-lever') !== f.matches('.tc-lever') && Math.min(r.right, q.right) - Math.max(r.left, q.left) <= 2) continue;
                out.push(`${say(e)} × ${say(f)}`);
            }
        }
        return out;
    }, insets);
    check(`${name}: nothing covers anything, nothing under the notch`, !bad.length, bad);
}
const LEFT = [150, 230]; // where the left thumb lands: not the middle of the stick

const tests = {
    async plane() {
        const t = await open('toybox=playground&seed=5'); await tidy(t, 'plane');
        const home = await t.middle('.tc-left');
        await t.down(1, ...LEFT); const at = await t.middle('.tc-left'), rest = (await t.over(1)).b.axes;
        check('plane: the stick comes to the thumb, at rest', Math.hypot(at[0] - LEFT[0], at[1] - LEFT[1]) < 1.5 && rest.pitch === 0 && rest.roll === 0, [home, at, rest]);
        await t.move(1, LEFT[0] + 120, LEFT[1]); await t.move(1, LEFT[0] + 60, LEFT[1]); await t.frames(1);
        const back = (await t.look()).axes; check('plane: dragged too far it follows, so turning back works at once', back.roll < 0.05, back);
        const [gx, gy] = await t.middle('.tc-gun'), [bx, by] = await t.middle('.tc-boost'), [kx, ky] = await t.middle('.tc-brake');
        await t.down(2, gx, gy); await t.frames(2); const gun = await t.look();
        await t.move(2, bx, by); await t.frames(2); const both = await t.look();
        await t.move(2, kx, ky); await t.frames(2); const slow = await t.look();
        check('plane: a thumb slides from the gun on to boost and brake, and the gun goes on', gun.axes.shoot && both.axes.shoot && both.axes.throttleUp === 1 && slow.axes.shoot && slow.axes.throttleDown === 1 && slow.axes.throttleUp === 0, [gun.axes, both.axes, slow.axes]);
        await t.allUp(); await t.frames(2); const off = await t.look(), rested = await t.middle('.tc-left');
        check('plane: let go, all is at rest and the stick is home', !off.axes.shoot && off.axes.roll === 0 && Math.hypot(rested[0] - home[0], rested[1] - home[1]) < 1, off.axes);
        const rounds = await t.page.evaluate(() => { V.state.missileAmmo = 0; V.state.missileReloadTimer = 300; return document.querySelector('[data-tap="missile"] .tc-rounds').textContent; });
        await t.frames(2); const empty = await t.page.evaluate(() => { const b = document.querySelector('[data-tap="missile"]'); return [b.hasAttribute('data-empty'), b.querySelector('.tc-rounds').textContent]; });
        check('plane: a button shows its rounds, and its reload when empty', rounds === '3' && empty[0] && Number(empty[1]) >= 4, [rounds, empty]);
        await t.close();
    },
    async islands() { const t = await open('mode=islands&seed=5'); await tidy(t, 'islands'); await t.close(); },
    async small() { // the smallest iPhone there is, sideways in Safari
        const none = { left: 0, right: 0, bottom: 0, top: 0 };
        for (const [place, name] of [['playground', 'small plane'], ['christmas', 'small heli'], ['deep', 'small sub']]) { const t = await open(`toybox=${place}`, { width: 667, height: 331, insets: none }); await tidy(t, name, none); await t.close(); }
    },
    async train() { // gas and brake on the left, one button for the points, one for the whistle
        const t = await open('toybox=railway&seed=5'); await tidy(t, 'train'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/train.js') }; });
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(50); const go = await t.page.evaluate(() => V.rig.v); check('train: the left stick up is the gas', go > 1, go); await t.move(1, LEFT[0], LEFT[1] + 50); await t.frames(120); const back = await t.page.evaluate(() => V.rig.v); check('train: down brakes, and then backs up', back < -0.5, back); await t.allUp();
        const set = () => t.page.evaluate(() => { V.rig.put('m5', 20); V.rig.v = 2; return V.rig.net.points.F1.set; }), was = await set(); await t.frames(2); const [x, y] = await t.middle('.tc-gun'); await t.down(2, x, y); await t.frames(3); await t.allUp(); await t.frames(2); const now = await t.page.evaluate(() => V.rig.net.points.F1.set); check('train: the big button throws the points', was === 0 && now === 1, [was, now]);
        const [wx, wy] = await t.middle('[data-tap="missile"]'); await t.page.evaluate(() => { window.calls = 0; V.rig.onWhistle = () => { window.calls++; }; }); await t.down(3, wx, wy); await t.frames(3); await t.allUp(); const calls = await t.page.evaluate(() => window.calls); check('train: the small one whistles', calls >= 1, calls);
        const over = await t.page.evaluate(() => { const c = document.getElementById('rail-plan').getBoundingClientRect(); return [...document.querySelectorAll('#touch-controls button, #touch-controls [data-hold], #touch-controls [data-tap]')].filter(b => { const r = b.getBoundingClientRect(); return r.width && r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top; }).map(b => b.className || b.id); }); check('train: no button lies on the plan of the line', !over.length, over);
    },
    async plough() { // drive on the left; the big button is the blade, a drag on the right sets it
        const t = await open('toybox=snow&seed=5'); await tidy(t, 'plough'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/plough.js') }; });
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(50); const go = await t.page.evaluate(() => V.rig.t.v); check('plough: the left stick up drives ahead', go > 0.6, go); await t.allUp();
        const [x, y] = await t.middle('.tc-gun'), was = await t.page.evaluate(() => V.rig.down); await t.down(2, x, y); await t.frames(3); await t.allUp(); await t.frames(2); const now = await t.page.evaluate(() => V.rig.down); check('plough: the big button lowers the blade, or raises it', was !== now, [was, now]);
        await t.page.evaluate(() => { V.rig.side = 1; }); await t.frames(1); await t.down(2, 560, 150); await t.move(2, 400, 150); await t.frames(10); const side = await t.page.evaluate(() => V.rig.side); await t.allUp(); check('plough: a drag to the left on the right half sets the blade to the left', side < -0.5, side);
        const [hx, hy] = await t.middle('[data-tap="missile"]'); await t.page.evaluate(() => { window.calls = 0; V.rig.onHorn = () => { window.calls++; }; }); await t.down(3, hx, hy); await t.frames(3); await t.allUp(); const calls = await t.page.evaluate(() => window.calls); check('plough: the small one is the horn', calls >= 1, calls);
    },
    async excavator() { // drive on the left; the big button is the bucket, a drag on the right moves it
        const t = await open('toybox=fossil&seed=5'); await tidy(t, 'excavator'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/excavator.js') }; });
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(50); const go = await t.page.evaluate(() => V.rig.t.v); check('excavator: the left stick up drives ahead', go > 0.6, go); await t.allUp();
        const cab = () => t.page.evaluate(() => [V.rig.cab, V.rig.reach]), was = await cab(); await t.down(2, 560, 200); await t.move(2, 480, 170); await t.frames(10); const now = await cab(); await t.allUp(); check('excavator: a drag to the left on the right half turns the cab to the left, and up puts the bucket out', now[0] > was[0] + 0.15 && now[1] > was[1] + 3, [was, now]);
        const [x, y] = await t.middle('.tc-gun'); await t.down(2, x, y); await t.frames(3); await t.allUp(); await t.frames(45); const load = await t.page.evaluate(() => V.rig.load); check('excavator: the big button digs', load > 0.3, load);
        const [hx, hy] = await t.middle('[data-tap="missile"]'); await t.page.evaluate(() => { window.calls = 0; V.rig.onHorn = () => { window.calls++; }; }); await t.down(3, hx, hy); await t.frames(3); await t.allUp(); const calls = await t.page.evaluate(() => window.calls); check('excavator: the small one is the horn', calls >= 1, calls);
    },
    async squad() { // march on the left; the big button throws, the small ones send the squad and put the shields up; a drag on the right moves the ring
        const t = await open('toybox=birthday&seed=5'); await tidy(t, 'squad'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/squad.js') }; });
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(50); const go = await t.page.evaluate(() => V.rig.t.v); check('squad: the left stick up marches ahead', go > 0.6, go); await t.allUp();
        const aim = () => t.page.evaluate(() => [V.rig.cab, V.rig.reach]), was = await aim(); await t.down(2, 560, 200); await t.move(2, 480, 170); await t.frames(20); const now = await aim(); await t.allUp(); check('squad: a drag to the left on the right half moves the ring to the left, and up moves it farther', now[0] > was[0] + 0.1 && now[1] > was[1] + 2, [was, now]);
        const [x, y] = await t.middle('.tc-gun'); await t.down(2, x, y); await t.frames(6); await t.allUp(); const thrown = await t.page.evaluate(() => V.rig.thrown); check('squad: the big button throws', thrown === 1, thrown);
        const tap = async what => { const [a, b] = await t.middle(`[data-tap="${what}"]`); await t.down(3, a, b); await t.frames(3); await t.allUp(); await t.frames(2); return t.page.evaluate(() => [V.rig.sent, V.rig.shield > 0]); }; const sent = await tap('missile'), shield = await tap('flare'); check('squad: one small one sends the squad, the other puts the shields up', sent[0] === true && shield[1] === true, [sent, shield]);
    },
    async crane() { // drive on the left; the big button is the magnet, one press for on and one for off; a drag on the right turns the boom and winds the rope
        const t = await open('toybox=scrap&seed=5'); await tidy(t, 'crane'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/crane.js') }; });
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(50); const go = await t.page.evaluate(() => V.rig.t.v); check('crane: the left stick up drives ahead', go > 0.6, go); await t.allUp();
        const boom = () => t.page.evaluate(() => [V.rig.cab, V.rig.rope]), was = await boom(); await t.down(2, 560, 200); await t.move(2, 480, 170); await t.frames(20); const now = await boom(); await t.allUp(); check('crane: a drag to the left on the right half turns the boom to the left, and up winds the rope in', now[0] > was[0] + 0.1 && now[1] < was[1] - 2, [was, now]);
        const [x, y] = await t.middle('.tc-gun'), on = () => t.page.evaluate(() => V.rig.on), press = async () => { await t.down(2, x, y); await t.frames(12); await t.allUp(); await t.frames(4); return on(); }; const first = await press(), second = await press(); check('crane: the big button switches the magnet on, and off again', first === true && second === false, [first, second]);
        const [hx, hy] = await t.middle('[data-tap="missile"]'); const horn = await t.page.evaluate(() => { window.honked = 0; V.rig.onHorn = () => { window.honked++; return true; }; return !!V.rig.onHorn; }); await t.down(3, hx, hy); await t.frames(3); await t.allUp(); const honked = await t.page.evaluate(() => window.honked); check('crane: the small one is the horn', horn && honked === 1, honked);
    },
    async roller() { // drive on the left; the big button strews flour for as long as it is held, the small one puts his full weight on
        const t = await open('toybox=pastry&seed=5'); await tidy(t, 'roller'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/roller.js') }; });
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(50); const go = await t.page.evaluate(() => V.rig.t.v); check('roller: the left stick up drives ahead', go > 0.6, go); await t.allUp();
        const [x, y] = await t.middle('.tc-gun'); await t.down(2, x, y); await t.frames(60); await t.allUp(); const left = await t.page.evaluate(() => V.rig.flour); check('roller: the big button strews flour for as long as it is held', left < 0.95 && left > 0.5, left);
        const [hx, hy] = await t.middle('[data-tap="missile"]'); await t.down(3, hx, hy); await t.frames(3); await t.allUp(); const on = await t.page.evaluate(() => V.rig.heavy); check('roller: the small one puts his full weight on', on === true, on);
    },
    async hovercraft() { // drive on the left; the big button blows for as long as it is held; the right stick slips sideways, the small one is the turbo
        const t = await open('toybox=pond&seed=5'); await tidy(t, 'hovercraft'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/hovercraft.js') }; (await import('/src/toybox/index.js'))._toyboxDebug.run.room.site.fish.prowls = false; }); // (a bump from below would turn him)
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(50); const go = await t.page.evaluate(() => V.rig.t.v); check('hovercraft: the left stick up drives ahead', go > 0.6, go); await t.allUp(); await t.page.evaluate(() => V.pufek.place({ x: 0, z: -300 }, 0));
        const [x, y] = await t.middle('.tc-gun'), blows = () => t.page.evaluate(() => !!V.rig.jet); await t.down(2, x, y); await t.frames(30); const on = await blows(); await t.allUp(); await t.frames(3); const off = await blows(); check('hovercraft: the big button blows for as long as it is held', on === true && off === false, [on, off]);
        await t.page.evaluate(() => V.pufek.place({ x: 0, z: -300 }, 0)); const [sx, sy] = await t.middle('.tc-right'); await t.down(3, sx, sy); await t.move(3, sx + 45, sy); await t.frames(40); const side = await t.page.evaluate(() => [V.rig.t.x, V.rig.t.heading]); await t.allUp(); check('hovercraft: the right stick slips sideways, without turning', side[0] < -8 && Math.abs(side[1]) < 0.05, side);
    },
    async bintruck() { // drive on the left; the big button shoots the next cube, the small one brings another to the front; a drag on the right turns the launcher and sends it farther
        const t = await open('toybox=yard&seed=5'); await tidy(t, 'bintruck'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/bintruck.js'), ...await import('/src/sim/cubes.js') }; for (const k of ['paper', 'metal', 'paper']) V.put(V.rig.rack, k); });
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(50); const go = await t.page.evaluate(() => V.rig.t.v); check('bintruck: the left stick up drives ahead', go > 0.6, go); await t.allUp();
        const aim = () => t.page.evaluate(() => [V.rig.cab, V.rig.reach]), was = await aim(); await t.down(2, 560, 200); await t.move(2, 480, 170); await t.frames(10); const now = await aim(); await t.allUp(); check('bintruck: a drag to the left on the right half turns the launcher to the left, and up sends the cube farther', now[0] > was[0] + 0.15 && now[1] > was[1] + 3, [was, now]);
        const list = () => t.page.evaluate(() => [...V.rig.rack.list]), [hx, hy] = await t.middle('[data-tap="missile"]'); await t.down(3, hx, hy); await t.frames(3); await t.allUp(); const swapped = await list(); check('bintruck: the small one brings another cube to the front', swapped.length === 3 && swapped.at(-1) === 'metal', swapped);
        const [x, y] = await t.middle('.tc-gun'); await t.down(2, x, y); await t.frames(12); await t.allUp(); const left = await list(); check('bintruck: one press of the big button, one cube', left.length === 2 && !left.includes('metal'), left);
    },
    async wrecker() { // drive on the left; the big button, held, pulls the ball back, the small one drops it; a drag on the right turns the boom and winds the rope
        const t = await open('toybox=blocks&seed=5'); await tidy(t, 'wrecker'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/wrecker.js') }; });
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(50); const go = await t.page.evaluate(() => V.rig.t.v); check('wrecker: the left stick up drives ahead', go > 0.6, go); await t.allUp();
        const aim = () => t.page.evaluate(() => [V.rig.cab, V.rig.rope]), was = await aim(); await t.down(2, 560, 200); await t.move(2, 480, 170); await t.frames(20); const now = await aim(); await t.allUp(); check('wrecker: a drag to the left on the right half turns the boom to the left, and up winds the ball up', now[0] > was[0] + 0.1 && now[1] < was[1] - 3, [was, now]);
        const [x, y] = await t.middle('.tc-gun'); await t.down(2, x, y); await t.frames(60); const back = await t.page.evaluate(() => V.rig.pull); await t.allUp(); await t.frames(3); const free = await t.page.evaluate(() => V.rig.pull); check('wrecker: the big button pulls the ball back while it is held, and lets it go', back > 0.9 && free === 0, [back, free]);
        const [hx, hy] = await t.middle('[data-tap="missile"]'); await t.down(3, hx, hy); await t.frames(3); await t.allUp(); const drop = await t.page.evaluate(() => V.rig.drop); check('wrecker: the small one drops it', drop >= 0, drop);
    },
    async firetruck() { // drive on the left; the big button is the water, held; a drag on the right moves it
        const t = await open('toybox=camp&seed=5'); await tidy(t, 'firetruck'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/firetruck.js') }; });
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(50); const go = await t.page.evaluate(() => V.rig.t.v); check('firetruck: the left stick up drives ahead', go > 0.6, go); await t.allUp();
        const cab = () => t.page.evaluate(() => [V.rig.cab, V.rig.reach]), was = await cab(); await t.down(2, 560, 200); await t.move(2, 480, 170); await t.frames(10); const now = await cab(); await t.allUp(); check('firetruck: a drag to the left on the right half turns the cannon to the left, and up sends the water farther', now[0] > was[0] + 0.15 && now[1] > was[1] + 3, [was, now]);
        await t.page.evaluate(() => { V.rig.water = 1; }); const [x, y] = await t.middle('.tc-gun'); await t.down(2, x, y); await t.frames(60); await t.allUp(); const left = await t.page.evaluate(() => V.rig.water); check('firetruck: the big button pours for as long as it is held', left < 0.97 && left > 0.5, left);
        const [hx, hy] = await t.middle('[data-tap="missile"]'); await t.down(3, hx, hy); await t.frames(3); await t.allUp(); const up = await t.page.evaluate(() => V.rig.up); check('firetruck: the small one raises the ladder', up === true, up);
    },
    async ballista() { // drive on the left, a drag on the right turns the bow; BOLT, TAR and CARNYX on the right
        const t = await open('toybox=hillfort&seed=5'); await tidy(t, 'ballista'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/ballista.js') }; });
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(50); const go = await t.page.evaluate(() => V.rig.t.v); check('ballista: the left stick up drives ahead', go > 0.6, go); await t.allUp();
        const [x, y] = await t.middle('.tc-gun'); await t.page.evaluate(() => { window.shots = window.pots = window.horns = 0; V.rig.onBolt = () => { window.shots++; }; V.rig.onPot = () => { window.pots++; }; V.rig.onHorn = () => { window.horns++; }; }); const was = await t.page.evaluate(() => V.rig.cab); await t.down(2, x, y); await t.frames(6); const shot = await t.page.evaluate(() => window.shots); check('ballista: the big button shoots', shot >= 1, shot);
        await t.move(2, x - 60, y); await t.frames(6); await t.allUp(); const cab = await t.page.evaluate(() => V.rig.cab); check('ballista: a drag from the held button turns the bow', Math.abs(cab - was) > 0.1, [was, cab]);
        for (const [what, count] of [['missile', 'pots'], ['flare', 'horns']]) { const [px, py] = await t.middle(`[data-tap="${what}"]`); await t.down(3, px, py); await t.frames(4); await t.allUp(); const n = await t.page.evaluate(k => window[k], count); check(`ballista: the ${what} button works`, n === 1, n); }
        await t.close();
    },
    async ambulance() { // drive on the left; CARE, PULSE and SIREN on the right
        const t = await open('toybox=clinic&seed=5'); await tidy(t, 'ambulance'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/ambulance.js') }; });
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(50); const go = await t.page.evaluate(() => V.rig.t.v); check('ambulance: the left stick up drives ahead', go > 0.6, go); await t.allUp();
        const [x, y] = await t.middle('.tc-gun'); await t.page.evaluate(() => { window.careCalls = 0; V.rig.onCare = () => { window.careCalls++; }; }); await t.down(2, x, y); await t.frames(6); await t.allUp(); const cared = await t.page.evaluate(() => window.careCalls); check('ambulance: the big button applies CARE', cared >= 1, cared);
        const [px, py] = await t.middle('[data-tap="missile"]'); await t.page.evaluate(() => { window.pulseCalls = 0; V.rig.onPulse = () => { window.pulseCalls++; }; }); await t.down(3, px, py); await t.frames(4); await t.allUp(); const pulsed = await t.page.evaluate(() => window.pulseCalls); check('ambulance: PULSE triggers on the secondary button', pulsed >= 1, pulsed);
        await t.close();
    },
    async farm() { // three machines, one overlay: the horn, the machine's tool, the turbo
        const t = await open('toybox=field&seed=5'); await tidy(t, 'tractor'); await t.page.evaluate(async () => { window.V = { ...V, ...await import('/src/player/vehicles/farm.js') }; });
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); const go = await t.over(50); check('farm: the left stick up drives ahead', go.ahead > 25 && Math.abs(go.turned) < 0.1, go);
        await t.move(1, LEFT[0] + 50, LEFT[1] - 30); const turn = await t.over(40); check('farm: to the right turns right', turn.turned < -0.3, turn); await t.allUp();
        const [x, y] = await t.middle('[data-tap="missile"]'), was = await t.page.evaluate(() => V.rig.tool); await t.down(2, x, y); await t.frames(2); await t.allUp(); await t.frames(2); check('farm: one button lets the plough down', !was && await t.page.evaluate(() => V.rig.tool));
        const [gx, gy] = await t.middle('.tc-gun'); await t.page.evaluate(() => { window.honks = 0; const f = V.rig.onHorn; V.rig.onHorn = a => { window.honks++; f?.(a); }; }); await t.down(2, gx, gy); await t.frames(3); await t.allUp(); check('farm: the big one is the horn', await t.page.evaluate(() => window.honks) === 1);
        for (const id of ['combine', 'loader']) { await t.page.evaluate(id => { V.board(V[id]); }, id); await t.frames(3); await tidy(t, id); }
        await t.close();
    },
    async tank() {
        const t = await open('toybox=rug'); await tidy(t, 'tank');
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); const go = await t.over(40);
        check('tank: the left stick up drives ahead', go.ahead > 20 && Math.abs(go.turned) < 0.1, go);
        await t.move(1, LEFT[0] + 50, LEFT[1]); const turn = await t.over(30); check('tank: to the right turns right', turn.turned < -0.3, turn); await t.allUp(); await t.frames(20);
        const [gx, gy] = await t.middle('.tc-gun'), a = await t.look();
        await t.down(2, 560, 150); await t.move(2, 460, 150); await t.frames(30); const b = await t.look(); await t.allUp();
        check('tank: a drag to the left turns the turret left, not the hull', wrap(b.gun - a.gun) > 0.4 && Math.abs(wrap(b.hull - a.hull)) < 0.05 && b.rounds === a.rounds, [a, b]);
        await t.down(2, 560, 140); await t.move(2, 560, 240); await t.frames(20); const near = await t.look(); await t.move(2, 560, 190); await t.frames(20); const c = await t.look(); await t.allUp();
        check('tank: a drag down brings the ring nearer, up sends it farther', near.reach < b.reach - 20 && c.reach > near.reach + 10, [b, near, c]);
        const aim = () => t.page.evaluate(async () => {
            const { tank, landing } = await import('/src/player/vehicles/tank.js'), { plan, leadPoint } = await import('/src/player/copilot/plan.js'), { lob } = await import('/src/player/vehicles/tankDrive.js'), p = tank.drive, at = plan.foe ? leadPoint(lob(tank.reach).time, new THREE.Vector3()) : plan.brief?.goal, r = landing(new THREE.Vector3()), far = at && Math.hypot(at.x - p.x, at.z - p.z);
            return { snapped: tank.snapped, foe: !!plan.foe, far, miss: at && Math.hypot(at.x - r.x, at.z - r.z), reach: tank.reach };
        });
        const on = s => (s.far > 72 && s.far < 468 ? s.miss < 50 : s.snapped);
        await t.frames(180); const snap = await aim(); check('tank: a drag has the ring; let alone, it snaps back to the target', !c.snapped && snap.snapped && on(snap), [c, snap]);
        await t.down(2, gx, gy); await t.move(2, gx + 12, gy - 12); await t.frames(20); const held = await aim(), shot = await t.look(); await t.allUp(); check('tank: a thumb that rolls on the gun fires and leaves the aim alone', held.snapped && shot.rounds < c.rounds, [held, shot.rounds]);
        const goal = await t.page.evaluate(async () => { // nobody to shoot at: the goal of the stage
            const { setBrief } = await import('/src/player/copilot/brief.js'), p = V.plane.position; setBrief(() => ({ key: 'x', title: '', why: '', goal: window.goal, fight: false, units: [], up: 0, boss: null, aimed: false, hazards: [], special: null })); window.goal = p.clone().add(new THREE.Vector3(200, 0, 120)); return true; });
        await t.frames(80); const to = await aim(); check('tank: without a target it snaps to the goal', goal && !to.foe && to.snapped && to.miss < 20, to);
        await t.close();
    },
    async tankWall() { // the clothes peg of the first stage stands behind a tall book: MORTAR alone has to do
        const t = await open('toybox=rug&seed=5'); await t.page.evaluate(async () => { const { tank } = await import('/src/player/vehicles/tank.js'), { plane } = V; window.tank = tank; tank.place(plane.position.clone().set(40, plane.position.y, -300), 0); window.peg = (await import('/src/player/copilot/plan.js')).plan.brief.units.at(-1); });
        await t.frames(90); const at = await t.page.evaluate(() => ({ blocked: window.tank.blocked, reach: window.tank.reach })), [x, y] = await t.middle('[data-tap="missile"]'); await t.down(2, x, y); await t.allUp(); await t.frames(110);
        const hp = await t.page.evaluate(() => window.peg.hp); check('tank: the mortar finds its way over what stands before the target', !at.blocked && hp <= 0, [at, hp]); await t.close();
    },
    async tankMoving() { // the mortar at something that drives across: the round comes down where it will be
        const t = await open('toybox=rug'); await t.page.evaluate(async () => {
            const { setBrief } = await import('/src/player/copilot/brief.js'), { onHook } = await import('/src/game/hooks.js'), p = V.plane.position, group = new THREE.Object3D(), u = { group, hp: 100, userData: {} }; group.position.set(p.x - 150, p.y, p.z + 250); window.u = u;
            onHook('step', dt => { group.position.x += dt * 0.9; });
            setBrief(() => ({ key: 'x', title: '', why: '', goal: null, fight: true, units: [u], up: 0, boss: null, aimed: false, hazards: [], special: null }));
        });
        await t.frames(100); const [x, y] = await t.middle('[data-tap="missile"]'); await t.down(2, x, y); await t.allUp();
        const miss = await t.page.evaluate(async () => { const { tank } = await import('/src/player/vehicles/tank.js'); for (let i = 0; i < 600 && !tank.lobbed.length; i++) await new Promise(requestAnimationFrame); const s = tank.lobbed[0]; if (!s) return null; while (tank.lobbed.includes(s)) await new Promise(requestAnimationFrame); return Math.hypot(s.to.x - window.u.group.position.x, s.to.z - window.u.group.position.z); });
        check('tank: the mortar meets what drives across', miss !== null && miss < 45, miss); await t.close();
    },
    async tankDust() { // a sandstorm (field.sight): it snaps to nobody the eye cannot see
        const t = await open('toybox=desert'); await t.page.evaluate(async () => {
            const { setBrief } = await import('/src/player/copilot/brief.js'), p = V.plane.position, group = new THREE.Object3D(); window.u = { group, hp: 100, userData: {} };
            window.away = d => group.position.set(p.x - d, p.y, p.z); window.away(420);
            setBrief(() => ({ key: 'x', title: '', why: '', goal: null, fight: true, units: [window.u], up: 0, boss: null, aimed: false, hazards: [], special: null }));
        });
        await t.frames(90); const far = await t.look(); await t.page.evaluate(() => window.away(250)); await t.frames(90); const near = await t.look();
        check('tank in the dust: snaps to who can be seen, not beyond', Math.abs(wrap(far.gun - far.hull)) < 0.1 && Math.abs(wrap(near.gun + Math.PI / 2)) < 0.1, [far, near]); await t.close();
    },
    async tankStick() { // the other way to aim: a second stick
        const t = await open('toybox=rug'), [ax, ay] = await t.middle('[data-tap="aim"]'); await t.down(3, ax, ay); await t.allUp(); await t.frames(4);
        check('tank: ◎ brings the second stick, and keeps it', await t.page.evaluate(() => JSON.parse(localStorage.getItem('vibepilot_settings')).tankAim) === 'stick' && (await t.middle('.tc-right'))[2] > 100); await tidy(t, 'tank with two sticks');
        const [x, y] = await t.middle('.tc-right'), a = await t.look(); await t.down(2, x, y); await t.move(2, x - 50, y); await t.frames(20); const b = await t.look(); check('tank: the right stick to the left turns the turret left, not the hull', wrap(b.gun - a.gun) > 0.3 && Math.abs(wrap(b.hull - a.hull)) < 0.05, [a, b]);
        await t.move(2, x, y + 50); await t.frames(15); const c = await t.look(); await t.move(2, x, y - 50); await t.frames(10); const d = await t.look(); check('tank: down brings the ring nearer, up sends it farther', c.reach < b.reach - 20 && d.reach > c.reach + 20, [b.reach, c.reach, d.reach]);
        await t.up(2); await t.frames(3); const e = await t.look(); await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.frames(280); const f = await t.look(); await t.allUp(); check('tank: let go it stays there, however far one drives', Math.abs(wrap(f.gun - f.hull - e.gun + e.hull)) < 0.05 && Math.abs(f.reach - e.reach) < 1, [e, f]);
        const { width, height } = t.page.viewportSize(); await t.page.setViewportSize({ width: 667, height: 331 }); await t.frames(2); await tidy(t, 'small tank with two sticks'); await t.page.setViewportSize({ width, height });
        await t.close();
    },
    async boat() {
        const t = await open('toybox=lake');
        await t.page.evaluate(async () => { const b = (await import('/src/player/vehicles/boat.js')).default; V.board(b); b.place(V.plane.position, 0); }); await tidy(t, 'boat');
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); const go = await t.over(50); await t.allUp(); check('boat: the left stick up goes ahead', go.ahead > 15, go);
        const a = await t.look(); await t.down(2, 560, 150); await t.move(2, 460, 150); await t.frames(10); const b = await t.look(); await t.allUp(); await t.frames(40); const c = await t.look();
        check('boat: a drag turns the cannon, and there it stays a while', wrap(b.gun - b.hull - a.gun + a.hull) > 0.4 && Math.abs(wrap(c.gun - c.hull - b.gun + b.hull)) < 0.1, [a, b, c]);
        await t.close();
    },
    async heli() {
        const t = await open('toybox=christmas'); await tidy(t, 'heli'); const [x, y] = await t.middle('.tc-right');
        await t.down(2, x, y); await t.move(2, x, y - 45); const up = await t.over(50); check('helicopter: the right stick up climbs', up.up > 12, up);
        await t.move(2, x + 45, y); await t.frames(20); const side = await t.over(50); check('helicopter: to the right it banks and slides right, the nose stays', side.right > 12 && Math.abs(side.turned) < 0.15, side);
        await t.allUp(); await t.frames(40);
        await t.down(1, ...LEFT); await t.move(1, LEFT[0] - 50, LEFT[1]); const turn = await t.over(30); await t.allUp(); check('helicopter: the left stick to the left turns left', turn.turned > 0.4, turn);
        const drop = await t.page.evaluate(() => document.querySelector('[data-tap="bomb"]').hasAttribute('data-empty')); check('helicopter: DROP has no rounds to run out of', !drop);
        await t.close();
    },
    async fair() { // the church fair: the trigger is a fire hose, DROP lets go of the hook's load
        const t = await open('toybox=fair&draw=balloons,fire'); await tidy(t, 'fair');
        const put = (fn, arg) => t.page.evaluate(`Promise.all([import('/src/toybox/index.js'), import('/src/player/vehicles/heli.js'), import('/src/config.js')]).then(([m, h, c]) => (${fn})(m._toyboxDebug, h.heli, c.groundLevel, ${JSON.stringify(arg ?? null)}))`);
        await put(T => T.skip()); await t.frames(130); await put((T, heli) => { const o = T.run.room.fair.fuses[0]; o.held = true; heli.carrying = o; });
        const [bx, by] = await t.middle('[data-tap="bomb"]'); await t.down(2, bx, by); await t.frames(4); await t.allUp(); await t.frames(10); const load = await put((T, heli) => !!heli.carrying); check('fair: DROP lets go of the fuse', !load);
        await put(T => T.skip()); await t.frames(130); await put((T, heli, F) => { V.plane.position.set(560, F + 96, 400); heli.vel.set(0, 0, 0); }); await t.frames(3); await put((T, heli, F) => { V.plane.position.set(655, F + 96, 400); }); await t.frames(3);
        const [gx, gy] = await t.middle('[data-hold="shoot"]'); await t.down(1, gx, gy); await t.frames(8); const s = await put(T => ({ hose: T.stage().blaze.held, water: T.stage().blaze.jet, rounds: V.state.gunAmmo })); await t.allUp(); check('fair: the held gun is a hose, and spends no rounds', s.hose && s.water && s.rounds === 90, s);
        await t.close();
    },
    async sub() {
        const t = await open('toybox=deep'); await tidy(t, 'sub'); const [x, y, , h] = await t.middle('.tc-lever');
        await t.down(2, x, y); await t.move(2, x, y - h / 2 + 10); await t.allUp(); await t.frames(20); const go = await t.over(60);
        check('submarine: the engine lever stays ahead when let go', go.b.drive.forward === 1 && go.ahead > 25, go);
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); const rise = await t.over(40); await t.allUp(); check('submarine: the left stick up rises', rise.up > 5, rise);
        await t.down(2, x, y); await t.move(2, x, y + h / 2 - 10); await t.allUp(); await t.frames(50); const aft = await t.over(12); check('submarine: at the bottom it goes astern', aft.b.drive.forward === -1 && aft.ahead < -2, aft);
        await t.close();
    },
    async change() { // from one craft into another with the thumbs down (the restaurant does this)
        const t = await open('toybox=cafe'); const [x, y] = await t.middle('.tc-right');
        await t.down(1, ...LEFT); await t.move(1, LEFT[0], LEFT[1] - 50); await t.down(2, x, y - 40); await t.frames(3);
        await t.page.evaluate(async () => { V.board((await import('/src/player/vehicles/tank.js')).default); }); await t.frames(2); const tank = await t.look();
        check('change: what was held in the old craft is let go', tank.id === 'tank' && Object.values(tank.drive).every(v => v === 0), tank); await t.allUp();
        const seen = () => t.page.evaluate(() => [...document.querySelectorAll('.tc-weapons button, .tc-wheel, .tc-lever')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.dataset.hold ?? e.dataset.tap ?? e.className.split(' ').at(-1)).join());
        const asTank = await seen(); await t.page.evaluate(() => V.board(null)); await t.frames(2); const asPlane = await seen();
        check('change: each craft brings its own controls', asTank === 'tc-left,shoot,missile,flare,bomb' && asPlane.includes('boost') && asPlane.includes('brake') && !asPlane.includes('tc-right'), [asTank, asPlane]);
        await t.close();
    },
};
const jobs = Object.entries(tests).filter(([n]) => !only.length || only.includes(n));
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const [n, run] = jobs.shift(); await run().catch(e => check(`${n} ran to its end`, false, e.message)); } }));
await browser.close(); site.close();
console.log(failures ? `${failures} failure(s)` : 'all passed'); process.exit(failures ? 1 : 0);
