# Roadmap: VibePilot

## Overview

This milestone takes VibePilot from a game that works to a game players come back to. It starts on the server. The ace brain moves into a DOM-free `src/sim/` so TDM bots run on the server. Then the server goes live on the Raspberry Pi behind `wss://`, and its limits are measured. On top of that come a saved pilot career and an automatic match loop, followed by capture the flag, co-op waves and a mode rotation. The single-player campaign and the control and first-run polish finish the milestone. Both touch only `master` and can run alongside the multiplayer phases once their dependencies are done.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Server-Run Bots in TDM** - Shared `src/sim/` ace brain; the server flies and fights TDM bots that survive the host leaving (completed 2026-10-03)
- [ ] **Phase 2: Live on the Pi** - Pages `?mp` client plays on the Raspberry Pi over `wss://`; rooms/players/bots capacity measured and capped
- [x] **Phase 3: Pilot Career and Match Loop** - One versioned save with rank, cosmetics and nemesis; TDM runs warmup → live → results → next with XP and medals (completed 2026-10-06)
- [ ] **Phase 4: Capture the Flag, Co-op Waves and Rotation** - CTF and co-op wave runs against server bots; a rotation room cycles TDM → CTF → co-op
- [ ] **Phase 5: Single-Player Campaign** - Three chapters of scripted missions with radio-text story, stars, checkpoints and fair bosses
- [ ] **Phase 6: Controls and First-Run Polish** - Mobile presets, PC key rebinding, Steam Deck and Switch controllers, reduced motion, fast first flight and a settings audit
- [ ] **Phase 7: Standalone App** - Installable desktop app (Steam Deck AppImage, Windows) playing offline and online, career shared via export code

## Phase Details

### Phase 1: Server-Run Bots in TDM

**Goal**: In a TDM room, the server flies and fights the bots that fill each team, using the same ace brain as single-player. The match keeps going when the host leaves.
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: HOST-05, SIM-01, SIM-02, SIM-03, BOT-01, BOT-02, BOT-03, BOT-04, BOT-05, BOT-06, BOT-07, BOT-08, BOT-09, BOT-10
**Success Criteria** (what must be TRUE):
  1. On a local server, a player joins a TDM room filled with server-run bots (1 ace, 2 average, 2 weak per team). The bots are labelled as bots on name tags and the scoreboard. When the host closes the tab, the bots and the score carry on for everyone else.
  2. The server decides hits between players and bots, and damage to enemy-base units. Every player sees the same unit HP and kill feed. Friendly fire and over-cap damage are rejected, kill credit follows the server's last-hit record, and bots farm base units again.
  3. Single-player Ace Hunt plays as before: the same-seed regression check and all existing suites pass. A plain Node test steps an ace from `src/sim/` through a dogfight with no DOM shims, and ESLint fails on any browser-only import in `src/sim/`.
  4. A parity test shows that server bots, stepped at 60 Hz fixed sub-steps, behave like the browser ace. No more than the set number of bots chase one human at a time. A room with no humans stops simulating until someone joins.
  5. The server holds the room's terrain from the World Manifest and reports any client whose terrain hash doesn't match. On the dev PC, the browser suites run on Node 24 without the playwright-core workaround.

**Plans**: 10/10 plans complete (01-10 gap closure done)

Plans:
**Wave 1**
- [x] 01-01-PLAN.md — [master] Node 24 on the dev PC (owner checkpoint) + golden single-player ace trace before the extraction

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 01-02-PLAN.md — [master] src/sim height field, RNG and combat rules + ESLint boundary + headless Node test

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 01-03-PLAN.md — [master → multiplayer] ace brain and missile in src/sim, rival.js as SP adapter (golden exact), merge master into multiplayer

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 01-04-PLAN.md — [mp] protocol v12 contract + World Manifest upload, hash check and mismatch report
- [x] 01-05-PLAN.md — [mp] headless RoomSim + BotDirector: tiers, names, respawn, chaser cap, 60 Hz parity, pause, BOT_HIT validation

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 01-06-PLAN.md — [mp] TDM rooms switch to server bots; host-leave and empty-room lifecycle; BOT badge + stars

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 01-07-PLAN.md — [mp] server-simulated bot bullets/missiles/flares, real tracers, kill credit from last-hit record

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 01-08-PLAN.md — [mp] server-owned base-unit HP, bots farm again, two-branch phase gate
- [x] 01-09-PLAN.md — [mp] multiplayer docs for server-run TDM bots, protocol v12 and Node 24 (same wave as 01-08)
- [x] 01-10-PLAN.md — [mp] gap closure: BOT badge and tier stars in kill-feed lines (UAT gap 1, BOT-05)

