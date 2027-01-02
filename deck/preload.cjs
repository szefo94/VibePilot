/** Between the pages and the app: the app's own page gets `deck`; in the game only the way back to that page is watched for. */
const { contextBridge, ipcRenderer } = require('electron');

if (location.protocol === 'vibepilot:') {
    const ask = channel => (...args) => ipcRenderer.invoke(channel, ...args);
    contextBridge.exposeInMainWorld('deck', {
        play: ask('play'), quit: ask('quit'), about: ask('about'), read: ask('read'), save: ask('save'), newVersion: ask('newVersion'), update: ask('update'),
        onReport: fn => { ipcRenderer.on('report', (e, bytes) => fn(bytes)); },
        onPercent: fn => { ipcRenderer.on('percent', (e, percent) => fn(percent)); },
    });
} else {
    const VIEW = 8, MENU = 9, HOLD_MS = 2000, LOOK_MS = 100;
    let since = 0;
    setInterval(() => {
        const both = navigator.getGamepads().some(pad => pad?.buttons[VIEW]?.pressed && pad.buttons[MENU]?.pressed);
        if (!both) since = 0;
        else if (!since) since = performance.now();
        else if (performance.now() - since > HOLD_MS) { since = Infinity; ipcRenderer.send('home'); }
    }, LOOK_MS);
}
