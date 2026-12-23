/** Polish: the loft of the church tower (toybox/rooms/belfry*.js). */
const PLACE = {
    'The church tower': 'Strych kościelnej wieży', 'She is never late, and never early': 'Ona nigdy się nie spóźnia i nigdy nie jest za wcześnie', 'Shoo the pigeons out': 'Wypłosz gołębie', 'Mend the clock': 'Napraw zegar', 'Beat Her Punctuality': 'Pokonaj Jej Punktualność',
    'The clock has stood still for a hundred years, and pigeons nest in it. Open the shutters and shoo them out': 'Zegar stoi od stu lat, a gołębie zrobiły w nim gniazda. Otwórz okiennice i wypłosz je na dwór',
    'Three gears are missing. Each one you put back sets a pendulum swinging: mind your head': 'Brakuje trzech trybików. Każdy założony rusza jedno wahadło: uważaj na głowę',
    'You have woken her, and she only ever comes out on the hour. So move the hands': 'Obudzona! A wychodzi tylko o pełnej godzinie i o wpół. Przesuń więc wskazówki',
    'Find the church mice': 'Znajdź kościelne myszy', 'As poor as they are, they hide well. Warmer means nearer': 'Biedne jak mysz kościelna, ale chować się umieją. Cieplej znaczy bliżej',
    'Light the candles': 'Zapal świece', 'The wind has blown them out: all four have to burn at once': 'Wiatr je zdmuchnął: wszystkie cztery muszą palić się naraz',
    'Blow the dust off the windows': 'Zdmuchnij kurz z witraży', 'A hundred years of it. Your slipstream will do: fly close along the glass': 'Zbierał się sto lat. Wystarczy podmuch za samolotem: leć tuż wzdłuż szyb',
};
const STAGES = {
    'latch': 'rygiel', 'clockwork': 'mechanizm', 'Jackdaw': 'Kawka', 'Fresh air!': 'Świeże powietrze!', 'Now fly close to the pigeons: they flutter to the window, and out': 'Teraz przeleć blisko gołębi: sfruną do okna i na dwór',
    'The shutters are closed': 'Okiennice są zamknięte', 'They cannot get out: open the latch first': 'Nie mają którędy wylecieć: najpierw otwórz rygiel', 'Open the shutters: fly through the ring at the latch': 'Otwórz okiennice: przeleć przez pierścień przy ryglu',
    'Scare the pigeons out: fly close (flocks left: {0}). The bell scares them all': 'Wypłosz gołębie: przeleć blisko (zostało stad: {0}). Dzwon płoszy wszystkie naraz',
    'One gear is in': 'Pierwszy trybik na miejscu', 'It drives a pendulum: mind your head': 'Napędza wahadło: uważaj na głowę', 'Two are in': 'Drugi na miejscu', 'And here are the jackdaws, for whatever glitters': 'I już są kawki: biorą wszystko, co się świeci',
    'It goes!': 'Chodzi!', 'Twenty minutes to twelve, for a hundred years. Not any more': 'Sto lat było za dwadzieścia dwunasta. Koniec z tym', 'Got a gear': 'Masz trybik', 'Into the clockwork with it, under the dial': 'Zanieś go do mechanizmu pod tarczą',
    'The hands run on to twelve…': 'Wskazówki pędzą na dwunastą…', 'Into the clockwork: through the ring under the dial': 'Do mechanizmu: przez pierścień pod tarczą',
    'Three gears are missing: one is on the organ, one over the angel, one in the jackdaws\' nest': 'Brakuje trzech trybików: jeden leży na organach, drugi jest nad aniołem, trzeci w gnieździe kawek',
    'Fetch the next gear. The pendulums are deadly, their rods are not': 'Przynieś następny trybik. Soczewki wahadeł zabijają, pręty nie', 'One more gear. Shoot the jackdaws if they bother you': 'Jeszcze jeden trybik. Jeśli kawki przeszkadzają, strzelaj',
    'Fly close along the dull windows: your slipstream takes the dust off': 'Leć tuż wzdłuż zakurzonych witraży: podmuch zdejmie z nich kurz',
};
const BOSS = {
    'HER PUNCTUALITY': 'JEJ PUNKTUALNOŚĆ', 'on the hour, and on the half': 'o pełnej i o wpół', 'The cuckoo': 'Kukułka', 'minute hand': 'duża wskazówka',
    'CUCKOO! She is out: FIRE!': 'KUKU! Wyszła: OGNIA!', 'The hour strikes: here she comes': 'Bije zegar: zaraz wyjdzie',
    'She only comes out on the hour and the half. SHOOT the minute hand on (minutes to go: {0})': 'Wychodzi tylko o pełnej i o wpół. STRZELAJ w dużą wskazówkę (jeszcze minut: {0})',
    'Time stands still': 'Czas stanął', 'She has pulled a gear out and thrown it away! Bring it back': 'Wyrwała trybik i wyrzuciła! Przynieś go z powrotem', 'Back into the clockwork with it: through the ring': 'Z powrotem do mechanizmu: przez pierścień', 'The gear lies on the floor under the windows': 'Trybik leży na podłodze pod oknami',
    'Twelve o\'clock, and her spring breaks!': 'Dwunasta, i pękła jej sprężyna!', 'She flies free, and hard to hurt. But when a bell rings, a cuckoo must call: ring it!': 'Lata wolna i trudno ją zranić. Ale gdy bije dzwon, kukułka musi kukać: uderz w niego!',
    'She has to call: FIRE!': 'Musi kukać: OGNIA!', 'The pendulum has hit her: FIRE!': 'Dostała wahadłem: OGNIA!', 'RING THE BELL: fly under it, or shoot it': 'UDERZ W DZWON: przeleć pod nim albo strzel', 'The bell still swings. Keep at her': 'Dzwon jeszcze się kołysze. Nie odpuszczaj jej',
};

export const BELFRY = { ...PLACE, ...STAGES, ...BOSS };
