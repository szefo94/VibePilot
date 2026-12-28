/** The islands' score to beat, beside the score: the best on this map in the mode that is flown (game/islandBests.js). Empty before the first. */
import { onLanguage, tr } from '../core/i18n.js';
import { onSettingChange, settings } from '../core/settings.js';
import { onHook } from '../game/hooks.js';
import { islandBest } from '../game/islandBests.js';
import { RULES } from '../game/rules.js';

const el = document.getElementById('score-best');
export function showScoreBest() {
    const best = RULES.mission ? islandBest(window.__vpSeed, settings.freakyMode ? 'plot' : 'conquest') : 0; // (no mission: a room, or the bedroom)
    el.textContent = best ? ` ${tr`/ best ${best}`}` : '';
}
onHook('worldReady', showScoreBest);
onSettingChange(key => { if (key === 'freakyMode') showScoreBest(); });
onLanguage(showScoreBest);
