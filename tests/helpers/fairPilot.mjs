/**
 * A scripted pilot for the church fair (src/toybox/rooms/fair.js), run inside the page with page.evaluate(flyFair, options). It presses
 * the same keys as a player, decides ten times a second, and flies straight where the way is clear, else up and over.
 * Over the merry-go-round it waits for a socket to come round under the fuse.
 *   { limit: seconds, tasks: stop after so many stages, react: seconds between two decisions, shoot: does it fight the roosters? }
 *   → { done, stars, points, times, crashes, boss, log, … }
 */
export async function flyFair({ limit = 420, tasks = 9, react = 0.1, shoot = true, cruise = 500 } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { keys }, { heli, rope }, { solidWorld }, { airUnits }, M] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'input.js', 'player/vehicles/heli.js', 'world/solidWorld.js', 'entities/registry.js', 'toybox/rooms/fairMap.js'].map(m => import(`/src/${m}`)));
    const F = T.map.arena.floor, p = plane.position, to = new THREE.Vector3(), log = [], ACTIONS = ['throttleUp', 'throttleDown', 'yawLeft', 'yawRight', 'rollLeft', 'rollRight', 'pitchUp', 'pitchDown', 'fire'];
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clear = (a, b, r = 22) => { const S = solidWorld().solids, d = a.distanceTo(b), n = Math.ceil(d / 14); for (let i = 1; i < n; i++) { const k = i / n; if (S.hit(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k, r, 0)) return false; } return true; };
    const held = (plus, minus, want, have, dead = 0.07) => { keys[plus] = want - have > dead; keys[minus] = have - want > dead; };
    let over, face = null, phase = '', damage = 0, hp = state.planeHP, turn = 0;
    const HANG = 46; // how far the hook hangs below the machine
    function plan() {
        const stage = T.stage(), boss = stage.boss, fair = T.run.room.fair, goal = stage.goal(); face = null; let drop = false; to.copy(goal ?? p);
        const foe = shoot && airUnits.filter(u => u.hp > 0 && u.isHostile && !u.isBoss).sort((a, b) => a.group.position.distanceTo(p) - b.group.position.distanceTo(p))[0]; if (foe && foe.group.position.distanceTo(p) < 380) face = foe.group.position;
        if (stage.ducks) { to.set(M.DUCKS.x, F + 150, M.DUCKS.front - 190); if (stage.ducks.up().some(o => o.group.visible)) face = stage.ducks.up().find(o => o.group.visible).group.position; }
        const load = fair?.fuses.find(o => o.held);
        if (!boss && !stage.blaze && !stage.pink && !stage.all && !stage.ducks) { if (load && fair.power) to.set(M.MERRY.x + M.MERRY.socket, to.y, M.MERRY.z); else if (!load) to.y += HANG - 36; }
        if (stage.blaze) { const f = stage.blaze.next(); if (stage.blaze.held && f) { to.copy(f.at).add(new THREE.Vector3(-90, 70, 120)); face = f.at; } else face = null; }
        if (stage.pink) { const { bowl } = stage.pink; if (stage.pink.full()) to.copy(stage.pink.stand()).setY(stage.pink.stand().y + HANG); else if (flat(p, bowl) < 110) { const a = Math.atan2(p.x - bowl.x, p.z - bowl.z) + 0.8; to.set(bowl.x + Math.sin(a) * 58, bowl.y + HANG + 14, bowl.z + Math.cos(a) * 58); } else to.copy(bowl).add(new THREE.Vector3(-60, HANG + 14, 0)); }
        if (!boss) return drop;
        const i = boss.fight.index, { now } = boss;
        if (i === 1) to.y = F + M.WHEEL.y + 178; else if (heli.carrying) { to.set(60, F + 470, -230); drop = p.z > M.WHEEL.z + 60; } else if (now.held) { to.copy(p).setY(p.y + 120); drop = i === 2 && now.warn; } else to.y += HANG + (i === 2 && now.warn ? 60 : 0);
        return drop;
    }
    let wait = 0;
    for (let n = 0; n < limit * 60 && !T.run.done && T.run.task < tasks; n++) {
        const now = `${T.run.task}.${T.boss()?.fight?.index ?? 0}`; if (now !== phase) { phase = now; log.push([now, Math.round(T.run.t)]); }
        if (state._playerDown) { for (const a of ACTIONS) keys[a] = false; simulate(1); hp = state.planeHP; continue; }
        if ((wait -= 1 / 60) <= 0) {
            wait = react; const drop = plan(), direct = flat(p, to) < 14 || clear(p, to); over = !direct && flat(p, to) > 34; const high = Math.max(F + cruise, to.y), ty = over ? high : to.y, low = over && p.y < high - 40 && !clear(p, to.clone().setY(p.y));
            const s = Math.sin(heli.heading), c = Math.cos(heli.heading), dx = low ? 0 : to.x - p.x, dz = low ? 0 : to.z - p.z, d = Math.hypot(dx, dz), v = Math.min(1.4, d * 0.022), wx = d ? dx / d * v : 0, wz = d ? dz / d * v : 0;
            held('throttleUp', 'throttleDown', wx * s + wz * c, heli.vel.x * s + heli.vel.z * c); held('rollRight', 'rollLeft', -wx * c + wz * s, -heli.vel.x * c + heli.vel.z * s); held('pitchUp', 'pitchDown', Math.max(-0.75, Math.min(0.75, (ty - p.y) * 0.03)), heli.vel.y, 0.05);
            const look = face ?? (d > 60 ? to : null), off = look ? Math.atan2(Math.sin(Math.atan2(look.x - p.x, look.z - p.z) - heli.heading), Math.cos(Math.atan2(look.x - p.x, look.z - p.z) - heli.heading)) : 0; turn = off; keys.yawLeft = off > 0.1; keys.yawRight = off < -0.1; keys.fire = !!face && Math.abs(off) < 0.3;
            if (drop) heli.release?.();
        }
        simulate(1); if (state.planeHP < hp) damage += hp - state.planeHP; hp = state.planeHP;
    }
    for (const a of ACTIONS) keys[a] = false; const boss = T.boss();
    return { done: T.run.done || T.run.task >= tasks, task: T.run.task, stars: T.result().stars, points: T.result().points, times: T.run.times.map(t => Math.round(t)), crashes: T.run.crashes, boss: boss ? [Math.round(boss.hp()), boss.fight.index, boss.fight.count] : null, damage: Math.round(damage), log, at: p.toArray().map(Math.round), to: to.toArray().map(Math.round), rope: rope.end.toArray().map(Math.round), turn: Math.round(turn * 100) / 100, note: T.run.done ? '' : T.stage().note?.(), riders: T.run.room.fair?.riders.size };
}
