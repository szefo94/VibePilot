// Toybox places in files of their own (src/toybox/rooms) in a browser: each is flown from start to finish by the scripted
// pilot, and what one step does to the next is checked by hand — the consequences the missions are built on.
// Run with `npm run test:toybox-rooms`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
//   node tests/toybox-rooms-browser.mjs --shots=DIR   also saves screenshots of the stages · --only=kitchen,attic   just these places
/* global B: writable -- the page's own helpers, set by bench() */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { flyHeli } from './helpers/heliPilot.mjs';
import { flyMission } from './helpers/toyboxPilot.mjs';

const shots = process.argv.find(a => a.startsWith('--shots='))?.slice(8), PORT = Number(process.env.TEST_PORT ?? 8793), BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

/** A page in the place, its own loop on hold: the test steps the simulation. */
async function open(place, size = { width: 640, height: 400 }, draw = '') {
    const page = await (await browser.newContext({ viewport: size })).newPage();
    page.on('pageerror', e => errors.push(`${place}: ${e.message}`));
    await page.addInitScript(() => {
        localStorage.setItem('vibepilot_first_flight', '1');
        const raf = window.requestAnimationFrame.bind(window), waiting = [];
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) waiting.push(f); else f(t); });
        window.__release = () => { window.__hold = false; waiting.splice(0).forEach(f => raf(f)); };
    });
    await page.goto(`${BASE}?toybox=${place}&seed=5&autostart${draw ? `&draw=${draw}` : ''}`);
    let ready = false;
    for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(() => { window.__hold = true; });
    return page;
}

async function mission(place, stages) {
    const page = await open(place), r = await page.evaluate(flyMission, { limit: 600, skill: 0.7 });
    check(`${place}: the scripted pilot finishes the mission`, r.done && r.stars >= 1 && r.times.length === stages, r);
    const end = await page.evaluate(async () => {
        const { simulate } = await import('/src/game/simulation.js'), { state } = await import('/src/state.js');
        for (let i = 0; i < 300 && !state.isGameOver; i++) simulate(1);
        return { over: state.isGameOver, saved: JSON.parse(localStorage.getItem('vibepilot_toybox')) };
    });
    check(`${place}: results, saved for the menu`, end.over && end.saved[place]?.stars === r.stars, end);
    await page.context().close();
}

/** A page in `place` for checks by hand, with the helpers in window.B → { page, shot }. */
async function bench(place, draw = '') {
    const page = await open(place, shots ? { width: 1280, height: 720 } : undefined, draw);
    await page.evaluate(async () => {
        const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { beginHits }, { airUnits }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'combat/hits.js', 'entities/registry.js'].map(m => import(`/src/${m}`)));
        // The plane is parked high in a corner; a shot is dealt where it is told
        window.B = { T, state, plane, airUnits, park: [-420, 480, -420],
            run(sec) { for (let i = 0; i < sec * 60; i++) { plane.position.set(...B.park); state.planeHP = 100; simulate(1); } },
            hit(u, n, weapon = 'bullet') { const was = u.hp, h = beginHits(weapon); h.damage(u, n); h.finish(); return was - u.hp; },
            async shoot(at) { const { bullets } = await import('/src/entities/registry.js'); bullets.push(Object.assign(new THREE.Object3D(), { life: 5, velocity: new THREE.Vector3(), userData: {} })); bullets.at(-1).position.copy(at); T.stage().step(1, 1 / 60); bullets.pop(); } };
    });
    const shot = async (name, from, to) => { if (!shots) return; const data = await page.evaluate(async ([from, to]) => {
        const { renderer, scene, camera } = await import('/src/core/scene.js'), { drawParticles } = await import('/src/effects/particles.js');
        camera.position.set(from[0], from[1] - 50, from[2]); camera.lookAt(to[0], to[1] - 50, to[2]); drawParticles(); scene.updateMatrixWorld(true); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.9); }, [from, to]);
        (await import('node:fs')).writeFileSync(`${shots}/${name}.jpg`, Buffer.from(data.split(',')[1], 'base64')); };
    return { page, shot };
}

/** The bathroom's chain, step by step: what is armour, what is hidden, what kills, before and after each switch. */
async function bathroom() {
    const { page, shot } = await bench('bathroom');
    const dry = await page.evaluate(() => { B.run(1); const r = B.T.run.room; return { level: r.bath.level, hurt: r.fleet.map(u => B.hit(u, 1)), wet: r.bath.wet({ x: 0, y: 0, z: 355 }) }; });
    check('bathroom: the tub is dry, and a boat turned over takes no harm', dry.level === 40 && dry.hurt.every(h => h === 0) && !dry.wet, dry);
    await shot('bathroom-1-dry', [330, 420, 30], [-60, 60, 400]);
    const half = await page.evaluate(async () => { const t = B.T.units()[0].group.position; await B.shoot(t); B.run(6); return { taps: B.T.run.room.bath.taps, level: Math.round(B.T.run.room.bath.level), task: B.T.run.task }; });
    check('bathroom: one tap fills half the tub and the stage goes on', half.taps.filter(Boolean).length === 1 && half.level === 112 && half.task === 0, half);
    const full = await page.evaluate(async () => { const t = B.T.units().find(u => u.hp > 0).group.position; await B.shoot(t); B.run(4); const task = B.T.run.task; B.run(11); const r = B.T.run.room; return { task, foam: r.fleet.map(u => u.foam()), hurt: r.fleet.map(u => B.hit(u, 1)) }; });
    check('bathroom: both taps float the fleet, and its foam swallows bullets', full.task === 1 && full.foam.every(f => f > 0.9) && full.hurt.every(h => h === 0), full);
    await shot('bathroom-2-foam', [330, 420, 30], [-60, 150, 400]);
    const blast = await page.evaluate(() => { const u = B.T.run.room.fleet[0]; return { first: B.hit(u, 10, 'missile'), foam: u.foam(), then: B.hit(u, 1) }; });
    check('bathroom: a missile blows the foam off a boat', blast.first > 0 && blast.foam === 0 && blast.then > 0, blast);
    const rinsed = await page.evaluate(async () => { const { bath, fleet } = B.T.run.room; B.run(0.1); await B.shoot(B.T.units().at(-1).group.position); const on = bath.rinsing; B.run(3); const bare = fleet.every(u => u.foam() === 0); const hurt = fleet.map(u => B.hit(u, 1) > 0); B.run(16); return { on, bare, hurt, back: Math.min(...fleet.filter(u => u.hp > 0).map(u => u.foam())) }; });
    check('bathroom: the shower bares them all, and the foam comes back', rinsed.on && rinsed.bare && rinsed.hurt.every(Boolean) && rinsed.back > 0.5, rinsed);
    const drowned = await page.evaluate(async () => { const { simulate } = await import('/src/game/simulation.js'); B.state._graceTimer = 0; const n = B.T.run.crashes; B.plane.position.set(-420 + 60, 100, 250); simulate(1); const down = B.state._playerDown; B.run(3); return { down, n, now: B.T.run.crashes }; });
    check('bathroom: the water is deadly', drowned.down && drowned.now === drowned.n + 1, drowned);
    const duck = await page.evaluate(() => { B.T.skip(); B.run(5); const b = B.T.boss(); return { phase: b.fight.index, body: B.hit(b.body, 50), valve: B.hit(b.unit, 50), gun: B.hit(b.guns[0].unit, 5) }; });
    check('bathroom: rubber throws every shot back, her guns do not', duck.phase === 0 && duck.body === 0 && duck.valve === 0 && duck.gun === 50, duck);
    await shot('bathroom-3-duck', [-100, 330, 60], [60, 200, 400]);
    const plug = await page.evaluate(async () => {
        const b = B.T.boss(); for (const g of b.guns) B.hit(g.unit, 999); B.run(0.5); const before = { phase: b.fight.index, trigger: !!b.trigger(), valve: B.hit(b.unit, 50) };
        const { bullets } = await import('/src/entities/registry.js'); const s = Object.assign(new THREE.Object3D(), { life: 5, velocity: new THREE.Vector3(), userData: {} }); s.position.copy(b.trigger().at); bullets.push(s); b.tick(1); bullets.splice(bullets.indexOf(s), 1);
        B.run(2.5); const mid = B.T.run.room.bath.level; return { ...before, pulled: B.T.run.room.bath.pulled, mid };
    });
    check('bathroom: disarmed she still cannot be hurt; the plug drains the tub', plug.phase === 1 && plug.trigger && plug.valve === 0 && plug.pulled && plug.mid < 160, plug);
    await shot('bathroom-4-drain', [330, 480, 60], [200, 80, 370]);
    const valve = await page.evaluate(() => { B.run(7); const b = B.T.boss(), r = { phase: b.fight.index, wet: B.T.run.room.bath.wet({ x: 0, y: 5, z: 355 }), open: 0, shut: 0 }; for (let i = 0; i < 20; i++) { B.run(0.5); if (B.hit(b.unit, 0.1) > 0) r.open++; else r.shut++; } return r; });
    check('bathroom: aground her valve is open, and now and then under her; the dry tub can be flown into', valve.phase === 2 && !valve.wet && valve.open > 8 && valve.shut > 2, valve);
    await page.evaluate(() => { for (let i = 0; i < 40 && !(B.hit(B.T.boss().unit, 0.01) > 0); i++) B.run(0.25); });
    await shot('bathroom-5-valve', [250, 420, 110], [200, 110, 360]);
    const over = await page.evaluate(() => { for (let i = 0; i < 40 && B.T.boss().unit.hp > 0; i++) { B.hit(B.T.boss().unit, 999); B.run(0.25); } const flying = !B.T.run.done; B.run(4); return { flying, done: B.T.run.done, left: B.airUnits.length }; });
    check('bathroom: she whistles off before the mission ends, and nobody is left', over.flying && over.done && over.left === 0, over);
    await page.context().close();
}

