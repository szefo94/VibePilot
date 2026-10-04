# Phase 3: Pilot Career and Match Loop - Pattern Map

**Mapped:** 2026-10-03
**Files analyzed:** 27 (new + modified)
**Analogs found:** 25 / 27

> D-09 override: the level cap is **3** (≈1.5× damage), not 5 as RESEARCH.md Pattern 7 / Code Examples say. Use `levelCap = 3` everywhere.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `src/career/catalog.js` (NEW, pure, server-imported) | config/utility | transform | `src/net/callsigns.js` (pure, shared browser+server) + `src/sim/*` lint block | role-match |
| `src/career/medals.js` (NEW, pure, server-imported) | service | event-driven | `src/game/progression.js` combo tracker (`_addKill`, lines 8-49) | partial |
| `src/career/save.js` (NEW) | store | file-I/O (localStorage) | `src/core/settings.js` (load/sanitize/set) + `src/core/storage.js` | exact |
| `src/career/career.js` (NEW) | service/store | event-driven | `src/ui/questHud.js` (onHook listener module) + `src/core/settings.js` listeners | role-match |
| `src/career/hash.js` or inline FNV copy | utility | transform | `src/net/hash.js` lines 15-23 (COPY, do not import) | exact |
| `src/ui/hangar.js` (NEW) | component | request-response (UI) | `src/mp/rooms.js` `openRoomPicker` dialog (lines 39-60) | role-match |
| `src/ui/careerStats.js` (NEW) | component | read-only render | `src/mp/match.js` `showMatchEnd` (templated HTML + `esc`) | role-match |
| `src/ui/insignia.js` (NEW) | utility (canvas draw) | transform | `src/mp/remotePlanes.js` `drawName` (lines 81-97) | role-match |
| `src/player/paint.js` (NEW) | utility (three.js build) | lazy build | `src/mp/remotePlanes.js` `buildPlane` + lazy `laserGeo ??=` (lines 31-48) | exact |
| `src/entities/models.js` (MOD: palette param) | model | build | itself, lines 256-275 | n/a |
| `src/game/progression.js` (MOD: `addXP(a, source)`, levelCap, `resetProgression`) | service | event-driven | itself lines 20-34 | n/a |
| `src/game/rules.js` (MOD: `levelCap: null`) | config | — | itself lines 5-14 | n/a |
| `src/game/hooks.js` (MOD: document `playerKill`, `matchPhase`) | utility | pub-sub | itself lines 1-19 | n/a |
| `src/combat/hits.js` (MOD: `runHooks('playerKill', …)`) | service | event-driven | `unitHit` hook usage | role-match |
| `src/combat/collision.js` (MOD: `damagePlayer(amount, source, attacker)`) | service | event-driven | itself line 69 | n/a |
| `src/entities/rival.js` (MOD: `b.userData.shooter = au`; nemesis callsign for first ace) | service | event-driven | itself lines 140-150 | n/a |
| `src/sim/ace.js` (MOD: optional `world.levelCap` in `skillOf`/`rewardAce`) | service (shared) | transform | itself lines 89-93, 489-500 | n/a |
| `src/ui/questHud.js` (MOD: export `radioSay`) | component | event-driven | its internal `say()` lines 23-31 | n/a |
| `src/ui/splash.js` / `index.html` / `src/game/session.js` (MOD: Hangar button) | config/route | request-response | `session.js` data-action dispatch lines 141-154 | exact |
| `src/mp/match.js` (REWRITE: phase HUD + results) | component | event-driven | itself | n/a |
| `src/mp/rooms.js` (MOD: Create-room dialog, rules in rows) | component | request-response | itself lines 39-60 (`.mp-new-room` form) | n/a |
| `src/mp/remotePlanes.js` (MOD: `buildPlane(slot, pilot)`, label `{rank,title,nemesis}`) | component | transform | itself lines 37-97 | n/a |
| `src/mp/scoreboard.js`, `src/mp/bots.js`, `src/mp/index.js` (MOD) | component | event-driven | `src/mp/index.js:117` `onNet(MSG.DOWN, …)` | role-match |
| `src/net/protocol.js` (MOD: MATCH rules object, `ROOM_CAPS`, MSG.MEDAL) | config | — | itself line 80 `MATCH = Object.freeze(...)` | n/a |
| `server/server.mjs` (MOD: phase state machine, ledger, rules/caps, pilot/nem) | controller | event-driven (tick) | itself lines 645-687 (`checkMatch`/`scoreDeath`/`tally`) | n/a |
| `server/sim/botDirector.mjs`, `server/sim/roomSim.mjs` (MOD: nemesis name, levelCap, no XP in warmup) | service | event-driven | `botDirector.restart()` lines 118-124 | n/a |
| `eslint.config.js` (MOD: block for `src/career/catalog.js`, `medals.js`) | config | — | `src/sim/**` block lines 19-37 | exact |
| `tests/career.mjs` (NEW) | test | batch | `tests/mp-server.mjs` `check()` line 18 | role-match |
| `tests/browser-probes.mjs`, `tests/mp-server.mjs`, `tests/mp-browser.mjs`, `tests/mp-sim.mjs` (MOD) | test | batch | themselves | n/a |

