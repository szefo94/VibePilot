---
phase: 03-pilot-career-and-match-loop
plan: 01
subsystem: career
tags: [career, localStorage, save, export-code, ranks, fnv1a, base64url]
status: complete

requires: []
provides:
  - "src/career/catalog.js — pure, server-shareable tables: RANKS (20, 30 h curve), rankForXp, rankInfo, COSMETICS (22 unlockables), DEFAULT_COSMETICS, cleanCosmetics, cleanPilot, MEDALS (9), MP_BONUS, WIN_BONUS, DRAW_BONUS, NEMESIS_BONUS_XP, ACE_CALLSIGNS"
  - "src/career/save.js — versioned record (format 1) under vibepilot_career + _bak + _corrupt, migrate (format 0 from vibepilot_hs), sanitize, applyDelta, loadRecord, flushDelta, writePrimary, replaceRecord, exportCode, decodeCode, fnv1a32 copy"
  - "src/career/career.js — live ledger and the public career API used by plans 03-04 onward"
  - "progression.js onXp(fn) + addXP(a, source)"
affects: [03-04 Pilot tab and SP gameOver/playerKill emitters, 03-05 MP career XP and level cap, 03-07 medals, 03-08 nemesis, 03-10 server pilot validation, hangar/cosmetics]

actuals:
  tokens: 14400
  tasks: 2
  commits: 3
plan_head_before: af6fc397a646ec9f2ff4d176680cd9746945be21
plan_head_after: 8dd952d6824e27bf0f1157f4b104f7ef31a2a46a

tech-stack:
  added: []
  patterns:
    - "Delta flush: pending deltas applied onto a fresh read of the stored record, synchronously (no await between read and write)"
    - "Backup-before-write: the previous primary goes to vibepilot_career_bak, but only when it parsed as a good record"
    - "Injectable store { get, set } so the save logic runs under Node with a fake storage"
    - "Pure catalog module under a src/sim-style strict lint block (no browser globals, ./*.js imports only)"

key-files:
  created:
    - src/career/catalog.js
    - src/career/save.js
    - src/career/career.js
    - tests/career.mjs
  modified:
    - src/game/progression.js
    - src/main.js
    - eslint.config.js
    - package.json
    - tests/browser-probes.mjs

key-decisions:
  - "A damaged primary is repaired once at load (restored backup or fresh record is written back as primary), so the damage notice shows once, not on every load"
  - "With no primary but a good backup, loadRecord restores the backup instead of migrating from vibepilot_hs (no silent loss)"
  - "A damaged primary is never copied over a good backup: flushDelta and replaceRecord back up only a primary that loaded cleanly"
  - "An import code with prototype keys or own toString/valueOf objects is refused outright ('unsafe code'), not just stripped"
  - "Fractions of XP (MP_BONUS) and flown seconds stay pending across flushes; only whole units are written"
  - "seen.rank merges as max; an imported record gets seen.rank = its rank, so an import is not announced as a rank-up"
  - "Career mode stays 'sp' until 03-05 sets it, so multiplayer XP currently counts 1:1 like single-player"

patterns-established:
  - "Career code lives in src/career and never imports src/mp or src/net; MP will consume it from src/mp"
  - "Probes that change the career clear vibepilot_career* at start and end, and restore vibepilot_hs"

requirements-completed: [PROF-01, PROF-02, PROF-03]

coverage:
  - id: D1
    description: "Single-player XP lands 1:1 in the saved career, survives a reload and yields rank 2 Aircraftman at 7000 XP"
    requirement: PROF-03
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#careerSave"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#ranksIncreasing, rankBoundaries"
        status: pass
    human_judgment: false
  - id: D2
    description: "Versioned record with backup restore, corrupt-copy keeping, format-0 migration from vibepilot_hs, idempotent empty flush and two-writer merge"
    requirement: PROF-01
    verification:
      - kind: unit
        ref: "tests/career.mjs#sanitizeNumbers, migrateFromBestScore, backupRestore, corruptKept, emptyFlushNoWrite, twoWritersMerge"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#careerSave (migration, restore notice, two writers)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Export/import code engine: round trip, stable code, tampered/oversized/wrong-prefix/prototype-key codes refused, export holds only the record, import keeps the old pilot as backup"
    requirement: PROF-02
    verification:
      - kind: unit
        ref: "tests/career.mjs#exportRoundTrip, exportStable, importRejects, noProtoPollution, exportOnlyRecord"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#careerExport"
        status: pass
    human_judgment: false
  - id: D4
    description: "Single-player stays bit-exact and never loads src/mp or src/net"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace, spNoMp, startup (full suite 41/41 PASS)"
        status: pass
    human_judgment: false
  - id: D5
    description: "XP pace CAREER_XP_PER_HOUR = 30000 (rank 2 ≈ 12 min, top ≈ 30 h) matches real play"
    requirement: PROF-03
    human_judgment: true
    rationale: "Backstop truth from the plan: an unmeasured first estimate; needs a playtest to re-tune"