**Branch**: The `src/sim/` extraction, the thin `rival.js` adapter and the Node 24 test setup land on `master` first (worktree `C:\Programowanie\VibePilot-master`) and are then merged into `multiplayer`. Server bots, protocol v12 and the World Manifest are `multiplayer`-only.
**Research flag**: Untangling the `rival.js` singletons and imports without changing single-player behaviour; lag-compensated hit checks; tick parity.

### Phase 2: Live on the Pi

**Goal**: Anyone who opens the GitHub Pages site with `?mp` plays server-bot TDM on the owner's Raspberry Pi over a trusted `wss://` connection. The Pi's limits on rooms, players and bots come from measurements, not guesses.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: HOST-01, HOST-02, HOST-03, HOST-04, CAP-01, CAP-02, CAP-03, CAP-04
**Success Criteria** (what must be TRUE):
  1. A player on a PC or a phone opens the Pages site with `?mp` and joins a room on the Pi over `wss://` through the Cloudflare named Tunnel on the owner's domain, with no certificate warning. Single-player and multiplayer use the same save.
  2. The Pi server (systemd, Node 24) restarts by itself after it is killed and after a reboot. One IP address can't open more than the allowed number of connections.
  3. A swarm run from another machine drives many rooms of real WebSocket clients against the Pi for at least 15 minutes. During the run, bench mode reports event-loop utilisation, p99 tick time, CPU, memory, outgoing bandwidth per room, Pi temperature and throttling.
  4. The maximum rooms, players and bots the Pi holds are written down, and the server's bot and room caps are set from those numbers. A table estimates 2, 4, 8 and 16 GB VPS tiers as the minimum of the CPU, RAM and bandwidth limits. It is calibrated by a micro-benchmark run on the PC, the Pi and a rented VPS.

**Plans**: 4/8 plans executed

Plans:
**Wave 1**
- [ ] 02-01-PLAN.md — [owner] First step: Pi facts (RAM, Node, upload, CGNAT) + domain on Cloudflare and the named tunnel created
- [x] 02-02-PLAN.md — [mp] Public exposure: real client IP behind the tunnel, per-IP and global caps, IN-03/IN-02 fixes, trimmed /health, D-09 redirect, Node 24 systemd unit + Pi guide
- [x] 02-03-PLAN.md — [mp] Pages client: server resolution, cross-origin /rooms and /world, path-preserving links, gated MP import (single-player unchanged)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 02-04-PLAN.md — [mp] Instruments: server bench mode + direct-only /bench, Sweep B bot override, CPU micro-benchmark

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 02-05-PLAN.md — [mp] Swarm load tool with a real manifest fixture, capacity report (D-01 verdicts, costs, caps, VPS rows), bench runbook + drop-in

**Wave 4** *(blocked on Wave 3 completion)*
- [ ] 02-06-PLAN.md — [mp → master] Owner go-ahead, fast-forward master (single trunk), owner push + Pi service + tunnel, live checks over wss://

**Wave 5** *(blocked on Wave 4 completion)*
- [ ] 02-07-PLAN.md — [master] Measure the Pi: LAN Sweeps A/B, 15-minute hold, one-hour VPS (internet swarm + micro-benchmark), upload

**Wave 6** *(blocked on Wave 5 completion)*
- [ ] 02-08-PLAN.md — [master] Caps from the data (server/capacity.mjs enforced + advertised on /rooms), unit memory/tier, results and the 2/4/8/16 GB VPS table

