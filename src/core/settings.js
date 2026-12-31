/**
 * Player settings, persisted through the safe storage wrapper.
 *
 * `settings` is the live object every module reads. setSetting validates a value, stores the whole object and tells
 * the listeners. A stored value of the wrong type, outside its list or malformed loads as that setting's default,
 * unknown stored keys are dropped, and the volumes are clamped to 0…1.
 *
 * Session overrides: overrideForSession(key, value) changes what the page reads without saving it (the touch overlay
 * suspends mouse steering that way). What is written to storage is always the player's own choice — savedSetting(key)
 * — so an override can never be saved by the next change of some other setting. Settings shows and edits the saved
 * value; the override lasts until the page is left.
 */
import { DIFFICULTY_PRESETS, MOUSE_STEERING, RIVAL_SKILL, TIME_OF_DAY } from '../config.js';
import { browserLanguage, LANGUAGES, setLanguage } from './i18n.js';
import { storageGet, storageSet } from './storage.js';
import { PROMPT_STYLES } from '../controls/prompts.js';

const KEY = 'vibepilot_settings';
const DEFAULTS = Object.freeze({
    language: browserLanguage(), // 'en' or 'pl' (core/i18n.js): the browser's until the player chooses
    volume: 0.9,              // master volume 0..1
    muted: false,             // V key
    musicVolume: 0.6,         // the soundtrack's share of the master volume 0..1 (audio/mixer.js)
    effectsVolume: 1,         // the same for every other sound
    flightToybox: 'arcade',   // how the plane flies in the Toybox and on the single-player islands: one of FLIGHT_MODELS (player/flightMode.js)
    flightIslands: 'classic',
    copilot: 'off',           // the co-pilot: 'off' or one of COPILOT_MODES (player/copilot/mode.js)
    copilotHelp: 'all',       // how much it does: one of COPILOT_HELP
    kids: false,              // the game for a child of about eight: few words, no hurry (game/kids.js)
    showKeys: false,          // the full key list stays on the screen in flight (ui/firstFlightHint.js)
    mouseSteering: MOUSE_STEERING,
    invertPitch: false,       // keyboard and mouse pitch (touch presets and gamepad types carry their own invert)
    showReferencePanels: false, // controls / debug / coordinates panels: they cover a third of the screen, so they are asked for
    fullHud: false,           // every panel at once (its key: fullHud); off, only the ones switched on below (ui/screenParts.js)
    hudRadar: false, hudWeapons: true, hudHealth: false, hudScore: false, hudStars: false, hudTargets: false, hudMotion: false, hudRails: true,
    difficulty: 'normal',     // key of DIFFICULTY_PRESETS (config.js)
    bossMode: 'normal',       // how bosses fight: one of BOSS_MODES (game/hardmode.js)
    aceHunt: true,            // Shift+H — hostile aces hunt the player (entities/rival.js)
    playLog: 'auto',          // is every flight recorded for study: one of PLAY_LOGS; 'auto': only where the local server keeps it (playlog/store.js)
    freakyMode: false,        // random giant boss events (entities/bosses.js)
    timeOfDay: 'day',         // key of TIME_OF_DAY (config.js); world/sky.js
    graphics: 'auto',         // 'auto' or a level of GRAPHICS_LEVELS (core/quality.js)
    frameLimit: 'off',        // frames per second at most: 'off', '60' or '30' (core/quality.js frameDue)
    touchWheels: 'pitch,yaw,throttle,roll', // phone wheels (ui/touch.js): left ↕, left ↔, right ↕, right ↔
    tankAim: 'auto',          // the tank's turret and mortar on a phone: one of TANK_AIMS, snapping by themselves or on a second stick (ui/touch.js)
    cameraView: 'normal',     // chase camera distance: one of CAMERA_VIEWS (player/camera.js)
    radarRange: 'normal',     // how far the minimap sees: one of RADAR_RANGES (ui/minimap.js)
    padInvertSeeded: false,   // the one-time carry-over of invertPitch to the gamepad types has run (input.js)
    promptStyle: 'auto',      // button names and confirm / back: 'auto' (from the controller in use) or one of PROMPT_STYLES (controls/prompts.js)
    hintsSeen: 'kbm,touch,pad', // the input modes that show no controls hint: a comma list of HINT_KINDS. All of them until Show controls hint again empties it (ui/firstFlightHint.js)
    screenRenewed: false,     // the one-time change to the panels of December 2026 has run (renewScreen below)
    reducedMotion: 'auto',    // 'auto' follows the system's reduce-motion preference, 'on' / 'off' are the player's own choice (reducedMotion() below)
});
/** Every setting with its default (frozen): the settings audit checks each key against its own table (tests/browser-probes.mjs `settings`). */
export const SETTING_DEFAULTS = DEFAULTS;
/** The camera distances and the radar ranges, in the order a key or the D-pad steps through them. */
export const CAMERA_VIEWS = Object.freeze(['close', 'normal', 'far']);
export const RADAR_RANGES = Object.freeze(['near', 'normal', 'far']);
export const FLIGHT_MODELS = Object.freeze(['classic', 'arcade']);
export const COPILOT_MODES = Object.freeze(['normal', 'arcade']), COPILOT_HELP = Object.freeze(['all', 'steer', 'speed']);
export const BOSS_MODES = Object.freeze(['normal', 'hard']);
export const PLAY_LOGS = Object.freeze(['auto', 'on', 'off']);
export const TANK_AIMS = Object.freeze(['auto', 'stick']);
const VOLUMES = ['volume', 'musicVolume', 'effectsVolume'];
const members = list => Object.freeze(Object.fromEntries(list.map(name => [name, true])));
const ENUMS = { copilot: members(['off', ...COPILOT_MODES]), copilotHelp: members(COPILOT_HELP), language: members(LANGUAGES), difficulty: DIFFICULTY_PRESETS, bossMode: members(BOSS_MODES), playLog: members(PLAY_LOGS), timeOfDay: TIME_OF_DAY, cameraView: members(CAMERA_VIEWS), tankAim: members(TANK_AIMS), flightToybox: members(FLIGHT_MODELS), flightIslands: members(FLIGHT_MODELS), radarRange: members(RADAR_RANGES), promptStyle: members(['auto', ...PROMPT_STYLES]),
    reducedMotion: members(['auto', 'on', 'off']), graphics: members(['auto', 'low', 'medium', 'high']), frameLimit: members(['off', '60', '30']) };
