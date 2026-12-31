/**
 * The control schema: what a pilot's control choices may hold, and the whitelist that cleans them. PURE — no imports,
 * no DOM, no three.js, no random draws — so the career save (src/career/save.js) and the Node tests can load it.
 * The choices live in the career record's `controls` section (save format 1) and travel in the export code.
 *   TOUCH_PRESETS · PAD_FAMILIES · PAD_LAYOUTS        the fixed lists (their order is the stored key order)
 *   HELD_ACTIONS · TAP_ACTIONS · ACTIONS              keyboard actions: held while the key is down / one press
 *   DEFAULT_BINDINGS                                  action → KeyboardEvent.code list (today's keys)
 *   DEFAULT_TOUCH_TUNE · TOUCH_LIMITS                 per-preset phone tuning and its [min, max] limits
 *   DEFAULT_PAD_TUNE · PAD_LIMITS                     per-family gamepad tuning and its [min, max] limits
 *   PAD_ACTIONS · PAD_BINDABLE                         what a gamepad's button may do, and the buttons that may be given an action
 *   CODE_RE · MAX_CODES                               a storable key code, and how many one action keeps
 *   defaultControls()                                 a fresh controls object with every default
 *   cleanControls(raw)                                untrusted → a fresh controls object, always complete
 *   mergeControls(current, patch)                     current with the patch's valid parts replaced
 * Shape (always in this key order, so equal controls serialise the same way):
 *   { touch: { preset: 'arcade' | 'tilt' | 'pro' | 'hybrid' | null,      null = not chosen yet (Arcade is flown)
 *              tune: { [preset]: { sensitivity, deadzone, invert, size, opacity } } },
 *     pad:   { [family]: { layout, swapSticks, invertPitch, invertYaw, sensitivity, deadzone, buttons } },
 *              buttons: null = the layout's own (padLayouts.js PAD_BUTTONS), else { [action]: [button index, …] }
 *     keys:  { [action]: [code, …] } }                                   [] = unbound
 * Pad tuning is kept per controller family only: no device id is stored anywhere. Nothing here throws.
 */

export const TOUCH_PRESETS = Object.freeze(['arcade', 'tilt', 'pro', 'hybrid']);
export const PAD_FAMILIES = Object.freeze(['xbox', 'playstation', 'switch', 'steam', 'generic']);
export const PAD_LAYOUTS = Object.freeze(['arcade', 'classic']);

export const HELD_ACTIONS = Object.freeze(['pitchUp', 'pitchDown', 'rollLeft', 'rollRight', 'yawLeft', 'yawRight', 'throttleUp', 'throttleDown', 'fire', 'nitro']);
// camera and radar step the camera distance and the radar range (their settings and handlers arrive with the pad plan)
export const TAP_ACTIONS = Object.freeze(['missile', 'bomb', 'flares', 'napalm', 'laser', 'dayNight', 'mute', 'aceSpawn', 'bossSummon', 'camera', 'radar', 'flightModel', 'copilot', 'keyList', 'feedback', 'fullHud']);
export const ACTIONS = Object.freeze([...HELD_ACTIONS, ...TAP_ACTIONS]);

const list = (...items) => Object.freeze(items);
export const DEFAULT_BINDINGS = Object.freeze({
    pitchUp: list('ArrowUp'), pitchDown: list('ArrowDown'), rollLeft: list('ArrowLeft'), rollRight: list('ArrowRight'),
    yawLeft: list('KeyA'), yawRight: list('KeyD'), throttleUp: list('KeyW'), throttleDown: list('KeyS'), fire: list('Space'), nitro: list('ShiftLeft'),
    missile: list('KeyR'), bomb: list('KeyE'), flares: list('KeyQ'), napalm: list('KeyX'), laser: list('KeyF'),
    dayNight: list('KeyT'), mute: list('KeyV'), aceSpawn: list('KeyH'), bossSummon: list('KeyK'),
    camera: list('KeyZ'), radar: list('KeyO'), flightModel: list('KeyY'), copilot: list('KeyG'), keyList: list('KeyL'), feedback: list('KeyU'), fullHud: list('Digit0'),
});

export const DEFAULT_TOUCH_TUNE = Object.freeze({ sensitivity: 1, deadzone: 0.12, invert: false, size: 1, opacity: 1 });
export const TOUCH_LIMITS = Object.freeze({ sensitivity: list(0.5, 2), deadzone: list(0, 0.35), size: list(0.75, 1.5), opacity: list(0.3, 1) });
// Arcade is the default layout for every brand; 0.15 is the dead zone the gamepad has always had
export const DEFAULT_PAD_TUNE = Object.freeze({ layout: 'arcade', swapSticks: false, invertPitch: false, invertYaw: false, sensitivity: 1, deadzone: 0.15, buttons: null });
export const PAD_LIMITS = Object.freeze({ sensitivity: list(0.5, 2), deadzone: list(0.05, 0.35) });

// The guns fire and the nitro burns while their button is held, the rest once a press. No remark (it needs a keyboard), no steering (the sticks do that)
export const PAD_ACTIONS = Object.freeze(['fire', 'nitro', ...TAP_ACTIONS.filter(action => action !== 'feedback')]);
// Standard mapping, without 9 (Start: pause, so that a menu is always in reach) and 16 (the system's own button)
export const PAD_BINDABLE = list(0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15);

export const CODE_RE = /^[A-Za-z0-9]{1,24}$/; // KeyW, ArrowUp, Space, Numpad8, ShiftLeft …
export const MAX_CODES = 2; // … a key's or a pad's
const NITRO_BUTTONS = list(1, 6, 10); // the right face button, as in Arcade; LT, as in Classic; the left stick's click
const READ_CODES = 8; // entries read from a stored list, however long it is