**First step**: Record the Pi's RAM and Node version, the real upload bandwidth, and whether the line is behind CGNAT (documentation only: the Cloudflare named Tunnel, D-06, works either way).
**Branch**: The Pi setup and server work happen on `multiplayer` until the HOST-04 merge. Branch rule (D-07): single trunk — after an explicit owner go-ahead, `master` is fast-forwarded to `multiplayer` (master is fully contained), then `master` is the only working branch (SP + MP client + server) and `multiplayer` is retired. Single-player without `?mp` must stay unchanged (D-08: MP code loads only with `?mp`). Commit locally only: pushing `master` updates the live game, so the owner reviews and pushes.
**Owner actions**: Buying the domain and creating the Cloudflare named Tunnel + DNS route (D-06); installing the Pi service; a short-lived rented VPS for the CAP-04 micro-benchmark and the internet swarm (D-05); reviewing and pushing `master`.
**Research flag**: Depends on the real upload speed and the Pi's thermal headroom (connection type no longer matters with the tunnel).

### Phase 3: Pilot Career and Match Loop

**Goal**: Every flight, from a single-player sortie to a multiplayer match, adds to one saved pilot career. TDM matches run back-to-back by themselves, with a results screen worth reading.
**Mode:** mvp
**Depends on**: Phase 2 (multiplayer is served from Pages, so match XP lands in the same save as single-player)
**Requirements**: PROF-01, PROF-02, PROF-03, PROF-04, PROF-05, MATCH-01, MATCH-02, MATCH-03, MATCH-04, MATCH-06, MATCH-07, MATCH-08
**Success Criteria** (what must be TRUE):
  1. A pilot's rank, lifetime stats and unlocks survive reloads, and survive a damaged main save (restored from the backup copy). The player can export the save as a code and import it in another browser or on a phone.
  2. Every multiplayer mode runs warmup → live → results → next match without anyone pressing anything. TDM ends at 30 kills or 8 minutes, with sudden death on a tie, and in-match level boosts stay within the cap.
  3. The results screen lists itemised XP for each player (the losing side earns some too) and the medals each player earned. Afterwards, that XP shows in the pilot's rank and on the lifetime stats screen.
  4. Ranking up unlocks paints, decals and titles. In a multiplayer match, other players see the cosmetic each pilot picked.
  5. The ace that has shot the player down most often returns by name as a nemesis and is called out when it appears.

**Plans**: 11/11 plans complete (03-11 gap closure done)

Plans:
**Wave 1**
- [x] 03-01-PLAN.md — Career record (SP tracer): versioned save + backup + migration, rank from lifetime XP, export/import code engine, SP XP saved
- [x] 03-02-PLAN.md — Match lifecycle: warmup → live → sudden death → results → next (TDM), PvP timed, HUD + results screen, flaky mp-browser checks fixed
- [x] 03-03-PLAN.md — Bots in the match: level cap 3 in the shared ace brain (SP exact), no bot XP outside a live match

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 03-04-PLAN.md — Pilot screen: Hangar button, rank insignia, lifetime stats, export/import UI
- [x] 03-05-PLAN.md — Match XP into the career (×1.5, saved as earned) + itemised results with win/draw bonuses + player level cap 3, reset per match

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 03-06-PLAN.md — Hangar Plane tab: paints, decals, titles, trails unlocked by rank, team-band preview, seeded map untouched
- [x] 03-07-PLAN.md — Combat medals (9) computed by the server, paid as XP, on the results screen and in the career

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 03-08-PLAN.md — Single-player nemesis: tally from ace hits, returns by name, radio callout, red skull, bonus XP
- [x] 03-09-PLAN.md — Create-room rules (score/time limit, pilots per team, max humans) within ROOM_CAPS; the nemesis returns as the enemy ace (server)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 03-10-PLAN.md — Pilot identity in MP: rank insignia, title, paint/decal/trail + team band seen by others; MP nemesis callout, skull, bonus

**Gap closure** *(after 03-VERIFICATION; wave 1 of the gap set)*
- [x] 03-11-PLAN.md — gap closure: the results screen lists every human pilot with XP total and medal chips, with bots in a compact top 5 (MATCH-03/04); unit kills in match modes reach lifetime stats while live (IN-06, PROF-03); the room dialog's fallback caps come from ROOM_CAPS (MATCH-08)

