/** Polish: the Toybox places (src/toybox) — their menu, stages, bosses and results. */
import { count, plural } from './plural.js';

const left = n => `(${plural(n, 'została', 'zostały', 'zostało')} ${n})`; // (została 1), (zostały 3), (zostało 5): feminine nouns
const leftM = n => `(${plural(n, 'został', 'zostały', 'zostało')} ${n})`;
const plates = n => count(n, 'płytę', 'płyty', 'płyt');
/** The treasures of the magpie: [accusative, genitive, instrumental] by their Polish names. */
const TREASURE = { latarka: ['latarkę', 'latarki', 'latarką'], proca: ['procę', 'procy', 'procą'], budzik: ['budzik', 'budzika', 'budzikiem'] };
const loot = (what, form) => TREASURE[what]?.[form] ?? what;
/** What is carried in the fetching stages. */
const CARGO = { kartridż: ['kartridż', 'kartridżem'], klocek: ['klocek'], skarpetka: ['skarpetkę'], 'klucz płaski': ['klucz płaski'] };
const cargo = (what, form) => CARGO[what]?.[form] ?? what;
const POT = { red: 'CZERWONYM', blue: 'NIEBIESKIM', green: 'ZIELONYM', steel: 'STALOWYM' };
const POT_NEXT = { red: 'czerwony', blue: 'niebieski', green: 'zielony', steel: 'stalowy' };

