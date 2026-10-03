---
phase: 01-server-run-bots-in-tdm
plan: 09
subsystem: docs
tags: [docs, multiplayer, node-24, protocol-v12, world-manifest, server-bots, tdm]

requires:
  - phase: 01-04
    provides: "protocol v12, World Manifest, POST /world and its limits"
  - phase: 01-05
    provides: "RoomSim / BotDirector, BOT_SLOTS, MAX_CHASERS, BOT_HIT_* constants, 60 Hz fixed steps"
  - phase: 01-06
    provides: "server bots in TDM rooms, BOT badge + stars, emptyRoomTtlMs (30 s)"
  - phase: 01-07
    provides: "server bot fire, BOT_HIT_WINDOW_MS 100, PLAYER_HIT_R 5.3, last-hit kill credit, flare budget, ghosts"
  - phase: 01-08
    provides: "server-owned unit HP (UNIT_HIT hp to everyone, WELCOME.unitHp), SNAP.fx, bot relays from 'b:<name>'"
provides:
  - "docs/multiplayer/test-1-two-tabs.md: Node.js 24 LTS; shared-skies part on ?mp=skies; a team deathmatch section against server bots with the host-leave step (close the first tab) and the empty-room TTL"
  - "MULTIPLAYER.md: shared src/sim brain and server/sim architecture, state ownership, protocol v12 message table, HTTP endpoints incl. POST /world limits, server-bot constants, Phase 1 log"
  - "docs/multiplayer/game-modes.md: TDM bots are server-run (1 ace / 2 average / 2 weak, BOT badge + ★ stars, callsigns, 3 s respawn, max 2 on one human); pvp/coop aces still host-run"
  - "Node.js 24 LTS in the quick start, the Pi setup and .planning/codebase/STACK.md"
affects: [Phase 2 Pi benchmark docs, Phase 3 match lifecycle docs, Phase 4 pvp/coop server aces]

actuals:
  tokens: 13540    # chars/4 over git diff 9f6d171..07f845a (both task commits)
  tasks: 2
  commits: 2       # MEASURED: git rev-list --count 9f6d171..HEAD before the docs commit
plan_head_before: 9f6d171195b9d1ae014ee3012ccb78cacb7899bf
plan_head_after: 07f845a94ed814b5c60c640f077546b1daf82811

tech-stack:
  added: []
  patterns:
    - "Docs describe built behaviour from the code and the 01-04..01-08 SUMMARYs, with every number copied from the defining module"

key-files:
  created:
    - "C:/Programowanie/VibePilot/.planning/phases/01-server-run-bots-in-tdm/deferred-items.md"
  modified:
    - "C:/Programowanie/VibePilot/docs/multiplayer/test-1-two-tabs.md"
    - "C:/Programowanie/VibePilot/docs/multiplayer/server-hosting-quick-start.md"
    - "C:/Programowanie/VibePilot/docs/multiplayer/server-setup-raspberry-pi.md"
    - "C:/Programowanie/VibePilot/.planning/codebase/STACK.md"
    - "C:/Programowanie/VibePilot/MULTIPLAYER.md"
    - "C:/Programowanie/VibePilot/docs/multiplayer/game-modes.md"

key-decisions:
  - "The two-tab test's shared-skies checklist now uses ?mp=skies explicitly, because a plain ?mp opens team deathmatch since protocol v11; the server-bot checks got their own section (room bots) instead of one bullet"
  - "MULTIPLAYER.md documents emptyRoomTtlMs as a startMpServer option (default 30000, tests pass 0); it has no CLI flag"
  - "The server-bot constants table copies the values from the code (roomSim, combat, botDirector, server.mjs) with the reason recorded by each plan, so Phases 2-4 have one place to look"

patterns-established:
  - "Multiplayer docs name the defining module next to each protocol constant"

requirements-completed: [HOST-05]

coverage:
  - id: D1
    description: "Node.js 24 LTS in the multiplayer docs and the stack note; no Node 18 left (HOST-05, multiplayer side)"
    requirement: HOST-05
    verification:
      - kind: other
        ref: "Task 1 <verify>: grep -c 'Node.js 18' (0), grep 'Node.js 24' in test-1 and quick start, ! grep '18+' STACK.md — exit 0"
        status: pass
      - kind: other
        ref: "grep -rn 'Node.js 18|Node 18|18+' MULTIPLAYER.md docs/multiplayer/ .planning/codebase/STACK.md — no match"
        status: pass
    human_judgment: false
  - id: D2
    description: "The two-tab test walks a tester through a TDM match against server bots, including closing the first tab (host leave) and the 30 s empty-room TTL"
    requirement: HOST-05
    verification:
      - kind: other
        ref: "Task 1 <verify>: grep -qi 'close the first tab' docs/multiplayer/test-1-two-tabs.md — exit 0"
        status: pass
    human_judgment: true
    rationale: "Whether a tester can actually follow the steps and sees the expected results (BOT-01 as a manual check) needs a person running the test on Node 24"
  - id: D3
    description: "MULTIPLAYER.md and game-modes.md describe the server-run TDM bots, the World Manifest, POST /world and protocol v12, with the recorded constants"
    verification:
      - kind: other
        ref: "Task 2 <verify>: World Manifest, POST /world, server/sim, WORLD_HASH, v12 in MULTIPLAYER.md; BOT and ★ in game-modes.md — exit 0"
        status: pass
      - kind: other
        ref: "git diff --name-only HEAD~2 -- src server tests — empty (docs only)"
        status: pass
    human_judgment: true
    rationale: "Accuracy and readability of prose docs against the code is a reviewer judgement; the greps only prove the required terms are present"

