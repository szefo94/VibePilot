# Phase 8: Bedroom CTF Map - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-10-11
**Phase:** 08-bedroom-ctf-map
**Areas discussed:** Room size and flag sites, Passages and what kills you, Bots in the room, Where the map appears, Toy-plane look, Lighting and mood, Bombs, napalm and ground fire indoors

---

## Room size and flag sites

### How big should the bedroom feel compared to the plane?

| Option | Description | Selected |
|--------|-------------|----------|
| Huge room, tiny plane (Recommended) | Fly-sized plane; ~25–30 s between flags; Phase 4 pacing and bot tuning kept | ✓ |
| Mid scale, faster match | Matchbox-toy size; flag to flag in 12–15 s; retune routes and artillery | |
| True model-kit scale | 15–20 cm model; room crossed in a few seconds | |

### Where do the two team flags stand?

| Option | Description | Selected |
|--------|-------------|----------|
| Bed vs desk (Recommended) | One flag on the bed, the other on the desk; long axis is the run | ✓ |
| Floor level, both ends | Symmetric flags on the floor among the toys | |
| High perches | Window sill and shelf or monitor top | |

### How should the map stay fair?

| Option | Description | Selected |
|--------|-------------|----------|
| Tune them to match (Recommended) | Equal distance, routes and cover; checked by bot-vs-bot capture rates | ✓ |
| Teams swap ends | Accept asymmetry, swap ends each match | |
| Both | Tune and swap | |

### What is the edge of the arena in a room?

| Option | Description | Selected |
|--------|-------------|----------|
| The room itself (Recommended) | Solid walls, floor and ceiling; no hologram or TURN BACK; door and window closed | ✓ |
| Solid room, open window/door as the hologram | Open window and door covered by the red hologram | |
| Keep the hologram box inside the room | Phase 4 caution band and wall just inside the walls | |

**Notes:** none.

---

## Passages and what kills you

### Which spaces under and through the furniture are flyable?

| Option | Description | Selected |
|--------|-------------|----------|
| Everything with a real gap (Recommended) | True 3D furniture; under bed and desk, chair legs, chandelier arms, behind monitor | ✓ |
| A few signature tunnels | Two or three hand-built passages; the rest solid from the floor | |
| Over and around only | Furniture solid from the floor up, like terrain | |

### What happens when a plane touches furniture, a wall or a toy?

| Option | Description | Selected |
|--------|-------------|----------|
| Hard things crash, soft things forgive (Recommended) | Hard pieces crash; bedding, curtains, plush cost HP and bounce or slow | ✓ |
| Everything is a crash | Any contact downs the plane | |
| Scrapes cost HP | Any contact costs HP and deflects | |

### Beyond RGB light, does anything in the room physically move?

| Option | Description | Selected |
|--------|-------------|----------|
| Ceiling fan turns (Recommended) | Slow fan, blades a moving obstacle; everything else still | ✓ |
| Nothing moves | Fan parked, only lights animate | |
| A lively room | Fan, swivelling chair, swinging trinkets | |

### Does furniture stop weapons?

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, it is real cover (Recommended) | Bullets and missiles stop; lock breaks behind furniture; bot bullets too | ✓ |
| Blocks missiles only | Missiles blocked, bullets pass | |
| Scenery only for weapons | Only planes collide | |

**Notes:** The owner dismissed the first presentation of two of these questions to add, unprompted: "i want also to maybe not move, but keyboard and mouse on the desk should rgb shine". Recorded as D-21. A later dismissal was a misclick; earlier answers stood.

---

## Bots in the room

### How should bots handle the tight passages?

| Option | Description | Selected |
|--------|-------------|----------|
| Fly marked routes through them (Recommended) | Hand-laid routes in map data incl. main passages; trickiest gaps human-only | ✓ |
| Open air only | Bots never go underneath | |
| Anywhere a human can go | Bots enter every flyable gap | |

### How should bots treat the turning ceiling fan?

| Option | Description | Selected |
|--------|-------------|----------|
| Steer clear of it (Recommended) | Routes avoid the fan's disc | |
| Time the blades like a human | Bots route through and time the pass | ✓ |

### A parachuting flag lands somewhere awkward. How do bots react?

| Option | Description | Selected |
|--------|-------------|----------|
| Flags only land in reachable spots (Recommended) | Map marks landing spots; otherwise slide or return home | ✓ |
| It lands where it lands | May be human-only until the 30 s return | |

