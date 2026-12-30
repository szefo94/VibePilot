/**
 * Hints that follow the input in use (controls/inputMode.js) and the button names of the controller in use
 * (controls/prompts.js; Settings → Button prompts overrides the guess):
 *   [data-prompts="pause" | "settings" | "start"]   a menu's hint line — keyboard keys, pad buttons or "tap"
 *   [data-controls-list="gamepad"]                  the start menu's Gamepad line: the layout the pad in use flies,
 *                                                   with its button names (Arcade until a pad has been used)
 *   [data-controls-list="touch"]                    the start menu's Touch line: the phone preset in use
 *   .pad-hint                                       while a gamepad is in use, one line under the hint of every open
 *                                                   dialog that has no data-prompts hint of its own — the Hangar, the
 *                                                   phone chooser, multiplayer's dialogs — saying which buttons go
 *                                                   back, move and select
 * (The Keyboard line and the in-flight Controls panel are ui/controlsSettings.js's.)
 * Everything is re-rendered when the input in use changes, when Button prompts or the controls change, and when a
 * dialog is added to the page. All text comes from the fixed tables in controls/prompts.js and is set as text,
 * never as markup. Imported by input.js; no src/mp or src/net import — multiplayer's dialogs are found as what
 * they are, .menu-screen dialogs.
 */
import { inputMode, onInputModeChange, promptStyleNow } from '../controls/inputMode.js';
import { padButtons } from '../controls/padLayouts.js';
import { menuHint, padControlsLine, touchControlsLine } from '../controls/prompts.js';
import { controls, onControlsChange, touchPreset } from '../controls/controls.js';
import { onLanguage, tr } from '../core/i18n.js';
import { onSettingChange } from '../core/settings.js';
import { layoutMap, onLayoutMap } from '../controls/layoutLabel.js';

const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
/** "<b>Label</b>: sentence" as nodes (the look of the Keyboard line), touched only when the sentence changed. */
function setLine(el, label, sentence) {
    if (el.dataset.line === sentence) return;
    el.dataset.line = sentence;
    el.replaceChildren(Object.assign(document.createElement('b'), { textContent: label }), `: ${sentence}`);
}

/** The layout the pad used last really flies: its own compact one for a single Joy-Con, else its type's saved layout. */
function padLayout(mode) {
    if (mode.family === null) return 'arcade'; // no pad used yet: the default layout
    if (mode.single) return 'joycon';
    return Object.hasOwn(controls().pad, mode.family) ? controls().pad[mode.family].layout : 'arcade';
}

/** Open dialogs with no hint of their own get (or lose) the gamepad line. */
function renderPadHints(mode, style) {
    const text = mode.kind === 'pad' ? menuHint('dialog', 'pad', style) : '';
    for (const dialog of document.querySelectorAll('.menu-screen[role="dialog"]')) {
        let hint = dialog.querySelector(':scope > .pad-hint');
        if (!text || dialog.querySelector('[data-prompts]')) { hint?.remove(); continue; }
        if (!hint) {
            hint = document.createElement('div');
            hint.className = 'menu-hint pad-hint';
            const own = [...dialog.querySelectorAll(':scope > .menu-hint')].pop(); // under the dialog's own hint
            if (own) own.after(hint); else dialog.append(hint);
        }
        setText(hint, text);
    }
}

function render() {
    const mode = inputMode(), style = promptStyleNow(), layout = padLayout(mode), buttons = padButtons(layout, controls().pad[mode.family]);
    for (const el of document.querySelectorAll('[data-prompts]')) setText(el, menuHint(el.dataset.prompts, mode.kind, style, { layoutMap: layoutMap() }));
    for (const el of document.querySelectorAll('[data-controls-list="gamepad"]')) setLine(el, tr('Gamepad'), padControlsLine(layout, style, mode.deck && controls().pad[mode.family]?.swapSticks !== true, buttons));
    for (const el of document.querySelectorAll('[data-controls-list="touch"]')) setLine(el, tr('Touch'), touchControlsLine(touchPreset()));
    renderPadHints(mode, style);
}

onInputModeChange(render);
onLayoutMap(render); // the keyboard's layout map answered: the keys are named as printed
onSettingChange(key => { if (key === 'promptStyle') render(); });
onLanguage(render);
onControlsChange(render); // another layout for this pad's type, another phone preset
// A dialog opened (the Hangar, the chooser, a multiplayer dialog are added to <body>): it gets its line at once
new MutationObserver(records => {
    if (records.some(r => [...r.addedNodes].some(n => n.nodeType === 1 && n.matches('.menu-screen[role="dialog"]')))) render();
}).observe(document.body, { childList: true });
render();
