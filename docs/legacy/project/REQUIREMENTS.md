# Requirements: VibePilot

**Defined:** 2026-10-02
**Core Value:** A player — alone or with others, on PC or phone — always has a full, satisfying match or mission to play, and a reason to come back for the next one.

## v1 Requirements

Requirements for this milestone. Each maps to exactly one roadmap phase.

### Shared Sim Core

- [x] **SIM-01**: The ace brain, ace missile, combat rules, terrain height field and per-room random generator live in `src/sim/` with no DOM, WebGL, audio, settings or shared-registry imports; an ESLint rule fails on any browser-only import there
- [x] **SIM-02**: A Node test imports `src/sim/` without DOM shims and steps an ace through a dogfight
- [x] **SIM-03**: Single-player Ace Hunt plays the same after the extraction (same-seed regression check passes; all existing suites pass)

### Server Bots

- [x] **BOT-01**: In TDM, bots are simulated by the server; a room keeps its bots when the host (or any player) leaves
- [x] **BOT-02**: Player hits on bots are checked by the server (damage caps, no friendly fire, against a short history of bot positions); the server announces the bot's death and credits the kill
- [x] **BOT-03**: Bot hits on players are resolved by the server, and kill credit comes from the server's last-hit record
- [x] **BOT-04**: Bots behave the same on the server as in the browser (60 Hz fixed sub-steps; a parity test compares them)
- [x] **BOT-05**: Each team's bots have a skill spread (1 ace, 2 average, 2 weak) and are labelled as bots on name tags and the scoreboard
- [x] **BOT-06**: No more than a set number of bots chase the same human at once
- [x] **BOT-07**: Rooms with no human players pause their simulation
- [x] **BOT-08**: The server owns enemy-base unit HP, so all players see the same unit damage and bots farm units again
- [x] **BOT-09**: The server knows the room's terrain (World Manifest from the first client, verified by hash from every client); a mismatch is detected and reported
- [x] **BOT-10**: In TDM, a collision between enemy planes (ram, kamikaze or accident) gives each team +1 and each pilot one kill and one death; a death with no enemy credit (teammate collision, terrain or ground crash) gives the other team +1. Bot-vs-bot kills keep scoring as today

### Hosting

- [ ] **HOST-01**: The server runs on the Raspberry Pi 5 on Node 24 LTS under systemd, restarting on crash and boot
- [ ] **HOST-02**: Players connect over `wss://` through a Cloudflare named Tunnel on the owner's domain (valid certificate, no open router ports, home IP not published), from the HTTPS GitHub Pages site, with no certificate warnings
- [ ] **HOST-03**: The server caps connections per IP address
- [ ] **HOST-04**: The multiplayer client is served from GitHub Pages behind `?mp` and connects to the Pi, so single-player and multiplayer share one save (the multiplayer code reaches `master`)
- [x] **HOST-05**: The dev PC runs Node 24 and the browser suites run without the playwright-core workaround

### Capacity

- [ ] **CAP-01**: A swarm load-test tool drives many rooms of real WebSocket clients from another machine using the real protocol module
- [ ] **CAP-02**: A server bench mode reports event-loop utilisation, p99 tick time, CPU, memory and outgoing bandwidth per room, plus Pi temperature and throttling
- [ ] **CAP-03**: A 15-minute-plus run on the Pi documents the maximum rooms, players and bots it holds, and the bot and room caps are set from that data
- [ ] **CAP-04**: A table estimates rooms / players / bots for 2, 4, 8 and 16 GB VPS tiers, as the minimum of CPU, RAM and bandwidth limits, calibrated by a CPU micro-benchmark run on the PC, the Pi and a rented VPS

### Match Loop

- [x] **MATCH-01**: TDM runs warmup → live → results → next match automatically, and PvP runs a timed match with results; Co-op and Shared skies get their match flow with the Phase 4 modes
- [x] **MATCH-02**: A TDM match ends at 30 kills or 8 minutes, whichever comes first; a tie goes to sudden death
- [x] **MATCH-03**: The results screen shows itemised XP (a loss still pays), and the XP is added to the saved profile
- [x] **MATCH-04**: Players earn medals (8–12 types) during a match, shown on the results screen
- [x] **MATCH-05**: A rotation room cycles TDM → CTF → co-op; players keep their slot, team and stats across the switch
- [x] **MATCH-06**: The in-match level boost (HP, damage, ammo) is capped in TDM and CTF
- [x] **MATCH-07**: The room creator can set the match score limit and time limit (or no time limit); defaults are 30 kills / 8 minutes
- [x] **MATCH-08**: The room creator can set pilots per team (humans + bot fill) and the maximum number of human players, capped by the server's suggested maximum for its performance tier (from the capacity measurements)

### Capture the Flag

