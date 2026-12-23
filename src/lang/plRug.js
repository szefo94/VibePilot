/** Polish: the wind-up tank (player/vehicles/tank.js) and the place it is driven in (toybox/rooms/rug*.js). */
const TANK = {
    'Wind-up tank': 'Nakręcany czołg', 'SHELL': 'POCISK', 'MORTAR': 'MOŹDZ.', 'MINE': 'MINA', 'SPRING': 'SKOK',
    'Forward / backward': 'Naprzód / do tyłu', 'Turret left / right (or the mouse)': 'Lufa w lewo / w prawo (albo mysz)', 'Mortar ring farther / nearer': 'Pierścień moździerza dalej / bliżej', 'Shell: bounces off a wall once': 'Pocisk: raz odbija się od ściany', 'Mortar: over walls, into the ring': 'Moździerz: ponad ścianami, w pierścień',
    'Spring: leap and ram': 'Sprężyna: skok i taranowanie', 'Mine, laid behind you': 'Mina, zostaje za tobą', 'Stick: drive and turn': 'Gałka: jazda i skręty', 'The turret aims by itself': 'Wieża celuje sama', 'MORTAR: over walls, into the ring': 'MOŹDZ.: ponad ścianami, w pierścień', 'SPRING: leap and ram': 'SKOK: przeskakuje i taranuje',
    'Left stick: drive and turn': 'Lewa gałka: jazda i skręty', 'Right stick: turret and mortar ring': 'Prawa gałka: wieża i pierścień moździerza',
};
const PLACE = {
    'The road rug': 'Dywan z ulicami', 'In a wind-up tank, for once': 'Tym razem w nakręcanym czołgu', 'Topple the dominoes': 'Przewróć domino', 'Bowl them over': 'Rozbij kręgle', 'Jump the rulers': 'Skacz z linijek', 'Take the town back': 'Odbij miasteczko', 'Raise the three flags': 'Wciągnij trzy flagi', 'Turn the Crusher over': 'Przewróć Miażdżyciela', 'Crack the Nutcracker': 'Rozgryź Dziadka do Orzechów',
    'Two rows of dominoes and a clothes peg hold the atlas up': 'Atlas trzymają dwa rzędy domina i klamerka', 'Three racks of six: sixteen will do': 'Trzy razy po sześć kręgli: wystarczy szesnaście', 'Up the ramp, and spring at the top': 'Na rampę, a na jej końcu skok na sprężynie',
    'As long as the music box plays, every tank you stop is wound up again': 'Dopóki gra pozytywka, każdy zatrzymany czołg zostanie nakręcony od nowa', 'Stand by a flag until it is up. They will try to pull it down': 'Stój przy fladze, aż będzie na górze. Oni spróbują ją ściągnąć',
    'He sees nothing but you. Stand in front of something hard': 'Widzi tylko ciebie. Stań przed czymś twardym', 'His drum stops everything from the front': 'Z przodu jego bęben zatrzymuje wszystko',
};
const STAGES = {
    'Button': 'Przycisk', 'Clothes peg': 'Klamerka', 'The first row runs': 'Pierwszy rząd ruszył', 'Two more hold the book': 'Książkę trzymają jeszcze dwie rzeczy', 'Round the corner!': 'Zza rogu!', 'A shell that has bounced hits half as hard again': 'Pocisk po odbiciu uderza o połowę mocniej', 'The peg is off': 'Klamerka odpadła', 'That is what the mortar is for': 'Od tego jest moździerz',
    'Shoot the bullseye by the wall': 'Strzel w tarczę pod ścianą', 'The second bullseye hides round the corner: bounce a shell off the wall': 'Druga tarcza jest za rogiem: odbij pocisk od ściany', 'The peg stands behind the book: mortar, over the top': 'Klamerka stoi za książką: moździerzem, górą', 'There it goes…': 'Leci…',
    'Skittle': 'Kręgiel', 'Shell, mortar or the spring: straight through the middle': 'Pociskiem, moździerzem albo sprężyną: prosto w środek', 'Drive up the ruler and let the spring go at its end': 'Wjedź na linijkę i na jej końcu puść sprężynę',
    'Music box': 'Pozytywka', 'Wind-up scout': 'Nakręcany zwiadowca', 'Steel-plated tank': 'Czołg z blachą', 'Howitzer': 'Haubica', 'The music has stopped': 'Muzyka ucichła', 'Nobody winds them up any more': 'Nikt ich już nie nakręci',
    'They are being wound up again! Stop the music box: shoot between its plates': 'Znowu się nakręcają! Ucisz pozytywkę: strzelaj między jej blachy', 'Stop the music box on the square: shoot between its plates': 'Ucisz pozytywkę na placu: strzelaj między jej blachy', 'The steel plate is only in front: flank it, bank a shell, or drop one on it': 'Blachę mają tylko z przodu: objedź je, odbij pocisk albo zrzuć im coś z góry',
    'Flag {0}/3 is up': 'Flaga {0}/3 na maszcie', 'They have seen it: here they come': 'Zobaczyli ją: już jadą', 'The town is yours': 'Miasteczko jest twoje', 'A flag is down!': 'Flaga spadła!', 'Raise it again': 'Wciągnij ją jeszcze raz', 'Drive up to a flag and stay by it': 'Podjedź do flagi i zostań przy niej', 'Not while they are here: drive them off': 'Nie przy nich: najpierw ich przegoń', 'Up it goes: {0}%': 'Idzie w górę: {0}%',
};
const BOSSES = {
    'THE CRUSHER': 'MIAŻDŻYCIEL', 'remote-controlled, out of control': 'zdalnie sterowany, poza kontrolą', 'Crusher': 'Miażdżyciel', 'Battery': 'Bateria', 'Motor': 'Silnik', 'reverse': 'wsteczny',
    'DAZED! His battery is open: get behind him': 'OGŁUSZONY! Bateria odsłonięta: zajedź go od tyłu', 'HE CHARGES: out of the way!': 'SZARŻUJE: z drogi!', 'Lure him into something hard': 'Zwab go na coś twardego', 'Spare battery!': 'Zapasowa bateria!', 'Somebody has left the remote control by the sofa': 'Ktoś zostawił pilota przy kanapie',
    'Drive over the red key of the remote control': 'Przejedź po czerwonym klawiszu pilota', 'REVERSE!': 'WSTECZNY!', 'Wheels up!': 'Kołami do góry!', 'His motor lies open to the sky: use the mortar': 'Silnik ma odsłonięty od góry: użyj moździerza', 'Mortar into his belly; shells only scratch him': 'Moździerzem w brzuch, pociski tylko go drapią',
    'THE NUTCRACKER': 'DZIADEK DO ORZECHÓW', 'he has seen harder nuts than you': 'rozgryzał twardsze orzechy', 'Nutcracker': 'Dziadek do Orzechów', 'Key': 'Kluczyk',
    'His drum stops everything: get at the key in his back, or bank a shell off a wall': 'Bęben zatrzymuje wszystko: celuj w kluczyk na plecach albo odbij pocisk od ściany', 'Out of spring!': 'Sprężyna puściła!', 'Now he lives on nuts, and has to open wide for each': 'Teraz żyje orzechami, a do każdego musi szeroko otworzyć paszczę', 'JAWS OPEN: mortar!': 'PASZCZA OTWARTA: moździerz!',
    'He has bitten on something hard!': 'Trafił na twardy orzech!', 'No drum, no jaw, no manners: keep firing': 'Bez bębna, bez szczęki, bez manier: strzelaj dalej', 'HE LEAPS: out of the ring!': 'SKACZE: wyjedź z pierścienia!', 'Everything you have': 'Wszystkim, co masz',
};

export const RUG = { ...TANK, ...PLACE, ...STAGES, ...BOSSES };
