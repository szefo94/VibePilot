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

- Escorts of a carrier who hugs the arena wall can go down at it
  status: open
  **Found during:** 04-04, a measurement outside the suite (the note of 04-03: "a role that sends a bot along the wall … has not been measured").
  **What:** with a scripted human flying 20–30 units inside the wall for ten minutes — up and down the east wall, and round the whole
  arena — no bot died at the wall while the human was only a target (0 of 1768 bot deaths in 16 matches). With the same human as a
  flag carrier (its attackers and hunters escorting, Blue's bots after it) 4 of 1498 bot deaths were at the wall: three Red escorts and
  one Blue defender, each in a dogfight in the outer band. The escorts' own formation points are kept inside the turn-back line;
  the fight around them is not. In ordinary matches (64 bots-only matches of 5 minutes, 24 lone-human matches of 10) no bot died at the wall.
  **Why deferred:** the soft line is the brain's one brake (src/sim/ace.js, not in 04-04's files), a carrier that close to the wall is
  0.4 s from its own death, and D-05 wants the wall as deadly for bots as for players. Whether four in sixteen such matches is too many
  is a playtest judgment.
  **Suggested fix:** if it shows in play, widen the bots' turn-back band (`arenaOutsideSoft`, half the caution band today) or leave a
  target in the outer half of the band out of `targets()` for escorts and defenders.

- In the warmup the attackers do not hold near their start
  status: open
  **Found during:** 04-04, Task 2 (D-14: "attackers forming up near the start … everyone moves at live").
  **What:** the roles are flown from the first think of the warmup, as 04-04's plan has it ("warmup positions need nothing special"):
  defenders circle their own flag and hunters the middle, but the attackers set off down their lanes at once. In the 15 s of a warmup
  they get most of the way to their lane's node (19 s from the start), so at "live" they are already on their way; with a longer
  warmup they would reach the enemy flag and circle there (no flag can be taken before the match scores).
  **Why deferred:** the plan asks for nothing more, and holding the attackers would need the match phase in the objective layer (one
  more call from `enterPhase`). Whether the head start reads wrong is a look decision for the Phase 4 playtest.
  **Suggested fix:** `objective.setLive(on)` from `enterPhase`; while off, an attacker patrols a small circle in front of its own flag.

- A human is read as a defender at every match start
  status: open
  **Found during:** 04-04, Task 2 (`ctfRolesOnServer`: the joining pilot is read 'defend' at its start).
  **What:** every pilot starts 120 behind its own flag, inside the 350 units that read as defending, and a human's first reading counts at
  once. So in the first seconds of a match a team's bots fill attack and hunt and leave defence to its humans; when a human flies
  off, its new role counts after two readings (10 s) and a bot that has to change for it must have held its role 15 s.
  **Why deferred:** it is the plan's rule as written (first reading direct, then hysteresis) and it corrects itself within half a minute;
  how the first half minute should look with humans is a playtest judgment.
  **Suggested fix:** do not count a human's reading until it has left its start area once, or read nobody during the warmup.

