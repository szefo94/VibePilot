/**
 * The birthday table, a Toybox place in files of its own (toybox/rooms.js): the party was a week ago, and nobody has cut the cake. A squad of tin
 * soldiers with a catapult (player/vehicles/squad.js); nobody is hurt, whoever falls over gets up again:
 *   muster      three men and the catapult. Two are stranded on a pile of biscuits, three sit under a glass; all eight push over the bar of chocolate
 *   siege       two towers that squirt cream, and jelly bears that jump over the wall. The one stage that can be lost: when all eight lie down at once,
 *               it begins again, with what the towers have already taken
 *   boss        Marshal Marzipan (birthdayMarshal.js): five candles, a glass cover, a cocktail stick
 * birthdayMap.js has the measures, birthdayLook.js draws the place, birthdayModels.js has what moves in it, birthdayPlay.js says how that behaves.
 */
import { _playKillConfirm } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig } from '../../player/vehicles/squad.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { buildBirthday } from './birthdayLook.js';
import { BAR, BIRTHDAY_MAP as map, BISCUITS, BOLT, GLASS } from './birthdayMap.js';
import { idleMarshal, spawnMarshal } from './birthdayMarshal.js';
import { NEED, createSite } from './birthdayPlay.js';
import { clearLobs } from './lobs.js';
import { bossStage, rnd } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3(), at = (o, y = 70) => _v.set(o.x, F + y, o.z), far = o => Math.hypot(o.x - rig.t.x, o.z - rig.t.z);
/** The bears: when the first ones come, how often, how many at a time, how many at most. */
export const WAVES = Object.freeze({ first: 200, every: 480, n: [2, 3], most: 5 });
let current = null;
const siteOf = run => { if (!run.room.site) { run.room.site = current = createSite(); current.idle = idleMarshal(current); } return run.room.site; };
const men = () => `🎖️ ${rig.standing().length}/${rig.found().length}`;

function muster(stage, { run }) {
    const site = siteOf(run), { biscuits, glass, bar } = site; let said = ''; site.arm(0);
    const tell = (key, ...line) => { if (!said.includes(key)) { said += key; _playKillConfirm(); heal(5); banner(...line); } };
    return {
        site, step() { if (biscuits.down) tell('b', 'Two more men', 'They count, and they wind faster: the catapult is ready sooner'); if (glass.up) tell('g', 'Three men out of the glass', biscuits.down ? 'All eight are here' : 'Two are still up on the biscuits'); if (bar.down) tell('c', 'There is the bridge!', 'Now lead them over the chocolate to the wall.'); },
        done: () => bar.fall >= 1, count: () => `🎖️ ${rig.found().length}/8`, goal: () => at(!biscuits.down ? BISCUITS : !glass.up ? GLASS : BAR, 110),
        note: () => (!biscuits.down ? 'Two soldiers are stuck on the pile of biscuits. Put the ring on the pile and shoot at it with the catapult: [fire].' : !glass.up ? (glass.men ? tr`Your men are lifting the glass (${Math.min(glass.men, NEED.glass[0])}/${NEED.glass[0]}). Wait until enough of them are there.` : 'Three soldiers sit under a glass. Put the ring on the glass and send the squad with [missile] to lift it.') : bar.down ? 'Mind your heads!' : bar.men ? tr`Your men are pushing the bar of chocolate (${bar.men}/8). It falls when all eight of them push.` : 'The juice is too deep to wade through. Put the ring in front of the bar of chocolate and send all eight men with [missile] to push it over as a bridge.'),
        end() { rig.recall(); },
    };
}

function siege(stage, { run, lose }) {
    const site = siteOf(run), { towers, gate } = site; let clock = WAVES.first, over = false, fell = 0; site.arm(1);
    const left = () => towers.filter(o => !o.down), start = () => { clock = WAVES.first; over = false; rig.recall(); rig.rouse(); site.clear(); for (const o of towers) o.clear(); };
    return {
        site, left, step(dt) {
            if (over) return; if (towers.length - left().length > fell) { fell = 2 - left().length; heal(6); if (fell < 2) banner('One tower is down', 'Now knock down the other tower.'); else { site.scatter(); banner('Both towers are down!', 'The bears run home. Now send at least five men to the gate with [missile], to pull out the bolt.'); } }
            if (left().length && rig.t.z > -70 && (clock -= dt) <= 0) { clock = WAVES.every; const n = WAVES.n[Math.random() < 0.5 ? 0 : 1]; for (let k = 0; k < n && site.bears.length < WAVES.most; k++) site.bear(Math.max(-400, Math.min(400, rig.t.x + rnd(-150, 150)))); }
            if (!rig.standing().length) { over = true; lose('All eight are lying down', 'Corporal Button blows his whistle until they are up. Once more', () => { clearLobs(); start(); }); }
        },
        done: () => gate.open && gate.fall >= 1, count: () => `${men()} 🏰 ${left().length}`, goal: () => { const o = left().sort((a, b) => far(a) - far(b))[0]; return o ? at(o, 130) : at(BOLT, 90); },
        note: () => (left().length ? (site.bears.length > 2 && !rig.sent ? 'The jelly bears are attacking. Send the squad at them with [missile], or shoot sugar at them with [fire].' : towers.some(o => o.swell > 0) ? 'The tower is swelling and will squirt in a moment. Call the squad out of the red ring with [missile], or have them put their shields up with [flares].' : 'Shoot at both towers with sugar from the catapult: [fire]. Each falls after four hits.') : gate.open ? 'The gate falls' : gate.men ? tr`Your men are pulling at the bolt (${Math.min(gate.men, NEED.bolt[0])}/${NEED.bolt[0]}). Wait until enough of them are there.` : 'Put the ring on the gate and send the squad there with [missile]. They will pull out the bolt and open it.'),
        end() { rig.recall(); site.scatter(); for (const o of towers) o.on = false; },
    };
}

const fight = bossStage(siteOf);
export default {
    map, build: buildBirthday, stages: { muster, siege, boss(stage, tools) { const site = siteOf(tools.run); site.arm(2); site.idle = null; const f = fight(stage, tools); f.boss.begins(); return { ...f, site, count: men, fight: () => false, linger: dt => f.boss.rest(dt) }; } },
    bosses: { marzipan: { name: 'MARSHAL MARZIPAN', title: 'on guard for a week, because nobody made a wish', make: () => spawnMarshal(current), figure: () => new THREE.Group() } }, // (he stands on the cake from the start: birthdayPlay.js)
    step(dt, s, run) { const site = siteOf(run); site.step(dt); site.idle?.step(dt); },
};
