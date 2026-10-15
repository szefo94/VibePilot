---
last_mapped_commit: f79825d8e3955f7f65cf46ddf0dcbf1322953c1d
last_mapped_at: 2026-10-02
---
# Codebase Structure

**Analysis Date:** 2026-10-02

## Directory Layout

```
C:/Programowanie/VibePilot/
├── index.html                    # Entry point HTML: loads main.js, styles, fonts
├── style.css                     # Global styles (UI, overlays, menus)
├── three.module.min.js           # Vendored Three.js r164 (no build step)
│
├── src/                          # Client-side game code (browser)
│   ├── main.js                   # Entry point: initialization, per-frame loop orchestration
│   ├── state.js                  # Global mutable state (player stats, ammo, timers)
│   ├── config.js                 # Game constants (speed, HP, cooldowns, world bounds)
│   ├── input.js                  # Keyboard, gamepad, mouse polling
│   ├── ai.js                     # Enemy AI decision-making and pathfinding
│   ├── audio.js                  # Sound effects (engine, effects)
│   │
│   ├── core/                     # Core systems (Three.js, scene, settings)
│   │   ├── three.js              # THREE global export (must be first import)
│   │   ├── scene.js              # WebGL check, Three.js scene, camera, renderer, lights
│   │   ├── settings.js           # User settings (volume, controls, difficulty)
│   │   ├── storage.js            # LocalStorage persistence
│   │   ├── scratch.js            # Reusable scratch vectors/quaternions (memory optimization)
│   │   ├── meshkit.js            # Procedural mesh builders (planes, bases, debris)
│   │   └── utils.js              # Utility functions (vector math, clamps)
│   │
│   ├── player/                   # Player control and plane representation
│   │   ├── plane.js              # Player aircraft model, parts, hit detection
│   │   ├── flight.js             # Flight physics: throttle, rotation, steering
│   │   ├── camera.js             # Chase/orbit camera tracking player
│   │   └── wingTrails.js         # Wing trail particle effect
│   │
│   ├── game/                     # Game logic (simulation, rules, progression)
│   │   ├── simulation.js         # Bounded sub-step physics integration loop
│   │   ├── rules.js              # Game rules (enemies, bosses, respawn, intercept waves)
│   │   ├── progression.js        # Leveling, XP, high score tracking
│   │   ├── quests.js             # Quest data and progression (Freaky mode)
│   │   ├── questData.js          # Quest definitions and objectives
│   │   ├── mission.js            # Per-frame mission objectives and flight warnings
│   │   ├── gameOver.js           # End-of-game debrief, stats graphing
│   │   ├── respawn.js            # Respawn logic (single-player and multiplayer)
│   │   ├── session.js            # Game session (start menu, pause, settings)
│   │   ├── safeSpawn.js          # Spawn location validation
│   │   ├── hooks.js              # Event hook system for extensibility
│   │   └── contract.js           # Base defense contracts (mission objectives)
│   │
│   ├── combat/                   # Weapons, projectiles, collision
│   │   ├── weapons.js            # Firing guns, missiles, bombs, napalm
│   │   ├── projectiles.js        # Projectile lifecycle, homing, gravity
│   │   ├── collision.js          # Spatial grid, hit detection, damage application
│   │   ├── hits.js               # Hit processing, notifications, XP awards
│   │   ├── damage.js             # Damage calculations, modifiers
│   │   ├── enemyBullets.js       # Enemy fire (tracking, rendering)
│   │   ├── hitShapes.js          # Hit detection shapes (spheres, boxes)
│   │   ├── partBoxes.js          # Plane part hit box definitions
│   │   ├── spatialGrid.js        # 3D grid for fast collision queries
│   │   └── resources.js          # Shared combat resources (pools, effects)
│   │
│   ├── entities/                 # Game objects (bases, aircraft, bosses, civilians)
│   │   ├── registry.js           # Global registries (_allPlanes, _allBases, etc.)
│   │   ├── models.js             # Enemy aircraft models and variants
│   │   ├── bases.js              # Base structures and defenses
│   │   ├── airUnits.js           # Air spawn (fighter wings, interceptors)
│   │   ├── groundUnits.js        # Ground units (tanks, jeeps)
│   │   ├── bosses.js             # Boss AI and progression (Freaky mode)
│   │   ├── bossModels.js         # Boss mesh definitions
│   │   ├── minions.js            # Minion spawning (Freaky mode summons)
│   │   ├── mythModels.js         # Mythical creature mesh builders (bosses)
│   │   ├── civilians.js          # Civilian aircraft and damage tracking
│   │   ├── obstacle.js           # Static obstacles (mountains, trees implied by terrain)
│   │   ├── rival.js              # Ace Hunt mode — rival AI tracking
│   │   ├── collectibles.js       # Loot drops (hearts, ammo)
│   │   ├── tubes.js              # Warp tunnels / special zones
│   │   ├── fences.js             # Base perimeter fences and searchlights
│   │   ├── names.js              # Procedurally generated unit names
│   │   └── contract.js           # Shared contract/objective data
│   │
│   ├── world/                    # World generation and environment
│   │   ├── populate.js           # Spawn all units and bases at start
│   │   ├── terrain.js            # Terrain heightmap, boundaries
│   │   ├── sky.js                # Day/night lighting, fog, ambient colors
│   │   └── environment.js        # (if needed) Procedural world generation helpers
│   │
│   ├── effects/                  # Particle systems and visual feedback
│   │   ├── effects.js            # Main effects update loop
│   │   ├── fire.js               # Fire particle burn effect
│   │   ├── debug.js              # Debug boxes and hitbox visualization
│   │   ├── colorMode.js          # Day/night color transitions
│   │   ├── lightBudget.js        # Dynamic light management
│   │   ├── projectileModels.js   # Projectile mesh builders
│   │   └── [effect-specific].js  # Debris, explosions, trails
│   │
│   ├── ui/                       # User interface (HUD, menus, displays)
│   │   ├── dom.js                # DOM element references and management
│   │   ├── hud.js                # Main HUD: HP, score, ammo, targeting
│   │   ├── debrief.js            # Game-over stat tracking and graphs
│   │   ├── splash.js             # Splash screen and logo animation
│   │   ├── minimap.js            # Radar sweep, terrain map, blips
│   │   ├── reticle.js            # Aiming reticle and crosshair
│   │   ├── leadMarker.js         # Lead indicator for missile targeting
│   │   ├── threatTone.js         # Audio warning for incoming threats
│   │   ├── threats.js            # Flight warnings (altitude, speed)
│   │   ├── motionIndicator.js    # G-force and motion visualization
│   │   ├── comboHud.js           # Kill streak and combo display
│   │   ├── bossHud.js            # Boss health bar and status
│   │   ├── questHud.js           # Quest objective panel
│   │   ├── rivalHud.js           # Ace Hunt rival status (mp)
│   │   ├── notifications.js      # Popup notifications (kills, events)
│   │   ├── mapPicker.js          # Start menu map selection
│   │   ├── terrainMap.js         # Terrain visualization helper
│   │   ├── labels.js             # Unit name labels (disabled in perf mode)
│   │   └── touch.js              # Touch input handling (mobile)
│   │
│   ├── net/                      # Networking (multiplayer)
│   │   ├── protocol.js           # Wire protocol definitions (no browser deps)
│   │   └── net.js                # WebSocket connection and STATE/SNAP handling
│   │
│   ├── mp/                       # Multiplayer specific (requires ?mp)
│   │   ├── index.js              # Multiplayer entry point (hooks setup)
│   │   ├── bots.js               # Bot AI (host-side), team filling
│   │   ├── coop.js               # Co-op damage sync (host mirrors damage)
│   │   ├── match.js              # Team deathmatch scoring and match limits
│   │   ├── flag.js               # Flag object (TDM middle objective)
│   │   ├── plot.js               # Freaky mode quest host authority
│   │   ├── rooms.js              # Room picker UI
│   │   ├── lobby.js              # Pre-match lobby and settings
│   │   ├── callsigns.js          # Pilot name generation and storage
│   │   ├── remotePlanes.js       # Draw remote players' aircraft
│   │   ├── remoteFx.js           # Draw remote weapon fire
│   │   ├── scoreboard.js         # Tab overlay (team/player stats)
│   │   └── mp.css                # Multiplayer-specific styles
│   │
│   ├── debug/                    # Development and profiling
│   │   ├── perf.js               # Frame timing and per-system costs
│   │   ├── params.js             # Debug parameter parsing (?disable=, etc.)
│   │   └── seed-random.js        # Deterministic random for profiling
│   │
│   └── styles/                   # (if needed) Component-specific CSS imports
│       └── [component].css
│
├── server/                       # Node.js multiplayer server
│   ├── server.mjs                # Main server: HTTP, WebSocket, room management
│   ├── cert.mjs                  # Self-signed certificate generation (HTTPS)
│   ├── dashboard.mjs             # Interactive terminal dashboard (optional)
│   ├── geo.mjs                   # IP geolocation lookup (optional)
│   ├── memwatch.mjs              # Memory usage monitor (optional)
│   └── deploy/                   # Deployment configuration
│       ├── (cloud provider specific files)
│       └── README.md
│
├── tests/                        # Test scripts (Node.js only; no browser test runner)
│   ├── browser-probes.mjs        # Browser automation tests (Playwright)
│   ├── mp-server.mjs             # Server tests (WebSocket protocol)
│   ├── mp-browser.mjs            # Multiplayer browser tests
│   ├── perf-bench.mjs            # Performance benchmarks
│   └── boss-balance.mjs          # Boss difficulty balancing
│
├── scripts/                      # Build and utility scripts
│   ├── serve.mjs                 # HTTP server (npm run serve)
│   ├── check.mjs                 # Code validation
│   └── (other build scripts)
│
├── docs/                         # Documentation
│   ├── design/                   # Design docs (ideas, architecture notes)
│   ├── multiplayer/              # Multiplayer documentation
│   └── README.md                 # Project overview
│
├── .claude/                      # Claude Code project config
│   └── settings.json             # Development environment settings
│
├── .planning/                    # GSD planning documents
│   └── codebase/                 # This directory
│       ├── ARCHITECTURE.md       # System architecture and layers
│       ├── STRUCTURE.md          # Directory layout and naming
│       ├── CONVENTIONS.md        # Coding style and patterns (if generated)
│       └── TESTING.md            # Test patterns and setup (if generated)
│
├── package.json                  # npm scripts, dependencies
├── package-lock.json             # Locked dependency versions
├── eslint.config.js              # Linting configuration
├── .gitignore                    # Git ignore rules
├── README.md                     # Project documentation
├── MULTIPLAYER.md                # Multiplayer feature documentation
└── CHANGES.md                    # Changelog
```

