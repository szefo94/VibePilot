// What is shot down in the Toybox and goes on as something else (a cup that falls, a boat that sinks) is there once: its wreck must not
// blink on beside it. Run with `npm run test:toybox-wreck`; BROWSER_PATH as for the other browser tests.
//   node tests/toybox-wreck-browser.mjs --only=lake,stream   just these places
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const PORT = Number(process.env.TEST_PORT ?? 8829), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',');
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

/** The stage to look at, by the id or kind of it, and which units. */
const CASES = [['planetarium', 'cups', 'cups', 'Target'], ['classroom', 'cups', 'cups', 'Target'], ['gamer', 'drinks', 'drinks', 'Target'], ['playground', 'classic', 'pop', 'Jam balloon'], ['stream', 'classic', 'frogs', 'Beaver apprentice'], ['lake', 'classic', 'tow', 'Paper boat'], ['aquarium', 'classic', 'boss', 'Mr Pleco'], ['deep', 'classic', 'boss', 'Madame Lantern'], ['deep', 'glove', 'boss', 'Professor Glove']];
async function look([place, draw, stage, name]) {
    const page = await (await browser.newContext({ viewport: { width: 320, height: 200 } })).newPage();
    await page.addInitScript(() => { localStorage.setItem('vibepilot_first_flight', '1'); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); });
    await page.goto(`${BASE}?toybox=${place}&seed=5&autostart&draw=${draw}`);
    let ready = false; for (let i = 0; i < 300 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    const r = await page.evaluate(async ({ stage, name }) => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { state }, { airUnits }, { beginHits }, { scene }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'entities/registry.js', 'combat/hits.js', 'core/scene.js'].map(m => import(`/src/${m}`)));
        const run = s => { for (let i = 0; i < s * 60; i++) { state.planeHP = 100; simulate(1); } }, called = u => u.name === name || u.label?.name === name || u.blip?.label === name;
        const here = () => airUnits.filter(u => u.hp > 0 && (called(u) || !u.isBoss)), at = () => { const s = T.list[T.run.task]; return s.id === stage || s.kind === stage; };
        const last = T.list.length - 1; if (stage) while (!at() && T.run.task < last) T.skip(); run(5); if (name === 'Paper boat') (await import('/src/toybox/rooms/lakePlay.js')).spawnFleet(T.run.room.lake, 2); // (they come at the buoys)
        const units = here().filter(u => (stage === 'boss' ? u.isBoss : called(u))).slice(0, 2), shown = o => { let n = 0; for (let q = o; q; q = q.parent) { if (!q.visible && q !== o) return 0; if (q === scene) n = 1; } return n; };
        const copies = (geos, not) => { let n = 0; scene.traverse(o => { if (o.isMesh && geos.has(o.geometry.uuid) && o !== not && shown(o)) n++; }); return n; };
        const out = [];
        for (const u of units) {
            const geos = new Set(); u.group.traverse(o => { if (o.isMesh) geos.add(o.geometry.uuid); }); const before = copies(geos); u.resist = null; const h = beginHits('missile'); h.damage(u, 1e7); h.finish(); if (name === 'Paper boat') u.drop(); run(0.1);
            let most = 0; for (let i = 0; i < 40; i++) { run(1 / 60); most = Math.max(most, copies(geos)); } let left = 0; u.group.traverse(o => { if (o.isMesh) left++; });
            out.push({ before, most, wreck: !!u.group.parent && left > 0 });
        }
        return out;
    }, { stage, name });
    check(`${place}: ${name}: shot down it is there once`, r.length > 0 && r.every(o => o.most <= o.before && !o.wreck), r); await page.context().close();
}
const jobs = CASES.filter(([p]) => !only || only.includes(p));
await Promise.all([0, 1].map(async () => { while (jobs.length) { const c = jobs.shift(); await look(c).catch(e => check(`${c[0]}: ${c[3]}`, false, String(e.message).slice(0, 300))); } }));
await browser.close(); console.log(failures ? `${failures} failed` : 'all passed'); process.exit(failures ? 1 : 0);
