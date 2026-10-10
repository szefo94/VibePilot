# Phase 4: Capture the Flag, Co-op Waves and Rotation - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-10-10
**Phase:** 04-capture-the-flag-co-op-waves-and-rotation
**Areas discussed:** Flagi: zasady i odczucie, Boty w CTF, Kształt przebiegu co-op, Pokój rotacyjny

The discussion ran in Polish; options and answers are recorded here in English, with the owner's free-text answers paraphrased.

---

## Flagi: zasady i odczucie

### Where do the team flags stand?

| Option | Selected |
|--------|----------|
| At bases, no centre flag |  |
| At bases, centre pole stays as landmark |  |
| Halfway between start and centre |  |

**User's choice / notes:** At the team bases (near each team's start); the TDM centre pole stays as a neutral landmark and radar reference

### How does the flag carrier feel?

| Option | Selected |
|--------|----------|
| Slower, no boost, visible |  |
| Full speed, only visible | ✓ |
| Slower and unarmed |  |

**User's choice / notes:** Full speed, no handicap; only highly visible (flag-coloured trail + radar marker)

### What happens when the carrier is shot down?

| Option | Selected |
|--------|----------|
| Slow parachute, anyone catches |  |
| Fast drop, lies on the ground |  |
| Slow drop, own team returns by touch |  |

**User's choice / notes:** Flag descends slowly on a parachute (~20-30 s to the ground); anyone can catch it mid-air: an enemy continues the attack, a defender returns it home at once; on the ground/water it waits up to 30 s untouched, then returns

### How is the both-flags-taken stalemate broken?

| Option | Selected |
|--------|----------|
| Both flags return after 60 s |  |
| Capture counts without own flag home (half point) |  |
| Downed carrier's flag returns instantly |  |

**User's choice / notes:** After 60 s of both flags being carried, server-run artillery (flak) starts on both carriers: escalating damage bursts (e.g. every 3 s, growing), flak bursts drawn around the plane, HUD warning; the first carrier downed drops the flag and the stalemate ends. Flags do not teleport home; a carrier cannot drop the flag voluntarily

### Map for CTF in Phase 4

| Option | Selected |
|--------|----------|
| Islands now, bedroom map as its own phase |  |
| Bedroom map is a precondition, fold into Phase 4 |  |

**User's choice / notes:** CTF ships on the existing island maps; flag positions, routes and bounds must come from map data, not code, so a later map can replace them. The CTF play area is bounded and much smaller than today's very large map (size to be decided next)

### How large is the CTF arena?

| Option | Selected |
|--------|----------|
| 25-30 s |  |
| 15-20 s |  |
| 40-45 s |  |

**User's choice / notes:** About 25-30 s of flight between the flags at full speed; the CTF play area is bounded and much smaller than today's 2000-unit map

### What happens at the arena boundary?

| Option | Selected |
|--------|----------|
| Warning + 5 s then damage |  |
| Hard wall as today |  |
| Soft auto-turn |  |

**User's choice / notes:** Three zones: safe area; crossing it starts a HUD caution with a countdown; a buffer of about 3 s of full-speed flight separates the caution line from the hard boundary; the hard boundary is drawn as a pulsing red hologram and touching it is instant death. A flag that would fall outside the safe area returns home (planner detail)

---

## Boty w CTF

### How do bots split roles?

| Option | Selected |
|--------|----------|
| Fixed by slot: ace hunts, 2 attack, 2 defend |  |
| Dynamic by match state |  |
| Fixed roles, team backfills a human's role |  |

**User's choice / notes:** Pilots per team is a room setting (as TDM, MATCH-08). Bot roles by ratio: 1/3 defend, 1/3 attack, 1/3 hunter; each bot has an assigned role; when humans are on the team, bots estimate roughly what the humans are doing and fill the missing role with their own numbers

### Own bots when a human carries the flag?

| Option | Selected |
|--------|----------|
| Attackers + hunters escort |  |
| Only hunters escort |  |
| No escort |  |

**User's choice / notes:** Attackers and hunters switch to escorting the human carrier; defenders stay at the home flag