/** Difficulty also sets how the aces fly and fight (config.js RIVAL_SKILL). */
const ACE_TIER = Object.freeze({ easy: 'easy', normal: 'medium', hard: 'hard' });
/** The input modes the first-flight hint knows, in the order hintsSeen lists them (controls/inputMode.js kinds). */
export const HINT_KINDS = Object.freeze(['kbm', 'touch', 'pad']);
/** '' or a comma list of HINT_KINDS, each at most once. */
const hintList = v => { const parts = v.split(','); return v === '' || (parts.every(part => HINT_KINDS.includes(part)) && new Set(parts).size === parts.length); };
/** Other constrained settings: each of the four flight axes on exactly one wheel direction; the hint modes seen. */
const VALID = { touchWheels: v => v.split(',').sort().join() === 'pitch,roll,throttle,yaw', hintsSeen: hintList };

/**
 * Once per profile from before December 2026: the weapons come on, the aids go off (the turn gauge, the key list, the
 * controls hint, the reference panels). Whoever had every panel up keeps the others, each by its own switch.
 */
function renewScreen(loaded) {
    if (loaded.fullHud) for (const key of ['hudRadar', 'hudHealth', 'hudScore', 'hudStars', 'hudTargets']) loaded[key] = true;
    Object.assign(loaded, { fullHud: false, hudWeapons: true, hudMotion: false, showKeys: false, showReferencePanels: false, hintsSeen: DEFAULTS.hintsSeen });
}

