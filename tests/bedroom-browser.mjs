// Bedroom browser checks (Phase 8.1): a real server on a free port and headless pages, driven through the live ES modules
// with dynamic import(). The page follows the server's arena — into the bedroom on WELCOME or MODE, out of it again — with
// no reload; the server keeps accepting an honest page's poses at the room's height; a page whose copy of the room differs
// from the server's stays on the islands and says so; and an arena's flags, masts and wall stand only in that arena's world,
// through a rotation into and out of the room; and the parked islands do nothing meanwhile — no fire of theirs burns in the
// room and no damage is applied to their units. A minute, where tests/mp-browser.mjs takes twenty-three.
// Run with `npm run test:bedroom-browser`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
//
// One server for the whole suite: no warmup, results of 0.4 s (a rotation room switches its step in half a second), and a
// room is deleted the moment its last player leaves. Nothing uses port 8787.
// Every page but two is opened with &invulnerable, as every page of tests/mp-browser.mjs is: the always-open
// capture-the-flag room flies 5 v 5 with nine server bots from the moment it is created, an idle pilot stays at the start
// height, which is the bots' own patrol height, and their hits reach the page as BOT_FIRE → damagePlayer — which does
// nothing on such a page. So no check depends on what the bots do to the pilot. The flag also switches off the page's own
// crash (game/gameOver.js), and with it whatever a crash would have shown.
// The two pages without the flag are pilot V of bedroomLeaveHold and pilot W of bedroomLeaveHoldWall, each there to see a
// crash that must not happen. They can be vulnerable for the same reason: each room is one pilot a side and both are
// humans — the server flies no bot in it — and an idle plane at the start height meets nothing for minutes. bedroomRotationSwap's "no death" on leaving the room still sits
// behind the flag (five a side, nine bots); it is proved without the flag by bedroomLeaveHold. The crashes of a plane in
// the room are bedroomFlythrough's, bedroomCollides' and bedroomEnterHold's, on the ?bedroom page.
// The plain-room checks open `ctf:lobby`, which the server puts in the bedroom by its own table (LOBBY_RULES); no link of
// this suite's room checks carries a map parameter (the Create-room checks at the end make theirs through the dialog).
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
/** Poll a check on the test side (the server) until it is true. */
async function untilHere(fn, timeout = 60000) {
    for (const end = Date.now() + timeout; Date.now() < end; await wait(100)) if (fn()) return true;
    return false;
}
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

/**
 * What a page holds of the flags, in ONE reading: what ctf.js says of itself (built, whose arena, the wall, the masts) and,
 * beside it, what is in the scene and in `obstacles` whatever the module believes. A flag mast's signature is the filter
 * of tests/mp-browser.mjs: a 'stalagmite' cone whose base is at (0, ±650) — both arenas' flag sites.
 */
const flags = pg => pg.evaluate(async () => {
    const { _ctfDebug } = await import('./src/mp/ctf.js'), { obstacles } = await import('./src/entities/registry.js'), { scene } = await import('./src/core/scene.js');
    const { net } = await import('./src/net/net.js'), { solidWorld } = await import('./src/world/solidWorld.js');
    const isMast = o => o.userData.type === 'stalagmite' && o.userData.coneBase?.x === 0 && Math.abs(Math.abs(o.userData.coneBase.z) - 650) < 0.01;
    const c = _ctfDebug();
    return { built: c.built, arenaId: c.arenaId, solid: c.solid, wallBuilt: c.wallBuilt, wall: c.wall?.visible ?? null, bigVisible: c.bigVisible, caution: c.caution,
        mastsSolid: c.mastsSolid, drawn: c.drawn, bases: c.poles.map(q => q.base), mastsY: c.masts.map(m => m?.[1] ?? null),
        obstacles: obstacles.length, obstacleMasts: obstacles.filter(isMast).length, sceneMasts: scene.children.filter(isMast).length,
        orphans: obstacles.filter(o => o.parent === null).length, unique: new Set(obstacles).size === obstacles.length,
        room: solidWorld()?.arena.id ?? null, cur: net.cur, step: net.step, arena: net.arena?.id ?? null };
});
const all = (list, n, id) => list.length === n && list.every(v => v === id);
/**
 * Cut the step in force of rotation room `key` short, the way tests/mp-browser.mjs's rotation checks do: once the match is
 * live (an islands step waits for the page's World Manifest and its sim) the match clock is set past every time limit —
 * the step ends in a draw and the room switches after its 0.4 s of results.
 */
async function cut(key) {
    const live = await untilHere(() => mp.debugRoom(key)?.match?.phase === 'live' && !!mp.debugRoom(key).sim, 90000);
    if (live) mp.debugRoom(key).match.ms = 1e9;
    return live;
}
/** After a switch: nothing a bot does ends the step under a read (a score limit nobody reaches). */
const hold = key => { const r = mp.debugRoom(key); if (r?.rules) r.rules.scoreLimit = 1000; };
/** Count the CORRECT and MODE messages a page receives from now on (window.__corrects, window.__modes). */
const count = pg => pg.evaluate(async () => {
    const { onNet } = await import('./src/net/net.js'), { MSG } = await import('./src/net/protocol.js');
    window.__corrects = 0; window.__modes = 0; window.__countingSince = performance.now();
    onNet(MSG.CORRECT, () => { window.__corrects++; });
    onNet(MSG.MODE, () => { window.__modes++; });
});
/**
 * prep for page(): the test sits on the page's socket. Every message of the page goes to the server untouched; every
 * message of the server is handed to `onServer(o, raw, send)` — the decoded message, its text, and what gives the page a
 * message — which decides what the page receives, and when.
 */
