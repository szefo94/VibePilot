// Co-op wave balance report (COOP-03): the wave curve of src/net/coopRun.js flown headless, so the curve can be turned
// without a browser. A report, not a gate — it always exits 0 once it has run.
//
//   npm run balance:waves                                   # humans 1,3,5 × difficulty 0,1,2, six waves, three runs each
//   npm run balance:waves -- --humans 1 --difficulty 0 --runs 1 --cap 120
//   node tests/wave-balance.mjs --json                      # one JSON line only: { "kind": "wave-balance", … }
//
// Options:
//   --humans a,b,…      wing sizes to fly, in humans (default 1,3,5; 1..5)
//   --difficulty a,b,…  the room's difficulty settings to fly (default 0,1,2)
//   --waves N           the run's length, 5..8 (default 6)
//   --runs N            runs per combination, on seeds 1..N (default 3)
//   --cap S             simulated seconds a run may take before it is cut off (default 600)
//   --json              print one JSON line instead of the tables
//
// READ THIS FIRST (RESEARCH Pattern 6.4, Pitfall 11): the "humans" here are proxies — medium server bots flown by the
// shared brain, standing in for pilots. Proxies lose where humans win: a human out-flies a bot of its own tier, aims
// better, uses flares and its level boost, and takes its medkit on purpose. So these numbers compare one curve with
// another (is wave 4 harder than wave 3? does difficulty 2 bite? does a wing of five still clear wave 1?), they do not
// set the curve: the absolute difficulty is decided at the playtest.
//
// One run: the room as server.mjs builds it — a RoomSim over tests/helpers/world.mjs's hillyWorld with its enemy base (so
// wave 3 has a ground objective), the director's allied bots filling the wing to five, the allied layer of
// server/sim/roles.mjs, and the wave run of server/sim/waves.mjs stepped every third frame with 50 ms, as the 20 Hz tick
// does. The h proxies are bots of the wing that the allied bots form on (roles.mjs `proxies`) and that go for a ground
// wave's base themselves. A proxy that goes down is a human down: the run's pool decides (a life and back after 3 s, or
// the bench until the breather); the run is lost as on the server. In the breather every pilot of the wing that flies is
// repaired (a pilot who took its medkit) and the breather is skipped (everyone ready).
// The last wave is the boss's (COOP-04), and no boss flies here: a host's page runs it, not the server. The harness flies
// that wave's escort wing only and counts the wave — and the run — as won when the escort is down, so the last row
// measures the escort, never the boss.
// Per wave it records: cleared or not, the proxies' downs, and the simulated seconds it took.
import { parseArgs } from 'node:util';
import { BOSS_RULES, LIMITS, MODES, teamRespawn, teamSpawn } from '../src/net/protocol.js';
import { COOP, composeWave, waveBudget } from '../src/net/coopRun.js';
import { mulberry32 } from '../src/sim/rng.js';
import { createRoomSim } from '../server/sim/roomSim.mjs';
import { createBotDirector } from '../server/sim/botDirector.mjs';
import { createAllyObjective } from '../server/sim/roles.mjs';
import { createWaveRun } from '../server/sim/waves.mjs';
import { hillyWorld } from './helpers/world.mjs';

const { values: opt } = parseArgs({ options: { humans: { type: 'string' }, difficulty: { type: 'string' }, waves: { type: 'string' }, runs: { type: 'string' }, cap: { type: 'string' }, json: { type: 'boolean', default: false } } });
const list = (v, def, lo, hi) => {
    const out = String(v ?? def).split(',').map(Number);
    if (!out.length || out.some(n => !Number.isInteger(n) || n < lo || n > hi)) { console.error(`Invalid list "${v}" (whole numbers ${lo}..${hi}, comma-separated)`); process.exit(1); }
    return out;
};
const num = (v, def, lo, hi) => {
    const n = Number(v ?? def);
    if (!Number.isFinite(n) || n < lo || n > hi) { console.error(`Invalid value "${v}" (a number ${lo}..${hi})`); process.exit(1); }
    return n;
};
const HUMANS = list(opt.humans, '1,3,5', 1, 5), DIFFICULTY = list(opt.difficulty, '0,1,2', 0, 2);
const WAVES = Math.round(num(opt.waves, COOP.defaultWaves, COOP.minWaves, COOP.maxWaves)), RUNS = Math.round(num(opt.runs, 3, 1, 1000)), CAP_S = num(opt.cap, 600, 1, 36000);
const TICK_FRAMES = 3, TICK_MS = 50, RESPAWN_FRAMES = Math.round(LIMITS.respawnMs * 60 / 1000);

