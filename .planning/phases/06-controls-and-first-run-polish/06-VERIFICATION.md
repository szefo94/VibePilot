---
phase: 06-controls-and-first-run-polish
verified: 2026-10-09T13:58:00Z
verified_head: bf4fecc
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
  - src/controls/padFamily.js
  - src/controls/padLayouts.js
  - src/controls/prompts.js
  - src/controls/schema.js
  - src/core/settings.js
  - src/effects/effects.js
  - src/game/session.js
  - src/input.js
  - src/main.js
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
covered_digest: "v3:sha256:36cfb4703068d39bf7dbbda3bf1d670d1bd233e183c14045cd7e1dc0f90b6e89"
behavior_unverified: 0
insufficient_spec: 6
overrides_applied: 0
decision_coverage:
  honored: 13
  total: 13
  not_honored: []
insufficient_spec_items:
  - truth: "06-01 (backstop): Arcade auto-throttle (cruise 0.75 x maxSpeed, band 0.1) and the 0.2 coordinated-yaw mix feel right on a real phone"
    why: "Tagged backstop. The constants are implemented (assist.js CRUISE / THROTTLE_BAND / YAW_MIX; assistAutoThrottle passes) but feel needs a phone in hand"
  - truth: "06-02 (backstop): On a real iPhone (Safari, LAN https via --tls) the Tilt card and the Start tap raise the iOS motion prompt once; tilt flies after Allow; Deny falls back to the stick"
    why: "Tagged backstop. phoneMotion / phoneChooser prove the call is synchronous inside the tap with navigator.userActivation.isActive true against a stubbed DeviceMotionEvent.requestPermission; the real iOS prompt exists only on the device"
  - truth: "06-03 (backstop): On a real iPhone the HUD stays clear of the notch and home indicator in both landscape directions, an edge back-swipe pauses, and Low Power Mode keeps normal speed and shows the notice once"
    why: "Tagged backstop. phoneHardening proves the layout against CDP-emulated insets (top 11 / left 47 / bottom 21 / right 59) and lowPower proves the 30 ms median rule; the iOS gesture and the throttling exist only on the device"
  - truth: "06-05 (backstop): On a real Steam Deck (Game Mode, Chrome as a non-Steam game, 'Gamepad with Mouse Trackpad' template) the built-in controls fly as the Arcade layout describes"
    why: "Tagged backstop. padDeck proves the mapping against a stubbed vendor-28de pad on a 1280x800 Linux UA; a real Steam Input id and template were not tried"
  - truth: "06-06 (backstop): In Safari a Switch Pro Controller's A and B arrive in the assumed positions (bottom = index 0); Button prompts corrects a device that reports them the other way"
    why: "Tagged backstop. The override path is proven (prompts probe, 'override'); Safari's real button order is not reproducible by a stub"
  - truth: "06-10 (backstop): On a real phone over mobile data the start menu and first frame appear clearly sooner than before the phase"
    why: "Tagged backstop. The gain is measured at 150 ms emulated latency over HTTP/2 + gzip on a desktop (1731 -> 1197 ms first frame, 2213 -> 1696 ms playable); no phone over mobile data was measured"
prohibitions_flagged: []
human_verification:
  - test: "POL-02 transport decision (owner): read 06-10-SUMMARY 'Startup measurements' and tests/startup-bench.mjs --assert-faster. Decide whether 'faster than before' over HTTP/2 + gzip (what GitHub Pages serves) is the accepted gate, given that over HTTP/1.1 uncompressed (scripts/serve.mjs) the phase is 66-70 ms slower and on localhost unchanged. Optionally re-run `npm run bench:startup -- --compare 86b88f6,WORKTREE --latency 150 --runs 5 --assert-faster` on an idle machine"
    expected: "Owner ratifies the HTTP/2 gate (or asks for the gate to be hardened: >=5 runs, a margin, both transports recorded). The 1731 -> 1197 ms / 2213 -> 1696 ms medians reproduce within noise"
    why_human: "The executor changed the bench's host after the HTTP/1.1 gate failed; whether that is the right definition of 'improved' is the owner's call, and the bench is load-sensitive (this verification ran at 73-97 % CPU, so I did not re-measure)"
  - test: "Real iPhone, Safari, over the LAN (`npm run mp-server -- --tls --host 0.0.0.0`, open https://<PC address>:8787/?sp, accept the self-signed certificate). Fresh profile: tap the Tilt card in the chooser; later Start with Tilt saved; the pause menu's Hybrid button; LEVEL after a Deny; the Pro TILT toggle"
    expected: "The iOS motion prompt appears inside the tap itself (once per page), never on load. After Allow the phone steers; after Deny the Arcade stick flies with one message, LEVEL stays on screen and tapping it asks again. After Restart (?autostart) a tilt player may need one LEVEL tap"
    why_human: "The real iOS permission prompt and its gesture requirement exist only on the device; the probes use a stub"
  - test: "Same iPhone (one with a notch): fly in both landscape directions; swipe from the left and right screen edges during a flight; pause with the pause button then swipe back; crash then swipe back; switch Low Power Mode on and fly 10 s"
    expected: "Stats, minimap, ammo, objective, Ace Hunt panel, system buttons, stick, BOOST, GUN and weapon row stay clear of the notch and the home indicator. An edge swipe in flight pauses on the same page (does not leave). From the pause menu or game over, the first back press may do nothing visible and the second leaves (WR-02; decide whether that is wanted). With Low Power Mode the game speed stays normal and one 'Low frame rate' notice shows"
    why_human: "Safe-area insets, the iOS back gesture and Low Power Mode throttling exist only on the device"
  - test: "Same iPhone and an Android phone (Chrome): fly each preset for a minute - Arcade stick (cruise speed, yaw-into-turn, stick and BOOST under the thumbs), Tilt, Hybrid (small right stick), Pro wheels; then Settings -> Controls -> Touch controls: move sensitivity, dead zone, invert, button size 1.25 and 1.5, opacity 0.3"
    expected: "Each preset is flyable and the sliders change the feel at once and survive a reload. At button size 1.0 nothing overlaps. Above 1.0 on a short screen (e.g. 667x375) the weapon row crosses the objective line, the Ace Hunt panel (a tap on NAP / LASER there is lost) and the first-flight hint (WR-07) - decide whether to limit the size on short screens, move those panels, or wrap the row"
    why_human: "Feel, thumb reach and readability are judgments; the WR-07 overlap table comes from one scratch run, not a probe"
  - test: "Android Chrome: fresh profile -> chooser -> Arcade; portrait; Android back gesture during a flight; tilt presets"
    expected: "The chooser shows once with four cards; the rotate prompt covers the chooser and every menu in portrait and goes in landscape; the back gesture pauses rather than leaves; tilt steers without a permission prompt (Android has none) or shows 'No motion sensor' and flies the stick after 3 s"
    why_human: "Android's back gesture and sensor behaviour were not checked on hardware (06-02 notes it)"
  - test: "Steam Deck, Game Mode: Chrome added as a non-Steam game with the 'Gamepad with Mouse Trackpad' template (README 'Steam Deck'). Fly; pause; Settings (fold / unfold the groups, change Reduced motion and Button prompts); Hangar; then /?mp: pick a room in the room picker with the D-pad and A, open Create room and change the mode with D-pad right"
    expected: "Left stick pitch / roll, right stick yaw / throttle, R2 guns, L2 missiles, L1 flares, R1 bombs, A napalm, X laser, Y / View day-night, D-pad camera distance and radar range, Menu pauses. Prompts say A B X Y, L1 R1, L2 R2, View, Menu; A confirms, B backs; every dialog including the room picker and create-room form works by pad alone and each press acts once. The joined room reports no 'Your map differs from the room's' (if it does, that is CR-01 - a multiplayer start-up race older than this phase, see Gaps Summary)"
    why_human: "Real Steam Input ids, the template, and Game Mode cannot be stubbed; the mp-browser padRoomPicker check was not re-run here (suite excluded by instruction; last recorded 54/54 on the ad1c2f3 tree)"
  - test: "Steam Deck, Desktop Mode (Chrome window): the same menus; press A and B in Settings; press B in flight"
    expected: "One press acts once even though Steam also types Enter / Esc for A / B (150 ms echo guard); B in flight pauses (Steam types Esc). If a press acts twice or a press is lost, the window may need tuning"
    why_human: "Whether Steam sends both the button and the key, and within 150 ms, exists only on the device (06-06 D5)"
  - test: "Switch Pro Controller on PC (Chrome and Edge) and, if possible, Safari: menus and flight. Then a Joy-Con pair, then one Joy-Con held sideways"
    expected: "Prompts show Nintendo letters (B A Y X, L R, ZL ZR, - +); A (right button) confirms, B (bottom) backs. The pair flies Arcade by position. One Joy-Con: its stick steers, throttle automatic, hold the bottom button to boost, SR guns, SL missiles, + or - pauses, position names in prompts, the stick moves menu focus. In Safari, if the wrong button confirms, Settings -> Button prompts -> Nintendo or Xbox corrects it"
    why_human: "Real Nintendo ids, Chrome's axis orientation for a sideways Joy-Con and Safari's button order are not stubbable (06-05 D11, 06-06 D13)"
  - test: "Xbox controller and DualSense on PC: fly, open menus, tune each in Settings -> Controls -> Gamepad (layout Classic, swap sticks, invert pitch / yaw, sensitivity, dead zone), reload, switch pads"
    expected: "Xbox shows A B X Y / LB RB / LT RT / View Menu; DualSense shows the PlayStation glyphs / L1 R1 / L2 R2 / Create Options. Each type keeps its own tuning after a reload; the other type is untouched. The pad you pick up is the one that flies (if a pad on the desk with a worn stick steals the input, that is WR-03). If you had Invert pitch on before this build, every pad type starts inverted once (06-05 D9) - confirm that carry-over is wanted"
    why_human: "Real ids under Windows XInput hide the brand (06-06); feel and the carry-over decision are the owner's"
  - test: "PC key rebinding: Settings -> Controls -> Keyboard. Bind Fire to Left Shift, bind the same key to two actions, bind B (a debug key), press Reset keys to defaults. Repeat with a non-QWERTY layout (e.g. AZERTY) in Chrome or Edge"
    expected: "A rebound key works at once and after a reload; a double binding marks both rows with a count and drives both actions (decide whether conflicts should instead be refused - the plan allowed them); a key on a debug shortcut silences that shortcut; Reset restores the defaults and clears the flags. On AZERTY the slots and both controls lists show the printed letters (Z for KeyW etc.); the fixed game-over keys R and G and the Ace Hunt 'Shift+H' notification still say R / G / H (IN-01)"
    why_human: "Readability and a real keyboard layout map are not observable headless; the conflict policy is an owner decision"
  - test: "Reduced motion: Settings -> Display -> Reduced motion On, then a Freaky-mode boss fight and a tube run; Off; Auto with the OS reduce-motion option on. Also: load the page with On stored, open Settings from pause while inside a tube, switch Off, resume"
    expected: "On: tubes hold still, hearts bob but do not swirl, the speed zoom tops at 80 degrees, the boss vignette is a steady tint, alerts appear without scale-in, warnings show steadily, CLOSE KILL still shows for 1.6 s. Off restores today's motion. Auto follows the OS from the first paint. In the last case the tubes and hearts jump onto their loop in one step (up to 42 m) when Off is picked (WR-05) - decide whether that needs the one-frame placement fix"
    why_human: "Whether the calm version still reads well is a visual judgment; the enraged frame has no probe"
  - test: "Settings dialog on a phone (from the start menu and from pause) and on the Steam Deck with the D-pad only; then on a desktop"
    expected: "Four groups (Sound, Game, Display, Controls); Sound and Game open first; on a touch device Controls starts open with Touch controls first (about five screens tall at 844x390 - decide whether it should start folded); no sideways scrolling; Done reachable. On a desktop the 340 px groups put long selects under their labels (06-09 notes this look change)"
    why_human: "Comfort and the desktop look are judgments; the probes measure boxes only"
  - test: "Camera distance and radar range: in flight press Z / O (or D-pad up-down / left-right) through close / normal / far and near / normal / far; check the Settings selects follow"
    expected: "Close (0, 6, -16) and far (0, 11, -30) feel usable; the radar's near (0.5x) and far (2x) ranges are readable (labels may crowd at far)"
    why_human: "The values are proven (padDpad); whether they are the right distances is feel"
  - test: "First-flight hint on each device (clear hintsSeen with Settings -> Show controls hint again): keyboard, phone preset, gamepad"
    expected: "The hint names the controls in your hands (your own keys; the preset on screen; the pad's layout with its button names), sits clear of the HUD and the touch controls at size 1.0, goes away on a tap / Got it / Enter or after about 12 s of flight, hides behind menus, and does not return on the next flight. A pad cannot dismiss it (IN-04). Decide whether 12 s and 'once per input mode' are right"
    why_human: "Placement and readability on real screens; the 12 s and once-per-mode choices are the owner's"
  - test: "Backstop truths (insufficient_spec_items): Arcade feel, the iOS prompt, the iPhone hardening, the Steam Deck mapping, Safari's Switch button order, mobile-data start-up"
    expected: "Each holds on the real device as described in the item"
    why_human: "Tagged verification: backstop in the plans - they need hardware, not a stub"
