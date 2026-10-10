# Phase 4: Capture the Flag, Co-op Waves and Rotation - Pattern Map

**Mapped:** 2026-10-10
**Files analyzed:** 17 new/modified files
**Analogs found:** 14 with a close match / 17 total (3 have no analog: pure objective engines with no existing counterpart)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `server/sim/flags.mjs` (new) | service (pure state machine) | event-driven, match-clock tick | `server/sim/roomSim.mjs` (pure sim module, tick + events) | role-match |
| `server/sim/roles.mjs` (new) | service (bot objective layer) | transform (per-bot think, ~3 Hz) | `server/sim/botDirector.mjs` (slots, per-team quotas) | role-match |
| `server/sim/waves.mjs` (new) | service (sub-state machine) | batch / event-driven | `server/server.mjs` `advanceMatch` / `enterPhase` (match state machine) | role-match |
| `server/sim/botDirector.mjs` (modify) | service | CRUD (slot fill/trim) | itself, `sync()` | exact |
| `server/sim/roomSim.mjs` (modify) | service | request-response (tick + adapter) | itself, `createAce` call and `pickups()` | exact |
| `server/server.mjs` (modify) | controller (room lifecycle, WS handlers) | request-response + tick | itself: `scoring`, `scoreDeath`, `advanceMatch`, `matchXp`, `tickRoom` | exact |
| `src/net/protocol.js` (modify) | config / codec | transform | itself: `MODES`, `cleanRules`, `MSG` | exact |
| `src/net/arena.js` (new) | config (shared pure data) | transform | `src/net/teamFlag.js` (shared pure geometry data, `FLAG`) | exact |
| `src/net/coopRun.js` (new) | utility (pure) | transform | `src/net/teamFlag.js` (pure helpers) + `src/net/protocol.js` `cleanRules` | role-match |
| `src/net/rotation.js` (new) | utility (pure codec/validator) | transform | `src/net/protocol.js` `cleanRules` | role-match |
| `src/mp/ctf.js` (new) | component (3D render + HUD) | event-driven (MSG → render) | `src/mp/flag.js` | exact |
| `src/mp/waveHud.js` (new) | component (DOM HUD + results) | event-driven | `src/mp/match.js` (results DOM) | role-match |
| `src/mp/rotationBuilder.js` (new) | component (menu dialog) | request-response (builder → HELLO) | `src/mp/rooms.js` (Create-room dialog, `openRoomPicker`) | role-match |
| `src/mp/modeState.js` (new) | provider (runtime mode state) | pub-sub | `src/mp/index.js` load-time `MODES[net.mode]` reads (to be replaced) | role-match |
| `src/mp/rooms.js` (modify) | component | request-response | itself: `rulesLine`, room list rows, Create-room | exact |
| `src/mp/match.js` (modify) | component (results) | event-driven | itself: `pilotRow`, `rowList`, `humanRows`, `showMatchEnd` | exact |
| `src/mp/coop.js`, `src/mp/plot.js` (modify) | component | event-driven | itself: host-run boss paths kept; quest/arc path removed | exact |
| `src/career/save.js` (modify) | store (pure record logic) | CRUD | itself: `sanitize`, `applyDelta`, `migrate` | exact |

---

## Pattern Assignments

### `server/sim/flags.mjs` (service, event-driven)

**Analog:** `server/sim/roomSim.mjs` (module shape, header comment, pure tick), plus `src/net/teamFlag.js` for geometry.

**Header / contract pattern** (`server/sim/roomSim.mjs` lines 1-12):
```js
// The room simulation: the server flies a TDM room's bots with the single-player ace brain (src/sim/ace.js).
//
// No sockets, no DOM: server.mjs (Plan 06) owns the room and feeds this module the humans' reported poses, then
// sends snapshot() in SNAP and roster() in BOT_ROSTER. Everything that flies or decides lives in src/sim; this
// module is only the world adapter around it (what a bot can see, hit and collide with) and the room's bookkeeping.
//
//   createRoomSim({ world, rng, onEvent, hitWindowMs?, playerHitR?, levelCap? })   (...)
```
Copy this header style: a `//` block listing the exported factory signature, followed by "no sockets, no DOM".

