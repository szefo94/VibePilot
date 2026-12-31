/** Pressed snooker, a Toybox place in files of its own (toybox/rooms.js): fifteen reds and the colours, against Kostek. See billiards.js, its sister. */
import { buildSnooker } from './cueLook.js';
import { frame, furnish } from './cuePlay.js';
import { SNOOKER_MAP as map } from './snookerMap.js';

export default { map, build() { furnish('snooker'); return buildSnooker(); }, stages: { frame } };
