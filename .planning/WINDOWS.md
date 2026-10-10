---
schema_version: 1
open_count: 1
waived_count: 0
fixed_count: 0
total_count: 1
last_updated: 2026-10-10T23:53:27.449Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 04 | stub | server/sim/waves.mjs | 70 | livesUsed is a constant 0 and kind always 'wing' until plan 06 (the pool, ground objectives) and plan 07 (the boss) fill them | open |  | 2026-10-10T23:53:27.449Z |  |

````json
[
  {
    "id": 1,
    "kind": "stub",
    "phase": "04",
    "file": "server/sim/waves.mjs",
    "line": 70,
    "description": "livesUsed is a constant 0 and kind always 'wing' until plan 06 (the pool, ground objectives) and plan 07 (the boss) fill them",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-10-10T23:53:27.449Z",
    "resolved_at": null,
    "milestone": null
  }
]
````
