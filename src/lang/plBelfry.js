/** Polish: the loft of the church tower (toybox/rooms/belfry*.js). */
const PLACE = {
    'The church tower': 'Strych kościelnej wieży', 'She is never late, and never early': 'Ona nigdy się nie spóźnia i nigdy nie jest za wcześnie', 'Shoo the pigeons out': 'Wypłosz gołębie', 'Mend the clock': 'Napraw zegar', 'Beat Her Punctuality': 'Pokonaj Jej Punktualność',
    'Pigeons nest in the old clock, and it has stood still for a hundred years. Open the shutters and scare the pigeons out.': 'W starym zegarze mieszkają gołębie, a on stoi od stu lat. Otwórz okiennice i wypłosz gołębie na dwór.',
    'The clock lacks three gears. Find them and take them to the clockwork one by one. Each sets a pendulum swinging, so keep clear of it.': 'W zegarze brakuje trzech trybików. Znajdź je i zanoś po jednym do mechanizmu. Każdy rusza jedno wahadło, więc je omijaj.',
    'You have woken the cuckoo. She only comes out on the hour and the half, so shoot the minute hand on, then shoot at her.': 'Kukułka się obudziła. Wychodzi tylko o pełnej godzinie i o wpół, więc przesuwaj strzałami dużą wskazówkę, a potem strzelaj do niej.',
    'Find the church mice': 'Znajdź kościelne myszy', 'As poor as they are, they hide well. Warmer means nearer': 'Biedne jak mysz kościelna, ale chować się umieją. Cieplej znaczy bliżej',
    'Light the candles': 'Zapal świece', 'The wind has blown them out: all four have to burn at once': 'Wiatr je zdmuchnął: wszystkie cztery muszą palić się naraz',
    'Blow the dust off the windows': 'Zdmuchnij kurz z witraży', 'A hundred years of it. Your slipstream will do: fly close along the glass': 'Zbierał się sto lat. Wystarczy podmuch za samolotem: leć tuż wzdłuż szyb',
};
const STAGES = {
    'latch': 'rygiel', 'clockwork': 'mechanizm', 'Jackdaw': 'Kawka', 'Fresh air!': 'Świeże powietrze!', 'Now fly close past the pigeons, and they will flutter out of the window.': 'Teraz przeleć blisko gołębi, a wyfruną przez okno.',
    'The shutters are closed': 'Okiennice są zamknięte', 'The pigeons cannot get out. Open the shutters first: fly through the ring at the latch.': 'Gołębie nie mają którędy wylecieć. Najpierw otwórz okiennice: przeleć przez pierścień przy ryglu.', 'Open the shutters, so that the pigeons can get out: fly through the ring at the latch.': 'Otwórz okiennice, żeby gołębie mogły wylecieć: przeleć przez pierścień przy ryglu.',
    'Fly close to the pigeons to scare them out of the tower (flocks left: {0}). If you hit the bell, all of them fly up at once.': 'Przelatuj blisko gołębi, żeby wypłoszyć je z wieży (zostało stad: {0}). Uderzenie w dzwon płoszy wszystkie naraz.',
    'One gear is in': 'Pierwszy trybik na miejscu', 'It drives a pendulum: mind your head': 'Napędza wahadło: uważaj na głowę', 'Two are in': 'Drugi na miejscu', 'And here are the jackdaws, for whatever glitters': 'I już są kawki: biorą wszystko, co się świeci',
    'It goes!': 'Chodzi!', 'Twenty minutes to twelve, for a hundred years. Not any more': 'Sto lat było za dwadzieścia dwunasta. Koniec z tym', 'Got a gear': 'Masz trybik', 'Take it into the clockwork: fly through the ring under the dial.': 'Zanieś go do mechanizmu: przeleć przez pierścień pod tarczą.',
    'The hands run on to twelve…': 'Wskazówki pędzą na dwunastą…', 'You have the gear. Take it into the clockwork: fly through the ring under the dial.': 'Masz trybik. Zanieś go do mechanizmu: przeleć przez pierścień pod tarczą zegara.',
    'Find the three missing gears: one is on the organ, one over the angel and one in the jackdaws\' nest.': 'Znajdź trzy brakujące trybiki: jeden leży na organach, drugi jest nad aniołem, a trzeci w gnieździe kawek.',
    'Fetch the next gear. Keep clear of the swinging pendulum weights, for they destroy your plane.': 'Przynieś następny trybik. Omijaj ciężarki wahadeł, bo zderzenie z nimi zniszczy samolot.', 'Fetch the last gear. If the jackdaws attack you, shoot at them.': 'Przynieś ostatni trybik. Jeśli zaatakują cię kawki, strzelaj do nich.',
    'Fly close along the dusty stained-glass windows. The wind of your plane blows the dust off them.': 'Leć tuż wzdłuż zakurzonych witraży. Podmuch samolotu zdejmie z nich kurz.',
};
const BOSS = {
    'HER PUNCTUALITY': 'JEJ PUNKTUALNOŚĆ', 'on the hour, and on the half': 'o pełnej i o wpół', 'The cuckoo': 'Kukułka', 'minute hand': 'duża wskazówka',
    'CUCKOO! She is out: FIRE!': 'KUKU! Wyszła: OGNIA!', 'The clock is about to strike. Get ready, the cuckoo is coming out in a moment.': 'Zegar zaraz wybije godzinę. Przygotuj się, bo kukułka za chwilę wyjdzie.',
    'The cuckoo only comes out on the hour and the half. Shoot at the minute hand to move it on (minutes to go: {0}).': 'Kukułka wychodzi tylko o pełnej godzinie i o wpół. Strzelaj w dużą wskazówkę, żeby ją przesunąć (jeszcze minut: {0}).',
    'Time stands still': 'Czas stanął', 'She has pulled a gear out, and the clock has stopped. Find the gear and bring it back to the clockwork.': 'Kukułka wyrwała trybik i zegar stanął. Znajdź go i zanieś z powrotem do mechanizmu.', 'You have the gear. Take it back into the clockwork: fly through the ring.': 'Masz trybik. Zanieś go z powrotem do mechanizmu: przeleć przez pierścień.', 'The gear lies on the floor under the windows. Fly to it and pick it up.': 'Trybik leży na podłodze pod oknami. Podleć do niego i go zabierz.',
    'Twelve o\'clock, and her spring breaks!': 'Dwunasta, i pękła jej sprężyna!', 'Now the cuckoo flies free, and it is hard to hurt her. Ring the bell: then she has to call, and you can shoot.': 'Teraz kukułka lata wolno po wieży i trudno ją zranić. Uderz w dzwon: wtedy musi kukać, a ty możesz strzelać.',
    'She has to call: FIRE!': 'Musi kukać: OGNIA!', 'The pendulum has hit her: FIRE!': 'Dostała wahadłem: OGNIA!', 'Ring the bell to make her stop and call: fly close under it, or shoot at it.': 'Uderz w dzwon, żeby kukułka stanęła i zakukała: przeleć pod nim albo w niego strzel.', 'The bell is still swinging and cannot be rung yet. Keep shooting at her meanwhile.': 'Dzwon jeszcze się kołysze i na razie nie zadzwoni. W tym czasie strzelaj do kukułki.',
};

export const BELFRY = { ...PLACE, ...STAGES, ...BOSS };
