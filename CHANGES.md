# VibePilot — Changelog

## [Unreleased]

### Toybox: the chestnut fort has a wider battlefield, signs for its towers and a second view
- **The battlefield is now three times the area it first had,** with a wider road and 22 places for towers instead of 17. The legion marches in blocks, three men abreast and four rows deep, its camp stands before the southern gate, and stakes, standards, bolts and shields lie along the lanes. Ranges and speeds went up to fit; the ballista and the enemies are the same size as before.
- **A sign for everything a tower can do:** the price tags show the tower, its price and its three most important signs with their values, and a tower that stands has the same three at its foot. The tag of the next level shows the values after the upgrade, and the dashed circle carries a sign with its range. The card and the notice board use the same signs.
- **The notice board stands outside the southern fence,** where it hides nothing. On the plate with "?" the camera now stays over the plate and looks at the board through a round spyglass that zooms in.
- **The camera key** (`Z`, CAMERA on a phone, D-pad up or down on a gamepad) switches here between the view from above and a low view right behind the ballista.
- **Code:** `src/toybox/rooms/hillfortSigns.js` and `hillfortCrowd.js` are new. The legion and the towers are drawn by instancing.

### Toybox: the chestnut fort is twice as large, and tells what its towers do
- **The orchard has twice the length and twice the width:** the lanes are longer and the places for towers lie farther apart. The towers reach farther and the enemies march faster to fit it. The ballista and the enemies are the same size as before.
- **A card beside the price tags** tells what the tower does, how far it reaches, how much harm it does and what it costs, at levels 1, 2 and 3, with the present level marked. At a tower that stands it shows that tower, and by the smithy it shows the ballista.
- **A notice board by the start:** a large wooden board in the orchard shows all five towers; stop on the plate with "?" and the camera goes up to it. No new wave sets out while you read and the road is empty.
- **A new view all round:** a painted autumn sky with hills, a farm and standing stones, giant apple trees, and a meadow of grass, ferns, heather and toadstools.
- **Beyond the fence** lie the things of the people who own the orchard and of the child who made both armies. Crows fly up from the fence, geese pass overhead and a hedgehog is out.
- **Code:** `src/toybox/rooms/hillfortBoard.js`, `hillfortLand.js` and `hillfortOrchard.js` are new. The boards take their numbers from `src/sim/siege.js`.

### Toybox: the crab with the key is freed by staying close
- **The castle's key has stuck in the hermit crab's thimble,** instead of him running off with it. It jams again and again: he stands, tugs at it with his claws and nearly falls over. Swim into the dashed circle round him and stay there, and the key turns until it comes out, as with the broken wind-up toys. Nothing is lost when you swim out.
- **Target time:** 35 seconds instead of 45.
- **Code:** the circle, the dial and the turning are in `src/toybox/windUp.js`, for the toys (`src/toybox/tasks.js`) and the crab (`src/toybox/rooms/aquarium.js`).

### Toybox: windows into another dimension
- **Count Brolly's wings:** brocade above, a night sky underneath. The stars and mist hang in the world, not on the silk, so when he flies, his wings uncover other parts of the same sky. When a light holds him, and when morning comes, dawn breaks in his wings: that is when he can be hurt.
- **The holes in the air over the World Tree valley have depth:** behind the evening lie more sheets of cloth, each eaten through, and behind the last one stars, mist and a far glow. They shift against one another as you fly past.
- **The pearl in the deep** holds a small sea of its own: pale mist and stars swirl inside it.
- **The covers over the aliens' teacups in the garden** have yellow-green mist and stars of the aliens' home in the glass. They still come off only with water.
- **The First King's cloak at Whitebell** is blue cloth with a gold hem, and in its folds an almost empty, cold night.
- **New paint in the Garage, Northern Lights** (rank 17 or 80 Toybox stars): the trim of any machine becomes a window on a green and violet sky. A hosted multiplayer server must be updated before others can see it.
- **Only looks have changed.** Hit boxes, times and stars are the same. On low graphics fewer layers are drawn.
- **Code:** `src/toybox/beyond.js` (the skies, one entry each in `SKIES`), used by `atticModels.js`, `raidPortal.js`, `deepModels.js`, `gardenModels.js` and `whitebellKing.js` in `src/toybox/rooms/`, and by `src/player/skyPaint.js`.

### Toybox: a new place, the chestnut fort
- **A tower defence in an autumn orchard:** chestnut men hold a round village in the middle of one winding road, and a legion of tin and bottle caps marches along it. Buy towers with acorns at 17 places between the lanes: slinger, husk thrower, wasp hive, stone circle and stag totem, each with three levels, and any of them can be sold.
- **You drive a ballista:** bolts (it also aims by itself), pots of burning pitch, and a war horn that wakes towers silenced by a catapult stone. Two apple trees drop a net of apples on the road, a smithy improves the ballista, and a horn plate calls the next wave early.
- **Three stages, about ten minutes:** hold the road, hold it again when the legion breaks in through the eastern fence, and stop Legate Blaszak in the Great Tortoise, whose shell opens when its thread reels are shot off. A lost stage starts again with more acorns and a weaker legion.
- **In the story** it is a side chapter reached from Harvest in Roztocze, and it leads to Grandma's kitchen. Level: Hard; no hardmode. Opens with `?toybox=hillfort`.
- **Code:** `src/toybox/rooms/hillfort*.js`, `src/sim/siege.js`, `src/player/vehicles/ballista.js`.

### Toybox: broken wind-up toys are wound up by staying close
- **No more passes through the key.** The mouse in the attic bedroom, the racing car in the gamer's bedroom, the tin beetle in the workshop, the car in the toy shop and the pup on the playground are now broken, and you mend them: fly into the dashed circle round the toy and stay there, and its key turns by itself. The nearer you are, the faster it goes, and nothing you have wound is lost when you fly out.
- **You see and hear what is wrong:** the spring slips with a twang and a puff of smoke. The mouse spins on the spot, the cars buck and roll backwards, the beetle rocks, the pup hiccups. The more a toy is wound, the milder its fits. A blue ring over it fills up, the circle turns green while the key turns, and the ratchet clicks higher and higher.
- **A mended toy runs its rounds** for the rest of the mission.
- **Target times:** 25 seconds instead of 30, for the pup 30 instead of 35.
- **Code:** `wind` in `src/toybox/tasks.js` (was `chase`), `_playSpring` in `src/audio.js`.

### Toybox: the toys and things of the tasks have new looks
- **The wind-up toys are modelled anew:** a plush mouse on a little cart, a rally car with a spoiler and an aerial, a lacquered ladybird and a pull-along wooden dog. Their wheels, legs, tails and heads move with the way they have come, and a broken toy shivers and lets its head hang.
- **So is everything else the tasks are about:** cans, paint tins, syrup bottles, cups, skittles, blocks with pictures, socks, spanners, chalk, ants, the cake, popcorn, apples, stars, buckets, mugs, candles, lanterns, parachutists, ducklings, jigsaw pieces, tickets and the flowers in their pots. They have real labels, wood, wool and enamel.
- **The six bosses who take turns are drawn finer:** the cymbal monkey (and the drummers of the raid), the mole, the kite, the drone, the toaster and the stapler.
- **Only looks have changed:** everything is hit exactly as before, and tasks, bosses, times and stars are the same.
- **Shapes follow the graphics level:** on high a thing has two to five times the triangles it had, on low mostly as many as before or fewer. All of them share one sheet of pictures, and a thing is still one draw call; only the four running toys have a few more for what moves on them.
- **Code:** `src/toybox/waresLook.js`, `rivalLooks.js`, `wareKit.js`, `warePaint.js`; the hit shapes stay in `wares.js` and `rivalModels.js`.

### Toybox: the siege of Whitebell has new looks
- **The city is redone:** five terraces of cut stone with battlements, buttresses, pointed windows, statues in niches, ivy and scorched breaches; streets of half-timbered houses under blue tiles, gardens at the top. The moat mirrors the walls.
- **The plain is a battlefield:** mud, ruts, craters and puddles, a ruined arch and mill, burnt trees, the host's camp behind its palisade, high rocky mountains, columns of smoke, crows and the last light through the clouds.
- **Both armies are people now:** helmets, limbs, shields and spears from near, plainer figures farther off.
- **The enemies, the boss and the things in the tasks are finer too:** the trolls and the wolf-headed ram, siege towers, drums with a cracked bell painted on them, trebuchets, ballistas, catapults, cauldrons, beacons, torch-bearers, knights, falcon riders, banners, the gate, the bridge and its chain wheels. The First King has a carved beard, a robe in folds, a crown with stones and a clockwork bell in his breast. All that can be shot is hit exactly as before.
- **Nothing to fly round has changed:** the solids, tasks, boss, times and stars are the same.
- **Lighter on low graphics:** the first view has about 161,000 triangles instead of 300,000 and is drawn about a fifth faster (software renderer). On high it has 407,000 and takes about a seventh longer. Geometry takes 23 MB on high and 13 on low instead of 29; textures 20 and 7 MB instead of 15.
- **Code:** in `src/toybox/rooms/`: `whitebellCity.js`, `whitebellLand.js`, `whitebellField.js`, `whitebellPaint.js`, `whitebellKit.js`, `whitebellMen.js`, `whitebellDress.js`, `whitebellKing.js`, and `whitebellHulls.js` with the old hit shapes.

### Toybox: the raid under the World Tree has new looks
- **The valley is redone:** turf, soil and roads with ruts, ploughed and mown fields, layered rock in the gorge, snow on the ridges, autumn woods, flat-topped trees and firs with real leaves, tall grass and flowers. The river runs, the waterfalls fall, the sails of the mills turn.
- **The World Tree has bark,** light that runs up between its strands, and a crown of leaves that shine by themselves.
- **The three camps are built piece by piece:** letter blocks, cotton reels and matchbox houses at the fortress; laced drums, thatch and rope bridges in the gorge; toadstool houses, a dew pond and rune stones in the grove. The books of the first pass have titles.
- **Enemies, captains and the Archimoth are new,** and so are the things of the tasks: the bugle, the drum, the dew bell, lanterns, lollies, dampers, jars, gates and every thrown shot. All of them are hit exactly as before.
- **Nothing in play has changed:** the solids, paths, waves, bosses and times are the same.
- **Lighter on low graphics:** about 259,000 triangles in the first view instead of 503,000. Medium has 465,000 and high 599,000; high takes longer to draw than before.
- **Code:** in `src/toybox/rooms/`: `raidLand.js` (ground, water, woods), `raidTree.js`, `raidLook.js` (camps), `raidPaint.js`, `raidKit.js`, and `raidHulls.js` with the old hit shapes; the creatures stay in `raidModels.js` and `raidBossModels.js`.

### Toybox: the battle on the rug has new looks
- **The children's room is redone:** oiled boards, a woven rug whose loops show from up close, papered walls over white panelling, a real window with the neighbours' gardens behind it, curtains, a radiator, a door with pegs beside it, and drawings in frames.
- **The town is built of wooden blocks:** every house has its own colours, roof, windows, sign and door or shop front. The streets have names, crossings and road signs; cars are parked behind the houses.
- **The wall is made of books with titles,** and the gate is an atlas of the world. The sofa, drum, toy chest, basket and teddy are modelled piece by piece.
- **The Crusher and the Nutcracker are drawn finer,** and so are the music box (a little roundabout), skittles, dominoes, foam blocks with letters, flags and the remote control. All that can be shot is hit exactly as before.
- **Nothing to drive round has changed:** the solids, ramps, tasks, bosses and times are the same. Small new things can be driven over.
- **Shapes and textures follow the graphics level:** the opening view has about 388,000 triangles on high (403,000 before), 162,000 on medium and 74,000 on low (214,000 before).
- **Code:** `src/toybox/rooms/rugShell.js`, `rugTown.js`, `rugClutter.js`, `rugPaint.js`, `rugLooks.js`; furniture stays in `rugLook.js`, the hit shapes in `rugModels.js`.

### Toybox: the stream after the storm has new looks
- **The valley is redone:** weeping willows, birches and a wood with real leaves, grass in flower, reeds and bulrushes that sway, mossy stones, burdock, toadstools, puddles on the meadow and a wet gravel bank. You start under a plank bridge with a brick culvert behind it.
- **The water shows its depth and its current:** clear at the edge, dark green in the middle, with the trees mirrored in it, white streaks where it runs fast and foam round the stones.
- **The Master Beaver is a proper foreman:** fur, braces, a tool belt and a ridged helmet with the firm's badge. His lodge has a planked door, a window with a light in it, a brick chimney and a flag; its kegs have staves and hoops. The apprentices wear dotted bandannas.
- **The frogs, ducklings, snails, dragonflies, logs, webs and posts are drawn finer.** All that can be shot is hit exactly as before.
- **Things move:** butterflies and damselflies fly about, steam rises from the wet meadow, drops fall from the bridge.
- **Nothing to steer round has changed:** the solids, the bed, the current, tasks, boss and times are the same.
- **Lighter on low graphics:** about 171,000 triangles in the first view instead of 681,000. High has 598,000 instead of 705,000, but takes longer to draw than before. Geometry takes 25 MB on high and 10 on low instead of 59; textures 15 and 8 MB instead of 3.
- **Code:** in `src/toybox/rooms/`: `streamLand.js`, `streamWater.js`, `streamGrowth.js`, `streamShade.js`, `streamPaint.js`, `streamLife.js`, and `streamHulls.js` with the old hit shapes; the bridge and the signs stay in `streamLook.js`.

### Toybox: the living-room aquarium has new looks
- **The tank is redone:** gravel of single pebbles, a castle of cut stone with shingled towers, bark with moss on it, a hinged treasure chest, a clay jug, a brass diver, and plants whose leaves bend in the current.
- **The water is redone:** from below its surface is a bright window with the gravel mirrored round it, light falls in shafts under the lamp, specks drift, and the glass mirrors the tank when looked at sideways. Red shrimps pick at the moss and hop away from the submarine.
- **The living room behind the glass** has papered walls, a parquet floor, a sofa, a bookcase, pictures and a lit lamp. A notice by the door asks nobody to feed the fish pancakes.
- **The inhabitants are finer:** banded spiral shells, a puffer with brows, a crab in a real thimble, Sir Swordtail with scales and a plume. Mr Pleco has rows of plates, rayed fins and his keys. All of them are hit exactly as before.
- **Nothing to swim round has changed:** the solids, tasks, boss, times and stars are the same.
- **Lighter on lower graphics:** in the opening view about 475,000 triangles on high, 336,000 on medium and 195,000 on low, instead of about 472,000 on any of them; textures about 61, 31 and 10 MB instead of 30.
- **Code:** `src/toybox/rooms/aquariumKit.js`, `aquariumPaint.js`, `aquariumPlants.js`, `aquariumThings.js`, `aquariumWater.js`; the gravel, the hose and the reef stay in `aquariumLook.js`, the room in `aquariumHome.js`.

### Toybox: the planetarium has new looks
- **The hall is redone:** rows of velvet seats with oak arms, a carpet with the phases of the Moon and the compass of the sky, walnut panels, a mural of mountains on another world, padded doors and posters. Over the cornice stands the town at dusk, and above it the dome with the Milky Way and the constellations drawn and named; its stars twinkle.
- **The Sun lights the hall.** Once he burns, the planets, the seats and the professor are lit from him, and each switch of the last task brings up its third of the house lights.
- **The orrery is brass:** jointed arms with counterweights, a Sun with a face and gilded rays, planets of painted papier-mâché, among them the Earth with its real continents.
- **Professor Nova is an old star projector:** lenses in brass all over, a bearing with a circle of degrees, spectacles, a moustache in strands, a bow tie and his hat. The meteors have craters, the comet sits in clear ice, and the Great Bear has a coat of light. All of them are hit exactly as before.
- **Nothing to fly round has changed:** the solids, tasks, boss and times are the same. What is new is not solid, and lies flat, hangs on a wall or stands where something stood already.
- **Lighter on low graphics:** small things are left out and round ones have fewer corners there: about 93,000 triangles in the opening view instead of 275,000, and 14 MB of textures instead of 33. Medium has 238,000 and 28 MB, high 358,000 and 54 MB.
- **Code:** `src/toybox/rooms/planetariumShell.js`, `planetariumClutter.js`, `planetariumLooks.js`, `planetariumPaint.js`, `planetariumLight.js`, `planetariumShapes.js`; the furniture stays in `planetariumLook.js`.

### Toybox: the lake at the jetty has new looks
- **The shore is redone:** birches, pines and bushes with real leaves, grass and flowers, a sandy edge, reeds and bulrushes that sway, a log hut with a lit window, Grandpa's jetty with his fishing things, and a clinker-built rowing boat.
- **The water shows its depth:** clear over the sand, dark green in the middle, with the shore mirrored in it. From below you see the sky through a bright round window.
- **The bottom is worth a dive:** rippled sand, waterweed, mussels, mossy stones, and what people have lost there.
- **The seaplane, its raft, the crayfish, the paper fleet and the Wobbler are drawn finer.** The boats are folded from newspaper, and the Wobbler is a painted lure with an angry face. All of them are hit exactly as before.
- **Things move:** a heron fishes in the shallows, frogs sit on the lilies, dragonflies and swallows fly about, smoke rises from the hut, mist lies by the reeds, and light falls in shafts under water.
- **Nothing to fly round has changed:** the solids, tasks, boss and times are the same.
- **Lighter on slower devices:** on low there are about 145,000 triangles in the first view instead of 485,000. Textures take about 15 MB on high, 10 on medium and 6 on low, instead of 3 on all.
- **Code:** in `src/toybox/rooms/`: `lakeShore.js`, `lakeBed.js`, `lakeWater.js`, `lakePaint.js`, `lakeLife.js`, and `lakeHulls.js` with the old hit shapes; the jetty and the boat stay in `lakeLook.js`.

### Toybox: the deep has new looks
- **The bottom is redone:** sand in ripples, rock in beds with sponges and starfish on it, corals that fork like lace, kelp that bends in the current. The diving bell has portholes, rivets and verdigris; the swan has feathers and a crown; the doll's house, the clock, the comb and the tub are drawn anew, and small lost things lie about: a teapot, a key, a toy car, letters.
- **The lamp shows what things are made of:** wool, rubber, tin, wood. What it lights up close keeps its colour instead of turning white, and brass and wet paint glint.
- **Madame Lantern** has eyelashes, lace and a hood of cloth; **Professor Glove** a bow tie, a moustache and elbow patches. The morays are knitted. All of them are hit exactly as before.
- **Things move:** small fish part before the submarine, jellyfish drift high up, bubbles rise, the clock's pendulum swings, a hermit crab in a thimble hides from the lamp.
- **Fixed:** the three lost toys, the shy fish and the pearl were not lit by the lamp at all; now they are.
- **Nothing to swim round has changed:** the solids, tasks, bosses, times and the kelp's places are the same.
- **Lighter on lower graphics:** in the widest view about 590,000 triangles on high, 385,000 on medium and 200,000 on low, instead of about 390,000 on any of them; textures about 20, 10 and 3 MB.
- **Code:** `src/toybox/rooms/deepKit.js`, `deepPaint.js`, `deepRelics.js`, `deepThings.js`; the bottom, the bell and the swan stay in `deepLook.js`.

### Toybox: the blanket fort has new looks
- **The room is redone:** panelled walls with a paper of constellations, a herringbone floor, glowing stars on the ceiling and a window over the town at night. The quilt, sofa, television, bookcase and the cardboard mission control are modelled anew, with snacks and posters about.
- **The toys are finer:** the rocket's pieces, the tabby cat, the Martians and Titan 3000 with his printed box. All of them are hit exactly as before.
- **Things move:** fairy lights twinkle, the clock tells the real time, a star falls now and then, dust floats and the television flickers.
- **Nothing to fly round has changed:** the solids, tasks, times and stars are the same.
- **Textures follow the graphics level:** about 25 MB on high, 15 on medium and 8 on low, instead of 10 on all three.
- **Code:** `src/toybox/rooms/fortShell.js`, `fortClutter.js`, `fortThings.js`, `fortPaint.js`; the furniture stays in `fortLook.js`, the hulls in `fortModels.js`.

### Toybox: the classroom has new looks
- **The room is redone:** waxed oak blocks in a herringbone, green oil paint under plaster, a door with panes, lamps, curtains and a radiator with pots on it. The blackboard carries the day's lesson: the Earth cut open, as the Globe will be. A map of the world hangs on the back wall, and the desks, bags, corkboard and cabinet are full of a class's things.
- **The windows are real holes:** the schoolyard with its pitch and hopscotch lies below, the town behind it, and maples in autumn stand between. The sun falls on the floor in patches.
- **The Globe wears the map of the world,** rock shows where its crust has broken, the mantle is cracked lava, and the core has an angry face that keeps looking at you. The big books have covers and titles; the hoops, the bell and the clock's hands are drawn finer. All of them are hit exactly as before.
- **Things move:** Pan Kostek the skeleton turns his skull after you, and his jaw rattles while the bell rings; leaves sway and fall outside, goldfish swim in the cabinet, a sparrow on the sill flies off when you come close.
- **Nothing to fly round has changed:** the solids, tasks, bosses and times are the same. The Stapler looks as it did.
- **Textures follow the graphics level:** about 36 MB on high, 19 on medium and 10 on low, instead of 7 on all three.
- **Code:** `src/toybox/rooms/classroomShell.js`, `classroomClutter.js`, `classroomThings.js`, `classroomPaint.js`; the furniture stays in `classroomLook.js`. `lookKit.js` holds what the new looks share, taken out of the workshop's files.

### Toybox: the garden under the stars has new looks
- **The garden is drawn anew:** a mown lawn with daisies and clumps of grass that sway, beds of flowers along a picket fence, an apple tree, shrubs, a rose arch and a brick house with somebody behind its lit windows. Over it hang the Milky Way, a moon with seas and now and then a falling star. The picnic, the barn, the tent, the telescope, the pool and the club's fire are modelled piece by piece.
- **It is lit like a night:** lanterns, the fire, the tent and the windows throw warm light on whatever stands near them. A bottle that rings, or a beam, lights the cows and the grass in its own colour.
- **The visitors are proper china:** teacups and a teapot with a painted pattern and gilt rims, and Mother Saucer with a plate's pattern above and the mark of the works below. The aliens have faces and hands, the jam jar has a label, the cows three coats, and the gnomes chipped paint. All of them are hit exactly as before.
- **Things move:** fireflies, moths round the lanterns, a cat on the fence, a hedgehog, chimney smoke, a duck and a boat in the pool.
- **Nothing to fly round has changed:** the solids, tasks, boss and times are the same. What is new is not solid, and lies low, stands outside the fence or on something that was solid already.
- **Textures follow the graphics level:** about 38 MB on high, 20 on medium and 11 on low, instead of 8 on all three.
- **Code:** `src/toybox/rooms/gardenYard.js`, `gardenLight.js`, `gardenLife.js`, `gardenPaint.js`, `gardenChina.js`, `gardenVisitors.js`; the furniture stays in `gardenLook.js`, the hulls in `gardenModels.js`.

