---
phase: 08-bedroom-ctf-map
reviewed: 2026-10-11T21:32:11Z
depth: standard
files_reviewed: 23
files_reviewed_list:
  - MULTIPLAYER.md
  - package.json
  - server/server.mjs
  - server/sim/botDirector.mjs
  - server/sim/combat.mjs
  - server/sim/flags.mjs
  - server/sim/roles.mjs
  - server/sim/roomSim.mjs
  - server/world.mjs
  - src/net/arena.js
  - src/net/protocol.js
  - src/net/rotation.js
  - src/sim/ace.js
  - src/sim/aceMissile.js
  - src/sim/bedroom.js
  - src/sim/solids.js
  - tests/ctf-balance.mjs
  - tests/helpers/world.mjs
  - tests/mp-server.mjs
  - tests/mp-sim.mjs
  - tests/sim-bench.mjs
  - tests/solids.mjs
  - tests/mp-browser.mjs
findings:
  critical: 1
  warning: 9
  info: 7
  total: 17
status: issues_found
---

# Phase 8: Code Review Report

**Reviewed:** 2026-10-11T21:32:11Z
**Depth:** standard
**Files Reviewed:** 23
**Status:** issues_found

## Summary

Scope: the Phase 8 changes only (`git diff 1e3ae69..HEAD`, HEAD `3d07082`) in the 23 listed files. Phase 4 work inside the wider `diff_base` was not reviewed. No structural (fallow) findings and no external reviewer evidence were supplied.

One finding is a security-control bypass, and one warning is a gameplay defect that contradicts a locked decision in the phase's own context:

- **The server's solid re-check for humans can be hopped at the normal report rate** (CR-01). It tests one point per accepted report, and the movement allowance per report is larger than most of the furniture is thick. Threat T-08-14 is marked "mitigate", but its mitigation text only covers honest clients.
- **A human inside any passage box is never fired on by the bots again** (WR-01). This holds for a flag carrier, with a clear line of sight, and during a stalemate. D-13 says "Hiding buys seconds, not safety."

The other warnings: soft solids are not enforced for humans, `UNIT_HIT` still uses the manifest world in a bedroom step, stale arrival state in the route layer, NaN handling in the engine, a latched fan clock, two test checks that do not test what they claim, and the default lobby switching to the bedroom before the client can draw it.

What I checked and found sound:

- **Map rule trust boundary:** `cleanRules` / `mapOf` whitelist by `Array.includes`; prototype keys, objects and off-list indices all resolve to `islands`; `arenaFor` uses `Object.hasOwn`; the `rot` string's map field is cleaned the same way.
- **`arenaWire` cache:** the WeakMap is keyed by `ARENAS` rows only, so it cannot grow.
- **Authored rooms:** the `WORLD_HASH` guard and `reconsiderWorld` guard are in place; `room.authored` holds at most one world per arena id.
- **Single-player neutrality:** every `ace.js` / `aceMissile.js` edit is dead without `world.volume` / `world.blocked` / `world.ceiling`, and `spWorld` in `src/entities/rival.js` defines none of them. The three patrol RNG draws keep their order. `node tests/sim-headless.mjs` passes (12 PASS).
- **Islands neutrality:** `site.y ??`, the third `heightAt` argument, `arenaSoftInset`, the `arena.landings` branch and the route branches are all inert on the islands row (by reading; `createRoomWorld.heightAt` takes two arguments).
- **Engine geometry:** I traced box, yaw box, cylinder, sphere, the shell, the grid walk and the fan and found no geometric error. `fanAngle` is exact at `Date.now()` magnitudes. `node tests/solids.mjs` passes (25 PASS).
- **Housekeeping:** ESLint is clean on the changed files, `scripts/preload-list.mjs --check` reports 0 problems, and the diff adds no IP, domain or credential.
- **`tests/mp-browser.mjs`:** one wait is new and one is lengthened from 3 s to 20 s. `until` returns false on timeout and does not throw, so neither changes an assertion. The `map: 'islands'` added to one expected rules object is correct for protocol 14.