duration: 13 min
completed: 2026-10-04
---

# Phase 3 Plan 01: The career record Summary

**One versioned career record in localStorage (backup, corrupt copy, format-0 migration from the old best score), 20 air-force ranks derived from lifetime XP on a 30-hour curve, a `VP1.<base64url>.<fnv1a>` export/import code, and a live ledger fed 1:1 by single-player XP.**

## Performance

- **Duration:** about 13 min
- **Started:** 2026-10-04T05:30:02Z
- **Completed:** 2026-10-04T05:42:43Z
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 9 (4 created, 5 modified)

## Accomplishments

- `src/career/catalog.js`: 20 ranks (Cadet to Air Marshal) at `round(30 h × 30000 × ((r−1)/19)^1.7)` (rank 2 = 6031 XP, top = 900000), 22 unlockable cosmetics so every rank 2..20 unlocks something, 9 combat medals, the D-02/03/14/16 bonus constants and the 7 SP ace callsigns. The module is pure and covered by a new strict lint block.
- `src/career/save.js`: sanitize builds a fresh object from known keys only, with clamped integers, catalog medal ids, a tally capped at 50 NFC callsigns and locked cosmetics reset. `loadRecord` falls back primary → backup → fresh (the bad string is kept under `vibepilot_career_corrupt`) or migrates from `vibepilot_hs`. `flushDelta` applies the deltas onto the latest stored record, writes nothing when nothing changed, and backs up the previous good primary before writing.
- Export/import code: base64url of UTF-8 JSON plus an FNV-1a checksum. A code is refused if it is over 64 KB, has the wrong prefix, fails the checksum, contains prototype keys or toString/valueOf objects, is not an object, or comes from a newer format. In every refused case the record is left unchanged.
- `src/career/career.js`: holds the pending deltas and the full API (careerView, careerRank, addCareerXp, countKill/Death/Medal, recordMatch, noteRun, tallyDowned, nemesis, careerPilot, setCosmetics, setCareerMode, flush, scheduleFlush, requestPersist, onCareerChange, exportCareerCode, readImportCode, applyImport). Flushes happen every 60 s of flying, at game over, on pagehide and when the tab is hidden, and on rank-ups and cosmetic changes. A rank-up shows a notice. A `storage` event from another tab reloads the record. Listeners for `playerKill` and `gameOver` are registered now and stay inactive until 03-04 adds the emitters.
- `progression.js`: `onXp(fn)` was added. `addXP(a, source = 'other')` notifies listeners after the game-over guard, and `awardKill` passes `'kill'`. `main.js` gets one static side-effect import.

## Task Commits

1. **Task 1 (tracer): SP XP becomes a saved rank** - `fb1c3cb` (feat)
2. **Task 2 (TDD): save hardening, export/import, strict lint**
   - RED: `5b2e8bd` (test): tests/career.mjs plus the test:sim wiring; the 5 export/import checks failed as expected
   - GREEN: `8dd952d` (feat)

## Files Created/Modified

- `src/career/catalog.js`: ranks, curve, cosmetics, medals, bonus constants (pure)
- `src/career/save.js`: record, migrate, sanitize, load/flush, export/import code
- `src/career/career.js`: live ledger, flush points, public career API
- `src/game/progression.js`: `onXp` listener list; `addXP(a, source)`
- `src/main.js`: `import './career/career.js'`
- `eslint.config.js`: strict block for `src/career/catalog.js` and `medals.js`, both added to the browser block's ignores
- `package.json`: `test:sim` also runs `tests/career.mjs`
- `tests/career.mjs`: 16 Node checks with a fake store
- `tests/browser-probes.mjs`: `careerSave` (reload, migration, backup restore with notice, two writers) and `careerExport`

