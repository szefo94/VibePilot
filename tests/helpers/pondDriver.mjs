/**
 * A scripted driver for the frozen pond (src/toybox/rooms/pond.js), run inside the page: it holds the keys a player has, by the head of the co-pilot
 * (src/toybox/hints/pond.js), and steps the real simulation.
 *
 *   await page.evaluate(drivePond, { limit, only, until, debug })   → { done, points, stars, times, hits, log }
 *     limit  seconds to give up after · only  stop when this stage (0, 1, …) is over · until  a phase of the boss to stop at
 */
export async function drivePond({ limit = 400, only = 99, until = 99, debug = 0 } = {}) {
    const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig }, hints] = await Promise.all(['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/hovercraft.js', 'toybox/hints/pond.js'].map(m => import(`/src/${m}`)));
    const log = []; let now = 0, was = ''; const owed = { f: 0, t: 0, s: 0 }, site = () => T.run.room.site;
    // A key is down or up: what the helm asks for in halves is pressed half of the time
    const press = (name, want, plus, minus) => { owed[name] = Math.max(-1.5, Math.min(1.5, owed[name] + want)); keys[plus] = owed[name] > 0.5; keys[minus] = owed[name] < -0.5; if (keys[plus]) owed[name] -= 1; if (keys[minus]) owed[name] += 1; };
    for (const end = limit * 60; now < end && !T.run.done && T.run.task <= only && !((T.boss()?.fight.index ?? -1) >= until); now++) {
        const kind = T.list[T.run.task].kind, h = hints.default[kind]({ stage: T.stage(), run: T.run }), t = rig.t, helm = h?.helm ?? { forward: 0, turn: 0, strafe: 0 }, b = T.boss()?.now, at = `${T.run.task}.${T.boss()?.fight.index ?? 0}.${b ? `${b.mode}${T.boss().fight.index === 0 ? b.bonked : ''}` : T.stage().count?.()}`;
        if (at !== was) { was = at; log.push(`${(now / 60).toFixed(1)}s ${at}`); }
        press('f', helm.forward, 'throttleUp', 'throttleDown'); press('t', helm.turn, 'yawRight', 'yawLeft'); press('s', helm.strafe, 'rollRight', 'rollLeft'); keys.fire = h?.act === 'fire';
        if (debug && now % debug === 0) log.push([(now / 60).toFixed(1), Math.round(t.x), Math.round(t.z), `h${t.heading.toFixed(1)}`, `v${Math.hypot(t.vx, t.vz).toFixed(1)}`, keys.fire ? 'BLOWS' : '', `to ${Math.round(h?.to?.x)},${Math.round(h?.to?.z)}`, T.run.task === 1 ? `puck ${Math.round(site().puck.x)},${Math.round(site().puck.z)} ${site().flock.map(o => `${Math.round(o.x)},${Math.round(o.z)}${o.stands ? '' : '!'}`).join(' ')}` : b ? `${b.mode} ${Math.round(b.x)},${Math.round(b.z)} ring ${Math.round(b.ring.x)},${Math.round(b.ring.z)} air ${b.air.toFixed(0)} turns ${b.turns.toFixed(2)}` : '', T.stage().note?.()].join(' '));
        simulate(1); if (now % 600 === 0) await new Promise(r => setTimeout(r));
    }
    for (const k of ['throttleUp', 'throttleDown', 'yawLeft', 'yawRight', 'rollLeft', 'rollRight', 'fire']) keys[k] = false; const r = T.result();
    return { done: T.run.done, points: r.points, stars: r.stars, times: T.run.times.map(s => Math.round(s)), hits: site().hits, unstuck: site().unstuck, log };
}
