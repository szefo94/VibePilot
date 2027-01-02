/**
 * The chestnut fort, a Toybox place in files of its own (toybox/rooms.js): a tower defence. Chestnut men hold a round village in the middle of
 * a winding road; a legion of tin and bottle caps comes along it. The player drives a ballista, buys towers between the lanes and shoots as well.
 *   vanguard   four waves through the southern gate
 *   breach     four more; some come through the broken fence in the east, and there are catapults, rams, riders and eagles of paper
 *   boss       the Great Tortoise (hillfortGreat.js) with its escort
 * The village has 100 health in each stage; at none the stage is lost and begins again with what one had at its start and a little more (GIFT, MERCY). Towers stay from one
 * stage to the next.
 * hillfortMap.js has the measures, hillfortLook.js draws the place, hillfortModels.js has what moves in it, hillfortPlay.js runs it; the rules
 * and every number of the balance are in sim/siege.js.
 */
import { _playHillfort } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig } from '../../player/vehicles/ballista.js';
import { FOES, TOP } from '../../sim/siege.js';
import { banner } from '../hud.js';
import { spawnGreat } from './hillfortGreat.js';
import { buildHillfort } from './hillfortLook.js';
import { FORGE, FORT, HILLFORT_MAP as map, PADS } from './hillfortMap.js';
import { createSite } from './hillfortPlay.js';
import { bossStage } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3(), up = (o, y = 56) => _v.set(o.x, F + y, o.z), far = o => Math.hypot(o.x - rig.t.x, o.z - rig.t.z);
let current = null;
/** For every time the stage was lost: acorns on top, and the legion somewhat weaker. Nobody is to be stuck with a bad beginning. */
const GIFT = 50, MERCY = 0.88;
const siteOf = run => (run.room.site ??= current = createSite());

