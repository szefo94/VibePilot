// Capture the real game's World Manifest (BOT-09) for the capacity swarm (tests/swarm.mjs): an in-process multiplayer
// server serves the game, a headless browser joins a TDM room with a fixed seed, and the exact body of its POST /world is
// written to tests/fixtures/. The swarm never synthesises a manifest — it uploads this one, so the server flies its bots
// over the same terrain and unit table a real player's browser would send (RESEARCH Pitfall 3).
//
//   BROWSER_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" node scripts/capture-manifest.mjs
//   node scripts/capture-manifest.mjs --seed 4242 --out tests/fixtures/manifest-tdm-4242.json
//
// Options:
//   --seed N     map seed (default 4242); the swarm's HELLO uses the same seed, or the server refuses the upload (400)
//   --out FILE   where to write the body (default tests/fixtures/manifest-tdm-<seed>.json)
//   --browser P  Chromium-based executable (or BROWSER_PATH)
//
// Checks before writing: the body parses, mode 'tdm', the seed matches, and manifestHash(body) equals the hash the server
// accepted for the room. Prints PASS captureManifest (size, hash) or FAIL and exits 1.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { startMpServer } from '../server/server.mjs';
import { manifestHash } from '../src/net/hash.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const { values: opt } = parseArgs({ options: { seed: { type: 'string', default: '4242' }, out: { type: 'string' }, browser: { type: 'string' } } });
const seed = Number(opt.seed);
if (!Number.isInteger(seed) || seed <= 0) { console.error('--seed must be a positive whole number'); process.exit(1); }
const out = resolve(ROOT, opt.out ?? `tests/fixtures/manifest-tdm-${seed}.json`);
const wait = ms => new Promise(r => setTimeout(r, ms));
const fail = (why, info) => { console.log(`FAIL captureManifest ${why}${info === undefined ? '' : ' ' + JSON.stringify(info)}`); return 1; };

const srv = await startMpServer({ port: 0, log: () => {} });
const browser = await chromium.launch({ executablePath: opt.browser ?? process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let code;
try {
    const page = await browser.newPage();
    let body = null;
    page.on('request', r => { if (body === null && r.method() === 'POST' && new URL(r.url()).pathname === '/world') body = r.postData(); });
    await page.goto(`http://127.0.0.1:${srv.port}/?mp=tdm&room=cap&seed=${seed}&autostart&invulnerable`, { timeout: 120000 });
    let room = null;
    for (const end = Date.now() + 180000; Date.now() < end; await wait(250)) {
        room = srv.debugRoom('tdm:cap');
        if (room?.world.ready && body !== null) break;
    }
    if (!room?.world.ready || body === null) code = fail('the room never got its manifest', { ready: !!room?.world.ready, body: body !== null });
    else {
        let m = null;
        try { m = JSON.parse(body); } catch { /* checked below */ }
        const h = m && manifestHash(m);
        if (!m) code = fail('body is not JSON');
        else if (m.mode !== 'tdm' || m.seed !== seed) code = fail('wrong mode or seed', { mode: m.mode, seed: m.seed });
        else if (h !== room.world.hash) code = fail('hash differs from the one the server accepted', { h, server: room.world.hash });
        else {
            writeFileSync(out, body); // the exact bytes the browser uploaded
            console.log(`PASS captureManifest ${JSON.stringify({ file: out.slice(ROOT.length + 1).replaceAll('\\', '/'), bytes: Buffer.byteLength(body), hash: h, units: m.units.length, fields: m.fields.length })}`);
            code = 0;
        }
    }
} catch (e) {
    code = fail('error', String(e?.message ?? e));
} finally {
    await browser.close().catch(() => {});
    await srv.close();
}
process.exit(code);
