// The pace of the bosses' attacks (src/sim/bossPace.js) as numbers, without a browser.
//   node tests/boss-pace.mjs       (part of npm run test:sim)
import { between } from '../src/sim/bossPace.js';

let failures = 0; const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const all = Array.from({ length: 400 }, (_, i) => i + 1);

check('nobody attacks more often than every 1.6 seconds', all.every(n => between(n) >= 96));
check('nobody gets faster, and who takes his time keeps it', all.every(n => between(n) >= n) && [160, 200, 330].every(n => between(n) === n));
check('who was faster still is', all.every(n => between(n + 1) > between(n)));
check('winding up counts as part of the round', between(28, 57) + 57 === between(85) && between(62, 48) + 48 === between(110) && between(150, 48) === 150);
console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
