# Phase 4: Capture the Flag, Co-op Waves and Rotation - Context

**Gathered:** 2026-10-10
**Status:** Ready for planning

<domain>
## Phase Boundary

Two new match modes on the server's bots plus a rotation room. **CTF:** each team has a server-owned flag at its base; flying through the enemy flag picks it up, bringing it home while your own flag is home scores; 3 captures or 10 minutes; a downed carrier's flag parachutes down, can be caught mid-air and returns after 30 s untouched; a stalemate with both flags taken is broken by server artillery; bots attack, defend and hunt so one human with bots on both teams gets a full match. **Co-op:** the wave run *replaces* today's free-flight Co-op in multiplayer rooms: 5–8 waves of server bots (with a ground objective every few waves), a shared respawn pool, scaling with the humans, a host-run Freaky boss as the last wave, a team grade. **Rotation:** a separate mode whose room cycles through modes the creator arranges (default TDM → CTF → co-op), keeping slot, team and stats across every switch. Requirements: CTF-01..04, COOP-01..04, MATCH-05. Mode: mvp. Research flag: how bots play the CTF objectives.

Not in this phase: the bedroom CTF map (deferred, its own phase), an endless/survival mode with a leaderboard (deferred), server-run bosses (out of scope this milestone), the campaign (Phase 5), the standalone app (Phase 7). Phase 2 (Pi go-live) stays paused; room caps keep the Phase 3 placeholder.

</domain>

<decisions>
## Implementation Decisions

### Carried forward (locked earlier)
- Bots are server-run (`server/sim`), five slots per team in tiers ace / 2 medium / 2 weak, kills by bots count, 3 s respawn, no room difficulty option for bots in TDM (Phase 1 D-09..D-16).
- Match lifecycle is generic on the server: 15 s warmup → live → sudden death → 20 s results → next; winner-heavy payout, draw pays half, leaving mid-match keeps personal XP (Phase 3 D-08, D-10, D-15..D-17). In-match level boost capped at level 3 in CTF as in TDM (D-09, MATCH-06).
- The room creator sets rules in the Create-room dialog; the server clamps them against `ROOM_CAPS` (Phase 3 D-11, MATCH-07/08).
- Rank and career are cosmetic only; medals are combat-themed (Phase 3). Single trunk `master`, never push, golden `aceTrace` exact, single-player never loads `src/mp` / `src/net`.
- The Freaky boss in the last co-op wave is host-run (roadmap note, COOP-04).
- Menus and dialogs, including the room picker and Create-room, work by gamepad and touch (Phase 6 D-10); every text goes through `textContent`.

### CTF: flags and arena
- **D-01:** Each team's flag stands **at its base, near the team's start**; the TDM centre pole (`src/net/teamFlag.js`, `src/mp/flag.js`) **stays as a neutral landmark** and radar reference in CTF.
- **D-02:** The carrier flies at **full speed with no handicap**; it is only highly visible: a flag-coloured trail and a radar marker visible to both teams.
- **D-03:** A downed carrier's flag **descends slowly on a parachute** (about 20–30 s to the ground). **Anyone can catch it mid-air:** an enemy continues the attack with it, a defender returns it home at once. On the ground or water it waits up to 30 s untouched, then returns home. A flag that would come down outside the safe area returns home (planner detail).
- **D-04:** Stalemate (both flags carried): after **60 s** the server starts **artillery on both carriers**: escalating damage bursts (e.g. every 3 s, growing), flak bursts drawn around the plane, a HUD warning. The first carrier downed drops the flag and the stalemate ends. Flags never teleport home for this reason; a carrier cannot drop the flag voluntarily. — **Reversibility:** costly — server-side damage to players is a new authority path (today the server only relays PvP and bot hits); its protocol field and the client flak rendering would both have to go.
- **D-05:** The CTF play area is **bounded and much smaller than today's map**: about **25–30 s of full-speed flight between the flags**. Three zones: a safe area; crossing its edge starts a HUD caution with a countdown; a buffer of about **3 s of full-speed flight** separates the caution line from the **hard boundary, drawn as a pulsing red hologram; touching it is instant death**.
- **D-06:** CTF ships on the **existing island maps**. Flag positions, bases, bounds and the bots' routes **come from map data, not code**, so a later map (the deferred bedroom map) replaces them without touching the mode. — **Reversibility:** one-way in spirit — hardcoding positions now would make the bedroom-map phase a rewrite of the mode.

