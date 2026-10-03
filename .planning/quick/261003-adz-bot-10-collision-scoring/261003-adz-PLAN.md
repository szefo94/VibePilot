---
phase: quick-261003-adz-bot-10-collision-scoring
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - server/sim/roomSim.mjs
  - server/server.mjs
  - src/mp/bots.js
  - src/mp/index.js
  - src/mp/remotePlanes.js
  - src/net/protocol.js
  - tests/mp-server.mjs
  - tests/mp-sim.mjs
  - tests/mp-browser.mjs
  - MULTIPLAYER.md
autonomous: true
requirements: [BOT-10]

estimate:
  tokens: 120000
  raw_tokens: 120000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "In TDM, a player who flies into an enemy server bot goes down with it; each team's score rises by 1, the player and the bot each get one kill and one death, the player's browser gets the bot's kill XP and the bot is paid PVP_KILL_XP (at its respawn, since it is down)"
    - "Two enemy server bots that collide mid-air both go down; each team +1, each bot one kill and one death, each paid BOT_XP x the other's level at its respawn"
    - "A player who flies into an enemy player: the server checks it (TDM, enemy teams, both alive, neither in spawn grace, accepted positions within RAM_RANGE) and downs both, each credited with the other's kill, each team +1; the rammed player's browser goes down too and respawns on the server's SPAWN"
    - "A death with no enemy credit (terrain, ground or water crash, a teammate bot mid-air, a DOWN with no server record) gives the other team +1 and the victim one death, no kill"
    - "Bot-vs-bot shot kills still score for the shooter's team, with XP, as before"
    - "Collision points go through the same match-end check as any kill: a collision can end a match (the rammed plane's death is scored first; once the match has ended, the second death does not score)"
    - "The kill feed marks every collision death with the collision marker (COLLISION_MARK), for players (DOWN) and bots (BOT_DOWN)"
    - "No client message can create collision credit: a client's DOWN never carries col through, rams on teammates' planes stay refused, one ram per life (WR-02 and WR-04 kept)"
  artifacts:
    - path: "server/server.mjs"
      provides: "scoreDeath (BOT-10 team-score rule), collision-aware downPlayer and simEvent, server-checked player-vs-player ram (HIT ram)"
      contains: "scoreDeath"
    - path: "server/sim/roomSim.mjs"
      provides: "botDown events carrying the collision partner (col) for rams and mid-airs; kill XP banked for a downed bot and paid at its respawn"
      contains: "owedXp"
    - path: "src/mp/bots.js"
      provides: "COLLISION_MARK and collision lines for BOT_DOWN in the kill feed"
      exports: ["COLLISION_MARK"]
    - path: "src/mp/index.js"
      provides: "PvP ram claim wiring, server-originated DOWN of this player, collision lines for DOWN"
      contains: "playerDown"
    - path: "MULTIPLAYER.md"
      provides: "TDM scoring rules incl. collisions and no-credit deaths"
      contains: "BOT-10"
  key_links:
    - from: "server/sim/roomSim.mjs playerHit (ram) and adapter.midAir"
      to: "server/server.mjs simEvent"
      via: "onEvent botDown { by: null, crash: true, col: partner id }; the server credits an enemy partner"
      pattern: "col"
    - from: "server/server.mjs BOT_HIT handler"
      to: "server/server.mjs downPlayer"
      via: "a confirmed ram downs the rammer with the bot as its collision partner (server-internal third argument)"
      pattern: "downPlayer\\(c, \\{\\}, \\{ bot"
    - from: "src/mp/remotePlanes.js proxy.ram"
      to: "server/server.mjs HIT handler (ram: true) -> ramPlayer"
      via: "src/mp/index.js sends HIT { target, ram: true } in teams modes"
      pattern: "ram: true"
    - from: "server/server.mjs DOWN broadcast"
      to: "src/mp/index.js onNet(MSG.DOWN)"
      via: "id === net.id while flying -> playerDown() (the server's word is final)"
      pattern: "playerDown\\(\\)"
