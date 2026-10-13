---
schema_version: 1
open_count: 0
waived_count: 0
fixed_count: 6
total_count: 6
last_updated: 2026-10-13T09:26:06.610Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 04 | stub | server/sim/waves.mjs | 70 | livesUsed is a constant 0 and kind always 'wing' until plan 06 (the pool, ground objectives) and plan 07 (the boss) fill them | fixed |  | 2026-10-10T23:53:27.449Z | 2026-10-11T02:51:12.596Z |
| 2 | 04 | stub | src/mp/index.js |  | A page in a rotation room does not follow the room's switch (MODE is ignored: teams, flags, arena wall, hostileFire, wave banner stay as at load; every step is played as TDM) until plan 10 wires the client; the picker already lists Rotation | fixed |  | 2026-10-11T07:26:38.585Z | 2026-10-11T09:11:24.347Z |
| 3 | 04 | stub | src/mp/waveHud.js | 369 | retryWave() would open the retry vote box under a rotation room's lost co-op step, where the server holds no vote (the room moves on): plan 10 must not open it in a rotation room | fixed |  | 2026-10-11T07:26:38.652Z | 2026-10-11T09:11:24.413Z |
| 4 | 08.1 | stub | src/player/flight.js | 115 | In a solid room a SOFT contact (bedding, the curtain, the plush toy) has no effect: only contactAt === HARD is acted on, so the plane flies through soft furniture unharmed until plan 03 adds the push-out, the slow-down and the HP cost | fixed |  | 2026-10-13T05:47:34.777Z | 2026-10-13T07:15:03.695Z |
| 5 | 08.1 | stub | src/world/bedroom/index.js | 98 | enterRoom has no way back (no leaveRoom / unpark), and island content still acts in the room: the water plane over the floor, civilian colliders, the islands height field behind heightAt, the ALTITUDE LIMIT warning, the islands sky and fog (plan 02), the islands minimap (plan 08) | fixed |  | 2026-10-13T05:47:34.841Z | 2026-10-13T06:07:47.504Z |
| 6 | 08.1 | stub | src/ui/minimap.js |  | The minimap still draws the islands (terrain relief, island units) under the plane while a solid room is in force: plan 08 gives it the room's plan view | fixed |  | 2026-10-13T06:07:47.439Z | 2026-10-13T09:26:06.610Z |

````json
[
  {
    "id": 1,
    "kind": "stub",
    "phase": "04",
    "file": "server/sim/waves.mjs",
    "line": 70,
    "description": "livesUsed is a constant 0 and kind always 'wing' until plan 06 (the pool, ground objectives) and plan 07 (the boss) fill them",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-10T23:53:27.449Z",
    "resolved_at": "2026-10-11T02:51:12.596Z",
    "milestone": null
  },
  {
    "id": 2,
    "kind": "stub",
    "phase": "04",
    "file": "src/mp/index.js",
    "line": null,
    "description": "A page in a rotation room does not follow the room's switch (MODE is ignored: teams, flags, arena wall, hostileFire, wave banner stay as at load; every step is played as TDM) until plan 10 wires the client; the picker already lists Rotation",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-11T07:26:38.585Z",
    "resolved_at": "2026-10-11T09:11:24.347Z",
    "milestone": null
  },
  {
    "id": 3,
    "kind": "stub",
    "phase": "04",
    "file": "src/mp/waveHud.js",
    "line": 369,
    "description": "retryWave() would open the retry vote box under a rotation room's lost co-op step, where the server holds no vote (the room moves on): plan 10 must not open it in a rotation room",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-11T07:26:38.652Z",
    "resolved_at": "2026-10-11T09:11:24.413Z",
    "milestone": null
  },
  {
    "id": 4,
    "kind": "stub",
    "phase": "08.1",
    "file": "src/player/flight.js",
    "line": 115,
    "description": "In a solid room a SOFT contact (bedding, the curtain, the plush toy) has no effect: only contactAt === HARD is acted on, so the plane flies through soft furniture unharmed until plan 03 adds the push-out, the slow-down and the HP cost",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-13T05:47:34.777Z",
    "resolved_at": "2026-10-13T07:15:03.695Z",
    "milestone": null
  },
  {
    "id": 5,
    "kind": "stub",
    "phase": "08.1",
    "file": "src/world/bedroom/index.js",
    "line": 98,
    "description": "enterRoom has no way back (no leaveRoom / unpark), and island content still acts in the room: the water plane over the floor, civilian colliders, the islands height field behind heightAt, the ALTITUDE LIMIT warning, the islands sky and fog (plan 02), the islands minimap (plan 08)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-13T05:47:34.841Z",
    "resolved_at": "2026-10-13T06:07:47.504Z",
    "milestone": null
  },
  {
    "id": 6,
    "kind": "stub",
    "phase": "08.1",
    "file": "src/ui/minimap.js",
    "line": null,
    "description": "The minimap still draws the islands (terrain relief, island units) under the plane while a solid room is in force: plan 08 gives it the room's plan view",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-10-13T06:07:47.439Z",
    "resolved_at": "2026-10-13T09:26:06.610Z",
    "milestone": null
  }
]
````
