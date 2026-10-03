---
phase: 01-server-run-bots-in-tdm
review: 01-REVIEW.md
recorded: 2026-10-03
---

# Phase 1 code review — finding dispositions

One row per finding in `01-REVIEW.md`. `open` = seen, not yet acted on.

| ID | Severity | Summary | Disposition |
|----|----------|---------|-------------|
| CR-01 | critical | Unvalidated STATE speed/orientation turns every bot in a room to NaN; NaN distance counts as a hit | open |
| CR-02 | critical | Object with own `toString` in any JSON field crashes the server process (no try/catch around `handle()`) | open |
| CR-03 | critical | `combat.lastHits` not cleared on death/respawn → double kill credit and team point | open |
| WR-01 | warning | Joining player gets no spawn grace from bots (placeAtSpawn before syncBots) | open |
| WR-02 | warning | Ram claims skip team check and damage budget; rammer never downed | open |
| WR-03 | warning | BOT_HIT without `p` skips the hit-point check | open |
| WR-04 | warning | DOWN without a server hit record trusts client byTeam / bot-name hints | open |
| WR-05 | warning | Slow position reports make a player immune to bot fire | open |
| WR-06 | warning | Room map comes from one arbitrary client; never replaced when others disagree | open |
| WR-07 | warning | `lastHits` never pruned in long-running rooms | open |
| WR-08 | warning | Player hits on server-owned unit HP have no reach/rate/alive check | open |
| WR-09 | warning | Bullets from a removed bot still hit and recreate its stats row | open |
| IN-01 | info | engines node>=24 vs "Node 18+" in CLAUDE.md | open |
| IN-02 | info | Hash-flipping client floods the mismatch log | open |
| IN-03 | info | Untokened /world uploads read in full, 15 s each, unbounded concurrency | open |