const NO_ENUMS = Object.freeze({});
const PAD_ENUMS = Object.freeze({ layout: PAD_LAYOUTS });

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
/** Own properties only: a damaged or hostile record can't reach anything through its prototype. */
const own = (o, k) => (isObj(o) && Object.hasOwn(o, k) ? o[k] : undefined);

/**
 * One tuning object with every key of `def`, in def's order: numbers clamped to limits[key], booleans kept only
 * when they are booleans, strings only from enums[key]. A missing or unusable value takes `base`'s.
 */
function cleanTune(raw, def, limits, enums, base = def) {
    const out = {};
    for (const k of Object.keys(def)) {
        const v = own(raw, k);
        if (k === 'buttons') out[k] = v === null ? null : cleanButtons(isObj(v) ? v : base[k]);
        else if (typeof def[k] === 'number') out[k] = typeof v === 'number' && Number.isFinite(v) ? Math.min(limits[k][1], Math.max(limits[k][0], v)) : base[k];
        else if (typeof def[k] === 'boolean') out[k] = typeof v === 'boolean' ? v : base[k];
        else out[k] = typeof v === 'string' && enums[k].includes(v) ? v : base[k];
    }
    return out;
}

/** A stored code list: the first READ_CODES entries, valid codes only, no repeats, at most MAX_CODES. Not a list → `def`. */
function cleanCodes(v, def) {
    if (!Array.isArray(v)) return [...def];
    const out = [];
    for (let i = 0, n = Math.min(v.length, READ_CODES); i < n && out.length < MAX_CODES; i++) {
        const c = v[i];
        if (typeof c === 'string' && CODE_RE.test(c) && !out.includes(c)) out.push(c);
    }
    return out;
}

/** A pad's own buttons: every action with a list of bindable buttons (none = unbound); null stays null, the layout's own. */
function cleanButtons(raw) {
    if (!isObj(raw)) return null;
    const out = Object.fromEntries(PAD_ACTIONS.map(action => {
        const v = own(raw, action), some = Array.isArray(v) ? v.slice(0, READ_CODES) : [];
        return [action, some.filter((b, i) => PAD_BINDABLE.includes(b) && some.indexOf(b) === i).slice(0, MAX_CODES)];
    }));
    // Buttons that were chosen before there was nitro: it takes the first of its usual ones that is free
    if (own(raw, 'nitro') === undefined) out.nitro = NITRO_BUTTONS.filter(b => !Object.values(out).flat().includes(b)).slice(0, 1);
    return out;
}

const cleanPreset = v => (typeof v === 'string' && TOUCH_PRESETS.includes(v) ? v : null);

/**
 * Untrusted controls → a fresh, complete controls object. Only the fixed lists are walked, so unknown presets,
 * families, actions and keys are dropped; an empty code list stays empty (unbound), a missing one takes the default.
 * @param {unknown} raw a stored or imported `controls` section (anything else gives the defaults)
 * @returns {{ touch: object, pad: object, keys: object }}
 */
export function cleanControls(raw) {
    const touch = own(raw, 'touch'), pad = own(raw, 'pad'), keys = own(raw, 'keys');
    const out = { touch: { preset: cleanPreset(own(touch, 'preset')), tune: {} }, pad: {}, keys: {} };
    for (const name of TOUCH_PRESETS) out.touch.tune[name] = cleanTune(own(own(touch, 'tune'), name), DEFAULT_TOUCH_TUNE, TOUCH_LIMITS, NO_ENUMS);
    for (const family of PAD_FAMILIES) out.pad[family] = cleanTune(own(pad, family), DEFAULT_PAD_TUNE, PAD_LIMITS, PAD_ENUMS);
    for (const action of ACTIONS) out.keys[action] = cleanCodes(own(keys, action), DEFAULT_BINDINGS[action]);
    return out;
}

/** Every default: no preset chosen yet, default tuning for every preset and family, today's keys. */
export function defaultControls() { return cleanControls(undefined); }

/**
 * `current` (cleaned) with the parts a patch gives replaced: touch.preset (a known preset, or null), touch.tune[preset]
 * and pad[family] (the given fields, over the current ones), keys[action] (the list replaces that action's codes).
 * Unknown keys and unusable values in the patch are ignored — the current value stays.
 * @param {unknown} current
 * @param {unknown} patch e.g. { touch: { preset: 'pro' } } · { pad: { xbox: { invertPitch: true } } } · { keys: { fire: ['KeyJ'] } }
 */
export function mergeControls(current, patch) {
    const out = cleanControls(current);
    const touch = own(patch, 'touch'), pad = own(patch, 'pad'), keys = own(patch, 'keys');
    if (isObj(touch) && Object.hasOwn(touch, 'preset') && (touch.preset === null || cleanPreset(touch.preset))) out.touch.preset = touch.preset;
    for (const name of TOUCH_PRESETS) {
        const t = own(own(touch, 'tune'), name);
        if (isObj(t)) out.touch.tune[name] = cleanTune(t, DEFAULT_TOUCH_TUNE, TOUCH_LIMITS, NO_ENUMS, out.touch.tune[name]);
    }
    for (const family of PAD_FAMILIES) {
        const t = own(pad, family);
        if (isObj(t)) out.pad[family] = cleanTune(t, DEFAULT_PAD_TUNE, PAD_LIMITS, PAD_ENUMS, out.pad[family]);
    }
    for (const action of ACTIONS) {
        const c = own(keys, action);
        if (Array.isArray(c)) out.keys[action] = cleanCodes(c, out.keys[action]);
    }
    return out;
}
