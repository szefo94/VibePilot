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
    const r = await page.evaluate(driveClinic, { limit: 420 });
    check('scripted driver finishes all 3 stages with stars and zero losses', r.done && r.stars >= 2 && r.losses === 0 && r.rescued === 4 && r.built >= 3 && r.mistakes === 0, { ...r, log: 0 });
    check('Baron Fever walked out, echoed sequences, and reached 36.6°C', r.temp === 36.6 && r.stepsDone === 12 && r.log.some(l => l.endsWith('2.2.cured')), r.log);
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
        const s = B.site();
        return { sick: s.patients.filter(p => p.mode === 'sick').length, baronX: Math.round(s.baron.root.position.x), carrying: B.rig.carrying };
    });
    check('starts with 4 sick plushies, Baron Fever in his armchair, ambulance empty', start.sick === 4 && start.baronX === -470 && start.carrying === 0, start);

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
        B.put(PATIENTS[0].x, PATIENTS[0].z - 35); B.care();
        B.put(PATIENTS[1].x, PATIENTS[1].z - 35); B.care();
        const full = B.rig.carrying;
        B.put(PATIENTS[2].x, PATIENTS[2].z - 35); B.care();
        const capped = B.rig.carrying;
        B.put(CLINIC.x, CLINIC.z); B.run(0.3);
        return { full, capped, afterDrop: B.rig.carrying, rescued: B.site().rescued };
    });
    check('ambulance carries up to 2 plushies and drops them off at the clinic tent', rescue.full === 2 && rescue.capped === 2 && rescue.afterDrop === 0 && rescue.rescued === 2, rescue);

    // Stage 2: build, upgrade, recharge aid stations
    const td = await page.evaluate(() => {
        B.next();
        const { PADS } = B.map, w = B.site().ward;
        B.put(PADS[0].x, PADS[0].z); B.care();
        const lv1 = w.towers[0].level;
        B.care();
        const lv2 = w.towers[0].level;
        w.towers[0].charge = 20;
        B.pulse();
        return { lv1, lv2, charge: w.towers[0].charge, boost: w.towers[0].boost };
    });
    check('Stage 2 builds, upgrades, and pulse-recharges aid stations', td.lv1 === 1 && td.lv2 === 2 && td.charge === 100 && td.boost > 100, td);
    await page.context().close();
}

async function lost() {
    const page = await open();
    const r = await page.evaluate(() => {
        B.next();
        const pts = B.T.result().points;
        B.put(-520, -480);
        let t = 0;
        while (!B.T.run.lost && t++ < 220) B.run(1);
        const dark = document.getElementById('toybox-lost').innerText;
        B.run(5);
        return { t, dark, task: B.T.run.task, losses: B.T.run.losses, health: B.site().ward.health, pts, now: B.T.result().points };
    });
    check('unguarded clinic eventually catches a cold and restarts only Stage 2 cleanly', r.t > 20 && r.task === 1 && r.losses === 1 && r.health === 100 && r.now < r.pts, r);
    await page.context().close();
}

async function boss() {
    const page = await open();
    const r = await page.evaluate(() => {
        B.next(2);
        const b = B.T.boss(), n = b.now, { STATIONS } = B.map;
        for (let i = 0; i < 60 * 12 && n.mode === 'walk'; i++) B.run(1 / 60);
        const walked = n.mode;
        // Wrong pad in Phase 0 warns without resetting
        B.put(STATIONS.ice.x, STATIONS.ice.z); B.care();
        B.put(STATIONS.tea.x, STATIONS.tea.z); B.siren();
        const mistakesAfterWrong = n.mistakes, stepAfterWrong = n.proto.stepIndex;
        // Finish Phase 0
        B.put(STATIONS.ecg.x, STATIONS.ecg.z); B.pulse();
        B.put(STATIONS.tea.x, STATIONS.tea.z); B.siren();
        const phase0Temp = n.temp;
        // Wait for Phase 1 demo to finish
        for (let i = 0; i < 60 * 15 && (n.phase < 1 || n.mode !== 'play'); i++) B.run(1 / 60);
        const p1Ready = n.phase === 1 && n.mode === 'play';
        // Wrong tool on step 2 resets Phase 1 sequence
        B.put(STATIONS.quilt.x, STATIONS.quilt.z); B.care();
        B.put(STATIONS.ice.x, STATIONS.ice.z); B.pulse(); // wrong! expects fire
        const resetOk = n.proto.stepIndex === 0;
        return { walked, mistakesAfterWrong, stepAfterWrong, phase0Temp, p1Ready, resetOk };
    });
    check('Baron Fever walks to center, verifies exact pad+tool sequences, and resets on Phase 2 mistakes',
        r.walked === 'play' && r.mistakesAfterWrong === 1 && r.stepAfterWrong === 1 && r.phase0Temp < 40.5 && r.p1Ready && r.resetOk, r);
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
