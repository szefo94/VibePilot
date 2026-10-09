---
phase: 06-controls-and-first-run-polish
source: 06-REVIEW.md
decided: 2026-10-09
decided_by: owner
---

# Phase 6 Review Disposition

Owner's decisions on the findings in `06-REVIEW.md` (1 critical, 7 warnings, 9 info).

| ID | Finding | Decision |
|----|---------|----------|
| CR-01 | Multiplayer page handles network messages before its world is built | Fix: start the connection on `worldReady`, build the world manifest before the co-op replay, add a held-first-frames check to the multiplayer browser suite |
| WR-01 | Multiplayer rejoin and room changes add history entries | Fix: go through `offBackGuard` with `location.replace` |
| WR-02 | One back press swallowed at an Esc-opened pause menu and at game over | Fix: back from pause or game over leaves on the first press |
| WR-03 | An idle pad with an off-centre stick can take the active slot | Fix |
| WR-04 | Keyboards sending an empty `KeyboardEvent.code` cannot fly | Fix: fall back to `e.key` |
| WR-05 | Tubes and hearts jump when Reduced motion goes Off after a reduced load | Fix |
| WR-06 | Start-up gate proves "faster" on HTTP/2 + gzip only | Accepted as is. The owner accepts the HTTP/2 + gzip measurement (the live host's transport) as the POL-02 gate; over plain HTTP/1.1 the phase is 66–70 ms slower |
| WR-07 | Weapon row overlaps the objective line, Ace Hunt panel and hint above button size 1.0 | Fix: draw the button size no larger than the screen can fit (first decision was to wrap the row; wrapping cannot fit a 667 x 375 phone at size 1.5, so the owner kept the size cap) |
| IN-01 | Three fixed key names ignore rebinding | Fix |
| IN-03 | Gamepad Start with a saved Tilt preset asks for motion access outside a user gesture | Fix |
| IN-02, IN-04 – IN-09 | Remaining info items | Open, not fixed in this phase |
