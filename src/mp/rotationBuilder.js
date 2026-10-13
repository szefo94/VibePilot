/**
 * The rotation builder (MATCH-05, D-34): a two-step dialog that arranges a rotation room's steps as blocks.
 *
 *   Step 1  the blocks     the chosen modes in order, one row each — ◀ moves a block up, ▶ down, ✕ removes it — and a palette of
 *                          the modes that can be added (+ Team deathmatch, + Capture the flag, + Co-op; MAX_STEPS in all)
 *   Step 2  the rules      a fieldset for every block with that mode's own rule fields (rooms.js ruleControls: the Create-room
 *                          form's markup), then 'Create & join'
 *
 * openRotationBuilder({ caps }) → Promise<[{ mode, rules }] | null>: the steps with their rules in the wire form
 * (rotation.js encodeRotation takes them as they are), or null when the creator cancelled. The server decides what a list means
 * (rotation.js cleanRotation, T-04-38): the clamps here are for comfort.
 *
 * Everything is a real <button>, <input> or <select> in a `.menu-screen` dialog, so a gamepad (D-pad up / down moves the focus,
 * left / right adjusts a number or a select, confirm clicks, back is Esc), a keyboard and a touch screen all work with no further
 * code (game/session.js menuNavigate / menuActivate / menuBack / menuAdjust). Pointer drag is an enhancement on top: a block's
 * grip (`.rot-grip`) can be dragged — pointer events with pointer capture, never HTML5 drag-and-drop, which has no touch and no
 * pad — to another place in the list; the buttons never depend on it. A drag that ends any way (up, cancel, the dialog closing)
 * lets go of the pointer: a stuck capture would swallow the screen's input (T-04-39).
 * Player-facing text is set through textContent; innerHTML only builds the static skeleton.
 */
import { MODES } from '../net/protocol.js';
import { DEFAULT_ROTATION, MAX_STEPS, STEP_MODES } from '../net/rotation.js';
import { ruleControls } from './rooms.js';

const TEAM_STRIPE = Object.freeze({ tdm: '#ff6b6b', ctf: '#ffd24d', coop: '#5fd97a' }); // a block's stripe, so a mode is known at a glance
const HINT = 'Arrange the modes · D-pad moves, ◀ ▶ reorder, ✕ removes · Next sets the rules';

/** The mode a block shows: its label (the MODES row's own). */
const labelOf = mode => MODES[mode]?.label ?? mode;

/**
 * Open the builder over the room picker. `initial`: the steps to start from ([{ mode }]; the default rotation). Resolves with the
 * steps, or null when cancelled (Cancel, Esc in the first step, the pad's back).
 */
