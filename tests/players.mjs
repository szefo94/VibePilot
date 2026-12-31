// Three kinds of players at the Toybox missions: a child, a teenager and an adult who plays a lot (tests/helpers/player/profiles.js), each a scripted pilot
// with the hands, the eyes and the attention of such a person. A report, not a test: how many get through, how long it takes, how often they go down, what they overlook.
//   BROWSER_PATH=… npm run players -- [--places=room,kitchen,bathroom] [--modes=normal,hard] [--who=child,teen,adult,machine] [--tries=5]
//        [--whole]       the whole mission; without it only the stage with the boss
//        [--limit=480]   seconds after which a stage counts as given up (--whole: for each stage)
//        [--set=apm:150,lapse:0/0]   other numbers for everybody · [--kids]  the "For kids" mode · [--signs]  first look at how clear pointer and cone are, and use that
//        [--film=DIR]    a film of every flight (needs ffmpeg), with the keys and the mouse of the player over it; [--from=S --long=S] only that part
//        [--out=DIR]     results.json, and the log of every flight as .jsonl · [--jobs=3]  pages at once
// The bot knows walls and where to go once it has seen the goal; it reads every text. See docs/development.md, "Bots that play like people".
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { PLACES } from '../src/toybox/catalog.js';
import { canBeHard } from '../src/game/hardmode.js';
import { flyFair } from './helpers/fairPilot.mjs';
import { flyHeli } from './helpers/heliPilot.mjs';
import { sailStream } from './helpers/streamPilot.mjs';
import { driveMission } from './helpers/toyboxDriver.mjs';
import { flyMission } from './helpers/toyboxPilot.mjs';
import { metrics } from './helpers/player/metrics.js';
import { MACHINE, PROFILES, withChanges } from './helpers/player/profiles.js';

const arg = (name, or) => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? or, has = name => process.argv.includes(`--${name}`), list = (name, or) => arg(name, or).split(',').filter(Boolean);
const places = list('places', 'room,kitchen,bathroom'), modes = list('modes', 'normal,hard'), who = list('who', 'child,teen,adult'), tries = Number(arg('tries', 5)), whole = has('whole'), limit = Number(arg('limit', 480)), out = arg('out');
const ALL = { ...PROFILES, machine: MACHINE };
for (const id of places) if (!PLACES.some(p => p.id === id)) throw new Error(`no such place: ${id}`);
for (const id of who) if (!ALL[id]) throw new Error(`no such player: ${id}`);

const PORT = Number(process.env.TEST_PORT ?? 8861), BASE = `http://localhost:${PORT}/index.html`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];

/** What a pilot calls goes through the player's hands first (helpers/player/seat.js): the module's own things, with these put in front. */
const WRAPPED = {
    'game/simulation.js': 'import { simulate as real } from "./simulation.js?real"; export function simulate(dt) { if (globalThis.__picture) return; const p = globalThis.__player; p?.before(dt); real(dt); p?.after(dt); return globalThis.__filmed?.(); }',
    'player/camera.js': 'import { updateCamera as real } from "./camera.js?real"; export function updateCamera(dt) { if (!globalThis.__picture) real(dt); }',
    'player/arcade.js': 'import { aimAt as real } from "./arcade.js?real"; export function aimAt(dir) { const p = globalThis.__player; if (p) p.aim(dir); else real(dir); }',
    'combat/weapons.js': 'import { tryDropBomb as bomb, tryFireMissile as missile } from "./weapons.js?real"; export function tryDropBomb() { const p = globalThis.__player; if (p) p.tap("bomb", bomb); else bomb(); } export function tryFireMissile() { const p = globalThis.__player; if (p) p.tap("missile", missile); else missile(); }',
};