## Directory Purposes

**`src/`:**
- Purpose: All client-side game code (runs in browser)
- Contains: JavaScript ES modules (no build step)
- Key files: `main.js` (entry), `state.js` (global state), `config.js` (constants)

**`src/core/`:**
- Purpose: Foundational systems (Three.js, rendering, settings, storage)
- Contains: Scene setup, camera, lights, user settings, utility functions
- Key files: `scene.js` (renderer), `settings.js` (game options), `scratch.js` (reusable memory)

**`src/player/`:**
- Purpose: Player aircraft control and representation
- Contains: Plane model, flight physics, camera tracking
- Key files: `plane.js` (aircraft mesh), `flight.js` (physics update)

**`src/game/`:**
- Purpose: Game logic and rules
- Contains: Simulation loop, progression, quests, bosses, respawn
- Key files: `simulation.js` (frame sub-steps), `rules.js` (game modes), `progression.js` (leveling)

**`src/combat/`:**
- Purpose: Weapons, projectiles, collision detection
- Contains: Firing, hit detection, damage, spatial grid
- Key files: `weapons.js` (firing), `projectiles.js` (movement), `collision.js` (hit detection)

**`src/entities/`:**
- Purpose: Game objects (bases, aircraft, bosses, civilians)
- Contains: Unit spawning, models, AI, registries
- Key files: `registry.js` (all units), `bases.js` (structures), `airUnits.js` (enemies)

