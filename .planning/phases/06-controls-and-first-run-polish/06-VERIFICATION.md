---
phase: 06-controls-and-first-run-polish
verified: 2026-10-09T21:05:00Z
verified_head: 8c97320
status: human_needed
score: 82/88 must-haves verified
covered_files:
  - .planning/phases/06-controls-and-first-run-polish/06-01-PLAN.md
  - .planning/phases/06-controls-and-first-run-polish/06-01-SUMMARY.md
  - .planning/phases/06-controls-and-first-run-polish/06-02-PLAN.md
  - .planning/phases/06-controls-and-first-run-polish/06-02-SUMMARY.md
  - .planning/phases/06-controls-and-first-run-polish/06-03-PLAN.md
  - .planning/phases/06-controls-and-first-run-polish/06-03-SUMMARY.md
  - .planning/phases/06-controls-and-first-run-polish/06-04-PLAN.md
  - .planning/phases/06-controls-and-first-run-polish/06-04-SUMMARY.md
  - .planning/phases/06-controls-and-first-run-polish/06-05-PLAN.md
  - .planning/phases/06-controls-and-first-run-polish/06-05-SUMMARY.md
  - .planning/phases/06-controls-and-first-run-polish/06-06-PLAN.md
  - .planning/phases/06-controls-and-first-run-polish/06-06-SUMMARY.md
  - .planning/phases/06-controls-and-first-run-polish/06-07-PLAN.md
  - .planning/phases/06-controls-and-first-run-polish/06-07-SUMMARY.md
  - .planning/phases/06-controls-and-first-run-polish/06-08-PLAN.md
  - .planning/phases/06-controls-and-first-run-polish/06-08-SUMMARY.md
  - .planning/phases/06-controls-and-first-run-polish/06-09-PLAN.md
  - .planning/phases/06-controls-and-first-run-polish/06-09-SUMMARY.md
  - .planning/phases/06-controls-and-first-run-polish/06-10-PLAN.md
  - .planning/phases/06-controls-and-first-run-polish/06-10-SUMMARY.md
  - README.md
  - eslint.config.js
  - index.html
  - package.json
  - scripts/preload-list.mjs
  - src/audio.js
  - src/career/career.js
  - src/career/save.js
  - src/controls/assist.js
  - src/controls/controls.js
  - src/controls/inputMode.js
  - src/controls/keymap.js
  - src/controls/layoutLabel.js
  - src/controls/padFamily.js
  - src/controls/padLayouts.js
  - src/controls/prompts.js
  - src/controls/schema.js
  - src/core/settings.js
  - src/effects/effects.js
  - src/entities/rival.js
  - src/game/gameOver.js
  - src/game/session.js
  - src/input.js
  - src/main.js
  - src/mp/index.js
  - src/mp/rooms.js
  - src/net/net.js
  - src/player/camera.js
  - src/player/flight.js
  - src/ui/controlsSettings.js
  - src/ui/firstFlightHint.js
  - src/ui/mapPicker.js
  - src/ui/minimap.js
  - src/ui/motion.js
  - src/ui/phoneGuard.js
  - src/ui/presetChooser.js
  - src/ui/promptHints.js
  - src/ui/touch.js
  - style.css
  - tests/browser-probes.mjs
  - tests/career.mjs
  - tests/controls.mjs
  - tests/mp-browser.mjs
  - tests/startup-bench.mjs
covered_digest: "v3:sha256:f115e1bc2df91cd2609f3ff675aeb15f436a139c58a134b56c37673d5d899a9a"
behavior_unverified: 0
insufficient_spec: 6
overrides_applied: 0
decision_coverage:
  honored: 13
  total: 13
  not_honored: []
re_verification:
  previous_status: human_needed
  previous_score: 82/88
  previous_head: bf4fecc
  reason: "source changed in the review fix commits 3314e00..8680b79 (CR-01, WR-01..WR-05, WR-07, IN-01, IN-03); the previous report's digest no longer covered the tree"
  gaps_closed: []
  gaps_remaining: []
  regressions: []
  review_findings_closed: [CR-01, WR-01, WR-02, WR-03, WR-04, WR-05, WR-07, IN-01, IN-03]
  review_findings_accepted: [WR-06]
  review_findings_open: [IN-02, IN-04, IN-05, IN-06, IN-07, IN-08, IN-09]
advisory: []
insufficient_spec_items:
  - truth: "06-01 (backstop): Arcade auto-throttle (cruise 0.75 x maxSpeed, band 0.1) and the 0.2 coordinated-yaw mix feel right on a real phone"
    why: "Tagged backstop. The constants are implemented (assist.js CRUISE / THROTTLE_BAND / YAW_MIX; assistAutoThrottle passes) but feel needs a phone in hand"
  - truth: "06-02 (backstop): On a real iPhone (Safari, LAN https via --tls) the Tilt card and the Start tap raise the iOS motion prompt once; tilt flies after Allow; Deny falls back to the stick"
    why: "Tagged backstop. phoneMotion / phoneChooser / padStartTilt prove the call is synchronous inside the tap (and absent outside one) against a stubbed DeviceMotionEvent.requestPermission; the real iOS prompt exists only on the device"
  - truth: "06-03 (backstop): On a real iPhone the HUD stays clear of the notch and home indicator in both landscape directions, an edge back-swipe pauses, and Low Power Mode keeps normal speed and shows the notice once"
    why: "Tagged backstop. phoneHardening proves the layout against CDP-emulated insets and lowPower proves the 30 ms median rule; the iOS gesture and the throttling exist only on the device"
  - truth: "06-05 (backstop): On a real Steam Deck (Game Mode, Chrome as a non-Steam game, 'Gamepad with Mouse Trackpad' template) the built-in controls fly as the Arcade layout describes"
    why: "Tagged backstop. padDeck proves the mapping against a stubbed vendor-28de pad on a 1280x800 Linux UA; a real Steam Input id and template were not tried"
  - truth: "06-06 (backstop): In Safari a Switch Pro Controller's A and B arrive in the assumed positions (bottom = index 0); Button prompts corrects a device that reports them the other way"
    why: "Tagged backstop. The override path is proven (prompts probe, 'override'); Safari's real button order is not reproducible by a stub"
  - truth: "06-10 (backstop): On a real phone over mobile data the start menu and first frame appear clearly sooner than before the phase"
    why: "Tagged backstop. The gain is measured at 150 ms emulated latency over HTTP/2 + gzip on a desktop (1731 -> 1197 ms first frame, 2213 -> 1696 ms playable); no phone over mobile data was measured"
