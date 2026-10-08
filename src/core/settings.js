/** Player settings, persisted through the safe storage wrapper. */
import { DIFFICULTY_PRESETS, MOUSE_STEERING, RIVAL_SKILL, TIME_OF_DAY } from '../config.js';
import { storageGet, storageSet } from './storage.js';
import { PROMPT_STYLES } from '../controls/prompts.js';

const KEY = 'vibepilot_settings';
const DEFAULTS = Object.freeze({
    volume: 0.9,              // master volume 0..1
    muted: false,             // V key
    mouseSteering: MOUSE_STEERING,
    invertPitch: false,       // keyboard and mouse pitch (touch presets and gamepad types carry their own invert)
    showReferencePanels: true, // controls / debug / coordinates panels
    difficulty: 'normal',     // key of DIFFICULTY_PRESETS (config.js)
    aceHunt: true,            // Shift+H — hostile aces hunt the player (entities/rival.js)
    freakyMode: false,        // random giant boss events (entities/bosses.js)
    timeOfDay: 'day',         // key of TIME_OF_DAY (config.js); world/sky.js
    touchWheels: 'pitch,yaw,throttle,roll', // phone wheels (ui/touch.js): left ↕, left ↔, right ↕, right ↔
    cameraView: 'normal',     // chase camera distance: one of CAMERA_VIEWS (player/camera.js)
    radarRange: 'normal',     // how far the minimap sees: one of RADAR_RANGES (ui/minimap.js)
    padInvertSeeded: false,   // the one-time carry-over of invertPitch to the gamepad types has run (input.js)
    promptStyle: 'auto',      // button names and confirm / back: 'auto' (from the controller in use) or one of PROMPT_STYLES (controls/prompts.js)
    hintsSeen: '',            // first-flight hint modes already shown on this device: a comma list of HINT_KINDS (ui/firstFlightHint.js)
    reducedMotion: 'auto',    // 'auto' follows the system's reduce-motion preference, 'on' / 'off' are the player's own choice (reducedMotion() below)
});
/** The camera distances and the radar ranges, in the order a key or the D-pad steps through them. */
export const CAMERA_VIEWS = Object.freeze(['close', 'normal', 'far']);
export const RADAR_RANGES = Object.freeze(['near', 'normal', 'far']);
const members = list => Object.freeze(Object.fromEntries(list.map(name => [name, true])));
const ENUMS = { difficulty: DIFFICULTY_PRESETS, timeOfDay: TIME_OF_DAY, cameraView: members(CAMERA_VIEWS), radarRange: members(RADAR_RANGES), promptStyle: members(['auto', ...PROMPT_STYLES]),
    reducedMotion: members(['auto', 'on', 'off']) };
/** Difficulty also sets how the aces fly and fight (config.js RIVAL_SKILL). */
const ACE_TIER = Object.freeze({ easy: 'easy', normal: 'medium', hard: 'hard' });
/** The input modes the first-flight hint knows, in the order hintsSeen lists them (controls/inputMode.js kinds). */
export const HINT_KINDS = Object.freeze(['kbm', 'touch', 'pad']);
/** '' or a comma list of HINT_KINDS, each at most once. */
const hintList = v => { const parts = v.split(','); return v === '' || (parts.every(part => HINT_KINDS.includes(part)) && new Set(parts).size === parts.length); };
/** Other constrained settings: each of the four flight axes on exactly one wheel direction; the hint modes seen. */
const VALID = { touchWheels: v => v.split(',').sort().join() === 'pitch,roll,throttle,yaw', hintsSeen: hintList };

function load() {
    const stored = storageGet(KEY);
    let saved;
    try { saved = JSON.parse(stored || '{}') || {}; } catch { saved = {}; }
    const loaded = { ...DEFAULTS };
    for (const [key, def] of Object.entries(DEFAULTS)) if (typeof saved[key] === typeof def) loaded[key] = saved[key];
    if (saved.muted === undefined && storageGet('vibepilot_muted') === '1') loaded.muted = true; // pre-settings mute key
    if (!stored) loaded.padInvertSeeded = true; // a new player has no old "Invert pitch" to carry over
    loaded.volume = Math.min(1, Math.max(0, loaded.volume));
    for (const [key, table] of Object.entries(ENUMS)) if (!Object.hasOwn(table, loaded[key])) loaded[key] = DEFAULTS[key];
    for (const [key, ok] of Object.entries(VALID)) if (!ok(loaded[key])) loaded[key] = DEFAULTS[key];
    return loaded;
}

export const settings = load();
const listeners = [];

export function onSettingChange(fn) { listeners.push(fn); }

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

/** Validate, store and broadcast one setting. */
export function setSetting(key, value) {
    if (!(key in DEFAULTS) || typeof value !== typeof DEFAULTS[key]) return;
    if (key in ENUMS && !Object.hasOwn(ENUMS[key], value)) return;
    if (key in VALID && !VALID[key](value)) return;
    settings[key] = key === 'volume' ? Math.min(1, Math.max(0, value)) : value;
    storageSet(KEY, JSON.stringify(settings));
    for (const fn of listeners) fn(key, settings[key]);
}
