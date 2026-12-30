/**
 * What the co-pilot shows (player/copilot), just under the middle of the screen where the eyes are anyway:
 *   the big key     the one to press now, with what it does; on a phone it is a button itself
 *   the small keys  the other weapons that would do something, and the keys that take the gun over
 *   the card        over the big key while time stands still: what is new and why
 *   the lock        four corners that close in on what the aim has snapped to
 * Keys are named as the input in use names them (controls/inputMode.js). One line under it says who steers.
 */
import { playUi } from '../audio.js';
import { tryDeployFlares, tryDropBomb, tryFireMissile } from '../combat/weapons.js';
import { controls } from '../controls/controls.js';
import { inputMode, promptStyleNow } from '../controls/inputMode.js';
import { withKeys } from '../controls/keyNames.js';
import { bindable, codeLabel } from '../controls/keymap.js';
import { layoutMap } from '../controls/layoutLabel.js';
import { PAD_BUTTONS } from '../controls/padLayouts.js';
import { glyph } from '../controls/prompts.js';
import { tr } from '../core/i18n.js';
import { camera } from '../core/scene.js';
import { onHook } from '../game/hooks.js';
import { kids } from '../game/kids.js';
import { keys } from '../input.js';
import { copilot, helps } from '../player/copilot/mode.js';
import { hand, labelOf, loaded, plan } from '../player/copilot/plan.js';
import { goOn, stopped } from '../player/copilot/time.js';
import { vehicle } from '../player/vehicle.js';
import { state } from '../state.js';
import { controlLines } from './firstFlightHint.js';
import { canSay, hush, say } from './readAloud.js';

const met = new Set(); // whose controls a child has been told
const make = (tag, className, ...kids) => { const el = document.createElement(tag); el.className = className; el.append(...kids); return el; };
const chip = (className, tag = 'div') => { const key = make('kbd', ''), what = make('span', ''); const el = make(tag, className, key, what); return { el, key, what }; };
const text = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const title = make('b', ''), why = make('span', ''), how = make('ul', 'cp-how'), aloud = Object.assign(make('button', 'cp-say', '🔊'), { type: 'button', tabIndex: -1 }), card = make('div', 'cp-card', title, why, how, aloud), big = chip('cp-big'), small = [chip('cp-small'), chip('cp-small'), chip('cp-small')], row = make('div', 'cp-row', ...small.map(c => c.el)), who = make('div', 'cp-who');
const hud = Object.assign(make('div', '', card, big.el, row, who), { id: 'copilot-hud', hidden: true }), lock = Object.assign(make('div', '', ...[0, 1, 2, 3].map(() => make('i', ''))), { id: 'copilot-lock', hidden: true });
card.setAttribute('role', 'status'); card.setAttribute('aria-live', 'polite');
document.body.append(hud, lock);

// On a phone the keys are buttons
const TAP = { missile: tryFireMissile, bomb: tryDropBomb, flares: tryDeployFlares };
const release = () => { keys.fire = false; };
big.el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; e.preventDefault(); e.stopPropagation(); big.el.setPointerCapture?.(e.pointerId); keys.fire = true; });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) big.el.addEventListener(type, release);
for (const c of small) c.el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; e.preventDefault(); e.stopPropagation(); TAP[c.action]?.(); });
card.addEventListener('pointerdown', () => goOn());
const tell = () => say(`${title.textContent}. ${why.textContent.replace(/[[\]]/g, '')}`);
aloud.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); tell(); }); // (read again, not gone on)
/** What a child is told about the controls: how to steer and how to shoot, no more (two things at once are the limit at eight). */
function twoKeys() {
    if (vehicle()) {
        const lines = controlLines(), rows = vehicle().keys.map(r => r[0]), fire = rows.indexOf('fire');
        return inputMode().kind === 'kbm' && fire > 0 && /throttleUp.*yawLeft/.test(rows[0]) ? [lines[0], lines[fire]] : lines.slice(0, 2); // (a line for every row, in their order)
    }
    const mode = inputMode(), way = mode.kind, right = mode.deck && controls().pad[mode.family]?.swapSticks !== true;
    const stick = { touch: 'Left stick: you steer', pad: right ? 'Right stick: you steer' : 'Left stick: you steer' }[way] ?? `${['pitchUp', 'pitchDown', 'rollLeft', 'rollRight'].map(keyOf).join(' ')}: ${tr('you steer')}`;
    return [tr(stick), `${way === 'touch' ? tr('GUN') : keyOf('fire')}: ${tr('you shoot')}`];
}
/** A new card, for a child: read out, and with a vehicle's first one what its keys do. */
function forKids() {
    const id = vehicle()?.id ?? 'plane', lines = met.has(id) ? [] : twoKeys(); met.add(id);
    how.replaceChildren(...lines.map(line => make('li', '', line))); how.hidden = !lines.length; aloud.setAttribute('aria-label', tr('Read it to me')); aloud.hidden = !canSay(); tell();
}

