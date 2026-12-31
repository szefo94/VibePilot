// The plush clinic (src/toybox/rooms/clinic.js) in a browser: a scripted driver takes Pola the ambulance through all three
// stages (quests, ambulance tower defence, and Baron Fever's non-combat sequences), and each rule is checked by hand.
// Run with `npm run test:toybox-clinic`; -- --only=<part> runs one of mission, rules, lost, boss, screen.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveClinic } from './helpers/clinicDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8824), BASE = `http://localhost:${PORT}/index.html`;
const wait = ms => new Promise(r => setTimeout(r, ms));
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(more = '', language = 'en') {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(language => {
        localStorage.setItem('vibepilot_settings', JSON.stringify({ language, hintsSeen: 'kbm,touch,pad' }));
        localStorage.setItem('vibepilot_first_flight', '1');
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) window.__next = f; else f(t); });
    }, language);
    await page.goto(`${BASE}?toybox=clinic&seed=5&autostart${more}`);
    let ready = false;
    for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig, polaAmbulance: craft }, map, W] = await Promise.all(
            ['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/ambulance.js', 'toybox/rooms/clinicMap.js', 'combat/weapons.js'].map(m => import(`/src/${m}`))
        );
        const site = () => T.run.room.site;
        window.B = {
            T, keys, rig, craft, map, W, site,
            run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } },
            put(x, z, heading = 0) { Object.assign(rig.t, { x, z, heading, v: 0, vx: 0, vz: 0, px: 0, pz: 0, rate: 0 }); },
            care() { keys.fire = true; B.run(0.08); keys.fire = false; B.run(0.35); },
            pulse() { W.tryFireMissile(); B.run(0.45); },
            siren() { W.tryDeployFlares(); B.run(0.45); },
            next(n = 1) { for (let i = 0; i < n; i++) { T.skip(); B.run(0.2); } },
        };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story');
    const r = await page.evaluate(driveClinic, { limit: 560 });
    check('scripted driver finishes all 3 stages with stars', r.done && r.stars >= 1 && r.rescued === 4 && r.built >= 4 && r.mistakes === 0, { ...r, log: 0 });
    check('Baron Fever walked out and reached 36.6°C in twelve steps', r.temp === 36.6 && r.stepsDone === 12 && r.log.some(l => l.endsWith('2.2.cured')), r.log);
    const end = await page.evaluate(() => {
        B.run(4);
        const s = B.site();
        return { quilt: s.baron.quilt.visible, ice: s.baron.iceCap.visible, cheer: s.patients.filter(p => p.mode === 'cheer').length };
    });
    check('after cure Baron Fever wears his ice pack and quilt, and all 4 plushies cheer around him', end.quilt && end.ice && end.cheer === 4, end);
    await page.context().close();
}

