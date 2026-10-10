# Phase 4: Capture the Flag, Co-op Waves and Rotation - Research

**Researched:** 2026-10-10
**Domain:** Server-authoritative objective game modes on an existing vanilla-JS / Node WebSocket multiplayer stack (server-run bots, match lifecycle, room rules, career save)
**Confidence:** MEDIUM-HIGH (code seams and engine design: HIGH, all read this session; bot-role and wave *tuning numbers*: LOW until playtested)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Carried forward (locked earlier)
- Bots are server-run (`server/sim`), five slots per team in tiers ace / 2 medium / 2 weak, kills by bots count, 3 s respawn, no room difficulty option for bots in TDM (Phase 1 D-09..D-16).
- Match lifecycle is generic on the server: 15 s warmup → live → sudden death → 20 s results → next; winner-heavy payout, draw pays half, leaving mid-match keeps personal XP (Phase 3 D-08, D-10, D-15..D-17). In-match level boost capped at level 3 in CTF as in TDM (D-09, MATCH-06).
- The room creator sets rules in the Create-room dialog; the server clamps them against `ROOM_CAPS` (Phase 3 D-11, MATCH-07/08).
- Rank and career are cosmetic only; medals are combat-themed (Phase 3). Single trunk `master`, never push, golden `aceTrace` exact, single-player never loads `src/mp` / `src/net`.
- The Freaky boss in the last co-op wave is host-run (roadmap note, COOP-04).
- Menus and dialogs, including the room picker and Create-room, work by gamepad and touch (Phase 6 D-10); every text goes through `textContent`.

#### CTF: flags and arena
- **D-01:** Each team's flag stands **at its base, near the team's start**; the TDM centre pole (`src/net/teamFlag.js`, `src/mp/flag.js`) **stays as a neutral landmark** and radar reference in CTF.
- **D-02:** The carrier flies at **full speed with no handicap**; it is only highly visible: a flag-coloured trail and a radar marker visible to both teams.
- **D-03:** A downed carrier's flag **descends slowly on a parachute** (about 20–30 s to the ground). **Anyone can catch it mid-air:** an enemy continues the attack with it, a defender returns it home at once. On the ground or water it waits up to 30 s untouched, then returns home. A flag that would come down outside the safe area returns home (planner detail).
- **D-04:** Stalemate (both flags carried): after **60 s** the server starts **artillery on both carriers**: escalating damage bursts (e.g. every 3 s, growing), flak bursts drawn around the plane, a HUD warning. The first carrier downed drops the flag and the stalemate ends. Flags never teleport home for this reason; a carrier cannot drop the flag voluntarily. — **Reversibility:** costly — server-side damage to players is a new authority path (today the server only relays PvP and bot hits); its protocol field and the client flak rendering would both have to go.
- **D-05:** The CTF play area is **bounded and much smaller than today's map**: about **25–30 s of full-speed flight between the flags**. Three zones: a safe area; crossing its edge starts a HUD caution with a countdown; a buffer of about **3 s of full-speed flight** separates the caution line from the **hard boundary, drawn as a pulsing red hologram; touching it is instant death**.
- **D-06:** CTF ships on the **existing island maps**. Flag positions, bases, bounds and the bots' routes **come from map data, not code**, so a later map (the deferred bedroom map) replaces them without touching the mode. — **Reversibility:** one-way in spirit — hardcoding positions now would make the bedroom-map phase a rewrite of the mode.

