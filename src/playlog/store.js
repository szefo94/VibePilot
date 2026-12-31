/**
 * Where recorded flights (record.js) are kept, and Settings → Game, which gives them out. Part of the start menu: no three.js.
 *
 *   openSink()    → { add(id, n, place, text, last) } or null: nothing is to be recorded here
 *
 * With the local server (npm run serve, scripts/playlog.mjs) they are files in its folder playlog/. Elsewhere (GitHub Pages, the Steam
 * Deck's app) they are kept in this browser, IndexedDB, only when the player has switched it on, until they save them as one file or
 * delete them. Nothing is ever sent anywhere else.
 */
import { onLanguage, tr } from '../core/i18n.js';
import { onSettingChange, savedSetting } from '../core/settings.js';
import { storageGet, storageSet } from '../core/storage.js';

const DESK = 'playlog', ASK_MS = 15000; // (asked while the world is built, which can take seconds)
const HOME = /^(localhost$|127\.|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\.local$/.test(location.hostname); // where a local server can be: nobody else is asked
const FLIGHTS_MAX = 80, CHARS_MAX = 60e6; // kept in the browser: beyond that the oldest go

let asked = null;
/** Is there a server that keeps flights? → what it says, or null */
const desk = () => (asked ??= !HOME ? Promise.resolve(null) : fetch(DESK, { cache: 'no-store', signal: AbortSignal.timeout(ASK_MS) }).then(r => (r.ok ? r.json() : null)).then(d => (d?.keeps === 'flights' ? d : null)).catch(() => null));

// --- In the browser ---
const done = request => new Promise((good, bad) => { request.onsuccess = () => good(request.result); request.onerror = () => bad(request.error); });
let opened = null;
const db = () => (opened ??= new Promise((good, bad) => {
    const r = indexedDB.open('vibepilot-playlog', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('flights', { keyPath: 'id' }); r.result.createObjectStore('pieces', { keyPath: ['id', 'n'] }); };
    r.onsuccess = () => good(r.result); r.onerror = () => bad(r.error);
}));
const all = id => IDBKeyRange.bound([id, 0], [id, Infinity]);
async function put(id, n, place, text) {
    const tx = (await db()).transaction(['flights', 'pieces'], 'readwrite'), flights = tx.objectStore('flights'), was = flights.get(id);
    tx.objectStore('pieces').put({ id, n, text });
    was.onsuccess = () => { const kept = was.result ?? { id, at: Date.now(), place, size: 0 }; kept.size += text.length; flights.put(kept); };
    await new Promise((good, bad) => { tx.oncomplete = good; tx.onerror = tx.onabort = () => bad(tx.error); });
}
/** The last piece of a flight: a page that closes writes nothing into the base any more, so it waits here for the next page. */
const TAIL = 'vibepilot_playlog_tail';
async function takeTail() {
    const text = storageGet(TAIL); if (!text) return;
    storageSet(TAIL, '');
    try { const { id, n, place, piece } = JSON.parse(text); await put(id, n, place, piece); } catch (e) { console.warn('playlog:', e); }
}
async function prune() {
    const tx = (await db()).transaction(['flights', 'pieces'], 'readwrite'), list = (await done(tx.objectStore('flights').getAll())).sort((a, b) => b.at - a.at); let size = 0;
    list.forEach((f, i) => { size += f.size; if (i >= FLIGHTS_MAX || size > CHARS_MAX) { tx.objectStore('flights').delete(f.id); tx.objectStore('pieces').delete(all(f.id)); } });
}
const count = async () => done((await db()).transaction('flights').objectStore('flights').count());
async function everything() {
    const tx = (await db()).transaction(['flights', 'pieces']), list = (await done(tx.objectStore('flights').getAll())).sort((a, b) => a.at - b.at), out = [];
    for (const f of list) for (const piece of await done(tx.objectStore('pieces').getAll(all(f.id)))) out.push(piece.text);
    return out;
}
async function clear() { const tx = (await db()).transaction(['flights', 'pieces'], 'readwrite'); tx.objectStore('flights').clear(); tx.objectStore('pieces').clear(); await new Promise(good => { tx.oncomplete = good; }); }

export async function openSink() {
    const choice = savedSetting('playLog'); if (choice === 'off') return null;
    const server = await desk();
    if (server) return { build: server.version ?? '', async add(id, n, place, text, last) {
        // `last`: the page is closing; the browser still sends this, up to 64 KB
        const r = await fetch(DESK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, place, text }), keepalive: last && text.length < 50000 });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
    } };
    if (choice !== 'on') return null;
    try { await takeTail(); await prune(); } catch (e) { console.warn('playlog:', e); return null; } // (a private window)
    return { build: document.lastModified, async add(id, n, place, piece, last) { if (last) storageSet(TAIL, JSON.stringify({ id, n, place, piece })); else await put(id, n, place, piece); } };
}

// --- Settings → Game ---
const row = document.getElementById('playlog-kept'), button = name => row?.querySelector(`[data-playlog="${name}"]`);
let sure = false;
/** The buttons are there as long as this browser keeps something. */
async function show() {
    sure = false;
    let n = 0; try { await takeTail(); n = await count(); } catch { /* no IndexedDB here: nothing is kept */ }
    row.hidden = !n; if (!n) return; // (hidden, so its words stay the page's own, which the language switch knows)
    button('save').textContent = tr`Save the recordings (${n})`; button('delete').textContent = tr('Delete them');
}
async function save() {
    const name = `vibepilot-playlog-${new Date().toISOString().slice(0, 10)}`, parts = await everything();
    const text = new File(parts, `${name}.txt`, { type: 'text/plain' });
    if (document.body.classList.contains('touch') && navigator.canShare?.({ files: [text] })) { try { await navigator.share({ files: [text] }); } catch { /* changed their mind */ } return; }
    const href = URL.createObjectURL(new Blob(parts, { type: 'application/x-ndjson' }));
    Object.assign(document.createElement('a'), { href, download: `${name}.jsonl` }).click();
    setTimeout(() => URL.revokeObjectURL(href), 60000);
}
if (row) {
    button('save').addEventListener('click', () => save().catch(e => console.warn('playlog:', e)));
    button('delete').addEventListener('click', async () => {
        if (!sure) { sure = true; button('delete').textContent = tr('Press again to delete'); return; }
        try { await clear(); } catch (e) { console.warn('playlog:', e); }
        await show(); if (row.hidden) document.querySelector('[data-setting="playLog"]').focus();
    });
    document.addEventListener('click', e => { if (e.target.closest?.('[data-action="settings"]')) show(); });
    onLanguage(show); onSettingChange(key => { if (key === 'playLog') show(); });
}
