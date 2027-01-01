// Hardmode in a browser (src/game/hardmode.js, src/combat/duel.js): the choice in the menu, the blows against a pilot who dodges and one who
// does not, every Toybox boss with a duel armed in his own room, his guard broken, and the giants of the islands.
//   BROWSER_PATH=… node tests/hardmode-browser.mjs [--only=menu,blows,bosses,feats,islands,giants] [--places=room,whitebell] [--part=1/3] [--shots=DIR]
// The page's own loop is on hold: the simulation is stepped, so a run is the same on every machine.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { PLACES } from '../src/toybox/catalog.js';
import { canBeHard } from '../src/game/hardmode.js';
import { DUELS } from '../src/toybox/duels.js';
import { flyFair } from './helpers/fairPilot.mjs';
import { flyHeli } from './helpers/heliPilot.mjs';
import { sailStream } from './helpers/streamPilot.mjs';
import { driveMission } from './helpers/toyboxDriver.mjs';
import { flyMission } from './helpers/toyboxPilot.mjs';

const arg = name => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1], only = arg('only')?.split(','), places = arg('places')?.split(','), shots = arg('shots');
const PORT = Number(process.env.TEST_PORT ?? 8841), BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

/** (waitForFunction takes the promise of an async question for a yes) */
async function until(page, ask) { for (let i = 0; i < 1200; i++, await wait(200)) if (await page.evaluate(ask).catch(() => false)) return; throw new Error('it did not come'); }
async function open(query, saved = { bossMode: 'hard' }, flying = true) {
    const ctx = await browser.newContext({ viewport: flying ? { width: 240, height: 140 } : { width: 900, height: 520 } }), page = await ctx.newPage();
    page.on('pageerror', e => errors.push(`${query}: ${e.message}`));
    await page.addInitScript(([s, blind]) => {
        if (!localStorage.getItem('vibepilot_settings')) localStorage.setItem('vibepilot_settings', JSON.stringify({ language: 'en', graphics: 'low', frameLimit: '30', ...s }));
        const raf = window.requestAnimationFrame.bind(window), waiting = [];
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) waiting.push(f); else f(t); });
        window.__release = () => { window.__hold = false; waiting.splice(0).forEach(f => raf(f)); };
        if (blind) for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; // (nobody looks: a large map takes many seconds a frame in software)
    }, [saved, flying]);
    await page.addInitScript(`window.__tryFeats = ${tryFeats}`);
    await page.goto(`${BASE}?${query}`);
    if (flying) await until(page, async () => (location.search.includes('toybox=') ? !!(await import('/src/toybox/index.js'))._toyboxDebug.stage() : (await import('/src/entities/registry.js')).groundUnits.length > 20));
    if (flying) await page.evaluate(() => { window.__hold = true; });
    return page;
}

async function menu() {
    const page = await open('toybox=sandbox', { bossMode: 'normal' }, false);
    await page.waitForSelector('.place-card');
    const row = () => page.evaluate(() => ({ on: !document.querySelector('.boss-mode').hidden, pressed: document.querySelector('.boss-toggle [aria-pressed="true"]')?.dataset.value ?? null, can: !document.querySelector('.boss-toggle [data-value="hard"]').disabled, note: document.querySelector('.boss-mode-note').textContent, card: document.querySelector('[data-value="sandbox"].hard') !== null, saved: JSON.parse(localStorage.getItem('vibepilot_settings') ?? '{}').bossMode }));
    const before = await row(); await page.click('.boss-toggle [data-value="hard"]'); const hard = await row();
    check('menu: the brief of a mission lets the player choose; normal is the default', before.on && before.pressed === 'normal' && before.can && !before.card, before);
    check('menu: hardmode is kept, and the cards show it', hard.pressed === 'hard' && hard.saved === 'hard' && hard.card, hard);
    if (shots) await page.screenshot({ path: `${shots}/menu.png` });
    await page.evaluate(() => localStorage.setItem('vibepilot_toybox', JSON.stringify({ sandbox: { stars: 3, points: 91, seconds: 200, toys: 1 }, 'sandbox.hard': { stars: 1, points: 47, seconds: 400, toys: 0 } })));
    await page.click('.boss-toggle [data-value="normal"]'); const easy = await page.textContent('[data-value="sandbox"] .place-best'); await page.click('.boss-toggle [data-value="hard"]');
    check('menu: each mode shows its own best', easy.includes('91') && (await page.textContent('[data-value="sandbox"] .place-best')).includes('47'));
    await page.click('.place-card[data-value="snow"]'); const machine = await row();
    check('menu: a machine mission says that it has none', machine.on && !machine.can && machine.pressed === 'normal' && machine.note.includes('No hardmode'), machine);
    await page.evaluate(async () => (await import('/src/core/settings.js')).setSetting('copilot', 'normal')); await page.click('.place-card[data-value="sandbox"]'); const helped = await row();
    check('menu: with the co-pilot it is off, and says why', helped.pressed === 'normal' && helped.note.includes('co-pilot'), helped);
    await page.evaluate(async () => (await import('/src/core/settings.js')).setSetting('copilot', 'off'));
    await page.click('#start-menu [data-action="start"]');
    await until(page, async () => (await import('/src/game/hardmode.js')).flight.hard !== null);
    const flown = await page.evaluate(async () => { const m = await import('/src/game/hardmode.js'), { settings } = await import('/src/core/settings.js'); return { hard: m.flight.hard, now: m.hardMode(), held: m.held(), mode: settings.bossMode, at: location.search }; });
    check('Start flies the mode that was chosen', flown.hard, flown);
    await page.goto(`${BASE}?seed=42`); await page.waitForSelector('[data-value="plot"]');
    await page.click('[data-value="conquest"]'); const war = await row(); await page.click('[data-value="plot"]'); const plot = await row();
    check('menu: on the islands the Plot has the choice, Conquest has no bosses', !war.on && plot.on && plot.can, { war, plot });
    await page.context().close();
}

