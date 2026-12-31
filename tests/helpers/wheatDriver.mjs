/**
 * A scripted driver for the field on fire (src/toybox/rooms/wheat.js), run inside the page: it holds the keys a player has, by the head of the
 * co-pilot (src/toybox/hints/wheat.js), and steps the real simulation.
 *
 *   await page.evaluate(driveWheat, { limit, only, until, debug })   → { done, points, stars, times, losses, saved, hits, log }
 *     limit  seconds to give up after · only  stop when this stage (0, 1, …) is over · until  a phase of the boss to stop at
 */
export async function driveWheat({ limit = 480, only = 99, until = 99, debug = 0 } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig: farm }, { rig: shovel }, { rig: truck }, hints, W, { front }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/farm.js', 'player/vehicles/excavator.js', 'player/vehicles/firetruck.js', 'toybox/hints/wheat.js', 'combat/weapons.js', 'toybox/rooms/wheatPlay.js'].map(m => import(`/src/${m}`)));
    const { wheelKeys } = await import('/tests/helpers/wheels.js'), { vehicle } = await import('/src/player/vehicle.js');
    const log = [], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let now = 0, was = '', pressed = 0, mark = [0, 0], still = 0, back = 0, turn = 1; const site = () => T.run.room.site;
    for (const end = limit * 60; now < end && !T.run.done && T.run.task <= only && !((T.boss()?.fight.index ?? -1) >= until); now++) {
        const rig = { excavator: shovel, firetruck: truck }[site().rides] ?? farm, kind = T.list[T.run.task].kind, h = hints.default[kind]({ stage: T.stage(), run: T.run }), t = rig.t, at = `${T.run.task}.${T.boss()?.fight.index ?? 0}.${T.boss()?.now.mode ?? site().rides}`;
        if (at !== was) { was = at; log.push(`${(now / 60).toFixed(1)}s ${at}`); }
        const dx = (h?.to?.x ?? t.x) - t.x, dz = (h?.to?.z ?? t.z) - t.z, d = Math.hypot(dx, dz), off = wrap(Math.atan2(dx, dz) - t.heading), on = h?.to && d > h.near, rear = on && d < 90 && Math.abs(off) > 1.9, o = rear ? wrap(off + Math.PI) : off; // (a short way back is driven backwards)
        if (now % 80 === 0) { still = on && Math.hypot(t.x - mark[0], t.z - mark[1]) < 6 ? still + 1 : 0; mark = [t.x, t.z]; if (still > 1) { back = 45; turn = -turn; still = 0; log.push(`${(now / 60).toFixed(1)}s stuck ${Math.round(t.x)} ${Math.round(t.z)}`); } } back--;
        const run = on && (Math.abs(o) < 0.6 || d > 70 && now % 3 > 0); keys.throttleUp = back <= 0 && run && !rear; keys.throttleDown = back > 0 || back <= 0 && run && rear; keys.yawLeft = back > 0 ? turn > 0 : on && o > 0.06; keys.yawRight = back > 0 ? turn < 0 : on && o < -0.06;
        wheelKeys(keys, t, vehicle().gear, { on, off, d, heads: h?.heads, near: h?.near, rear: true, back, turn });
        const arm = h?.arm, a = arm ? wrap(Math.atan2(arm.x - t.x, arm.z - t.z) - t.heading - rig.cab) : 0, r = arm ? Math.hypot(arm.x - t.x, arm.z - t.z) - rig.reach : 0; keys.rollLeft = a > 0.05; keys.rollRight = a < -0.05; keys.pitchUp = r > 4; keys.pitchDown = r < -4;
        pressed--; const held = rig === truck; if (h?.ready && h.act === 'fire' && (held || pressed < -12)) { pressed = 3; keys.fire = true; } if (h?.ready && h.act === 'missile' && pressed < -30) { pressed = 0; W.tryFireMissile(); } if (pressed <= 0) keys.fire = false;
        if (debug && now % debug === 0) log.push([(now / 60).toFixed(1), Math.round(t.x), Math.round(t.z), `h${t.heading.toFixed(1)}`, `W${truck.water.toFixed(2)}`, `front ${Math.round(front(site().wheat))}/${Math.round(front(site().meadow))}`, `burn${site().wheat.burning.length}/${site().meadow.burning.length}`, `to ${Math.round(h?.to?.x)},${Math.round(h?.to?.z)}`, arm ? `arm ${Math.round(arm.x)},${Math.round(arm.z)} at ${Math.round(rig.at.x)},${Math.round(rig.at.z)}` : '', h?.act, h?.ready, T.stage().count?.(), T.stage().note?.().slice(0, 40)].join(' '));
        simulate(1); if (now % 600 === 0) await new Promise(r => setTimeout(r));
    }
    for (const k of ['throttleUp', 'throttleDown', 'yawLeft', 'yawRight', 'rollLeft', 'rollRight', 'pitchUp', 'pitchDown', 'fire']) keys[k] = false; const r = T.result(), n = T.boss()?.now;
    return { done: T.run.done, points: r.points, stars: r.stars, times: T.run.times.map(s => Math.round(s)), losses: T.run.losses, saved: site().saved, hits: site().hits, fizzled: site().fizzled ?? 0, wrong: n?.wrong ?? 0, finds: n?.finds ?? 0, drinks: n?.drinks ?? 0, log };
}
