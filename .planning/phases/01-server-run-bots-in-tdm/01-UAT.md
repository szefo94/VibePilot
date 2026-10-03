---
status: testing
phase: 01-server-run-bots-in-tdm
source: [01-VERIFICATION.md]
started: 2026-10-03T00:00:00Z
updated: 2026-10-03T12:00:00Z
---

## Current Test

number: 6
name: Kill-feed BOT badge look (re-test after 01-10)
expected: |
  Every kill-feed line naming a bot shows callsign + grey BOT plate + gold stars; humans never badged; readable on orange and red lines.
awaiting: user response

## Tests

### 1. Kill feed and the BOT badge
expected: Owner accepts bare callsigns in the kill feed, or asks for the BOT tag there too (src/mp/bots.js ~436-444, src/mp/index.js ~113-116).
result: issue
reported: "yes they should award"
severity: cosmetic
note: interpreted as "yes — kill-feed lines should show the BOT badge (and tier stars) for bots"

### 2. Prohibitions hold (judgment)
expected: Nothing was pushed (master 18 ahead of origin, multiplayer 96 ahead); bot strength is never silently rubber-banded; lag never resolves in a bot's favour.
result: pass

### 3. Manual two-tab TDM test
expected: Following Part 2 / section 5 of docs/multiplayer/test-1-two-tabs.md (npm run mp-server, two tabs on /?mp=tdm): BOT badge and ★ stars readable on name tags, Tab scoreboard and roster; 1/2/2 tiers; bots respawn in ~3 s; at most 2 bots chase you; bot tracers and missiles look right and feel fair; bots attack a base and the unit shows the same HP in both tabs; closing the first (host) tab leaves bots and score running in the second; an empty room resumes within 30 s.
result: pass

### 4. Phase goal wording vs MVP mode
expected: Owner either accepts the plain goal (verified against it and the 5 success criteria) or rewords Phase 1 as a user story / drops `Mode: mvp`.
result: pass

### 5. Collision scoring (BOT-10) with real players
expected: Ram an enemy bot and, with a second real player, ram each other: each team +1, each pilot a kill and a death, 💥 in the kill feed; a crash into terrain or a teammate gives the other team +1. Under real lag a player-vs-player ram may score as two crashes if the server last saw the planes more than 40 units apart — judge whether that happens too often.
result: pass

### 6. Kill-feed BOT badge look (re-test after 01-10)
expected: npm run mp-server, open /?mp=tdm&room=look, shoot down a bot, ram another, watch bots fight: every kill-feed line naming a bot shows the callsign, a grey BOT plate and gold stars; human names have no badge; the badge is readable but not loud on orange and red-highlighted lines.
result: [pending]

## Summary

total: 6
passed: 4
issues: 1
pending: 1
skipped: 0
blocked: 0

## Gaps

- truth: "Kill-feed lines that name a bot show the grey BOT badge and its tier stars, like name tags and the scoreboard"
  status: fixed (01-10: ba9f33e, 41c3a1a) — awaiting look check in test 6
  reason: "User reported: yes they should award (kill feed should show the BOT badge)"
  severity: cosmetic
  test: 1
  root_cause: "Kill-feed strings are built from bare callsigns (src/mp/bots.js ~436-444, src/mp/index.js ~113-116)"
  artifacts:
    - path: "src/mp/bots.js"
      issue: "BOT_DOWN feed line uses bare callsign"
    - path: "src/mp/index.js"
      issue: "DOWN feed line uses bare callsign"
  missing:
    - "Render the BOT badge + stars for bot names in kill-feed lines"
  debug_session: ""
