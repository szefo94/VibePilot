/**
 * The Plot (Freaky mode): one story in ten chapters, each ending in a boss finale (game/quests.js runs them in order).
 *
 * The story. A low note is heard under the islands every 47 seconds: the Bell. It wakes things that should sleep.
 *   I    The Bell       Meridian, a private army, relays it with steel boxes to wake monsters it hopes to steer
 *                       (GORGAZON, MAGMAROK), and has dug up TITAN-9, the machine the Archivist once built against them.
 *   II   Meridian       Rook's experiments get loose (SPECIMEN 47, KRAKOTH, THE HYDRA). Beaten, he admits that he never
 *                       rang the Bell: it comes from the Moon, and his monsters were an army for the day it lands.
 *   III  The Old Guard  Now it is loud enough to wake the myths on its own. LEVIATHAN, VYRMATHRAX and PYRRHAX fought the
 *                       falling iron once before; the Bell has driven them mad.
 *   IV   Ground Control The Archivist is Otto Brandt, the radio boy of Project Stahlmond, told in 1946 to stop answering
 *                       six men on the Moon. The Bell is their call. The iron suit comes home (STAHLMOND ZOMBOT).
 *
 * A chapter: { id, name, part, boss, recap?, steps, fight, outro }. A step lists one or more variants; quests.js takes
 * the first whose targets exist in the world right now, else the first one (and spawns what it needs). A variant has
 * `say` (the briefing) and `after` (when it is done). What is said is a list of lines [speaker, mood, text]: a SPEAKERS
 * key, a mood of the portrait (ui/portraits.js) and one or two short sentences — they are read while flying.
 * `fight` is said during the finale: stages[i] when the boss's stage i is over (entities/bossPhases.js), enrage, reborn,
 * escape and back. Goals:
 *   { type: 'scout', where: 'sea' | 'peak' | 'village' | 'base' | 'high' | 'place', radius }   fly there
 *   { type: 'destroy', unit, count }        existing units of that kind first, new ones spawned if too few remain
 *   { type: 'base' }                        eliminate the nearest enemy base (a new one is built if all are gone)
 *   { type: 'collect', item, count, where } pick up story items scattered around a place
 *   { type: 'boss', hpMul? }                the chapter's boss, at the chapter's place (where the story led)
 * `place` remembers the first scouted point of a chapter: later steps and the finale happen around it.
 */
export const SPEAKERS = Object.freeze({
    cole: { name: 'COMMANDER COLE', role: 'Command', color: '#ffd23a', face: 'cole' },
    voss: { name: 'DR. ELKE VOSS', role: 'Cryptozoology', color: '#9fe8ff', face: 'voss' },
    archivist: { name: 'THE ARCHIVIST', role: 'No picture', color: '#c9a0ff', face: 'archivist' },
    otto: { name: 'OTTO BRANDT', role: 'The Archivist', color: '#c9a0ff', face: 'otto' },
    rook: { name: 'CASIMIR ROOK', role: 'Director, Meridian', color: '#ff7a7a', face: 'rook' },
    unknown: { name: 'UNKNOWN BAND', role: 'Intercepted', color: '#ff7a7a', face: 'unknown' },
    signal: { name: 'STAHLMOND', role: 'Signal from the Moon', color: '#ff6a3a', face: 'signal' },
});
/** What another page's snapshot may still call them. */
export const speakerOf = key => (Object.hasOwn(SPEAKERS, key) ? SPEAKERS[key] : SPEAKERS.cole);

/** Seconds a line stays up: time to type it out, and to read it once more while flying. */
export const lineSeconds = text => (2 + text.length / 17) * leisure;
let leisure = 1;
/** Slower readers (game/kids.js): every line stays so many times as long. */
export const readAtLeisure = times => { leisure = times; };
export const talkSeconds = lines => lines.reduce((s, [, , text]) => s + lineSeconds(text), 0);

export const PARTS = Object.freeze(['The Bell', 'Meridian', 'The Old Guard', 'Ground Control']);

