---
phase: 02-live-on-the-pi
plan: 04
subsystem: infra
tags: [bench, perf_hooks, ndjson, capacity, raspberry-pi, botDirector, micro-benchmark]

requires:
  - phase: 02-live-on-the-pi
    provides: "02-02 server.mjs: startMpServer options, /health proxy-header rule, CLI parseArgs/count pattern, isLoopback"
  - phase: 01-server-run-bots-in-tdm
    provides: "RoomSim (createRoomSim, step, snapshot, clock), BotDirector (BOT_SLOTS), World Manifest upload"
provides:
  - "server/bench.mjs startBench({ sink, intervalMs, sample, ringSize }) → { recordTick, recordRoom, addRoomBytes, rows(since), stop } — row contract kind 'server' (02-05 swarm/report read it)"
  - "startMpServer options bench (function | '-' | file path) and benchTeamSize; CLI --bench <file|-> (env BENCH), --bench-team-size <1..64> (env BENCH_TEAM_SIZE, exit 1 without --bench)"
  - "GET /bench?since=<t>: 200 { rows } only with bench on and no CF-Connecting-IP / X-Forwarded-For; else 404"
  - "tickRoom(room, now): one room's share of the tick, timed per room in bench mode"
  - "createBotDirector(sim, rng, { teamSize }) with tier cycling BOT_SLOTS[i % BOT_SLOTS.length]; room.teamSize from a bench room's first HELLO bts"
  - "server/deploy/pi-health.sh: 1 Hz vcgencmd fallback sampler"
  - "tests/helpers/world.mjs hillyWorld(); tests/sim-bench.mjs CPU micro-benchmark (--quick, --json)"
affects: [02-05 swarm and bench report, 02-07 measurement session, 02-08 caps from measurements]

actuals:
  tokens: 13829
  tasks: 3
  commits: 4
plan_head_before: bf818aea45445d247e7b64f49b0b13a411a45fc0
plan_head_after: ff4425e25cc9587bcee6c287759035d441908a2a

tech-stack:
  added: []
  patterns:
    - "Measurement hooks as optional chaining on a null sampler (bench?.recordRoom(key, performance.now() - r0)): arguments are not evaluated when bench is off"
    - "Platform readings in try/catch returning null (never 0) so an unknown throttle state can fail the capacity gate"
    - "Test-only load settings need two switches (--bench AND --bench-team-size); the CLI refuses the second without the first"

key-files:
  created:
    - server/bench.mjs
    - server/deploy/pi-health.sh
    - tests/helpers/world.mjs
    - tests/sim-bench.mjs
  modified:
    - server/server.mjs
    - server/sim/botDirector.mjs
    - tests/mp-server.mjs
    - tests/mp-sim.mjs

key-decisions:
  - "/bench is routed first in the HTTP handler and answers any direct request (LAN included), not only loopback: the measurement PC reads it over the LAN; anything carrying a proxy header (the tunnel) gets 404"
  - "tick() now calls tickRoom(room, now) per room (the old loop body, return instead of continue) so each room's share can be timed without touching its logic"
  - "tickGapMaxMs is null until two ticks have been seen; loop/tick percentiles are 0 on an empty histogram (an empty IntervalHistogram reports p99 511 ns, so counts are checked first)"
  - "Throttle source order: sysfs get_throttled (hex), else vcgencmd (/usr/bin or /opt/vc/bin) async at most every 5 s with the last answer cached, else null"
  - "The bench room size is fixed by the room's first HELLO only (bts 1..benchTeamSize); out of range is ignored (5 a side), a later HELLO never resizes it"
  - "--bench-team-size given (flag or env) without --bench exits 1; value must be a whole number 1..64"
  - "sim-bench times sim.step(1) + the director's respawns every 3rd step as a room-step, and SNAP building (snapshot, shots, missiles, fx) + encode separately; humans' poses are set each step, outside the timer"

patterns-established:
  - "Bench rows carry counts and timings only; sim-bench's host block is CPU model, arch, cores, RAM, Node version (no host names, users or addresses)"
  - "Shared test worlds live in tests/helpers/ (hillyWorld)"

requirements-completed: [CAP-02, CAP-03, CAP-04]