/** The attic's chain: what is dark, what brings light, and what light does to the moths and to the bat. */
async function attic() {
    const { page, shot } = await bench('attic');
    await page.evaluate(() => { Object.assign(B, { room: () => B.T.run.room.attic, bat: () => B.T.run.room.attic.bat,
        go(at, sec = 0.1) { const was = B.park; B.park = [at.x, at.y, at.z]; B.run(sec); B.park = was; }, // fly to a point and back out of it
        async fire(at) { const { bullets } = await import('/src/entities/registry.js'), s = Object.assign(new THREE.Object3D(), { life: 5, velocity: new THREE.Vector3(), userData: {} }); s.position.copy(at); bullets.push(s); B.T.boss().tick(1); bullets.splice(bullets.indexOf(s), 1); } }); B.park = [600, 250, 0]; });
    const dark = await page.evaluate(() => { B.run(1); const r = B.room(); B.go({ x: 636, y: 240, z: -130 }); return { power: r.powered, lit: r.lamps.map(l => l.on), task: B.T.run.task }; });
    check('attic: no power, no lamp, and the box does nothing without the fuse', !dark.power && dark.lit.every(l => !l) && dark.task === 0, dark);
    await shot('attic-1-dark', [620, 380, -60], [-300, 200, 60]);
    const power = await page.evaluate(() => { B.go(B.T.goal().clone()); const held = B.T.stage().count(); B.run(0.2); B.go(B.T.goal().clone()); B.run(1); return { held, power: B.room().powered, task: B.T.run.task }; });
    check('attic: the fuse brings the power back', power.held === '1/2' && power.power && power.task === 1, power);
    const moths = await page.evaluate(() => { const lamp = B.room().lamps[0]; B.go(lamp.cord); const n = B.T.units().length; B.park = [-600, 300, 60]; B.run(12); const k = lamp.k, one = B.T.units()[0]; for (const u of B.T.units()) B.hit(u, 99); B.run(1); return { on: lamp.on, n, dimmed: k, dead: one.hp <= 0, after: lamp.k, task: B.T.run.task }; });
    check('attic: a lamp brings moths, they smother it, and without them it shines again', moths.on && moths.n === 3 && moths.dimmed < 0.5 && moths.dead && moths.after === 1 && moths.task === 1, moths);
    await page.evaluate(() => { B.go(B.room().lamps[1].cord); B.run(6); }); await shot('attic-2-moths', [180, 340, -10], [-60, 262, -230]);
    const swat = await page.evaluate(() => { const n = B.T.units().length, c = B.T.run.crashes; B.state._graceTimer = 0; B.go(B.T.units()[0].group.position.clone(), 0.02); return { n, now: B.T.units().length, crashed: B.T.run.crashes - c, down: B.state._playerDown }; });
    check('attic: a moth flown into is gone, the plane is not', swat.now === swat.n - 1 && !swat.crashed && !swat.down, swat);
    const woken = await page.evaluate(() => { for (const u of B.T.units()) B.hit(u, 99); B.go(B.room().lamps[2].cord); for (const u of B.T.units()) B.hit(u, 99); B.run(0.2); const r = B.room(), was = r.lamps.every(l => !l.on); B.run(2); return { task: B.T.run.task, was, dark: r.lamps.every(l => l.k === 0), power: r.powered, hurt: B.hit(B.T.boss().unit, 5) }; });
    check('attic: the third lamp wakes the bat; he puts the lights out, and in the dark nothing hurts him', woken.task === 2 && woken.was && woken.dark && !woken.power && woken.hurt === 0, woken);
    const ways = await page.evaluate(async () => { // the plane chases him through the corners: he is never inside anything, nor hangs in one place
        const park = B.park, { solidWorld } = await import('/src/world/solidWorld.js'), S = solidWorld().solids, g = B.bat().unit.group, last = g.position.clone(), P = [[-600, 280, 48], [600, 250, -10], [60, 250, 150], [-480, 250, -250], [420, 210, -200], [-200, 250, 150], [560, 210, 330], [-600, 200, -300]]; let inside = 0, still = 0, longest = 0;
        for (let k = 0; k < 8; k++) for (let i = 0; i < 10; i++) { const a = P[k], b = P[(k * 3 + 1) % 8], f = i / 10; B.park = a.map((v, j) => v + (b[j] - v) * f); B.run(1); still = g.position.distanceTo(last) < 12 ? still + 1 : 0; longest = Math.max(longest, still); last.copy(g.position); if (S.hit(g.position.x, g.position.y, g.position.z, 38, 0)) inside++; }
        B.park = park; return { inside, longest }; });
    check('attic: the bat finds his way round the beams and the furniture', ways.inside === 0 && ways.longest <= 2, ways);
    const vain = await page.evaluate(() => { const l = B.room().lamps[0]; B.bat().unit.group.position.set(-560, 200, 0); B.go(l.cord, 0.02); const on = l.on, stunned = B.bat().stunned; B.bat().unit.group.position.set(-560, 200, 0); for (let i = 0; i < 40; i++) { B.bat().unit.group.position.x = -560; B.run(0.1); } return { on, stunned, off: !l.on, whole: !l.broken }; });
    check('attic: a lamp lit with him far away is wasted, but not lost', vain.on && !vain.stunned && vain.off && vain.whole, vain);
    const lured = await page.evaluate(() => { const l = B.room().lamps[0]; B.bat().unit.group.position.set(l.at.x - 200, l.at.y - 60, l.at.z); B.go(l.cord, 0.05); B.run(0.3); const r = { stunned: B.bat().stunned, hurt: B.hit(B.bat().unit, 5) }; return r; });
    await shot('attic-3-stunned', [470, 380, -150], [220, 330, 60]);
    const burst = await page.evaluate(() => { B.run(9.5); const l = B.room().lamps[0]; return { broken: l.broken, stunned: B.bat().stunned, phase: B.bat().fight.index }; });
    check('attic: near a lamp the light holds him and he can be hurt; when he comes to, that lamp is broken for good', lured.stunned && lured.hurt === 50 && burst.broken && !burst.stunned && burst.phase === 0, { ...lured, ...burst });
    const ball = await page.evaluate(async () => { const b = B.bat(), l = B.room().lamps[1]; b.unit.group.position.set(l.at.x + 150, l.at.y, l.at.z + 60); B.go(l.cord, 0.05); B.hit(b.unit, 99); B.run(0.2); const phase = b.fight.index, broken = B.room().lamps.every(o => o.broken), knot = !!b.trigger?.() || !!B.T.boss().trigger(); await B.fire(B.T.goal()); let stuns = 0, was = false; for (let i = 0; i < 300; i++) { B.run(0.1); if (b.stunned && !was) stuns++; was = b.stunned; } return { phase, broken, knot, spinning: B.room().spinning, stuns, hp: b.unit.hp }; });
    check('attic: the lamps are gone, and the spots of the mirror ball catch him again and again', ball.phase === 1 && ball.broken && ball.knot && ball.spinning && ball.stuns >= 2, ball);
    await page.evaluate(() => { for (let i = 0; i < 200 && !B.bat().stunned; i++) B.run(0.1); }); await shot('attic-4-ball', [330, 330, -290], [-60, 280, 60]);
    const night = await page.evaluate(() => { // from the middle of the room, straight at the skylight: is there glass before anything else, and are there boards behind it?
        B.sky = () => { const leaf = B.room().skylight, seen = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; }, own = o => { for (; o; o = o.parent) if (o === leaf) return true; return false; };
            let root = leaf; while (root.parent) root = root.parent; root.updateMatrixWorld(true);
            const look = x => { const eye = new THREE.Vector3(x, 280, 130), to = new THREE.Vector3(0, 80, 120).normalize(), hits = new THREE.Raycaster(eye, to, 1, 700).intersectObject(root, true).filter(h => h.object.isMesh && seen(h.object)); return { sky: hits.some(h => own(h.object)), boards: hits.some(h => !own(h.object) && h.object.geometry.type === 'PlaneGeometry') }; };
            return { view: look(150).sky, boards: look(150).boards, beside: look(300).boards, angle: leaf.children[0].rotation.x }; };
        return B.sky(); });
    const dawn = await page.evaluate(async () => { const b = B.bat(); for (let i = 0; i < 200 && b.fight.index === 1; i++) { if (b.stunned) B.hit(b.unit, 99); B.run(0.1); } B.run(1.5); const r = { phase: b.fight.index, ball: B.room().dropped, before: B.hit(b.unit, 1) }; await B.fire(B.T.goal()); B.run(4); return { ...r, ...B.sky(), dawn: B.room().dawn, hurt: B.hit(b.unit, 1), stunned: b.stunned }; });
    check('attic: the skylight is an opening in the boards with its leaf in it; the leaf swings out over the roof and stays in sight', night.view && !night.boards && night.beside && night.angle === 0 && dawn.view && !dawn.boards && dawn.angle < -0.9 && dawn.angle > -1.2, { night, dawn });
    check('attic: the ball is down and only the open skylight bares him, for good', dawn.phase === 2 && dawn.ball && dawn.before === 0 && dawn.dawn === 1 && dawn.hurt === 10 && !dawn.stunned, dawn);
    await shot('attic-6-skylight', [-40, 250, 40], [120, 410, 250]);
    await shot('attic-5-dawn', [-300, 330, -240], [180, 260, 160]);
    const over = await page.evaluate(() => { B.hit(B.bat().unit, 999); B.run(1); return { done: B.T.run.done, left: B.airUnits.length }; });
    check('attic: the mission ends with him', over.done && over.left === 0, over);
    await page.context().close();
}

/** The workshop's chain: the switch, the charger, the train and its points, the crane, and what each does to the Driller. */
async function workshop() {
    const { page, shot } = await bench('workshop');
    await page.evaluate(() => { Object.assign(B, { shop: () => B.T.run.room.shop, swat() { for (const u of B.airUnits) if (!u.isBoss && u.hp > 0) B.hit(u, 99); },
        clear(sec) { for (let i = 0; i < sec * 4; i++) { B.swat(); B.run(0.25); } }, // the same with every śrubodron shot as it comes
        async fire(at) { const { bullets } = await import('/src/entities/registry.js'), s = Object.assign(new THREE.Object3D(), { life: 5, velocity: new THREE.Vector3(), userData: {} }); s.position.copy(at); bullets.push(s); B.T.boss().tick(1); bullets.splice(bullets.indexOf(s), 1); } }); B.park = [-560, 440, 420]; });
    const put = await page.evaluate(() => {
        const S = B.shop(), box = [-655, 280, 350], out = [], to = (p, sec) => { B.park = p; B.run(sec); };
        for (let i = 0; i < 3; i++) { to(B.T.goal().toArray(), 0.1); to([-200, 430, 0], 5.5); const sat = B.T.units().length; const shut = Math.hypot(B.T.goal().x - box[0], B.T.goal().z - box[2]) > 20; B.clear(0.75); to(box, 0.3); out.push([sat, shut, S.fused]); }
        B.park = [-560, 440, 420]; B.run(3); return { out, task: B.T.run.task };
    });
    check('workshop: the fuses go in one by one, and not while śrubodrons sit on the box', put.task === 1 && put.out.every(([sat, shut, n], i) => sat === 2 && shut && n === i + 1), put);
    const off = await page.evaluate(() => { B.run(4); return { on: B.shop().on, charge: B.shop().charge, units: B.airUnits.length }; });
    check('workshop: nothing charges before the switch is thrown', !off.on && off.charge === 0 && off.units === 0, off);
    await shot('workshop-1-off', [-560, 460, 440], [200, 180, -100]);
    const charge = await page.evaluate(async () => { await B.shoot(B.T.goal().clone()); B.run(8); const n = B.airUnits.length, brake = B.shop().brake, was = B.shop().charge; B.run(1); const slow = B.shop().charge - was; B.swat(); B.run(0.2); const then = B.shop().charge; B.run(1); return { on: B.shop().on, n, brake, slow, fast: B.shop().charge - then }; });
    await page.evaluate(() => { B.clear(0.1); });
    check('workshop: śrubodrons at the charger hold it up, and without them it is quick', charge.on && charge.n === 4 && charge.brake > 0.6 && charge.fast > 2 * charge.slow, charge);
    const lost = await page.evaluate(() => { for (let i = 0; i < 200 && B.T.run.task === 1; i++) B.clear(0.25); const task = B.T.run.task; for (let i = 0; i < 160 && B.shop().train.branch < 0; i++) B.clear(0.25); B.clear(2.5); return { task, branch: B.shop().train.branch, x: B.shop().engine.position.x }; });
    await shot('workshop-2-siding', [300, 330, 20], [390, 225, 180]);
    const back = await page.evaluate(async () => { await B.shoot(B.T.goal().clone()); for (let i = 0; i < 80 && B.shop().train.branch >= 0; i++) B.clear(0.25); const d = B.shop().train.d; B.clear(3); return { set: B.shop().route[0], branch: B.shop().train.branch, went: B.shop().train.d - d }; });
    check('workshop: at a point set wrong the train runs into the siding, backs out, and then takes the loop', lost.task === 2 && lost.branch === 0 && lost.x > 250 && back.set && back.branch === -1 && back.went > 100, { ...lost, ...back });
    const held = await page.evaluate(async () => { for (let i = 0; i < 2; i++) { while (!B.T.units().some(u => !u.label)) B.clear(0.25); await B.shoot(B.T.goal().clone()); } for (let i = 0; i < 160 && !B.T.units().some(u => u.label); i++) B.run(0.25); B.run(9); const d = B.shop().train.d; B.run(1); return { brake: B.shop().brake, slow: B.shop().train.d - d }; });
    await shot('workshop-3-nuts', [190, 330, 30], [300, 240, -160]);
    check('workshop: śrubodrons hold the train up', held.brake > 0.6 && held.slow < 35, held);
    const home = await page.evaluate(() => { for (let i = 0; i < 200 && B.T.run.task === 2; i++) B.clear(0.25); B.run(1.5); return { task: B.T.run.task, armed: B.shop().armed, route: B.shop().route}; });
    check('workshop: with the points set the train brings the battery to the crane', home.task === 3 && home.armed && home.route.every(Boolean), home);
    const clear = await page.evaluate(() => {
        const S = B.shop(), out = []; let slow = 0;
        for (let i = 0; i < 3; i++) {
            const o = B.T.goal(); B.park = [o.x, 420, o.z]; for (let k = 0; k < 80 && !S.load; k++) B.clear(0.25);
            const took = S.load?.kind; if (i === 0) { B.run(9); slow = S.brake; }
            B.park = [-560, 420, -420]; for (let k = 0; k < 80 && S.load; k++) B.clear(0.25); out.push([took, S.irons.filter(q => !q.gone).length]);
        }
        const solid = S.irons.some(q => q.solid); B.park = [-560, 440, 420]; B.run(2); return { out, slow, solid, task: B.T.run.task };
    });
    check('workshop: the magnet follows the plane and clears the barricade, and śrubodrons slow it down', clear.task === 4 && clear.slow > 0.5 && !clear.solid && clear.out.map(q => q[0]).sort().join() === 'plate,weight,weight' && clear.out.map(q => q[1]).join() === '2,1,0', clear);
    const steel = await page.evaluate(() => { B.run(3); const b = B.T.boss(); return { phase: b.fight.index, shell: B.hit(b.body, 5), motor: B.hit(b.unit, 5), pack: B.hit(b.pack.unit, 5), trigger: !!b.trigger() }; });
    check('workshop: the Driller is steel, his battery is not', steel.phase === 0 && steel.shell === 0 && steel.motor === 0 && steel.pack === 50 && !steel.trigger, steel);
    await shot('workshop-4-driller', [-60, 400, 120], [260, 310, -40]);
    const stuck = await page.evaluate(() => { const b = B.T.boss(), g = b.body.group.position; B.hit(b.pack.unit, 999); B.run(2); const x = g.x, z = g.z; B.run(3); return { phase: b.fight.index, moved: Math.hypot(g.x - x, g.z - z), motor: B.hit(b.unit, 5), trigger: !!b.trigger() }; });
    check('workshop: without it he stands still, and only the crane can go on', stuck.phase === 1 && stuck.moved < 1 && stuck.motor === 0 && stuck.trigger, stuck);
    const hung = await page.evaluate(async () => { const b = B.T.boss(); await B.fire(b.trigger().at); for (let i = 0; i < 60 && b.fight.index === 1; i++) B.run(0.25); B.run(1); return { phase: b.fight.index, held: B.shop().holding, height: b.unit.group.position.y + 50, shell: B.hit(b.body, 1), motor: B.hit(b.unit, 5) }; });
    check('workshop: the magnet lifts him off his truck and bares the motor', hung.phase === 2 && hung.held && hung.height > 250 && hung.shell === 0 && hung.motor === 50, hung);
    await shot('workshop-5-hook', [-250, 330, 200], [0, 390, 0]);
    const over = await page.evaluate(() => { B.hit(B.T.boss().unit, 999); B.run(1); return { done: B.T.run.done, left: B.airUnits.length }; });
    check('workshop: the mission ends with him', over.done && over.left === 0, over);
    await page.context().close();
}

