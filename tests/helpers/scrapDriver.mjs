/**
 * A scripted driver for the scrapyard (src/toybox/rooms/scrap.js), run inside the page: it holds the keys a player has, by the
 * head of the co-pilot (src/toybox/hints/scrap.js), and steps the real simulation. Nobody takes the swing out of the load for it.
 *
 *   await page.evaluate(driveScrap, { limit, only, until, debug })   → { done, points, stars, times, hits, kg, log }
 *     limit  seconds to give up after · only  stop when this stage (0, 1, …) is over · until  a phase of the boss to stop at
 */
export async function driveScrap({ limit = 400, only = 99, until = 99, debug = 0 } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig }, hints] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/crane.js', 'toybox/hints/scrap.js'].map(m => import(`/src/${m}`)));
    const { wheelKeys } = await import('/tests/helpers/wheels.js'), { vehicle } = await import('/src/player/vehicle.js');
    const log = [], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let now = 0, was = '', pressed = 0, mark = [0, 0], still = 0, back = 0, turn = 1; const site = () => T.run.room.site;
    for (const end = limit * 60; now < end && !T.run.done && T.run.task <= only && !((T.boss()?.fight.index ?? -1) >= until); now++) {
        const kind = T.list[T.run.task].kind, h = hints.default[kind]({ stage: T.stage(), run: T.run }), t = rig.t, at = `${T.run.task}.${T.boss()?.fight.index ?? 0}.${T.boss()?.now.mode ?? ''}`;
        if (at !== was) { was = at; log.push(`${(now / 60).toFixed(1)}s ${at}`); }
        const dx = (h?.to?.x ?? t.x) - t.x, dz = (h?.to?.z ?? t.z) - t.z, d = Math.hypot(dx, dz), off = wrap(Math.atan2(dx, dz) - t.heading), on = h?.to && d > h.near, rear = on && d < 90 && Math.abs(off) > 1.9, o = rear ? wrap(off + Math.PI) : off; // (a short way back is driven backwards)
        if (now % 80 === 0) { still = on && Math.hypot(t.x - mark[0], t.z - mark[1]) < 6 ? still + 1 : 0; mark = [t.x, t.z]; if (still > 1) { back = 45; turn = -turn; still = 0; log.push(`${(now / 60).toFixed(1)}s stuck ${Math.round(t.x)} ${Math.round(t.z)}`); } } back--;
        const run = on && (Math.abs(o) < 0.6 || d > 70 && now % 3 > 0); keys.throttleUp = back <= 0 && run && !rear; keys.throttleDown = back > 0 || back <= 0 && run && rear; keys.yawLeft = back > 0 ? turn > 0 : on && o > 0.06; keys.yawRight = back > 0 ? turn < 0 : on && o < -0.06;
        wheelKeys(keys, t, vehicle().gear, { on, off, d, heads: h?.heads, near: h?.near, rear: true, back, turn });
        const arm = h?.arm, a = arm ? wrap(Math.atan2(arm.x - t.x, arm.z - t.z) - t.heading - rig.cab) : 0, r = arm ? arm.y - (rig.tip.y - rig.rope) : 0; keys.rollLeft = a > 0.06; keys.rollRight = a < -0.06; keys.pitchUp = r > 5; keys.pitchDown = r < -5;
        pressed--; if (h?.ready && h.act === 'fire' && pressed < -20) { pressed = 3; keys.fire = true; } if (pressed <= 0) keys.fire = false;
        if (debug && now % debug === 0) log.push([(now / 60).toFixed(1), Math.round(t.x), Math.round(t.z), `h${t.heading.toFixed(1)}`, `v${t.v.toFixed(1)}`, `cab${rig.cab.toFixed(2)}`, `rope${rig.rope.toFixed(0)}`, `hook${Math.round(rig.hook.x)},${Math.round(rig.hook.z)},${Math.round(rig.hook.y)}`, rig.on ? 'ON' : 'off', site().held.map(q => q.kind).join('+'), `mark ${rig.mark}`, `to ${Math.round(h?.to?.x)},${Math.round(h?.to?.z)}`, arm ? `arm ${Math.round(arm.x)},${Math.round(arm.z)},${Math.round(arm.y)}` : '', h?.act, h?.ready, T.boss() ? `K ${Math.round(T.boss().now.x)},${Math.round(T.boss().now.z)}` : '', T.stage().count?.(), T.stage().note?.()].join(' '));
        simulate(1); if (now % 600 === 0) await new Promise(r => setTimeout(r));
    }
    for (const k of ['throttleUp', 'throttleDown', 'yawLeft', 'yawRight', 'rollLeft', 'rollRight', 'pitchUp', 'pitchDown', 'fire']) keys[k] = false; const r = T.result(), n = T.boss()?.now;
    return { done: T.run.done, points: r.points, stars: r.stars, times: T.run.times.map(s => Math.round(s)), kg: site().kg, cubes: rig.cubes, hits: n?.hits ?? 0, stolen: n?.stolen ?? 0, log };
}
