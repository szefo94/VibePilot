---
phase: 01-server-run-bots-in-tdm
reviewed: 2026-10-03T04:12:33Z
depth: standard
files_reviewed: 35
files_reviewed_list:
  - eslint.config.js
  - package.json
  - server/server.mjs
  - server/sim/airframe.mjs
  - server/sim/botDirector.mjs
  - server/sim/combat.mjs
  - server/sim/roomSim.mjs
  - server/world.mjs
  - src/combat/damage.js
  - src/combat/enemyBullets.js
  - src/entities/rival.js
  - src/mp/bots.js
  - src/mp/callsigns.js
  - src/mp/coop.js
  - src/mp/flag.js
  - src/mp/index.js
  - src/mp/remoteFx.js
  - src/mp/remotePlanes.js
  - src/mp/scoreboard.js
  - src/mp/worldManifest.js
  - src/net/callsigns.js
  - src/net/hash.js
  - src/net/protocol.js
  - src/net/teamFlag.js
  - src/sim/ace.js
  - src/sim/aceMissile.js
  - src/sim/combatRules.js
  - src/sim/heightField.js
  - src/sim/rng.js
  - src/world/terrain.js
  - tests/browser-probes.mjs
  - tests/mp-browser.mjs
  - tests/mp-server.mjs
  - tests/mp-sim.mjs
  - tests/sim-headless.mjs
findings:
  critical: 3
  warning: 9
  info: 3
  total: 15
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-10-03T04:12:33Z
**Depth:** standard
**Files Reviewed:** 35
**Status:** issues_found

## Summary

I reviewed the diff `074616f..HEAD`, which covers the server-run TDM bots (RoomSim, BotDirector, combat), the World Manifest upload and unit table, protocol v12, the shared `src/sim/` brain extraction, and the client display and proxy code. I spent most of the time on the server trust boundary, because the server now feeds client-reported data straight into its own simulation.

There are three blockers, and two were reproduced with scripts:

1. **One STATE message can break every bot in a room.** STATE.s (speed) and STATE.q (orientation) are never range-checked. A single report with `s: 1e308` turns all bot positions into NaN, and the bots stay broken until the match restarts. This was reproduced headless: 6 of 6 bots ended with NaN poses.
2. **A crafted JSON value crashes the whole server process.** Sending a JSON object with a non-callable `toString` member where the server expects a string or number makes the conversion throw. Nothing catches it, so Node exits. This works before joining a room, through HELLO's `room` field. It was reproduced against a live `startMpServer` (`UNCAUGHT: Cannot convert object to primitive value`). The bug is older than this phase, but the phase adds new places where it can happen (`Number(msg.dmg)` in `playerHit`).
3. **A bot can get a kill for a death it didn't cause.** The bot last-hit record survives the player's death and respawn. A player hit by a bot, shot down, respawned and then crashing within 10 s gives that bot a second kill and its team a second point.

The warnings cover the remaining weak spots in what the server trusts:
- Ram claims (a player reporting that it flew into a bot) skip the team check.
- Hit messages without a hit point skip the hit-point check.
- When the server has no hit record, a death report's client-supplied hints are trusted.
- A player who sends position reports rarely becomes immune to bot fire.
- The whole world map comes from a single client.
- Player hits on map units have no reach or rate check.

One more warning is a real gameplay bug: a player who just joined gets no spawn protection from bots. There is also a slow memory growth in long-running rooms (`lastHits`).

## Critical Issues

### CR-01: Unchecked speed and orientation in STATE reports break every bot in the room

**File:** `server/server.mjs:213`, `server/sim/roomSim.mjs:377-397`, `server/sim/combat.mjs:91-94`, `server/sim/combat.mjs:263`
**Issue:** `acceptState` stores `s: +m.s || 0` with no bounds. It stores `q: round(m.q, 4)` with only a "finite" check: it isn't normalised and its size isn't limited. Both go straight into the sim through `updateHuman`:
- The pose ring stores velocity from them (`poseEntry`).
- Each human's `target.speed` and `target.quaternion` feed the shared brain (`leadPoint` and `_pVel` in `ace.js`) and `aimEnemyBullet`.