### How effective are bots at capturing?

| Option | Selected |
|--------|----------|
| Real but slower than a good human |  |
| Full effectiveness | ✓ |
| Bots only carry, humans finish |  |

**User's choice / notes:** Full effectiveness: bots pick up, run and score flags at combat speed, no handicap

### Target priority of hunters / any bot when an enemy carries the flag?

| Option | Selected |
|--------|----------|
| Carrier > threat to own carrier > nearest |  |
| Nearest unless carrier on radar |  |
| Humans over bots, then carrier |  |

**User's choice / notes:** Fight as in TDM (nearest enemy) and react to a carrier on radar, but on meeting an escorted carrier group hit the most rational target: the nearest enemy escort/defender of the carrier, never force a path to the carrier through a formation's wall of fire

### Bots and the parachuting flag?

| Option | Selected |
|--------|----------|
| Both sides catch |  |
| Only attackers catch |  |
| Bots ignore it |  |

**User's choice / notes:** Both sides try to catch it when close: enemy attackers/hunters to take it, owner's defenders to return it by touch; decided by distance and role

### Role of the team ace?

| Option | Selected |
|--------|----------|
| Ace always hunter |  |
| Ace follows the ratio |  |
| Ace leads the attack wing |  |

**User's choice / notes:** The ace is always a hunter, outside the 1/3 ratio (which covers the other bots); the player's nemesis therefore hunts them in CTF

### Formation?

| Option | Selected |
|--------|----------|
| Loose formation en route |  |
| Individually as today |  |
| Tight formation always |  |

**User's choice / notes:** Attack and escort groups fly a loose formation en route (spacing, shared course), break into individual combat on contact and reform afterwards

### Radio lines?

| Option | Selected |
|--------|----------|
| Short radio lines |  |
| System messages only |  |

**User's choice / notes:** Yes: short bot radio lines about flag events and roles (took the flag, enemy has our flag, covering you, flag returned) on the nemesis radio channel, textContent only

### How do bots read a human's role?

| Option | Selected |
|--------|----------|
| Position + course, every few seconds |  |
| Position, role change on respawn |  |
| Human declares role in pause menu |  |

**User's choice / notes:** From position and heading: near own flag = defender, heading to the enemy flag or carrying = attacker, fighting mid-map = hunter; the role fill is recomputed about every 5 s with hysteresis

### Bots during the 15 s warmup?

| Option | Selected |
|--------|----------|
| Positions by role |  |
| Free fight as in TDM warmup |  |

**User's choice / notes:** Take up positions by role and circle: defenders over own flag, attackers form up near the start, hunters head to the centre; everyone moves at 'live'

### Do bots react to the score?

| Option | Selected |
|--------|----------|
| Light shift of one bot |  |
| No reaction |  |
| Trailing team all-in in the last 2 minutes |  |

**User's choice / notes:** Lightly: at a two-capture difference the trailing team shifts one bot to attack and the leading team one bot to defence

### Bots when stalemate artillery starts?

| Option | Selected |
|--------|----------|
| Carrier runs home, hunters focus enemy carrier |  |
| No behaviour change |  |

**User's choice / notes:** A bot carrier runs the shortest route home; hunters and defenders throw everything at the enemy carrier so their own flag returns

---

## Kształt przebiegu co-op

### Relation to today's Co-op mode (shared Ace Hunt + Freaky plot, free flight, host-run)?

| Option | Selected |
|--------|----------|
| Replace Co-op |  |
| New 'Waves' mode beside it |  |
| Room option: free flight or run |  |

**User's choice / notes:** The wave run REPLACES today's Co-op in multiplayer rooms: 'Co-op' means the wave run with a clear win/loss; shared Ace Hunt and the plot leave MP (they stay in single-player). Mode list stays TDM, CTF, Co-op, PvP, Shared skies

### What is a wave?

| Option | Selected |
|--------|----------|
| Bot wing + periodic ground objective |  |
| Air bots only |  |
| Alternating air/ground waves |  |