const film = arg('film');
/** For a film: from __standStill() on the page's time is moved by hand, __tick(ms) at a time, with the timers and the picture that fall due. */
function ownTime() {
    const real = { now: performance.now.bind(performance), date: Date.now, raf: window.requestAnimationFrame.bind(window), later: window.setTimeout.bind(window), stop: window.clearTimeout.bind(window) }; let t = null, day = 0, id = 1e9, drawn = []; const due = new Map();
    performance.now = () => t ?? real.now(); Date.now = () => (t === null ? real.date() : Math.round(day + t));
    window.requestAnimationFrame = f => (t === null ? real.raf(x => (t === null ? f(x) : drawn.push(f))) : drawn.push(f));
    window.setTimeout = (f, ms = 0, ...args) => { if (t === null) return real.later(f, ms, ...args); due.set(++id, [t + ms, () => f(...args)]); return id; }; window.clearTimeout = i => { if (!due.delete(i)) real.stop(i); };
    window.__standStill = () => { t = real.now(); day = real.date() - t; };
    window.__tick = ms => { t += ms; for (const [i, [at, f]] of [...due]) if (at <= t && due.delete(i)) f(); for (const f of drawn.splice(0)) f(t); };
}
async function open(place, mode, { blind = !film, size = { width: 1280, height: 720 } } = {}) {
    const ctx = await browser.newContext({ viewport: size, serviceWorkers: 'block' }), page = await ctx.newPage();
    page.on('pageerror', e => errors.push(`${place} ${mode}: ${e.message}`));
    for (const [file, body] of Object.entries(WRAPPED)) await page.route(url => url.pathname === `/src/${file}` && !url.search.includes('real'), r => r.fulfill({ contentType: 'text/javascript', body: `export * from "./${file.split('/').pop()}?real"; ${body}` }));
    if (film) await page.addInitScript(ownTime);
    await page.addInitScript(([saved, blind]) => {
        localStorage.setItem('vibepilot_settings', JSON.stringify(saved));
        const raf = window.requestAnimationFrame.bind(window), waiting = [];
        window.requestAnimationFrame = f => raf(t => { if (window.__hold) waiting.push(f); else f(t); });
        window.__release = () => { window.__hold = false; waiting.splice(0).forEach(f => raf(f)); };
        if (blind) for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; // (nobody looks)
    }, [{ language: film ? 'pl' : 'en', graphics: 'low', frameLimit: '30', bossMode: mode, kids: has('kids') }, blind]);
    await page.goto(`${BASE}?toybox=${place}&seed=5&autostart&draw=classic`);
    for (let i = 0; ; i++, await wait(200)) { if (await page.evaluate(async () => !!(await import('/src/toybox/index.js'))._toyboxDebug.stage()).catch(() => false)) break; if (i > 600) throw new Error(`${place} did not open`); }
    await page.evaluate(() => { window.__hold = true; });
    return page;
}

/** How large and how clear the pointer and the cone are at each stage, seen from round about: rendered with and without them. → { [stage]: { pointer, cone, hidden } } */
async function signsOf(place) {
    const page = await open(place, 'normal', { blind: false, size: { width: 640, height: 360 } });
    const r = await page.evaluate(async () => {
        const load = m => import(`/src/${m}`), [{ _toyboxDebug: T }, { simulate }, { camera, renderer, scene }, { pointAt }, { solidWorld }, { losFrom }, { state }, { updateBatches }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'core/scene.js', 'toybox/hud.js', 'world/solidWorld.js', 'sim/planeContact.js', 'state.js', 'core/batches.js'].map(load));
        const c2 = document.createElement('canvas'); c2.width = 640; c2.height = 360; const g2 = c2.getContext('2d', { willReadFrequently: true }), INK = [255, 210, 58], out = {}, V = THREE.Vector3;
        const shot = () => { scene.updateMatrixWorld(); camera.updateMatrixWorld(); updateBatches(camera, false); renderer.render(scene, camera); g2.drawImage(renderer.domElement, 0, 0, 640, 360); return g2.getImageData(0, 0, 640, 360).data; };
        const far = (a, i, b, j) => Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1], a[i + 2] - b[j + 2]) / 441 * 1.7, room = T.map.arena.room, S = solidWorld().solids;
        for (let task = 0; task < T.list.length; task++) {
            for (let k = 0; k < 40; k++) { state.planeHP = state.maxHP; simulate(1); }
            const goal = T.goal(); if (goal) {
                const row = { pointer: [], cone: [], hidden: 0, views: 0 }, at = goal.clone();
                for (let k = 0; k < 8; k++) {
                    const w = k * Math.PI / 4, d = k % 2 ? 330 : 200; camera.position.set(at.x + Math.sin(w) * d, Math.max(at.y + 60, room.min[1] + 30), at.z + Math.cos(w) * d);
                    const p = camera.position; if (p.x < room.min[0] + 15 || p.x > room.max[0] - 15 || p.z < room.min[2] + 15 || p.z > room.max[2] - 15 || p.y > room.max[1] - 10 || S.hit(p.x, p.y, p.z, 6, 0) !== 0) continue;
                    row.views++; const to = new V().subVectors(at, p).normalize(); if (!losFrom(S, p.x, p.y, p.z, to.x, to.y, to.z, at.x, at.y, at.z, 0)) row.hidden++;
                    camera.up.set(0, 1, 0); camera.fov = 75; camera.updateProjectionMatrix(); camera.lookAt(at); camera.updateMatrixWorld(); pointAt(at, '', T.units());
                    const cone = scene.getObjectByName('target-cone'), withIt = shot().slice(); cone.visible = false; const bare = shot();
                    let count = 0, sum = 0; for (let i = 0; i < bare.length; i += 4) { const f = far(withIt, i, bare, i); if (f > 0.06) { count++; sum += f; } }
                    const tall = Math.min(150, Math.max(18, p.distanceTo(at) * 0.11)), px = 360 * tall / 2 / (p.distanceTo(at) * Math.tan(75 * Math.PI / 360));
                    row.cone.push([Math.sqrt(count) / px, count ? sum / count : 0]);
                    const q = at.clone().project(camera), x = Math.round((q.x + 1) * 320), y = Math.round((1 - q.y) * 180); let n = 0, s = 0; for (let i = -9; i <= 9; i += 3) for (let j = -9; j <= 9; j += 3) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X > 639 || Y > 359) continue; s += far(INK, 0, bare, (Y * 640 + X) * 4); n++; }
                    row.pointer.push([24, n ? s / n : 0.5]);
                }
                const mean = (list, i) => +(list.reduce((s, v) => s + v[i], 0) / list.length).toFixed(2); if (row.views) out[task] = { step: T.list[task].step, pointer: { size: 24, contrast: mean(row.pointer, 1) }, cone: { size: mean(row.cone, 0), contrast: mean(row.cone, 1) }, hidden: +(row.hidden / row.views).toFixed(2) };
            }
            if (task < T.list.length - 1) T.skip();
        }
        return out;
    });
    await page.context().close(); return r;
}

