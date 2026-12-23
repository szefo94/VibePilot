/**
 * What is not in every flight: for each Toybox place the additional tasks (tasks.js) and alternatives that draw.js picks from.
 * The maps (places.js, rooms/*Map.js) say where in the mission they come: { extra: POOLS.kitchen }, { from: [stage, ALT.room.gate] }.
 *
 * A stage here has an `id`, a `step` (its title) and a `why`, beside what its kind needs. Points are weights: 25 is a quarter of a
 * mission of 100. Targets were set from the scripted flights of tests/toybox-pool-browser.mjs. Every y is measured from the floor.
 */
import { groundLevel } from '../config.js';

const up = list => list.map(([x, y, z, ...rest]) => [x, groundLevel + y, z, ...rest]);
const stacks = list => list.map(([x, y, z, rows = 3, ry = 0]) => ({ at: [x, groundLevel + y, z], rows, ry }));
const task = (id, kind, target, step, why, o) => ({ id, kind, points: 25, target, step, why, ...o });

/** How big the things of wares.js are: w wide, h high; `hang`: the origin is where it hangs, not its foot. */
export const SIZES = Object.freeze({
    can: { w: 26, h: 40 }, skittle: { w: 30, h: 58 }, cup: { w: 36, h: 34 }, tin: { w: 40, h: 46 }, bottle: { w: 28, h: 62 }, block: { w: 34, h: 34 }, sock: { w: 30, h: 40 }, spanner: { w: 20, h: 60 }, chalk: { w: 14, h: 44 }, mouse: { w: 40, h: 40 }, car: { w: 44, h: 34 }, beetle: { w: 44, h: 30 }, pup: { w: 40, h: 46 }, ant: { w: 34, h: 24 }, cake: { w: 86, h: 60 }, popcorn: { w: 80, h: 56 }, jumper: { w: 24, h: 34, hang: true }, apple: { w: 28, h: 26, hang: true }, star: { w: 34, h: 34, hang: true }, bucket: { w: 72, h: 58 }, mug: { w: 60, h: 48 }, candle: { w: 18, h: 52 }, lantern: { w: 42, h: 58 }, duckling: { w: 26, h: 28 }, ticket: { w: 36, h: 22 }, jigsaw: { w: 34, h: 34 },
});