**User's choice / notes:** A wing of enemy server bots of rising tiers; every 2-3 waves also a ground objective (destroy a base or a convoy, reusing the existing shared ground units whose HP the server owns) so bombs and napalm matter

### Does the human team get allied bots?

| Option | Selected |
|--------|----------|
| Allied bots fill the wing |  |
| Humans only |  |
| One wingman only for a solo player |  |

**User's choice / notes:** Yes, as in TDM: the creator sets pilots per team, humans take slots, allied bots (same tiers) fill the rest; waves scale from the number of humans. Plus a 'lone wolf' room option: humans only, no allied bots

### How does the shared respawn pool work?

| Option | Selected |
|--------|----------|
| 3 per human, +1 per clean wave |  |
| Fixed pool by wave count |  |
| Refill every wave |  |

**User's choice / notes:** Pool = 3 lives per human (2 humans = 6), +1 after every wave finished without a loss; a downed pilot returns after 3 s while the pool lasts; last pilot down with an empty pool = run lost. Allied bots do not consume the pool

### How do waves scale?

| Option | Selected |
|--------|----------|
| More bots per player + higher tiers per wave |  |
| Count only |  |
| Tier only |  |

**User's choice / notes:** Enemy count grows with the number of humans (e.g. 2 per player + 1); later waves swap weak bots for medium and aces; planner picks the numbers

### What makes the end grade?

| Option | Selected |
|--------|----------|
| Waves + losses + time |  |
| Completion percent only |  |
| Individual grades |  |

**User's choice / notes:** Team grade S/A/B/C/D from waves cleared (boss worth most) minus pool lives used plus a tempo bonus; S needs a run without losing a life; individual XP and medals as in TDM alongside

### How many waves and who decides?

| Option | Selected |
|--------|----------|
| Creator picks 5-8 |  |
| Fixed 6 |  |
| By player count |  |

**User's choice / notes:** The room creator picks 5, 6, 7 or 8 in the Create-room dialog (default 6); the last wave is always the boss

### Breather between waves?

| Option | Selected |
|--------|----------|
| 20 s with refill |  |
| 10 s countdown only |  |
| 45 s with rally point |  |

**User's choice / notes:** About 20 s: wave summary on the HUD, countdown, pool casualties return; skippable when every human presses ready. NO instant refill: HP comes from medkit pickups that spawn where the wave was fought, pinged on the radar; ammo regenerates at the game's normal default rate

### Host leaves during the host-run boss wave?

| Option | Selected |
|--------|----------|
| New host takes over at current HP |  |
| Boss wave restarts |  |
| Run ends with a grade without the boss |  |

**User's choice / notes:** The next player becomes host and takes over the boss at its current HP; the server keeps the boss HP/state from the host's reports so the run continues after a few seconds

### After a lost run (empty pool)?

| Option | Selected |
|--------|----------|
| Results then vote restart/retry (retry caps grade at B) |  |
| Always from wave 1 |  |
| Retry without penalty |  |

**User's choice / notes:** Results screen with the grade (20 s as in TDM), then a vote: restart from wave 1, or, if most humans choose it, retry the last wave with a fresh pool and the maximum grade capped at B

### Which Freaky boss closes the run?

| Option | Selected |
|--------|----------|
| Random from a pool matched to run length |  |
| Always the same boss |  |
| Creator picks the boss |  |

**User's choice / notes:** Deferred by the owner to a later discussion; for now the planner picks a boss pool (research: balance from CAMP-04). Owner's direction for difficulty: strength should climb along a reasonably progressive curve (he suggested ~x^2 for the HP/attack budget); Claude's proposal to validate in research: in-run budget B(w) = B0 * (1 + 0.35*(w-1))^1.5 on bot count and tiers with a ~20% lighter wave right before the boss (sawtooth / flow-channel pattern); for a future endless tail, geometric growth (enemy HP and damage x1.15 per wave, +1 enemy every two waves) rather than a pure power curve

### Wave names/announcements and a ground-objective timer?

| Option | Selected |
|--------|----------|
| Radio announcement, no timer |  |
| Announcement + 90 s timer |  |
| HUD counter only |  |

