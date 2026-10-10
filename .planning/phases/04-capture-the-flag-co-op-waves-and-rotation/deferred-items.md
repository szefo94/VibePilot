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
