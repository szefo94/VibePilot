// A page that does not come up must not stay black. Classic script loaded before the game's modules: it has to work when they do not,
// so it imports nothing and has its own words.
//
// The game is some 260 files. If one of them does not arrive, or fails while it starts, the browser runs none of what follows and
// says nothing: a dark page with a dead display, also after "Fly it again", which opens the page anew.
//   something failed, and the game is not up after WAIT_MS  → the page is loaded again by itself, once
//   again so within AGAIN_MS                                → a panel says so, with a button
//   nothing failed, but it is still not up after SLOW_MS    → the same panel, gone as soon as the game is there
// src/boot.js calls window.__vpUp() when the menu or the flight is there. (What is fetched on Start is looked after by game/session.js.) Time counts only while the page is seen (a hidden one draws no frames).
(function () {
    const WAIT_MS = 1500, SLOW_MS = 15000, AGAIN_MS = 60000, TICK_MS = 250, KEY = 'vibepilot_reloaded';
    const WORDS = {
        en: { failed: ['The game did not load', 'A part of it did not arrive. Check the network and load it again.'], slow: ['Still loading…', 'This takes longer than it should. You can wait, or load the game again.'], again: 'Load again' },
        pl: { failed: ['Gra się nie wczytała', 'Nie dotarła jakaś jej część. Sprawdź sieć i wczytaj grę ponownie.'], slow: ['Gra wciąż się wczytuje…', 'Trwa to dłużej niż powinno. Możesz poczekać albo wczytać grę ponownie.'], again: 'Wczytaj ponownie' },
    };
    function words() {
        let chosen = null;
        try { chosen = JSON.parse(localStorage.getItem('vibepilot_settings'))?.language; } catch { /* no storage, or damaged */ }
        return WORDS[chosen] ?? (/^pl\b/i.test(navigator.language) ? WORDS.pl : WORDS.en);
    }
    let up = false, seen = 0, failedAt = null, panel = null, said = null;

    function show(kind) {
        if (said === kind) return;
        said = kind; panel?.remove();
        const w = words(), button = Object.assign(document.createElement('button'), { type: 'button', textContent: w.again });
        panel = Object.assign(document.createElement('div'), { id: 'start-trouble', className: 'menu-screen' });
        panel.setAttribute('role', 'alertdialog'); panel.setAttribute('aria-label', w[kind][0]);
        const row = Object.assign(document.createElement('div'), { className: 'menu-buttons' }); row.append(button);
        panel.append(Object.assign(document.createElement('h2'), { textContent: w[kind][0] }), Object.assign(document.createElement('p'), { className: 'menu-sub', textContent: w[kind][1] }), row);
        button.addEventListener('click', () => location.reload());
        document.body.append(panel); button.focus();
    }
    /** May the page load itself again? Once, and never without a note of it: that would go round for ever. */
    function mayReload() {
        try {
            const last = Number(sessionStorage.getItem(KEY)) || 0;
            if (Date.now() - last < AGAIN_MS) return false;
            sessionStorage.setItem(KEY, String(Date.now()));
            return sessionStorage.getItem(KEY) !== null;
        } catch { return false; }
    }
    function failed(e) {
        if (up || failedAt !== null) return;
        const el = e.target; // a file that did not arrive: the game's own scripts only (a web font's sheet or a picture stops nothing)
        if (el instanceof Element && el.localName !== 'script') return;
        failedAt = seen;
    }
    window.addEventListener('error', failed, true); // (capture: a script's own error does not bubble)
    window.addEventListener('unhandledrejection', failed);

    const timer = setInterval(() => {
        if (document.visibilityState === 'hidden') return;
        seen += TICK_MS;
        if (failedAt !== null && seen - failedAt >= WAIT_MS) {
            clearInterval(timer);
            if (mayReload()) location.reload(); else show('failed');
        } else if (seen >= SLOW_MS) show('slow');
    }, TICK_MS);
    window.__vpUp = () => { up = true; clearInterval(timer); panel?.remove(); };
})();
