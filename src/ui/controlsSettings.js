/**
 * Settings → Controls (index.html #settings-controls), and the controls lists made from the bindings.
 *
 * Keyboard section (#settings-keys): one row per action with its two key slots; a click on a slot waits for the
 * next key press and binds that physical key (KeyboardEvent.code) to the slot. Bindings are stored with the pilot
 * (controls/controls.js), apply at once and travel in the career's export code. The gamepad section (#settings-pad)
 * is filled by the gamepad plan.
 *
 * While a slot waits for a key, one capture-phase listener on `document` takes the next keydown and stops it there
 * (preventDefault + stopImmediatePropagation), so neither a game shortcut nor the dialog's own Esc sees it:
 *   Esc cancels · Backspace / Delete clears the slot · Enter, Tab and Esc can never be bound · auto-repeat is ignored
 * Waiting ends after one key, when the slot loses focus, or when Settings closes.
 *
 * Conflicts are shown, never refused: a key bound to two actions drives both, and both rows say so; a key that
 * sits on a debug shortcut (B, M, N, C, I, P) is flagged too — that shortcut stays quiet while the binding exists.
 *
 * Labels are the letters printed on the player's keyboard where the browser has a layout map
 * (navigator.keyboard.getLayoutMap — Chrome and Edge), else keymap.js's built-in table.
 *
 * renderControlsLists() fills the start menu's Keyboard sentence ([data-controls-list="keyboard"]), the in-flight
 * Controls panel ([data-controls-list="instructions"]) and every key named inside a fixed label
 * ([data-key-label="<action>"], e.g. Settings → "Mute (V)") from the bindings; an unbound action shows "—".
 *
 * All text is fixed or comes from keymap.js labels and the layout map, and is set as text, never as markup. This
 * module never imports input.js (input.js imports it).
 */
import { controls, onControlsChange, setControls } from '../controls/controls.js';
import { ACTIONS, DEFAULT_BINDINGS, MAX_CODES } from '../controls/schema.js';
import { RESERVED, actionLabel, bindable, codeLabel, conflicts } from '../controls/keymap.js';

const UNBOUND = '—';
const MSG_CAPTURE = 'Esc cancels · Backspace clears';
const MSG_RESERVED = 'Enter, Tab and Esc are reserved';
const MSG_REFUSED = "That key can't be bound";