---

# Phase 6: Controls and First-Run Polish Verification Report

**Phase Goal:** On a phone, a PC, a Steam Deck or with a Switch controller, the game feels right from the first minute. Controls suit the device in one tap, keys and pads can be tuned, settings just work, and the first flight starts fast.
**Verified:** 2026-10-09T13:58:00Z (HEAD bf4fecc; the phase diff is 86b88f6..HEAD, 61 commits, 58 of them `(06-xx)`)
**Status:** human_needed
**Re-verification:** No - initial verification

> **MVP-mode note:** ROADMAP marks Phase 6 `Mode: mvp`, but the goal is not a User Story (no "As a ... / I want to ... / so that ..."). As in Phase 3, verification went ahead goal-backward against the 6 roadmap success criteria and all 10 plans' must_haves. Set a User Story with `/gsd-mvp-phase 6` if later tooling needs it.

> **What I ran myself (this machine, Node 24):** `npm run lint` (clean), `npm run check` (135 modules, preload list 112 modules, 0 problems), `npm run test:sim` (79 PASS, 0 FAIL: 12 sim + 45 career + 22 controls), and 30 named browser probes in one process (`node tests/browser-probes.mjs ...`, exit 0, 7 min 24 s; CPU 91 % at the start because another session's `chrome-headless-shell` was running, 14 % at the end - no probe failed, so no re-run was needed). The full `test:browser`, `test:mp` and `test:mp-browser` suites were not re-run (by instruction); their last results are in 06-10-SUMMARY (73 / 219 / 54 PASS). Nothing was started that I had to stop.

## Goal Achievement

### Goal outcome coverage

| Goal outcome | Evidence | Status |
| --- | --- | --- |
| Controls suit the device in one tap | Phone: first-launch chooser with four cards, Arcade first and Recommended (`presetChooser.js:21,51`), one tap stores the preset (`:75`); Esc stores Arcade (`:64`); pause-menu switch (`index.html:245-248`). Pad: Arcade default for every family (`schema.js:43`, `padLayouts.js:24`). Probes phoneChooser, phonePause, padDeck, padSwitch PASS | VERIFIED (feel -> human) |
| Keys and pads can be tuned | 20 rebindable actions, two slots each (`schema.js:26-38`, `controlsSettings.js:109`); per-family layout / swap / invert / sensitivity / dead zone (`controlsSettings.js:238-240`, `schema.js:43-44`); per-preset touch sliders (`touch.js:92,404`). Probes rebind, padTuning, touchTuning PASS; keymap* and pad* Node checks PASS | VERIFIED |
| Settings just work | Table-driven audit of all 16 settings (`settings` probe: defaults, applied, persisted, malformed, paired, covered all true); session override keeps a touch from saving mouse steering off (settingsTouchFlag); four folding groups fit 844x390 and 667x375 (settingsPhone) | VERIFIED |
| The first flight starts fast | 112 modulepreload links generated from the static graph (`index.html:15-128`, `scripts/preload-list.mjs`, preloadList probe: 112 listed = 112 loaded, 0 mp/net); Controls rows deferred to first Settings show (settingsControlsDeferred: 0 -> 20 rows); bench: 1731 -> 1197 ms first frame, 2213 -> 1696 ms playable at 150 ms latency over HTTP/2 + gzip (startup-after.json). Over HTTP/1.1 uncompressed 66-70 ms slower; localhost unchanged. See POL-02 below | VERIFIED on the deployed transport (owner to ratify) |
| Feels right from the first minute on phone / PC / Deck / Switch | Everything above plus the one-time hint for the input in use (firstFlightHint, hintModes PASS), reduced motion, phone hardening. "Feels right" on real hardware is the human list | human |

### Observable Truths: Roadmap Success Criteria (the contract)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | On a phone the player picks Arcade stick, Tilt or Pro dual-wheel in one tap, then tunes sensitivity, dead zone, invert, button size and opacity; the choice survives a reload; a first-timer starts on a sensible default | VERIFIED | `TOUCH_PRESETS` arcade/tilt/pro/hybrid (`schema.js:22`); null preset flies the Arcade overlay (`touch.js:345`, `schema.js:15`); chooser one tap -> `setControls({ touch: { preset } })` (`presetChooser.js:74-75`); sliders `TUNE_SLIDERS` + invert (`touch.js:92,404`) write `touch.tune[preset]` through `setControls` -> `setCareerControls` (`controls.js:35`) -> career record (`save.js:114,169`). phoneArcade (reload keeps preset, `v === 1`), phoneChooser, touchTuning (sensitivity doubles the axis, dead zone, invert, size 1.5 -> 225 px, opacity 0.5, reload keeps all), phonePause PASS. Default-selection from real phones is v2 (ROADMAP note) |
| SC2 | On an iPhone tapping Play asks for motion permission; HUD clear of notch / safe areas; back-swipe does not drop the player out of a flight; portrait shows a rotate prompt; Low Power Mode does not wreck the frame rate | VERIFIED in code + emulation; device -> human | `startGame` calls `askMotion()` synchronously when the saved preset needs tilt (`session.js:86`); `askMotion` calls `DeviceMotionEvent.requestPermission()` without an await before it (`motion.js:45-52`); phoneMotion PASS (0 asks on load, Start asks with `userActivation.isActive` true, refusal -> stick + one message, LEVEL asks again). `viewport-fit=cover` (`index.html:5`), 32 `safe-area-inset` uses in style.css, phoneHardening PASS with emulated insets (outside = []). Back guard: one `history.pushState({ vpFlight: 1 })` at the first trusted input while playing (`phoneGuard.js:34-43`), popstate -> `setPaused(true)` (`:49`), never pushes from popstate; backGuard PASS (pause on back, second back leaves, restarts replace: history.length unchanged over two sorties, a map change and Main menu). `#rotate-prompt` own layer z-index 10000 (`phoneGuard.js:81-85`, `style.css:1051-1053`), phoneHardening upright / square / turnedBack PASS. Low power: median frame interval >= 30 ms over 5 s of flight -> one notice (`phoneGuard.js:88-124`), lowPower PASS (29.9 ms none, 30 ms notice; simulated time = frame time within 2 %) |
| SC3 | On a PC the player can rebind keyboard keys; conflicts flagged; bindings survive a reload; reset restores defaults | VERIFIED | Bindings by `KeyboardEvent.code` through `codeMap` (`input.js:72,156`); capture, Backspace / Delete clear, Esc cancels, reserved Escape / Enter / NumpadEnter / Tab (`keymap.js:17`, `controlsSettings.js:178`); `conflicts()` marks both rows and counts (`controlsSettings.js:116-136`); Reset writes every `DEFAULT_BINDINGS` (`:204`). rebind PASS (tracer, capture, flags: 4 conflicts, B fires a missile with hitboxes silent, Reset clears, reload keeps Y / U, `v === 1`, layout-map labels); keymapDefaultsMatchToday, keymapNoDefaultConflicts, keymapConflicts, keymapReserved, keymapCodeMap, keymapLabels PASS. Conflicts are allowed-and-flagged (06-04 decision) - owner to confirm at UAT |
| SC4 | Reduced motion stops drifting / swirling; speed FOV, vignettes, boss alerts checked. Time to first frame and to playable measured and shorter than before. One-time dismissible first-flight hint for the input in use | VERIFIED (POL-02 'shorter' holds over HTTP/2 + gzip; see Requirements) | `reducedMotion()` predicate (`settings.js:87`), tubes / hearts and their clock stand still (`effects.js:64-76`), `fastFov()` 80 / 88 read each frame (`camera.js:21,25`), `body.reduced-motion` rules (`style.css:734,1082,1134-1135`), `body.motion-on` opt-out. reducedMotion PASS (moving, applied, held, bobbing, resumed 0.09 m step, calmer, checked), reducedMotionOs PASS (follows, overrides, restored, live). Bench + JSON: see POL-02. Hint: `firstFlightHint.js` builds `hintLines(mode, ctx)` (`:78`), writes `hintsSeen` on dismiss / time-out (`:103,146`), static import in `main.js:44`; firstFlightHint PASS (first, asText, outOfTheWay, dismissed, once, checked), hintModes PASS (switched, pausing, timedOut, showAgain, joyCon, phone) |
| SC5 | Every setting applies immediately, persists, has a sensible default; the dialog fits a phone | VERIFIED | `settings` probe audits 16 rows / 13 controls: defaults, applied, persisted (one reload after all changes), malformed (per-setting fallback, volume clamp, unknown keys dropped), paired controls, coverage gate all true; settingsTouchFlag PASS (override never written, `settings.js:100-122`); settingsPhone PASS at 844x390 and 667x375 (no sideways overflow, 26 fields reachable, Done on top), groups `index.html:288-353` |
| SC6 | Steam Deck built-in controls fly and navigate menus with Deck prompts; Switch Pro / Joy-Cons work with Nintendo labels; prompts and the hint follow the controller; pad sensitivity, dead zone, invert tunable and saved | VERIFIED in emulation; hardware -> human | Family from vendor 28de / 057e / 054c / 045e then names (`padFamily.js:21,44-55`); `isSteamDeck` (`:74-79`); Arcade `PAD_BUTTONS` (`padLayouts.js:24`); `styleFor` -> deck / nintendo / playstation / xbox / joycon (`prompts.js:53-61`); Nintendo confirm = right (1), back = bottom (0) (`prompts.js:63-68`) applied in `input.js:315,329-330`; D-pad + left stick navigate and adjust (`input.js:325-328`); `topDialog()` picks the highest z-index `.menu-screen[role=dialog]` (`session.js:46-55`) - `#mp-rooms` / `#mp-lobby` are such dialogs (`rooms.js:72-73`, `lobby.js:14-15`, z 940 / 950). padDeck, promptsDeck, padSwitch, padMenus (nintendo, xbox, joycon, hangar, chooser, adjust, group, once, escOnce), prompts (kbmTouch, playstation, lying, nintendo, dialogs, override, single), hintModes (DualSense and Joy-Con hints), padTuning (per-family tuning saved, other types untouched, id never stored), padActive PASS; padFamilyTable (23 ids), padJoyCon, padSteamDeck, padAxesArcade / ClassicExact / JoyCon / Empty, padPickActive, prompts* Node checks PASS |

### Observable Truths: Plan must_haves (82)

| Plan | Truths | Status | Evidence / notes |
| --- | --- | --- | --- |
| 06-01 Controls in the save + Arcade stick | 9 | 8 VERIFIED, 1 insufficient_spec | Arcade default and signs: phoneArcade; `controls` in format 1 (`save.js:27,74,114`, `FORMAT = 1`): controlsFormatOne, controlsExportRoundTrip, controlsOldClientKeepsCareer, controlsApplyDelta; whitelist / order / limits: controlsDefaults, controlsClamp, controlsPresetEnum, controlsKeyCodes, controlsEmptyVsMissing, controlsNoProto, controlsFixedOrder, controlsMerge; dead-zone adjacency: assistAxisBoundary, assistStickRadial, assistAutoThrottle; desktop untouched: aceTrace exact (181 x 3), spNoMp (0 mp/net requests). **Backstop (feel on a real phone) -> human** |
| 06-02 Every preset in one tap | 9 | 8 VERIFIED, 1 insufficient_spec | Chooser order / focus / Recommended / Esc -> arcade / skip when chosen / never on ?autostart: phoneChooser, phoneMotion. Four presets with all six weapon buttons (`touch.js:136-148` on every preset): phoneChooser (tilt), touchTuning (pro, hybrid small stick yaw + throttle), phoneArcade. Sliders per preset + wheels pickers only for Pro (`touch.js:424`): touchTuning. Pause switch with aria-pressed (`session.js:106`): phonePause (0 career writes on the lit button; all axes 0 after a mid-touch switch). Motion asked only from a tap that needs tilt, synchronously (`presetChooser.js:74`, `session.js:86,103`, `touch.js:221`): phoneMotion, phoneChooser, phonePause (counts + `userActivation`). Denied / insecure / unavailable -> stick for this page, saved preset kept, LEVEL stays (`touch.js:345-347`): phoneMotion. **Backstop (real iOS prompt) -> human** |
| 06-03 Phone hardening | 7 | 6 VERIFIED, 1 insufficient_spec | Back = pause, one guard entry, popstate never pushes: backGuard. Restart / Replay / Main menu / map change through `offBackGuard(() => location.replace())` (`session.js:159,175`, `mapPicker.js:27`; 0 `location.assign` in those files): backGuard (history.length flat), replay. viewport-fit + insets on every edge element: phoneHardening. Rotate prompt own layer: phoneHardening. Edge guard 24 px + inset, flight only (`phoneGuard.js:72-78`): phoneHardening (edges, notchedEdges, inMenu, notTouch). Low-power 30 ms boundary and at most once: lowPower. Simulated seconds within 2 % of frame deltas: lowPower. **Backstop (real iPhone) -> human** |
| 06-04 PC key rebinding | 10 | 10 VERIFIED | 20 actions x 2 slots (`schema.js:26-29`, settingsControlsDeferred: 20 rows / 40 slots); defaults = today's keys + Z / O (`schema.js:32-38`): keymapDefaultsMatchToday; physical codes in the career, survive reload, layout-map labels: rebind, keymapLabels; conflicts flagged and allowed, debug keys silenced incl. P (`input.js:157`): rebind flags, keymapConflicts; Reset: rebind; capture safety (reserved, auto-repeat, blur, Settings stays): rebind capture, keymapReserved; unbound action / release on change (`input.js:79-81`): rebind swapped, oneOfTwo / noneOfTwo; `invertPitch` keyboard + mouse only (`flight.js:44,76`; touch and pad carry their own): rebind invert (key -1, axis 1); generated lists (`controlsSettings.js:80-81`): rebind keyboardList / instructions / settingLabels; zero-input flight identical: aceTrace exact |
| 06-05 Gamepads fly right | 10 | 9 VERIFIED, 1 insufficient_spec | Arcade default per D-05 / D-09 (`padLayouts.js:24`, right button unused): padDeck, padAxesArcade; D-pad view steps (`input.js:275,334`), Z / O handlers (`input.js:115-116`), selects (`index.html:321,328`), `CHASE` / `RANGE_SCALE` read live (`camera.js:16,45`, `minimap.js:28-30`): padDpad, rebind; Classic exact to today's numbers: padAxesClassicExact, padTuning; Steam Input / Switch Pro / Joy-Con pair / single Joy-Con compact (`padLayouts.js:57-63`): padDeck, padSwitch, padAxesJoyCon, padJoyCon, padSteamDeck; most recently changed pad, not slot 0 (`padLayouts.js:110-128`; 0 `getGamepads()[0]`): padActive, padPickActive; per-type tuning in Settings, no per-button editor: padTuning; empty / short / throwing pads -> zeros: padAxesEmpty, padActive; id forms case-insensitive, Firefox dashed form, 200e pair vs 2006 / 2007: padFamilyTable, padJoyCon; `Gamepad.id` never stored (`controlsSettings.js:252` textContent; tuning keyed by family): padTuning leaks. **Backstop (real Deck) -> human** |
| 06-06 Menus by gamepad | 9 | 8 VERIFIED, 1 insufficient_spec | Every menu by pad: padMenus (hangar, chooser, adjust, group). Confirm / back per family (D-07): padMenus nintendo / xbox / joycon, promptsMenuButtons, promptsStyleFor. Room picker, create-room, callsign by pad (D-10): generic `topDialog` + `menuStart` (`session.js:46-66,299-303`), MP dialogs are `.menu-screen[role=dialog]`; mp-browser `padRoomPicker` / `padCreateRoomAdjust` exist (`tests/mp-browser.mjs:682-737`, join through the row's own click) and passed in every recorded run since 06-06 - not re-run here; spNoMp PASS. Ordering (highest z-index, later wins): padMenus (settings over pause, chooser over start). Prompts follow the input (PAD-03): prompts, promptsDeck, promptsMenuHint, promptsMenuHintJoyCon, promptsPadLine, promptsTouchLine, promptsGlyphs. Button prompts setting (D-11, `settings.js:32`, `index.html:335`): prompts override ('sega' refused). 150 ms Enter / Esc guard (`input.js:140-141,318-319`): padMenus once / escOnce. Confirm = click, back = Esc only (`session.js:253-268`): padMenus. **Backstop (Safari Switch order) -> human** |
| 06-07 First-flight hint | 6 | 6 VERIFIED | Hint per input mode with own bindings / preset on screen / pad layout + names (`prompts.js:242-248`, `firstFlightHint.js:78`): firstFlightHint first, hintModes switched (DualSense R2 L2 glyphs) / joyCon / phone, promptsHintLines. Dismissible, 12 simulated seconds, hidden behind menus: firstFlightHint dismissed, hintModes pausing / timedOut. Once per mode, replaced hint not counted: firstFlightHint once, hintModes switched. Show again resets all (`:146`): hintModes showAgain. Never pauses / takes focus / captures input (no preventDefault / stopPropagation in the module): firstFlightHint outOfTheWay. `hintsSeen` device-local, validated (`settings.js:33,47,51`): firstFlightHint checked (seven bad values refused) |
| 06-08 Reduced motion | 6 | 6 VERIFIED | Tubes / hearts hold, hearts still bob: reducedMotion held / bobbing. Auto / On / Off, default auto, in Settings (`settings.js:34,43`, `index.html:314`): reducedMotion applied / checked. FOV 80 vs 88 live: reducedMotion calmer (88 / 80 / 88 after a long step at dive speed). Vignette steady, alerts without scale-in, warnings steady (`style.css:1134-1135`, `combo-close-still` `:1082`): reducedMotion calmer, reducedMotionOs computed styles. Off overrides the system, Auto from first paint (`session.js:210-211` at module load; `settings.js:77-87`): reducedMotionOs follows / overrides / restored / live. Default unchanged: aceTrace exact |
| 06-09 Settings audit | 7 | 7 VERIFIED | Every setting live / saved / defaulted with a row-gate (`settings` probe; 06-09 verified by hand that a removed row fails). Touch suspends mouse steering for the page only (`touch.js:128` `overrideForSession`; `settings.js:111`): settingsTouchFlag. Dialog fits 844x390 and 667x375, four groups, Done reachable: settingsPhone. Paired controls agree (difficulty buttons / select, Freaky, V / Mute, Z-O / selects, T / Time of day / touch button `touch.js:158-159,208`): settings paired, settingsPhone dayNight. Empty / blocked / malformed storage: settings malformed, storageDenied (in the full suite; not re-run here). Ordering: settings persisted. Career-backed fields each covered, uncovered family fails: settings covered, settingsPhone fields |
| 06-10 Faster first frame + docs | 9 | 8 VERIFIED, 1 insufficient_spec | Repeatable bench for refs and the tree, localhost and 150 ms latency, numbers recorded (`tests/startup-bench.mjs`; `startup-before.json` targets 86b88f6 / b0f00d7, `startup-after.json` targets 86b88f6 / WORKTREE, both h2, latency 150, runs 3): VERIFIED (before.json's second target is the Task 1 commit, not the final tree - noted by the executor). Both times lower at 150 ms: 1731 -> 1197, 2213 -> 1696 over HTTP/2 + gzip - VERIFIED on that transport; NOT over HTTP/1.1 (4149 -> 4219, 4601 -> 4667); see POL-02. modulepreload of the whole SP graph by a plain script: preloadList (112 = 112, none missing / unused / twice), `npm run check`. List = static graph of main.js, never mp / net (`scripts/preload-list.mjs` --check / --write refusal; 0 mp/net links counted): preloadList multiplayer [], spNoMp, check. Work off the first-frame path: settingsControlsDeferred (0 rows at load, 20 after Settings is shown - the plan allowed 'or Settings first shown'; the saving is 2.7 -> 0.5 ms). README documents everything (Steam Deck x7, gyro x4, template x1, bench x6, preload x2, joy-con x3, --tls x1; `README.md:333-423`). Gyro documented not coded (D-08): `README.md:373-378`; `grep -ri gyro src/` = 0 hits. Quality gate green: lint / check / sim re-run green here; test:mp 219 and test:mp-browser 54 from 06-10-SUMMARY (not re-run); test:browser 73/73 on run 3 there, 30 of 73 re-run here all PASS. **Backstop (phone over mobile data) -> human** |

**Score:** 82/88 truths verified (6 roadmap SCs + 76 plan truths). 6 insufficient_spec (backstop truths that need hardware), 0 PRESENT_BEHAVIOR_UNVERIFIED (every state-transition truth - back guard, motion ask, pad hand-over, reduced-motion clock, hint once-per-mode, session override - has a probe that passed in this process), 0 failed.

### Decision Coverage (06-CONTEXT.md D-01..D-13)

`check.decision-coverage-verify`: all 13 trackable decisions honored by shipped artifacts (13/13, non-blocking). My own reading of each, with file:line:

| Decision | Verdict | Evidence |
| --- | --- | --- |
| D-01 four presets Arcade / Tilt / Pro / Hybrid | honored | `schema.js:22`; overlays `touch.js:345-360` (arcade stick, tilt, pro wheels, hybrid small stick); phoneChooser order [arcade, tilt, pro, hybrid] |
| D-02 Arcade is the first-time default | honored | preset null -> Arcade overlay (`touch.js:345`); chooser card 1 focused + 'Recommended' (`presetChooser.js:21`); closing stores arcade (`:64`); phoneArcade savedPreset null / overlay arcade |
| D-03 keep all weapon buttons; size + opacity (+ sensitivity, dead zone, invert) per preset | honored | GUN MSL FLR BOMB NAP LASER in the one overlay markup used by every preset (`touch.js:136-143`); `--tc-scale` / `--tc-opacity` from the flown preset's tune (`touch.js:352-353`, 15 CSS uses); sliders `touch.js:92,404`; touchTuning |
| D-04 first-launch chooser + one-tap pause switch; sliders in Settings | honored | `maybeOfferChooser` on touch-first devices (`touch.js:171`); pause `data-action="touch-preset"` x4 (`index.html:245-248`); Settings -> Touch controls fieldset (`touch.js:~400-424`) |
| D-05 Arcade default pad layout; Classic kept | honored | `DEFAULT_PAD_TUNE.layout = 'arcade'` (`schema.js:43`); `padAxes` classic branch reproduces the old per-axis cut (`padLayouts.js:64-71`); padAxesClassicExact |
| D-06 pad customisation = layout, swap, invert, sensitivity, dead zone per type; no per-button editor | honored | `controlsSettings.js:238-240`; `setControls({ pad: { [family]: ... } })` (`:269`); padTuning asserts no button exists in the section |
| D-07 Nintendo confirm / back + family detection + Joy-Con handling | honored | `NINTENDO_MENU { confirm: 1, back: 0 }` for nintendo and joycon styles (`prompts.js:63-68`); `styleFor` switch -> nintendo (`:57`); `input.js:315,329-330`; `isSingleJoyCon` 2006 / 2007 vs 200e pair (`padFamily.js:61-67`); compact joycon layout (`padLayouts.js:57-63`); padMenus nintendo / joycon, padSwitch, padJoyCon |
| D-08 gyro only via Steam Input, documented | honored | README 'Gyro' (`README.md:373-378`: As Joystick on the right stick / As Mouse with mouse steering); no gyro code in `src/` |
| D-09 face buttons / D-pad: bottom napalm, left laser, top or View day/night, right free, Start pause; D-pad camera / map | honored | `PAD_BUTTONS.arcade` napalm 0, laser 2, dayNight [3, 8], pause 9, no entry for 1 (`padLayouts.js:24`); `PAD_VIEW` D-pad 12-15 (`input.js:275`); padDeck, padDpad |
| D-10 pad navigation in room picker / create-room / lobby | honored | generic `topDialog()` over `.menu-screen[role=dialog]` by z-index then document order (`session.js:46-55`); `menuStart` refuses to fly under a dialog (`:299-303`); `#mp-rooms` z 940 and `#mp-lobby` z 950 are such dialogs (`rooms.js:72-73`, `lobby.js:14-15`); session.js / input.js import nothing from src/mp; mp-browser padRoomPicker + padCreateRoomAdjust (last 54/54; not re-run here). Limit (IN-04): a pad can focus but not type in the room-name / callsign fields |
| D-11 Button prompts setting Auto / Xbox / PlayStation / Nintendo / Steam Deck | honored | `promptStyle` default 'auto', enum auto + PROMPT_STYLES (`settings.js:32,42`); select `index.html:335`; wins over detection for names and confirm / back (`prompts.js:54`); prompts override (Nintendo picked on an XInput pad -> ZR / B, right button confirms, 'sega' refused) |
| D-12 controls inside save format 1 | honored | `FORMAT = 1` unchanged (`save.js:27`); `controls` in `emptyRecord` / `sanitize` / `applyDelta` (`:74,114,168-169`); controlsFormatOne, controlsOldClientKeepsCareer (older client drops the section, keeps the career), controlsExportRoundTrip; phoneArcade / rebind stored `v === 1` |
| D-13 D-pad up/down camera distance, left/right radar range; saved settings; keys; Settings dialog | honored | `cameraView` / `radarRange` settings default normal (`settings.js:29-30,39-40`); `PAD_VIEW` (`input.js:275`), `stepView` from Z / O (`:101-116`); selects (`index.html:321,328`); `CHASE` close / normal (today's 0, 8, -22) / far (`camera.js:16`), `RANGE_SCALE` 0.5 / 1 / 2 (`minimap.js:28`); padDpad, settings paired. Feel of the distances -> human |
| Carried forward: `invertPitch` keyboard + mouse only | honored | `flight.js:44,76` only; pad invert per family, touch invert per preset; one-time carry-over of the old setting to every pad family (`input.js:276-281`, padInvertCarry) - owner to confirm the carry-over is wanted |

### Required Artifacts

`verify.artifacts` on all ten plans: 38/38 passed (exists, substantive, declared exports / `contains` found). Wiring (level 3) and data flow (level 4) checked by hand:

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `src/controls/schema.js`, `assist.js`, `controls.js` | pure schema, shaping, live store | VERIFIED | imported by save.js, touch.js, input.js, controlsSettings.js, presetChooser.js; `eslint.config.js` strict block (no browser globals, `./*.js` only) covers the six pure modules |
| `src/career/save.js` | `controls: cleanControls(` x2, FORMAT 1 | VERIFIED | `:74,114`; `mergeControls` in `applyDelta` `:169` |
| `src/ui/touch.js` | four presets, sliders, CSS vars, Arcade fallback | VERIFIED | reads `touchPreset()` / `touchTune()` per frame (`:418,488,510`), shaping through assist.js (`:489-492`) |
| `src/ui/motion.js`, `presetChooser.js` | askMotion sync inside a tap; chooser | VERIFIED | exports as declared; wired from session.js, presetChooser.js, touch.js |
| `src/ui/phoneGuard.js` | back / edge guard, low-power, rotate prompt | VERIFIED | side-effect import `main.js:43`; `setPaused` from session.js; imports nothing from mp / net |
| `index.html` | viewport-fit, preset switch, settings groups, data-prompts, modulepreload block | VERIFIED | `:5,245-248,288-353,251,281,355,15-128` |
| `style.css` | safe areas, #rotate-prompt, --tc-scale, body.reduced-motion | VERIFIED | 32 inset uses; `:1051-1053`; 15 `--tc-scale` uses; `:734,1082,1134` |
| `src/controls/keymap.js`, `src/ui/controlsSettings.js`, `src/input.js` (`export const keys`) | rebinding | VERIFIED | `input.js:72,79,90,156`; `flight.js:18,76` read action names; no `innerHTML` in controlsSettings.js |
| `src/controls/padFamily.js`, `padLayouts.js` | families, layouts, active pad | VERIFIED | `input.js:43-45,222-225,292,309` |
| `src/core/settings.js` | cameraView, radarRange, promptStyle, hintsSeen, reducedMotion, overrideForSession, savedSetting, SETTING_DEFAULTS | VERIFIED | `:29-37,87,100,111` |
| `src/controls/prompts.js`, `inputMode.js`, `src/ui/promptHints.js`, `session.js` menuBack / menuAdjust | prompts and menus | VERIFIED | `promptHints.js:62` re-renders on input change; `input.js:306,315` |
| `src/ui/firstFlightHint.js` | the hint | VERIFIED | `main.js:44`; `hintLines` `:78`; `setSetting('hintsSeen')` `:103,146` |
| `src/effects/effects.js`, `src/player/camera.js` (`fastFov`) | reduced motion | VERIFIED | `effects.js:64-76`; `camera.js:21,25` |
| `tests/startup-bench.mjs`, `scripts/preload-list.mjs`, `README.md` | bench, preload, docs | VERIFIED | `package.json:9` check wires `--check`; README sections present |
| `tests/controls.mjs`, `tests/career.mjs`, probes | tests | VERIFIED | 22 controls checks + 16 controls / assist career checks run by `npm run test:sim`; 30 named probes run here |

### Key Link Verification

`verify.key-links` could not evaluate the plans' links (every `from:` names a file plus a function, which the verb rejects as "not a relative file path"), so each `pattern:` was grepped in its target file by hand: **29/29 WIRED**. Representative lines: `touch.js:316,338,418` (`touchPreset(`), `controls.js:35` (`setCareerControls(`), `save.js:74,114` (`cleanControls(`), `presetChooser.js:74` / `session.js:86,103` (`askMotion(`), `touch.js:164` (`onMotionPermission(`), `phoneGuard.js:49` (`setPaused(true)`), `main.js:43,44` (static imports), `session.js:159,175` / `mapPicker.js:27` (`location.replace(` inside `offBackGuard`), `input.js:72,79` (`codeMap(`), `flight.js:18` (`keys.throttleUp`), `controlsSettings.js:165,204` (`setControls({ keys`), `input.js:292,309` (`pickActivePad(` / `padAxes(`), `controlsSettings.js:269` (`setControls({ pad`), `camera.js:45` / `minimap.js:30`, `input.js:315` (`menuButtons(`), `session.js:267` (synthetic Escape keydown), `promptHints.js:62` (`onInputModeChange(`), `firstFlightHint.js:78,103,146`, `session.js:211` / `effects.js:64` (reduced motion), `touch.js:128,158-159` / `session.js:182` (override / savedSetting / timeOfDay), `package.json:9`, `index.html:15`, `main.js:64` (`startup.playableAt`).

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| --- | --- | --- | --- | --- |
| Touch overlay axes | `touchAxes` | stick / tilt / wheels through `touchTune(preset)` from the career | yes (phoneArcade, touchTuning values) | FLOWING |
| Keyboard rows, controls lists, key labels | `controls().keys` | career record | yes (rebind: rebound key shown and drives flight) | FLOWING |
| Gamepad section | `controls().pad[family]` + `setActivePadInfo` | career + pad in use | yes (padTuning: a change flies on the next poll, stored per type) | FLOWING |
| Prompts / hint lines | `inputMode()` + `promptStyle` + `PAD_BUTTONS` | last-used input, setting | yes (prompts, hintModes) | FLOWING |
| Settings form | `savedSetting(key)` | settings store, override-aware | yes (settings, settingsTouchFlag) | FLOWING |
| Startup numbers | `startup.firstFrameAt` / `playableAt` | `window.__vpPerf` read by the bench | yes (startup-after.json timings) | FLOWING |

### Behavioral Spot-Checks (run in this process)

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Lint | `npm run lint` | clean, exit 0 | PASS |
| Module + preload-list check | `npm run check` | 135 modules 0 problems; preload list 112 modules 0 problems | PASS |
| Pure controls / career / sim checks | `npm run test:sim` | 79 PASS, 0 FAIL | PASS |
| 30 named probes (startup spNoMp preloadList settingsControlsDeferred phoneArcade phoneChooser touchTuning phonePause phoneMotion backGuard phoneHardening lowPower rebind padDeck padSwitch padActive padTuning padDpad padInvertCarry padMenus prompts promptsDeck firstFlightHint hintModes reducedMotion reducedMotionOs settings settingsTouchFlag settingsPhone aceTrace) | `BROWSER_PATH=... node tests/browser-probes.mjs <names>` | 30 PASS, 0 FAIL, exit 0, 13:44:17Z-13:51:41Z; CPU 91 % before (another session's chrome-headless-shell, PID 22104, not started by me and left alone), 14 % after | PASS |
| aceTrace golden | in the run above | exact, 181 samples per tier, fixture not re-recorded | PASS |
| Decision coverage gate | `check.decision-coverage-verify` | 13/13 honored | PASS |
| Full `test:browser` / `test:mp` / `test:mp-browser` | not run (by instruction) | last recorded in 06-10-SUMMARY: 73/73 (run 3; runs 1-2 had one failure each at 91-96 % CPU: padMenus, reducedMotion - both passed alone and both passed here), 219/219, 54/54 | not re-run |
| Startup bench | not run | the machine was at 73-97 % CPU for most of this verification; a load-sensitive timing bench would not have been evidence | not re-run |

### Probe Execution

Step 7c: no `scripts/*/tests/probe-*.sh` declared or present. The project's probes are the browser-probe suite, 30 of which were run above.

### Test Quality Audit

| Test file | Linked req | Active | Skipped | Circular | Assertion level | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| tests/controls.mjs (22) | PC-01, PAD-01/02/03/04 | 22 | 0 | no (expected values are the plan's tables: today's keys, 23 literal ids, the old per-axis cut) | value | OK |
| tests/career.mjs controls/assist (16) | MOB-01, MOB-02 | 16 | 0 | no | value / behavioral (round trip, old-client) | OK |
| tests/browser-probes.mjs (phase probes, 30) | all | 30 | 0 | no; aceTrace compares against a fixture recorded before the phase and not re-recorded | behavioral (multi-step, measured boxes, counts of permission calls, history.length) | OK |
| tests/mp-browser.mjs padRoomPicker / padCreateRoomAdjust | PAD-01 / D-10 | 2 | 0 | no | behavioral | OK (not re-run) |

No `skip` / `todo` / `xit` patterns in any test file. No test generates its own expected values from the system under test.

### Requirements Coverage

| Requirement | Source plans | Description | Status | Evidence |
| --- | --- | --- | --- | --- |
| MOB-01 | 06-01, 06-02 | Arcade / Tilt / Pro preset in one tap; saved; sensible default | SATISFIED | SC1; phoneChooser, phonePause, phoneArcade; Arcade default |
| MOB-02 | 06-02 | Sliders for sensitivity, dead zone, invert, button size and opacity per preset | SATISFIED (warning WR-07) | touchTuning; `TOUCH_LIMITS.size` 0.75-1.5 (`schema.js:41`). Above size 1.0 on short screens the weapon row crosses the objective line, the Ace Hunt panel (Ace Hunt is on by default, `settings.js:25`, so the panel is up in most flights: a NAP / LASER tap over it is lost) and the first-flight hint. The sliders themselves meet the requirement; the layout at the upper range is a human / owner item |
| MOB-03 | 06-02, 06-03 | iOS motion permission from the Play tap, safe areas, back-swipe guarded, landscape prompt, Low Power Mode handled | SATISFIED in code + emulation (warnings WR-01, WR-02); real device -> human | SC2. WR-01: multiplayer's `rejoin` (`mp/index.js:229`) and the room picker's join / create / single-player links (`mp/rooms.js:161,189,198`) still `location.assign`, so an MP player who renames or picks a room from a guarded flight gets one old page per hop to swipe back into - the single-player paths the requirement names are guarded; the MP paths were outside every plan's files. WR-02: from a pause menu opened with Esc / the pause button, or at game over, the first back press pops the guard with no visible effect; the second leaves (`phoneGuard.js:45-50`, no disarm on leaving 'playing') - the player is not dropped out of a flight, which is what MOB-03 asks, but the header comment and README say back from pause leaves |
| PC-01 | 06-04 | Rebind keys; saved; conflicts flagged; reset | SATISFIED (warning WR-04) | SC3. WR-04: bindings go by `KeyboardEvent.code` (`input.js:156`) where the pre-phase code went by `e.key` (`86b88f6:src/input.js:37,55`), so a keyboard that reports `code: ''` (some Android / remote / TV keyboards) can no longer fly. A regression for a rare class of keyboard, not for PCs; the requirement is met for physical keyboards |
| PAD-01 | 06-05, 06-06 | Steam Deck built-in controls fly with a sensible default mapping; Deck button names | SATISFIED in emulation; real Deck -> human | padDeck, promptsDeck, padSteamDeck, padMenus; README Steam Deck setup |
| PAD-02 | 06-05, 06-06 | Switch Pro Controller and Joy-Cons recognised, correct mapping, Nintendo labels, menus + flight | SATISFIED in emulation; real pads -> human | padSwitch, padJoyCon, padFamilyTable, padMenus nintendo / joycon, prompts nintendo / single |
| PAD-03 | 06-06, 06-07 | Prompts and the first-flight hint show the controller's glyphs (Xbox, PlayStation, Switch, Steam Deck) | SATISFIED | prompts, promptsDeck, hintModes (DualSense R2 / L2 / Options; Joy-Con position names), promptsGlyphs. Glyphs are text labels (A, ✕, ZR, L1), not drawn images - the plan's open UAT question |
| PAD-04 | 06-05 | Pad sensitivity, dead zone, invert sliders saved per controller type | SATISFIED (warning WR-03) | padTuning (per family, others untouched, id never stored). 'Per controller type' is read as per family (xbox / playstation / switch / steam / generic), not per physical pad. WR-03: `pickActivePad` compares axes rounded to quarters (`padLayouts.js:88-94,118`), so an idle pad with a stick resting near 0.125 can flip its signature every poll and keep itself the active pad while the player holds another; padPickActive uses a 0.05 drift and does not catch it. The tuning requirement is met; the active-pad choice is a robustness defect to fix |
| POL-01 | 06-08 | Reduced motion: tubes / hearts stop; speed FOV, vignettes, boss alerts checked | SATISFIED (warning WR-05) | SC4; reducedMotion, reducedMotionOs. WR-05: a page that loads with reduced motion on never lays tubes and hearts on their loop (`effects.js:65,70,76` guard every `moveTube` / `moveCollectible`), so the first Off places them in one step (up to 42 m for a tube on seed 4242) - once, with Settings open from pause. The On -> Off-after-flying case is handled (clock stops, `resumed` 0.09 m) |
| POL-02 | 06-07, 06-10 | Time to first frame and to playable measured and improved; one-time dismissible first-flight hint for the input in use | SATISFIED (owner to ratify the transport; warning WR-06) | Hint half: firstFlightHint, hintModes. Measurement half: see the judgment below |
| POL-03 | 06-09 | Every setting applies immediately, persists, has a default; dialog fits a phone | SATISFIED | SC5; settings, settingsTouchFlag, settingsPhone |

All 11 phase requirement IDs are claimed by at least one plan. REQUIREMENTS.md maps exactly these 11 to Phase 6 (POL-04 is Phase 5). **No orphaned requirements.** REQUIREMENTS.md's `[x] Complete` marks are backed by the evidence above, with the human items open.

#### POL-02 judgment ("time to first frame and to playable are measured and improved")

- **Measured:** yes. `tests/startup-bench.mjs` measures first frame (first animation frame) and playable (Hangar enabled after worldReady) for any git ref or the tree, localhost or emulated latency, and both JSON files are recorded with the protocol each page used. `startup.playableAt` is recorded beside `firstFrameAt` (`main.js:64`).
- **Improved:** on the transport the public host uses (HTTP/2 + gzip, checked by the executor with one request to the live site), at 150 ms / 10 Mbit/s: first frame 1731 -> 1197 ms (-31 %), playable 2213 -> 1696 ms (-23 %), medians of 3, confirmed by a 20-load sample (1684 -> 1185 / 2111 -> 1647) and a 30-load server-side-delay cross-check (1522 -> 859 / 1972 -> 1301). These differences are an order of magnitude above the +-40 ms run-to-run spread, so the numbers carry the claim even though the gate itself is weak. Over HTTP/1.1 without compression (the dev server `scripts/serve.mjs`, six requests at a time) the finished phase is 70 / 66 ms slower than the base (the phase's 14 extra files cost about 355 ms, the list wins back about 285 ms); on localhost there is no difference beyond noise.
- **The host change:** the plan's bench action named `scripts/serve.mjs`; the executor switched the default host to HTTP/2 + gzip after the HTTP/1.1 gate failed, kept `--http1`, and reported both results in the summary and the README. That is a legitimate re-reading of "where it matters" (the plan truth's own words) but it was made after the fact, so it is recorded here as an owner decision, not assumed.
- **Verdict:** **met for players** (the only deployed transport is GitHub Pages, HTTP/2 + gzip, and the gain there is large and reproduced), **partly met as a general statement** (not improved over uncompressed HTTP/1.1 or on localhost), and the transport choice **needs the owner's ratification** (human_verification item 1). WR-06's hardening (RUNS >= 5, a margin, both transports in the JSON, `startup-before.json`'s second target relabelled) is recommended before the gate is relied on again.

#### CR-01 judgment (multiplayer page handles WELCOME / SNAP / FIRE before its world is built; WORLD_BAD on about 5 of 27 normal joins)

- **Confirmed by reading:** `src/mp/index.js:254` calls `startNet()` at module evaluation; the world is built two animation frames after `main.js`'s body; `bots.js` `onSnapBots -> botFor` (`:265,193`) and `remoteFx.js` build three.js objects (uuid = `Math.random`) with no worldReady gate, unlike `remotePlanes.js:44-45,252`; `startCoop()` is registered before `startWorldManifest()` (`index.js:60-61`), so a replayed early WELCOME can shorten `groundUnits` before the manifest is numbered.
- **Predates the phase:** `git log 86b88f6..HEAD -- src/mp src/net` is empty; `src/mp/index.js` and `bots.js` were last changed by Phase 3 commits (cffdc29, d0e7574). The executor's seeded single-player fingerprint (12 loads before / after, one fingerprint, 94605 draws) shows the phase added no draws before the world in single-player; the MP sample (1 of 13 with the preload list vs 4 of 14 without) is too small to say the phase changed the odds either way.
- **Does it block a Phase 6 success criterion?** No. SC6 / D-10 promise that a Steam Deck player can *reach and join* a room by pad; `padRoomPicker` proves the join goes through the row's own click and the page comes up online. CR-01 is what can happen *after* any join, on any input (keyboard, touch, pad alike), on a slow first frame: the page is told its map differs and asked to reload. None of MOB / PC / PAD / POL asks for multiplayer join reliability, and the fix is in `src/mp` (one line: `onHook('worldReady', startNet)`, plus registering the manifest before the co-op replay), which no Phase 6 plan was allowed to touch.
- **Verdict:** **a separate fix, not a Phase 6 gap** - but a real, reproduced defect that hits phones and the Pi-hosted room on a busy evening first, and Phase 7 ("joins multiplayer on the configured server") depends on the MP side. Recommended: a `/gsd-quick` fix with the review's one-line change and a held-first-frames mp-browser check, before the multiplayer side is pushed. It is listed in the Steam Deck human item so the tester knows what a "map differs" message means.

#### WR-01..WR-07 against the requirements

| Finding | Leaves a requirement unmet? | Severity here |
| --- | --- | --- |
| WR-01 MP navigation piles up history (`mp/index.js:229`, `mp/rooms.js:161,189,198` use `location.assign`) | MOB-03 "back-swipe guarded": no - the guard works and single-player restarts are history-neutral (backGuard). It leaves the *no-trail* intent half done for multiplayer players; fix is the same `offBackGuard(() => location.replace())` pattern | Warning |
| WR-02 one back press absorbed at an Esc-opened pause and at game over (`phoneGuard.js` has no disarm when the phase leaves 'playing') | MOB-03: no - the player is never dropped out of a flight; one dead press per pause / crash is a UX inconsistency against the module's own header and the README. Owner decides: disarm on leaving 'playing', or document the absorbed press | Warning |
| WR-03 `pickActivePad` quarter-rounded signature lets an idle pad with a resting stick near 0.125 take the input (`padLayouts.js:88-94,118`) | PAD-04 "saved per controller type": no - tuning is saved per family (padTuning). It can make the plane stop answering the pad in hand with no message; the probe drift (0.05) does not cross a rounding boundary. Fix is the review's travel-since-last-counted rule | Warning (functional on some hardware) |
| WR-04 empty `KeyboardEvent.code` keyboards cannot fly (`input.js:156`; pre-phase went by `e.key`) | PC-01: no - rebinding by physical key is the design; it is a regression for rare keyboards. Cheap `codeOf(e)` fallback recommended | Warning |
| WR-05 load with reduced motion on, then Off, jumps tubes / hearts onto their loop in one step (`effects.js:65-76`) | POL-01: no - the stop and the stop-clock are right; the one-time jump on Off (up to 42 m, possibly through a plane inside a tube) is an edge the plan did not name. One-frame placement at time 0 recommended | Warning |
| WR-06 the bench gate: 3 runs, strict `<`, no margin, one transport (`startup-bench.mjs:296-305`), host chosen after a failure | POL-02: see the judgment above - the recorded numbers meet it on the deployed transport; the gate is not what carries the claim. Harden it | Warning (process) |
| WR-07 weapon row overlaps the objective line, the Ace Hunt panel and the first-flight hint at button sizes > 1.0 on short screens | MOB-02 "button size slider": the slider exists, applies, persists (touchTuning) - met at the default; degraded above 1.0 on 667 px-wide phones where NAP / LASER taps over the non-interactive Ace Hunt panel are lost. Owner picks one of the review's four layouts; turn the table into a probe | Warning (layout) |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| --- | --- | --- | --- | --- |
| (all 38 files in 86b88f6..HEAD) | - | TBD / FIXME / XXX / TODO / HACK / placeholder / not yet implemented in added lines | none found | - |
| `src/mp/index.js`, `src/mp/bots.js`, `src/mp/remoteFx.js`, `src/mp/coop.js` | 254; 193-273; 58-91; 71-76 | Review CR-01: network handlers run before worldReady | Warning for this phase (pre-existing, outside the phase's files, reproduced) | Separate fix; see the judgment |
| `src/mp/index.js`, `src/mp/rooms.js` | 229; 161, 189, 198 | WR-01 `location.assign` after the back guard | Warning | history trail for MP players |
| `src/ui/phoneGuard.js` | 45-50 | WR-02 absorbed back at pause / game over | Warning | one dead press |
| `src/controls/padLayouts.js` | 88-94, 118 | WR-03 quarter-rounded signature | Warning | idle pad can steal input |
| `src/input.js` | 156 | WR-04 `byCode.get(e.code)` with no `e.key` fallback | Warning | empty-code keyboards cannot fly |
| `src/effects/effects.js` | 64-76 | WR-05 no first placement at time 0 under reduced motion | Warning | one-step jump on Off |
| `tests/startup-bench.mjs` | 296-305 | WR-06 weak gate | Warning | gate does not prove the claim; the numbers do |
| `style.css` | 981 | WR-07 `.tc-weapons` bottom at scale > 1 on short screens | Warning | HUD overlap |
| `src/entities/rival.js:250`, `src/game/gameOver.js:44`, `src/controls/prompts.js:94` | - | IN-01 fixed key names (Shift+H, 'arrows orbit', 'R respawns') ignore rebinding / layout | Info | stale text after a rebind |
| `src/ui/controlsSettings.js:290-295` | - | IN-02 pad auto-open of the Controls group now redundant (header is focusable) - first confirm folds it | Info | surprising first press |
| `src/game/session.js:83-86` | - | IN-03 gamepad Start with a saved Tilt preset asks for motion outside a user gesture (iOS shows 'denied') | Info | wrong notice on iPhone + pad; LEVEL recovers |
| `src/input.js:276-281` | - | IN-07 module-level `setSetting` at load (against the no-side-effects convention); older live build drops the new settings keys and re-runs the carry-over | Info | owner's local-vs-live workflow only |
| `src/ui/touch.js:163,336-348` | - | IN-08 `applyPreset` on every controls change releases held input (incl. a storage event from another tab) | Info | one dropped frame in a rare case |
| `src/ui/controlsSettings.js:190-197,226,230`, `.pad-hint` | - | IN-04 (pad cannot type / dismiss the hint), IN-05 (conflicts allowed; wider storable code set), IN-06 (keyup listener leak on blur), IN-09 (inline styles; `.pad-hint` hidden on small Hangar screens) | Info | documented limits / convention breaks |

### Prohibitions (must_haves.prohibitions)

| Plan | Prohibition | Tier | Enforcement evidence | Disposition |
| --- | --- | --- | --- | --- |
| 06-01 | MUST NOT lose or reset a career to add controls (additive in format 1; round trip keeps everything) | test | controlsFormatOne, controlsOldClientKeepsCareer, controlsExportRoundTrip, controlsExportStable PASS; careerSave / careerExport in the full suite | verified |
| 06-02 | MUST NOT ask for motion access except from a tap that needs tilt | test | phoneMotion (0 asks at load and after storing tilt; Start asks inside the tap), phoneChooser, phonePause (no ask for Stick / Wheels) PASS. IN-03 (pad Start) is a gesture-less ask that iOS refuses - it does not grant anything, so the prohibition holds; still worth the `userActivation.isActive` guard | verified |
| 06-02 | MUST NOT force or repeat the choice; playable without picking | test | phoneChooser (shown once, Start focused), phoneMotion (Escape stores arcade), phoneArcade (no preset flies) PASS | verified |
| 06-03 | MUST NOT trap the player: at most one guard entry, flight only, first back pauses, second leaves, popstate never pushes | test | backGuard PASS (length flat across restarts; `left` after the second back); `phoneGuard.js:45-50` has no push. WR-02's absorbed press from an Esc-opened pause is one extra press, not a trap | verified |
| 06-04 | MUST NOT let a binding take away Escape / Enter / Tab; Reset always restores | test | keymapReserved, rebind (Tab / Enter / Esc refused in capture; Reset) PASS; `input.js:158-172` decide Escape / Enter by `e.key` before the bindings | verified |
| 06-05 | MUST NOT store or export a controller's identity | test | padTuning leaks (hostile id: no fragment in any stored value) PASS; `cleanControls` walks `PAD_FAMILIES` only | verified |
| 06-06 | MUST NOT let gamepad navigation skip a dialog's checks: confirm = click, back = Esc only | test | padMenus PASS; `session.js:253-268` (click / synthetic Escape, nothing else); padRoomPicker (join through the row's own click; last 54/54, not re-run) | verified |
| 06-07 | MUST NOT nag or obstruct: once per mode, never pauses / blocks / steals input, always leaves | test | firstFlightHint outOfTheWay / once / dismissed, hintModes timedOut / pausing PASS; no preventDefault / stopPropagation in the module | verified |
| 06-08 | MUST NOT ignore the system reduce-motion preference by default; only an explicit Off overrides | test | reducedMotionOs follows (from the style sheet alone before any class), overrides, restored, live PASS | verified |

No judgment-tier prohibitions in this phase; nothing flagged.

### Human Verification Required

See the `human_verification` frontmatter (15 items): the POL-02 transport decision; real iPhone Safari (motion prompt inside the tap, notch and home indicator, edge back-swipe, Low Power Mode, preset feel, button sizes); Android Chrome; Steam Deck Game Mode and Desktop Mode (built-in controls, Deck names, D-pad-only menus, the room picker, one press one action); Switch Pro Controller, Joy-Con pair and a single sideways Joy-Con (A confirms, B backs; Safari order); Xbox and DualSense (names, per-type tuning, the invert carry-over, WR-03); PC key rebinding including AZERTY (and the conflict policy); reduced motion On / Off in a boss fight and a tube run plus WR-05's jump; the grouped Settings on a phone and on the Deck; camera distance and radar range feel; first-flight hint timing and placement; and the six backstop truths.

### Gaps Summary

**No gap blocks the phase goal.** Every roadmap success criterion is observably true in the codebase and in the emulated-device probes I ran: the four phone presets with a one-tap chooser and per-preset sliders stored in the format-1 career; motion access asked synchronously inside the tap; viewport-fit + safe areas, the back guard that turns a back-swipe into pause, the rotate prompt and the Low Power notice; 20 rebindable keys with flagged conflicts and a reset; Arcade / Classic / Joy-Con pad layouts with family detection, the most recently used pad, per-type tuning and the D-pad view steps; Nintendo confirm / back, generic top-dialog navigation that reaches the multiplayer dialogs, prompts and a Button prompts override; the one-time first-flight hint; reduced motion as Auto / On / Off with a stopped motion clock and calmed FOV / vignettes / alerts; a table-driven settings audit with session overrides and a dialog that fits 844x390 and 667x375; and a generated, checked modulepreload list that makes the first frame about 30 % faster at 150 ms latency over the public host's transport. All thirteen CONTEXT decisions are in the code. Lint, check and test:sim are green; 30 of 73 browser probes and the golden aceTrace were re-run here and pass; the full suites' last recorded results are green in 06-10-SUMMARY.

What is open is not a missing implementation but (a) hardware: six backstop truths and the device-feel items need an iPhone, an Android phone, a Steam Deck and the controllers; (b) two owner decisions: whether "faster than before" over HTTP/2 + gzip is the accepted POL-02 gate (the executor changed the bench's host after the HTTP/1.1 gate failed; the HTTP/2 gain is large and reproduced, the HTTP/1.1 result is 66-70 ms slower), and the conflict / absorbed-back / carry-over / button-size policies; and (c) the review's seven warnings, none of which leaves a requirement unmet but five of which are real defects worth a short fix round (WR-01 MP history, WR-03 idle-pad takeover, WR-04 empty-code keyboards, WR-05 reduced-motion jump, WR-07 button-size overlap) plus WR-02 / WR-06 as decisions. CR-01 - the multiplayer page handling WELCOME / SNAP before its world exists, WORLD_BAD on about 5 of 27 normal joins - is confirmed, predates this phase (no `src/mp` change since Phase 3), blocks no Phase 6 criterion, and belongs in its own fix before the multiplayer side is pushed and before Phase 7 relies on it.

The status is `human_needed` because of the hardware, feel and decision items above; there are no `gaps_found` items.

---

_Verified: 2026-10-09T13:58:00Z_
_Verifier: Claude (gsd-verifier)_