export function openRotationBuilder({ caps, initial = DEFAULT_ROTATION } = {}) {
    return new Promise(done => {
        const covered = [...document.querySelectorAll('#mp-rooms')].filter(el => !el.inert);
        const returnFocus = document.activeElement;
        for (const el of covered) { el.inert = true; el.style.visibility = 'hidden'; }

        const blocks = initial.filter(s => STEP_MODES.includes(s?.mode)).slice(0, MAX_STEPS).map(s => ({ mode: s.mode }));
        let step = 1, sets = [], drag = null;

        const dialog = document.createElement('div');
        dialog.id = 'mp-rot'; dialog.className = 'menu-screen';
        dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', 'mp-rot-title');
        dialog.innerHTML = '<h2 id="mp-rot-title"></h2><p class="menu-sub rot-hint"></p><div class="rot-body"></div><div class="menu-buttons menu-row rot-buttons"></div>';
        const title = dialog.querySelector('#mp-rot-title'), hint = dialog.querySelector('.rot-hint'), body = dialog.querySelector('.rot-body'), buttons = dialog.querySelector('.rot-buttons');

        const button = (text, cls, onClick) => {
            const b = document.createElement('button');
            b.type = 'button'; b.className = cls; b.textContent = text;
            if (onClick) b.addEventListener('click', onClick);
            return b;
        };

        // --- Drag (an enhancement): the grip follows the pointer; the block drops at the slot nearest its middle ---
        let ended = false;
        const endDrag = (commit) => {
            if (!drag) return;
            const { item, grip, pointerId, from, to } = drag;
            drag = null;
            try { grip.releasePointerCapture(pointerId); } catch { /* already released */ }
            item.classList.remove('dragging'); item.style.transform = '';
            for (const li of body.querySelectorAll('.rot-item')) li.classList.remove('rot-over');
            if (commit && to !== from) { const [moved] = blocks.splice(from, 1); blocks.splice(to, 0, moved); renderBlocks([to, 'block']); }
        };
        const startDrag = (e, i, item) => {
            if (drag || (e.button !== undefined && e.button !== 0)) return;
            e.preventDefault();
            const grip = e.currentTarget;
            grip.setPointerCapture(e.pointerId);
            const items = [...body.querySelectorAll('.rot-item')], mids = items.map(li => { const r = li.getBoundingClientRect(); return r.top + r.height / 2; });
            drag = { item, grip, pointerId: e.pointerId, from: i, to: i, startY: e.clientY, mids };
            item.classList.add('dragging');
        };
        const moveDrag = e => {
            if (!drag || e.pointerId !== drag.pointerId) return;
            const dy = e.clientY - drag.startY, centre = drag.mids[drag.from] + dy;
            drag.item.style.transform = `translateY(${Math.round(dy)}px)`;
            let best = 0;
            drag.mids.forEach((m, k) => { if (Math.abs(m - centre) < Math.abs(drag.mids[best] - centre)) best = k; });
            drag.to = best;
            body.querySelectorAll('.rot-item').forEach((li, k) => li.classList.toggle('rot-over', k === best && best !== drag.from));
        };

        // --- Step 1: the blocks ---
        /** Draw the list and the palette; `focus`: [index, 'up' | 'down' | 'del' | 'block'] — the control that keeps the focus after a change. */
        function renderBlocks(focus = null) {
            const list = document.createElement('ol'), palette = document.createElement('div');
            list.className = 'rot-blocks'; list.setAttribute('aria-label', 'Rotation order');
            palette.className = 'rot-palette'; palette.setAttribute('role', 'group'); palette.setAttribute('aria-label', 'Add a mode');
            blocks.forEach((b, i) => {
                const item = document.createElement('li'), grip = document.createElement('span');
                item.className = 'rot-item'; item.style.setProperty('--stripe', TEAM_STRIPE[b.mode] ?? '#cfd8dc');
                grip.className = 'rot-grip'; grip.setAttribute('aria-hidden', 'true'); grip.textContent = '⋮⋮';
                grip.addEventListener('pointerdown', e => startDrag(e, i, item));
                grip.addEventListener('pointermove', moveDrag);
                grip.addEventListener('pointerup', () => endDrag(true));
                grip.addEventListener('pointercancel', () => endDrag(false));
                const block = button(`${i + 1}. ${labelOf(b.mode)}`, 'rot-block');
                const up = button('◀', 'rot-up', () => move(i, i - 1, 'up')), down = button('▶', 'rot-down', () => move(i, i + 1, 'down')), del = button('✕', 'rot-del', () => remove(i));
                up.setAttribute('aria-label', `Move ${labelOf(b.mode)} up`); down.setAttribute('aria-label', `Move ${labelOf(b.mode)} down`); del.setAttribute('aria-label', `Remove ${labelOf(b.mode)}`);
                up.disabled = i === 0; down.disabled = i === blocks.length - 1;
                item.append(grip, block, up, down, del);
                list.append(item);
            });
            for (const mode of STEP_MODES) {
                const add = button(`+ ${labelOf(mode)}`, 'rot-add', () => addBlock(mode));
                add.dataset.mode = mode; add.disabled = blocks.length >= MAX_STEPS;
                palette.append(add);
            }
            body.replaceChildren(list, palette);
            next.disabled = blocks.length === 0;
            if (focus) {
                const [i, kind] = focus, item = body.querySelectorAll('.rot-item')[Math.min(i, blocks.length - 1)];
                const target = item?.querySelector(`.rot-${kind}:not(:disabled)`) ?? item?.querySelector('.rot-down:not(:disabled), .rot-up:not(:disabled), .rot-block') ?? body.querySelector('.rot-add:not(:disabled)') ?? next;
                target.focus();
            }
        }
        function move(i, to, kind) {
            if (to < 0 || to >= blocks.length) return;
            const [moved] = blocks.splice(i, 1);
            blocks.splice(to, 0, moved);
            renderBlocks([to, kind]);
        }
        function remove(i) { blocks.splice(i, 1); renderBlocks([i, 'del']); }
        function addBlock(mode) {
            if (blocks.length >= MAX_STEPS) return;
            blocks.push({ mode });
            renderBlocks();
            body.querySelector(`.rot-add[data-mode="${mode}"]:not(:disabled)`)?.focus(); // the pad stays on the palette: another one is one press away
            if (!document.activeElement || document.activeElement === document.body) body.querySelector('.rot-add:not(:disabled)')?.focus();
        }

        // --- Step 2: each block's rules ---
        function renderRules() {
            // a capture-the-flag block's set has the Map field; read() returns it as the index in MODES.ctf.maps (a number), so encodeRotation writes the fifth number, never a name
            sets = blocks.map(b => ruleControls(b.mode, caps));
            const wrap = document.createElement('div');
            wrap.className = 'rot-rules';
            blocks.forEach((b, i) => {
                const fs = document.createElement('fieldset'), legend = document.createElement('legend');
                fs.className = 'rot-fs'; fs.dataset.mode = b.mode; fs.style.setProperty('--stripe', TEAM_STRIPE[b.mode] ?? '#cfd8dc');
                legend.textContent = `${i + 1}. ${labelOf(b.mode)}`;
                fs.append(legend, ...sets[i].fields);
                wrap.append(fs);
            });
            body.replaceChildren(wrap);
        }

        const cancel = button('Cancel', 'rot-cancel', () => close(null));
        const next = button('Next', 'rot-next', () => show(2));
        const back = button('Back', 'rot-back', () => show(1));
        const create = button('Create & join', 'rot-create', () => close(blocks.map((b, i) => ({ mode: b.mode, rules: sets[i].read() }))));
        /** Show step 1 (the blocks) or step 2 (the rules). */
        function show(n) {
            step = n;
            title.textContent = n === 1 ? 'Arrange the rotation' : 'Set each mode\'s rules';
            hint.textContent = n === 1 ? HINT : 'The room plays them in this order, round and round · each block has its own rules';
            buttons.replaceChildren(...(n === 1 ? [cancel, next] : [back, create]));
            if (n === 1) { renderBlocks(); (body.querySelector('.rot-block') ?? body.querySelector('.rot-add:not(:disabled)'))?.focus(); }
            else { renderRules(); body.querySelector('input, select')?.focus(); }
        }

        function close(result) {
            if (ended) return;
            ended = true;
            endDrag(false);
            dialog.remove();
            for (const el of covered) { el.inert = false; el.style.visibility = ''; }
            if (returnFocus?.isConnected) returnFocus.focus();
            done(result);
        }
        // Typing must not reach game shortcuts. Esc (the pad's back too): from the rules one step back, from the blocks out
        dialog.addEventListener('keydown', e => {
            e.stopPropagation();
            if (e.key === 'Escape') { if (step === 2) show(1); else close(null); }
        });
        document.body.appendChild(dialog);
        show(1);
    });
}
