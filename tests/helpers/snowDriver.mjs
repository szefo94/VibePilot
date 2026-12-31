/**
 * A scripted driver for the snowed-in estate (src/toybox/rooms/snow.js), run inside the page: it holds the keys a player has, by the
 * head of the co-pilot (src/toybox/hints/snow.js), and steps the real simulation.
 *
 *   await page.evaluate(driveSnow, { limit, only, until, debug })   → { done, points, stars, times, hits, ring, log }
 *     limit  seconds to give up after · only  stop when this stage (0, 1, …) is over · until  a phase of the boss to stop at
 */
export async function driveSnow({ limit = 400, only = 99, until = 99, debug = 0 } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig }, hints] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/plough.js', 'toybox/hints/snow.js'].map(m => import(`/src/${m}`)));
    const { wheelKeys } = await import('/tests/helpers/wheels.js'), { vehicle } = await import('/src/player/vehicle.js');
    const log = [], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let now = 0, was = '', pressed = 0, mark = [0, 0], still = 0, back = 0, turn = 1; const est = () => T.run.room.estate;
    for (const end = limit * 60; now < end && !T.run.done && T.run.task <= only && !((T.boss()?.fight.index ?? -1) >= until); now++) {
        const kind = T.list[T.run.task].kind, h = hints.default[kind]({ stage: T.stage(), run: T.run }), t = rig.t, at = `${T.run.task}.${T.boss()?.fight.index ?? 0}.${T.boss()?.now.mode ?? (est().gritter.free ? 'free' : '')}`;
        if (at !== was) { was = at; log.push(`${(now / 60).toFixed(1)}s ${at}`); }
        const dx = (h?.to.x ?? t.x) - t.x, dz = (h?.to.z ?? t.z) - t.z, d = Math.hypot(dx, dz), off = wrap(Math.atan2(dx, dz) - t.heading), on = h && d > h.near;
        if (now % 80 === 0) { still = on && Math.hypot(t.x - mark[0], t.z - mark[1]) < 8 ? still + 1 : 0; mark = [t.x, t.z]; if (still) { back = 45; turn = -turn; log.push(`${(now / 60).toFixed(1)}s stuck ${Math.round(t.x)} ${Math.round(t.z)}`); } } back--;
        keys.throttleUp = on && back <= 0; keys.throttleDown = back > 0; keys.yawLeft = back > 0 ? turn > 0 : on && off > 0.06; keys.yawRight = back > 0 ? turn < 0 : on && off < -0.06; if (on && Math.abs(off) > 1.3 && back <= 0) keys.throttleUp = now % 3 > 0;
        wheelKeys(keys, t, vehicle().gear, { on, off, d, heads: h?.heads, near: h?.near, rear: h?.rear, back, turn });
        const side = h?.side ?? 0; keys.rollLeft = side - rig.side < -0.3; keys.rollRight = side - rig.side > 0.3; pressed--; if (h?.act === 'fire' && pressed < -8) pressed = 3; keys.fire = pressed > 0;
        if (debug && now % debug === 0) log.push([(now / 60).toFixed(1), Math.round(t.x), Math.round(t.z), `v${t.v.toFixed(1)}`, `s${rig.side.toFixed(1)}`, rig.down ? `f${rig.front.toFixed(0)}` : 'up', T.stage().count?.(), T.stage().note?.()].join(' '));
        simulate(1); if (now % 600 === 0) await new Promise(r => setTimeout(r));
    }
    for (const k of ['throttleUp', 'throttleDown', 'yawLeft', 'yawRight', 'rollLeft', 'rollRight', 'fire']) keys[k] = false; const r = T.result();
    return { done: T.run.done, points: r.points, stars: r.stars, times: T.run.times.map(s => Math.round(s)), hits: est().hits, ring: Math.round(est().onRing() * 100), log };
}
