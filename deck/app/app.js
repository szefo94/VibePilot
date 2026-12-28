/**
 * The app's own page: the start (play, test, quit) and the test of the controls.
 * The test shows two sources side by side, because they differ: the gamepad Steam makes up for games (no gyro, no back buttons,
 * no trackpads) and the Deck's controller read directly (deckReport.js), first with WebHID, else through the system (../hidraw.mjs).
 */
import { DECK, parseReport, rumbleReport } from './deckReport.js';
import { Panel } from './panel.js';
import { WORDS } from './words.js';

const $ = id => document.getElementById(id), deck = window.deck;
const LANGUAGE = 'vibepilot.app.language', HOLD_BACK_MS = 1500, SILENT_MS = 2500, REPEAT_MS = 220, STICK = 0.5, SHAKE_MS = 600;
const STANDARD = ['A', 'B', 'X', 'Y', 'L1', 'R1', 'L2', 'R2', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→', 'Steam'];
const RAW = [['a', 'A'], ['b', 'B'], ['x', 'X'], ['y', 'Y'], ['l1', 'L1'], ['r1', 'R1'], ['l2', 'L2'], ['r2', 'R2'], ['l4', 'L4'], ['r4', 'R4'], ['l5', 'L5'], ['r5', 'R5'],
    ['view', 'View'], ['menu', 'Menu'], ['l3', 'L3'], ['r3', 'R3'], ['up', '↑'], ['down', '↓'], ['left', '←'], ['right', '→'], ['padLeft', '▣ L'], ['padRight', '▣ R'], ['steam', 'Steam'], ['quick', '⋯']];
const B = 1;

let language = localStorage.getItem(LANGUAGE) ?? (navigator.language.startsWith('pl') ? 'pl' : 'en');
let words = WORDS[language], about = null, testing = false;

const steam = new Panel($('steam'), STANDARD.map((label, i) => [i, label]),
    [['stickLeft', 'stickLeft', 0.8, 1], ['stickRight', 'stickRight', 0.8, 1], ['triggerLeft', 'triggerLeft', 0.8, 1], ['triggerRight', 'triggerRight', 0.8, 1]]);
const raw = new Panel($('raw'), RAW,
    [['stickLeft', 'stickLeft', 0.8, 1], ['stickRight', 'stickRight', 0.8, 1], ['triggerLeft', 'triggerLeft', 0.8, 1], ['triggerRight', 'triggerRight', 0.8, 1],
        ['trackLeft', 'trackLeft', 0.5, 1], ['trackRight', 'trackRight', 0.5, 1], ['padPressLeft', 'padPressLeft', 0.1, 1], ['padPressRight', 'padPressRight', 0.1, 1],
        ['gyroX', 'gyroX', 60, 300], ['gyroY', 'gyroY', 60, 300], ['gyroZ', 'gyroZ', 60, 300]]);

/** The raw controller: how it is read, and what it said last. */
const controller = { state: 'looking', device: null, latest: null, reports: 0, since: 0 };

// --- Texts ---
function translate() {
    words = WORDS[language];
    document.documentElement.lang = language;
    for (const el of document.querySelectorAll('[data-text]')) el.textContent = words[el.dataset.text];
    showNews();
    steam.translate(words.steamTitle, words); raw.translate(words.rawTitle, words);
    if (new URLSearchParams(location.search).get('note') === 'network') { $('note').textContent = words.offline; $('note').hidden = false; }
}

// --- A new version of the app ---
const news = { version: null, percent: null }; // the version that waits · how much of it is here, once asked for
function showNews() {
    $('update').hidden = !news.version;
    $('update').textContent = news.percent === null ? words.update.replace('{}', news.version) : words.updating.replace('{}', news.percent);
}
deck.onPercent(percent => { news.percent = percent; showNews(); });
$('update').onclick = async () => {
    if (news.percent !== null) return;
    news.percent = 0; showNews();
    try { await deck.update(); } catch { news.percent = null; showNews(); $('note').textContent = words.updateFailed; $('note').hidden = false; }
};

// --- The raw controller ---
function receive(view) {
    const state = parseReport(view);
    if (state) { controller.latest = state; controller.reports++; }
}
const heard = async () => { const until = performance.now() + SILENT_MS; while (!controller.reports && performance.now() < until) await new Promise(r => setTimeout(r, 50)); return controller.reports > 0; };

async function byWebHid() {
    const devices = await navigator.hid.getDevices();
    const device = devices.find(d => d.vendorId === DECK.vendorId && d.productId === DECK.productId && d.collections.some(c => c.usagePage >= 0xff00));
    if (!device) return false;
    if (!device.opened) await device.open();
    controller.device = device;
    device.oninputreport = e => receive(e.data);
    return heard();
}
async function findController() {
    controller.state = 'looking'; controller.reports = 0; controller.since = performance.now();
    try { if (await byWebHid()) { controller.state = 'byBrowser'; return; } } catch (e) { controller.error = String(e); }
    if (await deck.read()) { controller.state = await heard() ? 'bySystem' : 'silent'; return; }
    about = await deck.about();
    controller.state = about.devices.length ? 'refused' : 'notDeck';
}
deck.onReport(bytes => receive(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)));