**UI hint**: yes
**Branch**: `master` only (single trunk since 2026-10-03).

### Phase 4: Capture the Flag, Co-op Waves and Rotation

**Goal**: Players can play capture the flag and co-op wave runs against server bots, even a lone player with bots on both sides. A rotation room keeps cycling TDM → CTF → co-op.
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: CTF-01, CTF-02, CTF-03, CTF-04, COOP-01, COOP-02, COOP-03, COOP-04, MATCH-05
**Success Criteria** (what must be TRUE):
  1. In CTF, flying through the enemy flag picks it up. Bringing it home while your own flag is home scores. A match ends at 3 captures or 10 minutes, and a stalemate where both flags are taken gets broken.
  2. Shooting down a carrier drops the flag. It falls, another pilot can catch it mid-air, and it returns home after 30 s untouched. Bots go for the enemy flag, guard home and chase enemy carriers, so one human with bots on both teams gets a full match.
  3. A co-op run is 5–8 waves of server bots with a short breather between waves, and it gets harder with more players. Respawns come from a shared team pool, and the run is lost when the pool is empty. The run finishes with a Freaky boss wave and ends with a grade.
  4. A rotation room cycles TDM → CTF → co-op. Players keep their slot, team and stats across each switch.

**Plans**: 11/11 plans executed

Plans:
**Wave 1**
- [x] 04-01-PLAN.md — CTF tracer: protocol v13, `MODES.ctf`, arena data (`src/net/arena.js`), the flag state machine (`server/sim/flags.mjs`), captures as the score, team flags and the carried flag on every client

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 04-02-PLAN.md — Flag lifecycle: parachute drop, mid-air catch, own-team return, 30 s home, outside-the-safe-area return; carrier ribbon and radar marker

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 04-03-PLAN.md — The arena and the stalemate: hard boundary death for humans and bots (one guarded brain hook), caution HUD and hologram wall, 60 s artillery on both carriers with a forced-DOWN backstop

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 04-04-PLAN.md — CTF bots: roles over the brain's hooks (ace hunts, 1/3 split, human role inference, escort, flag chase, score shift, stalemate), radio line ids; a lone human gets a full match (headless proof)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 04-05-PLAN.md — Co-op tracer: `MODES.coop` as the wave run, the shared curve (`src/net/coopRun.js`), the wave controller (`server/sim/waves.mjs`), WAVE messages, the won run with a grade, wave HUD; the quest plot leaves MP (D-18)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 04-06-PLAN.md — Pool, breather READY skip and casualties, lost run, mid-run spectate, medkits, ground objective with reinforcements, allied formation, `tests/wave-balance.mjs`

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 04-07-PLAN.md — Boss wave: pool kinds, host-run with a server-held record, defeat window, hit budget, handover at HP, no escape; `spawnBoss` hp / escape options (SP-neutral)

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 04-08-PLAN.md — Retry vote after a lost run, the career's best grade per run length (save format 1) and the Pilot-tab row, Create-room fields for CTF (captures) and co-op (waves, lone wolf, difficulty)

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 04-09-PLAN.md — Rotation on the server: `modeOf(room)` sweep, `src/net/rotation.js` and the `rot` string, step switching with `resetForMode`, team persistence and co-op merge, cycle table and winner, the default rotation room's expiry (D-38 by expiry, not an in-place reset)

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 04-10-PLAN.md — Rotation on the client: live MODE switching through `curMode()`, the Cycle tab and winner screen with the once-committed bonus, the block builder dialog (pad, touch, pointer drag)

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 04-11-PLAN.md — Docs (MULTIPLAYER.md v13 reference, game-modes.md, the two-tab checklist) and the phase's full quality gate

**UI hint**: yes
**Research flag**: How bots play the CTF objectives.
**Notes**: The Freaky boss in the last co-op wave stays host-run (a documented limit; server-run bosses are out of scope this milestone). Protocol moves to v13 in 04-01 (the co-op semantic change needs a reload of cached clients). Executors run one at a time on `master`; every plan but 10 and 11 touches `server/sim/` or `src/net/protocol.js` (opus routing per CLAUDE.md).

### Phase 5: Single-Player Campaign