I did not run `tests/mp-server.mjs`, `tests/mp-sim.mjs` or the browser suites. Findings marked "confirmed" were reproduced with small read-only probe scripts against the real modules.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: The solid pose re-check tests one point per report, so a client can hop through hard furniture

**File:** `server/server.mjs:493-497` (and `SOLID_RECHECK_R` at `:142`)

**Issue:** `acceptState` tests only the newly accepted pose, as a sphere of radius 1. The speed check above it allows `VALIDATION.maxUnitsPerSec * slack * dt + jitterUnits` of movement per report:

| Report interval | Allowed move |
|---|---|
| 50 ms (the normal 20 Hz) | 20.4 u |
| 200 ms | 36.6 u |
| 1 s | 123 u |

A solid of thickness T is cleared by any hop of T + 2 u or more. That covers `desk.top` and both desk panels (16 u) at the normal rate, and `bed.headboard` (25), `bed.frame` (28), `chair.back` (30) and `monitor` (30) at 5 Hz. Only the room shell cannot be hopped, because past it `zoneOf` says `out`.

Confirmed: poses `[0, 229.9, 650]` and `[0, 248.1, 650]` both return 0 from `solids.hit(…, 1, …)`. They are 18.2 u apart, and `solids.segment` between them returns hard `desk.top`. The second pose is inside the Blue flag's pickup cylinder. So a modified client can fly the under-desk tunnel (where WR-01 keeps bots off it) and come up through the slab onto the flag without a `DOWN solid`.

Threat T-08-14 (Tampering, "mitigate") describes only why honest clients are not falsely downed; the tampering case is not mitigated. The impact is cheating (furniture is not cover or an obstacle for a modified client), not a crash or data exposure.

A smaller gap in the same lines: the `startsWith('fan')` exemption also covers `fan.hub` and `fan.rod`, which never move.

**Fix:** Test the chord from the last accepted pose (`c.p`) to the new one, and refuse the report like any impossible move (strike, then `CORRECT`) rather than downing the pilot. That way a laggy honest client is snapped back, not killed. Sampling every half `MIN_HARD_THICKNESS` cannot step over a hard piece face-on, and `moved` is already bounded by the speed check:

```js
// in acceptState, after the speed/bounds test and before Object.assign(c, …)
if (arena?.solid) {
    const w = worldOf(c.room), tMs = w.toEpoch(performance.now()), [ax, ay, az] = c.p;
    const n = Math.max(1, Math.ceil(moved / (MIN_HARD_THICKNESS / 2)));
    for (let i = 1; i < n; i++) { // the end point itself is still judged below, as now
        const t = i / n;
        if (w.solids.hit(ax + (x - ax) * t, ay + (y - ay) * t, az + (z - az) * t, 0, tMs, solidOut) === 2 && !solidOut.id.startsWith('fan')) {
            if (++c.strikes >= V.strikes) { c.strikes = 0; c.at = now; send(c, MSG.CORRECT, { p: c.p, q: c.q }); }
            return;
        }
    }
}
```

`solids.segment` cannot be used as it stands: it returns the first contact of any material, so bedding or a blade in front would hide the hard piece behind it. A hard-only, fan-free option on the engine would be cleaner than sampling. Also consider exempting only id `'fan'` (the blades) so the hub and rod are enforced; if so, `bedroomPoseKills` needs adjusting (see WR-07).

## Warnings

### WR-01: A human inside any passage box is permanently safe from every bot

