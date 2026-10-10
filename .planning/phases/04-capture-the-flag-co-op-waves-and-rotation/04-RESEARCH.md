# Phase 4: Capture the Flag, Co-op Waves and Rotation - Research

**Researched:** 2026-10-10 (forced refresh pass; replaces the same-day first pass that the 11 existing plans were built from)
**Domain:** Server-authoritative objective game modes on an existing vanilla-JS / Node WebSocket multiplayer stack (server-run bots, generic match lifecycle, room rules, host-run boss, career save)
**Confidence:** MEDIUM-HIGH (code seams, engine design and the bot-objective hooks: HIGH, all read or run this session; gameplay tuning numbers and the arena-versus-seeded-map decision: MEDIUM/LOW until playtested and until the owner rules)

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
| CTF-01 | Each team has a server-owned flag; flying through the enemy flag picks it up, and bringing it home while your own flag is home scores | Flag engine (`server/sim/flags.mjs`): pickup cylinder, `home` gate on capture (Pattern 2); arena data and the **seeded-map problem** (Pattern 4) |
| CTF-02 | A CTF match ends at 3 captures or 10 minutes, with a rule that breaks the both-flags-taken stalemate | Generic lifecycle with `room.score` = captures (Pattern 3); `killScore:false` gates the single score-by-death line in `scoreDeath` (the other `score++` at `:690` is the host-ace path, unreachable in serverBots modes); artillery (Pattern 5) |
| CTF-03 | A carrier who is shot down drops the flag; it falls, can be caught mid-air, and returns home after 30 s untouched | Flag states `home / carried / falling / ground` on the match clock (Pattern 2) |
| CTF-04 | Bots play the flag simply: some go for the enemy flag, some guard home, and all chase an enemy carrier | Objective layer over the brain's data hooks, measured by a headless prototype this session; the eight traps and their fixes (Pattern 1) |
| COOP-01 | A co-op run is 5–8 waves of server bots with a short breather between waves | Wave controller as a sub-state machine inside `live` (Pattern 6); curve validated, composition table computed |
| COOP-02 | The team shares a respawn pool; the run is lost when it is empty | Pool gate on `downPlayer` / the `tickRoom` respawn loop; medkits as server pickups (Pattern 6) |
| COOP-03 | Wave strength scales with the number of players, and the run ends with a grade | `B0 = 2h+1` budget, `maxChasers` raise, pure `gradeRun()` (note the `cleared` definition, Code Examples) |
| COOP-04 | The last wave is a Freaky boss (still run by the host — a documented limit) | Host-run `spawnBoss`, server-held record; **boss HP depends on the host's uncapped level** (Pattern 8) |
| MATCH-05 | A rotation room cycles TDM → CTF → co-op; players keep their slot, team and stats across the switch | `modeOf(room)` sweep (17 sites), `switchStep` at the end of results, sim rebuild, D-38 via plain expiry (Pattern 9) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Vanilla ES modules, vendored Three.js r164, **no build step, no frameworks**; no new npm dependencies are needed or recommended. [VERIFIED: /Users/kronk/VibePilot/package.json — `"dependencies": { "selfsigned": "^5.5.0", "ws": "^8.22.0" }`]
- 4-space indentation; named exports, no default exports in core systems; module-level code must not build three.js geometry or materials in `src/mp` / `src/net` (World Manifest hash, seeded-map drift — Pitfall 3). `src/state.js` is the only module-crossing mutable state.
- Graceful degradation, no thrown user-facing errors; `console.warn` for non-fatal; test output uses `PASS` / `FAIL` prefixes.
- Server authority in multiplayer: every new client → server message is cleaned on the server (`cleanRules`, `cleanNemesis`, `cleanPilot` pattern from `03-SECURITY.md`).
- Persistence is browser storage only; the Raspberry Pi 5 CPU/bandwidth budget applies to server-side bot simulation.
- **Git:** commit locally, never push; leave `VibePilot.7z` and `backup/` untouched. Quality gate: ESLint plus the relevant browser / MP suites pass before every commit.
- **Subagent models:** an executor plan whose `files_modified` include `src/sim/`, `server/sim/`, `src/net/protocol.js` or `tests/fixtures/` runs on `opus`; the tracer plan and gap-closure plans too. Nearly every plan in this phase touches `server/sim/` or `src/net/protocol.js`.
- GSD workflow: repo edits start through a GSD command (`/gsd-execute-phase`). This research pass is read-only: nothing committed, nothing pushed.

## Summary

Phase 4 is **server-side state machines plus a data-only steering layer for bots**, not new physics. The match lifecycle (`warmup → live → sudden → end → warmup`), scoring, payout, rules clamping, World Manifest and the bot brain are generic enough to carry CTF and co-op if `MODES` gains rows and the 17 `MODES[room.mode]`-style reads in `server/server.mjs` become `modeOf(room)`, the objective rules live in pure, headless-testable engines under `server/sim/` stepped on the *match clock*, and bots are steered through the brain's existing hooks without editing its decision code. Everything the first research pass found about the lifecycle, protocol, career, menus and boss relay was re-verified against the current source (no code has changed since: `git log` shows only docs commits after `3d88f6d`) and holds; lint is clean, `npm run test:mp` is 219 PASS / 0 FAIL, `npm run test:sim` exits 0, and the TDM sim-bench checksums are still `8064f2ec` (5 a side) and `48496a95` (`--team-size 8`).

The refresh found **three structural gaps and several wrong or untested claims** that the existing 11 plans inherit (full list in "What the refresh changed"). (1) The island map is **seeded random** — islets, 18 base clusters and their guns land at random places, and hostile ground units shoot anything within 600 units — yet the plans put the flags at fixed coordinates (0, ∓650): on the real fixture seed 4242 the Blue flag stands 198 units from an enemy tank group, inside its gun range, and the arena rectangle holds 18 hostile units (10 tanks, 3 destroyers, 2 turrets, 3 fighters). (2) `makeAce` hands every (re)spawned bot `rally = true` and a TDM centre-pole waypoint, so plan 03's `waypoint: null` does **not** stop CTF bots from first flying to the centre pole; I reproduced this in a prototype. (3) The first-pass bot design never ran: I built a throw-away CTF prototype on the real `roomSim` and brain that drives bots only through `ace.patrol`, `ai.waypoint`, `ai.rally`, `ai.sinceFix` and the `targets()` list, and the naive version scores **≈ 0 captures per 5-minute match**; mirrored attack lanes alone cause 122 of 130 attacker deaths (head-on mid-air collisions), and an empty `targets()` list silently disables the brain's ram avoidance. With keep-right lanes, a rally-chain approach, a defender leash and medium-tier attackers the same hooks reach **0.88 captures per match with the D-07 role mix (10/16 matches with at least one capture, first capture ≈ 170 s)** and 1.31 with one more attacker. The research flag ("how bots play the CTF objectives") is therefore answered: they can, entirely through data the brain already reads, but only with the specific disciplines in Pattern 1.