## Pattern Assignments

### `src/career/save.js` (store, localStorage I/O)

**Analog:** `src/core/settings.js` (load + sanitize + set) on top of `src/core/storage.js`.

Storage wrapper to import (`src/core/storage.js` lines 4-12) — never touch `localStorage` directly:
```javascript
export function storageGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return key in _memory ? _memory[key] : null; }
}
/** Returns false when the value could only be kept in memory. */
export function storageSet(key, value) { ... }
```
Load/sanitize pattern (`src/core/settings.js` lines 24-34) — copy the shape: parse in try/catch, start from frozen DEFAULTS, accept only same-typed keys, clamp numbers, validate enums against a table:
```javascript
function load() {
    let saved;
    try { saved = JSON.parse(storageGet(KEY) || '{}') || {}; } catch { saved = {}; }
    const loaded = { ...DEFAULTS };
    for (const [key, def] of Object.entries(DEFAULTS)) if (typeof saved[key] === typeof def) loaded[key] = saved[key];
    if (saved.muted === undefined && storageGet('vibepilot_muted') === '1') loaded.muted = true; // pre-settings mute key
    loaded.volume = Math.min(1, Math.max(0, loaded.volume));
    for (const [key, table] of Object.entries(ENUMS)) if (!Object.hasOwn(table, loaded[key])) loaded[key] = DEFAULTS[key];
    ...
}
```
- The legacy-key line (29) is the template for the v0 migration from `vibepilot_hs` (use `storageGetInt('vibepilot_hs', 0)`, storage.js lines 15-19).
- Add: backup key `vibepilot_career_bak`, `_corrupt`, migrate chain, delta-commit `flush()`, export/import code (RESEARCH Code Examples lines 433-439). Cosmetic ids validated with `Object.hasOwn(CATALOG_TABLE, id)` like ENUMS.
- Do NOT build the record at module load beyond reading storage (settings.js does `export const settings = load();` — acceptable, no three.js).

### `src/career/hash` (FNV-1a copy)

**Analog:** `src/net/hash.js` lines 15-23 — copy verbatim into `src/career/` (SP must not fetch `src/net/`, spNoMp probe):
```javascript
export function fnv1a32(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0');
}
```

### `src/career/catalog.js` (pure, shared with server)

**Analog:** `src/net/callsigns.js` (pure module shared by browser and server; header doc lists exports; `Object.freeze` tables):
```javascript
/**
 * Dogfighter callsign words ..., shared by the browser (...) and the server (names for its bots).
 *   CALLSIGN_FIRST · CALLSIGN_SECOND   20 + 20 words ...
 * Pure: no storage, no crypto; the random source comes from the caller (the server: the room's rng).
 */
export const CALLSIGN_FIRST = Object.freeze(['Red', 'Ghost', ...]);
```
- Contents: `RANKS` (20 names, RESEARCH line 469), `rankOf(xp)` from curve, `COSMETICS` (24 items with `unlockRank`), `MEDALS` (id, name, xp), `MP_BONUS = 1.5`, `WIN_BONUS = 1.0`, `DRAW_BONUS = 0.5` (D-16), `cleanPilot()`.
- Server will also need `CALLSIGN_FIRST × CALLSIGN_SECOND` + 7 SP ace callsigns (`src/entities/rival.js:66`) for `nem` validation; catalog may hold the SP ace list so the server needn't import rival.js.

