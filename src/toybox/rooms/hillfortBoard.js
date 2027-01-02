/**
 * What the towers of the chestnut fort do, in words and numbers, on the page: a small card beside the price tags for the one tower the ballista is at,
 * and the whole table painted on the notice board, which stands outside the fence (BOARD in hillfortMap.js); on the plate by the start one looks at it as through a spyglass. Every number is read from sim/siege.js, and each has its sign (hillfortSigns.js).
 *
 *   sheet(kind)     → rows of [label, [level 1, 2, 3] or one value that stays, sign]; kind: one of KINDS, or 'bow' for the ballista. English, no DOM (tests/siege.mjs)
 *   boards()        → { card(kind, level), what(), hide() }
 *       card    level: what it is now, 0 for not built yet; null hides it
 *   boardLook(wood, matt, group)   the board itself: posts, a fringe of straw and the painted face, painted again when the language changes
 *   boardWords()    → what is written on it now, line by line (for the tests)
 *   boardView(camera, out)         → out { eye, at, fov }: from over the plate, and how narrow the view has to be for the whole board on a screen of this shape
 * The page is written only when something has changed.
 */
import { groundLevel } from '../../config.js';
import { onLanguage, tr } from '../../core/i18n.js';
import { BOW, KINDS, REACH, STEPS, TOWERS } from '../../sim/siege.js';
import { canvasTexture, cushion, cyl, inside } from '../../world/roomKit.js';
import { BOARD } from './hillfortMap.js';
import { TAG_ICONS, TINT, triskele } from './hillfortModels.js';
import { drawSign } from './hillfortSigns.js';

const LEVELS = [1, 2, 3], each = f => LEVELS.map(f), sec = n => `${Math.round(n / 6) / 10} s`, whole = n => String(Math.round(n));
export const NAMES = Object.freeze({ sling: 'Slinger', husk: 'Husk thrower', hive: 'Wasp hive', ring: 'Stone circle', stag: 'Stag totem', bow: 'The ballista' });
/** What it does, in one or two sentences. */
export const DOES = Object.freeze({
    sling: 'Quick chestnuts, one at a time. He reaches the eagles as well, but caps in a tortoise stop him',
    husk: 'Spiky husks hit a whole group at once. It cannot shoot into the air',
    hive: 'The sting goes on for a while, and no armour helps against it',
    ring: 'In its mist everybody walks slowly, and armour is worth only half',
    stag: 'It does not shoot. Towers in its circle work faster, and who falls there leaves one acorn more',
    bow: 'Your bolts go through two or three enemies in a line, and they reach eagles too',
});
export function sheet(kind) {
    if (kind === 'bow') return [['Acorns', each(n => (BOW[n].cost ? whole(BOW[n].cost) : '–')), 'acorn'], ['Range', whole(REACH), 'range'], ['Damage per hit', each(n => whole(BOW[n].power)), 'damage'], ['Time between shots', each(n => sec(BOW[n].rate)), 'time'], ['Enemies per bolt', each(n => String(BOW[n].through)), 'many']];
    const k = TOWERS[kind], rows = [['Acorns', each(n => whole(STEPS[n].cost || k.cost)), ''], ['Range', each(n => whole(k.range * STEPS[n].reach)), 'range']], power = n => k.power * STEPS[n].power;
    if (kind === 'sling' || kind === 'husk') rows.push(['Damage per hit', each(n => whole(power(n))), 'damage'], ...(k.splash ? [['Reach of the burst', whole(k.splash), 'area']] : [['Damage per second', each(n => whole(power(n) * 60 / k.rate)), 'rate']]), ['Time between shots', sec(k.rate), 'time']);
    if (kind === 'hive') rows.push(['Damage per second', each(n => whole(power(n) * 60)), 'venom'], ['The sting lasts', sec(k.lasts), 'lasts'], ['Enemies per swarm', each(String), 'many']);
    if (kind === 'ring') rows.push(['Slows down by', each(n => `${whole((1 - k.slow) * (0.82 + 0.18 * n) * 100)}%`), 'slow'], ['Their armour', '−50%', 'armour']);
    if (kind === 'stag') rows.push(['Towers faster by', each(n => `${whole(k.haste * n * 100)}%`), 'boost'], ['Extra acorns per enemy', '+1', 'acorn']);
    return rows;
}

