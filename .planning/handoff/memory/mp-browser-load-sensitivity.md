---
name: mp-browser-load-sensitivity
description: VibePilot browser suites fail under high CPU load; read load first, never run two suites at once, rerun once before calling a regression
metadata:
  type: project
---

`npm run test:mp-browser` (and a few `test:browser` probes) fail when the machine's CPU is saturated and pass when it is idle. Measured in Phase 6 (2026-10-07 to 10-09): clean at 0–17 % CPU on every run; failures at 90–97 % (120 s `page.waitForURL` timeouts in the co-op section, `padMenus`, `reducedMotion`, `plotMinionsBiteGuest`, `pvpAceSharedWithGuest`, `mpNemesis`).

**Why:** the suite renders up to four game pages at once in software-rendered headless Chrome; other Claude sessions or test runners on the same PC starve it.

**How to apply:**
- Before each browser suite read the load with `(Get-CimInstance Win32_Processor).LoadPercentage` (`Get-Counter` fails on the owner's machine) and record it with the result; run nothing else alongside; on a failure rerun once and report both runs.
- Do not write every failure off as load. `tdmPeerCosmetics` with a server-logged terrain mismatch looked like a flake and was a real start-up race (CR-01, fixed in `bc5569a`; guarded by `lateFramesJoinKeepsWorld`). A slow phone is a loaded machine.
- Related: [[running-tests-node18]] for `BROWSER_PATH`; [[gsd-executor-dispatch]].
