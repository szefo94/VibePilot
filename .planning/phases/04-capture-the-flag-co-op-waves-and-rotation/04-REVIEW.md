---
phase: 04-capture-the-flag-co-op-waves-and-rotation
reviewed: 2026-10-11T00:00:00Z
depth: standard
files_reviewed: 42
files_reviewed_list:
  - MULTIPLAYER.md
  - docs/multiplayer/game-modes.md
  - docs/multiplayer/test-1-two-tabs.md
  - package.json
  - server/server.mjs
  - server/sim/botDirector.mjs
  - server/sim/flags.mjs
  - server/sim/roles.mjs
  - server/sim/roomSim.mjs
  - server/sim/waves.mjs
  - src/ai.js
  - src/career/career.js
  - src/career/save.js
  - src/entities/bosses.js
  - src/game/rules.js
  - src/mp/bots.js
  - src/mp/careerLink.js
  - src/mp/ctf.js
  - src/mp/index.js
  - src/mp/match.js
  - src/mp/modeState.js
  - src/mp/mp.css
  - src/mp/plot.js
  - src/mp/rooms.js
  - src/mp/rotationBuilder.js
  - src/mp/scoreboard.js
  - src/mp/waveHud.js
  - src/net/arena.js
  - src/net/coopRun.js
  - src/net/net.js
  - src/net/protocol.js
  - src/net/rotation.js
  - src/sim/ace.js
  - src/ui/careerStats.js
  - src/world/populate.js
  - tests/career.mjs
  - tests/ctf-balance.mjs
  - tests/helpers/world.mjs
  - tests/mp-browser.mjs
  - tests/mp-server.mjs
  - tests/mp-sim.mjs
  - tests/wave-balance.mjs
findings:
  critical: 0
  warning: 3
  info: 6
  total: 9
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-10-11
**Depth:** standard
**Files Reviewed:** 42
**Status:** issues_found

## Summary

Phase 4 adds three server-authoritative modes (capture the flag, the co-op wave run, the rotation room) on top of the existing server-bot sim, with protocol v13. The review concentrated on the diff from `359a267c` and, per the brief, on the server's handling of untrusted client messages (`FLAG`/`WAVE`/`RADIO`/`MODE` are correctly server-to-client only and are ignored when a client sends them; `READY`, `VOTE`, `BOSS`, `BOSS_HIT`, `HELLO.rules.rot` all validate their fields) and on the rotation room's mode switch.

The input-hardening discipline is good throughout: `cleanRotation` refuses a bad step list whole, `cleanRules` re-clamps every number per step, every cycle-table key goes through `HUMAN_KEY` before it becomes an object key, the client-side `apply()` functions in `ctf.js`/`waveHud.js`/`net.js` validate every field they draw from, and player text reaches the DOM only through `textContent`/`esc()`. The rotation switch (`switchStep` → `resetForMode` → `applyTeams` → `setupMode` → `startSim` → `MODE` → warmup) reads only what the previous line set and I could not find a stale read of the old row; client-side, `enablePvpTargets` decides targetability when a view is built and `index.js` clears the views on `MODE`, so a rotation's co-op step does not leave wingmates targetable.

Three warnings remain. Two are scoring/authority gaps the phase introduced (a wall death that the client reports first is scored as an ordinary death, contradicting the documented "nobody's kill"; the shared co-op pool is spent on an unverified client `DOWN`). The third is the documented residual host trust on the boss's `maxHp`, which lets a host win a boss wave for the whole room in two messages — deferred by the team, but a one-table clamp away and worth stating as a finding. No crash, injection or data-loss path was found. No blockers.