// --- On the page ---
const make = (tag, cls = '', text = '') => { const el = document.createElement(tag); el.className = cls; el.textContent = text; return el; };
const css = c => `#${c.toString(16).padStart(6, '0')}`, tintOf = kind => css(TINT[kind] ?? 0xc06a24), pictures = {};
function icon(kind) {
    if (!pictures[kind]) { const el = document.createElement('canvas'); el.width = el.height = 112; const c = el.getContext('2d'); c.fillStyle = c.strokeStyle = tintOf(kind); c.lineCap = 'round'; c.translate(-72, -26); TAG_ICONS[kind === 'bow' ? 'forge' : kind](c, 128); pictures[kind] = el.toDataURL(); }
    const el = make('img', 'tower-icon'); el.src = pictures[kind]; el.alt = ''; return el;
}
/** The sign of a row, in the colour of the tower. */
function signOf(sign, kind) {
    const key = `${sign}/${kind}`; if (!pictures[key]) { const el = document.createElement('canvas'); el.width = el.height = 56; drawSign(el.getContext('2d'), sign, 28, 28, 52, tintOf(kind)); pictures[key] = el.toDataURL(); }
    const el = make('img', 'tower-sign'); el.src = pictures[key]; el.alt = ''; return el;
}
const cells = (row, level) => { const [, v] = row; if (!Array.isArray(v)) { const td = make('td', 'same', v); td.colSpan = 3; return [td]; } return v.map((text, i) => make('td', i + 1 === level ? 'now' : i === level ? 'next' : '', text)); };
const chain = v => (Array.isArray(v) ? v.join(' → ') : v);

export function boards() {
    const card = Object.assign(make('div'), { id: 'tower-card', hidden: true }); document.body.append(card); let was = '', last = [null, 0];
    function write(kind, level) {
        const head = make('h3'), grid = make('table'), top = make('tr'); head.append(icon(kind), make('span', '', tr(NAMES[kind]))); card.style.setProperty('--dye', tintOf(kind));
        top.append(make('th', '', tr('Level')), ...LEVELS.map(n => make('th', n === level ? 'now' : n === level + 1 ? 'next' : '', String(n)))); grid.append(top);
        for (const row of sheet(kind)) { const line = make('tr'); const name = make('th', '', tr(row[0])); name.prepend(signOf(row[2] || 'acorn', kind)); line.append(name, ...cells(row, level)); grid.append(line); }
        card.replaceChildren(head, make('p', '', `${tr(DOES[kind])}.`), grid);
    }
    const put = (kind, level) => { last = [kind, level]; const now = `${kind}/${level}`; if (now === was) return; was = now; card.hidden = !kind; if (kind) write(kind, level); };
    onLanguage(() => { was = ''; put(...last); });
    return { card: put, what: () => ({ card: card.hidden ? null : last[0], level: last[1] }), hide() { put(null, 0); } };
}

