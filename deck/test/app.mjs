/**
 * The app in a real window, on a computer that is no Deck: node deck/test/app.mjs   (no screen: xvfb-run -a -s "-screen 0 1280x800x24" …)
 * The controller is a pipe that sends made-up reports, Steam's gamepad is a made-up one in the page, the game comes from this folder.
 *   APP=path/to/VibePilot.AppImage   the built app instead of the sources
 *   SHOTS=folder                     screenshots of the start and of the test
 */
import { execFileSync } from 'node:child_process';
import { closeSync, constants, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright-core';
import { startServer } from '../../scripts/serve.mjs';

const DECK = join(import.meta.dirname, '..'), PORT = +(process.env.TEST_PORT ?? 8931), URL = `http://localhost:${PORT}/`;
let failed = 0;
const check = (name, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${more}`); if (!ok) failed++; };

const dir = mkdtempSync(join(tmpdir(), 'deck-app-')), about = join(dir, 'sys/hidraw7/device'), pipe = join(dir, 'dev/hidraw7');
mkdirSync(about, { recursive: true }); mkdirSync(join(dir, 'dev')); mkdirSync(join(dir, 'home/Desktop'), { recursive: true });
writeFileSync(join(about, 'uevent'), 'HID_ID=0003:000028DE:00001205\n'); writeFileSync(join(about, 'report_descriptor'), Buffer.from([0x06, 0xff, 0xff]));
execFileSync('mkfifo', [pipe]);
const controller = openSync(pipe, constants.O_RDWR | constants.O_NONBLOCK);
const report = new DataView(new ArrayBuffer(64));
report.setUint16(0, 1, true); report.setUint8(2, 9);
const sending = setInterval(() => { try { writeSync(controller, new Uint8Array(report.buffer)); } catch { /* nobody reads: the pipe is full */ } }, 8);

const env = { ...process.env, VIBEPILOT_URL: URL, VIBEPILOT_HIDRAW: `${join(dir, 'sys')}:${join(dir, 'dev')}`, HOME: join(dir, 'home'), XDG_CONFIG_HOME: join(dir, 'config'), LANG: 'pl_PL.UTF-8', LANGUAGE: 'pl' };
const where = process.env.APP ? { executablePath: process.env.APP, args: [] } : { args: [DECK, '--ozone-platform=x11'] };
if (process.getuid() === 0) where.args.push('--no-sandbox'); // (Chromium refuses its sandbox to root)
const app = await _electron.launch({ ...where, env });
let server = null;
try {
    const page = await app.firstWindow();
    await page.waitForSelector('#version:not(:empty)');
    const at = () => page.evaluate(() => document.activeElement.id);
    // Steam's gamepad, made up
    const holdPad = (...down) => page.evaluate(down => {
        const pad = { id: 'Steam Virtual Gamepad (STANDARD GAMEPAD Vendor: 28de Product: 11ff)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: +down.includes(i) })) };
        navigator.getGamepads = () => [pad];
    }, down);
    const frames = () => page.evaluate(() => new Promise(done => { let left = 3; const next = () => (left-- ? requestAnimationFrame(next) : done()); next(); }));
    const press = async button => { await holdPad(button); try { await frames(); await holdPad(); await frames(); } catch { /* the button led to another page */ } };
    const shot = async name => { if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `${name}.png`) }); };

    check('Play is chosen at the start', await at() === 'play');
    check('the page has no Node and only its own calls', await page.evaluate(() => typeof require === 'undefined' && Object.keys(window.deck).sort().join() === 'about,newVersion,onPercent,onReport,play,quit,read,save,update'));
    if (await page.evaluate(() => document.documentElement.lang) !== 'pl') { await page.click('#language'); }
    check('the texts are in Polish', await page.textContent('#play') === 'Graj');
    await shot('start');

    // --- No network, no copy yet ---
    await press(0);
    await page.waitForSelector('#note:not([hidden])', { timeout: 15000 });
    check('the game does not load: the app says so', (await page.textContent('#note')).length > 20);

    // --- The test of the controls ---
    await press(13);
    check('the d-pad moves the choice', await at() === 'controls');
    await press(0);
    await page.waitForFunction(() => document.querySelector('#raw .state.good'), null, { timeout: 15000 });
    report.setUint32(8, 0x8000 | 0x80, true); report.setUint32(12, 0x600, true); // L5 and A, L4 and R4
    report.setInt16(16, 20000, true); report.setUint16(56, 9000, true); report.setInt16(30, 3000, true);
    await holdPad(0, 4); await page.waitForTimeout(700);
    const seen = id => page.$$eval(`#${id} .key.seen`, els => els.map(e => e.textContent).join(' '));
    check('read directly: back buttons', await seen('raw') === 'A L4 R4 L5', await seen('raw'));
    check('read directly: trackpad, its pressure, gyro', (await page.$$eval('#raw b.seen', els => els.length)) === 3);
    check('Steam\'s gamepad beside it', await seen('steam') === 'A L1', await seen('steam'));
    await shot('test');
    check('everything fits on the screen', await page.evaluate(() => [...document.querySelectorAll('#test section, #test footer')].every(e => e.scrollHeight <= e.clientHeight + 1 && e.getBoundingClientRect().bottom <= innerHeight)));
    await page.click('#save');
    await page.waitForFunction(() => document.getElementById('said').textContent);
    const said = await page.textContent('#said'), path = said.slice(said.indexOf('/'));
    const text = readFileSync(path, 'utf8');
    check('the report is saved', path.startsWith(dir) && /gyroX: yes/.test(text) && /not noticed: .*R5/.test(text), path);
    report.setUint32(8, 0, true); report.setUint32(12, 0, true);
    await holdPad(1);
    await page.waitForSelector('#home:not([hidden])', { timeout: 5000 });
    check('B held goes back', true);
    await holdPad();

    // --- The game ---
    server = await startServer(PORT);
    await page.click('#play');
    await page.waitForURL(`${URL}**`, { timeout: 30000 });
    await page.waitForLoadState('load');
    const game = await page.evaluate(() => ({ deck: typeof window.deck, node: typeof window.require, w: innerWidth, h: innerHeight, gl: !!document.createElement('canvas').getContext('webgl2') }));
    check('the game opens and gets none of the app\'s calls', game.deck === 'undefined' && game.node === 'undefined');
    // (without a window manager, as in Xvfb, a full-screen window is a pixel short)
    check('the game has the whole screen and WebGL', game.w >= 1279 && game.h >= 799 && game.gl, JSON.stringify(game));
    check('the game may not reach the controller\'s files', (await page.evaluate(async () => (await navigator.hid?.getDevices())?.length ?? 0)) === 0);
    await shot('game');
    await page.evaluate(() => { location.href = 'https://example.com/'; });
    await page.waitForTimeout(500);
    check('it cannot lead anywhere else', page.url().startsWith(URL));
    const PRELOAD_WORLD = 999; // where Electron runs preload.cjs, with a navigator of its own
    await app.evaluate(({ BrowserWindow }, world) => BrowserWindow.getAllWindows()[0].webContents.executeJavaScriptInIsolatedWorld(world, [{
        code: 'navigator.getGamepads = () => [{ buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 8 || i === 9 })) }]; 0',
    }]), PRELOAD_WORLD);
    await page.waitForURL('vibepilot://**', { timeout: 10000 });
    check('View and Menu held in the game lead back to the start', true);
} catch (e) { check('no error', false, e.stack); }
await app.close().catch(() => {});
server?.close(); clearInterval(sending); closeSync(controller);
rmSync(dir, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
