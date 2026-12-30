/**
 * How each giant boss of the islands strikes in hardmode, phase by phase (the letters: toybox/duels.js, sim/duel.js). What is drawn and
 * counted is in combat/duel.js; entities/bosses.js holds him to it. His own attacks go on between his combos, in their fixed order.
 */
import { createDuel } from '../combat/duel.js';
import { damagePlayer } from '../combat/collision.js';
import { MAP_BOUNDARY, ceilingLevel, groundLevel, waterLevel } from '../config.js';
import { hardMode } from '../game/hardmode.js';
import { settings } from '../core/settings.js';
import { velocity } from '../player/vehicle.js';
import { state } from '../state.js';
import { heightAt } from '../world/terrain.js';
import { groundUnitWorldPos } from '../combat/damage.js';
import { groundUnits } from './registry.js';

export const GIANTS = Object.freeze({
    kaiju: ['L | W', 'L L~ | W', 'W W~ | L L~ | M'], kraken: ['M | W', 'M L~ | N', 'M M~ | W L | N~'],
    golem: ['M | N~', 'M L~ | W', 'N~ | M M | L L L~'], robot: ['L | F', 'F L~ | M', 'L L~ L | F M | W~'],
    alien: ['F | M', 'F L~ | N', 'M F | L L~ | N~'], zombot: ['F | L~', 'F F~ | M', 'L L~ | F W | M L~'],
    dragon: ['L | M', 'M L~ | N', 'L L~ | M W~ | F'], serpent: ['W | L', 'W L~ | M', 'W W~ | L L~ | M N'],
    phoenix: ['N~ | F', 'F L~ | N', 'N M~ | F F~ | L L L~'], hydra: ['F | L', 'F L~ | W', 'F F~ | M L | W N~'],
});
/**
 * What each does with the island it stands on (combat/feats.js; the fields: toybox/duelPlaces.js). `near`: [what, how many]: 'sea', 'land', 'hill'
 * or 'building', the nearest there are. `y` is measured from the sea.
 */
