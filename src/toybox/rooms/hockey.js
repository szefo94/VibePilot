/**
 * Hockey on hovercraft, a Toybox place in files of its own (toybox/rooms.js): the rink behind the school, Pufek and Iskra against Mrozek and Szron. No boss, nobody
 * shoots, nothing breaks. The rules are sim/hockey.js, the bots' head sim/hockeyBot.js, the match hockeyPlay.js, the looks hockeyLook.js, the measures hockeyMap.js.
 */
import { buildRink } from './hockeyLook.js';
import { HOCKEY_MAP as map } from './hockeyMap.js';
import { furnish, match } from './hockeyPlay.js';

export default { map, build() { furnish(); return buildRink(); }, stages: { match } };
