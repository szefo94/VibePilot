// Shared test worlds (no sockets, no browser): used by tests/mp-sim.mjs and tests/sim-bench.mjs.
import { Vector3 } from '../../three.module.min.js';
import { TERRAIN_SAMPLING, heightAt } from '../../src/sim/heightField.js';

/** A RoomWorld stand-in: two hilly islets under the team spawns (peaks ≈ y 21), open sea around the flag. */
export function hillyWorld() {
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
    return {
        ready: true, fields, units: [],
        heightAt: (x, z) => heightAt(fields, x, z),
        pickups: { collectibles: [new Vector3(300, 20, -300), new Vector3(-300, 30, 300)], markers: [new Vector3(0, 60, 400)] },
    };
}
