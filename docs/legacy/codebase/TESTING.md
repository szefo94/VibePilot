---
last_mapped_commit: f79825d8e3955f7f65cf46ddf0dcbf1322953c1d
last_mapped_at: 2026-10-02
---
# Testing Patterns

**Analysis Date:** 2026-10-02

## Test Framework

**Runner:** Custom (no Jest/Vitest)

**Browser testing:**
- Playwright Core (`playwright-core` ^1.63.0) for headless Chromium automation
- No test runner framework; probes are async functions called sequentially
- Each test loads the game in a fresh Playwright page

**Server testing:**
- Node.js with WebSocket (`ws` ^8.22.0) and Fetch API
- No test runner; tests use manual `check()` helper function with pass/fail assertions
- Runs without a browser

**Assertion style:** Manual boolean checks, not assertion library

**Run commands:**

```bash
npm run test:browser          # All browser regression probes in a headless Chromium
npm run test:browser -- pause grace   # Run only named probes
npm run test:mp              # Multiplayer server tests (no browser)
npm run test:mp-browser      # Multiplayer browser tests (client + server)
npm run bench                # Performance benchmark (hover scenario, default)
npm run bench -- --scenario combat --duration 30   # Combat scenario, 30-second measurement
npm run lint                 # ESLint checks (not tests, but run before committing)
```

## Test File Organization

**Location:**
- `tests/` directory at repo root
- Browser tests: `tests/browser-probes.mjs` (39 probes total)
- Server tests: `tests/mp-server.mjs`
- Multiplayer client tests: `tests/mp-browser.mjs`
- Performance benchmark: `tests/perf-bench.mjs`
- Boss balance tool: `tests/boss-balance.mjs`

**Naming:**
- Test functions use descriptive names: `async startup(page)`, `async menus(page)`, `async missileSplash(page)`
- Server test checks use kebab-case: `'welcome'`, `'gunFlagInSnap'`, `'pvpHitRouted'`
- Each test returns `{ pass: boolean, ...details }` for result reporting

**Structure:**

```
tests/
├── browser-probes.mjs      # 39 browser regression tests
├── mp-server.mjs           # 30+ server-side tests
├── mp-browser.mjs          # Multiplayer client integration tests
├── perf-bench.mjs          # Performance measurement (scripted flight)
└── boss-balance.mjs        # Tuning tool for boss parameters
```

## Test Structure

### Browser Probes (`tests/browser-probes.mjs`)

**Pattern:**

```javascript
// Simple test: no dependencies, returns result object
async startup(page) {
    await worldReady(page);
    return page.evaluate(async () => {
        const { groundUnits, airUnits, enemies } = await import('./src/entities/registry.js');
        return { 
            ground: groundUnits.length, 
            air: airUnits.length, 
            fighters: enemies.length, 
            pass: groundUnits.length > 20 && enemies.length > 0 && !!document.querySelector('canvas') 
        };
    });
}

// Complex test with setup: use Object.assign to attach metadata
menus: Object.assign(async page => {
    // test implementation
    return { ...results, pass: /* boolean */ };
}, { query: '' })  // Optional: query string for this test

// Test with custom initialization: attach init function
storageDenied: Object.assign(async page => {
    // test implementation
}, { 
    init: () => Object.defineProperty(window, 'localStorage', { 
        get() { throw new DOMException('denied', 'SecurityError'); } 
    }) 
})
```

**Helpers:**
- `await worldReady(page)` — waits for groundUnits array to populate (60s timeout)
- `await wait(ms)` — setTimeout wrapper for delays between operations
- `page.evaluate(async () => {...})` — runs code in browser context, can import game modules
- `page.keyboard.press(key)` — simulates keyboard input
- `page.mouse.click(x, y)` — simulates mouse action

**Test setup/teardown:**
- Each probe loads a fresh page: `await page.goto(...)`
- Errors collected via `page.on('pageerror', e => errors.push(...))`
- Page closed after test completes: `await page.close()`
- No fixtures or factories; state is created inline

### Server Tests (`tests/mp-server.mjs`)

**Pattern:**

```javascript
const check = (name, ok, info = '') => { 
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' ' + JSON.stringify(info) : ''}`); 
    if (!ok) failures++; 
};