/** The kitchen's chain: the steam and what takes it away, the pots in time and too late, and the Mixer's plug and motor. */
async function kitchen() {
    const { page, shot } = await bench('kitchen');
    await page.evaluate(() => { Object.assign(B, { k: () => B.T.run.room.kitchen, swat() { for (const u of B.airUnits) if (!u.isBoss && u.hp > 0) B.hit(u, 99); },
        async fire(at) { const { bullets } = await import('/src/entities/registry.js'), s = Object.assign(new THREE.Object3D(), { life: 5, velocity: new THREE.Vector3(), userData: {} }); s.position.copy(at); bullets.push(s); B.T.boss().tick(1); bullets.splice(bullets.indexOf(s), 1); } }); B.park = [300, 400, -420]; });
    await page.evaluate(() => B.run(1)); await shot('kitchen-1-steam', [300, 420, -420], [-100, 300, 300]);
    // The handles (the end of each leaf that is not hinged): together in the middle of the window, then apart and in the room
    const leaves = () => page.evaluate(() => B.k().sashes.map((o, i) => { o.updateMatrixWorld(true); const v = o.localToWorld(new THREE.Vector3(i ? 134 : -134, 0, 0)); return [Math.round(v.x), Math.round(v.z)]; })), shut = await leaves();
    const steam = await page.evaluate(async () => { const { scene } = await import('/src/core/scene.js'), fog = [scene.fog.density]; for (let i = 0; i < 3; i++) { await B.shoot(B.T.units().find(u => u.hp > 0).group.position.clone()); B.run(2.4); fog.push(scene.fog.density); } return { fog, task: B.T.run.task, vents: B.k().vents }; });
    const wide = await leaves();
    check('kitchen: the window is shut until its latch is hit, and then stands open', shut.every(([x, z], i) => x < -615 && Math.abs(z - (i ? 66 : 54)) < 4) && wide.every(([x, z], i) => x > -520 && (z - 60) * (i ? 1 : -1) > 100), { shut, wide });
    check('kitchen: kettle, window and hood each take a third of the steam', steam.fog.every((d, i) => !i || d < steam.fog[i - 1] - 0.0008) && steam.fog[3] < 0.0003 && steam.task === 1 && Object.values(steam.vents).every(Boolean), steam);
    const hood = await page.evaluate(() => { const p = { x: 0, y: 350, z: 520 }, q = { x: 0, y: 350, z: 100 }; B.k().draft(p, 1); B.k().draft(q, 1); return { over: p.y - 350, away: q.y - 350 }; });
    check('kitchen: from now on the hood pulls at what flies over the stove', hood.over > 20 && hood.away === 0, hood);
    const saved = await page.evaluate(async () => { const { pots } = B.k(), crew = () => B.airUnits.length; await B.shoot(pots[0].knobAt); const heat = pots[2].heat; B.run(1); const fast = pots[2].heat - heat; return { lit: pots.map(o => o.lit), crew: crew(), fast, spilt: pots[0].spilt }; });
    check('kitchen: a burner turned off in time saves the pot, sends one pierog, and heats the others faster', !saved.lit[0] && saved.lit[1] && !saved.spilt && saved.crew === 1 && saved.fast > 1.05 / 42, saved);
    const late = await page.evaluate(() => { B.swat(); for (let i = 0; i < 160 && !B.k().pots[1].spilt; i++) B.run(0.25); B.run(1.5); const at = { x: -168, y: -50 + 325, z: 520 }; return { spilt: B.k().pots.map(o => o.spilt), crew: B.airUnits.length, here: B.k().scalds(at, 4), there: B.k().scalds({ ...at, x: 60 }, 4), above: B.k().scalds({ ...at, y: -50 + 400 }, 4) }; });
    check('kitchen: too late it boils over: three pierogi, and that part of the stove is scalding', late.spilt[1] && !late.spilt[0] && late.crew === 3 && late.here && !late.there && !late.above, late);
    await shot('kitchen-2-spill', [-300, 440, 150], [-60, 330, 540]);
    const boss = await page.evaluate(async () => { for (const i of [2, 3]) if (B.k().pots[i].lit) { await B.shoot(B.k().pots[i].knobAt); B.run(0.2); } for (let i = 0; i < 20 && B.T.run.task === 1; i++) { B.swat(); B.run(0.3); } const task = B.T.run.task; B.run(3); const b = B.T.boss(); return { task, still: B.k().pots[1].spilt, shell: B.hit(b.body, 5), motor: B.hit(b.unit, 5), tool: B.hit(b.tools[0].unit, 5) }; });
    check('kitchen: the Mixer: enamel and motor take nothing, its tools do; the spilt soup stays', boss.task === 2 && boss.still && boss.shell === 0 && boss.motor === 0 && boss.tool === 50, boss);
    await shot('kitchen-3-mixer', [-160, 410, 330], [0, 370, -60]);
    const plug = await page.evaluate(async () => { const b = B.T.boss(); for (const o of b.tools) B.hit(o.unit, 999); B.run(1); const before = { phase: b.fight.index, motor: B.hit(b.unit, 5), trigger: !!b.trigger() }; await B.fire(b.trigger().at); B.run(0.2); let open = 0, shut = 0; for (let i = 0; i < 40; i++) { B.run(0.5); if (B.hit(b.unit, 0.1) > 0) open++; else shut++; } return { before, phase: b.fight.index, open, shut }; });
    check('kitchen: only the plug goes on; unplugged it opens its head now and then, and only then can it be hurt', plug.before.phase === 1 && plug.before.motor === 0 && plug.before.trigger && plug.phase === 2 && plug.open > 8 && plug.shut > 5, plug);
    await page.evaluate(() => { for (let i = 0; i < 60 && !(B.hit(B.T.boss().unit, 0.01) > 0); i++) B.run(0.25); B.run(0.5); }); await shot('kitchen-4-motor', [-330, 430, 120], [0, 380, -110]);
    const over = await page.evaluate(() => { for (let i = 0; i < 60 && B.T.boss().unit.hp > 0; i++) { B.hit(B.T.boss().unit, 999); B.run(0.25); } B.run(1); return { done: B.T.run.done, left: B.airUnits.length }; });
    check('kitchen: the mission ends with it', over.done && over.left === 0, over);
    await page.context().close();
}

