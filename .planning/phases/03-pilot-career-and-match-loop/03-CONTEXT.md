# Phase 3: Pilot Career and Match Loop - Context

**Gathered:** 2026-10-03
**Status:** Ready for planning

<domain>
## Phase Boundary

Every flight, single-player or multiplayer, adds to one saved pilot career (versioned browser save with backup, export/import code, lifetime stats, rank, cosmetic unlocks visible in MP, nemesis). TDM matches run warmup → live → results → next by themselves with itemised XP and medals; the in-match level boost is capped; the room creator sets score/time limits, pilots per team and max humans. Requirements: PROF-01..05, MATCH-01..04, MATCH-06, MATCH-07, MATCH-08.

Not in this phase: CTF, co-op waves, mode rotation (Phase 4), campaign (Phase 5), controls/settings polish (Phase 6). Phase 2 (go-live on the Pi, capacity numbers) is **paused**: MATCH-08's server cap uses a placeholder until Phase 2's measurements land.

</domain>

<decisions>
## Implementation Decisions

### Carried forward (locked earlier)
- Persistent rank unlocks **cosmetics only** — never HP/damage/ammo (anti-feature in PROJECT.md).
- Browser storage only; one save for SP + MP (MP client is served from Pages behind `?mp`, built in Phase 2 plan 02-03).
- TDM defaults: 30 kills or 8 minutes; bot kills and collision points count (BOT-10).
- Single trunk: all work on `master` in C:\Programowanie\VibePilot (multiplayer retired 2026-10-03). Never push.

### Rank and XP pace
- **D-01:** **20 ranks**, air-force style ladder (Cadet → … → Air Marshal), about **30 hours** of play to the top; a new rank every 1–2 sessions early, slower later.
- **D-02:** **Multiplayer XP earns a bonus** toward rank over single-player (planner default +50 %; the in-game XP otherwise converts 1:1 to career XP).
- **D-03:** **Winner-heavy match payout:** everyone keeps their own kill/objective XP; the winning team gets a large match bonus (planner default +100 %); the losing team still earns its own XP (a loss still pays, MATCH-03).
- **D-04:** Rank shows as an **insignia + rank name**: small insignia next to the pilot's name on the scoreboard, results screen and name tag; full rank name on the stats screen. Rank travels to other players in MP.

