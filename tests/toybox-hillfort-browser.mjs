// The chestnut fort (src/toybox/rooms/hillfort.js) in a browser: a scripted driver (tests/helpers/hillfortDriver.mjs) buys towers and shoots through
// all three stages, and each rule of the place is checked by hand. The numbers without a browser: node tests/siege.mjs.
// Run with `npm run test:toybox-hillfort`; -- --only=<part> runs one of mission, rules, boards, views, lost, boss, screen.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { driveHillfort } from './helpers/hillfortDriver.mjs';

const PORT = Number(process.env.TEST_PORT ?? 8826), BASE = `http://localhost:${PORT}/index.html`;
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
    await page.goto(`${BASE}?toybox=hillfort&seed=5&autostart${more}`);
    let ready = false;
    for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig, chestnutBallista: craft }, map, W] = await Promise.all(
            ['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/ballista.js', 'toybox/rooms/hillfortMap.js', 'combat/weapons.js'].map(m => import(`/src/${m}`))
        );
        const site = () => T.run.room.site;
        window.B = {
            T, keys, rig, craft, map, W, site,
            run(s, f) { for (let i = 0; i < s * 60; i++) { f?.(); simulate(1); } },
            put(x, z, heading = 0) { Object.assign(rig.t, { x, z, heading, v: 0, vx: 0, vz: 0, px: 0, pz: 0, rate: 0 }); },
            tar() { W.tryFireMissile(); B.run(0.7); },
            horn() { W.tryDeployFlares(); B.run(0.3); },
            next(n = 1) { for (let i = 0; i < n; i++) { T.skip(); B.run(0.2); } },
        };
        B.run(0.2);
    });
    return page;
}

async function mission() {
    const page = await open('&story'), r = await page.evaluate(driveHillfort, { limit: 900 });
    check('a scripted driver holds the fort through all three stages, with stars', r.done && r.stars >= 2 && r.losses === 0 && r.built >= 8, { ...r, log: 0 });
    check('the Great Tortoise stood still, and ran at the end', r.log.some(l => l.includes('.stands')) && r.log.some(l => l.includes('.runs')), r.log);
    check('a stage takes two to four minutes', r.times.every(t => t > 100 && t < 250), r.times); await page.context().close();
}

