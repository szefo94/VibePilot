/**
 * What a Toybox place looks like: the solids of its map (places.js) in their colours, and around them everything that is
 * only looked at — walls and a window, farm fields, village houses.
 *
 *   buildPlace(id, map)      → (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   placeMovers(map, t)      stand the moving pieces (swings, riders) where they are `t` seconds into the mission
 *   moverHit(map, t, p, r)   is a sphere of radius r at p touching one of them?
 *
 * All solids and still scenery bake into one mesh with vertex colours (core/meshkit.js), darker towards the floor; soft
 * shadow patches under everything that stands on it make up for the sun's shadows where Settings → Graphics has them off.
 * Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, part, profile } from '../core/meshkit.js';
import { groundLevel } from '../config.js';

const F = groundLevel, TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
/** A repeatable random stream: the same flowers in the same places on every visit. */
function stream(seed) { let s = seed >>> 0; return (lo = 0, hi = 1) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return lo + (hi - lo) * s / 4294967296; }; }

// --- Shapes ---
/** A box with chamfered edges, centred: they catch the light and read as painted wood. */
function block(w, h, d) {
    const b = Math.min(4, Math.min(w, h, d) * 0.18);
    return profile([[-w / 2 + b, -h / 2 + b], [w / 2 - b, -h / 2 + b], [w / 2 - b, h / 2 - b], [-w / 2 + b, h / 2 - b]], d - 2 * b, b);
}
const cyl = (r0, r1, h, n = 16) => new THREE.CylinderGeometry(r0, r1, h, n);
const ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
/** Parts placed with y measured from the floor. */
const put = (geo, color, x, y, z, t) => part(geo, color, { x, y: F + y, z, ...t });

function solidPart(s) {
    if (s.k === 'box') { const [a, b] = [s.min, s.max]; return part(block(b[0] - a[0], b[1] - a[1], b[2] - a[2]), s.color, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2 }); }
    if (s.k === 'ybox') return part(block(s.half[0] * 2, s.half[1] * 2, s.half[2] * 2), s.color, { x: s.c[0], y: s.c[1], z: s.c[2], ry: s.yaw });
    if (s.k === 'cyl') return part(cyl(s.r, s.r, s.y1 - s.y0, s.r > 30 ? 24 : 10), s.color, { x: s.cx, y: (s.y0 + s.y1) / 2, z: s.cz });
    return part(ball(s.r, s.r > 60 ? 24 : 16), s.color, { x: s.c[0], y: s.c[1], z: s.c[2] });
}

/** Darken a baked geometry's colours towards the floor. */
function groundShade(geo, reach = 70, least = 0.62) {
    const p = geo.attributes.position, c = geo.attributes.color;
    for (let i = 0; i < p.count; i++) {
        const k = mix(least, 1, Math.min(1, Math.max(0, (p.getY(i) - F) / reach)));
        c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
    }
    return geo;
}

// --- Painted surfaces ---
function canvasTexture(w, h, paint, repeat = null) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    paint(canvas.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    return t;
}
const surface = (map, roughness = 0.9) => new THREE.MeshStandardMaterial({ map, roughness, metalness: 0 });
/** A flat rectangle lying at height y, or standing (`rx: 0`) and turned by `ry`. */
function sheet(w, h, material, x, y, z, { rx = -Math.PI / 2, ry = 0 } = {}) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.position.set(x, F + y, z); m.rotation.set(rx, ry, 0, 'YXZ');
    m.receiveShadow = true;
    return m;
}
function speckle(ctx, w, h, rnd, n, colors, r0, r1) {
    for (let i = 0; i < n; i++) { ctx.fillStyle = colors[i % colors.length]; ctx.beginPath(); ctx.arc(rnd(0, w), rnd(0, h), rnd(r0, r1), 0, TAU); ctx.fill(); }
}

