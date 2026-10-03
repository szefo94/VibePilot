---
phase: 02-live-on-the-pi
plan: 05
subsystem: infra
tags: [capacity, swarm, load-test, websocket, bench, report, systemd, raspberry-pi, vps]

requires:
  - phase: 02-live-on-the-pi
    provides: "02-04: server --bench rows (kind 'server'), GET /bench?since=, HELLO bts with --bench-team-size, tests/sim-bench.mjs --json, pi-health.sh"
  - phase: 02-live-on-the-pi
    provides: "02-03: the client the manifest was captured from (POST /world to httpOrigin())"
  - phase: 02-live-on-the-pi
    provides: "02-02: /rooms, --origins, per-IP/total caps (429), production unit flags"
provides:
  - "tests/swarm.mjs: real-protocol load generator (Sweep A/B, hold, forked workers, NDJSON marker/swarm rows, /bench polling, /rooms guard, '<server>' redaction, --smoke, --probe-cap, --poll-only, --self-test [--report])"
  - "scripts/capture-manifest.mjs + tests/fixtures/manifest-tdm-4242.json: the real client's World Manifest (137 KB, hash 15b0a289, 182 units, 10 fields)"
  - "scripts/bench-report.mjs: nearestRankP, fitLine, judgeStep, buildReport, renderMarkdown, parsePiHealth, cli; D-01 constants; capacity-report.md/.json; exit 2 without a held 15-minute hold"
  - "server/deploy/vibepilot-mp-bench.conf: bench-only systemd drop-in"
  - "docs/multiplayer/capacity.md: the bench-session runbook (results added in 02-08)"
affects: [02-06 go-live smoke (swarm --smoke, --probe-cap), 02-07 measurement session, 02-08 caps and VPS table from the report]

actuals:
  tokens: 26500
  tasks: 2
  commits: 3
plan_head_before: 232c23957d1769a096118a8ff632641a47f6687b
plan_head_after: f9c54e6f4b61e2ea5292d921104a04a9f55c72a1

tech-stack:
  added: []
  patterns:
    - "Load generator workers are child_process.fork of the same file (--worker), configured over IPC so no address appears in argv or logs"
    - "Every NDJSON line and console line passes through a redactor that replaces the target's URL, host:port and host name with '<server>'"
    - "Report verdicts are computed over half-open measure windows from marker rows; caps are written only from a held hold of at least 15 minutes"

key-files:
  created:
    - tests/swarm.mjs
    - scripts/capture-manifest.mjs
    - tests/fixtures/manifest-tdm-4242.json
    - scripts/bench-report.mjs
    - docs/multiplayer/capacity.md
    - server/deploy/vibepilot-mp-bench.conf
  modified:
    - .gitignore

key-decisions:
  - "Swarm workers are forked per step and partitioned by room (room i → worker i mod procs); each pushes per-second stats over IPC and the parent writes one row a second from whatever arrived, keeping each worker's latest client/room counts"
  - "A hold run (--hold-min > 0) is its own invocation at a single --humans value (sweep 'hold'), not an automatic re-run at the end of a sweep"
  - "/rooms is checked before every sweep step (not for --smoke or --probe-cap); an unreadable /rooms also stops the sweep (exit 2), since the swarm can't prove nobody is playing"
  - "judgeStep order: no data → generator-bound → clients dropped → broke rules (tick p99, elu, throttled, throttle unknown, all listed); a since-boot-only throttle bit does not break"
  - "Data coverage: server AND swarm rows for ≥ 80 % of the window's seconds; bots > 0 in every server row for sweeps A, B and hold"
  - "Per-room costs fit only held Sweep A/hold steps at the most common per-room value; per-bot cost fits all non-invalid Sweep B steps (a broke step still measures cost); a Sweep B step's load is its measured mean bot count (2·bts − 1)"
  - "Caps use a floor with a 1e-9 allowance for float noise and never go below 0; mean ELU is rounded to 1e-9 so 0.70 exactly holds"
  - "Monthly VPS traffic uses 1 kbit/s for 30 days = 0.324 GB (RESEARCH's '2.6 TB per Mbit/s' is terabits)"

patterns-established:
  - "Tools that touch the owner's server take --url with no default and print '<server>'"
  - "Bench-only deploy files say so in their header and in the runbook teardown, which checks /bench is 404"

requirements-completed: [CAP-01, CAP-03]

