---
last_mapped_commit: f79825d8e3955f7f65cf46ddf0dcbf1322953c1d
last_mapped_at: 2026-10-02
---
# Coding Conventions

**Analysis Date:** 2026-10-02

## Naming Patterns

**Constants:**
- All uppercase with underscores: `TARGET_FPS`, `GRACE_PERIOD`, `GUN_MAX_AMMO`, `MAP_BOUNDARY`
- Located in `src/config.js` and alongside their usage modules
- Example: `export const PLAYER_BASE_HP = 100;`

**Exports (public APIs):**
- camelCase: `groundUnitWorldPos()`, `entityKind()`, `maxSpeed`, `groundLevel`, `missileTargets()`
- Named exports at module level for functions and constants
- Example from `src/state.js`: `export const state = { score: 0, planeHP: 100, ... }`

**Private/Internal exports:**
- Leading underscore prefix: `_toggleColorMode`, `_damageFenceNear`, `_memory`, `_searchlights`
- Used for module-internal state, debug helpers, and internal APIs that shouldn't be imported outside their package
- Example from `src/effects/colorMode.js`: `export function _toggleColorMode() { ... }`

**Variables and functions:**
- camelCase: `isAlive`, `planePosition`, `shootCooldown`, `respawnPlayer()`
- Temporary/scratch variables with underscore: `_sq1`, `_sv1`, `_m` (scratch Matrix4 for reuse)
- Single-character names only for math loops or temporary scratch

**Store properties:**
- All properties stored directly on `state` object without nesting
- Uses snake_case for internal timers and tracking: `_gameElapsed`, `_minimapTimer`, `_scoreMulti`
- Public-facing state uses camelCase: `score`, `planeHP`, `level`, `isGameOver`

**Three.js userData:**
- Snake_case for Three.js `userData` properties: `userData.type`, `userData.hp`, `userData.isHostile`
- Used to attach game logic to Three.js objects without modifying the library

## Code Style

**Formatting:**
- 4-space indentation
- No trailing semicolons optional but used consistently
- Lines average 80–100 characters (not enforced)
- No Prettier configuration; manual formatting follows the patterns in existing code

**Linting:**
- ESLint with `@eslint/js` recommended rules
- Config file: `eslint.config.js`
- Rules: `'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }]` — unused args and catch vars not flagged
- Run with: `npm run lint`

**Import organization:**
- Standard library imports (node:*) at the top
- Local relative imports after (./relative/paths)
- Grouped logically: config → state → helpers → entity functions → UI
- Barrel exports used for related modules (e.g., `src/entities/registry.js` exports multiple registries)
- Example from `src/input.js`:
  ```javascript
  import { state } from './state.js';
  import { memDebugEl } from './ui/dom.js';
  import { aimingLaser } from './player/plane.js';
  // ... followed by grouped action imports
  import { tryDeployFlares, tryDropBomb, tryFireMissile } from './combat/weapons.js';
  ```

## Comments

**Inline documentation:**
- Single-line comments for units of work: `// Release every held input`
- Sections marked with `// --- Section Name ---`
- Reference design sections with pilcrow: `// §5.1 mission loop:` links to PROJECT_REVIEW.md
- Example from `src/input.js`:
  ```javascript
  // --- Input Handling ---
  export const keys = { ArrowUp: false, ... };
  // Gameplay actions are only accepted while actually flying
  const canAct = () => !state.isGameOver && !state.isPaused && ...;
  ```

**JSDoc for public APIs:**
- Used for functions with non-obvious contracts
- Includes `@param` and `@returns` tags
- Example from `src/entities/contract.js`:
  ```javascript
  /**
   * Current HP. A legacy fighter's is the sum of its parts.
   * @param {Entity} e
   */
  export function entityHp(e) { ... }
  ```
- Module-level JSDoc with `/**` at top to explain file purpose
- Example from `src/combat/damage.js`:
  ```javascript
  /** Shared damage rules for ground units: weapon eligibility and world-space position. */
  ```

**No over-commenting:**
- Code structure itself is clear; avoid restating what code does
- Comment *why* not *what* when non-obvious
- Example: `if (d < 1) continue; // avoid division by zero` (explains the condition)

## Function Design

**Size:**
- Functions are small and focused (10–50 lines typical)
- One responsibility per function
- Helpers like `entityKind()`, `isAlive()`, `groundUnitWorldPos()` are single-expression functions

**Parameters:**
- Use destructuring where appropriate: `function canDamageGround(gu, weapon)`
- Named objects passed as options: `{ args: 'none', caughtErrors: 'none' }`
- Defaults provided inline: `function drawDamage(e, scale = 1) { ... }`

**Return values:**
- Explicit null for "not found" or "no result": `return best ?? null;`
- Truthy/falsy returns for boolean checks: `isAlive(e)` returns `entityHp(e) > 0`
- Generators used for iteration: `export function* missileTargets() { yield* enemies; }`
- Modified vectors returned (not copied unless specified)

## Exports

**Barrel files:**
- `src/entities/registry.js` exports multiple registries and helpers
- `src/net/protocol.js` exports constants, message types, and codecs
- Used to group related state and functions

**Named exports:**
- Prefer named exports over default exports
- Re-exports of constants grouped: `export { LIGHT_BUDGET } from './lightBudget.js';`

**No tree-shaking concerns:**
- Project is ES modules (no bundler), so all code is live
- Exports are read by consuming modules directly

## Error Handling

**Strategy:**
- Graceful degradation with silent failures or console.warn()
- Never throw user-facing errors; fall back to defaults
- localStorage access wrapped in try-catch with in-memory fallback

**Patterns:**
- **Fallback on failure:**
  ```javascript
  try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
  ```
- **Promise catch with empty handler for optional operations:**
  ```javascript
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  ```
- **Validation before use:**
  ```javascript
  if (!(ud.hp > 0)) return false; // dead units take no damage
  if (d < 1) continue; // avoid edge cases
  ```
- **No explicit throws:** Conditions are checked and code branches, doesn't throw

## Logging

**Framework:** console (browser) and process.stdout (Node.js)

**Patterns:**
- console.warn() for unexpected but non-fatal conditions: `console.warn('audio:', e);`
- console.log() for server diagnostic info: test output, server startup
- Never console.error() unless truly fatal
- No external logging library

**Server tests:**
- Simple console.log() with "PASS/FAIL" prefix: `console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);`
- Probe results printed as JSON for programmatic parsing

## Module Design

**ES modules:**
- `type: "module"` in package.json; all `.js` files are ES modules
- Scripts use `.mjs` extension
- No CommonJS requires or exports

**Scope:**
- Each module is a unit of functionality: one combat system, one UI panel, one entity type
- Global `state` object is the only module-crossing mutable state
- Everything else imported explicitly

**Initialization:**
- No module-level side effects beyond imports and constant definitions
- Initialization happens at page load: `src/main.js` calls setup functions
- Three.js global is injected by `src/core/three.js` before any game code runs

---

*Convention analysis: 2026-10-02*
