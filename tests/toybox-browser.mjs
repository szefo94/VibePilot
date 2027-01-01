// Toybox missions in a browser (src/toybox): the start menu's places, every mission flown from start to finish by a
// scripted pilot (tests/helpers/toyboxPilot.mjs), crash and respawn, the clock, the results and saved stars, phone layout.
// Run with `npm run test:toybox-browser`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
//   node tests/toybox-browser.mjs --shots=DIR   also saves a screenshot of each layout
// Pages are opened with ?seed, and flown with the page's own loop on hold, one 60 fps step at a time: a flight is the
// same on every run and does not depend on how fast this machine draws.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { flyFair } from './helpers/fairPilot.mjs';
import { flyHeli } from './helpers/heliPilot.mjs';
import { workField } from './helpers/fieldDriver.mjs';
import { driveMission } from './helpers/toyboxDriver.mjs';
import { sailStream } from './helpers/streamPilot.mjs';
import { flyMission } from './helpers/toyboxPilot.mjs';
import { PLACES } from '../src/toybox/catalog.js';

const shots = process.argv.find(a => a.startsWith('--shots='))?.slice(8), PORT = Number(process.env.TEST_PORT ?? 8791), BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(query, { context = {}, flying = true, flight = '' } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 640, height: 400 }, ...context }), page = await ctx.newPage();
    page.on('pageerror', e => errors.push(`${query}: ${e.message}`));
    await page.addInitScript(() => { // window.__hold: the page's loop waits, a test steps the simulation
        const raf = window.requestAnimationFrame.bind(window), waiting = [];
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) waiting.push(f); else f(t); });
        window.__release = () => { window.__hold = false; waiting.splice(0).forEach(f => raf(f)); };
    });
    if (flight) await page.addInitScript(f => localStorage.setItem('vibepilot_settings', JSON.stringify({ flightToybox: f })), flight);
    await page.goto(`${BASE}?${query}`);
    if (flying) await ready(page);
    return page;
}
async function ready(page) {
    for (let i = 0; i < 150; i++, await wait(200)) if (await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false)) return;
    throw new Error('the place was not entered');
}
const debug = (page, fn, arg) => page.evaluate(`import('/src/toybox/index.js').then(async m => (${fn})(m._toyboxDebug, ${JSON.stringify(arg ?? null)}))`);