export const TOYBOX = {
    // --- The menu: place, hint, stages (catalog.js) ---
    'Attic bedroom': 'Pokój na poddaszu', 'Under the bunk, through the blocks': 'Pod piętrowym łóżkiem, przez klocki',
    'Follow the marbles': 'Leć śladem kulek', 'Knock out the tin soldiers': 'Powal ołowiane żołnierzyki', 'Wind up Jack-in-the-Box': 'Nakręć Pajaca z Pudełka',
    'Farm sandbox': 'Piaskownica na wsi', 'A castle, a bucket and a convoy': 'Zamek, wiaderko i konwój',
    'Stop the wind-up convoy': 'Zatrzymaj nakręcany konwój', 'Beat the digger': 'Pokonaj koparkę',
    'Village playground': 'Plac zabaw', 'Mind the swings': 'Uważaj na huśtawki',
    'Race through the hoops': 'Przeleć przez obręcze', 'Pop the jam balloons': 'Przebij balony z dżemem', 'Swat the wasps': 'Przepędź osy', 'Beat the wasp queen': 'Pokonaj królową os',
    'Gamer\'s bedroom': 'Pokój gracza', 'The game got out of the screen': 'Gra wyszła z ekranu',
    'Load the game console': 'Włóż gry do konsoli', 'Shoot down the pixel invaders': 'Zestrzel pikselowych najeźdźców', 'Beat the robot vacuum': 'Pokonaj robota sprzątającego',
    'Bathroom': 'Łazienka', 'A sea battle in the tub': 'Bitwa morska w wannie',
    'Turn on the taps': 'Odkręć krany', 'Sink the tin fleet': 'Zatop blaszaną flotę', 'Beat Admiral Quack': 'Pokonaj Admirała Kwaka',
    'Stormy attic': 'Strych w burzy', 'Light is your best weapon': 'Światło to najlepsza broń',
    'Bring the power back': 'Przywróć prąd', 'Light the three lamps': 'Zapal trzy lampy', 'Beat Count Brolly': 'Pokonaj Hrabiego Parasola',
    'Grandpa\'s workshop': 'Warsztat dziadka', 'One machine starts the next': 'Jedna maszyna uruchamia drugą',
    'Charge the crane\'s battery': 'Naładuj akumulator dźwigu', 'See the train home': 'Doprowadź pociąg do stacji', 'Stop the Driller': 'Zatrzymaj Wiertacza',
    'Grandma\'s kitchen': 'Kuchnia babci', 'Turn it off before it boils over': 'Wyłącz, zanim wykipi',
    'Clear the steam': 'Rozwiej parę', 'Save the soups': 'Uratuj zupy', 'Unplug the Mixer': 'Odłącz Mikser',
    'The tree house': 'Domek na drzewie', 'Pull up the ladder': 'Wciągnij drabinkę', 'Ring them in': 'Zadzwoń po gości', 'Rob the Magpie': 'Okradnij Srokę',
    'The classroom': 'Klasa', 'Beat the bell': 'Zdąż przed dzwonkiem', 'Race the bell': 'Wyścig z dzwonkiem', 'Crack the Globe': 'Rozbij Globus',
    // --- The HUD and the results (hud.js, index.js, stages.js, phases.js) ---
    '{0} of 3 stars within reach': 'W zasięgu gwiazdki: {0} z 3', '{0} for {1}': '{0} jeszcze {1}', '★ is yours': '★ już jest twoja',
    '{0} of 3 stars': 'Gwiazdki: {0} z 3',
    '{0} points · {1}{2}': (n, time, best) => `${count(n, 'punkt', 'punkty', 'punktów')} · ${time}${best}`, '· new best': '· nowy rekord', ' · new best': ' · nowy rekord',
    '{0} points · ★★★ only within {1}': '{0} punktów · ★★★ tylko w czasie do {1}', '★★ from {0}': '★★ od {0}', '★★★ from {0}': '★★★ od {0}',
    'All three stars!': 'Wszystkie trzy gwiazdki!', 'Next: {0}': 'Dalej: {0}', 'Fly it again': 'Leć jeszcze raz',
    '{0}. {1}': '{0}. {1}', '{0}: done!': '{0}: gotowe!', 'Hidden toy {0}/{1}': 'Ukryta zabawka {0}/{1}', '+{0} points': n => `+${count(n, 'punkt', 'punkty', 'punktów')}`,
    '{0} / target {1}': '{0} / cel {1}', 'Hidden toys': 'Ukryte zabawki', 'Crashes': 'Kraksy',
    'Phase {0}/{1}: {2}': 'Faza {0}/{1}: {2}', 'In order: the next one glows': 'Po kolei: następna świeci', 'Shoot them or fly into them': 'Strzelaj w nie albo w nie wleć',
    'Got the {0}': what => `Masz ${cargo(loot(what, 0), 0)}`, 'Take it to the {0}': where => `Zanieś: ${where}`,
    'Carrying a {0}: to the {1}': (what, where) => `Niesiesz ${cargo(what, 0)}, cel: ${where}`, 'Fetch a {0}: one at a time': what => `Przynieś ${cargo(what, 0)}: po jednym naraz`,
    'cartridge': 'kartridż', 'console': 'konsola', 'cartridges': 'kartridże',
    // --- What is shot at (toys.js, bosses.js) ---
    'Tin soldier': 'Ołowiany żołnierzyk', 'Armoured truck': 'Opancerzona ciężarówka', 'Wind-up truck': 'Nakręcana ciężarówka', 'Wasp': 'Osa', 'Pixel invader': 'Pikselowy najeźdźca', 'Jam balloon': 'Balon z dżemem',
    'Padlock': 'Kłódka', 'Crank': 'Korbka', 'Jack-in-the-Box': 'Pajac z Pudełka', 'Track': 'Gąsienica', 'Engine': 'Silnik', 'Tap': 'Kran', 'Toy digger': 'Koparka zabawka',
    'Royal guard': 'Gwardia królowej', 'Young wasp': 'Młoda osa', 'Merry-go-round': 'Karuzela', 'Wasp queen': 'Królowa os', 'Battery': 'Bateria', 'Socket switch': 'Wyłącznik gniazdka', 'Robot vacuum': 'Robot sprzątający',
    // --- Bosses of the first four places ---
    'JACK-IN-THE-BOX': 'PAJAC Z PUDEŁKA', 'locked in, wound up': 'zamknięty i nakręcony', 'TOY DIGGER': 'KOPARKA', 'armoured all round': 'opancerzona ze wszystkich stron',
    'WASP QUEEN': 'KRÓLOWA OS', 'and her court': 'i jej dwór', 'ROBOT VACUUM': 'ROBOT SPRZĄTAJĄCY', 'shielded by its batteries': 'osłaniają go baterie',
    'Shoot the padlocks off his lid ({0} left)': n => `Odstrzel kłódki z wieka ${left(n)}`,
    'The lid is loose!': 'Wieko puściło!', 'He only hurts while he is up': 'Można go trafić tylko wtedy, gdy wyskoczy',
    'OPEN — FIRE!': 'OTWARTE — OGNIA!', 'Lid shut: wait for him': 'Wieko zamknięte: czekaj na niego',
    'He shut himself in!': 'Zatrzasnął się!', 'His crank flew off: fetch it and wind him up': 'Odpadła mu korbka: przynieś ją i nakręć go', 'Bring the crank to the box': 'Zanieś korbkę do pudełka', 'Winding…': 'Nakręcanie…', 'Fetch the crank': 'Przynieś korbkę',
    'Wound up!': 'Nakręcony!', 'The lid is off: he can\'t hide any more': 'Wieko odpadło: już się nie schowa', 'NOWHERE TO HIDE — FIRE!': 'NIE MA SIĘ GDZIE SCHOWAĆ — OGNIA!',
    'Armoured: shoot off its tracks ({0} left)': n => `Opancerzona: odstrzel gąsienice ${left(n)}`,
    'It is stuck, and digs itself in!': 'Utknęła i się okopuje!', 'Fetch the garden hose from the tap and wash the sand away': 'Weź wąż ogrodowy od kranu i zmyj piasek',
    'Got the hose!': 'Masz wąż!', 'Fly over the digger and keep the water on the sand': 'Leć nad koparkę i polewaj piasek',
    'Behind sand: fetch the garden hose from the tap': 'Kryje się za piaskiem: weź wąż ogrodowy od kranu', 'Too high: the water does not reach the ground': 'Za wysoko: woda nie dolatuje do ziemi',
    'Keep the water on the sand: {0}% washed away': 'Polewaj piasek: zmyte {0}%', 'Fly over the digger with the hose: {0}% washed away': 'Leć z wężem nad koparkę: zmyte {0}%',
    'Washed out!': 'Wypłukana!', 'Its engine is at the back': 'Silnik ma z tyłu', 'Stuck in the mud: get behind it, hit the engine': 'Utknęła w błocie: wleć za nią i traf w silnik',
    'Engine out!': 'Silnik zgasł!', 'No armour left: hit it anywhere': 'Nie ma już pancerza: strzelaj gdziekolwiek', 'NO ARMOUR — FIRE!': 'BEZ PANCERZA — OGNIA!',
    'Her guards take every shot: {0} left': n => `Gwardia przyjmuje każdy strzał ${left(n)}`,
    'Her guards are down!': 'Gwardia pokonana!', 'Now the queen herself': 'Teraz sama królowa', 'DIVING — BREAK!': 'PIKUJE — UNIK!', 'Follow her round and lead your shots': 'Leć za nią i celuj z wyprzedzeniem',
    'A swarm covers her!': 'Osłania ją rój!', 'Spin up the merry-go-round: wind scatters wasps': 'Rozkręć karuzelę: wiatr rozgoni osy', 'The wind takes the swarm…': 'Wiatr porywa rój…', 'Behind her swarm: fly to the merry-go-round': 'Kryje się za rojem: leć do karuzeli',
    'Blown away!': 'Zdmuchnięte!', 'She is dazed: now!': 'Jest oszołomiona: teraz!', 'DAZED — FIRE!': 'OSZOŁOMIONA — OGNIA!', 'She is furious: finish her': 'Jest wściekła: dokończ to',
    'SPINNING UP — KEEP AWAY!': 'ROZKRĘCA SIĘ — Z DALEKA!', 'Shielded: shoot the batteries on its back ({0} left)': n => `Ma osłonę: strzelaj w baterie na grzbiecie ${left(n)}`,
    'Shield down!': 'Osłona padła!', 'Its core is open': 'Rdzeń odsłonięty', 'SHIELD DOWN — FIRE!': 'BEZ OSŁONY — OGNIA!',
    'It runs for its dock!': 'Ucieka do stacji!', 'Switch the socket off before it is charged': 'Wyłącz gniazdko, zanim się naładuje', 'CHARGING: switch the socket off': 'ŁADUJE SIĘ: wyłącz gniazdko', 'Going to charge: switch the socket off': 'Jedzie się ładować: wyłącz gniazdko',
    'Power cut!': 'Prąd odcięty!', 'It has stalled: now!': 'Stanął: teraz!', 'STALLED — FIRE!': 'STOI — OGNIA!', 'On its last charge: finish it': 'Resztka baterii: dokończ to',
    // --- Why each stage matters (places.js) ---
    'The trail shows you the room': 'Ślad kulek oprowadzi cię po pokoju', 'They stand guard for Jack': 'Pilnują Pajaca', 'Three padlocks hold his lid down': 'Wieko trzymają trzy kłódki',
    'It brings the digger its fuel': 'Wiezie paliwo dla koparki', 'Steel trucks: missiles and bombs': 'Stalowe ciężarówki: rakiety i bomby', 'No fuel left to run away with': 'Nie ma paliwa, żeby uciec',
    'The last one lets the balloons go': 'Ostatnia obręcz wypuści balony', 'Wasps can\'t resist spilt jam': 'Osy nie oprą się rozlanemu dżemowi', 'Here they come for the jam': 'Lecą na dżem', 'Her guards will not leave her': 'Gwardia nie odstąpi jej na krok',
    'Three cartridges lie about the room': 'W pokoju leżą trzy kartridże', 'The game is on, and out of the screen': 'Gra ruszyła i wyszła z ekranu', 'The noise woke it up': 'Obudził go hałas',
    // --- Stormy attic ---
    'fuse box': 'skrzynka z bezpiecznikami', 'Power!': 'Jest prąd!', 'The cords of the lamps are showing': 'Widać sznurki lamp', 'Got the fuse': 'Masz bezpiecznik', 'The fuse box is on the far gable': 'Skrzynka wisi na przeciwległym szczycie',
    'Fly it into the box on the far gable': 'Wleć z nim w skrzynkę na przeciwległej ścianie', 'The spare fuse lies on the big trunk': 'Zapasowy bezpiecznik leży na dużym kufrze',
    'Lamp {0} of 3': 'Lampa {0} z 3', 'Here come the moths': 'Nadlatują ćmy', 'The moths smother the light: shoot them ({0} left)': n => `Ćmy duszą światło: strzelaj w nie ${left(n)}`, 'Fly through the next pull cord': 'Przeleć przez następny sznurek',
    'COUNT BROLLY': 'HRABIA PARASOL', 'opens only at night': 'otwiera się tylko w nocy', 'Moth': 'Ćma', 'Count Brolly': 'Hrabia Parasol',
    'The storm blew the fuse. The lightning shows where the spare one lies': 'Burza spaliła bezpiecznik. Błyskawice pokażą, gdzie leży zapasowy',
    'Fly through the pull cords. Light brings the moths, and they smother it': 'Przelatuj przez sznurki lamp. Światło zwabi ćmy, a one je duszą',
    'In the dark nothing hurts him. Lure him to a lamp': 'W ciemności nic go nie rani. Zwab go do lampy',
    'The light holds him — FIRE!': 'Światło go trzyma — OGNIA!', 'He is too far from the lamp': 'Jest za daleko od lampy', 'Lure him to a lamp and pull its cord ({0} left)': n => `Zwab go do lampy i pociągnij za sznurek ${left(n)}`,
    'He smashed the lamps': 'Potłukł lampy', 'One light is left: shoot the cloth off the mirror ball': 'Zostało jedno światło: zestrzel płachtę z lustrzanej kuli', 'A spot has caught him — FIRE!': 'Trafił go promień — OGNIA!', 'Wait until a spot of light touches him': 'Czekaj, aż dotknie go plamka światła', 'Shoot the red knot under the cloth in the middle': 'Strzel w czerwony węzeł pod płachtą na środku',
    'Lights out': 'Światła zgasły', 'The storm is over outside: open the skylight': 'Na dworze już po burzy: otwórz okno w dachu', 'Nowhere left to hide — FIRE!': 'Nie ma się już gdzie schować — OGNIA!', 'OPEN THE SKYLIGHT: shoot its latch or fly into it': 'OTWÓRZ OKNO W DACHU: strzel w zasuwkę albo w nią wleć',
    // --- Bathroom ---
    'Cold water': 'Zimna woda', 'Hot water': 'Ciepła woda', 'The tub is filling: here they come': 'Wanna się napełnia: nadpływają', 'Now the red wheel': 'Teraz czerwone kółko', 'Now the blue wheel': 'Teraz niebieskie kółko',
    'Turned over, their keels are armour: shoot the wheels of the tap': 'Leżą do góry dnem, a kil to pancerz: strzelaj w kółka kranu', 'The water lifts them…': 'Woda ich podnosi…',
    'Shower on': 'Prysznic włączony', 'The foam is going. Mind the falling water': 'Piana znika. Uważaj na lecącą wodę', 'The shower is on: sink them while they are bare': 'Prysznic działa: zatop ich, póki nie mają piany', 'Foam swallows bullets. Missiles and bombs blow it off': 'Piana połyka pociski. Rakiety i bomby ją zdmuchną', 'All in the foam: shoot the red shower lever': 'Wszyscy siedzą w pianie: strzel w czerwoną dźwignię prysznica',
    'ADMIRAL QUACK': 'ADMIRAŁ KWAK', 'rubber, class dreadnought': 'gumowy pancernik',
    'The pirates are stranded: they fight when they float. Shoot the wheels': 'Piraci osiedli na dnie: walczą tylko na wodzie. Strzelaj w kółka', 'They hide in the foam. The shower lever rinses it off': 'Chowają się w pianie. Spłucze ją prysznic', 'Rubber throws bullets back: her guns first': 'Guma odbija pociski: najpierw działa',
    'Pirate flagship': 'Okręt flagowy piratów', 'Tin gunboat': 'Blaszana kanonierka', 'Rubber duck': 'Gumowa kaczka', 'Gun turret': 'Wieżyczka',
    'Rubber throws bullets back: shoot her guns ({0} left)': n => `Guma odbija pociski: strzelaj w działa (zostało ${n})`,
    'Disarmed': 'Rozbrojona', 'Still rubber, still afloat: pull the plug. Shoot the gold ring': 'Nadal gumowa, nadal pływa: wyciągnij korek. Strzel w złoty pierścień', 'Down she goes…': 'Idzie na dno…', 'PULL THE PLUG: shoot the gold ring at the end of the tub': 'WYCIĄGNIJ KOREK: strzel w złoty pierścień na końcu wanny',
    'Aground': 'Na mieliźnie', 'Dive into the tub: the valve is in her belly': 'Zanurkuj do wanny: zawór ma na brzuchu', 'THE VALVE — FIRE!': 'ZAWÓR — OGNIA!', 'She is lying on her valve: wait': 'Leży na zaworze: czekaj',
    // --- Workshop ---
    'Power on': 'Jest prąd', 'The battery is charging. Keep the śrubodrons off it': 'Akumulator się ładuje. Nie dopuść do niego śrubodronów',
    'Shoot the big switch on the window wall, or fly into it': 'Strzel w duży wyłącznik na ścianie z oknem albo w niego wleć', 'Śrubodrons undo the leads: shoot them ({0} left)': n => `Śrubodrony odkręcają kable: strzelaj w nie ${leftM(n)}`, 'Charging undisturbed…': 'Ładuje się w spokoju…',
    '{0}. point set': '{0}. zwrotnica ustawiona', 'On to the next signal': 'Do następnego semafora', 'The line is clear': 'Droga wolna',
    'Wrong track, into the {0}! Set the point: it backs out': 'Zły tor, prosto w {0}! Przestaw zwrotnicę: pociąg się wycofa', 'saw': 'piłę', 'paint': 'farbę', 'vice': 'imadło',
    'Shoot the red signal before the train gets there': 'Strzel w czerwony semafor, zanim dojedzie pociąg', 'Śrubodrons hold the train up: shoot them ({0} left)': n => `Śrubodrony zatrzymały pociąg: strzelaj w nie ${leftM(n)}`,
    'THE DRILLER': 'WIERTACZ', 'eighteen volts of bad temper': 'osiemnaście woltów złego humoru', 'Śrubodron': 'Śrubodron', 'Driller': 'Wiertacz', 'Motor': 'Silnik',
    'The crane needs its battery, and the battery needs power: shoot the big switch': 'Dźwig potrzebuje akumulatora, a akumulator prądu: strzel w duży wyłącznik', 'All three points are set wrong. Shoot each signal before the train gets there': 'Wszystkie trzy zwrotnice są źle ustawione. Strzelaj w semafory, zanim dojedzie pociąg', 'Its shell is steel. The battery at its foot is not': 'Obudowa jest ze stali. Akumulator na dole już nie',
    'Steel all over: shoot the red battery at its foot': 'Cały ze stali: strzelaj w czerwony akumulator na dole', 'Out of power!': 'Bez zasilania!', 'It runs on its last reserve. Call the crane: its button hangs over the table': 'Jedzie na rezerwie. Wezwij dźwig: przycisk wisi nad stołem', 'CALL THE CRANE: shoot its button or fly into it': 'WEZWIJ DŹWIG: strzel w przycisk albo w niego wleć', 'The magnet is on its way…': 'Magnes już jedzie…',
    'On the hook!': 'Na haku!', 'The cap is off its motor: copper takes every hit': 'Silnik bez osłony: miedź przyjmie każde trafienie', 'IT KICKS — KEEP AWAY!': 'WIERZGA — Z DALEKA!', 'Shoot the copper motor': 'Strzelaj w miedziany silnik',
    // --- Kitchen ---
    'Kettle off': 'Czajnik wyłączony', 'It hisses out': 'Syczy coraz ciszej', 'Window open': 'Okno otwarte', 'The steam goes out to the orchard': 'Para ucieka do sadu', 'Hood on': 'Okap włączony', 'It pulls at everything over the stove: at you too': 'Wciąga wszystko nad kuchenką: ciebie też',
    'Shoot them: kettle knob, window latch, hood cord. Each takes a third of the steam': 'Strzelaj: czajnik, klamka okna, sznurek okapu. Każde zabiera 1/3 pary', 'It clears…': 'Przejaśnia się…',
    'Burner off': 'Palnik zgaszony', 'The others get its gas: they boil faster now': 'Reszta dostaje jego gaz: teraz gotuje się szybciej', 'All off. Now the pierogi': 'Wszystkie zgaszone. Teraz pierogi', 'Boiled over!': 'Wykipiało!', 'Scalding soup on the stove: keep off it': 'Wrząca zupa na kuchence: trzymaj się z daleka',
    'Pierogi left: {0}': 'Zostało pierogów: {0}', 'THE {0} POT IS BOILING OVER!': c => `KIPI W GARNKU ${POT[c.toLowerCase()] ?? c}!`, 'Next to boil over: the {0} pot. Shoot its knob': c => `Zaraz wykipi ${POT_NEXT[c] ?? c} garnek. Strzel w jego pokrętło`,
    'THE MIXER': 'MIKSER', 'three speeds, no mercy': 'trzy biegi, zero litości', 'Whisk': 'Trzepaczka', 'Dough hook': 'Hak do ciasta', 'Beater': 'Mieszadło', 'Mixer': 'Mikser',
    'You can hardly see the walls. Turn the kettle off, open the window, start the hood': 'Ledwo widać ściany. Wyłącz czajnik, otwórz okno, włącz okap', 'The pot whose lid jumps most boils over first. Shoot its knob': 'Najpierw wykipi garnek, któremu najmocniej skacze pokrywka. Strzel w jego pokrętło', 'It mixes with three tools: shoot them off': 'Miksuje trzema końcówkami: odstrzel je',
    'Enamel all over: shoot off its tools ({0} left)': n => `Cały w emalii: odstrzel końcówki ${left(n)}`, 'Overheating!': 'Przegrzewa się!', 'It draws all it can from the mains. Pull the plug beside the hood': 'Ciągnie z sieci, ile się da. Wyrwij wtyczkę obok okapu', 'PULL THE PLUG: shoot it or fly into it, right of the stove': 'WYRWIJ WTYCZKĘ: strzel albo wleć w nią, na prawo od kuchenki',
    'On reserve': 'Na rezerwie', 'It has to open its head to cool: that is when the motor is bare': 'Musi się otworzyć, żeby ostygnąć: wtedy widać silnik', 'THE MOTOR — FIRE!': 'SILNIK — OGNIA!', 'Closed: wait till it has to cool': 'Zamknięty: czekaj, aż będzie musiał ostygnąć',
    // --- Tree house ---
    'One turn': 'Jeden obrót', 'Two turns': 'Dwa obroty', 'Ladder up, lid shut!': 'Drabinka w górze, klapa zamknięta!', 'More ants jump across: keep them off the winch': 'Kolejne mrówki przeskakują: nie dopuść ich do kołowrotka', 'Keep the ants off the winch': 'Nie dopuść mrówek do kołowrotka', 'Nobody else gets in. Now those inside': 'Nikt więcej nie wejdzie. Teraz te w środku',
    'The rope slips!': 'Lina się zsuwa!', 'The ants at the winch gnaw at it': 'Mrówki przy kołowrotku ją gryzą', 'Ants inside: {0}': 'Mrówek w środku: {0}', 'THEY GNAW AT THE ROPE: shoot them off the winch!': 'GRYZĄ LINĘ: zestrzel je z kołowrotka!', 'Shoot the crank of the winch, or fly through it': 'Strzel w korbę kołowrotka albo przez nią przeleć', 'The ladder comes up… keep the ants off': 'Drabinka jedzie w górę… odganiaj mrówki',
    'From the west: hornets': 'Od zachodu: szerszenie', 'The setting sun is behind them': 'Mają za plecami zachodzące słońce', 'From the garden: paper planes': 'Od ogrodu: papierowe samoloty', 'Shoot them, or fly right into them': 'Strzelaj w nie albo wleć prosto w nie', 'From the east: all of them': 'Od wschodu: wszyscy naraz', 'The last shutter': 'Ostatnia okiennica',
    'Ring the bell for {0} wave: that shutter stays open': 'Uderz w dzwon na {0} falę: ta okiennica zostanie otwarta', 'the first': 'pierwszą', 'the second': 'drugą', 'the last': 'ostatnią', 'Left of this wave: {0}': 'Zostało w tej fali: {0}',
    'THE MAGPIE': 'SROKA', 'what shines is hers': 'co się świeci, to jej', 'Ant': 'Mrówka', 'Hornet': 'Szerszeń', 'Paper plane': 'Papierowy samolot', 'Magpie': 'Sroka',
    'The ants climb the rope ladder. Wind it up: three turns of the crank': 'Mrówki wchodzą po drabince. Wciągnij ją: trzy obroty korbą', 'Ring the bell: a shutter opens, and what is behind it comes in': 'Uderz w dzwon: otworzy się okiennica i wleci to, co za nią czeka', 'She has three treasures of yours. What you put back on the shelf helps you': 'Ma trzy twoje skarby. Co odłożysz na półkę, to ci pomoże',
    'torch': 'latarka', 'slingshot': 'proca', 'alarm clock': 'budzik',
    'Slingshot back!': 'Proca odzyskana!', 'Torch back!': 'Latarka odzyskana!', 'It shoots at her for you': 'Strzela do niej za ciebie', 'Its beam dazzles her: she hangs still': 'Światło ją oślepia: zawisa w miejscu',
    'She has let go of the {0}!': w => `Upuściła ${loot(w, 0)}!`, 'Take it to the shelf before she comes back for it': 'Zanieś na półkę, zanim po to wróci', 'She has the {0} again!': w => `Znowu ma ${loot(w, 0)}!`, 'And she has got her breath back': 'I zdążyła odetchnąć',
    'TO THE SHELF with the {0}, over the crates': w => `NA PÓŁKĘ z ${loot(w, 2)}, nad skrzynki`, 'QUICK: she is coming back for the {0}!': w => `SZYBKO: wraca po ${loot(w, 0)}!`, 'Fetch the {0}: fly into it': w => `Zabierz ${loot(w, 0)}: wleć prosto na cel`, 'She holds your {0}: hit her until she lets go': w => `Trzyma ${loot(w, 0)}: strzelaj, aż puści`, 'To the shelf over the crates': 'Na półkę nad skrzynkami',
    'She has the slingshot': 'Ma procę', 'The torch follows her: strike while she is dazzled': 'Latarka ją śledzi: uderz, gdy jest oślepiona', 'The alarm clock is hers yet': 'Budzik nadal jest jej', 'Torch and slingshot are on your side now': 'Latarka i proca są teraz po twojej stronie', 'DAZZLED — FIRE!': 'OŚLEPIONA — OGNIA!', 'The last treasure: bring her down': 'Ostatni skarb: strąć ją',
    // --- Classroom ---
    'Timber!': 'Uwaga, leci!', 'It fell to the wall: the last hoop is safe': 'Spadło pod ścianę: ostatnia obręcz ocalała', 'The way between the desks is free: a short cut on lap two': 'Droga między ławkami wolna: skrót na drugim okrążeniu',
    'Lap one': 'Pierwsze okrążenie', 'Shoot down the piles of books on the way, and lap two gets shorter': 'Zestrzel po drodze stosy książek, a drugie okrążenie będzie krótsze', 'Lap two': 'Drugie okrążenie', 'Between the desks: the short way all round': 'Między ławkami: cały czas na skróty',
    'Short cut between the desks. But books have torn down the last hoop: go high': 'Skrót między ławkami. Ale książki zerwały ostatnią obręcz: leć górą', 'Books have torn down the last hoop: go round by the ceiling': 'Książki zerwały ostatnią obręcz: leć pod sufitem', 'The same way once more': 'Ta sama trasa jeszcze raz',
    '{0} seconds': n => count(n, 'sekunda', 'sekundy', 'sekund'), 'The globe\'s crust has {0} plates': n => `Skorupa globusa ma ${plates(n)}`, 'Fly into the school bell over the blackboard, or shoot it': 'Wleć w dzwonek nad tablicą albo w niego strzel',
    'Lap {0}/2, {1} s: {2}': 'Okrążenie {0}/2, {1} s: {2}', 'the globe will have {0} plates': n => `globus będzie miał ${plates(n)}`, '{0} plates if you are in by {1} s': (n, s) => `${plates(n)}, jeśli zdążysz do ${s} s`,
    'THE GLOBE': 'GLOBUS', 'hard crust, hot heart': 'twarda skorupa, gorące serce', 'Crust': 'Skorupa', 'Globe': 'Globus',
    'The bell starts it: two laps through the hoops. Your time says how thick the globe\'s crust is': 'Zaczyna dzwonek: dwa okrążenia przez obręcze. Od czasu zależy grubość skorupy globusa', 'Crust, mantle, core: from the outside in': 'Skorupa, płaszcz, jądro: od zewnątrz do środka',
    'Crack the crust: {0} of {1} plates left': 'Rozbij skorupę: zostało płyt {0} z {1}', 'The mantle': 'Płaszcz', 'One slot leads in. It turns, then stands for a while: shoot into it': 'Do środka prowadzi jedna szczelina. Kręci się i na chwilę staje: strzelaj w nią', 'THE SLOT — FIRE!': 'SZCZELINA — OGNIA!', 'Wait for the slot, or fly round to it': 'Czekaj na szczelinę albo ją oblatuj',
    'It gapes!': 'Otwiera się!', 'Shots do nothing now: fly into the core while it is open': 'Strzały już nic nie dają: wleć w jądro, póki jest otwarte', 'FLY INTO THE CORE!': 'WLEĆ W JĄDRO!', 'Closed: turn round for the next run': 'Zamknięte: zawróć i spróbuj jeszcze raz',
};
