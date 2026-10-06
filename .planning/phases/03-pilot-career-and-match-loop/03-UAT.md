---
status: testing
phase: 03-pilot-career-and-match-loop
source: [03-VERIFICATION.md]
started: 2026-10-06T00:00:00Z
updated: 2026-10-06T00:00:00Z
---

## Current Test

number: 1
name: Match flow and results screen
expected: |
  Two tabs on ?mp=tdm: 15 s warmup countdown, live banner "first to 30", results show winner or DRAW, every human with XP and medals, next match starts by itself; readable on desktop and phone landscape.
awaiting: user response

## Tests

### 1. Match flow and results screen
expected: `npm run mp-server`, open two tabs on `http://localhost:8787/?mp=tdm&room=uat`. The top banner counts down a 15 s warmup (no scoring), then reads "first to 30". At the end the results screen shows the winner (or DRAW), a row for every human with their XP total and medal chips, a short "best by kills" list, and the next match starts by itself after ~20 s. A full room's results panel is readable on desktop and on a phone in landscape.
result: [pending]

### 2. Match XP and medals
expected: In a match, kills pay XP straight away with medal toasts (e.g. "🎖 Double Kill +50 XP"); a second pilot with no kills who only hits a base unit still gets a results row with objective XP; the results itemise your XP (kills, objectives, medals, win/draw bonus) and your rank/XP in the Hangar's Pilot tab rises afterwards. Toasts and chips are readable.
result: [pending]

### 3. Pilot tab, export and import
expected: Start menu → Hangar → Pilot tab shows insignia, rank name, XP bar and lifetime stats. Copy the career code, import it in a second browser or on a phone (confirmation names both ranks), and the "Restore previous pilot" button brings the old pilot back.
result: [pending]

### 4. Hangar Plane tab (art)
expected: With a high-rank pilot, each paint, decal (incl. shark mouth), title and trail colour looks good in the rotating preview and on your plane in flight; the Red/Blue team band reads clearly; locked items show the rank needed; the tab fits a phone in landscape without scrolling.
result: [pending]

### 5. Create-room dialog
expected: Room picker → Create room: set TDM, 3 pilots per team, 4 humans, 10 kills, no time limit. The list shows "10 kills · no time limit · 3 v 3" and "1 / 4"; the "Server maximum: 5 a side · 10 humans" hint shows; the dialog works on a phone in landscape.
result: [pending]

### 6. Other players see your look; multiplayer nemesis
expected: In two tabs with different paints/titles/ranks, each sees the other's paint, team band, decal, trail, insignia and title on the name tag, scoreboard and results; team colour stays clear. With a nemesis in your career, the enemy ★★★ ace takes its name at warmup with a red ☠ and a radio callout; shooting it down pays the bonus once per match.
result: [pending]

### 7. Single-player nemesis
expected: After an Ace Hunt ace shoots you down most often, the next run's first ace has its name, a red skull on its tag and the radio line "Your nemesis … is in the air!"; downing it pays +250 XP. The skull is readable and the callout timing feels right on desktop and phone.
result: [pending]

### 8. Browser keeps the save
expected: The browser's "store data persistently" prompt (if your browser shows one) appears at most once, and the career survives closing and reopening the browser.
result: [pending]

### 9. XP pace
expected: After a normal session (~30–60 min), rank progress feels right: rank 2 after roughly 12 minutes, steady progress after; multiplayer clearly pays more than single-player.
result: [pending]

### 10. Medal list
expected: The 9 combat-only medals (First Blood, Double/Triple Kill, Killing Spree, Rampage, Ace Slayer, Bot Hunter, Pilot Hunter, Missile Ace) are what you want for now.
result: [pending]

## Summary

total: 10
passed: 0
issues: 0
pending: 10
skipped: 0
blocked: 0

## Gaps