### Toybox: Grandpa's workshop has new looks
- **The room is redone:** painted brick with the plaster fallen off in places, beams and planks under the roof, a garage door with panes, a window with an orchard behind it and the evening sun coming through. Tools hang on the board, and the bench has drawers, a lamp, a radio and jars of screws.
- **The table is a small country:** sleepers and gravel under the rails, a station, houses, a road, a pond with a boat, cows, a field with sheaves, trees and grass.
- **The Driller has teeth, vents and a number plate;** the śrubodrons, the train, the signals, the crane and the fuses are drawn finer. All of them are hit exactly as before.
- **Things move:** the clock tells the real time, a cat sleeps in the tyres, the stove burns, dust floats in the sunbeam. The lamp, the radio and the village light up once the switch is thrown.
- **Nothing to fly round has changed:** the solids, tasks, boss and times are the same.
- **Lighter pictures on lower graphics:** about 17 MB on high, 10 on medium and 5 on low, instead of 13 on all three.
- **Code:** `src/toybox/rooms/workshopShell.js`, `workshopTable.js`, `workshopThings.js`, `workshopPaint.js`; the furniture stays in `workshopLook.js`. `capture()` in `bathroomShine.js` can now be told where to stand.

### Toybox: the tree house has new looks
- **Every piece is drawn anew:** boards the children found, some still painted, with the evening shining between them; an oak with ridged bark, moss and a heart cut into it; a chest, a telescope, a patchwork quilt with a bear, a birthday cake, comics, drawings and the rules of the club on the walls.
- **Windows and hatch are real holes:** hills, a village with its church and the garden far below shift as you fly. Each shutter that opens lets its own light in; through the west one the sun falls in shafts with dust in them.
- **The Magpie** has real feathers, a dotted headscarf, an ear-ring and a chain of what she stole; the ants wear bottle caps, the paper planes are lined paper. All of them are hit exactly as before.
- **Things move:** oak leaves sway, an owl in the trunk looks after you and draws back when you come close, the lantern swings, a ladybird walks along the rail.
- **Nothing to fly round has changed:** the solids, tasks, boss and times are the same. What is new is not solid, and lies flat, hangs on a wall or on something that was solid already.
- **Textures follow the graphics level:** about 28 MB on high, 16 on medium (as before) and 9 on low.
- **Code:** `src/toybox/rooms/treehouseLook.js`, `treehouseClutter.js`, `treehouseThings.js`, `treehousePaint.js`; `grainKit.js` gives baked parts a wood grain or a weave.

### Kitchen: a new look
- **The room is redone:** hand-made tiles that each have their own shade, a painted border and bouquets on the limewash, patterned floor tiles, a boarded ceiling with hewn beams, a real opening in the wall with an orchard behind it, a lace curtain that stirs and a sunbeam that shows once the steam is gone.
- **Things reflect the room:** the copper hood, the pots, the taps, the milk churn and the bosses' steel. The picture is taken once, when the room is built; on Low graphics there is none.
- **New things to look at:** plates with stamped patterns, a stove of green tiles with a fire in it, a cat asleep beside it, a cuckoo clock, preserves, herbs, things pinned to the fridge. Pierogi have a crimped edge and a proper face. Nothing solid was added or moved, the window still opens only at its latch, and the mission plays as before.
- **Code:** `src/toybox/rooms/kitchenShell.js`, `kitchenThings.js`, `kitchenPaint.js`, `kitchenShine.js`, `grainKit.js`; the furniture stays in `kitchenLook.js`.

### Toybox: the stormy attic has new looks
- **Every piece is drawn anew:** hewn rafters, old boards with damp and soot on them, a brick chimney, a trunk with stickers, a wardrobe, a gramophone with a flower horn, a dappled rocking horse, a clock with Roman numerals, a carpet. Under the eaves stand crates, rolled carpets, a radio, a sledge and paint; pictures, a poster and jars hang on the gables.
- **Count Brolly is a count:** a monocle, a bow tie, a waistcoat and brocade wings with a gold hem. The moths have eyes on their wings. All of them are hit exactly as before.
- **Things move:** the clock tells the real time, the record turns once there is power, the roof leaks into a pail, a mouse runs along the wall and a spider hangs on its thread.
- **Nothing to fly round has changed:** the solids, tasks, boss and times are the same. What is new is not solid, and lies flat, hangs on a wall or stands under the eaves.
- **Light on phones:** the pictures take less memory than before on the medium and low graphics levels (15 and 10 MB instead of 21), as their size now follows the level. Only brass, paint and china glint.
- **Code:** `src/toybox/rooms/atticLook.js`, `atticClutter.js`, `atticThings.js`, `atticPaint.js`; `grainKit.js` gives baked parts a wood grain or a weave.


### Toybox: the gamer's bedroom has new looks
- **The room is drawn anew:** panelled walls and wallpaper with signs from old games, a deep window on a town at night whose near houses pass the far ones as you fly by, a wall of walnut slats behind the desk, a door with a hooded jumper on it, an arcade carpet, framed posters, a pin board and a shelf of games with their titles on the spines. The amplifier, guitar, skateboard, speakers, bin, toy car and football are modelled instead of being plain boxes.
- **Things move:** the game on the monitor plays by itself, colours run through the strips and the six-sided panels of light, the PC's fans turn, a neon sign flickers, two model jets turn on their threads and an airliner crosses the sky.
- **Nothing to fly round has changed:** the solids, tasks, bosses and times are the same. What is new is not solid, and lies flat, hangs on a wall or keeps to a corner under the ceiling; nothing lies in the robot vacuum's way.
- **Lighter on phones:** the painted textures are made smaller on medium and low graphics (13.5 MB there instead of 20 MB; 25 MB on high).
- **Code:** `src/toybox/rooms/gamer.js`, `gamerLook.js`, `gamerThings.js`, `gamerPaint.js`; the furniture is still shared with `src/world/bedroom/furniture.js`.

### Bathroom: a new look
- **The room is redone:** hand-made tiles that each have their own shade, a painted frieze of fish and boats, seaweed wallpaper, patterned floor tiles, a real window with a garden behind it, curtains that stir and dust in the sunbeam.
- **Things reflect the room:** the mirror shows it, and so do the bath water, the chrome, the brass and the enamel. The picture is taken once, when the room is built; on Low graphics there is none.
- **New things to look at:** labels on the bottles, prints, a clock, a dressing gown on the door, a crest on the tub, a fuller fern, a towel on the floor. Nothing solid was added or moved, and the mission plays as before.
- **Light for a phone:** the pictures are small and repeat, so the room needs about as much graphics memory as the old one did.
- **Code:** `src/toybox/rooms/bathroomShell.js`, `bathroomPaint.js`, `bathroomShine.js`; the furniture stays in `bathroomLook.js`.


### Toybox: the attic bedroom has new looks
- **Every piece is drawn anew:** a pine bunk with bedding and a patchwork blanket, a desk with drawers and homework, books and toys on the shelf, painted letter blocks, a printed shoe box, a tin drum, and Teddy Oatmeal as the story knows him, nightcap, tie and torch included. The walls have panelling, a door, pictures, a blackboard and a window with fields and an apple branch behind it.
- **Things move:** a wooden train goes round the rug, paper planes turn over the bunk, a cuckoo clock tells the real time, curtains sway, clouds pass and dust drifts through the evening sun.
- **Nothing to fly round has changed:** the solids, tasks, bosses and times are the same. What is new is not solid, and lies flat, hangs on a wall or stands at the back of a shelf.
- **Code:** `src/toybox/rooms/room.js`, `roomLook.js`, `roomThings.js`, `roomPaint.js`; `grainKit.js` gives baked parts a wood grain or a weave and can be used by other places.

### Toybox: the village playground looks new
- **Only the looks of `?toybox=playground` changed.** Solids, moving pieces, stages, toys and scoring are the ones it had.
- **Equipment with small parts:** a steel slide with worn paint, swings on chains, a merry-go-round with carved horses, mirrors and lamps, painted tyres with tread, a climbing frame with clamps and a forgotten cardigan, a bench with a jam jar, a book and a satchel.
- **Ground and surroundings:** lawn, sand, bark and trodden earth in one mesh, standing grass and flowers, leafy trees, detailed cottages and church, a fence with an open gate, a hopscotch, a small sandpit, fields up to the horizon.
- **What moves:** wind in grass and leaves, falling leaves, washing, swallows, sparrows that fly off when the plane comes near, the cat's tail, the seesaw, chimney smoke.
- **Cost:** about 355,000 triangles and 83 draw calls instead of 82,000 and 33 at the merry-go-round on high. Phones get fewer leaves and less grass.
- **Code:** `src/toybox/rooms/playground.js` with `playgroundKit.js`, `playgroundYard.js` and `playgroundLife.js`; the old drawing is gone from `src/toybox/scenery.js`.

### The farm sandbox looks like a sandbox
- **New looks for `?toybox=sandbox`, the same game:** the solids, stages and numbers are untouched. A castle out of bucket moulds with brick walls and scallops over the gates, planks with grain and nails, sand with ruts, rake marks, footprints and finger drawings, heaps that run out into the sand, and new models of the bucket, spade, watering can, drain pipe and biscuit tins.
- **Grandpa's yard:** a barn, two cottages, apple trees and a hedge, bales, a tricycle, a deck chair, wellingtons, a wheelbarrow, daisies and tall grass.
- **What moves:** grass, leaves, sunflowers, the washing and the paper flags in the wind, two pinwheels, butterflies, sparrows, and a stork that claps. All of it stands still with reduced motion.
- **Code:** `src/toybox/rooms/sandboxLook.js` and `sandboxKit.js` (sand, brick, timber and leaf surfaces, a wind shader); the old look left `src/toybox/scenery.js`. About twice the triangles of before; the sun's shadow, the surface relief and the rounder trees follow Settings → Graphics.

### Pressed billiards and snooker: a mole in the pockets
- **Szufla the mole** (`src/toybox/rooms/cueMole.js`) lives under both tables. Whatever goes down a pocket he shoots out again, **into the trough of the player who potted it**: red rags for Tryk, blue ones for Kostek.
- **A ball that comes back into the game** (a colour in snooker, the white, the 8 on the break) he throws straight onto its place on the table. The next turn waits until it lies there.
- The flat boxes are now mangers with hay, one on each side, and the view over the table shows both.
- In billiards a ball lies with whoever potted it, also when it belongs to the other one's group.

### Toybox: Harvest in Roztocze — a day's work without a boss
- **A new place (`?toybox=roztocze`), 44 in all:** wheat over two hills of Roztocze, three kurgans nobody drives over, a field road, a wooden church, stone crosses from Brusno, a gorge in the loess. The first place on real slopes: machines lean with the ground, go slower uphill, and the slower the fuller the tank.
- **Three stages, each on what the last one has left:** mow and empty the tank into a horse-drawn wagon that comes when you honk; press the straw, which lies exactly where the combine has driven, into small square or big round bales; load them with a fork on the tractor or with the **Cyclops**, a new machine with a long arm and a grab (`src/player/vehicles/cyclops.js`), and change over between the two as you like.
- **No boss and no way to lose** (`calm` in `src/toybox/catalog.js`). A storm comes up while you work; with the last bale come the harvest wreath, the rain, and small blue lights on the kurgans. In the story it is a side chapter after the field at noon.
- **Fixed: the combine's unloading pipe swung inwards**, over its own cab. It now swings out to the right, and the grain falls from its end, in Grandpa's field and the field at noon too.
- **Kasztan, the horse before the wagon** (`src/toybox/rooms/kasztan.js`): one skin over 26 bones, a pale mane and tail, feathered hooves and full harness. He walks, trots and steps round in a turn, and a hoof on the ground stays where it is. Standing, he rests a leg, chases flies, looks at whoever is near and grazes; called, he neighs. The wagon now starts and stops gently.
- **For other places:** `rig.ground`, `rig.fit` and `rig.spout()` in `src/player/vehicles/farm.js` (slopes, another tool behind the tractor, the end of the pipe), `setMood()` in `src/audio/director.js`, `rainFalls()` in `src/audio/ambience.js`.
- **Tests:** `npm run test:toybox-roztocze`; `node tests/roztocze.mjs` runs in `npm run test:sim` too.

### Birthday table: the co-pilot no longer waits for ever at the gate
- If some men were lying down when the squad was sent to the bolt, too few pulled and the co-pilot waited for the rest. It now calls them back and sends all of them.

### Pressed billiards and snooker: a pile to break
- **The balls are piled up at the start**, as cubes can be: nine, five and one, with the black 8 on top in billiards. The first touch brings the whole pile down; the cubes tumble, push each other aside and end on the grass. The camera is close by when it happens.
- **Whoever misses the pile** leaves it standing, and the break is still to come.
- **Snooker has fifteen reds** instead of six, 147 points in all. The times for the stars are longer to match (650 s of your own time instead of 420). `?reds=6` brings the short frame back.
- **Code:** storeys and falling are in `src/sim/billiards.js` (`pile`, `fall`), as plain numbers like the rest, so Kostek thinks his break through with them.

### Wheels that drive the way they point
- **What has wheels turns as a real vehicle does:** `A` and `D` turn the wheels, up to 34° (roller 38°, plough 39°, combine 40°), and the circle follows from that angle and from how far apart the axles are (`wheeled()` in `src/player/vehicles/farmDrive.js`). Before, the circle was a number of its own, 26 to 40 units; now it is about 48 to 69 (see `GEAR` of each). The machine turns about the axle that is not steered, so the tail follows the nose and the combine, steered at the back, swings its tail out.
- **The wheels you see go where the vehicle goes:** each one stands across the line to the middle of the circle, the inner ones more than the outer ones, and rolls as fast as its own way is long (`turnWheels()`). Both drums of the roller are steered, each in a yoke of its own that turns with it, and each rolls the dough the way it points.
- **The co-pilot** tries a few manoeuvres in its head and backs up when a place cannot be reached in one go (`steerFor()`); its ways round the plough's snowmen, the cutters and the turnip are laid out for the wider circle.
- **Balance for the wider circle:** the rats fall off the garbage truck in the gentler bends too; Salty, the snowmen and Mister Drift need a little less snow moved; Zakwas grows and crawls back to the stove more slowly.
- What runs on tracks (tank, excavator, wrecking crane) is unchanged.

### Sandbox Storm: a lost well starts again beside the well
- **The bug:** after "The well is lost!" the tank came back far down the road and had to drive to the well again. It now comes back beside the well; the same happens when the tank is destroyed during the defence.

### Nitro for the plane
- **Hold Left Shift** (B on a gamepad, LT in the Classic layout, **NITRO** on a phone) for a burst of speed on top of full throttle. It lasts 3 seconds and fills up again in 14. Burnt out, it lights again only after the key was let go and a quarter of it is back.
- Every aircraft of the single-player game has it, in both flight models and with the co-pilot. Vehicles, the wyvern and the gryphon have none; online there is none either, because the server would refuse the speed.
- The engine burns blue, sounds higher, and the view widens (not with reduced motion). A bar beside the weapons shows the store.
- The key and the button can be changed in Settings → Controls. A pad whose buttons were set before gets nitro on a free one.
- On a phone NAP moved one place outwards to make room (Arcade stick, Tilt and Pro wheels).
- Rules: `src/sim/nitro.js`, `src/player/nitro.js`; tests: `tests/nitro.mjs`, `npm run test:arcade-flight`.

### Pressed billiards and snooker: rams instead of tanks
- **Why:** nothing showed what moves the balls, because the tank did not shoot. Now **Tryk**, the farm's ram, takes a run-up and butts the white with his horns. **Kostek** is a ram too, pressed out of straw.
- **Strength is the length of the run-up**, up to about four times his own length. The bar still shows it. How he holds his head tells the spin: high for top, low for back.
- He climbs on the cushion or on a ball where one is in the way, and dives at the white from there. The stilts are gone.
- **Kostek's charge is seen from close by**; before, the camera stayed over the whole table.
- A new vehicle with looks in the Garage (`src/player/vehicles/ram.js`, `ramModel.js`), hooves and a bleat. The tank is again as it was before the two games (`field.game` moved to the ram).

### Toybox: Hovercraft hockey — two against two with bots
- **A new place (`?toybox=hockey`), 43 in all:** a rink behind the school on a winter night, with floodlights and penguins in the stands. Two against two: Pufek, the orange hovercraft, and his partner Iskra, a yellow one, against Mrozek and Szron, two blue ones. All but Pufek are bots. First to 5 goals wins (3 in the "For kids" mode, `?goals=1` to `9`); `?side=1` plays one against one.
- **The match:** the puck clings lightly to the bumper. `Space` shoots or passes it, or shoves a rival, `R` blows a gust out behind you, `Q` is turbo, and `E` turns the camera to the puck. The half circle before a goal pushes every hovercraft out, and a puck that is stuck drops in the middle again.
- **Interceptions:** you and the rivals catch passes and shots, and take the puck off a rival's bumper by holding your own to it for about a quarter of a second. A hard bump or a shove shakes it loose too. Gusts and shoves leave your own partner alone.
- **The bots** play by the same rules with the same six inputs as you. They pass, and one stands in the way of a pass. The rivals' level follows your stars and drops one step after you lose; Iskra is as good as they are, but at least "fair".
- **Code:** the rules and the bot are plain numbers (`src/sim/hockey.js`, `hockeyBot.js`). A second player could take a bot's place later; that is not built yet. `rig.game` in `src/player/vehicles/hovercraft.js` lets a place turn the hovercraft into something else. Outside the story, without hardmode and without a boss.
- **Tests:** `npm run test:toybox-hockey`; the rules run in `npm run test:sim` too.

### Wheels that drive the way they point
- **What has wheels turns as a real vehicle does:** `A` and `D` turn the wheels, up to 34° (roller 38°, plough 39°, combine 40°), and the circle follows from that angle and from how far apart the axles are (`wheeled()` in `src/player/vehicles/farmDrive.js`). Before, the circle was a number of its own, 26 to 40 units; now it is about 48 to 69 (see `GEAR` of each). The machine turns about the axle that is not steered, so the tail follows the nose and the combine, steered at the back, swings its tail out.
- **The wheels you see go where the vehicle goes:** each one stands across the line to the middle of the circle, the inner ones more than the outer ones, and rolls as fast as its own way is long (`turnWheels()`). Both drums of the roller are steered, each in a yoke of its own that turns with it, and each rolls the dough the way it points.
- **The co-pilot** tries a few manoeuvres in its head and backs up when a place cannot be reached in one go (`steerFor()`); its ways round the plough's snowmen, the cutters and the turnip are laid out for the wider circle.
- **Balance for the wider circle:** the rats fall off the garbage truck in the gentler bends too; Salty, the snowmen and Mister Drift need a little less snow moved.
- What runs on tracks (tank, excavator, wrecking crane) is unchanged.


### Toybox: Pressed billiards and Pressed snooker — two games against a bot
- **Two new places (`?toybox=billiards`, `?toybox=snooker`), 42 in all:** eight-ball in a farmyard and a frame of snooker with six reds on a meadow by lantern light. The balls are pressed cubes of dyed straw, and the tank is the cue. No boss and no shooting: the first Toybox places that are a game **against** somebody.
- **Kostek**, a tank of pressed straw, plays by the same rules and with the same balls. He thinks a shot through on the real table and then misses a little, less with every level; the level follows your stars.
- **The rules are told as you play:** a card with six lines (`E`), one sentence about what to do now, an explanation of every foul, and three pieces of advice in a game (`Q`).
- **Code:** the table, the rules and the bot are plain numbers (`src/sim/billiards.js`, `cueRules.js`, `cueBot.js`), ready for a second player later. `field.game` in `src/player/vehicles/tank.js` lets a place turn the tank into something else. Outside the story, without hardmode.
- **Tests:** `npm run test:toybox-cue`; the rules run in `npm run test:sim` too.

### What has wheels turns only while it rolls
- **The bug:** with A or D held and no gas, the fire engine, garbage truck, snow plough, tractor, combine, loader, crane, roller and catapult turned on the spot, some of them by 90° a second. Now they stand still, and driving they turn on the same circle as before.
- **Backwards the nose goes the other way**, as in a car. The tank, the excavator and the wrecking crane run on tracks: they still turn on the spot, and backwards their nose goes the way the key says.
- The steered wheels of the plough, the tractor, the combine (at the back), the loader and the catapult turn with the key.
- **The co-pilot** backs up and turns when a place lies inside the vehicle's tightest circle (`steerFor()` in `src/player/vehicles/farmDrive.js`), and backs out from Mister Drift for the next push.
- **Mister Drift**, phase 2: he shakes off half as much snow each time, because the plough needs longer for a new run-up (`HAIL.digs`).
- The fire engine's ladder folds for the gas only, not for A or D alone.
- Pola the ambulance (below) has wheels too and follows the same rule.

