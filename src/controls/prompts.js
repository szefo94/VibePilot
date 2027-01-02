/**
 * What the buttons of the controller in use are called, and which of them confirm and go back in menus.
 * PURE — sibling imports only, no DOM; the pad's family and the saved prompt style come in as arguments.
 *   PROMPT_STYLES                 the styles a player can pick in Settings → Button prompts (besides Auto)
 *   GLYPHS                        style → standard button index → the name printed on that button
 *   glyph(style, index)           one button's name ('' when the style has no name for it)
 *   styleFor(pad, promptStyle)    the style to show: the player's pick, else a guess from the pad
 *   menuButtons(style)            { confirm, back } as standard button indices
 *   menuHint(screen, kind, style, ctx)  a menu's hint line for the input in use (keyboard, touch, or a pad in `style`)
 *   padControlsLine(layout, style, deck, buttons)   what a gamepad layout does, in one sentence, with that style's button names
 *   touchControlsLine(preset)     what a phone preset does, in one sentence
 *   hintLines(kind, ctx)          the first-flight hint for an input mode: 3 to 6 short lines, in a vehicle one for each thing it can do (ui/firstFlightHint.js)
 * Standard mapping: 0 bottom · 1 right · 2 left · 3 top · 4 / 5 bumpers · 6 / 7 triggers · 8 View · 9 Start.
 * Nintendo prints A on the right button and B on the bottom one, and confirms with A: on the 'nintendo' style (and
 * on a single Joy-Con) the right button confirms and the bottom one goes back. Every other style confirms with the
 * bottom button. Windows XInput and Steam Input hide a pad's real brand, so the guess can be wrong: the player's
 * pick always wins, for the names and for confirm / back alike.
 */
import { tr } from '../core/i18n.js';
import { padButtons, sticksSwapped } from './padLayouts.js';
import { PAD_ACTIONS } from './schema.js';
import { actionLabel, bindable, codeLabel } from './keymap.js';

/** The styles offered in Settings → Button prompts, after Auto. */
export const PROMPT_STYLES = Object.freeze(['xbox', 'playstation', 'nintendo', 'deck']);

const names = (...list) => Object.freeze(Object.fromEntries(list.map((name, index) => [index, name])));
/**
 * Button names per style, by standard button index (0–15). 'joycon' is internal — one Joy-Con held sideways, named
 * by position because its printed letters point the wrong way; it is never offered as a setting.
 */
