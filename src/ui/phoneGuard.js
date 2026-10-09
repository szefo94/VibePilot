/**
 * Phone hardening (MOB-03): the things a browser does that would knock a player out of a flight.
 *
 * Back guard. While flying, one extra history entry sits on top of the page's own, so a back-swipe or the back
 * button lands on this same page and pauses the game instead of leaving it. The entry is added at the first real
 * input of a flight (Start, Resume, or the first key or touch after ?autostart): a browser only lets the back
 * button stop at an entry that was added during a user's own input. Going back from the pause menu (however it was
 * opened: Esc, the button, a pad's Start, or the back that paused) and from game over leaves on the first press: the
 * guard entry is popped by that press and the module steps back once more. Nothing here adds an entry in answer to
 * going back — the player is never held on the page.
 * Restart, Replay, Main menu and a map change step off this entry before they replace the page (game/session.js
 * offBackGuard), so a run of sorties leaves no old game pages behind.
 *
 * Edge guard. On a touch device, a touch that starts within 24 px of the left or right screen edge (past the notch)
 * during a flight has its default action cancelled, which stops most browsers from turning it into a back or
 * forward swipe. Menus, the pause screen and game over are never guarded.
 *
 * Rotate prompt. "Turn your phone sideways" is a layer of its own above every menu (style.css #rotate-prompt
 * decides when it shows: a touch device held upright).
 *
 * Low frame rate. iOS Low Power Mode halves the frame rate to 30 fps and no browser says so. The game's speed does
 * not depend on the frame rate (main.js steps the simulation by frame time), so flight is choppier, not slower; a
 * touch device is told once per page why. Everything is measured in frame time, never in frame counts.
 */
import { onHook } from '../game/hooks.js';
import { leavingPage, sessionPhase, setPaused } from '../game/session.js';
import { showNotification } from './notifications.js';

// --- Back guard ---
const onGuardEntry = () => { try { return !!history.state?.vpFlight; } catch { return false; } };
// A reload in mid-flight comes back on the guard entry (the browser keeps an entry's state): it is still the guard
let armed = onGuardEntry();
let pushWarned = false;

/** A real input while flying with no guard entry yet: add it. Registered after session.js and input.js handled the event. */
function arm(e) {
    if (armed || !e.isTrusted || sessionPhase() !== 'playing') return;
    try {
        history.pushState({ vpFlight: 1 }, '');
        armed = true;
    } catch (err) {
        if (!pushWarned) { pushWarned = true; console.warn('phoneGuard: no back guard:', err); }
    }
}
for (const type of ['click', 'keydown', 'pointerup', 'touchend']) document.addEventListener(type, arm);

window.addEventListener('popstate', () => {
    const wasArmed = armed;
    armed = onGuardEntry();
    if (!wasArmed || armed || leavingPage()) return; // not off the guard entry, or the page is being replaced (offBackGuard)
    // Back off the guard entry in mid-flight: pause. Never add an entry here — the next back leaves the page.
    if (sessionPhase() === 'playing') setPaused(true);
    // Back at a pause menu (however it was opened), at game over or at a start menu with a stale guard entry: the guard
    // entry was only in the way, so that back leaves too — the player is never held by a press that shows nothing
    else { try { history.back(); } catch { /* no history access: stay */ } }
});
window.addEventListener('pageshow', () => { armed = onGuardEntry(); }); // a page restored from the back/forward cache

// --- Edge guard ---
const EDGE_PX = 24; // a touch closer to the left or right edge than this (plus the safe-area inset) is guarded
const inset = { left: 0, right: 0 };
// env() can't be read from script: a hidden element carries the insets as padding
const insetProbe = document.createElement('div');
insetProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;'
    + 'padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)';
document.body.appendChild(insetProbe);
function readInsets() {
    const style = getComputedStyle(insetProbe);
    inset.left = parseFloat(style.paddingLeft) || 0;
    inset.right = parseFloat(style.paddingRight) || 0;
}
readInsets();
window.addEventListener('resize', readInsets);
window.addEventListener('orientationchange', readInsets);

// Capture phase and not passive: it must be able to cancel the touch before the browser starts its own gesture.
// The controls' own handlers still run (cancelling the default does not stop the event)
document.addEventListener('touchstart', e => {
    if (!e.cancelable || !document.body.classList.contains('touch') || sessionPhase() !== 'playing') return;
    const right = window.innerWidth - EDGE_PX - inset.right;
    for (const t of e.changedTouches) {
        if (t.clientX < EDGE_PX + inset.left || t.clientX > right) { e.preventDefault(); return; }
    }
}, { passive: false, capture: true });

// --- Rotate prompt ---
const rotatePrompt = document.createElement('div');
rotatePrompt.id = 'rotate-prompt';
rotatePrompt.setAttribute('role', 'status');
rotatePrompt.textContent = 'Turn your phone sideways ⟲';
document.body.appendChild(rotatePrompt);

// --- Low frame rate (Low Power Mode) ---
const LOW_FRAME_MS = 30;      // a median frame interval of this or more is low: 30 fps is 33 ms a frame, 60 fps is 17 ms
const WATCH_WINDOW_MS = 5000; // of flight, summed from the frame intervals themselves
const STALL_S = 0.25;         // a longer frame is a tab switch or a stall, not a frame rate

function medianOf(samplesMs) {
    const list = Array.isArray(samplesMs) ? samplesMs.filter(Number.isFinite).sort((a, b) => a - b) : [];
    if (!list.length) return null;
    const mid = list.length >> 1;
    return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2;
}
const isLow = median => median !== null && median >= LOW_FRAME_MS;
/** Do these frame intervals (ms) show a low frame rate? True when their median is 30 ms or more; never for an empty list. */
export function lowPowerVerdict(samplesMs) {
    return isLow(medianOf(samplesMs));
}

let samples = [], sampledMs = 0, lowPowerNoticed = false, lastMedian = null;
/**
 * One rendered frame (the 'frame' hook; exported for probes). On a touch device in flight, frame intervals are
 * collected until they add up to 5 s; a low median shows the notice — once per page — and anything else starts
 * a fresh 5 s.
 */
export function _lowPowerFrame(rawDelta) {
    if (lowPowerNoticed || !(rawDelta > 0) || rawDelta > STALL_S) return;
    if (!document.body.classList.contains('touch') || sessionPhase() !== 'playing') return;
    const ms = rawDelta * 1000;
    samples.push(ms);
    sampledMs += ms;
    if (sampledMs < WATCH_WINDOW_MS) return;
    lastMedian = medianOf(samples);
    samples = [];
    sampledMs = 0;
    if (!isLow(lastMedian)) return;
    lowPowerNoticed = true;
    // short enough to fit a phone's screen in one line (notifications don't wrap)
    showNotification('Low frame rate — Low Power Mode may be on. Game speed is normal.', false, { local: true });
}
onHook('frame', _lowPowerFrame);

/** For probes: the guard's state. `median`: of the last full 5 s of frame intervals (ms), null before the first. */
export function _phoneGuardState() {
    return { armed, inset: { ...inset }, lowPowerNoticed, median: lastMedian };
}