### `src/career/medals.js` (pure, event-driven tracker)

**Analog:** combo window in `src/game/progression.js` lines 10-11, 43-49:
```javascript
export const COMBO_WINDOW = 5000, MAX_COMBO = 5, ...;
let combo = 0, lastKillAt = -Infinity, ...;
export function _addKill() {
    const now = performance.now();
    combo = now - lastKillAt <= COMBO_WINDOW ? combo + 1 : 1;
    lastKillAt = now;
    ...
}
```
Must be a factory (`createMedalTracker()`) with time passed in (`at`) — no `performance` global (lint block forbids it, like `src/sim`). API: `onKill({killer, victim, victimTier, victimHuman, weapon, at})`, `onDeath(victim)`, `awards()`.

### `eslint.config.js` (config)

**Analog:** the `src/sim/**` block, lines 19-37 — duplicate for `files: ['src/career/catalog.js', 'src/career/medals.js']`, and add them to the browser block's `ignores` (line 9):
```javascript
{
    files: ['src/sim/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: {} },
    rules: {
        'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
        'no-restricted-imports': ['error', { patterns: [{ regex: '^(?!\\./[\\w-]+\\.js$|...)', message: '...' }] }],
        'no-restricted-globals': ['error', 'document', 'window', 'localStorage', 'navigator', 'THREE', 'performance'],
    },
},
```

### `src/career/career.js` (ledger, hook listener)

**Analog:** `src/ui/questHud.js` lines 7-9, 40-45 (module subscribes with `onHook` at import, no core-loop edits):
```javascript
import { onHook } from '../game/hooks.js';
...
onHook('questEvent', (event, q) => { ... });
```
Hooks available (`src/game/hooks.js` lines 1-19): `worldReady`, `rivalDown (ace)`, `unitHit`, `playerDown`, `frame (rawDelta)`. Add `playerKill (target, weapon, xp)` and `matchPhase (phase, m)` to the doc comment block in the same format. Listener-list API style: `settings.js` lines 37-39 (`onSettingChange(fn)`) → `onCareerChange(fn)`.
- Flush on `pagehide` / `visibilitychange` hidden; `navigator.storage.persist()` only after a user gesture.

### `src/game/progression.js` (MOD)

**Analog:** itself, `addXP` lines 20-34. Wrap lines 25-29 (stat block) in `if (RULES.levelCap == null || state.level <= RULES.levelCap)`; add `source = 'other'` param and an optional career callback; add `resetProgression()` (level 1, xp 0, `xpToNextLevel` 100, multiplier 1, base HP/ammo from `src/config.js` / `src/state.js:17`). See RESEARCH Code Examples lines 382-402 (cap value = 3).

### `src/game/rules.js` (MOD)

Add one member to `RULES` (lines 5-13) with the trailing-comment style:
```javascript
    respawn: false,     // false: being shot down ends the run; true: game/respawn.js takes over
    levelCap: null,     // in-match level whose stats stop rising (null: no cap; tdm sets 3)
```

### `src/sim/ace.js` (MOD, shared brain, SP bit-exact)

Existing `skillOf` (lines 89-93):
```javascript
export function skillOf(ace, world) {
    const t = world.tier(ace);
    return Math.min(t.skillMax, t.skill + t.skillPerAce * ((ace.level ?? 1) - 1));
}
```
Replace `(ace.level ?? 1)` with `Math.min(ace.level ?? 1, world.levelCap ?? Infinity)`; same guard on HP gain in `rewardAce` (line 489+). Optional world member pattern = existing `fallbackTarget`/`onMoved`. Verify with `npm run test:browser -- aceTrace`.

