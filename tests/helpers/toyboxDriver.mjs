/**
 * A scripted driver for the Toybox places with a tank (src/player/vehicles/tank.js), run inside the page like toyboxPilot.mjs:
 * it holds the keys a player has, turns the turret as the mouse would, and steps the real simulation.
 *
 *   await page.evaluate(driveMission, { limit, skill, only })   → { done, points, stars, times, crashes, toys, boss, log }
 *     limit  seconds of mission time to give up after · skill  1 steady … 0 clumsy · only  stop when this stage (0, 1, …) is over
 *     more   the address of a module with plans for a place's own stages: its default(what the plans below use) → { kind: plan }
 *     build  false: without the turrets of the restaurant or the sandbox. It gives up the wheel when the place changes the tank for something else
 */
export async function driveMission({ limit = 600, skill = 0.7, only = 99, debug = false, build = true, more = null } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { state }, { keys }, { solidWorld }, W, { shapeHits }, { bounce }, { tank }, { vehicle }] = await Promise.all(
        ['toybox/index.js', 'game/simulation.js', 'state.js', 'input.js', 'world/solidWorld.js', 'combat/weapons.js', 'combat/hitShapes.js', 'player/vehicles/tankDrive.js', 'player/vehicles/tank.js', 'player/vehicle.js'].map(m => import(`/src/${m}`)));
    const t = tank.drive, F = T.map.arena.floor, V = THREE.Vector3, hit = {}, log = [], S = () => solidWorld().solids, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

    // --- The way there: a field of distances from the goal over a grid of what is free ---
    const CELL = 20, EDGE = Math.max(690, T.map.arena.room.max[0] - 10, T.map.arena.room.max[2] - 10), N = Math.floor(2 * EDGE / CELL) + 1, at = i => -EDGE + i * CELL, cell = v => Math.max(0, Math.min(N - 1, Math.round((v + EDGE) / CELL)));
    let free = null, field = null, goal = null, looked = -999, now = 0;
    function look() { free = new Uint8Array(N * N); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const y = S().floorAt(at(i), at(j), F + 13); free[i * N + j] = S().hit(at(i), y + 30, at(j), 17, 0, hit) === 0 ? 1 : 0; } looked = now; }
    function flood(x, z) {
        field = new Int32Array(N * N).fill(1e6); let q = [cell(x) * N + cell(z)]; field[q[0]] = 0;
        for (let d = 1; q.length; d++) { const next = []; for (const c of q) { const i = c / N | 0, j = c % N; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, k = u * N + v; if (u < 0 || v < 0 || u >= N || v >= N || !free[k] || field[k] <= d) continue; field[k] = d; next.push(k); } } q = next; }
    }
    const clear = (x0, z0, x1, z1, r = 16) => S().segment(x0, F + 31, z0, x1, F + 31, z1, r, 0, hit) === 0;
    let stuck = 0, back = 0, wasX = 0, wasZ = 0;
    /** Towards (x, z), round what is in the way → how far it still is. */
    function go(x, z, near = 14) {
        const d = Math.hypot(x - t.x, z - t.z); keys.throttleUp = keys.throttleDown = keys.yawLeft = keys.yawRight = false;
        if (now % 30 === 0) { stuck = Math.hypot(t.x - wasX, t.z - wasZ) < 6 && d > near ? stuck + 1 : 0; wasX = t.x; wasZ = t.z; if (stuck > 2) { back = 40; stuck = 0; looked = -999; } }
        if (back > 0) { back--; keys.throttleDown = true; keys[now % 160 < 80 ? 'yawLeft' : 'yawRight'] = true; return d; }
        if (d < near) return d;
        let tx = x, tz = z;
        if (!clear(t.x, t.z, x, z, 15)) {
            if (now - looked > 240) { look(); goal = null; }
            if (!goal || Math.hypot(goal[0] - x, goal[1] - z) > 30) { flood(x, z); goal = [x, z]; }
            let i = cell(t.x), j = cell(t.z), last = null;
            for (let k = 0; k < 9; k++) { let best = null, low = k ? field[i * N + j] : 1e6 - 1; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= N || v >= N || (a && b && (!free[(i + a) * N + j] || !free[i * N + v]))) continue; if (field[u * N + v] < low) { low = field[u * N + v]; best = [u, v]; } } if (!best) break; [i, j] = best; if (k < 2 || clear(t.x, t.z, at(i), at(j), 14)) last = [at(i), at(j)]; else break; }
            if (last) [tx, tz] = last;
        }
        const off = wrap(Math.atan2(tx - t.x, tz - t.z) - t.heading);
        if (off > 0.06) keys.yawLeft = true; else if (off < -0.06) keys.yawRight = true;
        if (Math.abs(off) < 0.9) keys.throttleUp = true;
        return d;
    }
    // --- The gun: does a shell along this line hit `u`, straight or off one wall? ---
    function wouldHit(yaw, u, up) {
        const p = new V(t.x + Math.sin(yaw) * 34, F + 22 + (t.y - F), t.z + Math.cos(yaw) * 34), d = new V(Math.sin(yaw), 0, Math.cos(yaw)), q = new V(), n = new V(), dist = Math.hypot(u.group.position.x - p.x, u.group.position.z - p.z), rise = Math.max(-0.14, Math.min(0.8, (u.group.position.y + up - p.y) / Math.max(30, dist))); let bounced = 0;
        for (let i = 0; i < 90; i++) { q.copy(p).addScaledVector(d, 9); if (!bounced) q.y += rise * 9; if (S().segment(p.x, p.y, p.z, q.x, q.y, q.z, 1.6, 0, hit) !== 0) { if (bounced || Math.abs(hit.ny) > 0.7) return 0; bounced = 1; p.lerp(q, hit.t).addScaledVector(n.set(hit.nx, hit.ny, hit.nz), 0.5); bounce(d, n, d); } else p.copy(q); if (shapeHits(u.group, p, 3)) return 1 + bounced; }
        return 0;
    }
    let tremble = 0;
    const point = (x, z, far = Math.hypot(x - t.x, z - t.z)) => { if (now % 40 === 0) tremble = (rnd() - 0.5) * 0.14 * (1 - skill); tank.aimAt(Math.atan2(x - t.x, z - t.z) + tremble, far); return Math.abs(wrap(tank.turret - Math.atan2(x - t.x, z - t.z))) < 0.09; };
    const mortar = (x, z) => { if (point(x, z) && state.missileAmmo > 0 && now % 24 === 0 && Math.abs(tank.reach - Math.hypot(x - t.x, z - t.z)) < 20) W.tryFireMissile(); };
    /** Fight `u`: near enough, in sight, moving about; the mortar where a shell does nothing. */
    let side = 1;
    function fight(u, { lob = false, range = 230, behind = null } = {}) {
        const g = u.group.position, d = Math.hypot(g.x - t.x, g.z - t.z), open = clear(t.x, t.z, g.x, g.z, 2) || d < 60, want = lob && d > 85 && d < 440;
        if (now % 260 === 0) side = rnd() < 0.5 ? -1 : 1;
        const a = Math.atan2(t.x - g.x, t.z - g.z) + side * 0.5; let x = g.x + Math.sin(behind ?? a) * range, z = g.z + Math.cos(behind ?? a) * range;
        if (free && !free[cell(x) * N + cell(z)]) { side = -side; x = g.x; z = g.z; }
        if (!open || behind !== null || d > range * 1.5 || now % 200 < 90) go(open || behind !== null ? x : g.x, open || behind !== null ? z : g.z, 20); else go(t.x, t.z);
        if (want && state.missileAmmo > 0) mortar(g.x, g.z);
        else if (point(g.x, g.z, Math.max(90, d)) && (!lob || behind !== null)) keys.fire = wouldHit(tank.turret, u, u.aimUp ?? 14) > 0; else if (lob) keys.fire = wouldHit(tank.turret, u, u.aimUp ?? 14) > 0;
    }
    const nearest = list => list.reduce((a, b) => (a && Math.hypot(a.group.position.x - t.x, a.group.position.z - t.z) <= Math.hypot(b.group.position.x - t.x, b.group.position.z - t.z) ? a : b), null);
    // --- What each stage wants ---
    let phase = 0;
    const plans = {
        dominoes() { // a place to shoot from for each of the three
            const u = T.units()[0]; if (!u) { go(0, -170, 30); return; } const y = u.group.position.x < -300 ? [-560, -250, -600, -66] : u.group.position.x > 300 ? [480, -260, 480 + Math.sin(1.06) * 100, -260 + Math.cos(1.06) * 100] : [0, -185, 0, 66];
            if (go(y[0], y[1], 9) > 12) return; if (y[0] === 0) mortar(y[2], y[3]); else if (point(y[2], y[3])) keys.fire = true;
        },
        pins() { const u = nearest(T.units()); if (!u) return; const g = u.group.position, d = go(g.x, g.z, 5); point(g.x, g.z); keys.fire = d < 260 && Math.abs(wrap(tank.turret - Math.atan2(g.x - t.x, g.z - t.z))) < 0.05; if (d < 170 && Math.abs(wrap(t.heading - Math.atan2(g.x - t.x, g.z - t.z))) < 0.1) W.tryDeployFlares(); },
        jumps() {
            const g = T.goal(); if (!g) return; const r = [[-270, -190, -Math.PI / 2, 104], [250, -330, Math.PI / 2, 96], [440, -150, -Math.PI / 2, 96]].reduce((a, b) => (Math.hypot(a[0] - g.x, a[1] - g.z) < Math.hypot(b[0] - g.x, b[1] - g.z) ? a : b)), s = Math.sin(r[2]), u = (t.x - r[0]) * s, v = t.z - r[1];
            if (u < -20 && u > -100 && Math.abs(v) < 12) phase = 1; else if ((u > 16 && t.y < F + 2) || u < -110) phase = 0;
            if (!phase) { go(r[0] - s * 75, r[1], 10); return; } go(r[0] + s * 130, r[1], 1); const off = wrap(r[2] - t.heading); keys.yawLeft = off > 0.03; keys.yawRight = off < -0.03; keys.throttleUp = u > 5 || Math.abs(off) < 0.06; keys.throttleDown = false; if (u > r[3] - 22 && u < r[3] && Math.abs(off) < 0.2) W.tryDeployFlares();
        },
        town() { const list = T.units(), box = list.find(u => u.kind === 'box'); const u = box ?? nearest(list); if (!u) return; const brick = u.kind === 'brick'; fight(u, { lob: brick || u.kind === 'howitzer' || !!box, range: box ? 130 : 190 }); if (box && !keys.fire) keys.fire = now % 50 < 25 && Math.hypot(t.x, t.z - 210) < 200; },
        flags() { const g = T.goal(), u = nearest(T.units()); if (!g) return; const d = Math.hypot(g.x - t.x, g.z - t.z), foe = u && Math.hypot(u.group.position.x - t.x, u.group.position.z - t.z) < 330 ? u : null; if (foe && Math.hypot(foe.group.position.x - g.x, foe.group.position.z - g.z) < 90) { fight(foe, { lob: foe.kind !== 'scout', range: 140 }); return; } go(g.x, g.z, 34); if (foe) { const p = foe.group.position; if (foe.kind !== 'scout' && d < 60) mortar(p.x, p.z); else point(p.x, p.z); keys.fire = wouldHit(tank.turret, foe, 14) > 0; } },
        // The brick restaurant
        cubes() { const list = T.units(), u = nearest(list.filter(o => o.mode === 'rage')) ?? nearest(list.filter(o => o.mode === 'run')) ?? nearest(list); if (!u) return; if (u.mode === 'rage' && Math.hypot(u.group.position.x - t.x, u.group.position.z - t.z) < 110) { const a = Math.atan2(t.x - u.group.position.x, t.z - u.group.position.z) + 0.5; go(Math.max(-560, Math.min(420, t.x + Math.sin(a) * 120)), Math.max(-560, Math.min(380, t.z + Math.cos(a) * 120)), 5); point(u.group.position.x, u.group.position.z); keys.fire = true; } else fight(u, { range: 190 }); },
        ants() {
            const shop = T.stage().shop, sugar = T.run.room.cafe.sugar, u = nearest(T.units().filter(o => o.gnaws)) ?? nearest(T.units()), spot = shop.spots.find(o => !o.kind), kind = ['gun', 'freeze', 'bomb', 'gun'][shop.kinds];
            if (build && spot && sugar >= { gun: 30, freeze: 25, bomb: 45 }[kind] && (!u || Math.hypot(u.group.position.x - t.x, u.group.position.z - t.z) > 160)) { const p = spot.tags.find(o => o.kind === kind).mesh.position; go(p.x, p.z, 6); if (u) { point(u.group.position.x, u.group.position.z); keys.fire = wouldHit(tank.turret, u, 13) > 0; } return; }
            if (u) fight(u, { range: 130, lob: u.kind === 'soldier' }); else go(0, -200, 40);
        },
        // The farm sandbox
        convoy() { const list = T.units(), u = nearest(list.filter(o => o.name !== 'Armoured truck')) ?? nearest(list); if (u) fight(u, { lob: u.name === 'Armoured truck', range: 150 }); },
        siege() {
            const { shop } = T.stage(), shells = T.run.room.sandbox.shells, all = T.units(), pole = T.map.siege.pole, away = u => Math.hypot(u.group.position.x - pole.x, u.group.position.z - pole.z), u = all.reduce((a, b) => (a && away(a) <= away(b) ? a : b), null), i = [0, 2, 4, 3, 1].find(k => !shop.spots[k].kind), kind = ['gun', 'gun', 'bomb', 'freeze', 'gun'][shop.kinds];
            if (build && i !== undefined && shells >= { gun: 30, freeze: 25, bomb: 45 }[kind] && (!u || away(u) > 200)) { const p = shop.spots[i].tags.find(o => o.kind === kind).mesh.position; go(p.x, p.z, 6); if (u) { point(u.group.position.x, u.group.position.z); keys.fire = wouldHit(tank.turret, u, u.aimUp) > 0; } return; }
            if (u) fight(u, { range: 120, lob: u.kind === 'grenadier' }); else go(0, 100, 40);
        },
        boss() {
            if (!T.boss()) return; // still on his way in (toybox/waiting.js)
            if (T.boss().knees) { // the Barista, as long as he walks
                const b = T.boss(), c = b.unit.group.position, u = nearest([b.knees, b.glass][b.fight.index]?.filter(o => o.alive).map(o => o.unit) ?? []); if (!u) return; const q = u.group.position, far = b.fight.index ? 250 : 190; if (now % 300 === 0) side = -side;
                go(Math.max(-250, Math.min(300, c.x + side * 130)), Math.max(-480, c.z - far), 20); if (point(q.x, q.z)) keys.fire = true; if (b.charge() < 0.9 && b.fight.index && Math.abs(t.x - c.x) < 150 && c.z - t.z < 230) W.tryDeployFlares(); return;
            }
            const b = T.boss(), g = b.unit.group.position, i = b.fight.index;
            if (b.pack) { // the Crusher
                const c = b.body.group.position, yaw = b.body.group.rotation.y, d = Math.hypot(c.x - t.x, c.z - t.z);
                if (i === 0) {
                    if (b.mode() === 'dazed') { go(c.x - Math.sin(yaw) * 120, c.z - Math.cos(yaw) * 120, 16); const p = b.pack.unit.group.getWorldPosition(new V()); point(p.x, p.z); keys.fire = Math.cos(Math.atan2(t.x - c.x, t.z - c.z) - yaw) < -0.3; } else if (b.mode() === 'charge' || b.mode() === 'aim') { const q = Math.sign((t.x - c.x) * Math.cos(yaw) - (t.z - c.z) * Math.sin(yaw)) || 1; if (b.mode() === 'charge' || skill > 0.6) go(t.x + Math.cos(yaw) * q * 90, t.z - Math.sin(yaw) * q * 90, 2); if (d < 200 && b.mode() === 'charge') W.tryDeployFlares(); } else { const spot = [[-300, -100], [250, -100], [-250, -480]][(now / 900 | 0) % 3]; go(...spot, 30); }
                } else if (i === 1) { const q = T.goal(); go(q.x, q.z, 3); } else { const r = 250, a = Math.atan2(t.x - c.x, t.z - c.z) + 0.4; go(Math.max(-600, Math.min(600, c.x + Math.sin(a) * r)), Math.max(-540, Math.min(-90, c.z + Math.cos(a) * r)), 20); mortar(c.x, c.z); keys.fire = state.missileAmmo <= 0; }
            } else if (b.key) { // the Nutcracker
                const yaw = b.unit.group.rotation.y, d = Math.hypot(g.x - t.x, g.z - t.z), a = Math.atan2(t.x - g.x, t.z - g.z);
                if (i === 0) { const p = b.key.unit.group.getWorldPosition(new V()), to = a + 0.7 * (wrap(yaw + Math.PI - a) > 0 ? 1 : -1); go(Math.max(-600, Math.min(600, g.x + Math.sin(to) * 105)), Math.min(-86, g.z + Math.cos(to) * 105), 6); point(p.x, p.z); keys.fire = Math.cos(a - yaw) < 0.1 || wouldHit(tank.turret, b.key.unit, 0) === 2; } else { const to = a + 0.5; go(Math.max(-600, Math.min(600, g.x + Math.sin(to) * 190)), Math.max(-540, Math.min(-90, g.z + Math.cos(to) * 190)), 20); if (i === 1) { point(g.x, g.z); if (b.open() > 0.4) mortar(g.x, g.z); } else { point(g.x, g.z); keys.fire = d < 420; if (state.missileAmmo) mortar(g.x, g.z); } }
            }
        },
    };
    if (more) Object.assign(plans, (await import(more)).default({ T, state, keys, W, tank, t, V, go, point, mortar, fight, nearest, clear, wouldHit, wrap, now: () => now }));
    let task = -1;
    for (const end = limit * 60; now < end && !T.run.done && T.run.task <= only && vehicle() === tank; now++) {
        if (T.run.task !== task) { task = T.run.task; phase = 0; log.push(`${(now / 60).toFixed(0)}s ${T.list[task].kind} hp ${Math.round(state.planeHP)}`); }
        keys.fire = false;
        if (!state._playerDown) plans[T.list[task].kind]();
        if (debug && now % 300 === 0) { const b = T.boss(); log.push([now / 60, Math.round(t.x), Math.round(t.z), Math.round(state.planeHP), T.stage().count?.() ?? '', b ? `${b.fight.index} ${b.mode?.() ?? ''} ${Math.round(b.unit.group.position.x)},${Math.round(b.unit.group.position.z)} ${b.unit.group.rotation.y.toFixed(1)} ${Math.round(b.hp())}` : T.units().map(u => `${u.kind}:${Math.round(u.hp)}`).join(' ')].join(' ')); }
        simulate(1);
        if (now % 600 === 0) await new Promise(r => setTimeout(r));
    }
    for (const k of ['fire', 'throttleUp', 'throttleDown', 'yawLeft', 'yawRight']) keys[k] = false;
    const r = T.result();
    return { done: T.run.done, points: r.points, stars: r.stars, times: T.run.times.map(s => Math.round(s)), crashes: T.run.crashes, toys: T.run.toys, boss: T.boss()?.unit.name, log };
}
