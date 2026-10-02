# Test 1: shared skies, two tabs on one computer

**Goal:** fly two planes in one room on your own PC and confirm they see each other, then play a team deathmatch against the server's bots and check that the bots keep going when the first player leaves.
**Time:** about 20 minutes.
**Needs:** the `multiplayer` branch, Node.js 24 LTS (24 or newer; `node -v` shows `v24.…`), and Chrome or Edge.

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
| 1 | Roster | `RED 0 : BLUE 0 · first to 25`, then each team: players, plus bots such as `Viper Kite BOT ★★ · LV 1 · N HP · 0K/0D`. Bots have random callsigns, never the same as a player's. |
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

## 6. If something is wrong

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

## 7. Report back

Note for each checklist item: ✅, ❌ (what happened), or remarks such as "feels laggy", "hard to spot the other plane" or "the bots are too sharp". Those answers tune interpolation, name tags, spawns and bot fire before test stage 2 (two devices on your home network).
