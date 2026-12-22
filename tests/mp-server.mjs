// Multiplayer server tests (server/server.mjs + src/net/protocol.js). No browser needed.
//   npm run test:mp
import { request as httpRequest } from 'node:http';
import { WebSocket } from 'ws';
import { startMpServer } from '../server/server.mjs';
import { clientIp } from '../server/geo.mjs';
import { BOSS_KINDS, BOSS_RULES, COOP_XP, CTF_XP, LIMITS, MODES, MSG, PROTOCOL_VERSION, PVP_DAMAGE, PVP_KILL_XP, RESPAWN, VOTE_OPTIONS, WORLD, decode, encode, maxHpAtLevel, spawnSlot, teamSpawn, RADIO_IDS } from '../src/net/protocol.js';
import { COOP, composeWave, gradeRun, waveBudget } from '../src/net/coopRun.js';
import { ARENAS, arenaSpawn, flagPole, zoneOf } from '../src/net/arena.js';
import { FLAG } from '../src/net/teamFlag.js';
import { manifestHash } from '../src/net/hash.js';
import { heightAt as simHeightAt } from '../src/sim/heightField.js';
import { BOT_SLOTS } from '../server/sim/botDirector.mjs';
import { BOT_HIT_BUDGET_PER_S, BOT_XP, RAM_RANGE } from '../server/sim/roomSim.mjs';
import { RIVAL, groundLevel, waterLevel } from '../src/config.js';

/** Servers whose checks are not about the match lifecycle: no warmup, a score limit nobody reaches, no time limit (Pitfall 6). */
const NO_LIFECYCLE = { warmupMs: 0, scoreLimit: 1000, timeLimitMs: 0 };
const srv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE }); // rooms go as soon as they empty (roomsCleanedUp)
const WS = `ws://127.0.0.1:${srv.port}`, HTTP = `http://127.0.0.1:${srv.port}`;
const wait = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };

/** Connect and say hello; resolves with { ws, inbox, first } once WELCOME or REJECT arrives. */
function client(hello, url = WS) {
    return new Promise(done => {
        const ws = new WebSocket(url), inbox = [];
        ws.on('message', raw => {
            const m = JSON.parse(raw); inbox.push(m);
            if (m.t === MSG.WELCOME || m.t === MSG.REJECT) done({ ws, inbox, first: m });
        });
        ws.on('open', () => ws.send(encode(MSG.HELLO, { v: PROTOCOL_VERSION, mode: 'skies', room: 'test', name: 'A', seed: 111, ...hello })));
    });
}
const got = (c, t) => c.inbox.filter(m => m.t === t);
const until = async (fn, ms = 2000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(20)) if (fn()) return true; return false; };
let pingSeq = 0;
/** Every message `c` sent before this has been handled once its PONG is back (the server handles one socket in order). */
const barrier = async c => { const n = ++pingSeq; c.ws.send(encode(MSG.PING, { c: n })); return until(() => got(c, MSG.PONG).some(p => p.c === n), 5000); };
/**
 * `killer`'s HIT on `victim`, then `victim`'s DOWN naming `killer` — sent only once the HIT has been relayed to `victim` (the
 * server holds it then: no race between the two sockets, WR-05); resolves once the DOWN has been handled.
 */
const hitThenDown = async (killer, victim, { w = 'bullet', dmg = 4 } = {}) => {
    const n = got(victim, MSG.HIT).length;
    killer.ws.send(encode(MSG.HIT, { target: victim.first.id, dmg, w }));
    await until(() => got(victim, MSG.HIT).length > n, 5000);
    victim.ws.send(encode(MSG.DOWN, { by: killer.first.id }));
    await barrier(victim);
};
/** Players `cs` of a debug room alive again (their respawn timer cut short, no LIMITS.respawnMs wait). */
const revive = async (room, ...cs) => {
    for (const c of cs.map(p => room.players.get(p.first.id))) if (c && !c.alive) { c.respawnAt = 0; await until(() => c.alive, 3000); }
};
/** The room's current match phase runs out at its next tick: the tests drive long phases instead of racing a short clock (WR-05). */
const expire = room => { room.match.ms = 1e9; };
/** The next WORLD_NEED token after the n already received. */
const nextToken = async (c, n) => { await until(() => got(c, MSG.WORLD_NEED).length > n); return got(c, MSG.WORLD_NEED)[n]?.token; };
/** A height field as the client sends it (Int16 decimetres, base64) and as the client samples it (Float32). */
const field = (x0, z0, nx, nz, fn) => {
    const h = new Float32Array(nx * nz), buf = Buffer.alloc(nx * nz * 2);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; h[k] = fn(i, j); buf.writeInt16LE(Math.round(h[k] * WORLD.heightScale), k * 2); }
    return { wire: { x0, z0, nx, nz, h: buf.toString('base64') }, float: { x0, z0, nx, nz, h } };
};
/** A World Manifest for a room (the shape src/mp/worldManifest.js uploads). */
const manifest = (seed, mode, fields, units) => ({ v: WORLD.version, seed, mode, fields: fields.map(f => f.wire), units,
    pickups: { collectibles: [[1.25, 40, -3.5], [100, 60.4, 220]], markers: [[-5, 6, 7]] } });
/** POST /world on the server at `http`. */
const postWorld = (http, room, token, body) => fetch(`${http}/world?room=${encodeURIComponent(room)}${token === undefined ? '' : `&token=${token}`}`,
    { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body }).then(async r => ({ status: r.status, cors: r.headers.get('access-control-allow-origin'), body: await r.json().catch(() => null) }));
const lastSnap = c => got(c, MSG.SNAP).at(-1);
const inSnap = (c, id) => lastSnap(c)?.players.find(p => p.id === id);
/** A STATE a hair further on from `c`'s spawn each call: a fresh report, without which the server bots can't hit `c`, so it
 * can't hit them either (WR-05). */
const report = c => { c.moves = (c.moves ?? 0) + 1; const [x, y, z] = c.first.spawn.p; c.ws.send(encode(MSG.STATE, { p: [x, y, z + 0.05 * c.moves], q: c.first.spawn.q, s: 0.5, hp: 100 })); };

// Static game files: only the public ones
const status = async path => (await fetch(HTTP + path)).status;
check('servesGame', await status('/') === 200 && await status('/src/main.js') === 200 && await status('/three.module.min.js') === 200);
const bare = await fetch(`${HTTP}/?room=x`, { redirect: 'manual' });
check('bareAddressOpensMultiplayer', bare.status === 302 && bare.headers.get('location') === '/?room=x&mp=tdm', bare.headers.get('location'));
check('singlePlayerOptOut', (await fetch(`${HTTP}/?sp`, { redirect: 'manual' })).status === 200);
check('hidesPrivate', await status('/package.json') === 404 && await status('/server/server.mjs') === 404 && await status('/.git/config') === 404 && await status('/src/../package.json') === 404);

// Rooms, seeds, spawn slots
const a = await client({ name: 'Alpha', seed: 111 });
const b = await client({ name: 'Bravo', seed: 222 });
check('welcome', a.first.t === MSG.WELCOME && a.first.seed === 111 && a.first.slot === 0 && a.first.players.length === 0);
check('roomSeed', b.first.seed === 111 && b.first.players[0]?.name === 'Alpha', b.first.seed);
check('spawnSlots', b.first.slot === 1 && JSON.stringify(b.first.spawn) === JSON.stringify(spawnSlot(1)), b.first.spawn);
await wait(120);
check('joinBroadcast', got(a, MSG.JOIN)[0]?.name === 'Bravo' && got(a, MSG.JOIN)[0]?.slot === 1);

// Server-owned state: reports are validated, then everyone gets one snapshot per tick
check('snapshots', got(a, MSG.SNAP).length >= 1 && lastSnap(a).players.length === 2 && typeof lastSnap(a).time === 'number');
const [sx, sy, sz] = spawnSlot(0).p;
a.ws.send(encode(MSG.STATE, { p: [sx, sy, sz + 5], q: [0, 0, 0, 1], s: 0.5, hp: 90 }));
await wait(120);
check('stateAccepted', inSnap(b, a.first.id)?.p[2] === sz + 5 && inSnap(b, a.first.id)?.hp === 90, inSnap(b, a.first.id));
check('noDirectRelay', got(b, MSG.STATE).length === 0);
for (let i = 0; i < 3; i++) a.ws.send(encode(MSG.STATE, { p: [sx + 900, sy, sz], q: [0, 0, 0, 1], s: 0.5, hp: 90 })); // teleport
await wait(120);
check('teleportRejected', inSnap(b, a.first.id)?.p[0] === sx, inSnap(b, a.first.id)?.p);
check('correctSent', got(a, MSG.CORRECT)[0]?.p[2] === sz + 5, got(a, MSG.CORRECT));
a.ws.send(encode(MSG.STATE, { p: [sx, sy, 99999], q: [0, 0, 0, 1] }));
await wait(80);
check('outOfBoundsRejected', inSnap(b, a.first.id)?.p[2] === sz + 5);
// CR-01: the bots aim at accepted poses, so a rotation must be one and a speed a plane's
a.ws.send(encode(MSG.STATE, { p: [sx, sy, sz + 6], q: [0, 0, 0, 1000], s: 0.5, hp: 90 }));  // not a rotation: dropped
await wait(80);
check('nonUnitRotationRejected', inSnap(b, a.first.id)?.p[2] === sz + 5, inSnap(b, a.first.id)?.p);
a.ws.send(encode(MSG.STATE, { p: [sx, sy, sz + 6], q: [0, 0, 0, 1.25], s: 1e308, hp: 90 })); // speed clamped, rotation normalised
await wait(120);
{
    const me = inSnap(b, a.first.id);
    check('speedClampedRotationNormalised', me?.p[2] === sz + 6 && me.s > 0 && me.s <= 0.8 * 1.8 + 1e-9 && JSON.stringify(me.q) === '[0,0,0,1]', me);
}

// Shots for the others' screens: the gun flag rides in snapshots; FIRE is checked and relayed
a.ws.send(encode(MSG.STATE, { p: [sx, sy, sz + 8], q: [0, 0, 0, 1], s: 0.5, hp: 90, f: 1 }));
await wait(120);
check('gunFlagInSnap', inSnap(b, a.first.id)?.f === 1);
a.ws.send(encode(MSG.STATE, { p: [sx, sy, sz + 8], q: [0, 0, 0, 1], s: 0.5, hp: 90, f: 7 }));
await wait(120);
check('laserFlagInSnap', inSnap(b, a.first.id)?.f === 3); // gun + laser; unknown bits dropped
a.ws.send(encode(MSG.FIRE, { w: 'missile', p: [sx - 5, sy, sz + 8], p2: [sx + 5, sy, sz + 8], d: [0, 0, 1], tg: b.first.id }));
a.ws.send(encode(MSG.FIRE, { w: 'nuke', p: [sx, sy, sz + 8] }));          // unknown weapon
a.ws.send(encode(MSG.FIRE, { w: 'flare', p: [sx + 500, sy, sz] }));       // far from the shooter
a.ws.send(encode(MSG.FIRE, { w: 'flare', p: [sx, sy, sz + 8], tg: 999 })); // unknown target is dropped, shot kept
await wait(80);
const fires = got(b, MSG.FIRE);
check('fireRelayed', fires.length === 2 && fires[0].w === 'missile' && fires[0].from === a.first.id && fires[0].tg === b.first.id && fires[0].p2 && fires[1].w === 'flare' && !('tg' in fires[1]) && got(a, MSG.FIRE).length === 0, fires);

// Life: DOWN → dead in snapshots → SPAWN at the slot after respawnMs, alive again
b.ws.send(encode(MSG.DOWN, {}));
await wait(120);
check('downInSnap', inSnap(a, b.first.id)?.alive === false);
b.ws.send(encode(MSG.STATE, { p: [0, 0, 0], q: [0, 0, 0, 1] }));
await wait(LIMITS.respawnMs);
const sp = got(b, MSG.SPAWN)[0], slot1 = spawnSlot(1).p, dist = sp && Math.hypot(sp.p[0] - slot1[0], sp.p[2] - slot1[2]);
check('respawnNearSlot', got(b, MSG.SPAWN).length === 1 && dist >= RESPAWN.min - 0.1 && dist <= RESPAWN.max + 0.1 && sp.p[1] >= RESPAWN.minY && sp.p[1] <= RESPAWN.maxY && inSnap(a, b.first.id)?.alive === true, { dist, y: sp?.p[1] });
check('downBroadcast', got(a, MSG.DOWN)[0]?.id === b.first.id && got(a, MSG.DOWN)[0]?.by === null);

// PvP hits are skies no-ops, routed to the target in pvp
a.ws.send(encode(MSG.HIT, { target: b.first.id, dmg: 10 }));
const p1 = await client({ mode: 'pvp', room: 'duel', name: 'P1' });
const p2 = await client({ mode: 'pvp', room: 'duel', name: 'P2' });
const p3 = await client({ mode: 'pvp', room: 'duel', name: 'P3' });
p1.ws.send(encode(MSG.HIT, { target: p2.first.id, dmg: 999, w: 'bullet' }));
p1.ws.send(encode(MSG.HIT, { target: p2.first.id, dmg: 30, w: 'laser' })); // unknown weapon: dropped
await wait(80);
check('skiesNoHits', got(b, MSG.HIT).length === 0);
check('pvpHitRouted', got(p2, MSG.HIT).length === 1 && got(p2, MSG.HIT)[0].dmg === PVP_DAMAGE.bullet && got(p2, MSG.HIT)[0].from === p1.first.id && got(p3, MSG.HIT).length === 0, got(p2, MSG.HIT));
p2.ws.send(encode(MSG.DOWN, { by: p1.first.id }));
await wait(80);
// Shared enemies (pvp/coop rooms): hits relayed, totals kept for late joiners; notifications relayed with sender
p1.ws.send(encode(MSG.UNIT_HIT, { n: 'g12', dmg: 15, w: 'bullet' }));
p1.ws.send(encode(MSG.UNIT_HIT, { n: 'g12', dmg: 5, w: 'bullet' }));
p1.ws.send(encode(MSG.UNIT_HIT, { n: 'a3', dmg: 80, w: 'missile' }));
p1.ws.send(encode(MSG.UNIT_HIT, { n: '../x', dmg: 5, w: 'bullet' }));   // bad id
p1.ws.send(encode(MSG.UNIT_HIT, { n: 'g1', dmg: 5, w: 'laser' }));      // bad weapon
p1.ws.send(encode(MSG.EVENT, { text: '★ Orion Constellation — COMPLETE', hl: true }));
a.ws.send(encode(MSG.UNIT_HIT, { n: 'g1', dmg: 5, w: 'bullet' }));      // skies room: no enemies
await wait(80);
check('unitHitRelayed', got(p2, MSG.UNIT_HIT).length === 3 && got(p2, MSG.UNIT_HIT)[0].from === p1.first.id && got(p1, MSG.UNIT_HIT).length === 0 && got(b, MSG.UNIT_HIT).length === 0);
const late = await client({ mode: 'pvp', room: 'duel', name: 'Late' });
check('lateJoinerGetsDamageLog', late.first.units?.g12?.bullet === 20 && late.first.units?.a3?.missile === 80 && Object.keys(late.first.units).length === 2, late.first.units);
check('eventRelayed', got(p2, MSG.EVENT)[0]?.text === '★ Orion Constellation — COMPLETE' && got(p2, MSG.EVENT)[0]?.from === p1.first.id && got(p2, MSG.EVENT)[0]?.hl === true);
check('pvpHasHost', p1.first.hostId === p1.first.id);
late.ws.close();
check('killCredit', got(p1, MSG.DOWN)[0]?.id === p2.first.id && got(p1, MSG.DOWN)[0]?.by === p1.first.id && got(p3, MSG.DOWN)[0]?.by === p1.first.id);
p1.ws.send(encode(MSG.HIT, { target: p2.first.id, dmg: 4, w: 'bullet' }));
await wait(80);
check('noHitsOnTheDead', got(p2, MSG.HIT).length === 1);

// Host-run aces (pvp: the host's Ace Hunt): the host shares them and reports their hits; guests' hits on them go to the host only
{
    const ah = await client({ mode: 'pvp', room: 'aces', name: 'AceHost' });
    const ag = await client({ mode: 'pvp', room: 'aces', name: 'AceGuest' });
    const ag2 = await client({ mode: 'pvp', room: 'aces', name: 'AceGuest2' });
    ag.ws.send(encode(MSG.BOT, { bots: [] }));                                                    // not the host: dropped
    ah.ws.send(encode(MSG.BOT, { bots: [{ id: 'b1', name: 'Licho', p: [0, 100, 0], q: [0, 0, 0, 1], hp: 90 }], m: [] }));
    ah.ws.send(encode(MSG.BOT, { bots: new Array(13).fill({ id: 'b2' }) }));                      // too many: dropped
    ag.ws.send(encode(MSG.BOT_HIT, { bot: 'b1', dmg: 999, w: 'missile' }));
    ag.ws.send(encode(MSG.BOT_HIT, { bot: 'b1', dmg: 5, w: 'laser' }));                            // unknown weapon
    ah.ws.send(encode(MSG.BOT, { bots: [], hits: [{ target: ag.first.id, dmg: 500, w: 'gun', bot: 'ACE Licho' }] }));
    ag.ws.send(encode(MSG.BOT, { bots: [], hits: [{ target: ag2.first.id, dmg: 5, w: 'gun', bot: 'ACE Licho' }] }));  // not the host
    ah.ws.send(encode(MSG.BOT_DOWN, { bot: 'b1', name: 'Licho', by: ag.first.id, xp: 400 }));
    await wait(80);
    check('botFromHostOnly', got(ag2, MSG.BOT).length === 2 && got(ag2, MSG.BOT)[0].bots[0].name === 'Licho' && !('hits' in got(ag2, MSG.BOT)[1]) && got(ah, MSG.BOT).length === 0);
    check('botHitToHost', got(ah, MSG.BOT_HIT).length === 1 && got(ah, MSG.BOT_HIT)[0].dmg === 200 && got(ah, MSG.BOT_HIT)[0].from === ag.first.id && got(ag2, MSG.BOT_HIT).length === 0);
    check('botFireToTarget', got(ag, MSG.BOT_FIRE).length === 1 && got(ag, MSG.BOT_FIRE)[0].dmg === 60 && got(ag2, MSG.BOT_FIRE).length === 0);
    check('botDownBroadcast', got(ag2, MSG.BOT_DOWN)[0]?.by === ag.first.id && got(ag, MSG.BOT_DOWN).length === 1);
    for (const c of [ah, ag, ag2]) c.ws.close();
}

// Co-op (the wave run, D-18): every human on the Wing; the first one in is the host (the host-run boss relay; the boss wave itself is further down) and
// hands over when it leaves. The bots there are the server's: a host's own BOT / BOT_DOWN are ignored, as in TDM
const h = await client({ mode: 'coop', room: 'war', name: 'Host' });
const g = await client({ mode: 'coop', room: 'war', name: 'Guest' });
const g2 = await client({ mode: 'coop', room: 'war', name: 'Guest2' });
check('coopHost', h.first.hostId === h.first.id && g.first.hostId === h.first.id && [h, g, g2].every(c => c.first.team === 0));
g.ws.send(encode(MSG.WORLD, { tick: 1, units: [] }));
h.ws.send(encode(MSG.WORLD, { tick: 2, units: [] }));
g.ws.send(encode(MSG.ACTION, { kind: 'damage', unit: 'u1' }));
await wait(80);
check('worldFromHostOnly', got(g2, MSG.WORLD).length === 1 && got(g2, MSG.WORLD)[0].tick === 2);
check('actionToHost', got(h, MSG.ACTION)[0]?.unit === 'u1' && got(g2, MSG.ACTION).length === 0);
h.ws.send(encode(MSG.BOT, { bots: [{ id: 'b1', name: 'Licho', p: [0, 100, 0], q: [0, 0, 0, 1], hp: 90 }], m: [], hits: [{ target: g.first.id, dmg: 500, w: 'gun', bot: 'ACE Licho' }] }));
h.ws.send(encode(MSG.BOT_DOWN, { bot: 'b1', name: 'Licho', by: g.first.id, xp: 400 }));
g.ws.send(encode(MSG.BOT_HIT, { bot: 'b1', dmg: 999, w: 'missile' }));                        // no such server bot (and no sim yet): nothing
await barrier(h); await barrier(g);
await wait(80);
check('coopHostBotIgnored', MODES.coop.serverBots === true && [g, g2].every(c => got(c, MSG.BOT).length === 0 && got(c, MSG.BOT_DOWN).length === 0 && got(c, MSG.BOT_FIRE).length === 0)
    && got(h, MSG.BOT_HIT).length === 0 && Object.keys(srv.debugRoom('coop:war').stats).length === 0 && srv.debugRoom('coop:war').hostBots.size === 0,
{ bot: got(g2, MSG.BOT).length, down: got(g2, MSG.BOT_DOWN).length, fire: got(g, MSG.BOT_FIRE).length, hit: got(h, MSG.BOT_HIT).length, stats: srv.debugRoom('coop:war').stats });
// The host-run boss: the host's boss goes to everyone; guests' boss hits and minion actions go to the host. The quest plot
// has left multiplayer (D-18, T-04-18): its two message types are gone from the protocol, so the server drops them unread
h.ws.send(JSON.stringify({ t: 'quest', q: { title: 'Black Water', step: 0 }, event: 'start', xp: 99999 }));
h.ws.send(JSON.stringify({ t: 'uspawn', id: 'g5000', spec: { type: 'tank', x: 1, z: 2 } }));
h.ws.send(encode(MSG.BOSS, { s: { kind: 'kraken', hp: 900, maxHp: 1550 }, fx: [], m: [[1, 'squid', 0, 0, 0, 1, g.first.id]], ev: ['spawn'], hits: [{ target: g.first.id, dmg: 3, w: 'bite', bot: 'PARASITE' }, { target: g.first.id, dmg: 3, w: 'laser' }] }));
g.ws.send(encode(MSG.BOSS_HIT, { dmg: 9999, w: 'missile', p: 3 }));
g.ws.send(encode(MSG.MINION_ACT, { hit: 1 }));
g.ws.send(encode(MSG.MINION_ACT, { shake: true }));
await wait(80);
check('bossRelayed', got(g2, MSG.BOSS)[0]?.s?.kind === 'kraken' && got(g2, MSG.BOSS)[0].m.length === 1 && !('hits' in got(g2, MSG.BOSS)[0]) && got(h, MSG.BOSS).length === 0);
check('bossHitsToTarget', got(g, MSG.BOT_FIRE).filter(f => f.w === 'bite').length === 1 && got(g, MSG.BOT_FIRE).length === 1 && got(g2, MSG.BOT_FIRE).length === 0);
check('bossHitToHost', got(h, MSG.BOSS_HIT)[0]?.dmg === 300 && got(h, MSG.BOSS_HIT)[0].p === 3 && got(h, MSG.BOSS_HIT)[0].from === g.first.id && got(g2, MSG.BOSS_HIT).length === 0);
check('minionActToHost', got(h, MSG.MINION_ACT).length === 2 && got(h, MSG.MINION_ACT)[0].hit === 1 && got(h, MSG.MINION_ACT)[1].shake === true && got(h, MSG.MINION_ACT)[1].from === g.first.id);
const g3 = await client({ mode: 'coop', room: 'war', name: 'Late' });
check('plotMessagesGone', MSG.QUEST === undefined && MSG.UNIT_SPAWN === undefined && !Object.values(MSG).includes('quest') && !Object.values(MSG).includes('uspawn')
    && decode('{"t":"quest","q":{}}') === null && decode('{"t":"uspawn","id":"g1","spec":{}}') === null
    && [g, g2, g3].every(c => !c.inbox.some(m => m.t === 'quest' || m.t === 'uspawn')) && !('quest' in g3.first) && !('spawns' in g3.first)
    && !('quest' in srv.debugRoom('coop:war')) && !('spawns' in srv.debugRoom('coop:war')), { keys: Object.keys(g3.first) });
g3.ws.close();
h.ws.close();
await wait(100);
check('hostHandover', got(g, MSG.HOST)[0]?.hostId === g.first.id);

// Team deathmatch: balanced teams, team spawns, no friendly fire, the server keeps the score
const r1 = await client({ mode: 'tdm', room: 'war', name: 'Red1' });
const b1 = await client({ mode: 'tdm', room: 'war', name: 'Blue1' });
const r2 = await client({ mode: 'tdm', room: 'war', name: 'Red2' });
check('tdmTeams', r1.first.team === 0 && b1.first.team === 1 && r2.first.team === 0 && b1.first.players.find(p => p.id === r1.first.id)?.team === 0 && got(r1, MSG.JOIN)[0]?.team === 1, [r1.first.team, b1.first.team, r2.first.team]);
check('tdmSpawns', JSON.stringify(r1.first.spawn) === JSON.stringify(teamSpawn(0, 0)) && JSON.stringify(b1.first.spawn) === JSON.stringify(teamSpawn(1, 0)) && JSON.stringify(r2.first.spawn) === JSON.stringify(teamSpawn(0, 1)) && r1.first.spawn.p[2] < 0 && b1.first.spawn.p[2] > 0);
check('tdmScoreInWelcome', JSON.stringify(r1.first.score) === '[0,0]');
r1.ws.send(encode(MSG.HIT, { target: r2.first.id, dmg: 4, w: 'bullet' }));   // teammate: dropped
r1.ws.send(encode(MSG.HIT, { target: b1.first.id, dmg: 4, w: 'bullet' }));   // enemy: delivered
await wait(80);
check('tdmNoFriendlyFire', got(r2, MSG.HIT).length === 0 && got(b1, MSG.HIT).length === 1);
b1.ws.send(encode(MSG.DOWN, { by: r1.first.id }));                           // Red scores
r2.ws.send(encode(MSG.DOWN, { by: null, byTeam: 1, bot: 'Viper' }));         // a made-up bot kill: tdm's bots are the server's, so it's ignored (WR-04)
await wait(80);
{   // BOT-10: a death with no enemy credit (r2's: no server record) gives the other team (Blue) the point
    const d = got(b1, MSG.DOWN).find(x => x.id === r2.first.id);
    check('tdmScore', JSON.stringify(got(r1, MSG.SCORE).at(-1)?.score) === '[1,1]' && d?.bot === null && d.byTeam === null, { score: got(r1, MSG.SCORE).at(-1)?.score, d });
}
r1.ws.send(encode(MSG.BOT_DOWN, { bot: 'r3', name: 'Hawk', team: 1, by: r1.first.id, byTeam: 0, xp: 100 })); // the host's bot kill: the server's bots only
b1.ws.send(encode(MSG.BOT_DOWN, { bot: 'r4', name: 'Hawk', team: 0, byTeam: 1 }));
await wait(80);
check('tdmHostBotDownIgnored', JSON.stringify(got(b1, MSG.SCORE).at(-1)?.score) === '[1,1]' && got(b1, MSG.BOT_DOWN).length === 0 && got(r2, MSG.BOT_DOWN).length === 0);
{
    const st = got(r2, MSG.SCORE).at(-1)?.stats ?? {};
    check('tdmKillsDeaths', st[`p${r1.first.id}`]?.k === 1 && st[`p${b1.first.id}`]?.d === 1 && st[`p${r2.first.id}`]?.d === 1
        && !st['b:Viper'] && !st['b:Hawk'], st);
}

// Match lifecycle (MATCH-01): warmup (nothing scores) → live → first to the limit → results (nothing scores) → the next
// warmup (everyone back at the team start, scores reset) → live again — all on the server's clock, nobody pressing anything.
// The warmup and the results are long and the test ends them (expire): no check races the clock (WR-05)
{
    const WARMUP = 60000, RESULTS = 60000;
    const msrv = await startMpServer({ port: 0, log: () => {}, match: { warmupMs: WARMUP, scoreLimit: 2, timeLimitMs: 0, resultsMs: RESULTS } }), url = `ws://127.0.0.1:${msrv.port}`;
    const hello = name => ({ mode: 'tdm', room: 'm', name });
    const room = () => msrv.debugRoom('tdm:m');
    const mr1 = await client(hello('R1'), url), mb1 = await client(hello('B1'), url);
    const w = mr1.first.match;
    check('lifecycleWelcomeWarmup', w?.phase === 'warmup' && w.left > 0 && w.left <= WARMUP && w.scoreLimit === 2 && mr1.first.scoreLimit === 2 && mb1.first.team === 1, { w, limit: mr1.first.scoreLimit });
    await hitThenDown(mb1, mr1);                                             // in the warmup: no score, no kill, no death
    check('warmupNoScore', room().match.phase === 'warmup' && JSON.stringify(room().score) === '[0,0]' && Object.keys(room().stats).length === 0, { phase: room().match.phase, score: room().score, stats: room().stats });
    expire(room());
    await until(() => got(mb1, MSG.MATCH).some(m => m.phase === 'live'), 3000);
    const live = got(mb1, MSG.MATCH).find(m => m.phase === 'live');
    check('lifecycleGoesLive', live?.left === null && live.scoreLimit === 2 && room().match.phase === 'live', live);
    const mr2 = await client(hello('R2'), url), mb2 = await client(hello('B2'), url);
    await hitThenDown(mr2, mb1);
    await hitThenDown(mr2, mb2);                                             // Red reaches exactly 2
    await until(() => got(mr2, MSG.MATCH).some(m => m.phase === 'end'));
    const end = got(mr2, MSG.MATCH).find(m => m.phase === 'end');
    check('scoreLimitEnds', end?.winner === 0 && end.reason === 'score' && JSON.stringify(end.score) === '[2,0]' && end.stats[`p${mr2.first.id}`]?.k === 2 && end.left > 0 && end.left <= RESULTS, end);
    mr2.ws.send(encode(MSG.DOWN, {}));                                       // the results: a crash would give Blue a point
    await barrier(mr2);
    check('noScoreAfterEnd', JSON.stringify(room().score) === '[2,0]' && JSON.stringify(got(mr1, MSG.SCORE).at(-1)?.score) === '[2,0]' && !room().stats[`p${mr2.first.id}`]?.d, { score: room().score, stats: room().stats });
    const late = await client(hello('Late'), url);
    check('lateJoinerSeesPhase', late.first.match?.phase === 'end' && late.first.match.winner === 0 && late.first.match.reason === 'score' && late.first.match.left > 0, late.first.match);
    const everyone = [mr1, mb1, mr2, mb2, late], spawns0 = everyone.map(c => got(c, MSG.SPAWN).length);
    expire(room());
    await until(() => got(mr1, MSG.MATCH).some(m => m.phase === 'warmup'), 3000);
    await until(() => everyone.every((c, i) => got(c, MSG.SPAWN).length > spawns0[i]), 3000); // the warmup's SPAWN reaches every pilot
    const warm = got(mr1, MSG.MATCH).find(m => m.phase === 'warmup'), lastScore = got(mr1, MSG.SCORE).at(-1);
    check('resultsThenWarmup', warm?.left > 0 && JSON.stringify(lastScore?.score) === '[0,0]' && Object.keys(lastScore.stats).length === 0 && everyone.every((c, i) => got(c, MSG.SPAWN).length > spawns0[i])
        && everyone.every(c => room().players.get(c.first.id)?.alive), { warm, lastScore, spawns: everyone.map(c => got(c, MSG.SPAWN).length) });
    expire(room());
    await until(() => got(mr1, MSG.MATCH).filter(m => m.phase === 'live').length >= 2, 3000);
    await hitThenDown(mb1, mr1);                                             // the next match scores again
    check('cyclesAgain', got(mr1, MSG.MATCH).map(m => m.phase).join() === 'live,end,warmup,live' && JSON.stringify(room().score) === '[0,1]', { phases: got(mr1, MSG.MATCH).map(m => m.phase), score: room().score });
    for (const c of everyone) c.ws.close();
    await msrv.close();
}

// Time limit, sudden death and the draw (MATCH-02, D-10); PvP timed matches (D-15); the clock pauses while a room is empty;
// shared skies has no match at all. The limits are long and the test runs them out (expire) once the kills are in: no kill has to
// beat the clock (WR-05)
{
    const LIMIT = 60000, SUDDEN = 60000;
    const tsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 10000, match: { warmupMs: 0, scoreLimit: 50, timeLimitMs: LIMIT, suddenDeathMs: SUDDEN, resultsMs: 5000 } });
    const url = `ws://127.0.0.1:${tsrv.port}`;
    const hello = (room, name, mode = 'tdm') => ({ mode, room, name });
    const room = key => tsrv.debugRoom(key);
    const endOf = c => got(c, MSG.MATCH).find(m => m.phase === 'end');
    const phaseIs = (key, phase) => room(key)?.match?.phase === phase;

    // A lead when the time runs out wins on time
    const r1 = await client(hello('t1', 'R'), url), b1 = await client(hello('t1', 'B'), url);
    await hitThenDown(r1, b1);
    expire(room('tdm:t1'));
    await until(() => endOf(r1), 3000);
    check('timeLimitEnds', endOf(r1)?.reason === 'time' && endOf(r1).winner === 0 && JSON.stringify(endOf(r1).score) === '[1,0]' && !got(r1, MSG.MATCH).some(m => m.phase === 'sudden'), got(r1, MSG.MATCH));

    // A tie when the time runs out: sudden death, the next score wins
    const r2 = await client(hello('t2', 'R'), url), b2 = await client(hello('t2', 'B'), url);
    expire(room('tdm:t2'));
    await until(() => got(r2, MSG.MATCH).some(m => m.phase === 'sudden'), 3000);
    const sd = got(r2, MSG.MATCH).find(m => m.phase === 'sudden');
    await hitThenDown(b2, r2);
    await until(() => endOf(r2), 3000);
    check('suddenDeath', sd?.left > 0 && sd.left <= SUDDEN && endOf(r2)?.reason === 'sudden' && endOf(r2).winner === 1 && JSON.stringify(endOf(r2).score) === '[0,1]', { sd, end: endOf(r2) });

    // Still tied when sudden death runs out: a draw (winner null), and the server carries on
    const r3 = await client(hello('t3', 'R'), url), b3 = await client(hello('t3', 'B'), url);
    expire(room('tdm:t3'));
    await until(() => phaseIs('tdm:t3', 'sudden'), 3000);
    expire(room('tdm:t3'));
    await until(() => endOf(r3), 3000);
    const after = await client(hello('t3', 'After'), url);
    check('suddenDraw', endOf(r3)?.winner === null && endOf(r3).reason === 'draw' && got(r3, MSG.MATCH).map(m => m.phase).join() === 'sudden,end'
        && after.first.t === MSG.WELCOME && after.first.match?.phase === 'end' && after.first.match.winner === null && tsrv.stats().players >= 3, { phases: got(r3, MSG.MATCH).map(m => m.phase), end: endOf(r3) });

    // Everyone leaves mid-match: the clock stops (not a millisecond passes while the room is empty), and carries on where
    // it was when someone rejoins
    const p4 = await client(hello('t4', 'Solo'), url);
    const kept = room('tdm:t4');
    await until(() => kept.match.ms > 0, 3000);                              // the clock runs while someone is in
    p4.ws.close();
    await until(() => kept.players.size === 0);
    await until(() => kept.match.lastAt === null, 3000);                     // a tick has seen the room empty
    const msEmpty = kept.match.ms;
    await wait(300);                                                         // several ticks with nobody in (the time under test)
    const msLater = kept.match.ms;
    const back = await client(hello('t4', 'Solo'), url);
    check('lifecyclePausesEmpty', room('tdm:t4') === kept && msLater === msEmpty && back.first.match?.phase === 'live'
        && back.first.match.left <= LIMIT - msEmpty + 1 && back.first.match.left >= LIMIT - msEmpty - 1000, { msEmpty, msLater, now: back.first.match });

    // PvP: a timed match, the pilot with the most kills wins; no kills is a draw
    const pa = await client(hello('p1', 'Ace', 'pvp'), url), pb = await client(hello('p1', 'Bandit', 'pvp'), url);
    await hitThenDown(pa, pb);
    expire(room('pvp:p1'));
    await until(() => endOf(pa), 3000);
    const pc = await client(hello('p2', 'Calm', 'pvp'), url), pd = await client(hello('p2', 'Dove', 'pvp'), url);
    expire(room('pvp:p2'));
    await until(() => endOf(pc), 3000);
    check('pvpTimedMatch', pa.first.match?.phase === 'live' && endOf(pa)?.winner === `p${pa.first.id}` && endOf(pa).reason === 'time' && endOf(pa).stats[`p${pa.first.id}`]?.k === 1
        && endOf(pc)?.winner === null && endOf(pc).reason === 'draw', { kill: endOf(pa), none: endOf(pc) });

    // Shared skies (free flight — co-op is a wave run now, with a lifecycle of its own): no match — WELCOME.match is null and
    // every death counts as it happens
    const ca = await client(hello('c1', 'Free', 'skies'), url);
    ca.ws.send(encode(MSG.DOWN, {}));
    await until(() => got(ca, MSG.SCORE).length > 0, 1000);
    check('skiesNoLifecycle', MODES.skies.match === undefined && ca.first.match === null && ca.first.scoreLimit === undefined && got(ca, MSG.SCORE).at(-1)?.stats[`p${ca.first.id}`]?.d === 1 && got(ca, MSG.MATCH).length === 0, { match: ca.first.match, score: got(ca, MSG.SCORE).at(-1) });

    for (const c of [r1, b1, r2, b2, r3, b3, after, back, pa, pb, pc, pd, ca]) c.ws.close();
    await tsrv.close();
}
// PvP: a pilot reaching the score limit ends the match at once
{
    const psrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: { warmupMs: 0, scoreLimit: 1, timeLimitMs: 0, resultsMs: 5000 } });
    const url = `ws://127.0.0.1:${psrv.port}`, hello = name => ({ mode: 'pvp', room: 'fast', name });
    const pa = await client(hello('Ace'), url), pb = await client(hello('Bandit'), url);
    await hitThenDown(pa, pb);
    await until(() => got(pa, MSG.MATCH).some(m => m.phase === 'end'));
    const end = got(pa, MSG.MATCH).find(m => m.phase === 'end');
    check('pvpScoreLimitEnds', end?.reason === 'score' && end.winner === `p${pa.first.id}`, end);
    for (const c of [pa, pb]) c.ws.close();
    await psrv.close();
}

// Match XP (MATCH-03, D-03, D-17): the server keeps a ledger per pilot — a kill's XP goes to the killer at once (MSG.XP),
// the end itemises every pilot present with the win bonus on its own XP; a loss still pays; a pilot who left, or joined
// during the results, has no line
{
    const xsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: { warmupMs: 0, scoreLimit: 3, timeLimitMs: 0, resultsMs: 5000 } });
    const url = `ws://127.0.0.1:${xsrv.port}`, hello = name => ({ mode: 'tdm', room: 'xp', name });
    const room = () => xsrv.debugRoom('tdm:xp');
    const xr1 = await client(hello('R1'), url), xb1 = await client(hello('B1'), url), xr2 = await client(hello('R2'), url), xb2 = await client(hello('B2'), url);
    /** A relayed hit then the victim's DOWN naming the killer; a victim still down is respawned first (no LIMITS.respawnMs wait). */
    const kill = async (killer, victim) => { await revive(room(), killer, victim); await hitThenDown(killer, victim); };
    // kill XP (the medals that come with a kill are checked on their own, medalsInEnd); medalXp: what a pilot's medals paid
    const xpOf = c => got(c, MSG.XP).filter(m => m.src === 'kill'), endOf = c => got(c, MSG.MATCH).find(m => m.phase === 'end');
    const medalXp = c => got(c, MSG.XP).filter(m => m.src === 'medal').reduce((a, m) => a + m.xp, 0);
    await kill(xb1, xr2);                                                    // Blue 1: 150
    await kill(xb2, xr2);                                                    // Blue 2: 150, then it leaves
    const leaverPaid = xpOf(xb2).length === 1 && xpOf(xb2)[0].xp === PVP_KILL_XP;
    xb2.ws.close();
    await until(() => !room().players.has(xb2.first.id));
    const b1Msgs = xpOf(xb1).length;
    await kill(xr1, xb1);
    check('xpAsEarned', xpOf(xr1).length === 1 && xpOf(xr1)[0].xp === PVP_KILL_XP && xpOf(xr1)[0].src === 'kill' && b1Msgs === 1 && xpOf(xb1).length === 1 && xpOf(xr2).length === 0,
        { r1: xpOf(xr1), b1: xpOf(xb1) });
    await kill(xr1, xb1);
    await kill(xr1, xb1);                                                    // Red reaches 3 (Blue has 2)
    await until(() => endOf(xr1), 3000);
    const end = endOf(xr1), xp = end?.xp ?? {}, line = xp[`p${xr1.first.id}`], lost = xp[`p${xb1.first.id}`];
    const personal = line ? line.kills + line.objectives + line.medals : -1;
    check('itemisedXp', end?.winner === 0 && end.id === 1 && line?.kills === 3 * PVP_KILL_XP && line.objectives === 0 && line.medals === medalXp(xr1) && line.medals > 0
        && line.win === personal && line.total === 2 * personal
        && lost?.kills === PVP_KILL_XP && lost.medals === medalXp(xb1) && lost.win === 0 && lost.total === PVP_KILL_XP + lost.medals && xp[`p${xr2.first.id}`]?.total === 0, xp);
    const late = await client(hello('Late'), url);
    await barrier(late);
    check('leaverNoLine', leaverPaid && !(`p${xb2.first.id}` in xp) && Object.keys(xp).length === 3 && late.first.match?.phase === 'end' && late.first.match.id === 1
        && !(`p${late.first.id}` in (late.first.match.xp ?? {})) && xpOf(late).length === 0, { keys: Object.keys(xp), late: late.first.match?.xp });
    for (const c of [xr1, xb1, xr2, late]) c.ws.close();
    await xsrv.close();
}

// The end's bonuses (D-16, D-15): a draw gives every pilot half the win bonus on its own XP; in PvP the top pilot gets
// the win bonus, the others nothing, and on a PvP draw the tied leaders get half
{
    // Long limits that the test runs out (expire) once every kill is in: no kill races the clock (WR-05)
    const dsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: { warmupMs: 0, scoreLimit: 50, timeLimitMs: 60000, suddenDeathMs: 60000, resultsMs: 5000 } });
    const url = `ws://127.0.0.1:${dsrv.port}`, hello = (mode, room, name) => ({ mode, room, name });
    /** A relayed hit then the victim's DOWN naming the killer; either one still down is respawned first (no LIMITS.respawnMs wait). */
    const kill = async (key, killer, victim) => { await revive(dsrv.debugRoom(key), killer, victim); await hitThenDown(killer, victim); };
    const endOf = c => got(c, MSG.MATCH).find(m => m.phase === 'end'), lineOf = (end, c) => end?.xp?.[`p${c.first.id}`];
    const half = l => !!l && l.win === Math.round(0.5 * (l.kills + l.objectives + l.medals)) && l.total === l.kills + l.objectives + l.medals + l.win;

    // TDM: one kill each, still tied when sudden death runs out → a draw, both pilots half their own XP
    const dr = await client(hello('tdm', 'draw', 'DR'), url), db = await client(hello('tdm', 'draw', 'DB'), url);
    await kill('tdm:draw', db, dr);
    await kill('tdm:draw', dr, db);
    // PvP: the pilot with the most kills wins on time; another room ties on kills (a draw)
    const pa = await client(hello('pvp', 'win', 'PA'), url), pb = await client(hello('pvp', 'win', 'PB'), url), pc = await client(hello('pvp', 'win', 'PC'), url);
    await kill('pvp:win', pa, pb);
    await kill('pvp:win', pc, pb);
    await kill('pvp:win', pa, pc);                                           // PA 2 kills, PC 1, PB 0
    const qa = await client(hello('pvp', 'tie', 'QA'), url), qb = await client(hello('pvp', 'tie', 'QB'), url), qc = await client(hello('pvp', 'tie', 'QC'), url);
    await kill('pvp:tie', qa, qb);
    await kill('pvp:tie', qb, qa);                                           // QA 1, QB 1, QC 0
    for (const key of ['tdm:draw', 'pvp:win', 'pvp:tie']) expire(dsrv.debugRoom(key)); // time up: the tdm tie goes to sudden death
    await until(() => dsrv.debugRoom('tdm:draw').match.phase === 'sudden', 3000);
    expire(dsrv.debugRoom('tdm:draw'));                                       // still tied: a draw
    await until(() => endOf(dr) && endOf(pa) && endOf(qa), 4000);
    const de = endOf(dr), dl = [lineOf(de, dr), lineOf(de, db)];
    check('drawHalfBonus', de?.winner === null && de.reason === 'draw' && dl.every(l => half(l) && l.kills === PVP_KILL_XP && l.win > 0), de?.xp);
    const pe = endOf(pa), te = endOf(qa), [la, lb, lc] = [pa, pb, pc].map(c => lineOf(pe, c)), [ta, tb, tc] = [qa, qb, qc].map(c => lineOf(te, c));
    const own = l => l.kills + l.objectives + l.medals;
    check('pvpWinBonus', pe?.winner === `p${pa.first.id}` && la?.kills === 2 * PVP_KILL_XP && la.win === own(la) && la.total === 2 * own(la)
        && lc?.kills === PVP_KILL_XP && lc.win === 0 && lc.total === own(lc) && lb?.total === 0
        && te?.winner === null && te.reason === 'draw' && half(ta) && half(tb) && ta.win > 0 && tc?.win === 0 && tc.total === 0, { win: pe?.xp, tie: te?.xp });
    for (const c of [dr, db, pa, pb, pc, qa, qb, qc]) c.ws.close();
    await dsrv.close();
}

// Combat medals (MATCH-04, D-12): computed by the server from the deaths it scores, each paid its catalog XP at once
// (MSG.XP src 'medal') and listed per pilot in the MATCH end
{
    const msrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: { warmupMs: 0, scoreLimit: 2, timeLimitMs: 0, resultsMs: 5000 } });
    const url = `ws://127.0.0.1:${msrv.port}`, hello = name => ({ mode: 'tdm', room: 'medals', name });
    const room = () => msrv.debugRoom('tdm:medals');
    const r1 = await client(hello('R1'), url), b1 = await client(hello('B1'), url);
    const kill = async (killer, victim, w = 'bullet') => { await revive(room(), killer, victim); await hitThenDown(killer, victim, { w }); };
    await kill(r1, b1);
    await kill(r1, b1);                                                      // two quick kills: first blood, double kill; Red reaches 2
    await until(() => got(r1, MSG.MATCH).some(m => m.phase === 'end'), 3000);
    const medalMsgs = c => got(c, MSG.XP).filter(m => m.src === 'medal'), ids = c => medalMsgs(c).map(m => m.medal);
    const end = got(r1, MSG.MATCH).find(m => m.phase === 'end'), mine = end?.medals?.[`p${r1.first.id}`] ?? [];
    const has = (list, id) => list.some(e => e[0] === id && e[1] === 1);
    check('medalsInEnd', JSON.stringify(ids(r1)) === '["first_blood","double_kill"]' && medalMsgs(r1).every(m => m.xp === 50)
        && has(mine, 'first_blood') && has(mine, 'double_kill') && ids(b1).length === 0 && !(`p${b1.first.id}` in (end?.medals ?? {}))
        && end.xp?.[`p${r1.first.id}`]?.medals === 100, { r1: ids(r1), end: end?.medals, line: end?.xp });
    for (const c of [r1, b1]) c.ws.close();
    await msrv.close();
}
// Missile Ace from the server's own record of the weapon: the relayed HIT's w (lastPvpHit.w) reaches the medals; a third
// missile kill pays it once (a fourth does not), and the DOWN broadcast names the weapon
{
    const msrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: { warmupMs: 0, scoreLimit: 10, timeLimitMs: 0, resultsMs: 5000 } });
    const url = `ws://127.0.0.1:${msrv.port}`, hello = name => ({ mode: 'tdm', room: 'missiles', name });
    const room = () => msrv.debugRoom('tdm:missiles');
    const r1 = await client(hello('R1'), url), b1 = await client(hello('B1'), url), r2 = await client(hello('R2'), url), b2 = await client(hello('B2'), url);
    const kill = async (killer, victim, w) => { await revive(room(), killer, victim); await hitThenDown(killer, victim, { w, dmg: 40 }); };
    const aces = c => got(c, MSG.XP).filter(m => m.src === 'medal' && m.medal === 'missile_ace');
    await kill(r1, b1, 'bullet');                                            // a gun kill does not count
    await kill(r1, b2, 'missile');
    await kill(r1, b1, 'missile');
    const afterTwo = aces(r1).length;
    await kill(r1, b2, 'missile');                                           // the third missile kill
    const afterThree = aces(r1).length;
    await kill(r1, b1, 'missile');
    const downs = got(r2, MSG.DOWN).filter(d => d.by === r1.first.id).map(d => d.w);
    check('medalMissileAceServer', afterTwo === 0 && afterThree === 1 && aces(r1).length === 1 && aces(r1)[0].xp === 100
        && JSON.stringify(downs) === '["bullet","missile","missile","missile","missile"]' && aces(b1).length + aces(b2).length === 0,
    { afterTwo, afterThree, downs, medals: got(r1, MSG.XP).filter(m => m.src === 'medal').map(m => m.medal) });
    for (const c of [r1, b1, r2, b2]) c.ws.close();
    await msrv.close();
}

// Objectives (MATCH-03): an enemy-base unit of the room's World Manifest that a player takes to 0 pays that player the
// unit's XP, once. Nothing pays outside a live match (MATCH-06 with 03-03): in the warmup a pilot's credited kill sends no
// XP, and with the server's bots up, a bot-vs-bot kill or a bot's kill of a player leaves every bot's level and XP as it was
{
    const osrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: { warmupMs: 0, scoreLimit: 1000, timeLimitMs: 0 } });
    const url = `ws://127.0.0.1:${osrv.port}`, http = `http://127.0.0.1:${osrv.port}`, SEED = 919;
    const hello = name => ({ mode: 'tdm', room: 'obj', name, seed: SEED });
    const or = await client(hello('OR'), url), ob = await client(hello('OB'), url);
    const [sx, sy, sz] = or.first.spawn.p;
    const units = [{ n: 'g0', kind: 'tank', p: [sx + 20, sy - 30, sz + 20], r: 6, hp: 300, xp: 120, hostile: true, bombOnly: false, protector: null }];
    const M = manifest(SEED, 'tdm', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], units), H = manifestHash(M);
    or.ws.send(encode(MSG.WORLD_HASH, { h: H }));
    const up = await postWorld(http, 'tdm:obj', await nextToken(or, 0), JSON.stringify(M));
    await until(() => osrv.debugRoom('tdm:obj')?.world.ready);
    or.ws.send(encode(MSG.UNIT_HIT, { n: 'g0', dmg: 200, w: 'missile' }));   // 100 left
    or.ws.send(encode(MSG.UNIT_HIT, { n: 'g0', dmg: 200, w: 'missile' }));   // destroyed: the unit's XP
    or.ws.send(encode(MSG.UNIT_HIT, { n: 'g0', dmg: 200, w: 'missile' }));   // dead: dropped, nothing more
    await until(() => got(or, MSG.UNIT_HIT).some(h => h.n === 'g0' && h.hp === 0));
    await barrier(or);                                                         // the third hit (dropped) handled too
    const obj = got(or, MSG.XP).filter(x => x.src === 'objective');
    check('objectivesXp', up.status === 200 && obj.length === 1 && obj[0].xp === 120 && osrv.debugRoom('tdm:obj').world.unit('g0').hp === 0
        && osrv.debugRoom('tdm:obj').ledger[`p${or.first.id}`]?.objectives === 120 && got(ob, MSG.XP).length === 0, { xp: got(or, MSG.XP), status: up.status });
    for (const c of [or, ob]) c.ws.close();
    await osrv.close();

    // Warmup (a long one): a pilot's credited kill pays nothing; the server's bots earn nothing either
    const wsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: { warmupMs: 60000, scoreLimit: 1000, timeLimitMs: 0 } });
    const wurl = `ws://127.0.0.1:${wsrv.port}`, whttp = `http://127.0.0.1:${wsrv.port}`, wroom = () => wsrv.debugRoom('tdm:warm');
    const whello = name => ({ mode: 'tdm', room: 'warm', name, seed: SEED });
    const wr = await client(whello('WR'), wurl), wb = await client(whello('WB'), wurl);
    await hitThenDown(wr, wb);
    const pilotsPaid = got(wr, MSG.XP).length + got(wb, MSG.XP).length;
    const WM = manifest(SEED, 'tdm', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], []);
    wr.ws.send(encode(MSG.WORLD_HASH, { h: manifestHash(WM) }));
    await postWorld(whttp, 'tdm:warm', await nextToken(wr, 0), JSON.stringify(WM));
    await until(() => wroom()?.sim?.bots.size >= 8, 3000);
    const sim = wroom().sim, levels = () => JSON.stringify([...sim.bots.values()].map(b => [b.id, b.ace.level, b.ace.xp ?? 0]));
    await until(() => wroom().players.get(wb.first.id).alive, 4000);         // WB back from its warmup death
    const before = levels();
    const [killer, victim] = [[...sim.bots.values()].find(b => b.team === 1 && b.alive), [...sim.bots.values()].find(b => b.team === 0 && b.alive)];
    sim.downBot(victim.id, killer.id);                                         // bot-vs-bot
    const hunter = [...sim.bots.values()].find(b => b.team === 1 && b.alive);
    sim.combat.recordHit(wr.first.id, 3, 'gun', { bot: hunter.id, name: hunter.name, team: hunter.team }, performance.now());
    wr.ws.send(encode(MSG.DOWN, {}));                                          // a bot's kill of a player
    await until(() => got(wb, MSG.DOWN).some(d => d.id === wr.first.id));
    await barrier(wr);
    check('noXpOutsideLive', wroom().match.phase === 'warmup' && pilotsPaid === 0 && Object.keys(wroom().ledger).length === 0 && got(wr, MSG.XP).length === 0
        && levels() === before && got(wb, MSG.DOWN).find(d => d.id === wr.first.id)?.bot === hunter.name, { pilotsPaid, before, after: levels() });
    for (const c of [wr, wb]) c.ws.close();
    await wsrv.close();
}

// The level cap on the server (MATCH-06, T-03-13): a reported max HP / HP above level 3's (110) is cut to it in TDM — and in
// co-op, whose wave run has the same cap (A6); PvP, which has no cap, keeps what it reports (up to MAX_REPORTED_HP)
{
    const hsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE }), url = `ws://127.0.0.1:${hsrv.port}`;
    const tr = await client({ mode: 'tdm', room: 'hp', name: 'T' }, url), co = await client({ mode: 'coop', room: 'hp', name: 'C' }, url), pv = await client({ mode: 'pvp', room: 'hp', name: 'P' }, url);
    const tall = c => { const [x, y, z] = c.first.spawn.p; c.ws.send(encode(MSG.STATE, { p: [x, y, z + 0.5], q: c.first.spawn.q, s: 0.5, hp: 400, mh: 500 })); };
    tall(tr); tall(co); tall(pv);
    await until(() => [inSnap(tr, tr.first.id), inSnap(co, co.first.id), inSnap(pv, pv.first.id)].every(p => p && p.mh !== 100), 1500);
    const t = inSnap(tr, tr.first.id), c = inSnap(co, co.first.id), f = inSnap(pv, pv.first.id);
    check('hpClampedInTdm', maxHpAtLevel(3) === 110 && t?.mh === 110 && t.hp <= 110 && c?.mh === 110 && c.hp <= 110 && MODES.coop.levelCap === 3 && f?.mh === 500 && f.hp === 400, { tdm: t, coop: c, pvp: f });
    for (const p of [tr, co, pv]) p.ws.close();
    await hsrv.close();
}

// World Manifest (BOT-09): the first client to report its hash uploads its world; later clients are checked against it
{
    const wsrv = await startMpServer({ port: 0, log: () => {}, match: NO_LIFECYCLE }), url = `ws://127.0.0.1:${wsrv.port}`, http = `http://127.0.0.1:${wsrv.port}`;
    const fA = field(-500.37, -400.11, 60, 50, (i, j) => 30 * Math.sin(i * 0.31) * Math.cos(j * 0.23) + 12.345 + i * 0.017);
    const fB = field(300.5, 200.25, 40, 40, (i, j) => -6.2 + 40 * Math.exp(-((i - 20) ** 2 + (j - 20) ** 2) / 90) + 0.033 * j);
    const units = [
        { n: 'g0', kind: 'tank', p: [-400.12, 13.5, -300.4], r: 6, hp: 100, xp: 50, hostile: true, bombOnly: false, protector: 'g1' },
        { n: 'g1', kind: 'bunker', p: [-380, 14, -290], r: 10, hp: 400, xp: 200, hostile: true, bombOnly: true, protector: null },
        { n: 'a0', kind: 'helicopter', p: [320, 120.75, 260], r: 8, hp: 80, xp: 100, hostile: true, bombOnly: false, protector: null, air: true },
    ];
    const M = manifest(4242, 'tdm', [fA, fB], units), H = manifestHash(M);
    const post = (room, token, body) => postWorld(http, room, token, body);

    const w1 = await client({ mode: 'tdm', room: 'w', name: 'W1', seed: 4242 }, url);
    w1.ws.send(encode(MSG.WORLD_HASH, { h: 'NOT-A-HASH' }));                // malformed: dropped
    w1.ws.send(encode(MSG.WORLD_HASH, { h: H }));
    const t1 = await nextToken(w1, 0);
    check('worldNeed', w1.first.world === 'pending' && typeof t1 === 'string' && t1.length >= 16 && got(w1, MSG.WORLD_NEED).length === 1, { welcome: w1.first.world, t1 });

    // Rejected uploads: each uses the token up and the server asks again with a fresh one
    const badJson = await post('tdm:w', t1, '{"v":1, oops');
    const t2 = await nextToken(w1, 1);
    const zeroDim = await post('tdm:w', t2, JSON.stringify({ ...M, fields: [{ ...fA.wire, nx: 0 }] }));
    const t3 = await nextToken(w1, 2);
    const noFields = await post('tdm:w', t3, JSON.stringify({ ...M, fields: [] }));
    const t4 = await nextToken(w1, 3);
    const otherHash = await post('tdm:w', t4, JSON.stringify(manifest(4242, 'tdm', [fA, fB], units.map(u => ({ ...u, hp: u.hp + 1 })))));
    check('worldMalformed', [badJson, zeroDim, noFields, otherHash].every(r => r.status === 400 && r.cors === '*') && !wsrv.debugRoom('tdm:w').world.ready,
        [badJson, zeroDim, noFields, otherHash].map(r => r.status));
    const t5 = await nextToken(w1, 4);
    const big = await post('tdm:w', t5, 'x'.repeat(WORLD.maxBytes + 1));
    check('worldTooBig', big.status === 413 && !wsrv.debugRoom('tdm:w').world.ready, big.status);
    const t6 = await nextToken(w1, 5);
    const wrong = await post('tdm:w', 'not-the-token', JSON.stringify(M)), missing = await post('tdm:w', undefined, JSON.stringify(M)), noRoom = await post('tdm:nowhere', t6, JSON.stringify(M));

    // The upload: the server now holds the room's terrain and units
    const ok = await post('tdm:w', t6, JSON.stringify(M));
    await until(() => got(w1, MSG.WORLD_OK).length > 0);
    const world = wsrv.debugRoom('tdm:w')?.world;
    let maxDiff = 0, samples = 0;
    for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) {
        const x = -540 + i * 1400 / 19, z = -440 + j * 1200 / 19;
        maxDiff = Math.max(maxDiff, Math.abs(world.heightAt(x, z) - simHeightAt([fA.float, fB.float], x, z))); samples++;
    }
    const u0 = world.units[0];
    check('worldUploadOk', ok.status === 200 && ok.body?.h === H && ok.cors === '*' && got(w1, MSG.WORLD_OK)[0]?.h === H && world.ready && world.status === 'ready' && world.hash === H
        && maxDiff <= 0.06 && samples === 400 && world.units.length === 3 && u0.n === 'g0' && u0.position.x === -400.12 && u0.maxHp === 100 && u0.protector === 'g1'
        && world.units[1].bombOnly && world.units[2].air && !u0.air && world.pickups.collectibles.length === 2 && world.pickups.markers[0].z === 7,
    { status: ok.status, maxDiff, units: world?.units.length });
    const reused = await post('tdm:w', t6, JSON.stringify(M));
    check('worldTokenRejected', [wrong, missing, noRoom, reused].every(r => r.status === 403 && r.cors === '*'), [wrong, missing, noRoom, reused].map(r => r.status));

    // A later client with another map is told and counted; one with the same map is fine
    const w2 = await client({ mode: 'tdm', room: 'w', name: 'W2', seed: 4242 }, url), w3 = await client({ mode: 'tdm', room: 'w', name: 'W3', seed: 4242 }, url);
    w2.ws.send(encode(MSG.WORLD_HASH, { h: 'deadbeef' }));
    w3.ws.send(encode(MSG.WORLD_HASH, { h: H }));
    await until(() => got(w2, MSG.WORLD_BAD).length > 0 && got(w3, MSG.WORLD_OK).length > 0);
    const bad = got(w2, MSG.WORLD_BAD)[0];
    check('worldBadHash', w2.first.world === 'ready' && bad?.h === 'deadbeef' && bad.room === H && got(w2, MSG.WORLD_NEED).length === 0 && got(w3, MSG.WORLD_OK)[0]?.h === H
        && world.mismatches === 1 && wsrv.stats().worldMismatches === 1, { bad, mismatches: world.mismatches });

    // Shared skies has no enemy units: a manifest with zero units is fine
    const z1 = await client({ mode: 'skies', room: 'z', name: 'Z1', seed: 7 }, url);
    const M0 = { v: WORLD.version, seed: 7, mode: 'skies', fields: [fB.wire], units: [], pickups: { collectibles: [], markers: [] } };
    z1.ws.send(encode(MSG.WORLD_HASH, { h: manifestHash(M0) }));
    const zero = await post('skies:z', await nextToken(z1, 0), JSON.stringify(M0));
    check('worldZeroUnitsOk', zero.status === 200 && wsrv.debugRoom('skies:z').world.ready && wsrv.debugRoom('skies:z').world.units.length === 0, zero.status);

    // A __proto__ key in the body never reaches Object.prototype (nor the stored units)
    const pp = await client({ mode: 'skies', room: 'pp', name: 'PP', seed: 8 }, url);
    const MP = manifest(8, 'skies', [fB], [{ n: 'g0', kind: 'tank', p: [1, 2, 3], r: 6, hp: 100, xp: 50, hostile: true, bombOnly: false, protector: null }]);
    pp.ws.send(encode(MSG.WORLD_HASH, { h: manifestHash(MP) }));
    const poisoned = JSON.stringify(MP).replace('{"v":1', '{"__proto__":{"polluted":"yes"},"v":1').replace('{"n":"g0"', '{"__proto__":{"polluted":"yes"},"n":"g0"');
    const ppRes = await post('skies:pp', await nextToken(pp, 0), poisoned);
    const ppUnit = wsrv.debugRoom('skies:pp')?.world.units[0];
    check('worldNoProtoPollution', poisoned.includes('__proto__') && ppRes.status === 200 && ({}).polluted === undefined && Object.prototype.polluted === undefined && ppUnit && ppUnit.polluted === undefined, ppRes.status);

    // Protocol 14: a Phase 4 client (a cached page) is told to reload — it cannot join with Phase 4's WELCOME.arena and rules
    const v13 = await client({ v: 13, mode: 'tdm', room: 'w', name: 'Old' }, url);
    check('protocolV13Rejected', PROTOCOL_VERSION === 14 && v13.first.t === MSG.REJECT && /≠ server 14/.test(v13.first.reason) && /reload the page/.test(v13.first.reason), v13.first);
    for (const c of [w1, w2, w3, z1, pp]) c.ws.close();
    await wsrv.close();
}

// WR-06: the room's map is one client's upload — when most of the room has another map, or its uploader left with nobody
// else on that map, the server drops it and asks a client with the most reported map for a new one
{
    const msrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE }), url = `ws://127.0.0.1:${msrv.port}`, http = `http://127.0.0.1:${msrv.port}`, SEED = 4545;
    const fld = field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05);
    const unit = xp => ({ n: 'g0', kind: 'tank', p: [10, 20, 30], r: 6, hp: 100, xp, hostile: true, bombOnly: false, protector: null });
    const M = manifest(SEED, 'tdm', [fld], [unit(50)]), H = manifestHash(M);
    const MX = manifest(SEED, 'tdm', [fld], [unit(1e6)]), HX = manifestHash(MX); // a doctored copy: one farm kill, max level
    const room = key => msrv.debugRoom(key);
    const hello = (r, name) => ({ mode: 'tdm', room: r, name, seed: SEED });
    const askFor = cs => cs.find(c => got(c, MSG.WORLD_NEED).length);

    // Majority: the doctored upload goes first; two honest players then outvote it
    const ev = await client(hello('maj', 'Evil'), url);
    ev.ws.send(encode(MSG.WORLD_HASH, { h: HX }));
    await postWorld(http, 'tdm:maj', await nextToken(ev, 0), JSON.stringify(MX));
    await until(() => room('tdm:maj').world.hash === HX);
    const h1 = await client(hello('maj', 'H1'), url), h2 = await client(hello('maj', 'H2'), url);
    h1.ws.send(encode(MSG.WORLD_HASH, { h: H }));
    await until(() => got(h1, MSG.WORLD_BAD).length > 0);
    const keptOneToOne = room('tdm:maj').world.hash === HX && !got(h1, MSG.WORLD_NEED).length; // 1 of 3: no majority yet
    h2.ws.send(encode(MSG.WORLD_HASH, { h: H }));
    await until(() => askFor([h1, h2]));
    const asked = askFor([h1, h2]), dropped = !room('tdm:maj').world.ready && !got(ev, MSG.WORLD_NEED).slice(1).length;
    const up = await postWorld(http, 'tdm:maj', got(asked, MSG.WORLD_NEED)[0].token, JSON.stringify(M));
    await until(() => got(h2, MSG.WORLD_OK).length > 0 && got(ev, MSG.WORLD_BAD).length > 0);
    const w = room('tdm:maj').world;
    check('worldMajorityReplaces', keptOneToOne && dropped && up.status === 200 && w.ready && w.hash === H && w.unit('g0').xp === 50 && room('tdm:maj').sim
        && got(h1, MSG.WORLD_OK).length > 0 && got(ev, MSG.WORLD_BAD)[0]?.room === H, { keptOneToOne, dropped, up: up.status, hash: w.hash });

    // Orphaned: the uploader leaves and nobody left has its map
    const ev2 = await client(hello('orph', 'Evil2'), url);
    ev2.ws.send(encode(MSG.WORLD_HASH, { h: HX }));
    await postWorld(http, 'tdm:orph', await nextToken(ev2, 0), JSON.stringify(MX));
    await until(() => room('tdm:orph').world.hash === HX);
    const h3 = await client(hello('orph', 'H3'), url);
    h3.ws.send(encode(MSG.WORLD_HASH, { h: H }));
    await until(() => got(h3, MSG.WORLD_BAD).length > 0);
    const kept = room('tdm:orph').world.hash === HX; // 1 of 2, the uploader still here
    ev2.ws.close();
    const t3 = await nextToken(h3, 0);
    const up3 = await postWorld(http, 'tdm:orph', t3, JSON.stringify(M));
    await until(() => got(h3, MSG.WORLD_OK).length > 0);
    check('worldOrphanReplaced', kept && up3.status === 200 && room('tdm:orph').world.hash === H, { kept, up3: up3.status, hash: room('tdm:orph').world.hash });
    for (const c of [ev, h1, h2, h3]) c.ws.close();
    await msrv.close();
}

// Enemy-base unit HP (BOT-08): once a room's World Manifest is in, the server's unit table decides every UNIT_HIT and
// relays the hp after it to everyone, the shooter too; ids the manifest doesn't list keep the old relay. In a PvP room:
// it has enemies and no server bots (a co-op room's manifest now starts a sim, whose allied bots farm these same units)
{
    const usrv = await startMpServer({ port: 0, log: () => {}, match: NO_LIFECYCLE }), url = `ws://127.0.0.1:${usrv.port}`, http = `http://127.0.0.1:${usrv.port}`, SEED = 4343;
    const hello = name => ({ mode: 'pvp', room: 'units', name, seed: SEED });
    const units = [
        { n: 'g0', kind: 'turret', p: [10, 20, 30], r: 4, hp: 100, xp: 50, hostile: true, bombOnly: false, protector: 'g1' },
        { n: 'g1', kind: 'hangar', p: [20, 20, 30], r: 12, hp: 400, xp: 200, hostile: true, bombOnly: true, protector: null },
        { n: 'g2', kind: 'tank', p: [30, 20, 30], r: 6, hp: 600, xp: 80, hostile: true, bombOnly: false, protector: null },
        { n: 'g3', kind: 'truck', p: [40, 20, 30], r: 5, hp: 50, xp: 20, hostile: true, bombOnly: false, protector: null },
        { n: 'g4', kind: 'tank', p: [2900, 20, 2900], r: 6, hp: 600, xp: 80, hostile: true, bombOnly: false, protector: null },      // far from everyone
        { n: 'g5', kind: 'bunker', p: [50, 20, 30], r: 10, hp: 100000, xp: 300, hostile: true, bombOnly: false, protector: null }, // takes a long time
        { n: 'a0', kind: 'helicopter', p: [0, 120, 0], r: 8, hp: 80, xp: 100, hostile: true, bombOnly: false, protector: null, air: true },
    ];
    const M = manifest(SEED, 'pvp', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], units), H = manifestHash(M);
    const room = () => usrv.debugRoom('pvp:units');
    const u1 = await client(hello('U1'), url), u2 = await client(hello('U2'), url);
    const hits = (c, n) => got(c, MSG.UNIT_HIT).filter(h => h.n === n);

    // Before the manifest: the old relay (no hp), logged; the upload then applies the log to the table
    u1.ws.send(encode(MSG.UNIT_HIT, { n: 'g2', dmg: 30, w: 'bullet' }));
    await until(() => hits(u2, 'g2').length === 1);
    const pre = hits(u2, 'g2')[0];
    u1.ws.send(encode(MSG.WORLD_HASH, { h: H }));
    const up = await postWorld(http, 'pvp:units', await nextToken(u1, 0), JSON.stringify(M));
    await until(() => room().world.ready);
    const g2 = room().world.unit('g2');
    check('logAppliedOnReady', up.status === 200 && pre && !('hp' in pre) && hits(u1, 'g2').length === 0 && g2.hp === 570 && g2.maxHp === 600 && !room().units.g2,
        { status: up.status, pre, hp: g2?.hp, log: room().units });

    // The shared rule and the cap on the server; the hp after each hit goes to the shooter and everyone else
    u1.ws.send(encode(MSG.UNIT_HIT, { n: 'g0', dmg: 10, w: 'bullet' }));  // its protector (g1) lives: dropped
    u1.ws.send(encode(MSG.UNIT_HIT, { n: 'g1', dmg: 10, w: 'bullet' }));  // bombOnly vs a gun: dropped
    u1.ws.send(encode(MSG.UNIT_HIT, { n: 'g1', dmg: 100, w: 'bomb' }));   // applied: 300
    u1.ws.send(encode(MSG.UNIT_HIT, { n: 'g2', dmg: 900, w: 'missile' })); // capped at 500: 70
    u1.ws.send(encode(MSG.UNIT_HIT, { n: 'g1', dmg: 300, w: 'napalm' })); // the protector burns down: 0
    u1.ws.send(encode(MSG.UNIT_HIT, { n: 'g0', dmg: 10, w: 'bullet' }));  // now it can be hit: 90
    await until(() => hits(u1, 'g0').length >= 1 && hits(u2, 'g0').length >= 1);
    await wait(60);
    const seen = c => got(c, MSG.UNIT_HIT).filter(h => 'hp' in h).map(h => [h.from, h.n, h.w, h.dmg, h.hp]);
    const want = [[u1.first.id, 'g1', 'bomb', 100, 300], [u1.first.id, 'g2', 'missile', 500, 70], [u1.first.id, 'g1', 'napalm', 300, 0], [u1.first.id, 'g0', 'bullet', 10, 90]];
    check('unitHpAuthority', JSON.stringify(seen(u1)) === JSON.stringify(want) && JSON.stringify(seen(u2)) === JSON.stringify(want)
        && room().world.unit('g1').hp === 0 && room().world.unit('g0').hp === 90, { u1: seen(u1), u2: seen(u2) });

    // Exactly 0 destroys it everywhere; a later hit on it is dropped. Hits from two players apply in arrival order
    u2.ws.send(encode(MSG.UNIT_HIT, { n: 'g3', dmg: 20, w: 'bullet' }));
    await until(() => hits(u1, 'g3').length === 1);
    u1.ws.send(encode(MSG.UNIT_HIT, { n: 'g3', dmg: 30, w: 'bullet' }));
    await until(() => hits(u2, 'g3').length === 2);
    u2.ws.send(encode(MSG.UNIT_HIT, { n: 'g3', dmg: 5, w: 'bomb' }));
    await wait(120);
    const g3 = c => hits(c, 'g3').map(h => [h.from, h.hp]);
    const want3 = [[u2.first.id, 30], [u1.first.id, 0]];
    check('unitDiesAtZero', JSON.stringify(g3(u1)) === JSON.stringify(want3) && JSON.stringify(g3(u2)) === JSON.stringify(want3) && room().world.unit('g3').hp === 0,
        { u1: g3(u1), u2: g3(u2) });

    // A late joiner gets the server's hp of every damaged unit (and nothing for the untouched ones)
    const u3 = await client(hello('U3'), url);
    check('lateJoinerUnitHp', JSON.stringify(u3.first.unitHp) === JSON.stringify({ g0: 90, g1: 0, g2: 70, g3: 0 }) && Object.keys(u3.first.units ?? {}).length === 0,
        { unitHp: u3.first.unitHp, units: u3.first.units });

    // A unit the manifest does not list: the old relay to the others, no hp, logged for late joiners
    u1.ws.send(encode(MSG.UNIT_HIT, { n: 'g5000', dmg: 7, w: 'bullet' }));
    await until(() => hits(u2, 'g5000').length === 1);
    await wait(60);
    const u4 = await client(hello('U4'), url);
    const q = hits(u2, 'g5000')[0];
    check('questUnitLegacy', q?.from === u1.first.id && q.dmg === 7 && !('hp' in q) && hits(u1, 'g5000').length === 0 && u4.first.units?.g5000?.bullet === 7
        && !('g5000' in (u4.first.unitHp ?? {})), { q, units: u4.first.units });

    // WR-08: the server's own unit HP has the server's own limits — out of reach or dead, a hit is dropped; per shooter a
    // second, no more than BOT_HIT_BUDGET_PER_S lands
    await wait(1100); // a fresh budget second for U1
    for (let k = 0; k < 10; k++) u1.ws.send(encode(MSG.UNIT_HIT, { n: 'g5', dmg: 500, w: 'missile' }));
    u1.ws.send(encode(MSG.UNIT_HIT, { n: 'g4', dmg: 50, w: 'missile' }));   // ~4000 away: out of reach
    u3.ws.send(encode(MSG.DOWN, {}));
    u3.ws.send(encode(MSG.UNIT_HIT, { n: 'g2', dmg: 10, w: 'bullet' }));    // a dead shooter
    await until(() => hits(u4, 'g5').length > 0);
    await wait(150);
    const spent = 100000 - room().world.unit('g5').hp;
    check('unitHitLimits', spent <= BOT_HIT_BUDGET_PER_S && spent > BOT_HIT_BUDGET_PER_S - 500 && room().world.unit('g4').hp === 600 && room().world.unit('g2').hp === 70
        && hits(u4, 'g4').length === 0, { spent, g4: room().world.unit('g4').hp, g2: room().world.unit('g2').hp });
    for (const c of [u1, u2, u3, u4]) c.ws.close();
    await usrv.close();
}

// Server bots (BOT-01, BOT-02): once a TDM room's World Manifest is in, the server fills both teams with its own bots,
// flies them, checks players' hits on them and scores their kills; clients' BOT / BOT_DOWN are ignored there
{
    const LIMIT = 3; // a ram scores for both teams (BOT-10): room for it before the deciding kill
    const bsrv = await startMpServer({ port: 0, log: () => {}, match: { warmupMs: 0, scoreLimit: LIMIT, timeLimitMs: 0, resultsMs: 300 }, emptyRoomTtlMs: 400 });
    const url = `ws://127.0.0.1:${bsrv.port}`, http = `http://127.0.0.1:${bsrv.port}`, SEED = 777;
    const hello = name => ({ mode: 'tdm', room: 'bots', name, seed: SEED });
    const M = manifest(SEED, 'tdm', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], []), H = manifestHash(M);
    const room = () => bsrv.debugRoom('tdm:bots');
    const snapBots = c => lastSnap(c)?.bots ?? [];
    /** Put a server bot at p (as if it had flown there): the tests' shooter is at its spawn. */
    const park = (id, p) => { const bot = room().sim.bots.get(id); bot.ace.group.position.set(p[0], p[1], p[2]); bot.history.length = 0; return bot; };
    const near = (c, dx) => [c.first.spawn.p[0] + dx, c.first.spawn.p[1], c.first.spawn.p[2]];
    /** FIRE a missile from `c`'s spawn: a missile hit on a bot needs a missile its shooter fired (WR-03). */
    const fireMissile = c => c.ws.send(encode(MSG.FIRE, { w: 'missile', p: c.first.spawn.p, d: [0, 0, 1] }));
    // The bots fly free meanwhile, and their crashes score too (BOT-10): score checks compare with a snapshot taken right
    // before the scored action
    const score = () => [...room().score];
    const plus = (s0, dr, db) => JSON.stringify(room().score) === JSON.stringify([s0[0] + dr, s0[1] + db]);

    const red = await client(hello('Red'), url), blue = await client(hello('Blue'), url);
    await wait(200);
    check('tdmBotsWaitForWorld', got(red, MSG.SNAP).length >= 2 && got(red, MSG.SNAP).every(s => !s.bots?.length) && red.first.bots?.length === 0 && red.first.world === 'pending'
        && room().sim === null && got(red, MSG.BOT_ROSTER).length === 0 && blue.first.team === 1, { snaps: got(red, MSG.SNAP).length, sim: !!room().sim });

    // The upload: the server's bots appear (5 − humans per team), tiers by BOT_SLOTS, names from the callsign pool
    red.ws.send(encode(MSG.WORLD_HASH, { h: H }));
    const up = await postWorld(http, 'tdm:bots', await nextToken(red, 0), JSON.stringify(M));
    await until(() => got(blue, MSG.BOT_ROSTER).length > 0 && snapBots(blue).length > 0);
    const roster = got(blue, MSG.BOT_ROSTER).at(-1)?.bots ?? [];
    const tiers = t => roster.filter(b => b.team === t).map(b => b.tier);
    const names = roster.map(b => b.name);
    check('tdmServerBots', up.status === 200 && snapBots(blue).length === 8 && roster.length === 8 && [0, 1].every(t => JSON.stringify(tiers(t)) === JSON.stringify(BOT_SLOTS.slice(0, 4)))
        && new Set(names).size === 8 && names.every(n => n !== 'Red' && n !== 'Blue' && /^\S+ \S+$/.test(n)) && roster.every(b => b.lvl === 1 && b.mh > 0)
        && snapBots(blue).every(e => Array.isArray(e) && e.length === 11 && roster.some(b => b.id === e[0])), { status: up.status, snap: snapBots(blue).length, roster });

    // They fly: every bot moves between snapshots
    const at = new Map(snapBots(red).map(e => [e[0], e.slice(1, 4)]));
    await wait(400);
    const moved = snapBots(red).filter(e => at.has(e[0])).map(e => Math.hypot(...e.slice(1, 4).map((v, i) => v - at.get(e[0])[i])));
    check('tdmBotsMove', moved.length === 8 && moved.every(d => d > 5), moved.map(d => +d.toFixed(1)));

    // A late joiner gets the roster in WELCOME; the weakest bot of its team makes room (BOT_DOWN gone)
    const red2 = await client(hello('Red2'), url);
    await until(() => got(blue, MSG.BOT_DOWN).some(d => d.gone));
    const gone = got(blue, MSG.BOT_DOWN).find(d => d.gone), roster2 = got(blue, MSG.BOT_ROSTER).at(-1)?.bots ?? [];
    check('botLeavesForPlayer', red2.first.team === 0 && red2.first.bots?.length === 8 && gone?.team === 0 && roster.find(b => b.id === gone.bot)?.tier === 'easy'
        && roster2.length === 7 && roster2.filter(b => b.team === 0).length === 3 && !roster2.some(b => b.id === gone.bot), { gone, n: roster2.length });
    {   // WR-01: the joiner's first spawn has its grace in the sim too (the sim learns of it only after placeAtSpawn)
        const grace = room().sim.humans.get(red2.first.id)?.graceUntil ?? -Infinity, left = grace - performance.now();
        check('joinSpawnGrace', left > 1000 && left <= 5000, { left });
    }

    // Players' hits on bots go to the server: a teammate's hit does nothing, an enemy's lethal hit downs the bot for the shooter
    const redBot = roster2.find(b => b.team === 0), blueBot = roster2.find(b => b.team === 1 && b.tier === 'easy'), blueBot2 = roster2.find(b => b.team === 1 && b.tier === 'medium');
    const friend = park(redBot.id, near(red, 70)), hp0 = friend.ace.hp;
    report(red); fireMissile(red);
    red.ws.send(encode(MSG.BOT_HIT, { bot: redBot.id, dmg: 1000, w: 'missile', p: near(red, 70) }));
    await wait(120);
    check('botHitFriendlyDropped', friend.alive && friend.ace.hp === hp0 && !got(blue, MSG.BOT_DOWN).some(d => d.bot === redBot.id), { hp: friend.ace.hp, hp0 });

    park(blueBot.id, near(red, -70));
    await wait(200); // Red's last report is now too old for the bots to hit it: its hit is refused too (WR-05)
    fireMissile(red);
    red.ws.send(encode(MSG.BOT_HIT, { bot: blueBot.id, dmg: 1000, w: 'missile', p: near(red, -70) }));
    await wait(120);
    const shielded = room().sim.bots.get(blueBot.id).alive && !got(blue, MSG.BOT_DOWN).some(d => d.bot === blueBot.id);
    park(blueBot.id, near(red, -70));
    report(red); fireMissile(red);
    const s0 = score();
    red.ws.send(encode(MSG.BOT_HIT, { bot: blueBot.id, dmg: 1000, w: 'missile', p: near(red, -70) }));
    await until(() => got(blue, MSG.BOT_DOWN).some(d => d.bot === blueBot.id));
    const killScored = plus(s0, 1, 0);
    await wait(80);
    const down = got(blue, MSG.BOT_DOWN).find(d => d.bot === blueBot.id), sc = got(blue, MSG.SCORE).at(-1);
    check('staleShooterRefused', shielded);
    check('botHitKills', down?.by === red.first.id && down.byTeam === 0 && down.team === 1 && down.name === blueBot.name && down.xp > 0 && !down.gone
        && sc?.stats[`p${red.first.id}`]?.k === 1 && sc.stats[`b:${blueBot.name}`]?.d >= 1 && sc.stats[`b:${blueBot.name}`]?.team === 1 && !room().sim.bots.get(blueBot.id).alive, { down, stats: sc?.stats });
    check('tdmBotKillScores', killScored, { s0, score: sc?.score });

    // Clients can't speak for the server's bots: the host's BOT / BOT_DOWN are dropped, BOT_HIT never goes to the host
    const bots0 = got(blue, MSG.BOT).length, downs0 = got(blue, MSG.BOT_DOWN).length, s1 = score();
    red.ws.send(encode(MSG.BOT, { bots: [{ id: 'x1', name: 'Fake', p: [0, 100, 0], q: [0, 0, 0, 1], hp: 90 }] }));
    red.ws.send(encode(MSG.BOT_DOWN, { bot: blueBot2.id, name: blueBot2.name, team: 1, by: red.first.id, byTeam: 0, xp: 100 }));
    blue.ws.send(encode(MSG.BOT_HIT, { bot: redBot.id, dmg: 5, w: 'bullet' }));
    await wait(150);
    check('botMsgIgnoredInTdm', got(blue, MSG.BOT).length === bots0 && got(blue, MSG.BOT_DOWN).length === downs0 && got(red, MSG.BOT_HIT).length === 0
        && plus(s1, 0, 0) && room().sim.bots.get(blueBot2.id).alive && !room().sim.bots.has('x1'), { s1, score: room().score });

    // Bot-vs-bot kills still score (BOT-10): the event hitBot emits (downBot with the killer bot) — the killer's team +1, no col
    {
        const killer = room().sim.bots.get(blueBot2.id), victim = [...room().sim.bots.values()].find(x => x.team === 0 && x.alive && x.id !== redBot.id);
        const s2 = score();
        room().sim.downBot(victim.id, killer.id); // scored synchronously, inside the call
        const scored = plus(s2, 0, 1);
        await until(() => got(red, MSG.BOT_DOWN).some(d => d.bot === victim.id));
        const dn = got(red, MSG.BOT_DOWN).find(d => d.bot === victim.id);
        check('botVsBotScores', scored && dn?.byBot === killer.name && dn.by === null && dn.byTeam === 1 && !('col' in dn) && !dn.crash, { s2, score: room().score, dn });
    }

    // Flying into an enemy bot is a collision (BOT-10): both go down, each credited with the other's kill, each team +1;
    // into a teammate's, nothing (WR-02)
    park(blueBot2.id, near(blue, 25));
    report(blue);
    blue.ws.send(encode(MSG.BOT_HIT, { bot: blueBot2.id, dmg: 0, w: 'missile', ram: true }));
    park(redBot.id, near(blue, -25)); // the other side of Blue: clear of blueBot2 (no mid-air between the two)
    room().sim.combat.recordHit(blue.first.id, 3, 'gun', { bot: gone.bot, name: gone.name, team: gone.team }, performance.now()); // WR-09: a gone bot's last shot
    const s3 = score(), redK0 = room().stats[`b:${redBot.name}`]?.k ?? 0, redD0 = room().stats[`b:${redBot.name}`]?.d ?? 0;
    blue.ws.send(encode(MSG.BOT_HIT, { bot: redBot.id, dmg: 0, w: 'missile', ram: true }));
    await until(() => got(red, MSG.BOT_DOWN).some(d => d.bot === redBot.id) && got(red, MSG.DOWN).some(d => d.id === blue.first.id));
    const ramScored = plus(s3, 1, 1), owed = room().sim.bots.get(redBot.id)?.owedXp;
    await wait(80);
    const rammed = got(red, MSG.BOT_DOWN).find(d => d.bot === redBot.id), rammer = got(red, MSG.DOWN).find(d => d.id === blue.first.id), st = got(red, MSG.SCORE).at(-1)?.stats ?? {};
    check('botRamDowns', rammed?.by === blue.first.id && rammed.byTeam === 1 && rammed.col === true && rammed.crash === true && rammed.xp > 0 && ramScored
        && rammer?.by === null && rammer.byTeam === 0 && rammer.bot === redBot.name && rammer.col === true && !room().players.get(blue.first.id).alive
        && st[`p${blue.first.id}`]?.k === 1 && st[`p${blue.first.id}`]?.d === 1 && st[`b:${redBot.name}`]?.k === redK0 + 1 && st[`b:${redBot.name}`]?.d === redD0 + 1
        && owed === PVP_KILL_XP && room().sim.bots.get(blueBot2.id).alive
        && !got(red, MSG.BOT_DOWN).some(d => d.bot === blueBot2.id) && !st[`b:${gone.name}`], { rammed, rammer, s3, score: room().score, owed, blue: st[`p${blue.first.id}`], bot: st[`b:${redBot.name}`] });

    // A downed bot is back LIMITS.respawnMs later, same name, level kept
    await until(() => snapBots(red).some(e => e[0] === blueBot.id), LIMITS.respawnMs + 1500);
    const back = room().sim.bots.get(blueBot.id);
    check('botRespawns', back?.alive && back.name === blueBot.name && back.tierName === 'easy' && snapBots(red).some(e => e[0] === blueBot.id), { alive: back?.alive, downAt: back?.downAt });

    // A fresh match: every bot starts over at level 1 (one levelled up first), back near its team's start
    room().sim.creditKill(blueBot2.id, 5000);
    const lvlUp = room().sim.bots.get(blueBot2.id).ace.level;
    park(blueBot2.id, near(red, -70));
    report(red); fireMissile(red);
    room().score[0] = LIMIT - 1; room().score[1] = Math.min(room().score[1], LIMIT - 1); // whatever the bots' crashes added
    red.ws.send(encode(MSG.BOT_HIT, { bot: blueBot2.id, dmg: 1000, w: 'missile', p: near(red, -70) })); // Red reaches the limit
    await until(() => got(red, MSG.MATCH).some(m => m.phase === 'warmup'), 3000); // results, then the next match's warmup
    await wait(120);
    const fresh = [...room().sim.bots.values()];
    check('matchRestartsBots', lvlUp > 1 && got(red, MSG.MATCH)[0]?.phase === 'end' && got(red, MSG.MATCH)[0].winner === 0 && fresh.length === 7 && fresh.every(b => b.alive && b.ace.level === 1)
        && fresh.every(b => Math.abs(b.ace.group.position.z - (b.team ? 1 : -1) * 1100) < 600) && (got(red, MSG.BOT_ROSTER).at(-1)?.bots ?? []).every(b => b.lvl === 1), { lvlUp, levels: fresh.map(b => b.ace.level) });

    // The fresh match scores again
    const target = [...room().sim.bots.values()].find(x => x.team === 1 && x.alive);
    park(target.id, near(red, -70));
    report(red); fireMissile(red);
    red.ws.send(encode(MSG.BOT_HIT, { bot: target.id, dmg: 1000, w: 'missile', p: near(red, -70) }));
    await until(() => room().score[0] >= 1);

    // BOT-07: everyone leaves — the room stays (paused: no steps, the bots hold still) for emptyRoomTtlMs; a rejoin resumes it
    const kept = room();
    for (const c of [red, blue, red2]) c.ws.close();
    await until(() => kept.players.size === 0 && kept.emptySince !== null);
    await wait(60);
    const frame0 = kept.sim.frame, poses0 = JSON.stringify(kept.sim.snapshot()), score0 = JSON.stringify(kept.score); // paused: nothing scores
    await wait(160); // three ticks
    check('emptyRoomPausesBots', room() === kept && kept.sim.frame === frame0 && JSON.stringify(kept.sim.snapshot()) === poses0 && kept.sim.bots.size === 10
        && bsrv.stats().rooms.some(r => r.room === 'bots' && r.players === 0), { frame0, frame: kept.sim.frame, bots: kept.sim.bots.size });
    const rejoin = await client(hello('Back'), url);
    await wait(200);
    check('rejoinResumes', room() === kept && kept.emptySince === null && rejoin.first.seed === SEED && JSON.stringify(rejoin.first.score) === score0 && kept.score[0] >= 1 && rejoin.first.world === 'ready'
        && rejoin.first.bots?.length === 10 && kept.sim.frame > frame0 && snapBots(rejoin).length > 0, { seed: rejoin.first.seed, score: rejoin.first.score, frame0, frame: kept.sim.frame });
    rejoin.ws.close();
    await until(() => kept.emptySince !== null);
    await wait(550);
    check('emptyRoomTtlDeletes', bsrv.debugRoom('tdm:bots') === null && !bsrv.stats().rooms.some(r => r.room === 'bots'), bsrv.stats().rooms);
    await bsrv.close();
}

// Server bots fire (BOT-03, D-06, D-07, D-11): a bot's hit goes to its victim only (BOT_FIRE); the victim's DOWN is credited
// from the server's own last-hit record whatever the client claims; flares are budgeted; bot missiles ride in SNAP.m
{
    const fsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE });
    const url = `ws://127.0.0.1:${fsrv.port}`, http = `http://127.0.0.1:${fsrv.port}`, SEED = 778;
    const hello = name => ({ mode: 'tdm', room: 'fire', name, seed: SEED });
    const M = manifest(SEED, 'tdm', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], []), H = manifestHash(M);
    const room = () => fsrv.debugRoom('tdm:fire');
    const red = await client(hello('Red'), url), blue = await client(hello('Blue'), url);
    red.ws.send(encode(MSG.WORLD_HASH, { h: H }));
    await postWorld(http, 'tdm:fire', await nextToken(red, 0), JSON.stringify(M));
    await until(() => room()?.sim && got(blue, MSG.BOT_ROSTER).length > 0);
    const sim = room().sim, redBot = [...sim.bots.values()].find(b => b.team === 0), blueBot = [...sim.bots.values()].find(b => b.team === 1);

    // A recorded bot hit (the path combat.step takes when a bullet lands) → BOT_FIRE to the victim alone
    sim.combat.recordHit(blue.first.id, 7, 'gun', { bot: redBot.id, name: redBot.name, team: 0 }, performance.now());
    await until(() => got(blue, MSG.BOT_FIRE).some(f => f.dmg === 7));
    await wait(80);
    const fire = got(blue, MSG.BOT_FIRE).find(f => f.dmg === 7);
    check('botFireToVictimOnly', fire?.w === 'gun' && fire.bot === redBot.name && fire.team === 0 && !got(red, MSG.BOT_FIRE).some(f => f.dmg === 7), { fire, red: got(red, MSG.BOT_FIRE) });

    // Blue goes down claiming its own team and a made-up bot: the server credits the bot that really hit it
    const xp0 = redBot.ace.xp, f0 = [...room().score];
    blue.ws.send(encode(MSG.DOWN, { by: null, byTeam: 1, bot: 'Fake' }));
    await until(() => got(red, MSG.DOWN).some(d => d.id === blue.first.id));
    await wait(80);
    const dn = got(red, MSG.DOWN).find(d => d.id === blue.first.id), sc = got(red, MSG.SCORE).at(-1);
    check('downAttributedFromLastHit', dn?.bot === redBot.name && dn.byTeam === 0 && dn.by === null && JSON.stringify(sc?.score) === JSON.stringify([f0[0] + 1, f0[1]])
        && sc.stats[`b:${redBot.name}`]?.k === 1 && sc.stats[`p${blue.first.id}`]?.d === 1 && !sc.stats['b:Fake'] && redBot.ace.xp >= xp0 + PVP_KILL_XP, { dn, score: sc?.score, stats: sc?.stats, xp: [xp0, redBot.ace.xp] });
    const usedUp = sim.combat.lastHitBy(blue.first.id, performance.now()) === null; // CR-03: one hit credits one death
    sim.combat.recordHit(blue.first.id, 3, 'gun', { bot: redBot.id, name: redBot.name, team: 0 }, performance.now()); // a hit landing as it died

    // A missile a bot launches (world.launchMissile → combat.spawnMissile) is in the next SNAP.m with its target
    const msl = sim.combat.spawnMissile(blueBot.ace, 1, sim.humans.get(red.first.id).target);
    await until(() => (lastSnap(red)?.m ?? []).some(e => e[0] === msl.id));
    const me = (lastSnap(red)?.m ?? []).find(e => e[0] === msl.id);
    check('snapCarriesMissiles', me?.length === 5 && me[4] === red.first.id && me.slice(1, 4).every(Number.isFinite) && Math.abs(me[1] - msl.position.x) < 30, me);

    // A player's missiles locked on an enemy bot (FIRE tb) become ghosts that bot's brain sees; at its own team's bot, none
    const sp = red.first.spawn.p, p2 = [sp[0] + 4, sp[1], sp[2]];
    report(red);
    red.ws.send(encode(MSG.FIRE, { w: 'missile', p: sp, p2, d: [0, 0, 1], tb: redBot.id }));
    red.ws.send(encode(MSG.FIRE, { w: 'missile', p: sp, p2, d: [0, 0, 1], tb: blueBot.id }));
    await until(() => sim.combat.ghosts.length >= 2);
    const gh = sim.combat.ghosts.map(g => ({ shooter: g.shooter, bot: g.bot }));
    check('fireTbMakesGhosts', gh.length === 2 && gh.every(g => g.shooter === red.first.id && g.bot === blueBot.id) && sim.adapter.incoming(blueBot.ace).length === 2, gh);

    // Flares: three in one reload window burn on the server; a fourth doesn't extend them (flare spam ≠ immunity)
    const cRed = room().players.get(red.first.id), until3 = [];
    for (let k = 0; k < 4; k++) {
        red.ws.send(encode(MSG.FIRE, { w: 'flare', p: red.first.spawn.p }));
        await until(() => (cRed.flareTimes?.length ?? 0) >= Math.min(k + 1, 3) && (k < 3 || got(blue, MSG.FIRE).filter(f => f.w === 'flare').length >= 4));
        until3.push(cRed.flareUntil);
        await wait(30);
    }
    check('flareRateLimited', until3[1] > until3[0] && until3[2] > until3[1] && until3[3] === until3[2] && sim.humans.get(red.first.id).flareUntil === until3[2]
        && until3[2] - performance.now() > 2000, until3);

    // CR-03: the bot's record doesn't outlive Blue's life — after the respawn, a crash (no new hit) is nobody's kill
    await until(() => got(blue, MSG.SPAWN).length > 0, LIMITS.respawnMs + 1500);
    const freshLife = sim.combat.lastHitBy(blue.first.id, performance.now()) === null, f1 = [...room().score];
    blue.ws.send(encode(MSG.DOWN, { by: null, byTeam: 0, bot: 'Fake' })); // and with no record, its hints don't count either (WR-04): Red +1 (BOT-10)
    await until(() => got(red, MSG.DOWN).filter(d => d.id === blue.first.id).length === 2);
    await wait(80);
    const dn2 = got(red, MSG.DOWN).filter(d => d.id === blue.first.id)[1];
    check('lastHitOneLifeOnly', usedUp && freshLife && dn2?.bot === null && dn2.byTeam === null && JSON.stringify(got(red, MSG.SCORE).at(-1)?.score) === JSON.stringify([f1[0] + 1, f1[1]])
        && got(red, MSG.SCORE).at(-1)?.stats[`b:${redBot.name}`]?.k === 1 && !got(red, MSG.SCORE).at(-1)?.stats['b:Fake'], { usedUp, freshLife, dn2, score: got(red, MSG.SCORE).at(-1)?.score });
    for (const c of [red, blue]) c.ws.close();
    await fsrv.close();
}

// Server bots farm the enemy bases (BOT-08, D-11): a bot's hit on a unit is applied by the server's table and relayed to
// every player as UNIT_HIT from 'b:<name>' with the hp; a unit it takes to 0 pays the bot its XP × RIVAL.farmXp
{
    const fsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE });
    const url = `ws://127.0.0.1:${fsrv.port}`, http = `http://127.0.0.1:${fsrv.port}`, SEED = 779;
    const hello = name => ({ mode: 'tdm', room: 'farm', name, seed: SEED });
    const far = (n, x, hp, xp) => ({ n, kind: 'tank', p: [x, 20, 2900], r: 6, hp, xp, hostile: true, bombOnly: false, protector: null }); // out of the bots' farm range
    const M = manifest(SEED, 'tdm', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], [far('g0', 2900, 100, 60), far('g1', 2800, 50, 40)]), H = manifestHash(M);
    const room = () => fsrv.debugRoom('tdm:farm');
    const red = await client(hello('Red'), url), blue = await client(hello('Blue'), url);
    red.ws.send(encode(MSG.WORLD_HASH, { h: H }));
    await postWorld(http, 'tdm:farm', await nextToken(red, 0), JSON.stringify(M));
    await until(() => room()?.sim && got(blue, MSG.BOT_ROSTER).length > 0);
    const sim = room().sim, bot = [...sim.bots.values()].find(b => b.team === 0);
    const xp0 = bot.ace.xp + RIVAL.xpPerLevel * ((bot.ace.level - 1) * bot.ace.level) / 2;
    sim.adapter.unitHit(bot.ace, { id: 'g0' }, 25, 'bullet');  // the brain's gun hit (fireGun) on a unit
    sim.adapter.unitHit(bot.ace, { id: 'g1' }, 60, 'bomb');    // a bomb burst that destroys one
    const mine = c => got(c, MSG.UNIT_HIT).filter(h => h.from === `b:${bot.name}`).map(h => [h.n, h.dmg, h.w, h.hp]);
    await until(() => mine(red).length === 2 && mine(blue).length === 2);
    const xp1 = bot.ace.xp + RIVAL.xpPerLevel * ((bot.ace.level - 1) * bot.ace.level) / 2;
    const want = [['g0', 25, 'bullet', 75], ['g1', 60, 'bomb', 0]];
    check('botUnitHitRelayed', JSON.stringify(mine(red)) === JSON.stringify(want) && JSON.stringify(mine(blue)) === JSON.stringify(want)
        && room().world.unit('g1').hp === 0 && xp1 - xp0 === Math.round(40 * RIVAL.farmXp), { red: mine(red), blue: mine(blue), xp: [xp0, xp1] });
    for (const c of [red, blue]) c.ws.close();
    await fsrv.close();
}

// BOT-10 collision scoring: enemy planes that collide both go down, each credited with the other's kill (each team +1);
// a player's ram on another player is a claim the server checks; a death with no enemy credit scores for the other team
{
    const csrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE }), url = `ws://127.0.0.1:${csrv.port}`;
    const hello = name => ({ mode: 'tdm', room: 'ram', name });
    const room = () => csrv.debugRoom('tdm:ram');
    const R1 = await client(hello('R1'), url), B1 = await client(hello('B1'), url), R2 = await client(hello('R2'), url);
    const pl = c => room().players.get(c.first.id);
    /** Put `c`'s accepted position at `p` and end its spawn grace (as if it had flown there a while ago). */
    const put = (c, p) => Object.assign(pl(c), { p, graceUntil: 0 });
    const ram = (c, target) => c.ws.send(encode(MSG.HIT, { target: target.first.id, ram: true }));
    const downs = c => got(c, MSG.DOWN);
    const kd = (key, k, d) => room().stats[key]?.k === k && room().stats[key]?.d === d;
    put(R1, [0, 100, 0]); put(R2, [10, 100, 0]); put(B1, [0, 100, RAM_RANGE - 5]);
    const noDowns = () => downs(R2).length === 0 && [R1, B1, R2].every(c => pl(c).alive) && JSON.stringify(room().score) === '[0,0]';

    ram(R1, R2); // a teammate
    await wait(150);
    check('ramTeammateRefused', R1.first.team === 0 && R2.first.team === 0 && B1.first.team === 1 && noDowns(), { downs: downs(R2), score: room().score });
    put(B1, [0, 100, RAM_RANGE + 30]);
    ram(R1, B1); // too far apart
    await wait(150);
    check('ramFarRefused', noDowns(), { downs: downs(R2), score: room().score });
    put(B1, [0, 100, RAM_RANGE - 5]);
    pl(B1).graceUntil = performance.now() + 5000; // B1 just spawned
    ram(R1, B1);
    await wait(150);
    const graceTarget = noDowns();
    pl(B1).graceUntil = 0; pl(R1).graceUntil = performance.now() + 5000; // R1 just spawned
    ram(R1, B1);
    await wait(150);
    check('ramGraceRefused', graceTarget && noDowns(), { downs: downs(R2), score: room().score });

    pl(R1).graceUntil = 0;
    B1.ws.send(encode(MSG.HIT, { target: R2.first.id, dmg: 4, w: 'bullet' })); // relayed: R2's later DOWN { by: B1 } may credit B1
    await wait(60);
    ram(R1, B1); // accepted: the rammed plane first, then the rammer
    await until(() => downs(R2).length >= 2);
    await wait(60);
    const [d1, d2] = downs(R2);
    check('pvpRamScores', d1?.id === B1.first.id && d1.by === R1.first.id && d1.byTeam === 0 && d1.col === true && d1.bot === null
        && d2?.id === R1.first.id && d2.by === B1.first.id && d2.byTeam === 1 && d2.col === true && d2.bot === null
        && JSON.stringify(room().score) === '[1,1]' && kd(`p${R1.first.id}`, 1, 1) && kd(`p${B1.first.id}`, 1, 1) && !pl(R1).alive && !pl(B1).alive,
    { d1, d2, score: room().score, stats: room().stats });

    ram(R2, B1); // at a dead target
    ram(B1, R2); // from a dead rammer
    await wait(150);
    check('ramWhileDeadRefused', downs(R2).length === 2 && pl(R2).alive && JSON.stringify(room().score) === '[1,1]', { downs: downs(R2).length, score: room().score });

    R2.ws.send(encode(MSG.DOWN, { by: B1.first.id, col: true })); // a client can't claim a collision: it's the PvP kill it claims
    await until(() => downs(R1).some(d => d.id === R2.first.id));
    await wait(60);
    const d3 = downs(R1).find(d => d.id === R2.first.id);
    check('clientCannotClaimCollision', d3?.by === B1.first.id && d3.byTeam === 1 && !('col' in d3) && JSON.stringify(room().score) === '[1,2]'
        && room().stats[`p${B1.first.id}`]?.k === 2, { d3, score: room().score });
    for (const c of [R1, B1, R2]) c.ws.close();
    await csrv.close();
}

// BOT-10: collision points go through the score limit like any kill — the rammed plane scores first, nothing after the end
{
    const msrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: { warmupMs: 0, scoreLimit: 2, timeLimitMs: 0, resultsMs: 300 } }), url = `ws://127.0.0.1:${msrv.port}`;
    const hello = name => ({ mode: 'tdm', room: 'end', name });
    const room = () => msrv.debugRoom('tdm:end');
    const R = await client(hello('R'), url), B = await client(hello('B'), url);
    Object.assign(room().players.get(R.first.id), { p: [0, 100, 0], graceUntil: 0 });
    Object.assign(room().players.get(B.first.id), { p: [0, 100, 10], graceUntil: 0 });
    room().score = [1, 1];
    R.ws.send(encode(MSG.HIT, { target: B.first.id, ram: true }));
    await until(() => got(R, MSG.MATCH).length > 0 && got(R, MSG.DOWN).length >= 2);
    await wait(60);
    const end = got(R, MSG.MATCH)[0];
    check('collisionEndsMatch', end?.phase === 'end' && end.reason === 'score' && end.winner === 0 && JSON.stringify(end.score) === '[2,1]' && got(R, MSG.DOWN).length === 2
        && JSON.stringify(room().score) === '[2,1]', { end, score: room().score, downs: got(R, MSG.DOWN) });
    for (const c of [R, B]) c.ws.close();
    await msrv.close();
}

// BOT-10 with server bots: an enemy mid-air is a kill and a death for each bot (each team +1); a teammate mid-air and a
// crash give the other team the points, nobody the kill
{
    const ssrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE });
    const url = `ws://127.0.0.1:${ssrv.port}`, http = `http://127.0.0.1:${ssrv.port}`, SEED = 780;
    const hello = name => ({ mode: 'tdm', room: 'air', name, seed: SEED });
    const M = manifest(SEED, 'tdm', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], []), H = manifestHash(M);
    const room = () => ssrv.debugRoom('tdm:air');
    const red = await client(hello('Red'), url), blue = await client(hello('Blue'), url);
    red.ws.send(encode(MSG.WORLD_HASH, { h: H }));
    await postWorld(http, 'tdm:air', await nextToken(red, 0), JSON.stringify(M));
    await until(() => room()?.sim && got(blue, MSG.BOT_ROSTER).length > 0 && room().sim.frame > 0); // a sim that has stepped: its clock dates the downs
    const sim = room().sim, alive = t => [...sim.bots.values()].filter(b => b.team === t && b.alive);
    const kd = b => ({ k: room().stats[`b:${b.name}`]?.k ?? 0, d: room().stats[`b:${b.name}`]?.d ?? 0 });
    const botDown = (c, b) => got(c, MSG.BOT_DOWN).find(d => d.bot === b.id);

    // Enemies: a (Red) flies into b (Blue)
    const [a] = alive(0), [b] = alive(1), lvA = a.ace.level, lvB = b.ace.level;
    let s0 = [...room().score], kdA = kd(a), kdB = kd(b);
    sim.adapter.midAir(a.ace, b.ace);
    const enemyScore = JSON.stringify(room().score) === JSON.stringify([s0[0] + 1, s0[1] + 1]);
    const enemyKd = kd(a).k === kdA.k + 1 && kd(a).d === kdA.d + 1 && kd(b).k === kdB.k + 1 && kd(b).d === kdB.d + 1;
    await until(() => botDown(red, a) && botDown(red, b));
    const [da, db] = [botDown(red, a), botDown(red, b)];
    check('botMidAirScores', enemyScore && enemyKd && da?.col === true && da.byBot === b.name && da.byTeam === 1 && db?.col === true && db.byBot === a.name && db.byTeam === 0
        && a.owedXp === BOT_XP * lvB && b.owedXp === BOT_XP * lvA, { s0, score: room().score, da, db, owed: [a.owedXp, b.owedXp] });

    // Teammates: c and d (Blue) collide — Red +2, no kills
    const [c, d] = alive(1);
    s0 = [...room().score]; const kdC = kd(c), kdD = kd(d);
    sim.adapter.midAir(c.ace, d.ace);
    const mateScore = JSON.stringify(room().score) === JSON.stringify([s0[0] + 2, s0[1]]);
    const mateKd = kd(c).k === kdC.k && kd(c).d === kdC.d + 1 && kd(d).k === kdD.k && kd(d).d === kdD.d + 1;
    await until(() => botDown(red, c) && botDown(red, d));
    const [dc, dd] = [botDown(red, c), botDown(red, d)];
    check('botTeammateMidAirScoresForOtherTeam', mateScore && mateKd && dc?.col === true && dc.byBot === null && dc.by === null && dc.byTeam === null && dd?.col === true && dd.byBot === null
        && c.owedXp === 0 && d.owedXp === 0, { s0, score: room().score, dc, dd });

    // A crash: the other team +1, a death for the bot
    const [e] = alive(0);
    s0 = [...room().score]; const kdE = kd(e);
    sim.adapter.crash(e.ace);
    const crashScore = JSON.stringify(room().score) === JSON.stringify([s0[0], s0[1] + 1]) && kd(e).d === kdE.d + 1 && kd(e).k === kdE.k;
    await until(() => botDown(red, e));
    const de = botDown(red, e);
    check('botCrashScoresForOtherTeam', crashScore && de?.crash === true && !('col' in de) && de.by === null && de.byBot === null && de.byTeam === null, { s0, score: room().score, de });
    for (const cl of [red, blue]) cl.ws.close();
    await ssrv.close();
}

// CR-02: an object with its own toString / valueOf where the server expects a string or number used to throw in the
// message handler and end the process — before joining (HELLO's room) as well as after
{
    const esrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE }), url = `ws://127.0.0.1:${esrv.port}`;
    const evil = { toString: 1 }, evil2 = { valueOf: {} };
    const dec = decode(JSON.stringify({ t: MSG.HELLO, room: evil, name: { inner: evil2 }, list: [evil] }));
    check('decodeDropsPrimitiveOverrides', dec && dec.room === undefined && dec.name.inner === undefined && dec.list[0] === undefined && decode('{"t":"ping","toString":1}') === null, dec);
    const pre = await client({ mode: 'pvp', room: evil, name: evil2 }, url);
    const e1 = await client({ mode: 'pvp', room: 'evil', name: 'E1' }, url), e2 = await client({ mode: 'pvp', room: 'evil', name: 'E2' }, url);
    const sends = [
        [MSG.STATE, { p: e1.first.spawn.p, q: [0, 0, 0, 1], s: evil, mh: evil2, hp: evil, f: evil }],
        [MSG.EVENT, { text: evil }],
        [MSG.HIT, { target: e2.first.id, dmg: evil, w: 'bullet' }],
        [MSG.UNIT_HIT, { n: 'g1', dmg: evil2, w: 'bullet' }],
        [MSG.BOT_HIT, { bot: 'b1', dmg: evil, w: 'missile' }],
        [MSG.DOWN, { by: evil, byTeam: evil2, bot: evil }],
    ];
    for (const [t, m] of sends) e1.ws.send(encode(t, m));
    await until(() => got(e2, MSG.DOWN).length > 0);
    const after = await client({ mode: 'pvp', room: 'evil', name: 'E3' }, url);
    check('craftedValuesNoCrash', pre.first.t === MSG.REJECT && after.first.t === MSG.WELCOME && got(e2, MSG.DOWN)[0]?.id === e1.first.id && got(e2, MSG.HIT)[0]?.dmg === 0,
        { pre: pre.first.t, after: after.first.t, down: got(e2, MSG.DOWN)[0], hit: got(e2, MSG.HIT)[0] });
    for (const c of [e1, e2, after]) c.ws.close();
    await esrv.close();
}

// Limits and validation
const wrongVersion = await client({ v: 1, room: 'x' });
const badRoom = await client({ room: '../etc' });
check('rejects', wrongVersion.first.t === MSG.REJECT && badRoom.first.t === MSG.REJECT);
const crowd = [];
for (let i = 0; i < LIMITS.maxPlayers; i++) crowd.push(await client({ room: 'full', name: `C${i}` }));
const extra = await client({ room: 'full' });
check('roomCap', extra.first.t === MSG.REJECT && extra.first.reason === 'room full' && new Set(crowd.map(c => c.first.slot)).size === LIMITS.maxPlayers);
const pong = new Promise(r => a.ws.on('message', raw => { const m = JSON.parse(raw); if (m.t === MSG.PONG) r(m); }));
a.ws.send(encode(MSG.PING, { c: 42 }));
check('ping', (await pong).c === 42);
{
    const list = (await (await fetch(`${HTTP}/rooms`)).json()).rooms;
    const byKey = k => list.find(r => `${r.mode}:${r.room}` === k);
    check('roomsListDefaults', ['tdm', 'ctf', 'pvp', 'coop', 'skies', 'rotation'].every(m => byKey(`${m}:lobby`)?.isDefault) && byKey('ctf:lobby').rules.sl === 1000 && byKey('tdm:lobby').rules.sl === 1000, list.map(r => `${r.mode}:${r.room}`));
    check('roomsListCounts', byKey('tdm:war')?.players === 3 && byKey('tdm:war')?.bots === 7 && byKey('tdm:war')?.running && byKey('pvp:lobby')?.running === false && byKey('pvp:lobby')?.players === 0, byKey('tdm:war'));
}
check('health', srv.stats().players === 2 + 3 + 2 + 3 + LIMITS.maxPlayers, srv.stats().players);

for (const c of [a, b, p1, p2, p3, g, g2, r1, b1, r2, ...crowd]) c.ws.close();
await wait(150);
check('roomsCleanedUp', srv.stats().rooms.length === 0, srv.stats().rooms);
await srv.close();

// TLS: https:// page and wss:// connection with a self-signed certificate
const { default: selfsigned } = await import('selfsigned');
const pems = await selfsigned.generate([{ name: 'commonName', value: 'test' }], { keySize: 2048, algorithm: 'sha256' });
const tlsSrv = await startMpServer({ port: 0, log: () => {}, match: NO_LIFECYCLE, tls: { cert: pems.cert, key: pems.private } });
const tlsWelcome = await new Promise((done, fail) => {
    const ws = new WebSocket(`wss://127.0.0.1:${tlsSrv.port}`, { rejectUnauthorized: false });
    ws.on('open', () => ws.send(encode(MSG.HELLO, { v: PROTOCOL_VERSION, mode: 'skies', room: 'tls', name: 'T', seed: 7 })));
    ws.on('message', raw => { ws.close(); done(JSON.parse(raw)); });
    ws.on('error', fail);
});
check('tlsWss', tlsWelcome.t === MSG.WELCOME && tlsWelcome.seed === 7);
await tlsSrv.close();

// Real client IP behind the tunnel, and the connection caps at the HTTP upgrade (HOST-03)
{
    const fake = (peer, headers) => ({ socket: { remoteAddress: peer }, headers });
    const cf = { 'cf-connecting-ip': '203.0.113.5' };
    const r = {
        cfLoopback: clientIp(fake('127.0.0.1', cf), 'cloudflare'),
        cfRemotePeer: clientIp(fake('198.51.100.7', cf), 'cloudflare'),
        noTrust: clientIp(fake('127.0.0.1', cf), null),
        xffLast: clientIp(fake('127.0.0.1', { 'x-forwarded-for': '198.51.100.1, 198.51.100.2' }), 'xff'),
        mapped: clientIp(fake('::ffff:10.0.0.2', {}), null),
        cfIgnoresXff: clientIp(fake('127.0.0.1', { 'x-forwarded-for': '198.51.100.9' }), 'cloudflare'),
        xffIgnoresCf: clientIp(fake('127.0.0.1', cf), 'xff'),
        v6Loopback: clientIp(fake('::1', cf), 'cloudflare'),
        mappedLoopback: clientIp(fake('::ffff:127.0.0.1', cf), 'cloudflare'),
        unknownMode: clientIp(fake('127.0.0.1', cf), true),
        blankHeader: clientIp(fake('127.0.0.1', { 'cf-connecting-ip': '  ' }), 'cloudflare'),
    };
    check('clientIpTrustModes', r.cfLoopback === '203.0.113.5' && r.cfRemotePeer === '198.51.100.7' && r.noTrust === '127.0.0.1' && r.xffLast === '198.51.100.2'
        && r.mapped === '10.0.0.2' && r.cfIgnoresXff === '127.0.0.1' && r.xffIgnoresCf === '127.0.0.1' && r.v6Loopback === '203.0.113.5'
        && r.mappedLoopback === '203.0.113.5' && r.unknownMode === '127.0.0.1' && r.blankHeader === '127.0.0.1', r);

    /** Open a WebSocket without saying hello: { ws, open: true }, or { open: false, status } when the upgrade is refused. */
    const dial = (url, opts = {}) => new Promise(done => {
        const ws = new WebSocket(url, opts);
        ws.on('open', () => done({ ws, open: true }));
        ws.on('unexpected-response', (req, res) => { done({ ws, open: false, status: res.statusCode }); res.resume(); req.destroy(); });
        ws.on('error', e => done({ ws, open: false, error: e.message }));
    });
    const as = ip => ({ headers: { 'cf-connecting-ip': ip } });
    const closeAll = async list => { for (const d of list) if (d.open) d.ws.close(); };

    const capSrv = await startMpServer({ port: 0, log: () => {}, trustProxy: 'cloudflare', maxPerIp: 2 });
    const capUrl = `ws://127.0.0.1:${capSrv.port}`;
    const same = [await dial(capUrl, as('203.0.113.10')), await dial(capUrl, as('203.0.113.10')), await dial(capUrl, as('203.0.113.10'))];
    check('perIpCapRefuses', same[0].open && same[1].open && !same[2].open && same[2].status === 429, same.map(d => d.open || d.status));
    const other = await dial(capUrl, as('203.0.113.11'));
    check('perIpCapPerRealIp', other.open && capSrv.connections().perIp['203.0.113.10'] === 2 && capSrv.connections().perIp['203.0.113.11'] === 1, capSrv.connections());
    await closeAll([...same, other]);
    await until(() => Object.keys(capSrv.connections().perIp).length === 0);

    const burst = await Promise.all(Array.from({ length: 10 }, () => dial(capUrl, as('203.0.113.20'))));
    const opened = burst.filter(d => d.open), refused = burst.filter(d => !d.open && d.status === 429);
    check('perIpCapParallel', opened.length === 2 && refused.length === 8 && capSrv.connections().perIp['203.0.113.20'] === 2,
        { opened: opened.length, refused: refused.length, conn: capSrv.connections() });
    opened[0].ws.close();
    await until(() => capSrv.connections().perIp['203.0.113.20'] === 1);
    const again = await dial(capUrl, as('203.0.113.20'));
    const afterOne = capSrv.connections().perIp['203.0.113.20'];
    await closeAll([opened[1], again]);
    const drained = await until(() => Object.keys(capSrv.connections().perIp).length === 0 && capSrv.connections().clients === 0 && capSrv.connections().pending === 0);
    check('perIpCapReleases', again.open && afterOne === 2 && drained, { again: again.open || again.status, afterOne, conn: capSrv.connections() });
    await capSrv.close();

    const plainSrv = await startMpServer({ port: 0, log: () => {}, maxPerIp: 2 }); // no trust mode: every header is ignored
    const plainUrl = `ws://127.0.0.1:${plainSrv.port}`;
    const spoof = [await dial(plainUrl, as('198.51.100.1')), await dial(plainUrl, as('198.51.100.2')), await dial(plainUrl, as('198.51.100.3'))];
    check('perIpCapSpoofIgnoredWithoutTrust', spoof[0].open && spoof[1].open && spoof[2].status === 429 && plainSrv.connections().perIp['127.0.0.1'] === 2,
        { results: spoof.map(d => d.open || d.status), conn: plainSrv.connections() });
    await closeAll(spoof);
    await plainSrv.close();

    const globalSrv = await startMpServer({ port: 0, log: () => {}, trustProxy: 'cloudflare', maxClients: 3 });
    const globalUrl = `ws://127.0.0.1:${globalSrv.port}`;
    const four = [];
    for (let i = 0; i < 4; i++) four.push(await dial(globalUrl, as(`203.0.113.${30 + i}`)));
    check('globalCapRefuses', four.slice(0, 3).every(d => d.open) && four[3].status === 429, four.map(d => d.open || d.status));
    await closeAll(four);
    await globalSrv.close();

    const PAGES = 'https://szefo94.github.io';
    const originSrv = await startMpServer({ port: 0, log: () => {}, allowedOrigins: [PAGES] });
    const originUrl = `ws://127.0.0.1:${originSrv.port}`;
    const foreign = await dial(originUrl, { origin: 'https://example.invalid' }), none = await dial(originUrl);
    const listed = await dial(originUrl, { origin: PAGES });
    const welcome = listed.open && await new Promise(done => {
        listed.ws.on('message', raw => done(JSON.parse(raw)));
        listed.ws.send(encode(MSG.HELLO, { v: PROTOCOL_VERSION, mode: 'skies', room: 'origin', name: 'O', seed: 5 }));
    });
    check('originRejected', foreign.status === 403 && none.status === 403 && welcome?.t === MSG.WELCOME, { foreign: foreign.status, none: none.status, listed: welcome?.t });
    await closeAll([listed]);
    await originSrv.close();
}

// Public-server residuals (01-SECURITY IN-03, IN-02, DOWN credit), /health through the tunnel, the Pages redirect (D-09), maxRooms
{
    const lines = [];
    const psrv = await startMpServer({ port: 0, log: line => lines.push(String(line)), match: NO_LIFECYCLE });
    const url = `ws://127.0.0.1:${psrv.port}`, http = `http://127.0.0.1:${psrv.port}`;

    // IN-03: an untokened upload is answered at once and its socket closed, without reading the (large, slow) body
    {
        const TOTAL = 3_000_000, CHUNK = 16384;
        const t0 = Date.now();
        let sent = 0, sentAtClose = -1, pump = null;
        const r = await new Promise(done => {
            const req = httpRequest({ host: '127.0.0.1', port: psrv.port, method: 'POST', path: '/world?room=tdm%3Anowhere',
                headers: { 'Content-Type': 'text/plain', 'Content-Length': TOTAL } });
            req.on('error', () => {});
            req.on('socket', s => s.on('close', () => { sentAtClose = sent; clearInterval(pump); }));
            req.on('response', res => { res.resume(); done({ status: res.statusCode, ms: Date.now() - t0, connection: res.headers.connection }); });
            pump = setInterval(() => { if (sent >= TOTAL || req.destroyed) return clearInterval(pump); req.write(Buffer.alloc(CHUNK)); sent += CHUNK; }, 20);
        });
        await until(() => sentAtClose >= 0, 3000);
        clearInterval(pump);
        check('worldUntokenedRefusedFast', r.status === 403 && r.ms < 1000 && r.connection === 'close' && sentAtClose >= 0 && sentAtClose < TOTAL,
            { ...r, sentAtClose, TOTAL });
    }

    // IN-03: at most four uploads in flight; a fifth gets 503 + Retry-After and its token is offered again
    {
        const M0 = { v: WORLD.version, seed: 9, mode: 'tdm', fields: [field(0, 0, 8, 8, (i, j) => i + j).wire], units: [], pickups: { collectibles: [], markers: [] } };
        const H0 = manifestHash(M0);
        const up = [];
        for (let i = 0; i < 5; i++) {
            const c = await client({ mode: 'tdm', room: `up${i}`, name: `U${i}`, seed: 9 }, url);
            c.ws.send(encode(MSG.WORLD_HASH, { h: H0 }));
            up.push({ c, token: await nextToken(c, 0) });
        }
        const held = up.slice(0, 4).map(({ token }, i) => {
            const req = httpRequest({ host: '127.0.0.1', port: psrv.port, method: 'POST', path: `/world?room=tdm%3Aup${i}&token=${token}`,
                headers: { 'Content-Type': 'text/plain', 'Content-Length': 100000 } });
            req.on('error', () => {});
            req.write('{"v":1');
            return req;
        });
        const inFlight = await until(() => [0, 1, 2, 3].every(i => psrv.debugRoom(`tdm:up${i}`).world.uploading));
        const fifth = await fetch(`${http}/world?room=tdm%3Aup4&token=${up[4].token}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(M0) });
        const reoffered = await until(() => got(up[4].c, MSG.WORLD_NEED).length >= 2);
        const newToken = got(up[4].c, MSG.WORLD_NEED)[1]?.token;
        for (const req of held) req.destroy();
        await until(() => [0, 1, 2, 3].every(i => !psrv.debugRoom(`tdm:up${i}`).world.uploading));
        const retry = await postWorld(http, 'tdm:up4', newToken, JSON.stringify(M0)); // the cap is free again
        check('worldUploadsCapped', inFlight && fifth.status === 503 && fifth.headers.get('retry-after') === '2' && reoffered && newToken && newToken !== up[4].token && retry.status === 200,
            { inFlight, status: fifth.status, retryAfter: fifth.headers.get('retry-after'), reoffered, retry: retry.status });
        for (const { c } of up) c.ws.close();
    }

    // IN-02: only a connection's first WORLD_HASH counts — a flipped one is neither logged nor voted
    {
        const M1 = { v: WORLD.version, seed: 12, mode: 'skies', fields: [field(0, 0, 8, 8, (i, j) => i * j).wire], units: [], pickups: { collectibles: [], markers: [] } };
        const H1 = manifestHash(M1);
        const owner = await client({ mode: 'skies', room: 'flip', name: 'Owner', seed: 12 }, url);
        owner.ws.send(encode(MSG.WORLD_HASH, { h: H1 }));
        await postWorld(http, 'skies:flip', await nextToken(owner, 0), JSON.stringify(M1));
        const flipper = await client({ mode: 'skies', room: 'flip', name: 'Flip', seed: 12 }, url);
        flipper.ws.send(encode(MSG.WORLD_HASH, { h: 'deadbeef' }));
        await until(() => got(flipper, MSG.WORLD_BAD).length > 0);
        const mismatchLines = () => lines.filter(l => l.includes('terrain mismatch')).length;
        const before = mismatchLines();
        flipper.ws.send(encode(MSG.WORLD_HASH, { h: 'cafebabe' }));
        flipper.ws.send(encode(MSG.WORLD_HASH, { h: 'abcdef01' }));
        await wait(150);
        const rec = psrv.debugRoom('skies:flip').players.get(flipper.first.id)?.worldHash;
        check('worldHashFirstOnly', before === 1 && mismatchLines() === 1 && rec === 'deadbeef' && got(flipper, MSG.WORLD_BAD).length === 1,
            { before, after: mismatchLines(), rec, bad: got(flipper, MSG.WORLD_BAD).length });
        for (const c of [owner, flipper]) c.ws.close();
    }

    // Phase 1 Observation: a DOWN's `by` is a kill only when the server relayed that player's hit to the victim
    {
        const R = await client({ mode: 'tdm', room: 'credit', name: 'R' }, url), B1 = await client({ mode: 'tdm', room: 'credit', name: 'B1' }, url);
        const R2 = await client({ mode: 'tdm', room: 'credit', name: 'R2' }, url), B2 = await client({ mode: 'tdm', room: 'credit', name: 'B2' }, url);
        const stats = () => psrv.debugRoom('tdm:credit').stats;
        B1.ws.send(encode(MSG.DOWN, { by: R.first.id })); // no hit from R: a gift, not a kill
        await until(() => got(R, MSG.DOWN).some(d => d.id === B1.first.id));
        const gifted = got(R, MSG.DOWN).find(d => d.id === B1.first.id), kAfterGift = stats()[`p${R.first.id}`]?.k ?? 0;
        R.ws.send(encode(MSG.HIT, { target: B2.first.id, dmg: 4, w: 'bullet' }));
        await until(() => got(B2, MSG.HIT).length > 0);
        B2.ws.send(encode(MSG.DOWN, { by: R.first.id }));
        await until(() => got(R, MSG.DOWN).some(d => d.id === B2.first.id));
        const earned = got(R, MSG.DOWN).find(d => d.id === B2.first.id);
        check('downCreditNeedsHit', R.first.team === 0 && B1.first.team === 1 && B2.first.team === 1 && gifted?.by === null && kAfterGift === 0
            && earned?.by === R.first.id && stats()[`p${R.first.id}`]?.k === 1, { gifted, kAfterGift, earned, stats: stats() });
        for (const c of [R, B1, R2, B2]) c.ws.close();
    }

    // /health: counts only through the tunnel (forwarded headers); the full form only to a direct local request
    {
        const hc = await client({ mode: 'skies', room: 'health', name: 'H' }, url);
        const viaCf = await (await fetch(`${http}/health`, { headers: { 'cf-connecting-ip': '203.0.113.9' } })).json();
        const viaXff = await (await fetch(`${http}/health`, { headers: { 'x-forwarded-for': '203.0.113.9' } })).json();
        const trimmed = h => JSON.stringify(Object.keys(h).sort()) === '["players","rooms","uptimeS"]' && Object.values(h).every(Number.isFinite);
        check('healthTrimmedForProxy', trimmed(viaCf) && trimmed(viaXff) && viaCf.rooms >= 1 && viaCf.players >= 1, { viaCf, viaXff });
        const local = await (await fetch(`${http}/health`)).json();
        check('healthFullLocal', Array.isArray(local.rooms) && local.rooms.some(r => r.room === 'health' && r.seed === 111) && Number.isFinite(local.worldMismatches), local);
        hc.ws.close();
    }
    await psrv.close();

    // D-09: with clientUrl the server serves no game; '/' sends the visitor to the Pages site with this server in the link
    {
        const PAGES = 'https://pages.example.test/VibePilot/';
        const rsrv = await startMpServer({ port: 0, log: () => {}, trustProxy: 'cloudflare', clientUrl: PAGES });
        const get = (path, host) => new Promise(done => {
            const req = httpRequest({ host: '127.0.0.1', port: rsrv.port, path, headers: { Host: host } }, res => { res.resume(); done({ status: res.statusCode, location: res.headers.location }); });
            req.on('error', e => done({ status: 0, error: e.message }));
            req.end();
        });
        const MP = 'mp=wss%3A%2F%2Fmp.example.test%2F';
        const root = await get('/', 'mp.example.test'), withRoom = await get('/?room=x', 'mp.example.test'), index = await get('/index.html', 'MP.Example.Test:8443');
        const badHost = await get('/', 'evil.example/x?y=1'), game = await get('/src/main.js', 'mp.example.test'), roomsApi = await get('/rooms', 'mp.example.test');
        check('clientUrlRedirect', root.status === 302 && root.location === `${PAGES}?${MP}` && withRoom.location === `${PAGES}?room=x&${MP}`
            && index.status === 302 && index.location === `${PAGES}?mp=wss%3A%2F%2Fmp.example.test%3A8443%2F`
            && badHost.status === 302 && badHost.location === `${PAGES}?mp=` && game.status === 404 && roomsApi.status === 200,
        { root, withRoom, index, badHost, game: game.status, rooms: roomsApi.status });
        await rsrv.close();
    }

    // maxRooms: a new room past the limit is refused like a full server
    {
        const msrv = await startMpServer({ port: 0, log: () => {}, maxRooms: 1 }), murl = `ws://127.0.0.1:${msrv.port}`;
        const first = await client({ room: 'one' }, murl), second = await client({ room: 'two' }, murl), joinFirst = await client({ room: 'one', name: 'B' }, murl);
        check('maxRoomsOption', first.first.t === MSG.WELCOME && second.first.t === MSG.REJECT && second.first.reason === 'server full' && joinFirst.first.t === MSG.WELCOME,
            { first: first.first.t, second: second.first, joinFirst: joinFirst.first.t });
        for (const c of [first, second, joinFirst]) c.ws.close();
        await msrv.close();
    }
}

// Bench mode (CAP-02): a live TDM room's load lands in one row a second, and GET /bench serves them to direct requests only
{
    const rows = [], SEED = 919;
    const bsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE, bench: row => rows.push(row) });
    const url = `ws://127.0.0.1:${bsrv.port}`, http = `http://127.0.0.1:${bsrv.port}`;
    const M = manifest(SEED, 'tdm', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], []);
    const pilot = await client({ mode: 'tdm', room: 'bench', name: 'Bencher', seed: SEED }, url);
    pilot.ws.send(encode(MSG.WORLD_HASH, { h: manifestHash(M) }));
    const up = await postWorld(http, 'tdm:bench', await nextToken(pilot, 0), JSON.stringify(M));
    await until(() => (lastSnap(pilot)?.bots ?? []).length === 9);
    const flying = setInterval(() => report(pilot), 50);
    const from = rows.length;
    await until(() => rows.length >= from + 3 && rows.at(-1).perRoom?.[0]?.bots === 9, 4500);
    clearInterval(flying);
    const r = rows.at(-1) ?? {}, pr = r.perRoom?.[0] ?? {};
    const nullOrNum = v => v === null || Number.isFinite(v);
    check('benchRowsReported', up.status === 200 && rows.length >= 2 && r.kind === 'server' && r.rooms === 1 && r.humans === 1 && r.bots === 9 && r.clients >= 1
        && pr.key === 'tdm:bench' && pr.humans === 1 && pr.bots === 9 && pr.outBytes > 0 && pr.tickMs > 0 && r.appOutBytes >= pr.outBytes
        && Array.isArray(r.ticks) && r.ticks.length >= 15 && r.ticks.length <= 25 && r.elu >= 0 && r.elu <= 1 && r.cpu >= 0
        && r.tickP99Ms >= r.tickP50Ms && r.tickP50Ms >= 0 && r.tickMaxMs >= r.tickP99Ms && r.tickGapMaxMs > 0 && r.loopP99Ms >= 0 && r.rssMb > 0 && r.heapUsedMb > 0
        && nullOrNum(r.tempC) && nullOrNum(r.throttled) && nullOrNum(r.nicTxBytes) && nullOrNum(r.cpuMHz) && Number.isFinite(r.t),
    { up: up.status, n: rows.length, last: { ...r, ticks: r.ticks?.length } });

    const direct = await fetch(`${http}/bench?since=0`), body = await direct.json().catch(() => null);
    const later = await (await fetch(`${http}/bench?since=${rows.at(-1)?.t ?? 0}`)).json().catch(() => null);
    const viaCf = await fetch(`${http}/bench?since=0`, { headers: { 'cf-connecting-ip': '203.0.113.9' } });
    const viaXff = await fetch(`${http}/bench?since=0`, { headers: { 'x-forwarded-for': '203.0.113.9' } });
    const nsrv = await startMpServer({ port: 0, log: () => {} }); // no bench: no /bench
    const off = await fetch(`http://127.0.0.1:${nsrv.port}/bench?since=0`);
    await nsrv.close();
    check('benchEndpointLocalOnly', direct.status === 200 && Array.isArray(body?.rows) && body.rows.length >= 2 && body.rows.every(x => x.kind === 'server')
        && Array.isArray(later?.rows) && later.rows.length === 0 && viaCf.status === 404 && viaXff.status === 404 && off.status === 404
        && viaCf.headers.get('access-control-allow-origin') === null,
    { direct: direct.status, rows: body?.rows?.length, later: later?.rows?.length, viaCf: viaCf.status, viaXff: viaXff.status, off: off.status });
    pilot.ws.close();
    await bsrv.close();
}

// Room rules (MATCH-07, D-11): the HELLO that creates a non-default room sets its score and time limits (clamped); the
// lifecycle, WELCOME and /rooms use them; 'lobby' rooms and later joiners never change them (Pitfall 8)
{
    const rsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: { warmupMs: 0, scoreLimit: 30, timeLimitMs: 480000 } });
    const url = `ws://127.0.0.1:${rsrv.port}`, http = `http://127.0.0.1:${rsrv.port}`;
    const open = [];
    const join = async (room, rules, extra = {}) => { const c = await client({ mode: 'tdm', room, name: `R${open.length}`, seed: 5, ...(rules === undefined ? {} : { rules }), ...extra }, url); open.push(c); return c; };
    const rowOf = async key => (await (await fetch(`${http}/rooms`)).json()).rooms.find(r => `${r.mode}:${r.room}` === key);
    const custom = await join('custom', { sl: 5, tl: 3 });
    const row = await rowOf('tdm:custom');
    check('roomRules', custom.first.rules?.scoreLimit === 5 && custom.first.rules?.timeLimitMs === 180000 && custom.first.match?.scoreLimit === 5 && custom.first.match?.timeLimitMs === 180000
        && custom.first.scoreLimit === 5 && row?.rules?.sl === 5 && row?.rules?.tl === 3, { rules: custom.first.rules, match: custom.first.match, row: row?.rules });
    const low = await join('clamp-low', { sl: 0, tl: 31 }), high = await join('clamp-high', { sl: 201 }), junk = await join('clamp-junk', { sl: 'x', tl: 'y' });
    const none = await join('clamp-none', { tl: 0 }), keep = await join('clamp-keep', { sl: 1, tl: 30 }), top = await join('clamp-top', { sl: 200, tl: 1 });
    const r = c => c.first.rules ?? {};
    check('rulesClampScoreTime', r(low).scoreLimit === 1 && r(low).timeLimitMs === 1800000 && r(high).scoreLimit === 200 && r(junk).scoreLimit === 30 && r(junk).timeLimitMs === 480000
        && r(none).timeLimitMs === 0 && none.first.match?.left === null && none.first.match?.phase === 'live' && r(keep).scoreLimit === 1 && r(keep).timeLimitMs === 1800000
        && r(top).scoreLimit === 200 && r(top).timeLimitMs === 60000, { low: r(low), high: r(high), junk: r(junk), none: [r(none), none.first.match], keep: r(keep), top: r(top) });
    const lobby = await join('lobby', { sl: 3, tl: 1 });
    check('rulesIgnoredOnLobby', r(lobby).scoreLimit === 30 && r(lobby).timeLimitMs === 480000 && (await rowOf('tdm:lobby'))?.rules?.sl === 30, r(lobby));
    const joiner = await join('custom', { sl: 99, tl: 20 });
    check('rulesIgnoredForJoiner', joiner.first.t === MSG.WELCOME && r(joiner).scoreLimit === 5 && r(joiner).timeLimitMs === 180000 && rsrv.debugRoom('tdm:custom').rules.scoreLimit === 5, r(joiner));

    // MATCH-08: pilots per team and max humans within the server's caps (ROOM_CAPS, or the roomCaps option)
    const big = await join('caps-big', { ts: 9, mh: 50 }), small = await join('caps-small', { ts: 2, mh: 9 }), atCap = await join('caps-at', { ts: 5, mh: 10 });
    const pvpBig = await join('caps-pvp', { ts: 2, mh: 50 }, { mode: 'pvp' });
    const capsOf = async h => (await (await fetch(`${h}/rooms`)).json()).caps;
    const csrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE, roomCaps: { teamSize: 3, humans: 4 } });
    const chttp = `http://127.0.0.1:${csrv.port}`, clamped = await client({ mode: 'tdm', room: 'capped', name: 'Cap', seed: 5, rules: { ts: 5, mh: 9 } }, `ws://127.0.0.1:${csrv.port}`);
    const caps3 = await capsOf(chttp), capsDefault = await capsOf(http);
    check('roomCapsClamp', r(big).teamSize === 5 && r(big).maxHumans === 10 && r(small).teamSize === 2 && r(small).maxHumans === 4 && r(atCap).teamSize === 5 && r(atCap).maxHumans === 10
        && r(pvpBig).maxHumans === 10 && r(pvpBig).teamSize === 5 && JSON.stringify(caps3) === JSON.stringify({ teamSize: 3, humans: 4 }) && JSON.stringify(capsDefault) === JSON.stringify({ teamSize: 5, humans: 10 })
        && r(clamped).teamSize === 3 && r(clamped).maxHumans === 4, { big: r(big), small: r(small), atCap: r(atCap), pvpBig: r(pvpBig), caps3, capsDefault, clamped: r(clamped) });
    clamped.ws.close();
    await csrv.close();

    // Join limits use the room's numbers: maxHumans → 'room full' (one fewer is accepted)
    const p1 = await join('max2', { mh: 2 }, { mode: 'pvp' }), p2 = await join('max2', undefined, { mode: 'pvp' }), p3 = await join('max2', undefined, { mode: 'pvp' });
    check('joinRefusedAtRoomMax', r(p1).maxHumans === 2 && p2.first.t === MSG.WELCOME && p3.first.t === MSG.REJECT && p3.first.reason === 'room full', { p2: p2.first.t, p3: p3.first });
    // Bots fill each team to teamSize minus its humans; the list's max is the room's maxHumans
    const fill = await join('fill', { ts: 3, mh: 6 });
    const fillRow = await rowOf('tdm:fill');
    check('teamSizeFill', r(fill).teamSize === 3 && r(fill).maxHumans === 6 && fillRow?.bots === 5 && fillRow?.max === 6 && fillRow?.rules?.ts === 3 && fillRow?.rules?.mh === 6, fillRow);
    // Both teams at teamSize humans → 'both teams full'
    const t1 = await join('duel', { ts: 1, mh: 2 }), t2 = await join('duel'), t3 = await join('duel');
    check('bothTeamsFull', t1.first.team === 0 && t2.first.team === 1 && t3.first.t === MSG.REJECT && t3.first.reason === 'both teams full', { t1: t1.first.team, t2: t2.first.team, t3: t3.first });
    for (const c of open) c.ws.close();
    await rsrv.close();
}

// The nemesis returns (PROF-05, D-13): HELLO.nem — a pool or single-player ace callsign only — names the enemy team's ace
// (★★★) when that bot is created or at the next warmup, never mid-match and never after a human
{
    const SEED = 616, M = manifest(SEED, 'tdm', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], []), H = manifestHash(M);
    const nsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: { warmupMs: 0, scoreLimit: 1000, timeLimitMs: 3000, suddenDeathMs: 0, resultsMs: 300 } });
    const url = `ws://127.0.0.1:${nsrv.port}`, http = `http://127.0.0.1:${nsrv.port}`, open = [];
    const join = async (room, name, nem) => { const c = await client({ mode: 'tdm', room, name, seed: SEED, ...(nem === undefined ? {} : { nem }) }, url); open.push(c); return c; };
    const upload = async (c, room) => { c.ws.send(encode(MSG.WORLD_HASH, { h: H })); const up = await postWorld(http, `tdm:${room}`, await nextToken(c, 0), JSON.stringify(M)); await until(() => !!nsrv.debugRoom(`tdm:${room}`)?.sim?.bots.size, 3000); return up.status; };
    const aceOf = (room, team) => { const r = nsrv.debugRoom(`tdm:${room}`), id = r?.director?.slots[team][0]; return id ? r.sim.bots.get(id) : null; };

    const red = await join('nem', 'Rnem', 'ghost hornet');
    const st = await upload(red, 'nem');
    await until(() => (got(red, MSG.BOT_ROSTER).at(-1)?.bots ?? []).some(b => b.name === 'Ghost Hornet'), 2000);
    const listed = (got(red, MSG.BOT_ROSTER).at(-1)?.bots ?? []).find(b => b.name === 'Ghost Hornet');
    check('nemesisName', st === 200 && aceOf('nem', 1)?.name === 'Ghost Hornet' && aceOf('nem', 1)?.tierName === 'hard' && listed?.team === 1 && listed?.tier === 'hard'
        && aceOf('nem', 0)?.name !== 'Ghost Hornet', { st, blueAce: aceOf('nem', 1)?.name, listed });

    // Free text, a non-pool name and a human's callsign never name a bot
    const f1 = await join('nemfree', 'Ghost Hornet', '<b>Bad Word</b>'), f2 = await join('nemfree', 'Blue2', 'ghost hornet'), f3 = await join('nemfree', 'Red3', 'Pilot 7');
    await upload(f1, 'nemfree');
    const freeRoom = nsrv.debugRoom('tdm:nemfree'), names = [...freeRoom.sim.bots.values()].map(b => b.name);
    const nems = [f1, f2, f3].map(c => freeRoom.players.get(c.first.id)?.nem ?? null);
    check('nemesisRejectsFreeText', names.length === 7 && !names.some(n => /bad word|pilot 7|ghost hornet/i.test(n)) && names.every(n => /^\S+ \S+$/.test(n))
        && nems[0] === null && nems[1] === 'Ghost Hornet' && nems[2] === null, { names, nems });

    // A nem from a pilot joining mid-match waits for the next warmup (bots' stats are keyed by name)
    const w1 = await join('nemwarm', 'Warm1');
    await upload(w1, 'nemwarm');
    const before = aceOf('nemwarm', 0)?.name;
    const w2 = await join('nemwarm', 'Warm2', 'licho');
    await wait(300);
    const midMatch = aceOf('nemwarm', 0)?.name;
    const warmed = await until(() => got(w1, MSG.MATCH).some(m => m.phase === 'warmup'), 10000);
    await until(() => (got(w1, MSG.BOT_ROSTER).at(-1)?.bots ?? []).some(b => b.name === 'Licho'), 2000);
    const after = aceOf('nemwarm', 0), rostered = (got(w2, MSG.BOT_ROSTER).at(-1)?.bots ?? []).find(b => b.id === after?.id);
    check('nemesisAtWarmup', w2.first.team === 1 && before && midMatch === before && before !== 'Licho' && warmed && after?.name === 'Licho' && after?.ace.callsign === 'Licho'
        && rostered?.name === 'Licho' && rostered?.tier === 'hard' && !nsrv.debugRoom('tdm:nemwarm').stats[`b:${before}`]?.k, { before, midMatch, warmed, after: after?.name, rostered });
    for (const c of open) c.ws.close();
    await nsrv.close();
}

// Pilot identity (PROF-04, D-04): HELLO.pilot { rank, paint, decal, title, trail } is cleaned by the server (catalog ids
// unlocked at a rank clamped to 1..20; anything else the default) and relayed in JOIN and WELCOME.players — never free text
{
    const psrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE }), url = `ws://127.0.0.1:${psrv.port}`, open = [];
    const join = async (room, name, pilot) => { const c = await client({ room, name, ...(pilot === undefined ? {} : { pilot }) }, url); open.push(c); return c; };
    const legend = { rank: 20, paint: 'gold_leaf', decal: 'skull', title: 'living_legend', trail: 'gold' };
    const p0 = await join('pilots', 'Watcher');
    const p1 = await join('pilots', 'Legend', legend);
    const p2 = await join('pilots', 'Second');
    await until(() => got(p1, MSG.JOIN).length >= 1);
    const p3 = await join('pilots', 'Third');
    const joinPilot = got(p1, MSG.JOIN).find(m => m.name === 'Second')?.pilot;
    const seenBy2 = got(p2, MSG.WELCOME)[0]?.players.find(p => p.name === 'Legend')?.pilot;
    const seenBy3 = p3.first.players.find(p => p.name === 'Legend')?.pilot;
    await until(() => got(p2, MSG.JOIN).some(m => m.name === 'Third'));
    const joinLegend = got(p0, MSG.JOIN).find(m => m.name === 'Legend')?.pilot;
    const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    check('pilotRelayed', same(joinLegend, legend) && same(seenBy2, legend) && same(seenBy3, legend) && same(joinPilot, { rank: 1, paint: 'factory', decal: 'none', title: 'none', trail: 'off' })
        && same(got(p2, MSG.JOIN).find(m => m.name === 'Third')?.pilot, { rank: 1, paint: 'factory', decal: 'none', title: 'none', trail: 'off' }), { joinLegend, seenBy2, seenBy3, joinPilot });

    const q1 = await join('pilotclean', 'Watcher');
    await join('pilotclean', 'Cheat', { rank: 99, paint: 'nope', title: '<b>x</b>', decal: 'eagle', trail: { x: 1 }, extra: 'free text' });
    await join('pilotclean', 'Rookie', { rank: 2, paint: 'gold_leaf', decal: 'roundel', trail: 'crimson' });
    await join('pilotclean', 'Nothing');
    await join('pilotclean', 'Junk', 'free text pilot');
    await until(() => got(q1, MSG.JOIN).length >= 4);
    const pil = n => got(q1, MSG.JOIN).find(m => m.name === n)?.pilot;
    const def = { paint: 'factory', decal: 'none', title: 'none', trail: 'off' };
    check('pilotCleaned', same(pil('Cheat'), { rank: 20, ...def, decal: 'eagle' }) && same(pil('Rookie'), { rank: 2, ...def })
        && same(pil('Nothing'), { rank: 1, ...def }) && same(pil('Junk'), { rank: 1, ...def })
        && !JSON.stringify(got(q1, MSG.JOIN)).includes('free text') && !JSON.stringify(got(q1, MSG.JOIN)).includes('<b>'),
    { cheat: pil('Cheat'), rookie: pil('Rookie'), nothing: pil('Nothing'), junk: pil('Junk') });
    for (const c of open) c.ws.close();
    await psrv.close();
}

// WR-02: a match is named by the room's epoch and its number (MATCH ep:id), so a rebuilt room or a restarted server never
// reuses a name a client still open has seen (its career would skip that match's bonus and show the old results)
{
    const opts = { port: 0, log: () => {}, emptyRoomTtlMs: 0, match: { warmupMs: 0, scoreLimit: 1000, timeLimitMs: 0 } };
    const s1 = await startMpServer(opts), url1 = `ws://127.0.0.1:${s1.port}`;
    const a = await client({ mode: 'pvp', room: 'epoch', name: 'A' }, url1);
    a.ws.close();
    await until(() => s1.debugRoom('pvp:epoch') === null);
    const b = await client({ mode: 'pvp', room: 'epoch', name: 'B' }, url1); // the same room, rebuilt
    await s1.close();
    const s2 = await startMpServer(opts), c = await client({ mode: 'pvp', room: 'epoch', name: 'C' }, `ws://127.0.0.1:${s2.port}`); // a restarted server
    const ms = [a, b, c].map(x => x.first.match), eps = ms.map(m => m?.ep);
    check('matchEpochUnique', ms.every(m => m?.id === 1 && typeof m.ep === 'string' && m.ep.length > 0) && new Set(eps).size === 3, ms.map(m => ({ id: m?.id, ep: m?.ep })));
    for (const x of [b, c]) x.ws.close();
    await s2.close();
}

// CR-02: a PvP host's BOT_DOWN scores only for a bot it listed, once per listed life, credits a guest only after that guest's
// own BOT_HIT on the bot, pays at most a level-5 ace's XP, and a room credits one host-reported kill per ace respawn window
{
    const hsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE });
    const url = `ws://127.0.0.1:${hsrv.port}`, room = () => hsrv.debugRoom('pvp:aces');
    const H = await client({ mode: 'pvp', room: 'aces', name: 'Host' }, url), G = await client({ mode: 'pvp', room: 'aces', name: 'Guest' }, url);
    const list = (...bots) => H.ws.send(encode(MSG.BOT, { bots: bots.map(([id, name]) => ({ id, name, p: [0, 100, 0], q: [0, 0, 0, 1], hp: 90 })) }));
    const down = (bot, name, by, xp = 400) => H.ws.send(encode(MSG.BOT_DOWN, { bot, name, team: null, by, byBot: null, byTeam: null, xp }));
    const hit = async bot => { const n = got(H, MSG.BOT_HIT).length; G.ws.send(encode(MSG.BOT_HIT, { bot, dmg: 50, w: 'bullet' })); await until(() => got(H, MSG.BOT_HIT).length > n); };
    const k = c => room().stats[`p${c.first.id}`]?.k ?? 0, xpOf = c => got(c, MSG.XP).filter(x => x.src === 'kill').map(x => x.xp);
    const gid = G.first.id, hid = H.first.id;

    down('b9', 'ACE Fake', hid);                         // never listed: nothing scores
    await barrier(H);
    const unlisted = { h: k(H), rows: Object.keys(room().stats).length };
    list(['b1', 'ACE Licho']); down('b1', 'ACE Licho', gid); // listed, but the guest never hit it: no credit
    await barrier(H);
    const noHit = { g: k(G), botDeaths: room().stats['b:ACE Licho']?.d ?? 0 };
    list(['b2', 'ACE Upior']); await hit('b2'); down('b2', 'ACE Upior', gid, 99999); // the guest hit it: credited, XP capped
    await barrier(H);
    const credited = { g: k(G), xp: xpOf(G) };
    down('b2', 'ACE Upior', gid); list(['b3', 'ACE Bies']); await hit('b3'); down('b3', 'ACE Bies', gid); // a repeat; and a 2nd ace within the window
    await barrier(H);
    const limited = { g: k(G), xp: xpOf(G).length };
    room().hostBotKillAt = -Infinity;                    // the next ace's respawn window has passed
    list(['b4', 'ACE Zmij']); down('b4', 'ACE Zmij', hid);  // the host's own kill
    await barrier(H);
    const own = { h: k(H) };
    check('hostBotDownBounded', unlisted.h === 0 && unlisted.rows === 0 && noHit.g === 0 && noHit.botDeaths === 1
        && credited.g === 1 && JSON.stringify(credited.xp) === JSON.stringify([RIVAL.xpPerAce * 5])
        && limited.g === 1 && limited.xp === 1 && own.h === 1, { unlisted, noHit, credited, limited, own });
    for (const c of [H, G]) c.ws.close();
    await hsrv.close();
}

// WR-04: a victim's DOWN bot hint names a stats row only for a bot the host listed, and bot rows can never lock a
// player out of the kills/deaths table
{
    const wsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE });
    const url = `ws://127.0.0.1:${wsrv.port}`, room = () => wsrv.debugRoom('pvp:junk');
    const H = await client({ mode: 'pvp', room: 'junk', name: 'Host' }, url), G = await client({ mode: 'pvp', room: 'junk', name: 'Griefer' }, url);
    const alive = async c => { const s = room().players.get(c.first.id); if (!s.alive) { s.respawnAt = 0; await until(() => s.alive); } };
    const die = async (c, extra) => { await alive(c); c.ws.send(encode(MSG.DOWN, extra)); await barrier(c); };
    H.ws.send(encode(MSG.BOT, { bots: [{ id: 'b1', name: 'ACE Real', p: [0, 100, 0], q: [0, 0, 0, 1], hp: 90 }] }));
    await barrier(H);
    for (let i = 0; i < 3; i++) await die(G, { bot: `Junk ${i}` });           // invented bots: no rows, the feed still names them
    const junk = { rows: Object.keys(room().stats).filter(k => k.startsWith('b:')), d: room().stats[`p${G.first.id}`]?.d, feed: got(H, MSG.DOWN).map(d => d.bot) };
    await die(G, { bot: 'ACE Real' });                                         // a listed bot: credited
    const real = room().stats['b:ACE Real']?.k ?? 0;
    for (let i = 0; i < 70; i++) room().stats[`b:Filler ${i}`] ??= { k: 0, d: 1, team: null }; // the table full of bot rows
    H.ws.send(encode(MSG.BOT, { bots: [{ id: 'b2', name: 'ACE New', p: [0, 100, 0], q: [0, 0, 0, 1], hp: 90 }] }));
    await barrier(H);
    await die(G, { bot: 'ACE New' });                                          // a new bot row: refused (capped)
    const late = await client({ mode: 'pvp', room: 'junk', name: 'Late' }, url);
    await alive(G);
    G.ws.send(encode(MSG.HIT, { target: late.first.id, dmg: 4, w: 'bullet' })); // a relayed hit, then the late joiner's DOWN
    await until(() => got(late, MSG.HIT).length > 0);
    late.ws.send(encode(MSG.DOWN, { by: G.first.id }));
    await barrier(late);
    const st = room().stats;
    check('downBotHintNeedsHost', junk.rows.length === 0 && junk.d === 3 && ['Junk 0', 'Junk 1', 'Junk 2'].every(n => junk.feed.includes(n)) && real === 1
        && !st['b:ACE New'] && st[`p${late.first.id}`]?.d === 1 && st[`p${G.first.id}`]?.k === 1, { junk, real, late: st[`p${late.first.id}`], g: st[`p${G.first.id}`] });
    for (const c of [H, G, late]) c.ws.close();
    await wsrv.close();
}

// Sweep B (D-02): a bench server lets a new room's first HELLO set its team size (bts, 1..benchTeamSize); production can't
{
    const SEED = 929, M = manifest(SEED, 'tdm', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], []);
    /** A tdm room opened with HELLO `extra`, its manifest uploaded: the bots in the opener's SNAP (and a second HELLO's room). */
    const botsIn = async (opts, extra, room = 'sweep') => {
        const s = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 0, match: NO_LIFECYCLE, ...opts }), url = `ws://127.0.0.1:${s.port}`, http = `http://127.0.0.1:${s.port}`;
        const c = await client({ mode: 'tdm', room, name: 'Opener', seed: SEED, ...extra }, url);
        c.ws.send(encode(MSG.WORLD_HASH, { h: manifestHash(M) }));
        const up = await postWorld(http, `tdm:${room}`, await nextToken(c, 0), JSON.stringify(M));
        await until(() => (lastSnap(c)?.bots ?? []).length > 0, 3000);
        await wait(150);
        const bots = (lastSnap(c)?.bots ?? []).length;
        const late = await client({ mode: 'tdm', room, name: 'Late', seed: SEED, bts: 3 }, url); // a later HELLO never resizes the room
        await wait(250);
        const out = { up: up.status, bots, afterLate: (lastSnap(c)?.bots ?? []).length, size: s.debugRoom(`tdm:${room}`)?.teamSize };
        for (const x of [c, late]) x.ws.close();
        await s.close();
        return out;
    };
    const big = await botsIn({ bench: () => {}, benchTeamSize: 20 }, { bts: 20 });
    const tooBig = await botsIn({ bench: () => {}, benchTeamSize: 20 }, { bts: 21 });
    check('benchTeamSizeOverride', big.up === 200 && big.bots === 39 && big.size === 20 && big.afterLate === 38 && tooBig.bots === 9 && tooBig.size === 5, { big, tooBig });
    const prod = await botsIn({}, { bts: 20 }), noBench = await botsIn({ benchTeamSize: 20 }, { bts: 20 }), noSize = await botsIn({ bench: () => {} }, { bts: 20 });
    check('benchTeamSizeNeedsBench', [prod, noBench, noSize].every(r => r.up === 200 && r.bots === 9 && r.afterLate === 8 && r.size === 5), { prod, noBench, noSize }); // size: the room's rules (ROOM_CAPS)
}

// Capture the flag (CTF-01, CTF-02, CTF-03): the server owns the two flags at the arena's sites. A plane whose accepted pose is
// inside the enemy flag's cylinder takes it; bringing it to the own flag while that one is home scores; kills never score; the
// capture limit ends the match through the generic lifecycle. A downed carrier's flag comes down on a parachute: whoever
// flies through it catches it (an enemy of the flag) or sends it home (its own team); dropped beyond the caution line it is
// home at once. A pilot "flies" by a pose the test places on the server just outside a cylinder and one STATE report into
// it — so the report is what decides, and none has to outrun the speed check
{
    const csrv = await startMpServer({ port: 0, log: () => {}, match: { warmupMs: 0, timeLimitMs: 0, resultsMs: 5000 } }), url = `ws://127.0.0.1:${csrv.port}`;
    const A = ARENAS.islands, room = () => csrv.debugRoom('ctf:c1');
    const pole = team => flagPole(A, team, groundLevel), clothY = team => pole(team).top - FLAG.clothH / 2; // no World Manifest: the sea floor
    const flagEvs = (c, type) => got(c, MSG.FLAG).filter(m => m.ev?.type === type);
    const lastFlags = c => got(c, MSG.FLAG).at(-1)?.flags;
    /** `c` flies into flag `team`'s cylinder: placed 50 from the pole's axis (outside the 45), then its own STATE 40 from it (inside). */
    const flyInto = async (c, team) => {
        const sc = room().players.get(c.first.id), { x, z } = pole(team), y = clothY(team);
        Object.assign(sc, { p: [x + 50, y, z], at: Date.now(), strikes: 0 });
        c.ws.send(encode(MSG.STATE, { p: [x + 40, y, z], q: [0, 0, 0, 1], s: 0.5, hp: 100 }));
        await barrier(c);
    };
    /** `c` takes the enemy flag and brings it home; resolves once its capture is announced. */
    const capture = async c => {
        const team = c.first.team, picks = flagEvs(c, 'pickup').length, caps = flagEvs(c, 'capture').length;
        await flyInto(c, 1 - team);
        await until(() => flagEvs(c, 'pickup').length > picks, 3000);
        await flyInto(c, team);
        return until(() => flagEvs(c, 'capture').length > caps, 3000);
    };
    /** `c` flies to `p`: its accepted pose is placed 10 short of it, then its own STATE reports `p`. */
    const flyTo = async (c, p) => {
        const sc = room().players.get(c.first.id);
        Object.assign(sc, { p: [p[0] - 10, p[1], p[2]], at: Date.now(), strikes: 0 });
        c.ws.send(encode(MSG.STATE, { p, q: [0, 0, 0, 1], s: 0.5, hp: 100 }));
        await barrier(c);
    };
    /** `carrier` takes flag `team` at its pole and is shot down there by `killer` → the FLAG that told `killer` so. */
    const shootCarrier = async (carrier, killer, team) => {
        const key = `p${carrier.first.id}`, n = got(killer, MSG.FLAG).length;
        await flyInto(carrier, team);
        await until(() => room().flags.flags[team].by === key, 3000);
        await hitThenDown(killer, carrier);
        await until(() => got(killer, MSG.FLAG).slice(n).some(m => m.ev?.type === 'drop' || m.ev?.reason === 'outside'), 3000);
        return got(killer, MSG.FLAG).slice(n).find(m => m.ev?.type === 'drop' || m.ev?.reason === 'outside');
    };
    /**
     * Is `f` (a flag on the wire, in FLAG or WELCOME.ctf `m`) coming down under its parachute: the drop point, the engine's
     * clock at the drop (never after the snapshot's own `now`), a speed down, the floor?
     */
    const fallingWire = (f, m) => f?.state === 'falling' && f.by === null && Array.isArray(f.p0) && f.p0.length === 3 && f.p0.every(Number.isFinite) && Number.isFinite(f.t0)
        && f.vy <= -4 && Math.abs(f.floor - (waterLevel + 1)) < 0.01 && f.p0[1] > f.floor && Number.isFinite(m.now) && m.now >= f.t0;

    const red = await client({ mode: 'ctf', room: 'c1', name: 'Red' }, url), w = red.first, RK = `p${w.id}`;
    const homeAt = (f, t) => f?.team === t && f.state === 'home' && f.p[0] === A.flags[t].x && f.p[2] === A.flags[t].z && Math.abs(f.p[1] - clothY(t)) < 0.01;
    check('ctfWelcome', w.t === MSG.WELCOME && w.mode === 'ctf' && w.team === 0 && w.ctf?.flags?.length === 2 && w.ctf.flags.every(homeAt)
        && w.arena?.id === 'islands' && w.arena.flags.length === 2 && w.arena.bounds.x === 800 && w.arena.pickup.r === 45 && w.arena.keepOut === 400
        && w.scoreLimit === 3 && w.rules.scoreLimit === 3 && w.timeLimitMs === 0 && w.match?.phase === 'live'
        && Math.abs(w.spawn.p[2] - (A.flags[0].z - A.starts.back)) < 10 && JSON.stringify(w.spawn.q) === '[0,0,0,1]',
        { team: w.team, ctf: w.ctf, arena: w.arena?.id, scoreLimit: w.scoreLimit, timeLimitMs: w.timeLimitMs, spawn: w.spawn });

    // No client message claims a flag (T-04-01): a FLAG sent by a client changes nothing
    red.ws.send(encode(MSG.FLAG, { flags: [{ team: 0, state: 'home', by: null, p: [0, 0, 0] }, { team: 1, state: 'carried', by: RK, p: [0, 0, 0] }], ev: { type: 'capture', team: 0, by: RK, byTeam: 0 } }));
    await barrier(red);
    await wait(120);
    check('ctfNoClientClaim', JSON.stringify(room().score) === '[0,0]' && room().flags.flags.every(f => f.state === 'home') && got(red, MSG.FLAG).length === 0, { score: room().score, flags: room().flags.snapshot().flags });

    await flyInto(red, 1);
    await until(() => flagEvs(red, 'pickup').length > 0, 3000);
    const pick = flagEvs(red, 'pickup')[0];
    check('ctfPickupByPose', pick?.ev.team === 1 && pick.ev.by === RK && pick.ev.byTeam === 0 && pick.flags[1].state === 'carried' && pick.flags[1].by === RK && pick.flags[0].state === 'home'
        && room().flags.flags[1].state === 'carried' && JSON.stringify(room().score) === '[0,0]', pick);

    await flyInto(red, 0);
    await until(() => flagEvs(red, 'capture').length > 0 && got(red, MSG.XP).length > 0, 3000);
    const cap = flagEvs(red, 'capture')[0], capScore = got(red, MSG.SCORE).at(-1), capXp = got(red, MSG.XP).at(-1);
    check('ctfCaptureScores', cap?.ev.team === 0 && cap.ev.by === RK && cap.flags.every(f => f.state === 'home' && f.by === null) && JSON.stringify(capScore?.score) === '[1,0]'
        && capXp?.xp === CTF_XP.capture && capXp.xp === 200 && capXp.src === 'objective' && JSON.stringify(room().score) === '[1,0]' && room().match.phase === 'live',
        { cap, score: capScore?.score, xp: capXp });

    // A kill and a crash are counted, and never move the score (CTF-02, Pitfall 1)
    const blue = await client({ mode: 'ctf', room: 'c1', name: 'Blue' }, url), BK = `p${blue.first.id}`;
    await hitThenDown(red, blue);
    red.ws.send(encode(MSG.DOWN, {}));                                         // a crash: in TDM the other team's point
    await barrier(red);
    const st = room().stats;
    check('ctfKillsDoNotScore', blue.first.team === 1 && blue.first.ctf.flags.every(f => f.state === 'home') && st[RK]?.k === 1 && st[RK].d === 1 && st[BK]?.d === 1
        && JSON.stringify(room().score) === '[1,0]' && JSON.stringify(got(blue, MSG.SCORE).at(-1)?.score) === '[1,0]' && got(red, MSG.XP).some(m => m.src === 'kill' && m.xp === PVP_KILL_XP), { score: room().score, stats: st });

    await revive(room(), red, blue);
    const c2 = await capture(red), c3 = await capture(red);
    await until(() => got(red, MSG.MATCH).some(m => m.phase === 'end'), 3000);
    const end = got(red, MSG.MATCH).find(m => m.phase === 'end');
    check('ctfCaptureLimitEnds', c2 && c3 && end?.reason === 'score' && end.winner === 0 && JSON.stringify(end.score) === '[3,0]' && end.xp?.[RK]?.objectives === 3 * CTF_XP.capture
        && end.xp[RK].kills === PVP_KILL_XP && end.stats[RK]?.k === 1, end);

    // The next match: flags home again; a carrier shot down drops the flag where it was, and its killer is paid for it
    expire(room());
    await until(() => room().match.phase === 'live' && room().matchNo === 2, 3000);
    await until(() => lastFlags(blue)?.every(f => f.state === 'home') && got(blue, MSG.FLAG).at(-1).ev === undefined, 3000);
    const fresh = JSON.stringify(room().score) === '[0,0]' && room().flags.flags.every(f => f.state === 'home') && got(blue, MSG.FLAG).at(-1)?.ev === undefined;
    const xp0 = got(blue, MSG.XP).length;
    const drop = await shootCarrier(red, blue, 1), dropXp = got(blue, MSG.XP).slice(xp0);
    check('ctfDropOnDown', fresh && drop?.ev.type === 'drop' && drop.ev.team === 1 && drop.ev.by === RK && drop.flags[1].state === 'falling' && drop.flags[1].by === null
        && Math.abs(drop.flags[1].p0[1] - clothY(1)) < 0.01 && drop.flags[1].p0[0] === A.flags[1].x + 40 && drop.flags[1].p0[2] === A.flags[1].z
        && dropXp.some(m => m.src === 'objective' && m.xp === CTF_XP.carrierKill) && JSON.stringify(room().score) === '[0,0]', { fresh, drop, dropXp });

    // The parachute (CTF-03, D-03): the drop carries what a client needs to draw the descent; a joiner is told the same; the
    // flag's own team returns it by flying through it where it is now, an enemy of the flag catches it and carries on
    const late = await client({ mode: 'ctf', room: 'c1', name: 'Late' }, url), LK = `p${late.first.id}`; // Red's second pilot
    const lateSees = late.first.team === 0 && fallingWire(late.first.ctf?.flags[1], late.first.ctf) && late.first.ctf.flags[0].state === 'home'
        && JSON.stringify(late.first.ctf.flags[1].p0) === JSON.stringify(drop.flags[1].p0) && late.first.ctf.flags[1].t0 === drop.flags[1].t0 && late.first.ctf.now >= drop.now;
    await until(() => room().flags.flags[1].p[1] < drop.flags[1].p0[1] - 1, 3000);              // it is coming down on the match clock
    const sinking = room().flags.flags[1].state === 'falling' && room().flags.flags[1].p[0] === drop.flags[1].p0[0] && room().flags.flags[1].p[2] === drop.flags[1].p0[2];
    const xp1 = got(blue, MSG.XP).length;
    await flyTo(blue, [...room().flags.flags[1].p]);                                             // Blue, the flag's own team, at the flag itself
    await until(() => flagEvs(blue, 'return').length > 0 && got(blue, MSG.XP).length > xp1, 3000);
    const ret = flagEvs(blue, 'return')[0], retXp = got(blue, MSG.XP).slice(xp1);
    const returned = ret?.ev.team === 1 && ret.ev.by === BK && ret.ev.byTeam === 1 && ret.ev.reason === undefined && ret.flags[1].state === 'home' && !('p0' in ret.flags[1])
        && retXp.length === 1 && retXp[0].src === 'objective' && retXp[0].xp === CTF_XP.return && room().flags.flags[1].state === 'home';
    await revive(room(), red);
    await flyTo(blue, [...blue.first.spawn.p]);                                                  // out of the cylinder: the next drop must not go home at once
    const drop2 = await shootCarrier(red, blue, 1);
    await flyTo(late, [...room().flags.flags[1].p]);                                             // Late, an enemy of that flag
    await until(() => flagEvs(late, 'catch').length > 0, 3000);
    const cat = flagEvs(late, 'catch')[0];
    const caught = fallingWire(drop2?.flags[1], drop2) && cat?.ev.team === 1 && cat.ev.by === LK && cat.ev.byTeam === 0 && cat.flags[1].state === 'carried' && cat.flags[1].by === LK
        && !('p0' in cat.flags[1]) && room().flags.flags[1].by === LK && got(late, MSG.XP).length === 0;
    check('ctfParachuteOnServer', fallingWire(drop.flags[1], drop) && lateSees && sinking && returned && caught && JSON.stringify(room().score) === '[0,0]',
        { lateSees, sinking, returned, caught, drop: drop.flags[1], welcome: late.first.ctf, ret, retXp, drop2: drop2?.flags[1], cat });

    // Dropped beyond the caution line (D-03): no parachute into the buffer — the flag is home at once; the carrier's killer is
    // still paid for the carrier, and nobody is paid for a return
    await flyInto(late, 0);                                                                      // Late brings the Blue flag home: Red scores, both flags home
    await until(() => flagEvs(late, 'capture').length > 0, 3000);
    await revive(room(), red);
    await flyInto(red, 1);
    await until(() => room().flags.flags[1].by === RK, 3000);
    const outX = A.bounds.x - A.caution + 50;
    await flyTo(red, [outX, 60, 0]);
    await until(() => room().flags.flags[1].p[0] === outX, 3000);                                // the flag rode there with its carrier
    const xp2 = got(blue, MSG.XP).length, n2 = got(blue, MSG.FLAG).length;
    await hitThenDown(blue, red);
    await until(() => got(blue, MSG.FLAG).length > n2 && got(blue, MSG.XP).length > xp2, 3000);
    await barrier(blue);
    const outFlags = got(blue, MSG.FLAG).slice(n2), outXp = got(blue, MSG.XP).slice(xp2).filter(m => m.src === 'objective');
    check('ctfDropOutsideGoesHome', outFlags.length === 1 && JSON.stringify(outFlags[0].ev) === JSON.stringify({ type: 'return', team: 1, by: null, reason: 'outside' })
        && outFlags[0].flags.every(f => f.state === 'home') && outXp.length === 1 && outXp[0].xp === CTF_XP.carrierKill && room().flags.flags[1].state === 'home'
        && JSON.stringify(room().score) === '[1,0]', { outFlags, outXp, score: room().score });

    // A carrier that leaves drops the flag too (it parachutes down); a joiner is told where both flags are. Red's pilots wait
    // at their starts, 120 from their pole: nobody of the flag's team is in its cylinder when it starts to fall
    await revive(room(), red);
    await flyTo(red, [...red.first.spawn.p]);
    await flyTo(late, [...late.first.spawn.p]);
    await flyInto(blue, 0);
    await until(() => room().flags.flags[0].by === BK, 3000);
    const drops0 = flagEvs(late, 'drop').length;
    blue.ws.close();
    await until(() => flagEvs(late, 'drop').length > drops0, 3000);
    const left = flagEvs(late, 'drop').at(-1);
    check('ctfCarrierLeaveDrops', left?.ev.team === 0 && left.ev.by === BK && fallingWire(left.flags[0], left) && room().flags.flags[0].state === 'falling' && room().flags.flags[0].by === null, left);
    const joiner = await client({ mode: 'ctf', room: 'c1', name: 'Later' }, url);
    check('ctfJoinerSeesFlags', joiner.first.ctf?.flags.length === 2 && fallingWire(joiner.first.ctf.flags[0], joiner.first.ctf) && joiner.first.ctf.flags[0].p0[2] === A.flags[0].z
        && joiner.first.ctf.flags[1].state === 'home' && joiner.first.arena?.id === 'islands', joiner.first.ctf);
    for (const c of [red, late, joiner]) c.ws.close();
    await csrv.close();
}

// Phase 8: the bedroom arena on the server (D-04, D-06, D-14, CTF-01, CTF-02). An authored arena needs no World Manifest: a
// ctf room whose cleaned rules.map says 'bedroom' is ready at creation with 9 bots, its WELCOME carries the hashed descriptor,
// an unknown map is the islands, the always-open ctf lobby is the bedroom (and the default rotation is not), an accepted pose
// inside a hard solid is the server's own kill (DOWN solid) while the fan and soft bedding never are, and WORLD_HASH is ignored
{
    const bsrv = await startMpServer({ port: 0, log: () => {}, match: { warmupMs: 0, timeLimitMs: 0, resultsMs: 5000 } }), url = `ws://127.0.0.1:${bsrv.port}`, http = `http://127.0.0.1:${bsrv.port}`;
    const B = ARENAS.bedroom, room = key => bsrv.debugRoom(key);
    const open = [];
    const join = async hello => { const c = await client(hello, url); open.push(c); return c; };
    const rowsOf = async () => (await (await fetch(`${http}/rooms`)).json()).rooms;
    const clothOf = t => flagPole(B, t, B.flags[t].y).top - FLAG.clothH / 2;
    /** `c`'s accepted pose is placed at `from` on the server; then its own STATE reports `to` (at most 12 u on: inside the speed check) */
    const moveTo = async (c, from, to, key = 'ctf:b1') => {
        Object.assign(room(key).players.get(c.first.id), { p: from, at: Date.now(), strikes: 0 });
        c.ws.send(encode(MSG.STATE, { p: to, q: [0, 0, 0, 1], s: 0.5, hp: 100 }));
        await barrier(c);
    };

    // The lobby rows are read before any ctf lobby exists: the not-yet-running default ctf row already says bedroom (D-14)
    const rowsBefore = await rowsOf(), ctfRow = rowsBefore.find(r => r.mode === 'ctf' && r.isDefault), rotRow = rowsBefore.find(r => r.mode === 'rotation' && r.isDefault);

    const bed = await join({ mode: 'ctf', room: 'b1', name: 'Bed', rules: { map: 'bedroom' } }), w = bed.first;
    await until(() => room('ctf:b1').sim?.bots.size === 9 && got(bed, MSG.BOT_ROSTER).length > 0, 2000);
    const sp = arenaSpawn(B, 0, 0).p, f = w.ctf?.flags ?? [];
    check('bedroomRoomReady', w.t === MSG.WELCOME && w.mode === 'ctf' && w.arena?.id === 'bedroom' && w.arena.authored === true && w.arena.solid === true && /^[0-9a-f]{8}$/.test(w.arena.hash)
        && w.arena.solids === undefined && w.arena.routes === undefined && w.arena.passages === undefined && w.arena.flags[0].y === B.flags[0].y && w.world === 'ready' && w.rules.map === 'bedroom'
        && f.length === 2 && f.every((fl, t) => fl.state === 'home' && Math.abs(fl.p[1] - clothOf(t)) < 0.01) && Math.abs(w.spawn.p[2] - sp[2]) < 10 && w.spawn.p[1] === B.starts.y
        && (got(bed, MSG.BOT_ROSTER).at(-1)?.bots.length === 9) && got(bed, MSG.WORLD_NEED).length === 0
        && room('ctf:b1').world.authored === true && room('ctf:b1').sim.world === room('ctf:b1').world && room('ctf:b1').flags.flags[1].pole.base === B.flags[1].y,
        { arena: w.arena && { id: w.arena.id, hash: w.arena.hash, keys: Object.keys(w.arena) }, world: w.world, rules: w.rules, flagY: f.map(fl => fl.p[1]), spawn: w.spawn.p, bots: got(bed, MSG.BOT_ROSTER).at(-1)?.bots.length, need: got(bed, MSG.WORLD_NEED).length });

    // Only the creating HELLO's map counts, and only a whitelisted one: anything else is the islands (T-08-18)
    const b2 = await join({ mode: 'ctf', room: 'b2', name: 'Kitchen', rules: { map: 'kitchen' } }), b3 = await join({ mode: 'ctf', room: 'b3', name: 'Proto', rules: { map: '__proto__' } });
    const b2late = await join({ mode: 'ctf', room: 'b2', name: 'Late', rules: { map: 'bedroom' } });
    check('bedroomMapWhitelist', b2.first.arena?.id === 'islands' && b2.first.rules.map === 'islands' && b3.first.arena?.id === 'islands' && b3.first.rules.map === 'islands'
        && b2late.first.arena?.id === 'islands' && b2late.first.rules.map === 'islands' && room('ctf:b2').world.authored === undefined,
        { b2: b2.first.arena?.id, b3: b3.first.arena?.id, late: b2late.first.arena?.id });

    // D-14: the ctf lobby plays the bedroom, a ctf room without rules and the default rotation do not (D-24)
    const lobby = await join({ mode: 'ctf', room: 'lobby', name: 'Lobby' }), plain = await join({ mode: 'ctf', room: 'b4', name: 'Plain' });
    const rot = await join({ mode: 'rotation', room: 'lobby', name: 'Rot' });
    check('bedroomLobbyDefault', ctfRow?.rules.map === 'bedroom' && rotRow?.rules.map === undefined && lobby.first.arena?.id === 'bedroom' && lobby.first.world === 'ready' && lobby.first.rules.map === 'bedroom'
        && plain.first.arena?.id === 'islands' && room('rotation:lobby').rot.steps[1].rules.map === 'islands' && rot.first.arena === undefined && rot.first.cur === 'tdm'
        && (await rowsOf()).find(r => r.mode === 'ctf' && r.isDefault)?.rules.map === 'bedroom',
        { ctfRow: ctfRow?.rules, rotRow: rotRow?.rules, lobby: lobby.first.arena?.id, plain: plain.first.arena?.id, rotStep: room('rotation:lobby').rot.steps[1].rules.map, rotArena: rot.first.arena });

    // D-04, D-06: a pose inside hard furniture is the server's kill; the ceiling is the room's; the fan and the bedding never kill a human here
    const sc = room('ctf:b1').players.get(bed.first.id), downs = () => got(bed, MSG.DOWN).filter(d => d.id === bed.first.id);
    await moveTo(bed, [0, 600, -300], [0, 600, -290]);
    const high = { y: sc.p[1], z: sc.p[2], corrects: got(bed, MSG.CORRECT).length, downs: downs().length };
    await moveTo(bed, [0, 240, 585], [0, 240, 597]);               // 12 u on: 3 u inside the desk top's front face (z 594)
    await until(() => downs().length > 0, 1000);
    const desk = downs().at(-1);
    await revive(room('ctf:b1'), bed);
    await moveTo(bed, [0, 660, 100], [0, 660, 95]);                // in the fan's blade sweep: client-authoritative
    await wait(300);
    const fan = downs().length;
    await moveTo(bed, [-200, 90, -352], [-200, 90, -364]);         // 1 u inside the soft mattress
    await wait(300);
    const soft = downs().length;
    check('bedroomPoseKills', high.y === 600 && high.z === -290 && high.corrects === 0 && high.downs === 0 && desk?.id === bed.first.id && desk.solid === true && desk.by === null && desk.byTeam === null && desk.bot === null
        && fan === 1 && soft === 1 && sc.alive === true, { high, desk, fan, soft, alive: sc.alive });

    // An authored room has no manifest to judge: WORLD_HASH is ignored, and the room is not reset
    const msgs0 = got(bed, MSG.WORLD_OK).length + got(bed, MSG.WORLD_BAD).length + got(bed, MSG.WORLD_NEED).length;
    bed.ws.send(encode(MSG.WORLD_HASH, { h: 'deadbeef' }));
    await barrier(bed);
    await wait(300);
    const msgs1 = got(bed, MSG.WORLD_OK).length + got(bed, MSG.WORLD_BAD).length + got(bed, MSG.WORLD_NEED).length;
    check('bedroomWorldHashIgnored', msgs0 === 0 && msgs1 === 0 && room('ctf:b1').world.ready === true && room('ctf:b1').world.authored === true && room('ctf:b1').sim?.world === room('ctf:b1').world, { msgs0, msgs1 });

    for (const c of open) c.ws.close();
    await bsrv.close();
}

// R8: an objective room's warmup waits for its sim. No World Manifest: the warmup clock stands still (nothing can spend the
// match on a room with no terrain under its flags and no bots); once the manifest is in, the warmup runs and the match starts
{
    const hsrv = await startMpServer({ port: 0, log: () => {}, match: { warmupMs: 300, timeLimitMs: 0, resultsMs: 5000 } }), url = `ws://127.0.0.1:${hsrv.port}`, http = `http://127.0.0.1:${hsrv.port}`;
    const SEED = 4141, A = ARENAS.islands, room = () => hsrv.debugRoom('ctf:held');
    const F = field(-150, -800, 26, 26, (i, j) => 60 + i * 0.1 + j * 0.05);    // an islet under the Red flag site
    const M = manifest(SEED, 'ctf', [F], []);
    const h = await client({ mode: 'ctf', room: 'held', name: 'Holder', seed: SEED }, url);
    await wait(1200);                                                          // four warmups' worth of ticks
    const held = { phase: room().match.phase, ms: room().match.ms, sim: !!room().sim, left: h.first.match?.left, base: room().flags.flags[0].pole.base };
    // A TDM room on the same server is not held: its warmup runs without a manifest, as before
    const t = await client({ mode: 'tdm', room: 'free', name: 'Free', seed: SEED }, url);
    await until(() => hsrv.debugRoom('tdm:free').match.phase === 'live', 2000);
    const tdmRuns = hsrv.debugRoom('tdm:free').match.phase === 'live' && !hsrv.debugRoom('tdm:free').sim;
    h.ws.send(encode(MSG.WORLD_HASH, { h: manifestHash(M) }));
    const up = await postWorld(http, 'ctf:held', await nextToken(h, 0), JSON.stringify(M));
    const t0 = Date.now();
    await until(() => got(h, MSG.MATCH).some(m => m.phase === 'live'), 1000);
    const liveMs = Date.now() - t0, resync = got(h, MSG.MATCH).find(m => m.phase === 'warmup');
    const ground = simHeightAt([F.float], A.flags[0].x, A.flags[0].z), pole0 = room().flags.flags[0].pole, reseat = got(h, MSG.FLAG).at(-1);
    check('ctfWarmupWaitsForSim', held.phase === 'warmup' && held.ms === 0 && !held.sim && held.left === 300 && held.base === waterLevel && tdmRuns && up.status === 200
        && got(h, MSG.MATCH).some(m => m.phase === 'live') && liveMs <= 1000 && resync?.left === 300 && !!room().sim && ground > waterLevel + 5 && Math.abs(pole0.base - ground) <= 0.06
        && reseat?.ev === undefined && Math.abs(reseat.flags[0].p[1] - (pole0.top - FLAG.clothH / 2)) < 0.02 && room().flags.flags[1].pole.base === waterLevel,
        { held, tdmRuns, up: up.status, liveMs, resync, ground, pole0 });
    for (const c of [h, t]) c.ws.close();
    await hsrv.close();
}

// The arena's wall (D-05, plan 03): a capture-the-flag room is bounded by the arena table's hard bounds. A pose the server
// accepted (speed and map bounds checked as ever) that lies past them is that pilot's death on the server's word — DOWN with
// wall: true, nobody credited, no point — and a carrier's flag is released as for any death (out there: home at once).
// No World Manifest is uploaded, so the room has no bots: every flag event is the test's own
{
    const logs = [];
    const wsrv = await startMpServer({ port: 0, log: l => logs.push(String(l)), match: { warmupMs: 0, timeLimitMs: 0, resultsMs: 5000 } }), url = `ws://127.0.0.1:${wsrv.port}`;
    const A = ARENAS.islands, room = () => wsrv.debugRoom('ctf:wall');
    const pole = team => flagPole(A, team, groundLevel), clothY = team => pole(team).top - FLAG.clothH / 2;
    const sc = c => room().players.get(c.first.id);
    const downs = (c, id) => got(c, MSG.DOWN).filter(m => m.id === id);
    /** `c` reports `p` from `from` (where the test puts its accepted pose first; default 10 short of `p`: a report the speed check accepts). */
    const report = async (c, p, from = [p[0] - Math.sign(p[0] || 1) * 10, p[1], p[2]]) => {
        Object.assign(sc(c), { p: from, at: Date.now(), strikes: 0 });
        c.ws.send(encode(MSG.STATE, { p, q: [0, 0, 0, 1], s: 0.5, hp: 100 }));
        await barrier(c);
    };
    const red = await client({ mode: 'ctf', room: 'wall', name: 'Red' }, url), RID = red.first.id, RK = `p${RID}`;
    const blue = await client({ mode: 'ctf', room: 'wall', name: 'Blue' }, url), BK = `p${blue.first.id}`;

    // boundaryKills: the caution band and the bound itself are still inside; one unit past it is death
    await report(red, [A.bounds.x - 100, 60, 0]);
    const band = sc(red).alive && sc(red).p[0] === A.bounds.x - 100 && downs(blue, RID).length === 0;
    await report(red, [A.bounds.x, 60, 0]);
    const onLine = sc(red).alive && sc(red).p[0] === A.bounds.x;
    // T-04-08: only an accepted pose is zoned — a report that jumps across the map is refused like any other, wall or not
    await report(red, [A.bounds.x + 1, 60, 0], [0, 60, 0]);
    const jump = sc(red).alive && sc(red).p[0] === 0 && downs(blue, RID).length === 0;
    blue.ws.send(encode(MSG.HIT, { target: RID, dmg: 4, w: 'bullet' }));       // Blue's hit is on record: the wall still gives no kill
    await until(() => got(red, MSG.HIT).length > 0, 3000);
    const xp0 = got(blue, MSG.XP).length;
    await report(red, [A.bounds.x + 1, 60, 0]);
    await until(() => downs(blue, RID).length > 0 && downs(red, RID).length > 0, 3000);
    const d = downs(blue, RID)[0], mine = downs(red, RID)[0], st = room().stats;
    const east = A.bounds.x + 1 === 801 && d?.by === null && d.byTeam === null && d.bot === null && d.wall === true && mine?.wall === true && downs(blue, RID).length === 1
        && sc(red).alive === false && JSON.stringify(room().score) === '[0,0]' && st[RK]?.d === 1 && st[RK].k === 0 && st[BK] === undefined && got(blue, MSG.XP).length === xp0;
    red.ws.send(encode(MSG.DOWN, { by: blue.first.id }));                      // the page's own DOWN arrives after the server's: one death, no late credit
    red.ws.send(encode(MSG.STATE, { p: [0, 60, 0], q: [0, 0, 0, 1], s: 0.5, hp: 100 })); // a downed pilot's report moves nothing
    await barrier(red);
    const once = downs(blue, RID).length === 1 && room().stats[RK].d === 1 && room().stats[BK] === undefined && sc(red).alive === false;
    await revive(room(), red);
    const back = sc(red).alive && zoneOf(A, sc(red).p[0], sc(red).p[2]) !== 'out';
    await report(red, [0, 60, -(A.bounds.z + 1)], [0, 60, -(A.bounds.z - 9)]); // the south wall
    await until(() => downs(blue, RID).length > 1, 3000);
    const south = downs(blue, RID)[1]?.wall === true && sc(red).alive === false;
    const logged = logs.some(l => l.includes('Red#') && l.includes('hit the wall'));
    check('boundaryKills', band && onLine && jump && east && once && back && south && logged && JSON.stringify(room().score) === '[0,0]',
        { band, onLine, jump, east, once, back, south, logged, down: d, stats: st });

    // boundaryDropsFlag: a carrier that flies through the wall loses the flag as in any death — and out there it does not
    // parachute, it is home at once (plan 02's rule); nobody is paid for the carrier
    await revive(room(), red);
    await report(blue, [...blue.first.spawn.p]);                               // Blue waits at its start, outside every cylinder
    const P1 = pole(1);
    await report(red, [P1.x + 40, clothY(1), P1.z], [P1.x + 50, clothY(1), P1.z]);
    await until(() => room().flags.flags[1].by === RK, 3000);
    await report(red, [A.bounds.x - 100, 60, 0], [A.bounds.x - 110, 60, 0]);
    await until(() => room().flags.flags[1].p[0] === A.bounds.x - 100, 3000);  // the flag rode into the caution band with its carrier
    const n0 = got(blue, MSG.FLAG).length, xp1 = got(blue, MSG.XP).length, d0 = downs(blue, RID).length;
    await report(red, [A.bounds.x + 1, 60, 0]);
    await until(() => got(blue, MSG.FLAG).length > n0 && downs(blue, RID).length > d0, 3000);
    await barrier(blue);
    const flags = got(blue, MSG.FLAG).slice(n0);
    check('boundaryDropsFlag', flags.length === 1 && JSON.stringify(flags[0].ev) === JSON.stringify({ type: 'return', team: 1, by: null, reason: 'outside' })
        && flags[0].flags.every(f => f.state === 'home' && f.by === null) && room().flags.flags[1].state === 'home' && downs(blue, RID).at(-1)?.wall === true
        && got(blue, MSG.XP).length === xp1 && JSON.stringify(room().score) === '[0,0]', { flags, down: downs(blue, RID).at(-1), score: room().score });
    for (const c of [red, blue]) c.ws.close();
    await wsrv.close();
}

// The stalemate breaker (CTF-02, D-04, plan 03): while both flags are carried nobody can capture. After a minute of it the
// server shells both carriers every 3 s, harder each time — BOT_FIRE w 'flak' from 'ARTILLERY' to each carrier alone, FLAG
// flak to the room for the bursts — and, because a player's HP is its own report, downs a carrier itself once the flak it
// has sent reaches that pilot's max HP. The first carrier down drops its flag and the shelling stops; no flag is sent home
// and the score never moves. The minute is skipped with the flag engine's test clock (_debugNow)
{
    const fsrv = await startMpServer({ port: 0, log: () => {}, match: { warmupMs: 0, timeLimitMs: 0, resultsMs: 5000 } }), url = `ws://127.0.0.1:${fsrv.port}`, http = `http://127.0.0.1:${fsrv.port}`;
    const A = ARENAS.islands, room = () => fsrv.debugRoom('ctf:flak');
    const pole = team => flagPole(A, team, groundLevel), clothY = team => pole(team).top - FLAG.clothH / 2;
    const sc = c => room().players.get(c.first.id);
    /** `c` reports `p` (with its max HP `mh`) from `from`, where the test puts its accepted pose first. */
    const report = async (c, p, from, mh = 100) => {
        Object.assign(sc(c), { p: from, at: Date.now(), strikes: 0 });
        c.ws.send(encode(MSG.STATE, { p, q: [0, 0, 0, 1], s: 0.5, hp: mh, mh }));
        await barrier(c);
    };
    const takeFlag = (c, team, mh) => report(c, [pole(team).x + 40, clothY(team), pole(team).z], [pole(team).x + 50, clothY(team), pole(team).z], mh);
    const park = (c, mh) => { const p = [...c.first.spawn.p]; return report(c, p, [p[0] - 10, p[1], p[2]], mh); };
    const flak = c => got(c, MSG.BOT_FIRE).filter(m => m.w === 'flak');
    const bursts = c => got(c, MSG.FLAG).filter(m => Array.isArray(m.flak));
    /** The next burst: the engine's clock jumps `ms`, and `c` has been sent one more BOT_FIRE flak. */
    const burst = async (c, ms = 3000) => { const n = flak(c).length; room().flags._debugNow(ms); return until(() => flak(c).length > n, 3000); };

    const red = await client({ mode: 'ctf', room: 'flak', name: 'Red' }, url), RK = `p${red.first.id}`;
    const blue = await client({ mode: 'ctf', room: 'flak', name: 'Blue' }, url), BK = `p${blue.first.id}`;
    const watcher = await client({ mode: 'ctf', room: 'flak', name: 'Watcher' }, url); // Red's second pilot: carries nothing
    await report(watcher, [-300, 60, -300], [-310, 60, -300]);                 // out of the way: a flag dropped at a start must not be caught by it
    await takeFlag(red, 1, 100);
    await takeFlag(blue, 0, 110);                                              // Blue reports the cap's max HP (level 3: 110)
    await until(() => room().flags.flags[1].by === RK && room().flags.flags[0].by === BK, 3000);
    await park(red, 100); await park(blue, 110);                               // each in its own safe area, clear of every cylinder
    await until(() => room().flags.snapshot().stalemate !== null, 3000);
    const st0 = room().flags.snapshot().stalemate, quiet = flak(red).length === 0 && flak(blue).length === 0 && bursts(watcher).length === 0;
    const b1 = await burst(red, 60000);
    await until(() => flak(blue).length > 0 && bursts(watcher).length > 0, 3000);
    const f1 = bursts(watcher)[0];
    const b2 = await burst(red);
    await until(() => flak(blue).length > 1 && bursts(watcher).length > 1, 3000);
    const f2 = bursts(watcher)[1], shot = m => JSON.stringify({ dmg: m.dmg, w: m.w, bot: m.bot, team: m.team });
    const SHOT = dmg => JSON.stringify({ dmg, w: 'flak', bot: 'ARTILLERY', team: null });
    const toBoth = b1 && b2 && [red, blue].every(c => flak(c).length === 2 && shot(flak(c)[0]) === SHOT(8) && shot(flak(c)[1]) === SHOT(12)) && flak(watcher).length === 0;
    const at = (m, key, c) => { const e = m?.flak.find(q => q.key === key); return !!e && JSON.stringify(e.p) === JSON.stringify(sc(c).p) && Number.isInteger(e.n); };
    const toRoom = f1?.flak.length === 2 && f1.ev === undefined && at(f1, RK, red) && at(f1, BK, blue) && f1.flak.every(e => e.n === 0) && f2?.flak.every(e => e.n === 1)
        && f1.flags.every(f => f.state === 'carried') && f1.stalemate?.since === st0.since && f1.stalemate.next === st0.since + 63000 && f2.stalemate.next === st0.since + 66000
        && bursts(red).length === 2 && bursts(blue).length === 2;
    check('stalemateArtillery', quiet && st0.next === st0.since + 60000 && toBoth && toRoom && sc(red).flak === 20 && sc(blue).flak === 20
        && sc(red).alive && sc(blue).alive && JSON.stringify(room().score) === '[0,0]' && room().flags.flags.every(f => f.state === 'carried'),
        { quiet, st0, toBoth, toRoom, red: flak(red), f1, f2: f2?.flak });

    // artilleryForcesDown (T-04-09): Red ignores the damage — it goes on reporting full HP. The server's own total decides:
    // 8 + 12 + 16 + 20 + 24 = 80 leaves it flying, the sixth burst (28 → 108) reaches its max HP of 100 and it is down
    const liar = setInterval(() => { if (red.ws.readyState === red.ws.OPEN) red.ws.send(encode(MSG.STATE, { p: [...red.first.spawn.p], q: [0, 0, 0, 1], s: 0.5, hp: 100, mh: 100 })); }, 100);
    const downs = c => got(c, MSG.DOWN).filter(m => m.id === red.first.id);
    for (let i = 0; i < 3; i++) await burst(red);                              // bursts 3, 4, 5: 16, 20, 24
    await until(() => flak(blue).length === 5, 3000);
    await barrier(red);
    const holding = sc(red).alive && sc(red).hp === 100 && sc(red).flak === 80 && downs(watcher).length === 0 && flak(red).length === 5 && flak(red).at(-1).dmg === 24;
    const xp0 = got(blue, MSG.XP).length, drops0 = got(watcher, MSG.FLAG).filter(m => m.ev?.type === 'drop').length;
    await burst(red);                                                          // the sixth: 28
    await until(() => downs(watcher).length > 0 && got(watcher, MSG.FLAG).filter(m => m.ev?.type === 'drop').length > drops0, 3000);
    clearInterval(liar);
    await barrier(blue);
    const d = downs(watcher)[0], drop = got(watcher, MSG.FLAG).filter(m => m.ev?.type === 'drop').at(-1), stats = room().stats;
    const forced = flak(red).length === 6 && flak(red).at(-1).dmg === 28 && d?.by === null && d.byTeam === null && d.bot === null && d.flak === true && downs(red)[0]?.flak === true
        && sc(red).alive === false && drop?.ev.team === 1 && drop.ev.by === RK && drop.flags[1].state === 'falling' && room().flags.flags[1].state === 'falling';
    // Blue took the same six bursts (108) and has 110: it flies on with Red's flag. The stalemate is over — no more shells
    const spared = flak(blue).length === 6 && sc(blue).flak === 108 && sc(blue).alive && room().flags.flags[0].by === BK && room().flags.snapshot().stalemate === null;
    const n1 = bursts(watcher).length;
    for (let i = 0; i < 3; i++) { room().flags._debugNow(3000); await wait(120); }
    const over = flak(blue).length === 6 && flak(red).length === 6 && bursts(watcher).length === n1 && n1 === 6;
    const unscored = JSON.stringify(room().score) === '[0,0]' && stats[RK]?.d === 1 && stats[RK].k === 0 && stats[BK] === undefined && got(blue, MSG.XP).length === xp0;
    await revive(room(), red);
    const newLife = sc(red).alive && sc(red).flak === 0;                       // the total is one life's
    check('artilleryForcesDown', holding && forced && spared && over && unscored && newLife, { holding, forced, spared, over, unscored, newLife, down: d, drop: drop?.ev, stats, flakBlue: sc(blue).flak });
    for (const c of [red, blue, watcher]) c.ws.close();

    // artilleryHitsBotCarrier: a server bot carrying a flag in a stalemate takes the same shells off its HP in the sim, and
    // goes down from them at 0 like any bot — a crash, nobody's kill — which releases its flag. One pilot a side (ts 1): the
    // human is Red, so the room's one bot is Blue's
    const SEED = 4343, key = 'ctf:botflak', broom = () => fsrv.debugRoom(key);
    const M = manifest(SEED, 'ctf', [field(-150, -800, 26, 26, (i, j) => 60 + i * 0.1 + j * 0.05)], []); // an islet under the Red flag site: the sim needs a manifest
    const h = await client({ mode: 'ctf', room: 'botflak', name: 'Solo', seed: SEED, rules: { ts: 1 } }, url), HK = `p${h.first.id}`;
    h.ws.send(encode(MSG.WORLD_HASH, { h: manifestHash(M) }));
    const up = await postWorld(http, key, await nextToken(h, 0), JSON.stringify(M));
    await until(() => broom().sim?.bots.size === 1, 3000);
    const bot = [...broom().sim.bots.values()][0], hsc = () => broom().players.get(h.first.id), bpole = t => broom().flags.flags[t].pole;
    const hreport = async (p, from) => { Object.assign(hsc(), { p: from, at: Date.now(), strikes: 0 }); h.ws.send(encode(MSG.STATE, { p, q: [0, 0, 0, 1], s: 0.5, hp: 100, mh: 100 })); await barrier(h); };
    const cy = t => bpole(t).top - FLAG.clothH / 2;
    await hreport([bpole(1).x + 40, cy(1), bpole(1).z], [bpole(1).x + 50, cy(1), bpole(1).z]); // Solo takes Blue's flag …
    await until(() => broom().flags.flags[1].by === HK, 3000);
    await hreport([...h.first.spawn.p], [h.first.spawn.p[0] - 10, h.first.spawn.p[1], h.first.spawn.p[2]]); // … and waits at its start
    bot.ace.group.position.set(bpole(0).x + 25, cy(0), bpole(0).z);            // the bot is put into Red's cylinder: the engine gives it the flag
    const took = await until(() => broom().flags.flags[0].by === bot.id, 3000);
    await until(() => broom().flags.snapshot().stalemate !== null, 3000);
    const hp0 = bot.ace.hp, fl0 = flak(h).length;
    broom().flags._debugNow(60000);
    await until(() => flak(h).length > fl0, 3000);
    const shelled = bot.alive && Math.abs(hp0 - bot.ace.hp - 8) < 1e-9 && flak(h).at(-1)?.dmg === 8 && bursts(h).at(-1)?.flak.some(e => e.key === bot.id && e.n === 0 && e.p.every(Number.isFinite));
    bot.ace.hp = 5;                                                            // nearly done for: the next shell (12) is its last
    const downsBefore = got(h, MSG.BOT_DOWN).length;
    broom().flags._debugNow(3000);
    await until(() => got(h, MSG.BOT_DOWN).length > downsBefore, 3000);
    const bd = got(h, MSG.BOT_DOWN).at(-1), released = got(h, MSG.FLAG).filter(m => m.ev && m.ev.team === 0 && (m.ev.type === 'drop' || m.ev.reason === 'outside')).at(-1);
    check('artilleryHitsBotCarrier', h.first.team === 0 && bot.team === 1 && up.status === 200 && took && shelled && bd?.bot === bot.id && bd.crash === true && bd.by === null && bd.byBot === null
        && !bot.alive && !!released && broom().flags.flags[0].by === null && broom().flags.snapshot().stalemate === null && JSON.stringify(broom().score) === '[0,0]',
        { took, shelled, hp0, hp: bot.ace.hp, bd, released: released?.ev, score: broom().score });

    // ctfRolesOnServer (CTF-04): a capture-the-flag room with a World Manifest gives its bots roles — the room's objective
    // layer is the one its sim thinks with, each team's ace hunts, Blue's five fly the D-07 mix and Red's four fill what
    // their human (read at its start, beside its own flag: a defender) leaves open — and the server feeds the layer: every
    // flag event, the score after a capture, each tick whether both flags are carried. A bot trimmed for a joining human
    // loses its role, and its team's roles are dealt again
    const rkey = 'ctf:roles', rroom = () => fsrv.debugRoom(rkey);
    const lead = await client({ mode: 'ctf', room: 'roles', name: 'Lead', seed: SEED }, url), LK = `p${lead.first.id}`;
    lead.ws.send(encode(MSG.WORLD_HASH, { h: manifestHash(M) }));
    const up2 = await postWorld(http, rkey, await nextToken(lead, 0), JSON.stringify(M));
    await until(() => rroom().sim?.bots.size === 9 && [...rroom().sim.bots.values()].every(b => rroom().objective?.roleOf(b.id)), 5000); // every bot has thought once
    const obj = rroom().objective, table = team => rroom().director.slots[team].map(id => obj.roleOf(id)).join();
    const wired = !!obj && rroom().sim.objective === obj && rroom().sim.adapter.objective === obj && !!broom().objective && broom().objective !== obj;
    const tables = { red: table(0), blue: table(1), human: obj.humanRole(lead.first.id) };
    const dealt = lead.first.team === 0 && tables.blue === 'hunt,attack,attack,defend,hunt' && tables.red === 'hunt,attack,attack,hunt' && tables.human === 'defend'
        && [0, 1].every(t => rroom().sim.bots.get(rroom().director.slots[t][0]).tierName === 'hard');
    const heard = [], scores = [], stale = new Set();
    const spy = (name, note) => { const real = obj[name]; obj[name] = (...args) => { note(...args); return real(...args); }; };
    spy('onFlagEvent', ev => heard.push(ev.type)); spy('setScore', sc => scores.push(sc.join(':'))); spy('setStalemate', on => stale.add(on));
    const lsc = () => rroom().players.get(lead.first.id), lpole = t => rroom().flags.flags[t].pole, lcy = t => lpole(t).top - FLAG.clothH / 2;
    const lreport = async (p, from) => { Object.assign(lsc(), { p: from, at: Date.now(), strikes: 0 }); lead.ws.send(encode(MSG.STATE, { p, q: [0, 0, 0, 1], s: 0.5, hp: 100, mh: 100 })); await barrier(lead); };
    await lreport([lpole(1).x + 40, lcy(1), lpole(1).z], [lpole(1).x + 50, lcy(1), lpole(1).z]);   // Lead takes Blue's flag …
    await until(() => rroom().flags.flags[1].by === LK, 3000);
    await lreport([lpole(0).x + 40, lcy(0), lpole(0).z], [lpole(0).x + 50, lcy(0), lpole(0).z]);   // … and is home with it: Red scores
    await until(() => rroom().score[0] === 1, 3000);
    const fed = heard.join() === 'pickup,capture' && scores.join() === '1:0' && stale.size === 1 && stale.has(false) && JSON.stringify(rroom().score) === '[1,0]';
    const goneId = rroom().director.slots[1][4];
    const mate = await client({ mode: 'ctf', room: 'roles', name: 'Mate', seed: SEED }, url); // Blue's first human: its weakest bot leaves
    await until(() => !rroom().sim.bots.has(goneId) && table(1) === 'hunt,attack,attack,defend', 3000);
    const trimmed = mate.first.team === 1 && obj.roleOf(goneId) === undefined && rroom().director.slots[1].length === 4 && table(1) === 'hunt,attack,attack,defend';
    check('ctfRolesOnServer', up2.status === 200 && wired && dealt && fed && trimmed, { up: up2.status, wired, tables, heard, scores, stale: [...stale], trimmed, blue: table(1) });

    // ctfRadioRelayed (D-17, T-04-13): the bots' lines about the flags reach every client as RADIO — an id of RADIO_IDS, the
    // speaker's roster name and team, nothing else. Lead's own pickup above made a Blue bot say 'lost' and one of Lead's
    // escorts 'covering' (before Mate joined); a Red bot put on Blue's pole takes the flag and says 'took', and Blue's bots
    // 'lost' again. A line whose id is not on the list never leaves, and nothing but id, by and team of one that is
    const radios = c => got(c, MSG.RADIO), named = m => rroom().sim.roster().some(b => b.name === m.by && b.team === m.team);
    const [first, cover] = radios(lead), n0 = radios(lead).length, m0 = radios(mate).length;
    const humanTook = n0 === 2 && m0 === 0 && first.id === 'lost' && first.team === 1 && named(first) && cover.id === 'covering' && cover.team === 0 && named(cover);
    const realDrain = obj.drainRadio;                                          // one tick's queue with two lines no client may see as they are
    obj.drainRadio = () => { obj.drainRadio = realDrain; return [{ id: '<b>free text</b>', by: 'x', team: 0 }, { id: 'covering', by: 'Nobody', team: 0, text: 'leak', p: [1, 2, 3] }, ...realDrain()]; };
    await until(() => radios(lead).length > n0, 3000);
    const taker = [...rroom().sim.bots.values()].find(b => b.team === 0 && b.alive);
    taker.ace.group.position.set(lpole(1).x + 25, lcy(1), lpole(1).z);         // on Blue's pole: the engine gives it the flag at the next tick
    await until(() => radios(lead).some(m => m.id === 'took') && radios(mate).some(m => m.id === 'took') && radios(lead).filter(m => m.id === 'lost').length > 1, 3000);
    const all = [...radios(lead), ...radios(mate)], tookLine = radios(mate).find(m => m.id === 'took'), lostLine = radios(mate).find(m => m.id === 'lost');
    const shape = all.length >= 5 && all.every(m => RADIO_IDS.includes(m.id) && (m.team === 0 || m.team === 1) && Object.keys(m).sort().join() === 'by,id,t,team' && typeof m.by === 'string');
    const filtered = [lead, mate].every(c => radios(c).filter(m => m.by === 'Nobody').length === 1 && radios(c).find(m => m.by === 'Nobody').id === 'covering') && !JSON.stringify(all).includes('leak') && !JSON.stringify(all).includes('free text');
    const botTook = tookLine?.team === 0 && tookLine.by === taker.name && named(tookLine) && lostLine?.team === 1 && named(lostLine) && radios(mate).length >= m0 + 2 && rroom().flags.flags[1].by === taker.id;
    check('ctfRadioRelayed', RADIO_IDS.join() === 'took,lost,covering,returned,dropped' && MSG.RADIO === 'radio' && humanTook && shape && filtered && botTook,
        { humanTook, shape, filtered, botTook, lead: radios(lead), mate: radios(mate) });
    for (const c of [h, lead, mate]) c.ws.close();
    await fsrv.close();
}

// Co-op: the wave run (COOP-01, COOP-03, D-18). Every human flies on team 0 (the Wing) with the server's allied bots; once
// the room's World Manifest is in and the match is live, the run's first wave of enemy server bots is in the air. The
// tests down enemies through the sim and jump the run's clock over the breather (run._debugNow): no check waits 20 s
{
    const wsrv = await startMpServer({ port: 0, log: () => {}, match: { warmupMs: 0, timeLimitMs: 0, resultsMs: 5000 } });
    const url = `ws://127.0.0.1:${wsrv.port}`, http = `http://127.0.0.1:${wsrv.port}`, SEED = 5151;
    const M = manifest(SEED, 'coop', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], []), H = manifestHash(M);
    const room = key => wsrv.debugRoom(`coop:${key}`);
    const hello = (name, key, rules) => ({ mode: 'coop', room: key, name, seed: SEED, ...(rules ? { rules } : {}) });
    const upload = async (c, key) => { c.ws.send(encode(MSG.WORLD_HASH, { h: H })); const up = await postWorld(http, `coop:${key}`, await nextToken(c, 0), JSON.stringify(M)); await until(() => !!room(key)?.run, 3000); return up.status; };
    const team = (key, t) => [...room(key).sim.bots.values()].filter(b => b.team === t);
    const waves = c => got(c, MSG.WAVE), wing = (w, h, n = 6, df = 0) => composeWave(waveBudget(w, h, { difficulty: df, waves: n }), w, n);
    /** Every enemy of the room's wave in the air goes down (nobody's kill: the sim's own word). */
    const sweep = key => { for (const b of team(key, 1)) if (b.alive) room(key).sim.downBot(b.id, null); };
    const open = [];
    const join = async (...args) => { const c = await client(hello(...args), url); open.push(c); return c; };

    // coopRulesClamp (COOP-01 boundary, T-04-15): the creating HELLO's wv / lw / df are rounded, clamped and defaulted
    const rulesOf = async (key, rules) => (await join(`R${open.length}`, key, rules)).first.rules ?? {};
    const r4 = await rulesOf('c4', { wv: 4 }), r9 = await rulesOf('c9', { wv: 9 }), rx = await rulesOf('cx', { wv: 'x' }), r8 = await rulesOf('c8', { wv: 8 }), r5 = await rulesOf('c5', { wv: 5 });
    const rlw = await rulesOf('clw', { lw: 1 }), rdf = await rulesOf('cdf', { df: 7, lw: 'yes', wv: 6.6 }), rneg = await rulesOf('cneg', { df: -3, lw: 2 }), rts = await rulesOf('cts', { ts: 2, mh: 9 });
    const rowOf = async key => (await (await fetch(`${http}/rooms`)).json()).rooms.find(r => `${r.mode}:${r.room}` === key);
    const wire = (await rowOf('coop:cdf'))?.rules, lobbyRow = (await rowOf('coop:lobby'))?.rules, tdmRow = (await rowOf('tdm:lobby'))?.rules;
    const second = await join('Second', 'cts'), third = await client(hello('Third', 'cts'), url); // two a wing, two humans at most: the third is turned away
    check('coopRulesClamp', r4.waves === 5 && r9.waves === 8 && rx.waves === 6 && r8.waves === 8 && r5.waves === 5 && r4.loneWolf === false && r4.difficulty === 0
        && rlw.loneWolf === true && rlw.waves === 6 && rdf.difficulty === 2 && rdf.loneWolf === false && rdf.waves === 7 && rneg.difficulty === 0 && rneg.loneWolf === false
        && rts.teamSize === 2 && rts.maxHumans === 2 && second.first.t === MSG.WELCOME && second.first.team === 0 && third.first.t === MSG.REJECT && third.first.reason === 'room full'
        && wire?.wv === 7 && wire.lw === 0 && wire.df === 2 && lobbyRow?.wv === 6 && lobbyRow.mh === 5 && tdmRow && !('wv' in tdmRow) && r4.timeLimitMs === 0,
    { r4, r9, rx, r8, r5, rlw, rdf, rneg, rts, wire, lobbyRow, third: third.first.reason });

    // coopWelcome (T-04-16): both humans are on team 0, the room's rules carry the run's, the match is live — and there is
    // no run before the world is in
    const c1 = await join('One', 'run'), c2 = await join('Two', 'run');
    const before = { run: !!room('run').run, sim: !!room('run').sim, waves: waves(c1).length, phase: room('run').match.phase };
    const status = await upload(c1, 'run');
    await until(() => waves(c1).length > 0 && waves(c2).length > 0 && got(c2, MSG.BOT_ROSTER).length > 0, 3000);
    const enemies0 = team('run', 1).length, allies0 = team('run', 0).length, w1 = waves(c2)[0], roster = got(c2, MSG.BOT_ROSTER).at(-1)?.bots ?? [], want = wing(1, 2);
    const late = await join('Late', 'run');
    check('coopWelcome', c1.first.team === 0 && c2.first.team === 0 && c2.first.players[0]?.team === 0 && c1.first.rules?.waves === 6 && c1.first.rules.loneWolf === false && c1.first.rules.difficulty === 0
        && c1.first.match?.phase === 'live' && c1.first.match.left === null && c1.first.run === undefined && c1.first.hostId === c1.first.id && before.phase === 'live' && !before.run && !before.sim && before.waves === 0
        && late.first.team === 0 && late.first.run?.w === 1 && late.first.run.of === 6 && late.first.run.state === 'wave' && late.first.run.pool === 6 && late.first.world === 'ready',
    { teams: [c1.first.team, c2.first.team, late.first.team], rules: c1.first.rules, match: c1.first.match, before, run: late.first.run });

    // coopEnemiesSpawn (COOP-03): the wave is the shared curve's wing for the humans present, on team 1; the director fills
    // team 0 only, to the room's pilots per team; everyone is told (WAVE, the roster)
    check('coopEnemiesSpawn', status === 200 && want.total === 4 && enemies0 === want.total && allies0 === 5 - 2 && w1?.w === 1 && w1.of === 6 && w1.kind === 'wing' && w1.state === 'wave'
        && w1.alive === want.total && w1.queued === 0 && JSON.stringify(w1.tiers) === JSON.stringify({ hard: want.hard, medium: want.medium, easy: want.easy }) && ['north', 'east', 'south', 'west'].includes(w1.from)
        && waves(c1)[0]?.w === 1 && roster.filter(b => b.team === 1).length === want.total && roster.filter(b => b.team === 0).length === 3
        && team('run', 0).length === 3 && room('run').director.slots[1].length === 0 // the late joiner watches wave 1: no allied bot leaves for it yet (coopSpectateJoin)
        && typeof room('run').sim.objective?.think === 'function' && room('run').sim.objective.roleOf === undefined && !room('run').objective, // the wing's own layer (D-31), not capture the flag's roles
    { status, want, enemies0, allies0, w1, roster: roster.map(b => `${b.team}:${b.tier}`), alliesNow: team('run', 0).length });

    // coopWaveClears (COOP-01): the last enemy of a wave down → the breather (20 s on the match clock) and the wave's XP to
    // every human present; when the breather is over the next wave comes — bigger, for the three humans now here
    const xp0 = [c1, c2, late].map(c => got(c, MSG.XP).length);
    sweep('run');
    await until(() => [c1, c2, late].every(c => waves(c).some(m => m.state === 'breather')), 3000);
    const br = waves(late).find(m => m.state === 'breather'), paid = [c1, c2, late].map((c, i) => got(c, MSG.XP).slice(xp0[i]));
    const gone = team('run', 1).length, held = room('run').run.state;
    await wait(250);                                                           // a few ticks of breather: nothing comes early
    const early = waves(c1).some(m => m.w === 2);
    room('run').run._debugNow(COOP.breatherMs);
    await until(() => [c1, c2, late].every(c => waves(c).some(m => m.w === 2 && m.state === 'wave')), 3000);
    const w2 = waves(late).find(m => m.w === 2), want2 = wing(2, 3);
    check('coopWaveClears', br?.w === 1 && br.left > 0 && br.left <= COOP.breatherMs && br.alive === 0 && br.queued === 0 && held === 'breather' && gone === 0 && !early
        && paid.every(list => list.length === 1 && list[0].xp === COOP_XP.wave && list[0].src === 'objective') && COOP_XP.wave === 50
        && w2?.w === 2 && w2.alive + w2.queued === want2.total && team('run', 1).length === want2.total && room('run').run.w === 2
        && br.revive?.join() === `p${late.first.id}` && team('run', 0).length === 2 && got(late, MSG.SPAWN).length === 1, // the breather brought the late joiner in, for the weakest allied bot
    { br, paid, gone, held, early, w2, want2, allies: team('run', 0).length });

    // coopEnemyNotTallied (Pitfall 5, T-04-17): an enemy of the run never gets a row in the kills / deaths table — shot down
    // by a human (whose kill and XP count), crashed, or as the killer of a human; an allied bot keeps its row
    const key1 = `p${c1.first.id}`, foe = team('run', 1).find(b => b.alive), near = [c1.first.spawn.p[0] - 70, c1.first.spawn.p[1], c1.first.spawn.p[2]];
    foe.ace.group.position.set(near[0], near[1], near[2]); foe.history.length = 0;
    const kills0 = got(c1, MSG.XP).filter(m => m.src === 'kill').length;
    report(c1); c1.ws.send(encode(MSG.FIRE, { w: 'missile', p: c1.first.spawn.p, d: [0, 0, 1] }));
    c1.ws.send(encode(MSG.BOT_HIT, { bot: foe.id, dmg: 1000, w: 'missile', p: near }));
    await until(() => got(c2, MSG.BOT_DOWN).some(d => d.bot === foe.id && !d.gone), 3000);
    const down = got(c2, MSG.BOT_DOWN).find(d => d.bot === foe.id), ally = team('run', 0).find(b => b.alive), foe2 = team('run', 1).find(b => b.alive);
    room('run').sim.downBot(ally.id, foe2.id);                                  // an enemy shoots an ally down: the ally's death is on the table, the enemy is not
    room('run').sim.combat.recordHit(c2.first.id, 5, 'gun', { bot: foe2.id, name: foe2.name, team: 1 }, performance.now()); // … and hits a human, who goes down
    c2.ws.send(encode(MSG.DOWN, {}));
    await until(() => got(c1, MSG.DOWN).some(d => d.id === c2.first.id), 3000);
    const shot = got(c1, MSG.DOWN).find(d => d.id === c2.first.id);
    await until(() => !room('run').sim.bots.has(foe.id), 3000);                 // its record left the sim with the run's next step
    const st = room('run').stats, enemyRows = Object.keys(st).filter(k => k.startsWith('b:') && room('run').run.isEnemy(k.slice(2)));
    check('coopEnemyNotTallied', down?.by === c1.first.id && down.team === 1 && down.xp > 0 && st[key1]?.k === 1 && got(c1, MSG.XP).filter(m => m.src === 'kill').length === kills0 + 1
        && enemyRows.length === 0 && !st[`b:${foe.name}`] && !st[`b:${foe2.name}`] && st[`b:${ally.name}`]?.d === 1 && st[`b:${ally.name}`].team === 0
        && shot?.bot === foe2.name && shot.byTeam === 1 && shot.by === null && st[`p${c2.first.id}`]?.d === 1
        && room('run').run.isEnemy(foe.name) && !room('run').run.isEnemy(ally.name) && JSON.stringify(room('run').score) === '[0,0]' && got(late, MSG.SCORE).at(-1)?.stats[key1]?.k === 1,
    { down, shot, stats: st, enemyRows, score: room('run').score });

    // coopRunWon (COOP-01, COOP-03, COOP-04): a five-wave room driven to its end — every wave swept, every breather
    // skipped, and the last wave's boss reported low and then defeated by the host — is a won match: the end carries the run
    // (kind 'run', the grade, four normal waves and the boss as bossCleared) and pays the win bonus on the pilot's own XP;
    // the room then goes on to the next run. The boss wave pays the boss's XP, not a wave's
    /** A host's BOSS report as src/mp/plot.js sends it (s: null — its boss is gone). */
    const bossMsg = (kind, hp, maxHp, ev = [], more = {}) => ({ s: kind === null ? null : { kind, p: [0, 100, 0], ry: 0, hp, maxHp, phase: 'fight', charge: 0, enraged: false, walking: false, xp: 99999, ...more }, fx: [], m: [], ev });
    /** `c` sends that report; resolves once the server has handled it and whatever it relayed has reached `c.peers`. */
    const say = async (c, ...msg) => { c.ws.send(encode(MSG.BOSS, bossMsg(...msg))); await barrier(c); for (const o of c.peers ?? []) await barrier(o); };
    const solo = await join('Solo', 'short', { wv: 5 }), SK = `p${solo.first.id}`;
    await upload(solo, 'short');
    for (let guard = 0; guard < 300 && !(room('short').run.w === 5 && room('short').run.state === 'wave'); guard++) {
        const run = room('short').run;
        if (run.state === 'wave') sweep('short');
        else if (run.state === 'breather') run._debugNow(COOP.breatherMs);
        await wait(60);
    }
    await until(() => waves(solo).some(m => m.w === 5 && m.state === 'wave'), 3000);
    const soloBoss = waves(solo).find(m => m.w === 5 && m.state === 'wave'), soloEscort = team('short', 1).map(b => b.tierName).join();
    sweep('short');                                                             // the escort down: the boss wave stays open
    await wait(300);
    const escortDown = { state: room('short').run.state, w: room('short').run.w, alive: room('short').run.snapshot().alive, phase: room('short').match.phase, left: team('short', 1).length };
    await say(solo, soloBoss.boss, 1750, 1750);
    await say(solo, soloBoss.boss, 600, 1750);
    await say(solo, null, 0, 0, [['defeat']]);
    await until(() => got(solo, MSG.MATCH).some(m => m.phase === 'end'), 3000);
    const sizes = [1, 2, 3, 4, 5].map(w => { const m = waves(solo).find(x => x.w === w && x.state === 'wave'); return m ? m.alive + m.queued : null; }); // each wave as it was announced
    const end = got(solo, MSG.MATCH).find(m => m.phase === 'end'), line = end?.xp?.[SK], waveXp = got(solo, MSG.XP).filter(m => m.src === 'objective').map(m => m.xp);
    const seq = waves(solo).map(m => `${m.state}${m.w}`).filter((x, i, a) => x !== a[i - 1]).join();
    const lateWon = await join('After', 'short');
    check('coopRunWon', end?.kind === 'run' && end.won === true && 'SABCD'.includes(end.grade) && end.grade.length === 1 && Number.isInteger(end.points) && end.waves === 5 && end.cleared === 4 && end.bossCleared === true
        && end.livesUsed === 0 && end.retried === false && end.loneWolf === false && end.difficulty === 0 && end.ms > 0 && end.winner === null && end.reason === 'won' && end.left > 0
        && waveXp.join() === `50,100,150,200,${COOP_XP.boss}` && COOP_XP.boss === 300 && line?.objectives === 800 && line.win === 800 && line.total === 1600
        && sizes.join() === [...[1, 2, 3, 4].map(w => wing(w, 1, 5).total), 2].join() // the boss wave's enemies are its escort: two for one human
        && seq === 'wave1,breather1,wave2,breather2,wave3,breather3,wave4,breather4,wave5,won5' && team('short', 1).length === 0 && Object.keys(room('short').stats).every(k => !room('short').run.isEnemy(k.slice(2)))
        && lateWon.first.match?.phase === 'end' && lateWon.first.match.kind === 'run' && lateWon.first.match.won === true && lateWon.first.run?.state === 'won',
    { end, waveXp, line, sizes, seq, late: lateWon.first.match?.kind });
    // bossEscortOptional, first half (OQ 12): with its whole escort shot down the boss wave was still flying — checked with the second half below
    // … and the results run out: a fresh warmup, then a fresh run from wave 1 (the old run's enemies are gone)
    expire(room('short'));
    await until(() => room('short').match.phase === 'live' && room('short').run?.w === 1 && room('short').run.state === 'wave' && waves(solo).at(-1)?.w === 1, 3000);
    check('coopNextRun', room('short').matchNo === 2 && room('short').run.state === 'wave' && team('short', 1).length === wing(1, 2, 5).total && Object.keys(room('short').stats).length === 0
        && got(solo, MSG.MATCH).map(m => m.phase).join() === 'end,warmup,live', { matchNo: room('short').matchNo, enemies: team('short', 1).length, phases: got(solo, MSG.MATCH).map(m => m.phase) });

    // coopTimeUpLoses: a room with a time limit — the run is lost when it runs out (nobody wins on time), and a lost run
    // pays no bonus
    const timed = await join('Timed', 'timed', { tl: 1 }), TK = `p${timed.first.id}`;
    await upload(timed, 'timed');
    sweep('timed');
    await until(() => got(timed, MSG.XP).length > 0, 3000);                     // wave 1 cleared: 50 XP of its own
    expire(room('timed'));
    await until(() => got(timed, MSG.MATCH).some(m => m.phase === 'end'), 3000);
    const lost = got(timed, MSG.MATCH).find(m => m.phase === 'end');
    check('coopTimeUpLoses', timed.first.rules.timeLimitMs === 60000 && timed.first.match.left > 0 && lost?.reason === 'time' && lost.kind === 'run' && lost.won === false && lost.winner === null
        && lost.cleared === 1 && lost.bossCleared === false && lost.grade === 'D' && lost.xp?.[TK]?.objectives === 50 && lost.xp[TK].win === 0 && lost.xp[TK].total === 50, lost);

    // coopLoneWolf (D-20): a lone-wolf room has no allied bots — the humans alone against the wave sized for them
    const wolf = await join('Wolf', 'wolf', { lw: 1 });
    const listed = (await rowOf('coop:wolf'))?.bots;
    await upload(wolf, 'wolf');
    check('coopLoneWolf', wolf.first.rules.loneWolf === true && listed === 0 && team('wolf', 0).length === 0 && team('wolf', 1).length === wing(1, 1).total && room('wolf').director.slots[0].length === 0
        && room('wolf').run.result().loneWolf === true, { listed, allies: team('wolf', 0).length, enemies: team('wolf', 1).length });


    // --- Plan 06: the shared pool, the bench, READY, the lost run (COOP-02, D-20, D-21, D-24, D-30) ------------------------
    const pl = (key, c) => room(key).players.get(c.first.id), pk = c => `p${c.first.id}`;
    const lastWave = c => waves(c).at(-1);

    // coopPoolDown (COOP-02, T-04-22): two humans share six lives. A human down in a wave takes one — everyone sees the
    // pool — and is back after LIMITS.respawnMs; with the pool empty the next one gets no SPAWN: it is benched (DOWN
    // spectate, the room's record) while the other still flies; the breather brings it back
    const p1 = await join('PoolA', 'pool', { ts: 2 }), p2 = await join('PoolB', 'pool');
    await upload(p1, 'pool');
    await until(() => waves(p2).length > 0, 3000);
    const pool0 = lastWave(p2)?.pool, spawns1 = got(p1, MSG.SPAWN).length;
    p1.ws.send(encode(MSG.DOWN, {}));
    const t1 = Date.now();
    await until(() => lastWave(p2)?.pool === 5 && lastWave(p1)?.pool === 5, 3000);
    const afterOne = lastWave(p2), down1 = got(p2, MSG.DOWN).find(d => d.id === p1.first.id), rec1 = { respawnAt: pl('pool', p1).respawnAt, spectating: !!pl('pool', p1).spectating };
    room('pool').run._debugPool(0);
    const spawns2 = got(p2, MSG.SPAWN).length;
    p2.ws.send(encode(MSG.DOWN, {}));
    const t2 = Date.now();
    await until(() => got(p1, MSG.DOWN).some(d => d.id === p2.first.id), 3000);
    const down2 = got(p1, MSG.DOWN).find(d => d.id === p2.first.id);
    await until(() => (lastWave(p1)?.spectating ?? []).includes(pk(p2)), 3000);
    const benchedWave = lastWave(p1), rec2 = { respawnAt: pl('pool', p2).respawnAt, spectating: pl('pool', p2).spectating, alive: pl('pool', p2).alive };
    await until(() => got(p1, MSG.SPAWN).length > spawns1, 4000);               // the first pilot is back after its three seconds
    const backMs = Date.now() - t1, heldAfterBoth = room('pool').run.state;      // one on its way back, one benched, the pool empty: no loss
    await wait(Math.max(0, LIMITS.respawnMs + 700 - (Date.now() - t2)));        // … and the benched one is not, well past a respawn
    const noSpawn = got(p2, MSG.SPAWN).length === spawns2 && pl('pool', p2).alive === false && room('pool').run.state === 'wave';
    p2.ws.send(encode(MSG.DOWN, {}));                                           // a benched pilot's DOWN and READY are nothing
    p2.ws.send(encode(MSG.READY, {}));
    await barrier(p2);
    const quiet = room('pool').run.snapshot();
    sweep('pool');
    await until(() => got(p2, MSG.SPAWN).length > spawns2, 3000);               // the breather: the benched pilot flies again
    const brPool = waves(p2).find(m => m.state === 'breather'), rec3 = { spectating: pl('pool', p2).spectating, alive: pl('pool', p2).alive };
    check('coopPoolDown', pool0 === 6 && afterOne.pool === 5 && afterOne.livesUsed === 1 && afterOne.spectating.length === 0 && down1 && down1.spectate === undefined
        && rec1.spectating === false && Number.isFinite(rec1.respawnAt) && backMs >= LIMITS.respawnMs - 150 && backMs <= 4000
        && down2?.spectate === true && benchedWave.pool === 0 && benchedWave.spectating.join() === pk(p2) && rec2.respawnAt === Infinity && rec2.spectating === true && rec2.alive === false
        && heldAfterBoth === 'wave' && noSpawn && quiet.pool === 0 && quiet.livesUsed === 1 && quiet.ready.length === 0
        && brPool?.revive?.join() === pk(p2) && brPool.spectating.length === 0 && rec3.spectating === false && rec3.alive === true && LIMITS.respawnMs === 3000,
    { pool0, afterOne, down1, rec1, backMs, down2, benchedWave, rec2, heldAfterBoth, noSpawn, quiet, brPool, rec3 });

    // coopSpectateJoin (D-30): a third human joining during a wave gets the run in WELCOME and then its own DOWN with
    // spectate — no SPAWN — and watches; the pool grows by one, not three; the wing keeps its three allied bots until the
    // breather, when the newcomer flies and the weakest bot leaves. An allied bot's death never takes a life (D-21); and
    // leaving and joining again is worth no life
    const s1 = await join('SpecA', 'spec'), s2 = await join('SpecB', 'spec');
    await upload(s1, 'spec');
    await until(() => waves(s2).length > 0, 3000);
    const s3 = await join('SpecC', 'spec');
    await until(() => got(s3, MSG.DOWN).some(d => d.id === s3.first.id) && lastWave(s1)?.pool === 7, 3000);
    const ownDown = got(s3, MSG.DOWN).find(d => d.id === s3.first.id), seenDown = got(s1, MSG.DOWN).find(d => d.id === s3.first.id);
    const order = s3.inbox.filter(m => m.t === MSG.WELCOME || (m.t === MSG.DOWN && m.id === s3.first.id)).map(m => m.t).join();
    const specRec = { alive: pl('spec', s3).alive, spectating: pl('spec', s3).spectating, respawnAt: pl('spec', s3).respawnAt };
    const alliesDuring = team('spec', 0).length, poolJoin = room('spec').run.snapshot();
    room('spec').sim.downBot(team('spec', 0).find(b => b.alive).id, null);      // an allied bot goes down: the pool is the humans'
    await wait(150);
    const poolAfterAlly = room('spec').run.snapshot().pool;
    s3.ws.close();
    await until(() => room('spec').players.size === 2, 3000);
    const s4 = await join('SpecC', 'spec');                                     // the same pilot again: benched again, and no second life
    await until(() => got(s4, MSG.DOWN).some(d => d.id === s4.first.id), 3000);
    const poolRejoin = room('spec').run.snapshot(), spawnsSpec = got(s4, MSG.SPAWN).length, alliesRejoin = team('spec', 0).length;
    await wait(300);
    const stillDown = got(s4, MSG.SPAWN).length === spawnsSpec && pl('spec', s4).alive === false;
    sweep('spec');
    await until(() => got(s4, MSG.SPAWN).length > spawnsSpec && team('spec', 0).length === 2, 3000);
    const brSpec = waves(s4).find(m => m.state === 'breather'), flies = { alive: pl('spec', s4).alive, spectating: pl('spec', s4).spectating, late: !!pl('spec', s4).late };
    check('coopSpectateJoin', s3.first.t === MSG.WELCOME && s3.first.run?.state === 'wave' && s3.first.run.pool === 6 && order === 'welcome,down' && ownDown?.spectate === true && ownDown.by === null && seenDown?.spectate === true
        && specRec.alive === false && specRec.spectating === true && specRec.respawnAt === Infinity && got(s3, MSG.SPAWN).length === 0
        && alliesDuring === 3 && poolJoin.pool === 7 && poolJoin.spectating.join() === pk(s3) && poolJoin.livesUsed === 0 && poolAfterAlly === 7
        && poolRejoin.pool === 7 && poolRejoin.spectating.join() === pk(s4) && alliesRejoin === 3 && stillDown
        && brSpec?.revive?.join() === pk(s4) && flies.alive === true && flies.spectating === false && flies.late === false && team('spec', 0).length === 2 && room('spec').run.snapshot().pool === 8,
    { order, ownDown, specRec, alliesDuring, poolJoin, poolAfterAlly, poolRejoin: poolRejoin.pool, alliesRejoin, stillDown, brSpec, flies, allies: team('spec', 0).length });

    // coopReadySkip (D-24, T-04-20): in a breather READY from every living human starts the next wave at once — one alone
    // does not, READY twice is one READY, READY during a wave or from a pilot who is down is nothing. A death in the
    // breather takes no life (T-04-22)
    const r1 = await join('ReadyA', 'ready', { ts: 2 }), r2 = await join('ReadyB', 'ready');
    await upload(r1, 'ready');
    await until(() => waves(r2).length > 0, 3000);
    r1.ws.send(encode(MSG.READY, {}));                                          // during the wave: nothing
    await barrier(r1);
    const readyInWave = room('ready').run.snapshot().ready.length;
    sweep('ready');
    await until(() => [r1, r2].every(c => waves(c).some(m => m.state === 'breather')), 3000);
    const poolBr = room('ready').run.snapshot().pool;                           // 6 + 1: wave 1 without a loss
    r2.ws.send(encode(MSG.DOWN, {}));                                           // down in the breather
    await until(() => got(r1, MSG.DOWN).some(d => d.id === r2.first.id), 3000);
    const brDown = got(r1, MSG.DOWN).find(d => d.id === r2.first.id), brRec = { respawnAt: pl('ready', r2).respawnAt, spectating: !!pl('ready', r2).spectating }, poolBrDown = room('ready').run.snapshot();
    r2.ws.send(encode(MSG.READY, {}));                                          // … and a pilot who is down cannot ready
    await barrier(r2);
    const deadReady = room('ready').run.snapshot().ready.length;
    const wavesBefore = waves(r2).length;
    r1.ws.send(encode(MSG.READY, {}));
    await until(() => (lastWave(r2)?.ready ?? []).includes(pk(r1)), 3000);
    const oneReady = lastWave(r2), countOne = waves(r2).length;
    r1.ws.send(encode(MSG.READY, {}));                                          // the same pilot again: no news, no message
    await barrier(r1);
    await wait(300);                                                            // six ticks with one of two ready: the breather holds
    const held2 = { state: room('ready').run.state, msgs: waves(r2).length - countOne, w: room('ready').run.w };
    await revive(room('ready'), r2);
    r2.ws.send(encode(MSG.READY, {}));
    const tReady = Date.now();
    const skipped = await until(() => [r1, r2].every(c => waves(c).some(m => m.w === 2 && m.state === 'wave')), 1000);
    const skipMs = Date.now() - tReady, w2r = waves(r1).find(m => m.w === 2 && m.state === 'wave');
    check('coopReadySkip', MSG.READY === 'ready' && readyInWave === 0 && poolBr === 7 && brDown && brDown.spectate === undefined && Number.isFinite(brRec.respawnAt) && !brRec.spectating
        && poolBrDown.pool === 7 && poolBrDown.livesUsed === 0 && deadReady === 0 && oneReady.state === 'breather' && oneReady.ready.join() === pk(r1) && waves(r2).length > wavesBefore
        && held2.state === 'breather' && held2.msgs === 0 && held2.w === 1 && skipped && skipMs <= 1000 && w2r.ready.length === 0 && w2r.pool === 7,
    { readyInWave, poolBr, brDown, brRec, deadReady, oneReady, held2, skipped, skipMs });

    // coopLost (COOP-02): the pool at 0 and the last pilot down — the run is lost: the match ends as a run that was not
    // won, graded on what it cleared, with no win bonus; nobody stays on the bench through the results, and the next run
    // starts with a full pool. One pilot still flying is not a loss
    const l1 = await join('LostA', 'lost', { ts: 2 }), l2 = await join('LostB', 'lost');
    await upload(l1, 'lost');
    await until(() => waves(l2).length > 0, 3000);
    sweep('lost');                                                              // wave 1 cleared: 50 XP each
    await until(() => room('lost').run.state === 'breather' && [l1, l2].every(c => got(c, MSG.XP).length > 0), 3000);
    room('lost').run._debugNow(COOP.breatherMs);
    await until(() => room('lost').run.state === 'wave' && room('lost').run.w === 2, 3000);
    room('lost').run._debugPool(0);
    l1.ws.send(encode(MSG.DOWN, {}));
    await until(() => pl('lost', l1).spectating === true, 3000);
    await wait(200);                                                            // four ticks with one pilot still up: the run goes on
    const oneUp = { phase: room('lost').match.phase, state: room('lost').run.state };
    const spawnsL = [l1, l2].map(c => got(c, MSG.SPAWN).length);
    l2.ws.send(encode(MSG.DOWN, {}));
    await until(() => got(l1, MSG.MATCH).some(m => m.phase === 'end') && got(l2, MSG.MATCH).some(m => m.phase === 'end'), 3000);
    const lostEnd = got(l2, MSG.MATCH).find(m => m.phase === 'end'), lostWave = lastWave(l2);
    await until(() => [l1, l2].every((c, i) => got(c, MSG.SPAWN).length > spawnsL[i]), 3000); // … and both fly again under the results
    const freed = [l1, l2].map(c => ({ alive: pl('lost', c).alive, spectating: pl('lost', c).spectating }));
    expire(room('lost'));
    await until(() => room('lost').match.phase === 'live' && room('lost').run?.w === 1 && room('lost').run.state === 'wave', 3000);
    const nextRun = room('lost').run.snapshot();
    check('coopLost', oneUp.phase === 'live' && oneUp.state === 'wave' && lostEnd?.kind === 'run' && lostEnd.won === false && lostEnd.reason === 'lost' && lostEnd.winner === null && ['C', 'D'].includes(lostEnd.grade)
        && lostEnd.waves === 6 && lostEnd.cleared === 1 && lostEnd.bossCleared === false && lostEnd.livesUsed === 0
        && [l1, l2].every(c => lostEnd.xp?.[pk(c)]?.objectives === 50 && lostEnd.xp[pk(c)].win === 0 && lostEnd.xp[pk(c)].total === 50)
        && lostWave?.state === 'lost' && lostWave.pool === 0 && freed.every(f => f.alive === true && f.spectating === false)
        && nextRun.pool === 6 && nextRun.livesUsed === 0 && nextRun.spectating.length === 0 && room('lost').matchNo === 2,
    { oneUp, lostEnd, lostWave, freed, nextRun });


    // --- Plan 06: medkits in the breather, the ground objective (D-19, D-24) ------------------------------------------
    /** Put human `c` of room `key` at point `p`: the server's record right beside it, then a STATE there (a jump is never an accepted report). */
    const flyTo = async (key, c, p) => {
        Object.assign(pl(key, c), { p: [p[0] - 10, p[1], p[2]], at: Date.now(), strikes: 0 });
        c.ws.send(encode(MSG.STATE, { p, q: [0, 0, 0, 1], s: 0.5, hp: 40, mh: 100 }));
        await barrier(c);
    };

    // coopKitHeals (D-24, T-04-21): a cleared wave leaves one medkit for every pilot of the wing where its last enemy fell;
    // a human whose accepted pose is within COOP.kitRadius of one takes it — the room is told who, and that kit is gone —
    // and an allied bot that flies through one is repaired to its max HP on the server. No client message takes a kit, and
    // the kits left are gone when the next wave starts
    const k1 = await join('KitA', 'kits');
    await upload(k1, 'kits');
    await until(() => waves(k1).length > 0, 3000);
    const kitsBefore = lastWave(k1)?.kits?.length;
    sweep('kits');
    await until(() => waves(k1).some(m => m.state === 'breather'), 3000);
    const brKits = waves(k1).find(m => m.state === 'breather'), kitList = brKits?.kits ?? [];
    k1.ws.send(encode(MSG.WAVE, { kit: { id: kitList[0]?.id, by: pk(k1) } })); // a claim: there is no such message from a client
    k1.ws.send(encode('kit', { id: kitList[0]?.id }));
    await barrier(k1);
    const afterClaim = room('kits').run.snapshot().kits.length;
    await flyTo('kits', k1, [kitList[0].p[0] + 10, kitList[0].p[1], kitList[0].p[2]]);
    await until(() => waves(k1).some(m => m.kit), 3000);
    const humanKit = waves(k1).find(m => m.kit), allyBot = team('kits', 0).find(b => b.alive);
    allyBot.ace.hp = 7;
    allyBot.ace.group.position.set(kitList[1].p[0], kitList[1].p[1], kitList[1].p[2]);
    await until(() => waves(k1).filter(m => m.kit).length > 1, 3000);
    const botKit = waves(k1).filter(m => m.kit)[1], botHp = { hp: allyBot.ace.hp, max: allyBot.ace.maxHp };
    const kitsLeft = room('kits').run.snapshot().kits.length;
    room('kits').run._debugNow(COOP.breatherMs);
    await until(() => waves(k1).some(m => m.w === 2 && m.state === 'wave'), 3000);
    const w2Kits = waves(k1).find(m => m.w === 2 && m.state === 'wave');
    check('coopKitHeals', kitsBefore === 0 && kitList.length === 5 && kitList.every(k => typeof k.id === 'string' && k.p.length === 3 && k.p.every(Number.isFinite)) && afterClaim === 5
        && humanKit?.kit?.id === kitList[0].id && humanKit.kit.by === pk(k1) && humanKit.kits.length === 4 && !humanKit.kits.some(k => k.id === kitList[0].id)
        && botKit?.kit?.id === kitList[1].id && botKit.kit.by === allyBot.id && botHp.hp === botHp.max && botHp.max > 7 && kitsLeft <= 3 && w2Kits?.kits.length === 0,
    { kitsBefore, kitList, afterClaim, humanKit: humanKit?.kit, botKit: botKit?.kit, botHp, kitsLeft, w2: w2Kits?.kits });

    // coopObjectiveOnServer (D-19): in a room whose map has an enemy base, wave 3 is a ground wave — WAVE names the base's
    // units, all of the World Manifest's; a human's UNIT_HIT that takes one to 0 shows as one unit fewer in the next WAVE;
    // while the base stands it calls two more enemies every COOP.reinforceMs, and the wave is cleared only when the wing
    // and the base are both down (a lone-wolf room: no allied bots near the units)
    const UNITS = [[0, 0], [70, 30], [-50, 60], [30, -80]].map(([dx, dz], i) => ({ n: `g${i}`, kind: 'tank', p: [100 + dx, 30, -700 + dz], r: 8, hp: 100, xp: 40, hostile: true, bombOnly: false, protector: null }));
    const MB = manifest(SEED, 'coop', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], UNITS), HB = manifestHash(MB);
    const b1c = await join('BaseA', 'base', { lw: 1 });
    b1c.ws.send(encode(MSG.WORLD_HASH, { h: HB }));
    const upBase = await postWorld(http, 'coop:base', await nextToken(b1c, 0), JSON.stringify(MB));
    await until(() => !!room('base')?.run, 3000);
    for (let g = 0; g < 200 && room('base').run.w < 3; g++) { const run = room('base').run; if (run.state === 'wave') sweep('base'); else run._debugNow(COOP.breatherMs); await wait(60); }
    await until(() => waves(b1c).some(m => m.w === 3 && m.state === 'wave'), 3000);
    const g3 = waves(b1c).find(m => m.w === 3 && m.state === 'wave'), ids = new Set(UNITS.map(u => u.n));
    sweep('base');
    await wait(200);                                                            // four ticks with nobody of the wing's enemies left: the base stands, the wave is open
    const openWave = { state: room('base').run.state, alive: room('base').run.snapshot().alive };
    report(b1c);
    b1c.ws.send(encode(MSG.UNIT_HIT, { n: 'g0', dmg: 200, w: 'missile' }));
    await until(() => lastWave(b1c)?.objective?.left === 3, 3000);
    const oneDown = lastWave(b1c), enemiesBefore = team('base', 1).filter(b => b.alive).length;
    room('base').run._debugNow(COOP.reinforceMs);                               // the base calls for help
    await until(() => team('base', 1).filter(b => b.alive).length === enemiesBefore + COOP.reinforceCount, 3000);
    const helped = team('base', 1).filter(b => b.alive).length, helpWave = waves(b1c).find(m => m.reinforce);
    for (const n of ['g1', 'g2', 'g3']) b1c.ws.send(encode(MSG.UNIT_HIT, { n, dmg: 200, w: 'missile' }));
    await until(() => lastWave(b1c)?.objective?.left === 0, 3000);
    const baseDown = lastWave(b1c), heldByWing = room('base').run.state;        // the reinforcements still fly: not cleared yet
    sweep('base');
    await until(() => waves(b1c).some(m => m.w === 3 && m.state === 'breather'), 3000);
    check('coopObjectiveOnServer', upBase.status === 200 && g3?.kind === 'ground' && g3.objective?.total === 4 && g3.objective.left === 4 && g3.objective.ids.length === 4 && g3.objective.ids.every(n => ids.has(n))
        && openWave.state === 'wave' && openWave.alive === 0 && oneDown.objective.left === 3 && oneDown.kind === 'ground' && helped === enemiesBefore + 2 && helpWave?.reinforce === COOP.reinforceCount
        && baseDown.objective.left === 0 && heldByWing === 'wave' && waves(b1c).some(m => m.w === 3 && m.state === 'breather'),
    { up: upBase.status, g3: g3 && { kind: g3.kind, objective: g3.objective }, openWave, oneDown: oneDown?.objective, helped, enemiesBefore, baseDown: baseDown?.objective, heldByWing });


    // --- Plan 07: the boss wave (COOP-04, D-25, D-33) -------------------------------------------------------------------
    // The last wave is a Freaky boss the room's host flies on its own page; the server holds what the host reports, decides
    // the defeat and pays the XP. These checks play the host with BOSS messages shaped like plot.js's (bossMsg above)
    const bosses = c => got(c, MSG.BOSS), hosts = c => got(c, MSG.HOST), ends = c => got(c, MSG.MATCH).filter(m => m.phase === 'end');
    /** Two humans in a lone-wolf five-wave room (no allied bots: the escort is shot down by nobody), the world in. → [host, guest] */
    const bossRoom = async key => {
        const a = await join(`${key}A`, key, { wv: 5, lw: 1 }), b = await join(`${key}B`, key);
        await upload(a, key);
        await until(() => waves(b).length > 0, 3000);
        a.peers = [b];
        return [a, b];
    };
    /** The room's run jumps to its boss wave. → that WAVE as `c` got it */
    const toBoss = async (key, c) => { room(key).run._debugSkipTo(5); await until(() => waves(c).some(m => m.kind === 'boss'), 3000); return waves(c).find(m => m.kind === 'boss'); };

    // bossKindWhitelisted (T-04-24): a host's BOSS naming a kind outside the pool is dropped whole — nothing relayed, nothing
    // held; a pool kind is relayed and held. A report without finite hp and maxHp is dropped too, and so is a guest's
    const [bh, bg] = await bossRoom('boss');
    await say(bh, 'golem', 1850, 1850, [['spawn']]);
    await say(bh, 'kraken', NaN, 1550);
    await say(bh, 'kraken', 1500, 'lots');
    bg.ws.send(encode(MSG.BOSS, bossMsg('kraken', 1500, 1500))); await barrier(bg); await barrier(bh); // not the host
    const offPool = { relayed: bosses(bg).length, held: room('boss').boss, own: bosses(bh).length };
    await say(bh, 'kraken', 1500, 1500, [['spawn']]);
    const inPool = { relayed: bosses(bg).length, kind: room('boss').boss?.kind, s: bosses(bg)[0]?.s };
    // … and the pool is the run's: a PvP host's boss of any kind is relayed as before, its xp with it (that page shares the reward)
    const ph = await client({ mode: 'pvp', room: 'golem', name: 'PvpHost', seed: SEED }, url), pg = await client({ mode: 'pvp', room: 'golem', name: 'PvpGuest', seed: SEED }, url);
    open.push(ph, pg); ph.peers = [pg];
    await say(ph, 'golem', 1850, 1850, [['spawn']]);
    await say(ph, 'golem', 2000, 1850);
    const pvp = { n: bosses(pg).length, s: bosses(pg).at(-1)?.s, held: wsrv.debugRoom('pvp:golem').boss?.hp };
    check('bossKindWhitelisted', BOSS_KINDS.join() === 'kaiju,kraken,serpent,zombot,phoenix' && offPool.relayed === 0 && offPool.held === null && offPool.own === 0
        && inPool.relayed === 1 && inPool.kind === 'kraken' && inPool.s?.kind === 'kraken' && inPool.s.hp === 1500 && inPool.s.maxHp === 1500 && !('xp' in inPool.s) && bosses(bg)[0].ev.join() === 'spawn'
        && pvp.n === 2 && pvp.s?.kind === 'golem' && pvp.s.hp === 1850 && pvp.s.xp === 99999 && pvp.held === 1850,
    { offPool, inPool, pvp });

    // bossHpMonotone (T-04-24, the boundary edge): the held hp never rises — 1500 → 900 → 1200 is held and relayed as 900 —
    // and is rounded and kept within 0 … maxHp, the maxHp of the first report; a phoenix alone may rise, once, with its
    // 'reborn': 1350 → 400 → 675, and a second 'reborn' is clamped like any other report
    await say(bh, 'kraken', 900.4, 1500);
    await say(bh, 'kraken', 1200, 1500);
    const mono = { held: room('boss').boss.hp, relayed: bosses(bg).at(-1).s.hp };
    await say(bh, 'kraken', 1200, 9e9);                                         // a larger maxHp later changes nothing
    await say(bh, 'kraken', -50, 1500);
    const floor = { held: room('boss').boss.hp, maxHp: room('boss').boss.maxHp, relayed: bosses(bg).at(-1).s.hp, relayedMax: bosses(bg).at(-2).s.maxHp };
    await say(bh, 'phoenix', 1350, 1350);                                       // another boss: a fresh record
    await say(bh, 'phoenix', 400, 1350);
    await say(bh, 'phoenix', 675, 1350, [['reborn']]);
    const reborn = { held: room('boss').boss.hp, relayed: bosses(bg).at(-1).s.hp, ev: bosses(bg).at(-1).ev.join() };
    await say(bh, 'phoenix', 1000, 1350, [['reborn']]);
    const again = { held: room('boss').boss.hp, relayed: bosses(bg).at(-1).s.hp };
    await say(bh, 'phoenix', 9e9, 9e9);
    const capped = room('boss').boss.hp;
    await say(bh, null, 0, 0, [['escape']]);                                    // outside the boss wave a boss that is gone is gone: relayed, nothing held
    const gone7 = { held: room('boss').boss, s: bosses(bg).at(-1).s, ev: bosses(bg).at(-1).ev.join() };
    check('bossHpMonotone', mono.held === 900 && mono.relayed === 900 && floor.held === 0 && floor.maxHp === 1500 && floor.relayed === 0 && floor.relayedMax === 1500
        && reborn.held === 675 && reborn.relayed === 675 && reborn.ev === 'reborn' && again.held === 675 && again.relayed === 675 && capped === 675 && BOSS_RULES.hpMax === 100000
        && gone7.held === null && gone7.s === null && gone7.ev === 'escape', { mono, floor, reborn, again, capped, gone7 });

    // bossHitBudget (T-04-25): a guest's hits on the boss reach the host at 300 a message at most and, per shooter, the
    // bot-hit budget a second — twenty of 300 in one burst are thirteen at the host, the last one cut to what was left;
    // a second later the budget is whole again
    const hits0 = got(bh, MSG.BOSS_HIT).length;
    for (let i = 0; i < 20; i++) bg.ws.send(encode(MSG.BOSS_HIT, { dmg: 9999, w: 'missile' }));
    await barrier(bg); await barrier(bh);
    const burst = got(bh, MSG.BOSS_HIT).slice(hits0).map(m => m.dmg), burstSum = burst.reduce((a, b) => a + b, 0);
    await wait(1050);
    bg.ws.send(encode(MSG.BOSS_HIT, { dmg: 120, w: 'bullet' }));
    await barrier(bg); await barrier(bh);
    const later = got(bh, MSG.BOSS_HIT).slice(hits0 + burst.length).map(m => m.dmg);
    check('bossHitBudget', burst.length === Math.ceil(BOT_HIT_BUDGET_PER_S / 300) && burst.length === 13 && burst.every(d => d > 0 && d <= 300) && Math.abs(burstSum - BOT_HIT_BUDGET_PER_S) < 0.01
        && later.join() === '120' && got(bg, MSG.BOSS_HIT).length === 0, { burst, burstSum, budget: BOT_HIT_BUDGET_PER_S, later });

    // bossWaveIsLast (COOP-04, the precision edge): the last wave is the boss — WAVE names a kind of the pool, the HP factor
    // 1 + 0.5 for every human beyond the first and the escort wing, min(4, 1 + humans) average pilots, who are the wave's
    // only enemies in the sim: three for two humans, two for one (the solo room above). A boss record from before is not this boss's
    await say(bh, 'kraken', 700, 1500);                                         // a stray record, from before the boss wave
    const bw = await toBoss('boss', bg), escort = team('boss', 1), rosterB = got(bg, MSG.BOT_ROSTER).at(-1)?.bots ?? [];
    const K = bw?.boss, bossRun = { kind: room('boss').run.kind, bossKind: room('boss').run.bossKind, hpMul: room('boss').run.hpMul, held: room('boss').boss };
    check('bossWaveIsLast', bw?.w === 5 && bw.of === 5 && bw.state === 'wave' && BOSS_KINDS.includes(K) && bw.hpMul === 1.5 && bw.escort === 3 && bw.alive + bw.queued === 3
        && JSON.stringify(bw.tiers) === '{"hard":0,"medium":3,"easy":0}' && escort.length === 3 && escort.every(b => b.tierName === 'medium' && b.alive) && rosterB.filter(b => b.team === 1).length === 3
        && bossRun.kind === 'boss' && bossRun.bossKind === K && bossRun.hpMul === 1.5 && bossRun.held === null && BOSS_RULES.escortMax === 4 && BOSS_RULES.hpMulPerHuman === 0.5
        && soloBoss?.kind === 'boss' && BOSS_KINDS.includes(soloBoss.boss) && soloBoss.hpMul === 1 && soloBoss.escort === 2 && soloEscort === 'medium,medium' && waves(bh).filter(m => m.kind === 'boss').length >= 1
        && lateWon.first.run?.kind === 'boss' && lateWon.first.run.boss === soloBoss.boss,
    { bw, escort: escort.map(b => b.tierName), bossRun, soloBoss, soloEscort });

    // bossDefeatNeedsLowHp (the boundary edge, T-04-24): in the boss wave only the run's own boss counts, and its defeat
    // only when the hp the server held was at most 40 % of maxHp within the last 5 s. At 50 % a 'defeat' is refused — not
    // relayed, no end, and the host is told to bring the boss back at the held hp; at exactly 40 %, but more than 5 s ago,
    // too; at exactly 40 % just now it ends the match as a won run, bossCleared, and the server pays its own 300 to every
    // human — the host's s.xp is nothing. A defeat that arrives with the low hp in the same message is judged by what was held before it
    const other = BOSS_KINDS.find(k => k !== K), M7 = 2000, xp7 = [bh, bg].map(c => got(c, MSG.XP).length), n7 = bosses(bg).length;
    await say(bh, other, 100, M7, [['defeat']]);                                // a pool boss, but not this run's: dropped whole
    const wrongKind = { relayed: bosses(bg).length - n7, held: room('boss').boss, state: room('boss').run.state };
    await say(bh, K, M7, M7);
    await say(bh, K, 1000, M7, [['enrage'], ['defeat']]);                       // 50 %: the defeat is not relayed, the rest is
    const half = { ev: bosses(bg).at(-1).ev.join(), hp: bosses(bg).at(-1).s.hp, state: room('boss').run.state, ends: ends(bg).length };
    const orders0 = hosts(bh).length, n8 = bosses(bg).length;
    await say(bh, null, 0, 0, [['defeat']]);                                    // … and with its boss gone: dropped, and the host is to bring it back
    const refused = { relayed: bosses(bg).length - n8, order: hosts(bh).slice(orders0), toGuest: hosts(bg).length, state: room('boss').run.state, held: room('boss').boss.hp };
    await say(bh, K, 200, M7, [['defeat']]);                                    // the low hp and the defeat in one message: what was held before decides
    const sameMsg = { state: room('boss').run.state, held: room('boss').boss.hp, ev: bosses(bg).at(-1).ev.join() };
    room('boss').boss.hp = 1000; room('boss').boss.lowAt = -Infinity;           // back to 50 % for the boundary itself
    await say(bh, K, 0.4 * M7, M7);                                             // exactly 40 %
    const atLine = { hp: room('boss').boss.hp, low: Number.isFinite(room('boss').boss.lowAt) };
    room('boss').boss.lowAt = performance.now() - BOSS_RULES.defeatWindowMs - 1; // … but more than five seconds ago
    await say(bh, null, 0, 0, [['defeat']]);
    const stale = { state: room('boss').run.state, ends: ends(bg).length };
    await say(bh, K, 0.4 * M7, M7);                                             // low again, now
    const escortsUp = team('boss', 1).filter(b => b.alive).map(b => b.id), downs0 = got(bg, MSG.BOT_DOWN).length, wavesAtEnd = [bh, bg].map(c => waves(c).length);
    await say(bh, null, 0, 0, [['defeat']]);
    await until(() => ends(bh).length > 0 && ends(bg).length > 0, 3000);
    const won7 = ends(bg)[0], paid7 = [bh, bg].map((c, i) => got(c, MSG.XP).slice(xp7[i])), last7 = bosses(bg).at(-1);
    check('bossDefeatNeedsLowHp', wrongKind.relayed === 0 && wrongKind.held === null && wrongKind.state === 'wave'
        && half.ev === 'enrage' && half.hp === 1000 && half.state === 'wave' && half.ends === 0
        && refused.relayed === 0 && refused.state === 'wave' && refused.held === 1000 && refused.toGuest === 0 && refused.order.length === 1 && refused.order[0].hostId === bh.first.id
        && JSON.stringify(refused.order[0].boss) === JSON.stringify({ kind: K, hp: 1000, maxHp: M7 })
        && sameMsg.state === 'wave' && sameMsg.held === 200 && sameMsg.ev === ''
        && atLine.hp === 800 && atLine.low && stale.state === 'wave' && stale.ends === 0
        && won7?.kind === 'run' && won7.won === true && won7.bossCleared === true && won7.reason === 'won' && won7.winner === null
        && paid7.every(list => list.length === 1 && list[0].xp === COOP_XP.boss && list[0].xp === 300 && list[0].src === 'objective')
        && [bh, bg].every(c => won7.xp?.[pk(c)]?.objectives === 300 && won7.xp[pk(c)].win === 300)
        && last7.s === null && last7.ev.join() === 'defeat' && BOSS_RULES.defeatHpFrac === 0.4 && BOSS_RULES.defeatWindowMs === 5000,
    { wrongKind, half, refused, sameMsg, atLine, stale, won7, paid7, last7 });

    // bossEscortOptional (OQ 12, T-04-44): the escort never ends the boss wave — with all of it down the solo room's wave was
    // still flying — and it is not needed for the win: here the defeat was accepted with the whole escort in the air; the
    // run is won, the escorts leave the sim and the room is told so for each, and no WAVE follows the end's
    await wait(250);
    const goneEscort = got(bg, MSG.BOT_DOWN).slice(downs0).filter(d => d.gone).map(d => d.bot), wavesAfter = [bh, bg].map(c => waves(c).length);
    const lastWaves = [bh, bg].map(c => { const i = c.inbox.findLastIndex(m => m.t === MSG.WAVE), j = c.inbox.findIndex(m => m.t === MSG.MATCH && m.phase === 'end'); return { state: c.inbox[i].state, before: i < j }; });
    check('bossEscortOptional', escortDown.state === 'wave' && escortDown.w === 5 && escortDown.alive === 0 && escortDown.phase === 'live' && escortDown.left === 0
        && escortsUp.length === 3 && room('boss').run.state === 'won' && team('boss', 1).length === 0 && escortsUp.every(id => goneEscort.includes(id))
        && wavesAfter.every((n, i) => n === wavesAtEnd[i] + 1) && lastWaves.every(l => l.state === 'won' && l.before) && room('boss').boss === null,
    { escortDown, escortsUp, goneEscort, wavesAtEnd, wavesAfter, lastWaves, held: room('boss').boss });

    // bossHandoverCarriesHp (D-25): the host leaves during the boss wave — the next player is the host, and its HOST carries
    // the boss as the server holds it; the record stays, and the new host's reports carry on from it (a higher hp is still
    // clamped) to an accepted defeat. Outside a boss wave HOST carries no boss
    const [hh, hg] = await bossRoom('hand');
    const hw = await toBoss('hand', hg), HK = hw.boss;
    await say(hh, HK, 1750, 1750);
    await say(hh, HK, 777, 1750);
    hh.ws.close();
    await until(() => hosts(hg).length > 0, 3000);
    const hand = hosts(hg)[0], kept = { ...room('hand').boss };
    room('hand').boss.reborn = true;                                            // a phoenix that has risen: whoever brings it back is told (it does not rise twice)
    const lateHost = await join('handC', 'hand');
    room('hand').boss.reborn = false;
    hg.peers = [lateHost];
    await say(hg, HK, 1750, 1750);                                              // the new host's boss, were it spawned whole: the server still holds 777
    const resumed = { held: room('hand').boss.hp, relayed: bosses(lateHost).at(-1)?.s.hp, welcome: lateHost.first.boss, hostId: lateHost.first.hostId };
    await say(hg, HK, 500, 1750);
    await say(hg, null, 0, 0, [['defeat']]);
    await until(() => ends(hg).length > 0, 3000);
    const handEnd = ends(hg)[0];
    check('bossHandoverCarriesHp', hand?.hostId === hg.first.id && JSON.stringify(hand.boss) === JSON.stringify({ kind: HK, hp: 777, maxHp: 1750 }) && kept.hp === 777 && kept.kind === HK
        && resumed.held === 777 && resumed.relayed === 777 && JSON.stringify(resumed.welcome) === JSON.stringify({ kind: HK, hp: 777, maxHp: 1750, reborn: true }) && resumed.hostId === hg.first.id
        && handEnd?.won === true && handEnd.bossCleared === true && hosts(g)[0]?.hostId === g.first.id && !('boss' in hosts(g)[0]) && c1.first.boss === undefined,
    { hand, kept, resumed, handEnd: handEnd && { won: handEnd.won, bossCleared: handEnd.bossCleared }, plain: hosts(g)[0] });

    // bossRecordResets: the record does not outlive its run — the end clears it, and whatever a host reports under the
    // results is gone with the next warmup
    const afterEnd = room('hand').boss;
    await say(hg, 'kraken', 1200, 1550);
    const underResults = room('hand').boss?.kind;
    expire(room('hand'));
    await until(() => room('hand').match.phase === 'live' && room('hand').run?.w === 1, 3000);
    check('bossRecordResets', afterEnd === null && underResults === 'kraken' && room('hand').boss === null && room('hand').run.kind === 'wing' && room('hand').run.bossKind === null,
        { afterEnd, underResults, held: room('hand').boss, kind: room('hand').run.kind });


    // --- Plan 08: the vote after a lost run (D-26, T-04-28) --------------------------------------------------------------
    // Under a lost run's results every human may vote: restart from wave 1, or retry the lost wave. More than half of the
    // humans present when the results end for the retry → the next run starts at that wave with a fresh pool, the waves
    // before it counted as cleared and its grade capped at B; anything else → a fresh run from wave 1
    const votes = c => waves(c).filter(m => m.vote), lastVote = c => votes(c).at(-1)?.vote;
    const vote = async (c, v) => { c.ws.send(encode(MSG.VOTE, { v })); await barrier(c); };
    const tallyIs = (t, restart, retry, humans) => !!t && t.restart === restart && t.retry === retry && t.humans === humans;
    /** The room's run driven to wave n: every wave before it swept, every breather skipped. → whether it got there */
    const driveTo = async (key, n) => {
        const there = () => room(key).run?.w === n && room(key).run.state === 'wave';
        for (let g = 0; g < 300 && !there(); g++) { const run = room(key).run; if (run?.state === 'wave') sweep(key); else run?._debugNow(COOP.breatherMs); await wait(60); }
        return there();
    };
    /** The run is lost: the pool emptied and every human down. Its results are then held open (the match clock set back). → the MATCH end as cs[0] got it */
    const lose = async (key, ...cs) => {
        const n = ends(cs[0]).length;
        room(key).run._debugPool(0);
        for (const c of cs) c.ws.send(encode(MSG.DOWN, {}));
        await until(() => cs.every(c => ends(c).length > n), 3000);
        room(key).match.ms = -600000;
        return ends(cs[0]).at(-1);
    };
    /** The results run out; resolves once the next run flies and `c` has its first wave. → that WAVE */
    const nextRunOf = async (key, c) => {
        const n = waves(c).length;
        expire(room(key));
        await until(() => room(key).match.phase === 'live' && room(key).run?.state === 'wave' && waves(c).length > n && waves(c).at(-1).state === 'wave', 3000);
        return waves(c).at(-1);
    };

    // runVoteRetry (D-26): a run lost at wave 3 of 5 by two humans, both vote retry — everyone sees the tally in WAVE (state
    // 'lost'); when the results run out the room is told (MATCH retry: 3) and the next run starts at wave 3 with a full
    // pool, retried. Driven to its end without a lost life it is a B: the cap, and nothing else, keeps it from an S
    const [va, vb] = await bossRoom('vote');
    const at3 = await driveTo('vote', 3), lost3 = await lose('vote', va, vb);
    await vote(va, 'retry');
    await until(() => tallyIs(lastVote(vb), 0, 1, 2), 3000);
    const oneVote = { ...lastVote(vb) };
    await vote(vb, 'retry');
    await until(() => [va, vb].every(c => tallyIs(lastVote(c), 0, 2, 2)), 3000);
    const twoVotes = [va, vb].map(c => ({ ...votes(c).at(-1).vote, state: votes(c).at(-1).state, w: votes(c).at(-1).w }));
    const heldVote = { votes: room('vote').votes.size, next: room('vote').nextRun ?? null, phase: room('vote').match.phase };
    const phases3 = got(va, MSG.MATCH).length, xp3 = got(va, MSG.XP).length;
    const retryWave = await nextRunOf('vote', va);
    const retryRun = { ...room('vote').run.snapshot(), res: room('vote').run.result(), next: room('vote').nextRun ?? null, votes: room('vote').votes.size, held: room('vote').boss };
    const retryPhases = got(va, MSG.MATCH).slice(phases3).map(m => `${m.phase}${m.retry ?? ''}`).join();
    const at5 = await driveTo('vote', 5), vBoss = waves(va).findLast(m => m.kind === 'boss');
    await say(va, vBoss?.boss, 1750, 1750);
    await say(va, vBoss?.boss, 600, 1750);
    await say(va, null, 0, 0, [['defeat']]);
    await until(() => ends(va).length > 1 && ends(vb).length > 1, 3000);
    const retryEnd = ends(vb).at(-1), retryXp = got(va, MSG.XP).slice(xp3).filter(m => m.src === 'objective').map(m => m.xp);
    const uncapped = gradeRun({ waves: 5, cleared: retryEnd?.cleared, bossCleared: true, livesUsed: 0, elapsedMs: retryEnd?.ms, retried: false }).grade;
    const msgsWon = votes(va).length;
    await vote(va, 'retry');                                                    // under a won run's results there is nothing to vote on
    const afterWon = { votes: room('vote').votes.size, msgs: votes(va).length - msgsWon, phase: room('vote').match.phase };
    check('runVoteRetry', MSG.VOTE === 'vote' && VOTE_OPTIONS.join() === 'restart,retry' && at3 && lost3?.reason === 'lost' && lost3.won === false && lost3.lostWave === 3 && lost3.cleared === 2 && lost3.retried === false
        && tallyIs(oneVote, 0, 1, 2) && twoVotes.every(t => tallyIs(t, 0, 2, 2) && t.state === 'lost' && t.w === 3) && heldVote.votes === 2 && heldVote.next === null && heldVote.phase === 'end'
        && retryPhases === 'warmup3,live3' && retryWave?.w === 3 && retryWave.of === 5 && retryWave.retried === true && retryWave.pool === 8 && retryWave.livesUsed === 0 && retryWave.alive + retryWave.queued === wing(3, 2, 5).total
        && retryRun.res.retried === true && retryRun.res.cleared === 2 && retryRun.res.lostWave === null && retryRun.next === null && retryRun.votes === 0 && retryRun.held === null
        && at5 && retryEnd?.won === true && retryEnd.grade === 'B' && uncapped === 'S' && retryEnd.livesUsed === 0 && retryEnd.retried === true && retryEnd.cleared === 4 && retryEnd.bossCleared === true && retryEnd.lostWave === null
        && retryXp.join() === `150,200,${COOP_XP.boss}` && afterWon.votes === 0 && afterWon.msgs === 0 && afterWon.phase === 'end',
    { at3, lost3: lost3 && { reason: lost3.reason, lostWave: lost3.lostWave, cleared: lost3.cleared }, oneVote, twoVotes, heldVote, retryPhases, retryWave, retryRun: { res: retryRun.res, next: retryRun.next, votes: retryRun.votes },
        at5, retryEnd: retryEnd && { won: retryEnd.won, grade: retryEnd.grade, cleared: retryEnd.cleared, livesUsed: retryEnd.livesUsed, retried: retryEnd.retried, ms: retryEnd.ms }, uncapped, retryXp, afterWon });

    // runVoteRestartDefault (D-26): a lost run nobody votes on, and one with one vote each way (no majority: a retry needs
    // more than half), both go on to a fresh run from wave 1 — not retried, the room told nothing about a retry
    const [vc, vd] = await bossRoom('vote2');
    const at2 = await driveTo('vote2', 2), lost2 = await lose('vote2', vc, vd);
    const phases2 = got(vc, MSG.MATCH).length;
    const silentWave = await nextRunOf('vote2', vc), silentRes = room('vote2').run.result(), silentPhases = got(vc, MSG.MATCH).slice(phases2).map(m => `${m.phase}${m.retry ?? ''}`).join();
    const again2 = await driveTo('vote2', 2), lostAgain = await lose('vote2', vc, vd);
    await vote(vc, 'retry');
    await vote(vd, 'restart');
    await until(() => [vc, vd].every(c => tallyIs(lastVote(c), 1, 1, 2)), 3000);
    const split = { ...lastVote(vd) };
    const splitWave = await nextRunOf('vote2', vd), splitRes = room('vote2').run.result();
    check('runVoteRestartDefault', at2 && lost2?.lostWave === 2 && votes(vc).length >= 2 && silentWave?.w === 1 && silentWave.retried === undefined && silentWave.pool === 8 && silentRes.retried === false && silentRes.cleared === 0
        && silentPhases === 'warmup,live' && again2 && lostAgain?.lostWave === 2 && tallyIs(split, 1, 1, 2) && splitWave?.w === 1 && splitWave.retried === undefined && splitRes.retried === false && room('vote2').nextRun === null,
    { at2, lostWave: lost2?.lostWave, silentWave, silentRes, silentPhases, again2, split, splitWave, splitRes });

    // voteOnlyInLostResults (T-04-28): a VOTE counts only under the results of a run that was lost in a wave there is a point
    // in retrying — not during a live run, not after a run lost at wave 1 or on the room's time limit, not after a won run
    // (above); `v` must be one of the two words; a pilot has one vote, its last; a leaver's vote goes with it and the tally
    // is over the humans present — who are told whenever it changes, a newcomer too. A room that empties forgets the retry
    const [ve, vf] = await bossRoom('vote3');
    await vote(ve, 'retry');                                                    // during the live run
    const inLive = { votes: room('vote3').votes.size, msgs: votes(ve).length };
    const lost1 = await lose('vote3', ve, vf);                                  // lost at wave 1: a retry would be the same run with a capped grade
    await vote(ve, 'retry');
    const atOne = { votes: room('vote3').votes.size, msgs: votes(ve).length, lostWave: lost1?.lostWave };
    await nextRunOf('vote3', ve);
    const at2b = await driveTo('vote3', 2), lostB = await lose('vote3', ve, vf);
    for (const v of ['cheat', 5, null, ['retry'], { v: 'retry' }, '__proto__', 'RETRY']) ve.ws.send(encode(MSG.VOTE, { v }));
    ve.ws.send(encode(MSG.VOTE, {}));
    await barrier(ve);
    const junk = { votes: room('vote3').votes.size, msgs: votes(ve).length };
    await vote(ve, 'retry');
    await until(() => tallyIs(lastVote(vf), 0, 1, 2), 3000);
    await vote(ve, 'restart');                                                  // the same pilot again: its vote is replaced, not added
    await until(() => tallyIs(lastVote(vf), 1, 0, 2), 3000);
    const replaced = { ...lastVote(vf) }, msgsOnce = votes(vf).length;
    await vote(ve, 'restart');                                                  // … and the same word again is no news
    await barrier(vf);
    const sameAgain = votes(vf).length - msgsOnce;
    await vote(vf, 'retry');
    await until(() => tallyIs(lastVote(ve), 1, 1, 2), 3000);
    const bothIn = { ...lastVote(ve) };
    vf.ws.close();                                                              // the retry voter leaves: its vote goes with it
    await until(() => tallyIs(lastVote(ve), 1, 0, 1), 3000);
    const afterLeave = { ...lastVote(ve), kept: [...room('vote3').votes.keys()].join() === String(ve.first.id) };
    const vg = await join('vote3C', 'vote3');                                   // a newcomer under the results: it sees the end and the tally, and may vote
    await until(() => tallyIs(lastVote(vg), 1, 0, 2), 3000);
    const newcomer = { phase: vg.first.match?.phase, lostWave: vg.first.match?.lostWave, tally: { ...lastVote(vg) } };
    await vote(ve, 'retry');                                                    // one of two: not more than half …
    await until(() => tallyIs(lastVote(vg), 0, 1, 2), 3000);
    vg.ws.close();                                                              // … one of one is
    await until(() => tallyIs(lastVote(ve), 0, 1, 1), 3000);
    const alone = { ...lastVote(ve) };
    const majorityWave = await nextRunOf('vote3', ve);
    // A time-limit loss names no wave to retry
    const vt = await join('VoteT', 'votet', { tl: 1, lw: 1 });
    await upload(vt, 'votet');
    expire(room('votet'));
    await until(() => ends(vt).length > 0, 3000);
    room('votet').match.ms = -600000;
    await vote(vt, 'retry');
    const onTime = { reason: ends(vt)[0]?.reason, lostWave: ends(vt)[0]?.lostWave, votes: room('votet').votes.size, msgs: votes(vt).length };
    room('votet').nextRun = { startWave: 3, retried: true };                   // a retry decided, and then everyone leaves: the next wing starts afresh
    vt.ws.close();
    await until(() => room('votet')?.players.size === 0, 3000);
    const emptied = room('votet')?.nextRun ?? null;
    check('voteOnlyInLostResults', inLive.votes === 0 && inLive.msgs === 0 && atOne.lostWave === 1 && atOne.votes === 0 && atOne.msgs === 0 && at2b && lostB?.lostWave === 2
        && junk.votes === 0 && junk.msgs === 0 && tallyIs(replaced, 1, 0, 2) && sameAgain === 0 && tallyIs(bothIn, 1, 1, 2) && tallyIs(afterLeave, 1, 0, 1) && afterLeave.kept
        && newcomer.phase === 'end' && newcomer.lostWave === 2 && tallyIs(newcomer.tally, 1, 0, 2) && tallyIs(alone, 0, 1, 1) && majorityWave?.w === 2 && majorityWave.retried === true
        && onTime.reason === 'time' && onTime.lostWave === null && onTime.votes === 0 && onTime.msgs === 0 && emptied === null,
    { inLive, atOne, at2b, lostWave: lostB?.lostWave, junk, replaced, sameAgain, bothIn, afterLeave, newcomer, alone, majorityWave, onTime, emptied });

    for (const c of open) c.ws.close();
    third.ws.close();
    await wsrv.close();
}

// coopWarmupWaitsForSim (R8, OQ 11): a co-op room's warmup waits for its sim like any objective room's — no World Manifest,
// no clock, so a late upload never starts a run with no bots; once the manifest is in, the warmup runs and the run starts
{
    const hsrv = await startMpServer({ port: 0, log: () => {}, match: { warmupMs: 300, timeLimitMs: 0, resultsMs: 5000 } }), url = `ws://127.0.0.1:${hsrv.port}`, http = `http://127.0.0.1:${hsrv.port}`;
    const SEED = 5252, room = () => hsrv.debugRoom('coop:held');
    const M = manifest(SEED, 'coop', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], []);
    const h = await client({ mode: 'coop', room: 'held', name: 'Holder', seed: SEED }, url);
    await wait(1200);                                                          // four warmups' worth of ticks
    const held = { phase: room().match.phase, ms: room().match.ms, sim: !!room().sim, run: !!room().run, left: h.first.match?.left, waves: got(h, MSG.WAVE).length };
    h.ws.send(encode(MSG.WORLD_HASH, { h: manifestHash(M) }));
    const up = await postWorld(http, 'coop:held', await nextToken(h, 0), JSON.stringify(M));
    const t0 = Date.now();
    await until(() => got(h, MSG.MATCH).some(m => m.phase === 'live') && got(h, MSG.WAVE).length > 0, 1000);
    const liveMs = Date.now() - t0, resync = got(h, MSG.MATCH).find(m => m.phase === 'warmup'), order = h.inbox.filter(m => m.t === MSG.WAVE || (m.t === MSG.MATCH && m.phase === 'live')).map(m => m.t).join();
    check('coopWarmupWaitsForSim', held.phase === 'warmup' && held.ms === 0 && !held.sim && !held.run && held.left === 300 && held.waves === 0 && up.status === 200
        && liveMs <= 1000 && resync?.left === 300 && !!room().sim && room().run?.w === 1 && room().run.state === 'wave' && order.startsWith('match,wave') && got(h, MSG.WAVE)[0].w === 1,
    { held, up: up.status, liveMs, resync, order });
    h.ws.close();
    await hsrv.close();
}

// The rotation room (MATCH-05, D-34 … D-38, plan 09): one room, a current mode, steps that switch when a match's results end.
// Room 'r1' is created with three short steps (one kill, one capture, a five-wave run) and driven round the whole cycle:
// every human keeps its slot, Red and Blue carry over, the co-op step merges them into the Wing and the next team step
// gives them back, and each step's sim is built from that step's own mode row after its rules, teams and flags are set.
// Room 'r2' starts with a co-op step: its pilots get Red and Blue at their first team step, a joiner goes to the smaller
// team, and nobody votes on a lost run. The default room 'lobby' expires like any room and comes back fresh at step 1.
// The tests end each step themselves and let its results run out with expire(); the World Manifest is the same for a
// room's whole session (mode 'rotation')
{
    const rsrv = await startMpServer({ port: 0, log: () => {}, emptyRoomTtlMs: 300, match: { warmupMs: 0, resultsMs: 300, timeLimitMs: 0 } });
    const url = `ws://127.0.0.1:${rsrv.port}`, http = `http://127.0.0.1:${rsrv.port}`, SEED = 6161, A = ARENAS.islands;
    const ROT = 'tdm.1.0.5.10,ctf.1.0.5.10,coop.5.0.0.5.5';
    const M = manifest(SEED, 'rotation', [field(-150, -150, 26, 26, (i, j) => 20 + i * 0.1 + j * 0.05)], []), H = manifestHash(M);
    const room = (key = 'r1') => rsrv.debugRoom(`rotation:${key}`);
    const hello = (name, key, extra = {}) => ({ mode: 'rotation', room: key, name, seed: SEED, ...extra });
    const open = [];
    const join = async (...args) => { const c = await client(hello(...args), url); open.push(c); return c; };
    const modes = c => got(c, MSG.MODE), ends = c => got(c, MSG.MATCH).filter(m => m.phase === 'end'), waves = c => got(c, MSG.WAVE);
    const pl = (c, key) => room(key).players.get(c.first.id), pk = c => `p${c.first.id}`;
    const teamBots = (t, key) => [...room(key).sim.bots.values()].filter(b => b.team === t);
    const botIds = key => [...room(key).sim.bots.keys()], goneIds = c => new Set(got(c, MSG.BOT_DOWN).filter(d => d.gone).map(d => d.bot));
    const teamsOf = (key, ...cs) => cs.map(c => pl(c, key).team).join(), slotsOf = (key, ...cs) => cs.map(c => pl(c, key).slot).join();
    const rowOf = async key => (await (await fetch(`${http}/rooms`)).json()).rooms.find(r => `${r.mode}:${r.room}` === key);
    const upload = async (c, key) => { c.ws.send(encode(MSG.WORLD_HASH, { h: H })); const up = await postWorld(http, `rotation:${key}`, await nextToken(c, 0), JSON.stringify(M)); await until(() => !!room(key)?.sim, 3000); return up.status; };
    /** The room's match is over (the test ended it, or its bots did): its results run out. → the MODE that follows, as `c` got it. `n`: how many MODEs `c` had before the match was ended */
    const nextStep = async (c, key, n) => {
        await until(() => modes(c).length > n || room(key).match.phase === 'end', 3000);
        if (modes(c).length <= n) expire(room(key));
        await until(() => modes(c).length > n, 3000);
        await barrier(c);
        return modes(c)[n];
    };
    /** What `c` was sent from its n-th MODE on, as message types: the order a page handles a switch in. */
    const after = (c, n) => { const i = c.inbox.indexOf(modes(c)[n]); return i < 0 ? [] : c.inbox.slice(i).map(m => (m.t === MSG.MATCH ? `match:${m.phase}` : m.t)).filter(t => t !== MSG.SNAP && t !== MSG.PONG); };
    /** `c` flies into flag `team`'s cylinder: placed 50 from the pole's axis (outside the 45), then its own STATE 40 from it (inside). */
    const flyInto = async (c, team, key) => {
        const pole = room(key).flags.flags[team].pole, y = pole.top - FLAG.clothH / 2;
        Object.assign(pl(c, key), { p: [pole.x + 50, y, pole.z], at: Date.now(), strikes: 0 });
        c.ws.send(encode(MSG.STATE, { p: [pole.x + 40, y, pole.z], q: [0, 0, 0, 1], s: 0.5, hp: 100 }));
        await barrier(c);
    };
    const flagEvs = (c, type) => got(c, MSG.FLAG).filter(m => m.ev?.type === type);
    /** `c` flies to `p`: its accepted pose is placed 10 short of it, then its own STATE reports `p`. */
    const flyTo = async (c, p, key) => { Object.assign(pl(c, key), { p: [p[0] - 10, p[1], p[2]], at: Date.now(), strikes: 0 }); c.ws.send(encode(MSG.STATE, { p, q: [0, 0, 0, 1], s: 0.5, hp: 100 })); await barrier(c); };
    /** The room's cycle table as it stands (a copy). */
    const rowsOf = key => structuredClone(room(key).rot.cycle.rows);
    const ZERO = JSON.stringify({ k: 0, d: 0, caps: 0, rets: 0, waves: 0, pts: 0 });
    /** A host's BOSS report as src/mp/plot.js sends it (kind null: its boss is gone). */
    const bossMsg = (kind, hp, maxHp, ev = []) => ({ s: kind === null ? null : { kind, p: [0, 100, 0], ry: 0, hp, maxHp, phase: 'fight', charge: 0, enraged: false, walking: false, xp: 99999 }, fx: [], m: [], ev });
    const say = async (c, ...msg) => { c.ws.send(encode(MSG.BOSS, bossMsg(...msg))); await barrier(c); };
    /** Every pilot in `cs` goes down with the wing's pool empty: the run is lost. */
    const loseRun = async (key, ...cs) => { const n = ends(cs[0]).length; room(key).run._debugPool(0); for (const c of cs) c.ws.send(encode(MSG.DOWN, {})); await until(() => ends(cs[0]).length > n, 3000); return ends(cs[0]).at(-1); };

    // rotationWelcome: the creator's step list (rules.rot) makes the room; a joiner's own list changes nothing (T-04-33).
    // WELCOME names the step in force; the room, its key and its mode stay 'rotation'
    const a = await join('RotA', 'r1', { rules: { rot: ROT } }), b = await join('RotB', 'r1', { rules: { rot: 'coop' } });
    const AK = pk(a), BK = pk(b), row1 = await rowOf('rotation:r1');
    check('rotationWelcome', a.first.t === MSG.WELCOME && a.first.mode === 'rotation' && a.first.cur === 'tdm' && a.first.step === 1 && a.first.steps === 3 && a.first.rules?.scoreLimit === 1
        && a.first.scoreLimit === 1 && a.first.rules.timeLimitMs === 0 && a.first.team === 0 && b.first.team === 1 && b.first.cur === 'tdm' && b.first.steps === 3 && a.first.arena === undefined && a.first.ctf === undefined
        && room().rot.steps.length === 3 && room().rot.steps.map(st => st.mode).join() === 'tdm,ctf,coop' && room().rot.idx === 0 && room().cur === 'tdm' && room().mode === 'rotation' && room().flags === null
        && room().rot.steps[2].rules.waves === 5 && room().rot.steps[2].rules.maxHumans === 5 && room().rot.home.get(a.first.id) === 0 && room().rot.home.get(b.first.id) === 1
        && room().rot.cycle.n === 1 && row1?.running === true && row1.cur === 'tdm' && row1.step === 1 && row1.steps === 3 && row1.rules.sl === 1 && row1.label === 'Rotation',
    { welcome: { cur: a.first.cur, step: a.first.step, steps: a.first.steps, rules: a.first.rules, teams: [a.first.team, b.first.team] }, steps: room().rot.steps, row1 });

    // rotationCycles, step 1 → 2 (TDM → capture the flag): one credited kill ends the one-kill TDM step. Its results are held
    // open while the World Manifest comes in — the sim it starts is the TDM row's: no arena, no objective layer, both teams
    // filled — then they run out: MODE, the same teams and slots, flags, and a sim built again from the ctf row
    await hitThenDown(a, b);
    await until(() => ends(a).length === 1, 3000);
    room().match.ms = -600000;
    const rowsTdm = rowsOf('r1');                                                                // the cycle table after step 1: A's kill and its team's win
    const upStatus = await upload(a, 'r1');
    const tdmSim = { arena: room().sim.adapter.arena, objective: room().objective, bots: [teamBots(0).length, teamBots(1).length], ids: botIds(), end: { winner: ends(a)[0]?.winner, reason: ends(a)[0]?.reason, cycle: ends(a)[0]?.cycle } };
    const toCtf = await nextStep(a, 'r1', 0);
    await until(() => room().match.phase === 'live' && got(a, MSG.FLAG).length > 0, 3000);
    const ctfOrder = after(a, 0), goneTdm = goneIds(a);
    const ctfStep = { teams: JSON.stringify(toCtf?.teams), slots: slotsOf('r1', a, b), flags: !!room().flags, arena: !!room().sim.adapter.arena, objective: typeof room().objective?.roleOf, layer: room().sim.objective === room().objective,
        bots: [teamBots(0).length, teamBots(1).length], arenaBots: [...room().sim.bots.values()].every(bt => bt.spec?.rally === false && !!bt.spec.role), matchNo: room().matchNo, cur: room().cur, order: ctfOrder.slice(0, 8),
        spawnZ: got(a, MSG.SPAWN).at(-1)?.p[2], idsNew: botIds().every(id => !tdmSim.ids.includes(id) || goneTdm.has(id)) };
    const okCtf = upStatus === 200 && tdmSim.arena === undefined && tdmSim.objective === null && tdmSim.bots.join() === '4,4' && tdmSim.end.winner === 0 && tdmSim.end.reason === 'score' && tdmSim.end.cycle === undefined
        && toCtf?.cur === 'ctf' && toCtf.step === 2 && toCtf.steps === 3 && ctfStep.teams === JSON.stringify([[a.first.id, 0], [b.first.id, 1]]) && toCtf.arena?.id === 'islands' && toCtf.rules.scoreLimit === 1 && toCtf.wire.sl === 1
        && toCtf.teamNames === undefined && ctfStep.slots === '0,1' && ctfStep.flags && ctfStep.arena && ctfStep.objective === 'function' && ctfStep.layer && ctfStep.bots.join() === '4,4' && ctfStep.arenaBots
        && tdmSim.ids.every(id => goneTdm.has(id)) && ctfStep.matchNo === 2 && ctfStep.cur === 'ctf' && ctfOrder[0] === MSG.MODE && ctfOrder.includes('match:warmup') && ctfOrder.includes(MSG.SPAWN) && ctfOrder.includes(MSG.FLAG)
        && a.inbox.indexOf(got(a, MSG.BOT_ROSTER).at(-1)) < a.inbox.indexOf(toCtf)               // the new step's roster reached the page just before MODE
        && Math.abs(ctfStep.spawnZ - (A.flags[0].z - A.starts.back)) < 10;                         // … and everyone is placed at the arena's starts

    // step 2 → 3 (capture the flag → co-op): one capture by poses ends the one-capture step → MODE: both humans on the Wing,
    // their Red and Blue remembered; the sim is the co-op row's — no arena, no flag roles, the director filling the Wing only
    // (three allies for two humans: it was told the merged teams), and the only team-1 bots are the run's own enemies
    await flyInto(a, 1, 'r1');
    await until(() => flagEvs(a, 'pickup').length > 0, 3000);
    await flyInto(a, 0, 'r1');
    await until(() => ends(a).length === 2, 3000);
    const ctfEnd = ends(a)[1], ctfIds = botIds(), captured = flagEvs(a, 'capture').some(m => m.ev.by === AK), rowsCtf = rowsOf('r1');
    const toCoop = await nextStep(a, 'r1', 1);
    const onlyEnemies = () => [...room().sim.bots.values()].every(bt => bt.team !== 1 || !!room().run?.isEnemy(bt.name));
    const coopAtMode = { arena: room().sim.adapter.arena, objective: room().objective, flags: room().flags, allies: teamBots(0).length, onlyEnemies: onlyEnemies(), teams: teamsOf('r1', a, b), slots: slotsOf('r1', a, b),
        home: [room().rot.home.get(a.first.id), room().rot.home.get(b.first.id)], layer: typeof room().sim.objective?.think === 'function' && room().sim.objective.roleOf === undefined };
    await until(() => room().run?.state === 'wave' && waves(a).some(m => m.w === 1 && m.state === 'wave'), 3000);
    const want1 = composeWave(waveBudget(1, 2, { difficulty: 0, waves: 5 }), 1, 5), goneCtf = goneIds(a);
    const coopWave = { enemies: teamBots(1).length, allies: teamBots(0).length, onlyEnemies: onlyEnemies(), slot1: room().director.slots[1].length, pool: room().run.snapshot().pool, of: room().run.snapshot().of };
    const okCoop = captured && ctfEnd?.winner === 0 && ctfEnd.reason === 'score' && JSON.stringify(ctfEnd.score) === '[1,0]' && toCoop?.cur === 'coop' && toCoop.step === 3 && JSON.stringify(toCoop.teams) === JSON.stringify([[a.first.id, 0], [b.first.id, 0]])
        && toCoop.arena === null && toCoop.teamNames?.join() === 'Wing,Enemy' && toCoop.rules.waves === 5 && toCoop.wire.wv === 5 && coopAtMode.arena === undefined && coopAtMode.objective === null && coopAtMode.flags === null
        && coopAtMode.allies === 3 && coopAtMode.onlyEnemies && coopAtMode.teams === '0,0' && coopAtMode.slots === '0,1' && coopAtMode.home.join() === '0,1' && coopAtMode.layer
        && coopWave.enemies === want1.total && coopWave.allies === 3 && coopWave.onlyEnemies && coopWave.slot1 === 0 && coopWave.pool === 6 && coopWave.of === 5 && ctfIds.every(id => goneCtf.has(id));

    // rotationKillsDontScoreInCoopStep (the stale-row invariant): the 'rotation' row itself is a teams match — read in a
    // co-op step, a death would be the other team's point. Read through the step, it takes a life of the pool and scores nothing
    const downs0 = got(a, MSG.DOWN).length;
    b.ws.send(encode(MSG.DOWN, {}));
    await until(() => got(a, MSG.DOWN).length > downs0, 3000);
    await barrier(a);
    const crash = { score: [...room().score], pool: room().run.snapshot().pool, d: room().stats[BK]?.d, phase: room().match.phase, spectate: got(a, MSG.DOWN).at(-1)?.spectate };
    check('rotationKillsDontScoreInCoopStep', crash.score.join() === '0,0' && crash.pool === 5 && crash.d === 1 && crash.phase === 'live' && crash.spectate === undefined && JSON.stringify(got(a, MSG.SCORE).at(-1)?.score) === '[0,0]', crash);
    await revive(room(), b);

    // A third pilot joins during the co-op step's wave: the Wing, at the step in force (rotationJoinerTeam, with r2 below)
    const c3 = await join('RotC', 'r1'), CK = pk(c3);
    const rowJoiner = JSON.stringify(room().rot.cycle.rows[CK] ?? null);                          // its cycle row starts at zero (D-37)
    const coopJoiner = { team: c3.first.team, cur: c3.first.cur, step: c3.first.step, run: c3.first.run?.w, home: room().rot.home.has(c3.first.id), late: pl(c3, 'r1').late, slot: c3.first.slot };
    c3.ws.close();
    await until(() => !room().players.has(c3.first.id), 3000);
    const rowLeft = CK in room().rot.cycle.rows;                                                 // … and goes with it when it leaves

    // step 3 → 1 (co-op → TDM, the cycle wraps): a wave is cleared, then the run is won by its boss's defeat → MODE: Red and
    // Blue are back as they were, the sim is the TDM row's again (no arena, no layer, no run, both teams filled), a new cycle
    for (const bt of teamBots(1)) if (bt.alive) room().sim.downBot(bt.id, null);
    await until(() => room().run.state === 'breather' || room().run.w > 1, 3000);
    room().run._debugSkipTo(5, 'phoenix');
    await until(() => room().run.w === 5 && room().run.kind === 'boss' && room().run.state === 'wave', 3000);
    await say(a, 'phoenix', 1750, 1750);
    await say(a, 'phoenix', 600, 1750);
    await say(a, null, 0, 0, [['defeat']]);
    await until(() => ends(a).length === 3, 3000);
    const coopEnd = ends(a)[2];
    // rotationCycleEnd: the last step's results carry the cycle — its table, its winners, their bonus — and last cycleMs
    // longer: the room does not move on when the plain results would be over, and the table stands while they show
    await wait(450);                                                                             // past resultsMs (300)
    const shown = { phase: room().match.phase, modes: modes(a).length, n: room().rot.cycle.n, live: rowsOf('r1') };
    const toTdm = await nextStep(a, 'r1', 2);
    const wrapped = { n: room().rot.cycle.n, rows: Object.keys(room().rot.cycle.rows).length };
    await until(() => room().match.phase === 'live' && teamBots(0).length === 4 && teamBots(1).length === 4, 3000);
    const tdmAgain = { arena: room().sim.adapter.arena, objective: room().objective, run: room().run, flags: room().flags, bots: [teamBots(0).length, teamBots(1).length], teams: teamsOf('r1', a, b), slots: slotsOf('r1', a, b),
        idx: room().rot.idx, cycle: room().rot.cycle.n, cur: room().cur, sl: room().rules.scoreLimit, matchNo: room().matchNo, boss: room().boss, votes: room().votes.size, layer: room().sim.objective ?? null };
    const okTdm = coopEnd?.kind === 'run' && coopEnd.won === true && coopEnd.reason === 'won' && toTdm?.cur === 'tdm' && toTdm.step === 1 && toTdm.steps === 3 && JSON.stringify(toTdm.teams) === JSON.stringify([[a.first.id, 0], [b.first.id, 1]])
        && toTdm.arena === null && toTdm.teamNames === undefined && toTdm.rules.scoreLimit === 1 && tdmAgain.arena === undefined && tdmAgain.objective === null && tdmAgain.run === null && tdmAgain.flags === null
        && tdmAgain.bots.join() === '4,4' && tdmAgain.teams === '0,1' && tdmAgain.slots === '0,1' && tdmAgain.idx === 0 && tdmAgain.cycle === 2 && tdmAgain.cur === 'tdm' && tdmAgain.sl === 1 && tdmAgain.matchNo === 4
        && tdmAgain.boss === null && tdmAgain.votes === 0 && tdmAgain.layer === null && modes(a).length === 3 && modes(b).length === 3;
    // rotationCycleTable (D-36): each human's row adds up across the steps — a kill 1, a capture 5, a cleared wave 3 to
    // everyone present, the boss 10, a team's win 5 to its humans, a won run 10 to everyone; a death is counted, never paid
    const fin = coopEnd?.cycle?.rows ?? {}, rA = fin[AK] ?? {}, rB = fin[BK] ?? {};
    // … and a return 2: room 'r4' is one capture-the-flag step with two pilots and no bots. Blue takes the Red flag at its pole
    // and is shot down there; Red flies through its own falling flag and sends it home
    const u = await join('RotU', 'r4', { rules: { rot: 'ctf.3.0.1.2' } }), v = await join('RotV', 'r4');
    await flyInto(v, 0, 'r4');
    await until(() => room('r4').flags.flags[0].by === pk(v), 3000);
    await hitThenDown(u, v);
    await until(() => room('r4').flags.flags[0].state === 'falling', 3000);
    await flyTo(u, [...room('r4').flags.flags[0].p], 'r4');
    await until(() => flagEvs(u, 'return').length > 0, 3000);
    const rows4 = rowsOf('r4'), ret = flagEvs(u, 'return')[0]?.ev;
    check('rotationCycleTable', JSON.stringify(rowsTdm[AK]) === JSON.stringify({ k: 1, d: 0, caps: 0, rets: 0, waves: 0, pts: 6 }) && JSON.stringify(rowsTdm[BK]) === JSON.stringify({ k: 0, d: 1, caps: 0, rets: 0, waves: 0, pts: 0 })
        && JSON.stringify(rowsCtf[AK]) === JSON.stringify({ k: 1, d: 0, caps: 1, rets: 0, waves: 0, pts: 16 }) && rowsCtf[BK]?.pts === 0 && rowsCtf[BK].d === 1
        && rowJoiner === ZERO && rA.k === 1 && rA.caps === 1 && rA.rets === 0 && rA.waves >= 1 && rA.pts === 16 + 3 * rA.waves + 10 + 10
        && rB.k === 0 && rB.d === 2 && rB.caps === 0 && rB.waves === rA.waves && rB.pts === 3 * rB.waves + 10 + 10
        && ret?.by === pk(u) && JSON.stringify(rows4[pk(u)]) === JSON.stringify({ k: 1, d: 0, caps: 0, rets: 1, waves: 0, pts: 3 }) && JSON.stringify(rows4[pk(v)]) === JSON.stringify({ k: 0, d: 1, caps: 0, rets: 0, waves: 0, pts: 0 }),
    { rowsTdm, rowsCtf, rowJoiner, fin, ret, rows4 });
    const left3 = ends(a).map(m => m.left);
    check('rotationCycleEnd', coopEnd?.cycle?.n === 1 && JSON.stringify(coopEnd.cycle.winners) === JSON.stringify([AK]) && coopEnd.cycle.bonus === 500 && coopEnd.cycle.ms === 10000 && coopEnd.cycleMs === 10000
        && Object.keys(fin).join() === [AK, BK].join() && left3[2] > 10200 && left3[2] <= 10300 && left3[0] <= 300 && left3[1] <= 300 && ends(a)[0].cycle === undefined && ends(a)[1].cycle === undefined
        && shown.phase === 'end' && shown.modes === 2 && shown.n === 1 && JSON.stringify(shown.live) === JSON.stringify(fin)
        && toTdm?.cur === 'tdm' && toTdm.step === 1 && wrapped.n === 2 && wrapped.rows === 0,
    { cycle: coopEnd?.cycle, cycleMs: coopEnd?.cycleMs, left3, shown: { ...shown, live: undefined }, wrapped });
    check('rotationCycles', okCtf && okCoop && okTdm, { okCtf, okCoop, okTdm, upStatus, tdmSim: { ...tdmSim, ids: tdmSim.ids.length }, toCtf, ctfStep, ctfEnd: ctfEnd && { winner: ctfEnd.winner, reason: ctfEnd.reason, score: ctfEnd.score }, captured,
        toCoop, coopAtMode, coopWave, want1: want1.total, coopEnd: coopEnd && { kind: coopEnd.kind, won: coopEnd.won, reason: coopEnd.reason }, toTdm, tdmAgain });

    // rotationJoinerTeam (D-35, D-37) — room 'r2' begins with a co-op step, so nobody has a Red or Blue yet: everyone who joins
    // is on the Wing. At the first team step the pilots are spread over both teams in join order; a pilot who joins during
    // that step goes to the team with fewer humans; the next co-op step merges all four and the team step after it gives
    // each one the same team back. No vote is held on a lost run in a rotation room: the room moves on (a VOTE is dropped)
    const x = await join('RotX', 'r2', { rules: { rot: 'coop.5.1.0.5.5,tdm.1.0.5.10' } }), y = await join('RotY', 'r2');
    const wingStart = { teams: [x.first.team, y.first.team], cur: x.first.cur, homes: room('r2').rot.home.size, arena: x.first.arena };
    await upload(x, 'r2');
    await until(() => room('r2').run?.state === 'wave', 3000);
    for (const bt of teamBots(1, 'r2')) if (bt.alive) room('r2').sim.downBot(bt.id, null);      // wave 1 cleared …
    await until(() => room('r2').run.state === 'breather', 3000);
    room('r2').run._debugNow(COOP.breatherMs);
    await until(() => room('r2').run.w === 2 && room('r2').run.state === 'wave', 3000);          // … and the run is lost in wave 2: a plain co-op room would hold a vote
    const lost2 = await loseRun('r2', x, y);
    room('r2').match.ms = -600000;
    x.ws.send(encode(MSG.VOTE, { v: 'retry' })); y.ws.send(encode(MSG.VOTE, { v: 'retry' }));
    await barrier(x); await barrier(y);
    const noVote = { lostWave: lost2?.lostWave, won: lost2?.won, votes: room('r2').votes.size, tallies: waves(x).filter(m => m.vote).length, next: room('r2').nextRun };
    const toTdm2 = await nextStep(x, 'r2', 0);
    const firstTeams = { teams: JSON.stringify(toTdm2?.teams), homes: [room('r2').rot.home.get(x.first.id), room('r2').rot.home.get(y.first.id)], retry: got(x, MSG.MATCH).some(m => 'retry' in m), run: room('r2').run, cur: room('r2').cur };
    const z = await join('RotZ', 'r2'), w = await join('RotW', 'r2');
    await until(() => teamBots(0, 'r2').length === 3 && teamBots(1, 'r2').length === 3, 3000);
    const tdmJoiners = { z: z.first.team, w: w.first.team, cur: z.first.cur, step: z.first.step, bots: [teamBots(0, 'r2').length, teamBots(1, 'r2').length], homes: [room('r2').rot.home.get(z.first.id), room('r2').rot.home.get(w.first.id)] };
    await hitThenDown(x, y);                                                                     // the TDM step ends (should its bots not have ended it already)
    const toCoop2 = await nextStep(x, 'r2', 1);
    await until(() => room('r2').run?.state === 'wave', 3000);
    const merged = { teams: JSON.stringify(toCoop2?.teams), step: toCoop2?.step, cycle: room('r2').rot.cycle.n, homes: room('r2').rot.home.size, live: teamsOf('r2', x, y, z, w) };
    await loseRun('r2', x, y, z, w);
    const toTdm3 = await nextStep(x, 'r2', 2);
    const restored = { teams: JSON.stringify(toTdm3?.teams), live: teamsOf('r2', x, y, z, w), slots: slotsOf('r2', x, y, z, w) };
    const ids4 = [x, y, z, w].map(c => c.first.id);
    check('rotationJoinerTeam', coopJoiner.team === 0 && coopJoiner.cur === 'coop' && coopJoiner.step === 3 && coopJoiner.run === 1 && coopJoiner.home === false && coopJoiner.late === true && coopJoiner.slot === 2
        && wingStart.teams.join() === '0,0' && wingStart.cur === 'coop' && wingStart.homes === 0 && wingStart.arena === undefined
        && noVote.lostWave === 2 && noVote.won === false && noVote.votes === 0 && noVote.tallies === 0 && noVote.next === null && firstTeams.retry === false && firstTeams.run === null && firstTeams.cur === 'tdm'
        && toTdm2?.cur === 'tdm' && toTdm2.step === 2 && firstTeams.teams === JSON.stringify([[ids4[0], 0], [ids4[1], 1]]) && firstTeams.homes.join() === '0,1'
        && tdmJoiners.z === 0 && tdmJoiners.w === 1 && tdmJoiners.cur === 'tdm' && tdmJoiners.step === 2 && tdmJoiners.bots.join() === '3,3' && tdmJoiners.homes.join() === '0,1'
        && toCoop2?.cur === 'coop' && merged.step === 1 && merged.cycle === 2 && merged.teams === JSON.stringify(ids4.map(id => [id, 0])) && merged.homes === 4 && merged.live === '0,0,0,0'
        && toTdm3?.cur === 'tdm' && restored.teams === JSON.stringify([[ids4[0], 0], [ids4[1], 1], [ids4[2], 0], [ids4[3], 1]]) && restored.live === '0,1,0,1' && restored.slots === '0,1,2,3',
    { coopJoiner, wingStart, noVote, toTdm2: toTdm2 && { cur: toTdm2.cur, step: toTdm2.step }, firstTeams, tdmJoiners, merged, restored });

    // rotationCycleLeaverRow (the flagged MATCH-05 edge: rows are keyed by connection) — room 'r3' is a rotation of one step,
    // a two-kill TDM, so every match of it is a whole cycle. Blue's only pilot scores the first kill and leaves: its row goes
    // with it, though it led. A crash then gives Blue the match with no Blue pilot left — nobody present has a point: the
    // cycle ends with no winner and no bonus, and the next cycle starts on the same step with an empty table
    const p = await join('RotP', 'r3', { rules: { rot: 'tdm.2.0.5.10' } }), q = await join('RotQ', 'r3'), r = await join('RotR', 'r3'), QK = pk(q);
    await hitThenDown(q, p);
    const led = rowsOf('r3');
    await revive(room('r3'), p);
    q.ws.close();
    await until(() => !room('r3').players.has(q.first.id), 3000);
    const leftRows = rowsOf('r3');
    p.ws.send(encode(MSG.DOWN, {}));
    await until(() => ends(p).length === 1, 3000);
    const end3 = ends(p)[0], toSame = await nextStep(p, 'r3', 0);
    check('rotationCycleLeaverRow', rowLeft === false && !(CK in fin) && p.first.steps === 1 && [p, q, r].map(c => c.first.team).join() === '0,1,0' && led[QK]?.pts === 1 && led[QK].k === 1 && !(QK in leftRows)
        && end3?.winner === 1 && end3.reason === 'score' && end3.cycle?.n === 1 && Object.keys(end3.cycle.rows).join() === [pk(p), pk(r)].join() && end3.cycle.winners.length === 0 && end3.cycle.bonus === 0
        && JSON.stringify(end3.cycle.rows[pk(p)]) === JSON.stringify({ k: 0, d: 2, caps: 0, rets: 0, waves: 0, pts: 0 }) && JSON.stringify(end3.cycle.rows[pk(r)]) === ZERO && end3.left > 10200
        && toSame?.cur === 'tdm' && toSame.step === 1 && toSame.steps === 1 && room('r3').rot.cycle.n === 2 && Object.keys(room('r3').rot.cycle.rows).length === 0 && room('r3').rot.idx === 0,
    { rowLeft, led, leftRows, end3: end3 && { winner: end3.winner, cycle: end3.cycle, left: end3.left }, toSame: toSame && { cur: toSame.cur, step: toSame.step, steps: toSame.steps }, n: room('r3').rot.cycle.n });

    // rotationDefaultRoomExpires (D-38 by expiry, R5): the default rotation room always runs the default steps, whatever its
    // first HELLO carries (T-04-33). Emptied in its second step it is kept its 300 ms like any room and then deleted like a
    // plain room — while the room list still shows the lobby, not running, at step 1 — and the next pilot starts it afresh:
    // step 1, an empty cycle table, that pilot's map seed
    const lobby = () => rsrv.debugRoom('rotation:lobby');
    const l1 = await client(hello('LobA', 'lobby', { seed: 777, rules: { rot: 'coop' } }), url), l2 = await client(hello('LobB', 'lobby', { seed: 777 }), url);
    const gone = await client({ mode: 'tdm', room: 'gone', name: 'Gone', seed: 5 }, url);
    const dflt = { cur: l1.first.cur, steps: l1.first.steps, modes: lobby().rot.steps.map(st => st.mode).join(), sl: l1.first.rules.scoreLimit, ctfSl: lobby().rot.steps[1].rules.scoreLimit, waves: lobby().rot.steps[2].rules.waves, seed: l1.first.seed, epoch: lobby().epoch };
    lobby().rules.scoreLimit = 1;                                                                // the test's shortcut: the default step is 30 kills
    await hitThenDown(l1, l2);
    const toCtfL = await nextStep(l1, 'lobby', 0);
    const running = await rowOf('rotation:lobby');
    for (const c of [l1, l2, gone]) c.ws.close();
    await until(() => lobby()?.emptySince != null && rsrv.debugRoom('tdm:gone')?.emptySince != null, 250);
    const paused = { rot: lobby()?.cur ?? null, plain: !!rsrv.debugRoom('tdm:gone') };         // both still there, paused: the room's own 300 ms
    await until(() => !lobby() && !rsrv.debugRoom('tdm:gone'), 2000);
    const deleted = { rot: lobby(), plain: rsrv.debugRoom('tdm:gone') }, listed = await rowOf('rotation:lobby'), plainListed = await rowOf('tdm:gone');
    const l3 = await join('LobC', 'lobby', { seed: 888 });
    const fresh = { cur: l3.first.cur, step: l3.first.step, steps: l3.first.steps, seed: l3.first.seed, n: lobby().rot.cycle.n, idx: lobby().rot.idx, rows: Object.values(lobby().rot.cycle.rows), newRoom: lobby().epoch !== dflt.epoch, sl: l3.first.rules.scoreLimit };
    check('rotationDefaultRoomExpires', dflt.cur === 'tdm' && dflt.steps === 3 && dflt.modes === 'tdm,ctf,coop' && dflt.sl === 30 && dflt.ctfSl === 3 && dflt.waves === 6 && dflt.seed === 777
        && toCtfL?.cur === 'ctf' && toCtfL.step === 2 && running?.running === true && running.cur === 'ctf' && running.step === 2 && running.steps === 3 && running.players === 2
        && paused.rot === 'ctf' && paused.plain && deleted.rot === null && deleted.plain === null && plainListed === undefined
        && listed?.mode === 'rotation' && listed.room === 'lobby' && listed.running === false && listed.cur === 'tdm' && listed.step === 1 && listed.steps === 3 && listed.isDefault === true && listed.players === 0 && listed.rules.sl === 30
        && fresh.cur === 'tdm' && fresh.step === 1 && fresh.steps === 3 && fresh.seed === 888 && fresh.n === 1 && fresh.idx === 0 && fresh.rows.every(r => r.pts === 0) && fresh.newRoom && fresh.sl === 30,
    { dflt: { ...dflt, epoch: undefined }, toCtfL: toCtfL && { cur: toCtfL.cur, step: toCtfL.step }, running, paused, deleted, listed, plainListed, fresh });

    // bedroomRotationStep (D-15, D-24, MATCH-05): a rotation room whose ctf step names the bedroom (the rot string's fifth ctf
    // number) plays that step over an authored world built for it, while the room's World Manifest world stays for the other
    // steps; slots, teams and the cycle table survive the switch into the bedroom and out of it
    {
        const Bd = ARENAS.bedroom, RB = 'tdm.1,ctf.1....1,coop';
        const a8 = await join('BedA', 'r8', { rules: { rot: RB } }), b8 = await join('BedB', 'r8', { rules: { rot: 'coop' } });
        const first = { cur: a8.first.cur, arena: a8.first.arena, mapRule: a8.first.rules.map, stepMaps: room('r8').rot.steps.map(st => st.rules.map).join() };
        await hitThenDown(a8, b8);
        await until(() => ends(a8).length === 1, 3000);
        room('r8').match.ms = -600000;                                                         // the TDM results stay open while the manifest comes in
        const up8 = await upload(a8, 'r8');
        const needs0 = [got(a8, MSG.WORLD_NEED).length, got(b8, MSG.WORLD_NEED).length], slots0 = slotsOf('r8', a8, b8), teams0 = teamsOf('r8', a8, b8);
        const toBed = await nextStep(a8, 'r8', 0);
        await until(() => room('r8').match.phase === 'live' && got(a8, MSG.FLAG).length > 0, 3000);
        const r8 = room('r8'), bedStep = { sim: r8.sim?.world.authored === true, manifest: r8.world.ready === true && r8.world.authored === undefined, worlds: r8.authored.size,
            bases: r8.flags.flags.map(fl => fl.pole.base).join(), spawnY: got(a8, MSG.SPAWN).at(-1)?.p[1], needs: [got(a8, MSG.WORLD_NEED).length, got(b8, MSG.WORLD_NEED).length],
            slots: slotsOf('r8', a8, b8), teams: teamsOf('r8', a8, b8), rows: Object.keys(r8.rot.cycle.rows).sort().join(), cur: r8.cur };
        check('bedroomRotationStep', first.cur === 'tdm' && first.arena === undefined && first.mapRule === undefined && first.stepMaps === ',bedroom,' && up8 === 200
            && toBed?.cur === 'ctf' && toBed.arena?.id === 'bedroom' && /^[0-9a-f]{8}$/.test(toBed.arena.hash) && toBed.rules.map === 'bedroom' && toBed.wire.map === 'bedroom' && toBed.arena.solids === undefined
            && bedStep.sim && bedStep.manifest && bedStep.worlds === 1 && bedStep.bases === `${Bd.flags[0].y},${Bd.flags[1].y}` && bedStep.spawnY === Bd.starts.y
            && bedStep.needs.join() === needs0.join() && bedStep.slots === slots0 && bedStep.teams === teams0 && bedStep.rows === `${pk(a8)},${pk(b8)}`.split(',').sort().join() && bedStep.cur === 'ctf',
            { first, up8, toBed: toBed && { cur: toBed.cur, arena: toBed.arena?.id, hash: toBed.arena?.hash, map: toBed.rules.map, wire: toBed.wire.map }, bedStep, needs0, slots0, teams0 });

        // the bedroom step plays like any ctf step: a capture by poses ends it; the next step is back on the manifest world
        await flyInto(a8, 1, 'r8');
        await until(() => flagEvs(a8, 'pickup').length > 0, 3000);
        await flyInto(a8, 0, 'r8');
        await until(() => ends(a8).length === 2, 3000);
        const bedEnd = ends(a8)[1], bedCaptured = flagEvs(a8, 'capture').some(m => m.ev.by === pk(a8)), rows8 = rowsOf('r8');
        const toCoop8 = await nextStep(a8, 'r8', 1);
        const back = { cur: room('r8').cur, sameWorld: room('r8').sim?.world === room('r8').world, worlds: room('r8').authored.size, slots: slotsOf('r8', a8, b8), rows: Object.keys(rowsOf('r8')).length };
        check('bedroomRotationBack', bedCaptured && bedEnd?.winner === 0 && bedEnd.reason === 'score' && rows8[pk(a8)]?.caps === 1 && toCoop8?.cur === 'coop' && toCoop8.arena === null
            && back.cur === 'coop' && back.sameWorld && back.worlds === 1 && back.slots === slots0 && back.rows === 2, { bedEnd: bedEnd && { winner: bedEnd.winner, reason: bedEnd.reason }, bedCaptured, caps: rows8[pk(a8)]?.caps, toCoop8: toCoop8 && { cur: toCoop8.cur, arena: toCoop8.arena }, back });
    }

    for (const c of open) c.ws.close();
    await rsrv.close();
}
console.log(failures ? `${failures} failure(s)` : 'all passed');
process.exit(failures ? 1 : 0);
