# Phase 1: Server-Run Bots in TDM - Pattern Map

**Mapped:** 2026-10-02
**Files analyzed:** 26
**Analogs found:** 24 / 26

Branch reminder: rows marked **[master]** are committed in `C:\Programowanie\VibePilot-master` and then merged into multiplayer. Rows marked **[mp]** go on `multiplayer` only.

## File Classification

| New/Modified File | Branch | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|---|
| `src/sim/rng.js` (new) | master | utility | transform | `src/debug/seed-random.js` (lines 5-19) | exact (same algorithm) |
| `src/sim/heightField.js` (new) | master | utility | transform | `src/world/terrain.js` `sample`/`heightAt` (129-144) | exact (move) |
| `src/sim/combatRules.js` (new) | master | utility | transform | `src/combat/damage.js` `canDamageGround` (21-27), `src/combat/enemyBullets.js` (21-38) | exact (move) |
| `src/sim/hash.js` (new) | master | utility | transform | none (FNV-1a, RESEARCH) | no analog |
| `src/sim/ace.js` (new) | master | service (AI brain) | event-driven step | `src/entities/rival.js` (whole file, 732 lines) | exact (extract) |
| `src/sim/aceMissile.js` (new) | master | service | step | `src/entities/rival.js` `turnToward`/`updateRivalMissiles` (~531) | exact (extract) |
| `src/sim/callsigns.js` or pure names module (new) | master | config/utility | transform | `src/mp/callsigns.js` (7-8) | exact |
| `src/entities/rival.js` (modify) | master | adapter | event-driven | itself (lines 48-60 `setRivalTargets` pattern) | exact |
| `src/world/terrain.js` (modify) | master | service | transform | itself | exact |
| `src/combat/enemyBullets.js` (modify) | master | service | transform | itself (21-38) | exact |
| `src/combat/damage.js` (modify) | master | utility | transform | itself (21-27) | exact |
| `eslint.config.js` (modify) | master | config | — | itself (block for `src/**/*.js`) | exact |
| `tests/sim-headless.mjs` (new) | master | test | batch | `tests/mp-server.mjs` (1-12 check helper) | role-match |
| `tests/browser-probes.mjs` `aceTrace` probe (modify) | master | test | batch | `fixedStep` probe (257-270) | exact |
| `tests/fixtures/ace-trace-*.json` (new) | master | fixture | — | none | no analog |
| `src/net/protocol.js` (modify: v12, MSG, MODES.tdm.serverBots, FLAG/flagWaypoint, BOT constants) | mp | config | — | itself (21-95) | exact |
| `server/server.mjs` (modify: tick accumulator, BOT_HIT, UNIT_HIT hp, POST /world, empty TTL, botCount) | mp | controller | request-response + tick | itself | exact |
| `server/world.mjs` (new) | mp | service | file-I/O (HTTP upload) + CRUD | `server/server.mjs` HTTP handler (65-73) + `UNIT_HIT` (213-222) | role-match |
| `server/sim/roomSim.mjs` (new) | mp | service | fixed-step batch | `server/server.mjs` `tick()` (~355-365) + `src/mp/bots.js` host loop | role-match |
| `server/sim/botDirector.mjs` (new) | mp | service | event-driven | `src/mp/bots.js` host section (`teamBots`, reconcile, respawn; 47-60) | role-match |
| `src/mp/worldManifest.js` (new) | mp | service | file-I/O (upload) | `src/mp/coop.js` (unit id numbering 42-43, netSend 53) | partial |
| `src/mp/bots.js` (modify: TDM view/proxy only) | mp | component | streaming (SNAP) | `src/mp/remotePlanes.js` `sampleAt` (113+) | exact |
| `src/mp/remotePlanes.js` `buildLabel` (modify) | mp | component | — | itself (48-70) | exact |
| `src/mp/scoreboard.js` (modify) | mp | component | — | itself (30, 36) | exact |
| `src/mp/coop.js` (modify: reconcile hp) | mp | component | event-driven | itself (53-55) | exact |
| `tests/mp-sim.mjs` (new) | mp | test | batch | `tests/mp-server.mjs` | role-match |
| `tests/mp-server.mjs` (modify: TTL 0, bots counts) | mp | test | — | itself (238, 232) | exact |

## Pattern Assignments

### `src/sim/rng.js` (utility)
**Analog:** `src/debug/seed-random.js` lines 9-17. Copy the arithmetic verbatim into a factory; keep the classic script (it cannot import).
```js
let s = seed;
Math.random = function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
```
Target: `export function mulberry32(seed) { let s = (seed >>> 0) || 1; return () => { ...same body... }; }`.

