// Multiplayer server tests (server/server.mjs + src/net/protocol.js). No browser needed.
//   npm run test:mp
import { WebSocket } from 'ws';
import { startMpServer } from '../server/server.mjs';
import { LIMITS, MSG, PROTOCOL_VERSION, PVP_DAMAGE, RESPAWN, WORLD, encode, spawnSlot, teamSpawn } from '../src/net/protocol.js';
import { manifestHash } from '../src/net/hash.js';
import { heightAt as simHeightAt } from '../src/sim/heightField.js';

const srv = await startMpServer({ port: 0, log: () => {} });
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
const lastSnap = c => got(c, MSG.SNAP).at(-1);
const inSnap = (c, id) => lastSnap(c)?.players.find(p => p.id === id);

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

// Co-op host tracking and handover
const h = await client({ mode: 'coop', room: 'war', name: 'Host' });
const g = await client({ mode: 'coop', room: 'war', name: 'Guest' });
const g2 = await client({ mode: 'coop', room: 'war', name: 'Guest2' });
check('coopHost', h.first.hostId === h.first.id && g.first.hostId === h.first.id);
g.ws.send(encode(MSG.WORLD, { tick: 1, units: [] }));
h.ws.send(encode(MSG.WORLD, { tick: 2, units: [] }));
g.ws.send(encode(MSG.ACTION, { kind: 'damage', unit: 'u1' }));
await wait(80);
check('worldFromHostOnly', got(g2, MSG.WORLD).length === 1 && got(g2, MSG.WORLD)[0].tick === 2);
check('actionToHost', got(h, MSG.ACTION)[0]?.unit === 'u1' && got(g2, MSG.ACTION).length === 0);
// Aces (bots): the host shares them and reports their hits; guests' hits on them go to the host only
g.ws.send(encode(MSG.BOT, { bots: [] }));                                                    // not the host: dropped
h.ws.send(encode(MSG.BOT, { bots: [{ id: 'b1', name: 'Licho', p: [0, 100, 0], q: [0, 0, 0, 1], hp: 90 }], m: [] }));
h.ws.send(encode(MSG.BOT, { bots: new Array(13).fill({ id: 'b2' }) }));                      // too many: dropped
g.ws.send(encode(MSG.BOT_HIT, { bot: 'b1', dmg: 999, w: 'missile' }));
g.ws.send(encode(MSG.BOT_HIT, { bot: 'b1', dmg: 5, w: 'laser' }));                            // unknown weapon
h.ws.send(encode(MSG.BOT, { bots: [], hits: [{ target: g.first.id, dmg: 500, w: 'gun', bot: 'ACE Licho' }] }));
g.ws.send(encode(MSG.BOT, { bots: [], hits: [{ target: g2.first.id, dmg: 5, w: 'gun', bot: 'ACE Licho' }] }));  // not the host
h.ws.send(encode(MSG.BOT_DOWN, { bot: 'b1', name: 'Licho', by: g.first.id, xp: 400 }));
await wait(80);
check('botFromHostOnly', got(g2, MSG.BOT).length === 2 && got(g2, MSG.BOT)[0].bots[0].name === 'Licho' && !('hits' in got(g2, MSG.BOT)[1]) && got(h, MSG.BOT).length === 0);
check('botHitToHost', got(h, MSG.BOT_HIT).length === 1 && got(h, MSG.BOT_HIT)[0].dmg === 200 && got(h, MSG.BOT_HIT)[0].from === g.first.id && got(g2, MSG.BOT_HIT).length === 0);
check('botFireToTarget', got(g, MSG.BOT_FIRE).length === 1 && got(g, MSG.BOT_FIRE)[0].dmg === 60 && got(g2, MSG.BOT_FIRE).length === 0);
check('botDownBroadcast', got(g2, MSG.BOT_DOWN)[0]?.by === g.first.id && got(g, MSG.BOT_DOWN).length === 1);
// Freaky mode plot: the host's quest, boss and spawned units go to everyone (kept for late joiners); guests' boss hits and minion actions go to the host
g.ws.send(encode(MSG.QUEST, { q: { title: 'Fake' } }));                                      // not the host: dropped
h.ws.send(encode(MSG.QUEST, { q: { title: 'Black Water', step: 0 }, event: 'start', xp: 99999 }));
h.ws.send(encode(MSG.UNIT_SPAWN, { id: 'g5000', spec: { type: 'tank', x: 1, z: 2 } }));
h.ws.send(encode(MSG.UNIT_SPAWN, { id: 'bad id!', spec: { type: 'tank' } }));                 // bad id: dropped
h.ws.send(encode(MSG.BOSS, { s: { kind: 'kraken', hp: 900 }, fx: [], m: [[1, 'squid', 0, 0, 0, 1, g.first.id]], ev: ['spawn'], hits: [{ target: g.first.id, dmg: 3, w: 'bite', bot: 'PARASITE' }, { target: g.first.id, dmg: 3, w: 'laser' }] }));
g.ws.send(encode(MSG.BOSS_HIT, { dmg: 9999, w: 'missile' }));
g.ws.send(encode(MSG.MINION_ACT, { hit: 1 }));
g.ws.send(encode(MSG.MINION_ACT, { shake: true }));
await wait(80);
check('questFromHostOnly', got(g2, MSG.QUEST).length === 1 && got(g2, MSG.QUEST)[0].q.title === 'Black Water' && got(g2, MSG.QUEST)[0].xp === 5000 && got(h, MSG.QUEST).length === 0, got(g2, MSG.QUEST));
check('unitSpawnRelayed', got(g2, MSG.UNIT_SPAWN).length === 1 && got(g2, MSG.UNIT_SPAWN)[0].spec.type === 'tank');
check('bossRelayed', got(g2, MSG.BOSS)[0]?.s?.kind === 'kraken' && got(g2, MSG.BOSS)[0].m.length === 1 && !('hits' in got(g2, MSG.BOSS)[0]) && got(h, MSG.BOSS).length === 0);
check('bossHitsToTarget', got(g, MSG.BOT_FIRE).filter(f => f.w === 'bite').length === 1 && got(g, MSG.BOT_FIRE).length === 2 && got(g2, MSG.BOT_FIRE).length === 0);
check('bossHitToHost', got(h, MSG.BOSS_HIT)[0]?.dmg === 300 && got(h, MSG.BOSS_HIT)[0].from === g.first.id && got(g2, MSG.BOSS_HIT).length === 0);
check('minionActToHost', got(h, MSG.MINION_ACT).length === 2 && got(h, MSG.MINION_ACT)[0].hit === 1 && got(h, MSG.MINION_ACT)[1].shake === true && got(h, MSG.MINION_ACT)[1].from === g.first.id);
const g3 = await client({ mode: 'coop', room: 'war', name: 'Late' });
check('plotForLateJoiner', g3.first.quest?.title === 'Black Water' && g3.first.spawns?.length === 1 && g3.first.spawns[0].id === 'g5000', { q: g3.first.quest, s: g3.first.spawns });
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
r2.ws.send(encode(MSG.DOWN, { by: null, byTeam: 1, bot: 'Viper' }));         // shot down by a Blue bot: Blue scores
await wait(80);
check('tdmScore', JSON.stringify(got(r1, MSG.SCORE).at(-1)?.score) === '[1,1]' && got(b1, MSG.DOWN).find(d => d.id === r2.first.id)?.bot === 'Viper', got(r1, MSG.SCORE));
r1.ws.send(encode(MSG.BOT_DOWN, { bot: 'r3', name: 'Hawk', team: 1, by: r1.first.id, byTeam: 0, xp: 100 })); // host (first in) reports a bot kill
b1.ws.send(encode(MSG.BOT_DOWN, { bot: 'r4', name: 'Hawk', team: 0, byTeam: 1 }));                          // not the host: dropped
await wait(80);
check('tdmBotKillScores', JSON.stringify(got(b1, MSG.SCORE).at(-1)?.score) === '[2,1]' && got(b1, MSG.BOT_DOWN).length === 1);
{
    const st = got(r2, MSG.SCORE).at(-1)?.stats ?? {};
    check('tdmKillsDeaths', st[`p${r1.first.id}`]?.k === 2 && st[`p${b1.first.id}`]?.d === 1 && st[`p${r2.first.id}`]?.d === 1
        && st['b:Viper']?.k === 1 && st['b:Viper']?.team === 1 && st['b:Hawk']?.d === 1 && st['b:Hawk']?.team === 1, st);
}

