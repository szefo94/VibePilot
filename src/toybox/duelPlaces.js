/**
 * What each Toybox boss does with his room in hardmode: two feats of combat/feats.js, hung on furniture that really stands there.
 *
 *   { kind, at | near, behind, say, name, color, y, down, high }
 *     at       the things: ids of the map's solids (the spot just above them), or [x, y, z] with y from the floor; none: the boss himself
 *     near     [prefix, n]: the n solids nearest to him whose id begins so (the valley of the raid, the desert)
 *     behind   cover: ids of solids that are good to hide behind (others count as well)
 *     y        floor: how high it fills up, from the floor; `down`: from the ceiling down to there
 *     say      the line on the HUD: what to do, with the thing's name       name: what is written on a mark or a helper
 *   The first is learnt in his first phase, the second in the next; then they take turns (sim/duel.js featAt).
 *
 * A feat should come out of the room: the pots boil over, the tap short-circuits the toaster, the moths come out of the trunk.
 * Pure data: tests/duel.mjs. That every thing is there, and can be reached: tests/hardmode-browser.mjs.
 */
const f = o => Object.freeze(o), FIRE = 0xff7a2a, WATER = 0x5ac8ff, VOLT = 0x9ad8ff, DUST = 0xd8b07a, WHITE = 0xf2f2ff, GREEN = 0x8ae05a, PINK = 0xff7ab8, GOLD = 0xffcf4a, VIOLET = 0xb07aff;
const cover = (say, behind, color = GOLD, more) => f({ kind: 'cover', say, behind, color, ...more });
const lure = (say, at, name, color = GOLD) => f({ kind: 'lure', say, at, name, color });
const feed = (say, at, name, color = VOLT, more) => f({ kind: 'feed', say, at, name, color, ...more });
const wires = (say, at, color = VOLT, more) => f({ kind: 'wires', say, at, color, ...more });
const jets = (say, at, color = FIRE, more) => f({ kind: 'jets', say, at, color, ...more });
const floor = (say, y, color = WHITE, more) => f({ kind: 'floor', say, y, color, ...more });
const sweep = (say, at = [], color = GOLD) => f({ kind: 'sweep', say, at, color });
const pull = (say, at = [], color = VIOLET) => f({ kind: 'pull', say, at, color });
const helpers = (say, at, name, color = GOLD, more) => f({ kind: 'helpers', say, at, name, color, ...more });