### `src/sim/heightField.js`
**Analog:** `src/world/terrain.js` lines 129-144. Move with identical arithmetic; make `fields` a parameter; keep `lerp` order.
```js
function sample(f, x, z) {
    const gx = (x - f.x0) / TERRAIN.cell, gz = (z - f.z0) / TERRAIN.cell;
    if (gx < 0 || gz < 0 || gx > f.nx - 1 || gz > f.nz - 1) return null;
    const i = Math.min(f.nx - 2, Math.floor(gx)), j = Math.min(f.nz - 2, Math.floor(gz)), tx = gx - i, tz = gz - j, n = f.nx;
    return lerp(lerp(f.h[j * n + i], f.h[j * n + i + 1], tx), lerp(f.h[(j + 1) * n + i], f.h[(j + 1) * n + i + 1], tx), tz);
}
export function heightAt(x, z) {
    let best = -Infinity;
    for (const f of fields) { const v = sample(f, x, z); if (v !== null && v > best) best = v; }
    return best === -Infinity ? groundLevel : Math.max(groundLevel, TERRAIN.surface + best);
}
```
`terrain.js` then: `export const heightAt = (x, z) => heightAtFields(fields, x, z);` plus `export const terrainFields = () => fields;`. `TERRAIN.cell`/`surface` move into the sim module (or config.js) and terrain.js imports them.

### `src/sim/combatRules.js`
**Analog 1:** `src/combat/damage.js` lines 21-27 — becomes `canDamageUnit(unit, weapon)` over a plain `{hp, protector, bombOnly}` shape; `canDamageGround(gu, w)` delegates with `gu.userData`.
```js
export function canDamageGround(gu, weapon) {
    const ud = gu.userData;
    if (!(ud.hp > 0)) return false;
    if (ud.protector && ud.protector.userData.hp > 0) return false;
    if (ud.bombOnly && weapon !== 'bomb' && weapon !== 'napalm') return false;
    return true;
}
```
**Analog 2:** `src/combat/enemyBullets.js` lines 26-38 — extract into `aimEnemyBullet(from, aimPoint, targetFwd, targetSpeed, rng, outDir)`. Keep the three draws in x, y, z order; `plane.quaternion`/`state.speed` become parameters; `Math.random` becomes `rng` (SP passes `() => Math.random()`).
```js
const dist = Math.sqrt(fromPos.distanceToSquared(targetPos));
const travelTime = dist / enemyBulletSpeed;
_sv1.set(0, 0, 1).applyQuaternion(plane.quaternion).multiplyScalar(state.speed * travelTime * ENEMY_AIM_ACCURACY).add(targetPos);
const spread = dist * (1 - ENEMY_AIM_ACCURACY) * 0.4;
_sv1.x += (Math.random() * 2 - 1) * spread;
_sv1.y += (Math.random() * 2 - 1) * spread * 0.5;
_sv1.z += (Math.random() * 2 - 1) * spread;
_sv1.subVectors(_sv1, b.position).normalize();
```

### `src/sim/ace.js`, `src/sim/aceMissile.js` (brain)
**Analog:** `src/entities/rival.js`. Import block (lines 23-47) shows everything that must be cut; only the `../config.js` line (23) survives, plus `import { MathUtils, Quaternion, Vector3, Object3D } from '../../three.module.min.js';` replacing the `THREE` global. Dependency-to-`world.*` mapping is in RESEARCH § Pattern 1 tables (lines 223-260). The injection pattern to generalise already exists at lines 48-60:
```js
const localTarget = {
    id: 'local', local: true, position: plane.position, quaternion: plane.quaternion,
    get speed() { return state.speed; }, get alive() { return !state.isGameOver && !state._playerDown; }, get flares() { return state.flareTimer > 0; },
};
let targetsFn = () => [localTarget], remoteHit = null, trafficFn = () => [];
export function setRivalTargets(targets, onRemoteHit, traffic) { targetsFn = targets || (() => [localTarget]); remoteHit = onRemoteHit || null; trafficFn = traffic || (() => []); }
```
Rules: no module-level state or side effects (rival.js line 105 `document.getElementById` must not move); callbacks synchronous at the original call sites; all `Math.random` → `world.rng()` in the same order (hazard map RESEARCH line 262); every `rivalSkill()` → `world.tier(ace)`. Module header JSDoc style: copy rival.js lines 1-22 doc block format.

### `src/entities/rival.js` (SP adapter)
Keep public exports unchanged (importers: `ai.js`, `gameOver.js`, `input.js`, `ui/minimap.js`, `ui/rivalHud.js`, `mp/bots.js`). Build `spWorld` per RESEARCH Code Examples (lines 437-446). `generateUUID()` stays in the adapter at the same point.