check('welcome', a.first.t === MSG.WELCOME && a.first.seed === 111, a.first);
```

**Client helper:**

```javascript
function client(hello, url = WS) {
    return new Promise(done => {
        const ws = new WebSocket(url), inbox = [];
        ws.on('message', raw => {
            const m = JSON.parse(raw);
            inbox.push(m);
            if (m.t === MSG.WELCOME || m.t === MSG.REJECT) done({ ws, inbox, first: m });
        });
        ws.on('open', () => ws.send(encode(MSG.HELLO, { v: PROTOCOL_VERSION, ...hello })));
    });
}
```

**Message inspection:**

```javascript
const got = (c, t) => c.inbox.filter(m => m.t === t);  // All messages of type t
const lastSnap = c => got(c, MSG.SNAP).at(-1);          // Last snapshot
const inSnap = (c, id) => lastSnap(c)?.players.find(p => p.id === id);  // Player in last snapshot
```

**Test cleanup:**
- WebSocket connections closed explicitly: `c.ws.close()`
- Server closed: `await srv.close()`
- Waits for room cleanup: `check('roomsCleanedUp', srv.stats().rooms.length === 0)`

## Mocking

**Approach:** No dedicated mocking library; tests manipulate game state directly.

**Patterns:**

**Pause game loop to control time:**

```javascript
state.isPaused = true;  // Freezes real game loop
for (let i = 0; i < 60; i++) simulate(1);  // Advance simulation frame-by-frame
state.isPaused = false;  // Resume if needed
```

**Replace global objects (Playwright injection):**

```javascript
page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { 
        get() { throw new DOMException('denied', 'SecurityError'); } 
    });
});
```

**Inject Math.random seed for determinism:**

```javascript
function instrument(seed) {
    let s = (Number(seed) >>> 0) || 1;
    Math.random = () => { 
        s = (s + 0x6D2B79F5) >>> 0; 
        let t = s; 
        t = Math.imul(t ^ (t >>> 15), t | 1); 
        // ... seedable PRNG
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296; 
    };
}
```

**Monitor Three.js state:**

```javascript
// Track Box3Helper creation count
const Original = THREE.Box3Helper;
let made = 0, disposed = 0;
THREE.Box3Helper = class extends Original { 
    constructor(...args) { 
        super(...args); 
        made++; 
        this.geometry.addEventListener('dispose', () => disposed++); 
    } 
};
```

**What NOT to mock:**
- Don't mock core game modules; import them live via `dynamic import()` inside page.evaluate()
- Don't mock requestAnimationFrame; let the real loop run and read results from the page state
- Tests interact with actual game behavior, not stubbed implementations

## Test Fixtures and Factories

**Test data generation:**
- Entities created inline within test: `const e = enemies[0];`
- Properties modified in-place: `e.parts.forEach(p => { p.position.set(x, y, z); p.userData.hp = 10; });`
- Fixtures defined per-test or as module constants (e.g., `FIXTURE_SEEDS` in placement test)

**Placement test fixture:**

```javascript
const FIXTURE_SEEDS = [1, 2, 3, 7, 42, 1337, 2024, 90210];
// Load map for each seed and validate placement rules
for (const seed of FIXTURE_SEEDS) {
    await page.goto(page.url().replace(/\?.*$/, `?autostart&seed=${seed}`));
    // ...validate map
}
```

**No factory pattern:** Tests create the minimal state needed inline.

## Coverage

**Requirements:** Informal — no coverage threshold enforced

**What's tested:**
- Regression probes focus on specific features and edge cases (§2.1, §5.2, etc. reference design sections)
- Core systems: startup, menus, flight physics, weapons, damage, AI, multiplayer protocol
- Edge cases: out-of-bounds, denied storage, concurrent hits, time-independent cadence
- Performance: frame timing, memory, long tasks, draw call counts

**What's not tested:**
- UI visual appearance (no screenshot comparison)
- Exact animation frame counts (tests use >= / ≤)
- Art assets or network delays
- Browser compatibility (Chrome/Chromium only)

**Test coverage view:**

```bash
npm run test:browser             # Runs all 39 probes
npm run test:browser -- startup  # Run one probe
```

## Async Testing

**Pattern — waiting for game state:**

```javascript
const worldReady = page => page.waitForFunction(async () => {
    const { groundUnits } = await import('./src/entities/registry.js');
    return groundUnits.length > 20;
}, null, { timeout: 60000 });

