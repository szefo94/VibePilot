# The Islands

A flight over a random archipelago with enemy bases to conquer. Every map comes from a seed, so the same `?seed=` always gives the same map.

The numbers here are the starting values; the source of truth is [`src/config.js`](../src/config.js). A frame is 1/60 s.

- [Modes](#modes)
- [The world](#the-world)
- [Your plane](#your-plane)
- [Weapons](#weapons)
- [Enemies](#enemies)
- [Score and levels](#score-and-levels)
- [Hearts, corridors and tubes](#hearts-corridors-and-tubes)
- [Radar and warnings](#radar-and-warnings)
- [Bosses](#bosses)
- [Pilot and hangar](#pilot-and-hangar)

![Flight over the Islands](img/islands.jpg)

## Modes

[Conquest and Plot](modes.md#islands-alone) are flown here alone, and [six modes online](modes.md#online). Keys: [Jet over the Islands](controls.md#jet-over-the-islands).

The start menu can draw the map before you fly, step through maps, and take a seed you type.

## The world

- **The map** is 4000 × 4000 units with the sea at −50 and the flight ceiling at 150. Near the edge the autopilot turns the plane back.
- **The islands** are shaped by simulated rivers: valleys, ridges, beaches, forests, villages, ruins and lighthouses. How it works: [LANDSCAPE.md](LANDSCAPE.md). Multiplayer still uses the older islands, which `?terrain=old` shows in single-player.
- **Ground, sea and buildings** are solid. Trees are not.
- **Day or night** is your choice (`T`, or Settings → Game).

## Your plane

- 100 health, and 5 more per level.
- Damage depends on the part that is hit, and shows on the plane. The hit marker and an arc at the screen edge show where it came from.
- **After a respawn** nothing can hurt you for 5 seconds.
- **High-G turn:** brake at speed while turning.
- The flight model is Classic by default here; `Y` switches to Arcade.

## Weapons

| Weapon | Key | Damage | Ammo | Reload | Notes |
|---|---|---|---|---|---|
| Guns | `Space` | 1 per bullet | 60 | 3 s | A kill from under 150 units pays ×1.5 |
| Missiles | `R` | 80, splash radius 25 | 3 pairs | 10 s | Home on what the reticle shows |
| Bomb | `E` | 40, radius 50 | 4 | 5 s | |
| Napalm | `X` | 15 per tick, radius 55 | 2 | 8 s | Burns on the ground, and on a boss |
| Flares | `Q` | – | 2 | 15 s | Draw missiles away for 3 s |

Magazines refill by themselves. Hangars can only be destroyed with bombs or napalm.

**With levels:** damage grows by 0.25 of the base value per level up to level 20, then more slowly. The guns hold 5 more rounds per level, bombs 1 more every 5 levels, the other weapons 1 more every 10.

## Enemies

**On the ground and at sea** – 5 airbases, 8 forward bases, 2 carrier groups and 3 destroyer squadrons:

| Unit | Health |
|---|---|
| Truck | 5 |
| Turret | 15 × level (2–4) |
| Tank | 20 × level (1–3) |
| Destroyer | 40 × level (3–5) |
| Airport | 150 |
| Carrier | 200 |

Land bases stand in a fenced compound with a gate, watchtowers and searchlights. Fences and towers can be destroyed.

**In the air:**

| Unit | Health |
|---|---|
| Observation balloon (does not shoot) | 15 |
| Helicopter | 60 |
| Fighter | 40 × level |
| AC-130 gunship | 150 |
| Tanker (does not shoot) | 200 |

- Enemies fire from within 600 units, about every 4 seconds; a bullet does 15 damage. Difficulty changes the damage (×0.5, ×1, ×1.5) and the rate of fire.
- **Interceptors** come in waves once a minute has passed, every 90 to 150 seconds, and the waves grow to six planes. From the second wave on some are elites: tougher, and worth three times the XP.
- **Aces** are named pilots who fly by your rules, with a style and a radio voice of their own.

## Score and levels

| For | Reward |
|---|---|
| An enemy destroyed | Its value (10 to 300) as score and XP |
| Kills within 5 seconds of each other | A combo, up to ×5 |
| A base eliminated | 150 to 500 XP, and half of that as score |
| Every base eliminated | 1000 score |

The first level takes 100 XP and each next one 1.5 times more.

## Hearts, corridors and tubes

| What | How it looks | For finishing one |
|---|---|---|
| **Constellation** (20) | Green hearts in the shape of a star sign; each heart gives 5 health | 50 XP, 15 health |
| **Corridor** (8) | A chain of rings | 75 XP, 30 health |
| **Challenge tube** (3) | A solid cyan tube with glowing gates and 11 hearts | Up to 200 XP and score, 20 health |
| **Free tube** (3) | A loose cloud of orange dots with 11 hearts | 200 XP and score, 20 health |

A challenge tube is entered at one gate and left at the other. **Its wall is deadly.** A free tube has no wall and can be entered anywhere. The tubes and hearts drift slowly.

## Radar and warnings

The radar turns with the plane and works like a real one: the sweep takes 3 seconds, and contacts move only when it has passed. Under it lies a map of the island with contour lines every 10 m. `O` changes the range. In a flight with a clean screen, switch it on in Settings → On the screen, or press `0`.

| Mark | Meaning |
|---|---|
| Red ▲ or dot | Enemy in the air |
| Orange dot | Enemy on the ground |
| White dot, light blue ▲ | Does not shoot |
| Cyan ■ with `name N/T` | A base, with the units left |
| Yellow dot, green dot | Ring, heart |
| Solid cyan ring, dashed orange ring | Challenge tube, free tube |

- **Objective panel:** what to do next, with distance and direction.
- **Reticle:** green or orange for enemies, blue for those that do not shoot.
- **PULL UP, CEILING, BOUNDARY, LOW HP and missile warnings** come before the harm does.

## Bosses

Ten of them, in the Plot or with `K`:

| Boss | Where it appears | Attacks |
|---|---|---|
| GORGAZON, kaiju | rises from the sea | atomic breath beam, energy volleys |
| KRAKOTH, kraken | surfaces from the deep | tentacles under you, volleys, squidlings that latch on |
| MAGMAROK, magma golem | erupts from the highest peak | lava bombs, volleys |
| TITAN-9, mech | awakens in a village | homing missiles, eye laser |
| SPECIMEN 47, alien | breaks out of a base | acid spray, volleys, facehuggers |
| STAHLMOND ZOMBOT | descends from the Moon (flies) | plasma bursts, beam |
| VYRMATHRAX, dragon | wakes in its mountain lair (flies) | fire breath, fireballs, wyrmlings |
| LEVIATHAN, sea serpent | coils up from the abyss | water jet, coils bursting from the sea, volleys |
| PYRRHAX, phoenix | blazes down from the sun (flies) | fire nova, fireballs, fire breath; **reborn once** at half HP |
| THE HYDRA | rises from a marsh by a village | acid, venom bursts and volleys from each of its three heads |

How they fight:

- **Phases:** a boss starts guarded. Shoot off the parts marked with a ring first (back plates, arms, wings, rockets…); the line under its health bar says which. Only then can the body be hurt.
- **Facing:** a boss attacks only where its mouth points, and beams sweep slowly, so fly across them.
- **Bombs and napalm** work on bosses too. More napalm burns hotter.
- **Below half health** a boss becomes enraged, and **after 5 minutes** it escapes. In a quest it comes back later.

### Hardmode

With **Boss fights: Hardmode** in the start menu, the giants of the Plot also fight a duel: announced blows, poise, stagger and parry, as in the [Toybox](toybox.md#hardmode). It works in single-player only, and not with "For kids" or the co-pilot.

- Their own attacks go on between the combos, in a fixed order.
- Nothing gives cover from their blows.
- A crash does not give a giant back anything he has lost.
- A giant escapes only after 15 minutes or more instead of 5 (his clock slows down with him while he is open).
- A giant has up to four times its usual strength, so the fight lasts longer. The number shown on the bar is the real one.
- Each giant also does two things with its island. The first comes in the first phase, the second in the second phase, then they take turns, one after every two combos. The kinds are explained in the [Toybox](toybox.md#what-he-does-with-the-room).

| Giant | First | Second |
|---|---|---|
| GORGAZON | Jets: geysers from the sea | Sweep: a beam in a circle |
| KRAKOTH | Floor: a tidal wave, climb | Pull: a whirlpool |
| MAGMAROK | Jets: rock from the hills | Helpers: boulders that roll back |
| TITAN-9 | Feed: plugs over the buildings | Sweep: its searchlight |
| SPECIMEN 47 | Pull: its tractor beam | Feed: plugs over the buildings |
| STAHLMOND ZOMBOT | Helpers: scrap from the buildings | Jets: burning oil |
| VYRMATHRAX | Pull: it draws in air | Floor: smoke over the burning island, climb |
| LEVIATHAN | Pull: the sea turns | Floor: the sea rises, climb |
| PYRRHAX | Floor: the sky burns, dive | Jets: pillars of fire |
| THE HYDRA | Jets: venom from the ground | Helpers: its young |

## Pilot and hangar

Flights add to a career: 20 ranks from Cadet to Air Marshal. The Hangar has two pages:

- **Garage:** the looks of the jet and of the 23 vehicles of the Toybox. It opens at whatever the mission chosen in the menu is flown in. Drag the picture to turn the machine.
- **Pilot:** the pilot's record. An export code carries the pilot, records, looks and settings to another browser.

| Look | For | Opens with |
| --- | --- | --- |
| 13 paints, one of them with a moving sky (Northern Lights) | every machine | a rank **or** a number of Toybox stars, whichever comes first (rank 2 or 5 stars, rank 3 or 10 stars, and so on) |
| Decals | all but the wyvern and the gryphon | the same |
| Titles and trails | the jet; other players see them | the same |
| Extras, three for each machine | that machine only | the first is free, the second takes a finished Toybox mission in that machine, the third a mission with three stars. For the jet, one and three finished missions on the Islands count as well |

Looks never change how a machine fights. Online, others see the jet's paint, decal, title and trail, but not its extra. Everything is stored in this browser only.
