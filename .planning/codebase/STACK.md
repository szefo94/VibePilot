---
last_mapped_commit: f79825d8e3955f7f65cf46ddf0dcbf1322953c1d
last_mapped_at: 2026-10-02
---
# Technology Stack

**Analysis Date:** 2026-10-02

## Languages

**Primary:**
- JavaScript (ES2022) — All game code, server, tests, scripts. Native ES modules with no build step.

## Runtime

**Environment:**
- Node.js 24 LTS (`engines: ">=24"`; required for the multiplayer server and every test suite)

**Package Manager:**
- npm
- Lockfile: `package-lock.json` present

## Frameworks

**Graphics & Rendering:**
- Three.js r164 — Vendored as `three.module.min.js` (ES module build). Entry: `src/core/three.js` publishes global `THREE`.

**Networking:**
- ws ^8.22.0 — WebSocket server and client for real-time multiplayer synchronization. Used in `src/net/net.js` and `server/server.mjs`.

**Testing:**
- Playwright Core ^1.63.0 — Browser automation for testing. Used in `tests/mp-browser.mjs` and `tests/browser-probes.mjs`.

**Development & Build:**
- ESLint ^10.10.0 — Code linting
- @eslint/js ^10.0.1 — ESLint recommended config
- globals ^17.12.0 — Global variables for ESLint (browser, node)

## Key Dependencies

**Runtime (Production):**
- **ws** ^8.22.0 — WebSocket communication for multiplayer. Critical for client-server sync and room management.
- **selfsigned** ^5.5.0 — Self-signed TLS certificate generation for HTTPS/WSS. Used in `server/cert.mjs` for local HTTPS support via `--tls` flag.

**Development:**
- **Playwright Core** — Browser testing automation. Required for `npm run test:browser` and `npm run test:mp-browser` to validate game in headless Chrome.

## Configuration

**Build:**
- No build step. Files served directly:
  - HTML entry: `index.html`
  - CSS: `style.css` (inline-linked, no @import to avoid render blocking)
  - JS entry: `src/main.js` (ES module, loaded by `<script type="module">`)
  - Vendored Three.js: `three.module.min.js`

**Linting:**
- `eslint.config.js` — Flat ESLint config (ES2022)
  - Browser code (`src/**/*.js`): ES2022 modules, browser globals + THREE
  - Server/test code (`server/**/*.mjs`, `tests/**/*.mjs`): Node.js globals
  - Ignored: `three.module.min.js`, `node_modules/`

**Environment:**
- Environment variables (optional, for server):
  - `PORT` (default 8787)
  - `HOST` (default 127.0.0.1)
- Command-line flags override env vars: `--port`, `--host`, `--tls`, `--tls-cert`, `--tls-key`, `--origins`, `--public`, `--no-geo`, `--no-mem`, `--trust-proxy`, `--help`
- No .env file used; configuration via CLI or env vars only

## Platform Requirements

**Development:**
- Node.js 24 LTS (24 or newer)
- npm (or compatible package manager)
- Bash or PowerShell for scripts

**Browser (Client-side):**
- WebGL support (Three.js renderer)
- ES2022 module support (native `import`)
- LocalStorage for settings persistence
- Gamepad API (optional, for controller support)
- Fetch API (client-side, for room picker)

**Production (Server):**
- Node.js 24 LTS runtime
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

---

*Stack analysis: 2026-10-02*
