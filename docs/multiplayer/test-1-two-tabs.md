# Test 1: shared skies, two tabs on one computer

**Goal:** fly two planes in one room on your own PC and confirm they see each other, then play a team deathmatch against the server's bots and check that the bots keep going when the first player leaves. Sections 6 to 8 add the three Phase 4 modes: capture the flag, the co-op wave run and the rotation room.
**Time:** about 20 minutes for sections 1 to 5; allow another 30 to 40 for sections 6 to 8 (a co-op run and a rotation loop take real time).
**Needs:** a copy of the repository (`master`), Node.js 24 LTS (24 or newer; `node -v` shows `v24.…`), and Chrome or Edge.

Part of the [multiplayer plan](../../MULTIPLAYER.md) (test stage 1).

## 1. Prepare (once)

In a terminal in the project folder:

```sh
git switch multiplayer
node -v        # v24 or newer
npm ci
```

`npm ci` installs `ws` (the WebSocket library) and the dev tools into `node_modules/`, which git ignores. npm warns about the `engines` field on an older Node.

Optional sanity check: `npm run test:mp` should end with `all passed`.

## 2. Start the server

```sh
npm run mp-server
```

You should see:

```text
VibePilot multiplayer server — http, port 8787, listening on 127.0.0.1 only
  game:     http://127.0.0.1:8787/
  health:   http://127.0.0.1:8787/health
  origins:  any (use --origins to restrict)
Stop with Ctrl+C.
```

Leave this terminal open. It logs every join (`+`), leave (`-`) and crash (`x`). Stop it with **Ctrl+C**.

> The multiplayer server serves the game itself. Don't use `npm run serve` or GitHub Pages for this test.

## 3. Open two players (shared skies)

Open two browser windows side by side. Separate windows work better than tabs, because a hidden tab is throttled by the browser and the other player's plane would stutter.

| Window | Address |
|---|---|
| Player 1 | `http://localhost:8787/?mp=skies&room=test&name=Alpha` |
| Player 2 | `http://localhost:8787/?mp=skies&room=test&name=Bravo` |

`?mp=skies` is the mode with no enemies, which is the easiest to check first. A plain `?mp` opens team deathmatch, which section 5 covers.

What happens:

1. Alpha loads the game and creates the room `test`. Alpha's map becomes the room's map.
2. Bravo loads, connects, and **reloads once** onto Alpha's map. The seed in the address bar changes; this is expected.
3. Both show the start menu. Press **Start** (or Enter) in each window.

The server terminal shows (each join line ends with the player's IP address):

```text
+ Alpha#1 → skies:test slot 0 (1) from …
+ Bravo#2 → skies:test slot 1 (2) from …
- Bravo#2 ← skies:test (1) …        ← Bravo reloading onto the room's map
+ Bravo#3 → skies:test slot 1 (2) from …
```

## 4. Checklist (shared skies)

Fly one window at a time; click into a window to control it.

| # | Check | Expected |
|---|---|---|
| 1 | Roster panel (right, under Targets) | `● SHARED SKIES · ROOM TEST · N MS`, then `Alpha (you)` and `Bravo` with coloured dots |
| 2 | Same map | Islands, hoops and tubes are identical in both windows |
| 3 | No enemies | No bases, tanks or fighters; no objective panel |
| 4 | Spawn | Both start side by side over the start point, facing the same way |
| 5 | See each other | Fly Alpha in front of Bravo: Bravo sees a red plane with an `Alpha` tag. Alpha sees Bravo in blue. |
| 6 | Smooth movement | The other plane moves smoothly, with no jumps or stutter while its window is visible |
| 7 | Minimap | The other player is a coloured triangle with their name |
| 8 | Crash and respawn | Fly Alpha into the water. Alpha gets an explosion and an orbit camera, and after about 3 s is back at its spawn with 100 HP. Bravo sees the explosion and the plane disappear, then reappear. No game over. |
| 9 | Leave | Close Bravo's window: Bravo disappears from Alpha's roster and sky within a few seconds |
| 10 | Rejoin | Open Bravo's address again: it joins onto the same map |
| 11 | Server restart | Ctrl+C the server, then `npm run mp-server` again. Both windows show `connecting… reconnecting (n)`, then rejoin by themselves (usually within 10 s) and are placed back at their spawn slots. |
| 12 | Single-player untouched | `http://localhost:8787/?sp` is the normal game with enemies and no roster |

Extra checks (optional):

- `http://localhost:8787/health` shows the room and player count.
- A third window with `name=Charlie` works the same way (up to 10 players).
- A different room (`room=other`) is a separate world.
- Game modes and their addresses: [game-modes.md](game-modes.md).

## 5. Team deathmatch against the server's bots

In team deathmatch the **server** flies the bots, not a player's browser. Both windows see the same bots, and the bots keep flying when the first player (the room's host) leaves. Close the shared-skies windows first, then open:

