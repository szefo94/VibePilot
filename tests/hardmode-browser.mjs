// Hardmode in a browser (src/game/hardmode.js, src/combat/duel.js): the choice in the menu, the blows against a pilot who dodges and one who
// does not, every Toybox boss with a duel armed in his own room, his guard broken, and the giants of the islands.
//   BROWSER_PATH=… node tests/hardmode-browser.mjs [--only=menu,blows,bosses,giants] [--places=room,whitebell] [--part=1/3] [--shots=DIR]
// The page's own loop is on hold: the simulation is stepped, so a run is the same on every machine.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { PLACES } from '../src/toybox/catalog.js';
import { canBeHard } from '../src/game/hardmode.js';
import { DUELS } from '../src/toybox/duels.js';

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

/** Every boss in his own room: armed, sees the player from somewhere, strikes; gun and missile bring him down on his knees; a crash gives him back his phase. */
async function bosses() {
    const machines = PLACES.filter(p => !canBeHard(p.id)).map(({ id }) => { const dir = new URL('../src/toybox/rooms/', import.meta.url), text = readdirSync(dir).filter(f => f.startsWith(id)).map(f => readFileSync(new URL(f, dir), 'utf8')).join(); return [id, text.match(/boss: \{ kind: '(\w+)'/)?.[1]]; });
    check('the bosses of the machine missions have no duel', machines.length === 12 && machines.every(([, kind]) => kind && !DUELS[kind]), machines);
    const met = new Set();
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
    const queue = PLACES.map(p => p.id).filter(id => canBeHard(id) && (!places || places.includes(id))), few = arg('part')?.split('/').map(Number); // --part=1/3
    const mine = few ? queue.filter((_, i) => i % few[1] === few[0] - 1) : queue;
    await Promise.all(Array.from({ length: 2 }, async () => { while (mine.length) {
        const place = mine.shift(); let page = await open(`toybox=${place}&seed=5&autostart`);
        const { drawn, jobs } = await page.evaluate(async () => { const { _toyboxDebug: T } = await import('/src/toybox/index.js'), { everyStage } = await import('/src/toybox/draw.js'), foe = s => s.boss ?? s.captain; return { drawn: T.list.filter(foe).map(s => foe(s).kind), jobs: everyStage(T.map).filter(foe).map(s => ({ id: s.id ?? null, needs: s.needs ?? null, kind: foe(s).kind })) }; });
        jobs.sort((a, b) => drawn.includes(b.kind) - drawn.includes(a.kind));
        for (const j of jobs) { met.add(j.kind); if (!DUELS[j.kind]) { check(`${j.kind} (${place}): the only one without a duel is the cat`, j.kind === 'cat'); continue; } await one({ place, ...j }, page).catch(e => check(`${j.kind} (${place})`, false, e.message.slice(0, 200))); page = undefined; }
    } }));
    if (!few && !places) check('no duel is without its boss', Object.keys(DUELS).every(k => met.has(k)), Object.keys(DUELS).filter(k => !met.has(k)));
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

const PARTS = { menu, blows, bosses, giants };
for (const [name, run] of Object.entries(PARTS)) if (!only || only.includes(name)) await run().catch(e => check(name, false, e.message.slice(0, 300)));
check('no errors on any page', !errors.length, errors.slice(0, 5));
await browser.close(); console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
