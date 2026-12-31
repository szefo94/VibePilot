/**
 * What the Bedroom looks like: a gamer's room late in the evening — the PC still on, LED strips along the ceiling and the
 * desk, posters, an arcade carpet. It is the multiplayer capture-the-flag room (src/sim/bedroom.js through ARENAS.bedroom).
 * The desk, the chair, the bed and the fan are in ./furniture.js, which the Toybox's gamer's bedroom shares (toybox/rooms/gamerLook.js).
 *
 *   buildBedroom(arena)   → { group, blades }: the `build` of ./index.js enterRoom
 *                             solids    every solid of the arena, by id, in its own shape and colours, never sticking out of
 *                                       what the collision engine tests by more than a trim; one with a `color` of its own
 *                                       (the Toybox's extras) is drawn plainly in it, a `hidden` one not at all
 *                             lights    what shines by itself: LED strips, keys, fan rings, bulbs. One unlit mesh
 *                             fabric    the bedding (furniture.js), drawn on both sides
 *                             glow      the light they throw on walls and floor (roomKit.js glows): no real light is added
 *                             floor, walls, ceiling, carpet, pictures   painted sheets
 *                             blades    the fan's blades at the fan's centre, or null. A blade lies along +z at angle 0, so
 *                                       the caller turns them with blades.rotation.y = fanAngle(tMs, arena.fan)
 *   BEDROOM_SKY           its light and air (world/sky.js holdSky)
 *
 * Every y here is measured from the floor. Nothing three.js is built when this module loads: a three.js object draws a
 * random uuid, which would shift a seeded map.
 */
import { bake, kitMaterial } from '../../core/meshkit.js';
import { FURNITURE, bladesMesh, drawBed, drawChair, drawDesk, drawLamp, screenOf } from './furniture.js';
import { ball, block, canvasTexture, contactShadows, cyl, glows, groundShade, put, sheet, solidPart, star, stream } from '../roomKit.js';

export const BEDROOM_SKY = Object.freeze({
    fogDensity: 0.00025, horizon: 0x1c1a2e, background: 0x1c1a2e,
    light: { ambient: 0.4, hemi: [0xb9b4ff, 0x6a4a5e, 0.62], sun: [0xffd9b0, 0.72], sunDir: [0.3, 0.85, -0.42] },
});

/** Floor, wallpaper, ceiling and carpet are matt: the cheaper material, as they fill most of the screen. */
const matt = map => { map.anisotropy = 4; return new THREE.MeshLambertMaterial({ map }); };
const TAU = Math.PI * 2;
const PINK = 0xff3d9a, CYAN = 0x2fe0ff, VIOLET = 0x8a5cff, LIME = 0x9dff5a, AMBER = 0xffb648;
const css = n => `#${n.toString(16).padStart(6, '0')}`;
const STEEL = 0x8e96a3, CREAM = 0xf0e6d6;
const RUBIK = [0xffffff, 0xd8352f, 0x2f6fd8, 0xf0862e, 0x3aa655, 0xf4d13a];

/** The colour of a solid drawn plainly, by its id or the first part of it. */
const COLORS = { desk: 0x2c2e39, pc: 0x24252f, toy: 0x4aa8d8 };
const colorOf = id => COLORS[id.split('.')[0]] ?? STEEL;
/** These have a drawing of their own below. */
const DRAWN = /^(curtain|plush|toy\..*)$/;

