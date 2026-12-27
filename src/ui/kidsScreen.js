/**
 * The game for children (game/kids.js) in flight: the picture of what is to be looked for (ui/goalModel.js), on the card while time stands
 * still, beside the task otherwise. The class on <body> and the start menu's button: ui/kidsSwitch.js.
 */
import { kids } from '../game/kids.js';
import { onHook } from '../game/hooks.js';
import { missionBrief } from '../player/copilot/brief.js';
import { stopped } from '../player/copilot/time.js';
import { state } from '../state.js';
import { goalModel } from './goalModel.js';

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