With `s = 1e308` (valid JSON), `aimEnemyBullet` returns `[NaN, NaN, Infinity]`. `leadPoint` produces a NaN heading, `steer` writes NaN into the bot's quaternion and position, and the NaN spreads to every bot that targets a broken bot. A NaN bot then:
- never crashes, because every comparison against NaN is false;
- never respawns;
- is sent as `null` in SNAP, so every client drops it;
- keeps its slot.

The room's bots stay this way until the next match restart.

This was reproduced with `createRoomSim` and `createBotDirector`. One human reported `s: 1e308` every third step for 1200 steps, and afterwards all 6 bots had NaN positions.

There is a second problem: `segDistSq(...) >= rh` (combat.mjs:263, 271) treats a NaN distance as a hit, so NaN bullets "hit" the first enemy human in the list, wherever they are. A non-unit quaternion such as `[0,0,0,1000]` has the same effect through `poseEntry`, `applyQuaternion` and the aim lead.
**Fix:** Clamp and normalise at the trust boundary. Also make the hit tests reject NaN distances.
```js
// server.mjs acceptState
const qLen = Math.hypot(...m.q);
if (!(qLen > 0.5 && qLen < 2)) return; // not a rotation
const q = m.q.map(v => v / qLen);
const s = Math.max(0, Math.min(maxSpeed * 1.8, +m.s || 0));
Object.assign(c, { p: round(m.p, 2), q: round(q, 4), s, /* ... */ });

// combat.mjs: a NaN distance is a miss, never a hit
if (!(segDistSq(b.prev, p, a) < rh) || !(segDistSq(b.prev, p, z) < rh)) continue;
if (!(segDistSq(b.prev, p, o.ace.group.position) < rb)) continue;
```
Also consider a guard in `roomSim.step` that downs a bot (as a crash) when its position stops being finite. That way a future bug of this kind can't leave a bot broken for the rest of the match.

### CR-02: Crafted JSON values crash the server process, even before joining

**File:** `server/server.mjs:613-620` (no guard around `handle`), `src/net/protocol.js:190-197` (`cleanRoom` / `cleanName`), `server/sim/roomSim.mjs:460` (new in this phase), `server/server.mjs:213, 322, 377, 353`
**Issue:** `decode()` accepts any JSON object, and `handle()` runs inside the ws `'message'` listener with no try/catch. `String(x)`, `Number(x)`, `+x` and `x | 0` throw `TypeError: Cannot convert object to primitive value` when `x` is a parsed object like `{"toString":1}`. A throw in a ws listener becomes an uncaught exception, and Node exits.

This was reproduced against a real server:
```
ws.send(JSON.stringify({ t:'hello', v:12, mode:'tdm', room:{ toString:1 }, name:'x', seed:1 }))
→ UNCAUGHT: Cannot convert object to primitive value
```
The HELLO path needs no room membership, so any client that can connect can take the server down. Other places that can throw:
- `cleanName(m.name)`
- `+m.s` / `+m.mh` / `+m.hp` / `m.f | 0` in `acceptState`
- `String(m.bot)` in DOWN
- `String(m.text)` in EVENT
- `+m.dmg` in HIT / UNIT_HIT
- `Number(msg.dmg)` in `roomSim.playerHit`, added in this phase

Most of these predate the phase, but this phase is the one that hosts long-running server-owned rooms on the Pi, so a crash now ends every match on the server.
**Fix:** Catch exceptions at the dispatch boundary, and remove such values in `decode` as well:
```js
// server.mjs
const m = decode(raw);
if (m) try { handle(c, m); } catch (e) { console.warn('bad message from', c.id, e.message); }

// protocol.js decode: refuse objects that try to override primitive conversion
m = JSON.parse(raw, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) && (Object.hasOwn(v, 'toString') || Object.hasOwn(v, 'valueOf')) ? undefined : v));
```
Also wrap the `/world` `'end'` handler body in try/catch. It is a separate event callback, and a throw there would also be uncaught.

