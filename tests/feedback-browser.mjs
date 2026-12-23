// The feedback window (src/feedback) and the local server's folder for remarks (scripts/feedback.mjs), with real keys in a real page.
//   npm run test:feedback        BROWSER_PATH as in browser-probes.mjs; SHOTS=<folder> keeps screenshots
/* global F -- the page's own helpers */
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, devices } from 'playwright-core';
import { startServer } from '../scripts/serve.mjs';

const dir = await mkdtemp(join(tmpdir(), 'vp-feedback-')), site = await startServer(0, '127.0.0.1', undefined, dir), base = `http://127.0.0.1:${site.address().port}`;
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const files = async () => (await readdir(dir)).sort();

// The server alone
const post = (data, headers = {}) => fetch(`${base}/feedback`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof data === 'string' ? data : JSON.stringify(data) }).then(r => r.status);
check('server: says that it keeps remarks', (await (await fetch(`${base}/feedback`)).json()).keeps === 'remarks');
check('server: another site is refused', await post({ text: 'x' }, { Origin: 'http://evil.example' }) === 403);
check('server: a plain form is refused', await post('{"text":"x"}', { 'Content-Type': 'text/plain' }) === 415);
check('server: rubbish is refused', await post('{') === 400 && await post({ text: '  ' }) === 400 && await post('null') === 400);
check('server: too much is refused', await post({ text: 'x', picture: 'a'.repeat(3.2e6) }).catch(() => 413) === 413);
check('server: nothing of that was written', !(await files()).length, await files());
check('server: a name with a path in it stays in the folder', await post({ text: 'a\n# b\u0007', facts: { place: '../../etc/passwd', nonsense: 'no' }, picture: 'data:image/jpeg;base64,AAAA' }) === 201 && /^[\d_-]+_etc-passwd\.md$/.test((await files()).join()), await files());
const odd = await readFile(join(dir, (await files())[0]), 'utf8');
check('server: only what a remark is made of is kept', odd.includes('> a\n> # b') && !odd.includes('nonsense') && !odd.includes('.jpg'), odd);
check('server: the folder is not served', (await fetch(`${base}/feedback/${(await files())[0]}`)).status === 404);

const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(query, { desk = true, ...options } = {}) {
    const context = await browser.newContext({ viewport: { width: 960, height: 540 }, locale: 'pl-PL', ...options }), page = await context.newPage();
    page.on('pageerror', e => check(`${query}: no error`, false, e.message));
    if (!desk) await page.route('**/feedback', r => r.fulfill({ status: 404, body: 'Not found' })); // as on GitHub Pages
    await page.goto(`${base}/?${query}&autostart`);
    await page.evaluate(async () => { window.F = { ...await import('/src/state.js'), ...await import('/src/input.js') }; });
    await page.waitForFunction(() => F.state._gameElapsed > 2, null, { timeout: 60000 });
    return { page, context, shot: name => process.env.SHOTS && page.screenshot({ path: join(process.env.SHOTS, `${name}.png`) }) };
}
const look = page => page.evaluate(() => ({ open: !!document.getElementById('feedback'), paused: F.state.isPaused, held: !!document.pointerLockElement, keys: Object.values(F.keys).some(Boolean), text: document.querySelector('#feedback textarea')?.value, hint: document.querySelector('#feedback .menu-hint')?.textContent,
    buttons: [...document.querySelectorAll('#feedback button')].filter(b => !b.hidden).map(b => b.textContent.trim()), focus: document.activeElement?.tagName, picture: document.querySelector('#feedback img')?.naturalWidth }));

