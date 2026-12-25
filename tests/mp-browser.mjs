// Multiplayer browser checks: a real server and two headless players (host + guest), driven through the live ES
// modules with dynamic import(). Covers team deathmatch (teams, the server's bots, the flag, kills/deaths, score) and Ace Hunt
// in PvP, the host-run boss relay (boss, minions, shared reward), the co-op wave run (banner, pool, READY, spectating, medkits, the ground objective, results, the vote after a lost run — by mouse, keys and gamepad —, the boss wave, its handover and its leaving with a lost run), the room picker and the client served
// like GitHub Pages (another origin, under /VibePilot/) with ?mp=ws://<server>/. Run with `npm run test:mp-browser`; set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { WebSocket } from 'ws';
import { startMpServer } from '../server/server.mjs';
import { BOT_STARS, CTF_XP, MSG, PROTOCOL_VERSION, TEAMS, encode } from '../src/net/protocol.js';
import { ARENAS } from '../src/net/arena.js';
import { resolveServer } from '../src/net/servers.js';
import { COOP } from '../src/net/coopRun.js';
import { manifestHash } from '../src/net/hash.js';
import { decodeRotation } from '../src/net/rotation.js';

const PORT = 8790;
// No warmup, a score limit nobody reaches and no time limit: these checks are about teams, bots and the UI, not the match
// lifecycle (tests/mp-server.mjs covers that) — and the bots can't end a match mid-check (the old score-limit race)
const mismatchLog = []; // the server's "terrain mismatch" lines: a client whose map differed from its room's (lateFramesJoinKeepsWorld)
const mp = await startMpServer({ port: PORT, log: line => { if (/terrain mismatch/.test(line)) mismatchLog.push(String(line)); }, match: { warmupMs: 0, scoreLimit: 1000, timeLimitMs: 0 } });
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
    for (const end = Date.now() + timeout; Date.now() < end; await wait(200)) if (fn()) return true;
    return false;
}
/** Poll an async check in the page until it is true (waitForFunction does not await async predicates). */
async function until(page, fn, arg, timeout = 120000) {
    for (const end = Date.now() + timeout; Date.now() < end; await wait(400)) if (await page.evaluate(fn, arg).catch(() => false)) return true;
    return false;
}

// --- Which server a page connects to (src/net/servers.js): pure, checked in Node --------------------------------
{
    const pages = { protocol: 'https:', host: 'szefo94.github.io', hostname: 'szefo94.github.io' };
    const local = { protocol: 'http:', host: '127.0.0.1:8787', hostname: '127.0.0.1' };
    const tls = { protocol: 'https:', host: 'mp.example.test', hostname: 'mp.example.test' };
    const pub = 'wss://mp.example.test/';
    const r = (page, mpParam, p) => resolveServer({ ...page, mpParam }, p);
    const same = (a, b) => a.url === b.url && a.source === b.source;
    check('serverPickExplicitWins', same(r(pages, 'ws://127.0.0.1:9/', pub), { url: 'ws://127.0.0.1:9/', source: 'explicit' })
        && same(r(local, 'wss://other.example/', ''), { url: 'wss://other.example/', source: 'explicit' }) && same(r(local, null, pub), { url: '', source: 'off' }));
    check('serverPickPagesPublic', same(r(pages, null, pub), { url: '', source: 'off' }) && same(r(pages, 'tdm', pub), { url: pub, source: 'public' })
        && same(r({ ...pages, hostname: 'SZEFO94.GitHub.IO' }, 'coop', pub), { url: pub, source: 'public' }));
    check('serverPickPagesNone', same(r(pages, 'tdm', ''), { url: '', source: 'none' }) && same(r(pages, 'tdm'), { url: '', source: 'none' }));
    check('serverPickSameHost', same(r(local, 'tdm', pub), { url: 'ws://127.0.0.1:8787/', source: 'same' }));
    check('serverPickSameHostTls', same(r(tls, 'pvp', ''), { url: 'wss://mp.example.test/', source: 'same' }));
    // ?mp= (empty, e.g. a redirect whose Host failed the check) behaves exactly like a bare ?mp (URLSearchParams gives '' for both)
    check('serverPickEmptyParam', same(r(local, '', pub), { url: 'ws://127.0.0.1:8787/', source: 'same' }) && same(r(pages, '', pub), { url: pub, source: 'public' })
        && same(r(pages, '', ''), { url: '', source: 'none' }) && new URLSearchParams('?mp=').get('mp') === new URLSearchParams('?mp').get('mp'));
}

/** A static host like GitHub Pages: the project root under /VibePilot/ on its own origin (port 0: any free port). */
function pagesHost() {
    const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
    const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
    const server = createServer(async (req, res) => {
        try {
            let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
            if (!path.startsWith('/VibePilot/') || path.split('/').includes('..')) throw new Error('outside');
            path = path.slice('/VibePilot'.length);
            if (path.endsWith('/')) path += 'index.html';
            const file = normalize(join(root, path));
            if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) throw new Error('not a file');
            res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(await readFile(file));
        } catch {
            res.writeHead(404).end('Not found');
        }
    });
    return new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', () => done(server)); });
}

/** A player in its own browser context; resolves once online with the room's map and enemies built. `prep(page)`: before the page loads (an init script). */
async function player(query, tag, joinsExisting, prep = null, port = PORT) {
    const page = await (await browser.newContext({ viewport: { width: 900, height: 600 } })).newPage();
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => errors.push(`${tag}: ${e.message}`));
    if (prep) await prep(page);
    await page.goto(`http://127.0.0.1:${port}/${query}`, { timeout: 120000 });
    if (joinsExisting) await page.waitForURL(/seed=/, { timeout: 120000 }); // a later player reloads onto the room's map (slow under load)
    await until(page, async () => (await import('./src/net/net.js')).net.status === 'online'
        && (await import('./src/entities/registry.js')).groundUnits.some(u => u.userData.netId));
    return page;
}
const stats = page => page.evaluate(async () => {
    const { net } = await import('./src/net/net.js');
    const b = await import('./src/mp/bots.js');
    return { id: net.id, team: net.team, score: net.score, kd: net.stats, bots: b.botStats(), roster: document.getElementById('net-status').innerText };
});