### `src/entities/rival.js` (MOD: nemesis attribution)

Insertion point, lines 142-149 — add `b.userData.shooter = au;` beside `b.userData.damage = damage;`; reset `shooter = null` in `spawnEnemyBullet` (pooled). No Math.random draws.

### `src/combat/collision.js` (MOD)
`export function damagePlayer(amount, source)` (line 69) → `(amount, source, attacker = null)`; record last ace attacker `{ callsign, at }`.

### `src/ui/questHud.js` (MOD: export radio callout)

Internal `say(speaker, text)` lines 23-31 already handles phone queueing; add `export function radioSay(speaker, text) { say(speaker, text); }` (speaker = `{ name, role, color }`).

### `src/ui/hangar.js` (component, modal dialog)

**Analog:** `src/mp/rooms.js` `openRoomPicker` lines 39-60 — Promise-returning modal, inert-ing covered menus, `menu-screen` class, ARIA dialog:
```javascript
export function openRoomPicker({ canClose = false } = {}) {
    return new Promise(done => {
        const covered = [...document.querySelectorAll('#start-menu, #paused')].filter(el => !el.inert);
        for (const el of covered) { el.inert = true; el.style.visibility = 'hidden'; }
        const dialog = document.createElement('div');
        dialog.id = 'mp-rooms'; dialog.className = 'menu-screen';
        dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', 'mp-rooms-title');
        dialog.innerHTML = `<h2 id="mp-rooms-title">Choose a room</h2> ... <div class="menu-buttons menu-row">...</div><div class="menu-hint">...</div>`;
```
- Preview renderer/scene/geometry built on open (after `worldReady`), disposed + `forceContextLoss()` on close. Hangar button disabled until `worldReady`.
- Button wiring: `index.html` lines 146-148 start-menu `menu-buttons` + `src/game/session.js` lines 142-153 dispatch:
```javascript
    else if (action === 'settings') openSettings();
    // add: else if (action === 'hangar') openHangar();
```

### `src/ui/careerStats.js` / results screen in `src/mp/match.js`

**Analog:** `src/mp/match.js` lines 10-37 — DOM element created at module load (hidden), `esc()` for templated HTML, countdown via `setInterval` 250 ms:
```javascript
const el = document.createElement('div');
el.id = 'match-end'; el.hidden = true; el.setAttribute('role', 'status');
document.body.appendChild(el);
...
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
export function showMatchEnd(m) {
    const team = TEAMS[m.winner], ...   // PITFALL 4: crashes on winner === null (draw) — must handle
```
Event wiring (lines 41-46) to rewrite for phases `warmup|live|sudden|end`; on `live` call `resetProgression()`:
```javascript
export function startMatches() {
    onNet('online', m => { net.scoreLimit = m.scoreLimit ?? null; if (m.match) showMatchEnd(m.match); else hideMatchEnd(); });
    onNet(MSG.MATCH, m => { if (m.phase === 'end') showMatchEnd(m); else { hideMatchEnd(); ... } });
}
```
Name resolution helper `nameOf(key)` (lines 15-19) is reusable for itemised XP rows.

### `src/ui/insignia.js` + label changes in `src/mp/remotePlanes.js`

**Analog:** `buildLabel`/`drawLabel`/`drawName` (remotePlanes.js lines 55-97). Extend options `{ bot = false, stars = 0 }` → add `rank, title, nemesis`; canvas is 512×160, name at y 52, HP bar y 100-140 (title needs a taller canvas). Badge drawing to copy for insignia/skull:
```javascript
ctx.fillStyle = 'rgba(150,150,150,0.35)'; ctx.fillRect(x, 34, badgeW, 36);
ctx.font = 'bold 28px sans-serif'; ctx.fillStyle = '#bdbdbd'; ctx.fillText('BOT', x + 8, 53); x += badgeW + 10;
if (stars) { ctx.font = '34px sans-serif'; ctx.fillStyle = '#e6c25a'; ctx.fillText(stars, x, 53); }
```
`insignia.js` exports `drawInsignia(ctx, rank, x, y, size)` (canvas only; no three.js at load).

