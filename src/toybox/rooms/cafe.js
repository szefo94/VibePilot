/**
 * The brick restaurant, a Toybox place in files of its own (toybox/rooms.js), and the first one that is not done in one vehicle:
 *   coffee   three hanging trays from the counter to the guests, on the helicopter's hook; the espresso machine still only hisses
 *   cubes    sugar monsters who want into the coffee (tank). Those shot in time build a castle with their bodies, sixteen cubes each
 *   ants     the castle against the ants (tank), with turrets bought for sugar. It can be lost
 *   boss     the Barista: the espresso machine as the ants have rebuilt it (tank, then the jet; cafeRobot.js). It can be lost, too
 * cafeMap.js has the measures, cafeLook.js draws the room, cafeModels.js and cafeRobotModel.js have what moves, cafePlay.js says how
 * that behaves. After a loss the stage is taken up again: index.js `lose`.
 */
import { _playCollectGreen, playBossRoar, playGlass, playRebirth } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { PUFF, emit, sparkle } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { heli, rope, setTool } from '../../player/vehicles/heli.js';
import { banner } from '../hud.js';
import { STAGES as KINDS, heal } from '../stages.js';
import { spawnWasp } from '../toys.js';
import { hook } from './christmasModels.js';
import { flat, load } from './christmasPlay.js';
import { buildCafe } from './cafeLook.js';
import { CAFE_MAP as map, ORDERS, TRAYS } from './cafeMap.js';
import { TRAY, tray } from './cafeModels.js';
import { PRICE, STAGES, createCafe, spawnAnt, spawnCube } from './cafePlay.js';
import { spawnBarista } from './cafeRobot.js';
import { clearDrops } from './rugPlay.js';
import { V, clear, nearest, rnd } from './spaceKit.js';

const F = groundLevel, _g = new THREE.Vector3(), GOLD = [1, 0.84, 0.4], STEAM = [0.96, 0.95, 0.92];
let current = null;
const roomOf = run => (current = run.room.cafe ??= createCafe(scene)), over = (at, up) => _g.copy(at).setY(at.y + up), living = list => list.filter(u => u.hp > 0);

const NAMES = ['the red one goes to the table by the window', 'the blue one goes to the booth', 'the green one goes to the far table'];
function coffee(stage, { run }) {
    const room = roomOf(run), wasps = [], homes = ORDERS.map(V); let n = 0; setTool(hook(), 40);
    const list = TRAYS.map((at, i) => { const m = tray(i); scene.add(m); return load(m, over(V(at), TRAY.tall).clone(), { tall: TRAY.tall, heavy: 0.45 }); }), held = () => list.findIndex(o => o.held);
    heli.release = () => list[held()]?.drop() ?? false;
    return {
        list, homes, step(dt) {
            list.forEach((o, i) => {
                if (o.step(dt)) banner('Hooked!', NAMES[i]);
                if (Math.random() < 0.08 * dt) emit(PUFF, o.at.x + rnd(-10, 10), o.at.y - 34, o.at.z + rnd(-4, 4), { vx: rnd(-3, 3), vy: rnd(12, 20), life: 1.3, s0: 2, s1: 10, color: STEAM, a: 0.3 }); // hot
                const at = homes[i]; if (o.placed || flat(o.at, at) > 34 || Math.abs(o.at.y - TRAY.tall - at.y) > 26 || (o.held && rope.vel.length() > 0.8)) return;
                o.put(over(at, TRAY.tall)); n++; sparkle(o.at, GOLD, 26); playRebirth(); heal(15);
                if (n === 1) { wasps.push(spawnWasp([-220, F + 330, 20], 0), spawnWasp([330, F + 340, 80], 1)); banner('One served', 'And the smell of syrup has brought two wasps in'); } else banner(n === 2 ? 'Two served' : 'All served!', n === 2 ? 'One more' : '');
            });
        },
        units: () => living(wasps), fight: () => false, done: () => n === 3, count: () => `☕ ${n}/3`,
        goal() { const h = held(); if (h >= 0) return over(homes[h], TRAY.tall + 42); const o = list.filter(q => !q.placed).sort((a, b) => a.at.distanceTo(plane.position) - b.at.distanceTo(plane.position))[0]; return o ? over(o.at, 42) : null; },
        note: () => (held() >= 0 ? tr`You have the ${tr(NAMES[held()])} on the hook. Fly gently to the table that is marked, for it is hot.` : 'Lower the hook onto the ring of a tray to pick it up. Keep away from the steam.'),
        end() { clear(wasps); heli.release = null; room.brewing = true; },
    };
}

