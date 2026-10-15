# Phase 8.1: Deferred Items

Out-of-scope discoveries made while executing this phase's plans. Not fixed here.

## Deferred Items

- `bosses` (tests/browser-probes.mjs) fails when its plane is shot down while the ten bosses emerge
  status: open
  **Found during:** 08.1-03, the first full `node tests/browser-probes.mjs` run on the final tree (78 PASS, 2 FAIL; this one:
  every boss fine but the last, `"hydra":{"second":false,"phase":"emerge","frame":false,"gone":true,"paid":false,"cleared":false}`).
  Alone, on the same tree, the probe passed.
  **What:** the probe loads `?autostart` — a random map and a plane that can be hurt and is not steered — and runs
  `simulate(1)` 260 times for each of ten bosses: 43 simulated seconds at the start point. `simulate` does nothing once
  `state.isGameOver` is set, so a boss whose turn comes after the plane is shot down never emerges. Reproduced with the probe's
  own steps and a fixed `seed=` (scratch script, not committed): over seeds 13 to 60 on the 08.1-03 tree it failed on 4 of 48
  (15, 23, 33, 54), each time with the plane at HP −5 and the game over while `serpent` or `hydra` was emerging. On the
  tree before the plan (`7becf0f`, extracted with `git archive`) seeds 15, 23 and 54 fail the same way; seeds 23 and 54 failed
  in every one of three runs on each tree, at a frame that differs from run to run (162 to 176; 39 to 51) — the page's own
  frame loop runs for a varying time before the probe starts. Seed 33 failed once in three runs on the 08.1-03 tree and in none
  of three on the older one: that run-to-run variation, as far as these runs show.
  **Why deferred:** not caused by 08.1-03 — the failure is reproduced on the tree before it, and nothing the plan changed runs on
  the islands (`solidWorld()` is null there; `aceTrace` is exact). `tests/browser-probes.mjs`'s `bosses` is outside the plan.
  **Suggested fix:** give the probe `{ query: '?autostart&invulnerable' }`, as `bossFacing`, `bossOrdnance` and `bossSounds`
  beside it have (and a `seed=`).

- `questPanelMapTubes` (tests/browser-probes.mjs) shows no quest on some maps although the game is not over
  status: open
  **Found during:** 08.1-03, the same full run (`{"quest":false,"tracker":false,…,"looks":true}`). Alone, on the same tree, the
  probe passed. Phase 4's deferred-items.md has this probe already ("fails when its plane is shot down before the probe drives
  it", open); what follows is a second way to the same output.
  **What:** with the probe's own steps and a fixed `seed=` (the scratch script above) no quest had begun after the probe's nine
  simulated seconds on seeds 16 and 50 — on the 08.1-03 tree and on the tree before it alike — with the game NOT over: the
  objective panel still showed the base objective (`▲ OBJECTIVE FORWARD BASE LEONIDAS · 9/9`). 3 of 48
  seeds on the 08.1-03 tree (16, 49, 50); seed 49 passed in two later runs on that tree and in three on the older one. Why no
  quest begins on those maps was not looked into. Which of the two ways the failing suite run took is not known: the suite's
  seed is random and is not printed.
  **Why deferred:** not caused by 08.1-03 (reproduced on the tree before it); the probe and `src/game/quests.js` are outside
  the plan.
  **Suggested fix:** a fixed `seed=` and `&invulnerable` for the probe; then look at `begin()` in `src/game/quests.js` on seed 16.

- A carrier group's hangars can stand at a flag site: the keep-out tests the fleet's centre, not where its hangars go
  status: open
  **Found during:** 08.1-05, a scratch run on a rotation page (seed 4242) that listed the island buildings inside the room's
  footprint: hangars `g5`, `g6` and `g7` stand at (−77, 596), (−30, 568) and (18, 539) — 94, 87 and 112 u from the Blue flag
  site at (0, 650), on the flag's own islet. The same run's `bedroomRotationRebuild` reads the Blue pole's base at −3.75: land.
  **What:** `src/world/populate.js` `place()` keeps a base's CENTRE `keepOut.r + coastClearance` from each flag site
  (`RULES.keepOut`), and `src/entities/bases.js` `spawnCarrierStrikeGroup(cx, cz)` then puts the group's two to four hangars
  on the islet nearest to that centre (`getNearestIslet`) — which can be the flag site's islet. Read from the code and seen on
  one seed; which other seeds have it, and whether a capture-the-flag room's own map (seed 4242: hash 3857bf1a) has the same
  hangars, was not looked into.
  **Why deferred:** Phase 4's map rule, not this plan's (the plan edits no world generation); a change moves the map hash of
  every capture-the-flag and rotation room. In capture the flag the armed bases hold their fire, so the hangars are scenery
  there — and solid: 100 u from a pole whose pickup radius is 45.
  **Suggested fix:** in `spawnCarrierStrikeGroup`, skip an islet that lies inside a keep-out site (a rejection only, as in
  `place()`: with no sites the same hangars are built); then re-record the capture-the-flag map hash.

## Left out of Phase 8.1 on purpose (filed by 08.1-07)