prohibitions_flagged: []
human_verification:
  - test: "Start-up speed gate (decision, 06-UAT #1): read 06-10-SUMMARY 'Startup measurements' and tests/startup-bench.mjs --assert-faster. The owner has already accepted the HTTP/2 + gzip measurement as the POL-02 gate in 06-REVIEW-DISPOSITION (WR-06 'Accepted as is'); confirm it at the playtest or re-run `npm run bench:startup -- --compare 86b88f6,WORKTREE --latency 150 --runs 5 --assert-faster` on an idle machine"
    expected: "First frame 1731 -> 1197 ms and playable 2213 -> 1696 ms at 150 ms latency reproduce within noise over HTTP/2 + gzip; over plain HTTP/1.1 the phase is 66-70 ms slower and on localhost unchanged, as recorded"
    why_human: "The transport choice is the owner's gate definition; the bench is load-sensitive and was not re-run here"
  - test: "Real iPhone, Safari, over the LAN (`npm run mp-server -- --tls --host 0.0.0.0`, open https://<PC address>:8787/?sp, accept the self-signed certificate). Fresh profile: tap the Tilt card in the chooser; later Start with Tilt saved; the pause menu's Hybrid button; LEVEL after a Deny; the Pro TILT toggle. Also Start from a paired gamepad with Tilt saved (IN-03)"
    expected: "The iOS motion prompt appears inside the tap itself (once per page), never on load. After Allow the phone steers; after Deny the Arcade stick flies with one message, LEVEL stays on screen and tapping it asks again. A gamepad Start asks nothing and shows 'Tap Start or LEVEL' (not a 'motion access' refusal); LEVEL then asks inside the tap"
    why_human: "The real iOS permission prompt and its gesture requirement exist only on the device; the probes use a stub"
  - test: "Same iPhone (one with a notch): fly in both landscape directions; swipe from the left and right screen edges during a flight; pause with the pause button then swipe back; crash then swipe back; switch Low Power Mode on and fly 10 s"
    expected: "Stats, minimap, ammo, objective, Ace Hunt panel, system buttons, stick, BOOST, GUN and weapon row stay clear of the notch and the home indicator. An edge swipe in flight pauses on the same page (does not leave). From the pause menu or game over the first back press leaves the game (WR-02 fixed; README 'Going back pauses'). With Low Power Mode the game speed stays normal and one 'Low frame rate' notice shows"
    why_human: "Safe-area insets, the iOS back gesture and Low Power Mode throttling exist only on the device"
  - test: "Same iPhone and an Android phone (Chrome): fly each preset for a minute - Arcade stick, Tilt, Hybrid (small right stick), Pro wheels; then Settings -> Controls -> Touch controls: move sensitivity, dead zone, invert, button size 1.25 and 1.5, opacity 0.3"
    expected: "Each preset is flyable and the sliders change the feel at once and survive a reload. Nothing overlaps at any button size: on a short phone the buttons stop growing at the largest size that fits (about 1.14 on 844x390, 1.02 on 667x375) and Settings says 'Button size 1.5 is drawn at 1.14 on this screen'; a tablet gets the full size (WR-07 size cap, owner-accepted)"
    why_human: "Feel, thumb reach and whether the capped size still reads as 'bigger' are judgments; touchOverlap measures boxes on two emulated screens only"
  - test: "Android Chrome: fresh profile -> chooser -> Arcade; portrait; Android back gesture during a flight and again at the pause menu; tilt presets"
    expected: "The chooser shows once with four cards; the rotate prompt covers the chooser and every menu in portrait and goes in landscape; the back gesture in flight pauses, at the pause menu it leaves; tilt steers without a permission prompt (Android has none) or shows 'No motion sensor' and flies the stick after 3 s"
    why_human: "Android's back gesture and sensor behaviour were not checked on hardware"
  - test: "Steam Deck, Game Mode: Chrome added as a non-Steam game with the 'Gamepad with Mouse Trackpad' template (README 'Steam Deck'). Fly; pause; Settings (fold / unfold the groups, change Reduced motion and Button prompts); Hangar; then /?mp: pick a room in the room picker with the D-pad and A, open Create room and change the mode with D-pad right"
    expected: "Left stick pitch / roll, right stick yaw / throttle, R2 guns, L2 missiles, L1 flares, R1 bombs, A napalm, X laser, Y / View day-night, D-pad camera distance and radar range, Menu pauses. Prompts say A B X Y, L1 R1, L2 R2, View, Menu; A confirms, B backs; every dialog including the room picker and create-room form works by pad alone and each press acts once. The joined room does not report 'Your map differs from the room's' (CR-01 is fixed: the connection opens on worldReady; lateFramesJoinKeepsWorld holds a page's first four frames 600 ms each and passes)"
    why_human: "Real Steam Input ids, the template, and Game Mode cannot be stubbed; the mp-browser suite was not re-run here (last recorded 56/56 on the fixed tree, 06-REVIEW-FIX)"
  - test: "Steam Deck, Desktop Mode (Chrome window): the same menus; press A and B in Settings; press B in flight"
    expected: "One press acts once even though Steam also types Enter / Esc for A / B (150 ms echo guard); B in flight pauses (Steam types Esc). If a press acts twice or a press is lost, the window may need tuning"
    why_human: "Whether Steam sends both the button and the key, and within 150 ms, exists only on the device (06-06 D5)"
  - test: "Switch Pro Controller on PC (Chrome and Edge) and, if possible, Safari: menus and flight. Then a Joy-Con pair, then one Joy-Con held sideways"
    expected: "Prompts show Nintendo letters (B A Y X, L R, ZL ZR, - +); A (right button) confirms, B (bottom) backs. The pair flies Arcade by position. One Joy-Con: its stick steers, throttle automatic, hold the bottom button to boost, SR guns, SL missiles, + or - pauses, position names in prompts, the stick moves menu focus. In Safari, if the wrong button confirms, Settings -> Button prompts -> Nintendo or Xbox corrects it"
    why_human: "Real Nintendo ids, Chrome's axis orientation for a sideways Joy-Con and Safari's button order are not stubbable (06-05 D11, 06-06 D13)"
  - test: "Xbox controller and DualSense on PC: fly, open menus, tune each in Settings -> Controls -> Gamepad (layout Classic, swap sticks, invert pitch / yaw, sensitivity, dead zone), reload, switch pads. Leave a second pad on the desk with its stick off centre while flying with the first"
    expected: "Xbox shows A B X Y / LB RB / LT RT / View Menu; DualSense shows the PlayStation glyphs / L1 R1 / L2 R2 / Create Options. Each type keeps its own tuning after a reload; the other type is untouched. The pad you pick up is the one that flies and the idle pad on the desk never takes over (WR-03 fixed: a travel of more than 0.2 since the input last counted). If you had Invert pitch on before this build, every pad type starts inverted once (06-05 D9) - confirm that carry-over is wanted"
    why_human: "Real ids under Windows XInput hide the brand (06-06); a worn stick's real jitter, feel and the carry-over decision are the owner's"
  - test: "PC key rebinding: Settings -> Controls -> Keyboard. Bind Fire to Left Shift, bind the same key to two actions, bind B (a debug key), rebind 'Spawn an ace' to J then press Shift+J, crash and read the game-over hint, press Reset keys to defaults. Repeat with a non-QWERTY layout (e.g. AZERTY) in Chrome or Edge"
    expected: "A rebound key works at once and after a reload; a double binding marks both rows with a count and drives both actions (decide whether conflicts should instead be refused - the plan allowed them); a key on a debug shortcut silences that shortcut; Reset restores the defaults and clears the flags. The Ace Hunt notification says 'Shift+J', the game-over hint lists your own pitch / roll keys and the start hint's R is named as printed on your keyboard (IN-01 fixed). On AZERTY the slots and both controls lists show the printed letters (Z for KeyW etc.)"
    why_human: "Readability and a real keyboard layout map are not observable headless (the probe mocks the map); the conflict policy is an owner decision"
  - test: "Reduced motion: Settings -> Display -> Reduced motion On, then a Freaky-mode boss fight and a tube run; Off; Auto with the OS reduce-motion option on. Also: load the page with On stored, fly into a tube, open Settings from pause, switch Off, resume"
    expected: "On: tubes hold still (at the place they would have at the start of a normal flight), hearts bob but do not swirl, the speed zoom tops at 80 degrees, the boss vignette is a steady tint, alerts appear without scale-in, warnings show steadily, CLOSE KILL still shows for 1.6 s. Off restores today's motion. Auto follows the OS from the first paint. In the last case the tubes and hearts carry on smoothly from where they stood, with no jump (WR-05 fixed; reducedMotionOs measures a first step of 0.09 m where it used to be 42 m)"
    why_human: "Whether the calm version still reads well is a visual judgment; the enraged frame has no probe"
  - test: "Settings dialog on a phone (from the start menu and from pause) and on the Steam Deck with the D-pad only; then on a desktop"
    expected: "Four groups (Sound, Game, Display, Controls); Sound and Game open first; on a touch device Controls starts open with Touch controls first (about five screens tall at 844x390 - decide whether it should start folded, IN-02 open); no sideways scrolling; Done reachable. On a desktop the 340 px groups put long selects under their labels (06-09 notes this look change)"
    why_human: "Comfort and the desktop look are judgments; the probes measure boxes only"
  - test: "Camera distance and radar range: in flight press Z / O (or D-pad up-down / left-right) through close / normal / far and near / normal / far; check the Settings selects follow"
    expected: "Close (0, 6, -16) and far (0, 11, -30) feel usable; the radar's near (0.5x) and far (2x) ranges are readable (labels may crowd at far)"
    why_human: "The values are proven (padDpad); whether they are the right distances is feel"
  - test: "First-flight hint on each device (clear hintsSeen with Settings -> Show controls hint again): keyboard, phone preset at button size 1.0 and 1.5, gamepad"
    expected: "The hint names the controls in your hands (your own keys; the preset on screen; the pad's layout with its button names), sits clear of the HUD and the touch controls at every button size (it follows the drawn size since WR-07), goes away on a tap / Got it / Enter or after about 12 s of flight, hides behind menus, and does not return on the next flight. A pad cannot dismiss it (IN-04 open). Decide whether 12 s and 'once per input mode' are right"
    why_human: "Placement and readability on real screens; the 12 s and once-per-mode choices are the owner's"
  - test: "Backstop truths (insufficient_spec_items): Arcade feel, the iOS prompt, the iPhone hardening, the Steam Deck mapping, Safari's Switch button order, mobile-data start-up"
    expected: "Each holds on the real device as described in the item"
    why_human: "Tagged verification: backstop in the plans - they need hardware, not a stub"
