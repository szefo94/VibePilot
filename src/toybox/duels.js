/**
 * How each Toybox boss strikes in hardmode: { up: how high above his unit's origin his blows begin, size, script: his combos phase by phase }.
 *
 *   L lance · F fan of three · M marks on the player's way · W wave · N nova · ~ he waits longer before it · | the next combo (sim/duel.js script)
 *
 * A script is a pattern to be learnt: it runs in its order, and begins anew with every phase; the last one goes on. What makes them differ:
 * who stands still strikes far (L, W), who dives strikes where the player is going (M), who is large bursts when somebody comes near (N).
 * The first phase shows his blows one or two at a time, the last strings them together, with one held back to catch whoever dodges too soon.
 *
 * works: he is never shot at (the Devil's Wheel is taken apart with a hook), and does things with his room all the same.
 * Bosses without an entry have no hardmode: the machine missions, where nobody shoots, and the cat, who is not to be hurt.
 * Pure data: tests/duel.mjs.
 */
const d = (up, script, size = 1, works = false) => Object.freeze({ up, size, works, script: Object.freeze(script) });

export const DUELS = Object.freeze({
    // The attic bedroom, the sandbox, the playground, the gamer's bedroom
    jack: d(110, ['L | F', 'L L | F | L~', 'F | L~', 'L F | M | L L L~ | N']),
    monkey: d(90, ['W | W', 'W | L L', 'W W~ | M', 'W W | L W | W W W~']),
    digger: d(70, ['M | L', 'M | N~', 'F | M L~', 'N | M M~ | F N']),
    mole: d(60, ['N~ | L', 'N~ | M', 'N | M L | W N~']),
    queen: d(0, ['L L', 'L L L~ | M', 'M | L~', 'M L | L L L~ | M M~']),
    kite: d(0, ['M | L', 'M L~ | F', 'M M | F L~ | W']),
    vacuum: d(40, ['W | L', 'N | L W', 'L L~', 'N W | F | W W~ N']),
    drone: d(0, ['F | L', 'F L~ | M', 'F F~ | M L | L L L~']),
    // Rooms of the house
    duck: d(50, ['W | L', 'W | F L~', 'W W~ | F | N L']),
    bat: d(0, ['L~ | M', 'M L~ | W', 'L~ L | M W | N~']),
    drill: d(0, ['L | N', 'N~ | L L', 'L L~ | N W', 'L L L~ | W N~ | F']),
    mixer: d(0, ['N | W', 'W W~ | M', 'W N~ | F | W W W~']),
    toaster: d(80, ['F | M', 'M F~ | L', 'F F | M W~ | N L']),
    magpie: d(0, ['M | L~', 'M M~ | L', 'L L~ | M W | M L L~']),
    globe: d(0, ['W | F', 'W L~ | M', 'N~ | W W | F M~']),
    stapler: d(70, ['L L', 'L L L~ | N', 'L L~ L | F | N L~']),
    claw: d(80, ['N~ | L', 'M | N L', 'M N~ | F W | L L L~']),
    pleco: d(0, ['W | N~', 'W L | M', 'N~ W | F | M L~']),
    // Space
    titan: d(80, ['L | W', 'F | N L~', 'L L F~ | W N | M']),
    mother: d(0, ['F | W', 'W~ | M L', 'F W | M M~ | N L']),
    nova: d(0, ['M | W', 'M L~ | N', 'W M | F L~ | N W~']),
    // Tanks
    crusher: d(0, ['M | L', 'L~ | M', 'M L~ | F | N M']),
    nutcracker: d(60, ['F | L~', 'W | L L', 'W F~ | L L | M N~']),
    bison: d(70, ['M | L~', 'M | W', 'W L~ | M F']),
    fennec: d(40, ['L~ | M', 'L L~ | M', 'M L~ | F | W']),
    barista: d(100, ['F | M', 'W | M L~', 'W W~ | F M | N L']),
    // On, under and over the water
    wobbler: d(30, ['M | W', 'M L~ | N', 'M M~ | F W | L L~']),
    lantern: d(20, ['L~ | W', 'M | L~', 'N~ | W L | M L~']),
    glove: d(20, ['F | N~', 'F L~ | M', 'F F~ | N | M W']),
    beaver: d(50, ['M | L', 'F | M L~', 'M F~ | W | L L L~']),
    // By helicopter, and in the tower
    general: d(120, ['L | F', 'W | L L~', 'F L~ | W N | L L L~']),
    dancer: d(40, ['W | L~', 'W L | M', 'W W~ | F L~ | M']),
    wheel: d(0, ['F | W~', 'F L | M', 'W F~ | L L L~'], 1, true),
    cuckoo: d(0, ['L | L', 'L~ L | W', 'W L~ | F | L L L L~']),
    // High fantasy
    king: d(90, ['L~ | W', 'W | L L~', 'N~ | W W | F L~', 'L W~ | F N | L L L~'], 1.25),
    frost: d(60, ['W | L~', 'W W~ | F', 'N~ | W L | F W~'], 1.2),
    nightcap: d(0, ['L~ | M', 'M L~ | W', 'M M~ | W L | F'], 1.2),
    rogal: d(60, ['M | N~', 'M L | N', 'N M~ | W | L L L~'], 1.2),
    stove: d(60, ['F | M', 'N~ | F L', 'F N~ | M M | W F~'], 1.2),
    archimoth: d(40, ['M | F', 'W L~ | M', 'N~ | M W', 'F L L~ | W W~ | M N'], 1.3),
});