function load() {
    const stored = storageGet(KEY);
    let saved;
    try { saved = JSON.parse(stored || '{}') || {}; } catch { saved = {}; }
    const loaded = { ...DEFAULTS };
    for (const [key, def] of Object.entries(DEFAULTS)) if (typeof saved[key] === typeof def) loaded[key] = saved[key];
    if (saved.muted === undefined && storageGet('vibepilot_muted') === '1') loaded.muted = true; // pre-settings mute key
    if (!stored) loaded.padInvertSeeded = true; // a new player has no old "Invert pitch" to carry over
    for (const key of VOLUMES) loaded[key] = Math.min(1, Math.max(0, loaded[key]));
    for (const [key, table] of Object.entries(ENUMS)) if (!Object.hasOwn(table, loaded[key])) loaded[key] = DEFAULTS[key];
    for (const [key, ok] of Object.entries(VALID)) if (!ok(loaded[key])) loaded[key] = DEFAULTS[key];
    if (stored && !loaded.screenRenewed) renewScreen(loaded);
    loaded.screenRenewed = true;
    return loaded;
}

export const settings = load();
setLanguage(settings.language); // before any other module makes a text
const listeners = [];

export function onSettingChange(fn) { listeners.push(fn); }
function changed(key) {
    if (key === 'language') setLanguage(settings.language); // first: listeners make their texts in the new language
    for (const fn of listeners) fn(key, settings[key]);
}

/** Multipliers for the selected difficulty, read at the moment they apply (changes take effect immediately). */
export const difficulty = () => DIFFICULTY_PRESETS[settings.difficulty];
/** The ace AI tier for the selected difficulty (config.js RIVAL_SKILL), also read live. */
export const rivalSkill = () => RIVAL_SKILL[ACE_TIER[settings.difficulty]];
/** The system's reduce-motion preference as a live query, or null where there is no matchMedia (Node). */
export const motionQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
// Its answer is kept here and renewed by its own change event. It is not read from the query every frame: in
// Chrome a read of .matches that comes before the event is due uses the change up, and the event never fires.
let systemReducesMotion = !!motionQuery?.matches;
motionQuery?.addEventListener?.('change', e => { systemReducesMotion = e.matches; }); // registered first: later listeners (game/session.js) see the new answer
/**
 * Less motion wanted, read live: the player's own On, or Auto while the system asks for it. Off is an explicit
 * choice and wins over the system. Visual only — tubes and hearts hold still (effects/effects.js), the speed zoom is
 * gentler (player/camera.js), and style.css calms its animations under body.reduced-motion (game/session.js).
 */
export const reducedMotion = () => settings.reducedMotion === 'on' || (settings.reducedMotion === 'auto' && systemReducesMotion);

/** A known setting and a value it may hold: the right type, on its list, well-formed. */
function accepts(key, value) {
    if (!Object.hasOwn(DEFAULTS, key) || typeof value !== typeof DEFAULTS[key]) return false;
    if (key in ENUMS && !Object.hasOwn(ENUMS[key], value)) return false;
    return !(key in VALID) || VALID[key](value);
}
const clean = (key, value) => (VOLUMES.includes(key) ? Math.min(1, Math.max(0, value)) : value);

// --- Session overrides ---
const savedUnder = new Map(); // key → the player's saved value, while an override holds that key for this page
/** The player's own stored choice: what Settings shows and what is written, whatever this page has overridden. */
export const savedSetting = key => (savedUnder.has(key) ? savedUnder.get(key) : settings[key]);
/** Store the saved values — never a session override. */
function persist() {
    const saved = { ...settings };
    for (const [key, value] of savedUnder) saved[key] = value;
    storageSet(KEY, JSON.stringify(saved));
}
/**
 * Change a setting for this page only: readers of `settings` and the listeners see the new value, storage does not.
 * The saved value is remembered the first time and stays the player's to change (setSetting).
 */
export function overrideForSession(key, value) {
    if (!accepts(key, value)) return;
    if (!savedUnder.has(key)) savedUnder.set(key, settings[key]);
    settings[key] = clean(key, value);
    changed(key);
}

/**
 * Validate, store and broadcast one setting. On a key this page has overridden, the saved value changes and is
 * stored while the page keeps its override; the listeners still hear of it (Settings shows the saved value).
 */
export function setSetting(key, value) {
    if (!accepts(key, value)) return;
    if (savedUnder.has(key)) savedUnder.set(key, clean(key, value));
    else settings[key] = clean(key, value);
    persist();
    changed(key);
}
