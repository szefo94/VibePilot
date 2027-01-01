/**
 * The siege of Whitebell, a Toybox place in files of its own (toybox/rooms.js): high fantasy, seen from the other side. The player is
 * the Ashen Rider on his wyvern, and the wicked have to win. Each thing done is what the next one needs:
 *   beacons   the city calls for help: the wings put its fires out, and torch-bearers ride to light the next ones. Each beacon that
 *             burns too long brings a falcon rider to the fight with the king
 *   drums     (drawn) the ram is pulled to the beat of four drums     banners   (drawn) without them the trebuchets tire
 *   ram       the only way in: past the trebuchets, over the drawbridge, five blows at the gate. It can be lost
 *   boss      the alarm bell has woken the First King, whose statue has stood over the city since the first second
 * whitebellLook.js draws the place, whitebellModels.js has what moves in it, whitebellPlay.js says how that behaves.
 */
import { _playCollectCyan, playGreatBell, playThud } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { PUFF } from '../../effects/particles.js';
import { onHook } from '../../game/hooks.js';
import { plane } from '../../player/plane.js';
import { wyvern } from '../crafts/wyvern.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { trigger } from '../triggers.js';
import { V, asTarget, bossStage, burst, clear, nearest } from './spaceKit.js';
import { WIND } from './whitebellKit.js';
import { buildWhitebell } from './whitebellLook.js';
import { FIELD, GATE, WHITEBELL as map } from './whitebellMap.js';
import { bellTower, createBattle, spawnBallista, spawnCauldron, spawnKing, spawnRider, spawnSling, statue, wreck } from './whitebellPlay.js';

const F = groundLevel;
let current = null, tower = null;
function battleOf(run) { if (!run.room.battle) { run.room.battle = createBattle(scene); tower = bellTower(run.room.battle); } return (current = run.room.battle); }
onHook('playerFired', weapon => { if (weapon === 'cry') current?.shriek(); });
const alive = list => list.filter(u => u.hp > 0), closest = list => list.reduce((a, b) => (a && a.at.distanceToSquared(plane.position) <= b.at.distanceToSquared(plane.position) ? a : b), null);

function beacons(stage, { run }) {
    const battle = battleOf(run), [first, west, east] = battle.beacons, settled = new Set(); let t = 0, sent = 0; const riders = [], guards = FIELD.beacons.map(({ at: [x, z], foot }) => spawnBallista(battle, [x + (x < 0 ? 21 : -21), foot, z + 8]));
    const rings = battle.beacons.map(b => trigger({ at: b.at, r: 34, label: 'beacon', onSet() { b.out(); settled.add(b); heal(15); banner(settled.size < 3 ? 'Out!' : 'The hills are dark', settled.size < 3 ? 'One light less that anybody could see' : 'Nobody will come now, or not many') ; } }));
    const send = (path, to) => { sent++; const u = spawnRider(battle, path, { torch: true, arrive(au) { clear([au]); if (!settled.has(to)) to.light(); } }); u.to = to; riders.push(u); return u; };
    first.light();
    return {
        step(dt, s) {
            t += s; battle.beacons.forEach((b, i) => { if (b.burning && !rings[i].armed) rings[i].arm(); rings[i].step(dt); });
            if (sent === 0 && (t > 5 || settled.has(first))) { send(FIELD.rides[0], west); banner('A torch-bearer!', 'He carries the fire on to the next beacon. Stop him, or fly through that one\'s flames as well.'); }
            if (sent === 1 && t > 13) { send(FIELD.rides[1], east); banner('And one from the postern', 'He is riding to the beacon in the east.'); }
            for (const u of riders) if (u.hp <= 0 && !u.over) { u.over = true; settled.add(u.to); _playCollectCyan(); }
        },
        units: () => [...alive(riders), ...alive(guards)], up: 6, done: () => settled.size === 3 && sent === 2, count: () => `${settled.size}/3`, fight: () => !battle.beacons.some(b => b.burning) && alive(riders).length > 0,
        goal: () => closest(battle.beacons.filter(b => b.burning))?.at ?? nearest(alive(riders)) ?? V([0, 170, 120]),
        note: () => (battle.beacons.some(b => b.burning) ? 'Fly THROUGH the flames of the burning beacon: the beat of your wings puts them out.' : alive(riders).length ? 'A rider carries a torch to the next beacon. Shoot him, or press [flares]: your SHRIEK makes his horse shy.' : 'All the beacons are out. Look out for the next rider with a torch and stop him.'),
        end() { for (const o of rings) o.dispose(); clear([...riders, ...guards]); },
    };
}