coverage:
  - id: D1
    description: "Bench mode: one NDJSON row a second with ELU, loop delay, per-tick times and percentiles, tick gap, CPU, memory, app and NIC bytes, temperature, throttle, cpu MHz, counts and per-room tick time and bytes; unknown readings null"
    requirement: CAP-02
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#benchRowsReported"
        status: pass
      - kind: other
        ref: "node server/server.mjs --port 8799 --no-mem --no-geo --bench <file> (3 rows written in 3 s; /bench 200, with cf-connecting-ip 404)"
        status: pass
    human_judgment: false
  - id: D2
    description: "GET /bench?since=<t> answers direct requests only, only in bench mode"
    requirement: CAP-02
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#benchEndpointLocalOnly"
        status: pass
    human_judgment: false
  - id: D3
    description: "Sweep B override: a bench room's first HELLO bts sets up to benchTeamSize pilots a side with cycling tiers; production rooms stay 5 v 5; CLI refuses --bench-team-size without --bench"
    requirement: CAP-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#directorTeamSize"
        status: pass
      - kind: unit
        ref: "tests/mp-sim.mjs#directorDefaultTiers"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#benchTeamSizeOverride"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#benchTeamSizeNeedsBench"
        status: pass
      - kind: other
        ref: "node server/server.mjs --bench-team-size 20 (exit 1)"
        status: pass
    human_judgment: false
  - id: D4
    description: "tests/sim-bench.mjs: deterministic seeded bot workload, µs per room-step / bot-step / SNAP (median of runs), pose checksum, host block"
    requirement: CAP-04
    verification:
      - kind: other
        ref: "node tests/sim-bench.mjs --quick (PASS simBench); --quick --json (one line, deterministic: true)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Pi health readings (temperature, throttle bits, NIC bytes, cpu MHz) are real numbers on the Pi 5 (sysfs get_throttled path assumed, RESEARCH A7) and pi-health.sh works there"
    requirement: CAP-02
    verification: []
    human_judgment: true
    rationale: "Only measurable on the Raspberry Pi; on Windows these read null by design. Checked in the 02-07 measurement session."

duration: 13min
completed: 2026-10-03
status: complete
---

# Phase 2 Plan 04: Measurement instruments Summary

**Server --bench mode writing one NDJSON load row a second (ELU, tick p50/p99/max and gap, CPU, memory, bytes per room, NIC, Pi temperature and throttle bits) with a direct-only GET /bench, a two-switch Sweep B team-size override with cycling bot tiers, and a deterministic seeded CPU micro-benchmark (tests/sim-bench.mjs)**

## Performance

- **Duration:** 13 min
- **Started:** 2026-10-03T19:01:57Z
- **Completed:** 2026-10-03T19:15:00Z
- **Tasks:** 3
- **Files modified:** 8

## Accomplishments
- `server/bench.mjs` samples the event loop, every tick, CPU, memory, app and NIC bytes, Pi health and per-room load once a second into a sink (function, stdout or appended file) and a 600-row ring; null for anything the platform can't tell.
- `server.mjs` hooks (tick per room via `tickRoom`, bytes in `sendRaw`, `recordTick` in `timedTick`) are no-ops without bench; `GET /bench?since=` exists only in bench mode and never through the tunnel; `--bench <file|->`.
- Sweep B: `createBotDirector(sim, rng, { teamSize })` with tiers cycling past five; a bench server (`bench` + `benchTeamSize`) sizes a new room from its first HELLO's `bts` (39 bots with one human at bts 20); production ignores `bts`; `--bench-team-size` without `--bench` exits 1.
- `tests/sim-bench.mjs` times the same seeded workload on any machine. On this PC (Ryzen 5 5600, Node 24.19), the default run measured 18 µs per room-step, 2.25 µs per bot-step and 20.3 µs per SNAP, with a checksum that matched across runs. At `--team-size 20` it measured 178 µs per room-step.
- `server/deploy/pi-health.sh`: a 1 Hz vcgencmd sampler for when the bench rows show `throttled: null`.

## Task Commits

