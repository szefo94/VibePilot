/**
 * Playing without a network: starts the service worker that keeps a copy of the game (sw.js, where the rules are) and says how
 * far it is, in the start menu and in Settings → Game.
 *
 * Not on this computer's own server (npm run serve): there the files change under one's hands, and no network is needed anyway.
 * ?offline turns it on there too (tests). Nor on a multiplayer page: the download would run beside a match.
 */
import { onLanguage, tr } from '../core/i18n.js';
import { onHook } from '../game/hooks.js';

const params = new URLSearchParams(location.search);
const LOCAL = /^(localhost|127\.|\[::1\])/.test(location.hostname);
const WANTED = 'serviceWorker' in navigator && !params.has('mp') && (!LOCAL || params.has('offline'));
const START_MS = 3000;        // the menu first, then the download
const ASK_AGAIN_MS = 20000;   // a browser may stop a worker that works for long: asked again, it goes on where it was
const RETRIES = 5;

let now = null, news = 0, failed = 0; // the worker's last word · when it came · failures in a row
const places = document.querySelectorAll('[data-offline]');
function text() {
    if (now?.state === 'saving') return tr`Saving the game for offline play: ${now.percent}%`;
    if (now?.state === 'ready') return tr(now.network ? 'Ready to play offline' : 'No network: you are playing the saved copy');
    return tr('Not saved for offline play yet');
}
function show() {
    for (const el of places) {
        el.hidden = !now || (now.state === 'failed' && el.dataset.offline === 'menu');
        el.dataset.state = now?.state ?? '';
        el.textContent = text();
    }
}
onLanguage(show);

async function start() {
    let registration;
    try {
        registration = await navigator.serviceWorker.register(new URL('../../sw.js', import.meta.url), { updateViaCache: 'none' });
    } catch { return; } // a server that does not offer it, or a browser that refuses: the game is as it was
    if (!/firefox/i.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {}); // "do not clear this first" (Firefox would ask the player)
    await navigator.serviceWorker.ready;
    const ask = () => { news = Date.now(); registration.active?.postMessage('save'); };
    navigator.serviceWorker.addEventListener('message', e => {
        if (!e.data?.offline) return;
        now = e.data.offline; news = Date.now(); show();
        if (now.state === 'saving') return;
        if (!now.again || ++failed > RETRIES) clearInterval(watch);
    });
    const watch = setInterval(() => { if (Date.now() - news >= ASK_AGAIN_MS) ask(); }, 5000);
    window.addEventListener('online', ask);
    ask();
}
if (WANTED) onHook('menuReady', () => setTimeout(start, START_MS));