### Toybox: The plush clinic — an ambulance, medical tower defence, and a sequence boss
- **A 40th Toybox place (`?toybox=clinic`):** a winter cold has swept through the nursery, with **Pola the ambulance** (`src/player/vehicles/ambulance.js`) and no guns at all.
- **Stage 1 (Quests — Rescue the four plushies):** pick up four sneezing plush toys (up to two aboard at once) with `Space` (`CARE`) and bring them to the red-cross Clinic Tent.
- **Stage 2 (Ambulance tower defence — Guard the clinic):** five waves of six kinds of germs from three entrances, along a net of bandages with crossings, a cardboard tube and three barriers the player turns. Four aid stations (**teapot**, **mint**, **bell**, **plaster roll**) with three levels each, bought by driving onto a price tag. No two waves come the same way, and arrows show the next one's roads. The clinic can catch a cold, and then the stage starts again.
- **Stage 3 (Non-combat sequence boss — Baron Fever):** a shivering hot-water bottle at 41.0°C whom you never attack. Three orders of care pads, the first one shown and the others to be remembered, while he sneezes germs onto the pads, until he is at 36.6°C.
- **The room:** a night nursery with a bed, an open window with snow, a patchwork quilt as the floor of the ward, and models of its own for every plushie, germ and station (`src/toybox/rooms/clinicRoom.js`, `clinicLook.js`, `clinicModels.js`). Rules and numbers: `src/sim/clinic.js`.
- **Integrated everywhere:** original soundtrack (`src/audio/clinicSong.js`) and SFX (`_playClinic`), side story chapter (*Thirty-six and six*, branching off Grandma's pastry board), Hangar Garage turntable entry with paints/badges/extras (`src/career/garage.js`), touch controls, co-pilot hints (`src/toybox/hints/clinic.js`), Polish and "For kids" texts (`src/lang/plClinic.js`, `src/lang/kids.js`), and pure simulation + browser test suites (`tests/clinic.mjs`, `npm run test:toybox-clinic`).

### Turrets show how far they reach
- **A dashed circle in the turret's own colour** round every turret in the sandbox, the restaurant and the plush clinic, and round one that is about to be bought while you stand on its price tag (`src/toybox/rangeRing.js`).

### Bots that play like people (a tool, no change in the game)
- `npm run players`: a child, a teenager and an experienced adult fly the Toybox missions, each with limited hands, eyes and attention. It reports who gets through, how long it takes and where they stop, and can film the flights with the pressed keys shown. See `docs/development.md`.

### A gamepad's buttons can be changed
- **Settings → Controls → Gamepad buttons:** any button can have any action, two for each, with the controller alone: choose a field, press the button. Before, only the keyboard's keys could be changed. Also new on a pad: co-pilot, flight model, mute, all panels, the key list, an ace and a boss.
- **Nothing is lost by accident:** if the button already did something, that action gets the button the field had before. Menu (Start) is always pause.
- The buttons are kept for each controller type, with the pilot (`pad.<type>.buttons` in `src/controls/schema.js`, null = the layout's own; `padButtons` in `src/controls/padLayouts.js`).
- **The names follow:** hints, the weapons' panel, the co-pilot and the instructions show the button that is set. The missile warning named `Q` for flares whatever the key was; it names the real key or button now.
- **Settings by gamepad:** with a pad in use its section comes before the keyboard's; up / down goes from row to row, left / right between the two fields.
- Tests: `padOwnButtons` in `tests/controls.mjs`, the browser probe `padButtons`.

### Recordings of how you play
- **Every single-player flight can be recorded** for tuning the game: keys, sticks, aim, goals, blows, damage and stage times. The local server keeps them in `playlog/` by itself; elsewhere Settings → Game → *Record how I play* keeps them in the browser and saves them as a file. Nothing is sent anywhere.
- `npm run playlog` turns them into numbers: presses a minute, reaction to a flash, time to find the goal, hits and crashes.
- Tests: `tests/playlog.mjs`, `npm run test:playlog`.

### Steam Deck: the sticks changed places
- On a Deck's own controls the **left stick does what W A S D do** and the **right stick what the arrows do**, in the jet and in every vehicle. Settings → Controls → Gamepad → Swap sticks exchanges them. Other controllers are as they were.

### Hardmode: bosses as duels
- **A second way to fight a boss**, chosen in the start menu beside the mission (**Boss fights: Normal / Hardmode**). Normal stays the default. Hardmode is for single-player, and is off with "For kids" or the co-pilot.
- **Every blow is announced:** a lance, a fan, marks, a wave or a nova, each with its colour and its answer. It follows you, flashes, stands still, and then strikes.
- **Poise:** quick shots crack his guard and a heavy hit breaks along the cracks. A staggered boss stands open and takes 220% damage. A heavy hit on good cracks while a blow stands still is a parry.
- **Where:** the bosses of the Toybox, except in the 12 machine missions and the cat on Christmas Eve, and the giants of the Plot.
- **Longer fights with more in them:** in Hardmode a boss has up to four times his usual strength, and the number on his bar is the real one.
- **The place takes part:** each Toybox boss does two things with his room, and each giant two things with its island, of nine kinds (cover, sweep, pull, floor, wires, jets, feed, helpers, lure). The first is learnt in the first phase, the second in the next, then they take turns.
- **Records of its own** for every Toybox place. A crash gives a Toybox boss back what he lost in the phase.
- Rules in `src/sim/duel.js`, the fight in `src/combat/duel.js`, the scripts in `src/toybox/duels.js` and `src/entities/bossDuels.js`. Tests: `node tests/duel.mjs`, `npm run test:hardmode`.

### The field at noon: protecting the wheat from fire
- **A new place** (`?toybox=wheat`): the neighbour's wheat is on fire at noon. Four machines and no guns: a combine and a tractor mow and plough a belt across the field, an excavator digs an old ditch free so that pond water stops the fire in the stony meadow, and a fire engine saves the wheat and the thatched barn from burning straw.
- **Fire that has to be starved, not shot:** it goes where there is something to burn. Bare earth, water in the ditch and wet straw stop it. Quails sit in the wheat, and the combine's horn sends them off.
- **The first three stages can be lost** and begin again by themselves; what you have mown, ploughed and dug stays so.
- **Lady Midday** (the Południca of Polish folklore) is the boss: push the whirlwind into the ditch with water, find the real one among four by her shadow, then mow round the last sheaf and leave it standing. Then it rains.
- **In the story** it is a side chapter off Grandpa's field, "Nobody rested at noon", through an old cellar pit; it leads on to the kitchen. An oberek plays.
- Reusable code: `src/toybox/rooms/wheat*.js`; a horn of its own for the farm machines (`horn`), an excavator without one (`quiet`), a fire engine that fills at a ditch (`ditch`), and a height `y` for the rings of `warn()` in `src/toybox/rooms/lobs.js`.

### The best result on every map
- **Toybox:** a place that has been finished shows its best points and time in the corner of its card in the menu. The results after a flight name the record to beat, or the one just beaten. In flight the record stands under the clock (with the stars and the clock switched on in Settings).
- **Islands:** every map (seed) keeps a best score of its own, one for Conquest and one for the Plot, for the 200 maps flown last (`src/game/islandBests.js`). It shows in the brief, on the game-over screen and beside the score in flight (with the score switched on in Settings). The old best score lives on as the best of all maps.
- **Back to a good map:** the map chooser has buttons for the three maps with the highest scores.

### The Garage: looks for everything that is flown or driven
- **The Hangar's first page is now a garage** with the jet and all 23 vehicles of the Toybox, each on a turntable. It opens at the machine of the mission chosen in the menu (`src/ui/garage.js`).
- **Every machine takes a paint, a decal and an extra of its own:** a cat on the tank, a duck on the submarine, a snowman on the plough, three for each (`src/career/garage.js`, models in `src/player/props.js`, put on by `src/player/dress.js`). Four paints (Mint, Bubblegum, Tangerine, Tin Soldier) and three decals (Paw, Heart, Smile) are new.
- **The Toybox opens looks as the Islands do:** a paint, decal, title or trail opens by rank or by Toybox stars, five for a rank. Extras are earned in the machine that wears them.
- Looks only: nothing changes how a machine fights. The career record has a new section, `garage`; the export code carries it.
- Test: `npm run test:garage`.

### Remarks from playing the story
- **Barn: the hatches in the granary's roof can be seen and hit.** Near them the camera rises over the eaves, the mortar's ring catches on a hatch and turns green, and the bomb goes off on the roof instead of under it. A turret that aims by itself (left alone, on a phone, with the co-pilot) goes for a hatch while there is a round in the mortar, and for the weathercock while it is loaded. A unit marked `lobOnly` gets all this (`src/player/vehicles/tank.js`).
- **The cymbal monkey winds himself up.** Without his key he leaps across the attic bedroom to the toy drum, takes the sticks that have lain on it from the start, and every beat goes from the drum into him. Burst the drum and he drops them. It used to mend him from the other side of the room, with nobody playing it.
- **The toy drum and the bookshelf no longer flicker:** two surfaces lay at the same height.
- **What is shot down is there once.** Cups, tins and skittles fell while their wrecks blinked on beside them; so did jam jars, beavers, kegs, paper boats, Mr Pleco, Madame Lantern and Professor Glove (`clearWreck` in `src/entities/airUnits.js`; `npm run test:toybox-wreck`).

- **Attic bedroom:** three stars are 20 seconds easier.
- **The road rug:** where the music box stood there is room for the tank once it is shot (it used to leave a wall nobody could see), and the flattened box stays on the rug. The Crusher looks as hard as he is: riveted plates, steel lids on his wheels, a ram with teeth.
- **The stream:** the boat's gun shoots a jet of water that breaks into drops (`src/effects/waterJet.js`), and instead of firework rockets it has a slingshot whose acorns find their target. A vehicle can give its weapons looks of their own with `arms` (`src/player/vehicle.js`).
- **The tree house:** the ants rear up at the winch and bite, with jaws that open and shut. The Magpie's part is told: she hoards what shines, so she cannot look away from a torch, and it stays in her nest as a night lamp. When she is beaten the hatch swings open slowly.
- **The farm sandbox:** the castle has a reason. Its flagpole is the aerial that calls your plane, a bar shows how far the call has got, and it stops while the soldiers pull at the flag. When it is through, the plane flies over the castle, the soldiers run, and then the wall falls and the boss is there.
- **Grandpa's workshop has five tasks instead of three**, about seven minutes for a scripted pilot. New: carry three fuses to the fuse box, past the screw drones that sit on it; and clear the Driller's barricade with the crane, whose magnet follows the plane. The battery takes longer to charge and is attacked twice; the Driller has 60 to 70 percent more health.

### Toybox bosses leave time to answer
- **The Sack (garbage truck) attacks less often.** Untied, he now rests 5 seconds instead of 2 between two breaths, and rests once before the first, so there is time to fetch a yellow cube and bring it to the front. He takes his breath a little longer before he draws. Tied up, he throws about every 3.5 seconds instead of 2, and the ring on the ground warns for 1.5 seconds. The time for the stars of this fight is 15 seconds longer.
- **All other bosses that fired more often than about every 2.7 seconds are slower**, the fastest the most: what came every second now comes every 2 seconds. Damage, health, the shots in a volley and their speed are unchanged. One curve does it (`src/sim/bossPace.js`); the original numbers stay in the bosses' files for a later hard mode. The Islands' bosses are as they were.

### Documentation written anew
- The README is a short front page again; the rest moved into guides in `docs/`: `modes.md` (all ten modes), `controls.md` (one table for each thing you fly or drive), `toybox.md` (every place, stage by stage), `islands.md`, `phone-and-gamepad.md`, `settings.md`, `development.md`. All were checked against the code, and the pictures show the current game.
- The list of functions by hand is gone: it described files that no longer exist in that form.
- MULTIPLAYER.md and its guides no longer speak of a `multiplayer` branch; ROADMAP.md and `docs/BACKLOG.md` lost what is done.
- The old code review (PROJECT_REVIEW.md) moved to `docs/legacy/`, which is kept as a memento and not updated.

### The menu alone, the game when it is chosen
- **The page opens as a menu and nothing else.** It used to fetch all of the game's code, some 270 files with three.js, and to draw the sky and the plane behind the menu, with the weapon panel, the radar and the sight showing through. Now the menu comes by itself (`src/boot.js`, 95 small files, a good part of them texts), and the game (`src/main.js`) with Start.
- **What still fetches it earlier, because it shows something of it:** "Show map" (also after a map was chosen in the menu) and the Hangar's Plane tab. Even then nothing of the flight shows behind the menu. The copy for playing offline is still saved in the background.
- Settings, "For kids", the co-pilot, a remark (U), the gamepad and the phone's presets work in the menu without the game: `src/ui/menuInput.js`, `src/ui/touchScreen.js`, `src/ui/kidsSwitch.js`, `src/audio/band.js`.
- If a file of the game does not arrive after Start, the menu says so, and Start tries again on a new page.
- The same seed is still the same map. A page already in the air (`?autostart`) and multiplayer pages fetch the game at once, as before.
- `npm run check` fails when three.js finds its way into the menu. Probe `menuAlone`.

### Helicopter: the hook hangs where it belongs
- **The rope hangs down again.** It trailed 40 degrees and more behind in flight, swung for six seconds after a stop, and lay about to the side when the machine was low. It now loses its swing against the machine, so in steady flight it hangs nearly straight and is still two seconds after a stop; the winch lets out no more line than there is room for; a hook caught on a shelf or a roof slips free after about half a second (`ROPE` in `src/player/vehicles/heli.js`). Christmas Eve, the church fair and the restaurant.

### No more black, dead page
- **"Fly it again" could stop for good.** The page first steps back off a history entry of its own; when the browser answered that late (about half a second), the step called the new page off, and every further press was ignored (`offBackGuard` in `src/game/session.js`). The same way is used by Restart, Next, Main menu and a change of map.
- **A game that does not come up says so.** One file that did not arrive used to leave a dark page with a dead display and no word, also after "Fly it again". Now the page loads itself once more, and if that does not help, a panel with a button does (`src/core/startGuard.js`). The same panel offers itself when loading takes over 15 seconds.
- **A picture taken away by the graphics card** pauses the flight. If it does not come back within two seconds, a panel offers to load the game again (`src/ui/pictureGuard.js`).
- A page that is left gives its graphics memory back at once instead of when the browser gets round to it. `npm run test:start`.

### Playing offline
- **Opened once with a network, the published game plays without one:** the Islands, every Toybox place and the story. Only the online rooms need a network. A service worker (`sw.js`) keeps one whole copy in the browser, about 3 MB to download; a line in the start menu and in Settings → Game says how far it is.
- **The newest game still wins.** Each opening asks the network which version is out: a merge is seen at the first opening, and the copy follows in the background. One page never mixes two versions, and a download broken off never replaces a whole copy.
- While the version is the same, the files come from the copy, so a mission no longer downloads anything.
- `offline-files.json` lists the files; `npm run preload` writes it, `npm run check` fails while it is stale. `npm run test:offline`.

### Toybox: Sandbox Storm, a desert in a sandstorm
- **A new place** (`?toybox=desert`, `src/toybox/rooms/desert*.js`), the third for the wind-up tank: four toy tanks follow a winding road through the sand on which nobody sees farther than a few lengths. From every fight to the next it is a quarter of a minute's drive or more, from lamp post to lamp post, between dunes of every height (`ROAD`, `CREST` in `desertMap.js`). Three of them are friends, Cap, Thimble and Screw, who keep formation, shoot, and talk over the radio. One whose spring has run down is wound up again by driving up to it.
- **You see lamps before you see tanks:** green ones are friends, red ones are not, and a muzzle glows before it fires. The radar and the snapping sight reach no farther than the eye (`field.sight` in `src/player/vehicles/tank.js`; other places are as they were). Nor does the snapping aim on a phone.
- **The march:** from lamp post to lamp post, through three ambushes. **The well:** five waves, each announced by a flare over the side it comes from, the last from two sides. The well can be lost, and only that stage starts again. **The raid:** four stacks of barrels among sleeping guards and two searchlights. The first shot, or the light, wakes them all and brings the friends.
- **The Fennec**, a command tank with the ears of a desert fox, in three phases: he fires at the place a shot was heard from; deaf, he turns the wind up, and one goes from rock to rock to the switch; then the storm settles, there is a workshop round the desert, and his engine is at the back.
- In the story it is a side place under the workshop's shelves, on the way to the kitchen. A song of its own (`src/audio/sandstormSong.js`), a war film's orchestra: a slow, heavy march that thickens from basses and a great drum to violins and brass, plucked notes with holes between them for the Fennec, who listens, and a victory theme in the major; a second song (`src/audio/sandWindSong.js`) with a horn, a voice in the wind and driving strings, and each flight has one of the two (`?song=desert` or `?song=desertWind` asks for one); Polish texts in `src/lang/plDesert.js`, short ones for children, and the co-pilot knows the way (`src/toybox/hints/desert.js`). `npm run test:toybox-desert`.

### The helicopter: a closed hull, a cabin and a pilot
- **From behind one looked at the inside of the hull**: its faces and the canopy's were wound the wrong way round. It is a closed skin of painted panels now (`src/player/vehicles/heliModel.js`), with see-through windows.
- Behind the glass there is a lined cabin with seats, dials and a stick, and a pilot in an orange suit. Size, collisions and handling are as they were.

### The menu opens without a world behind it
- **Nothing is built until you choose.** The start menu used to build the islands of a random seed at once, also when it stood on the Toybox tab, where another place is another page and they were thrown away. Now Start builds what is flown (`src/game/worldLoad.js`), and says "Loading…" while it does.
- **The map preview** on the Islands tab has a button, "Show map". A map chosen in the menu (◀ ▶, a new one, a typed seed) shows itself.
- The same seed is still the same map, however long the menu was open: the seeded numbers wait too (`holdSeed` in `src/core/offSeed.js`).
- A page already in the air (`?autostart`) and multiplayer pages build at once, as before.
- **"Replay this map" gives the same map** after a flight begun from the menu. A page in the air makes a few objects in its first frame, and they took numbers meant for the map; now those wait on every page. A seed opened with `?autostart` is now the map the menu shows for it.

### The gryphon rider has in his hands what he uses
- **Crossbow, hammer or barrel:** the rider holds the weapon that was used last: the crossbow at his shoulder, a hammer held up at his side, a barrel over his head. With no hammers or barrels left he goes back to the crossbow. All three are larger and held clear of his back, where the player looks from.
- **Bolts one can see:** a large bolt with a blue streak and a short blue trail, in place of a thin pale line. Damage, speed and rate of fire are the same.
- For other craft: `shot.fly(b, age)` in `src/player/craft.js` hangs a thing on a round in the air, or draws its trail.

### A cone over the goal
- **What you are to go for has a cone over it** (`src/effects/targetCone.js`): bright yellow, see-through, point down, rising and sinking. On every Toybox map it stands over the same goal as the small pointer, on the Islands over the objective (a base, or the quest's target). It stays readable from far away, shines faintly through walls and furniture, and fades when you are right beside it. With reduced motion it stands still.

### What the keys do, place by place
- Every place and vehicle was checked against its code, and the texts of the key list (L) and of the short hint were written anew: each row says what a key brings about (what the horn is good for, what the shields protect, that the pump fills the tank), names the mouse buttons as well, and W A S D and the arrows take one row each.
- The short hint of a vehicle shows **all** it can do; it used to stop after five rows, so sending the squad, the ladder or the mine were missing.
- **Rows follow the stage:** the helicopter's rope key (nothing, let go, tip the bucket), its trigger with a hose, the sand of the steam engine, the horn and the tool of the farm machines, the sonar's use in each water.
- **Gamepad:** every action with the name of its button, right for Classic, swapped sticks and a single Joy-Con. The jet in the Toybox no longer lists flares and napalm it does not have.
- Gone from the Toybox list: day and night (a place holds its own light), and the radar's range while the radar is off.
- `npm run test:key-hints` checks all vehicles: an action without a row, a vague row or one without Polish fails.

### For kids: the game for a child of about eight
- **A switch, "For kids"**, in the start menu and in Settings (`settings.kids`, off by default, single-player only; `src/game/kids.js`). It goes with or without the co-pilot.
- **Few words:** more than 460 tasks and hints and the sentence of every place said again in four to ten plain Polish words (`src/lang/kids.js`). In English the texts are the usual ones.
- **No hurry:** time stands still at every new task and boss phase until fire is pressed anew, or the card is tapped. The first card of a vehicle names two controls, no more. The card is read out where the browser has a voice for the language (`src/ui/readAloud.js`). Hints and story lines stay longer.
- **A picture of what to look for** (`src/ui/goalModel.js`): the model at the goal turns slowly on the card, and small beside the task in flight. Where nothing of its own stands there, the card shows the spot from close by. It is found in the world, so new places need nothing for it.
- **Kinder:** everything runs at 85 %, half the damage, a wider reach for what is flown through, a second counts for less against the stars.
- **Less to see:** larger letters, no distances and phase numbers, results without the table, and places sorted from easy to hard (`levelOf` in `src/toybox/briefs.js`: an estimate). Look: `src/ui/kids.css`.
- **For everybody:** a banner stays as long as it takes to read (2.6 to 6.5 s) · how hard a place is stands in its brief · collecting and shooting stages without a hint have one · the hint about the bale in the barn no longer flickers · the four phone layouts are described in simpler Polish.
- Polish: "lemiesz" is now "pług" and "zwrotnica" is "tory" or "rozjazd", for everybody.
- `npm run test:kids`.

### Toybox: The frozen pond
- **A new place** (`?toybox=pond`, `src/toybox/rooms/pond*.js`): a winter evening, a hockey match that was to be played, and something large under the ice. You drive Pufek the hovercraft (`src/player/vehicles/hovercraft.js`): he glides and hardly brakes, the arrows let him slip sideways, and his one key is a blower that points backwards. So everything here is done with your back to it. No guns, he cannot be wrecked, nothing can be lost.
- **Four lanterns** under heaps of snow. Blow them free, and the ice round them is clear: you see who swims there, and he bumps from below now and then.
- **Three goals** against plush penguins, who guard all together, brace themselves against the wind and take a while to get up. Whoever cannot score has fewer of them before him after a time, and a puck that is stuck is dropped in the middle again.
- **The Pike,** to be seen from the first second. Three phases: he rams the ice from below, and three boulders are harder than his head · he leaps across the hole, and the blower throws him onto the ice · there is a hook in his mouth: his line twice round the old post, the penguins pull, and he is blown home. In the morning the hole has frozen over.
- In the story it is a side place under a manhole in the snowed-in estate, on the way to the toy shop. Ice, wind, powder snow and the line are `src/sim/ice.js` (pure); a song of its own (`src/audio/pondSong.js`). `npm run test:toybox-pond`.

### Toybox: Grandma's pastry board
- **A new place** (`?toybox=pastry`, `src/toybox/rooms/pastry*.js`): a winter evening, a yeast cake, and dough that rises again behind you. You drive Walek the tin road roller: the slower he goes, the flatter it gets; with his full weight on he rolls it thin in one go, without it he is fast and pushes. Flour behind him keeps the dough down.
- **Three stages:** the whole cake thin, before the blisters in it burst · six cutters: from thin dough come gingerbread men who stand and help, a fat one runs away until you roll over him · **Zakwas**, three days by the warm stove.
- **Zakwas in three phases:** pushed into the frost under the window (knock the spoon out of its handle) · rolled flat he falls into two, and flour and gingerbread men keep the two apart · both flat under the largest cutter, then the peg that holds its string. He becomes a gingerbread man as big as a door, and is proud of it.
- Nothing can be lost here. In the story it is a side place behind the tiled stove in the kitchen, on the way to the tree house. The dough is `src/sim/dough.js`; a song of its own (`src/audio/pastrySong.js`). `npm run test:toybox-pastry`.
### Toybox: The block corner
- **A new place** (`?toybox=blocks`, `src/toybox/rooms/blocks*.js`): a town of building blocks in a nursery school that has to go back into its chest before Monday. You drive Burzymir the wrecking crane (`src/player/vehicles/wrecker.js`): hold the key and a second rope pulls the steel ball back, let go and it swings; another key takes the brake off, and the ball drops straight through a roof. The arrows turn the boom and wind the rope. No guns, he cannot be wrecked, nothing can be lost.
- **Houses that really come down** (`src/sim/blocks.js`, pure): every block is one of its own. The harder the ball comes, the bigger the hole; what hangs on nothing falls, a storey with too much on it gives way, what leans out topples and strikes its neighbour. The rubble tumbles, lies about, and is pushed aside by the tracks.
- **Three condemned houses,** and Granny's cottage in between, which is to stay: hit it, and it puts itself together again while you wait.
- **Two chimneys** do not break, they fall over whole: across the river they make a bridge. One that falls the wrong way gets up again.
- **The Scraper** stands in the middle from the first second. Three phases: his storeys hang on keystones behind lit windows; he falls flat upon you, and then his back is up; he builds himself up taller than ever out of all that lies about, and sways, until a blow the way he is swaying lays him down.
- In the story it is a side place under the classroom. A song of its own (`src/audio/blocksSong.js`). `npm run test:toybox-blocks`.

### Toybox: The birthday table
- **A new place** (`?toybox=birthday`, `src/toybox/rooms/birthday*.js`): the party was a week ago, and nobody has cut the cake. You command Corporal Button's squad of eight tin soldiers and a catapult made of a teaspoon (`src/player/vehicles/squad.js`). One ring on the table says where the catapult throws sugar and where the squad is sent: green, a throw is worth it; blue, there is work for the men. A third key puts the shields up. Nobody is hurt: whoever falls over gets up again.
- **Men and catapult need each other** (`src/sim/squad.js`, pure): the more men stand at the catapult, the sooner it is wound up, so sending them away has a price.
- **Three men at first:** two are fetched from a pile of biscuits with sugar, three from under a glass by lifting it, and all eight push over a bar of chocolate, the bridge over the spilt juice.
- **The wall of wafers:** two towers squirt cream, jelly bears jump over the wall, and at the end five men pull the bolt out of the gate. The one stage that can be lost, when all eight lie down at once.
- **Marshal Marzipan** guards the cake from the first second. Three phases: five candles on a turning cake; a glass cover the squad pulls up by its ribbon while the catapult throws under it; a cocktail stick for a lance, which sticks in the table while the squad winds ribbon round him. Then he is the last thing the catapult throws.
- In the story it is a side place behind the rug, up the corner of a tablecloth. A song of its own (`src/audio/birthdaySong.js`). `npm run test:toybox-birthday`.

### Toybox: The tenement yard
- **A new place** (`?toybox=yard`, `src/toybox/rooms/yard*.js`): five in the morning, six bins, seven rats, and a sack nobody has taken out since Christmas. You drive Stefa the garbage truck (`src/player/vehicles/bintruck.js`): her arm empties what stands beside her by itself, and presses it into a cube. The arrows turn the launcher, one key shoots the cube, one brings another to the front. No guns, she cannot be wrecked, nothing can be lost.
- **Three kinds of cubes** (`src/sim/cubes.js`, pure): paper flies far and high, metal short and hard, peel stinks and draws rats. The last one loaded flies first, six fit on the roof. A ring on the ground, in the colour of the cube, shows where it comes down.
- **Six bins:** three stand there, one is on a balcony (paper), one behind a padlock (metal), one under a fat rat (peel). When a kind has run out the caretaker brings another bin, and a full roof makes room for the cube that is needed.
- **Rats on skateboards** hang on at the back and pull cubes out. Two sharp turns throw them off, peel lures them away, and their three skateboards make yellow cubes.
- **The Sack** sits on his skip from the first second. Three phases: peel on his knot, and the rats gnaw the string through; untied he draws in everything, the truck too, until three yellow cubes stop up his open mouth; he bursts, and three small bags have to go into the right containers.
- In the story it is a side place behind the toy shop, on the way to the attic. A song of its own (`src/audio/yardSong.js`). `npm run test:toybox-yard`.

### Toybox: The scrapyard
- **A new place** (`?toybox=scrap`, `src/toybox/rooms/scrap*.js`): the gate opens at three hundred kilos, and in the yard there are only two hundred. The rest walks about on two legs. You drive Gustaw the crane (`src/player/vehicles/crane.js`): the arrows turn the boom and wind the rope, one key switches the magnet on and off, one is the horn. No guns, he cannot be wrecked, nothing can be lost.
- **A load that swings** (`src/sim/crane.js`, pure): what hangs on the rope lags behind and swings through, and what is let go in a swing flies on. A ring on the ground shows where it would come down now, green where it belongs.
- **Two hundred kilos:** a cooker, a fridge and a bath onto the scale. The press gets its current.
- **Three hedgehogs of nails** come to the magnet by themselves and wriggle on it. Each leaves the press as a cube, a counterweight on the crane's back: the load swings less, and the tug at the end is easier.
- **Klamot** sleeps against the tyres from the first second. Three phases: he charges behind the bonnet of a car until he is stuck in a stack of tyres and the magnet pulls it off him; he throws spare parts, and runs after his own arms to screw them on again unless they are in the press first; he pulls out a magnet of his own, and whoever lets go when he leans back farthest makes him fall in. What comes out goes onto the scale.
- In the story it is a side place behind the church fair. A song of its own (`src/audio/scrapSong.js`). `npm run test:toybox-scrap`.

### Toybox: The scout camp
- **A new place** (`?toybox=camp`, `src/toybox/rooms/camp*.js`): everybody is asleep, nobody has put out the campfire, and it has got up. You drive Florian the fire engine (`src/player/vehicles/firetruck.js`): the arrows move the water cannon, one key pours, one raises the ladder. The glass drum on his back shows how much water is left. No guns, and he cannot be wrecked.
- **Fire that creeps** (`src/sim/grassFire.js`, pure): it spreads through dry grass, faster down the wind, and does not cross wet grass. What has burnt or is wet stays so.
- **Three campfires** left burning, and a tank that holds enough for two: refill at the jetty.
- **The dry grass:** sparks hop towards five tents and set the meadow on fire. The only stage that can be lost: when all five have burnt it begins again, and only this stage.
- **The Bonfiend** dances in the glade from the first second. Three phases: he runs from woodpile to woodpile and grows, but chokes on wet wood; he climbs the watchtower and throws burning branches until water gets him from the top of the ladder; what is left is small and must NOT be put out, but herded into the stone circle with water behind it. Every tent that still stands sends a scout with a bucket.
- In the story it is a side place on the lake, on the way to the church tower. A song of its own (`src/audio/campSong.js`). `npm run test:toybox-camp`.

### Toybox: The dig behind the shed
- **A new place** (`?toybox=fossil`, `src/toybox/rooms/fossil*.js`): a dig-out-a-dinosaur kit, forgotten in the garden all summer. You drive Hela the excavator (`src/player/vehicles/excavator.js`): left and right turn her cab, up and down put the bucket out and in, one key digs or tips out. No guns, nothing can be wrecked, nothing can be lost.
- **Earth and water** (`src/sim/snow.js`, `src/sim/water.js`, pure): what the bucket takes out of the ground lies where it is tipped out; water runs downhill, stands level and stops where a ditch is too shallow. The mesh that draws loose stuff is shared with the snow (`heapMesh.js`), and so are things thrown in an arc (`lobs.js`).
- **Water to the plaster:** dig a ditch from the rain barrel. Flags turn green where it is deep enough; where the water arrives the plaster gets soft.
- **The funnels:** three ant lions sit on a bone each. Too near, and the sand takes you down. Fill the funnel, and he leaves, offended.
- **The Gypsosaur** looks out of his plaster from the first second. Three phases: tear it off slab by slab (the soft ones need one scrape, the hard ones three; a heap of earth stops his tail); he runs round and hops over holes, unless the horn calls him; then he sits in one, and wants his three bones back while he keeps still.
- In the story it is a side place behind the playground, on the way to the tree house. A song of its own (`src/audio/fossilSong.js`). `npm run test:toybox-fossil`.

### Toybox: The snow plough clears as wide as its blade
- What the blade pushed aside slid back into the lane, so that a third of its width was left, or nothing in deep snow. The walls beside the lane now stand steeper (`firm` in `src/sim/snow.js`) and the lane is at least as wide as the blade, whichever way it is set. The snowmen and Mister Drift's middle take a higher heap to be buried, so that the mission stays as long as it was.

### Toybox: The snowed-in estate
- **A new place** (`?toybox=snow`, `src/toybox/rooms/snow*.js`): the first morning of the winter holidays among blocks of flats. You drive Bruno the snow plough (`src/player/vehicles/plough.js`): one key lowers and raises the blade, the arrows set it to the left, straight ahead or to the right, the horn brings snow down from a roof. No guns, nothing can be wrecked, nothing can be lost.
- **Snow that stays** (`src/sim/snow.js`, pure): a field of heights. The blade moves it, nothing vanishes, heaps settle, and every stage begins with what the one before has left behind.
- **To the gritter:** dig out Salty; from then on she follows and grits what is clear. Clear her way to the salt store.
- **The snowball fight:** five snowmen behind their fences. A red ring shows where a ball will land. Bury them up to the hat, or take away the snow they make their balls of.
- **Mister Drift** stands on the roundabout from the first second. Three phases: he rolls round, grows on snow and shrinks on bare road; his middle throws a hail of snowballs, against which one pushes a wall of snow ahead, and buries him with it; his head runs down the sledging hill and needs banks of snow in three bends, like a bobsleigh run, to get to the school, where the children put him together and give him the broom.
- In the story it is a side place behind the blanket fort. A song of its own (`src/audio/snowSong.js`). `npm run test:toybox-snow`.

### Toybox: The cellar railway
- **A new place** (`?toybox=railway`, `src/toybox/rooms/rail*.js`): Grandpa's model railway on its table in the cellar. You drive Zuzia the engine (`src/player/vehicles/train.js`): gas, brake, and one key that throws the points with the ring round them. No guns, nothing can be wrecked; a collision costs a few seconds.
- **Real rails** (`src/sim/rails.js`, pure): sixteen sets of points, two passing loops, six sidings, an outer ring and an old line over a viaduct. Every train takes the way the points give it, the enemies too. A plan of the line is in the corner (Settings → On the screen).
- **Put the train together:** back up gently to a coal wagon, a sand wagon and a sleeping car, in any order. Coal makes Zuzia faster, the sleeping car makes pursuers drowsy, sand halves the last braking distance.
- **Keep to the timetable:** three stations in order, while two mice on a handcar try to unhook the last wagon, unless you throw the points behind you and send them to the cheese.
- **The Late One**, a black express without a driver, runs round the outer ring from the first second. Three phases: he chases you into nothing but sidings and loses a plate in each; he comes at you head-on and has to be sent under the water cranes; then, without brakes, he has to be overtaken, coupled gently and stopped together before the gap in the viaduct. His three plates mend it.
- In the story it is a side place behind the brick restaurant. A song of its own (`src/audio/railwaySong.js`). `npm run test:toybox-railway`.

### Toybox raid: the fireflies finish Archimoth
- Once the third horn has brought him down, the fireflies fall upon him and his health runs out by itself, in about twelve seconds. He no longer attacks, and the player's weapons do nothing to him; there is no last shooting phase.

### Toybox story: the way into the aquarium
- The way from the bedroom to the aquarium is a hole in the floorboards with water shining up, not a mouse hole.
- Whoever leaves a place in the jet and goes on in something else sees it happen: the jet flies in, goes *poof*, and the submarine (tank, boat, helicopter) falls to where the chapter begins (`src/toybox/story/arrive.js`). A new press of fire skips it (a key held all along, as with the co-pilot, does not), reduced motion leaves it out.

### Toybox: The raid under the World Tree
- **A new place** (`?toybox=raid`) after the great defences of the raid games: nine short phases in three camps, up a valley to the World Tree. Two waves and a captain in each camp; the survivors march on with you, and what is behind them burns.
- **A valley more than six thousand units long:** each camp has a country of its own, as large as another whole place: autumn fields round the tin soldiers' fort, the monkeys' village on a table of rock in a gorge, the gnomes' grove between the roots of a tree fifteen hundred units high, in sight from the first second.
- **You ride a gryphon** (`src/toybox/crafts/gryphon.js`, on the mount's flying model): crossbow, storm hammers that break into lightning, barrels of fire, and a cry that makes whoever is near stand and shiver. Each sounds like what it is; there is no engine.
- **They come out of holes in the air.** Waves by three roads at once; no captain and no lord is to be seen before his hour: the sky darkens, a portal tears open, he steps out, and only then the fight begins.
- **Between two camps** a current of warm air carries you up the valley, over the marching column, with moths about you.
- **Begin at any of the three camps** (in the menu, beside Start, or `?from=drums`, `?from=grove`), with stars of its own for each.
- **The tin soldiers' fort:** teddies at the gates and a mender who sews them up again; clothes moths on the banner; Frostislav (fetch an ember) or Baron Nightcap (ring the bell), by lot.
- **The cymbal monkeys' camp:** yarn spiders wind the drummers in; patchwork giants burst into three, and the great drum throws them back; the Rocking Khan (his mark, the drum) or Cinderbelly (dampers, the open door), by lot.
- **The grove:** coals on the roots, dew from the spring; coat-hanger wyrms with fireflies in jars; Archimoth: three lanterns, folded wings, a climb up the tree that three horns have to stop, and the fireflies, who finish him.
- **A camp can fall,** and then only that phase begins again.
- **Fixed:** in a room longer than the islands bullets and missiles (theirs, too) vanished past the islands' edge.
- **Talking heads:** eight characters with faces and voices of their own announce every phase and tell one story. A place can now add faces (`addFace` in `src/ui/portraits.js`) and speak through the comms panel (`radioStory` in `src/ui/questHud.js`).
- **Music** of its own (`src/audio/raidSong.js`). All names, texts and melodies are original.
- `npm run test:toybox-raid`: the chain by hand, all five bosses, a phone, and whole missions by the scripted pilot.

### Toybox: Grandpa's field, a day without a gun
- **A new, quiet place** (`?toybox=field`, `src/toybox/rooms/field*.js`): a smallholding in late summer, with two fields, a muddy lane, storks that follow the plough, and an enormous Turnip in the vegetable patch, in sight from the start.
- **Three machines** (`src/player/vehicles/farm.js`, pure driving in `farmDrive.js`): Ciapek the tractor with a plough, the Bison combine, who has mended his ways since the barn, and a small loader. No weapons and no damage: a horn, one tool each, and a turbo. A knock only shoves them and clogs their wheels with mud for a moment.
- **Encounters are solved by the work itself:** a mole does not cross a furrow, so close him in and he moves out; boars lose their hiding place as the wheat is mown, and the horn turns the one who charges; Grandpa, a cow and a little car are towed out of the lane with feeling, because the rope slips if one only pulls.
- **The Turnip**, after the rhyme, has four phases: mow the weeds round her while she slaps with her leaves; cut her five roots with the plough; pull, and honk for everybody who was towed out to come and help; then chase her with the loader and tip her into the cart.
- A song of its own (`src/audio/fieldSong.js`), a slow kujawiak. `npm run test:toybox-field`.

### A clean screen
- **In flight the screen starts almost empty.** Radar, health, weapons, score and level, the Toybox's stars and clock, target distances and the turn gauge are off until switched on in Settings → On the screen (`src/ui/screenParts.js`). Key 0 shows everything and puts it away again.
- **What matters still shows by itself:** health after a hit and below half, a weapon while it reloads, the stars and the clock for the last 15 seconds before a star goes, the panel of an ace while there is one. The task, the way to it, the boss, the sights and the warnings always stay.

### Start menu: one screen
- **The three steps (map, mode, fly) are gone.** The tabs Islands and Toybox, everything that can be flown there, and Start share one screen. Choosing a Toybox place no longer loads its page; Start does, straight into the flight. The page opens on the tab and place used last.
- **A brief for every mission,** under the mouse, under the focus or after a tap: what it is, the goal, whom it is against, what you fly or drive (name and silhouette) and the best result. Texts in `src/toybox/briefs.js` and `src/ui/startFlow.js`, silhouettes in `src/ui/craftIcons.js`; English and Polish.
- A second click on the chosen entry flies it. The arrow keys and the D-pad go about the grid, Enter and the pad's confirm fly at once.
- **Fixed:** a Toybox mission begun from the menu had always the same tasks and boss where the address carried an islands seed; now they are drawn anew.

### Toybox: A story through all its places, "The Broken Lullaby"
- **A third way to fly the Toybox** (menu: Story; `?toybox=<place>&story`, `src/toybox/story/`): Grandpa's music box broke off in the middle of the lullaby, and no toy can sleep. Fourteen chapters look for its eleven pieces, from the bedroom to Christmas Eve; eleven side chapters bring a guest each to the supper.
- **Hidden ways from place to place.** After the boss the way out has to be found: it hums the unfinished lullaby, nearer and louder, with the teeth of the comb found so far. A riddle helps, sparks drift there after 40 seconds, and the pointer shows it after 90. The ways to the side chapters hum an octave higher and are never pointed at.
- **Tasks and bosses are chosen for the story** and get reasons that follow from the chapter before; 28 speakers with painted heads talk over the radio. The single missions are as they were.
- **A new last fight, the Dancer** (`rooms/christmasDancer.js`): mirrors, a whirl that is slowed by the rotor's wind, a key for her box and a lid to be held open. Every guest at the table makes it easier. She is also drawn in the single mission on Christmas Eve.
- Progress is kept in the browser (`vibepilot_toybox_story`). `npm run test:toybox-story`.

### The co-pilot: easy steering for one key
- **A co-pilot flies along** (key G, the start menu, Settings → Controls), for children and for people who rarely play. It finds the way, snaps to the next target and picks the weapon; holding SPACE is enough to finish any Toybox place. Single-player only, and off at first.
- **Two moods.** Normal is calm: the plane hangs still before its target, and at everything new time stops until a key is pressed. Arcade is quick: it circles its target, and time only slows down for a second.
- **The key to press is shown near the middle of the screen**, with what it does; corners close in on what is snapped to. On a phone the key is a button.
- **The tank's barrel and mortar ring snap to the target.** The arrow keys have them back at once, from where they were last steered to; let alone for five seconds they snap again. Any steering key takes the plane over in the same way.
- **Growing out of it:** after a flight with two stars the results offer to take over the next control: steering, then speed, then all of it.
- Hits hurt less (35 % in the calm mood, 60 % in the quick one), and the plane's own bullets are a little faster. Stars count as always.
- For authors of places: `src/player/copilot/mode.js` is the way in; what a stage needs to be told is in `src/toybox/hints/`. `npm run test:copilot` flies every place with SPACE alone.

### Toybox: The toy shop at night
- **A new place** (`?toybox=toyshop`, `src/toybox/rooms/toyshop*.js`): an old-fashioned shop with its window on a street in the snow, shelves full of toys and a model railway on a ledge under the ceiling.
- **Switch the shop on:** a spark runs through each of three neon signs, and the plane has to be at the other end before it. Each sign wakes a part of the shop, the last one the claw machine in the corner. Then the night express wants its two signals green.
- **Free the robots:** the cellophane is shot off three boxes, and the price guns kept off the robots on their way. One with four labels is sold, and is missing in the last fight.
- **Mister Grabski, the claw machine,** is there from the start and has four phases: his claw's three talons; the tokens the express shakes out of him when the signal is set; TILT, in which he hops behind a blind and the robots hold him open; and everybody behind the glass leaves by parachute.
- **A craft of its own:** a wind-up tin rocket (`src/toybox/crafts/tinRocket.js`) with a turning key and party crackers for missiles.
- Extra tasks: hula hoops, missing jigsaw pieces, a runaway toy car. Its own song: a clockwork lullaby, and a fairground galop for the boss.

### Toybox: The living-room aquarium
- **A new place for the submarine** (`rooms/aquarium.js`, `?toybox=aquarium`): a bright tank with a castle, a chest, a printed reef and a living room behind the glass, where a cat follows the submarine with its eyes.
- **Air for the filter:** the water starts as green soup. Three snails pinch the air hose; each that lets go sends a gulp of air on, and with the third the filter runs and the water clears.
- **The castle's gate**, one way of three is drawn: three pearls (one in the chest, whose lid only the air lifts), a hermit crab with the key, or big bubbles. Behind it waits Sir Swordtail.
- **The nets:** the sonar's ping calls Sir Swordtail, who saws them open; the fish swim with the submarine from then on.
- **Mr Pleco**, the caretaker, is on his pane from the start. The fish tickle him off it; without the lamp his coat of algae falls off; and the filter on MAX gets hold of him. He keeps the job.
- A song of its own (`src/audio/aquariumSong.js`), a waltz with bubbles and a caretaker's march.

### Toybox: The church tower
- **A new place for the jet: the loft of a Gothic church tower** (`src/toybox/rooms/belfry*.js`): a star vault on ribs in blue and gold, five stained-glass windows and a rose, their colours on the floorboards, and a tower clock that has stood still for a hundred years.
- **One thing leads to the next.** Open the shutters and scare the pigeons out (the bell scares them all at once); bring three gears back, each of which sets a deadly pendulum swinging; and the clock wakes who lives over it.
- **The cuckoo, Her Punctuality:** she sleeps in her open door from the start. She only comes out on the hour and the half, so the player shoots the minute hand on. Then she pulls a gear out and time stands still; at twelve her spring breaks and she flies free, until the bell makes her call. A pendulum can hit her too.
- Extra tasks: church mice, candles, dust to be blown off the windows. A song of its own for organ, choir and a ticking clock. The coloured light is painted, no lamp is added, and the lowest graphics level leaves the shafts out.
- `npm run test:toybox-belfry`.

### Toybox: The church fair, by helicopter
- **A new place** (`?toybox=fair`, `src/toybox/rooms/fair*.js`): a Polish village fair while everybody is still at mass. Striped stalls with their wares, a chair-o-plane, a fire engine, the church with its onion tower, and a big wheel with a devil's face, in sight from the start.
- **Stages:** catch runaway balloons, which pull the machine up, and tie them to the stall of their colour (or: tin ducks in the shooting gallery); drop three fuses into the turning roof of the merry-go-round, which goes faster with each; put out the candy-floss stall with the hose of the fire engine (or: wind candy floss on a stick).
- **Boss, the Devil's Wheel:** pull its golden gondolas off with the hook, brake it with the wind of the rotor on the side that comes up, pull its plug and let go when the lamp turns red. Clay roosters that got away earlier ride in the gondolas and shoot.
- A song of its own: an oberek for a village band, and a barrel organ turned too fast (`src/audio/fairSong.js`).
- **Helicopter:** a place can give the trigger another job (`heli.trigger`, here water) and points to aim at (`heli.marks`).
- **Fixed:** what was let go from the hook was caught again at once, on Christmas Eve and in the restaurant, too.
- `npm run test:toybox-fair`: a scripted pilot through both draws, and the rules of the wheel.

### Toybox: Barn at harvest, a second place for the wind-up tank
- **A farm in July** (`src/toybox/rooms/barn*.js`): a red American barn to drive through, a granary, a hen coop, a field of stubble with wheat round it, and a village behind. The Bison, a blue combine harvester, stands in the field from the start.
- **Out of the straw maze:** straw swallows every shell, but a round bale rolls. Shot or rammed hard enough, it breaks through a wall of square ones where the wall is thin. Scarecrows throw beets.
- **Bring the grain in:** the mortar opens three hatches in the granary's roof, the wagon fills, and old Ciapek the tractor pulls it through the barn. Bales lie in his way and crows eat the load; an empty wagon loses the stage, and only that stage starts again. What is left of the grain is the Bison's bait: the more there is, the longer he stands still for it.
- **Stop the Bison:** he hunts by the light of his four lamps; in the dark he goes by ear and eats all he drives over, until a rolling bale chokes him twice; then he turns on the spot and spits grain, with his engine open at the back.
- **One additional task a flight, by lot:** drive the hens into their coop, or play billiards with round bales.
- A song of its own (`src/audio/barnSong.js`): an oberek for a village band, and a heavy polka for the Bison. Polish texts in `src/lang/plBarn.js`.
- `npm run test:toybox-barn`: a scripted driver through both draws, and the rules above by hand.

### Toybox: The stream after the storm, by motor boat
- **The boat's own place, and the first water that runs** (`?toybox=stream`, `src/toybox/rooms/stream*.js`). The current carries the boat but never turns it, is slack behind stones and along the banks, and is always slower than the engine. Streaks, foam and drifting leaves show how it runs. `sea.flow` and `sea.shore` (`src/player/vehicles/boat.js`) are there for other places.
- **Frogs:** four of them ride along on deck and weigh down the lever of the stick gate; the pent-up water carries the boat through.
- **Ducklings:** five follow the boat in a row to their nest, past whirlpools that pull them away.
- **The Master Beaver** is in sight from the start, building. He mends the posts of his dam; when it bursts his lodge drifts off with the current; without its four kegs it has to be filled with water while he bails. Water in his face spoils a throw.
- Additional tasks: a canoe slalom, a ferry for snails, dragonflies in cobwebs. A song of its own for fiddle and harp.
- `npm run test:toybox-stream`: a scripted skipper, the current, and each link of the chain.

### Toybox: The siege of Whitebell, where the wicked have to win
- **A new place** (`?toybox=whitebell`): high fantasy seen from the other side. You are the Ashen Rider on a wyvern, over a white city on five terraces and the host that has come for it.
- **Each thing done is what the next one needs.** Beacons: the beat of the wings puts them out, while torch-bearers ride to light the next; one that burns too long calls a falcon rider to the last fight. By lot, wake four war drums (the ram is pulled a third faster) or burn four banners (the trebuchets tire). Then the ram: trebuchets, the chains of the drawbridge, five blows at the gate against knights and boiling pitch. It can be lost; only that stage begins again.
- **The First King**, a statue that stands over the city from the first second, in four phases: three lamps that feed him, three clasps of his shield, the bell tower he must be lured into striking twice, and his stone heart.
- **The Shriek** (flare key, a button of its own on a phone): whoever is near loses his nerve for four seconds. Any craft may have such a cry (`cry` in `src/player/craft.js`).
- **Music:** the city's hymn for horn, voice, harp and bells, with the host's march coming up from under it; the same hymn in minor for the king (`src/audio/whitebellSong.js`). All melodies, names and texts are original.
- `npm run test:toybox-whitebell`: the chain by hand, the king's phases, a phone, and whole missions by the scripted pilot.

### Toybox: The high fantasy maps get menus and a flight display of their own
- **A look that a place asks for** with `skin: 'ashen'` or `'grove'` (`src/toybox/skins/*`): framed panels, stone buttons and other letters for every menu, the mission strip, the boss's bar, the talking heads and the radar. Whitebell wears iron, thorns and withered leaves; the grove's living branches and moonstones are ready for the raid under the World Tree. No other place loads any of it.
- **The weapons as pictures** with their key and rounds; an empty one uncovers like a clock while it is reloaded. The mount's health stands beside them. On a phone the buttons keep their places and sizes and get the same pictures.
- Everything is drawn in code when the place opens, without image files. Letters: Almendra (its missing Polish ones made by `scripts/polish-fonts.py`) and Alegreya.
- `npm run test:toybox-skins`.

### Feedback from inside the game
- **Key U stops the game and asks what should change** (`src/feedback/`), also from the pause menu, the mission's results and a ✎ button on a phone. Place, stage, craft, position, the address that opens the same map again and a picture with the displays on it are added by themselves.
- **With the local server (`npm run serve`) a remark is saved** as a Markdown file and a JPEG in `feedback/`, which is not in git (`scripts/feedback.mjs`). Anywhere else, GitHub Pages included, it is copied for pasting into a chat, and the picture is shared or saved.
- `npm run test:feedback`: the window with real keys and touches, and what the server refuses.

### Phone: controls of their own for every craft
- **Each vehicle has a layout made for it** (`src/controls/touchLayouts.js`), in a colour of its own. The left thumb always does what W A S D do, the right one what the arrows do. Tank and boat: a drag anywhere on the right, or on the held gun, aims; let alone, the gun aims itself. Helicopter: a second stick climbs, sinks and banks. Submarine: a lever for the engine that stays where it is put, astern included (which a phone could not do before).
- **The left stick comes to the thumb:** it is wherever the thumb lands on the left side, and follows one that drags too far.
- **The plane:** the gun lies under the thumb and the rest round it. BRAKE is new. A thumb that holds the gun may slide on to BOOST or BRAKE, and the gun goes on firing.
- **Buttons have pictures, their rounds and a ring** that fills while they reload, so the ammunition panel is gone from phones, and the mission line moves up to the edge.
- The presets (Tilt, Pro wheels, Hybrid) are the plane's; a vehicle takes only their sensitivity, size and opacity.
- **Full screen on an iPhone:** Share → Add to Home Screen opens the game without the browser's bars (`manifest.json`, icons).
- `npm run serve:phone` serves the game to a phone in the same Wi-Fi and prints the address. `npm run test:touch`: real fingers on every craft.

### Music: every climate has its own
- **Sandbox:** a caravan in the Middle Eastern mode Hijaz, for oud, ney and goblet drum (`src/audio/desertSong.js`).
- **Water:** in the lake's submarine a calm song of bubbles (section `under`); once the boat is on the water the barcarole comes back. The deep has a night of its own: a sonar that listens, a slow sea and a music box far down.
- **Space** (fort, garden, planetarium): ambient, wide and a little sad, without drums until there is a fight. The garden plays the bottles' five notes.
- **Haunted gentry** (`src/audio/hauntedSongs.js`): a merry, slightly creepy waltz for the attic, with harpsichord, pipe organ, fiddle and choir for Count Brolly. In the same manner: Madame Lantern and Professor Glove, Professor Nova at the organ, and the Nutcracker.
- **Playground:** an old, holy forest: a lone voice, choir and harp in flight, horns and war drums against the boss (`src/audio/ancientSongs.js`).
- **Tree house:** a wood at dusk, for reed flute, harp and a far voice. **Restaurant:** a golden, elegant court (the Barista keeps his tango). **General Nut:** a frozen throne, with a low choir and a mourning horn. **The Driller:** a dark temple, with hand drums, low voices and a wail.
- A boss can have a song to himself (`boss_<kind>` in a place's song). New instruments: oud, ney, goblet drum, riq, harpsichord, pipe organ, violin, theremin, glass, sonar and more, all computed (`src/audio/synth.js`). All melodies are original.
- In the lake's submarine bubbles are heard instead of birds.

### Toybox: More room in the brick restaurant
- **The hall is a third wider, almost half as long again, and higher:** 1920 by 2000 units, 780 high (was 1440 by 1360, 660).
- **The barman can stand behind his counter:** the walk is 210 units wide (was 30), and open at its west end.
- **Furniture people fit on:** round tables 300 across (was 190), chair seats 112 (was 62), booth benches 330 by 120 (was 230 by 62) at a table of 290 by 170. A third round table and two bar stools are new.
- **Lamps:** wide copper domes on long wires, each at its own height, bright inside, with a pool of warm light below; two more over the counter.
- **Windows:** tall arches set deep in the brick, thin black steel with a fan of panes on top, pale daylight that falls over the boards, plants on the sills. The room is dimmer and less orange for it.
- Routes, pace of ants and Barista, reach of the turrets, star targets and time limits (ten minutes for the first star lost) follow the longer ways.

### Toybox: The sandbox gets a tank, a siege and a wall that falls
- **The convoy is stopped by tank now.** The trucks carry seashells; they lie about where a truck was stopped, and the tank picks them up.
- **Hold the castle** (new): tin soldiers come over the frame on two planks and out of the drain pipe, and haul down the flag in the yard. Seashells buy turrets on five spots: a juice carton that spits cherry stones, a watering can that slows, a catapult out of a spade. A drummer makes those near him march faster, a grenadier pulls like three. The flag goes up again when nobody pulls; all the way down, this stage is lost and begins again.
- **Then the west wall falls**, to the digger or to the mole's tunnel, and the boss is fought by plane before the hole in it. The turrets stay and help a little.
- An additional task, where one is drawn, now comes first, so the plane is left and entered once. The sandbox has a time limit of its own (six minutes for the first star lost).
- The turret shop is out of the restaurant and shared (`src/toybox/turretShop.js`); the restaurant plays as before.
- `npm run test:toybox-sandbox`: a scripted driver and pilot from the convoy to either boss, and the rules of shells, turrets, flag, losing and wall.

### Toybox: the bosses are there from the start, and things stand where they should
- **Eleven bosses no longer come out of nothing** (`src/toybox/waiting.js`): the boss that was drawn stands in the place from the first second, solid as furniture. The jack-in-the-box and the monkey sit in their corner, the vacuum is in its dock, the digger is parked at the edge of the sand, the drone lies by the bed, the Mixer stands on the tiled stove, the Toaster on the dresser, the Driller on the bench, the Stapler lies on the classroom floor, the Crusher is parked under the sofa, the Nutcracker waits at the end of the town. Those who fight elsewhere go there in a second when their stage begins.
- **The dragon kite is drawn only after the wasps:** it is their wind that lifts it. After the ants' picnic it made no sense.
- **Placement:** the Christmas chandelier hangs from the ceiling, the playground bench has something to hold its back, the tree house's crates have corner posts, the workshop's light switch is clear of the window sill. Things of the additional tasks that hung in the air or stood inside other things now stand on something you can see (bedroom desk, bathroom basin, attic, workshop bench and barrel, classroom, fort, garden, planetarium); a few solids were lowered to what is drawn.
- A hidden toy of the kitchen moved from the tiled stove to the top of the dresser.
- `tests/toybox.mjs`: a waiting boss stands on something, in nothing, and in nobody's way.

### Toybox: The brick restaurant, by helicopter, tank and jet
- **A place in three vehicles** (`?toybox=cafe`, `src/toybox/rooms/cafe*.js`), from handwritten notes: an English restaurant of orange brick, whose espresso machine is up to something. Its time limits are longer than those of the other places (nine minutes for the first star lost).
- **Coffee** (helicopter): three trays from the counter to the guests, on the hook, past the steam of the machine.
- **Sugar monsters** (tank): built of sixteen cubes each, they run for the bowls of coffee. Those that jump in come out in a rage, and dissolve after a while. Those shot fall to pieces, and their cubes hop off and build a castle, a sixth of it each.
- **Ants** (tank): they want the castle. Sugar buys turrets, by driving onto a price tag: a coffee grinder (machine gun), a shaker (freezes), a moka pot (bombs), and a second level for each.
- **The Barista:** the ants' scientists have rebuilt the espresso machine, and it walks to the castle. On two legs (knee valves), on six (three scientists under glass; each that is cracked throws him back), then an android that flies, for which the player changes into the jet.
- **It can be lost, for the first time in the Toybox:** when the ants carry the castle off, or the Barista gets to it. The stage begins again (the boss at his current phase), for six points. Other places are as before.
- Rooms can now change the vehicle within a stage (`ride`), lose one (`lose`) and set their own time limits (`caps`).
- `npm run test:toybox-cafe`: scripted players through all four stages, and the rules of castle, shop and losing.

### Vehicles: the arrows are a hand of their own, and the mouse stays in the window
- **A D turn the machine, the arrows do the other turn:** in the tank ← → turn the turret and ↑ ↓ send the mortar's ring farther and nearer, in the boat they aim the water cannon, in the helicopter ← → tilt the rotor: it banks and slides sideways, and at speed it flies a curve. The mouse no longer changes what the helicopter's keys do.
- **The turret stays where it is put** and rides on the hull, the view with it. It aims by itself on a phone, and again after four seconds of driving on without a hand on it.
- **The game holds the mouse from the first key or click** (single-player, the plane too), not only after a shot, so it no longer leaves a browser window. Esc lets it go and pauses. Online it stays free, for there are buttons to click in flight.
- `npm run test:vehicle-controls`: real keys and a real mouse in the tank, the helicopter, the boat and the plane.

### Toybox: The road rug, by tank
- **After Marcin's first drive**: arrows over the three holds of the gate and a chalk line round the corner; the sight shows where a shell comes off a wall, and is red where it will hurt, grey where it rings off; the mortar stands on the turret; skittles fall over and stay (`rugPins.js`); a higher, longer spring; the Nutcracker turns to every bang, which bares his key; sounds of their own for all the tank does (`_playTank`).
- **A place driven through, not flown** (`?toybox=rug`, `src/toybox/rooms/rug*.js`): a children's room seen from the floor, in a wind-up tank (`src/player/vehicles/tank*.js`). A wall of books divides a polished floor, on which tracks slide, from a rug with streets and a town of building blocks.
- **Simple controls, more to learn:** W S drive, A D turn, the arrows or the mouse turn the turret. Shells bounce off a wall once and hit half as hard again after it; dots show the way, red when it hits. The mortar goes over walls into a ring on the floor, mines lie behind, and the spring leaps gaps and rams.
- **Stages:** two rows of dominoes and a clothes peg hold the atlas that closes the town (a bullseye, another round a corner, a peg behind the book). Then one of two extras: bowling, or hoops over ruler ramps. Then the town, where a music box winds up every tank that is stopped, or three flags to raise and hold.
- **One of two bosses:** the Crusher, a remote-controlled monster truck (lure him into a wall, drive over the red key of his remote control, mortar into his belly), or the Nutcracker (the key in his back, walnuts and the mortar, his leaps).
- A march of its own on a toy piano; the music box plays "Wlazł kotek na płotek", an old Polish nursery tune.
- `npm run test:toybox-tank`: how it drives, and a scripted driver through both ways.

### Toybox: two places in the water
- **The lake jetty** (`src/toybox/rooms/lake.js`, `?toybox=lake`), in three stages with three vehicles: a wind-up submarine finds what the toy seaplane has lost (propeller, wind-up key, float), a motor boat tows it on its raft past the buoys while a paper fleet attacks, and then the seaplane itself takes on the Wobbler, a fishing lure that got away. Additional tasks: ducklings to find, tins on the islands.
- **The deep** (`rooms/deep.js`, `?toybox=deep`), by submarine in the dark: a head lamp, a sonar that shows for a moment what is out there, three lost toys to bring home, each of which lights a lamp; a sunken swan boat whose searchlight is set turning again. Additional missions: shy fish, a grumpy clam, bottle post. The boss is drawn: Madame Lantern, who cannot stand light, or Professor Glove, who cannot stand the sonar.
- Music, ambience and Polish texts of their own.

### Toybox: Christmas Eve, by helicopter
- **A fourteenth place** (`?toybox=christmas`, `src/toybox/rooms/christmas*.js`): a living room before supper, and a toy rescue helicopter (`src/player/vehicles/heli.js`). It hangs still by itself, leans into a turn of speed and drifts out of it, bounces off the furniture for some health, lands on its skids, and its chin gun finds its own target. W S A D fly and turn, the arrows climb, sink and go sideways, E lets go of the load; with the mouse A D go sideways. On a phone UP and DOWN are held.
- **Missions for a helicopter, drawn anew for each flight:** winch gingerbread people off the furniture, two at a time, and land them on the table, or carry three parcels on the hook; fight the burning Advent wreath with a bucket out of the carp's tub (low down the rotor fans the flames), or blow six candles out with the rotor. Then the star goes on the tree: it lights up, and somebody wakes.
- **One of two bosses, asleep in the room from the start.** General Nut: shoot off his sabre arm, hang a golden walnut in his mouth while it is open, shoot into the jammed jaw from the front. The cat, who is not to be hurt: tire him with a ball of wool on the hook, two buckets of water while he is at the fish, and lead him to his basket.
- A carol and a mazurka of its own, all in Polish too. The phone's DOWN button takes the place of the flares.

### Something else than a plane
- **A place can put the player into a vehicle** (`src/player/vehicle.js`, `drive.js`, `vehicles/`): it moves by its own rules, bumps into walls instead of crashing, and brings its own camera, sight, weapons, ammunition display, key list (also on phones and gamepads) and motor. `vehicle: 'boat'` in a Toybox map, or in one of its stages, is all a place has to say; a stage may name `starts` of its own. The first two are a wind-up submarine and a tin motor boat.

### Toybox: something else each time
- **Every place has a pool of tasks, and a flight draws from it** (`src/toybox/draw.js`, `pools.js`): the stages that carry the story stay, one of three additional tasks joins them, and what was flown last time is drawn less often. 36 tasks of ten new kinds (`tasks.js`): stacked tins that topple, a wind-up toy to run down, bombs into buckets, a cake to guard, trick candles, lanterns, falling things to catch, hide and seek by warmer and colder, tidying up, watering.
- **On the playground the stages themselves have alternatives:** a runaway pup, a picnic to defend. In the attic bedroom the castle gate may want finishing.
- **Six other bosses may come instead** (`rivals.js`, `rooms/kitchenToaster.js`, `rooms/classroomStapler.js`), each in three or four phases: the Cymbal monkey (attic bedroom), the Mole (sandbox), the Dragon kite (playground), the Racing drone (gamer's bedroom), the Toaster (kitchen), the Stapler (classroom; the race decides how many strips of staples it has).
- **Stars go by what was drawn:** the points always make 100, and the soft and hard time limits grow by the target of the additional task.
- `?draw=classic` flies a place as it was, `?draw=mole,buckets` asks for these; with `?seed=` nothing is drawn. `npm run test:toybox-pool` flies every task and boss that can be drawn.

### Toybox: the garden hose
- **The digger behind its sand now takes some flying** (`src/toybox/hose.js`). Fly through the ring at the garden tap to take the hose; it stretches behind the plane, sags, lies on the ground and catches on the castle. Water rains from its nozzle.
- **Keep the water on the sand for about 6½ seconds in all:** a ring round the digger fills up, the heap gets dark, sinks and runs off. Left dry, it is slowly dug up again. Too high up, the water never reaches the ground, and the digger goes on flinging earth.
- **A crash drops the hose:** it is wound back to the tap, and what was washed away stays so. The boss's target time is 125 s instead of 115 s.

### Toybox: a craft of their own for the space maps
- **The jet stays at home** on the three space maps. The blanket fort has a shuttle of cardboard boxes and parcel tape, flown by a bear with a colander on his head, that fires corks and felt pens. The garden has the Firefly, a glow-in-the-dark toy starfighter with a lamp in its tail and wing cases that open when the power is on. The planetarium has the plastic shuttle from the gift shop, whose hold opens for a bomb, with an astronaut in it who waves.
- **They move:** flaps, rudders, engine bells, feelers and thrusters follow the controls; the missiles under the wings go when they are fired. Each has its own shots, gun sound and engine sound.
- **They fly like the jet** and are hit like it: the look is new, the numbers are not.
- **For other places** (`src/player/craft.js`): a room's `craft()` returns what the player flies there.

### Toybox: The planetarium
- **A thirteenth place** (`?toybox=planetarium`, `src/toybox/rooms/planetarium*.js`): a round hall on a school trip, a painted sky that turns, an orrery on brass arms. Light the Sun, wind up the planets from the inside out; the last arm is empty, because somebody has thrown Pluto into the waste-paper basket.
- **Meteors in three phases:** plaster ones break in two, and in two again; iron ones do not break, but shots push them, into the wall; a comet on a long ellipse, whose ice is off only near the Sun. A planet that is hit falls to the floor.
- **Boss: Professor Nova,** the old star projector. Four phases: the Great Bear he projects, star by star (she throws the planets that were knocked down); a black hole that draws the plane in, until the house lights are on; his open shutter behind turning beams of light; his head, which jumps off and hops round the hall.

### Toybox: Garden under the stars
- **A twelfth place** (`?toybox=garden`, `src/toybox/rooms/garden*.js`): a summer night, the toy farm left out on the picnic blanket. A star plays a tune, and the five bottles on the clothes line play it back, by shots or by flying into them. Somebody understands.
- **They come for the cows,** in three phases: teacups on their saucers lift one each with a beam, and drop it when shot; then teacups under glass covers, which only the garden sprinkler takes off; then a teapot whose burner is its one soft spot.
- **Boss: the Mother Saucer.** Four phases: the lamps on her rim (one more for each cow carried off); her beam swallows what is under it, so she is led over two concrete gnomes; choked, she comes down in the paddling pool; her pilot flees in a jam jar. The cows come home by parachute.
- After a crash the plane comes back at a start that is not beside the boss.

### Toybox: The blanket fort
- **An eleventh place** (`?toybox=fort`, `src/toybox/rooms/fort*.js`): a living room on a Friday evening, and a cardboard rocket to launch. Its three stages are each had in another way: from under the blanket, off a balloon, off the head of the sleeping cat. She is awake from then on, watches the plane and bats at it.
- **The television counts down,** and lets out the Martians of tonight's film. While one tugs at the rocket the count runs back. At six the picture goes until the aerial is turned, at three the fuse has to be lit by hand.
- **Boss: Titan 3000,** in a box the rocket knocks off the bookcase. Four phases: he opens his chest to shoot and can only be hurt then; the television steers him and his fists fly until his aerial is off; blind, he stops under the lamp the rocket hangs in; torn open, he spins and throws cogs.

### Polish, and a language switch
- **The whole game speaks Polish:** menus, HUD, Settings, the Toybox missions, the Islands' story with its radio, the bosses and multiplayer. About 2000 texts (`src/lang/`).
- **Settings → Language** (at the top of the dialog) switches between Polski and English at once, without a reload. Until the player chooses, the browser's language decides.
- **How it works** (`src/core/i18n.js`): the English text is the key, so the code still reads in English; `tr()` translates where a text is shown. A text without a translation appears in English. `npm run test:sim` lists missing ones (`tests/i18n.mjs`).
- **Polish letters** for both game fonts, which lacked them: 16 glyphs each in `assets/fonts/`, built by `scripts/polish-fonts.py`.
- In a multiplayer room each player reads the notices in their own language.
### Toybox: what is opened starts shut, and what is shut starts open
- **Kitchen:** the window's leaves were hung the wrong way round, so it stood open from the start. It is shut now, its panes misted over; the latch lets both leaves swing into the room, the steam goes out and the glass clears. The curtain and the herbs are out of their way.
- **Tree house:** the hatch has one lid. It leans open on its hinges and swings shut when the ladder is up (before, a second one appeared out of nowhere), and the ladder is pulled up clear of it.
- **The menu on a laptop screen:** the places' cards are smaller, seven in a row, so that the title and the switch to the islands stay in view.

### Toybox: the attic's skylight and Count Brolly's ways
- **The skylight is a real window:** an opening in the roof with a frame, and rain, clouds and lightning behind the glass from the first moment. Its latch turns, the leaf swings out over the roof, and the morning comes in through the open hole. Before, the leaf swung through the boards and was gone.
- **Count Brolly finds his way:** he flies along free ways over the furniture and under the beams (`rooms/atticNav.js`) instead of straight at his goal, turns away from the plane towards open space, and leaves a spot where he hangs for more than a second.

### Arcade flight, and the keys on the screen
- **A second, quicker flight model** (`src/player/arcade.js`, numbers in `src/player/flightMode.js`), for single-player. The Toybox starts in arcade, the islands in classic. **Y** or Settings → Controls switches it in either place, at any moment, and each place remembers its own choice. Multiplayer always flies classic.
- **It stays where you put it.** In the classic model, with mouse steering on, the plane levels itself between two taps of a key. Here taps add up, and a banked plane turns the way it leans.
- **Speed:** it cruises by itself; throttle up is a boost while held, throttle down a brake that tightens the turns.
- **Mouse:** it moves an aim point that stands still in the world, and the plane flies to it. The first shot captures the pointer; Esc gives it back and pauses.
- **Grazing a wall** costs 8 HP and glances the plane off. Head-on is still a crash.
- **Stars are as hard in both.** Target times are written for classic flight; seconds flown in arcade count for more (`ARCADE_PACE`, 0.6, measured with the scripted pilot, not with people). The results show the target that applied.
- **The key list:** **L**, or Settings → Show the keys, keeps a panel with every key and what it does on the screen until it is switched off. It follows the player's own keys, the place and the flight model. The short hint of the first flight names boost and brake in arcade.
- **`npm run serve`** takes the next free port when 8000 is taken, and says so, instead of leaving the browser with an older copy of the game.

### Toybox: The classroom
- **A tenth place** (`?toybox=classroom`, `src/toybox/rooms/classroom*.js`), and the first with two stages: a race, and what it leads to. The school bell starts two laps through hoops of pencils, rulers and beads.
- **Books change the second lap.** Shot down, the pile between the desks opens a short cut. The pile by the cabinet, left standing, falls on the last hoop and makes a detour under the ceiling.
- **Boss: the Globe.** The faster the race, the fewer plates has its crust (four, six or eight). Under it the mantle turns by jerks and can only be hurt through its one slot; then it gapes, and the plane has to fly into the core.

### Toybox: a menu for ten places
- The places' cards wrap into rows (on a phone on its side: one row to swipe, starting at the chosen place). With ten of them the outer ones had run off the screen, out of reach.

### Toybox: The tree house
- **A ninth place** (`?toybox=treehouse`, `src/toybox/rooms/treehouse*.js`), a house to defend. Ants come up through the hatch: three turns of the winch's crank pull the rope ladder up and the lid falls shut. Ants that reach the winch gnaw at the rope, and the ladder runs back by a turn.
- **You ring the enemy in.** Each ring of the bell slides one shutter open for good: hornets from the west, paper planes from the garden (they can be flown into), both from the east.
- **Boss: the Magpie.** She holds a treasure at a time and drops it when she is hurt; carried back to the shelf it fights for you. The torch follows her and dazzles her, the slingshot shoots acorns at her. A treasure left lying is stolen again, and heals her.

### Toybox: Grandma's kitchen
- **An eighth place** (`?toybox=kitchen`, `src/toybox/rooms/kitchen*.js`), played against heat. It begins blind in thick steam: the kettle's knob, the window's latch and the hood's cord each take a third of it away. The hood then stays on, and pulls the plane up when it flies over the stove.
- **Four pots** come to the boil one after the other; the lids jump the higher the nearer they are. Shoot the knob in time and one pieróg jumps out. Too late, and three do, and that part of the stove lies under scalding soup to the end of the mission. Every burner turned off makes the others boil faster.
- **The Mixer**: shoot its three tools off its nose, pull its plug out of the socket, and on its reserve it has to open its head to cool, which bares the motor.

### Toybox: Grandpa's workshop
- **A seventh place** (`?toybox=workshop`, `src/toybox/rooms/workshop*.js`), where one machine starts the next. Shoot the big switch: the lamps come on and the crane's battery charges, unless the śrubodrons at its leads are left alone.
- **The train** then takes the battery round the table. Its three points are set wrong: shoot each signal in time, or it runs into the siding of the saw, the paint tins or the vice and has to back out. Śrubodrons that gather round it slow it down.
- **The Driller**, a cordless drill on rails. His shell is steel: shoot the battery at his foot and he stops on the line; call the crane (it works now, with the battery you brought), and its magnet lifts him off his truck by the bit; the motor under his lost cap takes every hit.
- Nothing is a dead end: a mistake costs time, not the mission. Target times and hit points come from the scripted pilot, not from people.

### Toybox: the Stormy attic
- **A sixth place** (`?toybox=attic`, `src/toybox/rooms/attic*.js`), played with light. A storm blew the fuse: by lightning and by the plane's torch, fetch the spare one and carry it to the fuse box. The power brings back the pull cords.
- **Three lamps** to light by flying through their cords. Each keeps its corner lit and draws moths that smother it; shoot them, or fly into them.
- **Count Brolly**, a bat made of an umbrella, can only be hurt in light. Lure him to a lamp and pull its cord (the lamp bursts afterwards; one lit in vain goes out and can be used again); shoot the cloth off the mirror ball, whose wandering spots stun him; open the skylight, and the morning burns the silk off his ribs.
- **Painted light** (`atticLight.js`): lamps, torch, mirror ball, lightning and sun are sums in the materials' shader, not three.js lights, so nothing is recompiled when one goes on. The lightning is a single soft flash, weaker with reduced motion.
- **Floor plan:** a solid with `plan: false` (the roof) is left out of the minimap.

### Toybox: the Bathroom
- **A fifth place** (`?toybox=bathroom`, `src/toybox/rooms/bathroom*.js`) where every task leaves something behind for the next one. The tin fleet lies keel up in an empty bath; shoot the wheels of **both taps** and the bath fills, the boats right themselves and foam covers them.
- **The fleet:** foam swallows shots. The **shower lever** on the wall washes it off for a while, and the falling water pushes the plane down; a missile or a bomb blows it away too.
- **Admiral Quack**, a rubber duck in three phases: shoot off her deck guns (rubber throws bullets back), pull the **bath plug** so that the water drains and she tips over, then finish the valve in her belly.
- **Falling in the water** costs a crash like the floor does, until the bath is drained. Three hidden toys.
- **Tests:** `npm run test:toybox-rooms`; the map is also checked in `tests/toybox.mjs`. Target times come from a scripted pilot, not from people.

### Toybox: you can see what shoots at you
- **Tin soldiers aim.** They stand with the rifle lowered, bring it to the cheek when they see the plane, follow it along the barrel and fire only once it is in their sights, with a recoil and a puff of smoke.
- **The Jack-in-the-Box juggles.** He has gloves on springs, swings them back before he throws, and what flies is his coloured balls; shut in, he lifts the lid and flicks two out.
- **The toy digger digs.** It reaches out, fills its bucket and flings the earth as clods; with its engine gone it whirls round with a full bucket. Clods leave the bucket one after the other there, instead of all at once.
- **Wasps sting.** A wasp, a hornet or the queen draws back, whips her tail under her at the plane, and a barb leaves the tip of the sting. The time between shots is the same.
- **What drives rolls:** the digger's track links run round their wheels, and the wind-up trucks' wheels turn. The trucks' pea-shooters turn to the plane.
- Damage and hit shapes are unchanged. The tanks on the islands stand still, so their tracks do too.
### New sound and a soundtrack
- **A soundtrack that follows the flight** (`src/audio/`): calm flight in two layers, a fight, a boss (louder once it is angry), victory and defeat, and the start menu. It changes on the bar line. Eleven original songs: the islands' own and one for each Toybox place, the kitchen, the tree house and the classroom included. Songs are data (`songs.js`); a new place without a song borrows the child's room's.
- **No audio files:** some fifty instruments and sound beds are computed in code (`synth.js`), in a worker, when a song needs them.
- **A new jet:** turbine, core, afterburner and wind, mixed by speed, throttle and turn. Each place has a sound of its own: surf, crickets at night, birds, a clock, a dripping tap, rain on the attic's roof, a computer.
- **New effects:** hits, kills, pickups in tune with the music, enemy guns heard from their side, fly-bys and near misses, a ground warning, a heartbeat when badly hurt, fanfares, siren and roar, menu clicks, garbled radio voices (hook `talk`).
- **Settings → Sound:** separate volumes for music and for effects. The music steps back for explosions and goes quiet behind the pause menu; everything sleeps while the page is hidden. A limiter keeps loud moments from distorting.

### Every model rebuilt, each enemy its own character
- **All units, bosses, bases and toys have detailed looks**, at the level of the new player jet: smooth skins, bevelled plates, camouflage, scales, slime, rock, feathers, tin and painted wood. The kit is `core/skins.js`; the models are in `entities/looks/` and `toybox/looks.js`.
- **The fight is unchanged:** what a unit collides with is still its old plain model (the hull), which is not drawn. Exceptions: the kraken's arms are turned half a step so two pairs face forward, TITAN-9 has a reactor on its back, and rivets and stripes on bosses no longer count as hit shapes.
- **Cost:** a look is one geometry with one shared material, so draw calls stay about the same (105 instead of 100 in the chase view). Triangles roughly double close up; far away (`core/batches.js`, by graphics level) units are drawn as their plain model in matching colours.
- **Bosses return `parts`**: nodes that can be hidden one by one, with a stump, wound or socket underneath, for fights in phases.
- The wasp queen's swarm has a wasp of its own with few triangles (`swarmWasp`).

### A new fighter
- **The player's plane is a twin-tail, swing-wing carrier jet** (`entities/fighterModel.js`, on smooth skins from `core/loft.js`): two crew under glass, intakes, jet pipes, missiles on the gloves, panel lines, markings and a sky reflection, about 16,000 triangles in 6 draw calls (was 370 in 4). Other pilots and the Hangar show the same model; paints, decals and team bands fit it.
- **It moves** (`player/surfaces.js`): the wings sweep back with speed and spread in slow flight and hard turns, the tailplanes tilt with pitch and roll, both engines have a flame. Other players' planes keep their wings spread.
- **The fight is unchanged:** the collision boxes are the old ones, held apart from the look (`entities/models.js`, hull). Missiles now leave from the glove pylons, 2 units off the centre line instead of 6. Seeded maps are the same.

### The Bedroom, rebuilt
- **A fourth Toybox mission, the Gamer's bedroom** (`?toybox=gamer`): three game cartridges to carry to the console; eight pixel invaders that march in step, faster the fewer are left; a robot vacuum shielded by the three batteries on its back.
- **It replaces the solo Bedroom**, which had no goal: the Bedroom map and its Free flight are gone from the start menu.
- **Capture the flag is no longer played there.** It stays on the islands: the always-open room, new rooms and the rotation all use them, and the Map field is gone from the room dialogs. An old link that asks for the Bedroom gets the islands. The protocol version is unchanged; a running server has to be updated for its lobby to move.
- **A real look for the room** (`world/bedroom/look.js`, in place of the grey blocks): a gamer's room at night with a lit PC, LED strips, posters, an arcade carpet and a window on the town. `world/roomKit.js` holds the drawing helpers it shares with the Toybox.
- **Furniture modelled anew** (`world/bedroom/furniture.js`), all to one scale: a racing chair with padded cushions, armrests on brackets and twin-wheel castors; a desk with a monitor on its stand, a keyboard with real key sizes, a desk lamp, headphones, a mug, notebooks and biscuits; an unmade bed with a heaped duvet, creased sheet, two pillows and a throw. The mission's solids follow the new shapes.
- **The ceiling fan reads as a fan:** pitched wooden blades on a motor. It always turned, but once in 9 seconds above a chandelier of thick beams that stood still. It now turns once in 3.6 seconds, with a lamp in the chandelier's place.

### Toybox: short missions in childhood places
- **A new map kind in the start menu** (`src/toybox/`, page `?toybox=<place>`): the **Attic bedroom**, the **Farm sandbox** and the **Village playground**, each with one mission of a few minutes for a fly-sized plane.
- **Two to four stages a place, different in each** (`toybox/stages.js`), some 3½ minutes together, one opening the next. Attic: follow the marbles, knock out the tin soldiers, Jack-in-the-Box. Sandbox: a longer convoy with an armoured truck, then the digger it was to refuel. Playground: a race through hoops lets balloons with jam jars go; pop them, and the spilt jam brings the wasps, then their queen. Gamer's bedroom: carry three cartridges to the console, one at a time; the game starts and the invaders come out of the screen; the noise wakes the robot vacuum. Three hidden toys a place are worth a few extra points.
- **Bosses in four phases** (`toybox/phases.js`), one of them something to fly to or switch on (`toybox/triggers.js`), with a consequence to see. Jack: three padlocks, his head while the lid is up, then he shuts himself in and his crank flies off: bring it back, wind him up, and the lid is gone. Digger: both tracks; it digs itself in, and the garden tap washes the sand away; the engine at its back; the bare machine. Queen: four guards; herself; a swarm covers her until the wind of the merry-go-round takes it; dazed. Vacuum: three batteries; its core; it charges at its dock until the socket is switched off; stalled.
- **One to three stars** (`toybox/score.js`): each stage pays in full up to its target time and less after it, down to 30 %; a crash costs 4 points, a hidden toy adds 4. 60 points are two stars, 85 are three. Past 5:00 at most two stars, past 7:00 one: a mission never fails. Best results are kept in the browser (`vibepilot_toybox`). The bar on the HUD shows how long the stars in reach stay in reach ("★★★ for 0:44") and is empty in the moment one goes out; it used to show the stage's target time, which costs nothing by itself.
- **Leaner than the main game:** no levels, no difficulty, no flares or napalm.
- **Core seams for it:** air units with their own `think` and `resist`, the `step` hook, `RULES.levels`, `enterRoom` with its own scenery, sky and shadows, and an edge turn for open-air places.
- **Tests:** `tests/toybox.mjs` (maps and scoring, in `npm run test:sim`), `npm run test:toybox-browser` (a scripted pilot flies every mission).
### New sound and a soundtrack
- **A soundtrack that follows the flight** (`src/audio/`): calm flight in two layers, a fight, a boss (louder once it is angry), victory and defeat, and the start menu. It changes on the bar line. Eight original songs: the islands' own and one for each Toybox place (child's room, sandbox, playground, gamer's room, bathroom, attic, workshop). Songs are data (`songs.js`); a new place without a song borrows the child's room's.
- **No audio files:** some fifty instruments and sound beds are computed in code (`synth.js`), in a worker, when a song needs them.
- **A new jet:** turbine, core, afterburner and wind, mixed by speed, throttle and turn. Each place has a sound of its own: surf, crickets at night, birds, a clock, a dripping tap, rain on the attic's roof, a computer.
- **New effects:** hits, kills, pickups in tune with the music, enemy guns heard from their side, fly-bys and near misses, a ground warning, a heartbeat when badly hurt, fanfares, siren and roar, menu clicks, garbled radio voices (hook `talk`).
- **Settings → Sound:** separate volumes for music and for effects. The music steps back for explosions and goes quiet behind the pause menu; everything sleeps while the page is hidden. A limiter keeps loud moments from distorting.

### A new fighter
- **The player's plane is a twin-tail, swing-wing carrier jet** (`entities/fighterModel.js`, on smooth skins from `core/loft.js`): two crew under glass, intakes, jet pipes, missiles on the gloves, panel lines, markings and a sky reflection, about 16,000 triangles in 6 draw calls (was 370 in 4). Other pilots and the Hangar show the same model; paints, decals and team bands fit it.
- **It moves** (`player/surfaces.js`): the wings sweep back with speed and spread in slow flight and hard turns, the tailplanes tilt with pitch and roll, both engines have a flame. Other players' planes keep their wings spread.
- **The fight is unchanged:** the collision boxes are the old ones, held apart from the look (`entities/models.js`, hull). Missiles now leave from the glove pylons, 2 units off the centre line instead of 6. Seeded maps are the same.

### Refresh: graphics, resource use, flight
- **Far fewer draw calls** (`core/batches.js`): repeated parts of ground units, aircraft, collectibles and fences are drawn as instances, and fixed parts (obstacle stacks, fence sections) are merged. Same objects, same hit shapes.
- **Graphics levels** (`core/quality.js`): Low, Medium, High and Auto in Settings → Display, with a resolution that gives way when the frame rate stays low. **Frame limit** Off / 60 / 30. Menus and pause draw at most 30 frames a second.
- **World:** shader water with surf along the shores, terrain detail, sun shadows, forests (scenery only: nothing collides with a tree), lit clouds.
- **Effects** (`effects/particles.js`): fire, smoke, sparks and shock rings in one draw call instead of a mesh per puff; camera shake (off with reduced motion); engine flame, wing vapour in tight turns, smoke from a badly damaged plane; ribbon trails.
- **Flight:** a high-G turn (brake while turning), and an autopilot that turns you back at the map's edge instead of ending the run.
- **Elite interceptors** from the second wave on: tougher, faster, weaving, worth more. **Radio chatter** from Command and the aces in single player.
- **HUD:** lighter panels, readable unit labels, no doubled degree sign. The controls and debug panels are off by default (Settings → Display).
- **Fixed: fences and gates in random places.** Hover and strike wings are bases too, and each one got a fence, a gate and watchtowers on the ground below it. Now only bases with something on the ground have a compound (`entities/compoundPlan.js`): the wire keeps out of water, cliffs, buildings, tanks and neighbouring compounds, meets the gate's pillars, and follows slopes; the gate stands on level ground.
- **Fixed:** a leaning fence section swung about the centre of the world instead of its own foot.
- **New islands in single-player** (`world/landscape.js`, `docs/LANDSCAPE.md`): simulated rivers wear the land down into valleys, ridges and gullies; streams, sea cliffs, smooth beaches, a per-pixel ground shader and woods that follow the land. Bases stay where a seed had them. Multiplayer keeps the old islands; `?terrain=old` brings them back in single-player.
- **Seeds are unchanged:** visual-only objects are made with `offSeed` (`core/offSeed.js`), so a `?seed=` still gives the same map at every graphics level.

### Boss fights in phases
- **Break it first, then hurt it** (`entities/bossPhases.js`): bosses start guarded. Certain parts have to be shot off before the body takes full damage, and each boss comes apart in its own way:
  - *Gorgazon*: the plates on its back (it turns slowly; every plate lost shortens its breath). *Krakoth*: four arms. *Leviathan*: the coils, one at a time from the tail. *The Hydra*: the two mortal heads.
  - *Magmarok*: its fists, then a body that is brittle only while it glows. *TITAN-9*: the missile pods, then near the end the reactor on its back. *Specimen 47*: the acid sacs, and with them its brood.
  - *Zombot*: its rockets, so it sinks low, then the plasma cannon. *Vyrmathrax*: its wings, so it falls and fights on from the ground. *Pyrrhax*: open in its first life; reborn, three embers circle it.
- **Parts are real targets:** bullets, missiles, bombs, the lock-on and the lead marker work on them, and a ring shows through the boss where each one is. Fire on a guarded boss creeps to a part.
- **HUD:** a line under the boss's HP bar says what to shoot now (it flashes when a hit did nothing), and white marks show where the stages meet.
- **Same total HP:** the parts are a share of it, not extra. `npm run balance` fights in phases too.
- **Multiplayer:** everyone sees and hits the same parts (`BOSS_HIT` names the part, the boss state carries `ph`). A new host resumes the fight from the HP the server holds.

### Start menu: map first, then mode
- **Three steps** (`ui/startFlow.js`): **Map** (Islands with the seed chooser, or the Bedroom) → **Mode** (only the modes that map has) → **Fly** (difficulty, Start).
- **Modes:** Conquest and **Plot** (Freaky mode — replaces the start menu's Freaky toggle) on the islands, Free flight in the Bedroom (the `?bedroom` fly-through, now in the menu); the online rooms go to the server's room picker with the mode, the map (capture the flag's arena) and the islands' seed carried over.
- **Plot only for non-room play:** a room page opens on the last step, locked; the Plot is never offered there.
- **Room picker:** the chosen mode's rooms are listed first; a room created from it is made on the chosen islands.

### Freaky mode becomes a story; real hit shapes; detailed shots; minions
- **Freaky mode is a quest plot** (`game/quests.js`, story in `game/questData.js`, HUD in `ui/questHud.js`).
  - **Arcs:** six of them, each a chain of quests that ends in its boss.
    - *Something in the Water* (kaiju)
    - *Heat Rising* (magma golem)
    - *Project TITAN* (robot)
    - *Specimen 47* (alien)
    - *Ships Are Vanishing* (kraken)
    - *Dark Side of the Moon* (zombot)
  - **Quest types:** scout a place, destroy units, collect story items, clear a base, then the boss finale.
  - **The next quest:** finishing a quest briefs the next. A step with alternatives takes the one whose targets exist now.
  - **Targets:** destroy quests aim at existing units, the nearest first, and spawn new ones only when too few are left. Base quests take the nearest enemy base, or build a new one.
  - **Bosses** now appear only as arc finales. One that escapes comes back. After all six arcs, a harder act begins.
  - **Interface:**
    - a radio briefing from a cast (Dr. Elke Voss, Command, the Archivist, intercepted signals)
    - a tracker with progress, distance and bearing
    - a beacon of light over the objective, and quest markers on the minimap
    - quest and arc complete banners with XP.
- **Hit shapes** (`combat/hitShapes.js`):
  - **Per-part boxes:** baked models keep a box per part, and long parts are split into slices fitted to their faces.
  - **What uses them:** aircraft, aces and bosses (by their moving parts) for your plane, bullets and missiles. Ground units and the carrier use the same boxes.
  - **Accuracy,** measured against the models: coverage 99–100 % (the old spheres covered 8–82 %, so you could fly through a tanker's wing), and precision about double.
- **Detailed projectiles** (`effects/projectileModels.js`):
  - **Enemy rounds:** tracers with a white-hot core.
  - **Missiles** with fins and an exhaust, for aces and the robot.
  - **Boss shots:** energy orbs with a spinning ring, lava rocks, acid blobs, plasma bolts.
- **Bosses** have about twice the polygons, plus teeth, claws, suckers, ribs, rivets and spikes.
- **Minions** (`entities/minions.js`): the kraken's squidlings and Specimen 47's facehuggers.
  - They home in on you, and you can shoot them down.
  - One that reaches you latches on and drains 12 % of max HP over 6 s; rolling hard shakes it off.

### Flight feel, lead marker, combo, Freaky mode
- **Respawn in single-player:** shot down, press **Respawn** (or R) on the game-over screen to carry on in the same session. You keep the map, score, level and XP. A new plane appears at a safe height near the crash, heading for the middle of the map, with full HP and ammo and spawn protection. The game-over screen and debrief count respawns. Restart and Replay this map work as before; after Mission complete there is nothing to respawn into.
- **Missile warning tones** (`ui/threatTone.js`): slow beeps while an ace locks on, fast beeps once it is locked or a missile is up, and a solid tone when a missile is closer than 300. Flare on the solid tone.
- **Speed you can feel:** the field of view widens from 75° to 88° with airspeed and dives (less with reduced motion).
- **Lead marker** (`ui/leadMarker.js`):
  - **Target:** the hostile closest to your nose. A gun pipper shows where your bullets go, and the lead ring shows where to aim. The ring's spinning arcs close in as your aim improves, with a dotted guide line between the two.
  - **In gun range and on target**, it turns gold, glows and pulses "» FIRE «".
  - **Hits and kills:** hits send out a ring, and a kill bursts "SPLASH!".
- **Combo** (`ui/comboHud.js`): every kill within 5 s of the last raises the multiplier (×2 to ×5) on a draining bar. Gun kills closer than 150 pay ×1.5 score and XP ("CLOSE KILL ×1.5").
- **Freaky mode** (Settings, the start menu, **K** summons one now): giant bosses as random special events, one at a time.
  - **The bosses** (`entities/bosses.js`, models in `entities/bossModels.js`):
    - GORGAZON: a kaiju from the sea, with an atomic-breath beam.
    - KRAKOTH: a kraken whose tentacles burst from the water under you.
    - MAGMAROK: a magma golem on a glowing volcano, which lobs lava bombs.
    - TITAN-9: a mech in a village, with homing missiles and an eye laser.
    - SPECIMEN 47: an alien that breaks out of a base, spitting acid.
    - STAHLMOND ZOMBOT: an iron robo-zombie from the dark side of the Moon, firing plasma and a beam.
  - **Fighting them:** every attack is telegraphed and dodgeable. Below half HP a boss is ENRAGED; after 5 minutes it escapes.
  - **Interface** (`ui/bossHud.js`): a siren and a big alert, a pulsing vignette, and an HP frame with name, title, distance and bearing. The HP bar is segmented, lost HP trails behind the fill, and the 50 % mark is shown.
  - **Rewards:** about 900 XP.

### Three.js r128 → r164
- Three.js is now the ES module build `three.module.min.js` (r164); `src/core/three.js`, imported first by `main.js`, publishes it as the same global `THREE`, so no game code had to change apart from one renamed constant (`Object3D.DefaultUp`).
- **The look is kept.** Newer Three.js changed two defaults: colour management (r152) and light units (r155). Colour management is switched off with linear output, and the legacy lights are kept (`renderer.useLegacyLights`, which r164 still has; the browser console shows one deprecation warning). A fixed scene of models rendered on both versions looks the same by day and by night.
- **Maps for a given seed changed.** r164 draws a few more random numbers while starting up, so `?seed=N` builds a different map than on r128. Maps are still identical from run to run and for everyone in a multiplayer room.
- Going further (r165+) means moving the lights to physical units and retuning them: the next step if needed.

### Fire, villages, collectibles, phone controls, water fix
- **Water flicker fixed.** A sea-floor plane half a unit under the water z-fought with it, a fast flicker that got worse far away. The floor is gone, the camera's near plane went from 0.1 to 0.5 for depth precision, the underwater shelf sits clearly below the surface, and runway and deck markings no longer touch their surfaces.
- **Fire** (`effects/fire.js`): buildings burn once below 75 % HP, napalm sets anything alight for 10 s, and destroyed units smoulder for 15 s. Flames and smoke are two GPU point clouds (one draw call each). Napalm now damages hangars and airports, and a burning building keeps taking fire damage, so two drops bring a hangar down. Bombs, missiles and napalm meet the real terrain or water, no longer an invisible flat floor.
- **Civilian life** (`entities/civilians.js`): villages of cottages, long houses and two-storey houses (with some ruins), lone ruins and coastal lighthouses on flattened ground away from the bases. They're baked into one mesh per islet, and solid.
- **Collectibles:** bevelled, faceted hearts with a halo ring (one mesh each), faceted gold crystal markers, and low-poly hoops with crisp red and white stripes (same collision).
- **Phone controls:** the left wheel does pitch and yaw, and the right wheel does roll and throttle. A movement indicator shows pitch, roll, yaw and throttle input. Tilt steering is gentler (40° range, 5° dead zone, expo curve, smoothing) and leaves only the throttle on screen. Fullscreen and the motion permission now act on a completed tap.
- Daylight slightly dimmer (beaches were overexposed).

### Sky, time of day, models
- **Sky and day/night** (`world/sky.js`): a procedural sky dome with a gradient, the sun or moon with glow, drifting clouds, stars at night and hazy distant mountain ridges on the horizon. The fog matches the horizon, so the sea fades into the sky. Day and night presets set the lights (ambient, hemisphere, sun or moon) and the water. Toggle it in Settings → Time of day, with **T**, or with ☀/☾ on phones.
- **Open sky:** the cave pillars, stalactites, stalagmites and stone ceiling are gone. Instead there are **sea stacks**, weathered rock columns off the coasts with the same cone collision. The ceiling is now a soft **altitude limit** that holds you down instead of crashing you (the ace follows the same rule, and the warning reads ALTITUDE LIMIT).
- **Player plane** redone in the new low-poly style (four baked pieces, same size and hard points). The enemy fighter's wings, tailplanes and fins were rebuilt (each wing separately, the fins canted about the fuselage axis). The truck's canvas cover lies along the bed again, and the AA sandbags follow their ring. Parts in `core/meshkit.js` accept `order` for rotations that should apply rx first.

### World and base redesign
- **Terrain** (`world/terrain.js`): every islet is a heightfield inside its coastline, built the usual way for natural islands: an island mask from the distance to the coast (scanline fill and a chamfer distance transform), fBm hills, ridged-noise mountain ranges inland, and a `pow` elevation curve. Beaches, grass, scrub, rock on steep slopes and pale peaks come from vertex colours with flat shading. Bases and ground units stand on flattened plateaus, and the start area stays low. The plane, the ace and the PULL UP warning use the terrain height; collectibles, hoops and tubes spawn above it. Everything is seeded, so multiplayer players share the same terrain.
- **Base compounds** (`entities/fences.js`): a chain-link and barbed-wire perimeter around each land base's core, fitted as the smallest rectangle with the tanks patrolling outside. Watchtowers with searchlights stand at the corners, and the gate faces the map centre (striped pillars, a boom barrier, a guard booth and a sandbag chicane). Flying low inside a perimeter trips that base's alarm. Towers are solid, and bombs or missiles knock down towers and fence sections.
- **Models** (`entities/models.js`, `core/meshkit.js`): new low-poly tanks, AA emplacements, trucks, arch and box hangars, the airport (runway markings, terminal, control tower), destroyers, the carrier, fighters, helicopters, the tanker, the AC-130 and balloons. They're built from extruded profiles and primitives and baked into one vertex-coloured, shared geometry per moving part. Draw calls drop from about 340 to about 295.
- The `islets` browser probe now checks the terrain: beaches at sea level, the mesh matching the collision heights, real mountains, and a crash when flying into a hill.

### Ace rival
- `src/entities/rival.js`: a hostile ace with its own airframe (a twin-tail delta with canards), the player's flight model and kit (gun bursts, paired homing missiles, flares). It must **see** a target before attacking: within visual range and a forward cone, or very close. Until then it flies to a rough radar fix and searches. It break-turns, and crashes on the same ground, ceiling and boundary limits.
- It turns more gently than the player, steers clear of other aircraft, and explodes, together with the other plane, in a mid-air collision. Ramming an aircraft takes both planes down.
- Aces gain XP from kills and gold markers; each level gives more HP, sharper skill and full ammo. They heal on collectibles. Hurt or out of ammo, they head for pickups.
- **Ace Hunt** (Settings, Shift+H, on by default): the first ace launches 90 s in and a stronger one follows 25 s after each kill. H spawns one immediately.
- **Difficulty** (Settings and the start-menu toggle) also sets the ace tier, from `RIVAL_SKILL` in `config.js`; there is no separate Ace AI setting:
  - **Easy:** guns only, slow reactions, softest turn envelope, no break turns.
  - **Normal:** adds one missile pair and flares.
  - **Hard:** faster turns and speed, two missile pairs, faster lock, 2 flares, sharper aim.
  - Changing it mid-fight takes effect immediately.
- `spawnAce()` (used by multiplayer team bots): its own colour, level, first waypoint and patrol area; allies are ignored by the player's weapons. Farming bots attack the enemy bases' units for XP when no enemy pilot is close (`beginHits(weapon, { shooter })` pays the bot, not the player).
- UI: an ace panel (callsign, tier, HP, bearing, distance, state, next-ace countdown), MISSILE / LOCKING warnings, call-out banners, a magenta ACE minimap blip plus hostile missile blips, and the aces-downed count on game over.
- `damagePlayer()` in `combat/collision.js` is now the shared player-damage path (grace, invulnerable, hit arc, game over).

> **Prompts:** "continue with this (light budget + overlay), then continue with PROJECT_REVIEW to the end"

### Gameplay upgrades (review §5)
- **Mission loop:** an objective panel for the nearest base (units left, distance, bearing) and **Mission complete** when every base is eliminated (+1000). The debrief records outcome, bases and difficulty.
- **Readable threats:** a screen-edge arc toward each hit, PULL UP / CEILING / BOUNDARY / LOW HP warnings, and a blue "NON-HOSTILE" lock for tankers and balloons.
- **Feedback:** an airspeed-linked engine hum and wind, a gold kill marker with a confirm sound, and weapon-sized explosions.
- **Difficulty presets** (Settings): Easy / Normal / Hard scale enemy damage, fire rate and interceptor timing.
- Probes `mission`, `threats`, `killFeedback`, `difficulty`. #16 closed as budget met.

### Base placement footprints (review #14)
- Every base kind needs coast clearance matching its unit spread (land bases inland, fleets offshore). Base centres stay ≥ 300 apart; after half the attempts the rules relax instead of skipping a base.
- Probe `placement` checks 8 fixture seeds: every base placed, 0 violations.

### Entity contract & data tables (review #20, §5.2)
- `src/entities/contract.js`: `entityKind`, `entityHp`, `isAlive`, `isHostile`, `entityPosition`, `missileTargets`, `nearestAlive` (JSDoc typedefs) for ground units, air units and legacy fighters. Missile homing and the lock-on reticle share one targeting rule. Air units no longer duplicate HP in `userData`.
- Unit stats moved into `GROUND_UNIT_TYPES` / `AIR_UNIT_TYPES` tables in `config.js`. Magazine reloads are one table-driven loop.

### One damage pipeline (review #8)
- `src/combat/hits.js`: bullets, bombs, missiles and napalm share `beginHits(weapon)` → `damage(target)` → `finish()`: eligibility, HP and labels for ground, air and fighter targets, deferred and deduplicated deaths, one hit marker and sound per shot or explosion.
- One `awardKill()` for score, streak and XP; every kill function accepts `{ reward: false }`.

### Session flow & settings (review #19, #7, #14)
- **Start menu:** the simulation and weapons wait until Start. It lists the controls and the best score.
- **Pause menu:** Resume · Restart · Settings.
- **Game-over and debrief buttons:** Restart · Replay this map. Menus work with mouse, keyboard and gamepad (D-pad, A, B, Start), with focus handling and a visible cursor.
- **Settings**, saved in the browser: volume, mute, mouse steering, invert pitch, reference panels.
- **Every map is seeded;** the debrief shows the seed, and `?seed=N` or Replay rebuilds the identical world. The debrief also gains a text summary.
- `prefers-reduced-motion` is respected. `?autostart` skips the start menu.
- **Bounded simulation sub-steps** (`src/game/simulation.js`): the same inputs give the same flight at 60, 20 and 10 fps.

### Performance
- **Searchlight light budget** (`src/effects/lightBudget.js`): searchlights are virtual lights with an unlit glow bulb, and a fixed pool of 4 real PointLights follows the nearest ones, fading at the hand-over. Lights compiled into shaders: 50 → 7, and constant, so destroying a searchlight no longer risks a shader recompile. Benchmark (same seed and view, Apple M4): **49.6 → 438.6 fps**, GPU render 37.7 → 1.6 ms.
- **Profiler overlay** now shows the game state, the share of frames that ran gameplay, idle systems, and light-budget use.

---

> **Prompts:** "game works quite slow now, prepare some tools that you can later work with to optimise performance"

### Performance tooling
- **In-game profiler** (`src/debug/perf.js`, `P` key or `?perf`): frame-time percentiles, CPU time per system, GPU render time (timer queries), draw calls, scene size, lights in shaders, heap. `window.__vpPerf` API for automation.
- **Debug URL parameters**: `?seed=N` (deterministic world), `?invulnerable`, `?disable=searchlights,fences,labels`.
- **`npm run bench`** (`tests/perf-bench.mjs`): scripted flight (`hover` / `circle` / `combat`) in a real browser. Compares git refs and URL variants side by side, and can save a V8 CPU profile with a top-functions summary. Works on the original single-file build too.

### Findings (Apple M4, ANGLE Metal, uncapped, hover scenario, seed 1)
- The modular build is **not slower** than the original `edc4f4b`: 26.6 fps against 23.0, and long-task time is down 95%.
- The bottleneck is the ~47 searchlight PointLights compiled into every lit shader: 26.8 fps with them, **254 fps** with `?disable=searchlights`. GPU render time drops from 70.7 to 3.7 ms and CPU render submission from 36 to 3 ms. Game logic is under 1 ms per frame.

---

> **Prompts:** "split the large JavaScript file into modules, publish the game to GitHub Pages, add the live link to the README, then implement reasonable changes from PROJECT_REVIEW.md"

### Architecture & deployment
- **Module split**: the 3,721-line `main.js` is now native ES modules under `src/` (`config`, `state`, `core/`, `world/`, `player/`, `entities/`, `combat/`, `effects/`, `game/`, `ui/`, `audio`, `input`, `ai`, `main`). No build step. Mutable values shared across systems live on `state`.
- `Index.html` → `index.html`; deployed to GitHub Pages (live link at the top of the README).
- Tooling: `package.json` with `serve`, `check`, `lint` (ESLint) and `test:browser` (headless regression probes in `tests/`).

### Fixes (details and verification: PROJECT_REVIEW.md → Implementation progress)
- Spawn protection lasts 5 s (was ~0.08 s). Weapons can't fire while paused. Held keys are cleared on blur.
- Airport turrets use world positions for targeting, range and collision. When an airport dies its turrets are exposed rather than silently deleted.
- Missiles damage the unit they strike. Splash kills no longer skip enemies. Fighters leaving the map give no reward.
- One damage-eligibility rule for all weapons: protected turrets are immune, hangars are bomb-only.
- Gun cadence is the same at any frame rate. Player bullets use swept collision. Camera smoothing is time-based.
- Gamepad throttle is analog. Legacy fighter HP matches its label. Aborted tube runs keep collected orbs.
- The collision debug overlay no longer leaks. Shared geometries survive unit removal, and owned resources are freed.
- Destroyed searchlights stop detecting, and the alarm colour fades back.
- Islet meshes are no longer mirrored. Placement loops are bounded. Tube paths regenerate instead of self-intersecting.
- Fence damage tint stays per base group. Napalm patches sit on the surface.
- High-score storage failures no longer break the game.

### Audio & UX
- One shared AudioContext with a master gain, `V` to mute (remembered), reused noise buffers and a voice cap. The player-hit sound is no longer cut short.
- Responsive HUD for narrow screens. Mouse/V/G/Enter are listed in the controls. The memory panel is off by default. Enter restarts after game over.
- The splash screen is a real option (`SPLASH_ENABLED`) that holds the simulation until dismissed. Dead declarations removed.

---

> **Prompts:** "update .mds and push to git"

*(documentation only — no code changes)*

---

> **Prompts:** "increase napalm damage, round all damage to ints"

### Balance
- **Napalm damage**: 8 → 15 per tick. Cluster patches deal `max(1, round(15 × 0.05 × mult))` = 1 minimum so they always register.

### Polish
- **All damage values rounded to integers** at source: bullet, bomb, missile, and napalm all apply `Math.round()` before deducting HP. No more fractional HP on any unit.
- **HUD bullet damage** display now shows an integer instead of `1.00`.

---

> **Prompts:** "airport watchlight does not destroy with airport / light should begin at the place of watchtower not far off"

### Fixes
- **Airport searchlight not silenced on elimination**: `bm._spotLight` now stores the airport `SpotLight` reference. When `bm.alive === 0`, `intensity` is set to 0 and the entry is spliced from `_searchlights[]`.
- **Searchlights starting at world origin**: All `SpotLight` targets now have their initial position set to `worldPos + cos/sin(initialAngle) × range × 0.75` immediately after creation, matching the first frame of the update loop. Previously the beam snapped from `(0, 0, 0)` on the first frame.

---

> **Prompts:** "hitting watchtowers is still freezing the game (shader recompile)"

### Fixes
- **SpotLight removal causing shader recompile freeze**: Changed from `scene.remove(spotLight)` to `spotLight.intensity = 0`. Removing a light from the Three.js scene changes the internal light-state hash, invalidating all cached shader programs and triggering a full recompile on the next frame. Silencing intensity keeps the light count stable.

---

> **Prompts:** "hitting watchtowers is still freezing the game (shared geometry disposal)"

### Fixes
- **Watchtower destruction freezing game (shared geometry)**: Removed `disposeGroup` call from `_damageFenceNear`. Tower/fence meshes share geometries (`towerBodyGeo`, `towerPlatGeo`, etc.) across all instances — disposing them corrupted remaining towers and caused a GPU re-upload stall. Meshes are now only `scene.remove`d; GC handles the JS objects.

---

> **Prompts:** "do roadmap A11"

### Features
- **A11 — Empty-clip click**: Pressing Space / LMB / RT when gun ammo is 0 now plays a dry metallic tick — 25 ms high-passed white noise (> 3 kHz). Fires once per cooldown cycle so a held trigger doesn't spam.

---

> **Prompts:** "also show level on top of xp chart (make it two charts) / guided missile do not release sound, fix it, or maybe adjust so it sounds like its sizzling towards target"

### Fixes
- **Missile sound inaudible**: Replaced the previous 0.12 s high-pass noise whoosh with a 1.6 s rocket sizzle. Band-passed noise sweeps 2 200 → 800 Hz (exhaust hiss), with a sharp ignition spike, sustained sizzle body, and gradual fade. Layered with a short 140 → 40 Hz sine thud on ignition. Sound is clearly audible and matches missile travel.

### Features
- **Level strip in death debrief**: Added a 4th gold strip chart tracking player `level` over time. XP and Level now have independent auto-scaled axes — level values (single/double digits) are no longer crushed by large XP totals. Canvas height restored to 360 px.

---

> **Prompts:** "graph draw should be counted couple of seconds after death / remove memory graph draw, it shows me nothing helpful"

### Fixes
- **Debrief shows during death animation**: Graph now appears 4 seconds after death (was 800 ms), giving the plane debris animation time to play out before the overlay appears.
- **Memory strip removed**: The JS heap MB chart was not useful in practice and has been removed. Debrief is back to three strips: HP / Score / XP.

---

> **Prompts:** "hearts in tubes are still upside down, fix it. Also i'd like all hearts to glow a little, like slow heartbeat / update readme and changes, push to git"

### Fixes
- **Tube hearts upside-down**: `spawnTube` now applies `rotation.z = Math.PI` to each orb mesh, matching the fix already applied in `addCollectibleAt`. Orbs also received `userData.originY` / `bobPhase` so bobbing works inside tubes.
- **Tube heart material**: Changed from `MeshBasicMaterial` (no emissive) to `MeshStandardMaterial` with `emissive: orbColor` so the heartbeat glow pulse applies uniformly to all hearts.

### Features
- **Heartbeat glow**: All heart collectibles (free-floating + tube) pulse with a slow double-thump emissive glow. The phase drives `sin(t) + sin(2.1t)` for a natural heart-like beat; `emissiveIntensity` oscillates between ~0.25 and ~1.65.
- **Heart bob animation**: Hearts float up and down GTA-style (`sin(phase) × 2.5` units, ~0.022 rad/frame). Both free collectibles and tube orbs bob independently with a random starting phase.

---

> **Prompts:** "also add memory usage graph / napalm should release in quite forward way over time / hearts should also wiggle up and down in slow matter like in gta / guided missiles should look more like guided missiles / ive discovered, that its quite possible, that there is some spike in memory when bomb destroys watchtower"

### Fixes
- **SpotLight memory leak on watchtower destruction**: `_damageFenceNear` now detects when a removed fence post is a `SpotLight` (`mesh.isSpotLight`), removes `mesh.target` from the scene, and splices the corresponding entry from `_searchlights[]`. Previously, only the SpotLight itself was removed; its target object remained in the scene and the light continued to be iterated every frame.

### Features
- **Memory usage graph in death debrief**: Added a 4th strip chart (purple, `#cc88ff`) showing JS heap usage in MB over the session, sampled once per second via `performance.memory.usedJSHeapSize`. Canvas height expanded from 270 to 360 px to accommodate it. Displays `0` on browsers that do not expose `performance.memory`.
- **Napalm forward scatter**: 50 cluster orbs now spread in a long forward carpet instead of a radial circle. Side spread reduced from `±0.275` to `±0.09`; each orb receives a `fwdBias` of 0.75 – 1.25× the player's forward vector so the cluster fans out ahead of the aircraft.
- **Guided missile visual**: Replaced the plain cone mesh with a `THREE.Group` containing a slim aluminium body cylinder (`MeshStandardMaterial`, light grey), a dark nose cone, four radially-distributed delta fins at the rear, and an orange glow sphere at the exhaust end. All geometry is Y-aligned to match the existing `setFromUnitVectors(_up3, velocity)` orientation.

---

> **Prompts:** "but sound is played even when enemies are not in range" / "enemies shoot constantly, make it so enemies shoot only when player gets in range"

### Fixes
- **Enemy shot sound range-gated**: `_playEnemyShot()` now only fires when the shooting unit is within 300 units of the player (half the 600-unit shooting range). Enemies beyond that still fire bullets silently — no more ambient shooting noise from distant units.
- **Reduced fire rate**: `hostileUnitShootingCooldownTime` raised from 120 to 240 frames (~4 s per unit at 60 fps), halving the per-unit fire rate and reducing the combined noise from multiple nearby turrets.
- **Air unit cooldown staggered**: Hostile air units now start with a random cooldown offset (0–4 s, same pattern as ground units) instead of all firing simultaneously on the first update frame.

---

> **Prompts:** "would it take much of an space of code and memory to change how islets are generated? fractal shapes, then approximation" / "do A (midpoint displacement) and B (Koch snowflake) and allow to switch on constant setup. default A"

### Features
- **Fractal islet generation**: Islets are now shaped by a procedural fractal algorithm instead of flat circles. Two modes selectable via `ISLET_MODE` constant:
  - **`'A'` — Midpoint displacement** (default): Starts with 8 circle points, recursively bisects each edge and displaces the midpoint radially with halving amplitude. Produces organic, natural-looking coastlines.
  - **`'B'` — Koch snowflake**: Starts with an equilateral triangle, subdivides each edge into a bump (4 segments per iteration). Produces a geometric, crystalline shape.
- **`ISLET_ITERATIONS`** — controls polygon resolution (A: 3–4 → 64–128 pts; B: 2–3 → 48–192 pts).
- **`ISLET_ROUGHNESS`** — (mode A only) radial displacement scale; 0.2 = subtle, 0.5 = very jagged.
- **`ShapeGeometry` mesh**: Islet meshes are now built from the fractal polygon via `THREE.ShapeGeometry` + `THREE.Shape`, rotated flat. Replaces `CylinderGeometry`.
- **Polygon-accurate collision**: `isOnAnyIslet` uses a broad-phase circle check then `_pointInPolygon` (ray-casting). `clampToIslet` finds the nearest polygon edge point via `_nearestOnPolygon`. Both functions respect the real islet shape.
- **Minimap polygon outline**: Minimap draws the actual fractal polygon instead of a circle arc, matching the 3D shape.

---

> **Prompts:** "is sound available without adding any files? if yes add mechanical/normal keyboard noises when letters appear on splash" / "it does not happen on page refresh" / "play same sound as in splash when any damage is dealt to enemies / play different sound when damage is dealt to a player" / "bomb missile and napalm should play sound as well / also play sound when bomb missile and napalm are hitting enemies, like when hit markers appear"

### Features
- **Splash keyboard click sounds**: Each character typed during the splash intro plays a synthesized mechanical key-click via Web Audio API (short noise burst with steep exponential decay). No external files required.
- **"Press any key" splash prompt**: Splash now waits for the first keydown/click before starting the type-out animation. This satisfies the browser autoplay policy (AudioContext requires a user gesture) and also serves as a natural game-start prompt. The prompt is styled in the same terminal font, blinking.
- **Enemy damage sound**: `_playKeyClick()` fires on every enemy hit-marker event — bullet hits (air fighters, air units, ground units) and AoE detonations (bomb, missile, napalm). AoE uses a per-detonation flag so multiple units in the same explosion produce one sound, not a stack.
- **Player damage sound**: `_playPlayerHit()` — a distinct low sine sweep (130 → 35 Hz) with a layered noise transient — fires alongside the existing screen-flash and blink effect when an enemy bullet hits the player.
- **Weapon fire sounds** (all via Web Audio API, no files):
  - **Bomb drop** — descending sine whistle (600 → 180 Hz, 380 ms), classic falling-bomb sound.
  - **Missile launch** — rising noise burst filtered through a high-pass (> 1.2 kHz), sharp whoosh.
  - **Napalm drop** — heavy sawtooth thud sweep (90 → 30 Hz, 320 ms), low rumbling drop.

---

> **Prompts (this session):** "look at ideas.txt try to implement 1-10" / "hitting ground enemies should also have hit markers / collecting yellow spheres should also have collect animation / hitting collectible with plane wing should also collect them, as of entire player plane should be able to collect them" / "add tubes to collectors panel, tubes shouldnt overlap" / "every damage dealt should appear hit marker" / "some of yellow boxes are hard to collect" / "add tubes to minimap" / "player speed should be set to half of the capacity after splash screen" / "tube radius should be at least wingspan" / "add xbox controller support"

### Features
- **Collectible burst animation** (idea 1): Picking up a green collectible or yellow marker now spawns 8 expanding burst particles that fly outward and fade over 35 frames.
- **Marker ring blink-out** (idea 2): When a yellow marker is collected the torus hoop does not instantly vanish — it blinks with increasing frequency over 3 seconds before disappearing.
- **Player blink on damage** (idea 3): Player plane emissive flashes red (`0xff1100`) for 45 frames after taking a bullet hit.
- **CoD-style hit marker** (idea 4): A crosshair overlay (`#hit-marker`) flashes for 9 frames on every damage event — bullets, bombs, missiles, napalm ticks.
- **Enemy blink before destroy** (idea 5): Ground units, air units, and enemy fighters are removed from their live arrays immediately on death (collision inactive) but remain in scene for 50 frames, blinking before `scene.remove` / geometry dispose.
- **Plane falls to pieces on death** (idea 6): On game-over the player mesh is hidden and 6 box debris pieces spawn with random velocities and angular velocities, falling under gravity.
- **Tube challenge system** (ideas 7–9): Mathematical hollow tunnels (helix, sine S-curve, corkscrew) placed across the map. Fly inside and collect all 11 cyan orbs for +200 XP. Completing a tube fires a ribbon banner and adds an entry to the `⚡ TUB` conquered panel row. Each tube is one-time only — it and all remaining orbs disappear on completion.
- **Memory debug panel** (idea 10): Press `M` to toggle a panel showing JS heap usage and live entity counts, updated every 120 frames.
- **Tubes on minimap**: Active tubes shown as cyan rings (`○`) in the radar snapshot; disappear on completion.
- **Splash-screen speed ramp**: Speed is set to `maxSpeed × 0.5` the moment the splash fades out so the plane appears already in motion.
- **Xbox controller support**: Full gamepad input via the browser Gamepad API (`navigator.getGamepads()`). Polled every frame in `pollGamepad()`.
  - Left stick X/Y → roll / pitch (analog — stick deflection scales acceleration)
  - Right stick X → yaw (analog)
  - RT → throttle up · LT → throttle down (trigger value scales acceleration)
  - A → shoot (continuous while held)
  - B → bomb · X → missiles · Y → flares · LB → napalm (one-shot, edge-detected)
  - RB → toggle aiming laser · Start → pause/resume
  - Keyboard and gamepad work simultaneously; axes sum and are clamped to ±1

### Bug Fixes
- **Full-wingspan pickup box**: Collectible pickup now uses a `THREE.Box3` union of all six plane part boxes (`_planePickupBox`), giving the full 12-unit wingspan as the collection zone instead of a small nose-only sphere.
- **Marker pickup range**: Yellow markers now use a separate `_planeMarkerBox` expanded by `markerRadius = 5`, matching the visual sphere size. Previously only `collectibleRadius = 1.5` was applied, making markers hard to collect.
- **Tube minimap position**: Tubes store their spawn `cx, cz` and use those for the radar blip; previously used `mesh.position` which is always `(0,0,0)` since geometry is built in world space.
- **Tube minimum radius**: Raised from 6 to 12 units (full player wingspan) so the plane can always fly through without clipping.
- **Hit marker on any damage**: `_hitMarkerTimer` is now set inside every individual damage block (not just on kill), covering bomb, missile, and napalm paths.

---

> **Prompt:** "do 2.2 2.3 2.4 2.5 3.1 3.2 3.3 3.4" (roadmap items)

### Refactor
- **`notifyBase(baseId)`** (§2.2): Unified call signature — all paths now pass the base ID string directly. Removed synthetic `{ userData: { baseId } }` wrapper objects from bomb, missile, napalm, and air-unit paths.
- **`killGroundUnit(gu)`** (§2.3): Single function handles the full ground-unit destruction sequence (explosion, label removal, geometry disposal, array splice, XP award, base notification) for all four damage paths (bullet, bomb, missile, napalm). Eliminated ~60 lines of inline duplication. Napalm path also fixed — previously mutated `groundUnits` during `for...of` iteration; now collects kills first, then destroys.
- **`airport.userData.dependents[]`** (§2.5): Populated at spawn time with child turret references. Turret cleanup in `killGroundUnit` iterates `dependents` instead of `u.children.filter(c => c.userData?.type === 'turret')` — no more type-string filtering in destruction paths. Sort key for deferred-kill arrays updated to `dependents.length` check.
- **`updateAmmoBar()`** (§2.4): Shared helper renders a weapon ammo bar (width, background colour, status text, status colour). `updateAmmoHUD()` reduced from ~45 lines to ~15; each weapon passes its pre-computed colours.

### Performance
- **HUD nearest-enemy cache** (§3.1): Nested `enemies.forEach(en => en.parts.forEach(...))` in `updateHUD()` throttled to every 6 frames (~10 fps). Reduces ~40 `distanceToSquared` calls per frame to ~7 on average with no perceptible lag in the target arrow.
- **Weapon-fire vector pool** (§3.2): Pre-allocated `_wv1`, `_bombOffset`, `_bombDroop`, `_missileLTip`, `_missileRTip` scratch vectors. Eliminates `new THREE.Vector3()` per bomb/napalm drop and per missile wing-tip calculation; reuses existing `_up3` in flare deploy.
- **Explosion material pool** (§3.3): 12-slot `MeshBasicMaterial` pool replaces `explosionMaterial.clone()` per explosion. Materials are reset to `opacity 0.8` and returned to the pool instead of being disposed.
- **Static minimap rings cache** (§3.4): Three concentric range rings rendered once to an offscreen `OffscreenCanvas` at startup. `updateMinimap()` composites via a single `drawImage()` call instead of redrawing three arc paths every 66 ms.

---

> **Prompt:** "add splash screen on respawn with some fancy aeronautic font. make it spell letters like V / Vi / Vib / … / Vibe Pilot then vibe pilot disappears and in same matter but smaller font below appears (like in old style computer terminal font) Objective: Crush enemies"

### Features
- **Splash screen**: Full-screen intro sequence on game load.
  - `Vibe Pilot` types out letter-by-letter in **Orbitron** (bold aeronautic font, glowing green, 110 ms/char) with a blinking block cursor.
  - After a 900 ms pause the title fades out; `Objective: Crush enemies` then types in **Share Tech Mono** (dimmer green terminal style, 55 ms/char).
  - After 1.8 s the cursor stops and the entire splash fades over 1 s before being removed from the DOM.
  - Keyboard input is blocked while the splash element is present, preventing accidental weapon fire.

---

> **Prompt:** "if missle hits player it should trigger explosion / update angular rates, make it progress bar, full when on full rotation acceleration empty when rotation is 0 / add speed/ velocity indicator min to max with progress bar" + "angular rates are positive and negative, do progress bar before letters and after so it is like <----->P<-----> etc and update rates on specific value" + "collision box info slightly overlaps coords box, fix it so it is above coords box"

### Features
- **Explosion on enemy missile hit**: Enemy bullets now spawn a `createExplosion()` at impact point on contact with the player (visual fires even when flares deflect the shot).
- **Bidirectional angular rate bars**: The `#map-constraints` HUD panel now shows pitch / roll / yaw rates as dual progress bars flanking the axis label (`[neg] P [pos]`). Orange bar fills left for negative rate, green bar fills right for positive rate. Numeric value (`+0.000`) shown to the right.
- **Speed progress bar**: Speed indicator added below angular rates — a single blue bar spanning min→max speed range.

### Bug Fixes
- **Right-panel overlap fixed**: `#debug-info` (collision box legend) and `#map-constraints` (coords / rates) wrapped in a `#right-panel` flex column anchored `bottom: 10px; right: 10px`. Both panels now stack cleanly regardless of content height, eliminating the overlap caused by the hardcoded `bottom: 305px` offset.

---

> **Prompt:** "maybe this will improve performance, do radar like circles on minimap, animate scan every 3 seconds and synchronize with minimap update" + "with every sweep completed radar should update location of elements, only one update should be made to radar during that time" + "player location should also be frozen until full sweep"

### Features
- **Radar minimap**: Minimap now operates like a real radar — concentric range rings (33 / 66 / 100 % radius) and a rotating sweep line (one full revolution per 3 s) overlaid on the map.
- **Snapshot-based blips**: All entities (enemies, air units, ground units, base markers, collectibles, markers) are captured into a frozen `_radarBlips[]` array on each sweep completion. Blip positions do not move between sweeps — they update atomically once every 3 seconds, exactly when the sweep line returns to north.
- **Player frozen too**: The player's world position and heading are also snapshotted at sweep time. The minimap projection reference (`playerPos`, `playerAngle`) is frozen for the full sweep cycle so the player triangle and all relative blip positions update together.

---

> **Prompt:** "do performance paragraph from roadmap file"

### Performance
- **§2.1 – Baked ground-unit worldBoxes**: Removed per-frame `updateMatrixWorld(true)` + `applyMatrix4` for all ground units. Matrices are now computed exactly once on first visit (units are stationary), eliminating a full matrix propagation pass over every ground mesh every frame.
- **§2.2 – O(1) alive check**: Replaced `groundUnits.includes(gu)` (O(n) linear scan) with a `gu.userData._alive` boolean flag. Flag is cleared to `false` before every splice, so the double-destroy guard in bomb/missile AoE paths is now constant-time.
- **§2.3 – Removed `slice()` in bomb AoE**: `groundUnits.slice()` was creating a full array copy on every bomb detonation. The outer damage-collection loop only reads from `groundUnits` (splicing happens in the inner destroy loop), so the snapshot was unnecessary; replaced with a direct iteration.

---

> **Prompt:** "increase gun ammo capacity with every level (do not automatically reload, just increase capa, after reload it should gain full new capacity. increase bomb capacity every 5 levels, homing missiles flares and napalm every 10 lvls"

### Features
- **Ammo capacity scaling with level**: On each level-up, ammo caps increase — no auto-reload, current ammo is unchanged; the new cap applies on next reload.
  - GUN: +5 per level (60 → 65 → 70 → …)
  - BOMB: +1 every 5 levels
  - MISSILE / FLARE / NAPALM: +1 every 10 levels
- **Conquered panel auto-hide**: Panel and individual rows are hidden until the first entry is added; panel collapses to `fit-content` width (max 38 vw) rather than a fixed 38 vw box.

---

> **Prompt:** "collecting green collectibles should also prompt progress, completing should be stated at row 2 below conquered bases. green collectibles should derive naming after star constellations. at row 3 there should be completed marker clusters. pick adequate naming scheme"

### Features
- **Constellation system**: Each collectible chain is named after one of 20 star constellations (Orion, Cassiopeia, Perseus … Vela). Per-pickup notification shows "★ Name N/total"; completion awards +50 XP and adds an entry to conquered panel row 2.
- **Corridor system**: Each hoop chain is named "Corridor Alpha/Beta/…/Theta". Per-ring notification shows "◆ Name N/total"; completing all rings awards +75 XP and adds an entry to conquered panel row 3.
- **3-row conquered panel**: Panel restructured into three scrolling ticker rows — `BASE` (row 1), `★ CNS` constellations (row 2), `◆ RNG` corridors (row 3). Each row has its own colour (cyan / gold / orange).

---

> **Prompt:** "homing missiles should have trails, also they should move slower on deployment (like half the speed of machine gun), and then speed up to twice the speed of machine gun as it goes. the path it takes on shoot should go like this: fall down couple of metres, then start going into the direction of the target. add body upgrades to player plane, homing missiles should be send in pairs from ends of each wing. Wing barrel should be placed at the end of the wing. napalm container should be 2 smaller cylinders under rear end of the main body cylinder. bomb container should be a little bigger cylinder near middle of main body cylinder"

### Features
- **Missile overhaul – two-phase flight**: Launch speed = 0.5× bullet speed; drop-phase (22 frames) pulls nose down (-0.18 y, gravity 0.045/dt). After drop phase speed ramps (+0.05/dt) to 2× bullet speed while homing re-engages.
- **Missile paired launch**: Fires 2 missiles simultaneously from world-space wing-tip positions (±5.9, −0.12, 0.55 local), computed via `applyMatrix4`.
- **Missile trail particles**: Orange spheres (0.18 r) spawn behind each missile every 2.5 frames, life 20 frames, opacity fades with `life/maxLife × 0.75`.
- **Plane body upgrades**:
  - Wing barrel launchers — dark-grey cylinders at each wing tip (±5.9, −0.12, 0.55).
  - Bomb pod — horizontal cylinder under centre fuselage (0, −0.78, 0.2).
  - Napalm containers — two small angled cylinders under rear body (±0.36, −0.68, −1.4).

---

> **Prompt:** "animate flares in style of ac130 angel wings"

### Features
- **Flare angel-wing effect**: Deploying flares spawns 20 bright gold particles (10 per side) in symmetric arc formation spreading left and right from the plane — visually resembling AC-130 angel-wing flare drops.

---

> **Prompt:** "flares should spread much slower, it should match the timer of active flare. napalm should do animation of small spheres on the target in entirety of its range"

### Changed
- **Flare spread tuned**: Particle velocity reduced to 0.05–0.10 units/frame; particle lifetime set to `FLARE_DURATION` (180 frames) so particles persist for the full protection window. Gravity reduced to 0.001/frame.
- **Napalm fire particles**: Each active napalm patch spawns 4 rising fire-sphere particles every 7 frames, uniformly distributed across the full patch radius using `r = √(random) × radius`. Particles animate with a sin-bell scale/opacity curve (peak mid-life).

---

> **Prompt:** "can you implement 5.7 and also add ammo to it?"

### Features
- **§5.7 – Weapon variety**: Three new weapons with independent ammo pools and reload timers.
  - **R — Homing Missile** (3 ammo, 10 s reload): Homes onto nearest hostile. 80 × multiplier damage + AoE splash (radius 25). Double explosion on impact.
  - **Q — Flares** (2 ammo, 15 s reload): Deflects all enemy bullets for 3 s. HUD bar glows green while active.
  - **X — Napalm Bomb** (2 ammo, 8 s reload): Creates a ground burn patch (radius 55) dealing 8 × multiplier damage every 0.5 s for 5 s; patch fades as it expires.
- **Ammo HUD extended**: Five rows — GUN / BOMB / MSLE / FLRE / NALM with colour-shift and reload countdown.

---

> **Prompt:** "i really like 5.7, in addition you can add ammo to spacebar machinegun and bomb. add ui at bottom center with progress bar of ammo, after ammo ends show reload timer on the right of progress bar of the ammo. also, maybe put prompt given in changes file so it tracks what instruction was given"

### Features
- **§5.7 – Ammo system**: Machinegun (spacebar) has 60 rounds, bombs have 4. When depleted, each auto-reloads independently (gun ~3 s, bomb ~5 s).
- **Ammo HUD**: Bottom-centre panel with two progress bars (GUN / BOMB). Bar colour shifts amber → red as ammo runs low, goes empty when depleted. Status label shows `XX/MAX` count while loaded and a live countdown (`X.Xs`) during reload.

---

> **Prompt:** "refactor 4.1: rebuild airbase logic, turrets can't be destroyed unless you destroy airbase first. same for control tower. apply 4.1 suggestion. about 4.3, after 20 level damage gain should increment less. apply 4.5"

### Changed
- Wing trails now start hidden on game spawn; press **N** to toggle them on/off

### Bug Fixes
- **§4.1 – Airbase turret protection**: Airbase turrets (and control tower) are now immune to all damage while the airbase building is still standing. Destroy the airbase first to expose them.
- **§4.1 – Airport child-turret cleanup order**: Turrets are now removed from `groundUnits` in reverse index order *before* the airport is removed, preventing index-shift corruption in both the bullet and bomb destruction paths.
- **§4.5 – Explosion disposal race**: `createExplosion` no longer uses `setInterval`/`setTimeout`. Explosions are tracked in `activeExplosions[]` and updated frame-rate-independently inside `updateExplosions(dt)` (called at the end of `updateProjectiles`), eliminating the race between the interval callback and `material.dispose()`.

### Balance
- **§4.3 – Damage multiplier diminishing returns**: Levels 1–20 grant +0.25 damage multiplier each. From level 21 onward the gain decreases by 0.01 per level (level 21 = +0.24, level 22 = +0.23 … level 45 = +0, capped at 0 from there).

---

## [0.2.0] — 2026-03-04

### Performance
- §2.7: Replaced all `distanceTo`/`Math.hypot` comparisons in hot paths with squared variants — eliminates `Math.sqrt` calls in every collision and shooting-range check per frame
- `createGroundUnit`: allocates 1 `MeshStandardMaterial` per call instead of 6 (5 were discarded immediately)
- `fireBullet`: uses `_sv1` scratch vector instead of `new THREE.Vector3()` per shot
- `updateAI` lookAt: uses `_sv3.addVectors()` instead of `.clone()` per air unit per frame
- `updateMinimap`: uses `_sv1` scratch instead of `new THREE.Vector3()` per redraw
- `destroyAirUnit`: index parameter is now optional — callers with a known index pass it (O(1)); others omit it
- Added `HOSTILE_SHOOT_RANGE_SQ` and `MINIMAP_HALF_R_SQ` pre-computed squared constants

### Refactor (from previous session)
- §1.2: Monolithic `animate()` split into `updatePhysics`, `updateAI`, `resolveCollisions`, `updateHUD`, `updateProjectiles`, `updateDebugBoxes`, `updateCamera`
- §1.3: Game state grouped into labelled sections (Player, World, UI, Debug)
- §2.1: Player and ground-unit bounding boxes rebuilt with `applyMatrix4` instead of per-vertex `setFromObject`
- §2.2: Torus `matrixWorldInverse` cached once at spawn, reused each frame
- §2.3: Spatial grid (`_GRID_CELL = 120`) cuts bullet-vs-unit checks from O(n×m) to O(1) average
- §2.4: Pre-allocated pool of 60 enemy bullet meshes (`_enemyBulletPool`) — eliminates per-shot GC pressure
- §2.5: Minimap redraws throttled to 15 fps via `THREE.Clock` timer
- §2.6: Module-level scratch vectors `_sv1`–`_sv3`, `_camOffset`, `_lookAt`, `_wp` eliminate hundreds of per-frame allocations
- §3.1: Named constants for all tuning values (`TARGET_FPS`, `NOTIF_SLOT_HEIGHT`, `MINIMAP_VIEW_RANGE`, etc.)
- §3.2: `spawnEnemyBullet(fromPos, targetPos)` deduplicates bullet-creation code
- §3.3: `finaliseBase(bm, startIdx, arr, bonusXp)` shared tail logic for all spawners
- §3.4: `CHAIN_PATTERNS` + `spawnChain()` deduplicates collectible/hoop chain spawners
- §3.5: `destroyLabel(label)` used consistently on every unit removal path
- §3.6: `THREE.Clock` delta-time loop; all movement and cooldowns multiply by `dt`
- §4.2: Torus geometry disposed on marker pickup (GPU texture leak fix)
- `disposeGroup(obj)` helper traverses and disposes all mesh geometry/materials on unit destruction
- Shared `_playerBulletGeo` + `_playerBulletMat` + `_playerBulletPool` for player bullets

### Features
- Airborne squadrons: **Hover Wing** (helicopters + balloons) and **Strike Wing** (fighters + tankers + AC-130) tracked via `baseMarkers`, visible on minimap as triangles
- **N key**: toggle wing trails visibility

---

## [0.1.0] — Initial release

- Three.js browser flight combat game
- Player jet with pitch/roll/yaw controls, speed control, bullets and bombs
- Ground units: tanks, turrets, trucks, airports, destroyers, carriers, hangars
- Air enemies: logical multi-part fighter planes
- Obstacles: pillars, stalactites/stalagmites, torus rings
- Collectibles and hoop chains
- Named base markers (Airbases, Forward Bases, Carrier Groups, Destroyer Squadrons)
- Minimap with compass, conquest panel, kill notifications
- XP / level-up system with damage multiplier
- Debug collision box overlay (B key)
- Wing trails (N key)
