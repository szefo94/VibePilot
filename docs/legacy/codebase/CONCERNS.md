---
last_mapped_commit: f79825d8e3955f7f65cf46ddf0dcbf1322953c1d
last_mapped_at: 2026-10-02
---
# Codebase Concerns

**Analysis Date:** 2026-10-02

## Architecture & Code Health

### Large Files and Complexity Clusters

**Files exceeding 600 lines create maintenance burden:**
- `src/entities/rival.js` (732 lines) — Ace rival behavior, targeting, firing, collision; mix of state management and behavior logic
- `src/entities/bosses.js` (623 lines) — All 10 boss definitions, attacks, movement, phase transitions
- `src/combat/collision.js` (372 lines) — Collision geometry, damage application, spatial queries
- `src/entities/models.js` (315 lines) — Model creation functions for all unit types; procedural generation

**Impact:** Finding specific logic requires search within file; changes risk breaking adjacent code. Collision.js in particular is a hot-path file touched by every damage event.

**Fix approach:** Extract into smaller focused modules (e.g., `bossAttacks.js` for attack patterns, separate unit model builders). Reference P3.1 in BACKLOG.md.

### Mixed Coordinate Systems and Scratch Vector Aliasing

**Problem:** Three global scratch vectors (`_sv1`, `_sv2`, `_sv3`) in `src/core/scratch.js` are reused throughout the codebase.

**Risk:** Several code paths set `_sv1` and then call a function that also sets `_sv1` internally — aliasing risk. The refactor notes (refactor.md lines 77–91) explicitly flag this as a latent source of hard-to-trace glitches.

**Example:** `src/entities/rival.js` line 70 and many other locations mutate shared vectors without local copies.

**Files affected:** Any file importing `_sv1`, `_sv2`, `_sv3` from `src/core/scratch.js`; at least 40+ locations.

**Fix approach:** Replace shared scratch vectors with domain-specific locals (e.g., `_turretScratch`, `_bulletScratch`), or use local `const _v = new THREE.Vector3()` inside functions. Modern JS engines optimize short-lived small objects well.

### Mixed Entity Data Model

**Problem:** HP data lives in different places for different entity types:
- Air units: `au.hp` + `au.userData.hp` (both exist, must stay in sync)
- Ground units: `u.userData.hp`
- Legacy fighters: `e.parts[i].userData.hp`

**Impact:** Collision and damage code must branch for each type. Rules are inconsistent: can missiles damage hangar doors? (Yes, if exposed; no when protected — but this logic is scattered).

**Files:** `src/combat/hits.js`, `src/combat/collision.js`, `src/entities/airUnits.js`, `src/entities/bosses.js`

**Fix approach:** Unified `entity.hp` with a shared `damage(entity, amount)` function. A contract already exists (`src/entities/contract.js`) but not all paths use it.

### Entity Destruction and GC Pressure

**Hot-path allocations inside the game loop** (refactor.md §2):

| Location | Issue | Impact |
|---|---|---|
| `src/effects/effects.js` | `new THREE.Color(0xffffaa)` per searchlight per alarm frame | Minor per-frame allocation |
| `src/effects/effects.js` line ~2553 | `new THREE.Mesh + new THREE.SphereGeometry` per collectible pickup (6 particles) | 6 mesh allocs per pickup |
| `src/combat/projectiles.js` | `_flarePMatBase.clone()` per flare particle | Material clones leak memory |
| Various `*.js` | Material clones: muzzle flash, missile trail, napalm fire | Accumulated allocation |

**Severity:** Low unless session runs >10 minutes; GC pauses accumulate.

**Fix approach:** Pre-allocate material clones or use a single shared material (all muzzle flashes look the same). Pool temporary meshes instead of creating them per event.

### Three.js Vendoring and Version Mismatch

**Problem:** README.md says the game uses Three.js r164, but `package.json` (README line 41) and docs still reference r128.

**Issue locations:**
- `src/core/three.js` publishes vendored `three.module.min.js` as global THREE
- README.md line 40–41 states r164 but the note in line 42 says "r128 colours and lighting"
- No automated check that version is correct

**Impact:** New maintainers may assume r128; the live game uses r164. If Three.js is upgraded again, the metadata will be out of sync.

**Fix approach:** Audit the actual vendored file version and update README + BACKLOG.md P2.6. This is already noted as needing review.

### No Build Step, All ES Modules, No Tree-shaking

**Current state:** Vendored Three.js r164 sent raw to the browser (~675 KB minified). No build bundling, minification or tree-shaking of app code.

**Trade-off:** Simple development, instant reload, native module debugging in browser DevTools. Trade: every unused export is downloaded.

