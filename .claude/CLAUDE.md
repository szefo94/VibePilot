<!-- GSD:project-start source:PROJECT.md -->

## Project

**VibePilot**

VibePilot is a browser-based 3D flight-combat game (vanilla JS, vendored Three.js r164, no build step) with a single-player mode on GitHub Pages and an optional Node.js WebSocket multiplayer server. This project turns it from "a game that works" into a game that satisfies both single-player and multiplayer players on PC and mobile: a campaign to follow, several bot-filled multiplayer modes (TDM, co-op vs bots, capture the flag), a rewarding match loop, and polished touch controls.

**Core Value:** A player — alone or with others, on PC or phone — always has a full, satisfying match or mission to play, and a reason to come back for the next one.

### Constraints

- **Tech stack**: vanilla ES modules, vendored Three.js r164, no build step, no frameworks — keeps the Pages deploy trivial.
- **Server host**: Raspberry Pi 5 (ARM64) on the owner's public IP — capacity and server-side bot simulation must fit its CPU.
- **Persistence**: browser storage only (localStorage/IndexedDB) — no accounts, no database.
- **Platforms**: desktop browsers (keyboard/mouse/gamepad) and mobile browsers (touch/tilt), landscape.
- **Git**: commit locally, never push (the owner reviews and pushes; pushing `master` updates the live game). Leave `VibePilot.7z` and `backup/` untouched.
- **Quality gate**: ESLint plus the relevant browser/MP suites pass before every commit.

<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->

## Technology Stack

## Languages

- JavaScript (ES2022) — All game code, server, tests, scripts. Native ES modules with no build step.

## Runtime

- Node.js 18+ (required for multiplayer server)
- npm
- Lockfile: `package-lock.json` present

## Frameworks

- Three.js r164 — Vendored as `three.module.min.js` (ES module build). Entry: `src/core/three.js` publishes global `THREE`.
- ws ^8.22.0 — WebSocket server and client for real-time multiplayer synchronization. Used in `src/net/net.js` and `server/server.mjs`.
- Playwright Core ^1.63.0 — Browser automation for testing. Used in `tests/mp-browser.mjs` and `tests/browser-probes.mjs`.
- ESLint ^10.10.0 — Code linting
- @eslint/js ^10.0.1 — ESLint recommended config
- globals ^17.12.0 — Global variables for ESLint (browser, node)

## Key Dependencies

- **ws** ^8.22.0 — WebSocket communication for multiplayer. Critical for client-server sync and room management.
- **selfsigned** ^5.5.0 — Self-signed TLS certificate generation for HTTPS/WSS. Used in `server/cert.mjs` for local HTTPS support via `--tls` flag.
- **Playwright Core** — Browser testing automation. Required for `npm run test:browser` and `npm run test:mp-browser` to validate game in headless Chrome.

## Configuration

- No build step. Files served directly:
- `eslint.config.js` — Flat ESLint config (ES2022)
- Environment variables (optional, for server):
- Command-line flags override env vars: `--port`, `--host`, `--tls`, `--tls-cert`, `--tls-key`, `--origins`, `--public`, `--no-geo`, `--no-mem`, `--trust-proxy`, `--help`
- No .env file used; configuration via CLI or env vars only

## Platform Requirements

