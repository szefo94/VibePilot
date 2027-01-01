/**
 * What the start menu says about each Toybox place (ui/startFlow.js), beside the steps and the results of catalog.js.
 *
 *   about   what it is, in a sentence or two
 *   foe     against whom: the usual crowd, then the boss; where the boss is drawn (draw.js), both of them
 *   rides   what is flown or driven there, in the order it comes: ids of ui/craftIcons.js
 *
 *   placesOf(ride)     where that is flown or driven · rideStars(ride)   the most stars earned in one of those places: what opens its trinkets
 *
 * A new place needs an entry here: tests/toybox.mjs asks for one, and compares `rides` with the vehicles of the map's stages.
 */
import { PLACES, bestOf } from './catalog.js';

/**
 * How hard a place is to understand and to fly for a child of about eight: 1 easy, 2 in between, 3 hard (many rules at once, driving
 * backwards, or it can be lost). An estimate from reading and flying them all, not yet tried with children: correct it freely.
 */
const EASY = ['room', 'playground', 'gamer', 'classroom', 'stream'], HARD = ['sandbox', 'pastry', 'hillfort', 'garden', 'rug', 'railway', 'snow', 'pond', 'scrap', 'birthday', 'fossil', 'wheat', 'barn', 'desert', 'deep', 'cafe', 'belfry', 'whitebell', 'raid'];
export const levelOf = id => (EASY.includes(id) ? 1 : HARD.includes(id) ? 3 : 2);
/** The places from the easiest on, otherwise in their order. */
export const byLevel = () => [1, 2, 3].flatMap(n => PLACES.filter(p => levelOf(p.id) === n));
export const BRIEFS = Object.freeze({
    room: { rides: ['jet'], foe: 'Tin soldiers, then Jack-in-the-Box or the cymbal monkey', about: 'A toy-sized dogfight under the roof: between the bunk bed, the desk and a gate made of blocks.' },
    sandbox: { rides: ['tank', 'jet'], foe: 'A wind-up convoy and tin soldiers, then the toy digger or the mole', about: 'By tank you hold a sand castle and build turrets round it, then you take the plane against whoever broke the wall down. The castle can be lost.' },
    playground: { rides: ['jet'], foe: 'Wasps or ants, then the wasp queen or the dragon kite', about: 'A race between slide, tyres and swings, until spilt jam brings trouble.' },
    gamer: { rides: ['jet'], foe: 'Pixel invaders, then the robot vacuum or the racing drone', about: 'You feed the console its cartridges, and the game climbs out of the screen into the room.' },
    bathroom: { rides: ['jet'], foe: 'A tin pirate fleet and Admiral Quack, a rubber duck with guns', about: 'Turn on the taps, and the pirates of the bath set sail and fight.' },
    attic: { rides: ['jet'], foe: 'Moths, and Count Brolly, the umbrella bat', about: 'A dark attic in a thunderstorm. Bring the light back: in the dark nothing hurts the Count.' },
    workshop: { rides: ['jet'], foe: 'Screw drones and the Driller in his steel shell', about: 'A chain of machines: the fuses bring the power back, the power charges a battery, the train takes it to the crane, and the crane gets at whoever hides on the bench.' },
    kitchen: { rides: ['jet'], foe: 'Flying pierogi, then the Mixer or the Toaster', about: 'Everything on the stove boils over at once. Clear the steam, save the soups and pull the plug.' },
    treehouse: { rides: ['jet'], foe: 'Ants, hornets and paper planes, then the Magpie', about: 'A fort in the branches to defend: ladder up, bell rung, and three stolen treasures to win back.' },
    classroom: { rides: ['jet'], foe: 'The clock, then the Globe or the Stapler', about: 'Two laps through the hoops before the bell. The faster you are, the weaker the boss.' },
    fort: { rides: ['cardboard'], foe: 'Martians from the television, then Titan 3000, a toy robot', about: 'Friday night in the living room: build a rocket out of rubbish and get it off the ground.' },
    garden: { rides: ['firefly'], foe: 'Flying saucers made of teacups, then the Mother Saucer', about: 'You play a tune to a star on glass bottles. Somebody answers, and they have come for the cows.' },
    planetarium: { rides: ['shuttle'], foe: 'Meteors, then Professor Nova, the old projector', about: 'Set the planets going one by one, and guard them when the show gets out of hand.' },
    rug: { rides: ['tank'], foe: 'Wind-up tanks, then the Crusher or the Nutcracker', about: 'A tank battle on a rug with streets: flank them, bank your shells and win the toy town back.' },
    wheat: { rides: ['combine', 'tractor', 'excavator', 'firetruck'], foe: 'Fire in the wheat, then Lady Midday', about: 'The wheat is on fire, and there are no guns. Take away what the fire feeds on: with a mown and ploughed belt, with a ditch full of water, and with wet straw. The first three stages can be lost.' },
    roztocze: { rides: ['combine', 'tractor', 'cyclops'], foe: 'Nobody: only the storm that comes up over the hills', about: 'One day of harvest between the hills and the kurgans of Roztocze, with no guns and no boss. Mow the wheat and empty the tank into the horse-drawn wagon, press the straw into bales, and load them with the tractor or the Cyclops. Nothing here can be lost.' },
    railway: { rides: ['train'], foe: 'Two mice on a handcar, then the Late One, a black express without a driver', about: 'Grandpa\'s model railway in the cellar, and no guns: gas, brake, and points to throw behind you. The Late One has been behind time for years.' },
    snow: { rides: ['plough'], foe: 'Five snowmen with snowballs, then Mister Drift, who eats snow and grows', about: 'The first morning of the winter holidays, and no guns: you clear the estate with a snow plough. What you push away does not vanish, it lies there until the end.' },
    pond: { rides: ['hovercraft'], foe: 'A flock of plush penguins, then the pike, who has every reason to be cross', about: 'A winter evening on a frozen pond, and something large under the ice. No guns, only a hovercraft with a blower that points backwards: he glides, he hardly brakes, and whatever is to fly has to lie behind him.' },
    camp: { rides: ['firetruck'], foe: 'Sparks in the dry grass, then the Bonfiend, whom nobody put out', about: 'A scout camp by the lake. Everybody is asleep, and the campfire has got up. No guns, only a fire engine: fire creeps through dry grass and stops where it is wet.' },
    clinic: { rides: ['ambulance'], foe: 'Six kinds of germs with habits of their own, then Baron Fever, shivering at 41 degrees', about: 'A winter cold has swept through the nursery, and there are no guns. Drive an ambulance, put up aid stations where the roads of the germs meet, close and open their gates, and cure Baron Fever with the right remedies in the right order.' },
    hillfort: { rides: ['ballista'], foe: 'A legion of tin and bottle caps, then Legate Blaszak in the Great Tortoise', about: 'Autumn in the orchard. Chestnut men hold a round village in the middle of a winding road, and a legion marches along it. Put up five kinds of towers between the lanes with your acorns, make them stronger, and drive a ballista to help where they are not enough.' },
    scrap: { rides: ['crane'], foe: 'Three hedgehogs of nails, then Klamot, a hundred kilos of odd parts on two legs', about: 'The gate of the scrapyard opens at three hundred kilos, and there are only two hundred. No guns, only a crane with a magnet: the load swings, and flies on when you let go.' },
    pastry: { rides: ['roller'], foe: 'Blisters in the dough, then Zakwas, who has stood by the warm stove for three days', about: 'A winter evening on Grandma\'s pastry board. No guns, only a tin road roller: the slower he goes, the flatter it gets, but yeast dough rises again. What he rolls thin enough becomes gingerbread men, and they help.' },
    birthday: { rides: ['squad'], foe: 'Jelly bears behind a wall of wafers, then Marshal Marzipan on his cake', about: 'The party was a week ago, and the cake is still under guard. You command a squad of tin soldiers with a catapult made of a teaspoon: throw sugar, send your men where hands are needed, and call them back in time.' },
    yard: { rides: ['bintruck'], foe: 'Rats on skateboards, then the Sack, not taken out since Christmas', about: 'Five in the morning in the yard of an old tenement house. No guns, only a garbage truck: she presses what is in the bins into cubes and shoots them, the last one first. Paper flies far, metal smashes, peel draws the rats.' },
    blocks: { rides: ['wrecker'], foe: 'The Scraper, who must not sleep because somebody might be taller', about: 'A whole town of building blocks has to go back into its chest before Monday. No guns, only a wrecking crane with a steel ball: walls break, storeys give way, towers topple onto their neighbours.' },
    fossil: { rides: ['excavator'], foe: 'Three ant lions in their funnels, then the Gypsosaur, all summer in plaster', about: 'A dig-out-a-dinosaur kit, forgotten in the garden all summer, and no guns: only an excavator. Every hole and every heap stays, and is good for something later on.' },
    barn: { rides: ['tank'], foe: 'Scarecrows and crows, then the Bison, a combine harvester', about: 'Roll bales through a straw maze, bring the grain in, and lure the combine out with it.' },
    billiards: { rides: ['ram'], foe: 'Kostek, a ram of pressed straw, who learns as you win', about: 'Eight-ball in the farmyard, with the farm\'s ram for a cue: he takes a run-up and butts the white. The rules are told as you play, and nobody shoots at you.' },
    snooker: { rides: ['ram'], foe: 'Kostek, a ram of pressed straw, who learns as you win', about: 'Snooker with fifteen reds on a meadow by lantern light, with the farm\'s ram for a cue. Reds and colours in turn, and the rules are told as you play.' },
    hockey: { rides: ['hovercraft'], foe: 'Mrozek and Szron, two blue hovercraft who learn as you win', about: 'Two against two on the rink behind the school, with Iskra at your side. Take the puck along on your bumper, pass it to Iskra or shoot it into the blue goal, and mind the rivals: they catch passes and take the puck from you. Nobody is hurt, and nothing breaks.' },
    desert: { rides: ['tank'], foe: 'Enemy tanks in the dust, then the Fennec, a command tank with big ears', about: 'Lead three friendly tanks through a sandstorm: hold a well, raid a fuel dump, and find out where the storm comes from.' },
    lake: { rides: ['sub', 'boat', 'jet'], foe: 'Crayfish and paper boats, then the Wobbler, a fishing lure', about: 'One lake, three ways across it: dive for the parts of a seaplane, tow it out, and take off.' },
    deep: { rides: ['sub'], foe: 'A moray made of a sock, then Madame Lantern or Professor Glove', about: 'A slow, dark dive by sonar: find lost toys by ear and bring them to the diving bell.' },
    stream: { rides: ['boat'], foe: 'Beaver apprentices, then the Master Beaver on his dam', about: 'Ride the current after the storm with frogs and ducklings on board, up to a dam without a permit.' },
    christmas: { rides: ['heli'], foe: 'Angry baubles and flying sparks, then General Nut or the cat', about: 'Christmas Eve by rescue helicopter: with a hook and a bucket over the laid table, until the first star hangs.' },
    cafe: { rides: ['heli', 'tank', 'jet'], foe: 'Sugar monsters and ants, then the Barista, an espresso machine on legs', about: 'Deliver coffee, then defend the sugar castle with turrets. The castle can be lost.' },
    toyshop: { rides: ['rocket'], foe: 'Price guns and Mister Grabski, the claw machine', about: 'Wake the shop up neon sign by neon sign, and free three robots who will hold the boss for you.' },
    aquarium: { rides: ['sub'], foe: 'Snails and a pufferfish, then Mr Pleco, the caretaker', about: 'Clear the green water, free Sir Swordtail and his fish, and give the caretaker something better to do.' },
    belfry: { rides: ['jet'], foe: 'Pigeons, pendulums and Her Punctuality, the cuckoo', about: 'Get a clock going that has stood still for a hundred years. Then wind it on: the boss only comes out when it strikes.' },
    fair: { rides: ['heli'], foe: 'Clay rooster whistles and the Devil\'s Wheel', about: 'A village fair before mass is over: runaway balloons, a merry-go-round without fuses and a stall on fire.' },
    whitebell: { rides: ['wyvern'], foe: 'The defenders of the city, then the First King of stone', about: 'You are the dark rider this time: put out the beacons, bring the ram to the gate and break the white city.' },
    raid: { rides: ['gryphon'], foe: 'Moth-eaten toys from the old wardrobe, their four captains, and Archimoth', about: 'Ride a gryphon beside three camps in one long valley, wave after wave, up to the tree where every night lamp shines. A camp can fall.' },
    field: { rides: ['tractor', 'combine', 'loader'], foe: 'Three moles, wild boars and one enormous Turnip', about: 'A calm day on grandpa\'s farm, with no guns at all: plough, bring in the wheat, pull the neighbours out of the mud.' },
});
export const placesOf = ride => PLACES.filter(p => BRIEFS[p.id]?.rides.includes(ride));
export const rideStars = ride => Math.max(0, ...placesOf(ride).map(p => bestOf(p.id)?.stars ?? 0));