export const POOLS = {
    lake: [
        task('ducklings', 'seek', 45, 'Find the ducklings', 'Three of them have hidden among the reeds and the lilies. Warmer means nearer', { vehicle: 'boat', what: 'duckling', at: up([[-600, 326, 180], [500, 326, -290], [-150, 326, 380], [560, 326, 250], [-560, 326, -300], [330, 326, 560]]) }),
        task('tins', 'knock', 45, 'Win at the lake\'s shooting gallery', 'Somebody has put tins on the islands. The water cannon will do', { vehicle: 'boat', stacks: stacks([[-650, 374, 460], [640, 368, 470], [16, 388, -400, 2]]) }),
    ],
    stream: [
        task('slalom', 'slalom', 45, 'Run the canoe slalom', 'Green gates with the current, red ones from below. Without touching a pole'),
        task('ferry', 'ferry', 50, 'Ferry the snails across', 'They have been waiting for a bridge since Tuesday'),
        task('webs', 'webs', 40, 'Rinse the dragonflies free', 'The storm has blown them into the cobwebs. The water jet washes those away'),
    ],
    room: [
        task('cans', 'knock', 45, 'Win at the shooting gallery', 'Somebody has built towers out of tins', { stacks: stacks([[-200, 74, 560], [100, 218, 530], [350, 150, -40, 2]]) }),
        task('mouse', 'chase', 30, 'Catch the wind-up mouse', 'It runs for as long as its spring is wound', { what: 'mouse', path: up([[0, 0, -150], [0, 0, 200], [200, 0, 400], [-140, 0, 400], [-170, 0, -150]]) }),
        task('jumpers', 'catch', 35, 'Rescue the parachutists', 'They jump off the lamp, and the floor is lava', { what: 'jumper', at: up([[150, 560, -200], [-150, 560, -90], [200, 560, 350], [-100, 560, 220]]) }),
    ],
    sandbox: [
        task('buckets', 'bombs', 40, 'Fill the buckets from the air', 'Four buckets, and you carry the sand', { what: 'bucket', at: up([[-170, 0, -480], [490, 0, -110], [-520, 0, 430], [240, 0, 555]]) }),
        task('skittles', 'knock', 45, 'Bowl the skittles over', 'They stand on the edge of the sandpit', { what: 'skittle', stacks: stacks([[-200, 56, -620], [300, 56, -620], [630, 56, -120, 3, Math.PI / 2]]) }),
        task('sunflowers', 'water', 45, 'Water the sunflowers', 'Grandma asked you to, before the sun gets high', { at: up([[-320, 0, 710], [0, 0, 710], [320, 0, 710]]) }),
    ],
    gamer: [
        task('drinks', 'knock', 45, 'Clear away the energy drinks', 'You cannot see the console for tins', { stacks: stacks([[366, 120, 350, 2], [-90, 297, 635], [200, 0, -230]]) }),
        task('racer', 'chase', 30, 'Stop the remote-controlled car', 'Somebody sat down on its remote control', { what: 'car', speed: 0.5, path: up([[-320, 0, -290], [0, 0, -285], [-20, 0, -115], [-180, 0, 0], [-180, 0, 275], [-312, 0, 300], [-335, 0, 0]]) }),
        task('supplies', 'catch', 45, 'Catch the reinforcements', 'They bail out of the battle royale on the poster', { what: 'jumper', at: up([[-230, 640, 420], [190, 640, -280], [-160, 640, -160], [250, 640, 420]]) }),
    ],
    bathroom: [
        task('ducklings', 'seek', 40, 'Find the ducklings', 'The Admiral has lost three of her children. Warmer means nearer', { what: 'duckling', at: up([[-330, 22, -480], [-90, 164, -540], [535, 222, -130], [250, 254, -455], [-400, 4, -60], [470, 4, -330]]) }),
        task('laundry', 'tidy', 60, 'Put the socks in the wash', 'The washing machine is hungry', { thing: 'sock', what: 'sock', where: 'washing machine', items: up([[-90, 186, -540], [-330, 34, -200], [540, 246, -190]]), to: { at: up([[250, 132, -368]])[0], r: 50, slots: up([[212, 62, -520], [250, 62, -520], [288, 62, -520]]) } }),
        task('plants', 'water', 35, 'Water the flowers', 'The bath is dry, and so are they', { at: up([[-200, 0, -200], [210, 0, -220], [430, 0, -400]]) }),
    ],
    attic: [
        task('mice', 'seek', 40, 'Find the mice', 'Something scratches in the dark. Warmer means nearer', { what: 'mouse', at: up([[-560, 180, 170], [520, 124, 158], [346, 75, -92], [130, 99, -400], [-385, 4, 385], [-480, 134, -360]]) }),
        task('birthday', 'candles', 50, 'Blow out the birthday candles', 'They are trick candles: they light themselves again', { what: 'candle', at: up([[-560, 176, 80], [130, 95, -400], [346, 71, -92], [430, 96, 340]]) }),
        task('tins', 'knock', 45, 'Shoot down the old tins', 'Paint from three wallpapers ago', { what: 'tin', stacks: stacks([[-560, 176, 160, 3, Math.PI / 2], [140, 95, -403, 2], [570, 120, 158, 2]]) }),
    ],
    workshop: [
        task('spanners', 'tidy', 60, 'Put the spanners away', 'Grandpa says: everything has its place, on top of the toolbox', { thing: 'spanner', what: 'spanner', where: 'toolbox', items: up([[-60, 266, 40], [-560, 186, 330], [560, 196, -480]]), to: { at: up([[600, 505, -160]])[0], r: 46, slots: up([[668, 464, -200], [668, 464, -160], [668, 464, -120]]) } }),
        task('beetle', 'chase', 30, 'Run the tin beetle down', 'Grandpa wound it up in 1962, and it has not stopped since', { what: 'beetle', path: up([[-500, 0, -340], [500, 0, -340], [540, 0, 330], [-460, 0, 390]]) }),
        task('paint', 'knock', 40, 'Shoot down the paint tins', 'They stand in the way on the bench', { what: 'tin', stacks: stacks([[-300, 250, 530], [226, 250, 520, 2], [-600, 222, -460]]) }),
    ],
    kitchen: [
        task('mice', 'guard', 60, 'Guard the cake', 'It smells so good that the mice come out', { what: 'mouse', name: 'Mouse', prize: 'cake', at: up([[0, 250, -110]])[0], from: up([[195, 250, -110], [-195, 250, -110], [0, 250, 85], [0, 250, -305]]), waves: [2, 3, 3] }),
        task('tea', 'bombs', 30, 'Sweeten the tea', 'One lump of sugar in every mug, please. From above', { what: 'mug', at: up([[130, 250, -50], [-120, 250, -200], [-60, 250, 30]]) }),
        task('apples', 'catch', 45, 'Catch the apples', 'They roll off the top of the fridge', { what: 'apple', at: up([[300, 620, 330], [-330, 620, 280], [-300, 620, -420], [330, 620, -380]]) }),
    ],
    treehouse: [
        task('gallery', 'knock', 35, 'Shoot down the tins', 'With the slingshot it took all summer', { stacks: stacks([[480, 116, -430], [-470, 84, 90, 2], [330, 74, -470]]) }),
        task('apples', 'catch', 35, 'Catch the apples', 'The wind shakes the tree', { what: 'apple', at: up([[-60, 600, -250], [290, 600, -250], [-40, 600, 380], [-290, 600, -80]]) }),
        task('lanterns', 'light', 35, 'Light the lanterns', 'It is getting dark: all four have to burn at once', { what: 'lantern', at: up([[-470, 84, 90], [-170, 84, 330], [330, 74, -470], [480, 116, -430]]) }),
    ],
    classroom: [
        task('chalk', 'seek', 40, 'Find the chalk', 'No lesson without it. Warmer means nearer', { what: 'chalk', at: up([[-250, 208, 60], [250, 208, 0], [-60, 90, 494], [-568, 354, -120], [580, 136, -110], [60, 206, -350]]) }),
        task('plants', 'water', 35, 'Water the class plants', 'It is your week', { at: up([[-250, 84, 494], [120, 84, 494], [-568, 350, -292]]) }),
        task('cups', 'knock', 40, 'Knock down the towers of cups', 'What happens when the teacher leaves the room', { what: 'cup', stacks: stacks([[-190, 204, 30, 3, Math.PI / 2], [190, 204, 30, 3, Math.PI / 2], [-60, 84, 494]]) }),
    ],
    fort: [
        task('mice', 'seek', 40, 'Find the cat\'s toy mice', 'She wants them back. Warmer means nearer', { what: 'mouse', at: up([[540, 344, -256], [-325, 110, -440], [0, 142, 430], [-300, 4, -250], [237, 204, 440], [300, 4, -300]]) }),
        task('lanterns', 'light', 50, 'Light the camp lanterns', 'No camp without light: all of them at once', { what: 'lantern', at: up([[540, 340, -256], [-70, 284, -478], [-325, 106, -440], [330, 0, -230]]) }),
        task('cans', 'knock', 40, 'Shoot down the space cans', 'Target practice before the launch', { stacks: stacks([[-318, 106, -410, 3, Math.PI / 2], [166, 118, -436], [556, 340, -256, 2]]) }),
    ],
    garden: [
        task('stars', 'catch', 40, 'Catch the falling stars', 'Make a wish for every one', { what: 'star', at: up([[-150, 400, -150], [300, 400, 20], [0, 400, 330], [300, 400, -320]]) }),
        task('flowers', 'water', 35, 'Water the night flowers', 'They only open in the dark', { at: up([[-330, 0, -240], [220, 0, -330], [340, 0, -40]]) }),
        task('lanterns', 'light', 35, 'Light the garden lanterns', 'So that they can find the way here', { what: 'lantern', at: up([[0, 56, 550], [-300, 64, 530], [-215, 96, 100], [290, 0, -90]]) }),
    ],
    planetarium: [
        task('tickets', 'seek', 40, 'Find the lost tickets', 'Class 3b cannot get out without them. Warmer means nearer', { what: 'ticket', at: up([[0, 10, 450], [450, 10, 0], [0, 10, -450], [300, 4, 270], [-262, 96, -588], [-200, 6, 150]]) }),
        task('stars', 'catch', 40, 'Catch the falling stars', 'The oldest ones come off the ceiling', { what: 'star', fall: 0.26, at: up([[180, 310, 120], [-200, 310, 60], [40, 310, -220], [-60, 310, 230]]) }),
        task('cups', 'knock', 45, 'Knock down the towers of cups', 'The class before you had a long break', { what: 'cup', stacks: stacks([[-300, 0, 40, 3, Math.PI / 2], [0, 0, -190], [40, 0, 330, 2]]) }),
    ],
    toyshop: [
        task('hoops', 'rings', 40, 'Fly through the hula hoops', 'They hang from the ceiling, and the shop is closed: who is to forbid it?', { gone: 'The next hoop glows. They hang in order', r: 48, at: up([[-140, 300, -150], [-140, 340, 120], [-520, 300, 200], [-520, 330, -200], [-130, 300, -380], [280, 330, -300], [290, 300, 60], [290, 330, 280]]) }),
        task('jigsaw', 'seek', 40, 'Find the missing jigsaw pieces', 'A thousand pieces, says the box. It is three short. Warmer means nearer', { what: 'jigsaw', at: up([[-335, 172, 20], [95, 172, 0], [-420, 112, 435], [-70, 76, -420], [560, 2, -250], [-160, 2, 180], [-540, 2, 60]]) }),
        task('car', 'chase', 30, 'Catch the runaway test drive', 'Somebody has wound the car up and gone home', { what: 'car', path: up([[-120, 0, -300], [-120, 0, 300], [290, 0, 300], [290, 0, -330]]) }),
    ],
};