**User's choice / notes:** A short radio announcement for every wave (e.g. 'Wave 3: a wing of aces from the north', 'Convoy to the south, destroy it'); the ground objective has no on-screen timer: while it lives it fires and calls reinforcements periodically, so pressure rises by itself

### Difficulty setting besides wave count?

| Option | Selected |
|--------|----------|
| No, from waves and players only |  |
| Easy / Normal / Hard as in SP |  |

**User's choice / notes:** Yes, difficulty tiers exist in the room settings, but a tier only means a steeper and faster progression curve (the same base, larger growth per wave), not a separate balance; waves still scale with humans and wave number

### Results screen after a run?

| Option | Selected |
|--------|----------|
| Grade + breakdown + pilot table |  |
| Grade only |  |
| Grade + HP chart |  |

**User's choice / notes:** Team grade in large letters, below it waves cleared, losses, time, then the pilot table with XP and medals (same layout and DOM rules as the TDM results from Phase 3); allied bots in the table with the BOT badge

### How do allied bots count in the run result?

| Option | Selected |
|--------|----------|
| Bot kills clear waves but do not count toward grade/XP |  |
| Count fully |  |
| Bots lower the grade cap |  |

**User's choice / notes:** Fully, as team members: the team grade makes no distinction between human and bot contributions (the owner accepts that a run with allied bots can grade as well as lone wolf)

### What goes into the pilot career from a co-op run?

| Option | Selected |
|--------|----------|
| XP, medals + best grade per length |  |
| XP and medals only | ✓ |

**User's choice / notes:** XP and medals as from TDM, plus the best grade per run length (e.g. '6 waves: A', '8 waves: B') shown on the Pilot tab of the Hangar; mission/match counters grow; stored as a new section within save format 1 (older clients drop it)

### A player joining mid-run?

| Option | Selected |
|--------|----------|
| Join at next wave, take a bot slot, pool +1 |  |
| Join immediately in flight |  |
| Wait for a new run |  |

**User's choice / notes:** Spectates until the current wave ends (team camera, wave counter), then starts in the breather in place of the weakest allied bot; the pool grows by +1 (not +3) so joining is not an exploit; grade and XP count from the wave of entry

### Lone wolf pool and scaling?

| Option | Selected |
|--------|----------|
| Same rules, no allied bots |  |
| Smaller waves in lone wolf |  |
| Larger pool in lone wolf |  |

**User's choice / notes:** Proportional to the normal co-op rules (pool per human, waves scaled from humans) with a small allowance on top; the planner sizes the allowance (e.g. +1 pool life per human or ~10% lighter waves). Lone wolf is marked on the results screen and in the career grade ('6 waves, lone wolf: A')

### Medkits in the breather?

| Option | Selected |
|--------|----------|
| One per human, full heal, vanish at next wave |  |
| Fewer than humans, half heal |  |
| Persist through the wave |  |

**User's choice / notes:** One medkit per pilot, humans AND allied bots alike, spawned where the wave ended, visible to everyone, full heal, first come first served, unclaimed ones vanish when the next wave starts; medkits are enlarged and have a unique animation that leads the eye toward them (plus the radar ping)

### Allied bots during a wave?

| Option | Selected |
|--------|----------|
| Stick to humans and cover |  |
| Split into cover and independent attack |  |

**User's choice / notes:** They stick to the humans and cover them, flying a loose formation with the nearest human, fighting what attacks them, and bombing the ground objective together with the humans when they approach it; they never win a wave on their own from afar

---

## Pokój rotacyjny

### What is rotation on the room list?

| Option | Selected |
|--------|----------|
| Separate mode with default room |  |
| Cycle option on any room |  |

**User's choice / notes:** A separate 'Rotation' mode beside TDM, CTF, Co-op, PvP and Shared skies, with its own always-open default room; the room list shows the current mode and what is left. Creating a rotation room opens first a menu to choose which modes belong to the rotation, then a second menu to set each chosen mode's rules (pilots per team, kill limit, waves, etc., appropriate to that mode)

