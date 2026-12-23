/** Polish texts of the vehicles (player/vehicles/sub.js, boat.js) and of the two places in the water (toybox/rooms/lake*.js, deep*.js). */
const VEHICLES = {
    'Submarine': 'Łódź podwodna', 'Motor boat': 'Motorówka', 'CORK': 'KOREK', 'TORP': 'TORP', 'SONAR': 'SONAR', 'WATER': 'WODA', 'ROCKET': 'RAKIETA', 'GO': 'NAPRZÓD',
    'Ahead / astern': 'Naprzód / wstecz', 'Look where to go': 'Patrz, dokąd płyniesz', 'Turn left / right': 'Skręt w lewo / w prawo', 'Up / down': 'W górę / w dół', 'Cork gun': 'Korkowiec', 'Torpedo': 'Torpeda', 'Sonar: shows what is hidden': 'Sonar: pokazuje, co ukryte',
    'Rudder left / right': 'Ster w lewo / w prawo', 'Aim the water cannon': 'Celuj armatką wodną', 'Water cannon': 'Armatka wodna', 'Firework rocket': 'Rakieta z fajerwerków', 'Menu: pause': 'Menu: pauza',
    'Stick: turn, up and down': 'Gałka: skręty, w górę i w dół', 'Hold GO to swim ahead': 'Trzymaj NAPRZÓD, żeby płynąć', 'SONAR shows what is hidden': 'SONAR pokazuje, co ukryte', 'Left stick: turn, up and down': 'Lewa gałka: skręty, w górę i w dół', 'Right stick up: ahead': 'Prawa gałka w górę: naprzód', 'Bomb button: sonar': 'Przycisk bomby: sonar',
    'Stick: steer the boat': 'Gałka: steruj łódką', 'The cannon aims by itself': 'Armatka celuje sama', 'WATER: hold to fire': 'WODA: trzymaj, żeby strzelać', 'Left stick: steer the boat': 'Lewa gałka: steruj łódką', 'Right stick: aim the cannon': 'Prawa gałka: celuj armatką',
};

export const WATER = { ...VEHICLES };