async function menu() {
    const page = await open('toybox=sandbox', { flying: false });
    await page.waitForSelector('.place-card');
    const seen = await page.evaluate(() => ({ first: document.querySelector('.place-card').dataset.value, cards: [...document.querySelectorAll('.place-card:not([data-value="tale"])')].map(b => [b.dataset.value, b.getAttribute('aria-pressed'), b.querySelector('.place-stars').textContent]), kind: document.querySelector('[data-action="map-kind"][aria-pressed="true"]').dataset.value,
        difficulty: getComputedStyle(document.querySelector('.difficulty-toggle')).display, brief: document.querySelector('.brief-name').textContent, facts: [...document.querySelectorAll('.brief-facts dt')].map(dt => dt.textContent).join() }));
    check('menu: every place, the page\'s one pressed, no stars yet', seen.cards.length === PLACES.length && seen.cards[1][1] === 'true' && seen.cards.every(c => c[2] === '☆☆☆') && seen.kind === 'toybox' && seen.first === 'tale', seen);
    check('menu: no difficulty to choose, the brief is about the place', seen.difficulty === 'none' && seen.brief === 'Farm sandbox' && seen.facts === 'Goal,Against,Difficulty,You are in,Best', seen);
    const out = await page.evaluate(() => { const l = document.querySelector('.entry-list'), a = l.getBoundingClientRect(); return [...l.children].filter(c => { c.scrollIntoView({ inline: 'nearest', block: 'nearest' }); const r = c.getBoundingClientRect(); return r.top < a.top - 1 || r.bottom > a.bottom + 1 || r.left < a.left - 1 || r.right > a.right + 1 || r.left < 0 || r.right > innerWidth; }).map(c => c.dataset.value); });
    check('menu: every place can be brought onto the screen', !out.length, out);
    await page.click('.place-card[data-value="playground"]');
    check('menu: choosing a place stays on the page and shows its brief', /toybox=sandbox/.test(page.url()) && await page.textContent('.brief-name') === 'Village playground');
    await Promise.all([page.waitForURL(/toybox=playground.*autostart/), page.click('#start-menu [data-action="start"]')]);
    await ready(page);
    check('menu: Start flies it straight away', await page.evaluate(async () => !(await import('/src/state.js')).state.awaitingStart && document.getElementById('start-menu').hidden));
    await page.evaluate(() => { localStorage.setItem('vibepilot_toybox', JSON.stringify({ gamer: { stars: 2, points: 78, seconds: 171, toys: 1 } })); localStorage.setItem('vibepilot_island_bests', '[[42,1840,900],[77,0,4321]]'); });
    await page.goto(`${BASE}?toybox=playground`);
    await page.waitForSelector('.place-card');
    check('menu: a place that was finished shows its best points and time, the others nothing', await page.evaluate(() => document.querySelectorAll('.place-best').length === 1 && document.querySelector('[data-value="gamer"] .place-best').textContent === '782:51'));
    await Promise.all([page.waitForURL(u => !u.search.includes('toybox')), page.click('[data-action="map-kind"][data-value="islands"]')]);
    await page.waitForSelector('.map-pick:visible');
    check('menu: back on the islands there are no places and the difficulty returns', await page.evaluate(() => !document.querySelector('.place-card') && !document.querySelector('.difficulty-toggle').hidden && !performance.getEntriesByType('resource').some(r => /toybox\/(index|places|scenery)\.js/.test(r.name))));
    await Promise.all([page.waitForURL(/seed=42/), page.click('.map-best [data-seed="42"]')]);
    await page.waitForSelector('.map-best button');
    check('menu: the islands have a best score for this map, and buttons for the best maps', await page.evaluate(() => document.querySelector('.brief-facts').textContent.includes('1840 points on this map') && [...document.querySelectorAll('.map-best button')].map(b => b.dataset.seed).join() === '77,42' && document.querySelector('.map-best [data-seed="42"]').disabled));
    await page.context().close();
}

