/**
 * A touch screen: what the start menu needs to know of it. The overlay itself (ui/touch.js) comes with the game and hears through onTouch.
 *
 * On for touch-first devices (coarse pointer) at load, on anything else (a touch-screen laptop) at the first touch. Then <body> has the
 * class touch, mouse steering is off for this page (taps would move the steering cursor; the saved choice is untouched), Settings has its
 * Touch controls, and a first launch is offered the phone presets (ui/presetChooser.js).
 */
import { fitTouchSize } from '../controls/assist.js';
import { controls, onControlsChange, setControls, touchPreset, touchTune } from '../controls/controls.js';
import { TOUCH_LIMITS, TOUCH_PRESETS } from '../controls/schema.js';
import { tr } from '../core/i18n.js';
import { onSettingChange, overrideForSession, setSetting, settings } from '../core/settings.js';
import { askMotion, motionNeedsTap } from './motion.js';
import { maybeOfferChooser } from './presetChooser.js';

// Wheel directions, in the order of settings.touchWheels
export const SLOTS = [['left', 'y', 'Left wheel ↕'], ['left', 'x', 'Left wheel ↔'], ['right', 'y', 'Right wheel ↕'], ['right', 'x', 'Right wheel ↔']];
export const AXES = { pitch: 'Pitch', yaw: 'Yaw', roll: 'Roll', throttle: 'Throttle' };
/** Which axis is on each of SLOTS. */
export const wheelMap = () => settings.touchWheels.split(',');
// Settings → Touch controls: the preset names, and the sliders as [data-control name, label, step]. The names are
// what the probes and the settings audit select on; the part after 'touch.' is the tune key (limits: schema.js TOUCH_LIMITS)
const PRESET_NAMES = { arcade: 'Arcade stick', tilt: 'Tilt', pro: 'Pro dual-wheels', hybrid: 'Hybrid' };
const TUNE_SLIDERS = [['touch.sensitivity', 'Sensitivity', 0.05], ['touch.deadzone', 'Dead zone', 0.01], ['touch.size', 'Button size', 0.05], ['touch.opacity', 'Opacity', 0.05]];
const tuneKey = name => name.slice('touch.'.length);
export const needsTilt = preset => preset === 'tilt' || preset === 'hybrid';

let on = false;
const waiting = [];
/** Runs `fn` once there is a touch screen: at once, or at the first touch. */
export function onTouch(fn) { if (on) fn(); else waiting.push(fn); }

/**
 * Settings → Touch controls (touch devices only): the preset, the saved preset's sensitivity, dead zone, invert
 * pitch, button size and opacity, and — for the Pro wheels — four pickers that put an axis on a wheel direction
 * (picking one swaps it with the direction that had it). Every change is stored at once (controls/controls.js;
 * the wheel directions stay a device setting) and the overlay follows on the next frame. Fixed text only, set
 * with textContent.
 */