#### CTF: bots
- **D-07:** Pilots per team is a room setting (as TDM, MATCH-08). Bot roles follow a ratio: **1/3 defend, 1/3 attack, 1/3 hunt**; every bot has an assigned role. **The team ace (★★★) is always a hunter, outside the ratio**, so a player's nemesis hunts them in CTF.
- **D-08:** When humans are on the team, bots **read each human's role from position and heading** (near own flag = defender, heading to the enemy flag or carrying = attacker, fighting mid-map = hunter), recompute the role fill about every 5 s with hysteresis, and **fill the missing role with their own numbers**.
- **D-09:** When a **human carries the flag, attackers and hunters switch to escorting** them; defenders stay at the home flag.
- **D-10:** Bots capture at **full effectiveness** (pick up, run and score at combat speed, no handicap).
- **D-11:** Target choice: bots fight **as in TDM (nearest enemy) and react to an enemy carrier on radar**, but on meeting an escorted carrier group they hit the **most rational target, the nearest escort or defender of the carrier**; they never force a path to the carrier through a formation's wall of fire.
- **D-12:** Both sides go for a **parachuting flag when close** (enemy attackers/hunters to take it, the owner's defenders to return it by touch), decided by distance and role.
- **D-13:** Attack and escort groups fly a **loose formation en route** (spacing, shared course), break into individual combat on contact, and reform afterwards.
- **D-14:** **Warmup:** bots take positions by role and circle (defenders over the home flag, attackers forming up near the start, hunters toward the centre); everyone moves at live.
- **D-15:** **Score reaction, light:** at a two-capture difference the trailing team shifts one bot to attack and the leading team one bot to defence.
- **D-16:** **Stalemate artillery:** a bot carrier runs the shortest route home; hunters and defenders throw everything at the enemy carrier.
- **D-17:** Bots send **short radio lines** about flag events and roles (took the flag, enemy has our flag, covering you, flag returned) on the nemesis radio channel.

#### Co-op wave run
- **D-18:** The wave run **replaces today's Co-op** in multiplayer: the room mode `coop` means the run with a clear win and loss; shared Ace Hunt and the Freaky plot leave MP (they stay in single-player). The mode list stays TDM, CTF, Co-op, PvP, Shared skies (+ Rotation). — **Reversibility:** costly — `src/mp/coop.js` / `plot.js` host-run paths are removed from the MP client; bringing free-flight co-op back would be a new mode.
- **D-19:** A wave is a **wing of enemy server bots of rising tiers**; **every 2–3 waves a ground objective** too (destroy a base or a convoy, reusing the shared ground units whose HP the server already owns), so bombs and napalm matter. The ground objective has **no timer**: while it lives it fires and calls reinforcements periodically.
- **D-20:** **Allied bots fill the human wing** as in TDM (creator sets pilots per team, humans take slots, same tiers); waves scale from the number of humans. **Lone wolf** is a room option: humans only, with the normal proportional scaling plus a small allowance (planner sizes it, e.g. +1 pool life per human or ~10 % lighter waves); lone wolf is marked on the results and in the career grade.
- **D-21:** **Respawn pool:** 3 lives per human (shared), **+1 after every wave cleared without a loss**; a downed pilot returns after 3 s while the pool lasts; the last pilot down with an empty pool loses the run. Allied bots do not consume the pool.
- **D-22:** **Scaling:** enemy count grows with the humans (e.g. 2 per player + 1) and later waves swap weak bots for medium and aces. **Difficulty tiers exist in the room settings but only steepen the curve** (same base, larger growth per wave), never a separate balance.
- **D-23:** The creator picks **5, 6, 7 or 8 waves** in the Create-room dialog (default 6); the last wave is always the boss.
- **D-24:** **Breather about 20 s:** wave summary on the HUD, countdown, pool casualties return; skippable when every human presses ready. **No instant refill:** HP comes from **medkits**, one per pilot (humans and allied bots alike), spawned where the wave ended, visible to all, full heal, first come first served, gone when the next wave starts; medkits are **enlarged with a unique animation that leads the eye to them** plus a radar ping. Ammo regenerates at the game's normal rate.
- **D-25:** **Host leaves during the boss wave:** the next player becomes host and takes the boss over at its current HP; the server keeps the boss HP/state from the host's reports. — **Reversibility:** costly — boss state becomes a server-held, protocol-carried record.
- **D-26:** **After a lost run:** results with the grade (20 s), then a vote: restart from wave 1, or, if most humans choose it, **retry the last wave** with a fresh pool and the **maximum grade capped at B**.
- **D-27:** **Grade S/A/B/C/D for the team:** points for waves cleared (boss worth most) minus pool lives used plus a tempo bonus; S needs a run without losing a life. **Allied bots count fully as team members** in the grade. Individual XP and medals as in TDM alongside.
- **D-28:** **Results screen:** the team grade in large letters, below it waves, losses and time, then the pilot table with XP and medals (TDM results layout from Phase 3; allied bots with the BOT badge).
- **D-29:** **Career:** XP and medals as from TDM plus the **best grade per run length** (e.g. "6 waves: A", lone wolf marked) on the Hangar's Pilot tab; mission/match counters grow; a new section within save format 1.
- **D-30:** **Joining mid-run:** spectate until the wave ends (team camera, wave counter), then start in the breather in place of the weakest allied bot; the pool grows by +1 (not +3); grade and XP count from the wave of entry.
- **D-31:** **Allied bots in a wave** stick to the humans: loose formation with the nearest human, fight what attacks them, bomb the ground objective together with the humans; they never win a wave alone from afar.
- **D-32:** Every wave gets a **short radio announcement** ("Wave 3: a wing of aces from the north", "Convoy to the south, destroy it").
- **D-33:** **Which boss** closes the run is deferred by the owner to a later discussion; the planner picks a boss pool. The owner wants strength to climb a reasonably progressive curve (he suggested about x² for the HP/attack budget). Claude's proposal for research to validate: in-run budget `B(w) = B0 · (1 + 0.35·(w−1))^1.5` on bot count and tiers, with a ~20 % lighter wave right before the boss (sawtooth / flow-channel pattern).

#### Rotation room
- **D-34:** **Rotation is a separate mode** beside the others, with its own always-open default room; the room list shows the current mode and what is left. Creating a rotation room opens **first a menu to choose which modes join the rotation and in what order (draggable mode blocks, usable by pad and touch), then a menu to set each chosen mode's rules** (pilots per team, kill limit, captures, waves, lone wolf, etc.). The default rotation room runs TDM → CTF → co-op with each mode's defaults.
- **D-35:** **Teams persist** through the whole cycle: Red/Blue from TDM/CTF carry over; co-op merges all humans into one wing (allied bots fill); the next team mode restores the previous teams.
- **D-36:** **Stats:** per-match results and XP as today, plus a **cycle tab on the Tab scoreboard** (kills, captures, waves, cycle points) and, after a full loop, a short **cycle winner** screen with an XP bonus before the cycle restarts.
- **D-37:** A player **joining mid-cycle** goes to the team with fewer humans, takes the weakest bot's slot (co-op: at the next wave); their cycle row starts at zero.
- **D-38:** An **empty room** pauses 30 s as today (`emptyRoomTtl`); the default rotation room is never removed, it resets to the first mode with an empty cycle table.

### Claude's Discretion
- Exact numbers: pickup radius, parachute descent rate, artillery cadence and damage ramp, arena dimensions that give 25–30 s between flags, caution countdown length, flak visuals, carrier trail look.
- Objective XP and medal values for captures, returns, carrier kills, waves and grades (combat-themed medals only; Phase 3's "combat medals only" stands, so a new objective medal needs the owner's nod).
- Role-inference signals and hysteresis for D-08; formation spacing; how bot routes come from map data.
- Boss pool for D-33; medkit model and animation; results layouts within the Phase 3 DOM rules; protocol additions (additive v12 fields unless a breaking change is needed).
- How the cycle table and cycle winner are stored on the server; what the room list shows for a rotation room.

### Deferred Ideas (OUT OF SCOPE)
- **Bedroom CTF map (own phase, to add to the roadmap):** an objective-mode map replacing the islands with a teenager's bedroom in the style of Airfix Dogfighter, planes as realistic toy planes. Room about 2.5 m × 5 m. A bed (~2 m along the narrow wall) with bedding and a window above it, the door beside the bed, a desk on the opposite side with an RGB PC under it, a Razer mouse and an RGB keyboard with a radial lighting program on it, a giant office chair, a chandelier with a ceiling fan and hanging trinkets, rock-band posters on the walls (some with folded corners), random toys on the floor. Obstacles and narrow acrobatic passages the planes must fly through for power plays and tricks. Balanced layout; one map is enough for tests.
- **Endless escalation after the boss (survival tail / leaderboard):** after several boss runs the difficulty keeps rising and enemies keep coming until the players and allied bots are overwhelmed; a future top-score mechanic. Owner wants a reasonably progressive curve (~x² on HP/attack); survival modes usually use geometric growth with a small ratio (e.g. ×1.15 per wave) so the overwhelm point is predictable. Needs a leaderboard store, out of scope while persistence is browser-only.
- **Gray areas the owner asked to keep in the backlog** (not discussed now): objective XP and medals for CTF/co-op events; the carrier's HUD and flag-state indicators; phone ergonomics in the tight CTF arena; the language of bot radio lines (Polish vs English).
- Which Freaky boss closes a co-op run — the owner will decide later (D-33).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CTF-01 | Each team has a server-owned flag; flying through the enemy flag picks it up, and bringing it home while your own flag is home scores | Flag engine (`server/sim/flags.mjs`) with pickup cylinder, home-state gate on capture; arena data (`src/net/arena.js`); Pattern 1–3 |
| CTF-02 | A CTF match ends at 3 captures or 10 minutes, with a rule that breaks the both-flags-taken stalemate | Reuse the generic lifecycle: `room.score` = captures, `rules.sl` = captures (default 3), `tl` default 10 min; sudden death = next capture; artillery engine (Pattern 4); `killScore:false` gate in `scoreDeath` |
| CTF-03 | A carrier who is shot down drops the flag; it falls, can be caught mid-air, and returns home after 30 s untouched | Flag states `home / carried / falling / ground`, parachute descent, 30 s ground timer on the match clock (Pattern 2) |
| CTF-04 | Bots play the flag simply: some go for the enemy flag, some guard home, and all chase an enemy carrier | Objective layer over the existing brain hooks (`patrol`, `ai.waypoint`, `ai.rally`, `world.targets`) with role quotas, human-role inference, escort, flag pursuit (Pattern 5, Research flag section) |
| COOP-01 | A co-op run is 5–8 waves of server bots with a short breather between waves | Wave controller (`server/sim/waves.mjs`) as a sub-state machine inside the `live` phase; curve + composition (Pattern 6) |
| COOP-02 | The team shares a respawn pool; the run is lost when it is empty | Pool in `room.run`, gate in `tickRoom` respawn loop and `downPlayer`; medkits as server pickups (Pattern 7) |
| COOP-03 | Wave strength scales with the number of players, and the run ends with a grade | `B0 = 2h+1`, pure `gradeRun()` in `src/net/`, results payload (Pattern 6, Code Examples) |
| COOP-04 | The last wave is a Freaky boss (still run by the host — a documented limit) | Host-run boss via `spawnBoss(kind, { hpMul })` + server-held `room.boss` for handover; boss pool restricted to always-spawnable kinds (Pattern 8) |
| MATCH-05 | A rotation room cycles TDM → CTF → co-op; players keep their slot, team and stats across the switch | `rotation` MODES row as a superset, `room.cur` + `modeOf(room)`, `switchStep()` at the end of results, `MODE` message, cycle table (Pattern 9) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Vanilla ES modules, vendored Three.js r164, **no build step, no frameworks**; no new npm dependencies are needed (none are recommended here).
- 4-space indentation; named exports; no default exports in core systems; module-level code must not build three.js geometry/materials (World Manifest hash / seeded-map uuid draws — see Pitfall 3). `src/state.js` is the only module-crossing mutable state.
- Graceful degradation, no thrown user-facing errors; `console.warn` for non-fatal; logging `PASS/FAIL` in tests.
- Server authority in multiplayer: server rejects invalid reports; all new C→S messages are cleaned on the server (`cleanRules`, `cleanNemesis`, `cleanPilot` pattern from `03-SECURITY.md`).
- Persistence is browser storage only; Raspberry Pi 5 CPU/bandwidth budget applies to server-side bot simulation.
- **Git:** commit locally, never push; leave `VibePilot.7z` and `backup/` untouched. Quality gate: ESLint plus the relevant browser/MP suites pass before every commit.
- Subagent models (from CLAUDE.md): executor plans whose `files_modified` include `src/sim/`, `server/sim/`, `src/net/protocol.js` or `tests/fixtures/` need `opus`; the tracer (first) plan and gap-closure plans too. **This phase touches `server/sim/` and `src/net/protocol.js` in almost every plan** — the planner should expect `opus` executors for most plans.
- GSD workflow: start repo edits through a GSD command (`/gsd-execute-phase`).

## Summary

Phase 4 is mostly **server-side state machines plus a thin steering layer for bots**, not new physics. The match lifecycle (`warmup → live → sudden → end → warmup`), scoring, payout, rules clamping, World Manifest and the bot brain are already generic enough to carry CTF and co-op if three things are done: (1) `MODES` gains rows and flags (`ctf`, a rewritten `coop`, `rotation`) and the 22 `MODES[room.mode]` sites in `server/server.mjs` become `modeOf(room)`; (2) the objective rules live in three **pure, headless-testable engines** under `server/sim/` (flags, waves, rotation) driven by the existing 20 Hz tick with the *match clock* (so they pause with an empty room, T-03-07); (3) bots are steered **without touching `src/sim/ace.js`'s decision code**, through the hooks the brain already exposes: `ace.patrol` / `ai.waypoint` (where to fly when nothing is seen), `ai.rally` (fly straight there, ignore everything beyond 150 units) and the adapter's `targets()` list (what it may hunt). The only brain change recommended is one *optional* `world.arena` bound in `applySafety` (SP-neutral, like `levelCap`), so bots turn back inside the small CTF arena.

CTF reuses the TDM score machinery almost unchanged: `room.score` holds **captures**, `rules.sl` is the capture limit (default 3), `rules.tl` the time limit (default 10 min), sudden death = next capture. The one structural change is that **kills must stop scoring** (`scoreDeath` line 857 adds team points for kills in any `teams` mode) — gate with a new `killScore:false` flag. Co-op becomes a `live`-phase sub-state machine (`wave → breather → … → boss → end`) with a shared pool; the host-run boss keeps its current owner-run code (`plot.js` boss/minion paths, `spawnBoss`) but the **quest/arc free-flight plot is removed from MP** and the server keeps the boss HP for handover. Rotation is a room-level `cur` mode plus a step list; switching happens exactly where `advanceMatch` currently goes from `end` to `warmup`.

Two non-obvious findings drive the plan. **First:** the client wires itself once at page load from `MODES[net.mode]` (≈15 sites in `src/mp/*`), so a rotation room needs a *superset* `rotation` row on the client plus a runtime `curMode()` switch; modules that are "start once at load" (`startFlag`, `startMatches`, `startPlot`, `startBots`) must become mode-aware. **Second:** the owner's "x²" wish and D-33's `^1.5` curve interact with the **square-law** nature of fights: my headless bot-vs-bot calibration (below) shows that *count* decides fights (3 medium bots beat 3 easy ones 22/24 but lose 24/24 to 5 easy ones), so a count that grows like `(1+0.35(w−1))^1.5` gives enemy *power* growing roughly cubically (×41 by wave 8 vs wave 1). Linear-in-count growth already gives ~x² in power (×11.9). Recommend validating on the harness below and starting from exponent 1.0–1.25 on count; the absolute numbers need human playtest (LOW confidence).

**Primary recommendation:** Build `server/sim/{flags,waves,rotation,roles}.mjs` as pure, seed-deterministic modules with their own headless tests; extend `MODES`/`cleanRules`/`MSG` additively and **bump `PROTOCOL_VERSION` to 13** (co-op's meaning changes, a stale cached Pages client would otherwise join a wave-run room and start a host-run Freaky plot; the bump is one constant plus one test line); keep TDM bit-exact (golden `aceTrace`, `sim-bench` checksum `8064f2ec`).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Flag state (home/carried/falling/ground), pickup, capture, return | Server (`server/sim/flags.mjs`, ticked from `server.mjs`) | Browser renders from `FLAG` messages | Server-owned flags (CTF-01); clients never decide a pickup |
| Parachute descent and 30 s timer | Server (match clock) | Browser extrapolates the descent for smooth drawing | Authoritative position; deterministic descent from `{p0, vy, t0}` |
| Stalemate artillery damage | Server decides when/how much; sends `BOT_FIRE` (reuse) | Browser applies damage and draws flak bursts | Damage to players is applied client-side today (HP is client state); server force-DOWNs the carrier at cumulative ≥ max HP so a client ignoring flak cannot hold the stalemate |
| Arena bounds / hard-boundary death | Server (`acceptState` check) | Browser draws hologram + caution HUD and dies instantly | Server must be the authority; client UI is feedback |
| Bot roles, escort, flag chase | Server (`server/sim/roles.mjs` objective layer) | — | Bots are server-only; no client logic |
| Role inference for humans (D-08) | Server (from accepted poses) | — | Uses `c.p`, `c.q`, carrier state the server already holds |
| Wave composition, breather, pool, medkits, grade | Server (`server/sim/waves.mjs`) | Browser HUD/results; medkit drawn + healed on server word | Pool and scoring authority; HP heal applied client-side on `WAVE` medkit-taken |
| Freaky boss simulation | Browser (elected host) | Server holds `{kind, hp, maxHp}` from `BOSS` reports | Out-of-scope to move server-side (roadmap note); handover state is server-held (D-25) |
| Rotation step list, mode switch, team restore, cycle table | Server (`room.rot`) | Browser: `MODE` message re-wires `curMode()` | Slot/team/stats persistence must survive reconnect-less switches |
| Rotation builder UI (draggable blocks) | Browser (`src/mp/rooms.js` + new `rotationBuilder.js`) | Server clamps via `cleanRules` | Pad/touch usable; server never trusts the list |
| Career best grade per run length | Browser (`src/career/save.js`) | — | Browser storage only; `sanitize` whitelist |
| Arena/map data (flags, bounds, routes) | Shared pure data (`src/net/arena.js`) | Server + browser import the same table | D-06: data, not code |

## Standard Stack

### Core

No new packages. Everything is the existing stack. [VERIFIED: /Users/kronk/VibePilot/package.json, read this session]

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| ws | ^8.22.0 | WebSocket server/client | Already in use (`server/server.mjs`, `src/net/net.js`) |
| three.module.min.js (vendored) | r164 | Client rendering; also imported on the server for `Vector3`/`Object3D` in `server/sim` | Already shared with `src/sim` |
| playwright-core | ^1.63.0 | Browser suites (`test:browser`, `test:mp-browser`) | Existing harness |
| ESLint | ^10.10.0 | Gate | Existing; `src/sim` has an import allow-list (`./*.js`, `../config.js`, `../../three.module.min.js`) |

### Supporting (new internal modules, recommended layout)

| Module | Tier | Purpose |
|--------|------|---------|
| `src/net/arena.js` | shared pure data | `ARENAS` table + helpers (`zoneOf`, `baseSpawn`, flag positions, routes, bounds) — D-06 |
| `src/net/coopRun.js` | shared pure | wave curve, composition, `gradeRun()`; client renders, server decides |
| `src/net/rotation.js` | shared pure | `cleanRotation()`, step defaults, `cycleScore()` |
| `server/sim/flags.mjs` | server pure | CTF flag state machine + artillery schedule |
| `server/sim/roles.mjs` | server pure | role quotas, human-role inference, objective layer for `roomSim` |
| `server/sim/waves.mjs` | server pure | wave controller, pool, medkits, ground objective |
| `src/mp/ctf.js`, `src/mp/waveHud.js`, `src/mp/rotationBuilder.js`, `src/mp/modeState.js` | browser | flag/hologram rendering, wave HUD + results, builder UI, `curMode()` |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| New `MSG` types `FLAG`, `WAVE`, `MODE`, `READY`, `VOTE` | Piggy-back everything on `MATCH`/`SCORE`/`SNAP` | `SNAP` is 20 Hz × all clients; state that changes a few times a minute does not belong there. Keep `SNAP` additions to nothing |
| HTML5 Drag-and-Drop API for the builder | Pointer Events + buttons | HTML5 DnD does not fire on touch and gamepad has no pointer; Pointer Events with per-block ◀ ▶ ✕ buttons satisfies mouse, touch and `menuNavigate/menuActivate` |
| Server-held boss simulation | Host-run boss + server-held `{kind,hp}` | Server-run bosses are explicitly out of scope this milestone |

**Installation:** none (`npm ci` as before).

**Version verification:** no package added; existing versions read from `package.json` this session (`ws ^8.22.0`, `playwright-core ^1.63.0`, `eslint ^10.10.0`).

## Package Legitimacy Audit

No external packages are installed by this phase, so the legitimacy gate (`package-legitimacy check`) does not apply.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
 HELLO (mode, room, rules{sl,tl,ts,mh,wv,lw,df,rot})        client page load: MODES[net.mode] -> wire modules once
        |                                                            ^  (rotation: superset row + curMode() runtime switch)
        v                                                            |
  join(): create room -> cleanRules(raw, caps, mode)  -> room.rules / room.rot.steps -> WELCOME(+cur, arena, ctf, run, rota)
        |
   20 Hz tick (tickRoom)  ----------------------------------------------------------------------------+
        |                                                                                              |
        +-> advanceMatch(room, now)  warmup -> live -> [sudden] -> end -+-> next warmup (same mode)    |
        |         (match clock, paused when empty)                      +-> switchStep()  (rotation)   |
        |                                                                                              |
        +-> objective engine by modeOf(room).objective:                                                |
        |     'ctf'   flags.step(dt, planes) -> events: pickup/drop/return/capture/stalemate/flak      |
        |                  |-> scoreCapture() -> room.score++ -> checkLimits() -> endMatch()           |
        |                  |-> payXp(...,'objective')   |-> FLAG msg  |-> BOT_FIRE flak / forced DOWN  |
        |     'waves' waves.step(dt, ...) -> spawn wave bots, pool, breather, medkits, boss, grade     |
        |                  |-> WAVE msg  |-> run end -> endMatch(run result) -> vote -> restart/retry   |
        |                                                                                              |
        +-> roomSim.advance(): 60 Hz steps; before each bot's stepAce, every ~20 frames (staggered):   |
        |       objective.think(bot)  ->  ace.patrol / ai.waypoint / ai.rally  (brain unchanged)       |
        |       adapter.targets(bot)  ->  filtered by role/carrier group (objective.targets)           |
        |                                                                                              |
        +-> SNAP (players, bots, bullets, missiles, fx)  -- unchanged shape -------------------------+
```

### Recommended Project Structure

```
src/net/
├── protocol.js      # MODES rows ctf/coop/rotation, cleanRules (+wv,lw,df,rot), MSG FLAG/WAVE/MODE/READY/VOTE, BOSS_KINDS
├── arena.js         # NEW: ARENAS.islands { flags, starts, bounds, caution, routes } + pure helpers
├── coopRun.js       # NEW: waveBudget(), composeWave(), gradeRun()
└── rotation.js      # NEW: cleanRotation(), DEFAULT_ROTATION, cycle points
server/sim/
├── flags.mjs        # NEW: CTF engine (pure)
├── roles.mjs        # NEW: role quotas + inference + objective layer (pure)
├── waves.mjs        # NEW: wave controller (pure)
├── botDirector.mjs  # arena-aware spawn points; enemy team may be wave-managed
└── roomSim.mjs      # optional `objective` + `arena` options; `farms` per bot; pickups for medkits
server/server.mjs    # modeOf(room); scoreCapture(); switchStep(); FLAG/WAVE/MODE senders; boss record; vote
src/mp/
├── modeState.js     # NEW: curMode(), onModeChange() fed by WELCOME.cur / MODE
├── ctf.js           # NEW: team flags, carrier trail/radar, hologram boundary, caution HUD, flak
├── waveHud.js       # NEW: wave banner, pool, breather countdown, medkits, run results, vote
├── rotationBuilder.js # NEW: two-step builder dialog (blocks, then per-mode rules)
└── (rooms.js, match.js, scoreboard.js, index.js, bots.js, careerLink.js: mode-aware edits)
src/career/save.js   # stats.coop section (whitelist in sanitize + applyDelta)
```

### Pattern 1: Objective layer over existing brain hooks (the research flag)

**What:** A server-only module (`roles.mjs`) gives each CTF bot a role and, every ~20 sim frames (staggered by bot index; ~3 Hz per bot, no rng draws), writes **only data the brain already reads**. No change to `stepAce` decision code.
**Why this is possible — what the brain reads today** (all [VERIFIED: src/sim/ace.js, read this session]):
- Mode is `engage` (a target is *seen*: in `visualRange` and the sight cone, or within `nearAwareness`), else `hunt` (flies to `ai.lastKnown` for `searchTime` frames) else `patrol`; `patrol` flies to `ai.waypoint` and, once within 200 of it, draws a new random waypoint **inside `ace.patrol = {center, radius}`**. So writing `ace.patrol` and `ai.waypoint` each think tick fully steers any bot that has no target.
- `ai.rally` — `if (ai.rally && Math.hypot(pos.x - ai.rally.x, pos.z - ai.rally.z) < RIVAL.rallyRadius) ai.rally = null;` (ace.js:141) with `rallyRadius: 250` (config.js:118): while set, the bot acquires targets only inside `nearAwareness` (150, config.js:113) and `patrolPoint` returns the rally point first. This is exactly "run home / run to the flag": the carrier gets `ai.rally = homeFlagPoint`; it self-clears within 250 and the bot then circles the patrol area (set `patrol = {center: homeFlag, radius: 30}`).
- `world.targets(ace)` → the adapter's `targetsFor(bot)` list; `acquire()` picks the *nearest* seen entry. Returning a **filtered list** biases target choice with no brain change: for a bot assigned to the enemy carrier's group, list = `[carrier + enemies within ESCORT_R of the carrier]` → nearest of that set is the "nearest escort or defender" (D-11) and a frontal run at the carrier through the wall is never forced (it only attacks what is nearest).
- `createAce({ farms })` — roomSim hard-codes `farms: true` (roomSim.mjs:191, `waypoint: waypoint ?? flagWaypoint(rng, ground), patrol: flagPatrol(ground), farms: true, rally, quiet: true`). CTF bots must **not** farm base units; make `farms` a per-bot option (default true → TDM unchanged).

**Role table → brain writes** (planner: all numbers [ASSUMED] tunables):

| Role | Brain writes (each think tick) | `targets()` list | Notes |
|------|-------------------------------|------------------|-------|
| defend | `patrol = {center: ownFlag, radius: ~250}`, `waypoint` inside | normal (nearest enemy) + enemy carrier priority if within ~900 of own flag | Warmup: circle over own flag (D-14) |
| attack | `patrol = {center: enemyFlag, radius: ~30}` (fly-through; pickup radius ~45) via route waypoints from arena data; after pickup becomes carrier: `ai.rally = ownFlag`, `patrol = {ownFlag, 30}` | normal; while en route avoid being pulled off: set `ai.rally` to the next route node only for the first leg (like the TDM flag rally) | Needs own flag *home* to score; otherwise holds near home (stalemate path) |
| hunt | `patrol = {center: enemy-flag-to-midfield band, radius: ~400}`; with enemy carrier alive → `waypoint = carrier pos` each tick | enemy-carrier group only while the carrier is within ~1200; else normal | Team ace is always `hunt` (D-07); outside the ratio |
| carrier (bot) | `ai.rally = ownFlag point` re-set each tick if cleared and still far (>45) | normal (brain keeps `engage` if something is within 150) | D-10 full tier speed; D-16: same under artillery |
| escort | `patrol = {center: friendlyCarrier.pos + offset(slot, heading), radius: ~40}`; offsets rotated by carrier heading, spacing ≥ `RIVAL.separation` 120 (config.js:122) or `avoidTraffic` pushes them apart | normal (breaks formation on contact; re-forms by waypoint) | D-09/D-13; apply to bot carriers too [ASSUMED A3] |
| flag-chase | `rally`/`waypoint` = the falling/grounded flag's current position, `patrol.radius = 40` so the brain's own "reached waypoint → new random one" stays inside the pickup radius | normal | D-12: at most 2 per side, chosen by distance & role |

**Role quotas (D-07, D-15):** the ace is `hunt` and outside the ratio. For the remaining `n` pilots (humans + bots, ace excluded): `base = floor(n/3)` each; the remainder `r = n mod 3` goes to *attack first, then defend*. N=5 with ace → ace hunts, 4 others: 1 def / 2 att / 1 hunt. Reaction (D-15): ±1 shift at a 2-capture difference.
**Which bot gets which role:** medium (slots 1–2) → attack, easy (slots 3–4) → defend, overflow by slot order. Rationale: carriers need full-speed airframes (`speedScale` easy 0.85 vs medium 0.95 vs hard 1, config.js:162-164); a weak home guard is cheap.
**Human role inference (D-08), every ~5 s, hysteresis:**
```text
features per human h (accepted pose c.p, c.q): dOwn, dEnemy (to flags), cos = heading · (enemyFlag - p)/|..|, carrying
raw role: carrying -> attack; dOwn < R_DEF(≈350) -> defend; cos > 0.5 && dEnemy < dOwn -> attack; else hunt
hysteresis: a human's role changes only after the same raw role is seen on 2 consecutive evaluations (10 s) OR dwell > 20 s;
            bot reassignments keep a 15 s minimum dwell and never move a carrier or a bot within 250 of a flag it is assigned to.
fill: need[role] = quota[role] - humansIn[role] (>= 0); assign non-ace bots greedily by (current role first, then slot order).
```
Pattern follows the Pogamut/UT2004 CTF course material: a central role assignment where state events (flag taken/dropped) trigger role switches (e.g. attacker → flag seeker). [CITED: https://diana.ms.mff.cuni.cz/pogamut_files/lectures/2014-2015/Pogamut_3-2015-Lecture-10-Slides-CTF.pdf — via search summary only; MEDIUM]

**Arena bound for bots (one optional brain addition):** `applySafety` steers back at `MAP_BOUNDARY * RIVAL.boundaryFrac` (ace.js:276) and `stepAce` crashes at `Math.abs(pos.x) > MAP_BOUNDARY` (ace.js:197) — both at 2000-scale. The CTF arena is ~±600×±1000, so bots would fly out of it. Add an optional `world.arena` (like `world.levelCap`, SP's `spWorld` never sets it) with a soft inset test that `des.lerp`s back, and let the *server* down any bot (and human) past the hard boundary. The SP golden `aceTrace` stays exact because the branch is not taken without `world.arena` — **verify with `npm run test:browser -- aceTrace` and the `sim-bench` checksum (see Validation).**

### Pattern 2: Flag engine (pure, ticked by the match clock)

**What:** `createFlags({ arena, heightAt })` → `{ flags, step(dtMs, planes), onLeave(key), reset(), snapshot() }`; `planes = [{ key, team, p:[x,y,z], alive }]` for humans and bots. State per flag: `home | carried(by) | falling(p0, t0) | ground(since)`.
**Rules (decisions already locked, mapped to states):**
- Pickup: an alive plane of the *other* team inside the flag's cylinder (horizontal r ≈ 45 around the pole axis, vertical band around cloth/top; geometry [VERIFIED: src/net/teamFlag.js:15] `export const FLAG = Object.freeze({ x: 0, z: 0, pole: 110, clothW: 44, clothH: 26, patrolRadius: 700 });` and `flagTopY = ground => Math.max(ground, waterLevel) + FLAG.pole + 6` at :18). Warmup/results: engine frozen (nothing scores).
- Capture: carrier of team T inside its *own* flag's cylinder **and own flag state is `home`** → `scoreCapture(T)`; flags reset home.
- Own-team touch of a `falling`/`ground` flag → `return` at once (D-03). Enemy touch of a `falling`/`ground` flag → becomes `carried` again (continue attack).
- Ground timer: 30 s on the **match clock** from landing (D-03 states the 30 s is "on the ground or water … untouched"; roadmap SC2 says "returns home after 30 s untouched" — both satisfied; total fall + wait ≤ ~60 s). A flag that would come down outside the **caution** line returns home at the drop.
- Parachute descent: fixed per-flag `vy = -max(4, (y - floor)/25)` units/s from drop height → ≈ 25 s from the ceiling (D-03 "about 20–30 s"); `floor = max(heightAt, waterLevel)+1`. Zero horizontal drift (clients extrapolate from `{p0,t0,vy}`, so no per-tick traffic).
- Carrier leaves/disconnects or a carrying bot is trimmed by `director.sync` → treat as downed (drop with parachute) [ASSUMED A4]; `director.sync` must skip/`drop()` a carrier before `removeBot`.
- Stalemate: both flags `carried` for ≥ 60 s of live match clock → artillery tick every 3 s on **both** carriers, damage ramp (e.g. 8,12,16,… capped), `flak` event positions around the plane; server tracks cumulative flak per carrier and **force-downs the carrier at ≥ its reported `mh`** (reuse the DOWN path; `DOWN` naming a still-flying player already downs that page — protocol doc). First carrier downed → flag falls, stalemate ends.

**Timers use the match clock, never `setTimeout`/`Date.now()` deltas** (paused when empty, capped dt 1000 ms per tick — T-03-07 pattern, [VERIFIED: server.mjs `advanceMatch` m.ms accumulation, lines 781-790]).

### Pattern 3: CTF scoring reuses the generic lifecycle

[VERIFIED: server/server.mjs:728, 737, 855-857] `const lifecycle = room => MODES[room.mode].match ?? null;` · `const scoring = room => !lifecycle(room) || room.match?.phase === 'live' || room.match?.phase === 'sudden';` · in `scoreDeath`: `if (MODES[room.mode].teams && (victimTeam === 0 || victimTeam === 1)) room.score[byTeam === 0 || byTeam === 1 ? byTeam : 1 - victimTeam]++;`

- CTF row: `{ label:'Capture the flag', pvp:true, enemies:true, hostAuthority:true, teams:true, serverBots:true, match:'teams', levelCap:3, objective:'ctf', killScore:false, arena:'islands' }`. `room.score = [redCaptures, blueCaptures]`.
- Gate the kill-score line with `MODES[...].killScore !== false`; `tally` (kills/deaths stats) stays — CTF still shows K/D.
- `scoreCapture(room, team, carrierKey)`: `if (!scoring(room)) return; room.score[team]++; payXp(room, carrierKey, CAPTURE_XP, 'objective'); broadcast SCORE; checkLimits(room, carrierKey)` — `checkLimits` already ends at `Math.max(...room.score) >= scoreLimit` and breaks a sudden-death tie when `leader(room) !== null`; `timeUp` already sends a tie to sudden death. **No new end-of-match code for CTF.**
- Defaults: `cleanRules` currently defaults `sl` to `MATCH.scoreLimit` (30) and clamps 1..200 ([VERIFIED: protocol.js:92, :112]). Add per-mode overrides on the MODES row: `defaults:{scoreLimit:3,timeLimitMs:600000}`, `bounds:{scoreMax:10}`; `rulesText` ("30 kills") and `rulesLine` in `rooms.js` need a mode-aware noun (`captures`).

### Pattern 4: Arena data (D-06) — numbers that satisfy D-05

[VERIFIED: src/config.js:25] `export const maxSpeed = .8, minSpeed = .02;` → 0.8 u/frame × 60 = **48 u/s**; dive boost allows 1.8× (protocol.js VALIDATION comment "Dive boost allows up to 1.8 × maxSpeed") = 86.4 u/s. [VERIFIED: protocol.js:131] `const TEAM_Z = 0.55 * MAP_BOUNDARY, TEAM_Y = groundLevel + 95;` → today's team starts are 2200 apart = **45.8 s** of flight: too far for D-05, so CTF bases must be pulled in.

Proposed `ARENAS.islands` (all [ASSUMED] tunables, derived):
- Flags at z = ∓650 (Red keeps TDM's sign convention: `teamSpawn(0)` is z = −TEAM_Z), x = 0 → 1300 apart = **27.1 s** at 48 u/s (inside 25–30 s).
- Hard boundary rectangle half-extents x 600 × z 1000 (350 behind each flag = 7.3 s); caution line inset 150 (= 3.1 s at 48 u/s, 1.7 s at dive speed — state the full-speed basis in the UI spec).
- `starts[team]` = a line abreast 120 behind each flag (replace `teamSpawn`'s hard-coded z for CTF), `respawn` disk radius ~200 (TDM's is 250).
- `routes`: named waypoint polylines per role (`attack`, `defend`, `hunt`) in arena-local coordinates; the island arena needs only 2–3 lane offsets, the bedroom map will put real obstacle-avoiding polylines here without touching mode code.
- Teams, spawn and respawn functions take an optional `arena` argument; **with `arena` undefined they must draw exactly the same rng values as today** (TDM bit-exact).

### Pattern 5: Server artillery on the existing damage path

Server → carrier: `BOT_FIRE { dmg, w:'flak', bot:'ARTILLERY', team:null }` (client path [VERIFIED: src/mp/bots.js onNet(BOT_FIRE) → `damagePlayer(m.dmg, src ?? camera.position)`, flares only stop `m.w === 'missile'`]) + a visual-only burst list in the `FLAG` message. Because HP is client-reported (`acceptState` stores `hp`, clamped), the server adds the forced-DOWN backstop above. Flak damage must not be creditable as a bot kill (`combat.lastHitBy` is the bot record; flak has none → DOWN scores as "no enemy credit"; in CTF that is harmless because kills do not score).

### Pattern 6: Wave controller (`waves.mjs`) and the D-33 curve

State machine inside the `live` phase: `spawning → wave(w) → cleared → breather(20 s) → wave(w+1) … → boss → won | lost`. Pure module: `createWaveRun({ waves, humans, difficulty, loneWolf, rng })`; the server feeds it `(dtMs, aliveEnemies, humansAlive, pool)` and it returns spawn/clear/announce events. Enemy bots are `sim.addBot` on team 1 (not director-filled: add `director.manageEnemy(true)` so `sync` fills only the allied side), removed/cleared per wave; ids only grow, `BOT_ROSTER` already broadcasts changes.

**Curve validation (D-33).** `f(w) = (1+0.35(w−1))^1.5` [computed]: w1 1.00 · w2 1.57 · w3 2.22 · w4 2.94 · w5 3.72 · w6 4.56 · w7 5.46 · w8 6.41. With the ~20 % lighter wave before the boss (`×0.8` on wave n−1) the sawtooth is visible from w4 on. `B0 = 2h+1` (D-22 example) gives 3 enemies for one human, 11 for five at wave 1.

Headless calibration run this session — bot-vs-bot, `hillyWorld`, `levelCap 3`, no humans, spread spawns, 24 seeds per row [VERIFIED: ran /private/tmp/.../scratchpad/calib2.mjs this session; harness condensed in Code Examples]:

| Fight | Result |
|-------|--------|
| 3 medium vs 3 easy | medium wins 22/24 |
| 3 medium vs 5 easy | **easy wins 24/24** (1.3 survivors) |
| 3 hard vs 3 medium | hard wins 13/24, medium 2, 9 timeouts |
| 3 hard vs 5 medium | **medium wins 24/24** |
| 2 hard vs 8 easy | easy wins 24/24 |

Reading: tier quality matters far less than head-count (a medium ≈ 1.3–2.8 easy, a hard ≈ 1.2–2.8 medium in force terms). Fights follow a **square law** (power ∝ count² × quality) [ASSUMED: Lanchester model; consistent with the table]. Consequences:
1. Budget costs by tier should be near **easy 1 : medium ~1.6 : hard ~2.4**, not 1:3:6.
2. A *count* that grows like `f(w)` makes enemy *power* grow like `f(w)²` = `(1+0.35(w−1))^3` → ×41 at w8; linear count (exponent 1.0) gives ×11.9, i.e. already "about x²" in the owner's sense. Recommend the planner start with exponent **1.0–1.25** on count and keep 1.5 only if playtest says waves are too soft.
3. Because count dominates, cap simultaneous enemies (suggest **12 alive**, rest via reinforcement queue/ground-objective reinforcements) and raise strength by tier mix and bot level (levelCap 3) beyond the cap.
4. **Absolute difficulty cannot be set from bot proxies**: a first-pass run (5 *medium-bot* proxies vs 11 easy bots at wave 1, `B0=2h+1`) lost every time, which a real human pilot would not. Humans out-fight bots (their aim, flares, level boost) — the numbers need a UAT playtest (LOW). Build a `tests/wave-balance.mjs` (like `tests/boss-balance.mjs`, `npm run balance`) that reports clear-rate and deaths per wave for h = 1, 3, 5 so tuning is a one-file change.

**CPU/bandwidth check [VERIFIED: ran `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` and `… --team-size 8` this session on an M4]:** 1.67 µs per bot-step at both 8 and 14 bots (linear, checksum `8064f2ec` for the 5-a-side config, `48496a95` for team-size 8); SNAP 978 B at 8 bots, 1469 B at 14. A 16–20-bot co-op room costs well under 1 % of a Pi core's budget even at 4× slower; **bandwidth** (≈ 1.5 KB × 20 Hz × 10 clients ≈ 3 Mbit/s for 14 bots) is the limiter, as `docs/multiplayer/capacity.md` already says. Phase 2 (Pi caps) is paused, so keep `MAX_ENEMIES` a named constant.

### Pattern 7: Pool, medkits, ground objective

- Pool: `room.run.pool` starts `3 × humans`; +1 after a wave with zero human downs; a human DOWN consumes 1 if `pool > 0` and respawns at +3 s (`LIMITS.respawnMs`, [VERIFIED: protocol.js:52] `respawnMs: 3000,`); at `pool == 0` the pilot stays down (`c.respawnAt = Infinity`, spectate); **all humans down and none pending = run lost**. Hook points: `downPlayer` (sets `c.respawnAt`) and the `tickRoom` respawn loop `for (const c of room.players.values()) if (!c.alive && now >= c.respawnAt) send(c, MSG.SPAWN, …)`.
- Breather: 20 s (clock), pool casualties return at its start, skippable when every living human sent `READY`.
- Medkits: server list `room.run.kits = [{id, p, by}]`, one per friendly pilot (humans + allied bots), spawned at the last enemy's death point (or humans' centroid), removed when the next wave starts. Server detects touch (human within ~25, or an allied bot via `roomSim` hook) and sends `WAVE {kit:{id,by}}`; the taker's client heals to full on the server's word (`by === net.id`); allied bot: `bot.ace.hp = bot.ace.maxHp` server-side. **Do not** reuse `roomSim.pickups` for this: it wraps the static manifest lists in a `WeakMap` keyed by `world.pickups` and hands them to every bot's `usePickups` (+15 HP, cooldown per item).
- Ground objective: pick a hostile ground unit group from the World Manifest table (`room.world.units` with `hostile && !air`, nearest to the wave's "from" direction); server owns HP (BOT-08 `damageUnit`); progress = units destroyed. "Convoy" is not available — ground units never move ([VERIFIED: src/mp/coop.js header "ground units never move"]); use a base cluster, or defer convoys.

### Pattern 8: Host-run boss with server-held state (D-25)

- Keep: `bosses.js`, `minions.js`, the `BOSS`/`BOSS_HIT`/`MINION_ACT` relay and `plot.js`'s `setHosting` boss/proxy code. Remove from MP co-op: the quest/arc plot (`QUEST`, `UNIT_SPAWN`, `startQuests`) — D-18.
- Server record: on each `BOSS` from the host, `room.boss = { kind, hp, maxHp, phase, enraged, at }` with `kind ∈ BOSS_KINDS` (add a whitelist to `protocol.js`; the server cannot import `bosses.js`), hp finite in [0, 1e5], never raised except by a `rebirth` kind (phoenix). On `leave` of the host during the boss wave, `HOST` carries `boss: room.boss`; the new host calls `spawnBoss(kind, { hpMul })` then sets `au.hp = held.hp` (add an optional `hp` to `spawnBoss`'s options — one line in `entities/bosses.js`, SP unaffected).
- **Boss pool:** `spawnBoss` finds a spot by `def.where`. [VERIFIED: src/entities/bosses.js:58-69] `kaiju … where: 'sea'`, `kraken … where: 'sea'`, `golem … where: 'peak'`, `robot … where: 'village'`, `alien … where: 'base'`, `zombot … where: 'sky'`, `dragon … where: 'peak'`, `serpent … where: 'sea'`, `phoenix … where: 'sky'`, `hydra … where: 'village'`. Restrict the co-op pool to `sea`/`sky` kinds (kaiju, kraken, serpent, zombot, phoenix): spawnable on every seed and by any successor host. Boss HP: `Math.round(def.hp * (1 + BOSS.hpPerLevel * (state.level - 1)) * hpMul)` (bosses.js:181) — `state.level` is capped (3) in a level-capped mode, so scale with `hpMul = 1 + 0.5·(humans−1)` [ASSUMED] and tune with the existing `balance` harness.
- `BOSS.life: 300 * 60` (5 min escape timer, bosses.js:45): decide what "escaped" means for the run (recommend: counts as run lost at the boss wave, or disable escape in co-op) — Open Question 4.
- Defeat is the host's word: the server pays **its own** boss XP constant (never `m.xp`), accepts `defeat` only after `room.boss.hp` reported ≤ 25 % within the last 5 s, and adds a per-shooter `BOSS_HIT` damage budget in the relay (today only a per-message cap of 300, [VERIFIED: server.mjs:648 `case MSG.BOSS_HIT:` … `dmg: Math.min(300, …)`], so 60 msg/s allows 18 000 dmg/s).

### Pattern 9: Rotation = `room.cur` above `MODES`

- `MODES.rotation` = superset row `{ label:'Rotation', pvp:true, enemies:true, hostAuthority:true, teams:true, serverBots:true, match:'teams', levelCap:3, rotation:true }`; the *effective* row is `modeOf(room) = MODES[room.cur ?? room.mode]`. Replace the 22 `MODES[room.mode]` sites in `server.mjs` ([VERIFIED: grep this session]) — **but not** the room key (`${mode}:${room}`), `roomList()` ordering, nor the manifest `expect.mode` (the manifest hash includes `m<mode>`, [VERIFIED: src/net/hash.js:30] `` const parts = [`v${m.v}`, `s${m.seed}`, `m${m.mode}`]; `` — for a rotation room it stays `rotation` for the whole session, so no re-upload at a switch).
- State: `room.rot = { steps:[{mode, rules}], idx, cycle:{ n, rows:{ 'p<id>': {k,d,caps,waves,pts} } }, home: Map(id → team) }`. `limits(room)`/`room.rules`/`room.teamSize` come from the current step (`activeRules(room)`).
- Switch point: where `advanceMatch` does `else if (m.phase === 'end' && m.ms >= match.resultsMs) enterPhase(room, 'warmup')` (server.mjs:781-790 region) → `nextStep(room)`: after the last step first show a `cycle` results (≈10 s, winner + XP bonus carried in the message and committed once by key, like `commitMatchEnd`, *not* via `payXp`, which refuses outside live phases), then idx wraps. `switchStep`: set `cur`, rules; restore/merge teams (co-op: all humans → team 0, remember `home`; next team mode restores `home`); tear down flags/waves, `director` composition for the mode; `placeAtSpawn` everyone; send `MODE { cur, rules, teams:[[id,team]], step, steps, arena }`, then the usual `MATCH warmup`.
- Slots are `c.slot`, assigned at join and never changed by a switch; `room.stats` is reset at warmup per match (existing), so the persistent record is `room.cycle`.
- `/rooms` rows add `cur`, `left`, `step`, `steps` (additive); the default rotation room comes for free (`Object.keys(MODES)` builds one default `lobby` per mode, [VERIFIED: server.mjs roomList]); D-38: never delete it — on TTL expiry reset instead of `rooms.delete`.
- **Client:** `src/mp/modeState.js` exports `curMode()` + `onModeChange`. Replace load-time `MODES[net.mode]` reads (index.js:58,60,66,67,99,107,112,171,202,208; scoreboard.js:52,55,56; match.js:67 `ffa()`; careerLink.js:60,110; bots.js:457) with `MODES[curMode()]`, and call `setRules({ levelCap, … })` on change. Modules started once (`startFlag`, `startMatches`, `startPlot`, `startBots`) are started for `rotation` as a superset and gate their per-frame work on `curMode()`.

### Pattern 10: Rotation builder usable by pad and touch (D-34)

`session.js` drives any `.menu-screen` dialog: `menuNavigate` (focus order over `button, input, select, summary`), `menuActivate` (clicks the focused control), `menuAdjust` (steps `range/number` inputs and `select`s only), `menuBack` (Escape) — [VERIFIED: src/game/session.js:251-306]. So the builder must be **real buttons**:
- Step 1: a list of mode blocks (`button`s) + an "available" palette; each block has `◀` `▶` `✕` buttons (and Add buttons in the palette). Pointer drag is an *enhancement* (Pointer Events with `setPointerCapture`, `touch-action:none` on a handle) — never the only way.
- Step 2: per chosen mode, the existing rule fields (`number`/`select`) so `menuAdjust` works.
- Link to the server: the URL carries a compact `rot=tdm.30.8.5,ctf.3.10.5,coop.6.0.5.0` string (the page is reloaded via `location.replace` on create, [VERIFIED: rooms.js `roomUrl`]); `net.js`'s `rulesParam` only keeps numeric params, so `rot` needs a string path. Server `cleanRotation`: ≤ 6 steps, each `mode ∈ {tdm, ctf, coop}` (never `rotation`, `pvp`, `skies`), per-step rules through `cleanRules(raw, caps, stepMode)`.
- All text via `textContent`; copy the structure of `rooms.js` (createElement + `textContent`; `innerHTML` only for static templates).

### Anti-Patterns to Avoid
- **Putting objective logic into `src/sim/ace.js`.** It is shared with single-player; every branch risks the golden `aceTrace`. Use the data hooks; the one optional `world.arena` is the exception.
- **`setTimeout`/wall-clock timers for flag return, artillery, breather.** They keep running in an empty room and leak on room close. Use the match-clock accumulator.
- **Sending flag/wave state in `SNAP`.** 20 Hz × all clients for data that changes rarely; use event messages + `WELCOME` for late joiners.
- **Server free-text.** Radio lines must be ids (`took`, `lost`, `covering`, `returned`) rendered from a client table (also the future Polish/English switch, backlog 999.4).
- **Trusting host `BOSS.xp`/`defeat` for payout.** Server-defined constants only.
- **A second hand-written state machine for match end in co-op.** Reuse `endMatch`/`enterPhase`; give the end payload a `kind:'run'` branch.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Match phases, results, payout for CTF | A CTF-specific lifecycle | `enterPhase/advanceMatch/endMatch/checkLimits` with `room.score` = captures | Phase 3 D-15 built it generic; sudden death, draw half-bonus, XP ledger, `commitMatchEnd` all work |
| Rules validation for new fields | Ad-hoc parsing per message | Extend `cleanRules` (round → clamp → default) + `rulesWire` | T-03-17/18 pattern; tests `rulesIgnoredOnLobby`, `roomCapsClamp` already cover the shape |
| Bot target preference | A new target-selection routine in the brain | Filter `adapter.targets(ace)` | `acquire` already picks nearest; no rng, no brain edit |
| Bot "go there and ignore the fight" | New brain mode | `ai.rally` + `RIVAL.rallyRadius` | Existing, self-clearing |
| Respawn spawn-point choice | New spawn solver | `botDirector.spawnPoint` with an arena parameter | Handles clearance, terrain floor, rings |
| Career persistence of grades | New storage | `save.js` `sanitize` + `applyDelta` + backup/migration chain inside format 1 | T-03-01/03 protections come free |
| Results screen DOM | New renderer | `match.js` `pilotRow`/`rowList`/`humanRows` (createElement + textContent) | T-03-31/32 already enforced there |
| Drag-and-drop | HTML5 DnD or a library | Pointer Events + `◀ ▶ ✕` buttons | Touch + pad parity; no frameworks allowed |
| Gamepad navigation in the builder | Custom pad code | `menuNavigate/menuActivate/menuAdjust` over real controls | Phase 6 D-10 |
| Boss logic | Server boss | Existing host-run `bosses.js` + `spawnBoss(kind,{hpMul,hp})` | Roadmap: server-run bosses out of scope |

**Key insight:** every piece the phase needs has an existing seam; the work is *wiring state machines to those seams* and making the load-time `MODES[net.mode]` assumptions switchable.

## Common Pitfalls

### Pitfall 1: Kills still score in CTF
**What goes wrong:** captures and kills both increment `room.score`; a 3-capture limit ends on 3 kills.
**Why:** `scoreDeath` increments for any `teams` mode, including on a crash or an unattributed DOWN ("the other team +1").
**How to avoid:** `killScore:false` gate on that single line; keep `tally`. **Warning sign:** a CTF match ending with no capture.

### Pitfall 2: `lifecycle()` kinds are compared by string
**What goes wrong:** co-op `match:'waves'` falls through `checkLimits`, `matchXp` (`winner === c.team` / `ffa`) and the client `ffa()`/`commitMatchEnd` (`m.winner === net.team`) as a "team" match.
**How to avoid:** add explicit `'waves'` branches; the end payload carries `kind:'run'`, `won`, `grade`, `waves`, `lost`, `ms`; `commitMatchEnd` maps `won` to win/loss; the client results has a separate `showRunEnd`. Every `net.team`-based read must use the **current** team (it changes at a rotation switch).

### Pitfall 3: Building THREE objects at module load in new `src/mp` modules
**What goes wrong:** seeded maps drift (uuid draws shift `?seed=` maps vs master) and the World Manifest hash differs (`WORLD_BAD`).
**How to avoid:** all flag/hologram/medkit/flak meshes are created lazily inside `onHook('worldReady')` or later; never at import. Check with the existing `worldHashMatches` browser check and `worldMismatches` = 0. (Established: 01-03 decision, T-03-12/25.)

### Pitfall 4: Golden regressions from "tiny" brain/roomSim edits
**What goes wrong:** an extra `rng()` draw or a changed spawn call order changes TDM bots, `sim-bench` checksum and parity tests.
**How to avoid:** objective code never draws from the room rng (own `mulberry32(seed ^ …)` stream, or none); arena/farms options default to today's behaviour. Gate: `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` must still print `"checksum":"8064f2ec"` (and `48496a95` with `--team-size 8`) before and after each server-sim plan; `npm run test:browser -- aceTrace` for `src/sim` edits.

### Pitfall 5: Enemy wave bots flood the stats table
`BOT_STATS_MAX = 64` ([VERIFIED: server.mjs:88]) limits `b:` rows; 11 enemies × 8 waves = 88 unique names. Do not tally enemy wave bots (or reuse a small name set); the scoreboard then keeps allies + humans. Also `leave()`/`sync` delete `b:<name>` stats for removed bots.

### Pitfall 6: Timers and empty rooms
The 30 s flag return, 60 s stalemate, 20 s breather, wave reinforcement timers, the boss record's `at` — all on the match clock. `roomSim.advance` already pauses with no humans; flags/waves must pause the same way.

### Pitfall 7: Stalemate artillery cannot rely on client HP
Client-reported `hp` is clamped but a modified client can ignore `BOT_FIRE`. Backstop: cumulative flak ≥ `mh` → server `DOWN`. Also treat `STATE.hp` rising during the stalemate as no evidence.

### Pitfall 8: Joining/leaving carriers and the director
`director.sync` trims `mine.pop()` (weakest slot) when a human joins — if that bot carries a flag, drop it first. A human leaving while carrying: drop (parachute). A joining human at the moment of a mode switch: placed by the new mode's rules.

### Pitfall 9: Rotation switch leaves stale per-mode state
Flags, wave run, medkits, `lastPvpHit`, `ledger`, `medals`, `c.graceUntil`, bot roster. `switchStep` must call a single `resetForMode(room)`; `director.restart()` re-creates bot levels; `net.team`/peer teams updated by `MODE`; `resetProgression()` on live (already done at `handleMatch`).

### Pitfall 10: Create-room dialog and tests that enumerate modes
`tests/mp-browser.mjs` `pickerListsEveryMode` hard-codes `['Team deathmatch · lobby', 'PvP · lobby', 'Co-op · lobby', 'Shared skies · lobby']` and `createRoomDialog` expects fields `['sl','tl','ts','mh']`; `tests/mp-server.mjs:644` has `PROTOCOL_VERSION === 12`. Update with the change that causes them.

### Pitfall 11: Wave balance judged from bot proxies
See Pattern 6: proxies lose where humans win. Do not ship numbers from the harness alone; schedule a playtest checkpoint (`human_verify_mode: end-of-phase`).

### Pitfall 12: Co-op joins need a spectate state that does not exist yet
D-30 "team camera": no spectator camera exists in `src/`. Minimal version: keep the player `_playerDown` overlay and follow an ally's `remoteViews()` pose with the existing camera rig; flag as UI work for `/gsd-ui-phase`.

## Code Examples

Skeletons only — every numeric constant below not quoted in a [VERIFIED] line above is an **[ASSUMED]** tunable.

### Flag engine core (server, pure)
```js
// server/sim/flags.mjs — skeleton. States: 'home' | 'carried' | 'falling' | 'ground'
export function createFlags({ arena, heightAt }) {
    const mk = team => ({ team, state: 'home', carrier: null, p: [...arena.flags[team].p], t0: 0, vy: 0, since: 0 });
    const flags = [mk(0), mk(1)];
    const R = arena.pickupR; // [ASSUMED] ~45
    const near = (f, p) => Math.hypot(p[0] - f.p[0], p[2] - f.p[2]) <= R && Math.abs(p[1] - f.p[1]) <= arena.pickupDy;
    function step(dtMs, planes, now) {
        const events = [];
        for (const f of flags) {
            if (f.state === 'falling') { f.p[1] = Math.max(f.floor, f.p[1] + f.vy * dtMs / 1000); if (f.p[1] <= f.floor) { f.state = 'ground'; f.since = 0; events.push({ type: 'landed', team: f.team }); } }
            else if (f.state === 'ground' && (f.since += dtMs) >= 30000) { toHome(f); events.push({ type: 'return', team: f.team, by: null }); }
            for (const pl of planes) {                 // pickups, returns, catches
                if (!pl.alive || f.state === 'carried' || !near(f, pl.p)) continue;
                if (pl.team === f.team) { if (f.state !== 'home') { toHome(f); events.push({ type: 'return', team: f.team, by: pl.key }); } }
                else { f.state = 'carried'; f.carrier = pl.key; events.push({ type: 'pickup', team: f.team, by: pl.key }); }
            }
        }
        for (const pl of planes) {                     // capture: carrying the enemy flag into a *home* own flag
            const theirs = flags.find(f => f.state === 'carried' && f.carrier === pl.key), own = flags[pl.team];
            if (theirs && own.state === 'home' && pl.alive && near(own, pl.p)) { toHome(theirs); events.push({ type: 'capture', team: pl.team, by: pl.key }); }
        }
        return events;
    }
    return { flags, step /* drop(key,p), onLeave(key), reset(), snapshot(), stalemate(...) */ };
}
```

### Bot objective hook in `roomSim.step` (server)
```js
// before stepAce(bot.ace, dt, adapter) — objective is optional; TDM passes none, so nothing changes
if (objective && (frame + bot.index) % 20 === 0) objective.think(bot, frame);   // writes ace.patrol / ai.waypoint / ai.rally only
// adapter: targets: ace => objective ? objective.targets(botOf(ace), targetsFor(botOf(ace))) : targetsFor(botOf(ace)),
```

### Optional arena bound in the brain (SP-neutral), `src/sim/ace.js` `applySafety`
```js
const lim = MAP_BOUNDARY * RIVAL.boundaryFrac;                      // existing, ace.js:276
if (Math.abs(p.x) > lim || Math.abs(p.z) > lim) des.lerp(_tmp2.set(-p.x, 0, -p.z).normalize(), 0.6);
if (world.arena && world.arena.outsideSoft(p)) des.lerp(world.arena.inward(p, _tmp2), 0.6); // only servers set world.arena
```

### Compact grade function (shared pure, `src/net/coopRun.js`)
```js
export function gradeRun({ waves, cleared, bossCleared, livesUsed, elapsedMs, retried }) {
    const max = 100 * (waves - 1) + 200 + 100;                         // [ASSUMED] weights
    const par = 90000 * waves, tempo = bossCleared ? 100 * Math.max(0, Math.min(1, (par - elapsedMs) / par)) : 0;
    const pts = 100 * cleared + (bossCleared ? 200 : 0) + tempo - 40 * livesUsed;
    const r = pts / max;
    let g = r >= 0.9 && livesUsed === 0 ? 'S' : r >= 0.75 ? 'A' : r >= 0.55 ? 'B' : r >= 0.35 ? 'C' : 'D';
    if (retried && 'SA'.includes(g)) g = 'B';                           // D-26 cap
    return { grade: g, points: Math.round(pts) };
}
```

### Wave-curve harness (headless; condensed from the run used above)
```js
// tests/wave-balance.mjs (proposed): bot-vs-bot, team 0 = human proxies + allies, team 1 = composed wave
const sim = createRoomSim({ world: hillyWorld(), rng: mulberry32(seed), levelCap: 3, onEvent });
const spot = (team, i) => ({ p: [(i % 5 - 2) * 70 + (team ? 35 : 0), TEAM_Y + Math.floor(i / 5) * 30, teamSpawn(team, 0).p[2] + (team ? 1 : -1) * Math.floor(i / 5) * 140], q: teamSpawn(team, 0).q });
// add bots, loop sim.step(1) until a side is wiped or 300 s; report clear-rate, proxy downs, time per wave and humans (h = 1, 3, 5)
```
Spread spawns matter: the TDM start line puts mirrored slots on a head-on collision course and same-team spawns on top of each other (first run: lone proxy died in a mid-air at ~26 s every time).

### Role quota
```js
export function quotas(n /* pilots excluding the ace */) {
    const base = Math.floor(n / 3), r = n % 3;
    return { attack: base + (r >= 1 ? 1 : 0), defend: base + (r === 2 ? 1 : 0), hunt: base };   // ace adds one hunter
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Co-op = free flight, host-run Ace Hunt + Freaky plot | Co-op = server-run wave run with pool/grade; only the boss stays host-run | This phase (D-18) | Removes `plot.js` quest path from MP; `coop.js` shared ground units stay |
| TDM: one centre flag as the bots' rally | Per-team flags from arena data; centre pole becomes a landmark | This phase (D-01, D-06) | `flagWaypoint/flagPatrol` stay for TDM; CTF bots use arena routes |
| Mode fixed at room creation | Room-level `cur` above `MODES` | This phase (D-34) | 22 server sites + ~15 client sites become mode-aware |

**Deprecated/outdated:** host-run Ace Hunt in MP co-op (`startBots` pvp/coop path stays for **pvp**); shared Freaky plot in MP (stays in single-player).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Fights follow a square law (power ∝ count² × quality) | Pattern 6 | Wave curve exponent advice would be off; harness would show it |
| A2 | Exponent 1.0–1.25 on count is a better start than 1.5 | Pattern 6 | Waves too soft/hard; tuned in `wave-balance` and UAT |
| A3 | Escort also applies to bot carriers (attackers only), not just human carriers | Pattern 1 | D-09 says human carrier only; bots would not escort bot carriers (weaker, still compliant) |
| A4 | A carrier who disconnects or is trimmed drops the flag (parachute) rather than returning it | Pattern 2 | Edge behaviour; low impact |
| A5 | Allied bots respawn after 3 s like TDM and do not consume the pool | Open Question 2 | Waves too easy/hard; D-21 only says they don't consume the pool |
| A6 | Co-op also uses `levelCap: 3` | Pattern 9 | MATCH-06 names only TDM/CTF; an uncapped boss/wave curve would break balance. Needs owner nod |
| A7 | Arena numbers (flags ∓650, hard bound 600×1000, caution inset 150, pickup r 45) | Pattern 4 | Tuned by play; planner may change |
| A8 | Objective XP values (capture 200, return 50, carrier kill +50, wave clear 50·w, boss 300) | Pattern 3 | Discretion area; owner says new *medals* need a nod, XP values do not |
| A9 | Bumping `PROTOCOL_VERSION` to 13 is the right call | Summary | If kept at 12, a cached old client can join a wave-run `coop` room and start the host-run plot |
| A10 | Boss pool = sea/sky kinds {kaiju, kraken, serpent, zombot, phoenix}; boss `hpMul = 1 + 0.5·(h−1)` | Pattern 8 | Owner deferred the boss choice; planner picks |
| A11 | Bandwidth, not CPU, limits a 16–20-bot co-op room on the Pi | Pattern 6 | Pi caps are unmeasured (Phase 2 paused); `MAX_ENEMIES` stays a constant |
| A12 | The Pogamut CTF role-switch pattern is representative | Pattern 1 | Only used as supporting precedent |

## Open Questions (RESOLVED)

Every item below was settled during planning on 2026-10-10; the plan named in each **RESOLVED** line records the decision in its "Decisions (open questions settled here)" section.

1. **Bump `PROTOCOL_VERSION` to 13?**
   - What we know: the orchestrator brief prefers additive v12; D-18 changes what `coop` *means*; a bump is one constant + `tests/mp-server.mjs:644`; server reply is "protocol N ≠ server 13 — reload the page".
   - Unclear: owner preference for an unchanged number.
   - Recommendation: bump (new message types alone would be additive-safe, but the co-op semantic change is the "truly needed" case).
   - **RESOLVED (plan 04-01):** `PROTOCOL_VERSION = 13` — one constant plus the renamed `protocolV12Rejected` check; a cached v12 Pages client is turned away with "reload the page" before plan 05 changes what `coop` means.
2. **Do allied bots respawn in a wave run?** (D-21 says only that they don't consume the pool.) Recommendation: respawn after 3 s as in TDM; make it one constant.
   - **RESOLVED (plan 04-06):** allied bots respawn after 3 s like TDM (one constant) and never consume the pool (A5).
3. **Do allied bots' deaths feed the grade?** (D-27 "count fully as team members".) Recommendation: grade input = pool lives only; show ally losses in the stats row.
   - **RESOLVED (plan 04-06):** grade input = pool lives only; ally losses appear in the stats row; the D-27 reading is listed for the owner's confirmation at UAT.
4. **Boss "escape" after 5 min (`BOSS.life`)** — run lost, or disable escape in co-op? Recommendation: disable for the run's boss (pass a flag), keep a generous co-op time cap.
   - **RESOLVED (plan 04-07):** the run's boss never escapes (`escape: false`); the room's time limit is the only cap.
5. **CTF world: `enemies:true` (bases fire, bots farm)?** Recommendation: keep the TDM world (`enemies:true`, same manifest) but `farms:false` for CTF bots; bases outside the arena are inert. Confirm bases near the arena do not shoot into the safe area unexpectedly.
   - **RESOLVED (plan 04-01; bots `farms:false` in plan 04-04):** CTF keeps the TDM world and manifest (`enemies: true`); plan 01's human-check watches for bases firing into the safe area.
6. **Mid-run join spectator camera (D-30)** — scope for `/gsd-ui-phase`.
   - **RESOLVED (plan 04-06):** the existing down-camera orbit follows the nearest living ally (`_gameOverPos`); no camera.js change and no UI phase needed (Pitfall 12).
7. **Radio language (backlog 999.4)** — keep lines as ids + one client table.
   - **RESOLVED (plan 04-04):** `MSG.RADIO` carries ids from `RADIO_IDS`; one English client table `RADIO_LINES` in src/mp/ctf.js; Polish stays backlog 999.4.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | server, all suites | ✓ | v24.14.1 | — |
| npm | scripts | ✓ | 11.12.1 | — |
| Google Chrome (browser suites) | `test:browser`, `test:mp-browser`, `balance` | ✓ | `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` (`BROWSER_PATH` is **unset** in this shell — export it) | Playwright Chromium in `~/Library/Caches/ms-playwright` |
| Raspberry Pi 5 | capacity numbers | ✗ (Phase 2 paused) | — | Keep caps as named constants; `sim-bench` gives per-bot cost |

**Missing dependencies with no fallback:** none for Phase 4.
**Missing dependencies with fallback:** Pi measurements (use named caps).

## Validation Architecture

`workflow.nyquist_validation` is `false` in `.planning/config.json`, but the orchestrator asked for this section, so it is included in brief.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Plain Node scripts with a local `check(name, ok, info)` (`PASS`/`FAIL` lines); Playwright-core for browser suites |
| Config file | none; ESLint flat config `eslint.config.js` |
| Quick run command | `npm run lint && node tests/mp-sim.mjs` (headless sim, seconds) |
| Full suite command | `npm run lint && npm run test:sim && npm run test:mp` (baseline this session: lint clean; `test:mp` **219 PASS / 0 FAIL in ~35 s**); then `npm run test:browser` and `npm run test:mp-browser` **one at a time** (CPU-sensitive; check `top -l 1` first; export `BROWSER_PATH`) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CTF-01 | pickup by flying through enemy flag; capture only with own flag home | unit (headless) + server | `node tests/mp-sim.mjs` (flags engine), `node tests/mp-server.mjs` (STATE poses near flag → `FLAG`/`SCORE`) | ❌ Wave 0 (`server/sim/flags.mjs`, new checks) |
| CTF-02 | ends at 3 captures / 10 min; stalemate artillery; kills don't score | server | `node tests/mp-server.mjs` (`expire(room)` helper, forced-DOWN backstop) | ❌ Wave 0 |
| CTF-03 | carrier down → parachute → catch / 30 s return; outside-safe-area returns home | headless | `node tests/mp-sim.mjs` | ❌ Wave 0 |
| CTF-04 | roles, quotas, human inference with hysteresis, escort, flag chase; one human + bots both sides plays a full match | headless + server | `node tests/mp-sim.mjs` (scripted humans like `makeRoom`), `mp-server` lone-human match to a capture | ❌ Wave 0 |
| COOP-01 | 5–8 waves, 20 s breather, ready-skip | headless + server | `node tests/mp-sim.mjs`, `node tests/mp-server.mjs` | ❌ Wave 0 |
| COOP-02 | shared pool, +1 after clean wave, lost at empty | server | `node tests/mp-server.mjs` | ❌ Wave 0 |
| COOP-03 | scaling with humans; `gradeRun` table-driven | unit | `node tests/mp-sim.mjs` (pure function), `tests/wave-balance.mjs` (tuning report, not a gate) | ❌ Wave 0 |
| COOP-04 | host-run boss; handover keeps hp; defeat acceptance rules | server + browser | `node tests/mp-server.mjs`; `npm run test:mp-browser` (boss plot checks exist as `plotBoss*`) | partial |
| MATCH-05 | rotation cycles TDM→CTF→co-op; slot/team/cycle rows persist; empty room reset | server + browser | `node tests/mp-server.mjs` (use `match` option with short phases + `expire`), `npm run test:mp-browser` (builder via pad/touch) | ❌ Wave 0 |
| (guards) | TDM bit-exact; SP `aceTrace` exact; SP loads no `src/mp`/`src/net` | regression | `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` → checksum `8064f2ec`; `npm run test:browser -- aceTrace`; `npm run check` | ✅ |

### Sampling Rate
- **Per task commit:** `npm run lint` + the touched headless/server script.
- **Per wave merge:** `npm run test:sim && npm run test:mp` (+ sim-bench checksum when `server/sim` or `src/sim` changed).
- **Phase gate:** full suite green incl. both browser suites run singly, before `/gsd-verify-work`; plus the human playtest checkpoint for wave and bot-role feel.

### Wave 0 Gaps
- [ ] `tests/mp-sim.mjs` — flags engine, roles/quotas/hysteresis, wave controller, `gradeRun`, arena-aware director (keep TDM draws identical)
- [ ] `tests/mp-server.mjs` — CTF end-to-end (poses near flags), kill-score gate, artillery + forced DOWN, bounds death, coop pool/vote/medkit, boss record + handover, rotation switch (slot/team/stats), `cleanRules` extensions, `cleanRotation`
- [ ] `tests/mp-browser.mjs` — flag render + hologram + caution HUD, wave HUD/results, rotation builder by pad and touch, picker rows (`pickerListsEveryMode`, `createRoomDialog` updates)
- [ ] `tests/wave-balance.mjs` — proposed tuning harness (`npm run balance`-style script entry)
- [ ] `tests/career.mjs` — `stats.coop` sanitize/applyDelta/migration round-trip, export/import

## Security Domain

`security_enforcement` is enabled (ASVS level 1, block on `high`).

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no (no accounts) | — |
| V3 Session Management | no | — |
| V4 Access Control | yes | Server authority: flags, pool, scoring, grade are server state; host-only paths stay host-gated (`room.hostId === c.id`) |
| V5 Input Validation | yes | `cleanRules` extension (`wv` 5..8, `lw` 0/1, `df` 0..2, `sl` per-mode bounds), `cleanRotation` (≤ 6 steps, mode whitelist, per-step `cleanRules`), `VOTE`/`READY` enum/boolean only, `BOSS.s.kind ∈ BOSS_KINDS`, hp finite & bounded |
| V6 Cryptography | no | — |
| V7/V11 Error handling, DoS | yes | No `setTimeout`; match-clock timers; per-client msg budget already 60/s; vote/ready rate-limited to one change per phase |
| V8 Data protection | no | — |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Forged rotation list / rules in HELLO of a joiner or on a `lobby` room | Tampering | Read only in the creation branch and not for `DEFAULT_ROOM` (T-03-17 pattern); the default rotation room uses server defaults |
| Oversized `rot` string / absurd values | DoS | length cap, ≤ 6 steps, clamp every number, reject unknown modes; `maxMsgBytes` 8192 |
| Client ignores flak to hold a stalemate / carries forever | Tampering | Server cumulative-damage forced DOWN |
| Client reports a position outside the arena to avoid the boundary kill, or inside to dodge it | Tampering | Server `acceptState` arena check on accepted poses; strikes/CORRECT unchanged |
| Spoofed host `BOSS` (hp, kind, defeat) to win the run / grade | Tampering | Whitelist, monotone hp, plausibility window for `defeat`, server-defined XP, per-shooter `BOSS_HIT` budget; residual host-trust is the documented limit (accept, log in security doc) |
| Medkit / pickup claims from clients | Tampering | Server detects touch from accepted poses; no client claim message exists |
| Vote/ready spam, vote after leaving | DoS/Repudiation | Count only present humans, one vote each, ignored outside the vote window |
| Server-relayed names/radio ids rendered as HTML | XSS | `textContent` only; radio and announcement lines come from client tables keyed by ids; bot names via `botRef`/textContent (existing); `HUMAN_KEY` filter on result keys |
| Corrupt/hostile imported save with a fake `coop` section | Tampering | Whitelist keys `5..8`, grades `S/A/B/C/D`, booleans in `sanitize`; fresh object; migration unchanged (format 1) |
| Cycle/medal/XP double pay on reconnect | Repudiation | Cycle bonus committed once by a key (`ep:cycle:n`) like `matchKey`; ledger lines per present human only |

## Sources

### Primary (HIGH confidence — read in this session)
- `/Users/kronk/VibePilot/.planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-CONTEXT.md`, `.planning/REQUIREMENTS.md`, `.planning/STATE.md`, `.planning/config.json`, `.claude/CLAUDE.md`
- `src/net/protocol.js`, `src/net/net.js`, `src/net/teamFlag.js`, `src/net/hash.js`, `server/server.mjs`, `server/world.mjs`, `server/sim/roomSim.mjs`, `server/sim/botDirector.mjs`, `server/sim/combat.mjs` (header), `src/sim/ace.js`, `src/config.js` (RIVAL, RIVAL_SKILL, constants)
- `src/mp/{index,coop,plot,flag,rooms,match,careerLink,scoreboard,bots(head),worldManifest}.js`, `src/entities/bosses.js`, `src/game/session.js`, `src/career/{save,catalog,medals,nemesis}.js`
- `MULTIPLAYER.md` § 7, `docs/multiplayer/capacity.md`, `03-SECURITY.md`, `03-CONTEXT.md`/`01-CONTEXT.md` decision lines
- Runs this session: `npm run lint` (clean), `npm run test:mp` (219 PASS, 0 FAIL), `tests/sim-headless.mjs`, `tests/sim-bench.mjs` (two configs), and the throw-away wave/calibration harnesses in the session scratchpad (not committed)

### Secondary (MEDIUM confidence)
- Pogamut 3 Lecture 10 (CTF) slides, via search summary: https://diana.ms.mff.cuni.cz/pogamut_files/lectures/2014-2015/Pogamut_3-2015-Lecture-10-Slides-CTF.pdf (role switching on flag events; commander-style assignment)

### Tertiary (LOW confidence)
- Lanchester square-law interpretation of the calibration table; all gameplay constants marked [ASSUMED]

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new packages; existing seams read directly.
- Architecture: HIGH for server/engine/protocol seams; MEDIUM for client mode-switch refactor scope (≈15 sites listed, not all exercised).
- Bot behaviour design: MEDIUM — hooks verified in code; behaviour untested until built.
- Wave tuning numbers and arena dimensions: LOW — need playtest.
- Pitfalls: HIGH — each tied to a read line or run.

**Research date:** 2026-10-10
**Valid until:** 2026-11-10 (stable internal code; revisit if Phase 2 Pi caps land or Phase 6/other work touches `src/mp`)
