/**
 * The bedroom's floor plan: the minimap's terrain layer while a room is active (instead of the islands' relief).
 *
 *   FLOOR_PLAN          the plan's size and colours (greybox look: discretion): px canvas width, floor / wall / ring /
 *                       team colours, wallPx the wall line's width, flagPx a flag site's square
 *   bakeFloorPlan(arena)  → { image, x0, z0, step }: a canvas over the room's x extent, `image` pixel (i, j) being the world
 *                       point (x0 + i × step, z0 + j × step) — the layout of the islands bake (ui/terrainMap.js), so that
 *                       drawTerrainLayer lays it on the minimap by the same convention
 *
 * Painted from the primitives the collision engine runs on (the arena row's own `solids`): the shell, then every footprint
 * in ascending order of its top, so the highest surface at a point is the one seen from above — shaded by that height,
 * soft pieces (bedding, curtains) tinted warm, one with `plan: false` (a roof) left out — then the fan's ring, the two flag sites in the team colours, the walls.
 * Canvas only: nothing three.js is built here, and nothing at all at module load but constants.
 */
import { SOFT } from '../../sim/solids.js';

// The team colours are literal copies of protocol.js TEAMS[].css: a non-net module does not import src/net
export const FLOOR_PLAN = Object.freeze({
    px: 400, floor: '#2e2c2a', wall: '#6b6660', wallPx: 2, flagPx: 8,
    ring: 'rgba(255, 255, 255, 0.25)', team: Object.freeze(['#ff4d4d', '#4da6ff']),
});

/** The height of a primitive's top surface. */
function topOf(p) {
    if (p.k === 'box') return p.max[1];
    if (p.k === 'ybox') return p.c[1] + p.half[1];
    if (p.k === 'cyl') return p.y1;
    return p.c[1] + p.r; // sph
}

export function bakeFloorPlan(arena) {
    const { room, floor, ceiling, fan, flags } = arena;
    const step = (room.max[0] - room.min[0]) / FLOOR_PLAN.px, x0 = room.min[0], z0 = room.min[2];
    const w = FLOOR_PLAN.px, h = Math.round((room.max[2] - room.min[2]) / step);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    const px = x => (x - x0) / step, pz = z => (z - z0) / step; // world → image pixel

    ctx.fillStyle = FLOOR_PLAN.floor;
    ctx.fillRect(0, 0, w, h);
    arena.paint?.(ctx, px, pz, step); // a place whose ground is not made of solids: a stream

    // Footprints, the lowest top first: the highest surface at a point is painted last
    const order = arena.solids.filter(p => p.plan !== false).map((p, i) => ({ p, i, top: topOf(p) })).sort((a, b) => a.top - b.top || a.i - b.i);
    for (const { p, top } of order) {
        const l = 30 + 50 * (top - floor) / (ceiling - floor);
        ctx.fillStyle = p.m === SOFT ? `hsl(30, 35%, ${l}%)` : `hsl(0, 0%, ${l}%)`;
        ctx.beginPath();
        if (p.k === 'box') {
            ctx.rect(px(p.min[0]), pz(p.min[2]), (p.max[0] - p.min[0]) / step, (p.max[2] - p.min[2]) / step);
        } else if (p.k === 'ybox') {
            // the box's own +z points to (sin yaw, cos yaw) in (x, z), its own +x to (cos yaw, -sin yaw)
            const cos = Math.cos(p.yaw), sin = Math.sin(p.yaw), [hx, , hz] = p.half;
            [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => {
                const x = p.c[0] + a * hx * cos + b * hz * sin, z = p.c[2] - a * hx * sin + b * hz * cos;
                if (k === 0) ctx.moveTo(px(x), pz(z)); else ctx.lineTo(px(x), pz(z));
            });
            ctx.closePath();
        } else if (p.k === 'cyl') {
            ctx.arc(px(p.cx), pz(p.cz), p.r / step, 0, Math.PI * 2);
        } else {
            ctx.arc(px(p.c[0]), pz(p.c[2]), p.r / step, 0, Math.PI * 2);
        }
        ctx.fill();
    }

    if (fan) { // the blades' sweep: a ring one pixel wide
        ctx.strokeStyle = FLOOR_PLAN.ring; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(px(fan.c[0]), pz(fan.c[2]), fan.tip / step, 0, Math.PI * 2); ctx.stroke();
    }

    flags.forEach((f, team) => { // the two flag sites, in the team colours
        ctx.fillStyle = FLOOR_PLAN.team[team];
        ctx.fillRect(Math.round(px(f.x) - FLOOR_PLAN.flagPx / 2), Math.round(pz(f.z) - FLOOR_PLAN.flagPx / 2), FLOOR_PLAN.flagPx, FLOOR_PLAN.flagPx);
    });

    const t = FLOOR_PLAN.wallPx; // the walls, the outermost pixels all round
    ctx.fillStyle = FLOOR_PLAN.wall;
    ctx.fillRect(0, 0, w, t); ctx.fillRect(0, h - t, w, t); ctx.fillRect(0, 0, t, h); ctx.fillRect(w - t, 0, t, h);

    return { image: canvas, x0, z0, step };
}