/** Soft dark patches under what stands on the floor: one mesh of quads. */
function contactShadows(solids) {
    const pos = [], uv = [], quad = [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]];
    for (const s of solids) {
        let x, z, w, d, low, yaw = 0;
        if (s.k === 'box') { low = s.min[1]; x = (s.min[0] + s.max[0]) / 2; z = (s.min[2] + s.max[2]) / 2; w = (s.max[0] - s.min[0]) / 2; d = (s.max[2] - s.min[2]) / 2; }
        else if (s.k === 'ybox') { low = s.c[1] - s.half[1]; [x, , z] = s.c; [w, , d] = s.half; yaw = s.yaw; }
        else if (s.k === 'cyl') { low = s.y0; x = s.cx; z = s.cz; w = d = s.r; }
        else { low = s.c[1] - s.r; [x, , z] = s.c; w = d = s.r * 0.8; }
        if (low - F > 60) continue; // too high up to darken the floor
        const grow = 14 + Math.min(w, d) * 0.25, cos = Math.cos(yaw), sin = Math.sin(yaw);
        for (const [a, b] of quad) {
            const u = a * (w + grow), v = b * (d + grow);
            pos.push(x + u * cos + v * sin, F + 0.5, z - u * sin + v * cos); uv.push((a + 1) / 2, (b + 1) / 2);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const map = canvasTexture(64, 64, (ctx, w, h) => {
        const img = ctx.createImageData(w, h), edge = t => { const k = Math.min(1, Math.min(t, 1 - t) / 0.22); return k * k * (3 - 2 * k); };
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) img.data[(j * w + i) * 4 + 3] = 135 * edge((i + 0.5) / w) * edge((j + 0.5) / h);
        ctx.putImageData(img, 0, 0);
    });
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    mesh.renderOrder = -1;
    return mesh;
}

