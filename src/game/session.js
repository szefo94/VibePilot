/**
 * Session flow: ready (start menu) → playing ⇄ paused → game over → restart.
 *
 * Menus are real <button>/<input> elements, so mouse, keyboard (Tab, Enter/Space, Esc) and gamepad all work. A
 * gamepad drives whichever menu is on top — the start and pause menus, Settings, the Hangar, the phone chooser and
 * multiplayer's own dialogs alike, because every modal is a .menu-screen dialog: D-pad or stick up / down moves the
 * focus (menuNavigate), left / right adjusts a slider, a select or a tab (menuAdjust), confirm clicks the focused
 * control (menuActivate), back sends Esc (menuBack), Start begins, pauses or resumes (menuStart). Nothing here can
 * do what a click or Esc cannot, so every dialog keeps its own checks. Restart reloads the page with
 * ?autostart; "Replay this map" also keeps the current ?seed. "Main menu" goes back to the
 * start menu on the current map, where another map and mode can be chosen (ui/startFlow.js); multiplayer replaces it with its
 * room picker (setMainMenuAction). Each of these replaces the page's history entry (offBackGuard), so going back
 * never lands on an earlier sortie.
 */
import { tr } from '../core/i18n.js';
import { state } from '../state.js';
import { DEBUG_PARAMS } from '../debug/params.js';
import { ONLINE } from '../player/online.js';
import { nextCopilot } from '../player/copilot/mode.js';
import { motionQuery, onSettingChange, reducedMotion, savedSetting, setSetting, settings } from '../core/settings.js';
import { _steerCursorEl, gameOverElement, pausedElement } from '../ui/dom.js';
import { _deathGraphEl } from '../ui/debrief.js';
import { onHook } from './hooks.js';
import { loadWorld, worldLoaded } from './worldLoad.js';
import { requestPersist } from '../career/career.js';
import { closeHangar, openHangar } from '../ui/hangar.js';
import { controls, onControlsChange, setControls, touchPreset } from '../controls/controls.js';
import { askMotion, motionNeedsTap } from '../ui/motion.js';
import { closePresetChooser } from '../ui/presetChooser.js';

const startMenu = document.getElementById('start-menu');
const settingsDialog = document.getElementById('settings-dialog');
const releaseHandlers = [];
let settingsReturnFocus = null;

/** input.js registers a callback that drops held keys/buttons when a menu takes over. */
export function onInputRelease(fn) { releaseHandlers.push(fn); }

export function sessionPhase() {
    return state.isGameOver ? 'game over' : state.awaitingStart ? 'ready' : state.isPaused ? 'paused' : 'playing';
}

/**
 * The modal dialog on top, or null. Every modal — the start menu, Settings, the Hangar, the phone chooser and
 * multiplayer's room picker and callsign form — is a .menu-screen dialog, so none of them has to be known by name
 * (and nothing from src/mp is imported). A dialog counts while it is really showing: a covered one is inert and
 * hidden. The highest z-index wins; among equals, the one later in the document.
 */
function topDialog() {
    let top = null, topZ = -Infinity;
    for (const el of document.querySelectorAll('.menu-screen[role="dialog"]:not([hidden])')) {
        if (el.inert) continue;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const z = Number(style.zIndex) || 0;
        if (z >= topZ) { top = el; topZ = z; }
    }
    return top;
}
function activeMenu() {
    const dialog = topDialog();
    if (dialog) return dialog;
    if (state.isPaused) return pausedElement;
    if (state.isGameOver) return _deathGraphEl.style.display === 'block' ? _deathGraphEl : gameOverElement;
    return null;
}
export const menuOpen = () => !!activeMenu();
export const settingsOpen = () => !settingsDialog.hidden;

/** A menu's controls in focus order; a folded group (<details>) gives only its <summary> until it is opened. */
function focusables(container) {
    return [...container.querySelectorAll('button, input, select, summary')].filter(el => el.offsetParent !== null && !el.disabled && !el.closest('details:not([open]) > :not(summary)'));
}
function focusFirst(container) { if (container) focusables(container)[0]?.focus(); }