function drums(stage, { run }) {
    const battle = battleOf(run), rings = battle.drums.map((d, i) => trigger({ at: d.at, r: 32, by: 'both', label: 'drum', onSet() { battle.wake(i); heal(10); const n = battle.drums.filter(o => o.awake).length; if (n === 4) banner('Boom. Boom. Boom.', 'Now the trolls pull a third faster'); } })); for (const o of rings) o.arm();
    const left = () => rings.filter(o => o.armed);
    return { step(dt) { for (const o of rings) o.step(dt); }, done: () => !left().length, count: () => `${4 - left().length}/4`, goal: () => closest(left())?.at ?? null, note: () => 'The drummers are asleep. Fly low over the great drums, or shoot at them, to wake them.', end() { for (const o of rings) o.dispose(); } };
}

function banners(stage, { run }) {
    const battle = battleOf(run), units = battle.banners.map(b => makeUnit({ group: b.g, name: 'White banner', hp: 40, color: '#ffffff', labelY: 8, radius: 20, think() {} })), guards = [-1, 1].map(s => spawnBallista(battle, [s * GATE.side, GATE.high, GATE.z]));
    return {
        step() { units.forEach((u, i) => { const b = battle.banners[i]; if (u.hp > 0 || b.burnt) return; b.burnt = true; for (let k = 0; k < 5; k++) burst(V([b.at.x, b.at.y - F - 4 - k * 7, b.at.z]), 7, { kind: PUFF, color: [0.62, 0.78, 0.3], a: 0.6, v: 14, up: 20, s0: 3, s1: 9, life: 1.4 }); if (units.every(o => o.hp <= 0)) { battle.weary = true; banner('The walls are bare', 'The men at the trebuchets hang their heads'); } }); },
        units: () => alive(units), up: -18, fight: () => true, done: () => !alive(units).length, count: () => `${4 - alive(units).length}/4`, goal: () => { const at = nearest(alive(units)); return at && V([at.x, at.y - F - 18, at.z]); }, note: () => 'Four white banners hang on the walls and give the defenders courage. Shoot acid at them.', end() { clear(guards); },
    };
}

