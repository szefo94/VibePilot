/**
 * Flies a Toybox mission as a small child would with the co-pilot on (src/player/copilot): SPACE held down, and nothing else.
 * Run inside the page, whose own loop has to be on hold.
 *
 *   await page.evaluate(oneKey, { limit, stage })   → { done, stars, points, times, crashes, losses, reached: [stage, boss phase], at, goal, act, log }
 *     story   go on after the mission, through the chapter's hidden way (`searched`: the seconds it took, null: not found)
 *     limit   seconds of one stage to give up after · skip: go on to the next stage then, and note it in `gaveUp`
 */
export async function oneKey({ limit = 240, skip = false, total = 2400, trace = 0, story = false } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { state }, { plane }, { keys }, { plan }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'state.js', 'player/plane.js', 'input.js', 'player/copilot/plan.js'].map(m => import(`/src/${m}`)));
    const gaveUp = [], log = [], spots = [], xyz = v => v && [v.x, v.y, v.z].map(Math.round); let phase = '', stop = false, since = 0, worst = 0;
    keys.fire = true;
    for (let n = 0; n < total * 60 && !T.run.done && !stop; n++) {
        const t0 = performance.now(); simulate(1); worst = Math.max(worst, performance.now() - t0);
        const now = `${T.run.task}.${T.boss()?.fight?.index ?? 0}`; if (now !== phase) { phase = now; log.push([now, Math.round(T.run.t)]); since = T.run.t; }
        if (trace && n % trace === 0) spots.push([Math.round(T.run.t), ...xyz(plane.position), xyz(plan.to), plan.act?.action, plan.seen, plan.foe && xyz(plan.at), Math.round(T.boss()?.unit.hp ?? T.units().reduce((a, u) => a + Math.max(0, u.hp), 0))].flat(0));
        if (T.run.t - since > limit) {
            gaveUp.push({ stage: now, kind: T.list[T.run.task].kind, id: T.list[T.run.task].id, count: T.stage()?.count?.() ?? '', note: T.stage()?.note?.() ?? '', at: xyz(plane.position), goal: xyz(T.goal()), to: xyz(plan.to), aim: plan.foe && xyz(plan.at), seen: plan.seen, act: plan.act, fight: T.stage()?.fight?.(), hp: T.boss()?.unit.hp, units: T.units().filter(u => u.hp > 0).length });
            if (!skip) stop = true; else T.skip();
            since = T.run.t;
        }
    }
    let searched = null; if (story && T.run.done) for (let n = 0; n < limit * 60 && !state.isGameOver; n++) { simulate(1); if (state.isGameOver) searched = Math.round(n / 60); }
    keys.fire = false; const r = T.result();
    return { done: T.run.done, ...(story ? { searched } : {}), stars: r.stars, points: r.points, times: T.run.times.map(Math.round), crashes: T.run.crashes, losses: T.run.losses, hp: Math.round(state.planeHP), worst: Math.round(worst), gaveUp, log, spots };
}
