/**
 * The high fantasy maps' own menus and flight display, over the same page and the same controls: carved frames, leaves, stone
 * buttons, the weapons as pictures. A place asks for one with `skin: '<name>'` beside its `craft` (toybox/rooms/*.js); only then does
 * toybox/index.js load this file. Everything a skin changes hangs on body.skin (skins.css), so no other map can be touched by it.
 *
 *   wear(name)   put a look on, for as long as the page lives
 *   LOOKS        ashen   iron, thorns and withered leaves: the wicked, at Whitebell
 *                grove   living branches and moonstones: the defenders of the World Tree
 *                as art.js draws them, and here also `radar` (r,g,b of its lines), `mount` (whose health the bar shows) and `icons` by weapon
 */
import { onLanguage, tr } from '../../core/i18n.js';
import { TARGET_FPS } from '../../config.js';
import { controls, onControlsChange } from '../../controls/controls.js';
import { keyLabel, onLayoutMap } from '../../controls/layoutLabel.js';
import { onHook } from '../../game/hooks.js';
import { state } from '../../state.js';
import { setRadarInk } from '../../ui/minimap.js';
import { draw, icon } from './art.js';

export const LOOKS = Object.freeze({
    ashen: {
        strands: 2, bark: [18, 9], tones: [7, 34], thorns: 9, iron: true, torn: true, tip: 'rgba(255, 120, 40, 0.55)', leaves: [[14, 62, 26], [8, 58, 20], [26, 60, 30], [2, 40, 15]], gem: [18, 100, 58],
        panel: '#1c1412', plate: ['#40302b', '#1d1412'], lit: ['#8a3a18', '#3f150a'], glow: '#ff7a30',
        radar: '255,150,80', mount: 'Wyvern', icons: { gun: 'acid', bomb: 'boulder', missile: 'spear', flare: 'shriek' },
    },
    grove: {
        strands: 3, bark: [262, 16], tones: [14, 46], thorns: 0, iron: false, torn: false, tip: null, leaves: [[158, 48, 30], [172, 50, 34], [140, 42, 34], [196, 44, 40]], gem: [190, 90, 72],
        panel: '#141a30', plate: ['#2c3158', '#141830'], lit: ['#2f6f78', '#143a4c'], glow: '#8fe8ff',
        radar: '120,230,240', mount: 'Gryphon', icons: { gun: 'bolt', bomb: 'barrel', missile: 'hammer', flare: 'cry' },
    },
});
const KEYS = { gun: 'fire', bomb: 'bomb', missile: 'missile', flare: 'flares' }; // the weapon's action in the player's bindings
const root = document.documentElement;
const make = (tag, className, parent) => { const el = document.createElement(tag); el.className = className; parent.append(el); return el; };

/** Hand a drawn picture to the style sheet as var(--sk-<name>). */
function show(name, canvas) {
    return new Promise(done => { canvas.toBlob(blob => { if (blob) root.style.setProperty(`--sk-${name}`, `url("${URL.createObjectURL(blob)}")`); done(); }); });
}
/** What a menu holds, below its `title` if that stays outside, goes into one framed panel. */
function panelled(menu, title = null) {
    if (!menu || menu.querySelector(':scope > .sk-panel')) return;
    const held = document.activeElement, panel = document.createElement('div');
    panel.className = 'sk-panel';
    panel.append(...[...menu.childNodes].filter(n => n !== title));
    menu.append(panel);
    if (held && panel.contains(held)) held.focus({ preventScroll: true }); // moving it took the focus away
}

/** The weapons' rows (ui/hud.js) as tiles: key, picture, rounds; an empty one uncovers like a clock while it is reloaded. */
function tiles(look) {
    const deck = document.getElementById('ammo-hud'), hp = document.createElement('div'), list = [];
    hp.className = 'sk-hp'; hp.innerHTML = '<b><span></span><span></span></b><i><u></u></i>'; deck.prepend(hp);
    const [mount, left] = hp.querySelectorAll('span'), bar = hp.querySelector('u');
    for (const weapon of Object.keys(KEYS)) {
        const row = document.getElementById(`${weapon}-bar`).closest('.ammo-row');
        row.dataset.weapon = weapon;
        list.push({ weapon, row, key: make('kbd', '', row), rounds: make('em', '', row), shown: '', longest: 0 });
    }
    const words = () => { mount.textContent = tr(look.mount); for (const t of list) { const code = controls().keys[KEYS[t.weapon]]?.[0]; t.key.textContent = code ? keyLabel(code) : ''; } };
    onLanguage(words); onControlsChange(words); onLayoutMap(words); words();
    let health = '';
    onHook('frame', () => {
        const now = `${Math.max(0, Math.round(state.planeHP))}|${state.maxHP}`;
        if (now !== health) {
            const part = Math.max(0, Math.min(1, state.planeHP / state.maxHP));
            health = now; left.textContent = now.split('|')[0]; bar.style.transform = `scaleX(${part.toFixed(3)})`; hp.classList.toggle('low', part < 0.3);
        }
        for (const t of list) {
            const rounds = state[`${t.weapon}Ammo`], timer = state[`${t.weapon}ReloadTimer`], empty = rounds <= 0;
            t.longest = empty ? Math.max(t.longest, timer) : 0;
            const ready = empty ? (t.longest > 0 ? Math.round((1 - timer / t.longest) * 60) / 60 : 0) : 1, text = empty ? (timer > 0 ? String(Math.ceil(timer / TARGET_FPS)) : '') : String(rounds), shown = `${text}|${ready}`;
            if (shown === t.shown) continue; // the page is touched only when something changed
            t.shown = shown; t.rounds.textContent = text; t.row.style.setProperty('--ready', String(ready)); t.row.classList.toggle('empty', empty);
        }
    });
}

export function wear(name) {
    const look = LOOKS[name];
    if (!look || document.body.classList.contains('skin')) return;
    for (const href of [new URL('./skins.css', import.meta.url).href, 'https://fonts.googleapis.com/css2?family=Alegreya:wght@500;700&family=Almendra:wght@700&display=swap']) {
        const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = href; document.head.append(css);
    }
    document.body.classList.add('skin', `skin-${name}`);
    setRadarInk(look.radar);
    for (const menu of document.querySelectorAll('.menu-screen')) panelled(menu, document.getElementById('start-title'));
    // The results, the hangar and the feedback window are made when they are asked for
    new MutationObserver(changes => { for (const c of changes) for (const n of c.addedNodes) if (n.classList?.contains('menu-screen')) panelled(n); }).observe(document.body, { childList: true });
    tiles(look);
    // The boss's bar hangs on the mission strip, however many lines that has, and on a phone the talking heads come below both
    for (const [part, id] of [['strip', 'toybox-hud'], ['boss', 'boss-frame']]) {
        const el = document.getElementById(id);
        new ResizeObserver(() => { if (el.offsetHeight) root.style.setProperty(`--sk-${part}`, `${el.offsetHeight}px`); }).observe(el);
    }
    // The pictures, one at a time: the page goes on loading between them
    (async () => {
        for (const [weapon, kind] of Object.entries(look.icons)) await show(weapon, icon(kind));
        for (const [part, canvas] of draw(look)) await show(part, canvas);
        document.body.classList.add('skin-drawn');
    })();
}
