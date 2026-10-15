## Deferred Items

- `rotationCycleScreen` (tests/mp-browser.mjs) gives the cycle winner screen three seconds to appear
  status: resolved in a79002d (08-07: the wait is 20 s, the assertions on the text unchanged)
  **Found during:** 08-05, run 1 of the full `tests/mp-browser.mjs` on the plan's final tree (83 PASS, 1 FAIL, 1602 s). It passed in
  run 2 on the same tree and in a run of the tree before the plan (d29f79e).
  **What:** the check hands the page a MATCH end with `left: 10500` and a 10 s cycle, then polls for at most 3000 ms for
  "CYCLE 1 COMPLETE" in `#match-end`. The page turns the results into the cycle screen from `tick()` in `src/mp/match.js`, a
  250 ms `setInterval`, once 10 s or less are left: half a second after the message when the page's main thread is free. In
  the failed run the poll timed out with `screen: false`, and the panel read straight after it already showed the whole
  cycle screen with "Next cycle in 8 s": the turn came late, between the last poll and that read.
  **Why deferred:** a timing window in a Phase 4 check (04-10). 08-05 changed no module that draws or times the panel; by
  reading, nothing it changed is on this path. That is a reading, not an experiment: I did not reproduce the failure on
  purpose on either tree.
  **Suggested fix:** wait for the cycle screen with the suite's usual 20 s or longer limit; the assertions on its text stay.

- `rotationSwitchOnClient` (tests/mp-browser.mjs) reads the roster chip once, right after the page is online
  status: resolved in a79002d (08-07: the chip's step text is awaited before the first snapshot, the assertions unchanged)
  **Found during:** 08-05, run 2 of the full `tests/mp-browser.mjs` on the plan's final tree (83 PASS, 1 FAIL, 1197 s). It passed
  in run 1 on the same tree and in the run of the tree before the plan.
  **What:** the first snapshot of the page (`tdm`) is taken as soon as the Node client has joined. Every field was right
  (`cur: 'tdm'`, step 1 of 3, the page's id set) but the chip, which still read "○ Rotation · connecting…" where the check
  wants "Team deathmatch · step 1/3". After WELCOME the chip is repainted by the frame loop's quarter-second timer
  (`src/mp/index.js` `chipTimer`); `player()` returns when `net.status` is 'online', so a page that has not drawn a frame
  since then still shows the first text.
  **Why deferred:** a single read in a Phase 4 check (04-10); 08-05 changed neither the chip nor the WELCOME handler's
  order. As above, a reading and not an experiment.
  **Suggested fix:** wait for the chip's step text before the first snapshot, as the check already does for the
  capture-the-flag step (`until(R, () => /Capture the flag · step 2\/3/.test(...))`).

- `coopWaveHud` failed once more (Phase 4's deferred-items.md: "A page can lose its list of bots for a moment")
  status: open
  **Seen again:** 08-05, the one run of the tree before the plan (d29f79e, exported to a scratch directory): 83 PASS, 1 FAIL,
  1360 s. The banner read "WAVE 1 / 6 · 0 enemies left" with three enemies alive on the server and a ping of 1553 ms on
  the chip: the signature that entry describes.
