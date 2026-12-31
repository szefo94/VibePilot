/**
 * A scripted driver for the pastry board (src/toybox/rooms/pastry.js), run inside the page: it holds the keys a player has, by the head of the co-pilot
 * (src/toybox/hints/pastry.js), and steps the real simulation.
 *
 *   await page.evaluate(drivePastry, { limit, only, until, debug })   → { done, points, stars, times, hits, men, merged, log }
 *     limit  seconds to give up after · only  stop when this stage (0, 1, …) is over · until  a phase of the boss to stop at
 */
export async function drivePastry({ limit = 400, only = 99, until = 99, debug = 0 } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig }, hints, W] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/roller.js', 'toybox/hints/pastry.js', 'combat/weapons.js'].map(m => import(`/src/${m}`)));
    const { wheelKeys } = await import('/tests/helpers/wheels.js'), { vehicle } = await import('/src/player/vehicle.js');
    const log = [], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let now = 0, was = '', tapped = 0, mark = [0, 0], still = 0, back = 0, turn = 1, left = 0; const site = () => T.run.room.site;
    for (const end = limit * 60; now < end && !T.run.done && T.run.task <= only && !((T.boss()?.fight.index ?? -1) >= until); now++) {
        const kind = T.list[T.run.task].kind, h = hints.default[kind]({ stage: T.stage(), run: T.run }), t = rig.t, at = `${T.run.task}.${T.boss()?.fight.index ?? 0}.${T.boss()?.now.mode ?? (T.run.task ? T.stage().count?.() : '')}`;
        if (at !== was) { was = at; log.push(`${(now / 60).toFixed(1)}s ${at}`); } if (T.run.task === 0) left = T.stage().share?.() ?? left;
        const dx = (h?.to?.x ?? t.x) - t.x, dz = (h?.to?.z ?? t.z) - t.z, d = Math.hypot(dx, dz), off = wrap(Math.atan2(dx, dz) - t.heading), on = h?.to && d > h.near;
        if (now % 90 === 0) { still = on && Math.hypot(t.x - mark[0], t.z - mark[1]) < 6 ? still + 1 : 0; mark = [t.x, t.z]; if (still > 1) { back = 45; turn = -turn; still = 0; log.push(`${(now / 60).toFixed(1)}s stuck ${Math.round(t.x)} ${Math.round(t.z)}`); } } back--;
        const run = on && (Math.abs(off) < 0.7 || now % 3 > 0 && d > 40); keys.throttleUp = back <= 0 && run; keys.throttleDown = back > 0; keys.yawLeft = back > 0 ? turn > 0 : on && off > 0.05; keys.yawRight = back > 0 ? turn < 0 : on && off < -0.05;
        wheelKeys(keys, t, vehicle().gear, { on, off, d, heads: h?.heads, near: h?.near, back, turn });
        tapped--; if (h?.act === 'missile' && tapped <= 0) { tapped = 20; W.tryFireMissile(); } keys.fire = !!h?.dust;
        if (debug && now % debug === 0) log.push([(now / 60).toFixed(1), Math.round(t.x), Math.round(t.z), `h${t.heading.toFixed(1)}`, `v${t.v.toFixed(1)}`, rig.heavy ? 'HEAVY' : '', `f${rig.flour.toFixed(2)}`, `to ${Math.round(h?.to?.x)},${Math.round(h?.to?.z)}`, T.boss()?.now.parts.map(p => `[${Math.round(p.x)},${Math.round(p.z)} s${p.s.toFixed(2)} f${p.flat.toFixed(2)}${p.press ? ' P' : ''}${p.held ? ' H' : ''}]`).join(' ') ?? '', T.stage().count?.(), T.stage().note?.()].join(' '));
        simulate(1); if (now % 600 === 0) await new Promise(r => setTimeout(r));
    }
    for (const k of ['throttleUp', 'throttleDown', 'yawLeft', 'yawRight', 'fire']) keys[k] = false; const r = T.result();
    return { done: T.run.done, points: r.points, stars: r.stars, times: T.run.times.map(s => Math.round(s)), hits: site().hits, men: site().good().length, merged: T.boss()?.now.melts ?? 0, share: left, log };
}
