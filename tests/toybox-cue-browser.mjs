// Billiards and snooker with balls of pressed straw (src/toybox/rooms/cuePlay.js) in a browser: whole games with the keys a player has, a lost
// one, the card of rules, the advice, the co-pilot. Run with `npm run test:toybox-cue`; --only=billiards|snooker|mole|lost|help; BROWSER_PATH as for the others.
/* global B: writable -- the page's own helpers */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const PORT = Number(process.env.TEST_PORT ?? 8841), BASE = `http://localhost:${PORT}/index.html`, wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',');
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' }); process.on('exit', () => server.kill());
for (let i = 0; i < 50 && !(await fetch(BASE).then(r => r.ok, () => false)); i++) await wait(100);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0; const errors = [];
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

async function open(query, settings = {}) {
    const page = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(s => { localStorage.setItem('vibepilot_first_flight', '1'); if (Object.keys(s).length) localStorage.setItem('vibepilot_settings', JSON.stringify(s)); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => { if (!window.__hold) f(t); }); }, settings);
    await page.goto(`${BASE}?${query}&seed=5&autostart`);
    let ready = false; for (let i = 0; i < 200 && !ready; i++, await wait(200)) ready = await page.evaluate(async () => !!(await import('/src/world/solidWorld.js')).solidWorld()).catch(() => false);
    if (!ready) throw new Error('the place was not entered');
    await page.evaluate(async () => {
        window.__hold = true;
        const [{ _toyboxDebug: T }, { simulate }, { state }, { keys }, { cue, powerOf }, { best }, { camera }, W, { vehicle }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'input.js', 'toybox/rooms/cuePlay.js', 'sim/cueBot.js', 'core/scene.js', 'combat/weapons.js', 'player/vehicle.js'].map(f => import(`/src/${f}`)));
        const s = cue(), run = (n = 1) => { for (let i = 0; i < n; i++) { simulate(1); vehicle().camera(1, camera); } }, until = (f, most = 6000) => { let i = 0; while (!f() && i++ < most) run(); return i < most; }, hold = (k, n) => { keys[k] = true; run(n); keys[k] = false; run(2); };
        const ready = () => s.game.turn === 0 && ((s.mode === 'aim' && s.me.k >= 1) || s.mode === 'put');
        window.B = { T, s, state, keys, W, camera, run, until, hold, ready, best, powerOf,
            turn() { until(() => ready() || T.run.done || T.run.lost, 12000); if (s.mode === 'put' && ready()) { const p = best(s.game).put; if (p) Object.assign(s.game.balls[0], p); run(2); hold('fire', 2); until(() => s.mode === 'aim' && s.me.k >= 1); } return s.mode === 'aim' && !T.run.lost && !T.run.done; },
            shoot(angle, speed) { s.angle = angle; s.advice = null; run(2); hold('fire', Math.max(5, Math.round(powerOf(speed) * 74))); until(() => s.mode === 'said', 4000); },
            ram: () => ({ x: s.me.x, y: s.me.y, z: s.me.z }) };
    });
    return page;
}
const whole = async place => {
    const page = await open(`toybox=${place}&bot=easy`), r = await page.evaluate(() => {
        const { s, T } = B, fits = [], fouls = []; let shots = 0, high = 0; const top = () => Math.max(...s.game.balls.filter(o => !o.down).map(o => s.balls.get(o.id).mesh.position.y + 50)), r = s.game.table.r, pile = top() / r, stood = s.game.breaks;
        const near = () => Math.hypot(B.camera.position.x - s.game.table.a / 2, B.camera.position.z); B.turn(); const first = B.best(s.game); let close = Infinity; s.angle = first.angle; s.advice = null; B.run(2); B.hold('fire', 50); B.until(() => { if (s.mode === 'roll') close = Math.min(close, near()); return s.mode === 'said'; }, 4000); const flat = Math.max(...s.game.balls.map(o => o.h ?? 0)); /* (a ball put back on its spot still drops from above) */ while (shots < 160 && (B.turn() || (T.run.lost && T.run.losses < 3 && (B.run(400), B.turn())))) { // (Kostek may have a lucky game)
            if (!shots) { const w = s.game.balls[0], was = { x: w.x, z: w.z }, angle = s.angle; w.x = r - s.game.table.a; w.z = 0; s.angle = Math.PI / 2; B.run(40); high = s.me.y; Object.assign(w, was); s.angle = angle; B.run(40); } // the white at the cushion: he has to climb up
            const a = B.best(s.game), w = s.game.balls[0]; B.run(3); const d = Math.hypot(s.me.x - w.x, s.me.z - w.z); if (d > 80) fits.push(d); high = Math.max(high, s.me.y); B.shoot(a.angle, a.speed); shots++; if (s.verdict.foul) fouls.push(s.verdict.foul);
        }
        B.run(300); return { pile, stood, flat, close, shots, high, fits, fouls, done: T.run.done, over: s.game.over, losses: T.run.losses, stars: T.result().stars, aimed: T.run.times[0], all: T.run.t, potted: s.potted, lie: s.game.balls.filter(o => o.down).map(o => [o.trough, Math.sign(s.balls.get(o.id).mesh.position.z)]), thrown: s.mole.thrown, up: s.game.balls.filter(o => !o.down).length, hidden: s.game.balls.filter(o => o.down && !s.balls.get(o.id).mesh.visible).length };
    });
    check(`${place}: the balls are piled up in three storeys, the break brings them all down, and the camera is there`, r.pile > 4.1 && r.stood && r.flat === 0 && r.close < 480, r);
    check(`${place}: a player who follows the advice wins the game with stars`, r.done && r.over === 0 && r.stars >= 1 && r.shots > 3, r); check(`${place}: the ram stands at the white on every turn, up on what is in the way`, !r.fits.length && r.high > 20, r);
    check(`${place}: the clock runs only while the player is at the table`, r.aimed > 1 && r.aimed < r.all * 0.6, r); check(`${place}: the mole has shot what was potted into the troughs`, r.potted[0] + r.potted[1] > 5 && r.hidden === 0 && r.thrown >= r.lie.length && r.lie.every(([who, side]) => side === (who ? 1 : -1)), r); await page.context().close();
};
async function mole() {
    const page = await open('toybox=snooker&bot=easy'), r = await page.evaluate(() => {
        const { s } = B; B.turn(); const { balls, table } = s.game, o = balls.find(q => q.id === 7), w = balls[0], p = table.pockets.find(q => q.x > 0 && q.z > 0), spot = { x: o.x, z: o.z }, a = Math.atan2(p.x - p.mouth[0] + 90, p.z - p.mouth[1] + 90);
        o.x = p.mouth[0] - 90; o.z = p.mouth[1] - 90; w.x = o.x - Math.sin(a) * 160; w.z = o.z - Math.cos(a) * 160; B.run(40); B.keys.fire = false; s.angle = a; s.advice = null; B.hold('fire', 26); B.until(() => s.mode === 'said', 3000);
        const b = s.balls.get(7), away = b.held, foul = s.verdict.foul; let high = 0, out = 0, early = false, n = 0; while (b.held && n++ < 400) { B.run(); high = Math.max(high, b.mesh.position.y + 50); out = Math.max(out, s.mole.up); if (s.mode !== 'said') early = true; }
        return { away, foul, high, out, early, n, off: Math.hypot(b.mesh.position.x - spot.x, b.mesh.position.z - spot.z), low: b.mesh.position.y + 50, thrown: s.mole.thrown, shown: b.mesh.visible };
    });
    check('mole: a colour that comes back is thrown from the pocket onto its spot, and the next turn waits for it', r.away && r.high > 120 && r.out === 1 && !r.early && r.n < 200 && r.off < 1 && r.low < 25 && r.shown && r.thrown >= 1, r); await page.context().close();
}
async function lost() {
    const page = await open('toybox=snooker&bot=good'), r = await page.evaluate(() => {
        const { s, T } = B; let n = 0; while (n++ < 140 && B.turn()) { const o = s.game.balls.find(q => q.id === 7 && !q.down) ?? s.game.balls.find(q => q.id && !q.down), w = s.game.balls[0]; B.shoot(Math.atan2(o.x - w.x, o.z - w.z), 9); }
        const lostIt = !!T.run.lost, text = document.getElementById('toybox-lost').textContent, was = s.game.scores.join(); B.run(400); return { lostIt, text, was, losses: T.run.losses, now: s.game.scores.join(), level: s.level, again: B.turn(), time: T.run.times[0], task: T.run.task, done: T.run.done };
    });
    check('lost: Kostek wins against one who only hits the black, it says why, and a new game begins', r.lostIt && r.text.length > 30 && r.losses === 1 && r.now === '0,0' && r.again && !r.done && r.time < 5, r); await page.context().close();
}
async function help() {
    let page = await open('toybox=billiards'); const r = await page.evaluate(() => {
        const { s, W, state } = B, card = document.getElementById('cue-rules'), first = !card.hidden; W.tryDropBomb(); const away = card.hidden; W.tryDropBomb(); const back = !card.hidden; B.turn();
        const a0 = s.angle; B.hold('yawRight', 20); const right = s.angle - a0, w = s.game.balls[0], side = s.me.x; B.hold('rollRight', 3); const fine = Math.abs(s.angle - a0 - right); const low = B.camera.position.y; B.hold('throttleDown', 50); B.run(30); const high = B.camera.position.y; // (S looks from above)
        W.tryFireMissile(); const spin = s.spin; W.tryDeployFlares(); B.run(80); const advised = { angle: s.angle - s.advice.shot.angle, mark: s.mark, left: state.flareAmmo };
        B.keys.fire = true; B.run(20); const charged = s.charge !== null; W.tryFireMissile(); const taken = s.charge === null; B.run(10); B.keys.fire = false; B.run(5); const still = s.mode === 'aim';
        const gap = n => { B.run(20); B.keys.fire = true; B.run(n); const g = s.gap; W.tryFireMissile(); B.keys.fire = false; B.run(20); return g; }, soft = gap(16), hard = gap(70); s.advice = null; B.keys.fire = true; B.run(70); B.keys.fire = false; const w0 = { ...s.game.balls[0] }; let ran = 0; while (s.mode !== 'roll' && ran < 90) { B.run(); ran++; } const meets = Math.hypot(s.me.x - w0.x, s.me.z - w0.z); B.until(() => s.mode === 'said', 4000); B.turn();
        B.shoot(s.angle + 0.9, 3); const foul = s.verdict.foul, said = document.getElementById('toybox-banner').textContent; B.until(() => s.game.turn === 1 && (s.mode === 'think' || s.mode === 'sight')); B.until(() => s.me.k >= 1); const x = B.ram(); B.hold('throttleDown', 60); const y = B.ram();
        return { soft, hard, ran, meets, first, away, back, right, fine, low, high, spin, advised, charged, taken, still, foul, said, drove: Math.hypot(x.x - y.x, x.z - y.z), side, w: w.x };
    });
    check('the card of rules is there on the first visit, and a key puts it away and back', r.first && r.away && r.back, r); check('A D go round the white, the arrows aim finely, S looks from above', r.right < -0.1 && r.fine > 0.0005 && r.fine < 0.03 && r.high > r.low + 60, r);
    check('spin is chosen, the advice turns the ram and marks the strength', r.spin === 'follow' && Math.abs(r.advised.angle) < 0.01 && r.advised.mark > 0 && r.advised.left === 2, r); check('another key takes the shot back', r.charged && r.taken && r.still, r); check('a harder shot is a longer run-up, and the charge ends at the white within half a second', r.hard > r.soft + 50 && r.ran > 5 && r.ran < 30 && r.meets < 70, r); check('a foul is explained', !!r.foul && r.said.length > 40, r); check('while Kostek plays one may walk about', r.drove > 20, r); await page.context().close();
    page = await open('toybox=billiards', { copilot: 'normal', copilotHelp: 'all' }); const c = await page.evaluate(async () => {
        const { s, T } = B, { copilot } = await import('/src/player/copilot/mode.js'); if (!copilot()) return { off: true }; let shots = 0, fouls = 0; while (shots < 80 && (B.until(() => B.ready() || T.run.done || T.run.lost, 12000), !T.run.done && !T.run.lost)) { if (s.mode === 'put') { B.hold('fire', 3); continue; } B.run(60); B.hold('fire', 90); B.until(() => s.mode === 'said', 3000); shots++; if (s.verdict.foul) fouls++; } B.run(200); return { shots, fouls, done: T.run.done, lost: T.run.losses };
    });
    check('with the co-pilot one key is enough for a whole game', !c.off && (c.done || c.lost) && c.fouls <= c.shots / 3, c); await page.context().close();
}
const parts = { billiards: () => whole('billiards'), snooker: () => whole('snooker'), mole, lost, help };
for (const [name, part] of Object.entries(parts)) if (!only || only.includes(name)) await part().catch(e => check(name, false, e.message.slice(0, 400)));
check('no page errors', !errors.length, errors.slice(0, 5));
await browser.close(); console.log(failures ? `\n${failures} failed` : '\nall passed'); process.exit(failures ? 1 : 0);
