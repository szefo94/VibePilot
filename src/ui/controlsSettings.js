/**
 * Settings → Controls (index.html #settings-controls). Keyboard section (#settings-keys): one row per action with
 * its two key slots; a click on a slot waits for the next key press and binds that physical key
 * (KeyboardEvent.code) to the slot. Bindings are stored with the pilot (controls/controls.js), apply at once and
 * travel in the career's export code. The gamepad section (#settings-pad) is filled by the gamepad plan.
 *
 * While a slot waits for a key, one capture-phase listener on `document` takes the next keydown and stops it there
 * (preventDefault + stopImmediatePropagation), so neither a game shortcut nor the dialog's own Esc sees it:
 *   Esc cancels · Backspace / Delete clears the slot · Enter, Tab and Esc can never be bound · auto-repeat is ignored
 * Waiting ends after one key, when the slot loses focus, or when Settings closes.
 *
 * All text is fixed or comes from keymap.js labels and is set with textContent. This module never imports
 * input.js (input.js imports it).
 */
import { controls, onControlsChange, setControls } from '../controls/controls.js';
import { ACTIONS, DEFAULT_BINDINGS, MAX_CODES } from '../controls/schema.js';
import { RESERVED, actionLabel, bindable, codeLabel } from '../controls/keymap.js';

const UNBOUND = '—';
const MSG_CAPTURE = 'Esc cancels · Backspace clears';
const MSG_RESERVED = 'Enter, Tab and Esc are reserved';
const MSG_REFUSED = "That key can't be bound";

const make = (tag, props, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
/** An action's keys as the slots show them: stored codes that may be bound, at most MAX_CODES. */
const slotsOf = action => controls().keys[action].filter(bindable).slice(0, MAX_CODES);
const keyLabel = code => codeLabel(code);

/** Build the Keyboard section. Returns nothing; without the Settings markup it does nothing. */
function buildKeyboardSection() {
    const host = document.getElementById('settings-keys'), dialog = document.getElementById('settings-dialog');
    if (!host || !dialog) return;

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
        const row = make('div', { className: 'key-row' }, make('span', { className: 'key-name', textContent: actionLabel(action) }), ...slots);
        row.dataset.keyRow = action;
        return { action, row, slots };
    });
    host.append(make('fieldset', { className: 'key-list' }, make('legend', { textContent: 'Keyboard' }), ...rows.map(r => r.row), message, reset));

    let capture = null; // { action, slot, button } while a slot waits for a key
    const say = text => { message.textContent = text; };

    /** Every slot shows its key (or — when it has none); the slot that is waiting keeps its prompt. */
    function render() {
        for (const { action, slots } of rows) {
            const codes = slotsOf(action);
            slots.forEach((button, slot) => {
                if (capture?.button === button) return;
                const label = slot < codes.length ? keyLabel(codes[slot]) : UNBOUND;
                button.textContent = label;
                button.setAttribute('aria-label', `${actionLabel(action)}, key ${slot + 1}: ${slot < codes.length ? label : 'none'}`);
            });
        }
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
    onControlsChange(render);
    render();
}

buildKeyboardSection();
