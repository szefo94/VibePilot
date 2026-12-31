/**
 * A scripted driver for the harvest in Roztocze (src/toybox/rooms/roztocze.js), run inside the page: it holds the keys a player has, by the head of
 * the co-pilot (src/toybox/hints/roztocze.js), and steps the real simulation.
 *
 *   await page.evaluate(driveRoztocze, { limit, only, round, fork, debug })   → { done, points, stars, times, bales, loaded, stuck, log }
 *     limit  seconds to give up after · only  stop when this stage (0, 1, 2) is over · round, fork  big bales, and loading with the tractor
 */
export async function driveRoztocze({ limit = 480, only = 99, round = false, fork = false, debug = 0 } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig: farm }, { rig: arm, armTo }, hints, W, { vehicle }] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/farm.js', 'player/vehicles/cyclops.js', 'toybox/hints/roztocze.js', 'combat/weapons.js', 'player/vehicle.js'].map(m => import(`/src/${m}`)));
    const { wheelKeys } = await import('/tests/helpers/wheels.js'); Object.assign(hints.taste, { round, fork });
    const log = [], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let now = 0, was = '', pressed = 0, mark = [0, 0], still = 0, back = 0, turn = 1, stuck = 0, tale = '', idle = 0; const site = () => T.run.room.site;
    for (const end = limit * 60; now < end && !T.run.done && T.run.task <= only; now++) {
        const kind = T.list[T.run.task].kind, h = hints.default[kind]({ stage: T.stage(), run: T.run }), iron = site().now === 'cyclops', t = (iron ? arm : farm).t, at = `${T.run.task} ${site().now}`; if (at !== was) { was = at; log.push(`${(now / 60).toFixed(1)}s ${at}`); }
        const dx = (h?.to?.x ?? t.x) - t.x, dz = (h?.to?.z ?? t.z) - t.z, d = Math.hypot(dx, dz), off = wrap(Math.atan2(dx, dz) - t.heading), on = !!h?.to && d > h.near;
        if (now % 80 === 0) { still = on && Math.hypot(t.x - mark[0], t.z - mark[1]) < 6 ? still + 1 : 0; mark = [t.x, t.z]; if (still > 1) { back = 45; turn = -turn; still = 0; stuck++; log.push(`${(now / 60).toFixed(1)}s stuck ${Math.round(t.x)} ${Math.round(t.z)}`); } } back--;
        for (const k of ['throttleUp', 'throttleDown', 'yawLeft', 'yawRight']) keys[k] = false; wheelKeys(keys, t, vehicle()?.gear, { on, off, d, heads: h?.heads, near: h?.near, rear: true, back, turn });
        const w = h?.arm && iron ? armTo(t, h.arm.x, h.arm.z) : null, a = w ? wrap(w.cab - arm.cab) : 0, r = w ? w.reach - arm.reach : 0; keys.rollLeft = a > 0.04; keys.rollRight = a < -0.04; keys.pitchUp = r > 4; keys.pitchDown = r < -4;
        pressed--; if (h?.ready && h.act === 'fire' && pressed < -12) { pressed = 3; keys.fire = true; } if (h?.ready && h.act === 'missile' && pressed < -30) { pressed = 0; W.tryFireMissile(); } if (pressed <= 0) keys.fire = false;
        if (debug && now % debug === 0) { const g = site().wagon; log.push([(now / 60).toFixed(1), Math.round(t.x), Math.round(t.z), `h${t.heading.toFixed(1)} v${t.v.toFixed(1)}`, `to ${Math.round(h?.to?.x)},${Math.round(h?.to?.z)}`, h?.act, h?.ready, `wagon ${Math.round(g.x)},${Math.round(g.z)} ${g.there}`, `held ${site().bales.held.length}`, w ? `arm ${a.toFixed(2)} ${r.toFixed(0)}` : '', T.stage().count?.()].join(' ')); }
        const told = `${T.run.task} ${T.stage().count?.()}`; idle = told === tale ? idle + 1 : 0; tale = told; if (idle > 45 * 60) { log.push(`${(now / 60).toFixed(1)}s nothing goes on: ${Math.round(t.x)} ${Math.round(t.z)} to ${JSON.stringify(h?.to)} ${h?.act} ${h?.ready} ${told}`); break; }
        simulate(1); if (now % 600 === 0) await new Promise(r => setTimeout(r));
    }
    for (const k of ['throttleUp', 'throttleDown', 'yawLeft', 'yawRight', 'rollLeft', 'rollRight', 'pitchUp', 'pitchDown', 'fire']) keys[k] = false; const r = T.result(), all = site().bales;
    return { done: T.run.done, points: r.points, stars: r.stars, times: T.run.times.map(s => Math.round(s)), bales: [all.filter(b => b.kind === 'square').length, all.filter(b => b.kind === 'round').length], loaded: all.loaded, stuck, log };
}
