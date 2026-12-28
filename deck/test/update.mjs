/**
 * One built version of the app replaces itself with a newer one: node deck/test/update.mjs   (Linux; no screen: xvfb-run -a …)
 * Builds a made-up newer version, serves it on this computer, and presses the button in a copy of dist/VibePilot-Deck.AppImage.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, createReadStream, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { _electron } from 'playwright-core';

const DECK = join(import.meta.dirname, '..'), NEWER = '99.0.0', PORT = +(process.env.TEST_PORT ?? 8932), NAME = 'VibePilot-Deck.AppImage';
let failed = 0;
const check = (name, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${more}`); if (!ok) failed++; };
const sum = path => createHash('sha256').update(readFileSync(path)).digest('hex');

const dir = mkdtempSync(join(tmpdir(), 'deck-update-')), released = join(dir, 'released'), mine = join(dir, NAME);
const build = (...more) => execFileSync('npx', ['electron-builder', '--linux', 'AppImage', '--x64', '--publish', 'never', ...more], { cwd: DECK, stdio: 'ignore' });
if (!process.argv.includes('--built')) build(); // (--built: dist/ is fresh)
build(`--config.extraMetadata.version=${NEWER}`, `--config.directories.output=${released}`);
copyFileSync(join(DECK, 'dist', NAME), mine);
mkdirSync(join(dir, 'config'));

let broken = true; // at first the file on the server is not the one the checksum is of
let asked = 0; // how many times a started app looked for a new version
const server = createServer((req, res) => {
    const name = new URL(req.url, 'http://x').pathname.slice(1);
    if (name === 'latest-linux.yml') asked++;
    if (name === NAME && broken) { res.end('something else'); return; }
    try { const { size } = statSync(join(released, name)); res.writeHead(200, { 'Content-Length': size }); createReadStream(join(released, name)).pipe(res); } catch { res.writeHead(404).end(); }
}).listen(PORT);

const env = { ...process.env, VIBEPILOT_UPDATES: `http://localhost:${PORT}`, XDG_CONFIG_HOME: join(dir, 'config'), XDG_CACHE_HOME: join(dir, 'cache') };
const args = process.getuid() === 0 ? ['--no-sandbox'] : [];
const open = async () => { const app = await _electron.launch({ executablePath: mine, args, env }); const page = await app.firstWindow(); await page.waitForSelector('#version:not(:empty)'); return { app, page }; };
/** The process of the app that started by itself: Chromium's lock in its folder is a link named after it. */
const started = () => { for (const folder of readdirSync(join(dir, 'config'))) try { return +readlinkSync(join(dir, 'config', folder, 'SingletonLock')).split('-').pop(); } catch { /* another folder */ } return null; };
const before = sum(mine);
try {
    let { app, page } = await open();
    await page.waitForSelector('#update:not([hidden])', { timeout: 15000 });
    check('the start page tells of the newer version', (await page.textContent('#update')).includes(NEWER));
    if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'update.png') });
    await page.click('#update');
    await page.waitForSelector('#note:not([hidden])', { timeout: 20000 });
    check('a file that is not what it should be is refused, the old one stays', sum(mine) === before);
    broken = false; asked = 0;
    const first = app.process(), ended = new Promise(done => { first.once('exit', () => done(true)); setTimeout(done, 40000, false).unref(); });
    await page.click('#update');
    check('the old version ends', await ended);
    check('the file is the newer one, with the same name, and can be run', sum(mine) === sum(join(released, NAME)) && (statSync(mine).mode & 0o100) !== 0);
    if (process.getuid() === 0) console.log('SKIP it starts by itself (Chromium does not start for root without a switch)');
    else {
        for (let i = 0; i < 60 && !asked; i++) await sleep(500);
        check('it starts by itself', asked > 0);
        const pid = started();
        if (pid) process.kill(pid);
        await sleep(2000);
    }
    ({ app, page } = await open());
    check('it starts as the newer version', (await page.textContent('#version')).includes(NEWER));
    await page.waitForTimeout(3000);
    check('and has nothing newer to offer', await page.locator('#update').isHidden());
    await app.close();
} catch (e) { check('no error', false, e.stack); }
server.close();
rmSync(dir, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
