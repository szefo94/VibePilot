/**
 * The game for a child of about eight ("Dla dzieci", settings.kids). Single-player only, off by default; it goes with or without the
 * co-pilot. What it changes, and what for (sources: the audit linked from CHANGES.md):
 *   few words      lang/kids.js goes before the dictionary: what to do, in four to nine words. An average reader of eight gets through some
 *                  60 to 80 words a minute, a third of an adult
 *   no hurry       time stands still at every new task and boss phase until fire is pressed (player/copilot/time.js), the card is read out
 *                  where the browser has a voice (ui/readAloud.js), hints and story lines stay longer
 *   a picture      what is to be looked for turns on the card, and beside the task in flight (ui/goalModel.js)
 *   a slower game  everything runs at KID.tempo: reactions are slower at that age, and this eases every stage alike
 *   forgiving      half the damage, a wider reach for what is flown through, a second that counts for less against the stars
 *   less to see    ui/kidsScreen.js: larger letters, no numbers that need explaining, plain results
 *
 *   kids()   is it on?      roomy()   how much wider what is to be flown through reaches
 *   KID      the numbers: tempo; hurt, reach: factors; grace: the part of each second that does not count; least, held: frames a card stays
 *            at least, and until a key held down (one-key flight with the co-pilot) goes on; word, note: ms a word takes, a hint at most
 */
import { setPlainWords } from '../core/i18n.js';
import { onSettingChange, settings } from '../core/settings.js';
import { KIDS } from '../lang/kids.js';
import { ONLINE } from '../player/online.js';
import { readAtLeisure } from './questData.js';

export const KID = Object.freeze({ tempo: 0.85, hurt: 0.5, reach: 1.4, grace: 0.25, least: 50, held: 240, word: 800, note: 3500, story: 1.8 });
export const kids = () => settings.kids && !ONLINE;
export const roomy = () => (kids() ? KID.reach : 1);

const apply = () => { setPlainWords(kids() ? KIDS : null); readAtLeisure(kids() ? KID.story : 1); };
onSettingChange(key => { if (key === 'kids') apply(); });
apply();
