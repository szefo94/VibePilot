/**
 * What the towers of the chestnut fort do, in words and numbers, on the page: a small card beside the price tags for the one tower the ballista is at,
 * and the whole table while it stands at the notice board by the start (BOARD in hillfortMap.js). Every number is read from sim/siege.js.
 *
 *   sheet(kind)     → rows of [label, [level 1, 2, 3] or one value that stays]; kind: one of KINDS, or 'bow' for the ballista. English, no DOM (tests/siege.mjs)
 *   boards()        → { card(kind, level, poor), table(on), what(), hide() }
 *       card    level: what it is now, 0 for not built yet; null hides it
 *   boardLook(wood, matt, group)   the board itself: posts, a small roof and the painted face
 * The page is written only when something has changed.
 */
import { groundLevel } from '../../config.js';
import { onLanguage, tr } from '../../core/i18n.js';
import { BOW, KINDS, REACH, STEPS, TOWERS } from '../../sim/siege.js';
import { canvasTexture, cushion, cyl, inside } from '../../world/roomKit.js';
import { BOARD } from './hillfortMap.js';
import { TAG_ICONS, TINT, triskele } from './hillfortModels.js';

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
    if (kind === 'bow') return [['Acorns', each(n => (BOW[n].cost ? whole(BOW[n].cost) : '–'))], ['Range', whole(REACH)], ['Damage per hit', each(n => whole(BOW[n].power))], ['Time between shots', each(n => sec(BOW[n].rate))], ['Enemies per bolt', each(n => String(BOW[n].through))]];
    const k = TOWERS[kind], rows = [['Acorns', each(n => whole(STEPS[n].cost || k.cost))], ['Range', each(n => whole(k.range * STEPS[n].reach))]], power = n => k.power * STEPS[n].power;
    if (kind === 'sling' || kind === 'husk') rows.push(['Damage per hit', each(n => whole(power(n)))], ['Damage per second', each(n => whole(power(n) * 60 / k.rate))], ['Time between shots', sec(k.rate)]);
    if (kind === 'hive') rows.push(['Damage per second', each(n => whole(power(n) * 60))], ['The sting lasts', sec(k.lasts)], ['Enemies per swarm', each(String)]);
    if (kind === 'ring') rows.push(['Slows down by', each(n => `${whole((1 - k.slow) * (0.82 + 0.18 * n) * 100)}%`)], ['Their armour', '−50%']);
    if (kind === 'stag') rows.push(['Towers faster by', each(n => `${whole(k.haste * n * 100)}%`)], ['Extra acorns per enemy', '+1']);
    return rows;
}

// --- On the page ---
const make = (tag, cls = '', text = '') => { const el = document.createElement(tag); el.className = cls; el.textContent = text; return el; };
const css = c => `#${c.toString(16).padStart(6, '0')}`, tintOf = kind => css(TINT[kind] ?? 0xc06a24), pictures = {};
function icon(kind) {
    if (!pictures[kind]) { const el = document.createElement('canvas'); el.width = el.height = 112; const c = el.getContext('2d'); c.fillStyle = c.strokeStyle = tintOf(kind); c.lineCap = 'round'; c.translate(-72, -26); TAG_ICONS[kind === 'bow' ? 'forge' : kind](c, 128); pictures[kind] = el.toDataURL(); }
    const el = make('img', 'tower-icon'); el.src = pictures[kind]; el.alt = ''; return el;
}
const cells = (row, level) => { const [, v] = row; if (!Array.isArray(v)) { const td = make('td', 'same', v); td.colSpan = 3; return [td]; } return v.map((text, i) => make('td', i + 1 === level ? 'now' : i === level ? 'next' : '', text)); };
const chain = v => (Array.isArray(v) ? v.join(' → ') : v);