1. **Task 1: Bench mode end to end** - `df077e5` (feat)
2. **Task 2: Sweep B override** - `a108b5b` (test, RED) + `43a9ee6` (feat, GREEN)
3. **Task 3: CPU micro-benchmark** - `ff4425e` (feat)

**Plan metadata:** see the docs(02-04) commit

## Files Created/Modified
- `server/bench.mjs` - startBench sampler, row contract, platform readers (proc/sysfs/vcgencmd)
- `server/server.mjs` - bench / benchTeamSize options, tickRoom, byte and tick hooks, GET /bench, room.teamSize, CLI --bench / --bench-team-size
- `server/sim/botDirector.mjs` - teamSize option, tier cycling
- `server/deploy/pi-health.sh` - fallback vcgencmd sampler (mode 100755, LF via .gitattributes)
- `tests/helpers/world.mjs` - hillyWorld() shared by mp-sim and sim-bench
- `tests/sim-bench.mjs` - the micro-benchmark
- `tests/mp-server.mjs` - benchRowsReported, benchEndpointLocalOnly, benchTeamSizeOverride, benchTeamSizeNeedsBench
- `tests/mp-sim.mjs` - directorDefaultTiers, directorTeamSize; imports hillyWorld

## Decisions Made
See key-decisions in the frontmatter. In short: /bench reads are direct-only (LAN allowed), not loopback-only. A room's size is fixed by its first HELLO. Empty histograms report 0 and the tick gap starts as null. Throttle is read from sysfs first, then vcgencmd (cached, at most every 5 s), else null.

## Deviations from Plan

None. The plan ran as written. Small additions inside the planned files:
- The `botCount` of a room picker entry before its manifest uses `room.teamSize ?? TEAM_SIZE`, so a bench room lists the right bot count.
- The startup banner prints a `bench:` line, marked MEASUREMENT ONLY / TEST ONLY.
- The bench checks also cover `x-forwarded-for` (404), `since` filtering, an out-of-range `bts` (21 gives 5 a side), and a later HELLO that can't resize the room.

**Total deviations:** 0
**Impact on plan:** none

## Issues Encountered
- On Windows, the 20 Hz `setInterval` fires about every 63 ms (timer granularity), so a bench row holds about 16 ticks. That is just inside the planned 15–25 bound for `benchRowsReported`. The check passed on every run, but if a busy Windows machine ever makes it flaky, re-run before treating it as a regression. On the Pi (Linux), rows hold about 20 ticks.
- `process.cpuUsage()` on Windows counts in ~15.6 ms quanta, so a nearly idle test server can report `cpu: 0` for a row. Not a problem on Linux.
- During a manual CLI smoke test I ran a broad `taskkill //F //IM node.exe` with a window-title filter before switching to stopping the process by its port. Node processes were still running afterwards. If any other local Node process (for example a dev server) stopped around 19:08 UTC, that was the cause.

## User Setup Required
None. On the Pi, run `server/deploy/pi-health.sh` only if bench rows show `throttled: null` (02-07).

## Next Phase Readiness
- 02-05 (swarm + report) can read the `kind: 'server'` rows from `--bench` files or `GET /bench?since=`, and drive Sweep B with HELLO `bts` against a server started with `--bench … --bench-team-size N`.
- 02-07 runs `node tests/sim-bench.mjs` (and `--json`) on the PC, the Pi and the rented VPS.
- Open assumption: the Pi 5 sysfs `get_throttled` path (RESEARCH A7). If it is missing and the hardened unit can't reach vcgencmd, `throttled` stays null and pi-health.sh provides the throttle data.

---
*Phase: 02-live-on-the-pi*
*Completed: 2026-10-03*

## Self-Check: PASSED

- Files: server/bench.mjs, server/deploy/pi-health.sh, tests/helpers/world.mjs, tests/sim-bench.mjs present
- Commits: df077e5, a108b5b, 43a9ee6, ff4425e present
- Plan verification: npm run lint clean; npm run test:mp all passed (benchRowsReported, benchEndpointLocalOnly, benchTeamSizeOverride, benchTeamSizeNeedsBench, directorTeamSize, directorDefaultTiers); node tests/sim-bench.mjs --quick PASS simBench; node server/server.mjs --bench-team-size 20 exits 1
