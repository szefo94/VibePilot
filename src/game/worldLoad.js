/**
 * When the world is built.
 *
 * Building the islands holds the page for a moment (seconds on a slow machine), and at the start menu nobody knows yet what will be
 * flown: another place or another map is another page. So a page that opens at its menu builds nothing until Start, or until
 * the map is to be seen (ui/mapPicker.js). A page already in the air (?autostart) and a multiplayer page (a room has chosen
 * its map) build at once.
 *
 *   setWorld(build, waits)   main.js: how the world is built, and whether that waits for loadWorld()
 *   loadWorld()              build it now, once; resolves when it stands and has been drawn. The menu gets a frame first, to say so
 *   worldLoaded()            does it stand?
 *
 * The map must not depend on how long the menu was open: while the world waits, Math.random runs on the private stream (core/offSeed.js),
 * and the build goes on in the seeded one exactly where it would have begun.
 */
import { holdSeed } from '../core/offSeed.js';

let build = null, release = null, loaded = false, loading = null, set;
const known = new Promise(done => { set = done; });
const frames = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));

export const worldLoaded = () => loaded;
function make() { release?.(); build(); loaded = true; }

export function setWorld(how, waits) {
    build = how;
    if (waits) release = holdSeed(); else make();
    set();
}
export function loadWorld() {
    return loading ??= known.then(async () => { if (loaded) return; await frames(); make(); await frames(); });
}
