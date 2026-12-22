/**
 * The first-launch phone chooser: "How do you want to fly?" — four big cards, one tap. It opens over the start menu
 * on a touch device whose pilot hasn't picked a phone preset yet (ui/touch.js offers it once the overlay is built).
 * A tap stores that preset in the career (controls/controls.js) and goes back to the start menu with Start focused.
 * It never nags: closing it any other way (Esc, Start on a gamepad) keeps the Arcade stick, and a career that
 * already has a preset — an imported one too — never sees it. The preset can be changed later from the pause menu
 * and from Settings → Touch controls.
 *   openPresetChooser()    show it (nothing happens when it is already open)
 *   maybeOfferChooser()    show it when this is a first launch on a touch device at the start menu
 *   closePresetChooser()   close it without a pick (the Arcade stick is stored when nothing was chosen)
 *   chooserOpen()
 * A Tilt or Hybrid card asks for motion access first, inside the tap (ui/motion.js). All text is fixed and set with
 * textContent.
 */
import { localize } from '../core/i18n.js';
import { state } from '../state.js';
import { TOUCH_PRESETS } from '../controls/schema.js';
import { controls, setControls } from '../controls/controls.js';
import { askMotion } from './motion.js';

const CARDS = {
    arcade: { title: 'Arcade stick', line: 'One stick steers · automatic throttle · BOOST', tag: 'Recommended' },
    tilt: { title: 'Tilt', line: 'Tilt the phone to steer · automatic throttle' },
    pro: { title: 'Pro dual-wheels', line: 'Two wheels: pitch, yaw, throttle, roll' },
    hybrid: { title: 'Hybrid', line: 'Tilt to steer · small stick for yaw and throttle' },
};
const needsTilt = preset => preset === 'tilt' || preset === 'hybrid';
const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
};

let current = null; // { close } while the chooser is open

export const chooserOpen = () => !!current;
export function closePresetChooser() { current?.close(); }

export function openPresetChooser() {
    if (current) return;
    const covered = [...document.querySelectorAll('#start-menu, #paused')].filter(m => !m.inert);
    for (const m of covered) { m.inert = true; m.style.visibility = 'hidden'; }
    const returnFocus = document.activeElement;

    const dialog = el('div', 'menu-screen');
    dialog.id = 'preset-chooser';
    dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', 'preset-chooser-title');
    const title = el('h2', '', 'How do you want to fly?');
    title.id = 'preset-chooser-title';
    const cards = el('div', 'preset-cards');
    for (const preset of TOUCH_PRESETS) {
        const card = el('button', 'preset-card');
        card.type = 'button'; card.dataset.preset = preset;
        card.append(el('span', 'preset-card-title', CARDS[preset].title), el('span', 'preset-card-line', CARDS[preset].line));
        if (CARDS[preset].tag) card.append(el('span', 'preset-card-tag', CARDS[preset].tag));
        cards.append(card);
    }
    dialog.append(title, cards, el('div', 'menu-hint', 'Change it any time: pause menu or Settings'));
    localize(dialog);

    /** Close; `toStart` after a pick puts the focus on Start where it is showing (the start menu's last step), otherwise it goes back where it was. */
    const close = (toStart = false) => {
        if (current?.dialog !== dialog) return;
        current = null;
        if (controls().touch.preset === null) setControls({ touch: { preset: 'arcade' } }); // closed without a pick: never ask again
        dialog.remove();
        for (const m of covered) { m.inert = false; m.style.visibility = ''; }
        const start = document.querySelector('#start-menu [data-action="start"]');
        const back = toStart && start?.offsetParent ? start : returnFocus?.isConnected && !returnFocus.closest('[hidden]') ? returnFocus : covered[0]?.querySelector('button');
        back?.focus?.();
    };
    cards.addEventListener('click', e => {
        const preset = e.target.closest('[data-preset]')?.dataset.preset;
        if (!preset) return;
        if (needsTilt(preset)) askMotion(); // first, inside this tap — the browser refuses a later ask
        setControls({ touch: { preset } });
        close(true);
    });
    dialog.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' && !e.repeat) close(); }); // keys must not reach game shortcuts
    current = { dialog, close };
    document.body.appendChild(dialog);
    cards.querySelector('[data-preset="arcade"]').focus();
}

/** First launch on a touch device: offer the chooser once, at the start menu, while no preset is stored. */
export function maybeOfferChooser() {
    const startMenu = document.getElementById('start-menu');
    if (current || !document.body.classList.contains('touch') || !state.awaitingStart || !startMenu || startMenu.hidden) return;
    if (document.getElementById('splash-screen') || controls().touch.preset !== null) return;
    openPresetChooser();
}