/** One blow at a time, against three pilots at three speeds: straight on; aside from the flash on, a fifth of a second late; and aside too soon. On the ground the pilot is a plain rule for a tank (it neither leaps nor takes cover), so it may fail a little more often. */
async function blows() {
    const page = await open('toybox=playground&seed=5&autostart');
    const r = await page.evaluate(async () => {
        const { createDuel } = await import('/src/combat/duel.js'), { plane } = await import('/src/player/plane.js'), { drive, newDrive } = await import('/src/player/vehicles/tankDrive.js'), V = THREE.Vector3, out = {}, floor = { floorAt: () => 480 };
        for (const [letter, flat] of [['L', 0], ['L~', 0], ['F', 0], ['M', 0], ['W', 0], ['N', 0], ['L', 1], ['M', 1], ['W', 1]]) for (const pilot of ['straight', 'dodger', 'early']) {
            let hits = 0, n = 0;
            for (const speed of flat ? [0.8, 1.2, 1.7] : [0.4, 0.6, 1]) for (const [far, way] of [[170, 1.4], [260, 0.5], [320, 2.6], [220, -1.2]]) {
                const v = new V(Math.sin(way), 0, Math.cos(way)).multiplyScalar(speed), mouth = new V(0, 500, 0); n++; let struck = 0, late = 0, heading = way, climb = 0, back = false, seen = 0;
                plane.position.set(far * 0.6, flat ? 480 : 520, -far * 0.8).addScaledVector(v, -40);
                const tank = Object.assign(newDrive(plane.position.x, 480, plane.position.z, way), { vx: v.x, vz: v.z });
                const duel = createDuel({ script: [letter], range: 900, at: o => o.copy(mouth), phase: () => 0, velocity: o => o.copy(v), clear: () => true, flat: () => !!flat, alive: () => true, ready: () => true, hurt() { struck = 1; } });
                for (let t = 0; t < 900 && !(duel.state === 'winded'); t++) {
                    const b = duel.blowNow, away = Math.atan2(plane.position.x - mouth.x, plane.position.z - mouth.z);
                    const go = pilot === 'dodger' ? b?.stage === 'lock' && ++late > 12 : pilot === 'early' ? !!b : false;
                    if (flat) { // the tank as it drives: across his line whichever way is quicker, back when it runs with the shot; for each new mark the other way
                        const side = Math.sin(tank.heading - away), input = { forward: speed / 1.75, turn: 0 };
                        if (go && b.kind === 'marks') { if (b.meshes.length !== seen) { seen = b.meshes.length; back = !back; } input.forward = back ? -1 : 1; input.turn = back ? 0 : 1; }
                        else if (go && b.kind === 'wave') { const w = Math.atan2(mouth.x + Math.sin(b.gap) * far - tank.x, mouth.z + Math.cos(b.gap) * far - tank.z), off = Math.atan2(Math.sin(w - tank.heading), Math.cos(w - tank.heading)), rear = Math.abs(off) > Math.PI / 2; input.forward = rear ? -1 : 1; input.turn = Math.max(-1, Math.min(1, (rear ? Math.atan2(-Math.sin(off), -Math.cos(off)) : off) * 4)); }
                        else if (go) { back ||= Math.abs(side) > 0.4; input.forward = back ? -1 : 1; input.turn = back ? 0 : 1; }
                        if (duel.state !== 'rest') { drive(tank, input, 1, floor); plane.position.set(tank.x, tank.y, tank.z); v.set(tank.vx, 0, tank.vz); }
                        duel.step(1); continue;
                    }
                    if (go) { // no quicker than a plane turns (0.022 a frame) or climbs
                        if (b.kind === 'wave' && !flat) climb = Math.min(0.7, climb + 0.02);
                        else { const want = b.kind === 'nova' ? away : b.kind === 'wave' ? Math.atan2(mouth.x + Math.sin(b.gap) * far - plane.position.x, mouth.z + Math.cos(b.gap) * far - plane.position.z) : b.kind === 'marks' ? heading + 1 : away + Math.PI / 2 * (Math.sin(heading - away) >= 0 ? -1 : 1);
                            const off = Math.atan2(Math.sin(want - heading), Math.cos(want - heading)); heading += Math.max(-0.022, Math.min(0.022, off)); if (b.kind !== 'marks' && b.kind !== 'nova' && !flat) climb = Math.min(0.7, climb + 0.02); }
                    }
                    v.set(Math.sin(heading) * Math.cos(climb), flat ? 0 : Math.sin(climb), Math.cos(heading) * Math.cos(climb)).multiplyScalar(speed); if (duel.state !== 'rest') plane.position.add(v); duel.step(1);
                }
                hits += struck; duel.stop();
            }
            (out[letter + (flat ? ' ground' : '')] ??= {})[pilot] = +(hits / n).toFixed(2);
        }
        return out;
    });
    console.log(JSON.stringify(r));
    for (const [k, v] of Object.entries(r)) { check(`${k}: whoever flies straight on is hit, whoever moves on the flash is not`, v.straight >= (k[0] === 'N' ? 0.3 : 0.7) && v.dodger <= (k.includes('ground') ? 0.25 : 0.17), v); }
    await page.context().close();
}

