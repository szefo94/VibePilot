# VibePilot Multiplayer

Multiplayer development happens on the **`multiplayer`** branch. This file is the plan and reference. The step-by-step guides are:

- [Game modes](docs/multiplayer/game-modes.md): what each mode does and the address that opens it
- [Server hosting quick start](docs/multiplayer/server-hosting-quick-start.md): run the server on any port, locally, on your LAN or on the internet
- [Test 1: two tabs on one computer](docs/multiplayer/test-1-two-tabs.md)
- [Server setup on a Raspberry Pi 5](docs/multiplayer/server-setup-raspberry-pi.md)

## Contents

1. [Goals](#1-goals)
2. [Branches](#2-branches)
3. [Architecture](#3-architecture)
4. [Where the state lives](#4-where-the-state-lives)
5. [Development plan](#5-development-plan)
6. [Test stages](#6-test-stages)
7. [Reference: protocol, files, commands](#7-reference)
8. [Log](#8-log)

## 1. Goals

| Mode | What players share | Status |
|---|---|---|
| **Team deathmatch** | Red against Blue, five a side; **the server's own bots** fill the empty places and keep fighting when the host leaves. No friendly fire; a server-kept score and kills/deaths. A flag in the middle where the bots gather. (`?mp=tdm`) | **Default: working** |
| **PvP** | Shared enemy bases and mission, **and** every weapon hits every other player; 0 HP → respawn nearby. Ace Hunt aces hunt everyone. (`?mp=pvp`) | Working |
| **Co-op** | The same shared war and aces, no damage between players (`?mp=coop`) | Working |
| **Shared skies** | One map; everyone sees everyone's plane. No enemies. (`?mp=skies`) | Done |

Principles:

- **Single-player stays static on GitHub Pages** (`master`). Multiplayer never ships there.
- **Multiplayer reuses the whole game** (flight, weapons, map, HUD) and only swaps the rules.
- **The server owns the session state.** Clients only fly their own plane and report it.

## 2. Branches

```text
master        single-player: GitHub Pages serves it
  │  merge master → multiplayer (one direction only)
  ▼
multiplayer   master + src/mp/, src/net/, server/, docs/multiplayer/
```

**Rules**

1. Game features and fixes that both versions need go to **`master`** first, then get merged into `multiplayer`.
2. **Never merge `multiplayer` into `master`.**
3. Keep multiplayer code in its own folders. It changes shared files as little as possible:

   | Shared file | Change on `multiplayer` |
   |---|---|
   | `src/main.js` | One line: `import './mp/index.js'` |
   | `package.json` / lock | Adds the `ws` dependency and the multiplayer scripts |
   | `eslint.config.js` | Lints `server/` |

4. If multiplayer needs a new hook point in the game, add it to `master` as a neutral seam (see §3), then merge.
5. `src/sim/`, `src/entities/`, `src/world/` and `src/combat/` change on `master` only. The server imports `src/sim/` as-is, so a change there must keep single-player's golden ace trace (`npm run test:browser`, `aceTrace`) exact.

**Day to day**

```sh
git switch master          # single-player work, as before
git switch multiplayer     # multiplayer work
git merge master           # bring single-player changes in (conflicts: only the lines above)
```

**Seams on `master`.** These are neutral hook points; single-player behaves exactly as before.

| Seam | File | Used by multiplayer for |
|---|---|---|
| `RULES` + `setRules()` | `src/game/rules.js` | Turning interceptors and roaming fighters off, Ace Hunt on the host only, respawn on |
| `onHook()` / `runHooks()` | `src/game/hooks.js` | `frame`, `playerDown`, `radarBlips`, `notification`, `worldReady`, `unitHit` (with the shooter), `playerFired`, `rivalDown`, `aceLevelUp`, `aceDropped`, `aceImpact` |
| `playerDown()` / `respawnPlayer()` | `src/game/respawn.js` | Showing a wreck instead of game over; respawning where the server says |
| Proxy air units (`au.proxy`: `damage`, `ram`) | `src/combat/hits.js`, `combat/collision.js` | Other players and the host's bots as targets: hits and rams are handed to their owner (in tdm the server: `BOT_HIT ram` for a bot, `HIT ram` for a player) |
| `beginHits(weapon, { remote, shooter })` | `src/combat/hits.js` | Applying synced damage quietly; damage by a bot (the bot is paid, not the player) |
| `setRivalTargets(targets, onRemoteHit, traffic)`, `spawnAce({ … })`, `rewardAce()`, `rivalList()` | `src/entities/rival.js` | The host's Ace Hunt aces in pvp and coop: hunting other players, farming |
| The shared sim: `createAce` / `stepAce` / `rewardAce` behind a `world` adapter, the ace missile, `heightAt`, `mulberry32`, the enemy-bullet aim and unit-damage rules | `src/sim/ace.js`, `aceMissile.js`, `heightField.js`, `rng.js`, `combatRules.js` | The server's TDM bots fly with exactly the single-player ace brain (no DOM, no scene: only `config.js` and Three's math classes, so plain Node runs it) |
| `notifications.quietly()`, `showNotification(…, { local })` | `src/ui/notifications.js` | Sharing gameplay notifications; keeping device messages local |

## 3. Architecture

```text
 Browser (game + src/mp/)                    Server (server/server.mjs, Node + ws)
 ─────────────────────────                   ──────────────────────────────────────
 flies own plane locally ──STATE 20 Hz──────▶ validates each report (speed, bounds)
                                              keeps: room, seed, roster, slots, alive,
                                                     accepted pose of every plane
 draws other planes     ◀──SNAP 20 Hz─────── one snapshot of the whole room per tick
   (100 ms behind, interpolated)
 crash → wreck ──────────DOWN──────────────▶ marks dead, after 3 s:
 respawn at slot ◀───────SPAWN────────────── puts you back at your slot
 teleported back ◀───────CORRECT─────────── after 3 impossible reports in a row

 team deathmatch (protocol v12), server-run bots:
 first client's map ─────POST /world───────▶ World Manifest: room terrain, unit table, pickups
 draws the bots     ◀──SNAP bots/m/sh/fx──── RoomSim: 60 Hz fixed steps inside each 20 Hz tick
 hits a bot ─────────────BOT_HIT {p}───────▶ checks it; BOT_DOWN, kill credit, team score
 hit by a bot       ◀──────BOT_FIRE───────── (to the victim only)
 hits a base unit ───────UNIT_HIT──────────▶ unit table decides; { hp } to everyone
```

**The server decides:**
- The room and its map seed. The first player's seed becomes the room's; anyone joining with a different map reloads onto it.
- The roster, and a spawn slot for each player (a line abreast over the single-player start).
- Who is alive, and when they respawn.
- The clock: snapshots carry server time.
- The accepted position of every plane.

**The client decides:**
- Its own flight, for zero control lag.
- The server checks every report. A physically impossible report (a teleport, or leaving the map) is dropped, and after three in a row the server sends the client back to its last accepted position (`CORRECT`).

**One server does everything.** The multiplayer server serves the game files and handles WebSocket on **one port**. Players open `https://your-server/?mp`, so there are no cross-origin problems and nothing to configure in the client. It serves only public files (`index.html`, `style.css`, `three.module.min.js`, `src/**`), never `.git`, `server/` or `node_modules`.

**Or the client from GitHub Pages.** The same client also runs from a static host on another origin and under a sub-path — the Pages site `https://szefo94.github.io/VibePilot/` — so single-player and multiplayer share one site and one save. The pieces:

- **Which server** — decided in one place, `resolveServer()` in `src/net/servers.js`, in this order:
  1. an explicit `?mp=wss://host/` (with `&mode=<mode>`) always wins;
  2. a page on `*.github.io` uses `PUBLIC_SERVER` for a bare `?mp` or `?mp=<mode>`. `PUBLIC_SERVER` is committed **empty** until the owner opts in to naming the tunnel hostname in the client; while it is empty such a page shows "✕ Multiplayer: No multiplayer server for this page — open your server's link" and connects nowhere;
  3. any other page uses the server that served it (`ws://` or `wss://` to the page's own host).
  An empty `?mp=` behaves like a bare `?mp`.
- **Links** (placeholders: use your own tunnel hostname):
  - `https://szefo94.github.io/VibePilot/?mp=wss://mp.<your-domain>/` — the room picker for that server; `&mode=tdm&room=lobby` joins straight away.
  - `https://mp.<your-domain>/` — the server's own address. With `--client-url https://szefo94.github.io/VibePilot/` it serves no game files and redirects `/` there with `mp=wss://mp.<your-domain>/` filled in (D-09), keeping the rest of the query.
  - `https://szefo94.github.io/VibePilot/?mp` — a bare `?mp` on Pages: works only once `PUBLIC_SERVER` is set.
- **Room picker** — shown whenever a room isn't given, for any server. It reads `<server>/rooms` (the WebSocket server's HTTP origin, `httpOrigin()` in `src/net/net.js`; the server answers with `Access-Control-Allow-Origin: *`), and the World Manifest is posted to `<server>/world` the same way. Its room links keep the page's path (`/VibePilot/…`) and, when the server came from the link, keep `mp=wss://…` with `mode=<mode>`; its **Single-player** button stays on the same path (`?sp`).
- **Origins** — the server must admit the Pages origin: `--origins https://szefo94.github.io`.
- **Single-player loads no multiplayer code.** `src/main.js` imports `./mp/index.js` with a top-level `await import()` only when the URL has `?mp`. Without it, no file under `src/mp/` or `src/net/` is even requested (the `spNoMp` browser probe checks this); with it, `src/mp/index.js` runs before `main.js`'s body exactly as a static import would.

**Multiplayer rules:**

| Setting | Value |
|---|---|
| `enemies`, `mission` | On in tdm, pvp and coop (shared, see `src/mp/coop.js`); off in shared skies |
| `ace` | Ace Hunt on the host only, in pvp and coop; tdm has the server's team bots instead |
| `interceptors`, `roamingFighters` | Off (they spawn at random, so they can't be shared yet) |
| `respawn` | On: a crash leaves a wreck with an orbit camera, and you respawn 3 s later near your start with full HP and spawn protection |
| Collisions between players | tdm: flying into an enemy player sends a ram claim (`HIT { target, ram: true }`); the server checks it and downs both, each credited with the other's kill (BOT-10). Elsewhere, and for a refused claim, it is the rammer's own crash. Planes pass through teammates |

**Remote planes** (`src/mp/remotePlanes.js`):
- Each other player is drawn as the player airframe in their slot colour, with a name tag that stays the same size on screen.
- They also appear on the minimap with their name, and in the roster panel under Targets.
- Planes are drawn 100 ms behind server time, blending between two snapshots (position lerp, rotation slerp).
- If snapshots are late, a plane keeps moving along its last velocity for up to 250 ms, then holds. It is hidden after 3 s without data.

### Server-run bots (team deathmatch, protocol v12)

In `tdm` (`MODES.tdm.serverBots`) the server flies and fights the bots. In `pvp` and `coop` the host's browser still runs the Ace Hunt aces (`src/mp/bots.js`); they move to the server in a later phase.

**One brain for both games.** The ace brain lives in `src/sim/` (`ace.js`, `aceMissile.js`) behind an injected `world` adapter. Single-player's `src/entities/rival.js` is a thin adapter around it, and the server's `server/sim/roomSim.mjs` is another. The same code flies a single-player ace and a server bot, and a golden same-seed trace (`aceTrace` in `npm run test:browser`) proves single-player's aces are unchanged.

**The World Manifest.** The server has no map of its own. The first client in a room builds a manifest after `worldReady` (`src/mp/worldManifest.js`): the terrain height fields (Int16 decimetres), the enemy unit table and the pickup points.

1. Every client reports `manifestHash()` of its own world (`WORLD_HASH`; FNV-1a over a canonical string, `src/net/hash.js`).
2. While the room has no manifest, the server sends one client a single-use token (`WORLD_NEED`). That client uploads the manifest with `POST /world` (too big for one WebSocket message).
3. `server/world.mjs` validates it field by field, checks the room's seed and mode, and stores it as the room's world: `heightAt(x, z)` within 0.05 of the client, the units and the pickups. A failed upload uses the token up, and the next tick asks again.
4. Later clients get `WORLD_OK`, or `WORLD_BAD` plus a "your map differs" notification. The server logs and counts mismatches.
   When a strict majority of the room reports another map, or the uploader has left and nobody left has its map, the server drops the manifest and asks a client with the most reported map to upload again (the bots pause until it arrives).

**`server/sim/`**

| File | What it does |
|---|---|
| `roomSim.mjs` | `createRoomSim`: the room's bots, the server world adapter around `stepAce`, the fixed-step clock, the human pose ring, player-hit validation (`playerHit`), kill credit and XP, server bombs and napalm, `snapshot()` / `roster()` / `takeShots()` / `takeFx()` |
| `botDirector.mjs` | `createBotDirector`: team slots (`BOT_SLOTS` = 1 ace / 2 average / 2 weak), random callsigns from the shared pool (`src/net/callsigns.js`), spawn points clear of aircraft and terrain, 3 s respawns that keep the level, a fresh match back to level 1 |
| `combat.mjs` | `createCombat`: bot bullets and missiles, the target-favouring hit window, the last-hit record, the tracer queue, and ghosts of players' missiles locked on a bot |
| `airframe.mjs` | The ace airframe as five boxes, for bot-vs-bot mid-air collisions |

**Timing.** The room still ticks at 20 Hz. Inside each tick, `sim.advance(performance.now())` runs exact 60 Hz fixed steps (`STEP_MS` = 1000 / 60, `dt = 1`, the single-player frame), on average three per tick and at most `MAX_CATCHUP` = 6 owed. Then the tick puts `sim.snapshot()` into the one SNAP. The sim doesn't step before the manifest is in or while the room has no players, and it doesn't burst to catch up when a player arrives.

**What the bots do.** Each team is filled to five: one ace (`hard`, ★★★), two average (`medium`, ★★) and two weak (`easy`, ★). The weakest bot leaves first when a player joins, and a bot comes back when a player leaves. Bots fly at normal difficulty, at most `MAX_CHASERS` = 2 chase one human, and a downed bot respawns 3 s later near its team's start with its level kept. Bots fire real server bullets with the single-player aim, launch missiles that home on the server, drop bombs and napalm on enemy-base ground units, pop flares and break away from players' missiles.

**Fairness (bot fire on players).** A bot's bullet hits a player only when its swept path is within `PLAYER_HIT_R` = 5.3 of where that player reported being at that step **and** `BOT_HIT_WINDOW_MS` = 100 ms earlier, so lag favours the target. Spawn grace and burning flares stop bullets. Bot missiles are decoyed by the player's flares on the server, within a flare budget. When a player goes down, the server's own last-hit record (≤ 10 s, for that life only) decides who scores, not the client. A player whose newest report is older than `POSE_EXTRAPOLATE_MS` can't be hit, so its own damage claims on bots are refused until it reports again.

**Scoring (team deathmatch, BOT-10).** Every death in a match counts for someone; the server decides each one (`scoreDeath` in `server/server.mjs`):

- An enemy kill (a player's or a bot's shot, a bot's missile): the killer's team +1, a kill for the killer and a death for the victim. Bot-vs-bot kills score too.
- A collision between enemy planes (a player rams a bot, two bots collide mid-air, a player rams a player): both go down, each team +1, each pilot one kill (the other plane) and one death. The kill feed marks it with 💥 (`COLLISION_MARK`, `DOWN` / `BOT_DOWN` `col`). Players get their usual kill XP; a bot is paid its kill XP (`PVP_KILL_XP` for a player, `BOT_XP` × level for a bot) when it respawns, since it is down too.
- A death with no enemy credit (a crash into terrain, the ground or the water, a mid-air with a teammate bot, enemy-base fire, a `DOWN` with no server record): the victim's other team +1 and a death for the victim, no kill. A teammate mid-air between two bots gives the other team +2.
- Collision points go through the same score limit as any kill. The rammed plane's death is scored first, so a ram can end a match; once it has ended, the rammer's death does not score (nothing scores outside a live match).
- A player's ram on another player is a claim the server checks: a teams mode, an enemy, both alive, neither in spawn grace, their accepted positions within `RAM_RANGE` (40). Limitation: when lag puts the two accepted positions further apart than that, the collision scores as two crashes (each team still +1 if both browsers detect it, but no kills). A refused claim is the rammer's own crash. A client's own `DOWN` can never claim a collision.
- Planes pass through teammates (players have no proxy for a teammate, so only bots can collide with their own team).

**What browsers do.** In `tdm` a browser only draws the bots: the roster comes from `WELCOME.bots` / `BOT_ROSTER`, and poses, bullets (`sh`), missiles (`m`) and drops (`fx`) come from SNAP, drawn at `serverNow() − 100` like other players. A player's hit on a bot goes to the server as `BOT_HIT` with the claimed hit point `p`. A missile locked on a bot carries `tb` so the bot can react. Every bot shows a grey **BOT** badge and its tier stars on its name tag, the Tab scoreboard and the roster.

**The nemesis returns (PROF-05, D-13).** Each pilot's `HELLO` carries `nem`, the career's nemesis callsign (the bot or ace that shot them down most). The server keeps it only when it is one of the 400 pool callsigns or the 7 single-player ace callsigns (`cleanNemesis` in `src/net/callsigns.js`: case-insensitive after NFC normalisation, stored in the canonical spelling such as `Żmij`); anything else is dropped, and a name a human in the room flies under is never used. The **enemy** team's ace (slot 0, ★★★) takes the first free wanted name when the director creates it, or at the next warmup (`director.restart(wanted)` renames it before it starts over, `sim.renameBot`) — never mid-match, because the room's stats are keyed by `b:<name>`. Without `nem` the bots' names are drawn exactly as before.

**The nemesis on the client (PROF-05, D-13, D-14; `src/mp/careerLink.js`).** The tally, the callout, the skull and the bonus are bots only — another player is never a nemesis:

- **Tally:** a `DOWN` for this pilot with `by: null` and `bot: <name>` (and no `col`: a collision is not a shoot-down) adds that bot's name to the career's nemesis tally (`handleCareerDown` → `tallyDowned`). A `DOWN` whose killer is a player (`by: <id>`) adds nothing. The name that downed the pilot most often is the nemesis (`nemesis()`), and the next `HELLO.nem` carries it.
- **Callout:** when the nemesis flies for the other side (in `WELCOME.bots` or a `BOT_ROSTER`), the radio says "Your nemesis <callsign> is in the air!" (COMMAND, as in single-player) once per match: a fresh warmup, or a match going live straight after the results, allows the next one (`checkNemesisRoster`).
- **Skull:** that bot's name tag gets a red ☠ before its name (`bots.js` `refreshNemesisTags`, re-checked at every roster change and callout check; the tag is redrawn when the flag changes).
- **Bonus:** a `BOT_DOWN` with `by` = this pilot and `name` = the nemesis (not a ram, not `gone`) adds `NEMESIS_BONUS_XP × MP_BONUS` = 375 career XP and a feed line "☠ Nemesis <callsign> down +375 career XP" (`handleNemesisDown`).

So the full loop is: shot down by the same bot → `HELLO.nem` → the server names the enemy ace after it at creation or the next warmup → callout, skull, bonus.

**Pilot identity (PROF-04, D-04, D-07).** Every `HELLO` carries `pilot: { rank, paint, decal, title, trail }` from the career (`careerPilot()`). The server keeps only a cleaned copy (`cleanPilot` in `src/career/catalog.js`: rank clamped to 1..20, each cosmetic a catalog id unlocked at that rank, anything else — unknown ids, locked ids, free text, other fields — the default) and relays it as `JOIN.pilot` and `WELCOME.players[].pilot`; the client cleans it once more into `peer.pilot`. No client text reaches other players through cosmetics: titles and decals are ids, drawn from the catalog. Rank is cosmetic; a client claiming rank 20 only unlocks the looks rank 20 allows.

- **Remote planes** (`src/mp/remotePlanes.js`): the airframe in the pilot's paint with its decal (`buildPaintedPlane` from `src/player/paint.js`, shared geometries per paint), a strong band in the team colour on the wing tips and fin (TDM; the slot colour in the other modes) so teams stay readable, and the pilot's trail colour as two light point ribbons from the wing tips (70 points a side, fed at 60 Hz while the plane is shown, no allocation per frame). Remote views are built only after `worldReady`: every three.js object draws `Math.random` for its uuid, which before the world exists is the seeded map stream, so a paint built early would move the map and break the World Manifest hash.
- **Name tags:** a player's tag shows the rank insignia before the name and the title (catalog text) in small italics under it; a bot's keeps its BOT badge and stars, plus the nemesis skull.
- **Insignia everywhere a player is named:** the roster chip, the Tab scoreboard, the results rows and the results rank line (yours from the career, others' from `peer.pilot`; bots have none).
- **A Hangar change while connected** (`cosmeticsChanged`) rejoins the room — a reload with `autostart` and the same name, as the **Callsign** button does — so the new `HELLO.pilot` reaches everyone. Late joiners get every pilot's look from `WELCOME.players`.

**Empty rooms.** When the last player leaves, a room is kept for `emptyRoomTtlMs` (default 30 s), paused: its bots don't fly, nothing scores and the match clock stops. A rejoin resumes it with the same seed, score, bots and match phase (the clock carries on where it stopped); after the TTL the room is deleted.

### Match lifecycle (team deathmatch, PvP)

Matches run back to back with nobody pressing anything. The server owns the clock: `advanceMatch` in the 20 Hz tick adds the time since the last tick (at most 1 s) to the room's phase clock, and only while the room has humans. There are no timers per match. Defaults (`MATCH` in `src/net/protocol.js`; the server's `match` option overrides any of them, and a room's own rules override the score and time limits through `limits(room)`, see Room rules below):

| Phase | Default | What happens |
|---|---|---|
| `warmup` | 15 s (`warmupMs`) | Free flight, bots active, **nothing scores**. Entering it resets the score and kills/deaths, restarts every server bot (level 1 near its team's start, `director.restart()`) and puts every player back at its team's start (`SPAWN`). |
| `live` | first to 30 (`scoreLimit`) or 8 min (`timeLimitMs`, 0 = none) | Scores and kills/deaths reset again, then everything scores. TDM: a team's score reaching the limit (exactly the limit counts) ends it; when the time runs out the leader wins, a tie goes to sudden death. PvP: a pilot reaching the limit ends it; when the time runs out the human pilot with the most kills wins, a tie or no kills is a draw. |
| `sudden` | up to 2 min (`suddenDeathMs`) | TDM only: the next score wins; still tied when it runs out: a **draw** (`winner: null`). With `suddenDeathMs` 0 a tie at the time limit is a draw at once. |
| `end` | 20 s (`resultsMs`) | The results screen; **nothing scores**. Then the next warmup. |

Every scoring path asks `scoring(room)` first (`scoreDeath`, the pvp/coop host's `BOT_DOWN`), and every phase change tells the room's sim whether kills count (`sim.setScoring`), so bots earn no XP in the warmup or the results. In TDM the in-match level boost is capped at level 3 (`MODES.tdm.levelCap`, for bots and players). Co-op and Shared skies have no match lifecycle: free flight, every death counts as it happens.

Clients show the phase in a small banner at the top (`#match-hud`: the warmup countdown, "first to N · m:ss left", "SUDDEN DEATH — next kill wins") and the results screen (`#match-end`: the winner or DRAW, why it ended, the score, the pilot's own itemised XP and rank line, then every human pilot present — insignia, K/D, XP total and medal chips, also a pilot with only objective XP and no kills — then the best pilots by kills (top 5, bots included, K/D only: kills, then fewer deaths, then the name), and a countdown to the next match). A full room switches to a wider, centred panel with the pilots in two columns, so it fits a phone in landscape too. A player who joins mid-match gets the current phase in `WELCOME.match`.

### Room rules and the server's maximum (MATCH-07/08)

Every room has its own rules, `room.rules = { scoreLimit, timeLimitMs, teamSize, maxHumans }`, and every limit check reads them: the lifecycle (`limits(room)`), the join checks and the bot fill.

- **Who sets them:** only the pilot whose `HELLO` **creates a new, non-default room**. The room picker's **Create-room dialog** (`src/mp/rooms.js`) has the room name, the mode, a score limit (1–200, default 30), a time limit (No limit, 3, 5, 8, 10, 15, 20 or 30 min, default 8), pilots per team (TDM only: humans + bot fill) and max humans. TDM shows all four rule fields, PvP score, time and max humans, Co-op and Shared skies max humans only. The fields clamp to the server's caps (from `/rooms`) as they change and on submit, and a hint shows "Server maximum: 5 a side · 10 humans".
- **On the wire:** the new room's link carries `sl`, `tl` (minutes, 0 = none), `ts` and `mh`; `src/net/net.js` sends them as `HELLO.rules`. The server reads them only when that `HELLO` creates the room. The default `lobby` rooms and every later joiner's `HELLO` never change a room's rules (a reload of the creator's link onto a room that still exists changes nothing either).
- **Clamps** (`cleanRules` in `src/net/protocol.js`): every value is `Math.round`-ed, then clamped; a missing or non-numeric one takes the default. Score limit 1..200 (0 → 1, 201 → 200); time limit 0 = none or 1..30 min (31 → 30); pilots per team 1..`caps.teamSize` (other modes keep `caps.teamSize`); max humans 1..min(`caps.humans`, 2 × pilots per team) in TDM, 1..`caps.humans` elsewhere. Without rules a room gets the defaults: 30 kills, 8 min, `caps.teamSize` a side, the most humans allowed.
- **The server's maximum:** one constant, `ROOM_CAPS = { teamSize: 5, humans: 10 }` in `src/net/protocol.js` (D-11's interim 5 v 5 / 10 humans). `startMpServer({ roomCaps })` overrides it (humans never past `LIMITS.maxPlayers`), and `GET /rooms` publishes it as `caps`, so the dialog clamps to the server it creates on; before its first `/rooms` answer the dialog falls back to `ROOM_CAPS` itself. Phase 2's 02-08 replaces this one constant with the value measured on the Pi (at mid consumption, 02-CONTEXT D-10).
- **Joins and bots:** a join is refused `'both teams full'` in TDM when both teams hold `teamSize` humans, otherwise `'room full'` when the room holds `maxHumans` (one fewer is accepted). The team pick stays "smaller team, Red on a tie" and never puts a pilot on a full team. Server bots fill each team to `teamSize` minus its humans. The bench-only `bts` (`--bench-team-size`) still resizes a bench room's teams on top.
- **Shown to joiners:** each `/rooms` row carries `rules: { sl, tl, ts, mh }` and `max` = the room's max humans; the picker shows "30 kills · 8 min · 5 v 5" (TDM), "8 min · 30 kills" (PvP) and "n / max players". `WELCOME.rules` has the room's rules. The server logs a creator's rules once (`⚙ tdm:<room> rules 30 kills · 8 min · 5 v 5 · 10 humans`).

## 4. Where the state lives

**The server keeps everything in memory.** There is no database and nothing is written to disk while it runs. A restart (or a crash) starts every room from scratch: players reconnect by themselves and get a new room, and the score, kills/deaths and destroyed enemy units are reset.

| What | Where | Lost on a server restart? |
|---|---|---|
| Rooms: mode, name, map seed, host, players | `rooms` map in `server/server.mjs` | Yes; a room is also deleted `emptyRoomTtlMs` (30 s) after its last player leaves |
| Each player: name, slot, team, alive, accepted position, HP | The player's entry in its room (`room.players`) | Yes |
| The room's terrain, enemy unit table and pickup points (World Manifest) | `room.world` (`server/world.mjs`), uploaded by the first client | Yes (the next first client uploads it again) |
| HP of the enemy-base units listed in the manifest | The server's unit table in `room.world`: it decides every hit, a player's or a bot's | Yes |
| Damage done to units the manifest doesn't list (quest spawns), and damage before the manifest arrived | `room.units` (the pre-manifest part moves into the unit table on upload) | Yes |
| Team score and kills/deaths of every player and bot | `room.score`, `room.stats` | Yes |
| TDM bots: position, HP, tier, level, XP, their bullets, missiles and bombs | **The server**: `room.sim` and `room.director` (`server/sim/`). They keep flying when the host leaves | Yes |
| Who last hit each player (kill credit for bots) | The server's last-hit record (`combat.lastHitBy`, 10 s) | Yes |
| Ace Hunt aces in pvp and coop | The **host's browser** (`src/mp/bots.js`, `src/entities/rival.js`), until they move to the server in a later phase | Yes, and also when the host leaves |
| Location lookups for the log | A cache in `server/geo.mjs` | Yes (looked up again) |
| TLS certificate (self-signed, `--tls`) | `~/.vibepilot/certs/` on the server computer (on Windows `C:\Users\<you>\.vibepilot\certs`) | **No**, it is reused |
| Server log (joins and leaves with IP and location) | Only the server's terminal window; redirect it to keep it, e.g. `npm run mp-server -- … > mp.log` | Yes, unless redirected |

**Each player's browser** keeps its own things in `localStorage` for the address it opened: the callsign (`vibepilot_mp_name`), settings such as difficulty and touch wheels (`vibepilot_settings`) and the best score (`vibepilot_hs`). Their level, XP and HP in a multiplayer session live only in that open page: reloading starts a new pilot.

## 5. Development plan

**Phase 0: foundation ✅**
- [x] Protocol shared by browser and Node; server with rooms, heartbeat, flood/size/room limits and `/health`.
- [x] `ws` dependency and the `npm run mp-server` / `npm run test:mp` scripts.
- [x] Seams on `master`; the `multiplayer` branch.

**Phase 1: shared skies ✅**
- [x] The server owns the state: snapshots, spawn slots, validation with `CORRECT`, down/respawn, and serving the game.
- [x] Client: joins onto the room's map, remote planes with interpolation, roster panel, minimap blips, respawn instead of game over.
- [x] Configurable port and host; HTTPS (`--tls`, `--public`, own certificates); callsigns; the bare address opens multiplayer (`?sp` = single-player).
- [x] Tested over the internet (router port 443 → 8443, phone and PC).
- [x] Room picker (`src/mp/rooms.js`, `GET /rooms`): one default room per mode plus every open room, players and bots counted; new rooms by name; **Rooms** in the menus.
- [x] Create-room dialog with room rules (score limit, time limit or none, pilots per team, max humans) within the server's `ROOM_CAPS`, shown in the list (Phase 3, MATCH-07/08).
- [x] Pilot identity (Phase 3, PROF-04): other players see each pilot's paint, decal, trail and team band, and the rank insignia and title on the name tag, scoreboard, roster and results; the nemesis bot is called out, skulled and worth a bonus (PROF-05).
- [ ] Tuning from real play: interpolation delay, report rate, spawn layout (a spawn can face an obstacle on some maps).

**Phase 2: PvP ✅**
- [x] Remote planes are proxy air units: every weapon, the lock-on and missile homing target them; the shooter reports hits (`HIT`, capped by the server); the victim applies them, and reports `DOWN { by }` at 0 HP.
- [x] Respawn near the start, name tags with HP bars, other players' shots drawn (`src/mp/remoteFx.js`), shared notifications (`EVENT`), aiming laser, ramming.
- [ ] Respawn points that avoid obstacles (the server doesn't know the map yet).
- [ ] Trust model: the shooter decides hits (fine among friends). The server already clamps damage and rate-limits messages.

**Phase 3: Co-op and bots ✅ (first version)**
- [x] Shared enemies (`src/mp/coop.js`): net ids in the seeded creation order, hits synced as `UNIT_HIT`, damage totals kept for late joiners, the host sends moving air units (`WORLD`).
- [x] Ace Hunt in pvp and coop: the host's aces hunt every player; the others see them as bots (`BOT`, `BOT_HIT`, `BOT_FIRE`, `BOT_DOWN`).
- [x] **Team deathmatch** (default): two teams of five, bots fill them (`src/mp/bots.js`), no friendly fire, server-kept team score and kills/deaths (`SCORE`), team spawns north and south, the flag in the middle (`src/mp/flag.js`).
- [x] Bots: must see a target before attacking, rally at the flag after every spawn, keep clear of other aircraft, farm the enemy bases with guns, bombs and napalm for XP, level up, heal on pickups, die in mid-air collisions.
- [ ] Share the remaining random spawners (interceptor waves, roaming fighters).
- [ ] Authority for enemies: every player's copy of the bases runs its own AI, and a base only shoots at the local player. Since protocol v12 the server owns the HP of every unit in the World Manifest (see below); positions of moving air units are still host-driven.
- [x] The server runs part of the simulation itself: the TDM bots, on the headless `src/sim/` core (see below).

**Server-run bots (roadmap Phase 1, protocol v12) ✅**
- [x] Node.js 24 LTS for the server and every test suite (`engines: ">=24"`).
- [x] The ace brain, terrain sampling, rng and combat rules moved to the DOM-free `src/sim/` on master, guarded by the golden `aceTrace`.
- [x] World Manifest: the first client uploads the room's terrain, units and pickups (`POST /world`); every client's map is checked by hash.
- [x] `server/sim/`: TDM bots flown by the server in 60 Hz fixed steps, five a side (1 ace / 2 average / 2 weak), random callsigns, 3 s respawn keeping the level, at most 2 on one human, BOT badge and ★ stars.
- [x] Bot gunfire, missiles and flares on the server, with a 100 ms target-favouring hit window; kill credit from the server's last-hit record; bots react to players' missiles.
- [x] The server owns enemy-base unit HP; bots farm the bases again (guns, bombs, napalm).
- [x] The match goes on when the host leaves; an empty room is kept 30 s, paused.
- [ ] Human checks still open: the BOT badge's look, how bot fire feels, bots working over a base.
- [ ] pvp and coop Ace Hunt aces are still run by the host (a later phase).

**Phones and tablets** (on master, so single-player too)
- [x] Touch overlay with two wheels (any axis on any direction, Settings → Touch wheels), weapons, pause, tilt steering, LEVEL, fullscreen; compact objective; motion indicator.
- [ ] Check tilt steering on a real phone (untested on hardware).

**Next**
- [x] Match lifecycle (Phase 3): warmup 15 s → live (first to 30 or 8 min) → sudden death on a tie (≤ 2 min, then a draw) → results 20 s → the next warmup, on the server's clock; PvP timed matches; a phase banner and a results screen with draws (`MATCH`, protocol 12).
- [x] Full-screen scoreboard: hold Tab, or tap ⊞ on a phone (`src/mp/scoreboard.js`).

**Later**
- Binary encoding.
- Reconnecting to the same slot.
- Spectator mode.

## 6. Test stages

Each stage must pass before moving to the next.

| # | Stage | Setup | Pass when |
|---|---|---|---|
| 1 | **Two tabs, one computer** | `npm run mp-server`, then two tabs on `localhost:8787` | Shared skies: both tabs are on the same map with no enemies; each sees the other's plane move smoothly; a crash respawns you; the roster and minimap show both players. Team deathmatch: both see the same server bots, and they keep flying and scoring after the first tab closes |
| 2 | **Two devices on your home network** | Server with `HOST=0.0.0.0`; the second device opens `http://<pc-ip>:8787/?mp` | As stage 1, with real Wi-Fi jitter; ping under 20 ms |
| 3 | **Through the Raspberry Pi** | The Pi runs the server behind a tunnel; everyone opens `https://<your-address>/?mp` | Works over `https`/`wss`; the server restarts by itself after a reboot; `/health` responds |
| 4 | **Friends over the internet** | 3–8 players on different networks | Smooth at 50–150 ms ping; reconnects after a network drop; 8 players stay stable for 15 minutes |

**Automated checks** (run before each push to `multiplayer`):

```sh
npm run check           # every module parses, every import resolves
npm run lint
npm run test:sim        # the shared src/sim modules, headless
npm run test:mp         # server checks (tests/mp-server.mjs: rooms, World Manifest, POST /world, PvP, co-op, server bots, unit HP, score)
                        #   then headless room-sim checks (tests/mp-sim.mjs: bot tiers, chaser cap, fixed steps, hit validation, bot fire, farming)
npm run test:mp-browser # two headless players: team deathmatch against server bots (badges, kills, ramming, host leave, tracers, farming) and shared aces
npm run test:browser    # single-player browser tests, including the golden aceTrace
```

Every suite runs on Node.js 24. The browser tests need a Chromium-based browser (`BROWSER_PATH`, e.g. the installed Chrome).

## 7. Reference

**URL parameters** (multiplayer branch; [game-modes.md](docs/multiplayer/game-modes.md) has every address):

| Parameter | Meaning | Default |
|---|---|---|
| `?mp=tdm` | Enable multiplayer in that mode (`tdm`, `pvp`, `coop`, `skies`) on the server that served the page — or, on GitHub Pages, on `PUBLIC_SERVER` (empty until the owner sets it; see §3). A bare `?mp` means `tdm`. Without `room=` the room picker comes first. The multiplayer server sends its bare address to `?mp=tdm` (or, with `--client-url`, to Pages with `mp=wss://<host>/`). | Off (on when served by the multiplayer server) |
| `?sp` | Force single-player on the multiplayer server | – |
| `?mp=wss://host/` | Connect to that server, from any page (Pages included); it always wins | – |
| `room=` | Room name, `[a-z0-9_-]`, up to 24 characters | `lobby` |
| `name=` | Your callsign, up to 16 characters | Remembered, or a random one; change it with **Callsign** in the menus |
| `mode=` | Same as the `?mp=` value, when `?mp=` holds a server address | `tdm` |
| `sl=` `tl=` `ts=` `mh=` | A new room's rules (the Create-room dialog writes them): score limit, time limit in minutes (0 = none), pilots per team, max humans. Sent as `HELLO.rules`; the server reads them only when that HELLO creates a non-default room, and clamps them (§3 Room rules) | The room's defaults |

**`MATCH`** (S→C, match modes, at every phase change): `{ phase: 'warmup' | 'live' | 'sudden' | 'end', left, scoreLimit, timeLimitMs }` — `left` is the ms left in this phase, or null when it has no limit (a live match without a time limit). `'end'` adds `winner` (TDM `0 | 1 | null`, PvP a pilot key `'p<id>'` or null), `reason` (`'score' | 'time' | 'sudden' | 'draw'`), `score` and `stats` (the final kills/deaths). `WELCOME.match` is the current phase message (null in co-op and Shared skies), with `scoreLimit` and `timeLimitMs` beside it.

**Room rules on the wire (Phase 3, additive, protocol stays 12):** `HELLO` may carry `rules: { sl, tl, ts, mh }` (read only on the HELLO that creates a non-default room) and `nem` (the pilot's nemesis callsign); `WELCOME` adds `rules: { scoreLimit, timeLimitMs, teamSize, maxHumans }`.

**Pilot identity on the wire (Phase 3, additive, protocol stays 12):** `HELLO.pilot: { rank, paint, decal, title, trail }` (the career's look); the server's cleaned copy travels in `JOIN.pilot` and `WELCOME.players[].pilot` (rank 1..20, catalog ids only; §3 Pilot identity).

**Messages** (`src/net/protocol.js`, `PROTOCOL_VERSION` 12): `HELLO` · `WELCOME` · `REJECT` · `JOIN` · `LEAVE` · `HOST` · `STATE` · `SNAP` · `CORRECT` · `DOWN` · `SPAWN` · `FIRE` · `HIT` · `UNIT_HIT` · `WORLD` · `BOT` · `BOT_HIT` · `BOT_FIRE` · `BOT_DOWN` · `BOT_ROSTER` · `WORLD_HASH` · `WORLD_NEED` · `WORLD_OK` · `WORLD_BAD` · `SCORE` · `MATCH` · `QUEST` · `BOSS` · `BOSS_HIT` · `MINION_ACT` · `UNIT_SPAWN` · `EVENT` · `ACTION` · `PING` · `PONG`. Each is documented where it is defined. A client with another version is turned away with `protocol N ≠ server 12 — reload the page`.

**What protocol v12 added or changed** (server-run TDM bots and the World Manifest):

| Message | v12 shape and rule |
|---|---|
| `WORLD_HASH` | C→S `{ h }`: `manifestHash()` of my world (8 hex), once per connection after `worldReady` |
| `WORLD_NEED` | S→C `{ token }`: the room has no manifest yet; POST yours to `/world?room=<mode:room>&token=<token>` |
| `WORLD_OK` / `WORLD_BAD` | S→C `{ h }` / `{ h, room }`: your world matches the room's, or it is a different map (the server logs and counts it) |
| `BOT_ROSTER` | S→C `{ bots: [{ id, name, team, tier, lvl, mh }] }`: the room's server bots, sent whenever the roster changes |
| `SNAP` | Adds, where `serverBots`: `bots: [[id, x, y, z, qx, qy, qz, qw, s, hp, f]]` (`f`: `BOT_FLAGS` firing 1, flares 2), `m: [[id, x, y, z, targetId]]` bot missiles, `sh: [[bot, t, x, y, z, vx, vy, vz]]` the real bot bullets since the last SNAP (`t` on the SNAP clock; drawn as tracers), `fx: [[weapon, x, y, z, vx, vy, vz]]` bot bomb and napalm drops (at most `FX_PER_SNAP` = 8 per tick; the rest wait for the next) |
| `WELCOME` | Adds `world: 'ready'` or `'pending'`, `bots` (the `BOT_ROSTER` list) and `unitHp: { n: hp }` (damaged manifest units). `units` now holds only ids the manifest doesn't list (quest spawns `g5000+`) |
| `BOT_HIT` | C→S `{ bot, dmg, w, p, ram? }`. Where `serverBots` the **server** checks it (`sim.playerHit`): shooter alive, other team (rams too), a fresh pose report (not for rams), weapon, per-message cap, per-second budget, `p` (required: the claimed hit point) against the bot's poses of the last 300 ms, weapon reach, and for a missile a `FIRE` missile from the shooter within `MISSILE_CLAIM_MS`. A ram downs the rammer too, on the server: a collision, each credited with the other's kill (BOT-10). It never reaches a host |
| `HIT` | Adds, in teams modes, C→S `{ target, ram: true }`: I flew into that enemy player. The server checks it (enemy, both alive, neither in spawn grace, accepted positions within `RAM_RANGE`) and downs both, the rammed player first; each gets the other's kill (`DOWN` `col`). A refused claim gets no reply |
| `BOT_FIRE` | S→C `{ dmg, w, bot, team }`: from the server's bots, sent to the victim only |
| `BOT_DOWN` | `{ bot, name, team, by, byBot, byTeam, xp, gone, crash, col }`. Where `serverBots` only the server sends it; a client's `BOT` and `BOT_DOWN` are ignored there. `col: true`: a collision; `by` / `byBot` is the other plane when it was an enemy (its kill). In pvp/coop the host's `BOT_DOWN` scores only for a bot it listed in `BOT` within 5 s, once per listed life; `by` is credited only as the host itself or a guest whose own `BOT_HIT` on that bot the server relayed within 15 s; a room credits at most one host-reported kill per 20 s (Ace Hunt's next ace comes 25 s after a kill) and `xp` is capped at a level-5 ace's 2000 |
| `DOWN` | Where `serverBots` the client's `bot` / `byTeam` hint is always ignored: the server's last-hit record (≤ 10 s, this life only, a bot still in the room) decides the killer, unless a PvP `HIT` the server relayed to that player is later than the bot's hit. No record: the other team +1 (BOT-10), no kill. In pvp/coop the victim's `bot` hint stays in the broadcast for the kill feed, but it names a stats row only when the host listed that bot in `BOT` within 5 s; bot rows are capped at 64 per room and a player's row never is. S→C adds `col: true` for a collision the server checked (`by` / `bot`: the other plane); a client's `col` is never taken. A `DOWN` naming a player that is still flying (it was rammed) puts that page down |
| `UNIT_HIT` | C→S `{ n, dmg, w }` (`dmg` capped at 500). For a unit in the manifest the server's unit table decides, with the shared rule (`canDamageUnit`: protector alive, bomb-only, already dead) in arrival order. The shooter must be alive and within the weapon's reach of the unit (`BOT_HIT_REACH` + its radius), and at most `BOT_HIT_BUDGET_PER_S` a second per shooter lands. A refused hit is not relayed; otherwise **everyone, the shooter too**, gets `{ from, n, dmg, w, hp }` and sets its copy to `hp`. A server bot's hit is relayed with `from: 'b:<bot name>'`. Units the manifest doesn't list keep the old log and relay (to the others, no `hp`) |
| `FIRE` | Adds `tb`: the server bot a player's missile is locked on; the server keeps a harmless "ghost" of it so the bot can flare or break |

**HTTP endpoints** (same port as the game):

| Endpoint | What it does |
|---|---|
| `GET /health` | Uptime, rooms, players, world mismatches (JSON) |
| `GET /rooms` | The room list for the room picker: `{ rooms, modes, caps }`. Each row has `mode, label, room, players, bots, max` (the room's max humans), `rules: { sl, tl, ts, mh }` (tl in minutes, 0 = none), `running` and `isDefault`; `caps` is the server's `{ teamSize, humans }` maximum per room |
| `POST /world?room=<mode:room>&token=<token>` | The World Manifest upload, sent by the game itself after `WORLD_NEED`. The token is single use, bound to the room and the client, and expires after 30 s (`WORLD.tokenTtlMs`). The body is at most 1 MB (`WORLD.maxBytes`, counted while streaming; the connection is cut past 4 MB) and must arrive within 15 s (`WORLD.uploadTimeoutMs`). Answers: 403 bad, used or missing token · 413 too big · 408 too slow · 400 bad JSON, an invalid manifest, another seed or mode, or a hash that doesn't match · 409 the room already has its world · 405 not a POST. Manifest limits: 32 height fields of up to 256 × 256, 2000 units, 500 points per pickup list. CORS `*` |

**Server-bot constants** (as built and measured in Phase 1; the defining module in brackets):

| Constant | Value | Why |
|---|---|---|
| `STEP_MS`, `MAX_CATCHUP` (`roomSim`) | 1000 / 60 ms; 6 steps | The single-player frame (`dt = 1`); bounded catch-up |
| `BOT_SLOTS` (`botDirector`) | `hard, medium, medium, easy, easy` | 1 ace / 2 average / 2 weak per team; the weakest leaves first |
| `SPAWN_CLEARANCE` (`botDirector`) | 90 | A bot spawns at least this far from every aircraft |
| `LIMITS.respawnMs` (`protocol`) | 3000 ms | Bots respawn on the players' delay, keeping level and XP |
| `MAX_CHASERS` (`roomSim`) | 2 | Two bots keep a human busy without five piling on; a chaser keeps its target |
| `BOT_HIT_CAPS` (`roomSim`) | bullet 14, missile 1050, bomb 525, napalm 197 | One hit at the peak player damage multiplier (8.75, level 45) × 1.5 |
| `BOT_HIT_BUDGET_PER_S` (`roomSim`) | 3746 | What a peak-level player can land in one second × 1.5, per shooter |
| `BOT_HIT_TOLERANCE` (`roomSim`) | bullet 34, missile 59, bomb 84, napalm 89 | Bot hit shape (19) + splash radius + 15 |
| `BOT_HIT_REACH` (`roomSim`) | bullet 536, missile 1562, bomb 694, napalm 1126 | (weapon speed + the shooter's dive speed) × weapon life + 50 |
| `BOT_HIT_HISTORY_MS`, `RAM_RANGE` (`roomSim`) | 300 ms; 40 | Bot pose history for hit points; a ram must be this close — to the bot's recent poses (`BOT_HIT ram`), or between two players' accepted positions (`HIT ram`) |
| `MISSILE_CLAIM_MS` (`roomSim`) | 6000 ms | A missile hit on a bot needs a `FIRE` missile from the shooter this recently (missile life + 1 s) |
| `BOT_HIT_WINDOW_MS` (`combat`) | 100 ms | Bot bullets must hit at now **and** now − 100 ms. Measured: hit fraction 0.040 vs 0.094 with one sample (ratio 0.43), not tuned |
| `PLAYER_HIT_R` (`combat`) | 5.3 | Single-player parity |
| `POSE_EXTRAPOLATE_MS` (`combat`) | 150 ms | A player's pose is carried past its last report this long, then unknown (a miss) |
| `LAST_HIT_MS` (`combat`) | 10 000 ms | How long a bot's hit on a player decides the kill credit |
| Flare budget (`server.mjs`) | 3 flares per 15 s, 3 s each | Decoys bot missiles and stops bot bullets on the server |
| `GHOSTS_PER_PLAYER` (`combat`) | 4 (40 per room, 2 per `FIRE`) | Ghosts of players' missiles locked on a bot; they never deal damage |
| `MAX_BOMBS`, `FX_PER_SNAP` (`roomSim`) | 40 per room; 8 per SNAP | Falling server bombs; drops sent per tick |
| `UNIT_HIT` cap (`server.mjs`) | 500 | Per message, as before; per second, `BOT_HIT_BUDGET_PER_S` per shooter on manifest units |
| `BOT_XP` (`roomSim`) | 100 | A bot's kill value. A bot is paid `BOT_XP` × the victim's level for a bot kill, `PVP_KILL_XP` (150) for a player, and the unit's XP × `RIVAL.farmXp` for a base unit. A collision kill is paid the same, banked (`owedXp`) until the bot respawns; a fresh match clears it |
| `emptyRoomTtlMs` (`startMpServer` option) | 30 000 ms | An empty room is kept this long, paused, for a rejoin; 0 deletes it at once |

**Limits:**
- 10 players per room (two teams of five in tdm), 32 rooms per server.
- Reports and snapshots at 20 Hz; the server's TDM bots ride in every snapshot; the host shares its pvp/coop aces at 10 Hz.
- 60 messages per second per client.
- 8 KB per message.

**Server options:** `--port`, `--host`, `--tls`, `--public`, `--tls-cert` / `--tls-key`, `--origins`, `--no-geo` (log IPs without the location lookup), `--trust-proxy` (behind a tunnel or reverse proxy), `--no-mem` (no live memory line, `server/memwatch.mjs`). The terminal also shows an animated dashboard (`server/dashboard.mjs`: room bars, traffic sparklines, tick load; **D** toggles it), and kills, bosses and quests appear in the log in colour. `npm run mp-server -- --help` lists them. `startMpServer({ emptyRoomTtlMs })` (default 30000) sets how long an empty room is kept, paused, before it is deleted; it has no command-line flag, and the tests pass 0.

**Files:**

| Path | What it is |
|---|---|
| `server/server.mjs` | The server: game files, rooms, state, validation, team score, `POST /world`, the room sim in the tick. Run it with `npm run mp-server -- --port <n> --host <addr>` |
| `server/world.mjs` | World Manifest validation, the room's world (`heightAt`, units, pickups) and the unit HP table |
| `server/sim/roomSim.mjs`, `botDirector.mjs`, `combat.mjs`, `airframe.mjs` | The server-run TDM bots (§3) |
| `server/cert.mjs` | Self-signed certificate for `--tls` |
| `server/geo.mjs` | Player IP and location for the log |
| `server/memwatch.mjs` | Live memory line under the log (and the dashboard pinned above it) |
| `server/dashboard.mjs` | Animated terminal dashboard: rooms, traffic, tick load |
| `server/deploy/` | systemd unit and `update.sh` for the Pi |
| `src/net/protocol.js` | Protocol shared by browser and server: modes, limits, teams, spawns, messages |
| `src/net/servers.js` | `resolveServer()`: which server a page connects to; `PUBLIC_SERVER` (the Pages default, empty until set) |
| `src/net/net.js` | Connection, peers, clock, score; `httpOrigin()` for `/rooms` and `/world` |
| `src/net/hash.js` | FNV-1a manifest hash, the same in the browser and on the server |
| `src/net/teamFlag.js`, `src/net/callsigns.js` | Flag geometry and the callsign pool, shared by the browser and the server |
| `src/sim/` (from master) | The shared, DOM-free ace brain, missile, height field, rng and combat rules |
| `src/mp/index.js` | Entry point: rules, hooks, PvP, kill feed, roster |
| `src/mp/remotePlanes.js` | Other players' planes |
| `src/mp/remoteFx.js` | Other players' (and bots') shots |
| `src/mp/coop.js` | Shared enemy bases |
| `src/mp/bots.js` | Bots: draws the server's TDM bots (roster, SNAP poses, tracers, missiles, drops); runs the host's pvp/coop aces |
| `src/mp/worldManifest.js` | Builds, hashes and uploads the World Manifest |
| `src/mp/flag.js` | Team deathmatch flag |
| `src/mp/scoreboard.js` | Full-screen scoreboard (Tab, or ⊞ on a phone) |
| `src/mp/match.js` | Match phase banner and results screen (win, loss, draw, PvP); the server runs the match lifecycle |
| `src/mp/plot.js` | Freaky mode plot: the host's quests, bosses, minions and quest-spawned units, shared with everyone |
| `src/mp/rooms.js` | Room picker |
| `src/mp/lobby.js`, `src/mp/callsigns.js` | Callsign prompt and random callsigns |
| `src/mp/mp.css` | Multiplayer HUD styles |
| `tests/mp-server.mjs`, `tests/mp-sim.mjs`, `tests/mp-browser.mjs` | Server tests; headless room-sim tests; two-player browser tests |

**Capacity** (measured on the relay, estimated for a Pi 5): an 8-player room uses about 1–2 Mbit/s of upload and a few percent of one Pi 5 core. Your home upload speed limits the number of rooms long before the Pi does.

## 8. Log

- **2026-10-06, results list every human pilot (Phase 3 gap closure, protocol stays 12):** the results screen lists every human pilot still in the room at the end (every `p<id>` key of `MATCH` end `xp` / `medals`) with insignia, K/D, XP total and medal chips, built with DOM nodes (names through `textContent`); bots stay in a compact best-by-kills top 5. A full room's results switch to a wider, centred two-column panel that fits a 900×600 screen and phones in landscape. Units destroyed in TDM/PvP count in the lifetime unit kills and weapon counts while the match is live or in sudden death (review IN-06), and the Create-room dialog's fallback caps are `ROOM_CAPS` itself.
- **2026-10-04, pilot identity and the nemesis in multiplayer (Phase 3, protocol stays 12):** `HELLO.pilot` carries the career's rank and look; the server cleans it (catalog ids unlocked at a rank 1..20) and relays it in `JOIN` / `WELCOME.players`. Remote planes wear the pilot's paint, decal and trail with a team-colour band, built after `worldReady` (map hashes unchanged); name tags show the insignia and title, and the insignia also sits beside player names on the roster, scoreboard and results. A Hangar change while online rejoins the room. The nemesis is tallied from `DOWN.bot` (bots only), called out once a match, skulled on its tag, and worth 375 career XP when shot down. New optional fields only: `HELLO.pilot`, `JOIN.pilot`, `WELCOME.players[].pilot`.
- **2026-10-04, room rules and caps (Phase 3, protocol stays 12):** the room picker's Create-room dialog sets a new room's score limit, time limit (or none), pilots per team and max humans, clamped to the server's maximum: one constant, `ROOM_CAPS` 5 v 5 / 10 humans, until Phase 2's 02-08 replaces it from the Pi's measurements (`startMpServer({ roomCaps })`, published on `/rooms` as `caps`). Only the HELLO that creates a non-default room sets them; joins, the bot fill and the match lifecycle read `room.rules`; the list shows them. New optional fields only: `HELLO.rules`, `WELCOME.rules`, `/rooms` `rules` and `caps`.
- **2026-10-04, match lifecycle (Phase 3, protocol stays 12):** TDM matches cycle by themselves: warmup 15 s (nothing scores, bots restart, everyone back at the team start) → live (first to 30 or 8 min) → sudden death on a tie (≤ 2 min, then a draw) → results 20 s → the next warmup. PvP gets timed matches (most kills wins, a tie is a draw). The clock lives in the server tick and pauses while a room is empty; the old one-shot first-to-25 end and its timer are gone. `MATCH` now carries every phase (`left`, `reason`, `winner` may be null); a phase banner and a results screen that handles a draw on every client. The two flaky browser checks are fixed: the main test server has no warmup and a score limit of 1000, and the kill-feed badge check reads a recorded feed log.
- **2026-10-03, collision scoring (BOT-10, protocol stays 12):** every TDM death scores. Enemy collisions (player-bot rams, bot-bot mid-airs, player-player rams) down both planes, each team +1, each pilot a kill and a death; bots are paid their kill XP at respawn. A death with no enemy credit (crash, teammate mid-air, a `DOWN` with no server record) gives the other team the point. Player-player rams are claims the server checks (`HIT ram`); a rammed player's browser goes down on the server's `DOWN`. The kill feed marks collisions with 💥. New optional fields only: `DOWN` / `BOT_DOWN` `col`, `HIT` `ram`.
- **2026-10-03, server-run TDM bots (roadmap Phase 1, protocol v12):** Node.js 24 LTS. The ace brain moved to the shared `src/sim/` on master (golden `aceTrace`). Rooms get a World Manifest (`POST /world`, `WORLD_HASH` / `NEED` / `OK` / `BAD`). The server flies the TDM bots (`server/sim/`: 60 Hz fixed steps in the 20 Hz tick, 1 ace / 2 average / 2 weak a team, BOT badge and ★ stars, 3 s respawn, `MAX_CHASERS` = 2). Bots shoot, fire missiles and farm the bases on the server, with a 100 ms target-favouring hit window and server kill credit. The server owns base-unit HP (`UNIT_HIT` `hp` to everyone). Matches go on when the host leaves; an empty room is kept 30 s. pvp/coop aces stay with the host for now.
- **Team deathmatch matches (protocol v11):** first to 25 wins. An end screen shows the winner and the best pilots, and a fresh match starts 15 s later. The server owns the score and the restart.
- **Terminal dashboard and menus:**
  - The server window shows animated room bars, traffic sparklines and tick load, and logs kills, bosses and quests in colour.
  - In the game, the pause menu's Rooms button opens the room picker; the start menu has one too.
- **Freaky mode plot (protocol v10):** the host runs the quest story for the room. Quests, quest-spawned units, bosses (with their shots and minions) and the boss reward are shared. Guests' hits on the boss and on minions go to the host. Late joiners get the current quest and the spawned units.
- **Bots and team deathmatch (protocol v7–v8):** Ace Hunt shared as bots; team deathmatch as the default with team bots, the flag, team score and kills/deaths; bots see before they attack, rally, farm with guns, bombs and napalm, level up, collide; IP and location in the server log.
- **Phase 3, co-op:** shared enemy bases (`UNIT_HIT`, `WORLD`), late-joiner damage log.
- **Phase 2, PvP:** proxy targets, `HIT`/`DOWN`, remote shots, notifications, laser, callsigns, HTTPS, phone controls.
- **Phase 1, shared skies:**
  - The server owns the state: 20 Hz snapshots, spawn slots, speed and bounds validation with `CORRECT`, down/respawn.
  - The server serves the game itself.
  - Client: remote planes, roster, minimap blips, respawn.
  - Protocol v2.
- **Seams on master:** `RULES`, hooks, `respawn.js`; no single-player behaviour change.
- **Phase 0:** protocol v1, relay server, `?mp` client, 16 relay tests.
