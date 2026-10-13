// Bedroom browser checks (Phase 8.1): a real server on a free port and headless pages, driven through the live ES modules
// with dynamic import(). The page follows the server's arena — into the bedroom on WELCOME or MODE, out of it again — with
// no reload; the server keeps accepting an honest page's poses at the room's height; a page whose copy of the room differs
// from the server's stays on the islands and says so. Minutes, where tests/mp-browser.mjs takes twenty-three.
// Run with `npm run test:bedroom-browser`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
//
// One server for the whole suite: no warmup, results of 0.4 s (a rotation room switches its step in half a second), and a
// room is deleted the moment its last player leaves. Nothing uses port 8787.
// Every page is opened with &invulnerable, as every page of tests/mp-browser.mjs is: the always-open capture-the-flag room
// flies 5 v 5 with nine server bots from the moment it is created, an idle pilot stays at the start height, which is the
// bots' own patrol height, and their hits reach the page as BOT_FIRE → damagePlayer — which does nothing on such a page.
// So no check depends on what the bots do to the pilot. The flag also switches off the page's own crash; no check here
// needs one (the crashes are bedroomFlythrough's and bedroomCollides', on the ?bedroom page).
// The plain-room checks open `ctf:lobby`, which the server puts in the bedroom by its own table (LOBBY_RULES); no link of
// this suite carries a map parameter (it reaches HELLO.rules only from plan 06 on).
import { chromium } from 'playwright-core';
import { startMpServer } from '../server/server.mjs';
import { MSG } from '../src/net/protocol.js';

const startedAt = Date.now();
const serverLog = []; // the server's own lines: printed with a failure
const log = line => { serverLog.push(String(line)); };
const mp = await startMpServer({ port: 0, log, emptyRoomTtlMs: 0, match: { warmupMs: 0, resultsMs: 400, suddenDeathMs: 0 } });
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
let failures = 0;
const check = (name, pass, detail) => {
    if (!pass) failures++;
    console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
};
const wait = ms => new Promise(r => setTimeout(r, ms));
/** Poll an async check in the page until it is true (waitForFunction does not await async predicates). */
async function until(pg, fn, arg, timeout = 120000) {
    for (const end = Date.now() + timeout; Date.now() < end; await wait(300)) if (await pg.evaluate(fn, arg).catch(() => false)) return true;
    return false;
}

const meta = new Map(); // page → { tag, loads, errors, ready }
/**
 * A pilot in its own browser context. `prep(page)` runs before the page loads. Resolves once the page is online and —
 * unless `room` is false — flies in a solid room (a page in a room has parked its island units, so it is never waited
 * for by them). It does not wait for `seed=`: a page of a plain bedroom room keeps its own.
 */
async function page(query, tag, { prep = null, room = true } = {}) {
    const pg = await (await browser.newContext({ viewport: { width: 900, height: 600 } })).newPage();
    const info = { tag, loads: 0, errors: [], ready: false };
    meta.set(pg, info);
    pg.setDefaultTimeout(120000);
    pg.on('load', () => { info.loads++; });
    pg.on('pageerror', e => { info.errors.push(e.message); errors.push(`${tag}: ${e.message}`); });
    if (prep) await prep(pg);
    await pg.goto(`http://127.0.0.1:${mp.port}/${query}`, { timeout: 120000 });
    info.ready = await until(pg, async inRoom => (await import('./src/net/net.js')).net.status === 'online'
        && (!inRoom || (await import('./src/world/solidWorld.js')).solidWorld() !== null), room);
    return pg;
}
const lobby = () => mp.debugRoom('ctf:lobby');

