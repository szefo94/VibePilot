/**
 * What the co-pilot knows about the chestnut fort (toybox/copilotHints.js): which price tag comes next, which tower is out of work, whom to shoot
 * at, and when a pot of pitch or an apple net pays. tests/helpers/hillfortDriver.mjs drives by the same head, with the keys a player has.
 */
import { groundLevel } from '../../config.js';
import { rig } from '../../player/vehicles/ballista.js';
import { HORN, REACH } from '../../sim/siege.js';
import { state } from '../../state.js';
import { FORGE, FORT, PADS, TREES } from '../rooms/hillfortMap.js';

const _to = new THREE.Vector3(), far = (o, p = rig.t) => Math.hypot(o.x - p.x, o.z - p.z), closest = list => list.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);

/** Round what stands in the way to (x, z): the fort, a tower, the Great Tortoise. */
function round(x, z) {
    const { t } = rig, dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; let first = null, at = d;
    for (const b of [{ x: 0, z: 0, r: FORT.r + 2 }, ...TREES.map(o => ({ x: o.tree.x, z: o.tree.z, r: 16 })), ...rig.blocks]) {
        const along = (b.x - t.x) * ux + (b.z - t.z) * uz, off = (b.x - t.x) * uz - (b.z - t.z) * ux;
        if (along > 0 && along < at && Math.abs(off) < b.r + 27 && Math.hypot(b.x - x, b.z - z) > b.r + 8) { at = along; first = { ...b, side: off >= 0 ? -1 : 1 }; }
    }
    return first ? { x: first.x + uz * (first.r + 42) * first.side, z: first.z - ux * (first.r + 42) * first.side, by: true } : { x, z, by: false };
}
/** What the bow has to do meanwhile: shoot at whoever is in reach; the steering hand stays free. */
function shot() {
    const { site } = now, list = (rig.targets?.() ?? []).filter(o => far(o) < REACH - 12), net = list.find(o => o.trap && o.first), o = net ?? list.filter(q => !q.rest).sort((a, b) => (b.first ? 1 : 0) - (a.first ? 1 : 0) || far(a) - far(b))[0]; if (!o) return {};
    const many = site.siege.foes.filter(f => far(f, o) < 96).length; if (!net && many >= 3 && state.missileAmmo > 0) return { arm: o, act: 'missile', ready: true, tap: true };
    return { arm: o, act: 'fire', ready: true };
}
let now = null;
const go = (x, z, near = 12) => { const p = round(x, z); return { to: _to.set(p.x, groundLevel + 12, p.z), near: p.by ? 8 : near, straight: true, ...shot() }; }, stay = () => ({ to: _to.set(rig.t.x, groundLevel + 12, rig.t.z), near: 40, straight: true, ...shot() });

/** Onto a plate, and off it first when it has just been used. */
const onto = (o, used) => (used ? go(o.x + (o.x > rig.t.x ? -110 : 110), o.z, 10) : far(o) < 12 ? stay() : go(o.x, o.z, 8));

/** A plan that holds, not the best one: [place, what] in the order of buying. */
const PLAN = [[1, 'sling'], [5, 'husk'], [2, 'sling'], [0, 'hive'], [6, 'ring'], [11, 'hive'], [5, 'more'], [12, 'husk'], [9, 'sling'], [1, 'more'], [7, 'husk'], [11, 'more'], [0, 'more'], [3, 'husk'], [12, 'more'], [5, 'more'], [10, 'stag'], [9, 'more'], [6, 'more'], [8, 'hive'], [7, 'more'], [3, 'more'], [11, 'more'], [4, 'husk'], [1, 'more'], [0, 'more'], [8, 'more'], [4, 'more']];
function nextBuy(siege) { const has = {}; for (const [i, what] of PLAN) { has[i] = (has[i] ?? 0) + 1; if (siege.towers[i].level < has[i]) return { i, what }; } return null; }

function defend({ stage }) {
    now = stage; const { site, siege } = stage, front = siege.foes.reduce((a, b) => (a && a.left <= b.left ? a : b), null), deep = front && front.left < 1300;
    const asleep = closest(siege.towers.map((o, i) => ({ ...PADS[i], out: o.level ? o.out : 0 })).filter(o => o.out > 60)); if (asleep && state.flareAmmo > 0) return far(asleep) < HORN.r - 20 ? { ...stay(), arm: null, act: 'flares', ready: true, tap: true } : go(asleep.x, asleep.z, HORN.r - 40);
    if (deep && far(front) > REACH - 60) return go(front.x, front.z, REACH - 90);
    const boss = siege.boss; if (boss && boss.hp > 0 && boss.mode !== 'shell' && far(boss) > 560) return go(boss.x, boss.z, 500);
    const buy = nextBuy(siege); if (buy && siege.acorns >= siege.price(buy.what, buy.i)) { const v = site.pads[buy.i], tag = buy.what === 'more' ? v.more[siege.towers[buy.i].level - 1] : v.tags.find(o => o.what === buy.what); return onto(tag, tag.used); }
    if (siege.forgeCost && siege.built > 5 && siege.acorns >= siege.forgeCost) return onto(FORGE, !site.forge.left);
    const goal = boss?.hp > 0 ? boss : front; if (goal && far(goal) > REACH - 70) return go(goal.x, goal.z, REACH - 110);
    return stay();
}

export default { vanguard: defend, breach: defend, boss: defend };
