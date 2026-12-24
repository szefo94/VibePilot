/**
 * The feedback window (key U, ✎ on a phone, "Give feedback" in the pause menu and after a mission): the game stops and the
 * player writes down what should change. Where that was is added by itself: place, stage, craft, position, the page's address
 * and a picture (picture.js). A system adds what it knows with the 'feedback' hook (game/hooks.js).
 *
 * Where it goes depends on who serves the page. The local server (npm run serve, scripts/feedback.mjs) answers at /feedback and
 * keeps remarks in the folder feedback/ of the game. Anywhere else, GitHub Pages above all, there is nobody to keep them: the
 * window offers to copy the remark instead, and to share or save its picture.
 *   openFeedback()   show it (nothing happens on the splash screen or while it is open)
 */
import { localize, tr } from '../core/i18n.js';
import { settings } from '../core/settings.js';
import { camera } from '../core/scene.js';
import { inputMode } from '../controls/inputMode.js';
import { onHook, runHooks } from '../game/hooks.js';
import { sessionPhase, setPaused } from '../game/session.js';
import { craft } from '../player/craft.js';
import { ONLINE, arcade, mounted } from '../player/flightMode.js';
import { plane } from '../player/plane.js';
import { vehicle } from '../player/vehicle.js';
import { state } from '../state.js';
import { showNotification } from '../ui/notifications.js';
import { TEXT_MAX, cleanNote, noteText } from './note.js';
import { takePicture } from './picture.js';

const DESK = 'feedback', ASK_MS = 1500, SEND_MS = 10000;
let current = null, draft = ''; // the open window · words that were not sent: they are there the next time
let fps = 0;
onHook('frame', s => { if (s > 0 && sessionPhase() === 'playing') fps += (1 / s - fps) * (fps ? 0.05 : 1); });

const round = v => v.toArray().map(n => Math.round(n)).join(', ');
const degrees = v => Math.round((Math.atan2(v.x, v.z) * 180 / Math.PI + 360) % 360);
/** The address that opens the same place again: with the map's seed, without what only starts it. */
function pageAddress() {
    const p = new URLSearchParams(location.search);
    if (window.__vpSeed != null) p.set('seed', window.__vpSeed);
    p.delete('autostart');
    return `${location.pathname}?${p}`;
}
function facts() {
    const v = vehicle(), nose = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.quaternion), eye = camera.getWorldDirection(new THREE.Vector3());
    const out = {
        place: ONLINE ? 'Multiplayer' : 'Islands',
        craft: v ? `${v.name} (${v.id})` : mounted() ? 'a beast (player/mount.js)' : `${craft.now ? 'plane in another shape' : 'jet'}, ${arcade() ? 'arcade' : 'classic'} flight`,
        position: `${round(plane.position)} · heading ${degrees(nose)}°`,
        camera: `${round(camera.position)} · looks ${degrees(eye)}°, ${Math.round(Math.asin(eye.y) * 180 / Math.PI)}° up`,
        time: `${Math.round(state._gameElapsed / 60)} s in flight`,
        player: `${sessionPhase()} · health ${Math.round(state.planeHP)}/${state.maxHP} · score ${state.score} · level ${state.level}`,
        mode: `${settings.difficulty}${settings.freakyMode ? ', the Plot' : ''}, ${settings.timeOfDay}`,
        page: pageAddress(),
        input: inputMode().kind,
        graphics: `${settings.graphics}, ${Math.round(fps)} fps, ${window.innerWidth}×${window.innerHeight} at ${window.devicePixelRatio}`,
        browser: navigator.userAgent,
    };
    runHooks('feedback', out);
    return out;
}

/** Is there a server that keeps remarks? */
async function deskOpen() {
    try {
        const r = await fetch(DESK, { cache: 'no-store', signal: AbortSignal.timeout(ASK_MS) });
        return r.ok && (await r.json()).keeps === 'remarks';
    } catch { return false; }
}
async function send(note, picture) {
    const r = await fetch(DESK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...note, picture }), signal: AbortSignal.timeout(SEND_MS) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
}
async function copy(text, field) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* not https, or refused: the old way */ }
    const kept = field.value;
    field.value = text; field.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* neither */ }
    field.value = kept;
    return ok;
}
/** The picture, to wherever the device can put it: its share sheet, else the downloads. */
async function handOver(picture) {
    const file = new File([await (await fetch(picture)).blob()], 'vibepilot.jpg', { type: 'image/jpeg' });
    if (document.body.classList.contains('touch') && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); } catch { /* changed their mind */ }
        return;
    }
    Object.assign(document.createElement('a'), { href: picture, download: file.name }).click();
}