/** The pilot's steps are taken one by one, and every other one is drawn, with the page's clock standing still in between. → { run(pilot, options), end() } */
async function camera(page, name, id, profile) {
    const LABEL = { child: 'Dziecko, 6-8 lat', teen: 'Nastolatek', adult: 'Doświadczony dorosły', machine: 'Bez ograniczeń' }, from = Number(arg('from', 0)), long = Number(arg('long', 1e9));
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${film}/${name}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
    const cdp = await page.context().newCDPSession(page); let n = 0;
    await page.exposeFunction('__shoot', async () => {
        if (++n / 30 < from) return true;
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true }); if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
        return n / 30 < from + long;
    });
    await page.evaluate(async ({ name, limits }) => {
        const draw = (await import('/tests/helpers/player/overlay.js')).overlay({ name, limits }), { _toyboxDebug: T } = await import('/src/toybox/index.js'); let k = 0, on = true; window.__standStill(); window.__release();
        window.__filmed = async () => { if (!on || ++k % 2) return; draw(globalThis.__player.view()); window.__picture = true; window.__tick(1000 / 30); window.__picture = false; on = await window.__shoot(); if (!on) T.run.done = true; }; // (__picture: the page's own loop draws, and neither steps the simulation nor moves the camera)
    }, { name: LABEL[id], limits: `reakcja ${profile.react[0]} ms · do ${profile.apm} akcji/min · klawisze naraz: ${profile.fingers}` });
    return { run: (pilot, options) => page.evaluate(`(${pilot.toString().replaceAll('simulate(1)', 'await simulate(1)')})(${JSON.stringify(options)}).then(async r => { const { simulate } = await import('/src/game/simulation.js'); for (let i = 0; i < 300; i++) await simulate(1); return r; })`), end: () => new Promise(r => { ff.once('close', r); ff.stdin.end(); }) };
}

