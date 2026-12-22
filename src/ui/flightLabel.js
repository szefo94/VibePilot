/** In a trial package (config.js FLIGHT_TRIAL): a label that says which flight model is flying. Key Y, or a tap on it, switches. */
import { onSettingChange } from '../core/settings.js';
import { TRIAL, arcade, toggleArcade } from '../player/flightMode.js';

if (TRIAL) {
    const el = document.createElement('div');
    el.id = 'flight-label';
    const draw = () => { el.innerHTML = `<b>${arcade() ? 'ARCADE' : 'CLASSIC'}</b> flight<span>Y: ${arcade() ? 'classic' : 'arcade'}</span>`; el.classList.toggle('arcade', arcade()); };
    draw();
    onSettingChange(key => { if (key === 'flightModel') draw(); });
    el.addEventListener('pointerdown', e => { e.stopPropagation(); toggleArcade(); }); // (touch pages only: style.css)
    document.body.appendChild(el);
}
