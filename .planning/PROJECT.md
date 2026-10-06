# VibePilot

## What This Is

VibePilot is a browser-based 3D flight-combat game (vanilla JS, vendored Three.js r164, no build step) with a single-player mode on GitHub Pages and an optional Node.js WebSocket multiplayer server. This project turns it from "a game that works" into a game that satisfies both single-player and multiplayer players on PC and mobile: a campaign to follow, several bot-filled multiplayer modes (TDM, co-op vs bots, capture the flag), a rewarding match loop, and polished touch controls.

## Core Value

A player — alone or with others, on PC or phone — always has a full, satisfying match or mission to play, and a reason to come back for the next one.

## Requirements

### Validated

<!-- Inferred from the existing codebase (.planning/codebase/, docs/BACKLOG.md Done section). -->

- ✓ Arcade flight model (throttle, pitch/yaw/roll, dive boost, stall/ceiling limits) with deterministic bounded sub-steps — existing
- ✓ Weapons: machinegun, homing missiles with nose-cone lock (shared with the lock reticle), bombs, napalm, flares, laser — existing
- ✓ Procedural island world with day/night sky, seeded maps and a map chooser — existing
- ✓ Enemy bases, ground/sea/air units, Ace Hunt rivals that level up — existing
- ✓ Freaky mode: quest plot with 10 bosses and minions — existing
- ✓ In-session progression: XP, levels, quests, mission debrief — existing
- ✓ HUD, minimap/radar, notifications, settings dialog, splash/menus — existing
- ✓ Input: keyboard, mouse steering, gamepad (Xbox/DualSense) — existing
- ✓ Mobile: two remappable on-screen wheels, weapon buttons, tilt steering (accelerometer, recentre) — existing
- ✓ Multiplayer server: rooms (max 10 players, 32 rooms), validation, heartbeat, `/rooms` + `/health`, TLS option — existing
- ✓ MP modes: Team deathmatch (5v5, bots fill teams, first to 25, end-of-match screen), PvP, Co-op (shared Ace Hunt + Freaky plot), Shared skies — existing
- ✓ MP bots (host-simulated aces), safe spawns, Tab scoreboard, room picker and lobby — existing
- ✓ Test suites: ESLint, browser probes, MP server tests, MP browser tests — existing

### Active

<!-- Hypotheses until shipped. Refined into REQUIREMENTS.md. -->

- [ ] Bots run on the server (authoritative), not on the host client; they survive host leave
- [ ] Measured capacity: rooms / players / bots the Raspberry Pi 5 server handles, plus extrapolation to 2/4/8/16 GB VPS tiers; bot cap set from the numbers
- [ ] Room creator sets score/time limits, pilots per team and max humans (capped by the measured tier)
- [ ] Capture-the-flag mode for planes, playable with bots on both teams
- [ ] Co-op vs bots as a proper mode (waves or missions, clear win/lose)
- [ ] MP match loop: lobby → match → results → next match / mode rotation
- [ ] Pilot progression persists between sessions (browser storage) and carries across matches
- [ ] Single-player campaign: ordered chapters/missions tied together by a light story, progress saved
- [ ] Mobile controls polished: tilt and virtual pad, selectable presets, customisable, best preset as default (chosen by real-phone testing)
- [ ] PC controls polished (keyboard, mouse, gamepad), Steam Deck built-in controls and Switch controllers
- [ ] Standalone desktop app (Steam Deck AppImage, Windows) playing offline and online
- [ ] Open docs/BACKLOG.md items folded in (boss tuning, reduced motion, loading/first run, sharing, settings audit, code health, docs sync, test gaps)

### Out of Scope

- Accounts / server-side player profiles — browser storage is enough for now; revisit if players lose progress
- Crafted campaign narrative — a simple placeholder story connecting the missions is enough for now
- App-store builds and the Nintendo Switch console — the game is a web app plus a self-distributed desktop package (Steam Deck / Windows, Phase 7); no store submissions; Switch controllers are supported on other devices
- Cloud VPS deployment — the target host is a Raspberry Pi 5 on the owner's public IP; VPS tiers are only estimated

## Context

- Brownfield: codebase mapped in `.planning/codebase/` (2026-10-02).
- Two branches: `master` (single-player + shared code, worktree `C:\Programowanie\VibePilot-master`, deployed to GitHub Pages on push) and `multiplayer` (main folder, adds `src/mp`, `src/net`, `server/`). Shared code is committed on `master` and merged into `multiplayer`; never the other way.
- Today bots are simulated by the room host's browser (`src/mp/bots.js`, `entities/rival.js`) and broadcast at 10 Hz; the server only relays and validates at 20 Hz. Moving bots server-side means running flight/AI/combat logic in Node, which currently lives in browser modules that touch Three.js and the DOM.
- The server knows no terrain (respawn heights are chosen to clear the highest peaks).
- Previous work was driven by `docs/BACKLOG.md` via `/loop`; GSD replaces that from now on.
- Known concerns (CONCERNS.md): large files (rival.js, bosses.js, collision.js), shared scratch-vector aliasing, mixed entity HP model, hot-path allocations.
- Node 18 locally: browser test suites need a playwright-core workaround until Node 20+ (backlog H1).

## Constraints

- **Tech stack**: vanilla ES modules, vendored Three.js r164, no build step, no frameworks — keeps the Pages deploy trivial.
- **Server host**: Raspberry Pi 5 (ARM64) on the owner's public IP — capacity and server-side bot simulation must fit its CPU.
- **Persistence**: browser storage only (localStorage/IndexedDB) — no accounts, no database.
- **Platforms**: desktop browsers (keyboard/mouse/gamepad) and mobile browsers (touch/tilt), landscape.
- **Git**: commit locally, never push (the owner reviews and pushes; pushing `master` updates the live game). Leave `VibePilot.7z` and `backup/` untouched.
- **Quality gate**: ESLint plus the relevant browser/MP suites pass before every commit.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Bots move to the server | Bot count scales with the server, not the host's device; bots survive the host leaving | — Pending |
| Browser-only persistence | No accounts/DB to run on the Pi; enough for now | — Pending |
| Raspberry Pi 5 as the MP server | The owner's own hardware on a public IP | — Pending |
| Cloudflare named Tunnel + own domain into the Pi | Keeps the home IP private, no open ports, works behind CGNAT, real client IPs | — Pending (Phase 2) |
| Single trunk: master holds SP + MP + server, multiplayer retired after the Phase 2 merge | One branch for everything once MP ships on Pages | — Pending (Phase 2) |
| Placeholder campaign story | Story quality isn't the goal yet; structure and progression are | — Pending |
| GSD replaces the BACKLOG.md /loop | One planning system; backlog items fold into the roadmap | — Pending |
| Bot-vs-bot kills count toward the team score | Every kill matters; full matches even with few humans | ✓ Kept (owner, 2026-10-03) |
| Collisions score: enemy collision = +1 each team and a kill + death each; teammate/terrain death = +1 to the other team | Kamikaze is a valid play; crashing is never free | — Pending (BOT-10) |
| Room creator sets score/time limit, pilots per team and max humans, capped by the server's suggested tier max | Hosts tune match length and size to their server | — Pending (MATCH-07/08, Phase 3) |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-10-02 after initialization*
