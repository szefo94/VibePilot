/**
 * Fire that creeps through grass, and water that stops it: pure numbers, no scene (tests/camp.mjs).
 *
 *   createGrass({ x0, z0, nx, nz, cell }, { fuel, wind, random })   fuel(x, z) → 0 … 1, how much grows there (0: sand, stones, a floor);
 *                          wind [x, z]: how much sooner it catches down that way, as a share
 *     n, fuel, wet, fire   per cell. wet 0 … 1. fire: 0 has not burnt · above 0 frames it has been burning for · −1 burnt out
 *     at(x, z)             the cell there, or −1 · x(i), z(i) its middle
 *     light(x, z)          sets it on fire there → did it catch? Not where it is wet, bare or burnt
 *     water(x, z, r, k)    so much water on a circle: what burns goes out (it has not burnt down, it is only wet) → how many cells went out
 *     step(dt)             dt in 60 fps frames
 *     burning              the cells on fire, a list · near(x, z, r)   how many of them are in that circle
 *     nearest(x, z)        the one nearest to there, or −1
 *     damp(x, z)           how wet it is there, 0 … 1
 *     tame                 true: what is lit burns down where it is and does not spread
 *     version              goes up whenever a cell catches, goes out or burns down
 *     save(), load(s)      all of it, as it was
 *
 * A cell heats up beside others that burn, and catches when it is hot enough: so a fire has a front that moves at an even pace, faster
 * where it is wide. Wet grass has to dry first, which takes longer than the grass next to it burns: a wet strip one cell wide holds.
 */
export const GRASS = Object.freeze({ burns: 420, grows: 40, heats: 1 / 300, dries: 1 / (90 * 60), scorch: 1 / 2800, holds: 0.16 });
const TICK = 6, AROUND = [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, 0.6], [1, -1, 0.6], [-1, 1, 0.6], [1, 1, 0.6]];

export function createGrass({ x0, z0, nx, nz, cell }, { fuel = () => 1, wind = [0, 0], random = Math.random } = {}) {
    const n = nx * nz, F = new Float32Array(n), wet = new Float32Array(n), fire = new Float32Array(n), heat = new Float32Array(n), slow = new Float32Array(n);
    let owed = 0;
    const g = {
        n, nx, nz, cell, fuel: F, wet, fire, burning: [], tame: false, version: 0,
        x: i => x0 + (i % nx + 0.5) * cell, z: i => z0 + (Math.floor(i / nx) + 0.5) * cell,
        at(x, z) { const a = Math.floor((x - x0) / cell), b = Math.floor((z - z0) / cell); return a < 0 || b < 0 || a >= nx || b >= nz ? -1 : b * nx + a; },
        damp(x, z) { const i = g.at(x, z); return i < 0 ? 0 : wet[i]; },
        light(x, z) { const i = g.at(x, z); if (i < 0 || !F[i] || fire[i] !== 0 || wet[i] > GRASS.holds) return false; ignite(i); return true; },
        water(x, z, r, k) {
            let out = 0; const a0 = Math.max(0, Math.floor((x - r - x0) / cell)), a1 = Math.min(nx - 1, Math.floor((x + r - x0) / cell)), b0 = Math.max(0, Math.floor((z - r - z0) / cell)), b1 = Math.min(nz - 1, Math.floor((z + r - z0) / cell));
            for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
                const i = b * nx + a, d = Math.hypot(g.x(i) - x, g.z(i) - z); if (d > r) continue;
                wet[i] = Math.min(1, wet[i] + k * (1.25 - 0.6 * d / r)); heat[i] = 0;
                if (fire[i] > 0 && wet[i] > 0.3) { fire[i] = 0; out++; }
            }
            if (out) { g.burning = g.burning.filter(i => fire[i] > 0); g.version++; }
            return out;
        },
        step(dt) { for (owed += dt; owed >= TICK; owed -= TICK) tick(); },
        near(x, z, r) { let k = 0; for (const i of g.burning) if (Math.hypot(g.x(i) - x, g.z(i) - z) < r) k++; return k; },
        nearest(x, z) { let best = -1, low = Infinity; for (const i of g.burning) { const d = Math.hypot(g.x(i) - x, g.z(i) - z); if (d < low) { low = d; best = i; } } return best; },
        save: () => ({ wet: wet.slice(), fire: fire.slice(), heat: heat.slice() }),
        load(s) { wet.set(s.wet); fire.set(s.fire); heat.set(s.heat); g.burning = []; for (let i = 0; i < n; i++) if (fire[i] > 0) g.burning.push(i); g.version++; },
    };
    function ignite(i) { fire[i] = 0.01; heat[i] = 0; g.burning.push(i); g.version++; }
    function tick() {
        const hot = g.burning, before = hot.length; let gone = false;
        for (let k = 0; k < before; k++) {
            const i = hot[k]; fire[i] += TICK;
            if (fire[i] > GRASS.burns) { fire[i] = -1; gone = true; continue; }
            if (g.tame || fire[i] < GRASS.grows) continue;
            const a = i % nx, b = (i - a) / nx;
            for (const [da, db, share] of AROUND) {
                const c = a + da, d = b + db; if (c < 0 || d < 0 || c >= nx || d >= nz) continue;
                const j = d * nx + c; if (!F[j] || fire[j] !== 0) continue;
                if (wet[j] > 0) { wet[j] = Math.max(0, wet[j] - GRASS.scorch * share * TICK); if (wet[j] > GRASS.holds) continue; }
                heat[j] += GRASS.heats * share * TICK * F[j] * slow[j] * Math.max(0.3, 1 + da * wind[0] + db * wind[1]);
                if (heat[j] >= 1) ignite(j);
            }
        }
        if (gone) { g.burning = hot.filter(i => fire[i] > 0); g.version++; }
        const dry = GRASS.dries * TICK; for (let i = 0; i < n; i++) if (wet[i] > 0) wet[i] = Math.max(0, wet[i] - dry);
    }
    for (let i = 0; i < n; i++) { F[i] = Math.max(0, Math.min(1, fuel(g.x(i), g.z(i)))); slow[i] = 0.8 + 0.4 * random(); }
    return g;
}
