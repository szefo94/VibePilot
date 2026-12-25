/**
 * Who speaks in the Toybox's story: the speakers of the comms panel (ui/questHud.js) by the keys script.js uses. Their faces are in faces.js.
 * The lady on one leg and the dancer are the same person: until the planetarium she is only a shape in the dark.
 */
const who = (face, name, role, color) => Object.freeze({ name, role, color, face: `story.${face}` });
export const CAST = Object.freeze({
    teddy: who('teddy', 'TEDDY OATMEAL', 'Night watch', '#ffd08a'),
    lady: who('lady', 'A LADY ON ONE LEG', 'Will not say who she is', '#c9b0ff'),
    capo: who('capo', 'THE DANCER', 'From the music box', '#ffb8d8'),
    grandpa: who('grandpa', 'GRANDPA', 'Built the music box', '#ffe2a0'),
    jack: who('jack', 'JACK-IN-THE-BOX', 'Attic bedroom', '#ff8a7a'),
    pleco: who('pleco', 'MR PLECO', 'Aquarium', '#a8d08a'),
    crusher: who('crusher', 'THE CRUSHER', 'The road rug', '#ff9a5a'),
    digger: who('digger', 'TOY DIGGER', 'Farm sandbox', '#ffd23a'),
    quack: who('quack', 'ADMIRAL QUACK', 'Bathroom', '#ffe25a'),
    driller: who('driller', 'THE DRILLER', 'Grandpa\'s workshop', '#7fd0ff'),
    bison: who('bison', 'THE BISON', 'Barn at harvest', '#ff8a5a'),
    mixer: who('mixer', 'THE MIXER', 'Grandma\'s kitchen', '#ffb0b0'),
    queen: who('queen', 'WASP QUEEN', 'Village playground', '#ffd23a'),
    magpie: who('magpie', 'THE MAGPIE', 'The tree house', '#a8c8ff'),
    saucer: who('saucer', 'THE MOTHER SAUCER', 'Very far away', '#8affc8'),
    beaver: who('beaver', 'MASTER BEAVER', 'The stream after the storm', '#e8b080'),
    wobbler: who('wobbler', 'THE WOBBLER', 'The lake jetty', '#8ae0c0'),
    lantern: who('lantern', 'MADAME LANTERN', 'The deep', '#8ad0ff'),
    cuckoo: who('cuckoo', 'HER PUNCTUALITY', 'The church tower', '#e8c890'),
    wheel: who('wheel', 'THE DEVIL\'S WHEEL', 'The church fair', '#ff9ad0'),
    globe: who('globe', 'THE GLOBE', 'The classroom', '#8ac8ff'),
    barista: who('barista', 'THE BARISTA', 'The brick restaurant', '#ffc890'),
    drift: who('drift', 'MISTER DRIFT', 'The snowed-in estate', '#bfe4ff'),
    bonfiend: who('bonfiend', 'THE BONFIEND', 'The scout camp', '#ffb060'),
    saur: who('saur', 'THE GYPSOSAUR', 'The dig behind the shed', '#ffe6b0'),
    late: who('late', 'THE LATE ONE', 'The cellar railway', '#8aa0ff'),
    nova: who('nova', 'PROFESSOR NOVA', 'The planetarium', '#b8b0ff'),
    titan: who('titan', 'TITAN 3000', 'The blanket fort', '#ff8a8a'),
    grabski: who('grabski', 'MISTER GRABSKI', 'The toy shop at night', '#ff9ac0'),
    vacuum: who('vacuum', 'ROBOT VACUUM', 'Gamer\'s bedroom', '#8affea'),
    rider: who('rider', 'THE ASHEN RIDER', 'The siege of Whitebell', '#b8c0c8'),
    brolly: who('brolly', 'COUNT BROLLY', 'Stormy attic', '#c0a0e8'),
});