async function rules() {
    const page = await open();
    const start = await page.evaluate(() => {
        const s = B.site(), { BED } = B.map, at = s.baron.root.position;
        return { sick: s.patients.filter(p => p.mode === 'sick').length, baron: Math.hypot(at.x - BED.x, at.z - BED.z), carrying: B.rig.carrying, props: Object.values(s.stations).every(v => v.group.visible && !v.glow.visible) };
    });
    check('starts with 4 sick plushies, Baron Fever in his armchair, the care pads already standing, ambulance empty', start.sick === 4 && start.baron < 50 && start.carrying === 0 && start.props, start);

    // Steering: Pola does not spin in place while parked, and turns cleanly once moving
    const steer = await page.evaluate(() => {
        B.put(0, -300, 0);
        B.keys.yawLeft = true; B.run(0.6); B.keys.yawLeft = false;
        const stillTurn = Math.abs(B.rig.t.heading);
        B.keys.throttleUp = true; B.keys.yawLeft = true; B.run(0.6); B.keys.throttleUp = false; B.keys.yawLeft = false;
        return { stillTurn, movingTurn: B.rig.t.heading };
    });
    check('ambulance does not turn in place when stopped, and turns smoothly while rolling', steer.stillTurn < 0.001 && steer.movingTurn > 0.25, steer);

    // Stage 1: pick up 2 plushies, verify max 2 aboard, deliver to clinic
    const rescue = await page.evaluate(() => {
        const { PATIENTS, CLINIC } = B.map;
        B.put(PATIENTS[0].x, PATIENTS[0].z + 40); B.care();
        B.put(PATIENTS[1].x, PATIENTS[1].z + 40); B.care();
        const full = B.rig.carrying;
        B.put(PATIENTS[2].x + 40, PATIENTS[2].z); B.care();
        const capped = B.rig.carrying;
        B.put(CLINIC.x, CLINIC.z); B.run(0.3);
        return { full, capped, afterDrop: B.rig.carrying, rescued: B.site().rescued };
    });
    check('ambulance carries up to 2 plushies and drops them off at the clinic tent', rescue.full === 2 && rescue.capped === 2 && rescue.afterDrop === 0 && rescue.rescued === 2, rescue);

    // Stage 2: stations are bought by driving onto a price tag, not with a key
    const shop = await page.evaluate(() => {
        B.next(); const s = B.site(), w = s.ward, { PADS } = B.map, v = s.pads[0], tea = v.tags.find(t => t.what === 'tea'), other = v.tags.find(t => t.what === 'bell'), money = w.supplies;
        B.put(PADS[0].x, PADS[0].z - 6); B.care(); B.care(); const byKey = w.towers[0].level;
        B.put(tea.x, tea.z); B.run(0.2); const preview = Math.round(v.circle.radius()), note = B.T.stage().note(), early = w.towers[0].level; B.run(0.5);
        const built = w.towers[0].kind, paid = money - w.supplies, colour = v.circle.material.color.getHex(), reach = Math.round(v.circle.radius()), solid = B.rig.blocks.some(b => b.x === PADS[0].x && b.z === PADS[0].z);
        B.put(other.x, other.z); B.run(1); const again = w.towers[0].kind; w.supplies = 200; const more = v.more[0]; B.put(more.x, more.z); B.run(0.8); const level = w.towers[0].level, wider = v.circle.radius() > reach;
        w.supplies = 5; const next = v.more[1]; B.put(next.x, next.z); B.run(0.8); const poor = w.towers[0].level, need = s.on?.need; w.towers[0].charge = 20; B.pulse();
        return { byKey, early, preview, note, built, paid, colour, reach, solid, again, level, wider, poor, need, charge: Math.round(w.towers[0].charge) };
    });
    check('no key buys a station; staying on a price tag does, after half a second, for its price', shop.byKey === 0 && shop.early === 0 && shop.built === 'tea' && shop.paid === 30 && shop.again === 'tea', shop);
    check('its dashed circle is as wide as it reaches, in its colour, and seen before it is bought', shop.preview === 155 && shop.reach === 155 && shop.colour === 0xe8862e && shop.wider, shop);
    check('a station is solid, the next level has a tag of its own, and too few supplies buy nothing', shop.solid && shop.level === 2 && shop.poor === 2 && shop.need > 0 && shop.charge > 95, shop);

    // Gates: driving onto the plate turns one, once; the arrows follow
    const gate = await page.evaluate(() => {
        const s = B.site(), g = s.ward.gates[0], was = g.shut; B.put(g.x, g.z); B.run(0.6); const once = g.shut; B.run(1.5); const stays = g.shut, arm = s.gates[0].lift.map(v => v < 0.2); B.put(g.x, g.z + 90); B.run(0.2); B.put(g.x, g.z); B.run(0.6);
        return { was, once, stays, arm, back: g.shut };
    });
    check('driving onto a lever plate turns its gate once, and again only after leaving it', gate.once === 1 - gate.was && gate.stays === gate.once && gate.arm[gate.once] && !gate.arm[1 - gate.once] && gate.back === gate.was, gate);
    await page.context().close();
}

async function lost() {
    const page = await open();
    const r = await page.evaluate(() => {
        B.next();
        const pts = B.T.result().points, bell = B.site().pads[7].tags.find(t => t.what === 'mint'); B.put(bell.x, bell.z); B.run(0.8); const one = B.site().ward.builtCount;
        B.put(-700, 640);
        let t = 0;
        while (!B.T.run.lost && t++ < 220) B.run(1);
        const dark = document.getElementById('toybox-lost').innerText;
        B.run(5);
        return { t, one, dark, task: B.T.run.task, losses: B.T.run.losses, health: B.site().ward.health, built: B.site().ward.builtCount, pts, now: B.T.result().points };
    });
    check('unguarded clinic eventually catches a cold and restarts only Stage 2, with an empty floor', r.t > 60 && r.one === 1 && r.task === 1 && r.losses === 1 && r.health === 100 && r.built === 0 && r.now < r.pts, r);
    await page.context().close();
}

