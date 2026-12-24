/**
 * What is said in the raid under the World Tree: the talking heads of the comms panel (ui/questHud.js), with faces of their own
 * (raidFaces.js). Every phase is announced by somebody, friend or foe, and closed by somebody.
 *
 * The story. The World Tree burns with the light of every night lamp a child has ever gone to sleep by. The toys who are still loved live
 * under it. The others were put away in a wardrobe at the bottom of the valley, and moths got in. One moth ate the light of a last lamp in
 * there and grew: he has told the forgotten ones that the tree has no room for them. That is not true, and at the end they are told so.
 *
 *   talk(key) → [lines before, lines after], each [speaker, mood, text] as radioStory takes them; key: a stage's id, or its kind
 */
import './raidFaces.js';

export const CAST = Object.freeze({
    button: { name: 'CAPTAIN BRASSBUTTON', role: 'Tin soldiers', color: '#ff8a6a', face: 'raid.button' },
    tamtam: { name: 'TAM-TAM', role: 'First cymbal', color: '#ffc24a', face: 'raid.tamtam' },
    moss: { name: 'GRANDMOTHER MOSS', role: 'Keeper of the World Tree', color: '#7af0c0', face: 'raid.moss' },
    frost: { name: 'FROSTISLAV', role: 'Captain of the moth-eaten', color: '#9fe0ff', face: 'raid.frost' },
    nightcap: { name: 'BARON NIGHTCAP', role: 'Captain of the moth-eaten', color: '#c0b0ff', face: 'raid.nightcap' },
    rogal: { name: 'THE ROCKING KHAN', role: 'Captain of the moth-eaten', color: '#ffb070', face: 'raid.rogal' },
    stove: { name: 'CINDERBELLY', role: 'Captain of the moth-eaten', color: '#ff8a4a', face: 'raid.stove' },
    archimoth: { name: 'ARCHIMOTH', role: 'Lord of the wardrobe', color: '#ff7a5a', face: 'raid.archimoth' },
});
const { button, tamtam, moss, frost, nightcap, rogal, stove, archimoth } = CAST;

export const TALK = Object.freeze({
    way1: [[
        [button, 'worried', 'Look back once, rider, and then never again. That was our home. Column, by twos: MARCH!'],
        [moss, 'calm', 'There is a warm wind up the valley tonight. The tree is breathing for you. Lie down on it.'],
        [tamtam, 'glad', 'I hear boots! Tin boots! One, two, one, two. Drummers, answer them!'],
    ]],
    way2: [[
        [tamtam, 'worried', 'Our bridges are burning. Keep the beat, everybody. As long as we keep the beat we are not running away.'],
        [button, 'calm', 'We are not running away. We are the rearguard. It is the same thing, but with a better posture.'],
        [moss, 'calm', 'I see your lights under the great root. Come in, children. It is not far now.'],
    ]],
    bears: [[
        [moss, 'worried', 'Rider, every night lamp a child ever slept by shines in this tree. Tonight the old wardrobe has opened, and its moths eat holes in the very air. What was forgotten in there steps out of them, and wants that light.'],
        [button, 'calm', 'Captain Brassbutton, tin infantry! We hold the first gate. Sound the bugle, and mind the seamstress behind them.'],
    ], [[button, 'glad', 'Ha! Stuffing all over the road. Poor devils, though: some of them I knew.']]],
    moths: [[[button, 'worried', 'Moths! They are after the banner. My men will follow it anywhere, but not if it is full of holes!']], [[button, 'calm', 'It still flies. More hole than cloth, but it flies.']]],
    frost: [[
        [archimoth, 'calm', 'Let me send you somebody who knows what waiting is.'],
        [frost, 'angry', 'Three summers at the bottom of the freezer. THREE. Nobody asked for me. Now I shall ask for you.'],
    ], [[frost, 'sad', 'It is so warm… is that what it is like?'], [button, 'calm', 'This camp is done for. Whoever can still march: up the valley, to the monkeys!']]],
    nightcap: [[
        [archimoth, 'calm', 'They are tired, little rider. Let my Baron put them to bed.'],
        [nightcap, 'glad', 'Hush now, hush. Close your eyes, tin men. One little song, and nobody has to be brave any more.'],
    ], [[nightcap, 'sad', 'Only… five more… minutes…'], [button, 'calm', 'This camp is done for. Whoever can still march: up the valley, to the monkeys!']]],
    spiders: [[
        [tamtam, 'glad', 'Tin men! Come in, come in! Here we fight in four-four time! Beat our drum, rider, and we wake!'],
        [tamtam, 'shock', 'Oh no. Spiders. They wind you in until you cannot clap!'],
    ], [[tamtam, 'glad', 'Clap, clap! All hands free! Did you hear? That was almost music!']]],
    giants: [[[tamtam, 'worried', 'The ground shakes, and it is not me! Thirty bears sewn into three. The great drum will throw them back: fly over it!']], [[button, 'glad', 'That is the last of the big ones. I counted them. Twice.']]],
    rogal: [[
        [archimoth, 'angry', 'You make a noise. I have somebody who likes noise.'],
        [rogal, 'angry', 'Back and forth! Back and forth! Forty years they rode me, and never got anywhere! TODAY WE GET THERE!'],
    ], [[rogal, 'sad', 'Who… will rock… me now?'], [tamtam, 'worried', 'The tents are burning. Two of us go with you, rider. To the tree! Quick, before the beat stops!']]],
    stove: [[
        [archimoth, 'angry', 'You make a noise. I have somebody who eats noise.'],
        [stove, 'glad', 'Hrrrm. I kept the nursery warm. Do you know with WHAT, that last winter? Come nearer. I will show you.'],
    ], [[stove, 'sad', 'I am… going… out.'], [tamtam, 'worried', 'The tents are burning. Two of us go with you, rider. To the tree! Quick, before the beat stops!']]],
    coals: [[
        [moss, 'calm', 'So you have come all the way. Good. There is nothing behind us now but the tree itself.'],
        [moss, 'worried', 'They throw fire at the roots! My spring is full of dew: fly through it, then low over the flames.'],
    ], [[moss, 'glad', 'The bark is black, but under it, it is green. Thank you, child.']]],
    wyrms: [[[moss, 'worried', 'Do you hear the wire? They are stealing my fireflies, in jars! Set them free. We shall need every one of them.']], [[moss, 'calm', 'They have not forgotten how to shine. Remember that, when he comes.']]],
    boss: [[
        [archimoth, 'calm', 'I was so small, once. One lamp, in one window. Then they put it out, and shut the door.'],
        [archimoth, 'angry', 'Now I am large, and there is one light left in the world. MINE.'],
        [moss, 'worried', 'Those are our lanterns on his belt! And if he climbs: bugle, drum and dew bell. The fireflies know the tune.'],
    ], [
        [archimoth, 'sad', 'It was… only… so dark in there.'],
        [moss, 'glad', 'Leave the wardrobe open, rider. There is room under this tree for the moth-eaten, too. There always was.'],
    ]],
});
export const talk = key => TALK[key] ?? [];