async function mission(place) {
    const page = await open(`toybox=${place}&seed=5&autostart`);
    await page.evaluate(() => { window.__hold = true; });
    if (place === 'cafe') { await page.evaluate(flyHeli, { limit: 300, tasks: 1, cruise: 410 }); await page.evaluate(driveMission, { limit: 600, skill: 0.7 }); } // (three vehicles; the jet's part is what is left)
    if (place === 'sandbox') await page.evaluate(driveMission, { limit: 420, skill: 0.7 }); // (a tank, then the plane)
    const r = await page.evaluate({ christmas: flyHeli, fair: flyFair, rug: driveMission, barn: driveMission, desert: driveMission, field: workField, stream: sailStream }[place] ?? flyMission, { limit: 900, skill: 0.7, more: ['barn', 'desert'].includes(place) ? `/tests/helpers/${place}Plans.js` : null });
    check(`${place}: the scripted pilot finishes the mission`, r.done && r.stars >= 1, r);
    // (the tank's driver keeps no log of phases: tests/toybox-tank-browser.mjs, toybox-barn-browser.mjs, toybox-desert-browser.mjs, toybox-field-browser.mjs and toybox-cafe-browser.mjs check them)
    if (!['rug', 'barn', 'desert', 'cafe', 'field'].includes(place)) check(`${place}: the boss went through every phase`, r.log.filter(([k]) => k.startsWith(`${r.times.length - 1}.`)).length === (r.boss?.[2] ?? 1), r.log);
    const end = await page.evaluate(async () => {
        const { simulate } = await import('/src/game/simulation.js'), { state } = await import('/src/state.js');
        for (let i = 0; i < 300 && !state.isGameOver; i++) simulate(1);
        const el = document.getElementById('toybox-results');
        return { over: state.isGameOver, on: el?.querySelectorAll('.tb-final .on').length, rows: el?.querySelectorAll('tr').length, focus: document.activeElement?.textContent, next: !el?.querySelector('.tb-next').hidden,
            saved: JSON.parse(localStorage.getItem('vibepilot_toybox')), score: localStorage.getItem('vibepilot_hs') };
    });
    check(`${place}: results with the stars earned, saved for the menu`, end.over && end.on === r.stars && [2, 3].includes(end.rows - r.times.length) /* (a third for stages lost) */ && end.saved[place]?.stars === r.stars && end.saved[place].points === r.points, end);
    check(`${place}: it leaves the islands' best score alone`, end.score === null);
    check(`${place}: ${place === PLACES.at(-1).id ? 'the last place has no next' : 'the next place is offered'}`, end.next === (place !== PLACES.at(-1).id));
    await page.evaluate(() => window.__release());
    if (place === 'room') {
        if (shots) { await page.setViewportSize({ width: 1280, height: 720 }); await wait(1500); await page.screenshot({ path: `${shots}/results.png` }); }
        await Promise.all([page.waitForURL(/toybox=sandbox/), page.click('.tb-next')]);
        await ready(page);
        check('room: Next flies the next place', await debug(page, 'T => T.place.id === "sandbox" && T.run.task === 0'));
        await page.goto(`${BASE}?toybox=room`);
        await page.waitForSelector('.place-card');
        const stars = await page.textContent('.place-card[data-value="room"] .place-stars');
        check('room: the menu shows the stars', stars.split('★').length - 1 === r.stars, stars);
    }
    await page.context().close();
}

/** What the player sees of an enemy's shot: a rifle that points at him, balls out of the clown's box, earth out of the bucket. */
async function weapons() {
    const fire = (page, stage, unit, off) => debug(page, `async T => {
        const [{ simulate }, { plane }, { state }, { enemyBullets, airUnits }] = await Promise.all(['game/simulation.js', 'player/plane.js', 'state.js', 'entities/registry.js'].map(m => import('/src/' + m)));
        while (T.run.task < ${stage}) T.skip();
        const g = (${unit})(T, airUnits), V = THREE.Vector3, links = []; let i = 0;
        g.parent.traverse(o => { if (o.isInstancedMesh && o.count === 26 && o.userData.noHit) links.push(o); });
        const before = links.map(l => l.instanceMatrix.array.slice(0, 16)); // (the sandbox's sunflowers are 26 of a thing too, and stand still)
        for (; i < 400 && !enemyBullets.length; i++) { plane.position.set(${off}).add(g.position); state.speed = 0.02; state.planeHP = 100; simulate(1); }
        const b = enemyBullets.find(q => q.position.distanceTo(g.position) < 260), arms = g.children[0].children[1];
        g.updateWorldMatrix(true, true);
        const at = arms && arms.getWorldPosition(new V()), way = arms && new V(0, 0, 1).transformDirection(arms.matrixWorld);
        return { frames: i, seen: b?.children.filter(c => c.visible).length, toys: Object.keys(b?.userData.toys ?? {}), off: at && way.angleTo(plane.position.clone().sub(at)), ran: before.some((was, n) => was.some((v, k) => Math.abs(v - links[n].instanceMatrix.array[k]) > 0.01)) };
    }`);
    const open1 = async place => { const page = await open(`toybox=${place}&seed=5&autostart&invulnerable`); await page.evaluate(() => { window.__hold = true; }); return page; };
    const boss = 'T => T.boss().unit.group', room = await open1('room');
    const soldier = await fire(room, 1, '(T, all) => all.find(u => !u.isBoss && u.hp > 0).group', '-40, 60, -200');
    check('a tin soldier shoots with his rifle on the plane', soldier.frames < 400 && soldier.off < 0.25, soldier);
    await room.context().close();
    const again = await open1('room'), jack = await fire(again, 2, boss, '0, 260, 200');
    check('Jack throws juggling balls', jack.seen === 1 && /^ball/.test(jack.toys[0]), jack);
    await again.context().close();
    const yard = await open1('sandbox'), digger = await fire(yard, 2, boss, '40, 170, -260');
    check('the digger flings earth, and its tracks run', digger.seen === 1 && /^clod/.test(digger.toys[0]) && digger.ran, digger);
    await yard.context().close();
    const park = await open1('playground'), wasp = await fire(park, 2, '(T, all) => all.find(u => !u.isBoss && u.hp > 0).group', '20, 40, 150');
    check('a wasp shoots a barb', wasp.seen === 1 && wasp.toys[0].startsWith('barb'), wasp);
    await park.context().close();
}

