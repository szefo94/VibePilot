/**
 * The Hangar (D-06): a modal dialog opened from the start menu's Hangar button, with one tab per page — Plane (a
 * rotating preview and the cosmetic pickers, PROF-04) and Pilot (rank, lifetime stats, export/import:
 * ui/careerStats.js). Single-player code: no src/mp or src/net import, nothing built at module load (the preview's
 * renderer, scene and models are made when the Plane tab opens, which at the start menu loads the game first (its models are
 * the game's: game/worldLoad.js) — and the renderer is disposed with its WebGL context when the tab closes: phones allow few contexts).
 * Opening asks the browser to keep the career (a user gesture); closing saves a changed look and flushes the career.
 *   openHangar({ tab })   show it (a Promise that resolves when it is closed) · closeHangar() · hangarOpen()
 *   _hangarDebug()        { open, previewing, contextLost } for the browser probes
 */
import { COSMETICS, RANKS, cleanCosmetics } from '../career/catalog.js';
import { careerRank, careerView, flush, requestPersist, setCosmetics } from '../career/career.js';
import { localize, tr } from '../core/i18n.js';
import { runHooks } from '../game/hooks.js';
import { loadGame } from '../game/worldLoad.js';
import { renderPilotTab } from './careerStats.js';

// --- The look being chosen (Plane tab) ---
// draft: the pilot's choice while the Hangar is open; dirty once the player picks something (an import on the Pilot
// tab then can't be overwritten by an untouched draft). Saved when the Hangar closes.
let draft = null, dirty = false;
const KINDS = [
    { kind: 'paint', label: 'Paint' },
    { kind: 'decal', label: 'Decal' },
    { kind: 'title', label: 'Title' },
    { kind: 'trail', label: 'Trail' },
];
// The team band preview (D-07). Colours copied from src/net/protocol.js TEAMS: single-player code must not import src/net
const TEAM_BANDS = [{ name: 'Red', color: 0xff4d4d }, { name: 'Blue', color: 0x4da6ff }];
let band = null; // null | index into TEAM_BANDS
const sameLook = (a, b) => Object.keys(a).every(k => a[k] === b[k]);
const css = hex => `#${hex.toString(16).padStart(6, '0')}`;
const rgbCss = ([r, g, b]) => `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;

/** Save a changed look: the career keeps it (cleanCosmetics checks the rank), the own plane wears it, others hear. */
function commitDraft() {
    if (!draft || !dirty) return;
    const before = careerView().cosmetics;
    draft = cleanCosmetics(draft, careerRank().rank);
    dirty = false;
    if (sameLook(draft, before)) return;
    setCosmetics(draft);
    flush();
    runHooks('cosmeticsChanged', careerView().cosmetics); // player/paint.js dresses the own plane; 03-10: rejoin a multiplayer room so others see it
}

// --- Preview: its own small renderer, scene and turntable, alive only while the Plane tab is shown ---
let preview = null; // { renderer, canvas, scene, camera, turntable, raf, w, h }
let paint = null;   // player/paint.js, once it was needed
let lastGl = null;  // the last preview's context, so a probe can check it was really released

/** The preview on `host`; while the game's models are fetched a line stands in for it. */
async function startPreview(host) {
    if (!paint) {
        const wait = Object.assign(document.createElement('span'), { className: 'plane-preview-wait', textContent: tr('Loading…') });
        host.prepend(wait);
        try { await loadGame(); paint = await import('../player/paint.js'); } catch (e) { console.warn('hangar preview:', e); wait.textContent = tr('Preview unavailable'); return; }
        wait.remove();
        if (!host.isConnected || preview) return; // the tab was left meanwhile
    }
    const canvas = document.createElement('canvas');
    canvas.className = 'plane-preview-canvas';
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', tr('Your plane'));
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); }
    catch (e) { console.warn('hangar preview:', e); host.prepend(tr('Preview unavailable')); return; }
    host.prepend(canvas);
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the game's look (core/scene.js)
    renderer.useLegacyLights = true;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.15);
    sun.position.set(5, 8, 6);
    scene.add(new THREE.AmbientLight(0xffffff, 0.3), new THREE.HemisphereLight(0xd4e6ff, 0x55633a, 0.75), sun);
    const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 100);
    camera.position.set(8.6, 4.7, 11.2); camera.lookAt(0, 0.1, 0.3); // the 12-unit span still fits broadside
    const turntable = new THREE.Group();
    scene.add(turntable);
    preview = { renderer, canvas, scene, camera, turntable, raf: 0, w: 0, h: 0 };
    showModel();
    const frame = t => {
        if (!preview || preview.canvas !== canvas) return;
        preview.raf = requestAnimationFrame(frame);
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        if (w !== preview.w || h !== preview.h) {
            preview.w = w; preview.h = h;
            renderer.setSize(w, h, false);
            camera.aspect = w / h; camera.updateProjectionMatrix();
        }
        turntable.rotation.y = t * 0.0004;
        renderer.render(scene, camera);
    };
    preview.raf = requestAnimationFrame(frame);
}
/** Put the draft's look (and the chosen team band) on the turntable. */
function showModel() {
    if (!preview) return;
    preview.turntable.clear();
    preview.turntable.add(paint.buildPaintedPlane(draft, { band: band === null ? null : TEAM_BANDS[band].color }));
}
function stopPreview() {
    if (!preview) return;
    const { renderer, canvas, raf } = preview;
    preview = null;
    cancelAnimationFrame(raf);
    lastGl = renderer.getContext();
    renderer.dispose();
    renderer.forceContextLoss(); // a phone allows few WebGL contexts: give this one back now
    canvas.remove();
    // The paint, decal and band geometries and materials stay cached: the own plane and multiplayer (03-10) reuse them
}

// --- Name tag sample: the title under the name, as other pilots will see it (2-D canvas) ---
const TAG_W = 256, TAG_H = 64;
function drawTag(canvas) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== TAG_W * dpr) { canvas.width = TAG_W * dpr; canvas.height = TAG_H * dpr; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, TAG_W, TAG_H);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'; ctx.fillRect(0, 0, TAG_W, TAG_H);
    ctx.fillStyle = band === null ? '#00ff88' : css(TEAM_BANDS[band].color); ctx.fillRect(0, 0, 6, TAG_H);
    const title = COSMETICS.title.find(t => t.id === draft.title)?.text ?? '';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff'; ctx.font = "bold 22px 'Share Tech Mono', monospace";
    ctx.fillText(tr('Pilot'), TAG_W / 2 + 3, title ? 22 : TAG_H / 2);
    if (title) { ctx.fillStyle = '#ffcc33'; ctx.font = "italic 15px 'Share Tech Mono', monospace"; ctx.fillText(tr(title), TAG_W / 2 + 3, 46); }
    canvas.setAttribute('aria-label', title ? tr`Name tag: Pilot, ${title}` : tr('Name tag: Pilot'));
}

// --- Plane tab ---
const lockText = unlock => tr`🔒 Rank ${unlock} — ${RANKS[unlock - 1].name}`;

function itemButton(kind, it, rank) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cos-item'; b.dataset.kind = kind; b.dataset.id = it.id;
    if (kind === 'trail') {
        const sw = document.createElement('span');
        sw.className = it.color ? 'cos-swatch' : 'cos-swatch cos-swatch-off';
        if (it.color) sw.style.background = rgbCss(it.color);
        b.appendChild(sw);
    }
    const name = document.createElement('span');
    name.className = kind === 'title' && it.text ? 'cos-name cos-title-text' : 'cos-name';
    name.textContent = kind === 'title' && it.text ? `“${tr(it.text)}”` : tr(it.name);
    b.appendChild(name);
    if (it.unlock > rank) {
        b.disabled = true; b.classList.add('locked');
        const lock = document.createElement('span'); lock.className = 'cos-lock'; lock.textContent = lockText(it.unlock);
        b.appendChild(lock);
    }
    b.setAttribute('aria-pressed', String(draft[kind] === it.id));
    return b;
}
function renderPickers(box, onPick) {
    const rank = careerRank().rank;
    box.replaceChildren();
    for (const { kind, label } of KINDS) {
        const row = document.createElement('div');
        row.className = `cos-row cos-${kind}`;
        const title = document.createElement('h3'); title.textContent = tr(label);
        const items = document.createElement('div');
        items.className = 'cos-items'; items.setAttribute('role', 'group'); items.setAttribute('aria-label', tr(label));
        for (const it of COSMETICS[kind]) {
            const b = itemButton(kind, it, rank);
            b.addEventListener('click', () => onPick(kind, it.id));
            items.appendChild(b);
        }
        row.append(title, items);
        box.appendChild(row);
    }
}
function renderBandToggle(box, onBand) {
    const row = document.createElement('div');
    row.className = 'cos-band'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', tr('Team colours preview'));
    const label = document.createElement('span'); label.className = 'cos-band-label'; label.textContent = tr('Team colours');
    row.appendChild(label);
    for (const [i, t] of [[null, { name: 'None' }], ...TEAM_BANDS.map((t, k) => [k, t])]) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'cos-band-btn'; b.dataset.band = i === null ? 'none' : t.name.toLowerCase();
        b.textContent = tr(t.name);
        if (t.color) b.style.setProperty('--band', css(t.color));
        b.setAttribute('aria-pressed', String(band === i));
        b.addEventListener('click', () => {
            band = i;
            for (const x of row.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
            onBand();
        });
        row.appendChild(b);
    }
    box.appendChild(row);
}

function renderPlaneTab(el) {
    if (!dirty) draft = { ...careerView().cosmetics };
    draft = cleanCosmetics(draft, careerRank().rank);
    const wrap = document.createElement('div'); wrap.className = 'plane-tab';
    const stage = document.createElement('div'); stage.className = 'plane-preview';
    const tag = document.createElement('canvas'); tag.className = 'plane-tag'; tag.setAttribute('role', 'img');
    const pickers = document.createElement('div'); pickers.className = 'plane-pickers';
    stage.appendChild(tag);
    wrap.append(stage, pickers);
    el.replaceChildren(wrap);
    const refresh = () => { showModel(); drawTag(tag); };
    renderBandToggle(stage, refresh);
    renderPickers(pickers, (kind, id) => {
        draft = { ...draft, [kind]: id };
        dirty = true;
        for (const b of pickers.querySelectorAll(`.cos-item[data-kind="${kind}"]`)) b.setAttribute('aria-pressed', String(b.dataset.id === id));
        refresh();
    });
    drawTag(tag);
    startPreview(stage);
}

const TABS = [
    { id: 'plane', label: 'Plane', render: renderPlaneTab, leave: stopPreview },
    { id: 'pilot', label: 'Pilot', render: renderPilotTab },
];
let current = null; // { dialog, close }

export const hangarOpen = () => !!current;
export function closeHangar() { current?.close(); }
export function _hangarDebug() {
    return { open: hangarOpen(), previewing: !!preview, contextLost: lastGl ? lastGl.isContextLost() : null };
}

/** Show the Hangar on `tab`; resolves when it is closed (Done, Esc, or closeHangar()). */
export function openHangar({ tab = 'plane' } = {}) {
    if (current) return Promise.resolve();
    requestPersist(); // a user gesture: Firefox may ask the player
    draft = null; dirty = false; band = null;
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
        localize(dialog);
        const tabBar = dialog.querySelector('.hangar-tabs'), panel = dialog.querySelector('.hangar-panel');
        let shown = null;
        const select = id => {
            const t = TABS.find(x => x.id === id) ?? TABS[0];
            shown?.leave?.();
            shown = t;
            for (const b of tabBar.children) {
                const on = b.dataset.tab === t.id;
                b.setAttribute('aria-selected', String(on));
                b.tabIndex = on ? 0 : -1;
            }
            panel.setAttribute('aria-labelledby', `hangar-tab-${t.id}`);
            // A fresh host per tab: a tab's career-change listener (careerStats.js) sees its old host disconnected
            const host = document.createElement('div');
            host.className = `hangar-page hangar-page-${t.id}`;
            panel.replaceChildren(host);
            t.render(host);
        };
        for (const t of TABS) {
            const b = document.createElement('button');
            b.type = 'button'; b.id = `hangar-tab-${t.id}`; b.dataset.tab = t.id; b.textContent = tr(t.label);
            b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'hangar-panel');
            b.addEventListener('click', () => { if (shown?.id !== t.id) select(t.id); });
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
            shown?.leave?.();
            commitDraft();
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
