/**
 * The co-pilot ("Drugi pilot"): easy steering for children and for people who rarely play. One key is enough. Single-player only.
 *
 *   copilot()        the mode in force: 'normal' (calm: it hangs still before a target and stops time to let the pilot think),
 *                    'arcade' (quick: it circles its target and time only slows down for a moment), or null
 *   helps()          how much it does (settings.copilotHelp):
 *                      'all'    it steers, minds the speed and picks the weapon
 *                      'steer'  the pilot steers; it snaps the aim to what is close to it, minds the speed and picks the weapon
 *                      'speed'  the pilot steers and minds the speed; it snaps the aim and picks the weapon
 *   nextCopilot()    off → normal → arcade → off, kept → the new one
 *   HELP             these three, from most to least: the steps a pilot grows up by
 *   gentle()         how quickly a boss that has to be got round turns after whoever drives round him: 1 without the co-pilot
 *   PACE[mode]       the numbers of the two moods. Speeds in units per 60 fps frame, times in frames
 *
 * brief.js what is to be done · route.js the way there · plan.js what to go for and which key to press · fly.js the plane ·
 * steer.js the vehicles · time.js the stops · ui/copilotHud.js the keys by the middle of the screen
 */
import { COPILOT_HELP, COPILOT_MODES, setSetting, settings } from '../../core/settings.js';
import { ONLINE } from '../online.js';

export const HELP = COPILOT_HELP;
export const PACE = Object.freeze({
    normal: Object.freeze({ cruise: 0.8, boost: 1.35, slide: 0.35, orbit: 0, stand: 150, turn: 0.75, stop: true, hurt: 0.35, gentle: 0.45 }),
    arcade: Object.freeze({ cruise: 1.2, boost: 1.7, slide: 0.75, orbit: 0.0055, stand: 135, turn: 1.15, stop: false, hurt: 0.6, gentle: 0.5 }),
});
export const copilot = () => (ONLINE || settings.copilot === 'off' ? null : settings.copilot);
export const helps = () => settings.copilotHelp;
export const gentle = () => (copilot() ? pace().gentle : 1);
export const pace = () => PACE[copilot() ?? 'normal'];
export function nextCopilot() { const all = ['off', ...COPILOT_MODES]; setSetting('copilot', all[(all.indexOf(settings.copilot) + 1) % all.length]); return settings.copilot; }
/** The next thing to take over from it, or 'off' when only the snapping is left. */
export const nextHelp = () => HELP[HELP.indexOf(settings.copilotHelp) + 1] ?? 'off';