**File:** `server/sim/roles.mjs:458-478` (`exitFor`), `:760-763` (`targets`), `:713-720` (the think's exit branch)

**Issue:** Once a bot has held a hiding human as its target (or is a hunter within `CHASE_R`), `rec.cut` is set and `targets()` removes that human from the bot's list for as long as the human stays in the box. The bot circles an exit and never fires. Nothing limits this:

- not time;
- not line of sight;
- not the stalemate rule (the filter runs before `all && foe`);
- not carrying the flag;
- not whether the passage is routed.

Confirmed with a human carrying the Blue flag and three Blue bots (hunt, attack, defend) holding it as target, in three boxes: `chandelier` (open air in the middle of the room, two of the three bots with a clear line of sight), `underDesk` and `chairBase`. After one think no bot is offered the carrier, `adapter.targetById` returns null for all three, and stalemate changes nothing.

Other bots that acquire the human later get at most `THINK_EVERY` (20) frames before they are cut too.

D-13 in `08-CONTEXT.md` reads "when a human dives into a gap **without a bot route** … Hiding buys seconds, not safety." As built, a solo player with a lead can take the enemy flag, park in a box and run the clock out; the enemy cannot score while its flag is away. No modified client is needed.

`bedroomExitSplit` asserts the filter but not that the hiding ever ends.

**Fix:** Keep the cut-off for steering (the exit waypoint), but stop filtering the human where the bot can shoot it. For example:

```js
// targets(): only a human the bot cannot see is left out
if (rec?.cut) list = list.filter(t => t.id !== rec.cut.human || !sim.adapter.volume.blocked(pos, t.position));
```

Also do not cut an enemy flag carrier (`enemyCarrier(team)?.id === h.id`), and restrict `exitFor` to `!g.routed` passages as D-13 says. Add a check that a hiding human with a clear line from an exit is offered as a target.

### WR-02: Soft solids are not enforced for humans, so the mattress under the Red flag is total cover inside the pickup cylinder

**File:** `server/server.mjs:493-497`; interacting with `server/sim/combat.mjs:292` and `server/sim/roomSim.mjs:366`

**Issue:** The pose re-check ignores soft contacts by design. But for the bots, soft solids block everything: bullets are spent on bedding, `blocked()` hides a target behind it, missiles burst on it. And `insideCylinder` reaches 5 u below a pole's base.

Confirmed for pose `[0, 111, -650]`, 4 u inside `bed.mattress`:

- the server's `hit` returns 1 (soft), so no `DOWN`;
- the pose is inside the Red pickup cylinder;
- a bot's line of sight from `[0, 300, -500]` is blocked by `bed.mattress`;
- a bullet from straight above stops on `bed.mattress`.

A client that does not apply its own soft push-out can sit there. The server enforces no minimum speed. From there it can take or capture at the Red site while no bot can see, lock or hit it. The 55 u mattress, the curtain and the plush toy are all such volumes.

**Fix:** Bound how deep a human may be inside a soft solid. For example, refuse (strike, `CORRECT`) a pose whose centre is inside one (`solidOut.depth > SOLID_RECHECK_R + margin`) for more than a few consecutive reports. Alternatively, let a segment that ends inside the soft solid containing the target not count as blocked.

### WR-03: `UNIT_HIT` reads `room.world`, not the world the step plays on

**File:** `server/server.mjs:860-888` (`room.world.unit` at `:868`, `damageUnit` at `:875`, the log at `:884-887`); `WELCOME.units` / `unitHp` at `:425`

**Issue:** Phase 8 introduced `worldOf(room)`, but the unit path still reads `room.world`. Two consequences:

1. **Rotation room at its bedroom step.** `room.world` is the manifest world with the islands' unit table, and `mode.enemies` is true for ctf. A client whose bedroom pose is within `BOT_HIT_REACH` of an islands unit can damage and destroy it and is paid `u.xp` (`payXp … 'objective'`) during a match that has no units. The damage carries into the later TDM and co-op steps. The bedroom shares the coordinate space of the middle of the island map.
2. **Pure authored room.** `room.world.unit()` is always null, so every `UNIT_HIT` goes to the "no manifest yet" branch. It is relayed to the room and logged in `room.units`, up to 2000 ids. That log is meant to be drained by the manifest, which never arrives here. In the always-open `ctf:lobby`, one client can leave every later `WELCOME` carrying the full log until the room empties.

**Fix:**

```js
case MSG.UNIT_HIT: {
    const world = worldOf(room);
    if (world.authored) return; // an authored arena has no units: nothing to damage, nothing to log
    …
    const u = world.unit(m.n);   // and world.damageUnit below
```

Send `units` / `unitHp` in `WELCOME` from the same world.

### WR-04: `enterPath` keeps the previous approach's `nearTo` / `near`, so a rejoined node counts as reached from far away

**File:** `server/sim/roles.mjs:319-330` (`enterPath`), `:428-434` (`reachedNode`), `:662-665` (the new-life reset)

**Issue:** `reachedNode` treats an open node as passed when `rec.near <= PATH_PASS_R && d > rec.near + PATH_PASS_SLIP`. `rec.nearTo` / `rec.near` survive leaving the route (chase, exit cut, role change). `enterPath` resets `pass`, `hold`, `aim`, `loop` and `chain`, but not these two.

If the bot rejoins on the leg into the node it was closing on, the stale `near` makes that node "reached" in the same think.

Confirmed on `red.open`: a bot 50 u short of node 3 leaves for a loose flag, the flag goes home, and the bot is placed 200 u short of node 3 on the same leg. `nodeOf` then reports 4. The bot cuts the corner straight to the next node, across whatever the skipped node was routing it around.

`bedroomAttackersFlyRoutes` cannot see this: the skip happens inside the think that re-enters the route, so the tracker's first sight of the route is already the later node.

**Fix:**

```js
// enterPath, and the `rec.body !== ace` reset in think()
rec.nearTo = null; rec.near = Infinity;
```

### WR-05: `hit()` and `floorAt()` throw on a non-finite x or z, and the tick that calls them is unguarded

**File:** `src/sim/solids.js:391-392` (`col` / `row`), `:440`, `:508`; reached from the tick via `server/world.mjs:273` and `server/sim/flags.mjs:120,155`

**Issue:** `col(NaN)` returns NaN (every comparison is false), so `cells[NaN]` is undefined and `.length` throws. Confirmed:

- `hit(NaN, 100, 0, 5, 0)`, `floorAt(NaN, 0, 700)` and `world.heightAt(NaN, NaN, 100)` throw `TypeError: Cannot read properties of undefined (reading 'length')`.
- `segment(NaN, …)` returns 0, so a NaN line of sight is "clear".
- `hit(0, NaN, 0, …)` and `hit(…, r = NaN)` return 2 with id `fan.hub`.

The handling is inconsistent across the three queries.

No current caller can pass NaN: `acceptState` requires finite vectors, and non-finite bots are downed before `contact()`. But `timedTick` (`server/server.mjs:1803`) has no try/catch and there is no `uncaughtException` handler. One NaN reaching `flags.release → heightAt` in the tick path ends the process. The engine is also about to be shared with the client.

**Fix:** Make the engine total. A non-finite sample is not inside the room:

```js
const col = x => { const i = Math.floor((x - x0) / GRID_CELL); return !(i > 0) ? 0 : i >= nx ? nx - 1 : i; }; // NaN → 0
// hit(): first line
if (!Number.isFinite(x + y + z + r)) return mark(out, HARD, 'room', 0, 0, 0, 0, x, y, z);
// segment(): the same test on both ends → HARD 'room' at t 0; floorAt(): return the floor
```

Add a `engineNonFinite` check to `tests/solids.mjs`.

### WR-06: The fan's epoch offset is latched once per world, while SNAP time is re-derived every tick

**File:** `server/world.mjs:254,296`; compare `server/server.mjs:1794`

**Issue:** `epochAt = Date.now() - performance.now()` is evaluated when the authored world is created, and `toEpoch` adds it for the room's life. The fan the bots die to is therefore a function of `epochAt + monotonic time`, not of epoch milliseconds as D-07 states.

After a wall-clock step, such as NTP's first sync on a Pi that booted with a wrong clock, every room created before the step keeps the old offset. `SNAP.time` (plain `Date.now()`) and `toSnapTime` (recomputed each tick) follow the new clock. A client that draws the blades from epoch time, as the design intends, then shows them where the server's are not. At 9 s per turn, a 1 s step is a 40° error, for as long as the room lives.

**Fix:** Derive the offset at use, keeping the injectable value for tests:

```js
export function createAuthoredWorld(arena, { epochAt = null } = {}) {
    …
    toEpoch: simMs => simMs + (epochAt ?? Date.now() - performance.now()),
```

Or re-latch once per tick, as `toSnapTime` does.

### WR-07: `bedroomPoseKills` passes its fan assertion about 89% of the time without exercising the exemption

**File:** `tests/mp-server.mjs:1971-1977`

**Issue:** The check moves the pilot to `[0, 660, 95]` "in the fan's blade sweep" and asserts no second `DOWN`. That pose touches nothing static (not the hub, not the rod). It is on a blade only when one happens to be there at the server's `Date.now()`.

Confirmed: over one period the engine reports a hard hit there 10.9% of the time. In roughly nine runs out of ten the assertion `fan === 1` holds whether or not `!solidOut.id.startsWith('fan')` exists. Deleting the guard would still usually pass, and would fail intermittently.

**Fix:** Use a pose the engine always reports as fan: `[5, 660, 0]` is `fan.hub` and `[0, 720, 0]` is `fan.rod` at every time (both verified). Assert the engine's own answer beside the server's:

```js
const fw = room('ctf:b1').world;
const onFan = fw.solids.hit(5, 660, 0, 1, fw.toEpoch(performance.now()), probe) === 2 && probe.id.startsWith('fan');
// … && onFan && fan === 1
```

If CR-01's fix narrows the exemption to the blades, compute a point under a blade from `fw.solids.fanAngle(…)` at send time instead.

### WR-08: `bedroomCaptureRate` thresholds are fitted to the sixteen seeds they gate, and the documented rule re-fits them on demand

**File:** `tests/mp-sim.mjs:1663-1687` (also `:2585`, `onSolid.length <= 4` on the single seed 7)

**Issue:** `RATE_MIN_B = 1.0`, `WITH_MIN_B = 12` and `SOLID_MAX_B = 0.06` are derived from the run on seeds 1..16 (1.38 captures a match, 14 of 16, 0.042). The check's own comment records the 128-seed figures: 1.16 captures a match and 100 of 128 with a capture, which is 12.5 in 16.

So `WITH_MIN_B` sits at the population's expected value and `RATE_MIN_B` only 0.16 under its mean. Any behaviour-neutral change that shifts the RNG stream (one more draw in a spawn, a reordered think) re-rolls the sixteen matches and will often land under the gate.

The comment's answer is "measure again, apply it again". Under that rule a real regression is absorbed the same way as noise, down to the floors (0.5, 8, 0.5), so the gate cannot hold a level.

`ms < 180000` adds a wall-clock condition to a correctness check.

**Fix:**

- Gate on the population, not the sample. Either run the 128 seeds the numbers were validated on (perhaps under `npm run balance:ctf` as a separate gate, not in `test:mp`), or set the 16-seed thresholds from the 128-seed mean minus a stated margin (about two standard errors) and freeze them.
- Drop the re-derivation rule; a threshold change should need a reason.
- Move the time bound to a printed figure.

### WR-09: The always-open `ctf:lobby` now plays an arena the tree's own client cannot draw, collide with or fully reach

**File:** `src/net/protocol.js:159` (`LOBBY_RULES`); `server/server.mjs:380-381`; acknowledged in `MULTIPLAYER.md:298`

**Issue:** From this commit every `ctf:lobby` is a bedroom room, but nothing in `src/` outside `net/` and `sim/` knows the bedroom:

- the page draws the islands;
- it has no solid collision, so honest pilots are downed with `DOWN solid` by furniture they cannot see;
- its altitude limit is the islands' `ceilingLevel` (150), while the Blue pole stands on the desk at y 247 (pickup from y 242 up), so a Red human cannot take the Blue flag.

The only guard is a sentence in `MULTIPLAYER.md` ("`master` is held until it ships"). Pushing `master` updates the live game.

**Fix:** Keep the default lobby on the islands until Phase 8.1 lands: `LOBBY_RULES = { ctf: { map: 'islands' } }`, the "one-value revert" the doc already names, with `lobbyRules` / `bedroomLobbyDefault` adjusted. Or put the bedroom default behind a server option that 8.1 turns on. A creator's explicit `rules.map: 'bedroom'` can stay.

## Info

### IN-01: The islands' water level decides where a flag rests on the bedroom floor

**File:** `server/sim/flags.mjs:155`
**Issue:** `Math.max(heightAt(x, z, y), waterLevel) + 1` puts a flag on a floor spot at −48.5 (water level + 1), not floor + 1 = −49. `bedroomFlagFallFloor` asserts −48.5. Harmless at 0.5 u, but it is a seeded-world rule leaking into an authored arena.
**Fix:** Skip the water floor for an arena with `authored`, or compare against `arena.floor ?? waterLevel`.

### IN-02: `MIN_HARD_THICKNESS` says nothing hard is thinner than 8 u, but the fan's blades are 6

**File:** `src/sim/solids.js:7,61`; `src/sim/bedroom.js:200`; `tests/solids.mjs:371-376`
**Issue:** The blades are hard and `thick: 6`. `dataMinThickness` checks only `fan.hub * 2`. Nothing tunnels today: bullets step under 3.5 u and bots carry a radius. But the stated invariant is false, and the check gives no warning if `thick` shrinks further.
**Fix:** Document the exception, and assert `fan.thick` against the fastest radius-0 step in `dataMinThickness`.

### IN-03: Duplicated number and three near-identical names

**File:** `server/sim/roomSim.mjs:444`; `server/server.mjs:393,493-494`
**Issue:** `world.groundMargin ?? 18` repeats the bedroom's own value as a magic fallback. `arena.solid` (boolean), `arena.solids` (array) and `world.solids` (engine) differ by one letter. `acceptState` branches on `arena.solid` but takes the world by `arena.authored`; a future row with one flag and not the other makes every `STATE` throw inside `handle`'s catch.
**Fix:** Drop the fallback (or name it), and branch on `worldOf(c.room).solids` in `acceptState`.

### IN-04: The director's last-resort spawn is not checked against the solids

**File:** `server/sim/botDirector.mjs:99`
**Issue:** When every draw and every ring point fails, `s = best` is the roomiest point by distance to aircraft only. In the bedroom the respawn disk is clear by data (`dataStartsClear`), so this is theoretical. A future room without that property would spawn a bot into furniture and loop on crash and respawn.
**Fix:** Track `best` only among draws that pass `offSolids`.

### IN-05: `encodeRotation` silently drops a map given by name, while `rulesWire` emits the name

**File:** `src/net/rotation.js:58`; `src/net/protocol.js` (`rulesWire`)
**Issue:** `encodeRotation([{ mode: 'ctf', rules: rulesWire(rules) }])` writes `ctf…` with no map, because `map` is a string there. A bedroom step would round-trip to the islands. This is documented and tested, but it is a trap for Phase 8.1's rotation builder.
**Fix:** In `encodeRotation`, turn a listed name into its index (`MODES.ctf.maps.indexOf(r.map)`).

### IN-06: Route code trusts data invariants and an uncapped loop bound inside the sim step

**File:** `server/sim/roles.mjs:365-376` (`passDue`), `:387`, `:395`
**Issue:** `passDue` loops to `frames = run / speed` with no cap. It is finite today only because the brain keeps `fl.speed >= minSpeed`. `nodes.indexOf(g) - 1` and `rec.node++` assume a gate is never a route's first or last node; otherwise `nodes[rec.node]` is undefined and the think throws in the unguarded tick. `fanGateGeometry` holds the data to it.
**Fix:** Cap `last` (for example at 600 frames) and clamp the two indices.

### IN-07: `fairSplit` is true for zero captures and very loose for small counts

**File:** `tests/ctf-balance.mjs:70-72`
**Issue:** `fairSplit(0, 0)` is true, and 4 : 0 is "fair" (2√n = 4). The printed `fair` flag reads as a verdict where the sample cannot support one.
**Fix:** Return `null` (not decided) below a minimum count, and print it as such.

---

_Reviewed: 2026-10-11T21:32:11Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
