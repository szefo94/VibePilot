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
| **Capture the flag** | TDM's teams and bots, but the score is captures: each team's flag stands at its base; fly through the enemy's, bring it home. A bounded arena with a wall, a falling flag on a parachute, stalemate artillery. The bots play the flags by role. (`?mp=ctf`) | Working (Phase 4) |
| **Co-op** | The wave run: 5 to 8 waves of server bots against your wing (humans plus the server's allied bots), a shared pool of lives, medkits, a ground objective, a Freaky boss at the end, a grade and a retry vote. (`?mp=coop`) | Working (Phase 4; before Phase 4 this mode was the shared war with Ace Hunt) |
| **Rotation** | One room that cycles TDM → capture the flag → co-op, round and round (or six steps you arrange); the cycle has its own points and winner. (`?mp=rotation`) | Working (Phase 4) |
| **PvP** | Shared enemy bases and mission, **and** every weapon hits every other player; 0 HP → respawn nearby. Ace Hunt aces hunt everyone. (`?mp=pvp`) | Working |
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
| `enemies` | On in tdm, ctf, pvp, coop and rotation (the bases are shared, see `src/mp/coop.js`); off in shared skies |
| `mission`, the quest plot | Off on every multiplayer page since Phase 4 (`mission: false`, `setQuestAuthority(false)` in `src/mp/index.js`): the base-conquest panel and the Freaky quest plot are single-player's. The host still runs bosses (`bosses` on for the host only, `src/mp/plot.js`) |
| `ace` | Ace Hunt on the host only, in pvp; tdm, ctf, coop and rotation have the server's bots instead |
| `keepOut`, `hostileFire` | `RULES.keepOut` holds the arena's flag sites in a ctf or rotation room (the world generator places no base within 400 of a flag), and `RULES.hostileFire` is false while the room's mode in force is capture the flag (armed bases are scenery there); both in `src/game/rules.js`, set from `src/mp/index.js` |
| `interceptors`, `roamingFighters` | Off (they spawn at random, so they can't be shared yet) |
| `respawn` | On: a crash leaves a wreck with an orbit camera, and you respawn 3 s later near your start with full HP and spawn protection |
| Collisions between players | tdm: flying into an enemy player sends a ram claim (`HIT { target, ram: true }`); the server checks it and downs both, each credited with the other's kill (BOT-10). Elsewhere, and for a refused claim, it is the rammer's own crash. Planes pass through teammates |

**Remote planes** (`src/mp/remotePlanes.js`):
- Each other player is drawn as the player airframe in their slot colour, with a name tag that stays the same size on screen.
- They also appear on the minimap with their name, and in the roster panel under Targets.
- Planes are drawn 100 ms behind server time, blending between two snapshots (position lerp, rotation slerp).
- If snapshots are late, a plane keeps moving along its last velocity for up to 250 ms, then holds. It is hidden after 3 s without data.

### Server-run bots (team deathmatch, protocol v12)

In every mode with `MODES[mode].serverBots` (`tdm`, `ctf`, `coop` and `rotation`) the server flies and fights the bots. In `pvp` the host's browser still runs the Ace Hunt aces (`src/mp/bots.js`); they move to the server in a later phase. Phase 4 puts a small objective layer on the same sim (`sim.setObjective`): the capture-the-flag roles and the co-op allies' formation (`server/sim/roles.mjs`), data the unchanged brain already reads, plus an `arena` option (the bots spawn, patrol and turn back inside the arena, and go down at its wall).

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

### Match lifecycle (team deathmatch, capture the flag, PvP, co-op)

Matches run back to back with nobody pressing anything. The server owns the clock: `advanceMatch` in the 20 Hz tick adds the time since the last tick (at most 1 s) to the room's phase clock, and only while the room has humans. There are no timers per match. Defaults (`MATCH` in `src/net/protocol.js`; the server's `match` option overrides any of them, and a room's own rules override the score and time limits through `limits(room)`, see Room rules below):

| Phase | Default | What happens |
|---|---|---|
| `warmup` | 15 s (`warmupMs`) | Free flight, bots active, **nothing scores**. Entering it resets the score and kills/deaths, restarts every server bot (level 1 near its team's start, `director.restart()`) and puts every player back at its team's start (`SPAWN`). |
| `live` | first to 30 (`scoreLimit`) or 8 min (`timeLimitMs`, 0 = none) | Scores and kills/deaths reset again, then everything scores. TDM: a team's score reaching the limit (exactly the limit counts) ends it; when the time runs out the leader wins, a tie goes to sudden death. PvP: a pilot reaching the limit ends it; when the time runs out the human pilot with the most kills wins, a tie or no kills is a draw. |
| `sudden` | up to 2 min (`suddenDeathMs`) | TDM only: the next score wins; still tied when it runs out: a **draw** (`winner: null`). With `suddenDeathMs` 0 a tie at the time limit is a draw at once. |
| `end` | 20 s (`resultsMs`) | The results screen; **nothing scores**. Then the next warmup. |

Every scoring path asks `scoring(room)` first (`scoreDeath`, `scoreCapture`, the pvp host's `BOT_DOWN`), and every phase change tells the room's sim whether kills count (`sim.setScoring`), so bots earn no XP in the warmup or the results. The in-match level boost is capped at level 3 in TDM, capture the flag, co-op and rotation (`MODES[mode].levelCap`, for bots and players; whether co-op should have it is an open item for the owner's nod, §8). Shared skies has no match lifecycle: free flight, every death counts as it happens. The lifecycle has three kinds (`MODES[mode].match`): `'teams'` (TDM, capture the flag), `'ffa'` (PvP) and `'waves'` (co-op: the wave run decides the end, see below).

Clients show the phase in a small banner at the top (`#match-hud`: the warmup countdown, "first to N · m:ss left", "SUDDEN DEATH — next kill wins") and the results screen (`#match-end`: the winner or DRAW, why it ended, the score, the pilot's own itemised XP and rank line, then every human pilot present — insignia, K/D, XP total and medal chips, also a pilot with only objective XP and no kills — then the best pilots by kills (top 5, bots included, K/D only: kills, then fewer deaths, then the name), and a countdown to the next match). A full room switches to a wider, centred panel with the pilots in two columns, so it fits a phone in landscape too. A player who joins mid-match gets the current phase in `WELCOME.match`.

### Room rules and the server's maximum (MATCH-07/08)

Every room has its own rules, `room.rules = { scoreLimit, timeLimitMs, teamSize, maxHumans }`, and every limit check reads them: the lifecycle (`limits(room)`), the join checks and the bot fill.

- **Who sets them:** only the pilot whose `HELLO` **creates a new, non-default room**. The room picker's **Create-room dialog** (`src/mp/rooms.js`) has the room name, the mode, a score limit (1–200, default 30), a time limit (No limit, 3, 5, 8, 10, 15, 20 or 30 min, default 8), pilots per team (TDM only: humans + bot fill) and max humans. TDM shows all four rule fields, capture the flag the same four (captures instead of kills, default 3 captures / 10 min), PvP score, time and max humans, Co-op its run (waves, lone wolf, difficulty) with pilots per team and max humans, and Shared skies max humans only. **Rotation** opens the block builder (`src/mp/rotationBuilder.js`) instead: the modes as blocks arranged by pad, touch or pointer drag, then each mode's own rules. The fields clamp to the server's caps (from `/rooms`) as they change and on submit, and a hint shows "Server maximum: 5 a side · 10 humans".
- **On the wire:** the new room's link carries `sl`, `tl` (minutes, 0 = none), `ts` and `mh` (a co-op room's also `wv`, `lw`, `df`; a rotation room's `rot`, see below); `src/net/net.js` sends them as `HELLO.rules`. The server reads them only when that `HELLO` creates the room. The default `lobby` rooms and every later joiner's `HELLO` never change a room's rules (a reload of the creator's link onto a room that still exists changes nothing either).
- **Clamps** (`cleanRules` in `src/net/protocol.js`): every value is `Math.round`-ed, then clamped; a missing or non-numeric one takes the default. Score limit 1..200 (0 → 1, 201 → 200); time limit 0 = none or 1..30 min (31 → 30); pilots per team 1..`caps.teamSize` (other modes keep `caps.teamSize`); max humans 1..min(`caps.humans`, 2 × pilots per team) in TDM, 1..`caps.humans` elsewhere. Without rules a room gets the defaults: 30 kills, 8 min, `caps.teamSize` a side, the most humans allowed. A mode row may carry its own `defaults` and `bounds` (`MODES[mode]`, read by `cleanRules`): capture the flag defaults to 3 captures and 10 minutes and its `sl` is clamped to 1..10, co-op has no time limit by default. Where every human flies on one team (co-op, `humanTeam`) max humans is clamped to one team's size (1..`caps.teamSize`, 5 on the default caps), not two.
- **The server's maximum:** one constant, `ROOM_CAPS = { teamSize: 5, humans: 10 }` in `src/net/protocol.js` (D-11's interim 5 v 5 / 10 humans). `startMpServer({ roomCaps })` overrides it (humans never past `LIMITS.maxPlayers`), and `GET /rooms` publishes it as `caps`, so the dialog clamps to the server it creates on; before its first `/rooms` answer the dialog falls back to `ROOM_CAPS` itself. Phase 2's 02-08 replaces this one constant with the value measured on the Pi (at mid consumption, 02-CONTEXT D-10).
- **Joins and bots:** a join is refused `'both teams full'` in TDM when both teams hold `teamSize` humans, otherwise `'room full'` when the room holds `maxHumans` (one fewer is accepted). The team pick stays "smaller team, Red on a tie" and never puts a pilot on a full team. Server bots fill each team to `teamSize` minus its humans. The bench-only `bts` (`--bench-team-size`) still resizes a bench room's teams on top.
- **Shown to joiners:** each `/rooms` row carries `rules: { sl, tl, ts, mh }` and `max` = the room's max humans; the picker shows "30 kills · 8 min · 5 v 5" (TDM), "3 captures · 10 min · 5 v 5" (capture the flag), "8 min · 30 kills" (PvP), "6 waves · lone wolf · Hard" (co-op) and "n / max players". `WELCOME.rules` has the room's rules. The server logs a creator's rules once (`⚙ tdm:<room> rules 30 kills · 8 min · 5 v 5 · 10 humans`).

### Capture the flag (protocol v13, the Map in v14)

`?mp=ctf` (`MODES.ctf`, `objective: 'ctf'`, `killScore: false`): TDM's teams, bots, slots and lifecycle, but the score is **captures**. Everything below is data in `src/net/arena.js` (`ARENAS.islands`) and rules in `server/sim/flags.mjs`; a second arena would be a second table row, not mode code.

**The arena** (`ARENAS.islands`, sent to every client as the `arena` object of WELCOME and MODE; the page draws from that copy and never from an imported constant):

| What | Value |
|---|---|
| Flag sites | Red at z −650 (south), Blue at z +650 (north), both x 0: 1300 apart, about 27 s at full speed |
| Starts | 120 behind the own flag (away from the middle), 40 abreast, at height `groundLevel + 95`; a respawn is a random point within 200 of the start (up to 20 higher), heading to the middle ±0.4 rad |
| Hard bounds | ±800 in x, ±1000 in z (the width started at ±600 in the first design and was widened to 800 so the bots' attack lanes can sit 400 to 500 off the axis) |
| Caution band | 150 inside the bounds (3.1 s at full speed): a pilot is warned before the wall |
| Pickup | a cylinder of radius 45 around the pole, from 5 below its base to 40 above its top; a flag off its pole is tested the same way around the flag's own point |
| Keep-out | 400 around each flag site (see below) |
| Routes | the bots' tunables: attack lanes 400 / 500 and commit radius 300, defend circle 250 and leash 600, hunt circle 250 around the middle |

**The map.** `RULES.keepOut` holds the two flag sites (`keepOutSites(arena)`: a disk of 400 around each) and the world generator places no base inside either, so a flag never stands in a base's guns. It is applied by **every client of a ctf or rotation room**, so the same `?seed=` gives a *different map* than a TDM or single-player page. While the room's mode in force is capture the flag `RULES.hostileFire` is false and armed bases are scenery (silent bases); in the other modes of a rotation room the bases fire as usual. Both are owner-visible assumptions (§8).

**The warmup hold.** An objective room's warmup clock waits for its sim (`advanceMatch` in `server/server.mjs`): until the World Manifest is in there are no flags on real terrain and no bots, so a late upload never costs a match. The log says `⏸ … warmup held: no world yet` and `▶ … warmup runs: the world is in`.

**The flags** (`server/sim/flags.mjs`, stepped every tick while the match scores, with the match clock's own delta and the planes' accepted poses, humans by id then bots in sim order). A flag is `home` (on its pole), `carried`, `falling` or `ground`. No client message claims a flag or lets one go: only where a plane is decides.

| Event | Rule |
|---|---|
| `pickup` | an enemy plane inside the cylinder of a flag that is home takes it |
| `catch` | an enemy takes a flag that is falling or lying on the ground |
| `return` | a plane of the flag's own team inside the cylinder of a flag that is not home sends it home (`by`: the pilot) |
| `capture` | a carrier inside its **own** flag's cylinder while its own flag is exactly `home`: the carried flag goes home and the team scores |
| `drop` | the carrier goes down, leaves or is trimmed: the flag is released where the carrier was |
| `landed` | a falling flag reached its floor |
| `return` (`by` null) | 30 s on the ground untouched (`GROUND_RETURN_MS`, counted from the landing), or `reason: 'outside'` |

**The parachute.** A released flag falls straight down at `max(FALL_MIN 4, height over the floor / FALL_S 25)` units a second: about 25 s from any height, sooner from a low one. Its height is `max(floor, p0.y + vy × (now − t0) / 1000)`, so a client draws it from the four numbers `p0, t0, vy, floor` and its own clock; the server sends no positions while it falls. Released **beyond the caution line** (`zoneOf` is not `'safe'`) it does not fall: it is home at once (`return`, `reason: 'outside'`), so no flag ever comes down in the buffer or past the wall. A carrier that goes down in the band therefore sends its flag home. The flag engine is stepped only while the match scores: a flag falling when the match ends stays `falling` on the server through the results, and the next warmup resets both.

**Scoring.** A capture is the team's point (`scoreCapture`), then the generic limits: **3 captures** (`sl` 1 to 10) or **10 minutes** by default; a tie at the time limit goes to sudden death where the **next capture** wins, then a draw after `suddenDeathMs`. Kills are counted (kills / deaths) and never score; a wall or artillery death is nobody's kill at all. XP (`CTF_XP`, `payXp` 'objective'): a capture 200, returning your own flag by touching it 50, shooting an enemy carrier down 50.

**The wall.** A pose the server accepted that lies past the hard bounds is that pilot's death at once: `DOWN { wall: true }`, nobody's kill (`by`, `byTeam`, `bot` null). The bots turn back half-way into the caution band (the soft line, `arenaOutsideSoft`) and go down at the wall too; they spawn and patrol inside the arena. On the page the wall is a red hologram lattice on the bounds, and the line `TURN BACK — n s` (seconds to the wall on the present heading) appears in the caution band, `OUT OF BOUNDS` past it.

**The stalemate artillery.** While both flags are carried nobody can capture. After `STALEMATE_MS` (60 s) of that the engine schedules one burst on each carrier every `FLAK_PERIOD_MS` (3 s), harder each time (`FLAK_DAMAGE`: 8, 12, 16, 20, 24, 28, 32, 36, 40, the last value repeating). The server delivers it: `FLAG { flak: [{ key, p, n }] }` to the room (a burst to draw round each carrier), `BOT_FIRE { w: 'flak', bot: 'ARTILLERY', team: null }` to a shelled player alone (flares do not stop it), HP off a bot carrier. A player's HP is its own report, so the server adds up the flak sent to each carrier this life and downs the pilot itself (`DOWN { flak: true }`) once the total reaches the pilot's max HP: the **sixth burst** for a 100 HP plane, the seventh for 110. That drops the flag and ends the stalemate; a drop, a capture or a reset ends it too and a later one counts its 60 s afresh. A carrier is warned on the same line as the wall, from ten seconds before the first burst.

**The bots' roles** (`server/sim/roles.mjs`, the objective layer; the shared brain is not edited, the layer only writes data it already reads and filters its targets):

- A team's ace (slot 0) always **hunts**. The other pilots, bots and humans together, split by `quotas(n)`: a third each, the remainder to attack first, then to defence. A new role goes to the slot made for it (the medium airframes attack, the weak ones defend), so five bots fly hunt, attack, attack, defend, hunt.
- **Humans fill roles by inference** (`inferHumanRole`): every `INFER_EVERY` (300 frames = 5 s) each living human is read once and counts after `CONFIRM` (2) equal readings in a row; within `R_DEF` (350) of its own flag it defends, carrying the flag or heading for the enemy flag (cos > 0.5, no nearer its own flag) it attacks, otherwise it hunts. The bots are dealt the roles the humans leave open; a bot that has to change must have held its role `DWELL_FRAMES` (900 = 15 s) and is never a carrier or an attacker about to take the flag. At a two-capture difference (`SCORE_SHIFT`) the trailing team moves one defender to attack and the leading team one attacker to defence, from the next reading on, and back when the gap closes. Nothing reacts to how the humans fare.
- **Attackers** fly keep-right lanes (x −lane on a +Z leg, +lane on a −Z leg, lanes 400 and 500, so opposing traffic passes 2 × lane apart) as a chain of rally nodes (`LANE_NODE_R` 250), then through the flag; inside `commitR` (300) of a flag that is home an attacker fights nobody. **Defenders** circle their own flag (radius 250) and fight only what comes within the leash of 600. **Hunters** patrol the middle and fly to an enemy carrier.
- A **carrier** (any role) flies home by the straight line through its own flag, alone and at full speed, with no targets, also under the artillery. A flag **falling or on the ground** draws the `CHASE_MAX` (2) nearest bots of each side within `CHASE_R` (900). Near an enemy carrier that does not fly alone, a bot's targets are the carrier's group (the carrier and enemy planes within `ESCORT_R` 300 of it). While a **human** carries, its attackers and hunters hold a loose formation behind it (the escort); defenders stay home.
- **Radio** (D-17): flag events queue lines as ids that the server sends as `RADIO { id, by, team }` with `id` one of `RADIO_IDS` (`took`, `lost`, `covering`, `returned`, `dropped`); the client renders the words from its own table (`src/mp/ctf.js` `RADIO_LINES`, English), so no text of the server's reaches a page. The same line is not said twice within 4 s.
- `npm run balance:ctf` (`tests/ctf-balance.mjs`) flies bots-only matches over seeds and reports the capture rates (about 13 s for 64 seeds with `-- --seeds 1..64`; use at least 32 to compare two settings). The numbers to turn are `ARENAS.islands.routes` and the constants at the top of `roles.mjs`.

**The carrier's visibility** (`src/mp/ctf.js`): the carried flag is a small flag behind the plane, the carrier trails ribbons in the flag's colour from its wing tips, and the flag's minimap marker rides with it under the carrier's name for both teams (a square at the pole or on the carrier, a ring while the flag is down). A falling flag has a canopy striped in its team's colour; one on the ground stands under a tall pulsing beacon.

### The Map (Phase 8, protocol v14)

A ctf room plays one of two arenas, both rows of `ARENAS` in `src/net/arena.js`: `islands` (above) and `bedroom` (a teenager's room flown by toy-scale planes: `src/sim/bedroom.js`, the numbers are in §7 "Phase 4 constants"). The choice is the room's **Map rule**:

- **`rules.map`** (ctf rooms only) is `'islands'` or `'bedroom'`; `HELLO.rules.map` takes the name or its index in `MODES.ctf.maps` (0 islands, 1 bedroom), `cleanRules` turns anything else, a name the table does not know included, into `'islands'`, and only the HELLO that creates the room is read. In a rotation room it is the **fifth number of the ctf step in the `rot` string** (`ctf.sl.tl.ts.mh.map`, so `ctf.....1` is a ctf step with every default on the bedroom); the room's own `HELLO.rules.map` is never read there. `MODES.rotation` lists no maps: the default rotation keeps its CTF step on the islands.
- **The always-open `ctf:lobby` plays the bedroom** (`LOBBY_RULES = { ctf: { map: 'bedroom' } }` in `src/net/protocol.js`, read by the server for the default room only, and for the default room's list row before it runs). Every other ctf room, and a room whose creator names no map or an unknown one, plays the islands.
- **An authored arena needs no World Manifest.** The server imports `src/sim/bedroom.js` and builds `createAuthoredWorld(arena)` (`server/world.mjs`) once per arena id for the room's life (`worldOf(room)`; the arena is `arenaOf(room)` = `arenaFor(modeOf(room), room.rules)`). A pure bedroom room is ready at creation: its sim, bots (9, as in any ctf room) and flags exist before the first player is placed, `WELCOME.world` is `'ready'`, it never sends `WORLD_NEED`, it ignores `WORLD_HASH` and `reconsiderWorld` never resets it (no upload token is ever issued, and the authored world would answer any upload with 409). A rotation room keeps its manifest world for its other steps and plays its bedroom ctf step over the authored world; slots, teams and the cycle table are not touched by the switch.
- **The descriptor.** `WELCOME.arena` and `MODE.arena` carry `arenaWire(arena)`: for the bedroom `{ id, floor, ceiling, flags (with y), starts, respawn, bounds, caution, softInset, groundMargin, patrolY, pickup, authored, solid, hash }`, no solids, routes, passages or landings. A client takes those from its own copy of the module and compares `arenaHash(ARENAS[id])` with `hash`; the islands travel as the whole row, as before.
- **The room shell is the wall.** `caution` is 0 and `solid` is true: a pose past the bounds is `DOWN { wall: true }` as before, and a pose the server accepted **inside a hard solid** (the floor, the walls, the ceiling, hard furniture) is `DOWN { solid: true }`: the server's own word and nobody's kill (`by`, `byTeam`, `bot` null), exactly like the wall. The test is a sphere of radius `SOLID_RECHECK_R` (1), two units smaller than the client's own crash test (3), so an honest client that crashed on its own screen is never downed for a pose it did not report inside. **The fan is never adjudicated for a human** (its ids `fan`, `fan.hub` and `fan.rod` are skipped: client-authoritative, like every crash) and **soft solids** (the mattress, the curtain, the plush toy) never down a human on the server. The pose bounds use the arena's own floor and ceiling (the room is 825 u tall), not `VALIDATION.minY` / `maxY`.
- **The flags** stand on the bed (y 115) and on the desk (y 247) from creation. A flag let go over furniture falls to the nearest of the room's eleven landing spots within `SLIDE_MAX` (150) or goes home; the match lifecycle (captures, limits, sudden death, the stalemate artillery) is the same code as on the islands.
- **The master hold, resolved (2026-10-13, Phase 8.1).** The reason `master` was held was a lobby no page could draw: a page on v14 that joined a bedroom room drew the islands under bedroom flags. With Phase 8.1 the page draws the room (then a greybox; `src/world/bedroom/look.js` since 2026-12), collides with it, and reaches it through the always-open lobby, the Create-room `Map` field, the link's `map=` and the rotation builder, so that reason is gone; the phase gate ran green on one tree (`npm run test:browser` 82 PASS, `npm run test:mp-browser` 84 PASS, `tests/bedroom-browser.mjs` 12 checks, `npm run test:mp` and `npm run test:sim`). **Whether to push `master` stays the owner's decision**: nobody has flown the room by hand yet (the feel items are listed in the Phase 8.1 summary), and a push puts the bedroom into the live lobby for every visitor. The one-value revert stays: `LOBBY_RULES.ctf.map = 'islands'` in `src/net/protocol.js` (a server restart; the always-open room then plays the islands again and the page needs no change). The player-facing `docs/multiplayer/game-modes.md` has its Map line (Phase 8.1).

### The Bedroom in the browser (Phase 8.1, the client half of v14)

- **Create-room's `Map` field** (`src/mp/rooms.js`): a real `<select class="mp-new-map">` for a capture-the-flag room, options built from `MODES.ctf.maps` in index order with labels from the fixed `MAP_LABEL` table (Islands, Bedroom; no wire value enters the markup). Its value is the **index**; the link carries `map=<index>` (`roomUrl`), `RULE_KEYS` in `src/net/net.js` lists `'map'` so it reaches `HELLO.rules.map` as a number, and the server's `mapOf` takes it (this corrects the Phase 8 note that the key was text: an index is what `mapOf` accepts). It defaults to Islands (assumption A4: the owner may change the default; the lobby stays the bedroom by `LOBBY_RULES` either way). A room row names the map from `rulesWire`'s `map` name through `MAP_LABEL` only (`'3 captures · 10 min · 5 v 5 · Bedroom'`; an unknown name shows nothing).
- **The rotation builder** (`src/mp/rotationBuilder.js`) shows the same field on every capture-the-flag step (`ruleControls('ctf').read()` returns `map` as a number), and `encodeRotation` writes it as the step's fifth number, the index, never the name (`ctf.3.10.5.10.1`). `DEFAULT_ROTATION` is untouched: its capture-the-flag step is cleaned to the islands.
- **The page follows the server's arena** (`syncWorld` in `src/mp/index.js`): on `online` and on every mode change, ahead of every other listener, the page enters the room when the step in force is capture the flag in an authored arena and `roomFor` accepts the descriptor (an own key of `ARENAS`, an authored row, this build's `arenaHash`), and leaves it otherwise. A refused room is never entered; the status chip says `⚠ out of date — reload the page` for the rest of the page's life. A plain room in an authored arena does not reload a joiner onto its seed (a rotation room still does). No `STATE` is sent while the room is held, between entering or leaving it and the next placement. While `roomHold()` is set, entering the room or leaving it, these functions stand still: `updatePhysics` applies no contact test, no altitude limit and no ground or boundary test; `resolveCollisions()`, `updateCivilianCollisions()` and `updateBasePerimeters()` return at once; and ctf.js's `updateArena()` hides its warning line and reads no wall off the plane. So a plane still standing at the other world's coordinates is not pulled down, crashed, destroyed at the islands' wall or counted as a death in the rotation's cycle row by any of them before its SPAWN (Phase 8.1 gap closure). These readers do not ask the hold: the searchlight sweep of `src/main.js` still reads the plane's x, z and, after a room is left, can alarm a base for 8 s off the held pose (that base's turrets fire faster meanwhile; the sweep itself reads no crash and no damage); the camera and the HUD draw the held pose; and ace missiles, boss hits and minion bites hurt the plane without asking the hold, but cannot act on a held pose in a mode a room can be swapped in (the reasons are in the header of `src/world/solidWorld.js`). Every authored room's footprint also lies inside the islands' safe band, checked by `dataInsideIslandsSafe` in `tests/solids.mjs` (`npm run test:sim`).
- **The client's contact shape and soft numbers** (`src/sim/planeContact.js`): the crash test uses `HUMAN` (`r` 3, `wingOut` ±6, `wingR` 2); touching something soft costs `SOFT_CONTACT` 8 HP at most once per 30 frames and cuts the speed to × 0.6. The server's pose re-check (`SOLID_RECHECK_R`, `server/server.mjs`) is radius 1, two units smaller than the client's 3.
- **The draw budget** of the greybox the room had until 2026-12 (it now costs about 20 draw calls and 60 000 triangles, most of them in the furniture), measured by `tests/bedroom-browser.mjs` (software GL): the cheapest of 30 frames in the room is 8 draw calls and 3072 triangles, against 462 and 156 756 for the islands alone.
- **`?bedroom`** (`src/debug/bedroom.js`, imported by `src/main.js` next to `?mp`): a developer page of the room with no bots and no match, in no menu (the start menu's Bedroom is the Toybox mission `?toybox=gamer`); a multiplayer page ignores it, the server's arena decides there.
- **The suite:** `npm run test:bedroom-browser` runs `tests/bedroom-browser.mjs` on a server of its own (port 0): the plain room, the rotation swap, the hold between a MODE and its SPAWN on a page that can crash (`bedroomLeaveHold`), the same hold when the next step is capture the flag on the islands (`bedroomLeaveHoldWall`: a plane held past the islands' wall is not downed by the page before its SPAWN, and is once the hold is released), the out-of-date refusal, the Create-room Map, the builder's Map, the pad and a touch layout. In `tests/browser-probes.mjs`, `bedroomEnterHold` reads the hold with a room in force (the plane inside the desk: downed with the hold released, flying with it set) and `bedroomHoldReaders` each function that can down the plane, on the islands and under a room, with the hold set and released. In `npm run test:sim`, `dataInsideIslandsSafe` (`tests/solids.mjs`) checks that every authored room's footprint lies inside the islands' safe band, with a control.

### Co-op wave run

`?mp=coop` (`MODES.coop`, `objective: 'waves'`, `match: 'waves'`). **What Co-op means now** (D-18): not the shared war with Ace Hunt any more but a **wave run** the server plays. The Freaky quest plot is single-player only; in multiplayer the host runs the boss wave and nothing else of Freaky mode (`QUEST` and `UNIT_SPAWN` are gone from the protocol).

**The wing.** Every human joins team 0, the **Wing** (`humanTeam: 0`, `teamNames: ['Wing', 'Enemy']`); the director fills team 0 with allied bots (`fill: [0]`; **none in a lone-wolf room**), and team 1 is the run's enemies, server bots made by `server/sim/waves.mjs` with no slot and no respawn. A co-op room's max humans is one team's size (5 on the default caps).

**The curve** (`src/net/coopRun.js`, every number in `COOP`): wave `w`'s budget in easy-units is `(2h + 1) × (1 + g × (w − 1)) ^ 1.15`, with `h` the humans present when the wave starts and `g` 0.30 / 0.38 / 0.46 for difficulty Normal / Hard / Expert (the difficulty steepens the same curve and nothing else); the wave before the last is 0.8 × lighter (the sawtooth before the boss). `composeWave` turns the budget into whole pilots: the share spent on aces grows from 0 at wave 1 to 35 %, on medium pilots from 20 % to 50 %, the rest buys weak ones; a pilot costs 1 (weak), 1.6 (medium) or 2.4 (ace). At most `maxEnemies` **12** fly at once; the rest of a wave waits and comes in, aces first, one for each enemy that falls (so 10 humans at wave 1 is 12 alive plus 7 queued). A wave appears 1500 from the wing's centre on one of four sides (north is +z, east +x) in an arc of ±35°, at most 1700 (0.85 of the map) from the middle; enemies are sized from the humans present when the wave starts, so a pilot who joins during wave 1 makes wave 2 bigger. The exponent is 1.15, not the 1.5 first proposed (measured fights follow a square law, power growing with the square of the head count; 1.5 would have made the enemy power of wave 8 about 41 times wave 1's, 1.15 makes it about 13.5 times).

**Waves and the breather.** A run is 5 to 8 waves (`wv`, default 6). A wave is cleared when nobody of it is in the air or waiting. Then a **breather** of `breatherMs` (20 s of match clock) starts; every living pilot can press **READY** (`MSG.READY`, a button in the wave banner or Enter) and when all are ready the next wave starts at once. Nothing is repaired between waves but by the **medkits** a cleared wave leaves: one per friendly pilot (humans and allied bots) on a ring of 40 round the point where the last enemy fell, at least 60 over ground or sea, taken within 25 by the first friendly plane to reach one; nobody takes two in a breather. The server says who took which (`WAVE kit`) and the taker's own page repairs itself in full. No kits follow the last wave.

**The pool.** The wing shares lives: 3 per human present at the start (4 in a **lone-wolf** room, `lw=1`: humans only, no allied bots) and one more after every wave cleared without a human loss. A human shot down in a wave takes one and respawns after the usual 3 s; at an empty pool it is **benched** (no respawn, `DOWN { spectate: true }`, its camera follows the nearest living pilot) until the breather, when everyone returns. A pilot who joins during a wave is benched too and flies at the breather; the pool grows by one for a wing larger than the run has had (leaving and rejoining is worth nothing); a lone joiner in an empty room flies at once. Only a wave takes lives; a death in the breather costs nothing, an allied bot's never does. The run is **lost** when nobody flies or is on the way back and the pool is 0 (a cleared wave beats a lost one in the same step).

**The ground objective.** Waves 3 and 6, never the last (so a 5- or 6-wave run has one, a 7- or 8-wave run two), also carry an enemy base: the standing hostile ground units of the World Manifest within 250 of the one nearest the point 1200 from the wing on the wave's side, at most the 6 nearest (plus any unit that protects one of them) and at least 2 (fewer: a plain wave). It has **no timer**; while one of its units stands the base calls two more enemies every 25 s (never more than 12 waiting), and the wave is cleared only when the wing and the base are both down. The allied bots bomb nothing but this base, only while their human is within 800 of a standing unit of it. **A documented limit (R7):** a destroyed unit never comes back on a client, so long-lived rooms (rotation rooms above all, whose TDM bots farm the bases too) run out of bases and play their objective waves as plain wings.

**The allies** (`createAllyObjective`, `server/sim/roles.mjs`): the wing's bots hold a loose formation on the nearest living human (offsets turned by its heading, 120 apart), search a lost target for 3 s, return to their place and fight what they see; with no human in the air they circle the wing's start. The enemies' chaser cap is `3 + difficulty` (`maxChasers`, `startSim`), where TDM's is 2.

**The boss wave** (COOP-04, D-25, D-33). The last wave is a Freaky boss. **The host's page flies it** (`src/mp/plot.js`: the one thing of a run the server does not simulate) and the server holds what the host reports:

- *Which boss:* drawn by the server from `BOSS_KINDS` (kaiju, kraken, serpent, zombot, phoenix: the sea and sky kinds any host can place near its own plane).
- *How strong:* a level-independent `maxHp = def.hp × (1 + 0.5 per extra human)` (`BOSS_RULES.hpMulPerHuman`, from the humans present when the wave starts; `WAVE.hpMul`), passed to the host's `spawnBoss` through its hp / maxHp options, whatever the host's level, and it never escapes.
- *The escort wing:* `min(4, 1 + humans)` average enemy pilots (`BOSS_RULES.escortMax`) fly with it on the wave's arc, counted in the wave's `tiers`, `alive` and `queued`. They give the allied bots something to fight, because **the allied bots cannot hurt a host-run boss**. The escort is **optional for the win**: shooting it all down clears nothing.
- *The record:* the server holds `{ kind, hp, maxHp }` from the host's `BOSS` reports and relays its own numbers (see the `BOSS` row in §7). A defeat counts only in the boss wave, when the HP it held was at most 40 % of `maxHp` (`defeatHpFrac`) within the last 5 s (`defeatWindowMs`); then the run is won and the server pays `COOP_XP.boss` (300) to every human present; the boss's own XP is never relayed. A defeat that does not count is dropped and the host is told to bring the boss back (`HOST { boss }` to the host alone).
- *Host handover:* when the host leaves, the next host gets the boss as the server holds it (`HOST.boss`, `WELCOME.boss`) and spawns it again at exactly that HP (a phoenix that has risen once does not rise again: `reborn`).
- **Known limits (stated, not hidden):** the host's page flies the boss, so the first `maxHp` the server accepts is the host's word (bounded by `BOSS_RULES.hpMax`); the allied bots cannot hurt it; the boss never leaves by itself; a pilot benched or joining during the boss wave watches until the run ends; the K key (`bossSummon`) still works on a co-op host's page.

**The grade** (`gradeRun`): 100 points a normal wave cleared, 200 for the boss, up to 100 for tempo (the whole 100 at no time, none at `parMsPerWave` 90 s a wave; a finished run only), minus 40 for every pool life used. The grade is the share of the maximum `100 × (waves − 1) + 300` at **0.9 (S, which also needs a run with no life used) / 0.75 (A) / 0.55 (B) / 0.35 (C)**, else D; a retried run is capped at B. XP (`COOP_XP`): a cleared wave pays every human present `50 × w`, the boss 300 (a five-wave run pays 50, 100, 150, 200, 300), a won run the win bonus on top.

**The vote.** Under the results of a run **lost in wave 2 or later** (a retry of wave 1 would be the same run with a capped grade; a run cut off by the time limit names no wave) a box asks *Restart from wave 1* or *Retry wave n* (`MSG.VOTE`, `VOTE_OPTIONS`; keys 1 and 2). One vote per human, the last counts, a leaver takes its vote along; when the results end, **more than half** of the humans then present for retry starts the next run at the lost wave with a **fresh pool** (sized as at wave 1), the waves before it counted as cleared and the grade capped at B; anything else is a fresh run from wave 1. The tally travels as `WAVE.vote`; the next warmup and live carry `MATCH.retry`. A rotation room holds no vote.

**The career.** A finished run is recorded in the pilot's career (`stats.coop.best`: the best grade for each run length, 5 to 8, with a lone-wolf mark; the Pilot tab's *Co-op runs*) and counts as a match.

### Rotation

`?mp=rotation` (`MODES.rotation`, `rotation: true`): **one room that cycles through steps**. `room.cur` names the mode in force (the server's `modeOf(room)` reads that row, the client's `curMode()`); `room.mode` stays `'rotation'` for the room's key, its list row and its World Manifest. A plain room has no `cur`.

- **Steps.** By default TDM → capture the flag → co-op, each with its own mode's defaults. A creator may arrange up to **6** steps of those three modes (`STEP_MODES` = tdm, ctf, coop; `MAX_STEPS`) and set each step's rules, as the `rot` string (`src/net/rotation.js`): steps joined by `,`, a step is its mode and its numbers joined by `.`: `mode.sl.tl.ts.mh` for tdm and ctf (tl in minutes), `coop.wv.lw.df.ts.mh`; an empty number takes the default (`ctf...5`) and trailing empty numbers may be left off (`tdm`). Example: `tdm.30.8,ctf.3.10.5,coop.7.1.1` (a 30-kill 8-minute TDM step, a 3-capture 10-minute CTF step with five pilots a team, a seven-wave lone-wolf Hard co-op step). A string longer than `ROT_MAX_CHARS` (200), with more than 6 steps, a step whose mode is not in `STEP_MODES` or a step with more numbers than its mode has is **refused whole** and the room runs the default rotation (the page does not send a `rot=` over 200 characters at all). Every number that is read goes through `cleanRules` for its step's mode.
- **The switch.** When a match's results end the room moves to the next step (after the last, the first), in `switchStep`: the index; **`resetForMode`** (the old step's state is torn down in one place: the flags, the bots' objective layer, the wave run with whatever was voted or decided, the held boss, every human's per-life flags, and the whole sim; each old bot leaves with `BOT_DOWN gone`); `cur`, the rules and the team size from the new step; the humans' teams; `setupMode` (the flags of a ctf step); `startSim` (the sim and the director from the new row: arena, level cap, chaser cap, fill); `MODE` to the room; then the warmup. **Slots never change.** The world, and its manifest, is the same for the whole session.
- **Teams.** Red and Blue carry over between team steps (`room.rot.home`, written when a pilot first gets a team in a team step, so two team steps in a row change nobody's team); a co-op step puts everyone on the Wing and the next team step gives each pilot its team back; a pilot who joined during a co-op step goes to the team with fewer humans (Red on a tie).
- **The cycle.** Every human has a cycle row `{ k, d, caps, rets, waves, pts }` that adds up across the steps (`CYCLE_POINTS`: a kill 1, a capture 5, a return 2, a cleared wave 3, the boss 10, a team's match win 5, a won run 10). The last step's results carry the cycle (`MATCH end cycle`: its number, the rows, the winners, the bonus) and last `MATCH.cycleMs` (10 s) longer: the **cycle winner screen**. Winners are every pilot tied on the most points (nobody when nobody scored); each gets `CYCLE_BONUS_XP` (500), which the **client** commits once per cycle (`commitCycle`; the server never pays it, because nothing pays outside a live match). Then the next cycle starts with an empty table. A pilot who leaves takes its row; one who rejoins is a newcomer (rows and team memory are keyed by connection id).
- **D-38 by expiry.** The default `lobby` rotation room expires like any room, 30 s after its last player leaves; its list row stays and the next joiner starts it afresh at step 1 on that joiner's seed. There is no in-place reset.
- **The map.** A rotation room's world is generated once with the arena's keep-out, so **every step flies on the keep-out map** (the same `?seed=` is another map than a TDM room's), and the bases are armed in every step but capture the flag.
- **Limits stated.** No vote is held after a lost co-op step: the room moves on. A rotation room's **human limit follows the current step** (10 in a default TDM or CTF step, 5 in the co-op step; nobody is dropped at a switch, the director fills what is left). The page draws the **first arena it meets**: the flag poles and the wall are built once from the first arena object and shown again at each ctf step (only one arena exists today). The TDM bots of earlier steps use up the map's bases (R7).
- **The page.** `net.js` stores the step (`net.cur / step / steps / arena / rules / cycle / cycleN`), `src/mp/modeState.js` fans `MODE` out (`onModeChange`), and each module resets itself at a switch: the flags, the wall and the masts leave the solid obstacles, the wave run and medkits, the vote box, remote planes and effects, the nemesis callout. The page applies the step's rules at WELCOME and at MODE (`applyStepRules`: level cap, `hostileFire`), shows *Next up: <mode>*, a **Cycle** section on the Tab scoreboard, and the room list reads *now: Capture the flag · 2 of 3*.

**What a page receives at a switch**, in order: `BOT_DOWN gone` for every old bot; for a capture-the-flag step a `FLAG` reset (from `startSim`, before `MODE`); `BOT_ROSTER` with the new bots; **`MODE`**; `SCORE` (reset); `SPAWN`; a `FLAG` reset (capture the flag); `MATCH` warmup; then, when the warmup ends, `SCORE`, `MATCH` live and, in co-op, `WAVE` and `BOT_ROSTER`. A handler that clears bots on `MODE` must not lose the roster that arrived just before it.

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
| Server bots (TDM, capture the flag, co-op, rotation): position, HP, tier, level, XP, their bullets, missiles and bombs | **The server**: `room.sim` and `room.director` (`server/sim/`). They keep flying when the host leaves | Yes |
| The flags of a capture-the-flag step: state, carrier, the falling flag's numbers, the stalemate clock | **The server**: `room.flags` (`server/sim/flags.mjs`), stepped on the match clock | Yes |
| The co-op wave run: the wave, the queue, the pool, the bench, the medkits, the base, the grade's inputs, the vote | **The server**: `room.run` (`server/sim/waves.mjs`), `room.votes`, `room.nextRun` | Yes |
| The run's boss: kind, HP, max HP | **The server holds the record** (`room.boss`) from the host's reports; the **host's browser** flies the boss | Yes, and the boss goes with the host unless the server hands it on (`HOST boss`) |
| A rotation room's steps, its step, each human's team memory and the cycle table | **The server**: `room.rot` (`{ steps, idx, home, cycle }`), `room.cur` | Yes |
| A pilot's best co-op grade per run length, its cycle winner bonus | The pilot's own browser (`stats.coop.best` in the career save; `commitCycle` in `src/mp/careerLink.js`) | No, it is the pilot's save |
| Who last hit each player (kill credit for bots) | The server's last-hit record (`combat.lastHitBy`, 10 s) | Yes |
| Ace Hunt aces in pvp | The **host's browser** (`src/mp/bots.js`, `src/entities/rival.js`), until they move to the server in a later phase | Yes, and also when the host leaves |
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

**Phase 3: Co-op and bots ✅ (first version; Co-op itself was redefined in Phase 4 as the wave run)**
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
- [ ] pvp Ace Hunt aces are still run by the host (a later phase; co-op no longer has them since Phase 4).

**Phase 4: Capture the flag, co-op waves and rotation (protocol v13) ✅** (eleven plans; its decisions and checks are kept in `docs/legacy/phases/04-capture-the-flag-co-op-waves-and-rotation/`)
- [x] 04-01 Capture the flag, the tracer: a server-owned flag engine on the match clock, arena numbers as data (`src/net/arena.js`) sent in WELCOME, flags drawn on every screen, the keep-out map and silent bases.
- [x] 04-02 The flag's life after a carrier goes down: the parachute, mid-air catch, return, 30 s home.
- [x] 04-03 The arena and the stalemate: the ±800 × ±1000 bounds with a hologram wall and TURN BACK, and artillery after 60 s of both flags carried.
- [x] 04-04 CTF bots: roles over the shared brain's hooks (`server/sim/roles.mjs`), radio ids, `npm run balance:ctf`.
- [x] 04-05 Co-op becomes the wave run, the tracer: allied bots and humans on the Wing, the shared curve (`src/net/coopRun.js`), waves, breather, grade; the quest plot leaves multiplayer.
- [x] 04-06 The run's pressure: the shared pool and bench, medkits, READY, the ground objective, the allies' formation.
- [x] 04-07 The boss wave: host-run, server-held, level-independent HP, an escort wing, handover at its HP, server-paid XP.
- [x] 04-08 After the run: the retry vote, the career's best grades, the Create-room fields for CTF and co-op.
- [x] 04-09 The rotation room on the server: `room.cur`, the `rot` steps, `switchStep` / `resetForMode`, teams and the cycle table.
- [x] 04-10 The rotation room on the client: following `MODE` without a reload, the Cycle tab and winner screen, the block builder.
- [x] 04-11 These docs and the phase's full gate.
- [ ] Open for the Phase 4 playtest and the owner's nod: see §8 (the co-op level cap, the vote box's reach by pad, wave pacing, the assumptions listed there).

**Phase 8: The bedroom CTF map, headless (protocol v14)** (seven plans, decisions and checks in `docs/legacy/phases/08-bedroom-ctf-map/`; Phase 8.1 draws it and Phase 8.2 dresses it)
- [x] 08-01 to 08-05 The solid-volume engine and the greybox room, the bots' flight round furniture, routes and the fan gate, the flag landing spots and the balance gate, the Map rule and protocol 14.
- [x] 08-06 The server plays the map: `arenaOf` / `worldOf`, the authored room, the pose re-check, the descriptor on the wire (§3 The Map).
- [ ] 08-07 The phase's full gate.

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
npm run test:mp         # server checks (tests/mp-server.mjs: rooms, World Manifest, POST /world, PvP, server bots, unit HP, score, the flag engine, the arena and artillery, the co-op wave run with its pool, boss and vote, the rotation room)
                        #   then headless room-sim checks (tests/mp-sim.mjs: bot tiers, chaser cap, fixed steps, hit validation, bot fire, farming)
npm run test:mp-browser # two headless players: team deathmatch against server bots (badges, kills, ramming, host leave, tracers, farming), capture the flag, the co-op wave run and the rotation room, and shared aces
npm run test:bedroom-browser # the bedroom in the browser: the page's world swap, the Map field and the builder's map (a server of its own, about three minutes)
npm run balance:ctf     # not a gate: capture rates of bots-only CTF matches over seeds (tests/ctf-balance.mjs)
npm run balance:waves   # not a gate: the wave curve flown by bots (tests/wave-balance.mjs); it has no boss and counts the escort's defeat as the win
npm run test:browser    # single-player browser tests, including the golden aceTrace
```

Every suite runs on Node.js 24. The browser tests need a Chromium-based browser (`BROWSER_PATH`, e.g. the installed Chrome).

## 7. Reference

**URL parameters** (multiplayer branch; [game-modes.md](docs/multiplayer/game-modes.md) has every address):

| Parameter | Meaning | Default |
|---|---|---|
| `?mp=tdm` | Enable multiplayer in that mode (`tdm`, `ctf`, `pvp`, `coop`, `skies`, `rotation`) on the server that served the page — or, on GitHub Pages, on `PUBLIC_SERVER` (empty until the owner sets it; see §3). A bare `?mp` means `tdm`. Without `room=` the room picker comes first. The multiplayer server sends its bare address to `?mp=tdm` (or, with `--client-url`, to Pages with `mp=wss://<host>/`). | Off (on when served by the multiplayer server) |
| `?sp` | Force single-player on the multiplayer server | – |
| `?mp=wss://host/` | Connect to that server, from any page (Pages included); it always wins | – |
| `room=` | Room name, `[a-z0-9_-]`, up to 24 characters | `lobby` |
| `name=` | Your callsign, up to 16 characters | Remembered, or a random one; change it with **Callsign** in the menus |
| `mode=` | Same as the `?mp=` value, when `?mp=` holds a server address | `tdm` |
| `?mp=ctf` | Capture the flag (§3): the same address forms as the other modes, `&room=` to pick a room | – |
| `?mp=coop` | Co-op, **redefined in Phase 4**: the wave run (§3), no longer the shared war with Ace Hunt | – |
| `?mp=rotation` | The rotation room (§3): TDM → CTF → co-op by default, or the steps of `rot=` | – |
| `sl=` `tl=` `ts=` `mh=` | A new room's rules (the Create-room dialog writes them): score limit (captures in CTF), time limit in minutes (0 = none), pilots per team, max humans. Sent as `HELLO.rules`; the server reads them only when that HELLO creates a non-default room, and clamps them (§3 Room rules) | The room's defaults (a mode row may carry its own: CTF 3 / 10 min) |
| `map=` | A new capture-the-flag room's arena by index in `MODES.ctf.maps`: `0` Islands, `1` Bedroom (the Create-room dialog's Map field writes it; read like `sl=`, only from the HELLO that creates a non-default room) | Islands |
| `?bedroom` | Developer page: the bedroom with no bots and no match (`src/debug/bedroom.js`); ignored on a multiplayer page | – |
| `wv=` `lw=` `df=` | A new co-op room's run: waves (5 to 8; 4 is 5, 9 is 8), lone wolf (`1` = humans only, one more life each, no allied bots) and difficulty (0 Normal, 1 Hard, 2 Expert). Read only for a co-op room, only from the HELLO that creates it | 6 waves, not lone wolf, Normal |
| `rot=` | A new rotation room's steps as one string (`src/net/rotation.js`, §3 Rotation), at most 200 characters or it is not sent; refused whole by the server when it is invalid | TDM → CTF → co-op, each with its mode's defaults |

**`MATCH`** (S→C, match modes, at every phase change): `{ phase: 'warmup' | 'live' | 'sudden' | 'end', left, scoreLimit, timeLimitMs }` — `left` is the ms left in this phase, or null when it has no limit (a live match without a time limit). `'end'` adds `winner` (TDM and CTF `0 | 1 | null`, PvP a pilot key `'p<id>'` or null), `reason` (`'score' | 'time' | 'sudden' | 'draw'`), `score` and `stats` (the final kills/deaths). `WELCOME.match` is the current phase message (null in Shared skies), with `scoreLimit` and `timeLimitMs` beside it. The Phase 4 additions to it are in the v13 table below (`kind: 'run'`, `retry`, `cycle`).

**Room rules on the wire (Phase 3, additive; protocol 13 adds the co-op and rotation fields):** `HELLO` may carry `rules: { sl, tl, ts, mh }` (read only on the HELLO that creates a non-default room; protocol 13 adds `wv, lw, df` for a co-op room and `rot` for a rotation room) and `nem` (the pilot's nemesis callsign); `WELCOME` adds `rules: { scoreLimit, timeLimitMs, teamSize, maxHumans }` (a co-op room's also `waves, loneWolf, difficulty`).

**Pilot identity on the wire (Phase 3, additive):** `HELLO.pilot: { rank, paint, decal, title, trail }` (the career's look); the server's cleaned copy travels in `JOIN.pilot` and `WELCOME.players[].pilot` (rank 1..20, catalog ids only; §3 Pilot identity).

**Messages** (`src/net/protocol.js`, `PROTOCOL_VERSION` 14): `HELLO` · `WELCOME` · `REJECT` · `JOIN` · `LEAVE` · `HOST` · `STATE` · `SNAP` · `CORRECT` · `DOWN` · `SPAWN` · `FIRE` · `HIT` · `UNIT_HIT` · `WORLD` · `BOT` · `BOT_HIT` · `BOT_FIRE` · `BOT_DOWN` · `BOT_ROSTER` · `WORLD_HASH` · `WORLD_NEED` · `WORLD_OK` · `WORLD_BAD` · `SCORE` · `MATCH` · `MODE` · `FLAG` · `RADIO` · `WAVE` · `READY` · `VOTE` · `XP` · `BOSS` · `BOSS_HIT` · `MINION_ACT` · `EVENT` · `ACTION` · `PING` · `PONG`. Each is documented where it is defined. A client with another version is turned away with `protocol N ≠ server 14 — reload the page`. The old plot messages `QUEST` and `UNIT_SPAWN` were **removed** (the quest plot is single-player only); protocol 13 changes what co-op means, so an older client must reload; protocol 14 adds the Map rule and the arena descriptor (below), and the same rule applies.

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

**What protocol v13 added or changed** (capture the flag, the co-op wave run, the rotation room; the full text of each is the comment at `MSG` in `src/net/protocol.js`):

| Message | v13 shape and rule |
|---|---|
| `FLAG` | S→C (ctf) `{ now, flags: [{ team, state: 'home' \| 'carried' \| 'falling' \| 'ground', by?, p }], stalemate, ev?, flak? }`. Sent on every flag event, on a reset (no `ev`: a fresh match, the terrain arriving) and as `WELCOME.ctf` (without `ev`). `now` is the flag engine's clock in match-clock ms (not `t`: that key is the message type), standing still while the room is empty. `ev: { type: 'pickup' \| 'capture' \| 'drop' \| 'return' \| 'landed' \| 'catch', team, by, byTeam, reason? }`: `team` is the flag's, but for a capture the team that scored; a `return` with `by` null is the 30 s timeout, with `reason: 'outside'` a flag released beyond the caution line. `by` is `'p<id>'` for a human and the bot's id for a server bot. A `falling` flag also carries `p0, t0, vy, floor` (§3). `stalemate`: null, or `{ since, next }` on the same clock while both flags are carried. `flak: [{ key, p, n }]`: the artillery just fired, a burst to draw at `p` round each shelled carrier, the n-th from 0; such a FLAG has no `ev`. No client message ever claims or drops a flag |
| `RADIO` | S→C (ctf) `{ id, by?, team }`: a server bot's radio line about a flag event. `id` is one of `RADIO_IDS` (`took`, `lost`, `covering`, `returned`, `dropped`), `by` the bot's name on the roster, `team` the speaker's. Ids only: the words are the client's own table, so no text of the server's reaches a page, and an id not in the list is never sent or shown |
| `WAVE` | S→C (co-op) the wave run, on every change and as `WELCOME.run`: `{ w, of, state: 'wave' \| 'breather' \| 'won' \| 'lost', left?, kind: 'wing' \| 'ground' \| 'boss', from: 'north' \| 'south' \| 'east' \| 'west', tiers: { hard, medium, easy }, alive, queued, pool, livesUsed, ready: ['p<id>'], spectating: ['p<id>'], revive?: ['p<id>'], kits: [{ id, p }], kit?: { id, by }, boss?, hpMul?, escort?, objective?: { ids, left, total, side }, reinforce?: n, retried?: true, vote?: { restart, retry, humans } }`. `left` is the breather's ms still to go; `kit` says that pilot just took that kit (its own page repairs, the only thing that does); `objective` is the ground wave's base (unit net ids, how many stand, the side it lies on from the wing); `reinforce` that the base just called n more enemies; `vote` (state `'lost'`, after the MATCH end) the tally of the humans present. In the boss wave `boss` is a `BOSS_KINDS` member, `hpMul` the HP factor and `escort` the escort wing's size (counted in `tiers`, `alive`, `queued`) |
| `READY` | C→S (co-op) `{}`: this pilot is ready for the next wave. Breather only, one per pilot, from a living one; the breather ends when every living human is ready |
| `VOTE` | C→S (co-op) `{ v: 'restart' \| 'retry' }` (`VOTE_OPTIONS`): under the results of a run lost in **wave 2 or later**, one vote per human, the last counts, a leaver's goes with it. When the results end, more than half of the humans then present for `retry` starts the next run at the lost wave with a fresh pool, the waves before it counted as cleared and a grade of B at most; anything else is a fresh run from wave 1. Nothing is counted in a rotation room (the message is dropped) |
| `MODE` | S→C (rotation) `{ cur, rules (the step's, `cleanRules` shape), wire (`rulesWire` of them), teams: [[id, team]], step (1-based), steps, arena: object \| null, teamNames? }`: the room switched to its next step. Every client re-wires its mode modules, takes its team and resets its per-mode state. The order around it is in §3 Rotation. A page drops a `MODE` with an unknown mode, `rotation` as a step or no team list |
| `HOST` | Adds `boss?: { kind, hp, maxHp, reborn? }`: the run's boss as the server holds it while the boss wave flies; the new host spawns it again at exactly that HP (`reborn: true`: a phoenix that has risen once does not rise again). Everyone gets it, only the host acts. The server also sends it to the host alone, with the host's own id, when it refuses a reported defeat or the boss has vanished: bring it back at the HP held |
| `BOSS` | host→others `{ s, fx, m, ev, hits }` (10 Hz) as before, but **checked before it is relayed**: `s` must carry a string `kind` (in a co-op room one of `BOSS_KINDS`, and in the boss wave the run's own boss; in PvP a string of at most 16) and finite `hp` and `maxHp`, or the whole message is dropped. The server holds `{ kind, hp, maxHp }`: `maxHp` as first reported (1 … `BOSS_RULES.hpMax`), `hp` rounded, 0 … `maxHp` and never above the value held (but for a phoenix's one `reborn`), and relays the numbers it holds, not the host's. In a co-op room `s.xp` is not relayed, and `ev` `'defeat'` counts only in the boss wave when the HP held before the message was at most `defeatHpFrac` (0.4) × `maxHp` within the last `defeatWindowMs` (5 s): the run is then won and the server pays `COOP_XP.boss` to every human. A defeat that does not count is not relayed; in the boss wave neither is an `s` of null without one (the others keep their boss) and the host is told to bring the boss back (`HOST boss`). A record lives one wave at most |
| `BOSS_HIT` | C→host `{ dmg, w }` as before, now budgeted: at most 300 a message and, per shooter, `BOT_HIT_BUDGET_PER_S` a second; the host receives `{ from, dmg, w }` |
| `DOWN` | S→C adds `wall: true` (ctf: the pose the server accepted lies past the arena's hard bounds) and `flak: true` (ctf: the stalemate's artillery has dealt this carrier its whole max HP). Both are the server's own word, sent for a player still flying, and nobody's kill (`by`, `byTeam`, `bot` null, whatever hit that pilot before; no credit for either). `spectate: true` (co-op): no respawn follows, because the pool is empty or the pilot joined during a wave (then `by`, `byTeam`, `bot` are null and it was never flying); it comes back at the breather |
| `BOT_FIRE` | Adds `{ dmg, w: 'flak', bot: 'ARTILLERY', team: null }`: the server's own artillery on a shelled carrier (ctf). Flares do not stop it and it is nobody's kill |
| `WELCOME` | Adds `arena` (the mode's arena object, ctf and rotation: `{ id, flags, starts, bounds, caution, pickup, keepOut, routes }`; absent, not null, where the mode has none), `ctf` (the flags as in `FLAG`, without `ev`), `run` (the wave run as in `WAVE`, once it has started), `boss?: { kind, hp, maxHp }` (while the boss wave flies). A rotation room's WELCOME also has `cur` (the step's mode; `mode` stays `'rotation'`), `step` (1-based), `steps` (how many), `cycle` (the cycle table so far, `{ 'p<id>': { k, d, caps, rets, waves, pts } }`) and `cycleN` (the cycle's number); its `rules`, `team`, `arena`, `ctf`, `run`, `scoreLimit` and `timeLimitMs` are the current step's |
| `MATCH` end | A wave-run room's end (co-op): `winner` null, `reason: 'won' \| 'lost' \| 'time'`, `kind: 'run'`, `won`, `grade` (S … D), `points`, `waves`, `cleared` (normal waves, 0 … waves − 1), `bossCleared`, `livesUsed`, `ms` (the run's match-clock time), `loneWolf`, `difficulty`, `retried`, `lostWave` (the wave the wing was lost in, for reason `'lost'`; null for a won run and for one cut off by the time limit); `xp.win` is the win bonus of a won run. A wave-run room's `warmup` and `live` carry `retry: n` (2 … 8) when the run about to start begins at wave n. A rotation room's **last step's** end adds `cycle: { n, rows, winners, bonus, ms }` and `cycleMs` (= `cycle.ms`): `winners` are the keys tied on the most points (`[]` when nobody scored), `bonus` the XP of each winner (`CYCLE_BONUS_XP`, 0 without one), and the end's `left` covers `resultsMs + cycleMs`; the client commits the bonus once per `ep` and `n`. A one-step rotation sends it after every match |
| `SCORE` | Adds, in a rotation room, `cycle` (every human's cycle row, humans only) and `cycleN`, on every SCORE (`scoreMsg`) and in `WELCOME`. Points for a cleared wave, the boss and a match's end change rows with no SCORE of their own. A co-op room has no team score to show |
| `HELLO` | `rules` adds `wv, lw, df` (co-op) and `rot` (rotation), read only from the HELLO that creates the room (§7 URL parameters) |
| `QUEST`, `UNIT_SPAWN` | **Removed.** The Freaky quest plot is single-player only; no multiplayer page is the quest authority. `BOSS`, `BOSS_HIT` and `MINION_ACT` stay for the host-run boss (the co-op boss wave and PvP's host) |

**What protocol v14 added or changed** (the bedroom arena and the Map rule; the full text is the comment at `MSG` in `src/net/protocol.js`):

| Message | v14 shape and rule |
|---|---|
| `HELLO` | `rules.map`: `'islands'` or `'bedroom'` (ctf rooms), or its index in `MODES.ctf.maps`; anything else is the islands. Read only from the HELLO that creates a non-default room (the default `ctf:lobby` takes `LOBBY_RULES`: the bedroom). A rotation room's map is the fifth number of its ctf step in `rules.rot` (`ctf.sl.tl.ts.mh.map`, 0 islands / 1 bedroom): `encodeRotation` writes numbers only |
| `WELCOME` | `rules.map` on every ctf room's rules (the islands included). `arena` is now the descriptor: the islands row as it was, or for the bedroom `{ id, floor, ceiling, flags (each with y), starts, respawn, bounds, caution: 0, softInset, groundMargin, patrolY, pickup, authored: true, solid: true, hash }` with no solids, routes, passages or landings; `hash` is `arenaHash` of the whole row (8 lowercase hex). `world` is `'ready'` at once for an authored room |
| `MODE` | `arena` likewise (the step's descriptor, or null), `rules.map` and `wire.map` for a ctf step |
| `DOWN` | S→C adds `solid: true` (ctf, authored arena): the pose the server accepted lies inside a hard solid. Like `wall`, the server's own word and nobody's kill; never sent for the fan or a soft solid |
| `WORLD_HASH` | Ignored by an authored room (no `WORLD_OK`, `WORLD_BAD` or `WORLD_NEED` is sent for it) |
| `GET /rooms` | `rules.map` on ctf rows (`rules: { sl, tl, ts, mh, map }`, the name); the default ctf row says `bedroom`, also before the room runs |

**HTTP endpoints** (same port as the game):

| Endpoint | What it does |
|---|---|
| `GET /health` | Uptime, rooms, players, world mismatches (JSON) |
| `GET /rooms` | The room list for the room picker: `{ rooms, modes, caps }`. Each row has `mode, label, room, players, bots, max` (the room's max humans), `rules: { sl, tl, ts, mh }` (tl in minutes, 0 = none; a co-op row's also `wv, lw, df`), `running` and `isDefault`; a rotation row adds `cur` (the step's mode), `step` (1-based) and `steps` (how many), and its `rules`, `max` and `bots` are the current step's (it carries no list of the steps' modes); `modes` lists every `MODES` key; `caps` is the server's `{ teamSize, humans }` maximum per room |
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

**Phase 4 constants** (copied from the modules at the time of writing; the module wins if they ever disagree; the defining module in brackets):

| Constant | Value | What it does |
|---|---|---|
| `CTF_XP` (`protocol`) | capture 200, return 50, carrierKill 50 | Personal match XP of capture the flag (`payXp` 'objective') |
| `COOP_XP` (`protocol`) | wave 50, boss 300 | A cleared wave pays every human present `wave × its number`; the last wave pays `boss` instead |
| `CYCLE_BONUS_XP` (`rotation`) | 500 | The XP bonus of every cycle winner; the client commits it once per cycle |
| `CYCLE_POINTS` (`rotation`) | kill 1, capture 5, return 2, wave 3, boss 10, win 5, run 10 | What a human's cycle row earns |
| `MATCH.cycleMs` (`protocol`) | 10 000 ms | How much longer a rotation room's last step keeps its results up (the cycle winner screen); the server's `match` option overrides it |
| `BOSS_KINDS` (`protocol`) | kaiju, kraken, serpent, zombot, phoenix | The pool of the co-op boss wave (the sea and sky kinds); the owner has deferred which boss it should be: edit this list |
| `BOSS_RULES` (`protocol`) | hpMax 100000, defeatHpFrac 0.4, defeatWindowMs 5000, hpMulPerHuman 0.5, escortMax 4 | The most HP a held boss ever has; a reported defeat counts at or under 40 % of `maxHp` within 5 s; the boss's HP is `base × (1 + 0.5 × (humans − 1))`; the escort wing is `min(escortMax, 1 + humans)` average pilots (0: none) |
| `VOTE_OPTIONS` (`protocol`) | `restart`, `retry` | What a pilot may vote for under a lost run's results |
| `RADIO_IDS` (`protocol`) | took, lost, covering, returned, dropped | The only radio lines the server may send; the words are `RADIO_LINES` in `src/mp/ctf.js` |
| `ARENAS.islands` (`arena`) | flags (0, −650) / (0, 650); starts back 120, abreast 40, y `groundLevel + 95`; respawn radius 200, dy 20, yaw 0.4; bounds x 800, z 1000; caution 150; pickup r 45, above 40; keepOut 400; routes attack lanes [400, 500] commitR 300, defend radius 250 leash 600, hunt (0, 0) radius 250 | The capture-the-flag arena as data; sent to clients in `WELCOME.arena` / `MODE.arena` |
| `RULES.keepOut`, `RULES.hostileFire` (`src/game/rules.js`) | `[]` / `true` by default | The flag sites the generator keeps bases out of (ctf and rotation rooms set the arena's two disks of 400) and whether hostile units shoot the local player (false while the room's mode in force is ctf) |
| `GROUND_RETURN_MS` (`flags`) | 30 000 ms | A flag left on the ground goes home this long after its landing |
| `FALL_S`, `FALL_MIN` (`flags`) | 25 s, 4 units/s | The parachute: down in about 25 s from any height, never slower than 4 units a second |
| `STALEMATE_MS`, `FLAK_PERIOD_MS`, `FLAK_DAMAGE` (`flags`) | 60 000 ms, 3000 ms, [8, 12, 16, 20, 24, 28, 32, 36, 40] | Both flags carried this long, then a burst on each carrier this often, harder each time (the last value repeats). The server downs a carrier whose total reaches its max HP |
| `COOP` (`coopRun`) | minWaves 5, maxWaves 8, defaultWaves 6; poolPerHuman 3, loneWolfPoolBonus 1; breatherMs 20 000; maxEnemies 12; tierCost easy 1 / medium 1.6 / hard 2.4; growth [0.30, 0.38, 0.46]; countExponent 1.15; preBossFactor 0.8; spawnDist 1500; reinforceMs 25 000, reinforceCount 2; objectiveReach 1200, objectiveRadius 250, objectiveMinUnits 2, objectiveMaxUnits 6; kitRadius 25; parMsPerWave 90 000 | Every tunable of the wave run; the `waveCurveTable` check in `tests/mp-sim.mjs` pins the curve and is edited with it |
| `KIT_RING`, `KIT_LIFT`, `KIT_MAX`, `ARC`, `EDGE` (`waves`) | 40, 60, 16, ±35°, 0.85 × `MAP_BOUNDARY` = 1700 | The medkits' ring and lift over the ground, kits at most, half the arc a wave spreads over, how far out an enemy may appear |
| maxChasers (`roomSim`, set in `startSim`) | co-op `3 + difficulty`; elsewhere `MAX_CHASERS` 2 | How many bots may newly take the same human |
| `STEP_MODES`, `MAX_STEPS`, `ROT_MAX_CHARS` (`rotation`) | tdm, ctf, coop; 6; 200 | The modes a rotation may cycle through, how many steps, the longest `rot` string that is read |
| Roles: `R_DEF`, `INFER_EVERY`, `CONFIRM`, `DWELL_FRAMES` (`roles`) | 350; 300 frames (5 s); 2; 900 frames (15 s) | A human this close to its own flag defends; a human's role is read this often and counts after 2 equal readings; a bot keeps a role at least this long |
| Roles: `ESCORT_R`, `CHASE_MAX`, `CHASE_R`, `HUNT_CARRIER_R`, `DEFEND_CARRIER_R`, `SCORE_SHIFT` (`roles`) | 300; 2; 900; 1200; 900; 2 | The carrier's group, the chasers of a loose flag per side and how near they must be, how far a hunter or defender reacts to a carrier, the capture difference that moves one bot of each team |
| Roles: `LANE_NODE_R`, `ATTACK_RADIUS`, `COMMIT_R`, `LEASH` (`roles`, from `ARENAS.islands.routes` and `RIVAL.rallyRadius`) | 250, 30, 300, 600 | A lane node is reached within the brain's rally radius, the circle inside the pickup cylinder an attacker flies through, the distance inside which an attacker fights nothing, how far from its flag a defender still engages |
| Roles: `RADIO_QUEUE_MAX` (`roles`), `RADIO_GAP_MS` (`src/mp/ctf.js`) | 16 lines; 4000 ms | The server keeps this many unread radio lines; a page does not say the same line twice within the gap |
| Allies: `ALLY_PATROL`, `ALLY_REJOIN`, `ALLY_HOME_PATROL`, `ALLY_SEARCH`, `ALLY_BOMB_R` (`roles`) | 150, 300, 250, 180 frames (3 s), 800 | The wing's bots patrol round their place in the formation, are called back from this far, circle the wing's start with no human up, search a lost target for 3 s, and bomb a ground wave's base only with their human this close |
| `ARENAS.bedroom` (`arena`, data in `src/sim/bedroom.js`) | room inner box ±412.5 (x) × −50 … 775 (y) × ±825 (z); flags (0, 115, −650) on the bed / (0, 247, 650) on the desk; starts back 70, abreast 30, y 450; respawn radius 60, dy 30, yaw 0.4; bounds x 412, z 825; caution 0; softInset 40; floor −50, ceiling 775; groundMargin 18; patrolY 450; pickup r 40, above 40; routes attack lanes [120, 160] commitR 1500, defend radius 170 leash 300, hunt (0, 0) radius 140; fan c (0, 660, 0), hub 14, tip 165, 4 blades 14 wide 6 thick, one turn per 9 s (`periodMs` 9000) | The bedroom as data (an authored arena: `authored`, `solid`; solids, routes, passages and landings stay on the server and the page's own copy). Every number is a starting value tuned by the bot-vs-bot balance run (Plan 04: 1.38 captures a match, 14 of 16 matches with a capture, 0.042 furniture deaths a bot-minute on seeds 1..16; seeds 1..128 split 66 : 83, fair by `fairSplit`) |
| `SOLID_BOT_R`, `SOLID_WING_OUT`, `SOLID_WING_R` (`roomSim`) | 5, 12, 3 | A bot's centre radius against the solids of an authored world, and its two wingtip spheres (12 out along the wing, radius 3) |
| `SOFT_HP`, `SOFT_CD`, `SOFT_SLOW` (`roomSim`) | 8, 30 frames, 0.6 | A bot touching a soft solid (bedding, curtain, plush toy) loses 8 HP at most once per 30 frames of contact (half a second), and its speed is multiplied by 0.6 on every frame it touches one |
| `SOLID_RECHECK_R` (`server.mjs`) | 1 | The sphere the server tests a human's accepted pose with against an authored room's hard solids (the client's own crash test is 3) |
| `SLIDE_MAX` (`flags`) | 150 | How far a flag let go over furniture slides to the nearest landing spot before it goes home |
| `PATH_NODE_R`, `LOOP_NODE_R`, `FAN_GATE_R`, `FAN_GATE_WINDOW_MS` (`roles`) | 24, 220, 24, 500 | A route node is reached within 24 of it (a think covers 16 u); a hunt or defend loop node within 220; the fan gate is closed when a blade is within 24 of the gate node at the bot's time of arrival, asked over a 500 ms window |
| `SPAWN_SOLID_R` (`botDirector`) | 19 | Over a world with solids a bot spawns with this much free air round it (its wing reach) |
| `GRID_CELL`, `MIN_HARD_THICKNESS` (`solids`) | 64, 8 | The solid engine's broad-phase cell size, and the thinnest hard primitive the data tests allow |
| `LOBBY_RULES` (`protocol`) | `{ ctf: { map: 'bedroom' } }` | What the server's always-open rooms start with beyond the defaults: the ctf lobby plays the bedroom. The one-value revert is `LOBBY_RULES.ctf.map = 'islands'` |

**Limits:**
- 10 players per room (two teams of five in tdm and ctf; the Wing of a co-op room holds 5), 32 rooms per server. A rotation room's limit is the current step's.
- Reports and snapshots at 20 Hz; the server's bots ride in every snapshot; the host shares its pvp aces and the boss at 10 Hz.
- 60 messages per second per client.
- 8 KB per message.

**Server options:** `--port`, `--host`, `--tls`, `--public`, `--tls-cert` / `--tls-key`, `--origins`, `--no-geo` (log IPs without the location lookup), `--trust-proxy` (behind a tunnel or reverse proxy), `--no-mem` (no live memory line, `server/memwatch.mjs`). The terminal also shows an animated dashboard (`server/dashboard.mjs`: room bars, traffic sparklines, tick load; **D** toggles it), and kills, bosses and quests appear in the log in colour. `npm run mp-server -- --help` lists them. `startMpServer({ emptyRoomTtlMs })` (default 30000) sets how long an empty room is kept, paused, before it is deleted; it has no command-line flag, and the tests pass 0.

**Files:**

| Path | What it is |
|---|---|
| `server/server.mjs` | The server: game files, rooms, state, validation, team score, `POST /world`, the room sim in the tick. Run it with `npm run mp-server -- --port <n> --host <addr>` |
| `server/world.mjs` | World Manifest validation, the room's world (`heightAt`, units, pickups) and the unit HP table |
| `server/sim/roomSim.mjs`, `botDirector.mjs`, `combat.mjs`, `airframe.mjs` | The server-run bots (§3) |
| `server/sim/flags.mjs` | The capture-the-flag engine: the two flags as a state machine on the match clock (pickup, capture, drop, parachute, catch, return, the stalemate schedule) |
| `server/sim/roles.mjs` | The objective layers over the shared brain: the capture-the-flag roles, radio ids and escorts, and the co-op allies' formation |
| `server/sim/waves.mjs` | The co-op wave run: waves, the queue, the breather, the pool and bench, medkits, the ground objective, the boss wave's record of what to spawn, the grade's inputs |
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
| `src/net/arena.js` | `ARENAS` (the capture-the-flag arena as data), zones, flag poles, starts, respawns, the bots' patrol areas and the keep-out sites |
| `src/net/coopRun.js` | `COOP` and the wave run's pure rules: the budget curve, `composeWave`, `gradeRun`, the announcements' words |
| `src/net/rotation.js` | The rotation room's `rot` string (`encodeRotation`, `decodeRotation`, `cleanRotation`), `STEP_MODES`, `MAX_STEPS`, `CYCLE_POINTS`, `CYCLE_BONUS_XP`, `cycleWinners` |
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
| `src/mp/plot.js` | The host-run boss only (the co-op boss wave and PvP's host): the host's bosses and minions, shared with everyone. The quest plot is single-player only since Phase 4 |
| `src/mp/ctf.js` | Capture the flag on the page: the team flags, the carried flag, the parachute, ribbons, the arena wall and TURN BACK line, the artillery's bursts, the radio's words |
| `src/mp/waveHud.js` | The co-op run on the page: the wave banner, pool, READY, medkits, the ground objective's markers, spectating, the results and the retry vote box |
| `src/mp/modeState.js` | `curMode()`, `onModeChange()`, `teamName()`: the mode in force, the step's in a rotation room |
| `src/mp/rotationBuilder.js` | The rotation block builder (modes as blocks by pad, touch or drag, then each mode's rules) |
| `tests/wave-balance.mjs`, `tests/ctf-balance.mjs` | `npm run balance:waves` and `npm run balance:ctf`: bots flying the wave curve and bots-only CTF matches (not gates) |
| `src/mp/rooms.js` | Room picker |
| `src/mp/lobby.js`, `src/mp/callsigns.js` | Callsign prompt and random callsigns |
| `src/mp/mp.css` | Multiplayer HUD styles |
| `tests/mp-server.mjs`, `tests/mp-sim.mjs`, `tests/mp-browser.mjs` | Server tests; headless room-sim tests; two-player browser tests |

**Capacity** (measured on the relay, estimated for a Pi 5): an 8-player room uses about 1–2 Mbit/s of upload and a few percent of one Pi 5 core. Your home upload speed limits the number of rooms long before the Pi does.

## 8. Log

- **2026-10-11, capture the flag, the co-op wave run and the rotation room (Phase 4, protocol v13):** three modes built on one server-bot sim. **Capture the flag** (`?mp=ctf`): two server-owned flags (`server/sim/flags.mjs`) at the arena's sites (`src/net/arena.js`, ±800 × ±1000, flags at z ∓650), a parachute for a dropped flag, a deadly hologram wall, stalemate artillery after 60 s, bots that play roles (`server/sim/roles.mjs`), captures as the score. **Co-op** (`?mp=coop`) is redefined as the **wave run**: 5 to 8 waves of server bots against a wing of humans and allied bots, a shared pool of lives, medkits and READY in the 20 s breather, a ground objective in waves 3 and 6, a Freaky boss with an escort wing at the end, a grade S to D, a retry vote, a best grade per run length in the career. **Rotation** (`?mp=rotation`): one room cycling TDM → CTF → co-op (or up to six arranged steps, `rot=`), slots and teams kept across switches, a cycle table with points and a winner screen worth 500 XP. Protocol 13 adds `MODE`, `FLAG`, `RADIO`, `WAVE`, `READY` and `VOTE` and fields on `WELCOME`, `HOST`, `BOSS`, `DOWN`, `BOT_FIRE`, `MATCH` and `SCORE` (§7); it **removes `QUEST` and `UNIT_SPAWN`**, because the Freaky quest plot is now **single-player only** — a multiplayer page runs no quest and the host flies only the co-op boss (and PvP's host-run bosses, as before). An older client must reload (co-op changes meaning). The constants and their modules are in §7 "Phase 4 constants"; the TDM sim-bench checksums are unchanged. **Documented limits:** the host's page flies the boss, so its first `maxHp` is the host's word (the server bounds the HP's rise, the defeat window and the XP, not the base HP); the allied bots cannot hurt the boss, which is why it has an escort wing; a rotation room's human limit follows the current step; the page draws the first arena it meets; destroyed objective clusters never come back, so long-lived rooms (rotation above all) play their objective waves as plain wings; the base-conquest mission panel and the quest plot are off on every multiplayer page; a pilot benched in the boss wave watches until the run ends.
  - **Known UAT items for the owner:** (1) **the co-op level cap** — co-op has `levelCap: 3` like TDM, because without it the in-match boost outgrows the wave curve (MATCH-06 names TDM and CTF only), and it needs the owner's nod; (2) **the vote box's reach by pad** — while it shows the gamepad is in menu mode (Start does not pause, its toasts cross the buttons, Tab moves focus into it, on a phone it covers the lower left of the GUN button); (3) **wave pacing** — the first waves' size against one human, how near a wave may appear to a wing at the map's edge, and that a wing's bots clear a wave around a human who does not fight; also the carried cloth over the carrier's own view, a respawn in the caution band showing TURN BACK, the kill feed's silence about a wall or artillery death and about a benched pilot, READY with no gamepad button, the attackers' head start in the warmup, and the rotation builder's feel by pad and touch. Each is in `.planning/phases/04-capture-the-flag-co-op-waves-and-rotation/deferred-items.md`.
  - **Owner-visible assumptions adopted from the refreshed research** (each reversible at the playtest; the plan that holds it, then how to reverse it):
    - *Silent bases and the keep-out in CTF* (04-01, OQ 8): `RULES.keepOut` (400 round both flag sites) plus `RULES.hostileFire` false during the CTF step; cost: a CTF or rotation room's map differs from a TDM or single-player page's on the same seed. Reverse: keep the keep-out and delete the `hostileFire` line in `src/mp/index.js` (`applyStepRules`) so the bases fire again (an asymmetric hazard: they shoot humans only).
    - *The arena as WELCOME data* (04-01, OQ 9): clients draw from `WELCOME.arena` / `MODE.arena`, never a constant, so a per-seed site choice changes the server's `arenaFor()` and the table, not mode code. Reverse: replace `arenaFor()` with a `planArena(world)` that reads the manifest.
    - *The ±800 arena* (04-01, OQ 10): x widened from the first reading of ±600 so the attack lanes sit 400 to 500 off the axis; the 1300-unit flag distance stands. Reverse: one number in `ARENAS.islands.bounds`.
    - *The warmup hold* (04-01, OQ 11): an objective room's warmup clock waits for its sim, so a room whose manifest never arrives shows a frozen countdown while the server keeps asking for the upload. Reverse: delete the one guard in `advanceMatch`; the match then starts without flags or bots.
    - *The capture-rate gates and the lane and leash numbers* (04-04, OQ 14, A14, A3): the lone-human proof is a 600 s run on a validated seed plus a 12-seed bots-only gate of at least 0.5 captures per 300 s; lanes 400 / 500, leash 600, hunt circle 250, commit radius 300, attackers on the medium slots; escorts form around human carriers only. Reverse: the thresholds are one constant each in `tests/mp-sim.mjs`; every role number is in the arena table or a named `roles.mjs` constant, and `npm run balance:ctf` shows the effect of a change.
    - *The curve exponent and the co-op level cap* (04-05, A2, A6, A19): exponent 1.15 (not the 1.5 first proposed), growth 0.30 / 0.38 / 0.46, the pre-boss wave 0.8 ×, a linear base of `2h + 1`, `levelCap: 3`. Reverse: the numbers are in `COOP` (`npm run balance:waves` shows the effect); remove `levelCap` from `MODES.coop`.
    - *Depleted objective clusters* (04-06, R7): destroyed units never revive on a client, so an objective wave with no standing cluster of two units becomes a plain wing; accepted and documented. Reverse: out of scope (a server-spawned objective entity would be a new unit kind on the wire). Also in 04-06: allied bots respawn after 3 s and never take pool lives, so only human losses feed the grade (reverse: count ally deaths in `onHumanDown`); lone wolf is one more life per human (reverse: lighter waves in `waveBudget`); a base is at most six units, to confirm at the playtest.
    - *The boss escort wing and level-independent boss HP* (04-07, OQ 12, R4, A10, A15): `min(4, 1 + humans)` medium enemy pilots fly with the boss and are optional for the win; the boss spawns at `def.hp × (1 + 0.5 × (humans − 1))` whatever the host's level; the pool is the sea and sky kinds. Reverse: `BOSS_RULES.escortMax = 0` leaves the allies idle during the boss; `BOSS_RULES.hpMulPerHuman`; edit `BOSS_KINDS`; the host's `maxHp` could be clamped against a per-kind table in `protocol.js`.
    - *D-38 by expiry* (04-09, OQ 13, A16): the default rotation room is not kept alive; it expires after 30 s empty, its list row stays and the next joiner starts it at step 1 on a fresh seed. Reverse: an in-place reset that also renews `room.seed` and `room.world` (otherwise the map would never change until a restart). Also in 04-09: **no vote in a rotation room** (a lost co-op step ends like a won one; reverse: in `advanceMatch`, call `decideNextRun` and stay on the step), **the human limit follows the current step** (reverse: one `maxHumans` for the room), and rows and team memory are keyed by connection id (reverse: key both by a client-held token).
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
- **2026-10-11, the Bedroom CTF arena, headless (Phase 8, protocol v14):** a second capture-the-flag arena, built and played without a browser. The **bedroom** is a giant teenager's room flown by toy-scale planes (825 × 1650 × 825 units, `src/sim/bedroom.js`): the Red flag stands on the bed, the Blue one on the desk, the furniture is solid (`src/sim/solids.js`, the solid-volume engine: hard solids kill, soft ones — bedding, curtain — slow and hurt a little), a ceiling fan turns in the middle, the space under the bed and the desk is a tunnel. The server-run bots fly it (the brain's `world.volume`, routes and passages, the fan gate, `server/sim/roles.mjs`); a dropped flag falls onto one of eleven marked landing spots, slides to the nearest or goes home (`server/sim/flags.mjs`). The **Map rule** (`rules.map`, the rot string's fifth ctf number) picks a ctf room's arena; the always-open `ctf:lobby` plays the bedroom, every other room and the default rotation the islands; an authored arena needs no World Manifest (`createAuthoredWorld`), so its room is ready at creation; an accepted pose inside hard furniture is `DOWN { solid: true }`. Protocol 14 adds `HELLO.rules.map`, the `arena` descriptor with its `hash`, `DOWN.solid` and the map in `GET /rooms` rows (§7). Gates: `npm run test:mp` (the six bedroom socket checks in `tests/mp-server.mjs`, the bedroom capture-rate gate in `tests/mp-sim.mjs`), the islands `ctf-balance` report byte-identical (md5 `ab2bf8692043c9727a8da49a368eb828` over seeds 1..16), the golden `aceTrace` untouched. **Documented limits:** the browser drew nothing of it until Phase 8.1 (a page joining a bedroom room drew the islands under bedroom flags; the master hold is resolved in "The Map" section above: Phase 8.1 draws it); the fan is client-authoritative for humans (the server never downs a human for it) and soft solids never down a human on the server; the bedroom's balance numbers are from Plan 04 (1.38 captures a match on seeds 1..16, 66 : 83 over seeds 1..128) and are starting values, not a playtest.