### `src/sim/callsigns` (pure names)
**Analog:** `src/mp/callsigns.js` lines 7-8 (`FIRST`, `SECOND` arrays, 20×20). Move the arrays into a pure module (no `storage.js`, no `crypto`); `src/mp/callsigns.js` re-imports them. Server picks with room rng, unique, not equal to any human name.

### `eslint.config.js`
**Analog:** existing block structure:
```js
{
    files: ['src/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.browser, THREE: 'readonly' } },
    rules: { 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }] },
},
```
Add a later block `files: ['src/sim/**/*.js']` with `globals: {}` (no browser), `no-restricted-imports` `patterns: [{ regex: '^(?!\\./|\\.\\./config\\.js$|\\.\\./\\.\\./three\\.module\\.min\\.js$)', message: ... }]` and `no-restricted-globals` for `document`, `window`, `THREE`, `performance`, `localStorage`.

### `tests/sim-headless.mjs`, `tests/mp-sim.mjs`
**Analog:** `tests/mp-server.mjs` lines 1-12:
```js
// Multiplayer server tests (server/server.mjs + src/net/protocol.js). No browser needed.
//   npm run test:mp
let failures = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };
```
End with `process.exit(failures ? 1 : 0)` as that file does. RNG parity: run `src/debug/seed-random.js` via `node:vm` with a fake `location`/`crypto`/`window`. Lint boundary: `new ESLint().lintText(src, { filePath: 'src/sim/x.js' })`. Add npm scripts beside `test:mp`.

### `tests/browser-probes.mjs` — `aceTrace` probe
**Analog:** `fixedStep` probe, lines 257-270:
```js
async fixedStep(page) {
    await worldReady(page);
    return page.evaluate(async () => {
        const { state } = await import('./src/state.js');
        const { simulate } = await import('./src/game/simulation.js');
        const { plane } = await import('./src/player/plane.js');
        state.isPaused = true; // freeze the real loop; drive the simulation directly
```
Load `?seed=N&invulnerable` without `autostart`; in one evaluate re-seed `Math.random`, spawn the ace, loop `simulate(1)`, record every 30 steps; compare with `tests/fixtures/ace-trace-*.json`. Commit probe + fixture BEFORE extraction.

### `src/net/protocol.js`
**Analog:** itself. Bump `export const PROTOCOL_VERSION = 11; // 11: ...` to 12 with a comment in the same style. Add `serverBots: true` to `MODES.tdm`. New constants as `Object.freeze({...})` with trailing comments, like `LIMITS`/`VALIDATION`. Pure helpers take `random = Math.random`, like:
```js
export function teamRespawn(team, random = Math.random) {
    const a = random() * Math.PI * 2, d = random() * 250, h = (team ? Math.PI : 0) + (random() - 0.5) * 0.8;
    const p = [Math.cos(a) * d, TEAM_Y + random() * 20, (team ? TEAM_Z : -TEAM_Z) + Math.sin(a) * d].map(v => +v.toFixed(2));
    return { p, q: [0, +Math.sin(h / 2).toFixed(4), 0, +Math.cos(h / 2).toFixed(4)] };
}
```
`flagWaypoint(rng, groundY)` and FLAG geometry move here from `src/mp/flag.js` in this shape.

### `server/server.mjs`
- **Options:** add `emptyRoomTtlMs` to the `startMpServer({...} = {})` destructure (line 41).
- **Tick:** extend `tick()` (around line 355):
```js
function tick() {
    const now = Date.now();
    for (const room of rooms.values()) {
        room.tick++;
        for (const c of room.players.values()) if (!c.alive && now >= c.respawnAt) send(c, MSG.SPAWN, placeAtSpawn(c, true));
        const players = [...room.players.values()].map(c => ({ id: c.id, p: c.p, q: c.q, s: c.s, hp: c.hp, mh: c.mh ?? 100, f: c.alive ? c.f : 0, alive: c.alive }));
        const msg = encode(MSG.SNAP, { tick: room.tick, time: now, players });
        for (const c of room.players.values()) if (c.ws.readyState === c.ws.OPEN) sendRaw(c, msg);
    }
}
```
Insert the 60 Hz accumulator (`room.sim.advance(performance.now())`) before building SNAP, and add `bots`, `m`, `fx` to the same encoded object. Skip when `room.players.size === 0`.
- **Validation pattern** for new `BOT_HIT` handling — copy `MSG.HIT` (205-212): guard clauses with early `return`, `Math.min(cap, Math.max(0, +m.dmg || 0))`, team check `if (mode.teams && target.team === c.team) return;`.
- **UNIT_HIT** (213-222): keep the guard line; replace damage log with unit table hp; broadcast to everyone (drop the `c` exclude arg) with `hp`.
- **Empty room:** line 154 `if (!room.players.size) rooms.delete(room.key);` → schedule delete after TTL.
- **botCount** (line 46) → real `room.sim` bot count.
- **HTTP route:** add `POST /world` next to `/rooms` and `/health` (lines 72-73) using the same `res.writeHead(..., { 'Access-Control-Allow-Origin': '*' })` style; delegate to `server/world.mjs`.
- **Bot kill scoring:** reuse the `BOT_DOWN` body (lines ~283-292: `tally(room, \`b:${name}\`, team, killer, byTeam); checkMatch(room);`) but called from RoomSim, not from a host message.

