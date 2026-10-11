# Phase 8: Bedroom CTF Map - Context

**Gathered:** 2026-10-11
**Status:** Ready for planning

<domain>
## Phase Boundary

**This phase is the first of three parts** (8, 8.1, 8.2; the split was agreed with the owner on 2026-10-11 after research estimated 14–17 plans for the whole map).

**Phase 8 delivers, headlessly and with no rendering:** a shared DOM-free solid-volume collision engine and the authored bedroom data (room shell, furniture with flyable gaps, hard and soft surfaces, a turning ceiling fan, flag sites, starts, bot routes, passage exits, flag landing spots); a second arena row with solid edges; an authored server world that needs no World Manifest; the server's bots, bot bullets and missiles, wall kill and parachuting flag playing by the solids; bots following marked routes through passages, timing the fan and cutting off a hiding human; a whitelisted Map rule on CTF rooms and rotation steps with the protocol change that carries it. Proven by headless suites (`test:sim`, `test:mp`, `tests/ctf-balance.mjs` on both arenas, golden `aceTrace`).

**Phase 8.1 (next):** playing it in the browser as a greybox: the in-page world swap, client collision for the player's plane and weapons, HUD and minimap, the Create-room Map field and rotation builder, the debug fly-through URL.
**Phase 8.2 (after):** the looks: furniture meshes, posters, RGB, dusk lighting, toy finish, toy effects, scorch marks, phone budget.

The map as a whole: a teenager's bedroom flown by toy-scale planes, in the style of Airfix Dogfighter. Room about 2.5 m × 5 m with a bed (~2 m along the narrow wall) with bedding and a window above it, the door beside the bed, a desk opposite with an RGB PC under it, a gaming mouse and an RGB keyboard on it, a giant office chair, a chandelier with a ceiling fan and hanging trinkets, rock-band posters (some with folded corners) and random toys on the floor. Phase 4's CTF rules (flags, captures, parachute, stalemate artillery, roles) run in it unchanged.

Not in any of the three parts: the bedroom as a single-player map, toy-soldier ground units, the bedroom for TDM or co-op, a second bedroom layout. One balanced map is enough.

**How to read the decisions below:** every decision D-01..D-24 stays locked for the map as a whole. In THIS phase a decision is in scope for its shared-data and server side. Decisions tagged `[informational]` belong wholly to Phase 8.1 or 8.2 and are not tracked here; their client or visual halves are written in those phases' CONTEXT.md.

**Roadmap note:** the owner started this phase on 2026-10-11 ahead of Phase 7; the real dependency is Phase 4 (arena data, D-06). Phase 4 is executed but its human UAT (12 checks) is still pending, so this phase builds on unplaytested CTF.

</domain>

<decisions>
## Implementation Decisions

### Carried forward (locked earlier)
- Flag sites, starts, bounds and bot routes come from arena data, never mode code (Phase 4 D-06). Today `ARENAS` in `src/net/arena.js` has one row, `islands`.
- The carrier flies at full speed and is highly visible (D-02); a downed carrier's flag parachutes, can be caught mid-air and returns home after 30 s untouched (D-03); a both-flags-carried stalemate is broken by server artillery after 60 s (D-04).
- Bot roles are 1/3 defend, 1/3 attack, 1/3 hunt with the team ace always a hunter; bots read human roles and fill the gap; attackers and hunters escort a human carrier (D-07..D-09, D-13).
- Server authoritative for match state, scoring and bot combat; every client message is cleaned on the server; no build step; `src/sim` stays DOM-free; golden `aceTrace` exact; single-player never loads `src/mp` / `src/net`; commit locally, never push.

### Room size and flag sites
- **D-01:** **Huge room, tiny plane.** The plane is fly-sized next to the furniture. The flags are about **25–30 s of full-speed flight apart**, as in the islands arena, so Phase 4's CTF pacing, artillery timing and bot tuning carry over. Furniture is landscape-sized.
- **D-02:** **Bed vs desk.** One team's flag stands on the bed (hills of bedding under the window), the other on the desk among the keyboard and mouse. The room's long axis is the run; the chair, the chandelier with its fan and the floor toys sit in between.
- **D-03:** **The two bases are tuned to match**, not mirrored: equal distance to the middle, the same count and width of approach routes, similar cover around each flag. Fairness is checked by bot-vs-bot capture rates, as the islands arena was (`tests/ctf-balance.mjs`). No side swapping.
- **D-04:** *(this phase: arena row, server wall kill, bots; the client HUD half is Phase 8.1)* **The room itself is the arena's edge.** Walls, floor and ceiling are solid; hitting one is a crash like hitting the ground. The red hologram wall, the caution band and the TURN BACK countdown are **not used in this map**. The door and the window are closed scenery. — **Reversibility:** costly — the arena row today carries `bounds` and `caution` that the server, the bots (`arenaOutsideSoft`) and the client HUD all read; a map with solid limits and no caution band changes what those fields mean for one arena.