function buildTouchSettings() {
    const dialog = document.getElementById('settings-dialog');
    if (!dialog) return;
    const make = (tag, props, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
    const row = (text, control) => make('label', {}, `${text} `, control);
    const control = (node, name) => { node.dataset.control = name; return node; };
    const options = entries => entries.map(([value, text]) => make('option', { value, textContent: text }));

    const presetSelect = control(make('select', {}, ...options(TOUCH_PRESETS.map(p => [p, PRESET_NAMES[p]]))), 'touch.preset');
    const sliders = Object.fromEntries(TUNE_SLIDERS.map(([name, label, step]) => {
        const [min, max] = TOUCH_LIMITS[tuneKey(name)];
        return [tuneKey(name), row(label, control(make('input', { type: 'range', min, max, step }), name))];
    }));
    const invert = row('Invert pitch', control(make('input', { type: 'checkbox' }), 'touch.invert'));
    const wheelPickers = make('div', { className: 'tc-wheel-slots' }, ...SLOTS.map(([, , label], i) => {
        const select = make('select', {}, ...options(Object.entries(AXES)));
        select.dataset.wheelSlot = String(i);
        return row(label, select);
    }));
    const tankAim = make('select', {}, ...options([['auto', 'Snap to the target'], ['stick', 'Second stick']]));
    tankAim.dataset.touchSetting = 'tankAim';
    tankAim.addEventListener('change', () => setSetting('tankAim', tankAim.value));
    // Says so when this screen cannot hold the chosen size (fitTouchSize): the slider keeps the choice, the overlay draws less
    const sizeNote = make('p', { className: 'menu-hint', hidden: true });
    const fits = () => {
        const chosen = touchTune(touchPreset()).size, drawn = fitTouchSize(chosen, window.innerWidth, window.innerHeight);
        sizeNote.hidden = drawn >= chosen;
        sizeNote.textContent = drawn < chosen ? tr`Button size ${chosen} is drawn at ${drawn} on this screen — it is the most that fits beside the other controls` : '';
    };
    window.addEventListener('resize', fits); window.addEventListener('orientationchange', fits);
    const box = make('fieldset', { className: 'tc-layout' }, make('legend', { textContent: 'Touch controls' }),
        row('Preset', presetSelect), sliders.sensitivity, sliders.deadzone, invert, sliders.size, sizeNote, sliders.opacity, row('Tank turret and mortar', tankAim), wheelPickers);
    // First in the Controls group, which starts open on a touch device (it is what a phone player comes here for)
    const group = dialog.querySelector('#settings-controls');
    if (group) { group.querySelector('summary')?.after(box); group.open = true; } else dialog.querySelector('.menu-buttons')?.before(box);

    /** The fields show the saved preset (the Arcade stick while none is chosen) and its tuning. */
    const sync = () => {
        const preset = touchPreset(), tune = touchTune(preset), map = wheelMap();
        presetSelect.value = preset;
        for (const input of box.querySelectorAll('input[data-control]')) {
            const key = tuneKey(input.dataset.control);
            if (input.type === 'checkbox') input.checked = tune[key]; else input.value = String(tune[key]);
        }
        tankAim.value = settings.tankAim;
        wheelPickers.hidden = preset !== 'pro';
        wheelPickers.querySelectorAll('select').forEach((s, i) => { s.value = map[i]; });
        fits();
    };
    // Sliders report on 'input' while they move; a select may only report 'change'. A value that is already stored is skipped.
    const store = e => {
        const name = e.target.dataset?.control;
        if (!name) return;
        const key = tuneKey(name);
        if (key === 'preset') {
            const preset = e.target.value;
            if (preset === controls().touch.preset) return;
            if (needsTilt(preset) && motionNeedsTap()) askMotion(); // first, inside this gesture (ui/motion.js)
            setControls({ touch: { preset } });
            return;
        }
        const preset = touchPreset(), value = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value);
        if (touchTune(preset)[key] !== value) setControls({ touch: { tune: { [preset]: { [key]: value } } } });
    };
    box.addEventListener('input', store);
    box.addEventListener('change', store);
    box.addEventListener('change', e => {
        if (!('wheelSlot' in e.target.dataset)) return;
        const i = Number(e.target.dataset.wheelSlot), map = wheelMap(), j = map.indexOf(e.target.value);
        [map[i], map[j]] = [map[j], map[i]];
        setSetting('touchWheels', map.join());
    });
    onSettingChange(key => { if (key === 'touchWheels' || key === 'tankAim') sync(); });
    onControlsChange(sync);
    sync();
}

const touchFirst = matchMedia('(pointer: coarse)').matches;
function enable() {
    if (on) return;
    on = true;
    document.body.classList.add('touch');
    overrideForSession('mouseSteering', false);
    buildTouchSettings();
    for (const fn of waiting.splice(0)) fn();
    // The first-launch chooser: once the menu is up, and on touch-first devices only, so that the tap that woke all this on a laptop
    // can't land on a card
    if (touchFirst) requestAnimationFrame(() => maybeOfferChooser());
}
if (touchFirst) enable();
else window.addEventListener('touchstart', enable, { once: true, passive: true });
