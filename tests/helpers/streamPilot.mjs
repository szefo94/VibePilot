/**
 * A scripted skipper for the stream after the storm (src/toybox/rooms/stream.js), run inside the page like flyMission
 * (toyboxPilot.mjs): it steers with the rudder and engine keys, aims the water cannon with the mouse and holds the trigger, through
 * the real simulation. Far from its goal it follows the bends of the stream, close by it makes straight for it.
 *
 *   await page.evaluate(sailStream, { limit, skill, only })   → { done, points, stars, times, crashes, reasons, log, state }
 *     stop   [phase, seconds]: come back so long after that has begun; phases are "stage.phase of the boss", as in `log`
 *     skill  1 steady … 0 clumsy: how fast and how closely it aims, and how far ahead it looks for stones
 */
export async function sailStream({ limit = 600, skill = 0.7, only = 99, stop = null } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { keys }, { solidWorld }, { tryFireMissile }, { losFrom }, { sight }, W] = await Promise.all(
        ['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'input.js', 'world/solidWorld.js', 'combat/weapons.js', 'sim/planeContact.js', 'player/vehicle.js', 'toybox/rooms/streamMap.js'].map(m => import(`/src/${m}`)));
    const V = THREE.Vector3, to = new V(), dir = new V(), probe = new V(), aim = new V(), at = new V(), fwd = new V(), me = {}, there = {}, hit = {}, best = new V(), log = [], reasons = [];
    let seed = 7, phase = '', down = false, held = null, cool = 0, stuck = 0, back = 0; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, was = new V();
    const turnOf = a => Math.atan2(Math.sin(a), Math.cos(a)), sees = g => { const p = plane.position; probe.subVectors(g, p).normalize(); return losFrom(solidWorld().solids, p.x, p.y + 14, p.z, probe.x, probe.y, probe.z, g.x, g.y, g.z, 0); };
    /** How far the way is free along `d`: banks, stones, logs, whirlpools. */
    function free(d, reach) {
        const p = plane.position; let k = 1; const S = solidWorld().solids;
        if (S.segment(p.x, p.y + 5, p.z, p.x + d.x * reach, p.y + 5, p.z + d.z * reach, 13, 0, hit) !== 0) k = hit.t;
        for (let i = 1; i <= 6; i++) { const u = i / 6; if (W.find(p.x + d.x * reach * u, p.z + d.z * reach * u, there).e > -12) { k = Math.min(k, (i - 1) / 6); break; } }
        const wh = T.run.room.stream.whirls, things = [...wh.map(w => ({ x: w.x, z: w.z, r: w.r * 0.8, w: 0.5 })), ...T.units().map(u => ({ ...u.group.position, x: u.group.position.x, z: u.group.position.z, r: 40, w: 1 })), ...(T.boss()?.unit.hp > 0 ? [{ x: T.boss().unit.group.position.x, z: T.boss().unit.group.position.z, r: 95, w: 1 }] : []), ...(T.run.room.stream.boss?.logs ?? []).filter(u => u.hp > 0).map(u => ({ x: u.group.position.x, z: u.group.position.z, r: 44, w: 1 }))];
        for (const o of things) { const x = o.x - p.x, z = o.z - p.z, along = x * d.x + z * d.z; if (along > 0 && along - o.r < reach && Math.abs(x * d.z - z * d.x) < o.r) k = Math.min(k, 1 - o.w * (1 - Math.max(0, along - o.r) / reach)); }
        return k;
    }
    for (let n = 0; n < limit * 60 && !T.run.done && T.run.task <= only; n++) {
        const ph = `${T.run.task}.${T.boss()?.fight?.index ?? 0}`; if (ph !== phase) { phase = ph; log.push([ph, Math.round(T.run.t)]); }
        if (stop && ph === stop[0] && T.run.t - log.at(-1)[1] >= stop[1]) break;
        if (state._playerDown) { if (!down) reasons.push([ph, ...plane.position.toArray().map(Math.round)]); down = true; simulate(1); continue; }
        down = false; const p = plane.position, boss = T.stage().boss ?? null;
        if (n % (skill > 0.6 ? 4 : 9) === 0) {
            const g = T.stage().goal() ?? p, foes = [...T.units(), ...(T.run.room.stream.boss?.logs ?? [])].filter(u => u.hp > 0 && u.group.position.distanceTo(p) < 300 && sees(at.copy(u.group.position).setY(u.group.position.y + 24).clone()));
            W.find(p.x, p.z, me); W.find(g.x, g.z, there); const gap = there.s - me.s, far = Math.abs(gap) > 150, straight = Math.hypot(g.x - p.x, g.z - p.z);
            held = foes.sort((a, b) => a.group.position.distanceTo(p) - b.group.position.distanceTo(p))[0]; const near = held && held.group.position.distanceTo(p) < 170; held = held ? at.copy(held.group.position).setY(held.group.position.y + 20).clone() : null;
            if (boss && (!held || !near)) held = boss.aim().clone().setY(boss.aim().y + (boss.fight?.index === 2 ? 40 : 6));
            if (far) { const [x, z] = W.at(me.s + Math.sign(gap) * 110, me.c * 0.5); to.set(x - p.x, 0, z - p.z); } else to.set(g.x - p.x, 0, g.z - p.z);
            const fight = boss || T.stage().fight(); if (fight && straight < 170) to.set(-(g.z - p.z), 0, g.x - p.x).multiplyScalar(Math.floor(n / 420) % 2 ? 1 : -1);
            to.normalize(); fwd.set(0, 0, 1).applyQuaternion(plane.quaternion).setY(0).normalize(); let top = -Infinity; const reach = far || fight ? 70 + 50 * skill : Math.max(10, Math.min(110, straight - 34));
            for (let i = -7; i <= 7; i++) { dir.copy(to).applyAxisAngle(V.UP ??= new V(0, 1, 0), i * 0.24); const s = dir.dot(to) + 1.6 * free(dir, reach) + 0.15 * dir.dot(fwd); if (s > top) { top = s; best.copy(dir); } }
            if (n % 120 === 0) { if (p.distanceTo(was) < 12 && !fight) { stuck++; back = 50; } was.copy(p); }
        }
        const off = turnOf(Math.atan2(best.x, best.z) - Math.atan2(fwd.set(0, 0, 1).applyQuaternion(plane.quaternion).x, fwd.z)); back--;
        keys.yawLeft = off > 0.06; keys.yawRight = off < -0.06; keys.throttleUp = back <= 0 && Math.abs(off) < 1.3; keys.throttleDown = back > 0;
        sight(probe, dir); if (held) aim.copy(held).sub(probe); else aim.copy(best); const hand = 0.02 + 0.05 * skill, lim = v => Math.max(-hand, Math.min(hand, v)) / 0.0028;
        state._mouseMove.x = -lim(turnOf(Math.atan2(aim.x, aim.z) - Math.atan2(dir.x, dir.z))); state._mouseMove.y = -lim(Math.atan2(aim.y, Math.hypot(aim.x, aim.z)) - Math.asin(dir.y));
        keys.fire = !!held && aim.length() < 330 && dir.angleTo(aim) < 0.05 + 14 / aim.length(); if (keys.fire && boss && --cool <= 0 && rnd() < skill * 0.4) { tryFireMissile(); cool = 60; }
        simulate(1);
    }
    for (const k of ['yawLeft', 'yawRight', 'throttleUp', 'throttleDown', 'fire']) keys[k] = false;
    const r = T.result(), b = T.run.room.stream.boss;
    return { done: T.run.done || T.run.task > only, points: r.points, stars: r.stars, times: T.run.times.map(Math.round), crashes: T.run.crashes, stuck, reasons, log, at: plane.position.toArray().map(Math.round), s: Math.round(W.find(plane.position.x, plane.position.z, me).s), count: T.stage().count?.(), note: T.stage().note?.(), hp: b?.hp(), hull: b?.unit.hp, toys: T.run.toys, boss: b ? [b.unit.hp, b.fight?.index, b.fight?.count] : null };
}