---

# Phase 6: Controls and First-Run Polish Verification Report

**Phase Goal:** On a phone, a PC, a Steam Deck or with a Switch controller, the game feels right from the first minute. Controls suit the device in one tap, keys and pads can be tuned, settings just work, and the first flight starts fast.
**Verified:** 2026-10-09T21:05:00Z (HEAD 8c97320; the phase diff is 86b88f6..HEAD; the review fix round is 3314e00..8680b79, 10 fix commits on 20 implementation files plus 3 test files)
**Status:** human_needed
**Re-verification:** Yes - after the code review fixes. The previous report (2026-10-09T13:58:00Z, HEAD bf4fecc, human_needed, 82/88, no gaps) had no `gaps:` list; this pass was triggered because the fix commits changed 20 source files the previous digest covered (plus 6 it did not: `src/controls/layoutLabel.js` is new; `src/mp/index.js`, `src/mp/rooms.js`, `src/net/net.js`, `src/entities/rival.js`, `src/game/gameOver.js` were outside every Phase 6 plan and were changed by the review fixes). Every must-have from the previous pass was re-checked against the current tree, with full depth on the files the fixes touched and a regression check on the rest. Nothing was edited, staged, committed or pushed; the only file written is this report.

> **MVP-mode note:** ROADMAP marks Phase 6 `Mode: mvp`, but the goal is not a User Story (no "As a ... / I want to ... / so that ..."). As in Phase 3, verification went ahead goal-backward against the 6 roadmap success criteria and all 10 plans' must_haves. Set a User Story with `/gsd-mvp-phase 6` if later tooling needs it.

> **What I ran myself (this machine, Node 24, CPU 4 % before the run and 6 % after; no chrome or node process was running before, none is left behind):** `npm run lint` (clean), `npm run check` (136 modules, preload list 113 modules, 0 problems), `npm run test:sim` (81 PASS, 0 FAIL - the two new Node checks `touchSizeFits` and `keymapCodeOf` plus the extended `padPickActive` and `promptsMenuHint` among them), and 20 named browser probes in one process (`BROWSER_PATH=... node tests/browser-probes.mjs startup spNoMp preloadList aceTrace backGuard backLeaves phoneHardening touchTuning touchOverlap padActive padMenus padStartTilt emptyCodeKeys keyNamesFollowBindings rebind reducedMotion reducedMotionOs settings firstFlightHint hintModes`: 20 PASS, 0 FAIL, exit 0, 20:51Z-21:04Z, CPU 94 % during the run from my own chrome-headless-shell only). The full `test:browser`, `test:mp` and `test:mp-browser` suites were not re-run (by instruction); their last recorded results on the fixed tree are in 06-REVIEW-FIX (78 / 219 / 56 PASS after a rerun; see the `mpNemesis` judgment below). `gsd-tools query verify.commits` confirms all ten fix hashes exist; `check.decision-coverage-verify` reports 13/13.

## Goal Achievement

### Goal outcome coverage