- [x] **CTF-01**: Each team has a server-owned flag; flying through the enemy flag picks it up, and bringing it home while your own flag is home scores
- [x] **CTF-02**: A CTF match ends at 3 captures or 10 minutes, with a rule that breaks the both-flags-taken stalemate
- [x] **CTF-03**: A carrier who is shot down drops the flag; it falls, can be caught mid-air, and returns home after 30 s untouched
- [x] **CTF-04**: Bots play the flag simply: some go for the enemy flag, some guard home, and all chase an enemy carrier

### Co-op vs Bots

- [x] **COOP-01**: A co-op run is 5–8 waves of server bots with a short breather between waves
- [x] **COOP-02**: The team shares a respawn pool; the run is lost when it is empty
- [x] **COOP-03**: Wave strength scales with the number of players, and the run ends with a grade
- [x] **COOP-04**: The last wave is a Freaky boss (still run by the host — a documented limit)

### Progression

- [x] **PROF-01**: Progress is stored in one versioned save with migrations, a backup copy and `navigator.storage.persist()`, and survives reloads
- [x] **PROF-02**: The player can export the save as a code and import it on another browser or device
- [x] **PROF-03**: A pilot rank grows from lifetime XP earned in single-player and multiplayer; a stats screen shows lifetime stats
- [x] **PROF-04**: Rank unlocks about 15–20 cosmetics (paints, decals, titles); the chosen cosmetic is visible to other players in multiplayer
- [x] **PROF-05**: The ace that shot the player down most often returns by name as a nemesis and is called out when it appears

### Campaign

- [ ] **CAMP-01**: Campaign missions are scripts run by the quest system on fixed map seeds, with mixed objective types
- [ ] **CAMP-02**: The campaign has 3 chapters of 3–4 missions joined by a placeholder radio-text story; finishing a mission unlocks the next, and progress is saved
- [ ] **CAMP-03**: Each mission gives a 3-star grade, can be retried, has a mid-mission checkpoint, and offers "Retry on Easy?" after repeated failures
- [ ] **CAMP-04**: Boss tuning (backlog P1.2b): the bench player loses 30–70 % HP against every boss

### Mobile Controls

- [x] **MOB-01**: The player can choose an Arcade stick, Tilt or Pro dual-wheel preset in one tap; the choice is saved, and a sensible default is set
- [x] **MOB-02**: Each preset has sliders for sensitivity, dead zone, invert, and button size and opacity
- [x] **MOB-03**: Phones are hardened: iOS motion permission asked from the Play tap, safe areas and notch respected, back-swipe guarded, landscape prompt, Low Power Mode frame rate handled

### PC Controls

- [x] **PC-01**: The player can rebind keyboard keys; bindings are saved, conflicts are flagged, and there is a reset to defaults

### Controllers

- [x] **PAD-01**: On a Steam Deck (browser or app), the built-in controls fly the plane with a sensible default mapping (sticks, triggers, bumpers, face buttons, D-pad), and on-screen prompts show Steam Deck button names
- [x] **PAD-02**: Nintendo Switch Pro Controller and Joy-Cons (on PC, Steam Deck or phone) are recognised, use a correct default mapping with Nintendo button labels (A/B and X/Y positions), and work in menus as well as in flight
- [x] **PAD-03**: Controller prompts and the first-flight hint show the glyphs of the controller in use (Xbox, PlayStation, Switch, Steam Deck)
- [x] **PAD-04**: Gamepad sensitivity, dead zone and invert sliders, saved per controller type (promoted from v2 CTRL-03)

### Standalone App

- [ ] **APP-01**: A desktop app package of the same game (Linux AppImage for Steam Deck, Windows build) starts full-screen without a browser; packaging is a separate step and the web game keeps no build step
- [ ] **APP-02**: The app plays single-player offline and multiplayer when online, connecting to the configured server like the browser client
- [ ] **APP-03**: On a Steam Deck the app can be added to Steam as a non-Steam game and played from Game Mode with Steam Input, with documented install and update steps
- [ ] **APP-04**: The app keeps its own career save in the same format, and a career moves between browser and app with the export/import code

### Polish

- [x] **POL-01**: With reduced motion on, drifting and swirling effects stop (tubes, hearts), and speed FOV, vignettes and boss alerts are checked (backlog P2.4)
- [x] **POL-02**: Time to first frame and to playable are measured and improved, and a one-time dismissible first-flight controls hint shows for the input in use (backlog P2.5)
- [x] **POL-03**: Every setting applies immediately, persists, has a sensible default, and the settings dialog fits on a phone (backlog P2.7)
- [ ] **POL-04**: Boss heads get tapered snouts, brow ridges and nostrils within the triangle budget (backlog P2.3)

## v2 Requirements

Deferred. Tracked but not in this roadmap.

### Controls

- **CTRL-01**: Default mobile preset picked from tests on several real iOS and Android phones
- **CTRL-02**: War Thunder-style point-and-fly mouse mode
- **CTRL-04**: Drag-to-place touch layout editor

### Modes