/** The tree house's chain: the winch and who gnaws at it, the bell and its shutters, and what each treasure does once it is back. */
async function treehouse() {
    const { page, shot } = await bench('treehouse');
    await page.evaluate(() => { Object.assign(B, { hut: () => B.T.run.room.hut, swat() { for (const u of [...B.airUnits]) if (!u.isBoss && u.hp > 0) B.hit(u, 99); },
        /** The plane in one spot for a moment. */ async at(p) { const { simulate } = await import('/src/game/simulation.js'); B.plane.position.copy(p); B.state.planeHP = 100; simulate(1); } }); B.park = [-430, 440, -160]; });
    const wind = await page.evaluate(async () => { B.run(1); const crank = B.T.units()[0].group.position.clone(), n = [B.airUnits.length]; await B.shoot(crank); const once = B.hut().level; n.push(B.airUnits.length); B.run(9); const kept = B.hut().level; for (let i = 0; i < 40 && B.hut().level; i++) B.run(1); return { once, n, kept, slipped: B.hut().level, task: B.T.run.task }; });
    check('tree house: a turn of the crank brings more ants; left alone at the winch they gnaw until the ladder runs back', wind.once === 1 && wind.n[1] === wind.n[0] + 2 && wind.kept === 1 && wind.slipped === 0 && wind.task === 0, wind);
    await shot('treehouse-1-ants', [-60, 230, -90], [30, 60, -400]);
    const shut = await page.evaluate(async () => { const crank = B.T.units()[0].group.position.clone(), n = B.airUnits.length; await B.shoot(crank); const again = B.airUnits.length - n; for (let i = 0; i < 2; i++) { B.swat(); B.run(4); await B.shoot(crank); } const lid = B.hut().shut; B.swat(); B.run(5); return { again, lid, shut: B.hut().shut, task: B.T.run.task }; });
    check('tree house: a turn done twice brings nobody; after three the lid falls shut and the stage is over', shut.again === 0 && !shut.lid && shut.shut && shut.task === 1, shut);
    const waves = []; for (let i = 0; i < 3; i++) {
        waves.push(await page.evaluate(async i => { const armed = B.T.units().length === 1, crew = B.airUnits.length; await B.shoot(B.T.units()[0].group.position.clone()); B.run(3); return { armed, crew, open: B.hut().shutters.map(o => o.k > 0.9), came: B.airUnits.length, i }; }, i));
        if (i === 1) { await shot('treehouse-2-paper', [330, 430, -300], [-160, 390, 420]); waves[1].rammed = await page.evaluate(async () => { const u = B.airUnits.find(o => o.hp > 0), n = B.airUnits.length; await B.at(u.group.position); return { n: n - B.airUnits.length, alive: !B.state._playerDown }; }); }
        await page.evaluate(() => { B.swat(); B.run(0.5); });
    }
    check('tree house: the bell opens one shutter after the other, for good, and is still while its wave lives', waves.every((w, i) => w.armed && !w.crew && w.came === [3, 5, 6][i] && w.open.every((o, k) => o === (k <= i))), waves);
    check('tree house: a paper plane flown into is gone, the plane is not', waves[1].rammed.n >= 1 && waves[1].rammed.alive, waves[1].rammed);
    const drop = await page.evaluate(() => { B.run(3); const b = B.T.boss(), u = b.unit; let all = 0; for (let i = 0; i < 20; i++) all += B.hit(u, 5); B.run(0.1); const lies = !!b.item(), more = B.hit(u, 5), hp = u.hp; for (let i = 0; i < 60 && b.item(); i++) B.run(0.5); return { task: B.T.run.task, all, max: b.maxHp, lies, more, stolen: !b.item(), healed: u.hp - hp, phase: b.fight.index }; });
    check('tree house: hurt by a third the Magpie drops the torch; left lying she takes it back and gets her breath', drop.task === 2 && Math.abs(drop.all - drop.max / 3) < 1 && drop.lies && drop.more === 0 && drop.stolen && drop.healed > 50 && drop.phase === 0, drop);
    await shot('treehouse-3-magpie', [0, 420, -60], [400, 330, 40]);
    const back = i => page.evaluate(async i => { const b = B.T.boss(); for (let k = 0; k < 30; k++) B.hit(b.unit, 5); B.run(0.1); const first = b.trigger(); await B.at(first.at); const held = b.item().held; await B.at(new THREE.Vector3(-420, 330, -200)); await B.at(b.trigger().at); B.run(0.1); return { held, phase: b.fight.index, fixed: !!b.fixed[i] }; }, i);
    const torch = await back(0), glare = await page.evaluate(() => { const b = B.T.boss(); let n = 0; for (let i = 0; i < 80; i++) { B.run(0.25); if (b.dazzled()) n++; } return n; });
    check('tree house: the torch back on its peg dazzles her now and then', torch.held && torch.phase === 1 && torch.fixed && glare > 8 && glare < 70, { torch, glare });
    const sling = await back(1), pelted = await page.evaluate(() => { const u = B.T.boss().unit, hp = u.hp; B.run(9); return hp - u.hp; });
    check('tree house: the slingshot back on its peg shoots at her by itself', sling.held && sling.phase === 2 && sling.fixed && pelted >= 16, { sling, pelted });
    await shot('treehouse-4-shelf', [-180, 350, -240], [-440, 300, -540]);
    const over = await page.evaluate(() => { B.hit(B.T.boss().unit, 999); B.run(1); const { hut } = B.T.run.room, shut = hut.lid.rotation.x, steps = n => { for (let i = 0; i < n; i++) hut.step(1 / 60); return hut.lid.rotation.x; }; return { done: B.T.run.done, left: B.airUnits.length, shut, soon: steps(60), open: steps(300) }; }); // (the room goes on by itself only in the story, where the lid is the way out)
    check('tree house: the mission ends with her, and the lid slowly swings open again', over.done && over.left === 0 && over.shut === 0 && over.soon < 0 && over.soon > -0.8 && over.open < -1.5, over);
    await page.context().close();
}

/** The classroom's chain: what each pile of books does to lap two, what the time does to the Globe, and its three layers. */
async function classroom() {
    const { page, shot } = await bench('classroom');
    /** Fly the race: from hoop to hoop at one a second; `fell`: the piles to shoot down on lap one. */
    const race = (page, fell, pause) => page.evaluate(async ([fell, pause]) => {
        const { simulate } = await import('/src/game/simulation.js'), room = () => B.T.run.room.class, seen = []; B.park = [-560, 520, 480]; B.run(0.5); await B.shoot(B.T.goal()); const books = B.T.units(); for (const i of fell) await B.shoot(books[i].group.position.clone());
        for (let i = 0; i < 20 && B.T.run.task === 0; i++) { B.run(pause); if (B.T.run.task) break; seen.push(B.T.goal().toArray().map(Math.round)); B.plane.position.copy(B.T.goal()); simulate(1); }
        const at = { x: 0, y: 200, z: 70 }; return { hoops: seen.length, short: seen.some(q => Math.abs(q[0]) < 5), high: seen.some(q => q[1] > 440), piles: room().piles.map(o => o.down), plates: room().plates, clock: Math.round(room().clock), task: B.T.run.task, blocks: room().blocks(at, 4) };
    }, [fell, pause]);
    const stands = await page.evaluate(() => { B.run(0.5); const r = B.T.run.room.class; return { books: r.blocks({ x: 0, y: 200, z: 70 }, 4), above: r.blocks({ x: 0, y: 380, z: 70 }, 4), bell: B.T.stage().count() }; });
    check('classroom: a pile of books is as hard as a wall, up to its top', stands.books && !stands.above, stands);
    await shot('classroom-1-race', [560, 480, 470], [-200, 180, -350]);
    const quick = await race(page, [0, 1], 2);
    check('classroom: both piles shot down: a short cut, no detour, and a fast lap means four plates', quick.hoops === 11 && quick.short && !quick.high && quick.plates === 4 && quick.task === 1 && !quick.blocks, quick);
    const other = await bench('classroom'), slow = await race(other.page, [], 12.5); await other.page.context().close();
    check('classroom: left standing, one pile bars the way and the other falls on the last hoop; a slow race means eight plates', slow.hoops === 12 && !slow.short && slow.high && slow.plates === 8, slow);
    const crust = await page.evaluate(() => { B.park = [-470, 440, 330]; B.run(5); const b = B.T.boss(), n = b.plates.length, ball = B.hit(b.unit, 5), plate = B.hit(b.plates[0].unit, 5); return { n, ball, plate, phase: b.fight.index }; });
    check('classroom: the Globe has as many plates as the race left it, and only they can be hurt', crust.n === 4 && crust.ball === 0 && crust.plate === 50 && crust.phase === 0, crust);
    await shot('classroom-2-globe', [-60, 430, -260], [0, 350, 100]);
    const mantle = await page.evaluate(() => { const b = B.T.boss(); for (const o of b.plates) B.hit(o.unit, 99); B.run(1); let open = 0, shut = 0; for (let i = 0; i < 240; i++) { B.run(0.25); const f = b.faces(), n = B.hit(b.unit, 0.01); if (f !== n > 0) return { wrong: i }; if (f) open++; else shut++; } return { phase: b.fight.index, open, shut }; });
    check('classroom: the mantle can only be hurt through its slot', mantle.phase === 1 && mantle.open > 8 && mantle.shut > 8, mantle);
    const gape = await page.evaluate(() => { const b = B.T.boss(); for (let i = 0; i < 400 && b.fight.index < 2; i++) { B.run(0.1); B.hit(b.unit, 5); } let open = 0, shut = 0; for (let i = 0; i < 80; i++) { B.run(0.25); if (b.open()) open++; else shut++; } return { phase: b.fight.index, shots: B.hit(b.unit, 50), open, shut }; });
    check('classroom: then it gapes and closes, and shots do nothing', gape.phase === 2 && gape.shots === 0 && gape.open > 20 && gape.shut > 15, gape);
    await page.evaluate(() => { for (let i = 0; i < 80 && !B.T.boss().open(); i++) B.run(0.1); B.run(1); }); await shot('classroom-3-core', [-60, 430, -260], [0, 330, 40]);
    const over = await page.evaluate(async () => { const { simulate } = await import('/src/game/simulation.js'); B.plane.position.copy(B.T.boss().trigger().at); simulate(1); const alive = !B.state._playerDown; B.run(1); return { done: B.T.run.done, alive, left: B.airUnits.length }; });
    check('classroom: flown into, the core ends the mission and the plane is whole', over.done && over.alive && over.left === 0, over);
    await page.context().close();
}

