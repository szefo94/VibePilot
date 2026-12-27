/**
 * Who plays the music: the start menu's song at once, and what the game asks for once it is there (audio/director.js setScene).
 * And the sound of the menus themselves: every button is heard, whatever made it (mouse, touch, keys, gamepad).
 */
import { playUi } from '../audio.js';
import { state } from '../state.js';
import { audible, ctx, music, onAudio } from './mixer.js';
import { createPlayer } from './player.js';
import { setTuning } from './tuning.js';

const AHEAD = 0.35; // seconds of music handed over in advance: a slow frame is not heard

export let player = null, tone = null;
let scene = () => ({ song: 'islands', section: 'menu', level: 1 });
/** fn() → { song, section, level }: what should be playing now (player.js want). */
export function setScene(fn) { scene = fn; }

/** Hands over the next notes; a timer runs it, so the music does not depend on the frame rate. */
function conduct() {
    if (!audible('music')) return;
    player.want(scene());
    player.run(ctx.currentTime + AHEAD);
    setTuning(player.key());
}
onAudio(() => {
    tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 18000; tone.Q.value = 0.3; tone.connect(music);
    player = createPlayer(ctx, tone);
    setInterval(conduct, 60);
});

const CONTROL = 'button, summary, select, input[type="checkbox"], [role="tab"]';
const flying = () => !state.awaitingStart && !state.isPaused && !state.isGameOver;
document.addEventListener('click', e => { if (e.target.closest?.(CONTROL) && !e.target.closest('[data-hold], [data-activate]')) playUi('click'); });
document.addEventListener('focusin', e => { if (!flying() && e.target.matches?.(CONTROL)) playUi('move'); });
document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && !flying()) { const el = e.target.closest?.('button'); if (el && !el.contains(e.relatedTarget)) playUi('move'); } });
