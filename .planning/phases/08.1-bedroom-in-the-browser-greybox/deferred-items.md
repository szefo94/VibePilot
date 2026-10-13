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