Pre-existing behaviour that the phase did not introduce (the host's `BOSS` relay with `hits` being accepted in TDM/CTF rooms, arbitrary `s.kind` strings relayed to guests outside co-op) was checked against the base commit and is not reported here.

## Warnings

### WR-01: A wall death the page reports first is scored as an ordinary death (bot kill credit, no `wall` flag)

**File:** `src/mp/ctf.js:361-365`, `src/mp/index.js:202-207`, `server/server.mjs:811`, `server/server.mjs:720-754`
**Issue:** `ctf.js` detects `zoneOf(...) === 'out'` on the frame the plane crosses the hard bound and calls `damagePlayer(state.planeHP + 1, …)`, which fires the `playerDown` hook and sends `DOWN` at once. From that frame on `report()` returns `null` (`state._playerDown`), so the STATE report carrying the out-of-bounds pose is only sent if the 20 Hz state timer happened to be due in that same frame (`updateNet` runs before `updateCtf` in the frame hook). In the other ~2 of 3 frames the server never sees an 'out' pose: the client's `DOWN` reaches `downPlayer(c, m)` with `extra = null`, so `shot = sim.combat.lastHitBy(c.id)` credits whichever bot hit the pilot within the hit window (`creditKill(shot.bot, PVP_KILL_XP)`, a `k` on its stats row, a kill-feed line "X (bot) ➜ pilot"), and the room's `DOWN` carries no `wall: true`. MULTIPLAYER.md and the `DOWN` comment in `protocol.js` promise that a wall death "is nobody's kill at all". Only the last accepted pose being in the caution band keeps the flag from falling there (`release()` sends it home), so the flag side is fine; the scoring side is not.
**Fix:** Make sure the server sees the pose before the page destroys itself. Export a one-shot report from the net layer and call it from `ctf.js` before `damagePlayer`:
```js
// src/net/net.js
export function flushState(report) { const s = report(); if (s) netSend(MSG.STATE, s); }
// src/mp/index.js — hand `report` to ctf.js once, e.g. setStateReporter(report)
// src/mp/ctf.js (updateArena, zone === 'out' branch)
if (!pastWall) {
    pastWall = wallDown = true; wallHits++;
    flushPose();                                   // the out-of-bounds pose goes out first: the server's wall death precedes our DOWN
    damagePlayer(state.planeHP + 1, plane.position);
}
```
Alternatively (server-side, no client trust needed beyond what exists): in `case MSG.DOWN`, when the room has an arena and `zoneOf(arena, c.p[0], c.p[2]) === 'caution'` and the client marks `wall: true`, route to `downPlayer(c, {}, null, { wall: true })` — the server still only accepts the claim from a pose already in the band.

### WR-02: The wing's shared pool is spent on an unverified client `DOWN`

**File:** `server/server.mjs:811`, `server/server.mjs:739-740`, `server/server.mjs:555-561`, `server/sim/waves.mjs:383-390`
**Issue:** `case MSG.DOWN: downPlayer(c, m)` accepts any `DOWN` from a living client with no check at all, and in a co-op wave `benchIfPoolEmpty` → `run.onHumanDown(key)` takes a life from the *shared* pool (`pool--; livesUsed++`) for each one. The phase's own principle is that no client message claims a kit or a flag; here a client message spends the wing's lives, lowers everyone's grade (−40 points a life, `gradeRun`) and, once the pool is empty, benches every later honest death until the run is lost. A single griefer can zero a 3-per-human pool in `poolPerHuman × humans × respawnMs` (≈ 45 s for five pilots) with nothing but `{t:'down'}` every 3 s; the server has the evidence to tell a plausible death from a fabricated one (`sim.combat.lastHitBy(c.id, now)`, the accepted pose's height over `world.heightAt`/`waterLevel`, the last reported `hp`). In TDM a self-reported death only cost the sender; in the wave run it costs the room.
**Fix:** Charge the pool only for a death the server can account for, and treat the rest as a free respawn (or bench the sender after N unexplained deaths in one wave):
```js
// server.mjs, downPlayer — before benchIfPoolEmpty(c)
const explained = !!shot                                              // a server bot's recent hit
    || c.hp <= 0.3 * (c.mh ?? 100)                                    // it reported being nearly dead
    || c.p[1] <= Math.max(room.world.heightAt(c.p[0], c.p[2]), waterLevel) + RIVAL.groundMargin; // a crash
const bench = explained ? benchIfPoolEmpty(c) : null;                 // an unexplained DOWN respawns but spends no life
```
and keep a per-life counter so a pilot whose deaths are repeatedly unexplained is benched without charging the wing. Even a simple rate limit (one pool life per pilot per `LIMITS.respawnMs × 3`) would blunt the fastest drain.

### WR-03: The host's first `maxHp` lets a host win the boss wave for the whole room in two messages