coverage:
  - id: D1
    description: "Swarm of real WebSocket clients using src/net/protocol.js (HELLO with the fixture seed, WORLD_HASH, POST /world, STATE 20 Hz, PING, BOT_HIT/FIRE, DOWN), stepped Sweeps A/B and hold with marker rows, per-second client metrics, /bench rows in the same file"
    requirement: CAP-01
    verification:
      - kind: integration
        ref: "node tests/swarm.mjs --self-test (swarmAllWelcomed, swarmWorldsReady, swarmBotsFly, swarmSweepBBots, swarmMarkers, swarmMetrics, swarmServerRows)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Safety and privacy: no default target, '<server>' in every output, /rooms guard before each step"
    requirement: CAP-01
    verification:
      - kind: integration
        ref: "node tests/swarm.mjs --self-test#swarmRedacted; node tests/swarm.mjs (no --url) exits 1 with usage"
        status: pass
      - kind: other
        ref: "manual run against a local --origins server: --smoke (5 PASS incl. smokeOriginRefused 403), --probe-cap 5 --expect-cap 3 with --max-per-ip 3 (PASS)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Captured TDM World Manifest fixture, hash verified against the server's accepted hash; capture is byte-for-byte reproducible"
    requirement: CAP-01
    verification:
      - kind: other
        ref: "node scripts/capture-manifest.mjs (PASS captureManifest, same md5 on two runs)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Report: D-01 verdicts with inclusive thresholds, half-open windows, nearest-rank p99, throttle rules, invalid steps, load ordering, exact fits, floored caps, 2-decimal ratios, VPS tiers ≥ 0, no caps and exit 2 without a held 15-minute hold"
    requirement: CAP-03
    verification:
      - kind: unit
        ref: "node scripts/bench-report.mjs --self-test (reportBoundary, reportThrottle, reportInvalid, reportWindowEdges, reportOrdering, reportFit, reportNoHoldNoCaps)"
        status: pass
      - kind: integration
        ref: "node tests/swarm.mjs --self-test --report#swarmReportRuns"
        status: pass
    human_judgment: false
  - id: D5
    description: "A Pi bench session can be run end to end from docs/multiplayer/capacity.md alone (drop-in, LAN rule, VPS hour, swarm commands, report, teardown)"
    requirement: CAP-03
    verification: []
    human_judgment: true
    rationale: "Backstop truth: only the owner's 02-07 session on the real Pi, tunnel and rented VPS proves the runbook complete"

duration: 24min
completed: 2026-10-03
status: complete
---

# Phase 2 Plan 05: The swarm and the capacity report Summary

**A multi-process load generator of real protocol clients that fills the Pi room by room with the captured TDM manifest, and a report that turns its NDJSON into D-01 verdicts, per-room/per-bot costs, caps and a VPS table. It refuses to output caps without a held 15-minute hold.**

## Performance

- **Duration:** 24 min
- **Started:** 2026-10-03T19:17:23Z
- **Completed:** 2026-10-03T19:41:00Z
- **Tasks:** 2
- **Files:** 7 (6 created, 1 modified)

## Accomplishments

- `tests/swarm.mjs` runs Sweep A (humans over rooms of `--per-room`, bots filling each room to 5 v 5), Sweep B (one human, `bts = bots/2`) and a `--hold-min` run. Each step is warm-up, measure and cool-down, with start and end markers. Each client flies a validated circle above the fixture's highest terrain (58.5) at about 28.8 u/s. It pings, shoots enemy bots in reach (bullets about 2 per second, a missile pair every ~8 s), takes BOT_FIRE damage and sends DOWN. Rows give SNAP inter-arrival p50/p99/max, RTT, rejects, corrections, closes, reconnects, refusals, bytes in, bot hits, downs, bots seen and moving, worlds ready, and the generator's ELU.
- Safety: `--url` is required and has no default. `/rooms` is checked before every step. Every printed or written line is redacted to `<server>`. `--smoke` and `--probe-cap` are ready for go-live (02-06). `--poll-only` records `/bench` for the internet run.
- `tests/fixtures/manifest-tdm-4242.json`: 137,124 bytes, hash `15b0a289`, captured from headless Chrome through `scripts/capture-manifest.mjs`. The capture is reproducible (identical md5 on a second run).
- `scripts/bench-report.mjs`: `judgeStep`, `buildReport`, `renderMarkdown` and `cli`, with all seven behaviour checks passing. Output is `capacity-report.md` + `.json`. It exits 2 when no hold held, unless `--allow-no-hold`.
- `server/deploy/vibepilot-mp-bench.conf` (LAN bind, no connection caps, 400 rooms, `--bench /var/lib/vibepilot/bench.ndjson --bench-team-size 64`, `MemoryMax=infinity`, `PrivateDevices=false`, `SupplementaryGroups=video`) and the `docs/multiplayer/capacity.md` runbook (method, step by step, teardown, report commands, and a Results heading for 02-08).

## Task Commits

1. **Task 1: Swarm end to end (tracer)** - `c2333b0` (feat). The tracer gate re-ran lint, the capture and `swarm --self-test` (8/8 PASS) before expanding.
2. **Task 2: Report, runbook, drop-in (TDD)** - `c54601c` (test, RED: 7/7 FAIL on stubs), then `f9c54e6` (feat, GREEN: 7/7 PASS, swarmReportRuns PASS)

**Plan metadata:** see the docs(02-05) commit

## Files Created/Modified

- `tests/swarm.mjs` - the swarm: clients, workers, steps, rows, smoke, cap probe, self-test (+ `--report`)
- `scripts/capture-manifest.mjs` - captures the browser's POST /world body and verifies its hash
- `tests/fixtures/manifest-tdm-4242.json` - the real TDM World Manifest for seed 4242
- `scripts/bench-report.mjs` - verdicts, costs, limits, VPS table, Markdown/JSON, CLI, self-test
- `docs/multiplayer/capacity.md` - the measurement runbook
- `server/deploy/vibepilot-mp-bench.conf` - the bench-only systemd drop-in
- `.gitignore` - `.planning/phases/02-live-on-the-pi/bench/*.ndjson` and `*.log`

