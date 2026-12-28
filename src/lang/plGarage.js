/** Polish: the Hangar's Garage (ui/garage.js) and what is put on the machines (career/garage.js, the newer paints and decals of career/catalog.js). */
import { count } from './plural.js';

export const GARAGE = {
    'Garage': 'Garaż', 'Machines': 'Maszyny', 'Extra': 'Dodatek', 'Islands and Toybox': 'Wyspy i Toybox', 'Toybox: armed': 'Toybox: uzbrojone', 'Toybox: toy craft': 'Toybox: zabawki', 'Toybox: machines': 'Toybox: maszyny',
    'All of the Islands, and {0} places of the Toybox': n => `Całe Wyspy i ${count(n, 'miejsce', 'miejsca', 'miejsc')} w Toyboksie`,
    'Rank {0} · ★ {1} of {2}. Paints, decals, titles and trails open with either.': 'Ranga {0} · ★ {1} z {2}. Malowania, godła, tytuły i smugi otwierasz rangą albo gwiazdkami.',
    '🔒 Rank {0} or ★ {1}': '🔒 Ranga {0} lub ★ {1}', '🔒 Finish a mission in it': '🔒 Ukończ nim misję', '🔒 ★★★ for a mission in it': '🔒 ★★★ za misję w nim', '🔒 ★★★ in it, or 3 missions on the Islands': '🔒 ★★★ w nim albo 3 misje na Wyspach',
    'This paint on every machine': 'To malowanie na każdej maszynie',
    // Paints and decals
    'Mint': 'Miętowe', 'Bubblegum': 'Guma balonowa', 'Tangerine': 'Mandarynka', 'Tin Soldier': 'Ołowiany żołnierzyk', 'Paw': 'Łapka', 'Heart': 'Serce', 'Smile': 'Uśmiech',
    // Extras
    'Pennant': 'Proporczyk', 'Golden star': 'Złota gwiazda', 'Sleeping cat': 'Śpiący kot', 'Teddy bear': 'Miś', 'Golden crown': 'Złota korona', 'Fir wreath': 'Wieniec z jodły', 'Suitcases': 'Walizki',
    'Pirate flag': 'Piracka flaga', 'Captain\'s cap': 'Czapka kapitana', 'Seagull': 'Mewa', 'Lantern': 'Latarnia', 'Golden anchor': 'Złota kotwica', 'War banner': 'Sztandar bojowy', 'Raven': 'Kruk', 'Mug of root beer': 'Kufel piwa korzennego', 'Golden bell': 'Złoty dzwon',
    'Balloons': 'Balony', 'Sunflower': 'Słonecznik', 'Propeller cap': 'Czapka ze śmigiełkiem', 'Planet on a spring': 'Planeta na sprężynie', 'Satellite dish': 'Antena satelitarna', 'Gift bow': 'Kokarda', 'Tin robot': 'Blaszany robot',
    'Pot of flowers': 'Doniczka kwiatów', 'Pumpkin': 'Dynia', 'Golden rooster': 'Złoty kogut', 'Cowbell': 'Krowi dzwonek', 'Traffic cone': 'Pachołek', 'Hard hat': 'Kask', 'Golden cup': 'Złoty puchar', 'Snowman': 'Bałwanek', 'Christmas tree': 'Choinka', 'Polar bear': 'Niedźwiedź polarny',
    'Plush penguin': 'Pluszowy pingwin', 'Bobble hat': 'Czapka z pomponem', 'Dalmatian': 'Dalmatyńczyk', 'Golden nut': 'Złota nakrętka', 'Cupcake': 'Babeczka', 'Garden gnome': 'Krasnal ogrodowy', 'Gingerbread man': 'Piernikowy ludzik', 'Chef\'s hat': 'Czapka kucharza', 'Golden rolling pin': 'Złoty wałek',
    'Cactus': 'Kaktus', 'Bone': 'Kość', 'Golden dinosaur': 'Złoty dinozaur', 'Conductor\'s cap': 'Czapka konduktora',
};
