# Multiplayer game modes

The multiplayer server offers six game modes. You pick one with the address you open. Every mode runs on the same server, port and certificate; only the address changes.

GitHub Pages (https://szefo94.github.io/VibePilot/) is always single-player. Multiplayer needs the server: see [server-hosting-quick-start.md](server-hosting-quick-start.md).

## How to open each mode

The simplest way is the server's bare address (`SERVER/`). It opens the **room picker**, which lists one room per mode plus any rooms players have opened. Each room shows its players and bots, for example `👤 2 / 10 players · 🤖 8 bots`, or *empty · starts when you join*. Click a room to join, or type a name to open a new room of any mode. **Rooms** in the start and pause menus brings the picker back.

To skip the picker, use these addresses:

Replace `SERVER` with your server's address, for example `https://<server>` (your own public address or hostname) or `http://localhost:8787`.

| Mode | Address | In short |
|---|---|---|
| **Team deathmatch** | `SERVER/?mp=tdm&room=lobby` | Red against Blue, five a side; the server's bots fill the empty places |
| **Capture the flag** | `SERVER/?mp=ctf&room=lobby` | Two flags, bring the enemy's home; 3 captures or 10 minutes |
| **PvP** | `SERVER/?mp=pvp&room=lobby` | Everyone for themselves, plus the enemy bases and Ace Hunt |
| **Co-op** | `SERVER/?mp=coop&room=lobby` | The wave run: 5 to 8 waves of server bots with your wing, a shared pool of lives, a boss at the end |
| **Rotation** | `SERVER/?mp=rotation&room=lobby` | TDM → capture the flag → co-op, round and round |
| **Shared skies** | `SERVER/?mp=skies&room=lobby` | Just flying together: no enemies, no damage |
| Single-player on the server | `SERVER/?sp` | The normal game, no connection |

Options can be added to any multiplayer address:

| Option | Example | Effect |
|---|---|---|
| `room=` | `?mp=tdm&room=friday` | A separate game. Players only meet in the same mode **and** room; the default room is `lobby`. |
| `name=` | `?mp=pvp&name=Maverick` | Callsign for this visit. Without it you get your remembered callsign or a random one; **Callsign** in the start or pause menu changes it. |

These options set the rules of a **new** room (the Create-room dialog writes them for you; they count only for the first player who creates the room, and the server clamps them):

| Option | Example | Effect |
|---|---|---|
| `sl=` | `?mp=ctf&room=x&sl=5` | The score limit: kills in TDM and PvP, **captures** in capture the flag (1 to 10, default 3) |
| `tl=` | `&tl=10` | The time limit in minutes (0 = none) |
| `ts=` `mh=` | `&ts=3&mh=6` | Pilots per team and the most humans |
| `wv=` | `?mp=coop&room=x&wv=8` | Co-op: the number of waves, 5 to 8 (default 6) |
| `lw=` | `&lw=1` | Co-op: **lone wolf**, humans only, no allied bots, one more life each |
| `df=` | `&df=2` | Co-op: difficulty, 0 Normal, 1 Hard, 2 Expert |
| `rot=` | `?mp=rotation&room=x&rot=tdm.30.8,ctf.3.10.5,coop.7.1.1` | Rotation: the steps, up to six of tdm, ctf and coop, each with its numbers; the **Create-room** dialog builds the link for you. An invalid string is ignored and the room runs the default loop |

Each mode keeps its own rooms, so `?mp=pvp&room=x` and `?mp=coop&room=x` are two different games. The first player in a room sets its map; everyone who joins later loads the same map.

## What each mode has

| | Team deathmatch | Capture the flag | PvP | Co-op | Rotation | Shared skies |
|---|---|---|---|---|---|---|
| Players hit each other | Only the other team | Only the other team | Yes, everyone | No | As the step in force | No |
| Teams | Red and Blue, 5 a side; the server puts each new player on the smaller team | Red and Blue, 5 a side, as TDM | — | One: the **Wing** against the enemy waves | Red and Blue in TDM and CTF steps, the Wing in the co-op step | — |
| Bots | Up to 9, flown by the server: they fill each team to 5 and leave when a player takes their place | The same, and they play the flags: attack, defend, hunt | Ace Hunt aces, flown by the host | Allied bots fill the wing (none in lone wolf); the waves are server bots too | The step's own | — |
| Enemy bases (XP, objectives) | Yes, shared | Scenery: none within 400 of a flag, and they hold their fire | Yes, shared | Yes; waves 3 and 6 ask you to destroy one | Armed in every step but capture the flag | No |
| Score | Team kills in the roster (`RED 3 : BLUE 1 · first to 30`) | Team captures (`RED 1 : BLUE 0 · first to 3`); kills never score | — | No team score: the wave and the run's grade | The step's own, plus a cycle table | — |
| Kills / deaths | Every player and bot (`3K/1D`), best first in each team | The same | Every player and ace | Every pilot of the wing | The step's own | — |
| Being shot down | Respawn near your team's start | Respawn near your start; a carried flag drops | Respawn near your start | Costs a life from the shared pool; with none left you watch until the breather | The step's own | Respawn near your start |
| Max players | 10 | 10 | 10 | 5 | The current step's | 10 |

### Team deathmatch
- **Starts:** Red begins in the south of the map and Blue in the north.
- **The flag:** a big red-and-blue flag stands in the middle of the map, with a white ⚑ marker on the minimap. After every spawn a bot flies straight to the flag, ignoring targets on the way unless an enemy is right on top of it. From the flag it looks for targets and patrols around it, so the fighting starts in the middle. Its pole is solid: flying into it crashes you.
- **Teams:** you can't hit or lock onto your teammates, players or bots, and they can't hit you. Teammates are drawn in your team's colour.
- **Score:** each kill of the other team scores for the killer's team, whoever makes it: a player, a bot, or a bot shooting a bot.
- **Scoreboard:** hold **Tab** (on a phone, tap **⊞** next to pause) for every pilot and bot in both teams, with kills, deaths and K/D. It works in the other modes too, as one list.
- **Matches:** the first team to **30** kills wins, or the leader after **8 minutes** (a tie goes to sudden death, the next kill wins, and a draw after two more minutes). The Create-room dialog can change both limits.
  - **Match end:** a screen shows the winner, the final score and the five best pilots by kills and deaths. Nothing scores during it.
  - **Restart:** 15 s later a fresh match starts: scores and kills/deaths are reset, and everyone is put back at their team's start.
  - The server keeps the score, so a player who joins at that moment sees the end screen too.
- **Kills and deaths:** every pilot, player or bot, shows `kills K / deaths D` in the roster. The server keeps the records, so every player sees the same numbers. A crash or collision counts as a death with no kill. A bot keeps its record between lives; it drops off the list when a player takes its place, and a player's record is dropped when they leave.
- **Bots (server-run):**
  - **The server flies them**, not a player's browser, with the same ace brain as single-player's Ace Hunt. Every player sees the same bots, and they keep flying, shooting and scoring when the host or anyone else leaves.
  - **Five a side:** each team's bots are **1 ace, 2 average and 2 weak**. A player takes the place of a weak bot first; the ace stays.
  - **How to tell them apart:** every bot has a random callsign (never a player's name), a small grey **BOT** badge after its name and gold tier stars: **★★★** ace, **★★** average, **★** weak. You see the badge and stars on its name tag, in the roster (`Viper Kite BOT ★★ · LV 3 · …`) and on the Tab scoreboard.
  - They must **see** an enemy before they attack. Until then they patrol around the flag.
  - **At most 2 bots** chase the same player at a time, so you won't have the whole enemy team on your tail.
  - Their bullets, missiles, bombs and napalm are simulated on the server, and everyone sees the same tracers and missiles. Your flares decoy their missiles. A bullet only hits you if it would have hit both where you were and where you were 100 ms earlier, so lag works in your favour.
  - When no enemy pilot is close, they attack the enemy bases' ground units to level up: guns, plus bombs and napalm. The server keeps those units' HP, so every player sees the same damage, and the bot keeps the XP, not a player.
  - They level up from kills of pilots and units: more HP, sharper, full ammo. They heal on collectibles.
  - A bot comes back **about 3 s** after it goes down, near its team's start, at the level it had. A fresh match starts every bot again at level 1.
  - Flying into any aircraft, a bot included, destroys both planes.
- **Empty rooms:** when the last player leaves, the server keeps the room for 30 s, paused (the bots don't fly, nothing scores). Come back within that time and the match carries on; after it, the room closes and the next player starts a fresh one.
- **XP:** the enemy bases work as in single-player, so every player can earn XP on them.

### Capture the flag
Team deathmatch's teams, bots and match cycle, but the score is **captures**, not kills.
- **Starts:** each team starts 120 behind its own flag, facing the middle: Red in the south, Blue in the north. The flags stand 1300 apart, about 27 s of flight.
- **The two flags:** each team's flag stands on a pole at its base, in the team's colour with a white star, with a marker on the minimap (a square). The poles are solid: flying into one crashes you.
- **Pick up:** fly through the **enemy** flag (a cylinder about 45 round the pole) and you carry it. "You have the flag — bring it home" appears; your team sees "Enemy has our flag!" on the radio, and the flag's marker follows the carrier on the minimap for both teams. The carrier is easy to spot: ribbons in the flag's colour stream from its wing tips, and the carried flag rides behind the plane.
- **Capture:** fly through your **own** flag's circle while carrying, **and your own flag is home**. If the enemy has yours, you must take it back first. "★ CAPTURE +200" is yours; the team scores 1. First to **3** captures wins, or the leader after **10 minutes**; a tie goes to sudden death, where the next capture wins.
- **Kills never score** in this mode (they still show as kills / deaths). Shooting a carrier down is worth 50 XP and returning your own flag by touching it 50.
- **Shot down with the flag:** it drops and comes down on a **parachute** (about 25 s from any height, a striped canopy). Anyone who flies through it catches or returns it: an enemy of that flag carries on with it; one of its own team sends it home. If it lands, it stands under a tall beacon and **goes home 30 s after landing** if nobody touches it. A flag dropped beyond the caution line goes home at once.
- **The arena:** a bounded play area, 1600 wide and 2000 long. Along its edge is a **caution band** (150 wide): "TURN BACK — n s" counts the seconds to the wall on your present heading. Past the red hologram **wall** is instant death ("OUT OF BOUNDS"), for players and bots alike, and nobody's kill. A flag dropped in the band goes home at once, so pushing a carrier there is pointless.
- **The map differs:** a capture-the-flag room keeps every enemy base at least 400 away from both flags, and the bases **hold their fire** here (they are scenery). Because of that a CTF room's map is **not the same** as a TDM or single-player map from the same seed.
- **Stalemate artillery:** while both flags are carried nobody can capture. After 60 s of that, the server's artillery shells both carriers every 3 s, harder each time (8 damage, then 12, 16 … up to 40), until one of them goes down and drops its flag. Flares don't help. The carrier is warned on the same line as the wall: "ARTILLERY — bring the flag home · next burst in n s".
- **How the bots play:** the team's ace hunts; the others split into attackers, defenders and hunters (about a third each). Attackers fly a lane to the enemy flag and run it home; defenders circle their own flag; hunters go for an enemy carrier. If you fly off to attack, a bot goes home to defend, and the bots **fill the roles the humans leave open**. When one team leads by two captures, one bot of each side changes places. They escort a human carrier, chase a falling flag, and say so on the radio ("I have their flag — cover me!", "Flag is down — grab it!"). One human with bots on both sides gets a full match.
- **XP:** a capture 200, returning your flag 50, shooting a carrier down 50.
- **The Map:** a capture-the-flag room is flown on **Islands** (the seeded map above) or in the **Bedroom**, a teenager's room flown at toy scale. In the Bedroom the walls, floor and ceiling are solid and crash you, the bedding is soft and only costs you HP and speed, the furniture is cover for bullets and missiles, the ceiling fan turns and its blades kill, and there is no boundary wall (the room is the boundary). The flags stand on the bed and on the desk. You choose the **Map** in **Create room** (it defaults to Islands; the gamepad's D-pad left / right steps it, touch uses the native picker) and the room list names it ('3 captures · 10 min · 5 v 5 · Bedroom'). The always-open capture-the-flag room plays the Bedroom. The link carries `map=0` (Islands) or `map=1` (Bedroom). Your page swaps its world on its own when the room says so: no reload, and if the game is out of date for the room the status line says so and you stay on the islands.

### Difficulty
Each player's **Difficulty** (Settings or the start menu: Easy, Normal or Hard) sets how hard the enemy bases hit that player. Team deathmatch and capture-the-flag bots always fly at Normal; their tier (★ to ★★★) makes them easier or harder. The pvp aces fly with the **host's** difficulty. A co-op room has **its own** difficulty (Normal, Hard or Expert), chosen when the room is created, which only steepens how fast the waves grow.

### Co-op: the wave run
Co-op is a **run** the server plays against your wing, not a free flight. (Before Phase 4 this mode was the shared war with Ace Hunt.)
- **The wing:** every human flies on one team, the **Wing**, with the server's **allied bots** filling the places (up to five in all). In **lone wolf** (`lw=1`) there are no allied bots, only humans, and each gets one more life.
- **Waves:** a run is 5 to 8 waves (6 by default; the creator picks). Each wave is a wing of server bots that appears about 1500 from you on one of the four sides, bigger and with better pilots than the last. At most 12 fly at once; the rest of the wave comes in as enemies fall. The banner reads `WAVE 2 / 6 · 7 enemies left`, and the radio (COMMAND) announces each wave ("Wave 3: a wing of aces from the north").
- **The breather:** after a cleared wave comes 20 s to breathe. Press **READY** (the button in the banner, or Enter) and when every living pilot is ready the next wave starts at once. Nothing is repaired between waves but by the **medkits** the cleared wave leaves, one for every pilot of the wing, where the last enemy fell: fly through one to repair yourself fully (one each).
- **The shared pool:** the wing has 3 lives per human (4 in lone wolf) and gains one after every wave cleared without losing a human. Being shot down in a wave costs one and you are back after 3 s. With none left you are **benched**: you watch the nearest living pilot until the breather, when everyone returns. A pilot who joins during a wave watches until the breather too. If nobody flies and the pool is empty, the run is **lost**.
- **The ground objective:** waves 3 and 6 (never the last) also have an enemy base to destroy. The banner adds `DESTROY THE BASE · 2 / 5 left` and the base's units are ringed on the radar. There is no timer, but while the base stands it calls two more enemies every 25 s, and the wave is cleared only when the wing **and** the base are down. A base that was destroyed earlier does not come back on this map, so in a long-lived room later objective waves can be plain waves.
- **The boss wave:** the last wave is a Freaky boss (kaiju, kraken, serpent, zombot or phoenix), with a small **escort wing** of enemy pilots beside it so the allied bots have something to fight. The boss is flown by the **room's host** (see "The host"); its strength depends on how many humans are in the wing, not on anyone's level. Shooting the escort down does not end the wave: the boss's defeat does. The banner reads `FINAL WAVE — <BOSS NAME>`. If the host leaves, the next player carries the boss on at the HP it had.
- **The grade:** a won run ends with a grade S, A, B, C or D for the whole wing: waves cleared, the boss, a tempo bonus, minus the lives used. S needs a run without a lost life. The results show the grade, waves, lives, time, your own XP and the wing. A cleared wave pays you 50 XP × its number; the boss 300.
- **Lost? Vote:** under the results of a run lost in wave 2 or later, a small box asks **Restart from wave 1** or **Retry wave n** (keys 1 and 2, or click). More than half of the wing must want the retry; it starts at the lost wave with fresh lives, and the grade of such a run is at most B. Anything else starts a fresh run from wave 1.
- **Your career:** the Pilot tab's **Co-op runs** lists your best grade for each run length.
- **Needs the host only for the boss:** the waves, the allies, the pool and the grade are the server's, and keep going if the host leaves.

### Rotation
One room that cycles through modes.
- **The default loop:** team deathmatch → capture the flag → co-op, round and round, each with its own mode's rules. When a match's results end, the room moves to the next mode and starts its warmup. The room list reads `now: Capture the flag · 2 of 3`, and "Next up: Co-op" appears at the end of a match.
- **Your own loop:** **Create room → Rotation** opens the **block builder**: arrange up to six blocks (TDM, CTF, co-op) by gamepad, touch or mouse drag, then set each mode's rules. The link it makes carries the steps as `rot=`. Each capture-the-flag block has its own **Map** (Islands or Bedroom), written as the fifth number of its step (`ctf.3.10.5.10.1` is a Bedroom step); the default loop keeps its capture-the-flag step on the islands.
- **Teams and slots:** you keep your slot throughout. Red and Blue carry over between the team steps; in the co-op step everyone flies on the Wing and you get your team back afterwards. A pilot who joins during co-op goes to the team with fewer humans.
- **The cycle:** every pilot earns cycle points across the steps: a kill 1, a capture 5, a returned flag 2, a cleared wave 3, the boss 10, a team's match win 5, a won run 10. Hold **Tab** for the **Cycle** section. After the last step's results, a **cycle winner screen** shows the winner (everyone tied on the most points) and **+500 XP** for them, and then the next cycle starts with an empty table.
- **Always listed:** the default rotation room stays in the room list; if everyone leaves it closes after 30 s like any room, and the next player to join starts it fresh at the first step, possibly on a new map.
- **Limits:** every step flies on the capture-the-flag map (bases at least 400 from the flag sites) unless a capture-the-flag block was set to the Bedroom, which swaps the room in for that step and the islands back after it, with the bases armed except in the capture-the-flag step; no retry vote is held after a lost co-op step, the room moves on; the number of humans allowed follows the current step (5 in co-op).

### PvP: Ace Hunt
- **The ace:** the room's host (the first player in) runs Ace Hunt. Unlike the team bots, these aces are still flown by the host's browser; they move to the server in a later update. An ace launches about 90 s into the host's flight, or when the host presses H.
- **Behaviour:** it hunts the players using a rough radar fix, but only attacks once it has seen you.
- **Rewards:** anyone can shoot it down, and the XP goes to whoever lands the killing hit.

### Freaky mode bosses
- **The quest plot is single-player only** since Phase 4. In multiplayer no page runs a quest: no tracker, no quest radio messages, no quest-spawned outposts. Turning Freaky mode on in a multiplayer game does not start a story.
- **What the host still runs:** the **bosses**. In a co-op room the host runs only the **boss wave** at the end of a run; in PvP the host's bosses (summoned with the **K** key) are shared with the room as before.
- **Bosses:** the boss fights whichever player is nearest, and everyone can shoot it. In co-op the server picks the boss and holds its HP.
- **Minions:** the kraken's and Specimen 47's minions can latch onto any player and drain part of that player's max HP. Roll hard to shake them off, or shoot them down while they fly.
- **Reward:** when a boss goes down in a PvP room, every player gets its XP. In co-op the server pays the boss XP (300) to every pilot of the wing when the run is won.
- **The base-conquest panel** (nearest base, units left) is not shown in multiplayer.

### The host
- **Who hosts:** the first player in a room hosts it. In **PvP** the host's game flies the aces, runs the host's bosses and keeps the moving enemy units in step for everyone. In **co-op** the host's game flies **only the boss** of the final wave; there are no quests. If the host leaves, the next player takes over, and in a co-op boss wave the new host brings the boss back at **exactly the HP the server holds**.
- **Keep the host flying:** the host's boss and the PvP aces only move while the host is flying, not while the host sits in a menu.
- **Not in team deathmatch, capture the flag, rotation or the waves:** the server flies those bots, so they don't depend on the host at all.
- **The boss's limits:** because the host flies the boss, the server trusts the host for the boss's first maximum HP; it limits how the HP can rise, when a defeat counts and who gets paid. The allied bots cannot hurt the boss.
- **The room's map:** the first player's game also sends the room's map (terrain, enemy units, pickups) to the server once, automatically. Anyone whose map differs sees "Your map differs from the room's — reload the page".
