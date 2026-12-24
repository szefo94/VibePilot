/**
 * A scripted pilot for the Toybox missions, run inside the page: it flies with the mouse-steering cursor, the throttle keys
 * and the fire button a player has, through the real simulation — stepped as fast as it goes, so a mission takes seconds.
 *
 *   await page.evaluate(flyMission, { limit, skill, only })   → { done, points, stars, times, crashes, toys, left, boss, reasons, log }
 *     limit  seconds of mission time to give up after · skill  1 steady … 0 clumsy: aim, reaction, missiles
 *     only   stop when this stage (0, 1, …) is finished
 * The page's own loop has to be on hold (tests/toybox-browser.mjs), or both would fly the plane.
 */
export async function flyMission({ limit = 600, skill = 1, only = 99 } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { keys }, { solidWorld }, { tryDropBomb, tryFireMissile }, { losFrom }, { airUnits }, { aimAt }, { arcade }, { sight, vehicle }] = await Promise.all(
        ['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'input.js', 'world/solidWorld.js', 'combat/weapons.js', 'sim/planeContact.js', 'entities/registry.js', 'player/arcade.js', 'player/flightMode.js', 'player/vehicle.js'].map(m => import(`/src/${m}`)));
    const S = solidWorld().solids, V = THREE.Vector3, to = new V(), dir = new V(), probe = new V(), local = new V(), best = new V(), fwd = new V(), q = new THREE.Quaternion(), hit = {}, gun = new V(), muzzle = new V();
    let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const reasons = [], movers = T.map.movers ?? [], fighting = () => T.stage().fight?.() ?? false; // shoot at the goal, or fly through it?
    // How far the way is free along `d`, up to `reach` (walls, furniture, and the space the moving pieces sweep)
    const free = (d, reach) => {
        const p = plane.position; let k = 1;
        if (S.segment(p.x, p.y, p.z, p.x + d.x * reach, p.y + d.y * reach, p.z + d.z * reach, 11, 0, hit) !== 0) k = hit.t;
        for (const m of movers) for (let i = 1; i <= 8; i++) {
            const u = i / 8, x = p.x + d.x * reach * u - m.x, y = p.y + d.y * reach * u + 50, z = p.z + d.z * reach * u - m.z;
            if (m.kind === 'round' ? Math.hypot(x, z) < 165 && y < 205 : Math.abs(x) < 50 && Math.abs(z) < 190 && y < m.top) { k = Math.min(k, (i - 1) / 8); break; }
        }
        for (const o of T.run.room.hazards?.() ?? []) for (let i = 1; i <= 8; i++) { // what stands in the way without being one of the solids: { x, z, r, top, foot }
            const u = i / 8, y = p.y + d.y * reach * u + 50; if (y < o.top + 14 && y > (o.foot ?? 0) - 14 && Math.hypot(p.x + d.x * reach * u - o.x, p.z + d.z * reach * u - o.z) < o.r + 16) { k = Math.min(k, (i - 1) / 8); break; }
        }
        for (const u of airUnits) if (u.hp > 0 && u.name !== 'Jam balloon' && !u.group.userData.through) { // nor into a toy
            if (u.type !== 'boss' && T.boss()?.plates) continue; // (the globe itself stands for the plates of its crust)
            const drill = u.blip?.label === 'Driller'; // (it reaches as far as its bit, about the middle of its shell)
            if (drill) probe.set(0, 163, 0).applyQuaternion(u.group.quaternion).add(u.group.position).sub(p); else { probe.subVectors(u.group.position, p); probe.y += u.name === 'Jack-in-the-Box' ? 110 : u.blip?.label === 'Globe' ? 0 : u.isBoss ? 60 : 25; }
            const along = probe.dot(d), r = drill ? Math.min([115, 200, 80][T.boss()?.fight.index ?? 0], probe.length() * 0.85) : u.blip?.label === 'Globe' ? Math.min(135, probe.length() * 0.85) : u.isBoss ? (u.blip.label === 'Mole' ? 75 : fighting() ? 115 : 60) : 34;
            if (along > 0 && along - r < reach && probe.addScaledVector(d, -along).length() < r) k = Math.min(k, Math.max(0, along - r) / reach);
        }
        return k;
    };
    const sees = g => { const p = plane.position; probe.subVectors(g, p).normalize(); return losFrom(S, p.x, p.y, p.z, probe.x, probe.y, probe.z, g.x, g.y, g.z, 0); };
    // Between two passes: the start poses, now higher and now lower, are the open middle of the place
    const hubs = T.map.starts.slice(1).map(([x, y, z]) => new V(x, Math.max(y, T.map.arena.floor + 320), z)); hubs.push(hubs.reduce((a, h) => a.add(h), new V()).divideScalar(hubs.length), new V(0, hubs[0].y, 40), new V(-hubs[0].x * 0.5, hubs[0].y, -hubs[0].z * 0.5));
    const over = h => (T.run.room.hazards?.() ?? []).some(o => Math.hypot(h.x - o.x, h.z - o.z) < o.r + 90); // (right above such a thing there is no way down)
    const flank = new V(), round = new V(); let partly = false; // where to come from for the boss's part in hand
    let hub = 0, now = 0, base = T.map.starts;
    /** Where a stage has starts of its own (the raid's three camps), the open middle moves with it. */
    const moved = () => { const s = T.map.raid && T.stage()?.starts; if (!s || s === base) return; base = s; hubs.splice(0, hubs.length, ...s.map(([x, y, z]) => new V(x, y + 60, z))); hub = 0; };
    /** `g` on the unit `u`, moved to where it will be when a bullet gets there (u's way since the last look). */
    const was = new Map(), led = (u, g) => {
        const w = was.get(u) ?? { at: u.group.position.clone(), n: now, v: new V() }, dn = now - w.n;
        if (dn > 0) { w.v.subVectors(u.group.position, w.at).divideScalar(dn); w.at.copy(u.group.position); w.n = now; }
        was.set(u, w);
        return g.addScaledVector(w.v.lengthSq() < 4 ? w.v : probe.set(0, 0, 0), g.distanceTo(plane.position) / (arcade() ? Math.max(1.8, state.speed + 1.2) : 1.8));
    };
    /** What to fly at in a fight: the target in sight that takes the least turning, or null. */
    const prey = () => {
        if (T.boss()) { // a part on a side of what stands still is hit from there: else round to `round` first
            const g = T.boss().aim().clone(), u = T.boss().unit, c = u.group.position, out = flank.set(g.x - c.x, 0, g.z - c.z), part = out.length() > 20 && (['Jack-in-the-Box', 'Toy digger'].includes(u.name) || u.blip.label === 'Cymbal monkey' && T.boss().fight.index === 1);
            const high = u.blip.label === 'Toaster' && T.boss().fight.index === 1; // (only from above is it open)
            partly = part || high; if (!part) out.set(c.x, 0, c.z); if (u.blip.label === 'The cuckoo') out.set(0, 0, -1); // (her clock hangs on the end wall)
            if (u.blip.label === 'The First King') out.set(0, 0, 1); // (the open field is before him)
            out.normalize(); const p = plane.position, open = !part || (p.x - c.x) * out.x + (p.z - c.z) * out.z > 0.35 * Math.hypot(p.x - c.x, p.z - c.z), steep = !high || p.y - g.y > 0.27 * p.distanceTo(g);
            round.copy(g).addScaledVector(out, 330); round.y = T.map.arena.floor + (part ? 170 : Math.max(230, T.map.fightFrom ?? 0)); if (T.map.raid && !part && !sees(g) && S.segment(round.x, round.y, round.z, g.x, g.y, g.z, 11, 0, hit) !== 0) { round.x = 2 * g.x - round.x; round.z = 2 * g.z - round.z; } // (something stands behind him: from the other side)
            if (high) { round.copy(g).add(probe.set(p.x > c.x ? 230 : -230, 190, p.z > c.z ? 200 : -200)); }
            for (const k of ['x', 'z']) { const [lo, hi] = [T.map.arena.room.min, T.map.arena.room.max].map(v => v[k === 'x' ? 0 : 2]), m = T.map.arena.edge ? 220 : 60; round[k] = Math.max(lo + m, Math.min(hi - m, round[k])); }
            return !open || !steep || !sees(g) ? null : T.boss().trigger?.() ? g : led(u, g);
        }
        let bestCost = Infinity, pick = null;
        for (const u of T.units()) {
            if (u.hp <= 0) continue;
            const g = u.group.position.clone(); g.y += T.stage().up ?? 0;
            const d = g.distanceTo(plane.position); if (!sees(g)) continue;
            const cost = fwd.angleTo(probe.subVectors(g, plane.position)) * 170 + (d < 170 ? 400 : d); if (cost < bestCost) { bestCost = cost; pick = [u, g]; }
        }
        return pick && led(...pick);
    };
    /** At the helm of a boat or a submarine (player/vehicle.js): steer with the keys, aim with the mouse, fire at what is near. */
    let held = null, orbit = 1;
    const helm = n => {
        const p = plane.position, flat = vehicle().sticks === 'drive', { yawLeft: l, yawRight: r } = keys;
        if (n % 3 === 0) {
            const g = T.goal(), fight = fighting(), foes = T.units().filter(u => u.hp > 0 && u.group.position.distanceTo(p) < (fight ? 420 : 300) && sees(probe2.copy(u.group.position).setY(u.group.position.y + (T.stage().up ?? 0)).clone()));
            held = T.boss() ? { group: { position: T.boss().aim().clone() } } : (T.stage().gaze ? [] : foes).sort((a, b) => a.group.position.distanceTo(p) - b.group.position.distanceTo(p))[0] ?? null;
            if (!g && !held) { tryDropBomb(); if (hubs[hub].distanceTo(p) < 120) hub = (hub + 1) % hubs.length; } // (nothing to go for: the sonar)
            if (T.boss() ? n % 120 === 0 : T.stage().aimed?.()) tryDropBomb();
            to.subVectors(fight && held ? held.group.position : g ?? hubs[hub], p); const dist = to.length();
            if (fight && dist < 190) { if (n % 240 === 0) orbit = -orbit; to.set(to.z * orbit, to.y * 0.4, -to.x * orbit).addScaledVector(probe.subVectors(p, held?.group.position ?? p), dist < 120 ? 1 : 0); }
            const u = T.boss()?.unit; if (u?.blip?.label === 'Professor Glove' && T.boss().fight.index === 1) { flank.subVectors(held.group.position, u.group.position).setY(0).setLength(200).add(u.group.position); round.subVectors(p, u.group.position).setY(0); const way = Math.atan2(flank.x - u.group.position.x, flank.z - u.group.position.z) - Math.atan2(round.x, round.z), turn = Math.atan2(Math.sin(way), Math.cos(way)); if (Math.abs(turn) > 0.5) { to.copy(round.normalize()).applyAxisAngle(UP, (Math.abs(turn) > 2.4 ? 1 : Math.sign(turn)) * 0.7).multiplyScalar(210).add(u.group.position).sub(p); held = null; } else to.subVectors(held.group.position, p); } // (his soft spot is on his back)
            if (flat) to.y = 0; to.normalize(); fwd.set(0, 0, 1).applyQuaternion(plane.quaternion); if (flat) fwd.setY(0).normalize();
            let top = -Infinity; const reach = Math.min(130, fight ? 130 : Math.max(20, dist));
            for (let i = 0; i < (flat ? 13 : 39); i++) { const a = (i % 13 - 6) * 0.26, e = flat ? 0 : (Math.floor(i / 13) - 1) * 0.5; dir.copy(to).applyAxisAngle(UP, a); dir.y += e; dir.normalize(); const s = dir.dot(to) + free(dir, reach) * 1.6 + dir.dot(fwd) * 0.15; if (s > top) { top = s; best.copy(dir); } }
        }
        const turn = Math.atan2(best.x, best.z) - Math.atan2(fwd.set(0, 0, 1).applyQuaternion(plane.quaternion).x, fwd.z), off = Math.atan2(Math.sin(turn), Math.cos(turn));
        keys.yawLeft = off > (l ? 0.03 : 0.09); keys.yawRight = off < -(r ? 0.03 : 0.09); keys.throttleUp = Math.abs(off) < 1; keys.pitchUp = !flat && best.y > 0.12; keys.pitchDown = !flat && best.y < -0.12;
        sight(probe, dir); const aim = held ? probe2.copy(held.group.position).setY(held.group.position.y + (T.boss() ? 0 : T.stage().up ?? 0)).sub(probe) : probe2.copy(best), way = Math.atan2(aim.x, aim.z) - Math.atan2(dir.x, dir.z), rise = Math.atan2(aim.y, Math.hypot(aim.x, aim.z)) - Math.asin(dir.y), hand = 0.02 + 0.05 * skill;
        const clampTo = v => Math.max(-hand, Math.min(hand, v)) / 0.0028; if (flat || held) { state._mouseMove.x = -clampTo(Math.atan2(Math.sin(way), Math.cos(way))); state._mouseMove.y = -clampTo(rise); }
        if (T.stage().gaze) { const d = T.goal()?.distanceTo(p) ?? 0; keys.throttleUp &&= d > 150 && Math.abs(off) < 0.6; keys.throttleDown = d < 80; } // (something to be looked at)
        keys.fire = !!held && dir.angleTo(aim) < 0.06 + 14 / aim.length(); if (keys.fire && --cool <= 0 && rnd() < skill * 0.4) { tryFireMissile(); cool = 60; }
    }, letGo = () => { for (const k of ['yawLeft', 'yawRight', 'throttleUp', 'throttleDown', 'pitchUp', 'pitchDown', 'fire']) keys[k] = false; }, UP = new V(0, 1, 0), probe2 = new V();
    let driven = false;
    const log = []; let phase = ''; // when each stage and boss phase began
    let wasDown = false, away = 0, wob = 0, cool = 0;
    for (let n = 0; n < limit * 60 && !T.run.done && T.run.task <= only; n++) {
        now = n;
        const ph = `${T.run.task}.${T.boss()?.fight?.index ?? 0}`; if (ph !== phase) { phase = ph; log.push([ph, Math.round(T.run.t)]); }
        if (state._playerDown) { if (!wasDown) reasons.push([T.run.task, ...plane.position.toArray().map(Math.round), Math.round(state.planeHP)]); wasDown = true; simulate(1); continue; }
        wasDown = false;
        if (vehicle()) { driven = true; helm(n); simulate(1); continue; }
        if (driven) { driven = false; letGo(); }
        moved();
        const p = plane.position, fight = fighting();
        if (n % (skill > 0.6 ? 3 : 8) === 0) {
            fwd.set(0, 0, 1).applyQuaternion(plane.quaternion);
            let g = fight ? prey() : T.goal(); const target = g;
            if (fight && (!g || away > 0)) { if (hubs[hub].distanceTo(p) < 110) { hub = Math.floor(rnd() * hubs.length); hubs[hub].y = T.map.arena.floor + (T.map.fightFrom ?? 170) + rnd() * 190; }
                for (let i = 0; i < hubs.length && over(hubs[hub]); i++) hub = (hub + 1) % hubs.length;
                g = hubs[hub];
                if (T.boss()) { // out to where the next pass starts: the side the part is on, or the open spot that takes the least turning
                    const c = T.boss().aim(), at = [round, ...hubs].filter(h => h.distanceTo(c) > 250 && h.distanceTo(p) > 90);
                    if (away <= 0 || partly) g = round.distanceTo(p) > 90 ? round : g;
                    else if (at.length) g = at.reduce((x, y) => (fwd.angleTo(probe.subVectors(y, p)) < fwd.angleTo(flank.subVectors(x, p)) ? y : x));
                }
            }
            to.subVectors(g, p); const dist = to.length();
            // Break off a pass that has come close, and one that is stuck circling round its goal
            if (fight && target === g && dist < (T.boss() ? 170 : T.list[T.run.task].kind === 'pop' ? 0 : 115)) { away = T.map.passFrom ? 660 : 420; if (!T.boss()) for (let i = 0; i < hubs.length && hubs[hub].distanceTo(target) < 260; i++) hub = (hub + 1) % hubs.length; } // (out to somewhere the next pass has room)
            if (!fight && dist < 75 && fwd.dot(to) / dist < 0.5) away = 45;
            if (away > 0) away -= skill > 0.6 ? 3 : 8;
            if (fight && target && target.distanceTo(p) > (T.boss() ? T.map.passFrom ?? 300 : 240)) away = 0; // far enough out for the next pass
            if (away > 0 && !fight) to.copy(fwd).setY(0);
            to.normalize();
            wob += (rnd() - 0.5) * (1 - skill) * 0.3; wob *= 0.95;
            // The clear direction nearest to the one wanted, out of a fan of them
            let bestScore = -Infinity; const reach = 150, axis = Math.abs(to.y) < 0.9 ? new V(0, 1, 0) : new V(1, 0, 0), side = new V().crossVectors(to, axis).normalize(), up = new V().crossVectors(side, to);
            for (let ring = 0; ring <= 4; ring++) for (let k = 0; k < (ring ? 8 : 1); k++) {
                const a = ring * 0.32, b = k / 8 * Math.PI * 2;
                dir.copy(to).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a) * Math.cos(b)).addScaledVector(up, Math.sin(a) * Math.sin(b));
                const len = away > 0 || fight ? reach : Math.min(reach, dist), f = free(dir, len);
                const s = dir.dot(to) * 1.1 + f * 1.6 + dir.dot(fwd) * 0.25 - (Math.abs(dir.y) > 0.75 ? 0.6 : 0);
                if (s > bestScore) { bestScore = s; best.copy(dir); }
            }
            local.copy(best).applyQuaternion(q.copy(plane.quaternion).invert());
            const yaw = Math.atan2(local.x, local.z), pitch = Math.atan2(local.y, Math.hypot(local.x, local.z)), gain = 1.6;
            state._mouseNDC.x = Math.max(-0.7, Math.min(0.7, -yaw * gain + wob)); state._mouseNDC.y = Math.max(-0.7, Math.min(0.7, pitch * gain + wob));
            const off = fwd.angleTo(best), want = off > 0.7 ? 0.36 : off > 0.3 ? 0.5 : fight ? 0.6 : 0.68;
            if (arcade()) { // arcade flight: the aim itself, and the throttle a player would use there
                aimAt(best.addScaledVector(side, -wob * 0.6).addScaledVector(up, wob * 0.6).normalize());
                const ahead = free(fwd, 260); // (it sees a wall in time to brake)
                keys.throttleDown = off > 0.45 || ahead < 0.6; keys.throttleUp = !fight && off < 0.12 && ahead === 1 && dist > 200;
            } else { keys.throttleUp = state.speed < want; keys.throttleDown = state.speed > want + 0.06; }
            // Fire along the nose, or where a beast looks (player/mount.js), at what is in front of it
            sight(gun, muzzle); const aimed = fight && target && target === g && muzzle.angleTo(probe.subVectors(g, p)) < 0.05 + 22 / dist && dist < 420 && losFrom(S, p.x, p.y, p.z, muzzle.x, muzzle.y, muzzle.z, g.x, g.y, g.z, 0);
            keys.fire = aimed;
            if (T.stage().aimed?.()) tryDropBomb();
            if (aimed && --cool <= 0 && rnd() < skill * 0.5 && dist > 120) { tryFireMissile(); cool = 20; }
        }
        simulate(1);
    }
    letGo();
    const r = T.result();
    return { done: T.run.done || T.run.task > only, points: r.points, stars: r.stars, times: T.run.times.map(Math.round), crashes: T.run.crashes, toys: T.run.toys, left: T.units().filter(u => u.hp > 0).map(u => [...u.group.position.toArray().map(Math.round), u.hp]), boss: T.boss() ? [T.boss().unit.hp, T.boss().fight?.index, T.boss().fight?.count] : null, reasons, log };
}