await worldReady(page);  // Block until world is populated
```

**Pattern — frame-stepping for timing:**

```javascript
const frames = n => new Promise(r => {
    let i = 0;
    const f = () => (++i >= n ? r() : requestAnimationFrame(f));
    requestAnimationFrame(f);
});
await frames(30);  // Wait 30 rendered frames
```

**Pattern — waiting for WebSocket message:**

```javascript
const pong = new Promise(r => a.ws.on('message', raw => {
    const m = JSON.parse(raw);
    if (m.t === MSG.PONG) r(m);
}));
a.ws.send(encode(MSG.PING, { c: 42 }));
const result = await pong;
```

**Pattern — time delays (must not block frame loop):**

```javascript
await new Promise(r => setTimeout(r, 300));  // Non-blocking delay
```

## Error Testing

**Simulating errors:**

```javascript
// Inject a permission error
page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('denied', 'SecurityError'); }
    });
});

// Test runs normally; game must handle the error gracefully
const result = await page.evaluate(async () => {
    // ... game code that accesses localStorage
    return { highScore: state._highScore, shown, pass: !!highScore };
});
```

**Validation errors (server tests):**

```javascript
// Send invalid data and verify rejection
a.ws.send(encode(MSG.STATE, { p: [99999, 0, 0], q: [0, 0, 0, 1] }));
await wait(80);
check('outOfBoundsRejected', inSnap(b, a.first.id)?.p[2] === previousValue);
```

**No try-catch in tests:** Failures are assertion failures, not exceptions.

## Common Test Patterns

**Verify state change:**

```javascript
const before = state.score;
// ... do something
const after = state.score;
return { gained: after - before, pass: after - before === 10 };
```

**Verify count/array length:**

```javascript
const before = groundUnits.length;
killGroundUnit(tank);
const after = groundUnits.length;
return { pass: after === before - 1 };
```

**Verify visual/DOM elements:**

```javascript
const panel = document.getElementById('objective');
const quest = panel.classList.contains('quest') && /QUEST/i.test(panel.innerText);
return { quest, pass: quest === true };
```

**Verify message ordering:**

```javascript
const fires = got(b, MSG.FIRE);
return { 
    pass: fires.length === 2 && fires[0].w === 'missile' && fires[1].w === 'flare' 
};
```

**Deterministic multi-run (sampling different states):**

```javascript
const FIXTURE_SEEDS = [1, 2, 3, 7, 42, 1337, 2024, 90210];
const maps = [];
for (const seed of FIXTURE_SEEDS) {
    await page.goto(`?autostart&seed=${seed}`);
    await worldReady(page);
    const m = await page.evaluate(async seed => { /* ... */ }, seed);
    maps.push(m);
}
return { maps, pass: maps.every(m => m.valid) };
```

## Performance Testing

**Framework:** `tests/perf-bench.mjs` — scripted flight with frame timing instrumentation

**Setup:**

```bash
npm run bench                                    # Default: hover scenario
npm run bench -- --scenario combat --duration 30  # Combat mode, 30 seconds
npm run bench -- --compare "WORKTREE,edc4f4b"    # Compare two commits side-by-side
```

**Metrics collected:**
- Frame intervals (milliseconds between frames)
- Draw call count per frame
- Triangle count per frame
- Long tasks (frame time > 50ms) and their total duration
- WebGL resource counts (buffers, textures, shader programs)
- FPS and frame time percentiles (P50, P95, P99)

**Instrumentation:** Injected before page scripts via `page.addInitScript()`

**Output:** JSON or terminal table with side-by-side comparisons

## Test Isolation

**Page isolation:**
- Each Playwright probe runs in a fresh page (no state carry-over)
- Browser state cleared between probes
- No shared fixtures or beforeEach setup

**Server isolation:**
- Each test creates its own room or uses unique room names
- Rooms cleaned up after test (checked via `srv.stats()`)
- Server closed and port released after tests complete

**No test interdependence:** Any test can run standalone.

---

*Testing analysis: 2026-10-02*
