/** Transient notifications, banners and the conquered-bases ticker. */
import { NOTIF_DURATION_MS, NOTIF_MAX_SLOTS, NOTIF_SLOT_HEIGHT } from '../config.js';
import { inEnglish, tr } from '../core/i18n.js';
import { state } from '../state.js';
import { runHooks } from '../game/hooks.js';

let notifSlot = 0, quiet = 0;

/** Is a `quietly` under way? */
export const isQuiet = () => quiet > 0;
/** Run `fn` without notifications or base-elimination rewards (e.g. applying another player's synced kill). */
export function quietly(fn) { quiet++; try { return fn(); } finally { quiet--; } }

// G18: level-up banner
export function showLevelUpBanner(lvl) {
    if (state.isGameOver) return;
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;top:38%;left:50%;transform:translate(-50%,-50%) scale(0.6);background:linear-gradient(90deg,#ff6600,#ffdd00,#ff6600);color:#000;font:bold 26px "Orbitron",monospace;padding:12px 36px;border-radius:5px;letter-spacing:3px;pointer-events:none;z-index:300;opacity:0;transition:opacity 0.25s,transform 0.25s;white-space:nowrap;box-shadow:0 0 30px #ff8800;';
    el.textContent = tr`▲  LEVEL UP  —  LVL ${lvl}  ▲`;
    runHooks('notification', inEnglish(tr`▲ reached level ${lvl}`), true);
    document.body.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = '1'; el.style.transform = 'translate(-50%,-50%) scale(1)'; }));
    setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translate(-50%,-50%) scale(0.8)'; setTimeout(() => el.remove(), 350); }, 1700);
}

/** `local: true` for messages about this device only (mute, tilt…); everything else also runs the 'notification' hook. */
export function showNotification(text, isEliminated = false, { local = false } = {}) {
    if (state.isGameOver || quiet) return;
    if (!local) runHooks('notification', inEnglish(text), isEliminated);
    const el = document.createElement('div');
    el.className = 'kill-notif' + (isEliminated ? ' eliminated' : '');
    el.textContent = tr(text);
    el.style.bottom = (70 + (notifSlot % NOTIF_MAX_SLOTS) * NOTIF_SLOT_HEIGHT) + 'px';
    notifSlot++;
    document.body.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('slide')));
    setTimeout(() => el.remove(), NOTIF_DURATION_MS);
}
export function showCongratsBanner(bmName) {
    if (state.isGameOver) return;
    const el = document.createElement('div');
    el.className = 'congrats-banner';
    el.textContent = tr`★  ${bmName}  Conquered  ★`;
    document.body.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('visible')));
    setTimeout(() => { el.classList.remove('visible'); el.classList.add('fade-out'); setTimeout(() => el.remove(), 750); }, 3200);
}
export function addToConqueredRow(text, scrollId) {
    const scroll = document.getElementById(scrollId);
    const wrap = scroll && scroll.parentElement; // cpanel-scroll-wrap
    if (!scroll || !wrap) return;
    const entry = document.createElement('span'); entry.className = 'conquered-entry'; entry.textContent = tr(text); scroll.appendChild(entry);
    wrap.closest('.cpanel-row').classList.add('has-content');
    requestAnimationFrame(() => {
        const overflow = scroll.scrollWidth - wrap.clientWidth;
        if (overflow > 0) {
            const duration = Math.max(4, scroll.scrollWidth / 50);
            scroll.style.animation = 'none';
            scroll.style.setProperty('--ticker-dist', `-${overflow}px`);
            requestAnimationFrame(() => { scroll.style.animation = `conquered-ticker ${duration}s ease-in-out infinite alternate`; });
        } else { scroll.style.animation = 'none'; }
    });
}
