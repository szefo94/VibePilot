/**
 * Settings → Controls (index.html #settings-controls), and the controls lists made from the bindings.
 *
 * Keyboard section (#settings-keys): one row per action with its two key slots; a click on a slot waits for the
 * next key press and binds that physical key (KeyboardEvent.code) to the slot. Bindings are stored with the pilot
 * (controls/controls.js), apply at once and travel in the career's export code.
 *
 * Gamepad section (#settings-pad): the controller in use (its name and type) and that controller type's tuning —
 * layout, swap sticks, invert pitch / yaw, sensitivity, dead zone. Tuning is kept per type (Xbox-style, PlayStation,
 * Nintendo Switch, Steam Input, other), never per device: the pad's name is shown and nothing more. With no pad in
 * use a "Controller type" picker chooses whose tuning is shown. menuInput.js reports the pad in use through
 * setActivePadInfo(); when Settings opens with a pad in use, the Controls group is opened and this section comes
 * before the keyboard's, so it can be reached without a mouse.
 *
 * Gamepad buttons (in the same place): one row per action with two slots, as for the keys. A slot waits for the next
 * button that goes down on the pad (menuInput.js asks waitsForPadButton and gives it to takePadButton), and no menu
 * sees that press. A pad has few buttons, so one button never does two things: the action that had it gets the
 * button this slot had. The same button again clears the slot; Start and Esc cancel. The first change copies the
 * layout's buttons into the pilot's own (tuning `buttons`); the reset takes them away again.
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
 * The two sections are built the first time Settings is shown, not when the page loads: the start menu never shows
 * them, so their rows stay off the way to the first frame. Until then this module only keeps the pad that input.js
 * reports. The controls lists are made at load — the start menu shows them.
 *
 * All text is fixed or comes from keymap.js labels, the layout map and the pad's name, and is set as text, never as
 * markup. This module never imports input.js (input.js imports it).
 */
