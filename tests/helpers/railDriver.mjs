/**
 * A scripted driver for the cellar railway (src/toybox/rooms/railway.js), run inside the page: it holds the keys a player has, by the
 * head of the co-pilot (src/toybox/hints/railway.js), and steps the real simulation.
 *
 *   await page.evaluate(driveTrain, { limit, only, until, idle })   → { done, points, stars, times, bumps, log }
 *     limit  seconds to give up after · only  stop when this stage (0, 1, …) is over · until  a phase of the boss to stop at
 *     idle   true: it never touches the key while somebody is after it (the mice get their wagon)
 */
export async function driveTrain({ limit = 500, only = 99, until = 99, idle = false, debug = 0 } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig, train }, hints] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/train.js', 'toybox/hints/railway.js'].map(m => import(`/src/${m}`)));
    const log = []; let bumped = T.run.room.rail?.bumps ?? 0, now = 0, was = '', mouse = '', pressed = 0, presses = 0;
    for (const end = limit * 60; now < end && !T.run.done && T.run.task <= only && !((T.boss()?.fight.index ?? -1) >= until); now++) {
        const kind = T.list[T.run.task].kind, h = hints.default[kind]({ stage: T.stage(), run: T.run }) ?? { speed: 0 }, at = `${T.run.task}.${T.boss()?.fight.index ?? 0}.${T.boss()?.now.mode ?? ''}`;
        if (at !== was) { was = at; log.push(`${(now / 60).toFixed(1)}s ${at}`); }
        const g = train.foot(h.speed); keys.throttleUp = g > 0.5; keys.throttleDown = g < -0.5; pressed--; if (h.ready && pressed < -10 && !(idle && rig.pick?.why === 'chaser')) { pressed = 3; presses++; } keys.fire = pressed > 0;
        if (debug && now % debug === 0) log.push([Math.round(now / 60), rig.train.track.id, Math.round(rig.train.s), +rig.v.toFixed(2), T.stage().note?.(), T.run.room.rail.late.train.track.id, Math.round(T.run.room.rail.late.train.s), +T.run.room.rail.late.v.toFixed(1), rig.pick && `${rig.pick.node.id}:${rig.pick.why}`].join(' '));
        simulate(1); if (T.run.room.rail.bumps > bumped) { bumped++; log.push(`${(now / 60).toFixed(1)}s BUMP ${rig.train.track.id} ${Math.round(rig.train.s)} v${rig.v.toFixed(1)} · ${T.run.room.rail.late.train.track.id} ${Math.round(T.run.room.rail.late.train.s)}`); } const mice = T.run.room.rail.mice.mode; if (mice !== mouse) { mouse = mice; log.push(`${(now / 60).toFixed(1)}s mice ${mice}`); } if (now % 600 === 0) await new Promise(r => setTimeout(r));
    }
    keys.throttleUp = keys.throttleDown = keys.fire = false; const r = T.result();
    return { done: T.run.done, points: r.points, stars: r.stars, times: T.run.times.map(s => Math.round(s)), bumps: T.run.room.rail.bumps, presses, wagons: rig.cars.map(c => c.kind), log };
}
