/**
 * Playing without a network: a service worker that keeps one whole copy of the game in the browser (src/ui/offline.js registers
 * it and shows how far it is; README, "Playing offline").
 *
 * The newest game always wins. Every opening of the page asks the network for index.html first:
 *   the same version as the copy   → the page comes from the copy, all of it: nothing else is downloaded
 *   another version                → the page comes from the network, as if there were no copy, and a new copy is made behind it
 *   no answer in PATIENCE_MS       → the page comes from the copy
 * So a merge is seen at the first opening with a network, and one page never mixes two versions.
 *
 * What tells versions apart is the ETag of index.html. GitHub Pages writes every file anew at each deploy, so it changes with
 * every deploy, whichever file did. A host without an ETag gets no copy.
 *
 * A copy is a cache of its own, named after its version. It counts only once the DONE entry is in it: until then the last whole
 * copy serves. An interrupted download goes on where it stopped. The files are listed in offline-files.json (npm run preload).
 */
const BASE = new URL('./', self.location).href, PAGE = `${BASE}index.html`, LIST = `${BASE}offline-files.json`, DONE = `${BASE}__whole-copy`;
const COPY = 'vibepilot-game-', FONTS = 'vibepilot-fonts'; // (the site's other projects share its caches: touch no other name)
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const PATIENCE_MS = 4000, LANES = 6;
const DEPLOY_MS = 120000; // the files of one deploy are written within seconds; one older than the page by this is from the deploy before
const ANY = { ignoreSearch: true, ignoreVary: true };

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

