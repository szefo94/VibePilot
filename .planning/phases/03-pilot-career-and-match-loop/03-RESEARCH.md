# Phase 3: Pilot Career and Match Loop - Research

**Researched:** 2026-10-03
**Domain:** Browser save/persistence, career progression and cosmetics (vanilla JS + three.js r164), server-authoritative match lifecycle (Node `ws` server, protocol v12)
**Confidence:** HIGH for the code facts (read this session), MEDIUM for the browser-storage facts (MDN/WebKit), LOW for the tuning numbers (XP pace, medal values; they need a playtest)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Carried forward (locked earlier)
- Persistent rank unlocks **cosmetics only** — never HP/damage/ammo (anti-feature in PROJECT.md).
- Browser storage only; one save for SP + MP (MP client is served from Pages behind `?mp`, built in Phase 2 plan 02-03).
- TDM defaults: 30 kills or 8 minutes; bot kills and collision points count (BOT-10).
- Single trunk: all work on `master` in C:\Programowanie\VibePilot (multiplayer retired 2026-10-03). Never push.

#### Rank and XP pace
- **D-01:** **20 ranks**, air-force style ladder (Cadet → … → Air Marshal), about **30 hours** of play to the top; a new rank every 1–2 sessions early, slower later.
- **D-02:** **Multiplayer XP earns a bonus** toward rank over single-player (planner default +50 %; the in-game XP otherwise converts 1:1 to career XP).
- **D-03:** **Winner-heavy match payout:** everyone keeps their own kill/objective XP; the winning team gets a large match bonus (planner default +100 %); the losing team still earns its own XP (a loss still pays, MATCH-03).
- **D-04:** Rank shows as an **insignia + rank name**: small insignia next to the pilot's name on the scoreboard, results screen and name tag; full rank name on the stats screen. Rank travels to other players in MP.