### CR-03: Bot kill credit carries over across a death and respawn, so one hit can score twice

**File:** `server/sim/combat.mjs:108, 211-220`, `server/server.mjs:135-142, 315-327`
**Issue:** `lastHits` (victim → `{bot, at}`) is never cleared when the player dies or respawns. `placeAtSpawn` resets the pose ring (`spawn: true`) but not the last-hit record.

Example sequence:
- A bot hits player P at t = 0 s.
- P is shot down at t = 1 s. The bot is credited, gets `creditKill`, and its team scores.
- P respawns at t = 4 s (`LIMITS.respawnMs` = 3000).
- P crashes into terrain, or is killed by enemy-base fire, at t = 8 s.
- The DOWN handler calls `lastHitBy(c.id, now)`. The 10 s window still covers the t = 0 hit, so the same bot gets a second kill, a second `PVP_KILL_XP`, and a second team point.

With `LAST_HIT_MS = 10000` and a 3 s respawn, every life starts with up to 7 s of stale credit, and this can decide match results. The test `lastHitByWindow` only checks the time window, not the life boundary.
**Fix:** Drop the record when it is used and when the player spawns:
```js
// combat.mjs
function clearHit(victimId) { lastHits.delete(victimId); }
// expose clearHit; in server.mjs:
//   DOWN:         after reading `shot`, room.sim?.combat.clearHit(c.id)
//   placeAtSpawn: room.sim?.combat.clearHit(c.id)
```
Alternatively, store the life's spawn time on the human and reject hits older than it in `lastHitBy`. Also clear `c.lastPvpHit` in `placeAtSpawn`.

## Warnings

### WR-01: A player who just joined gets no spawn grace from bots

**File:** `server/server.mjs:171-178` (with `139-140`), `server/sim/roomSim.mjs:354-370, 377-379`
**Issue:** In `join()`, `placeAtSpawn(c)` calls `room.sim.updateHuman(c.id, { spawn: true, graceUntil })` before `syncBots(room)` has added the human to the sim with `setHumans`. `updateHuman` returns early for an unknown id (`if (!h ...) return;`), so the grace is dropped. `setHumans` then creates the human with `graceUntil: -Infinity`, and `syncBots`' own `updateHuman` call doesn't pass a grace.

Grace works after a respawn and after a match restart, but not on the first spawn in a room. Unit test `graceBlocksBullets` registers the human before calling `updateHuman`, so it doesn't catch this.
**Fix:** In `join()`, call `syncBots(room)` (or at least `sim.setHumans`) before `placeAtSpawn(c)`. Alternatively, have `syncBots` pass `graceUntil: c.graceUntil` from a value `placeAtSpawn` saves on the client record.

### WR-02: Ram claims skip the team check and the damage budget, and the rammer doesn't go down

**File:** `server/sim/roomSim.mjs:452-456`
**Issue:** The `msg.ram === true` branch runs before the friendly-fire check (line 457) and before the per-second budget. It only requires the claimer to be within 40 units of any recent bot pose, then downs the bot. The server never marks the human down; the client is trusted to send its own DOWN. A modified client can therefore:
- down its own team's bots;
- down any bot it gets close to, as often as it likes, without dying.

**Fix:** Apply the team check to rams too, or explicitly allow teammate rams. Also apply the ram's consequence on the server: mark the human down, using the same code as the DOWN handler, before downing the bot. At minimum, rate-limit rams per shooter.

### WR-03: BOT_HIT without `p` skips the hit-point check, so one message kills any bot from 1.5 km

**File:** `server/sim/roomSim.mjs:463-467`, `server/sim/roomSim.mjs:92-98, 110-115`
**Issue:** The hit-point tolerance check (`BOT_HIT_TOLERANCE`) runs only when `msg.p` is present. Without it, the only check is that the shooter is within `BOT_HIT_REACH[w]` of the bot: about 1562 units for `missile`, and more for napalm.

