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

/** For probes: the guard's state. */
export function _phoneGuardState() {
    return { armed };
}