const SAID = {
    sling: ['The slinger is up', 'Quick chestnuts, one at a time. He reaches the eagles as well, but caps in a tortoise stop him'],
    husk: ['The husk thrower is up', 'Spiky husks hit a whole group at once. It cannot shoot into the air'],
    hive: ['The wasp hive is up', 'The sting goes on for a while, and no armour helps against it'],
    ring: ['The stone circle is up', 'In its mist everybody walks slowly, and armour is worth only half'],
    stag: ['The stag totem is up', 'It does not shoot. Towers in its circle work faster, and who falls there leaves one acorn more'],
};
const TAGS = {
    sling: 'Stay on this price tag to put up a slinger. He shoots quickly at one enemy after the other and also reaches eagles.',
    husk: 'Stay on this price tag to put up a husk thrower. It hits a whole group at once, so it is best where they come close together.',
    hive: 'Stay on this price tag to put up a wasp hive. Its sting goes through any armour, so it is best against tortoises and rams.',
    ring: 'Stay on this price tag to put up a stone circle. Its mist slows down everybody in it, so put it where other towers reach too.',
    stag: 'Stay on this price tag to put up a stag totem. It does not shoot, but the towers in its circle work faster.',
    more: 'Stay on this price tag to make the tower stronger. The dashed circle shows how far it will reach.',
    sell: 'Stay on this grey tag for a moment longer to pull the tower down. You get most of its acorns back.',
    forge: 'Stay on the smithy plate to make your ballista stronger.',
    call: 'Stay on the horn plate to call the next wave now. You get an acorn for every second you save, at most twenty.',
};
const WAVES = [
    ['The vanguard: legionaries on foot', 'Quick scouts run ahead. Something has to slow them down', 'Tortoises of bottle caps. Wasps and the apple nets do not care about armour', 'Paper eagles fly straight over the lanes. Only slingers, wasps and your bow reach them'],
    ['Riders come through the broken fence in the east', 'Catapults throw stones at your towers. Wake those up with the horn', 'Eagles above, riders in the east and tortoises on the road', 'Two rams. If one of them gets through, the gate is as good as open'],
    ['The Great Tortoise rolls in, and the Legate in person'],
];
/** What the stages have in common: the loss, the count, the notes. */
function defence(n, { run, lose }, { boss = null, onEvents = null } = {}) {
    const site = siteOf(run), { siege } = site; let over = false, silent = 0, falls = 0; siege.act(n); siege.mercy = 1; const kept = siege.save(); site.arm();
    site.bought = ({ kind, level, sold }) => banner(...sold ? ['The tower is down', 'Its acorns are yours again, and the place is free'] : level > 1 ? ['A stronger tower', level === TOP ? 'This is as good as it gets' : 'It reaches farther now and does more'] : SAID[kind]);
    site.heard = onEvents;
    site.forged = level => banner('A better ballista', level === 2 ? 'Bronze on the bow: it hits almost twice as hard' : 'Horns on the bow: its bolts go through three at once now');
    site.silenced = () => { if (silent++ < 2) banner('A stone has put a tower out of work', 'Drive near it and blow the horn with [flares]'); };
    const front = () => siege.foes.reduce((a, b) => (a && a.left <= b.left ? a : b), null), free = () => PADS.reduce((a, p, i) => (siege.towers[i].level || (a && far(a) <= far(p)) ? a : p), null), asleep = () => siege.towers.find(o => o.level && o.out > 0);
    return {
        site, siege, get over() { return over; },
        step(dt) {
            if (over) return; const events = site.stepSiege(dt);
            for (const ev of events) if (ev.type === 'wave') banner(boss ? WAVES[n][0] : tr`Wave ${ev.wave} of ${siege.waves.length}`, boss ? 'Its shell is closed. First shoot off the thread reels it rolls on' : WAVES[n][ev.wave - 1]);
            if (!siege.lost) return; over = true; site.disarm(); _playHillfort('alarm');
            lose('The fort has fallen!', 'The chestnut men put the palisade up again, and have gathered more acorns for you than last time', () => { siege.load(kept); siege.act(n); siege.acorns += GIFT * ++falls; siege.mercy = MERCY ** falls; boss?.().again(); site.arm(); over = false; });
        },
        done: () => !over && siege.done, units: () => [], fight: () => false,
        count: () => `${boss ? `${boss().count()} · ` : `🌊 ${siege.wave}/${siege.waves.length}${siege.next.length && !siege.coming ? ` ⏱️ ${Math.max(0, Math.ceil(siege.wait / 60))}` : ''} · `}❤️ ${Math.ceil(siege.health)} · 🌰 ${Math.floor(siege.acorns)}`,
        goal: () => { const pad = siege.built < 2 && siege.acorns >= 30 ? free() : null; if (pad) return up(pad); const f = front(); if (f) return up(f, FOES[f.kind].flies ? 130 : 66); return siege.forgeCost && siege.acorns >= siege.forgeCost ? up(FORGE) : up(pad ?? FORT, 100); },
        note: () => {
            const { on } = site; if (on) return on.need ? tr`You need ${Math.ceil(on.need)} more acorns for this. Every enemy that falls leaves some.` : TAGS[on.what];
            if (siege.reading) return 'The board shows what every tower does. Its signs are the same as on the price tags. Drive off the plate to go on.';
            if (!siege.built) return 'Drive onto one of the price tags round a stone ring between the lanes. Where two or three lanes are close, a tower gets to shoot more often. To read about every tower, drive onto the plate with the question mark by the start. There you look at the board through a spyglass.';
            if (siege.jam > 0) return 'A stone has jammed the bow. Keep driving, the crew will have it free in a moment.';
            if (asleep()) return 'A tower is out of work. Drive near it and press [flares]: the horn wakes it up.';
            if (boss) return boss().note();
            if (!siege.foes.length && !siege.coming) return 'The small arrows show where the next wave comes from. Put up towers there, or call the wave early on the horn plate by the fort.';
            const f = front(); if (f && f.left < 1450) return 'They are close to the fort! Drive there and shoot with [fire], or throw burning pitch with [missile].';
            return 'Hold [fire] to shoot. When several of them walk under an apple net, shoot the red disc on the post beside the tree.';
        },
        end() { site.bought = site.forged = site.silenced = site.heard = null; site.disarm(); },
    };
}
const waves = n => (stage, tools) => defence(n, tools);
const fight = bossStage(siteOf);

export default {
    map, build: buildHillfort,
    stages: {
        vanguard: waves(0), breach: waves(1),
        boss(stage, tools) {
            const f = fight(stage, tools), { boss } = f, d = defence(2, tools, { boss: () => boss, onEvents: ev => boss.react(ev) }); boss.begins(); boss.animate(0);
            return { ...f, ...d, boss, get over() { return d.over; }, units: () => [boss.unit], step(dt, s) { d.step(dt); f.step(dt, s); boss.animate(dt); }, done: () => !d.over && boss.unit.hp <= 0, goal: () => boss.aim(), end() { d.end(); boss.end(); for (const o of d.siege.foes) o.hp = 0; d.siege.foes.length = 0; }, linger: dt => boss.rest(dt) };
        },
    },
    bosses: { great: { name: 'LEGATE BLASZAK', title: 'in his Great Tortoise', make: () => spawnGreat(current), figure: () => new THREE.Group() } },
    step(dt, s, run) { siteOf(run).step(dt); },
};
