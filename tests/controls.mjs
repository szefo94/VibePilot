// Node tests of the pure controls modules: keymap, pad families, pad layouts and button prompts.
// (The control schema and the input shaping are tested with the career save, in tests/career.mjs.)
//   npm run test:sim   (runs after tests/sim-headless.mjs and tests/career.mjs)
import * as C from '../src/controls/schema.js';
import * as A from '../src/controls/assist.js';
import * as K from '../src/controls/keymap.js';
import * as F from '../src/controls/padFamily.js';
import * as L from '../src/controls/padLayouts.js';
import * as P from '../src/controls/prompts.js';
import * as TL from '../src/controls/touchLayouts.js';

let failures = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };
const guard = (name, fn) => { try { fn(); } catch (e) { check(name, false, e.message); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The default bindings with some actions rebound (plain arrays, as the career stores them). */
const bindings = (patch = {}) => ({ ...Object.fromEntries(C.ACTIONS.map(a => [a, [...C.DEFAULT_BINDINGS[a]]])), ...patch });

// --- keymap ---
guard('keymapDefaultsMatchToday', () => {
    // the keys the game has always had, plus the two view keys (camera distance, radar range), the flight model, the key list, the feedback window and the panels
    const today = {
        pitchUp: 'ArrowUp', pitchDown: 'ArrowDown', rollLeft: 'ArrowLeft', rollRight: 'ArrowRight',
        yawLeft: 'KeyA', yawRight: 'KeyD', throttleUp: 'KeyW', throttleDown: 'KeyS', fire: 'Space', nitro: 'ShiftLeft',
        missile: 'KeyR', bomb: 'KeyE', flares: 'KeyQ', napalm: 'KeyX', laser: 'KeyF',
        dayNight: 'KeyT', mute: 'KeyV', aceSpawn: 'KeyH', bossSummon: 'KeyK', camera: 'KeyZ', radar: 'KeyO', flightModel: 'KeyY', copilot: 'KeyG', keyList: 'KeyL', feedback: 'KeyU', fullHud: 'Digit0',
    };
    const got = Object.fromEntries(C.ACTIONS.map(a => [a, C.DEFAULT_BINDINGS[a].join()]));
    check('keymapDefaultsMatchToday', same(got, today) && C.ACTIONS.length === 26 && same(Object.keys(C.DEFAULT_BINDINGS), C.ACTIONS)
        && C.ACTIONS.every(a => C.DEFAULT_BINDINGS[a].every(K.bindable)), got);
});
guard('keymapNoDefaultConflicts', () => {
    const found = K.conflicts(C.DEFAULT_BINDINGS);
    check('keymapNoDefaultConflicts', same(found, []) && same(K.conflicts(bindings()), []) && same(K.conflicts(C.defaultControls().keys), []), found);
});
guard('keymapConflicts', () => {
    const shared = K.conflicts(bindings({ fire: ['KeyJ'], missile: ['KeyJ'] }));
    const debug = K.conflicts(bindings({ bomb: ['KeyB'] }));
    const both = K.conflicts(bindings({ bomb: ['KeyE', 'KeyP'], laser: ['KeyP'], fire: ['Space', 'KeyJ'], missile: ['KeyJ'] }));
    const second = K.conflicts(bindings({ fire: ['Space', 'KeyR'] })); // a second slot on another action's first key
    const debugCodes = [...K.DEBUG_CODES].sort().join();
    const ok = same(shared, [{ code: 'KeyJ', actions: ['fire', 'missile'], debug: false }])
        && same(debug, [{ code: 'KeyB', actions: ['bomb'], debug: true }])
        && same(both, [{ code: 'KeyJ', actions: ['fire', 'missile'], debug: false }, { code: 'KeyP', actions: ['bomb', 'laser'], debug: true }])
        && same(second, [{ code: 'KeyR', actions: ['fire', 'missile'], debug: false }])
        && debugCodes === 'KeyB,KeyC,KeyI,KeyM,KeyN,KeyP'
        && same(K.conflicts(null), []) && same(K.conflicts({ fire: 'KeyJ', missile: 7 }), []); // nothing usable: nothing flagged
    check('keymapConflicts', ok, { shared, debug, both, second });
});
guard('keymapReserved', () => {
    const no = ['Escape', 'Enter', 'NumpadEnter', 'Tab', '', 'Key W', null, undefined, 7, '<b>', 'A'.repeat(25)].map(K.bindable);
    const yes = ['KeyY', 'Numpad8', 'ShiftLeft', 'Space', 'ArrowUp', 'F5', 'Backquote'].map(K.bindable);
    // a stored list that carries a reserved key (a hand-edited or imported career): the key drives nothing
    const stored = K.codeMap(bindings({ fire: ['Enter', 'KeyJ'], missile: ['Escape'], bomb: ['Tab', 'NumpadEnter'] }));
    const ok = no.every(v => v === false) && yes.every(v => v === true)
        && [...K.RESERVED].sort().join() === 'Enter,Escape,NumpadEnter,Tab'
        && !stored.has('Enter') && !stored.has('Escape') && !stored.has('Tab') && !stored.has('NumpadEnter') && same(stored.get('KeyJ'), ['fire'])
        && same(K.conflicts(bindings({ fire: ['Enter'], missile: ['Enter'] })), []);
    check('keymapReserved', ok, { no, yes, stored: [...stored.keys()].filter(c => K.RESERVED.has(c)) });
});
guard('touchSizeFits', () => {
    // WR-07: a size above 1.0 is held at what the screen can fit; 1.0 and below are never touched; a roomy screen gets what it asked for
    const f = A.fitTouchSize;
    const ok = f(1.5, 844, 390) === 1.14 && f(1.25, 844, 390) === 1.14 && f(1.5, 667, 375) === 1.02 && f(1.25, 667, 375) === 1.02
        && f(1, 844, 390) === 1 && f(0.75, 667, 375) === 0.75 && f(1.1, 844, 390) === 1.1
        && f(1.5, 1024, 768) === 1.5 && f(1.5, 1180, 820) === 1.5          // tablets
        && f(1.5, 568, 320) === 1 && f(1.25, 320, 240) === 1                // a screen smaller than any phone in use: never below 1.0
        && [f(1.5, 0, 0), f(1.5, NaN, 400), f(NaN, 800, 400)].every((v, i) => (i < 2 ? v === 1.5 : Number.isNaN(v)));
    check('touchSizeFits', ok, [f(1.5, 844, 390), f(1.5, 667, 375), f(1.5, 1024, 768), f(1.5, 568, 320)]);
});
guard('keymapCodeOf', () => {
    // WR-04: a keyboard whose events carry no code binds by the printed key, so the default keys still fly
    const ev = (key, code) => ({ key, code });
    const defaults = C.ACTIONS.flatMap(a => C.DEFAULT_BINDINGS[a]);
    const printed = { KeyA: 'a', KeyD: 'D', KeyW: 'w', KeyS: 's', KeyR: 'r', KeyE: 'e', KeyQ: 'q', KeyX: 'x', KeyF: 'f', KeyT: 't', KeyV: 'v', KeyH: 'h', KeyK: 'k', KeyZ: 'z', KeyO: 'o', KeyY: 'y', KeyL: 'l', KeyU: 'u', KeyG: 'g', Digit0: '0', ShiftLeft: 'Shift', Space: ' ', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight' };
    const ok = same(Object.keys(printed).sort(), [...new Set(defaults)].sort()) // every default key is covered by this table
        && Object.entries(printed).every(([code, key]) => K.codeOf(ev(key, '')) === code && K.codeOf(ev(key, 'Unidentified')) === code)
        && K.codeOf(ev('a', 'KeyQ')) === 'KeyQ' && K.codeOf(ev('q', 'KeyA')) === 'KeyA'            // a code that is there wins (AZERTY)
        && K.codeOf(ev('7', '')) === 'Digit7' && K.codeOf(ev('Shift', '')) === 'ShiftLeft' && K.codeOf(ev('Escape', '')) === 'Escape' && K.RESERVED.has(K.codeOf(ev('Enter', '')))
        && ['Unidentified', 'Process', 'Dead', '', 'ab', '#', undefined, null, 7].every(key => K.codeOf(ev(key, '')) === '')
        && K.codeOf(null) === '' && K.codeOf(undefined) === '' && K.codeOf({}) === '' && K.codeOf({ code: 5, key: 'a' }) === 'KeyA';
    check('keymapCodeOf', ok);
});
guard('keymapCodeMap', () => {
    const map = K.codeMap(bindings({ fire: ['Space', 'KeyJ'], laser: [], missile: ['KeyJ', 'KeyJ'], bomb: ['KeyJ'] }));
    const defaults = K.codeMap(C.DEFAULT_BINDINGS);
    const ok = same(map.get('Space'), ['fire']) && same(map.get('KeyJ'), ['fire', 'missile', 'bomb']) // ACTIONS order, one entry per action
        && !map.has('KeyF') && ![...map.values()].some(actions => actions.includes('laser'))   // an unbound action is under no key
        && !map.has('KeyR') && !map.has('KeyE')
        && defaults.size === 26 && C.ACTIONS.every(a => same(defaults.get(C.DEFAULT_BINDINGS[a][0]), [a]))
        && K.codeMap(undefined).size === 0 && K.codeMap({ fire: 'Space', nope: ['KeyA'] }).size === 0;
    check('keymapCodeMap', ok, { keyJ: map.get('KeyJ'), size: defaults.size });
});
guard('keymapLabels', () => {
    const layout = new Map([['KeyQ', 'a'], ['KeyW', 'z'], ['Semicolon', 'm'], ['Digit2', 'é'], ['Quote', ' ']]); // AZERTY-like
    const builtIn = ['KeyW', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Numpad8', 'Digit7', 'ShiftLeft', 'ControlRight', 'AltLeft', 'Minus', 'Slash', 'Backquote'].map(c => K.codeLabel(c));
    const mapped = ['KeyQ', 'KeyW', 'Semicolon', 'Digit2', 'Quote', 'KeyE', 'ArrowUp'].map(c => K.codeLabel(c, layout));
    const actions = C.ACTIONS.map(K.actionLabel);
    const ok = same(builtIn, ['W', '↑', '↓', '←', '→', 'Space', 'Num 8', '7', 'L Shift', 'R Ctrl', 'L Alt', '-', '/', '`'])
        && same(mapped, ['A', 'Z', 'M', 'É', "'", 'E', '↑'])                       // the layout's letter in upper case; a blank or missing entry falls back
        && K.codeLabel('IntlBackslash') === 'IntlBackslash' && K.codeLabel('F5') === 'F5' // unknown code → the code
        && K.codeLabel('KeyQ', {}) === 'Q' && K.codeLabel('KeyQ', null) === 'Q'
        && actions.every(l => typeof l === 'string' && l.length > 2) && new Set(actions).size === 26
        && K.actionLabel('fire') === 'Fire guns' && K.actionLabel('camera') === 'Camera distance' && K.actionLabel('radar') === 'Radar range'
        && K.actionLabel('nope') === 'nope' && K.actionLabel('constructor') === 'constructor';
    check('keymapLabels', ok, { builtIn, mapped });
});

// --- pad families (Gamepad.id) ---
const IDS = {
    deck: 'Microsoft X-Box 360 pad 0 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)',
    joyConPair: 'Joy-Con L+R (STANDARD GAMEPAD Vendor: 057e Product: 200e)',
    joyConL: 'Joy-Con (L) (STANDARD GAMEPAD Vendor: 057e Product: 2006)',
    joyConR: 'Joy-Con (R) (STANDARD GAMEPAD Vendor: 057e Product: 2007)',
};
guard('padFamilyTable', () => {
    const table = [
        ['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'xbox'],                                // Chrome on Windows: no vendor
        ['xinput', 'xbox'],                                                                       // Firefox on Windows
        ['045e-02ea-Xbox Wireless Controller', 'xbox'],
        ['Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', 'xbox'],       // "wireless controller" is also a DualShock's name
        ['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', 'playstation'],
        ['054c-05c4-Wireless Controller', 'playstation'],
        ['Wireless Controller', 'playstation'],
        ['Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', 'switch'],
        ['57e-2009-Pro Controller', 'switch'],                                                    // Firefox drops the leading zero
        ['PRO CONTROLLER (STANDARD GAMEPAD VENDOR: 057E PRODUCT: 2009)', 'switch'],               // compared without regard to case
        ['Nintendo Switch Pro Controller Extended Gamepad', 'switch'],                            // Safari: a name only
        ['Xbox Wireless Controller Extended Gamepad', 'xbox'],
        [IDS.deck, 'steam'],                                                                      // Steam first: its name says X-Box
        ['28de-11ff-Microsoft X-Box 360 pad 0', 'steam'],
        [IDS.joyConPair, 'switch'], [IDS.joyConL, 'switch'],
        ['', 'generic'], [undefined, 'generic'], [null, 'generic'], [42, 'generic'], [{}, 'generic'], ['Generic USB Joystick', 'generic'],
        ['2dc8-6101-8BitDo SN30 pro', 'generic'],                                                 // a vendor we don't know, a name we don't know
    ];
    const got = table.map(([id]) => F.padFamily(id));
    const vendors = ['Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', '57e-2009-Pro Controller', 'PRO CONTROLLER (STANDARD GAMEPAD VENDOR: 057E PRODUCT: 2009)', 'xinput', '', undefined, 42].map(id => [F.padVendor(id), F.padProduct(id)]);
    const ok = table.every(([, family], i) => got[i] === family) && got.every(f => C.PAD_FAMILIES.includes(f))
        && same(vendors, [['057e', '2009'], ['057e', '2009'], ['057e', '2009'], [null, null], [null, null], [null, null], [null, null]]);
    check('padFamilyTable', ok, { wrong: table.filter(([, family], i) => got[i] !== family).map(([id], i) => [id, got[i]]), vendors });
});
guard('padJoyCon', () => {
    const single = [IDS.joyConL, IDS.joyConR, 'Joy-Con (L)', 'Joy-Con (R)', '57e-2006-Joy-Con (L)', 'JOY-CON (R) (STANDARD GAMEPAD VENDOR: 057E PRODUCT: 2007)'].map(F.isSingleJoyCon);
    const full = [IDS.joyConPair, 'Joy-Con L+R', '57e-200e-Joy-Con L+R', 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', IDS.deck, 'xinput', '', undefined, 42,
        'Some Pad (STANDARD GAMEPAD Vendor: 1234 Product: 2006)'].map(F.isSingleJoyCon); // product 2006 of another vendor is not a Joy-Con
    check('padJoyCon', single.every(v => v === true) && full.every(v => v === false) && F.padFamily(IDS.joyConPair) === 'switch' && F.padFamily(IDS.joyConR) === 'switch', { single, full });
});
guard('padSteamDeck', () => {
    const linux = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
    const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
    const got = [
        F.isSteamDeck({ family: 'steam', ua: linux, screenW: 1280, screenH: 800 }),
        F.isSteamDeck({ family: 'steam', ua: linux, screenW: 800, screenH: 1280 }),
        F.isSteamDeck({ family: 'steam', ua: android, screenW: 1280, screenH: 800 }),
        F.isSteamDeck({ family: 'steam', ua: linux, screenW: 1920, screenH: 1080 }),
        F.isSteamDeck({ family: 'xbox', ua: linux, screenW: 1280, screenH: 800 }),
        F.isSteamDeck({ family: 'steam', ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', screenW: 1280, screenH: 800 }),
        F.isSteamDeck({ family: 'steam', screenW: 1280, screenH: 800 }), F.isSteamDeck({}), F.isSteamDeck(),
    ];
    check('padSteamDeck', same(got, [true, true, false, false, false, false, false, false, false]), got);
});

// --- pad layouts ---
/** A standard-mapped pad: 4 axes, 17 buttons; `down` lists pressed buttons. */
const pad = (axes = [0, 0, 0, 0], down = [], extra = {}) => ({
    id: 'test', index: 0, connected: true, mapping: 'standard', axes: [...axes],
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })), ...extra,
});
const TUNE = C.DEFAULT_PAD_TUNE, tune = patch => ({ ...TUNE, ...patch });
const ZERO = { pitch: 0, roll: 0, yaw: 0, throttleUp: 0, throttleDown: 0, shoot: false };
const near = (a, b) => Math.abs(a - b) < 1e-12;
const MAX = 0.8; // config.js maxSpeed
guard('padAxesEmpty', () => {
    const empty = { id: 'x', index: 0, connected: true, axes: [], buttons: [] };
    const got = ['arcade', 'classic'].flatMap(layout => [empty, {}, null, undefined, { axes: [NaN, 'a', null], buttons: [null, {}] }].map(gp => L.padAxes(gp, layout, TUNE, 0.5, MAX)));
    // a single Joy-Con with nothing to read steers nowhere; at cruise speed its automatic throttle is 0 too
    const joy = L.padAxes(empty, 'joycon', TUNE, 0.75 * MAX, MAX), noTune = L.padAxes(pad([0, 1, 0, 0]), 'arcade', undefined, 0.5, MAX);
    const ok = got.every(a => same(a, ZERO)) && same(joy, ZERO) && noTune.pitch === 1
        && got.concat(joy).every(a => Object.values(a).every(v => !Object.is(v, -0)))
        && L.buttonDown(empty, 3) === false && L.buttonDown(null, 0) === false && L.buttonDown({ buttons: [{ pressed: false, value: 0.6 }] }, 0) === true
        && L.buttonDown({ buttons: [{ pressed: false, value: 0.5 }] }, 0) === false && L.buttonDown({ buttons: [{ pressed: true }] }, 0) === true;
    check('padAxesEmpty', ok, { got: got[0], joy });
});
guard('padAxesClassicExact', () => {
    // today's numbers: yaw = −lx, throttle from ly, roll = rx, pitch = ry, each cut at 0.15 with no rescale
    const a = L.padAxes(pad([0.5, -0.6, 0.3, 0.8]), 'classic', TUNE, 0.5, MAX);
    const small = L.padAxes(pad([0.1, 0.1, 0.1, 0.1]), 'classic', TUNE, 0.5, MAX), edge = L.padAxes(pad([0.15, -0.15, 0.15, 0.15]), 'classic', TUNE, 0.5, MAX);
    const brake = L.padAxes(pad([0, 0.7, 0, 0]), 'classic', TUNE, 0.5, MAX);
    const trigger = v => L.padAxes({ ...pad(), buttons: pad().buttons.map((b, i) => (i === 7 ? { pressed: v > 0.5, value: v } : b)) }, 'classic', TUNE, 0.5, MAX).shoot;
    const ok = same(a, { pitch: 0.8, roll: 0.3, yaw: -0.5, throttleUp: 0.6, throttleDown: 0, shoot: false })
        && same(small, ZERO) && same(edge, ZERO) && brake.throttleDown === 0.7 && brake.throttleUp === 0
        && trigger(0.11) === true && trigger(0.1) === false && trigger(1) === true
        && same(Object.keys(L.PAD_BUTTONS), ['arcade', 'classic', 'joycon'])
        && same(L.PAD_BUTTONS.classic, { fire: [7], nitro: [6], bomb: [0, 1], missile: [2], flares: [3], napalm: [4], laser: [5], pause: [9] })
        && same(L.PAD_BUTTONS.arcade, { fire: [7], nitro: [1], missile: [6], flares: [4], bomb: [5], napalm: [0], laser: [2], dayNight: [3, 8], pause: [9] })
        && same(L.PAD_BUTTONS.joycon, { fire: [5], bomb: [1], flares: [2], napalm: [3], missile: [4], pause: [8, 9] })
        && Object.isFrozen(L.PAD_BUTTONS) && Object.isFrozen(L.PAD_BUTTONS.arcade) && Object.isFrozen(L.PAD_BUTTONS.arcade.dayNight);
    check('padAxesClassicExact', ok, { a, small, edge });
});
guard('padAxesArcade', () => {
    const ax = (axes, patch, down) => L.padAxes(pad(axes, down), 'arcade', tune(patch), 0.5, MAX);
    const lsDown = ax([0, 1, 0, 0]), rsRight = ax([0, 0, 1, 0]), rsUp = ax([0, 0, 0, -1]), rsDown = ax([0, 0, 0, 1]), lsRight = ax([1, 0, 0, 0]);
    const swapped = ax([0, 1, 1, 0], { swapSticks: true });        // left stick down + right stick right, exchanged
    const inverted = ax([0, 1, 1, 0], { invertPitch: true, invertYaw: true });
    const half = ax([1, 0, 0, 0], { sensitivity: 0.5 }), fast = ax([0.6, 0, 0, 0], { sensitivity: 2 });
    const atEdge = [ax([0.15, 0, 0, 0]), ax([0, -0.15, 0, 0]), ax([0, 0, 0.15, 0]), ax([0, 0, 0, 0.15]), ax([0.09, 0.12, 0, 0])]; // the last: magnitude 0.15
    const justPast = ax([0.16, 0, 0, 0]);
    const ok = same(lsDown, { ...ZERO, pitch: 1 }) && same(lsRight, { ...ZERO, roll: 1 }) && same(rsRight, { ...ZERO, yaw: -1 })
        && same(rsUp, { ...ZERO, throttleUp: 1 }) && same(rsDown, { ...ZERO, throttleDown: 1 })
        && same(swapped, { ...ZERO, roll: 1, throttleDown: 1 })       // the right stick now steers, the left one has yaw and throttle
        && same(inverted, { ...ZERO, pitch: -1, yaw: 1 })
        && half.roll === 0.5 && fast.roll === 1                       // sensitivity scales, the result stays within ±1
        && atEdge.every(a => same(a, ZERO)) && justPast.roll > 0 && justPast.roll < 0.02 // no jump at the dead zone
        && same(L.padAxes(pad([0, 1, 0, 0]), 'nope', TUNE, 0.5, MAX), lsDown) // an unknown layout flies arcade
        && ax([0, 0, 0, 0], {}, [7]).shoot === true && ax([0, 0, 0, 0], {}, [6]).shoot === false;
    check('padAxesArcade', ok, { lsDown, rsRight, rsUp, swapped, inverted, half, fast, justPast });
});
guard('padAxesDeck', () => {
    // a Deck's sticks: the left one does what W A S D do, the right one the arrows; Swap sticks exchanges them again
    const ax = (layout, axes, patch) => L.padAxes(pad(axes), layout, tune(patch), 0.5, MAX, {}, true);
    const left = ax('arcade', [1, -1, 0, 0]), right = ax('arcade', [0, 0, 0, 1]), swapped = ax('arcade', [0, 1, 0, 0], { swapSticks: true }), classic = ax('classic', [0, -0.6, 0, 0.8]);
    const ok = same(left, { ...ZERO, yaw: -1, throttleUp: 1 }) && same(right, { ...ZERO, pitch: 1 }) && same(swapped, { ...ZERO, pitch: 1 })
        && same(classic, { ...ZERO, pitch: 0.8, throttleUp: 0.6 });
    check('padAxesDeck', ok, { left, right, swapped, classic });
});
guard('padAxesJoyCon', () => {
    const joy = (axes, down, speed, patch) => L.padAxes(pad(axes, down), 'joycon', tune(patch), speed, MAX);
    const right = joy([1, 0, 0, 0], [], 0.75 * MAX), down = joy([0, 1, 0, 0], [], 0.75 * MAX);
    const slow = joy([0, 0, 0, 0], [], 0.2 * MAX), fast = joy([0, 0, 0, 0], [], MAX), cruise = joy([0, 0, 0, 0], [], 0.75 * MAX);
    const boost = joy([0, 0, 0, 0], [0], MAX), gun = joy([0, 0, 0, 0], [5], 0.75 * MAX), other = joy([0, 0, 0, 0], [7], 0.75 * MAX);
    const inverted = joy([1, 1, 0, 0], [], 0.75 * MAX, { invertPitch: true, invertYaw: true, swapSticks: true });
    const ok = right.roll === 1 && right.pitch === 0 && near(right.yaw, -0.2 * right.roll) && down.pitch === 1 && down.yaw === 0
        && slow.throttleUp === 1 && slow.throttleDown === 0 && fast.throttleDown === 1 && fast.throttleUp === 0 && same(cruise, ZERO)
        && boost.throttleUp === 1 && boost.throttleDown === 0 && gun.shoot === true && other.shoot === false
        && inverted.pitch < 0 && inverted.roll > 0 && near(inverted.yaw, -0.2 * inverted.roll) // its own stick, whatever "swap sticks" says; the yaw still follows the roll
        && same(joy([0, 0, 0, 0], [], NaN), ZERO);                    // no speed → no automatic throttle
    check('padAxesJoyCon', ok, { right, slow, fast, boost, inverted });
});
guard('padPickActive', () => {
    const memo = () => ({ sig: new Map(), active: -1 });
    const a = pad(), b = pad([0, 0, 0, 0], [], { index: 1 });
    const m = memo(), steps = [];
    const pick = pads => { const gp = L.pickActivePad(pads, m); steps.push(gp ? gp.index : null); return gp; };
    pick([null, null]);                    // null: no pad
    pick([a, null]);                       // 0: one idle pad is the pad
    pick([a, b]);                          // 0: a second idle pad changes nothing
    b.buttons[0] = { pressed: true, value: 1 };
    pick([a, b]);                          // 1: the second pad's button changed
    pick([a, b]);                          // 1: holding it keeps the second pad
    a.axes[0] = 0.6;
    pick([a, b]);                          // 0: the first pad's stick moved
    a.axes[0] = 0.62;
    b.axes[2] = 0.05;                      // drift under a quarter is not "used"
    pick([a, b]);                          // 0
    b.buttons[6] = { pressed: false, value: 0.3 }; // a half-pulled trigger is a change
    pick([a, b]);                          // 1
    b.connected = false;
    pick([a, b]);                          // 0: a disconnected pad is skipped
    b.connected = true;
    pick([null, b]);                       // 1: an empty slot 0 never blocks slot 1
    pick([{ ...a, connected: false }, null]); // null
    const empties = [L.pickActivePad(null, memo()), L.pickActivePad(undefined, memo()), L.pickActivePad([], memo()), L.pickActivePad([null, undefined, { connected: false }], memo())];
    // slot 0 idle and never touched, slot 1 the only pad that moves: slot 0 is not read "because it is first"
    const m2 = memo(), idle = pad(), live = pad([0, 0, 0, 0], [], { index: 1 });
    L.pickActivePad([idle, live], m2); live.axes[1] = -1;
    const second = L.pickActivePad([idle, live], m2).index;
    // pads without an index are told apart by their slot
    const m3 = memo(), p0 = pad([0, 0, 0, 0], [], { index: undefined }), p1 = pad([0, 0, 0, 0], [], { index: undefined });
    L.pickActivePad([p0, p1], m3); p1.axes[0] = 1;
    const bySlot = L.pickActivePad([p0, p1], m3) === p1;
    // WR-03: slot 1 is idle on the desk with a stick resting at a rounding boundary (0.125) and flickering across it every
    // poll; slot 0 is the pad in hand. The idle pad never takes the active slot; a real move of it (0.5) still does
    const m4 = memo(), held = pad(), resting = pad([0.12, 0, 0, -0.38], [], { index: 1 }), flicker = [];
    L.pickActivePad([held, resting], m4);
    held.buttons[0] = { pressed: true, value: 1 };
    L.pickActivePad([held, resting], m4);
    for (let i = 0; i < 20; i++) { resting.axes[0] = i % 2 ? 0.13 : 0.12; resting.axes[3] = i % 2 ? -0.37 : -0.38; flicker.push(L.pickActivePad([held, resting], m4).index); }
    resting.axes[0] = 0.62;
    const moved = L.pickActivePad([held, resting], m4).index;
    const ok = same(steps, [null, 0, 0, 1, 1, 0, 0, 1, 0, 1, null]) && empties.every(v => v === null) && second === 1 && bySlot && m.sig.size === 0
        && flicker.every(v => v === 0) && moved === 1;
    check('padPickActive', ok, { steps, second, bySlot, flicker, moved });
});

// --- button prompts ---
guard('promptsStyleFor', () => {
    const auto = [
        P.styleFor({ family: 'switch' }), P.styleFor({ family: 'playstation' }), P.styleFor({ family: 'steam', deck: true }),
        P.styleFor({ family: 'steam', deck: false }), P.styleFor({ family: 'steam' }), P.styleFor({ family: 'generic' }), P.styleFor({ family: 'xbox' }),
        P.styleFor({ family: 'switch', single: true }, 'auto'), P.styleFor({ family: 'xbox', deck: true }), // "deck" counts for a Steam Input pad only
        P.styleFor(), P.styleFor(null), P.styleFor({}), P.styleFor({ family: 'toString' }),
    ];
    // the player's pick wins over every guess, a single Joy-Con included; anything that is not a pick is "auto"
    const picked = C.PAD_FAMILIES.map(family => P.styleFor({ family, deck: true, single: true }, 'nintendo'));
    const each = P.PROMPT_STYLES.map(style => P.styleFor({ family: 'switch', single: true }, style));
    const notPicks = ['auto', 'joycon', '', 'Xbox', undefined, null, 7, 'constructor'].map(v => P.styleFor({ family: 'playstation' }, v));
    const ok = same(auto, ['nintendo', 'playstation', 'deck', 'xbox', 'xbox', 'xbox', 'xbox', 'joycon', 'xbox', 'xbox', 'xbox', 'xbox', 'xbox'])
        && picked.every(v => v === 'nintendo') && same(each, ['xbox', 'playstation', 'nintendo', 'deck']) && notPicks.every(v => v === 'playstation')
        && same(P.PROMPT_STYLES, ['xbox', 'playstation', 'nintendo', 'deck']) && Object.isFrozen(P.PROMPT_STYLES) && !P.PROMPT_STYLES.includes('joycon');
    check('promptsStyleFor', ok, { auto, picked, each, notPicks });
});
guard('promptsMenuButtons', () => {
    const got = Object.fromEntries(['xbox', 'playstation', 'nintendo', 'deck', 'joycon', 'nope', undefined].map(style => [String(style), P.menuButtons(style)]));
    const rightConfirms = { confirm: 1, back: 0 }, bottomConfirms = { confirm: 0, back: 1 };
    const ok = same(got.nintendo, rightConfirms) && same(got.joycon, rightConfirms)
        && ['xbox', 'playstation', 'deck', 'nope', 'undefined'].every(style => same(got[style], bottomConfirms))
        && Object.isFrozen(P.menuButtons('nintendo')) && Object.isFrozen(P.menuButtons('xbox'));
    check('promptsMenuButtons', ok, got);
});
guard('promptsGlyphs', () => {
    const row = (style, from, to) => Array.from({ length: to - from + 1 }, (_, i) => P.glyph(style, from + i));
    const face = Object.fromEntries(P.PROMPT_STYLES.map(style => [style, row(style, 0, 3).join(' ')]));
    const rest = Object.fromEntries(P.PROMPT_STYLES.map(style => [style, row(style, 4, 9).join(' ')]));
    const joycon = row('joycon', 0, 9);
    const ok = same(face, { xbox: 'A B X Y', playstation: '✕ ○ □ △', nintendo: 'B A Y X', deck: 'A B X Y' })
        && same(rest, { xbox: 'LB RB LT RT View Menu', playstation: 'L1 R1 L2 R2 Create Options', nintendo: 'L R ZL ZR − +', deck: 'L1 R1 L2 R2 View Menu' })
        // one Joy-Con held sideways: positions, not letters; it has no triggers of its own
        && same(joycon, ['bottom button', 'right button', 'left button', 'top button', 'SL', 'SR', '', '', '+ or − button', '+ or − button'])
        && same(Object.keys(P.GLYPHS), ['xbox', 'playstation', 'nintendo', 'deck', 'joycon']) && Object.isFrozen(P.GLYPHS) && Object.values(P.GLYPHS).every(Object.isFrozen)
        // each style names the button its menus confirm with: A on Nintendo (the right one), ✕ on PlayStation
        && P.glyph('nintendo', P.menuButtons('nintendo').confirm) === 'A' && P.glyph('nintendo', P.menuButtons('nintendo').back) === 'B'
        && P.glyph('playstation', P.menuButtons('playstation').confirm) === '✕' && P.glyph('deck', P.menuButtons('deck').back) === 'B'
        && ['nope', 'constructor', '__proto__', undefined, null, 3].every(style => P.glyph(style, 0) === '')
        && P.PROMPT_STYLES.every(style => row(style, 10, 15).every(Boolean)) && P.glyph('deck', 10) === 'L3' && P.glyph('xbox', 12) === 'D-pad ↑'
        && [16, 17, -1, 'toString', 'constructor', undefined, 0.5].every(index => P.glyph('xbox', index) === '');
    check('promptsGlyphs', ok, { face, rest, joycon });
});
guard('promptsMenuHint', () => {
    const pad = style => ['pause', 'settings', 'start', 'dialog'].map(screen => P.menuHint(screen, 'pad', style));
    const kbm = ['pause', 'settings', 'start', 'dialog'].map(screen => P.menuHint(screen, 'kbm', 'nintendo')), touch = ['pause', 'settings', 'start', 'dialog'].map(screen => P.menuHint(screen, 'touch'));
    const nintendo = pad('nintendo'), playstation = pad('playstation'), xbox = pad('xbox'), deck = pad('deck');
    const ok = nintendo[0] === 'B resume · D-pad move · A select' && nintendo[1] === 'B back · D-pad ◄ ► adjust' && nintendo[2].startsWith('+ to fly') && nintendo[3] === 'B back · D-pad move · A select'
        && playstation[0] === '○ resume · D-pad move · ✕ select' && playstation[0].includes('✕') && playstation[0].includes('○') && playstation[2].startsWith('Options to fly')
        && xbox[0] === 'B resume · D-pad move · A select' && xbox[2].startsWith('Menu to fly') && same(deck, xbox) // a Deck's A / B / Menu read as an Xbox pad's
        && same(kbm, ['Esc resume · Tab move · Enter select', 'Esc back', 'Enter to fly · arrows to choose · shot down? R respawns you in the same session', ''])
        && P.menuHint('start', 'kbm', undefined, { layoutMap: new Map([['KeyR', 'p']]) }) === 'Enter to fly · arrows to choose · shot down? P respawns you in the same session' // IN-01: the key as printed on this keyboard
        && P.menuHint('start', 'kbm', undefined, { layoutMap: null }) === kbm[2] && P.menuHint('start', 'kbm', undefined, null) === kbm[2]
        && kbm[0].includes('Esc') && kbm[0].includes('Enter')
        && same(touch, ['Tap to choose', '', 'Tap a mission to read about it, Start to fly', ''])
        // an unknown style reads as Xbox; an unknown screen or input has no line (or the keyboard's)
        && same(pad('nope'), xbox) && same(pad(undefined), xbox) && P.menuHint('nope', 'pad', 'xbox') === '' && P.menuHint('nope', 'kbm') === '' && P.menuHint('pause', 'nope') === kbm[0];
    check('promptsMenuHint', ok, { nintendo, playstation, xbox, kbm, touch });
});
guard('promptsMenuHintJoyCon', () => {
    const [pause, settings, start, dialog] = ['pause', 'settings', 'start', 'dialog'].map(screen => P.menuHint(screen, 'pad', 'joycon'));
    const ok = pause === 'bottom button resume · stick move · right button select' && settings === 'bottom button back · stick ◄ ► adjust'
        && dialog === 'bottom button back · stick move · right button select' && start.startsWith('+ or − button to fly')
        && [pause, settings, start, dialog].every(line => !line.includes('D-pad')); // one Joy-Con has no D-pad
    check('promptsMenuHintJoyCon', ok, { pause, settings, start, dialog });
});
guard('padOwnButtons', () => {
    // the pilot's own buttons: cleaned, flown, and named wherever a button is named
    const buttons = v => C.cleanControls({ pad: { steam: { buttons: v } } }).pad.steam.buttons;
    const own = buttons({ fire: [5, 5, 'x', 9, 16, -1, 1.5, 0, 6], missile: 'no', camera: [12], mute: [10], copilot: [11], nope: [1] });
    const clean = same(own.fire, [5, 0]) && same(own.missile, []) && same(Object.keys(own), C.PAD_ACTIONS) && [undefined, 7, 'x', [], null].every(v => buttons(v) === null);
    const merged = C.mergeControls(C.mergeControls(C.defaultControls(), { pad: { steam: { buttons: own } } }), { pad: { steam: { sensitivity: 2 } } });
    const kept = same(merged.pad.steam.buttons, own) && merged.pad.xbox.buttons === null && C.mergeControls(merged, { pad: { steam: { buttons: null } } }).pad.steam.buttons === null;
    const t = tune({ buttons: own }), all = L.padButtons('arcade', t);
    const table = same(all.pause, [9]) && same(all.fire, [5, 0]) && L.padButtons('arcade', t) === all && L.padButtons('joycon', t) === L.PAD_BUTTONS.joycon && L.padButtons('classic', TUNE) === L.PAD_BUTTONS.classic && L.padButtons('nope') === L.PAD_BUTTONS.arcade;
    const shoots = (i, layout) => L.padAxes(pad([0, 0, 0, 0], [i]), layout, t, 0.5, MAX).shoot;
    const flown = ['arcade', 'classic'].every(l => shoots(5, l) && shoots(0, l) && !shoots(7, l)) && L.padAxes(pad([0, 0, 0, 0], [5]), 'joycon', t, 0.5, MAX).shoot;
    const line = P.padControlsLine('arcade', 'deck', true, all), hint = P.hintLines('pad', { layout: 'arcade', style: 'deck', buttons: all }).join('\n');
    const named = ['R1 / A gun', '— missiles', 'L3 Mute', 'R3 Co-pilot', 'D-pad ↑ Camera distance', 'D-pad as you set it', 'Menu pause'].every(part => line.includes(part)) && !line.includes('↕')
        && ['R1 / A guns · — missiles', 'D-pad: as you set it · Menu pause'].every(part => hint.includes(part));
    check('padOwnButtons', clean && kept && table && flown && named, { clean, kept, table, flown, named, own, line, hint });
});
guard('promptsPadLine', () => {
    const line = (layout, style) => P.padControlsLine(layout, style);
    const arcade = Object.fromEntries(P.PROMPT_STYLES.map(style => [style, line('arcade', style)]));
    const classic = line('classic', 'xbox'), joycon = line('joycon', 'joycon'), joyconLetters = line('joycon', 'nintendo');
    const has = (text, ...parts) => parts.every(part => text.includes(part));
    const ok = has(arcade.xbox, 'Arcade layout', 'left stick pitch / roll', 'right stick yaw / throttle', 'RT gun', 'LT missiles', 'LB flares', 'RB bombs', 'A napalm', 'X laser', 'Y / View day / night', 'D-pad', 'Menu pause', 'Settings → Controls → Gamepad')
        && has(arcade.deck, 'R2 gun', 'L2 missiles', 'L1 flares', 'R1 bombs', 'A napalm', 'Y / View day / night', 'Menu pause') && !/\b(LT|RT|LB|RB)\b/.test(arcade.deck)
        && has(arcade.nintendo, 'ZR gun', 'ZL missiles', 'L flares', 'R bombs', 'B napalm', 'Y laser', 'X / − day / night', '+ pause')
        && has(arcade.playstation, 'R2 gun', 'L2 missiles', '✕ napalm', '□ laser', '△ / Create day / night', 'Options pause')
        // Classic: the mapping the game had before the layouts — A / B bomb, X missiles, Y flares, LB napalm, RB laser
        && has(classic, 'Classic layout', 'left stick yaw / throttle', 'right stick roll / pitch', 'RT gun', 'A / B bomb', 'X missiles', 'Y flares', 'LB napalm', 'RB laser', 'Menu pause') && !classic.includes('day / night')
        // one Joy-Con: its own compact layout, by position — no second stick, no triggers
        && has(joycon, 'single Joy-Con', 'stick pitch / roll', 'throttle automatic', 'hold the bottom button to boost', 'SR gun', 'SL missiles', 'right button bombs', 'left button flares', 'top button napalm', '+ or − button pause')
        && !joycon.includes('ZR') && !joycon.includes('right stick') && !joycon.includes('D-pad') && !joycon.includes(' /  ')
        && has(joyconLetters, 'hold B to boost', 'R gun', 'L missiles', 'A bombs') // Button prompts = Nintendo over a single Joy-Con: letters
        // the sentence follows the layout tables: every button an Arcade or Classic action fires is named
        && ['arcade', 'classic'].every(layout => Object.values(L.PAD_BUTTONS[layout]).flat().every(i => line(layout, 'xbox').includes(P.glyph('xbox', i))))
        && line('nope', 'xbox') === arcade.xbox && line('arcade', 'nope') === arcade.xbox && line('arcade') === arcade.xbox
        && line('arcade', 'joycon') === arcade.nintendo // position names belong to the single Joy-Con's own layout
        && new Set([...Object.values(arcade), classic, joycon]).size === 6;
    check('promptsPadLine', ok, { xbox: arcade.xbox, nintendo: arcade.nintendo, classic, joycon });
});
guard('touchLayouts', () => {
    // every arrangement of the phone overlay: nothing touches anything, thumb-sized, and all of it fits beside the left stick on a small phone
    const bad = [];
    for (const [name, layout] of Object.entries(TL.TOUCH_LAYOUTS)) {
        const all = Object.entries(layout), [w, h] = TL.clusterSize(layout);
        for (const [id, [x, y, across, up = across]] of all) if (Math.min(across, up) < 44 || x < across / 2 - 4 || y < up / 2 - 4) bad.push(`${name}.${id}`);
        for (const [i, [a, p]] of all.entries()) for (const [b, q] of all.slice(i + 1)) {
            const lever = p[3] ? p : q[3] ? q : null, round = lever === p ? q : p;
            const gap = lever ? Math.hypot(Math.max(0, Math.abs(round[0] - lever[0]) - lever[2] / 2), Math.max(0, Math.abs(round[1] - lever[1]) - lever[3] / 2)) - round[2] / 2 : Math.hypot(p[0] - q[0], p[1] - q[1]) - (p[2] + q[2]) / 2;
            if (gap < 5) bad.push(`${name}: ${a} ${b} ${gap.toFixed(1)}`);
        }
        if (w > 270 || h > 204) bad.push(`${name}: ${w} × ${h}`); // 667 wide: 170 for the stick, 20 for the corner; 331 high: 52 for the pause row
    }
    const notches = [-0.4, 0.1, 0.3, 0.6, 0.9, 2].map(at => TL.NOTCHES[TL.notchAt(at)][1]);
    check('touchLayouts', !bad.length && notches.join() === '1,1,0.5,0,-1,-1' && TL.touchLayout('nope') === TL.TOUCH_LAYOUTS.tank && TL.touchLayout('constructor') === TL.TOUCH_LAYOUTS.tank, { bad, notches });
});
guard('promptsTouchLine', () => {
    const lines = C.TOUCH_PRESETS.map(P.touchControlsLine);
    const [arcade, tilt, pro, hybrid] = lines;
    const ok = C.TOUCH_PRESETS.join() === 'arcade,tilt,pro,hybrid' && lines.every(l => typeof l === 'string' && l.length > 40) && new Set(lines).size === 4
        && lines.every(l => l.includes('GUN') && l.includes('MSL / FLR / BOMB / NAP / LASER'))
        && arcade.startsWith('Arcade stick') && arcade.includes('BOOST') && tilt.startsWith('Tilt') && tilt.includes('BOOST') && tilt.includes('LEVEL')
        && pro.startsWith('Pro dual-wheels') && pro.includes('wheel') && !pro.includes('BOOST')
        && hybrid.startsWith('Hybrid') && hybrid.includes('small right stick') && !hybrid.includes('BOOST') // no BOOST on the wheels or the Hybrid stick
        && P.touchControlsLine('nope') === arcade && P.touchControlsLine(null) === arcade && P.touchControlsLine('constructor') === arcade;
    check('promptsTouchLine', ok, lines);
});
guard('promptsHintLines', () => {
    const has = (lines, ...parts) => parts.every(part => lines.join('\n').includes(part));
    const lacks = (lines, ...parts) => parts.every(part => !lines.join('\n').includes(part));
    const pad = (layout, style, extra = {}) => P.hintLines('pad', { layout, style, ...extra });
    // keyboard and mouse: the pilot's own keys
    const kbm = P.hintLines('kbm', { keys: bindings(), mouseSteering: false }), mouse = P.hintLines('kbm', { keys: bindings(), mouseSteering: true });
    const rebound = P.hintLines('kbm', { keys: bindings({ missile: ['KeyY'] }) }), unbound = P.hintLines('kbm', { keys: bindings({ laser: [] }) });
    const reserved = P.hintLines('kbm', { keys: bindings({ missile: ['Enter', 'KeyY'], bomb: ['Tab'] }) }); // a stored reserved key drives nothing: it is not named
    const printed = P.hintLines('kbm', { keys: bindings(), layoutMap: { get: code => (code === 'KeyQ' ? 'a' : undefined) } });
    const bare = [P.hintLines('kbm'), P.hintLines('kbm', null), P.hintLines('kbm', { keys: 7 }), P.hintLines('kbm', { keys: { fire: 'Space', missile: [7, null] } })];
    const keysOk = has(kbm, '↑/↓ pitch', '←/→ roll', 'A/D yaw', 'W/S throttle', 'Space guns', 'R missiles', 'E bombs', 'Q flares', 'X napalm', 'F laser', 'Esc pause', 'L all keys', 'Y flight model')
        && lacks(kbm, 'Mouse') && kbm.length === 5 && mouse.length === 6 && mouse.some(line => line.startsWith('Mouse')) && same(mouse.slice(0, 5), kbm)
        && has(rebound, 'Y missiles') && lacks(rebound, 'R missiles') && has(unbound, '— laser') && lacks(unbound, 'F laser')
        && has(reserved, 'Y missiles', '— bombs') && lacks(reserved, 'Enter', 'Tab') && has(printed, 'A flares') && lacks(printed, 'Q flares')
        && bare.every(lines => has(lines, '—/— pitch', '— guns', '— missiles', 'Esc pause'));
    // the full list, by place and flight model
    const table = (extra = {}) => P.keyTable({ keys: bindings(), mouseSteering: true, ...extra }), names = rows => rows.map(r => r[0]).join('|'), says = (rows, k) => rows.find(r => r[0] === k)?.[1] ?? '';
    const full = table(), toy = table({ toybox: true, arcade: true }), net = table({ online: true });
    check('promptsKeyTable', full.length === 25 && says(toy, 'G').startsWith('Co-pilot') && !says(net, 'G') && full.every(r => r.length === 2 && r.every(v => typeof v === 'string' && v)) && ['Q', 'X', 'H', 'K'].every(k => says(full, k) && !says(toy, k))
        && says(toy, 'L Shift').startsWith('Nitro') && !says(net, 'L Shift') && says(toy, 'W').startsWith('Boost') && says(full, 'W') === 'Speed up' && says(toy, 'Y').includes('to classic') && !says(net, 'Y') && !says(net, 'H') && says(net, 'Q')
        && names(P.keyTable(null)).startsWith('— —') && names(table({ keys: bindings({ bomb: ['KeyJ'] }) })).includes('J'), { full, toy: names(toy), net: names(net) });
    // touch: one hint per phone preset, naming only what that preset has on screen
    const touch = Object.fromEntries(C.TOUCH_PRESETS.map(preset => [preset, P.hintLines('touch', { preset })]));
    const rewired = P.hintLines('touch', { preset: 'pro', wheels: 'roll,pitch,yaw,throttle' });
    const touchOk = has(touch.arcade, 'BOOST', 'GUN', 'Left stick') && has(touch.tilt, 'LEVEL', 'BOOST', 'GUN', 'Tilt') && lacks(touch.tilt, 'stick')
        && has(touch.pro, 'Left wheel: pitch ↕ · yaw ↔', 'Right wheel: throttle ↕ · roll ↔', 'GUN', 'TILT') && lacks(touch.pro, 'BOOST')
        && has(touch.hybrid, 'Tilt', 'LEVEL', 'Small stick: yaw and throttle', 'GUN') && lacks(touch.hybrid, 'BOOST') // no BOOST on the wheels or the Hybrid stick
        && new Set(Object.values(touch).map(lines => lines.join('\n'))).size === 4 && Object.values(touch).every(lines => has(lines, '⏸ pause', 'MSL FLR BOMB NAP LASER'))
        && has(rewired, 'Left wheel: roll ↕ · pitch ↔', 'Right wheel: yaw ↕ · throttle ↔')
        && ['nope', 'constructor', null, undefined, 7].every(preset => same(P.hintLines('touch', { preset }), touch.arcade)) && same(P.hintLines('touch'), touch.arcade)
        && ['pitch,yaw', 'pitch,pitch,yaw,roll', 7, null, 'a,b,c,d'].every(wheels => same(P.hintLines('touch', { preset: 'pro', wheels }), touch.pro));
    // gamepad: the layout the pad flies, with the names printed on that controller
    const arcade = Object.fromEntries(P.PROMPT_STYLES.map(style => [style, pad('arcade', style)]));
    const classic = pad('classic', 'xbox'), joycon = pad('joycon', 'joycon'), joyconLetters = pad('joycon', 'nintendo');
    const swapped = pad('arcade', 'xbox', { swapSticks: true }), swappedClassic = pad('classic', 'xbox', { swapSticks: true });
    const padOk = has(arcade.xbox, 'Left stick: pitch and roll', 'Right stick: yaw and throttle', 'RT guns · LT missiles', 'LB flares · RB bombs · A napalm', 'D-pad: camera and radar', 'Menu pause', 'Settings → Controls → Gamepad → Classic')
        && has(arcade.nintendo, 'ZR guns', 'ZL missiles', 'L flares', 'R bombs', 'B napalm', '+ pause') && has(arcade.deck, 'R2 guns', 'L2 missiles', 'L1 flares', 'R1 bombs', 'A napalm', 'Menu pause')
        && arcade.deck.every(line => !/\b(LT|RT|LB|RB)\b/.test(line)) && has(arcade.playstation, 'R2 guns', 'L2 missiles', '✕ napalm', 'Options pause')
        // Classic: the mapping the game had before the layouts; a pilot who chose it is not pointed back at it
        && has(classic, 'Left stick: yaw and throttle', 'Right stick: roll and pitch', 'RT guns', 'X missiles', 'A / B bombs', 'Y flares', 'LB napalm', 'RB laser', 'D-pad: camera and radar', 'Menu pause') && lacks(classic, 'Classic')
        // swap sticks (Settings → Controls → Gamepad) swaps the two stick lines
        && has(swapped, 'Right stick: pitch and roll', 'Left stick: yaw and throttle') && has(swappedClassic, 'Right stick: yaw and throttle', 'Left stick: roll and pitch')
        // one Joy-Con held sideways: its own compact layout, by position — one stick, no D-pad, no triggers
        && has(joycon, 'Stick: pitch and roll', 'hold the bottom button to boost', 'SR guns · SL missiles', 'Right button bombs · left button flares · top button napalm', '+ or − button pause')
        && joycon.every(line => !/right stick|left stick|d-pad|ZR|ZL/i.test(line)) && same(pad('joycon', 'joycon', { swapSticks: true }), joycon)
        && has(joyconLetters, 'hold B to boost', 'R guns · L missiles', 'A bombs') // Button prompts = Nintendo over a single Joy-Con: letters
        // the lines follow the layout tables: the button of every action a line names comes from PAD_BUTTONS
        && ['missile', 'flares', 'bomb', 'napalm', 'pause'].every(action => L.PAD_BUTTONS.arcade[action].every(i => has(arcade.xbox, P.glyph('xbox', i))))
        && ['missile', 'flares', 'bomb', 'napalm', 'laser', 'pause'].every(action => L.PAD_BUTTONS.classic[action].every(i => has(classic, P.glyph('xbox', i))))
        && same(pad('nope', 'xbox'), arcade.xbox) && same(pad('arcade', 'nope'), arcade.xbox) && same(P.hintLines('pad'), arcade.xbox)
        && same(pad('arcade', 'joycon'), arcade.nintendo); // position names belong to the single Joy-Con's own layout
    // every hint: 3 to 6 short lines of text, a fresh list each time; a kind that is no input mode has none
    const all = [kbm, mouse, rebound, unbound, reserved, printed, ...bare, ...Object.values(touch), rewired, swapped, swappedClassic,
        ...['arcade', 'classic', 'joycon'].flatMap(layout => [...P.PROMPT_STYLES, 'joycon'].map(style => pad(layout, style)))];
    const shaped = all.every(lines => Array.isArray(lines) && lines.length >= 3 && lines.length <= 6 && lines.every(line => typeof line === 'string' && line.trim() !== '' && line.length <= 64));
    P.hintLines('touch', { preset: 'arcade' }).push('scribble'); P.hintLines('pad', { layout: 'arcade', style: 'xbox' }).length = 0;
    const fresh = same(P.hintLines('touch', { preset: 'arcade' }), touch.arcade) && same(pad('arcade', 'xbox'), arcade.xbox);
    const none = ['nope', '', undefined, null, 'constructor', 7].every(kind => same(P.hintLines(kind, { keys: bindings() }), []));
    check('promptsHintLines', keysOk && touchOk && padOk && shaped && fresh && none,
        { keysOk, touchOk, padOk, shaped, fresh, none, kbm: mouse, touch, arcade: arcade.xbox, classic, joycon });
});

process.exit(failures ? 1 : 0);