#### Cosmetics
- **D-05:** Unlock set (~20–25 items) covers **paint schemes** (~8 full-plane schemes in the flat-shaded style), **decals / tail art** (~6 emblems), **titles** (~5 text titles under the name) and **trail colours**.
- **D-06:** Cosmetics are chosen in a new **Hangar screen** reached from a "Hangar" button on the start menu: rotating plane preview, pick paint/decal/title/trail, locked items show the rank needed. (This is a deliberate single-player menu addition for PROF-04; Phase 2's D-08 "no Multiplayer button" is unaffected.)
- **D-07:** In TDM the pilot's paint shows, but a **strong team-colour band** (wings/tail) and the team-coloured name tag always identify the team. Other players see each pilot's chosen paint/decal/title/trail in MP (PROF-04).

#### Match flow and room rules
- **D-08:** **15 s warmup** (fly freely, no scoring, bots active) → live match → **20 s results** → next match starts by itself (MATCH-01).
- **D-09:** In-match level boost **capped at level 3** in TDM (and CTF later): XP/levels keep counting, but HP/damage/ammo stop rising at level 3 (≈ 1.5× damage — revised 2026-10-03 after research showed level 5 = 2.0× damage, +20 % HP). Applies to bots too (Phase 1 D-11) via an optional cap in the shared ace brain that single-player does not set (golden aceTrace stays exact). Players' in-match level resets when a match goes live (today it carries over).
- **D-10:** **Sudden death** on a tie at the time limit: the match continues until either team scores, capped at **+2 minutes**, then it is a draw.
- **D-11:** The room creator sets rules in a **Create-room dialog** in the room picker: room name, mode, score limit, time limit (or none), pilots per team (humans + bot fill) and max humans — capped by the server's suggested maximum (MATCH-07/08). Joiners see the rules in the room list. Until Phase 2 measures the Pi, the server cap is a **placeholder of 5 v 5 / 10 humans per room**, from one constant that Phase 2 replaces.

#### Medals and nemesis
- **D-12:** **Combat medals only, 8–12 of them**, including tiers/variants: First Blood, Double Kill, Triple Kill, Killing Spree (5 without dying), Rampage (10), Ace Slayer (downed a ★★★ bot), Bot Hunter (10 bot kills), Pilot Hunter (5 human kills), Missile Ace (3 missile kills). Shown on the results screen; each pays XP.
- **D-13:** The **nemesis** is whichever ace/bot callsign shot the pilot down most often (stored in the career). It applies to **single-player Ace Hunt aces and multiplayer server bots** (not human players).
- **D-14:** Nemesis callout: **radio line** ("Your nemesis <callsign> is in the air!") + a **red skull marker** on its name tag + **bonus XP** for downing it.

#### Follow-up decisions after research (2026-10-03)
- **D-15:** Match loop scope: **TDM gets the full loop** (warmup → live → sudden death → results → next); **PvP gets a time-limit match with results**; Co-op and Shared skies stay free flight until Phase 4. The server state machine is built generically so Phase 4 can plug modes in. (MATCH-01 reworded accordingly.)
- **D-16:** A **draw** (sudden death times out) gives **both teams half the winner bonus**.
- **D-17:** A player who **leaves mid-match keeps the personal XP** earned so far (kills, medals, saved as earned); only the end-of-match win/draw bonus requires being present at the end.

### Claude's Discretion
- Exact MP bonus (+50 %) and winner bonus (+100 %) values, medal XP values, per-rank XP curve.
- Rank names, insignia art, paint/decal designs (flat-shaded, within the model triangle budget).
- Save format, version/migration chain, backup key, export/import code format (base64 JSON + checksum or similar), `navigator.storage.persist()`.
- Stats screen contents (kills, deaths, K/D, matches, wins, medals, time flown, favourite weapon…).
- How cosmetics/rank travel in the protocol (likely an additive v12 field — keep the protocol version unless a breaking change is needed).
- Fixing the two known flaky mp-browser checks (tdmKillFeedBotBadge timing, TDM score-limit race) where this phase rewrites the match tests anyway — the match lifecycle replaces the old first-to-25 logic.

### Deferred Ideas (OUT OF SCOPE)
- Style/support/end-of-match medals (Kamikaze, Flare Dodger, Base Breaker, MVP, Survivor) — declined for now; could return later.
- Nemesis for human players — declined (bots/aces only).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PROF-01 | One versioned save with migrations, a backup copy and `navigator.storage.persist()`; survives reloads | Pattern 1 (save store), Pitfalls 1, 6, 7; `src/core/storage.js` is the base; legacy keys to migrate listed in Runtime State Inventory |
| PROF-02 | Export the save as a code and import it on another browser/device | Pattern 1 (export code: versioned prefix + base64url UTF-8 JSON + FNV-1a checksum); Security (import is untrusted input) |
| PROF-03 | Rank grows from lifetime XP from SP and MP; a stats screen | Pattern 2 (career ledger hooked into `addXP`/`awardKill`), XP curve formula, MP bonus |
| PROF-04 | Rank unlocks ~15–20 cosmetics; chosen cosmetic visible to others in MP | Pattern 5 (paint as baked geometry variants, team band, trails), Pattern 4 (`pilot` field in HELLO/JOIN/WELCOME), Pitfall 2 (uuid draws shift the seeded map) |
| PROF-05 | The ace that shot the player down most returns by name and is called out | Pattern 6 (SP attribution via bullet `shooter` / missile `owner`; MP via `DOWN.bot`; return via SP first ace / MP enemy ace slot) |
| MATCH-01 | TDM runs warmup → live → results → next automatically; PvP runs a timed match with results (reworded per D-15) | Pattern 3 (tick-driven server state machine replacing `checkMatch`'s `setTimeout`); Open Question 1 → RESOLVED by D-15 (coop/skies free flight until Phase 4) |
| MATCH-02 | TDM ends at 30 kills or 8 min; tie → sudden death | Pattern 3 (live → sudden (≤ 2 min) → draw); Pitfall 4 (`TEAMS[null]` crash on a draw) |
| MATCH-03 | Itemised XP on results (a loss still pays), added to the profile | Pattern 3b (server-side match ledger per pilot, itemised in `MATCH end`), client commits own line × MP bonus |
| MATCH-04 | 8–12 medal types per match, on the results screen | Pattern 3c (pure medal rules module computed on the server from its own kill stream) |
| MATCH-06 | In-match level boost capped in TDM/CTF | Pattern 7 (`RULES.levelCap` in `addXP`; optional `world.levelCap` in shared `rewardAce`/`skillOf`; SP untouched) |
| MATCH-07 | Creator sets score limit and time limit (or none); defaults 30 / 8 min | Pattern 4 (`rules` in the creating HELLO, clamped, only for a new non-default room); Create-room dialog |
| MATCH-08 | Creator sets pilots per team and max humans, capped by the server's suggested maximum | One `ROOM_CAPS` constant (placeholder 5 v 5 / 10) + server option + `/rooms` publishes `caps`; join checks use the room's values |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Vanilla ES modules, vendored three.js r164, **no build step, no frameworks, no new runtime dependencies** for the client.
- Server host is a Raspberry Pi 5; server-side work per tick must stay cheap (the match state machine and medal tracking are O(events)).
- **Persistence: browser storage only** (localStorage/IndexedDB) — no accounts, no database.
- Platforms: desktop (keyboard/mouse/gamepad) and mobile (touch/tilt), landscape — the Hangar, Create-room dialog and results screen must fit a phone in landscape.
- Git: commit locally, **never push**; leave `VibePilot.7z` and `backup/` untouched; no real IPs/domains in files.
- Quality gate: `npm run lint` plus the relevant suites (`test:browser`, `test:mp`, `test:mp-browser`, `test:sim`) pass before every commit.
- Conventions: 4-space indent, camelCase functions, UPPER_SNAKE constants in `src/config.js` or alongside usage, named exports only, `_`-prefixed module internals, `// --- Section ---` markers, JSDoc on non-obvious contracts, comment the *why*.
- Error handling: never throw user-facing errors; graceful fallback; localStorage wrapped in try/catch with in-memory fallback; `console.warn` for non-fatal issues; no `console.error` unless fatal.
- No module-level side effects beyond imports and constants (the existing code does build DOM at module load in UI modules — follow the existing UI-module pattern, but **never build three.js objects at module load**, see Pitfall 2).
- `src/state.js` is the only module-crossing mutable singleton; new career state lives in its own module with an explicit API.
- GSD workflow: edits only through `/gsd-execute-phase` for this planned work.

## Summary

Phase 3 is two loosely coupled halves that meet at one seam. **The career half** is pure client code that both SP and MP load: a versioned save (`src/core/storage.js` is only a string get/set wrapper today), a career ledger fed from the existing XP and kill paths (`addXP`, `awardKill`, `hits.js finish()`), a rank/cosmetic catalog, a Hangar screen and a stats screen. It must live outside `src/mp` and `src/net`, because the `spNoMp` probe fails if single-player fetches anything under `/src/(mp|net)/`. **The match half** is server work: today's TDM end is a one-shot `checkMatch` with a `setTimeout` restart (first to 25, 15 s) [VERIFIED: server/server.mjs:648-663]. It becomes a tick-driven state machine (warmup 15 s → live → sudden death ≤ 2 min → results 20 s → warmup) that owns score, medals and an itemised XP ledger per pilot. The two halves meet in the results screen. The client adds its own line from `MATCH end` to the career, times the MP bonus.

Two cross-cutting facts drive most of the risk. First, **every three.js object construction draws 4 × `Math.random()` for its uuid** [VERIFIED: three.module.min.js, `function Wn(){const t=4294967295*Math.random()|0,e=4294967295*Math.random()|0,n=4294967295*Math.random()|0,i=4294967295*Math.random()|0;…`]. The map is generated from the seeded `Math.random` after module load. So any paint/decal/band/hangar geometry or material created before `worldReady` shifts the map. That breaks `?seed=` replays and the golden `aceTrace`, and in MP it gives two players with different paints different World Manifest hashes (`WORLD_BAD`). All cosmetic three.js objects must be built lazily, after `worldReady`. Second, **the player's in-match level is never reset between MP matches today**: `MATCH start` only hides the end screen [VERIFIED: src/mp/match.js:41-46], and only the bots restart at level 1 [VERIFIED: server/server.mjs:657]. The level cap (MATCH-06) and "fresh match" semantics need an explicit `resetProgression()`.

Everything the protocol needs is additive to v12: `decode()` returns null for unknown message types, and unknown fields are ignored [VERIFIED: src/net/protocol.js:216-221]. Rank and cosmetics ride in `HELLO.pilot` → `JOIN.pilot` / `WELCOME.players[].pilot`. Creator rules ride in the creating `HELLO.rules`. Lifecycle phases, itemised XP and medals ride in `MATCH`. `/rooms` gains `rules` per row and `caps`.

**Primary recommendation:** Build a server-authoritative, tick-driven match state machine with a per-pilot ledger and pure, server-importable catalog/medal modules. Add a delta-commit client career store (primary + backup key, migrations, export code). Build every cosmetic three.js object after `worldReady`. Keep SP gameplay bit-exact: no change to Math.random draw order, and nothing in the shared ace brain changes unless an optional world member is set.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Career save (load/migrate/backup/commit/export/import) | Browser / Client (localStorage) | — | Browser storage only (constraint); one origin (Pages) for SP + MP |
| Career ledger (XP, kills, deaths, time flown, nemesis tally) | Browser / Client | API (server sends MP match XP/medals) | SP has no server; MP XP is taken from the server's itemisation for consistency |
| Rank/cosmetic/medal **catalog** (ids, names, unlock ranks, XP values) | Shared pure module (browser + Node) | — | The server validates `pilot` ids and computes medals; the client renders them. No DOM, no storage |
| Hangar (preview, pick), stats screen, export/import UI | Browser / Client | — | Start-menu UI; preview renderer built lazily |
| Cosmetics on other planes (paint, band, decal, trail, title, insignia) | Browser / Client | API (relays validated `pilot`) | Server only validates/relays ids; each client draws |
| Match lifecycle (warmup/live/sudden/results/next), score/time limits | API / Backend (server tick) | Browser (display only) | Server owns session state; timers must survive host leave (PITFALLS LOOP) |
| Medals and itemised match XP | API / Backend | Browser (results screen, career commit) | The server has the authoritative kill stream (killer, victim, tier, weapon, time) |
| Room rules (limits, team size, max humans) and caps | API / Backend | Browser (Create-room dialog, room list) | Clamped server-side; `/rooms` publishes caps so Phase 2 changes one constant/flag |
| In-match level cap (players) | Browser / Client (`addXP`) | API (optional HP clamp) | Player stats are client-side today; the server can tighten `mh` clamps |
| In-match level cap (bots) | API / Backend (roomSim adapter) | Shared sim (`rewardAce`, `skillOf`) | Bots are server-run; the shared brain takes an optional cap so SP stays bit-exact |
| Nemesis attribution | Browser / Client | API (`DOWN.bot` already names the bot) | SP: client knows the shooter; MP: server's last-hit record is already in `DOWN` |
| Nemesis "returns" in MP | API / Backend (bot director naming) | Browser (callout, skull) | Only the server names bots |

## Standard Stack

No new libraries. Everything uses what is vendored/installed plus standard browser APIs.

### Core
| Library / API | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| three.js (vendored) | r164 [VERIFIED: three.module.min.js contains `="164"`] | Paint variants (baked vertex colours via `src/core/meshkit.js`), hangar preview, team band, decal meshes, remote trails | Already the renderer; `bake()`/`kitMaterial()` give the flat-shaded style for free |
| `localStorage` via `src/core/storage.js` | browser | Career save, backup copy | Existing never-throw wrapper with in-memory fallback [VERIFIED: src/core/storage.js:1-19] |
| `navigator.storage.persist()` / `.persisted()` | browser | Ask for persistent storage | Firefox prompts; Chrome/Edge/Safari grant silently by heuristics [CITED: developer.mozilla.org Storage quotas and eviction criteria] |
| `TextEncoder`/`TextDecoder` + `btoa`/`atob` | browser | UTF-8-safe base64 export code (callsigns like "Upiór"/"Żmij" are non-ASCII) | `btoa` alone throws on non-Latin-1 |
| `navigator.locks` (optional) | Chrome 69+, Firefox 96+, Safari/iOS 15.4+ [CITED: caniuse via search, MEDIUM] | Serialise read-modify-write commits across tabs | Feature-detect; fall back to synchronous read-modify-write |
| `storage` event | browser | Refresh in-memory career when another tab commits | Standard cross-tab signal for localStorage |
| ws | ^8.22.0 (installed) | Server transport (unchanged) | Existing |

### Supporting (in-repo modules to reuse)
| Module | Purpose | When to Use |
|---------|---------|-------------|
| `src/core/meshkit.js` `bake`, `part`, `kitMaterial` | Paint variants, decals, band | Bake per paint palette lazily; `bake()` consumes part geometries |
| `src/entities/models.js` player plane pieces | Source shapes for paint variants | Refactor palette constants into a parameter; the default build at load stays identical |
| `src/ui/questHud.js` `say(speaker, text)` (internal today) | Radio callout for the nemesis | Export a `radioSay()` wrapper; reuse the comms panel |
| `src/mp/remotePlanes.js` `buildLabel`/`drawLabel` | Insignia, title, nemesis skull on name tags | Extend the label options object (`{ bot, stars }` today) |
| `src/game/hooks.js` | New hooks (`playerKill`, `matchPhase`) | Keep the core loop untouched |
| `src/game/rules.js` `RULES` / `setRules` | `levelCap` rule (null in SP) | MP index sets it for teams modes |
| `src/net/callsigns.js` `pickCallsign` | Nemesis name validation (pool names only) | Server checks `nem` against the pool |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| localStorage JSON | IndexedDB | Async API and more code for a ~5–20 KB record; IndexedDB is evicted by Safari ITP the same way. Not worth it |
| Server-side itemised XP | Client-only itemisation | Client knows pickup/quest XP the server doesn't, but success criterion 3 wants XP "for each player" on the results screen and server tests can assert it. Recommend server-side, with optional client-only "other" line |
| Paint by material `.color` tint (how remote planes are tinted today) | Baked vertex-colour variants | A tint multiplies all vertex colours (one colour, no scheme). Schemes need per-part colours → baked variants (4 geometries per paint, built lazily, cached) |
| Second WebGL renderer for the Hangar | Render the preview in the main canvas | A small lazily created renderer with its own scene is simplest and isolated; dispose (and `forceContextLoss`) on close to stay within mobile context limits |

**Installation:** none.

## Package Legitimacy Audit

This phase installs **no external packages** (client is vendored, server keeps `ws`/`selfsigned`).

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| *(none)* | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
                         SINGLE-PLAYER (no ?mp)                                   MULTIPLAYER (?mp, Pages → Pi)
 ┌───────────────────────────────────────────────┐              ┌─────────────────────────────────────────────────────┐
 │ kills/XP: hits.js finish ─┐  addXP(source) ─┐ │              │ HELLO {v,mode,room,name,seed, pilot{rank,paint,…},  │
 │ ace shot player: bullet.shooter / msl.owner │ │              │        nem?, rules? (new non-default room only)}    │
 │       │                    ▼                ▼ │              └──────────────┬──────────────────────────────────────┘
 │       │           career ledger (pending deltas)  ◄──── MATCH end {xp[myKey], medals[myKey]} × MP bonus ─┐
 │       ▼                    │  flush on: game over, 60 s, pagehide,                              │
 │ nemesis tally ────────────►│  results, Hangar close                                             │
 │                            ▼                                                                    │
 │      save store: read latest → migrate → apply deltas → write backup(prev) → write primary     │
 │      (localStorage 'vibepilot_career' / '…_bak'; navigator.storage.persist() after a gesture)  │
 │                            │                                                                    │
 │                            ▼                                                                    │
 │   rank (curve) → unlocked cosmetics (catalog) → Hangar choice → pilot{…}  ──► HELLO.pilot ─────┼──┐
 └────────────────────────────────────────────────┘                                                │  │
                                                                                                   │  ▼
 SERVER (server/server.mjs, 20 Hz tick)                                                            │ validate pilot ids
 ┌──────────────────────────────────────────────────────────────────────────────────────────────┐ │ (catalog), nem (pool),
 │ tickRoom: if humans present → advance room.match clock                                        │ │ rules (clamp to caps)
 │   warmup(15 s) ──► live ──(score ≥ limit)──────────────────────► results(20 s) ──► warmup     │ │
 │                     │ └─(time ≥ limit, tie)─► sudden(≤2 min) ─(any score)─┘   ▲  (respawn all, │ │
 │                     │                          └────(2 min, still tied)─► draw┘   bots restart, │ │
 │ scoreDeath ── only in live/sudden ──► score, stats, ledger[key] (+kill XP, objective XP),     │ │
 │                                        medal tracker (streak, multi-kill window, tiers, weapon)│ │
 │ MATCH {phase, left, endsAt, …}; end adds winner|null, reason, xp{key:{…}}, medals{key:[…]}    │◄┘
 └──────────────────────────────────────────────────────────────────────────────────────────────┘
        │ JOIN/WELCOME players[].pilot          │ MATCH (all phases)           │ /rooms rows.rules, caps
        ▼                                       ▼                              ▼
 remote planes: paint variant + team band +   match HUD (phase/timer), results  room list + Create-room dialog
 decal + trail; label: insignia, title,       screen (itemised XP, medals,     (limits clamped to caps)
 BOT badge, ☠ nemesis                          rank bar) → career commit
```

### Recommended Project Structure
```
src/
├── career/                 # NEW — loaded by SP and MP (never under src/mp or src/net: spNoMp probe)
│   ├── catalog.js          # PURE (no DOM/storage/THREE): RANKS, rank curve, COSMETICS, MEDALS, MP/WIN bonus,
│   │                       #   cleanPilot(), validation sets. Imported by server/server.mjs too
│   ├── medals.js           # PURE: medal tracker (onKill/onDeath events → awards); imported by the server
│   ├── save.js             # browser: versioned save, migrations, backup, delta commit, export/import code
│   └── career.js           # browser: ledger, hooks into progression/hits/rival, nemesis, persist(), public API
├── ui/
│   ├── hangar.js           # NEW — Hangar screen (lazy preview renderer, pickers, locked items)
│   ├── careerStats.js      # NEW — stats screen + export/import (could be a Hangar tab)
│   └── insignia.js         # NEW — drawInsignia(ctx, rank, …) for canvas labels + an HTML/SVG variant
├── player/paint.js         # NEW — paint variants (lazy bake), band, decal, trail colour; applyCosmetics(group, pilot, team)
└── mp/
    ├── match.js            # REWRITE — phase HUD (warmup countdown, timer, sudden death), results screen
    └── rooms.js            # EXTEND — Create-room dialog, rules in room rows
server/
└── server.mjs              # match state machine, ledger, medals, rules/caps, pilot/nem validation
```
Add an ESLint block for `src/career/catalog.js` and `src/career/medals.js` like the `src/sim/**` block (no browser globals, import allow-list), since the server imports them.

### Pattern 1: Versioned save with backup and delta commits (PROF-01, PROF-02)
**What:** One JSON record under one key, schema-clamped on load, migrated step by step, a backup copy of the last good record, written only at milestones, with pending deltas applied to a fresh read (no multi-tab clobber).
**When to use:** Every career write.
**Design (recommended, [ASSUMED] key names and shape — discretion area):**
- Keys: `vibepilot_career` (primary), `vibepilot_career_bak` (backup).
- Record: `{ v: 1, xp, stats: {…}, nemesis: { tally: { [callsign]: n } }, cosmetics: { paint, decal, title, trail }, seen: { lastRank }, updatedAt }`. Rank is **derived** from `xp` via the catalog curve, never stored as truth.
- Load: parse primary → `migrate()` (chain `v0→v1→…`) → `sanitize()` (clamp every number with `Number.isFinite`, drop unknown cosmetic ids back to defaults, cap tally size). On parse/validate failure, try the backup. If both fail, start fresh and keep the bad string under `vibepilot_career_corrupt` for recovery. Show one notification, never throw.
- v0 migration: seed from legacy keys `vibepilot_hs` (best score) [VERIFIED: src/game/gameOver.js:35 `storageSet('vibepilot_hs', state.score)`]. The MP callsign `vibepilot_mp_name` stays where it is [VERIFIED: src/mp/callsigns.js:8 `const KEY = 'vibepilot_mp_name';`].
- Commit: `pending` deltas in memory (`xp += n`, `stats.kills += n`, tally increments). `flush()` = read latest primary → sanitize → apply deltas → write the previous primary string to `_bak` → write the new primary → clear deltas. Optionally inside `navigator.locks.request('vibepilot_career', …)` when available.
- Flush points: SP game over / mission complete, MP results, Hangar close (cosmetic choice), every 60 s while flying, `pagehide` and `visibilitychange` → hidden (mobile kills tabs without `unload`).
- `navigator.storage.persist()`: call once after a user gesture (Start, Hangar, first results), only if `navigator.storage?.persist` exists and `persisted()` is false. Firefox shows a prompt [CITED: MDN], so never on page load.
- Export code: `VP1.` + base64url(UTF-8 JSON of the sanitized record) + `.` + 8-hex FNV-1a of the JSON. Import: strip whitespace, check prefix and length cap (e.g. 64 KB), verify the checksum, `JSON.parse` with a reviver that drops `__proto__`/`constructor`/`prototype` keys, migrate, sanitize, confirm ("Replace your pilot (rank X) with rank Y?"), write (old primary → backup).
- The FNV-1a hash must be a **copy** in `src/career/` (or moved to `src/core/`), not imported from `src/net/hash.js`. SP must not fetch `src/net/` (spNoMp probe).

### Pattern 2: Career ledger hooked into existing XP/kill paths (PROF-03)
**What:** Count career XP and stats where they already happen, without changing SP numbers.
- `addXP(a)` [VERIFIED: src/game/progression.js:20-34] gets an optional second parameter (`source = 'other'`). Callers keep working. The career listens through a tiny registered callback or hook (`progression → career` import is fine since both are SP-side), and ignores XP while `state.isGameOver`, as `addXP` does.
- In SP, career XP = in-game XP × 1 (D-02). In MP, the career does **not** count in-match `addXP`. It takes the server's XP for its own key × `MP_BONUS` (1.5). **Per D-17 (resolves Open Question 4):** personal XP (kills, objectives, medals) is sent by the server to the earning pilot as it is earned and committed to the career at once (a leaver keeps it); only the end-of-match win/draw bonus from the `MATCH end` line needs the pilot to be present at the end.
- Kills: add a `playerKill` hook in `hits.js finish()` for rewarded kills (`reward = !remote && !shooter`), carrying the weapon (for "favourite weapon"). MP bot/PvP kills come from `BOT_DOWN.by === net.id` / `DOWN.by === net.id`.
- Deaths: SP `triggerGameOver` (non-victory); MP `DOWN.id === net.id`.
- Time flown: `state._gameElapsed` deltas (frame units at 60 fps) while not paused/awaiting start.
- Stats screen contents (recommended): rank + bar to next rank, total XP, time flown, SP runs / best score / missions completed / aces downed / bosses defeated, MP matches / wins / losses / draws, kills (bots / pilots / units), deaths, K/D, medals by type, favourite weapon, nemesis (callsign + count).

**XP curve (recommended, discretion):** `T(r) = round(30 · H · ((r − 1) / 19)^1.7)` total XP to reach rank r (1…20), where H = career XP per hour of typical play. Rank 2 ≈ 12 min, rank 3 ≈ 39 min, rank 5 ≈ 2.1 h, the last step ≈ 2.6 h. That gives "a new rank every 1–2 sessions early, slower later". H is **unmeasured** [ASSUMED]: SP in-game XP grows fast (the per-level XP need starts at 100 and grows × 1.5 per level [VERIFIED: src/state.js:17 `xpToNextLevel: 100,`; src/game/progression.js:24 `state.xpToNextLevel = Math.floor(state.xpToNextLevel * 1.5);`]), and MP kills pay 150 per player (`PVP_KILL_XP = 150` [VERIFIED: src/net/protocol.js:101]). Set H from a short playtest (career stats record XP and seconds flown), and check that MP really pays more per hour than SP after the +50 %. If SP base-farming far out-earns MP, raise the MP multiplier (discretion).

### Pattern 3: Tick-driven server match state machine (MATCH-01, MATCH-02, MATCH-07)
**What:** Replace `checkMatch` + `setTimeout` [VERIFIED: server/server.mjs:645-663] with a per-room phase clock advanced in `tickRoom` **only while the room has humans**. That matches the existing paused-empty-room rule [VERIFIED: MULTIPLAYER.md §3 "Empty rooms … paused: its bots don't fly and nothing scores"]. It also removes the `matchTimers` set.
**Phases:** `warmup` (15 s) → `live` (time limit or none) → `sudden` (only when the time runs out on a tie, ≤ 120 s) → `results` (20 s) → `warmup`.
- **New room:** starts in `warmup`.
- **Entering warmup:** reset score/stats/ledger/medal tracker, `director.restart()` (bots level 1 near their start, already exists [VERIFIED: server/sim/botDirector.mjs:118-124]), respawn every human at its team start (`placeAtSpawn`, as the current restart does [VERIFIED: server/server.mjs:660]), broadcast `MATCH {phase:'warmup', left, endsAt}` and `SCORE`.
- **Warmup → live:** reset score/stats again (nothing scores in warmup anyway). Clients reset in-match progression on `phase:'live'`.
- **scoreDeath** scores only in `live`/`sudden` [today: `if (room.match) return;` at server/server.mjs:671]. In `live`, score ≥ limit → end (reason `score`). In `sudden`, any score that breaks the tie → end (`sudden`).
- **Time out in live:** scores differ → end (`time`); tie → `sudden`; sudden times out → end with `winner: null` (`draw`).
- **No time limit:** skip the time checks; the score limit is required (min 1).
- **Results:** `MATCH {phase:'end', winner: 0|1|null, reason, score, stats, xp, medals, left}`.
- **Bot XP in warmup:** gate `creditKill`/`farmKill` paying XP outside `live`/`sudden` (a `sim.scoring` flag, or check the phase in server.mjs before `creditKill`), so bots don't start a match at level 2.
- **Every `room.match` truthiness check must be converted:** WELCOME `match: room.match && matchEnd(room)` [server.mjs:278], the host `BOT_DOWN` path `if (room.match) break;` [server.mjs:614], `scoreDeath` [server.mjs:671]. Grep `room.match` and fix each.
- **Server options:** keep `startMpServer({ match })` but extend the shape: `{ scoreLimit: 30, timeLimitMs: 480000, warmupMs: 15000, resultsMs: 20000, suddenDeathMs: 120000 }` (test-overridable). Today it is `MATCH = Object.freeze({ scoreLimit: 25, restartMs: 15000 })` [VERIFIED: src/net/protocol.js:80]. Map `restartMs` → `resultsMs` or update the tests.

**3b — Itemised XP ledger (server):** per pilot key `p<id>` (humans; bots optional for display): `kills` (bot kill = the value `simEvent` already computes as `xp`; player kill / collision kill = `PVP_KILL_XP`), `objectives` (manifest unit taken to 0 by this player: the unit's `xp` from the server's unit table [VERIFIED: server/world.mjs:50-54 `return { n, kind, p: [p[0], p[1], p[2]], r, hp, xp, hostile, bombOnly, protector, air: n[0] === 'a' };`]), `medals` (sum of catalog medal XP), `win` (= `WIN_BONUS` × (kills+objectives+medals) for the winning team; 0 for losers; on a draw **`DRAW_BONUS` = half the winner bonus for both teams**, D-16), `total`. The client shows its own line itemised and the others' totals; personal lines were already committed as earned (D-17), so at the end it commits only `win × MP_BONUS`.

**3c — Medals (server, pure module):** a tracker fed by `onKill({ killer, victim, victimTier, victimHuman, weapon, at })` and `onDeath(victim)`. It keeps per-pilot `streak`, `recentKillTimes`, `botKills`, `humanKills`, `missileKills` and room-wide `firstBloodGiven`. Recommended set (9, inside D-12's 8–12): First Blood (first kill of the live match), Double Kill (2 kills within 5 s — the client combo window is 5 s [VERIFIED: src/game/progression.js:10 `COMBO_WINDOW = 5000`]), Triple Kill (3 within 5 s chain), Killing Spree (5 without dying), Rampage (10 without dying), Ace Slayer (victim tier `hard`, the ★★★ slot [VERIFIED: server/sim/botDirector.mjs:29 `BOT_SLOTS = Object.freeze(['hard', 'medium', 'medium', 'easy', 'easy'])`]), Bot Hunter (10 bot kills), Pilot Hunter (5 human kills), Missile Ace (3 missile kills). Repeatable medals (multi-kills, sprees) count ×n with a per-type cap. Weapon of the killing blow:
- player → bot: `playerHit` validates `msg.w` before `downBot` — add `w` to the `botDown` event (additive).
- player → player: store `w` with `target.lastPvpHit` (the `HIT` handler has `m.w`).
- rams: weapon `ram` (not a missile).
- Optional live toast: a new `MSG.MEDAL` S→C type (old clients drop unknown types).

### Pattern 4: Additive protocol v12 fields (PROF-04, MATCH-07/08)
| Message | Addition | Rule |
|---|---|---|
| `HELLO` C→S | `pilot: { rank, paint, decal, title, trail }`, `nem?`, `rules?: { sl, tl, ts, mh }` | Server: `cleanPilot()` clamps rank to 1..20 and replaces unknown ids with defaults. `nem` only if it is a pool callsign or an SP ace callsign. `rules` only when this HELLO **creates** the room and the room is not `DEFAULT_ROOM`; clamp to caps; `mh ≤ 2·ts` |
| `JOIN`, `WELCOME.players[]` | `pilot` | Relay the cleaned object |
| `WELCOME` | `rules`, `match: { phase, left, endsAt, … }` (replaces `match: null \| end`) and `scoreLimit` | Late joiners render the HUD/timer |
| `MATCH` S→C | `phase: 'warmup' \| 'live' \| 'sudden' \| 'end'`, `left` (ms), `endsAt` (server `Date.now()` ms); end adds `winner` (0/1/**null**), `reason`, `xp`, `medals` | `serverNow()` is in server `Date.now()` units because SNAP `time` is `Date.now()` [VERIFIED: server/server.mjs:833 `const snap = { tick: room.tick, time: now, players };`, `now = Date.now()` in `tick()`]; use `left` before the first SNAP (clockOffset starts at Infinity) |
| `GET /rooms` | row `rules`, row `max` = the room's max humans (today `max: LIMITS.maxPlayers` [VERIFIED: server/server.mjs:118]), top-level `caps` | The dialog reads caps from the server it creates on, so Phase 2 changes the server only |
| `MEDAL` (optional, new type) | `{ id, medal }` | Old clients ignore it (decode → null) |

Keep `PROTOCOL_VERSION = 12` [VERIFIED: src/net/protocol.js:23] — nothing here changes the meaning of an existing field except `WELCOME.match`/`MATCH` phases, and an old client handles an unknown phase as "start" (hides the end screen). Phase 2 is not live yet, so there is no version-skew population to protect.

**Caps (MATCH-08):** one constant, e.g. in `src/net/protocol.js` (MP-only, so not an SP-fetch problem): `ROOM_CAPS = Object.freeze({ teamSize: 5, humans: 10 })` [ASSUMED name]. Plus a `startMpServer({ roomCaps })` option (Phase 2's CLI flag later). The join checks must use the room's values instead of the globals: `if (room.players.size >= LIMITS.maxPlayers) return reject(c, 'room full');` [VERIFIED: server/server.mjs:264] and `if (n(0) >= TEAM_SIZE && n(1) >= TEAM_SIZE) return reject(c, 'both teams full');` [VERIFIED: server/server.mjs:272]. `room.teamSize` already exists for bench rooms and feeds the director [VERIFIED: server/server.mjs:261, 341]. Reuse it for creator rules (bench `bts` keeps working).

### Pattern 5: Cosmetics rendering without shifting the seeded world (PROF-04)
- **Paint = baked vertex-colour variant** of the four player pieces. Today they are built once at module load with fixed palette constants `const PL_WHITE = 0xc9d0d8, PL_GREY = 0x98a2ad, PL_BLUE = 0x1f4fa0, PL_DARK = 0x2a3038;` [VERIFIED: src/entities/models.js:258]. Refactor into `playerPlaneGeos(palette)` with a cache. The **default** palette must still be built at module load, exactly as now (same construction count and order), and variants only on demand after `worldReady`.
- **Own plane:** on `worldReady`, swap `corePlaneComponents[i].geometry` to the chosen paint (same shape → `planePartLocalBoxes` unchanged).
- **Remote planes:** today the whole plane is tinted by the team/slot colour through the material (`kitMaterial({ color, … })` multiplies vertex colours) [VERIFIED: src/mp/remotePlanes.js:31-48]. New: an untinted material on the peer's paint variant, plus a **team band** mesh (wing-tip/fin stripes baked once in white, tinted with the team colour) in TDM (D-07). Name-tag colour strip stays the team colour.
- **Decals:** a few flat triangles per emblem baked as a small separate geometry placed on the fin; build lazily; share per decal id.
- **Trails:** wing trails exist but start hidden (`wingTrailL.pts.visible = false` [VERIFIED: src/player/wingTrails.js:77-78]) with a fixed white-blue colour ramp. A trail cosmetic turns them on and sets the ramp colour. Remote planes have no trails today — add a lightweight pair per remote plane only when that pilot has a trail.
- **Title + insignia:** extend `buildLabel(name, slot, { bot, stars })` [VERIFIED: src/mp/remotePlanes.js:55] with `{ rank, title, nemesis }`. The canvas is 512 × 160 with the name at y 52 and the HP bar at y 100–140, so a title line needs a taller canvas or a smaller name.
- **Insignia art:** draw procedurally on canvas (chevrons for ranks 1–10, bars for 11–16, stars for 17–20). The same routine produces an `<img>`/inline SVG for the scoreboard and results.

### Pattern 6: Nemesis (PROF-05)
- **SP attribution:** in `spWorld.fireGun`, after `spawnEnemyBullet` pushes the bullet, set `b.userData.shooter = au` (the code already writes `b.userData.damage` there [VERIFIED: src/entities/rival.js:145-149]). `spawnEnemyBullet` must reset `userData.shooter = null` for pooled bullets. Missiles already carry `d.owner` [VERIFIED: src/entities/rival.js:299-300]. Pass an optional attacker into `damagePlayer(amount, source, attacker)` → record `{ callsign, at }`; on SP game over, a hit by an ace within 10 s → `tally[callsign]++`. No Math.random draws are added.
- **MP attribution:** `DOWN { id, by, byTeam, bot }`. When `id === net.id && bot` (and not `col`), `tally[bot]++`. The server's last-hit record already decides `bot` [VERIFIED: server/server.mjs:426-438].
- **Nemesis** = argmax of the tally (ties → most recent). One nemesis across SP and MP.
- **"Returns by name":** SP: Ace Hunt picks callsigns by `aceLevel` from a fixed list `['Strzyga', 'Upiór', 'Licho', 'Bies', 'Południca', 'Żmij', 'Wij']` [VERIFIED: src/entities/rival.js:66], so an SP nemesis reappears within 7 aces anyway. Recommended: the first ace of a run takes the nemesis callsign (a label/name change only, no RNG draw). MP: bot names are random from a 400-name pool, so a nemesis would almost never reappear by chance. Recommended: `HELLO.nem`. When the director fills or restarts (warmup start) the **enemy** team's ace slot (slot 0, `hard`), it uses a requested nemesis name that is free. Rename only at bot creation or match restart, because stats are keyed by `b:<name>`. With no `nem` the director draws exactly as today (mp-sim determinism).
- **Callout:** `radioSay({ name: 'COMMAND', … }, 'Your nemesis <callsign> is in the air!')` through an exported wrapper of the quest comms panel (`say()` is module-internal in `src/ui/questHud.js` today). The red skull goes on its tag (`createUnitLabel` for SP aces, `buildLabel` for MP bots). Bonus XP on the kill: SP → `rivalDown` hook with player credit; MP → `BOT_DOWN.by === net.id && name === nemesis`.

### Pattern 7: Level cap in TDM without touching SP (MATCH-06)
- **Player:** `RULES.levelCap = null` by default; `src/mp/index.js` sets it from the mode (`MODES.tdm.levelCap = 3`, D-09). In `addXP`, levels and XP keep counting, but the stat block (damage multiplier, `gunMaxAmmo`, `maxHP`, bomb/missile/flare/napalm ammo) applies only while `state.level <= levelCap`. **Actual values at the cap (level 3, D-09 as revised 2026-10-03):** the damage multiplier is 1 + 2 × 0.25 = **1.5** (+50 %), max HP 100 + 2 × 5 = **110** (+10 %), gun ammo +10, no bomb/missile/flare/napalm increase (those start at levels 5 and 10) [VERIFIED: src/game/progression.js:25-29; src/config.js:20 `PLAYER_BASE_HP = 100, HP_PER_LEVEL = 5`]. (A level-5 cap would have been 2.0× damage and 120 HP — the reason the owner lowered it; Open Question 2 → RESOLVED by D-09.)
- **Reset per match:** a new `resetProgression()` in `progression.js` (level 1, xp 0, xpToNextLevel 100, multiplier 1, base max HP/ammo), called by MP on `MATCH phase:'live'`.
- **Bots:** `rewardAce` levels up to `RIVAL.maxLevel` (10) and adds +15 % max HP, refills ammo, and `skillOf` grows with level [VERIFIED: src/sim/ace.js:90-93, 489-500; src/config.js:124 `maxLevel: 10,`]. Add an **optional** world member `levelCap` (like the existing optional `fallbackTarget`/`onMoved`): levels count past it, but HP gain and skill growth use `min(level, cap)`. The SP world omits it, so SP stays bit-exact and `aceTrace` passes. `createRoomSim({ levelCap })` defaults to null so existing mp-sim checks keep their numbers; the server passes the mode's cap.
- **Optional server hardening:** clamp `STATE.mh`/`hp` to the cap's max HP (110 at level 3) in TDM instead of `MAX_REPORTED_HP = 1000` [VERIFIED: src/net/protocol.js:100]. `BOT_HIT_CAPS` assume a level-45 multiplier (8.75); they can stay (loose but safe) or be derived from the cap.

### Anti-Patterns to Avoid
- **Building three.js objects at module load in any new SP-loaded module** (career, hangar, paint, insignia, band): it shifts the seeded map (Pitfall 2).
- **Storing rank as truth:** derive it from `xp`; a stored rank drifts out of step with a changed curve.
- **Loose keys per stat:** one record under one key (PITFALLS #15).
- **Client-trusted cosmetics as free text:** titles, decals and nemesis names are catalog/pool ids only; never relay a client string that other players see (beyond the already-cleaned callsign).
- **Renaming a live bot mid-match:** `room.stats` is keyed by `b:<name>` [VERIFIED: server/server.mjs:682-684].
- **Timers with `setTimeout` per match:** keep all phase timing in the tick; pause when empty.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Flat-shaded paint variants | Per-part materials / textures | `bake()` + vertex colours (`src/core/meshkit.js`) with a palette parameter | One draw call per piece, same look, collision boxes from `geometry.userData.boxes` |
| Cross-tab write safety | A custom lock with timestamps in localStorage | `navigator.locks.request` (feature-detected) + delta commits + `storage` event | Baseline since 2022 [CITED: caniuse]; custom locks deadlock on a closed tab |
| UTF-8 base64 | A hand-written base64 codec | `TextEncoder` → `String.fromCharCode` → `btoa` (and the reverse) | Built in; handles "Żmij" |
| Checksum | CRC tables | FNV-1a (copy the 6-line routine used by `src/net/hash.js` into `src/career/`) | Already proven in-repo; SP must not import `src/net` |
| Radio callout UI | A new comms widget | Export the quest comms `say()` from `src/ui/questHud.js` | Same look, phone queueing already handled |
| Bot name uniqueness | New naming code | `pickCallsign(rng, taken)` + a "requested name" pre-check | Keeps names unique vs humans and bots |
| Match timing | Per-room `setTimeout` | Phase clock advanced in `tickRoom` | Pauses with the room, testable with small ms values, no timer leaks on `close()` |

**Key insight:** most of the career is bookkeeping on events the game already emits. The risky parts are invisible: map-seed determinism, multi-tab writes, and untrusted import strings.

## Runtime State Inventory

> Not a rename phase, but the save introduces a migration from legacy storage and changes server room semantics.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | Browser localStorage per origin: `vibepilot_hs` (best score) [VERIFIED: src/state.js:60, gameOver.js:35], `vibepilot_settings` [VERIFIED: src/core/settings.js:65], `vibepilot_mp_name` [VERIFIED: src/mp/callsigns.js:8], legacy `vibepilot_muted` (read only) [VERIFIED: settings.js:89] | v0→v1 migration seeds `stats.bestScore` from `vibepilot_hs`; settings and callsign stay in their own keys (export code may include them, discretion). No server data |
| Live service config | None — the server keeps everything in memory; nothing persisted on the Pi [VERIFIED: MULTIPLAYER.md §4] | None |
| OS-registered state | None — `server/deploy/vibepilot-mp.service` takes no match parameters; Phase 2 may add a caps flag | None in this phase; note for Phase 2's caps flag |
| Secrets/env vars | None | None |
| Build artifacts | None (no build step) | None |

## Common Pitfalls

### Pitfall 1: Save corruption and loss
**What goes wrong:** A `NaN`/`undefined` field poisons every later load. A half-written record after a tab kill. Two tabs overwrite each other. Safari deletes the data after 7 days without interaction.
**Why it happens:** JSON blobs have no guard (only `storageGetInt` validates integers today). Last writer wins. Safari ITP removes script-created data of an origin with no user interaction in the last 7 days of browser use [CITED: MDN Storage quotas and eviction criteria].
**How to avoid:** sanitize on every load, keep a backup key, delta commits applied to a fresh read, `persist()` after a gesture, and an export code. Neither MDN nor the WebKit storage-policy post states that `persist()` exempts a site from the 7-day ITP removal [CITED: webkit.org/blog/14403], so the export code is the real insurance.
**Warning signs:** "my rank reset", parse errors on load, a rank that goes backwards after using two tabs.

### Pitfall 2: Cosmetics change the map (uuid Math.random draws)
**What goes wrong:** A new paint/decal/hangar/insignia module creates a geometry/material/texture at import, or the own-plane paint is applied before the world is built. The seeded map then differs: `?seed=` replays change, `aceTrace` fails, and in MP players with different paints get `WORLD_BAD`.
**Why it happens:** three.js draws 4 × `Math.random()` per uuid [VERIFIED: three.module.min.js `Wn()`], and `Math.random` is the seeded mulberry32 [VERIFIED: src/debug/seed-random.js:11-17]. World init runs in a double `requestAnimationFrame` after module load [VERIFIED: src/main.js:53-60]. The project already learned this lesson for MP modules [VERIFIED: src/mp/bots.js "Made on first use: a three.js geometry/material draws Math.random for its uuid…"].
**How to avoid:** build every cosmetic three.js object on first use after `worldReady` (disable the Hangar button until `worldReady`). Keep the default player geometry construction at load byte-for-byte the same. Add a probe: two pages with the same `?seed=` and different saved cosmetics must produce the same `manifestHash()`/unit layout.
**Warning signs:** `aceTrace` diff in the first sample's `draws`, `WORLD_BAD` in mp-browser when cosmetics differ.

### Pitfall 3: Browser-probe state leaks between probes
**What goes wrong:** `browser-probes.mjs` opens every probe as `browser.newPage()` in one default context, so localStorage persists across probes. A probe that earns XP or sets a nemesis changes later probes (a renamed first ace, a callout banner, a Hangar choice). `aceTrace` itself clears storage first [VERIFIED: tests/browser-probes.mjs:37 `await page.evaluate(() => localStorage.clear());`], but other probes don't.
**How to avoid:** new career probes clear `vibepilot_career*` at start and end. Career code must never change SP gameplay numbers.

### Pitfall 4: Draw result crashes the results screen
**What goes wrong:** `showMatchEnd` does `const team = TEAMS[m.winner]` and then `team.css`/`team.name` [VERIFIED: src/mp/match.js:24-28]. With `winner: null` (sudden-death draw) that throws.
**How to avoid:** the rewritten results screen handles `winner === null` ("DRAW"). Add a server test for the draw path and a browser check that renders a draw.

### Pitfall 5: Player level carries over between matches
**What goes wrong:** Players keep their level (and stats) from match to match while bots restart at 1. This is unfair, and the cap then only hides it.
**Why it happens:** No client reset on `MATCH start` [VERIFIED: src/mp/match.js:43-46]; `restartBot` resets bots only [VERIFIED: server/sim/roomSim.mjs:340-350].
**How to avoid:** `resetProgression()` on `phase:'live'`, plus full HP/ammo; a browser check that level is 1 after the warmup ends.

### Pitfall 6: Old test assumptions break under warmup/time limits
**What goes wrong:** mp-server / mp-browser checks expect kills to score immediately after joining, and first-to-25. With a 15 s no-scoring warmup and 30/8 min defaults they fail or race (the known "TDM score-limit race": bots reach the limit mid-test).
**How to avoid:** tests start servers with explicit `match: { warmupMs: 0, scoreLimit: 1000, timeLimitMs: 0 }` for non-lifecycle sections. Lifecycle sections use small values (`warmupMs: 200, timeLimitMs: 800, suddenDeathMs: 400, resultsMs: 300`). The `tdmKillFeedBotBadge` timing flake (feed lines live `NOTIF_DURATION_MS = 8500` [VERIFIED: src/config.js:11]) is fixed by recording feed text through a test hook or a longer `until` window instead of racing the DOM.

### Pitfall 7: Import code as an attack/abuse vector
**What goes wrong:** A pasted code with `__proto__` keys, a huge payload, or HTML in strings later rendered with `innerHTML`.
**How to avoid:** length cap, checksum, a reviver that drops prototype keys (the protocol already has `noPrimitiveOverride` for a similar threat [VERIFIED: src/net/protocol.js:214]), sanitize to catalog ids/numbers, and render with `textContent`/`esc()` (match.js already has an `esc` helper [VERIFIED: src/mp/match.js:20]).

### Pitfall 8: Rules on default rooms / rules from a joiner
**What goes wrong:** Anyone joining `lobby` with `rules` changes the public room. A joiner's HELLO resets an existing room's rules.
**How to avoid:** honour `rules` only on the HELLO that creates a non-default room (the same pattern bench `bts` uses: "a new room's first HELLO … later HELLOs never change it" [VERIFIED: server/server.mjs:260-261]).

### Pitfall 9: Nemesis name injection
**What goes wrong:** A client sends `nem: "<offensive text>"` and a server bot is named that for everyone.
**How to avoid:** accept only names from `CALLSIGN_FIRST × CALLSIGN_SECOND` [VERIFIED: src/net/callsigns.js:11-12] or the 7 SP ace callsigns, case-normalised; otherwise ignore.

## Code Examples

### Level cap in addXP (MATCH-06) — proposed shape
```javascript
// Source: src/game/progression.js:20-34 (existing body, verified); the levelCap guard is the proposed change [ASSUMED design]
export function addXP(a, source = 'other') {
    if (state.isGameOver) return;
    state.xp += a;
    onCareerXp?.(a, source); // career ledger (SP only counts it; MP takes the server's itemisation)
    while (state.xp >= state.xpToNextLevel) {
        state.level++; state.xp -= state.xpToNextLevel; state.xpToNextLevel = Math.floor(state.xpToNextLevel * 1.5);
        if (RULES.levelCap == null || state.level <= RULES.levelCap) { // TDM: stats stop rising past the cap; levels keep counting
            state.playerDamageMultiplier += Math.max(0, .25 - .01 * Math.max(0, state.level - 20));
            state.gunMaxAmmo += 5;
            state.maxHP += HP_PER_LEVEL; state.planeHP += HP_PER_LEVEL; hpElement.textContent = Math.max(0, state.planeHP);
            if (state.level % 5  === 0) state.bombMaxAmmo++;
            if (state.level % 10 === 0) { state.missileMaxAmmo++; state.flareMaxAmmo++; state.napalmMaxAmmo++; }
        }
        levelElement.textContent = state.level; updateDamageUI();
        showLevelUpBanner(state.level);
    }
    xpElement.textContent = state.xp; xpToNextLevelElement.textContent = state.xpToNextLevel;
}
```

### Optional level cap in the shared ace brain (SP bit-exact) — proposed shape
```javascript
// Source: src/sim/ace.js:90-93 and 489-500 (verified bodies); `world.levelCap` is the proposed optional member [ASSUMED design]
const statLevel = (ace, world) => Math.min(ace.level ?? 1, world.levelCap ?? Infinity);
export function skillOf(ace, world) {
    const t = world.tier(ace);
    return Math.min(t.skillMax, t.skill + t.skillPerAce * (statLevel(ace, world) - 1));
}
// in rewardAce's loop: level keeps counting up to RIVAL.maxLevel, but only add HP while ace.level <= (world.levelCap ?? Infinity)
```
SP's `spWorld` has no `levelCap`, so `statLevel` returns `ace.level ?? 1` exactly. That is the same value and the same draw order, so the golden trace is unaffected.

### Server phase clock — proposed skeleton
```javascript
// Source: proposed for server/server.mjs tickRoom (replaces checkMatch's setTimeout, server.mjs:645-663) [ASSUMED design]
function advanceMatch(room, dtMs) {
    const m = room.match; if (!room.players.size) return;           // paused while empty, like the sim
    m.t += dtMs;
    if (m.phase === 'warmup' && m.t >= rules(room).warmupMs) enterPhase(room, 'live');
    else if (m.phase === 'live' && rules(room).timeLimitMs && m.t >= rules(room).timeLimitMs)
        room.score[0] === room.score[1] ? enterPhase(room, 'sudden') : endMatch(room, 'time');
    else if (m.phase === 'sudden' && m.t >= rules(room).suddenDeathMs) endMatch(room, 'draw'); // winner null
    else if (m.phase === 'end' && m.t >= rules(room).resultsMs) enterPhase(room, 'warmup');
}
// scoreDeath: if (m.phase !== 'live' && m.phase !== 'sudden') return; … then
// live: max(score) >= scoreLimit → endMatch('score'); sudden: score[0] !== score[1] → endMatch('sudden')
```

### UTF-8-safe export code — proposed
```javascript
// Source: standard Web APIs (TextEncoder/btoa) [ASSUMED format 'VP1.<b64url>.<fnv8>']
const b64url = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
export const exportCode = rec => { const json = JSON.stringify(rec); return `VP1.${b64url(json)}.${fnv1a(json)}`; };
```
For records past ~100 KB, use a chunked `String.fromCharCode` instead of spreading (call-stack limits). The career record is far smaller.

## State of the Art

| Old Approach (in repo today) | Current Approach (this phase) | When Changed | Impact |
|--------------|------------------|--------------|--------|
| First to 25, end screen, `setTimeout` 15 s restart (protocol 11) | warmup 15 s → live (30 kills / 8 min) → sudden ≤ 2 min / draw → results 20 s → warmup, tick-driven | Phase 3 | Tests and the match UI are rewritten; `room.match` truthiness checks must go |
| Remote planes tinted wholesale in team/slot colour | Paint variant + team-colour band + decal + trail | Phase 3 | `remotePlanes.buildPlane` gets a `pilot` argument |
| Only best score persisted (`vibepilot_hs`) | Versioned career record + backup + export code | Phase 3 | v0 migration from legacy keys |
| Player level carried across MP matches | Reset per match, stats capped at level 3 in TDM (D-09) | Phase 3 | Fair matches; bots and players start equal |

**Deprecated/outdated:**
- `MATCH = { scoreLimit: 25, restartMs: 15000 }` → replaced by the full rules object (30 kills, 480000 ms, warmup/results/sudden values).
- The "first to N" scoreboard text (`net-limit`, `sb-limit`) → also show time left and phase.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Career XP per hour (H) is unknown; the curve uses H as a parameter, and rank 2 lands at ~12 min | Pattern 2 | Ranks come far too fast or too slow; fix by setting H from a playtest (career stats record XP and seconds) |
| A2 | MP pays more per hour than SP after the +50 % | Pattern 2 | SP base-farming may out-earn MP; the owner's intent ("MP pays more") fails; raise the MP multiplier |
| A3 | Key names `vibepilot_career` / `_bak` / `_corrupt`, code format `VP1.<b64url>.<fnv8>` | Pattern 1 | None functionally (discretion) |
| A4 | Server-side itemised XP (kills/objectives/medals/win) is what "itemised XP for each player" means | Pattern 3b | If the owner wants client-side extras (pickups/quests), add an "other" line client-side |
| A5 | Medal XP values and the 5 s multi-kill window (from COMBO_WINDOW) | Pattern 3c | Tuning only |
| A6 | The nemesis "returns" by getting the enemy ace slot (MP) and the first ace of an SP run | Pattern 6 | If the owner wants only a callout when it shows up by chance, the director change is dropped (it rarely happens in MP) |
| A7 | Rank names list (below) and catalog item names | Catalog | Naming only |
| A8 | `navigator.storage.persist()` does not stop Safari's 7-day ITP removal (no source states it does) | Pitfall 1 | Even if it does, the export code stays useful |
| A9 | One cosmetic change mid-session in MP takes effect on the next connect (reload with `autostart`, like the Callsign button), not live | Pattern 4 | A small `PILOT` message could make it live; not needed for PROF-04 |

Proposed rank names (A7, D-01 ladder ending at Air Marshal): 1 Cadet, 2 Aircraftman, 3 Leading Aircraftman, 4 Senior Aircraftman, 5 Junior Technician, 6 Corporal, 7 Sergeant, 8 Flight Sergeant, 9 Master Aircrew, 10 Warrant Officer, 11 Acting Pilot Officer, 12 Pilot Officer, 13 Flying Officer, 14 Flight Lieutenant, 15 Squadron Leader, 16 Wing Commander, 17 Group Captain, 18 Air Commodore, 19 Air Vice-Marshal, 20 Air Marshal.

Proposed cosmetics (24): paints ×8 (Factory default, Olive Drab, Desert Sand, Arctic, Navy, Crimson, Midnight, Gold Leaf), decals ×6 (Roundel, Star, Lightning, Shark Mouth, Skull, Eagle), titles ×5, trails ×5 (off/white default, red, green, gold, violet). Unlock ranks spread over 2–20, with something new at most ranks.

## Open Questions (RESOLVED)

All five were settled on 2026-10-03 (owner decisions D-09, D-15, D-16, D-17 in 03-CONTEXT.md; Q5 left to the planner). CONTEXT.md wins on any conflict with this file.

1. **"Every multiplayer mode" (MATCH-01, success criterion 2) vs. pvp/coop/skies today** — **RESOLVED → D-15**
   - Decision: TDM gets the full loop (warmup → live → sudden death → results → next); PvP gets a time-limit match with results; Co-op and Shared skies stay free flight until Phase 4. The server state machine is mode-generic so Phase 4 plugs modes in. MATCH-01 was reworded accordingly.
2. **D-09 "≈ +50 %" vs. the code's level-5 numbers** — **RESOLVED → D-09 (revised): cap at level 3**
   - Decision: the in-match level boost stops at level 3 (1.5× damage, 110 max HP, +10 gun ammo); levels and XP keep counting. Bots use the same cap through an optional `world.levelCap` that single-player never sets (golden aceTrace exact). Players' in-match level resets when a match goes live.
3. **Draw payout** — **RESOLVED → D-16**
   - Decision: a draw (sudden death times out) gives both teams half the winner bonus (`DRAW_BONUS = 0.5 × WIN_BONUS`). The results screen labels it "Draw bonus".
4. **XP when a player leaves mid-match** — **RESOLVED → D-17**
   - Decision: a leaver keeps the personal XP earned so far (kills, objectives, medals — sent by the server as earned and saved at once); only the end-of-match win/draw bonus requires being present at the end.
5. **Hangar in MP pages** — **RESOLVED → planner / playtest tuning (Claude's discretion)**
   - Decision (planner): the Hangar button is static in `index.html`, so it also shows on MP pages; a cosmetic change made while connected takes effect on the next connect (the Hangar's Done reloads with `autostart`, like Callsign). Tuning numbers (career XP per hour, MP/win bonus, medal XP) are first estimates set in `src/career/catalog.js` and re-tuned from a playtest.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | server, all suites | ✓ | v24.19.0 | — |
| npm | scripts | ✓ | 11.17.0 | — |
| ws, playwright-core, eslint (node_modules) | server, browser suites, lint | ✓ | installed | — |
| Chromium-based browser for Playwright | `test:browser`, `test:mp-browser` | ✓ (Chrome at `C:\Program Files\Google\Chrome\Application\chrome.exe`) | — | Set `BROWSER_PATH` (currently unset in this shell) |
| Real phone (Safari/Android) | Export/import on a phone, `persist()` behaviour, Hangar layout | ✗ in CI | — | Manual end-of-phase UAT (human_verify_mode: end-of-phase) |

**Missing dependencies with no fallback:** none.
**Missing dependencies with fallback:** `BROWSER_PATH` must be exported for the browser suites.

## Validation Architecture

> `workflow.nyquist_validation` is `false` in `.planning/config.json`; this section is included because the orchestrator asked for it.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | In-repo Node harnesses printing `PASS`/`FAIL` (no test runner): `tests/browser-probes.mjs` (Playwright-core, headless Chrome), `tests/mp-server.mjs` + `tests/mp-sim.mjs` (Node + real `ws`), `tests/mp-browser.mjs` (real server + 2 headless players), `tests/sim-headless.mjs` |
| Config file | none (scripts in `package.json`); `eslint.config.js` |
| Quick run command | `node tests/mp-server.mjs` (server lifecycle) or `npm run test:browser -- <probe>` (single probe) |
| Full suite command | `npm run lint && npm run check && npm run test:sim && npm run test:mp && npm run test:browser && npm run test:mp-browser` (with `BROWSER_PATH` set) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PROF-01 | Save survives reload; corrupt primary → backup restored; v0→v1 migration from `vibepilot_hs`; NaN fields sanitized | browser probe (`careerSave`) + Node unit test of pure save logic (inject a fake storage) | `npm run test:browser -- careerSave` | ❌ Wave 0 |
| PROF-02 | Export → import round-trips (incl. "Żmij"); bad checksum / `__proto__` / oversize rejected | browser probe (`careerExport`) | `npm run test:browser -- careerExport` | ❌ Wave 0 |
| PROF-03 | SP XP adds to career; rank derived from the curve; stats screen shows values | browser probe (`careerRank`) | `npm run test:browser -- careerRank` | ❌ Wave 0 |
| PROF-04 | Hangar locks by rank; chosen paint on own plane after `worldReady`; peer sees `pilot` (JOIN/WELCOME) and a painted remote plane + band; **same `?seed=` + different cosmetics → same manifest hash** | mp-server (pilot validation/relay) + browser probe (`hangar`, `cosmeticsKeepMap`) + mp-browser (`tdmPeerCosmetics`) | `node tests/mp-server.mjs`; `npm run test:browser -- hangar cosmeticsKeepMap`; `npm run test:mp-browser` | ❌ Wave 0 |
| PROF-05 | SP: ace bullet/missile kill tallies the callsign; nemesis callout + skull on the next spawn; bonus XP. MP: `DOWN.bot` tallies; server names the enemy ace slot from `nem` (pool names only) | browser probe (`nemesisSp`) + mp-server (`nemesisName`, `nemesisRejectsFreeText`) + mp-sim (director determinism without `nem`) | `npm run test:browser -- nemesisSp`; `npm run test:mp` | ❌ Wave 0 |
| MATCH-01 | warmup → live → end → warmup cycles by itself with small timings; pauses while empty; WELCOME carries phase | mp-server (`lifecycleCycles`, `lifecyclePausesEmpty`, `lateJoinerSeesPhase`) | `node tests/mp-server.mjs` | ❌ Wave 0 (replaces `matchEnds`/`matchRestarts`) |
| MATCH-02 | score limit ends; time out with a lead ends; tie → sudden; sudden score ends; sudden timeout → draw (`winner: null`) | mp-server (`timeLimitEnds`, `suddenDeath`, `suddenDraw`) + browser render of a draw | `node tests/mp-server.mjs`; `npm run test:mp-browser` | ❌ Wave 0 |
| MATCH-03 | `MATCH end.xp` itemised per human; loser total > 0; winner gets the bonus (draw: half, D-16); personal XP is committed × 1.5 as earned (D-17), the win/draw bonus × 1.5 at the end | mp-server (`itemisedXp`) + mp-browser (`resultsCommitsCareer`) | as above | ❌ Wave 0 |
| MATCH-04 | Each medal rule fires on a scripted kill stream (first blood, multi-kills in 5 s, spree 5/10, ace slayer, bot/pilot hunter, missile ace) | Node unit test of the pure `src/career/medals.js` + mp-server (medals in `MATCH end`) | `npm run test:sim` (add a section) or a new `tests/career.mjs` | ❌ Wave 0 |
| MATCH-06 | Player: level counts past 3, stats frozen at the level-3 values (1.5× damage, 110 HP) in TDM, unchanged in SP. Bots: `levelCap` freezes HP/skill; SP `aceTrace` exact | browser probe (`levelCapSp` unchanged, `aceTrace`) + mp-browser (`tdmLevelCap`) + mp-sim (`botLevelCap`) | `npm run test:browser -- aceTrace`; `npm run test:mp` | ❌ Wave 0 (aceTrace ✅ exists) |
| MATCH-07 | Creator `rules` honoured only on room creation (not `lobby`, not joiners); clamped; shown in `/rooms` | mp-server (`roomRules`, `rulesIgnoredOnLobby`, `rulesIgnoredForJoiner`) + mp-browser (Create-room dialog) | `node tests/mp-server.mjs` | ❌ Wave 0 |
| MATCH-08 | `ts`/`mh` capped by `ROOM_CAPS`; join refusal uses the room's limits; bots fill to `ts`; `/rooms` publishes caps | mp-server (`roomCaps`, `teamSizeFill`) | `node tests/mp-server.mjs` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npm run lint` + the suite touching the edited tier (server → `node tests/mp-server.mjs`; sim → `npm run test:mp`; SP client → the relevant `npm run test:browser -- <probes>` plus `aceTrace`).
- **Per wave merge:** full suite command above.
- **Phase gate:** full suite green (the two known flakes rewritten, not skipped) before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `tests/career.mjs` (or a section in `tests/sim-headless.mjs`) — pure catalog/curve/medals/save-sanitize tests with a fake storage, no browser.
- [ ] Browser probes: `careerSave`, `careerExport`, `careerRank`, `hangar`, `cosmeticsKeepMap`, `nemesisSp`, `levelCapSp` — each clears `vibepilot_career*` at start and end.
- [ ] mp-server: a lifecycle section with small `match` timings, replacing `matchEnds`/`lateJoinerSeesMatchEnd`/`matchRestarts`/`matchRestartsBots`, which assume first-to-N + `restartMs`.
- [ ] mp-browser: start the main server with `match: { warmupMs: 0, scoreLimit: 1000, timeLimitMs: 0 }`; add a short-lifecycle room for results/draw UI; rewrite `tdmMatchScreen` and `tdmKillFeedBotBadge`.
- [ ] ESLint block for `src/career/catalog.js` + `medals.js` (no browser globals, import allow-list), since the server imports them.

## Security Domain

`security_enforcement: true`, ASVS level 1, block on high.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No accounts (out of scope) |
| V3 Session Management | no | WebSocket session only; unchanged |
| V4 Access Control | yes (light) | Room rules only from the creating HELLO of a non-default room; only the server sends `MATCH`/medals/XP |
| V5 Input Validation | yes | Server: `cleanPilot()` against catalog id sets, rank clamp 1..20, `nem` ∈ callsign pools, `rules` integer clamps to caps (`ts` 1..caps.teamSize, `mh` 1..min(caps.humans, 2·ts), `sl` 1..200, `tl` 0 or 1..30 min). Client: import code length cap + checksum + prototype-key-dropping reviver + sanitize |
| V6 Cryptography | no | Checksum is integrity against typos, not security (FNV-1a is fine; the save is user-editable by design) |
| V7 Error Handling | yes | Never throw on a bad save/import; the server's `handle()` already catches per-message throws [VERIFIED: server/server.mjs:863 `if (m) try { handle(c, m); } catch (e) { log(...) }`] |
| V11 Business Logic | yes | Cosmetic-only rank (no stat effect), server-computed medals/XP, level cap enforced client-side plus optional server `mh` clamp |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Offensive text via a nemesis name or title shown to everyone | Tampering / Repudiation | Pool/catalog ids only; never relay free text except the existing `cleanName` callsign |
| XSS through a callsign, title or imported save in results/Hangar HTML | Tampering | `textContent`, or the existing `esc()` helper for templated HTML |
| Prototype pollution through an imported save | Tampering | Reviver drops `__proto__`/`constructor`/`prototype`; copy into a fresh object built from known keys |
| Oversized HELLO (`pilot`/`rules`) | DoS | Already bounded by `maxPayload` 8 KB and `maxMsgPerSec` 60 [VERIFIED: src/net/protocol.js:41-42]; read only known fields |
| Room-rule abuse (1-pilot teams with 10 humans, 0-minute matches) | DoS / Tampering | Clamp and cross-check; reject impossible combinations; default rooms immutable |
| Edited localStorage claiming rank 20 / all cosmetics | Elevation (cosmetic only) | Accepted by design (anti-feature table): rank is cosmetic; the server only validates that the ids exist |

## Sources

### Primary (HIGH confidence) — read this session
- `src/core/storage.js`, `src/core/settings.js`, `src/state.js`, `src/game/progression.js`, `src/game/gameOver.js`, `src/game/respawn.js`, `src/game/session.js`, `src/game/rules.js`, `src/game/hooks.js`, `src/main.js`, `index.html` (menus)
- `src/entities/rival.js`, `src/sim/ace.js` (`skillOf`, `rewardAce`), `src/config.js` (RIVAL, ammo, HP), `src/combat/collision.js` (`damagePlayer`, enemy bullet hits), `src/combat/enemyBullets.js`, `src/combat/hits.js`
- `src/entities/models.js` (player palette and pieces), `src/core/meshkit.js`, `src/player/plane.js`, `src/player/wingTrails.js`
- `src/mp/index.js`, `src/mp/match.js`, `src/mp/bots.js`, `src/mp/remotePlanes.js`, `src/mp/scoreboard.js`, `src/mp/rooms.js`, `src/mp/lobby.js`, `src/mp/callsigns.js`, `src/ui/labels.js`, `src/ui/questHud.js`, `src/ui/notifications.js`
- `src/net/protocol.js`, `src/net/net.js`, `src/net/callsigns.js`; `server/server.mjs` (join, leave, scoreDeath, checkMatch, simEvent, downPlayer, tickRoom), `server/sim/botDirector.mjs`, `server/sim/roomSim.mjs` (makeAce, restartBot, creditKill, downBot, playerHit), `server/sim/combat.mjs`, `server/world.mjs`
- `tests/browser-probes.mjs` (aceTrace, spNoMp), `tests/mp-browser.mjs` (TDM section, flaky check), `tests/mp-server.mjs` (match checks), `tests/mp-sim.mjs` (check list); `three.module.min.js` (uuid draws, revision); `eslint.config.js`; `package.json`
- `.planning/` CONTEXT, REQUIREMENTS, STATE, ROADMAP, research/FEATURES.md, research/PITFALLS.md, Phase 2 `.continue-here.md` and 02-CONTEXT (D-08, D-10, D-11); `MULTIPLAYER.md`

### Secondary (MEDIUM confidence)
- [MDN — Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria): `persist()` prompts in Firefox, silent heuristics in Chrome/Safari; Safari's 7-day removal of script-created data
- [WebKit — Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/): Safari 17 grants `persist()` by heuristics (e.g. Home Screen web app); persistent-mode origins may be excluded from eviction
- [caniuse — navigator.locks](https://caniuse.com/mdn-api_navigator_locks) and [MDN Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API): Chrome 69+, Firefox 96+, Safari 15.4+

### Tertiary (LOW confidence)
- XP pace, medal XP, multi-kill window, rank names — design proposals, marked [ASSUMED]

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new packages; every in-repo module was read.
- Architecture: HIGH for integration points (verified line by line); MEDIUM for the proposed shapes (they are designs for the planner, not facts).
- Pitfalls: HIGH for uuid/seed, level carry-over, draw crash, probe leakage and test races (all verified in code); MEDIUM for browser storage eviction specifics.
- Tuning (XP/hour, medal values): LOW — needs a playtest.

**Research date:** 2026-10-03
**Valid until:** 2026-11-02 (stable codebase; re-check if Phase 2 changes `server.mjs` join/caps first)
