/**
 * The Toybox's story, "The Broken Lullaby": what is said and asked for in each chapter. Where the chapters lie, how they are joined and what they
 * yield is in route.js; how it runs, in index.js. Fetched only on a story page (?toybox=<place>&story).
 *
 * The story. Grandpa built a music box, and its lullaby puts every toy in the neighbourhood to sleep. One evening it breaks off in the middle of a
 * bar. Whoever cannot sleep gets cross, and that is all that is wrong with the bosses here: nobody is wicked, everybody is overtired.
 *   I    Nobody can sleep   A lady on one leg has taken the box to pieces and given them away. The spring is in Jack, the cylinder in the town on the rug.
 *   II   Seven teeth        The comb has seven teeth, one for each note. The trail goes to the grandparents: one thing leads to the next, and
 *                           often it is the pilot's own doing (the window opened in the kitchen lets the magpie in, the broken dam floods the lake).
 *   III  Time moves on      The church clock has stood still, so the evening has never ended. Mended, it lets the year go on: school, autumn, December.
 *                           In the planetarium the lady turns out to be the dancer from the box herself. The key is in the toy shop.
 *   IV   The empty place    When the lullaby ends, the lid shuts, and she stays in the dark. So the box is not mended by force: somebody holds the
 *                           lid open, and she sits down on Christmas Eve at the place that is always laid for one more.
 *
 * CHAPTERS[id]   { draw     the ids of the stages this chapter wants where the place has a choice (draw.js); the others are the classic ones
 *                  why      { stage id or kind: the line said when it begins }: the place's own where there is none
 *                  step     { stage id or kind: a title of its own }
 *                  intro    said on arrival · before: { stage id or kind: lines } · outro: said when the boss is beaten
 *                  clues    { place: the riddle of the way there }; the way to a place off the road is only a rumour, said in passing }
 *                  own      the place has scenes of its own (the raid): the story's lines wait until those are said
 * A line is [speaker, mood, text]: a key of CAST, a mood of ui/portraits.js, one or two short sentences.
 */
