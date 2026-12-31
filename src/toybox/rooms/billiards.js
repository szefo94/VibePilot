/**
 * Pressed billiards, a Toybox place in files of its own (toybox/rooms.js): eight-ball with balls of pressed straw against Kostek, a ram of
 * straw, played with the farm's ram for a cue. No boss, nobody shoots. The game is cuePlay.js, the looks cueLook.js, the rules sim/cueRules.js.
 */
import { BILLIARDS_MAP as map } from './billiardsMap.js';
import { buildBilliards } from './cueLook.js';
import { frame, furnish } from './cuePlay.js';

export default { map, build() { furnish('pool'); return buildBilliards(); }, stages: { frame } };