| Window | Address |
|---|---|
| Player 1 | `http://localhost:8787/?mp=tdm&room=bots&name=Alpha` |
| Player 2 | `http://localhost:8787/?mp=tdm&room=bots&name=Bravo` |

What happens:

1. Alpha creates the room `bots` and joins Red. Alpha's browser sends the room's map (terrain, enemy units, pickups) to the server once; the server needs it before its bots can fly. There is no log line for this unless it fails (`⚠ world upload …`).
2. The server fills both teams to five: Red gets four bots, Blue five.
3. Bravo joins Blue (after its one reload onto Alpha's map), and one Blue bot leaves to make room.

| # | Check | Expected |
|---|---|---|
| 1 | Roster | `RED 0 : BLUE 0 · first to 30`, then each team: players, plus bots such as `Viper Kite BOT ★★ · LV 1 · N HP · 0K/0D`. Bots have random callsigns, never the same as a player's. |
| 2 | Bot tiers | A team of five bots is 1 ace `★★★`, 2 average `★★` and 2 weak `★`. A player takes a weak bot's place first, so with Alpha on Red and Bravo on Blue each team has 1 `★★★`, 2 `★★` and 1 `★`. |
| 3 | Same bots in both windows | The same callsigns, in the same places. A bot's name tag is its name in white, a small grey **BOT** badge and gold stars. Hold **Tab** for the scoreboard: bot rows show `BOT ★★`. |
| 4 | Bots fly and fight | They fly to the big flag in the middle (⚑ on the minimap), patrol there, and attack enemy pilots, players or bots, once they see them. You see their tracers and missiles. Flares decoy their missiles. At most two bots chase one player at a time. |
| 5 | Shoot a bot down | Your kills go up by 1 and your team's score by 1. The bot comes back about 3 s later near its team's start (Red in the south, Blue in the north) at the same level. |
| 6 | A bot shoots you down | The roster shows you down, and the kill goes to that bot and its team. You respawn about 3 s later. |
| 7 | Bots work the enemy bases | When no enemy is close, bots strafe, bomb and napalm the enemy bases' ground units. A unit's HP label is the same in both windows. |
| 8 | **Host leaves** | Keep Bravo's window visible and **close the first tab** (Alpha). In Bravo's window the bots keep flying, shooting and respawning, and the score keeps counting. A Red bot takes Alpha's place at once. The server terminal shows `- Alpha#… ← tdm:bots (1) …`. |
| 9 | Empty room | Close Bravo too. The server keeps the room for 30 s (its `emptyRoomTtlMs` option), **paused**: the bots don't fly and nothing scores. |
| 10 | Rejoin in time | Open Bravo's address within 30 s: the terminal logs `↺ tdm:bots resumes (seed …, score a : b)`, and the match carries on with the same map, score and bots. |
| 11 | Room removed | Close every window and wait more than 30 s: the terminal logs `✕ tdm:bots closed (empty)`. The next player to open the address starts a fresh room: score `0 : 0`, bots at level 1. |

## 6. Capture the flag (?mp=ctf)

Two flags, one on each team's base. For the first checks use a room with one pilot a team, so the server adds **no bots** and nothing interferes (`ts=1` is read from the window that creates the room):

| Window | Address |
|---|---|
| Player 1 (Red) | `http://localhost:8787/?mp=ctf&room=flags&ts=1&name=Alpha` |
| Player 2 (Blue) | `http://localhost:8787/?mp=ctf&room=flags&ts=1&name=Bravo` |

The first match starts after a 15 s warmup (nothing scores). Red starts in the south, Blue in the north, 120 behind its own flag.

| # | Check | Expected |
|---|---|---|
| 1 | Both flags | Each window shows the two flags on their poles, one in the south, one in the north, 1300 apart, in Red's and Blue's colour with a white star, and a square marker for each on the minimap. The roster reads `RED 0 : BLUE 0 · first to 3` |
| 2 | No base near a flag, none fires | There is no enemy base within 400 of either flag, and the bases you can reach do not shoot at you. The map is **not** the one `?mp=tdm` builds from the same `seed=` (expected) |
| 3 | Pick up | Fly Alpha through Blue's flag: "⚑ You have the flag — bring it home"; the pole is bare, the small flag rides behind Alpha and ribbons in Blue's colour stream from Alpha's wing tips. Bravo sees "⚠ Alpha took our flag!" and the flag's marker moving on the minimap |
| 4 | Capture | Fly Alpha through Red's own flag while Red's flag is home: "★ CAPTURE +200", the roster reads `RED 1 : BLUE 0`, and Blue's flag is back on its pole |
| 5 | Cannot capture without your flag | Let Bravo take Red's flag, then fly Alpha with Blue's flag through Red's pole: nothing scores while Red's flag is away |
| 6 | Shot down carrying | Fly Alpha, carrying, into the sea. Alpha's flag **drops and comes down on a parachute** (a striped canopy, about 25 s). The flag belongs to Blue, so Bravo flying through it sends it home ("Blue flag returned"). To see a catch instead, let Alpha respawn (about 3 s) and fly through the falling flag: "⚑ You caught the flag — bring it home". Left alone, a flag on the ground stands under a beacon and goes home 30 s after landing |
| 7 | The wall | Fly Bravo towards the edge of the arena (x ±800, z ±1000). In the last 150 units the top of the screen reads `TURN BACK — n s`; past the red hologram wall `OUT OF BOUNDS` and the plane is destroyed at once |
| 8 | Stalemate artillery | Let Alpha carry Blue's flag and Bravo Red's flag at the same time and keep both alive. After about 60 s the line `ARTILLERY — bring the flag home · next burst in n s` appears and both carriers are shelled every 3 s, harder each time; one of them goes down within about 20 s and drops its flag |
| 9 | Bots play the flags | Close both windows, wait for the room to close (30 s) or use a new room name, and open `http://localhost:8787/?mp=ctf&room=bots&name=Alpha`: the bots take and carry flags, say so on the radio ("I have their flag — cover me!"), escort you when you carry, and attack or defend |

## 7. Co-op: the wave run (?mp=coop)

Use a short run so you reach the end: five waves.

| Window | Address |
|---|---|
| Player 1 (host) | `http://localhost:8787/?mp=coop&room=wave&wv=5&name=Alpha` |
| Player 2 | `http://localhost:8787/?mp=coop&room=wave&wv=5&name=Bravo` |

Both windows are on the Wing, with allied server bots beside them (add `&lw=1` for a lone-wolf room with no bots and an extra life).

| # | Check | Expected |
|---|---|---|
| 1 | The run starts | After the warmup the radio (COMMAND) says "Wave 1: …" and a banner reads `WAVE 1 / 5 · n enemies left` with `♥ n lives`. Allied bots fly beside you in formation; the enemies come from one side |
| 2 | A death costs a life | Let a bot shoot Alpha down: the pool in the banner drops by one and Alpha respawns after about 3 s. Both windows show the same pool |
| 3 | The breather | Clear the wave. The banner reads `WAVE 1 CLEARED · next wave in n s` (20 s) and medkits stand where the last enemy fell |
| 4 | READY and a medkit | Press **READY** (or Enter) in both windows: the next wave starts at once. Fly through a medkit while damaged: you are repaired in full, and the kit disappears for both windows |
| 5 | Wave 3's base | Wave 3 adds `DESTROY THE BASE · n / m left`; the base's units are ringed on the radar. While it stands, two more enemies arrive every 25 s. The wave ends when the base **and** the wing are down |
| 6 | Pool empty | If you lose every life, a downed pilot watches the nearest pilot (`SPECTATING …`) until the breather. Lose them all and the run is lost: the results say so |
| 7 | The boss wave | The last wave reads `FINAL WAVE — <name>`; both windows show the boss (the host's page flies it) and an escort of enemy pilots (`· n escorts`). Shooting the escort down does not end the wave; the boss does |
| 8 | The host leaves | During the boss wave close Alpha's window. In Bravo's window the boss is back within a few seconds **at the HP it had** (the same bar level), not full |
| 9 | The results | A won run shows a large grade S to D, waves, lives and time, your XP, and the wing. A lost run in wave 2 or later also shows `Run lost — what next?` with **Restart from wave 1** and **Retry wave n** (keys 1 and 2) and a tally; a retry needs more than half of the wing |
| 10 | The career | Open the start menu's **Pilot** tab: **Co-op runs** lists your best grade for 5 waves |

## 8. Rotation (?mp=rotation)

The default room loops TDM → capture the flag → co-op. First look at it from the picker, then play a short loop of your own.

| # | Check | Expected |
|---|---|---|
| 1 | The picker | Open `http://localhost:8787/?mp` and read the room list: `Rotation · lobby` is listed with `now: Team deathmatch · 1 of 3` |
| 2 | A short loop | Open both windows: `http://localhost:8787/?mp=rotation&room=loop&rot=tdm.3.2,ctf.1.2&name=Alpha` and the same with `name=Bravo`. TDM runs first to 3 kills or 2 minutes, then capture the flag to 1 capture or 2 minutes |
| 3 | The switch | When the TDM results end, "Next up: Capture the flag" appears and the flags and the arena wall are there; your **slot and your team stay the same** (your colour and your team's start). Reopen the picker (**Rooms**): the row now reads `now: Capture the flag · 2 of 2` |
| 4 | The Cycle tab | Hold **Tab**: under the scoreboard a **Cycle** section lists each pilot's kills, deaths, captures, waves and points so far, best first |
| 5 | The cycle winner | After the last step's results the panel changes for about 10 s to `CYCLE 1 COMPLETE` with the winner, `+500 XP` for them and the top of the table, then `Next cycle in n s`. The loop starts again with an empty table |
| 6 | A co-op step | Open a loop with co-op in it, for example `rot=tdm.3.2,coop.5` (a short co-op needs real play to finish, so go through it as in section 7), and check that in the co-op step both of you are on the Wing, the wave banner shows, and after it ends you are back on Red and Blue as before |
| 7 | The room expires, the lobby stays | Close both windows of the default room (`room=lobby`) and wait over 30 s: the server logs `✕ rotation:lobby closed (empty)`, yet the picker still lists `Rotation · lobby` at step 1. Open it again: a **fresh cycle** starts at step 1 (and possibly a new map) |

## 9. If something is wrong

| Symptom | Cause / fix |
|---|---|
| The page doesn't load | The server isn't running, or you opened port 8000. Use port **8787**. |
| Roster shows `✕ MULTIPLAYER: protocol …` | One window is using old cached files. Hard-refresh it (Ctrl+F5). |
| Roster stays `○ connecting…` | The server was stopped or restarted. Check its terminal. |
| The other plane stutters or freezes | Its window is hidden or minimised. Keep both windows visible. |
| Bravo keeps reloading | Only one reload is expected. If it repeats, send me the server log. |
| `⚠ Your map differs from the room's — reload the page` | This window built a different map from the room's. Reload it. The server terminal logs `⚠ terrain mismatch`. |
| No bots in team deathmatch | The room's map never reached the server. Look for `⚠ world upload …` in the server terminal and send it to me. |
| `EADDRINUSE` when starting the server | Something already uses port 8787. Close the other server, or pick another port with `npm run mp-server -- --port 8788` and use it in the addresses. |
| Your plane jumps back | The server rejected impossible movement (`CORRECT`). This should not happen in normal flight; report it with what you were doing. |
| A capture-the-flag or rotation map differs from the TDM map of the same `seed=` | Expected: those rooms keep every base 400 away from the flag sites. Use the same mode on both windows. |
| Capture the flag or co-op shows no flags, no wave banner or the old behaviour | One window is on old cached files (protocol 12). Hard-refresh it; the server turns away a client with another protocol. |
| The warmup of a new capture-the-flag, co-op or rotation room does not count down | The room waits for the first window's map to reach the server (the World Manifest). Keep that window open and visible; the countdown starts when it arrives. |

## 10. Report back

Note for each checklist item: ✅, ❌ (what happened), or remarks such as "feels laggy", "hard to spot the other plane" or "the bots are too sharp". Those answers tune interpolation, name tags, spawns and bot fire before test stage 2 (two devices on your home network).
