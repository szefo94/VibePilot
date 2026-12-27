# VibePilot polish backlog

Small, checkable tasks that take the game from "it works" to "it feels finished". Work the list top to bottom, one item per run, following the rules below. Anything that needs a human eye or ear goes to **Review for Marcin** instead of being guessed.

## Rules for every run

1. **Pick:** take the first unchecked item in the highest open priority. Skip items marked *(human)*.
2. **Branch:** work on a branch of its own from `master`, which holds everything: the game, the multiplayer client and the server.
3. **Verify before committing.** The relevant suites must pass ([which ones](development.md#checks-and-tests)):
   - always: `npm run check`, `npm run lint`, `npm run test:sim`
   - single-player: the browser suites that touch the change
   - multiplayer: `npm run test:mp` and `npm run test:mp-browser`
4. **Measure, don't guess.** For anything tuned (performance, balance, layout), record the before and after numbers or screenshots in the item's notes.
5. **Commit locally. Never push.** Marcin reviews the local build and pushes himself. Pushing `master` updates the live game on GitHub Pages.
6. **Untouched files:** leave `VibePilot.7z` and `backup/` alone.
7. **Close out:** tick the item, add a one-line result under it, and append new findings to **Found along the way**.
8. **Stuck:** if an item is bigger than one run, split it into sub-items here and do the first.

## P1: correctness and feel

- [ ] **P1.2b Second boss tuning pass, after H2.**
  - The dragon, sea serpent, kraken and golem still cost the bench player more than the 30–70 % band.
  - After Marcin has played them (H2), tune their projectile pressure (fireballs, tentacles, lava) or their HP.
  - Re-run `tests/boss-balance.mjs`. The bench player never dodges ordinary projectiles, so it overstates HP lost; use it for comparisons, not absolutes.
## P2: polish

- [ ] **P2.3 Boss model detail pass.**
  - The dragon's and hydra's heads are two boxes, and the serpent's jaw is a plain cone.
  - Give them tapered snouts, brow ridges and nostrils, in the same flat-shaded style, under the boss triangle budget (match the existing bosses' counts).
  - *Done when:* close-up renders before and after are listed for review.
- [ ] **P2.6 Sharing basics.**
  - Page title, description, Open Graph / Twitter preview image (a rendered screenshot), favicon check.
  - *Done when:* the meta tags are present and a preview image is committed.
- [ ] **P2.7 Settings audit.**
  - Every setting applies immediately, persists, and has a sensible default, and the settings dialog fits on a phone.
  - *Done when:* the existing settings probe is extended to every setting.

## P3: code health and docs

- [ ] **P3.1 Split the big files** where it helps reading:
  - `src/combat/collision.js` (player vs world, tubes, units)
  - `src/entities/bosses.js` (attacks into `bossAttacks.js`)
  - `tests/browser-probes.mjs` (probes grouped by area)

  Behaviour unchanged.
  - *Done when:* all suites pass and line counts are recorded before and after.
- [ ] **P3.3 Dead code and leftovers.**
  - Remove unused exports, functions and CSS rules (check with grep and lint).
  - Remove the old r128 references.
  - *Done when:* the list of removals is in the notes and all suites pass.
- [ ] **P3.4 Test coverage gaps.**
  - Probes for: moving tubes (enter, exit, abort while moving), heart pickup while swirling, the map chooser (prev, next, typed seed), the multiplayer "Rooms" button, the server dashboard lines (unit test of `createDashboard`).
  - *Done when:* the new probes pass 5 out of 5.

## Human-only items (H)

- [x] **H1** *(human)* Upgrade Node to 20+ so `npm run test:browser` works without a workaround.
  - **Result:** Node 24 installed; suites run without the workaround.
- [ ] **H2** *(human)* Play each boss once and note any that feel unfair or dull. Feeds P1.2.
- [ ] **H3** *(human)* Try tilt steering and the touch wheels on a real phone (`MULTIPLAYER.md`).
- [ ] **H4** *(human)* Listen to the new sounds from P1.6.
- [ ] **H5** *(human)* On a real phone and a desktop, open the game with `?perf` and note the fps and the render time. Headless testing can't measure the GPU.

## Review for Marcin

*(Runs add things here that need a human eye, ear or decision: screenshots to look at, sounds to hear, balance choices.)*

- **Refresh (graphics, flight):** measured with a software renderer only.
  - Check the frame rate with `?perf` on a real desktop and a real phone, at each graphics level (H5).
  - Try the high-G turn, the turn at the map's edge and the elite interceptors: are the strength and the numbers right (`HIGH_G`, `EDGE_TURN`, `ELITE` in `src/config.js`)?

- **Boss balance (P1.2):** play each boss once on Normal (H2). The bench says the **dragon**, **sea serpent** and **kraken** are the hardest, and every boss takes about 45–75 s, the serpent about 115 s.
  - Are the escapable beams and the gentler breath right?
  - Which bosses feel unfair or dull?

  Your notes drive P1.2b.
- **New boss sounds (P1.6, H4):** summon bosses with K and listen:
  - kaiju, robot or zombot beam: hum
  - dragon: fire breath; also latch a wyrmling to hear its screech
  - sea serpent: water jet
  - phoenix: nova, plus the rebirth when you shoot it down the first time
  - kraken: squidling squelch

  Too loud, too quiet, or wrong in character?
- **Team deathmatch match length (P2.1):** first to 30 or 8 minutes, with 20 s of results between matches. Is 30 right for 5 v 5 with bots (most kills are bots shooting bots)?
- **Missiles from low over the sea (P1.8):** a salvo fired within about 30 m of the water falls into it before it ignites. Is that a fair skill rule (climb before firing), or should missiles keep clear of the surface?
- **Portrait on phones (P1.4):** the game asks you to turn the phone sideways. Played upright anyway, the HUD still overlaps: the ammo panel over the pause and tilt buttons, the boss frame over the minimap and the Ace Hunt panel. All menus are usable upright.
  - Should portrait be a supported way to fly (a separate compact HUD), or is the rotate prompt enough?

## Found along the way

*(Runs add bugs and ideas they notice but don't fix in the same run; a later run promotes them into P1–P3.)*

- **Missiles skimming the sea (P1.8):** fired within about 30 m of the water, missiles dive into it during their initial drop and are wasted.
  - Candidate fix: keep the drop phase above the surface.
  - It's a feel decision, so it's also listed for Marcin.

- **P1.4 follow-up:** the multiplayer room picker and roster chip were not audited at phone size: it needs a server.
  - Also, the radio briefing CSS bug fixed in P1.4 is live on GitHub Pages until the next push.

## Done

*(Ticked items move here with their one-line result and commit.)*

- [x] **P2.4 Reduced motion.**
  - With the reduced-motion setting on, tubes stop drifting and hearts stop swirling (they still bob).
  - Also check the speed FOV, the vignettes and the boss alerts.
  - *Done when:* a probe toggles the setting and checks the motion.
  - **Result:** Settings → Display → Reduced motion (Auto follows the system); it also switches off camera shake.

- [x] **P2.5 Loading and first run.**
  - Measure the time to first frame and to playable.
  - Defer what isn't needed for the start menu.
  - Add a one-time "first flight" controls hint (keyboard, mouse or touch, whichever is in use) that can be dismissed.
  - *Done when:* the timings are recorded before and after, and the hint shows once.
  - **Result:** `npm run bench:startup` records both times, the start menu loads without three.js and the game, and hints appear on the first flight.

- [x] **P3.2 Docs sync.**
  - README sections (controls, Freaky mode, menus, minimap), `MULTIPLAYER.md` and `docs/multiplayer/*` match the code.
  - The in-game controls list matches `input.js`.
  - *Done when:* every mismatch found is fixed and listed.
  - **Result:** the README was split into guides in `docs/` (modes, controls, Toybox, Islands, devices, settings, development) and written again from the code; MULTIPLAYER.md, the multiplayer guides, ROADMAP.md and this file corrected (2026-12-27).

- [x] **P2.2 Tab scoreboard.**
  - Hold Tab for a full-screen scoreboard (teams, players and bots, K/D, level, ping). On touch it opens from the roster chip.
  - *Done when:* a browser test opens it and checks the rows.
  - **Result (on `multiplayer`):** `src/mp/scoreboard.js`.
    - Hold Tab, or tap ⊞ in the phone's top bar.
    - Team deathmatch: both teams side by side with the score and limit. Other modes: one list.
    - Every pilot and bot with K, D, K/D and status; your row in yellow.
  - Browser check `tdmTabScoreboard` passes; also checked on a 844×390 touch screen.
  - Ping per pilot isn't shown: the server doesn't share others' pings, only yours (in the header).


- [x] **P2.1 Team deathmatch match end.**
  - Add a score limit (default 25, a room option later) and an end-of-match screen with the winning team, the best pilots and K/D, then a fresh match after 15 s.
  - The server owns the score.
  - *Done when:* covered by `tests/mp-server.mjs` and `tests/mp-browser.mjs`.
  - **Result (on `multiplayer`, protocol 11):**
    - First to 25 (`MATCH` in protocol.js).
    - The server ends the match, ignores scoring for 15 s, then resets the score and kills/deaths and respawns everyone at their team start.
    - `src/mp/match.js` shows the winner, the score, the top 5 pilots and a countdown.
    - The roster shows "first to 25".
  - **Tests:** 6 server tests (matchEnds, noScoreBetweenMatches, lateJoinerSeesMatchEnd, matchRestarts, freshMatchScores, matchLimitInWelcome) and a browser check (tdmMatchScreen).


- [x] **P1.8 Missiles go for the target in the reticle.**
  - `fireMissile` homes on the *nearest* live target. Next to a base, or with destroyers around a sea boss, a salvo aimed at the boss flies into an escort instead: the P1.3 bench saw 0 damage from salvos at the kaiju, kraken, alien and serpent.
  - Prefer the target nearest the nose within the lock cone (as the lead marker picks it), and make the lock reticle show the same target.
  - *Done when:* a probe with a boss straight ahead and a closer unit off to the side sees the salvo hit the boss, and the existing missile probes still pass.
  - **Result:** `lockTarget()` (entities/contract.js) is shared by missiles and the lock reticle: the live target nearest the nose within 1200 and about 31°, else the nearest.
  - **Measured:** salvos now hit every boss for 160 (they did 0 on the kaiju, kraken, alien and serpent).
  - The `missileLock` probe (boss ahead, a closer hostile off to the side) passes (37/37).


- [x] **P1.7 Multiplayer safe spawns.**
  - A spawn or respawn can face a sea stack or a hill on some maps (`MULTIPLAYER.md`).
  - The client knows the terrain: on spawn, if the next 3 s of straight flight hits terrain or an obstacle, turn the heading to the clearest direction.
  - *Done when:* a probe over 20 seeds and every spawn slot shows no spawn with a collision ahead within 3 s.
  - **Result:** `game/safeSpawn.js`. Every (re)spawn checks its heading over 3 s and at least 120 units of straight flight, against terrain, sea stacks, hoop rings, teal tube walls, ground units, aircraft (and balloon tethers), enemy fighters, the map edge and the ceiling. It turns to the nearest clear heading (single-player and multiplayer both go through `respawnPlayer`).
  - Spawn protection now also covers mid-air contact.
  - A spawn inside a teal tube no longer kills: the tube ignores the plane until it has flown out.
  - **Measured:** random spawns across 20 maps, 800 in all: 8 crashes before (various causes), 0 after. The new `safeSpawns` probe passes (36/36).


- [x] **P1.6 Sounds for the new boss attacks.**
  - Use the existing Web Audio synthesis in `src/audio.js` to add:
    - fire breath: a roaring hiss while it fires
    - nova: a rising whoosh at release
    - phoenix rebirth: a flare of rising tones
    - wyrmling: a screech when one latches on
    - serpent water jet: a hiss
  - Respect mute and volume.
  - *Done when:* each sound plays once per event (checked by a probe counting calls), and the sounds are listed for review in **Review for Marcin**.
  - **Result:** new sounds in `src/audio.js`, quieter with distance (`bossVolume`), each counted in `soundCounts`:
    - fire breath: roaring hiss over a rumble
    - serpent water jet: high hiss
    - beam hum: kaiju, robot and zombot beams were silent before
    - nova whoosh
    - rebirth: rising tones
    - minion screech: a squelch for squidlings
  - The new `bossSounds` probe checks each fires once (35/35 probes pass).


- [x] **P1.5 Reliable tests.**
  - `tests/mp-browser.mjs` sometimes times out in `page.waitForURL` while the second player joins.
  - Find the cause (slow reload under load?), make the wait robust, and run every suite 5 times.
  - *Done when:* browser-probes, mp-server and mp-browser each pass 5 runs out of 5.
  - **Result:** the flake was the room picker's `waitForURL` on the 30 s default timeout (its page never got the 120 s default). Both reload waits now take 120 s explicitly (on `multiplayer`).
  - **5 runs each:** mp-server 5/5, mp-browser 5/5, browser-probes 5/5 (34 probes).


- [x] **P1.4 Phone layout sweep.**
  - Screenshot every state at 390×844 (portrait) and 844×390 (landscape) with `body.touch`:
    - start menu with the map chooser
    - pause menu
    - game over and debrief
    - settings
    - flying HUD with the objective panel, a quest, the boss HP frame and a boss alert
    - radio comms
    - the parasite warning
    - the multiplayer room picker and roster
  - Fix overlaps, cut-off text and unreachable buttons.
  - *Done when:* the screenshots before and after are listed in the notes and no state has overlaps.
  - **Result:** an audit script screenshotted 7 states in each orientation and measured the on-screen boxes of the HUD.
  - **Live bug fixed:** removing the old quest tracker had left loose CSS lines that swallowed the whole `#quest-comms` rule, so the radio briefing rendered unstyled and off-screen (already pushed).
  - **Touch fixes:**
    - The boss HP frame sits below the ammo panel, and the objective below the boss frame (`body.boss-up`).
    - Start, pause and game-over menus scroll when taller than the screen (the landscape start menu's Freaky toggle was cut off).
    - The game-over panel fits 390 px (Respawn was off-screen).
    - The parasite warning wraps.
    - The quest banner waits for a boss alert, and on phones the briefing waits for the banner: one message at a time.
  - **Also fixed:** one "latched on" notice per wave (two minions gave two), and wyrmlings were announced as facehuggers.


- [x] **P1.3 Ordnance balance on bosses.**
  - With P1.2's probe, measure what one bomb, one napalm drop and one missile salvo take off each boss.
  - Napalm should be worth carrying but not trivialise a boss (one drop ≤ 15 % of boss HP at the same level).
  - *Done when:* the numbers are recorded and `BOSS_BURN` / bomb damage are tuned if needed.
  - **Result:** `node tests/boss-balance.mjs --ordnance` added.
  - **At level 1, as a share of boss HP:**
    - one napalm drop: 7–14 % (cap met; at most 13.6 % on the alien)
    - one bomb: 4–7 %
    - one missile salvo (2 × 80): 9–12 %
  - **Tuning:** napalm burn on bosses 12 → 8 per tick; a bomb that bursts on a boss's body now hits it ×2 (bombs did only 2–4 %).
  - **Found:** salvos often go to escorts, not the boss (new item P1.8).


- [x] **P1.2 Boss time-to-kill.**
  - Write a probe that, for each of the ten bosses, fights it with guns plus missiles from a fixed stand-off, as an average player of level 1 and of level 5, and records the seconds to kill and the HP lost.
  - Tune `hp` and attack damage in `BOSS_TYPES` / `RAYS` toward 60–120 s to kill and 30–70 % HP lost on Normal.
  - *Done when:* the table of results is in the notes, and every boss is inside the band or its outlier is explained.
  - **Result:** `tests/boss-balance.mjs` added (an "average player" bench). Rays made escapable; projectile, tentacle and HP tuning.
  - **Time to kill, level 1, Normal (3 fights each):**

    | Boss | s | Boss | s |
    |---|---|---|---|
    | kaiju | 63 | zombot | 62 |
    | kraken | 73 | dragon | 72 |
    | golem | 56 | serpent | 114 |
    | robot | 58 | phoenix | 62 |
    | alien | 45 | hydra | 62 |

  - **HP lost in band:** kaiju, robot, alien, zombot, phoenix, hydra (9–82 %).
  - **HP lost still above band:** dragon 171 %, serpent 168 %, kraken 118 %, golem 93 % (follow-up P1.2b).
  - **Design fixes:**
    - Beams and fire breath swept at 0.25 rad/s, faster than a plane can cross them. They now sweep at 0.09 rad/s, and flying bosses hover while one fires.
    - Tentacles hit up to 3 times per strike. Now one hit per strike (12 damage), 2 strikes per attack, with a longer warning.
  - **Tuning:**
    - beam 7 → 4 per tick; breath 5 → 3 every 10 frames
    - dragon: fireballs 2 salvos of 5 damage; 2–4 wyrmlings
    - golem: lava 11 damage, 3–5 bombs
    - more HP for the quick bosses (+20–30 %); serpent 1400 → 1100


- [x] **P1.1 Performance budget.**
  - Profile with `npm run bench` (`tests/perf-bench.mjs`) and `?perf`, at 1440×900 and at a phone size (390×844, device scale 3).
  - In the headless browser, collisions measure about 30 ms a frame. Find out what in `src/combat/collision.js` costs that (part boxes, tube checks, unit loops) and cut it without changing behaviour.
  - *Done when:* the collision and render times are recorded before and after, and the collision time is at least halved, or the notes explain why it can't be.
  - **Result:** collisions 16.4 → 1.6 ms a frame and CPU 26.3 → 13.1 ms a frame at 1440×900 (headless profile, p50); at 390×844 ×3, CPU is 7.0 ms a frame with collisions 0.8 ms.
  - **What changed:** ground units got a broad-phase sphere (they were box-tested against the plane every step, however far away); the plane's points are computed once per pass; only air units within 600 m get their world matrices refreshed each pass.
  - The headless frame rate (about 5 fps) is bound by software rendering, so a real-GPU check is H5.