try {
    // --- The plain bedroom room -----------------------------------------------------------------------------------
    // bedroomRoomEnters: page A joins the always-open capture-the-flag room. The page draws the room and nothing of the
    // islands — the playtest's first symptom was seen on a networked page, so it is read on this one: not one root of the
    // page's worldReady snapshot is a scene child, and the cheapest of 30 consecutive frames costs less than half of what
    // the islands alone cost (462 draw calls, 156 756 triangles: RESEARCH.md). The cheapest, because the islands, were
    // they drawn, would be in every frame, while a burst of explosions is in a few.
    const QUERY_A = '?mp=ctf&room=lobby&seed=4242&name=A&autostart&invulnerable';
    const A = await page(QUERY_A, 'A');
    // From here on every CORRECT the page receives is counted (bedroomNoCorrect reads it after ten seconds and more)
    await A.evaluate(async () => {
        const { onNet } = await import('./src/net/net.js'), { MSG } = await import('./src/net/protocol.js');
        window.__corrects = 0; window.__countingSince = performance.now();
        onNet(MSG.CORRECT, () => { window.__corrects++; });
    });
    const a = await A.evaluate(async () => {
        const { solidWorld } = await import('./src/world/solidWorld.js'), { heightAt } = await import('./src/world/terrain.js');
        const { groundUnits } = await import('./src/entities/registry.js'), { net } = await import('./src/net/net.js');
        const { ARENAS, arenaHash } = await import('./src/net/arena.js'), { _roomDebug } = await import('./src/world/bedroom/index.js');
        const { runHooks } = await import('./src/game/hooks.js'), { scene, renderer } = await import('./src/core/scene.js');
        const blips = [];
        runHooks('radarBlips', blips);
        const frames = await new Promise(done => {
            const seen = [];
            const tick = () => { seen.push([renderer.info.render.calls, renderer.info.render.triangles]); if (seen.length < 30) requestAnimationFrame(tick); else done(seen); };
            requestAnimationFrame(tick);
        });
        const d = _roomDebug();
        return { arena: solidWorld()?.arena.id ?? null, floor: heightAt(0, 0), groundUnits: groundUnits.length, hash: net.arena?.hash ?? null, ownHash: arenaHash(ARENAS.bedroom),
            deltaLength: d.deltaLength, deltaInScene: d.deltaInScene, calls: Math.min(...frames.map(f => f[0])), triangles: Math.min(...frames.map(f => f[1])),
            children: scene.children.length, centreFlagBlips: blips.filter(b => b.label === '⚑ Flag').length, search: location.search };
    });
    // The seed reload that must not happen: a room's first page always has the room's seed, so A cannot show it. B's link
    // names another seed than the room's — its WELCOME names one that is not its own — and B stays the page it is
    const B = await page('?mp=ctf&room=lobby&seed=777&name=B&autostart&invulnerable', 'B');
    const b = { arena: await B.evaluate(async () => (await import('./src/world/solidWorld.js')).solidWorld()?.arena.id ?? null), seed: new URL(B.url()).searchParams.get('seed'), loads: meta.get(B).loads };
    await B.context().close();
    const map = lobby()?.rules.map;
    check('bedroomRoomEnters', meta.get(A).ready && a.arena === 'bedroom' && a.floor === -50 && a.groundUnits === 0 && typeof a.hash === 'string' && a.hash === a.ownHash && map === 'bedroom'
        && meta.get(A).loads === 1 && a.search === QUERY_A && a.deltaLength > 100 && a.deltaInScene === 0 && a.calls < 231 && a.triangles < 78000 && a.centreFlagBlips === 0
        && meta.get(B).ready && b.arena === 'bedroom' && b.loads === 1 && b.seed === '777',
    { arena: a.arena, floor: a.floor, groundUnits: a.groundUnits, hash: a.hash, map, reloads: meta.get(A).loads, deltaLength: a.deltaLength, deltaInScene: a.deltaInScene,
        calls: a.calls, triangles: a.triangles, children: a.children, centreFlagBlips: a.centreFlagBlips, joiner: b });

    // bedroomNoCorrect: the test flies nothing. The page flies on from its own start — WELCOME's spawn, at y 450 — level,
    // touching nothing, and the server keeps taking its reports: no CORRECT, no strike, and the pilot alive on the server.
    // Alive can be asserted because the page is invulnerable: the bots' fire cannot down it, and what the server may still
    // do on its own word — down a pose past the room's bounds or inside hard furniture — is what this check is for
    {
        const since = await A.evaluate(() => performance.now() - window.__countingSince);
        if (since < 10000) await wait(10000 - since);
        const n = await A.evaluate(async () => {
            const { plane } = await import('./src/player/plane.js'), { net } = await import('./src/net/net.js');
            return { corrects: window.__corrects, seconds: +((performance.now() - window.__countingSince) / 1000).toFixed(1), at: plane.position.toArray().map(v => +v.toFixed(1)), id: net.id, status: net.status };
        });
        const rec = lobby()?.players.get(n.id);
        check('bedroomNoCorrect', n.corrects === 0 && n.seconds >= 10 && n.status === 'online' && Math.abs(n.at[1] - 450) <= 60 && rec?.strikes === 0 && rec?.alive === true,
            { corrects: n.corrects, seconds: n.seconds, at: n.at, strikes: rec?.strikes ?? null, alive: rec?.alive ?? null });
    }

    // bedroomOutOfDate: a third page of the lobby whose socket the test routes, so that a real WELCOME reaches the page's
    // own gate with a descriptor it must refuse — on a page that is NOT in the room when it arrives. Every message passes
    // untouched but WELCOME, whose arena goes through `rewrite`. First a hash that is not this build's; then, after the
    // server has closed the socket and the page has reconnected by itself through the same route, a hostile id
    {
        let rewrite = arena => ({ ...arena, hash: '00000000' });
        const prep = pg => pg.routeWebSocket(/127\.0\.0\.1/, ws => {
            const server = ws.connectToServer();
            ws.onMessage(m => server.send(m));
            server.onMessage(m => {
                const o = typeof m === 'string' ? JSON.parse(m) : null;
                if (o?.t === MSG.WELCOME && o.arena) { o.arena = rewrite(o.arena); ws.send(JSON.stringify(o)); } else ws.send(m);
            });
        });
        const C = await page('?mp=ctf&room=lobby&seed=4242&name=C&autostart&invulnerable', 'C', { prep, room: false });
        const read = () => C.evaluate(async () => {
            const { net } = await import('./src/net/net.js'), { solidWorld } = await import('./src/world/solidWorld.js'), { groundUnits } = await import('./src/entities/registry.js');
            return { status: net.status, id: net.arena?.id ?? null, hash: net.arena?.hash ?? null, room: solidWorld()?.arena.id ?? null, groundUnits: groundUnits.length,
                chip: document.querySelector('#net-status div')?.textContent ?? '' };
        });
        await wait(1000);
        const first = await read();
        rewrite = arena => ({ ...arena, id: '__proto__' });
        const record = [...(lobby()?.players.values() ?? [])].find(p => p.name === 'C');
        record?.ws.close(); // the page reconnects by itself two seconds later (net.js), through the same route
        const back = await until(C, async () => { const { net } = await import('./src/net/net.js'); return net.status === 'online' && net.arena?.id === '__proto__'; }, undefined, 30000);
        await wait(1000);
        const second = await read();
        const info = meta.get(C);
        check('bedroomOutOfDate', info.ready && first.status === 'online' && first.hash === '00000000' && first.room === null && first.groundUnits > 20 && first.chip.includes('out of date')
            && !!record && back && second.id === '__proto__' && second.room === null && second.groundUnits > 20 && second.chip.includes('out of date')
            && info.loads === 1 && info.errors.length === 0, { first, second, reconnected: back, reloads: info.loads, errors: info.errors });
        await C.context().close();
    }
} catch (e) {
    failures++;
    console.log(`FAIL exception ${e.stack ?? e.message}`);
}
check('noPageErrors', errors.length === 0, errors.slice(0, 5));
await browser.close();
await mp.close();
if (failures) console.log(serverLog.slice(-40).join('\n'));
console.log(`${failures ? `${failures} failure(s)` : 'all passed'} in ${Math.round((Date.now() - startedAt) / 1000)} s`);
process.exit(failures ? 1 : 0);