### `src/player/paint.js` + `src/entities/models.js` (lazy three.js)

**Analog:** `src/mp/remotePlanes.js` lines 31-48 (lazy, cached materials; comment explains uuid draws):
```javascript
const bodyMats = new Map(); // colour → material
// Made with the first remote plane, not at module load (a uuid draw there would shift the seeded ?seed= map stream)
let laserGeo = null, laserMat = null;
function buildPlane(slot) {
    const color = colorOf(slot);
    if (!bodyMats.has(color)) bodyMats.set(color, kitMaterial({ color, metalness: 0.25, roughness: 0.6 }));
    const mat = bodyMats.get(color), g = new THREE.Group();
    for (const geo of [playerFuselageGeo, playerWingGeo(-1), playerWingGeo(1), playerTailGeo]) g.add(new THREE.Mesh(geo, mat));
    laserGeo ??= new THREE.BufferGeometry()...;
```
models.js palette to parametrise (line 258), with the per-side cache idiom (`playerWings[s] ??= shared([...])`, lines 268-273):
```javascript
const PL_WHITE = 0xc9d0d8, PL_GREY = 0x98a2ad, PL_BLUE = 0x1f4fa0, PL_DARK = 0x2a3038;
export const playerFuselageGeo = shared([ side(..., PL_WHITE, {}), ... ]);
export const playerWingGeo = s => playerWings[s] ??= shared([ wing(..., PL_WHITE, -0.12), ... ]);
```
Rule: default palette still built at load in the same order/count; variants built via `playerPlaneGeos(palette)` only after `worldReady`. Remote planes get untinted material + white team band tinted by `colorOf('t0'|'t1')`.

### `src/mp/rooms.js` (MOD: Create-room dialog)

Extend the existing `.mp-new-room` form (lines 51-56) with score limit, time limit, pilots/team, max humans; clamp to `caps` from `/rooms`. Rule hints follow `MODE_HINT` (lines 15-20). URL building in `roomUrl` (lines 26-34) — rules must reach the creating HELLO (e.g. query params read by `net.js`).

### `src/mp/index.js` / `bots.js` (MOD: nemesis + career MP)
Pattern at `src/mp/index.js:117` and `src/mp/bots.js:471,480`:
```javascript
onNet(MSG.DOWN, ({ id, by, bot, col }) => { ... });           // id === net.id && bot && !col → tally[bot]++
onNet(MSG.BOT_DOWN, m => { ... });                            // m.by === net.id → kill stat; name === nemesis → bonus
```
Set `setRules({ levelCap: 3 })` for team modes here.

### `server/server.mjs` (controller, tick state machine)

**Analog (to replace):** lines 645-687:
```javascript
const matchTimers = new Set();
const matchEnd = room => ({ phase: 'end', winner: room.match.winner, score: room.match.score, stats: room.match.stats, restartIn: ... });
function checkMatch(room) {
    if (!MODES[room.mode].teams || room.match || Math.max(...room.score) < match.scoreLimit) return;
    room.match = { winner: ..., score: [...room.score], stats: { ...room.stats }, restartAt: Date.now() + match.restartMs };
    broadcast(room, MSG.MATCH, matchEnd(room));
    log(paint('1;33', `★ ${room.match.winner ? 'Blue' : 'Red'} wins ${room.score.join(' : ')}`) + paint('2', ` · ${room.key}`));
    const timer = setTimeout(() => {
        ...
        room.match = null; room.score = [0, 0]; room.stats = {};
        room.director?.restart();
        broadcast(room, MSG.SCORE, { score: room.score, stats: room.stats });
        broadcast(room, MSG.MATCH, { phase: 'start', limit: match.scoreLimit });
        for (const c of room.players.values()) { c.alive = true; send(c, MSG.SPAWN, placeAtSpawn(c)); }
    }, match.restartMs);
```
The restart body becomes `enterPhase(room, 'warmup')`; skeleton `advanceMatch` in RESEARCH lines 417-431, called from `tickRoom` (line 821). Remove `matchTimers` from `close()` (line 893).
- `room.match` truthiness sites to convert: line 278 (WELCOME), 614 (`BOT_DOWN` host path), 671 (`scoreDeath`).
- Join limits (lines 264, 272) → room's `maxHumans`/`teamSize`; rules-on-create mirrors bench `bts` at line 261:
```javascript
if (bench && benchTeamSize > 0 && Number.isInteger(m.bts) && m.bts >= 1 && m.bts <= benchTeamSize) room.teamSize = m.bts;
```
- `/rooms` row (line 118) `max: LIMITS.maxPlayers` → room's max, add `rules`, top-level `caps`.
- Logging: `log(paint(...))`; never throw — `handle()` is wrapped (line 863).

