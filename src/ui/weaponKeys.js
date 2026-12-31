/**
 * What to press for each weapon and the nitro, in the weapons' panel (#ammo-hud): the key bound to it, or the button of the gamepad in
 * use. Under the weapons, for a keyboard, the key that lists all the others (ui/firstFlightHint.js).
 * A phone has no such panel: its buttons carry the names and the rounds (ui/touch.js).
 */
import { onLanguage, tr } from '../core/i18n.js';
import { onSettingChange } from '../core/settings.js';
import { onControlsChange } from '../controls/controls.js';
import { inputMode, onInputModeChange } from '../controls/inputMode.js';
import { boundKey, padButton } from '../controls/keyNames.js';
import { onLayoutMap } from '../controls/layoutLabel.js';

const ACTION = Object.freeze({ gun: 'fire', bomb: 'bomb', missile: 'missile', flare: 'flares', napalm: 'napalm', nitro: 'nitro' });
const make = (tag, parent) => parent.appendChild(document.createElement(tag));
const rows = Object.keys(ACTION).map(weapon => {
    const key = document.createElement('kbd');
    document.getElementById(`${weapon}-bar`).closest('.ammo-row').prepend(key);
    return { weapon, key };
});
const more = make('div', document.getElementById('ammo-hud')), moreKey = make('kbd', more), moreText = make('span', more);
more.className = 'ammo-more';

function write() {
    const pad = inputMode().kind === 'pad';
    for (const { weapon, key } of rows) key.textContent = pad ? padButton(ACTION[weapon]) : boundKey(ACTION[weapon]);
    more.hidden = pad; moreKey.textContent = boundKey('keyList'); moreText.textContent = tr('all keys');
}
onLanguage(write); onControlsChange(write); onLayoutMap(write); onInputModeChange(write);
onSettingChange(key => { if (key === 'promptStyle') write(); });
write();