export function openFeedback() {
    if (current || document.getElementById('splash-screen')) return;
    const { picture, words } = takePicture(), known = facts(), resume = sessionPhase() === 'playing', returnFocus = document.activeElement;
    setPaused(true); // does nothing in a menu
    const covered = [...document.querySelectorAll('.menu-screen, #paused, #game-over')].filter(m => !m.inert && getComputedStyle(m).display !== 'none');
    const before = covered.map(m => m.style.visibility);
    for (const m of covered) { m.inert = true; m.style.visibility = 'hidden'; }

    const dialog = Object.assign(document.createElement('div'), { id: 'feedback', className: 'menu-screen' });
    for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-labelledby', 'feedback-title']]) dialog.setAttribute(k, v);
    dialog.innerHTML = `
        <h2 id="feedback-title">What should change?</h2>
        <div class="fb-body">
            <textarea maxlength="${TEXT_MAX}" rows="5" aria-labelledby="feedback-title" placeholder="For example: this turret is too strong"></textarea>
            <figure><img alt="The game at this moment"><figcaption></figcaption></figure>
        </div>
        <p class="menu-hint" aria-live="polite">Place, position and picture are added by themselves</p>
        <div class="menu-buttons menu-row">
            <button type="button" data-do="send" hidden>Save</button>
            <button type="button" data-do="copy" hidden>Copy</button>
            <button type="button" data-do="picture" hidden>Picture</button>
            <button type="button" data-do="close">Back</button>
        </div>`;
    localize(dialog);
    const $ = s => dialog.querySelector(s), field = $('textarea'), hint = $('.menu-hint'), button = name => $(`[data-do="${name}"]`);
    if (picture) $('img').src = picture; else $('img').remove();
    $('figcaption').textContent = [known.place, known.stage].filter(Boolean).map(t => t.replace(/ \([^)]*\)$/, '').replace(/^([\d/]* ?)(.*)$/, (_, n, words) => n + tr(words))).join(' · ');
    field.value = draft;

    const close = () => {
        if (current !== dialog) return;
        current = null; draft = field.value;
        dialog.remove();
        covered.forEach((m, i) => { m.inert = false; m.style.visibility = before[i]; });
        if (resume) setPaused(false); else returnFocus?.focus?.();
    };
    /** What was written, or null after asking for it. */
    const written = () => {
        const note = cleanNote({ text: field.value, facts: known, hud: words });
        if (!note) { hint.textContent = tr('Write a word or two first'); field.focus(); }
        return note;
    };
    const offerCopy = () => { button('send').hidden = true; button('copy').hidden = false; button('picture').hidden = !picture; };
    const actions = {
        close,
        async send() {
            const note = written();
            if (!note || button('send').disabled) return;
            button('send').disabled = true;
            try { await send(note, picture); } catch (e) {
                console.warn('feedback:', e);
                button('send').disabled = false; offerCopy();
                hint.textContent = tr('It could not be saved: copy it and paste it into the chat');
                return;
            }
            field.value = ''; close(); draft = '';
            showNotification(tr('Remark saved'), false, { local: true });
        },
        async copy() {
            const note = written();
            if (!note) return;
            const text = noteText(note, { extra: [['when', new Date().toISOString()]] });
            const ok = await copy(text, field);
            hint.textContent = tr(ok ? 'Copied: paste it into the chat' : 'The browser refused to copy');
        },
        picture: () => handOver(picture),
    };
    dialog.addEventListener('click', e => actions[e.target.closest('[data-do]')?.dataset.do]?.());
    // Typing must not reach the game, nor its right-click ban the field's own menu
    for (const type of ['keyup', 'keypress', 'contextmenu', 'mousedown']) dialog.addEventListener(type, e => e.stopPropagation());
    dialog.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.key === 'Escape' && !e.repeat) close();
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.repeat) { e.preventDefault(); actions[button('copy').hidden ? 'send' : 'copy'](); }
    });
    current = dialog;
    document.body.appendChild(dialog);
    field.focus();
    deskOpen().then(open => {
        if (current !== dialog) return;
        if (open) button('send').hidden = false;
        else { offerCopy(); hint.textContent = tr('Copy it and paste it into the chat: place and position are added by themselves, the picture goes separately'); }
    });
}
document.addEventListener('click', e => { if (e.target.closest?.('[data-action="feedback"]')) openFeedback(); });