/** The digger behind its sand: the hose has to be fetched, trails from the tap, and washes only what the plane stays over. */
async function gardenHose() {
    const page = await open('toybox=sandbox&seed=5&autostart&invulnerable');
    await page.evaluate(() => { window.__hold = true; });
    const r = await debug(page, `async T => {
        const [{ simulate }, { plane }, { state }, { airUnits }] = await Promise.all(['game/simulation.js', 'player/plane.js', 'state.js', 'entities/registry.js'].map(m => import('/src/' + m)));
        while (T.run.task < 2) T.skip();
        const B = T.boss(), dig = B.unit.group.position, V = THREE.Vector3, floor = T.map.arena.floor, out = {}, washed = () => +(/(\\d+)%/.exec(B.note())?.[1] ?? -1);
        const stay = (at, n) => { for (let i = 0; i < n; i++) { plane.position.copy(at); state.speed = 0.02; state.planeHP = 100; simulate(1); } };
        const over = h => new V(dig.x, floor + h, dig.z), take = () => { const at = new V(...T.map.tap.ring); stay(at.clone().add(new V(-70, 0, 0)), 2); stay(at, 2); };
        stay(new V(0, floor + 420, 0), 60);
        take(); out.early = B.fight.index;
        for (const u of airUnits) if (u.label && u.collisionRadius === 45) u.hp = 0; // its tracks
        stay(new V(0, floor + 420, 0), 5); out.phase = B.fight.index;
        stay(over(170), 60); out.without = B.note();
        take(); out.taken = washed();
        stay(new V(300, floor + 200, -350), 60); out.beside = washed();
        stay(over(170), 120); out.some = washed();
        stay(over(400), 60); out.high = B.note();
        state._playerDown = true; T.run.down = 0.05; stay(over(170), 1); stay(over(170), 60); out.dropped = B.note();
        stay(new V(0, floor + 420, 0), 150); take(); out.kept = washed();
        let n = 0; while (B.fight.index === 1 && n < 900) { stay(over(170), 1); n++; } out.frames = n; out.next = B.fight.index;
        return out;
    }`);
    check('the hose: nothing to take before the digger is stuck, nothing washed without it or beside the digger', r.early === 0 && r.phase === 1 && /take the garden hose/.test(r.without) && r.taken === 0 && r.beside === 0, r);
    check('the hose: over the digger the sand goes bit by bit, not from too high up', r.some > 20 && r.some < 50 && /too high/.test(r.high), r);
    check('the hose: a crash drops it; fetched again, it goes on where it was', /take the garden hose/.test(r.dropped) && r.kept > r.some - 15 && r.kept <= r.some && r.next === 2 && r.frames > 150 && r.frames < 400, r);
    await page.context().close();
}