const routed = onServer => pg => pg.routeWebSocket(/127\.0\.0\.1/, ws => {
    const server = ws.connectToServer();
    ws.onMessage(m => server.send(m));
    server.onMessage(m => onServer(typeof m === 'string' ? JSON.parse(m) : null, m, out => ws.send(out)));
});
/** The cheapest of 30 consecutive rendered frames: [draw calls, triangles]. */
const cheapest = pg => pg.evaluate(async () => {
    const { renderer } = await import('./src/core/scene.js');
    const frames = await new Promise(done => {
        const seen = [];
        const tick = () => { seen.push([renderer.info.render.calls, renderer.info.render.triangles]); if (seen.length < 30) requestAnimationFrame(tick); else done(seen); };
        requestAnimationFrame(tick);
    });
    return [Math.min(...frames.map(f => f[0])), Math.min(...frames.map(f => f[1]))];
});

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
    await count(A);
    const [calls, triangles] = await cheapest(A);
    const a = await A.evaluate(async () => {
        const { solidWorld } = await import('./src/world/solidWorld.js'), { heightAt } = await import('./src/world/terrain.js');
        const { groundUnits } = await import('./src/entities/registry.js'), { net } = await import('./src/net/net.js');
        const { ARENAS, arenaHash } = await import('./src/net/arena.js'), { _roomDebug } = await import('./src/world/bedroom/index.js');
        const { runHooks } = await import('./src/game/hooks.js'), { scene } = await import('./src/core/scene.js');
        const blips = [];
        runHooks('radarBlips', blips);
        const d = _roomDebug();
        return { arena: solidWorld()?.arena.id ?? null, floor: heightAt(0, 0), groundUnits: groundUnits.length, hash: net.arena?.hash ?? null, ownHash: arenaHash(ARENAS.bedroom),
            deltaLength: d.deltaLength, deltaInScene: d.deltaInScene, children: scene.children.length, centreFlagBlips: blips.filter(b => b.label === '⚑ Flag').length, search: location.search };
    });
    // The seed reload that must not happen: a room's first page always has the room's seed, so A cannot show it. B's link
    // names another seed than the room's — its WELCOME names one that is not its own — and B stays the page it is
    const B = await page('?mp=ctf&room=lobby&seed=777&name=B&autostart&invulnerable', 'B');
    const b = { arena: await B.evaluate(async () => (await import('./src/world/solidWorld.js')).solidWorld()?.arena.id ?? null), seed: new URL(B.url()).searchParams.get('seed'), loads: meta.get(B).loads };
    await B.context().close();
    const map = lobby()?.rules.map;
    check('bedroomRoomEnters', meta.get(A).ready && a.arena === 'bedroom' && a.floor === -50 && a.groundUnits === 0 && typeof a.hash === 'string' && a.hash === a.ownHash && map === 'bedroom'
        && meta.get(A).loads === 1 && a.search === QUERY_A && a.deltaLength > 100 && a.deltaInScene === 0 && calls < 231 && triangles < 78000 && a.centreFlagBlips === 0
        && meta.get(B).ready && b.arena === 'bedroom' && b.loads === 1 && b.seed === '777',
    { arena: a.arena, floor: a.floor, groundUnits: a.groundUnits, hash: a.hash, map, reloads: meta.get(A).loads, deltaLength: a.deltaLength, deltaInScene: a.deltaInScene,
        calls, triangles, children: a.children, centreFlagBlips: a.centreFlagBlips, joiner: b });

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

    // bedroomNoWall (D-04, D-02): in the solid arena ctf.js builds no hologram wall and its warning line never speaks of a
    // boundary — the line's element is there all the same, for the stalemate's artillery — and the poles stand on the
    // surfaces the arena names: the bedding (115) and the desk top (247), their masts half a pole and 4 higher
    {
        const w = await flags(A), line = await A.evaluate(() => !!document.getElementById('ctf-caution'));
        check('bedroomNoWall', w.built && w.arenaId === 'bedroom' && w.solid === true && w.wallBuilt === false && w.wall === null && w.caution === '' && line
            && w.bases[0] === 115 && w.bases[1] === 247 && w.mastsY[0] === 174 && w.mastsY[1] === 306 && all(w.drawn, 10, 'bedroom') && w.sceneMasts === 2 && w.mastsSolid === 2,
        { arenaId: w.arenaId, solid: w.solid, wallBuilt: w.wallBuilt, caution: w.caution, cautionElement: line, bases: w.bases, mastsY: w.mastsY, drawn: w.drawn, sceneMasts: w.sceneMasts, mastsSolid: w.mastsSolid });
    }

    // bedroomOutOfDate: a third page of the lobby whose socket the test routes, so that a real WELCOME reaches the page's
    // own gate with a descriptor it must refuse — on a page that is NOT in the room when it arrives. Every message passes
    // untouched but WELCOME, whose arena goes through `rewrite`. First a hash that is not this build's; then, after the
    // server has closed the socket and the page has reconnected by itself through the same route, a hostile id.
    // Either way the page stays on the islands, says so for good, and draws no flag of the room it refused
    {
        let rewrite = arena => ({ ...arena, hash: '00000000' });
        const prep = routed((o, raw, send) => {
            if (o?.t === MSG.WELCOME && o.arena) send(JSON.stringify({ ...o, arena: rewrite(o.arena) })); else send(raw);
        });
        const C = await page('?mp=ctf&room=lobby&seed=4242&name=C&autostart&invulnerable', 'C', { prep, room: false });
        const read = () => C.evaluate(async () => {
            const { net } = await import('./src/net/net.js'), { solidWorld } = await import('./src/world/solidWorld.js'), { groundUnits } = await import('./src/entities/registry.js');
            const c = (await import('./src/mp/ctf.js'))._ctfDebug();
            return { status: net.status, id: net.arena?.id ?? null, hash: net.arena?.hash ?? null, room: solidWorld()?.arena.id ?? null, groundUnits: groundUnits.length,
                chip: document.querySelector('#net-status div')?.textContent ?? '', built: c.built, drawn: c.drawn };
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
            && first.built === false && first.drawn.length === 0
            && !!record && back && second.id === '__proto__' && second.room === null && second.groundUnits > 20 && second.chip.includes('out of date')
            && second.built === false && second.drawn.length === 0
            && info.loads === 1 && info.errors.length === 0, { first, second, reconnected: back, reloads: info.loads, errors: info.errors });
        await C.context().close();
    }
    await A.context().close(); // the lobby is deleted with its last pilot (and its nine bots with it)

    // --- A rotation into the room and out of it (D-15, MATCH-05) ----------------------------------------------------
    // bedroomRotationSwap: TDM on the islands → capture the flag in the bedroom → co-op on the islands, five a side. On MODE
    // the page enters the room — its island units parked, the room's flags built, the pilot placed inside it, the server
    // content with its poses — and on the next MODE it is back on the islands, whole and in order, with nothing of the
    // room's flags left standing. One page throughout: the same id, team, slot and cycle row, and no death on the way.
    // The page's line is made slow where it matters: whatever follows a MODE reaches it GAP_MS later (and everything after
    // that in order behind it), so frames are drawn between MODE — the page changes worlds — and SPAWN — the pilot is
    // placed in the new one. On a local socket the two arrive together and that gap never shows. In it the plane still
    // stands at the old world's coordinates; a page that reported them would be struck by the server, and CORRECTed.
    // This page is invulnerable (nine bots fly here), so its own crash is switched off: that no crash is read off the
    // plane in that gap is bedroomLeaveHold's to show, right below, on a page that can crash
    {
        const key = 'rotation:swap', room = () => mp.debugRoom(key), GAP_MS = 500;
        let chain = Promise.resolve(), afterMode = false;
        const prep = routed((o, raw, send) => {
            const late = afterMode;
            afterMode = o?.t === MSG.MODE;
            chain = chain.then(() => (late ? wait(GAP_MS) : null)).then(() => send(raw)).catch(() => {}); // a page that has gone takes nothing more
        });
        const S = await page('?mp=rotation&room=swap&rot=tdm,ctf.....1,coop&seed=4242&name=S&autostart&invulnerable', 'S', { prep, room: false });
        await count(S);
        const live = await untilHere(() => room()?.match?.phase === 'live' && !!room().sim, 90000);
        hold(key);
        const here = () => S.evaluate(async () => {
            const { net } = await import('./src/net/net.js'), { groundUnits } = await import('./src/entities/registry.js'), { _roomDebug } = await import('./src/world/bedroom/index.js');
            const { plane } = await import('./src/player/plane.js'), { state } = await import('./src/state.js'), { ARENAS } = await import('./src/net/arena.js');
            const { min, max } = ARENAS.bedroom.room, p = plane.position, d = _roomDebug();
            window.__g0 ??= groundUnits[0] ?? null; // the first reading is taken on the islands: their first unit
            return { id: net.id, team: net.team, groundUnits: groundUnits.length, sameFirst: groundUnits[0] === window.__g0, parked: d.parked.groundUnits ?? 0, deltaInScene: d.deltaInScene,
                row: !!net.cycle?.[`p${net.id}`], at: p.toArray().map(v => +v.toFixed(1)), down: !!state._playerDown, corrects: window.__corrects, modes: window.__modes,
                inShell: p.x > min[0] && p.x < max[0] && p.y > min[1] && p.y < max[1] && p.z > min[2] && p.z < max[2] };
        });
        const pilot = id => { const c = room()?.players.get(id), row = room()?.rot.cycle.rows[`p${id}`]; return { slot: c?.slot ?? null, team: c?.team ?? null, alive: c?.alive ?? null, row: !!row, deaths: row?.d ?? null }; };
        // the TDM step: the islands, no flag built yet
        const tdm = { ...await here(), ...await flags(S) }, tdmPilot = pilot(tdm.id);
        // → capture the flag in the bedroom
        const cut1 = await cut(key);
        const entered = await until(S, async () => {
            const c = (await import('./src/mp/ctf.js'))._ctfDebug();
            return (await import('./src/net/net.js')).net.cur === 'ctf' && (await import('./src/world/solidWorld.js')).solidWorld()?.arena.id === 'bedroom' && c.built && c.arenaId === 'bedroom';
        }, undefined, 60000);
        hold(key);
        await wait(5000); // the server has five seconds to object to the poses of a pilot who has just changed worlds
        const [calls, triangles] = await cheapest(S);
        const ctf = { ...await here(), ...await flags(S) }, ctfPilot = pilot(tdm.id);
        // → co-op, on the islands again
        const cut2 = await cut(key);
        const left = await until(S, async () => (await import('./src/net/net.js')).net.cur === 'coop' && (await import('./src/world/solidWorld.js')).solidWorld() === null, undefined, 60000);
        await wait(1000);
        const coop = { ...await here(), ...await flags(S) }, coopPilot = pilot(tdm.id);
        const info = meta.get(S);
        check('bedroomRotationSwap', info.ready && live && cut1 && entered && cut2 && left
            // TDM on the islands
            && tdm.room === null && tdm.cur === 'tdm' && tdm.groundUnits > 20 && tdm.built === false && tdm.row && tdmPilot.row && tdmPilot.slot !== null && (tdm.team === 0 || tdm.team === 1)
            // the bedroom: the room and its own flags, the islands parked, the pilot inside and left alone by the server
            && ctf.room === 'bedroom' && ctf.arenaId === 'bedroom' && ctf.wallBuilt === false && all(ctf.drawn, 10, 'bedroom') && ctf.sceneMasts === 2
            && ctf.groundUnits === 0 && ctf.parked === tdm.groundUnits && ctf.deltaInScene === 0 && calls < 231 && triangles < 78000
            && ctf.id === tdm.id && ctf.team === tdm.team && ctfPilot.slot === tdmPilot.slot && ctfPilot.team === tdmPilot.team && ctf.inShell && !ctf.down && ctfPilot.alive === true
            && ctf.corrects === 0 && ctf.modes === 1 && ctfPilot.deaths === 0
            // co-op: the islands whole and in order, and nothing of the room's flags over them
            && coop.room === null && coop.cur === 'coop' && coop.groundUnits === tdm.groundUnits && coop.sameFirst && coop.deltaInScene === tdm.deltaInScene && coop.deltaInScene > 100
            && coop.built === false && coop.drawn.length === 0 && coop.sceneMasts === 0 && coop.mastsSolid === 0
            && coop.id === tdm.id && coop.row && coopPilot.row && coopPilot.slot === tdmPilot.slot && coopPilot.deaths === 0 && coop.corrects === 0 && coop.modes === 2
            && info.loads === 1 && info.errors.length === 0,
        { reloads: info.loads, corrects: coop.corrects, modes: coop.modes, id: [tdm.id, ctf.id, coop.id], team: [tdm.team, ctf.team, coop.team], slot: [tdmPilot.slot, ctfPilot.slot, coopPilot.slot],
            cycleRow: [tdmPilot.row, ctfPilot.row, coopPilot.row], deaths: coopPilot.deaths, groundUnits: [tdm.groundUnits, ctf.groundUnits, coop.groundUnits], parked: ctf.parked, sameFirstUnit: coop.sameFirst,
            deltaInScene: [tdm.deltaInScene, ctf.deltaInScene, coop.deltaInScene], room: [tdm.room, ctf.room, coop.room], placedAt: ctf.at, inShell: ctf.inShell, calls, triangles,
            drawn: [tdm.drawn.length, ctf.drawn, coop.drawn.length], sceneMasts: [tdm.sceneMasts, ctf.sceneMasts, coop.sceneMasts], built: [tdm.built, ctf.built, coop.built], errors: info.errors });
        await S.context().close();
    }

    // bedroomLeaveHold (D-15, MATCH-05; the Phase 8.1 gap closure): the hold between the MODE out of a bedroom step and
    // its SPAWN, on a page that can crash. Two pilots, one a side, both human — H (invulnerable, the other team's pilot for
    // the whole check) and V, whose link has no &invulnerable — so the server flies no bot in the room. Capture the flag
    // in the bedroom, then TDM on the islands.
    // V's line is held open where bedroomRotationSwap's is delayed: MODE reaches the page at once, and everything the
    // server sends after it (SPAWN, MATCH, …) waits until the test lets it through. In that gap the page has left the
    // room — the seam answers the islands, the hold is set — and the plane still stands at room coordinates. The test
    // stands it at two of them, parked and level, from a MODE listener of its own that runs after leaveRoom():
    //   HIGH [250, 450, −300]  free air in the room, 300 u above the islands' ceiling: the altitude limit would pull it to 148
    //   LOW  [0, −30, 650]     free air in the room's under-desk passage, and 26 u under the ground of the Blue flag's islet
    // Each is flown for at least 6 rendered and 12 simulated frames. What the simulation left there is read — the lowest
    // y and the highest pitch rate at HIGH, the playerDown hook, the pilot and the cycle row's deaths on the server — all
    // of it BEFORE the SPAWN; then the line is released, the SPAWN places the plane and clears the hold
    {
        const key = 'rotation:lhold', room = () => mp.debugRoom(key);
        const LINK = '?mp=rotation&room=lhold&rot=ctf.3.5.1.2.1,tdm.30.5.1.2&seed=4242';
        const HIGH = [250, 450, -300], LOW = [0, -30, 650];
        let chain = Promise.resolve(), afterMode = false, release = () => {};
        const gate = new Promise(done => { release = done; });
        const prep = routed((o, raw, send) => {
            const late = afterMode;
            if (o?.t === MSG.MODE) afterMode = true; // … and it stays true: whatever follows a MODE waits at the gate
            chain = chain.then(() => (late ? gate : null)).then(() => send(raw)).catch(() => {}); // a page that has gone takes nothing more
        });
        const H = await page(`${LINK}&name=H&autostart&invulnerable`, 'LH');
        const V = await page(`${LINK}&name=V&autostart`, 'LV', { prep });
        const bots = [room()?.sim?.bots.size ?? null];
        const armed = await V.evaluate(async ({ HIGH, LOW }) => {
            const { onNet, net } = await import('./src/net/net.js'), { MSG } = await import('./src/net/protocol.js'), { onHook } = await import('./src/game/hooks.js');
            const { plane } = await import('./src/player/plane.js'), { state } = await import('./src/state.js'), { heightAt } = await import('./src/world/terrain.js');
            const { solidWorld, roomHold } = await import('./src/world/solidWorld.js'), { contactAt } = await import('./src/sim/planeContact.js');
            const { minSpeed } = await import('./src/config.js'), { DEBUG_PARAMS } = await import('./src/debug/params.js');
            const lh = window.__lh = { vulnerable: DEBUG_PARAMS.invulnerable === false, downs: 0, atMode: null, high: null, lethal: [], frames: [0, 0], simFrames: [0, 0], done: false };
            onHook('playerDown', () => { lh.downs++; });
            const park = ([x, y, z]) => {
                plane.position.set(x, y, z); plane.quaternion.set(0, 0, 0, 1); plane.updateMatrixWorld(true);
                state.speed = minSpeed; state.pitchRate = state.rollRate = state.yawRate = 0;
            };
            const underGround = () => plane.position.y < heightAt(plane.position.x, plane.position.z) + 1.5; // the islands' own crash line (flight.js)
            // The page's last listener of MODE: syncWorld → leaveRoom() has run in this same dispatch
            onNet(MSG.MODE, () => {
                lh.atMode = { room: solidWorld()?.arena.id ?? null, hold: roomHold(), ground: heightAt(0, 650) };
                park(HIGH);
                let at = 0, rendered = 0, since = state._gameElapsed, minY = Infinity, maxPitch = -Infinity;
                const tick = () => {
                    // read first: what the frames since the pose was set have left of it
                    rendered++;
                    const simulated = state._gameElapsed - since;
                    lh.frames[at] = rendered; lh.simFrames[at] = +simulated.toFixed(1);
                    if (at === 0) {
                        minY = Math.min(minY, plane.position.y); maxPitch = Math.max(maxPitch, state.pitchRate);
                        lh.high = { minY: +minY.toFixed(2), maxPitch: +maxPitch.toFixed(4) };
                    }
                    if (rendered >= 6 && simulated >= 12) {
                        if (at === 1) { lh.lethal[1] = underGround(); lh.done = true; return; }
                        park(LOW); lh.lethal[0] = underGround();
                        at = 1; rendered = 0; since = state._gameElapsed;
                    }
                    requestAnimationFrame(tick);
                };
                requestAnimationFrame(tick);
            });
            const sw = solidWorld();
            return { free: [HIGH, LOW].map(([x, y, z]) => !!sw && contactAt(sw.solids, x, y, z, 0, 0, 0, 1, sw.now()) === 0), hp: state.planeHP, down: !!state._playerDown, id: net.id };
        }, { HIGH, LOW });
        await count(V);
        const deaths = () => room()?.rot.cycle.rows[`p${armed.id}`]?.d ?? null;
        bots.push(room()?.sim?.bots.size ?? null);
        const before = { deaths: deaths(), ...await V.evaluate(async () => { const { state } = await import('./src/state.js'); return { hp: state.planeHP, maxHp: state.maxHP, down: !!state._playerDown }; }) };
        const cutOk = await cut(key); // the bedroom step ends: MODE, and behind it the SPAWN the gate holds back
        const seen = await until(V, () => window.__lh.done === true || window.__lh.downs > 0, undefined, 30000);
        await wait(300); // a DOWN the page sent has reached the server by now (the page's own messages are not gated)
        const gap = await V.evaluate(async () => {
            const { state } = await import('./src/state.js'), { net } = await import('./src/net/net.js'), { solidWorld, roomHold } = await import('./src/world/solidWorld.js');
            const lh = window.__lh;
            return { vulnerable: lh.vulnerable, downs: lh.downs, down: !!state._playerDown, hold: roomHold(), room: solidWorld()?.arena.id ?? null, hp: state.planeHP, maxHp: state.maxHP, cur: net.cur,
                atMode: lh.atMode, high: lh.high, lethal: lh.lethal, frames: lh.frames, simFrames: lh.simFrames };
        });
        const server = { deaths: deaths(), alive: room()?.players.get(armed.id)?.alive ?? null, cur: room()?.cur ?? null };
        release(); // only now: SPAWN and whatever queued behind it
        const placed = await until(V, async () => (await import('./src/world/solidWorld.js')).roomHold() === false, undefined, 10000);
        const after = await V.evaluate(async () => {
            const { plane } = await import('./src/player/plane.js'), { state } = await import('./src/state.js'), { roomHold } = await import('./src/world/solidWorld.js');
            return { at: plane.position.toArray().map(v => +v.toFixed(1)), down: !!state._playerDown, hold: roomHold(), corrects: window.__corrects };
        });
        const deathsAfter = deaths();
        const infoH = meta.get(H), infoV = meta.get(V);
        check('bedroomLeaveHold', infoH.ready && infoV.ready && infoH.loads === 1 && infoV.loads === 1 && infoH.errors.length === 0 && infoV.errors.length === 0 && cutOk && seen && placed
            // a page that can crash, alone with another human, at two poses that are free air in the room
            && gap.vulnerable === true && bots[0] === 0 && bots[1] === 0 && armed.free[0] === true && armed.free[1] === true
            && before.hp === before.maxHp && !before.down && before.deaths === 0
            // at MODE the page is on the islands' rules and held, and both poses would be read as a crash there
            && gap.atMode?.room === null && gap.atMode?.hold === true && gap.lethal.length === 2 && gap.lethal[0] === true && gap.lethal[1] === true
            // in the gap, before SPAWN: nothing was read off the plane — not downed, not pulled down, not pitched — and the server agrees
            && gap.downs === 0 && !gap.down && gap.hold === true && gap.room === null && gap.hp === gap.maxHp && gap.cur === 'tdm'
            && gap.high?.minY > 449 && gap.high?.maxPitch < 0.001 && gap.frames[0] + gap.frames[1] >= 12
            && server.deaths === 0 && server.alive === true && server.cur === 'tdm'
            // the SPAWN places the plane and clears the hold
            && after.hold === false && Math.hypot(after.at[0] - LOW[0], after.at[1] - LOW[1], after.at[2] - LOW[2]) > 300 && !after.down && deathsAfter === 0 && after.corrects === 0,
        { vulnerable: gap.vulnerable, bots, free: armed.free, lethal: gap.lethal, ground: gap.atMode?.ground ?? null, downs: gap.downs, deaths: server.deaths, alive: server.alive,
            hold: [gap.atMode?.hold ?? null, gap.hold, after.hold], room: [gap.atMode?.room ?? null, gap.room], high: gap.high, frames: gap.frames, simFrames: gap.simFrames,
            hp: [before.hp, gap.hp], corrects: after.corrects, placedAt: after.at, reloads: [infoH.loads, infoV.loads], errors: [...infoH.errors, ...infoV.errors] });
        await V.context().close(); await H.context().close();
    }

    // bedroomLeaveHoldWall (D-15, D-04, MATCH-05; the Phase 8.1 gap closure, plan 10): the hold between the MODE out of a
    // bedroom step and its SPAWN when the next step is capture the flag on the islands — the step whose page draws the
    // islands' hologram wall and destroys a plane past it (src/mp/ctf.js updateArena). The same two pilots and the same line
    // as bedroomLeaveHold: H (invulnerable) and W, whose link has no &invulnerable, one a side, so the server flies no bot;
    // MODE reaches W at once and everything after it waits at the gate. From a MODE listener of its own, run after
    // leaveRoom(), the test stands the plane at
    //   OUT [0, 450, 1100]  past the islands' wall (bounds 800 × 1000): zoneOf answers 'out'
    // — a pose no authored room can hold today (dataInsideIslandsSafe in tests/solids.mjs); it stands for a room wider than
    // the islands' safe band. The grace timer is set to 0 wherever the plane is stood: damagePlayer does nothing while it
    // runs, and a pilot spawned less than 5 s before the MODE still has it — the hold must be the only thing between the
    // plane and the wall. The gap is read BEFORE the SPAWN, the islands' wall built and visible; then the line is released,
    // and the control stands the same pose with the hold cleared: the wall downs the plane
    {
        const key = 'rotation:lwall', room = () => mp.debugRoom(key);
        const LINK = '?mp=rotation&room=lwall&rot=ctf.3.5.1.2.1,ctf.3.5.1.2&seed=4242';
        const OUT = [0, 450, 1100];
        let chain = Promise.resolve(), afterMode = false, release = () => {};
        const gate = new Promise(done => { release = done; });
        const prep = routed((o, raw, send) => {
            const late = afterMode;
            if (o?.t === MSG.MODE) afterMode = true; // … and it stays true: whatever follows a MODE waits at the gate
            chain = chain.then(() => (late ? gate : null)).then(() => send(raw)).catch(() => {}); // a page that has gone takes nothing more
        });
        const H = await page(`${LINK}&name=H&autostart&invulnerable`, 'WH');
        const W = await page(`${LINK}&name=W&autostart`, 'WV', { prep });
        const bots = [room()?.sim?.bots.size ?? null];
        const armed = await W.evaluate(async OUT => {
            const { onNet, net } = await import('./src/net/net.js'), { MSG } = await import('./src/net/protocol.js'), { onHook } = await import('./src/game/hooks.js');
            const { plane } = await import('./src/player/plane.js'), { state } = await import('./src/state.js');
            const { solidWorld, roomHold } = await import('./src/world/solidWorld.js'), { _ctfDebug } = await import('./src/mp/ctf.js');
            const { zoneOf } = await import('./src/net/arena.js'), { minSpeed } = await import('./src/config.js'), { DEBUG_PARAMS } = await import('./src/debug/params.js');
            const lw = window.__lw = { vulnerable: DEBUG_PARAMS.invulnerable === false, downs: 0, atMode: null, frames: 0, simFrames: 0, done: false };
            onHook('playerDown', () => { lw.downs++; });
            // Park the plane at OUT, level and slow, with no grace: nothing but the hold stands between it and the wall
            lw.stand = () => {
                plane.position.set(OUT[0], OUT[1], OUT[2]); plane.quaternion.set(0, 0, 0, 1); plane.updateMatrixWorld(true);
                state.speed = minSpeed; state.pitchRate = state.rollRate = state.yawRate = 0;
                state._graceTimer = 0;
            };
            // The page's last listener of MODE: syncWorld → leaveRoom() and ctf.js's reset have run in this same dispatch
            onNet(MSG.MODE, () => {
                lw.atMode = { room: solidWorld()?.arena.id ?? null, hold: roomHold(), cur: net.cur, step: net.step, arena: net.arena?.id ?? null,
                    zone: net.arena ? zoneOf(net.arena, OUT[0], OUT[2]) : null, grace: state._graceTimer };
                lw.stand();
                let rendered = 0;
                const since = state._gameElapsed;
                const tick = () => {
                    rendered++;
                    const simulated = state._gameElapsed - since;
                    lw.frames = rendered; lw.simFrames = +simulated.toFixed(1);
                    if (rendered >= 6 && simulated >= 12) { lw.done = true; return; }
                    requestAnimationFrame(tick);
                };
                requestAnimationFrame(tick);
            });
            return { hp: state.planeHP, down: !!state._playerDown, id: net.id, wallHits: _ctfDebug().wallHits };
        }, OUT);
        await count(W);
        const deaths = () => room()?.rot.cycle.rows[`p${armed.id}`]?.d ?? null;
        bots.push(room()?.sim?.bots.size ?? null);
        const before = { deaths: deaths(), ...await W.evaluate(async () => {
            const { state } = await import('./src/state.js'), { _ctfDebug } = await import('./src/mp/ctf.js');
            return { hp: state.planeHP, maxHp: state.maxHP, down: !!state._playerDown, wallHits: _ctfDebug().wallHits };
        }) };
        const cutOk = await cut(key); // the bedroom step ends: MODE, and behind it the SPAWN the gate holds back
        const seen = await until(W, () => window.__lw.done === true || window.__lw.downs > 0, undefined, 30000);
        await wait(300); // a DOWN the page sent has reached the server by now (the page's own messages are not gated)
        const gap = await W.evaluate(async () => {
            const { state } = await import('./src/state.js'), { net } = await import('./src/net/net.js'), { solidWorld, roomHold } = await import('./src/world/solidWorld.js');
            const c = (await import('./src/mp/ctf.js'))._ctfDebug(), lw = window.__lw;
            return { downs: lw.downs, down: !!state._playerDown, hold: roomHold(), room: solidWorld()?.arena.id ?? null, hp: state.planeHP, maxHp: state.maxHP,
                cur: net.cur, step: net.step, arena: net.arena?.id ?? null, grace: state._graceTimer, frames: lw.frames, simFrames: lw.simFrames, atMode: lw.atMode, vulnerable: lw.vulnerable,
                built: c.built, arenaId: c.arenaId, wallBuilt: c.wallBuilt, visible: c.wall?.visible ?? null, caution: c.caution, cautionOut: c.cautionOut, wallHits: c.wallHits };
        });
        const server = { deaths: deaths(), alive: room()?.players.get(armed.id)?.alive ?? null };
        release(); // only now: SPAWN and whatever queued behind it
        const placed = await until(W, async () => (await import('./src/world/solidWorld.js')).roomHold() === false, undefined, 10000);
        const after = await W.evaluate(async () => {
            const { state } = await import('./src/state.js'), { roomHold } = await import('./src/world/solidWorld.js');
            return { down: !!state._playerDown, hold: roomHold(), corrects: window.__corrects };
        });
        const deathsAfter = deaths();
        // The control: the same pose with the hold released, stood before every rendered frame — the wall downs the plane.
        // Read in the very frame the loop sees it down (nothing the server sent later has been handled yet)
        const control = await W.evaluate(async () => {
            const { state } = await import('./src/state.js'), { _ctfDebug } = await import('./src/mp/ctf.js');
            const t0 = performance.now(), lw = window.__lw;
            while (!state._playerDown && performance.now() - t0 < 15000) {
                lw.stand();
                await new Promise(res => requestAnimationFrame(res));
            }
            const c = _ctfDebug();
            return { down: !!state._playerDown, wallHits: c.wallHits, caution: c.caution, cautionOut: c.cautionOut, downs: lw.downs };
        });
        const infoH = meta.get(H), infoW = meta.get(W), at = gap.atMode;
        check('bedroomLeaveHoldWall', infoH.ready && infoW.ready && infoH.loads === 1 && infoW.loads === 1 && infoH.errors.length === 0 && infoW.errors.length === 0 && cutOk && seen && placed
            // a page that can crash, alone with another human, whole and up before the cut
            && gap.vulnerable === true && bots[0] === 0 && bots[1] === 0
            && before.hp === before.maxHp && !before.down && before.deaths === 0 && before.wallHits === 0
            // at MODE the page has left the room and is held, in capture the flag on the islands, and OUT is past their wall
            && at?.room === null && at?.hold === true && at?.cur === 'ctf' && at?.step === 2 && at?.arena === 'islands' && at?.zone === 'out'
            // in the gap, before SPAWN: the islands' wall built and drawn, and nothing read off the plane — not downed, no warning
            && gap.downs === 0 && !gap.down && gap.hold === true && gap.room === null && gap.hp === gap.maxHp && gap.cur === 'ctf' && gap.step === 2
            && gap.built === true && gap.arenaId === 'islands' && gap.wallBuilt === true && gap.visible === true && gap.caution === '' && gap.wallHits === 0
            && gap.grace === 0 && gap.frames >= 6 && gap.simFrames >= 12
            && server.deaths === 0 && server.alive === true
            // the SPAWN places the plane and clears the hold
            && after.hold === false && !after.down && deathsAfter === 0 && after.corrects === 0
            // the control: the same pose, the hold released — the wall downs the plane and says why
            && control.down === true && control.wallHits === 1 && control.downs === 1 && control.caution === 'OUT OF BOUNDS' && control.cautionOut === true,
        { vulnerable: gap.vulnerable, bots, atMode: at, wall: { built: gap.built, arenaId: gap.arenaId, wallBuilt: gap.wallBuilt, visible: gap.visible },
            caution: [gap.caution, control.caution], wallHits: [before.wallHits, gap.wallHits, control.wallHits], downs: [gap.downs, control.downs],
            deaths: [before.deaths, server.deaths, deathsAfter], alive: server.alive, hold: [at?.hold ?? null, gap.hold, after.hold], frames: gap.frames, simFrames: gap.simFrames,
            grace: [at?.grace ?? null, gap.grace], hp: [before.hp, gap.hp], corrects: after.corrects, reloads: [infoH.loads, infoW.loads], errors: [...infoH.errors, ...infoW.errors] });
        await W.context().close(); await H.context().close();
    }

    // bedroomRotationRebuild (D-02, the Phase 4 item 'the arena a rotation page draws is the first one it meets'): four steps,
    // one pilot a side — capture the flag on the islands, TDM, capture the flag in the bedroom, TDM. The islands' flags stay
    // through the TDM step on the islands exactly as Phase 4 left them (a hidden wall, hidden cloths, masts not solid); the
    // room's are built from flags that were kept through a step, and are taken apart when the page leaves the room. Read
    // off the scene and off `obstacles`: after the round trip that list holds the islands' own and never a mast ctf.js disposed
    {
        const key = 'rotation:reb', room = () => mp.debugRoom(key);
        const R = await page('?mp=rotation&room=reb&rot=ctf.3.5.1.2,tdm.1.5.1.2,ctf.3.5.1.2.1,tdm.1.0.1.2&seed=4242&name=R&autostart&invulnerable', 'R', { room: false });
        const builtFor = id => until(R, async want => { const c = (await import('./src/mp/ctf.js'))._ctfDebug(); return (await import('./src/net/net.js')).net.arena?.id === want && c.built && c.arenaId === want; }, id, 90000);
        const inStep = n => until(R, async want => { const { net } = await import('./src/net/net.js'); return net.cur === 'tdm' && net.step === want; }, n, 60000);
        const ok1 = await builtFor('islands');          // step 1: capture the flag on the islands
        hold(key);
        const s1 = await flags(R), n0 = s1.obstacles;
        const ok2 = await cut(key) && await inStep(2);  // step 2: TDM on the islands
        hold(key);
        const s2 = await flags(R);
        const ok3 = await cut(key) && await builtFor('bedroom'); // step 3: capture the flag in the bedroom
        hold(key);
        const s3 = await flags(R);
        const ok4 = await cut(key) && await inStep(4);  // step 4: TDM on the islands, after leaving the room
        hold(key);
        const s4 = await flags(R);
        const info = meta.get(R), steps = room()?.rot.steps.map(st => `${st.mode}${st.rules.map ? `:${st.rules.map}` : ''}`) ?? [];
        check('bedroomRotationRebuild', info.ready && ok1 && ok2 && ok3 && ok4
            && s1.room === null && s1.arenaId === 'islands' && s1.wallBuilt === true && s1.wall === true && s1.mastsSolid === 2 && all(s1.drawn, 11, 'islands') && s1.obstacleMasts === 2 && s1.sceneMasts === 2
            && s2.room === null && s2.built === true && s2.arenaId === 'islands' && s2.wall === false && s2.bigVisible.length === 2 && s2.bigVisible.every(v => v === false) && s2.mastsSolid === 0
            && s2.obstacles === n0 - 2 && all(s2.drawn, 11, 'islands') && s2.sceneMasts === 2 && s2.obstacleMasts === 0
            && s3.room === 'bedroom' && s3.arenaId === 'bedroom' && s3.wallBuilt === false && s3.bases[0] === 115 && s3.bases[1] === 247 && all(s3.drawn, 10, 'bedroom') && s3.sceneMasts === 2
            && s3.obstacles === 2 && s3.mastsSolid === 2 && s3.obstacleMasts === 2
            && s4.room === null && s4.built === false && s4.drawn.length === 0 && s4.sceneMasts === 0 && s4.mastsSolid === 0 && s4.obstacles === n0 - 2 && s4.obstacleMasts === 0 && s4.orphans === 0 && s4.unique
            && s1.bases[0] !== 115 && s1.bases[1] !== 247 && info.loads === 1 && info.errors.length === 0,
        { obstacles: [s1.obstacles, s2.obstacles, s3.obstacles, s4.obstacles], staleMasts: s4.obstacleMasts - s4.mastsSolid, n0, steps, arenaId: [s1.arenaId, s2.arenaId, s3.arenaId, s4.arenaId], built: [s1.built, s2.built, s3.built, s4.built],
            wall: [s1.wall, s2.wall, s3.wall, s4.wall], drawn: [s1.drawn.length, s2.drawn.length, s3.drawn.length, s4.drawn.length], sceneMasts: [s1.sceneMasts, s2.sceneMasts, s3.sceneMasts, s4.sceneMasts],
            mastsSolid: [s1.mastsSolid, s2.mastsSolid, s3.mastsSolid, s4.mastsSolid], bases: [s1.bases, s3.bases], orphans: s4.orphans, unique: s4.unique, reloads: info.loads, errors: info.errors });
        await R.context().close();
    }

    // --- The WELCOME path (D-15, T-08.1-27) -------------------------------------------------------------------------
    // bedroomReconnectRebuild: a page reconnects into another step than the one it left. net.js reconnects on every close
    // and no MODE comes with a WELCOME, so the WELCOME alone must bring the page to that step's world and flags. A rotation
    // of two steps, one pilot a side: capture the flag on the islands, then in the bedroom — entered straight from an
    // islands step, so the room's park meets two live, solid islands masts (the hand-over ctf.js registers with the park).
    // Then the server closes the page's socket: the room, left empty, is deleted at once, and the page's own HELLO two
    // seconds later creates it anew at its first step. The page stands in the room with the room's flags built, and is told
    // 'capture the flag on the islands'. One direction is flown — out of the room by WELCOME; into it by WELCOME is
    // bedroomRoomEnters, and taking the islands' flags apart on entering is bedroomRotationRebuild's third step
    {
        const key = 'rotation:rec', room = () => mp.debugRoom(key);
        const K = await page('?mp=rotation&room=rec&rot=ctf.3.5.1.2,ctf.3.5.1.2.1&seed=4242&name=K&autostart&invulnerable', 'K', { room: false });
        await count(K);
        const builtFor = id => until(K, async want => {
            const { net } = await import('./src/net/net.js'), c = (await import('./src/mp/ctf.js'))._ctfDebug();
            return net.status === 'online' && net.arena?.id === want && c.built && c.arenaId === want;
        }, id, 90000);
        const ok1 = await builtFor('islands');                   // step 1: capture the flag on the islands
        hold(key);
        const s1 = await flags(K), n0 = s1.obstacles;
        const ok2 = await cut(key) && await builtFor('bedroom'); // step 2, by MODE: the bedroom
        hold(key);
        const s2 = await flags(K), modes2 = await K.evaluate(() => window.__modes);
        const record = [...(room()?.players.values() ?? [])][0];
        record?.ws.close();                                      // the page reconnects by itself two seconds later
        const deleted = await untilHere(() => room()?.players.get(record?.id) === undefined, 10000);
        const back = await until(K, async () => {
            const { net } = await import('./src/net/net.js'), c = (await import('./src/mp/ctf.js'))._ctfDebug();
            return net.status === 'online' && net.arena?.id === 'islands' && c.built && c.arenaId === 'islands';
        }, undefined, 30000);
        const s3 = await flags(K), modes3 = await K.evaluate(() => window.__modes), idx = room()?.rot.idx ?? null;
        const info = meta.get(K);
        check('bedroomReconnectRebuild', info.ready && ok1 && ok2 && !!record && deleted && back
            && s1.room === null && s1.arenaId === 'islands' && s1.obstacleMasts === 2 && s1.mastsSolid === 2
            && s2.room === 'bedroom' && s2.arenaId === 'bedroom' && s2.obstacles === 2 && s2.mastsSolid === 2 && all(s2.drawn, 10, 'bedroom') && s2.sceneMasts === 2 && modes2 === 1
            && s3.room === null && s3.arenaId === 'islands' && s3.arena === 'islands' && s3.wallBuilt === true && s3.wall === true && all(s3.drawn, 11, 'islands') && s3.sceneMasts === 2
            && s3.mastsSolid === 2 && s3.obstacles === n0 && s3.obstacleMasts === 2 && s3.orphans === 0 && s3.unique
            && modes3 === 1 && idx === 0 && info.loads === 1 && info.errors.length === 0,
        { modes: modes3, obstacles: [s1.obstacles, s2.obstacles, s3.obstacles], staleMasts: s3.obstacleMasts - s3.mastsSolid, n0, room: [s1.room, s2.room, s3.room], arenaId: [s1.arenaId, s2.arenaId, s3.arenaId],
            wall: [s1.wall, s2.wall, s3.wall], drawn: [s1.drawn.length, s2.drawn.length, s3.drawn.length], sceneMasts: [s1.sceneMasts, s2.sceneMasts, s3.sceneMasts], mastsSolid: [s1.mastsSolid, s2.mastsSolid, s3.mastsSolid],
            orphans: s3.orphans, unique: s3.unique, rotIdx: idx, reloads: info.loads, errors: info.errors });
        await K.context().close();
    }

    // --- What the islands may not do while they are parked ----------------------------------------------------------
    // bedroomIslandsWait: two things the islands still did to a page in the room, found on the real server page (no probe of
    // the ?bedroom page could see them: it has no enemy bases). A rotation of TDM, capture the flag in the bedroom, TDM.
    //   fires    a building damaged in the islands step burns for as long as it stands, and its flames and smoke are two
    //            clouds of their own, which no park detaches: page P sets a hangar alight, and in the room nothing burns
    //   damage   the server keeps the island units' HP through the bedroom step, and tells a joiner (WELCOME.unitHp). Page J
    //            joins in the bedroom step, with three units destroyed on the server — one an airport, whose turrets a kill
    //            moves into the scene. Applied to parked units the kills would explode and smoulder in the room, stand the
    //            turrets in it, and leave three dead units to come back with the islands. They wait instead, and are
    //            applied on the first frame back on the islands
    {
        const key = 'rotation:wait', room = () => mp.debugRoom(key);
        const P = await page('?mp=rotation&room=wait&rot=tdm.30.5.1.2,ctf.3.5.1.2.1,tdm.30.5.1.2&seed=4242&name=P&autostart&invulnerable', 'P', { room: false });
        const live = await untilHere(() => room()?.match?.phase === 'live' && !!room().sim && room().world.ready, 90000);
        hold(key);
        const lit = await P.evaluate(async () => {
            const { groundUnits } = await import('./src/entities/registry.js'), { beginHits } = await import('./src/combat/hits.js'), { fireStats } = await import('./src/effects/fire.js');
            const hangar = groundUnits.find(g => g.userData.type === 'hangar');
            const hits = beginHits('bomb');
            hits.damage(hangar, hangar.userData.maxHp * 0.6); // 40 % left: it burns, and stands
            hits.finish();
            await new Promise(r => setTimeout(r, 1500));
            const free = g => !g.userData.protector && g !== hangar;
            const kill = [groundUnits.find(g => g.userData.dependents?.length && free(g)), ...groundUnits.filter(g => !g.userData.dependents?.length && !g.userData.bombOnly && free(g)).slice(0, 2)].filter(Boolean);
            return { fire: fireStats(), units: groundUnits.length, kill: kill.map(g => g.userData.netId), turrets: kill[0]?.userData.dependents?.length ?? 0 };
        });
        // the server's own table: what its bots' bombs would have done in the islands step
        for (const n of lit.kill) for (let i = 0, hp = 1; i < 400 && hp > 0; i++) hp = room().world.damageUnit(n, 500, 'bomb') ?? 0;
        const held = lit.kill.map(n => room().world.unitHp()[n] ?? null);
        const inRoom = pg => until(pg, async () => (await import('./src/net/net.js')).net.step === 2 && (await import('./src/world/solidWorld.js')).solidWorld()?.arena.id === 'bedroom', undefined, 60000);
        const read = (pg, kill) => pg.evaluate(async ids => {
            const { fireStats } = await import('./src/effects/fire.js'), { scene } = await import('./src/core/scene.js'), { groundUnits } = await import('./src/entities/registry.js');
            const { coopStats } = await import('./src/mp/coop.js'), { solidWorld } = await import('./src/world/solidWorld.js');
            return { room: solidWorld()?.arena.id ?? null, fire: fireStats(), waiting: coopStats().pending, units: groundUnits.length,
                islandUnitsInScene: scene.children.filter(o => o.userData?.type !== undefined && o.userData.hp !== undefined).length,
                stillListed: groundUnits.filter(g => ids.includes(g.userData.netId)).length, deadListed: groundUnits.filter(g => g.userData._alive === false || !(g.userData.hp > 0)).length };
        }, kill);
        const cut1 = await cut(key) && await inRoom(P);
        hold(key);
        await wait(3000);
        const pRoom = await read(P, lit.kill);
        const J = await page('?mp=rotation&room=wait&seed=4242&name=J&autostart&invulnerable', 'J');
        await wait(2000);
        const jRoom = await read(J, lit.kill);
        const onIslands = pg => until(pg, async () => (await import('./src/net/net.js')).net.step === 3 && (await import('./src/world/solidWorld.js')).solidWorld() === null, undefined, 60000);
        const cut2 = await cut(key) && await onIslands(P) && await onIslands(J);
        hold(key);
        await wait(2500); // a destroyed unit blinks for 50 frames before it is gone from the scene
        const pBack = await read(P, lit.kill), jBack = await read(J, lit.kill);
        const infoP = meta.get(P), infoJ = meta.get(J);
        check('bedroomIslandsWait', infoP.ready && infoJ.ready && live && cut1 && cut2
            && lit.fire.burning === 1 && lit.fire.flames > 0 && lit.kill.length === 3 && lit.turrets > 0 && held.every(hp => hp === 0)
            // in the room: nothing burns on the page that lit the fire …
            && pRoom.room === 'bedroom' && pRoom.fire.burning === 1 && pRoom.fire.flames === 0 && pRoom.fire.smoke === 0
            // … and the joiner's kills wait: no unit of the islands in its scene, no wreck, no flame
            && jRoom.room === 'bedroom' && jRoom.waiting >= 3 && jRoom.islandUnitsInScene === 0 && jRoom.fire.wrecks === 0 && jRoom.fire.flames === 0 && jRoom.fire.smoke === 0
            // back on the islands: the fire burns again; the joiner's three units are destroyed there, and none is listed dead
            && pBack.room === null && pBack.fire.burning === 1 && pBack.fire.flames > 0
            && jBack.room === null && jBack.waiting === 0 && jBack.stillListed === 0 && jBack.deadListed === 0 && jBack.units <= lit.units - 3 && jBack.fire.wrecks >= 3
            && infoP.loads === 1 && infoJ.loads === 1 && infoP.errors.length === 0 && infoJ.errors.length === 0,
        { lit: lit.fire, kill: lit.kill, turrets: lit.turrets, serverHp: held, inRoom: { fire: pRoom.fire, joiner: jRoom }, back: { fire: pBack.fire, joiner: jBack }, units: [lit.units, jBack.units], errors: [...infoP.errors, ...infoJ.errors] });
        await P.context().close(); await J.context().close();
    }

    // --- The Map choice in the dialogs (D-14, D-15, D-24) --------------------------------------------------------------
    // The pages below open the room picker (the bare address) and make their rooms through the dialogs, as a player does.
    // bedroomCreateRoomMap: the Create-room dialog's Map select for a capture-the-flag room — options by index, Islands
    // first and selected; Bedroom makes a room the server cleans to the bedroom, the page enters it, and the list names the
    // map in every row (the always-open lobby too). bedroomBuilderMap: the rotation builder's Map per capture-the-flag step,
    // written to the rot string as the index (never the name); the default rotation's capture-the-flag step stays on the islands.
    // bedroomMapByPad / bedroomMapTouchLayout: the select is reached and stepped by the D-pad, and fits a phone's landscape.
    const pickerPage = async (tag, ctx) => {
        const pg = await ctx.newPage();
        pg.on('pageerror', e => errors.push(`${tag}: ${e.message}`));
        pg.setDefaultTimeout(120000);
        await pg.goto(`http://127.0.0.1:${mp.port}/`, { timeout: 120000 });
        await pg.waitForSelector('#mp-rooms .mp-room', { timeout: 120000 });
        return pg;
    };
    /** The list row naming `name`, as text ('' when it never shows). */
    const rowOf = async (pg, name) => {
        const listed = await pg.waitForFunction(n => [...document.querySelectorAll('#mp-rooms .mp-room')].some(e => e.innerText.includes(n)), name, { timeout: 60000 }).then(() => true, () => false);
        return listed ? pg.$$eval('#mp-rooms .mp-room', (els, n) => els.map(e => e.innerText.replace(/\s+/g, ' ')).find(t => t.includes(n)), name) : '';
    };
    const mapField = pg => pg.$eval('#mp-rooms .mp-new-map', el => ({ options: [...el.options].map(o => `${o.value}=${o.textContent}`).join('|'), value: el.value, shown: !el.closest('.mp-rule').hidden }));
    {
        const ctx = await browser.newContext({ viewport: { width: 1100, height: 700 } });
        const C = await pickerPage('MC', ctx);
        const tdmShown = (await mapField(C)).shown;               // TDM (the default mode): no Map
        await C.selectOption('#mp-rooms .mp-new-mode', 'ctf');
        const field = await mapField(C);
        // a room made with the default: the Islands
        await C.fill('#mp-new-name', 'uat-isl');
        await C.click('#mp-rooms .mp-new-room button[type=submit]');
        await C.waitForURL(/room=uat-isl/, { timeout: 120000 });
        const islUrl = new URL(C.url());
        const islMade = await untilHere(() => !!mp.debugRoom('ctf:uat-isl')?.rules, 60000);
        // … and one on the Bedroom, from a second page of the same player
        const B = await pickerPage('MB', ctx);
        await B.selectOption('#mp-rooms .mp-new-mode', 'ctf');
        await B.selectOption('#mp-rooms .mp-new-map', '1');
        await B.fill('#mp-new-name', 'uat-bed');
        await B.click('#mp-rooms .mp-new-room button[type=submit]');
        await B.waitForURL(/room=uat-bed/, { timeout: 120000 });
        const bedUrl = new URL(B.url());
        const bedMade = await untilHere(() => !!mp.debugRoom('ctf:uat-bed')?.rules, 60000);
        const entered = await until(B, async () => (await import('./src/world/solidWorld.js')).solidWorld()?.arena.id === 'bedroom', undefined, 90000);
        const L = await pickerPage('ML', ctx);
        const bedRow = await rowOf(L, 'uat-bed'), islRow = await rowOf(L, 'uat-isl'), lobbyRow = await rowOf(L, 'Capture the flag · lobby');
        check('bedroomCreateRoomMap', tdmShown === false && field.options === '0=Islands|1=Bedroom' && field.value === '0' && field.shown === true
            && islUrl.searchParams.get('map') === '0' && islMade && mp.debugRoom('ctf:uat-isl')?.rules.map === 'islands'
            && bedUrl.searchParams.get('map') === '1' && bedMade && mp.debugRoom('ctf:uat-bed')?.rules.map === 'bedroom' && entered
            && bedRow.includes('3 captures · 10 min · 5 v 5 · Bedroom') && islRow.includes('5 v 5 · Islands') && lobbyRow.includes('5 v 5 · Bedroom'),
        { tdmShown, field, islUrl: islUrl.search, bedUrl: bedUrl.search, islMap: mp.debugRoom('ctf:uat-isl')?.rules.map, bedMap: mp.debugRoom('ctf:uat-bed')?.rules.map, entered, bedRow, islRow, lobbyRow });
        await ctx.close();
    }

    {
        const ctx = await browser.newContext({ viewport: { width: 1100, height: 700 } });
        const C = await pickerPage('RC', ctx);
        await C.selectOption('#mp-rooms .mp-new-mode', 'rotation');
        await C.fill('#mp-new-name', 'uat-rot');
        await C.click('#mp-rooms .mp-new-room button[type=submit]');
        await C.waitForSelector('#mp-rot .rot-block');
        const blocks = await C.$$eval('#mp-rot .rot-block', els => els.map(e => e.textContent.replace(/^\d+\. /, '')).join());
        await C.click('#mp-rot .rot-next');
        const maps = await C.$$eval('#mp-rot .rot-fs', els => els.map(fs => `${fs.dataset.mode}:${fs.querySelector('.mp-new-map') ? fs.querySelector('.mp-new-map').value : '-'}`).join());
        await C.selectOption('#mp-rot .rot-fs[data-mode=ctf] .mp-new-map', '1');
        await C.click('#mp-rot .rot-create');
        await C.waitForURL(/room=uat-rot/, { timeout: 120000 });
        const rot = new URL(C.url()).searchParams.get('rot') ?? '';
        const steps = rot.split(',').map(st => st.split('.'));
        const made = await untilHere(() => !!mp.debugRoom('rotation:uat-rot')?.rot, 60000);
        const cleaned = mp.debugRoom('rotation:uat-rot')?.rot.steps.map(st => `${st.mode}:${st.rules.map ?? '-'}`).join();
        // D-24: the default rotation's capture-the-flag step stays on the islands
        const D = await page('?mp=rotation&room=lobby&seed=4242&name=D&autostart&invulnerable', 'D', { room: false });
        const dflt = mp.debugRoom('rotation:lobby')?.rot.steps.map(st => `${st.mode}:${st.rules.map ?? '-'}`).join();
        check('bedroomBuilderMap', blocks === 'Team deathmatch,Capture the flag,Co-op' && maps === 'tdm:-,ctf:0,coop:-'
            && steps.length === 3 && steps[1][0] === 'ctf' && steps[1].length === 6 && steps[1][5] === '1' && steps[0].length <= 5 && steps[2].length <= 6
            && made && cleaned === 'tdm:-,ctf:bedroom,coop:-' && dflt === 'tdm:-,ctf:islands,coop:-',
        { blocks, maps, rot, ctfStep: steps[1], cleaned, dflt });
        await D.context().close(); await ctx.close();
    }

    {
        const ctx = await browser.newContext({ viewport: { width: 1100, height: 700 } });
        await ctx.addInitScript(id => { // one standard-mapped gamepad the page can read (as in tests/mp-browser.mjs)
            const pad = { id, index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
            navigator.getGamepads = () => [pad, null, null, null];
            window.__press = (button, on = true) => { Object.assign(pad.buttons[button], { pressed: on, touched: on, value: on ? 1 : 0 }); };
        }, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)');
        const P = await pickerPage('PD', ctx);
        await P.waitForFunction(() => !document.getElementById('splash-screen'), undefined, { timeout: 120000 });
        await P.selectOption('#mp-rooms .mp-new-mode', 'ctf');
        /** One press of a pad button through the game's own frame loop; then what has the focus and the Map's value. */
        const tap = button => P.evaluate(async button => {
            const frames = async n => { for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r)); };
            if (button !== null) { window.__press(button); await frames(2); window.__press(button, false); await frames(2); }
            const el = document.activeElement;
            return { field: typeof el?.className === 'string' ? el.className : '', inPicker: !!el?.closest?.('#mp-rooms'), map: document.querySelector('#mp-rooms .mp-new-map').value, mode: document.querySelector('#mp-rooms .mp-new-mode').value };
        }, button);
        await P.focus('#mp-rooms .mp-new-mode');                   // the pad's own way from here: D-pad down to the Map select
        let at = await tap(null), presses = 0;
        for (; presses < 30 && !at.field.includes('mp-new-map'); presses++) at = await tap(13);
        const onMap = at;
        const right = await tap(15), left = await tap(14);
        check('bedroomMapByPad', onMap.field.includes('mp-new-map') && onMap.inPicker && onMap.map === '0' && onMap.mode === 'ctf' && right.map === '1' && right.field.includes('mp-new-map') && left.map === '0',
            { presses, onMap, right: right.map, left: left.map });
        await ctx.close();
    }

    {
        const ctx = await browser.newContext({ viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true });
        const T = await pickerPage('TC', ctx);
        await T.selectOption('#mp-rooms .mp-new-mode', 'ctf');
        await T.locator('#mp-rooms .mp-new-map').scrollIntoViewIfNeeded();
        const within = await T.evaluate(() => {
            const d = document.getElementById('mp-rooms').getBoundingClientRect(), m = document.querySelector('#mp-rooms .mp-new-map').getBoundingClientRect(), b = document.querySelector('#mp-rooms .mp-new-room button[type=submit]').getBoundingClientRect();
            const inside = r => r.width > 0 && r.height > 0 && r.left >= d.left && r.right <= d.right && r.top >= d.top && r.bottom <= d.bottom;
            return { select: inside(m), size: [Math.round(m.width), Math.round(m.height)], submitBefore: inside(b) };
        });
        const picked = await T.selectOption('#mp-rooms .mp-new-map', '1');
        await T.locator('#mp-rooms .mp-new-room button[type=submit]').scrollIntoViewIfNeeded();
        const after = await T.evaluate(() => {
            const d = document.getElementById('mp-rooms').getBoundingClientRect(), b = document.querySelector('#mp-rooms .mp-new-room button[type=submit]').getBoundingClientRect();
            return { value: document.querySelector('#mp-rooms .mp-new-map').value, submit: b.top >= d.top && b.bottom <= d.bottom && b.left >= d.left && b.right <= d.right, touch: document.body.classList.contains('touch') };
        });
        check('bedroomMapTouchLayout', within.select && within.size[1] >= 20 && within.size[0] > 0 && picked.join() === '1' && after.value === '1' && after.submit, { within, picked, after });
        await ctx.close();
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