async function rules() {
    const page = await open();
    const start = await page.evaluate(() => { const s = B.site(), tags = s.pads.map(v => v.tags.filter(t => t.mesh.visible).length), near = s.pads.map(v => Math.hypot(v.p.x - B.rig.t.x, v.p.z - B.rig.t.z) < 1500), at = s.great.root.position; return { tags, near, great: [at.x, at.z], arrows: s.siege.next, call: B.T.stage().count(), nets: s.trees.every(o => o.net.root.visible && o.face.visible) }; });
    check('from the start: five price tags round every place that is near, the nets, and the Great Tortoise at the gate', start.near.some(Boolean) && start.tags.every((n, i) => n === (start.near[i] ? 5 : 0)) && start.great[1] < -2415 && start.nets, start);

    const shop = await page.evaluate(() => {
        const s = B.site(), g = s.siege, { PADS } = B.map, v = s.pads[0], tag = v.tags.find(t => t.what === 'sling'), had = g.acorns; B.put(PADS[0].x + 150, PADS[0].z - 190); B.keys.fire = true; B.run(0.5); B.keys.fire = false; const byKey = g.built;
        B.put(tag.x, tag.z); B.run(0.2); const ring = Math.round(v.circle.radius()), early = g.built, note = B.T.stage().note(); B.run(0.6); const built = g.towers[0].kind, paid = had - g.acorns, color = v.circle.material.color.getHex(), solid = B.rig.blocks.some(b => b.x === PADS[0].x && b.z === PADS[0].z);
        g.acorns = 5; const more = v.more[0]; B.put(more.x, more.z); B.run(0.8); const need = s.on?.need, poor = g.towers[0].level; g.acorns = 400; B.run(0.8); const level = g.towers[0].level; B.run(1.5); const stays = g.towers[0].level;
        B.put(v.sell.x, v.sell.z); B.run(0.8); const notYet = g.towers[0].level; B.run(1.2); return { byKey, ring, early, note, built, paid, color, solid, need, poor, level, stays, notYet, sold: g.towers[0].level, free: !B.rig.blocks.some(b => b.x === PADS[0].x && b.z === PADS[0].z), model: !!v.model };
    });
    check('staying on a price tag buys a tower, no key does; its circle is seen before', shop.byKey === 0 && shop.early === 0 && shop.built === 'sling' && shop.paid === 30 && shop.ring > 250 && /slinger/.test(shop.note) && shop.solid, shop);
    check('too few acorns buy nothing; one stay is one level', shop.poor === 1 && shop.need > 0 && shop.level === 2 && shop.stays === 2, shop); check('selling takes longer, and frees the place', shop.notYet === 2 && shop.sold === 0 && shop.free, shop);

    const works = await page.evaluate(() => { const g = B.site().siege, { FORGE, HORN_PLATE } = B.map; g.acorns = 60; B.put(FORGE.x, FORGE.z); B.run(0.8); const bow = g.bow, left = g.acorns; B.put(0, -300); B.run(0.2); const wave = g.wave, wait = g.wait, a = g.acorns; B.put(HORN_PLATE.x, HORN_PLATE.z); B.run(1); return { bow, left, wave, wait, now: g.wave, more: g.acorns - a }; });
    check('the smithy makes the ballista better, the horn plate calls the wave and pays for it', works.bow === 2 && works.left === 0 && works.wave === 0 && works.now === 1 && works.more > 0, works);

    const bow = await page.evaluate(() => {
        const g = B.site().siege; B.run(6); const q = g.foes.at(-1), crowd = [], all = () => crowd.reduce((a, f) => a + f.hp, 0), off = () => { const t = B.rig.t, f = g.foes.reduce((a, b) => (Math.hypot(a.x - t.x, a.z - t.z) < Math.hypot(b.x - t.x, b.z - t.z) ? a : b)), a = Math.atan2(f.x - t.x, f.z - t.z) - B.rig.yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); }; B.put(q.x + 90, q.z - 20, 2); B.run(2); crowd.push(...g.foes); const o1 = off(), hp = all(); B.keys.fire = true; B.run(1.2); B.keys.fire = false; const hurt = hp - all();
        const o = B.map.TREES[1]; B.put(o.x - 120, o.z - 40, 0); B.run(0.2); B.craft.aimAt(o); for (let i = 0; i < 60; i++) { B.craft.aimAt(o); B.run(1 / 60); } B.keys.fire = true; for (let i = 0; i < 20; i++) { B.craft.aimAt(o); B.run(1 / 60); } B.keys.fire = false; const net = g.traps[1].wait > 0; B.run(0.3); return { off: o1, hurt, net, gone: !B.site().trees[1].net.root.visible };
    });
    check('left alone, the bow turns to the nearest enemy, and its bolts hurt', bow.off < 0.2 && bow.hurt > 0, bow); check('a bolt at the red disc drops the net', bow.net && bow.gone, bow);

    const horn = await page.evaluate(() => { const g = B.site().siege, { PADS } = B.map; g.acorns = 400; const v = B.site().pads[2], tag = v.tags.find(t => t.what === 'hive'); B.put(tag.x, tag.z); B.run(0.8); g.towers[2].out = 400; const note = B.T.stage().note(); B.horn(); const woke = g.towers[2].out, blown = g.towers[2].blown; B.put(PADS[2].x, PADS[2].z - 90); B.tar(); return { note, woke, blown, fires: g.fires.length, kind: g.towers[2].kind }; });
    check('the horn wakes a tower, the burning pitch lies where it fell', horn.kind === 'hive' && horn.woke === 0 && horn.blown > 0 && horn.fires === 1 && /out of work/.test(horn.note), horn); await page.context().close();
}

