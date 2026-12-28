/**
 * New versions of the app itself (the game inside is always the published one). The start page asks; nothing is fetched unasked.
 *   newVersion() → '0.3.0' | null     null: none, no network, or not started from an AppImage
 *   update(onPercent)                 downloads it, puts it in the place of this file and starts it; throws when it cannot
 * The file keeps its name and place, so its entry in Steam stays good. electron-updater compares the download with the checksum
 * in latest-linux.yml, which `npm run build` writes: both files belong to a release (README.md).
 */
import { accessSync, constants } from 'node:fs';
import { dirname } from 'node:path';
import { app } from 'electron';
import updater from 'electron-updater';

const FILE = process.env.APPIMAGE; // set by the AppImage itself
let ready = false;

function start() {
    const { autoUpdater } = updater;
    if (ready) return autoUpdater;
    ready = true;
    autoUpdater.autoDownload = false; autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.disableDifferentialDownload = true; // the whole file each time: slower and simpler
    autoUpdater.on('error', e => console.warn('update:', e.message));
    if (process.env.VIBEPILOT_UPDATES) autoUpdater.setFeedURL({ provider: 'generic', url: process.env.VIBEPILOT_UPDATES }); // (for tests)
    return autoUpdater;
}
export async function newVersion() {
    if (!FILE || !app.isPackaged) return null;
    try {
        const found = await start().checkForUpdates();
        return found?.isUpdateAvailable ? found.updateInfo.version : null;
    } catch { return null; }
}
export async function update(onPercent) {
    const autoUpdater = start(), progress = p => onPercent(Math.round(p.percent));
    accessSync(dirname(FILE), constants.W_OK);
    autoUpdater.on('download-progress', progress);
    try { await autoUpdater.downloadUpdate(); } finally { autoUpdater.off('download-progress', progress); }
    app.releaseSingleInstanceLock(); // else the new version would find this one and give way to it
    autoUpdater.quitAndInstall(true, true);
}