// --- The attic bedroom ---
function bedroom(group, still) {
    const rnd = stream(11), W = 900, D = 1300, H = 620;
    const planks = canvasTexture(1024, 1024, (ctx, w, h) => {
        for (let i = 0; i < 12; i++) {
            const x = i * w / 12, l = rnd(62, 68);
            for (let y = -rnd(0, 400), n = 0; y < h; n++) {
                const len = rnd(300, 560);
                ctx.fillStyle = `hsl(${rnd(28, 34)}, 30%, ${l + rnd(-3, 3)}%)`; ctx.fillRect(x, y, w / 12, len);
                ctx.strokeStyle = 'rgba(90,60,30,0.13)'; ctx.lineWidth = 1;
                for (let g = 0; g < 7; g++) { const gx = x + rnd(4, w / 12 - 4); ctx.beginPath(); ctx.moveTo(gx, y); ctx.bezierCurveTo(gx + rnd(-6, 6), y + len / 3, gx + rnd(-6, 6), y + len * 2 / 3, gx + rnd(-3, 3), y + len); ctx.stroke(); }
                ctx.fillStyle = 'rgba(70,42,20,0.5)'; ctx.fillRect(x, y, w / 12, 2);
                y += len;
            }
            ctx.fillStyle = 'rgba(70,42,20,0.5)'; ctx.fillRect(x, 0, 2, h);
        }
    }, [1, 1.45]);
    group.add(sheet(W, D, surface(planks, 0.7), 0, 0, 0));
    // A round rug with a road for toy cars
    const rug = canvasTexture(512, 512, (ctx, w) => {
        const c = w / 2, ring = (r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(c, c, r, 0, TAU); ctx.fill(); };
        ring(254, '#e9dcc0'); ring(240, '#5fa777'); ring(205, '#5d6168'); ring(150, '#5fa777'); ring(70, '#77b6d8'); ring(56, '#8cc6e4');
        ctx.strokeStyle = '#f4efe2'; ctx.lineWidth = 5; ctx.setLineDash([26, 22]); ctx.beginPath(); ctx.arc(c, c, 177, 0, TAU); ctx.stroke();
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2; ctx.fillStyle = ['#f0b92e', '#d8413a', '#f1ead9'][i % 3]; ctx.beginPath(); ctx.arc(c + Math.cos(a) * 110, c + Math.sin(a) * 110, 11, 0, TAU); ctx.fill(); }
    });
    const rugMat = surface(rug, 1); rugMat.transparent = true; rugMat.polygonOffset = true; rugMat.polygonOffsetFactor = -1; rugMat.polygonOffsetUnits = -1;
    group.add(sheet(420, 420, rugMat, 20, 0.3, 200));
    // Walls: wallpaper with stars over a white wainscot
    const paper = canvasTexture(512, 620, (ctx, w, h) => {
        ctx.fillStyle = '#8fb8c9'; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.09)' : 'rgba(30,70,90,0.05)'; ctx.fillRect(i * w / 8, 0, w / 8, h); }
        ctx.fillStyle = '#f6e7b4';
        for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) star(ctx, (i + (j % 2 ? 0.75 : 0.25)) * w / 4, 46 + j * 88, 9);
        ctx.fillStyle = '#efe7d6'; ctx.fillRect(0, h - 130, w, 130); ctx.fillStyle = '#d9cfba'; ctx.fillRect(0, h - 136, w, 7); ctx.fillRect(0, h - 22, w, 4);
        for (let i = 0; i < 10; i++) { ctx.fillStyle = 'rgba(90,70,40,0.18)'; ctx.fillRect(i * w / 10, h - 126, 2, 104); }
    }, [1, 1]);
    const wall = n => { const m = paper.clone(); m.repeat.set(n, 1); m.needsUpdate = true; return surface(m, 0.95); };
    group.add(sheet(W, H, wall(2), 0, H / 2, -D / 2, { rx: 0 }), sheet(W, H, wall(2), 0, H / 2, D / 2, { rx: 0, ry: Math.PI }),
        sheet(D, H, wall(3), -W / 2, H / 2, 0, { rx: 0, ry: Math.PI / 2 }), sheet(D, H, wall(3), W / 2, H / 2, 0, { rx: 0, ry: -Math.PI / 2 }));
    group.add(sheet(W, D, new THREE.MeshStandardMaterial({ color: 0xf0e6d2, roughness: 1 }), 0, H, 0, { rx: Math.PI / 2 }));
    for (let i = -2; i <= 2; i++) still.push(put(block(W, 26, 34), 0x8d5d36, 0, H - 14, i * 260)); // the attic's beams
    // A window on the evening fields (the east wall), its light on the floor
    const view = canvasTexture(256, 256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#79b7e6'); g.addColorStop(0.55, '#ffe2ad'); g.addColorStop(0.56, '#93b657'); g.addColorStop(1, '#5e8b3a');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#4c7434'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(i * 32 + rnd(-8, 8), h * 0.56, rnd(12, 24), Math.PI, 0); ctx.fill(); }
        ctx.fillStyle = '#f7ead2'; ctx.fillRect(150, 118, 46, 30); ctx.fillStyle = '#b8493a'; ctx.beginPath(); ctx.moveTo(142, 120); ctx.lineTo(173, 94); ctx.lineTo(204, 120); ctx.fill();
    });
    group.add(sheet(250, 240, new THREE.MeshBasicMaterial({ map: view }), W / 2 - 3, 350, 80, { rx: 0, ry: -Math.PI / 2 }));
    for (const [y, z, h, d] of [[350, -50, 270, 14], [350, 210, 270, 14], [350, 80, 250, 8], [478, 80, 14, 270], [222, 80, 18, 290], [350, 80, 8, 250]]) still.push(put(block(12, h, d), 0xf5efe0, W / 2 - 6, y, z));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) still.push(put(cyl(13, 16, 300, 8), i % 2 ? 0xd8674a : 0xe07a58, W / 2 - 16, 345, 80 + s * (150 + i * 20)));
    still.push(put(cyl(5, 5, 460, 8), 0x8d5d36, W / 2 - 18, 500, 80, { rx: Math.PI / 2 }));
    // Pictures, the train set, crayons
    [[-150, 0x3b78c9, 0xf0b92e], [30, 0x4ea45a, 0xf1ead9], [190, 0xd8413a, 0x8fd0e8]].forEach(([x, a, b], i) => still.push(put(block(110, 86, 8), 0xf5efe0, x, 330 + (i % 2) * 24, -D / 2 + 5), put(block(92, 68, 8), a, x, 330 + (i % 2) * 24, -D / 2 + 8), put(cyl(20, 20, 4, i + 3), b, x, 330 + (i % 2) * 24, -D / 2 + 13, { rx: Math.PI / 2 })));
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, x = 20 + Math.cos(a) * 262, z = 200 + Math.sin(a) * 262; still.push(put(block(34, 4, 8), 0x8d5d36, x, 2, z, { ry: -a })); }
    for (const r of [252, 272]) still.push(put(new THREE.TorusGeometry(r, 1.8, 4, 72), 0x9aa4ab, 20, 6, 200, { rx: Math.PI / 2 }));
    [0xd8413a, 0x3b78c9, 0xf0b92e, 0x4ea45a].forEach((c, i) => { const ry = rnd(0, 3); still.push(put(cyl(6, 6, 70, 8), c, -150 + i * 26, 6, -120 + rnd(-40, 40), { rx: Math.PI / 2, ry, order: 'YXZ' })); });
    // Ladder, teddy, lamp shade, plant, monitor-free desk: paper and a pencil
    for (const z of [-294, -256]) still.push(put(block(12, 400, 7), 0x8d5d36, -174, 200, z));
    for (let i = 0; i < 9; i++) still.push(put(block(8, 8, 36), 0xb9824f, -174, 36 + i * 42, -275));
    for (const s of [-1, 1]) still.push(put(ball(15), 0xb98553, -330 + s * 30, 164, 60), put(ball(8), 0xe2bd8e, -330 + s * 30, 166, 71), put(ball(5, 8), 0x1d1a18, -330 + s * 14, 142, 97),
        put(ball(24), 0xa9743f, -330 + s * 40, 20, 100, { sz: 1.4 }), put(ball(19), 0xa9743f, -330 + s * 58, 66, 74, { sy: 1.5 }));
    still.push(put(ball(16), 0xe2bd8e, -330, 124, 94, { sy: 0.8 }), put(ball(5, 8), 0x1d1a18, -330, 130, 109), put(cyl(26, 26, 5, 5), 0xd8413a, -330, 92, 102, { rx: Math.PI / 2 }));
    for (let i = 0; i < 9; i++) { const a = i * 2.4; still.push(put(new THREE.ConeGeometry(7, 60, 5), i % 2 ? 0x5aa95f : 0x3f8d4b, 60 + Math.cos(a) * 12, 290, 610 + Math.sin(a) * 12, { rz: -Math.cos(a) * 0.5, rx: Math.sin(a) * 0.5 })); }
    still.push(put(block(90, 1.5, 64), 0xffffff, 170, 219, 540, { ry: 0.2 }), put(cyl(3, 3, 60, 6), 0xf0b92e, 230, 222, 530, { rx: Math.PI / 2, ry: 0.6, order: 'YXZ' }));
    still.push(put(cyl(53, 53, 8, 24), 0xf1ead9, -200, 70, 560), put(cyl(54, 54, 8, 24), 0xf0b92e, -200, 8, 560)); // the drum's hoops
}
function star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, k = i % 2 ? r * 0.42 : r; ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
    ctx.fill();
}