/** A cube puzzle, not quite solved: dark, with nine stickers a side. */
function rubik(out, x, y, z, s, ry, rnd) {
    out.push(put(block(s, s, s), 0x15161b, x, y, z, { ry }));
    const c = Math.cos(ry), n = Math.sin(ry), step = s * 0.3;
    for (let f = 0; f < 6; f++) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const h = s / 2 + 0.4, a = i * step, b = j * step, [dx, dy, dz] = f < 2 ? [a, b, f ? h : -h] : f < 4 ? [f === 2 ? h : -h, b, a] : [a, f === 4 ? h : -h, b];
        const t = 0.8, w = s * 0.26, size = f < 2 ? [w, w, t] : f < 4 ? [t, w, w] : [w, t, w];
        out.push(put(new THREE.BoxGeometry(...size), RUBIK[rnd() < 0.55 ? f : Math.floor(rnd(0, 6))], x + dx * c + dz * n, y + dy, z - dx * n + dz * c, { ry }));
    }
}

/** Toys, the plush, the curtain and every solid without a drawing of its own; also drawn by the Toybox's room (toybox/rooms/gamerLook.js). */
export function belongings(arena, parts, lights, glow, rnd) {
    const has = id => arena.solids.some(s => s.id === id), byId = id => arena.solids.find(s => s.id === id);
    for (const s of arena.solids) if (!s.hidden && !DRAWN.test(s.id) && !FURNITURE.test(s.id)) parts.push(solidPart(s.color === undefined ? { ...s, color: colorOf(s.id) } : s));

    if (has('plush')) { // a round ghost from the game
        const { c } = byId('plush'), y = c[1] + 50, k = 0xb58cff;
        parts.push(put(ball(39, 20), k, c[0], y, c[2]), put(ball(29, 16), 0xe6d6ff, c[0] + 8, y - 6, c[2] + 13, { sy: 0.85 }));
        for (const s of [-1, 1]) parts.push(put(ball(6, 10), 0x1a1430, c[0] + 12 + s * 12, y + 9, c[2] + 35), put(ball(2, 6), 0xffffff, c[0] + 14 + s * 12, y + 12, c[2] + 40), put(ball(4.5, 8), 0xff8ab8, c[0] + 12 + s * 21, y - 2, c[2] + 33, { sz: 0.4 }), put(ball(10, 10), k, c[0] + s * 34, y - 8, c[2] + 12), put(new THREE.ConeGeometry(9, 20, 8), k, c[0] + s * 19, y + 38, c[2], { rz: -s * 0.4 }));
    }
    // Toys: two cube puzzles, two dice, a basketball and a football, a remote-controlled car
    for (const id of ['toy.block.a', 'toy.block.c']) if (has(id)) { const b = byId(id); rubik(parts, (b.min[0] + b.max[0]) / 2, 20, (b.min[2] + b.max[2]) / 2, 40, 0, rnd); }
    for (const id of ['toy.block.b', 'toy.block.d']) if (has(id)) {
        const { c, yaw } = byId(id), n = Math.sin(yaw), k = Math.cos(yaw);
        parts.push(put(block(40, 40, 40), id.endsWith('b') ? 0xe8455a : 0x3fb6c9, c[0], 20, c[2], { ry: yaw }));
        for (const [u, v] of [[-10, -10], [10, 10], [-10, 10], [10, -10], [0, 0]]) parts.push(put(cyl(3.6, 3.6, 0.8, 10), 0xffffff, c[0] + u * k + v * n, 40.4, c[2] - u * n + v * k), put(cyl(3.6, 3.6, 0.8, 10), 0xffffff, c[0] + u * k - 20.3 * n, 20 + v, c[2] - u * n - 20.3 * k, { rx: Math.PI / 2, ry: yaw, order: 'YXZ' }));
    }
    for (const [id, c, seam] of [['toy.ball.a', 0xe07a2e, 0x2a1c14], ['toy.ball.b', 0xf3f3f0, 0x22242c]]) if (has(id)) {
        const [x, , z] = byId(id).c;
        parts.push(put(ball(25, 20), c, x, 25, z));
        if (c === 0xe07a2e) for (const r of [{}, { ry: Math.PI / 2 }, { rx: Math.PI / 2 }]) parts.push(put(new THREE.TorusGeometry(25, 0.7, 5, 30), seam, x, 25, z, r));
        else for (let i = 0; i < 12; i++) { const u = Math.acos(1 - 2 * (i + 0.5) / 12), a = i * 2.4; parts.push(put(ball(7, 6), seam, x + Math.sin(u) * Math.cos(a) * 19, 25 + Math.cos(u) * 19, z + Math.sin(u) * Math.sin(a) * 19)); }
    }
    if (has('toy.car')) {
        const { min, max } = byId('toy.car'), x = (min[0] + max[0]) / 2, z = (min[2] + max[2]) / 2;
        parts.push(put(block(56, 9, 22), 0x35c26a, x, 13, z), put(block(26, 9, 18), 0x12141c, x - 3, 21, z), put(block(5, 3, 26), 0x12141c, x - 27, 27, z), put(cyl(0.6, 0.6, 18, 4), STEEL, x - 14, 30, z + 6));
        for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(put(cyl(8.5, 8.5, 7, 14), 0x17181d, x + a * 19, 8.5, z + b * 13, { rx: Math.PI / 2 }), put(cyl(4, 4, 7.6, 8), 0xf4d13a, x + a * 19, 8.5, z + b * 13, { rx: Math.PI / 2 }));
        for (const b of [-1, 1]) lights.push(put(new THREE.BoxGeometry(1.5, 3, 5), 0xffffff, x + 28.6, 14, z + b * 7));
    }
    if (has('curtain')) { // drawn back from a window on the town at night (the view is a picture)
        for (const s of [-1, 1]) for (let i = 0; i < 6; i++) parts.push(put(cyl(12, 14, 296, 8), i % 2 ? 0x5a3f8f : 0x6b4ca6, -75 + s * (164 + i * 20), 500, -822, { sz: 0.7 }));
        parts.push(put(cyl(5, 5, 590, 8), STEEL, -75, 652, -814, { rz: Math.PI / 2 }), put(block(330, 10, 12), CREAM, -75, 356, -819), put(block(6, 290, 6), CREAM, -75, 500, -821), put(block(320, 6, 6), CREAM, -75, 520, -821));
        glow.push({ at: [-75, 1.4, -240], w: 420, h: 360, color: 0x6f8cff, k: 0.2, rx: -Math.PI / 2 });
    }
}

