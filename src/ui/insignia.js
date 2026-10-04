/**
 * Rank insignia (D-04), drawn procedurally on a 2D canvas — gold on a dark badge:
 *   ranks 1–10   chevrons (1..3) with 0..3 bars under them (the enlisted ranks)
 *   ranks 11–16  1..6 sleeve bars (the junior and senior officers)
 *   ranks 17–20  1..4 stars (air officers)
 * Canvas only: no three.js, nothing built at module load, no src/mp or src/net import.
 *   drawInsignia(ctx, rank, x, y, size)   into an existing context, in the size × size box at (x, y)
 *   insigniaCanvas(rank, size)            a fresh <canvas> holding it (for HTML)
 */
const GOLD = '#ffcc33', GOLD_DARK = '#a8862a', BADGE = '#0c1a12', RIM = '#3d6b4f';

const clampRank = r => (Number.isFinite(r) ? Math.min(20, Math.max(1, Math.floor(r))) : 1);

/** Insignia layout for a rank: { chevrons, bars, stars }. */
export function insigniaParts(rank) {
    const r = clampRank(rank);
    if (r <= 9) return { chevrons: 1 + Math.floor((r - 1) / 3), bars: (r - 1) % 3, stars: 0 };
    if (r === 10) return { chevrons: 3, bars: 3, stars: 0 };
    if (r <= 16) return { chevrons: 0, bars: r - 10, stars: 0 };
    return { chevrons: 0, bars: 0, stars: r - 16 };
}

function star(ctx, cx, cy, outer) {
    const inner = outer * 0.42;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? inner : outer;
        ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
}

/** Draw the insignia of `rank` into the size × size box whose top-left corner is (x, y). */
export function drawInsignia(ctx, rank, x, y, size) {
    const { chevrons, bars, stars } = insigniaParts(rank);
    const s = size, cx = x + s / 2;
    ctx.save();
    // the badge
    ctx.fillStyle = BADGE; ctx.strokeStyle = RIM; ctx.lineWidth = Math.max(1, s * 0.04);
    ctx.beginPath();
    ctx.arc(cx, y + s / 2, s * 0.47, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.strokeStyle = GOLD; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.shadowColor = GOLD_DARK; ctx.shadowBlur = s * 0.04;
    const w = s * 0.5;               // insignia width
    if (chevrons) {
        const gap = s * 0.11, lw = s * 0.065, h = s * 0.13;
        const barGap = s * 0.075, barH = s * 0.045;
        const total = (chevrons - 1) * gap + h + (bars ? s * 0.06 + bars * barGap : 0);
        let top = y + (s - total) / 2;
        ctx.lineWidth = lw;
        for (let i = 0; i < chevrons; i++, top += gap) {
            ctx.beginPath();
            ctx.moveTo(cx - w / 2, top + h);
            ctx.lineTo(cx, top);
            ctx.lineTo(cx + w / 2, top + h);
            ctx.stroke();
        }
        top += h - gap + s * 0.06;
        for (let i = 0; i < bars; i++, top += barGap) ctx.fillRect(cx - w * 0.4, top, w * 0.8, barH);
    } else if (bars) {
        const barH = s * 0.05, gap = bars > 4 ? s * 0.075 : s * 0.1;
        let top = y + (s - ((bars - 1) * gap + barH)) / 2;
        for (let i = 0; i < bars; i++, top += gap) ctx.fillRect(cx - w / 2, top, w, barH);
    } else {
        const r = stars > 2 ? s * 0.1 : s * 0.13;
        const pos = stars === 1 ? [[0, 0]] : stars === 2 ? [[-1, 0], [1, 0]] : stars === 3 ? [[-1, 0.55], [0, -0.55], [1, 0.55]] : [[-1, -0.55], [1, -0.55], [-1, 0.55], [1, 0.55]];
        const step = r * 1.9;
        for (const [dx, dy] of pos) star(ctx, cx + dx * step, y + s / 2 + dy * step * 1.05, r);
    }
    ctx.restore();
}

/** A fresh <canvas> (CSS size `size` px, crisp on high-DPI screens) holding the insignia of `rank`. */
export function insigniaCanvas(rank, size) {
    const canvas = document.createElement('canvas');
    const dpr = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
    canvas.width = Math.round(size * dpr); canvas.height = Math.round(size * dpr);
    canvas.style.width = `${size}px`; canvas.style.height = `${size}px`;
    canvas.className = 'insignia';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `Rank ${clampRank(rank)} insignia`);
    const ctx = canvas.getContext('2d');
    if (ctx) { ctx.scale(dpr, dpr); drawInsignia(ctx, rank, 0, 0, size); }
    return canvas;
}
