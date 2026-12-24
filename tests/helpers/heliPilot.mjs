/**
 * A scripted pilot for the Toybox helicopter (src/toybox/rooms/christmas.js), run inside the page with page.evaluate(flyHeli, options).
 * It presses the same keys as a player: straight to the stage's goal where the way is clear, else up, over the furniture and down.
 *   { limit: seconds, tasks: stop after so many stages, react: seconds between two decisions, cruise: how high it crosses the room, aside: x of a clear way up } → { done, stars, points, times, crashes, boss, log }
 */
export async function flyHeli({ limit = 420, tasks = 9, react = 0.1, cruise = 505, aside = 110 } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { keys }, { heli, rope }, { solidWorld }, { airUnits, enemyBullets }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'input.js', 'player/vehicles/heli.js', 'world/solidWorld.js', 'entities/registry.js'].map(m => import(`/src/${m}`)));
    const F = T.map.arena.floor, CRUISE = F + cruise, S = solidWorld().solids, p = plane.position, to = new THREE.Vector3(), log = [], ACTIONS = ['throttleUp', 'throttleDown', 'yawLeft', 'yawRight', 'rollLeft', 'rollRight', 'pitchUp', 'pitchDown', 'fire'];
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clear = (a, b, r = 22) => { const d = a.distanceTo(b), n = Math.ceil(d / 14); for (let i = 1; i < n; i++) { const k = i / n; if (S.hit(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k, r, 0)) return false; } return true; };
    const held = (plus, minus, want, have, dead = 0.07) => { keys[plus] = want - have > dead; keys[minus] = have - want > dead; };
    let over = false, face = null, still = 0, phase = '', damage = 0, hp = state.planeHP;
    /** Where to be, what to look at, and whether to press "let go". */
    function plan() {
        const stage = T.stage(), boss = stage.boss, goal = stage.goal(); face = null; let drop = false; to.copy(goal ?? p);
        const foe = airUnits.filter(u => u.hp > 0 && u.isHostile && !u.isBoss && u !== boss?.arm?.unit && !boss?.mirrors).sort((a, b) => a.group.position.distanceTo(p) - b.group.position.distanceTo(p))[0];
        if (foe && foe.group.position.distanceTo(p) < 380) face = foe.group.position;
        if (stage.blaze && goal && T.run.room.parlour.fill < 0.95 && flat(p, T.run.room.parlour.tub) < 90) to.copy(T.run.room.parlour.tub);
        if (stage.blaze && goal) drop = T.run.room.parlour.fill > 0.6 && stage.blaze.lit().some(f => flat(f.at, rope.end) < 24) && Math.abs(p.y - to.y) < 30;
        if (stage.people && flat(to, stage.people.pad) < 1) to.y = stage.people.pad.y - 6; // down onto the skids
        if (!boss) return drop;
        const g = boss.unit.group.position, room = T.run.room.parlour, i = boss.fight.index;
        if (boss.arm) { // the General
            const off = new THREE.Vector3().subVectors(p, g).setY(0).normalize().add(new THREE.Vector3(-20, 0, -150).sub(g).setY(0).normalize()).normalize(), carrying = room.golden.some(o => o.held);
            if (i === 0) { face = boss.arm.at; to.copy(g).addScaledVector(off, 260).setY(F + 230); } else if (i === 1 && !carrying) { to.copy(goal).setY(goal.y + 40); }
            else if (i === 1) { const m = boss.mouth(new THREE.Vector3()), a = boss.unit.group.rotation.y; to.set(m.x + Math.sin(a) * (boss.now.open > 0.5 ? 12 : 80), m.y + 42, m.z + Math.cos(a) * (boss.now.open > 0.5 ? 12 : 80)); } else { const a = boss.unit.group.rotation.y; to.set(g.x + Math.sin(a) * 200, F + 215, g.z + Math.cos(a) * 200); face = boss.mouth(new THREE.Vector3()); }
        } else if (boss.mirrors) { // the dancer: her mirrors from a distance, then right over her, the key, and the lid
            if (i === 0) { const m = boss.mirrors.filter(o => o.alive).sort((a, b) => b.back - a.back)[0]; if (m) { face = m.back > 0.5 ? m.at : null; to.copy(g).add(new THREE.Vector3().subVectors(p, g).setY(0).normalize().multiplyScalar(210)).setY(g.y + 70); } }
            else if (i === 1) to.copy(g).setY(g.y + 148);
            else if (i === 2) { if (!room.stage.key.held) to.copy(goal).setY(room.stage.key.at.y + 44); }
            else if (boss.now.holding) { const h = room.stage.box.group.position; to.set(h.x, F + 208, h.z); } else if (boss.now.mode === 'lid') to.copy(boss.now.ring).setY(boss.now.ring.y + 47);
        } else if (i === 1) { // the cat on the table
            const tub = room.tub; if (room.fill < 0.25 || (room.fill < 0.95 && flat(p, tub) < 90)) to.copy(tub); else { to.copy(g).setY(g.y + 165); drop = flat(rope.end, g) < 40; }
        } else if (!room.yarn.held) to.copy(goal).setY(room.yarn.at.y + 48);
        else if (i && boss.now.lured && flat(p, g) > 190) to.copy(p).setY(F + 125);
        else if (!boss.now.lured) (i ? (g.z < -120 ? to.set(-525, 0, -90) : to.copy(boss.basket)) : to.set(150, 0, 60)).sub(g).setY(0).setLength(150).add(g).setY(g.y + 150);
        else if (i === 0) { const a = Math.atan2(p.x - 150, p.z - 60) + 0.9; to.set(150 + Math.sin(a) * 210, F + 125, 60 + Math.cos(a) * 190); } else if (p.z < 0 && p.x > -490) to.set(-525, F + 125, -90); else to.copy(boss.basket).setY(F + 125).setX(-535);
        return drop;
    }
    let wait = 0, idle = 0, back = 0; const was = p.clone(), out = new THREE.Vector3();
    for (let n = 0; n < limit * 60 && !T.run.done && T.run.task < tasks; n++) {
        const now = `${T.run.task}.${T.boss()?.fight?.index ?? 0}`; if (now !== phase) { phase = now; log.push([now, Math.round(T.run.t)]); }
        if (state._playerDown) { for (const a of ACTIONS) keys[a] = false; simulate(1); hp = state.planeHP; continue; }
        if ((wait -= 1 / 60) <= 0) {
            wait = react; const drop = plan();
            // Under a shelf or against the chimney it gets no further: back out into the room, up, and over from above
            idle = p.distanceTo(was) < 14 ? idle + react : 0; if (!idle) was.copy(p);
            if (idle > 3 && (flat(p, to) > 12 || Math.abs(p.y - to.y) > 60) && !T.boss() && !back) { back = 1; const room = Math.hypot(p.x, p.z); out.copy(p); if (room > 170) out.multiplyScalar((room - 170) / room); else out.set(p.x, 0, p.z - 190); out.y = p.y + (heli.landed ? 16 : 0); }
            const above = Math.max(CRUISE, to.y + 12);
            if (back === 1 && flat(p, out) < 25) { back = 2; out.y = above; } if (back === 2 && Math.abs(p.y - above) < 12) back = 3; if (back === 3 && flat(p, to) < 12) back = 0;
            if (back) { if (back === 3) out.copy(to).setY(above); to.copy(out); over = false; }
            const direct = !!back || flat(p, to) < 12 || clear(p, to); if (!direct && flat(p, to) > 34) over = true; if (direct) over = false;
            const ty = over && flat(p, to) > 30 ? Math.max(CRUISE, to.y) : to.y, low = over && p.y < CRUISE - 40 && !clear(p, to.clone().setY(p.y)); const roof = low && S.hit(p.x, p.y + 40, p.z, 14, 0); const s = Math.sin(heli.heading), c = Math.cos(heli.heading), dx = roof ? aside - p.x : low ? 0 : to.x - p.x, dz = roof ? -130 - p.z : low ? 0 : to.z - p.z, d = Math.hypot(dx, dz), v = Math.min(1.4, d * 0.022), wx = d ? dx / d * v : 0, wz = d ? dz / d * v : 0;
            held('throttleUp', 'throttleDown', wx * s + wz * c, heli.vel.x * s + heli.vel.z * c); held('rollRight', 'rollLeft', -wx * c + wz * s, -heli.vel.x * c + heli.vel.z * s); held('pitchUp', 'pitchDown', Math.max(-0.75, Math.min(0.75, ((roof ? p.y : ty) - p.y) * 0.03)), heli.vel.y, 0.05); if (ty < p.y && flat(p, to) < 30 && S.hit(p.x, p.y - 10, p.z, 4, 0)) keys.pitchUp = false;
            const look = face ?? (d > 60 ? to : null), off = look ? Math.atan2(Math.sin(Math.atan2(look.x - p.x, look.z - p.z) - heli.heading), Math.cos(Math.atan2(look.x - p.x, look.z - p.z) - heli.heading)) : 0; keys.yawLeft = off > 0.1; keys.yawRight = off < -0.1; keys.fire = !!face && Math.abs(off) < 0.3;
            if (drop) heli.release?.();
        }
        simulate(1); if (state.planeHP < hp) damage += hp - state.planeHP; hp = state.planeHP;
        if (heli.vel.length() < 0.02) still++;
    }
    for (const a of ACTIONS) keys[a] = false;
    return { done: T.run.done || T.run.task >= tasks, task: T.run.task, stars: T.result().stars, points: T.result().points, times: T.run.times.map(t => Math.round(t)), crashes: T.run.crashes, boss: T.boss() ? [T.boss().unit.hp, T.boss().fight?.index, T.boss().fight?.count] : null, damage: Math.round(damage), still: Math.round(still / 60), log, at: p.toArray().map(Math.round), to: to.toArray().map(Math.round), note: T.run.done ? '' : T.stage().note?.(), shots: enemyBullets.length };
}