**`src/world/`:**
- Purpose: World generation and environment
- Contains: Terrain, sky, unit population
- Key files: `populate.js` (spawn all units), `terrain.js` (heightmap), `sky.js` (lighting)

**`src/effects/`:**
- Purpose: Particle systems and visual feedback
- Contains: Fire, debris, light management
- Key files: `effects.js` (main loop), `fire.js` (burning), `lightBudget.js` (dynamic lights)

**`src/ui/`:**
- Purpose: HUD, menus, displays
- Contains: DOM elements, canvas drawings, overlays
- Key files: `hud.js` (main display), `dom.js` (element refs), `splash.js` (splash screen)

**`src/net/`:**
- Purpose: Networking protocol and connection (multiplayer)
- Contains: Message types, wire format, WebSocket handling
- Key files: `protocol.js` (no deps, shared with server), `net.js` (connection)

**`src/mp/`:**
- Purpose: Multiplayer-specific logic (only loaded with `?mp`)
- Contains: Bots, PvP, coop sync, scoreboard, room management
- Key files: `index.js` (entry, hooks), `bots.js` (bot AI), `remotePlanes.js` (draw peers)

**`src/debug/`:**
- Purpose: Development tools and profiling
- Contains: Performance monitoring, debug parameters, deterministic random
- Key files: `perf.js` (frame timings), `params.js` (debug flags)

