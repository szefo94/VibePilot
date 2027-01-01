/**
 * The two ways to fight a boss (settings.bossMode, chosen in the start menu beside the mission):
 *   normal   to be got through: his pace leaves time to see an attack and to answer it (sim/bossPace.js)
 *   hard     a duel: announced blows to be dodged, a guard to be broken by changing weapons, openings to be used (sim/duel.js, combat/duel.js)
 *
 *   hardMode()          is hardmode on? Not online, not for a child (game/kids.js), and not with the co-pilot, who does not dodge
 *   held()              'kids' | 'copilot': what keeps it off although it was chosen, or null
 *   canBeHard(id)       has this Toybox place a boss with a duel? The machine missions, the plush clinic, the chestnut fort and the games against a bot have none: nobody shoots there
 *   flight              { hard }: how the Toybox place on this page was drawn and is flown; null before that (toybox/index.js)
 *
 * Part of the start menu: nothing here loads three.js.
 */
import { savedSetting, settings } from '../core/settings.js';
import { ONLINE } from '../player/online.js';

const MACHINES = Object.freeze(['pastry', 'field', 'wheat', 'roztocze', 'railway', 'snow', 'pond', 'camp', 'scrap', 'birthday', 'yard', 'blocks', 'fossil', 'clinic', 'hillfort', 'billiards', 'snooker', 'hockey']);
export const canBeHard = id => !MACHINES.includes(id);
export const held = () => (settings.kids ? 'kids' : savedSetting('copilot') !== 'off' ? 'copilot' : null);
export const hardMode = () => settings.bossMode === 'hard' && !ONLINE && !held();
export const flight = { hard: null };
