// Headless tests of the shared simulation code (src/sim). Plain Node, no browser and no DOM shims:
// whatever the multiplayer server imports from src/sim must load and run here as-is.
//   npm run test:sim
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ESLint } from 'eslint';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let failures = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };

// --- SIM-02: src/sim loads with no DOM shims ---
const domBefore = { document: typeof document, window: typeof window };
const { TERRAIN_SAMPLING, heightAt, sampleField } = await import('../src/sim/heightField.js');
const { groundLevel } = await import('../src/config.js');
check('noDomShims', domBefore.document === 'undefined' && domBefore.window === 'undefined' && typeof document === 'undefined' && typeof window === 'undefined', domBefore);

// --- Height field: grid points, cell midpoints, outside, overlap ---
{
    const cell = TERRAIN_SAMPLING.cell, surface = TERRAIN_SAMPLING.surface;
    // 4 × 3 synthetic field: integer heights, so every bilinear midpoint is exact in floating point
    const a = { x0: 100, z0: 200, nx: 4, nz: 3, h: new Float32Array([
        10, 20, 30, 40,
        14, 24, 34, 44,
        18, 28, 38, 60,
    ]) };
    const errs = [];
    const expect = (label, got, want) => { if (got !== want) errs.push({ label, got, want }); };
    for (let j = 0; j < a.nz; j++) for (let i = 0; i < a.nx; i++) {
        expect(`grid ${i},${j}`, heightAt([a], a.x0 + i * cell, a.z0 + j * cell), surface + a.h[j * a.nx + i]);
    }
    // midpoint of cell (0,0): lerp(lerp(10, 20, .5), lerp(14, 24, .5), .5) = lerp(15, 19, .5) = 17
    expect('mid 0,0', heightAt([a], a.x0 + cell / 2, a.z0 + cell / 2), surface + 17);
    // midpoint of cell (2,1): lerp(lerp(34, 44, .5), lerp(38, 60, .5), .5) = lerp(39, 49, .5) = 44
    expect('mid 2,1', heightAt([a], a.x0 + 2.5 * cell, a.z0 + 1.5 * cell), surface + 44);
    // a quarter into cell (1,0) along x on the first row: lerp(20, 30, .25) = 22.5
    expect('quarter 1,0', heightAt([a], a.x0 + 1.25 * cell, a.z0), surface + 22.5);
    expect('sampleField mid', sampleField(a, a.x0 + cell / 2, a.z0 + cell / 2), 17);
    expect('sampleField outside', sampleField(a, a.x0 - 0.01, a.z0), null);
    expect('outside every field', heightAt([a], 0, 0), groundLevel);
    expect('no fields', heightAt([], 5, 5), groundLevel);
    expect('beyond last column', heightAt([a], a.x0 + 3 * cell + 0.01, a.z0), groundLevel);
    // overlapping second field, lower in one place and higher in another: the higher one wins
    const b = { x0: 100, z0: 200, nx: 2, nz: 2, h: new Int16Array([5, 50, 5, 50]) };
    expect('overlap: a higher', heightAt([a, b], a.x0, a.z0), surface + 10);
    expect('overlap: b higher', heightAt([a, b], a.x0 + cell, a.z0), surface + 50);
    expect('overlap order', heightAt([b, a], a.x0 + cell, a.z0), surface + 50);
    // below the sea floor clamps to groundLevel
    const deep = { x0: 0, z0: 0, nx: 2, nz: 2, h: new Float32Array([-1000, -1000, -1000, -1000]) };
    expect('clamped to groundLevel', heightAt([deep], 6, 6), groundLevel);
    check('heightFieldSamples', errs.length === 0, errs.length ? errs : { cell, surface });
}

// --- SIM-01: the ESLint boundary on src/sim ---
{
    const eslint = new ESLint({ cwd: ROOT });
    const probePath = path.join(ROOT, 'src/sim/boundary-probe.js');
    const lint = async (code) => (await eslint.lintText(code, { filePath: probePath }))[0].messages;
    const badImport = await lint("import { scene } from '../core/scene.js';\nexport const s = scene;\n");
    const badGlobal = await lint('export const t = document.title;\n');
    const importIds = badImport.filter(m => m.severity === 2).map(m => m.ruleId);
    const globalIds = badGlobal.filter(m => m.severity === 2).map(m => m.ruleId);
    check('lintBoundaryRejects', importIds.includes('no-restricted-imports') && globalIds.includes('no-restricted-globals'), { importIds, globalIds });

    const good = await lint([
        "import { groundLevel } from '../config.js';",
        "import { Vector3 } from '../../three.module.min.js';",
        "import { mulberry32 } from './rng.js';",
        'export const ok = [groundLevel, Vector3, mulberry32];',
        '',
    ].join('\n'));
    const goodErrors = good.filter(m => m.severity === 2);
    check('lintBoundaryAllows', goodErrors.length === 0, goodErrors.map(m => `${m.ruleId}: ${m.message}`));

    const results = await eslint.lintFiles(['src/sim/**/*.js']);
    const errors = results.flatMap(r => r.messages.filter(m => m.severity === 2).map(m => `${path.relative(ROOT, r.filePath)}:${m.line} ${m.ruleId}`));
    check('simLintClean', results.length > 0 && errors.length === 0, errors.length ? errors : { files: results.length });
}

process.exit(failures ? 1 : 0);