async function crashes() {
    const page = await open('toybox=playground&seed=5&autostart', { flight: 'classic' }); // arcade flight glances off what it only grazes: tests/arcade-flight.mjs
    await page.evaluate(() => { window.__hold = true; });
    const r = await debug(page, `async T => {
        const [{ simulate }, { plane }, { state }] = await Promise.all(['game/simulation.js', 'player/plane.js', 'state.js'].map(m => import('/src/' + m)));
        const step = n => { for (let i = 0; i < n; i++) simulate(1); };
        step(200);
        const t0 = T.run.times[0];
        plane.position.set(-475, 60, 105); step(3); // a leg of the slide
        const down = state._playerDown, crashes = T.run.crashes;
        step(100);
        const back = !state._playerDown, hp = state.planeHP, at = plane.position.toArray().map(Math.round), counted = T.run.times[0] - t0;
        // A swing's seat, once the spawn protection is over
        step(200);
        const m = T.map.movers[0]; let hit = false;
        for (let i = 0; i < 400 && !hit; i++) { plane.position.set(m.x, -50 + m.top - m.length + 2, m.z); state.speed = 0.02; simulate(1); hit = state._playerDown; }
        return { down, crashes, back, hp, at, counted, hit, total: T.run.crashes };
    }`);
    check('a crash is a wreck, then a new plane at a start pose; the clock runs on', r.down && r.crashes === 1 && r.back && r.hp === 100 && Math.abs(r.counted - 103 / 60) < 0.1, r);
    check('a moving swing is solid', r.hit && r.total === 2, r.total);
    const arrows = await debug(page, `async T => {
        const [{ pointAt }, { camera }] = await Promise.all(['toybox/hud.js', 'core/scene.js'].map(m => import('/src/' + m))), V = THREE.Vector3;
        camera.updateMatrixWorld();
        const look = (x, y, z) => { pointAt(new V(x, y, z).applyMatrix4(camera.matrixWorld)); const el = document.getElementById('toybox-pointer'), r = parseFloat(el.querySelector('.tb-arrow').style.transform.split('rotate(')[1]); return [el.classList.contains('out'), Math.round(Math.atan2(Math.sin(r), Math.cos(r)) * 180 / Math.PI)]; };
        return { ahead: look(0, 0, -200)[0], right: look(300, 0, -50), left: look(-300, 0, -50), rightBehind: look(300, 0, 50), above: look(0, 300, -50) };
    }`);
    check('the pointer: a ring ahead, at the edge an arrow the way to turn', !arrows.ahead && ['right', 'left', 'rightBehind', 'above'].every(k => arrows[k][0]) && arrows.right[1] === 90 && arrows.left[1] === -90 && arrows.rightBehind[1] === 90 && arrows.above[1] === 0, arrows);
    const cone = await debug(page, `async T => {
        const [{ pointAt }, { camera, scene }, { settings }] = await Promise.all(['toybox/hud.js', 'core/scene.js', 'core/settings.js'].map(m => import('/src/' + m))), V = THREE.Vector3, was = settings.reducedMotion, real = performance.now;
        const pos = new V(0, 0, -400).applyMatrix4(camera.matrixWorld), mesh = scene.children.find(o => o.name === 'target-cone'), low = m => m.position.y - pos.y;
        const group = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(10, 200, 10))); group.position.copy(pos); group.updateMatrixWorld();
        settings.reducedMotion = 'off'; const heights = [0, 333, 667, 1000].map(ms => { performance.now = () => 1e6 + ms; pointAt(pos); return low(mesh); });
        settings.reducedMotion = 'on'; const still = [0, 333].map(ms => { performance.now = () => 2e6 + ms; pointAt(pos); return low(mesh); });
        pointAt(pos, '', [{ group }]); const over = low(mesh) - still[0];
        performance.now = real; const seen = mesh.visible, alpha = mesh.children[0].material.opacity;
        pointAt(new V(0, 0, -6).applyMatrix4(camera.matrixWorld)); const near = mesh.visible;
        pointAt(null); const none = mesh.visible; settings.reducedMotion = was;
        return { lowest: Math.min(...heights), swing: Math.max(...heights) - Math.min(...heights), still: still[0] === still[1], over, seen, alpha, near, none };
    }`);
    check('the cone: over the goal, up and down, see-through; still with reduced motion, over the head of a tall one, gone close by and without a goal', cone.lowest > 0 && cone.swing > 8 && cone.still && Math.abs(cone.over - 100) < 1 && cone.seen && cone.alpha > 0.3 && cone.alpha < 1 && !cone.near && !cone.none, cone);
    const paused = await debug(page, `async T => {
        const { setPaused } = await import('/src/game/session.js'), t = T.run.times[0];
        setPaused(true); window.__release(); await new Promise(r => setTimeout(r, 700));
        const still = T.run.times[0] === t; setPaused(false); return still;
    }`);
    check('a pause costs no time', paused);
    await page.context().close();
}

