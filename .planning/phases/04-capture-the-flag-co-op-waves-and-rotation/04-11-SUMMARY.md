---
phase: 04-capture-the-flag-co-op-waves-and-rotation
plan: 11
subsystem: docs
tags: [multiplayer, documentation, protocol-v13, capture-the-flag, co-op, rotation, constants]

# Dependency graph
requires:
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "plans 01-10 — capture the flag, the co-op wave run with its pool / boss / vote, the rotation room on the server and the client; every 'Notes for later plans' entry addressed to plan 11"
provides:
  - "MULTIPLAYER.md: §3 Capture the flag (protocol v13), Co-op wave run and Rotation; §5 Phase 4 block; §7 URL parameters, the v13 message table, the removed plot messages, the /rooms row, 'Phase 4 constants' with each defining module, the new files; §8 Phase 4 log with the limits, the UAT items and every owner-visible assumption with how to reverse it"
  - "docs/multiplayer/game-modes.md: six modes, addresses and options, the mode table, sections for CTF, the wave run and the rotation room, 'Freaky mode bosses' (the quest plot is single-player only), the host section"
  - "docs/multiplayer/test-1-two-tabs.md: checklists for ?mp=ctf, ?mp=coop and ?mp=rotation"
  - "the phase's full quality gate, green on the final tree"
affects: [phase-04-verification]

# Actuals (#2632) — estimateTokens scale: chars/4 over the added lines of the realized diff (MULTIPLAYER.md, docs/multiplayer, src/net/protocol.js)
actuals:
  tokens: 21453
  tasks: 2
  commits: 3
plan_head_before: e27de13b897b20467bc8288b270edd8c1ff1f0da
plan_head_after: 801e24ab696e472cd6fd57d9c95308323fa48a33

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Doc numbers are copied from the defining module and the module wins over any SUMMARY (the flag clock is `now`, forced DOWN is the sixth burst, a vote needs a run lost in wave 2 or later, a rotation room holds no vote, `cycleN` sits beside `cycle`)"
    - "Every Phase 4 constant names its module in brackets (the Phase 1 doc rule)"

key-files:
  created: []
  modified:
    - MULTIPLAYER.md
    - docs/multiplayer/game-modes.md
    - docs/multiplayer/test-1-two-tabs.md
    - src/net/protocol.js

key-decisions:
  - "The docs describe the code as built: where a SUMMARY and the module disagreed, the module was read and its value written"
  - "The known limits are stated plainly in §3 and §8: the host flies the boss and its first maxHp is the host's word; allied bots cannot hurt the boss; a rotation room's human limit follows the current step; the page draws the first arena it meets; depleted objective clusters (R7)"

requirements-completed: [CTF-01, CTF-02, CTF-03, CTF-04, COOP-01, COOP-02, COOP-03, COOP-04, MATCH-05]

coverage:
  - id: D1
    description: "MULTIPLAYER.md describes the three Phase 4 modes, protocol v13 (every new message with its fields and rules, the removed plot messages), the URL parameters and the constants with their modules, and logs the phase with the owner-visible assumptions"
    requirement: "MATCH-05"
    verification:
      - kind: other
        ref: "npm run lint · the Task 1 acceptance greps (version line, v13 table, Phase 4 constants, keepOut, ±800, no 'server 12', no '±600 × ±1000', dotted-address count unchanged)"
        status: pass
    human_judgment: true
    rationale: "Doc accuracy against play is a reading judgment; numbers were copied from the modules, but nobody has flown the modes with this text in hand"
  - id: D2
    description: "game-modes.md lists the six modes with addresses and what each has, explains CTF, the wave run and the rotation room, says the quest plot is single-player only, and the host section is current"
    verification:
      - kind: other
        ref: "Task 2 acceptance greps (Capture the flag ≥ 2, Rotation ≥ 2, wave run, Freaky mode bosses, single-player only)"
        status: pass
    human_judgment: true
    rationale: "Reading judgment; the guide was checked against the source, not against play"
  - id: D3
    description: "test-1-two-tabs.md has a checklist a tester can follow in two tabs for capture the flag, the co-op run and the rotation room"
    verification:
      - kind: other
        ref: "Task 2 acceptance greps (?mp=ctf, ?mp=coop, ?mp=rotation)"
        status: pass
    human_judgment: true
    rationale: "The plan's human check: follow the checklists in two tabs on a local server and compare each step with what the game does. Not done by this executor"
  - id: D4
    description: "The whole quality gate is green on the final tree: lint, check, test:sim, test:mp, test:browser, test:mp-browser, and the TDM sim-bench checksums 8064f2ec / 48496a95"
    verification:
      - kind: integration
        ref: "npm run lint · npm run check · npm run test:sim · npm run test:mp · node tests/sim-bench.mjs … · npm run test:browser · npm run test:mp-browser"
        status: pass
    human_judgment: false