The per-message cap is a peak-level hit × 1.5, for every player regardless of level: `BOT_HIT_CAPS.missile` = 1050, while a bot has 80–125 HP. The budget is 3746 damage per second. A modified client can therefore one-shot every enemy bot within 1.5 km, around 30 per second, without firing anything. Missile hits are also not matched to any recent `FIRE missile` from that shooter.
**Fix:**
- Require `p` (reject the hit when it is missing). The honest client always sends it (`bots.js:387`).
- For `w === 'missile'`, require a missile fired at that bot in the last `missileLife` frames. The ghost bookkeeping (`combat.playerMissile`) already records the shooter and bot.
- Consider scaling the caps by the shooter's reported max HP (`mh` = 100 + 5 per level) instead of the peak level.

### WR-04: In server-bot rooms, DOWN still falls back to the client's `byTeam` / `bot` hints

**File:** `server/server.mjs:312-327`
**Issue:** The comment says that with server bots "the client's bot / byTeam hint is ignored". In the code, it is only ignored when the server has a recent bot hit for that player (`shot`). With no record, `byTeam` comes from `m.byTeam` and `bot` from `String(m.bot)`, both supplied by the client.

The honest tdm client always sends null (`botKiller()` returns null when `serverBots`), so the fallback only helps a modified client. Such a client can:
- give the enemy team a point every death, about 20 per minute, enough to throw a 25-point match;
- create made-up `b:<any name>` rows in `room.stats`, which then appear as "(down)" bots on everyone's scoreboard.

**Fix:** In `serverBots` rooms with a sim, ignore `m.byTeam` and `m.bot` completely:
```js
const byTeam = shot ? (shot.team !== c.team ? shot.team : null)
    : killer ? killer.team : mode.serverBots && room.sim ? null : /* old hint path */;
```

### WR-05: Sending position reports rarely makes a player immune to bot bullets and missiles

**File:** `server/sim/combat.mjs:73-87, 249-253, 200-201`
**Issue:** `poseAt` returns `null` more than `POSE_EXTRAPOLATE_MS` (150 ms) after the newest report, and a null pose means "can't be hit". `acceptState` allows any gap between reports, since `dt` grows the allowed movement. A client that sends STATE at 2–5 Hz instead of 20 Hz is unhittable most of the time, while bots keep targeting it. Normal lag spikes cause the same effect for honest players, which matches D-06, but a deliberately slow reporter turns it into a permanent shield.
**Fix:** Once a player's report is older than the extrapolation window, either:
- treat them as hittable at their last known pose (fair to the server rather than the target); or
- mark them `posed = false` for targeting as well, and refuse their `BOT_HIT` / `UNIT_HIT` / `FIRE tb` until they report again, so the shield removes their own offence too.

### WR-06: The whole room's world map comes from one arbitrary client, with no recovery

**File:** `server/world.mjs:186-206`, `server/server.mjs:508-528, 563-568`
**Issue:** The first client asked (`WORLD_NEED`) defines the room's terrain, unit table (HP, XP, protector links) and pickups. The only checks are that the upload hashes to that same client's own `WORLD_HASH` and has the room's seed and mode, so the client checks itself. `hash.js` itself notes that the hash is "trivially forgeable".

A modified first client can, for the life of the room (which survives up to `emptyRoomTtlMs` after the last player leaves):
- make every bot crash, using flat terrain at Int16 limits;
- set unit HP to 0;
- set unit XP to 1e6, so every bot reaches max level from one farm kill.

Every honest client then gets `WORLD_BAD`, and nothing replaces the map.
**Fix:** Count `WORLD_HASH` reports. When a strict majority of the room's clients agree on a hash different from the stored one (or the stored hash's uploader has left and no remaining client matches it), drop the world and ask a client from the majority for a new upload. Also cap unit `xp`, `hp` and `r` at the largest values in `config.js` (`ENEMY_TYPES`) instead of `okAmount`'s 1e6.

### WR-07: `lastHits` keeps one entry per player who ever joined a long-running room