function cubes(stage, { run }) {
    const room = roomOf(run), out = []; let wait = 1.2, kills = 0, melted = 0, k = 0;
    const onKill = (u, own, raged) => {
        kills++; const pays = raged ? 8 : 16; room.sugar += pays; const at = room.castle.take(own); room.scatter(own, at); heal(6);
        if (kills === 1) banner('It falls to pieces. And they hop off!', 'Out of their own bodies they build a castle'); else if (kills < STAGES) banner(tr`Castle: ${kills}/${STAGES}`, raged ? tr`+${pays} sugar: caffeine has eaten the rest` : tr`+${pays} sugar`); else banner('The castle stands!', 'Sugar all over. Who might smell that?');
    }, onDissolve = () => { melted++; banner('Dissolved', 'Nothing left of it for the castle: get them before they are in the coffee'); };
    const up = () => living(out);
    return {
        step(dt, s) {
            if (kills + up().length < STAGES && up().length < 3 && (wait -= s) < 0) { const free = room.bowls.filter(b => !b.taken); if (free.length) { wait = k++ ? 2.6 : 1; const bowl = free[Math.floor(Math.random() * free.length)]; bowl.coffee.position.y = 0; out.push(spawnCube(room, { bowl, onKill, onDissolve })); } }
        },
        units: up, up: 48, fight: () => true, melted: () => melted, done: () => kills >= STAGES && room.castle.done(), count: () => `🏰 ${Math.min(kills, STAGES)}/${STAGES}  🧊 ${room.sugar}`,
        goal: () => { const at = nearest(up().filter(u => u.mode === 'run').length ? up().filter(u => u.mode === 'run') : up()); return at && over(at, 50); },
        note: () => (kills >= STAGES ? 'Look at that…' : up().some(u => u.mode === 'rage') ? 'A sugar monster has drunk coffee and is in a rage. Shoot it, or keep away until it dissolves.' : 'The sugar monsters are running for the cups. Shoot them before they jump into the coffee.'),
        end() { for (const u of out) u.drop(); clear(out); if (kills < STAGES) room.castle.whole(); room.sugar = Math.max(room.sugar, 70); room.clearBowls(); clearDrops(); },
    };
}

/** [seconds, kind, lane, how many, seconds between them] */
const RAIDS = [[14, 'worker', 0, 4, 1.6], [24, 'worker', 1, 5, 1.5], [36, 'worker', 2, 4, 1.4], [39, 'soldier', 0, 1, 1], [48, 'worker', 1, 5, 1.2], [52, 'soldier', 2, 2, 5], [62, 'worker', 0, 6, 1.1], [64, 'worker', 2, 5, 1.2], [66, 'soldier', 1, 2, 4]], RAID_S = 78;
function ants(stage, { run, lose }) {
    const room = roomOf(run), { shop, castle } = room; castle.whole(); castle.mend(); shop.open = true; const kept = shop.save();
    let t = 0, out = [], queue = [], said = 0;
    const start = () => { t = 0; said = 0; clear(out); out = []; queue = RAIDS.flatMap(([at, kind, lane, n, gap]) => Array.from({ length: n }, (_, i) => ({ at: at + i * gap, kind, lane }))).sort((a, b) => a.at - b.at); }; start();
    const lost = () => { castle.crumble(); playBossRoar(); lose('The ants are in!', 'They have carried your castle off, cube by cube', () => { castle.mend(); shop.load(kept); start(); }); };
    const up = () => living(out), left = () => Math.max(0, Math.ceil(RAID_S - t));
    return {
        shop, castle, step(dt, s) {
            t += s; room.seize(Math.max(0, Math.min(1, (t - 40) / 35)));
            while (queue.length && queue[0].at <= t) { const { kind, lane } = queue.shift(); out.push(spawnAnt(room, kind, lane, { onLost: lost })); }
            for (const u of out) if (u.hp <= 0 && !u.paid) { u.paid = true; room.sugar += u.pays; _playCollectGreen(); }
            shop.step(dt, s, up());
            const news = [[13, 'Here they come!', 'Out of the holes in the skirting'], [35, 'They are under the counter, too', 'And they have brought soldiers'], [61, 'The last of them. All at once', 'What are those doing on the espresso machine?']][said]; if (news && t >= news[0]) { said++; banner(news[1], news[2]); }
        },
        units: up, up: 13, fight: () => true, clock: () => t, done: () => t >= RAID_S && !queue.length && !up().length, count: () => `⏱ ${left()}  🏰 ${Math.round(castle.left * 100)}%  🧊 ${room.sugar}`,
        goal() { const bad = up().filter(u => u.gnaws); if (bad.length) return over(nearest(bad), 16); if (room.sugar >= PRICE.freeze && shop.kinds < 4 && t < 14) { const o = shop.spots.filter(q => !q.kind).sort((a, b) => flat(a.at, plane.position) - flat(b.at, plane.position))[0]; return over(o.at, 20); } const at = nearest(up()); return at && over(at, 16); },
        note: () => (up().some(u => u.gnaws) ? 'The ants are at the castle and are carrying it off! Shoot them quickly.' : t < 14 ? 'Build a turret to defend the castle: drive onto the price tag of the grinder, the shaker or the moka pot.' : room.sugar >= PRICE.freeze && shop.kinds < 4 ? 'You have enough sugar for one more turret. Drive onto a price tag to build it.' : room.sugar >= PRICE.more && shop.kinds ? 'You have enough sugar to make a turret stronger. Drive onto the green tag beside it.' : 'Shoot at the ants and keep them away from the sugar castle.'),
        end() { clear(out); room.seize(1); castle.mend(); },
    };
}

function boss(stage, tools) {
    const room = roomOf(tools.run); room.castle.whole(); room.castle.mend(); room.clearBowls(); room.tools = tools; room.shop.open = true; const fight = KINDS.boss(stage, tools), b = fight.boss, metres = () => (b.left() * 2.6).toFixed(1); playGlass(1);
    return { ...fight, get starts() { return b.starts() ?? undefined; }, units: () => b.ants(), count: () => tr`🏰 ${metres()} m to go`, step(dt, s) { fight.step(dt, s); b.tick(dt); room.shop.step(dt, s, b.foes()); }, end() { fight.end?.(); room.shop.open = false; } };
}

export default {
    map, build: buildCafe, stages: { coffee, cubes, ants, boss },
    bosses: { barista: { name: 'THE BARISTA', title: 'takes his coffee with a whole castle', make: () => spawnBarista(current, current.tools) } },
    step(dt, s, run) { roomOf(run).step(dt, s); },
};