function refresh() {
    const playing = sessionPhase() === 'playing' && settingsDialog.hidden;
    _steerCursorEl.style.display = playing && settings.mouseSteering ? 'block' : 'none';
    document.body.classList.toggle('menu-open', !playing);
    document.body.classList.toggle('at-menu', state.awaitingStart); // the start menu alone, without what belongs to a flight (style.css)
    if (!playing) releaseHandlers.forEach(fn => fn());
}

/** A saved Tilt or Hybrid phone preset on a browser that hands motion data out only after a tap asked for it. */
const tiltNeedsAsk = preset => document.body.classList.contains('touch') && (preset === 'tilt' || preset === 'hybrid') && motionNeedsTap();

/** Is a tap, click or key press under way (the browser's transient user activation)? Where the browser cannot say, assume so. */
const inGesture = () => navigator.userActivation ? navigator.userActivation.isActive : true;

let startMenuParts = { launch: () => false, arrows: () => false, loading() {}, failed() {} };
/**
 * The start menu's own part in it (ui/startFlow.js). `launch(asked)`: Start was given; true when what is chosen is not flown on
 * this page and it has taken over (asked: the promise of a motion permission under way, or null). `arrows(el, key)`: an arrow
 * key or the D-pad on its control `el`; true when it has moved the focus. `loading()`: the game is fetched and the world built first,
 * say so. `failed()`: a file of the game did not arrive.
 */
export function setStartMenu(parts) { startMenuParts = parts; }

let starting = false; // Start was given, the game is being fetched or its world built
let broken = false;   // a file of it did not arrive
export function startGame() {
    if (!state.awaitingStart || starting) return;
    // The Start tap is the gesture a tilt preset needs: ask before anything else — the browser refuses a later ask.
    // Start on a gamepad is no gesture: iOS would refuse and the refusal would read as "denied", so nothing is asked;
    // the stick flies, "Tap Start or LEVEL" stands, and the tap on LEVEL asks (ui/touch.js)
    const asked = tiltNeedsAsk(controls().touch.preset) && inGesture() ? askMotion() : null;
    requestPersist(); // a user gesture: ask the browser to keep the pilot career (career/career.js)
    closePresetChooser(); // Start on a gamepad while the chooser is up: fly the Arcade stick
    closeHangar();
    if (startMenuParts.launch(asked)) return;
    if (worldLoaded()) { begin(); return; }
    if (broken) { restart({ sameMap: true }); return; } // a browser may never ask for that file again on this page, so on another one (core/startGuard.js watches it)
    starting = true;
    startMenuParts.loading();
    loadWorld().then(begin, e => {
        console.warn('game:', e);
        starting = false; broken = true;
        startMenuParts.failed();
    });
}
function begin() {
    starting = false;
    state.awaitingStart = false;
    closeHangar();
    startMenu.hidden = true;
    closeSettings();
    document.activeElement?.blur?.();
    refresh();
}

/**
 * The pause menu's one-tap phone preset switch. A tap on the preset already in use changes nothing — no save, and
 * a held stick stays held. A switch to Tilt or Hybrid asks for motion access first, inside this tap.
 */