# Metrics
duration: 40min
completed: 2026-10-11
status: complete
---

# Phase 4 Plan 11: The docs catch up — the three modes, protocol v13, the constants — and the phase's full gate Summary

**MULTIPLAYER.md, the mode guide and the two-tab checklist now describe capture the flag, the co-op wave run and the rotation room as built (protocol v13, every message, every constant with its module, the phase log with each owner-visible assumption and how to reverse it), and the whole suite is green on the final tree.**

## Performance

- **Duration:** 40 min
- **Started:** 2026-10-11T09:17:23Z
- **Completed:** 2026-10-11T09:58:00Z
- **Tasks:** 2
- **Files modified:** 4 (three docs plus one comment-only edit of `src/net/protocol.js`)

## Accomplishments

- **MULTIPLAYER.md.** §3 gained "Capture the flag (protocol v13)" (the arena table, the keep-out map, the warmup hold, the flag state machine, the parachute, scoring, the wall, the stalemate artillery with the forced DOWN on the sixth burst, the bots' roles, the carrier's visibility), "Co-op wave run" (the wing, the curve with 10 humans at wave 1 = 12 alive plus 7 queued, the breather, the pool and bench, the ground objective and its depleted-cluster limit, the boss wave with its escort wing and level-independent HP, the grade, the vote, the career) and "Rotation" (steps and the `rot` string, the switch order, teams, the cycle table, D-38 by expiry, the limits). §7 has the URL parameters, the "What protocol v13 added or changed" table (including the removed `QUEST` and `UNIT_SPAWN`), the `/rooms` row, a "Phase 4 constants" table naming the module of each, and the new files. §8 logs the phase with the limits, the three UAT items and nine groups of owner-visible assumptions.
- **game-modes.md.** Six modes with addresses and options (`sl` as captures, `wv`, `lw`, `df`, `rot`), the mode table, a section each for CTF, the wave run and the rotation, "Freaky mode bosses" and a current host section.
- **test-1-two-tabs.md.** Sections 6 to 8: checklists for `?mp=ctf` (a `ts=1` room first, so no bots interfere), `?mp=coop` (`wv=5`) and `?mp=rotation` (a short `rot=` loop), plus three troubleshooting rows.
- **The gate.** See Verification.

## Task Commits

1. **Task 1: MULTIPLAYER.md** - `b45e949` (docs)
2. **Task 2: the mode guide and the two-tab checklist; the full gate** - `801e24a` (docs)
3. **Comment-only edit of `src/net/protocol.js`** (a recorded deviation, below) - `3dba1a2` (docs)

**Plan metadata:** the SUMMARY commit that follows this file, then the STATE / ROADMAP / REQUIREMENTS commit.

## Files Created/Modified

- `MULTIPLAYER.md` - the three modes, protocol v13, the constants, the phase log (226 lines added)
- `docs/multiplayer/game-modes.md` - the six-mode guide
- `docs/multiplayer/test-1-two-tabs.md` - the CTF, co-op and rotation checklists
- `src/net/protocol.js` - the comments of `MSG.SCORE` and `MSG.WELCOME` name `cycle` / `cycleN` (comment only)
- `.planning/phases/04-capture-the-flag-co-op-waves-and-rotation/deferred-items.md` - the README hand-over closed, the 04-10 SCORE / WELCOME item resolved, one new item

