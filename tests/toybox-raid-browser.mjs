// The raid under the World Tree (src/toybox/rooms/raid*.js) in a browser: its camps by hand, all five bosses phase by phase, the talking
// heads, and whole missions by the scripted pilot, with each captain that may be drawn.
// Run with `npm run test:toybox-raid`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
//   node tests/toybox-raid-browser.mjs --only=tin,lord --shots=DIR   some of the parts only; also saves screenshots
//   parts: tin, road, frost, nightcap, rogal, stove, lord, talk, one, two, three (the last three: whole missions)
/* global B: writable -- the page's own helpers, set by open() */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium, devices } from 'playwright-core';
import { flyMission } from './helpers/toyboxPilot.mjs';

const shots = process.argv.find(a => a.startsWith('--shots='))?.slice(8), PORT = Number(process.env.TEST_PORT ?? 8811), BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [], check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

/** A page in the valley with its own loop on hold, and helpers in window.B. */
async function open(draw = '', context = { ...(shots ? { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 } : { viewport: { width: 640, height: 400 } }) }) {
    const page = await (await browser.newContext(context)).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
        localStorage.setItem('vibepilot_first_flight', '1');
        const raf = window.requestAnimationFrame.bind(window), waiting = [];
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) waiting.push(f); else f(t); });
        window.__release = () => { window.__hold = false; waiting.splice(0).forEach(f => raf(f)); };
    });
    await page.goto(`${BASE}?toybox=raid&seed=5&autostart${draw && `&draw=${draw}`}`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { beginHits }, { airUnits, bullets }, { groundLevel: F }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'combat/hits.js', 'entities/registry.js', 'config.js'].map(m => import(`/src/${m}`)));
        window.B = { T, F, state, plane, airUnits, park: [-560, 420, 700], raid: () => T.run.room.raid, named: name => [...airUnits].filter(u => u.hp > 0 && u.name === name),
            run(sec) { for (let i = 0; i < sec * 60; i++) { plane.position.set(B.park[0], F + B.park[1], B.park[2]); state.planeHP = 100; state._graceTimer = 5; simulate(1); } },
            skipTo(n) { while (T.run.task < n) { T.skip(); B.run(0.1); } B.run(0.5); },
            until(ok, sec = 60) { let n = 0; while (!ok() && n++ < sec * 5) B.run(0.2); return n / 5; },
            kill(name) { for (const u of B.named(name)) B.hit(u, 999); },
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

/** First camp: the bugle, the mender, the banner. */
async function tin() {
    const { page, shot } = await open('frost');
    const start = await page.evaluate(() => { B.run(1); const r = B.raid(); return { hold: r.hold, foes: B.T.units().length, lord: r.figure('archimoth').visible, captains: ['frost', 'rogal'].map(k => r.figure(k).visible), said: document.querySelector('.qc-name').textContent }; });
    check('from the first second: the lord and both captains of this flight stand in the valley', start.lord && start.captains.every(Boolean) && start.hold === 100 && !start.foes, start);
    await shot('rajd-1-dolina', [-560, 300, 960], [20, 170, -300]); await shot('rajd-2-szafa', [-150, 120, 560], [110, 130, 900]); await shot('rajd-3-drzewo', [-250, 230, 30], [0, 300, -600]); await shot('rajd-obozy', [-150, 330, 640], [40, 40, 100]);
    const horn = await page.evaluate(() => { B.to(B.T.goal()); B.run(6); return { eager: B.raid().eager, teddies: B.named('Moth-eaten teddy').length }; });
    check('teddies: blown, the bugle makes the soldiers faster, and the first come at once', horn.eager > 10 && horn.teddies === 3, horn);
    await page.evaluate(() => B.run(9)); await shot('rajd-4-misie', [-190, 95, 520], [-260, 45, 620]); await shot('rajd-zolnierze', [-260, 90, 600], [-325, 60, 480]);
    const sewn = await page.evaluate(() => { B.until(() => B.named('Mender').length); B.run(5); const n = B.named('Moth-eaten teddy').length, m = B.named('Mender')[0]; B.hit(B.named('Moth-eaten teddy').sort((a, b) => a.group.position.distanceTo(m.group.position) - b.group.position.distanceTo(m.group.position))[0], 999); B.run(1); return { before: n, dead: B.named('Moth-eaten teddy').length }; });
    await shot('rajd-5-cerowaczka', [-40, 90, 560], [-60, 40, 700]);
    const again = await page.evaluate(() => { B.until(() => B.raid().told, 8); return !!B.raid().told; });
    check('teddies: the mender sews one up again', again, sewn);
    const gate = await page.evaluate(() => { B.kill('Mender'); const at = B.raid().hold; B.run(14); return { was: at, now: B.raid().hold, task: B.T.run.task }; });
    check('teddies: at the gate they beat on it', gate.now < gate.was, gate);
    const lost = await page.evaluate(() => { const sec = B.until(() => B.T.run.losses, 120), l = B.T.run.losses; B.run(5); return { sec, losses: l, hold: B.raid().hold, task: B.T.run.task }; });
    check('without a pilot the camp falls, and only that phase begins again', lost.losses === 1 && lost.hold === 100 && lost.task === 0, lost);
    const moths = await page.evaluate(() => { B.skipTo(1); B.until(() => B.T.units().some(u => u.sat), 40); B.run(4); const was = B.raid().hold, u = B.T.units().find(o => o.sat); B.go([u.group.position.x + 20, u.group.position.y - B.F, u.group.position.z], 0.15); return { task: B.T.run.task, was, sat: u.sat }; });
    check('moths: they eat the banner, and a plane flying past blows them off', moths.task === 1 && moths.was < 100 && !moths.sat, moths);
    await page.evaluate(() => B.run(9)); await shot('rajd-6-sztandar', [-240, 215, 460], [-305, 175, 372]);
    await page.context().close();
}

/** Second and third camp up to the lord. */
async function road() {
    const { page, shot } = await open('frost,stove');
    const yarn = await page.evaluate(() => { B.run(0.5); B.skipTo(3); const m = B.raid(); B.to(B.T.goal()); B.until(() => m.players.some(d => d.wrapped), 50); B.run(0.3); return { camp: m.camp, wrapped: m.players.filter(d => d.wrapped).length, cocoons: B.named('Cocoon').length, sec: B.T.run.times[3] }; });
    check('spiders: they wind a drummer in', yarn.camp === 1 && yarn.wrapped >= 1 && yarn.cocoons === yarn.wrapped, yarn);
    await shot('rajd-7-pajaki', [180, 150, 190], [270, 85, 90]);
    const free = await page.evaluate(() => { const m = B.raid(); for (const u of B.named('Cocoon')) B.hit(u, 99); B.run(0.1); const w = m.players.filter(d => d.wrapped).length, at = m.drum.root.position.clone(); at.y += 52; const s = B.named('Yarn spider')[0]; B.to(at); const p = s.group.position.clone(); B.run(2); return { w, moved: p.distanceTo(s.group.position) }; });
    check('spiders: shot open he is free; the great drum makes them stagger', free.w === 0 && free.moved < 1, free);
    const giants = await page.evaluate(() => { B.skipTo(4); B.until(() => (B.named('Patchwork giant')[0]?.s ?? 0) > 210, 40); const g = B.named('Patchwork giant')[0], was = g.s, at = B.raid().drum.root.position.clone(); at.y += 52; B.to(at); B.run(1.2); return { was, now: g.s }; });
    check('giants: the great drum throws them back', giants.now < giants.was - 60, giants);
    await shot('rajd-8-olbrzymy', [90, 130, 130], [-50, 75, 290]);
    const burst = await page.evaluate(() => { B.hit(B.named('Patchwork giant')[0], 9999); B.run(1.2); return B.named('Moth-eaten teddy').length; });
    check('giants: each bursts into three', burst === 3, burst);
    const roots = await page.evaluate(() => { B.skipTo(6); const m = B.raid(); B.to(B.T.goal()); B.until(() => m.fires.filter(f => f.lit).length > 1, 40); const n = m.fires.filter(f => f.lit).length, was = m.hold; B.run(2); return { n, was, hold: m.hold, camp: m.camp }; });
    check('coals: they set the roots on fire, and the tree suffers', roots.n === 2 && roots.hold < roots.was && roots.camp === 2, roots);
    await shot('rajd-9-korzenie', [150, 215, -290], [-30, 120, -480]);
    const dew = await page.evaluate(async () => { const { GROVE } = await import('/src/toybox/rooms/raidMap.js'), m = B.raid(), f = m.fires.find(o => o.lit), n = m.fires.filter(o => o.lit).length; B.go([f.at.x, 150, f.at.z]); const dry = f.lit; B.go([GROVE.pond[0], 140, GROVE.pond[1]]); B.go([f.at.x, 150, f.at.z]); return { dry, wet: f.lit, n }; });
    check('coals: only with dew from the spring does a fire go out', dew.dry && !dew.wet, dew);
    const wyrms = await page.evaluate(() => { B.skipTo(7); B.run(3); const u = B.airUnits.find(o => o.name === 'Coat-hanger wyrm'), hard = B.hit(u, 5); for (const j of u.jars) B.hit(j.unit, 99); B.run(0.2); return { hard, soft: B.hit(u, 1), flies: B.raid().flies }; });
    check('wyrms: hurt only when their jars are gone, and the fireflies are free', wyrms.hard === 0 && wyrms.soft > 0 && wyrms.flies === 3, wyrms);
    const at = await page.evaluate(() => { const u = B.airUnits.filter(o => o.name === 'Coat-hanger wyrm')[1].group.position; return [u.x, u.y - B.F, u.z]; }); await shot('rajd-10-wieszaki', [at[0] * 1.35, at[1] + 40, at[2] + 150], at);
    await page.context().close();
}

const boss = (draw, stage) => async () => {
    const { page, shot } = await open(draw), id = draw.split(',')[0];
    const first = await page.evaluate(n => { B.run(0.5); B.skipTo(n); B.run(5); const b = B.T.boss(); return { name: b.unit.name, phase: b.fight.index, hurt: b.parts ? B.hit(b.unit, 3) : null }; }, stage);
    check(`${id}: he comes, and behind his parts nothing hurts him`, first.phase === 0 && !first.hurt, first);
    const near = async (name, up = 70, far = 210) => { const [x, y, z, dx, dz] = await page.evaluate(() => { const g = B.T.boss().unit.group, a = g.rotation.y + 0.35; return [g.position.x, g.position.y - B.F, g.position.z, Math.sin(a), Math.cos(a)]; }); await shot(name, [x + dx * far, y + up + 40, z + dz * far], [x, y + up, z]); };
    await near(`rajd-boss-${id}-1`);
    const second = await page.evaluate(() => { const b = B.T.boss(); if (b.parts) for (const o of b.parts) B.hit(o.unit, 999); else for (let i = 0; i < 60; i++) B.hit(b.unit, 5); B.run(1.5); return { phase: b.fight.index, hurt: B.hit(b.unit, 1), note: b.fight.note() }; });
    check(`${id}: the second phase`, second.phase === 1, second);
    const steps = {
        frost: () => page.evaluate(() => { const b = B.T.boss(), was = B.park, hard = B.hit(b.unit, 9); const e = b.ember.at.clone(); B.park = [e.x, e.y - B.F, e.z]; B.run(0.1); const held = b.ember.held; B.park = [b.chest.x + 80, b.chest.y - B.F, b.chest.z]; B.run(0.5); B.park = was; return hard === 0 && held && b.fight.index === 2; }),
        nightcap: () => page.evaluate(() => { const b = B.T.boss(); B.run(3); const hard = B.hit(b.unit, 9); B.fire(b.rope.at); B.run(2); return hard === 0 && b.fight.index === 2; }),
        rogal: () => page.evaluate(() => { const b = B.T.boss(); B.until(() => b.marked() > 0, 20); const m = b.marked(); B.to(b.skin.at); const gone = b.marked() === 0; for (let i = 0; i < 60; i++) B.hit(b.unit, 9); B.run(1); return m > 0 && gone && b.fight.index === 2; }),
        stove: () => page.evaluate(() => { const b = B.T.boss(), was = B.park; B.park = [160, 200, 420]; B.until(() => b.wide() < 0.1, 9); const shut = B.hit(b.unit, 5); B.until(() => b.wide() > 0.9, 20); const open = B.hit(b.unit, 5); for (let i = 0; i < 60; i++) B.hit(b.unit, 9); B.run(1); B.park = was; return shut === 0 && open > 0 && b.fight.index === 2; }),
    };
    if (id === 'frost' || id === 'nightcap') { await page.evaluate(() => B.run(2)); await near(`rajd-boss-${id}-2`); }
    check(`${id}: what the hint says opens the last phase`, await steps[id]());
    await page.evaluate(() => B.run(1.5)); await near(`rajd-boss-${id}-3`);
    const won = await page.evaluate(n => { const b = B.T.boss(); B.until(() => { B.hit(b.unit, 60); return B.T.run.task > n; }, 30); B.run(1); return { task: B.T.run.task, frame: document.getElementById('boss-frame')?.offsetParent !== null }; }, stage);
    check(`${id}: he falls, and the raid goes on`, won.task === stage + 1, won);
    await page.context().close();
};

async function lord() {
    const { page, shot } = await open('frost');
    const first = await page.evaluate(() => { B.run(0.5); B.skipTo(8); B.run(6); const b = B.T.boss(); return { phase: b.fight.index, hurt: B.hit(b.unit, 5), parts: b.parts.length, flies: B.raid().flies }; });
    check('lord: three lanterns keep him whole', first.phase === 0 && first.hurt === 0 && first.parts === 3, first);
    await shot('rajd-11-arcycma', [90, 200, 40], [0, 215, -240]);
    const wings = await page.evaluate(() => { const b = B.T.boss(); for (const o of b.parts) B.hit(o.unit, 999); B.run(0.3); B.until(() => b.wings() < 0.1, 12); const shut = B.hit(b.unit, 5); B.until(() => b.wings() > 0.9, 12); return { phase: b.fight.index, shut, open: B.hit(b.unit, 5) }; });
    check('lord: only spread wings can be hurt', wings.phase === 1 && wings.shut === 0 && wings.open > 0, wings);
    await shot('rajd-12-skrzydla', [110, 200, 60], [0, 200, -240]);
    const climbs = await page.evaluate(() => { const b = B.T.boss(); B.until(() => { if (b.wings() > 0.6) B.hit(b.unit, 20); return b.fight.index === 2; }, 60); B.run(20); return { phase: b.fight.index, up: b.climbed(), armed: b.calls.filter(q => q.trigger.armed).length }; });
    check('lord: he climbs the World Tree', climbs.phase === 2 && climbs.up > 0.2 && climbs.armed === 3, climbs);
    await shot('rajd-13-wspinaczka', [150, 330, -210], [0, 330, -560]);
    const lost = await page.evaluate(() => { const b = B.T.boss(); b.climbTo(0.995); B.run(1); const n = B.T.run.losses; B.run(5); return { n, up: b.climbed(), phase: b.fight.index, armed: b.calls.filter(q => q.trigger.armed).length }; });
    check('lord: if he reaches the light it is lost, and he begins his climb again', lost.n === 1 && lost.up < 0.2 && lost.phase === 2 && lost.armed === 3, lost);
    const bound = await page.evaluate(() => { const b = B.T.boss(); B.run(8); const was = b.climbed(); B.to(b.calls[0].trigger.at); B.run(2); return { was, now: b.climbed() }; });
    check('lord: a horn, and the fireflies hold him', bound.now < bound.was, bound); await shot('rajd-14-swietliki', [120, 300, -290], [0, 260, -560]);
    const burnt = await page.evaluate(() => { const b = B.T.boss(); B.to(b.calls[1].trigger.at); B.run(1); B.to(b.calls[2].trigger.at); B.run(4); return { phase: b.fight.index, hurt: B.hit(b.unit, 5) }; });
    check('lord: three horns bring him down with burnt wings', burnt.phase === 3 && burnt.hurt > 0, burnt); await shot('rajd-15-spalone', [80, 230, -310], [0, 200, -520]);
    const won = await page.evaluate(() => { const b = B.T.boss(); B.until(() => { B.hit(b.unit, 60); return B.T.run.done; }, 40); B.run(4); return { done: B.T.run.done, left: B.airUnits.filter(u => u.hp > 0).map(u => u.name) }; });
    check('lord: he falls, and the raid is won', won.done && !won.left.length, won);
    await page.context().close();
}

/** The talking heads: everybody has a face and a line, and on screen they type it out, on a computer and on a phone, in Polish. */
async function talk() {
    const { page } = await open('frost', { viewport: { width: 1280, height: 720 }, deviceScaleFactor: shots ? 2 : 1, locale: 'pl-PL' });
    const cast = await page.evaluate(async () => { const { CAST, TALK } = await import('/src/toybox/rooms/raidTalk.js'), { faceOf, drawPortrait } = await import('/src/ui/portraits.js'), c = Object.assign(document.createElement('canvas'), { width: 1600, height: 464 }), x = c.getContext('2d'), one = Object.assign(document.createElement('canvas'), { width: 400, height: 464 }), wide = Object.assign(c, { height: 928 });
        Object.values(CAST).forEach((s, i) => { drawPortrait(one.getContext('2d'), faceOf(s), { t: 1.1 + i, open: i % 2 ? 0.7 : 0.1, mood: ['calm', 'glad', 'calm', 'angry', 'glad', 'angry', 'glad', 'angry'][i], color: s.color, still: true }); x.drawImage(one, i % 4 * 400, i > 3 ? 464 : 0); });
        return { faces: Object.values(CAST).map(faceOf), stages: B.T.map.stages.flatMap(s => s.from ?? [s]).map(s => s.id ?? s.kind).filter(k => !TALK[k]?.[0]?.length), pic: wide.toDataURL('image/png') }; });
    check('talk: eight faces, and somebody to announce every phase', new Set(cast.faces).size === 8 && !cast.faces.includes('ace') && !cast.stages.length, { faces: cast.faces, stages: cast.stages });
    if (shots) writeFileSync(`${shots}/rajd-glowy.png`, Buffer.from(cast.pic.split(',')[1], 'base64'));
    await page.evaluate(() => { B.run(0.2); window.__release(); }); await wait(3500);
    const said = await page.evaluate(() => { const c = document.getElementById('quest-comms'); return { up: !c.hidden && c.offsetWidth > 100, who: c.querySelector('.qc-name').textContent, text: c.querySelector('.qc-text').textContent }; });
    check('talk: Grandmother Moss tells what is at stake, in Polish', said.up && said.who === 'BABCIA MECH' && said.text.startsWith('Pilocie'), said);
    if (shots) await page.screenshot({ path: `${shots}/rajd-rozmowa.png` });
    await page.context().close();
    const { page: small } = await open('frost', { ...devices['iPhone 14 landscape'], defaultBrowserType: undefined, locale: 'pl-PL' });
    await small.evaluate(() => { B.run(0.2); window.__release(); }); await wait(2500);
    const order = await small.evaluate(() => { const up = id => !document.getElementById(id).hidden, was = up('first-flight-hint') && !up('quest-comms'); document.querySelector('#first-flight-hint button').click(); return was; }); await wait(4000);
    check('talk: on a phone nobody speaks behind the controls hint', order);
    const fits = await small.evaluate(() => { const r = document.getElementById('quest-comms').getBoundingClientRect(); return { left: r.left, top: r.top, right: innerWidth - r.right, bottom: innerHeight - r.bottom, w: r.width }; });
    check('talk: on a phone the panel is on the screen', fits.w > 100 && Object.values(fits).every(v => v >= 0), fits); if (shots) await small.screenshot({ path: `${shots}/rajd-telefon.png` });
    await small.context().close();
}

async function mission(draw, skill) {
    const { page } = await open(draw), r = await page.evaluate(flyMission, { limit: 900, skill });
    check(`mission with ${draw}, skill ${skill}: the scripted pilot finishes it`, r.done && r.stars >= 1, r);
    await page.context().close();
}

const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(','), parts = { tin, road, frost: boss('frost', 2), nightcap: boss('nightcap', 2), rogal: boss('rogal', 5), stove: boss('stove', 5), lord, talk, one: () => mission('frost,rogal', 1), two: () => mission('nightcap,stove', 0.7), three: () => mission('nightcap,rogal', 1) };
for (const [name, part] of Object.entries(parts)) if (!only || only.includes(name)) await part().catch(e => check(`${name}: runs to its end`, false, e.message.slice(0, 300)));
check('no errors in the page', !errors.length, errors.slice(0, 5));
await browser.close(); server.kill();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
