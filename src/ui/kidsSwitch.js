/** The game for children (game/kids.js) in the start menu: its button, and the class on <body> that kids.css goes by. */
import { onLanguage, tr } from '../core/i18n.js';
import { onSettingChange, setSetting, settings } from '../core/settings.js';
import { kids } from '../game/kids.js';
import { ONLINE } from '../player/online.js';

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