**Goal**: A solo player can follow a three-chapter campaign of story missions from the first sortie to the last. Progress is saved, and every boss is a fair fight.
**Mode:** mvp
**Depends on**: Phase 3 (campaign progress and XP are stored in the profile save). Independent of Phase 4, so the two can run side by side.
**Requirements**: CAMP-01, CAMP-02, CAMP-03, CAMP-04, POL-04
**Success Criteria** (what must be TRUE):
  1. From the menu, a player starts Chapter 1, Mission 1. The story arrives as radio text, the mission has mixed objectives on a fixed map, and finishing it unlocks the next one. All 3 chapters of 3–4 missions play in order, and progress survives a reload.
  2. Each mission ends with a 1–3 star grade and can be retried. It has a mid-mission checkpoint to resume from, and after repeated failures it offers "Retry on Easy?".
  3. Against every boss, the bench player loses 30–70 % of their HP.
  4. Boss heads have tapered snouts, brow ridges and nostrils, and stay within the triangle budget.

**Plans**: TBD
**UI hint**: yes
**Branch**: `master` only.

### Phase 6: Controls and First-Run Polish

**Goal**: On a phone, a PC, a Steam Deck or with a Switch controller, the game feels right from the first minute. Controls suit the device in one tap, keys and pads can be tuned, settings just work, and the first flight starts fast.
**Mode:** mvp
**Depends on**: Phase 3 (presets and key bindings are stored in the profile save). Phase 2's public HTTPS host is not required: tilt and the iOS permission are tested over the LAN with the server's self-signed `--tls`. (Formerly listed Phase 2 as a dependency; dropped 2026-10-06.)  Touches only `master`, so it can run alongside Phases 4–5.
**Requirements**: MOB-01, MOB-02, MOB-03, PC-01, PAD-01, PAD-02, PAD-03, PAD-04, POL-01, POL-02, POL-03
**Success Criteria** (what must be TRUE):
  1. On a phone, the player picks Arcade stick, Tilt or Pro dual-wheel in one tap, then tunes sensitivity, dead zone, invert, and button size and opacity. The choice survives a reload, and a first-time player starts on a sensible default.
  2. On an iPhone, tapping Play asks for motion permission. On phones, the HUD stays clear of the notch and safe areas, a back-swipe doesn't drop the player out of a flight, portrait mode shows a rotate prompt, and Low Power Mode doesn't wreck the frame rate.
  3. On a PC, the player can rebind keyboard keys. Conflicts are flagged, bindings survive a reload, and a reset restores the defaults.
  4. With reduced motion on, drifting and swirling effects stop, and speed FOV, vignettes and boss alerts are checked against it. Time to first frame and to playable is measured and shorter than before. A one-time, dismissible first-flight hint shows the controls for the input in use.
  5. Every setting applies immediately, persists and has a sensible default. The settings dialog fits on a phone screen.
  6. On a Steam Deck the built-in controls fly and navigate menus with Deck button prompts; a Switch Pro Controller or Joy-Cons work with Nintendo labels; prompts and the first-flight hint follow the controller in use; gamepad sensitivity, dead zone and invert are tunable and saved.

**Plans**: 10/10 plans executed

Plans:
**Wave 1**
- [x] 06-01-PLAN.md — Controls in the career save (format 1) + the Arcade stick: pure control schema, live controls store, shaping helpers, phone tracer

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 06-02-PLAN.md — Every phone preset in one tap: chooser, Tilt / Pro dual-wheels / Hybrid, per-preset sliders, pause switch, motion permission from the tap

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 06-03-PLAN.md — Phone hardening: back-swipe pauses, history-neutral restarts, safe areas (viewport-fit=cover), rotate prompt on top, Low Power Mode

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 06-04-PLAN.md — PC key rebinding: action-named input, Settings → Controls → Keyboard, conflicts, reset; invert pitch = keyboard and mouse only

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 06-05-PLAN.md — Gamepads fly right: Arcade / Classic layouts, controller families (Steam Deck, Switch, Joy-Con), most recent pad, per-type tuning, D-pad camera / radar

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 06-06-PLAN.md — Menus by gamepad: Nintendo confirm, every dialog incl. the multiplayer room picker, prompts that follow the input, Button prompts setting

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 06-07-PLAN.md — The one-time first-flight hint for the input in use (keyboard, touch preset, controller glyphs)

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 06-08-PLAN.md — Reduced motion: Auto / On / Off; tubes and hearts hold still, speed FOV, vignettes and boss alerts calmed

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 06-09-PLAN.md — Settings audit: every setting live, saved and defaulted (table-driven probe); mouse-steering session override; the dialog fits a phone

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 06-10-PLAN.md — Faster first frame: startup bench (before / after), generated modulepreload list, README (Steam Deck, Switch, gyro via Steam Input), full phase gate

