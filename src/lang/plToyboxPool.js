/** Polish: what may be drawn for a Toybox flight (src/toybox/pools.js, tasks.js) and the bosses that may come instead (rivals.js). */
import { count, plural } from './plural.js';

const left = n => `(${plural(n, 'został', 'zostały', 'zostało')} ${n})`; // masculine and neuter nouns
const leftF = n => `(${plural(n, 'została', 'zostały', 'zostało')} ${n})`;
const strips = n => count(n, 'pasek', 'paski', 'pasków');

export const TOYBOX_POOL = {
    // --- The additional tasks: title, why ---
    'Win at the shooting gallery': 'Wygraj na strzelnicy', 'Somebody has built towers out of tins': 'Ktoś zbudował wieże z puszek',
    'Catch the wind-up mouse': 'Złap nakręcaną mysz', 'It runs for as long as its spring is wound': 'Biega, dopóki ma nakręconą sprężynę',
    'Rescue the parachutists': 'Uratuj spadochroniarzy', 'They jump off the lamp, and the floor is lava': 'Skaczą z lampy, a podłoga to lawa',
    'Fill the buckets from the air': 'Napełnij wiaderka z powietrza', 'Four buckets, and you carry the sand': 'Cztery wiaderka, a piasek masz ty',
    'Bowl the skittles over': 'Zbij kręgle', 'They stand on the edge of the sandpit': 'Stoją na krawędzi piaskownicy',
    'Water the sunflowers': 'Podlej słoneczniki', 'Grandma asked you to, before the sun gets high': 'Babcia prosiła, zanim słońce przygrzeje',
    'Clear away the energy drinks': 'Sprzątnij puszki po energetykach', 'You cannot see the console for tins': 'Zza puszek nie widać konsoli',
    'Stop the remote-controlled car': 'Zatrzymaj zdalnie sterowane auto', 'Somebody sat down on its remote control': 'Ktoś usiadł na pilocie',
    'Catch the reinforcements': 'Złap posiłki', 'They bail out of the battle royale on the poster': 'Wyskakują z battle royale na plakacie',
    'Find the ducklings': 'Znajdź kaczątka', 'The Admiral has lost three of her children. Warmer means nearer': 'Admirał zgubił trójkę swoich dzieci. Cieplej znaczy bliżej',
    'Put the socks in the wash': 'Wrzuć skarpetki do prania', 'The washing machine is hungry': 'Pralka jest głodna',
    'Water the flowers': 'Podlej kwiaty', 'The bath is dry, and so are they': 'W wannie sucho, w doniczkach też',
    'Find the mice': 'Znajdź myszy', 'Something scratches in the dark. Warmer means nearer': 'Coś skrobie w ciemności. Cieplej znaczy bliżej',
    'Blow out the birthday candles': 'Zdmuchnij urodzinowe świeczki', 'They are trick candles: they light themselves again': 'To świeczki z psikusem: same zapalają się na nowo',
    'Shoot down the old tins': 'Zestrzel stare puszki', 'Paint from three wallpapers ago': 'Farba sprzed trzech remontów',
    'Put the spanners away': 'Odłóż klucze na miejsce', 'Grandpa says: everything has its place, on top of the toolbox': 'Dziadek mówi: wszystko ma swoje miejsce, na skrzynce z narzędziami',
    'Run the tin beetle down': 'Dogoń blaszanego żuka', 'Grandpa wound it up in 1962, and it has not stopped since': 'Dziadek nakręcił go w 1962 i żuk biega do dziś',
    'Shoot down the paint tins': 'Zestrzel puszki z farbą', 'They stand in the way on the bench': 'Zawadzają na stole warsztatowym',
    'Guard the cake': 'Obroń ciasto', 'It smells so good that the mice come out': 'Pachnie tak, że myszy wychodzą z nor',
    'Sweeten the tea': 'Posłódź herbatę', 'One lump of sugar in every mug, please. From above': 'Po kostce cukru do każdego kubka. Z góry',
    'Catch the apples': 'Złap jabłka', 'They roll off the top of the fridge': 'Staczają się z lodówki',
    'Shoot down the tins': 'Zestrzel puszki', 'With the slingshot it took all summer': 'Z procy zajęło to całe wakacje', 'The wind shakes the tree': 'Wiatr trzęsie drzewem',
    'Light the lanterns': 'Zapal latarenki', 'It is getting dark: all four have to burn at once': 'Robi się ciemno: wszystkie cztery muszą palić się naraz',
    'Find the chalk': 'Znajdź kredę', 'No lesson without it. Warmer means nearer': 'Bez niej nie ma lekcji. Cieplej znaczy bliżej',
    'Water the class plants': 'Podlej klasowe rośliny', 'It is your week': 'W tym tygodniu ty masz dyżur',
    'Knock down the towers of cups': 'Zburz wieże z kubków', 'What happens when the teacher leaves the room': 'Tak się kończy, gdy pani wyjdzie z klasy',
    'Find the cat\'s toy mice': 'Znajdź kocie myszki', 'She wants them back. Warmer means nearer': 'Kotka chce je z powrotem. Cieplej znaczy bliżej',
    'Light the camp lanterns': 'Zapal lampiony w obozie', 'No camp without light: all of them at once': 'Obóz bez światła to nie obóz: wszystkie naraz',
    'Shoot down the space cans': 'Zestrzel kosmiczne puszki', 'Target practice before the launch': 'Trening strzelecki przed startem',
    'Catch the falling stars': 'Złap spadające gwiazdy', 'Make a wish for every one': 'Przy każdej pomyśl życzenie',
    'Water the night flowers': 'Podlej nocne kwiaty', 'They only open in the dark': 'Otwierają się tylko po ciemku',
    'Light the garden lanterns': 'Zapal ogrodowe latarenki', 'So that they can find the way here': 'Żeby goście z kosmosu trafili',
    'Find the lost tickets': 'Znajdź zgubione bilety', 'Class 3b cannot get out without them. Warmer means nearer': 'Bez nich klasa 3b nie wyjdzie. Cieplej znaczy bliżej',
    'The oldest ones come off the ceiling': 'Najstarsze odklejają się od sufitu', 'The class before you had a long break': 'Klasa przed wami miała długą przerwę',
    'Finish the castle gate': 'Dokończ bramę zamku', 'Three blocks are missing at the top': 'Na górze brakuje trzech klocków',
    'Catch the runaway pup': 'Złap uciekającego szczeniaka', 'It has the string of the balloons in its mouth': 'Trzyma w pysku sznurek od balonów',
    'Defend the picnic': 'Obroń piknik', 'Ants can\'t resist spilt jam either': 'Mrówki też nie oprą się rozlanemu dżemowi',

    // --- Their notes and banners ---
    'block': 'klocek', 'castle gate': 'brama zamku', 'sock': 'skarpetka', 'washing machine': 'pralka', 'spanner': 'klucz płaski', 'toolbox': 'skrzynka z narzędziami',
    'Target': 'Cel', 'key': 'kluczyk',
    'Hit the bottom row, and the rest comes down by itself': 'Traf w dolny rząd, a reszta spadnie sama',
    'Nearly run down': 'Sprężyna prawie puściła', 'One turn less': 'O jeden obrót mniej', 'Off it goes again': 'I znowu ucieka',
    'It bolts! Cut it off at the next corner': 'Ucieka! Odetnij drogę na zakręcie', 'Fly through the key on its back: each time it runs down a little': 'Przeleć przez kluczyk na grzbiecie: za każdym razem sprężyna trochę puszcza',
    'NOW: drop it!': 'TERAZ: zrzucaj!', 'Bombs only. The yellow ring shows where one would land: green is right': 'Tylko bomby. Żółty krąg pokazuje, gdzie spadną: zielony znaczy dobrze',
    'New bombs are on the way: turn round for the next run': 'Nowe bomby w drodze: zawróć do kolejnego nalotu',
    'A bite is gone!': 'Jeden kęs mniej!', '{0} seconds lost': n => `Strata: ${count(n, 'sekunda', 'sekundy', 'sekund')}`, 'Wave {0} of {1}': 'Fala {0} z {1}', 'More of them have smelled it': 'Zapach przyciągnął następne',
    'Keep them off it, the nearest first ({0} left)': n => `Nie dopuść ich, zacznij od najbliższej ${leftF(n)}`,
    'It lights itself again!': 'Zapaliła się sama!', 'One has gone out!': 'Jedna zgasła!', 'All of them at the same time': 'Wszystkie w tym samym czasie',
    'Fly close past the flames: all have to be out at the same time': 'Przelatuj tuż obok płomieni: wszystkie muszą być zgaszone naraz', 'Fly close past the wicks: all have to burn at the same time': 'Przelatuj tuż obok knotów: wszystkie muszą palić się naraz',
    'The first one is back in {0} s': 'Pierwsza wróci za {0} s', 'Fly into them before they touch the ground': 'Wlatuj w nie, zanim dotkną ziemi',
    'Found: {0} of {1}': 'Znalezione: {0} z {1}', 'And the next one hides already': 'A następne już się chowa',
    'HOT! It is right here': 'GORĄCO! Jest tuż obok', 'The arrow helps you now': 'Teraz pomaga ci strzałka', 'Warm, and getting warmer': 'Ciepło, coraz cieplej', 'Warm, but getting colder': 'Ciepło, ale coraz zimniej',
    'Cold, but getting warmer': 'Zimno, ale coraz cieplej', 'Cold, and getting colder': 'Zimno, coraz zimniej',
    'It grows: stay over it': 'Rośnie: zostań nad nią', 'Too high: the water does not reach the pot': 'Za wysoko: woda nie dolatuje do doniczki', 'You carry the watering can: fly over the pots, low and slowly': 'Masz konewkę: lataj nad doniczkami, nisko i powoli',

    // --- The cymbal monkey ---
    'Silence the cymbal monkey': 'Ucisz małpkę z talerzami', 'He claps, and he will not stop': 'Wali w talerze i nie zamierza przestać',
    'CYMBAL MONKEY': 'MAŁPKA Z TALERZAMI', 'never misses a beat': 'nigdy nie gubi rytmu', 'Cymbal monkey': 'Małpka z talerzami', 'Cymbal': 'Talerz', 'Key': 'Kluczyk', 'drum': 'bębenek',
    'Behind his cymbals: shoot them out of his hands ({0} left)': n => `Zasłania się talerzami: wybij mu je z rąk ${left(n)}`,
    'No more cymbals!': 'Koniec z talerzami!', 'The key in his back keeps him going: get behind him': 'Napędza go kluczyk w plecach: wleć za niego', 'Get behind him and shoot the key': 'Wleć za niego i strzelaj w kluczyk',
    'The drum beats time for him!': 'Bębenek podaje mu rytm!', 'Burst the toy drum on the other side of the room, or it mends him': 'Przebij bębenek po drugiej stronie pokoju, bo go naprawia', 'BURST THE DRUM: shoot it or fly into it': 'PRZEBIJ BĘBENEK: strzel albo w niego wleć',
    'Out of time!': 'Wypadł z rytmu!', 'No key, no drum: now': 'Bez kluczyka i bębenka: teraz', 'OUT OF TIME — FIRE!': 'WYPADŁ Z RYTMU — OGNIA!',

    // --- The mole ---
    'Drive out the mole': 'Przepędź kreta', 'All that driving over his head has woken him up': 'Obudziło go to jeżdżenie nad głową',
    'THE MOLE': 'KRET', 'owner of the ground below': 'właściciel podziemia', 'Mole': 'Kret', 'Helmet': 'Kask',
    'HE IS UP: knock his helmet off!': 'WYSZEDŁ: zestrzel mu kask!', 'Under the sand: follow the running heap': 'Pod piaskiem: śledź pędzący kopczyk',
    'Off with his helmet!': 'Kask spadł!', 'Now it hurts, but only while he is up. A bomb on the running heap brings him up': 'Teraz go boli, ale tylko na górze. Bomba w pędzący kopczyk go wypłoszy',
    'DIZZY — FIRE!': 'OSZOŁOMIONY — OGNIA!', 'HE IS UP — FIRE!': 'WYSZEDŁ — OGNIA!', 'Under the sand: bomb the running heap': 'Pod piaskiem: bomba w pędzący kopczyk',
    'He digs in deep!': 'Zakopał się głęboko!', 'Turn on the garden tap: the water runs into his tunnels': 'Odkręć ogrodowy kran: woda zaleje mu tunele', 'The water rises in his tunnels…': 'Woda wzbiera w tunelach…', 'TURN ON THE TAP: shoot it or fly into it': 'ODKRĘĆ KRAN: strzel albo w niego wleć',
    'Flushed out!': 'Wypłukany!', 'Wet through, and nowhere to dig: after him': 'Przemoczony i nie ma gdzie kopać: za nim', 'OUT IN THE OPEN — FIRE!': 'NA WIDOKU — OGNIA!',

    // --- The dragon kite ---
    'Tear down the dragon kite': 'Strąć latawiec-smoka', 'The wind the wasps made has lifted it off the frame': 'Wiatr od os zerwał go z drabinek',
    'THE DRAGON KITE': 'LATAWIEC-SMOK', 'paper, string and bad manners': 'papier, sznurek i złe maniery', 'Dragon kite': 'Latawiec-smok', 'Bow': 'Kokardka', 'knot': 'supeł',
    'Paper: shots go straight through. Shoot the bows off its tail ({0} left)': n => `Papier: strzały przelatują na wylot. Odstrzel kokardki z ogona ${leftF(n)}`,
    'It cannot steer any more!': 'Nie może już sterować!', 'But its string still holds it up: cut the knot on the climbing frame': 'Ale wciąż trzyma go sznurek: przetnij supeł na drabinkach', 'CUT THE STRING: shoot the knot or fly through it': 'PRZETNIJ SZNUREK: strzel w supeł albo przez niego przeleć',
    'On the loose!': 'Zerwał się!', 'Without its string it tears wherever you hit it': 'Bez sznurka rwie się wszędzie, gdzie trafisz', 'IT TEARS — FIRE!': 'RWIE SIĘ — OGNIA!',

    // --- The racing drone ---
    'Bring down the racing drone': 'Strąć drona wyścigowego', 'The game was over, so somebody unpacked it': 'Gra się skończyła, więc ktoś go rozpakował',
    'THE RACING DRONE': 'DRON WYŚCIGOWY', 'four rotors, no licence': 'cztery wirniki, zero licencji', 'Racing drone': 'Dron wyścigowy', 'Rotor': 'Wirnik', 'remote control': 'pilot',
    'Shoot its rotors off ({0} left)': n => `Odstrzel mu wirniki ${left(n)}`, 'It flies on without them!': 'Lata dalej bez nich!',
    'Somebody holds it up by remote control: it lies on the bed': 'Ktoś steruje nim pilotem: pilot leży na łóżku', 'SWITCH OFF THE REMOTE CONTROL on the bed: shoot it or fly into it': 'WYŁĄCZ PILOTA na łóżku: strzel albo w niego wleć',
    'No signal!': 'Brak sygnału!', 'It staggers through the air: now': 'Zatacza się w powietrzu: teraz', 'NO SIGNAL — FIRE!': 'BRAK SYGNAŁU — OGNIA!',

    // --- The toaster ---
    'Pull the plug on the Toaster': 'Odłącz Toster', 'Breakfast is ready, and it is angry': 'Śniadanie gotowe i jest wściekłe',
    'THE TOASTER': 'TOSTER', 'set to nine, stuck on ten': 'nastawiony na dziewięć, zaciął się na dziesięciu', 'Toaster': 'Toster', 'Lever': 'Dźwignia', 'plug': 'wtyczka',
    'Enamel all round: shoot off its levers ({0} left)': n => `Wszędzie emalia: odstrzel dźwignie ${leftF(n)}`,
    'The toast is stuck!': 'Tosty się zacięły!', 'The slots glow: whatever comes in from above hurts it. Bombs do best': 'Szczeliny się żarzą: boli go wszystko, co wpada z góry. Najlepiej bomby',
    'INTO THE SLOTS — FIRE!': 'W SZCZELINY — OGNIA!', 'Higher: only from above do you hit the slots': 'Wyżej: w szczeliny trafisz tylko z góry',
    'It burns the toast!': 'Przypala tosty!',
    'Cold!': 'Ostygł!', 'Only its springs are left: hit it anywhere': 'Zostały mu tylko sprężyny: traf gdziekolwiek', 'ON ITS LAST SPRINGS — FIRE!': 'NA OSTATNICH SPRĘŻYNACH — OGNIA!',

    // --- The stapler ---
    'Jam the Stapler': 'Zatnij Zszywacz', 'Your race says how many strips of staples it has': 'Od twojego wyścigu zależy, ile ma pasków zszywek',
    'THE STAPLER': 'ZSZYWACZ', 'bites, and holds on': 'gryzie i nie puszcza', 'Stapler': 'Zszywacz', 'Staples': 'Zszywki', 'box of staples': 'pudełko zszywek',
    'The Stapler has {0} strips of staples': n => `Zszywacz ma ${strips(n)} zszywek`, 'the Stapler will have {0} strips of staples': n => `Zszywacz będzie miał ${strips(n)} zszywek`, '{0} strips of staples if you are in by {1} s': (n, s) => `${strips(n)} zszywek, jeśli zdążysz do ${s} s`,
    'IT GAPES: into the staples! ({0} of {1} strips left)': (n, all) => `OTWARTY: w zszywki! (paski: ${n} z ${all})`, 'Steel all over: wait until it gapes ({0} of {1} strips left)': (n, all) => `Sama stal: czekaj, aż się otworzy (paski: ${n} z ${all})`,
    'Out of staples!': 'Skończyły się zszywki!', 'It goes for the new box on the teacher\'s desk: knock it off': 'Chce nowe pudełko z biurka pani: strąć je', 'KNOCK THE BOX OFF the teacher\'s desk: shoot it or fly into it': 'STRĄĆ PUDEŁKO z biurka pani: strzel albo w nie wleć',
    'Its jaw is jammed!': 'Szczęka się zacięła!', 'It cannot close it any more: into its mouth': 'Już jej nie zamknie: strzelaj w paszczę', 'IT JUMPS — KEEP HIGH!': 'SKACZE — TRZYMAJ SIĘ WYSOKO!', 'JAMMED OPEN — FIRE!': 'ZACIĘTY — OGNIA!',
};