**Potential issue:** As the codebase grows, unused exports accumulate. No mechanism to detect them automatically.

**Fix approach:** ROADMAP T3 suggests a build step (Vite/esbuild), rated Medium/High effort. Currently not a blocker but worth tracking as the codebase grows.

---

## Multiplayer-Specific Concerns

### Single-Player Doesn't Merge Back from Multiplayer

**Problem:** Master and multiplayer branches are one-way: master → multiplayer only. Never merge multiplayer back.

**Risk:** If a multiplayer-only file (e.g., `src/mp/index.js`, `server/server.mjs`) has a critical bug, it cannot be fixed on multiplayer and cherry-picked to master.

**Mitigation:** Multiplayer code is isolated; master remains always runnable and deployable.

**BACKLOG note:** P1.4 found a radio briefing CSS bug in single-player that was pushed to GitHub Pages (mentioned in BACKLOG.md "Found along the way"). It exists on master until the next push from multiplayer.

### No Database, Memory-Only State on Server

**Problem:** The multiplayer server keeps all state in memory. On restart, all rooms, scores, kills/deaths, and unit damage reset.

**Files:** `server/server.mjs` lines 1–50 (room state initialization), `src/net/protocol.js` (state ownership)

**Impact:** Friendly for small playtests (no setup), hostile for persistent scores or replays. A server crash mid-match loses progress.

**Mitigation:** Documented in MULTIPLAYER.md §4. Expected behavior for a prototype.

**Fix approach:** Add optional file-based persistence (JSON snapshots, or SQLite for larger scale). Not urgent unless competitive play is needed.

### Bots Run on Host Browser, Not Server

**Problem:** Team bots and Ace Hunt aces are simulated on the host's browser (`src/mp/bots.js`), not on the server.

**Consequence:** When the host leaves, all bots vanish. Other players see them as ghosts for ~3 s before they disappear.

**Files affected:** `src/mp/index.js`, `src/mp/bots.js`, `src/entities/rival.js` (bot mode)

**MULTIPLAYER.md note (§5, Phase 3):** "Later option: the server runs the simulation itself. That needs the game logic separated from THREE and the page (a headless core), a large refactor."

**Fix approach (Medium effort):** Extract pure game logic from THREE-dependent code. Allows the server to run bots and shared enemy AI. Rated as "Later" in roadmap.

### Remote Player Interpolation Lag (100 ms)

**Design choice (intentional):** Multiplayer.md §3 states players are drawn "100 ms behind server time, blended between two snapshots."

**Trade-off:** Smooth visuals + better dead reckoning, at the cost of 100 ms latency perception. Input is instant (local plane is not interpolated).

**Tuning:** MULTIPLAYER.md §5, Phase 1 notes this as "Tuning from real play: interpolation delay, report rate."

**Known issue:** Portrait-mode phone layout not audited with server running (BACKLOG.md "Found along the way").

---

## Known Gameplay Issues (From BACKLOG.md)

### Missiles Skimming the Sea (P1.8)

**Problem:** Missiles fired within ~30 m of water level dive into the sea during their initial drop phase and are wasted.

**Symptom:** Salvo fired at a low-flying target over water or a base near the shore misses.

**Files:** `src/combat/projectiles.js` (missile spawn and movement)

**Severity:** Medium — affects skill-based play (managing altitude); listed as "Review for Marcin" for feel decision.

**Fix approach:** Keep missile drop phase above the surface, or increase water clearance.

### Boss Balance Still Above Target (P1.2b)

**Problem:** Four bosses exceed the HP-loss target band (30–70%) on Normal difficulty:
- Dragon: 171% HP lost (vs. 60–120 s time-to-kill)
- Sea serpent: 168%
- Kraken: 118%
- Golem: 93%

**Files:** `src/config.js` (BOSS_TYPES), `src/entities/bosses.js` (attack patterns)

**Measured:** `tests/boss-balance.mjs` tracks this per-boss.

**Severity:** Medium — affects game feel and progression pacing. P1.2b is still open in BACKLOG.md.

**Fix approach:** Tune projectile pressure (fireballs, tentacles, lava) or HP. Re-run benchmark after each change.

### Portrait Orientation Not Supported (P1.4 follow-up)

**Problem:** The game asks players to turn the phone sideways. If played upright, the HUD still overlaps buttons:
- Ammo panel over pause/tilt buttons
- Boss frame over minimap
- Ace Hunt panel over objective panel

**Files:** `src/ui/touch.js`, `index.html` (CSS), `style.css`

**Severity:** Medium — affects mobile accessibility.

**Decision pending:** Should portrait be a supported orientation (compact HUD), or is the rotation prompt enough? Listed in BACKLOG.md "Review for Marcin."