export function boards() {
    const card = Object.assign(make('div'), { id: 'tower-card', hidden: true }), table = Object.assign(make('div'), { id: 'tower-table', hidden: true }); document.body.append(card, table); let was = '', last = [null, 0];
    function write(kind, level) {
        const head = make('h3'), grid = make('table'), top = make('tr'); head.append(icon(kind), make('span', '', tr(NAMES[kind]))); card.style.setProperty('--dye', tintOf(kind));
        top.append(make('th', '', tr('Level')), ...LEVELS.map(n => make('th', n === level ? 'now' : n === level + 1 ? 'next' : '', String(n)))); grid.append(top);
        for (const row of sheet(kind)) { const line = make('tr'); line.append(make('th', '', tr(row[0])), ...cells(row, level)); grid.append(line); }
        card.replaceChildren(head, make('p', '', `${tr(DOES[kind])}.`), grid);
    }
    function rewrite() {
        const grid = make('table'), top = make('tr'); top.append(...['Tower', 'Range', 'What it does', 'Acorns'].map(t => make('th', '', tr(t)))); grid.append(top);
        for (const kind of KINDS) {
            const rows = sheet(kind), line = make('tr'), name = make('td', 'who'), does = make('td', 'does'), words = make('div'); words.append(make('b', '', tr(NAMES[kind])), make('span', '', `${tr(DOES[kind])}.`)); name.append(icon(kind), words); line.style.setProperty('--dye', tintOf(kind));
            does.append(...rows.slice(2).map(([label, v]) => { const el = make('div', '', `${tr(label)}: `); el.append(make('b', '', chain(v))); return el; })); line.append(name, make('td', 'n', chain(rows[1][1])), does, make('td', 'n', chain(rows[0][1]))); grid.append(line);
        }
        table.replaceChildren(make('h3', '', tr('The towers of the fort')), grid, make('p', '', tr('Where there are three numbers, they are for levels 1, 2 and 3. While you read and the road is empty, no new wave sets out.')));
    }
    const put = (kind, level) => { last = [kind, level]; const now = `${kind}/${level}`; if (now === was) return; was = now; card.hidden = !kind; if (kind) write(kind, level); };
    onLanguage(() => { was = ''; put(...last); if (!table.hidden) rewrite(); });
    return { card: put, table(on) { if (on === !table.hidden) return; if (on) rewrite(); table.hidden = !on; }, what: () => ({ card: card.hidden ? null : last[0], level: last[1], table: !table.hidden }), hide() { put(null, 0); table.hidden = true; } };
}

// --- In the orchard ---
export function boardLook(wood, matt, group) {
    const { x, z } = BOARD.post, ry = BOARD.turn, F = groundLevel, t = inside(wood, x, 0, z, { ry }), m = inside(matt, x, 0, z, { ry }); for (const s of [-1, 1]) { t(cyl(3, 3.8, 92, 10), 0x6a4f38, s * 50, 46, -3, { rz: s * 0.02 }); t(cushion(66, 4, 20, 1.6), 0x8a6844, s * 29, 97, -1, { rz: -s * 0.3 }); for (let i = 0; i < 9; i++) m(new THREE.ConeGeometry(4.6, 26, 6), i % 2 ? 0xc9a457 : 0xb38e44, s * (4 + i * 7), 103.5 - i * 2.2, 1 + (i % 3) * 3, { rz: s * (Math.PI - 1.2) }); } t(cushion(104, 62, 3.4, 1.4), 0xd3b184, 0, 54, 0); for (const y of [21, 87]) t(cushion(110, 5, 6, 1.6), 0x8a6844, 0, y, 1);
    const map = canvasTexture(512, 300, (c, w, h) => {
        c.fillStyle = '#e9d7ae'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(120,80,40,0.16)'; for (let i = 0; i < 46; i++) c.fillRect((i * 97) % w, (i * 53) % h, 60 + (i * 31) % 120, 1.6); c.strokeStyle = '#7a4a24'; c.lineWidth = 6; c.strokeRect(9, 9, w - 18, h - 18); c.lineWidth = 7; for (const X of [52, w - 52]) triskele(c, X, 54, 30);
        c.fillStyle = '#5a3418'; c.textAlign = 'center'; c.font = '800 74px Georgia, serif'; c.fillText('?', w / 2, 84); KINDS.forEach((k, i) => { c.save(); c.translate(54 + i * 101, 156); c.fillStyle = '#fbf3df'; c.beginPath(); c.arc(0, 0, 44, 0, 7); c.fill(); c.strokeStyle = c.fillStyle = tintOf(k); c.lineWidth = 6; c.stroke(); c.scale(0.5, 0.5); c.translate(-128, -88); c.lineCap = 'round'; TAG_ICONS[k](c, 128); c.restore(); c.fillStyle = tintOf(k); for (let n = 0; n < 3; n++) { c.beginPath(); c.arc(54 + i * 101 + (n - 1) * 22, 226, 5 + n * 2.4, 0, 7); c.fill(); } }); c.fillStyle = '#8a6238'; for (let i = 0; i < 4; i++) c.fillRect(70, 252 + i * 9, w - 140 - i * 40, 3);
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(99, 58), new THREE.MeshStandardMaterial({ map, roughness: 0.9, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 })); face.position.set(x + Math.sin(ry) * 2.2, F + 54, z + Math.cos(ry) * 2.2); face.rotation.y = ry; face.userData.noHit = true; face.receiveShadow = true; group.add(face);
}
