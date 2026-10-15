# Project Research Summary

**Project:** VibePilot
**Domain:** Browser 3D arcade flight-combat game (vanilla JS + Three.js r164) with a Node `ws` multiplayer server on a home Raspberry Pi 5
**Researched:** 2026-10-02
**Confidence:** MEDIUM-HIGH

## Executive Summary

This milestone is mostly refactoring and game design, not new technology. The existing game already has the flight model, weapons, world, bosses, TDM with host-run bots, and touch/tilt controls. What it lacks is a reason to come back (persistent progression, a campaign, complete match loops) and a multiplayer architecture that scales independently of whoever happens to host the room.

The recommended approach is to extract a DOM-free simulation layer (`src/sim/`) on `master` first, so the same bot brain runs in the browser (single-player Ace Hunt) and on the server (multiplayer bots). Three.js r164 math already runs headless in Node (tested); the blocker is the import graph — `rival.js` pulls in `core/scene.js`, which creates a WebGLRenderer at import time, and keeps module-level singletons. Server bots then make every MP mode (TDM, CTF, co-op waves) server-owned, with a generic match lifecycle on top. On the client side, a single versioned profile store underpins pilot rank, cosmetic unlocks, campaign progress and control presets.

Key risks: doing the shared-code refactor on the wrong branch (breaks the one-way master → multiplayer merge), bot behaviour drifting when stepped at the server tick rate, home upload bandwidth (likely the first capacity limit, before CPU or RAM), the TLS/WSS requirement (GitHub Pages is HTTPS, so browsers block `ws://` and self-signed certs), and the localStorage origin split between Pages and the Pi.

## Key Findings

### Recommended Stack

Almost no new dependencies. See [STACK.md](STACK.md).

