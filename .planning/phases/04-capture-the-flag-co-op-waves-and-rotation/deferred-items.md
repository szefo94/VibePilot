## Deferred Items

- `pickerCountsPlayersAndBots` (tests/mp-browser.mjs) can fail when the PvP room's ace is between lives
  status: open
  **Found during:** 04-01, Task 3's first full `npm run test:mp-browser` run (1 failure; the rerun passed).
  **What:** the check expects the room picker to list "PvP · probe … 1 bot". That bot is the Ace Hunt ace the host page
  spawned a minute or two earlier in the PvP section. The PvP room has no `seed=` (a random map every run) and its two
  players are invulnerable, so the ace can crash or ram a player at any time; the host then launches the next one only
  after `RIVAL.respawnDelay` (25 s). A picker read inside that window shows "0 bots".
  **Why deferred:** not caused by 04-01 — the PvP path is untouched by this plan (no arena, `RULES.hostileFire` stays true,
  `RULES.keepOut` stays empty) and the check passed in the four other full runs of this plan. Pre-existing test race.
  **Suggested fix:** wait for `mp.debugRoom('pvp:probe').bots === 1` (spawn another ace if none is up) right before
  opening the picker page, or seed the PvP room.
  **Seen again:** 04-02, Task 2's first full `npm run test:mp-browser` run (62 PASS, 1 FAIL: the picker listed "PvP · probe … 🤖 0 bots");
  the rerun on the same code passed (63 PASS), and so did the run on the final code. 04-02 does not touch the PvP path either
  (the flag engine and `src/mp/ctf.js` run only in rooms whose mode has objective 'ctf'). Two failures in nine full runs across 04-01 and 04-02.

- The carried flag's cloth covers part of the carrier's own view
  status: open
  **Found during:** 04-02, a screenshot check of the carrier's ribbons (chase camera, Camera distance "normal").
  **What:** the small flag 04-01 draws behind the carrier (`src/mp/ctf.js`: `behind` (0, 3.2, −3.5), streaming back along the tail,
  14.7 units long) reaches almost to the chase camera, so on the carrier's own screen it covers a strip of the centre-bottom of
  the view, under and partly over the plane. Other players see it at a distance, where it reads fine.
  **Why deferred:** 04-01's drawing, not changed by 04-02; how the flag should look on the carrier's own screen is a look decision
  (04-01's coverage D8, the Phase 4 playtest). 04-02's own ribbons were moved to the wing tips for the same reason.
  **Suggested fix:** on the local plane only, draw the carried cloth shorter or above the fin, or hide it and keep the ribbons.
