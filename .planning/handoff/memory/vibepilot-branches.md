---
name: vibepilot-branches
description: "Since 2026-10-03 VibePilot is a single trunk — `master` in C:\\Programowanie\\VibePilot holds SP + MP + server; `multiplayer` retired, VibePilot-master worktree removed."
metadata:
  node_type: memory
  type: project
  originSessionId: dcdb14c0-fff0-4914-a593-24c945a8e959
  modified: 2026-10-03T19:51:46.999Z
---

- 2026-10-03 (GSD phase 2, decision D-07): `master` was fast-forwarded to `multiplayer` (pure FF, 193 commits) and is now the only working branch, checked out in `C:\Programowanie\VibePilot`. The `C:\Programowanie\VibePilot-master` worktree was removed. The local `multiplayer` branch still exists at the same commit but is retired — don't commit to it.
- Pushing `master` updates the live GitHub Pages game (szefo94/VibePilot), which now includes the MP client behind `?mp` (single-player never loads MP code; `PUBLIC_SERVER` is '' until go-live). The owner reviews and pushes; never push. origin/multiplayer still exists on GitHub.
- Before this date the rule was two worktrees with master → multiplayer merges only; old docs (docs/BACKLOG.md rules) may still describe that until phase 2's go-live doc update (plan 02-06 Task 2).
- Never write the owner's real public IP into files (replaced by 203.0.113.7 placeholders on 2026-10-03).

**How to apply:** all new work commits on `master` in the main folder; no cross-branch merges.

Related: [[push-and-review-policy]], [[running-tests-node18]].
