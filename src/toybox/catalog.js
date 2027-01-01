/**
 * The Toybox missions as the start menu knows them, and the pilot's best results.
 *
 *   PLACES                 id, name, one line about it, and the things to do there, in order: one for each of the map's stages
 *                          and `skin`, the look of its menus and display (skins/)
 *   planOf(place)          what this page's flight there asks for: the place's own steps, or what was drawn (setPlan, by index.js)
 *   lastDraw(id), keepDraw(id, ids)   what was drawn there for the flight before
 *   placeOf(id)            the place of that id, else the first
 *   baseOf(place, id), resultId(place, i)   a place with `bases` can be begun at any of them: which one it is, and what its results are kept under
 *   bestOf(id)             { stars, points, seconds, toys } of the best flight there, or null
 *   saveResult(id, r)      keep `r` where it beats the best: → { record, starsUp, before: the best until now, or null }
 *   totalStars()           stars earned over all places
 *
 * Results have a storage key of their own, not a section of the career record: an older build drops the sections it does
 * not know when it writes (career/save.js). Part of every single-player page, so nothing here loads three.js or a map.
 */
import { storageGet, storageSet } from '../core/storage.js';

export const PLACES = Object.freeze([
    { id: 'room', icon: '🧸', name: 'Attic bedroom', hint: 'Under the bunk, through the blocks', steps: ['Follow the marbles', 'Knock out the tin soldiers', 'Wind up Jack-in-the-Box'] },
    { id: 'sandbox', icon: '🏖️', name: 'Farm sandbox', hint: 'By tank and by plane: a castle to hold', steps: ['Stop the wind-up convoy', 'Hold the sand castle', 'Beat the digger'] },
    { id: 'playground', icon: '🛝', name: 'Village playground', hint: 'Mind the swings', steps: ['Race through the hoops', 'Pop the jam balloons', 'Swat the wasps', 'Beat the wasp queen'] },
    { id: 'gamer', icon: '🎮', name: 'Gamer\'s bedroom', hint: 'The game got out of the screen', steps: ['Load the game console', 'Shoot down the pixel invaders', 'Beat the robot vacuum'] },
    { id: 'bathroom', icon: '🛁', name: 'Bathroom', hint: 'A sea battle in the tub', steps: ['Turn on the taps', 'Sink the tin fleet', 'Beat Admiral Quack'] },
    { id: 'attic', icon: '🦇', name: 'Stormy attic', hint: 'Light is your best weapon', steps: ['Bring the power back', 'Light the three lamps', 'Beat Count Brolly'] },
    { id: 'workshop', icon: '🔧', name: 'Grandpa\'s workshop', hint: 'One machine starts the next', steps: ['Put the fuses back', 'Charge the crane\'s battery', 'See the train home', 'Clear the Driller\'s barricade', 'Stop the Driller'] },
    { id: 'kitchen', icon: '🍲', name: 'Grandma\'s kitchen', hint: 'Turn it off before it boils over', steps: ['Clear the steam', 'Save the soups', 'Unplug the Mixer'] },
    { id: 'pastry', icon: '🍪', name: 'Grandma\'s pastry board', hint: 'A road roller against dough that rises', steps: ['Roll out the cake', 'Cut six gingerbread men', 'Flatten Zakwas'] },
    { id: 'treehouse', icon: '🌳', name: 'The tree house', hint: 'Pull up the ladder', steps: ['Pull up the ladder', 'Ring them in', 'Rob the Magpie'] },
    { id: 'classroom', icon: '🏫', name: 'The classroom', hint: 'Beat the bell', steps: ['Race the bell', 'Crack the Globe'] },
    { id: 'fort', icon: '🚀', name: 'The blanket fort', hint: 'Friday night, mission control', steps: ['Build the rocket', 'Count it down', 'Stop Titan 3000'] },
    { id: 'garden', icon: '🛸', name: 'Garden under the stars', hint: 'Somebody up there is listening', steps: ['Play to the star', 'Save the cows', 'Down with the Mother Saucer'] },
    { id: 'planetarium', icon: '🪐', name: 'The planetarium', hint: 'A school trip to the stars', steps: ['Set the planets going', 'Weather the meteors', 'Put out Professor Nova'] },
    { id: 'rug', icon: '🪖', name: 'The road rug', hint: 'In a wind-up tank, for once', steps: ['Topple the dominoes', 'Take the town back', 'Turn the Crusher over'] },
    { id: 'field', icon: '🚜', name: 'Grandpa\'s field', hint: 'No guns: a plough, a combine and a horn', steps: ['Plough the strip', 'Bring in the wheat', 'Out of the mud', 'Pull up the Turnip'] },
    { id: 'wheat', icon: '🔥', name: 'The field at noon', hint: 'Fire in the wheat: a combine, an excavator and a fire engine', steps: ['Cut a belt across the wheat', 'Lead water down the old ditch', 'Save the thatched roof', 'Give Lady Midday her due'] },
    { id: 'roztocze', icon: '🐴', calm: true, name: 'Harvest in Roztocze', hint: 'A combine, a press and a loader with a long arm', steps: ['Mow the wheat on the hills', 'Press the straw into bales', 'Load the bales before the rain'] },
    { id: 'railway', icon: '🚂', name: 'The cellar railway', hint: 'By train, with one key for the points', steps: ['Put the train together', 'Keep to the timetable', 'Help the Late One stop'] },
    { id: 'snow', icon: '❄️', name: 'The snowed-in estate', hint: 'A plough, and snow that stays where you push it', steps: ['Dig out the gritter', 'Win the snowball fight', 'Help Mister Drift home'] },
    { id: 'pond', icon: '🐟', name: 'The frozen pond', hint: 'A hovercraft that never stops where it should', steps: ['Blow four lanterns free', 'Score three goals', 'Find out what ails the pike'] },
    { id: 'camp', icon: '🚒', name: 'The scout camp', hint: 'A fire engine, and fire that creeps through the grass', steps: ['Put out three campfires', 'Save the tents', 'Calm the Bonfiend'] },
    { id: 'clinic', icon: '🚑', name: 'The plush clinic', hint: 'An ambulance, a cold going round, and no guns', steps: ['Rescue the four plushies', 'Guard the clinic', 'Cure Baron Fever'] },
    { id: 'hillfort', icon: '🌰', name: 'The chestnut fort', hint: 'A tower defence: chestnut men, a legion of tin and your ballista', steps: ['Hold the winding road', 'The legion breaks in', 'Stop the Great Tortoise'] },
    { id: 'scrap', icon: '🧲', name: 'The scrapyard', hint: 'A crane, a magnet, and a load that swings', steps: ['Put two hundred kilos on the scale', 'Press the nail hedgehogs', 'Weigh Klamot'] },
    { id: 'birthday', icon: '🎂', name: 'The birthday table', hint: 'Tin soldiers, a catapult and a cake with a guard', steps: ['Gather the squad', 'Storm the wafer wall', 'Put the Marshal to bed'] },
    { id: 'yard', icon: '🚛', name: 'The tenement yard', hint: 'A garbage truck that shoots what it has collected', steps: ['Empty six bins', 'Shake off the rats', 'Take out the Sack'] },
    { id: 'blocks', icon: '🏗️', name: 'The block corner', hint: 'A wrecking ball, and houses that really fall down', steps: ['Knock down three houses', 'Make a bridge of two chimneys', 'Lay the Scraper down'] },
    { id: 'fossil', icon: '🦴', name: 'The dig behind the shed', hint: 'An excavator, and earth that stays where you tip it', steps: ['Lead water to the plaster', 'Fill the ant lions\' funnels', 'Dig out the Gypsosaur'] },
    { id: 'barn', icon: '🌾', name: 'Barn at harvest', hint: 'By tank: bales to roll, grain to guard', steps: ['Out of the straw maze', 'Bring the grain in', 'Stop the Bison'] },
    { id: 'billiards', versus: true, icon: '🎱', name: 'Pressed billiards', hint: 'You against Kostek, with balls of pressed straw', steps: ['Win a game of eight-ball'] },
    { id: 'snooker', versus: true, icon: '🔴', name: 'Pressed snooker', hint: 'You against Kostek, by lantern light', steps: ['Win a frame of snooker'] },
    { id: 'hockey', versus: true, icon: '🏒', name: 'Hovercraft hockey', hint: 'Two against two, one puck and two goals', steps: ['Win the hockey match'] },
    { id: 'desert', icon: '🌪️', name: 'Sandbox Storm', hint: 'Four tanks, and nobody sees farther than a few lengths', steps: ['Follow the lamp posts', 'Hold the well', 'Raid the fuel dump', 'Silence the Fennec'] },
    { id: 'lake', icon: '⛵', name: 'The lake jetty', hint: 'Under the water, on it and over it', steps: ['Dive for the lost parts', 'Tow the seaplane out', 'Reel in the Wobbler'] },
    { id: 'deep', icon: '🐙', name: 'The deep', hint: 'It is only dark down there', steps: ['Bring the lost toys home', 'Wake the swan\'s searchlight', 'Outshine Madame Lantern'] },
    { id: 'stream', icon: '🦫', name: 'The stream after the storm', hint: 'Somebody is building without a permit', steps: ['Open the stick gate with the frogs', 'Lead the ducklings to the nest', 'Stop the Master Beaver'] },
    { id: 'christmas', icon: '🎄', name: 'Christmas Eve', hint: 'By helicopter, with a hook and a bucket', steps: ['Rescue the gingerbread people', 'Put out the wreath', 'Hang up the first star', 'Crack General Nut'] },
    { id: 'cafe', icon: '☕', name: 'The brick restaurant', hint: 'Helicopter, tank and jet against an espresso machine', steps: ['Deliver the coffee', 'Fight the sugar monsters', 'Hold the castle against the ants', 'Stop the Barista'] },
    { id: 'toyshop', icon: '🪀', name: 'The toy shop at night', hint: 'Closed, but nobody is asleep', steps: ['Switch the shop on', 'Free the robots', 'Beat Mister Grabski'] },
    { id: 'aquarium', icon: '🐠', name: 'The living-room aquarium', hint: 'By submarine, and the cat is watching', steps: ['Give the filter its air', 'Free Sir Swordtail', 'Let the fish out of the weed', 'Find Mr Pleco another job'] },
    { id: 'belfry', icon: '⛪', name: 'The church tower', hint: 'She is never late, and never early', steps: ['Shoo the pigeons out', 'Mend the clock', 'Beat Her Punctuality'] },
    { id: 'fair', icon: '🎡', name: 'The church fair', hint: 'By helicopter, before mass is over', steps: ['Catch the runaway balloons', 'Start the merry-go-round', 'Save the candy floss stall', 'Tame the Devil\'s Wheel'] },
    { id: 'whitebell', skin: 'ashen', icon: '🐉', name: 'The siege of Whitebell', hint: 'For once, the wicked have to win', steps: ['Put out the beacons', 'Bring the ram to the gate', 'Topple the First King'] },
    { id: 'raid', skin: 'grove', icon: '🌳', name: 'The raid under the World Tree', hint: 'Nine phases, three camps, one light', steps: ['Hold the tin gate', 'Save the banner', 'Thaw Frostislav', 'Free the drummers', 'Bring down the giants', 'Throw the Rocking Khan', 'Put out the roots', 'Free the fireflies', 'Stop Archimoth'],
        bases: [{ id: 'tin', name: 'The tin soldiers\' camp', hint: 'The whole raid, from the first phase' }, { id: 'drums', name: 'The monkeys\' camp', hint: 'From the fourth phase on' }, { id: 'grove', name: 'The gnomes\' grove', hint: 'The last three phases, and Archimoth' }] },
]);
// `versus`: a game against somebody, not a mission: one stage, no boss, no hardmode, and no chapter of the story
export const placeOf = id => PLACES.find(p => p.id === id) ?? PLACES[0];
/** Where in the place the flight begins: one of its `bases` (the page's `from`), as a number; 0, the first, is the whole mission. */
export const baseOf = (place, id) => Math.max(0, (place.bases ?? []).findIndex(b => b.id === id));
/** The name a result is kept under: a flight from a later base has a record of its own, and so has one in hardmode. */
export const resultId = (place, base = 0, hard = false) => `${place.id}${base ? `.${place.bases[base].id}` : ''}${hard ? '.hard' : ''}`;