Two further corrections matter for planning. The boss's HP is `def.hp × (1 + 0.2·(level−1)) × hpMul` with `state.level` that **keeps counting past the in-match cap** (`progression.js` header: "levels and XP keep counting"), so a veteran host would spawn a boss 2–3× tougher than a fresh one unless the plan normalises it. And D-38's "default rotation room is never removed" is already satisfied by `roomList()` (it lists every mode's `lobby` whether running or not): letting the room expire like any other gives "reset to the first mode with an empty cycle table" for free and also refreshes the map seed, which the plan's in-place reset would freeze forever.

**Primary recommendation:** keep the plan architecture (pure `server/sim/{flags,roles,waves}.mjs` engines, additive `MODES` rows, protocol 13, `modeOf(room)` sweep), but before executing amend plans 01/03/04/07/09 with the nine corrections in "What the refresh changed" — above all decide how CTF coexists with the seeded island map (Pattern 4), stop arena bots rallying to the TDM pole, and replace mirrored lanes with keep-right lanes plus the other prototype-proven disciplines.

## What the refresh changed (versus the first pass of the same day)

| # | Kind | Finding | Evidence | Plan(s) affected |
|---|------|---------|----------|------------------|
| R1 | **Gap** | Flags at fixed (0, ∓650) on a seeded random island map: bases/guns near a flag; armed bases fire at humans only (bots are immune), range 600 | fixture seed 4242 run this session: Blue site tanks at 198/238/280, 18 hostile units in the arena rect; `hostileUnitShootingRange = 600`; Pattern 4 | 01, 03 (and 09 for rotation) |
| R2 | **Gap** | `makeAce(... rally = true ...)` + `waypoint ?? flagWaypoint(rng, ground)` — every (re)spawned arena bot rallies to the TDM centre pole; `waypoint: null` in the spec does not prevent it | roomSim.mjs:183, :191; reproduced in the prototype | 03, 04 |
| R3 | **Untested → tested** | The objective layer driven only by brain data hooks works but is easy to get wrong: mirrored lanes (122 of 130 attacker deaths = enemy collisions), empty `targets()` removes ram avoidance (`checkThreats` returns when nothing is *seen*), the 10 s search tail, hurt-bot pickup detour, defender chasing | prototype runs (Pattern 1) | 04 |
| R4 | **Wrong claim fixed** | First pass: "`state.level` is capped (3) in a level-capped mode" → boss HP scales with it. Levels keep counting; only stat growth stops | progression.js:27, :34, :35; bosses.js:181 | 07 |
| R5 | **Simplification** | D-38 needs no in-place reset: expiry deletes the room, `roomList` still lists `rotation:lobby`, the next joiner starts a fresh room at step 1 with an empty cycle table and a fresh seed | server.mjs:140-149, :1071 | 09 |
| R6 | **Count fixed** | `MODES[...]` reads in server.mjs: 17 (13 `room.mode`, 3 `mode`, 1 `c.room.mode`), not 22; client: 17 reads in 5 files (`index.js` 10, `scoreboard.js` 3, `match.js` 1, `careerLink.js` 2, `bots.js` 1) | grep this session | 09, 10 |
| R7 | **Gap** | Destroyed units never revive on a client (`setHp` returns when `cur` is not > 0): TDM farming in a rotation cycle and earlier runs deplete the co-op objective clusters | coop.js `setHp`; plan 06 already degrades to a plain wing when `cluster.length < 2` | 06 (note), 09 |
| R8 | **Gap** | Objective modes need a ready sim: if the manifest is late, the 15 s warmup and even `live` run with no flags, bots or waves | server.mjs:379-386, :1076 | 01, 05 |
| R9 | **Evidence added** | Capture-rate and cost-ratio numbers measured (not assumed); Q3A (`ai_team.c`) flag-state team orders as precedent; calibration table re-run and reproduced | prototype + `calib2.mjs` re-run | 04, 05 |
| R10 | **Tooling** | Verify commands in the first pass named a Windows Chrome path | this session's `BROWSER_PATH` check | all (Validation Architecture) |

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Flag state (home/carried/falling/ground), pickup, capture, return | Server (`server/sim/flags.mjs`, ticked from `server.mjs`) | Browser renders from `FLAG` messages | Server-owned flags (CTF-01); clients never decide a pickup |
| Flag sites, bases, bounds, routes (arena data) | Shared pure data (`src/net/arena.js`) **plus** world-generation keep-out (client world build, deterministic per mode) | Server reads the same table | D-06 data not code; the island world is seeded random, so data alone cannot guarantee a playable site (Pattern 4) |
| Hostile base fire during CTF | Browser (each client's copy of a unit shoots its own player) | — | Units are simulated per client; the server cannot silence them, only a rule can |
| Parachute descent and 30 s timer | Server (match clock) | Browser extrapolates the descent | Authoritative position; deterministic from `{p0, vy, t0}` |
| Stalemate artillery | Server decides when and how much (`BOT_FIRE` flak) | Browser applies damage and draws flak | HP is client state today; the server force-DOWNs a carrier whose cumulative flak reaches its max HP |
| Arena hard boundary | Server (`acceptState` + roomSim wall) | Browser draws the hologram and caution HUD | Authority must be server-side |
| Bot roles, escort, flag chase | Server (`server/sim/roles.mjs`) | — | Bots are server-only |
| Role inference for humans (D-08) | Server (from accepted poses) | — | Uses `c.p`, `c.q`, carrier state the server holds |
| Wave composition, breather, pool, medkits, grade | Server (`server/sim/waves.mjs`) | Browser HUD/results; heal applied client-side on the server's word | Pool and scoring authority |
| Freaky boss simulation | Browser (elected host) | Server holds `{kind, hp, maxHp}` from `BOSS` reports | Server-run bosses out of scope (roadmap note) |
| Rotation step list, mode switch, team restore, cycle table | Server (`room.rot`) | Browser: `MODE` message re-wires `curMode()` | Slot/team/stats persistence must survive reconnect-less switches |
| Rotation builder UI | Browser (`src/mp/rotationBuilder.js`) | Server clamps via `cleanRotation` | Pad/touch usable; server never trusts the list |
| Career best grade per run length | Browser (`src/career/save.js`) | — | Browser storage only; `sanitize` whitelist |

## Standard Stack

### Core

No new packages. Everything is the existing stack. [VERIFIED: /Users/kronk/VibePilot/package.json — `"ws": "^8.22.0"`, `"playwright-core": "^1.63.0"`, `"eslint": "^10.10.0"`; Node 24.14.1 / npm 11.12.1 on this Mac]

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| ws | ^8.22.0 | WebSocket server/client | Already used (`server/server.mjs`, `src/net/net.js`) |
| three.module.min.js (vendored) | r164 | Client rendering; also imported on the server for `Vector3` / `Object3D` in `server/sim` | Shared with `src/sim` |
| playwright-core | ^1.63.0 | Browser suites (`test:browser`, `test:mp-browser`, `balance`) | Existing harness |
| ESLint | ^10.10.0 | Gate; `src/sim` has an import allow-list | Existing |

### Supporting (new internal modules)

| Module | Tier | Purpose |
|--------|------|---------|
| `src/net/arena.js` | shared pure data | `ARENAS` table + pure helpers (`zoneOf`, `flagPole`, `arenaSpawn`, `insideCylinder`) |
| `src/net/coopRun.js` | shared pure | wave curve, composition, `gradeRun()` |
| `src/net/rotation.js` | shared pure | `cleanRotation()`, defaults, cycle points |
| `server/sim/flags.mjs` | server pure | CTF flag state machine + artillery schedule |
| `server/sim/roles.mjs` | server pure | role quotas, human-role inference, the objective layer (and the co-op ally layer) |
| `server/sim/waves.mjs` | server pure | wave controller, pool, medkits, ground objective, boss wave |
| `src/mp/{ctf,waveHud,rotationBuilder,modeState}.js` | browser | flags/hologram/flak, wave HUD + results + vote, builder, `curMode()` |
| **new, small, SP-neutral switches (R1)** | browser/world | `RULES.hostileFire` (default true) read at `ai.js:78` and `:106`; `RULES.keepOut` (default `[]`) read by `world/populate.js place()` |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| New `MSG` types `FLAG`, `WAVE`, `MODE`, `READY`, `VOTE`, `RADIO` | Piggy-back on `SNAP` | `SNAP` is 20 Hz × all clients; state that changes a few times a minute does not belong there |
| HTML5 Drag-and-Drop for the rotation builder | Pointer Events + real `◀ ▶ ✕` buttons | HTML5 DnD does not fire on touch and the pad has no pointer; real buttons satisfy `menuNavigate/menuActivate` |
| Server-held boss simulation | Host-run boss + server-held `{kind, hp}` | Server-run bosses are explicitly out of scope this milestone |
| Fixed flag coordinates (plans 01/03 today) | World-gen keep-out + hostile-fire rule (recommended), or per-seed site selection from the manifest | See Pattern 4 and Open Question 8 |

**Installation:** none (`npm ci` as before).

**Version verification:** no package is added; versions read from `package.json` this session.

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
 HELLO (mode, room, rules{sl,tl,ts,mh,wv,lw,df}, rot)         page load: MODES[net.mode] -> wire client modules once
        |                                                       ^  rotation: superset row + curMode() runtime switch
        v                                                       |
  join(): create room -> cleanRules / cleanRotation -> room.rules, room.rot -> WELCOME(+cur, arena, ctf, run, step...)
        |
   20 Hz tickRoom ----------------------------------------------------------------------------------------+
        |  respawns due (c.respawnAt)        <- pool gate for co-op                                         |
        +-> advanceMatch(room, now)  warmup -> live -> [sudden] -> end -+-> next warmup (plain room)       |
        |       match clock, paused when empty, 1 s stall cap           +-> switchStep() (rotation room)   |
        |       objective modes: hold warmup until room.sim exists (R8)                                   |
        +-> objective engine by modeOf(room).objective                                                    |
        |     'ctf'   flags.step(dt, planes) -> pickup/drop/return/capture/stalemate/flak                 |
        |               |-> scoreCapture -> room.score++ -> checkLimits -> endMatch   |-> FLAG msg         |
        |               |-> BOT_FIRE flak to carriers + forced DOWN backstop          |-> RADIO ids        |
        |     'waves' waves.step(dt, ctx) -> spawn wave, pool, breather, kits, objective, boss, grade     |
        |               |-> WAVE msg   |-> won/lost -> endMatch(kind 'run') -> vote -> restart/retry      |
        +-> roomSim.advance(): 60 Hz steps; per bot every 20 frames (staggered):                          |
        |       objective.think(bot)  writes ONLY ace.patrol / ai.waypoint / ai.rally / ai.sinceFix        |
        |       adapter.targets(bot)  -> objective.targets(bot, targetsFor(bot))  (filtered list)           |
        |       adapter.pickups()     -> arena-filtered list in arena rooms                                |
        +-> SNAP (players, bots, bullets, missiles, fx) -- unchanged shape -------------------------------+
```

### Recommended Project Structure

```
src/net/
├── protocol.js      # MODES rows ctf/coop/rotation (+objective, killScore, arena, defaults, bounds, humanTeam, fill), cleanRules, MSG additions, PROTOCOL_VERSION 13
├── arena.js         # NEW: ARENAS.islands + pure helpers; the data D-06 wants (Pattern 4)
├── coopRun.js       # NEW: COOP constants, waveBudget(), composeWave(), gradeRun()
└── rotation.js      # NEW: cleanRotation(), DEFAULT_ROTATION, cycle points
server/sim/
├── flags.mjs        # NEW: CTF engine (pure)
├── roles.mjs        # NEW: quotas, human-role inference, createObjective (CTF) and createAllyObjective (co-op)
├── waves.mjs        # NEW: wave controller (pure)
├── botDirector.mjs  # arena-aware spawns, `fill`, role in the addBot spec
└── roomSim.mjs      # arena, objective, maxChasers, farms/rally/waypoint per bot (Pattern 1 trap T1), arena-filtered pickups
server/server.mjs    # modeOf(room); scoreCapture(); switchStep(); setupMode()/resetForMode(); FLAG/WAVE/MODE/RADIO senders
src/mp/
├── modeState.js     # NEW: curMode(), onModeChange()
├── ctf.js           # NEW: flags, carrier trail/radar, hologram, caution HUD, flak, radio table
├── waveHud.js       # NEW: wave banner, pool, breather, medkits, run results, vote
├── rotationBuilder.js # NEW: two-step builder (real buttons first, pointer drag second)
└── (rooms.js, match.js, scoreboard.js, index.js, bots.js, careerLink.js, plot.js: mode-aware edits)
src/world/populate.js  # R1: optional RULES.keepOut zones in place(); src/ai.js: RULES.hostileFire gate (both default to today's behaviour)
src/career/save.js     # stats.coop section (emptyRecord, sanitize, applyDelta)
```

### Verified source values the examples rely on

Every discrete in-repo value used by this document's patterns and examples, with the file read this session. [VERIFIED: file:lines, quoted verbatim]

| Value | Source (read this session) | Verbatim |
|-------|---------------------------|----------|
| Protocol number | `src/net/protocol.js:26` | `export const PROTOCOL_VERSION = 12; // 12: server-run TDM bots, World Manifest` |
| TDM row (template for new rows) | `src/net/protocol.js:36` | `tdm:   { label: 'Team deathmatch', pvp: true, enemies: true, hostAuthority: true, teams: true, serverBots: true, match: 'teams', levelCap: 3 },` |
| Today's co-op row | `src/net/protocol.js:38` | `coop:  { label: 'Co-op',       pvp: false, enemies: true,  hostAuthority: true },` |
| Respawn delay | `src/net/protocol.js:52` | `respawnMs: 3000,      // shot down → SPAWN` |
| Match defaults | `src/net/protocol.js:92` | `export const MATCH = Object.freeze({ scoreLimit: 30, timeLimitMs: 480000, warmupMs: 15000, resultsMs: 20000, suddenDeathMs: 120000 });` |
| Room caps / rule bounds | `src/net/protocol.js:99`, `:101` | `export const ROOM_CAPS = Object.freeze({ teamSize: 5, humans: 10 });` · `export const RULE_BOUNDS = Object.freeze({ scoreMin: 1, scoreMax: 200, minutesMax: 30 });` |
| cleanRules signature | `src/net/protocol.js:112` | `export function cleanRules(raw, { caps = ROOM_CAPS, defaults = MATCH } = {}, mode) {` |
| Team start geometry | `src/net/protocol.js:131-135` | `const TEAM_Z = 0.55 * MAP_BOUNDARY, TEAM_Y = groundLevel + 95;` · `p: [(k - (TEAM_SIZE - 1) / 2) * 40, TEAM_Y, team ? TEAM_Z : -TEAM_Z], q: team ? [0, 1, 0, 0] : [0, 0, 0, 1]` |
| World bounds / flight | `src/config.js:4-7`, `:25` | `export const MAP_BOUNDARY         = 2000;` · `export const groundLevel          = -50;` · `export const ceilingLevel         = 150;` · `export const maxSpeed = .8, minSpeed = .02;` |
| Hostile gun range | `src/config.js:64` | `export const hostileUnitShootingRange = 600, hostileUnitShootingCooldownTime = 240;` |
| Brain constants | `src/config.js:113,118,122,116` | `nearAwareness: 150,` · `rallyRadius: 250,` · `separation: 120,` · `searchTime: 600,` |
| Tier speeds | `src/config.js:162-164` | `easy: … speedScale: 0.85 …` · `medium: … speedScale: 0.95 …` · `hard: … speedScale: 1 …` |
| Rally clears at 250 (horizontal) | `src/sim/ace.js:141` | `if (ai.rally && Math.hypot(pos.x - ai.rally.x, pos.z - ai.rally.z) < RIVAL.rallyRadius) ai.rally = null;` |
| Rallying bot senses only 150 | `src/sim/ace.js:142` | `let target = acquire(ace, ai.rally ? RIVAL.nearAwareness : tier.visualRange, world);` |
| Mode precedence | `src/sim/ace.js:171` | `if (ai.mode !== 'evade' \|\| ai.timer <= 0) ai.mode = alive ? 'engage' : ai.sinceFix < RIVAL.searchTime ? 'hunt' : 'patrol';` |
| Ram avoidance needs a seen target | `src/sim/ace.js:314`, `:316` | `if (!seen) return; // the rest reacts to the target it can see` · `if (dist < 35 \|\| (dist < 90 && !T.unit && _fwd.dot(_pFwd) < -0.5)) {` |
| Patrol point | `src/sim/ace.js:469-479` | `if (ai.rally) return ai.rally; // straight to the rally point first` · `if (ace.hp < ace.maxHp * 0.5 \|\| (ace.wpn.gunAmmo <= 0 && ace.wpn.mslAmmo <= 0)) {` · `let best = null, bestD = 1500 ** 2;` · `if (!ai.waypoint \|\| ai.waypoint.distanceToSquared(pos) < 200 ** 2) {` · `ai.waypoint = new Vector3((c?.x ?? 0) + (world.rng() * 2 - 1) * r, (groundLevel + ceilingLevel) / 2 + (world.rng() - 0.3) * 60, (c?.z ?? 0) + (world.rng() * 2 - 1) * r);` |
| Map edge crash / safety | `src/sim/ace.js:197`, `:276-277` | `if (pos.y < world.heightAt(pos.x, pos.z) + 1.5 \|\| Math.abs(pos.x) > MAP_BOUNDARY \|\| Math.abs(pos.z) > MAP_BOUNDARY) {` · `const lim = MAP_BOUNDARY * RIVAL.boundaryFrac;` |
| createAce rally/waypoint | `src/sim/ace.js:65`, `:84` | `farms = false, rally = false, quiet = false }) {` · `waypoint: waypoint ? waypoint.clone() : null, rally: waypoint && rally ? waypoint.clone() : null,` |
| makeAce defaults (R2) | `server/sim/roomSim.mjs:183`, `:190-191` | `function makeAce(bot, { p, q, level = 1, maxHp = null, xp = 0, rally = true, waypoint = null }) {` · `waypoint: waypoint ?? flagWaypoint(rng, ground), patrol: flagPatrol(ground), farms: true, rally, quiet: true });` |
| Respawn rebuild | `server/sim/roomSim.mjs:343` | `bot.ace = makeAce(bot, { p, q, level: old.level, maxHp: old.maxHp, xp: old.xp ?? 0 });` |
| Chaser cap / targets | `server/sim/roomSim.mjs:78`, `:222`, `:258` | `export const MAX_CHASERS = 2;` · `if (bot.ace.ai.targetId !== h.id && chasers(h.id, bot) >= MAX_CHASERS) continue; // enough bots on this one already` · `targets: ace => targetsFor(botOf(ace)),` |
| Slot tiers | `server/sim/botDirector.mjs:33` | `export const BOT_SLOTS = Object.freeze(['hard', 'medium', 'medium', 'easy', 'easy']);` |
| Score-by-death line | `server/server.mjs:857` | `if (MODES[room.mode].teams && (victimTeam === 0 \|\| victimTeam === 1)) room.score[byTeam === 0 \|\| byTeam === 1 ? byTeam : 1 - victimTeam]++;` |
| Lifecycle / scoring gates | `server/server.mjs:728`, `:737` | `const lifecycle = room => MODES[room.mode].match ?? null;` · `const scoring = room => !lifecycle(room) \|\| room.match?.phase === 'live' \|\| room.match?.phase === 'sudden';` |
| Results → warmup switch point | `server/server.mjs:791` | `else if (m.phase === 'end' && m.ms >= match.resultsMs) enterPhase(room, 'warmup');` |
| Respawn loop | `server/server.mjs:1074` | `for (const c of room.players.values()) if (!c.alive && now >= c.respawnAt) send(c, MSG.SPAWN, placeAtSpawn(c, true));` |
| Down sets the wall-clock respawn | `server/server.mjs:489` | `c.alive = false; c.hp = 0; c.respawnAt = Date.now() + LIMITS.respawnMs;` |
| Stats-row cap | `server/server.mjs:88` | `const BOT_STATS_MAX = 64;` |
| Empty-room TTL default | `server/server.mjs:112` | `emptyRoomTtlMs = 30000,` |
| Room list lists every mode's lobby | `server/server.mjs:146` | `const list = Object.keys(MODES).map(mode => row(mode, DEFAULT_ROOM, rooms.get(\`${mode}:${DEFAULT_ROOM}\`)));` |
| Boss relay damage cap | `server/server.mjs:650` | `if (host && host !== c && c.alive && UNIT_WEAPONS.includes(m.w)) send(host, MSG.BOSS_HIT, { from: c.id, dmg: Math.min(300, Math.max(0, +m.dmg \|\| 0)), w: m.w });` |
| Boss HP formula | `src/entities/bosses.js:181` | `const hp = Math.round(def.hp * (1 + BOSS.hpPerLevel * (state.level - 1)) * hpMul);` |
| Boss spawn guard / escape | `src/entities/bosses.js:167-168`, `:45` | `if (active \|\| !RULES.bosses \|\| state.isGameOver \|\| state.awaitingStart) return null;` · `life: 300 * 60,                  // escapes after 5 min` |
| Levels keep counting | `src/game/progression.js:27`, `:34`, `:35` | `levels and XP keep counting, but past the cap a level adds no damage, HP or ammo.` · `state.level++;` · `if (RULES.levelCap == null \|\| state.level <= RULES.levelCap) {` |
| Units never revive on a client | `src/mp/coop.js` (`setHp`) | `if (!(cur > 0) \|\| Math.abs(cur - hp) < 0.01) return; // gone here already, or already there (our own hit's echo)` |
| Hostile-fire sites | `src/ai.js:78`, `:106` | `if (au.shootCooldown <= 0 && au.group.position.distanceToSquared(plane.position) < HOSTILE_SHOOT_RANGE_SQ) {` · `if (u.userData.shootCooldown <= 0 && _uwp.distanceToSquared(plane.position) < HOSTILE_SHOOT_RANGE_SQ) {` |
| Rules object | `src/game/rules.js:5-15` | `export const RULES = {` … `levelCap: null, // in-match level whose stats stop rising (null: no cap; multiplayer tdm sets 3, D-09)` |
| Start-area pad / unit placement | `src/world/populate.js:99`, `:55-57` | `addTerrainPad(0, 0, 170, 150);` · `p.x * p.x + p.z * p.z >= rule.minDistFromSpawn ** 2` |
| Base counts | `src/config.js:62` | `export const numAirbases = 5, numForwardBases = 8, numCarrierGroups = 2, numDestroyerSquadrons = 3;` |
| Islet generation is random | `src/world/world.js:113-117` | `export function createIslets(count) {` … `const radius = randomRange(200, 500);` · `const x = randomRange(-MAP_BOUNDARY * 0.8, MAP_BOUNDARY * 0.8);` |
| HELLO rule params are numeric only | `src/net/net.js:39-41` | `const RULE_KEYS = ['sl', 'tl', 'ts', 'mh'];` |
| Menu navigation seam | `src/game/session.js:251`, `:260`, `:270`, `:283` | `export function menuNavigate(delta) {` · `export function menuActivate() {` · `export function menuBack() {` · `export function menuAdjust(delta) {` |
| Save format / record | `src/career/save.js:27`, `:62`, `:96`, `:148` | `const FORMAT = 1, XP_MAX = 1e9, TALLY_MAX = 50, CALLSIGN_MAX = 24;` · `export function emptyRecord() {` · `export function sanitize(raw) {` · `export function applyDelta(record, delta) {` |
| Version test to rename | `tests/mp-server.mjs:644` | `check('protocolV11Rejected', PROTOCOL_VERSION === 12 && v11.first.t === MSG.REJECT && /reload the page/.test(v11.first.reason), v11.first);` |

### Pattern 1: The objective layer over the brain's hooks (the research flag: how bots play the CTF objectives)

**What:** A server-only module (`roles.mjs`) gives each CTF bot a role and, every 20 sim frames (staggered by bot index, ≈ 3 Hz per bot), writes **only data the brain already reads**. No decision code in `src/sim/ace.js` changes. This was the first pass's design; the refresh **ran it** on the real `createRoomSim` / `createBotDirector` / brain in a throw-away prototype (16–24 seeds × 300 s, bot-vs-bot, `hillyWorld`, flags at z ∓650, pickup r 45, no parachute, a dropped flag lies where the carrier died, bots respawn at the TDM respawn disk). Results and the traps they exposed follow.

**1.1 What the layer may write and what each write does** (all [VERIFIED: src/sim/ace.js, server/sim/roomSim.mjs — quotes in the table above]):

| Write | Effect in `stepAce` | Caveat found |
|-------|---------------------|--------------|
| `ace.patrol = { center, radius }` | Used only by `patrolPoint` when the bot has no target and `ai.sinceFix ≥ searchTime` (patrol mode) | Redraws a random waypoint **every frame** once the bot is within 200 of `ai.waypoint` (3 `world.rng()` draws each; y = 50 + (rng − 0.3)·60, i.e. 32…92, not the flag's y). With `radius 20` the bot still passes through the pickup cylinder. |
| `ai.waypoint = Vector3` | The point patrol mode flies to | A written waypoint nearer than 200 is replaced by a random one inside `patrol.radius` on the next frame. |
| `ai.rally = Vector3` | `patrolPoint` returns it first; sensors shrink to `nearAwareness` 150; farming is off | Clears itself within **250 horizontal** of the point; the last 250 units are patrol-mode again. |
| `ai.sinceFix = RIVAL.searchTime` | Ends the "hunt" search tail at once | Without it a bot that glimpsed an enemy flies to its last-known position for up to 600 frames (10 s) before patrolling again. |
| `adapter.targets(ace)` list | `acquire` picks the nearest *seen* entry of the list | An **empty** list gives mode patrol/hunt — and `checkThreats` returns at `if (!seen)`, so the bot **loses head-on/ram avoidance** against enemy planes (only `avoidTraffic`'s 120-unit push remains). |
| `adapter.pickups()` list | A bot below 50 % HP or out of ammo flies to the nearest collectible within 1500 | In an arena room the nearest collectible can be outside the wall; filter the list to the arena. |
| `ace.farms` | Attack enemy base units when no pilot is close | CTF bots must not farm (D-06 world has armed bases). |

**1.2 Precedent for the structure (external, LOW per `classify-confidence --provider websearch|webfetch`).**
- ioquake3 `code/game/ai_team.c`, fetched this session: one team leader re-issues CTF orders **only when the flag state changes or the team size changes, after a 3 s debounce — no periodic re-issue**; teammates are sorted by travel time to their own flag (nearest = defenders); **carriers are skipped by every assignment loop**; quotas depend on the flag state — both home: ≈ 50 % defend / 40 % attack; a teammate carrying: ≈ 60 % defend, ≈ 30 % escort; both flags away: ≈ 40 % escort, 50 % get-flag; an "aggressive" bit flips at 40 % chance every 240 s. [CITED: github.com/ioquake/ioq3 code/game/ai_team.c — summarised by the fetch tool, numbers not checked line by line]
- Pogamut 3 lecture 12 (CTF "Paths & Roles"): roles follow map position — own half = defender, mid = roamer, enemy half = attacker; intentions are shared by broadcast scores. [CITED: diana.ms.mff.cuni.cz Pogamut_3-2016-Lecture-12-Slides-CTF.pdf — via search summary only]
- DeepMind's CTF agents independently learned following a teammate, defending the base and camping the opponent base (secondary article, unverified against the paper). [CITED: gigazine.net/gsc_news/en/20180706-deepmind-capture-the-flag — LOW]
- Reading for D-07..D-16: the locked decisions already match this precedent (D-08 = position-based role inference; D-09/D-12/D-16 = the flag-state-driven re-assignments). Two practical imports: **re-issue on events, not per frame** (the plan's 5 s inference tick plus event hooks does this) and **never reassign a carrier**.

**1.3 Prototype results** [VERIFIED: ran /private/tmp/…/scratchpad/ctf-proto.mjs this session; harness shape in Code Examples]. 300 s per match, bot-vs-bot, no humans. Noise is large (n = 16–24 matches, ±0.3 captures); read the ordering, not the decimals.

| Configuration | Captures / match | Matches with ≥ 1 capture |
|---------------|------------------|--------------------------|
| Hooks only, TDM spawn rally left on, mirrored attack lanes ±200 | 0.00 (pickups 0.0–0.3) | 0 / 8 |
| + rally cleared, mirrored lanes ±200 (blind carrier, rally chain or not) | 0.00–0.25 | 0–3 / 8 |
| keep-right lanes 150/250 + rally chain + committed final approach | 0.17 | 2 / 12 |
| keep-right lanes 400/500, normal targets, **no rally chain** | 0.00 | 0 / 16 |
| keep-right lanes 400/500 + rally chain + committed final approach (arena width ignored) | 0.38–0.56 | 5–9 / 16 |
| + defender leash 600 (defenders ignore enemies farther than 600 from the own flag), D-07 mix `hunt, attack, attack, defend, hunt` | 0.83–0.88 | 16 / 24, 10 / 16 (first capture ≈ 170–195 s) |
| same, one more attacker `hunt, attack, attack, attack, defend` | 1.31 | 14 / 16 (first capture ≈ 131 s) |
| D-07 mix but attackers on the easy slots (`hunt, hunt, attack, attack, defend`: one medium, one easy attacker) | 0.19 | 2 / 16 |
| attackers with an empty `targets()` list (blind) | 0.00 | 0 / 12 — 194 attacker deaths by collision |
| narrower lanes with a smaller hunter patrol (lane 200–350, hunt radius 100–250) | 0.42–0.63 | 9–12 / 24 |
| return lane for the carrier (keep-right on the way home) | no measurable change (0.75 vs 0.88) | 8 / 16 |

Reading: lane separation and tier-matched slot roles dominate; a blind carrier (empty list only while carrying) did slightly better than a carrier with normal targets (0.56 vs 0.38, n = 16, not significant) because one lone carrier rarely meets a head-on in its own lane, whereas blind attackers in numbers collide en masse.

**1.4 The traps (each observed or read in code), with the fix:**

| # | Trap | Fix |
|---|------|-----|
| T1 | **TDM spawn rally (R2).** `makeAce` defaults `rally = true` and `waypoint ?? flagWaypoint(rng, ground)`; `respawnBot`/`restartBot` rebuild the brain with the same defaults. A CTF bot's first ~20 s after every (re)spawn is a rally to the TDM centre pole at (0,0), ignoring everything beyond 150. Plan 03's spec `waypoint: null` falls through `??` to `flagWaypoint` again. | In arena rooms `makeAce` must take `rally: false` and **no** `flagWaypoint` (no 3 rng draws) from the spec, and `bot.spec` must be passed through `respawnBot`/`restartBot`. The think tick additionally clears any stale `ai.rally` for roles that do not use rally. TDM passes nothing → bit-identical. |
| T2 | **Mirrored attack lanes** (both teams' attackers on the same x) put 122 of 130 attacker deaths into enemy mid-air collisions. | Keep-right lanes by **direction of travel**: a +Z (northbound) leg uses x < 0, a −Z leg x > 0 (with +Z forward and +Y up, right-hand is −X). Opposing traffic then passes 2 × lane apart. Lane x ≈ 0.4–0.5 × the safe half-width; the plan's ±600 wall (safe ±450) forces lanes ≈ 250/350 and costs ≈ 40 % of the capture rate (0.42–0.63 vs 0.83) — widen `bounds.x` to ≈ 800 (flag-to-flag distance, and so D-05's 25–30 s, does not change). |
| T3 | **Empty `targets()` removes ram avoidance.** | Use empty only for a *lone carrier*; for attackers use the rally chain (the brain then senses only 150) plus "committed" = an empty list only within 300 of the enemy flag. |
| T4 | **10 s search tail** after any sighting. | In `think`, when `ai.targetId == null` set `ai.sinceFix = RIVAL.searchTime` for attack, defend and carrier roles. |
| T5 | **Hurt-bot pickup detour** pulls a bot < 50 % HP (or dry) away from its post to a collectible within 1500, possibly out of the arena. | Filter `adapter.pickups()` to items inside the arena (add the filter inside the `pickupItems` WeakMap build; arena rooms only). Accept the retreat-to-heal behaviour for non-carriers. |
| T6 | **Defenders chase** attackers across the map (52 + 124 collisions in the runs). | Defender `targets()` leash: only enemies within ≈ 600 of the own flag. |
| T7 | **`ai.rally` clears at 250 horizontal**; the final approach is patrol-mode. | Use a *chain*: the think tick re-sets `ai.rally` to the next lane/flag node whenever it is null and the node is farther than the node's radius; set `ace.patrol = { center: flag, radius: 20 }` for the last leg. Pickup cylinder: horizontal 45, vertical `[base − 5, top + 40]` (the patrol y of 32…92 sits inside it for a water, islet or +31 mountain base). |
| T8 | **Chaser cap**: `MAX_CHASERS = 2` leaves every enemy beyond two idle against one human; harmless in CTF (bots are the targets too) but decisive in co-op. | Raise it per room (`maxChasers`), plan 05 already does (`3 + difficulty`). |
| T9 | **Arena exits**: 5–7 % of bot-frames were outside ±600 × ±1000 even though 3 of the 4 roles never aim outside; part is the TDM respawn disk at z ±1100. | Arena-aware `arenaRespawn` (plan 03), a soft inward steer in `applySafety` gated by an optional `world.arena` (SP never sets it; `aceTrace` stays exact — verify), and the server-side wall. Alternative with zero `src/sim` edit: yield synthetic repulsor points from `adapter.traffic()` (the existing 120-unit separation push); less predictable — the `world.arena` edit is the recommended route. |

**1.5 Recommended role behaviours** (all numbers [ASSUMED] tunables except those marked from the prototype):

| Role | Writes each think tick | `targets()` | Notes |
|------|------------------------|-------------|-------|
| defend | `patrol = { center: ownFlagTop, radius: 250 }`; waypoint = a deterministic ring point when null or > 600 away | enemies within 600 of the own flag; the enemy carrier if within 900 | D-14 warmup: this *is* "circle over the flag" |
| attack | not carrying: node chain `[lane node at mid-map, enemy flag]`, `ai.rally = current node`, `patrol = { enemyFlagTop, 20 }`; flag not home → fly to where it lies | normal en route; **empty within 300 of the enemy flag** (committed) | lane x by direction of travel (T2); medium-tier slots |
| carrier (bot) | `ai.rally = ownFlagTop` re-set when null and > 45 away; `patrol = { ownFlagTop, 20 }` | **empty** (lone carrier) | full tier speed (D-10); under artillery (D-16) unchanged |
| hunt | `patrol = { mid-map, radius ≤ 250 }`; with an enemy carrier alive: `ai.waypoint = carrier position` each tick | enemy-carrier group within 1200, else normal | the team ace is always `hunt` (D-07); non-ace hunters on the easy slots |
| escort | `patrol = { center: human carrier + offset(slot, heading), radius: 40 }`, offsets rotated by heading, spacing ≥ 120 | normal | D-09/D-13; attackers and hunters only; human carriers only (assumption A3) |
| flag-chase | `ai.waypoint = flag.p`, `patrol = { flag.p, 40 }` | normal | at most 2 per side, by distance and role (D-12) |

Group targeting (D-11): when an enemy carrier is alive within 1200 of the bot, return `list.filter(t => t.id === carrier || near(carrier, ESCORT_R))` if that group has ≥ 2 members, else the unfiltered list. `acquire` then picks the nearest of the group = the nearest escort; no brain edit, no path forced through the wall.

**1.6 Quotas, slot mapping, reaction.** `quotas(n)` over the non-ace pilots: `base = ⌊n/3⌋`; remainder to attack first, then defend; the ace adds one hunter [ASSUMED rule, consistent with D-07]. Slot mapping: **medium slots (1,2) attack, easy slots (3,4) defend or hunt** — measured: moving one of the two attackers onto an easy slot cut captures from 0.88 to 0.19. D-15 shift: at a 2-capture difference move one defender to attack on the trailing team and one attacker to defend on the leader (D-15 applies at the next inference tick).

**1.7 Human role inference (D-08).** Per human every 300 frames: `carrying → attack`; `dOwn ≤ 350 → defend`; `cos(heading, toEnemyFlag) > 0.5 and dEnemy < dOwn → attack`; else `hunt`. A role changes only after two consecutive equal readings (10 s); a bot keeps a role ≥ 900 frames, and never changes while carrying or within 250 of its assigned flag. This is the Pogamut position rule plus the Q3A "carriers are never reassigned" rule. [ASSUMED thresholds]

**1.8 Test design for the layer.** A scripted human (a `setHumans` entry with `updateHuman` poses), `flags.step` beside `sim.step(1)`, 300–600 s. Gate on **properties**, not on a single-seed capture count: roles covered on both teams, no bot outside the arena for > N frames, every attacker life reaches its first lane node, and a *rate* over ≥ 12 seeds (e.g. ≥ 0.5 captures/match at the validated configuration). A single-seed "≥ 1 capture in 300 s" gate (plan 04's `ctfLoneHumanFullMatch`) would fail 6 of 16 seeds in the measured configuration; validate the chosen seed at authoring time, use 600 s (the real match length), or assert the rate.

### Pattern 2: Flag engine (pure, ticked by the match clock)

**What:** `createFlags({ arena, heightAt })` → `{ flags, step(dtMs, planes), drop(key, p), onLeave(key), reset(), snapshot() }`; `planes = [{ key, team, p:[x,y,z], alive }]` for humans and bots. State per flag: `home | carried(by) | falling(p0, t0, vy) | ground(since)`.
- Pickup: an alive plane of the other team inside the flag's cylinder (horizontal ≤ 45 inclusive, vertical `[base − 5, top + 40]`). Pole geometry [VERIFIED: src/net/teamFlag.js:15, :18] `export const FLAG = Object.freeze({ x: 0, z: 0, pole: 110, clothW: 44, clothH: 26, patrolRadius: 700 });` · `export const flagTopY = ground => Math.max(ground, waterLevel) + FLAG.pole + 6;`
- Capture: the carrier inside its **own** flag's cylinder **and** the own flag state exactly `home` → `scoreCapture(T)`; both flags reset home.
- Own-team touch of a `falling`/`ground` flag → `return` at once; enemy touch → `carried` again (D-03 "continue the attack").
- Ground timer 30 s on the **match clock** from landing; a flag that would land past the caution line returns at the drop.
- Parachute: `vy = −max(4, (y − floor)/25)` units/s [ASSUMED] ≈ 25 s from the ceiling; no horizontal drift, so clients extrapolate from `{p0, t0, vy}` and no per-tick traffic exists.
- Carrier leaves, disconnects, or is trimmed by `director.sync` (the weakest slot leaves when a human joins) → drop with parachute before the bot is removed [ASSUMED A4].
- Stalemate: both flags `carried` ≥ 60 s of **live** match clock → artillery tick every 3 s on both carriers.
- All timers on the match clock: [VERIFIED: server.mjs `advanceMatch` — `m.ms += m.lastAt === null ? 0 : Math.max(0, Math.min(1000, now - m.lastAt))`, 1 s stall cap, `if (!room.players.size) { m.lastAt = null; return; }`]. Never `setTimeout`/`Date.now()` deltas.

### Pattern 3: CTF scoring reuses the generic lifecycle

- CTF row: `{ label:'Capture the flag', pvp:true, enemies:true, hostAuthority:true, teams:true, serverBots:true, match:'teams', levelCap:3, objective:'ctf', killScore:false, arena:'islands', defaults:{ scoreLimit:3, timeLimitMs:600000 }, bounds:{ scoreMax:10 } }` (plan 01's row; template quoted above). `room.score = [redCaptures, blueCaptures]`; `rules.sl` = capture limit; sudden death = next capture.
- **One** score-by-death site matters: `scoreDeath` (`:857`, quoted above). The other `room.score[byTeam]++` (`server.mjs:690`) is inside `case MSG.BOT_DOWN`, guarded by `if (!mode.enemies || mode.serverBots || room.hostId !== c.id) return;` — unreachable in any serverBots mode. [VERIFIED: server.mjs:665-666] Gate `:857` with `MODES[...].killScore !== false`; keep `tally` (K/D rows stay).
- `scoreCapture(room, team, carrierKey)`: `if (!scoring(room)) return; room.score[team]++; payXp(…,'objective'); broadcast SCORE; checkLimits(room, carrierKey)`. `checkLimits` already ends a `teams` match at `Math.max(...room.score) >= scoreLimit` and breaks a sudden-death tie when `leader(room) !== null`; `timeUp` already sends a tie to sudden death. No new end-of-match code for CTF.
- `cleanRules` currently defaults `sl` to `MATCH.scoreLimit` (30) and clamps 1..200: add per-mode `defaults` / `bounds` on the row (plan 01). `rulesText` and `rooms.js` `rulesLine` need the noun "captures".

### Pattern 4: Arena data versus the seeded island map (R1) — **decision needed**

**The facts** [VERIFIED: src/world/world.js:113-117, src/world/populate.js:51-90, src/config.js:62, :64, and tests/fixtures/manifest-tdm-4242.json analysed by scratchpad/arena-fixture.mjs this session]:
- `createIslets(10)` draws radius 200–500 and a position inside ±1600 from `Math.random`, seeded per map; 5 airbases + 8 forward bases land on islets (≥ 300–450 from the origin), 2 carrier groups and 3 destroyer squadrons in open water. The same seed gives the same map to every client, but a different seed gives a different layout; the room's first player's seed is the room's.
- Hostile ground and air units shoot **the local human only** (each client's copy), within `hostileUnitShootingRange = 600`. Server bots take no fire from them. Armed bases are an asymmetric hazard that exists in TDM today but would sit *on the carrier's route* in CTF.
- The flag sites in plan 01's `ARENAS.islands` are fixed: (0, −650) and (0, +650). On the fixture seed 4242: Red site ground −50.0 (open water, plinth floats), nearest hostile ground units tank@313, 346, 376; **Blue site ground −3.8 (an islet) with tank@198, 238, 280**; 18 hostile units inside ±600 × ±1000 (3 destroyers, 2 turrets, 10 tanks, 3 fighters); land share of the arena 26 %; highest ground in the arena +8.0. One seed, so read it as an existence proof: a Blue flag inside an enemy tank group's range is a plausible outcome, not a corner case (by area, roughly 0.5 base clusters within 300 of a given site and ≈ 4 inside the arena rectangle — [ASSUMED] back-of-envelope estimate; run the same script over a few more seeds' manifests before trusting it).
- Terrain is not the problem: pads only lower ground ("never raises the sea floor"), the TDM pole already floats on water, and the peaks (≈ +31 max) sit well under the spawn altitude (`TEAM_Y = groundLevel + 95 = 45`).

**Options (planner/owner):**
1. **Recommended: world-generation keep-out + a hostile-fire rule.** `RULES.keepOut = []` (default; SP and TDM unchanged) read by `place()` in `populate.js` (reject candidates within `footprint + keepOut.r` of any site; same rejection loop, so SP/TDM map draws are untouched); `mp/index.js` sets it from the mode's arena (the `rotation` superset too). Add `RULES.hostileFire` (default true) read at `ai.js:78` and `:106`; set false while `curMode().objective === 'ctf'` so armed bases become scenery in the CTF step (co-op and TDM keep them armed). Both are one-line SP-neutral branches like `levelCap`. Cost: CTF/rotation rooms get a different map from the same `?seed=` than TDM/SP does; documented.
2. Per-seed site selection: `planArena(world)` picks sites from the manifest (heights + hostile units) on the server and sends them in WELCOME; more code, same hostile-fire question, keeps maps identical across modes; this is the form the bedroom map would take (authored data).
3. Do nothing: fixed sites, armed bases near them on ~⅓ of seeds. Not recommended; plan 01's human-check would only discover it at UAT.

Either way the arena's sites must reach the client **through data in WELCOME** (`arena` + site list), not through an import of a constant, so option 2 and the bedroom map need no client change.

### Pattern 5: Server artillery on the existing damage path

Server → carrier: `BOT_FIRE { dmg, w:'flak', bot:'ARTILLERY', team:null }`; the client path applies `damagePlayer(m.dmg, src ?? camera.position)` and only `missile` is stopped by flares [VERIFIED: src/mp/bots.js — `onNet(MSG.BOT_FIRE, …)` handler: `if (!serverBots && state.flareTimer > 0 && m.w === 'missile') return;`, then `damagePlayer`]. Because HP is client-reported (`acceptState` clamps `hp`), add the backstop: cumulative flak per carrier ≥ its reported `mh` → server DOWN (`DOWN` naming a still-flying player already downs that page — protocol doc). Flak has no `combat.lastHitBy` record, so it scores as "no enemy credit"; harmless in CTF where kills do not score. A bot carrier takes the same damage through `bot.ace.hp -= dmg`.

### Pattern 6: The wave controller (`waves.mjs`) — deepened

**6.1 State machine** inside the `live` phase, on the match clock: `spawning → wave(w) → cleared → breather(20 s) → wave(w+1) … → boss → won | lost`. Pure module `createWaveRun({ rules, humans, rng, sim, world })`; the server feeds it `(dtMs, ctx)` and it returns events. Enemy bots are `sim.addBot({ team: 1, quiet: false, farms: false })` (farms **false**: otherwise wave enemies would farm the same hostile base units the humans must destroy), removed per wave; `director.sync` fills only the allied side (`fill: [0]`). Ids only grow and `BOT_ROSTER` already broadcasts changes.

**6.2 Start condition.** The run begins at `live` only when `room.sim` exists; `startSim` (called when the manifest upload succeeds) must call `startRun` again, as plan 05 does. **Hold the match clock at warmup while an objective mode has no sim** (R8): `advanceMatch` returns early (`m.lastAt = null`) for `modeOf(room).objective && !room.sim` while `phase === 'warmup'`; otherwise a CTF 10 min clock or a co-op `live` can start with no flags/bots when a slow phone is late with the manifest.

**6.3 Curve (D-33) — validated, with the square law.** `f(w) = (1 + 0.35(w−1))^1.5` gives 1.00 1.57 2.22 2.94 3.72 4.56 5.46 6.41 for waves 1–8 [computed]. In the bot sim a fight follows roughly a **square law**: power ∝ count² × quality. [CITED: Lanchester square law in RTS combat models, arxiv.org/pdf/1605.05305 — via search summary, LOW] Measured this session (re-run of the first pass's `calib2.mjs`, 24 seeds, `hillyWorld`, `levelCap 3`, spread spawns; the numbers reproduced exactly):

| Fight | Result |
|-------|--------|
| 3 medium vs 3 easy | medium wins 22/24 |
| 3 medium vs 4 easy | 4 / 4 / 16 mutual-kill timeouts → a medium ≈ 1.3 easy in head-count terms |
| 3 medium vs 5 easy | **easy wins 24/24** |
| 3 hard vs 3 medium | hard 13/24, medium 2, 9 timeouts |
| 3 hard vs 4 medium | medium 12 / hard 6 / 6 timeouts |
| 3 hard vs 5 easy | easy wins 23/24 → a hard ≈ 1.5 easy |
| 2 hard vs 8 easy | easy wins 24/24 (5.7 survivors) |

So **head-count dominates**: head-count equivalents are easy 1 : medium ≈ 1.3 : hard ≈ 1.5, below the plan's budget costs 1 : 1.6 : 2.4 (the plan's costs are conservative: they buy fewer elites per budget unit; acceptable, since a human out-fights a bot of equal tier). With power ∝ count², D-33's exponent 1.5 on *count* gives enemy power × 41 from wave 1 to wave 8; the plan's `g = 0.30, exponent 1.15` gives ×13.5; plain linear count ×11.9 (the owner's "about x²" read on power). Keep plan 05's choice (exponent 1.15, `g ∈ {0.30, 0.38, 0.46}`); the sawtooth is the `×0.8` on wave `waves − 1`. Computed waves for `df = 0`, `waves = 6`, composition `hard/medium/easy`: h = 1: w1 3 (0/0/3), w2 3 (0/1/2), w3 5 (0/1/4), w4 4 (1/2/1), w5 3 (1/2/0 — the lighter pre-boss wave); h = 3: 6, 8, 9, 9, 9; h = 5: 10, 12, 15, 15, 13 (above the 12-alive cap the rest queue). [computed from plan 05's formulas]

**6.4 Absolute difficulty cannot come from bot proxies.** A medium-bot proxy for a human loses where a human wins; ship numbers as defaults, tune in one place (`COOP`), and use `tests/wave-balance.mjs` for relative tuning only. Humans differ by an unknown factor (aim, flares, the level-3 boost); schedule the UAT playtest checkpoint (`human_verify_mode: end-of-phase`).

**6.5 Chaser cap and caps.** `MAX_CHASERS = 2` means two wave bots pick a given human; plan 05 passes `maxChasers = 3 + difficulty`. `MAX_ENEMIES = 12` alive is a named constant (CPU measured: `usPerBotStep` 1.68 at 8 bots, snap 978 B; bandwidth, not CPU, limits a 20-bot room on the Pi).

**6.6 Pool, kits, objective.**
- Pool `3 × humans` (+1 per human in lone wolf per plan 06), +1 after a wave with zero human downs; the gate sits on `downPlayer` (`:489` quoted) and the `tickRoom` respawn loop (`:1074`): at an empty pool set `c.respawnAt = Infinity`. Note `respawnAt` is a **wall-clock** `Date.now()` deadline, not the match clock — acceptable (an empty room has no one to respawn) but a paused room's deadline still elapses.
- Medkits: a server list; do not reuse `roomSim.pickups` (a WeakMap over the static manifest lists, in every bot's `usePickups`, +15 HP with a cooldown).
- Ground objective: `world.units.filter(u => u.hostile && !u.air && hp > 0)`, cluster by 250 radius, `< 2` units → no objective (the plan degrades correctly). **Units cannot revive on a client** (R7, `setHp`'s `if (!(cur > 0) …) return;`), so every objective, every TDM farming session in a rotation room and every earlier run permanently uses up map clusters; expect objective waves to disappear in long-lived rooms (design choice: acceptable, document it; the alternative — a server-spawned objective entity — is out of scope).
- Convoy: ground units never move [VERIFIED: src/mp/coop.js header — `movement ground units never move.`]; a base cluster stands in for D-19's "convoy".

**6.7 Grade.** `gradeRun` as in Code Examples; define `cleared` as **normal waves cleared** (≤ `waves − 1`) — plan 05 states `max = 100·(waves−1) + 200 + 100` but counts the final wave in `cleared` until plan 07, which makes `r > 1` possible; clamp `r` to 1.

**6.8 Join mid-run, vote, retry.** Plans 06/08 cover D-30 and D-26. One detail: a retry "last wave with a fresh pool" must re-seed the run's composition from the same `rng` stream deterministically (the room keeps `simRng`), and the grade cap `retried` applies S/A → B exactly.

### Pattern 7: Host-run boss with a server-held record (D-25)

- Keep: `bosses.js`, `minions.js`, the `BOSS` / `BOSS_HIT` / `MINION_ACT` relay and `plot.js`'s `setHosting` boss path. Remove from MP co-op: the quest/arc plot (`QUEST`, `UNIT_SPAWN`).
- Server record: `room.boss = { kind, hp, maxHp, at }`, `kind ∈ BOSS_KINDS`, hp finite in `[0, 1e5]`, monotone non-increasing except the phoenix's one rebirth; on host change `HOST` carries `{ kind, hp, maxHp }` and the new host spawns the kind then sets `au.hp = held`.
- **Boss pool.** Eligible kinds spawn "somewhere": `findSpot(where)` is relative to the *host's plane* for `sea`/`sky`; `peak` needs a visible high peak, `village`/`base` need those sites. [VERIFIED: src/entities/bosses.js:58-69 `where` values — kaiju `sea`, kraken `sea`, golem `peak`, robot `village`, alien `base`, zombot `sky`, dragon `peak`, serpent `sea`, phoenix `sky`, hydra `village`.] Restrict to `sea`/`sky` kinds {kaiju, kraken, serpent, zombot, phoenix} (A10): a successor host can always respawn them.
- **Guards that block a spawn:** `spawnBoss` returns `null` when `active`, `!RULES.bosses`, `state.isGameOver` or `state.awaitingStart` (quoted above). MP pages set `bosses: false`; `plot.js` `setHosting(on)` flips it for the host only. A new host must therefore be set to hosting *before* it spawns the handed-over boss.
- **HP is the host's level (R4).** `hp = def.hp × (1 + 0.2·(state.level − 1)) × hpMul` and `state.level` keeps counting past the cap. A host that has fought six waves is at level ~6–9, so the boss is ×2–2.6 tougher than the same boss for a fresh host; a handover host with a different level would also produce a different base. Normalise: pass `hpMul = wanted / (1 + BOSS.hpPerLevel·(state.level − 1))`, or add an absolute `hp` option to `spawnBoss` (one line, SP unaffected). Scale `wanted = def.hp × (1 + 0.5·(humans − 1))` [ASSUMED] and tune with `npm run balance`.
- **Escape.** `BOSS.life` = 5 min makes the boss leave; pass `escape: false` for the run's boss (plan 07 does).
- **Defeat acceptance.** Server pays its own boss XP constant (never `m.xp`), accepts `defeat` only after the held hp was ≤ 40 % within the last 5 s, and adds a per-shooter `BOSS_HIT` budget (today only a per-message cap of 300, quoted above: 60 msg/s allows 18 000 dmg/s).
- Allied bots cannot damage the boss (it is host-side; the server only receives its position in `BOSS` reports). Document: in the boss wave the allies hold formation and fight any adds; a small enemy escort wing alongside the boss keeps them useful (Open Question 12).

### Pattern 8: Rotation = `room.cur` above `MODES` (deepened)

**8.1 Mode switching on the server.**
- `MODES.rotation` = superset row; `modeOf(room) = MODES[room.cur ?? room.mode]`. **17 reads** in `server.mjs` become `modeOf` (R6: 13 `MODES[room.mode]`, 3 `MODES[mode]` local aliases, 1 `MODES[c.room.mode]`; verified by `grep -o "MODES\[[^]]*\]"`); `server/world.mjs:71` validates the *manifest's* mode against `MODES` keys (stays `rotation`). The room key `${m.mode}:${name}`, `roomList`, and `createRoomWorld({ expect: { seed, mode: m.mode } })` keep the identity mode. The manifest hash includes the mode [VERIFIED: src/net/hash.js — ``const parts = [`v${m.v}`, `s${m.seed}`, `m${m.mode}`];``], so a rotation room's hash is stable across steps: no re-upload at a switch.
- Switch point: `advanceMatch`'s `end → warmup` branch (`:791`). After the last step show a cycle winner for a short phase, then wrap.
- `switchStep(room)`: set `cur`, rules, `teamSize`; `applyTeams` (co-op merges to team 0 remembering `home`; the next team step restores); `resetForMode` (flags, objective, run, boss, votes, per-human `alive/spectating/respawnAt/flak/lastPvpHit`; **tear down and rebuild the sim**: `BOT_DOWN { gone }` for each bot, delete `b:` stats, `room.sim = null`, then `startSim` with the new mode's `levelCap`, arena, fill, objective and `maxChasers`); broadcast `MODE`; then `enterPhase(room, 'warmup')`, which already resets score/stats/ledger/medals, restarts the director and places everyone. Slots (`c.slot`) are assigned at join and are never written by a switch.
- Rebuilding the sim is cheap (a few ms of object creation at a phase boundary with a paused clock) and removes every "stale state" class (Pitfall 9); reusing the sim would need per-mode reconfiguration of five options. Keep the teardown.
- **D-38 without new code (R5).** `tickRoom` deletes a room whose `emptySince` passed `emptyRoomTtlMs`; `roomList` lists `Object.keys(MODES)` lobbies regardless. So the default rotation lobby disappears from memory after 30 s empty and reappears, as a fresh room at step 1 with an empty cycle table and **the next joiner's map seed**, on the next join — exactly "resets to the first mode with an empty cycle table". An in-place reset (plan 09) keeps the old seed and manifest forever (the room object never dies, so the map never changes until a server restart) and needs extra code. Prefer plain expiry; if the owner wants the room object kept, reset `room.seed`/`room.world` too.
- Joining mid-cycle: a joiner takes the current step's team rule; a co-op step puts every human on team 0; a cycle row starts at zero; rows are keyed by connection id, so a reconnect gets a fresh row (assumption in plan 09).
- Cycle payout: commit the cycle bonus once by key (`ep:cycle:n`) like `matchKey`; `payXp` refuses outside live phases, so the bonus travels in the message, not through `payXp`.

**8.2 Mode switching on the client.** The client wires itself **once at page load**. Reads to convert to `MODES[curMode()]` (17 reads in 5 files, [VERIFIED: grep this session]): `index.js` 58, 60, 66, 67, 99, 107, 112, 171, 202, 208; `scoreboard.js` 52, 55, 56; `match.js` 67 (`ffa()`); `careerLink.js` 60, 110; `bots.js` 457 via `startBots(mode)`; plus `net.team` reads that must use the *current* team (it changes at a switch). `index.js:58-60` `setRules({ enemies, …, levelCap })` must be re-run on `MODE`, now also with `hostileFire` (Pattern 4). Start-once modules (`startFlag`, `startMatches`, `startPlot`, `startBots`, `startCoop`, `startCtf`, `startWaveHud`) are started for the superset row and gate their per-frame work on `curMode()`.
- `net.js` reads `?mp=<mode>`: a rotation room is `?mp=rotation&room=…`; the rotation builder adds `rot=` (a string path, since `RULE_KEYS` is numeric-only, quoted above).

### Pattern 9: Rotation builder usable by pad and touch (D-34)

`menuNavigate` (focus order over `button, input, select, summary`), `menuActivate` (clicks the focused control), `menuAdjust` (steps `range` / `number` inputs and `select`s only), `menuBack` (Escape) [VERIFIED: src/game/session.js:251-306]. So the builder must be **real buttons**: step 1 a list of mode-block `button`s plus an "available" palette, each block with `◀ ▶ ✕`; pointer drag is an enhancement (Pointer Events, `setPointerCapture`, `touch-action:none` on a handle); step 2 per chosen mode the existing rule fields (`number`/`select`). Link: `rot=tdm.30.8.5,ctf.3.10.5,coop.6.0.5.0` with the page reloaded via `location.replace` (`rooms.js` `roomUrl`); server `cleanRotation`: ≤ 6 steps, modes `tdm|ctf|coop` only, per-step `cleanRules(raw, caps, stepMode)`, length cap. All text via `textContent`.

### Anti-Patterns to Avoid
- **Putting objective logic into `src/sim/ace.js`.** It is shared with single-player; every branch risks the golden `aceTrace`. Use the data hooks; the one optional `world.arena` is the exception.
- **`setTimeout`/wall-clock timers** for flag return, artillery or breather. Use the match-clock accumulator.
- **Flag/wave state in `SNAP`.** Event messages plus `WELCOME` for late joiners.
- **Server free-text.** Radio lines are ids rendered from a client table (also the future Polish/English switch, backlog 999.4).
- **Trusting host `BOSS.xp` / `defeat` for payout.** Server-defined constants only.
- **A second match-end state machine for co-op.** Reuse `endMatch` / `enterPhase`; the end payload gains a `kind: 'run'` branch.
- **Mirrored lanes and empty target lists as a "simple" bot route** (Pattern 1 T2/T3).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Match phases, results, payout for CTF/co-op | A CTF- or wave-specific lifecycle | `enterPhase/advanceMatch/endMatch/checkLimits` with `room.score` = captures; a `kind: 'run'` end payload | Phase 3 D-15 made it generic; sudden death, draw half-bonus, XP ledger and `commitMatchEnd` all work |
| Rules validation for new fields | Ad-hoc parsing per message | Extend `cleanRules` (round → clamp → default) and `rulesWire`; a separate `cleanRotation` | T-03-17/18 pattern; `rulesIgnoredOnLobby`, `roomCapsClamp` already cover the shape |
| Bot target preference | A new selection routine in the brain | Filter `adapter.targets(ace)` | `acquire` already picks the nearest *seen* entry; no rng, no brain edit |
| "Fly there and ignore the fight" | A new brain mode | `ai.rally` chains (+ `RIVAL.nearAwareness` 150) | Existing and self-clearing; remember it clears at 250 |
| Avoiding head-on collisions of bot groups | A collision-prediction layer | Keep-right lanes by direction of travel | The brain's own avoidance works only on seen targets; separation is geometry |
| Respawn spawn-point choice | A new spawn solver | `botDirector.spawnPoint` with an arena parameter | Handles clearance, terrain floor, rings |
| Career persistence of grades | New storage | `save.js` `sanitize` + `applyDelta` + backup/migration chain inside format 1 | T-03-01/03 protections come free |
| Results screen DOM | A new renderer | `match.js` `pilotRow` / `rowList` / `humanRows` (createElement + `textContent`) | T-03-31/32 already enforced there |
| Drag-and-drop | HTML5 DnD or a library | Pointer Events + `◀ ▶ ✕` buttons | Touch + pad parity; no frameworks allowed |
| Gamepad navigation in the builder | Custom pad code | `menuNavigate/menuActivate/menuAdjust` over real controls | Phase 6 D-10 |
| Boss logic | A server boss | Host-run `bosses.js` + `spawnBoss(kind, { hpMul })` with an HP normaliser | Roadmap: server-run bosses out of scope |
| Silencing armed bases in CTF | Removing units or server-side filtering | One `RULES.hostileFire` branch at the two fire sites | Units are per-client; only a rule reaches them |
| Default-room reset for rotation (D-38) | An in-place reset routine | Normal `emptyRoomTtl` expiry + `roomList` | Already lists the lobby; also refreshes the seed |

**Key insight:** every piece the phase needs has an existing seam; the work is wiring state machines to those seams, making load-time `MODES[net.mode]` assumptions switchable, and — new — **disciplining the data the objective layer writes**: the brain does exactly what its inputs say, including colliding head-on and rallying to a pole the mode no longer uses.

## Runtime State Inventory

Not applicable: this is a feature phase (new modes), not a rename/refactor/migration. Nothing stored under an old name changes meaning except `coop` (Co-op rooms in memory die with the 12→13 protocol bump; browser storage holds no room state). The one persistent-store change is additive: `stats.coop` inside save format 1 (Pitfall 19).

## Common Pitfalls

### Pitfall 1: Kills still score in CTF
**What goes wrong:** captures and kills both increment `room.score`; a 3-capture limit ends on 3 kills (including crashes and unattributed DOWNs: "the other team +1").
**How to avoid:** gate the single line `server.mjs:857` with `killScore !== false`; keep `tally`. The `:690` increment is the host-ace path, unreachable in serverBots modes. **Warning sign:** a CTF match ending with no capture.

### Pitfall 2: `lifecycle()` kinds are compared by string
**What goes wrong:** `match:'waves'` falls through `checkLimits`, `matchXp` (`winner === c.team` / `ffa`) and the client's `ffa()` / `commitMatchEnd` (`m.winner === net.team`, `careerLink.js:60`) as a "team" match.
**How to avoid:** explicit `'waves'` branches; the end payload carries `kind:'run'`, `won`, `grade`, …; `commitMatchEnd` maps `won` to win/loss; every `net.team` read uses the **current** team (it changes at a rotation switch).

### Pitfall 3: Building THREE objects at module load in new `src/mp` modules
**What goes wrong:** seeded maps drift (uuid draws shift `?seed=` maps) and the World Manifest hash differs (`WORLD_BAD`).
**How to avoid:** all flag / hologram / medkit / flak meshes are created lazily in `onHook('worldReady')` or later (as `flag.js` does inside `build()`); `match.js` creating plain DOM at load is fine. Check with the `worldHashMatches` browser check and `worldMismatches` = 0. Same rule for any new `populate.js` keep-out code: it must add rejections only, never extra `Math.random` calls when `RULES.keepOut` is empty.

### Pitfall 4: Golden regressions from "tiny" brain/roomSim edits
**What goes wrong:** an extra `rng()` draw or a changed spawn call order changes TDM bots, the sim-bench checksum and parity tests.
**How to avoid:** new options default to today's behaviour. Gates: `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` must print `"checksum":"8064f2ec"` and with `--team-size 8` `"checksum":"48496a95"` (both re-verified this session) before and after each server-sim plan; `npm run test:browser -- aceTrace` for any `src/sim` edit.

### Pitfall 5: Enemy wave bots flood the stats table
`BOT_STATS_MAX = 64` limits `b:` rows; 12 enemies × 8 waves = 96 names. Do not tally enemy wave bots (or reuse a small name set); `leave()` / `sync` delete `b:<name>` stats for removed bots.

### Pitfall 6: Timers and empty rooms
The 30 s flag return, 60 s stalemate, 20 s breather, reinforcement timers and the boss record's `at` run on the match clock. `roomSim.advance` already pauses with no humans. The pool's respawn deadline is `Date.now()`-based (`:489`); acceptable, but never put a *rule* timer on it.

### Pitfall 7: Stalemate artillery cannot rely on client HP
A modified client can ignore `BOT_FIRE`. Backstop: cumulative flak ≥ `mh` → server `DOWN`; treat `STATE.hp` rising during the stalemate as no evidence.

### Pitfall 8: Joining/leaving carriers and the director
`director.sync` trims `mine.pop()` (weakest slot) when a human joins — if that bot carries a flag, drop it first. A human leaving while carrying: drop (parachute). A human joining at the moment of a mode switch is placed by the new mode's rules.

### Pitfall 9: Rotation switch leaves stale per-mode state
Flags, wave run, medkits, `lastPvpHit`, `ledger`, `medals`, `c.graceUntil`, bot roster, objective roles, `room.votes`, `c.spectating`, `c.flak`. `switchStep` calls a single `resetForMode(room)` and rebuilds the sim. Do **not** carry `room.units` damage logs across modes by hand: the unit table lives in `room.world` and keeps its hp (Pitfall 16).

### Pitfall 10: Existing tests that enumerate modes or use `coop` for host-run behaviour
- `tests/mp-browser.mjs:719` `pickerListsEveryMode` (`['Team deathmatch · lobby', 'PvP · lobby', 'Co-op · lobby', 'Shared skies · lobby']`), `:755` `createRoomDialog` (`['sl','tl','ts','mh']`), `:805` the per-mode `fields` map (`{ tdm: 'sl,tl,ts,mh', pvp: 'sl,tl,mh', coop: 'mh', skies: 'mh' }`), `:653-654` the plot suite on `?mp=coop`.
- `tests/mp-server.mjs:644` `PROTOCOL_VERSION === 12`, `:1214` `roomsListDefaults` (`['tdm', 'pvp', 'coop', 'skies']`), and every host-run test on `mode: 'coop'` (`:175-177`, `:215`, `:358`, `:555`, `:701-711`): `BOT`, `QUEST`, `UNIT_SPAWN`, CR-02 credit tests, unit-HP tests. Once `coop` is `serverBots`, the host's `BOT` / `BOT_DOWN` are ignored (`server.mjs:619`, `:666`): move those to `pvp` (plan 05 does this for the section at `:175`). The unit-authority tests at `:701-711` and the check at `:555` are also on `coop`; they exercise `UNIT_HIT` (`mode.enemies`, unchanged) and may keep passing, but re-read them for any host-ace or quest assumption (a manifest upload now also creates a sim and allied bots in that room).
Update each in the change that breaks it.

### Pitfall 11: Wave balance judged from bot proxies
See Pattern 6.4. Ship defaults, tune in one place, and schedule the human playtest.

### Pitfall 12: Co-op joins need a spectate state
D-30 "team camera": the existing down-camera orbits `_gameOverPos` [VERIFIED: src/player/camera.js:11 `export const _gameOverPos = new THREE.Vector3();`, :38-42 orbit math]. Plan 06's approach — set `_gameOverPos` to the nearest living ally each frame — needs no new camera; flag as UI polish for `/gsd-ui-phase`.

### Pitfall 13 (R1): CTF on the seeded island map
Fixed flag sites meet random bases. Decide Pattern 4 *before* plan 01 builds `ARENAS`; the fixture run shows an armed tank group 198 units from a flag site.

### Pitfall 14 (R2/T1): Arena bots rally to the TDM pole
`makeAce`'s defaults. Fix in plan 03 (spec carries `rally:false` and no `flagWaypoint`), and have the think tick own `ai.rally`.

### Pitfall 15 (R4): Boss HP follows the host's level
Normalise (Pattern 7), including for a handed-over boss.

### Pitfall 16 (R7): Destroyed units never come back
Neither a restarted run nor the next rotation step restores base units on clients (`setHp` ignores a unit "gone here already"). Objective waves quietly turn into plain waves when no live cluster of ≥ 2 remains; TDM bots (which farm) accelerate this in rotation rooms.

### Pitfall 17 (R8): Objective modes started without a sim
Hold the warmup clock until `room.sim` exists, or a late manifest costs a whole CTF match.

### Pitfall 18: Lone carrier targets list vs crowd
An empty `targets()` list is only safe for a single carrier (Pattern 1 T3).

### Pitfall 19: Save compatibility across client versions
An older cached client's `sanitize` drops `stats.coop` and its next flush writes the record without it (the grades are lost). The 12 → 13 protocol bump does not protect single-player pages. Low impact (best grades re-earn); note in the SUMMARY. [ASSUMED]

## Code Examples

Skeletons only. Numeric constants not quoted in the "Verified source values" table are **[ASSUMED]** tunables.

### Flag engine core (server, pure)
```js
// server/sim/flags.mjs — skeleton. States: 'home' | 'carried' | 'falling' | 'ground'
export function createFlags({ arena, heightAt }) {
    const mk = team => ({ team, state: 'home', carrier: null, p: [...arena.flags[team].p], t0: 0, vy: 0, since: 0 });
    const flags = [mk(0), mk(1)];
    const R = arena.pickupR;                                   // [ASSUMED] 45
    const near = (f, p) => Math.hypot(p[0] - f.p[0], p[2] - f.p[2]) <= R && p[1] >= f.base - 5 && p[1] <= f.top + 40;
    function step(dtMs, planes) {
        const events = [];
        for (const f of flags) {
            if (f.state === 'falling') { f.p[1] = Math.max(f.floor, f.p[1] + f.vy * dtMs / 1000); if (f.p[1] <= f.floor) { f.state = 'ground'; f.since = 0; events.push({ type: 'landed', team: f.team }); } }
            else if (f.state === 'ground' && (f.since += dtMs) >= 30000) { toHome(f); events.push({ type: 'return', team: f.team, by: null }); }
            for (const pl of planes) {                           // pickups, returns, catches (planes: humans by id, then bots by sim id)
                if (!pl.alive || f.state === 'carried' || !near(f, pl.p)) continue;
                if (pl.team === f.team) { if (f.state !== 'home') { toHome(f); events.push({ type: 'return', team: f.team, by: pl.key }); } }
                else { f.state = 'carried'; f.carrier = pl.key; events.push({ type: 'pickup', team: f.team, by: pl.key }); }
            }
        }
        for (const pl of planes) {                               // capture: carrying the enemy flag into a *home* own flag
            const theirs = flags.find(f => f.state === 'carried' && f.carrier === pl.key), own = flags[pl.team];
            if (theirs && own.state === 'home' && pl.alive && near(own, pl.p)) { toHome(theirs); events.push({ type: 'capture', team: pl.team, by: pl.key }); }
        }
        return events;
    }
    return { flags, step };
}
```

### Objective `think` for one bot (the data-only layer, with the prototype-proven disciplines)
```js
// server/sim/roles.mjs — called every 20 frames per bot, staggered: (frame + bot.index) % 20 === 0
function think(bot, frame) {
    const ace = bot.ace, ai = ace.ai, pos = ace.group.position, role = roleOf(bot), own = ownFlagTop(bot.team);
    if (!ai.targetId) ai.sinceFix = RIVAL.searchTime;                      // T4: no 10 s search tail
    if (carrying(bot)) {                                                   // runner: pure rally home, no targets (targets() returns [])
        ace.patrol = { center: own, radius: 20 };
        if (!ai.rally && flat(pos, own) > PICKUP_R) ai.rally = own.clone();
        return;
    }
    if (role !== 'attack') ai.rally = null;                                // T1: never keep makeAce's centre-pole rally
    if (role === 'attack') {
        const node = nextNode(bot);                                        // [lane node at mid-map (keep-right by direction), enemy flag]
        ace.patrol = { center: enemyFlagTop(bot.team), radius: 20 };
        if (!ai.rally || flat(ai.rally, node) > 5) ai.rally = node.clone(); // T7: a chain, because rally clears at 250
        ai.waypoint = node.clone();
    } else if (role === 'defend') {
        ace.patrol = { center: own, radius: 250 };
    } else {                                                                // hunt
        ace.patrol = { center: MID, radius: 250 };
        const ec = enemyCarrier(bot.team);
        if (ec) ai.waypoint = ec.ace.group.position.clone();
    }
}
// adapter.targets: carrier → []; attacker within 300 of the enemy flag → []; defender → enemies within 600 of own flag;
// enemy carrier group (≥ 2 members) → the group; otherwise the unfiltered list.
```

### Arena bots without the TDM pole (roomSim.mjs, T1/R2)
```js
// makeAce(bot, { p, q, level = 1, maxHp = null, xp = 0, rally = true, waypoint = null })  ← today's signature (quoted above)
function makeAce(bot, { p, q, level = 1, maxHp = null, xp = 0, rally = true, waypoint = null }) {
    const spec = bot.spec ?? {};                                           // kept by addBot, passed through respawnBot / restartBot
    const arenaBot = spec.rally === false;                                 // arena rooms only; TDM passes nothing → identical draws
    const wp = arenaBot ? null : waypoint ?? flagWaypoint(rng, ground);   // 3 rng draws only in TDM
    const ace = createAce({ …, waypoint: wp, patrol: spec.patrol ?? flagPatrol(ground), farms: spec.farms ?? true, rally: arenaBot ? false : rally, quiet: spec.quiet ?? true });
}
```

### Role quota
```js
export function quotas(n /* pilots excluding the ace */) {
    const base = Math.floor(n / 3), r = n % 3;
    return { attack: base + (r >= 1 ? 1 : 0), defend: base + (r === 2 ? 1 : 0), hunt: base };   // the ace adds one hunter
}
```

### Optional arena bound in the brain (SP-neutral), `src/sim/ace.js` `applySafety`
```js
const lim = MAP_BOUNDARY * RIVAL.boundaryFrac;                                    // existing, ace.js:276
if (Math.abs(p.x) > lim || Math.abs(p.z) > lim) des.lerp(_tmp2.set(-p.x, 0, -p.z).normalize(), 0.6);
if (world.arena && world.arena.outsideSoft(p)) des.lerp(world.arena.inward(p, _tmp2), 0.6); // only servers set world.arena
```

### Grade function (shared pure) — `cleared` counts normal waves only
```js
export function gradeRun({ waves, cleared /* 0..waves-1 */, bossCleared, livesUsed, elapsedMs, retried }) {
    const max = 100 * (waves - 1) + 200 + 100;                              // [ASSUMED] weights
    const par = 90000 * waves, tempo = bossCleared ? 100 * Math.max(0, Math.min(1, (par - elapsedMs) / par)) : 0;
    const pts = 100 * cleared + (bossCleared ? 200 : 0) + tempo - 40 * livesUsed;
    const r = Math.min(1, pts / max);                                       // clamp: a counted final wave must not push r above 1
    let g = r >= 0.9 && livesUsed === 0 ? 'S' : r >= 0.75 ? 'A' : r >= 0.55 ? 'B' : r >= 0.35 ? 'C' : 'D';
    if (retried && (g === 'S' || g === 'A')) g = 'B';                        // D-26 cap
    return { grade: g, points: Math.round(pts) };
}
```

### Boss HP normaliser (bosses.js:181 is `def.hp × (1 + BOSS.hpPerLevel × (state.level − 1)) × hpMul`)
```js
// host side, when the wave starts: scale to a level-independent target
const factor = 1 + BOSS.hpPerLevel * (state.level - 1);                      // what bosses.js will multiply by
spawnBoss(kind, { hpMul: (1 + 0.5 * (humans - 1)) / factor });              // [ASSUMED] 0.5 per extra human; or add an absolute `hp` option
```

### Prototype harness shape (how the Pattern 1 numbers were produced; not committed)
```js
// tests/ctf-balance.mjs (proposed, reporting only — like tests/boss-balance.mjs / `npm run balance`)
const sim = createRoomSim({ world: hillyWorld(), rng: mulberry32(seed), levelCap: 3, onEvent });   // onEvent: drop the flag when a carrier goes down
const director = createBotDirector(sim, rng, { teamSize: 5 }); director.sync([0, 0], 0);
// place bots 120 behind each flag (z = ±650 ± 120, line abreast), clear ai.rally / ai.waypoint (T1), then per step:
//   if ((s + botIndex) % 20 === 0) think(bot);  sim.step(1);  director.tick(sim.clock);  flags: 45-unit cylinder, capture needs own flag home
// report per config over ≥ 16 seeds × 300 s: captures/match, matches with ≥ 1 capture, first capture time, attacker life stats by killer
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Co-op = free flight, host-run Ace Hunt + Freaky plot | Co-op = server-run wave run with pool/grade; only the boss stays host-run | This phase (D-18) | Removes `plot.js` quest path from MP; `coop.js` shared ground units stay |
| TDM: one centre flag as the bots' rally | Per-team flags from arena data; centre pole becomes a landmark | This phase (D-01, D-06) | `flagWaypoint/flagPatrol` stay for TDM; CTF bots must **not** inherit the centre rally (T1) |
| Mode fixed at room creation | Room-level `cur` above `MODES` | This phase (D-34) | 17 server reads + 17 client reads become mode-aware |
| Team-leader CTF orders by flag state (Quake III `ai_team.c`) | D-07..D-16 reproduce the same shape with human-aware inference | precedent | Event-driven re-assignment; never reassign carriers |

**Deprecated/outdated:** host-run Ace Hunt in MP co-op (`startBots` pvp path stays for **pvp**); shared Freaky plot in MP (stays in single-player).

## Assumptions Log

> Claims tagged `[ASSUMED]` in this research. The planner and discuss-phase use this to find decisions that need user confirmation before they become locked.

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Fights follow a square law (power ∝ count² × quality); the measured crossover table supports the ordering, not the law itself | Pattern 6.3 | Wave exponent advice off; harness would show it |
| A2 | Exponent 1.15 with `g` 0.30/0.38/0.46 is a sensible start (D-33 proposed 1.5 × 0.35) | Pattern 6.3 | Waves too soft/hard; tuned in `wave-balance` and UAT |
| A3 | Escort applies to human carriers only (D-09 as written) | Pattern 1.5 | Bots would not escort bot carriers (weaker, compliant) |
| A4 | A carrier who disconnects or is trimmed drops the flag (parachute) rather than returning it | Pattern 2 | Edge behaviour; low impact |
| A5 | Allied bots respawn after 3 s and do not consume the pool | Plan 06 | Waves too easy/hard |
| A6 | Co-op also uses `levelCap: 3` (MATCH-06 names only TDM/CTF) | Pattern 8 | Uncapped boss/wave curve; needs the owner's nod |
| A7 | Arena numbers: flags ∓650, bounds ±600 × ±1000, caution inset 150, pickup r 45 — and **widening x to ±800** | Pattern 1 T2, Pattern 4 | Tuned by play; narrow arena costs ≈ 40 % of the bot capture rate in the prototype |
| A8 | Objective XP values (capture 200, return 50, carrier kill +50, wave 50·w, boss 300) | Plans 01/05 | Discretion area; new *medals* need the owner's nod, XP does not |
| A9 | Bumping `PROTOCOL_VERSION` to 13 is right | Summary | If kept at 12, a cached old client can join a wave-run `coop` room |
| A10 | Boss pool = sea/sky kinds {kaiju, kraken, serpent, zombot, phoenix}; boss target HP `def.hp × (1 + 0.5·(h−1))` | Pattern 7 | Owner deferred the boss choice |
| A11 | Bandwidth, not CPU, limits a 16–20-bot co-op room on the Pi | Pattern 6.5 | Pi caps unmeasured (Phase 2 paused) |
| A12 | The Q3A / Pogamut CTF structure is representative | Pattern 1.2 | Supporting precedent only |
| A13 | Keep-out radius ≈ 350–400 around each flag site, and `hostileFire = false` during the CTF step | Pattern 4 | Armed bases near flags (if rejected) or a changed CTF feel (if the owner wants armed bases) |
| A14 | Lane offsets 400/500, defender leash 600, hunter radius ≤ 250, medium-slot attackers; numbers validated on `hillyWorld` with bots only, no parachute, TDM respawn disk | Pattern 1.3 | The real island map and humans change the rates; use the harness as a relative tuner |
| A15 | Boss HP normalisation target and mechanism (`hpMul` vs absolute `hp`) | Pattern 7 | Bosses 2–3× too tough for veteran hosts |
| A16 | The owner accepts D-38 via normal expiry (the lobby row always shows) | Pattern 8.1 | Owner wanted a literal never-removed object |
| A17 | Holding the warmup clock until `room.sim` exists is acceptable | Pattern 6.2 | A room whose manifest never arrives stays in warmup (the HUD should say so) |
| A18 | A cached older client dropping `stats.coop` is low impact | Pitfall 19 | Lost best grades |
| A19 | Killing Floor 2's sub-linear per-player wave multiplier (×1, 2, 2.75, 3.5, 4, 4.5) is not adopted; linear `2h+1` kept | Pattern 6.3 | Large rooms (h ≥ 6) get relatively tougher waves; capped by 12-alive |

## Open Questions (RESOLVED)

The first pass's seven questions were settled by the plans (kept for the record). The refresh adds the rest.

1. **Bump `PROTOCOL_VERSION` to 13?** — **RESOLVED (plan 04-01):** yes; one constant plus the renamed version test (`tests/mp-server.mjs:644`).
2. **Do allied bots respawn in a wave run?** — **RESOLVED (plan 04-06):** after 3 s like TDM, never consuming the pool (A5).
3. **Do allied bots' deaths feed the grade?** — **RESOLVED (plan 04-06):** grade input = pool lives only; ally losses shown in the stats row; the D-27 reading listed for the owner at UAT.
4. **Boss escape after 5 min** — **RESOLVED (plan 04-07):** the run's boss never escapes.
5. **CTF world: `enemies:true` (bases fire, bots farm)?** — **REOPENED (R1):** plan 01 kept the TDM world and relied on a human check. The fixture data says armed bases will sit near flags. See 8.
6. **Mid-run join spectator camera** — **RESOLVED (plan 04-06):** orbit the nearest living ally via `_gameOverPos`.
7. **Radio language** — **RESOLVED (plan 04-04):** ids + one English client table; Polish stays backlog 999.4.
8. **Armed bases in the CTF arena — owner decision.** — **RESOLVED (plan 04-01, flagged assumption, reversible at the playtest):** the recommendation below — keep-out at generation and `RULES.hostileFire = false` during the CTF step. What we know: bases fire only at humans, within 600; bots are immune; the fixture seed puts the Blue flag 198 from a tank group; ~18 hostile units fall inside the proposed rectangle. Unclear: whether the owner wants bases as CTF hazards or scenery. Recommendation: keep-out around the flag sites at world generation **and** `RULES.hostileFire = false` during the CTF step (Pattern 4, option 1); decide before plan 01.
9. **Arena sites: fixed table, keep-out, or per-seed selection?** — **RESOLVED (plan 04-01, flagged assumption, reversible at the playtest):** fixed table + keep-out, the arena sent to clients as WELCOME / MODE data. Recommendation: fixed table + keep-out for this phase; sites delivered to clients through `WELCOME` data so per-seed selection or an authored map (the bedroom phase) needs no client change.
10. **Widen the arena to ±800 in x?** — **RESOLVED (plan 04-01, flagged assumption, reversible at the playtest):** yes, ±800 × ±1000. The prototype's capture rate roughly doubles when attack lanes can sit 400–500 from the axis; D-05 fixes only the flag distance (25–30 s). Recommendation: yes (A7).
11. **Hold warmup until the sim exists in objective modes?** — **RESOLVED (plan 04-01, flagged assumption, reversible at the playtest):** yes, inherited by plan 04-05. Recommendation: yes (Pattern 6.2).
12. **Boss wave and idle allies.** — **RESOLVED (plan 04-07, flagged assumption, reversible at the playtest):** a 2–4 bot enemy escort wing, optional for the win. The allies cannot hurt a host-run boss. Add a small enemy escort wing alongside the boss, or accept idle allies? Recommendation: a 2–4 bot escort wing scaled by humans; the boss wave is then "boss defeated" **and** the run ends when the server accepts the defeat (escort optional).
13. **D-38 by expiry vs in-place reset.** — **RESOLVED (plan 04-09, flagged assumption, reversible at the playtest):** expiry. Recommendation: expiry (R5).
14. **Plan 04's single-seed capture gate.** — **RESOLVED (plan 04-04, flagged assumption, reversible at the playtest):** a 600 s run on a seed validated at authoring time plus a ≥ 12-seed rate gate. Recommendation: validate the seed at authoring time and use 600 s, or assert a rate over ≥ 12 seeds (Pattern 1.8).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | server, all suites | ✓ | v24.14.1 | — |
| npm | scripts | ✓ | 11.12.1 | — |
| Google Chrome | `test:browser`, `test:mp-browser`, `balance` | ✓ | 155.0.8059.40 at `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` | Playwright Chromium (`~/Library/Caches/ms-playwright`: `chromium-1217`, `chromium-1243`, headless shells) — leave `BROWSER_PATH` unset; **do not use Brave** (fails `padDeck`) |
| Raspberry Pi 5 | capacity numbers | ✗ (Phase 2 paused) | — | Keep caps as named constants; `sim-bench` gives per-bot cost (1.68 µs per bot-step here) |
| pdftotext/poppler | reading external PDFs | ✗ | — | not needed; sources were read via fetch summaries |

**Missing dependencies with no fallback:** none for Phase 4.
**Missing dependencies with fallback:** Pi measurements (use named caps).

## Validation Architecture

`workflow.nyquist_validation` is `false` in `.planning/config.json`, but the orchestrator asked for the section; included in brief.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Plain Node scripts with a local `check(name, ok, info)` (`PASS` / `FAIL` lines); Playwright-core for browser suites |
| Config file | none; ESLint flat config `eslint.config.js` |
| Quick run command | `npm run lint && node tests/mp-sim.mjs` |
| Full suite command | `npm run lint && npm run test:sim && npm run test:mp` — baseline re-run this session: lint clean, `test:sim` exit 0, `test:mp` **219 PASS / 0 FAIL, exit 0**; then the two browser suites **one at a time** |
| Browser suites (Mac) | `BROWSER_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:browser` then `BROWSER_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:mp-browser` (or unset `BROWSER_PATH` to use Playwright Chromium). Read the load first (`top -l 1 | head -12`); suites fail at ≥ 90 % CPU; rerun once. The golden trace alone: `BROWSER_PATH=… npm run test:browser -- aceTrace` (argv filter at `tests/browser-probes.mjs:18`). |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CTF-01 | pickup by flying through the enemy flag; capture only with the own flag home | unit + server | `node tests/mp-sim.mjs`, `node tests/mp-server.mjs` | ❌ Wave 0 (plan 01 names `flagsPickupAdjacency`, `ctfCaptureScores`) |
| CTF-02 | ends at 3 captures / 10 min; kills don't score; stalemate artillery + forced DOWN | server | `node tests/mp-server.mjs` (`expire(room)` at `tests/mp-server.mjs:54`) | ❌ Wave 0 |
| CTF-03 | carrier down → parachute → catch / 30 s return | headless + server | `node tests/mp-sim.mjs` | ❌ Wave 0 |
| CTF-04 | roles, quotas, human inference, escort, flag chase; a lone human gets a full match | headless | `node tests/mp-sim.mjs`; add `tests/ctf-balance.mjs` as a relative-rate report | ❌ Wave 0 |
| COOP-01 | 5–8 waves, 20 s breather, ready-skip | headless + server | `node tests/mp-sim.mjs`, `node tests/mp-server.mjs` | ❌ Wave 0 |
| COOP-02 | shared pool, +1 after a clean wave, lost at empty | server | `node tests/mp-server.mjs` | ❌ Wave 0 |
| COOP-03 | scaling with humans; table-driven `gradeRun` (incl. `cleared` ≤ waves − 1) | unit | `node tests/mp-sim.mjs`; `tests/wave-balance.mjs` is a tuning report, not a gate | ❌ Wave 0 |
| COOP-04 | host-run boss; handover keeps hp; defeat acceptance; HP independent of host level | server + browser | `node tests/mp-server.mjs`; `npm run test:mp-browser` (`coopBossWave`) | partial |
| MATCH-05 | rotation cycles TDM→CTF→co-op; slot/team/cycle rows persist; expiry resets | server + browser | `node tests/mp-server.mjs` (short phases + `expire`), `npm run test:mp-browser` (builder by pad and touch) | ❌ Wave 0 |
| (guards) | TDM bit-exact; SP `aceTrace` exact; SP loads no `src/mp` / `src/net`; hostile-fire / keep-out default to today's behaviour | regression | `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` → `8064f2ec`; same with `--team-size 8` → `48496a95`; `npm run test:browser -- aceTrace`; `npm run check` | ✅ |

### Sampling Rate
- **Per task commit:** `npm run lint` + the touched headless/server script.
- **Per wave merge:** `npm run test:sim && npm run test:mp` (+ both sim-bench checksums when `server/sim`, `src/sim` or `populate.js` changed).
- **Phase gate:** full suite green incl. both browser suites run singly, before `/gsd-verify-work`; plus the human playtest checkpoint (bot-role feel, wave pacing, armed-base decision, boss HP).

### Wave 0 Gaps
- [ ] `tests/mp-sim.mjs` — flags engine, roles/quotas/hysteresis, keep-right lanes, wave controller, `gradeRun`, arena-aware director, `makeAce` arena options (TDM draws identical)
- [ ] `tests/mp-server.mjs` — CTF end-to-end, kill-score gate, artillery + forced DOWN, bounds death, coop pool/vote/medkit, boss record + handover, rotation switch, `cleanRules` / `cleanRotation`; migrate the host-run tests listed in Pitfall 10
- [ ] `tests/mp-browser.mjs` — flag render + hologram + caution HUD, wave HUD/results, rotation builder by pad and touch, picker rows and Create-room fields
- [ ] `tests/wave-balance.mjs` and `tests/ctf-balance.mjs` — tuning reports
- [ ] `tests/career.mjs` — `stats.coop` sanitize/applyDelta round-trip, export/import

## Security Domain

`security_enforcement` is enabled (ASVS level 1, block on `high`).

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no (no accounts) | — |
| V3 Session Management | no | — |
| V4 Access Control | yes | Server authority: flags, pool, scoring, grade are server state; host-only paths stay host-gated (`room.hostId === c.id`) |
| V5 Input Validation | yes | `cleanRules` extension (`wv` 5..8, `lw` 0/1, `df` 0..2, per-mode `sl` bounds), `cleanRotation` (≤ 6 steps, mode whitelist, per-step `cleanRules`, length cap), `VOTE`/`READY` enum/boolean only, `BOSS.s.kind ∈ BOSS_KINDS`, hp finite and bounded |
| V6 Cryptography | no | — |
| V7/V11 Error handling, DoS | yes | No `setTimeout`; match-clock timers; the existing 60 msg/s budget; vote/ready one change per phase |
| V8 Data protection | no | — |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Forged rotation list / rules in a joiner's HELLO or a `lobby` room | Tampering | Read only in the creation branch, never for `DEFAULT_ROOM` (T-03-17 pattern) |
| Oversized `rot` string / absurd values | DoS | Length cap, ≤ 6 steps, clamp every number, reject unknown modes; `maxMsgBytes` 8192 |
| Client ignores flak to hold a stalemate | Tampering | Server cumulative-damage forced DOWN |
| Client reports a position outside the arena (or lies about the wall) | Tampering | Server checks accepted poses against the arena; strikes/CORRECT unchanged |
| Spoofed host `BOSS` (hp, kind, defeat) to win the run | Tampering | Whitelist, monotone hp, plausibility window for `defeat`, server-defined XP, per-shooter `BOSS_HIT` budget; residual host trust documented |
| Medkit / pickup claims from clients | Tampering | Server detects touch from accepted poses; no claim message exists |
| Vote/ready spam, vote after leaving | DoS | Count only present humans, one vote each, ignored outside the vote window |
| Server-relayed names / radio ids / wave announcements rendered as HTML | XSS | `textContent` only; ids → client tables; bot names via `botRef`; `HUMAN_KEY` filter on result keys |
| Hostile imported save with a fake `coop` section | Tampering | Whitelist keys `5..8`, grades `S/A/B/C/D`, booleans in `sanitize`; fresh object; format unchanged |
| Cycle/medal/XP double pay on reconnect | Repudiation | Commit once by key (`ep:cycle:n`); ledger lines per present human only |
| New rule switches (`RULES.keepOut`, `RULES.hostileFire`) set from untrusted data | Tampering | Set from the compiled `MODES` table only, never from a URL or message |

## Sources

### Primary (HIGH confidence — read or run in this session)
- `.planning/phases/04-…/04-CONTEXT.md`, `04-RESEARCH.md` (prior pass), `04-01..04-11-PLAN.md` (headers, interfaces and the tasks that touch each seam), `.planning/REQUIREMENTS.md`, `.planning/STATE.md`, `.planning/config.json`, `.claude/CLAUDE.md`
- Source read in full or in the cited ranges: `server/server.mjs` (all 1288 lines), `server/sim/roomSim.mjs`, `server/sim/botDirector.mjs`, `server/sim/combat.mjs` (header), `server/world.mjs` (header, validators), `src/net/protocol.js`, `src/net/net.js`, `src/net/teamFlag.js`, `src/net/hash.js`, `src/sim/ace.js` (all), `src/config.js`, `src/world/{world,terrain,populate}.js`, `src/game/{rules,progression,session}.js`, `src/ai.js` (fire sites), `src/mp/{index,match,rooms,flag,careerLink,scoreboard,coop,plot}.js`, `src/mp/bots.js` (tail), `src/entities/bosses.js` (spawn, kinds, HP), `src/career/save.js` (record, sanitize, applyDelta), `src/player/camera.js`, `src/game/respawn.js` references
- Tests: `tests/mp-server.mjs` (helpers, mode uses), `tests/mp-sim.mjs` (header, `makeRoom`), `tests/helpers/world.mjs`, `tests/mp-browser.mjs` (mode-enumerating checks), `tests/browser-probes.mjs` (argv filter), `tests/fixtures/manifest-tdm-4242.json`
- Runs this session: `npm run lint` (clean); `npm run test:mp` (219 PASS, 0 FAIL, exit 0); `npm run test:sim` (exit 0); `tests/sim-bench.mjs` checksums `8064f2ec` (5 a side) and `48496a95` (`--team-size 8`), 1.68 µs per bot-step, SNAP 978 B at 8 bots; `calib2.mjs` and a follow-up crossover run (calibration table); `arena-fixture.mjs` (flag sites vs the real seed-4242 manifest); `ctf-proto.mjs` (the CTF objective prototype, ≈ 25 configuration runs); `curve.mjs` (wave composition)

### Secondary (MEDIUM confidence)
- ioquake3 `code/game/ai_team.c` CTF team orders — https://github.com/ioquake/ioq3/blob/main/code/game/ai_team.c (fetched as raw source and summarised by the fetch tool; per-state quotas not checked line by line)

### Tertiary (LOW confidence — web only, `classify-confidence` = LOW for `websearch` and `webfetch`)
- Pogamut 3 Lecture 12 "Paths & Roles" CTF slides — https://diana.ms.mff.cuni.cz/pogamut_files/lectures/2015-2016/Pogamut_3-2016-Lecture-12-Slides-CTF.pdf (search summary only; the PDF could not be text-extracted here)
- Jaderberg et al., Science 2019 (DeepMind CTF) and a secondary article on emergent behaviours — https://deepmind.google/blog/capture-the-flag-the-emergence-of-complex-cooperative-agents/ ; https://gigazine.net/gsc_news/en/20180706-deepmind-capture-the-flag
- Lanchester square law in RTS combat models — https://arxiv.org/pdf/1605.05305 (search summary)
- Difficulty-curve / sawtooth / flow-channel guidance — https://www.gamedeveloper.com/design/game-design-theory-applied-the-flow-channel (search summary; "relief before the boss" is the model's inference, not a source claim)
- Killing Floor 2 wave multipliers by player count — Steam community forum posts (player claim, unverified)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new packages; seams read directly and baseline suites re-run.
- Architecture (server engines, protocol, lifecycle, rotation switch): HIGH for seams; MEDIUM for the client mode-switch refactor scope (17 reads listed, not all exercised).
- Bot objective design: MEDIUM-HIGH — hooks verified in code and exercised by a prototype (relative effects), absolute rates unknown on the real map and with humans.
- Arena vs seeded map: HIGH that the gap exists (fixture data); MEDIUM on the recommended fix (owner decision).
- Wave numbers, arena dimensions, boss HP target: LOW — need playtest.
- Pitfalls: HIGH — each tied to a read line or a run.

**Research date:** 2026-10-10 (refresh)
**Valid until:** 2026-11-10 (stable internal code; revisit if Phase 2 Pi caps land or other work touches `src/mp`, `server/sim` or `src/world/populate.js`)
