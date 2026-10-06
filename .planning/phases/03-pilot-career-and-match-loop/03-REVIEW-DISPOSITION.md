---
phase: 03-pilot-career-and-match-loop
review: 03-REVIEW.md
recorded: 2026-10-04
updated: 2026-10-06
---

# Phase 3 code review — finding dispositions

One row per finding in `03-REVIEW.md`. `open` = seen, not yet acted on. Fix scope of the 2026-10-06 run: critical + warning;
the info findings stay open.

| ID | Severity | Summary | Disposition |
|----|----------|---------|-------------|
| CR-01 | critical | Newer-format (v>1) save treated as corrupt and overwritten by a v1 client at load / by an old tab | fixed — 5104fef. `isNewerFormat`; `loadRecord` returns source `'newer'` (best-effort view + "saved by a newer VibePilot — reload to update" notice); `flushDelta` / `writePrimary` / `replaceRecord` write nothing while it holds; the backup is never rotated over a newer-format backup; an old tab turns read-only on the storage event; a damaged primary restored from the backup is also kept under `CORRUPT_KEY`. Tests: career.mjs `newerSaveKept`, careerSave probe |
| CR-02 | critical | PvP host can forge BOT_DOWN kills/XP/medals and win every PvP match (no roster check, no rate limit) | fixed — 8252afb. A host BOT_DOWN scores only for a bot listed in its BOT within 5 s, once per listed life; a guest is credited only after its own relayed BOT_HIT on that bot (15 s); one credited host-reported kill per room per 20 s (Ace Hunt's next ace comes 25 s after a kill, so honest play never hits it); XP capped at a level-5 ace (2000, the old cap). Judgment call: ace kills still count toward the PvP winner (the review's "PvP kills only" option would change who wins and leave a solo-vs-aces room with no winner) — bounded instead. Test: mp-server `hostBotDownBounded` |
| WR-01 | warning | Import backup lost after the next save (~60 s) though the UI says the old pilot stays as backup | fixed — f23e8e0. The replaced pilot is kept under `vibepilot_career_preimport` (never rotated); Pilot tab shows "Previous pilot: …" with **Restore previous pilot** (a swap, so the undo can be undone); pending progress is flushed before an import/restore; confirmation text says the current pilot can be restored. Tests: career.mjs `importKeepsPrevious`, careerExport + careerExportUi probes |
| WR-02 | warning | Match ids restart after server restart/room rebuild → win bonus dropped, stale results shown | fixed — 0ca2b0b. MATCH / WELCOME.match carry `ep` (per-server-start id + room creation number); the client commits and shows a match end once per `matchKey` `ep:id`. Additive field, protocol stays 12. Tests: mp-server `matchEpochUnique`, mp-browser `resultsCommitsCareer` |
| WR-03 | warning | MP nemesis bonus paid in warmup/results with no per-match limit; lifetime kills/deaths count outside live | fixed — 140fbac. In match modes the nemesis bonus pays only while live / sudden death and once per match (`matchKey`); lifetime kills/deaths count only while live / sudden death. Conservative variant: the D-14 bonus stays a client career payout (a server ledger bucket would be doubled by the win bonus — a feel change). Free-flight modes unchanged. Test: mp-browser `mpNemesis` |
| WR-04 | warning | PvP free-text `m.bot` hints fill the 64-entry stats table, later joiners can't score | fixed — 08a5496. The DOWN `bot` hint still reaches the kill feed, but names a stats row only for a bot the host listed in BOT within 5 s; only `b:` rows are capped (64), a player's row never is. Test: mp-server `downBotHintNeedsHost` |
| WR-05 | warning | New lifecycle tests use a fixed 40 ms wait inside a 500 ms match clock (likely flaky) | fixed — e2ef9c8. Shared `barrier` (PING/PONG), `hitThenDown` (DOWN only after the HIT is relayed), `revive`, `expire` (phase runs out at the next tick); warmup/results/time/sudden phases are 60 s and driven by `expire`; `lifecyclePausesEmpty` asserts the clock does not move while empty. Three parallel `mp-server` runs pass |
| IN-01..IN-09 | info | Minor items (see 03-REVIEW.md) | open — out of this fix run's scope (critical + warning only) |