### `src/net/protocol.js` (MOD)
Line 80 `export const MATCH = Object.freeze({ scoreLimit: 25, restartMs: 15000 });` → `{ scoreLimit: 30, timeLimitMs: 480000, warmupMs: 15000, resultsMs: 20000, suddenDeathMs: 120000 }`; add `export const ROOM_CAPS = Object.freeze({ teamSize: 5, humans: 10 });`; update MSG.MATCH doc comment (line 181). Keep `PROTOCOL_VERSION = 12`.

### Tests

`tests/mp-server.mjs` harness (line 18) and server options (line 230):
```javascript
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };
const msrv = await startMpServer({ port: 0, log: () => {}, match: { scoreLimit: 2, restartMs: 300 } });
```
Replace `match` options in lines 230, 482, 802 with the new shape (`warmupMs: 0, scoreLimit: 1000, timeLimitMs: 0` for non-lifecycle sections; small values for lifecycle). `tests/career.mjs` (new) copies the `check` harness and imports the pure modules directly.
Browser probes: copy `recordAceTrace` setup (browser-probes.mjs lines 37-44) — `localStorage.clear()` before `goto`, `await worldReady(page)`, then `page.evaluate(async () => { const m = await import('./src/...'); })`. New probes clear `vibepilot_career*` at start and end.

## Shared Patterns

### Never-throw persistence
**Source:** `src/core/storage.js` lines 1-19, `src/core/settings.js` lines 24-34. **Apply to:** save.js, career.js, hangar.js. Any parse failure → defaults + `console.warn`, one notification.

### Lazy three.js construction (seed safety)
**Source:** `src/mp/remotePlanes.js` lines 33-34 comment + `??=` caches. **Apply to:** paint.js, hangar.js, insignia textures, team band, decals, remote trails. Nothing three.js at module load in any SP-loaded new module.

### SP/MP split
Career code under `src/career/` and `src/ui/`; never import `src/net/` or `src/mp/` from them (spNoMp probe). MP consumes career via imports from `src/mp/*`.

### HTML safety
**Source:** `esc` in `src/mp/match.js` line 20. **Apply to:** results, stats, hangar, room rows, import confirm. Or use `textContent`.

### Hook-based wiring
**Source:** `src/game/hooks.js` lines 18-19 (`onHook`/`runHooks`). New hooks documented in the header table.

### Server validation
Only known fields read from HELLO; clamp integers; ids checked against catalog sets; names against callsign pools (`src/net/callsigns.js` lines 11-12).

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| Export/import code in `src/career/save.js` | utility | transform | No base64/UTF-8 codec in repo; use RESEARCH Code Examples lines 433-439 |
| Hangar preview renderer (second WebGLRenderer) | component | render | No secondary renderer exists; follow RESEARCH "Alternatives Considered" (dispose + `forceContextLoss`) |

## Metadata

**Analog search scope:** src/core, src/game, src/mp, src/net, src/ui, src/entities, src/sim, server/, tests/, eslint.config.js, index.html
**Files scanned:** ~20
**Pattern extraction date:** 2026-10-03