**Factory signature to mirror** (`server/sim/roomSim.mjs` line 139):
```js
export function createRoomSim({ world, rng, onEvent = () => {}, hitWindowMs = undefined, playerHitR = undefined, levelCap = null }) {
```
Planned: `createFlags({ arena, heightAt })` → `{ flags, step(dtMs, planes), onLeave(key), reset(), snapshot() }` (RESEARCH Pattern 2). Use only the match clock (`dtMs` from `advanceMatch`'s `m.ms`), never `Date.now()`.

**Geometry source to reuse, not copy** (`src/net/teamFlag.js` lines 15-18):
```js
export const FLAG = Object.freeze({ x: 0, z: 0, pole: 110, clothW: 44, clothH: 26, patrolRadius: 700 });
/** The flag's top (finial): the plinth stands on the ground, or floats on the water. */
export const flagTopY = ground => Math.max(ground, waterLevel) + FLAG.pole + 6;
```
Keep `FLAG` as the neutral centre landmark (D-01). CTF flag positions come from `src/net/arena.js` (new), not from `FLAG`.

**Event emission pattern:** the sim reports through an `onEvent` callback (the `createRoomSim` option above); `server.mjs` turns events into messages. Follow the same shape: `flags.step()` returns an array of events `{ type: 'pickup'|'drop'|'return'|'capture'|'flak', ... }`, and `server.mjs` calls `scoreCapture()`.

---

### `server/sim/roles.mjs` (service, transform)

**Analog:** `server/sim/botDirector.mjs` (per-team slot bookkeeping and tier order).

**Tier order and slot layout** (`server/sim/botDirector.mjs` lines 3-6 and 32):
```js
// Slots (D-09, D-10): each team's bots fill BOT_SLOTS in order — slot 0 is the team's ace (RIVAL_SKILL.hard), then
// two average (medium) and two weak (easy) pilots. With n humans on a team it keeps the first TEAM_SIZE − n slots,
/** Tier of each team slot, strongest first: 1 ace, 2 average, 2 weak. */
```
Planned role quotas (RESEARCH "Role quota"): the slot-0 ace is always `hunt` (D-07, outside the ratio); the remaining `n` pilots split `floor(n/3)` each, remainder to attack then defend. Medium slots → attack, easy slots → defend. Role assignment is a pure function of slot order, so it uses no rng draws (keeps TDM draws identical).

**Per-team loop shape to copy** (`server/sim/botDirector.mjs` lines 88-100):
```js
function sync(humansPerTeam, now, humanNames = [], wanted = [[], []]) {
    if (!sim.world.ready) return false;
    for (const team of [0, 1]) {
        const want = Math.max(0, Math.min(teamSize, teamSize - (humansPerTeam[team] | 0)));
        const mine = slots[team];
        while (mine.length > want) sim.removeBot(mine.pop()); // the weakest slot leaves first
```
Carrier release rule (RESEARCH Pitfall 8): before `sim.removeBot` on a carrying bot, call the flag engine's `drop()`.

**Brain hooks to write, not brain code** (`src/sim/ace.js` lines 141-142 and 466-481): the objective layer writes only `ace.patrol`, `ai.waypoint`, `ai.rally`, and filters `targets()`. Do not edit `stepAce` decision code (golden `aceTrace` must stay exact).

**Rally clear (already in brain, line 141):**
```js
if (ai.rally && Math.hypot(pos.x - ai.rally.x, pos.z - ai.rally.z) < RIVAL.rallyRadius) ai.rally = null;
```

---

### `server/sim/waves.mjs` (service, sub-state machine)

**Analog:** `server/server.mjs` match state machine (`advanceMatch`, `enterPhase`) (lines 781-792).

**Match-clock state machine to copy** (`server/server.mjs` lines 781-792):
```js
function advanceMatch(room, now) {
    const m = room.match;
    if (!m) return;
    if (!room.players.size) { m.lastAt = null; return; }
    m.ms += m.lastAt === null ? 0 : Math.max(0, Math.min(1000, now - m.lastAt)); // one long stall can't skip a phase
    m.lastAt = now;
    const { timeLimitMs } = limits(room);
    if (m.phase === 'warmup' && m.ms >= match.warmupMs) enterPhase(room, 'live');
    else if (m.phase === 'live' && timeLimitMs > 0 && m.ms >= timeLimitMs) timeUp(room); // exactly at the limit
    else if (m.phase === 'sudden' && m.ms >= match.suddenDeathMs) endMatch(room, 'draw', null);
    else if (m.phase === 'end' && m.ms >= match.resultsMs) enterPhase(room, 'warmup');
}
```
Planned: `waves.mjs` is a sub-state machine inside `live` (`wave → breather → … → boss → end`), with `dtMs` taken from the same `m.ms` stall-capped accumulation (T-03-07). The breather is a `m.ms`-based timer, skippable when every human is ready.

**Lifecycle lookup to replace** (`server/server.mjs` line 728):
```js
const lifecycle = room => MODES[room.mode].match ?? null;
```
→ `modeOf(room)` (`MODES[room.cur ?? room.mode]`) for rotation (RESEARCH Pattern 9). Also see Pitfall 2: lifecycle kinds are compared as strings.

**Warning:** `scoring(room)` (line 737) gates by phase; wave kills and pool deaths must use the same gate.

---

### `server/sim/botDirector.mjs` (modify, CRUD)

**Analog:** itself. Arena-aware spawn points and an `enemy wave-managed` option are added here.

**Current spawn-point hook** (see `sync` lines 88-100 above and `restart` line 142): `spawnPoint(team)` is the TDM spawn. For CTF, spawn from `arena.starts[team]`, passed in via options (`createBotDirector(sim, rng, { teamSize })` line 43), so the default TDM path is unchanged.

---

### `server/sim/roomSim.mjs` (modify, request-response)

**Analog:** itself.

**Bot creation with `farms` hard-coded** (lines 189-191):
```js
const ace = createAce({ id: bot.id, callsign: bot.name, group, hp, xp: BOT_XP, level, tier, lastKnown: group.position.clone(),
    waypoint: waypoint ?? flagWaypoint(rng, ground), patrol: flagPatrol(ground), farms: true, rally, quiet: true });
ace.tier = tier;
ace.team = bot.team; // its bullets never hit its own team (combat.mjs)
```
Change: `farms` becomes a per-bot option (default `true` keeps TDM). CTF bots pass `farms: false` (RESEARCH Pattern 1). `flagWaypoint`/`flagPatrol` are the TDM defaults; CTF passes its own `waypoint`/`patrol` from `arena.js`.

**Pickups wrapping** (lines 151-156): medkits extend `pickups()` the same way collectibles do. Stable per-item objects keep brain cooldowns.
```js
function pickups() {
    const src = world.pickups;
    let items = pickupItems.get(src);
    if (!items) {
        const wrap = list => (list ?? []).map(p => ({ position: p }));
        items = { collectibles: wrap(src.collectibles), markers: wrap(src.markers) };
```

**Import of shared geometry** (line 67): `import { FLAG, flagPatrol, flagWaypoint } from '../../src/net/teamFlag.js';` — CTF adds `src/net/arena.js` imports the same way.

---

### `server/server.mjs` (modify, controller)

**Analog:** itself.

**Score-on-death gate** (lines 855-862) — kills must stop scoring in CTF (RESEARCH Pitfall 1):
```js
function scoreDeath(room, victimKey, victimTeam, killerKey, byTeam, info = {}) {
    if (!scoring(room)) return;
    if (MODES[room.mode].teams && (victimTeam === 0 || victimTeam === 1)) room.score[byTeam === 0 || byTeam === 1 ? byTeam : 1 - victimTeam]++;
    const credited = tally(room, victimKey, victimTeam, killerKey, byTeam);
    if (credited) payXp(room, killerKey, info.xp, 'kill');
    awardMedals(room, victimKey, credited ? killerKey : null, info);
    checkLimits(room, killerKey);
}
```
Change: wrap the team-point line with `modeOf(room).killScore !== false`; keep `tally` (K/D stays).

**Log line for rules** (lines 731-735) — add a mode noun ("captures", "waves"):
```js
function rulesText(room) {
    const r = room.rules, min = r.timeLimitMs / 60000;
    return [`${r.scoreLimit} kills`, r.timeLimitMs > 0 ? `${+min.toFixed(2)} min` : 'no time limit', ...(MODES[room.mode].teams ? [`${r.teamSize} v ${r.teamSize}`] : []), `${r.maxHumans} humans`].join(' · ');
}
```

**Match XP at end** (`matchXp`, starts line ~793): the `payXp(room, key, xp, src)` ledger with `'kill'` / `'medal'` sources; add `'objective'` (capture, return, wave) and `'wave'` sources in the same style.

**Room tick** (`tickRoom`, line 1070): the empty-room TTL check is the first line:
```js
function tickRoom(room, now) {
    if (room.emptySince !== null && now - room.emptySince >= emptyRoomTtlMs) { rooms.delete(room.key); log(`✕ ${room.key} closed (empty)`); return; }
```
Planned: the objective engine ticks here by `modeOf(room).objective` after `advanceMatch`. The default rotation room is exempt from deletion (D-38).

**Room timer option** (line 112): `emptyRoomTtlMs = 30000` is the option to keep (D-38).

---

### `src/net/protocol.js` (modify, transform)

**Analog:** itself.

**MODES table** (lines 35-40) — add `ctf`, rewrite `coop`, add `rotation` as superset (RESEARCH Pattern 3 and 9):
```js
export const MODES = Object.freeze({
    tdm:   { label: 'Team deathmatch', pvp: true, enemies: true, hostAuthority: true, teams: true, serverBots: true, match: 'teams', levelCap: 3 },
    pvp:   { label: 'PvP',         pvp: true,  enemies: true,  hostAuthority: true, match: 'ffa' },
    coop:  { label: 'Co-op',       pvp: false, enemies: true,  hostAuthority: true },
    skies: { label: 'Shared skies', pvp: false, enemies: false, hostAuthority: false },
});
```
Planned CTF row: `{ label:'Capture the flag', pvp:true, enemies:true, hostAuthority:true, teams:true, serverBots:true, match:'teams', levelCap:3, objective:'ctf', killScore:false, defaults:{scoreLimit:3,timeLimitMs:600000} }`.

**Protocol version** (line 26): `export const PROTOCOL_VERSION = 12; // 12: server-run TDM bots, World Manifest` → bump to 13 (RESEARCH recommendation; `tests/mp-server.mjs` expects 12, Pitfall 10).

**Room caps** (line 99): `export const ROOM_CAPS = Object.freeze({ teamSize: 5, humans: 10 });`

**Rules cleaner** (lines 112-122) — extend additively with `wv`, `lw`, `df`, `rot`:
```js
export function cleanRules(raw, { caps = ROOM_CAPS, defaults = MATCH } = {}, mode) {
    const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const teams = !!MODES[mode]?.teams;
    const scoreLimit = clampInt(wireInt(r.sl), RULE_BOUNDS.scoreMin, RULE_BOUNDS.scoreMax, defaults.scoreLimit);
    const minutes = clampInt(wireInt(r.tl), 0, RULE_BOUNDS.minutesMax, null);
    const timeLimitMs = minutes === null ? defaults.timeLimitMs : minutes * 60000;
    const teamSize = teams ? clampInt(wireInt(r.ts), 1, caps.teamSize, caps.teamSize) : caps.teamSize;
    const most = teams ? Math.min(caps.humans, 2 * teamSize) : caps.humans;
    const maxHumans = clampInt(wireInt(r.mh), 1, most, most);
    return { scoreLimit, timeLimitMs, teamSize, maxHumans };
}
```
Rule: every new field goes through `clampInt(wireInt(...), min, max, default)` with a bounded range. `rot` needs a string path (`cleanRotation`, see `src/net/rotation.js`) and must not go through `wireInt`.

**Message table** (`MSG` line 186): each new message follows the existing one-line comment format `C→S { ... }` / `S→C { ... }`:
```js
HELLO: 'hello',       // C→S  { v, mode, room, name, seed, rules?: { sl, tl, ts, mh }, nem?, pilot? } — rules (cleanRules; tl in minutes, 0: none)
```
Add `FLAG`, `WAVE`, `MODE`, `READY`, `VOTE` in the same style.

---

### `src/net/arena.js` (new, config, transform)

**Analog:** `src/net/teamFlag.js` (shared pure data, `Object.freeze` table, pure helpers with a header that names both browser and server consumers).

**Pattern to copy** (`src/net/teamFlag.js` lines 1-12 and 15):
```js
/**
 * Team deathmatch flag geometry, shared by the browser (src/mp/flag.js builds and draws it) and the server's bots
 * (server/sim: every bot flies to it first after a spawn, then patrols around it).
 *
 *   FLAG                          where it stands and how big it is
 *   ...
 * Pure: no DOM, scene or registries; the random source and the ground height come from the caller.
 */
export const FLAG = Object.freeze({ x: 0, z: 0, pole: 110, clothW: 44, clothH: 26, patrolRadius: 700 });
```
Planned: `ARENAS = Object.freeze({ islands: { flags, starts, bounds, caution, routes } })` plus `zoneOf`, `baseSpawn` helpers. Data, not code (D-06): no three.js object creation at module load (Pitfall 3).

---

### `src/net/coopRun.js` (new, utility)

**Analog:** `src/net/teamFlag.js` (pure, caller supplies randomness) and `cleanRules` (bounded integer inputs).

**Planned exports:** `waveBudget(w, h)`, `composeWave()`, `gradeRun()`. Use the RESEARCH curve: `B(w) = B0 · (1 + 0.35·(w−1))^1.5` with `B0 = 2h+1`, lone wolf +1 pool life per human or ~10 % lighter. Keep it a table-driven pure function so `tests/mp-sim.mjs` can exercise it (COOP-03).

---

### `src/net/rotation.js` (new, utility)

**Analog:** `src/net/protocol.js` `cleanRules` (bounded clamp per field).

**Planned:** `cleanRotation()` (≤ 6 steps, `mode ∈ {tdm, ctf, coop}`, each step's rules through `cleanRules(raw, caps, stepMode)`), `DEFAULT_ROTATION` (TDM → CTF → co-op), and the string codec `rot=tdm.30.8.5,ctf.3.10.5,coop.6.0.5.0` (RESEARCH Pattern 10). Never accept `rotation`, `pvp`, `skies` as a step.

---

### `src/mp/ctf.js` (new, component, event-driven)

**Analog:** `src/mp/flag.js` (exact): hook-based start, THREE built inside a function (not at module load), radar blip hook.

**Imports pattern** (`src/mp/flag.js` line 13):
```js
import { FLAG, flagTopY } from '../net/teamFlag.js';
```

**Build inside a function, never at module load** (`src/mp/flag.js` lines 29-31):
```js
const ground = Math.max(heightAt(FLAG.x, FLAG.z), waterLevel);
g.position.set(FLAG.x, ground, FLAG.z);
```

**Start/hook pattern** (`src/mp/flag.js` lines 69-73):
```js
export function startFlag() {
    onHook('worldReady', build);
    onHook('frame', update);
    onHook('radarBlips', blips => blips.push({ wx: FLAG.x, wz: FLAG.z, color: '#ffffff', shape: 'square', label: '⚑ Flag' }));
}
```
Planned: `startCtf()` follows this shape. It gates its per-frame work on `curMode()` (`src/mp/modeState.js`), because `startFlag` runs for every mode today. Team flags use the same cloth/pole build with team colours; the carrier trail and hologram boundary are added here (D-02, D-05).

---

### `src/mp/waveHud.js` (new, component, event-driven)

**Analog:** `src/mp/match.js` results DOM (`pilotRow`, `rowList`, `showMatchEnd`) — `createElement` + `textContent` only (Phase 3/6 rules).

**Results row builder pattern** (`src/mp/match.js` lines 110-114):
```js
function rowList(cls, caption, rows, xp) {
    ...
    for (const r of rows) ol.append(pilotRow(r, { xp }));
```

**Medal chips rule** (`src/mp/match.js` lines 74-77): `medalsOf(m, key)` reads `m.medals[key]` after validating each entry, and returns a `{name, n}` list. Wave results reuse `medalsOf`; the team grade uses a large-letter element with `textContent`.

**Results entry** (`src/mp/match.js` lines 169-170, 192): `showMatchEnd(m, career)` builds the screen and calls `rowList('me-pilots', 'Pilots', humanRows(m, stats, xp), true)`. The co-op results screen adds a grade element above this list (D-28); the BOT badge is added in `pilotRow` for allied bots.

---

### `src/mp/rotationBuilder.js` (new, component, request-response)

**Analog:** `src/mp/rooms.js` `openRoomPicker` (line 67) — a `.menu-screen` dialog with `dialog.id`, a template, and `textContent`-filled rows.

**Dialog creation** (`src/mp/rooms.js` lines 73-77):
```js
dialog.id = 'mp-rooms'; dialog.className = 'menu-screen';
```

**Real buttons only** (RESEARCH Pattern 10): `session.js` drives any `.menu-screen` through `menuNavigate` (line 251), `menuActivate` (line 260), `menuBack` (line 270), `menuAdjust` (line 283). Blocks are `<button>` elements with ◀ ▶ ✕ controls; pointer events, not HTML5 DnD.

**Room row text** (`src/mp/rooms.js` lines 154-160): every value uses `textContent`:
```js
b.querySelector('.mp-room-title').textContent = `${r.label} · ${r.room}`;
b.querySelector('.mp-room-hint').textContent = MODE_HINT[r.mode] ?? '';
```

---

### `src/mp/modeState.js` (new, provider)

**Analog:** the load-time `MODES[net.mode]` reads that it replaces: `src/mp/index.js` (lines 58, 60, 66, 67, 99, 107, 112, 171, 202, 208), `src/mp/scoreboard.js` (52, 55, 56), `src/mp/match.js` (67 `ffa()`), `src/mp/careerLink.js` (60, 110), `src/mp/bots.js` (457). Planned: `curMode()` returns `MODES[room.cur ?? net.mode]`; `onModeChange(fn)` fires on `MODE` messages and `WELCOME.cur`.

---

### `src/mp/rooms.js` (modify, component)

**Analog:** itself.

**Rules line** (lines 56-61) — add mode nouns:
```js
function rulesLine(r) {
    const x = r.rules;
    if (!x || !MODES[r.mode]?.match) return '';
    const kills = `${x.sl} kill${x.sl === 1 ? '' : 's'}`, time = x.tl > 0 ? `${x.tl} min` : 'no time limit';
    return MODES[r.mode].teams ? `${kills} · ${time} · ${x.ts} v ${x.ts}` : `${time} · ${kills}`;
}
```
Planned: CTF uses `captures` for `sl`; co-op shows `waves · lone wolf`; rotation shows the current mode and what is left (D-34).

**Picker test coupling** (RESEARCH Pitfall 10): `tests/mp-browser.mjs` `pickerListsEveryMode` hard-codes the four labels, and `createRoomDialog` expects `['sl','tl','ts','mh']`. Update them in the same change.

---

### `src/mp/match.js` (modify, component)

**Analog:** itself.

**Human key and medal helpers** (lines 41, 74-77) — keep as-is; wave and cycle rows reuse `HUMAN_KEY` to filter AI rows:
```js
const HUMAN_KEY = /^p\d{1,9}$/;
```

**Human rows** (lines 122-128): `humanRows(m, stats, xp)` filters keys with `HUMAN_KEY` and caps at `LIMITS.maxPlayers`. Allied bots in co-op (D-28) are added with the BOT badge, not through this filter.

---

### `src/mp/coop.js`, `src/mp/plot.js` (modify, component)

**Analog:** itself.

Keep: boss paths in `plot.js` (`setHosting` boss/proxy code), `bosses.js`, `minions.js`, the `BOSS`/`BOSS_HIT`/`MINION_ACT` relay, and shared ground units in `coop.js` (`UNIT_HIT`, WELCOME `unitHp`) for the co-op ground objective (D-19).
Remove from MP: the quest/arc path (`QUEST`, `UNIT_SPAWN`, `startQuests`), D-18. Boss handover: `spawnBoss(kind, { hpMul })` gains an optional `hp` option (one line in `src/entities/bosses.js`; single-player unaffected) so a new host resumes at the server-held HP (D-25). Note: `src/mp/coop.js` and `src/mp/plot.js` were read only for the seams in RESEARCH; no line excerpts were extracted for them in this pass.

---

### `src/career/save.js` (modify, store)

**Analog:** itself.

**Store keys and format** (lines 24-25):
```js
export const CAREER_KEY = 'vibepilot_career', BACKUP_KEY = 'vibepilot_career_bak', CORRUPT_KEY = 'vibepilot_career_corrupt';
export const PREIMPORT_KEY = 'vibepilot_career_preimport';
```

**Sanitize builds a fresh object from known keys** (lines 96-103):
```js
export function sanitize(raw) {
    const r = obj(raw), s = obj(own(r, 'stats'));
    const xp = count(own(r, 'xp'), XP_MAX);
    const medals = {};
    for (const m of MEDALS) { const n = count(own(own(s, 'medals'), m.id)); if (n > 0) medals[m.id] = n; }
```
Planned: the `stats.coop` section (best grade per run length, lone-wolf flag) is whitelisted here (`own(...)` + clamp), and `applyDelta` (lines 148-172) adds to it. Never copy unknown keys.

**Delta amounts** (line 52): `amount()` — "finite and > 0, else 0" — use it for any new counter.

**Migration chain** (lines 131-137): a new section stays inside format 1 with defaults; `migrate` fills the missing section.

**Tests:** `tests/career.mjs` round-trip for `stats.coop` (sanitize, applyDelta, export/import).

---

## Shared Patterns

### Server-side cleaning of every client message
**Source:** `src/net/protocol.js` lines 112-122 (`cleanRules`), `cleanNemesis`, `cleanPilot` (03-SECURITY)
**Apply to:** every new C→S field: `rot`, `sl` for captures, `wv`, `lw`, `df`, ready/vote messages, `BOSS` record.
Pattern: parse with `wireInt`, clamp with `clampInt(value, min, max, default)`, default when not an object. Never trust a list the client sends (`cleanRotation` clamps the step count and mode whitelist).

### Scoring gate
**Source:** `server/server.mjs` line 737 (`scoring(room)`) and line 856 (`if (!scoring(room)) return;`)
**Apply to:** capture scoring, wave kills, pool deaths, artillery kills. Any score change must pass the same gate.

### Match clock for timers
**Source:** `server/server.mjs` lines 781-786 (`advanceMatch`, stall-capped `m.ms` accumulation)
**Apply to:** flag ground timer (30 s), parachute descent, stalemate (60 s), artillery cadence (3 s), breather (20 s), medkit lifetimes. Never `setTimeout` or `Date.now()` deltas for game time.

### Textcontent-only DOM
**Source:** `src/mp/rooms.js` lines 154-160, `src/mp/match.js` `pilotRow` / `rowList`
**Apply to:** all new `src/mp/*` UI (`ctf.js` HUD, `waveHud.js`, `rotationBuilder.js`). `innerHTML` only for static templates (as in `openRoomPicker` line 77-91).

### Menus usable by gamepad and touch
**Source:** `src/game/session.js` lines 251-283 (`menuNavigate`, `menuActivate`, `menuBack`, `menuAdjust`)
**Apply to:** `rotationBuilder.js`, Create-room additions, the wave vote. Use real `<button>` elements inside `.menu-screen`.

### No build-time three.js in MP modules
**Source:** `src/mp/flag.js` lines 69-73 (build on `worldReady` hook)
**Apply to:** `src/mp/ctf.js`, any new mesh. Pitfall 3: module-level THREE geometry changes the World Manifest hash.

### Brain stays untouched
**Source:** `src/sim/ace.js` lines 141, 268-279 (`applySafety`), 466-481 (`patrolPoint`)
**Apply to:** all objective logic in `server/sim/roles.mjs`, `flags.mjs`, `waves.mjs`. The only permitted brain change is an optional `world.arena` bound in `applySafety` (absent in SP, so `aceTrace` stays exact). Verify with the `aceTrace` browser test and the `sim-bench` checksum.

---

## No Analog Found

Files with no close match in the codebase (planner should use RESEARCH.md patterns instead):

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `server/sim/flags.mjs` (flag-state machine itself) | service | event-driven | No existing carried/falling/ground state machine; use RESEARCH Pattern 2 and Code Examples "Flag engine core" |
| Parachute descent / stalemate artillery (in `flags.mjs`) | service | event-driven | No existing falling-object or server-side damage path; the damage path reuses `BOT_FIRE` (RESEARCH Pattern 5) |
| `server/sim/roles.mjs` human-role inference (D-08) | service | transform | No human-role classifier exists; use RESEARCH "Human role inference" pseudo-code and the Pogamut CTF model (MEDIUM) |

---

## Metadata

**Analog search scope:** `server/`, `server/sim/`, `src/net/`, `src/sim/`, `src/mp/`, `src/career/`, `src/game/session.js`, `src/entities/bosses.js`, `tests/`
**Files scanned:** 25 (targeted reads; no full-file loads of files > 2,000 lines)
**Tracked-source gate:** all analog paths above were confirmed with `git ls-files` (tracked, not gitignored mirrors). New files do not exist yet.
**Pattern extraction date:** 2026-10-10