/** The name of the key, button or finger that does `action` just now. */
function keyOf(action) {
    const mode = inputMode();
    if (mode.kind === 'pad') {
        const layout = mode.single ? 'joycon' : controls().pad[mode.family]?.layout ?? 'arcade'; if (action === 'aim') return tr('right stick');
        return glyph(promptStyleNow(), action === 'fire' ? (layout === 'joycon' ? 5 : 7) : PAD_BUTTONS[layout][action]?.[0]);
    }
    if (mode.kind === 'touch') return action === 'aim' ? '☝' : '👆';
    if (action === 'aim') return '← ↑ ↓ →';
    const code = controls().keys[action]?.find(bindable); return code ? codeLabel(code, layoutMap()) : '—';
}

let snapped = -1, was = '';
const _p = new THREE.Vector3();
function drawLock() {
    lock.hidden = !plan.foe || !plan.seen; if (lock.hidden) { snapped = -1; return; }
    _p.copy(plan.at).project(camera); if (_p.z > 1 || Math.abs(_p.x) > 1.1 || Math.abs(_p.y) > 1.1) { lock.hidden = true; return; }
    if (snapped !== plan.snappedAt) { snapped = plan.snappedAt; lock.classList.remove('snap'); void lock.offsetWidth; lock.classList.add('snap'); }
    const size = Math.max(34, Math.min(120, 9000 / Math.max(60, camera.position.distanceTo(plan.at))));
    lock.style.width = lock.style.height = `${size.toFixed(0)}px`; lock.style.transform = `translate(${((_p.x + 1) / 2 * innerWidth - size / 2).toFixed(1)}px, ${((1 - _p.y) / 2 * innerHeight - size / 2).toFixed(1)}px)`;
}

onHook('frame', () => {
    const on = copilot(); document.body.classList.toggle('copilot', !!on);
    const halt = stopped(), { act } = plan;
    hud.hidden = (on ? !plan.brief : !halt) || state._playerDown || state.isGameOver || state.awaitingStart || state.isPaused;
    if (hud.hidden) { lock.hidden = true; document.body.classList.remove('copilot-halt'); return; } drawLock();
    card.hidden = !halt; hud.classList.toggle('halt', !!halt); document.body.classList.toggle('copilot-halt', !!halt);
    if (halt) { text(title, tr(halt.title)); text(why, withKeys(tr(halt.why ?? ''))); if (was !== halt.title) { playUi('open'); if (kids()) forKids(); else how.hidden = aloud.hidden = true; } } else if (was) hush();
    was = halt?.title ?? '';
    // The big key
    big.el.hidden = !act && !halt; big.el.classList.toggle('go', !!halt?.ready || (!!act?.ready && act.action !== 'boost')); big.el.classList.toggle('calm', !halt && act?.action === 'boost');
    text(big.key, keyOf('fire')); text(big.what, tr(!act || (halt && act.action === 'boost') ? 'Go on' : act.label)); big.el.classList.toggle('down', !!keys.fire);
    // The others: what is loaded and is not on the big key already
    const list = halt ? [] : ['missile', 'bomb', 'flares'].filter(a => a !== act?.action && plan.foe && state[`${a === 'flares' ? 'flare' : a}MaxAmmo`] > 0 && loaded(a)).slice(0, 2).map(a => [a, labelOf(a)]);
    if (!halt && vehicle()?.sticks === 'drive' && plan.foe) list.push(['aim', 'Aim yourself']);
    small.forEach((c, i) => { const it = list[i]; c.el.hidden = !it; if (!it) return; c.action = it[0]; text(c.key, keyOf(it[0])); text(c.what, tr(it[1])); });
    const mine = helps() !== 'all' || hand.steer < 55;
    who.hidden = !on; if (!on) return;
    text(who, `${tr(on === 'arcade' ? 'Co-pilot: arcade' : 'Co-pilot: normal')} · ${tr(mine ? 'You steer' : hand.aim < 45 && vehicle() ? 'You aim' : 'It steers')}${inputMode().kind === 'kbm' ? ` · ${tr`${keyOf('copilot')} changes it`}` : ''}`);
});