### CTF: bots
- **D-07:** Pilots per team is a room setting (as TDM, MATCH-08). Bot roles follow a ratio: **1/3 defend, 1/3 attack, 1/3 hunt**; every bot has an assigned role. **The team ace (★★★) is always a hunter, outside the ratio**, so a player's nemesis hunts them in CTF.
- **D-08:** When humans are on the team, bots **read each human's role from position and heading** (near own flag = defender, heading to the enemy flag or carrying = attacker, fighting mid-map = hunter), recompute the role fill about every 5 s with hysteresis, and **fill the missing role with their own numbers**.
- **D-09:** When a **human carries the flag, attackers and hunters switch to escorting** them; defenders stay at the home flag.
- **D-10:** Bots capture at **full effectiveness** (pick up, run and score at combat speed, no handicap).
- **D-11:** Target choice: bots fight **as in TDM (nearest enemy) and react to an enemy carrier on radar**, but on meeting an escorted carrier group they hit the **most rational target, the nearest escort or defender of the carrier**; they never force a path to the carrier through a formation's wall of fire.
- **D-12:** Both sides go for a **parachuting flag when close** (enemy attackers/hunters to take it, the owner's defenders to return it by touch), decided by distance and role.
- **D-13:** Attack and escort groups fly a **loose formation en route** (spacing, shared course), break into individual combat on contact, and reform afterwards.
- **D-14:** **Warmup:** bots take positions by role and circle (defenders over the home flag, attackers forming up near the start, hunters toward the centre); everyone moves at live.
- **D-15:** **Score reaction, light:** at a two-capture difference the trailing team shifts one bot to attack and the leading team one bot to defence.
- **D-16:** **Stalemate artillery:** a bot carrier runs the shortest route home; hunters and defenders throw everything at the enemy carrier.
- **D-17:** Bots send **short radio lines** about flag events and roles (took the flag, enemy has our flag, covering you, flag returned) on the nemesis radio channel.

### Co-op wave run
- **D-18:** The wave run **replaces today's Co-op** in multiplayer: the room mode `coop` means the run with a clear win and loss; shared Ace Hunt and the Freaky plot leave MP (they stay in single-player). The mode list stays TDM, CTF, Co-op, PvP, Shared skies (+ Rotation). — **Reversibility:** costly — `src/mp/coop.js` / `plot.js` host-run paths are removed from the MP client; bringing free-flight co-op back would be a new mode.
- **D-19:** A wave is a **wing of enemy server bots of rising tiers**; **every 2–3 waves a ground objective** too (destroy a base or a convoy, reusing the shared ground units whose HP the server already owns), so bombs and napalm matter. The ground objective has **no timer**: while it lives it fires and calls reinforcements periodically.
- **D-20:** **Allied bots fill the human wing** as in TDM (creator sets pilots per team, humans take slots, same tiers); waves scale from the number of humans. **Lone wolf** is a room option: humans only, with the normal proportional scaling plus a small allowance (planner sizes it, e.g. +1 pool life per human or ~10 % lighter waves); lone wolf is marked on the results and in the career grade.
- **D-21:** **Respawn pool:** 3 lives per human (shared), **+1 after every wave cleared without a loss**; a downed pilot returns after 3 s while the pool lasts; the last pilot down with an empty pool loses the run. Allied bots do not consume the pool.
- **D-22:** **Scaling:** enemy count grows with the humans (e.g. 2 per player + 1) and later waves swap weak bots for medium and aces. **Difficulty tiers exist in the room settings but only steepen the curve** (same base, larger growth per wave), never a separate balance.
- **D-23:** The creator picks **5, 6, 7 or 8 waves** in the Create-room dialog (default 6); the last wave is always the boss.
- **D-24:** **Breather about 20 s:** wave summary on the HUD, countdown, pool casualties return; skippable when every human presses ready. **No instant refill:** HP comes from **medkits**, one per pilot (humans and allied bots alike), spawned where the wave ended, visible to all, full heal, first come first served, gone when the next wave starts; medkits are **enlarged with a unique animation that leads the eye to them** plus a radar ping. Ammo regenerates at the game's normal rate.
- **D-25:** **Host leaves during the boss wave:** the next player becomes host and takes the boss over at its current HP; the server keeps the boss HP/state from the host's reports. — **Reversibility:** costly — boss state becomes a server-held, protocol-carried record.
- **D-26:** **After a lost run:** results with the grade (20 s), then a vote: restart from wave 1, or, if most humans choose it, **retry the last wave** with a fresh pool and the **maximum grade capped at B**.
- **D-27:** **Grade S/A/B/C/D for the team:** points for waves cleared (boss worth most) minus pool lives used plus a tempo bonus; S needs a run without losing a life. **Allied bots count fully as team members** in the grade. Individual XP and medals as in TDM alongside.
- **D-28:** **Results screen:** the team grade in large letters, below it waves, losses and time, then the pilot table with XP and medals (TDM results layout from Phase 3; allied bots with the BOT badge).
- **D-29:** **Career:** XP and medals as from TDM plus the **best grade per run length** (e.g. "6 waves: A", lone wolf marked) on the Hangar's Pilot tab; mission/match counters grow; a new section within save format 1.
- **D-30:** **Joining mid-run:** spectate until the wave ends (team camera, wave counter), then start in the breather in place of the weakest allied bot; the pool grows by +1 (not +3); grade and XP count from the wave of entry.
- **D-31:** **Allied bots in a wave** stick to the humans: loose formation with the nearest human, fight what attacks them, bomb the ground objective together with the humans; they never win a wave alone from afar.
- **D-32:** Every wave gets a **short radio announcement** ("Wave 3: a wing of aces from the north", "Convoy to the south, destroy it").
- **D-33:** **Which boss** closes the run is deferred by the owner to a later discussion; the planner picks a boss pool. The owner wants strength to climb a reasonably progressive curve (he suggested about x² for the HP/attack budget). Claude's proposal for research to validate: in-run budget `B(w) = B0 · (1 + 0.35·(w−1))^1.5` on bot count and tiers, with a ~20 % lighter wave right before the boss (sawtooth / flow-channel pattern).

### Rotation room
- **D-34:** **Rotation is a separate mode** beside the others, with its own always-open default room; the room list shows the current mode and what is left. Creating a rotation room opens **first a menu to choose which modes join the rotation and in what order (draggable mode blocks, usable by pad and touch), then a menu to set each chosen mode's rules** (pilots per team, kill limit, captures, waves, lone wolf, etc.). The default rotation room runs TDM → CTF → co-op with each mode's defaults.
- **D-35:** **Teams persist** through the whole cycle: Red/Blue from TDM/CTF carry over; co-op merges all humans into one wing (allied bots fill); the next team mode restores the previous teams.
- **D-36:** **Stats:** per-match results and XP as today, plus a **cycle tab on the Tab scoreboard** (kills, captures, waves, cycle points) and, after a full loop, a short **cycle winner** screen with an XP bonus before the cycle restarts.
- **D-37:** A player **joining mid-cycle** goes to the team with fewer humans, takes the weakest bot's slot (co-op: at the next wave); their cycle row starts at zero.
- **D-38:** An **empty room** pauses 30 s as today (`emptyRoomTtl`); the default rotation room is never removed, it resets to the first mode with an empty cycle table.

### Claude's Discretion
- Exact numbers: pickup radius, parachute descent rate, artillery cadence and damage ramp, arena dimensions that give 25–30 s between flags, caution countdown length, flak visuals, carrier trail look.
- Objective XP and medal values for captures, returns, carrier kills, waves and grades (combat-themed medals only; Phase 3's "combat medals only" stands, so a new objective medal needs the owner's nod).
- Role-inference signals and hysteresis for D-08; formation spacing; how bot routes come from map data.
- Boss pool for D-33; medkit model and animation; results layouts within the Phase 3 DOM rules; protocol additions (additive v12 fields unless a breaking change is needed).
- How the cycle table and cycle winner are stored on the server; what the room list shows for a rotation room.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope
- `.planning/ROADMAP.md` § Phase 4 — goal, success criteria, research flag, boss note
- `.planning/REQUIREMENTS.md` — CTF-01..04, COOP-01..04, MATCH-05 (and MATCH-01, MATCH-06..08 as already built)
- `.planning/PROJECT.md` — constraints, key decisions (bots on the server, cosmetic rank, collision scoring)

### Prior phases
- `.planning/phases/01-server-run-bots-in-tdm/01-CONTEXT.md` — bot tiers, server bullets, missiles and flares, respawn (D-05..D-16)
- `.planning/phases/03-pilot-career-and-match-loop/03-CONTEXT.md` — match lifecycle, payout, level cap, Create-room dialog, medals, nemesis (D-08..D-17)
- `.planning/phases/06-controls-and-first-run-polish/06-CONTEXT.md` — gamepad menu navigation incl. room picker and Create-room (D-10), prompts
- `.planning/phases/03-pilot-career-and-match-loop/03-SECURITY.md` and `06-SECURITY.md` — threat patterns every new client → server message must follow (cleanRules, cleanPilot, textContent, scoring gates)
- `MULTIPLAYER.md` § 7 — protocol v12 message table, scoring rules, server-bot constants

### Code the phase builds on
- `src/net/protocol.js` — `MODES`, `MATCH`, `ROOM_CAPS`, `cleanRules`, `teamSpawn` / `teamRespawn`, `LIMITS`
- `src/net/teamFlag.js`, `src/mp/flag.js` — today's centre pole (geometry, minimap marker, bot patrol)
- `server/server.mjs` — match phases, `scoring(room)`, `payXp`, `awardMedals`, room lifecycle (`emptyRoomTtl`)
- `server/sim/roomSim.mjs`, `server/sim/botDirector.mjs`, `src/sim/ace.js` — bot slots, tiers, spawns, waypoints, `levelCap`
- `src/mp/coop.js`, `src/mp/plot.js` — today's shared enemies and host-run plot (co-op D-18 replaces the plot path; shared ground units stay for D-19)
- `src/mp/match.js`, `src/mp/careerLink.js`, `src/mp/scoreboard.js`, `src/mp/rooms.js`, `src/mp/lobby.js` — results, career link, Tab scoreboard, room picker and Create-room dialog
- `src/career/save.js`, `src/career/catalog.js` — save format 1 (new co-op grade section), medals
- `src/entities/bosses.js`, `src/game/quests.js` — Freaky bosses the host runs in the last wave

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/net/protocol.js` `MODES` table drives every mode switch (`teams`, `serverBots`, `match`, `levelCap`): CTF and co-op become new rows; rotation needs a room-level "current mode" above it.
- `src/mp/flag.js` + `src/net/teamFlag.js`: pole geometry, cloth texture, minimap marker and a patrol centre, reusable for team flags and the landmark.
- `server/sim/botDirector.mjs`: slots, tiers, nemesis naming and clear spawns; roles can hang off the slot. `roomSim.mjs` already exposes `pickups` (XP markers) that medkits can extend.
- `server/server.mjs` match state machine (`advanceMatch`, `scoring(room)`, results, `commitMatchEnd` on the client) is generic by design (Phase 3 D-15).
- `src/mp/coop.js` shared ground units with server-owned HP (`UNIT_HIT` relay, WELCOME `unitHp`): the co-op ground objective.
- Phase 3 results screen (`src/mp/match.js`, createElement/textContent, `HUMAN_KEY`, `medalsOf`) for the co-op grade and cycle winner screens.
- Phase 6 menu navigation (`session.js` `menuActivate` / `menuBack`, `controlsSettings.js` patterns) for the rotation dialog's blocks.

### Established Patterns
- Server authoritative for match state, scoring and bot combat; clients render. Every client message is cleaned on the server (`cleanRules`, `cleanNemesis`, `cleanPilot`); reports that score are gated by `scoring(room)`.
- No build step, vanilla ES modules; `src/sim` is DOM-free and shared with the server; nothing three.js is built at module load in MP modules (World Manifest hash); golden `aceTrace` exact.
- Browser suites are CPU-sensitive and run one at a time; mp-server Node tests are fast.

### Integration Points
- New `MODES` rows (`ctf`, `coop` rewritten, `rotation`), additive protocol v12 fields (flag state, carrier, parachute, artillery warning, wave number, pool, grade, cycle table).
- Create-room dialog (`src/mp/rooms.js`) gains captures/time for CTF, waves/lone wolf/difficulty for co-op, and the two-step rotation builder.
- Career save format 1: a co-op grade section (`src/career/save.js` sanitize must whitelist it).
- `README.md` / `MULTIPLAYER.md` mode docs change (Co-op redefined).

</code_context>

<specifics>
## Specific Ideas

- The owner pictures the CTF arena as tight and objective-driven; the deferred bedroom map (toy planes, Airfix Dogfighter feel) is the long-term home of the mode, so nothing in Phase 4 should assume islands.
- "Wall of fire": escorts flying in a loose formation around the carrier should make a frontal attack on the carrier irrational; bots must pick the nearest escort instead.
- Medkits should be big and theatrical, with an animation that pulls the eye, not a small pickup.
- The rotation builder should feel like arranging blocks, not filling a form.

</specifics>

<deferred>
## Deferred Ideas

- **Bedroom CTF map (own phase, to add to the roadmap):** an objective-mode map replacing the islands with a teenager's bedroom in the style of Airfix Dogfighter, planes as realistic toy planes. Room about 2.5 m × 5 m. A bed (~2 m along the narrow wall) with bedding and a window above it, the door beside the bed, a desk on the opposite side with an RGB PC under it, a Razer mouse and an RGB keyboard with a radial lighting program on it, a giant office chair, a chandelier with a ceiling fan and hanging trinkets, rock-band posters on the walls (some with folded corners), random toys on the floor. Obstacles and narrow acrobatic passages the planes must fly through for power plays and tricks. Balanced layout; one map is enough for tests.
- **Endless escalation after the boss (survival tail / leaderboard):** after several boss runs the difficulty keeps rising and enemies keep coming until the players and allied bots are overwhelmed; a future top-score mechanic. Owner wants a reasonably progressive curve (~x² on HP/attack); survival modes usually use geometric growth with a small ratio (e.g. ×1.15 per wave) so the overwhelm point is predictable. Needs a leaderboard store, out of scope while persistence is browser-only.
- **Gray areas the owner asked to keep in the backlog** (not discussed now): objective XP and medals for CTF/co-op events; the carrier's HUD and flag-state indicators; phone ergonomics in the tight CTF arena; the language of bot radio lines (Polish vs English).
- Which Freaky boss closes a co-op run — the owner will decide later (D-33).

</deferred>

---

*Phase: 04-capture-the-flag-co-op-waves-and-rotation*
*Context gathered: 2026-10-10*
