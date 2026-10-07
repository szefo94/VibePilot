// Node tests of the pure controls modules: keymap, and from 06-05 / 06-06 pad families, layouts and prompts.
// (The control schema and the input shaping are tested with the career save, in tests/career.mjs.)
//   npm run test:sim   (runs after tests/sim-headless.mjs and tests/career.mjs)
import * as C from '../src/controls/schema.js';
import * as K from '../src/controls/keymap.js';

let failures = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };
const guard = (name, fn) => { try { fn(); } catch (e) { check(name, false, e.message); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The default bindings with some actions rebound (plain arrays, as the career stores them). */
const bindings = (patch = {}) => ({ ...Object.fromEntries(C.ACTIONS.map(a => [a, [...C.DEFAULT_BINDINGS[a]]])), ...patch });

// --- keymap ---
guard('keymapDefaultsMatchToday', () => {
    // the keys the game has always had, plus the two view keys (camera distance, radar range)
    const today = {
        pitchUp: 'ArrowUp', pitchDown: 'ArrowDown', rollLeft: 'ArrowLeft', rollRight: 'ArrowRight',
        yawLeft: 'KeyA', yawRight: 'KeyD', throttleUp: 'KeyW', throttleDown: 'KeyS', fire: 'Space',
        missile: 'KeyR', bomb: 'KeyE', flares: 'KeyQ', napalm: 'KeyX', laser: 'KeyF',
        dayNight: 'KeyT', mute: 'KeyV', aceSpawn: 'KeyH', bossSummon: 'KeyK', camera: 'KeyZ', radar: 'KeyO',
    };
    const got = Object.fromEntries(C.ACTIONS.map(a => [a, C.DEFAULT_BINDINGS[a].join()]));
    check('keymapDefaultsMatchToday', same(got, today) && C.ACTIONS.length === 20 && same(Object.keys(C.DEFAULT_BINDINGS), C.ACTIONS)
        && C.ACTIONS.every(a => C.DEFAULT_BINDINGS[a].every(K.bindable)), got);
});
guard('keymapNoDefaultConflicts', () => {
    const found = K.conflicts(C.DEFAULT_BINDINGS);
    check('keymapNoDefaultConflicts', same(found, []) && same(K.conflicts(bindings()), []) && same(K.conflicts(C.defaultControls().keys), []), found);
});
guard('keymapConflicts', () => {
    const shared = K.conflicts(bindings({ fire: ['KeyJ'], missile: ['KeyJ'] }));
    const debug = K.conflicts(bindings({ bomb: ['KeyB'] }));
    const both = K.conflicts(bindings({ bomb: ['KeyE', 'KeyP'], laser: ['KeyP'], fire: ['Space', 'KeyY'], missile: ['KeyY'] }));
    const second = K.conflicts(bindings({ fire: ['Space', 'KeyR'] })); // a second slot on another action's first key
    const debugCodes = [...K.DEBUG_CODES].sort().join();
    const ok = same(shared, [{ code: 'KeyJ', actions: ['fire', 'missile'], debug: false }])
        && same(debug, [{ code: 'KeyB', actions: ['bomb'], debug: true }])
        && same(both, [{ code: 'KeyY', actions: ['fire', 'missile'], debug: false }, { code: 'KeyP', actions: ['bomb', 'laser'], debug: true }])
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
guard('keymapCodeMap', () => {
    const map = K.codeMap(bindings({ fire: ['Space', 'KeyJ'], laser: [], missile: ['KeyJ', 'KeyJ'], bomb: ['KeyJ'] }));
    const defaults = K.codeMap(C.DEFAULT_BINDINGS);
    const ok = same(map.get('Space'), ['fire']) && same(map.get('KeyJ'), ['fire', 'missile', 'bomb']) // ACTIONS order, one entry per action
        && !map.has('KeyF') && ![...map.values()].some(actions => actions.includes('laser'))   // an unbound action is under no key
        && !map.has('KeyR') && !map.has('KeyE')
        && defaults.size === 20 && C.ACTIONS.every(a => same(defaults.get(C.DEFAULT_BINDINGS[a][0]), [a]))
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
        && actions.every(l => typeof l === 'string' && l.length > 2) && new Set(actions).size === 20
        && K.actionLabel('fire') === 'Fire guns' && K.actionLabel('camera') === 'Camera distance' && K.actionLabel('radar') === 'Radar range'
        && K.actionLabel('nope') === 'nope' && K.actionLabel('constructor') === 'constructor';
    check('keymapLabels', ok, { builtIn, mapped });
});

process.exit(failures ? 1 : 0);
