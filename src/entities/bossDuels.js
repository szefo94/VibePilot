/**
 * How each giant boss of the islands strikes in hardmode, phase by phase (the letters: toybox/duels.js, sim/duel.js). What is drawn and
 * counted is in combat/duel.js; entities/bosses.js holds him to it. His own attacks go on between his combos, in their fixed order.
 */
import { createDuel } from '../combat/duel.js';
import { damagePlayer } from '../combat/collision.js';
import { hardMode } from '../game/hardmode.js';
import { settings } from '../core/settings.js';
import { velocity } from '../player/vehicle.js';
import { state } from '../state.js';

export const GIANTS = Object.freeze({
    kaiju: ['L | W', 'L L~ | W', 'W W~ | L L~ | M'], kraken: ['M | W', 'M L~ | N', 'M M~ | W L | N~'],
    golem: ['M | N~', 'M L~ | W', 'N~ | M M | L L L~'], robot: ['L | F', 'F L~ | M', 'L L~ L | F M | W~'],
    alien: ['F | M', 'F L~ | N', 'M F | L L~ | N~'], zombot: ['F | L~', 'F F~ | M', 'L L~ | F W | M L~'],
    dragon: ['L | M', 'M L~ | N', 'L L~ | M W~ | F'], serpent: ['W | L', 'W L~ | M', 'W W~ | L L~ | M N'],
    phoenix: ['N~ | F', 'F L~ | N', 'N M~ | F F~ | L L L~'], hydra: ['F | L', 'F L~ | W', 'F F~ | M L | W N~'],
});
const SIZE = 2, RANGE = 900;

/** `boss`: { unit, mouth(out), phase(), idle(): between his own attacks }. null: the fight is a normal one. */
export function giantDuel(kind, { mouth, phase, idle }) {
    if (!hardMode() || !settings.freakyMode || !GIANTS[kind]) return null;
    return createDuel({ script: GIANTS[kind], size: SIZE, range: RANGE, at: mouth, phase, velocity, ready: idle, clear: () => true, flat: () => false, hurt: damagePlayer,
        alive: () => !state.isGameOver && !state._playerDown });
}
