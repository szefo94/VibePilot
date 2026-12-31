/**
 * Instructions that say which button to press. A text names what the button does, never the button:
 *   'Press [bomb] to let the gondola go'
 * and where it is shown, withKeys(text) puts the name in, as the input in use has it now: the bound key ("[E]"), the
 * button of the gamepad, or on a phone the word written on the button itself (DROP). Only these four are names:
 */
import { tr } from '../core/i18n.js';
import { craft } from '../player/craft.js';
import { hasNitro } from '../player/nitro.js';
import { vehicle } from '../player/vehicle.js';
import { controls } from './controls.js';
import { inputMode, promptStyleNow } from './inputMode.js';
import { keyLabel } from './layoutLabel.js';
import { padButtons } from './padLayouts.js';
import { glyph } from './prompts.js';

const NAMED = /\[(fire|missile|bomb|flares)\]/g;
const JET_LABELS = { shoot: 'GUN', missile: 'MSL', flare: 'FLR', bomb: 'BOMB', napalm: 'NAP', boost: 'BOOST', brake: 'BRAKE', nitro: 'NITRO' };
/** The jet's buttons on a phone, under a craft's own names (player/craft.js `names`, `cry`). */
export const craftLabels = c => { const { gun, missile, bomb, flare } = c?.names ?? {}, own = { shoot: gun, missile, bomb, flare: c?.cry?.name ?? flare, ...(hasNitro() ? {} : { nitro: null }) }; return { ...JET_LABELS, ...Object.fromEntries(Object.entries(own).filter(([, name]) => name !== undefined)) }; };
const BUTTON = { fire: 'shoot', missile: 'missile', bomb: 'bomb', flares: 'flare' }; // action → the button of the touch overlay

/** The button of the pad in use: a single Joy-Con flies its own layout, any other the one chosen for its family. */
export function padButton(action) {
    const { family, single } = inputMode(), pads = controls().pad;
    const tune = family !== null && Object.hasOwn(pads, family) ? pads[family] : null;
    return glyph(promptStyleNow(), padButtons(single ? 'joycon' : tune?.layout, tune)[action]?.[0]) || '—';
}
export const boundKey = action => { const code = controls().keys[action]?.[0]; return code ? keyLabel(code) : '—'; };

function nameOf(action) {
    const { kind } = inputMode(), v = vehicle();
    if (kind === 'touch') return tr((v ? v.labels : craftLabels(craft.now))?.[BUTTON[action]] ?? JET_LABELS[BUTTON[action]]);
    return `[${kind === 'pad' ? padButton(action) : boundKey(action)}]`;
}
/** @param {string} text as tr() gave it @returns {string} the same with the names of the buttons */
export const withKeys = text => (text?.includes('[') ? text.replace(NAMED, (_, action) => nameOf(action)) : text);