/** `each` for every boss of every place that has a duel; two pages at a time. */
async function everyBoss(each, whole = false) {
    const met = new Set();
    const queue = PLACES.map(p => p.id).filter(id => canBeHard(id) && (!places || places.includes(id))), few = arg('part')?.split('/').map(Number); // --part=1/3
    const mine = few ? queue.filter((_, i) => i % few[1] === few[0] - 1) : queue;
    await Promise.all(Array.from({ length: 2 }, async () => { while (mine.length) {
        const place = mine.shift(); let page = await open(`toybox=${place}&seed=5&autostart`);
        const { drawn, jobs } = await page.evaluate(async () => { const { _toyboxDebug: T } = await import('/src/toybox/index.js'), { everyStage } = await import('/src/toybox/draw.js'), foe = s => s.boss ?? s.captain; return { drawn: T.list.filter(foe).map(s => foe(s).kind), jobs: everyStage(T.map).filter(foe).map(s => ({ id: s.id ?? null, needs: s.needs ?? null, kind: foe(s).kind })) }; });
        jobs.sort((a, b) => drawn.includes(b.kind) - drawn.includes(a.kind));
        for (const j of jobs) { met.add(j.kind); if (!DUELS[j.kind]) { check(`${j.kind} (${place}): the only one without a duel is the cat`, j.kind === 'cat'); continue; } await each({ place, ...j }, page).catch(e => check(`${j.kind} (${place})`, false, e.message.slice(0, 200))); page = undefined; }
    } }));
    if (whole && !few && !places) check('no duel is without its boss', Object.keys(DUELS).every(k => met.has(k)), Object.keys(DUELS).filter(k => !met.has(k)));
}