### `server/world.mjs`, `server/sim/roomSim.mjs`, `server/sim/botDirector.mjs`
**Module style analog:** sibling server modules `server/geo.mjs`, `server/dashboard.mjs` (header comment, named exports, factory functions). Import shared code only from `../src/sim/*.js`, `../src/net/protocol.js`, `../src/config.js` (same relative-import style as server.mjs line 27). No flight math in `server/` (anti-pattern: >100 lines).
- `botDirector.mjs` takes behaviour from `src/mp/bots.js` host section (lines 47-60 constants, `teamBots` Map shape `{ id, team, name, au, respawnAt, target }`): replace `BOT_RESPAWN_MS = 8000` with `LIMITS.respawnMs`, `BOT_NAMES` with pure callsigns, `BOT_XP = 100` keep. Slots `['hard','medium','medium','easy','easy']`; keep level on respawn (D-16); `MAX_CHASERS = 2`.
- `roomSim.mjs`: bot body = bare `Object3D`; `world` adapter with `tier: ace => ace.tier`, `rng: room.rng`, `heightAt` from manifest; pose history rings for players and bots; target-favouring two-sample hit test.

### `src/mp/worldManifest.js`
**Analog:** `src/mp/coop.js` unit numbering lines 42-43 (`g${i}` over `groundUnits`, `a${i}` over `airUnits.filter(a => !a.proxy)`) and its send pattern line 53 `netSend(MSG.UNIT_HIT, { n: id, dmg: r(amount, 2), w: weapon });`. Run on the `worldReady` hook (`src/game/hooks.js`). Upload with `fetch(POST, { headers: { 'Content-Type': 'text/plain' } })`.

### `src/mp/bots.js` (view/proxy)
Delete TDM host path (`reconcileTeams`, `teamBots`, `shareBots` for teams, `hostKiller`). Interpolate with the shared clock, like players (`src/mp/remotePlanes.js` `sampleAt(samples, serverNow() - 100, group)`), replacing `INTERP_DELAY = 150` local time. Keep pvp/coop host aces (D-13).

### `src/mp/remotePlanes.js` `buildLabel` / `src/mp/scoreboard.js`
`buildLabel(name, slot)` (48-56) → `buildLabel(name, slot, { bot, stars } = {})`, stored on `label`; draw in `drawLabel` after `ctx.fillText(label.name, 263, 52, 470);` a smaller grey `BOT` + stars. Scoreboard line 36 replaces `<span class="sb-bot">bot</span>` with badge + stars; line 30 sort `b.k - a.k || a.d - b.d || name` — D-04 says "sorted by score"; keep one mixed list per team.

## Shared Patterns

### Input validation (server)
**Source:** `server/server.mjs` 205-222. Guard-and-return, clamp numbers, never throw, never reply with errors. Apply to BOT_HIT, UNIT_HIT, WORLD_HASH, POST /world, FIRE flare.

### Injected randomness
**Source:** `protocol.js` `teamRespawn(team, random = Math.random)`. Every shared function that draws takes an rng param; server passes room mulberry32, SP passes `() => Math.random()`.

### Test output
**Source:** `tests/mp-server.mjs` line 11 `check()`; `PASS name {json}` / `FAIL`, non-zero exit.

### Conventions
4-space indent, named exports, UPPER_SNAKE constants near module, `_`-prefixed module scratch vectors, `// --- Section ---` markers, JSDoc on contracts.

## No Analog Found

| File | Role | Reason |
|---|---|---|
| `src/sim/hash.js` | utility | No hashing exists; use FNV-1a 32 per RESEARCH Pattern 4 |
| `tests/fixtures/ace-trace-*.json` | fixture | No fixtures dir yet; generated by the `aceTrace` probe |

## Metadata
**Analog search scope:** `src/entities`, `src/world`, `src/combat`, `src/mp`, `src/net`, `src/debug`, `server/`, `tests/`, `eslint.config.js`
**Pattern extraction date:** 2026-10-02