// Team deathmatch matches: first to the limit wins, nothing scores in between, a fresh match restarts everyone
{
    const msrv = await startMpServer({ port: 0, log: () => {}, match: { scoreLimit: 2, restartMs: 300 } }), url = `ws://127.0.0.1:${msrv.port}`;
    const hello = name => ({ mode: 'tdm', room: 'm', name });
    const mr1 = await client(hello('R1'), url), mb1 = await client(hello('B1'), url), mr2 = await client(hello('R2'), url), mb2 = await client(hello('B2'), url);
    check('matchLimitInWelcome', mr1.first.scoreLimit === 2 && mr1.first.match === null && mb1.first.team === 1 && mb2.first.team === 1);
    mb1.ws.send(encode(MSG.DOWN, { by: mr1.first.id }));
    mb2.ws.send(encode(MSG.DOWN, { by: mr1.first.id }));                     // Red reaches 2
    await wait(80);
    mr2.ws.send(encode(MSG.DOWN, { by: mb1.first.id }));                     // between matches: no score
    await wait(80);
    const end = got(mr2, MSG.MATCH)[0];
    check('matchEnds', end?.phase === 'end' && end.winner === 0 && JSON.stringify(end.score) === '[2,0]' && end.stats[`p${mr1.first.id}`]?.k === 2 && end.restartIn > 0, end);
    check('noScoreBetweenMatches', JSON.stringify(got(mr1, MSG.SCORE).at(-1)?.score) === '[2,0]', got(mr1, MSG.SCORE).at(-1));
    const late = await client(hello('Late'), url);
    check('lateJoinerSeesMatchEnd', late.first.match?.phase === 'end' && late.first.match.winner === 0);
    await wait(400);
    const spawns = [mr1, mb1, mr2, mb2].map(c => got(c, MSG.SPAWN).length);
    check('matchRestarts', got(mr1, MSG.MATCH).at(-1)?.phase === 'start' && got(mr1, MSG.MATCH).at(-1).limit === 2 && JSON.stringify(got(mr1, MSG.SCORE).at(-1)?.score) === '[0,0]'
        && Object.keys(got(mr1, MSG.SCORE).at(-1).stats).length === 0 && spawns.every(n => n >= 1), { last: got(mr1, MSG.MATCH).at(-1), spawns });
    mb1.ws.send(encode(MSG.DOWN, { by: mr2.first.id }));                     // the fresh match scores again
    await wait(80);
    check('freshMatchScores', JSON.stringify(got(mr1, MSG.SCORE).at(-1)?.score) === '[1,0]', got(mr1, MSG.SCORE).at(-1));
    for (const c of [mr1, mb1, mr2, mb2, late]) c.ws.close();
    await msrv.close();
}

