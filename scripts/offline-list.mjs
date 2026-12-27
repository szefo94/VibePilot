// offline-files.json: every file a player's browser keeps to play without a network (sw.js), and the web fonts' style sheets.
//
//   node scripts/offline-list.mjs --write    write it            (part of npm run preload)
//   node scripts/offline-list.mjs --check    exit 1 if it is stale  (part of npm run check)
//
// Only names, no versions or hashes: it changes when a file is added, removed or renamed, never when one is edited, so branches
// worked on side by side do not collide in it.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url))), LIST = 'offline-files.json';
const files = ['index.html', 'manifest.json', 'style.css', 'three.module.min.js'], fonts = new Set();
for (const dir of ['assets', 'src']) {
    for (const entry of await readdir(join(ROOT, dir), { recursive: true, withFileTypes: true })) {
        if (entry.isFile() && /\.(js|css|png|jpg|svg|woff2|json|mp3)$/.test(entry.name)) files.push(relative(ROOT, join(entry.parentPath, entry.name)).split(sep).join('/'));
    }
}
files.sort();
for (const file of files.filter(f => /\.(js|html)$/.test(f))) {
    for (const [, url] of (await readFile(join(ROOT, file), 'utf8')).matchAll(/["'](https:\/\/fonts\.googleapis\.com\/css2[^"']+)["']/g)) fonts.add(url);
}
const wanted = `${JSON.stringify({ fonts: [...fonts].sort(), files }, null, 1)}\n`;
const now = await readFile(join(ROOT, LIST), 'utf8').then(s => s.replace(/\r\n/g, '\n'), () => '');

if (process.argv[2] === '--write') {
    if (wanted !== now) await writeFile(join(ROOT, LIST), wanted);
    console.log(`${LIST}: ${files.length} files${wanted === now ? ', up to date' : ', written'}`);
} else if (process.argv[2] === '--check') {
    console.log(`${LIST}: ${files.length} files, ${wanted === now ? 'up to date' : 'stale — run `npm run preload`'}`);
    process.exit(wanted === now ? 0 : 1);
} else { console.error('Usage: node scripts/offline-list.mjs --write | --check'); process.exit(2); }