async function boss() {
    const page = await open();
    const r = await page.evaluate(() => {
        B.next(2);
        const b = B.T.boss(), n = b.now, { STATIONS } = B.map, use = { fire: B.care, missile: B.pulse, flares: B.siren }, s = B.site();
        const until = (f, sec = 15) => { for (let i = 0; i < 60 * sec && !f(); i++) B.run(1 / 60); };
        until(() => n.mode !== 'walk'); const walked = n.mode, lit = n.shown;
        // Wrong pad in Phase 0 warns without resetting
        B.put(STATIONS.ice.x, STATIONS.ice.z); B.care();
        B.put(STATIONS.tea.x, STATIONS.tea.z); B.siren();
        const mistakesAfterWrong = n.mistakes, stepAfterWrong = n.proto.stepIndex;
        B.put(STATIONS.ecg.x, STATIONS.ecg.z); B.pulse();
        B.put(STATIONS.tea.x, STATIONS.tea.z); B.siren();
        const phase0Temp = n.temp;
        until(() => n.phase === 1 && n.mode === 'play'); const p1Ready = n.phase === 1 && n.mode === 'play', hidden = !n.shown;
        // A germ on the pad has to go first, and using the pad under it is no mistake
        const first = STATIONS[n.expected]; s.ward.spit(first.x, first.z); B.put(first.x, first.z); const m0 = n.mistakes; use[first.act](); const blocked = n.proto.stepIndex === 0 && n.mistakes === m0;
        for (let i = 0; i < 8 && n.blocked(first); i++) B.care(); const freed = !n.blocked(first); if (n.proto.stepIndex === 0) use[first.act](); const went = n.proto.stepIndex === 1;
        // A wrong pad starts the order again, and shows the right one
        const wrong = Object.values(STATIONS).find(o => o.id !== n.expected && o.id !== 'heart'); B.put(wrong.x, wrong.z); for (let i = 0; i < 8 && n.blocked(wrong); i++) B.care(); if (n.mistakes === m0) use[wrong.act]();
        const resetOk = n.proto.stepIndex === 0, told = (B.run(0.1), n.shown);
        // He sneezes onto the pads by and by
        B.put(0, 400); let sneezed = 0; until(() => (sneezed = s.ward.germs.length) > 0, 20);
        return { walked, lit, mistakesAfterWrong, stepAfterWrong, phase0Temp, p1Ready, hidden, blocked, freed, went, resetOk, told, sneezed };
    });
    check('Baron Fever walks to the middle, and the first three pads are shown one by one', r.walked === 'play' && r.lit && r.mistakesAfterWrong === 1 && r.stepAfterWrong === 1 && r.phase0Temp < 40.5, r);
    check('then the order has to be remembered; a mistake starts it again and shows the next pad', r.p1Ready && r.hidden && r.resetOk && r.told, r);
    check('he sneezes germs onto the pads, and one has to be soothed before the pad works', r.blocked && r.freed && r.went && r.sneezed > 0, r);
    await page.context().close();
}

async function screen() {
    const page = await open('', 'pl');
    await page.setViewportSize({ width: 844, height: 390 });
    await page.evaluate(() => { window.__hold = false; const f = window.__next; if (f) window.requestAnimationFrame(f); });
    await wait(900);
    const text = await page.evaluate(() => document.body.innerText);
    check('Polish screen text renders without leaking English', /pluszak|klinik|karet/i.test(text) && !/plushie|clinic tent/i.test(text), text.replace(/\s+/g, ' ').slice(0, 160));
    await page.context().close();
}

const PARTS = { mission, rules, lost, boss, screen };
try {
    await Promise.all(Object.entries(PARTS).filter(([name]) => !only || name === only).map(([, part]) => part()));
} catch (e) {
    check('the test ran through', false, String(e).slice(0, 400));
}
check('no errors on the page', !errors.length, errors);
await browser.close();
console.log(failures ? `\n${failures} failure(s)` : '\nAll good');
process.exit(failures ? 1 : 0);