| Goal outcome | Evidence | Status |
| --- | --- | --- |
| Controls suit the device in one tap | Phone: first-launch chooser with four cards, Arcade first and Recommended (`presetChooser.js:21,51`), one tap stores the preset (`:75`); Esc stores Arcade (`:64`); pause-menu switch (`index.html:245-248`). Pad: Arcade default for every family (`schema.js:43`, `padLayouts.js:24`). Probes padMenus (chooser), padStartTilt (chooser closes on Esc, Arcade flies under a pad's Start) PASS here; phoneChooser, phonePause, padDeck, padSwitch unchanged since bf4fecc and PASS there | VERIFIED (feel -> human) |
| Keys and pads can be tuned | 20 rebindable actions, two slots each (`schema.js:26-38`, `controlsSettings.js:109`); capture now goes through `codeOf(e)` (`controlsSettings.js:175`) so a code-less keyboard binds by its printed key; per-family layout / swap / invert / sensitivity / dead zone (`controlsSettings.js:238-240`, `schema.js:43-44`); per-preset touch sliders (`touch.js:92,404`). Probes rebind, touchTuning, padActive PASS here; keymap* / pad* Node checks PASS | VERIFIED |
| Settings just work | Table-driven audit of all 16 settings (`settings` probe PASS here: defaults, applied, persisted, malformed, paired, covered all true); session override (settingsTouchFlag) and the phone fit (settingsPhone) unchanged since bf4fecc | VERIFIED |
| The first flight starts fast | 113 modulepreload links (112 + `src/controls/layoutLabel.js`, regenerated with `npm run preload`: `index.html:104,106`), preloadList PASS here (113 listed = 113 loaded, 0 mp/net, none twice); `npm run check` 0 problems; bench numbers unchanged (1731 -> 1197 / 2213 -> 1696 ms at 150 ms over HTTP/2 + gzip); WR-06 accepted as is by the owner | VERIFIED (owner-accepted gate) |
| Feels right from the first minute on phone / PC / Deck / Switch | Everything above plus the one-time hint (firstFlightHint, hintModes PASS here), reduced motion, phone hardening, and the nine review fixes below. "Feels right" on real hardware is the human list | human |

### Observable Truths: Roadmap Success Criteria (the contract)

| # | Truth | Status | Evidence (this pass; file:line against HEAD 8c97320) |
| --- | --- | --- | --- |
| SC1 | On a phone the player picks Arcade stick, Tilt or Pro dual-wheel in one tap, then tunes sensitivity, dead zone, invert, button size and opacity; the choice survives a reload; a first-timer starts on a sensible default | VERIFIED | `TOUCH_PRESETS` (`schema.js:22`); null preset flies Arcade (`touch.js:361`); chooser one tap -> `setControls({ touch: { preset } })` (`presetChooser.js:74-75`); sliders write `touch.tune[preset]` (`touch.js:92,404`) through `controls.js:35` -> `save.js:114,169`. touchTuning PASS here (sensitivity doubles the axis, dead zone, invert, size 1.5 stored and reloaded - now drawn at 1.14 on 844x390, wheel 171 px; opacity 0.5). **Changed by WR-07:** the drawn size is `fitTouchSize(size, innerWidth, innerHeight)` (`assist.js:35-39`; `touch.js:338-346` `drawnSize` / `applyScale`), never below 1.0 and untouched up to 1.0; the stored limit is still 0.75-1.5 (`schema.js:41`); Settings shows "Button size 1.5 is drawn at 1.14 on this screen" when they differ (`touch.js:425-431`); touchOverlap PASS (24 combinations, 0 overlaps, drawn 1.14 / 1.02 as expected, note shown exactly when drawn < chosen). See the MOB-02 judgment |
| SC2 | On an iPhone tapping Play asks for motion permission; HUD clear of notch / safe areas; back-swipe does not drop the player out of a flight; portrait shows a rotate prompt; Low Power Mode does not wreck the frame rate | VERIFIED in code + emulation; device -> human | `startGame` calls `askMotion()` synchronously when the saved preset needs tilt **and a gesture is under way** (`session.js:83-91`: `inGesture()` = `navigator.userActivation.isActive`, assumed true where absent - IN-03); `askMotion` has no await before `requestPermission()` (`motion.js:45-52`); padStartTilt PASS (pad Start: 0 asks, permission 'unknown', 'Tap Start or LEVEL' notice x1, Arcade overlay with the saved Tilt kept; LEVEL tap: 1 ask inside a gesture -> granted -> tilt). `viewport-fit=cover` (`index.html:5`), safe-area insets; phoneHardening PASS here (emulated insets, edges, inMenu, notTouch, rotate prompt). **Back guard (changed by WR-02):** one `pushState({ vpFlight: 1 })` at the first trusted input while playing (`phoneGuard.js:36-45`); popstate off the guard entry while playing -> `setPaused(true)`; while not playing (pause however opened, game over, a stale entry) -> `history.back()` once more so the first press leaves; a popstate caused by `offBackGuard` is ignored through `leavingPage()` (`phoneGuard.js:47-56`, `session.js:142-143`); never pushes from popstate. backGuard PASS (back in flight pauses, next back leaves, history.length flat over restarts / map change / Main menu) and backLeaves PASS (Esc pause, pause button, game over: guarded 1, first back leaves). Low power: lowPower unchanged since bf4fecc (file not touched) |
| SC3 | On a PC the player can rebind keyboard keys; conflicts flagged; bindings survive a reload; reset restores defaults | VERIFIED | Bindings by code through `codeMap` (`input.js:72`), **the code now read by `codeOf(e)`** in keydown / keyup / game-over keys / debug keys / `pressedLabel` (`input.js:93,156-157,166-169,181-184,188-191,195`) and in the capture slot (`controlsSettings.js:175-186,193`); `codeOf` returns `e.code` unless empty or 'Unidentified', then the US code of the printed key (`keymap.js:22-47`): a real code always wins, so AZERTY is unchanged (keymapCodeOf: `codeOf({ key: 'a', code: 'KeyQ' }) === 'KeyQ'`). rebind PASS here (tracer, capture, 4 conflicts flagged, B silences hitboxes, Reset, reload keeps Y / U, layout-map labels); emptyCodeKeys PASS (7 default flight keys with `code: ''` hold and release); keymapReserved / keymapCodeMap / keymapLabels / keymapCodeOf PASS. Conflicts allowed-and-flagged (06-04 decision; IN-05 open) - owner to confirm at UAT |
| SC4 | Reduced motion stops drifting / swirling; speed FOV, vignettes, boss alerts checked. Time to first frame and to playable measured and shorter than before. One-time dismissible first-flight hint for the input in use | VERIFIED (POL-02 gate accepted by the owner) | `reducedMotion()` predicate (`settings.js:87`); **changed by WR-05:** the motion clock still stops while reduced (`effects.js:67-68`); each tube and heart is laid on its loop once at the clock's time through a `WeakSet` (`effects.js:16,72-73,78-81`) instead of sitting at home / origin; with motion on the per-frame `moveTube` / `moveCollectible` calls are the same lines as before. reducedMotion PASS (moving, applied, held, bobbing, resumed, calmer, checked); reducedMotionOs PASS (follows, overrides, restored, live, and the new `smooth`: first step after Off on a page that loaded reduced = tube 0.092 m, orb 0.074 m, heart 0.098 m). No seeded draw: `moveTube` / `moveCollectible` draw no random number (06-REVIEW WR-05 reading), and the golden aceTrace matches exactly (181 samples x 3 tiers, fixture untouched) - so players with reduced motion off see no difference. Bench unchanged (see POL-02). Hint: `firstFlightHint.js` builds `hintLines(mode, ctx)` (`:81`), writes `hintsSeen` on dismiss / time-out; **changed by WR-07:** its `--tc-scale` follows the drawn size (`:28,77-78`) and a resize re-fits it (`:136`); firstFlightHint PASS (first, asText, outOfTheWay, dismissed, once, checked), hintModes PASS (switched, pausing, timedOut, showAgain, joyCon, phone) |
| SC5 | Every setting applies immediately, persists, has a sensible default; the dialog fits a phone | VERIFIED | `settings` probe PASS here: 16 rows / 13 controls, defaults, applied, persisted, malformed, paired, covered all true; settingsTouchFlag and settingsPhone unchanged since bf4fecc (`settings.js`, the dialog markup and `style.css` not touched by the fixes). The new `sizeNote` line sits inside the Touch controls fieldset (`touch.js:432`) and is hidden on a roomy screen; touchOverlap measured it on the two phone screens |
| SC6 | Steam Deck built-in controls fly and navigate menus with Deck prompts; Switch Pro / Joy-Cons work with Nintendo labels; prompts and the hint follow the controller; pad sensitivity, dead zone, invert tunable and saved | VERIFIED in emulation; hardware -> human | Family / layouts / prompts unchanged (`padFamily.js`, `prompts.js` glyph tables, `inputMode.js` not touched). **Changed by WR-03:** `pickActivePad` keeps per-slot last-counted values and counts a change only after more than 0.2 of travel (`padLayouts.js:88-109,135-138`); the first sight of a pad is its baseline. padPickActive PASS (a stick flickering 0.12 / 0.13 and -0.38 / -0.37 over 20 polls never takes slot 0; a move to 0.62 does), padActive PASS here (second pad takes over on a real press, family switch), padMenus PASS (nintendo, xbox, joycon, hangar, chooser, adjust, group, once, escOnce). **Changed by IN-01:** `menuHint('start', 'kbm', style, { layoutMap })` names the fixed R as printed (`prompts.js:81-82,95`; `promptHints.js:22,57,63` re-renders when the map answers). padTuning / promptsDeck / padDeck / padSwitch unchanged since bf4fecc |

### Observable Truths: Plan must_haves (82)

The 82 plan truths are the ones the previous report listed; no plan or must_have changed. Below is what the fix round touched in each plan's area and what was re-run; rows without a fix were regression-checked (file untouched, or its probe re-run here).

| Plan | Truths | Status | Evidence / what changed since bf4fecc |
| --- | --- | --- | --- |
| 06-01 Controls in the save + Arcade stick | 9 | 8 VERIFIED, 1 insufficient_spec | `schema.js`, `controls.js`, `save.js` untouched; `assist.js` gained `fitTouchSize` (pure, no browser globals - `npm run lint` with the strict block passes); test:sim 81/81 (controls* / assist* career checks); aceTrace exact; spNoMp PASS (0 mp/net requests on `?sp`, `mpIndexWithMp` true). **Backstop (feel on a real phone) -> human** |
| 06-02 Every preset in one tap | 9 | 8 VERIFIED, 1 insufficient_spec | Motion asked only from a tap that needs tilt, now also **not** from a gamepad Start (IN-03, `session.js:86-91`); padStartTilt PASS. The four presets' sliders: touchTuning PASS (expects the wheel at 171 px = 1.14 x 150 for a stored 1.5 on 844x390 after WR-07). Chooser closes on Esc with Arcade flying (padStartTilt). phoneChooser / phoneMotion / phonePause not re-run here; `presetChooser.js`, `motion.js` untouched; they passed in the fixer's full `test:browser` run (78/78). **Backstop (real iOS prompt) -> human** |
| 06-03 Phone hardening | 7 | 6 VERIFIED, 1 insufficient_spec | Back = pause in flight, one guard entry, popstate never pushes: backGuard PASS. **WR-02:** back at a pause menu / game over leaves on the first press: backLeaves PASS; the module header (`phoneGuard.js:5-10`) and README (`:278`) now say so. Restart / Replay / Main menu / map change through `offBackGuard(() => location.replace())` unchanged (`session.js:144-161`, `mapPicker.js:27`); **WR-01** extends the same pattern to multiplayer: `rejoin` (`mp/index.js:232`) and the room picker's join / single-player / create links (`mp/rooms.js:162,190,199`), with `session.js` importing nothing from `src/mp` (no cycle; `npm run check` 0 problems) - mpNavigationKeepsHistory (mp-browser, not re-run here; 56/56 recorded). Safe areas, rotate prompt, edge guard: phoneHardening PASS. Low power: `phoneGuard.js:88-124` untouched. **Backstop (real iPhone) -> human** |
| 06-04 PC key rebinding | 10 | 10 VERIFIED | **WR-04:** `codeOf` in every keyboard path (above); rebind PASS, emptyCodeKeys PASS, keymapCodeOf PASS (every default key covered by the fallback table; 'Unidentified' / 'Process' / 'Dead' / '' -> ''; reserved Enter still reserved through the fallback). **IN-01:** the Ace Hunt notification names `Shift+<bound aceSpawn key>` or nothing when unbound (`rival.js:249-255`), the game-over hint lists the first key of pitchUp / pitchDown / rollLeft / rollRight and R / G as printed, set with `textContent` (`gameOver.js:30-38,56-57`); keyNamesFollowBindings PASS (default 'Shift+H', rebound 'Shift+J', unbound 'Ace Hunt off', mocked layout map: 'P respawn here ... Y debrief'). `layoutLabel.js` (new, 17 lines) holds the single `getLayoutMap()` lookup and is imported by rival.js, gameOver.js and promptHints.js; it is in the preload list (`index.html:106`, preloadList PASS: not missing, not twice). Zero-input flight identical: aceTrace exact |
| 06-05 Gamepads fly right | 10 | 9 VERIFIED, 1 insufficient_spec | **WR-03:** `pickActivePad` by travel (above); padPickActive, padActive PASS. Arcade / Classic / Joy-Con layouts, D-pad view steps, per-type tuning, id never stored: `padLayouts.js:24-85` and `padFamily.js` untouched; padAxes* / padFamilyTable / padJoyCon / padSteamDeck PASS (test:sim). **Backstop (real Deck) -> human** |
| 06-06 Menus by gamepad | 9 | 8 VERIFIED, 1 insufficient_spec | padMenus PASS here; `session.js` menu code (`topDialog`, `menuStart`, `menuBack`, `menuAdjust`) untouched by the fixes; prompts' `menuHint` gained the optional `ctx` argument only (promptsMenuHint PASS with and without a map). Room picker by pad: `rooms.js` changed only the three navigation calls. **Backstop (Safari Switch order) -> human** |
| 06-07 First-flight hint | 6 | 6 VERIFIED | firstFlightHint, hintModes PASS. The hint's room follows the drawn size (WR-07) and re-fits on resize; touchOverlap asserts no weapon button crosses `#first-flight-hint` in any of the 24 combinations |
| 06-08 Reduced motion | 6 | 6 VERIFIED | **WR-05:** one-time placement on the loop (above); reducedMotion, reducedMotionOs PASS; aceTrace exact; default unchanged |
| 06-09 Settings audit | 7 | 7 VERIFIED | `settings` PASS here; `settings.js`, dialog markup, `style.css` untouched. settingsTouchFlag / settingsPhone not re-run (passed in the fixer's 78/78) |
| 06-10 Faster first frame + docs | 9 | 8 VERIFIED, 1 insufficient_spec | Preload list regenerated for `layoutLabel.js` (113 modules; `npm run check` and preloadList PASS, 0 mp/net entries, spNoMp PASS). README updated for WR-02 (`:278`) and WR-04 (`:226`). Bench not re-run; WR-06 accepted as is by the owner (06-REVIEW-DISPOSITION). **Backstop (phone over mobile data) -> human** |

**Score:** 82/88 truths verified (6 roadmap SCs + 76 plan truths). 6 insufficient_spec (backstop truths that need hardware), 0 PRESENT_BEHAVIOR_UNVERIFIED (every state-transition truth - back guard both ways, motion ask in and out of a gesture, pad hand-over with a jittering idle pad, reduced-motion clock and first placement, hint once-per-mode - has a probe that passed in this process), 0 failed, 0 regressions.

### Review fixes verified (06-REVIEW -> 06-REVIEW-DISPOSITION -> 06-REVIEW-FIX)

| Finding | Commit | Code evidence (HEAD) | Test evidence | Verdict |
| --- | --- | --- | --- | --- |
| CR-01 MP page handled WELCOME / SNAP / FIRE before its world existed | 3314e00 (failing test), bc5569a | `mp/index.js:262-264`: `if (needsRoomPick()) {...} else if (!net.url) startNet(); else onHook('worldReady', startNet);` - `onHook` imported at `:31`; `net.url` is a property of the exported `net` object (`net.js:46`), so a page with no server URL fails at once with the existing 'No multiplayer server for this page' message (`net.js:152-155`) instead of waiting for a hook. `startWorldManifest()` now precedes `if (enemies) startCoop()` (`:61-63`), so the manifest numbers the world as built before the co-op replay can remove units. Ordering holds because `main.js:48` awaits `./mp/index.js` before its body and `runHooks('worldReady')` fires two frames later (`main.js:56-63`); `hooks.js:25-26` keeps registration order. `net.js:25-28,51` document the new contract | mp-browser `lateFramesJoinKeepsWorld` (`tests/mp-browser.mjs:564-600`): holds a joining page's first four frames 600 ms each, records every socket message delivered before the Hangar button is enabled, and asserts `early.length === 0`, `worldManifestState().ok`, the page hash equals the room's, and the server counted / logged no mismatch. Recorded PASS in both full runs (06-REVIEW-FIX); written first as a failing test (3314e00). Not re-run here | FIXED |
| WR-01 MP navigation added history entries | 7ce2978 | `mp/index.js:232` `rejoin` and `mp/rooms.js:162,190,199` go through `offBackGuard(() => location.replace(...))`; `offBackGuard` runs `go()` at once when no guard entry is current and steps off it first otherwise (`session.js:144-161`) | mp-browser `mpNavigationKeepsHistory` (`:602-641`): guard entry on, Hangar rejoin, pause-menu room change - `history.length` unchanged and the guard gone each time. Recorded PASS; not re-run here | FIXED |
| WR-02 one back press swallowed at pause / game over | da09a97 | `phoneGuard.js:47-56`; `session.js:142-143` `leavingPage()`; header and README updated | backLeaves PASS here (esc, button, gameOver all `guarded: 1`, `left: true`); backGuard PASS here (in flight: pause, then leave; restarts history-neutral) | FIXED - MOB-03 "back-swipe does not drop the player out of a flight" still holds (in-flight back pauses); back from a menu now leaves on the first press, as the README says |
| WR-03 idle pad could take the active slot | 9369689 | `padLayouts.js:88-109` `snapshot` / `movedSince` with `MOVED = 0.2`; `:135-138` first sight is the baseline | padPickActive PASS (20-poll flicker across 0.125 never takes the slot; 0.62 does); padActive PASS | FIXED |
| WR-04 empty `KeyboardEvent.code` keyboards could not fly | 8aa9608 | `keymap.js:22-47` `codeOf`; used at `input.js:93,156,166-169,181-184,188-191,195` and `controlsSettings.js:175-186,193`; README `:226` | keymapCodeOf PASS; emptyCodeKeys PASS; rebind PASS (AZERTY labels unchanged) | FIXED |
| WR-05 Off after a reduced load jumped tubes and hearts | 5fecfe1 | `effects.js:16,72-73,78-81`: one placement per object at `_motionTime` while reduced; motion-on path byte-for-byte the same calls | reducedMotionOs `smooth` PASS (0.09 / 0.07 / 0.10 m first step); reducedMotion PASS; aceTrace exact (no draw or simulation change for reduced-motion-off players) | FIXED |
| WR-06 bench gate proves HTTP/2 + gzip only | - | not changed | - | ACCEPTED AS IS by the owner (06-REVIEW-DISPOSITION): the live host's transport is the POL-02 gate |
| WR-07 weapon row overlapped at sizes > 1.0 | 8680b79 | `assist.js:35-39` `fitTouchSize`; `touch.js:163-164,338-350,367-369,425-432`; `firstFlightHint.js:28,77-78,136`; preload list | touchSizeFits PASS (1.14 / 1.02 / 1.5 on a tablet / never below 1.0); touchOverlap PASS (24 combinations, 0 overlaps, every button on screen and >= 36 px, drawn size as expected, note shown iff capped); touchTuning PASS | FIXED by a size cap - see the MOB-02 judgment |
| IN-01 fixed key names ignored rebinding | c407d47 | `rival.js:249-255`; `gameOver.js:30-38,56-57`; `prompts.js:81-82,95`; `promptHints.js:22,57,63`; `layoutLabel.js` new; `index.html:106` | keyNamesFollowBindings PASS; promptsMenuHint PASS; preloadList PASS | FIXED |
| IN-03 pad Start asked for motion outside a gesture | 294f316 | `session.js:83-91` | padStartTilt PASS | FIXED |
| IN-02, IN-04..IN-09 | - | unchanged | - | OPEN by the owner's decision; none leaves a requirement unmet (previous report's table stands) |

### Decision Coverage (06-CONTEXT.md D-01..D-13)

`check.decision-coverage-verify`: 13/13 honored (non-blocking). Re-read against the fixes:

| Decision | Verdict | Evidence |
| --- | --- | --- |
| D-01 four presets | honored | `schema.js:22`; overlays `touch.js:361-376`; touchOverlap flies all four on both screens (`flownRight` true) |
| D-02 Arcade default | honored | `touch.js:361`; `presetChooser.js:21,64`; padStartTilt (Esc on the chooser, Arcade flies) |
| D-03 keep all weapon buttons; size + opacity (+ sensitivity, dead zone, invert) per preset | honored | GUN MSL FLR BOMB NAP LASER in the one overlay markup used by every preset (`touch.js:136-143`; touchOverlap counts 6 buttons in every combination); sliders `touch.js:92,404`; `--tc-opacity` from the flown preset's tune (`touch.js:367`); `--tc-scale` from the flown preset's tune through `fitTouchSize` (`touch.js:338-346`). The decision asks for the sliders per preset; it does not fix the drawn size's upper bound. See the MOB-02 judgment |
| D-04 chooser + pause switch; sliders in Settings | honored | unchanged (`touch.js:171`, `index.html:245-248`, Touch controls fieldset `touch.js:432`) |
| D-05 Arcade default pad layout; Classic kept | honored | unchanged (`schema.js:43`, `padLayouts.js:64-71`); padAxesClassicExact PASS |
| D-06 pad customisation per type; no per-button editor | honored | unchanged (`controlsSettings.js:238-240,269`) |
| D-07 Nintendo confirm / back + family detection + Joy-Con | honored | unchanged (`prompts.js:63-68`, `padFamily.js:61-67`); padMenus nintendo / joycon PASS here |
| D-08 gyro only via Steam Input, documented | honored | README 'Gyro' unchanged; `grep -ri gyro src/` = 0 |
| D-09 face buttons / D-pad assignments | honored | unchanged (`padLayouts.js:24`, `input.js:275`) |
| D-10 pad navigation in MP dialogs | honored | `session.js` `topDialog` / `menuStart` unchanged; `rooms.js` changed only its navigation calls; padRoomPicker recorded PASS (56/56) |
| D-11 Button prompts setting | honored | unchanged (`settings.js:32,42`, `prompts.js:54`) |
| D-12 controls inside save format 1 | honored | `save.js` untouched; test:sim controls* checks PASS |
| D-13 D-pad camera distance / radar range | honored | unchanged (`input.js:275`, `camera.js:16`, `minimap.js:28`) |

### Required Artifacts

`verify.artifacts` on all ten plans was 38/38 at bf4fecc; no plan changed and no declared artifact was removed or shrunk by the fixes (every fix adds code). Wiring (level 3) and data flow (level 4) re-checked by hand for the files the fixes touched:

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `src/controls/assist.js` (`fitTouchSize`) | pure, imported | VERIFIED | imported by `touch.js:49` and `firstFlightHint.js:28`; covered by the strict ESLint block (lint clean); touchSizeFits |
| `src/controls/keymap.js` (`codeOf`) | pure, imported | VERIFIED | `input.js:40`, `controlsSettings.js:39` (controlsSettings still does not import input.js) |
| `src/controls/layoutLabel.js` | one layout-map lookup; preloaded | VERIFIED | 17 lines, exports `keyLabel` / `layoutMap` / `onLayoutMap`; imported by rival.js, gameOver.js, promptHints.js; `index.html:106`; the only module-level side effect is the `getLayoutMap()` promise with a swallowed rejection (`navigator.keyboard` is absent on http:// and in non-Chromium browsers -> optional chaining, no throw) |
| `src/controls/padLayouts.js` (`pickActivePad`) | travel-based active pad | VERIFIED | `input.js:292` unchanged caller; memo shape documented (`:125-126`) |
| `src/ui/phoneGuard.js` | back guard both ways | VERIFIED | imports `leavingPage` from session.js (`:26`); no import from mp / net |
| `src/game/session.js` (`leavingPage`, `inGesture`) | exported / used | VERIFIED | `phoneGuard.js:26,50`; `session.js:91` |
| `src/effects/effects.js` | one-time loop placement | VERIFIED | `_onLoop` WeakSet; no other reader needed |
| `src/ui/touch.js` (`applyScale`, `onTouchScale`) | drawn size to overlay, wheels, hint note | VERIFIED | `wheels` (`:84`) and `WHEEL_TRAVEL` (`:60`) defined before `enable()`; resize / orientationchange listeners (`:163-164`); `onTouchScale` consumed by the Settings note (`:427`) |
| `src/mp/index.js`, `src/mp/rooms.js`, `src/net/net.js` | worldReady-gated connection; replace-navigation | VERIFIED | `onHook` import (`index.js:31`); `offBackGuard` imports (`index.js:50`, `rooms.js:16`); `net.url` (`net.js:46`); `npm run check` finds no cycle |
| `src/entities/rival.js`, `src/game/gameOver.js`, `src/controls/prompts.js`, `src/ui/promptHints.js` | key names from bindings | VERIFIED | rival.js now imports `controls.js` (`:52`), which imports `career.js` (`controls.js:13`): the ESM graph loads the career before `controls()` is read; the aceTrace and keyNamesFollowBindings probes exercise it |
| `index.html` preload list, `README.md` | regenerated / updated | VERIFIED | preloadList 113 = 113; README `:226,278` |
| `tests/controls.mjs`, `tests/browser-probes.mjs`, `tests/mp-browser.mjs` | new checks | VERIFIED | touchSizeFits, keymapCodeOf, padPickActive (extended), promptsMenuHint (extended); backLeaves, emptyCodeKeys, keyNamesFollowBindings, padStartTilt, touchOverlap, reducedMotionOs (extended); lateFramesJoinKeepsWorld, mpNavigationKeepsHistory |

Everything else in the previous report's artifact table is untouched by the fixes and stands.

### Key Link Verification

The 29 plan key links were WIRED at bf4fecc; the fixes changed none of their `from` / `to` / `pattern` lines (re-grepped: `touchPreset(` `touch.js:316,338,418+`, `setCareerControls(` `controls.js:35`, `askMotion(` `session.js:91` / `presetChooser.js:74`, `setPaused(true)` `phoneGuard.js:52`, `location.replace(` inside `offBackGuard` `session.js:159,175` / `mapPicker.js:27`, `codeMap(` `input.js:72,79`, `pickActivePad(` / `padAxes(` `input.js:292,309`, `menuButtons(` `input.js:315`, `onInputModeChange(` `promptHints.js:62`, `effects.js:67` reduced motion, `index.html:15` modulepreload). New links added by the fixes: `mp/index.js:264 -> hooks.js onHook('worldReady')` WIRED; `mp/index.js:232`, `rooms.js:162,190,199 -> session.js offBackGuard` WIRED; `phoneGuard.js:50 -> session.js leavingPage` WIRED; `input.js / controlsSettings.js -> keymap.js codeOf` WIRED; `touch.js / firstFlightHint.js -> assist.js fitTouchSize` WIRED; `rival.js / gameOver.js / promptHints.js -> layoutLabel.js` WIRED. **35/35 WIRED.**

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| --- | --- | --- | --- | --- |
| Touch overlay `--tc-scale` | `fitTouchSize(touchTune(overlay).size, innerWidth, innerHeight)` | career tune + window size | yes (touchOverlap: 1.14 / 1.02 / full; touchTuning 171 px wheel) | FLOWING |
| Settings size note | chosen vs drawn | same | yes (touchOverlap `note` iff capped) | FLOWING |
| Keyboard actions on a code-less keyboard | `codeOf(e)` -> `byCode` | event `key` | yes (emptyCodeKeys 7/7 hold and release) | FLOWING |
| Ace Hunt / game-over / start hint key names | `controls().keys`, `layoutMap()` | career + browser map | yes (keyNamesFollowBindings: H -> J -> none; mocked map P / Y) | FLOWING |
| Active pad | per-slot last-counted snapshot | `navigator.getGamepads()` | yes (padPickActive, padActive) | FLOWING |
| MP connection timing | `onHook('worldReady', startNet)` | world build | yes (lateFramesJoinKeepsWorld `early: 0`, recorded) | FLOWING |

### Behavioral Spot-Checks (run in this process)

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| CPU load before starting anything | `(Get-CimInstance Win32_Processor).LoadPercentage` | 4 %; no chrome / node processes | - |
| Lint | `npm run lint` | clean, exit 0 | PASS |
| Module + preload-list check | `npm run check` | 136 modules 0 problems; preload list 113 modules 0 problems | PASS |
| Pure controls / career / sim checks | `npm run test:sim` | 81 PASS, 0 FAIL | PASS |
| 20 named probes (startup spNoMp preloadList aceTrace backGuard backLeaves phoneHardening touchTuning touchOverlap padActive padMenus padStartTilt emptyCodeKeys keyNamesFollowBindings rebind reducedMotion reducedMotionOs settings firstFlightHint hintModes) | `BROWSER_PATH=... node tests/browser-probes.mjs <names>` | 20 PASS, 0 FAIL, exit 0 (20:51Z-21:04Z) | PASS |
| aceTrace golden | in the run above | exact, 181 samples per tier, fixture not re-recorded | PASS |
| Fix commits exist | `verify.commits 3314e00 bc5569a 7ce2978 da09a97 9369689 8aa9608 5fecfe1 c407d47 294f316 8680b79` | all_valid true, 10/10 | PASS |
| Decision coverage gate | `check.decision-coverage-verify` | 13/13 honored | PASS |
| CPU load after | same | 6 %; no chrome / node process left | - |
| Full `test:browser` / `test:mp` / `test:mp-browser` | not run (by instruction) | last recorded on the fixed tree (06-REVIEW-FIX): 78/78, 219/219, 56/56 on the rerun (run 1: 55/56, `mpNemesis` failed once) | not re-run |
| Startup bench | not run | WR-06 accepted as is; no re-measure asked for | not re-run |

#### `mpNemesis` judgment (one failure in the fixer's first full mp-browser run, pass on the rerun)

Read, not run (`tests/mp-browser.mjs:370-416`). The check scripts the nemesis path on page A after `hangarChangeRejoins`: it waits up to 30 s for an enemy bot to be `shown`, calls `handleCareerDown` three times for the same bot, then `checkNemesisRoster`, polls up to 5 s for `#quest-comms .qc-text` to end with 'in the air!', counts mutations of `.qc-name` for 300 ms more (`saidTwice === saidOnce`), reads the name tags, and asserts the XP bonus (375) once per live match and nothing in warmup. Every step that can miss is a wait on something the page draws from the server's SNAPs or on one shared comms element: a bot not yet `shown` within 30 s on a loaded machine, or any other radio line (a match or quest message) landing in `#quest-comms` inside the 5 s + 300 ms window would flip `comms.text` or the mutation count. Nothing in the fix round touches `careerLink.js`, `bots.js`, `match.js` or the comms element; the only change on that page's path is WR-01's `rejoin` through `offBackGuard` + `location.replace` (the check already waits for `net.status === 'online'` after it) and CR-01's connection now opening on `worldReady` (one world build later, so the first SNAP arrives a little later, still far inside the 30 s wait). My reading: a timing-sensitive check on shared state, unrelated to the Phase 6 fixes in its logic, that passed on the rerun at 4 % CPU - consistent with the fixer's "bot-timing check" note. I cannot be certain without the failing run's `nem` payload, which the fix report did not keep; if it fails again, keep the payload and look first at which of `comms.text`, `saidTwice` or the `shown` wait missed. Not a Phase 6 gap and not a blocker.

### Probe Execution

Step 7c: no `scripts/*/tests/probe-*.sh` declared or present. The project's probes are the browser-probe suite, 20 of which were run above.

### Test Quality Audit

| Test file | Linked req | Active | Skipped | Circular | Assertion level | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| tests/controls.mjs (24) | PC-01, PAD-01/02/03/04, MOB-02 (touchSizeFits) | 24 | 0 | no (expected values are the plan's tables and the review's measured sizes 1.14 / 1.02) | value | OK |
| tests/career.mjs controls/assist (16) | MOB-01, MOB-02 | 16 | 0 | no | value / behavioral | OK |
| tests/browser-probes.mjs (phase probes, 34 incl. the 4 new) | all | 34 | 0 | no; aceTrace compares against a fixture recorded before the phase and not re-recorded (`ACE_TRACE_RECORD` unset) | behavioral (multi-step, measured boxes, permission-call counts, history navigation, first-step distances) | OK |
| tests/mp-browser.mjs lateFramesJoinKeepsWorld / mpNavigationKeepsHistory / padRoomPicker / padCreateRoomAdjust | CR-01 / WR-01 / D-10 | 4 | 0 | no | behavioral (server-side mismatch counter, history.length) | OK (not re-run; recorded 56/56) |

No `skip` / `todo` / `xit` patterns in any test file. The fixer wrote CR-01's test first and recorded it failing (3314e00); backLeaves, emptyCodeKeys, keyNamesFollowBindings, padStartTilt, touchOverlap and the `smooth` step are each documented as failing without their fix (06-REVIEW-FIX).

### Requirements Coverage

| Requirement | Source plans | Description | Status | Evidence |
| --- | --- | --- | --- | --- |
| MOB-01 | 06-01, 06-02 | Arcade / Tilt / Pro preset in one tap; saved; sensible default | SATISFIED | SC1; padStartTilt, touchOverlap (all four presets fly), touchTuning (reload) |
| MOB-02 | 06-02 | Sliders for sensitivity, dead zone, invert, button size and opacity per preset | SATISFIED (size cap owner-accepted) | touchTuning; `TOUCH_LIMITS.size` 0.75-1.5 stored (`schema.js:41`); the drawn size is held at what the screen fits (`fitTouchSize`), disclosed in Settings. See the judgment below |
| MOB-03 | 06-02, 06-03 | iOS motion permission from the Play tap, safe areas, back-swipe guarded, landscape prompt, Low Power Mode handled | SATISFIED in code + emulation; real device -> human | SC2. WR-01 and WR-02 fixed: multiplayer navigation is now history-neutral too, and back from a menu leaves on the first press while back in flight still pauses (backGuard + backLeaves). IN-03 fixed: a pad's Start never asks outside a gesture |
| PC-01 | 06-04 | Rebind keys; saved; conflicts flagged; reset | SATISFIED | SC3. WR-04 fixed (code-less keyboards fly by the printed key; real codes win); IN-01 fixed (notifications and hints name the bound keys) |
| PAD-01 | 06-05, 06-06 | Steam Deck built-in controls fly with a sensible default mapping; Deck button names | SATISFIED in emulation; real Deck -> human | unchanged: padDeck, promptsDeck, padSteamDeck; padMenus PASS here |
| PAD-02 | 06-05, 06-06 | Switch Pro Controller and Joy-Cons recognised, correct mapping, Nintendo labels, menus + flight | SATISFIED in emulation; real pads -> human | unchanged: padSwitch, padJoyCon, padFamilyTable; padMenus nintendo / joycon PASS here |
| PAD-03 | 06-06, 06-07 | Prompts and the first-flight hint show the controller's glyphs | SATISFIED | hintModes, padMenus PASS here; promptsGlyphs PASS. Glyphs are text labels, as before |
| PAD-04 | 06-05 | Pad sensitivity, dead zone, invert sliders saved per controller type | SATISFIED | padTuning (unchanged files); WR-03 fixed so the pad in hand keeps the input (padPickActive, padActive) |
| POL-01 | 06-08 | Reduced motion: tubes / hearts stop; speed FOV, vignettes, boss alerts checked | SATISFIED | SC4; WR-05 fixed (reducedMotionOs `smooth`); aceTrace exact |
| POL-02 | 06-07, 06-10 | Time to first frame and to playable measured and improved; one-time dismissible first-flight hint | SATISFIED (gate accepted by the owner, WR-06) | Hint half: firstFlightHint, hintModes. Measurement half: 1731 -> 1197 / 2213 -> 1696 ms at 150 ms over HTTP/2 + gzip (06-10-SUMMARY), the live host's transport, accepted as the gate in 06-REVIEW-DISPOSITION; over plain HTTP/1.1 66-70 ms slower, localhost unchanged. The preload list now carries 113 modules and still checks clean |
| POL-03 | 06-09 | Every setting applies immediately, persists, has a default; dialog fits a phone | SATISFIED | SC5; `settings` PASS here |

All 11 phase requirement IDs are claimed by at least one plan; REQUIREMENTS.md maps exactly these 11 to Phase 6. **No orphaned requirements.**

#### MOB-02 judgment after the WR-07 size cap

MOB-02 reads "Each preset has sliders for sensitivity, dead zone, invert, and button size and opacity"; D-03 reads "size and opacity sliders per preset". Both ask for the sliders, per preset, and that they work. After the cap:

- The five sliders exist per preset, apply at once and survive a reload (touchTuning PASS: stored 1.5 reloads as 1.5). The slider's range is unchanged (0.75-1.5, `schema.js:41`) and the stored value is the player's choice, never the capped one.
- What changed is the **drawn** size above 1.0 on screens that cannot hold it: `min(chosen, (height - 146) / 214, (width - 248) / 408)`, never below 1.0 - 1.14 on 844x390, 1.02 on 667x375, the full size on a tablet (touchSizeFits, touchOverlap). On a 667x375 phone the size slider is therefore nearly inert above 1.0 (1.02 drawn for anything from 1.02 to 1.5); on 844x390 it has 1.0-1.14 of real travel. Settings says so in words whenever the two differ.
- The alternative the review measured - the chosen size drawn in full - put NAP / LASER under the non-interactive Ace Hunt panel (taps lost) and MSL / FLR under the first-flight hint (taps dismiss the hint) on both phone screens, which breaks MOB-01's "flyable" at those sizes. The fixer's search found no placement of the five buttons that fits 667x375 at 1.5 with GUN, BOOST, the stick and the three panels where they are, so the choices were the cap, moving panels, or shrinking buttons; the owner chose the cap (06-REVIEW-DISPOSITION).

**Plainly: MOB-02 is still met.** The requirement is the sliders per preset, and they are all there and working; the cap narrows what the upper part of the size range can do on short phones and tells the player, which is a bounded, disclosed layout limit, not a missing or broken slider. It is recorded as the owner's accepted outcome, and the playtest item 4 asks the owner to confirm the capped size still reads as "bigger" on a real phone. If the owner later wants the full 1.5 on short phones, that is the "move the objective line and the Ace Hunt panel" option from the review, a new decision rather than a gap in this one.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| --- | --- | --- | --- | --- |
| (all 20 implementation + 3 test files changed in 3314e00..8680b79) | - | TBD / FIXME / XXX / TODO / HACK / placeholder / not yet implemented | none found | - |
| `src/controls/layoutLabel.js` | 13 | module-level `getLayoutMap()` call at import (a promise; rejection swallowed) | Info | same convention break as `inputMode.js` / `promptHints.js` noted under IN-07; no state write, no throw |
| `src/ui/controlsSettings.js:190-197` | - | IN-06 keyup listener leak on blur | Info (open by owner) | unchanged |
| `src/ui/controlsSettings.js:290-295` | - | IN-02 Controls group auto-open | Info (open by owner) | unchanged |
| `src/input.js:276-281` | - | IN-07 module-level `setSetting` at load | Info (open by owner) | unchanged |
| `src/ui/touch.js:163,336-348` | - | IN-08 `applyPreset` on every controls change | Info (open by owner) | unchanged |
| `.pad-hint`, inline styles | - | IN-04 / IN-05 / IN-09 | Info (open by owner) | unchanged |

Re-verification evidence gate (#3304): no new blocker was raised on this pass, so nothing needed downgrading.

### Advisory (New Scope, Unevidenced)

None.

### Prohibitions (must_haves.prohibitions)

| Plan | Prohibition | Tier | Enforcement evidence (this pass) | Disposition |
| --- | --- | --- | --- | --- |
| 06-01 | MUST NOT lose or reset a career to add controls | test | `save.js` untouched; test:sim 81/81 incl. controlsFormatOne, controlsOldClientKeepsCareer, controlsExportRoundTrip | verified |
| 06-02 | MUST NOT ask for motion access except from a tap that needs tilt | test | padStartTilt PASS (a pad's Start asks nothing; LEVEL asks inside the tap) - IN-03 closed the one gesture-less ask; `phoneMotion` / `phoneChooser` recorded PASS on the fixed tree | verified |
| 06-02 | MUST NOT force or repeat the choice; playable without picking | test | padStartTilt (Esc on the chooser, Arcade flies); phoneChooser / phoneArcade recorded | verified |
| 06-03 | MUST NOT trap the player: at most one guard entry, flight only, first back pauses, second leaves, popstate never pushes | test | backGuard PASS; backLeaves PASS; `phoneGuard.js:47-56` only ever calls `history.back()`, never `pushState`, from popstate | verified |
| 06-04 | MUST NOT let a binding take away Escape / Enter / Tab; Reset always restores | test | keymapReserved, keymapCodeOf (`codeOf` of a code-less Enter is still reserved), rebind PASS; `input.js:160-164` decide Escape / Enter by `e.key` before the bindings | verified |
| 06-05 | MUST NOT store or export a controller's identity | test | `pickActivePad` memo keeps numbers only (`padLayouts.js:90-96`); padTuning leaks recorded PASS; `cleanControls` unchanged | verified |
| 06-06 | MUST NOT let gamepad navigation skip a dialog's checks: confirm = click, back = Esc only | test | padMenus PASS; `session.js` menu code untouched; room joins still go through the row's own click (`rooms.js:162`) | verified |
| 06-07 | MUST NOT nag or obstruct: once per mode, never pauses / blocks / steals input, always leaves | test | firstFlightHint outOfTheWay / once / dismissed, hintModes timedOut / pausing PASS; touchOverlap: the hint never sits on a weapon button | verified |
| 06-08 | MUST NOT ignore the system reduce-motion preference by default; only an explicit Off overrides | test | reducedMotionOs follows / overrides / restored / live PASS | verified |

No judgment-tier prohibitions in this phase; nothing flagged.

### Human Verification Required

See the `human_verification` frontmatter (15 items, matching 06-UAT.md's 15 checks, wording updated for the fixes). They are the owner's postponed playtest, not failures: the POL-02 gate confirmation; real iPhone Safari (motion prompt inside the tap and none from a pad's Start, notch and home indicator, edge back-swipe pauses in flight and leaves from a menu, Low Power Mode, preset feel, the capped button sizes); Android Chrome; Steam Deck Game Mode and Desktop Mode (built-in controls, Deck names, D-pad-only menus, the room picker with no 'map differs' message now that CR-01 is fixed, one press one action); Switch Pro Controller, Joy-Con pair and a single sideways Joy-Con; Xbox and DualSense (names, per-type tuning, an idle pad on the desk, the invert carry-over); PC key rebinding including AZERTY and the bound-key names in notifications and hints; reduced motion On / Off in a boss fight and a tube run including the loaded-reduced-then-Off case; the grouped Settings; camera distance and radar range feel; first-flight hint timing and placement at every button size; and the six backstop truths.

### Gaps Summary

**No gap blocks the phase goal, and nothing regressed.** Every roadmap success criterion is observably true in the current tree (HEAD 8c97320), re-checked after the review fix round: the four phone presets with a one-tap chooser and per-preset sliders in the format-1 career; motion access asked synchronously inside a tap and never from a gamepad Start; safe areas, the back guard that pauses in flight and now leaves on the first press from a menu, the rotate prompt and the Low Power notice; 20 rebindable keys with flagged conflicts, a reset, a printed-key fallback for keyboards that send no code, and notifications that name the bound keys; Arcade / Classic / Joy-Con pad layouts with family detection, an active-pad rule that an idle pad cannot steal, per-type tuning and the D-pad view steps; Nintendo confirm / back, generic top-dialog navigation, prompts and a Button prompts override; the one-time first-flight hint that keeps clear of the touch controls at every button size; reduced motion as Auto / On / Off with a stopped motion clock and a first placement that never jumps; a table-driven settings audit; and a generated, checked modulepreload list (113 modules) behind a first frame about 30 % faster at 150 ms latency on the live host's transport, which the owner has accepted as the POL-02 gate.

All nine review findings the owner asked to fix (CR-01, WR-01..WR-05, WR-07, IN-01, IN-03) are in the code with file:line evidence above, each with a test that the fixer recorded as failing without it; the nine fix probes and checks I could run in one process pass here (backLeaves, emptyCodeKeys, keyNamesFollowBindings, padStartTilt, touchOverlap, reducedMotionOs `smooth`, padPickActive, keymapCodeOf, touchSizeFits), and the two multiplayer checks (lateFramesJoinKeepsWorld, mpNavigationKeepsHistory) are recorded green on the fixed tree. The golden aceTrace is exact, so no fix changed the seeded simulation. WR-06 is accepted as is; IN-02 and IN-04..IN-09 are open by the owner's decision and leave no requirement unmet. MOB-02 is still met after the WR-07 size cap (judgment above).

The status is `human_needed` because of the hardware, feel and decision items in the postponed playtest (06-UAT.md, 15 checks pending); there are no `gaps_found` items, and nothing in the code stops the phase from being marked complete once the owner's playtest is done or waived.

---

_Verified: 2026-10-09T21:05:00Z_
_Verifier: Claude (gsd-verifier)_