### Passages and what kills you
- **D-05:** *(this phase: the shared engine, the room data and the server's bots; the player's own collision is Phase 8.1)* **Every real gap is flyable:** under the bed, under the desk past the RGB PC, between the chair's legs and wheels, between the chandelier's arms, behind the monitor. Furniture is true 3D; planes fly under and through it. — **Reversibility:** costly — the game has only a ground height field today (`src/sim/heightField.js`, `heightAt`), with no ceiling or overhang anywhere, on the client or in the server's room simulation. Solid 3D obstacles are a new collision path on both sides; going back to "over and around only" would discard it.
- **D-06:** *(this phase: hard/soft tags in the data and their effect on server bots; the player's side is Phase 8.1)* **Hard things crash, soft things forgive.** Desk, walls, chair, PC, floor and other hard pieces are an instant crash, as terrain is today. Soft things (bedding, curtains, a plush toy) only cost HP and bounce or slow the plane.
- **D-07:** **The ceiling fan turns slowly;** its blades are a moving obstacle a pilot times a pass through. Nothing else in the room physically moves. The fan's angle must be the same on the server and on every client.
- **D-08:** *(this phase: server bot bullets, bot missiles and their lock; the player's weapons are Phase 8.1)* **Furniture is real cover.** Bullets and missiles stop on furniture; missile lock breaks when the target goes behind something. The server's bot bullets and missiles respect it too.
- **D-09:** `[informational]` *(Phase 8.1 for the bursts, 8.2 for scorch marks; in this phase only: the room has no units and no pickups)* **Bombs and napalm stay usable as area weapons.** The room has no enemy bases or ground units and nothing shoots back from the ground. Bombs and napalm burst on furniture and the floor (useful against a low carrier or a guarding circle) and leave scorch marks that fade.

### Bots in the room
- **D-10:** **Bots fly marked routes.** The map data carries hand-laid routes, including routes through the main passages (under the bed, under the desk). Bots follow them and never crash into furniture on their own. The trickiest gaps have no route and stay a human-only shortcut.
- **D-11:** **Bots time the fan's blades like a human.** Bot routes may pass through the fan's disc and bots time their pass. The owner chose this over the recommended "steer clear", knowing a bot will sometimes die to the fan in view.
- **D-12:** **A flag only settles in reachable spots.** The map marks where a parachuting flag may land; a flag drifting into a dead corner slides to the nearest marked spot or returns home (Phase 4 already returns a flag that comes down outside the safe area). Bots can always reach a landed flag by a marked route.
- **D-13:** **Chasers cut a hiding human off at the exits.** The map marks each passage's exits; when a human dives into a gap without a bot route, the chasing bots split and fly round to the far side. Hiding buys seconds, not safety.

### Where the map appears
- **D-14:** *(this phase: the whitelisted Map rule, the arena choice on the server and the protocol field; the Create-room field is Phase 8.1)* **Map is a Create-room choice for CTF:** Islands or Bedroom. Both stay playable. The always-open default CTF room uses the bedroom.
- **D-15:** *(this phase: the server picks the arena and world per room and per rotation step; the page's world swap and the deferred-item fix are Phase 8.1)* **Bedroom plays in CTF rooms and in the CTF step of rotation rooms.** This includes fixing the Phase 4 deferred item "The arena a rotation page draws is the first one it meets", so a page can swap its world and arena between steps. TDM, co-op and single-player stay on the islands.
- **D-16:** `[informational]` *(Phase 8.1)* **A debug fly-through URL flag** opens the bedroom with no bots and no match, for tuning, screenshots and a look around. Developer-facing, not in any menu.
- **D-17:** `[informational]` *(Phase 8.2)* **Invented look-alikes for brands and bands:** a green-glowing gaming mouse with a made-up logo, posters for made-up bands in recognisable rock styles. No real trademarks, logos or artwork (the game is public on GitHub Pages). The roadmap's "Razer mouse" is read as this look-alike.

### Toy-plane look
- **D-18:** `[informational]` *(Phase 8.2)* **Toy finish on the same models:** the existing plane shapes get a glossy plastic material and a moulded look, only in this map. Career paints, decals, titles and trails still show.
- **D-19:** `[informational]` *(Phase 8.2)* **Toy-flavoured effects:** a downed plane breaks into plastic parts that tumble and bounce on the floor or bedding; smaller sparks and puffs replace big fireballs. Tracers stay as they are so fights remain readable.

### Lighting and mood
- **D-20:** `[informational]` *(Phase 8.2)* **Fixed dusk.** Warm low light through the window on the bed side; the desk side is lit by the monitor and the RGB glow. The same for every match; the room does not follow the day/night cycle.
- **D-21:** `[informational]` *(Phase 8.2)* **RGB:** the keyboard runs a radial ripple lighting program; the mouse and the PC breathe slowly through colours. The owner asked specifically that the keyboard and the mouse on the desk shine with RGB. It is light only (nothing moves) and pure decoration, not tied to match events.

### Decided after research (2026-10-11)
- **D-22:** `[informational]` **The map is built in three phases:** 8 (collision engine, room data, server and bots, headless), 8.1 (greybox play in the browser), 8.2 (looks and effects). A greybox room is flyable after 8.1.
- **D-23:** **The fan has a bot route and a safe alternative.** A ceiling fan's disc is horizontal, so passing through it means climbing or diving through the blades. One bot route goes through the blades with a wait-for-the-gap gate; the open space above the fan is the normal route. Bots use the blade route sometimes and a few losses are accepted. This refines D-11.
- **D-24:** **The always-open rotation room keeps its CTF step on the islands.** A rotation the creator builds can pick the bedroom per CTF step. The default CTF room (`lobby`) uses the bedroom (D-14). — **Reversibility:** reversible — one data value on the default rotation row.

### Claude's Discretion
- Scale: research proposes 1 m = 330 world units (a room of about 825 × 1650 × 825 units, flags about 1294 units apart); accepted as the starting point, tune by the bot-vs-bot balance run.
- Medkits and other pickups indoors: none in this version.
- Exact numbers: world-unit size of the room, flag-site coordinates, team starts and respawn points, pickup radius indoors, fan speed and blade count, soft-surface HP cost and bounce, scorch fade time.
- How the 3D obstacles are represented (boxes, heightfield plus ceilings, or another scheme) and how the server gets them, given the room is authored rather than seeded.
- How routes, passage exits and flag landing spots are expressed in the arena data.
- Detail level and phone performance: how much clutter (bedding folds, trinkets, poster corners, floor toys) and whether the quality setting thins it. Not discussed; keep phones smooth.
- Name and form of the debug URL flag; the look of the toy plastic material; which soft objects exist.
- Formation flying and defender behaviour indoors, within Phase 4's role rules.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope
- `.planning/ROADMAP.md` § Phase 8 — goal and room description (owner, 2026-10-10); no requirements mapped yet
- `.planning/PROJECT.md` — constraints: vanilla ES modules, vendored Three.js r164, no build step, Raspberry Pi 5 server budget, landscape mobile
- `.planning/REQUIREMENTS.md` — CTF-01..04 and MATCH-05 (built in Phase 4) that this map must keep satisfied

### Prior phases
- `.planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-CONTEXT.md` — D-01..D-17 (CTF flags, arena, bots), D-34..D-38 (rotation); § Deferred names this map
- `.planning/phases/04-capture-the-flag-co-op-waves-and-rotation/deferred-items.md` — "The arena a rotation page draws is the first one it meets" (folded into D-15); also the CTF items on respawn inside the caution band, escorts at the wall and the carrier's cloth, which a walled room changes
- `.planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-RESEARCH.md` — how the islands arena numbers and bot routes were derived
- `.planning/phases/01-server-run-bots-in-tdm/01-CONTEXT.md` — World Manifest, server bot bullets and missiles
- `.planning/phases/06-controls-and-first-run-polish/06-CONTEXT.md` — gamepad and touch navigation rules the Create-room Map setting must follow

### This phase's research
- `.planning/phases/08-bedroom-ctf-map/08-RESEARCH.md` — the solid-volume engine, authored server world, arena edge, bot navigation, fan timing, map rule and protocol, scale, pitfalls 1–15, test commands and baselines; § Phase size and recommended split defines the three parts
- `.planning/phases/08-bedroom-ctf-map/08-PATTERNS.md` — closest existing analogs per file

### Docs
- `MULTIPLAYER.md` § 7 — protocol v12 message table (WELCOME.arena, MODE, FLAG)
- `docs/multiplayer/game-modes.md` — player-facing CTF description to update with the map choice

No external specs — requirements are captured in the decisions above.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/net/arena.js` — `ARENAS` table and helpers (`arenaFor`, `arenaSpawn`, `arenaRespawn`, `zoneOf`, `insideCylinder`, `arenaPatrol`); the bedroom is a second row, and the helpers already take the arena as an argument.
- `src/net/protocol.js` `MODES` — the `ctf` and rotation rows name their arena (`arena: 'islands'`); `cleanRules` / `ROOM_CAPS` is where a Map rule would be clamped.
- `src/mp/ctf.js` — draws flags and the hologram wall from `WELCOME.arena`; its `reset()` is where the deferred item suggests rebuilding when `net.arena?.id` changes.
- `server/sim/flags.mjs`, `server/sim/roles.mjs`, `server/sim/botDirector.mjs`, `server/sim/roomSim.mjs` — flag engine, role logic reading `arena.routes` and `arena.bounds`, spawns, and the bot adapter (`adapter.arena`).
- `src/sim/ace.js` — the shared bot brain; it bends headings away from the floor, ceiling and map edge by look-ahead and back inside `world.arena`.
- `src/mp/rooms.js`, `src/mp/rotationBuilder.js` — Create-room dialog and the rotation builder where the Map choice appears.
- `tests/ctf-balance.mjs` — bot-vs-bot capture-rate check used to tune the islands arena.
- `src/combat/collision.js` `obstacles` registry — the client's existing player-vs-obstacle check (flag masts, hoops).

### Established Patterns
- The world is open sky over a ground height field: `src/sim/heightField.js` `heightAt(fields, x, z)`. `src/player/flight.js` crashes the player below `heightAt + 1.5` or past `MAP_BOUNDARY`. Nothing has an overhang.
- The server learns a room's world from the **World Manifest** (`server/world.mjs`): the first client uploads the terrain fields, units and pickups it generated from the room's seed. An authored room has no seed-generated terrain, so how the server gets the bedroom is an open design point.
- The arena's limits are 2D half-widths (`bounds.x`, `bounds.z`) with an inset `caution` band; the server downs players and bots at `zoneOf(...) === 'out'` and bots turn back at `arenaOutsideSoft`.
- Nothing three.js is built at module load in MP modules; `src/sim` imports only `./*.js`, `../config.js` and the vendored three.
- Browser suites are CPU-sensitive and run one at a time.

### Integration Points
- A second `ARENAS` row and a way for a room to pick it (rule on the room, sent in `WELCOME.arena` / `MODE`).
- World building on the client for a non-island map (`src/world/world.js`, `terrain.js`, `populate.js`, `sky.js`) and the fixed dusk lighting.
- Server and client collision against 3D obstacles for planes, bullets, missiles, bombs and the parachuting flag; missile lock line of sight.
- The fan's rotation as shared, deterministic state.
- Create-room dialog (Map for CTF) and the rotation builder's per-step rules.

</code_context>

<specifics>
## Specific Ideas

- Airfix Dogfighter is the reference: toy planes fighting through a real house at insect scale.
- Ducking under the desk to shake a missile should work and feel like the map's signature move.
- The keyboard's RGB is a radial ripple "lighting program"; the owner wants the keyboard and mouse to visibly shine.
- Flying through the turning fan is a timing trick for humans and bots alike.
- Posters have folded corners; trinkets hang from the chandelier; toys lie on the floor.
- The bed base (soft, forgiving bedding) and the desk base (hard surfaces, RGB glow) should feel different while playing equally.

</specifics>

<deferred>
## Deferred Ideas

- **Bedroom as a single-player map** in the map chooser, with enemy bases and units indoors. The owner asked for it during this discussion; it is a new capability and gets its own phase. The debug fly-through (D-16) is a first step toward it.
- **Toy soldiers and a toy tank as ground units** that fire back, on the floor of the bedroom. New units and balance; its own phase.
- **Bedroom for TDM** (and co-op). TDM has no arena data today.
- **RGB that reacts to the match** (desk glow turns red or blue on a capture). Considered, not chosen.
- **Teams swapping ends** between matches as a fairness measure. Considered, not chosen.

</deferred>

---

*Phase: 08-bedroom-ctf-map*
*Context gathered: 2026-10-11*
