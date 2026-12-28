/**
 * VibePilot in a window of its own, for the Steam Deck (README.md).
 *
 * The window opens on the app's own page (app/): play, test the controls, quit. The game itself is not in the app: it is the
 * published one, so a merge is in the app at its next start, and its own offline copy (../sw.js) serves without a network.
 *
 * What a page may do here: the app's page may read the Deck's controller; the game's page gets only what it uses in a browser.
 */
import { app, BrowserWindow, ipcMain, Menu, net, protocol, session } from 'electron';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { listDeck, readDeck } from './hidraw.mjs';
import { newVersion, update } from './updates.mjs';

const HERE = import.meta.dirname, HOME = 'vibepilot://app/index.html';
const GAME = process.env.VIBEPILOT_URL || 'https://szefo94.github.io/VibePilot/'; // (another address: for tests)
const SYSTEM = process.env.VIBEPILOT_HIDRAW?.split(':') ?? []; // (another place for the controller's files: for tests)
const VALVE = 0x28de, DECK = 0x1205;
const FOR_THE_GAME = new Set(['pointerLock', 'fullscreen', 'clipboard-sanitized-write', 'persistent-storage', 'screen-wake-lock']);
const ABORTED = -3; // a page left before it had loaded: no failure

protocol.registerSchemesAsPrivileged([{ scheme: 'vibepilot', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.commandLine.appendSwitch('ignore-gpu-blocklist');     // the Deck's own graphics card, whatever the list says
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // a gamepad's button is no "gesture"
if (!app.requestSingleInstanceLock()) app.quit();

let win = null, stopReading = null;
const isHome = url => { try { return new URL(url).protocol === 'vibepilot:'; } catch { return false; } };
const isGame = url => url.startsWith(GAME);

function goHome(note = '') { win.loadURL(HOME + (note && `?note=${note}`)); }
function letGo() { stopReading?.(); stopReading = null; }

function openWindow() {
    win = new BrowserWindow({
        width: 1280, height: 800, fullscreen: !process.env.VIBEPILOT_WINDOWED, backgroundColor: '#0b1a2b', title: 'VibePilot',
        webPreferences: { preload: join(HERE, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
    });
    const page = win.webContents;
    page.setWindowOpenHandler(() => ({ action: 'deny' }));
    page.on('will-navigate', e => { if (!isHome(e.url) && !isGame(e.url)) e.preventDefault(); });
    page.on('did-start-navigation', e => { if (e.isMainFrame && !e.isSameDocument) letGo(); });
    page.on('did-fail-load', (e, code, what, url, isMainFrame) => { if (isMainFrame && code !== ABORTED && !isHome(url)) goHome('network'); });
    page.on('before-input-event', (e, key) => { if (key.type === 'keyDown' && key.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
    win.on('closed', () => { letGo(); win = null; });
    goHome();
}

function setRights() {
    const s = session.defaultSession;
    const may = (url, permission) => (isHome(url) ? permission === 'hid' : isGame(url) && FOR_THE_GAME.has(permission));
    s.setPermissionRequestHandler((page, permission, answer, about) => answer(may(about.requestingUrl ?? page.getURL(), permission)));
    s.setPermissionCheckHandler((page, permission, origin) => (isHome(origin) ? permission === 'hid' : origin.startsWith(new URL(GAME).origin) && FOR_THE_GAME.has(permission)));
    s.setDevicePermissionHandler(({ deviceType, origin, device }) => deviceType === 'hid' && isHome(origin) && device.vendorId === VALVE && device.productId === DECK);
    // A file the game saves (a career, remarks): no window that asks where, it cannot be answered with a gamepad
    s.on('will-download', (e, item) => item.setSavePath(join(app.getPath('downloads'), item.getFilename().replace(/[/\\]/g, '_'))));
}

function osName() {
    try { return /^PRETTY_NAME="?([^"\n]+)/m.exec(readFileSync('/etc/os-release', 'utf8'))?.[1] ?? process.platform; } catch { return process.platform; }
}
/** An answer for the app's own page only. */
const forHome = (channel, answer) => ipcMain.handle(channel, (e, ...args) => { if (!isHome(e.senderFrame?.url ?? '')) throw new Error('not for this page'); return answer(...args); });
forHome('play', () => { win.loadURL(GAME).catch(() => {}); });                     // (a failure: did-fail-load)
forHome('quit', () => app.quit());
forHome('about', () => ({
    version: app.getVersion(), electron: process.versions.electron, chromium: process.versions.chrome, system: osName(),
    deck: process.env.SteamDeck === '1', steam: !!(process.env.SteamGameId || process.env.SteamAppId),
    desktop: process.env.XDG_CURRENT_DESKTOP || '', devices: listDeck(...SYSTEM),
}));
forHome('read', () => {
    letGo();
    const device = listDeck(...SYSTEM).find(d => d.controller && d.access !== 'none');
    if (!device) return false;
    try { stopReading = readDeck(device.node, bytes => win?.webContents.send('report', bytes)); return true; } catch { return false; }
});
forHome('save', text => {
    for (const place of ['desktop', 'downloads', 'home']) {
        const path = join(app.getPath(place), 'vibepilot-deck.txt');
        try { writeFileSync(path, String(text).slice(0, 20000)); return path; } catch { /* no such folder: the next one */ }
    }
    return null;
});
forHome('newVersion', newVersion);
forHome('update', () => update(percent => win?.webContents.send('percent', percent)));
ipcMain.on('home', e => { if (isGame(e.senderFrame?.url ?? '')) goHome(); }); // View and Menu held in the game (preload.cjs)

app.on('second-instance', () => { win?.show(); win?.focus(); });
app.on('window-all-closed', () => app.quit());
app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('vibepilot', request => {
        const name = new URL(request.url).pathname.slice(1);
        if (!/^[\w-]+\.(html|css|js)$/.test(name)) return new Response('', { status: 404 });
        return net.fetch(pathToFileURL(join(HERE, 'app', name)).href);
    });
    setRights();
    openWindow();
});