/** The boards: what they show is what the rules do. */
async function boards() {
    const page = await open(), r = await page.evaluate(async () => {
        const { boardWords } = await import('/src/toybox/rooms/hillfortBoard.js'), { camera } = await import('/src/core/scene.js'), s = B.site(), g = s.siege, { PADS, BOARD, FORGE } = B.map, text = id => document.getElementById(id).innerText.replace(/\s+/g, ' '); B.put(0, -330); B.run(0.2); const away = s.page.what(), before = g.wait; B.put(BOARD.x, BOARD.z); B.run(3); const held = g.wait, all = s.page.what(), table = boardWords().join(' '), look = B.rig.look, near = (() => { for (let i = 0; i < 240; i++) B.T.run && B.craft.camera?.(1, camera); return look && camera.position.distanceTo(look.eye); })();
        const tag = s.pads[0].tags.find(t => t.what === 'hive'), k = 1.4; B.put(PADS[0].x + (tag.x - PADS[0].x) * k, PADS[0].z + (tag.z - PADS[0].z) * k); B.run(0.2); const offer = s.page.what(), back = B.rig.look; g.acorns = 500; g.buy(0, 'ring'); g.buy(0, 'more'); B.run(0.2); const built = s.page.what(), card = text('tower-card'), now = [...document.querySelectorAll('#tower-card .now')].map(e => e.textContent);
        B.put(FORGE.x, FORGE.z + 40); B.run(0.2); const smithy = s.page.what(); B.put(0, -330); B.run(1); return { near, back, away, before, held, runs: g.wait < held, all, table, offer, built, card, now, smithy, reach: Math.round(g.reach('ring', 2)), built0: g.built };
    });
    check('no card far from the towers; the notice board has all five on it, the camera goes up to it, and the wave waits', !r.away.card && !r.all.card && r.near !== null && r.near < 3 && r.back === null && r.held >= r.before - 60 && r.runs && ['Slinger', 'Husk thrower', 'Wasp hive', 'Stone circle', 'Stag totem', '540'].every(w => r.table.includes(w)), r);
    check('beside a price tag its tower, beside a tower that one with its level, by the smithy the ballista', r.offer.card === 'hive' && r.offer.level === 0 && r.built.card === 'ring' && r.built.level === 2 && r.now.includes(String(r.reach)) && r.smithy.card === 'bow', r); await page.context().close();
}

/** The camera key: above the field or right behind the bow; the signs on the tags; the spyglass. */
async function views() {
    const page = await open(), r = await page.evaluate(async () => {
        const [{ camera }, { updateCamera }, { chipsOf }, { sheet }, { KINDS }] = await Promise.all(['core/scene.js', 'player/camera.js', 'toybox/rooms/hillfortSigns.js', 'toybox/rooms/hillfortBoard.js', 'sim/siege.js'].map(m => import(`/src/${m}`)));
        const settle = () => { for (let i = 0; i < 240; i++) updateCamera(1); const t = B.rig.t; return { up: Math.round(camera.position.y - B.map.HILLFORT_MAP.arena.floor), back: Math.round(Math.hypot(camera.position.x - t.x, camera.position.z - t.z)), fov: Math.round(camera.fov) }; };
        const press = () => { for (const type of ['keydown', 'keyup']) document.dispatchEvent(new KeyboardEvent(type, { code: 'KeyZ', key: 'z', bubbles: true })); };
        B.put(0, -900, Math.PI); const above = settle(); press(); const behind = settle(); B.next(); const kept = settle(); press(); const again = settle();
        const { BOARD } = B.map; B.put(BOARD.x, BOARD.z, 0); B.run(0.3); const glass = settle(), round = document.body.classList.contains('at-board') && !!document.getElementById('spyglass'); B.put(0, -900, Math.PI); B.run(0.3);
        return { above, behind, kept, again, glass, round, after: settle(), chips: KINDS.map(k => chipsOf(sheet(k), 1)), outside: BOARD.post.z < -B.map.LAND.z };
    });
    check('the camera key goes right behind the ballista and back, and the next stage keeps it', r.above.up > 200 && r.behind.up < 90 && r.behind.back < 110 && r.kept.up < 90 && r.again.up > 200, r);
    check('the board stands outside the fence, and is seen through a spyglass', r.outside && r.round && r.glass.fov < 20 && r.after.fov > 70, r);
    check('every price tag has three signs, the range first', r.chips.every(c => c.length === 3 && c[0][0] === 'range' && c.every(([, text]) => text)), r.chips); await page.context().close();
}