Each entry names the plan or phase that may take it.

- Remote tracers and bot missiles do not stop on furniture on the page (research A8)
  status: open
  **What:** D-08 names only the player's weapons. The tracers and missiles drawn for other pilots fly through the bed, the desk and
  the wall on the page, although the server's bots collide with them. Cosmetic: no score, no damage depends on it.
  **Goes to:** Phase 8.2 (bedroom looks and effects) may take it as a cosmetic item.

- The islands' hologram wall should show only when the plane is near it (the owner's wish, symptom 4 of the brief)
  status: open
  **What:** `ctf.js` `updateArena()` already runs per frame with `zoneOf`; a fade would multiply `wallFill.opacity` and the
  lines material (RESEARCH.md locates it at `ctf.js:349-371` and `buildWall`). The bedroom builds no wall (`bedroomNoWall`), so
  nothing in this phase touched it.
  **Goes to:** the owner's quick task after this phase (a `/gsd-quick`), not a phase plan.

- CR-01 / WR-03 / WR-05, the engine and server findings of the Phase 8 review
  status: open
  **What:** CR-01 (the server's solid re-check tests one point per report, so a modified client can hop through hard
  furniture), WR-03 (`UNIT_HIT` reads `room.world`, not the world the step plays on) and WR-05 (`hit()` and `floorAt()` throw on
  a non-finite x or z and the tick that calls them is unguarded). Phase 8.1 took WR-06 (the fan clock, 08.1-03) and added the
  page-side non-finite guard for the human's own pose (plan 01), but did not edit the server's re-check or its tick.
  **Goes to:** the Phase 8 gap closure (an `opus` plan: it edits `server/` and `src/sim/`).

- The D-13 hiding gap (review WR-01)
  status: open
  **What:** a human inside any passage box is never fired on by the bots, which makes D-13's "hiding buys seconds, not safety"
  false for a flag carrier with a lead. 8.1 did not touch the server's bots or the rule.
  **Goes to:** the Phase 8 gap closure, together with the findings above.

- A fitted minimap zoom (research A9)
  status: open
  **What:** the minimap keeps its default range in the room (`MINIMAP_VIEW_RANGE` 750 at normal): the 825 x 1650 u room is
  220 x 440 minimap pixels, so normal range shows the whole width and about 91 % of the length in the square canvas, and far
  range shows all of it. A zoom fitted to the room is a decision about feel.
  **Goes to:** the owner at the playtest; if wanted, Phase 8.2 or a quick task (one value plus the `bedroomMinimapPlan` expectations).

- Exception (a) to "nothing of the islands is drawn in the room": effect meshes alive at the instant of a swap
  status: open
  **What:** on a rotation page (one that changes between the islands and the room without a reload) an explosion's particles, a
  pickup burst or a tracer that is alive when the swap happens is a scene child in no registry and in no snapshot, so the park
  cannot detach it. It stays drawn until it expires: seconds.
  **Why left:** harmless to play; the room's own swap checks (`bedroomRotationSwap`, `bedroomRotationRebuild`) pass with it.
  **What would close it:** a registry of live effect meshes that the park can read and detach.
  **Goes to:** Phase 8.2 (effects).

- Exception (b): a hoop in its 3-second blink-out when the room is entered
  status: open
  **What:** a hoop that is blinking out (src/combat/collision.js line 138; src/effects/effects.js lines 101-106) is already out
  of `obstacles` but still in the scene. The park detaches it with the snapshot and puts it back on leave, where nothing
  removes it any more, so it stays on the islands after the visit.
  **What would close it:** the park telling `_dyingMarkers` to finish (remove the dying hoops at once) before it takes the snapshot.
  **Goes to:** Phase 8.2 or a gap-closure plan for the page's world swap.

- The reconnect's other direction has no check of its own
  status: open
  **What:** a page that reconnects from the islands into a bedroom room by WELCOME, with the islands' flags already built, runs
  the code that `bedroomReconnectRebuild` proves (the rebuild from the snapshot), but no check starts from that state.
  **Goes to:** a later plan of the bedroom work (a check in `tests/bedroom-browser.mjs`); not a gap in the code as far as the
  existing check shows.

- Create-room Map default (A4) and the touch feel of the select
  status: open
  **What:** the default is Islands. Headless Chrome cannot open a native select's picker, so a thumb on a real phone has not
  been tried.
  **Goes to:** the owner at the playtest; the change to Bedroom is one line in `FIELD_HTML.map` and two Phase 4 expectations.

- Feel of the room for a person (A1 human shape, A2 soft numbers, camera near walls, cover and lock loss, greybox colours)
  status: open
  **What:** measured for steadiness and gaps, not flown by a person. The numbers are the bots' (A2).
  **Goes to:** the owner at the playtest; adjustments go to Phase 8.2 or a quick task.

## Flakes seen during the 08.1-07 gate

- None. Every suite passed on its first run on HEAD `a953400` (test:browser 82 PASS, test:mp-browser 84 PASS, tests/bedroom-browser.mjs 12 checks), so the
  `bosses` and `questPanelMapTubes` entries above did not show in this run; both stay open.
