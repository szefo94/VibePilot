---
last_mapped_commit: f79825d8e3955f7f65cf46ddf0dcbf1322953c1d
last_mapped_at: 2026-10-02
---
<!-- refreshed: 2026-10-02 -->

# Architecture

**Analysis Date:** 2026-10-02

## System Overview

VibePilot is a browser-based 3D flight combat game with optional multiplayer. It uses vendored Three.js (r164) with no build step or frameworks, running native ES modules. The architecture separates client-side gameplay (browser) and optional server-side session management (Node.js).

```text
┌─────────────────────────────────────────────────────────────────┐
│                    Browser Client (Single-player)                │
│                      or with ?mp param (Multiplayer)             │
├──────────────────────────────────────────────────────────────────┤
│  UI Layer              Game Logic              Core Simulation    │
│  `src/ui/`            `src/game/`              `src/core/`        │
│  - HUD (hud.js)       - Simulation            - Three.js Scene   │
│  - Menus (splash.js)  - Rules (rules.js)     - Global State     │
│  - Minimap (minimap)  - Progression          - Settings         │
│  - Notifications      - Quests / Bosses      - Render/Camera    │
│  - Multiplayer UI     - Respawn/GameOver                         │
│  `src/mp/`                                                       │
│  - Scoreboard, Lobby                                             │
├──────────────────────────────────────────────────────────────────┤
│  Player Control       Combat           World Generation          │
│  `src/player/`        `src/combat/`    `src/world/`             │
│  - Flight Physics     - Collision      - Terrain                 │
│  - Camera             - Projectiles    - Sky (day/night)        │
│  - Wing Trails        - Weapons        - Populate Units         │
│                       - Hits & Damage                            │
├──────────────────────────────────────────────────────────────────┤
│  Entities             Effects          AI                        │
│  `src/entities/`      `src/effects/`   `src/ai.js`              │
│  - Planes (rival)     - Fire/Debris    - Enemy Targeting        │
│  - Bases/Ground Units - Light Budget   - Intercept Waves       │
│  - Bosses/Minions     - Projectile VFX                          │
│  - Civilians/Obstacles                                           │
├──────────────────────────────────────────────────────────────────┤
│  Networking (Multiplayer Only)    Debug & Utilities              │
│  `src/net/`                       `src/debug/`                  │
│  - WebSocket Protocol             - Performance Monitoring       │
│  - State Reconciliation           - Debug Params/Seed            │
│  `src/mp/`                        `src/config.js`               │
│  - Remote Planes, Effects                                        │
│  - Bots, Coop Sync, Match Logic                                  │
└──────────────────────────────────────────────────────────────────┘
         ↓ WebSocket (when ?mp enabled)
┌─────────────────────────────────────────────────────────────────┐
│              Node.js Server (Multiplayer Only)                   │
│                   `server/server.mjs`                            │
├──────────────────────────────────────────────────────────────────┤
│  HTTP/HTTPS Server   WebSocket Server       Room Manager        │
│  - Serves game files - Client messages     - Match state        │
│  - /rooms endpoint   - Broadcasts SNAPs    - Spawn management   │
│  - /health endpoint  - Validation          - Score tracking     │
└─────────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| **Scene/Renderer** | Three.js scene, camera, lights, output colorspace | `src/core/scene.js` |
| **Global State** | Mutable session data: player stats, flight rates, ammo, timers | `src/state.js` |
| **Main Loop** | Frame update orchestration, initialization, hooks invocation | `src/main.js` |
| **Simulation** | Bounded sub-step physics integration (60 fps capped) | `src/game/simulation.js` |
| **Flight Physics** | Throttle, rotation rates, mouse steering, altitude constraints | `src/player/flight.js` |
| **Player Plane** | 3D model, part boxes (hit detection), trails, aiming laser | `src/player/plane.js` |
| **Input** | Keyboard, gamepad, mouse polling; steering state | `src/input.js` |
| **AI** | Enemy decision-making, targeting, pathfinding, intercept spawning | `src/ai.js` |
| **Collision** | Spatial grid, hit detection, player damage application | `src/combat/collision.js` |
| **Projectiles** | Bullet, missile, bomb, napalm lifecycle and movement | `src/combat/projectiles.js` |
| **Weapons** | Gun, missile, bomb, napalm firing and cooldown | `src/combat/weapons.js` |
| **Entities** | Spawn, update, destruction of bases, units, bosses, civilians | `src/entities/registry.js` |
| **HUD** | Score, HP, level, XP, ammo, targeting displays, notifications | `src/ui/hud.js` |
| **Minimap/Radar** | Periodic terrain snapshot, radar sweep, unit blips | `src/ui/minimap.js` |
| **Effects** | Particle systems, fire, debris, light budget management | `src/effects/effects.js` |
| **Game Logic** | Rules, progression (leveling), quests, missions, bosses | `src/game/rules.js`, `src/game/progression.js`, `src/game/quests.js` |
| **Multiplayer** | Room management, PvP hits, bots, scoreboard, coop sync | `src/mp/index.js`, `src/mp/bots.js`, `src/mp/coop.js` |
| **Networking** | WebSocket connection, message protocol, state snapshots | `src/net/net.js`, `src/net/protocol.js` |
| **Server** | HTTP serving, WebSocket multiplayer rooms, spawn slots | `server/server.mjs` |

## Pattern Overview

**Overall:** Event-driven single-threaded game loop with hook-based extensibility. No frameworks. Vanilla ES modules.

**Key Characteristics:**
- **No build step:** Native ES modules, Three.js vendored (r164), served directly over HTTP
- **Deterministic physics:** Bounded sub-steps (max 1 frame per step) ensure consistent results at any framerate
- **Spatial locality:** Spatial grid (`src/combat/spatialGrid.js`) for collision checks
- **Global state mutation:** `src/state.js` holds mutable session state accessed throughout
- **Hook-based extensibility:** `src/game/hooks.js` allows systems to register callbacks without editing core loop
- **Server authority (multiplayer):** Server owns session, positions, scoring; clients report position and receive SNAP broadcasts

## Layers

**Presentation (UI & Effects):**
- Purpose: Render HUD, menus, notifications, visual feedback
- Location: `src/ui/`, `src/effects/`
- Contains: DOM manipulation, canvas drawing, sprite/particle updates
- Depends on: Core scene, state, entity registries
- Used by: Main loop (`src/main.js`) at frame end

**Game Logic:**
- Purpose: Rules, progression, quests, bosses, respawn, mission state
- Location: `src/game/`
- Contains: Rule evaluation, XP/level tracking, AI spawning, objectives
- Depends on: State, entities, hooks
- Used by: Simulation and hooks callbacks

**Simulation (Physics & Collision):**
- Purpose: Deterministic per-frame updates with bounded sub-steps
- Location: `src/game/simulation.js`, `src/player/flight.js`, `src/combat/collision.js`, `src/effects/effects.js`
- Contains: Physics integration, collision detection, projectile lifetime
- Depends on: State, scene objects, spatial grid
- Used by: Main loop, called before rendering

**World (Entities & Generation):**
- Purpose: Terrain, sky, unit spawning, static/dynamic objects
- Location: `src/world/`, `src/entities/`
- Contains: Terrain heightmap, sky lighting, unit models, registry
- Depends on: Scene, config
- Used by: Initialization and simulation

**Networking (Multiplayer):**
- Purpose: WebSocket communication, state sync, PvP validation
- Location: `src/net/`, `src/mp/`
- Contains: Message encoding/decoding, remote planes, bots, coop damage tracking
- Depends on: State, entities, hooks
- Used by: Main loop via hooks, or not (single-player mode)

**Core (Three.js, Config, State):**
- Purpose: Foundational objects and configuration
- Location: `src/core/`, `src/config.js`, `src/state.js`
- Contains: Scene, camera, renderer, settings storage, global constants
- Depends on: Three.js library, browser APIs
- Used by: Every other layer

## Data Flow

### Primary Request Path (Single-player game frame)

1. **Input polling** (`src/input.js:pollGamepad()`) — Keyboard, mouse, gamepad states into `_gpAxes`, `keys`, `state._mouseNDC`
2. **Physics update** (`src/player/flight.js:updatePhysics()`) — Throttle, rotation rates, steering cursor processing → `plane.position`, `plane.quaternion`, `state.speed`, rotation rates
3. **AI update** (`src/ai.js:updateAI()`) — Enemy decision-making, pathfinding, targeting
4. **Collision resolution** (`src/combat/collision.js:resolveCollisions()`) — Spatial grid queries, hit detection, damage application (if any)
5. **Projectile update** (`src/combat/projectiles.js:updateProjectiles()`) — Lifetime, movement, gravity, homing
6. **Effects update** (`src/effects/effects.js:updateEffects()`) — Particle systems, fire burn, debris physics
7. **Camera update** (`src/player/camera.js:updateCamera()`) — Chase/orbit camera position from player orientation
8. **Render** (`WebGLRenderer.render()`) — Three.js draws scene to canvas
9. **HUD/UI update** (`src/ui/hud.js:updateHUD()`) — Display HP, score, ammo, targeting info
10. **Hooks** (`src/game/hooks.js:runHooks('frame')`) — Optional systems (multiplayer, debug) process frame

### Multiplayer Frame (with ?mp)

- Steps 1–9 same as above
- **Step 10 extended:**
  - `updateNet()` (`src/net/net.js`) — Encode and send client STATE report, receive server SNAPs
  - `updateRemotePlanes()` (`src/mp/remotePlanes.js`) — Interpolate peer positions/rotations, draw remote aircraft
  - `updateRemoteFx()` (`src/mp/remoteFx.js`) — Draw peer weapon fire (missiles, flares, napalm explosions)
  - `updateCoop()` (`src/mp/coop.js`) — Sync enemy base damage (co-op only)
  - `updateBots()` (`src/mp/bots.js`) — Tick bot AI (host only), broadcast via SNAP
  - `updatePlot()` (`src/mp/plot.js`) — Sync Freaky mode boss state (host only)

### Mission/Quest Flow

1. Mission state checked each frame (`src/game/mission.js:updateMission()`)
2. Hooks fire when objectives change (`quest` event) or bosses spawn (`bossEvent`)
3. Multiplayer: hooks broadcast notifications (`MSG.EVENT`) to all players
4. UI updates in next frame

**State Management:**
- Global mutable state: `src/state.js`
- Per-entity state: properties on Three.js Object3D (position, quaternion, custom fields)
- Server state (multiplayer): positions, scores, alive/down flags, match progress (server only)

## Key Abstractions

**Flight Model:**
- Purpose: Represents player's aircraft with position, orientation, speed
- Examples: `src/player/plane.js`, part boxes for hit detection
- Pattern: Three.js Group with mesh children; quaternion-based rotation; local forward/right/up vectors

**Unit Registry:**
- Purpose: Track all game entities (bases, aircraft, ground units, bosses)
- Examples: `src/entities/registry.js` (_allPlanes, _allBases, _flagMeshes, etc.)
- Pattern: Global Map/Set collections; entries added on spawn, removed on destruction; used for spatial queries

**Spatial Grid:**
- Purpose: Fast collision/proximity checks without O(n²) iteration
- Examples: `src/combat/spatialGrid.js`
- Pattern: 3D cell-based partitioning; cells store object references

**Projectile Manager:**
- Purpose: Pool reuse for bullets, missiles, bombs, napalm
- Examples: `src/combat/projectiles.js`
- Pattern: Arrays of active projectiles; update in-place; mark for removal then compact

**Weapons State:**
- Purpose: Cooldown, ammo tracking, reload timers
- Examples: State properties (`gunAmmo`, `bombReloadTimer`, etc.) in `src/state.js`
- Pattern: Counters updated each frame; firing checked against cooldown

**AI Targets:**
- Purpose: Aces and minions track their current target (player, rival, etc.)
- Examples: Properties on enemy objects (`target`, `targetPos`, `heading`)
- Pattern: Nullable references; updated each frame; cleared on target destruction

## Entry Points

**Browser Main:**
- Location: `src/main.js`
- Triggers: Page load (HTML script tag)
- Responsibilities: Initialize world, start render loop, orchestrate all per-frame updates

**Server Main:**
- Location: `server/server.mjs`
- Triggers: `npm run mp-server`
- Responsibilities: HTTP serving, WebSocket connection handling, room/match management, state validation, SNAP broadcasting

**Multiplayer Entry (conditional):**
- Location: `src/mp/index.js`
- Triggers: If `net.enabled` (URL has `?mp`)
- Responsibilities: Override rules (disable bosses, interceptors), set up multiplayer hooks, start networking

## Architectural Constraints

- **Threading:** Single-threaded browser event loop; Node.js server is also single-threaded WebSocket handler
- **Global state:** `src/state.js` is the only mutable singleton; all other entities are stored in registries or referenced by state
- **No circular imports:** Modules carefully structured to avoid cycles; `src/core/three.js` is always first import
- **Server authority:** In multiplayer, server rejects invalid position reports and sends CORRECT; clients never change their position without server approval (SPAWN/CORRECT messages)
- **Determinism:** Physics uses capped sub-steps to ensure identical results at any framerate; random seeding support via `?seed=N`
- **Module scoping:** All exports are named; no default exports in core systems

## Anti-Patterns

### God Objects (Largely Avoided)

**What happens:** Some state bloat in `src/state.js` and large entity objects
**Why it's wrong:** Makes it hard to trace dependencies; difficult to optimize or test in isolation
**Do this instead:** State should only hold player session data (HP, score, ammo); entity-specific state lives on the entity object itself (see: `src/player/plane.js`, entity fields like `enemy.target`, `enemy.lvl`)

### Missing Bounds Checks

**What happens:** Player position can go out of bounds if physics constraints fail
**Why it's wrong:** Can crash into unmapped terrain, fall infinitely, or clip into the sky
**Do this instead:** `src/player/flight.js` clamps pitch/roll/position; `src/game/simulation.js` capped sub-steps prevent overshooting; terrain heightmap checks prevent ground penetration

### Hardcoded Multiplayer Checks

**What happens:** Multiplayer logic appears in core files as `if (net.enabled)` checks
**Why it's wrong:** Makes core loop fragile; multiplayer becomes hard to disable or refactor
**Do this instead:** Core loop is clean; all multiplayer plugs in via `src/game/hooks.js` (see: `src/mp/index.js` calls `onHook()`)

## Error Handling

**Strategy:** Immediate failures throw and show error dialog; graceful degradation for recoverable errors.

**Patterns:**
- **WebGL unavailable:** Thrown at startup with fallback suggestions (`src/core/scene.js`)
- **Network errors (multiplayer):** `net.status` set to `'error'`; game continues in single-player fallback; status shown to player
- **Unit despawn during reference:** Functions check if object is still in scene before accessing (e.g., target destroyed mid-attack)
- **Invalid server reports:** Silently ignored; CORRECT sent if strike limit exceeded (`src/net/net.js`)

## Cross-Cutting Concerns

**Logging:** `src/debug/perf.js` records frame times and per-system costs; named markers: `'physics'`, `'ai'`, `'collisions'`, `'projectiles'`, `'effects'`, `'hud'`

**Validation:**
- **Speed:** Capped at `maxSpeed`; dive boost allows +80% temporarily
- **Altitude:** Clamped to `groundLevel + 1` (terrain) and `ceilingLevel`
- **Position:** Checked against `MAP_BOUNDARY`; out-of-bounds clamps to valid area
- **Server (multiplayer):** `src/net/protocol.js` VALIDATION object defines per-frame movement tolerance, position bounds, repeated-reject strike limit

**Authentication:** Single-player has no auth. Multiplayer uses IP-based identification + server-side roster (no password); "join" is implicit on WebSocket connect

---

*Architecture analysis: 2026-10-02*
