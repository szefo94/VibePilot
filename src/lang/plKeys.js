/** Polish: what the keys, the sticks and the buttons of a phone do in every vehicle and on the beasts (player/vehicles/*.js, toybox/crafts/), for the hint and the key list (controls/prompts.js). */
const stick = side => `${side} gałka`;

export const KEYS = {
    '{0}: hold to fire · {1}': '{0}: przytrzymaj · {1}', 'Stick: {0}': 'Gałka: {0}', '{0} stick: {1}': (side, what) => `${stick(side)}: ${what}`,
    '{0} stick: turn · up: beat hard · down: hover': side => `${stick(side)}: skręt · w górę: mocne machanie · w dół: zawis`, '{0} stick: yaw · up: boost · down: brake': side => `${stick(side)}: odchylenie · w górę: dopalacz · w dół: hamulec`,
    // Every machine
    'Drive and turn': 'Jazda i skręt', 'Turn': 'Skręt', 'Look about': 'Rozglądanie się', 'Turbo: a short burst of speed': 'Turbo: na chwilę dużo szybciej',
    // Tank
    'Turret, and how far the mortar throws. Left alone, the turret aims by itself': 'Wieża i zasięg moździerza. Nieruszana wieża celuje sama', 'MINE: laid behind you': 'MINA: zostaje za tobą',
    // Boat, submarine
    'Steer the boat': 'Sterowanie łódką', 'Aim the water cannon. Left alone, it aims by itself': 'Celowanie armatką. Nieruszana celuje sama', 'Hold: water cannon': 'Przytrzymaj: armatka wodna', 'Acorn from the slingshot: finds its target by itself': 'Żołądź z procy: sam trafia do celu', 'ACORN: finds its target by itself': 'ŻOŁĄDŹ: sam trafia do celu',
    'Turn, up and down': 'Skręt, w górę i w dół', 'Torpedo: finds its target by itself': 'Torpeda: sama trafia do celu', 'Sonar: shows where the lost parts lie': 'Sonar: pokazuje, gdzie leżą zgubione części', 'Sonar: finds the lost toys. Try it on the boss, too': 'Sonar: znajduje zgubione zabawki. Wypróbuj go też na bossie', 'Sonar, close by: calls Sir Swordtail, tickles Mr Pleco': 'Sonar, z bliska: woła Sir Mieczyka, łaskocze Pana Glonojada',
    // Helicopter
    'Forward, back, turn': 'Przód, tył, obrót', 'Climb / sink. It hovers by itself': 'W górę / w dół. W miejscu wisi sam', 'Tip the bucket: all of it at once': 'Przechyl wiadro: wylewa wszystko naraz', 'Hold: water': 'Przytrzymaj: woda', 'Rocket: finds its target by itself': 'Rakieta: sama trafia do celu',
    'DROP tips the bucket: all of it at once': 'PUŚĆ przechyla wiadro: wylewa wszystko naraz', 'It hovers by itself': 'Sam wisi w miejscu', 'GUN: hold it down, water': 'DZIAŁO: przytrzymaj, leci woda', 'Forward, back, sideways': 'Przód, tył, w bok', 'Ahead / astern, and turn': 'Naprzód / wstecz i skręt', 'Sideways, climb and sink': 'W bok, w górę i w dół', 'Slip sideways': 'Ślizg w bok', 'Turn, climb and sink': 'Obrót, w górę i w dół',
    // Train
    'Gas / brake. Standing still: slowly backwards': 'Gaz / hamulec. Na postoju: powoli wstecz', 'Sand on / off: the brakes bite better': 'Piasek włącz / wyłącz: hamulce lepiej trzymają', 'Whistle: scares off the mice on the handcar': 'Gwizdek: płoszy myszy na drezynie',
    'POINTS: now it is the sand, on and off': 'TORY: teraz to piasek, włącz i wyłącz', 'WHISTLE: scares off the mice on the handcar': 'GWIZD: płoszy myszy na drezynie',
    // Farm
    'Horn: startles a mole, calls helpers to the rope': 'Klakson: płoszy kreta, woła pomocników do liny', 'HORN: startles a mole, calls helpers to the rope': 'KLAKSON: płoszy kreta, woła pomocników do liny', 'Unloading pipe out / in: beside the wagon': 'Rura wysypowa wysuń / schowaj: przy przyczepie',
    'Horn: drives boars out of the wheat': 'Klakson: przepędza dziki ze zboża', 'HORN: drives boars out of the wheat': 'KLAKSON: przepędza dziki ze zboża', 'Horn: stops the Turnip for a moment': 'Klakson: na chwilę zatrzymuje Rzepę', 'HORN: stops the Turnip for a moment': 'KLAKSON: na chwilę zatrzymuje Rzepę',
    // Plough, roller, hovercraft
    'The blade throws the snow left, ahead or right': 'Pług odrzuca śnieg w lewo, przed siebie albo w prawo', 'Horn: brings snow down from a roof close by': 'Klakson: zrzuca śnieg z pobliskiego dachu', 'HORN: brings snow down from a roof close by': 'KLAKSON: zrzuca śnieg z pobliskiego dachu',
    'Drive and turn. The slower, the flatter': 'Jazda i skręt. Im wolniej, tym bardziej płasko', 'Hold: flour behind you, and the dough rises later. The sack fills it up': 'Przytrzymaj: mąka za tobą, ciasto później rośnie. Dosypiesz przy worku', 'FLOUR: hold it down, and the dough rises later': 'MĄKA: przytrzymaj, ciasto później rośnie',
    'Drive and turn. He glides on, so brake early': 'Jazda i skręt. Sunie dalej, więc hamuj wcześnie', 'Drive and slip sideways. He glides on, so brake early': 'Jazda i ślizg w bok. Sunie dalej, więc hamuj wcześnie',
    // Fire engine, garbage truck
    'Turn the water cannon, farther and nearer': 'Obrót armatki, dalej i bliżej', 'Hold: water. The tank fills up at the pump': 'Przytrzymaj: woda. Zbiornik napełnisz przy pompie', 'Ladder: water reaches farther from up there. Driving off folds it': 'Drabina: z góry woda sięga dalej. Ruszysz, a się złoży', 'Siren and turbo: a short burst of speed': 'Syrena i turbo: na chwilę dużo szybciej',
    'WATER: hold it down. The tank fills up at the pump': 'WODA: przytrzymaj. Zbiornik napełnisz przy pompie', 'LADDER: water reaches farther from up there': 'DRABINA: z góry woda sięga dalej',
    'Drive and turn. The arm takes bins and cubes beside her by itself': 'Jazda i skręt. Ramię samo bierze kosze i kostki, które stoją obok', 'Where the cube flies': 'Dokąd poleci kostka', 'Stick: drive and turn. The arm works by itself': 'Gałka: jazda i skręt. Ramię działa samo',
    // Squad
    'March and turn': 'Marsz i skręt', 'Move the ring': 'Przesuwanie kręgu', 'Catapult: throws at the ring. More men wind it up faster': 'Katapulta: rzuca do kręgu. Im więcej ludzi przy niej, tym szybciej', 'Shields: for a moment nobody by the catapult falls over': 'Tarcze: przez chwilę nikt przy katapulcie się nie przewróci', 'SHIELDS: for a moment nobody falls over': 'TARCZE: przez chwilę nikt się nie przewróci',
    // Cranes, excavator
    'Boom left and right, ball higher and lower': 'Ramię w lewo i w prawo, kula wyżej i niżej', 'Hold: pull the ball back, then let go. The longer, the harder': 'Przytrzymaj: odciągasz kulę, potem puść. Im dłużej, tym mocniej', 'Drop the ball straight down, through a roof': 'Kula leci prosto w dół i przebija dach', 'SWING: hold, then let go. The longer, the harder': 'ZAMACH: przytrzymaj i puść. Im dłużej, tym mocniej', 'PLUNGE: straight down, through a roof': 'ZRZUT: kula leci pionowo i przebija dach',
    'Boom left and right, rope in and out': 'Ramię w lewo i w prawo, lina krócej i dłużej', 'Horn: Klamot comes charging at it': 'Klakson: Klamot rusza prosto na ciebie', 'HORN: Klamot comes charging at it': 'KLAKSON: Klamot rusza prosto na ciebie',
    'Turn the cab, bucket out and in': 'Obrót kabiny, łyżka dalej i bliżej', 'Horn: the Gypsosaur, once he runs, comes charging at it': 'Klakson: Gipsozaur, gdy już biega, rusza prosto na ciebie', 'HORN: the Gypsosaur comes charging at it': 'KLAKSON: Gipsozaur rusza prosto na ciebie',
    // The beasts
    'Acid: spits where you look': 'Kwas: pluje tam, gdzie patrzysz', 'Spear: finds its target by itself': 'Włócznia: sama trafia do celu', 'Boulder: falls on what is below you': 'Głaz: spada na to, co pod tobą', 'Crossbow: shoots where you look': 'Kusza: strzela tam, gdzie patrzysz', 'Storm hammer: finds its target by itself': 'Młot burzy: sam trafia do celu', 'Barrel of fire: falls on what is below you': 'Beczka ognia: spada na to, co pod tobą',
};
