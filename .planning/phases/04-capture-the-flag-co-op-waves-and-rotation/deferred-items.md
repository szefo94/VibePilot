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

- A page's first death holds its next frame for several seconds under the test renderer
  status: open
  **Found during:** 04-03, Task 3's first full `npm run test:mp-browser` run (`ctfCautionHud` failed on a page-side timing).
  **What:** the first time a multiplayer page's plane goes down (`playerDown()`, `src/game/respawn.js`), the frame that follows takes
  5.7–10.7 s in the suite's software-rendered Chrome (measured with two pages open: 5.7 s in a CTF room, 6.6 s in a TDM room, 10.7 s at
  the arena wall); every later death on the same page costs a normal frame. Messages queue up meanwhile, so the page can handle its
  DOWN and the respawn that follows 3 s later back to back. Not measured on a real GPU.
  **Why deferred:** not caused by 04-03 — it happens in a TDM room, where none of this plan's client code runs, and with `playerDown()`
  called by hand. Most likely a first use of something drawn only at a death (the wreck's explosion, the orbiting camera's view).
  **Suggested fix:** profile one first death on real hardware; if it shows there too, warm that path up at world build.
  `ctfCautionHud` times the death where it is decided (the server's record, the page's `playerDown` hook) and is not affected.

- The kill feed does not say why a pilot went down at the arena wall or under artillery
  status: open
  **Found during:** 04-03, Task 3 (a screenshot of a wall death).
  **What:** a DOWN with `wall: true` or `flak: true` has no killer, so `src/mp/index.js` prints its generic lines — "You went down —
  respawning" on the pilot's own screen, "<name> went down" on the others'. A bot carrier shelled down is sent as a crash (BOT_DOWN
  `crash: true`). The pilot's own screen does show OUT OF BOUNDS on the warning line until the respawn; nothing names the artillery.
  **Why deferred:** `src/mp/index.js` is not in 04-03's file list, and the wording belongs with the other CTF texts (plan 08).
  **Suggested fix:** in the DOWN handler, "flew out of the arena" for `wall`, "shelled down with the flag" for `flak`.

- A respawn inside the caution band shows TURN BACK for its first seconds
  status: open
  **Found during:** 04-03, Task 3 (the browser check's respawn landed at z −970).
  **What:** a team's respawn disk reaches |z| 970 and the caution band starts at 850 (04-01's note), so 17 % of the respawns
  (measured over 200 000 draws) begin inside the band, heading for the middle. The warning line reads "TURN BACK — 9 s" (the count is capped at 9 when the wall is
  not ahead) until the plane has left the band, two or three seconds later.
  **Why deferred:** 04-03 follows its plan's rule (the line shows whenever the plane is in the band); whether to hide it for a plane
  flying inwards, or to pull the respawn disk in, is a look decision for the Phase 4 playtest (it also touches OQ 10's numbers).
  **Suggested fix:** show the line only while the wall is less than 9 s ahead, or shrink `respawn.radius` so the disk ends at the band.