**`server/`:**
- Purpose: Node.js multiplayer server
- Contains: HTTP/WebSocket handling, room management, state authority
- Key files: `server.mjs` (main), `protocol.js` (shared with client)

**`tests/`:**
- Purpose: Test scripts and benchmarks
- Contains: Browser automation (Playwright), server tests, performance benchmarks
- Key files: `browser-probes.mjs` (gameplay tests), `mp-server.mjs` (protocol tests)

## Key File Locations

**Entry Points:**
- `index.html`: HTML container; loads `src/main.js` as ES module
- `src/main.js`: Game initialization and per-frame loop
- `server/server.mjs`: Multiplayer server (Node.js)
- `src/mp/index.js`: Multiplayer conditional entry (optional, if `?mp`)

**Configuration:**
- `src/config.js`: Game constants (speed, HP, cooldowns, world bounds)
- `src/core/settings.js`: User settings (volume, controls, difficulty)
- `eslint.config.js`: Linting rules
- `package.json`: npm scripts and dependencies

**Core Logic:**
- `src/state.js`: Global mutable state (player stats, ammo, timers)
- `src/game/simulation.js`: Physics integration loop
- `src/player/flight.js`: Flight physics update
- `src/combat/collision.js`: Collision detection and damage

**Game Rules:**
- `src/game/rules.js`: Game modes, difficulty modifiers
- `src/game/progression.js`: Leveling, XP tracking
- `src/game/quests.js`: Quest objectives and Freaky mode
- `src/entities/bosses.js`: Boss AI and progression

**Rendering:**
- `src/core/scene.js`: Three.js scene, camera, renderer
- `src/ui/hud.js`: Main HUD display
- `src/effects/effects.js`: Particle systems update
- `src/world/sky.js`: Day/night lighting, fog

**Networking (Multiplayer):**
- `src/net/protocol.js`: Wire protocol (no browser deps; shared with server)
- `src/net/net.js`: WebSocket connection
- `src/mp/index.js`: Multiplayer hooks
- `server/server.mjs`: Server logic

**Testing:**
- `tests/browser-probes.mjs`: Browser automation tests
- `tests/mp-server.mjs`: Server protocol tests
- `tests/perf-bench.mjs`: Performance benchmarks

## Naming Conventions

**Files:**
- Kebab-case for file names: `enemy-bullets.js`, `remote-planes.js` (though currently mixed; prefer kebab)
- PascalCase for class/type names if defined: `class Weapon { }`, `export const RULES = { }`
- camelCase for function and variable names
- UPPERCASE_SNAKE_CASE for constants: `MAX_SPEED`, `PLAYER_BASE_HP`

