// Where the local server (serve.mjs) keeps the remarks that are made in the game (src/feedback/window.js): one Markdown file each
// in feedback/, its picture beside it. The folder is not in git. Those that have been dealt with go to feedback/done/.
//   GET  /feedback    { "keeps": "remarks" }: so the game knows that it can save here
//   POST /feedback    { text, facts, hud, picture } as JSON → 201 { "file": … }
// It takes only what a remark is made of, up to a size and a number (desk.mjs), and writes nowhere else.
import { execFile } from 'node:child_process';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cleanNote, noteText } from '../src/feedback/note.js';
import { answerDesk, stamp } from './desk.mjs';

const BODY_MAX = 3e6, KEPT_MAX = 500;
const PICTURE = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/;

/** The commit that is being played: a remark may be about something that has changed since. */
export const version = () => new Promise(done => execFile('git', ['log', '-1', '--format=%h of %cs'], { cwd: import.meta.dirname, timeout: 3000 }, (e, out) => done(e ? '' : out.trim())));

async function keep(raw, dir) {
    const note = cleanNote(raw);
    if (!note) return [400, { error: 'no text' }];
    await mkdir(dir, { recursive: true });
    if ((await readdir(dir)).filter(f => f.endsWith('.md')).length >= KEPT_MAX) return [507, { error: 'the folder is full' }];
    const jpeg = Buffer.from(PICTURE.exec(typeof raw.picture === 'string' ? raw.picture : '')?.[1] ?? '', 'base64');
    const picture = jpeg.length > 3 && jpeg[0] === 0xff && jpeg[1] === 0xd8 && jpeg[2] === 0xff;
    const [day, hour] = stamp();
    const slug = (note.facts.place ?? '').toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'game';
    const played = await version();
    for (let i = 1; i < 100; i++) {
        const name = `${day}_${hour.join('-')}_${slug}${i > 1 ? `_${i}` : ''}`;
        try { await writeFile(join(dir, `${name}.md`), noteText(note, { extra: [['when', `${day} ${hour.join(':')}`], ...(played ? [['version', played]] : [])], picture: picture ? `${name}.jpg` : '' }), { flag: 'wx' }); }
        catch (e) { if (e.code === 'EEXIST') continue; throw e; }
        if (picture) await writeFile(join(dir, `${name}.jpg`), jpeg);
        return [201, { file: `${name}.md` }];
    }
    return [503, { error: 'too many at once' }];
}

/** Answer a request to /feedback; remarks go to `dir`. */
export const feedbackDesk = (req, res, dir) => answerDesk(req, res, { name: 'feedback', says: () => ({ keeps: 'remarks' }), max: BODY_MAX, keep: raw => keep(raw, dir) });