const PILOTS = { christmas: flyHeli, fair: flyFair, rug: driveMission, barn: driveMission, desert: driveMission, stream: sailStream };
async function fly({ place, mode, id, seed, signs }) {
    const page = await open(place, mode), profile = withChanges(ALL[id], arg('set'));
    const first = await page.evaluate(async ({ profile, seed, signs, whole }) => {
        const { _toyboxDebug: T } = await import('/src/toybox/index.js'), { simulate } = await import('/src/game/simulation.js');
        for (let i = 0; i < 30; i++) simulate(1);
        if (!whole) for (let i = 0; i < 12 && !(T.list[T.run.task].boss ?? T.list[T.run.task].captain); i++) { T.skip(); for (let k = 0; k < 20; k++) simulate(1); }
        for (let i = 0; i < seed * 7; i++) Math.random(); // (another try, other luck)
        window.__report = await (await import('/tests/helpers/player/seat.js')).sit({ profile, seed, signs });
        return { task: T.run.task, t: T.run.t, stages: T.list.length };
    }, { profile, seed, signs, whole });
    const stages = first.stages - first.task, pilot = PILOTS[place] ?? flyMission, options = { limit: limit * stages, skill: 1, only: whole ? 99 : first.task, more: ['barn', 'desert'].includes(place) ? `/tests/helpers/${place}Plans.js` : undefined }, reel = film ? await camera(page, `${place}-${mode}-${id}-${seed}`, id, profile) : null, r = await (reel ? reel.run(pilot, options) : page.evaluate(pilot, options)).catch(e => ({ error: e.message.slice(0, 200) }));
    await reel?.end(); const { log, ...rest } = await page.evaluate(() => window.__report()); await page.context().close();
    const m = metrics(log), end = log.at(-1), stuck = r.done ? null : log.findLast(e => e.e === 'stage');
    if (out) writeFileSync(`${out}/${place}-${mode}-${id}-${seed}.jsonl`, log.map(e => JSON.stringify(e)).join('\n'));
    return { place, mode, who: id, seed, done: !!r.done, error: r.error, ...m, stars: whole ? end.stars : undefined, times: end.times, stuck: stuck && `${stuck.i + 1}. ${stuck.step}, phase ${stuck.phase + 1}`, ...rest };
}

const mid = l => { const s = l.filter(v => v !== null && v !== undefined).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
for (const dir of [out, film]) if (dir) mkdirSync(dir, { recursive: true });
const signs = {}; if (has('signs')) for (const p of places) { signs[p] = await signsOf(p); for (const s of Object.values(signs[p])) console.log(`signs ${p}: ${s.step}: pointer ${s.pointer.contrast}, cone ${s.cone.contrast} (size ${s.cone.size}), hidden from ${Math.round(s.hidden * 100)} %`); }
const queue = places.flatMap(place => modes.filter(m => m === 'normal' || canBeHard(place)).flatMap(mode => who.flatMap(id => Array.from({ length: tries }, (_, i) => ({ place, mode, id, seed: i + 1, signs: signs[place] ?? {} }))))), results = [];
await Promise.all(Array.from({ length: Number(arg('jobs', 3)) }, async () => { for (let job; (job = queue.shift());) {
    const r = await fly(job).catch(e => ({ place: job.place, mode: job.mode, who: job.id, seed: job.seed, error: e.message.slice(0, 200) })); results.push(r);
    if (has('verbose') || r.error) console.log(JSON.stringify({ ...r, eyes: undefined }));
} }));
if (out) writeFileSync(`${out}/results.json`, JSON.stringify({ places, modes, who, tries, whole, limit, set: arg('set'), signs, results }));

console.log('\nplace       mode    player   through   time s   downs  hurt/min  find ms  dodge ms   apm  answered  stuck at');
for (const place of places) for (const mode of modes) for (const id of who) {
    const rs = results.filter(r => r.place === place && r.mode === mode && r.who === id && !r.error); if (!rs.length) continue;
    const b = rs.flatMap(r => Object.values(r.blows)), shown = b.reduce((n, x) => n + x.shown, 0), stuck = rs.filter(r => r.stuck).map(r => r.stuck);
    console.log([place.padEnd(11), mode.padEnd(7), id.padEnd(8), `${rs.filter(r => r.done).length}/${rs.length}`.padEnd(9), String(Math.round(mid(rs.map(r => r.seconds)))).padEnd(8), String(mid(rs.map(r => r.downs))).padEnd(6), String(mid(rs.map(r => r.hurtPerMin))).padEnd(9), String(mid(rs.map(r => r.findMs)) ?? '-').padEnd(8), String(mid(rs.map(r => r.dodgeMs)) ?? '-').padEnd(10), String(mid(rs.map(r => r.apm))).padEnd(4), (shown ? `${Math.round(100 * b.reduce((n, x) => n + x.answered, 0) / shown)} %` : '-').padEnd(9), [...new Set(stuck)].join('; ')].join(' '));
}
if (errors.length) console.log(`errors on the pages: ${[...new Set(errors)].slice(0, 5).join(' | ')}`);
await browser.close(); process.exit(results.some(r => r.error) ? 1 : 0);