function switchTouchPreset(preset) {
    if (preset === touchPreset()) return;
    if (tiltNeedsAsk(preset)) askMotion();
    setControls({ touch: { preset } });
}
const syncPresetSwitch = () => document.querySelectorAll('[data-action="touch-preset"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === touchPreset())));
onControlsChange(syncPresetSwitch);

export function setPaused(paused) {
    if (state.awaitingStart || state.isGameOver || state.isPaused === paused) return;
    state.isPaused = paused;
    pausedElement.style.display = paused ? 'block' : 'none';
    if (paused) focusFirst(pausedElement);
    else { closeSettings(); document.activeElement?.blur?.(); }
    refresh();
}
export const togglePause = () => setPaused(!state.isPaused);

/** Called by gameOver.js once the game-over panel is filled in. */
export function onGameOver() {
    refresh();
    focusFirst(gameOverElement);
}
/** Back to flying after a single-player respawn (game/gameOver.js respawnHere). */
export function onRespawnHere() {
    document.activeElement?.blur?.();
    refresh();
}

/**
 * Run `go` — a location.replace — on the page's own history entry, so leaving for the next sortie, the menu or
 * another map never adds a page to go back to. While flying, ui/phoneGuard.js keeps one extra entry on top of the
 * page's own (history.state.vpFlight). Replacing that one would leave the page's own entry underneath, and every
 * sortie would add another old game page to swipe back into; so step back off it first, then replace.
 */
let steppingOff = false;
const STEP_MS = 2500, STILL_HERE_MS = 5000;
/** Is a page replace on its way (offBackGuard stepping off the guard entry)? ui/phoneGuard.js must not read that popstate as the player's back. */
export const leavingPage = () => steppingOff;
export function offBackGuard(go) {
    if (steppingOff) return; // already on the way out
    let onGuard = false;
    try { onGuard = !!history.state?.vpFlight; } catch { /* no history access: just go */ }
    if (!onGuard) { go(); return; }
    steppingOff = true;
    // The step back takes a few ms. A busy browser may answer late, though, and a step and a new page under way at the same time
    // can call each other off: so go when the step arrives, however late, and go again as long as this page is still here
    let timer = 0, wait = STILL_HERE_MS;
    const goOn = () => { timer = setTimeout(goOn, wait); wait = Math.min(wait * 2, 40000); go(); }; // (rarer and rarer: going again starts a slow network's answer anew)
    const arrived = () => { clearTimeout(timer); wait = STILL_HERE_MS; goOn(); };
    timer = setTimeout(arrived, STEP_MS); // it never arrives: go anyway
    window.addEventListener('popstate', arrived);
    window.addEventListener('pageshow', () => { clearTimeout(timer); window.removeEventListener('popstate', arrived); steppingOff = false; }, { once: true }); // shown again by the back button
    try {
        history.replaceState(null, ''); // the entry left ahead is no guard any more
        history.back();
    } catch {
        arrived();
    }
}

let mainMenuAction = () => { // back to the start menu, on this map
    const url = new URL(location.href);
    if (window.__vpSeed != null && !url.searchParams.has('toybox')) url.searchParams.set('seed', window.__vpSeed); // (a Toybox page with a seed draws nothing anew)
    url.searchParams.delete('autostart');
    offBackGuard(() => location.replace(url.href));
};
/** Multiplayer: what "Main menu" does instead (its room picker), and what the button says. */
export function setMainMenuAction(fn, label) {
    mainMenuAction = fn;
    mainMenuLabel = label;
    document.querySelectorAll('[data-action="menu"]').forEach(b => { b.textContent = tr(label); });
}
export let mainMenuLabel = 'Main menu';
export const goToMainMenu = () => mainMenuAction();

export function restart({ sameMap = false } = {}) {
    const url = new URL(location.href);
    if (sameMap && window.__vpSeed != null) url.searchParams.set('seed', window.__vpSeed);
    else url.searchParams.delete('seed');
    url.searchParams.set('autostart', '');
    offBackGuard(() => location.replace(url.href));
}

// --- Settings dialog ---
/** The form shows the player's saved choices, also where this page overrides one (touch suspends mouse steering). */
function syncSettingsForm() {
    for (const input of settingsDialog.querySelectorAll('[data-setting]')) {
        const value = savedSetting(input.dataset.setting);
        if (input.type === 'checkbox') input.checked = value;
        else input.value = value;
    }
}
export function openSettings() {
    settingsReturnFocus = document.activeElement;
    settingsDialog.hidden = false;
    syncSettingsForm();
    settingsDialog.querySelector('summary').focus(); // not the language above it: a stray push on a gamepad would switch it
    refresh();
}
export function closeSettings() {
    if (settingsDialog.hidden) return;
    settingsDialog.hidden = true;
    settingsReturnFocus?.focus?.();
    refresh();
}
settingsDialog.addEventListener('input', e => {
    const el = e.target.closest('[data-setting]');
    if (el) setSetting(el.dataset.setting, el.type === 'checkbox' ? el.checked : el.tagName === 'SELECT' ? el.value : Number(el.value));
});
const applyReferencePanels = () => document.body.classList.toggle('hide-reference', !settings.showReferencePanels);
/**
 * Settings → Reduced motion as body classes for style.css: reduced-motion while less motion is wanted (the setting
 * On, or Auto with the system's preference), motion-on for an explicit Off — the one case in which the style
 * sheet's own prefers-reduced-motion rules must stand down.
 */
function applyMotionClasses() {
    document.body.classList.toggle('reduced-motion', reducedMotion());
    document.body.classList.toggle('motion-on', settings.reducedMotion === 'off');
}
motionQuery?.addEventListener?.('change', applyMotionClasses); // the system's preference changed while the page is open
// Start-menu difficulty toggle mirrors Settings → Difficulty (Freaky mode is the start menu's Plot mode: ui/startFlow.js)
const syncDifficultyToggle = () => document.querySelectorAll('[data-action="difficulty"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === settings.difficulty)));
/** The start menu's co-pilot button says what is chosen. */
const COPILOT_NAMES = { off: 'Co-pilot: off', normal: 'Co-pilot: normal', arcade: 'Co-pilot: arcade' };
function syncCopilot() { for (const b of document.querySelectorAll('[data-action="copilot"]')) { b.textContent = tr(COPILOT_NAMES[savedSetting('copilot')]); b.setAttribute('aria-pressed', String(savedSetting('copilot') !== 'off')); b.hidden = ONLINE; } }
onSettingChange(key => {
    if (key === 'showReferencePanels') applyReferencePanels();
    if (key === 'reducedMotion') applyMotionClasses();
    if (key === 'difficulty') syncDifficultyToggle();
    if (key === 'copilot' || key === 'language') syncCopilot();
    if (key === 'mouseSteering') refresh();
    if (!settingsDialog.hidden) syncSettingsForm();
});

// --- Buttons (data-action) and gamepad navigation ---
document.addEventListener('click', e => {
    const button = e.target.closest('[data-action]'), action = button?.dataset.action;
    if (action === 'start') startGame();
    else if (action === 'resume') setPaused(false);
    else if (action === 'restart') restart();
    else if (action === 'replay') restart({ sameMap: true });
    else if (action === 'menu') goToMainMenu();
    else if (action === 'settings') openSettings();
    else if (action === 'hangar') openHangar();
    else if (action === 'close-settings') closeSettings();
    else if (action === 'difficulty') setSetting('difficulty', button.dataset.value);
    else if (action === 'copilot') nextCopilot();
    else if (action === 'touch-preset') switchTouchPreset(button.dataset.value);
});
/** Move focus through the open menu's controls (D-pad or stick up / down); with nothing focused, to the first or the last one. */
export function menuNavigate(delta) {
    const menu = activeMenu();
    if (!menu) return;
    if (menu === startMenu && startMenuParts.arrows(document.activeElement, delta > 0 ? 'ArrowDown' : 'ArrowUp')) return;
    // Settings → Controls: the two slots of a key or a button stand side by side (menuAdjust), so up / down goes on to the next row
    const column = el => (el?.classList.contains('key-slot') ? (el.previousElementSibling?.classList.contains('key-slot') ? 1 : 0) : -1), own = Math.max(0, column(document.activeElement));
    const items = focusables(menu).filter(el => column(el) < 0 || column(el) === own);
    if (!items.length) return;
    const i = items.indexOf(document.activeElement);
    items[i < 0 ? (delta > 0 ? 0 : items.length - 1) : (i + delta + items.length) % items.length].focus();
}
/** Activate the focused control (gamepad confirm); focus the first one if nothing in the menu is focused. */
export function menuActivate() {
    const menu = activeMenu(), el = document.activeElement;
    if (menu && el && menu.contains(el) && el !== menu) el.click();
    else focusFirst(menu);
}
/**
 * Gamepad back: exactly what Esc does. An Escape keydown goes to the focused control (or to the open menu when
 * nothing in it is focused), so every dialog closes by its own rule — or stays, where Esc would not close it — and
 * the document handler in input.js closes Settings and resumes from pause.
 */
export function menuBack() {
    const menu = activeMenu();
    if (!menu) return;
    const el = document.activeElement, target = el && el !== menu && menu.contains(el) ? el : menu;
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
}
/**
 * Change the focused control by one step (D-pad or stick left / right): a slider or a number field steps down / up,
 * a select moves to its previous / next option, a tab hands over to its neighbour (through the tab bar's own arrow
 * keys), and so does a key's or a button's slot (Settings → Controls). The control reports the change itself (input + change events), so its dialog reacts as it would to a
 * mouse or a key. Anything else — a button, a checkbox, a text field — is left alone.
 * @param {number} delta below 0 = left / down, above 0 = right / up
 */
export function menuAdjust(delta) {
    const menu = activeMenu(), el = document.activeElement;
    if (!menu || !el || el === menu || !menu.contains(el) || el.disabled || !delta) return;
    if (menu === startMenu && startMenuParts.arrows(el, delta > 0 ? 'ArrowRight' : 'ArrowLeft')) return;
    const changed = () => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
    if (el.tagName === 'INPUT' && (el.type === 'range' || el.type === 'number')) {
        const before = el.value;
        try { if (delta > 0) el.stepUp(); else el.stepDown(); } catch { return; } // a field with no step to take
        if (el.value !== before) changed();
    } else if (el.tagName === 'SELECT') {
        const dir = delta > 0 ? 1 : -1;
        let i = el.selectedIndex + dir;
        while (el.options[i]?.disabled) i += dir;
        if (el.options[i]) { el.selectedIndex = i; changed(); } // no wrapping: the ends stay the ends
    } else if (el.classList.contains('key-slot')) {
        const next = delta > 0 ? el.nextElementSibling : el.previousElementSibling;
        if (next?.classList.contains('key-slot')) next.focus();
    } else if (el.getAttribute('role') === 'tab') {
        const key = delta > 0 ? 'ArrowRight' : 'ArrowLeft';
        el.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }));
    }
}
/**
 * Gamepad Start: begin the flight at the start menu, restart after game over, otherwise pause or resume. Never
 * underneath a dialog that would stay open on top: Settings, the Hangar over the pause menu, or one of
 * multiplayer's dialogs (startGame closes the phone chooser and the Hangar itself, so those two may be on top).
 */
export function menuStart() {
    const menu = activeMenu();
    if (state.awaitingStart) { if (!menu || menu === startMenu || menu.id === 'preset-chooser' || menu.id === 'hangar') startGame(); }
    else if (state.isGameOver) restart();
    else if (!menu || menu === pausedElement) togglePause();
}

// --- Initial state ---
applyReferencePanels();
applyMotionClasses(); // at module load, before the first frame: a stored On never shows a pulse first
syncDifficultyToggle();
syncCopilot();
syncPresetSwitch();
onHook('menuReady', () => document.querySelectorAll('[data-action="hangar"]').forEach(b => { b.disabled = false; }));
if (DEBUG_PARAMS.autostart) {
    state.awaitingStart = false;
    startMenu.hidden = true;
} else {
    startMenu.hidden = false;
    focusFirst(startMenu);
}
refresh();