### Cosmetics
- **D-05:** Unlock set (~20–25 items) covers **paint schemes** (~8 full-plane schemes in the flat-shaded style), **decals / tail art** (~6 emblems), **titles** (~5 text titles under the name) and **trail colours**.
- **D-06:** Cosmetics are chosen in a new **Hangar screen** reached from a "Hangar" button on the start menu: rotating plane preview, pick paint/decal/title/trail, locked items show the rank needed. (This is a deliberate single-player menu addition for PROF-04; Phase 2's D-08 "no Multiplayer button" is unaffected.)
- **D-07:** In TDM the pilot's paint shows, but a **strong team-colour band** (wings/tail) and the team-coloured name tag always identify the team. Other players see each pilot's chosen paint/decal/title/trail in MP (PROF-04).

### Match flow and room rules
- **D-08:** **15 s warmup** (fly freely, no scoring, bots active) → live match → **20 s results** → next match starts by itself (MATCH-01).
- **D-09:** In-match level boost **capped at level 3** in TDM (and CTF later): XP/levels keep counting, but HP/damage/ammo stop rising at level 3 (≈ 1.5× damage — revised 2026-10-03 after research showed level 5 = 2.0× damage, +20 % HP). Applies to bots too (Phase 1 D-11) via an optional cap in the shared ace brain that single-player does not set (golden aceTrace stays exact). Players' in-match level resets when a match goes live (today it carries over).
- **D-10:** **Sudden death** on a tie at the time limit: the match continues until either team scores, capped at **+2 minutes**, then it is a draw.
- **D-11:** The room creator sets rules in a **Create-room dialog** in the room picker: room name, mode, score limit, time limit (or none), pilots per team (humans + bot fill) and max humans — capped by the server's suggested maximum (MATCH-07/08). Joiners see the rules in the room list. Until Phase 2 measures the Pi, the server cap is a **placeholder of 5 v 5 / 10 humans per room**, from one constant that Phase 2 replaces.

### Medals and nemesis
- **D-12:** **Combat medals only, 8–12 of them**, including tiers/variants: First Blood, Double Kill, Triple Kill, Killing Spree (5 without dying), Rampage (10), Ace Slayer (downed a ★★★ bot), Bot Hunter (10 bot kills), Pilot Hunter (5 human kills), Missile Ace (3 missile kills). Shown on the results screen; each pays XP.
- **D-13:** The **nemesis** is whichever ace/bot callsign shot the pilot down most often (stored in the career). It applies to **single-player Ace Hunt aces and multiplayer server bots** (not human players).
- **D-14:** Nemesis callout: **radio line** ("Your nemesis <callsign> is in the air!") + a **red skull marker** on its name tag + **bonus XP** for downing it.

### Follow-up decisions after research (2026-10-03)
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

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope
- `.planning/ROADMAP.md` § Phase 3 — success criteria (branch note now: single trunk on master)
- `.planning/REQUIREMENTS.md` — PROF-01..05, MATCH-01..04, MATCH-06..08
- `.planning/PROJECT.md` — constraints, key decisions (cosmetic-only rank, collision scoring, creator rules)
- `.planning/research/FEATURES.md` — match loop, progression, medals, nemesis guidance; `.planning/research/PITFALLS.md` — save corruption/versioning, Safari 7-day eviction

### Prior phases
- `.planning/phases/01-server-run-bots-in-tdm/01-CONTEXT.md` — bot tiers, levels (D-11, D-16), BOT badge
- `.planning/phases/02-live-on-the-pi/02-CONTEXT.md` and `.continue-here.md` — Pages client (D-08), caps at mid consumption (D-10) for when MATCH-08's real cap lands
- `.planning/quick/261003-adz-bot-10-collision-scoring/261003-adz-SUMMARY.md` — scoreDeath / collision scoring
- `MULTIPLAYER.md` — protocol v12, MATCH messages, scoring rules

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/core/storage.js` — localStorage wrapper used for settings (try/catch, in-memory fallback): base for the profile store.
- `src/game/progression.js` — in-match XP/levels (`awardKill`, level effects): career XP hooks in here; level cap applies here.
- `server/server.mjs` — current TDM match end (first to N, 15 s restart, `room.match`), `scoreDeath`, stats per pilot.
- `src/mp/match.js` — current end-of-match screen (winner, score, top 5) → results screen with itemised XP and medals.
- `src/mp/rooms.js`, `src/mp/lobby.js` — room picker → Create-room dialog.
- `src/mp/scoreboard.js`, `src/mp/bots.js` (`botTag`), `src/mp/remotePlanes.js` (name tags) — rank insignia, nemesis marker, cosmetics on remote planes.
- `src/entities/rival.js` / `src/sim/ace.js` — SP Ace Hunt aces (nemesis in SP); `server/sim/botDirector.mjs` callsigns (nemesis in MP).
- `src/ui/splash.js` (start menu) — Hangar button.

### Established Patterns
- No build step, vanilla ES modules; ESLint + suites green before commits; golden aceTrace must stay exact for SP.
- Server is authoritative for match state and scoring; clients render.

### Integration Points
- Protocol v12 additive fields for rank/cosmetics/medals/match phase.
- MP code loads only with `?mp` (02-03): career/save code used by SP must live outside `src/mp`.

</code_context>

<specifics>
## Specific Ideas

- Owner wants winners rewarded strongly and multiplayer to pay more than single-player.
- Medals stay purely combat-themed.

</specifics>

<deferred>
## Deferred Ideas

- Style/support/end-of-match medals (Kamikaze, Flare Dodger, Base Breaker, MVP, Survivor) — declined for now; could return later.
- Nemesis for human players — declined (bots/aces only).

</deferred>

---

*Phase: 03-pilot-career-and-match-loop*