// --- Out of doors: what both yards share ---
function grassTexture(rnd, tone, repeat) {
    return canvasTexture(512, 512, (ctx, w, h) => {
        ctx.fillStyle = `hsl(${tone}, 34%, 54%)`; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 9000; i++) { const x = rnd(0, w), y = rnd(0, h); ctx.strokeStyle = `hsla(${tone + rnd(-10, 14)}, ${rnd(28, 44)}%, ${rnd(44, 66)}%, 0.55)`; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rnd(-4, 4), y - rnd(3, 9)); ctx.stroke(); }
    }, repeat);
}
/** A cottage, smaller than life and far away. */
function house(still, x, z, s, ry, wallColor, roof) {
    const at = (geo, color, dx, y, dz, t = {}) => { const c = Math.cos(ry), n = Math.sin(ry); still.push(put(geo, color, x + (dx * c + dz * n) * s, y * s, z + (-dx * n + dz * c) * s, { s, ry, order: 'YXZ', ...t })); };
    at(block(160, 90, 110), wallColor, 0, 45, 0);
    at(profile([[-70, 0], [70, 0], [0, 78]], 180), roof, 0, 88, 0, { ry: ry + Math.PI / 2 });
    at(block(18, 50, 18), 0x9c5140, 40, 145, 20);
    for (const dx of [-50, 50]) { at(block(26, 30, 4), 0xf7f2e4, dx, 52, 56); at(block(20, 24, 4), 0x4d6f86, dx, 52, 58); }
    at(block(26, 52, 4), 0x6b4326, 0, 28, 57);
}
function tree(still, rnd, x, z, s, tone = 0x5d8f3c) {
    still.push(put(cyl(7 * s, 11 * s, 90 * s, 7), 0x6d4a2e, x, 45 * s, z));
    for (let i = 0; i < 4; i++) still.push(put(new THREE.IcosahedronGeometry(rnd(38, 56) * s, 1), new THREE.Color(tone).offsetHSL(rnd(-0.02, 0.02), 0, rnd(-0.05, 0.05)), x + rnd(-34, 34) * s, rnd(105, 165) * s, z + rnd(-34, 34) * s));
}
function pickets(still, x0, z0, x1, z1, color, gap = 40) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / gap), ry = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i <= n; i++) still.push(put(profile([[-9, 0], [9, 0], [9, 120], [0, 136], [-9, 120]], 6), color, mix(x0, x1, i / n), 0, mix(z0, z1, i / n), { ry }));
    for (const y of [38, 92]) still.push(put(new THREE.BoxGeometry(len, 10, 5), color, (x0 + x1) / 2, y, (z0 + z1) / 2, { ry }));
}
function sunflower(still, x, z, h, rnd) {
    const ry = rnd(-0.6, 0.6) + Math.atan2(-x, -z);
    still.push(put(cyl(3, 4, h, 5), 0x5c8a3a, x, h / 2, z), put(cyl(26, 26, 4, 12), 0xf5c02f, x, h, z, { rx: Math.PI / 2 - 0.2, ry, order: 'YXZ' }), put(cyl(12, 12, 7, 10), 0x5b3a1e, x, h, z, { rx: Math.PI / 2 - 0.2, ry, order: 'YXZ' }));
    for (const s of [-1, 1]) still.push(put(ball(14, 6), 0x5c8a3a, x + s * 14, h * 0.5, z, { sy: 0.25, sx: 1.4 }));
}