let pages = null, mp2 = null, mp3 = null; // the Pages case's static host and second server; the rotation checks' server (all closed at the end)
try {
    // --- Team deathmatch: the server flies the bots, the browsers draw them -------------------------------------
    // A fixed map (seed): bot spawns and the terrain they fly over are the same every run
    const A = await player('?mp=tdm&room=probe&name=Alpha&seed=4242&autostart&invulnerable', 'A', false);
    // World Manifest (BOT-09): Alpha, first in the room, uploads its world; the server's terrain and unit table match it
    const uploaded = await untilHere(() => mp.debugRoom('tdm:probe')?.world.ready);
    // Right as the server's bots appear: each one is on its first leg, to its own spot around and above the flag
    await untilHere(() => mp.debugRoom('tdm:probe')?.sim?.bots.size === 9, 15000);
    const simStart = Date.now();
    const rally = [...(mp.debugRoom('tdm:probe')?.sim?.bots.values() ?? [])].map(bot => {
        const r = bot.ace.ai.rally;
        return !!r && Math.abs(r.x) <= 150 && Math.abs(r.z) <= 150 && bot.ace.ai.waypoint?.equals(r);
    });
    check('tdmBotsRallyToFlag', rally.length === 9 && rally.every(Boolean), rally);
    await until(A, async () => { // the server's bots have arrived and the roster shows them
        const s = (await import('./src/mp/bots.js')).botStats();
        return s.serverBots && s.roster.length === 9 && s.bots.filter(x => x.shown).length === 9 && /BOT/.test(document.getElementById('net-status').innerText);
    }, undefined, 30000);
    const client = await A.evaluate(async () => {
        const { heightAt } = await import('./src/world/terrain.js'), { MAP_BOUNDARY, waterLevel } = await import('./src/config.js');
        const { terrainFields } = await import('./src/world/terrain.js'), { coopStats } = await import('./src/mp/coop.js');
        const pts = [];
        for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) pts.push([-MAP_BOUNDARY + i * 2 * MAP_BOUNDARY / 19, -MAP_BOUNDARY + j * 2 * MAP_BOUNDARY / 19]);
        for (const f of terrainFields()) pts.push([f.x0 + (f.nx - 1) * 6, f.z0 + (f.nz - 1) * 6]); // every islet's middle: land, not just sea
        return { pts: pts.map(([x, z]) => [x, z, heightAt(x, z)]), land: pts.filter(([x, z]) => heightAt(x, z) > waterLevel + 1).length, units: coopStats().units, state: (await import('./src/mp/worldManifest.js')).worldManifestState() };
    });
    {
        const w = mp.debugRoom('tdm:probe')?.world;
        const diff = w ? Math.max(...client.pts.map(([x, z, y]) => Math.abs(w.heightAt(x, z) - y))) : Infinity;
        const land = client.land; // samples above the sea: the check covers the islets, not just the sea floor
        check('worldManifestUploaded', uploaded && diff <= 0.06 && land > 0 && w.units.length === client.units && client.units > 0 && client.state.uploaded && client.state.ok && w.hash === client.state.h,
            { uploaded, diff, land, server: w?.units.length, client: client.units, state: client.state });
    }
    let a = await stats(A);
    const teamCount = (list, t) => list.filter(e => e.team === t).length;
    check('tdmServerFillsTeams', a.team === 0 && !a.bots.hosting && a.bots.serverBots && a.bots.aces === 0 && teamCount(a.bots.roster, 0) === 4 && teamCount(a.bots.roster, 1) === 5
        && a.bots.bots.length === 9 && a.bots.bots.every(x => x.proxy === (x.team !== 0)) && mp.debugRoom('tdm:probe').sim.bots.size === 9, { roster: a.bots.roster, hosting: a.bots.hosting, aces: a.bots.aces });
    const flag = await A.evaluate(async () => {
        const { obstacles } = await import('./src/entities/registry.js');
        const pole = obstacles.find(o => o.userData.coneBase?.x === 0 && o.userData.coneBase?.z === 0);
        return { pole: !!pole, top: pole?.userData.coneApex.y };
    });
    check('tdmFlagPoleIsSolid', flag.pole && flag.top > 0, flag);
    { // the roster chip: every bot tagged BOT with its stars, each team led by its ace (★★★); no player tagged
        const [red, blue] = a.roster.split(/BLUE TEAM/);
        check('tdmScoreboard', /RED \d+ : BLUE \d+/.test(a.roster) && (a.roster.match(/ BOT ★/g) ?? []).length === 9 && !/· bot/.test(a.roster) && /\dK\/\dD/.test(a.roster)
            && /BOT ★★★ /.test(red) && /BOT ★★★ /.test(blue ?? '') && !/Alpha.*BOT/.test(a.roster), a.roster);
    }
    // Name tags: every bot's label has the BOT badge and its tier's stars
    const tags = a.bots.bots.map(x => ({ tier: x.tier, ...x.label }));
    check('tdmBotNameTag', tags.length === 9 && tags.every(t => t.bot === true && t.stars === ({ hard: 3, medium: 2, easy: 1 })[t.tier]), tags);
    // Matches: the limit from the server is on the roster; the results screen shows the winner (or a draw), the best pilots and
    // the countdown; a live match puts the phase banner back
    const matchUi = await A.evaluate(async () => {
        const { net } = await import('./src/net/net.js'), M = await import('./src/mp/match.js');
        const end = document.getElementById('match-end'), hud = document.getElementById('match-hud'), text = e => e.innerText.replace(/\s+/g, ' ').slice(0, 600);
        const chip = document.getElementById('net-status').innerText.toLowerCase(); // the roster is upper-cased by CSS
        M.handleMatch({ phase: 'end', winner: 1, reason: 'score', score: [18, 30], stats: net.stats, left: 3000, scoreLimit: 30 });
        const win = { shown: !end.hidden, text: text(end), hud: hud.hidden };
        M.handleMatch({ phase: 'end', winner: null, reason: 'draw', score: [7, 7], stats: net.stats, left: 3000 });
        const draw = { shown: !end.hidden, text: text(end) };
        M.handleMatch({ phase: 'live', left: 60000, scoreLimit: 1000, timeLimitMs: 60000 });
        const live = { endHidden: end.hidden, hud: hud.hidden ? null : text(hud) };
        M.handleMatch({ phase: 'live', left: null, scoreLimit: 1000, timeLimitMs: 0 }); // back to what the server says
        return { limit: net.scoreLimit, chip, win, draw, live };
    });
    check('tdmMatchScreen', matchUi.limit === 1000 && matchUi.chip.includes('first to 1000') && matchUi.win.shown && matchUi.win.hud && /BLUE WINS/.test(matchUi.win.text)
        && /Next match in \d+ s/.test(matchUi.win.text) && matchUi.draw.shown && /DRAW/.test(matchUi.draw.text) && !/WINS/.test(matchUi.draw.text)
        && matchUi.live.endHidden && /first to 1000/i.test(matchUi.live.hud ?? ''), matchUi);
    // Match XP into the career (MATCH-03, D-02, D-17): an XP message adds × 1.5 at once; a live end with this pilot's line
    // adds the win bonus × 1.5 and the match once, and itemises it on the results; the same end again changes nothing
    const careerRes = await A.evaluate(async () => {
        const { net } = await import('./src/net/net.js'), M = await import('./src/mp/match.js');
        const L = await import('./src/mp/careerLink.js'), C = await import('./src/career/career.js');
        const view = () => { const v = C.careerView(); return { xp: v.xp, played: v.stats.matches.played ?? 0, wins: v.stats.matches.wins ?? 0 }; };
        const text = () => document.getElementById('match-end').innerText.replace(/\s+/g, ' ');
        const v0 = view();
        L.handleCareerXp({ xp: 150, src: 'kill' });
        const v1 = view();
        const end = { phase: 'end', id: 9001, winner: net.team, reason: 'score', score: [30, 12], stats: net.stats,
            xp: { [`p${net.id}`]: { kills: 150, objectives: 0, medals: 0, win: 150, total: 300 } }, left: 3000 };
        M.handleMatch(end);
        const v2 = view(), t2 = text();
        M.handleMatch(end);
        const v3 = view(), t3 = text();
        // WR-02: the same match number from a restarted server or a rebuilt room (another epoch) is a new match
        M.handleMatch({ ...end, ep: 'restarted', xp: { [`p${net.id}`]: { kills: 0, objectives: 0, medals: 0, win: 100, total: 100 } } });
        const v4 = view(), t4 = text();
        M.handleMatch({ phase: 'live', left: null, scoreLimit: 1000, timeLimitMs: 0 }); // back to what the server says
        return { mode: C.careerMode(), v0, v1, v2, v3, v4, t2, t3, t4 };
    });
    { const { mode, v0, v1, v2, v3, v4, t2, t3, t4 } = careerRes;
        check('resultsCommitsCareer', mode === 'mp-match' && v1.xp - v0.xp === 225 && v2.xp - v1.xp === 225 && v2.played === v0.played + 1 && v2.wins === v0.wins + 1
            && /Kills \+150/.test(t2) && /Win bonus \+150/.test(t2) && /Total 300/.test(t2) && /Career \+450/.test(t2) && JSON.stringify(v3) === JSON.stringify(v2) && /Career \+450/.test(t3)
            && v4.xp - v3.xp === 150 && v4.played === v3.played + 1 && /Win bonus \+100/.test(t4) && /Career \+150/.test(t4), careerRes); }
    // Unit kills in a match mode reach the lifetime stats (PROF-03, review IN-06), only while the match is live or in sudden
    // death (WR-03); an ace kill never counts from the client hook (the server's DOWN / BOT_DOWN count pilots and bots)
    const unitRes = await A.evaluate(async () => {
        const C = await import('./src/career/career.js'), M = await import('./src/mp/match.js'), { runHooks } = await import('./src/game/hooks.js');
        const snap = () => { const s = C.careerView().stats; return { unit: s.kills.unit ?? 0, ace: s.kills.ace ?? 0, bomb: s.weapons.bomb ?? 0, gun: s.weapons.gun ?? 0 }; };
        const base = snap();
        M.handleMatch({ phase: 'warmup', id: 8001, ep: 'in06', left: 15000, scoreLimit: 1000, timeLimitMs: 0 });
        runHooks('playerKill', {}, 'bomb', 'unit');
        const warmup = snap();
        M.handleMatch({ phase: 'live', id: 8002, ep: 'in06', left: null, scoreLimit: 1000, timeLimitMs: 0 });
        runHooks('playerKill', {}, 'bomb', 'unit'); runHooks('playerKill', {}, 'bullet', 'unit'); runHooks('playerKill', {}, 'missile', 'ace');
        const live = snap();
        M.handleMatch({ phase: 'end', id: 8002, ep: 'in06', winner: null, reason: 'draw', score: [0, 0], stats: {}, left: 3000 });
        runHooks('playerKill', {}, 'bomb', 'unit');
        const end = snap();
        M.handleMatch({ phase: 'live', left: null, scoreLimit: 1000, timeLimitMs: 0 }); // back to what the server says
        return { base, warmup, live, end };
    });
    { const { base: b, warmup: w, live: l, end: e } = unitRes;
        check('unitKillsInMatch', JSON.stringify(w) === JSON.stringify(b) && l.unit === b.unit + 2 && l.bomb === b.bomb + 1 && l.gun === b.gun + 1 && l.ace === b.ace
            && JSON.stringify(e) === JSON.stringify(l), unitRes); }
    // The in-match level boost stops at level 3 in TDM (D-09: 1.5× damage, 110 max HP; levels keep counting), and a match
    // going live puts the pilot back at level 1 with full base ammo (Pitfall 5)
    const capRes = await A.evaluate(async () => {
        const { state } = await import('./src/state.js'), { addXP } = await import('./src/game/progression.js');
        const { RULES } = await import('./src/game/rules.js'), M = await import('./src/mp/match.js');
        const pick = () => ({ level: state.level, mult: state.playerDamageMultiplier, maxHP: state.maxHP, gunMax: state.gunMaxAmmo, gun: state.gunAmmo, missile: state.missileAmmo, bomb: state.bombAmmo });
        for (let i = 0; i < 20 && state.level < 6; i++) addXP(1000);
        const capped = { ...pick(), cap: RULES.levelCap };
        state.gunAmmo = 0; state.missileAmmo = 0; state.bombAmmo = 0;
        M.handleMatch({ phase: 'warmup', left: 1000, scoreLimit: 1000, timeLimitMs: 60000 });
        M.handleMatch({ phase: 'live', left: 60000, scoreLimit: 1000, timeLimitMs: 60000 });
        const reset = pick();
        M.handleMatch({ phase: 'live', left: null, scoreLimit: 1000, timeLimitMs: 0 }); // back to what the server says
        return { capped, reset };
    });
    { const { capped: c, reset: r } = capRes;
        check('tdmLevelCap', c.cap === 3 && c.level >= 6 && c.mult === 1.5 && c.maxHP === 110 && c.gunMax === 70
            && r.level === 1 && r.mult === 1 && r.maxHP === 100 && r.gunMax === 60 && r.gun === 60 && r.missile === 3 && r.bomb === 4, capRes); }
    // Hold Tab: the full-screen scoreboard, both teams with their pilots and bots; let go: it closes
    await A.keyboard.down('Tab');
    await until(A, () => document.getElementById('scoreboard')?.hidden === false, undefined, 5000);
    const sb = await A.evaluate(() => {
        const el = document.getElementById('scoreboard');
        const teams = [...el.querySelectorAll('section')].map(sec => [...sec.querySelectorAll('tbody tr')].map(tr => ({
            name: tr.cells[0].innerText.trim(), badge: tr.cells[0].querySelector('.sb-bot')?.innerText ?? null, k: +tr.cells[1].innerText, d: +tr.cells[2].innerText, you: tr.classList.contains('sb-you') })));
        // kills first, then fewer deaths, then the name (the badge is not part of the name)
        const plain = r => r.name.replace(/\s*BOT[\s★]*$/, '');
        const ordered = teams.every(rows => rows.every((r, i) => i === 0 || rows[i - 1].k > r.k || (rows[i - 1].k === r.k && (rows[i - 1].d < r.d || (rows[i - 1].d === r.d && plain(rows[i - 1]).localeCompare(plain(r)) <= 0)))));
        return { open: !el.hidden, teams: teams.length, rows: el.querySelectorAll('tbody tr').length, you: !!el.querySelector('.sb-you'), text: el.innerText.replace(/\s+/g, ' ').slice(0, 160), list: teams, ordered };
    });
    await A.keyboard.up('Tab');
    const closed = await until(A, () => document.getElementById('scoreboard')?.hidden === true, undefined, 5000);
    check('tdmTabScoreboard', sb.open && sb.teams === 2 && sb.rows >= 10 && sb.you && /first to 1000/i.test(sb.text) && closed, { ...sb, list: undefined });
    { // BOT badge + stars on every bot row, none on a player's; Blue (no players) has one ace, two average, two weak; one list per team by score
        const starCount = r => (r.badge?.match(/★/g) ?? []).length;
        const bots = sb.list.flat().filter(r => r.badge !== null), humans = sb.list.flat().filter(r => r.badge === null);
        const blue = (sb.list[1] ?? []).map(starCount).sort().join(''), red = (sb.list[0] ?? []).filter(r => r.badge !== null).map(starCount).sort().join('');
        check('tdmBotBadges', bots.length === 9 && bots.every(r => /^BOT ★{1,3}$/.test(r.badge) && r.name.includes('BOT')) && humans.length === 1 && humans.every(r => r.you && !/BOT/.test(r.name))
            && blue === '11223' && red === '1223' && sb.ordered, { blue, red, ordered: sb.ordered, rows: sb.list });
    }

    // Spawns are clear of other aircraft and the terrain: 10 s after the bots appeared none has gone down (opposing bots
    // first meet at the flag about 20 s in; they don't shoot yet, so a head-on pass there can end in a mid-air collision)
    await wait(Math.max(0, simStart + 10000 - Date.now()));
    const spawnDeaths = Object.entries(mp.debugRoom('tdm:probe').stats).filter(([k, v]) => k.startsWith('b:') && v.d > 0).map(([k]) => k);
    check('tdmBotsSurviveSpawning', spawnDeaths.length === 0, spawnDeaths);

    const B = await player('?mp=tdm&room=probe&name=Bravo&autostart&invulnerable', 'B', true);
    await until(B, async () => (await import('./src/mp/bots.js')).botStats().bots.filter(x => x.shown).length >= 8, undefined, 30000); // the server's bots have arrived
    await until(A, async () => (await import('./src/mp/bots.js')).botStats().roster.filter(e => e.team === 1).length === 4, undefined, 15000); // one Blue bot made room
    a = await stats(A);
    const b = await stats(B);
    const serverBlue = [...mp.debugRoom('tdm:probe').sim.bots.values()].filter(x => x.team === 1).length;
    check('tdmGuestJoinsOtherTeam', b.team === 1 && teamCount(a.bots.roster, 1) === 4 && teamCount(b.bots.roster, 1) === 4 && serverBlue === 4, { team: b.team, blue: teamCount(a.bots.roster, 1), serverBlue });
    const bravoWorld = await until(B, async () => (await import('./src/mp/worldManifest.js')).worldManifestState().ok, undefined, 30000);
    const bw = await B.evaluate(async () => (await import('./src/mp/worldManifest.js')).worldManifestState());
    check('worldHashMatches', bravoWorld && bw.ok && !bw.bad && !bw.uploaded && bw.h === mp.debugRoom('tdm:probe')?.world.hash && mp.stats().worldMismatches === 0, bw);
    // The keep-out is a CTF room's only (R1): this TDM room's map on seed 4242 is still the fixture's, bit for bit — the
    // generator drew the same numbers — and neither world switch moved from its single-player default on this page
    {
        const fixtureHash = manifestHash(JSON.parse(await readFile(new URL('./fixtures/manifest-tdm-4242.json', import.meta.url), 'utf8')));
        const rules = await A.evaluate(async () => { const { RULES } = await import('./src/game/rules.js'); return { keepOut: RULES.keepOut.length, hostileFire: RULES.hostileFire }; });
        check('tdmWorldUnchangedByKeepOut', mp.debugRoom('tdm:probe')?.world.hash === fixtureHash && rules.keepOut === 0 && rules.hostileFire === true,
            { room: mp.debugRoom('tdm:probe')?.world.hash, fixture: fixtureHash, rules });
    }
    // a bot that has just gone down is out of the list until it is back a few seconds later: look when all eight are up
    await until(B, async () => (await import('./src/mp/bots.js')).botStats().bots.length >= 8, undefined, 20000);
    const guest = (await stats(B)).bots;
    check('tdmGuestSeesBots', guest.bots.length >= 8 && guest.bots.every(x => x.proxy === (x.team !== b.team)) && !guest.hosting, guest.bots);
    // D-15: the bots' bullets are the server's; every browser draws them from SNAP.sh as tracers (not from the firing flag)
    const drew = await until(A, async () => (await import('./src/mp/bots.js')).botStats().shotsDrawn > 0, undefined, 60000);
    const fx = await A.evaluate(async () => { const s = (await import('./src/mp/bots.js')).botStats(); return { shotsDrawn: s.shotsDrawn, tracers: s.tracers, firingFlag: s.bots.some(x => x.firing) }; });
    const fired = [...mp.debugRoom('tdm:probe').sim.bots.values()].reduce((n, x) => n + x.shots, 0);
    check('tdmBotTracersFromServer', drew && fired > 0 && !fx.firingFlag, { fired, ...fx });

    // Pilot identity (PROF-04, D-04, D-07): Alpha imports a rank-20 career in Gold Leaf with the skull, a gold trail and a title
    // and rejoins (a reload, as after a Hangar change); Bravo's view of Alpha wears that paint and decal with Alpha's team band,
    // and the name tag carries rank 20 and the catalog title. Painting after worldReady keeps every map hash equal
    {
        await A.evaluate(async () => {
            const C = await import('./src/career/career.js'), S = await import('./src/career/save.js'), { RANKS } = await import('./src/career/catalog.js');
            const look = { paint: 'gold_leaf', decal: 'skull', title: 'living_legend', trail: 'gold' };
            C.applyImport(S.decodeCode(S.exportCode({ ...C.careerView(), xp: RANKS[19].xp, cosmetics: look })).record);
        });
        await A.reload({ waitUntil: 'load' });
        await until(A, async () => (await import('./src/net/net.js')).net.status === 'online' && (await import('./src/entities/registry.js')).groundUnits.some(u => u.userData.netId));
        a = await stats(A);
        const seen = await until(B, async id => (await import('./src/mp/remotePlanes.js'))._remoteDebug().some(v => v.id === id && v.paint === 'gold_leaf'), a.id, 30000);
        const view = await B.evaluate(async id => (await import('./src/mp/remotePlanes.js'))._remoteDebug().find(v => v.id === id) ?? null, a.id);
        const aWorld = await until(A, async () => (await import('./src/mp/worldManifest.js')).worldManifestState().ok, undefined, 30000);
        check('tdmPeerCosmetics', seen && a.team === 0 && view?.paint === 'gold_leaf' && view.decal === 'skull' && view.trail === 'gold' && view.band === TEAMS[a.team].color
            && view.rank === 20 && view.title === 'living_legend' && view.tagTitle === 'Living Legend' && view.decalMesh && view.bandMesh
            && aWorld && mp.stats().worldMismatches === 0, { seen, team: a.team, view, aWorld, mismatches: mp.stats().worldMismatches });
        // Alpha's gold trail follows its plane on Bravo's screen; the insignia sits before Alpha's name on Bravo's roster chip,
        // Tab scoreboard and results rows (bots: none)
        const trailed = await until(B, async id => (await import('./src/mp/remotePlanes.js'))._remoteDebug().some(v => v.id === id && v.trailShown && v.trailPoints > 10), a.id, 15000);
        const ui = await B.evaluate(async id => {
            const S = await import('./src/mp/scoreboard.js'), M = await import('./src/mp/match.js'), { net } = await import('./src/net/net.js');
            const rows = S.scoreboardRows();
            const chip = [...document.querySelectorAll('#net-status .net-pilot')].filter(el => el.querySelector('img.mp-ins')).map(el => ({ text: el.textContent, alt: el.querySelector('img.mp-ins').alt }));
            M.showMatchEnd({ winner: 0, reason: 'score', score: [1, 0], left: 3000,
                stats: { [`p${id}`]: { k: 3, d: 0, team: 0 }, [`p${net.id}`]: { k: 1, d: 1, team: 1 }, 'b:Botty': { k: 2, d: 0, team: 1 } } });
            const results = [...document.querySelectorAll('#match-end .me-best li')].map(li => ({ text: li.textContent.slice(0, 40), alt: li.querySelector('img.mp-ins')?.alt ?? null }));
            M.hideMatchEnd();
            return { peerRank: rows.find(r => r.key === `p${id}`)?.rank, youRank: rows.find(r => r.you)?.rank, botRanks: [...new Set(rows.filter(r => r.bot).map(r => r.rank))], chip, results };
        }, a.id);
        const resRow = name => ui.results.find(r => r.text.includes(name));
        check('peerInsigniaEverywhere', trailed && ui.peerRank === 20 && ui.youRank === 1 && ui.botRanks.join() === '0'
            && ui.chip.some(c => c.text.startsWith('Alpha') && c.alt === 'Rank 20') && ui.chip.some(c => c.text.startsWith('Bravo') && c.alt === 'Rank 1') && ui.chip.length === 2
            && resRow('Alpha')?.alt === 'Rank 20' && resRow('Bravo')?.alt === 'Rank 1' && resRow('Botty')?.alt === null, { trailed, ...ui });
        // The results list every human pilot present (MATCH-03, MATCH-04, D-12): Alpha is 7th by kills behind six bots and
        // Bravo has only objective XP and no stats row; both get a row with the XP total and medal chips. Bots stay in the
        // best-by-kills top 5, and a hostile key draws nothing (names and keys never go through HTML)
        const every = await B.evaluate(async id => {
            const M = await import('./src/mp/match.js'), { net } = await import('./src/net/net.js');
            const own = `p${net.id}`, hostile = 'p1<img src=x onerror="window.__resultsXss=1">';
            const stats = { [`p${id}`]: { k: 1, d: 3, team: 0 } };
            for (let i = 1; i <= 6; i++) stats[`b:Gunner${i}`] = { k: 10 - i, d: 0, team: i % 2 };
            M.showMatchEnd({ winner: 1, reason: 'score', score: [3, 30], left: 3000, stats,
                xp: { [`p${id}`]: { kills: 100, objectives: 0, medals: 100, win: 0, total: 200 }, [own]: { kills: 0, objectives: 120, medals: 0, win: 120, total: 240 },
                    [hostile]: { kills: 999, objectives: 0, medals: 0, win: 0, total: 999 } },
                medals: { [`p${id}`]: [['first_blood', 1], ['double_kill', 2]] } });
            await new Promise(r => setTimeout(r, 300)); // a hostile img would have fired its onerror by now
            const end = document.getElementById('match-end');
            const pilots = [...end.querySelectorAll('.me-pilots li')].map(li => ({ key: li.dataset.key, text: li.textContent, alt: li.querySelector('img.mp-ins')?.alt ?? null,
                chips: [...li.querySelectorAll('.me-medal')].map(c => c.textContent) }));
            const best = [...end.querySelectorAll('.me-best li')].map(li => li.textContent);
            const out = { own, pilots, best, stray: end.querySelectorAll('img:not(.mp-ins)').length, has999: end.textContent.includes('999'), xss: window.__resultsXss ?? null };
            M.hideMatchEnd();
            return out;
        }, a.id);
        { const [p0, p1] = every.pilots;
            check('resultsListEveryPilot', every.pilots.length === 2 && p0?.key === every.own && p1?.key === `p${a.id}`
                && p0.text.includes('Bravo (you)') && p0.text.includes('0K / 0D') && p0.text.includes('240 XP') && p0.alt === 'Rank 1' && p0.chips.length === 0
                && p1.text.includes('Alpha') && p1.text.includes('1K / 3D') && p1.text.includes('200 XP') && p1.alt === 'Rank 20' && p1.chips.join('|') === 'First Blood|Double Kill ×2'
                && every.best.length === 5 && !every.best.some(t => t.includes('Alpha')) && every.stray === 0 && !every.has999 && every.xss === null, every); }
        // A full room's results fit the screen (T-03-32): 10 humans with three medals each, the pilot's own itemised block and
        // rank line and the best-by-kills list stay inside the 900×600 viewport, countdown included
        const fit = await B.evaluate(async id => {
            const M = await import('./src/mp/match.js'), C = await import('./src/career/career.js'), { net } = await import('./src/net/net.js');
            const own = `p${net.id}`, keys = [`p${id}`, own, ...Array.from({ length: 8 }, (_, i) => `p${9001 + i}`)];
            const xp = {}, medals = {}, stats = { [`p${id}`]: { k: 4, d: 2, team: 0 }, [own]: { k: 2, d: 3, team: 1 } };
            keys.forEach((k, i) => { xp[k] = { kills: 100 + i, objectives: 120, medals: 250, win: 120, total: 590 + 10 * i }; medals[k] = [['first_blood', 1], ['double_kill', 2], ['killing_spree', 1]]; });
            for (let i = 1; i <= 6; i++) stats[`b:Gunner${i}`] = { k: 10 - i, d: i, team: i % 2 };
            const payload = { winner: 1, reason: 'score', score: [21, 30], left: 3000, stats, xp, medals };
            M.showMatchEnd(payload, { line: payload.xp[own], careerXp: 360, rank: C.careerRank() });
            const end = document.getElementById('match-end'), box = end.getBoundingClientRect(), next = end.querySelector('.me-next').getBoundingClientRect();
            const out = { rows: end.querySelectorAll('.me-pilots li').length, many: !!end.querySelector('.me-pilots.me-many'), own: !!end.querySelector('.me-xp'),
                box: { top: box.top, left: box.left, right: box.right, bottom: box.bottom }, next: next.bottom, w: innerWidth, h: innerHeight };
            M.hideMatchEnd();
            return out;
        }, a.id);
        check('resultsFitTenPilots', fit.rows === 10 && fit.many && fit.own && fit.box.top >= 0 && fit.box.left >= 0 && fit.box.right <= fit.w && fit.box.bottom <= fit.h
            && fit.next <= fit.h, fit);
        // A look saved in the Hangar while online reaches the room by rejoining it (a reload with autostart under the same name)
        const rejoined = A.waitForNavigation({ waitUntil: 'load', timeout: 120000 }); // poll only the loaded page (its modules need three.js first)
        await A.evaluate(async () => {
            const C = await import('./src/career/career.js'), { runHooks } = await import('./src/game/hooks.js');
            window.__beforeRejoin = true;
            C.setCosmetics({ paint: 'crimson' }); C.flush();
            runHooks('cosmeticsChanged', C.careerView().cosmetics);
        });
        await rejoined;
        await until(A, async () => !window.__beforeRejoin && (await import('./src/net/net.js')).net.status === 'online' && (await import('./src/entities/registry.js')).groundUnits.some(u => u.userData.netId), undefined, 120000);
        a = await stats(A);
        const url = new URL(A.url());
        const repainted = await until(B, async id => (await import('./src/mp/remotePlanes.js'))._remoteDebug().some(v => v.id === id && v.paint === 'crimson'), a.id, 30000);
        check('hangarChangeRejoins', repainted && url.searchParams.get('name') === 'Alpha' && url.searchParams.has('autostart') && url.searchParams.get('room') === 'probe' && a.team === 0,
            { repainted, url: url.search, team: a.team });
        // The nemesis in multiplayer (PROF-05, D-13, D-14): three downs by the same enemy bot make it Alpha's nemesis (a player
        // killer or a collision is never tallied); with it in the enemy roster the radio calls it out once a match, its name tag
        // gets a red skull, and shooting it down adds NEMESIS_BONUS_XP × 1.5 to the career
        await until(A, async () => { const { net } = await import('./src/net/net.js'); return (await import('./src/mp/bots.js')).botStats().bots.some(x => x.shown && x.team !== net.team); }, undefined, 30000);
        const nem = await A.evaluate(async otherId => {
            const { net } = await import('./src/net/net.js'), L = await import('./src/mp/careerLink.js'), C = await import('./src/career/career.js'), Bt = await import('./src/mp/bots.js');
            const enemy = Bt.botStats().bots.find(x => x.shown && x.team !== net.team), X = enemy.name;
            const friend = Bt.botStats().bots.find(x => x.team === net.team)?.name ?? null;
            const tally = () => C.careerView().nemesis.tally;
            let said = 0;
            new MutationObserver(r => { said += r.length; }).observe(document.querySelector('#quest-comms .qc-name'), { childList: true, characterData: true, subtree: true });
            for (let i = 0; i < 3; i++) L.handleCareerDown({ id: net.id, by: null, bot: X });
            L.handleCareerDown({ id: net.id, by: otherId, bot: null }); // a player: never a nemesis
            L.handleCareerDown({ id: net.id, by: null, bot: 'Ram Bot', col: true }); // a collision
            L.handleCareerDown({ id: otherId, by: null, bot: X }); // someone else went down
            const afterDowns = { n: tally()[X]?.n ?? 0, keys: Object.keys(tally()), nemesis: C.nemesis()?.callsign };
            L.checkNemesisRoster(Bt.botRoster());
            for (let t = 0; t < 50 && !document.querySelector('#quest-comms .qc-text').textContent.endsWith('in the air!'); t++) await new Promise(r => setTimeout(r, 100));
            const comms = { hidden: document.getElementById('quest-comms').hidden, name: document.querySelector('#quest-comms .qc-name').textContent, text: document.querySelector('#quest-comms .qc-text').textContent };
            const saidOnce = said;
            L.checkNemesisRoster(Bt.botRoster()); // the same match: no second callout
            await new Promise(r => setTimeout(r, 300));
            const tags = Bt.botStats().bots.map(x => ({ name: x.name, team: x.team, nemesis: x.label.nemesis }));
            const xp0 = C.careerView().xp;
            L.handleNemesisDown({ by: otherId, name: X, bot: enemy.id }); // someone else's kill: no bonus
            L.handleNemesisDown({ by: net.id, name: X, bot: enemy.id });
            const gained = C.careerView().xp - xp0;
            // WR-03: once per match, and never in the warmup or the results; the next live match pays again
            const M = await import('./src/mp/match.js'), xpNow = () => C.careerView().xp;
            const x1 = xpNow();
            L.handleNemesisDown({ by: net.id, name: X, bot: enemy.id });
            const again = xpNow() - x1;
            M.handleMatch({ phase: 'warmup', id: 7001, ep: 'probe', left: 15000, scoreLimit: 1000, timeLimitMs: 0 });
            L.handleNemesisDown({ by: net.id, name: X, bot: enemy.id });
            const warmup = xpNow() - x1;
            M.handleMatch({ phase: 'live', id: 7002, ep: 'probe', left: null, scoreLimit: 1000, timeLimitMs: 0 });
            L.handleNemesisDown({ by: net.id, name: X, bot: enemy.id });
            const nextMatch = xpNow() - x1;
            M.handleMatch({ phase: 'live', left: null, scoreLimit: 1000, timeLimitMs: 0 }); // back to what the server says
            return { X, friend, afterDowns, comms, saidOnce, saidTwice: said, tags, gained, again, warmup, nextMatch };
        }, b.id);
        const xTag = nem.tags.filter(t => t.name === nem.X);
        check('mpNemesis', nem.afterDowns.n === 3 && nem.afterDowns.keys.length === 1 && nem.afterDowns.nemesis === nem.X
            && !nem.comms.hidden && nem.comms.name === 'COMMAND' && nem.comms.text === `Your nemesis ${nem.X} is in the air!` && nem.saidOnce > 0 && nem.saidTwice === nem.saidOnce
            && xTag.length >= 1 && xTag.every(t => t.nemesis === true) && nem.tags.filter(t => t.name !== nem.X).every(t => t.nemesis === false) && nem.gained === 375
            && nem.again === 0 && nem.warmup === 0 && nem.nextMatch === 375, nem);
        await A.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('vibepilot_career')) localStorage.removeItem(k); });
    }

    // Bring a server bot (as if it had flown there) in front of a player's accepted position on the server
    const room = () => mp.debugRoom('tdm:probe');
    const parkNear = (playerId, team, dx, dz) => {
        const c = room().players.get(playerId), bot = [...room().sim.bots.values()].find(x => x.team === team && x.alive);
        if (!c || !bot) return null;
        bot.ace.group.position.set(c.p[0] + dx, c.p[1], c.p[2] + dz); bot.history.length = 0;
        return bot.id;
    };
    /** In Bravo's page: a missile launched at bot `id` (FIRE, as weapons.js reports one), then a lethal missile hit on it —
     * the server takes a missile hit only from a shooter that fired one (WR-03). */
    const missileKill = id => B.evaluate(async bid => {
        const { airUnits } = await import('./src/entities/registry.js'), { beginHits } = await import('./src/combat/hits.js');
        const { runHooks } = await import('./src/game/hooks.js'), { plane } = await import('./src/player/plane.js');
        const u = airUnits.find(x => x.id === `bot-${bid}` && x.hp > 0);
        if (!u) return;
        const d = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.quaternion);
        runHooks('playerFired', 'missile', { origins: [plane.position.clone(), plane.position.clone()], d, target: u });
        const hits = beginHits('missile'); hits.damage(u, 999); hits.finish();
    }, id);
    // Bravo shoots down a Red bot: the hit goes through the server, Blue scores, Bravo gets the kill and the XP
    // (the bots shoot each other too, so the team score may move on its own: Bravo's own kill is what counts here)
    const xp0 = await B.evaluate(async () => { const { state } = await import('./src/state.js'); return state.xp + state.level * 1000; });
    const kills = () => room().stats[`p${b.id}`]?.k ?? 0;
    let shotId = null;
    for (let tries = 0; tries < 3 && kills() < 1; tries++) {
        shotId = parkNear(b.id, 0, 0, 120);
        await wait(700); // Bravo draws it there (and the server's pose history has it there)
        await missileKill(shotId);
        await until(B, async () => { const { net } = await import('./src/net/net.js'); return (net.stats[`p${net.id}`]?.k ?? 0) >= 1; }, undefined, 5000);
    }
    const after = await stats(B);
    const gained = await B.evaluate(async x => { const { state } = await import('./src/state.js'); return state.xp + state.level * 1000 - x; }, xp0);
    const shotName = room().sim.bots.get(shotId)?.name; // the server's own record of that bot: one death (it may be back up already)
    check('tdmBotKillScores', after.score[1] >= 1 && after.kd[`p${after.id}`]?.k === 1 && gained > 0 && room().stats[`b:${shotName}`]?.d >= 1, { score: after.score, kd: after.kd[`p${after.id}`], gained, shotId, shotName });

    // Ramming a bot is a collision (BOT-10): both go down on the server (WR-02), a kill and a death each; Bravo's feed
    // marks it with COLLISION_MARK, and Bravo is back after the respawn. Bravo's page goes down on the server's DOWN alone:
    // the test calls only the proxy's ram (no local crash), and the page is &invulnerable
    await B.evaluate(async () => { const { onHook } = await import('./src/game/hooks.js'); window.__downs = 0; onHook('playerDown', () => { window.__downs++; }); });
    // Every kill-feed line as it is added (text, BOT badges, stars): the checks read this log, not the live lines, which are
    // removed NOTIF_DURATION_MS (8.5 s) later — reading the DOM raced that removal (the old tdmKillFeedBotBadge flake)
    await B.evaluate(() => {
        window.__feedLog = [];
        new MutationObserver(records => { for (const r of records) for (const el of r.addedNodes) {
            if (el.nodeType === 1 && el.classList.contains('kill-notif')) {
                window.__feedLog.push({ text: el.textContent, bots: [...el.querySelectorAll('.feed-bot')].map(x => x.textContent), stars: [...el.querySelectorAll('.feed-stars')].map(x => x.textContent) });
            }
        } }).observe(document.body, { childList: true });
    });
    const deaths = () => room().stats[`p${b.id}`]?.d ?? 0, d0 = deaths();
    const botKills = id => room().stats[`b:${room().sim.bots.get(id)?.name}`]?.k ?? 0;
    let ram = null, rammed = false, ramName = null, ramStars = 0, botK0 = 0;
    for (let tries = 0; tries < 3 && !rammed; tries++) {
        ram = parkNear(b.id, 0, 0, 12);
        ramName = room().sim.bots.get(ram)?.name; ramStars = BOT_STARS[room().sim.bots.get(ram)?.tierName] ?? 0; botK0 = botKills(ram);
        await B.evaluate(async id => { const { airUnits } = await import('./src/entities/registry.js'); airUnits.find(x => x.id === `bot-${id}`)?.proxy.ram(); }, ram);
        rammed = await untilHere(() => room().sim.bots.get(ram)?.alive === false, 3000);
    }
    const rammerDown = deaths() === d0 + 1, botKill = botKills(ram) === botK0 + 1;
    const pageDown = await until(B, async () => (await import('./src/state.js')).state._playerDown === true || window.__downs > 0, undefined, 2500);
    const feedShown = await until(B, async name => {
        const { COLLISION_MARK } = await import('./src/mp/bots.js');
        const lines = window.__feedLog.map(l => l.text).filter(t => t.includes(COLLISION_MARK) && t.includes(name));
        return lines.some(t => /You rammed/.test(t)) && lines.some(t => /Collided with/.test(t)); // BOT_DOWN (our kill) and DOWN (our death)
    }, ramName, 8000);
    // BOT-05: both feed lines naming the rammed bot carry one grey BOT badge and its tier's stars after its callsign (read
    // from window.__feedLog, so the lines' removal after 8.5 s can't race the check)
    const badged = await until(B, async ({ name, stars }) => {
        const { COLLISION_MARK } = await import('./src/mp/bots.js');
        const starText = '★'.repeat(stars);
        const ok = l => l.bots.length === 1 && l.bots[0] === 'BOT' && l.stars.length === 1 && l.stars[0] === starText && l.text.includes(`${name} BOT ${starText}`);
        const lines = window.__feedLog.filter(l => l.text.includes(COLLISION_MARK) && l.text.includes(name));
        return ['You rammed', 'Collided with'].every(kind => lines.some(l => l.text.includes(kind) && ok(l))); // BOT_DOWN (bots.js) and DOWN (index.js)
    }, { name: ramName, stars: ramStars }, 8000);
    const lines = await B.evaluate(name => window.__feedLog.filter(l => l.text.includes(name)), ramName);
    const respawned = await untilHere(() => room().players.get(b.id)?.alive, 8000);
    await wait(1000); // Bravo's page has taken its SPAWN (its shots are checked against the new position)
    const backUp = await B.evaluate(async () => (await import('./src/state.js')).state._playerDown === false);
    check('tdmRamDownsBot', !!ram && rammed && kills() === 2 && rammerDown && botKill && pageDown && feedShown && respawned && backUp,
        { ram, rammed, kills: kills(), rammerDown, botKill, pageDown, feedShown, respawned, backUp }); // a kill and a death each
    check('tdmKillFeedBotBadge', ramStars > 0 && badged, { ramName, ramStars, lines });

    // BOT-10: Bravo flying into Alpha's plane sends the ram claim (HIT ram) to the server, which checks it (tests/mp-server.mjs
    // covers acceptance; the two planes are far apart here, so this one is refused — this checks the browser's wiring)
    {
        const sock = room().players.get(b.id)?.ws, claims = [];
        const listen = raw => { try { const m = JSON.parse(raw); if (m.t === MSG.HIT && m.ram === true) claims.push(m); } catch { /* not JSON */ } };
        sock?.on('message', listen);
        const proxied = await B.evaluate(async id => { const { airUnits } = await import('./src/entities/registry.js'); const u = airUnits.find(x => x.id === `peer-${id}`); u?.proxy.ram?.(); return !!u; }, a.id);
        const sent = await untilHere(() => claims.length > 0, 3000);
        sock?.off('message', listen);
        check('tdmPvpRamClaimSent', proxied && sent && claims[0]?.target === a.id && room().players.get(a.id)?.alive, { proxied, claims });
    }

    // D-14: Bravo's missiles locked on an enemy bot tell the server (FIRE tb); it keeps ghosts of them for that bot's brain
    const target = [...room().sim.bots.values()].find(x => x.team === 0 && x.alive)?.id;
    await B.evaluate(async id => {
        const { runHooks } = await import('./src/game/hooks.js'), { airUnits } = await import('./src/entities/registry.js'), { plane } = await import('./src/player/plane.js');
        const d = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.quaternion);
        runHooks('playerFired', 'missile', { origins: [plane.position.clone(), plane.position.clone()], d, target: airUnits.find(x => x.id === `bot-${id}`) });
    }, target);
    const ghosted = await untilHere(() => room().sim.combat.ghosts.some(g => g.shooter === b.id && g.bot === target), 3000);
    check('tdmMissileGhostOnServer', !!target && ghosted, { target, ghosts: room().sim.combat.ghosts.map(g => [g.shooter, g.bot]) });

    // BOT-08: a server bot's bomb on an enemy-base unit (the sim's unitHit and dropBomb seams, as its brain calls them) —
    // the server applies it, Bravo's copy of the unit takes the server's hp and Bravo draws the falling bomb (SNAP.fx)
    {
        const w = room().world, farmer = [...room().sim.bots.values()].find(x => x.alive);
        const unit = w.units.find(u => u.hostile && !u.air && u.hp > 30 && w.canDamage(u.n, 'bomb'));
        const hp0 = unit?.hp, drops0 = (await stats(B)).bots.dropsDrawn;
        if (farmer && unit) {
            room().sim.adapter.dropBomb(farmer.ace, 'bomb', unit.position.clone().setY(unit.position.y + 150), unit.position.clone().set(0.5, 0, 0));
            room().sim.adapter.unitHit(farmer.ace, { id: unit.n }, 15, 'bomb');
        }
        let seen = null;
        for (const end = Date.now() + 8000; unit && Date.now() < end; await wait(300)) {
            seen = await B.evaluate(async n => {
                const { groundUnits } = await import('./src/entities/registry.js'), { botStats } = await import('./src/mp/bots.js');
                return { hp: groundUnits.find(g => g.userData.netId === n)?.userData.hp ?? null, drops: botStats().dropsDrawn };
            }, unit.n);
            if (seen.hp !== null && Math.abs(seen.hp - unit.hp) < 0.01 && seen.drops > drops0) break; // the server's hp now (other bots may farm it too)
        }
        check('tdmBotFarmSeen', !!farmer && !!unit && unit.hp < hp0 && seen && Math.abs(seen.hp - unit.hp) < 0.01 && seen.drops > drops0,
            { unit: unit?.n, hp0, server: unit?.hp, seen, drops0 });
    }

    // BOT-01: the host (Alpha, first in the room) leaves; the bots fly on, a bot takes Alpha's place and Bravo still scores
    await A.context().close();
    await untilHere(() => room().players.size === 1 && room().sim.bots.size === 9, 10000);
    const seen0 = await B.evaluate(async () => (await import('./src/mp/bots.js')).botStats().bots.filter(x => x.shown).map(x => [x.id, x.p]));
    await wait(2000);
    const seen1 = await B.evaluate(async () => (await import('./src/mp/bots.js')).botStats().bots.filter(x => x.shown).map(x => [x.id, x.p]));
    const movedOnB = seen1.filter(([id, p]) => { const q = seen0.find(e => e[0] === id)?.[1]; return q && Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 20; }).length;
    const blue0 = room().score[1], k0 = kills();
    for (let tries = 0; tries < 3 && kills() === k0; tries++) {
        const id = parkNear(b.id, 0, 0, 120);
        await wait(700);
        await missileKill(id);
        await until(B, async n => { const { net } = await import('./src/net/net.js'); return (net.stats[`p${net.id}`]?.k ?? 0) > n; }, k0, 5000);
    }
    const left = await stats(B);
    check('botsSurviveHostLeave', room().players.size === 1 && room().sim.bots.size === 9 && teamCount([...room().sim.bots.values()], 0) === 5 && seen0.length >= 5 && movedOnB >= seen0.length - 2
        && left.score[1] > blue0 && left.kd[`p${left.id}`]?.k > k0 && teamCount(left.bots.roster, 0) === 5, { bots: room().sim.bots.size, seen: seen0.length, movedOnB, blue0, k0, score: left.score });
    await B.context().close();

    // --- A join whose first frames come late (CR-01): the world is built before any network message is handled -------
    // A phone or a busy machine: the page's first animation frames wait (the world is built in the second one) while the
    // socket is ready. A page that handled WELCOME, the bot roster and SNAPs first drew bot models from the seeded stream
    // and replayed co-op damage into a half-made world: another map than the room's, and the server said so (WORLD_BAD).
    // Here a page joins a TDM room on a fixed seed, the server's bots flying, with its first four frames held 600 ms each.
    {
        const K = await player('?mp=tdm&room=late&name=Keeper&seed=4242&autostart&invulnerable', 'K', false);
        const flying = await untilHere(() => mp.debugRoom('tdm:late')?.world.ready && mp.debugRoom('tdm:late')?.sim?.bots.size === 9, 60000);
        const before = { counted: mp.stats().worldMismatches, logged: mismatchLog.length };
        const ctx = await browser.newContext({ viewport: { width: 900, height: 600 } });
        const J = await ctx.newPage();
        J.setDefaultTimeout(120000);
        J.on('pageerror', e => errors.push(`J: ${e.message}`));
        await J.addInitScript(holdMs => {
            const T = window.__late = { held: 0, early: [], worldBuilt: false };
            const raf = window.requestAnimationFrame.bind(window);
            window.requestAnimationFrame = cb => (T.held < 4 ? (T.held++, setTimeout(() => raf(cb), holdMs)) : raf(cb));
            // every message the socket delivers before the world exists (this listener is added before the game's own)
            const WS = window.WebSocket;
            window.WebSocket = class extends WS {
                constructor(...args) {
                    super(...args);
                    this.addEventListener('message', e => {
                        if (T.worldBuilt) return;
                        try { T.early.push(JSON.parse(e.data).t); } catch { T.early.push('?'); }
                    });
                }
            };
            // the world exists: the worldReady hook enables the Hangar button (game/session.js)
            const watch = new MutationObserver(() => {
                const b = document.querySelector('[data-action="hangar"]');
                if (b && !b.disabled) { T.worldBuilt = true; watch.disconnect(); }
            });
            watch.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
        }, 600);
        await J.goto(`http://127.0.0.1:${PORT}/?mp=tdm&room=late&name=Late&seed=4242&autostart&invulnerable`, { timeout: 120000 });
        await J.evaluate(async () => { window.__worldState = (await import('./src/mp/worldManifest.js')).worldManifestState; });
        // the server's verdict on this page's map, either way (a synchronous predicate: no fixed sleep)
        const judged = await J.waitForFunction(() => { const s = window.__worldState(); return s.ok || s.bad; }, undefined, { timeout: 120000 }).then(() => true, () => false);
        const late = await J.evaluate(() => ({ ...window.__worldState(), held: window.__late.held, worldBuilt: window.__late.worldBuilt, early: window.__late.early }));
        const roomHash = mp.debugRoom('tdm:late')?.world.hash, counted = mp.stats().worldMismatches - before.counted, logged = mismatchLog.slice(before.logged);
        check('lateFramesJoinKeepsWorld', flying && judged && late.held === 4 && late.worldBuilt && late.early.length === 0 && late.ok && !late.bad && !!roomHash && late.h === roomHash
            && counted === 0 && logged.length === 0, { flying, judged, held: late.held, early: late.early.length, kinds: [...new Set(late.early)], ok: late.ok, bad: late.bad, h: late.h, roomHash, counted, logged: logged.length });
        await ctx.close();
        await K.context().close();
    }

    // --- History (WR-01): a rename or a room change from a guarded flight replaces the page's entry, it adds none ---------
    // While flying, the back guard (ui/phoneGuard.js) keeps one extra entry on top of the page's own. Rejoining under a new
    // look or callsign and joining another room from the pause menu go through offBackGuard + location.replace, so history
    // never grows (a location.assign from the guard entry adds a page: the trail the single-player side already avoids).
    {
        const H = await player('?mp=tdm&room=hist&name=Hist&seed=4242&autostart&invulnerable', 'H', false);
        const read = () => H.evaluate(() => ({ length: history.length, guard: history.state?.vpFlight ?? null, search: location.search }));
        const online = () => until(H, async () => !window.__beforeNav && (await import('./src/net/net.js')).net.status === 'online', undefined, 120000);
        await H.keyboard.press('ArrowUp'); // the first real input of an ?autostart flight: the guard entry goes on
        const flying = await read();
        await H.evaluate(async () => { // a paint saved in the Hangar: the rejoin
            const { runHooks } = await import('./src/game/hooks.js');
            window.__beforeNav = true;
            runHooks('cosmeticsChanged', {});
        });
        const rejoinedOnline = await online();
        const rejoined = await read();
        await H.keyboard.press('ArrowUp');
        const flying2 = await read();
        // "Rooms" from the pause menu, then another room: the picker's join link
        await H.evaluate(async () => { window.__beforeNav = true; (await import('./src/game/session.js')).goToMainMenu(); });
        await H.waitForSelector('#mp-rooms .mp-room:not(:disabled)');
        await H.click('#mp-rooms .mp-room:not(:disabled)');
        const joinedOther = await H.waitForURL(/room=(?!hist)/, { timeout: 120000 }).then(() => true, () => false);
        const moved = await online();
        const roomChanged = await read();
        check('mpNavigationKeepsHistory', flying.guard === 1 && rejoinedOnline && rejoined.length === flying.length && rejoined.guard === null && rejoined.search.includes('autostart')
            && flying2.guard === 1 && flying2.length === flying.length && joinedOther && moved && roomChanged.length === flying.length && roomChanged.guard === null && !roomChanged.search.includes('room=hist'),
            { flying, rejoinedOnline, rejoined, flying2, joinedOther, moved, roomChanged });
        await H.context().close();
    }

    // --- Capture the flag: both team flags stand where the server has them; the carried flag rides with its carrier ------
    // One pilot a side (ts=1), so no bot can touch a flag: Carrier (Red) opens the room, Defender (Blue) joins it
    {
        const room = () => mp.debugRoom('ctf:flags');
        const C = await player('?mp=ctf&room=flags&name=Carrier&seed=4242&ts=1&mh=2&autostart&invulnerable', 'C', false);
        const simUp = await untilHere(() => room()?.world.ready && !!room()?.sim);
        const builtC = await until(C, async () => (await import('./src/mp/ctf.js'))._ctfDebug().built, undefined, 30000);
        const view = page => page.evaluate(async () => {
            const { _ctfDebug } = await import('./src/mp/ctf.js'), { obstacles } = await import('./src/entities/registry.js'), { net } = await import('./src/net/net.js');
            const { plane } = await import('./src/player/plane.js');
            const masts = obstacles.filter(o => o.userData.type === 'stalagmite' && o.userData.coneBase?.x === 0 && Math.abs(Math.abs(o.userData.coneBase.z) - 650) < 0.01)
                .map(o => ({ z: o.userData.coneBase.z, base: o.userData.coneBase.y, top: o.userData.coneApex.y, boxZ: (o.userData.boundingBox.min.z + o.userData.boundingBox.max.z) / 2 }));
            return { ..._ctfDebug(), masts, id: net.id, team: net.team, score: net.score, plane: plane.position.toArray(), notes: window.__notes ?? [],
                board: document.querySelector('#net-status .net-score')?.textContent ?? '' };
        });
        /** Record every notification the page shows from now on (they leave the page after a few seconds). */
        const watchNotes = page => page.evaluate(() => {
            window.__notes = [];
            new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains('kill-notif')) window.__notes.push(n.textContent); }).observe(document.body, { childList: true });
        });
        const c0 = await view(C), srvPoles = room().flags.flags.map(f => f.pole);
        check('ctfFlagsBuilt', simUp && builtC && c0.team === 0 && c0.masts.length === 2 && c0.masts.some(m => m.z === -650) && c0.masts.some(m => m.z === 650)
            && c0.masts.every(m => Math.abs(m.boxZ - m.z) < 2 && m.top - m.base === 116) && c0.poles.length === 2 && c0.poles.every((q, t) => q.z === srvPoles[t].z && Math.abs(q.base - srvPoles[t].base) <= 0.06)
            && c0.flags?.length === 2 && c0.flags.every(f => f.state === 'home') && c0.bigVisible.every(Boolean) && !c0.carriedVisible.some(Boolean),
            { simUp, builtC, masts: c0.masts, poles: c0.poles, server: srvPoles, flags: c0.flags });

        const D = await player('?mp=ctf&room=flags&name=Defender&autostart&invulnerable', 'D', true);
        const builtD = await until(D, async () => (await import('./src/mp/ctf.js'))._ctfDebug().built, undefined, 30000);
        await untilHere(() => room().sim.bots.size === 0, 10000);            // the one bot made room for Defender
        if (room().flags.flags.some(f => f.state !== 'home')) room().flags.reset(); // whatever that bot did before it left: both flags home
        await watchNotes(C); await watchNotes(D);
        /**
         * Carrier's plane held at `p` until `done()`: a jump that far is never an accepted report, so the server's accepted
         * pose is put there first, then the page's plane — its own STATE reports from there are what the flag engine reads.
         */
        const holdAt = async (page, id, p, done, timeout = 30000) => {
            for (const end = Date.now() + timeout; Date.now() < end && !done(); await wait(120)) {
                const sc = room().players.get(id);
                if (sc) Object.assign(sc, { p: [...p], at: Date.now(), strikes: 0 });
                await page.evaluate(async q => { (await import('./src/player/plane.js')).plane.position.set(q[0], q[1], q[2]); }, p);
            }
            return done();
        };
        const near = (a, b, d) => !!a && !!b && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= d;
        const beside = t => [srvPoles[t].x + 25, srvPoles[t].top - 10, srvPoles[t].z]; // inside the cylinder, clear of the mast
        const CK = `p${c0.id}`;
        const took = await holdAt(C, c0.id, beside(1), () => room().flags.flags[1].state === 'carried');
        await until(C, async key => (await import('./src/mp/ctf.js'))._ctfDebug().flags?.[1]?.by === key, CK, 10000);
        // Defender's side: the flag is Carrier's, and Carrier's plane (drawn 100 ms behind the server) has arrived at the Blue pole
        await until(D, async ([key, id, z]) => {
            const d = (await import('./src/mp/ctf.js'))._ctfDebug(), at = (await import('./src/mp/remotePlanes.js')).peerPosition(id);
            return d.flags?.[1]?.by === key && d.carriedVisible[1] && !!at && Math.abs(at.z - z) < 40;
        }, [CK, c0.id, srvPoles[1].z], 15000);
        const c1 = await view(C);
        const { d1, peerAt } = await D.evaluate(async id => { // the cloth and the plane it rides, read in one frame
            const d = (await import('./src/mp/ctf.js'))._ctfDebug();
            return { d1: d, peerAt: (await import('./src/mp/remotePlanes.js')).peerPosition(id)?.toArray() ?? null };
        }, c0.id);
        const followed = took && room().flags.flags[1].by === CK && c1.flags[1].state === 'carried' && c1.flags[1].by === CK && c1.carriedVisible[1] && !c1.bigVisible[1] && c1.bigVisible[0]
            && near(c1.carriedAt[1], c1.plane, 25) && d1.flags[1].by === CK && d1.carriedVisible[1] && !d1.bigVisible[1] && near(d1.carriedAt[1], peerAt, 25);
        const scored = await holdAt(C, c0.id, beside(0), () => room().score[0] === 1 && room().flags.flags[1].state === 'home');
        await until(C, async () => (await import('./src/net/net.js')).net.score?.[0] === 1 && (await import('./src/mp/ctf.js'))._ctfDebug().flags?.[1]?.state === 'home', undefined, 10000);
        await until(D, async () => (await import('./src/net/net.js')).net.score?.[0] === 1 && (window.__notes ?? []).some(n => n.includes('captures')), undefined, 10000);
        await until(C, () => /RED 1/.test(document.querySelector('#net-status .net-score')?.textContent ?? ''), undefined, 5000);
        const c2 = await view(C), d2 = await view(D);
        check('ctfCarriedFlagFollows', followed && scored && JSON.stringify(c2.score) === '[1,0]' && JSON.stringify(d2.score) === '[1,0]' && c2.flags.every(f => f.state === 'home') && c2.bigVisible.every(Boolean)
            && !c2.carriedVisible.some(Boolean) && JSON.stringify(room().score) === '[1,0]' && /RED 1/.test(c2.board) && /BLUE 0/.test(c2.board)
            && c2.notes.includes('⚑ You have the flag — bring it home') && c2.notes.includes(`★ CAPTURE +${CTF_XP.capture}`)
            && d2.notes.includes('⚠ Carrier took our flag!') && d2.notes.includes('★ Red captures! Carrier'),
            { took, followed, scored, c1: { flags: c1.flags, carried: c1.carriedVisible, at: c1.carriedAt[1], plane: c1.plane }, d1: { flags: d1.flags, carried: d1.carriedVisible, at: d1.carriedAt[1], peerAt },
                score: [c2.score, d2.score, room().score], board: c2.board, notesC: c2.notes, notesD: d2.notes, builtD });

        // The parachute, the beacon, the carrier's ribbon and its radar marker (CTF-03, D-02, T-04-06). All of it is drawn from
        // FLAG messages alone, so Carrier's page is handed them through the handler the server's own go through — nobody has
        // to be shot down here. Defender is parked mid-map first: no real flag event can arrive while the page shows these
        {
            let parked = 0;
            await holdAt(D, d2.id, [400, 60, 0], () => parked++ > 0);
            const flagMsg = (blue, ev) => ({ now: 0, flags: [{ team: 0, state: 'home', by: null, p: [0, 0, -650] }, { team: 1, by: null, p: [0, 300, 650], ...blue }], ev });
            const inject = m => C.evaluate(async msg => { (await import('./src/mp/ctf.js'))._ctfApply(msg); }, m);
            /** What Carrier's page draws, its radar blips and its plane — read in one go. */
            const look = () => C.evaluate(async () => {
                const d = (await import('./src/mp/ctf.js'))._ctfDebug(), { runHooks } = await import('./src/game/hooks.js'), { plane } = await import('./src/player/plane.js');
                const blips = []; runHooks('radarBlips', blips);
                return { ...d, blips, plane: plane.position.toArray(), at: performance.now(), notes: window.__notes ?? [] };
            });
            const FALL = { state: 'falling', p0: [0, 300, 650], t0: 0, vy: -8, floor: 20 };
            await inject(flagMsg(FALL, { type: 'drop', team: 1, by: 'b9' }));
            const shown = await until(C, async () => (await import('./src/mp/ctf.js'))._ctfDebug().canopyVisible[1], undefined, 10000);
            const a = await look();
            await until(C, async t => (await import('./src/mp/ctf.js'))._ctfDebug().fallMs[1] >= t, a.fallMs[1] + 2000, 20000);
            const b = await look();
            const fell = a.canopyY[1] - b.canopyY[1], secs = (b.fallMs[1] - a.fallMs[1]) / 1000, wall = (b.at - a.at) / 1000;
            const falling = shown && a.flags[1].state === 'falling' && a.canopyVisible[1] && b.canopyVisible[1] && !a.canopyVisible[0] && a.carriedVisible[1] && !a.bigVisible[1] && a.bigVisible[0]
                && !a.beaconVisible[1] && a.carriedAt[1][1] === a.canopyY[1] && secs >= 2 && Math.abs(fell - 8 * secs) < 0.05 && fell / wall >= 6 && fell / wall <= 10
                && a.canopyY[1] < 306.01 && b.canopyY[1] > 20
                && a.blips.some(q => q.shape === 'ring' && q.color === TEAMS[1].css && q.wx === 0 && q.wz === 650 && q.label === 'Flag down');
            // A falling flag with numbers no page should turn into positions: the whole message is ignored (the last good one stays)
            for (const bad of [{ ...FALL, p0: [0, null, 650] }, { ...FALL, p0: [0, 300] }, { ...FALL, vy: 5 }, { ...FALL, vy: 'fast' }, { ...FALL, t0: null }, { ...FALL, floor: 400 }, { state: 'falling' }])
                await inject(flagMsg(bad));
            await inject({ ...flagMsg({ ...FALL, p0: [0, 250, 650] }), now: null });
            const kept = (await look()).flags[1], ignored = kept.state === 'falling' && kept.p0[1] === 300 && kept.vy === -8 && kept.t0 === 0 && kept.floor === 20;
            // On the ground: no canopy, the flag under its beacon, a ring on the radar
            await inject(flagMsg({ state: 'ground', p: [0, 20, 650] }, { type: 'landed', team: 1 }));
            const lit = await until(C, async () => (await import('./src/mp/ctf.js'))._ctfDebug().beaconVisible[1], undefined, 10000);
            const g1 = await look();
            const ground = lit && !g1.canopyVisible[1] && g1.carriedVisible[1] && !g1.beaconVisible[0] && g1.fallMs[1] === null && g1.carriedAt[1][0] === 0 && g1.carriedAt[1][2] === 650
                && g1.blips.filter(q => q.label === 'Flag down').length === 1 && g1.blips.some(q => q.shape === 'square' && q.label === '⚑ Red flag' && q.wz === -650);
            // Carrier has it: a ribbon in the flag's colour on its own plane, and a square under its name on the radar where the plane is
            await inject(flagMsg({ state: 'carried', by: CK, p: [0, 60, 600] }, { type: 'catch', team: 1, by: CK, byTeam: 0 }));
            const ribbon = await until(C, async key => { const d = (await import('./src/mp/ctf.js'))._ctfDebug(); return d.trailFor[1] === key && d.trailPoints[1] > 2; }, CK, 10000);
            const c3 = await look(), mark = c3.blips.find(q => q.label === '⚑ Carrier');
            const carrying = ribbon && c3.trailFor[1] === CK && c3.trailFor[0] === null && !c3.beaconVisible[1] && !c3.canopyVisible[1] && near(c3.carriedAt[1], c3.plane, 25)
                && mark?.shape === 'square' && mark.color === TEAMS[1].css && mark.wx === c3.plane[0] && mark.wz === c3.plane[2] && !c3.blips.some(q => q.label === 'Flag down');
            // Dropped beyond the caution line: home at once — the ribbon goes with it
            await inject(flagMsg({ state: 'home', p: [0, 0, 650] }, { type: 'return', team: 1, by: null, reason: 'outside' }));
            const home = await until(C, async () => { const d = (await import('./src/mp/ctf.js'))._ctfDebug(); return d.trailFor[1] === null && d.bigVisible[1]; }, undefined, 10000);
            const c4 = await look(), quiet = room().flags.flags.every(f => f.state === 'home');
            const back = home && c4.flags.every(f => f.state === 'home') && c4.bigVisible.every(Boolean) && !c4.carriedVisible.some(Boolean) && !c4.canopyVisible.some(Boolean) && !c4.beaconVisible.some(Boolean)
                && c4.trailFor.every(t => t === null) && c4.blips.filter(q => q.shape === 'square' && /flag$/.test(q.label)).length === 2;
            const said = ['⚑ The Blue flag is falling — catch it', '⚑ The Blue flag is on the ground', '⚑ You caught the flag — bring it home', '⚑ Flag returned — dropped out of bounds'].every(t => c4.notes.includes(t));
            check('ctfParachuteDrawn', falling && ignored && ground && carrying && back && said && quiet,
                { falling, ignored, ground, carrying, back, said, quiet, fell, secs, wall, a: { y: a.canopyY, ms: a.fallMs, cloth: a.carriedAt[1] }, b: { y: b.canopyY, ms: b.fallMs }, kept,
                    blips: c3.blips, plane: c3.plane, trail: [c3.trailFor, c3.trailPoints], notes: c4.notes });
        }

        // The arena on the page (D-05, D-04, plan 03): the hologram wall on the arena's bounds, the warning line in the caution
        // band, death past the wall on the server's word, and the stalemate's artillery drawn and counted down. The flak comes
        // from FLAG messages alone, so the page is handed them like the parachute above; Defender is parked first again
        {
            let parked = 0;
            await holdAt(D, d2.id, [400, 60, 0], () => parked++ > 0);
            const A = ARENAS.islands, MID = [0, 60, 0];
            /**
             * Carrier's plane held at `p` — heading `q` at a quarter of a unit a frame (15 units a second) when given — with the
             * server's accepted pose put there first, as holdAt, until what the page shows two frames later satisfies `ok` → that
             * reading: the warning line, whether the plane is down, the arena's debug report, and `toWall` — the whole seconds to
             * the arena's wall worked out here from the plane's own position, heading and speed in that same frame (1 … 9, as
             * the line counts them).
             */
            const holdUntil = async (p, ok, timeout = 15000, q = null) => {
                let r = null;
                for (const end = Date.now() + timeout; Date.now() < end; await wait(120)) {
                    const sc = room().players.get(c0.id);
                    if (sc?.alive) Object.assign(sc, { p: [...p], at: Date.now(), strikes: 0 });
                    r = await C.evaluate(async ([at, heading, bounds]) => {
                        const { plane } = await import('./src/player/plane.js'), { state } = await import('./src/state.js'), { _ctfDebug } = await import('./src/mp/ctf.js');
                        if (!state._playerDown) {
                            plane.position.set(at[0], at[1], at[2]);
                            if (heading) { plane.quaternion.set(heading[0], heading[1], heading[2], heading[3]); state.speed = 0.25; }
                        }
                        await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
                        const el = document.getElementById('ctf-caution'), d = _ctfDebug();
                        const v = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.quaternion).multiplyScalar(state.speed * 60);
                        const t = (speed, pos, half) => (speed > 1e-6 ? (half - pos) / speed : speed < -1e-6 ? (-half - pos) / speed : Infinity);
                        const toWall = Math.max(1, Math.min(9, Math.ceil(Math.min(t(v.x, plane.position.x, bounds.x), t(v.z, plane.position.z, bounds.z)))));
                        return { text: el?.textContent ?? null, hidden: el ? el.hidden : null, out: !!el?.classList.contains('ctf-caution-out'), live: el?.getAttribute('aria-live') ?? null,
                            shown: el ? getComputedStyle(el).display !== 'none' : false, down: !!state._playerDown, wallBuilt: d.wallBuilt, wall: d.wall, wallHits: d.wallHits, bursts: d.bursts, shelled: d.shelled,
                            toWall, x: +plane.position.x.toFixed(1), speed: +(state.speed * 60).toFixed(1) };
                    }, [p, q, ARENAS.islands.bounds]);
                    if (ok(r)) break;
                }
                return r;
            };
            const inject = m => C.evaluate(async msg => { (await import('./src/mp/ctf.js'))._ctfApply(msg); }, m);
            /** A FLAG as the server sends it in a stalemate: Carrier has the Blue flag, a bot the Red one. */
            const stale = (flak, stalemate = { since: 0, next: 3000 }) => ({ now: 0, flags: [{ team: 0, state: 'carried', by: 'b9', p: [0, 60, -600] }, { team: 1, state: 'carried', by: CK, p: MID }], stalemate, flak });

            // ctfFlakDrawn: mid-map nothing is shown; the artillery fires at this pilot — one burst drawn, the warning counts down
            const calm = await holdUntil(MID, r => r.hidden === true && !r.down);
            await inject(stale([{ key: CK, p: MID, n: 0 }]));
            const mine = await holdUntil(MID, r => /ARTILLERY/.test(r.text ?? ''));
            await inject(stale([{ key: 'b9', p: [0, 60, -600], n: 1 }], { since: 0, next: 6000 })); // the other carrier's burst: drawn too
            const other = await holdUntil(MID, r => r.bursts >= calm.bursts + 2);
            // Entries no page should turn into positions are skipped, and one FLAG never draws more than two bursts
            await inject(stale([{ key: CK, p: [0, null, 0], n: 2 }, { key: '<img src=x>', p: MID, n: 2 }, 'boom', null, { key: CK, p: [0, 60], n: 2 }], { since: 0, next: 9000 }));
            const junk = await holdUntil(MID, () => true);
            await inject(stale(Array.from({ length: 6 }, () => ({ key: CK, p: MID, n: 3 })), { since: 0, next: 12000 }));
            const capped = await holdUntil(MID, r => r.bursts >= other.bursts + 2);
            // Before the first burst a carrier is warned in the last ten seconds only; with no stalemate nothing is shown
            await inject(stale(undefined, { since: 0, next: 60000 }));
            await inject({ now: 0, flags: [{ team: 0, state: 'home', by: null, p: [0, 0, -650] }, { team: 1, state: 'home', by: null, p: [0, 0, 650] }], stalemate: null });
            const over = await holdUntil(MID, r => r.hidden === true);
            await inject(stale(undefined, { since: 0, next: 60000 }));
            const early = await holdUntil(MID, () => true);
            await inject(stale(undefined, { since: 0, next: 8000 }));
            const soon = await holdUntil(MID, r => /ARTILLERY/.test(r.text ?? ''));
            await inject({ now: 0, flags: [{ team: 0, state: 'home', by: null, p: [0, 0, -650] }, { team: 1, state: 'home', by: null, p: [0, 0, 650] }], stalemate: null });
            const quiet = await holdUntil(MID, r => r.hidden === true);
            check('ctfFlakDrawn', calm.hidden === true && calm.text === '' && /^ARTILLERY — bring the flag home · next burst in [1-3] s$/.test(mine.text) && mine.hidden === false && mine.shown && !mine.out
                && mine.bursts === calm.bursts + 1 && mine.shelled && other.bursts === calm.bursts + 2 && junk.bursts === other.bursts && capped.bursts === other.bursts + 2
                && over.hidden === true && !over.shelled && early.hidden === true && /next burst in [1-8] s$/.test(soon.text) && !soon.shelled && quiet.hidden === true
                && room().flags.flags.every(f => f.state === 'home'),
                { calm: calm.text, mine: mine.text, bursts: [calm.bursts, mine.bursts, other.bursts, junk.bursts, capped.bursts], early: early.text, soon: soon.text, over: over.text });

            // ctfRadioSpoken (D-17, T-04-13): a RADIO id is spoken from the page's own table on the radio channel — a wingman of
            // this pilot's team under its roster name, else 'WINGMAN'; never markup, never a line of the server's wording; an
            // unknown id says nothing; the same line not twice within four seconds; the other team's 'took' is COMMAND's
            // 'Enemy has our flag!', and our wingmen's 'lost' right after it is the same news (said once); the rest of the
            // other team's chatter is not heard. The room has no bots (one pilot a side), so every name here is unknown
            {
                const radio = list => C.evaluate(async msgs => {
                    const { _ctfRadio, _ctfDebug } = await import('./src/mp/ctf.js'), { net } = await import('./src/net/net.js');
                    for (const m of msgs) _ctfRadio(m && typeof m.team === 'string' ? { ...m, team: m.team === 'mine' ? net.team : 1 - net.team } : m);
                    await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
                    const el = document.getElementById('quest-comms');
                    return { ...(_ctfDebug().radio), hidden: el.hidden, name: el.querySelector('.qc-name').textContent, role: el.querySelector('.qc-role').textContent,
                        markup: el.querySelectorAll('img, b, script').length, html: el.innerHTML.includes('<img') };
                }, list);
                const r0 = await radio([]);
                const took = await radio([{ id: 'took', by: '<img src=x onerror=alert(1)>', team: 'mine' }]);
                const junk = await radio([{ id: 'boom', by: 'x', team: 'mine' }, { id: '<b>free</b>', team: 'mine' }, { id: 'took', team: 7 }, { id: 'covering', team: null }, null, 'took', { id: ['took'], team: 'mine' },
                    { id: 'took', by: 'Again', team: 'mine' }]); // … and the same line again, inside the gap
                const cover = await radio([{ id: 'covering', by: 7, team: 'mine' }]);
                const theirs = await radio([{ id: 'covering', by: 'Foe', team: 'theirs' }, { id: 'returned', by: 'Foe', team: 'theirs' }, { id: 'dropped', by: 'Foe', team: 'theirs' }, { id: 'lost', by: 'Foe', team: 'theirs' }]);
                const enemy = await radio([{ id: 'took', by: 'Foe', team: 'theirs' }, { id: 'lost', by: 'Mate', team: 'mine' }]);
                check('ctfRadioSpoken', took.said === r0.said + 1 && took.last.name === 'WINGMAN' && took.last.role === 'Wingman' && took.last.text === 'I have their flag — cover me!' && took.hidden === false
                    && took.name === 'WINGMAN' && took.role === 'Wingman' && took.markup === 0 && !took.html && junk.said === took.said && cover.said === took.said + 1 && cover.last.text === 'Covering you, keep going'
                    && cover.last.name === 'WINGMAN' && theirs.said === cover.said && enemy.said === cover.said + 1 && enemy.last.name === 'COMMAND' && enemy.last.text === 'Enemy has our flag!' && enemy.name === 'COMMAND',
                    { r0: r0.said, took: took.last, junk: junk.said, cover: cover.last, theirs: theirs.said, enemy: enemy.last, shown: [took.name, enemy.name] });
            }

            // ctfCautionHud: the wall is built from the arena the server sent; in the caution band, heading for the wall, the line
            // counts the seconds to it; back inside it goes; past the wall the server downs the plane (this page is
            // invulnerable, so its own death there does nothing: the server's word alone ends the flight) and the line says why
            // until the respawn. Both clocks are read where the decision is made — the server's own record, and the page's
            // playerDown hook: a page's first death can hold its next frame for seconds on this renderer (deferred-items.md)
            const EAST = [0, Math.SQRT1_2, 0, Math.SQRT1_2];
            const band = await holdUntil([A.bounds.x - 100, 60, 0], r => /TURN BACK/.test(r.text ?? ''), 15000, EAST);
            const stillUp = room().players.get(c0.id).alive === true;
            const inside = await holdUntil(MID, r => r.hidden === true && !r.down);
            const sc = room().players.get(c0.id), PAST = [A.bounds.x + 50, 60, 0], t0 = Date.now();
            Object.assign(sc, { p: [...PAST], at: Date.now(), strikes: 0 });
            let serverMs = null;
            const watching = (async () => { // the server's side of it, timed here while the page is busy
                for (const end = t0 + 12000; Date.now() < end; await wait(20)) if (room().players.get(c0.id)?.alive === false) { serverMs = Date.now() - t0; return true; }
                return false;
            })();
            const gone = await C.evaluate(async q => {
                const { plane } = await import('./src/player/plane.js'), { state } = await import('./src/state.js'), { _ctfDebug } = await import('./src/mp/ctf.js');
                const { onHook } = await import('./src/game/hooks.js');
                const t0 = performance.now(), el = document.getElementById('ctf-caution');
                let flying = null, downAt = null;
                onHook('playerDown', () => { downAt ??= performance.now(); });
                while (!state._playerDown && performance.now() - t0 < 10000) {
                    plane.position.set(q[0], q[1], q[2]);
                    await new Promise(res => requestAnimationFrame(res));
                    if (!state._playerDown && !el.hidden) flying = { text: el.textContent, out: el.classList.contains('ctf-caution-out') };
                }
                // Read in the very frame the loop saw the plane down: nothing the server sent later (the respawn) has been handled yet
                return { down: !!state._playerDown, downMs: downAt === null ? null : Math.round(downAt - t0), seenMs: Math.round(performance.now() - t0), flying,
                    after: { text: el.textContent, hidden: el.hidden, out: el.classList.contains('ctf-caution-out') }, wallHits: _ctfDebug().wallHits };
            }, PAST);
            const serverDown = await watching;
            const again = await holdUntil(MID, r => !r.down && r.hidden === true, 30000); // respawned and brought back to the middle: the line is gone
            const w = band.wall, panes = JSON.stringify((w?.panes ?? []).map(q => q.map(Math.round)).sort());
            const wallOk = band.wallBuilt === true && w?.visible === true && w.opacity >= 0.119 && w.opacity <= 0.301
                && panes === JSON.stringify([[0, A.bounds.z, A.bounds.x * 2], [0, -A.bounds.z, A.bounds.x * 2], [A.bounds.x, 0, A.bounds.z * 2], [-A.bounds.x, 0, A.bounds.z * 2]].sort());
            check('ctfCautionHud', wallOk && A.bounds.x - 100 === 700 && A.bounds.x + 50 === 850 && band.text === `TURN BACK — ${band.toWall} s` && band.toWall >= 2 && band.toWall < 9
                && band.x > A.bounds.x - A.caution && band.speed > 0 && band.hidden === false && band.shown && !band.out && band.live === 'assertive'
                && !band.down && stillUp && inside.hidden === true && inside.text === '' && gone.down && gone.downMs !== null && gone.downMs <= 2000 && serverDown && serverMs <= 2000
                && gone.flying?.text === 'OUT OF BOUNDS' && gone.flying.out && gone.after.text === 'OUT OF BOUNDS' && gone.after.out && !gone.after.hidden && gone.wallHits === inside.wallHits + 1
                && again.hidden === true && !again.down,
                { wall: w, band: { text: band.text, toWall: band.toWall, x: band.x, speed: band.speed }, inside: inside.text, gone, serverDown, serverMs, again: { text: again.text, down: again.down } });
        }

        // The world the mode plays in (R1, OQ 8): no base within 400 of either flag site, on every client of the room alike
        // (one map hash, no mismatch), a different map from the TDM room's on the same seed, and the armed bases hold their fire
        const world = page => page.evaluate(async () => {
            const { placementReport } = await import('./src/world/populate.js'), { RULES } = await import('./src/game/rules.js'), cfg = await import('./src/config.js');
            const { groundUnits } = await import('./src/entities/registry.js'), { worldManifestState } = await import('./src/mp/worldManifest.js');
            const sites = RULES.keepOut, toSite = (x, z) => Math.min(...[[0, -650], [0, 650]].map(([sx, sz]) => Math.hypot(x - sx, z - sz)));
            const v = new THREE.Vector3();
            const hostile = groundUnits.filter(u => u.userData.isHostile && u.userData.hp > 0).map(u => { u.getWorldPosition(v); return toSite(v.x, v.z); });
            return { bases: placementReport.bases.map(b => ({ kind: b.kind, d: Math.round(toSite(b.x, b.z)) })), skipped: placementReport.skipped.length,
                want: cfg.numAirbases + cfg.numForwardBases + cfg.numCarrierGroups + cfg.numDestroyerSquadrons, keepOut: sites, hostileFire: RULES.hostileFire,
                nearestHostile: Math.round(Math.min(...hostile)), state: worldManifestState() };
        });
        await until(D, async () => (await import('./src/mp/worldManifest.js')).worldManifestState().ok, undefined, 30000);
        const wc = await world(C), wd = await world(D), tdmHash = manifestHash(JSON.parse(await readFile(new URL('./fixtures/manifest-tdm-4242.json', import.meta.url), 'utf8')));
        const sitesOk = w => w.keepOut.length === 2 && w.keepOut.every((k, t) => k.x === 0 && k.z === (t ? 650 : -650) && k.r === 400) && w.hostileFire === false;
        check('ctfKeepOutApplied', wc.bases.length > 0 && wc.bases.every(b => b.d >= 400) && wc.bases.length === wc.want - wc.skipped && sitesOk(wc) && sitesOk(wd)
            && wc.state.uploaded && wc.state.ok && wc.state.h === room().world.hash && wd.state.ok && !wd.state.bad && wd.state.h === room().world.hash && room().world.hash !== tdmHash
            && mp.stats().worldMismatches === 0,
            { nearestBase: Math.min(...wc.bases.map(b => b.d)), bases: wc.bases.length, want: wc.want, skipped: wc.skipped, nearestHostile: wc.nearestHostile, keepOut: wc.keepOut, hostileFire: [wc.hostileFire, wd.hostileFire],
                hash: [wc.state.h, wd.state.h, room().world.hash], tdmHash, mismatches: mp.stats().worldMismatches });
        // Carrier circles in gun range of a hostile ground unit: nothing fires. As a control the page's rule is then turned
        // back on (the test's own setRules — no link, setting or message can do that): the same guns open up at once.
        // The unit is one inside the arena's safe area: a pilot held past the wall is downed by the server (plan 03)
        {
            const spot = await C.evaluate(async () => {
                const { groundUnits } = await import('./src/entities/registry.js'), { ARENAS, zoneOf } = await import('./src/net/arena.js'), v = new THREE.Vector3();
                const u = groundUnits.find(g => g.userData.isHostile && g.userData.hp > 0 && zoneOf(ARENAS.islands, g.getWorldPosition(v).x, v.z) === 'safe');
                if (!u) return null;
                u.getWorldPosition(v);
                return [+v.x.toFixed(1), Math.min(130, +(v.y + 90).toFixed(1)), +v.z.toFixed(1)];
            });
            /** Hold Carrier at `p` for up to `ms`, reading the page each round: enemy bullets in flight and hostile units in gun range. */
            const holdFor = async (p, ms, untilFired) => {
                const seen = { bullets: 0, inRange: 0, rounds: 0 };
                for (const end = Date.now() + ms; Date.now() < end; await wait(120)) {
                    const sc = room().players.get(c0.id);
                    if (sc) Object.assign(sc, { p: [...p], at: Date.now(), strikes: 0 });
                    const r = await C.evaluate(async q => {
                        const { plane } = await import('./src/player/plane.js'), { enemyBullets, groundUnits, airUnits } = await import('./src/entities/registry.js');
                        const { HOSTILE_SHOOT_RANGE_SQ } = await import('./src/config.js'), v = new THREE.Vector3();
                        plane.position.set(q[0], q[1], q[2]);
                        const ground = groundUnits.filter(u => u.userData.isHostile && u.userData.hp > 0 && u.getWorldPosition(v).distanceToSquared(plane.position) < HOSTILE_SHOOT_RANGE_SQ).length;
                        const air = airUnits.filter(u => u.isHostile && u.hp > 0 && u.group.position.distanceToSquared(plane.position) < HOSTILE_SHOOT_RANGE_SQ).length;
                        return { bullets: enemyBullets.length, inRange: ground + air };
                    }, p);
                    seen.bullets = Math.max(seen.bullets, r.bullets); seen.inRange = Math.max(seen.inRange, r.inRange); seen.rounds++;
                    if (untilFired && r.bullets > 0) break;
                }
                return seen;
            };
            const quiet = spot ? await holdFor(spot, 6000, false) : null;      // longer than the guns' 4 s cooldown
            if (spot) await C.evaluate(async () => { (await import('./src/game/rules.js')).setRules({ hostileFire: true }); });
            const armed = spot ? await holdFor(spot, 15000, true) : null;
            check('ctfBasesHoldFire', !!spot && quiet.inRange > 0 && quiet.bullets === 0 && quiet.rounds > 10 && armed.bullets > 0, { spot, quiet, armed });
        }
        await C.context().close(); await D.context().close();
    }

    // --- PvP: Ace Hunt aces are shared ---------------------------------------------------------------------------
    const H = await player('?mp=pvp&room=probe&name=Host&autostart&invulnerable', 'H', false);
    const G = await player('?mp=pvp&room=probe&name=Guest&autostart&invulnerable', 'G', true);
    await H.evaluate(async () => { const { spawnRival } = await import('./src/entities/rival.js'); spawnRival(); });
    await until(G, async () => (await import('./src/mp/bots.js')).botStats().bots.length === 1 && /☠ ACE/.test(document.getElementById('net-status').innerText), undefined, 15000);
    const g = await stats(G);
    check('pvpAceSharedWithGuest', g.bots.bots.length === 1 && /ACE/.test(g.bots.bots[0].name) && /☠ ACE/.test(g.roster), g.bots.bots);


    // --- Host-run boss relay: the host's boss and minions reach the guest; both get paid --------------------------
    // In a PvP room (host authority and enemies): the host's game runs the boss. The co-op boss wave itself is coopBossWave, below
    const Q1 = await player('?mp=pvp&room=boss&name=Host&autostart&invulnerable', 'Q1', false);
    const Q2 = await player('?mp=pvp&room=boss&name=Guest&autostart', 'Q2', true);
    // mpNoQuestPlot (D-18): the Freaky quest plot stays single-player. The host switches Freaky mode on and flies nine
    // seconds — where a quest used to begin and reach the guest — and there is none on either page; the base-conquest
    // mission panel is not a multiplayer page's either. The host's game still runs bosses (the relay below)
    await until(Q1, async () => (await import('./src/game/rules.js')).RULES.bosses === true, undefined, 20000);
    await Q1.evaluate(async () => {
        const { setSetting } = await import('./src/core/settings.js'); const { simulate } = await import('./src/game/simulation.js');
        setSetting('freakyMode', true); for (let i = 0; i < 9 * 60; i++) simulate(1);
    });
    await wait(1500);
    const plot = await Promise.all([Q1, Q2].map(p => p.evaluate(async () => {
        const Q = await import('./src/game/quests.js'), { RULES } = await import('./src/game/rules.js'), { settings } = await import('./src/core/settings.js'), { groundUnits } = await import('./src/entities/registry.js');
        return { quest: Q.questStatus(), freaky: settings.freakyMode, bosses: RULES.bosses, mission: RULES.mission, panel: document.getElementById('objective')?.hidden,
            spawned: groundUnits.filter(u => +u.userData.netId?.slice(1) >= 5000).length };
    })));
    check('mpNoQuestPlot', plot[0].freaky === true && plot[0].bosses === true && plot.every(p => p.quest === null && p.mission === false && p.panel === true && p.spawned === 0) && plot[1].bosses === false, plot);
    // A boss, spawned on the host (its game runs bosses once it knows it hosts): the guest sees it and hits it
    await until(Q1, async () => {
        const { spawnBoss } = await import('./src/entities/bosses.js');
        return !!(window.__boss ??= spawnBoss('kraken'));
    }, undefined, 20000);
    const bossOnGuest = await until(Q2, async () => !!(await import('./src/entities/bosses.js')).bossStatus(), undefined, 20000);
    const hp0 = await Q1.evaluate(() => window.__boss.hp);
    await Q2.evaluate(async () => {
        const { airUnits } = await import('./src/entities/registry.js'); const { beginHits } = await import('./src/combat/hits.js');
        const h = beginHits('missile'); h.damage(airUnits.find(a => a.id === 'boss-remote'), 120); h.finish(); // guarded: does nothing
        const p = beginHits('missile'); p.damage(airUnits.filter(a => a.isBossPart)[2], 60); p.finish();
    });
    const partHit = await until(Q1, h => window.__boss.hp < h, hp0, 10000);
    const partHp = await Q1.evaluate(() => window.__boss.boss.phases.parts.map(p => Math.round(p.maxHp - p.hp)));
    check('plotBossOnGuestAndHit', bossOnGuest && partHit && partHp.join() === '0,0,60,0', { hp0, partHp });
    // The guest breaks that arm off: gone on both pages; then the rest, and the body is open to the guest too
    const armsOn = p => p.evaluate(async () => (await import('./src/entities/registry.js')).airUnits.filter(a => a.isBossPart).map(a => a.index).join());
    const strikeParts = only => Q2.evaluate(async only => {
        const { airUnits } = await import('./src/entities/registry.js'), { beginHits } = await import('./src/combat/hits.js');
        for (const u of airUnits.filter(a => a.isBossPart && (only === null || a.index === only))) { const h = beginHits('missile'); h.damage(u, 280); h.finish(); }
    }, only);
    await strikeParts(2);
    const armOff = await until(Q2, async () => (await import('./src/entities/registry.js')).airUnits.filter(a => a.isBossPart).map(a => a.index).join() === '0,1,3', undefined, 10000), arms = [await armsOn(Q1), await armsOn(Q2)];
    for (let i = 0; i < 4 && (await armsOn(Q1)); i++) { await strikeParts(null); await Q2.waitForTimeout(1100); } // the server's budget: so much damage a second
    const openOnGuest = await until(Q2, async () => (await import('./src/entities/bosses.js')).bossStatus()?.guarded === false, undefined, 10000);
    const hpOpen = await Q1.evaluate(() => window.__boss.hp);
    await Q2.evaluate(async () => { const { airUnits } = await import('./src/entities/registry.js'), { beginHits } = await import('./src/combat/hits.js'); const h = beginHits('missile'); h.damage(airUnits.find(a => a.id === 'boss-remote'), 50); h.finish(); });
    check('plotBossPartsShared', armOff && arms.every(a => a === '0,1,3') && openOnGuest && await until(Q1, h => window.__boss.hp < h, hpOpen, 10000), { armOff, arms, openOnGuest, hpOpen });
    // Minions latch on the guest and bite (spawn grace off so the bites count)
    const gpos = await Q2.evaluate(async () => { (await import('./src/state.js')).state._graceTimer = 0; return (await import('./src/player/plane.js')).plane.position.toArray(); });
    const hpB0 = await Q2.evaluate(async () => (await import('./src/state.js')).state.planeHP);
    await Q1.evaluate(async gp => (await import('./src/entities/minions.js')).spawnMinions('squid', new THREE.Vector3(gp[0], gp[1] + 8, gp[2] + 12), 2), gpos);
    const warned = await until(Q2, () => document.getElementById('parasite-warning')?.hidden === false, undefined, 25000);
    check('plotMinionsBiteGuest', warned && await until(Q2, async h => (await import('./src/state.js')).state.planeHP < h, hpB0, 15000));
    // Defeat: both get the boss XP; the guest's boss goes away
    const xp = await Promise.all([Q1, Q2].map(p => p.evaluate(async () => (await import('./src/state.js')).state.score)));
    await Q1.evaluate(async () => { const { beginHits } = await import('./src/combat/hits.js'); const h = beginHits('missile'); window.__boss.boss.phases._debugFinish(); h.damage(window.__boss, window.__boss.hp + 1); h.finish(); });
    await until(Q2, async () => !(await import('./src/entities/bosses.js')).bossStatus(), undefined, 10000);
    const xp2 = await Promise.all([Q1, Q2].map(p => p.evaluate(async () => (await import('./src/state.js')).state.score)));
    check('plotBossRewardShared', xp2[0] > xp[0] && xp2[1] > xp[1] && await Q2.evaluate(async () => !(await import('./src/entities/bosses.js')).bossStatus()), { xp, xp2 });
    await Q1.context().close(); await Q2.context().close();

    // --- Co-op: the wave run on the page (COOP-01, COOP-03, D-28, D-32) ---------------------------------------------
    {
        const W1 = await player('?mp=coop&room=run&name=Wing&seed=4242&autostart&invulnerable', 'W1', false);
        const croom = () => mp.debugRoom('coop:run'), foes = () => [...(croom()?.sim?.bots.values() ?? [])].filter(b => b.team === 1);
        // coopWaveHud: once the room's world is in the run starts — the banner counts the wave and its enemies, the roster's
        // two sides are the Wing and the Enemy (no score between them), the pilot is on the Wing, COMMAND announced the wave,
        // and the match banner, with no time limit to show, makes room
        const ran = await untilHere(() => !!croom()?.run && foes().length > 0, 60000);
        const wave1 = croom()?.run?.snapshot(), enemies = foes().length, allies = (croom()?.sim?.bots.size ?? 0) - enemies;
        const hudUp = await until(W1, () => { const el = document.getElementById('wave-hud'); return !!el && !el.hidden && /WAVE 1 \/ 6 · \d+ enem/i.test(el.textContent); }, undefined, 30000);
        const drawn = await until(W1, async n => (await import('./src/mp/bots.js')).botStats().bots.filter(b => b.team === 1 && b.shown).length === n, enemies, 30000);
        const ui = await W1.evaluate(async () => {
            const { net } = await import('./src/net/net.js'), M = await import('./src/mp/match.js'), W = await import('./src/mp/waveHud.js'), { RULES } = await import('./src/game/rules.js');
            const hud = document.getElementById('match-hud'), wave = document.getElementById('wave-hud');
            return { team: net.team, banner: wave.textContent, after: hud.nextElementSibling === wave, empty: hud.hasAttribute('data-empty'), hudShown: getComputedStyle(hud).display !== 'none',
                top: Math.round(wave.getBoundingClientRect().top), chip: document.getElementById('net-status').innerText, brief: M.matchStatusText(true), full: M.matchStatusText(),
                dbg: W._waveDebug(), mission: RULES.mission, panel: document.getElementById('objective')?.hidden };
        });
        const left = Number(/· (\d+) enem/.exec(ui.banner)?.[1]);
        check('coopWaveHud', ran && hudUp && drawn && ui.team === 0 && enemies === 3 && allies === 4 && wave1?.w === 1 && wave1.of === 6 && left >= 1 && left <= enemies && ui.after && ui.empty && !ui.hudShown && ui.top <= 12
            && /WING VS ENEMY · WAVE 1 \/ 6/i.test(ui.chip) && /WING TEAM \(YOURS\)/i.test(ui.chip) && /ENEMY TEAM/i.test(ui.chip) && !/RED|BLUE/i.test(ui.chip.split('\n').slice(1).filter(l => /TEAM|VS/i.test(l)).join(' '))
            && ui.brief === 'wave 1 / 6' && ui.full === '' && ui.dbg.said === '1:wave' && ui.dbg.run?.from === wave1.from && ui.dbg.phase === 'live' && ui.mission === false && ui.panel === true,
        { ran, hudUp, drawn, enemies, allies, wave1, ui: { ...ui, chip: ui.chip.slice(0, 160) } });
        // A wave can be twelve in the air beside the wing: the page draws every bot of the server's roster, not only the first twelve
        // (ten more enemies put straight into the room's sim, a row far north of the wing, 150 apart: they fly, nobody has reached them yet)
        for (let i = 0; i < 10; i++) croom().sim.addBot({ name: `Extra ${i + 1}`, team: 1, tierName: 'easy', p: [-700 + i * 150, 60 + (i % 3) * 20, 1500], q: [0, 0, 0, 1], rally: false });
        const total = croom().sim.bots.size;
        const allDrawn = await until(W1, async n => { const s = (await import('./src/mp/bots.js')).botStats(); return s.roster.length === n && s.bots.filter(b => b.shown).length >= n - 2; }, total, 30000);
        const many = await W1.evaluate(async () => { const s = (await import('./src/mp/bots.js')).botStats(); return { roster: s.roster.length, shown: s.bots.filter(b => b.shown).length, banner: document.getElementById('wave-hud').textContent }; });
        check('coopDrawsWholeWave', total > 12 && allDrawn && many.roster > 12 && many.shown > 12, { total, ...many });

        // coopPoolHud (COOP-02, D-24, D-30, T-04-20): the banner shows the wing's lives as the server has them; in the breather
        // the READY button — a real click, then a real Enter — tells the server, which starts the next wave for a wing that is
        // all ready and holds it for one that is not; a pilot the server benched (down with the pool empty) watches a living
        // pilot of the wing — the camera orbits that plane — and flies again at the breather. Every breather is held open on
        // the server (its clock set back), so no step here races twenty seconds
        {
            const run = () => croom().run, sweepAll = () => { for (const b of foes()) if (b.alive) croom().sim.downBot(b.id, null); };
            const dbg = () => W1.evaluate(async () => (await import('./src/mp/waveHud.js'))._waveDebug());
            const lives = n => `♥ ${n} ${n === 1 ? 'life' : 'lives'}`;
            const shows = (text, ms = 20000) => until(W1, async t => (await import('./src/mp/waveHud.js'))._waveDebug().pool === t, text, ms);
            // The wave is over on the server: its enemies down and, in a ground wave, its base too (the unit table's own HP)
            const breather = async () => { for (const n of run().objective?.ids ?? []) croom().world.unit(n).hp = 0; sweepAll(); const ok = await untilHere(() => run().state === 'breather', 5000); run()._debugNow(-600000); return ok; };
            const inWave = run().state === 'wave' ? await dbg() : null, poolWave = run().snapshot().pool; // during a wave: the lives, and no button
            const b1 = await breather(), w1 = run().w, s1 = run().snapshot();
            const offered = await until(W1, async () => { const d = (await import('./src/mp/waveHud.js'))._waveDebug(); return d.run?.state === 'breather' && d.ready && !d.ready.hidden && !d.ready.disabled; }, undefined, 30000);
            const poolShown = await shows(lives(s1.pool));
            const br = await dbg(), box = await W1.evaluate(() => { const b = document.querySelector('#wave-hud .wave-ready'), r = b.getBoundingClientRect(); return { h: Math.round(r.height), inside: b.closest('#wave-hud') !== null, events: getComputedStyle(b).pointerEvents }; });
            await W1.click('#wave-hud .wave-ready');
            const clicked = await untilHere(() => run().w === w1 + 1 && run().state === 'wave', 5000); // alone, and ready: the next wave at once
            await until(W1, async w => (await import('./src/mp/waveHud.js'))._waveDebug().run?.w === w, w1 + 1, 15000);
            const wave2 = await dbg();
            // A second pilot for the wing (a bare connection that never moves and never goes down), in the breather so it flies at once
            const b2 = await breather(), w2 = run().w;
            const buddy = new WebSocket(`ws://127.0.0.1:${PORT}`), buddyIn = [];
            buddy.on('message', raw => buddyIn.push(JSON.parse(raw)));
            await new Promise(r => buddy.on('open', r));
            buddy.send(encode(MSG.HELLO, { v: PROTOCOL_VERSION, mode: 'coop', room: 'run', name: 'Buddy', seed: 4242 }));
            await untilHere(() => croom().players.size === 2 && buddyIn.some(m => m.t === MSG.WELCOME), 10000);
            const buddyId = buddyIn.find(m => m.t === MSG.WELCOME)?.id, buddyFlies = croom().players.get(buddyId)?.alive === true;
            const twoOffered = await until(W1, async () => { const r = (await import('./src/mp/waveHud.js'))._waveDebug().ready; return r?.label === 'READY 0 / 2' && !r.disabled; }, undefined, 20000);
            const s2 = run().snapshot(), twoPool = await shows(lives(s2.pool));
            await W1.keyboard.press('Enter');                                    // one of two ready: the breather holds
            const mineShown = await until(W1, async () => (await import('./src/mp/waveHud.js'))._waveDebug().ready?.label === '✓ READY 1 / 2', undefined, 20000);
            const mine = await dbg(), heldOne = run().state === 'breather' && run().snapshot().ready.length === 1;
            buddy.send(encode(MSG.READY, {}));
            const skipped = await untilHere(() => run().w === w2 + 1 && run().state === 'wave', 5000);
            // Benched: the pool is empty and this pilot goes down while the other still flies
            run()._debugPool(0);
            await W1.evaluate(async () => (await import('./src/game/respawn.js')).playerDown());
            const benchedOnServer = await untilHere(() => [...croom().players.values()].some(c => c.id !== buddyId && c.spectating === true), 10000);
            const watching = await until(W1, async w => { const d = (await import('./src/mp/waveHud.js'))._waveDebug(); return d.benched && d.follow?.name === 'Buddy' && d.text === `SPECTATING Buddy · WAVE ${w} / 6`; }, w2 + 1, 60000);
            const cam = await W1.evaluate(async id => {
                const { _gameOverPos } = await import('./src/player/camera.js'), { peerPosition } = await import('./src/mp/remotePlanes.js'), { state } = await import('./src/state.js');
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                const p = peerPosition(id), d = (await import('./src/mp/waveHud.js'))._waveDebug();
                return { gap: p ? Math.round(_gameOverPos.distanceTo(p)) : null, down: state._playerDown, pool: d.pool, low: d.low, readyHidden: d.ready.hidden };
            }, buddyId);
            const stillWave = run().state === 'wave' && croom().match.phase === 'live'; // one pilot flies: the run is not lost
            const b3 = await breather();                                         // the wave is cleared: the breather brings the benched pilot back
            const back = await until(W1, async () => { const { state } = await import('./src/state.js'), d = (await import('./src/mp/waveHud.js'))._waveDebug(); return !state._playerDown && !d.benched && d.run?.state === 'breather' && d.follow === null; }, undefined, 30000);
            buddy.close();
            await untilHere(() => croom().players.size === 1, 5000);
            await until(W1, async () => (await import('./src/net/net.js')).net.peers.size === 0, undefined, 15000);
            check('coopPoolHud', (!inWave || (inWave.pool === lives(poolWave) && inWave.ready.hidden)) && b1 && offered && poolShown && br.ready.label === 'READY 0 / 1' && box.h >= 44 && box.inside && box.events === 'auto'
                && clicked && wave2.ready.hidden && b2 && buddyFlies && twoOffered && twoPool && mineShown && mine.ready.disabled && heldOne && skipped
                && benchedOnServer && watching && cam.down && cam.gap !== null && cam.gap <= 40 && cam.pool === lives(0) && cam.low && cam.readyHidden && stillWave && b3 && back,
            { inWave: inWave?.pool, poolWave, b1, offered, poolShown, br: { pool: br.pool, ready: br.ready }, box, clicked, b2, buddyFlies, twoOffered, twoPool, mineShown, mine: mine.ready, heldOne, skipped, benchedOnServer, watching, cam, stillWave, b3, back });
        }

        // coopMedkitDrawn (D-24, D-19, T-04-21): the medkits the server left in this breather are drawn where it has them —
        // a box, a halo and a beam each, turning (still with reduced motion) — and ringed on the radar; flying through one
        // repairs this pilot in full on the server's word, and that kit is gone here; a kit someone else took repairs nobody
        // here, and a kit that is no kit is not drawn. A ground wave shows its base under the wave, rings its standing units
        // as TARGET and is announced by its base
        {
            const run = () => croom().run, me = [...croom().players.values()][0];
            const srvKits = run().snapshot().kits, wave = run().w;
            let drawn = false; // the page shows exactly the kits the server has now (an allied bot may take one meanwhile)
            for (const end = Date.now() + 20000; Date.now() < end && !drawn; await wait(300)) {
                const page = await W1.evaluate(async () => (await import('./src/mp/waveHud.js'))._waveDebug().kits.filter(k => k.inScene).map(k => k.id).sort().join());
                drawn = page !== '' && page === run().snapshot().kits.map(k => k.id).sort().join();
            }
            const view = await W1.evaluate(async () => {
                const W = await import('./src/mp/waveHud.js'), { runHooks } = await import('./src/game/hooks.js'), { overrideForSession } = await import('./src/core/settings.js'), { scene } = await import('./src/core/scene.js');
                const frames = n => new Promise(r => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); });
                const blips = []; runHooks('radarBlips', blips);
                overrideForSession('reducedMotion', 'off');
                const s0 = W._waveDebug().kits.map(k => k.spin); await frames(4);
                const s1 = W._waveDebug().kits.map(k => k.spin);
                overrideForSession('reducedMotion', 'on');
                await frames(2);
                const h0 = W._waveDebug().kits.map(k => k.spin); await frames(4);
                const h1 = W._waveDebug().kits.map(k => k.spin);
                overrideForSession('reducedMotion', 'auto');
                return { kits: W._waveDebug().kits, groups: scene.children.filter(c => c.name === 'medkit').length, rings: blips.filter(b => b.shape === 'ring' && b.label === '+ MEDKIT').length, named: blips.filter(b => b.shape === 'square' && b.label === '+ MEDKIT').length,
                    colour: blips.find(b => b.label === '+ MEDKIT')?.color, turns: s1.every((v, i) => v !== s0[i]), holds: h1.every((v, i) => v === h0[i]), line: W._waveDebug().line };
            });
            const placed = view.kits.every(k => { const s = srvKits.find(o => o.id === k.id); return !!s && Math.abs(k.p[0] - s.p[0]) < 0.01 && Math.abs(k.p[2] - s.p[2]) < 0.01 && Math.abs(k.p[1] - s.p[1]) <= 2.01 && k.parts === 3; });
            // Through a kit for real: the pilot is hurt, flies into the first kit — the server sees it there, says so, and the page repairs
            const kit = run().snapshot().kits[0];
            await W1.evaluate(async () => { const { state } = await import('./src/state.js'); state.planeHP = 35; });
            let taken = false;
            for (const end = Date.now() + 30000; Date.now() < end && !taken; await wait(120)) {
                Object.assign(me, { p: [kit.p[0] - 6, kit.p[1], kit.p[2]], at: Date.now(), strikes: 0 });
                await W1.evaluate(async q => { (await import('./src/player/plane.js')).plane.position.set(q[0], q[1], q[2]); }, [kit.p[0] - 6, kit.p[1], kit.p[2]]);
                taken = !run().snapshot().kits.some(k => k.id === kit.id);
            }
            const healed = await until(W1, async id => { const { state } = await import('./src/state.js'), d = (await import('./src/mp/waveHud.js'))._waveDebug(); return state.planeHP === state.maxHP && !d.kits.some(k => k.id === id); }, kit.id, 20000);
            const left = run().snapshot(), toast = await W1.evaluate(() => [...document.querySelectorAll('.kill-notif')].some(n => /\+ MEDKIT — full repair/.test(n.textContent)));
            // What a WAVE may and may not do on the page — handed over through the handler the server's WAVE goes through
            const edge = await W1.evaluate(async ([snap, wv]) => {
                const W = await import('./src/mp/waveHud.js'), { state } = await import('./src/state.js'), { net } = await import('./src/net/net.js'), { runHooks } = await import('./src/game/hooks.js'), { groundUnits } = await import('./src/entities/registry.js');
                state.planeHP = 20;
                W._waveApply({ ...snap, kit: { id: 'k999', by: 'p999999' } });   // somebody else's kit: nobody here is repaired
                const others = state.planeHP;
                W._waveApply({ ...snap, kit: { id: 7, by: `p${net.id}` } });      // not a kit message
                const junkKit = state.planeHP;
                W._waveApply({ ...snap, kits: [{ id: '<img src=x onerror="window.__kitXss=1">', p: [0, 60, 0] }, { id: 'k77', p: [NaN, 60, 0] }, { id: 'k78', p: [10, 60, 20] }, { id: 'k79', p: 'here' }, null] });
                const junk = W._waveDebug().kits.map(k => k.id);
                W._waveApply({ ...snap, state: 'wave', kits: [{ id: 'k80', p: [10, 60, 20] }] }); // kits belong to the breather
                const inWave = W._waveDebug().kits.length;
                // A ground wave: four hostile units of this page's own map as the base, one of them said to be down
                const ids = groundUnits.filter(u => u.userData.isHostile && u.userData.hp > 0 && u.userData.netId).slice(0, 4).map(u => u.userData.netId);
                W._waveApply({ ...snap, w: wv + 1, state: 'wave', kind: 'ground', kits: [], objective: { ids: [...ids, '<b>', 'zz'], left: 3, total: 4, side: 'south' } });
                const blips = []; runHooks('radarBlips', blips);
                const ground = { text: document.querySelector('#wave-hud .wave-objective').textContent, shown: getComputedStyle(document.querySelector('#wave-hud .wave-objective')).display, line: W._waveDebug().line,
                    rings: blips.filter(b => b.shape === 'ring' && b.label === 'TARGET').length, named: blips.filter(b => b.shape === 'square' && b.label === 'TARGET').length, ids: ids.length };
                W._waveApply({ ...snap, w: wv + 1, state: 'wave', kind: 'ground', kits: [], objective: { ids, left: 0, total: 4, side: 'south' } });
                const down = { text: document.querySelector('#wave-hud .wave-objective').textContent, line: W._waveDebug().line };
                W._waveApply({ ...snap, w: wv + 1, state: 'wave', kind: 'wing', kits: [], objective: { ids, left: 4, total: 4, side: 'south' } }); // a wing wave has no base, whatever it carries
                const wing = document.querySelector('#wave-hud .wave-objective').textContent;
                state.planeHP = state.maxHP;
                W._waveApply(snap);                                              // back to what the server says
                return { others, junkKit, junk, inWave, ground, down, wing, xss: window.__kitXss ?? null, back: W._waveDebug().kits.length };
            }, [left, wave]);
            check('coopMedkitDrawn', srvKits.length >= 2 && drawn && placed && view.kits.length >= 2 && view.groups === view.kits.length && view.rings === view.kits.length && view.named === 1 && view.colour === '#ff5577' && view.turns && view.holds
                && /medkits where it ended/.test(view.line) && taken && healed && toast
                && edge.others === 20 && edge.junkKit === 20 && edge.junk.join() === 'k78' && edge.inWave === 0 && edge.xss === null
                && edge.ground.text === 'DESTROY THE BASE · 3 / 4 left' && edge.ground.shown === 'block' && edge.ground.ids === 4 && edge.ground.rings === 4 && edge.ground.named === 1 && edge.ground.line === `Wave ${wave + 1}: base to the south — destroy it`
                && edge.down.text === 'BASE DESTROYED · clear the sky' && /Base destroyed/.test(edge.down.line) && edge.wing === '' && edge.back === left.kits.length,
            { kits: srvKits.length, drawn, placed, view: { ...view, kits: view.kits.length }, taken, healed, toast, edge });
        }

        // coopRunResults (D-28, D-29): a run's end is the grade in large letters, then waves, lives and time, the pilot's own XP, and
        // the wing — the human rows, then the allied bots with a BOT plate; it is a win in the career (a lost run a loss, never
        // a draw), once; the wave banner gives way to it. A bot's name is text, whatever it holds. The career keeps the run's
        // grade as the best for its length — a worse one later changes nothing, a junk one is never kept, a lone-wolf run is
        // marked — a won run is a mission completed, and the Hangar's Pilot tab reads it back
        const res = await W1.evaluate(async () => {
            const { net } = await import('./src/net/net.js'), M = await import('./src/mp/match.js'), W = await import('./src/mp/waveHud.js'), C = await import('./src/career/career.js');
            const end = document.getElementById('match-end'), text = () => end.innerText.replace(/\s+/g, ' '), own = `p${net.id}`;
            const view = () => { const v = C.careerView(); return { xp: v.xp, played: v.stats.matches.played ?? 0, wins: v.stats.matches.wins ?? 0, draws: v.stats.matches.draws ?? 0,
                losses: v.stats.matches.losses ?? 0, missions: v.stats.missions, best: JSON.stringify(v.stats.coop.best) }; };
            const row = async () => (await import('./src/ui/careerStats.js')).statRows().find(r => r[0] === 'Co-op runs')?.[1] ?? null;
            const row0 = await row();
            const hostile = 'b:<img src=x onerror="window.__runXss=1">';
            const won = { phase: 'end', kind: 'run', won: true, grade: 'A', points: 612, waves: 6, cleared: 5, bossCleared: true, livesUsed: 1, ms: 480000, winner: null, reason: 'won', score: [0, 0],
                stats: { [own]: { k: 3, d: 1, team: 0 }, 'b:Ally One': { k: 2, d: 0, team: 0 }, 'b:Raider': { k: 9, d: 0, team: 1 }, [hostile]: { k: 1, d: 0, team: 0 } },
                xp: { [own]: { kills: 300, objectives: 350, medals: 0, win: 650, total: 1300 } }, left: 5000, id: 9, ep: 'e' };
            const v0 = view();
            M.handleMatch(won);
            await new Promise(r => setTimeout(r, 300)); // a hostile img would have fired its onerror by now
            const rows = [...end.querySelectorAll('.me-pilots li')].map(li => ({ key: li.dataset.key, text: li.textContent, plate: li.querySelector('.me-bot')?.textContent ?? null }));
            const a = { shown: !end.hidden, text: text(), grade: end.querySelector('.run-grade')?.textContent, size: parseFloat(getComputedStyle(end.querySelector('.run-grade')).fontSize), stats: end.querySelector('.run-stats')?.textContent,
                colour: end.style.getPropertyValue('--team'), rows, imgs: end.querySelectorAll('img:not(.mp-ins)').length, xss: window.__runXss ?? null, banner: document.getElementById('wave-hud').hidden, dbg: W._waveDebug().phase,
                chip: document.getElementById('net-status').innerText, v: view() };
            M.handleMatch(won);                                                 // the same end again: nothing more in the career
            const again = view();
            M.handleMatch({ ...won, id: 10, won: false, grade: 'D', points: -80, cleared: 1, bossCleared: false, livesUsed: 7, reason: 'time', xp: { [own]: { kills: 0, objectives: 50, medals: 0, win: 0, total: 50 } } });
            const b = { text: text(), grade: end.querySelector('.run-grade')?.textContent, stats: end.querySelector('.run-stats')?.textContent, colour: end.style.getPropertyValue('--team'), v: view() };
            M.handleMatch({ ...won, id: 11, grade: 'Z<b>', waves: 99, cleared: -4, bossCleared: 'yes', livesUsed: 'x', ms: 'soon', stats: null, xp: null }); // junk: nothing but the five letters is ever a grade
            const c = { grade: end.querySelector('.run-grade')?.textContent, stats: end.querySelector('.run-stats')?.textContent, markup: end.querySelector('.run-grade')?.children.length, v: view() };
            M.handleMatch({ ...won, id: 14, grade: 'S<b>' });                   // a won run whose grade is no grade: the match and the mission count, no grade is kept
            const e = { v: view() };
            M.handleMatch({ ...won, id: 13, won: false, waves: 7, grade: 'B', loneWolf: true, cleared: 4, bossCleared: false, reason: 'time', xp: { [own]: { kills: 0, objectives: 0, medals: 0, win: 0, total: 0 } } }); // a lone-wolf run of another length
            const d = { stats: end.querySelector('.run-stats')?.textContent, v: view(), row: await row(), stored: JSON.stringify(JSON.parse(localStorage.getItem('vibepilot_career')).stats.coop.best), format: JSON.parse(localStorage.getItem('vibepilot_career')).v };
            M.handleMatch({ phase: 'live', left: null, scoreLimit: 30, timeLimitMs: 0, id: 12, ep: 'e' }); // back to what the server says
            return { own, v0, row0, a, again, b, c, d, e, bannerBack: !document.getElementById('wave-hud').hidden, hidden: end.hidden };
        });
        { const { own, v0, a, again, b, c, d, e } = res, row = t => a.rows.find(r => r.text.includes(t)), sixA = JSON.stringify({ 6: { grade: 'A', lone: false } });
            check('coopRunResults', a.shown && /RUN COMPLETE · VICTORY/.test(a.text) && a.grade === 'A' && a.size >= 64 && a.colour === '#5fd97a' && /^6 \/ 6 waves · boss down · 1 life used · 8:00$/.test(a.stats)
                && /Objectives \+350/.test(a.text) && /Win bonus \+650/.test(a.text) && /Total 1300/.test(a.text) && /Next run in \d+ s/.test(a.text) && !/Next match|WINS|DRAW/.test(a.text)
                && a.rows.length === 3 && a.rows[0].key === own && /Wing \(you\)/.test(a.rows[0].text) && /3K \/ 1D · 1300 XP/.test(a.rows[0].text) && a.rows[0].plate === null
                && row('Ally One')?.plate === 'BOT' && /2K \/ 0D$/.test(row('Ally One').text) && !row('Raider') && row('<img')?.plate === 'BOT' && a.imgs === 0 && a.xss === null
                && a.banner === true && a.dbg === 'end' && /WING VS ENEMY · RUN OVER/i.test(a.chip)
                && a.v.wins === v0.wins + 1 && a.v.played === v0.played + 1 && a.v.xp - v0.xp === 975 && JSON.stringify(again) === JSON.stringify(a.v)
                && /RUN OVER · OUT OF TIME — THE WING WAS LOST/.test(b.text) && b.grade === 'D' && b.colour === '#ff4d4d' && /^1 \/ 6 waves · 7 lives used · 8:00$/.test(b.stats)
                && b.v.played === a.v.played + 1 && b.v.wins === a.v.wins && b.v.draws === v0.draws && b.v.xp === a.v.xp
                && c.grade === '–' && c.markup === 0 && /^0 \/ 8 waves · 0 lives used · 0:00$/.test(c.stats) && res.bannerBack && res.hidden
                && v0.best === '{}' && res.row0 === 'none yet' && a.v.best === sixA && a.v.missions === v0.missions + 1 && a.v.losses === v0.losses
                && b.v.best === sixA && b.v.losses === a.v.losses + 1 && b.v.missions === a.v.missions                       // a lost D after an A: a loss, the A stays
                && JSON.stringify(c.v) === JSON.stringify(b.v)                                                              // an end with no line for this pilot commits nothing
                && e.v.best === sixA && e.v.played === b.v.played + 1 && e.v.wins === b.v.wins + 1 && e.v.missions === b.v.missions + 1 // a grade that is no grade is never kept; the match still counts
                && d.v.best === JSON.stringify({ 6: { grade: 'A', lone: false }, 7: { grade: 'B', lone: true } }) && d.v.losses === e.v.losses + 1 && d.v.missions === e.v.missions
                && d.row === '6 waves: A · 7 waves: B (lone wolf)' && d.stored === d.v.best && d.format === 1 && /lone wolf/.test(d.stats),
            { v0, row0: res.row0, a: { ...a, chip: a.chip.slice(0, 60) }, again, b, c, e, d, bannerBack: res.bannerBack }); }

        // coopVoteBox (D-26, T-04-30): the run is lost for real — the pool emptied, this pilot down — and under its results the
        // vote opens: a dialog of its own on <body> with 'Restart from wave 1' and 'Retry wave n', nothing in it focused, the
        // results in full view above it (they move up to the top edge while it shows: on this 600 px window a wing of four
        // rows would otherwise reach into it). A real click on Retry reaches the server (its record has this pilot's vote) and the
        // server's tally comes back into the box; the key 1 votes again, for a restart. Junk in a tally stays numbers. When
        // the results run out the box is gone, and — the last vote being a retry by the only pilot — the next run begins at
        // the lost wave: the room says so, COMMAND and the start notice say so
        {
            const run = () => croom().run, me = () => [...croom().players.values()][0];
            run()._debugNow(600000 + COOP.breatherMs);                           // the breather held open above ends: the next wave flies
            const flying = await untilHere(() => run().state === 'wave', 10000), lw = run().w;
            await until(W1, async () => !(await import('./src/state.js')).state._playerDown, undefined, 30000);
            // The results list the wing: this pilot and every allied bot with a kills / deaths row. Four rows is the tallest
            // panel (a fifth folds the list into two columns), so the room's table gets exactly three of the wing's bots
            croom().sim.bots.forEach(b => { if (b.team === 0) delete croom().stats[`b:${b.name}`]; });
            for (const b of [...croom().sim.bots.values()].filter(b => b.team === 0).slice(0, 3)) croom().stats[`b:${b.name}`] = { k: 1, d: 1, team: 0 };
            run()._debugPool(0);
            await W1.evaluate(async () => (await import('./src/game/respawn.js')).playerDown());
            const lost = await untilHere(() => croom().match.phase === 'end' && croom().match.end?.reason === 'lost', 30000);
            croom().match.ms = -600000;                                         // the results are held open: no step here races twenty seconds
            const opened = await until(W1, () => !!document.getElementById('run-vote') && !document.getElementById('match-end').hidden, undefined, 30000);
            const box = await W1.evaluate(async () => {
                const W = await import('./src/mp/waveHud.js'), { menuOpen } = await import('./src/game/session.js');
                const el = document.getElementById('run-vote'), end = document.getElementById('match-end'), panel = el.querySelector('.rv-panel');
                const r = end.getBoundingClientRect(), v = panel.getBoundingClientRect(), btns = [...el.querySelectorAll('button')];
                return { cls: el.className, role: el.getAttribute('role'), label: el.getAttribute('aria-label'), onBody: el.parentElement === document.body, inEnd: !!el.closest('#match-end'),
                    labels: btns.map(b => b.querySelector('.rv-label').textContent), counts: btns.map(b => b.querySelector('.rv-count').textContent), heights: btns.map(b => Math.round(b.getBoundingClientRect().height)),
                    events: [getComputedStyle(el).pointerEvents, getComputedStyle(btns[0]).pointerEvents], z: getComputedStyle(el).zIndex, bg: getComputedStyle(el).backgroundColor,
                    focusIn: !!document.activeElement?.closest?.('#run-vote'), menu: menuOpen(), endShown: getComputedStyle(end).display !== 'none' && !end.hidden, kicker: end.querySelector('.me-kicker')?.textContent,
                    clear: v.top >= r.bottom || v.bottom <= r.top, gap: Math.round(v.top - r.bottom), endTop: Math.round(r.top), rows: end.querySelectorAll('.me-pilots li').length, wide: end.classList.contains('me-wide'),
                    inView: v.top >= 0 && v.bottom <= innerHeight && v.left >= 0 && v.right <= innerWidth && r.top >= 0, dbg: W._voteDebug() };
            });
            if (process.env.SHOT_VOTE) await W1.screenshot({ path: process.env.SHOT_VOTE });
            await W1.click('#run-vote .rv-btn[data-v="retry"]');
            const sent = await untilHere(() => croom().votes.get(me().id) === 'retry', 10000);
            const counted = await until(W1, async () => { const d = (await import('./src/mp/waveHud.js'))._voteDebug(); return d.counts.retry === 1 && d.counts.humans === 1 && /Retry 1 \/ 1/.test(d.text); }, undefined, 20000);
            const afterClick = await W1.evaluate(async () => {
                const d = (await import('./src/mp/waveHud.js'))._voteDebug(), b = document.querySelector('#run-vote .rv-btn[data-v="retry"]');
                return { chosen: d.chosen, marked: b.classList.contains('chosen'), pressed: b.getAttribute('aria-pressed'), focusIn: !!document.activeElement?.closest?.('#run-vote'), text: d.text };
            });
            await W1.keyboard.press('1');                                        // the key: a restart instead
            const rekeyed = await untilHere(() => croom().votes.get(me().id) === 'restart' && croom().votes.size === 1, 10000);
            const recounted = await until(W1, async () => { const d = (await import('./src/mp/waveHud.js'))._voteDebug(); return d.chosen === 'restart' && /Restart 1 \/ 1/.test(d.text) && /Retry 0 \/ 1/.test(d.text); }, undefined, 20000);
            const junk = await W1.evaluate(async snap => {
                const W = await import('./src/mp/waveHud.js');
                W._waveApply({ ...snap, state: 'lost', vote: { restart: '<img src=x onerror="window.__voteXss=1">', retry: 1e9, humans: -3 } });
                await new Promise(r => setTimeout(r, 200));
                const d = W._voteDebug(), el = document.getElementById('run-vote');
                W._waveApply({ ...snap, state: 'lost', vote: 'many' });           // not a tally: nothing changes
                return { counts: d.counts, same: JSON.stringify(W._voteDebug().counts) === JSON.stringify(d.counts), imgs: el.querySelectorAll('img').length, xss: window.__voteXss ?? null };
            }, run().snapshot());
            await W1.keyboard.press('2');                                        // back to a retry: the server's own tally is in the box again
            const retried = await untilHere(() => croom().votes.get(me().id) === 'retry', 10000)
                && await until(W1, async () => { const d = (await import('./src/mp/waveHud.js'))._voteDebug(); return d.chosen === 'retry' && d.counts.retry === 1 && d.counts.humans === 1 && d.counts.restart === 0; }, undefined, 20000);
            await W1.evaluate(() => { // every notice from here on is kept (one lasts a few seconds only)
                window.__notices = [];
                new MutationObserver(rs => { for (const r of rs) for (const n of r.addedNodes) if (n.nodeType === 1 && n.classList.contains('kill-notif')) window.__notices.push(n.textContent); }).observe(document.body, { childList: true });
            });
            croom().match.ms = 1e9;                                             // the results run out
            const closed = await until(W1, async () => !document.getElementById('run-vote') && !(await import('./src/mp/waveHud.js'))._voteDebug().open, undefined, 30000);
            const noticed = await until(W1, n => window.__notices.some(t => t.includes(`Retry — wave ${n} incoming`)), lw, 20000);
            const again = await untilHere(() => croom().match.phase === 'live' && run()?.state === 'wave' && run().w === lw, 30000), nextSnap = run()?.snapshot() ?? {};
            const told = await until(W1, async n => { const d = (await import('./src/mp/waveHud.js'))._waveDebug(); return d.run?.retried === true && d.run.w === n && d.line.startsWith(`Retry — Wave ${n}: `); }, lw, 20000);
            check('coopVoteBox', flying && lw >= 2 && lost && opened && box.cls.split(' ').includes('menu-screen') && box.role === 'dialog' && box.label === 'Run lost — vote' && box.onBody && !box.inEnd
                && box.labels.join('|') === `Restart from wave 1|Retry wave ${lw}` && box.counts.join('|') === 'Restart 0 / 1|Retry 0 / 1' && box.heights.every(h => h >= 44) && box.events.join() === 'none,auto' && box.z === '540'
                && box.bg === 'rgba(0, 0, 0, 0)' && !box.focusIn && box.menu === true && box.endShown && /THE WING WAS LOST/.test(box.kicker) && box.rows === 4 && !box.wide && box.clear && box.gap >= 0 && box.endTop <= 12 && box.inView
                && box.dbg.open && box.dbg.wave === lw && box.dbg.chosen === null
                && sent && counted && afterClick.chosen === 'retry' && afterClick.marked && afterClick.pressed === 'true' && !afterClick.focusIn
                && rekeyed && recounted && junk.counts.restart === 0 && junk.counts.retry === 32 && junk.counts.humans === 1 && junk.same && junk.imgs === 0 && junk.xss === null
                && retried && closed && noticed && again && nextSnap.retried === true && nextSnap.pool === 3 && told,
            { flying, lw, lost, opened, box, sent, counted, afterClick, rekeyed, recounted, junk, retried, closed, noticed, again, next: { w: nextSnap.w, retried: nextSnap.retried, pool: nextSnap.pool }, told });
        }
        await W1.context().close();
    }

    // coopVoteBoxByPad (D-26 with Phase 6's D-10, T-04-41): the vote is a .menu-screen dialog, so a pilot with a gamepad and
    // nothing else can vote — the game's own menu navigation finds the box as the dialog on top: D-pad down, down is the
    // Retry button, confirm clicks it (the server has the vote, the tally comes back), back does nothing — the box stays and
    // the flight is not paused. When the results run out the box is gone and the pad is the flight's again (no menu open)
    {
        const VP = await player('?mp=coop&room=votepad&name=PadWing&seed=4242&autostart&invulnerable', 'VP', false, page => page.addInitScript(id => { // one standard-mapped gamepad the page can read (as in the room picker's section)
            const pad = { id, index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
            navigator.getGamepads = () => [pad, null, null, null];
            window.__press = (button, on = true) => { Object.assign(pad.buttons[button], { pressed: on, touched: on, value: on ? 1 : 0 }); };
        }, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)'));
        const proom = () => mp.debugRoom('coop:votepad'), run = () => proom().run, me = () => [...proom().players.values()][0];
        const started = await untilHere(() => !!run() && run().state === 'wave', 60000);
        await VP.waitForFunction(() => !document.getElementById('splash-screen'), undefined, { timeout: 120000 });
        run()._debugSkipTo(2);
        const at2 = await untilHere(() => run().w === 2 && run().state === 'wave', 10000);
        run()._debugPool(0);
        await VP.evaluate(async () => (await import('./src/game/respawn.js')).playerDown());
        const lost = await untilHere(() => proom().match.phase === 'end' && proom().match.end?.lostWave === 2, 30000);
        proom().match.ms = -600000;
        const opened = await until(VP, () => !!document.getElementById('run-vote'), undefined, 30000);
        /** One press of a pad button through the game's own frame loop (two frames down, two frames up); then where the focus is and what is open. */
        const tap = button => VP.evaluate(async button => {
            const frames = async n => { for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r)); };
            if (button !== null) { window.__press(button); await frames(2); window.__press(button, false); await frames(2); }
            const { menuOpen } = await import('./src/game/session.js'), { state } = await import('./src/state.js'), W = await import('./src/mp/waveHud.js');
            const el = document.activeElement, box = document.getElementById('run-vote');
            return { v: el?.dataset?.v ?? null, inBox: !!el?.closest?.('#run-vote'), menu: menuOpen(), open: !!box, paused: state.isPaused, chosen: W._voteDebug().chosen, hint: !!box?.querySelector(':scope > .pad-hint') };
        }, button);
        const before = await tap(null);
        const first = await tap(13), second = await tap(13);                     // D-pad down: the first button, then the second
        const confirmed = await tap(0);                                          // confirm: a click on the focused button
        const sent = await untilHere(() => proom().votes.get(me().id) === 'retry', 10000);
        const counted = await until(VP, async () => /Retry 1 \/ 1/.test((await import('./src/mp/waveHud.js'))._voteDebug().text), undefined, 20000);
        const backed = await tap(1);                                             // back: nothing — the box stays, the flight is not paused
        const up = await tap(12);                                                // D-pad up: back to the first button
        proom().match.ms = 1e9;                                                  // the results run out: the next warmup, the next run
        const closed = await until(VP, () => !document.getElementById('run-vote'), undefined, 30000);
        const after = await tap(null);
        check('coopVoteBoxByPad', started && at2 && lost && opened && before.menu === true && before.open && !before.inBox
            && first.inBox && first.v === 'restart' && second.inBox && second.v === 'retry' && confirmed.chosen === 'retry' && confirmed.inBox && confirmed.v === 'retry' && sent && counted
            && backed.open && backed.paused === false && backed.menu === true && backed.hint && up.v === 'restart' && up.chosen === 'retry'
            && closed && after.menu === false && !after.open && after.paused === false,
        { started, at2, lost, opened, before, first, second, confirmed, sent, counted, backed, up, closed, after });
        await VP.context().close();
    }

    // --- Co-op: the boss wave on two pages (COOP-04, D-25, D-33) -----------------------------------------------------
    // coopBossWave: the run's last wave is a boss the server names and the host's page flies. The host is a veteran (its
    // in-match level set to 7), yet its boss has exactly the base HP × the server's factor (R4) and never escapes; the
    // escort wing is in the room's sim; the guest sees the boss as a proxy under 'FINAL WAVE — <name>', hears it announced,
    // and its hit lowers the HP the server holds. The host closes its page: the guest becomes the host and flies the boss
    // itself — a real unit, at the HP the server held — brings it down to 30 % and shoots it down: the server accepts the
    // defeat, the run is won, the results say 'boss down', the server paid its own 300 and no page paid itself from the
    // boss. The boss is pinned to the phoenix (the run draws its kind; a test may name it): it rises once from its ashes,
    // so it takes exactly two such rounds — the server lets its HP rise that one time
    {
        const BH = await player('?mp=coop&room=boss2&name=BossHost&seed=4242&autostart&invulnerable', 'BH', false);
        const BG = await player('?mp=coop&room=boss2&name=BossGuest&autostart&invulnerable', 'BG', true);
        const broom = () => mp.debugRoom('coop:boss2'), run = () => broom().run, foes = () => [...(broom()?.sim?.bots.values() ?? [])].filter(b => b.team === 1);
        const started = await untilHere(() => !!run() && broom().players.size === 2, 60000);
        // The guest joined while its page loaded — into whichever wave the wing's bots had reached by themselves (they clear
        // the first two alone in about a minute and a half, and the third has a base) — and watches that wave, or flies at
        // once in a breather. Whatever flies is swept, a ground wave's base with it (the unit table's own HP), and the
        // breather is held open on the server the moment it is seen: it brings the guest in
        let swept = false;
        for (const end = Date.now() + 20000; Date.now() < end && !swept; await wait(100)) {
            swept = run().state === 'breather';
            if (swept) { run()._debugNow(-600000); break; }
            for (const n of run().objective?.ids ?? []) broom().world.unit(n).hp = 0;
            for (const b of foes()) if (b.alive) broom().sim.downBot(b.id, null);
        }
        const bothFly = await untilHere(() => broom().players.size === 2 && [...broom().players.values()].every(c => c.alive && !c.spectating), 30000)
            && await until(BG, async () => !(await import('./src/state.js')).state._playerDown, undefined, 60000);
        const ids = await Promise.all([BH, BG].map(p => p.evaluate(async () => (await import('./src/net/net.js')).net.id)));
        const hostFirst = broom().hostId === ids[0] && await BH.evaluate(async () => (await import('./src/net/net.js')).isHost());
        await BH.evaluate(async () => { (await import('./src/state.js')).state.level = 7; }); // a veteran host
        const of = broom().rules.waves;
        run()._debugSkipTo(of, 'phoenix');
        const bossWave = await untilHere(() => run().kind === 'boss' && run().state === 'wave', 10000);
        const snap = run().snapshot(), K = snap.boss, escorts = foes().map(b => b.tierName);
        const bossOf = page => page.evaluate(async () => {
            const { bossStatus, BOSS_TYPES } = await import('./src/entities/bosses.js'), { airUnits } = await import('./src/entities/registry.js'), { state } = await import('./src/state.js'), { isHost } = await import('./src/net/net.js');
            const au = airUnits.find(a => a.isBoss), st = bossStatus();
            return { host: isHost(), real: !!au, proxy: airUnits.some(a => a.id === 'boss-remote'), kind: st?.kind ?? null, hp: st?.hp ?? null, maxHp: st?.maxHp ?? null, unitHp: au?.hp ?? null, unitMax: au?.maxHp ?? null,
                noEscape: au?.boss.noEscape ?? null, base: st ? BOSS_TYPES[st.kind].hp : null, name: st?.name ?? null, verb: st ? BOSS_TYPES[st.kind].verb : null, level: state.level, score: state.score };
        });
        const hostUp = await until(BH, async k => { const { bossStatus } = await import('./src/entities/bosses.js'), { airUnits } = await import('./src/entities/registry.js'); return bossStatus()?.kind === k && airUnits.some(a => a.isBoss); }, K, 60000);
        const hb = await bossOf(BH), target = Math.round((hb.base ?? 0) * snap.hpMul);
        const heldUp = await untilHere(() => broom().boss?.kind === K && broom().boss.maxHp === target, 20000);
        const proxyUp = await until(BG, async k => { const { bossStatus } = await import('./src/entities/bosses.js'), { airUnits } = await import('./src/entities/registry.js'); return bossStatus()?.kind === k && airUnits.some(a => a.id === 'boss-remote'); }, K, 60000);
        const banner = await until(BG, async () => /^FINAL WAVE — /.test((await import('./src/mp/waveHud.js'))._waveDebug().text), undefined, 20000);
        const gb = await bossOf(BG), gHud = await BG.evaluate(async () => { const d = (await import('./src/mp/waveHud.js'))._waveDebug(); return { text: d.text, line: d.line, said: d.said, boss: d.run?.boss, kind: d.run?.kind }; });
        // The guest hits the proxy: the host applies it, and the HP the server holds falls
        const hp0 = broom().boss?.hp;
        await BG.evaluate(async () => {
            const { airUnits } = await import('./src/entities/registry.js'), { beginHits } = await import('./src/combat/hits.js');
            const h = beginHits('missile'); h.damage(airUnits.find(a => a.id === 'boss-remote'), 200); h.finish();
        });
        const hitHeld = await untilHere(() => broom().boss?.hp < hp0, 15000);
        await wait(400);                                                         // the host's next reports: the record settles
        const held = broom().boss?.hp, score0 = (await bossOf(BG)).score;
        // The host leaves: the guest is the host now and flies the boss itself, at the HP the server held
        await BH.context().close();
        const handed = await until(BG, async () => { const { isHost } = await import('./src/net/net.js'), { airUnits } = await import('./src/entities/registry.js'); return isHost() && airUnits.some(a => a.isBoss) && !airUnits.some(a => a.id === 'boss-remote'); }, undefined, 60000);
        const nb = await bossOf(BG), hostNow = broom().hostId === ids[1], heldAfter = broom().boss?.hp;
        // … brings it to 30 % — the server holds that — and shoots it down; the phoenix rises at half its HP, once: again
        const strike = share => BG.evaluate(async sh => {
            const { airUnits } = await import('./src/entities/registry.js'), { beginHits } = await import('./src/combat/hits.js');
            const au = airUnits.find(a => a.isBoss && a.hp > 0);
            if (!au) return null;
            au.boss.phases._debugFinish(); // reborn, embers guard it (entities/bossPhases.js)
            const dmg = sh === null ? au.hp + 1 : Math.max(0, au.hp - Math.round(sh * au.maxHp));
            if (dmg > 0) { const h = beginHits('missile'); h.damage(au, dmg); h.finish(); }
            return Math.round(au.hp);
        }, share);
        const gKey = `p${ids[1]}`, paidBefore = broom().ledger[gKey]?.objectives ?? 0; // what the waves before have paid this pilot
        let rounds = 0, low = false;
        for (; rounds < 4 && run().state === 'wave'; rounds++) {
            await strike(0.3);
            low = await untilHere(() => !!broom().boss && broom().boss.hp <= 0.4 * broom().boss.maxHp, 10000);
            await strike(null);
            await untilHere(() => run().state !== 'wave', 4000);
        }
        const won = run().state === 'won' && broom().match.phase === 'end', end = broom().match.end ?? {};
        const results = await until(BG, () => { const el = document.getElementById('match-end'); return !!el && !el.hidden && /RUN COMPLETE · VICTORY/i.test(el.innerText) && /boss down/i.test(el.innerText); }, undefined, 15000);
        const after = await bossOf(BG), statsLine = await BG.evaluate(() => document.querySelector('#match-end .run-stats')?.textContent ?? '');
        check('coopBossWave', started && swept && bothFly && hostFirst && bossWave && snap.w === of && snap.hpMul === 1.5 && snap.escort === 3 && escorts.join() === 'medium,medium,medium'
            && hostUp && hb.host && hb.real && !hb.proxy && hb.kind === K && hb.level === 7 && hb.noEscape === true && target > 0 && hb.unitMax === target && hb.maxHp === target
            && heldUp && proxyUp && gb.proxy && !gb.real && gb.kind === K && gb.maxHp === target && banner && gHud.text.startsWith(`FINAL WAVE — ${hb.name}`) && gHud.line === `Final wave: ${hb.name} ${hb.verb}!` && gHud.boss === K && gHud.kind === 'boss'
            && hitHeld && Number.isFinite(held) && held < target
            && handed && hostNow && nb.host && nb.real && !nb.proxy && nb.kind === K && nb.unitMax === target && nb.noEscape === true && Math.abs(nb.unitHp - held) <= 0.05 * held && heldAfter <= held
            && K === 'phoenix' && low && rounds === 2 && won && end.won === true && end.bossCleared === true && end.xp?.[gKey]?.objectives === paidBefore + 300 && results && /boss down/.test(statsLine)
            && !after.real && !after.proxy && after.score - score0 < 300, // no page paid itself the boss (its own reward would be 850 or more)
        { started, swept, bothFly, hostFirst, bossWave, snap: { w: snap.w, boss: K, hpMul: snap.hpMul, escort: snap.escort }, escorts, hostUp, hb, target, heldUp, proxyUp, gb, banner, gHud, hp0, hitHeld, held, handed, hostNow, nb, heldAfter,
            low, rounds, won, paidBefore, end: { won: end.won, bossCleared: end.bossCleared, xp: end.xp }, results, statsLine, after: { real: after.real, proxy: after.proxy, score: after.score }, score0 });

        // coopBossLeavesLostRun: a run's boss never escapes by itself — so when its run ends without its defeat it must not
        // stay. The next run (the results run out), jumped to its boss wave: the boss is up on the host's page; the pool is
        // emptied and the wing's one human goes down — the run is lost, the boss turns to leave and is gone a few seconds
        // later, and the run after that starts with no boss in the air and none held on the server
        {
            const next = await untilHere(() => broom().match.phase === 'live' && run()?.w === 1 && run().state === 'wave', 60000);
            run()._debugSkipTo(of, 'kaiju');
            const up = await until(BG, async () => { const { bossStatus } = await import('./src/entities/bosses.js'), { airUnits } = await import('./src/entities/registry.js'); return bossStatus()?.kind === 'kaiju' && airUnits.some(a => a.isBoss); }, undefined, 60000);
            const heldNow = await untilHere(() => broom().boss?.kind === 'kaiju', 20000), fresh = await bossOf(BG);
            run()._debugPool(0);
            await BG.evaluate(async () => (await import('./src/game/respawn.js')).playerDown());
            const lost = await untilHere(() => broom().match.phase === 'end' && broom().match.end?.won === false && broom().match.end.reason === 'lost', 30000);
            const leaves = await until(BG, async () => { const { airUnits } = await import('./src/entities/registry.js'); const au = airUnits.find(a => a.isBoss); return !au || au.boss.phase === 'leave'; }, undefined, 60000);
            const gone = await until(BG, async () => { const { bossStatus } = await import('./src/entities/bosses.js'), { airUnits } = await import('./src/entities/registry.js'); return !bossStatus() && !airUnits.some(a => a.isBoss); }, undefined, 60000);
            const again = await untilHere(() => broom().match.phase === 'live' && run()?.w === 1 && run().state === 'wave' && run().kind === 'wing', 60000);
            await wait(1500);                                                    // well past the host's next retry: nothing comes back
            const clean = await bossOf(BG);
            check('coopBossLeavesLostRun', next && up && heldNow && fresh.real && fresh.noEscape === true && fresh.unitMax === fresh.base && lost && leaves && gone && again
                && broom().boss === null && !clean.real && !clean.proxy && clean.kind === null,
            { next, up, heldNow, fresh: { real: fresh.real, noEscape: fresh.noEscape, unitMax: fresh.unitMax, base: fresh.base }, lost, leaves, gone, again, held: broom().boss, clean: { real: clean.real, proxy: clean.proxy, kind: clean.kind } });
        }
        await BG.context().close();
    }

    // --- Rotation: one page follows its room through the steps without a reload (MATCH-05, D-35, R1 / OQ 8) ------------------
    // rotationSwitchOnClient: a rotation of TDM → capture the flag → co-op, one pilot a side (no bots in the team steps: nothing but
    // this test ends one). The page R is the creator; a Node client is the other pilot, whom R shoots down — one kill ends the TDM
    // step. At each MODE the page keeps its slot and team, takes the step's mode, rules and arena, draws or puts away the flags
    // and the wall, and says what is next. rotationJoinDuringCtf: a second page joining while the room is in its capture-the-flag
    // step has that step's rules from its WELCOME alone (no MODE reached it). The server's own `match` option leaves the time
    // limit to the steps: ctf has five minutes, which the test cuts short, and no sudden death.
    {
        mp3 = await startMpServer({ port: 0, log: () => {}, match: { warmupMs: 0, resultsMs: 400, suddenDeathMs: 0 } });
        const port3 = mp3.port, rot = 'tdm.1.0.1.2,ctf.1.5.1.2,coop.5.0.0.2.2', room = () => mp3.debugRoom('rotation:rot');
        const R = await player(`?mp=rotation&room=rot&rot=${rot}&name=Rot&seed=4242&autostart&invulnerable`, 'R', false, null, port3);
        await R.evaluate(() => {
            window.__notes = [];
            new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains('kill-notif')) window.__notes.push(n.textContent); }).observe(document.body, { childList: true });
        });
        /** What the page holds of the room's step: the mode, its rules, the flags, the wall, the masts in the solid list, the wave banner. */
        const view = page => page.evaluate(async () => {
            const { net } = await import('./src/net/net.js'), { RULES } = await import('./src/game/rules.js'), { curMode } = await import('./src/mp/modeState.js');
            const { _ctfDebug } = await import('./src/mp/ctf.js'), { obstacles } = await import('./src/entities/registry.js'), { _waveDebug } = await import('./src/mp/waveHud.js');
            const c = _ctfDebug();
            return { cur: net.cur, step: net.step, steps: net.steps, team: net.team, mode: curMode().objective ?? curMode().label, arena: net.arena?.id ?? null, levelCap: RULES.levelCap, hostileFire: RULES.hostileFire,
                chip: document.querySelector('#net-status div')?.textContent ?? '', built: c.built, flags: c.flags?.map(f => f.state) ?? null, bigVisible: c.bigVisible, wall: c.wall?.visible ?? null,
                masts: obstacles.filter(o => o.userData.type === 'stalagmite' && o.userData.coneBase?.x === 0 && Math.abs(Math.abs(o.userData.coneBase.z) - 650) < 0.01).length,
                wave: _waveDebug().run ? { w: _waveDebug().run.w, state: _waveDebug().run.state, text: _waveDebug().text, hidden: _waveDebug().hidden } : null,
                peers: [...net.peers.values()].map(p => [p.id, p.team]), notes: window.__notes ?? [], id: net.id };
        });
        const N = new WebSocket(`ws://127.0.0.1:${port3}`), nodeIn = [];
        N.on('message', raw => { const m = JSON.parse(raw); nodeIn.push(m); if (m.t === MSG.HIT) N.send(encode(MSG.DOWN, { by: m.from })); }); // shot at: down, credited to the shooter
        await new Promise(r => N.on('open', r));
        N.send(encode(MSG.HELLO, { v: PROTOCOL_VERSION, mode: 'rotation', room: 'rot', name: 'Node', seed: 4242 }));
        await untilHere(() => nodeIn.some(m => m.t === MSG.WELCOME) && room().players.size === 2, 15000);
        const nodeId = nodeIn.find(m => m.t === MSG.WELCOME)?.id;
        await until(R, () => /Team deathmatch · step 1\/3/.test(document.querySelector('#net-status div')?.textContent ?? ''), undefined, 20000); // the chip is repainted by the frame loop's timer after WELCOME (08-07)
        const tdm = await view(R);
        await untilHere(() => room().match?.phase === 'live' && !!room().sim, 60000);
        // one hit from R: the Node client answers with its DOWN, the kill is R's, the team's score is 1 of 1 and the step ends
        await R.evaluate(async id => { const { netSend } = await import('./src/net/net.js'), { MSG } = await import('./src/net/protocol.js'); netSend(MSG.HIT, { target: id, dmg: 4, w: 'bullet' }); }, nodeId);
        const toCtf = await until(R, async () => (await import('./src/net/net.js')).net.cur === 'ctf', undefined, 60000);
        await until(R, async () => { const c = (await import('./src/mp/ctf.js'))._ctfDebug(); return c.built && c.flags?.length === 2; }, undefined, 60000);
        await until(R, () => /Capture the flag · step 2\/3/.test(document.querySelector('#net-status div')?.textContent ?? ''), undefined, 20000);
        const ctf = await view(R);
        room().rules.scoreLimit = 50;                                                      // a bot's capture must not end the step under the checks below
        check('rotationSwitchOnClient', toCtf && tdm.cur === 'tdm' && tdm.step === 1 && tdm.steps === 3 && tdm.hostileFire === true && tdm.levelCap === 3 && tdm.arena === null && !tdm.built && /Team deathmatch · step 1\/3/.test(tdm.chip)
            && ctf.cur === 'ctf' && ctf.step === 2 && ctf.team === tdm.team && ctf.arena === 'islands' && ctf.built && ctf.flags.join() === 'home,home' && ctf.bigVisible.every(Boolean) && ctf.wall === true && ctf.masts === 2
            && /Capture the flag · step 2\/3/.test(ctf.chip) && ctf.levelCap === 3 && ctf.hostileFire === false && ctf.notes.includes('Next up: Capture the flag'),
        { tdm: { ...tdm, notes: undefined }, ctf: { ...ctf, notes: ctf.notes } });

        // rotationJoinDuringCtf: the other pilot leaves, a second page joins in the capture-the-flag step. The values come from its
        // WELCOME alone: the room has not switched since (rot.idx still 1), so no MODE reached it
        N.close();
        await untilHere(() => room().players.size === 1, 10000);
        const R2 = await player('?mp=rotation&room=rot&name=Rot2&seed=4242&autostart&invulnerable', 'R2', true, null, port3);
        const joined = await R2.evaluate(async () => {
            const { net } = await import('./src/net/net.js'), { RULES } = await import('./src/game/rules.js');
            return { cur: net.cur, step: net.step, hostileFire: RULES.hostileFire, levelCap: RULES.levelCap, arena: net.arena?.id ?? null };
        });
        const idx = room().rot.idx;
        check('rotationJoinDuringCtf', joined.cur === 'ctf' && joined.step === 2 && joined.hostileFire === false && joined.levelCap === 3 && joined.arena === 'islands' && idx === 1, { joined, idx });

        // the co-op step: the capture-the-flag step is cut short (a draw) → MODE: everyone on the Wing, the flags, the wall and the masts
        // put away, the armed bases back, the wave run on the banner
        const r2Id = await R2.evaluate(async () => (await import('./src/net/net.js')).net.id);
        room().match.ms = 1e9;
        const toCoop = await until(R, async () => (await import('./src/net/net.js')).net.cur === 'coop', undefined, 60000);
        const waving = await until(R, async () => (await import('./src/mp/waveHud.js'))._waveDebug().run?.state === 'wave', undefined, 60000);
        await until(R, () => /Co-op · step 3\/3/.test(document.querySelector('#net-status div')?.textContent ?? ''), undefined, 20000);
        const coop = await view(R);
        check('rotationSwitchCoopOnClient', toCoop && waving && coop.cur === 'coop' && coop.step === 3 && coop.team === 0 && coop.peers.some(([id, t]) => id === r2Id && t === 0) && coop.hostileFire === true && coop.levelCap === 3
            && coop.arena === null && coop.flags === null && coop.bigVisible.every(v => v === false) && coop.wall === false && coop.masts === 0 && coop.wave?.w === 1 && /WAVE 1 \/ 5/.test(coop.wave.text) && !coop.wave.hidden
            && /Co-op · step 3\/3/.test(coop.chip) && coop.notes.includes('Next up: Co-op'), { ...coop, notes: coop.notes });

        // rotationCycleScreen (D-36): the server's SCORE carries the cycle table to the page; the last step's MATCH end with a cycle
        // turns the results panel into the cycle winner screen for its last seconds, and the winner's career gets the bonus once
        // (the same end handled again adds nothing); the Tab scoreboard gains the Cycle section, a pilot without a row drawn with zeros
        const pr = `p${coop.id}`;
        const real = await until(R, async k => { const c = (await import('./src/net/net.js')).net.cycle?.[k]; return !!c && c.k === 1 && c.pts >= 6; }, pr, 30000);
        const cyc = await R.evaluate(async () => {
            const M = await import('./src/mp/match.js'), { net } = await import('./src/net/net.js'), { MP_BONUS } = await import('./src/career/catalog.js'), { careerView } = await import('./src/career/career.js');
            const me = `p${net.id}`, end = { phase: 'end', winner: 0, reason: 'score', score: [1, 0], stats: {}, xp: {}, left: 10500, id: 3, ep: 'cyc',
                cycle: { n: 1, rows: { [me]: { k: 4, d: 1, caps: 2, rets: 0, waves: 3, pts: 28 }, p999: { k: 1, d: 3, caps: 0, rets: 0, waves: 3, pts: 10 } }, winners: [me], bonus: 500, ms: 10000 } };
            const xp = () => careerView().xp, x0 = xp();
            M.handleMatch(end);
            const x1 = xp();
            M.handleMatch(end);                                                            // the same end again: no second bonus
            const x2 = xp();
            // the scoreboard, drawn at once: a live SCORE must not replace the table between setting it and reading it
            const S = await import('./src/mp/scoreboard.js'), was = net.cycle, wasN = net.cycleN;
            net.cycle = end.cycle.rows; net.cycleN = 1;
            S.setScoreboard(true);
            const board = document.getElementById('scoreboard'), rows = [...board.querySelectorAll('.sb-cycle tbody tr')].map(tr => [...tr.cells].map(c => c.textContent));
            const heading = board.querySelector('.sb-cycle h3')?.textContent ?? '';
            S.setScoreboard(false);
            net.cycle = was; net.cycleN = wasN;
            return { gain: [x1 - x0, x2 - x1], bonus: Math.round(500 * MP_BONUS), rows, heading, me: net.name, peer: [...net.peers.values()].map(p => p.name) };
        });
        const screen = await until(R, () => /CYCLE 1 COMPLETE/.test(document.getElementById('match-end')?.textContent ?? '') && /\+500 XP/.test(document.getElementById('match-end')?.textContent ?? '') && !document.getElementById('match-end').hidden, undefined, 20000); // the page turns the results in a 250 ms timer; 20 s as the suite's other waits (08-07)
        const panel = await R.evaluate(() => document.getElementById('match-end').innerText.replace(/\s+/g, ' '));
        check('rotationCycleScreen', real && screen && /CYCLE 1 COMPLETE/.test(panel) && /ROT WINS THE CYCLE/.test(panel) && /\+500 XP/.test(panel) && /Next cycle in/.test(panel) && /28 pts/.test(panel)
            && cyc.gain[0] === cyc.bonus && cyc.gain[1] === 0
            && cyc.heading === 'Cycle 1' && cyc.rows[0]?.[0] === cyc.me && cyc.rows[0][5] === '28' && cyc.rows.some(r => r[0] === cyc.peer[0] && r.slice(1).every(v => v === '0')),
        { real, screen, panel, cyc });
        // rotationNoVoteBox (broken-windows entry 3): a co-op step of a rotation room that is lost opens no vote box — the server
        // holds no vote there, the room moves on; a plain co-op room's box is coopRunVote's
        const vote = await R.evaluate(async () => {
            const M = await import('./src/mp/match.js'), W = await import('./src/mp/waveHud.js');
            M.handleMatch({ phase: 'end', kind: 'run', won: false, lostWave: 3, waves: 5, cleared: 2, reason: 'lost', left: 5000, id: 9, ep: 'nv', stats: {}, xp: {}, medals: {} });
            return { open: W._voteDebug().open, box: !!document.getElementById('run-vote'), results: document.getElementById('match-end').hidden === false };
        });
        check('rotationNoVoteBox', vote.results && !vote.open && !vote.box, vote);
        await R2.context().close();
        await R.context().close();
    }

    // --- Single-player has no level cap (MATCH-06): the same levelling as ever, served by the same server (?sp) -------
    {
        const S = await (await browser.newContext({ viewport: { width: 900, height: 600 } })).newPage();
        S.on('pageerror', e => errors.push(`S: ${e.message}`));
        S.setDefaultTimeout(120000);
        await S.goto(`http://127.0.0.1:${PORT}/?sp&autostart&invulnerable`, { timeout: 120000 });
        await until(S, async () => !(await import('./src/state.js')).state.awaitingStart, undefined, 120000);
        const sp = await S.evaluate(async () => {
            const { state } = await import('./src/state.js'), { addXP } = await import('./src/game/progression.js'), { RULES } = await import('./src/game/rules.js');
            for (let i = 0; i < 20 && state.level < 6; i++) addXP(state.xpToNextLevel - state.xp); // exactly one level each
            return { level: state.level, mult: state.playerDamageMultiplier, maxHP: state.maxHP, cap: RULES.levelCap, mp: new URLSearchParams(location.search).has('mp'),
                keepOut: RULES.keepOut.length, hostileFire: RULES.hostileFire };
        });
        check('levelCapOffInSp', sp.cap === null && !sp.mp && sp.level === 6 && sp.mult === 2.25 && sp.maxHP === 125, sp);
        check('spWorldRulesAtDefaults', !sp.mp && sp.keepOut === 0 && sp.hostileFire === true, { keepOut: sp.keepOut, hostileFire: sp.hostileFire }); // no keep-out, armed bases
        await S.context().close();
    }

    // --- Room picker: the bare address lists a room per mode with players and bots; joining one goes there ----
    const P = await (await browser.newContext({ viewport: { width: 1100, height: 700 } })).newPage();
    P.on('pageerror', e => errors.push(`P: ${e.message}`));
    P.setDefaultTimeout(120000); // every wait and click on this page, not just the ones given a timeout (slow under load)
    await P.goto(`http://127.0.0.1:${PORT}/`, { timeout: 120000 });
    await P.waitForSelector('#mp-rooms .mp-room', { timeout: 120000 });
    const rows = await P.$$eval('#mp-rooms .mp-room', els => els.map(e => e.innerText.replace(/\s+/g, ' ')));
    check('pickerListsEveryMode', ['Team deathmatch · lobby', 'Capture the flag · lobby', 'PvP · lobby', 'Co-op · lobby', 'Shared skies · lobby'].every(t => rows.some(r => r.includes(t))), rows);
    check('pickerShowsRotation', rows.some(r => r.includes('Rotation · lobby') && /now: .* · 1 of 3/.test(r)), rows.filter(r => r.includes('Rotation')));
    check('pickerCountsPlayersAndBots', rows.some(r => r.includes('PvP · probe') && r.includes('2 / 10 players') && r.includes('1 bot')), rows.filter(r => r.includes('probe')));
    if (process.env.SHOT) await P.screenshot({ path: process.env.SHOT });
    await P.click('#mp-rooms .mp-room:has-text("Shared skies · lobby")');
    await P.waitForURL(/room=lobby/, { timeout: 120000 }); // joining reloads the page: slow under load
    const joined = await until(P, async () => { const { net } = await import('./src/net/net.js'); return net.status === 'online' && net.mode === 'skies' && net.room === 'lobby'; }, undefined, 60000);
    check('pickerJoinsRoom', joined);
    await P.context().close();

    // --- Create-room dialog (MATCH-07/08, D-11): the creator's rules ride on the link into HELLO.rules; the list shows them ----
    {
        const ctx = await browser.newContext({ viewport: { width: 1100, height: 700 } });
        const C = await ctx.newPage();
        C.on('pageerror', e => errors.push(`C: ${e.message}`));
        C.setDefaultTimeout(120000);
        await C.goto(`http://127.0.0.1:${PORT}/`, { timeout: 120000 });
        await C.waitForSelector('#mp-rooms .mp-room', { timeout: 120000 });
        await C.selectOption('#mp-rooms .mp-new-mode', 'tdm');
        const shown = await C.$$eval('#mp-rooms .mp-rule', els => els.filter(e => !e.hidden).map(e => e.dataset.rule));
        const hint = await C.textContent('#mp-rooms .mp-caps-hint');
        await C.fill('#mp-new-name', 'uat-rules');
        await C.fill('#mp-rooms .mp-new-sl', '12');
        await C.selectOption('#mp-rooms .mp-new-tl', '5');
        await C.fill('#mp-rooms .mp-new-ts', '3');
        await C.fill('#mp-rooms .mp-new-mh', '6');
        await C.click('#mp-rooms .mp-new-room button[type=submit]');
        await C.waitForURL(/room=uat-rules/, { timeout: 120000 });
        const u = new URL(C.url()), q = k => u.searchParams.get(k);
        const made = await untilHere(() => !!mp.debugRoom('tdm:uat-rules')?.rules, 60000);
        const rules = mp.debugRoom('tdm:uat-rules')?.rules;
        const L = await ctx.newPage(); // the list, seen by a joiner while the creator is in the room
        L.on('pageerror', e => errors.push(`L: ${e.message}`));
        L.setDefaultTimeout(120000);
        await L.goto(`http://127.0.0.1:${PORT}/`, { timeout: 120000 });
        const listedRow = await L.waitForFunction(() => [...document.querySelectorAll('#mp-rooms .mp-room')].some(e => e.innerText.includes('uat-rules')), undefined, { timeout: 60000 }).then(() => true, () => false);
        const row = listedRow ? await L.$$eval('#mp-rooms .mp-room', els => els.map(e => e.innerText.replace(/\s+/g, ' ')).find(t => t.includes('uat-rules'))) : '';
        check('createRoomDialog', JSON.stringify(shown) === JSON.stringify(['sl', 'tl', 'ts', 'mh']) && /5 a side · 10 humans/.test(hint ?? '')
            && q('mode') === null && q('mp') === 'tdm' && q('sl') === '12' && q('tl') === '5' && q('ts') === '3' && q('mh') === '6' && made
            && JSON.stringify(rules) === JSON.stringify({ scoreLimit: 12, timeLimitMs: 300000, teamSize: 3, maxHumans: 6 })
            && row.includes('12 kills') && row.includes('5 min') && row.includes('3 v 3') && row.includes('/ 6 players'), { shown, hint, url: u.search, rules, row });
        await ctx.close();
    }

    // coopCreateRoomDialog (D-20, D-22, D-23, T-04-31): a co-op room's form is its run — waves (5 … 8, 6 to start from), lone
    // wolf, difficulty — then the wing's size and max humans, never more humans than the wing has places; the link carries
    // wv / lw / df into HELLO.rules, the server's clamp decides, and the list reads '7 waves · lone wolf · Hard'.
    // ctfCreateRoomLabel (MATCH-07's dialog): capture the flag counts captures — the field says so, 1 … 10, three captures and
    // ten minutes to start from (thirty kills and eight minutes again for TDM) — and its row reads '5 captures · 10 min · 5 v 5'
    {
        const ctx = await browser.newContext({ viewport: { width: 1100, height: 700 } });
        /** A page on the room picker (the bare address). */
        const picker = async tag => {
            const page = await ctx.newPage();
            page.on('pageerror', e => errors.push(`${tag}: ${e.message}`));
            page.setDefaultTimeout(120000);
            await page.goto(`http://127.0.0.1:${PORT}/`, { timeout: 120000 });
            await page.waitForSelector('#mp-rooms .mp-room', { timeout: 120000 });
            return page;
        };
        /** The list row naming `name`, as text ('' when it never shows). */
        const rowOf = async (page, name) => {
            const listed = await page.waitForFunction(n => [...document.querySelectorAll('#mp-rooms .mp-room')].some(e => e.innerText.includes(n)), name, { timeout: 60000 }).then(() => true, () => false);
            return listed ? page.$$eval('#mp-rooms .mp-room', (els, n) => els.map(e => e.innerText.replace(/\s+/g, ' ')).find(t => t.includes(n)), name) : '';
        };
        /** The form as it stands: the fields on show, and what the run's and the limits' fields hold. */
        const formOf = page => page.evaluate(() => {
            const q = sel => document.querySelector(`#mp-rooms ${sel}`), opts = sel => [...q(sel).options].map(o => o.textContent).join('|');
            return { shown: [...document.querySelectorAll('#mp-rooms .mp-rule')].filter(e => !e.hidden).map(e => e.dataset.rule).join(), label: q('.mp-sl-label').textContent, sl: q('.mp-new-sl').value, slMax: q('.mp-new-sl').max,
                tl: q('.mp-new-tl').value, wv: q('.mp-new-wv').value, waves: opts('.mp-new-wv'), lw: q('.mp-new-lw').value, lone: opts('.mp-new-lw'), df: q('.mp-new-df').value, tiers: opts('.mp-new-df'),
                ts: q('.mp-new-ts').value, mh: q('.mp-new-mh').value, mhMax: q('.mp-new-mh').max };
        });
        const R = await picker('R');
        await R.selectOption('#mp-rooms .mp-new-mode', 'coop');
        const coopForm = await formOf(R);
        await R.selectOption('#mp-rooms .mp-new-wv', '7');
        await R.selectOption('#mp-rooms .mp-new-lw', '1');
        await R.selectOption('#mp-rooms .mp-new-df', '1');
        await R.fill('#mp-rooms .mp-new-ts', '4');
        await R.fill('#mp-rooms .mp-new-mh', '9');                              // more humans than the wing has places: the form clamps it to 4, as the server would
        await R.fill('#mp-new-name', 'uat-run');
        await R.click('#mp-rooms .mp-new-room button[type=submit]');
        await R.waitForURL(/room=uat-run/, { timeout: 120000 });
        const ru = new URL(R.url()), rq = k => ru.searchParams.get(k);
        const coopMade = await untilHere(() => !!mp.debugRoom('coop:uat-run')?.rules, 60000), coopRules = mp.debugRoom('coop:uat-run')?.rules;
        const L2 = await picker('L2');
        const coopRow = await rowOf(L2, 'uat-run'), lobbyRow = await rowOf(L2, 'Co-op · lobby');
        check('coopCreateRoomDialog', coopForm.shown === 'wv,lw,df,ts,mh' && coopForm.wv === '6' && coopForm.waves === '5|6|7|8' && coopForm.lw === '0' && coopForm.lone === 'Bots fill the wing|Humans only (+1 life each)'
            && coopForm.df === '0' && coopForm.tiers === 'Normal|Hard|Expert' && coopForm.ts === '5' && coopForm.mh === '5' && coopForm.mhMax === '5' // one team: as many humans as the wing has places
            && rq('mp') === 'coop' && rq('wv') === '7' && rq('lw') === '1' && rq('df') === '1' && rq('ts') === '4' && rq('mh') === '4' && rq('sl') === null && rq('tl') === null && coopMade
            // the score limit is this test server's default (its `match` option; a production server's is MATCH's 30): co-op never reads it
            && JSON.stringify(coopRules) === JSON.stringify({ scoreLimit: 1000, timeLimitMs: 0, teamSize: 4, maxHumans: 4, waves: 7, loneWolf: true, difficulty: 1 })
            && coopRow.includes('7 waves · lone wolf · Hard') && coopRow.includes('/ 4 players') && !/kill/i.test(coopRow) && coopRow.includes('Waves of server bots')
            && lobbyRow.includes('6 waves · Normal') && !/kill|lone wolf/i.test(lobbyRow), { coopForm, url: ru.search, coopRules, coopRow, lobbyRow });
        // … and from that list page a capture-the-flag room: the same score field, now captures. The form passes through
        // co-op on the way (a wing of five has five places): max humans, left at its maximum, is two teams' again
        await L2.selectOption('#mp-rooms .mp-new-mode', 'coop');
        const viaCoop = (await formOf(L2)).mh;
        await L2.selectOption('#mp-rooms .mp-new-mode', 'ctf');
        const ctfForm = await formOf(L2);
        await L2.selectOption('#mp-rooms .mp-new-mode', 'tdm');                 // TDM's own limits again …
        const tdmForm = await formOf(L2);
        await L2.selectOption('#mp-rooms .mp-new-mode', 'ctf');                 // … and back
        await L2.fill('#mp-rooms .mp-new-sl', '50');
        await L2.locator('#mp-rooms .mp-new-sl').dispatchEvent('change');       // more captures than a match may have: clamped to 10
        const ctfClamped = (await formOf(L2)).sl;
        await L2.fill('#mp-rooms .mp-new-sl', '5');
        await L2.fill('#mp-new-name', 'uat-ctf');
        await L2.click('#mp-rooms .mp-new-room button[type=submit]');
        await L2.waitForURL(/room=uat-ctf/, { timeout: 120000 });
        const cu = new URL(L2.url()), cq = k => cu.searchParams.get(k);
        const ctfMade = await untilHere(() => !!mp.debugRoom('ctf:uat-ctf')?.rules, 60000), ctfRules = mp.debugRoom('ctf:uat-ctf')?.rules;
        const L3 = await picker('L3');
        const ctfRow = await rowOf(L3, 'uat-ctf');
        check('ctfCreateRoomLabel', ctfForm.shown === 'sl,tl,ts,mh' && ctfForm.label === 'Captures' && ctfForm.slMax === '10' && ctfForm.sl === '3' && ctfForm.tl === '10' && viaCoop === '5' && ctfForm.mh === '10' && ctfForm.mhMax === '10'
            && tdmForm.label === 'Score limit' && tdmForm.slMax === '200' && tdmForm.sl === '30' && tdmForm.tl === '8' && tdmForm.mhMax === '10' && ctfClamped === '10'
            && cq('mp') === 'ctf' && cq('sl') === '5' && cq('tl') === '10' && cq('ts') === '5' && cq('mh') === '10' && cq('wv') === null && ctfMade
            && JSON.stringify(ctfRules) === JSON.stringify({ scoreLimit: 5, timeLimitMs: 600000, teamSize: 5, maxHumans: 10, map: 'islands' }) // (capture the flag is played on the islands only)
            && ctfRow.includes('5 captures · 10 min · 5 v 5') && !/kill/i.test(ctfRow), { viaCoop, ctfForm, tdmForm, ctfClamped, url: cu.search, ctfRules, ctfRow });
        await ctx.close();
    }

    // --- The room picker by gamepad alone (D-10): D-pad to a room, confirm joins it; the create-room form by D-pad -------
    // The picker is multiplayer's own dialog; the game's menu navigation (game/session.js) finds it as the dialog on
    // top. The pad only moves the focus, steps a field and clicks: joining goes through the row's own click.
    {
        const ctx = await browser.newContext({ viewport: { width: 1100, height: 700 } });
        const D = await ctx.newPage();
        D.on('pageerror', e => errors.push(`D: ${e.message}`));
        D.setDefaultTimeout(120000);
        await D.addInitScript(id => { // one standard-mapped gamepad the page can read (as in browser-probes.mjs)
            const pad = { id, index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
            navigator.getGamepads = () => [pad, null, null, null];
            window.__press = (button, on = true) => { Object.assign(pad.buttons[button], { pressed: on, touched: on, value: on ? 1 : 0 }); };
        }, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)');
        await D.goto(`http://127.0.0.1:${PORT}/`, { timeout: 120000 });
        await D.waitForSelector('#mp-rooms .mp-room', { timeout: 120000 });
        await D.waitForFunction(() => !document.getElementById('splash-screen'), undefined, { timeout: 120000 });
        /** One press of a pad button through the game's own frame loop (two frames down, two frames up); then what has the focus. */
        const tap = button => D.evaluate(async button => {
            const frames = async n => { for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r)); };
            if (button !== null) { window.__press(button); await frames(2); window.__press(button, false); await frames(2); }
            const el = document.activeElement;
            return {
                room: el?.closest?.('.mp-room')?.querySelector('.mp-room-title')?.textContent ?? null,
                field: el?.id || (typeof el?.className === 'string' ? el.className : '') || el?.tagName || null,
                inPicker: !!el?.closest?.('#mp-rooms'),
                mode: document.querySelector('#mp-rooms .mp-new-mode')?.value ?? null,
                rules: [...document.querySelectorAll('#mp-rooms .mp-rule')].filter(e => !e.hidden).map(e => e.dataset.rule).join(),
                awaiting: window.__state?.awaitingStart ?? null,
            };
        }, button);
        /** D-pad down until `found(focus)` (thirty presses at most). */
        const downTo = async found => {
            let now = await tap(null), presses = 0;
            for (; presses < 30 && !found(now); presses++) now = await tap(13);
            return { ...now, presses };
        };
        await D.evaluate(async () => { window.__state = (await import('./src/state.js')).state; });
        const first = await tap(null);                       // the picker has focused its first open room
        const startPressed = await tap(9);                   // Start does not begin a flight underneath the picker
        // the create-room form: reach the game-mode select with the D-pad, change it with D-pad right (left at its last option)
        const onMode = await downTo(f => f.field.includes('mp-new-mode'));
        const last = await D.$eval('#mp-rooms .mp-new-mode', el => el.selectedIndex === el.options.length - 1);
        const stepped = await tap(last ? 14 : 15);
        const fields = { tdm: 'sl,tl,ts,mh', ctf: 'sl,tl,ts,mh', pvp: 'sl,tl,mh', coop: 'wv,lw,df,ts,mh', skies: 'mh' }; // the rule fields each mode shows: the form's own change handler ran
        check('padCreateRoomAdjust', onMode.field.includes('mp-new-mode') && onMode.inPicker && !!stepped.mode && stepped.mode !== onMode.mode && stepped.rules === fields[stepped.mode]
            && stepped.field.includes('mp-new-mode'), { presses: onMode.presses, from: [onMode.mode, onMode.rules], to: [stepped.mode, stepped.rules] });
        // on to the Shared skies room, and join it with the confirm button
        const onRoom = await downTo(f => !!f.room?.includes('Shared skies · lobby'));
        await D.evaluate(() => { window.__press(0); });
        const went = await D.waitForURL(/room=lobby/, { timeout: 120000 }).then(() => true, () => false);
        const online = went && await until(D, async () => { const { net } = await import('./src/net/net.js'); return net.status === 'online' && net.mode === 'skies' && net.room === 'lobby'; }, undefined, 60000);
        check('padRoomPicker', !!first.room && first.inPicker && startPressed.awaiting === true && startPressed.inPicker
            && !!onRoom.room?.includes('Shared skies · lobby') && went && online && new URL(D.url()).searchParams.get('mp') === 'skies',
        { first: first.room, awaiting: startPressed.awaiting, room: onRoom.room, presses: onRoom.presses, url: new URL(D.url()).search, online });
        await ctx.close();
    }

    // --- The rotation builder (MATCH-05, D-34): the modes as blocks, then each one's rules ------------------------------------
    // rotationBuilderByPad: a gamepad alone — the mode select to 'rotation' (the rule fields go, the button reads 'Arrange & join'),
    // a fourth block from the palette, block 1 down, the fourth removed, Next, a number stepped with D-pad right, Create — and the
    // link carries rot= for the order and the number. rotationBuilderByPointer: the same blocks by the mouse, a block dragged by its
    // grip above the first, Esc leaves the builder and the picker is back
    {
        const ctx = await browser.newContext({ viewport: { width: 1100, height: 700 } });
        const D = await ctx.newPage();
        D.on('pageerror', e => errors.push(`BD: ${e.message}`));
        D.setDefaultTimeout(120000);
        await D.addInitScript(id => { // one standard-mapped gamepad the page can read (as in browser-probes.mjs)
            const pad = { id, index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
            navigator.getGamepads = () => [pad, null, null, null];
            window.__press = (button, on = true) => { Object.assign(pad.buttons[button], { pressed: on, touched: on, value: on ? 1 : 0 }); };
        }, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)');
        await D.goto(`http://127.0.0.1:${PORT}/`, { timeout: 120000 });
        await D.waitForSelector('#mp-rooms .mp-room', { timeout: 120000 });
        await D.waitForFunction(() => !document.getElementById('splash-screen'), undefined, { timeout: 120000 });
        /** One press of a pad button through the game's frame loop (two frames down, two up); then what has the focus. */
        const tap = button => D.evaluate(async button => {
            const frames = async n => { for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r)); };
            if (button !== null) { window.__press(button); await frames(2); window.__press(button, false); await frames(2); }
            const el = document.activeElement, item = el?.closest?.('.rot-item');
            return { text: el?.textContent ?? '', cls: typeof el?.className === 'string' ? el.className : '', tag: el?.tagName ?? '', item: item ? [...item.parentElement.children].indexOf(item) : null,
                inRot: !!el?.closest?.('#mp-rot'), inRooms: !!el?.closest?.('#mp-rooms'), mode: document.querySelector('#mp-rooms .mp-new-mode')?.value ?? null,
                rules: [...document.querySelectorAll('#mp-rooms .mp-rule')].filter(e => !e.hidden).map(e => e.dataset.rule).join(), value: el?.value ?? null };
        }, button);
        /** D-pad down (13) or up (12) until `found(focus)` — thirty presses at most. */
        const walk = async (dir, found) => { let now = await tap(null), n = 0; for (; n < 30 && !found(now); n++) now = await tap(dir); return { ...now, presses: n }; };
        const order = () => D.$$eval('#mp-rot .rot-block', els => els.map(e => e.textContent.replace(/^\d+\. /, '')));
        await D.fill('#mp-new-name', 'padrot');
        await walk(13, f => f.cls.includes('mp-new-mode'));
        let at = await tap(null);
        for (let i = 0; i < 8 && at.mode !== 'rotation'; i++) at = await tap(15);       // D-pad right: the next game mode, rotation last
        const formShown = { mode: at.mode, rules: at.rules, submit: await D.$eval('#mp-rooms .mp-new-room button[type=submit]', b => b.textContent) };
        await walk(13, f => f.text === 'Arrange & join');
        await tap(0);                                                                    // confirm: the builder opens over the picker
        const opened = await D.waitForSelector('#mp-rot .rot-block', { timeout: 30000 }).then(() => true, () => false);
        const active = await tap(null);
        const start = await order();
        await walk(13, f => f.text === '+ Co-op');
        await tap(0);                                                                    // a fourth block
        const four = await order();
        await walk(12, f => f.text === '▶' && f.item === 0);
        await tap(0);                                                                    // block 1 one place down: TDM and CTF swap
        const swapped = await order();
        await walk(13, f => f.text === '✕' && f.item === 3);
        await tap(0);                                                                    // the fourth is removed
        const three = await order();
        await walk(13, f => f.text === 'Next');
        await tap(0);                                                                    // the rules, one fieldset a block
        const fieldsets = await D.$$eval('#mp-rot .rot-fs', els => els.map(e => e.querySelector('legend').textContent));
        const onCaptures = await tap(null);
        const label = await D.$eval('#mp-rot .rot-fs:first-of-type .mp-sl-label', e => e.textContent);
        const stepped = await tap(15);                                                   // D-pad right on the captures: 3 → 4
        await walk(13, f => f.text === 'Create & join');
        await D.evaluate(() => { window.__press(0); });                                  // confirm: the page leaves for the new room — no frames to wait for
        const went = await D.waitForURL(/room=padrot/, { timeout: 120000 }).then(() => true, () => false);
        const link = new URL(D.url()), steps = decodeRotation(link.searchParams.get('rot') ?? '');
        const made = await untilHere(() => !!mp.debugRoom('rotation:padrot')?.rot, 60000);
        check('rotationBuilderByPad', formShown.mode === 'rotation' && formShown.rules === '' && formShown.submit === 'Arrange & join' && opened && active.inRot && !active.inRooms
            && start.join() === 'Team deathmatch,Capture the flag,Co-op' && four.join() === 'Team deathmatch,Capture the flag,Co-op,Co-op' && swapped.join() === 'Capture the flag,Team deathmatch,Co-op,Co-op'
            && three.join() === 'Capture the flag,Team deathmatch,Co-op' && fieldsets.join() === '1. Capture the flag,2. Team deathmatch,3. Co-op' && onCaptures.cls.includes('mp-new-sl') && label === 'Captures' && stepped.value === '4'
            && went && steps?.map(x => x.mode).join() === 'ctf,tdm,coop' && steps[0].rules.sl === 4 && made && mp.debugRoom('rotation:padrot').rot.steps.map(x => x.mode).join() === 'ctf,tdm,coop',
        { formShown, opened, active, start, four, swapped, three, fieldsets, label, stepped: stepped.value, link: link.search, steps, made });
        await ctx.close();

        const ctx2 = await browser.newContext({ viewport: { width: 1100, height: 700 } });
        const M = await ctx2.newPage();
        M.on('pageerror', e => errors.push(`BM: ${e.message}`));
        M.setDefaultTimeout(120000);
        await M.goto(`http://127.0.0.1:${PORT}/`, { timeout: 120000 });
        await M.waitForSelector('#mp-rooms .mp-room', { timeout: 120000 });
        await M.selectOption('#mp-rooms .mp-new-mode', 'rotation');
        await M.fill('#mp-new-name', 'dragrot');
        await M.click('#mp-rooms .mp-new-room button[type=submit]');
        await M.waitForSelector('#mp-rot .rot-block', { timeout: 30000 });
        const names = () => M.$$eval('#mp-rot .rot-block', els => els.map(e => e.textContent.replace(/^\d+\. /, '')));
        const before = await names();
        const grip = async n => { const b = await M.locator(`#mp-rot .rot-item:nth-child(${n}) .rot-grip`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
        const from = await grip(3), to = await grip(1);
        await M.mouse.move(from.x, from.y);
        await M.mouse.down();
        await M.mouse.move(to.x, to.y - 12, { steps: 8 });                                 // above the first block's middle
        const lifted = await M.$eval('#mp-rot .rot-item.dragging', e => e.style.transform !== '').catch(() => false);
        await M.mouse.up();
        const dragged = await names(), dropped = await M.$$eval('#mp-rot .rot-item.dragging', els => els.length);
        await M.keyboard.press('Escape');                                                 // back out of the builder: the picker is there again
        const gone = await M.waitForSelector('#mp-rot', { state: 'detached', timeout: 10000 }).then(() => true, () => false);
        const picker = await M.evaluate(() => { const r = document.getElementById('mp-rooms'); return { inert: r.inert, visible: getComputedStyle(r).visibility !== 'hidden', name: document.getElementById('mp-new-name').value }; });
        check('rotationBuilderByPointer', before.join() === 'Team deathmatch,Capture the flag,Co-op' && lifted && dragged.join() === 'Co-op,Team deathmatch,Capture the flag' && dropped === 0
            && gone && !picker.inert && picker.visible && picker.name === 'dragrot' && !(await M.url()).includes('room=dragrot'), { before, lifted, dragged, dropped, gone, picker });
        await ctx2.close();
    }

    // --- Pages: a page from another origin under /VibePilot/, opened with ?mp=ws://<server>/ (HOST-04, D-09) ----------
    // The picker lists that server's rooms, its links keep the path and the server, the page joins and uploads its world
    pages = await pagesHost();
    const pagesOrigin = `http://127.0.0.1:${pages.address().port}`;
    mp2 = await startMpServer({ port: 0, log: () => {}, allowedOrigins: [pagesOrigin] });
    const server2 = `ws://127.0.0.1:${mp2.port}/`;
    const W = await (await browser.newContext({ viewport: { width: 1100, height: 700 } })).newPage();
    W.on('pageerror', e => errors.push(`W: ${e.message}`));
    W.setDefaultTimeout(120000);
    await W.goto(`${pagesOrigin}/VibePilot/index.html?mp=${server2}`, { timeout: 120000 });
    const listed = await W.waitForFunction(() => document.querySelectorAll('#mp-rooms .mp-room').length >= 4, undefined, { timeout: 120000 }).then(() => true, () => false);
    const gRows = listed ? await W.$$eval('#mp-rooms .mp-room', els => els.map(e => e.innerText.replace(/\s+/g, ' '))) : [];
    check('pagesRoomPickerCrossOrigin', listed && gRows.some(r => r.includes('Team deathmatch · lobby')), gRows);
    await W.click('#mp-rooms .mp-room:has-text("Team deathmatch · lobby")');
    await W.waitForURL(/room=lobby/, { timeout: 120000 });
    const link = new URL(W.url());
    check('pagesRoomLinkKeepsPath', link.origin === pagesOrigin && link.pathname === '/VibePilot/index.html' && link.searchParams.get('mp') === server2
        && link.searchParams.get('mode') === 'tdm' && link.searchParams.get('room') === 'lobby', link.href);
    const gOnline = await until(W, async () => { const { net } = await import('./src/net/net.js'); return net.status === 'online' && net.mode === 'tdm' && net.room === 'lobby'; }, undefined, 120000);
    check('pagesJoinsCrossOrigin', gOnline && new URL(W.url()).pathname === '/VibePilot/index.html', W.url());
    check('pagesManifestCrossOrigin', await untilHere(() => mp2.debugRoom('tdm:lobby')?.world.ready, 60000));
    await W.context().close();
} catch (e) {
    failures++;
    console.log(`FAIL exception ${e.message}`);
}
check('noPageErrors', errors.length === 0, errors.slice(0, 5));
await browser.close();
await mp.close();
await mp2?.close();
await mp3?.close();
await new Promise(r => pages ? pages.close(r) : r());
console.log(failures ? `${failures} failure(s)` : 'all passed');
process.exit(failures ? 1 : 0);