**Directories:**
- Lowercase, singular or plural as appropriate: `src/player/`, `src/entities/`, `src/effects/`
- Group by functionality, not by layer (e.g., `combat/` not `helpers/`)

**DOM Elements:**
- Kebab-case IDs: `id="player-stats"`, `id="hp-display"`
- Classes: Kebab-case: `class="ui-overlay"`, `class="cpanel-row"`

**Game Objects:**
- Unit registry names: Prefixed with type: `'g<i>'` (ground), `'a<i>'` (air), `'p<i>'` (player/peer multiplayer)

**Exports:**
- Named exports preferred; no default exports in core modules
- Group related functions: `export const { onHook, runHooks } = { ... }`

## Where to Add New Code

**New Feature (e.g., new weapon type):**
- Primary code: `src/combat/weapons.js` (firing logic)
- Projectile logic: `src/combat/projectiles.js` (if needed)
- Effects: `src/effects/effects.js` or new file `src/effects/[weapon]-effect.js`
- HUD display: Update `src/ui/hud.js` if adding UI
- Tests: `tests/browser-probes.mjs` (gameplay probes)
- Multiplayer sync: If needed, add to `src/mp/index.js` hook

**New Enemy Type:**
- Model: `src/entities/models.js` or `src/entities/[type]Models.js`
- Spawning: `src/entities/airUnits.js` (air) or `src/entities/groundUnits.js` (ground)
- AI behavior: `src/ai.js` (add targeting/pathfinding logic)
- Registry: Already handled by `src/entities/registry.js`
- Multiplayer: If bots need AI, add to `src/mp/bots.js`

**New Component/Module:**
- Implementation: Create in appropriate subdirectory (e.g., `src/game/`, `src/ui/`)
- Naming: Use descriptive camelCase: `src/game/newFeature.js`
- Entry point: If optional, register via `src/game/hooks.js`
- Imports: Use relative paths; start with core: `import './core/three.js'` first

**Utilities:**
- Shared helpers: `src/core/utils.js`
- Math helpers: Embed in respective modules (flight.js, collision.js) or add to `utils.js`
- DOM helpers: `src/ui/dom.js`

**Styling:**
- Global: `style.css`
- Multiplayer-specific: `src/mp/mp.css`
- Component-specific: Embed in same file or link from HTML

**Tests:**
- Browser integration tests: `tests/browser-probes.mjs` (uses Playwright)
- Server tests: `tests/mp-server.mjs` (WebSocket protocol)
- Benchmarks: `tests/perf-bench.mjs`
- No Jest/Vitest; tests are standalone Node.js scripts

**Multiplayer Additions:**
- Rooms/Lobby: `src/mp/rooms.js`, `src/mp/lobby.js`
- Bots: `src/mp/bots.js`
- PvP logic: `src/mp/index.js` (HIT, DOWN handling)
- Scoring: `src/mp/match.js` (TDM), `src/game/progression.js` (XP)
- UI: `src/mp/scoreboard.js` (Tab key), or update `src/ui/hud.js` for HUD changes

## Special Directories

**`.planning/codebase/`:**
- Purpose: GSD codebase mapping documents
- Generated: Yes (by gsd-map-codebase)
- Committed: Yes
- Contains: ARCHITECTURE.md, STRUCTURE.md, CONVENTIONS.md, TESTING.md

**`server/deploy/`:**
- Purpose: Cloud deployment configuration
- Generated: No (manual setup)
- Committed: Yes
- Contains: Docker, cloud provider configs (if applicable)

**`docs/`:**
- Purpose: Project documentation
- Generated: No (manual)
- Committed: Yes
- Contains: Design notes, multiplayer design, architecture sketches

**`node_modules/`:**
- Purpose: npm dependencies
- Generated: Yes (npm install)
- Committed: No (.gitignore)
- Contains: Three.js (vendored separately), ws, selfsigned, eslint, playwright-core

**`.git/`:**
- Purpose: Git repository metadata
- Generated: Yes (git init)
- Committed: No
- Contains: Commit history, branches

---

*Structure analysis: 2026-10-02*