function sandpit(group, still) {
    const rnd = stream(23);
    const grass = surface(grassTexture(rnd, 88, [22, 22]), 1);
    group.add(sheet(7000, 7000, grass, 0, -1, 0));
    const sand = canvasTexture(1024, 1024, (ctx, w, h) => {
        ctx.fillStyle = '#d9c39a'; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 60; i++) { ctx.strokeStyle = `rgba(${i % 2 ? '176,148,100' : '255,236,184'},0.22)`; ctx.lineWidth = rnd(3, 9); ctx.beginPath(); const y = rnd(0, h), a = rnd(4, 16), f = rnd(0.006, 0.014); for (let x = 0; x <= w; x += 12) ctx.lineTo(x, y + Math.sin(x * f + i) * a); ctx.stroke(); }
        speckle(ctx, w, h, rnd, 9000, ['rgba(120,86,38,0.35)', 'rgba(255,244,208,0.4)', 'rgba(170,128,66,0.35)'], 0.6, 1.8);
        // The convoy's road round the castle, its ruts pressed into the sand
        ctx.translate(w / 2, h / 2); ctx.scale(w / 1240, h / 1240); ctx.lineJoin = 'round';
        for (const [lw, color] of [[78, 'rgba(140,112,70,0.28)'], [58, 'rgba(236,216,172,0.55)'], [40, 'rgba(140,112,70,0.32)'], [26, 'rgba(226,205,160,0.8)']]) {
            ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath();
            [[-283, -120], [0, -190], [283, -120], [290, 160], [278, 440], [0, 452], [-278, 440], [-285, 160]].forEach(([x, z]) => ctx.lineTo(x, z)); ctx.closePath(); ctx.stroke();
        }
    });
    group.add(sheet(1240, 1210, surface(sand, 1), 0, 0, 0));
    // The castle's battlements, flags and doors' shadow
    [[-190, -30, 52, 190], [190, -30, 52, 190], [-190, 350, 52, 190], [190, 350, 52, 190], [95, 200, 46, 250]].forEach(([x, z, r, h], flag) => {
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; still.push(put(block(18, 18, 14), 0xe2bd77, x + Math.cos(a) * (r - 8), h + 8, z + Math.sin(a) * (r - 8), { ry: -a + Math.PI / 2 })); }
        still.push(put(cyl(r + 3, r + 6, 10, 24), 0xc99c54, x, h - 14, z), put(cyl(1.6, 1.6, 74, 5), 0x8d5d36, x, h + 36, z), put(profile([[0, 0], [34, 11], [0, 22]], 1.5), [0xd8413a, 0x3b78c9, 0xf0b92e, 0x4ea45a, 0xffffff][flag], x, h + 50, z));
    });
    for (const z of [-30, 350]) for (const x of [-150, -112, -74, 74, 112, 150]) still.push(put(block(18, 16, 30), 0xe2bd77, x, 118, z));
    for (const x of [-190, 190]) for (let z = 50; z < 300; z += 40) still.push(put(block(30, 16, 18), 0xe2bd77, x, 118, z));
    // Bucket, half pipe, spade, watering can: drawn over their simple solids
    still.push(put(cyl(90, 72, 158, 24), 0xe2473d, 430, 79, -330), put(new THREE.TorusGeometry(90, 5, 6, 28), 0xf4ead2, 430, 158, -330, { rx: Math.PI / 2 }), put(cyl(80, 80, 6, 24), 0xd9b26a, 430, 158, -330), put(new THREE.TorusGeometry(88, 3.5, 6, 20, Math.PI), 0xf4ead2, 430, 158, -330, { ry: 0.5, rx: -0.5 }));
    still.push(...pipeParts(-450, 200, 240));
    still.push(put(cyl(9, 11, 250, 10), 0xb9824f, -330, 165, -360), put(block(84, 72, 10), 0x3f86d6, -330, 30, -360));
    still.push(put(cyl(66, 80, 130, 20), 0x4ea45a, 420, 65, 380), put(new THREE.TorusGeometry(44, 6, 6, 18, Math.PI * 1.1), 0x3f8d4b, 490, 80, 380, { rz: -1.7 }), put(cyl(10, 14, 120, 8), 0x3f8d4b, 330, 100, 380, { rz: 0.8 }), put(cyl(24, 12, 16, 10), 0xf0b92e, 284, 142, 380, { rz: 0.8 }));
    for (let i = 0; i < 26; i++) { const x = rnd(-580, 580), z = rnd(-560, 560); if (Math.abs(x) > 330 || z < -240 || z > 490) still.push(put(new THREE.IcosahedronGeometry(rnd(3, 9), 0), i % 3 ? 0xb4b1a8 : 0x8b8a86, x, 2, z)); }
    // The yard: a fence with sunflowers, a barn, cottages, bales, and a stork's nest on its pole
    pickets(still, -1500, 1250, 1500, 1250, 0xefe8d8, 52); pickets(still, -1400, -1400, -1400, 1250, 0xefe8d8, 52); pickets(still, 1400, -1400, 1400, 1250, 0xefe8d8, 52);
    for (let i = 0; i < 26; i++) sunflower(still, -1240 + i * 100 + rnd(-24, 24), 1160 + rnd(-40, 40), rnd(190, 280), rnd);
    house(still, -900, 2000, 5, 2.9, 0xf3ead4, 0xa94a38); house(still, 1500, 1900, 4.4, 3.6, 0xbfd3dc, 0x7a4a34); house(still, 2100, -300, 4.6, -1.5, 0xb8573f, 0x5b4a42);
    for (let i = 0; i < 7; i++) still.push(put(cyl(90, 90, 150, 18), i % 2 ? 0xd9b858 : 0xcdaa4b, -2100 + (i % 3) * 230, 90, -900 + i * 330, { rx: Math.PI / 2, ry: i, order: 'YXZ' }));
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.2, r = rnd(2300, 3000); tree(still, rnd, Math.cos(a) * r, Math.sin(a) * r, rnd(3, 4.4)); }
    still.push(put(cyl(12, 16, 900, 8), 0x7d7f80, 600, 450, 1700), put(cyl(130, 80, 60, 12), 0x7a5a38, 600, 920, 1700), put(ball(44, 10), 0xffffff, 600, 1010, 1700, { sx: 1.5 }), put(cyl(9, 9, 110, 6), 0xffffff, 545, 1060, 1700, { rz: 0.3 }), put(ball(20, 8), 0xffffff, 527, 1118, 1700), put(new THREE.ConeGeometry(8, 90, 6), 0xd8412f, 475, 1106, 1700, { rz: Math.PI / 2 + 0.2 }));
}
/** The drain pipe: a ribbed half tunnel over the solids of its walls and roof. */
function pipeParts(x, z, d) {
    const out = [];
    const arch = (r, w, len, color, dz) => { const pts = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; pts.push([Math.cos(a) * r, Math.sin(a) * r * 1.74]); } for (let i = 14; i >= 0; i--) { const a = i / 14 * Math.PI; pts.push([Math.cos(a) * (r - w), Math.sin(a) * (r * 1.74 - w)]); } out.push(put(profile(pts, len), color, x, 0, z + dz)); };
    arch(72, 13, d, 0xd2694a, 0);
    for (let i = 0; i < 7; i++) arch(76, 13, 8, 0xb9543a, -d / 2 + 12 + i * (d - 24) / 6);
    return out;
}