/** Alternatives to a stage that is there otherwise: each does for the mission what that one does. */
export const ALT = {
    room: { gate: { id: 'gate', kind: 'tidy', points: 30, target: 60, step: 'Finish the castle gate', why: 'Three blocks are missing at the top', thing: 'block', what: 'block', where: 'castle gate', items: up([[-330, 196, 60], [215, 242, 530], [-385, 464, 390]]), to: { at: up([[0, 318, 40]])[0], r: 46, slots: up([[-98, 194, 40], [98, 194, 40], [0, 264, 40]]) } },
        monkey: { id: 'monkey', kind: 'boss', points: 40, target: 95, step: 'Silence the cymbal monkey', why: 'He claps, and he will not stop', boss: { kind: 'monkey', at: up([[230, 0, -330]])[0], wait: { at: up([[230, 0, -330]])[0], r: 62, h: 185 }, drum: up([[-200, 120, 560]])[0] } } },
    sandbox: { mole: { id: 'mole', kind: 'boss', points: 55, target: 125, step: 'Drive out the mole', why: 'All that marching over his head has woken him up', boss: { kind: 'mole', hills: up([[-330, 0, -190], [10, 0, -250], [330, 0, -140], [330, 0, 220], [0, 0, 520], [-300, 0, 490]]) } } },
    gamer: { drone: { id: 'drone', kind: 'boss', points: 40, target: 95, step: 'Bring down the racing drone', why: 'The game was over, so somebody unpacked it', boss: { kind: 'drone', at: up([[0, 545, 60]])[0], wait: { at: up([[-190, 38, -230]])[0], ry: 0.5, r: 90, h: 40, to: up([[0, 485, 60]])[0], turn: 0 }, remote: { at: up([[60, 189, -520]])[0], ry: 0.4, ring: up([[60, 238, -500]])[0] } } } },
    kitchen: { toaster: { id: 'toaster', kind: 'boss', points: 40, target: 105, step: 'Pull the plug on the Toaster', why: 'Breakfast is ready, and it is angry', boss: { kind: 'toaster', wait: { at: up([[-510, 287, -430]])[0], ry: Math.PI / 2, r: 60, h: 125, to: up([[0, 250, -110]])[0], turn: 0, hop: 130 } } } },
    classroom: { stapler: { id: 'stapler', kind: 'boss', points: 55, target: 115, step: 'Jam the Stapler', why: 'Your race says how many strips of staples it has', boss: { kind: 'stapler', wait: { at: up([[300, 0, -235]])[0], r: 50, h: 100 } } } },
    playground: {
        pup: { id: 'pup', kind: 'chase', points: 20, target: 35, step: 'Catch the runaway pup', why: 'It has the string of the balloons in its mouth', what: 'pup', path: up([[-260, 0, -230], [80, 0, -230], [120, 0, 80], [140, 0, 520], [-260, 0, 520]]) },
        picnic: { id: 'picnic', kind: 'guard', points: 25, target: 60, step: 'Defend the picnic', why: 'Ants can\'t resist spilt jam either', what: 'ant', name: 'Ant', prize: 'cake', at: up([[90, 0, -60]])[0], from: up([[-290, 0, -160], [150, 0, 200], [-180, 0, 180], [440, 0, -40]]), waves: [2, 3, 3] },
        kite: { id: 'kite', needs: 'wasps', kind: 'boss', points: 35, target: 85, step: 'Tear down the dragon kite', why: 'The wind the wasps made has lifted it off the frame', boss: { kind: 'kite', at: up([[0, 270, 40]])[0], knot: up([[-40, 300, 330]])[0] } },
    },
};