// --- Pictures: everything flat with a drawing on it shares one canvas ---
/** [x, y, w, h] on the canvas; the painters below work in a box of that size. */
const ATLAS = 1024;
const SPRITES = {
    screen: [0, 0, 512, 306], city: [512, 0, 512, 448], ace: [0, 490, 250, 350], sun: [256, 490, 250, 350], invader: [512, 490, 250, 350], pilot: [768, 490, 250, 350],
};
const PIXELS = ['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.#.....#.#', '...##.##...'];
export function pixels(ctx, x, y, s, color) { ctx.fillStyle = color; PIXELS.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') ctx.fillRect(x + i * s, y + j * s, s, s); })); }
/** A plane from above, nose up, in one colour. */
export function jet(ctx, x, y, s, color) {
    ctx.fillStyle = color; ctx.beginPath();
    [[0, -50], [7, -20], [10, -6], [48, 20], [48, 28], [10, 20], [7, 36], [20, 46], [20, 51], [0, 47]].forEach(([a, b]) => ctx.lineTo(x + a * s, y + b * s));
    [[-20, 51], [-20, 46], [-7, 36], [-10, 20], [-48, 28], [-48, 20], [-10, -6], [-7, -20]].forEach(([a, b]) => ctx.lineTo(x + a * s, y + b * s));
    ctx.fill();
}
const PAINT = {
    screen(ctx, w, h, rnd) { // the game that is still running
        const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#120a3a'); g.addColorStop(1, '#3b1670'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(255,255,255,${rnd(0.3, 1)})`; ctx.fillRect(rnd(0, w), rnd(0, h), 2.5, 2.5); }
        for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) if (r !== 1 || i !== 3) pixels(ctx, 82 + i * 72, 52 + r * 46, 4.4, [css(PINK), css(LIME), css(CYAN)][r]);
        jet(ctx, 246, 262, 0.6, '#ffffff');
        ctx.fillStyle = css(AMBER); for (const y of [218, 198]) ctx.fillRect(243.5, y, 5, 12);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px monospace'; ctx.fillText('SCORE 013370', 16, 30); ctx.fillText('×3', w - 50, 30);
    },
    city(ctx, w, h, rnd) {
        const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b1238'); g.addColorStop(0.7, '#4b3a7c'); g.addColorStop(1, '#c8607e'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 70; i++) { ctx.fillStyle = `rgba(255,255,255,${rnd(0.3, 0.9)})`; ctx.fillRect(rnd(0, w), rnd(0, h * 0.5), 2, 2); }
        ctx.fillStyle = '#fdf3cf'; ctx.beginPath(); ctx.arc(390, 92, 40, 0, TAU); ctx.fill(); ctx.fillStyle = '#121a47'; ctx.beginPath(); ctx.arc(372, 82, 36, 0, TAU); ctx.fill();
        for (let k = 0; k < 2; k++) for (let x = -10; x < w; x += k ? 58 : 42) {
            const bw = k ? rnd(40, 56) : rnd(30, 40), bh = k ? rnd(70, 190) : rnd(130, 250);
            ctx.fillStyle = k ? '#120f26' : '#2a2350'; ctx.fillRect(x, h - bh, bw, bh);
            for (let wy = h - bh + 8; wy < h - 8; wy += 14) for (let wx = x + 6; wx < x + bw - 6; wx += 11) if (rnd() < 0.42) { ctx.fillStyle = rnd() < 0.8 ? '#ffd27a' : '#8fd8ff'; ctx.fillRect(wx, wy, 5, 7); }
        }
    },
    ace(ctx, w, h) { // an air show
        ctx.fillStyle = '#f2ead6'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#1e6fa8'; ctx.fillRect(12, 12, w - 24, 236);
        ctx.strokeStyle = '#f2ead6'; ctx.lineWidth = 9; for (const [x, y] of [[125, 118], [70, 176], [180, 176]]) { ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x, 248); ctx.stroke(); }
        jet(ctx, 125, 90, 0.95, '#d8352f'); jet(ctx, 70, 156, 0.7, '#ffffff'); jet(ctx, 180, 156, 0.7, '#ffffff');
        ctx.fillStyle = '#1e2a44'; ctx.textAlign = 'center'; ctx.font = 'bold 44px sans-serif'; ctx.fillText('AIR SHOW', w / 2, 298); ctx.font = 'bold 20px sans-serif'; ctx.fillText('SATURDAY · 12:00', w / 2, 328);
    },
    sun(ctx, w, h) { // synthwave
        const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a0b3f'); g.addColorStop(0.62, '#c2347f'); g.addColorStop(0.63, '#12082c'); g.addColorStop(1, '#2a0f55'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        const s = ctx.createLinearGradient(0, 80, 0, 220); s.addColorStop(0, '#ffe45e'); s.addColorStop(1, '#ff4f8b'); ctx.fillStyle = s; ctx.beginPath(); ctx.arc(w / 2, 150, 74, 0, TAU); ctx.fill();
        ctx.fillStyle = '#8f2a78'; for (let i = 0; i < 5; i++) ctx.fillRect(40, 150 + i * 15, 170, 3 + i * 1.4);
        ctx.fillStyle = '#12082c'; ctx.fillRect(0, h * 0.63, w, h);
        ctx.strokeStyle = css(CYAN); ctx.lineWidth = 2; for (let i = -9; i <= 9; i++) { ctx.beginPath(); ctx.moveTo(w / 2 + i * 13, h * 0.63); ctx.lineTo(w / 2 + i * 60, h); ctx.stroke(); }
        for (let i = 0; i < 7; i++) { const y = h * 0.63 + i * i * 3.4; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    },
    invader(ctx, w, h) {
        ctx.fillStyle = '#0c0d18'; ctx.fillRect(0, 0, w, h); pixels(ctx, 37, 70, 16, css(LIME));
        ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px monospace'; ctx.fillText('INSERT', w / 2, 256); ctx.fillStyle = css(PINK); ctx.fillText('COIN', w / 2, 296);
    },
    pilot(ctx, w, h) { // a helmet
        ctx.fillStyle = '#f0862e'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#f6c35a'; for (let i = 0; i < 12; i += 2) { ctx.beginPath(); ctx.moveTo(w / 2, 170); ctx.arc(w / 2, 170, 400, i / 12 * TAU, (i + 1) / 12 * TAU); ctx.fill(); }
        ctx.fillStyle = '#f4f1ea'; ctx.beginPath(); ctx.arc(w / 2, 160, 88, 0, TAU); ctx.fill(); ctx.fillStyle = '#d8352f'; ctx.fillRect(w / 2 - 14, 72, 28, 60);
        ctx.fillStyle = '#1b2440'; ctx.beginPath(); ctx.ellipse(w / 2, 170, 70, 42, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#5fd6ee'; ctx.beginPath(); ctx.ellipse(w / 2 - 22, 158, 26, 10, -0.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1b2440'; ctx.fillRect(w / 2 - 26, 218, 52, 40); ctx.textAlign = 'center'; ctx.font = 'bold 46px sans-serif'; ctx.fillText('ACE', w / 2, 316);
    },
};
/** `list`: { name, at: [x, y, z], w, h, ry } — sprites hung on the walls, one mesh, bright enough to be read in the dark. */
function pictures(list, rnd) {
    const map = canvasTexture(ATLAS, ATLAS, ctx => { for (const [name, paint] of Object.entries(PAINT)) { const [x, y, w, h] = SPRITES[name]; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y); paint(ctx, w, h, rnd); ctx.restore(); } });
    const pos = [], uv = [], v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const { name, at, w, h, ry } of list) {
        const [sx, sy, sw, sh] = SPRITES[name];
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
            v.set((a - 0.5) * w, (b - 0.5) * h, 0).applyAxisAngle(up, ry);
            pos.push(at[0] + v.x, at[1] - 50 + v.y, at[2] + v.z); uv.push((sx + 1 + a * (sw - 2)) / ATLAS, 1 - (sy + 1 + (1 - b) * (sh - 2)) / ATLAS);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, color: 0xd8d8e0 }));
}