### Order and rules of the cycle?

| Option | Selected |
|--------|----------|
| Fixed order, default rules |  |
| Fixed order, creator sets rules per mode |  |
| Creator arranges the order |  |

**User's choice / notes:** In the creator's hands: the creator arranges the order of the chosen modes with a pleasant UI, e.g. draggable mode blocks (must also work by gamepad and touch per Phase 6 D-10), and sets each mode's rules in the second menu; the server's default rotation room uses TDM -> CTF -> co-op with each mode's defaults (30 kills / 8 min, 3 captures / 10 min, 6 waves)

### Teams across the mode switch?

| Option | Selected |
|--------|----------|
| Teams persist, co-op merges, then restored |  |
| Reshuffle every team match |  |
| Two wings in co-op |  |

**User's choice / notes:** Red/Blue assignments from TDM/CTF persist through the whole cycle; in co-op all humans fly together as one wing (allied bots fill), and the next team mode restores the previous teams

### Stats across the cycle?

| Option | Selected |
|--------|----------|
| Per-match + cycle table + cycle winner |  |
| Per-match only, sums in career |  |
| One result per cycle |  |

**User's choice / notes:** Per-match results and XP as today, plus a cycle tab on the Tab scoreboard (kills, captures, waves, cycle points) and, after a full loop, a short 'cycle winner' screen with an XP bonus before the cycle restarts

### Team and stats for a player joining mid-cycle?

| Option | Selected |
|--------|----------|
| Smaller team, bot slot, cycle stats from zero |  |
| Cycle stats levelled to the average |  |
| Player picks the team in the lobby |  |

**User's choice / notes:** Joins the team with fewer humans and takes the weakest bot's slot (as TDM today); in co-op enters at the next wave; their cycle-table row starts at zero

### Cycle when the room empties?

| Option | Selected |
|--------|----------|
| Pause 30 s then reset to first mode |  |
| Pause indefinitely in place |  |

**User's choice / notes:** Today's emptyRoomTtl rule stays (30 s pause, then the room is removed); the default rotation room is never removed, it resets to the first mode with an empty cycle table, so the first new player always starts with TDM

---

## Claude's Discretion

- Exact numbers (pickup radius, parachute rate, artillery cadence and ramp, arena size for 25–30 s between flags, caution countdown, flak visuals, carrier trail).
- Objective XP and medal values for CTF and co-op events (combat-themed medals only unless the owner adds one).
- Role-inference signals and hysteresis for bots; formation spacing; map-data format for flags and routes.
- Boss pool for the co-op finale; medkit model and animation; results layouts; protocol additions; server storage of the cycle table.

## Deferred Ideas

- Bedroom CTF map (own phase): an objective-mode map that replaces the islands with a teenager's bedroom in the style of Airfix Dogfighter, planes as realistic toy planes. Room scale 2.5 m x 5 m. Bed (~2 m along the narrow wall) with bedding, window above the bed, door beside the bed, desk on the opposite side with an RGB PC under it, Razer mouse and RGB keyboard with a radial lighting program on it, giant office chair, chandelier with a ceiling fan and hanging trinkets, rock-band posters on the walls (some with folded corners), random toys on the floor. Obstacles and narrow acrobatic passages the planes must fly through for power plays and tricks. Balanced layout; one map is enough for tests.
- Endless escalation after the boss (survival tail): after several boss runs the difficulty keeps rising and enemies keep coming until the players and their allied bots are overwhelmed; a future top-score / leaderboard mechanic. Owner wants a reasonably progressive curve (suggested ~x^2 on HP/attack); Claude's note: survival modes usually use geometric growth with a small ratio (e.g. x1.15 per wave) so the overwhelm point is predictable. Needs a leaderboard store, which is out of scope while persistence is browser-only.
- Backlog topics the owner asked to keep: objective XP and medals for CTF/co-op, carrier HUD and flag-state indicators, phone ergonomics in the tight arena, language of bot radio lines.
- Which Freaky boss closes a co-op run (owner decides later).