- **MODE-01**: CTF carrier handicap (no dive boost, guns only, shown on radar)
- **MODE-02**: Full CTF bot roles (attack, defend, escort, chase) with tuning
- **MODE-03**: Mode vote on the results screen
- **MODE-04**: Quick-chat / radio wheel
- **MODE-05**: More modes (Keep Away, Base Defence, FFA)
- **MODE-06**: Co-op campaign missions (mission scripts on the server)

### Content and Health

- **CONT-01**: Daily sortie
- **CONT-02**: Sidegrade airframes (3–5 planes with different handling)
- **CONT-03**: Sharing basics: title, description, preview image, favicon (backlog P2.6)
- **CONT-04**: Code health: file splits, docs sync, dead code, test gaps (backlog P3.1–P3.4)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Running on the Nintendo Switch console | Needs Nintendo's developer programme; Switch controllers on other devices are supported instead (PAD-02) |
| Accounts / cloud save | Browser storage plus export code is enough; revisit only if players report lost progress |
| Persistent stat-boosting levels | Unfair in MP, breaks boss tuning, trivially cheatable via localStorage |
| Silent rubber-banding of difficulty | Players notice and resent it; balance through bot make-up and explicit "Easy" offers instead |
| Portrait-mode HUD | Landscape only; the rotate prompt stays |
| Native app store builds | The game stays a web app |
| Server-run Freaky plot and bosses | Stays host-run this milestone; documented limit |
| Crafted campaign narrative | Placeholder story is enough for now |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| SIM-01 | Phase 1 | Complete |
| SIM-02 | Phase 1 | Complete |
| SIM-03 | Phase 1 | Complete |
| BOT-01 | Phase 1 | Complete |
| BOT-02 | Phase 1 | Complete |
| BOT-03 | Phase 1 | Complete |
| BOT-04 | Phase 1 | Complete |
| BOT-05 | Phase 1 | Complete |
| BOT-06 | Phase 1 | Complete |
| BOT-07 | Phase 1 | Complete |
| BOT-08 | Phase 1 | Complete |
| BOT-09 | Phase 1 | Complete |
| BOT-10 | Phase 1 | Complete |
| HOST-01 | Phase 2 | Pending |
| HOST-02 | Phase 2 | Pending |
| HOST-03 | Phase 2 | Pending |
| HOST-04 | Phase 2 | Pending |
| HOST-05 | Phase 1 | Complete |
| CAP-01 | Phase 2 | Pending |
| CAP-02 | Phase 2 | Pending |
| CAP-03 | Phase 2 | Pending |
| CAP-04 | Phase 2 | Pending |
| MATCH-01 | Phase 3 | Complete |
| MATCH-02 | Phase 3 | Complete |
| MATCH-03 | Phase 3 | Complete |
| MATCH-04 | Phase 3 | Complete |
| MATCH-05 | Phase 4 | Complete |
| MATCH-06 | Phase 3 | Complete |
| MATCH-07 | Phase 3 | Complete |
| MATCH-08 | Phase 3 | Complete |
| CTF-01 | Phase 4 | Complete |
| CTF-02 | Phase 4 | Complete |
| CTF-03 | Phase 4 | Complete |
| CTF-04 | Phase 4 | Complete |
| COOP-01 | Phase 4 | Complete |
| COOP-02 | Phase 4 | Complete |
| COOP-03 | Phase 4 | Complete |
| COOP-04 | Phase 4 | Complete |
| PROF-01 | Phase 3 | Complete |
| PROF-02 | Phase 3 | Complete |
| PROF-03 | Phase 3 | Complete |
| PROF-04 | Phase 3 | Complete |
| PROF-05 | Phase 3 | Complete |
| CAMP-01 | Phase 5 | Pending |
| CAMP-02 | Phase 5 | Pending |
| CAMP-03 | Phase 5 | Pending |
| CAMP-04 | Phase 5 | Pending |
| MOB-01 | Phase 6 | Complete |
| MOB-02 | Phase 6 | Complete |
| MOB-03 | Phase 6 | Complete |
| PC-01 | Phase 6 | Complete |
| PAD-01 | Phase 6 | Complete |
| PAD-02 | Phase 6 | Complete |
| PAD-03 | Phase 6 | Complete |
| PAD-04 | Phase 6 | Complete |
| APP-01 | Phase 7 | Pending |
| APP-02 | Phase 7 | Pending |
| APP-03 | Phase 7 | Pending |
| APP-04 | Phase 7 | Pending |
| POL-01 | Phase 6 | Complete |
| POL-02 | Phase 6 | Complete |
| POL-03 | Phase 6 | Complete |
| POL-04 | Phase 5 | Pending |

**Coverage:**
- v1 requirements: 63 total
- Mapped to phases: 63
- Unmapped: 0 ✓

**By phase:** Phase 1: 13 · Phase 2: 8 · Phase 3: 10 · Phase 4: 9 · Phase 5: 5 · Phase 6: 7

---
*Requirements defined: 2026-10-02*
*Last updated: 2026-10-06 after owner request (Steam Deck/Switch controls PAD-01..04, standalone app APP-01..04)*