function showRaw() {
    const works = controller.state === 'byBrowser' || controller.state === 'bySystem', s = controller.latest;
    const rate = Math.round(controller.reports / (performance.now() - controller.since) * 1000);
    raw.say(words[controller.state] + (works ? `, ${rate}/s` : ''), works);
    $('shakeRaw').disabled = !controller.device;
    if (!s) return;
    for (const [id] of RAW) raw.key(id, s.buttons[id]);
    raw.bar('stickLeft', s.sticks.left.x, s.sticks.left.y); raw.bar('stickRight', s.sticks.right.x, s.sticks.right.y);
    raw.bar('triggerLeft', s.triggers.left); raw.bar('triggerRight', s.triggers.right);
    raw.bar('trackLeft', s.pads.left.x, s.pads.left.y); raw.bar('trackRight', s.pads.right.x, s.pads.right.y);
    raw.bar('padPressLeft', s.pads.left.press); raw.bar('padPressRight', s.pads.right.press);
    raw.bar('gyroX', s.gyro.x); raw.bar('gyroY', s.gyro.y); raw.bar('gyroZ', s.gyro.z);
}

// --- Steam's gamepad ---
const pads = () => navigator.getGamepads().filter(p => p?.connected);
function showSteam() {
    const pad = pads()[0];
    $('shakeSteam').disabled = !pad?.vibrationActuator;
    if (!pad) { steam.say(words.noPad); return; }
    steam.say(`${pad.id} · ${pad.mapping || 'mapping: none'}`, true);
    pad.buttons.forEach((b, i) => steam.key(i, b.pressed));
    const [x = 0, y = 0, x2 = 0, y2 = 0] = pad.axes;
    steam.bar('stickLeft', x, -y); steam.bar('stickRight', x2, -y2); // (the browser counts y downwards)
    steam.bar('triggerLeft', pad.buttons[6]?.value ?? 0); steam.bar('triggerRight', pad.buttons[7]?.value ?? 0);
}