// World Manifest (BOT-09): the first client to report its hash uploads its world; later clients are checked against it
{
    const wsrv = await startMpServer({ port: 0, log: () => {} }), url = `ws://127.0.0.1:${wsrv.port}`, http = `http://127.0.0.1:${wsrv.port}`;
    /** A height field as the client sends it (Int16 decimetres, base64) and as the client samples it (Float32). */
    const field = (x0, z0, nx, nz, fn) => {
        const h = new Float32Array(nx * nz), buf = Buffer.alloc(nx * nz * 2);
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; h[k] = fn(i, j); buf.writeInt16LE(Math.round(h[k] * WORLD.heightScale), k * 2); }
        return { wire: { x0, z0, nx, nz, h: buf.toString('base64') }, float: { x0, z0, nx, nz, h } };
    };
    const fA = field(-500.37, -400.11, 60, 50, (i, j) => 30 * Math.sin(i * 0.31) * Math.cos(j * 0.23) + 12.345 + i * 0.017);
    const fB = field(300.5, 200.25, 40, 40, (i, j) => -6.2 + 40 * Math.exp(-((i - 20) ** 2 + (j - 20) ** 2) / 90) + 0.033 * j);
    const manifest = (seed, mode, fields, units) => ({ v: WORLD.version, seed, mode, fields: fields.map(f => f.wire), units,
        pickups: { collectibles: [[1.25, 40, -3.5], [100, 60.4, 220]], markers: [[-5, 6, 7]] } });
    const units = [
        { n: 'g0', kind: 'tank', p: [-400.12, 13.5, -300.4], r: 6, hp: 100, xp: 50, hostile: true, bombOnly: false, protector: 'g1' },
        { n: 'g1', kind: 'bunker', p: [-380, 14, -290], r: 10, hp: 400, xp: 200, hostile: true, bombOnly: true, protector: null },
        { n: 'a0', kind: 'helicopter', p: [320, 120.75, 260], r: 8, hp: 80, xp: 100, hostile: true, bombOnly: false, protector: null, air: true },
    ];
    const M = manifest(4242, 'tdm', [fA, fB], units), H = manifestHash(M);
    const post = (room, token, body) => fetch(`${http}/world?room=${encodeURIComponent(room)}${token === undefined ? '' : `&token=${token}`}`,
        { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body }).then(async r => ({ status: r.status, cors: r.headers.get('access-control-allow-origin'), body: await r.json().catch(() => null) }));
    const until = async (fn, ms = 2000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(20)) if (fn()) return true; return false; };
    /** The next WORLD_NEED token after the n already received. */
    const nextToken = async (c, n) => { await until(() => got(c, MSG.WORLD_NEED).length > n); return got(c, MSG.WORLD_NEED)[n]?.token; };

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

    // Protocol 12: an old client is told to reload
    const v11 = await client({ v: 11, mode: 'tdm', room: 'w', name: 'Old' }, url);
    check('protocolV11Rejected', PROTOCOL_VERSION === 12 && v11.first.t === MSG.REJECT && /reload the page/.test(v11.first.reason), v11.first);
    for (const c of [w1, w2, w3, z1, pp]) c.ws.close();
    await wsrv.close();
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
    check('roomsListDefaults', ['tdm', 'pvp', 'coop', 'skies'].every(m => byKey(`${m}:lobby`)?.isDefault), list.map(r => `${r.mode}:${r.room}`));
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
const tlsSrv = await startMpServer({ port: 0, log: () => {}, tls: { cert: pems.cert, key: pems.private } });
const tlsWelcome = await new Promise((done, fail) => {
    const ws = new WebSocket(`wss://127.0.0.1:${tlsSrv.port}`, { rejectUnauthorized: false });
    ws.on('open', () => ws.send(encode(MSG.HELLO, { v: PROTOCOL_VERSION, mode: 'skies', room: 'tls', name: 'T', seed: 7 })));
    ws.on('message', raw => { ws.close(); done(JSON.parse(raw)); });
    ws.on('error', fail);
});
check('tlsWss', tlsWelcome.t === MSG.WELCOME && tlsWelcome.seed === 7);
await tlsSrv.close();
console.log(failures ? `${failures} failure(s)` : 'all passed');
process.exit(failures ? 1 : 0);