async function lost() {
    const page = await open(), r = await page.evaluate(() => {
        const g = B.site().siege, tag = B.site().pads[13].tags.find(t => t.what === 'stag'); B.put(tag.x, tag.z); B.run(0.8); B.next(); const had = g.acorns, built = g.built; B.put(-2200, 2200); let t = 0; while (!B.T.run.lost && t++ < 260) B.run(1); const text = document.getElementById('toybox-lost').innerText; B.run(6);
        return { t, text, had, built, now: g.built, task: B.T.run.task, losses: B.T.run.losses, health: g.health, wave: g.wave, acorns: g.acorns, mercy: g.mercy };
    });
    check('a fort nobody defends falls, and only this stage begins again', r.t > 40 && r.task === 1 && r.losses === 1 && r.health === 100 && r.wave === 0 && r.now === r.built && /fort has fallen/i.test(r.text), r); check('the next try is somewhat easier', r.acorns >= r.had + 50 && r.mercy < 1, r); await page.context().close();
}

async function boss() {
    const page = await open(), r = await page.evaluate(() => {
        B.next(2); const s = B.site(), g = s.siege; g.acorns = 5000; for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 11, 12, 13, 15]) { g.buy(i, i % 2 ? 'sling' : 'husk'); g.buy(i, 'more'); g.buy(i, 'more'); } g.forge(); g.forge(); const wait = B.T.boss().now.mode; g.call(); B.run(3); const b = g.boss, full = b.hp, shut = b.mode, moved = b.s;
        const shoot = (sec, f) => { for (let i = 0; i < sec * 60 && !f(); i++) { if (i % 30 === 0) B.put(b.x + 130, b.z + 60, 4); B.craft.aimAt(b); B.keys.fire = true; B.run(1 / 60); } B.keys.fire = false; }; shoot(40, () => b.mode === 'stands'); const stands = b.mode, hp = b.hp, at = b.s; B.run(2); const open = s.great.shell.map(q => q.rotation.z), gone = s.great.reels.filter(q => !q.visible).length, still = b.s === at;
        shoot(200, () => b.mode === 'runs'); const runs = b.mode, angry = B.T.boss().angry(); shoot(120, () => b.hp <= 0); B.run(6); return { wait, shut, moved, full, stands, hp, open, gone, still, runs, angry, done: B.T.run.done, lost: B.T.run.losses, mode: b.mode, left: b.hp };
    });
    check('it waits at the gate, and comes with its shell closed', r.wait === 'waits' && r.shut === 'shell' && r.moved > 0, r); check('with two reels shot off it stands still and opens', r.stands === 'stands' && r.hp === r.full && r.gone === 2 && r.still && Math.abs(r.open[0]) > 0.5, r); check('then it runs, and falls: the mission is over', r.runs === 'runs' && r.angry && r.done && r.lost === 0, r); await page.context().close();
}

async function screen() {
    const page = await open('', 'pl'); await page.setViewportSize({ width: 844, height: 390 }); await page.evaluate(() => { window.__hold = false; const f = window.__next; if (f) window.requestAnimationFrame(f); }); await wait(900);
    const text = await page.evaluate(() => document.body.innerText); check('the screen speaks Polish', /krętą|metk|żołęd/i.test(text) && !/acorn|price tag|lanes/i.test(text), text.replace(/\s+/g, ' ').slice(0, 200)); await page.context().close();
}

const PARTS = { mission, rules, boards, views, lost, boss, screen };
try {
    await Promise.all(Object.entries(PARTS).filter(([name]) => !only || name === only).map(([, part]) => part()));
} catch (e) {
    check('the test ran through', false, String(e).slice(0, 400));
}
check('no errors on the page', !errors.length, errors);
await browser.close();
console.log(failures ? `\n${failures} failure(s)` : '\nAll good');
process.exit(failures ? 1 : 0);