**Core technologies:**
- **Node 24 LTS** (pinned via NodeSource `setup_24.x`, not `setup_lts.x`): server runtime on the Pi and dev PC — Node 18 is EOL and blocks the Playwright suites (backlog H1).
- **Caddy 2.11.x**: TLS front on the Pi — automatic certificates (Let's Encrypt IP certs with the `shortlived` profile if the IP is static; DuckDNS name if dynamic; Cloudflare Tunnel / Tailscale Funnel if behind CGNAT).
- **Built-in Node APIs**: `perf_hooks` (event-loop utilisation, loop delay), `process.cpuUsage/memoryUsage`, `--cpu-prof`, `node:test`, `worker_threads` (only if benchmarks demand sharding).
- **Custom swarm load-tester**: `ws` + the real `src/net/protocol.js`, run from another machine — not Artillery/k6.
- **localStorage** (not IndexedDB): one versioned JSON key, migrations, `.bak` copy, `navigator.storage.persist()`, export/import code — Safari's 7-day eviction hits both stores equally.
- **No input library**: Pointer Events for the pad, `devicemotion` gravity vector for tilt (already implemented in `src/ui/touch.js`), iOS `requestPermission()` from a tap.

Note: STACK.md calls the protocol binary; it is JSON (`encode = JSON.stringify`). Payload shrinking belongs in protocol v12.

### Expected Features

See [FEATURES.md](FEATURES.md). Loop targets: first flight within 60 s of load; feedback every 30–90 s; MP matches 6–10 min (score or time limit, sudden death); 15–20 s results then auto-next; campaign missions 4–10 min; co-op runs 8–12 min; sessions ~20–30 min; losing still pays XP.

**Must have (table stakes):**
- Profile store (versioned, persisted, exportable) — foundation for every "come back" feature
- Generic match lifecycle: warmup → live → results (itemised XP, medals) → auto-next, fixed mode rotation
- Server bots with a skill spread per team (1 ace / 2 average / 2 weak), labels, and a cap on bots chasing one human
- CTF: fly-through pickup (30–80 unit radius), carrier handicap + radar visibility, dropped flag falls and auto-returns after 30 s, bot roles, first to 3 or 10 min, stalemate breaker
- Co-op waves: 5–8 waves + Freaky boss finale, team respawn pool as the lose condition, player-count scaling, grade
- Persistent pilot rank with ~15–20 cosmetic unlocks and lifetime stats — cosmetic only; in-match levels keep resetting
- Campaign v1: 3 chapters × 3–4 missions, radio-text story, 3-star grades, retry, checkpoints, saved progress
- Mobile presets (Arcade stick, Tilt, Pro dual) with sliders; default chosen by real-phone tests
- PC: point-and-fly mouse mode if missing, key rebinding, gamepad sliders, first-flight hint

**Should have (differentiators):**
- Mid-air flag catch in CTF
- Medals on the results screen
- Rival nemesis memory, daily sortie (v1.x)

**Defer (v2+):**
- Co-op campaign missions, sidegrade airframes, accounts/cloud save, more modes (Keep Away, Base Defence, FFA), mode vote, quick-chat, drag-to-place touch editor

**Anti-features:** persisting stat-boosting levels (unfair in MP, breaks boss tuning, trivially cheatable), silent rubber-banding, portrait-mode HUD.

### Architecture Approach

See [ARCHITECTURE.md](ARCHITECTURE.md). Bots fly with the ace code inside `rival.js` (not `flight.js`, which is player-input flight and stays client-only). That code becomes a pure "brain" in `src/sim/` that steps one ace and returns intents; `rival.js` becomes a thin single-player adapter and the server gets its own adapter. The server steps bots at 60 Hz fixed sub-steps inside a 20 Hz broadcast tick, and bots ride in the regular room SNAP. Terrain comes from a **World Manifest** uploaded by the first client over HTTP (heightfields, ~70–160 KB) and verified by hash from every client; client and server share `heightField.js`. Each mode becomes a server plugin driven by one room state machine.

**Major components:**
1. `src/sim/` (ace brain, ace missile, combat rules, heightField, per-room rng) — shared, DOM-free, lint-guarded, Node-tested
2. Server split: room / world (manifest) / modes (`modes/*.mjs`) / bots, protocol v12
3. Authority boundary: server owns bots, scoring, flags, match state; players stay client-authoritative for their own plane with server validation; host keeps Freaky bosses and moving enemy air units (deferred), bot base-farming dropped until the server owns unit HP
4. Hit flow: bot → player rolled by skill on the server (`BOT_FIRE`); player → bot sent to the server with damage caps, checked against a short history of bot positions; kill credit from the server's last-hit record
5. Client: `bots.js` reduced to display/proxy; `profile.js`, `campaign.js` (mission scripts fed to `quests.js`, fixed seeds), `controlPresets.js`

### Critical Pitfalls

See [PITFALLS.md](PITFALLS.md) (17 total).

1. **Refactor on the wrong branch / forked server AI** — extract `src/sim/` on `master`, merge into `multiplayer`; enforce with ESLint `no-restricted-globals/imports` and a headless import test.
2. **Bot drift at the server tick rate** — "one shot per update" logic cuts firepower at 20 Hz; step at 60 Hz fixed sub-steps and add a parity test against the browser.
3. **"Host leaves" not actually fixed** — moving only bots leaves bosses and world units on the host; document the limit and plan the later move of unit HP.
4. **TLS/WSS and origins** — HTTPS Pages can't talk to `ws://` or self-signed certs; check static vs dynamic IP vs CGNAT first. Serving MP from the Pi splits localStorage from single-player, so prefer serving both modes from Pages connecting to `wss://<pi-host>`.
5. **Capacity mis-measured** — the limit is home upload bandwidth and one core, not RAM; measure p99 tick time and loop delay over 15+ min with real clients from another machine, bots fighting, temperature logged; idle rooms with no humans must pause simulation.

## Implications for Roadmap

Suggested structure (12 phases; a server track on `multiplayer` and a client track on `master` can run in parallel).

### Phase 1: Headless sim core (master)
**Rationale:** Server bots, the benchmark, CTF and co-op all depend on it.
**Delivers:** `src/sim/` (ace, aceMissile, combatRules, heightField, rng), `rival.js` as adapter, lint guard, headless Node test, same-seed single-player regression check.
**Avoids:** Pitfalls 1 and 2.

### Phase 2: Hosting, TLS and origin decision
**Rationale:** Blocks real-device testing (tilt needs HTTPS) and decides where saves live.
**Delivers:** IP type check, Caddy + certificate route, Node 24 on Pi and PC, per-IP caps, decision on serving the MP client from Pages.
**Avoids:** Pitfall 4.

### Phase 3: Profile store (master)
**Rationale:** Rank, unlocks, campaign and presets all write to it.
**Delivers:** versioned key, migrations, clamping, `.bak`, `persist()`, export/import, `node:test` coverage.

### Phase 4: Server foundation and World Manifest
**Delivers:** `server.mjs` split into room/world/modes, fixed-step loop, manifest upload + hash check, `heightAt` parity.

### Phase 5: Server-authoritative bots (protocol v12)
**Delivers:** server bots, server-side hit/kill attribution, host bot path removed, skill spread and labels, aggro cap, idle-room pause; tests for host-leave survival and 60 Hz parity.
**Implements:** components 2–4.

### Phase 6: Capacity benchmark on the Pi
**Delivers:** swarm tool, bench metrics, sim micro-benchmark on PC/Pi/rented VPS, bot cap from data, VPS tier table as min(CPU, RAM, bandwidth).
**Avoids:** Pitfall 5.

### Phase 7: Match loop and rotation
**Delivers:** room state machine, results screen with itemised XP feeding the profile, medals, rejoin tokens, mode rotation.

### Phase 8: Capture the flag
**Delivers:** server flag state machine, carrier handicap, mid-air catch, auto-return, stalemate breaker, bot roles.

### Phase 9: Co-op waves
**Delivers:** waves with scaling, respawn-pool lose condition, Freaky boss finale (host-run, documented limit), grade.

### Phase 10: Single-player campaign (master)
**Delivers:** quest-script seam, mission data, chapters, stars, retry, checkpoints, boss tuning (backlog P1.2b).

### Phase 11: Mobile and PC controls (master, needs HTTPS from Phase 2)
**Delivers:** presets + sliders, real-phone default, tilt validation, iOS permission/safe-area handling, point-and-fly check, rebinding.

### Phase 12: Backlog polish and docs
**Delivers:** remaining BACKLOG.md P2/P3 items (reduced motion, loading/first run, sharing, settings audit, file splits, docs sync, test gaps).

### Phase Ordering Rationale
- `src/sim/` precedes everything server-side; server bots precede the benchmark (nothing to measure otherwise) and the modes (otherwise they're built on host bots and ported later).
- The profile store precedes the results screen and campaign because both write to it.
- Client-track phases (3, 10, 11) only touch `master` and can run alongside the server track.
- The hosting decision comes early because it gates phone testing and the save origin.

### Research Flags
Need deeper research during planning:
- **Phase 1:** untangling `rival.js` singletons and imports without changing single-player behaviour
- **Phase 2:** depends on the owner's actual connection type
- **Phase 5:** lag-compensated hit checks and tick parity
- **Phase 8:** bot objective play in CTF
- **Phase 11:** iOS/Android motion APIs and preset tuning

Standard patterns: Phases 3, 4, 6, 7, 10, 12.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | MEDIUM-HIGH | Versions from npm/official docs; headless Three.js tested; Pi TLS untested on the real device |
| Features | MEDIUM | Several competitors and design sources agree; numbers are starting points for playtests |
| Architecture | HIGH (structure) / LOW (capacity) | Read from source; per-bot cost on the Pi estimated (~0.1–0.2 % of a core per bot at 60 Hz) |
| Pitfalls | MEDIUM | Code-derived items HIGH; hosting/platform facts cross-checked |

**Overall confidence:** MEDIUM-HIGH

### Gaps to Address
- **Home IP type** (static / dynamic / CGNAT) and **upload speed**: unknown — check at the start of Phase 2. The ISP is not known (PITFALLS.md assumed Orange Poland; unverified).
- **Pi RAM and Node version**: unknown — record in Phase 2.
- **MP client on Pages** (one save origin) vs split saves: owner decision before Phase 2.
- **Terrain approach**: manifest (chosen) vs regeneration with checksum — confirm when planning Phase 4; check WebKit/Firefox hash parity.
- **Owner decisions**: TDM limit (25 vs first to 30 or 8 min), in-match level power in TDM/CTF (keep / cap / remove), landscape-only on phones, default mobile preset (after real-phone tests).
- **Measured only**: per-bot CPU on the Pi, real upload bandwidth, whether `permessage-deflate` pays off.

## Sources

### Primary (HIGH confidence)
- VibePilot source and `.planning/codebase/` — module coupling, protocol, bot flow, tilt implementation
- Local tests — Three.js r164 imported and exercised in Node 18
- npm registry, Node.js release schedule, ws README — versions, perf_hooks, compression cost
- MDN / WebKit storage policy — 7-day eviction, `storage.persist()`

### Secondary (MEDIUM confidence)
- Let's Encrypt IP-certificate GA (2026-01-15) and Caddy 2.11 docs — IP certs, `shortlived` profile
- caniuse / Apple docs — DeviceMotion permission, iOS fullscreen and orientation limits
- Ace Combat, War Thunder arcade, Crimson Skies, Sky Gamblers, Krunker, Halo Infinite bot changes — feature conventions
- accelbyte.io, purrnet.dev — server authority and "favour the shooter" lag compensation

### Tertiary (LOW confidence)
- Match-length, CTF radius/timer and co-op scaling numbers — tune by playtest
- Pi vs VPS CPU ratios (Geekbench) — replace with the measured micro-benchmark
- dsim PR #103 — single anecdote on worker-thread rooms

---
*Research completed: 2026-10-02*
*Ready for roadmap: yes*