/** One run of `humans` proxies at `difficulty` on `seed` → { result: 'won' | 'lost' | 'cap', seconds, livesUsed, waves: [{ w, cleared, downs, seconds, kind }] } */
function playRun({ humans, difficulty, seed }) {
    const rng = mulberry32(seed), world = hillyWorld({ cluster: true }), proxies = new Set(), downs = [];
    let run = null;
    const sim = createRoomSim({ world, rng, levelCap: MODES.coop.levelCap ?? null, maxChasers: 3 + difficulty, onEvent: ev => {
        if (ev.type === 'unitHit') { if (world.damageUnit(ev.n, ev.dmg, ev.w) === 0) sim.farmKill(ev.bot, ev.n); return; } // the unit table decides, as on the server
        if (ev.type !== 'botDown') return;
        if (run?.isEnemy(ev.name)) run.onEnemyDown(ev.bot, sim.bots.get(ev.bot)?.ace.group.position.toArray());
        else if (proxies.has(ev.bot)) downs.push(ev.bot);
    } });
    sim.setObjective(createAllyObjective({ sim, run: () => run, proxies }));
    const director = createBotDirector(sim, rng, { fill: [0] });
    for (let k = 0; k < humans; k++) { // the proxies: average pilots with radar (they look for the wave, as a pilot does), at the wing's start
        const s = teamSpawn(0, k);
        proxies.add(sim.addBot({ name: `Proxy ${k + 1}`, team: 0, tierName: 'medium', p: s.p, q: s.q, rally: false, quiet: false, farms: false }).id);
    }
    director.sync([humans, 0], 0, []);
    const keys = [...proxies], respawnAt = new Map(), benched = new Set();
    run = createWaveRun({ rules: { waves: WAVES, difficulty, loneWolf: false }, humans, keys, rng, sim, world });
    const back = id => { benched.delete(id); respawnAt.delete(id); sim.respawnBot(id, teamRespawn(0, rng)); };
    const waves = [];
    let cur = { w: 1, kind: run.snapshot().kind, cleared: false, downs: 0, from: 0, seconds: null }, frame = 0, result = 'cap';
    const cap = Math.round(CAP_S * 60);
    while (frame < cap && result === 'cap') {
        sim.step(1); frame++;
        for (const id of downs.splice(0)) { // a proxy down is a human down: the pool decides
            cur.downs++;
            if (run.onHumanDown(id).respawn) respawnAt.set(id, frame + RESPAWN_FRAMES); else benched.add(id);
        }
        for (const [id, at] of respawnAt) if (frame >= at) back(id);
        if (frame % TICK_FRAMES) continue;
        director.tick(sim.clock);
        const ctx = { humans, keys, humansAlive: keys.filter(id => sim.bots.get(id).alive).length, humansPending: respawnAt.size, livingKeys: keys.filter(id => !benched.has(id)), waiting: [...benched],
            allies: director.slots[0].length, planes: [] };
        for (const ev of run.step(TICK_MS, ctx)) {
            if (ev.type === 'cleared') { cur.cleared = true; cur.seconds = (frame - cur.from) / 60; }
            for (const id of ev.revive ?? []) back(id);
            if (ev.type === 'breather') { // the medkits, taken; and everyone ready
                for (const b of sim.bots.values()) if (b.team === 0 && b.alive) b.ace.hp = b.ace.maxHp;
                run._debugNow(COOP.breatherMs);
            } else if (ev.type === 'wave') { waves.push(cur); cur = { w: ev.w, kind: ev.kind, cleared: false, downs: 0, from: frame, seconds: null }; }
            else if (ev.type === 'lost') result = 'lost';
        }
        // The boss wave: no boss here — its escort down stands in for the defeat the server would accept
        if (result === 'cap' && run.kind === 'boss' && run.state === 'wave' && run.snapshot().alive + run.snapshot().queued === 0 && run.onBossDefeated()) {
            cur.cleared = true; cur.seconds = (frame - cur.from) / 60; result = 'won';
        }
    }
    if (cur.seconds === null) cur.seconds = (frame - cur.from) / 60;
    waves.push(cur);
    return { result, seconds: frame / 60, livesUsed: run.result().livesUsed, waves };
}