/** Every boss in his own room: armed, sees the player from somewhere, strikes; gun and missile bring him down on his knees; a crash gives him back his phase. */
async function bosses() {
    const without = PLACES.filter(p => !canBeHard(p.id)), machines = without.filter(p => !p.versus && !p.calm).map(({ id }) => { const dir = new URL('../src/toybox/rooms/', import.meta.url), text = readdirSync(dir).filter(f => f.startsWith(id)).map(f => readFileSync(new URL(f, dir), 'utf8')).join(); return [id, text.match(/boss: \{ kind: '(\w+)'/)?.[1]]; });
    check('the bosses of the machine missions have no duel', machines.length === 14 && machines.every(([, kind]) => kind && !DUELS[kind]), machines);
    check('a game against a bot has no boss, and so no hardmode', PLACES.filter(p => p.versus).every(p => without.includes(p)));
    const one = async ({ place, id, needs, kind }, page) => {
        page ??= await open(`toybox=${place}&seed=5&autostart&draw=${[needs, id].filter(Boolean).join() || 'classic'}`);
        const r = await page.evaluate(async kind => {
            const { _toyboxDebug: T } = await import('/src/toybox/index.js'), { simulate } = await import('/src/game/simulation.js'), { state } = await import('/src/state.js'), { plane } = await import('/src/player/plane.js'), { vehicle } = await import('/src/player/vehicle.js'), { camera } = await import('/src/core/scene.js');
            const { respawnPlayer } = await import('/src/game/respawn.js'), { clear, duelNow, duelStatus } = await import('/src/toybox/hardmode.js'), { beginHits } = await import('/src/combat/hits.js'), { bossStatus } = await import('/src/entities/bosses.js'), { airUnits } = await import('/src/entities/registry.js'), { solidWorld } = await import('/src/world/solidWorld.js'), { DUELS } = await import('/src/toybox/duels.js');
            for (let i = 0; i < 30; i++) simulate(1);
            const at = () => T.list.findIndex(s => (s.boss ?? s.captain)?.kind === kind);
            for (let i = 0; i < 12 && T.run.task < at(); i++) { T.skip(); for (let k = 0; k < 20; k++) simulate(1); }
            for (let i = 0; i < 1500 && !duelNow(); i++) { state.planeHP = state.maxHP; simulate(1); }
            const duel = duelNow(); if (!duel) return { armed: false, task: T.run.task, want: at() };
            const u = T.boss().unit, { up, size } = DUELS[kind], blows = new Set(), states = new Set(), calls = new Set(), mouth = new THREE.Vector3(), at0 = new THREE.Vector3(), { room } = T.map.arena, flat = vehicle()?.sticks === 'drive';
            let hurt = 0, downs = 0, t = 0, spots = 0, fell = null;
            /** A place some way off with an open line to him, as a player would look for one. */
            const look = () => { mouth.copy(u.group.position).setY(u.group.position.y + up); for (const far of [240, 320, 180, 400]) for (let k = 0; k < 48; k++) { const w = k * 2.4; at0.set(mouth.x + Math.sin(w) * far, flat ? plane.position.y : mouth.y + 40 + (k % 6) * 30, mouth.z + Math.cos(w) * far); if (at0.x > room.min[0] + 30 && at0.x < room.max[0] - 30 && at0.z > room.min[2] + 30 && at0.z < room.max[2] - 30 && at0.y > room.min[1] + 12 && at0.y < room.max[1] - 20 && solidWorld().solids.hit(at0.x, at0.y, at0.z, flat ? 2 : 16, 0) === 0 && clear(mouth, at0)) { spots++; if (vehicle()) respawnPlayer(at0.clone(), new THREE.Quaternion()); return true; } } return false; };
            const hold = i => { if (state._playerDown) return; if (i % 120 === 0) look(); if (spots && !flat) plane.position.copy(at0); camera.position.copy(plane.position); state.speed = 0; vehicle()?.velocity?.set(0, 0, 0); state._graceTimer = 0; if (state.planeHP < state.maxHP) hurt++; state.planeHP = state.maxHP; };
            let was = false; for (; t < 2600; t++) { hold(t); simulate(1); if (state._playerDown && !was) downs++; was = state._playerDown; if (duel.blowNow) blows.add(duel.blowNow.kind); states.add(duel.state); const c = duelStatus()?.call; if (c) calls.add(c); if (duelNow() !== duel) break; }
            // gun and missile in turn, on his parts first
            const aim = () => airUnits.filter(a => a.isPart && a.hp > 0)[0] ?? u; duel.rest(); const index = T.boss().fight?.index;
            for (let k = 0; k < 900 && fell === null; k++) { hold(k); const a = aim(); a.hp = Math.max(a.hp, a.maxHp * 0.9); if (k % 6 === 0) { const h = beginHits('bullet'); h.damage(a, 0.01); h.finish(); } if (k % 150 === 149) { const h = beginHits('missile'); h.damage(a, 0.01); h.finish(); } simulate(1); if (duel.state === 'stagger') fell = k; }
            const open = bossStatus()?.duel?.tone;
            return { armed: true, t, blows: [...blows], states: [...states], hurt, downs, spots, fell, open, calls: calls.size, index, size };
        }, kind).catch(e => ({ error: e.message.slice(0, 200) }));
        await page.context().close();
        check(`${kind} (${place}): he strikes from where he can be seen, and gun and missile break his guard`, r.armed && r.blows.length >= 1 && r.hurt > 0 && r.fell !== null && r.open === 'open', r);
        if (process.argv.includes('--verbose')) console.log(performance.now() | 0, kind, JSON.stringify(r));
    };
    await everyBoss(one, true);
}

/** Both things each boss does with his room: they can be done there, they hurt whoever does nothing about them, and there is a way out. */
async function feats() {
    await everyBoss(async ({ place, id, needs, kind }, page) => {
        page ??= await open(`toybox=${place}&seed=5&autostart&draw=${[needs, id].filter(Boolean).join() || 'classic'}`);
        const r = await page.evaluate(async kind => {
            const { _toyboxDebug: T } = await import('/src/toybox/index.js'), { clear, duelNow } = await import('/src/toybox/hardmode.js'), { simulate } = await import('/src/game/simulation.js'), { state } = await import('/src/state.js');
            for (let i = 0; i < 30; i++) simulate(1);
            const at = () => T.list.findIndex(s => (s.boss ?? s.captain)?.kind === kind);
            for (let i = 0; i < 12 && T.run.task < at(); i++) { T.skip(); for (let k = 0; k < 20; k++) simulate(1); }
            for (let i = 0; i < 1500 && !duelNow(); i++) { state.planeHP = state.maxHP; simulate(1); }
            for (let i = 0; i < 400; i++) { state.planeHP = state.maxHP; simulate(1); }
            const duel = duelNow(), { solidWorld } = await import('/src/world/solidWorld.js'), { DUELS } = await import('/src/toybox/duels.js'), { FEATS_OF } = await import('/src/toybox/duelPlaces.js'); if (!duel) return { armed: false };
            return { armed: true, two: await window.__tryFeats({ duel, mouth: o => { const g = T.boss().unit.group.position; return o.copy(g).setY(g.y + DUELS[kind].up); }, free: (p, r) => solidWorld().solids.hit(p.x, p.y, p.z, r, 0) === 0, box: solidWorld().arena.room, kinds: FEATS_OF[kind].map(f => f.kind), open: clear, range: 600 * DUELS[kind].size }) };
        }, kind).catch(e => ({ error: e.message.slice(0, 300) }));
        await page.context().close();
        for (const [i, f] of (r.two ?? [{}]).entries()) check(`${kind} (${place}): ${f.kind ?? 'feat'} ${i + 1} hurts who does nothing, and can be got out of`, f.ok, { ...f, error: r.error });
        if (process.argv.includes('--verbose')) console.log(kind, JSON.stringify(r));
    });
}
/** Runs in the page: each feat against somebody who stands where it hurts, and against somebody who knows the way out. */
const tryFeats = async ({ duel, mouth, free, box, kinds, open = () => true, range = 1e9 }) => {
    const { simulate } = await import('/src/game/simulation.js'), { state } = await import('/src/state.js'), { plane } = await import('/src/player/plane.js'), { vehicle } = await import('/src/player/vehicle.js'), { airUnits } = await import('/src/entities/registry.js'), { respawnPlayer } = await import('/src/game/respawn.js');
    const V = THREE.Vector3, m = new V(), out = [], flat = vehicle()?.sticks === 'drive', inBox = p => p.x > box.min[0] + 20 && p.x < box.max[0] - 20 && p.z > box.min[2] + 20 && p.z < box.max[2] - 20 && p.y > box.min[1] + 10 && p.y < box.max[1] - 10;
    const ground = plane.position.y, put = p => { state._graceTimer = 0; state._playerDown = false; state.isGameOver = false; state.speed = 0; vehicle()?.velocity?.set(0, 0, 0); if (flat && plane.position.distanceTo(p) > 3) respawnPlayer(p.clone(), new THREE.Quaternion()); plane.position.copy(p); state._graceTimer = 0; };
    /** Free places round `c`. */
    const about = (c, far) => { const list = []; for (let i = 0; i < 240; i++) { const w = i * 2.4, r = far * (0.6 + 0.4 * (i % 7) / 6), p = new V(c.x + Math.sin(w) * r, flat ? ground : Math.max(c.y, box.min[1] + 130) + (i % 5 - 2) * 45, c.z + Math.cos(w) * r); if (inBox(p) && free(p, flat ? 6 : 14)) list.push(p); } return list; };
    for (const [i, kind] of kinds.entries()) {
        const r = { kind }; out.push(r);
        const start = [260, 420, 600].flatMap(far => about(mouth(m), far)).find(p => { if (!open(m.clone(), p)) return false; put(p); simulate(1); const well = !state._playerDown && !state.isGameOver; state._playerDown = state.isGameOver = false; return well; }); if (!start) { r.why = 'nowhere to stand'; r.mouth = mouth(m).toArray(); continue; } put(start); simulate(1);
        const begin = () => { for (const u of [...airUnits]) if (u.helper) u.hp = 0; put(start); simulate(1); return duel.begin(i); };
        const watch = (feat, where, n = 1500) => { let hurt = 0, t = 0; for (; t < n && duel.feat === feat; t++) { put(where(t) ?? start); state.planeHP = state.maxHP; const blow = duel.blowNow; duel.step(1); if (!blow && state.planeHP < state.maxHP) hurt++; } state.planeHP = state.maxHP; return { hurt, won: feat.won, state: duel.state, t }; };
        let feat = begin(); if (!feat || feat.kind !== kind) { r.why = 'did not begin'; r.got = feat?.kind; continue; }
        const at = feat.spec.at, spots = feat.spots; r.at = at.length; r.say = !!feat.say;
        if (kind === 'cover') { const a = watch(feat, () => start), f2 = begin(), b = watch(f2, () => f2.spots?.[0]); r.ok = a.hurt > 0 && !b.hurt && f2.won; Object.assign(r, { a, b, spots: spots.length }); }
        else if (kind === 'floor') { const y = feat.spec.y, a = watch(feat, () => new V(start.x, feat.spec.down ? y + 25 : y - 25, start.z)), f2 = begin(), b = watch(f2, () => new V(start.x, f2.spec.down ? y - 25 : y + 25, start.z)); r.ok = a.hurt > 1 && !b.hurt && y > box.min[1] + 60 && y < box.max[1] - 60; Object.assign(r, { a, b }); }
        else if (kind === 'jets') { const a = watch(feat, () => at[0].clone().setY(flat ? ground : at[0].y + 40)), f2 = begin(), away = about(mouth(m), 300).find(p => f2.spec.at.every(q => Math.hypot(p.x - q.x, p.z - q.z) > 90)), b = watch(f2, () => away); r.ok = a.hurt > 0 && !!away && !b.hurt; Object.assign(r, { a, b }); }
        else if (kind === 'wires') { const mid = at[0].clone().add(at[1]).multiplyScalar(0.5), a = watch(feat, () => mid), f2 = begin(), b = watch(f2, () => mid.clone().setY(mid.y + 90)); r.ok = a.hurt > 0 && !b.hurt; Object.assign(r, { a, b }); }
        else if (kind === 'sweep') { const a = watch(feat, () => start), f2 = begin(), b = watch(f2, t => new V(start.x, start.y + 34 * Math.sin(t / 26), start.z)); r.ok = a.hurt > 0 && b.hurt <= 2; Object.assign(r, { a, b }); }
        else if (kind === 'pull') { let p = null; const near = about(at[0] ?? mouth(m), 150)[0] ?? start, f1 = feat; let n = 0, hurt = 0; put(near); for (; n < 900 && duel.feat === f1; n++) { state._graceTimer = 0; state.speed = 0; state.planeHP = state.maxHP; p = plane.position.clone(); duel.step(1); if (state.planeHP < state.maxHP) hurt++; } const f2 = begin(), b = watch(f2, () => start); r.ok = (hurt > 0 || p.distanceTo(at[0] ?? mouth(m)) < near.distanceTo(at[0] ?? m) - 20) && !b.hurt && f2.won; Object.assign(r, { hurt, n, b }); }
        else if (kind === 'feed') { const open = at.every(q => about(q, 170).some(p => p.distanceTo(q) > 60 && [0.25, 0.5, 0.75].every(k => free(p.clone().lerp(q, k), 2)))), fed = duel.blow(1, 'bullet', { echo: false }); let k = 0; const a = watch(feat, t => (t % 30 < 15 ? start : at[Math.floor(t / 30) % at.length]), 400); const f2 = begin(), b = watch(f2, () => start, 3200); r.ok = open && fed < 0.2 && a.won && a.state === 'stagger' && !f2.won; Object.assign(r, { open, fed, a, b, k }); if (flat || !a.won) r.note = 'flown through'; }
        else if (kind === 'helpers') { const run = (f, kill) => { let t = 0; for (; t < 2600 && duel.feat === f; t++) { put(start); state.planeHP = state.maxHP; simulate(1); if (kill) for (const u of airUnits) if (u.helper && t % 40 === 0) { u.hp = 0; u.group.visible = false; } } return { t, won: f.won }; }; const a = run(feat, true), f2 = begin(), b = run(f2, false); r.ok = a.won && !f2.won && b.t < 2600; Object.assign(r, { a, b }); }
        else if (kind === 'lure') { const stand = q => { mouth(m); const d = q.clone().sub(m); for (const k of [1.35, 1.6, 2, 0.6, 0.8, 2.6]) for (const dy of [0, 15, -15, 30, -30]) { const p = m.clone().addScaledVector(d, k); p.y += dy; if (flat) p.y = ground; if (inBox(p) && p.distanceTo(m) < range && free(p, flat ? 6 : 12)) return p; } return null; }; const where = () => at.map(stand).find(Boolean); r.can = !!where(); const a = watch(feat, () => where()); r.ok = r.can && a.won && a.state === 'stagger'; Object.assign(r, { a }); }
    }
    return out;
};

/** The same for the giants: each on the island he comes up from. */
async function islands() {
    const page = await open('seed=4242&autostart', { bossMode: 'hard', freakyMode: true });
    const out = await page.evaluate(async () => {
        const B = await import('/src/entities/bosses.js'), { ISLAND_FEATS } = await import('/src/entities/bossDuels.js'), { simulate } = await import('/src/game/simulation.js'), { state } = await import('/src/state.js'), { plane } = await import('/src/player/plane.js'), { airUnits } = await import('/src/entities/registry.js'), { setRules } = await import('/src/game/rules.js'), { heightAt } = await import('/src/world/terrain.js');
        setRules({ ace: false, interceptors: false, roamingFighters: false }); const all = {};
        const safe = () => { state.isGameOver = state._playerDown = false; state.planeHP = state.maxHP; state.speed = 0.01; };
        for (const kind of Object.keys(ISLAND_FEATS)) {
            let u = null; for (let k = 0; k < 8 && !u; k++) { safe(); plane.position.set((k % 3 - 1) * 1500, 140, (k % 2 - 0.5) * 2400); u = B.spawnBoss(kind); } if (!u) { all[kind] = [{ note: 'no spot on this map' }]; continue; }
            for (let k = 0; k < 400; k++) { safe(); plane.position.set(u.group.position.x + 500, 140, u.group.position.z); simulate(1); }
            const ground = (x, z) => Math.max(heightAt(x, z), -49.5); const hidden = (a, b) => { for (let i = 1; i < 30; i++) { const k = i / 30; if (ground(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k) > a.y + (b.y - a.y) * k) return true; } return false; };
            const mouth = o => (u.boss.model.emitters?.[0] ?? u.boss.model.emitter).getWorldPosition(o);
            try { all[kind] = await window.__tryFeats({ duel: u.boss.duel, mouth, free: (p, r) => p.y - r > ground(p.x, p.z) && p.y < 147, box: { min: [-1900, -50, -1900], max: [1900, 150, 1900] }, kinds: ISLAND_FEATS[kind].map(f => f.kind), open: (a, b) => !hidden(a, b) }); } catch (e) { all[kind] = [{ note: e.message }]; }
            u.boss.phases._debugFinish?.(); u.hp = 0; const i = airUnits.indexOf(u); if (i >= 0) airUnits.splice(i, 1); u.group.removeFromParent(); for (let k = 0; k < 150; k++) { safe(); simulate(1); }
        }
        return all;
    });
    for (const [kind, two] of Object.entries(out)) for (const [i, f] of two.entries()) if (f.note === 'no spot on this map') console.log(`     ${kind}: ${f.note}`); else check(`${kind}: ${f.kind} ${i + 1} hurts who does nothing, and can be got out of`, f.ok, f);
    if (process.argv.includes('--verbose')) console.log(JSON.stringify(out));
    await page.context().close();
}

/** The giants of the Plot: each strikes, is broken by gun and missile, and is a normal one without the mode. */
async function giants() {
    const page = await open('seed=4242&autostart', { bossMode: 'hard', freakyMode: true });
    const out = await page.evaluate(async () => {
        const B = await import('/src/entities/bosses.js'), { GIANTS } = await import('/src/entities/bossDuels.js'), { simulate } = await import('/src/game/simulation.js'), { state } = await import('/src/state.js'), { plane } = await import('/src/player/plane.js'), { airUnits } = await import('/src/entities/registry.js'), { beginHits } = await import('/src/combat/hits.js'), { setSetting } = await import('/src/core/settings.js'), { setRules } = await import('/src/game/rules.js'), { heightAt } = await import('/src/world/terrain.js');
        setRules({ ace: false, interceptors: false, roamingFighters: false }); const all = {}; let u = null; const a = 0.6;
        const hold = () => { state.isGameOver = false; state._playerDown = false; state.planeHP = state.maxHP; if (u) { plane.position.set(u.group.position.x + Math.sin(a) * 330, Math.max(heightAt(u.group.position.x + Math.sin(a) * 330, u.group.position.z + Math.cos(a) * 330) + 60, u.group.position.y + 30), u.group.position.z + Math.cos(a) * 330); } state.speed = 0.01; };
        const gone = () => { if (u) { u.boss.phases._debugFinish?.(); u.hp = 0; const i = airUnits.indexOf(u); if (i >= 0) airUnits.splice(i, 1); u.group.removeFromParent(); } for (let k = 0; k < 150; k++) { hold(); simulate(1); } u = null; };
        for (const kind of Object.keys(B.BOSS_TYPES)) {
            if (kind !== 'kaiju') setSetting('bossMode', 'hard');
            hold(); for (let k = 0; k < 8 && !u; k++) { plane.position.set((k % 3 - 1) * 1500, 200, (k % 2 - 0.5) * 2400); u = B.spawnBoss(kind); } if (!u) { all[kind] = { note: 'no spot on this map' }; continue; }
            const d = u.boss.duel, blows = new Set(); let hits = 0, fell = null, own = 0; if (!d) { all[kind] = { note: 'no duel' }; gone(); continue; }
            for (let t = 0; t < 2000; t++) { hold(); const before = state.planeHP; simulate(1); if (state.planeHP < before) hits++; if (d.blowNow) blows.add(d.blowNow.kind); if (u.boss.attack) { own++; if (d.busy && d.blowNow) own += 1e6; } }
            d.rest(); for (let k = 0; k < 900 && fell === null; k++) { hold(); const part = u.boss.phases.parts[0] ?? u; if (k % 6 === 0) { const h = beginHits('bullet'); h.damage(part, 0.01); h.finish(); } if (k % 150 === 149) { const h = beginHits('missile'); h.damage(part, 0.01); h.finish(); } simulate(1); if (d.state === 'stagger') fell = k; }
            all[kind] = { blows: [...blows], hits, own, fell, tone: B.bossStatus()?.duel?.tone }; gone();
        }
        setSetting('bossMode', 'normal'); hold(); u = B.spawnBoss('alien') ?? B.spawnBoss('zombot'); all.normal = { duel: !!u?.boss.duel };
        return { all, kinds: Object.keys(GIANTS).length };
    });
    if (process.argv.includes('--verbose')) console.log(JSON.stringify(out));
    const { normal, ...all } = out.all;
    for (const [kind, r] of Object.entries(all)) if (r.note) console.log(`     ${kind}: ${r.note}`); else check(`${kind}: strikes his combos and his own attacks in turn, and gun and missile break his guard`, r.blows.length >= 1 && r.hits > 0 && r.own > 0 && r.own < 1e6 && r.fell !== null && r.tone === 'open', r);
    check('a giant for each script; in the normal mode he has no duel', out.kinds === Object.keys(all).length && !normal.duel && Object.values(all).filter(r => !r.note).length >= 7, normal);
    await page.context().close();
}

/** Not a test: how long a scripted pilot takes for each boss, normal and hard. It cannot be shot down, dodges nothing and does nothing about the feats. --only=bench */
async function bench() {
    const PILOTS = { christmas: flyHeli, fair: flyFair, rug: driveMission, barn: driveMission, desert: driveMission, stream: sailStream }, rows = [];
    const queue = PLACES.map(p => p.id).filter(id => canBeHard(id) && (!places || places.includes(id))).flatMap(place => ['normal', 'hard'].map(mode => ({ place, mode })));
    await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) {
        const { place, mode } = queue.shift(), page = await open(`toybox=${place}&seed=5&autostart&draw=classic`, { bossMode: mode });
        const r = await page.evaluate(async () => {
            const { _toyboxDebug: T } = await import('/src/toybox/index.js'), { simulate } = await import('/src/game/simulation.js'), { state } = await import('/src/state.js'), { onHook } = await import('/src/game/hooks.js'), { bossStatus } = await import('/src/entities/bosses.js');
            const is = s => s.boss ?? s.captain; for (let i = 0; i < 30; i++) simulate(1); for (let i = 0; i < 12 && !is(T.list[T.run.task]); i++) { T.skip(); for (let k = 0; k < 20; k++) simulate(1); }
            const { airUnits } = await import('/src/entities/registry.js'); let left = []; onHook('playerDown', () => { for (const [u, hp] of left) if (u.hp > 0) u.hp = hp; }); // (its own crashes do not count: hardmode gives him back his phase)
            window.__lost = 0; onHook('step', () => { left = airUnits.filter(u => u.isBoss || u.isPart).map(u => [u, u.hp]); if (state.planeHP < 5000) state.planeHP = state.maxHP = 1e4; window.__lost += Math.max(0, 1e4 - state.planeHP); state.planeHP = state.maxHP = 1e4; if (!window.__hp && bossStatus()) window.__hp = bossStatus().maxHp; }); return { kind: is(T.list[T.run.task]).kind, t: T.run.t, task: T.run.task };
        });
        const f = await page.evaluate(PILOTS[place] ?? flyMission, { limit: 420, skill: 0.7, only: r.task, more: ['barn', 'desert'].includes(place) ? `/tests/helpers/${place}Plans.js` : undefined }).catch(e => ({ error: e.message.slice(0, 90) }));
        const { hp, lost, t } = await page.evaluate(async () => ({ hp: window.__hp, lost: window.__lost, t: (await import('/src/toybox/index.js'))._toyboxDebug.run.t }));
        rows.push({ place, mode, kind: r.kind, seconds: Math.round(t - r.t), done: f.done, hp, lost: Math.round(lost), crashes: f.crashes, error: f.error }); console.log(JSON.stringify(rows.at(-1))); await page.context().close();
    } }));
}

const PARTS = { menu, blows, bosses, feats, islands, giants };
if (only?.includes('bench')) await bench();
for (const [name, run] of Object.entries(PARTS)) if (!only || only.includes(name)) await run().catch(e => check(name, false, e.message.slice(0, 300)));
check('no errors on any page', !errors.length, errors.slice(0, 5));
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
