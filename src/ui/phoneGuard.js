/**
 * Phone hardening (MOB-03): the things a browser does that would knock a player out of a flight.
 *
 * Back guard. While flying, one extra history entry sits on top of the page's own, so a back-swipe or the back
 * button lands on this same page and pauses the game instead of leaving it. The entry is added at the first real
 * input of a flight (Start, Resume, or the first key or touch after ?autostart): a browser only lets the back
 * button stop at an entry that was added during a user's own input. Going back from the pause menu leaves, and
 * nothing here adds an entry in answer to going back — the player is never held on the page.
 * Restart, Replay, Main menu and a map change step off this entry before they replace the page (game/session.js
 * offBackGuard), so a run of sorties leaves no old game pages behind.
 *
 * Edge guard. On a touch device, a touch that starts within 24 px of the left or right screen edge (past the notch)
 * during a flight has its default action cancelled, which stops most browsers from turning it into a back or
 * forward swipe. Menus, the pause screen and game over are never guarded.
 *
 * Rotate prompt. "Turn your phone sideways" is a layer of its own above every menu (style.css #rotate-prompt
 * decides when it shows: a touch device held upright).
 */
import { sessionPhase, setPaused } from '../game/session.js';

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
    // Back off the guard entry in mid-flight: pause. Never add an entry here — the next back leaves the page.
    if (wasArmed && !armed && sessionPhase() === 'playing') setPaused(true);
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

/** For probes: the guard's state. */
export function _phoneGuardState() {
    return { armed, inset: { ...inset } };
}
