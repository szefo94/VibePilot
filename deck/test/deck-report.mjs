/** The reader of the Deck's raw reports, and the search for its devices (Node only): node deck/test/deck-report.mjs */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseReport, rumbleReport } from '../app/deckReport.js';
import { listDeck } from '../hidraw.mjs';

let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
const near = (a, b) => Math.abs(a - b) < 0.01;

const view = new DataView(new ArrayBuffer(64));
view.setUint16(0, 1, true); view.setUint8(2, 9); view.setUint8(3, 64);
check('a still controller: nothing pressed', Object.values(parseReport(view).buttons).every(b => !b));
view.setUint32(8, 0x80 | 0x8000, true); view.setUint32(12, 0x400, true);
view.setInt16(16, 16384, true); view.setUint16(56, 3277, true);
view.setInt16(30, 1638, true); view.setInt16(32, 3277, true); view.setInt16(34, -1638, true);
view.setInt16(28, 16384, true); view.setUint16(46, 32767, true); view.setInt16(50, -32768, true);
const s = parseReport(view);
check('buttons: A, L5 and R4 only', Object.entries(s.buttons).filter(([, down]) => down).map(([id]) => id).sort().join() === 'a,l5,r4');
check('left trackpad: half to the right, touched', near(s.pads.left.x, 0.5) && s.pads.left.touch && near(s.pads.left.press, 0.1) && !s.pads.right.touch);
check('gyro in degrees a second, axes turned', Math.abs(s.gyro.x - 100) < 1 && Math.abs(s.gyro.y + 100) < 1 && Math.abs(s.gyro.z + 200) < 1);
check('lying flat: 1 g', near(s.accel.y, 1));
check('trigger and stick to the end', s.triggers.right === 1 && s.sticks.left.y === -1);
view.setUint8(2, 4);
check('another kind of report is left alone', parseReport(view) === null);
check('a short report is left alone', parseReport(new DataView(new ArrayBuffer(8))) === null);
const r = rumbleReport(1, 0);
check('rumble: 64 bytes, the left motor alone', r.length === 64 && r[0] === 0xeb && r[5] === 0xff && r[6] === 0xff && r[7] === 0 && r[8] === 0);

const dir = mkdtempSync(join(tmpdir(), 'deck-')), sys = join(dir, 'sys'), dev = join(dir, 'dev');
mkdirSync(dev);
const device = (name, id, descriptor) => {
    mkdirSync(join(sys, name, 'device'), { recursive: true });
    writeFileSync(join(sys, name, 'device/uevent'), `DRIVER=hid-steam\nHID_ID=${id}\nHID_NAME=x\n`);
    writeFileSync(join(sys, name, 'device/report_descriptor'), Buffer.from(descriptor)); writeFileSync(join(dev, name), '');
};
device('hidraw0', '0003:000028DE:00001205', [0x05, 0x01, 0x09, 0x02]);
device('hidraw2', '0003:000028DE:00001205', [0x06, 0xff, 0xff, 0x09, 0x01]);
device('hidraw3', '0003:0000046D:0000C52B', [0x06, 0x00, 0xff, 0x09, 0x01]);
const found = listDeck(sys, dev);
check('of its devices only the controller sends reports', found.length === 2 && found.find(d => d.controller)?.node === join(dev, 'hidraw2') && found.every(d => d.access === 'rw'));
check('no such devices in the system: an empty list', listDeck(join(dir, 'nothing'), dev).length === 0);
rmSync(dir, { recursive: true });
process.exit(failed ? 1 : 0);
