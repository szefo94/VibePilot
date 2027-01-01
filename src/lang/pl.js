/**
 * The Polish dictionary: English text → Polish (core/i18n.js tr). Split by where the texts are shown; one table here.
 * A text missing from it shows in English; tests/i18n.mjs lists the missing ones.
 */
import { BARN } from './plBarn.js';
import { DESERT } from './plDesert.js';
import { BRIEF } from './plBriefs.js';
import { CHRISTMAS } from './plChristmas.js';
import { FIELD } from './plField.js';
import { WHEAT } from './plWheat.js';
import { ROZTOCZE } from './plRoztocze.js';
import { FEEDBACK } from './plFeedback.js';
import { PLAYLOG } from './plPlaylog.js';
import { COPILOT } from './plCopilot.js';
import { FLIGHT } from './plFlight.js';
import { GAME } from './plGame.js';
import { KEYS } from './plKeys.js';
import { MENUS } from './plMenus.js';
import { NAMES } from './plNames.js';
import { STORY } from './plStory.js';
import { TOYBOX } from './plToybox.js';
import { TOYBOX_POOL } from './plToyboxPool.js';
import { SPACE } from './plToyboxSpace.js';
import { BELFRY } from './plBelfry.js';
import { CAFE } from './plCafe.js';
import { AQUARIUM } from './plAquarium.js';
import { FAIR } from './plFair.js';
import { RAID } from './plRaid.js';
import { RAILWAY } from './plRailway.js';
import { SNOW } from './plSnow.js';
import { CAMP } from './plCamp.js';
import { CLINIC } from './plClinic.js';
import { HILLFORT } from './plHillfort.js';
import { CUE } from './plCue.js';
import { HOCKEY } from './plHockey.js';
import { BIRTHDAY } from './plBirthday.js';
import { SCRAP } from './plScrap.js';
import { YARD } from './plYard.js';
import { PASTRY } from './plPastry.js';
import { POND } from './plPond.js';
import { BLOCKS } from './plBlocks.js';
import { FOSSIL } from './plFossil.js';
import { RUG } from './plRug.js';
import { SANDBOX } from './plSandbox.js';
import { TOYSHOP } from './plToyshop.js';
import { TALE } from './plTale.js';
import { STREAM } from './plStream.js';
import { WATER } from './plWater.js';
import { WHITEBELL } from './plWhitebell.js';
import { GARAGE } from './plGarage.js';
import { HARDMODE } from './plHardmode.js';

export const PL = Object.freeze({ ...NAMES, ...STORY, ...TOYBOX, ...SPACE, ...TOYBOX_POOL, ...WATER, ...STREAM, ...CHRISTMAS, ...BELFRY, ...CAFE, ...FAIR, ...RUG, ...BARN, ...DESERT, ...FIELD, ...WHEAT, ...ROZTOCZE, ...RAILWAY, ...SNOW, ...FOSSIL, ...CAMP, ...CLINIC, ...HILLFORT, ...CUE, ...HOCKEY, ...SCRAP, ...YARD, ...PASTRY, ...POND, ...BLOCKS, ...BIRTHDAY, ...SANDBOX, ...TOYSHOP, ...AQUARIUM, ...WHITEBELL, ...RAID, ...TALE, ...GAME, ...MENUS, ...BRIEF, ...GARAGE, ...FLIGHT, ...COPILOT, ...FEEDBACK, ...PLAYLOG, ...KEYS, ...HARDMODE });
