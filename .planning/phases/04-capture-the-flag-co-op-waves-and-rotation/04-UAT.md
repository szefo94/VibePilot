---
status: testing
phase: 04-capture-the-flag-co-op-waves-and-rotation
source: [04-VERIFICATION.md]
started: 2026-10-11T10:47:15.497Z
updated: 2026-10-11T10:47:15.497Z
---

## Current Test

number: 1
name: CTF in two tabs (ts=1 room, then a bots room): fly through the enemy flag and bring it home; shoot a bot down
expected: |
  Two team-coloured flags 120 units in front of each start; the carried flag rides the carrier's tail and the other tab sees it; 'You have the flag — bring it home' then 'CAPTURE +200'; chip reads RED 1 : BLUE 0 · first to 3; a kill never moves the score
awaiting: user response

## Tests

### 1. CTF in two tabs (ts=1 room, then a bots room): fly through the enemy flag and bring it home; shoot a bot down
expected: Two team-coloured flags 120 units in front of each start; the carried flag rides the carrier's tail and the other tab sees it; 'You have the flag — bring it home' then 'CAPTURE +200'; chip reads RED 1 : BLUE 0 · first to 3; a kill never moves the score
result: [pending]

### 2. Shoot the carrier down (?invulnerable off) and watch the other tab; fly through the falling flag as an enemy and as a teammate; let one land
expected: The flag swings down under a striped canopy for 20–30 s; an enemy catches it, a teammate returns it at once; a landed flag shows a tall beacon and goes home 30 s later; the carrier trails ribbons from its wing tips and a square radar marker both teams see
result: [pending]

### 3. Fly toward the arena's edge, then into the red wall; in a second session hold both flags for a minute
expected: Pulsing red lattice wall; TURN BACK with a countdown in the caution band; the wall is instant death (OUT OF BOUNDS); after ~60 s of both flags held, flak bursts every 3 s growing from 8, with 'ARTILLERY — bring the flag home'; the first carrier down drops the flag and the shelling stops
result: [pending]

### 4. Join a CTF room alone (bots fill both teams) and play two or three minutes
expected: Each team's bots split into guards over their flag, runners down the lanes and hunters mid-map; a bot carrier runs home at full speed and your side's bots chase it; when you carry, your attackers and hunters form up around you and the radio says 'Covering you'; a falling flag draws two bots a side; wingman lines read naturally
result: [pending]

### 5. Open ?mp=coop&room=uat alone (allied bots fill the wing); play three waves; then open ?sp and start a Freaky sortie
expected: 'Wave 1: a wing of rookies from the north' on the radio; the banner counts enemies; the breather counts 20 s; each wave is bigger with more two- and three-star enemies; no quest tracker ever appears in the MP room; single-player's quest plot and bosses run exactly as before
result: [pending]

### 6. Alone in co-op, play to wave 3 letting yourself be shot down once; press READY in a breather; take a medkit; be benched once at an empty pool
expected: The pool shows 3 lives then 2; your death respawns you in 3 s while lives remain; at 0 lives you watch your allies from a following camera until the breather; wave 3 announces a base, the radar marks its units TARGET, allies bomb it with you, two reinforcements every 25 s; medkits are big, glowing and easy to find; READY skips the breather when you are alone
result: [pending]

### 7. A 5-wave co-op run with two tabs; reach the boss; close the host tab mid-fight; finish it in the other tab
expected: 'Final wave: <boss> rises …' with escorts; the boss HP matches on both tabs; after the host closes, the other tab's boss stands at the same HP and keeps fighting; it never leaves on its own; the win pays +300 boss XP and the results say 'boss down'
result: [pending]

### 8. Create a co-op room with 7 waves, lone wolf, Hard; create a CTF room with 5 captures; lose a run in wave 2+ and vote with two pages; play the retried run; open the Hangar's Pilot tab
expected: The co-op form shows Waves / Lone wolf / Difficulty / Pilots per team / Max humans; the CTF form says Captures with 3 and 10 min preselected; room rows read '7 waves · lone wolf · Hard' and '5 captures · 10 min · 5 v 5'; after a loss the vote box shows two buttons with counts (D-pad, confirm, touch, mouse, keys 1/2); a retry majority restarts at the lost wave with fresh lives and a B cap; the Pilot tab shows 'Co-op runs: 7 waves: C (lone wolf)'
result: [pending]

### 9. From the picker create a rotation room: arrange CTF → Co-op → TDM with a gamepad only, again on a phone with touch, then by mouse drag; join and play through all three steps to the cycle winner screen
expected: The blocks feel like arranging, not a form; the room list reads 'Rotation · myroom · now: Capture the flag · 1 of 3'; at each switch 'Next up: …', your team and slot stay (co-op merges everyone into the Wing, the next team step restores Red/Blue); the Tab scoreboard gains a Cycle section; after the loop the winner screen shows '+500 XP' once
result: [pending]

### 10. Read docs/multiplayer/game-modes.md and follow checklist sections 6–8 of docs/multiplayer/test-1-two-tabs.md in two tabs on a local server
expected: Every checklist step matches what the game does; nothing in the guide describes a feature that is not there and nothing built is missing from it
result: [pending]

### 11. Owner decisions surfaced by the phase: (a) RULES.mission false now hides the base-conquest objective panel on every multiplayer page, TDM and PvP included, where it used to show; (b) co-op has levelCap 3 like TDM and CTF although MATCH-06 names only those two
expected: The owner confirms both, or asks for the panel back in TDM/PvP (`mission: enemies && !curMode().objective`) / the cap removed from MODES.coop
result: [pending]

### 12. Review the nine judgment-tier prohibitions listed in the frontmatter (unverified-prohibition — human review recommended)
expected: Each verdict is confirmed by the owner, in particular the documented deviation on 04-04's empty-targets rule (a committed attacker inside commitR also gets an empty list)
result: [pending]

## Summary

total: 12
passed: 0
issues: 0
pending: 12
skipped: 0
blocked: 0

## Gaps