## Decisions Made

- Numbers were copied from the modules, not from the SUMMARYs. Checked against the code before writing: the flag clock is `now`; forced DOWN is the sixth artillery burst for 100 HP (node check: 8+12+16+20+24+28 = 108); 10 humans at wave 1 is a budget of 21 = 3 medium + 16 easy = 19 pilots, 12 alive plus 7 queued; the vote exists only for a run lost in wave 2 or later and never in a rotation room; `cycleN` sits beside `cycle` in SCORE and WELCOME; the enemies' chaser cap is `3 + difficulty`.
- The wave curve's "13.5 times" is the enemy **power** of wave 8 against wave 1 (the budget ratio squared), not the head count; the doc says so.
- The example `rot` string in the doc is `tdm.30.8,ctf.3.10.5,coop.7.1.1` (decoded and checked with `decodeRotation`), chosen also so the "no new dotted address" grep stays at its baseline of 1.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking/hand-over] Comment-only edit of `src/net/protocol.js`**
- **Found during:** Task 1 (04-10 handed over: the comments of `MSG.SCORE` and `MSG.WELCOME` do not mention `cycle` / `cycleN`).
- **Issue:** the file is not in the plan's `files_modified`; the dispatch allowed a comment-only edit as a recorded deviation.
- **Fix:** two comment blocks extended; no code line touched (the diff's only non-comment-looking line is the SCORE line, whose code is unchanged and whose trailing comment now ends in `;`).
- **Files modified:** `src/net/protocol.js`
- **Verification:** `npm run lint`, `npm run check`, `npm run test:mp` (322 PASS, 0 FAIL) before the commit; the full gate again after it.
- **Committed in:** `3dba1a2`

**2. [Rule 1 - Bug] Stale statements elsewhere in the three docs fixed with the new text**
- **Found during:** Tasks 1 and 2.
- **Issue:** MULTIPLAYER.md's Goals table, rules table, "Server-run bots" and lifecycle text, state table and test-stage notes still said Co-op was the shared war with host-run Ace Hunt and had no match lifecycle; game-modes.md said "first to 25" for TDM (the lifecycle default is 30 / 8 min) and gave an example address of the form `https://<digits>` (replaced by `https://<server>`).
- **Fix:** each corrected in place, in the files the plan lists.
- **Files modified:** `MULTIPLAYER.md`, `docs/multiplayer/game-modes.md`
- **Committed in:** `b45e949`, `801e24a`

**3. [Rule 2 - Missing critical] Two-tab checklist: a `ts=1` room and troubleshooting rows**
- **Found during:** Task 2.
- **Issue:** with the default 5 v 5 a two-tab CTF check is disturbed by bots taking flags; the plan's steps (hold both flags 60 s, a catch by the other tab) need a bot-free room.
- **Fix:** the CTF checklist starts in a `ts=1` room (two humans, no bots), then a bots room; three troubleshooting rows (different map from the same seed, old cached files, a held warmup).
- **Files modified:** `docs/multiplayer/test-1-two-tabs.md`
- **Committed in:** `801e24a`

**4. [Housekeeping] `deferred-items.md`**
- The README hand-over (04-08 / 04-09) is closed: README.md on this tree has no mode list or room-creation text to change. The 04-10 SCORE / WELCOME item is marked resolved. One new open item: `docs/multiplayer/server-hosting-quick-start.md` lines 54-55 still list four modes (outside this plan's files).

---

**Total deviations:** 4 (1 hand-over edit outside the file list, 1 stale-doc fix, 1 missing-detail addition, 1 housekeeping)
**Impact on plan:** documentation only; no behaviour changed. `package.json` differs from the phase's plan commit (`84bb3fd`) by the two `balance:` script lines alone.

## Verification

- **Task 1 acceptance greps:** `PROTOCOL_VERSION\` 13` 1 · `server 12` 0 · "Capture the flag (protocol v13)" 1 · "Co-op wave run" 1 · "### Rotation" 1 · "What protocol v13 added" 1 · "Phase 4 constants" 2 · `server/sim/flags.mjs` 5 · `keepOut` 6 · `±800` 4 · `±600 × ±1000` 0 · `ctf-balance` 3 · `escort` 10 · `coopRun` 4 · dotted-address lines 1 before and 1 after.
- **Task 2 acceptance greps:** "Capture the flag" 4 · "Rotation" 5 · "wave run" 2 · "Freaky mode bosses" 1 · "single-player only" 1 · `?mp=ctf` 4 · `?mp=coop` 3 · `?mp=rotation` 2 (in the checklist); dotted-address lines unchanged in `test-1-two-tabs.md` (3, all `127.0.0.1`) and 0 in `game-modes.md`.
- **The gate, final tree** (CPU read first, 78-85 % idle; one suite at a time):

| Check | Result |
|---|---|
| `npm run lint` | clean |
| `npm run check` | 143 modules, 0 problems; preload list 113 modules, 0 problems |
| `npm run test:sim` | exit 0, 87 PASS, 0 FAIL |
| `npm run test:mp` | exit 0, "all passed", 322 PASS, 0 FAIL (the same count in an earlier run before the comment edit's commit) |
| sim-bench `--rooms 1 --seconds 10 --runs 2 --warmup 2` | checksum `8064f2ec`, deterministic |
| sim-bench `… --team-size 8` | checksum `48496a95` |
| `npm run test:browser` | exit 0, 78 PASS, 0 FAIL (includes the golden `aceTrace`, `pass: true`) |
| `npm run test:mp-browser` | "all passed", 84 PASS, 0 FAIL; no rerun needed |

- **Not done:** the plan's human check (read the guide and follow the three new checklists in two tabs on a local server, comparing each step with the game). The docs were checked against the source, not against play.

## Issues Encountered

None. The browser suites passed on their first run.

## Known Stubs

None: documentation only; no stub patterns were introduced.

## Notes for later plans

- This is the last plan of Phase 4; the verifier runs next. What it should check by reading: MULTIPLAYER.md §3 / §7 / §8 against the modules (the "Phase 4 constants" table is a copy; the module wins), and that §8 lists every owner-visible assumption the plans adopted (keep-out and silent bases, the arena as WELCOME data, ±800, the warmup hold, the capture-rate gates and lane numbers, the curve exponent and the co-op level cap, depleted clusters, the boss escort wing and level-independent HP, D-38 by expiry, plus no vote in a rotation room and a human limit that follows the step).
- **For the owner at the Phase 4 playtest:** the co-op level cap needs the owner's nod; the vote box's reach by pad; wave pacing; everything in `deferred-items.md` marked `status: open` (look decisions: the carried cloth over the carrier's view, TURN BACK right after a respawn in the band, the kill feed's silence about wall / artillery deaths and benched pilots, READY with no gamepad button, the attackers' warmup head start, the rotation builder's feel).
- **Docs to touch if a mode changes:** `MULTIPLAYER.md` §3, §7 (the v13 table and "Phase 4 constants") and §8; `docs/multiplayer/game-modes.md`; the checklist sections 6 to 8 of `test-1-two-tabs.md`. `docs/multiplayer/server-hosting-quick-start.md` still names four modes (open item).
- The doc example addresses use `localhost`, `SERVER` and `<server>` only.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Phase 4 has all eleven plans' summaries; ready for phase verification (`/gsd-verify-work`). Blockers: none.

## Self-Check: PASSED

- Files found: `MULTIPLAYER.md`, `docs/multiplayer/game-modes.md`, `docs/multiplayer/test-1-two-tabs.md`.
- Commits are ancestors of HEAD: `b45e949`, `3dba1a2`, `801e24a` (measured: 3 commits since `e27de13`).
- Acceptance criteria of both tasks re-run (above); the plan-level gate re-run on the final tree (above).

---
*Phase: 04-capture-the-flag-co-op-waves-and-rotation*
*Completed: 2026-10-11*