duration: 281min
completed: 2026-10-03
status: complete
---

# Phase 1 Plan 09: Multiplayer docs for server-run TDM bots and Node 24 Summary

**The multiplayer docs now match what Phase 1 built. Node.js 24 LTS is the requirement everywhere. The two-tab test gained a team deathmatch section against the server's bots, ending with "close the first tab" and the 30 s empty-room TTL. MULTIPLAYER.md explains the shared `src/sim` brain, `server/sim` and the World Manifest, and has a protocol v12 reference: the new messages, `POST /world` limits and the measured bot constants (`MAX_CHASERS` 2, `BOT_HIT_WINDOW_MS` 100, hit caps). game-modes.md says TDM bots are server-run, and pvp/co-op aces are still flown by the host.**

## Performance

- **Duration:** 281 min wall clock (start 2026-10-02T23:22:11Z, end 2026-10-03T04:03Z, measured; most of it was idle time between tool calls, not work)
- **Tasks:** 2
- **Files modified:** 7 (1 created, 6 modified)

## Accomplishments

- **`docs/multiplayer/test-1-two-tabs.md`:**
  - Needs Node.js 24 LTS. The startup banner example matches the current server.
  - The shared-skies checklist uses `?mp=skies`, because a plain `?mp` has opened team deathmatch since v11.
  - The new section 5 runs a team deathmatch against server bots. It checks:
    - the roster and the bot tiers;
    - that both windows see the same bots, each with a BOT badge and stars;
    - that bots fire, that at most 2 chase one player, and that bots respawn after 3 s;
    - that bots farm the bases and unit HP matches in both windows;
    - **close the first tab**: the bots keep flying and the score keeps counting;
    - the 30 s paused empty room, the `↺ … resumes` and `✕ … closed (empty)` log lines.
  - Troubleshooting covers a map mismatch and a missing World Manifest.
- **Quick start and Pi setup:** Node.js 24 LTS. The quick start also says that the server flies the TDM bots, and that the world upload is automatic and only logged when it fails.
- **`.planning/codebase/STACK.md`:** Node.js 24 LTS in Runtime and in Platform Requirements.
- **`MULTIPLAYER.md`:**
  - §1–§2: the TDM goal and a fifth branch rule (`src/sim` and the other shared folders change on master only, and aceTrace must stay exact). The seams table gains a `src/sim` row.
  - §3: the protocol v12 lines in the diagram, and a new "Server-run bots" section: one brain, the World Manifest steps, the `server/sim` file table, timing, bot behaviour, fairness, what browsers do, and empty rooms.
  - §4: who owns what. The server owns the TDM bots, the room world, unit HP and the last-hit record. pvp/coop aces stay host-run.
  - §5–§6: a Phase 1 checklist, including the human checks still open, and the current test suites.
  - §7: the v12 message table (WORLD_HASH/NEED/OK/BAD, BOT_ROSTER, SNAP bots/m/sh/fx, WELCOME world/bots/unitHp, BOT_HIT p, BOT_FIRE, BOT_DOWN, DOWN, UNIT_HIT hp to everyone and `from: 'b:<name>'`, FIRE tb), the HTTP endpoints with the `POST /world` answers and limits, the server-bot constants, `emptyRoomTtlMs`, and the new files.
  - §8: a dated Phase 1 log entry.
- **`docs/multiplayer/game-modes.md`:**
  - TDM bots are server-run: 1 ace / 2 average / 2 weak, BOT badge with ★ stars, random callsigns, at most 2 on one player, the 100 ms fairness rule, server-kept unit HP, 3 s respawn at the same level, and a fresh match at level 1. They survive the host leaving, and an empty room waits 30 s.
  - Difficulty: TDM bots always fly at Normal.
  - The host section is limited to the pvp/co-op aces, the story and the moving units.

## Task Commits

1. **Task 1: Node 24 two-tab test with the host-leave step (tracer)**, `6ef86ea` `docs(mp): Node 24 and the server-bot two-tab test`. Tracer gate: the `<verify>` command passed on the committed tree (exit 0) before Task 2 started.
2. **Task 2: MULTIPLAYER.md and game-modes.md for server-run bots, protocol v12 and the World Manifest**, `07f845a` `docs(mp): server-run TDM bots, protocol v12, World Manifest`.