**File:** `server/sim/combat.mjs:108, 211-213`
**Issue:** `lastHits` is keyed by human id and never pruned. `setHumans` drops a player who leaves from `humans`, but not from `lastHits`. The default `lobby` room stays alive as long as anyone is in it, and ids only go up, so the map grows by one entry for each player a bot ever hit. Each entry is small, but on the Pi this growth has no upper limit.
**Fix:** Prune when humans change: in `setHumans`, delete the `lastHits` entries of ids no longer present. This could share code with `clearHit` from CR-03. Alternatively, delete entries older than `LAST_HIT_MS` when `recordHit` runs.

### WR-08: Player UNIT_HIT against the server-owned unit table has no reach or rate check

**File:** `server/server.mjs:357-367`
**Issue:** BOT-08 makes the server the owner of unit HP, but a player's `UNIT_HIT` is applied with only a 500-per-message cap. There is:
- no check that the shooter is anywhere near the unit (unlike `BOT_HIT`'s reach and tolerance checks);
- no per-second damage budget;
- no check that the shooter is alive.

At 60 messages per second, one client can destroy the entire manifest unit table, up to 2000 units, in about 30 s. That removes the bots' farm targets and the other players' XP sources, and the server's `hp` relay pushes the result to everyone.
**Fix:**
- Require `c.alive`.
- Reject hits when the shooter's accepted position is farther than `BOT_HIT_REACH[w]`-style reach from `room.world.unit(n).position`.
- Add a per-shooter damage budget like the one in `roomSim.playerHit`.

### WR-09: Bullets from a removed bot still hit players and bring back its deleted stats row

**File:** `server/server.mjs:248-252, 322-327`, `server/sim/combat.mjs:106-141, 211-213`
**Issue:** When a human joins, `syncBots` removes a bot (`BOT_DOWN { gone }`) and deletes `room.stats['b:<name>']`. The removed bot's bullets and missiles stay in `combat.bullets` / `flying`, and they can still hit, recording `lastHits` with the gone bot's name. If that player then goes down, the DOWN handler tallies `b:<gone name>`, creating the stats row again (shown as a "(down)" bot on every scoreboard). It also scores a point for the gone bot's team.
**Fix:** Expose a `combat.dropOwner(botId)` that removes that bot's bullets, missiles and `lastHits` entries, and call it from `roomSim.removeBot`. Alternatively, have the DOWN handler ignore `shot` when `room.sim.bots.has(shot.bot)` is false.

## Info

### IN-01: `engines: node >= 24` doesn't match the documented Node 18+ requirement

**File:** `package.json:19-21`
**Issue:** The project instructions (CLAUDE.md, Technology Stack and Platform Requirements) still say Node.js 18+, and the owner's notes describe a Node 18 test workaround. The phase raised the requirement to 24 (CONTEXT says "runs on Node 24 locally").
**Fix:** Update CLAUDE.md and the setup docs to Node 24, or relax `engines` if Node 18 or 20 is still meant to work.

### IN-02: WORLD_HASH spam floods the log

**File:** `server/server.mjs:301-306, 508-517`
**Issue:** Each new hash a client reports is logged as a terrain mismatch and counted again (`c.worldJudged !== c.worldHash`). A client switching between two hashes at the 60-messages-per-second budget writes 60 warning lines per second and inflates `worldMismatches`.
**Fix:** Accept one `WORLD_HASH` per connection (ignore later ones), or log at most once per client.

### IN-03: Unauthenticated POST /world requests can tie up connections for 15 s each

**File:** `server/server.mjs:536-572`
**Issue:** A request without a valid token is still read in full (up to 4 MB) before it gets its 403. It can also stay open until `WORLD.uploadTimeoutMs` (15 s). There is no limit on how many such requests run at once, which matters for a Pi on a public IP.
**Fix:** Reply 403 and destroy the request as soon as the token check fails (`if (!uploader) { finish(403, ..., true); return; }` before attaching the `'data'` handler). Consider a global limit on concurrent `/world` requests.

---

_Reviewed: 2026-10-03T04:12:33Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