function shell(arena, group, parts, lights, glow, rnd) {
    const { min, max } = arena.room, W = max[0] - min[0], H = max[1] - min[1], D = max[2] - min[2], X = max[0], Z = max[2];
    const boards = canvasTexture(1024, 1024, (ctx, w, h) => {
        for (let i = 0; i < 9; i++) {
            const x = i * w / 9;
            for (let y = -rnd(0, 420); y < h;) {
                const len = rnd(340, 620);
                ctx.fillStyle = `hsl(${rnd(20, 28)}, 20%, ${rnd(47, 54)}%)`; ctx.fillRect(x, y, w / 9, len);
                ctx.strokeStyle = 'rgba(20,10,10,0.2)'; ctx.lineWidth = 1.4;
                for (let g = 0; g < 8; g++) { const gx = x + rnd(5, w / 9 - 5); ctx.beginPath(); ctx.moveTo(gx, y); ctx.bezierCurveTo(gx + rnd(-8, 8), y + len / 3, gx + rnd(-8, 8), y + len * 2 / 3, gx + rnd(-4, 4), y + len); ctx.stroke(); }
                ctx.fillStyle = 'rgba(12,6,10,0.7)'; ctx.fillRect(x, y, w / 9, 2.5); y += len;
            }
            ctx.fillStyle = 'rgba(12,6,10,0.7)'; ctx.fillRect(x, 0, 2.5, h);
        }
    }, [1, 2]);
    group.add(sheet(W, D, matt(boards), 0, 0, 0));
    // An arcade carpet in the middle of the room
    const carpet = canvasTexture(1024, 1024, (ctx, w, h) => {
        ctx.fillStyle = '#3a3468'; ctx.fillRect(0, 0, w, h);
        const colors = [PINK, CYAN, LIME, AMBER, VIOLET].map(css);
        for (let i = 0; i < 130; i++) {
            const x = rnd(50, w - 50), y = rnd(50, h - 50), s = rnd(9, 24), c = colors[i % 5]; ctx.save(); ctx.translate(x, y); ctx.rotate(rnd(0, TAU)); ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = 5; ctx.globalAlpha = 0.75;
            if (i % 5 === 0) { ctx.beginPath(); for (let k = 0; k <= 12; k++) ctx.lineTo(-36 + k * 6, Math.sin(k * 1.3) * 11); ctx.stroke(); }
            else if (i % 5 === 1) { ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.stroke(); }
            else if (i % 5 === 2) { ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s, s * 0.7); ctx.lineTo(-s, s * 0.7); ctx.closePath(); ctx.stroke(); }
            else if (i % 5 === 3) star(ctx, 0, 0, s); else { ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill(); }
            ctx.restore();
        }
        ctx.strokeStyle = css(VIOLET); ctx.lineWidth = 14; ctx.strokeRect(20, 20, w - 40, h - 40); ctx.strokeStyle = css(CYAN); ctx.lineWidth = 4; ctx.strokeRect(38, 38, w - 76, h - 76);
    });
    const mat = matt(carpet); mat.polygonOffset = true; mat.polygonOffsetFactor = mat.polygonOffsetUnits = -1;
    group.add(sheet(560, 620, mat, -20, 0.3, 90));
    // Walls: a dark blue-violet over a white skirting, a stripe round the room
    const paint = canvasTexture(256, 1024, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#a294dc'); g.addColorStop(0.25, '#8686c8'); g.addColorStop(1, '#7480b8'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 5000; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,20,0.05)'; ctx.fillRect(rnd(0, w), rnd(0, h), 3, 3); }
        ctx.fillStyle = '#6fd6e4'; ctx.fillRect(0, h * 0.60, w, 12); ctx.fillStyle = '#f07aa8'; ctx.fillRect(0, h * 0.60 + 20, w, 26);
        ctx.fillStyle = '#e4e0ee'; ctx.fillRect(0, h - 34, w, 34); ctx.fillStyle = '#a9a4c2'; ctx.fillRect(0, h - 36, w, 4);
    }, [4, 1]);
    const wall = matt(paint);
    group.add(sheet(W, H, wall, 0, H / 2, -Z, { rx: 0 }), sheet(W, H, wall, 0, H / 2, Z, { rx: 0, ry: Math.PI }), sheet(D, H, wall, -X, H / 2, 0, { rx: 0, ry: Math.PI / 2 }), sheet(D, H, wall, X, H / 2, 0, { rx: 0, ry: -Math.PI / 2 }));
    const sky = canvasTexture(512, 1024, (ctx, w, h) => { // stars that glow in the dark, stuck on by hand
        ctx.fillStyle = '#6f6aa6'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#c9ffb0';
        for (let i = 0; i < 70; i++) star(ctx, rnd(20, w - 20), rnd(20, h - 20), rnd(4, 10));
    });
    group.add(sheet(W, D, matt(sky), 0, H, 0, { rx: Math.PI / 2 }));
    // The LED strip under the ceiling, pink into cyan along the room, and its light on the walls
    for (let i = 0; i < 12; i++) {
        const c = new THREE.Color(PINK).lerp(new THREE.Color(CYAN), i / 11), z = -Z + (i + 0.5) * D / 12;
        for (const s of [-1, 1]) { lights.push(put(new THREE.BoxGeometry(4, 5, D / 12), c, s * (X - 3), H - 16, z)); glow.push({ at: [s * (X - 1.5), H - 30, z], w: D / 5, h: 380, color: c.getHex(), k: 0.2, ry: -s * Math.PI / 2 }); }
    }
    for (const [s, c] of [[-1, PINK], [1, CYAN]]) { lights.push(put(new THREE.BoxGeometry(W, 5, 4), c, 0, H - 16, s * (Z - 3))); glow.push({ at: [0, H - 30, s * (Z - 1.5)], w: W * 1.2, h: 400, color: c, k: 0.34, ry: s > 0 ? Math.PI : 0 }); }
    // The door, on the east wall beside the bed, a light switch
    for (const [y, z, h, d, t, c] of [[310, -560, 620, 290, 5, 0x9a92c4], [300, -560, 600, 262, 8, 0x5b4f86], [440, -560, 230, 190, 10, 0x6a5d98], [160, -560, 210, 190, 10, 0x6a5d98]]) parts.push(put(block(t, h, d), c, X - t / 2 + 1, y, z));
    parts.push(put(ball(8), 0xe8c37a, X - 12, 290, -448), put(block(4, 26, 18), 0xf4f1ea, X - 2, 340, -380));
}

