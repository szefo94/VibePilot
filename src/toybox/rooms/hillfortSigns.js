/**
 * The signs of the chestnut fort: one small picture for each thing a tower can do, always the same one on the price tags, on the circles of the
 * towers, on the card and on the notice board (hillfortBoard.js). The numbers come from sheet() there, so from sim/siege.js.
 *
 *   SIGNS           { range, damage, … }: (ctx) draws it in a square of 100 by 100 round the middle, in ctx.fillStyle
 *   drawSign(c, sign, x, y, size, color)
 *   chipsOf(rows, level)     → [[sign, text], …] the three things worth knowing at a glance; rows: sheet(kind)
 *   tagMap(o)                → the picture of a price tag: { icon, tint, price, chips, coin }
 *   stripMap(chips, tint)    → the same signs in a row, for the foot of a tower that stands
 *   reachMap(text, tint)     → the sign on the dashed circle itself: how far
 *
 * Nothing three.js is built when this module loads.
 */
import { canvasTexture } from '../../world/roomKit.js';

const TAU = Math.PI * 2, FONT = 'system-ui, sans-serif', INK = '#3a2412', PAPER = '#fbf3df';
const line = (c, w, ...pts) => { c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); }, blob = (c, ...pts) => { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); };
export const SIGNS = Object.freeze({
    /** A circle of dashes with an arrow from its middle to its edge. */
    range(c) { c.lineWidth = 8; c.setLineDash([19, 12]); c.beginPath(); c.arc(0, 0, 40, 0, TAU); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.fill(); line(c, 9, [0, 0], [25, 0]); blob(c, [40, 0], [20, -14], [20, 14]); },
    /** A sword. */
    damage(c) { c.rotate(Math.PI / 4); blob(c, [-9, 14], [-9, -36], [0, -50], [9, -36], [9, 14]); line(c, 10, [-23, 17], [23, 17]); line(c, 11, [0, 20], [0, 40]); },
    /** Two swords: how much in a second. */
    rate(c) { for (const s of [-1, 1]) { c.save(); c.rotate(s * Math.PI / 4); blob(c, [-6, 18], [-6, -38], [0, -50], [6, -38], [6, 18]); line(c, 8, [-18, 20], [18, 20]); line(c, 9, [0, 22], [0, 42]); c.restore(); } },
    /** A clock: time between two shots. */
    time(c) { c.lineWidth = 10; c.beginPath(); c.arc(0, 4, 36, 0, TAU); c.stroke(); line(c, 9, [0, 4], [0, -18]); line(c, 9, [0, 4], [16, 12]); line(c, 10, [-10, -44], [10, -44]); },
    /** A burst that flies apart: everybody round the place. */
    area(c) { c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 15 : 31; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } c.fill(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; c.beginPath(); c.arc(Math.sin(a) * 42, -Math.cos(a) * 42, 6, 0, TAU); c.fill(); } },
    /** A drop of poison. */
    venom(c) { c.beginPath(); c.moveTo(0, -46); c.bezierCurveTo(12, -18, 32, -4, 32, 15); c.arc(0, 15, 32, 0, Math.PI); c.bezierCurveTo(-32, -4, -12, -18, 0, -46); c.fill(); c.strokeStyle = PAPER; c.lineWidth = 8; c.beginPath(); c.arc(0, 14, 18, 0.3, 1.7); c.stroke(); },
    /** An hourglass: how long it goes on. */
    lasts(c) { blob(c, [-28, -38], [28, -38], [4, 0], [28, 38], [-28, 38], [-4, 0]); line(c, 10, [-34, -42], [34, -42]); line(c, 10, [-34, 42], [34, 42]); },
    /** Three heads: how many at a time. */
    many(c) { for (const [x, y] of [[-26, 10], [26, 10], [0, -14]]) { c.beginPath(); c.arc(x, y - 12, 12, 0, TAU); c.fill(); c.beginPath(); c.ellipse(x, y + 20, 16, 20, 0, Math.PI, 0); c.fill(); } },
    /** A snail. */
    slow(c) { c.lineWidth = 9; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 11, r = 30 - i * 0.68; c.lineTo(-6 + Math.cos(a + 1.5) * r, -6 + Math.sin(a + 1.5) * r); } c.stroke(); line(c, 12, [-44, 32], [34, 32], [40, 8]); line(c, 5, [40, 10], [34, -8]); line(c, 5, [41, 10], [48, -6]); },
    /** A shield with a crack. */
    armour(c) { c.beginPath(); c.moveTo(-34, -38); c.lineTo(34, -38); c.lineTo(34, 2); c.quadraticCurveTo(30, 32, 0, 46); c.quadraticCurveTo(-30, 32, -34, 2); c.fill(); c.strokeStyle = PAPER; line(c, 8, [8, -40], [-8, -16], [10, 0], [-6, 20], [4, 46]); },
    /** Two arrows upwards: others get better. */
    boost(c) { for (const y of [-38, -2]) blob(c, [0, y], [36, y + 34], [18, y + 34], [0, y + 18], [-18, y + 34], [-36, y + 34]); },
    acorn(c) { c.beginPath(); c.ellipse(0, 12, 23, 31, 0, 0, TAU); c.fill(); c.save(); c.globalAlpha *= 0.75; c.beginPath(); c.ellipse(0, -14, 31, 18, 0, 0, TAU); c.fill(); c.restore(); line(c, 8, [0, -28], [5, -46]); },
});
export function drawSign(c, sign, x, y, size, color) { c.save(); c.translate(x, y); c.scale(size / 100, size / 100); c.fillStyle = c.strokeStyle = color; c.lineCap = c.lineJoin = 'round'; SIGNS[sign]?.(c); c.restore(); }

