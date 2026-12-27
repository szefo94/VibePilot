/**
 * When the game is fetched, and when its world is built.
 *
 * The page opens as a menu and nothing more (src/boot.js): some seventy small files, no three.js, no plane, no displays. At the menu
 * nobody knows yet what will be flown, and another place or another map is another page. So the game — src/main.js and the two hundred
 * files behind it — is fetched on Start, or when something of it is to be seen: the map (ui/mapPicker.js) or the plane in the Hangar.
 * Building the islands holds the page for a moment more (seconds on a slow machine), and waits for Start or the map. A page already in the
 * air (?autostart) and a multiplayer page (a room has chosen its map) do both at once.
 *
 *   loadGame()               fetch and run main.js, once; resolves when it has run. Hook gameReady follows two frames later
 *   gameLoaded()             has it run?
 *   holdMenu()               boot.js: the map's numbers wait behind the menu too, until the game's first module lets go (core/seedGate.js)
 *   holdWorld()              main.js, once every module has run: the map's numbers wait from here to the build
 *   setWorld(build, waits)   main.js: how the world is built, and whether that waits for loadWorld()
 *   loadWorld()              build it now, once; resolves when it stands and has been drawn. The menu gets a frame first, to say so.
 *                            Rejects when a file of the game did not arrive: a browser may never ask for that file again on this page
 *   worldLoaded()            does it stand?
 *
 * The map is its seed's alone, not how the page was opened or how long the menu was: until the build, Math.random runs on the private
 * stream (core/offSeed.js), but for the time the game's modules need to run, and the build goes on in the seeded one where they left it. So
 * "Replay this map" (?autostart, whose first frame already flies and makes three.js objects) gives the map that was started from the menu.
 */
import { holdSeed } from '../core/offSeed.js';

let build = null, release = null, game = null, loaded = false, loading = null, set;
const known = new Promise(done => { set = done; });
const frames = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));

export const gameLoaded = () => build !== null;
export const worldLoaded = () => loaded;
export function letGo() { release?.(); release = null; }
function make() { letGo(); build(); loaded = true; }

export function holdMenu() { release = holdSeed(); }
export function holdWorld() { release = holdSeed(); }
export function setWorld(how, waits) {
    build = how;
    if (!waits) make();
    set();
}
export function loadGame() {
    window.__vpFetchGame?.(); // (index.html: every file at once, not one import level after another)
    return game ??= import('../main.js');
}
export function loadWorld() {
    return loading ??= loadGame().then(() => known).then(async () => { if (loaded) return; await frames(); make(); await frames(); });
}