- The Tab scoreboard of a co-op room names the sides Red and Blue and shows a 0 : 0 score
  status: open
  **Found during:** 04-05, Task 2 (the wing's screen).
  **What:** `src/mp/scoreboard.js` reads `TEAMS[t].name` and `net.score` for every teams mode. Co-op is a teams mode since 04-05 (every
  human on team 0), so its Tab board reads "RED 0 : BLUE 0" with a "Red (yours)" and a "Blue" column, while the roster chip beside it
  says "WING VS ENEMY · WAVE 1 / 6" (index.js, `teamName`). The enemies of a run have no rows on the board's stats either way.
  **Why deferred:** `scoreboard.js` is not in 04-05's file list; plan 10 sweeps it to `curMode()` (its interface note names the file).
  **Suggested fix:** `teamName(t)` for the two headings, and no score pair where the mode's match is 'waves' (as the chip does).

- The room picker and the Create-room dialog still treat co-op as a kills room
  status: resolved
  **Resolved in:** 04-08, Task 3 (`src/mp/rooms.js`): a co-op row reads "7 waves · lone wolf · Hard" (the lobby "6 waves · Normal"), the
  form shows Waves / Lone wolf / Difficulty / Pilots per team / Max humans for co-op, and its Max humans is one team's places
  (`humanTeam`), as the suggested fix had it. Capture the flag reads "3 captures · 10 min · 5 v 5" and its field says Captures.
  **Found during:** 04-05, Task 1 (co-op became a teams mode with a match).
  **What:** a co-op row in the picker reads "30 kills · no time limit · 5 v 5" (`rulesLine` in `src/mp/rooms.js` prints the score limit
  of every mode with a match), and the Create-room form — still showing only Max humans for co-op — now offers up to 10 there (its
  `maxHumans()` is 2 × pilots per team for a teams mode); the server clamps a co-op room to its pilots per team (5). `/rooms` already
  carries `wv`, `lw`, `df` for a co-op room.
  **Why deferred:** `rooms.js` is plan 08's (MODE_FIELDS.coop, `rulesLine` per mode, the wv / lw / df controls); 04-05's plan says to
  leave the dialog alone.
  **Suggested fix:** plan 08 as written; for the form's Max humans use `(MODES[mode].humanTeam === undefined ? 2 : 1) × ts`.

- No multiplayer page shows the base-conquest mission any more
  status: open
  **Found during:** 04-05, Task 2 (`mission: false` in `src/mp/index.js`, as the plan has it).
  **What:** `RULES.mission` is the objective panel ("nearest base, units left, n of m conquered") and the "mission complete" victory
  when every base is gone — not the Freaky quest plot, which `settings.freakyMode && RULES.bosses` and the quest authority switch
  (`game/quests.js`). The plan sets `mission: false` on every multiplayer page to take the quest plot out; that hides the base
  objective in TDM, capture the flag and PvP too, where it used to show. The quest plot itself is stopped by
  `setQuestAuthority(false)` (also in index.js), which the plan did not name.
  **Why deferred:** the plan's truth is explicit ("MP pages set RULES.mission false") and its grep gate checks it; whether TDM and PvP
  should keep the base objective on screen is the owner's call at the Phase 4 playtest.
  **Suggested fix:** if the panel is wanted back in TDM / PvP: `mission: enemies && !curMode().objective` — the quest plot stays off either way.

- Allied bots of a co-op wing fly to the middle of the map and clear waves by themselves
  status: resolved
  **Resolved in:** 04-06, Task 3 (`createAllyObjective`, server/sim/roles.mjs): the wing's bots hold a loose formation on the nearest
  living human and no longer rally to the centre pole. Measured with the same scripted human (seeds 1–4, 240 s): the allies are within
  700 of it 86–98 % of the time (28–45 % before) at a mean distance of 307–443 (784–967 before). What is left — they still clear a
  wave around a human who does not fight — is the item "A wing's bots clear a wave around a human who does not fight" below.
  **Found during:** 04-05, a measurement outside the suite (one scripted human circling its start, never shooting, four allies, seeds 1–4).
  **What:** the wing's bots are the director's TDM bots: they rally to the centre pole, patrol there and farm the bases. The run's
  enemies come for whoever is nearest (radar), reach the human in 11–35 s and hit it a few times, but most of the fighting is bot
  against bot: the allies shot down every wave-1 enemy in 49–163 s without the human firing. D-31 wants the allies with the humans
  and "never winning a wave alone from afar".
  **Why deferred:** plan 06 builds the allied formation and their target rules (its Task 3); 04-05 only fills the wing.
  **Suggested fix:** plan 06 as written.

- A wave can appear about 600 units from a wing that sits near the map's edge
  status: open
  **Found during:** 04-05, Task 1 (`waveRunQueue`'s first geometry: a wing at its start, a wave from the south).
  **What:** enemies appear 1500 from the wing on the wave's side, clamped to the bots' turn-back line (0.85 of the map, ±1700). The
  team start is at z −1100, so a wave "from the south" at the first seconds of a run is clamped to z −1700: 600–1050 from the wing,
  inside a medium pilot's sight. From the other three sides it is the full 1500.
  **Why deferred:** the plan's rule as written (clamp within 0.85 × the map); how close a wave may appear is a pacing judgment for the
  playtest, with the first waves' size.
  **Suggested fix:** if it reads as an ambush: draw the side again when the clamped arc ends up nearer than, say, 1000.

- A wing's bots clear a wave around a human who does not fight
  status: open
  **Found during:** 04-06, a measurement outside the suite (one scripted human circling its start, never shooting, four allies, a
  five-wave run, every breather skipped, 240 s, seeds 1–4).
  **What:** with the allied formation the wing's bots stay with the human, and the run's enemies come to the wing — so the fight is
  around the human, and the bots win it without the human firing: wave 1 was cleared after 20–59 s and four or five waves in 240 s on
  every seed (7–12 allied bot deaths, 7–22 hits on the human). D-31 asks that they "never win a wave alone from afar": it is no
  longer from afar, but it is still without the human.
  **Why deferred:** D-31 also wants them to "fight what attacks them", and how much of a wave the bots should carry is the pacing
  judgment of the Phase 4 playtest (with the wave sizes, Pitfall 11). Nothing in 04-06's plan limits their fighting.
  **Suggested fix:** if the bots carry too much: a weaker wing (the director's slots are hard, medium, medium, easy, easy), or a
  target filter in `createAllyObjective` — only enemies within some range of their human, or only those that attack the wing.

- A benched pilot is told it is "respawning", and a pilot who joins during a wave sees a crash at its own start
  status: open
  **Found during:** 04-06, Task 1 (the server's DOWN with `spectate: true`).
  **What:** `src/mp/index.js` prints "You went down — respawning" / "Shot down by … — respawning" for every DOWN of this pilot, also
  when the pool is empty and no respawn follows until the breather; and a pilot who joins during a wave is put down by the page's
  ordinary `playerDown()` — an explosion at its own start point and the same "went down" line on everyone's screen. The wave banner
  does say "SPECTATING <name> · WAVE n / N" and the pool reads "♥ 0 lives".
  **Why deferred:** `src/mp/index.js` is not in 04-06's file list, and the wording belongs with the other texts (plan 08).
  **Suggested fix:** in the DOWN handler, for `spectate`: "out until the wave is cleared" for a fallen pilot, "<name> joined — in at
  the next wave" for a newcomer, and put a newcomer's page down without the explosion.

- READY has no gamepad button
  status: open
  **Found during:** 04-06, Task 1.
  **What:** a breather is skipped when every living pilot is ready. A pilot says so with the READY button in the wave banner (a click
  or a touch) or with Enter; a pilot flying with a gamepad only has neither, so a wing with such a pilot waits the full twenty seconds.
  **Why deferred:** gamepad actions live in `src/controls/` and `src/input.js`, outside 04-06's file list; the breather still ends by
  itself.
  **Suggested fix:** in a breather, the pad's confirm button (prompts.js `styleFor`) sends READY while no menu is open.

- The radar names a group of medkits or targets with a square, not on the rings
  status: open
  **Found during:** 04-06, Task 2 (the plan's `{ shape: 'ring', label: '+ MEDKIT' }`).
  **What:** `src/ui/minimap.js` draws a ring blip without its label (only squares and aces are named). `src/mp/waveHud.js` therefore
  adds, beside the rings, one small labelled square at the middle of the medkits and one at the middle of the base's units.
  **Why deferred:** `minimap.js` is single-player code outside 04-06's file list; the square does the job.
  **Suggested fix:** let the ring branch of `updateMinimap` push `b.label` to `namedLabels`, then drop the two squares.

- The boss-summon key works on a co-op host's page
  status: open
  **Found during:** 04-07, Task 2 (reading who can call `spawnBoss` on a multiplayer page).
  **What:** `src/input.js` binds K (`bossSummon`) to `spawnBoss()`, which works wherever `RULES.bosses` is true — on a multiplayer
  page that is the room's host (plot.js, since 04-05). In a co-op room the host can so summon a random Freaky boss in any wave: a
  kind outside the run's pool fights on the host's page alone (the server drops its reports whole), a pool kind is relayed to the
  wing like PvP's host-run boss. Such a boss is level-scaled and escapes after five minutes; its defeat is never the run's (the server
  counts a defeat only in the boss wave and only of the run's own boss), and while it is in the air at the start of the boss wave the
  run's boss waits for it to leave (one boss at a time).
  **Why deferred:** `src/input.js` is outside 04-07's file list, and the key behaves as it has in PvP since Phase 1; whether a co-op
  host should have it at all is the owner's call.
  **Suggested fix:** in a wave-run room make `bossSummon` do nothing (`curMode().match === 'waves'`), or drop a host's BOSS on the
  server outside the boss wave.

- A pilot benched during the boss wave stays out until the run ends
  status: open
  **Found during:** 04-07, Task 1 (the boss wave has no breather after it).
  **What:** the bench empties at a breather (04-06). The boss wave is the last: a pilot who goes down there with the pool empty, or who
  joins the room during it, watches until the run is won or lost — however long the boss takes (it never leaves by itself, and a room
  has no time limit by default). With nobody flying and a life left the run still sends one waiting pilot up (04-06's 'revive').
  **Why deferred:** it follows from the plan's rules as written (D-21's pool, D-30's bench, a boss that never escapes); whether the
  last wave should be this unforgiving is a pacing judgment for the Phase 4 playtest.
  **Suggested fix:** if it reads as too harsh: one life back to the pool when the boss wave starts, or bring the bench back each time
  the boss loses a quarter of its HP.

- The boss's first maxHp is the host's word
  status: open
  **Found during:** 04-07, Task 1 (the plan's accepted threat T-04-43).
  **What:** the server holds the boss's HP monotone and judges a defeat by it, but the full HP it measures against is what the host's
  first report says (it never changes afterwards). The server knows the boss's kind and HP factor, not its base HP: `BOSS_TYPES` lives in
  `src/entities/bosses.js`, a page module. A modified host can still report a boss of 10 HP, then 4, then a defeat.
  **Why deferred:** the plan accepts it by name (residual host trust; the gain is one run's win and the server's fixed 300 XP).
  **Suggested fix:** a `BOSS_HP` table in `src/net/protocol.js` (five numbers, checked against `BOSS_TYPES` by a test) and
  `maxHp = Math.round(BOSS_HP[kind] × run.hpMul)` on the server instead of the reported value.

- `questPanelMapTubes` (tests/browser-probes.mjs) fails when its plane is shot down before the probe drives it
  status: open
  **Found during:** 04-07, the first full `npm run test:browser` run on the final code (77 PASS, 1 FAIL:
  `{"quest":false,"tracker":false,"map":{"baked":true,…},"looks":true}`).
  **What:** the probe loads `?autostart` — a random map, a plane that can be hurt and that flies on by itself — switches Freaky
  mode on, simulates nine seconds and expects the quest panel. A quest begins only while the game is on (`updateQuests`:
  `!state.isGameOver`), eight simulated seconds after the switch. Reproduced outside the suite with the probe's own steps on fresh
  random maps: with the probe starting at once the quest showed in 14 of 14 loads (begun at step 479; the plane's HP was down to 70
  in two of them), with the plane left flying 15 s first in 12 of 12, with 30 s first in 10 of 12 — in the two others the plane had
  been shot down before the switch (HP −5, game over), and no quest began: the failing run's exact picture. In a full run the page
  waits its turn on a busy machine, so the plane has flown longer by the time the probe reaches it. Alone, on the same code, the
  probe passed 3 of 3; the rerun of the full suite is in 04-07's SUMMARY.
  **Why deferred:** not caused by 04-07 — no quest began, so no boss code ran, and nothing this plan changed is on that path
  (`spawnBoss`'s new options, `noEscape`, `dismissBoss`); `tests/browser-probes.mjs` is outside its file list. A pre-existing race
  between the probe and the map's guns.
  **Suggested fix:** give the probe `{ query: '?autostart&invulnerable' }`, as the boss probes beside it have (and a `seed=`).

- A page's first WebSocket is sometimes closed before its HELLO is handled; the page joins two seconds later
  status: open
  **Found during:** 04-08, looking for the cause of two failed `npm run test:mp-browser` runs (a copy of the suite that also writes the
  server's join / leave lines and each page's socket events to a file; run once on this plan's first tree and once on 7ac61f9,
  the commit before this plan, exported to a scratch folder).
  **What:** on both trees some pages open a socket that the server accepts (it takes a connection id: the ids of the joins that
  follow skip one) and that closes with no join line; `src/net/net.js` then retries after its 2 s and joins. Seen for 2 of 24
  sockets on 7ac61f9 (the boss section's guest, on both of its documents) and for 3 of 26 on this plan's tree (the PvP boss
  section's host and guest, the co-op boss section's guest). No server log line, no page error and no socket error goes with it.
  The page is delayed by 2–6 s and nothing else: the retry has always joined.
  **Cause: not established.** One thing was ruled out by measuring it: a page whose main thread was blocked for 6, 12 and 25 s
  after it had joined a co-op room kept its connection and its id (so a stalled page alone does not lose an established socket
  to the server's heartbeat).
  **Why deferred:** not caused by 04-08 (it is on the commit before it), and neither `net.js`'s connect path nor the server's
  connection handler is this plan's to change.
  **Suggested fix:** log the close code for a connection that never said HELLO (`ws.on('close', code => …)` in server.mjs), then
  look at whether the heartbeat's missed-pong rule can fire before HELLO (`helloGraceMs` is 30 s, the heartbeat 10 s).

- `coopBossWave` (tests/mp-browser.mjs) depended on how far the wing's bots got while the guest's page loaded
  status: resolved
  **Resolved in:** 04-08, Task 1's commit (the check's setup; its assertions are unchanged).
  **Found during:** 04-08, the first two full `npm run test:mp-browser` runs on Task 1's tree (72 PASS, 2 FAIL each; `coopBossWave` in both).
  **What:** the check assumed the run was still in wave 1 when the guest came in. The wing's bots clear the first two waves
  alone: with the server's lines written out, the guest was in 97 s after the host on 7ac61f9 and 81 s after it on this plan's
  tree, and wave 3 — a ground wave, which sweeping the enemies does not end — began 15 s later in both. A guest that takes 15 s
  longer finds a wave the check could not clear: `swept` false, the guest left on the bench, "SPECTATING … WAVE 6 / 6"
  (run 2's failure). The check now sweeps a ground wave's base too (the unit table's HP, as `coopPoolHud` does), holds the
  breather the moment it is seen and waits for both pilots to be in the room.
  **Not explained:** in run 1 the guest was not in the room at all when the check jumped to the boss wave (the boss came with
  the factor and the escort of one human) and came back under another id as a late joiner. No log exists of that run; the
  socket item above may be related.

- `coopObjectiveOnServer` (tests/mp-server.mjs) can read the client's inbox before the WAVE it wants has arrived
  status: open
  **Found during:** 04-08, the first `npm run test:mp` on the final tree (218 PASS, 1 FAIL; the rerun on the same tree: 313 PASS, 0 FAIL;
  five earlier runs of this plan passed).
  **What:** every value the check prints was right (`helped` 2, the base's counts, the wave held open). Of the two conditions it
  does not print, the likely one is `helpWave`: it is read from the client's inbox in the same turn the test sees the
  reinforcements in the server's sim, and the WAVE that carries `reinforce` is sent in that tick — the socket may not have
  delivered it yet. Nothing the check loads was changed between the passing and the failing run (Task 3 changes page modules
  and the browser suite only).
  **Why deferred:** a race in a check of 04-06, not caused by this plan.
  **Suggested fix:** `await until(() => waves(b1c).some(m => m.reinforce), 3000)` before `helpWave` is read.

- A page can lose its list of bots for a moment, and two browser checks read it once
  status: open
  **Found during:** 04-08, the first two full `npm run test:mp-browser` runs on Task 1's tree: `coopWaveHud` failed once (the banner read
  "WAVE 1 / 6 · 0 enemies left" with three enemies alive on the server; the roster chip showed a ping of 1322 ms) and `mpNemesis`
  failed once (six of the room's nine bots in the page's list, the nemesis not among them). Neither failed in the five full
  runs that followed, nor on 7ac61f9.
  **What:** `src/mp/bots.js` drops a bot it has not seen in a SNAP for 3 s (`STALE_MS`) and builds it again from the next SNAP. A page
  that does not get to its messages for that long — a long frame in the suite's software-rendered Chrome — has an empty or
  short list until it does, and both checks read the list a single time.
  **Why deferred:** `mpNemesis` is a TDM check of Phase 3 and `coopWaveHud` one of 04-05; nothing they load was changed by this
  plan except the page modules every multiplayer page loads, and those add no per-frame work.
  **Suggested fix:** let both checks wait for what they need (`until(…)` on the enemy count and on the nemesis tag) instead of
  reading once.
  **Seen again:** 04-10, the first full `npm run test:mp-browser` run on the final tree (83 PASS, 1 FAIL): `mpNemesis` with the same
  picture — six bots in the page's list (Golden Tomcat, Steel Hornet, Storm Viper; Black Maverick, Iron Falcon, Golden Baron), the nemesis
  Shadow Phantom not among them although COMMAND had said it was in the air. The rerun on the same tree: 84 PASS, 0 FAIL. The two earlier
  full runs of this plan (Task 1's and Task 2's trees) passed it. 04-10 changed `careerLink.js` (`startCareerLink`'s mode re-read, `commitCycle`)
  but not the nemesis code, and `bots.js` not at all.

- A page in a rotation room does not follow the room's switch yet
  status: resolved in 04-10 (net.js stores the step, modeState.js fans MODE out, ctf.js / waveHud.js / careerLink.js reset at each switch,
  index.js applies the step's rules on WELCOME and on MODE; browser checks rotationSwitchOnClient, rotationJoinDuringCtf, rotationSwitchCoopOnClient)
  **Found during:** 04-09, a throwaway page probe outside the repo (`?mp=rotation&room=probe&seed=4242&autostart&invulnerable`, a
  second pilot from Node, both switches driven).
  **What:** the server side of the rotation is in (04-09); the page side is plan 10's. Until then a page that opens a rotation
  room — the picker now lists "Rotation · lobby" and the Create-room form offers the mode with Max humans alone — joins, uploads
  its World Manifest (mode 'rotation', the keep-out map: `RULES.keepOut` has both flag sites) and stays online through every
  switch with no page error, but it plays every step as team deathmatch: it ignores MODE (its team and its peers' teams stay
  as WELCOME gave them, so in a co-op step half of the Wing is drawn as enemies), draws no flags and no arena wall in a
  capture-the-flag step — while the server downs a pilot past that wall and bases keep firing (`RULES.hostileFire` stays
  true) — and shows no wave banner in a co-op step. Recorded as an open entry in `.planning/WINDOWS.md`.
  **Why deferred:** plan 10 is the client half (`net.js` MODE / cur, `modeState.js`, the `MODES[net.mode]` sweep, the builder);
  04-09's files are the server, the protocol and their tests.
  **Suggested fix:** plan 10 as written.

- A rotation page would offer the retry vote after a lost co-op step, and the server holds none there
  status: resolved in 04-10 (`retryWave` returns 0 while `net.steps` is set; browser check rotationNoVoteBox)
  **Found during:** 04-09, Task 1 (deciding what a lost co-op step's results mean in a rotation room).
  **What:** in a rotation room the server holds no vote: when a co-op step's results end the room moves on to its next step
  (`voting(room)` is false for a rotation room, a VOTE is dropped, no tally is ever sent — mp-server `rotationJoinerTeam`
  asserts it). The page decides by itself whether to open the vote box: `src/mp/waveHud.js` `retryWave(m)` opens `#run-vote`
  under any run's end with `won === false` and `lostWave >= 2`, and the MATCH end of a rotation's co-op step carries exactly
  that. Once a page follows a rotation room's co-op step (plan 10: `startWaveHud` for the rotation row) it would show
  "Restart from wave 1 / Retry wave n" with buttons that do nothing. Recorded as an open entry in `.planning/WINDOWS.md`.
  **Why deferred:** `src/mp/waveHud.js` is not in 04-09's files, and no page reaches that state before plan 10.
  **Suggested fix:** in plan 10, no box in a rotation room: `retryWave` returns 0 while `net.steps` is set (or MODES[net.mode].rotation).
  If the owner wants the vote honoured instead (a retry majority keeps the room on its co-op step), that is one branch in
  `advanceMatch` — see 04-09's flagged assumption.

- A rotation room takes as many humans as its current step allows, which a later step's teams may not hold
  status: open
  **Found during:** 04-09, Task 1 (the join limits read the step in force, as every other rule does).
  **What:** `room.rules` is the current step's, so "room full" follows that step's max humans: the default rotation takes 10
  pilots during its TDM and capture-the-flag steps and 5 during its co-op step. Ten pilots who joined in TDM all fly the
  co-op step (a Wing of ten against waves sized for ten, no allied bots); and with a builder rotation whose team steps are
  smaller than its co-op step, pilots who joined during co-op are spread over teams that end up above their size (uneven
  teams, no bots on the fuller side). Nothing breaks — the director fills what is left, never below zero — and nobody is
  ever dropped at a switch. The room list's `max` is likewise the current step's.
  **Why deferred:** the plan gives each step its own rules and says nothing about one cap for the whole room; whether a rotation
  room should have a single human limit (the smallest step's? the largest?) is a product decision for the Phase 4 playtest.
  **Suggested fix:** if wanted: one `maxHumans` for the room — the smallest of its steps' — applied at join; or cap the builder
  so every step has the same Max humans.

- The vote box after a lost run: what was seen and not settled
  status: open
  **Found during:** 04-08, Task 1 (screenshots of a live co-op page at 900 × 600 and at 740 × 360 with touch).
  **What:** (1) the kill feed's toasts slide through the lower part of the screen above everything (`.kill-notif`, z-index 1000,
  no pointer events): "You went down — respawning" from the death that lost the run crosses the vote's buttons in its first
  seconds — they stay clickable, but are covered while it passes. (2) While the box shows, the gamepad is in menu mode: its
  one-shot buttons do nothing and Start does not open the pause menu (`game/session.js` `menuStart` acts only with no dialog on
  top); Esc on the keyboard still pauses, and the pause menu hides the box. (3) Tab moves the focus into the box instead of
  opening the scoreboard. (4) On the phone-sized page the box, two buttons at the bottom edge, covers the lower left of the
  GUN button.
  **Why deferred:** the plan asks for a `.menu-screen` dialog at the bottom centre below every real menu, and `session.js`,
  `notifications.js` and the touch layout are outside its files; whether any of this bothers a pilot in the twenty seconds of a
  lost run's results is the plan's human check.
  **Suggested fix:** if the toasts are in the way, hold `showNotification` back while `#run-vote` is in the page or lift the box
  above the toast lanes; if a pad pilot must reach the pause menu, let the box's back button open it.


- The arena a rotation page draws is the first one it meets
  status: resolved
  **Resolved by:** 08.1-05 (`f63f1a2`): `src/mp/ctf.js` builds an arena's flags only in that arena's world and takes them apart
  when the page no longer shows that world or the step in force names another arena (`takeArena`, on MODE and on WELCOME);
  `tests/bedroom-browser.mjs` `bedroomRotationRebuild` flies islands ctf → TDM → bedroom ctf → TDM and reads the poles' bases.
  **Found during:** 04-10, Task 1 (`src/mp/ctf.js` follows the steps).
  **What:** the flags' poles and the hologram wall are built once, from the arena object of the first capture-the-flag step the page
  sees (`net.arena`, from WELCOME or MODE), and put away and shown again at every later one; the two masts leave `obstacles` outside
  the step and come back with it. A rotation whose capture-the-flag steps played in different arenas would draw the first one's
  wall and poles in all of them. Only one arena exists (`ARENAS.islands`), and the keep-out map of a rotation page is generated once
  from the rotation row's arena anyway (04-09).
  **Why deferred:** nothing today sends a second arena; drawing a new one means disposing the built poles and wall and building again
  — a change that has no test to stand on until a second arena exists.
  **Suggested fix:** when an arena is added: in `ctf.js` `reset()`, compare `net.arena?.id` with the built one and dispose / rebuild on a difference.

- The rotation builder's feel by pad and touch, and the phone layout of its rules step, are not judged
  status: open
  **Found during:** 04-10, Task 3 (screenshots at 1100 × 700 and 740 × 360 with touch; the browser checks drive the pad by button presses and the mouse by a drag).
  **What:** the checks prove the controls (D-pad order through the blocks, ◀ ▶ ✕, the palette, Next, a number stepped by D-pad right, a
  grip dragged by the mouse, Esc), not how arranging feels; no touch drag was made on a phone. On a phone-sized screen the rules step
  is one fieldset per mode in a single column, so three modes need a scroll; the first step fits.
  **Why deferred:** the plan's own human check (D-34's "arranging blocks, not filling a form") — a design judgement.
  **Suggested fix:** whatever the human check says; if the rules step is too long on a phone, two fieldsets side by side below 740 px or collapsed `<details>`.

- The wire documents of SCORE and WELCOME do not name `cycle` / `cycleN` yet
  status: resolved in 04-11 (the v13 table in MULTIPLAYER.md §7 and the comments of `MSG.SCORE` and `MSG.WELCOME`, a comment-only edit of `src/net/protocol.js`)
  **Found during:** 04-10, Task 2.
  **What:** a rotation room's SCORE and WELCOME carry `cycle` (every human's row) and `cycleN` (the cycle's number), which the page's Cycle
  section reads; the comment of `MSG.SCORE` in `src/net/protocol.js` and MULTIPLAYER.md still describe `{ score, stats }`.
  **Why deferred:** `src/net/protocol.js` is not in 04-10's files; the docs are plan 11's.
  **Suggested fix:** plan 11 (MULTIPLAYER.md's SCORE / WELCOME tables and protocol.js's comment).

- README's mode list and room-creation text (handed over by 04-08 / 04-09) — nothing found to change
  status: resolved
  **Found during:** 04-11, Task 1 (the dispatch asked to log README instead of editing it, since it is not in the plan's files).
  **What:** README.md on this tree carries no multiplayer mode list, no room-creation text and no Pilot-tab stats list (its only multiplayer
  lines are the `?sp` note, the pad-driven room picker and the main-menu button). The mode list and the Create-room fields live in
  `MULTIPLAYER.md` and `docs/multiplayer/game-modes.md`, both brought up to date by 04-11.
  **Why deferred:** nothing to defer: no README line is out of date. Logged so the hand-over is closed.
  **Suggested fix:** none; if a mode list is ever added to README, point it at `docs/multiplayer/game-modes.md`.

- The hosting quick start still lists four modes
  status: open
  **Found during:** 04-11, Task 2 (a search of the other multiplayer docs for mode lists).
  **What:** `docs/multiplayer/server-hosting-quick-start.md` line 54 names the room picker's rooms as "team deathmatch, PvP, co-op, shared skies"
  and line 55 lists the modes `tdm`, `pvp`, `coop`, `skies` for `?mp=`; the picker now also offers capture the flag (`ctf`) and the rotation room
  (`rotation`). Line 36's sample dashboard row shows a `coop:war` room, which is still a valid name.
  **Why deferred:** the file is not in 04-11's `files_modified`, and nothing in it is wrong for the modes it names.
  **Suggested fix:** add `ctf` and `rotation` to those two lines and point at `game-modes.md`.
