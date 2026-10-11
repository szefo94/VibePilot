// Shared test worlds (no sockets, no browser): used by tests/mp-sim.mjs and tests/sim-bench.mjs.
//   hillyWorld()     a RoomWorld stand-in for the islands: two hilly islets, open sea, optionally an enemy base
//   bedroomWorld()   the bedroom's real authored world (server/world.mjs createAuthoredWorld over ARENAS.bedroom)
import { Vector3 } from '../../three.module.min.js';
import { TERRAIN_SAMPLING, heightAt } from '../../src/sim/heightField.js';
import { waterLevel } from '../../src/config.js';
import { ARENAS } from '../../src/net/arena.js';
import { createAuthoredWorld, createUnitTable } from '../../server/world.mjs';

/** Where the optional enemy base stands (hillyWorld({ cluster: true })): four hostile ground units within 250 of each other, on the sea east of Red's islet. */
export const CLUSTER = Object.freeze({ x: 300, z: -300, ids: Object.freeze(['g0', 'g1', 'g2', 'g3']) });

/**
 * A RoomWorld stand-in: two hilly islets under the team spawns (peaks ≈ y 21), open sea around the flag.
 * `cluster`: also an enemy base of four hostile ground units (CLUSTER) with the server's unit table over them (unit(n),
 * canDamage, damageUnit — server/world.mjs createUnitTable), for the co-op ground objective. Without it the world has no
 * units, as every earlier test has it.
 */
export function hillyWorld({ cluster = false } = {}) {
    const { cell } = TERRAIN_SAMPLING, nx = 84, nz = 84;
    const islet = (x0, z0) => {
        const h = new Float32Array(nx * nz);
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
            const x = x0 + i * cell, z = z0 + j * cell;
            h[j * nx + i] = Math.max(0, 35 + 35 * Math.sin(x / 140) * Math.cos(z / 160));
        }
        return { x0, z0, nx, nz, h };
    };
    const fields = [islet(-500, -1500), islet(-500, 504)];
    const world = {
        ready: true, fields, units: [],
        heightAt: (x, z) => heightAt(fields, x, z),
        pickups: { collectibles: [new Vector3(300, 20, -300), new Vector3(-300, 30, 300)], markers: [new Vector3(0, 60, 400)] },
    };
    if (cluster) {
        const at = [[0, 0], [90, 20], [-60, 80], [40, -110]]; // all within 250 of the first
        const onSurface = (x, z) => new Vector3(x, Math.max(world.heightAt(x, z), waterLevel), z); // where a bomb bursts: a unit in mid-air is out of its reach
        world.units = CLUSTER.ids.map((n, i) => ({ n, kind: 'tank', position: onSurface(CLUSTER.x + at[i][0], CLUSTER.z + at[i][1]), r: 8, hp: 60, maxHp: 60, xp: 50,
            hostile: true, bombOnly: false, protector: null, air: false }));
        Object.assign(world, createUnitTable(world.units));
    }
    return world;
}

/**
 * The bedroom's world as the server builds it: the authored arena row, its solids and its fan — no stand-in, the real
 * data. `epochAt`: epoch ms at the sim clock's zero (0 by default, so a test that drives the clock fixes the fan's angle).
 */
export function bedroomWorld({ epochAt = 0 } = {}) {
    return createAuthoredWorld(ARENAS.bedroom, { epochAt });
}
