/**
 * The live control choices: a cached copy of the career's `controls` section (src/career/save.js), so input code can
 * read it every frame without re-building the career view. Single-player and multiplayer both use it; no three.js
 * object, no src/mp or src/net import.
 *   controls()                 the cached controls object (schema.js shape) — read it, never change it
 *   setControls(patch)         store a choice, e.g. { touch: { preset: 'pro' } } · { keys: { fire: ['KeyJ'] } }
 *   onControlsChange(fn)       fn(controls) when the choices really change (a choice here, an import, another tab)
 *   touchPreset()              the phone preset to fly: the saved one, or 'arcade' while none is chosen
 *   touchTune(preset)          that preset's { sensitivity, deadzone, invert, size, opacity }
 * The cache is taken from the career when this module loads, so career.js must already have run: input.js imports
 * entities/rival.js (which loads the career) before ui/touch.js (which loads this) — keep that order.
 */
import { careerView, onCareerChange, setCareerControls } from '../career/career.js';
import { DEFAULT_TOUCH_TUNE } from './schema.js';

let cached = careerView().controls, cachedJson = JSON.stringify(cached);
const listeners = [];

/** Take the career's controls; listeners hear about it only when something in them changed (a save every 60 s doesn't). */
function refresh(next) {
    const json = JSON.stringify(next);
    if (json === cachedJson) return;
    cached = next; cachedJson = json;
    for (const fn of listeners) fn(cached);
}
onCareerChange(view => refresh(view.controls));

/** The control choices as they stand (schema.js cleanControls shape). Callers never mutate the result. */
export function controls() { return cached; }

/**
 * Store control choices; they apply at once (listeners run before this returns) and are saved with the career.
 * @param {object} patch the parts to replace (schema.js mergeControls) — unknown keys and unusable values are ignored
 */
export function setControls(patch) { setCareerControls(patch); } // the career's change event refreshes the cache

export function onControlsChange(fn) { listeners.push(fn); }

/** The phone preset in use: the saved choice, or the Arcade stick for a pilot who hasn't chosen yet. */
export function touchPreset() { return cached.touch.preset ?? 'arcade'; }

/** A phone preset's tuning; an unknown preset name gives the defaults. */
export function touchTune(preset) { return Object.hasOwn(cached.touch.tune, preset) ? cached.touch.tune[preset] : DEFAULT_TOUCH_TUNE; }