const KEY = 'vibepilot_toybox';
const whole = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
const clean = r => (r && typeof r === 'object' ? { stars: whole(r.stars, 3), points: whole(r.points, 100), seconds: whole(r.seconds, 5999), toys: whole(r.toys, 9) } : null);

function load() {
    let raw = null;
    try { raw = JSON.parse(storageGet(KEY) ?? 'null'); } catch { /* damaged: start again */ }
    const out = {};
    for (const p of PLACES) for (let i = 0; i < (p.bases?.length ?? 1); i++) for (const hard of [false, true]) { const id = resultId(p, i, hard), r = clean(raw?.[id]); if (r?.stars) out[id] = r; }
    return out;
}
export const bestOf = id => load()[id] ?? null;
export const totalStars = () => { const all = load(); return PLACES.reduce((n, { id }) => n + (all[id]?.stars ?? 0), 0); }; // (whole missions only; a star of hardmode is one here too, see saveResult)

export function saveResult(id, result) {
    const all = load(), old = all[id], r = clean(result);
    const record = !old || r.points > old.points || (r.points === old.points && r.seconds < old.seconds);
    const starsUp = r.stars > (old?.stars ?? 0);
    // Stars and points are kept apart: a slow flight with many points can earn fewer stars (score.js SOFT_CAP)
    const best = record ? { ...r } : { ...old };
    best.stars = Math.max(r.stars, old?.stars ?? 0);
    storageSet(KEY, JSON.stringify({ ...all, [id]: best }));
    if (id.endsWith('.hard')) saveResult(id.slice(0, -5), result); // whoever got through that has got through the easier one
    return { record, starsUp, before: old ?? null };
}

// --- What is drawn for a flight (draw.js) ---
let plan = null;
export const setPlan = steps => { plan = steps; };
export const planOf = place => plan ?? place.steps;
const DRAWN = 'vibepilot_toybox_drawn';
function draws() { try { return JSON.parse(storageGet(DRAWN) ?? 'null') ?? {}; } catch { return {}; } }
export function lastDraw(id) { const ids = draws()[id]; return Array.isArray(ids) ? ids : []; }
export const keepDraw = (id, ids) => storageSet(DRAWN, JSON.stringify({ ...draws(), [id]: ids }));
