---
phase: 08
review: 08-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: open
    title: "The solid pose re-check tests one point per report, so a client can hop through hard furniture"
  - id: WR-01
    severity: warning
    disposition: open
    title: "A human inside any passage box is permanently safe from every bot"
  - id: WR-02
    severity: warning
    disposition: open
    title: "Soft solids are not enforced for humans, so the mattress under the Red flag is total cover inside the pickup cylinder"
  - id: WR-03
    severity: warning
    disposition: open
    title: "`UNIT_HIT` reads `room.world`, not the world the step plays on"
  - id: WR-04
    severity: warning
    disposition: open
    title: "`enterPath` keeps the previous approach's `nearTo` / `near`, so a rejoined node counts as reached from far away"
  - id: WR-05
    severity: warning
    disposition: open
    title: "`hit()` and `floorAt()` throw on a non-finite x or z, and the tick that calls them is unguarded"
  - id: WR-06
    severity: warning
    disposition: open
    title: "The fan's epoch offset is latched once per world, while SNAP time is re-derived every tick"
  - id: WR-07
    severity: warning
    disposition: open
    title: "`bedroomPoseKills` passes its fan assertion about 89% of the time without exercising the exemption"
  - id: WR-08
    severity: warning
    disposition: open
    title: "`bedroomCaptureRate` thresholds are fitted to the sixteen seeds they gate, and the documented rule re-fits them on demand"
  - id: WR-09
    severity: warning
    disposition: open
    title: "The always-open `ctf:lobby` now plays an arena the tree's own client cannot draw, collide with or fully reach"
  - id: IN-01
    severity: info
    disposition: open
    title: "The islands' water level decides where a flag rests on the bedroom floor"
  - id: IN-02
    severity: info
    disposition: open
    title: "`MIN_HARD_THICKNESS` says nothing hard is thinner than 8 u, but the fan's blades are 6"
  - id: IN-03
    severity: info
    disposition: open
    title: "Duplicated number and three near-identical names"
  - id: IN-04
    severity: info
    disposition: open
    title: "The director's last-resort spawn is not checked against the solids"
  - id: IN-05
    severity: info
    disposition: open
    title: "`encodeRotation` silently drops a map given by name, while `rulesWire` emits the name"
  - id: IN-06
    severity: info
    disposition: open
    title: "Route code trusts data invariants and an uncapped loop bound inside the sim step"
  - id: IN-07
    severity: info
    disposition: open
    title: "`fairSplit` is true for zero captures and very loose for small counts"
open: 17
total: 17
recorded: 2026-10-11T21:36:03.000Z
---

# Phase 08: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | open | - |
| WR-01 | warning | open | - |
| WR-02 | warning | open | - |
| WR-03 | warning | open | - |
| WR-04 | warning | open | - |
| WR-05 | warning | open | - |
| WR-06 | warning | open | - |
| WR-07 | warning | open | - |
| WR-08 | warning | open | - |
| WR-09 | warning | open | - |
| IN-01 | info | open | - |
| IN-02 | info | open | - |
| IN-03 | info | open | - |
| IN-04 | info | open | - |
| IN-05 | info | open | - |
| IN-06 | info | open | - |
| IN-07 | info | open | - |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
