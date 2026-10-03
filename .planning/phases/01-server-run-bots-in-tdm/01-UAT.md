---
status: testing
phase: 01-server-run-bots-in-tdm
source: [01-VERIFICATION.md]
started: 2026-10-03T00:00:00Z
updated: 2026-10-03T00:00:00Z
---

## Current Test

number: 1
name: Kill feed and the BOT badge
expected: |
  Decide whether kill-feed lines naming a bot must show the BOT badge (plan 01-06 rule) or whether
  name tags + Tab scoreboard (BOT-05) are enough. Today the kill feed shows bare callsigns.
awaiting: user response

## Tests

### 1. Kill feed and the BOT badge
expected: Owner accepts bare callsigns in the kill feed, or asks for the BOT tag there too (src/mp/bots.js ~436-444, src/mp/index.js ~113-116).
result: [pending]

### 2. Prohibitions hold (judgment)
expected: Nothing was pushed (master 18 ahead of origin, multiplayer 96 ahead); bot strength is never silently rubber-banded; lag never resolves in a bot's favour.
result: [pending]

### 3. Manual two-tab TDM test
expected: Following Part 2 / section 5 of docs/multiplayer/test-1-two-tabs.md (npm run mp-server, two tabs on /?mp=tdm): BOT badge and ★ stars readable on name tags, Tab scoreboard and roster; 1/2/2 tiers; bots respawn in ~3 s; at most 2 bots chase you; bot tracers and missiles look right and feel fair; bots attack a base and the unit shows the same HP in both tabs; closing the first (host) tab leaves bots and score running in the second; an empty room resumes within 30 s.
result: [pending]

### 4. Phase goal wording vs MVP mode
expected: Owner either accepts the plain goal (verified against it and the 5 success criteria) or rewords Phase 1 as a user story / drops `Mode: mvp`.
result: [pending]

### 5. Collision scoring (BOT-10) with real players
expected: Ram an enemy bot and, with a second real player, ram each other: each team +1, each pilot a kill and a death, 💥 in the kill feed; a crash into terrain or a teammate gives the other team +1. Under real lag a player-vs-player ram may score as two crashes if the server last saw the planes more than 40 units apart — judge whether that happens too often.
result: [pending]

## Summary

total: 5
passed: 0
issues: 0
pending: 5
skipped: 0
blocked: 0

## Gaps