// --- Rumble, the report ---
const say = text => { $('said').textContent = text; };
const shook = {};
async function shake(way, start) {
    try { await start(); shook[way] = 'sent'; say(words.shaken); } catch (e) { shook[way] = `refused: ${e}`; say(words.notShaken + e); }
}
$('shakeSteam').onclick = () => shake('steam', () => pads()[0].vibrationActuator.playEffect('dual-rumble', { duration: SHAKE_MS, strongMagnitude: 0.8, weakMagnitude: 0.8 }));
$('shakeRaw').onclick = () => shake('raw', async () => {
    await controller.device.sendFeatureReport(0, rumbleReport(0.6, 0.6));
    setTimeout(() => controller.device.sendFeatureReport(0, rumbleReport(0, 0)).catch(() => {}), SHAKE_MS);
});
function graphics() {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'WebGL 2: none';
    const info = gl.getExtension('WEBGL_debug_renderer_info'), name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
}
const card = graphics();
let fps = 0;
const machine = () => (about ? `${about.system} · VibePilot ${about.version} · Electron ${about.electron} · ${screen.width}×${screen.height} @${devicePixelRatio} · ${Math.round(fps)} fps · `
    + `SteamDeck=${about.deck ? 1 : 0} Steam=${about.steam ? 1 : 0} ${about.desktop} · ${about.devices.map(d => `${d.node}${d.controller ? '*' : ''}:${d.access}`).join(' ') || 'hidraw: -'} · ${card}` : '');
$('save').onclick = async () => {
    const path = await deck.save([
        `VibePilot, controls test, ${new Date().toISOString()}`, machine(), '',
        'Gamepad from Steam', steam.summary(), `  rumble: ${shook.steam ?? 'not tried'}`, `  all gamepads: ${pads().map(p => p.id).join(' | ') || '-'}`, '',
        `Controller read directly (${controller.state})`, raw.summary(), `  rumble: ${shook.raw ?? 'not tried'}`, `  WebHID error: ${controller.error ?? '-'}`, '',
    ].join('\n'));
    say(path ? words.saved + path : words.notSaved);
};

// --- Moving about ---
function show(test) {
    testing = test;
    $('home').hidden = test; $('test').hidden = !test;
    if (test) { say(''); if (!controller.reports && !controller.asking) { controller.asking = true; findController().finally(() => { controller.asking = false; }); } }
    $(test ? 'save' : 'play').focus();
}
$('play').onclick = () => deck.play();
$('controls').onclick = () => show(true);
$('back').onclick = () => show(false);
$('quit').onclick = () => deck.quit();
$('language').onclick = () => { language = language === 'pl' ? 'en' : 'pl'; localStorage.setItem(LANGUAGE, language); translate(); };

function step(by) {
    const all = [...document.querySelectorAll('#home nav button:not([hidden])')], at = all.indexOf(document.activeElement);
    all[(at + by + all.length) % all.length].focus();
}
addEventListener('keydown', e => {
    if (testing) { if (e.key === 'Escape') show(false); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { step(e.key === 'ArrowDown' ? 1 : -1); e.preventDefault(); }
});
let heldA = true, movedAt = -Infinity, backSince = 0; // (A still held from the game must not start it again)
function steer(now) {
    const all = pads(), pressed = i => all.some(p => p.buttons[i]?.pressed);
    const a = pressed(0), y = all.reduce((most, p) => (Math.abs(p.axes[1] ?? 0) > Math.abs(most) ? p.axes[1] : most), 0);
    if (testing) {
        const back = pressed(B) || controller.latest?.buttons.b;
        if (!back) backSince = 0; else if (!backSince) backSince = now; else if (now - backSince > HOLD_BACK_MS) { backSince = 0; show(false); }
    } else {
        const by = pressed(13) || y > STICK ? 1 : pressed(12) || y < -STICK ? -1 : 0;
        if (!by) movedAt = -Infinity; else if (now - movedAt > REPEAT_MS) { movedAt = now; step(by); }
        if (a && !heldA) document.activeElement?.click();
    }
    heldA = a;
}
let last = performance.now();
function frame(now) {
    fps += (1000 / Math.max(1, now - last) - fps) * 0.05; last = now;
    steer(now);
    if (testing) { showSteam(); showRaw(); $('machine').textContent = machine(); }
    requestAnimationFrame(frame);
}

translate();
show(false);
deck.about().then(got => { about = got; $('version').textContent = `VibePilot ${got.version} · Electron ${got.electron}`; });
deck.newVersion().then(version => { news.version = version; showNews(); });
requestAnimationFrame(frame);