const BLOWS = 5;
function ram(stage, { run, lose }) {
    const battle = battleOf(run), it = battle.ram; let blows = 0, k = 0, over = 0, sally = 0, beaten = false, warned = false, riders = []; const live = () => !battle.open && !beaten && it.hp > 0;
    const slings = [0, 1, 2].map(i => spawnSling(battle, i, live)), pots = [-1, 1].map(s => spawnCauldron(battle, s, () => live() && it.pushed >= 1)), guards = [-1, 1].map(s => spawnBallista(battle, [s * GATE.side, GATE.high, GATE.z]));
    const wheels = GATE.wheels.map((at, i) => trigger({ at: V([at[0], at[1], at[2] + 4]), r: 20, by: 'both', label: 'chain', onSet() { battle.lower(i); if (!wheels[1 - i].armed) banner('The bridge is down', 'On with the ram!'); else banner('One chain is off', 'Now shoot the other wheel, on the other tower.'); } })), targets = wheels.map(asTarget); for (const o of wheels) o.arm();
    const charge = () => { sally++; banner('A sally!', 'Knights from the posterns, with their lances at the trolls'); for (const [i, from] of FIELD.posterns.entries()) for (let n = 0; n < 2; n++) riders.push(spawnRider(battle, [[from[0] + n * 16 * (i ? 1 : -1), from[1] + n * 10], [from[0] * 0.8, 20], [from[0] * 0.35, 34 + n * 14], [i ? 14 : -14, -26 + n * 12]], { speed: 24, arrive(au) { it.hurt(8); wreck(au.group.position); clear([au]); } })); };
    const begin = () => { beaten = false; it.back(); blows = k = sally = 0; clear(riders); riders = []; };
    return {
        step(dt, s) {
            for (const o of wheels) o.step(dt); for (const u of [...slings, ...pots]) if (u.hp <= 0 && !u.over) { u.over = true; wreck(u.group.position); }
            if (battle.open) { over += s; battle.front = 1; return; }
            if (it.hp <= 0) { if (!beaten) { beaten = true; wreck(it.at); lose('The ram is matchwood', 'And the trolls have gone home', begin); } return; }
            if (it.hp < 45 && !warned) { warned = true; banner('The ram is burning!', 'Shoot the trebuchets that throw boulders at the ram.'); }
            battle.front = Math.max(battle.front, 0.25 + 0.55 * (it.s / 380));
            if (!it.there) { it.roll(s); return; }
            if (!battle.bridged) return;
            if (it.pushed < 1) { if (it.push(s)) banner('At the gate!', tr`${BLOWS} blows, and it is matchwood. They will try everything now`); return; }
            if (sally === 0 || (sally === 1 && blows >= 3)) charge();
            const was = k; k += s / 2.7 * battle.pulled; it.swing(Math.min(1, k)); if (k >= 1 && was < 1) { blows++; k = 0; playThud(1.2); playGreatBell(0.35, 130); burst(V([0, 14, GATE.z + 8]), 18, { color: [0.5, 0.4, 0.28], v: 60, s0: 3, s1: 9 }); if (blows >= BLOWS) { battle.burst(); banner('THE GATE IS OPEN', 'In they go. And over their heads the great bell begins to toll'); } }
        },
        units() { const w = targets.filter(o => o.hp), a = alive(riders), pot = it.pushed ? alive(pots) : []; return it.there && w.length ? w : a.length ? a : pot.length ? pot : alive(slings).length ? alive(slings) : w; }, up: 12, fight: () => !battle.open, done: () => over > 3, count: () => tr`ram: ${Math.ceil(it.hp)} %`,
        goal() { const w = targets.filter(o => o.hp), a = alive(riders); return (it.there && nearest(w)) || nearest(a) || (it.pushed && nearest(alive(pots))) || nearest(alive(slings)) || nearest(w) || V([0, 60, 40]); },
        note: () => (battle.open ? 'The host pours into the city' : it.pushed ? (alive(riders).length ? 'KNIGHTS ride at the trolls who pull the ram. Shoot them before they get there.' : alive(pots).length ? 'Boiling pitch pours from the gate onto the ram. Shoot the CAULDRONS above it.' : tr`The ram strikes the gate: blow ${Math.min(BLOWS, blows + 1)} of ${BLOWS}. Shoot whoever attacks it.`) : it.there && !battle.bridged ? 'The drawbridge is up, and the ram cannot get in. Shoot both CHAIN WHEELS on the towers of the gate.' : alive(slings).length ? tr`Boulders hit the ram. Shoot the TREBUCHETS that throw them. Left: ${alive(slings).length}.` : wheels.some(o => o.armed) ? 'Now shoot the chain wheels of the drawbridge, on the towers of the gate.' : 'The road is clear, and the ram moves on. Guard it on the way to the gate.'),
        end() { for (const o of wheels) o.dispose(); clear([...riders, ...pots, ...slings, ...guards]); },
    };
}

export default {
    map, craft: wyvern, build: buildWhitebell, stages: { beacons, drums, banners, ram, boss: bossStage(run => { const battle = battleOf(run); battle.front = 1; battle.ruin = Math.max(battle.ruin, 0.6); }) },
    bosses: { king: { name: 'THE FIRST KING', title: 'four hundred years on his feet', figure: statue, make: () => spawnKing(current, tower) } },
    step(dt, s, run) { WIND.tick(s); battleOf(run).step(dt, s); },
};
