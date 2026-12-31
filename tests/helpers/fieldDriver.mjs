/**
 * A scripted farmhand for Grandpa's field (src/toybox/rooms/field.js), run inside the page: it holds the keys a player has and
 * steps the real simulation. Not a clever one: it drives its lanes, honks at boars, eases off when the rope turns red.
 *
 *   await page.evaluate(workField, { limit, only, until })   → { done, points, stars, times, crashes, log }
 *     limit  seconds to give up after · only  stop when this stage (0, 1, …) is over · until  a phase of the Turnip to stop at
 */
export async function workField({ limit = 600, only = 99, until = 99, debug = false } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig }, W, map] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/farm.js', 'combat/weapons.js', 'toybox/rooms/fieldMap.js'].map(m => import(`/src/${m}`)));
    const { wheelKeys } = await import('/tests/helpers/wheels.js'), { vehicle } = await import('/src/player/vehicle.js');
    const log = [], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (x, z) => Math.hypot(x - rig.t.x, z - rig.t.z); let now = 0, back = 0, stuck = 0, wasX = 0, wasZ = 0, side = 1;
    const off = () => { keys.throttleUp = keys.throttleDown = keys.yawLeft = keys.yawRight = false; };
    function go(x, z, near = 14, heads = false) {
        const d = far(x, z), t = rig.t; off(); if (now % 30 === 0) { stuck = Math.hypot(t.x - wasX, t.z - wasZ) < 6 && d > near ? stuck + 1 : 0; wasX = t.x; wasZ = t.z; if (stuck > 2) { back = 50; stuck = 0; side = -side; } }
        if (back > 0) { back--; wheelKeys(keys, t, vehicle().gear, { back: 1, turn: side }); return d; } if (d < near) return d;
        const a = wrap(Math.atan2(x - t.x, z - t.z) - t.heading); wheelKeys(keys, t, vehicle().gear, { on: true, off: a, d, near: Math.min(near, 12), heads }); return d;
    }
    /** Up and down a plot, one tool's width apart. */
    const lanes = (o, wide, from) => { const x0 = o.x0, x1 = o.x0 + o.nx * map.CELL, z0 = o.z0 + 10, z1 = o.z0 + o.nz * map.CELL - 10, n = Math.ceil((x1 - x0) / wide), out = []; for (let k = 0; k < n; k++) { const q = (k + 0.5) / n, x = from > 0 ? x0 + (x1 - x0) * q : x1 - (x1 - x0) * q; out.push(...(k % 2 ? [[x, z1], [x, z0]] : [[x, z0], [x, z1]])); } return out; };
    const tool = on => { if (rig.tool !== on && now % 20 === 0) W.tryFireMissile(); }; let way = null, pours = false, i = 0, task = -1, phase = -1;
    const follow = () => { if (go(...way[i % way.length], 30) < 30) i++; };
    const plans = {
        plough() { way ??= lanes(map.STRIP, 62, -1); tool(true); follow(); },
        harvest() {
            const s = T.stage(); way ??= lanes(map.WHEAT, 84, 1); keys.fire = s.boars.some(b => b.mode === 'snort') && now % 30 < 3;
            if (s.full() || (s.enough() && s.tank() > 0)) pours = true; else if (s.tank() < 1) pours = false; if (pours) { if (go(map.WAGON.x - 60, map.WAGON.z + 62, 34) < 34) tool(true); return; } tool(false); follow();
        },
        mud() {
            const s = T.stage(), on = s.on(); if (!on) { const o = s.left()[0]; if (o) go(o.x, o.z, 74); return; }
            const a = Math.atan2(rig.t.x - on.x, rig.t.z - on.z); go(on.x + Math.sin(a) * 400, on.z + Math.cos(a) * 400); if (s.tow.holds && s.tow.strain > 0.2) off();
        },
        boss() {
            const b = T.boss(); if (!b) return; const n = b.now, [X, Z] = map.TURNIP, a = Math.atan2(rig.t.x - X, rig.t.z - Z), round = r => go(X + Math.sin(a + 0.55) * r, Z + Math.cos(a + 0.55) * r, 1, true); if (b.fight.index !== phase) { phase = b.fight.index; log.push(`${(now / 60).toFixed(0)}s phase ${phase}`); }
            if (phase === 0) { // round her twice, then whatever is left standing
                const g = T.run.room.field.weeds.grid; if (g.share < 0.62) round(g.share < 0.42 ? 192 : 122); else { let inner = 0, outer = 0; for (let i = 0; i < g.nx * g.nz; i++) { if (!g.open(i)) continue; const x = g.x(i) - X, z = g.z(i) - Z, on = wrap(Math.atan2(x, z) - a); if (on > 0.3 && on < 2.4) { if (Math.hypot(x, z) < 157) inner++; else outer++; } } round(inner > outer ? 122 : 192); } return;
            }
            if (phase === 1) { tool(true); round(145); return; }
            if (phase === 2) { if (!n.hitched) { go(X, Z, 115); return; } go(X + Math.sin(a) * 800, Z + Math.cos(a) * 800); if (n.tow.holds && n.tow.strain > 0.2) off(); keys.fire = n.stalled && now % 60 < 3; return; }
            if (n.mode === 'held') { if (go(map.CART.x - 30, map.CART.z, 70) < 100) { const h = rig.spot(56, new THREE.Vector3()); if (Math.hypot(h.x - map.CART.x, h.z - map.CART.z) < 85) tool(true); } return; }
            if (n.mode !== 'run') { off(); return; } tool(true); go(n.at.x, n.at.z, 4); keys.fire = far(n.at.x, n.at.z) < 170 && !n.deaf && now % 45 < 3;
        },
    };
    for (const end = limit * 60; now < end && !T.run.done && T.run.task <= only && !(T.boss()?.fight.index >= until); now++) {
        if (T.run.task !== task) { task = T.run.task; way = null; i = 0; log.push(`${(now / 60).toFixed(0)}s ${T.list[task].kind}`); }
        keys.fire = false; plans[T.list[task].kind]();
        if (debug && now % 300 === 0) log.push([now / 60, rig.id, Math.round(rig.t.x), Math.round(rig.t.z), rig.tool, T.stage().count?.() ?? '', T.stage().note?.() ?? '']);
        simulate(1); if (now % 600 === 0) await new Promise(r => setTimeout(r));
    }
    off(); keys.fire = false; const r = T.result();
    return { done: T.run.done, points: r.points, stars: r.stars, times: T.run.times.map(s => Math.round(s)), crashes: T.run.crashes, log };
}
