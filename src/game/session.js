/**
 * Session flow: ready (start menu) → playing ⇄ paused → game over → restart.
 *
 * Menus are real <button>/<input> elements in index.html, so mouse, keyboard (Tab, Enter/Space, Esc) and
 * gamepad (D-pad to move, A to select, B to close settings, Start) all work. Restart reloads the page with
 * ?autostart (world init takes ~30 ms); "Replay this map" also keeps the current ?seed. "Main menu" goes back to the
 * start menu on the current map, where another can be chosen (ui/mapPicker.js); multiplayer replaces it with its
 * room picker (setMainMenuAction). Each of these replaces the page's history entry (offBackGuard), so going back
 * never lands on an earlier sortie.
 */
import { respawnHere } from './gameOver.js';
import { state } from '../state.js';
import { DEBUG_PARAMS } from '../debug/params.js';
import { onSettingChange, setSetting, settings } from '../core/settings.js';
import { _steerCursorEl, gameOverElement, pausedElement } from '../ui/dom.js';
import { _deathGraphEl } from '../ui/debrief.js';
import { onHook } from './hooks.js';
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

function activeMenu() {
    if (!settingsDialog.hidden) return settingsDialog;
    // ui/presetChooser.js and ui/hangar.js, over the start menu
    const modal = document.getElementById('preset-chooser') ?? document.getElementById('hangar');
    if (modal) return modal;
    if (state.awaitingStart) return startMenu;
    if (state.isPaused) return pausedElement;
    if (state.isGameOver) return _deathGraphEl.style.display === 'block' ? _deathGraphEl : gameOverElement;
    return null;
}
export const menuOpen = () => !!activeMenu();
export const settingsOpen = () => !settingsDialog.hidden;

function focusables(container) {
    return [...container.querySelectorAll('button, input, select')].filter(el => el.offsetParent !== null && !el.disabled);
}
function focusFirst(container) { if (container) focusables(container)[0]?.focus(); }

function refresh() {
    const playing = sessionPhase() === 'playing' && settingsDialog.hidden;
    _steerCursorEl.style.display = playing && settings.mouseSteering ? 'block' : 'none';
    document.body.classList.toggle('menu-open', !playing);
    if (!playing) releaseHandlers.forEach(fn => fn());
}

/** A saved Tilt or Hybrid phone preset on a browser that hands motion data out only after a tap asked for it. */
const tiltNeedsAsk = preset => document.body.classList.contains('touch') && (preset === 'tilt' || preset === 'hybrid') && motionNeedsTap();

export function startGame() {
    if (!state.awaitingStart) return;
    // The Start tap is the gesture a tilt preset needs: ask before anything else — the browser refuses a later ask
    if (tiltNeedsAsk(controls().touch.preset)) askMotion();
    requestPersist(); // a user gesture: ask the browser to keep the pilot career (career/career.js)
    closePresetChooser(); // Start on a gamepad while the chooser is up: fly the Arcade stick
    closeHangar();
    state.awaitingStart = false;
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
export function offBackGuard(go) {
    if (steppingOff) return; // already on the way out
    let onGuard = false;
    try { onGuard = !!history.state?.vpFlight; } catch { /* no history access: just go */ }
    if (!onGuard) { go(); return; }
    steppingOff = true;
    let gone = false;
    const once = () => { if (!gone) { gone = true; go(); } };
    window.addEventListener('popstate', once, { once: true });
    setTimeout(once, 500); // the step back takes a few ms; if it never arrives, go anyway
    try {
        history.replaceState(null, ''); // the entry left ahead is no guard any more
        history.back();
    } catch {
        once();
    }
}

let mainMenuAction = () => { // back to the start menu, on this map
    const url = new URL(location.href);
    if (window.__vpSeed != null) url.searchParams.set('seed', window.__vpSeed);
    url.searchParams.delete('autostart');
    offBackGuard(() => location.replace(url.href));
};
/** Multiplayer: what "Main menu" does instead (its room picker), and what the button says. */
export function setMainMenuAction(fn, label) {
    mainMenuAction = fn;
    mainMenuLabel = label;
    document.querySelectorAll('[data-action="menu"]').forEach(b => { b.textContent = label; });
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
function syncSettingsForm() {
    for (const input of settingsDialog.querySelectorAll('[data-setting]')) {
        const key = input.dataset.setting;
        if (input.type === 'checkbox') input.checked = settings[key];
        else input.value = settings[key];
    }
}
export function openSettings() {
    settingsReturnFocus = document.activeElement;
    settingsDialog.hidden = false;
    syncSettingsForm();
    focusFirst(settingsDialog);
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
// Start-menu difficulty toggle mirrors Settings → Difficulty
const syncFreakyToggle = () => document.querySelectorAll('[data-action="freaky"]').forEach(b => { b.setAttribute('aria-pressed', String(settings.freakyMode)); b.querySelector('.freaky-state').textContent = settings.freakyMode ? 'ON' : 'off'; });
const syncDifficultyToggle = () => document.querySelectorAll('[data-action="difficulty"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === settings.difficulty)));
onSettingChange(key => {
    if (key === 'showReferencePanels') applyReferencePanels();
    if (key === 'difficulty') syncDifficultyToggle();
    if (key === 'freakyMode') syncFreakyToggle();
    if (key === 'mouseSteering') refresh();
    if (!settingsDialog.hidden) syncSettingsForm();
});

// --- Buttons (data-action) and gamepad navigation ---
document.addEventListener('click', e => {
    const button = e.target.closest('[data-action]'), action = button?.dataset.action;
    if (action === 'start') startGame();
    else if (action === 'resume') setPaused(false);
    else if (action === 'respawn') respawnHere();
    else if (action === 'restart') restart();
    else if (action === 'replay') restart({ sameMap: true });
    else if (action === 'menu') goToMainMenu();
    else if (action === 'settings') openSettings();
    else if (action === 'hangar') openHangar();
    else if (action === 'close-settings') closeSettings();
    else if (action === 'difficulty') setSetting('difficulty', button.dataset.value);
    else if (action === 'freaky') setSetting('freakyMode', !settings.freakyMode);
    else if (action === 'touch-preset') switchTouchPreset(button.dataset.value);
});
/** Move focus through the open menu's controls (D-pad up/down). */
export function menuNavigate(delta) {
    const menu = activeMenu();
    if (!menu) return;
    const items = focusables(menu);
    if (!items.length) return;
    const i = items.indexOf(document.activeElement);
    items[(i + delta + items.length) % items.length].focus();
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

// --- Initial state ---
applyReferencePanels();
syncDifficultyToggle();
syncFreakyToggle();
syncPresetSwitch();
document.getElementById('start-best').textContent = state._highScore;
// The Hangar opens once the world exists (03-06 builds its plane preview then)
onHook('worldReady', () => document.querySelectorAll('[data-action="hangar"]').forEach(b => { b.disabled = false; }));
if (DEBUG_PARAMS.autostart) {
    state.awaitingStart = false;
    startMenu.hidden = true;
} else {
    startMenu.hidden = false;
    focusFirst(startMenu);
}
refresh();