/** What is worth a place on a tag, in this order; the rest is on the card and on the board. */
const FIRST = ['range', 'damage', 'venom', 'slow', 'boost', 'area', 'lasts', 'armour', 'acorn', 'time'];
export function chipsOf(rows, level) { const own = {}; for (const [, v, sign] of rows.slice(1)) own[sign] = Array.isArray(v) ? v[level - 1] : v; return FIRST.filter(s => s in own).slice(0, 3).map(s => [s, own[s].replace(' ', '')]); }

const round = (c, m, tint) => { c.fillStyle = PAPER; c.beginPath(); c.arc(m, m, m - 2, 0, TAU); c.fill(); c.lineWidth = m * 0.075; c.strokeStyle = tint; c.beginPath(); c.arc(m, m, m * 0.945, 0, TAU); c.stroke(); };
function row(c, chips, x, y, wide, size, tint, high = size * 0.86) { c.textAlign = 'center'; chips.forEach(([sign, text], i) => { const at = x + (i - (chips.length - 1) / 2) * wide; drawSign(c, sign, at, y, size, tint); c.fillStyle = INK; c.font = `800 ${Math.round(high)}px ${FONT}`; c.fillText(text, at, y + size * 0.5 + high * 0.96, wide - 10); }); }
/** What it is and its price above, what it can do below. */
export const tagMap = ({ icon, tint, price, chips, coin }) => canvasTexture(384, 384, (c, w) => {
    const m = w / 2; round(c, m, tint); c.save(); c.translate(32, 36); c.scale(0.66, 0.66); c.fillStyle = c.strokeStyle = tint; c.lineCap = 'round'; icon(c, 128); c.restore();
    c.fillStyle = INK; c.textAlign = 'center'; c.font = '800 74px Georgia, serif'; c.fillText(price, 274, 128); c.save(); c.translate(124, -36); c.scale(0.8, 0.8); coin(c, 128); c.restore();
    c.fillStyle = tint; c.globalAlpha = 0.16; c.fillRect(38, 160, w - 76, 4); c.globalAlpha = 1; row(c, chips, m, 204, 98, 62, tint, 46);
});
export const stripMap = (chips, tint) => canvasTexture(384, 148, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = PAPER; c.strokeStyle = tint; c.lineWidth = 9; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 46); c.fill(); c.stroke(); row(c, chips, w / 2, 46, 114, 54, tint); });
export const reachMap = (text, tint) => canvasTexture(256, 256, (c, w) => { const m = w / 2; round(c, m, tint); drawSign(c, 'range', m, 92, 100, tint); c.fillStyle = INK; c.textAlign = 'center'; c.font = `800 ${72}px ${FONT}`; c.fillText(text, m, 206); });
