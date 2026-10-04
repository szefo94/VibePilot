---
phase: 03-pilot-career-and-match-loop
review: 03-REVIEW.md
recorded: 2026-10-04
---

# Phase 3 code review — finding dispositions

One row per finding in `03-REVIEW.md`. `open` = seen, not yet acted on.

| ID | Severity | Summary | Disposition |
|----|----------|---------|-------------|
| CR-01 | critical | Newer-format (v>1) save treated as corrupt and overwritten by a v1 client at load / by an old tab | open |
| CR-02 | critical | PvP host can forge BOT_DOWN kills/XP/medals and win every PvP match (no roster check, no rate limit) | open |
| WR-01 | warning | Import backup lost after the next save (~60 s) though the UI says the old pilot stays as backup | open |
| WR-02 | warning | Match ids restart after server restart/room rebuild → win bonus dropped, stale results shown | open |
| WR-03 | warning | MP nemesis bonus paid in warmup/results with no per-match limit; lifetime kills/deaths count outside live | open |
| WR-04 | warning | PvP free-text `m.bot` hints fill the 64-entry stats table, later joiners can't score | open |
| WR-05 | warning | New lifecycle tests use a fixed 40 ms wait inside a 500 ms match clock (likely flaky) | open |
| IN-01..IN-09 | info | Minor items (see 03-REVIEW.md) | open |
