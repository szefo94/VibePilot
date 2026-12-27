/**
 * The browser can take the picture away from a page (the WebGL context is lost: the graphics driver was reset, or its memory ran
 * out). three.js takes it up again if the browser gives it back; until then nothing is drawn. The flight waits meanwhile, and
 * if it does not come back, a panel offers to load the page again.
 *
 * And a page that is left gives its own back at once. "Fly it again" and every change of place open a new page, and the browser
 * frees the graphics memory of the old ones only when it gets round to it.
 */
import { renderer } from '../core/scene.js';
import { tr } from '../core/i18n.js';
import { sessionPhase, setPaused } from '../game/session.js';

const PATIENCE_MS = 2000;
const canvas = renderer.domElement;
let leaving = false, timer = 0, panel = null;

function show() {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: tr('Load again') });
    const row = Object.assign(document.createElement('div'), { className: 'menu-buttons' }); row.append(button);
    panel = Object.assign(document.createElement('div'), { id: 'picture-lost', className: 'menu-screen' });
    panel.setAttribute('role', 'alertdialog'); panel.setAttribute('aria-label', tr('The picture is gone'));
    panel.append(Object.assign(document.createElement('h2'), { textContent: tr('The picture is gone') }),
        Object.assign(document.createElement('p'), { className: 'menu-sub', textContent: tr('The graphics card has stopped drawing the game. Load it again to go on playing.') }), row);
    button.addEventListener('click', () => location.reload());
    document.body.append(panel); button.focus();
}
canvas.addEventListener('webglcontextlost', () => {
    if (leaving) return;
    if (sessionPhase() === 'playing') setPaused(true);
    clearTimeout(timer); timer = setTimeout(show, PATIENCE_MS);
});
canvas.addEventListener('webglcontextrestored', () => { clearTimeout(timer); panel?.remove(); panel = null; });

window.addEventListener('pagehide', e => {
    if (e.persisted) return; // it may be shown again (the back button)
    leaving = true;
    renderer.forceContextLoss();
});