/** The blanket fort's chain: three ways to a piece of the rocket, the count and who holds it up, and Titan's four phases. */
async function fort() {
    const { page, shot } = await bench('fort');
    await page.evaluate(() => { Object.assign(B, { f: () => B.T.run.room.fort, park: [-420, 480, -420], swat() { for (const u of [...B.airUnits]) if (!u.isBoss && u.hp > 0) B.hit(u, 99); }, count: () => +B.T.stage().count().slice(2),
        go(at, sec = 0.05) { const was = B.park; B.park = [at.x, at.y, at.z]; B.run(sec); B.park = was; } }); B.run(0.5); });
    await shot('fort-1-room', [-300, 470, -420], [80, 130, 300]);
    const built = await page.evaluate(async () => { const f = B.f(), r = []; const carry = () => { B.go(B.T.goal().clone()); const held = f.items.some(o => o.held); B.go(B.T.goal().clone()); B.run(0.6); r.push([held, f.placed]); };
        carry(); const hung = f.items[1].at.y; B.go(f.items[1].at.clone()); const early = f.items[1].held; await B.shoot(B.T.goal().clone()); B.run(4); const fell = hung - f.items[1].at.y; carry(); const slept = !f.cat.eyes.open.visible; carry(); return { r, early, fell, slept, awake: f.cat.eyes.open.visible || f.cat.eyes.shut.visible, task: B.T.run.task }; });
    check('fort: tube, can and hat are stacked in order; the can only once its balloon has burst', built.r.every(([held, n], i) => held && n === i + 1) && !built.early && built.fell > 200 && built.slept && built.task === 1, built);
    const tall = await page.evaluate(() => { const f = B.f(); return { inside: f.blocks({ x: 0, y: 100, z: 20 }, 4), above: f.blocks({ x: 0, y: 290, z: 20 }, 4) }; });
    check('fort: the rocket stands in the way, up to its tip', tall.inside && !tall.above, tall);
    await page.evaluate(async () => { await B.shoot(B.T.goal().clone()); B.run(7); }); await shot('fort-2-martians', [230, 170, -200], [0, 60, -40]);
    const count = await page.evaluate(() => { const pulled = B.f().pull, a = B.count(); B.run(3); const b = B.count(); B.swat(); B.run(3); return { pulled, a, b, c: B.count(), mode: B.f().tv.mode }; });
    check('fort: the television counts; with Martians at the rocket it runs back, without them down', count.pulled === 3 && count.b >= count.a && count.c < count.b && count.mode === 'count', count);
    const hatch = await page.evaluate(async () => { for (let i = 0; i < 20 && B.f().tv.mode === 'count'; i++) { B.swat(); B.run(0.5); } const lost = B.f().tv.mode, at = B.count(); B.run(2); const held = B.count() === at; B.go(B.T.goal().clone()); const back = B.f().tv.mode; for (let i = 0; i < 30 && !/FUSE/.test(B.T.stage().note()); i++) { B.swat(); B.run(0.5); } return { lost, at, held, back, now: B.count(), flight: B.f().flight }; });
    check('fort: at six the picture goes, and the count stands until the aerial is turned; at three it waits for the fuse', hatch.lost === 'snow' && hatch.at === 6 && hatch.held && hatch.back === 'count' && hatch.now === 3 && hatch.flight < 0, hatch);
    const start = await page.evaluate(async () => { B.swat(); await B.shoot(B.T.goal().clone()); B.run(1); const burning = B.f().flight < 0; B.run(2.4); return { burning, up: B.f().flight }; });
    await shot('fort-3-launch', [-330, 260, -330], [120, 300, 20]);
    const after = await page.evaluate(() => { B.run(4); return { fallen: B.f().fallen, task: B.T.run.task }; });
    check('fort: the fuse burns down first; the rocket knocks the box off the bookcase, and Titan is in it', start.burning && start.up > 0 && after.fallen && after.task === 2, { ...start, ...after });
    const chest = await page.evaluate(() => { B.run(3); const b = B.T.boss(); let open = 0, shut = 0; B.park = [0, 220, -330]; for (let i = 0; i < 60; i++) { B.run(0.35); if (B.hit(b.unit, 0.1) > 0) open++; else shut++; } return { open, shut, aerial: B.hit(b.mast.unit, 1), phase: b.fight.index }; });
    check('fort: Titan is tin until he opens his chest to shoot', chest.open > 10 && chest.shut > 20 && chest.aerial === 0 && chest.phase === 0, chest);
    await page.evaluate(() => { for (let i = 0; i < 60 && !B.T.boss().wide(); i++) B.run(0.2); B.run(0.5); }); await shot('fort-4-titan', [20, 230, -260], [60, 140, 20]);
    const steered = await page.evaluate(() => { const b = B.T.boss(); for (let i = 0; i < 60 && b.fight.index === 0; i++) { if (b.wide()) B.hit(b.unit, 20); B.run(0.2); } B.run(2.5); return { phase: b.fight.index, tv: B.f().tv.mode, body: B.hit(b.unit, 5), flies: b.fists.some(o => o.fly >= 0), fist: B.hit(b.fists[0].unit, 1), aerial: B.hit(b.mast.unit, 1) }; });
    check('fort: then the television steers him: his fists fly, and only aerial and fists can be hurt', steered.phase === 1 && steered.tv === 'face' && steered.body === 0 && steered.flies && steered.fist === 10 && steered.aerial === 10, steered);
    const lamp = await page.evaluate(() => { const b = B.T.boss(); B.hit(b.mast.unit, 99); B.run(0.2); let armed = 0, off = 0, far = 0; for (let i = 0; i < 200; i++) { B.run(0.1); if (b.drop.armed) { armed++; far = Math.max(far, b.under()); } else off++; } return { phase: b.fight.index, tv: B.f().tv.mode, body: B.hit(b.unit, 5), armed, off, far: Math.round(far) }; });
    check('fort: without the aerial he stops under the lamp now and then, and only there the rocket can be brought down', lamp.phase === 2 && lamp.tv === 'snow' && lamp.body === 0 && lamp.armed > 20 && lamp.off > 20 && lamp.far < 40, lamp);
    const torn = await page.evaluate(async () => { const b = B.T.boss(), { bullets } = await import('/src/entities/registry.js'); for (let i = 0; i < 200 && !b.drop.armed; i++) B.run(0.1); const s = Object.assign(new THREE.Object3D(), { life: 5, velocity: new THREE.Vector3(), userData: {} }); s.position.copy(b.drop.at); bullets.push(s); b.tick(1); bullets.splice(bullets.indexOf(s), 1); B.run(2.5); return { phase: b.fight.index, struck: B.f().struck, body: B.hit(b.unit, 5) }; });
    check('fort: the rocket tears him open, and he can be hurt from all sides', torn.phase === 3 && torn.struck && torn.body === 50, torn);
    await shot('fort-5-torn', [-60, 260, -240], [20, 150, 20]);
    const over = await page.evaluate(() => { B.hit(B.T.boss().unit, 999); B.run(1); return { done: B.T.run.done, left: B.airUnits.length }; });
    check('fort: the mission ends with him', over.done && over.left === 0, over);
    await page.context().close();
}

const guard = (name, job) => job.catch(e => check(name, false, String(e.message ?? e).slice(0, 500)));
/** The garden's chain: the tune, the cows in three phases, and the Mother Saucer's four. */
async function garden() {
    const { page, shot } = await bench('garden');
    await page.evaluate(() => Object.assign(B, { f: () => B.T.run.room.garden, go(at, sec = 0.05) { const was = B.park; B.park = [at.x, at.y, at.z]; B.run(sec); B.park = was; }, until(f, n = 100) { for (let i = 0; i < n && !f(); i++) B.run(0.2); return f(); }, swat() { for (const u of [...B.airUnits]) if (!u.isBoss && u.hp > 0) B.hit(u, 999); } }));
    await page.evaluate(() => B.run(0.5)); await shot('garden-1', [420, 330, 520], [-60, 120, -120]);
    const tune = await page.evaluate(() => { const at = i => B.f().bottles[i].at, count = () => B.T.stage().count(); B.go(at(1)); const deaf = count(); B.run(4); B.go(at(1)); const one = count(); B.go(at(4)); B.run(1.5); const wrong = count(); for (const i of [3, 2]) B.go(at(i)); const three = count(); B.run(6); for (const i of [1, 3, 2, 0, 4]) B.go(at(i)); const all = count(); B.run(2); return { deaf, one, wrong, three, all, task: B.T.run.task }; });
    check('garden: the bottles repeat the star\'s tune; a wrong note costs no progress', tune.deaf === '0/8' && tune.one === '1/8' && tune.wrong === '1/8' && tune.three === '3/8' && tune.all === '8/8' && tune.task === 1, tune);
    const cow = await page.evaluate(() => { const up = B.until(() => B.f().cows.filter(c => c.state === 'lift' && c.at.y > c.home.y + 40).length > 0); return { up }; }); await shot('garden-2-teacups', [250, 200, 330], [-30, 110, 0]);
    const saved = await page.evaluate(() => { B.swat(); B.run(1.6); return { home: B.f().cows.every(c => c.state === 'graze'), lost: B.f().lost }; });
    check('garden: a teacup lifts a cow, and drops it when shot', cow.up && saved.home && saved.lost === 0, { ...cow, ...saved });
    const glass = await page.evaluate(() => { B.until(() => B.f().cows.some(c => c.state === 'lift')); const u = B.T.stage().units(), dry = B.hit(B.airUnits[0], 5), tap = B.T.stage().goal().clone(); B.go(tap); B.run(1.5); return { armed: u.length === 1, dry, wet: B.hit(B.airUnits[0], 5), dropped: !B.f().cows.some(c => c.state === 'lift') }; });
    await shot('garden-3-water', [330, 260, 280], [-20, 110, -60]);
    check('garden: only water takes the glass covers off, and it frees the cows', glass.armed && glass.dry === 0 && glass.wet > 0 && glass.dropped, glass);
    const pot = await page.evaluate(() => { B.swat(); B.run(3); B.until(() => B.f().beams.length > 0); const [body, flame] = B.airUnits; B.run(1); return { body: B.hit(body, 5), two: B.f().cows.filter(c => c.state === 'lift').length, flame: B.hit(flame, 5) }; }); await shot('garden-4-teapot', [260, 150, 330], [0, 190, 20]);
    const lost = await page.evaluate(() => { B.until(() => B.f().lost === 2); const lost = B.f().lost; B.swat(); B.run(3); return { lost, task: B.T.run.task }; });
    check('garden: of the teapot only the burner can be hurt; left alone it carries off two cows', pot.body === 0 && pot.two === 2 && pot.flame > 0 && lost.lost === 2 && lost.task === 2, { ...pot, ...lost });
    await page.evaluate(() => B.run(6)); await shot('garden-5-mother', [330, 250, 420], [0, 280, 0]);
    const lamps = await page.evaluate(() => { const b = B.T.boss(), china = B.hit(b.unit, 5), n = b.count; for (const o of b.lamps) B.hit(o.unit, 999); B.run(1); return { china, n, phase: b.fight.index }; });
    check('garden: each cow lost is one more lamp of the Mother Saucer; her china cannot be hurt', lamps.china === 0 && lamps.n === 5 && lamps.phase === 1, lamps);
    const gnomes = await page.evaluate(() => { const b = B.T.boss(), was = B.park, seen = []; for (let k = 0; k < 2; k++) { const g = B.T.stage().goal().clone(); B.park = [g.x, g.y - 60, g.z]; B.until(() => b.eaten() > k); B.run(2); seen.push([b.eaten(), B.f().gnomes.filter(o => o.state === 'gone').length]); } B.park = was; return { seen, down: B.until(() => b.afloat()), phase: b.fight.index }; });
    await page.evaluate(() => B.run(1.5)); await shot('garden-6-pool', [170, 170, 100], [430, 80, 290]);
    check('garden: led over two gnomes she swallows them and comes down in the pool', gnomes.seen[1][0] === 2 && gnomes.seen[1][1] === 2 && gnomes.down && gnomes.phase === 2, gnomes);
    const jar = await page.evaluate(() => { const b = B.T.boss(), hurt = B.hit(b.unit, 5); B.hit(b.unit, 9999); const kept = b.unit.hp; B.run(2.5); const p = b.unit.group.position; return { hurt, kept, phase: b.fight.index, high: p.y + 50 > 200 }; });
    check('garden: there her dome can be hurt; then her pilot flees in his jar', jar.hurt > 0 && jar.kept > 100 && jar.phase === 3 && jar.high, jar);
    const over = await page.evaluate(() => { B.hit(B.T.boss().unit, 9999); B.run(1); return { done: B.T.run.done, left: B.airUnits.length, back: B.f().cows.every(c => c.g.visible) }; });
    check('garden: the mission ends with him, and the cows come home', over.done && over.left === 0 && over.back, over);
    await page.context().close();
}

