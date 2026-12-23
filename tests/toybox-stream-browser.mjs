// The stream after the storm (src/toybox/rooms/stream*.js) in a browser: how the current treats the boat, what one step does to the
// next, and the whole mission by a scripted skipper (helpers/streamPilot.mjs), a steady one and a clumsy one.
// Run with `npm run test:toybox-stream`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
/* global B: readonly -- the page's own helpers, set by open() */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { sailStream } from './helpers/streamPilot.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8797), BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

/** A page in the place, its own loop on hold, with the helpers in window.B. */
async function open(draw = '') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
        localStorage.setItem('vibepilot_first_flight', '1');
        const raf = window.requestAnimationFrame.bind(window), waiting = [];
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) waiting.push(f); else f(t); });
    });
    await page.goto(`${BASE}?toybox=stream&seed=5&autostart${draw}`);
    let ready = false;
    for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { beginHits }, { keys }, { vehicle }, W, { bullets }, { triggerGameOver }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'combat/hits.js', 'input.js', 'player/vehicle.js', 'toybox/rooms/streamMap.js', 'entities/registry.js', 'game/gameOver.js'].map(m => import(`/src/${m}`)));
        const B = window.B = { T, state, plane, keys, W, bullets, crash: () => { state._graceTimer = 0; triggerGameOver(); }, get st() { return T.run.room.stream; },
            /** `sec` seconds; `at`: held there ([s, c]); otherwise the boat does what keys and water make of it. */
            run(sec, at = null) { for (let i = 0; i < sec * 60; i++) { if (at) [plane.position.x, plane.position.z] = W.at(...at); state.planeHP = 100; simulate(1); } },
            put(s, turn = 0, c = 0) { const [x, z] = W.at(s, c); plane.position.set(x, plane.position.y, z); vehicle().velocity.set(0, 0, 0); vehicle().place(plane.position, W.wayAt(s) + turn); },
            where: () => W.find(plane.position.x, plane.position.z, {}), way: () => { const v = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.quaternion); return Math.atan2(v.x, v.z); },
            hit(u, n, weapon = 'bullet') { const was = u.hp, h = beginHits(weapon); h.damage(u, n); h.finish(); return was - u.hp; } };
        B.run(0.2);
    });
    return page;
}

async function current() {
    const page = await open();
    const drift = await page.evaluate(() => { B.put(300, 0.7); B.run(0.02); const a = B.where().s, w = B.way(); B.run(3); return { went: B.where().s - a, turned: Math.abs(B.way() - w), e: B.where().e }; });
    check('with the engine off the water carries the boat along, and does not turn it', drift.went > 40 && drift.turned < 0.02 && drift.e < 0, drift);
    const up = await page.evaluate(() => { const out = []; for (const s of [260, 800, 1100, 1500, 1800, 2450]) { B.put(s, Math.PI); B.keys.throttleUp = true; B.run(1.5); const a = B.where().s; B.run(1); out.push(Math.round(a - B.where().s)); } B.keys.throttleUp = false; return out; });
    check('against the current the boat gets ahead wherever it is', up.every(d => d > 5), up);
    const rapids = await page.evaluate(() => { let least = 9; const o = {}, tides = [B.st.tide, { gate: 1, dam: 0, rise: 0, surge: 1 }, { gate: 1, dam: 1, rise: 0, surge: 1 }]; for (const tide of tides) for (let s = 30; s < B.W.LENGTH; s += 15) for (const c of [-40, 0, 40]) { const [x, z] = B.W.at(s, c); B.W.flowAt(x, z, tide, [], o); least = Math.min(least, 1.35 - Math.hypot(o.x, o.z)); } return least; });
    check('the current is slower than the engine everywhere, at every tide, the first rush included', rapids > 0.1, rapids);
    const turn = await page.evaluate(() => { const by = s => { B.put(s); B.keys.throttleUp = true; B.run(0.5); const w = B.way(); B.keys.yawLeft = true; B.run(0.6); B.keys.yawLeft = B.keys.throttleUp = false; const d = B.way() - w; return Math.atan2(Math.sin(d), Math.cos(d)); }; return [by(2330), by(1000)]; });
    check('the rudder does the same in the rapids as in the pond', Math.abs(turn[0]) > 0.3 && Math.abs(turn[0] - turn[1]) < 0.12, turn);
    const bank = await page.evaluate(() => { const out = []; for (const [s, a] of [[400, 1.57], [1500, -1.57], [2300, 1.57]]) { B.put(s, a); B.keys.throttleUp = true; B.run(5); out.push(+B.where().e.toFixed(1)); } B.keys.throttleUp = false; return { out, crashes: B.T.run.crashes }; });
    check('the bank keeps the boat in the water, without a wreck', bank.out.every(e => e < 0) && !bank.crashes, bank);
    await page.context().close();
}