// --- In the orchard ---
let words = [];
export const boardWords = () => words;
const FONT = 'system-ui, sans-serif', W = 2048, H = 1200, COLUMNS = { who: 176, range: 812, does: 1166, acorns: 1768, end: W - 44 };
function paint(c) {
    words = []; const say = (text, x, y, font, most, color = '#3a2412') => { words.push(text); c.font = font; c.fillStyle = color; c.fillText(text, x, y, most); };
    const wrap = (text, x, y, font, most, step) => { c.font = font; let line = '', n = 0; for (const w of text.split(' ')) { if (line && c.measureText(`${line} ${w}`).width > most) { c.fillText(line, x, y + n++ * step); line = w; } else line = line ? `${line} ${w}` : w; } c.fillText(line, x, y + n * step); words.push(text); return n + 1; };
    c.fillStyle = '#f1e2bc'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(120,80,40,0.07)'; for (let i = 0; i < 130; i++) c.fillRect((i * 397) % W, (i * 211) % H, 160 + (i * 131) % 420, 3); c.strokeStyle = '#7a4a24'; c.lineWidth = 12; c.strokeRect(14, 14, W - 28, H - 28); c.lineWidth = 3; c.strokeRect(28, 28, W - 56, H - 56);
    c.lineWidth = 9; c.lineCap = 'round'; for (const x of [110, W - 110]) triskele(c, x, 88, 46); c.textAlign = 'center'; say(tr('The towers of the fort'), W / 2, 112, '800 78px Georgia, serif', 1500, '#5a3418'); c.textAlign = 'left'; const small = `600 34px ${FONT}`; for (const [text, x] of [['Tower', COLUMNS.who], ['Range', COLUMNS.range], ['What it does', COLUMNS.does], ['Acorns', COLUMNS.acorns]]) say(tr(text), x, 176, small, 560, '#7a5228');
    KINDS.forEach((kind, i) => {
        const y = 194 + i * 178, rows = sheet(kind), dye = tintOf(kind), number = `800 42px ${FONT}`; c.fillStyle = dye; c.globalAlpha = 0.13; c.fillRect(40, y, W - 80, 170); c.globalAlpha = 1; c.fillRect(40, y, 9, 170);
        c.save(); c.translate(-2, y + 12); c.scale(0.88, 0.88); c.fillStyle = c.strokeStyle = dye; TAG_ICONS[kind](c, 128); c.restore();
        say(tr(NAMES[kind]), COLUMNS.who, y + 47, `800 46px ${FONT}`, 600, '#3a2412'); c.fillStyle = '#4a3420'; wrap(`${tr(DOES[kind])}.`, COLUMNS.who, y + 86, `500 31px ${FONT}`, 604, 35); drawSign(c, 'range', COLUMNS.range + 24, y + 86, 46, dye); say(chain(rows[1][1]), COLUMNS.range + 60, y + 100, number, 266); say(chain(rows[0][1]), COLUMNS.acorns, y + 100, number, COLUMNS.end - COLUMNS.acorns);
        rows.slice(2).forEach(([label, v, sign], k, all) => { const at = y + 98 + (k - (all.length - 1) / 2) * 50, text = `${tr(label)}: `; c.font = `500 33px ${FONT}`; const w = Math.min(330, c.measureText(text).width), x = COLUMNS.does + 50; drawSign(c, sign, COLUMNS.does + 20, at - 12, 40, dye); say(text, x, at, `500 33px ${FONT}`, 330); say(chain(v), x + w + 6, at, `800 36px ${FONT}`, 530 - w); });
    });
    c.textAlign = 'center'; c.fillStyle = '#5a3a1c'; wrap(tr('Where there are three numbers, they are for levels 1, 2 and 3. While you read and the road is empty, no new wave sets out.'), W / 2, 1124, `500 31px ${FONT}`, 1240, 36);
}
export function boardLook(wood, matt, group) {
    const { post: { x, z }, turn: ry, w, h, up, lean } = BOARD, place = list => inside(list, x, up, z, { ry, rx: -lean }), t = place(wood), m = place(matt), back = inside(wood, x, 0, z, { ry });
    t(cushion(w + 12, h + 10, 5, 2), 0xa67c50, 0, 0, -4); for (const s of [-1, 1]) { t(cyl(11, 14, up + h / 2 + 30, 12), 0x6a4f38, s * (w / 2 + 6), (h / 2 + 30 - up) / 2, -8); t(cushion(w + 34, 9, 10, 3), 0x8a6844, 0, s * (h / 2 + 5), -1); back(cyl(9, 11, up + 120, 10), 0x7d6146, s * w * 0.35, (up + 60) / 2, -90, { rx: 0.42 }); for (const e of [-1, 1]) m(new THREE.TorusGeometry(13, 2.8, 6, 16), 0xc9a457, s * (w / 2 + 6), e * (h / 2 + 5), -2, { rx: 0.5 }); }
    for (let i = 0; i < 64; i++) m(new THREE.ConeGeometry(6.6, 44 + (i * 7) % 15, 5), i % 3 ? 0xc9a457 : 0xb38e44, -w / 2 - 12 + i * (w + 24) / 63, h / 2 + 12 + (i % 2) * 5, 6 + (i % 3) * 2, { rx: Math.PI + 0.35, rz: ((i * 5) % 7 - 3) * 0.05 });
    const map = canvasTexture(W, H, paint); map.colorSpace = THREE.NoColorSpace; onLanguage(() => { paint(map.image.getContext('2d')); map.needsUpdate = true; });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: 0xf4efe6, fog: false })); face.position.set(x, groundLevel + up, z); face.rotation.set(-lean, ry, 0, 'YXZ'); face.translateZ(5); face.userData.noHit = true; group.add(face);
}
/** The whole board in the round of a spyglass, a little below the middle: the task is written above. */
export function boardView(camera, out) {
    const { x, z, post, w, h, up } = BOARD, y = groundLevel + 176, far = Math.hypot(post.x - x, post.z - z), tall = Math.max(h + 30, (w + 40) / camera.aspect);
    out.eye.set(x, y, z); out.at.set(post.x, groundLevel + up + h * 0.05, post.z); out.fov = Math.atan(tall * 0.5 * 1.12 / far) * 360 / Math.PI; return out;
}
