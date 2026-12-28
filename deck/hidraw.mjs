/**
 * The Deck's controller through Linux itself (/dev/hidraw*), only for reading: the second way to the raw reports, should the
 * browser's own (WebHID) not work under Steam.
 *   listDeck()                          [{ node, controller, access }] of the Deck's input devices; `controller`: the one that sends reports
 *   readDeck(node, onReport) → stop()   the newest report about 60 times a second, as a Uint8Array
 */
import { accessSync, closeSync, constants, openSync, readdirSync, readFileSync, readSync } from 'node:fs';

const SYS = '/sys/class/hidraw', DECK_ID = /^HID_ID=\w+:000028DE:00001205$/im, FRAME_MS = 16, MOST = 64;

function access(path) {
    try { accessSync(path, constants.R_OK | constants.W_OK); return 'rw'; } catch { /* not both */ }
    try { accessSync(path, constants.R_OK); return 'r'; } catch { return 'none'; }
}
export function listDeck(sys = SYS, dev = '/dev') {
    let names;
    try { names = readdirSync(sys); } catch { return []; } // no such devices here
    const found = [];
    for (const name of names) {
        try {
            if (!DECK_ID.test(readFileSync(`${sys}/${name}/device/uevent`, 'utf8'))) continue;
            const about = readFileSync(`${sys}/${name}/device/report_descriptor`);
            found.push({ node: `${dev}/${name}`, controller: about[0] === 0x06 && about[2] === 0xff, access: access(`${dev}/${name}`) }); // a usage page of the maker's own; its mouse and keyboard have standard ones
        } catch { /* gone meanwhile */ }
    }
    return found;
}
export function readDeck(node, onReport) {
    const file = openSync(node, constants.O_RDONLY | constants.O_NONBLOCK), report = new Uint8Array(64);
    let open = true;
    const stop = () => { if (open) { open = false; clearInterval(timer); closeSync(file); } };
    const timer = setInterval(() => {
        let got = 0;
        try { for (let i = 0; i < MOST; i++) { const n = readSync(file, report, 0, 64, null); if (n <= 0) break; got = n; } }
        catch (e) { if (e.code !== 'EAGAIN') { stop(); return; } } // EAGAIN: nothing more just now
        if (got) onReport(report.slice(0, got));
    }, FRAME_MS);
    return stop;
}
