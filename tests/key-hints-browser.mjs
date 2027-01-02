// What the hint and the key list say about every vehicle and beast (controls/prompts.js): nothing left out, nothing empty, all of it in Polish. Run with `npm run test:key-hints`; BROWSER_PATH as in browser-probes.mjs.
import { chromium } from 'playwright-core';
import { startServer } from '../scripts/serve.mjs';

const site = await startServer(Number(process.env.TEST_PORT) || 0);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
async function open(query) {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 }, locale: 'en-GB' });
    page.on('pageerror', e => check(`${query}: no error`, false, e.message));
    await page.goto(`http://127.0.0.1:${site.address().port}/?${query}&autostart`);
    await page.waitForFunction(() => document.querySelector('canvas'), null, { timeout: 60000 });
    await page.evaluate(async () => { window.S = (await import('/src/state.js')).state; });
    await page.waitForFunction(() => window.S._gameElapsed > 2, null, { timeout: 60000 }); // the place has been entered
    return page;
}

const page = await open('toybox=rug');
const all = await page.evaluate(async () => {
    const { VEHICLES } = await import('/src/player/vehicles/index.js'), P = await import('/src/controls/prompts.js'), { controls } = await import('/src/controls/controls.js'), { setLanguage } = await import('/src/core/i18n.js'), { PL } = await import('/src/lang/pl.js');
    const out = [];
    for (const load of Object.values(VEHICLES)) {
        const v = (await load()).default;
        const ctx = { vehicle: v, keys: controls().keys, mouseSteering: true, toybox: true, radar: false, style: 'deck', layout: 'arcade' }, rows = v.keys, texts = [...rows.map(r => r[1]), ...v.padSticks ?? [], ...v.touchHint];
        const see = () => ({ hint: P.hintLines('kbm', ctx), table: P.keyTable(ctx), pad: P.hintLines('pad', ctx), classic: P.hintLines('pad', { ...ctx, layout: 'classic' }), swapped: P.hintLines('pad', { ...ctx, swapSticks: true }), joycon: P.hintLines('pad', { ...ctx, layout: 'joycon', style: 'joycon' }) });
        setLanguage('en'); const en = see(); setLanguage('pl'); const pl = see(); setLanguage('en');
        out.push({ id: v.id, labels: Object.keys(v.labels), viewKey: v.viewKey, rows, touch: v.touchHint, en, pl, noMouse: P.keyTable({ ...ctx, mouseSteering: false }), lacks: texts.filter(t => !(t in PL)) });
    }
    return out;
});
check('every vehicle is here', all.length >= 17, all.map(v => v.id));
const named = await page.evaluate(async () => { const { withKeys, boundKey } = await import('/src/controls/keyNames.js'); return { told: withKeys('Press [missile], then [fire]. [Not this]'), want: `Press [${boundKey('missile')}], then [${boundKey('fire')}]. [Not this]`, plain: withKeys('No key here'), none: withKeys(undefined) }; });
check('an instruction names the key that is bound', named.told === named.want && !/\[(missile|fire|—)\]/.test(named.told) && named.plain === 'No key here' && named.none === undefined, named);
const ACTION = { shoot: 'fire', missile: 'missile', bomb: 'bomb', flare: 'flares' }, BY_STAGE = { heli: ['bomb'], tractor: ['fire'], combine: ['fire'], loader: ['fire'] }; // these rows come and go with what the stage has for them
for (const v of all) {
    const has = a => v.rows.some(r => r[0].split(' ').includes(a)) || (a === 'bomb' && !!v.viewKey && v.en.table.some(r => r.includes(v.viewKey))), // the bomb button of a vehicle with a view of its own is the camera key
         missing = v.labels.map(l => ACTION[l]).filter(a => !has(a) && !BY_STAGE[v.id]?.includes(a));
    check(`${v.id}: every button it has on a phone has a row`, !missing.length, missing);
    check(`${v.id}: driving, and no row twice`, has('throttleUp') && new Set(v.rows.map(r => r[0])).size === v.rows.length, v.rows);
    check(`${v.id}: the short hint shows all of it, in 9 lines at most`, v.en.hint.length === v.rows.length + 1 && v.en.hint.length <= 9 && v.rows.every(r => v.en.hint.some(l => l.endsWith(r[1]))), v.en.hint);
    check(`${v.id}: it says what a thing does`, v.rows.every(r => !/uses|some people|^(Turbo|Horn|Whistle|Mine|Shields up)$/.test(r[1])), v.rows);
    check(`${v.id}: the clicks are named`, v.rows.every(r => (r[0] !== 'fire' || v.en.table.some(t => t[0] === 'Space / LMB')) && (r[0] !== 'missile' || v.en.table.some(t => t[0] === 'R / RMB'))), v.en.table);
    check(`${v.id}: no mouse where it does not steer`, !v.noMouse.some(t => t[0].includes('Mouse')), v.noMouse);
    check(`${v.id}: nothing that does nothing here (day and night, a radar that is off)`, !v.en.table.some(t => ['T', 'O'].includes(t[0])), v.en.table);
    const buttons = v.rows.filter(r => ['fire', 'missile', 'bomb', 'flares'].includes(r[0]));
    check(`${v.id}: a gamepad gets every button by its name`, [v.en.pad, v.en.classic, v.en.joycon].every(p => buttons.every(r => p.some(l => l.endsWith(`  ${r[1]}`) && !l.startsWith(' ')))) && (!v.rows.some(r => r[0] === 'fire') || v.en.pad.some(l => l.startsWith('R2  '))), v.en);
    const flip = l => l.replace(/^(Left|Right) stick/, (_, s) => `${s === 'Left' ? 'Right' : 'Left'} stick`);
    check(`${v.id}: Classic and swapped sticks change the sides`, v.en.pad.filter(l => / stick:/.test(l)).every(l => v.en.classic.includes(flip(l)) && v.en.swapped.includes(flip(l))) && v.en.joycon[0].startsWith('Stick: '), v.en);
    check(`${v.id}: all in Polish`, !v.lacks.length, v.lacks);
}
if (process.argv.includes('--print')) for (const v of all) console.log(`\n## ${v.id}\n${v.pl.table.slice(0, v.rows.length).map(r => r.join('  ')).join('\n')}\n-- pad\n${v.pl.pad.join('\n')}`);
await page.close();