- Node.js 18 or newer
- npm (or compatible package manager)
- Bash or PowerShell for scripts
- WebGL support (Three.js renderer)
- ES2022 module support (native `import`)
- LocalStorage for settings persistence
- Gamepad API (optional, for controller support)
- Fetch API (client-side, for room picker)
- Node.js 18+ runtime
- Port availability (default 8787)
- Optional: public IP/hostname for HTTPS certificates
- Optional: network reachability for multiplayer

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run serve` | Serve the single-player game locally (HTTP only) |
| `npm run mp-server` | Start multiplayer server (HTTP + WebSocket, configurable port/host) |
| `npm run lint` | Run ESLint on `src`, `scripts`, `tests`, `server` |
| `npm run test:browser` | Headless browser tests with Playwright |
| `npm run test:mp` | Test multiplayer server in Node.js |
| `npm run test:mp-browser` | Test multiplayer in browser with Playwright |
| `npm run check` | Validation script (unknown payload) |
| `npm run bench` | Performance benchmarks |
| `npm run balance` | Game balance testing for bosses |
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

## Naming Patterns

- All uppercase with underscores: `TARGET_FPS`, `GRACE_PERIOD`, `GUN_MAX_AMMO`, `MAP_BOUNDARY`
- Located in `src/config.js` and alongside their usage modules
- Example: `export const PLAYER_BASE_HP = 100;`
- camelCase: `groundUnitWorldPos()`, `entityKind()`, `maxSpeed`, `groundLevel`, `missileTargets()`
- Named exports at module level for functions and constants
- Example from `src/state.js`: `export const state = { score: 0, planeHP: 100, ... }`
- Leading underscore prefix: `_toggleColorMode`, `_damageFenceNear`, `_memory`, `_searchlights`
- Used for module-internal state, debug helpers, and internal APIs that shouldn't be imported outside their package
- Example from `src/effects/colorMode.js`: `export function _toggleColorMode() { ... }`
- camelCase: `isAlive`, `planePosition`, `shootCooldown`, `respawnPlayer()`
- Temporary/scratch variables with underscore: `_sq1`, `_sv1`, `_m` (scratch Matrix4 for reuse)
- Single-character names only for math loops or temporary scratch
- All properties stored directly on `state` object without nesting
- Uses snake_case for internal timers and tracking: `_gameElapsed`, `_minimapTimer`, `_scoreMulti`
- Public-facing state uses camelCase: `score`, `planeHP`, `level`, `isGameOver`
- Snake_case for Three.js `userData` properties: `userData.type`, `userData.hp`, `userData.isHostile`
- Used to attach game logic to Three.js objects without modifying the library

## Code Style

- 4-space indentation
- No trailing semicolons optional but used consistently
- Lines average 80–100 characters (not enforced)
- No Prettier configuration; manual formatting follows the patterns in existing code
- ESLint with `@eslint/js` recommended rules
- Config file: `eslint.config.js`
- Rules: `'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }]` — unused args and catch vars not flagged
- Run with: `npm run lint`
- Standard library imports (node:*) at the top
- Local relative imports after (./relative/paths)
- Grouped logically: config → state → helpers → entity functions → UI
- Barrel exports used for related modules (e.g., `src/entities/registry.js` exports multiple registries)
- Example from `src/input.js`:

## Comments

- Single-line comments for units of work: `// Release every held input`
- Sections marked with `// --- Section Name ---`
- Reference design sections with pilcrow: `// §5.1 mission loop:` links to PROJECT_REVIEW.md
- Example from `src/input.js`:
- Used for functions with non-obvious contracts
- Includes `@param` and `@returns` tags
- Example from `src/entities/contract.js`:
- Module-level JSDoc with `/**` at top to explain file purpose
- Example from `src/combat/damage.js`:
- Code structure itself is clear; avoid restating what code does
- Comment *why* not *what* when non-obvious
- Example: `if (d < 1) continue; // avoid division by zero` (explains the condition)

## Function Design

- Functions are small and focused (10–50 lines typical)
- One responsibility per function
- Helpers like `entityKind()`, `isAlive()`, `groundUnitWorldPos()` are single-expression functions
- Use destructuring where appropriate: `function canDamageGround(gu, weapon)`
- Named objects passed as options: `{ args: 'none', caughtErrors: 'none' }`
- Defaults provided inline: `function drawDamage(e, scale = 1) { ... }`
- Explicit null for "not found" or "no result": `return best ?? null;`
- Truthy/falsy returns for boolean checks: `isAlive(e)` returns `entityHp(e) > 0`
- Generators used for iteration: `export function* missileTargets() { yield* enemies; }`
- Modified vectors returned (not copied unless specified)

## Exports

- `src/entities/registry.js` exports multiple registries and helpers
- `src/net/protocol.js` exports constants, message types, and codecs
- Used to group related state and functions
- Prefer named exports over default exports
- Re-exports of constants grouped: `export { LIGHT_BUDGET } from './lightBudget.js';`
- Project is ES modules (no bundler), so all code is live
- Exports are read by consuming modules directly

## Error Handling

- Graceful degradation with silent failures or console.warn()
- Never throw user-facing errors; fall back to defaults
- localStorage access wrapped in try-catch with in-memory fallback
- **Fallback on failure:**
- **Promise catch with empty handler for optional operations:**
- **Validation before use:**
- **No explicit throws:** Conditions are checked and code branches, doesn't throw

## Logging