**Plan metadata:** the docs commit on `multiplayer` (docs(01-09)).

## Files Created/Modified

- `docs/multiplayer/test-1-two-tabs.md`: Node 24, skies part on `?mp=skies`, the TDM server-bot section with the host-leave step and empty room
- `docs/multiplayer/server-hosting-quick-start.md`: Node 24, server-run bots, a row about the world upload
- `docs/multiplayer/server-setup-raspberry-pi.md`: `node -v` should show v24
- `.planning/codebase/STACK.md`: Node.js 24 LTS
- `MULTIPLAYER.md`: §1–§8 as above
- `docs/multiplayer/game-modes.md`: server-run TDM bots, difficulty, host section
- `.planning/phases/01-server-run-bots-in-tdm/deferred-items.md` (new): two out-of-scope findings

## Decisions Made

See `key-decisions` in the frontmatter. The plan said to describe Plan 08 from its must_haves. 08 had already landed, so everything here was written from the code and the 01-04..01-08 SUMMARYs instead (orchestrator instruction).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Doc bug] The Pi setup said "node -v # v22 or newer"**
- **Found during:** Task 1 (scanning every multiplayer doc for Node versions)
- **Issue:** `package.json` has `engines: ">=24"`, so v22 is too old. The file was not in `files_modified`.
- **Fix:** `v24 or newer (Node.js 24 LTS)`. The nodesource `setup_lts.x` line already installs 24.
- **Files modified:** docs/multiplayer/server-setup-raspberry-pi.md
- **Commit:** 6ef86ea

**2. [Rule 1 - Doc bug] The two-tab test's skies checklist ran in team deathmatch**
- **Found during:** Task 1
- **Issue:** The test opened `?mp&room=test`, but since v11 a plain `?mp` opens team deathmatch (`DEFAULT_MODE = 'tdm'`). The expected results were still those of shared skies: "no enemies" and `skies:test` in the log. Other stale details:
  - the startup banner;
  - "up to 8 players" (`LIMITS.maxPlayers` is 10);
  - single-player at the bare address, which now opens multiplayer;
  - an 8 s bot respawn (now 3 s).
- **Fix:** The skies part uses `?mp=skies`. Those details now match the code. The TDM checks moved from one bullet into a full section.
- **Commit:** 6ef86ea

**3. [Rule 2 - Accuracy] game-modes.md still said bots fly with the host's difficulty and depend on the host**
- **Found during:** Task 2
- **Fix:** TDM bots fly at Normal (`DIFFICULTY_PRESETS.normal` in roomSim), and the host section now covers only the pvp/co-op aces, the story and the moving units.
- **Commit:** 07f845a

**4. [Plan addition] Extra MULTIPLAYER.md reference content**
- **What was added beyond the plan's list:**
  - the HTTP endpoint table with every `POST /world` status code and manifest limit;
  - the server and protocol files added in Phase 1, in the Files table;
  - a fifth branch rule;
  - the current test suites (test:sim, mp-sim) in §6.
- **Why:** These are all facts from Phase 1, and the plan asks MULTIPLAYER.md to be "a usable reference for Phases 2-4".
- **Commit:** 07f845a

---

**Total deviations:** 4 (2 doc bugs fixed, 1 accuracy fix, 1 set of additions)
**Impact on plan:** None on scope. Docs only: `git diff --name-only HEAD~2 -- src server tests` is empty.

## Issues Encountered

- **Out of scope, logged in `deferred-items.md`:**
  - The header comment in `src/net/protocol.js` still says TDM bots are "flown by the host" and the score is "unlimited for now". This is a code file, so it was not edited in a docs-only plan.
  - The quick start and game-modes.md already contained a concrete public IP. It was not added here, and T-01-30 only forbids adding new ones.
- The IDE's markdownlint shows table-style (MD060) warnings. These match the existing tables in these files, which all use `|---|` separators, and are not new.
- Git warns that LF becomes CRLF on touched files, as in earlier plans.

## Threat Flags

None. T-01-30: the diff adds no IP addresses, hostnames or tokens. The only addresses are the loopback `127.0.0.1` / `localhost` in the startup banner example, and the `POST /world` row shows `<token>` as a placeholder. T-01-SC: no packages.

## Known Stubs

None.

## User Setup Required

None. Commits are local only, and nothing was pushed.

## Next Phase Readiness

- Phase 1's plans are all done. Human checks still open from 01-06/07/08 and from here:
  - the BOT badge's look;
  - how bot fire feels;
  - bots working over a base;
  - a tester running the new two-tab TDM section on Node 24.
- Phase 2 (Pi benchmark) can use the MULTIPLAYER.md §3 timing notes and the constants table. The per-step cost is: bullets × aircraft segment tests, plus missiles, ghosts, up to 40 bombs and farm scans.

---
*Phase: 01-server-run-bots-in-tdm*
*Completed: 2026-10-03*

## Self-Check: PASSED
