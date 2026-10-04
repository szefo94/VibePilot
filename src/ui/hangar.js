/**
 * The Hangar (D-06): a modal dialog opened from the start menu's Hangar button, with one tab per page — Pilot here
 * (rank, lifetime stats, export/import: ui/careerStats.js); 03-06 adds Plane. Single-player code: no src/mp or
 * src/net import, nothing built at module load. Opening asks the browser to keep the career (a user gesture);
 * closing flushes it.
 *   openHangar({ tab })   show it (a Promise that resolves when it closes) · closeHangar() · hangarOpen()
 */
import { flush, requestPersist } from '../career/career.js';
import { renderPilotTab } from './careerStats.js';

const TABS = [
    { id: 'pilot', label: 'Pilot', render: renderPilotTab },
];
let current = null; // { dialog, close }

export const hangarOpen = () => !!current;
export function closeHangar() { current?.close(); }

/** Show the Hangar on `tab`; resolves when it is closed (Done, Esc, or closeHangar()). */
export function openHangar({ tab = 'pilot' } = {}) {
    if (current) return Promise.resolve();
    requestPersist(); // a user gesture: Firefox may ask the player
    return new Promise(done => {
        const returnFocus = document.activeElement;
        const covered = [...document.querySelectorAll('#start-menu, #paused')].filter(el => !el.inert);
        for (const el of covered) { el.inert = true; el.style.visibility = 'hidden'; }

        const dialog = document.createElement('div');
        dialog.id = 'hangar'; dialog.className = 'menu-screen';
        dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', 'hangar-title');
        dialog.innerHTML = `
            <h2 id="hangar-title">Hangar</h2>
            <div class="hangar-tabs" role="tablist" aria-label="Hangar"></div>
            <div class="hangar-panel" id="hangar-panel" role="tabpanel"></div>
            <div class="menu-buttons menu-row"><button type="button" class="hangar-done">Done</button></div>
            <div class="menu-hint">Esc closes</div>`;
        const tabBar = dialog.querySelector('.hangar-tabs'), panel = dialog.querySelector('.hangar-panel');
        const select = id => {
            const t = TABS.find(x => x.id === id) ?? TABS[0];
            for (const b of tabBar.children) {
                const on = b.dataset.tab === t.id;
                b.setAttribute('aria-selected', String(on));
                b.tabIndex = on ? 0 : -1;
            }
            panel.setAttribute('aria-labelledby', `hangar-tab-${t.id}`);
            t.render(panel);
        };
        for (const t of TABS) {
            const b = document.createElement('button');
            b.type = 'button'; b.id = `hangar-tab-${t.id}`; b.dataset.tab = t.id; b.textContent = t.label;
            b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'hangar-panel');
            b.addEventListener('click', () => select(t.id));
            tabBar.appendChild(b);
        }
        tabBar.addEventListener('keydown', e => { // arrow keys move between tabs (WAI-ARIA tabs)
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            const tabs = [...tabBar.children], i = tabs.indexOf(document.activeElement);
            if (i < 0) return;
            const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
            next.focus(); select(next.dataset.tab);
        });

        const close = () => {
            if (current?.dialog !== dialog) return;
            current = null;
            flush();
            dialog.remove();
            for (const el of covered) { el.inert = false; el.style.visibility = ''; }
            const back = returnFocus?.isConnected && !returnFocus.closest('[hidden]') ? returnFocus : covered[0]?.querySelector('button');
            back?.focus?.();
            done();
        };
        dialog.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' && !e.repeat) close(); }); // typing must not reach game shortcuts
        dialog.querySelector('.hangar-done').addEventListener('click', close);
        current = { dialog, close };
        document.body.appendChild(dialog);
        select(tab);
        tabBar.querySelector('[aria-selected="true"]')?.focus();
    });
}