- console.warn() for unexpected but non-fatal conditions: `console.warn('audio:', e);`
- console.log() for server diagnostic info: test output, server startup
- Never console.error() unless truly fatal
- No external logging library
- Simple console.log() with "PASS/FAIL" prefix: `console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);`
- Probe results printed as JSON for programmatic parsing

## Module Design

- `type: "module"` in package.json; all `.js` files are ES modules
- Scripts use `.mjs` extension
- No CommonJS requires or exports
- Each module is a unit of functionality: one combat system, one UI panel, one entity type
- Global `state` object is the only module-crossing mutable state
- Everything else imported explicitly
- No module-level side effects beyond imports and constant definitions
- Initialization happens at page load: `src/main.js` calls setup functions
- Three.js global is injected by `src/core/three.js` before any game code runs

<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

## System Overview

```text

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

- **No build step:** Native ES modules, Three.js vendored (r164), served directly over HTTP
- **Deterministic physics:** Bounded sub-steps (max 1 frame per step) ensure consistent results at any framerate
- **Spatial locality:** Spatial grid (`src/combat/spatialGrid.js`) for collision checks
- **Global state mutation:** `src/state.js` holds mutable session state accessed throughout
- **Hook-based extensibility:** `src/game/hooks.js` allows systems to register callbacks without editing core loop
- **Server authority (multiplayer):** Server owns session, positions, scoring; clients report position and receive SNAP broadcasts

## Layers

- Purpose: Render HUD, menus, notifications, visual feedback
- Location: `src/ui/`, `src/effects/`
- Contains: DOM manipulation, canvas drawing, sprite/particle updates
- Depends on: Core scene, state, entity registries
- Used by: Main loop (`src/main.js`) at frame end
- Purpose: Rules, progression, quests, bosses, respawn, mission state
- Location: `src/game/`
- Contains: Rule evaluation, XP/level tracking, AI spawning, objectives
- Depends on: State, entities, hooks
- Used by: Simulation and hooks callbacks
- Purpose: Deterministic per-frame updates with bounded sub-steps
- Location: `src/game/simulation.js`, `src/player/flight.js`, `src/combat/collision.js`, `src/effects/effects.js`
- Contains: Physics integration, collision detection, projectile lifetime
- Depends on: State, scene objects, spatial grid
- Used by: Main loop, called before rendering
- Purpose: Terrain, sky, unit spawning, static/dynamic objects
- Location: `src/world/`, `src/entities/`
- Contains: Terrain heightmap, sky lighting, unit models, registry
- Depends on: Scene, config
- Used by: Initialization and simulation
- Purpose: WebSocket communication, state sync, PvP validation
- Location: `src/net/`, `src/mp/`
- Contains: Message encoding/decoding, remote planes, bots, coop damage tracking
- Depends on: State, entities, hooks
- Used by: Main loop via hooks, or not (single-player mode)
- Purpose: Foundational objects and configuration
- Location: `src/core/`, `src/config.js`, `src/state.js`
- Contains: Scene, camera, renderer, settings storage, global constants
- Depends on: Three.js library, browser APIs
- Used by: Every other layer

## Data Flow

### Primary Request Path (Single-player game frame)

### Multiplayer Frame (with ?mp)

- Steps 1–9 same as above
- **Step 10 extended:**

### Mission/Quest Flow

- Global mutable state: `src/state.js`
- Per-entity state: properties on Three.js Object3D (position, quaternion, custom fields)
- Server state (multiplayer): positions, scores, alive/down flags, match progress (server only)

## Key Abstractions

- Purpose: Represents player's aircraft with position, orientation, speed
- Examples: `src/player/plane.js`, part boxes for hit detection
- Pattern: Three.js Group with mesh children; quaternion-based rotation; local forward/right/up vectors
- Purpose: Track all game entities (bases, aircraft, ground units, bosses)
- Examples: `src/entities/registry.js` (_allPlanes, _allBases, _flagMeshes, etc.)
- Pattern: Global Map/Set collections; entries added on spawn, removed on destruction; used for spatial queries
- Purpose: Fast collision/proximity checks without O(n²) iteration
- Examples: `src/combat/spatialGrid.js`
- Pattern: 3D cell-based partitioning; cells store object references
- Purpose: Pool reuse for bullets, missiles, bombs, napalm
- Examples: `src/combat/projectiles.js`
- Pattern: Arrays of active projectiles; update in-place; mark for removal then compact
- Purpose: Cooldown, ammo tracking, reload timers
- Examples: State properties (`gunAmmo`, `bombReloadTimer`, etc.) in `src/state.js`
- Pattern: Counters updated each frame; firing checked against cooldown
- Purpose: Aces and minions track their current target (player, rival, etc.)
- Examples: Properties on enemy objects (`target`, `targetPos`, `heading`)
- Pattern: Nullable references; updated each frame; cleared on target destruction

## Entry Points

- Location: `src/main.js`
- Triggers: Page load (HTML script tag)
- Responsibilities: Initialize world, start render loop, orchestrate all per-frame updates
- Location: `server/server.mjs`
- Triggers: `npm run mp-server`
- Responsibilities: HTTP serving, WebSocket connection handling, room/match management, state validation, SNAP broadcasting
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

### Missing Bounds Checks

### Hardcoded Multiplayer Checks

## Error Handling

- **WebGL unavailable:** Thrown at startup with fallback suggestions (`src/core/scene.js`)
- **Network errors (multiplayer):** `net.status` set to `'error'`; game continues in single-player fallback; status shown to player
- **Unit despawn during reference:** Functions check if object is still in scene before accessing (e.g., target destroyed mid-attack)
- **Invalid server reports:** Silently ignored; CORRECT sent if strike limit exceeded (`src/net/net.js`)

## Cross-Cutting Concerns

- **Speed:** Capped at `maxSpeed`; dive boost allows +80% temporarily
- **Altitude:** Clamped to `groundLevel + 1` (terrain) and `ceilingLevel`
- **Position:** Checked against `MAP_BOUNDARY`; out-of-bounds clamps to valid area
- **Server (multiplayer):** `src/net/protocol.js` VALIDATION object defines per-frame movement tolerance, position bounds, repeated-reject strike limit

<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.

## Subagent Models

Pass an explicit `model` on every Agent dispatch, chosen from the table below. A model the owner names in a request wins over this section. This section applies whenever the GSD config resolves no model for an agent (the case with `model_profile: adaptive`).

| Tier | Model | Agents |
|------|-------|--------|
| Judgment (once per phase) | `fable`, fallback `opus` | gsd-planner, gsd-plan-checker, gsd-roadmapper, gsd-code-reviewer, gsd-verifier, gsd-debugger |
| High-stakes building | `opus` | gsd-executor on flagged plans (see below) |
| Building and checking | `sonnet` | gsd-executor (default), gsd-code-fixer, gsd-phase-researcher, gsd-project-researcher, gsd-ui-researcher, gsd-security-auditor, gsd-integration-checker, gsd-ui-checker, gsd-ui-auditor, gsd-nyquist-auditor, gsd-doc-writer, gsd-doc-verifier |
| Read and collate | `haiku` | gsd-pattern-mapper, gsd-codebase-mapper, gsd-research-synthesizer, gsd-doc-classifier, gsd-intel-updater, Explore |

An agent type not listed uses `sonnet`.

### Executor exceptions (use `opus`)

- The plan's `files_modified` include `src/sim/`, `server/sim/`, `src/net/protocol.js` or `tests/fixtures/`, or the plan changes start-up order, seeded world generation or the golden `aceTrace`.
- The plan is the phase's tracer (first) plan.
- The plan is a gap-closure or fix plan.

### Fable budget: switch to Opus

Fable is kept for the judgment tier only; never use it for executors. Switch the judgment tier to `opus` for the rest of the session when any of these holds:

- the owner says Fable usage is high or asks to save it;
- a Fable dispatch stops with a usage-limit error, or the session shows a usage warning for Fable;
- Fable has already been used for three dispatches in the current phase (planner revisions and checker reruns count).

Usage percentages are not readable from inside a session, so do not guess them; rely on the signals above. Switch back to Fable only when the owner says the limit has reset.

### Escalation and limits

- A `sonnet` executor that reports a failing gate it cannot explain, or more than two deviations from its plan, is followed by `opus` for the rest of that plan.
- When a model's usage limit stops an agent, resume the same agent with SendMessage; do not restart the plan on another model without telling the owner.
- If `opus` is limited too, stop and tell the owner; do not silently run the judgment tier on `sonnet`.
- Name the model used in every checkpoint message.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
