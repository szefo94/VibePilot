// The Hangar's Garage (src/ui/garage.js, src/player/dress.js): every machine stands on the turntable, takes a paint, a decal and each of
// its extras and gives them back, what is chosen is saved and worn in the flight, and none of it moves the seeded map or the hits.
//   npm run test:garage       BROWSER_PATH as for the other browser tests
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const PORT = Number(process.env.TEST_PORT ?? 8867), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms));
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
/** Results of the Toybox and a career, as the game stores them. */
const store = { vibepilot_first_flight: '1' };
async function open(query, extra = {}, size = { width: 1280, height: 720 }) {
    const page = await (await browser.newContext({ viewport: size, locale: 'en-GB' })).newPage(); page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    await page.addInitScript(s => { for (const [k, v] of Object.entries(s)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, { ...store, ...extra });
    await page.goto(BASE + query);
    return page;
}
const shows = (page, id) => page.waitForFunction(id => document.querySelector('.plane-preview-canvas')?.dataset.shows === id, id, { timeout: 60000 });
const enter = async page => { await page.waitForFunction(() => !document.querySelector('#start-menu [data-action="hangar"]').disabled, null, { timeout: 60000 }); await page.click('#start-menu [data-action="hangar"]'); };
const world = async page => { for (let i = 0; i < 300; i++, await wait(200)) if (await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false)) return; throw new Error('no world'); };

async function menu() {
    const page = await open('?toybox=sandbox');
    await page.waitForFunction(() => document.querySelector('#start-menu')?.dataset.ride);
    const ride = await page.evaluate(() => document.querySelector('#start-menu').dataset.ride);
    await enter(page); await shows(page, ride);
    const picks = await page.evaluate(() => [...document.querySelectorAll('.garage-pick')].map(b => b.dataset.machine));
    check('the garage opens at what the chosen mission is flown in, among 26 machines', ride !== 'jet' && picks.length === 26, { ride });
    const none = [];
    for (const id of picks) {
        await page.click(`.garage-pick[data-machine="${id}"]`); await shows(page, id).catch(() => none.push(id));
        const row = await page.evaluate(() => [...document.querySelectorAll('.cos-item[data-kind="extra"]')].map(b => b.disabled).join());
        if (row !== 'false,false,true,true') none.push(`${id}: ${row}`);
    }
    check('each of them stands on the turntable; of its extras the first is open', !none.length, none);
    // The tank's page: the free extra; five stars in the tank open the second and, by the number of stars, the first paint
    const reach = () => page.evaluate(async () => (await import('/src/ui/hangar.js'))._hangarDebug().reach);
    await page.click('.garage-pick[data-machine="tank"]'); await wait(300); const first = await reach(); await page.click('.cos-item[data-id="cat"]'); await wait(300);
    check('a choice does not change the size it is shown in', first > 10 && Math.abs(await reach() - first) < 0.01, { first, now: await reach() });
    await page.keyboard.press('Escape');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('vibepilot_career')).garage);
    check('leaving the Hangar saves the choice', saved.looks.tank?.extra === 'cat' && Object.keys(saved.looks).length === 1, saved);
    // Three stars earned in the tank and three elsewhere: all its extras, and the paint that five stars open
    await page.evaluate(async () => { const { saveResult } = await import('/src/toybox/catalog.js'); for (const id of ['sandbox', 'yard']) saveResult(id, { stars: 3, time: 200, score: 100 }); });
    await enter(page); await shows(page, ride); await page.click('.garage-pick[data-machine="tank"]'); await shows(page, 'tank');
    const open3 = await page.evaluate(() => Object.fromEntries(['crown', 'olive', 'mint'].map(id => [id, !document.querySelector(`.cos-item[data-id="${id}"]`)?.disabled])));
    await page.click('.cos-item[data-id="crown"]'); await page.click('.cos-item[data-id="olive"]'); await page.click('.garage-all'); await page.keyboard.press('Escape');
    const all = await page.evaluate(() => { const c = JSON.parse(localStorage.getItem('vibepilot_career')); return { stars: c.garage.stars, tank: c.garage.looks.tank, painted: Object.values(c.garage.looks).filter(l => l.paint === 'olive').length, jet: c.cosmetics.paint }; });
    check('stars in the tank open its extras and, by their number, paints for everything', open3.crown && open3.olive && !open3.mint && all.stars === 6 && all.tank.extra === 'crown' && all.painted === 25 && all.jet === 'olive', { open3, all });
    check('the pages threw nothing', !page.errors.length, page.errors); await page.context().close();
}
async function dressing() {
    const page = await open(''); await page.waitForFunction(() => document.querySelector('#start-menu')?.dataset.ride);
    const r = await page.evaluate(async () => {
        await (await import('/src/game/worldLoad.js')).loadGame();
        const { GARAGE } = await import('/src/career/garage.js'), { dress } = await import('/src/player/dress.js'), { VEHICLES } = await import('/src/player/vehicles/index.js'), { buildPaintedPlane } = await import('/src/player/paint.js');
        const crafts = { cardboard: 'cardboard', firefly: 'firefly', shuttle: 'shuttle', rocket: 'tinRocket', wyvern: 'wyvern', gryphon: 'gryphon' }, bad = [], tris = {};
        const looks = g => { const out = []; g.traverse(o => { if (o.isMesh) out.push(o.geometry.uuid); }); return out.join(); };
        const worn = g => { const out = []; g.traverse(o => { if (o.name === 'worn') out.push(o); }); return out; };
        for (const m of GARAGE) {
            const g = m.id === 'jet' ? buildPaintedPlane({}) : crafts[m.id] ? Object.values(await import(`/src/toybox/crafts/${crafts[m.id]}.js`)).find(f => typeof f === 'function')().group : (await VEHICLES[m.id]()).default.mesh();
            const before = looks(g); g.updateMatrixWorld(true);
            const body = new THREE.Box3().setFromObject(g).expandByScalar(0.01);
            if (m.id !== 'jet') { dress(g, m.id, { paint: 'mint', decal: 'heart' }); if (looks(g) === before) bad.push(`${m.id}: no paint`); if (worn(g).length !== m.badges.length) bad.push(`${m.id}: badges`); }
            for (const e of m.extras) {
                dress(g, m.id, { extra: e.id }); g.updateMatrixWorld(true);
                const [o] = worn(g), at = o?.getWorldPosition(new THREE.Vector3());
                if (worn(g).length !== 1 || !body.containsPoint(at)) bad.push(`${m.id}: ${e.id}`);
                let n = 0; o?.traverse(q => { if (q.isMesh) n += (q.geometry.index?.count ?? q.geometry.attributes.position.count) / 3; }); tris[e.prop] = n;
            }
            dress(g, m.id, {}); if (looks(g) !== before || worn(g).length) bad.push(`${m.id}: not undressed`);
        }
        return { bad, most: Math.max(...Object.values(tris)) };
    });
    check('every machine takes a paint, its badges and its extras, and gives them all back', !r.bad.length, r.bad);
    check('an extra is a small model', r.most < 4000, r.most); await page.context().close();
}
async function flights() {
    const career = JSON.stringify({ v: 1, xp: 0, garage: { stars: 60, looks: { tank: { paint: 'navy', decal: 'paw', extra: 'cat' }, tractor: { paint: 'mint', extra: 'flowers' }, combine: { extra: 'cowbell' }, loader: { paint: 'navy' }, cardboard: { paint: 'mint', extra: 'pennant' } } } });
    const see = async place => {
        const page = await open(`?toybox=${place}&seed=5&autostart`, { vibepilot_career: career }, { width: 320, height: 200 }); await world(page); await wait(600);
        const r = await page.evaluate(async () => {
            const { plane } = await import('/src/player/plane.js'), { scene } = await import('/src/core/scene.js'), { stepProps } = await import('/src/player/props.js');
            let own = 0, all = 0; plane.traverse(o => { if (o.name === 'worn') own++; }); scene.traverse(o => { if (o.name === 'worn') all++; });
            return { own, all, step: typeof stepProps };
        });
        r.errors = page.errors; await page.context().close(); return r;
    };
    const [tank, field] = [await see('sandbox'), await see('field')];
    check('the tank wears its cat and its badge in the sandbox', tank.own === 2 && !tank.errors.length, tank);
    check('in the field the machines that stand about are dressed too', field.own === 1 && field.all === 3 && !field.errors.length, field);
}
async function narrow() {
    const bad = [];
    for (const [w, h] of [[390, 844], [844, 390], [768, 1024], [1280, 720]]) {
        const page = await open('', {}, { width: w, height: h }); await enter(page); await shows(page, 'jet');
        const r = await page.evaluate(() => { const c = document.querySelector('.plane-preview-canvas').getBoundingClientRect(), d = document.querySelector('.hangar-done').getBoundingClientRect(); return { side: document.querySelector('#hangar').scrollWidth - innerWidth, seen: c.top >= 0 && c.bottom <= innerHeight && c.height > 100, done: d.bottom <= innerHeight || innerWidth < 621 }; });
        if (r.side > 0 || !r.seen || !r.done) bad.push({ w, h, ...r }); await page.context().close();
    }
    check('phone, tablet and desktop: the machine is in sight, nothing sticks out sideways', !bad.length, bad);
}
for (const part of [menu, dressing, flights, narrow]) await part().catch(e => check(part.name, false, String(e.message).slice(0, 400)));
await browser.close(); console.log(failures ? `${failures} failed` : 'all passed'); process.exit(failures ? 1 : 0);
