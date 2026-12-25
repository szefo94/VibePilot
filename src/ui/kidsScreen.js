/**
 * The look of the game for children (game/kids.js): a class on <body> for kids.css, the button of the start menu, and the picture of what
 * is to be looked for (ui/goalModel.js): on the card while time stands still, beside the task in flight.
 */
import { onLanguage, tr } from '../core/i18n.js';
import { onSettingChange, setSetting, settings } from '../core/settings.js';
import { kids } from '../game/kids.js';
import { onHook } from '../game/hooks.js';
import { missionBrief } from '../player/copilot/brief.js';
import { stopped } from '../player/copilot/time.js';
import { ONLINE } from '../player/online.js';
import { state } from '../state.js';
import { goalModel } from './goalModel.js';

document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./kids.css', import.meta.url).href }));

const buttons = document.querySelectorAll('[data-action="kids"]');
function sync() {
    document.body.classList.toggle('kids', kids());
    for (const b of buttons) { b.textContent = tr(settings.kids ? 'For kids: on' : 'For kids: off'); b.setAttribute('aria-pressed', String(settings.kids)); b.hidden = ONLINE; }
}
for (const b of buttons) b.addEventListener('click', () => setSetting('kids', !settings.kids));
onSettingChange(key => { if (key === 'kids') sync(); });
onLanguage(sync);
sync();

const canvas = Object.assign(document.createElement('canvas'), { className: 'goal-model', width: 320, height: 320, hidden: true }), model = goalModel(canvas), EVERY = 4; // in flight every fourth frame will do
canvas.setAttribute('aria-hidden', 'true');
let frame = 0, waited = 0;
onHook('draw', s => { // (before the world is drawn: the picture is made in a corner of the same canvas)
    waited += s;
    if (!kids() || state.awaitingStart || state.isPaused || state.isGameOver) { canvas.hidden = true; return; }
    const card = !!stopped(), home = document.querySelector(card ? '#copilot-hud .cp-card' : '#toybox-hud');
    if (!card && ++frame % EVERY) return;
    if (home && canvas.parentElement !== home) home.prepend(canvas);
    canvas.hidden = !home || !model.draw(state._playerDown ? null : missionBrief(), waited, card); waited = 0;
});
