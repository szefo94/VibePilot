/**
 * The Toybox's story, "The Broken Lullaby", as a road (the menu needs it too: pure data). What is said on it is in script.js.
 *
 * ROUTE[id]   { title, part: 0 … 3 (PARTS), side: not on the main road, from: the chapter a side leaves,
 *               next: the chapter the main way out leads to, null at the end,
 *               exits: { place: { at: [x, y above the floor, z], r, door } }: where the hidden ways are, the main one first; door: what marks it, where
 *                      the place has nothing of its own to look at (doors.js),
 *               water: how high it stands, where one falls into it on arrival (arrive.js),
 *               gain: what the boss gives up (PIECES), guest: { name, dish }: who comes to supper for it, from a side (eleven of them have one) }
 * ORDER       every chapter, each side after the one it leaves · MAIN  the main road
 * PIECES      the parts of the music box in the order they are found; a tooth has its `note`, as a pitch class (0 = C)
 */
export const PARTS = Object.freeze(['Nobody can sleep', 'Seven teeth', 'Time moves on', 'The empty place']);
export const PIECES = Object.freeze({
    spring: { name: 'the spring' }, cylinder: { name: 'the cylinder' },
    g: { name: 'tooth G', note: 7 }, d: { name: 'tooth D', note: 2 }, b: { name: 'tooth B', note: 11 }, e: { name: 'tooth E', note: 4 }, a: { name: 'tooth A', note: 9 }, c: { name: 'tooth C', note: 0 }, fis: { name: 'tooth F sharp', note: 6 },
    key: { name: 'the key' }, box: { name: 'the box itself' },
});
const guest = (name, dish) => ({ name, dish });