---

# Quick 261003-adz: BOT-10 collision scoring in TDM (branch multiplayer)

<objective>
Make TDM scoring cover collisions and crashes, server-authoritatively (BOT-10, owner decision 2026-10-03: "Kamikaze is a valid play; crashing is never free"):

- A collision between enemy planes (player rams bot, bot-bot mid-air, player rams player): both go down, each team +1, each pilot one kill (the other plane) and one death. Bots get the kill XP.
- A death with no enemy credit (teammate collision, terrain/ground/water crash, any DOWN without a server-confirmed killer) gives the OTHER team +1.
- Bot-vs-bot shot kills keep scoring as today.
- The kill feed shows a collision marker. Collision points can end a match through the existing score-limit check.

Purpose: every death in a TDM match counts for someone, so few-human matches still fill up and ramming is a real tactic.
Output: server scoring + sim events, client wiring and feed, regression tests in tests/mp-server.mjs, tests/mp-sim.mjs, tests/mp-browser.mjs, MULTIPLAYER.md scoring notes.

**Branch / constraints:** `multiplayer` only. Touch only server/**, src/mp/**, src/net/**, tests and MULTIPLAYER.md. Do NOT edit shared code (src/sim, src/combat, src/game, src/entities, src/world): it lives on master and is merged master -> multiplayer only. Commit locally after each task; never push. Leave `VibePilot.7z` and `backup/` untouched. Quality gate before every commit: `npm run lint`, `npm run test:mp`, `npm run test:mp-browser` all green. Do not edit .planning/ files (the orchestrator commits planning docs).
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@.claude/CLAUDE.md
@.planning/REQUIREMENTS.md
@.planning/phases/01-server-run-bots-in-tdm/01-REVIEW-DISPOSITION.md
@server/server.mjs
@server/sim/roomSim.mjs
@src/mp/bots.js
@src/mp/index.js
@src/mp/remotePlanes.js

<findings>
What the code does today (verified at planning time, commit 5fa1124):

- server/sim/roomSim.mjs: adapter.crash(ace) -> downBot(id, null, { crash: true }); adapter.midAir(ace, other) downs both with by null (no credit), `ace` (the bot whose step found the contact) first; playerHit ram branch (around line 482) checks other team + RAM_RANGE (40) against the bot's recent poses, sets the human dead (one ram per life) and downs the bot with by null, returning { down: true, bot, by: null, ram: true }. creditKill(botId, xp) pays only a living bot (rewardAce in src/sim/ace.js returns at once for hp <= 0). respawnBot keeps level, maxHp, xp; restartBot resets to level 1.
- server/server.mjs: simEvent (around line 278) scores a botDown: byTeam = enemy shooter's team (player or bot) else null; `if (byTeam !== null) room.score[byTeam]++`; tally; checkMatch. downPlayer(c, m) (around line 310): PvP hint m.by (enemy only), server last-hit record for bot kills (WR-04: client bot/byTeam hints ignored in serverBots modes); no record -> nobody scores. BOT_HIT handler: `if (r?.ram) downPlayer(c, {})` (WR-02). HIT handler routes PvP damage only (cap PVP_DAMAGE[w]); there is no ram path for players. checkMatch ends a teams match at match.scoreLimit (MATCH.scoreLimit 25 in protocol.js); between matches nothing scores.
- Player-vs-player collisions: the server never learns of them. src/mp/remotePlanes.js gives enemy peers a proxy air unit with only `damage`; src/combat/collision.js calls `au.proxy.ram?.()` then triggerGameOver(), so today only the rammer goes down and its DOWN carries by = its last PvP hitter (<10 s) or null. The target keeps flying. Peers on the same team get no proxy (planes pass through teammates), and only ENEMY server bots get proxies, so teammate collisions only happen between server bots (roomSim collideWith checks every other bot).
- The server never downs a player's browser on its own: src/mp/index.js onNet(MSG.DOWN) only shows feed lines. The rammer's own browser is already down (it crashed), but a rammed player's browser is not.
- tests/mp-browser.mjs runs Bravo with `&invulnerable` (triggerGameOver returns early); src/game/respawn.js playerDown() does not check it.
</findings>

<design>
Decisions this plan makes (no CONTEXT.md for this quick task; Claude's discretion, recorded here):

1. Collision facts come from the sim/server, credit from the server. The sim's botDown event gains `col` (the collision partner: a bot id string or a human id number) and keeps `by: null` (by stays "who shot it"). server.mjs credits the partner when it is on the other team; a same-team partner gives no credit.
2. Player-vs-player collisions are attributed by an explicit claim, checked server-side (mirrors WR-02): the client sends HIT { target, ram: true } from the enemy peer proxy; the server (ramPlayer) accepts it only in teams modes, for an enemy target, both alive, neither in spawn grace (c.graceUntil, performance.now() domain), and accepted positions (c.p) within RAM_RANGE. A refused or unclaimed collision stays the rammer's own crash (no credit: the other team +1). Limitation, documented: when lag puts the two accepted positions more than RAM_RANGE apart, the collision scores as crashes (each team still +1 if both browsers detect it, but no kills).
3. Pair order: the rammed plane's death is scored first (credited to the rammer), then the rammer's. Each death goes through checkMatch; once a match has ended the second death does not score (existing "between matches nothing scores"). For adapter.midAir(ace, other), `ace` flew into `other`, so `other` goes down first.
4. Kill XP: bots are paid like other kills (a player rammed: PVP_KILL_XP, from downPlayer; an enemy bot in a mid-air: BOT_XP x its level, from the sim like hitBot). A downed bot cannot be rewarded directly, so creditKill gains `{ bank: true }`: banked on the bot record (owedXp) and paid by respawnBot through rewardAce; restartBot (fresh match) clears it. Players get their usual kill XP too (a kill is a kill): BOT_DOWN.xp = the bot's xpValue for a rammer, PVP_KILL_XP for a player-vs-player collision kill.
5. "No enemy credit" means any TDM death without a credited enemy, including deaths to enemy-base fire and water; the victim's other team gets +1 per death (a teammate bot mid-air gives the other team +2).
6. Wire changes are additive optional fields, so PROTOCOL_VERSION stays 12: DOWN S->C and BOT_DOWN gain `col: true`; HIT C->S gains `ram: true`. A client's own DOWN can never carry `col` through (downPlayer takes collision credit only from a server-internal third argument).
7. The collision marker glyph is COLLISION_MARK = '💥', exported from src/mp/bots.js (feed lines elsewhere use ★ ☠ ✈).
</design>
</context>

<tasks>

<task type="tracer">
  <name>Task 1 (tracer): player rams an enemy server bot — a kill and a death each, +1 each team, end to end</name>
  <files>server/sim/roomSim.mjs, server/server.mjs, src/mp/bots.js, tests/mp-server.mjs, tests/mp-browser.mjs</files>
  <behavior>
    - BOT_HIT ram on an enemy bot within RAM_RANGE: BOT_DOWN { by: rammer id, byTeam: rammer team, col: true, crash: true, xp > 0 } and DOWN { id: rammer, by: null, bot: bot name, byTeam: bot team, col: true }; score +1 for each team; rammer k+1 d+1; bot k+1 d+1; the bot's owedXp === PVP_KILL_XP while down
    - Ram on a teammate's bot: refused, nothing scores (WR-02 kept); a second ram in the same life: refused
    - A TDM DOWN with no server-confirmed killer (no record, client bot/byTeam hints): the victim's other team +1, victim d+1, DOWN has bot null, byTeam null (WR-04 kept)
    - Bot-vs-bot shot kill (sim.downBot(victim, killerBotId)): the killer bot's team +1, as before
  </behavior>
  <action>
Scoring core and the player-rams-bot path, through sim -> server -> browser feed (BOT-10).

server/sim/roomSim.mjs:
- downBot gains a `col` option (collision partner id, bot id string or human id number); when given, the botDown event carries `col` (keep `crash` as today). Update the onEvent doc line (line 10) and the header paragraph about rams (line 25) to say a ram is a collision the server credits.
- playerHit ram branch: down the bot with by null, crash true, col = shooterId. Return value unchanged ({ down: true, bot, by: null, ram: true }), so tests/mp-sim.mjs botHitValidation keeps passing untouched.
- creditKill(botId, xp, { bank = false } = {}): a living bot is paid as today; a downed bot (still in bots) with bank true adds xp to bot.owedXp and returns true; otherwise false as today. addBot initialises owedXp 0; respawnBot, after makeAce, pays a non-zero owedXp with rewardAce(bot.ace, owed, adapter) and zeroes it; restartBot zeroes it (no XP carries into a fresh match). Export nothing new.

server/server.mjs:
- Add scoreDeath(room, victimKey, victimTeam, killerKey, byTeam) next to tally (fix the misplaced tally JSDoc while there): returns at once while room.match is set (between matches nothing scores); in MODES[room.mode].teams with victimTeam 0 or 1, room.score[byTeam] +1 when byTeam is not null, else room.score[1 - victimTeam] +1 (BOT-10: a death with no enemy credit gives the other team a point); then tally(room, victimKey, victimTeam, killerKey, byTeam) and checkMatch(room). Replace the inline scoring blocks in simEvent and downPlayer with it. Leave the host BOT_DOWN path (pvp/coop, not serverBots) as it is.
- simEvent botDown: when ev.by is null and ev.col is set, resolve the partner (room.players.get(ev.col) or room.sim.bots.get(ev.col)); an enemy partner (team differs from ev.team) becomes the killer / killerBot for byTeam, xp (bot's xpValue for a player killer, BOT_XP x ev.lvl for a bot killer), the BOT_DOWN by / byBot fields and the tally key; a same-team partner credits nobody. BOT_DOWN gets col: true whenever ev.col is set. Log line: mark collisions (e.g. a "collision" suffix).
- downPlayer(c, m, collision = null): third argument is server-internal only ({ bot } or { player }); handle(MSG.DOWN) keeps calling downPlayer(c, m), so a client message can never set it (T-adz-01). With a collision: clear the last-hit record (combat.clearHit) but do not use it, ignore m entirely, credit the partner when it is an enemy and still in the room (bot: room.sim.bots.has(id)), pay a bot partner room.sim.creditKill(bot.id, PVP_KILL_XP, { bank: true }), broadcast DOWN { id, by: partner player id or null, byTeam, bot: partner bot name or null, col: true }, score through scoreDeath. Without a collision the existing logic stays (PvP hint, last-hit record, WR-04/WR-09 rules), scored through scoreDeath, so a no-record DOWN now gives the other team +1.
- BOT_HIT handler (serverBots): on r?.ram call downPlayer(c, {}, { bot: room.sim.bots.get(r.bot) }) — the rammed bot's death was already scored synchronously inside playerHit, so the rammed plane scores first (design 3).

src/mp/bots.js:
- Export const COLLISION_MARK = '💥'. BOT_DOWN handler: when m.by === net.id and m.col, awardKill(+m.xp || 0) and a highlighted line like "<mark> You rammed <name>  +<xp> XP"; otherwise downText gains the col case: with by or byBot "<mark> <name> collided with <partner>", with neither "<mark> <name> collided with a teammate". Shot kills and crashes keep their texts.

tests/mp-server.mjs (keep every existing check name; change expectations to BOT-10):
- tdmScore and tdmHostBotDownIgnored: r2's no-record DOWN now gives Blue +1, so the score is [1,1] (d.bot and d.byTeam still null).
- Server-bots block: raise its match scoreLimit from 2 to 3 so the ram does not end the match early. botRamDowns: the teammate ram is still refused; the enemy ram gives BOT_DOWN by === blue id, byTeam 1, col true, crash true; the rammer's DOWN has by null, bot === redBot.name, byTeam 0, col true; score [2,1]; stats p<blue> k 1 d 1 and b:<redBot.name> k >= 1, d >= 1; redBot's owedXp === PVP_KILL_XP; the gone bot's planted record still gives it nothing (WR-09). matchRestartsBots still ends the match on Red's next BOT_HIT kill (now [3,1]). Make the absolute-score assertions in this block robust to free-flying bots now scoring crashes: where bots fly between actions, either assert deltas from a room().score snapshot taken just before the scored action, or set room().score through debugRoom right before the deciding kill.
- lastHitOneLifeOnly (fire block): Blue's no-record DOWN gives Red +1; assert Red +1 / Blue +0 from a snapshot taken right before that DOWN, and dn2.bot / dn2.byTeam still null.
- Add a bot-vs-bot check in the server-bots block: sim.downBot(enemyBot, killerBot.id) (the event hitBot emits) gives the killer's team +1, byBot === killer name, no col (bot-vs-bot kills keep scoring). Read room().score synchronously right after the call: scoring happens inside it.

tests/mp-browser.mjs tdmRamDownsBot: the ram is now Bravo's kill, so kills() goes from 1 to 2; keep rammerDown and respawned; add that the rammed bot's stats k rose by 1 and that Bravo's page shows a .kill-notif whose text contains COLLISION_MARK and the rammed bot's name (poll for it, notifications fade). Update the check's comment ("a kill and a death each").
  </action>
  <verify>
    <automated>npm run lint && npm run test:mp && npm run test:mp-browser</automated>
  </verify>
  <precondition>A Chromium-based browser is available to playwright-core (set BROWSER_PATH if it is not auto-detected), as for every earlier test:mp-browser run</precondition>
  <done>All three suites pass with the updated tdmScore, tdmHostBotDownIgnored, botRamDowns, lastHitOneLifeOnly and tdmRamDownsBot checks and the new bot-vs-bot server check; `grep -c "scoreDeath" server/server.mjs` is at least 3; committed (e.g. "feat(mp): BOT-10 collision scoring — player rams bot, no-credit deaths score for the other team").</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: bot mid-airs and crashes score; the server accepts checked player-vs-player rams</name>
  <files>server/sim/roomSim.mjs, server/server.mjs, src/net/protocol.js, tests/mp-sim.mjs, tests/mp-server.mjs</files>
  <behavior>
    - adapter.midAir(a.ace, b.ace) for enemy bots: two botDown events, b first then a, each by null, crash true, col = the other's id; a.owedXp === BOT_XP x b's level and b.owedXp === BOT_XP x a's level; respawnBot(a) pays it (a.ace.xp up by that amount, owedXp 0); restartBot clears owedXp
    - adapter.midAir for teammate bots: col set, no XP banked; at the server the other team gets +2, no kills
    - adapter.crash(ace): by null, no col; at the server the other team +1, the bot d+1
    - Enemy bot mid-air at the server: each team +1, each bot k 1 d 1 (from a snapshot), both BOT_DOWNs col true with byBot = the partner's name
    - HIT { target, ram: true } in TDM: refused for a teammate, a target farther than RAM_RANGE, either plane in spawn grace, or a dead rammer/target; accepted otherwise: DOWN for the target (by rammer, col true) then for the rammer (by target, col true), each team +1, each player k 1 d 1, both dead on the server
    - A client DOWN { by: enemy, col: true } is scored as the PvP kill it claims, and the broadcast DOWN has no col
    - With score at limit-1 : limit-1 a ram ends the match for the rammer's team; the rammer's own death is not scored after the end
  </behavior>
  <action>
Expand the proven collision path to bot mid-airs and to player-vs-player rams (BOT-10, design 1-6).

server/sim/roomSim.mjs: adapter.midAir(ace, other) — capture both bots and levels, down `other` first then `ace` (design 3), each with by null, crash true and col = the other bot's id; when their teams differ, bank each one's kill XP with creditKill(id, BOT_XP x the other's level, { bank: true }) (both are down now). Teammates: no XP. adapter.crash and the non-finite-pose crash stay without col (the server gives the other team +1).

server/server.mjs:
- Import RAM_RANGE from ./sim/roomSim.mjs.
- HIT handler: right after the pvp gate, a message with ram === true goes to a new ramPlayer(c, room.players.get(m.target)) and stops there (it carries no damage, so it must not reach the PVP_DAMAGE cap check).
- ramPlayer(c, t): accept only when MODES[room.mode].teams, t exists and is not c, both alive, t.team differs from c.team, performance.now() is past both graceUntil values, and the distance between c.p and t.p is at most RAM_RANGE; then downPlayer(t, {}, { player: c }) followed by downPlayer(c, {}, { player: t }). Anything else is silently dropped (no reply); the rammer's own DOWN that follows scores its crash.
- downPlayer collision branch already handles { player } from Task 1; make sure a partner player is credited even though it is downed in the same call pair (stats are keyed by id).

src/net/protocol.js comments only (no version bump, design 6): the tdm line in the modes header (server bots, score rule: enemy kills and collisions credit the killer's team, a death without enemy credit gives the other team a point); DOWN (S->C col), HIT (C->S ram: true, checked in teams modes), BOT_HIT (a ram downs both, each credited with the other), BOT_DOWN (col).

tests/mp-sim.mjs: new blocks midAirCollision (two enemy and two teammate bots via addBot at far-apart points with rally false; call sim.adapter.midAir directly; check event order and fields, owedXp, respawnBot payment, restartBot clearing) and crashNoCredit (adapter.crash event has by null and no col). In botHitValidation add r.ramCol: the ram event's col === 1. Keep botVsBotKill as is (it skips crash events).

tests/mp-server.mjs: new block "BOT-10 collision scoring" with its own servers (log off, emptyRoomTtlMs 0):
- PvP rams in a TDM room without a manifest (no bots): R1 and R2 on Red, B1 on Blue; set positions and graceUntil through debugRoom (room().players.get(id).p, .graceUntil = 0); checks ramTeammateRefused, ramFarRefused, ramGraceRefused, pvpRamScores (both DOWNs with col true and the right by / byTeam, order target then rammer, score delta [+1,+1], k/d 1/1 each, both !alive), ramWhileDeadRefused, clientCannotClaimCollision (a client DOWN with col: true is broadcast without col). Wait about 150 ms before asserting a refusal.
- collisionEndsMatch: a server with match { scoreLimit: 2, restartMs: 300 }; set room().score to [1,1]; Red rams Blue; MATCH end with winner 0 and score [2,1].
- Server bots (manifest uploaded as the existing blocks do): enemy mid-air via sim.adapter.midAir, teammate mid-air, adapter.crash; read room().score and room().stats synchronously right after each call (snapshot before), then await the BOT_DOWNs for col and byBot.
  </action>
  <verify>
    <automated>npm run lint && npm run test:mp && npm run test:mp-browser</automated>
  </verify>
  <done>New checks midAirCollision, crashNoCredit, botHitValidation (ramCol), ramTeammateRefused, ramFarRefused, ramGraceRefused, pvpRamScores, ramWhileDeadRefused, clientCannotClaimCollision, collisionEndsMatch and the server-bot mid-air / crash checks pass, with every earlier check still green in all three suites; committed (e.g. "feat(mp): BOT-10 bot mid-airs and player rams score").</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: players can ram each other from the browser; the rammed player goes down; feed and docs</name>
  <files>src/mp/remotePlanes.js, src/mp/index.js, tests/mp-browser.mjs, MULTIPLAYER.md</files>
  <behavior>
    - Bravo's page, in TDM, calling the proxy ram of Alpha's plane sends HIT { target: Alpha's id, ram: true } to the server
    - A server DOWN naming this player while its page is still flying puts the page down (state._playerDown true) until the server's SPAWN
    - DOWN with col shows a COLLISION_MARK line naming the other pilot; a collision kill pays this player PVP_KILL_XP
  </behavior>
  <action>
Client side of player-vs-player rams and of server-originated downs, plus the scoring docs (BOT-10).

src/mp/remotePlanes.js: enablePvpTargets(hit, ram = null) keeps the ram callback; each enemy peer proxy gets ram: () => onRam?.(peer.id) next to damage (src/combat/collision.js already calls au.proxy.ram?.() before the local crash; do not edit it, it is shared code).

src/mp/index.js:
- Import playerDown from ../game/respawn.js and COLLISION_MARK from ./bots.js.
- Pass the ram callback only in teams modes (MODES[net.mode].teams): it sends MSG.HIT { target: peerId, ram: true }.
- onNet(MSG.DOWN) reads col too. First, if id === net.id and the page is not already down (state._playerDown false), call playerDown() — the server downed this plane (a ram); use playerDown, not triggerGameOver, so a debug `?invulnerable` page cannot stay airborne while the server holds it dead. Its playerDown hook still sends a DOWN, which the server ignores for a dead player (as for bot rams today). Then, for col: by === net.id -> awardKill(PVP_KILL_XP) and a highlighted line like "<mark> <victim> went down in a collision with you  +150"; id === net.id -> "<mark> Collided with <partner> — respawning"; else "<mark> <victim> collided with <partner>", where partner is nameOf(by) when by is set, else the bot name. Non-collision lines stay as they are. Update the module JSDoc (PvP paragraph) for rams.

tests/mp-browser.mjs:
- In tdmRamDownsBot (or a check right after it): Bravo's page reaches state._playerDown === true after the ram even though only the server downed it (poll on the page well inside the 3 s respawn), and shows a .kill-notif with COLLISION_MARK and "Collided with" plus the bot's name; respawned stays as is.
- New check tdmPvpRamClaimSent: attach a listener to Bravo's server-side socket (room().players.get(b.id).ws.on('message', ...), parse the JSON, collect hit messages with ram true), call the proxy ram of Alpha's plane in Bravo's page (airUnits id `peer-<a.id>`), and assert a HIT { target: a.id, ram: true } arrived; remove the listener after. The two pages are far apart, so the server refuses this claim: that is expected — tests/mp-server.mjs covers acceptance; this check proves the browser wiring.

MULTIPLAYER.md:
- A "Scoring (team deathmatch, BOT-10)" paragraph near the Fairness notes: enemy kill -> killer's team +1; collision between enemy planes (player-bot ram, bot-bot mid-air, player-player ram) -> both down, each team +1, each pilot a kill and a death, bots paid kill XP at respawn; a death with no enemy credit (terrain, ground, water, teammate bot mid-air, enemy-base fire, a DOWN with no server record) -> the other team +1; bot-vs-bot kills score; collision points can end a match (the rammed plane is scored first; nothing scores after the end); player-player rams are claims the server checks (enemy, both alive, no spawn grace, RAM_RANGE), with the lag limitation from design 2; planes pass through teammates.
- Update the table row "Collisions between players" (no longer "a crash for both"), the proxy air unit row (rams go to the server in TDM), the HIT / BOT_HIT / BOT_DOWN / DOWN message rows (ram, col; "No record: nobody scores" becomes the other team +1), the RAM_RANGE and BOT_XP constant rows, and add a dated log entry (2026-10-03, collision scoring, BOT-10; protocol stays 12).
  </action>
  <verify>
    <automated>npm run lint && npm run test:mp && npm run test:mp-browser</automated>
  </verify>
  <done>tdmRamDownsBot (with the page-down and feed assertions) and tdmPvpRamClaimSent pass, noPageErrors stays green, all three suites pass; `grep -c "BOT-10" MULTIPLAYER.md` is at least 1; committed (e.g. "feat(mp): BOT-10 player rams from the browser, collision feed, scoring docs").</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| browser -> server (WebSocket) | HIT { target, ram }, BOT_HIT { ram }, DOWN { by, byTeam, bot, col } are untrusted client claims |
| sim -> server.mjs | botDown events (by, col) are server-internal and trusted |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-adz-01 | Spoofing | server.mjs downPlayer via client DOWN | high | mitigate | Collision credit only from the server-internal third argument of downPlayer (set by ramPlayer and the BOT_HIT ram path); handle(MSG.DOWN) never passes it; the client's col field is ignored. Test clientCannotClaimCollision |
| T-adz-02 | Tampering | server.mjs ramPlayer (HIT ram) | medium | mitigate | Accepted only in teams modes, for an enemy target, both alive, neither in spawn grace, accepted positions (validated by acceptState) within RAM_RANGE; the rammer goes down too, so at most one ram per life (LIMITS.respawnMs). Tests ramTeammateRefused, ramFarRefused, ramGraceRefused, ramWhileDeadRefused |
| T-adz-03 | Tampering | roomSim playerHit ram on bots | medium | mitigate | WR-02 kept unchanged: other team, RAM_RANGE against the bot's recent poses, human set dead (one ram per life). Test botRamDowns (teammate ram refused) |
| T-adz-04 | Elevation of privilege | WR-04 client bot/byTeam hints | high | mitigate | Hints stay ignored in serverBots modes; a no-record DOWN now scores for the other team only, never for a claimed killer. Tests tdmScore, lastHitOneLifeOnly |
| T-adz-05 | Denial of service | griefing by suicide to feed the enemy team | low | accept | A DOWN is accepted once per life (3 s respawn); same effect as flying into the ground, which BOT-10 deliberately makes count |
| T-adz-06 | Tampering | banked bot XP (owedXp) | low | mitigate | Banked only from server-confirmed collisions (one per bot life), paid once at respawn, cleared by restartBot; removed bots drop their record |
| T-adz-07 | Denial of service | crafted ram / target field values | low | mitigate | decode() already drops objects with own toString/valueOf (CR-02); ram compared with === true; target looked up in the players Map; handle() is wrapped in try/catch |
| T-adz-SC | Tampering | npm/pip/cargo installs | high | accept | No package installs in this plan (no new dependencies) |
</threat_model>

<verification>
- `npm run lint` clean.
- `npm run test:mp` (tests/mp-server.mjs + tests/mp-sim.mjs) all PASS, including the updated and new BOT-10 checks.
- `npm run test:mp-browser` all PASS (needs a Chromium-based browser; BROWSER_PATH if not auto-detected).
- If an absolute-score assertion turns flaky because free-flying bots now score crashes, fix the test (snapshot deltas or debugRoom setup), never the rule; run `npm run test:mp` three times in a row before the last commit.
- `git log --oneline -3` shows three local commits on `multiplayer`; nothing pushed; `VibePilot.7z` and `backup/` untouched.
</verification>

<success_criteria>
- Every TDM death scores for someone: enemy kill or enemy collision -> the killer's team; no enemy credit -> the other team.
- Enemy collisions (player-bot, bot-bot, player-player) give each team +1 and each pilot one kill and one death; bots get the kill XP (paid at respawn).
- Bot-vs-bot shot kills score as before; WR-02 and WR-04 behaviour is unchanged.
- The kill feed marks collisions with COLLISION_MARK; a rammed player's browser goes down.
- Collision points can end a match through checkMatch.
- MULTIPLAYER.md documents the rules; lint + test:mp + test:mp-browser green; commits local only.
</success_criteria>

<output>
Create `.planning/quick/261003-adz-bot-10-collision-scoring/261003-adz-SUMMARY.md` (status: complete) when done. Mention for the orchestrator: BOT-10 can be marked Complete in .planning/REQUIREMENTS.md after verification.
</output>
