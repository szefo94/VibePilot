/** Polish: names put together from parts — bases, wings, corridors, maps — made here once from the pools, so that each is a plain dictionary entry. */
import * as pools from '../entities/names.js';

const NATO = { Alpha: 'Alfa', Juliet: 'Julia' }; // the rest is the same in both languages
const GREEK = { Alpha: 'Alfa', Epsilon: 'Epsilon', Zeta: 'Dzeta', Theta: 'Teta' };
const MYTHS = {
    Achilles: 'Achilles', Ajax: 'Ajaks', Hector: 'Hektor', Leonidas: 'Leonidas', Brasidas: 'Brazydas', Lysander: 'Lizander', Themistocles: 'Temistokles', Epaminondas: 'Epaminondas',
    Poseidon: 'Posejdon', Neptune: 'Neptun', Triton: 'Tryton', Leviathan: 'Lewiatan', Aegir: 'Ægir', Kraken: 'Kraken', Tethys: 'Tetyda', Nereid: 'Nereida',
    Artemis: 'Artemida', Sirius: 'Syriusz', Polaris: 'Polarna', Icarus: 'Ikar', Pegasus: 'Pegaz', Valkyrie: 'Walkiria', Zephyr: 'Zefir',
    Talon: 'Szpon', Falcon: 'Sokół', Hawk: 'Jastrząb', Griffin: 'Gryf',
};
const STARS = {
    Orion: 'Orion', Cassiopeia: 'Kasjopeja', Perseus: 'Perseusz', Andromeda: 'Andromeda', Lyra: 'Lutnia', Aquila: 'Orzeł', Cygnus: 'Łabędź', Scorpius: 'Skorpion', Leo: 'Lew', Gemini: 'Bliźnięta',
    Taurus: 'Byk', Aries: 'Baran', Pisces: 'Ryby', Sagittarius: 'Strzelec', Draco: 'Smok', Hercules: 'Herkules', Pegasus: 'Pegaz', Ophiuchus: 'Wężownik', Centaurus: 'Centaur', Vela: 'Żagiel',
};
export const NAMES = {};
const add = (prefix, polish, names, table) => { for (const n of names) NAMES[`${prefix} ${n}`] = `${polish} ${table[n] ?? n}`; };
add('Airbase', 'Lotnisko', pools.aibaseLetters, NATO);
add('Forward Base', 'Wysunięta baza', pools.forwardBaseNames, MYTHS);
add('Fleet', 'Flota', pools.fleetNames, MYTHS);
add('Squadron', 'Dywizjon', pools.squadronNames, MYTHS);
add('Hover Wing', 'Klucz śmigłowców', pools.hoverWingNames, MYTHS);
add('Strike Wing', 'Klucz szturmowy', pools.strikeWingNames, MYTHS);
const letters = pools.CORRIDOR_NAMES.map(n => n.replace('Corridor ', ''));
add('Corridor', 'Korytarz', letters, GREEK);
add('Tube', 'Tunel', letters, GREEK);
for (const n of pools.CONSTELLATION_NAMES) if (STARS[n] !== n) NAMES[n] = STARS[n];

// Map names (ui/mapPicker.js): the adjective follows the noun's gender — masculine, feminine, neuter, plural
const ADJECTIVES = {
    Amber: 'Bursztynow', Azure: 'Lazurow', Broken: 'Potrzaskan', Cinder: 'Popieln', Coral: 'Koralow', Crimson: 'Karmazynow', Drifting: 'Dryfując', Emerald: 'Szmaragdow',
    Frozen: 'Zamarznięt', Golden: 'Złot', Hollow: 'Pust', Iron: 'Żelazn', Jade: 'Nefrytow', Misty: 'Mglist', Silent: 'Cich', Storm: 'Burzow',
};
const NOUNS = {
    Archipelago: ['Archipelag', 'm'], Atoll: ['Atol', 'm'], Bay: ['Zatoka', 'f'], Cays: ['Wysepki', 'p'], Coast: ['Wybrzeże', 'n'], Isles: ['Wyspy', 'p'], Keys: ['Ostrowy', 'p'], Reach: ['Przestwór', 'm'],
    Reef: ['Rafa', 'f'], Shallows: ['Płycizny', 'p'], Shoals: ['Mielizny', 'p'], Sound: ['Sund', 'm'], Straits: ['Cieśniny', 'p'], Tides: ['Pływy', 'p'], Waters: ['Wody', 'p'], Spires: ['Iglice', 'p'],
};
const ENDING = { m: 'y', f: 'a', n: 'e', p: 'e' };
for (const [a, stem] of Object.entries(ADJECTIVES)) for (const [n, [noun, gender]] of Object.entries(NOUNS)) NAMES[`${a} ${n}`] = `${stem}${ENDING[gender]} ${noun}`;