**Audit note:** Multiplayer room picker and roster chip were not audited at phone size (BACKLOG.md "Found along the way").

---

## Performance Concerns

### Large Collision File (372 Lines)

**Problem:** `src/combat/collision.js` handles all collision detection: player vs. world, tubes, units, and projectiles.

**Risk:** Collision is a hot path (called every fixed step). Changes risk performance regression or subtle bugs (e.g., off-by-one in part box iteration).

**Measured improvement (P1.1):** Collisions 16.4 → 1.6 ms per frame after broad-phase optimization. Further tuning possible with instancing or spatial acceleration.

**Files:** `src/combat/collision.js`, `src/combat/partBoxes.js`, `src/combat/spatialGrid.js`

**Fix approach:** Extract collision geometry into separate module (P3.1). Monitor with `npm run bench` after changes.

### Render Submission (CPU Bottleneck)

**Problem:** CPU render submission (three.js `uniformMatrix4fv`) dominates CPU time on some hardware.

**Measured (M4, ANGLE Metal, uncapped):** 36.1 ms of 36.7 ms CPU time is render submission.

**Mitigation:** Done partially via light budget (4 real lights instead of 47). Further reductions require instancing (ROADMAP P3).

**Not yet measured:** GPU performance on real phones with `npm run bench --headed` and `?perf`.

---

## Test Coverage Gaps (P3.4 in BACKLOG.md)

**Uncovered areas:**
- Moving tubes (enter, exit, abort while moving)
- Heart pickup while swirling
- Map chooser (prev, next, typed seed)
- Multiplayer "Rooms" button
- Server dashboard lines (`createDashboard` unit test)

**Test suite:** `tests/browser-probes.mjs` (34 probes), `tests/mp-server.mjs` (49 server checks), `tests/mp-browser.mjs` (browser checks for 2-player scenarios)

**Note:** Browser test flake was fixed (P1.5), now runs 5×5 without timeouts.

**Fix approach:** P3.4 proposes adding 5+ probes for the gaps above.

---

## Security & Infrastructure

### No HTTPS By Default, Self-Signed on --tls

**Problem:** Multiplayer server defaults to HTTP. `--tls` uses self-signed certificates (generated by `server/cert.mjs`).

**Appropriate for:** LAN play, testing, Raspberry Pi behind a tunnel.

**Not appropriate for:** Public internet without a reverse proxy (nginx, Caddy) that terminates TLS properly.

**Files:** `server/server.mjs`, `server/cert.mjs`

**Mitigation:** Documented in MULTIPLAYER.md; users are expected to manage TLS themselves.

### IP Logging Without Consent

**Problem:** Server logs player IPs and performs a geo-location lookup.

**Files:** `server/geo.mjs` (location lookup), `server/server.mjs` (log output)

**Mitigation:** `--no-geo` flag disables lookup; terminal output is not automatically persisted (users must redirect to file).

**Privacy concern:** If server log is shared or left in a repo, it reveals player locations. Documented, but not enforced.

---

## Dependencies & Tooling

### ESLint Only, No Formatter

**Problem:** ESLint runs (no errors), but there's no automatic code formatter (Prettier is mentioned in ROADMAP T4 as "Low effort, low impact").

**Consequence:** Formatting is inconsistent; dense one-liner patterns are preserved as-is to avoid burying git history.

**Trade-off:** Intentional; no blocker but contributor friction.

### Node 18+ Required for Tests

**Problem:** BACKLOG.md H1 notes that with Node 18 the repo's Playwright refuses to start.

**Workaround:** Use Node-18-compatible `playwright-core` copy or upgrade Node.

**Status:** Not blocking (developers work around it), but not automatic.

### ws (WebSocket) Dependency Not Pinned to Minor

**File:** `package.json` (ws: "^8.22.0")

**Risk:** Breaking changes in ws 9.x would auto-install on `npm install` in the future.

**Mitigation:** `package-lock.json` locks 8.22.0 today; upgrade is explicit via `npm install ws@latest`.

---

## Documentation Sync Issues (P3.2 in BACKLOG.md)

**Identified mismatches:**
- README sections (controls, Freaky mode, menus, minimap) may drift from code
- MULTIPLAYER.md and `docs/multiplayer/*` may not match current protocol
- In-game controls list (`src/ui/...`) may differ from `input.js`

**Impact:** New contributors follow wrong documentation; outdated guides confuse players.

**Fix approach:** P3.2 proposes a full audit and sync pass.

### Three.js r128 References

**Problem:** Code or config still refers to r128 even though vendored file is r164.

**Files affected:** Likely `src/core/three.js`, `package.json`, README.md

**Note:** P3.2 and P2.6 mention removing old r128 references.