/** The planetarium's chain: Sun, planets, Pluto; meteors that split, that are pushed, that melt; and Professor Nova's four phases. */
async function planetarium() {
    const { page, shot } = await bench('planetarium');
    await page.evaluate(() => { Object.assign(B, { f: () => B.T.run.room.hall, park: [-420, 520, -300], go(at, sec = 0.05) { const was = B.park; B.park = [at.x, at.y, at.z]; B.run(sec); B.park = was; }, until(f, n = 100) { for (let i = 0; i < n && !f(); i++) B.run(0.2); return f(); } }); B.run(0.5); });
    await shot('planetarium-1', [0, 330, -620], [0, 250, 0]);
    const set = await page.evaluate(() => { const next = () => { B.go(B.T.stage().goal().clone()); B.run(0.2); }, f = B.f(); const dark = !f.lit; next(); const sun = f.lit; const r = []; for (let i = 0; i < 6; i++) { next(); r.push(f.planets.filter(o => o.lit).length); } const empty = f.planets[6].state; next(); next(); return { dark, sun, r, empty, pluto: f.planets[6].state, all: f.planets.every(o => o.lit && o.moving) }; });
    check('planetarium: the Sun first, then six planets in order, then Pluto out of the basket', set.dark && set.sun && set.r.join() === '1,2,3,4,5,6' && set.empty === 'gone' && set.pluto === 'up' && set.all, set);
    await page.evaluate(() => B.run(5)); await shot('planetarium-2-meteors', [-200, 300, -480], [60, 380, 60]);
    const rocks = await page.evaluate(() => { const n = []; for (let k = 0; k < 3; k++) { n.push(B.airUnits.length); for (const u of [...B.airUnits]) B.hit(u, 999); B.run(0.2); } B.run(3); return { n, task: B.T.run.task }; });
    check('planetarium: a plaster meteor breaks in two, and in two again', rocks.n.join() === '2,4,8' && rocks.task === 1, rocks);
    const iron = await page.evaluate(() => { const u = B.airUnits[0], g = u.group.position, took = B.hit(u, 5); for (let k = 0; k < 40 && u.hp > 0; k++) { B.park = [g.x * 0.7, g.y, g.z * 0.7]; B.hit(u, 1); B.run(0.25); } const pushed = u.hp <= 0; B.park = [-420, 520, -300]; const hit = B.until(() => B.f().fallen().length > 0, 300); return { took, pushed, hit, up: B.f().up().length }; });
    check('planetarium: iron does not break, but shots push it into the wall; left alone it knocks a planet down', iron.took === 0 && iron.pushed && iron.hit && iron.up === 6, iron);
    const comet = await page.evaluate(() => { for (let k = 0; k < 400 && B.airUnits.length && B.airUnits[0].iron; k++) { const u = B.airUnits[0], g = u.group.position; B.park = [g.x * 0.7, g.y, g.z * 0.7]; B.hit(u, 1); B.run(0.2); } B.park = [-420, 520, -300]; B.run(3); const c = B.airUnits[0], far = () => Math.hypot(c.group.position.x, c.group.position.z); B.until(() => far() > 480, 200); const cold = B.hit(c, 1); B.until(() => far() < 300, 200); return { cold, warm: B.hit(c, 1) }; });
    await shot('planetarium-3-comet', [-200, 330, -480], [60, 330, 60]);
    check('planetarium: the comet can only be hurt where the Sun has melted her ice', comet.cold === 0 && comet.warm > 0, comet);
    const bear = await page.evaluate(() => { const down = B.f().fallen().length; B.hit(B.airUnits[0], 999); B.run(4); const b = B.T.boss(), body = B.hit(b.unit, 5), thrown = B.until(() => B.f().fallen().length < down, 60); B.run(2); return { task: B.T.run.task, body, down, thrown, stars: b.left() }; }); await shot('planetarium-4-bear', [-330, 300, -480], [40, 230, 60]);
    check('planetarium: behind the Great Bear the Professor cannot be hurt; she throws the planet that was knocked down', bear.task === 2 && bear.body === 0 && bear.thrown && bear.stars === 7, bear);
    const hole = await page.evaluate(() => { const b = B.T.boss(); for (const o of b.stars) B.hit(o.unit, 99); B.run(1.5); const p = B.plane.position; p.set(300, 250, 0); for (let i = 0; i < 30; i++) B.f().drag(p, 1 / 60); return { phase: b.fight.index, body: B.hit(b.unit, 5), pulled: p.x < 299, core: B.f().hits({ x: 0, y: 250, z: 0 }, 4) }; });
    await shot('planetarium-5-hole', [-420, 420, -420], [40, 260, 60]);
    check('planetarium: then a black hole draws the plane in, and he still cannot be hurt', hole.phase === 1 && hole.body === 0 && hole.pulled && hole.core, hole);
    const light = await page.evaluate(async () => { const b = B.T.boss(), n = []; for (let k = 0; k < 3; k++) { B.go(B.T.stage().goal().clone()); B.run(0.3); n.push(B.f().lights); } B.run(3); return { n, phase: b.fight.index, hole: !!B.f().hole, hurt: B.hit(b.unit, 5) }; }); await shot('planetarium-6-glare', [-420, 420, -420], [40, 200, 60]);
    check('planetarium: three switches light the hall, the hole is gone and his shutter open', light.n.join() === '1,2,3' && light.phase === 2 && !light.hole && light.hurt > 0, light);
    const head = await page.evaluate(() => { const b = B.T.boss(); B.hit(b.unit, 999); const kept = b.unit.hp; B.run(0.4); const early = B.hit(b.unit, 5), p = b.unit.group.position, was = p.clone(); B.run(2); return { kept, phase: b.fight.index, early, moved: Math.round(p.distanceTo(was)), hurt: B.hit(b.unit, 5) }; });
    check('planetarium: his head jumps off, and can be hurt once it has landed', head.kept > 100 && head.phase === 3 && head.early === 0 && head.moved > 60 && head.hurt > 0, head);
    const over = await page.evaluate(() => { B.hit(B.T.boss().unit, 999); B.run(1); return { done: B.T.run.done, left: B.airUnits.length }; });
    check('planetarium: the mission ends with him', over.done && over.left === 0, over);
    await page.context().close();
}

/** The toy shop's chain: a spark to race at each sign, two signals for the express; robots that can be sold; Mister Grabski's four phases. */
async function toyshop() {
    const { page, shot } = await bench('toyshop');
    await page.evaluate(() => { Object.assign(B, { f: () => B.T.run.room.shop, guns: () => B.airUnits.filter(o => o.blip.color === '#ffb02e'), park: [-130, 330, -330], go(at, sec = 0.05) { const was = B.park; B.park = [at.x, at.y, at.z]; B.run(sec); B.park = was; }, until(f, n = 100) { for (let i = 0; i < n && !f(); i++) B.run(0.2); return f(); } }); B.run(0.5); });
    await shot('toyshop-1-dark', [-560, 400, -420], [300, 200, 330]);
    const race = await page.evaluate(() => { const s = B.T.stage(), st = s.state, boss = B.f().machine().group.parent !== null; B.go(s.goal().clone()); const began = st().racing; B.run(14); const late = st().n === 0 && !st().racing; B.go(s.goal().clone()); B.run(1); return { boss, began, late }; });
    await shot('toyshop-2-spark', [-300, 480, 120], [-740, 535, -60]);
    check('toyshop: he stands there from the start; the spark waits for nobody, and the race can be run again', race.boss && race.began && race.late, race);
    const signs = await page.evaluate(() => { const s = B.T.stage(), n = []; B.go(s.goal().clone()); n.push(s.state().n, B.f().signs[0].lit); for (let k = 0; k < 2; k++) { B.go(s.goal().clone()); B.go(s.goal().clone()); n.push(s.state().n); } return { n, awake: B.f().awake, arch: s.state().arch }; });
    await page.evaluate(() => B.run(3)); await shot('toyshop-3-lit', [-560, 400, -420], [300, 200, 330]);
    check('toyshop: three signs, and the third wakes the machine and starts the express', signs.n.join() === '1,true,2,3' && signs.awake && signs.arch === 0, signs);
    const train = await page.evaluate(() => { const f = B.f(), was = f.train.s; B.run(20); const held = f.train.s, still = !f.train.moving; B.go(B.T.stage().goal().clone()); B.run(20); const second = f.train.s, y = f.machine().group.position.y; B.go(B.T.stage().goal().clone()); B.until(() => B.T.run.task === 1, 100); return { was, held, still, second, y, end: f.train.s, task: B.T.run.task }; });
    check('toyshop: the express stops at each signal until it is green, and ends at the station', train.held > train.was && train.still && train.second > train.held && train.end > train.second && train.task === 1, train);
    const free = await page.evaluate(() => { const u = B.T.units(), g = B.f(); B.hit(u[0], 999); B.run(0.3); const guns = B.guns().length; for (const o of B.guns()) B.hit(o, 999); B.run(1.2); return { boxes: u.length, guns, walk: g.robots.map(o => o.state) }; }); await shot('toyshop-4-robot', [-120, 190, 470], [-330, 60, 270]);
    const crew = await page.evaluate(() => { const g = B.f(); B.until(() => g.free() === 1, 200); const one = g.free(); B.hit(B.T.units()[0], 999); B.until(() => g.robots.some(o => o.state === 'sold'), 200); return { one, states: g.robots.map(o => o.state), labels: g.robots.map(o => o.labels) }; }); await shot('toyshop-5-sold', [300, 200, 120], [120, 60, 280]);
    check('toyshop: a robot out of its box walks to the machine; left to the price guns it is sold', free.boxes === 3 && free.guns === 2 && crew.one === 1 && crew.states.includes('sold'), { ...free, ...crew });
    const boss = await page.evaluate(() => { const g = B.f(); for (let k = 0; k < 400 && B.T.run.task === 1; k++) { for (const o of B.guns()) B.hit(o, 999); if (!g.robots.some(o => o.state === 'walk')) for (const u of B.T.units()) B.hit(u, 999); B.run(0.2); } B.run(4); const b = B.T.boss(); return { task: B.T.run.task, crew: g.free(), body: b ? B.hit(b.unit, 5) : null, phase: b?.fight.index, same: b?.unit.group === g.machine().group }; });
    check('toyshop: then his claw comes; the machine itself cannot be hurt', boss.task === 2 && boss.crew === 2 && boss.body === 0 && boss.phase === 0 && boss.same, boss);
    await shot('toyshop-6-claw', [-80, 260, -40], [440, 260, 350]);
    const dive = await page.evaluate(() => { const b = B.T.boss(), q = b.hand.position, seen = new Set(); let hurt = 0; B.park = [200, 250, 100]; for (let i = 0; i < 1500; i++) { const was = b.mode(); B.run(1 / 60); seen.add(was); if (was === 'dive') hurt++; } B.park = [-130, 330, -330]; return { seen: [...seen].sort().join(), hurt, far: Math.round(q.distanceTo(b.unit.group.position)) }; });
    check('toyshop: the claw glows, darts and then hangs limp', dive.seen === 'aim,dive,hang,hover', dive);
    const tokens = await page.evaluate(() => { const b = B.T.boss(); for (const o of b.fingers) B.hit(o.unit ?? o, 999); B.run(0.5); const r = { phase: b.fight.index, glass: B.hit(b.unit, 5), armed: b.signal.armed }; B.go(b.signal.at.clone()); r.spilt = B.until(() => b.tokens.length > 0, 200); B.run(1.3); r.n = b.tokens.length; return r; }); await shot('toyshop-7-tokens', [180, 250, -40], [470, 130, 330]);
    const tilt = await page.evaluate(() => { const b = B.T.boss(); for (let k = 0; k < 40 && b.fight.index === 1; k++) { if (b.tokens.length) B.go(b.tokens[0].mesh.position.clone(), 0.1); else if (b.signal.armed) B.go(b.signal.at.clone()); else B.run(1); } B.run(0.6); return { got: b.got(), phase: b.fight.index, open: B.hit(b.unit, 5), act: b.act() }; }); await shot('toyshop-8-held', [180, 250, 60], [540, 170, 420]);
    check('toyshop: no claw, no tokens: the signal sends the express over him, he spills four, and six are enough', tokens.phase === 1 && tokens.glass === 0 && tokens.armed && tokens.spilt && tokens.n === 4 && tilt.got === 6 && tilt.phase === 2, { ...tokens, ...tilt });
    const hop = await page.evaluate(() => { const b = B.T.boss(), at = b.unit.group.position.clone(); B.until(() => b.act() === 'free', 60); const shut = B.hit(b.unit, 5), moved = Math.round(at.distanceTo(b.unit.group.position)); B.until(() => b.act() === 'held', 60); B.run(0.6); return { shut, moved, open: B.hit(b.unit, 5) }; }); await shot('toyshop-9-hop', [-130, 230, 130], [130, 130, 400]);
    check('toyshop: he hops behind his blind, and can be hurt when the robots have hold of him', tilt.open > 0 && hop.shut === 0 && hop.moved > 200 && hop.open > 0, hop);
    const out = await page.evaluate(() => { const b = B.T.boss(); B.hit(b.unit, 9999); B.run(1.6); return { phase: b.fight.index, done: B.T.run.done }; }); await shot('toyshop-10-out', [-130, 260, 130], [130, 200, 400]);
    const over = await page.evaluate(() => { B.run(4); return { done: B.T.run.done, left: B.airUnits.length }; });
    check('toyshop: the glass is gone, everybody leaves, and the mission ends', out.phase === 3 && !out.done && over.done && over.left === 0, { ...out, ...over });
    await page.context().close();
}

/** What a chain on the water needs besides window.B: which vehicle it is, a ping, and a way round `points` at a walking pace. */
const afloat = page => page.evaluate(async () => {
    const [{ vehicle }, { tryDropBomb }] = await Promise.all(['player/vehicle.js', 'combat/weapons.js'].map(m => import(`/src/${m}`)));
    Object.assign(B, { rides: () => vehicle()?.id ?? 'plane', ping() { tryDropBomb(); B.run(1.3); }, via(...points) { for (const p of points) { B.park = p.toArray?.() ?? p; B.run(0.2); } }, until(f, n = 100) { for (let i = 0; i < n && !f(); i++) B.run(0.1); return f(); } });
});