// What a key does may change with the stage: the open list follows
{
    const heli = await open('toybox=christmas'), text = () => heli.evaluate(() => document.getElementById('first-flight-hint').innerText);
    await heli.keyboard.press('KeyL'); await heli.waitForFunction(() => document.querySelector('#first-flight-hint.pinned:not([hidden])'), null, { timeout: 20000 });
    const read = async (kind, set, timeout = 30000) => { await heli.evaluate(set); await heli.waitForTimeout(100); await heli.waitForFunction(k => document.getElementById('first-flight-hint').innerText.includes(k), kind, { timeout }).catch(() => {}); return text(); };
    const none = await read('no such text', async () => { const { heli: h } = await import('/src/player/vehicles/heli.js'); h.release = null; h.pours = false; }, 3000); // (which stage comes first is drawn)
    const hook = await read('Let go of', async () => { const { heli: h } = await import('/src/player/vehicles/heli.js'); h.release = () => false; });
    const bucket = await read('Tip the bucket', async () => { const { heli: h } = await import('/src/player/vehicles/heli.js'); h.pours = true; });
    check('helicopter: the rope key is listed only while there is something for it to do, and says what', !none.includes('Let go of') && hook.includes('Let go of') && bucket.includes('Tip the bucket'), { none, hook, bucket });
    await heli.close();
}
{
    const wyvern = await open('toybox=whitebell'); await wyvern.keyboard.press('KeyL'); await wyvern.waitForFunction(() => document.querySelector('#first-flight-hint.pinned:not([hidden])'), null, { timeout: 20000 });
    const text = await wyvern.evaluate(() => document.getElementById('first-flight-hint').innerText);
    check('wyvern: its weapons say what they do', ['Acid: spits', 'Spear: finds', 'Boulder: falls', 'Shriek:'].every(t => text.includes(t)) && !text.includes('Day / night'), text);
    await wyvern.close();
}
await browser.close(); site.close();
console.log(failures ? `\n${failures} failed` : '\nall passed'); process.exit(failures ? 1 : 0);
