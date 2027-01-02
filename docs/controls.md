# Controls

**The keys depend on what you play.** The same key is a flare in a jet over the Islands, a spring in the tank and a siren in the fire engine. Find your scenario here, then read one table.

| You play | You steer | Keys |
|---|---|---|
| **Islands:** Conquest, Plot | A fighter jet with every weapon | [Jet over the Islands](#jet-over-the-islands) |
| **Online:** team deathmatch, capture the flag, co-op, PvP, rotation, shared skies | The same jet, with a few keys fewer and a scoreboard | [Jet online](#jet-online) |
| **Toybox**, by air: attic bedroom, playground, bathroom, church tower… | A jet, a shuttle, a rocket or a firefly | [Jet and other aircraft in the Toybox](#jet-and-other-aircraft-in-the-toybox) |
| **Toybox**, high fantasy: Whitebell, the World Tree | A wyvern or a gryphon | [Wyvern and gryphon](#wyvern-and-gryphon) |
| **Toybox**, by land and water | One of 19 vehicles, sometimes a new one in each stage | [Vehicles](#vehicles) |

Which place has which craft: [the list of places](toybox.md#the-places).

**In the game, press `L`.** The list on the screen always fits the craft and the stage you are in, and your own key bindings.

These tables show the keys the game starts with; [all but a few can be changed](settings.md#your-own-keys). More about touch controls, tilt and controllers: [Phone, gamepad, Steam Deck](phone-and-gamepad.md).

## Everywhere

| Key | What it does |
|---|---|
| `Esc` | Pause · settings · back |
| `L` | Show / hide the list of keys |
| `Z` | Camera distance: close, normal, far |
| `O` | Radar range, when the radar is on |
| `V` | Sound on / off |
| `0` | Show every panel / clean screen |
| `G` | [Co-pilot](settings.md#easy-ways-in): off, normal, arcade (not online) |
| `U` | Say what should change in the game |
| `Enter` | In menus: start · after a flight: restart |

After being shot down over the Islands, `R` flies on in the same session and `G` shows the charts of the flight.

## Jet over the Islands

*Conquest and Plot.* The jet starts in the **Classic** flight model: it levels itself, and the throttle stays where you put it.

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `↑` `↓` | Left stick | Left stick | Nose up / down |
| `←` `→` | Left stick | Left stick | Roll |
| `A` `D` | Right stick, sideways | By itself, into the turn | Nose left / right |
| `W` `S` | Right stick, up and down | **BOOST**, **BRAKE** | Faster / slower |
| Left `Shift` (hold) | B | **NITRO** | [Nitro](#nitro): a burst of speed |
| `Space` or left click | RT | **GUN** | Guns |
| `R` or right click | LT | **MSL** | Homing missiles |
| `E` | RB | **BOMB** | Bomb: the only thing besides napalm that breaks hangars |
| `Q` | LB | **FLR** | Flares: shake off missiles |
| `X` | A | **NAP** | Napalm |
| `F` | X | **⌖** | Aiming laser |
| `T` | Y | – | Day / night |
| `H` | – | – | Call an ace; `Shift`+`H` switches Ace Hunt |
| `K` | – | – | Summon a boss |
| `Y` | – | – | Flight model: Classic / Arcade |

The mouse can steer, too: Settings → Controls → Mouse steering.

- **Tight turn (high-G):** brake at speed while turning. It costs speed.
- **Nitro and aces:** `Shift`+`H` still switches Ace Hunt, and burns a little nitro on the way.
- **Edge of the map:** the autopilot turns you back, then hands the controls over again.

## Jet online

*Team deathmatch, capture the flag, co-op, PvP, rotation, shared skies.* As over the Islands, with these differences:

- **Always the Classic flight model.** No `Y`, no nitro, no co-pilot, no "For kids".
- **No aces or bosses to call**, except for the host of a PvP room: `H` and `K` work for the one who opened it.
- **You come back by yourself** 3 seconds after being shot down.

| Key | Mode | What it does |
|---|---|---|
| Hold `Tab` (phone: **⊞**) | All | Scoreboard |
| `Enter`, or **READY** in the banner | Co-op, between waves | Ready for the next wave |
| `1` · `2` | Co-op, after a lost run | Vote: from wave 1 · the lost wave again |

Flags and medkits need no key: fly through them.

## Jet and other aircraft in the Toybox

*Jet, cardboard shuttle, Firefly, plastic shuttle, tin rocket.* Rooms are small, so here the aircraft starts in the **Arcade** flight model: it stays where you steer it and cruises by itself.

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `↑` `↓` | Left stick | Left stick | Nose up / down |
| `←` `→` | Left stick | Left stick | Lean and turn |
| `A` `D` | Right stick, sideways | By itself, into the turn | Nose left / right |
| `W` | Right stick, up | **BOOST** | Boost while held |
| `S` | Right stick, down | **BRAKE** | Brake while held: tighter turns |
| Left `Shift` (hold) | B | **NITRO** | [Nitro](#nitro): a burst of speed on top of the boost |
| `Space` or left click | RT | **GUN** | Guns |
| `R` or right click | LT | **MSL** | Homing missile |
| `E` | RB | **BOMB** | Bomb |
| `F` | X | **⌖** | Aiming laser |
| `Y` | – | – | Flight model: Arcade / Classic |

There are no flares, no napalm, no day and night, and no aces or bosses to call. Things to carry are picked up by flying into them; switches, cords and rings are shot or flown through, as the task says.

## Nitro

Every aircraft of the single-player game has it: jet, shuttle, rocket, Firefly. Vehicles, the wyvern and the gryphon do not, and neither does the online game.

- **Hold the key** and the plane goes to full throttle and beyond: about 40% faster than the boost in Arcade flight, about 60% faster than full throttle in Classic.
- **A full store lasts 3 seconds.** A second after you let go it starts to fill, and from empty that takes 14 seconds. What you did not use is kept.
- **Burnt out, it needs a quarter of the store back**, and the key let go, before it lights again.
- The bar **NITRO** beside the weapons shows the store; on a phone it is the ring round the button.

The numbers are in `src/sim/nitro.js`.

## Wyvern and gryphon

*The siege of Whitebell; the raid under the World Tree.* A beast, not a machine: it beats its wings and can hover.

| Keyboard and mouse | Gamepad (Xbox) | Wyvern | Gryphon |
|---|---|---|---|
| `↑` `↓` | Left stick | Climb / dive | Climb / dive |
| `←` `→` | Left stick | On its side: a tight turn | On its side: a tight turn |
| `A` `D` | Right stick | A flat turn | A flat turn |
| `W` | Right stick, up | Beat the wings hard | Beat the wings hard |
| `S` | Right stick, down | Spread the wings: slow down, hover | Spread the wings: slow down, hover |
| `Space` or left click | RT | Acid: spits where you look | Crossbow: shoots where you look |
| `R` or right click | LT | Spear: finds its target | Storm hammer: finds its target |
| `E` | RB | Boulder: falls on what is below | Barrel of fire: falls on what is below |
| `Q` | LB | Shriek: whoever is near loses his nerve | Cry: whoever is near loses his nerve |

## Vehicles

`W` `A` `S` `D` usually drive, and the arrows or the mouse are the second hand: a turret, a boom, a bucket. Everything else is different in each:

[Tank](#tank) · [Ram](#ram) · [Helicopter](#helicopter) · [Submarine](#submarine) · [Motor boat](#motor-boat) · [Train](#train) · [Tractor, combine and loader](#tractor-combine-and-loader) · [Snow plough](#snow-plough) · [Hovercraft](#hovercraft) · [Fire engine](#fire-engine) · [Ambulance](#ambulance) · [Magnet crane](#magnet-crane) · [Wrecking crane](#wrecking-crane) · [Excavator](#excavator) · [Road roller](#road-roller) · [Garbage truck](#garbage-truck) · [Squad with a catapult](#squad-with-a-catapult)

### Tank

**Where:** [Farm sandbox](toybox.md#farm-sandbox) · [The road rug](toybox.md#the-road-rug) · [Barn at harvest](toybox.md#barn-at-harvest) · [Sandbox Storm](toybox.md#sandbox-storm) · [The brick restaurant](toybox.md#the-brick-restaurant)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Drive and turn |
| `←` `→` `↑` `↓` or mouse | Right stick | Drag on the right | Turret, and how far the mortar throws. Left alone, the turret aims by itself |
| `Space` or left click | RT | **SHELL** | Shell: bounces off a wall once |
| `R` or right click | LT | **MORTAR** | Mortar: over walls, into the ring |
| `Q` | LB | **SPRING** | Spring: leap and ram |
| `E` | RB | **MINE** | Mine, laid behind you |

Left alone, the turret follows the nearest target. Near something only the mortar can reach, such as a hatch in a roof, the camera rises and the ring catches on it and turns green. On a phone the turret and the mortar snap to the target; **◎** at the top right changes to a second stick.

### Ram

**Where:** [Pressed billiards](toybox.md#pressed-billiards) · [Pressed snooker](toybox.md#pressed-snooker)

Tryk the ram is the cue. When it is your turn he leaps behind the white ball by himself:

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `A` `D` | Left stick, left and right | Left stick, left and right | Go round the white ball |
| `←` `→` or mouse | Right stick | Drag on the right | Aim finely |
| `W` `S` | Left stick, up and down | Left stick, up and down | Look from lower or higher |
| `Space` or left click | RT | **CHARGE** | Hold it: he takes a run-up, a longer one for a harder shot. Let go: he charges. Another action key takes it back |
| `R` or right click | LT | **SPIN** | None, top (he holds his head high) or back (he holds it low) |
| `Q` | LB | **ADVICE** | A good shot for this moment, three in a game |
| `E` | RB | **RULES** | The card with the rules |

When the white is in your hand, the keys you walk with move it and `Space` puts it down. While Kostek plays you may walk about, or hold `Space` to hurry him.

### Helicopter

**Where:** [Christmas Eve](toybox.md#christmas-eve) · [The brick restaurant](toybox.md#the-brick-restaurant) · [The church fair](toybox.md#the-church-fair)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick; right stick turns | Left stick | Forward, back, turn |
| `↑` `↓` | Right stick | Right stick | Climb / sink. It hovers by itself |
| `←` `→` | Left stick, sideways | Right stick | Tilt the rotor: sideways, or a curve |
| Mouse | – | – | Turn and aim |
| `Space` or left click | RT | **GUN** | Gun: it aims by itself, or by mouse |
| `R` or right click | LT | **ROCKET** | Rocket: finds its target by itself |

With something on the rope there is one more key: `E` (RB, **DROP**) lets it go or tips the bucket. With a fire hose, `Space` is water.

### Submarine

**Where:** [The lake jetty](toybox.md#the-lake-jetty) · [The deep](toybox.md#the-deep) · [The living-room aquarium](toybox.md#the-living-room-aquarium)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `S` | Right stick | Lever on the right | Ahead / astern |
| `A` `D` `↑` `↓` or mouse | Left stick | Left stick | Turn, up and down |
| `Space` or left click | RT | **CORK** | Cork gun |
| `R` or right click | LT | **TORP** | Torpedo: finds its target by itself |
| `E` | RB | **SONAR** | Sonar: shows what is hidden |

The sonar does something else in each place: it shows lost parts in the lake, finds toys in the deep, and calls your friend in the aquarium.

### Motor boat

**Where:** [The lake jetty](toybox.md#the-lake-jetty) · [The stream after the storm](toybox.md#the-stream-after-the-storm)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Steer the boat |
| `←` `→` `↑` `↓` or mouse | Right stick | Drag on the right | Aim the water cannon. Left alone, it aims by itself |
| `Space` or left click | RT | **WATER** | Hold: water cannon |
| `R` or right click | LT | **ACORN** | Acorn from the slingshot: finds its target by itself |

The cannon aims by itself until you aim it.

### Train

**Where:** [The cellar railway](toybox.md#the-cellar-railway)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `S` | Left stick | Left stick | Gas / brake. Standing still: slowly backwards |
| `Space` or left click | RT | **POINTS** | Throw the points with the ring round them |
| `R` or right click | LT | **WHISTLE** | Whistle: scares off the mice on the handcar |
| `←` `→` or mouse | Right stick | Drag on the right | Look about |

In the last stage `Space` can also switch the sand on and off, which makes the brakes bite better.

### Tractor, combine and loader

**Where:** [Grandpa's field](toybox.md#grandpas-field) · [The field at noon](toybox.md#the-field-at-noon) (combine harvester and tractor) · [Harvest in Roztocze](toybox.md#harvest-in-roztocze) (combine harvester and tractor)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Drive and turn |
| `R` or right click | LT | **PLOUGH**, **BALES**, **FORK**, **UNLOAD**, **BUCKET** | Tractor: plough down / up; in Roztocze small or big bales with the press, and the fork down / up. Combine: unloading pipe out / in, beside the wagon. Loader: bucket down / up |
| `Space` or left click | RT | **HORN** | Horn, when somebody is there to hear it: startles a mole, drives boars out of the wheat, calls helpers to the rope, stops the Turnip for a moment, sends the quails out of the wheat, calls the wagon in Roztocze |
| `Q` | LB | **TURBO** | A short burst of speed |
| `←` `→` or mouse | Right stick | Drag on the right | Look about |

### Cyclops

**Where:** [Harvest in Roztocze](toybox.md#harvest-in-roztocze)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Drive and turn |
| `←` `→` `↑` `↓` or mouse | Right stick | Drag on the right | The arm: left and right, out and in |
| `Space` or left click | RT | **GRAB** | Takes the bales in the ring, up to three small ones or one round one, and lets go of them |
| `R` or right click | LT | **HORN** | Calls the wagon; beside the tractor you change over to it |
| `Q` | LB | **TURBO** | A short burst of speed |

### Snow plough

**Where:** [The snowed-in estate](toybox.md#the-snowed-in-estate)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Drive and turn |
| `Space` or left click | RT | **BLADE** | Blade down / up |
| `←` `→` or mouse | Right stick | Drag on the right | The blade throws the snow left, ahead or right |
| `R` or right click | LT | **HORN** | Horn: brings snow down from a roof close by |
| `Q` | LB | **TURBO** | Turbo: a short burst of speed |

### Hovercraft

**Where:** [The frozen pond](toybox.md#the-frozen-pond) · [Hovercraft hockey](toybox.md#hovercraft-hockey)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick; right stick turns | Left stick | Drive and turn. He glides on, so brake early |
| `←` `→` | Left stick | Right stick | Lean over: slip sideways |
| `Space` or left click | RT | **BLOW** | Hold: the blower, behind you |
| `Q` | LB | **TURBO** | Turbo: a short burst of speed |

It glides on after you let go.

**In a match** of [Hovercraft hockey](toybox.md#hovercraft-hockey) he has a bumper for the puck:

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick; right stick turns | Left stick | Drive and turn. He glides on, so brake early |
| `←` `→` | Left stick | Right stick | Lean over: slip sideways |
| `Space` or left click | RT | **SHOT** | Kicks the puck where your nose points (at the goal or to Iskra), or shoves a rival. Ready again after about 1 s |
| `R` or right click | LT | **BLOW** | One gust of 0.7 s behind you: blows away the puck and the rivals. Ready again after 3.5 s |
| `Q` | LB | **TURBO** | A burst of speed for 1.3 s. Ready again after 5.5 s |
| `E` | RB | **CAMERA** | Look ahead, or always at the puck |

### Fire engine

**Where:** [The scout camp](toybox.md#the-scout-camp) · [The field at noon](toybox.md#the-field-at-noon)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Drive and turn |
| `←` `→` `↑` `↓` or mouse | Right stick | Drag on the right | Turn the water cannon, farther and nearer |
| `Space` or left click | RT | **WATER** | Hold: water. The tank fills up at the pump; in the field at noon, beside the ditch |
| `R` or right click | LT | **LADDER** | Ladder: water reaches farther from up there. Driving off folds it |
| `Q` | LB | **TURBO** | Siren and turbo: a short burst of speed |

### Ambulance

**Where:** [The plush clinic](toybox.md#the-plush-clinic)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Drive and turn |
| `Space` or left click | RT | **CARE** | Pick up plushies, soothe the germs near you, use a care pad |
| `R` or right click | LT | **PULSE** | Fill up the aid stations near you, or start the heart monitor |
| `Q` | LB | **SIREN** | Send germs back and stun them, pour the tea on its pad, and a short burst of speed |

Aid stations have no key: drive onto a price tag and stay for half a second. Driving onto a lever plate turns its barrier.

### Ballista

**Where:** [The chestnut fort](toybox.md#the-chestnut-fort)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Drive and turn |
| `←` `→` `↑` `↓` or mouse | Right stick | Drag on the right | Turn the bow, farther and nearer. Left alone, it aims at the nearest enemy by itself |
| `Space` or left click | RT | **BOLT** | Hold: bolts, also at the red discs in the apple trees |
| `R` or right click | LT | **TAR** | A pot of burning pitch into the orange ring |
| `Q` | LB | **CARNYX** | War horn: wakes the towers near you that a stone has put out of work, and hurries them all for a while |
| `Z` | D-pad ↕ | **CAMERA** | The view from above the field, or from right behind the ballista |

Towers have no key: drive onto a price tag and stay for half a second. The plates of the smithy and the horn work the same way.

### Magnet crane

**Where:** [The scrapyard](toybox.md#the-scrapyard)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Drive and turn |
| `←` `→` `↑` `↓` or mouse | Right stick | Drag on the right | Boom left and right, rope in and out |
| `Space` or left click | RT | **MAGNET** | Magnet on / off. Let go in a swing and it flies |
| `R` or right click | LT | **HORN** | Horn: Klamot comes charging at it |
| `Q` | LB | **TURBO** | Turbo: a short burst of speed |

### Wrecking crane

**Where:** [The block corner](toybox.md#the-block-corner)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Drive and turn |
| `←` `→` `↑` `↓` or mouse | Right stick | Drag on the right | Boom left and right, ball higher and lower |
| `Space` or left click | RT | **SWING** | Hold: pull the ball back, then let go. The longer, the harder |
| `R` or right click | LT | **PLUNGE** | Drop the ball straight down, through a roof |
| `Q` | LB | **TURBO** | Turbo: a short burst of speed |

### Excavator

**Where:** [The dig behind the shed](toybox.md#the-dig-behind-the-shed) · [The field at noon](toybox.md#the-field-at-noon) (no horn there)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Drive and turn |
| `←` `→` `↑` `↓` or mouse | Right stick | Drag on the right | Turn the cab, bucket out and in |
| `Space` or left click | RT | **BUCKET** | Dig; with a full bucket: tip it out |
| `R` or right click | LT | **HORN** | Horn: the Gypsosaur, once he runs, comes charging at it |
| `Q` | LB | **TURBO** | Turbo: a short burst of speed |

### Road roller

**Where:** [Grandma's pastry board](toybox.md#grandmas-pastry-board)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Drive and turn. The slower, the flatter |
| `R` or right click | LT | **WEIGHT** | Full weight on / off: slow and flat, or fast and pushing |
| `Space` or left click | RT | **FLOUR** | Hold: flour behind you, and the dough rises later. The sack fills it up |
| `Q` | LB | **TURBO** | Turbo: a short burst of speed |

### Garbage truck

**Where:** [The tenement yard](toybox.md#the-tenement-yard)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | Drive and turn. The arm takes bins and cubes beside her by itself |
| `←` `→` `↑` `↓` or mouse | Right stick | Drag on the right | Where the cube flies |
| `Space` or left click | RT | **CUBE** | Shoot the cube: the last one loaded flies first |
| `R` or right click | LT | **SWAP** | Another cube to the front |
| `Q` | LB | **TURBO** | Turbo: a short burst of speed |

### Squad with a catapult

**Where:** [The birthday table](toybox.md#the-birthday-table)

| Keyboard and mouse | Gamepad (Xbox) | Phone | What it does |
|---|---|---|---|
| `W` `A` `S` `D` | Left stick | Left stick | March and turn |
| `←` `→` `↑` `↓` or mouse | Right stick | Drag on the right | Move the ring |
| `Space` or left click | RT | **THROW** | Catapult: throws at the ring. More men wind it up faster |
| `R` or right click | LT | **SQUAD** | Send the squad to the ring / call it back |
| `Q` | LB | **SHIELDS** | Shields: for a moment nobody by the catapult falls over |

## For developers

`B` hit boxes · `N` wing trails · `M` memory · `C` wireframe colours · `I` interceptors now · `P` profiler