const make = (tag, props, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
/** An action's keys as the slots show them: stored codes that may be bound, at most MAX_CODES. */
const slotsOf = action => controls().keys[action].filter(bindable).slice(0, MAX_CODES);

let layoutMap = null; // the browser's keyboard layout map, once it has answered
const keyLabel = code => codeLabel(code, layoutMap);
/** The label of an action's first key, or — when it has none. */
const firstKey = action => { const codes = slotsOf(action); return codes.length ? keyLabel(codes[0]) : UNBOUND; };

// --- Controls lists (start menu, in-flight panel) ---
/**
 * Fill every [data-controls-list="keyboard"] (one sentence) and [data-controls-list="instructions"] (one line per
 * group of actions) from the current bindings. Runs at load and whenever the bindings or the labels change.
 */
export function renderControlsLists() {
    const pair = (a, b) => `${firstKey(a)}/${firstKey(b)}`;
    const ace = firstKey('aceSpawn'), aceHunt = ace === UNBOUND ? UNBOUND : `Shift+${ace}`; // Shift with the ace key
    const sentence = [
        `${pair('pitchUp', 'pitchDown')} pitch`, `${pair('rollLeft', 'rollRight')} roll`, `${pair('yawLeft', 'yawRight')} yaw`,
        `${pair('throttleUp', 'throttleDown')} throttle`, `${firstKey('fire')} gun`, `${firstKey('bomb')} bomb`, `${firstKey('missile')} missiles`,
        `${firstKey('flares')} flares`, `${firstKey('napalm')} napalm`, `${firstKey('laser')} laser`, `${firstKey('dayNight')} day/night`, 'Esc pause',
        `${firstKey('mute')} mute`, `${aceHunt} Ace Hunt`, `${firstKey('bossSummon')} summon a boss`,
    ].join(' · ');
    const lines = [
        `${pair('pitchUp', 'pitchDown')}: Pitch`, `${pair('rollLeft', 'rollRight')}: Roll`, `${pair('yawLeft', 'yawRight')}: Yaw`,
        `${pair('throttleUp', 'throttleDown')}: Increase/Decrease Speed`, `${firstKey('fire')}: Shoot`,
        `${firstKey('bomb')}: Drop Bomb`, `${firstKey('missile')}: Fire Missile (homing)`, `${firstKey('flares')}: Deploy Flares`,
        `${firstKey('napalm')}: Napalm Bomb`, `${firstKey('laser')}: Toggle Aiming Laser`,
        `${firstKey('mute')}: Mute · ${firstKey('dayNight')}: Day/Night`,
        `${aceHunt}: Ace Hunt · ${ace}: Spawn Ace`,
        `${firstKey('bossSummon')}: Summon a boss now (Freaky mode is a quest story)`,
    ];
    for (const el of document.querySelectorAll('[data-controls-list="keyboard"]')) el.replaceChildren(make('b', { textContent: 'Keyboard' }), `: ${sentence}`);
    for (const el of document.querySelectorAll('[data-controls-list="instructions"]')) el.replaceChildren(...lines.flatMap(line => [`- ${line}`, document.createElement('br')]));
    // a key named inside a fixed label, e.g. Settings → "Mute (V)"
    for (const el of document.querySelectorAll('[data-key-label]')) if (ACTIONS.includes(el.dataset.keyLabel)) el.textContent = firstKey(el.dataset.keyLabel);
}

// --- Settings → Controls → Keyboard ---
/** Build the Keyboard section and return its render function (null without the Settings markup). */
function buildKeyboardSection() {
    const host = document.getElementById('settings-keys'), dialog = document.getElementById('settings-dialog');
    if (!host || !dialog) return null;

    const summary = make('p', { className: 'key-conflicts' });
    const message = make('p', { className: 'key-msg' });
    message.setAttribute('role', 'status');
    const reset = make('button', { type: 'button', className: 'key-reset', textContent: 'Reset keys to defaults' });
    reset.dataset.keyReset = '';
    const rows = ACTIONS.map(action => {
        const slots = Array.from({ length: MAX_CODES }, (_, slot) => {
            const button = make('button', { type: 'button', className: 'key-slot' });
            button.dataset.keyAction = action;
            button.dataset.keySlot = String(slot);
            return button;
        });
        const note = make('span', { className: 'key-note' });
        const row = make('div', { className: 'key-row' }, make('span', { className: 'key-name', textContent: actionLabel(action) }), ...slots, note);
        row.dataset.keyRow = action;
        return { action, row, slots, note };
    });
    host.append(make('fieldset', { className: 'key-list' }, make('legend', { textContent: 'Keyboard' }), ...rows.map(r => r.row), summary, message, reset));

    let capture = null; // { action, slot, button } while a slot waits for a key
    const say = text => { message.textContent = text; };

    /** Every slot shows its key (or — when it has none) and every conflict is marked; a waiting slot keeps its prompt. */
    function render() {
        const found = conflicts(controls().keys), notes = new Map();
        const note = (action, text) => notes.set(action, [...(notes.get(action) ?? []), text]);
        for (const { actions } of found) {
            if (actions.length > 1) for (const action of actions) note(action, `also: ${actions.filter(a => a !== action).map(actionLabel).join(', ')}`);
        }
        for (const { code, actions, debug } of found) {
            if (debug) for (const action of actions) note(action, `shadows the debug key ${keyLabel(code)}`);
        }
        for (const row of rows) {
            const codes = slotsOf(row.action), text = notes.get(row.action);
            row.slots.forEach((button, slot) => {
                if (capture?.button === button) return;
                const label = slot < codes.length ? keyLabel(codes[slot]) : UNBOUND;
                button.textContent = label;
                button.setAttribute('aria-label', `${actionLabel(row.action)}, key ${slot + 1}: ${slot < codes.length ? label : 'none'}`);
            });
            row.row.classList.toggle('ctl-conflict', !!text);
            row.note.textContent = text ? text.join(' · ') : '';
        }
        summary.dataset.conflicts = String(found.length);
        summary.textContent = found.length ? `${found.length} conflict${found.length > 1 ? 's' : ''} — see the marked rows` : '';
    }

    function endCapture(text = '') {
        if (!capture) return;
        const { button } = capture;
        capture = null;
        document.removeEventListener('keydown', onCaptureKey, true);
        button.removeEventListener('blur', onSlotBlur);
        button.classList.remove('capturing');
        render();
        say(text);
    }
    function onSlotBlur() { endCapture(); }

    function startCapture(button) {
        endCapture();
        capture = { action: button.dataset.keyAction, slot: Number(button.dataset.keySlot), button };
        button.classList.add('capturing');
        button.textContent = 'Press a key…';
        button.focus(); // some browsers don't focus a clicked button; losing focus is what ends the wait
        button.addEventListener('blur', onSlotBlur);
        document.addEventListener('keydown', onCaptureKey, true);
        say(MSG_CAPTURE);
    }

    /** Store an action's keys, unless nothing changed. */
    function store(action, codes) {
        if (codes.join() === controls().keys[action].join()) return;
        setControls({ keys: { [action]: codes } });
    }

    /** The one key a waiting slot gets. Nothing else on the page sees it. */
    function onCaptureKey(e) {
        if (!capture) return;
        if (dialog.hidden) { endCapture(); return; } // Settings closed under the wait: the key is not ours
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.repeat) return; // a key still held from before the click
        swallowKeyUp(e.code);
        const { action, slot } = capture, codes = slotsOf(action);
        if (e.key === 'Escape' || e.code === 'Escape') { endCapture(); return; }
        if (e.code === 'Backspace' || e.code === 'Delete') {
            endCapture();
            if (slot < codes.length) { codes.splice(slot, 1); store(action, codes); }
            return;
        }
        if (RESERVED.has(e.code)) { endCapture(MSG_RESERVED); return; }
        if (!bindable(e.code)) { endCapture(MSG_REFUSED); return; }
        if (slot < codes.length) codes[slot] = e.code; else codes.push(e.code);
        endCapture();
        store(action, codes.filter((code, i) => codes.indexOf(code) === i)); // one key once per action
    }
    /** The captured key's release must not activate the slot again (Space clicks a focused button on keyup). */
    function swallowKeyUp(code) {
        const onKeyUp = e => {
            if (e.code !== code) return;
            e.preventDefault();
            document.removeEventListener('keyup', onKeyUp, true);
        };
        document.addEventListener('keyup', onKeyUp, true);
    }

    host.addEventListener('click', e => {
        const slot = e.target.closest?.('[data-key-action]');
        if (slot) { startCapture(slot); return; }
        if (e.target.closest?.('[data-key-reset]')) {
            endCapture();
            setControls({ keys: Object.fromEntries(ACTIONS.map(action => [action, [...DEFAULT_BINDINGS[action]]])) });
            say('Default keys restored');
        }
    });
    // Settings closed (Done, Esc, gamepad B, Start): stop waiting
    new MutationObserver(() => { if (dialog.hidden) endCapture(); }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
    return render;
}

const renderKeys = buildKeyboardSection();
/** The bindings or the labels changed: the rows and the lists follow. */
function renderAll() {
    renderKeys?.();
    renderControlsLists();
}
onControlsChange(renderAll);
renderAll();
// The printed letters, asked for once; a browser without a layout map (or one that refuses) keeps the built-in labels
try {
    navigator.keyboard?.getLayoutMap?.().then(map => { layoutMap = map; renderAll(); }, () => {});
} catch { /* built-in labels */ }