import { controls, onControlsChange, setControls } from '../controls/controls.js';
import { ACTIONS, DEFAULT_BINDINGS, MAX_CODES, PAD_ACTIONS, PAD_BINDABLE, PAD_FAMILIES, PAD_LIMITS } from '../controls/schema.js';
import { RESERVED, actionLabel, bindable, codeLabel, codeOf, conflicts } from '../controls/keymap.js';
import { inputMode, onInputModeChange, promptStyleNow } from '../controls/inputMode.js';
import { PAD_BUTTONS, padButtons } from '../controls/padLayouts.js';
import { glyph, styleFor } from '../controls/prompts.js';
import { onSettingChange, settings } from '../core/settings.js';
import { localize, onLanguage, tr } from '../core/i18n.js';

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
    const ace = firstKey('aceSpawn'), aceHunt = ace === UNBOUND ? UNBOUND : tr`Shift+${ace}`; // Shift with the ace key
    const sentence = [
        tr`${pair('pitchUp', 'pitchDown')} pitch`, tr`${pair('rollLeft', 'rollRight')} roll`, tr`${pair('yawLeft', 'yawRight')} yaw`,
        tr`${pair('throttleUp', 'throttleDown')} throttle`, tr`${firstKey('nitro')} nitro`, tr`${firstKey('fire')} gun`, tr`${firstKey('bomb')} bomb`, tr`${firstKey('missile')} missiles`,
        tr`${firstKey('flares')} flares`, tr`${firstKey('napalm')} napalm`, tr`${firstKey('laser')} laser`, tr`${firstKey('dayNight')} day/night`,
        tr`${firstKey('camera')} camera distance`, tr`${firstKey('radar')} radar range`, tr('Esc pause'),
        tr`${firstKey('mute')} mute`, tr`${aceHunt} Ace Hunt`, tr`${firstKey('bossSummon')} summon a boss`, tr`${firstKey('flightModel')} arcade / classic flight`, tr`${firstKey('copilot')} co-pilot`, tr`${firstKey('keyList')} show the keys`, tr`${firstKey('feedback')} give feedback`, tr`${firstKey('fullHud')} all panels / clean screen`,
    ].join(' · ');
    const lines = [
        tr`${pair('pitchUp', 'pitchDown')}: Pitch`, tr`${pair('rollLeft', 'rollRight')}: Roll`, tr`${pair('yawLeft', 'yawRight')}: Yaw`,
        tr`${pair('throttleUp', 'throttleDown')}: Increase/Decrease Speed` + tr` · ${firstKey('nitro')}: Nitro`, tr`${firstKey('fire')}: Shoot`,
        tr`${firstKey('bomb')}: Bomb · ${firstKey('napalm')}: Napalm`, tr`${firstKey('missile')}: Fire Missile (homing)`, tr`${firstKey('flares')}: Deploy Flares · ${firstKey('laser')}: Toggle Aiming Laser`,
        tr`${firstKey('flightModel')}: Arcade/Classic Flight · ${firstKey('keyList')}: Keys · ${firstKey('copilot')}: Co-pilot`,
        tr`${firstKey('mute')}: Mute · ${firstKey('dayNight')}: Day/Night`,
        tr`${firstKey('camera')}: Camera · ${firstKey('radar')}: Radar`, // one line with the bomb pair above: the panel has no spare height
        tr`${aceHunt}: Ace Hunt · ${ace}: Spawn Ace`,
        tr`${firstKey('bossSummon')}: Summon a boss now (Freaky mode is a quest story)`,
    ];
    for (const el of document.querySelectorAll('[data-controls-list="keyboard"]')) el.replaceChildren(make('b', { textContent: tr('Keyboard') }), `: ${sentence}`);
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
    const say = text => { message.textContent = tr(text); };

    /** Every slot shows its key (or — when it has none) and every conflict is marked; a waiting slot keeps its prompt. */
    function render() {
        const found = conflicts(controls().keys), notes = new Map();
        const note = (action, text) => notes.set(action, [...(notes.get(action) ?? []), text]);
        for (const { actions } of found) {
            if (actions.length > 1) for (const action of actions) note(action, tr`also: ${actions.filter(a => a !== action).map(actionLabel).join(', ')}`);
        }
        for (const { code, actions, debug } of found) {
            if (debug) for (const action of actions) note(action, tr`shadows the debug key ${keyLabel(code)}`);
        }
        for (const row of rows) {
            const codes = slotsOf(row.action), text = notes.get(row.action);
            row.slots.forEach((button, slot) => {
                if (capture?.button === button) return;
                const label = slot < codes.length ? keyLabel(codes[slot]) : UNBOUND;
                button.textContent = label;
                button.setAttribute('aria-label', tr`${actionLabel(row.action)}, key ${slot + 1}: ${slot < codes.length ? label : 'none'}`);
            });
            row.row.classList.toggle('ctl-conflict', !!text);
            row.note.textContent = text ? text.join(' · ') : '';
        }
        summary.dataset.conflicts = String(found.length);
        summary.textContent = found.length ? tr`${found.length} conflict${found.length > 1 ? 's' : ''} — see the marked rows` : '';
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
        button.textContent = tr('Press a key…');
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
        const code = codeOf(e); // a keyboard that sends no code binds by its printed key
        swallowKeyUp(code);
        const { action, slot } = capture, codes = slotsOf(action);
        if (e.key === 'Escape' || code === 'Escape') { endCapture(); return; }
        if (code === 'Backspace' || code === 'Delete') {
            endCapture();
            if (slot < codes.length) { codes.splice(slot, 1); store(action, codes); }
            return;
        }
        if (RESERVED.has(code)) { endCapture(MSG_RESERVED); return; }
        if (!bindable(code)) { endCapture(MSG_REFUSED); return; }
        if (slot < codes.length) codes[slot] = code; else codes.push(code);
        endCapture();
        store(action, codes.filter((code, i) => codes.indexOf(code) === i)); // one key once per action
    }
    /** The captured key's release must not activate the slot again (Space clicks a focused button on keyup). */
    function swallowKeyUp(code) {
        const onKeyUp = e => {
            if (codeOf(e) !== code) return;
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

// --- Settings → Controls → Gamepad ---
const FAMILY_NAMES = Object.freeze({ xbox: 'Xbox-style', playstation: 'PlayStation', switch: 'Nintendo Switch', steam: 'Steam Input / Steam Deck', generic: 'Other' });
const LAYOUT_NAMES = Object.freeze([['arcade', 'Arcade — left stick steers'], ['classic', 'Classic — right stick steers']]);
const MSG_NO_PAD = 'No controller detected — press a button on it';
const PAD_NAME_MAX = 60; // characters of a pad's name that are shown
let padInUse = null;     // { id, family, layout } of the pad in use (input.js setActivePadInfo), or null

/** Build the Gamepad section and return its render function (null without the Settings markup). */
function buildGamepadSection() {
    const host = document.getElementById('settings-pad');
    if (!host) return null;
    const control = (node, name) => { node.dataset.control = name; return node; };
    // a row is as wide as the group lets it be (the dialog's own rows have a minimum width)
    const row = (text, node) => { const label = make('label', {}, `${text} `, node); label.style.minWidth = node.style.minWidth = '0'; return label; };
    const options = entries => entries.map(([value, text]) => make('option', { value, textContent: text }));
    const range = (name, step) => control(make('input', { type: 'range', min: PAD_LIMITS[name][0], max: PAD_LIMITS[name][1], step }), `pad.${name}`);
    const check = name => control(make('input', { type: 'checkbox' }), `pad.${name}`);
    const line = attr => { const p = make('p', {}); p.dataset[attr] = ''; p.style.cssText = 'margin: 4px 0; font-size: 13px; text-align: left; overflow-wrap: anywhere;'; return p; };

    const name = line('padName'), type = line('padType');
    const familySelect = control(make('select', {}, ...options(PAD_FAMILIES.map(f => [f, FAMILY_NAMES[f]]))), 'pad.family');
    const familyRow = row('Controller type', familySelect);
    const note = line('padNote');
    note.textContent = 'A single Joy-Con uses its own compact layout.';
    const box = make('fieldset', { className: 'key-list tc-layout' }, make('legend', { textContent: 'Gamepad' }), name, type, familyRow,
        row('Layout', control(make('select', {}, ...options(LAYOUT_NAMES)), 'pad.layout')),
        row('Swap sticks', check('swapSticks')), row('Invert pitch', check('invertPitch')), row('Invert yaw', check('invertYaw')),
        row('Sensitivity', range('sensitivity', 0.05)), row('Dead zone', range('deadzone', 0.01)), note);
    host.append(box);
    const family = editedFamily, renderButtons = buildPadButtons(host);

    /** The pad's name and type, and the tuning and the buttons of the type being edited. */
    function render() {
        renderButtons();
        const f = family(), tune = controls().pad[f];
        // device text: cut short and set as text
        name.textContent = padInUse ? tr`Controller: ${String(padInUse.id).slice(0, PAD_NAME_MAX)}` : tr(MSG_NO_PAD);
        type.textContent = padInUse ? tr`Type: ${FAMILY_NAMES[f]}${padInUse.layout === 'joycon' ? ' — single Joy-Con, compact layout' : ''}` : '';
        type.hidden = !padInUse;
        familyRow.hidden = !!padInUse;
        familySelect.value = f;
        // on a Steam Deck's own controls both layouts steer with the right stick
        box.querySelector('[data-control="pad.layout"] option').textContent = tr(inputMode().deck && padInUse ? 'Arcade — right stick steers' : LAYOUT_NAMES[0][1]);
        for (const input of box.querySelectorAll('[data-control]')) {
            const key = input.dataset.control.slice(4); // after "pad."
            if (key === 'family') continue;
            if (input.type === 'checkbox') input.checked = tune[key]; else input.value = String(tune[key]);
        }
    }
    // Sliders report on 'input' while they move; a select may only report 'change'. A value that is already stored is skipped.
    const store = e => {
        const key = e.target.dataset?.control?.slice(4);
        if (!key) return;
        if (key === 'family') { if (PAD_FAMILIES.includes(e.target.value)) picked = e.target.value; render(); return; }
        const f = family(), value = e.target.type === 'checkbox' ? e.target.checked : e.target.tagName === 'SELECT' ? e.target.value : Number(e.target.value);
        if (controls().pad[f][key] === value) return;
        setControls({ pad: { [f]: { [key]: value } } });
    };
    box.addEventListener('input', store);
    box.addEventListener('change', store);
    return render;
}

// --- Settings → Controls → Gamepad buttons ---
const TWICE_MS = 150; // a Steam Deck in Desktop Mode types Enter for A and Esc for B besides: two reports this close are one press
let picked = PAD_FAMILIES[0]; // whose tuning is shown while no pad is in use
/** The controller type the fields edit: the pad in use, else the picked type. */
const editedFamily = () => padInUse?.family ?? picked;
let padWait = null; // { action, slot, button, family, at, take, end } while a slot waits for a button of the pad
/** Does a slot wait for a button? Then the pad drives no menu (menuInput.js). */
export const waitsForPadButton = () => padWait !== null;
/** A button of the pad in use went down while a slot waited (menuInput.js). */
export function takePadButton(index) {
    if (padWait && performance.now() - padWait.at > TWICE_MS) padWait.take(index); // sooner, it is the very press that chose the slot
}

/** Build the rows of a pad's buttons and return their render function. */
function buildPadButtons(host) {
    const message = make('p', { className: 'key-msg' }), about = make('p', { className: 'key-about' });
    message.setAttribute('role', 'status');
    const reset = make('button', { type: 'button', className: 'key-reset', textContent: 'Reset buttons to defaults' });
    reset.dataset.padReset = '';
    const rows = PAD_ACTIONS.map(action => {
        const slots = Array.from({ length: MAX_CODES }, (_, slot) => {
            const button = make('button', { type: 'button', className: 'key-slot' });
            button.dataset.padAction = action;
            button.dataset.padSlot = String(slot);
            return button;
        });
        return { action, slots, row: make('div', { className: 'key-row' }, make('span', { className: 'key-name', textContent: actionLabel(action) }), ...slots) };
    });
    const box = make('fieldset', { className: 'key-list' }, make('legend', { textContent: 'Gamepad buttons' }), about, ...rows.map(r => r.row), message, reset);
    host.append(box);

    const tuneOf = f => controls().pad[f];
    /** A button's name on the controller being edited. */
    const nameOf = index => {
        const f = editedFamily(), style = padInUse && inputMode().family === f ? promptStyleNow() : styleFor({ family: f, deck: f === 'steam' }, settings.promptStyle);
        return glyph(style, index) || UNBOUND;
    };
    /** The buttons as they are, as lists of their own that may be changed and stored. */
    const copyOf = f => { const now = padButtons(tuneOf(f).layout, tuneOf(f)); return Object.fromEntries(PAD_ACTIONS.map(action => [action, [...(now[action] ?? [])]])); };
    const store = (f, buttons) => setControls({ pad: { [f]: { buttons } } });

    /** The wait is over; `text` says how it went. */
    function end(text = '') {
        if (!padWait) return;
        const { button } = padWait;
        padWait = null;
        document.removeEventListener('keydown', onKey, true);
        button.removeEventListener('blur', endSoon);
        button.classList.remove('capturing');
        render();
        message.textContent = text;
    }
    /** … unless the pad's own report of the same press arrives in a moment (TWICE_MS). */
    function endSoon() { const mine = padWait; setTimeout(() => { if (padWait === mine) end(); }, TWICE_MS); }
    function clear(f, action, slot) {
        const buttons = copyOf(f);
        end();
        if (slot < buttons[action].length) { buttons[action].splice(slot, 1); store(f, buttons); }
    }
    function onKey(e) {
        if (box.closest('[hidden]')) { end(); return; } // Settings closed under the wait: the key is not ours
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.repeat || !padWait) return;
        if (e.key === 'Escape') endSoon();
        else if (e.key === 'Backspace' || e.key === 'Delete') clear(padWait.family, padWait.action, padWait.slot);
    }
    /** The one button a waiting slot gets. */
    function take(index) {
        const { action, slot, family: f } = padWait;
        if (PAD_BUTTONS.arcade.pause.includes(index)) { end(); return; }
        if (!PAD_BINDABLE.includes(index)) { end(tr("That button can't be used")); return; }
        const buttons = copyOf(f), mine = buttons[action], old = mine[slot];
        if (old === index) { clear(f, action, slot); return; }
        const loser = PAD_ACTIONS.find(a => a !== action && buttons[a].includes(index));
        for (const a of PAD_ACTIONS) if (a !== action) buttons[a] = buttons[a].flatMap(b => (b !== index ? [b] : a === loser && old !== undefined ? [old] : []));
        if (old === undefined) mine.push(index); else mine[slot] = index;
        buttons[action] = mine.filter((b, i) => mine.indexOf(b) === i); // one button once per action
        end();
        store(f, buttons);
        if (loser) message.textContent = buttons[loser].length ? tr`${actionLabel(loser)}: now ${buttons[loser].map(nameOf).join(' / ')}` : tr`${actionLabel(loser)}: no button now`;
    }
    box.addEventListener('click', e => {
        const button = e.target.closest?.('[data-pad-action]');
        if (button) {
            end();
            padWait = { action: button.dataset.padAction, slot: Number(button.dataset.padSlot), button, family: editedFamily(), at: performance.now(), take, end };
            button.classList.add('capturing');
            button.textContent = tr('Press a button…');
            button.focus(); // some browsers don't focus a clicked button; losing focus is what ends the wait
            button.addEventListener('blur', endSoon);
            document.addEventListener('keydown', onKey, true);
            message.textContent = tr`The same button again clears · ${nameOf(9)} cancels`;
        } else if (e.target.closest?.('[data-pad-reset]')) {
            end();
            store(editedFamily(), null);
            message.textContent = tr('Default buttons restored');
        }
    });
    new MutationObserver(() => { if (settingsDialog.hidden) end(); }).observe(settingsDialog, { attributes: true, attributeFilter: ['hidden'] });

    /** Every slot shows its button (or —); a waiting slot keeps its prompt. */
    function render() {
        const f = editedFamily(), now = padButtons(tuneOf(f).layout, tuneOf(f));
        box.hidden = padInUse?.layout === 'joycon'; // it keeps its own layout
        about.textContent = tr`Choose a field, then press a button on the controller. The D-pad changes the camera distance and the radar range where it has no action here. ${nameOf(9)} is always pause.`;
        for (const { action, slots } of rows) slots.forEach((button, slot) => {
            if (padWait?.button === button) return;
            const index = now[action]?.[slot], label = index === undefined ? UNBOUND : nameOf(index);
            button.textContent = label;
            button.setAttribute('aria-label', tr`${actionLabel(action)}, button ${slot + 1}: ${index === undefined ? 'none' : label}`);
        });
    }
    return render;
}

// --- Built when Settings is first shown ---
let renderKeys = null, renderPad = null; // each section's render function, once it is built
let built = false;
/** Build both sections, once, showing the bindings, the tuning and the pad as they are now. */
function buildSections() {
    if (built) return;
    built = true;
    renderKeys = buildKeyboardSection();
    renderPad = buildGamepadSection();
    renderKeys?.();
    renderPad?.();
    localize(settingsDialog);
}
const settingsDialog = document.getElementById('settings-dialog');
/** Settings was shown: the sections exist from now on; with a pad in use the Controls group is open, so the D-pad reaches the Gamepad section. */
function onSettingsShown() {
    if (settingsDialog.hidden) return;
    buildSections();
    const group = document.getElementById('settings-controls');
    if (padInUse && group) group.open = true;
    // With a pad in hand its own section is the nearer one: the keyboard's rows are not to be walked through first
    const keys = document.getElementById('settings-keys'), pad = document.getElementById('settings-pad');
    if (keys && pad) { if (padInUse) pad.after(keys); else keys.after(pad); }
}
if (settingsDialog) {
    new MutationObserver(onSettingsShown).observe(settingsDialog, { attributes: true, attributeFilter: ['hidden'] });
    onSettingsShown(); // a page that starts with Settings open
}
/**
 * The pad in use changed (input.js calls this; this module never imports input.js). Kept until the Gamepad section
 * is built, shown at once when it is.
 * @param {{ id: string, family: string, layout: string } | null} info null = no pad connected
 */
export function setActivePadInfo(info) {
    padInUse = info && PAD_FAMILIES.includes(info.family) ? { id: info.id, family: info.family, layout: info.layout } : null;
    if (padWait && (padWait.family !== editedFamily() || padInUse?.layout === 'joycon')) padWait.end(); // another controller took over
    renderPad?.();
}
/** The bindings, the tuning or the labels changed: the rows and the fields (once built) and the lists follow. */
function renderAll() {
    renderKeys?.();
    renderPad?.();
    renderControlsLists();
}
onControlsChange(renderAll);
onLanguage(renderAll);
onInputModeChange(() => renderPad?.()); // another pad: other button names
onSettingChange(key => { if (key === 'promptStyle') renderPad?.(); });
renderAll();
// The printed letters, asked for once; a browser without a layout map (or one that refuses) keeps the built-in labels
try {
    navigator.keyboard?.getLayoutMap?.().then(map => { layoutMap = map; renderAll(); }, () => {});
} catch { /* built-in labels */ }