## Decisions Made

See key-decisions in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Swarm stats went to a detached object**
- **Found during:** Task 1 (first self-test: swarmBotsFly and swarmMetrics FAIL, snapGapP99Ms null)
- **Issue:** Each worker replaced its per-second stats object, but the clients kept writing to the first one.
- **Fix:** One shared stats object, reset in place after every report. The parent keeps each worker's latest client/room counts and skips a row when no worker has reported.
- **Files modified:** tests/swarm.mjs
- **Commit:** c2333b0

**2. [Rule 1 - Bug] Wrong expected values in two RED checks**
- **Found during:** Task 2 (before the RED commit)
- **Issue:** My expected ramRooms (254) and MemoryMax (200/150) were arithmetic slips. The correct values are floor(920/3.5) = 262 and ceil(1.5 × 97.5 / 50) × 50 = 150, with max-old-space 112.
- **Fix:** Corrected in the RED commit, before any implementation existed.
- **Commit:** c54601c

### Additions inside the planned files

- Swarm: `--smoke-s` (smoke length, default 30), `--duration-min` (for `--poll-only`), and extra row fields (`refused`, `downs`, `snapBots`, `botMoves`, `worldsReady`, `uploadFails`). Sweep B markers also carry the requested `bots`.
- Report: also exports `renderMarkdown`, `parsePiHealth` and `cli`. Adds `DATA_COVERAGE` (0.8), `THROTTLE_MATCH_MS` (2000) and `VPS_TIERS`. Lists every broken rule (`broke (tick p99, elu)`), adds an 'invalid (clients dropped)' verdict (rejects/closes during measure), and gives each VPS row a low/high ±20 % band.
- `tests/swarm.mjs` already contained `--report` in the Task 1 commit (it imports bench-report lazily). It only ran green once Task 2 landed.

**Total deviations:** 2 auto-fixed (both Rule 1)
**Impact on plan:** none on scope; all checks and acceptance criteria pass.

## Issues Encountered

- **Combat on the hot path is intermittent.** The swarm only shoots a bot within bullet reach (536 units), and the bots don't seek out circling humans much. In a 90 s local run, about 15 % of seconds had hits, and no client was shot down. The server's bot-vs-bot combat and the players' movement still load the sim fully, but player hit checks are a small share. If 02-07 wants more of them, steer the circles towards the nearest enemy bot.
- On Windows, timer granularity gives about 16 SNAP/s (smoke threshold 15 still passes; on the Pi it is 20). Throttle is unknown on Windows, so every local step judges `broke (throttle unknown)`, as designed.
- The server's bench rows count all rooms, so the step table's Bots/RSS columns are server-wide. Rooms from a previous step that hasn't timed out yet (cool-down 30 s = room TTL 30 s) can show up for a moment.
- `.gitattributes` forces LF only for `*.sh`/`*.service`. The new `.conf` is stored as LF in git and checked out LF on the Pi, so nothing changes there.

## Known Stubs

None. The "Results" heading in `docs/multiplayer/capacity.md` intentionally says that 02-08 adds the measured numbers.

## User Setup Required

None now. The bench session itself (02-07) is the owner's: the drop-in, the LAN ufw rule, Bot Fight Mode, the Hetzner CX33 + CAX11 hour, and iperf3. The steps are in `docs/multiplayer/capacity.md`.

## Next Phase Readiness

- 02-06 can use `node tests/swarm.mjs --url wss://<server>/ --smoke` and `--probe-cap 8 --expect-cap 6` after go-live.
- 02-07 follows `docs/multiplayer/capacity.md`. Open: the swarm's hit rate (see Issues), and whether a LAN PC drives enough clients (generator-bound steps are flagged invalid, so add `--procs` or use the CX33).
- 02-08 takes caps from `capacity-report.json` → `limits` (null unless a 15-minute hold held).

## Self-Check: PASSED

- Files: tests/swarm.mjs, scripts/capture-manifest.mjs, tests/fixtures/manifest-tdm-4242.json, scripts/bench-report.mjs, docs/multiplayer/capacity.md, server/deploy/vibepilot-mp-bench.conf present; .gitignore ignores the bench NDJSON/log (git check-ignore)
- Commits: c2333b0, c54601c, f9c54e6 present
- Plan verification: `npm run lint` clean; `node scripts/bench-report.mjs --self-test` 7/7 PASS; `node tests/swarm.mjs --self-test --report` 9/9 PASS; capture PASS; `npm run test:mp` all passed
- Acceptance: fixture mode tdm / seed 4242; protocol import 1, PROTOCOL_VERSION 2, address-print grep 0; no-url exit 1; IPv4 grep on capacity.md 0; drop-in has --bench-team-size; TICK_P99_MAX_MS = 25 and ELU_MAX = 0.70 defined