**File:** `server/server.mjs:1410-1424` (holdBoss), `server/server.mjs:892-901`, `server/server.mjs:1430-1439`
**Issue:** `holdBoss` takes `maxHp` from the host's first report, bounded only by `1 … BOSS_RULES.hpMax`. `lowAt` is set whenever `hp <= 0.4 × maxHp`, and a `defeat` is accepted when `now - was.lowAt <= 5000`. The server knows the boss it chose (`room.run.bossKind`) and its factor (`hpMul`), but never relates `maxHp` to them, so a host in the boss wave sends `{ s: { kind: <bossKind>, hp: 0, maxHp: 1 } }` and then `{ s: null, ev: ['defeat'] }`: `winRun` pays `COOP_XP.boss` (300) to every human, `endMatch` pays the win bonus and marks the run won (grade with `bossCleared`, a career "mission", `recordRun` best grade), and in a rotation room `CYCLE_POINTS.boss + CYCLE_POINTS.run` land on every row — the cycle's 500 XP follows. MULTIPLAYER.md lists this as a known limit and even sketches the fix ("the host's `maxHp` could be clamped against a per-kind table in `protocol.js`"); it is reported here because the clamp is cheap and the reward it protects is the persistent career.
**Fix:** Pin the held `maxHp` to the server's own number. `src/entities/bosses.js` cannot be imported on the server (THREE/scene), so mirror the five pool kinds' base HP into `protocol.js` next to `BOSS_KINDS` and use it in `holdBoss`:
```js
// src/net/protocol.js
export const BOSS_BASE_HP = Object.freeze({ kaiju: …, kraken: …, serpent: …, zombot: …, phoenix: … }); // BOSS_TYPES[kind].hp, mirrored
// server.mjs, holdBoss
const expected = bossFlying(room) ? Math.round(BOSS_BASE_HP[s.kind] * room.run.hpMul) : null;
const maxHp = held ? held.maxHp : expected ?? Math.max(1, Math.min(BOSS_RULES.hpMax, Math.round(s.maxHp)));
```
A test in `tests/mp-server.mjs` asserting that a boss-wave report with a foreign `maxHp` is held at `expected` would pin it.

## Info

### IN-01: `onFlag` announces the event of a FLAG message whose flags it rejected

**File:** `src/mp/ctf.js:568-572`
**Issue:** `if (apply(m)) drawFlak(m.flak); announce(m?.ev);` — when `apply()` refuses the message (malformed flag list) the event is still spoken. `announce` validates `ev` on its own so nothing breaks, but the page tells the pilot about a flag state it did not take.
**Fix:** `if (!apply(m)) return; drawFlak(m.flak); announce(m.ev);`

### IN-02: Wave enemies' fallback callsign is not checked against taken names

**File:** `server/sim/waves.mjs:209`
**Issue:** `pickCallsign(rng, taken) ?? \`Raider ${spawned + 1}\`` — the fallback ignores `taken`, so when the callsign pool runs dry an enemy can be named like a present human or bot (the roster and `botName()` on the client key by id, so only the kill feed and the nemesis match by name are affected).
**Fix:** Loop the fallback until it is free: `let name = pickCallsign(rng, taken); for (let k = spawned + 1; !name || taken.has(name.toLowerCase()); k++) name = \`Raider ${k}\`;`

### IN-03: A pilot dead in the breather cannot be READY, so the early start waits out its respawn

**File:** `server/server.mjs:984`, `server/server.mjs:1441`, `server/sim/waves.mjs:404-409`
**Issue:** `READY` requires `c.alive`, while `livingKeys(room)` (everyone not benched) includes a pilot in its 3 s respawn; `onReady`'s `livingKeys.every(k => ready.has(k))` therefore cannot be satisfied until that pilot is back and presses again. Harmless (the breather is 20 s) but the documented "every living pilot" is really "every pilot that is flying right now".
**Fix:** Either accept `READY` from a non-benched dead pilot (`!c.spectating` alone) or exclude dead pilots from the `livingKeys` passed to `onReady` and `step()`.

### IN-04: Operator precedence in the carrier/chase selection reads ambiguously

**File:** `server/sim/roles.mjs:328`
**Issue:** `const loose = chaseFlag(bot), carrier = loose || role === 'defend' ? null : humanCarrier(team);` parses as `(loose || role === 'defend') ? null : humanCarrier(team)`, which is the intended meaning, but it is the kind of line a later edit breaks.
**Fix:** `carrier = (loose || role === 'defend') ? null : humanCarrier(team);`

### IN-05: `setPointerCapture` is unguarded in the rotation builder's drag

**File:** `src/mp/rotationBuilder.js:72`
**Issue:** `grip.setPointerCapture(e.pointerId)` throws `NotFoundError` when the pointer is no longer active (a tap that ended before the handler ran, some synthetic events). `drag` is assigned after the call so no state sticks, but the exception surfaces as an unhandled error in the console.
**Fix:** `try { grip.setPointerCapture(e.pointerId); } catch { return; }`

### IN-06: Wall-clock bound in the READY test duplicates the `until` timeout

**File:** `tests/mp-server.mjs:2433-2438`
**Issue:** `skipMs <= 1000` is asserted alongside `skipped` from `until(..., 1000)`, so the extra bound adds nothing but a second wall-clock dependency; on a loaded machine (the Pi, or with the browser suites running alongside) both fail together rather than the server-side fact being checked.
**Fix:** Drop `skipMs <= 1000` and assert the server's own clock instead: the wave-2 WAVE's arrival with `held2.state === 'breather'` already proves the breather ended early; if a latency bound is wanted, assert on the WAVE's `left` (match clock) rather than `Date.now()`.

---

_Reviewed: 2026-10-11_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