/** The lake: three stages, three vehicles, and each hands the next one what it needs. */
async function lake() {
    const { page, shot } = await bench('lake'); await afloat(page);
    const sub = await page.evaluate(() => { B.via([0, 200, -130]); const r = B.T.run.room.lake, S = () => B.T.stage(), out = { rides: B.rides(), counts: [] }; for (let i = 0; i < 3; i++) { B.via(S().goal().clone(), [60, 200, -130], [0, 150, -200]); if (i < 2) { B.via([0, 200, -300]); out.counts.push(S().count()); } else { B.via([0, 200, -300]); } } B.run(2.5); return { ...out, task: B.T.run.task, now: B.rides(), towed: r.raft.towed }; });
    check('lake: the submarine brings the three parts home, then a boat is waiting', sub.rides === 'sub' && sub.counts.join() === '1/3,2/3' && sub.task === 1 && sub.now === 'boat', sub); await shot('lake-1-boat', [330, 470, -180], [150, 340, -360]);
    const tow = await page.evaluate(() => { const r = B.T.run.room.lake; B.via(r.raft.at.clone().setY(280)); const towed = r.raft.towed; for (const b of r.buoys) B.via([0, 280, -150], [b.at.x, 280, b.at.z]); const off = r.raft.towed; B.park = [-100, 400, 350]; B.run(3); return { towed, off, task: B.T.run.task, now: B.rides() }; });
    check('lake: the boat tows the raft past the buoys, and the seaplane takes off', tow.towed && !tow.off && tow.task === 2 && tow.now === 'plane', tow);
    const wet = await page.evaluate(() => { const w = B.T.boss(); B.until(() => !w.up()); const under = B.hit(w.hooks[1].unit, 2); B.until(() => w.up()); const above = B.hit(w.hooks[1].unit, 2), body = B.hit(w.unit, 3); for (const h of w.hooks) B.hit(h.unit, 30); B.run(4); return { under, above, body, phase: w.fight.index, trigger: !!w.trigger() }; });
    check('lake: the Wobbler can be hurt only at its hooks, and only out of the water', wet.under === 0 && wet.above > 0 && wet.body === 0 && wet.phase === 1 && wet.trigger, wet);
    const bell = await page.evaluate(() => { const w = B.T.boss(), was = w.mode(); B.via([40, 560, -100], [40, 610, -190]); B.park = [150, 480, 200]; B.run(3); return { was, mode: w.mode(), ring: B.hit(w.rings[0].unit, 30) + B.hit(w.rings[1].unit, 30) }; }); await shot('lake-2-rod', [330, 560, 150], [40, 520, -190]);
    check('lake: the bell on the rod pulls it out, and its rings come within reach', bell.mode !== bell.was && bell.ring > 0, bell);
    const end = await page.evaluate(() => { const w = B.T.boss(); B.run(1.3); const phase = w.fight.index; B.until(() => w.gape() < 0.1); const shut = B.hit(w.unit, 1); B.until(() => w.gape() > 0.6); const open = B.hit(w.unit, 999); B.run(1); return { phase, shut, open, done: B.T.run.done }; });
    check('lake: in the end only its open mouth is soft', end.phase === 2 && end.shut === 0 && end.open > 0 && end.done, end);
    await page.context().close();
}

/** The deep: what the sonar and the lamp are good for, and what each toy brought home leaves behind. */
async function deep() {
    const { page, shot } = await bench('deep'); await afloat(page);
    const lost = await page.evaluate(() => { B.via([0, 100, 330]); const d = B.T.run.room.deep, S = () => B.T.stage(), blind = S().goal(), dark = d.light; B.ping(); const heard = !!B.until(() => S().goal(), 60), out = []; for (let i = 0; i < 3; i++) { for (let k = 0; k < 9 && !S().goal(); k++) B.run(6); B.via(S().goal().clone(), [0, 150, 300]); B.via([0, 70, 505]); out.push(+d.light.toFixed(2)); } B.run(4); return { blind, heard, rides: B.rides(), dark, out, task: B.T.run.task }; });
    check('deep: only a ping shows the way, and every toy brought home makes it lighter', !lost.blind && lost.heard && lost.rides === 'sub' && lost.dark < lost.out[0] && lost.out[0] < lost.out[1] && lost.out[1] < lost.out[2] && lost.task === 1, lost); await shot('deep-1-bell', [180, 190, 330], [-10, 130, 600]);
    const swan = await page.evaluate(() => { const turn = () => { for (let i = 0; i < 3; i++) B.via([200, 100, -200], [300, 46, -330]); }; turn(); const stuck = B.T.stage().count(); for (const u of [...B.airUnits]) B.hit(u, 99); B.run(0.3); for (let i = 0; i < 6 && B.T.run.task === 1; i++) turn(); B.park = [60, 150, 100]; B.run(3); return { stuck, task: B.T.run.task }; });
    check('deep: the paddle wheel turns once the weed is off', swan.task === 2, swan); await shot('deep-2-swan', [60, 240, -150], [330, 170, -420]);
    const lamp = await page.evaluate(() => { B.park = [0, 150, 200]; B.run(4); const w = B.T.boss(), body = B.hit(w.unit, 3); for (let i = 0; i < 3; i++) { B.hit(w.light.unit, 999); B.run(0.5); } return { body, phase: w.fight.index, armed: w.beam.armed }; });
    check('deep: Madame Lantern hides behind her lamps; shot out, the searchlight can be switched on', lamp.body === 0 && lamp.phase === 1 && lamp.armed, lamp);
    const heart = await page.evaluate(() => { const w = B.T.boss(); B.run(1); const blind = B.hit(w.unit, 3); B.via(w.fight.phase?.at ?? [500, 160, -262]); B.run(0.3); const lit = w.shine(); B.park = [-20, 70, -40]; B.until(() => w.dazed() > 0, 250); const open = B.hit(w.unit, 999); B.run(0.3); return { blind, lit, open, phase: w.fight.index }; });
    check('deep: dazzled by the searchlight she shows her heart', heart.blind === 0 && !!heart.lit && heart.open > 0 && heart.phase === 2, heart);
    const end = await page.evaluate(() => { const w = B.T.boss(); B.park = [0, 150, 250]; B.until(() => w.open()); B.run(0.4); const open = B.hit(w.unit, 999); B.run(3); return { open, done: B.T.run.done }; }); await shot('deep-3-asleep', [200, 260, 300], [0, 120, 0]);
    check('deep: hit in the open mouth she goes to sleep', end.open > 0 && end.done, end);
    await page.context().close();
}

/** The other boss of the deep. */
async function glove() {
    const { page, shot } = await bench('deep', 'glove'); await afloat(page);
    const r = await page.evaluate(() => { while (B.T.run.task < B.T.list.length - 1) B.T.skip(); B.park = [0, 150, 150]; B.run(4.5); const w = B.T.boss(), g = w.unit.group, body = B.hit(w.unit, 3); for (const o of w.tips) B.hit(o.unit, 999); B.run(3); const phase = w.fight.index, front = B.hit(w.unit, 3); B.ping(); B.until(() => w.stun() > 0); const stun = w.stun(); B.park = [g.position.x - Math.sin(g.rotation.y) * 150, g.position.y, g.position.z - Math.cos(g.rotation.y) * 150]; B.run(0.1); const back = B.hit(w.unit, 999); B.run(1); const flies = w.fight.index; B.hit(w.unit, 999); B.run(3); return { name: w.name, body, phase, front, stun, back, flies, done: B.T.run.done }; });
    check('deep: Professor Glove is soft at the fingertips, then only from behind while the sonar holds him', r.body === 0 && r.phase === 1 && r.front === 0 && r.stun > 0 && r.back > 0 && r.flies === 2 && r.done, r); await shot('deep-4-glove', [200, 260, 300], [0, 150, 0]);
    await page.context().close();
}

/** The craft of a space map: in the jet's place, with guns, missiles and moving parts of its own, and the jet's hull. */
async function craft(place) {
    const { page } = await bench(place);
    const r = await page.evaluate(async () => {
        const [{ craft }, P, W, { runHooks }, { missiles, bullets }] = await Promise.all(['player/craft.js', 'player/plane.js', 'combat/weapons.js', 'game/hooks.js', 'entities/registry.js'].map(m => import(`/src/${m}`)));
        const c = craft.now, { state, plane } = B, hung = () => { runHooks('frame', 1); return c.stores.reduce((n, p) => n + p.meshes.filter(m => m.visible).length, 0); };
        B.run(0.2); (await import('/src/player/paint.js')).applyOwnCosmetics(); // the pilot's emblem would go on now
        const jet = P.corePlaneComponents.some(m => m.visible) || plane.children.some(m => m.name === 'decal' && m.visible), pose = () => { const out = []; c.group.traverse(o => out.push(...o.rotation.toArray().slice(0, 3), o.position.y)); return out; };
        const rest = pose(); for (let i = 0; i < 40; i++) c.step(1, 1 / 60, { pitch: 1, roll: -1, yaw: 1, turn: 1, speed: 0.3, power: 1.25, brake: 1 });
        const moved = pose().filter((v, i) => Math.abs(v - rest[i]) > 0.05).length;
        plane.updateMatrixWorld(true); const n = bullets.length; W.fireBullet(); W.fireBullet(); const [a, b] = bullets.slice(n).map(x => x.muzzle.clone()); bullets.splice(n);
        state.missileAmmo = state.missileMaxAmmo; const full = hung(), from = missiles.length; W.tryFireMissile(); const left = hung(), own = missiles.slice(from).every(m => m.children[0].geometry === c.stores[0].meshes[0].geometry && m.userData.flame);
        return { on: c.group.parent === plane, jet, boxes: P.planePartLocalBoxes.length, moved, apart: a.distanceTo(b), full, left, own };
    });
    check(`${place}: its craft is in the jet's place, moves its parts, fires from both guns, and a pair of its own missiles goes`, r.on && !r.jet && r.boxes === 4 && r.moved >= 6 && r.apart > 1 && r.full === 6 && r.left === 4 && r.own, r);
    await page.context().close();
}

