/**
 * The Hangar's Garage: every machine the player flies or drives, on the Islands and in the Toybox, and its looks (career/garage.js has
 * the list). Left the machines, in the middle the chosen one on a turntable, right what can be put on it: a paint,
 * one extra of its own and a decal; for the jet also the pilot's title and the trail. Looks never change how a machine fights.
 *
 * What is open: paints, decals, titles and trails by the pilot's rank or by the stars of the Toybox, whichever comes first
 * (career/catalog.js unlocked). Extras by the missions flown in that very machine: the first is free, the second takes a finished
 * mission, the third one with three stars. On the Islands finished missions count for the jet as well.
 *
 *   openGarage(id)        the Hangar opens: forget the last draft, begin at that machine
 *   renderGarage(el)      the tab; closeGarage() it is left: the preview's renderer goes, with its WebGL context (phones allow few)
 *   commitLooks()         the Hangar closes: the career keeps what changed, and what is flown wears it
 *   _garageDebug()        { previewing, contextLost, machine, reach: half its size as it was measured } for the browser probes
 *
 * Nothing three.js is made at module load. The models are the game's, so the preview fetches the game first (game/worldLoad.js).
 */
import { COSMETICS, FACTORY_PALETTE, cleanCosmetics, starsFor, unlocked } from '../career/catalog.js';
import { careerRank, careerStars, careerView, flush, setCosmetics, setLook } from '../career/career.js';
import { GARAGE, cleanLook, machine } from '../career/garage.js';
import { tr } from '../core/i18n.js';
import { runHooks } from '../game/hooks.js';
import { loadGame } from '../game/worldLoad.js';
import { placesOf, rideStars } from '../toybox/briefs.js';
import { PLACES } from '../toybox/catalog.js';
import { craftIcon, craftName } from './craftIcons.js';

