/**
 * Run by electron-builder on the unpacked app: a small script takes the program's place and starts it with --ozone-platform=x11.
 * Without it Electron picks Wayland from the session's name and quits when there is no Wayland display, as may happen in the
 * Deck's Game Mode. The switch works only on the command line: from main.mjs it comes too late, and an AppImage passes on none.
 */
import { chmodSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export default async function afterPack({ appOutDir, packager }) {
    const name = packager.executableName, program = join(appOutDir, name);
    renameSync(program, `${program}.bin`);
    writeFileSync(program, `#!/bin/sh\nexec "$(dirname "$(readlink -f "$0")")/${name}.bin" --ozone-platform=x11 "$@"\n`);
    chmodSync(program, 0o755);
}