function playground(group, still, map) {
    const rnd = stream(37);
    group.add(sheet(7000, 7000, surface(grassTexture(rnd, 82, [22, 22]), 1), 0, -1, 0));
    // Bark and sand under the equipment, worn paths between
    const yard = canvasTexture(1024, 1024, (ctx, w, h) => {
        ctx.translate(w / 2, h / 2); ctx.scale(w / 1700, h / 1700);
        const patch = (x, z, rx, rz, color) => { for (let i = 0; i < 5; i++) { ctx.globalAlpha = 0.35; ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, z, rx - i * 9, rz - i * 9, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; };
        ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(206,186,146,0.6)';
        for (const lw of [80, 56]) { ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(0, -850); ctx.quadraticCurveTo(40, -300, -40, 0); ctx.quadraticCurveTo(-60, 200, -40, 330); ctx.moveTo(-40, 0); ctx.quadraticCurveTo(200, 60, 410, 250); ctx.moveTo(-40, 0); ctx.quadraticCurveTo(-250, 40, -430, 0); ctx.moveTo(0, -250); ctx.lineTo(330, -300); ctx.stroke(); }
        patch(-430, 20, 130, 270, '#e4d2a8'); patch(410, 270, 250, 170, '#e4d2a8'); patch(330, -300, 210, 210, '#e4d2a8'); patch(-40, 330, 190, 190, '#cfa884'); patch(0, -430, 220, 110, '#cfa884');
        for (let i = 0; i < 2600; i++) { const x = rnd(-700, 700), z = rnd(-650, 600); ctx.fillStyle = i % 2 ? 'rgba(80,60,30,0.18)' : 'rgba(255,240,200,0.18)'; ctx.fillRect(x, z, 5, 5); }
    });
    const yardMat = surface(yard, 1); yardMat.transparent = true; yardMat.polygonOffset = true; yardMat.polygonOffsetFactor = -1; yardMat.polygonOffsetUnits = -1;
    group.add(sheet(1700, 1700, yardMat, 0, 0, 0, { ry: Math.PI }).rotateZ(Math.PI)); // (turned so that the painting's z is the world's)
    // The slide's chute over its stepped solids, side rails, ladder, roof gable
    const { x, z0, z1, y0, y1, w } = map.slide, len = Math.hypot(z1 - z0, y1 - y0), tilt = Math.atan2(y0 - y1, z0 - z1), my = (y0 + y1) / 2, mz = (z0 + z1) / 2;
    still.push(put(block(w, 8, len + 16), 0xe2473d, x, my + 4, mz, { rx: -tilt }));
    for (const s of [-1, 1]) still.push(put(block(8, 26, len + 16), 0xf0b92e, x + s * (w / 2), my + 14, mz, { rx: -tilt }), put(block(7, 230, 7), 0x3b78c9, x + s * 26, 104, 232, { rx: -0.22 }));
    for (let i = 0; i < 7; i++) still.push(put(block(52, 6, 8), 0xf0b92e, x, 24 + i * 27, 251 - i * 6));
    still.push(put(profile([[-78, 0], [78, 0], [0, 62]], 150), 0xd8413a, x, 336, 155), put(ball(12), 0xf0b92e, x, 402, 155));
    for (const s of [-1, 1]) still.push(put(block(6, 60, 110), 0x4ea45a, x + s * 48, 240, 155));
    // Merry-go-round roof in red and white, tyres, monkey-bar joints
    for (let i = 0; i < 12; i++) still.push(put(new THREE.ConeGeometry(164, 46, 1, 1, false, i / 12 * TAU, TAU / 12), i % 2 ? 0xf6efdf : 0xe2473d, 330, 226, -300));
    still.push(put(cyl(162, 162, 12, 24), 0xf0b92e, 330, 203, -300), put(ball(13), 0xf0b92e, 330, 256, -300), put(cyl(152, 152, 4, 24), 0xe2473d, 330, 21, -300));
    for (const [tx, tz] of map.tyres.at) still.push(put(new THREE.TorusGeometry(map.tyres.r, map.tyres.thick, 10, 26), 0x33363b, tx, 62, tz, { ry: map.tyres.heading }), put(new THREE.TorusGeometry(map.tyres.r + 9, map.tyres.thick - 5, 6, 26), 0x4a4e55, tx, 62, tz, { ry: map.tyres.heading }));
    for (const px of [-150, -40, 70]) for (const pz of [220, 330, 440]) still.push(put(ball(12, 8), 0xf0b92e, px, 262, pz));
    for (const s of [-1, 1]) still.push(put(cyl(4, 4, 26, 6), 0x8fa0ad, -560 + Math.sin(0.5) * s * 0 + Math.cos(0.5) * s * 104, 58, -430 - Math.sin(0.5) * s * 104));
    // The village: church, cottages, lime trees, a fence, flowers in the grass
    house(still, -1300, 1900, 4.6, 2.6, 0xf3ead4, 0xa94a38); house(still, 300, 2300, 5, 3.1, 0xe6c98f, 0x7a4a34); house(still, 1800, 1500, 4.6, 3.9, 0xbfd3dc, 0xa94a38); house(still, -2200, 200, 4.6, 1.5, 0xf7f2e4, 0x5b4a42); house(still, 2200, -900, 4.4, -1.4, 0xf3ead4, 0xa94a38);
    still.push(put(block(300, 900, 300), 0xf7f0de, -500, 450, 2500), put(new THREE.ConeGeometry(240, 560, 4), 0x5d7f74, -500, 1180, 2500, { ry: Math.PI / 4 }), put(block(560, 460, 420), 0xf7f0de, -160, 230, 2500), put(profile([[-230, 0], [230, 0], [0, 260]], 580), 0xa94a38, -130, 455, 2500, { ry: Math.PI / 2 }), put(block(14, 130, 14), 0xd9b858, -500, 1520, 2500), put(block(70, 14, 14), 0xd9b858, -500, 1540, 2500), put(cyl(60, 60, 8, 20), 0xffffff, -500, 720, 2346, { rx: Math.PI / 2 }));
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, r = i % 2 ? rnd(1250, 1500) : rnd(2400, 3000); tree(still, rnd, Math.cos(a) * r, Math.sin(a) * r, i % 2 ? rnd(2, 2.6) : rnd(3.4, 4.6), i % 3 ? 0x6f9a3e : 0xc2913a); }
    pickets(still, -1080, 980, 1080, 980, 0x9b6b40, 54); pickets(still, -1080, -980, -160, -980, 0x9b6b40, 54); pickets(still, 160, -980, 1080, -980, 0x9b6b40, 54); pickets(still, -1080, -980, -1080, 980, 0x9b6b40, 54); pickets(still, 1080, -980, 1080, 980, 0x9b6b40, 54);
    for (let i = 0; i < 120; i++) { const fx = rnd(-900, 900), fz = rnd(-850, 850); if (Math.hypot(fx + 430, fz) < 260 || Math.hypot(fx - 410, fz - 270) < 270 || Math.hypot(fx - 330, fz + 300) < 230 || Math.hypot(fx + 40, fz - 330) < 210) continue; still.push(put(cyl(1.2, 1.2, 18, 4), 0x5c8a3a, fx, 9, fz), put(ball(5, 6), [0xffffff, 0xf5c02f, 0xe05a4a][i % 3], fx, 19, fz, { sy: 0.5 })); }
}

