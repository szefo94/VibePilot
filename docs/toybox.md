# The Toybox

Thirty-eight short missions in places from childhood, seen from a toy's height. A place takes about five minutes, has two to four stages (the raid has nine) and usually ends with a boss that fights in phases. Each is meant to be easy to finish and hard to finish with three stars.

- [Stars and time](#stars-and-time)
- [Every flight is a little different](#every-flight-is-a-little-different)
- [The places](#the-places)
- [The story: The Broken Lullaby](#the-story-the-broken-lullaby)
- [Help for beginners and children](#help-for-beginners-and-children)
- [Adding a place](#adding-a-place)

![The start menu with the Toybox's places](img/toybox-menu.jpg)

## Stars and time

Every mission is worth up to 100 points, and the points become stars: 3 × 38 = 114 in all.

| Stars | What it takes |
|---|---|
| ★ | Finish the mission |
| ★★ | 60 points |
| ★★★ | 85 points |

- **Time** counts most. Each place has a target time; up to it the pay is full, after it the pay falls.
- **A cap on slow flights:** after 5 minutes two stars are the most you can get, after 7 minutes one. The caps move back when extra tasks were drawn.
- **A crash** costs 4 points, **losing a stage** 6. A lost stage starts again; the mission does not end.
- **Three hidden toys** in every place give 4 points each.

## Every flight is a little different

After each flight a place draws its next mission: some places add an extra task, and several have two possible bosses. The stars are counted for the mission that was drawn. For a fixed mission:

- `?draw=classic` flies the plain version, and `?draw=` with a list picks the parts by name;
- with `?seed=` nothing is drawn.

## The places

The id opens a place directly: `?toybox=desert`. The level is an estimate of how hard the place is for a child of about eight; it has not been checked with children.

| Place | Id | You fly or drive | Level | Against |
|---|---|---|---|---|
| 🧸 **Attic bedroom** | `room` | Jet | Easy | Tin soldiers, then Jack-in-the-Box or the cymbal monkey |
| 🏖️ **Farm sandbox** | `sandbox` | Tank, Jet | Hard | A wind-up convoy and tin soldiers, then the toy digger or the mole |
| 🛝 **Village playground** | `playground` | Jet | Easy | Wasps or ants, then the wasp queen or the dragon kite |
| 🎮 **Gamer's bedroom** | `gamer` | Jet | Easy | Pixel invaders, then the robot vacuum or the racing drone |
| 🛁 **Bathroom** | `bathroom` | Jet | Medium | A tin pirate fleet and Admiral Quack, a rubber duck with guns |
| 🦇 **Stormy attic** | `attic` | Jet | Medium | Moths, and Count Brolly, the umbrella bat |
| 🔧 **Grandpa's workshop** | `workshop` | Jet | Medium | Screw drones and the Driller in his steel shell |
| 🍲 **Grandma's kitchen** | `kitchen` | Jet | Medium | Flying pierogi, then the Mixer or the Toaster |
| 🍪 **Grandma's pastry board** | `pastry` | Road roller | Hard | Blisters in the dough, then Zakwas, who has stood by the warm stove for three days |
| 🌳 **The tree house** | `treehouse` | Jet | Medium | Ants, hornets and paper planes, then the Magpie |
| 🏫 **The classroom** | `classroom` | Jet | Easy | The clock, then the Globe or the Stapler |
| 🚀 **The blanket fort** | `fort` | Cardboard shuttle | Medium | Martians from the television, then Titan 3000, a toy robot |
| 🛸 **Garden under the stars** | `garden` | Firefly | Hard | Flying saucers made of teacups, then the Mother Saucer |
| 🪐 **The planetarium** | `planetarium` | Plastic shuttle | Medium | Meteors, then Professor Nova, the old projector |
| 🪖 **The road rug** | `rug` | Tank | Hard | Wind-up tanks, then the Crusher or the Nutcracker |
| 🚜 **Grandpa's field** | `field` | Tractor, Combine harvester, Loader | Medium | Three moles, wild boars and one enormous Turnip |
| 🚂 **The cellar railway** | `railway` | Train | Hard | Two mice on a handcar, then the Late One, a black express without a driver |
| ❄️ **The snowed-in estate** | `snow` | Snow plough | Hard | Five snowmen with snowballs, then Mister Drift, who eats snow and grows |
| 🐟 **The frozen pond** | `pond` | Hovercraft | Hard | A flock of plush penguins, then the pike, who has every reason to be cross |
| 🚒 **The scout camp** | `camp` | Fire engine | Medium | Sparks in the dry grass, then the Bonfiend, whom nobody put out |
| 🧲 **The scrapyard** | `scrap` | Magnet crane | Hard | Three hedgehogs of nails, then Klamot, a hundred kilos of odd parts on two legs |
| 🎂 **The birthday table** | `birthday` | Squad with a catapult | Hard | Jelly bears behind a wall of wafers, then Marshal Marzipan on his cake |
| 🚛 **The tenement yard** | `yard` | Garbage truck | Medium | Rats on skateboards, then the Sack, not taken out since Christmas |
| 🏗️ **The block corner** | `blocks` | Wrecking crane | Medium | The Scraper, who must not sleep because somebody might be taller |
| 🦴 **The dig behind the shed** | `fossil` | Excavator | Hard | Three ant lions in their funnels, then the Gypsosaur, all summer in plaster |
| 🌾 **Barn at harvest** | `barn` | Tank | Hard | Scarecrows and crows, then the Bison, a combine harvester |
| 🌪️ **Sandbox Storm** | `desert` | Tank | Hard | Enemy tanks in the dust, then the Fennec, a command tank with big ears |
| ⛵ **The lake jetty** | `lake` | Submarine, Motor boat, Jet | Medium | Crayfish and paper boats, then the Wobbler, a fishing lure |
| 🐙 **The deep** | `deep` | Submarine | Hard | A moray made of a sock, then Madame Lantern or Professor Glove |
| 🦫 **The stream after the storm** | `stream` | Motor boat | Easy | Beaver apprentices, then the Master Beaver on his dam |
| 🎄 **Christmas Eve** | `christmas` | Helicopter | Medium | Angry baubles and flying sparks, then General Nut or the cat |
| ☕ **The brick restaurant** | `cafe` | Helicopter, Tank, Jet | Hard | Sugar monsters and ants, then the Barista, an espresso machine on legs |
| 🪀 **The toy shop at night** | `toyshop` | Tin rocket | Medium | Price guns and Mister Grabski, the claw machine |
| 🐠 **The living-room aquarium** | `aquarium` | Submarine | Medium | Snails and a pufferfish, then Mr Pleco, the caretaker |
| ⛪ **The church tower** | `belfry` | Jet | Hard | Pigeons, pendulums and Her Punctuality, the cuckoo |
| 🎡 **The church fair** | `fair` | Helicopter | Medium | Clay rooster whistles and the Devil's Wheel |
| 🐉 **The siege of Whitebell** | `whitebell` | Wyvern | Hard | The defenders of the city, then the First King of stone |
| 🌳 **The raid under the World Tree** | `raid` | Gryphon | Hard | Moth-eaten toys from the old wardrobe, their four captains, and Archimoth |

**Stages that can be lost:** the castles in the sandbox and the restaurant, the well in the desert, the tents of the scout camp, the wall on the birthday table, and the camps of the raid. If they fall, the stage starts again.

**The raid** can begin at any of its three camps, chosen in the start menu.

**Whitebell and the raid** are high fantasy: you ride a beast instead of a machine, and menus and panels are framed to match. In Whitebell you fly for the wrong side.

![The siege of Whitebell](img/whitebell.jpg)

## The story: The Broken Lullaby

The story leads through the places in four parts. A music box has been broken and its melody has gone missing; you look for its eleven pieces, from the attic bedroom to Christmas Eve.

- **Fourteen main chapters** make the way to the end; **twenty-four side chapters** can be flown when you like.
- After its boss a chapter goes on: you may look around for a **hidden way** to the next place.
- Guests met on the way come to the last supper.
- Progress is saved in the browser. A single place flown from the menu keeps its own mission and boss, without the story.

The route is `src/toybox/story/route.js`.

## Help for beginners and children

- **Co-pilot** (`G`): holding one key finishes any place.
- **For kids**: plain words, no hurry, half the damage, places sorted from easy to hard.
- Every task names the key and the place, a pointer shows the way, and `L` lists the keys of the craft you are in.

Details: [Controls and settings](controls.md#easy-ways-in).

## Adding a place

A place is code, not a file of data: the models are built from Three.js shapes and the music is synthesised. What a new place needs:

1. **The room:** a module in `src/toybox/rooms/`, and its entry in `src/toybox/rooms.js`.
2. **The menu:** an entry in `PLACES` (`src/toybox/catalog.js`), and in `BRIEFS` with its level (`src/toybox/briefs.js`).
3. **The story:** a chapter in `src/toybox/story/route.js` and its script beside it.
4. **Music:** a song in `src/audio/`.
5. **Polish texts** for every new line (`src/lang/`); the English text is the key.
6. **Tests:** `npm run test:sim` checks the catalogue, the story and the translations. A new vehicle or rule also needs a browser suite of its own.
7. **The file lists:** `npm run preload`, then `npm run check`.

It should also be playable with the co-pilot (`npm run test:copilot -- --only=<id>`) and with the phone overlay. The models for a new vehicle are `src/player/vehicles/` and the layouts in `src/controls/touchLayouts.js`.

Rule for visual extras: `Math.random` is the seeded stream of the map, and creating Three.js objects draws from it. Create objects that are only for show inside `offSeed()` (`src/core/offSeed.js`) and use its own random numbers, or maps with the same `?seed` change.