export const GLYPHS = Object.freeze({
    xbox: names('A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', 'D-pad ↑', 'D-pad ↓', 'D-pad ←', 'D-pad →'),
    playstation: names('✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'D-pad ↑', 'D-pad ↓', 'D-pad ←', 'D-pad →'),
    nintendo: names('B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS', 'D-pad ↑', 'D-pad ↓', 'D-pad ←', 'D-pad →'),
    deck: names('A', 'B', 'X', 'Y', 'L1', 'R1', 'L2', 'R2', 'View', 'Menu', 'L3', 'R3', 'D-pad ↑', 'D-pad ↓', 'D-pad ←', 'D-pad →'),
    joycon: Object.freeze({ 0: 'bottom button', 1: 'right button', 2: 'left button', 3: 'top button', 4: 'SL', 5: 'SR', 8: '+ or − button', 9: '+ or − button' }),
});

/** The name of standard button `index` in `style`; '' for a button or a style without one. */
export function glyph(style, index) {
    if (typeof style !== 'string' || !Object.hasOwn(GLYPHS, style)) return '';
    const table = GLYPHS[style];
    return Object.hasOwn(table, index) ? tr(table[index]) : '';
}

/**
 * The prompt style to show for a pad.
 * @param {{ family?: string, deck?: boolean, single?: boolean }} [pad] the pad in use: its family
 *   (padFamily.js), whether it is a Steam Deck's own controls, whether it is one Joy-Con on its own
 * @param {string} [promptStyle] the saved Button prompts setting; one of PROMPT_STYLES wins over the guess,
 *   'auto' (or anything else) leaves it to the pad
 * @returns {'xbox' | 'playstation' | 'nintendo' | 'deck' | 'joycon'}
 */
export function styleFor(pad, promptStyle = 'auto') {
    if (PROMPT_STYLES.includes(promptStyle)) return promptStyle;
    const { family, deck, single } = pad ?? {};
    if (single === true) return 'joycon';
    if (family === 'switch') return 'nintendo';
    if (family === 'playstation') return 'playstation';
    if (family === 'steam' && deck === true) return 'deck';
    return 'xbox';
}

const NINTENDO_MENU = Object.freeze({ confirm: 1, back: 0 });
const DEFAULT_MENU = Object.freeze({ confirm: 0, back: 1 });
/** Which buttons confirm and go back in menus: the right and the bottom one on Nintendo pads, the reverse elsewhere. */
export function menuButtons(style) {
    return style === 'nintendo' || style === 'joycon' ? NINTENDO_MENU : DEFAULT_MENU;
}

// --- Hint lines and controls sentences ---
const known = style => (typeof style === 'string' && Object.hasOwn(GLYPHS, style) ? style : 'xbox');

/**
 * A menu's hint line for the input in use.
 * @param {'pause' | 'settings' | 'start' | 'dialog'} screen 'dialog' is any other dialog (the Hangar, a
 *   multiplayer dialog): it has a line for a gamepad only
 * @param {'kbm' | 'touch' | 'pad'} kind the input in use (inputMode.js)
 * @param {string} [style] the prompt style, for a gamepad (styleFor)
 * @param {{ layoutMap?: object }} [ctx] the browser's keyboard layout map, when it has one (keymap.js codeLabel) — names the fixed R as printed
 * @returns {string} '' where there is nothing to say
 */
export function menuHint(screen, kind, style, ctx = {}) {
    if (kind === 'pad') {
        const s = known(style), { confirm, back } = menuButtons(s);
        const yes = glyph(s, confirm), no = glyph(s, back), move = tr(s === 'joycon' ? 'stick' : 'D-pad'); // one Joy-Con has no D-pad
        if (screen === 'pause') return tr`${no} resume · ${move} move · ${yes} select`;
        if (screen === 'settings') return tr`${no} back · ${move} ◄ ► adjust`;
        if (screen === 'start') return tr`${glyph(s, 9)} to fly · shot down? respawn from the menu`;
        if (screen === 'dialog') return tr`${no} back · ${move} move · ${yes} select`;
        return '';
    }
    if (kind === 'touch') return tr(screen === 'pause' ? 'Tap to choose' : screen === 'start' ? 'Tap a mission to read about it, Start to fly' : '');
    if (screen === 'pause') return tr('Esc resume · Tab move · Enter select');
    if (screen === 'settings') return tr('Esc back');
    if (screen === 'start') return tr`Enter to fly · arrows to choose · shot down? ${codeLabel('KeyR', ctx?.layoutMap)} respawns you in the same session`; // R: the fixed respawn key at game over
    return '';
}

const SETTINGS_POINTER = 'the other layout and the tuning: Settings → Controls → Gamepad';
const VIEW_STEPS = 'D-pad ↕ camera distance, ↔ radar range', VIEW_OWN = 'D-pad as you set it';
/** Has the pilot given the D-pad something else to do than the camera and the radar? */
const dpadTaken = buttons => PAD_ACTIONS.some(action => buttons[action]?.some(i => i >= 12));
/** The names of an action's buttons, "A / B", or — when it has none. */
const buttonNames = (style, buttons) => [...new Set((buttons ?? []).map(i => glyph(style, i)))].filter(Boolean).join(' / ') || '—';
/**
 * What a gamepad layout does, in one sentence, with the buttons named in `style`. The buttons come from
 * padLayouts.js, so the sentence cannot drift from what the pad really fires.
 * @param {'arcade' | 'classic' | 'joycon'} layout an unknown name is described as arcade
 * @param {string} [style] the prompt style (styleFor); 'joycon' names buttons by position
 * @param {object} [buttons] the pad's buttons (padLayouts.js padButtons); left out, the layout's own
 */
export function padControlsLine(layout, style, deck = false, buttons = padButtons(layout)) {
    const compact = layout === 'joycon';
    // position names fit only the pad they describe: a full pad shown "by position" gets Nintendo letters instead
    const s = known(style) === 'joycon' && !compact ? 'nintendo' : known(style);
    const b = buttons, of = list => buttonNames(s, list);
    if (compact) {
        const the = s === 'joycon' ? 'the ' : '';
        return tr`single Joy-Con, held sideways — stick pitch / roll · throttle automatic, hold ${the}${glyph(s, 0)} to boost · ${of(b.fire)} gun · ${of(b.missile)} missiles`
            + tr` · ${of(b.bomb)} bombs · ${of(b.flares)} flares · ${of(b.napalm)} napalm · ${of(b.pause)} pause`;
    }
    const classic = layout === 'classic', view = dpadTaken(b) ? VIEW_OWN : VIEW_STEPS;
    const told = ['fire', 'missile', 'flares', 'bomb', 'napalm', 'laser', ...(classic ? [] : ['dayNight'])]; // the rest is told only when it has a button
    const more = PAD_ACTIONS.filter(action => !told.includes(action) && b[action]?.length).map(action => ` · ${of(b[action])} ${actionLabel(action)}`).join('');
    if (classic) {
        return tr`Classic layout — left stick yaw / throttle · right stick roll / pitch · ${of(b.fire)} gun · ${of(b.bomb)} bomb · ${of(b.missile)} missiles`
            + more + tr` · ${of(b.flares)} flares · ${of(b.napalm)} napalm · ${of(b.laser)} laser · ${view} · ${of(b.pause)} pause — ${SETTINGS_POINTER}`;
    }
    return (deck ? tr`Arcade layout — left stick yaw / throttle · right stick pitch / roll · ${of(b.fire)} gun · ${of(b.missile)} missiles · ${of(b.flares)} flares`
        : tr`Arcade layout — left stick pitch / roll · right stick yaw / throttle · ${of(b.fire)} gun · ${of(b.missile)} missiles · ${of(b.flares)} flares`)
        + more + tr` · ${of(b.bomb)} bombs · ${of(b.napalm)} napalm · ${of(b.laser)} laser · ${of(b.dayNight)} day / night · ${view} · ${of(b.pause)} pause — ${SETTINGS_POINTER}`;
}

const TOUCH_WEAPONS = 'hold GUN · MSL / FLR / BOMB / NAP / LASER';
const TOUCH_TAIL = '⛶ fullscreen · change it in the pause menu or Settings → Touch controls';
const TOUCH_LINES = Object.freeze({
    arcade: () => tr`Arcade stick — the left stick steers pitch and roll · throttle is automatic, hold BOOST for full throttle · ${TOUCH_WEAPONS}`,
    tilt: () => tr`Tilt — tilt the phone to steer pitch and roll (LEVEL recentres) · throttle is automatic, hold BOOST for full throttle · ${TOUCH_WEAPONS}`,
    pro: () => tr`Pro dual-wheels — left wheel pitch and yaw · right wheel throttle and roll (Settings → Touch wheels to rearrange) · ${TOUCH_WEAPONS} · TILT steers by tilting the phone (LEVEL recentres)`,
    hybrid: () => tr`Hybrid — tilt the phone to steer pitch and roll (LEVEL recentres) · the small right stick gives yaw and throttle · ${TOUCH_WEAPONS}`,
});
/**
 * What a phone preset does, in one sentence.
 * @param {'arcade' | 'tilt' | 'pro' | 'hybrid'} preset an unknown name is described as the Arcade stick
 */
export function touchControlsLine(preset) {
    const line = typeof preset === 'string' && Object.hasOwn(TOUCH_LINES, preset) ? TOUCH_LINES[preset] : TOUCH_LINES.arcade;
    return `${line()} · ${tr(TOUCH_TAIL)}`;
}

// --- The first-flight hint ---
const UNBOUND = '—';
/** The label of each action's first key in ctx.keys; an action with no key shows —. */
function keyNames(ctx) {
    const keys = ctx.keys !== null && typeof ctx.keys === 'object' ? ctx.keys : {};
    return action => {
        const codes = Object.hasOwn(keys, action) && Array.isArray(keys[action]) ? keys[action].filter(bindable) : [];
        return codes.length ? codeLabel(codes[0], ctx.layoutMap) : UNBOUND;
    };
}
/** The rows of a vehicle's own key list (player/vehicle.js `keys`): the keys bound to its actions, and the mouse button or the mouse that does the same. */
function vehicleRows(ctx) {
    const key = keyNames(ctx), rows = [];
    for (const [what, text] of ctx.vehicle.keys) {
        const actions = what.split(' '), names = actions.filter(a => a !== 'Mouse').map(key).join(' '), mouse = actions.includes('Mouse') && ctx.mouseSteering === true;
        if (what === 'fire') rows.push([tr`${names} / LMB`, text]);
        else if (what === 'missile') rows.push([tr`${names} / RMB`, text]);
        else if (names || mouse) rows.push([[names, mouse && tr('Mouse')].filter(Boolean).join(' / '), text]);
    }
    return rows;
}
/** Keyboard and mouse: the pilot's own keys. */
function keyHint(ctx) {
    if (ctx.vehicle) return [...vehicleRows(ctx).map(([k, text]) => `${k}  ${tr(text)}`), tr`Esc pause · ${keyNames(ctx)('keyList')} all keys`];
    const key = keyNames(ctx), pair = (a, b) => `${key(a)}/${key(b)}`;
    const push = ctx.online === true ? '' : tr` · ${key('nitro')} nitro`;
    const own = ctx.names, call = (action, name) => `${key(action)} ${tr(name).toLowerCase()}`;
    const lines = [
        ctx.mount === true ? tr`${pair('pitchUp', 'pitchDown')} climb, dive · ${pair('rollLeft', 'rollRight')} tight turn` : tr`${pair('pitchUp', 'pitchDown')} pitch · ${pair('rollLeft', 'rollRight')} roll`,
        ctx.mount === true ? tr`${pair('yawLeft', 'yawRight')} turn · ${key('throttleUp')} beat hard · ${key('throttleDown')} hover` : ctx.arcade === true ? tr`${pair('yawLeft', 'yawRight')} yaw · ${key('throttleUp')} boost · ${key('throttleDown')} brake` + push
            : tr`${pair('yawLeft', 'yawRight')} yaw · ${pair('throttleUp', 'throttleDown')} throttle` + push,
        own ? [call('fire', own.gun ?? 'GUN'), call('missile', own.missile ?? 'MSL'), call('bomb', own.bomb ?? 'BOMB')].join(' · ') : tr`${key('fire')} guns · ${key('missile')} missiles · ${key('bomb')} bombs`,
        ctx.mount === true ? (ctx.cry ? `${key('flares')} ${tr(ctx.cry.short)}` : '') : ctx.toybox === true ? (ctx.cry ? `${key('flares')} ${tr(ctx.cry.short)} · ` : '') + tr`${key('laser')} laser` : tr`${key('flares')} flares · ${key('napalm')} napalm · ${key('laser')} laser`,
        ctx.online === true || ctx.mount === true ? tr`Esc pause · ${key('keyList')} all keys` : tr`Esc pause · ${key('keyList')} all keys · ${key('flightModel')} flight model`,
    ];
    if (ctx.mount === true && !ctx.cry) lines.splice(3, 1); // (it has nothing on that key)
    if (ctx.mouseSteering === true) lines.push(own ? tr`Mouse steers · click ${tr(own.gun ?? 'GUN').toLowerCase()} · right-click ${tr(own.missile ?? 'MSL').toLowerCase()}` : 'Mouse steers · click guns · right-click missiles');
    return lines;
}

/**
 * Every key of the keyboard and mouse and what it does on this page, for the list that stays open (ui/firstFlightHint.js).
 * @param {object} [ctx] as for hintLines, and
 *   arcade   the arcade flight model flies · toybox  a Toybox place: no flares, napalm, aces or bosses to call · online  multiplayer
 *   cry      what a craft has in place of flares · names  what it calls its weapons, does  what they do (player/craft.js) · mount  it is a beast (player/mount.js)
 *   radar    false while the radar is off: its range is no use then
 * @returns {[string, string][]} [keys, description] rows
 */
export function keyTable(ctx) {
    const c = ctx !== null && typeof ctx === 'object' ? ctx : {}, key = keyNames(c), pair = (a, b) => `${key(a)} ${key(b)}`;
    const { arcade = false, toybox = false, online = false, mouseSteering = false, mount = false, names = {}, does = {}, radar = true } = c, word = name => { const w = tr(name).toLowerCase(); return w.charAt(0).toUpperCase() + w.slice(1); };
    if (c.vehicle) return [...vehicleRows(c), [key('camera'), c.vehicle.viewKey ?? 'Camera distance'], ...(radar ? [[key('radar'), 'Radar range']] : []), [key('mute'), 'Sound on / off'],
        [key('fullHud'), 'All panels / clean screen'], [key('copilot'), 'Co-pilot: normal / arcade / off'], [key('feedback'), 'Say what should change'], [key('keyList'), 'Show / hide this list'], ['Esc', 'Pause, settings, own keys']].map(([keys, what]) => [keys, tr(what)]);
    return [
        [pair('pitchUp', 'pitchDown'), mount ? 'Climb / dive' : 'Nose up / down'],
        [pair('rollLeft', 'rollRight'), mount ? 'Throw it on its side: a tight turn' : arcade ? 'Lean and turn' : 'Roll left / right'],
        [pair('yawLeft', 'yawRight'), mount ? 'A flat turn' : 'Nose left / right'],
        [key('throttleUp'), mount ? 'Beat the wings hard' : arcade ? 'Boost while held' : 'Speed up'],
        [key('throttleDown'), mount ? 'Spread the wings: slow down, hover' : arcade ? 'Brake: tighter turns' : 'Slow down: tighter turns'],
        !mount && !online && [key('nitro'), 'Nitro while held: refills slowly'],
        mouseSteering && [tr('Mouse'), mount ? 'Point where to fly and spit' : arcade ? 'Point where to fly' : 'Steer'],
        [tr`${key('fire')} / LMB`, does.gun ?? (names.gun ? word(names.gun) : 'Guns')],
        [tr`${key('missile')} / RMB`, does.missile ?? (names.missile ? word(names.missile) : 'Homing missile')],
        [key('bomb'), does.bomb ?? (names.bomb ? word(names.bomb) : 'Bomb')],
        !toybox && [key('flares'), 'Flares: shake off missiles'],
        c.cry && [key('flares'), c.cry.text],
        !toybox && [key('napalm'), 'Napalm'],
        !mount && [key('laser'), 'Aiming laser'],
        [key('camera'), 'Camera distance'],
        radar && [key('radar'), 'Radar range'],
        !toybox && [key('dayNight'), 'Day / night'], // (a Toybox place holds its own sky)
        [key('mute'), 'Sound on / off'],
        [key('fullHud'), 'All panels / clean screen'],
        !toybox && !online && [key('aceSpawn'), 'Call an ace (Shift: hunt)'],
        !toybox && !online && [key('bossSummon'), 'Summon a boss'],
        !online && [key('copilot'), 'Co-pilot: normal / arcade / off'],
        !online && !mount && [key('flightModel'), arcade ? 'Switch to classic flight' : 'Switch to arcade flight'],
        [key('feedback'), 'Say what should change'], [key('keyList'), 'Show / hide this list'],
        ['Esc', 'Pause, settings, own keys'],
    ].filter(Boolean).map(([keys, what]) => [keys, tr(what)]);
}

const HINT_WEAPONS = 'GUN: hold to fire · MSL FLR BOMB NAP LASER';
const HINT_TOUCH_PAUSE = '⏸ pause — change controls there'; // the pause menu has the one-tap preset switch
const HINT_TILT = 'Tilt the phone to steer · LEVEL recentres';
const HINT_BOOST = 'Throttle is automatic · slide from GUN to BOOST or BRAKE';
const WHEEL_AXES = Object.freeze(['pitch', 'yaw', 'throttle', 'roll']); // the wheels as they come: left ↕, left ↔, right ↕, right ↔
/** The Pro wheels' axes in wheel order; anything but each of the four axes exactly once gives the default order. */
function wheelAxes(wheels) {
    const list = typeof wheels === 'string' ? wheels.split(',') : [];
    return list.length === 4 && WHEEL_AXES.every(axis => list.includes(axis)) ? list : WHEEL_AXES;
}
/** The weapon buttons there are: in the Toybox no flares and no napalm, and a craft calls its own by their names. */
function touchWeapons({ toybox, names = {}, cry, mount }) {
    if (toybox !== true) return HINT_WEAPONS;
    const rest = [names.missile ?? 'MSL', names.bomb ?? 'BOMB', cry?.name, mount !== true && 'LASER'].filter(Boolean).map(name => tr(name)).join(' ');
    return tr`${names.gun ?? 'GUN'}: hold to fire · ${rest}`;
}
/** Touch: the phone preset being flown — BOOST is named only where a preset has that button. */
function touchHint(ctx) {
    const weapons = touchWeapons(ctx);
    if (ctx.preset === 'tilt') return [HINT_TILT, HINT_BOOST, weapons, HINT_TOUCH_PAUSE];
    if (ctx.preset === 'hybrid') return [HINT_TILT, 'Small stick: yaw and throttle', weapons, HINT_TOUCH_PAUSE];
    if (ctx.preset === 'pro') {
        const w = wheelAxes(ctx.wheels);
        return [tr`Left wheel: ${w[0]} ↕ · ${w[1]} ↔`, tr`Right wheel: ${w[2]} ↕ · ${w[3]} ↔`, weapons, 'TILT steers by tilting the phone · LEVEL recentres', HINT_TOUCH_PAUSE];
    }
    return ['Left stick: steer', HINT_BOOST, weapons, HINT_TOUCH_PAUSE];
}

const capital = text => text.charAt(0).toUpperCase() + text.slice(1), small = text => text.charAt(0).toLowerCase() + text.slice(1);
/**
 * Gamepad, in a vehicle: what its two sticks do, and a line for each of its actions with the button that fires it, both read off `keys`
 * (player/vehicle.js), so that no action is missing here. Classic and swapped sticks change which stick is which (player/drive.js).
 */
function vehiclePad(ctx) {
    const v = ctx.vehicle, compact = ctx.layout === 'joycon', classic = ctx.layout === 'classic', b = ctx.buttons ?? padButtons(ctx.layout);
    const s = known(ctx.style) === 'joycon' && !compact ? 'nintendo' : known(ctx.style), of = list => capital(buttonNames(s, list));
    const rows = v.keys, about = action => rows.find(([what]) => what.split(' ').includes(action))?.[1], [steer, other] = (ctx.deck === true && v.deckSticks) || (v.padSticks ?? [about('throttleUp'), about('rollLeft')]);
    const swapped = ctx.swapSticks === true, sides = (ctx.deck === true ? swapped : classic !== swapped) ? ['Right', 'Left'] : ['Left', 'Right'], lines = [];
    if (compact) lines.push(tr`Stick: ${small(tr(steer))}`); // one Joy-Con has one stick
    else [steer, other].forEach((text, i) => { if (text) lines.push(tr`${sides[i]} stick: ${small(tr(text))}`); });
    for (const [what, text] of rows) {
        if (Object.hasOwn(b, what)) lines.push(`${of(b[what])}  ${tr(text)}`);
    }
    return [...lines, capital(tr`${of(b.pause)} pause`)];
}
/**
 * Gamepad: the layout the pad flies, with its buttons named in the prompt style. The buttons come from
 * padLayouts.js, as in padControlsLine, so a line cannot drift from what the pad really fires.
 */
function padHint(ctx) {
    const compact = ctx.layout === 'joycon';
    const s = known(ctx.style) === 'joycon' && !compact ? 'nintendo' : known(ctx.style); // position names fit only the single Joy-Con
    const b = ctx.buttons ?? padButtons(ctx.layout), of = list => buttonNames(s, list);
    if (compact) { // one stick, no D-pad, no triggers; swap sticks does not apply
        const the = s === 'joycon' ? 'the ' : '';
        return [
            'Stick: pitch and roll',
            tr`Throttle is automatic — hold ${the}${glyph(s, 0)} to boost`,
            tr`${of(b.fire)} guns · ${of(b.missile)} missiles`,
            capital(tr`${of(b.bomb)} bombs · ${of(b.flares)} flares · ${of(b.napalm)} napalm`),
            capital(tr`${of(b.pause)} pause`),
        ];
    }
    const [first, second] = sticksSwapped({ swapSticks: ctx.swapSticks === true }, ctx.layout, ctx.deck) ? ['Right', 'Left'] : ['Left', 'Right'], classic = ctx.layout === 'classic';
    const { names: own = {}, mount, cry } = ctx, call = (buttons, name) => `${of(buttons)} ${tr(name).toLowerCase()}`;
    const power = side => (mount === true ? tr`${side} stick: turn · up: beat hard · down: hover` : ctx.arcade === true ? tr`${side} stick: yaw · up: boost · down: brake` : tr`${side} stick: yaw and throttle`);
    const push = mount === true || ctx.online === true || !b.nitro?.length ? '' : tr` · ${of(b.nitro)} nitro`;
    // In the Toybox there are no flares and no napalm, and a craft calls its weapons by names of its own
    const arms = ctx.toybox !== true ? null : [
        [call(b.fire, own.gun ?? 'GUN'), call(b.missile, own.missile ?? 'MSL'), call(b.bomb, own.bomb ?? 'BOMB')].join(' · '),
        [cry && call(b.flares, cry.short), mount !== true && tr`${of(b.laser)} laser`].filter(Boolean).join(' · '),
    ];
    const view = dpadTaken(b) ? tr`D-pad: as you set it · ${of(b.pause)} pause` : tr`D-pad: camera and radar · ${of(b.pause)} pause`;
    if (classic) {
        return [
            power(first) + push,
            tr`${second} stick: roll and pitch`,
            ...(arms ?? [tr`${of(b.fire)} guns · ${of(b.missile)} missiles · ${of(b.bomb)} bombs`, tr`${of(b.flares)} flares · ${of(b.napalm)} napalm · ${of(b.laser)} laser`]),
            view,
        ];
    }
    return [
        tr`${first} stick: pitch and roll`,
        power(second) + push,
        ...(arms ?? [tr`${of(b.fire)} guns · ${of(b.missile)} missiles`, tr`${of(b.flares)} flares · ${of(b.bomb)} bombs · ${of(b.napalm)} napalm`]),
        view,
        'Old layout? Settings → Controls → Gamepad → Classic',
    ].filter(Boolean);
}

/**
 * The first-flight hint for an input mode: the few controls a new pilot needs, as 3 to 6 short lines.
 * @param {'kbm' | 'touch' | 'pad'} kind the input in use (inputMode.js)
 * @param {object} [ctx] what the lines are made from:
 *   keys           the key bindings (schema.js `keys` shape: action → code list)                   — kbm
 *   layoutMap      the browser's keyboard layout map, when it has one (keymap.js codeLabel)        — kbm
 *   mouseSteering  true while mouse steering is on: adds the mouse line                             — kbm
 *   vehicle        what is driven in place of the plane (player/vehicle.js): its keys, padSticks, touchHint
 *   arcade, toybox, online, names, cry, mount   as for keyTable                                     — all
 *   preset         the phone preset being flown; an unknown name reads as the Arcade stick          — touch
 *   wheels         the Pro wheels' axes, "left ↕,left ↔,right ↕,right ↔" (settings.touchWheels)    — touch
 *   layout         'arcade' | 'classic' | 'joycon': what the pad flies; unknown reads as arcade    — pad
 *   style          the prompt style (styleFor); 'joycon' names buttons by position                  — pad
 *   buttons        the pad's buttons (padLayouts.js padButtons); left out, the layout's own         — pad
 *   swapSticks     true when that controller type has its sticks swapped                            — pad
 *   deck           true on a Steam Deck's own controls, where the sticks go the other way round     — pad
 * @returns {string[]} plain text, one entry per line (a new list each time); empty for a kind that is no input mode
 */
export function hintLines(kind, ctx) {
    const c = ctx !== null && typeof ctx === 'object' ? ctx : {};
    if (kind === 'kbm') return keyHint(c).map(line => tr(line) + (line.startsWith(tr('Esc pause')) ? tr` · ${keyNames(c)('fullHud')} all panels` : ''));
    if (c.vehicle && kind === 'touch') return [...(c.vehicle.touchHint ?? []), HINT_TOUCH_PAUSE].map(line => tr(line));
    if (c.vehicle && kind === 'pad') return vehiclePad(c);
    if (kind === 'touch') return touchHint(c).map(line => tr(line));
    if (kind === 'pad') return padHint(c).map(line => tr(line));
    return [];
}