// --- Moving pieces ---
function moverParts(m) {
    if (m.kind === 'swing') return [part(block(56, 8, 26), 0xd8413a, { y: -m.length }), ...[-24, 24].map(x => part(cyl(1.8, 1.8, m.length, 5), 0xb9c2c9, { x, y: -m.length / 2 }))];
    const out = [];
    for (let i = 0; i < m.n; i++) { // a horse on its pole
        const a = i / m.n * TAU, x = Math.sin(a) * m.r, z = Math.cos(a) * m.r, c = [0xf6efdf, 0xc98f5a, 0x8fa0ad, 0xe8c37a][i % 4], ry = a + Math.PI / 2;
        const at = (geo, color, dx, y, dz, t) => out.push(part(geo, color, { x: x + dx * Math.cos(ry) + dz * Math.sin(ry), y, z: z - dx * Math.sin(ry) + dz * Math.cos(ry), ry, order: 'YXZ', ...t }));
        at(cyl(2.5, 2.5, 180, 6), 0xf0b92e, 0, 110, 0); at(ball(15, 10), c, 0, m.y, 0, { sz: 1.7 }); at(block(9, 28, 12), c, 0, m.y + 20, 22, { rx: 0.5 }); at(block(9, 11, 22), c, 0, m.y + 33, 33); at(block(18, 5, 18), 0xd8413a, 0, m.y + 14, 0);
        for (const [lx, lz] of [[-7, 15], [7, 15], [-7, -15], [7, -15]]) at(block(5, 28, 5), c, lx, m.y - 22, lz, { rx: lz > 0 ? -0.5 : 0.5 });
    }
    return out;
}
const swingAt = (m, t) => m.swing * Math.sin(t / m.period * TAU + m.phase);
const roundAt = (m, t) => t / m.period * TAU;
export function placeMovers(map, t) {
    for (const m of map.movers ?? []) if (m.mesh) { if (m.kind === 'swing') m.mesh.rotation.x = -swingAt(m, t); else m.mesh.rotation.y = roundAt(m, t); }
}
export function moverHit(map, t, p, r) {
    for (const m of map.movers ?? []) {
        if (m.kind === 'swing') { // the seat; its thin ropes forgive
            const a = swingAt(m, t), dx = Math.abs(p.x - m.x) - 28, dy = p.y - (F + m.top - m.length * Math.cos(a)), dz = p.z - (m.z + m.length * Math.sin(a));
            if (Math.max(0, dx) ** 2 + dy ** 2 + Math.max(0, Math.abs(dz) - 12) ** 2 < (r + 5) ** 2) return true;
        } else for (let i = 0; i < m.n; i++) {
            const a = roundAt(m, t) + i / m.n * TAU, dx = p.x - m.x - Math.sin(a) * m.r, dy = p.y - F - m.y - 6, dz = p.z - m.z - Math.cos(a) * m.r;
            if (dx * dx + dy * dy + dz * dz < (r + 24) ** 2) return true;
        }
    }
    return false;
}

const BUILD = { room: bedroom, sandbox: sandpit, playground };
export const buildPlace = (id, map) => arena => {
    const group = new THREE.Group(), still = arena.solids.filter(s => !s.hidden).map(solidPart);
    group.name = `toybox:${id}`;
    BUILD[id](group, still, map);
    const mesh = new THREE.Mesh(groundShade(bake(still)), kitMaterial({ roughness: 0.72, metalness: 0 }));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh, contactShadows(arena.solids));
    for (const m of map.movers ?? []) {
        m.mesh = new THREE.Mesh(bake(moverParts(m)), kitMaterial({ roughness: 0.6, metalness: 0 }));
        m.mesh.position.set(m.x, F + (m.kind === 'swing' ? m.top : 0), m.z); m.mesh.castShadow = true;
        group.add(m.mesh);
    }
    return { group, blades: null };
};