const GROUPS = [['jet', 'Islands and Toybox'], ['armed', 'Toybox: armed'], ['craft', 'Toybox: toy craft'], ['machine', 'Toybox: machines']];
const KINDS = { paint: 'Paint', decal: 'Decal', extra: 'Extra', title: 'Title', trail: 'Trail' };
const ISLAND_MISSIONS = [0, 1, 3]; // finished on the Islands: as good as a finished mission of the Toybox, and as three stars
const NO_EXTRA = { id: 'none', name: 'None' };
// The team band preview (D-07). Colours copied from src/net/protocol.js TEAMS: single-player code must not import src/net
const TEAM_BANDS = [{ name: 'Red', color: 0xff4d4d }, { name: 'Blue', color: 0x4da6ff }];
const css = hex => `#${hex.toString(16).padStart(6, '0')}`;
const rgbCss = ([r, g, b]) => `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });

// --- The looks being chosen: { cosmetics, looks }, and which of them the player has touched (an import on the Pilot tab must not be
// overwritten by a draft nobody changed) ---
let draft = null, touched = new Set(), current = 'jet', band = null;
export function openGarage(id) {
    draft = null; touched = new Set(); band = null;
    current = machine(id) ? id : 'jet';
}
function freshen() {
    const now = careerView(), looks = {};
    for (const { id } of GARAGE) looks[id] = touched.has(id) ? draft.looks[id] : { ...now.garage.looks[id] };
    draft = { cosmetics: touched.has('pilot') ? draft.cosmetics : { ...now.cosmetics }, looks };
}
const isOpen = it => unlocked(it, careerRank().rank, careerStars());
const extraOpen = (id, n) => n <= 0 || rideStars(id) >= [0, 1, 3][n] || (id === 'jet' && careerView().stats.missions >= ISLAND_MISSIONS[n]);
/** The jet's paint, decal, title and trail are the pilot's `cosmetics`, which other players see; everything else is a machine's look. */
const ofPilot = (id, kind) => id === 'jet' && kind !== 'extra';
const chosen = (id, kind) => (ofPilot(id, kind) ? draft.cosmetics[kind] : draft.looks[id][kind]) ?? COSMETICS[kind]?.[0].id ?? 'none';
function choose(id, kind, value) {
    if (ofPilot(id, kind)) { draft.cosmetics = { ...draft.cosmetics, [kind]: value }; touched.add('pilot'); }
    else { draft.looks[id] = { ...draft.looks[id], [kind]: value }; touched.add(id); }
}
const isFactory = id => !cleanLook(id, draft.looks[id]) && (id !== 'jet' || (chosen('jet', 'paint') === 'factory' && chosen('jet', 'decal') === 'none'));

export function commitLooks() {
    if (!draft || !touched.size) return;
    const before = careerView(), stars = careerStars(), rank = careerRank().rank, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const pilot = cleanCosmetics(draft.cosmetics, rank, stars), repaint = touched.has('pilot') && !same(pilot, before.cosmetics);
    const changed = GARAGE.filter(({ id }) => touched.has(id) && !same(cleanLook(id, draft.looks[id], isOpen), before.garage.looks[id] ?? null));
    if (repaint) setCosmetics(pilot);
    for (const { id } of changed) setLook(id, cleanLook(id, draft.looks[id], isOpen) ?? {});
    touched = new Set();
    if (!repaint && !changed.length) return;
    flush();
    if (changed.length) runHooks('looksChanged'); // player/dress.js
    if (repaint) runHooks('cosmeticsChanged', careerView().cosmetics); // player/paint.js dresses the own plane; a multiplayer room is joined again so that others see it
}

// --- The turntable: its own small renderer and scene, alive only while the tab is shown ---
const CRAFTS = { // the toy craft; the vehicles list themselves (player/vehicles/index.js)
    cardboard: () => import('../toybox/crafts/cardboard.js').then(m => m.cardboardShuttle), firefly: () => import('../toybox/crafts/firefly.js').then(m => m.firefly),
    shuttle: () => import('../toybox/crafts/shuttle.js').then(m => m.giftShopShuttle), rocket: () => import('../toybox/crafts/tinRocket.js').then(m => m.tinRocket),
    wyvern: () => import('../toybox/crafts/wyvern.js').then(m => m.wyvern), gryphon: () => import('../toybox/crafts/gryphon.js').then(m => m.gryphon),
};
const SIZE = 4.35; // every machine is shown this big: half its length, about
let preview = null, G = null, lastGl = null, asked = 0; // G: the game's modules, once they were needed · lastGl: the last preview's context, so a probe can check it was really released
const models = new Map(); // machine → a copy of its model

async function fetchTools() {
    await loadGame();
    const [paint, dress, props, ride, craft, off, list] = await Promise.all([import('../player/paint.js'), import('../player/dress.js'), import('../player/props.js'), import('../player/vehicle.js'), import('../player/craft.js'), import('../core/offSeed.js'), import('../player/vehicles/index.js')]);
    G = { ...paint, ...dress, ...props, ...ride, ...craft, ...off, ...list };
}
/** A copy of the machine's model: the game may be flying the model itself, behind the menu. */
async function copyOf(id) {
    if (!models.has(id)) {
        const make = CRAFTS[id] ? await CRAFTS[id]() : (await G.VEHICLES[id]()).default;
        models.set(id, G.offSeed(() => (CRAFTS[id] ? G.craft.now?.id === id ? G.craft.now.group : make().group : G.modelOf(make)).clone(true)));
    }
    return models.get(id);
}
/** Put the chosen machine on the turntable, in the draft's looks. */
async function showModel() {
    if (!preview || !G) return;
    const id = current, turn = ++asked, m = machine(id);
    let model;
    try { model = id === 'jet' ? G.offSeed(() => G.buildPaintedPlane(draft.cosmetics, { band: band === null ? null : TEAM_BANDS[band].color })) : await copyOf(id); }
    catch (e) { console.warn('garage preview:', e); preview?.table.clear(); return; }
    if (turn !== asked || !preview) return; // another was chosen meanwhile
    preview.table.clear(); preview.table.scale.setScalar(1); preview.table.position.set(0, 0, 0); preview.table.rotation.y = 0;
    model.removeFromParent(); G.dress(model, id, {}); model.updateMatrixWorld(true); // (measured bare and by itself)
    const box = new THREE.Box3().setFromObject(model), at = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    let r = Math.max(Math.hypot(size.x, size.z) / 2.15, size.y / 1.5);
    if (m.view) { at.set(0, m.view[0], 0); r = m.view[1]; }
    G.dress(model, id, draft.looks[id]);
    const holder = G.offSeed(() => new THREE.Group()); holder.add(model); holder.position.copy(at).negate();
    preview.table.add(holder); preview.table.scale.setScalar(SIZE / r); preview.reach = r;
    preview.worn = null; model.traverse(o => { if (o.name === 'worn' && o.isGroup) preview.worn = o; });
    preview.canvas.setAttribute('aria-label', tr(craftName(id))); preview.canvas.dataset.shows = id;
}
async function startPreview(host) {
    if (!G) {
        const wait = el('span', 'plane-preview-wait', tr('Loading…'));
        host.prepend(wait);
        try { await fetchTools(); } catch (e) { console.warn('garage preview:', e); wait.textContent = tr('Preview unavailable'); return; }
        wait.remove();
        if (!host.isConnected || preview) return; // the tab was left meanwhile
    }
    const canvas = el('canvas', 'plane-preview-canvas');
    canvas.setAttribute('role', 'img');
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); }
    catch (e) { console.warn('garage preview:', e); host.prepend(tr('Preview unavailable')); return; }
    host.prepend(canvas);
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the game's look (core/scene.js)
    renderer.useLegacyLights = true;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    preview = G.offSeed(() => {
        const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xfff1dc, 1.15), camera = new THREE.PerspectiveCamera(30, 16 / 10, 0.5, 100), table = new THREE.Group();
        sun.position.set(5, 8, 6);
        scene.add(new THREE.AmbientLight(0xffffff, 0.3), new THREE.HemisphereLight(0xd4e6ff, 0x55633a, 0.75), sun, table);
        camera.position.set(8.6, 5.6, 11.2); camera.lookAt(0, 0.1, 0);
        return { renderer, canvas, scene, camera, table, raf: 0, w: 0, h: 0, worn: null };
    });
    let yaw = 0.35, held = null, before = 0;
    canvas.addEventListener('pointerdown', e => { held = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (held !== null) { yaw += (e.clientX - held) * 0.012; held = e.clientX; } });
    for (const over of ['pointerup', 'pointercancel']) canvas.addEventListener(over, () => { held = null; });
    showModel();
    const frame = t => {
        if (preview?.canvas !== canvas) return;
        preview.raf = requestAnimationFrame(frame);
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        if (w !== preview.w || h !== preview.h) {
            preview.w = w; preview.h = h;
            renderer.setSize(w, h, false);
            preview.camera.aspect = w / h; preview.camera.updateProjectionMatrix();
        }
        if (held === null) yaw += Math.min(60, t - before) * 0.0004;
        before = t;
        preview.table.rotation.y = yaw;
        if (preview.worn) G.stepProps(preview.worn, t / 1000);
        renderer.render(preview.scene, preview.camera);
    };
    preview.raf = requestAnimationFrame(frame);
}
export function closeGarage() {
    asked++;
    if (!preview) return;
    const { renderer, canvas, raf } = preview;
    preview = null;
    cancelAnimationFrame(raf);
    lastGl = renderer.getContext();
    renderer.dispose();
    renderer.forceContextLoss(); // a phone allows few WebGL contexts: give this one back now
    canvas.remove();
    // Paints, badges and trinkets stay cached: what is flown wears the same ones
}
export const _garageDebug = () => ({ previewing: !!preview, contextLost: lastGl ? lastGl.isContextLost() : null, machine: current, reach: preview?.reach ?? null });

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
    const title = COSMETICS.title.find(t => t.id === draft.cosmetics.title)?.text ?? '';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff'; ctx.font = "bold 22px 'Share Tech Mono', monospace";
    ctx.fillText(tr('Pilot'), TAG_W / 2 + 3, title ? 22 : TAG_H / 2);
    if (title) { ctx.fillStyle = '#ffcc33'; ctx.font = "italic 15px 'Share Tech Mono', monospace"; ctx.fillText(tr(title), TAG_W / 2 + 3, 46); }
    canvas.setAttribute('aria-label', title ? tr`Name tag: Pilot, ${title}` : tr('Name tag: Pilot'));
}

// --- What can be chosen ---
function swatch(kind, it) {
    if (kind === 'trail') {
        const sw = el('span', it.color ? 'cos-swatch' : 'cos-swatch cos-swatch-off');
        if (it.color) sw.style.background = rgbCss(it.color);
        return sw;
    }
    const m = machine(current), own = it.id === 'factory' && m.body.length, [a, b, c] = own ? [m.body[0], m.body[1] ?? m.body[0], m.trim[0]] : it.palette ?? FACTORY_PALETTE, sw = el('span', 'cos-swatch cos-paint');
    sw.style.background = `linear-gradient(115deg, ${css(a)} 0 50%, ${css(b)} 50% 72%, ${css(c)} 72%)`;
    return sw;
}
function lockText(kind, it, n) {
    if (kind !== 'extra') return isOpen(it) ? '' : tr`🔒 Rank ${it.unlock} or ★ ${starsFor(it.unlock)}`;
    if (extraOpen(current, n)) return '';
    if (current === 'jet') return n === 1 ? tr('🔒 Finish a mission in it') : tr('🔒 ★★★ in it, or 3 missions on the Islands');
    return n === 1 ? tr('🔒 Finish a mission in it') : tr('🔒 ★★★ for a mission in it');
}
function itemButton(kind, it, n) {
    const b = el('button', 'cos-item'), lock = lockText(kind, it, n);
    b.type = 'button'; b.dataset.kind = kind; b.dataset.id = it.id;
    if (kind === 'trail' || kind === 'paint') b.append(swatch(kind, it));
    b.append(el('span', kind === 'title' && it.text ? 'cos-name cos-title-text' : 'cos-name', kind === 'title' && it.text ? `“${tr(it.text)}”` : tr(it.name)));
    if (lock) { b.disabled = true; b.classList.add('locked'); b.append(el('span', 'cos-lock', lock)); }
    b.setAttribute('aria-pressed', String(chosen(current, kind) === it.id));
    return b;
}
function pickers(box, onPick) {
    const m = machine(current), kinds = ['paint', 'extra', ...(current === 'jet' || m.badges.length ? ['decal'] : []), ...(current === 'jet' ? ['title', 'trail'] : [])];
    for (const kind of kinds) {
        const row = el('div', `cos-row cos-${kind}`), items = el('div', 'cos-items');
        items.setAttribute('role', 'group'); items.setAttribute('aria-label', tr(KINDS[kind]));
        for (const [i, it] of (kind === 'extra' ? [NO_EXTRA, ...m.extras] : COSMETICS[kind]).entries()) {
            const b = itemButton(kind, it, i - 1);
            b.addEventListener('click', () => {
                choose(current, kind, it.id);
                for (const x of items.children) x.setAttribute('aria-pressed', String(x === b));
                onPick();
            });
            items.append(b);
        }
        row.append(el('h3', '', tr(KINDS[kind])), items);
        box.append(row);
    }
}
function bandToggle(onBand) {
    const row = el('div', 'cos-band');
    row.setAttribute('role', 'group'); row.setAttribute('aria-label', tr('Team colours preview'));
    row.append(el('span', 'cos-band-label', tr('Team colours')));
    for (const [i, t] of [[null, { name: 'None' }], ...TEAM_BANDS.map((t, k) => [k, t])]) {
        const b = el('button', 'cos-band-btn', tr(t.name));
        b.type = 'button'; b.dataset.band = i === null ? 'none' : t.name.toLowerCase();
        if (t.color) b.style.setProperty('--band', css(t.color));
        b.setAttribute('aria-pressed', String(band === i));
        b.addEventListener('click', () => {
            band = i;
            for (const x of row.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
            onBand();
        });
        row.append(b);
    }
    return row;
}
function where(id) {
    const places = placesOf(id);
    return id === 'jet' ? tr`All of the Islands, and ${places.length} places of the Toybox` : places.map(p => tr(p.name)).join(' · ');
}

// --- The tab ---
export function renderGarage(host) {
    freshen();
    const rail = el('div', 'garage-rail'), stage = el('div', 'plane-preview'), side = el('div', 'plane-pickers'), wrap = el('div', 'garage');
    rail.setAttribute('role', 'tablist'); rail.setAttribute('aria-label', tr('Machines'));
    const about = el('div', 'garage-about'), name = el('strong', 'garage-name'), place = el('span', 'garage-where'), more = el('div', 'garage-jet');
    about.append(name, place); stage.append(about, more);
    wrap.append(rail, stage, side);
    host.replaceChildren(wrap);
    const tiles = GROUPS.flatMap(([group, title]) => {
        const box = el('div', 'garage-group');
        box.setAttribute('role', 'presentation');
        rail.append(el('h3', '', tr(title)), box);
        return GARAGE.filter(m => m.group === group).map(m => {
            const b = el('button', 'garage-pick');
            b.type = 'button'; b.dataset.machine = m.id; b.setAttribute('role', 'tab');
            b.innerHTML = craftIcon(m.id); b.append(el('span', '', tr(craftName(m.id))));
            b.addEventListener('click', () => { if (current !== m.id) select(m.id); });
            box.append(b);
            return b;
        });
    });
    rail.addEventListener('keydown', e => { // as the Hangar's own tabs; a gamepad's ← / → come here as arrow keys, too
        const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key], i = tiles.indexOf(document.activeElement);
        if (!step || i < 0) return;
        e.preventDefault();
        const next = tiles[(i + step + tiles.length) % tiles.length];
        select(next.dataset.machine); next.focus();
    });
    const mark = () => { for (const b of tiles) b.classList.toggle('changed', !isFactory(b.dataset.machine)); };
    function select(id) {
        current = id;
        for (const b of tiles) {
            const on = b.dataset.machine === id;
            b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
            if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        name.textContent = tr(craftName(id)); place.textContent = where(id);
        more.replaceChildren(); side.replaceChildren();
        const tag = id === 'jet' ? el('canvas', 'plane-tag') : null;
        const refresh = () => { showModel(); mark(); if (tag) drawTag(tag); };
        if (tag) { tag.setAttribute('role', 'img'); more.append(bandToggle(refresh), tag); }
        side.append(el('p', 'garage-stars', tr`Rank ${careerRank().rank} · ★ ${careerStars()} of ${PLACES.length * 3}. Paints, decals, titles and trails open with either.`));
        pickers(side, refresh);
        const all = el('button', 'cos-item garage-all', tr('This paint on every machine'));
        all.type = 'button';
        all.addEventListener('click', () => { const paint = chosen(current, 'paint'); for (const m of GARAGE) choose(m.id, 'paint', paint); mark(); });
        side.querySelector('.cos-paint').append(all);
        refresh();
    }
    select(current);
    startPreview(stage);
}
