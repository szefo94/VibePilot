---
name: push-and-review-policy
description: "Never push to GitHub unless Marcin explicitly says push; he reviews the local build first. Don't touch VibePilot.7z or backup/."
metadata:
  node_type: memory
  type: feedback
  originSessionId: 2a2b7cb7-8015-429e-bf7f-5a8383f15360
  modified: 2026-10-02T09:49:57.957Z
---

Commit locally, never push unless Marcin explicitly says "push" / "push all branches" in that message. He checks the local build before deciding.

**Why:** pushing `master` updates the live game on GitHub Pages; pushing `multiplayer` changes what his server pulls. He wants to see things first.

**How to apply:** after work, report what is committed and ask about pushing. Leave the untracked `VibePilot.7z` and `backup/` alone (never add, delete or open them). Related: [[vibepilot-branches]], [[backlog-loop]].
