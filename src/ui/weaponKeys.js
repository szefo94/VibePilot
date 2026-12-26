/**
 * What to press for each weapon, in the weapons' panel (#ammo-hud): the key bound to it, or the button of the gamepad in
 * use. Under the weapons, for a keyboard, the key that lists all the others (ui/firstFlightHint.js).
 * A phone has no such panel: its buttons carry the names and the rounds (ui/touch.js).
 */
import { onLanguage, tr } from '../core/i18n.js';
import { onSettingChange } from '../core/settings.js';
import { controls, onControlsChange } from '../controls/controls.js';
import { inputMode, onInputModeChange, promptStyleNow } from '../controls/inputMode.js';
import { keyLabel, onLayoutMap } from '../controls/layoutLabel.js';
import { GUN_BUTTON, PAD_BUTTONS } from '../controls/padLayouts.js';
import { glyph } from '../controls/prompts.js';

const ACTION = Object.freeze({ gun: 'fire', bomb: 'bomb', missile: 'missile', flare: 'flares', napalm: 'napalm' });
const make = (tag, parent) => parent.appendChild(document.createElement(tag));
const rows = Object.keys(ACTION).map(weapon => {
    const key = document.createElement('kbd');
    document.getElementById(`${weapon}-bar`).closest('.ammo-row').prepend(key);
    return { weapon, key };
});
const more = make('div', document.getElementById('ammo-hud')), moreKey = make('kbd', more), moreText = make('span', more);
more.className = 'ammo-more';

const bound = action => { const code = controls().keys[action]?.[0]; return code ? keyLabel(code) : '—'; };
/** The button of the pad in use: a single Joy-Con flies its own layout, any other the one chosen for its family. */
function padButton(weapon) {
    const { family, single } = inputMode(), pads = controls().pad;
    const chosen = family !== null && Object.hasOwn(pads, family) ? pads[family].layout : 'arcade', layout = single ? 'joycon' : Object.hasOwn(PAD_BUTTONS, chosen) ? chosen : 'arcade';
    const button = weapon === 'gun' ? GUN_BUTTON[layout] : PAD_BUTTONS[layout][ACTION[weapon]]?.[0];
    return glyph(promptStyleNow(), button) || '—';
}
function write() {
    const pad = inputMode().kind === 'pad';
    for (const { weapon, key } of rows) key.textContent = pad ? padButton(weapon) : bound(ACTION[weapon]);
    more.hidden = pad; moreKey.textContent = bound('keyList'); moreText.textContent = tr('all keys');
}
onLanguage(write); onControlsChange(write); onLayoutMap(write); onInputModeChange(write);
onSettingChange(key => { if (key === 'promptStyle') write(); });
write();