export const ROUTE = Object.freeze({
    room: { title: 'The tune that broke off', part: 0, next: 'rug', gain: 'spring', exits: { rug: { at: [130, 70, 595], r: 40, door: { kind: 'hole', at: [130, 0, 648], ry: Math.PI } }, aquarium: { at: [385, 16, -545], r: 38, door: { kind: 'leak', at: [385, 0, -545], ry: 0.12, glow: 0x6ad8e8 } } } },
    aquarium: { title: 'The green soup', part: 0, side: true, from: 'room', next: 'rug', guest: guest('MR PLECO', 'mushroom soup'), water: 620, exits: { rug: { at: [90, 85, 0], r: 44 } } },
    rug: { title: 'A march played backwards', part: 0, next: 'sandbox', gain: 'cylinder', exits: { sandbox: { at: [200, 14, 660], r: 40, door: { kind: 'slit', at: [200, 0, 690], ry: Math.PI } }, birthday: { at: [430, 14, 655], r: 38, door: { kind: 'cloth', at: [430, 0, 696], ry: Math.PI, glow: 0xffd8a0 } } } },
    birthday: { title: 'The wish nobody made', part: 0, side: true, from: 'rug', next: 'sandbox', exits: { sandbox: { at: [-440, 14, 548], r: 46 } } },
    sandbox: { title: 'The first tooth', part: 1, next: 'workshop', gain: 'g', exits: { workshop: { at: [-480, 40, -250], r: 44, door: { kind: 'pit', at: [-480, 0, -250] } }, bathroom: { at: [-450, 55, 200], r: 40 } } },
    bathroom: { title: 'The Admiral\'s last watch', part: 1, side: true, from: 'sandbox', next: 'workshop', guest: guest('ADMIRAL QUACK', 'herring in oil'), exits: { workshop: { at: [250, 124, -500], r: 42 } } },
    workshop: { title: 'Grandpa\'s drawing', part: 1, next: 'kitchen', gain: 'd', exits: { kitchen: { at: [-545, 80, -230], r: 42 }, barn: { at: [665, 70, -40], r: 40, door: { kind: 'hole', at: [718, 0, -40], ry: -Math.PI / 2 } }, desert: { at: [420, 70, -545], r: 40, door: { kind: 'hole', at: [420, 0, -598], glow: 0xffc070 } } } },
    desert: { title: 'The column that lost its way', part: 1, side: true, from: 'workshop', next: 'kitchen', exits: { kitchen: { at: [710, 20, 2800], r: 46, door: { kind: 'pit', at: [710, 6, 2800], glow: 0xffd8a0 } } } },
    barn: { title: 'The harvest that never ends', part: 1, side: true, from: 'workshop', next: 'kitchen', guest: guest('THE BISON', 'kutia, and hay for under the tablecloth'), exits: { kitchen: { at: [250, 14, -70], r: 44 }, field: { at: [-640, 14, 860], r: 44 } } },
    field: { title: 'She who sleeps in the ground', part: 1, side: true, from: 'barn', next: 'kitchen', exits: { kitchen: { at: [250, 14, -570], r: 48 }, wheat: { at: [-560, 14, 330], r: 44, door: { kind: 'pit', at: [-560, 0, 330], glow: 0xffb040 } } } },
    wheat: { title: 'Nobody rested at noon', part: 1, side: true, from: 'field', next: 'kitchen', exits: { kitchen: { at: [-404, 14, -540], r: 46 }, roztocze: { at: [300, 14, 420], r: 44, door: { kind: 'pit', at: [300, 0, 420], glow: 0x7fb4ff } } } },
    roztocze: { title: 'Lights on the kurgan', part: 1, side: true, from: 'wheat', next: 'kitchen', exits: { kitchen: { at: [250, 72, 10], r: 52 }, hillfort: { at: [560, 14, -500], r: 44, door: { kind: 'pit', at: [560, 0, -500], glow: 0xe0a050 } } } },
    hillfort: { title: 'Nobody signed the order', part: 1, side: true, from: 'roztocze', next: 'kitchen', exits: { kitchen: { at: [-600, 14, -560], r: 46, door: { kind: 'pit', at: [-600, 0, -560], glow: 0xffc070 } } } },
    kitchen: { title: 'The open window', part: 1, next: 'treehouse', exits: { treehouse: { at: [-590, 430, 60], r: 44 }, playground: { at: [600, 60, 362], r: 40, door: { kind: 'hole', at: [638, 0, 362], ry: -Math.PI / 2, glow: 0xffa040 } }, pastry: { at: [440, 60, -366], r: 40, door: { kind: 'hole', at: [468, 0, -366], ry: -Math.PI / 2, glow: 0xff8030 } } } },
    pastry: { title: 'The dough that would not lie still', part: 1, side: true, from: 'kitchen', next: 'treehouse', exits: { treehouse: { at: [-110, 14, 400], r: 46 }, clinic: { at: [360, 14, 390], r: 42, door: { kind: 'pit', at: [360, 0, 390], glow: 0x52e0a0 } } } },
    clinic: { title: 'Thirty-six and six', part: 1, side: true, from: 'pastry', next: 'treehouse', exits: { treehouse: { at: [-260, 14, 600], r: 46 } } },
    playground: { title: 'Jam for the Queen', part: 1, side: true, from: 'kitchen', next: 'treehouse', guest: guest('WASP QUEEN', 'gingerbread with jam'), exits: { treehouse: { at: [-560, 90, -430], r: 44 }, fossil: { at: [620, 45, 420], r: 40, door: { kind: 'pit', at: [620, 0, 420], glow: 0xffd890 } } } },
    fossil: { title: 'He who was to be dug out by Sunday', part: 1, side: true, from: 'playground', next: 'treehouse', exits: { treehouse: { at: [-470, 14, -420], r: 46 } } },
    treehouse: { title: 'Three treasures', part: 1, next: 'stream', gain: 'b', exits: { stream: { at: [-250, 30, -360], r: 40 }, garden: { at: [335, 230, 60], r: 36 } } },
    garden: { title: 'Somebody knows the tune', part: 1, side: true, from: 'treehouse', next: 'stream', guest: guest('THE MOTHER SAUCER', 'pierogi'), exits: { stream: { at: [430, 85, 290], r: 44 } } },
    stream: { title: 'A nail in the dam', part: 1, next: 'lake', gain: 'e', exits: { lake: { at: [690, 38, -880], r: 64 } } },
    lake: { title: 'What the flood took', part: 1, next: 'belfry', gain: 'a', exits: { belfry: { at: [-370, 395, -470], r: 44 }, deep: { at: [-160, 358, 240], r: 40, door: { kind: 'whirl', at: [-160, 331, 240], glow: 0xd8f4ff } }, camp: { at: [480, 400, 500], r: 44, door: { kind: 'smoke', at: [480, 331, 500], glow: 0xff9a40 } } } },
    camp: { title: 'The one nobody put out', part: 1, side: true, from: 'lake', next: 'belfry', exits: { belfry: { at: [-420, 14, -128], r: 46 } } },
    deep: { title: 'Those who stayed below', part: 1, side: true, from: 'lake', next: 'belfry', guest: guest('MADAME LANTERN', 'glowing cranberry jelly'), exits: { belfry: { at: [0, 48, 600], r: 44 } } },
    belfry: { title: 'A hundred years of the same evening', part: 2, next: 'classroom', gain: 'c', exits: { classroom: { at: [0, 650, 520], r: 44 }, fair: { at: [0, 45, -400], r: 40, door: { kind: 'pit', at: [0, 0, -400], glow: 0xff8ac0 } } } },
    fair: { title: 'The last fair of the summer', part: 2, side: true, from: 'belfry', next: 'classroom', guest: guest('THE DEVIL\'S WHEEL', 'a string of pretzels'), exits: { classroom: { at: [-495, 70, 250], r: 48 }, scrap: { at: [690, 45, 160], r: 40, door: { kind: 'pit', at: [690, 0, 160], glow: 0x8ad8ff } } } },
    scrap: { title: 'He who fitted in nowhere', part: 2, side: true, from: 'fair', next: 'classroom', exits: { classroom: { at: [0, 14, 440], r: 46 } } },
    classroom: { title: 'The seventh tooth', part: 2, next: 'planetarium', gain: 'fis', exits: { planetarium: { at: [90, 60, 372], r: 40 }, cafe: { at: [262, 125, -440], r: 36 }, blocks: { at: [-545, 45, 170], r: 40, door: { kind: 'pit', at: [-545, 0, 170], glow: 0xffd070 } } } },
    blocks: { title: 'Somebody might be taller', part: 2, side: true, from: 'classroom', next: 'planetarium', exits: { planetarium: { at: [420, 14, 752], r: 46, door: { kind: 'hole', at: [420, 0, 798], ry: Math.PI, glow: 0x9fb8ff } } } },
    cafe: { title: 'Coffee is no answer', part: 2, side: true, from: 'classroom', next: 'planetarium', guest: guest('THE BARISTA', 'coffee, decaf'), exits: { planetarium: { at: [-320, 560, 330], r: 44 }, railway: { at: [360, 45, 848], r: 40, door: { kind: 'pit', at: [360, 0, 848], glow: 0xffb050 } } } },
    railway: { title: 'The train that wants to be on time', part: 2, side: true, from: 'cafe', next: 'planetarium', exits: { planetarium: { at: [205, 45, -450], r: 44 } } },
    planetarium: { title: 'Who the lady is', part: 2, next: 'toyshop', exits: { toyshop: { at: [-560, 110, -36], r: 42 }, fort: { at: [-474, 110, -325], r: 38 } } },
    fort: { title: 'Mission control, over', part: 2, side: true, from: 'planetarium', next: 'toyshop', guest: guest('TITAN 3000', 'cabbage with peas, tinned'), exits: { toyshop: { at: [0, 200, -385], r: 44 }, snow: { at: [390, 45, -430], r: 40, door: { kind: 'pit', at: [390, 0, -430], glow: 0xe8f4ff } } } },
    snow: { title: 'He who stood alone on the roundabout', part: 2, side: true, from: 'fort', next: 'toyshop', exits: { toyshop: { at: [-690, 14, -300], r: 46 }, pond: { at: [810, 14, -180], r: 46, door: { kind: 'pit', at: [810, 0, -180], glow: 0xbfe4ff } } } },
    pond: { title: 'Something under the ice', part: 2, side: true, from: 'snow', next: 'toyshop', exits: { toyshop: { at: [-560, 14, 290], r: 46, door: { kind: 'pit', at: [-560, 0, 290], glow: 0xffb0d8 } } } },
    toyshop: { title: 'Nobody has ever won', part: 2, next: 'attic', gain: 'key', exits: { attic: { at: [-590, 140, 345], r: 38 }, gamer: { at: [680, 60, 540], r: 40, door: { kind: 'screen', at: [712, 0, 578], ry: -2.4, glow: 0x2a2a7a } }, yard: { at: [-690, 45, -548], r: 40, door: { kind: 'pit', at: [-690, 0, -548], glow: 0xffc890 } } } },
    yard: { title: 'The one nobody took out', part: 2, side: true, from: 'toyshop', next: 'attic', exits: { attic: { at: [-134, 14, 486], r: 46 } } },
    gamer: { title: 'Only one more level', part: 2, side: true, from: 'toyshop', next: 'attic', guest: guest('ROBOT VACUUM', 'poppy-seed cake'), exits: { attic: { at: [150, 100, 580], r: 42 }, whitebell: { at: [0, 409, 735], r: 44 } } },
    whitebell: { title: 'His last level', part: 2, side: true, from: 'gamer', next: 'attic', guest: guest('THE ASHEN RIDER', 'red borscht'), exits: { attic: { at: [-250, 60, 520], r: 44 }, raid: { at: [0, 420, -720], r: 44 } } },
    raid: { title: 'Those nobody came back for', part: 2, side: true, from: 'whitebell', next: 'attic', exits: { attic: { at: [-560, 420, -2300], r: 60 } } },
    attic: { title: 'Where one puts what nobody needs', part: 3, next: 'christmas', gain: 'box', exits: { christmas: { at: [-215, 260, -70], r: 42 } } },
    christmas: { title: 'The empty place', part: 3, next: null, exits: {} },
});
export const ORDER = Object.freeze(Object.keys(ROUTE));
export const MAIN = Object.freeze(ORDER.filter(id => !ROUTE[id].side));
export const SIDES = Object.freeze(ORDER.filter(id => ROUTE[id].side));
export const waysOut = id => Object.entries(ROUTE[id].exits).map(([to, e]) => ({ to, ...e, main: to === ROUTE[id].next }));