export const CHAPTERS = Object.freeze({
    // --- I. Nobody can sleep -----------------------------------------------------------------------------------------
    room: {
        draw: ['marbles', 'jack'],
        why: { lullaby: 'It is bedtime. Fly to the music box on the desk and start the lullaby', marbles: 'Somebody ran off in the dark and knocked the marbles over. Follow them', fight: 'They have not slept, and they let nobody near the box with the crank. Shoot down all the tin soldiers in the room.', jack: 'That spring he bounces on is far too good for a clown in a box. Shoot the padlocks off his box, and then shoot at him when he jumps out.' },
        intro: [['teddy', 'calm', 'Evening, pilot. Teddy Oatmeal, night watch. Lamp off, blankets up, and now the lullaby, as every night.']],
        before: {
            marbles: [['teddy', 'shock', 'It broke off! In the middle of a bar! In sixty years it has never done that.'], ['teddy', 'worried', 'Without it nobody here can sleep. And toys who have not slept… you will see. Follow the marbles, somebody was in a hurry.']],
            jack: [['jack', 'angry', 'Sleep? SLEEP? I have a new spring! A lady gave it to me. She said: from today, no more bedtime!']],
        },
        outro: [['jack', 'sad', 'Take it. It never lets me sit down. She hopped off on one leg… only on one. Good night.'], ['teddy', 'glad', 'The spring of our music box! So she took it apart and gave the pieces away. Find the way she left by.']],
        clues: { rug: 'Homework is done up on the desk. Nobody ever looks down below it', aquarium: 'And I keep hearing bubbles under the floor, in the corner behind Jack. I am a bear, I may be wrong.' },
    },
    aquarium: {
        draw: ['pearls'],
        why: { air: 'Nobody has slept, nobody has cleaned, and the water is soup. Follow the hose: three snails are sitting on it. Shoot them off.', boss: 'He has been scraping the glass for three nights and dreams of nothing but dirt. Swim close to him and use the sonar with [bomb]: the fish will tickle him.' },
        intro: [['teddy', 'glad', 'So it was bubbles! The living-room aquarium. The lullaby used to come down through the floor to them.']],
        before: { boss: [['pleco', 'angry', 'Do not touch my green. As long as I scrub, I do not have to notice that I am tired.']] },
        outro: [['pleco', 'glad', 'Clean water… You know what? I will come on Christmas Eve and bring mushroom soup. It is NOT made of algae.']],
        clues: { rug: 'Every treasure chest has a map in it. This one is a plan of a town' },
    },
    rug: {
        draw: ['town', 'crusher'],
        why: { dominoes: 'The gates of the town are shut. Topple the dominoes, and the atlas falls and opens them', town: 'Our cylinder is in the music box on the square, back to front: a lullaby backwards is a march. It winds up every tank in town. Stop the tanks, and then shoot between the plates of the music box.', crusher: 'He has been marching since that night. Stand in front of something hard. Get out of his way when he charges.' },
        intro: [['teddy', 'worried', 'The town on the rug. You can hear music, but listen: that is our lullaby, and it is running backwards.'], ['teddy', 'calm', 'No runway here. Take the wind-up tank.']],
        before: { crusher: [['crusher', 'angry', 'LEFT! RIGHT! LEFT! A lady on one leg gave us the tune. She could only do LEFT!']] },
        outro: [['crusher', 'sad', 'On my back at last. So this is what lying down is like…'], ['teddy', 'glad', 'Spring and cylinder! Only the comb is missing, the one that rings the notes. But look: his trucks are driving off with something shiny!']],
        clues: { sandbox: 'A road does not end where the rug ends. Follow it past the station, to the light under the door', birthday: 'Confetti on the carpet, and the corner of a tablecloth. Somebody up there had a party, and nobody has cleared the table' },
    },
    birthday: {
        why: { muster: 'Corporal Button has three men left. Two are up on the biscuits, three sit under a glass. The bridge needs all eight. Put the ring on a place and send the squad there with [missile].', siege: 'Jelly bears. They stick to an order as they stick to everything: nobody gets to the cake. Knock the two towers down with the catapult, and then have the squad open the gate.', boss: 'Five candles, and all of them still burning. He will not lie down before somebody has made the wish. Put the candles out with sugar from the catapult.' },
        intro: [['teddy', 'worried', 'Somebody turned five here. A week ago. Look: the cake has not even been cut.']],
        before: { boss: [['marzipan', 'angry', 'Halt! Nobody touches the cake! First the candles, then the wish, then the knife. Those are the RULES!']] },
        outro: [['marzipan', 'sad', 'You have put them out… all five. Then somebody can make the wish now. Quickly, I am so… tired…'], ['teddy', 'glad', 'I made it for you, Marshal. One does not say it aloud, but it has a pillow in it.']],
        clues: { sandbox: 'The party bag at the end of the table: a little spade, a bucket, and sand running out of a hole' },
    },

    // --- II. Seven teeth ---------------------------------------------------------------------------------------------
    sandbox: {
        draw: ['digger'],
        why: { convoy: 'The Crusher\'s last trucks are carrying off a tooth of the comb, and the digger\'s fuel. Follow them by tank and destroy them all.', siege: 'The tooth is safe in the castle, but something big is digging out there, and a tank is no match for it. I am calling your plane over the flagpole. The tin soldiers want to cut us off: hold the castle until the plane is here.', digger: 'It has dug all night because it cannot stop. Now it has broken into the castle and taken the tooth. Good that your plane is here: fly up to it and shoot its tracks off.' },
        intro: [['teddy', 'calm', 'Grandpa\'s farm! We drove further than I thought. Under a door, everything is a little nearer than it is by car.'], ['teddy', 'worried', 'Stop those trucks. A comb without teeth cannot play.']],
        before: { digger: [['digger', 'angry', 'She said: bury it so deep that nobody finds it. How deep is that? I shall just keep going!']] },
        outro: [['digger', 'sad', 'Out of fuel. Oh. Is it always this quiet?'], ['teddy', 'glad', 'The first tooth: G! Listen, the lullaby has one note again. The comb had seven, and grandpa will know where to look.']],
        clues: { workshop: 'Why did that digger stand in the same spot all day? What was it sitting on?', bathroom: 'The drain pipe is gurgling. Somebody is running a bath at the other end.' },
    },
    bathroom: {
        why: { taps: 'Bath time was before bedtime. No bedtime, no bath: the tub is dry. Shoot the taps on', boss: 'She has been on watch since the lullaby stopped. Her guns first. Shoot at them, for shots bounce off the rubber.' },
        intro: [['teddy', 'glad', 'Out of the plughole! Every pipe in this house knows every other pipe.']],
        before: { boss: [['quack', 'angry', 'Nobody has relieved me! An Admiral does not leave the bridge until somebody says good night!']] },
        outro: [['quack', 'glad', 'Good night, you say? At last. I shall bring herring in oil on Christmas Eve. Do not ask what a duck has to do with herring.']],
        clues: { workshop: 'Grandpa\'s overalls are in the wash. Sawdust in the drum: it all goes back to where it came from' },
    },
    workshop: {
        why: { fuses: 'Grandpa\'s drawing of the box hangs on the crane, and there is no power. Pick up the three fuses one by one, and take each to the fuse box beside the big switch', charge: 'The fuses are in, but the crane\'s battery is flat. Shoot the big switch to charge it, and shoot whatever comes for the leads', convoy: 'The train takes the battery to the crane. All three points are set wrong: shoot each signal before it gets there', hoist: 'The drawing says who has the second tooth: the Driller, behind his weights and his steel plate. The magnet follows you, so lift them off the bench and drop them into the blue barrel', boss: 'That is not a bit in his chuck, it is a tooth of our comb. The battery at his foot is his weak spot. Shoot at it.' },
        intro: [['grandpa', 'calm', '"Music box, for Helena. Spring, cylinder, comb of seven teeth, key. And the little dancer." That is my writing. Look after it.'], ['teddy', 'calm', 'He is on the road, and home on Christmas Eve. By then it has to play, pilot.']],
        before: { boss: [['driller', 'angry', 'Finest steel I ever held! Sings when it turns! And as long as it sings, I do not nod off!']] },
        outro: [['driller', 'sad', 'Pull the plug. Please. My ears are ringing.'], ['teddy', 'glad', 'Tooth two: D! And there is flour on the floor, with small round dots in it. The tips of one shoe. Always one.']],
        clues: { kitchen: 'One chimney, two stoves. It smells of soup in here, and nobody is cooking', barn: 'Under the shelves there is straw. Now who carries straw into a workshop?', desert: 'Sand is running out of the wall at the bottom, and behind it something hums like a fan' },
    },
    desert: {
        why: { march: 'Four wind-up tanks set out to look for the tune, and nobody told them the way back. Light the lamp posts one after the other, and shoot whoever waits between them with [fire].', well: 'Nobody here has slept, and everybody is thirsty. Then people quarrel over a well. Keep them away from it with [fire] until they have had enough.', raid: 'At last somebody who sleeps, and we have to wake them. I am sorry, truly. Without fuel they will go home to bed. Shoot all four stacks of barrels with [fire].', boss: 'With ears like that one hears every clock in the house. He only wants it to be quiet. Shoot at his ears with [fire], and do not stay where you fired.' },
        intro: [['teddy', 'worried', 'Grandpa\'s sand tray. He tried out his tanks here. I do not remember any wind, though.']],
        before: { boss: [['fennec', 'angry', 'WHO is ticking there? Since the tune broke off I hear every clock in this house! I turned the fan on so that I hear NOTHING!']] },
        outro: [['fennec', 'calm', 'It is quiet. Is it really quiet? Then I shall fold my ears and lie down. Leave the fan off, please.'], ['teddy', 'sad', 'So that is where the storm came from. Somebody only wanted not to hear anything. I know that well.']],
        clues: { kitchen: 'The sand is dry, but over there it smells of soup. The four tanks have already set off' },
    },
    barn: {
        draw: ['hens'],
        why: { maze: 'He mowed all night and laid the bales round himself like a wall. Straw swallows shells: roll a round one through', hens: 'The hens do not know whether it is morning or evening. Neither do we. Drive them home. Drive up behind them, and they run ahead of you.', grain: 'Bring the grain in before he eats that as well. It is what lures him out. Fire the mortar ([missile]) at the hatches of the granary, and then guard the wagon.' },
        intro: [['teddy', 'worried', 'It has been the same evening for an awfully long time. Look at the sun: it does not move.']],
        before: { boss: [['bison', 'angry', 'Grandpa says: we rest when the sun is down. IT WILL NOT GO DOWN!']] },
        outro: [['bison', 'glad', 'Mown is mown. I will bring kutia on Christmas Eve, from my own wheat. And hay to go under the tablecloth.']],
        clues: { kitchen: 'Grain, mill, flour, kitchen. Drive to where the grain is on its way to becoming bread', field: 'Beyond the yard the stubble goes on, and there somebody is ploughing.' },
    },
    field: {
        why: { plough: 'Whoever has worked all day falls asleep without a lullaby. Let us try that on the moles. Close every mole in with furrows from your plough.', harvest: 'The boars have not closed an eye for days. Take the wheat away, and they go home to bed. Mow it, and honk at them with [fire] when they stand in the way.', mud: 'Three neighbours wanted to go and look for the tune. This is how far they got. Pull each of them out of the mud with the rope.', boss: 'She is the only one far and wide who sleeps soundly. We need to know how she does it. Mow the weeds round her, cut her roots, and pull her out.' },
        intro: [['teddy', 'glad', 'Grandpa\'s field! Put the guns away, pilot. Nobody shoots here. Here we plough.']],
        before: { boss: [['teddy', 'worried', 'Shh. The Turnip. She has slept since the spring, and now we have to get her out of bed. I am ashamed of myself.']] },
        outro: [['grandpa', 'calm', '"If you cannot do it alone, call the others. It worked for the turnip, too." That is on the back of the drawing.'], ['teddy', 'glad', 'She is not coming to supper as a guest, she says. She is coming as a turnip, and she will be in every dish.']],
        clues: { kitchen: 'The cart with the Turnip stops in front of the cottage. Whoever is at home there is making soup', wheat: 'Smoke stands over the neighbour\'s wheat, and a warm draught comes out of the old cellar in the field.' },
    },
    wheat: {
        why: { belt: 'It is so hot because it has been noon for days, just as it has been evening in the barn. Now the wheat is burning. Mow a belt across it, and then plough that belt with the tractor.', ditch: 'Grandpa\'s father dug that ditch, for a day like this one. Dig out with [fire] what has silted up, and the pond will do the rest.', barn: 'All the hay for Christmas Eve lies in that barn. Fill the tank at the ditch, and pour water with [fire] wherever burning straw comes down.', boss: 'I know who that is. She walks through the corn at noon and sends everybody into the shade to sleep. And this year nobody can sleep. Cool her down first, then we shall talk to her.' },
        intro: [['teddy', 'worried', 'Smoke, pilot! Grandpa\'s neighbour has the ripest wheat far and wide, and it is on fire.']],
        before: { boss: [['midday', 'angry', 'NOON is for RESTING! I walk and I walk, and nobody lies down! And who has kept a sheaf for me? NOBODY!']] },
        outro: [['midday', 'calm', 'A sheaf. With the quails still in it. So you have not forgotten me after all. I shall close my eyes, only for a moment…'], ['teddy', 'glad', 'It is raining! And that sheaf goes into the corner of the room on Christmas Eve, just as it did when Grandpa was small.']],
        clues: { kitchen: 'They have set the table in the cottage for everybody who helped, and there is fresh bread. The door stands open', roztocze: 'At the edge of the field a small blue light goes down into the ground. Grandpa used to say that it leads over the hills, to Roztocze.' },
    },
    roztocze: {
        why: { mow: 'Kasztan the horse is waiting in the yard, and the wheat has to come in before the storm. Mow it, and when the tank is full, call him with [fire]. Keep off the kurgans: somebody has been asleep there for four thousand years.', press: 'The straw lies just where you drove. Press it into bales with the tractor: small square ones or big round ones, [missile] changes over. We need the hay and the straw for Christmas Eve.', load: 'Do you hear it rumble? The bales go on the wagon now. Take the fork, or honk with [fire] beside the Cyclops. He has only one eye, but a very long arm.' },
        intro: [['teddy', 'glad', 'Hills, storks, and wheat up to the sky! This is Roztocze, pilot. Grandpa came here for the harvest every summer.'], ['grandpa', 'calm', '"Whoever sleeps under a kurgan sleeps well. Do not plough there, and do not shout." That is what it says beside the drawing of three hills.']],
        before: {},
        outro: [['teddy', 'glad', 'The last bale is up, and there comes the rain! The wreath goes to the house, and one sheaf of straw goes under the tablecloth on Christmas Eve.'], ['teddy', 'calm', 'Look at the kurgans, pilot. Small blue lights. Grandpa said they show the way to whoever has left them in peace.']],
        clues: { kitchen: 'The blue lights dance behind the kurgan just east of the road. It smells of bread there, and somebody is laughing in a kitchen', hillfort: 'Behind the house a pit glows like old bronze, and out of it comes a horn that no farmer ever blew' },
    },
    hillfort: {
        why: { vanguard: 'The legion wants the village, and the road winds round it three times. Drive onto the price tags between the lanes, put up towers with your acorns, and shoot with [fire].', breach: 'They have found the hole in the fence in the east. Now they come from two sides, with catapults and rams. When a stone has put a tower out of work, drive up to it and blow the horn with [flares].', boss: 'The Legate comes in person, in a tortoise of bottle caps on four thread reels. Shoot the reels off with [fire], best where many of your towers reach it.' },
        intro: [['teddy', 'worried', 'An orchard in autumn, and a whole village of chestnut men! Somebody made them one rainy Sunday and forgot them under the trees.'], ['teddy', 'calm', 'They have kept the old customs ever since: a ring of stones, a stag with antlers, and no going to bed before the moon is up.']],
        before: { boss: [['legate', 'angry', 'I have an order here to take this village. It is signed! Well, it WAS signed. The rain has been at it.']] },
        outro: [['legate', 'sad', 'Four thread reels! Do you know how many forms one thread reel takes? ... Is that chestnut soup I smell?'], ['teddy', 'glad', 'They have given him a bowl and a seat by the fire. He says he will report that the village could not be found.']],
        clues: { kitchen: 'Behind the last apple tree a warm light comes out of the ground, and it smells of roast chestnuts and bread' },
    },
    kitchen: {
        draw: ['mixer'],
        why: { steam: 'You can hardly see your own nose. Kettle off, hood on, and open that window. Shoot at all three.', soup: 'Grandma has dozed off on her feet. Save her soups: the lid that jumps most boils over first. Shoot its knob.', mixer: 'Our tooth is whirling in his bowl. He mixes with three tools: shoot them off' },
        intro: [['teddy', 'glad', 'Grandma\'s kitchen. I smell gingerbread. We are allowed to save a tooth and lick a spoon, in that order.']],
        before: { mixer: [['mixer', 'glad', 'Faster! FASTER! The lady said: whoever stops, falls asleep! So I am whipping AIR!']] },
        outro: [['mixer', 'shock', 'Oops. Something flew out of the bowl.'], ['teddy', 'shock', 'The tooth! It is on the sill… no! A magpie! She came in by the window. By the window that WE opened.']],
        clues: { treehouse: 'She went out the way she came in. You opened it for her yourself', playground: 'Behind the fridge it buzzes, and it smells of jam. I would not put my nose in there.', pastry: 'There is a gap under the tiled stove. It is warm in there, it smells of yeast, and something is sighing' },
    },
    pastry: {
        why: { rollout: 'She has left the dough to itself and gone to look for her glasses. Dough that is left to itself has ideas of its own. Roll the whole cake flat before it rises again.', cutters: 'Six cutters, one for every place at the table. A thin man can stand on his own feet. A fat one only runs away. Roll the dough thin round each, and then drive over the cutter.', boss: 'He has made three hundred loaves rise, and never once was he allowed to be something himself. Push him away from the stove, to the cold window.' },
        intro: [['teddy', 'glad', 'Grandma\'s board! I once fell asleep on it and was nearly baked. Drive slowly, the dough likes that. It does not like haste.']],
        before: { boss: [['zakwas', 'angry', 'Three days by the stove! Everybody says: how nicely he RISES. And then they put me into somebody ELSE!']] },
        outro: [['zakwas', 'glad', 'I have arms. I have BUTTONS! Look, everybody, I have become something!'], ['teddy', 'calm', 'The biggest at the whole table. If anything ever happens to your little ones, up there in the tree, somebody will come for them. I promise.']],
        clues: { treehouse: 'You have opened the window yourself. Out there, in the tree across the garden, somebody has left a light on', clinic: 'Somebody left the window open too long, and now the nursery smells of raspberry tea and eucalyptus' },
    },
    clinic: {
        why: { triage: 'Four plushies caught a chill from the open window. Pick them up with [fire] and bring them to the clinic tent.', ward: 'The germs are coming for the clinic along the bandages! Drive onto the price tags on the quilt to put up aid stations, and fill them up with [missile] when they run dry.', boss: 'Baron Fever is shivering at 41 degrees. Do not fight him: drive onto the care pads in the right order, and use each of them with its own key until he is down to 36.6.' },
        intro: [['teddy', 'worried', 'Achoo! That open kitchen window let a draught into the whole house. Good thing Pola the ambulance is on duty.']],
        before: { boss: [['fever', 'angry', 'Brrr! Forty-one degrees and THREE blankets! Do not come near me with cannons — bring me tea, ice, and some peace!']] },
        outro: [['fever', 'glad', 'Thirty-six point six... oh, that is lovely. Thank you, little ambulance. I think I can finally sleep now.'], ['teddy', 'calm', 'No cannons, no bruised noses — just warm tea and the right order. Up in the tree house, somebody is still waiting.']],
        clues: { treehouse: 'The nursery window opens onto the garden. Up in the branches, a lantern still burns in the tree house' },
    },
    playground: {
        draw: ['rings', 'wasps', 'queen'],
        why: { rings: 'Nobody has called the children home, for it does not get dark. Fly the hoops: the last one lets the balloons go', pop: 'Grandma\'s jam, seven jars. It will bring them all out. Shoot the balloons that carry them.', queen: 'A hive that never sleeps has a queen who never sleeps. Shoot her guards first, and then the queen.' },
        intro: [['teddy', 'calm', 'The village playground. The same evening here too, and still not a mother calling anybody in.']],
        before: { queen: [['queen', 'angry', 'Ten thousand children, and not one of them will go to bed! Do you know what that is LIKE?']] },
        outro: [['queen', 'glad', 'A moment\'s peace. I will come on Christmas Eve with gingerbread, filled with jam. Without the children.']],
        clues: { treehouse: 'Down on one end, up on the other. That is how you get into a tree without a ladder', fossil: 'Behind the sandpit somebody has dug a hole, a deep one. Far below a barrel drips' },
    },
    fossil: {
        why: { ditch: 'He cannot sleep, for he cannot turn over. The plaster has to be wet first, and the barrel lies over there. Dig a ditch along the string, so that the water runs to it.', funnels: 'Somebody has taken three bones from the box. He sits on one and says it was always his. Fill the funnels of all three ant lions with earth.', boss: 'They promised him Sunday. Which Sunday, they did not say. Tear off his plaster, and give him back his three bones.' },
        intro: [['teddy', 'worried', 'A dig! With a string and little flags, all very proper. Only nobody has dug here since June.']],
        before: { boss: [['saur', 'angry', 'Forty-two bones, it says on the box! I have counted! In here one has TIME to count!']] },
        outro: [['saur', 'glad', 'Forty-two. Exactly forty-two. Wake me on Sunday, would you? Any Sunday.'], ['teddy', 'calm', 'He was not angry, you know. He had only been lying on something hard.']],
        clues: { treehouse: 'A ladder leans on the old apple tree. Up there somebody has built a house' },
    },
    treehouse: {
        why: { ladder: 'The ants smell the gingerbread on you. Pull the ladder up: three turns of the crank. Shoot the crank or fly through it.', waves: 'She is hiding behind her lodgers. Ring the bell: a shutter opens, and what is behind it comes in. Shoot down everything that flies in.', boss: 'She is afraid of the dark, and what shines keeps her company: your torch, your alarm clock, our tooth. Shoot at her until she drops something, and take it to the shelf. If you shine the torch at her, she will stop and stare.' },
        intro: [['teddy', 'worried', 'There is her nest, up in the corner. Do not be cross with her. She collects bright things because she is afraid of the dark.']],
        before: { boss: [['magpie', 'angry', 'Mine! What shines is mine! I swapped with the lady too: a tooth for a feather, a tooth for a feather!']] },
        outro: [['magpie', 'sad', 'Take it. The other one I dropped in the stream, in the storm. The beaver has it. He says it makes a splendid nail.'], ['teddy', 'glad', 'Tooth three: B! We will leave her the torch. With a light on, she need not steal any more. And look, the hatch is opening: down to the stream.']],
        clues: { stream: 'We pulled the ladder up. But the hole the ladder came through is still there', garden: 'Somebody has left the telescope pointing at the garden. In the garden it is already night. How can that be?' },
    },
    garden: {
        draw: ['flowers'],
        why: { call: 'That star up there is playing our lullaby, the piece we still have. Play it back on the bottles', boss: 'She has heard it every evening for sixty years, from very far away. And now it has stopped. Shoot out the lamps on her rim.' },
        intro: [['teddy', 'shock', 'Night! It is night only here, as if somebody had saved up a little piece of it. And up there somebody is humming.']],
        before: { boss: [['saucer', 'worried', 'WHERE IS THE SMALL SONG. WE NAVIGATE BY IT. WITHOUT IT WE HAVE COLLECTED COWS.']] },
        outro: [['saucer', 'glad', 'COWS RETURNED. WE SHALL COME ON THE EVENING OF THE FIRST STAR. WE BRING PIEROGI. THEY HAVE OUR SHAPE.']],
        clues: { stream: 'The pool is overflowing, and the water knows the way downhill' },
    },
    stream: {
        why: { frogs: 'The stick gate is jammed, and its lever wants weight. Take four frogs along. Bring them to the basket on the lever.', boss: 'Our tooth is a nail in his dam. If the dam goes, the water goes too. All of it. Shoot the marked posts out of it.' },
        intro: [['teddy', 'calm', 'Into the boat. I am not coming along: a teddy bear and water, that is three days on the washing line.']],
        before: { boss: [['beaver', 'angry', 'It has been a working day since that tune stopped! Overtime! Eleven dams! And this one gets a STEEL nail!']] },
        outro: [['beaver', 'shock', 'My dam! Oh dear. There is a lake down there. And there is somebody\'s seaplane on the lake.'], ['teddy', 'worried', 'Tooth four: E! And a flood, and that was us. We had better go after it.']],
        clues: { lake: 'Do not look for the way. Turn the engine down and let the water take you to where it wants to go' },
    },
    lake: {
        why: { salvage: 'Our flood has tipped grandpa\'s seaplane over. Three parts of it lie on the bottom: bring them to the landing net', tow: 'What we broke, we mend. Tow it out to where there is room to take off. Swim up to its raft to take the rope.', boss: 'It snaps at everything that glitters, and the flood brought it a tooth. Wait until it leaps out of the water, and shoot off its hooks.' },
        intro: [['grandpa', 'calm', '"The seaplane is for flying to Helena across the lake. It takes four minutes, and I always wish it were longer."'], ['teddy', 'worried', 'And we have sunk it. Quick, before he reads on.']],
        before: { boss: [['wobbler', 'angry', 'Gulp! Bright! Gulp! Brighter! It tinkles in my belly and I cannot SLEEP!']] },
        outro: [['wobbler', 'sad', 'Hic. Out it is. Oh, that is good.'], ['teddy', 'glad', 'Tooth five: A! But do you see the sun? It has been setting since the first day. Somewhere time has stopped.']],
        clues: { belfry: 'On Sundays grandpa rows across to church. His boat could find the way by itself', deep: 'There is a whirl turning in the middle of the lake. Do not fly too near, it goes down very, very deep.', camp: 'Over there a thread of smoke goes up from a raft. Somebody has let a lantern drift, or a fire' },
    },
    camp: {
        why: { embers: 'Three campfires left burning, and everybody is asleep. Fill the tank at the jetty: it holds enough for two. Then pour it on them with [fire].', meadow: 'He shakes himself, and the grass is dry. The tents must not burn, whoever is lying in them has slept so little. Put the sparks out, and wet the grass in front of the tents.', boss: 'Nobody said good night to him. So he got up and went to look for wood. Wet the woodpiles he runs to, and he will shrink.' },
        intro: [['teddy', 'worried', 'Scouts! They were to keep watch in turns. By the sound of it they are snoring in turns.']],
        before: { boss: [['bonfiend', 'angry', 'They sang! They told stories! And then they simply WENT TO BED, and nobody said a word to me!']] },
        outro: [['bonfiend', 'glad', 'So I may stay? In a circle, with stones? And you are not cold? Then neither am I.'], ['teddy', 'calm', 'He did not want the wood at all. He only did not want to be the last one awake.']],
        clues: { belfry: 'From the watchtower one sees the church across the water. Its bell has been striking the same hour all night' },
    },
    deep: {
        draw: ['shy', 'lantern'],
        why: { home: 'Three toys the flood has carried down, and they are afraid. Ping, listen, and bring them to the diving bell. The sonar is on [bomb].', boss: 'She lights the way for everybody who cannot sleep. The way into her mouth. Use the sonar ([bomb]) to see which light is hers, and shoot at it.' },
        intro: [['teddy', 'worried', 'Can you hear me? It is always night here. And yet they do not sleep either: it is not the dark that does it.']],
        before: { boss: [['lantern', 'calm', 'Come to the light, little one. I have been awake so long that I have forgotten what I was waiting for.']] },
        outro: [['lantern', 'glad', 'For company, then! That was it. I will come on Christmas Eve, with cranberry jelly. It glows. It is supposed to.']],
        clues: { belfry: 'A bell is a bell, whether it dives or rings. Swim into it from below' },
    },

    // --- III. Time moves on --------------------------------------------------------------------------------------------
    belfry: {
        why: { pigeons: 'The clock has stopped, and so has the evening. Open the shutters and shoo the pigeons out of the works. Fly through the ring at the latch, and then close past the pigeons.', gears: 'Three gears are missing. Each one you put back moves the evening on a little: mind the pendulums. Find them, and take each to the clockwork under the dial.', boss: 'She is a hundred years late, and she wants it all back at once. She only comes out on the hour: move the hands. Shoot at the minute hand to do it, and at her when she comes out.' },
        intro: [['teddy', 'shock', 'So that is it. The church clock. There is a tooth of our comb stuck in the works, and the whole world is waiting for the next tick.'], ['lady', 'calm', 'Leave it as it is. It is a beautiful evening. Why must it ever be over?']],
        before: { boss: [['cuckoo', 'angry', 'LATE! Late by thirty-six thousand five hundred evenings! WHO SIGNED FOR THIS?']] },
        outro: [['cuckoo', 'calm', 'Cuckoo. One tick. Everything on time. Autumn, you may come in.'], ['teddy', 'shock', 'Tooth six: C! And… the leaves are turning. Pilot, the summer is over. We did that. Christmas Eve is no longer far off!']],
        clues: { classroom: 'She comes out by her little door on the hour. Nobody has ever asked what is behind it', fair: 'Hear the barrel organ? It comes up through the hole where the bell rope hangs.' },
    },
    fair: {
        draw: ['gallery', 'fire'],
        why: { gallery: 'The merry-go-round has blown its fuses, turning since for ever. First prize at the gallery: three new ones. Shoot the tin ducks to win them.', boss: 'The clock has struck, it is time to go home, and he does not want to stop. First take his gondolas away. Hook each by its red ring, pull it off, and let it go with [bomb].' },
        intro: [['teddy', 'glad', 'The church fair! It should have been packed up a hundred years ago. One round. ONE.']],
        before: { boss: [['wheel', 'angry', 'One more time! One more time! Everybody always says: ONE MORE TIME!']] },
        outro: [['wheel', 'glad', 'Stopped… and the world goes on turning by itself. I will roll by on Christmas Eve with a string of pretzels.']],
        clues: { classroom: 'The first of September. At the toy stall they now sell satchels', scrap: 'Do you hear it humming down there? Every nail in the fairground has moved a little that way' },
    },
    scrap: {
        why: { weigh: 'The gate opens at three hundred kilos, not at two hundred and ninety-nine. A cooker, a fridge and a bath make two hundred. Carry the scrap to the scale with the magnet.', hogs: 'Hedgehogs of nails. They mean no harm, they only stick to everything. The press makes neat little cubes of them. Catch them with the magnet and drop them into it.', boss: 'A hundred kilos are missing, exactly as many as he weighs. And he has never once let himself be weighed. Get him stuck in the tyres, and take him apart with the magnet.' },
        intro: [['teddy', 'calm', 'So this is where one goes when nobody wants to repair one any more. Stand up straight. And do not lean on the press.']],
        before: { boss: [['klamot', 'angry', 'A door from a car, legs from a table, a head from a boiler! I am spare parts for EVERYTHING and I fit NOWHERE!']] },
        outro: [['klamot', 'glad', 'Three hundred… they needed exactly me? A hundred kilos, not one too many? I fit!'], ['teddy', 'glad', 'He was the missing piece the whole time. It only took somebody to count.']],
        clues: { classroom: 'The road behind the gate leads past the school. The bell is already ringing' },
    },
    classroom: {
        draw: ['chalk', 'globe'],
        why: { chalk: 'First lesson of the year, and the chalk is gone. Warmer means nearer. Look for it all over the classroom.', race: 'The clock is going again, so the bell is ringing again. Two laps: your time says how thick the globe\'s crust is. Ring the bell and fly through the hoops.', globe: 'The last tooth is at the core of him. Crust, mantle, core: from the outside in. Shoot the plates of the crust off first.' },
        intro: [['teddy', 'calm', 'September. It went by in one tick. The dots lead over the blackboard, and she has written on it.'], ['lady', 'sad', '"Whoever is grown up puts their toys away. You are helping them hurry."']],
        before: { globe: [['globe', 'worried', 'Day here, night there, day here! With something that rings inside me, how is one supposed to turn OVER?']] },
        outro: [['globe', 'calm', 'Ah. Half of me may sleep now. We will take turns.'], ['teddy', 'glad', 'Tooth seven: F sharp! The comb is whole, pilot! Only the key is missing. And… who she is. I have a feeling I know that voice.']],
        clues: { planetarium: 'School trip today! Whoever wants to come gets in where the sandwiches are', cafe: 'There is a paper cup in the bin, still warm. The teacher has a secret.', blocks: 'Behind the big abacus a floorboard is missing. Down there the little ones have their room, and something heavy goes thump, thump, thump' },
    },
    blocks: {
        why: { wreck: 'Tomorrow is Monday, and everything has to be back in the chest. Three houses stand so crooked that they are marked with a red cross. Granny\'s cottage stays. Knock them down with the wrecking ball.', bridge: 'There is no bridge, because nobody wanted to take apart what they had built. But a chimney that lies down is just as long as the river is wide. Knock two of them down across the water.', boss: 'He was the highest tower they ever built. Since then he has not dared to close his eyes. Knock out the gold blocks behind his lit windows.' },
        intro: [['teddy', 'calm', 'Here she built a house for me once. Four walls and no door, because I was never to go away. In the evening it was all put back in the chest, and I was cross.'], ['teddy', 'glad', 'She only said: then we build another one tomorrow.']],
        before: { boss: [['scraper', 'angry', 'STOP! Who is that tall crane? Stand up straight! …No. I am still taller. I must not sleep. Whoever sleeps lies down, and whoever lies down is SMALL!']] },
        outro: [['scraper', 'glad', 'Lying down I am the longest of all… and nobody has to keep watch over that. Good night.'], ['teddy', 'calm', 'Everything we build comes down some day, pilot. That is not the sad part. The sad part is only when nobody builds again.']],
        clues: { planetarium: 'Behind the green wall it is dark, and somebody is counting stars aloud. The big ones are on their school trip' },
    },
    cafe: {
        why: { coffee: 'Since nobody sleeps, everybody drinks coffee. Three orders are up: by air, on the hook, and do not bump the guests. Take each tray to its table.', boss: 'It has not had a break since the lullaby stopped. The ants have rebuilt it, and it wants the castle. Shoot at the glowing valves on its knees.' },
        intro: [['teddy', 'worried', 'A restaurant full of people with rings under their eyes. This is what a town looks like without a lullaby.']],
        before: { boss: [['barista', 'angry', 'DOUBLE! TRIPLE! They all want to stay awake, and who makes sure that I may SIT DOWN?']] },
        outro: [['barista', 'glad', 'Closed. What a lovely word. On Christmas Eve I will make the coffee after supper. Decaf.']],
        clues: { planetarium: 'Look up. That lamp hangs there like a planet, and planets know each other', railway: 'Behind the counter there is a hatch. It smells of coal and jam, and down there something whistles. Always late.' },
    },
    railway: {
        why: { shunt: 'The last train of the evening takes the toys to bed. It stands in three pieces: coal, sand, and the sleeping car. Back up slowly to each of them.', timetable: 'Three platforms full of toys in pyjamas. And two mice who have their eye on the sleeping car. Stop at each, and throw the points behind you to send the mice astray.', boss: 'He left when the lullaby broke off, and he has been trying to arrive ever since. Lead him onto the sidings until he slows down.' },
        intro: [['teddy', 'glad', 'Grandpa\'s railway! Every evening the sleeping car went round once, and then the lamp went off. Look at the clock: it stands.']],
        before: { boss: [['late', 'angry', 'I leave at eight and arrive at eight! It is STILL eight! So I must only go FASTER!']] },
        outro: [['late', 'calm', 'I have… stopped. So that is what a station is for. Ladies and gentlemen: all change, and good night.'], ['teddy', 'glad', 'You were not late. You had only never been told that you had arrived. Now sleep, black one.']],
        clues: { planetarium: 'The old line is whole again. In its tunnel somebody has painted stars, and they are moving' },
    },
    planetarium: {
        draw: ['stars'],
        why: { orrery: 'The old projector remembers everything that was ever under the sky. Light the Sun and set the planets going. Fly through the ring that hangs under each.', stars: 'The oldest stars come off the ceiling. We shall need one of them on Christmas Eve. Fly into them before they hit the floor.', meteors: 'She does not want you to see this. What her meteors knock down will come back to you later. Shoot them before they hit the planets.', boss: 'He is to show you what happened that night, and he has been told not to. Put out the pictures he throws, and then shoot at him.' },
        intro: [['teddy', 'calm', 'Professor Nova\'s projector has recorded every evening there ever was. Ours as well. If he lets us look.'], ['lady', 'angry', 'Turn back. Please. Some things look worse from the front row.']],
        before: { boss: [['nova', 'angry', 'I gave a lady my word! And I have not closed the dome for ninety nights! I am seeing stars!']] },
        outro: [
            ['nova', 'sad', 'Look, then. A box on a desk. The lullaby. And when it ends… the lid comes down. Every night. Upon her.'],
            ['teddy', 'shock', 'The dancer! Our own little dancer! Everybody fell asleep, and she stayed there alone in the dark. And I was the night watch. I never noticed.'],
            ['capo', 'sad', 'Now you know. And you will wind it up all the same. The key is where nobody ever gets anything out.'],
        ],
        clues: { toyshop: 'Every comet in the souvenir basket has a label. Read where they come from', fort: 'The little hatch of that rocket is open. Somebody has been building one like it out of cardboard.' },
    },
    fort: {
        draw: ['lanterns'],
        why: { build: 'They want to fly to the little dancer\'s star. A cardboard tube, a can and a party hat: bottom first. Bring them to the launch pad.', launch: 'Switch the television on: it counts down to the start. Keep the Martians off the rocket until then, for tonight\'s film is about them.', boss: 'Put away in a box since 1998, on top of the bookcase. He knows how she feels. Shoot into his chest when he opens it.' },
        intro: [['teddy', 'glad', 'A fort of blankets! Here nobody is asleep, and that is quite all right: it is Friday.']],
        before: { boss: [['titan', 'angry', 'TITAN 3000. TWENTY-SIX YEARS IN THE ORIGINAL BOX. "WORTH MORE THAT WAY." WORTH MORE TO WHOM?']] },
        outro: [['titan', 'glad', 'SOMEBODY HAS PLAYED WITH ME. VALUE: ZERO. MOOD: EXCELLENT. ON CHRISTMAS EVE I BRING CABBAGE WITH PEAS. TINNED.']],
        clues: { toyshop: 'And now a word from our sponsor: the toy shop. The advertisement looks almost real', snow: 'Under the television the floor is white, and it is cold. Somewhere it has been snowing all night' },
    },
    snow: {
        why: { dig: 'Nobody has slept, so nobody has cleared the snow. The gritter is under there somewhere; you can hear her. Clear the way to her, and then on to the salt store.', snowballs: 'Five snowmen without a bedtime. They have been throwing since yesterday. Bury them up to the hat, or clear away the snow round them.', boss: 'The children built him, and then it grew dark, and they were called in. He is still waiting. Clear the snow off the roundabout, for he grows on it.' },
        intro: [['teddy', 'worried', 'Look, the holidays! And not one track in the snow. All those children are lying awake up there, and nobody dares to go out.']],
        before: { boss: [['drift', 'angry', 'Everybody drives round me! Round and round! If I am BIG enough, somebody will have to stop!']] },
        outro: [['drift', 'glad', 'So this is what it looks like from here. I can see the door they come out of. And I have a broom!'], ['teddy', 'calm', 'He was never too big, you know. He was only standing in the wrong place.']],
        clues: { toyshop: 'The kiosk is open already. In its window there is a poster for a toy shop, and it is lit from behind', pond: 'At the edge of the estate somebody has lifted a manhole cover. It is icy down there, and someone is blowing a referee\'s whistle' },
    },
    pond: {
        why: { lanterns: 'There was to be a match tonight. But the lanterns have snowed under, and nobody plays in the dark. Not with a thing like that below. Turn your back to each heap of snow, and blow it away with [fire].', match: 'Nobody has called them in for supper, so they are playing on. Three goals, and then they will listen. Push the puck into their goal, or blow it in.', boss: 'He never bothered anybody, all those years. Something must have happened to him. Lure him under the boulders, and then find out.' },
        intro: [['teddy', 'worried', 'The pond behind the estate. We came here every winter. Drive carefully, one does not stop where one wants to. And do not look down.']],
        before: { boss: [['pike', 'angry', 'QUIET up there! Skating, scraping, SHOUTING! My whole head hurts, and nobody asks why!']] },
        outro: [['pike', 'glad', 'Eleven winters. And one evening with penguins was enough. I can shut my mouth again. I had forgotten how lovely that is.'], ['teddy', 'calm', 'Whoever is always cross mostly has something that hurts. One only has to look closely.']],
        clues: { toyshop: 'Behind the reeds the ice has melted into a round hole, and out of it comes pink light and the jingle of a till' },
    },
    toyshop: {
        why: { express: 'December, and closed. Three neon signs, and each wakes a part of the shop. The last one wakes somebody else. Fly through the ring at one end of each, and race the spark to the other.', robots: 'Three robots are still in their boxes. Shoot the cellophane off, and keep the price guns away from them: you will need their hands.', boss: 'The key is in there, right at the bottom, under all the plush. Shoot the talons off the claw first.' },
        intro: [['teddy', 'calm', 'Look at them all. They are not asleep because they are waiting. Nobody has ever loved them yet. I had forgotten what that was like.']],
        before: { boss: [['grabski', 'glad', 'Step right up! One coin, one try! Nobody has won since 1987, and the key stays down there for ever!']] },
        outro: [['grabski', 'sad', 'Won. Fair and square. Do you know that I have never been allowed to give anybody anything?'], ['teddy', 'worried', 'The key! Now we have everything but the box. It is not on the desk any more, though. Where does one take what nobody needs?']],
        clues: { attic: 'In the doll\'s house a light is burning at the very top. Under the roof', gamer: 'In the corner a console is running, and nobody is holding the pad.', yard: 'There is a chute behind the window display, for the empty boxes. It smells of orange peel, and somebody down there is grumbling' },
    },
    yard: {
        why: { round: 'Five in the morning. The truck is always the first one up, and nobody ever says thank you. Six bins, and three of them have a catch. Stop beside each, and the arm picks it up.', gang: 'Seven rats live behind that wall, and three skateboards. They only want back what they had already counted. Shake them off in sharp turns, and take their skateboards away.', boss: 'He has stood there since Christmas because everybody thought: somebody else will take him. Beat him with your cubes: each colour does something else.' },
        intro: [['teddy', 'calm', 'I have been in one of these before. Between the potato peel and a broken lamp. Somebody ran down in slippers and pulled me out.']],
        before: { boss: [['sack', 'angry', 'Since CHRISTMAS! Forty-one people have walked past me and held their NOSES! Then I shall simply swallow the lot of you!']] },
        outro: [['sack', 'glad', 'Blue… yellow… brown. So that is why I was always in such a bad mood. There were three of me.'], ['teddy', 'glad', 'You are not rubbish. You were only badly sorted. It happens to the best of us.']],
        clues: { attic: 'The door to the stairs is open. Whatever did not go into the bins was carried up there, right under the roof' },
    },
    gamer: {
        draw: ['vacuum'],
        why: { deliver: 'He has been awake for three days, "only one more level". Load the console, so that he can finish and go to bed. Take the three cartridges to it, one by one.', vacuum: 'The noise woke it. It wants to clean up, always, everywhere, at three in the morning. Shoot at the batteries on its back.' },
        intro: [['teddy', 'calm', 'I know this room. He used to sleep in the one with the bunk bed, and he held me by the ear. He has grown.']],
        before: { vacuum: [['vacuum', 'angry', 'CRUMBS DETECTED. CRUMBS DETECTED. SLEEP MODE NOT FOUND.']] },
        outro: [['vacuum', 'glad', 'SLEEP MODE FOUND. I HAVE COLLECTED EVERY POPPY SEED IN THIS HOUSE. ON CHRISTMAS EVE: POPPY-SEED CAKE.']],
        clues: { attic: 'Warm air rises. Behind the computer it goes up, and up, right under the roof', whitebell: 'He left the game running. The screen says: continue?' },
    },
    whitebell: {
        draw: ['drums'],
        why: { beacons: 'The level he could not finish: this time you play the wicked. Fly through the flames, the beat of your wings puts them out', boss: 'The last boss. When he falls, somebody can finally switch off and go to sleep. First put out the lamps on the spires that feed him.' },
        intro: [['rider', 'calm', 'You there, behind the glass. For three nights that boy has sent me against this gate. Let us get it over with. I am tired too.']],
        before: { boss: [['rider', 'angry', 'Do you hear that bell? It never lets anybody sleep, on either side of the wall.']] },
        outro: [['rider', 'glad', 'Victory. And the boy sleeps. I am told there is a supper with an empty place. I shall bring borscht. Very red.']],
        clues: { attic: 'Beyond the ruined arch the picture ends. Go to the edge of the screen', raid: 'Behind the city the picture goes on: a long valley, and a tree full of little lights.' },
    },
    raid: {
        own: true, why: {}, before: {},
        intro: [['teddy', 'shock', 'All those night lamps in one tree! I know every one of them by name. So they cannot sleep here either.']],
        outro: [['teddy', 'sad', 'Put away in a wardrobe, in the dark, and nobody came back for them. Whom does that remind me of?'], ['capo', 'sad', 'You said to them that there is room. You said that to MOTHS. And to me?']],
        clues: { attic: 'Where does it stand, the wardrobe they all came out of? Where one puts what nobody needs' },
    },

    // --- IV. The empty place -------------------------------------------------------------------------------------------
    attic: {
        why: { fuses: 'The first winter storm has blown the fuse. The lightning shows where the spare one lies. Take it to the fuse box.', lamps: 'Nobody up here has had any light for years. Fly through the pull cords, and mind the moths', boss: 'He keeps the box, and the dark with it. In the dark nothing hurts him: lure him to a lamp. Switch it on, and shoot while the light is on him.' },
        intro: [['teddy', 'sad', 'The attic. I was up here once, for a whole winter, by mistake. One does not forget that.'], ['capo', 'calm', 'He understands me. Nobody has opened him for eleven years. You all come up here only for the baubles.']],
        before: { boss: [['brolly', 'angry', 'I have kept the rain off this family for thirty years! And then? A new one, telescopic, with DOTS!']] },
        outro: [['brolly', 'sad', 'Take the box. She has already gone downstairs: she wants to see it once, the Christmas tree with its lights on. Before you shut the lid.'], ['teddy', 'worried', 'It is Christmas Eve, pilot. We have the spring, the cylinder, the comb, the key and the box. And I am no longer sure we should put them together.']],
        clues: { christmas: 'Think. Who comes into the house tonight, and which way?' },
    },
    christmas: {
        draw: ['presents', 'candles', 'dancer'],
        why: { presents: 'The guests are coming, and nothing is ready. Three presents on the hook, each to where it belongs. Lower the hook onto a bow to pick one up.', candles: 'Six candles in the wrong places? She has set herself out a stage. It is lovely, but it is a carpet. Hover low and blow them out', star: 'Christmas Eve supper begins with the first star. Pick the star up with the hook and set it on the top of the tree.', dancer: 'The key fits only her box. But look at what happens to the lid. Shoot at the mirrors round her, not at her.' },
        intro: [['teddy', 'glad', 'Home! And how it looks. Take the helicopter, pilot: tonight we carry and we hang up, tonight nobody shoots at the tree.']],
        before: {
            star: [['grandpa', 'glad', 'Helena, I am back! Is the box playing? No? Well, then we shall wait. One can wait on Christmas Eve.']],
            dancer: [['capo', 'worried', 'So that is what it looks like with the lights on. Now wind it up, go on. The tune ends, the lid shuts, and you all sleep so WELL.'], ['capo', 'angry', 'But first I shall dance! Once! Until I stop by myself!']],
        },
        outro: [
            ['capo', 'shock', 'It has played to the end. And the lid… is open. You are holding it.'],
            ['teddy', 'glad', 'There is a place laid at the table that is always left empty. For somebody nobody expects. I think it was yours all along.'],
            ['grandpa', 'calm', 'I ought to have built it without a lid. Sixty years, and nobody told me. Sit down, little one, the soup is getting cold.'],
            ['capo', 'glad', 'Then… once more from the beginning? Da capo. And quietly: they are falling asleep.'],
        ],
        clues: {},
    },
});