const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null), r1 = v => (v === null ? null : Math.round(v * 10) / 10);
const rows = [], runs = [];
for (const h of HUMANS) for (const df of DIFFICULTY) {
    const played = [];
    for (let seed = 1; seed <= RUNS; seed++) { const r = playRun({ humans: h, difficulty: df, seed }); played.push(r); runs.push({ h, df, seed, result: r.result, seconds: r1(r.seconds), livesUsed: r.livesUsed, reached: r.waves.length }); }
    for (let w = 1; w <= WAVES; w++) {
        const seen = played.map(r => r.waves.find(x => x.w === w)).filter(Boolean), escort = Math.max(0, Math.min(BOSS_RULES.escortMax, COOP.maxEnemies, 1 + h));
        const c = w === WAVES ? { total: escort, hard: 0, medium: escort, easy: 0 } : composeWave(waveBudget(w, h, { difficulty: df, waves: WAVES }), w, WAVES); // the last wave: the boss's escort
        rows.push({ h, df, w, wing: `${c.total} (${c.hard}/${c.medium}/${c.easy})`, boss: w === WAVES, ground: seen.some(x => x.kind === 'ground'), reached: seen.length, clearRate: Math.round(100 * seen.filter(x => x.cleared).length / RUNS),
            downs: r1(mean(seen.map(x => x.downs))), seconds: r1(mean(seen.filter(x => x.cleared).map(x => x.seconds))) });
    }
}

if (opt.json) console.log(JSON.stringify({ kind: 'wave-balance', waves: WAVES, runsEach: RUNS, capS: CAP_S, humans: HUMANS, difficulty: DIFFICULTY, rows, runs }));
else {
    const pad = (v, n) => String(v ?? '–').padStart(n), tail = (v, n) => String(v ?? '–').padEnd(n);
    console.log(`Co-op wave balance — ${WAVES} waves, ${RUNS} run${RUNS === 1 ? '' : 's'} each (seeds 1..${RUNS}), cut off at ${CAP_S} s of flight.`);
    console.log('The "humans" are proxies (medium bots): proxies lose where humans win, so compare rows with rows — these numbers do not set the curve (Pitfall 11).');
    console.log('The last wave is the boss\'s: no boss flies here, its escort wing down counts as the win.\n');
    console.log(' h  df  wave  wing (ace/avg/weak)  reached  clear %  proxy downs  seconds');
    for (const r of rows) console.log(`${pad(r.h, 2)}  ${pad(r.df, 2)}  ${pad(r.w, 4)}  ${tail(r.wing + (r.ground ? ' + base' : r.boss ? ' + boss' : ''), 19)}  ${pad(`${r.reached}/${RUNS}`, 7)}  ${pad(r.clearRate, 7)}  ${pad(r.downs, 11)}  ${pad(r.seconds, 7)}`);
    console.log('\n h  df  won  lost  cut off  mean lives used  mean seconds');
    for (const h of HUMANS) for (const df of DIFFICULTY) {
        const mine = runs.filter(r => r.h === h && r.df === df), n = k => mine.filter(r => r.result === k).length;
        console.log(`${pad(h, 2)}  ${pad(df, 2)}  ${pad(n('won'), 3)}  ${pad(n('lost'), 4)}  ${pad(n('cap'), 7)}  ${pad(r1(mean(mine.map(r => r.livesUsed))), 15)}  ${pad(r1(mean(mine.map(r => r.seconds))), 12)}`);
    }
}