/** What is carried and switched on, in the gamer's bedroom: the plane is set down at each spot. */
async function switches() {
    const page = await open('toybox=gamer&seed=5&rest=3&autostart&invulnerable');
    await page.evaluate(() => { window.__hold = true; });
    const r = await debug(page, `async T => {
        const [{ simulate }, { plane }, { state }, { trigger }, { _gameOverPos }, { tow }] = await Promise.all(['game/simulation.js', 'player/plane.js', 'state.js', 'toybox/triggers.js', 'player/camera.js', 'player/tow.js'].map(m => import('/src/' + m)));
        const go = (at, n = 1) => { plane.position.copy(at); state.speed = 0.02; simulate(1); for (let i = 1; i < n; i++) simulate(1); }, V = THREE.Vector3, note = () => T.stage().note();
        const { items, to } = T.list[0], out = {};
        const behind = () => tow.load && tow.load.position.clone().sub(plane.position).applyQuaternion(plane.quaternion.clone().invert());
        go(new V(items[0][0], items[0][1] + 60, items[0][2] - 60), 30); out.hook = tow.load === null && tow.line();
        go(new V(...items[0]), 2); out.held = note();
        const long = () => tow.load ? tow.load.position.distanceTo(plane.position) : 0; plane.position.set(0, 380, -200); plane.quaternion.identity(); let most = 0;
        for (let i = 0; i < 160; i++) { state.speed = 0.6; simulate(1); if (i > 60) most = Math.max(most, long()); }
        out.towed = { at: behind()?.toArray(), most };
        state._playerDown = true; T.run.down = 0.05; _gameOverPos.copy(plane.position); for (let i = 0; i < 6; i++) simulate(1); // a wreck loses it
        out.lost = note(); out.off = tow.load === null;
        for (const at of items) { go(new V(...at), 2); go(new V(0, 380, 0)); go(new V(...to.at), 2); }
        const clocked = T.run.times[0];
        state.planeHP = 50; go(new V(0, 380, 0), 60); // the breather between two tasks
        out.rest = { task: T.run.task, left: T.run.rest, counted: T.run.times[0] - clocked, safe: state._graceTimer > 0 };
        go(new V(0, 380, 0), 180); out.next = T.run.task;
        // A trigger by itself: from outside only, once for each arming, by a flight or not at all
        let n = 0; const at = new V(0, 300, 200), t = trigger({ at, r: 30, onSet: () => n++ }), step = p => { plane.position.copy(p); t.step(1); return n; }, far = new V(0, 300, 300);
        out.trigger = [step(at), (t.arm(), step(at)), step(far), step(at), step(far), step(at), (t.arm(), step(far)), step(at)];
        t.dispose();
        return out;
    }`);
    check('a cartridge is carried, lost in a crash, and three of them start the game', /^You are carrying/.test(r.held) && /^Fly to a/.test(r.lost) && r.next === 1, r);
    check('it is caught with a hook and trails below and behind the plane on a short line, until the crash', r.hook && r.towed.at?.[1] < -5 && r.towed.at[2] < -5 && r.towed.most < 20 && r.off, { ...r.towed, hook: r.hook, off: r.off });
    check('between two tasks a breather: the next waits, the clock stands, nothing hurts', r.rest.task === 0 && r.rest.left > 0 && r.rest.counted === 0 && r.rest.safe, r.rest);
    check('a trigger: set off from outside, once for each arming', r.trigger.join() === '0,0,0,1,1,1,1,2', r.trigger);
    const stars = await debug(page, `T => {
        const seen = []; T.run.toys = 0; T.run.crashes = 0;
        for (const s of [0, 60, 100, 180, 260, 400]) { T.run.times.fill(0); T.run.times[1] = s; T.run.t += 1; const o = T.outlook(); seen.push([s, o.stars, o.left === null ? null : Math.round(o.left), Math.round(o.share * 100) / 100]); }
        return seen;
    }`);
    check('the star bar: empties as the stage goes on, starts anew for the next star, rests when only one is left', stars.every(([, n, left], i) => i === 0 || n < stars[i - 1][1] || left < stars[i - 1][2]) && stars[0][1] === 3 && stars.at(-1)[1] < 3, stars);
    await page.context().close();
}

