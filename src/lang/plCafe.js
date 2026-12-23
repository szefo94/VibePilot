/** Polish: the brick restaurant (toybox/rooms/cafe*.js), and what is said where a stage can be lost (toybox/index.js). */
const PLACE = {
    'The brick restaurant': 'Restauracja z cegły', 'Helicopter, tank and jet against an espresso machine': 'Helikopterem, czołgiem i odrzutowcem na ekspres do kawy',
    'Deliver the coffee': 'Rozwieź kawę', 'Fight the sugar monsters': 'Walcz z cukrowymi potworami', 'Hold the castle against the ants': 'Obroń zamek przed mrówkami', 'Stop the Barista': 'Zatrzymaj Baristę',
    'Three orders are up. By air, on the hook, and do not bump the guests': 'Trzy zamówienia gotowe. Drogą powietrzną, na haku, i bez wpadania na gości', 'The sugar has come alive, and it wants into the coffee. Get it before it gets there': 'Cukier ożył i chce do kawy. Dopadnij go, zanim tam dobiegnie',
    'They smell sugar. If they get into the castle, it is lost': 'Zwęszyły cukier. Jeśli dostaną się do zamku, przegrywasz', 'The ants have rebuilt the espresso machine. It wants the castle, and it must not get there': 'Mrówki przebudowały ekspres. Chce zamku i nie może do niego dojść',
    'Once more from here': 'Jeszcze raz od tego miejsca', 'Lost and begun again': 'Przegrane i zaczęte od nowa',
};
const COFFEE = {
    'Hooked!': 'Na haku!', 'the red one goes to the table by the window': 'czerwona leci na stolik pod oknem', 'the blue one goes to the booth': 'niebieska leci do loży', 'the green one goes to the far table': 'zielona leci na dalszy stolik', 'On the hook: {0}. Gently: it is hot': 'Na haku: {0}. Ostrożnie, gorąca',
    'One served': 'Pierwsza podana', 'And the smell of syrup has brought two wasps in': 'A zapach syropu zwabił dwie osy', 'Two served': 'Dwie podane', 'One more': 'Jeszcze jedna', 'All served!': 'Wszystkie podane!', 'Lower the hook onto the ring of a tray. Mind the steam': 'Opuść hak na kółko tacki. Uważaj na parę',
};
const CUBES = {
    'Sugar monster': 'Cukrowy potwór', 'It falls to pieces. And they hop off!': 'Rozpada się. A kostki skaczą dalej!', 'Out of their own bodies they build a castle': 'Z własnych ciał budują zamek', 'Castle: {0}/{1}': 'Zamek: {0}/{1}', '+{0} sugar': '+{0} cukru', '+{0} sugar: caffeine has eaten the rest': '+{0} cukru: resztę zjadła kofeina',
    'The castle stands!': 'Zamek stoi!', 'Sugar all over. Who might smell that?': 'Wszędzie cukier. Ciekawe, kto to zwęszy?', 'Dissolved': 'Rozpuścił się', 'Nothing left of it for the castle: get them before they are in the coffee': 'Dla zamku nic nie zostało: dopadaj je, zanim wskoczą do kawy',
    'Look at that…': 'Patrz tylko…', 'IN A RAGE! Shoot it, or keep away until it dissolves': 'WPADŁ W SZAŁ! Strzelaj albo uciekaj, aż się rozpuści', 'They run for the coffee: shoot them before they jump in': 'Biegną do kawy: strzelaj, zanim wskoczą',
    'CAFFEINE!': 'KOFEINA!', 'It is in a rage, but not for long: coffee dissolves sugar': 'Wpadł w szał, ale nie na długo: kawa rozpuszcza cukier',
};
const ANTS = {
    'Ant': 'Mrówka', 'Soldier ant': 'Mrówka żołnierz', 'The grinder is up': 'Młynek stoi', 'It fires beans at whatever comes near': 'Strzela ziarnami do wszystkiego, co podejdzie', 'The shaker is up': 'Shaker stoi', 'What it hits goes slow for a while': 'Kogo zmrozi, ten przez chwilę ledwo idzie', 'The moka pot is up': 'Kawiarka stoi', 'It lobs hot coffee into the thick of them': 'Miota wrzątkiem w największy tłum',
    'A stronger one': 'Mocniejsza wieżyczka', 'It reaches farther, too': 'I sięga dalej', 'Here they come!': 'Idą!', 'Out of the holes in the skirting': 'Z dziur w listwie przy podłodze', 'They are under the counter, too': 'Pod ladą też są', 'And they have brought soldiers': 'I przyprowadziły żołnierzy', 'The last of them. All at once': 'Już ostatnie. Wszystkie naraz', 'What are those doing on the espresso machine?': 'A co tamte robią przy ekspresie?',
    'The ants are in!': 'Mrówki są w zamku!', 'They have carried your castle off, cube by cube': 'Rozniosły ci zamek, kostka po kostce', 'THEY ARE AT THE CASTLE! Get them off it': 'SĄ PRZY ZAMKU! Przegoń je', 'Drive onto a price tag to build a turret: grinder, shaker or moka pot': 'Wjedź na metkę z ceną, by postawić wieżyczkę: młynek, shaker albo kawiarkę',
    'You have sugar for one more turret': 'Masz cukier na kolejną wieżyczkę', 'You have sugar to make a turret stronger: the green tag': 'Masz cukier na wzmocnienie wieżyczki: zielona metka', 'Keep them off the sugar': 'Nie dopuść ich do cukru',
};
const BARISTA = {
    'THE BARISTA': 'BARISTA', 'Barista': 'Barista', 'takes his coffee with a whole castle': 'słodzi całym zamkiem', '🏰 {0} m to go': '🏰 jeszcze {0} m', 'Knee valve': 'Zawór w kolanie', 'Scientist': 'Naukowiec', 'Steam cannon': 'Działko parowe',
    'It is getting up…': 'Wstaje…', 'Shoot the glowing valves on his knees': 'Strzelaj w żarzące się zawory na kolanach', 'Down he goes. And up again, on six!': 'Padł. I wstaje, na sześciu nogach!', 'Three scientists steer him, under glass: crack them': 'Steruje nim trzech naukowców pod szkłem: rozbij je',
    'He reels back: at him!': 'Zatacza się: na niego!', 'HE CHARGES: out of his way!': 'SZARŻUJE: z drogi!', 'Crack the glass on his front: each throws him back': 'Rozbijaj szkła na jego przodzie: każde odrzuca go do tyłu', 'There is somebody inside!': 'Ktoś jest w środku!', 'The housing is off, and he flies. Into the jet!': 'Obudowa spadła, a on lata. Do odrzutowca!',
    'Shoot his steam cannons off at the wrist': 'Odstrzel mu działka parowe przy nadgarstkach', 'The boiler in his chest lies bare: FIRE!': 'Kocioł w piersi jest odsłonięty: OGNIA!', 'They have carried the castle off from under him': 'Rozniosły zamek, zanim do niego doszedł', 'He has the castle!': 'Ma zamek!', 'The Barista stirs it into his coffee': 'Barista wsypuje go sobie do kawy',
};
export const CAFE = { ...PLACE, ...COFFEE, ...CUBES, ...ANTS, ...BARISTA };
