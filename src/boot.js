/**
 * The page's entry: the start menu, and nothing of the game.
 *
 * What is imported here is all that a page at its menu fetches: the menu, Settings, the Hangar's pilot page, the keys and the pad that
 * drive them. No three.js, no plane, no displays. src/main.js, which is the game, comes with Start (game/worldLoad.js loadGame).
 * A page that opens in the air (?autostart), a room (?mp) and the developer's bedroom have been chosen already: there the game comes at once.
 *
 * Nothing below may import a module that draws from the map's numbers or makes three.js objects: `npm run check` fails when three.js
 * gets into this graph (scripts/preload-list.mjs).
 */
import { localize, tr } from './core/i18n.js';
import { onHook, runHooks } from './game/hooks.js';
import { holdMenu, loadGame } from './game/worldLoad.js';
import './career/career.js'; // the pilot career (src/career)
import './audio/mixer.js'; // the first press on the page opens the sound
import './ui/mapPicker.js'; // the start menu's map chooser
import './ui/startFlow.js'; // the start menu's steps: map → mode → fly
import { placeOf } from './toybox/catalog.js';
import { runMenuPad } from './ui/menuInput.js';
import './ui/promptHints.js'; // hints and button names that follow the input in use
import './ui/touchScreen.js';
import './ui/kidsSwitch.js';
import './ui/offline.js'; // a copy of the game for playing without a network
import './playlog/store.js'; // Settings → Game: the recordings of flights that this browser keeps
import './ui/phoneGuard.js'; // phone hardening: rotate prompt, back guard, edge guard, low-power notice

const params = new URLSearchParams(location.search);
function ready() {
    performance.mark('vibepilot-menu');
    runHooks('menuReady');
    window.__vpUp?.(); // core/startGuard.js: the page is up
    import('./audio/band.js').catch(() => {}); // the menu's music, which nobody has to wait for
}
/** A Toybox place that opens in the air: its name on a dark page until the place itself is drawn (main.js). */
function placeCover() {
    const { icon, name } = placeOf(params.get('toybox')), cover = Object.assign(document.createElement('div'), { id: 'place-cover' });
    cover.setAttribute('role', 'status');
    cover.append(...[['cover-icon', icon], ['cover-name', tr(name)], ['cover-note', tr('Loading…')]].map(([className, textContent]) => Object.assign(document.createElement('div'), { className, textContent })));
    document.body.append(cover);
    onHook('worldDrawn', () => cover.remove());
}
localize(document.body); // index.html and what the modules above built are in English until now (core/i18n.js)
if (window.__vpGameNow) { // (index.html)
    onHook('gameReady', ready);
    if (params.has('toybox') && !params.has('mp') && !params.has('bedroom')) placeCover(); // (main.js picks in this order)
    loadGame(); // the one the page has asked for already (a failure is startGuard.js's: it hears of a promise nobody caught)
} else {
    holdMenu();
    runMenuPad();
    const { skin } = placeOf(params.get('toybox'));
    if (skin) import('./toybox/skins/index.js').then(({ wear }) => wear(skin), () => {}); // the menu of a place with a look of its own
    requestAnimationFrame(() => requestAnimationFrame(ready));
}
