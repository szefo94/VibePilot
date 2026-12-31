// The nitro's rules as numbers (src/sim/nitro.js), without a browser.
//   node tests/nitro.mjs       (part of npm run test:sim)
import { NITRO, createNitro, stepNitro } from '../src/sim/nitro.js';
import { cleanControls } from '../src/controls/schema.js';

let failures = 0; const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
/** Hold or let go for so many seconds → how many of them it burnt. */
const run = (n, seconds, held, dt = 1) => { let on = 0; for (let t = 0; t < seconds * 60; t += dt) { stepNitro(n, dt, held); if (n.on) on += dt; } return on / 60; };
const near = (a, b, by) => Math.abs(a - b) <= by;

for (const dt of [1, 0.5]) {
    const n = createNitro(), burnt = run(n, 30, true, dt);
    check(`held for good it burns once and does not come back (step ${dt})`, near(burnt, NITRO.burn, 0.1) && n.out && n.charge === 1, { burnt, n });
}
const n = createNitro(); check('lighting it is told once, and so is its end', stepNitro(n, 1, true) === 'lit' && stepNitro(n, 1, true) === null && Array.from({ length: 300 }, () => stepNitro(n, 1, true)).filter(Boolean).join() === 'out');
n.charge = 0; n.wait = NITRO.wait * 60; run(n, NITRO.wait + NITRO.refill * NITRO.relight * 0.6, false); check('burnt out it does not light at once', stepNitro(n, 1, true) === null && !n.on && n.out, n);
run(n, NITRO.refill * NITRO.relight, false); check('… but with some of it back it does', stepNitro(n, 1, true) === 'lit', n);
const full = createNitro(); run(full, 30, true); full.charge = 0; full.wait = NITRO.wait * 60; run(full, NITRO.refill, false); const almost = full.charge; run(full, NITRO.wait + 0.1, false);
check('it fills slowly', almost < 1 && full.charge === 1, [almost, full.charge]);
const half = createNitro(); run(half, 1, true); const left = half.charge; run(half, NITRO.wait * 0.9, false); check('let go early the rest is kept, and it waits before it fills', left > 0.6 && half.charge === left && !half.out && stepNitro(half, 1, true) === 'lit', half);
const share = NITRO.burn / (NITRO.burn + NITRO.wait + NITRO.refill); check('used all the time it burns a small part of it', share < 0.25, share);
const push = createNitro(); run(push, 0.5, true); const up = push.power; run(push, 3, false); check('the push comes quickly and dies away', up > 0.95 && push.power < 0.01, [up, push.power]);
// Pad buttons that were stored before there was nitro
const stored = buttons => cleanControls({ pad: { steam: { buttons } } }).pad.steam.buttons.nitro.join();
check('old pad buttons: nitro takes a free one, and an emptied one stays empty', stored({ fire: [7] }) === '1' && stored({ fire: [7], bomb: [0, 1] }) === '6' && stored({ bomb: [1], missile: [6], mute: [10] }) === '' && stored({ nitro: [] }) === '', [stored({ fire: [7] }), stored({ bomb: [0, 1] })]);

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