export const ARCS = Object.freeze([
    // --- Part I: The Bell --------------------------------------------------------------------------------------------
    {
        id: 'water', name: 'Something in the Water', part: 0, boss: 'kaiju',
        steps: [
            [{ goal: { type: 'scout', where: 'sea', radius: 160 }, title: 'Sonar Ghost',
                say: [['cole', 'calm', 'Morning, pilot. The bases on these islands belong to Meridian, a private army nobody invited. They are your day job.'],
                    ['voss', 'glad', 'And I am the other job! Elke Voss. I have a heartbeat under the sea, and it is the size of a building. Please go and look.']],
                after: [['voss', 'worried', 'It is asleep. But listen underneath: one low note, every 47 seconds. No animal keeps time like that.']] }],
            [{ goal: { type: 'destroy', unit: 'destroyer', count: 2 }, title: 'Stop the Depth Charges',
                say: [['cole', 'angry', 'Meridian destroyers are dropping depth charges on your sleeper. Sink them before they wake it.']],
                after: [['cole', 'worried', 'Strange. They never tried to hit it. Those charges fell in a ring, like men herding cattle.']] },
             { goal: { type: 'destroy', unit: 'helicopter', count: 3 }, title: 'Clear the Sub-Hunters',
                say: [['cole', 'angry', 'Meridian sub-hunters are hovering over your sleeper. Knock them down before they wake it.']],
                after: [['cole', 'worried', 'Strange. Those helicopters carried no torpedoes. Only loudspeakers.']] }],
            [{ goal: { type: 'collect', item: 'sonar buoy', count: 4, where: 'place' }, title: 'Listen to the Deep',
                say: [['voss', 'calm', 'Fetch my sonar buoys, would you? I want that note on tape. I have started calling it the Bell.']],
                after: [['voss', 'shock', 'The Bell just got louder. And the heart is speeding up to match it. Oh no.']] }],
            [{ goal: { type: 'boss' }, title: 'It Wakes',
                say: [['voss', 'shock', 'It is coming up! I am naming it Gorgazon. It turns slowly, so stay behind it and shoot the plates on its back.']] }],
        ],
        fight: { stages: [['voss', 'glad', 'The plates are gone! Now it has nothing to hide behind.']], enrage: ['cole', 'angry', 'You have its attention, pilot. Keep moving across the beam, never along it.'],
            escape: ['cole', 'worried', 'It dived. Stay close, it will be back.'], back: ['voss', 'worried', 'The heartbeat again. Here it comes!'] },
        outro: [['voss', 'sad', 'It was not angry. It was called. There is a steel box bolted to its spine, and the box is humming the Bell.'],
            ['cole', 'angry', 'So somebody put it there. Find me the next box, Doctor.']],
    },
    {
        id: 'heat', name: 'Heat Rising', part: 0, boss: 'golem',
        recap: ['cole', 'calm', 'Where we are: Gorgazon had a steel box on its spine, playing the note Voss calls the Bell. We are looking for more boxes.'],
        steps: [
            [{ goal: { type: 'scout', where: 'peak', radius: 170 }, title: 'The Mountain Breathes',
                say: [['voss', 'worried', 'The same Bell is coming from the highest peak, and the rock is warming by a degree an hour. Fly over it.']],
                after: [['voss', 'shock', 'A transmitter, right on the summit. The mountain is breathing in time with it.']] }],
            [{ goal: { type: 'destroy', unit: 'tank', count: 3 }, title: 'The Convoy',
                say: [['unknown', 'calm', '…convoy, take the second receiver to the summit. Stop for nothing…'],
                    ['cole', 'angry', 'That was Meridian\'s own channel. Make them stop for something.']],
                after: [['unknown', 'calm', 'Whoever is flying that jet: you have no idea what you are interrupting.']] }],
            [{ goal: { type: 'destroy', unit: 'turret', count: 2 }, title: 'Break Their Guns',
                say: [['cole', 'calm', 'Guns are covering the transmitter. Take them out and we can switch it off.']],
                after: [['voss', 'worried', 'The transmitter is dead. But the mountain is still breathing. We were too late.']] },
             { goal: { type: 'base' }, title: 'Burn the Camp',
                say: [['cole', 'calm', 'This camp powers the transmitter. Wipe it out and the summit goes quiet.']],
                after: [['voss', 'worried', 'The transmitter is dead. But the mountain is still breathing. We were too late.']] }],
            [{ goal: { type: 'boss' }, title: 'The Heart of the Volcano',
                say: [['voss', 'shock', 'Something is climbing out of the lava! Magmarok, let us say. Break its fists first, they guard the core.']] }],
        ],
        fight: { stages: [['voss', 'glad', 'The core is open! It is soft only while it glows, so wait until it winds up.']], enrage: ['voss', 'worried', 'It is running hotter. More rocks, faster!'],
            escape: ['cole', 'worried', 'It sank back into the rock. Do not go far.'], back: ['voss', 'shock', 'The summit is splitting again!'] },
        outro: [['voss', 'calm', 'Another steel box, half melted. There is a stamp on it: PROJECT TITAN, 1987.'],
            ['archivist', 'calm', 'That name is mine, Doctor. Kindly put me through to your pilot.']],
    },
    {
        id: 'titan', name: 'Project TITAN', part: 0, boss: 'robot',
        recap: ['cole', 'calm', 'Where we are: Meridian wakes monsters with boxes stamped PROJECT TITAN, and a man who will not show his face says he made them.'],
        steps: [
            [{ goal: { type: 'scout', where: 'village', radius: 150 }, title: 'Tremors',
                say: [['archivist', 'calm', 'Call me the Archivist. In 1987 I built a machine to fight such creatures. It was cancelled, and buried under a village.'],
                    ['archivist', 'calm', 'The villagers say the ground shakes at night. Please go and see.']],
                after: [['archivist', 'worried', 'The vault is open, and fresh tracks lead out of it. Meridian was here before you.']] }],
            [{ goal: { type: 'destroy', unit: 'truck', count: 3 }, title: 'Supply Line',
                say: [['cole', 'calm', 'Meridian trucks are hauling parts to the site. No parts, no robot.']],
                after: [['cole', 'glad', 'The papers are signed by Casimir Rook, director of Meridian. Now our unknown voice has a name.']] }],
            [{ goal: { type: 'destroy', unit: 'fighter', count: 3 }, title: 'The Escort',
                say: [['rook', 'calm', 'Then let us drop the static. Casimir Rook. You cost me a sea beast and a mountain, pilot. Walk away and I will forget it.'],
                    ['cole', 'angry', 'He sent fighters along with the offer. Answer them.']],
                after: [['rook', 'angry', 'A pity. Then meet the machine that does not walk away.']] },
             { goal: { type: 'destroy', unit: 'helicopter', count: 3 }, title: 'The Escort',
                say: [['rook', 'calm', 'Then let us drop the static. Casimir Rook. You cost me a sea beast and a mountain, pilot. Walk away and I will forget it.'],
                    ['cole', 'angry', 'He sent gunships along with the offer. Answer them.']],
                after: [['rook', 'angry', 'A pity. Then meet the machine that does not walk away.']] }],
            [{ goal: { type: 'boss' }, title: 'TITAN-9 Online',
                say: [['archivist', 'worried', 'TITAN-9 is walking. I know every bolt of it: missile pods first, then the hull.']] }],
        ],
        fight: { stages: [['archivist', 'calm', 'No more missiles. The hull is honest steel, so keep firing.'], ['archivist', 'worried', 'It raised the shield. The reactor is on its back. I never did like that design.'], ['archivist', 'glad', 'The reactor is out. Finish it, please.']],
            enrage: ['rook', 'angry', 'All safeties off. Bring me that jet.'], escape: ['cole', 'worried', 'It went to ground. It will be back.'], back: ['archivist', 'worried', 'It has repaired itself. I was too thorough.'] },
        outro: [['archivist', 'sad', 'I built it to protect you. The boxes as well: they were ears, meant to hear the Bell coming.'],
            ['cole', 'angry', 'Coming? You knew about the Bell?'],
            ['archivist', 'sad', 'For longer than you have been alive, Commander. I will explain. Not today.']],
    },
    // --- Part II: Meridian -------------------------------------------------------------------------------------------
    {
        id: 'specimen', name: 'Specimen 47', part: 1, boss: 'alien',
        recap: ['cole', 'calm', 'Where we are: Casimir Rook of Meridian turned TITAN-9 on us. The Archivist who built it knows more about the Bell than he says.'],
        steps: [
            [{ goal: { type: 'destroy', unit: 'helicopter', count: 3 }, title: 'Unmarked Choppers',
                say: [['cole', 'calm', 'Three unmarked helicopters just left the water where Gorgazon died. They are carrying cold boxes.'],
                    ['voss', 'angry', 'Samples! They took samples of my Gorgazon! Bring them down, please.']],
                after: [['voss', 'worried', 'Their cargo is leaking. Also, it is moving.']] }],
            [{ goal: { type: 'collect', item: 'biohazard canister', count: 3, where: 'base' }, title: 'Spilled Cargo',
                say: [['voss', 'worried', 'Canisters came down near a base. Collect them before anything hatches.']],
                after: [['voss', 'shock', 'It was grown from Gorgazon, and sped up with the Bell. They number every try. This is number forty-six.']] }],
            [{ goal: { type: 'base' }, title: 'Containment Breach',
                say: [['cole', 'worried', 'Alarms at a Meridian base, and its guns are pointing inwards. Clear it out.']],
                after: [['rook', 'angry', 'That was a laboratory, you fool! Those guns were the only thing holding the door!']] }],
            [{ goal: { type: 'boss' }, title: 'Specimen 47',
                say: [['voss', 'shock', 'Forty-seven is out! Burst the acid sacs on its back, or it will keep on breeding. If a small one grabs you, shake it off.']] }],
        ],
        fight: { stages: [['voss', 'glad', 'That is the last of the brood. Now the mother.']], enrage: ['voss', 'shock', 'It is spitting faster. Do not fly straight at it!'],
            escape: ['cole', 'worried', 'It burrowed. Keep your eyes on the ground.'], back: ['voss', 'worried', 'It dug its way out again!'] },
        outro: [['rook', 'sad', 'You think I enjoy this? I need something that can fight. Look up one night, pilot, and ask yourself why.'],
            ['cole', 'worried', 'Look up? What is that supposed to mean?']],
    },
    {
        id: 'ink', name: 'Ships Are Vanishing', part: 1, boss: 'kraken',
        recap: ['cole', 'calm', 'Where we are: Rook grew Specimen 47 from Gorgazon. He says he needs something that can fight, and told us to look up.'],
        steps: [
            [{ goal: { type: 'scout', where: 'sea', radius: 160 }, title: 'Mayday',
                say: [['unknown', 'shock', '…mayday, this is the Meridian frigate Halcyon, something has the hull, it is pulling us…'],
                    ['cole', 'worried', 'Enemy or not, that is a mayday. Go and look.']],
                after: [['cole', 'sad', 'Nobody left to save. Only black water.']] }],
            [{ goal: { type: 'collect', item: 'ink sample', count: 3, where: 'place' }, title: 'Black Water',
                say: [['voss', 'calm', 'That black is ink. Fly low and sample it, and I can tell you how big the owner is.']],
                after: [['voss', 'worried', 'Bigger than the frigate. And it only takes ships that carry a box. The Bell hurts it, so it breaks the bells.']] }],
            [{ goal: { type: 'destroy', unit: 'destroyer', count: 2 }, title: 'Switch It Off',
                say: [['rook', 'angry', 'All ships: receivers to full power. If it hates the noise, we will drive it with noise.'],
                    ['cole', 'angry', 'He will drive it straight into a harbour. Sink those ships.']],
                after: [['voss', 'sad', 'The noise has stopped, but it is coming up anyway. It is in pain.']] },
             { goal: { type: 'destroy', unit: 'helicopter', count: 3 }, title: 'Switch It Off',
                say: [['rook', 'angry', 'All helicopters: lower the receivers, full power. If it hates the noise, we will drive it with noise.'],
                    ['cole', 'angry', 'He will drive it straight into a harbour. Bring them down.']],
                after: [['voss', 'sad', 'The noise has stopped, but it is coming up anyway. It is in pain.']] }],
            [{ goal: { type: 'boss' }, title: 'Release the Kraken',
                say: [['voss', 'worried', 'Krakoth. Cut the arms that guard its head, and leave when rings show on the water under you.']] }],
        ],
        fight: { stages: [['voss', 'calm', 'Its guard is down. Aim for the head and make it quick.']], enrage: ['cole', 'worried', 'It is thrashing. Stay high, stay fast.'],
            escape: ['cole', 'worried', 'It went under. Watch the water.'], back: ['voss', 'worried', 'Rings on the water. It is back.'] },
        outro: [['voss', 'sad', 'I keep giving them names just before you kill them.'],
            ['cole', 'sad', 'I know, Elke. So let us find whoever is ringing that Bell.']],
    },
    {
        id: 'heads', name: 'Cut Off One Head', part: 1, boss: 'hydra',
        recap: ['cole', 'calm', 'Where we are: the Bell drove the kraken mad, and Rook made it louder. He is running out of ships, and out of monsters.'],
        steps: [
            [{ goal: { type: 'scout', where: 'village', radius: 150 }, title: 'Poisoned Wells',
                say: [['cole', 'worried', 'The wells in a village have turned green, just downhill from a Meridian dump. Take a look at the marsh.']],
                after: [['voss', 'shock', 'Three big shapes under the mud. No, wait. Three necks.']] }],
            [{ goal: { type: 'collect', item: 'antidote vial', count: 3, where: 'place' }, title: 'Antidote',
                say: [['voss', 'worried', 'Our antidote drop drifted over the marsh. The village needs it. Can you catch it?']],
                after: [['cole', 'glad', 'The village is safe. The mayor says you may land in his cow field any time you like.']] }],
            [{ goal: { type: 'destroy', unit: 'turret', count: 2 }, title: 'The Keepers',
                say: [['cole', 'angry', 'Rook\'s last guns stand around that marsh. He has been feeding the thing. Shut him down.']],
                after: [['rook', 'sad', 'Enough. You win, pilot. Now listen to me: I never rang that Bell.'], ['voss', 'shock', 'Then who does?']] },
             { goal: { type: 'base' }, title: 'The Keepers',
                say: [['cole', 'angry', 'Rook has been feeding the thing from a base nearby. Shut him down.']],
                after: [['rook', 'sad', 'Enough. You win, pilot. Now listen to me: I never rang that Bell.'], ['voss', 'shock', 'Then who does?']] }],
            [{ goal: { type: 'boss' }, title: 'Three Heads',
                say: [['rook', 'worried', 'Later! The Hydra is loose, and it obeys me no more than you do. The outer heads are mortal. Start there.']] }],
        ],
        fight: { stages: [['rook', 'calm', 'One head left. The books call it immortal. I never read the end.']], enrage: ['voss', 'worried', 'More venom! Stay out of its line of sight.'],
            escape: ['cole', 'worried', 'Back into the mud. It is not finished.'], back: ['cole', 'angry', 'The marsh is moving again.'] },
        outro: [['rook', 'calm', 'I only tuned in. The Bell comes from the Moon, and it gets louder every month. I was building an army for the day it lands.'],
            ['cole', 'angry', 'You could have told us!'],
            ['rook', 'sad', 'Would you have believed me?']],
    },
    // --- Part III: The Old Guard -------------------------------------------------------------------------------------
    {
        id: 'abyss', name: 'The Leviathan', part: 2, boss: 'serpent',
        recap: ['cole', 'calm', 'Where we are: Rook has given up. The Bell was never his. It comes from the Moon, and something is on its way.'],
        steps: [
            [{ goal: { type: 'scout', where: 'sea', radius: 160 }, title: 'A Wake Without a Ship',
                say: [['cole', 'worried', 'No boxes, no Meridian, and still there is a wake out there a kilometre long. Get eyes on it.']],
                after: [['voss', 'worried', 'The Bell is loud enough now. It wakes them on its own.']] }],
            [{ goal: { type: 'collect', item: 'old sea chart', count: 3, where: 'place' }, title: 'Here Be Monsters',
                say: [['archivist', 'calm', 'Old wrecks are floating up. Fetch me their charts. I am looking for a date.']],
                after: [['archivist', 'sad', 'Here. 1946. Iron fell from the sky, and the sea rose up to meet it.']] }],
            [{ goal: { type: 'destroy', unit: 'destroyer', count: 2 }, title: 'The Whalers',
                say: [['rook', 'worried', 'Two of my captains have stopped answering me. They want a trophy.'],
                    ['cole', 'angry', 'Harpooning a sea serpent. Sink them before they make it worse.']],
                after: [['voss', 'sad', 'Too late. There is a harpoon in it, and now it blames everybody.']] },
             { goal: { type: 'destroy', unit: 'helicopter', count: 3 }, title: 'The Whalers',
                say: [['rook', 'worried', 'Some of my crews have stopped answering me. They want a trophy.'],
                    ['cole', 'angry', 'Hunting a sea serpent with nets. Stop them before they make it worse.']],
                after: [['voss', 'sad', 'Too late. There is a harpoon in it, and now it blames everybody.']] }],
            [{ goal: { type: 'boss' }, title: 'The Leviathan Rises',
                say: [['voss', 'worried', 'Leviathan! Cut the glowing coil first, then the next, from the tail up. And stay off the water.']] }],
        ],
        fight: { stages: [['cole', 'calm', 'No more coils. Only the head is left, pilot.']], enrage: ['voss', 'shock', 'That jet can cut a ship in half. Do not let it settle on you!'],
            escape: ['cole', 'worried', 'It dived. Hold your position.'], back: ['voss', 'worried', 'The wake is back!'] },
        outro: [['voss', 'sad', 'I found it on the chart. It is drawn looking up, jaws open under the falling iron. It was not attacking us in 1946. It was defending us.'],
            ['cole', 'sad', 'So we have just shot the guard dog.']],
    },
    {
        id: 'wyrm', name: 'The Ember Wyrm', part: 2, boss: 'dragon',
        recap: ['cole', 'calm', 'Where we are: the old monsters once fought iron that fell from the Moon. The Bell is driving them mad before it falls again.'],
        steps: [
            [{ goal: { type: 'scout', where: 'peak', radius: 170 }, title: 'Scorched Summit',
                say: [['voss', 'worried', 'If Leviathan was a guard, there may be others. The highest peak lost all its snow overnight. Fly up and look.']],
                after: [['voss', 'glad', 'Claw marks as long as your jet! And it is sleeping on a heap of metal.']] }],
            [{ goal: { type: 'destroy', unit: 'truck', count: 3 }, title: 'Hoard Hunters',
                say: [['unknown', 'calm', '…gold in the mountain, boys. We just drive in and take it…'],
                    ['cole', 'angry', 'Looters. If they wake it, it wakes angry. Stop those trucks.']],
                after: [['voss', 'shock', 'It is not gold. It is Moon iron, eighty years of it. The dragon sits on it so that nobody can use it.']] },
             { goal: { type: 'destroy', unit: 'tank', count: 3 }, title: 'Hoard Hunters',
                say: [['unknown', 'calm', '…gold in the mountain, boys. Roll up the tanks and blast it open…'],
                    ['cole', 'angry', 'Looters. If they wake it, it wakes angry. Stop those tanks.']],
                after: [['voss', 'shock', 'It is not gold. It is Moon iron, eighty years of it. The dragon sits on it so that nobody can use it.']] }],
            [{ goal: { type: 'collect', item: 'dragon scale', count: 3, where: 'place' }, title: 'Shed Scales',
                say: [['archivist', 'calm', 'Its name is Vyrmathrax. Bring me the scales it has shed. Nothing else has ever cut Moon iron.']],
                after: [['voss', 'glad', 'They cut it like paper! I am saving these. We will want them when that thing lands.']] }],
            [{ goal: { type: 'boss' }, title: 'The Ember Wyrm Wakes',
                say: [['voss', 'sad', 'The Bell has it. It cannot tell friend from foe any more. Tear its wings and bring it down. I am sorry.']] }],
        ],
        fight: { stages: [['cole', 'calm', 'It is on the ground! Mind the breath and finish it.']], enrage: ['voss', 'worried', 'Its throat is white hot. Keep your distance!'],
            escape: ['cole', 'worried', 'It broke off. It will not go far from that hoard.'], back: ['cole', 'worried', 'Wings over the summit. Here it comes.'] },
        outro: [['cole', 'angry', 'That is two guards down. Archivist, what exactly were they guarding us from?'],
            ['archivist', 'sad', 'Ask me again when the last one is gone. I will be ready by then.']],
    },
    {
        id: 'ash', name: 'Ashes Rising', part: 2, boss: 'phoenix',
        recap: ['cole', 'calm', 'Where we are: dragon scales cut Moon iron, and Voss has a bag of them. One old guard is left, and the Archivist owes us an answer.'],
        steps: [
            [{ goal: { type: 'scout', where: 'high', radius: 180 }, title: 'A Second Sun',
                say: [['voss', 'shock', 'Two suns came up this morning, and one of them is moving! Climb and take a look.']],
                after: [['voss', 'glad', 'A firebird! It is circling right where the Bell comes in, as if it wanted to block it.']] }],
            [{ goal: { type: 'collect', item: 'ember feather', count: 4, where: 'high' }, title: 'Burning Feathers',
                say: [['voss', 'glad', 'Close to its feathers, the Bell goes quiet. Catch some for me while they are falling.']],
                after: [['voss', 'glad', 'Wonderful. With these I can jam the Bell. Once, and not for long.']] }],
            [{ goal: { type: 'destroy', unit: 'fighter', count: 3 }, title: 'Fire Chasers',
                say: [['rook', 'worried', 'Those fighters are not mine any more. My people have found buyers for the bird.'],
                    ['cole', 'angry', 'Then nobody will mind. Stop them.']],
                after: [['archivist', 'worried', 'It burns too bright. It means to meet the Moon alone, and it will take the islands with it.']] },
             { goal: { type: 'destroy', unit: 'helicopter', count: 3 }, title: 'Fire Chasers',
                say: [['rook', 'worried', 'Those helicopters are not mine any more. My people have found buyers for the bird.'],
                    ['cole', 'angry', 'Then nobody will mind. Stop them.']],
                after: [['archivist', 'worried', 'It burns too bright. It means to meet the Moon alone, and it will take the islands with it.']] }],
            [{ goal: { type: 'boss' }, title: 'The Undying Phoenix',
                say: [['archivist', 'calm', 'Pyrrhax. Every legend agrees: it dies, and then it gets up again. Save something for the second time.']] }],
        ],
        fight: { stages: [['voss', 'worried', 'The embers are out. This time it will stay down.']], enrage: ['cole', 'worried', 'It is about to burst. Get some distance!'], reborn: ['voss', 'shock', 'It got up! Put out the embers around it, they are shielding it.'],
            escape: ['cole', 'worried', 'It climbed into the sun. Shade your eyes and wait.'], back: ['voss', 'shock', 'Second sun, coming down!'] },
        outro: [['voss', 'sad', 'Only ash. Still warm, though. I am keeping it in a jar.'],
            ['cole', 'angry', 'The last one is gone, Archivist. Your turn.'],
            ['archivist', 'sad', 'Yes. It is time I turned on the light.']],
    },
    // --- Part IV: Ground Control -------------------------------------------------------------------------------------
    {
        id: 'moon', name: 'From the Dark Side', part: 3, boss: 'zombot',
        recap: ['cole', 'calm', 'Where we are: the old guard is gone. We have dragon scales, phoenix feathers, and a man in the dark who promised to talk.'],
        steps: [
            [{ goal: { type: 'collect', item: 'moon shard', count: 4, where: 'high' }, title: 'Falling Stars',
                say: [['otto', 'sad', 'My name is Otto Brandt. I am ninety-nine. In 1946 I was the radio boy of Project Stahlmond. We sent six men to the Moon in an iron suit.'],
                    ['otto', 'sad', 'They could not come back. I was ordered to stop answering their calls. I obeyed.'],
                    ['cole', 'worried', 'Moon rock is falling over the islands. Pilot, catch some before it lands.']],
                after: [['voss', 'shock', 'The shards are ringing! All of them, every 47 seconds.'], ['otto', 'sad', 'Because that is how long I told them to wait between calls.']] }],
            [{ goal: { type: 'destroy', unit: 'ac130', count: 1 }, title: 'The Relay',
                say: [['rook', 'worried', 'My last gunship is answering the Moon. The crew thinks it can command that thing. I thought so too, once.'],
                    ['cole', 'angry', 'It is guiding it in. Shoot it down.']],
                after: [['signal', 'calm', 'Stahlmond to ground. We hear you. We are coming home.']] },
             { goal: { type: 'destroy', unit: 'fighter', count: 3 }, title: 'The Relay',
                say: [['rook', 'worried', 'My last fighters are answering the Moon. They think they can command that thing. I thought so too, once.'],
                    ['cole', 'angry', 'They are guiding it in. Shoot them down.']],
                after: [['signal', 'calm', 'Stahlmond to ground. We hear you. We are coming home.']] }],
            [{ goal: { type: 'scout', where: 'high', radius: 180 }, title: 'Look Up',
                say: [['cole', 'worried', 'Something big is coming down. Climb to the ceiling and get a fix on it.']],
                after: [['signal', 'sad', 'Ground, we can see the islands. We can see your lights. Why does nobody answer?'], ['otto', 'sad', 'They died eighty years ago. The iron kept on calling.']] }],
            [{ goal: { type: 'boss', hpMul: 0.85 }, title: 'From the Dark Side', // the dragon scales of chapter 8: it is a little softer
                say: [['voss', 'angry', 'Dragon scale is loaded and the feathers are burning, so the Bell is jammed. Go for the rockets on its back!'],
                    ['otto', 'sad', 'There is nobody left inside to save. Please, pilot. Let them rest.']] }],
        ],
        fight: { stages: [['cole', 'glad', 'Its rockets are out! Now the cannon arm.'], ['voss', 'glad', 'The cannon is gone! Everything you have, now!']], enrage: ['signal', 'angry', 'Ground! Ground! Why are you shooting?'],
            escape: ['cole', 'worried', 'It climbed out of range. It will come down again, it has nowhere else to go.'], back: ['signal', 'sad', 'Stahlmond to ground. We are trying again.'] },
        outro: [['otto', 'sad', 'Stahlmond, this is ground. I hear you. I am sorry it took so long. You can stop calling now.'],
            ['signal', 'glad', '…ground. Thank you, ground. Stahlmond out.'],
            ['voss', 'glad', 'The Bell has stopped. All over the sea they are going back to sleep.'],
            ['cole', 'glad', 'Good work, pilot. The sky is quiet. Come home.'],
            ['voss', 'shock', 'Um. Pilot? The jar with the ash. It is humming.']],
    },
]);
/** Said before chapter 1 once the story has been finished: the harder rounds are the Bell's echo. */
export const ECHO = Object.freeze([['voss', 'worried', 'It is an echo of the Bell, going round and round the islands. They are waking up again, all of them, and stronger.'],
    ['cole', 'calm', 'Then we do it all again. You know the way, pilot.']]);