async function chain() {
    const page = await open();
    const frogs = await page.evaluate(() => {
        const F = () => B.st.frogs, near = () => { const g = F().near().at; B.plane.position.x = g.x; B.plane.position.z = g.z; B.run(0.05); };
        near(); near(); const two = F().aboard; B.crash(); B.run(3); const lost = F().aboard; for (let i = 0; i < 400 && F().aboard < 4; i++) near();
        return { two, lost, four: F().aboard, still: B.st.gate.up, chief: B.st.chief.group.position.distanceTo(B.st.fort.group.position) };
    });
    check('frogs jump aboard, and jump off again when the boat is wrecked; the builder is on his lodge all the while', frogs.two === 2 && frogs.lost === 0 && frogs.four >= 4 && !frogs.still && frogs.chief < 90, frogs);
    const gate = await page.evaluate(() => { const S = () => B.st.solids.list.some(o => o.id === 'gate'), low = B.W.levelAt(B.W.GATE_S + 200, B.st.tide), shut = S(); B.put(B.W.GATE_S - 400); const l = B.st.basket; B.plane.position.x = l.x; B.plane.position.z = l.z; for (let i = 0; i < 20 && B.T.run.task === 0; i++) B.run(0.5); return { shut, open: !S(), rose: B.W.levelAt(B.W.GATE_S + 200, B.st.tide) - low, task: B.T.run.task }; });
    check('four frogs on the lever lift the gate, and the water below it rises', gate.shut && gate.open && gate.rose > 8 && gate.task === 1, gate);
    const ducks = await page.evaluate(() => {
        const D = B.st.brood; for (const u of B.T.units()) u.think = () => {}; const go = d => { const q = B.W.find(d.at.x, d.at.z, {}); B.run(0.1, [q.s, q.c]); }; go(D.list[2]); const one = D.following; const [w] = B.st.whirls, d = D.list[2]; d.free = 0; d.at.x = w.x; d.at.z = w.z; const q = B.W.find(w.x, w.z, {}); B.run(0.05, [q.s - 60, q.c]); const caught = d.mode === 'lost' && d.whirl === w; const kept = d.at.distanceTo(new THREE.Vector3(w.x, d.at.y, w.z)); B.run(3, [q.s - 150, 0]);
        return { one, caught, round: Math.hypot(d.at.x - w.x, d.at.z - w.z), r: w.r, kept };
    });
    check('a duckling follows the boat, and a whirlpool takes it away and keeps it', ducks.one === 1 && ducks.caught && ducks.round < ducks.r, ducks);
    const home = await page.evaluate(() => { const n = B.st.nestAt, q = B.W.find(n.x, n.z, {}); for (const d of B.st.brood.list) { d.mode = 'follow'; d.free = 5; d.at.set(n.x - 60, n.y, n.z - 60); } B.run(3, [q.s, q.c - 70]); const nested = B.st.brood.home; B.run(14, [q.s, 0]); return { nested, task: B.T.run.task, rise: B.st.tide.rise }; });
    check('home in the nest the pool begins to rise, and the Master Beaver is next', home.nested === 5 && home.task === 2 && home.rise > 0.9, home);
    const dam = await page.evaluate(() => {
        const b = B.st.boss, at = [B.W.DAM_S - 320, 0]; B.run(2, at); const body = B.hit(b.unit, 20), keg = B.hit(b.kegs[0].unit, 5), post = B.hit(b.posts[0].unit, 10); const low = b.posts[0].unit.hp; let mended = false; for (let i = 0; i < 40; i++) { B.run(0.5, at); mended ||= b.mending; } return { body, keg, post, low, now: b.posts[0].unit.hp, mended };
    });
    check('only the posts can be hurt, and he mends the one that is let alone', dam.body === 0 && dam.keg === 0 && dam.post === 100 && dam.mended && dam.now > dam.low + 50, dam);
    const face = await page.evaluate(() => { const b = B.st.boss, before = B.W.levelAt(B.W.DAM_S - 100, B.st.tide); const o = Object.assign(new THREE.Object3D(), { life: 5, velocity: new THREE.Vector3(), userData: {} }); o.position.copy(b.chief.position); o.position.y += 34; B.bullets.push(o); b.tick(1); const spent = o.life === 0; B.bullets.splice(B.bullets.indexOf(o), 1); for (const p of b.posts) B.hit(p.unit, 999, 'missile'); B.run(6, [B.W.DAM_S - 320, 0]); return { spent, phase: b.fight.index, solid: B.st.solids.list.some(s => s.id === 'dam'), fell: before - B.W.levelAt(B.W.DAM_S - 100, B.st.tide) }; });
    check('water in his face is spent on him; without posts the dam bursts and the pool runs out', face.spent && face.phase === 1 && !face.solid && face.fell > 5, face);
    const raft = await page.evaluate(() => { const b = B.st.boss, s0 = b.s; const follow = sec => { for (let i = 0; i < sec * 4; i++) B.run(0.25, [Math.min(B.W.LENGTH - 200, b.s - 250), 0]); }; follow(8); const went = b.s - s0, body = B.hit(b.unit, 20), top = b.starts[0], q = B.W.find(top[0], top[2], {}); for (const k of b.kegs) B.hit(k.unit, 999, 'missile'); follow(1); return { went, body, behind: b.s - q.s, phase: b.fight.index, solid: B.st.solids.list.some(s => s.id === 'fort') }; });
    check('the fortress drifts down the stream, only its kegs can be shot, and the boat would be put back behind it', raft.went > 150 && raft.body === 0 && raft.behind > 150 && raft.phase === 2, raft);
    const flood = await page.evaluate(() => { const b = B.st.boss; const step = sec => { for (let i = 0; i < sec * 4; i++) B.run(0.25, [Math.min(B.W.LENGTH - 200, b.s - 250), 0]); }; step(0.5); const shut = b.hatch < 0.5 ? B.hit(b.unit, 20) : -1; for (let i = 0; i < 40 && b.hatch < 0.9; i++) step(0.25); const open = B.hit(b.unit, 20), low = b.unit.hp; step(2.5); const bailed = b.unit.hp - low; for (let i = 0; i < 60 && b.hatch < 0.9; i++) step(0.25); B.hit(b.unit, 9999, 'missile'); step(1); const glug = b.sinking > 0 && !B.T.run.done; step(4); return { shut, open, bailed, glug, done: B.T.run.done, left: B.T.units().length }; });
    check('it can only be filled through the open hatch, he bails, and it goes down before the mission ends', flood.shut === 0 && flood.open === 200 && flood.bailed > 10 && flood.glug && flood.done && flood.left === 0, flood);
    await page.context().close();
}

async function mission(skill) {
    const page = await open(), r = await page.evaluate(sailStream, { limit: 600, skill });
    check(`a skipper of skill ${skill} sails it from start to finish, through every phase`, r.done && r.stars >= 2 && r.crashes <= 3 && r.log.map(l => l[0]).join() === '0.0,1.0,2.0,2.1,2.2', r);
    await page.context().close();
}

const guard = (name, job) => job().catch(e => check(name, false, String(e.message ?? e).slice(0, 600)));
await Promise.all([guard('current', current), guard('chain', chain)]);
await Promise.all([guard('steady', () => mission(0.8)), guard('clumsy', () => mission(0.15))]);
check('no page errors', !errors.length, errors.length ? errors.slice(0, 5) : undefined);
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