const versionOf = response => response.headers.get('ETag')?.replace(/^W\//, '').replace(/"/g, '') ?? null;
const writtenAt = response => Date.parse(response.headers.get('Last-Modified') ?? '');

/** The page as it is on the network now. Rejects without a network, and after `patience` ms without an answer. */
async function livePage(patience) {
    const giveUp = new AbortController(), timer = setTimeout(() => giveUp.abort(), patience);
    try { return await fetch(PAGE, { cache: 'no-cache', signal: giveUp.signal }); } finally { clearTimeout(timer); } // (from here on the body may take its time)
}
/** The whole copy there is: { version, cache }, or null. */
async function wholeCopy() {
    try {
        for (const name of await caches.keys()) {
            if (!name.startsWith(COPY)) continue;
            const cache = await caches.open(name);
            if (await cache.match(DONE)) return { version: name.slice(COPY.length), cache };
        }
    } catch { /* storage refused (a private window): the network serves, as without this worker */ }
    return null;
}

// --- Serving ---
const fromCopy = new Map(); // a page's client id → its files come from the copy
let latest = false;         // the same of the page opened last, for a client not known by its id (a page's own workers)

async function servePage(id) {
    const copy = await wholeCopy();
    let live = null;
    try { live = await livePage(copy ? PATIENCE_MS : 60000); } catch { /* no network */ }
    const saved = copy && !(live?.ok && versionOf(live) !== copy.version) ? await copy.cache.match(PAGE) : null;
    latest = !!saved;
    if (fromCopy.size > 50) fromCopy.clear();
    if (id) fromCopy.set(id, latest);
    return saved ?? live ?? Response.error();
}
async function serveFile(request, id) {
    const saved = async () => (await wholeCopy())?.cache.match(request, ANY);
    if (fromCopy.get(id) ?? latest) return (await saved()) ?? fetch(request);
    try { return await fetch(request); } catch (e) { const file = await saved(); if (file) return file; throw e; }
}
/** Google's fonts, kept at the first use: their addresses carry a version, so a kept one is never out of date. */
async function font(url) {
    const cache = await caches.open(FONTS).catch(() => null), kept = await cache?.match(url, { ignoreVary: true });
    if (kept) return kept;
    const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (response.ok) await cache?.put(url, response.clone()).catch(() => {}); // (no room: used all the same)
    return response;
}
self.addEventListener('fetch', e => {
    const { request } = e, url = new URL(request.url);
    if (request.method !== 'GET') return;
    if (FONT_HOSTS.includes(url.hostname)) { e.respondWith(font(request.url)); return; }
    if (!url.href.startsWith(BASE) || url.href === self.location.href) return;
    const address = url.origin + url.pathname;
    if (request.mode !== 'navigate') e.respondWith(serveFile(request, e.clientId));
    else if (address === BASE || address === PAGE) e.respondWith(servePage(e.resultingClientId));
});

// --- Saving ---
let told = Promise.resolve(); // in the order they were said
const tell = message => (told = told.then(async () => { for (const client of await self.clients.matchAll({ includeUncontrolled: true })) client.postMessage({ offline: message }); }));

/** One file of the version `page` belongs to; null when the host has no such file (the list is ahead of it: the rest still plays). */
async function fresh(url, page) {
    const old = r => writtenAt(r) < writtenAt(page) - DEPLOY_MS;
    let response = await fetch(url, { cache: 'no-cache' });
    if (response.ok && old(response)) response = await fetch(`${url}?v=${versionOf(page)}`, { cache: 'reload' }); // a store on the way still has the last deploy's: go round it
    if (response.status === 404) { console.warn('offline: no such file', url); return null; }
    if (!response.ok || old(response)) throw new Error(`${url}: ${response.status}`);
    return response;
}
async function saveFonts(sheets) {
    for (const sheet of sheets) {
        try {
            const css = await (await font(sheet)).text();
            for (const [, set, url] of css.matchAll(/\/\* ([\w-]+) \*\/[^}]*?url\((https:[^)]+)\)/g)) if (set.startsWith('latin')) await font(url);
        } catch { /* the page has other fonts to fall back on */ }
    }
}
async function makeCopy() {
    let page;
    try { page = await livePage(15000); } catch { page = null; }
    const copy = await wholeCopy(), version = page?.ok ? versionOf(page) : null;
    if (copy && (!version || copy.version === version)) return { state: 'ready', network: !!page, again: !page };
    if (!version) return { state: 'failed', again: !page }; // (a host without an ETag: asking again would not help)

    const html = await page.blob(); // now: the connection will not wait for the rest
    const name = COPY + version, cache = await caches.open(name);
    const { files, fonts } = await (await fresh(LIST, page)).json();
    const have = new Set((await cache.keys()).map(r => r.url)), left = files.map(f => BASE + f).filter(url => url !== PAGE && !have.has(url));
    let done = files.length - left.length, shown = -1, broken = null;
    await Promise.all(Array.from({ length: LANES }, async () => {
        while (left.length) {
            const url = left.pop();
            try { const response = await fresh(url, page); if (response) await cache.put(url, response); } catch (e) { broken ??= e; left.length = 0; return; } // (the other lanes end with the file they are at)
            const percent = Math.floor(++done / files.length * 100);
            if (percent !== shown) { shown = percent; tell({ state: 'saving', percent }); }
        }
    }));
    if (broken) throw broken;
    await saveFonts(fonts);
    if (versionOf(await livePage(15000)) !== version) { await caches.delete(name); throw new Error('a new version came out meanwhile'); }
    await cache.put(PAGE, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
    await cache.put(DONE, new Response(''));
    for (const other of await caches.keys()) if (other.startsWith(COPY) && other !== name) await caches.delete(other);
    return { state: 'ready', network: true };
}
let making = null; // one at a time, however many pages ask
self.addEventListener('message', e => {
    if (e.data !== 'save') return;
    making ??= makeCopy().catch(async error => { // broken off: the last whole copy still plays, and the page asks again
        console.warn('offline:', error);
        return { state: await wholeCopy() ? 'ready' : 'failed', network: true, again: true };
    }).finally(() => { making = null; });
    e.waitUntil(making.then(tell));
});
