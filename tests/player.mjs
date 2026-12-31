// The limits of the bots that play like people (tests/helpers/player): hands, eyes, attention, practice and the figures made of a log. No browser.
import { attention, chance, fingers, known, late, noticeRate } from './helpers/player/human.js';
import { metrics } from './helpers/player/metrics.js';
import { MACHINE, PROFILES, withChanges } from './helpers/player/profiles.js';

let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass ? '' : ` ${JSON.stringify(detail)}`}`); };
const { child, teen, adult } = PROFILES, order = ['fire', 'brake', 'left', 'gas'], near = (a, b, part = 0.1) => Math.abs(a - b) <= part * b;

// Presses a minute, with somebody who would like to press all the time
for (const p of [child, teen, adult]) { const h = fingers(p, order); for (let i = 0; i < 3600; i++) h.step(new Set(i % 2 ? ['fire'] : []), 1); check(`${p.name}: no more than ${p.apm} presses a minute`, h.presses <= p.apm * 1.1 + 4 && h.presses > p.apm * 0.9, h.presses); }
{ const h = fingers(child, order); h.step(new Set(order), 1); check('a child holds one key beside the mouse button', h.down.size === 2 && h.down.has('fire') && h.down.has('brake'), [...h.down]);
    h.step(new Set(['gas']), 1); check('letting go is free, and makes room for the next key', h.down.size === 1 && h.down.has('gas'), [...h.down]); }
{ const l = late(12); let first = null; for (let t = 0; t < 40; t++) { const v = l(t, t >= 10 ? 'new' : 'old'); if (v === 'new' && first === null) first = t; } check('a wish arrives as late as the hand is', first === 22, first); }
// Reaction times keep their middle, and are skewed to the slow side
{ const luck = chance(3), list = Array.from({ length: 4001 }, () => luck.time(child.react)).sort((a, b) => a - b), at = k => list[Math.floor(k * 4000)]; check('reaction times: the middle is the profile\'s, slow ones lie farther off than quick ones', near(at(0.5), child.react[0], 0.03) && at(0.95) - at(0.5) > at(0.5) - at(0.05), [at(0.05), at(0.5), at(0.95)]); }
{ const a = chance(5), b = chance(5), c = chance(6); const x = [a, b, c].map(l => Array.from({ length: 5 }, l.rnd).join()); check('the same try is the same every time, another is another', x[0] === x[1] && x[0] !== x[2]); }
// The eyes
const look = { size: 24, contrast: 0.4, off: 5 };
check('larger, clearer, nearer and moving things are noticed sooner; a crowd hides them', noticeRate(teen, { ...look, size: 48 }) > noticeRate(teen, look) && noticeRate(teen, { ...look, contrast: 0.1 }) < noticeRate(teen, look) && noticeRate(teen, { ...look, off: 20 }) < noticeRate(teen, look) && noticeRate(teen, { ...look, moving: true }) > noticeRate(teen, look) && noticeRate(teen, { ...look, others: 10 }) < noticeRate(teen, look));
check('what is not there, or cannot be told from the wall, is never noticed', noticeRate(adult, { size: 0 }) === 0 && noticeRate(adult, { size: 50, contrast: 0 }) === 0);
check('the child is slowest to notice, the adult quickest', noticeRate(child, look) < noticeRate(teen, look) && noticeRate(teen, look) < noticeRate(adult, look));
{ const away = p => { const m = attention(p, chance(9)); for (let i = 0; i < 3600 * 30; i++) m.step(1, false); return m.lost / (3600 * 30); }, r = [child, teen, adult, MACHINE].map(away); check('the child\'s mind is elsewhere most, the machine\'s never', r[0] > r[1] && r[1] > r[2] && r[2] > 0 && r[3] === 0, r); }
check('practice helps, up to a limit', near(known(child, 0), child.knows[0], 1e-6) && known(child, 20) > known(child, 5) && known(child, 1e4) <= child.knows[1]);
check('numbers can be put in place of a profile\'s own, wrong ones are refused', withChanges(teen, 'apm:50,lapse:0/0').apm === 50 && withChanges(teen, 'lapse:0/0').lapse[1] === 0 && withChanges(teen, undefined).apm === teen.apm && ['ap:5', 'lapse:3', 'apm:x'].every(t => { try { withChanges(teen, t); return false; } catch { return true; } }));
// The figures, on a flight made up for it: straight on, a goal to the right at 2 s that is faced from 3.5 s on, a flash at 6 s answered 0.3 s later
{ const log = [{ t: 0, e: 'start' }], f = a => [Math.sin(a), 0, Math.cos(a)];
    for (let i = 0; i <= 600; i++) { const t = i / 60, a = t < 3 ? 0 : t < 3.5 ? (t - 3) * 3 : t < 6.3 ? 1.5 : 1.5 + (t - 6.3) * 2;
        if (i === 120) log.push({ t, e: 'goal', id: 'b' }); if (i === 360) log.push({ t, e: 'tell', k: 'lance', st: 'lock' }); if (i === 60) log.push({ t, e: 'key', a: 'fire', d: 1 }); if (i === 120) log.push({ t, e: 'key', a: 'fire', d: 0 }); if (i === 480) log.push({ t, e: 'hurt', n: 30 });
        if (i % 6 === 0 || (i > 360 && i < 450)) log.push({ t, e: 's', p: [0, 0, 0], f: f(a), g: t < 2 ? null : [100, 0, 7] }); }
    const m = metrics(log); check('a log gives its figures back: presses, way to the goal, dodge, damage', m.apm === 6 && near(m.findMs, 1400, 0.1) && m.dodgeMs >= 300 && m.dodgeMs < 380 && m.hits === 1 && m.hurtPerMin === 180, m); }

console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