export const FEATS_OF = f({
    // The attic bedroom, the sandbox, the playground, the gamer's bedroom
    jack: [lure('Get the block gate between you and Jack: his blow will bring it down on him', [[0, 206, 40]], 'Block gate'), sweep('The ceiling lamp swings round: over the beam or under it', [[0, 400, -100]])],
    monkey: [cover('A deafening clash is coming: hide behind the bunk bed or the desk', ['bunk.lowMattress', 'bunk.highMattress', 'desk.drawers', 'tunnel.west', 'shelf.books.0'], PINK), helpers('Wind-up mice run out of the shelf and the drum to wind him up: shoot them', [[-300, 185, 390], 'drum', [-300, 330, 390]], 'Wind-up mouse', 0xb8b8c8)],
    digger: [jets('Sand bursts out of the castle towers: keep away from them', ['castle.tower.0', 'castle.tower.1', 'castle.tower.2', 'castle.tower.3', 'castle.keep', 'pipe.top'], DUST), lure('Get the tin bucket between you and the digger: it will tip over him', ['bucket', 'can'], 'Bucket')],
    mole: [floor('He stirs up the sand: climb above the castle walls', 150, DUST), helpers('Little moles crawl out of the molehills to help him: shoot them', ['mound.0', 'mound.1', 'mound.2', 'mound.3'], 'Little mole', 0x8a6a5a)],
    queen: [helpers('Her nurses bring her jelly out of the tyres: shoot them down', ['tyre.0.3', 'tyre.1.3', 'tyre.2.3', 'seesaw.foot'], 'Nurse wasp', GOLD), wires('Threads of honey between the climbing frame, the swing and the slide: do not touch them', [[70, 300, 440], [230, 330, 210], [330, 250, -300], [-430, 370, 155]], GOLD)],
    kite: [lure('Get the swing between you and the kite: its line will tangle in it', [[410, 330, 270], [-40, 285, 330]], 'Playground swing'), pull('The wind blows into the merry-go-round: fly away from it', [[330, 150, -300]], WHITE)],
    vacuum: [pull('He sucks in everything: fly away from him', [], DUST), floor('He blows out all his dust: stay above the bed', 215, DUST)],
    drone: [wires('Racing gates of laser light: do not cross the lines', [[-330, 400, 0], [330, 330, -330], [300, 420, 380], [-280, 460, 420]], 0xff4a6a), feed('He draws power from the PC, the amplifier and the console: shoot them', ['pc', 'amp', 'shelf.console'], 'Power')],
    // Rooms of the house
    duck: [jets('Hot water shoots out of the taps and the shower: keep away from them', [[60, 40, 382], [-340, 240, 355], [440, 240, -150], [250, 254, -430], [-486, 154, -240], [200, 40, 200]], WATER, { high: 640 }), floor('Hot steam fills the bathroom: fly above the washbasin', 290, WHITE)],
    bat: [cover('Lightning is about to strike: hide behind the chimney or the wardrobe', ['chimney', 'wardrobe', 'trunk', 'clock', 'armchair'], VOLT), helpers('Moths fly out of the trunk and the cartons, and he drinks their dust: shoot them', ['trunk', 'carton.b', 'cage', 'wardrobe'], 'Moth', 0xc8b89a)],
    drill: [feed('He draws power from the charger, the saw and the radio: shoot them', ['charger', 'saw.head', 'bench.radio'], 'Power'), lure('Get the vice between you and the Driller: it will jam his bit', ['vice', 'glue'], 'Vice')],
    mixer: [cover('A cloud of flour is about to burst: hide behind the fridge or under the table', ['fridge', [150, 130, -60], [-150, 130, -160]], WHITE), floor('Steam from the pots fills the kitchen: stay above the counter', 320, WHITE)],
    toaster: [lure('Get the kettle or the tap between you and the Toaster: water does not agree with it', ['kettle', 'tap'], 'Water', WATER), jets('Flames shoot up from the pots on the stove: keep away', ['pot0', 'pot1', 'pot2', 'kettle', [0, 256, -110], [180, 256, -150]], FIRE)],
    magpie: [helpers('Sparrows fly in through the windows with shiny things for her: shoot them', [[-500, 400, 60], [-120, 400, 480], [500, 400, -160]], 'Sparrow', 0xa08060), cover('She beats up a storm of leaves: hide behind the trunk', ['trunk', 'bed', 'shelf.crates', 'chest'], GREEN)],
    globe: [pull('The Globe has a gravity of its own: fly away from it', [], WATER), wires('Meridians stretch across the classroom: do not touch them', [[-300, 480, 40], [300, 480, 40], [500, 440, -400], [-520, 400, -200]], WATER)],
    stapler: [feed('He loads from the books, the cabinet and the satchel: shoot his supplies', ['teacher.books', 'cabinet', 'satchel'], 'Staples', WHITE), cover('He fires all his staples at once: hide behind the cabinet or a desk', ['cabinet', 'desk.0.l', 'desk.1.r', 'bones', 'teacher.books'], WHITE)],
    claw: [lure('Get a shop lamp between you and Mister Grabski: it will crash down on him', [[-335, 610, -30], [95, 610, -50]], 'Shop lamp'), helpers('Coins roll out of the till and the shelves to pay for his next go: shoot them', ['till', 'table.1.toys', 'stage.toys'], 'Coin', GOLD)],
    pleco: [jets('Bubbles burst out of the caves and the chest: keep out of their columns', ['jet', 'cave.0', 'cave.1', 'chest', 'jug', 'diver'], WATER), pull('He has turned the filter up: swim away from its intake', [[590, 330, 332]], WATER)],
    // Space
    titan: [feed('He draws power from the television, the lamp and the speaker: shoot them', ['tv', 'lamp.shade', 'speaker'], 'Power'), cover('He is about to burst with everything he has: hide behind the sofa or the bookcase', ['sofa.back', 'case', 'armchair.back', 'chair.l.back', 'chair.r.back'], FIRE)],
    mother: [sweep('Her searchlight turns: over the beam or under it', [], GREEN), feed('She sucks light out of the garden lanterns: put them out', ['lantern.0', 'lantern.1', 'lantern.2'], 'Lantern', GREEN)],
    nova: [sweep('The projector throws two beams through the dome: over them or under them', [[0, 370, 0]], VIOLET), pull('The Sun has become a black hole: fly away from the middle', [[0, 440, 0]], VIOLET)],
    // Tanks
    crusher: [cover('He revs up for a shock wave: park behind the houses or the books', ['books.-1', 'books.1', 'house.school', 'house.cinema', 'house.fire', 'encyclopedia'], FIRE), jets('The rug catches fire at the crossings: do not stop there', [[-480, 4, 90], [-160, 4, 90], [160, 4, 90], [480, 4, 90], [-480, 4, 330], [-160, 4, 330], [160, 4, 330], [480, 4, 330], [-160, 4, -200], [160, 4, -200]], FIRE)],
    nutcracker: [lure('Get the fire station or the hotel between you and the Nutcracker: it will fall on him', [[-370, 60, 450], [268, 60, 450], [-268, 60, 210]], 'House'), helpers('Nuts roll out of the houses to patch him up: shoot them', [[-375, 30, 330], [262, 30, 330], [0, 30, 560]], 'Nut', 0xb07a3a)],
    bison: [cover('He blows out burning chaff: park behind the granary or the oak', ['granary', 'silo', 'oak', 'tyres', 'barn.side.1', 'barn.side.-1'], FIRE), jets('The stubble is burning: drive between the fires', [[430, 4, 560], [250, 4, 640], [560, 4, 760], [330, 4, 820], [80, 4, 760], [-120, 4, 640], [640, 4, 560], [-40, 4, 880]], FIRE)],
    fennec: [cover('A wall of sand is coming: park behind a rock', [], DUST, { nearBehind: ['rock', 8] }), helpers('Scarabs crawl out of the rocks to bring him water: shoot them', [], 'Scarab', 0x4a9a8a, { near: ['rock', 4] })],
    barista: [feed('He sweetens himself from the sugar bowls: shoot them', [[-200, 46, 220], [330, 46, 150], [-60, 46, -130]], 'Sugar', WHITE), jets('Boiling coffee bursts out of the floor: keep moving', [[-300, 4, 300], [0, 4, 300], [300, 4, 300], [-300, 4, 0], [0, 4, 40], [300, 4, -60], [-300, 4, -400], [0, 4, -400], [300, 4, -500]], 0xc88a4a)],
    // On, under and over the water
    wobbler: [lure('Get the jetty or the rowing boat between you and the Wobbler: its line will tangle', [[0, 420, -640], [-370, 390, -470]], 'Jetty'), helpers('Little fish leap from the rocks to free its hooks: shoot them', ['islet.0', 'islet.1', [0, 330, 200]], 'Little fish', WATER)],
    lantern: [cover('Her lamp is about to flash: hide behind a pillar', ['pillar.0', 'pillar.1', 'pillar.2', 'pillar.3', 'pillar.4', 'pillar.5', 'pillar.6', 'hull', 'bell'], GOLD), pull('The current drags you to her mouth: swim away', [], WATER)],
    glove: [wires('He stretches his threads between the pillars: do not touch them', [[-480, 300, -240], [150, 320, -640], [560, 300, 20], [-660, 340, 180]], WHITE), lure('Get the wreck or the swan between you and the Glove: his fingers will catch in it', ['hull', 'swan'], 'Wreck')],
    beaver: [helpers('Young beavers swim over with fresh sticks: shoot them', [], 'Young beaver', 0x9a6a3a, { near: ['stone', 4] }), jets('Water bursts up between the stones: steer round it', [], WATER, { near: ['stone', 6], low: true })],
    // By helicopter, and in the tower
    general: [helpers('Nuts roll out of the presents to mend him: shoot them', ['gift.big', 'gift.flat', 'basket', 'musicbox'], 'Walnut', 0xb07a3a), cover('He fires a salute with all his guns: hide behind the tree, the clock or an armchair', ['tree1', 'clock', 'armchair.back', 'chimney', 'curtain.l', 'sideboard'], FIRE)],
    dancer: [feed('The candles dance for her: put them out', [[-20, 230, 540], [-560, 345, 60], [120, 226, -500]], 'Candle', FIRE), sweep('The chandelier turns with her: over the beam or under it', [[40, 520, 30]], PINK)],
    wheel: [jets('Fireworks go off on the roofs of the stalls: keep away from them', ['toys.roof', 'hearts.roof', 'bagels.roof', 'candy.roof', 'gallery.roof', 'merry.cupola'], PINK), sweep('The Wheel throws two beams across the fair: over them or under them', [[230, 262, -340]], PINK)],
    cuckoo: [cover('The great bell is about to toll: hide behind the angel or the organ', ['angel', 'organ', 'wardrobe', 'crates', 'bell'], GOLD), wires('Sunlight cuts through the windows: do not touch the shafts', [[430, 440, 0], [-430, 200, -300], [430, 440, 400], [-430, 200, 100]], GOLD)],
    // High fantasy
    king: [feed('The beacons in the field burn for him again: put them out', ['beacon.0', 'beacon.1', 'beacon.2'], 'Beacon', FIRE), cover('His sword is about to come down on the whole field: hide behind a tower, the ruins or the mill', ['spire.0', 'spire.1', 'bastion.0', 'bastion.1', 'ruin.0', 'ruin.2', 'mill', 'gate.house'], WHITE)],
    frost: [helpers('Snowballs roll down from the towers and freeze on to him: shoot them', [], 'Snowball', WHITE, { near: ['tin.tower', 4] }), cover('A blizzard is coming: hide behind the keep or a tower', ['keep'], VOLT, { nearBehind: ['tin.tower', 6] })],
    nightcap: [feed('He draws his dreams out of the camp towers: wake them with a shot', [], 'Dream', VIOLET, { near: ['tin.tower', 3] }), pull('Sleep draws you to his pillow: fly away from him', [], VIOLET)],
    rogal: [lure('Get the totem or the drum tower between you and the Khan: it will fall on him', ['totem', 'drum.tower'], 'Totem'), jets('The drums burst into flames: keep away from the towers', [], FIRE, { near: ['drums.tower', 6] })],
    stove: [jets('Embers burst out of the drum towers: keep away from them', [], FIRE, { near: ['drums.tower', 6] }), pull('He draws in air for his fire: fly away from his door', [], FIRE)],
    archimoth: [feed('He eats the light of the glowing mushrooms: shoot them out', [], 'Glow', GREEN, { near: ['mushroom', 3] }), cover('The dust of his wings is about to fill the valley: hide behind the World Tree or a root', ['tree', 'tree.foot.0'], VIOLET, { nearBehind: ['root', 8] })],
});
/**
 * How many times his usual strength each has in hardmode (not named: 2), and on top of that half of every hit stops at his guard. Set so that a scripted pilot who
 * neither dodges nor breaks guards needs one and a half to four times as long as in the normal mode (tests/hardmode-browser.mjs --only=bench); a good player is quicker.
 */
export const TOUGH = f({
    duck: 1.5, bat: 1.5, drill: 1.5, titan: 1.4, wobbler: 1.5, barista: 1.5, king: 1.6, queen: 1.8, mother: 1.8, frost: 1.8,
    magpie: 4, nova: 3.5, lantern: 4, general: 4, beaver: 3.5, pleco: 3.5, cuckoo: 3.5,
});