## Decisions Made

See `key-decisions` in the frontmatter. The two most visible:
- A damaged save is repaired the first time it loads, so the "restored from backup" notice appears only once.
- An unsafe import code is refused as a whole rather than cleaned up.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Never back up a damaged primary over a good backup**
- **Found during:** Task 1 (save.js design)
- **Issue:** As specified, `flushDelta` copies the previous primary string to the backup key on every write. When the primary is damaged and the backup is the only good copy, that step would destroy the good copy, which breaks the PROF-01 prohibition against silent loss.
- **Fix:** `flushDelta` and `replaceRecord` back up only a primary that loaded cleanly (`source === 'primary'`). Covered by tests/career.mjs `corruptKept`.
- **Files modified:** src/career/save.js
- **Commit:** fb1c3cb, 8dd952d

**2. [Rule 2 - Missing critical] Repair a damaged primary at load**
- **Found during:** Task 1
- **Issue:** The truth calls for "one notification", but when nothing is earned the primary stays damaged, so every later load would show the notice again.
- **Fix:** On a `backup` or `fresh` load, `career.js` writes the recovered record back as the primary with `writePrimary`. The probe checks that the primary is repaired.
- **Files modified:** src/career/save.js, src/career/career.js
- **Commit:** fb1c3cb

**3. [Rule 2 - Missing critical] No primary + good backup → restore the backup**
- **Found during:** Task 1
- **Issue:** The plan says "no primary at all → migrate". If only the primary key was lost, that rule would throw away a good backup.
- **Fix:** `loadRecord` tries the backup before migrating. The notice reads "Pilot save was missing — restored from backup".
- **Commit:** fb1c3cb

**4. [Rule 2 - Missing critical] Whole-unit flush of XP and seconds**
- **Found during:** Task 1
- **Issue:** sanitize floors every number, so MP_BONUS fractions and per-flush fractions of a second would be dropped at each flush.
- **Fix:** `flush()` writes only the whole part and keeps the fraction pending. As a side effect, a flush made while paused writes nothing, so the probes can corrupt the stored record without a pagehide flush overwriting it.
- **Commit:** fb1c3cb

Minor additions beyond the listed API: `careerMode()`, `_careerLoad` (load source and notice, for probes), and the save.js exports `writePrimary`, `replaceRecord`, `cleanCallsign`, `KILL_KINDS` and `WEAPON_KEYS`.

**Total deviations:** 4 auto-fixed (all Rule 2, data-loss safety). **Impact:** stronger PROF-01 guarantees; no scope change.

## TDD Note

When Task 2's RED tests were written, the tracer task had already built the load/flush half of save.js. In the RED run, the 11 catalog and load/flush checks passed and the 5 export/import checks failed. The failures were the new behaviour that GREEN then added.

## Issues Encountered

None. The full `npm run test:browser` passed 41/41, including aceTrace, spNoMp, storageDenied, careerSave and careerExport. `npm run test:sim` passed, and lint is clean.

## Known Stubs

- `src/career/career.js`: the `playerKill` and `gameOver` hook listeners are registered but nothing emits them yet. This is intentional: plan 03-04 adds the emitters in hits.js and gameOver.js. Until then the career gets XP but not kill, death, best-score or mission counts.

## Threat Flags

None. The plan's threat model covers both new trust boundaries: the pasted import code (T-03-01, mitigated and tested) and stored-record damage (T-03-03, mitigated and tested).

## Next Phase Readiness

- 03-04 can build the Pilot tab on `careerView`/`careerRank`/`exportCareerCode`/`readImportCode`/`applyImport`, call `requestPersist()` from Start, and emit `playerKill`/`gameOver`.
- 03-05 must call `setCareerMode('mp-match' | 'mp-free')` in multiplayer. Until then, MP in-match XP counts 1:1 as if it were SP.
- `CAREER_XP_PER_HOUR` still needs a playtest to set the pace.

## Self-Check: PASSED