/** Rectangles of what is on screen, to see that nothing covers anything else. */
const overlap = (a, b) => a && b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
async function layout(tag, context, place) {
    const page = await open(`toybox=${place}&seed=5&autostart&invulnerable`, { context });
    await page.evaluate(async () => { localStorage.setItem('vibepilot_first_flight', '1'); (await import('/src/core/settings.js')).setSetting('fullHud', true); }); // every panel there is
    // To the boss at once: the fullest screen a mission has
    await debug(page, 'T => { while (T.run.task < T.list.length - 1) T.skip(); }');
    await page.click('#first-flight-hint button', { timeout: 2000 }).catch(() => {});
    await wait(3200);
    const rects = await page.evaluate(() => Object.fromEntries(['#toybox-hud', '#boss-frame', '#ammo-hud', '#minimap-container', '#touch-controls .tc-weapons'].map(s => { const el = document.querySelector(s), r = el?.getBoundingClientRect(); return [s, r && r.width && getComputedStyle(el).display !== 'none' ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null]; })));
    const names = Object.keys(rects).filter(k => rects[k]), bad = names.flatMap((a, i) => names.slice(i + 1).filter(b => overlap(rects[a], rects[b])).map(b => `${a} × ${b}`));
    check(`${tag}: strip, boss bar, ammo and minimap do not cover each other`, rects['#toybox-hud'] && rects['#boss-frame'] && !bad.length, bad.length ? { bad, rects } : undefined);
    if (shots) await page.screenshot({ path: `${shots}/${tag}-${place}.png` });
    await page.context().close();
}

// (the phone's buttons reach towards the middle: the boss's bar must stay clear of them; each of them apart: touch-overlay-browser.mjs)
const phone = { viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const guard = (name, job) => job.catch(e => check(name, false, String(e.message ?? e).slice(0, 400)));
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(','); // --only=menu,room   just these parts
// the machines without guns are driven by their own suites (tests/toybox-<place>-browser.mjs): the pilots here cannot
const MACHINES = ['wheat', 'roztocze', 'railway', 'snow', 'fossil', 'camp', 'scrap', 'yard', 'birthday', 'blocks', 'pastry', 'pond', 'clinic', 'hillfort', 'billiards', 'snooker', 'hockey'];
const parts = { menu, crashes, switches, weapons, hose: gardenHose, ...Object.fromEntries(PLACES.filter(({ id }) => !MACHINES.includes(id)).map(({ id }) => [id, () => mission(id)])) };
// four pages at a time: with every place opened at once each of them took longer than Playwright waits
const queue = Object.entries(parts).filter(([name]) => !only || only.includes(name));
await Promise.all(Array.from({ length: 4 }, async () => { for (let next; (next = queue.shift());) await guard(next[0], next[1]()); }));
const layouts = { desktop: () => layout('desktop', { viewport: { width: 1280, height: 720 } }, 'room'), phone: () => layout('phone', phone, 'sandbox') };
await Promise.all(Object.entries(layouts).filter(([name]) => !only || only.includes(name)).map(([name, part]) => guard(name, part())));
check('no page errors', !errors.length, errors.length ? errors.slice(0, 5) : undefined);
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