export function buildBedroom(arena) {
    const group = new THREE.Group(), rnd = stream(81), parts = [], lights = [], glow = [];
    group.name = `room:${arena.id}`;
    shell(arena, group, parts, lights, glow, rnd);
    belongings(arena, parts, lights, glow, rnd);
    const out = { parts, lights, glow, cloth: [] };
    drawDesk(arena, out); drawChair(arena, out); drawBed(arena, out); drawLamp(arena, out);
    const solid = new THREE.Mesh(groundShade(bake(parts), 60, 0.72), kitMaterial({ roughness: 0.6, metalness: 0.05, flatShading: false }));
    solid.castShadow = solid.receiveShadow = true;
    const fabric = out.cloth.length ? new THREE.Mesh(bake(out.cloth), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })) : null;
    if (fabric) { fabric.castShadow = fabric.receiveShadow = true; group.add(fabric); }
    const X = arena.room.max[0] - 2.5, half = Math.PI / 2;
    const hung = [
        { name: 'sun', at: [-X, 420, 480], w: 150, h: 210, ry: half }, { name: 'invader', at: [-X, 400, 300], w: 130, h: 182, ry: half }, { name: 'pilot', at: [-X, 420, -240], w: 150, h: 210, ry: half },
        { name: 'ace', at: [X, 420, 130], w: 160, h: 224, ry: -half }, { name: 'pilot', at: [X, 400, 330], w: 125, h: 175, ry: -half }, { name: 'sun', at: [X, 420, -170], w: 150, h: 210, ry: -half },
    ];
    const screen = screenOf(arena);
    if (screen) hung.push({ name: 'screen', at: [screen.x, screen.y, screen.z], w: screen.w, h: screen.h, ry: Math.PI });
    if (arena.solids.some(s => s.id === 'curtain')) hung.push({ name: 'city', at: [-75, 500, -822.5], w: 320, h: 280, ry: 0 });
    group.add(solid, new THREE.Mesh(bake(lights), new THREE.MeshBasicMaterial({ vertexColors: true })), pictures(hung, rnd), contactShadows(arena.solids), glows(glow));
    const blades = arena.fan ? new THREE.Mesh(bladesMesh(arena.fan), kitMaterial({ emissive: 0x1c120c, flatShading: false })) : null;
    if (blades) { blades.position.set(...arena.fan.c); blades.castShadow = true; group.add(blades); }
    return { group, blades };
}