**UI hint**: yes
**Branch**: `master` only.
**Research flag**: iOS/Android motion APIs; preset tuning.
**Notes**: Choosing the default preset from tests on several real phones is v2 (CTRL-01). This phase sets a sensible default.

### Phase 7: Standalone App

**Goal**: The same game installs as a standalone app on a Steam Deck (and Windows), runs full-screen from Steam's Game Mode, plays single-player offline and multiplayer online, and a career moves between the browser and the app.
**Mode:** mvp
**Depends on**: Phase 6 (Steam Deck / controller support). Multiplayer uses whatever server is configured (Phase 2's Pi once live).
**Requirements**: APP-01, APP-02, APP-03, APP-04
**Success Criteria** (what must be TRUE):
  1. A Linux AppImage (and a Windows build) of the game starts full-screen with no browser; the web game itself still has no build step.
  2. With no network the app plays single-player; with a network it joins multiplayer on the configured server.
  3. On a Steam Deck the app is added as a non-Steam game and plays from Game Mode with Steam Input; install and update steps are documented.
  4. A career exported from the browser imports into the app and back.

**Plans**: TBD
**Branch**: `master` only.
**Research flag**: Electron (or equivalent) packaging for Linux/Steam Deck, offline asset bundling, Steam Input with non-Steam games.

## Progress

**Execution Order:**
Phases run in numeric order: 1 → 2 → 3 → 4 → 5 → 6. Phases 5 and 6 touch only `master`. They can start once Phase 3 is done (and Phase 2 for Phase 6), alongside Phase 4.

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Server-Run Bots in TDM | 10/10 | Complete    | 2026-10-03 |
| 2. Live on the Pi | 4/8 | In Progress|  |
| 3. Pilot Career and Match Loop | 11/11 | Complete    | 2026-10-06 |
| 4. Capture the Flag, Co-op Waves and Rotation | 11/11 | In Progress | - |
| 5. Single-Player Campaign | 0/TBD | Not started | - |
| 6. Controls and First-Run Polish | 10/10 | In Progress|  |
| 7. Standalone App | 0/TBD | Not started | - |

### Phase 8: Bedroom CTF Map

**Goal:** The bedroom arena exists as shared data and plays capture the flag headlessly: a solid-volume collision engine and the authored room (furniture with flyable gaps, hard and soft surfaces, a turning ceiling fan), an authored server world, bots that fly marked routes through the passages, and a Map rule on CTF rooms. Proven by headless tests, with no rendering. First of three parts (8, 8.1, 8.2; split agreed with the owner on 2026-10-11). The map as a whole: An objective-mode CTF arena that replaces the islands with a teenager's bedroom in the Airfix Dogfighter style: the planes read as realistic toy planes. Room about 2.5 m × 5 m: a bed (~2 m along the narrow wall) with bedding and a window above it, the door beside the bed, a desk opposite with an RGB PC under it, a Razer mouse and an RGB keyboard with a radial lighting program, a giant office chair, a chandelier with a ceiling fan and hanging trinkets, rock-band posters on the walls (some with folded corners), random toys on the floor. Obstacles and narrow acrobatic passages the planes must fly through for power plays and tricks; one balanced map is enough for tests. Builds on Phase 4's rule that flags, bounds and bot routes come from map data (owner, 2026-10-10).
**Requirements**: TBD
**Depends on:** Phase 4 (arena data, D-06). Formerly listed Phase 7; the owner started this phase ahead of it on 2026-10-11.
**Plans:** 7/7 plans executed

Plans:
**Wave 1**
- [x] 08-01-PLAN.md — Tracer: solid-volume engine (src/sim/solids.js), authored greybox data (src/sim/bedroom.js), ARENAS.bedroom, createAuthoredWorld, a bot dies on hard furniture in roomSim; tests/solids.mjs in test:sim

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 08-02-PLAN.md — Bots and bot weapons play by the solids: optional world.volume hooks in ace.js / aceMissile.js (aceTrace exact), avoid / blocked / soft bounce in roomSim, bullets, missiles and ghosts stop on furniture

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 08-03-PLAN.md — Bot navigation spike: routes through the under-bed and under-desk passages, fan gate with a hold, passage exits, hunt / defend loops, reachability flood fill, ctf-balance --map bedroom

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 08-04-PLAN.md — The flag plays by the room: landing spots with approach chains (flags.mjs), behaviour checks for routes / passages / fan / exits / loops, the bedroomCaptureRate gate and the 128-seed fairness report

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 08-05-PLAN.md — The Map rule and protocol 14: MODES.ctf.maps, cleanRules map, LOBBY_RULES (ctf lobby = bedroom), rot ctf field, arenaFor(modeRow, rules), arenaWire + arenaHash, keepOutSites for authored arenas

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 08-06-PLAN.md — The server plays the bedroom: arenaOf / worldOf, authored world per room and per rotation step with no World Manifest, pose re-check against hard solids and the room's ceiling, WELCOME / MODE descriptor, mp-server checks, MULTIPLAYER.md v14

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 08-07-PLAN.md — Phase gate: sim-bench --map bedroom, every suite on the finished tree (lint, check, test:sim, test:mp, islands md5, bedroom 128-seed report, aceTrace, browser suites), numbers for 8.1

### Phase 08.1: Bedroom in the Browser (Greybox) (INSERTED)

**Goal:** A player can create a CTF room on the Bedroom map and play it in the browser as a greybox: the page swaps between the islands and the bedroom without a reload (also at a rotation step), the player's plane, bullets, missiles, bombs and missile lock collide with the furniture, the HUD and minimap fit the room, Create-room and the rotation builder offer the Map choice, and a debug URL opens the empty room.
**Requirements**: TBD
**Depends on:** Phase 8
**Plans:** 10/10 plans executed

Plans:
**Wave 1**
- [x] 08.1-01-PLAN.md — Tracer (opus): `?bedroom` opens the greybox room with the islands parked and the plane crashing on furniture — solidWorld seam, planeContact shape, flight crash branch, enterRoom with the park, greybox meshes, bedroomFlythrough probe; then edge lines and the turning blades with Node checks for the human shape, the NaN guard and the fan convention

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 08.1-02-PLAN.md — leaveRoom with the ordered unpark and the leak list (civilian colliders, pooled lights, water, sky / fog held, the heightAt override), the park keeping exactly what it detaches (a hoop spawned after the world was built is not drawn in the room, a flown marker does not come back), room-aware spawn and HUD warnings, the roomHold cleared on respawn; the probe's heightAt, leak, round-trip and warning assertions

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 08.1-03-PLAN.md — Soft contact (push, slow, HP cost), camera boom and line of sight as pure src/sim helpers with Node checks incl. every D-05 gap (opus); WR-06 fan clock derived at use; wired into flight.js and camera.js; bedroomCollides probe

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 08.1-04-PLAN.md — Player weapons meet the room: bullets stop, bombs / missiles burst, napalm patches on tops only, lock needs line of sight; bedroomShots probe

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 08.1-05-PLAN.md — The multiplayer swap (opus): syncWorld on WELCOME / MODE with the hash check and the hold, ctf.js arena-aware (no wall, poles on the surfaces, an arena's flags only in its own world — taken apart on MODE or on a WELCOME after a reconnect, the islands' kept through TDM / co-op steps); tests/bedroom-browser.mjs (plain room, no CORRECT, an out-of-date page by a rewritten WELCOME, rotation swap in and out, reconnect into another step)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 08.1-08-PLAN.md — The minimap's floor plan (split out of plan 05 in the third plan revision; runs between 05 and 06): bakeFloorPlan from the room's primitives, setMinimapLayer in enterRoom / leaveRoom, no islands relief or landmarks in the room; bedroomMinimapPlan probe on the `?bedroom` page

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 08.1-06-PLAN.md — Create-room Map field and the builder's per-step map (index on the wire), room list line, RULE_KEYS, the moved ctfCreateRoomLabel expectation, pad and touch checks, docs

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 08.1-07-PLAN.md — Phase gate: every suite on the finished tree, numbers for 8.2, the HOLD resolved in writing, deferred-items.md

**Gap closure** *(from 08.1-VERIFICATION.md; run with /gsd-execute-phase 08.1 --gaps-only)*
- [x] 08.1-09-PLAN.md — The room hold honoured leaving the bedroom as well as entering it (opus; WR-01): the hold asked first in flight.js, guards in collision.js, civilians.js and fences.js, the contract in solidWorld.js and MULTIPLAYER.md; bedroomLeaveHold on a page that can crash, bedroomEnterHold and bedroomHoldReaders probes
- [x] 08.1-10-PLAN.md — The islands' wall asks the hold too (opus; WR-04 narrowed): roomHold() guard in ctf.js updateArena, bedroomLeaveHoldWall on a page that can crash (bedroom → islands-CTF step, a pose past the wall, with its control), dataInsideIslandsSafe Node check, the hold's contract in solidWorld.js and MULTIPLAYER.md rewritten as lists of what is held and what is not

### Phase 08.2: Bedroom Looks and Effects (INSERTED)

**Goal:** The greybox becomes the teenager's bedroom: furniture, bedding, posters with folded corners, chandelier and trinkets, floor toys, invented look-alike brands, fixed dusk lighting, an RGB ripple on the keyboard with a slow colour cycle on the mouse and PC, a toy-plastic finish on the planes, toy-flavoured wreck debris and fading scorch marks, within a phone's rendering budget.
**Requirements**: TBD
**Depends on:** Phase 08.1
**Plans:** 0 plans

Plans:
- [ ] TBD (run /gsd-plan-phase 08.2 to break down)

## Backlog

### Phase 999.1: Objective XP and medals for CTF and co-op (BACKLOG)

**Goal:** XP values and possible medals for captures, flag returns, carrier kills, waves cleared and run grades (Phase 3 kept medals combat-only; the owner decides whether objective medals join).
**Requirements:** TBD
**Plans:** 0 plans

Plans:
- [ ] TBD (promote with /gsd-review-backlog when ready)

### Phase 999.2: Carrier HUD and flag-state indicators (BACKLOG)

**Goal:** What the flag carrier sees (flag icon, home-flag status, artillery warning) and how both flags' states show on HUD, radar and scoreboard in CTF.
**Requirements:** TBD
**Plans:** 0 plans

Plans:
- [ ] TBD (promote with /gsd-review-backlog when ready)

### Phase 999.3: Phone ergonomics in the tight CTF arena (BACKLOG)

**Goal:** Touch presets, boundary warnings and the hologram wall on phone screens in the small CTF arena; check overlap with the weapon row and the first-flight hint.
**Requirements:** TBD
**Plans:** 0 plans

Plans:
- [ ] TBD (promote with /gsd-review-backlog when ready)

### Phase 999.4: Language of bot radio lines (BACKLOG)

**Goal:** Whether bot radio callouts (nemesis, CTF flag events, co-op wave announcements) are English only or localised, starting with Polish; where the strings live.
**Requirements:** TBD
**Plans:** 0 plans

Plans:
- [ ] TBD (promote with /gsd-review-backlog when ready)

### Phase 999.5: Endless escalation after the co-op boss (BACKLOG)

**Goal:** A survival tail after the boss wave: difficulty keeps rising and enemies keep coming until the team is overwhelmed, as a future top-score mechanic. Owner wants a reasonably progressive curve (about x^2 on HP/attack); survival modes usually use geometric growth with a small ratio (e.g. x1.15 per wave). Needs a leaderboard store (browser-only persistence today).
**Requirements:** TBD
**Plans:** 0 plans

Plans:
- [ ] TBD (promote with /gsd-review-backlog when ready)
