---
status: testing
phase: 06-controls-and-first-run-polish
source: [06-VERIFICATION.md]
started: 2026-10-09T00:00:00Z
updated: 2026-10-09T00:00:00Z
---

## Current Test

number: 1
name: Start-up speed gate
awaiting: user response

## Tests

### 1. Start-up speed gate (decision)
expected: You accept "faster than before" as measured on the kind of host GitHub Pages is (HTTP/2 + gzip): first frame 1731 → 1197 ms, playable 2213 → 1696 ms at 150 ms latency. On a plain HTTP/1.1 host the phase is 66–70 ms slower; on localhost unchanged. Optional re-run on an idle machine: `npm run bench:startup -- --compare 86b88f6,WORKTREE --latency 150 --runs 5 --assert-faster`.
result: [pending]

### 2. iPhone: tilt permission
expected: `npm run mp-server -- --tls --host 0.0.0.0`, open `https://<PC address>:8787/?sp` in Safari and accept the certificate. On a fresh profile tap the Tilt card: the iOS motion prompt appears inside that tap, never on page load. After Allow the phone steers. After Deny the Arcade stick flies with one message, LEVEL stays on screen and tapping it asks again. The same holds for Start with Tilt saved, the pause menu's Hybrid button and the Pro TILT toggle.
result: [pending]

### 3. iPhone: notch, back-swipe, Low Power Mode
expected: In both landscape directions the stats, minimap, ammo, objective, Ace Hunt panel, stick, BOOST, GUN and weapon row stay clear of the notch and the home indicator. An edge swipe during a flight pauses on the same page. From the pause menu or game over the first back press leaves the game. With Low Power Mode on, game speed stays normal and one "Low frame rate" notice shows.
result: [pending]

### 4. Phone presets and sliders (iPhone and Android)
expected: Arcade stick, Tilt, Hybrid and Pro wheels are each flyable for a minute. In Settings → Controls → Touch controls the sensitivity, dead zone, invert, button size and opacity sliders change the feel at once and survive a reload. At button size 1.0 nothing overlaps. Above 1.0 on a short screen the weapon row crosses the objective line, the Ace Hunt panel and the first-flight hint (review item WR-07, not fixed yet: a wrapped row does not fit the smallest phones; layout decision pending).
result: [pending]

### 5. Android Chrome
expected: A fresh profile shows the chooser once with four cards. In portrait the rotate prompt covers the chooser and every menu, and goes away in landscape. The back gesture during a flight pauses and does not leave. Tilt steers without a permission prompt, or shows "No motion sensor" and flies the stick after 3 s.
result: [pending]

### 6. Steam Deck, Game Mode
expected: With Chrome added as a non-Steam game using the "Gamepad with Mouse Trackpad" template (README, "Steam Deck"): left stick pitch / roll, right stick yaw / throttle, R2 guns, L2 missiles, L1 flares, R1 bombs, A napalm, X laser, Y or View day-night, D-pad camera distance and radar range, Menu pauses. Prompts say A B X Y, L1 R1, L2 R2, View, Menu. Settings, Hangar, the room picker and the create-room form all work by pad alone, and each press acts once. A joined room does not report "Your map differs from the room's" (the start-up race behind that message, CR-01, was fixed after the review).
result: [pending]

### 7. Steam Deck, Desktop Mode
expected: In a Chrome window one press of A or B in Settings acts once, even though Steam also types Enter / Esc for them. B in flight pauses.
result: [pending]

### 8. Switch Pro Controller and Joy-Cons
expected: On PC in Chrome and Edge (and Safari if possible) prompts show Nintendo letters; A (right button) confirms and B (bottom) backs. A Joy-Con pair flies the Arcade layout. One Joy-Con held sideways: its stick steers, throttle is automatic, the bottom button boosts, SR fires guns, SL fires missiles, + or − pauses. If the wrong button confirms in Safari, Settings → Button prompts → Nintendo or Xbox corrects it.
result: [pending]

### 9. Xbox controller and DualSense
expected: Xbox shows A B X Y / LB RB / LT RT / View Menu; DualSense shows the PlayStation names. In Settings → Controls → Gamepad each type keeps its own layout, swap sticks, invert, sensitivity and dead zone after a reload. The pad you pick up is the one that flies (a spare pad lying on the desk must not take over). If Invert pitch was on before this build, every pad type starts inverted once — say whether that carry-over is wanted.
result: [pending]

### 10. PC key rebinding
expected: In Settings → Controls → Keyboard a rebound key works at once and after a reload. One key bound to two actions marks both rows and drives both actions — say whether conflicts should be refused instead. Reset restores the defaults. On a non-QWERTY layout (e.g. AZERTY) the slots and the controls lists show the printed letters. The game-over hint, the Ace Hunt notification and the start hint name your own keys.
result: [pending]

### 11. Reduced motion
expected: With Settings → Display → Reduced motion On, in a Freaky-mode boss fight and a tube run: tubes hold still, hearts bob but do not swirl, the speed zoom is capped, the boss vignette is a steady tint, alerts appear without scaling in, CLOSE KILL still shows for 1.6 s. Off restores the motion. Auto follows the system setting. If the page loaded with On and you switch Off inside a tube, tubes and hearts carry on smoothly without a jump.
result: [pending]

### 12. Grouped Settings
expected: On a phone (from the start menu and from pause) and on the Steam Deck with the D-pad only: four groups (Sound, Game, Display, Controls), no sideways scrolling, Done reachable. On a touch device Controls starts open, which makes the dialog about five screens tall — say whether it should start folded. On a desktop long dropdowns sit under their labels.
result: [pending]

### 13. Camera distance and radar range
expected: In flight Z / O (or D-pad up-down / left-right) step through close / normal / far camera and near / normal / far radar, and the Settings dropdowns follow. The distances and ranges feel usable.
result: [pending]

### 14. First-flight hint
expected: After Settings → Show controls hint again, on keyboard, each phone preset and a gamepad: the hint names the controls in your hands, sits clear of the HUD and touch controls at button size 1.0, goes away on a tap, Got it, Enter or after about 12 s of flight, and does not return on the next flight. A pad button cannot dismiss it (review item IN-04). Say whether 12 s and "once per input type" are right.
result: [pending]

### 15. Start-up on mobile data
expected: On a phone over mobile data the start menu appears and becomes usable noticeably sooner than the live game does today.
result: [pending]

## Summary

total: 15
passed: 0
issues: 0
pending: 15
skipped: 0
blocked: 0

## Gaps