---

## Fragile Areas

### Fence Damage State Management

**Files:** `src/entities/fences.js`, `src/entities/registry.js`

**Concern:** Fence damage is cached in `_fenceRegistry` per base (O(1) lookup), but damage updates are applied in multiple places (hits, collisions, etc.). If a fence is destroyed outside the expected path, the registry may become stale.

**Mitigation:** Damage is applied through `src/combat/hits.js` (centralized), but audit needed to ensure all paths use it.

**Fix:** Add an assertion or test that registry damage matches visual state.

### Spatial Grid and Unit Lifecycle

**Files:** `src/combat/spatialGrid.js`, `src/entities/airUnits.js`, `src/entities/registry.js`

**Concern:** Air units added/removed from the spatial grid during iteration could skip or double-process collisions.

**Mitigation:** Spatial grid uses a separate `_allUnits` array; collisions are deferred. But audit needed to ensure no race conditions during spawn/despawn.

**Fix:** Add a test that spawning a unit mid-frame doesn't cause it to collide incorrectly.

### Audio Context Lifecycle

**Files:** `src/audio.js`

**Concern:** Audio context is created on first user gesture. If created during a modal dialog (e.g., settings), focus management could interfere.

**Mitigation:** Context is created only once; errors are logged.

**Risk:** Low; audio failures are graceful (no playback, no crash).

---

## Missing Features (From ROADMAP)

**High-impact items not yet implemented:**

| Item | Why it matters | Estimated effort |
|---|---|---|
| **Difficulty / wave progression (G2)** | Scale HP, speed, unit mix with time/kills; currently flat forever | Medium |
| **Explosion particles (V1)** | Replace scaling sphere with radial burst; biggest visual upgrade per hour | Medium |
| **Ammo drop system (G8)** | Encourages aggressive play; solves ammo starvation | Medium |
| **Carrier launches aircraft (G7)** | Dynamic threat; bases feel alive | Medium |
| **Missile proximity warning (A13)** | Rising pulsed tone when missile tracks player | Medium |
| **Screen shake (V8)** | ~15 lines; immediate feedback on hit | Low |
| **Close-range score multiplier (G19)** | Gun kills at <100 m = 2×; rewards risk | Low |
| **Explosion rumble (A8)** | Reuse bomb-drop synthesis pattern; ~10 lines | Low |

**Note:** Audio is identified as 50% of game feel (ROADMAP design pillars); highest ROI addition to the project.

---

## Known Limitations

### Maps Generate Identically From Seed, But Online Seed Disagreement Unhandled

**Problem:** If a client and server disagree on map seed (client joins with a different seed), the server reloads the client onto its seed. This works, but there's no graceful re-handshake.

**Files:** `src/net/net.js`, `server/server.mjs`

**Consequence:** A brief out-of-sync period; player sees their old map briefly before reload.

**Severity:** Low; expected during join.

### Replay System Uses Seeded Map, Not Recorded Input

**Design:** "Replay this map" uses the same seed, not recorded player input.

**Consequence:** Cannot replay a specific flight sequence; only the map is replayed.

**Severity:** Medium for analysis/sharing; acceptable for casual replay.

### Debug URL Parameters Are Not Validated

**Problem:** `?seed=`, `?disable=`, `?perf=` are read directly without bounds checking.

**Files:** `src/debug/params.js`

**Risk:** Malformed URLs could cause unexpected behavior (e.g., `?seed=abc` parsed as `NaN`, `?disable=` with typo silently ignored).

**Severity:** Low; only affects debug/dev workflows, not shipped game.

---

## Summary by Priority

| Priority | Issue | Effort | Impact |
|---|---|---|---|
| **P0** | Three.js version metadata sync | Low | Documentation consistency |
| **P1** | Shared scratch vector aliasing | Medium | Latent crash source |
| **P1** | Mixed entity HP data model | Medium | Collision/damage correctness |
| **P1** | P1.2b boss balance tuning | Medium | Gameplay feel |
| **P2** | Large file modularization (P3.1) | Medium | Code maintenance, collision hot-path risk |
| **P2** | Multiplayer room picker phone audit | Low | Mobile UX |
| **P2** | Portrait orientation support decision | Medium | Mobile accessibility |
| **P2** | Documentation sync (P3.2) | Low | Contributor onboarding |
| **P3** | Material/mesh pooling (hot-path GC) | Low | Session stability >10 min |
| **P3** | Furniture instancing (V1 + P3) | Medium | GPU/render performance |
| **P4** | Build step (Vite/esbuild) | High | Future maintainability |
| **P4** | Server-side bot/enemy simulation | High | Host departure robustness |

---

*Concerns audit: 2026-10-02*