/** Christmas Eve: what the helicopter, its rope and its rotor do, and the two bosses' phases. Then both flights by the pilot. */
async function christmas() {
    const { page, shot } = await bench('christmas');
    await page.evaluate(async () => {
        const { heli, rope } = await import('/src/player/vehicles/heli.js'), { keys } = await import('/src/input.js'), { simulate } = await import('/src/game/simulation.js');
        Object.assign(B, { heli, rope, keys, room: () => B.T.run.room.parlour, park: [-100, 430, -200],
            /** Held at a point for so long, as a pilot who hovers. */
            hold(at, sec) { const [x, y, z] = at.toArray?.() ?? at; for (let i = 0; i < sec * 60; i++) { B.plane.position.set(x, y, z); heli.vel.set(0, 0, 0); B.state.planeHP = 100; simulate(1); } },
            fly(sec, ...held) { for (const k of held) keys[k] = true; for (let i = 0; i < sec * 60; i++) simulate(1); for (const k of held) keys[k] = false; },
            set(at) { heli.vel.set(0, 0, 0); B.plane.position.set(...at); B.state.planeHP = 100; B.state._graceTimer = 0; } });
    });
    const hover = await page.evaluate(() => { B.set([-100, 300, -200]); const a = B.plane.position.clone(); B.fly(2); const still = a.distanceTo(B.plane.position); const was = B.heli.heading; B.fly(1, 'yawLeft'); const turned = B.heli.heading - was; B.fly(1, 'pitchUp'); const up = B.plane.position.y - a.y; const p = B.plane.position.clone(); B.fly(1.5, 'throttleUp'); return { still, turned, up, ahead: p.distanceTo(B.plane.position), weapons: [B.state.gunMaxAmmo, B.state.bombMaxAmmo] }; });
    check('christmas: the helicopter hangs still by itself, and turns, climbs and flies ahead by its keys', hover.still < 0.5 && hover.turned > 0.8 && hover.up > 20 && hover.ahead > 50 && hover.weapons[1] === 0, hover);
    const knock = await page.evaluate(() => { B.set([-100, 430, -400]); B.heli.heading = Math.PI; B.fly(3, 'throttleUp'); const r = { hp: B.state.planeHP, down: B.state._playerDown, z: B.plane.position.z }; B.heli.heading = 0; return r; });
    check('christmas: flying into the wall hurts and does not bring it down', knock.hp < 100 && knock.hp > 40 && !knock.down && knock.z > -600, knock);
    const lift = await page.evaluate(() => { const P = B.T.stage().people, o = P.next(); B.hold(o.perch.clone().setY(o.perch.y + 80), 4); const state = o.state, saved = P.saved(); B.set([-230, 222, 130]); B.fly(4, 'pitchDown'); return { state, saved, after: P.saved(), landed: B.heli.landed, others: P.list.filter(q => q.state === 'waits').length }; });
    await shot('christmas-1-pad', [-330, 340, 20], [-230, 250, 130]);
    check('christmas: over a gingerbread man the harness brings him up, on the table he gets out', lift.state === 'aboard' && lift.saved === 0 && lift.after === 1 && lift.landed === 'table' && lift.others === 2, lift);
    await page.evaluate(() => { B.T.skip(); B.run(3); }); await shot('christmas-2-fire', [120, 380, -330], [270, 220, -527]);
    const fire = await page.evaluate(() => {
        const s = B.T.stage(), lit = s.blaze.lit().length, f = s.blaze.next().at.clone(), dry = B.heli.release(); B.hold([f.x, f.y + 40, f.z], 1); const fanned = s.blaze.fanned;
        B.hold(B.room().tub, 2.5); const full = B.room().fill, g = s.blaze.next().at.clone(); B.hold([g.x, g.y + 95, g.z], 1); const n = s.blaze.lit().length; B.heli.release(); B.hold([g.x, g.y + 95, g.z], 1.5); return { lit, dry, fanned, full, n, left: s.blaze.lit().length, fill: B.room().fill }; });
    check('christmas: the bucket fills in the tub and puts flames out; low down the rotor fans them', fire.lit >= 4 && fire.dry === false && fire.fanned && fire.full === 1 && fire.left < fire.n && fire.fill === 0, fire);
    const star = await page.evaluate(() => { B.T.skip(); B.run(0.2); const o = B.room().star, dark = !B.room().lit; B.hold(o.at.clone().setY(o.at.y + 36), 2); const held = o.held; B.hold([440, -50 + 644 + 36, 340], 3); return { dark, held, placed: o.placed, lit: B.room().lit, task: B.T.run.task }; });
    check('christmas: the star on the tree lights it and wakes the boss', star.dark && star.held && star.placed && star.lit && star.task === 3, star);
    const nut = await page.evaluate(() => {
        const b = B.T.boss(), r = { body: B.hit(b.unit, 5), arm: B.hit(b.arm.unit, 5) }; B.hit(b.arm.unit, 999); B.run(0.2); r.phase = b.fight.index; r.still = B.hit(b.unit, 5);
        const o = B.room().golden[1]; B.hold(o.at.clone().setY(o.at.y + 40), 2); r.held = o.held; r.shut = r.open = 0;
        for (let i = 0; i < 1500 && b.fight.index === 1; i++) { const m = b.mouth(new THREE.Vector3()), a = b.unit.group.rotation.y; B.hold([m.x + Math.sin(a) * 14, m.y + 44, m.z + Math.cos(a) * 14], 1 / 60); if (b.now.open > 0.6) r.open++; else r.shut++; }
        const g = b.unit.group, way = g.rotation.y; r.jammed = b.fight.index; B.hold([g.position.x + Math.sin(way) * 200, 180, g.position.z + Math.cos(way) * 200], 0.1); r.front = B.hit(b.unit, 5); B.plane.position.set(g.position.x - Math.sin(g.rotation.y) * 200, 180, g.position.z - Math.cos(g.rotation.y) * 200); r.back = B.hit(b.unit, 5); return r; });
    await shot('christmas-3-general', [-60, 330, -150], [150, 200, 60]);
    check('christmas: the General is lacquer until his arm is off and a golden walnut stands in his open mouth, and then only from the front', nut.body === 0 && nut.arm === 50 && nut.phase === 1 && nut.still === 0 && nut.held && nut.jammed === 2 && nut.front === 50 && nut.back === 0, nut);
    const over = await page.evaluate(() => { const g = B.T.boss().unit.group; B.hold([g.position.x + Math.sin(g.rotation.y) * 200, 180, g.position.z + Math.cos(g.rotation.y) * 200], 0.1); B.hit(B.T.boss().unit, 9999); B.run(1); return { done: B.T.run.done, left: B.airUnits.length }; });
    check('christmas: the mission ends with him', over.done && over.left === 0, over);
    await page.context().close();
    for (const draw of ['rescue,fire,general', 'presents,candles,cat']) {
        const p = await open('christmas', undefined, draw), r = await p.evaluate(flyHeli, { limit: 420 }), left = await p.evaluate(async () => (await import('/src/entities/registry.js')).airUnits.length);
        check(`christmas: the scripted pilot finishes ${draw}`, r.done && r.stars >= 2 && !left, r); await p.context().close();
    }
}

/** The aquarium: air clears the water, the gate lets the knight out, his saw frees the fish, and those are what tickles Mr Pleco. */
async function aquarium() {
    const { page, shot } = await bench('aquarium'); await page.evaluate(async () => { const { sonar } = await import('/src/player/vehicles/sub.js'); Object.assign(B, { tank: () => B.T.run.room.tank, ping() { B.state.bombAmmo = 1; sonar.ping(); } }); B.park = [60, 200, 300]; });
    const air = await page.evaluate(() => { const S = B.T.stage(), snails = [...B.airUnits], r = { idle: !!B.tank().idle.group.parent, later: B.hit(snails[1], 2), shells: [] }; for (const u of snails) { const own = u.group.children[0]; B.run(0.6); while (u.hp > 0) { B.hit(u, 3); if (u.hp <= 0) break; B.run(1.5); } B.run(0.2); const top = own.parent.position.y; B.run(2.9); r.shells.push(own.parent !== u.group && !u.group.children.length && own.parent.position.y <= top); (r.clear ??= []).push(+B.tank().clarity.toFixed(2)); } r.power = B.tank().power; B.run(3); return { ...r, over: S !== B.T.stage(), task: B.T.run.task }; });
    check('aquarium: Mr Pleco is there from the start, the snails let go in order, and each makes the water clearer', air.idle && air.later === 0 && air.clear[0] < air.clear[1] && air.clear[1] < air.clear[2] && air.power === 1 && air.task === 1, air);
    check('aquarium: a snail that lets go is one shell, and it rolls off along the ground', air.shells.length === 3 && air.shells.every(Boolean), air.shells); await shot('aquarium-1-clear', [60, 300, 380], [40, 230, -400]);
    const gate = await page.evaluate(() => { const tank = B.tank(), was = tank.knight.isFree, up = []; for (let i = 0; i < 3; i++) { for (let k = 0; k < 40 && !B.T.stage().note().startsWith('You have the pearl'); k++) { B.park = B.T.goal().toArray(); B.run(0.25); } B.park = [-268, 180, 120]; B.run(0.1); B.park = [-268, 42, -30]; B.run(1.2); up.push(+tank.gateUp.toFixed(2)); } B.park = [0, 200, 100]; B.run(3); return { was, up, free: tank.knight.isFree, task: B.T.run.task }; });
    check('aquarium: every pearl lifts the gate, and Sir Swordtail comes out', !gate.was && gate.up[0] > 0.1 && gate.up[0] < gate.up[1] && gate.up[1] < gate.up[2] && gate.free && gate.task === 2, gate);
    const nets = await page.evaluate(() => { const list = B.tank().shoals, r = { silent: 0, n: [] }; B.park = [60, 200, 300]; B.run(1); r.silent = list.filter(o => o.state === 'free').length; for (const o of list) { B.park = [o.at.x + 120, o.at.y - 40, o.at.z * 0.6]; B.run(1); B.ping(); B.run(7); r.n.push(list.filter(q => q.state === 'free').length); } B.run(2.5); return { ...r, task: B.T.run.task }; });
    check('aquarium: a ping near a net sends the knight to saw it open', nets.silent === 0 && nets.n.at(-1) === 3 && nets.task === 3, nets);
    const boss = await page.evaluate(() => { const b = B.T.boss(), u = b.unit, r = {}; B.park = [130, 280, -160]; B.run(1); r.glass = B.hit(u, 5); B.ping(); for (let i = 0; i < 25 && b.laughs() <= 0; i++) B.run(0.2); B.run(0.8); r.laughs = B.hit(u, 5); B.hit(u, 999); B.run(6); r.lamp = b.fight.index; r.fur = B.hit(u, 5); B.park = [0, 240, 250]; B.run(0.2); B.park = [0, 412, 60]; B.run(0.4); B.park = [-300, 300, 250]; B.run(1.5); r.lit = B.tank().lit; r.dark = B.hit(u, 5); B.run(16); r.again = B.tank().lit; r.fur2 = B.hit(u, 5); return r; });
    check('aquarium: his back rings until the fish tickle him, his fur swallows shots until the lamp is out, and he lights it again', boss.glass === 0 && boss.laughs === 50 && boss.lamp === 1 && boss.fur === 0 && !boss.lit && boss.dark === 50 && boss.again && boss.fur2 === 0, boss);
    const end = await page.evaluate(() => { const b = B.T.boss(), u = b.unit, r = {}; B.park = [0, 240, 250]; B.run(0.2); B.park = [0, 412, 60]; B.run(0.4); B.park = [-300, 300, 250]; B.run(1.5); B.hit(u, 999); B.run(0.2); r.phase = b.fight.index; r.mad = B.hit(u, 5); B.park = [600, 164, 160]; for (let i = 0; i < 80 && !b.stuck(); i++) B.run(0.25); B.run(0.5); r.stuck = B.hit(u, 5); B.hit(u, 999); B.run(4); return { ...r, done: B.T.run.done, left: B.airUnits.length }; });
    check('aquarium: the filter gets hold of him, and that is the end of it', end.phase === 2 && end.mad === 0 && end.stuck === 50 && end.done && end.left === 0, end); await shot('aquarium-2-keeper', [560, 300, 170], [690, 250, 332]);
    await page.context().close();
}

const CHAINS = { bathroom, attic, workshop, kitchen, treehouse, classroom, fort, garden, planetarium, toyshop, lake, deep: () => Promise.all([deep(), glove()]), aquarium, christmas }, only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',');
const jobs = Object.entries(CHAINS).filter(([place]) => !only || only.includes(place)).flatMap(([place, chain]) => [...(place === 'christmas' ? [] : [[`${place} mission`, () => mission(place, { classroom: 2, aquarium: 4, workshop: 5 }[place] ?? 3)]]), [`${place} chain`, chain], ...(['fort', 'garden', 'planetarium', 'toyshop'].includes(place) ? [[`${place} craft`, () => craft(place)]] : [])]);
await Promise.all(Array.from({ length: 4 }, async () => { for (let job; (job = jobs.shift());) await guard(job[0], job[1]()); })); // four at a time, or the pages take too long to load
check('no page errors', !errors.length, errors.length ? errors.slice(0, 5) : undefined);
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