const tests = {
    async tank() {
        const { page, context, shot } = await open('toybox=rug&seed=3');
        await page.keyboard.down('KeyW'); await page.waitForFunction(() => document.pointerLockElement);
        await page.keyboard.press('KeyU'); await page.keyboard.up('KeyW');
        await page.waitForSelector('#feedback [data-do="send"]:not([hidden])');
        await page.waitForFunction(() => !document.pointerLockElement && document.querySelector('#feedback img')?.complete);
        const a = await look(page);
        check('tank: U stops the game, lets go of the mouse and of the keys', a.open && a.paused && !a.held && !a.keys, a);
        check('tank: the field is empty and has the focus', a.text === '' && a.focus === 'TEXTAREA' && a.picture > 300, a);
        check('tank: with a server that keeps remarks one saves', a.buttons.join() === 'Zapisz,Wróć', a.buttons);
        await page.keyboard.press('Control+Enter');
        check('tank: nothing written, nothing sent', /Najpierw/.test((await look(page)).hint), await look(page));
        await page.keyboard.type('Wieżyczka za silna, wsad ulyvbm'); await shot('tank');
        await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        const b = await look(page); check('tank: Esc goes back to the game', !b.open && !b.paused && !b.keys, b);
        await page.keyboard.press('KeyU'); await page.waitForSelector('#feedback [data-do="send"]:not([hidden])');
        check('tank: what was written is still there', (await look(page)).text === 'Wieżyczka za silna, wsad ulyvbm', await look(page));
        await page.click('#feedback [data-do="send"]'); await page.waitForFunction(() => !document.getElementById('feedback'));
        const c = await look(page); check('tank: saved, and the game goes on', !c.paused, c);
        const [name] = (await files()).filter(f => /rug.*\.md$/.test(f)), note = name && await readFile(join(dir, name), 'utf8'), jpeg = name && await readFile(join(dir, name.replace('.md', '.jpg')));
        check('tank: the file says what and where', !!note && ['> Wieżyczka za silna, wsad ulyvbm', '(toybox=rug)', '- stage: 1/', '- craft: ', '(tank)', '- position: ', 'seed=3', '- on screen: ', '- version: '].every(s => note.includes(s)), note);
        check('tank: with its picture', jpeg?.length > 5000 && note.includes(name.replace('.md', '.jpg')), jpeg?.length);
        if (process.env.SHOTS && jpeg) await (await import('node:fs/promises')).writeFile(join(process.env.SHOTS, 'tank-picture.jpg'), jpeg), console.log(note);
        await page.keyboard.press('Escape'); await page.waitForFunction(() => F.state.isPaused);
        await page.click('#paused [data-action="feedback"]'); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
        const d = await look(page); check('tank: from the pause menu, and back to it', !d.open && d.paused && await page.isVisible('#paused'), d);
        await context.close();
    },
    async online() {
        const { page, context } = await open('mode=islands&seed=5', { desk: false, permissions: ['clipboard-read', 'clipboard-write'] });
        await page.keyboard.press('KeyU'); await page.waitForSelector('#feedback [data-do="copy"]:not([hidden])');
        const a = await look(page); check('online: copy, not save', a.buttons.join() === 'Kopiuj,Obraz,Wróć' && /wklej do czatu/.test(a.hint), a);
        await page.keyboard.type('Za ciemno'); await page.click('#feedback [data-do="copy"]'); await page.waitForFunction(() => /Skopiowano/.test(document.querySelector('#feedback .menu-hint').textContent));
        const text = await page.evaluate(() => navigator.clipboard.readText());
        check('online: the clipboard has the remark and the place', text.includes('> Za ciemno') && text.includes('- place: Islands') && text.includes('jet'), text);
        const [download] = await Promise.all([page.waitForEvent('download'), page.click('#feedback [data-do="picture"]')]);
        check('online: the picture is a file', download.suggestedFilename() === 'vibepilot.jpg');
        await context.close();
    },
    async phone() {
        const { page, context, shot } = await open('toybox=kitchen&seed=3', { ...devices['iPhone 13 landscape'], defaultBrowserType: undefined, desk: false });
        await page.waitForSelector('#touch-controls'); await page.waitForTimeout(500);
        await page.evaluate(() => document.querySelector('#preset-chooser [data-preset="arcade"]')?.click());
        await shot('phone-flight');
        const pause = await page.evaluate(() => { const r = document.querySelector('.tc-system [data-tap="pause"]').getBoundingClientRect(), h = document.getElementById('toybox-hud')?.getBoundingClientRect(); return [h?.right ?? 0, r.left]; });
        check('phone: the top centre does not cover the pause button', pause[0] <= pause[1], pause);
        const boxes = await page.evaluate(() => [...document.querySelectorAll('.tc-system button')].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return [r.left, r.right]; }).sort((a, b) => a[0] - b[0]));
        check('phone: the buttons at the top do not touch', boxes.length >= 3 && boxes[0][0] >= 0 && boxes.every((b, i) => !i || b[0] >= boxes[i - 1][1]), boxes);
        await page.tap('.tc-system [data-activate="feedback"]'); await page.waitForSelector('#feedback [data-do="copy"]:not([hidden])');
        await page.waitForFunction(() => document.querySelector('#feedback img')?.complete); await shot('phone');
        const a = await look(page), fits = await page.evaluate(() => [...document.querySelectorAll('#feedback textarea, #feedback button:not([hidden])')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }));
        check('phone: the button opens it, and all of it is on the screen', a.open && a.paused && fits, a);
        await page.tap('#feedback [data-do="close"]'); await page.waitForTimeout(200);
        check('phone: back in the game', !(await look(page)).paused, await look(page));
        await context.close();
    },
};
await Promise.all(Object.entries(tests).map(([n, run]) => run().catch(e => check(`${n} ran to its end`, false, e.message))));
await browser.close(); site.close(); await rm(dir, { recursive: true });
console.log(failures ? `${failures} failure(s)` : 'all passed'); process.exit(failures ? 1 : 0);