### A human dives into a gap with no bot route. What do the chasers do?

| Option | Description | Selected |
|--------|-------------|----------|
| Cut them off at the exits (Recommended) | Passage exits marked; chasers split to the far side | ✓ |
| Break off and pick another target | Passages are a safe haven | |
| Circle overhead and wait | Hold above the furniture | |

**Notes:** The fan answer departs from the recommendation; the owner accepts bots sometimes dying to the fan.

---

## Where the map appears

### How does the bedroom relate to the islands in CTF?

| Option | Description | Selected |
|--------|-------------|----------|
| A map choice in Create-room (Recommended) | Islands or Bedroom; default CTF room uses the bedroom | ✓ |
| Bedroom replaces the islands | CTF is always the bedroom | |
| Bedroom as an option, islands default | Default stays Islands until playtested | |

### Which modes can be played in the bedroom in this phase?

| Option | Description | Selected |
|--------|-------------|----------|
| CTF, plus CTF steps in rotation (Recommended) | Includes fixing the rotation arena-swap gap | ✓ |
| Standalone CTF only | Rotation keeps the islands | |
| CTF and TDM | Adds TDM in the bedroom | |

### A way to fly around the bedroom alone?

| Option | Description | Selected |
|--------|-------------|----------|
| A solo CTF room with bots is enough (Recommended) | No new entry | |
| Add a debug fly-through | URL flag, no bots, no match | ✓ (second ask) |
| Add it to the single-player map chooser | New capability, own phase | chosen first, deferred |

**Notes:** The owner first chose the single-player map chooser. That was flagged as a new capability, recorded as a deferred idea, and the question was asked again between the debug fly-through and solo CTF only; the owner chose the debug fly-through.

### How should brands and bands appear?

| Option | Description | Selected |
|--------|-------------|----------|
| Invented look-alikes (Recommended) | Made-up logo and bands in recognisable styles | ✓ |
| Real names, original art | Real names, fresh artwork | |
| No readable names | Abstract only | |

---

## Toy-plane look

### Should the aircraft look different in the bedroom?

| Option | Description | Selected |
|--------|-------------|----------|
| Toy finish on the same models (Recommended) | Glossy plastic, moulded look, this map only; career cosmetics show | ✓ |
| Scale alone sells it | No change | |
| New toy models | Rebuilt models with seams and stand peg | |

### What do combat effects look like at toy scale?

| Option | Description | Selected |
|--------|-------------|----------|
| Toy-flavoured (Recommended) | Plastic parts tumble and bounce; smaller sparks; tracers unchanged | ✓ |
| Same as the islands | No change | |
| Full pretend-play | Pellets, cap-gun pops, foam darts | |

---

## Lighting and mood

### What time of day is it in the bedroom?

| Option | Description | Selected |
|--------|-------------|----------|
| Dusk, fixed (Recommended) | Warm window light at the bed, monitor and RGB at the desk | ✓ |
| Bright afternoon, fixed | Sunlit, RGB barely shows | |
| Night, fixed | Dark room lit by RGB | |
| Follows the game's day/night cycle | Changes through a match | |

### How should the RGB lighting behave?

| Option | Description | Selected |
|--------|-------------|----------|
| Radial wave on the keyboard, slow cycle elsewhere (Recommended) | Decoration only | ✓ |
| Reacts to the match | Glow follows flag events | |
| Static glow | No animation | |

---

## Bombs, napalm and ground fire indoors

| Option | Description | Selected |
|--------|-------------|----------|
| No ground targets; bombs stay as area weapons (Recommended) | Bombs and napalm burst on furniture and floor; scorch marks fade | ✓ |
| Disable bombs and napalm here | Guns, missiles, flares only | |
| Toy soldiers as ground units | New units that fire back; own phase | |

---

## Claude's Discretion

- Exact dimensions, flag coordinates, starts and respawns, pickup radius, fan speed, soft-surface numbers.
- How 3D obstacles are represented and how the server obtains an authored room.
- How routes, passage exits and flag landing spots are expressed in arena data.
- Detail level and phone performance (offered as a gray area, not selected).
- Debug URL flag name; plastic material look; which soft objects exist.

## Deferred Ideas

- Bedroom as a single-player map (own phase).
- Toy soldiers and a toy tank as ground units (own phase).
- Bedroom for TDM and co-op.
- RGB reacting to match events; teams swapping ends (considered, not chosen).