const f = Object.freeze, FIRE = 0xff7a2a, WATER = 0x5ac8ff, VOLT = 0x9ad8ff, GREEN = 0x8ae05a, STONE = 0xc8b090;
export const ISLAND_FEATS = f({
    kaiju: [f({ kind: 'jets', say: 'Every step sends up a geyser: keep away from them', near: ['sea', 8], color: WATER }), f({ kind: 'sweep', say: 'It breathes in a circle: over the beam or under it', color: GREEN })],
    kraken: [f({ kind: 'floor', say: 'A tidal wave is coming: climb', y: 85, color: WATER }), f({ kind: 'pull', say: 'A whirlpool opens under it: fly away', color: WATER })],
    golem: [f({ kind: 'jets', say: 'Rock bursts out of the hills: keep away from them', near: ['hill', 8], color: STONE }), f({ kind: 'helpers', say: 'Boulders break loose and roll back on to it: shoot them', near: ['hill', 4], name: 'Boulder', color: STONE })],
    robot: [f({ kind: 'feed', say: 'It draws power from the bases: shoot the plugs over the buildings', near: ['building', 3], name: 'Plug', color: VOLT }), f({ kind: 'sweep', say: 'Its searchlight turns: over the beam or under it', color: VOLT })],
    alien: [f({ kind: 'pull', say: 'Its tractor beam has caught you: fly away', color: GREEN }), f({ kind: 'feed', say: 'It sucks the bases dry: shoot the plugs over the buildings', near: ['building', 3], name: 'Plug', color: GREEN })],
    zombot: [f({ kind: 'helpers', say: 'Scrap crawls out of the buildings to patch it up: shoot it', near: ['building', 4], name: 'Scrap', color: 0x9aa84a }), f({ kind: 'jets', say: 'Burning oil shoots up round it: keep away', near: ['land', 8], color: FIRE })],
    dragon: [f({ kind: 'pull', say: 'It draws in air for its fire: fly away', color: FIRE }), f({ kind: 'floor', say: 'The island is burning: climb above the smoke', y: 90, color: FIRE })],
    serpent: [f({ kind: 'pull', say: 'The sea turns round it: fly away', color: WATER }), f({ kind: 'floor', say: 'It throws up the whole sea: climb', y: 90, color: WATER })],
    phoenix: [f({ kind: 'floor', say: 'The sky is on fire: dive below the glow', y: 100, down: true, color: FIRE }), f({ kind: 'jets', say: 'Pillars of fire rise round it: keep away', near: ['hill', 8], color: FIRE })],
    hydra: [f({ kind: 'jets', say: 'Venom bursts out of the ground: keep away', near: ['land', 8], color: GREEN }), f({ kind: 'helpers', say: 'Its young hatch among the buildings: shoot them before they reach it', near: ['building', 4], name: 'Hatchling', color: GREEN })],
});
/** How many times his usual strength each has in hardmode (tests/boss-balance.mjs --hard); what his feats do to a plane is less than in a room, for here a crash is the end. */
export const TOUGH_GIANTS = f({ kaiju: 4, kraken: 2, golem: 1.6, robot: 2.2, alien: 2.2, zombot: 2.2, dragon: 2, serpent: 1.3, phoenix: 2.2, hydra: 2.4 });
const HARM = 0.6;
const SIZE = 2, RANGE = 900, BOX = f({ min: [-MAP_BOUNDARY, groundLevel, -MAP_BOUNDARY], max: [MAP_BOUNDARY, ceilingLevel, MAP_BOUNDARY] });
const surface = (x, z) => Math.max(heightAt(x, z), waterLevel), above = (x, z, up) => new THREE.Vector3(x, Math.min(ceilingLevel - 14, surface(x, z) + up), z);
/** Places of a kind round the boss, spread out. */
function placesNear([what, n], at) {
    const all = [], other = [];
    if (what === 'building') {
        for (const u of groundUnits) if (u.userData.hp > 0) all.push(above(...(p => [p.x, p.z])(groundUnitWorldPos(u)), 34));
        all.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
    } else {
        const wet = what === 'sea';
        for (let i = 6; i < 260; i++) { const w = i * 2.4, r = 44 * Math.sqrt(i) + 40, x = at.x + Math.sin(w) * r, z = at.z + Math.cos(w) * r; (heightAt(x, z) < waterLevel === wet ? all : other).push(above(x, z, 2)); }
        if (what === 'hill') all.sort((a, b) => b.y - a.y);
        all.push(...other); // (it may be far from the shore)
    }
    const out = []; for (const p of all) if (out.length < n && out.every(q => q.distanceTo(p) > 90)) out.push(p);
    return out;
}
/** Is b behind a hill, seen from a? */
function hill(a, b) { for (let i = 1; i < 30; i++) { const k = i / 30; if (surface(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k) > a.y + (b.y - a.y) * k) return true; } return false; }

/** `boss`: { unit, mouth(out), phase(), idle(): between his own attacks }. null: the fight is a normal one. */
export function giantDuel(kind, { mouth, phase, idle }) {
    if (!hardMode() || !settings.freakyMode || !GIANTS[kind]) return null;
    const resolve = spec => ({ ...spec, at: spec.near ? placesNear(spec.near, mouth(new THREE.Vector3())) : [], y: spec.y === undefined ? undefined : waterLevel + spec.y });
    return createDuel({ script: GIANTS[kind], size: SIZE, range: RANGE, at: mouth, phase, velocity, ready: idle, clear: () => true, flat: () => false, hurt: damagePlayer,
        tough: TOUGH_GIANTS[kind], harm: HARM, feats: ISLAND_FEATS[kind], resolve, shelter: hill, box: () => BOX, free: (p, r) => p.y - r > surface(p.x, p.z) && p.y < ceilingLevel - 3 && Math.abs(p.x) < MAP_BOUNDARY * 0.95 && Math.abs(p.z) < MAP_BOUNDARY * 0.95,
        alive: () => !state.isGameOver && !state._playerDown });
}
