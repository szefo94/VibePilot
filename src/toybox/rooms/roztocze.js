/**
 * Harvest in Roztocze, a Toybox place in files of its own (toybox/rooms.js): one day's work on a hilly field, from standing corn to a loaded wagon.
 * No gun, no boss, and nothing here can be lost; what pushes is a storm that comes up over the hills. Each stage works on what the one before it has left:
 *   mow      the combine cuts the wheat. Its tank fills up, the horn calls the wagon, and the pipe has to hang over it. The straw lies where the combine went
 *   press    the tractor pulls the press along those rows. Small square bales drop out while it drives; a big round one has to be tied standing still,
 *            and dropped on a slope it rolls away
 *   load     the bales go on the wagon, with the fork on the tractor or with the Cyclops; a honk beside the other machine changes over to it
 * After the last bale Kasztan pulls the wagon home, it rains, and small blue lights stand on the kurgans.
 * roztoczeMap.js has the measures, roztoczeLook.js draws the place, roztoczeModels.js has what moves in it, roztoczePlay.js says how that behaves.
 */
import { _playCollectGreen, _playEmptyClip, _playFarm, _playKillConfirm } from '../../audio.js';
import { setMood } from '../../audio/director.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { SPARK, emit } from '../../effects/particles.js';
import { rig as arm } from '../../player/vehicles/cyclops.js';
import { rig as farm } from '../../player/vehicles/farm.js';
import { plane } from '../../player/plane.js';
import { board } from '../../player/vehicle.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { buildRoztocze } from './roztoczeLook.js';
import { PARKED, ROZTOCZE_MAP as map, height } from './roztoczeMap.js';
import { BALE, FORK, HEADER, WAGON, createSite } from './roztoczePlay.js';
import { rnd } from './spaceKit.js';

const F = groundLevel, GRAIN = [0.95, 0.72, 0.25], _v = new THREE.Vector3(), _w = new THREE.Vector3(), pct = k => Math.round(k * 100);
/** How much of the wheat and of the straw is enough. What the tank holds, in cells of wheat, and how fast it runs out, in cells a frame. */
export const ENOUGH = Object.freeze({ wheat: 0.92, straw: 0.85 }), TANK = 330, POUR = 3.6;
/** What the wagon has to carry home: square bales; a round one counts for three. How near the other machine one has to honk to change over to it. */
export const NEED = 24, BESIDE = 125;
const HORN = { does: 'Horn: calls the wagon to you', says: 'HORN: calls the wagon to you' }, TWO = { does: 'Horn: calls the wagon; beside the other machine you change over to it', says: 'HORN: calls the wagon; beside the other machine you change over' };
const siteOf = run => { if (!run.room.site) run.room.site = createSite(); return run.room.site; };
const near = (list, t) => list.reduce((a, b) => (a && Math.hypot(a.x - t.x, a.z - t.z) <= Math.hypot(b.x - t.x, b.z - t.z) ? a : b), null), at = (o, up = 40) => o && _v.set(o.x, F + height(o.x, o.z) + up, o.z);
/** What cannot be driven through, for whichever machine is in use. */
const fence = (rig, site) => { rig.ground = height; rig.blocks.length = 0; rig.blocks.push(...site.blocks()); };
/** The tractor with something else hitched on: out of it and in again, so that the buttons on a phone say so too. */
const hitch = (ride, fit) => { board(null); farm.fit = fit; ride('tractor'); };

function mow(stage, { run }) {
    const site = siteOf(run), { crop, straw, wagon } = site, need = ENOUGH.wheat * crop.grid.total; let tank = 0, shut = 0, pours = 0, told = 0, laid = 0, short = 0; site.now = 'combine'; site.storm = 0.25; for (const id of ['tractor', 'cyclops']) site.stand(id, true);
    farm.ground = height; farm.horn = HORN; farm.onHorn = t => { wagon.call(t); if (!told) { told = 1; banner('Kasztan is on his way', 'The wagon stops on the field road, at the place nearest to you.'); } };
    const full = () => tank >= TANK, enough = () => crop.grid.done >= need, wants = () => full() || enough() && tank > 0;
    /** Is the end of the pipe over the wagon? */
    const over = () => { const p = farm.spout(_w); return wagon.over(p.x, p.z, 8); }, beside = () => { const p = farm.spout(_w), q = wagon.local(p.x, p.z); return !wagon.moves && Math.abs(q.out) < WAGON.half + 26 && Math.abs(q.along) < 150; };
    return {
        site, full, enough, wants, over, beside, tank: () => tank / TANK,
        step(dt) {
            fence(farm, site); const { t } = farm;
            if (!full()) { const fresh = crop.mow(t); if (fresh) { tank = Math.min(TANK, tank + fresh); laid = 22; if (full()) { _playEmptyClip(); banner('The tank is full', 'Call the wagon with [fire]. It comes along the field road to the place nearest to you.'); } } }
            else if ((shut -= dt) <= 0 && crop.grid.open(crop.grid.at(farm.spot(HEADER.at, _w).x, _w.z))) { shut = 90; _playEmptyClip(); }
            if ((laid -= dt) > 0 && t.v > 0.1) { const p = farm.spot(HEADER.straw, _w); straw.lay(p.x, p.z, t.heading); } farm.load = tank / TANK * 0.3;
            if (farm.tool && beside() && Math.abs(t.v) < 0.9) { const p = farm.spout(_w), q = wagon.local(p.x, p.z); if (Math.abs(q.along) > 12) wagon.creep(q.along, dt); } // Kasztan knows his trade: he steps under the pipe
            if (farm.tool && tank > 0 && over()) {
                const k = Math.min(tank, POUR * dt), a = farm.spout(_w), b = wagon.local(a.x, a.z); tank -= k; wagon.grain += k / crop.grid.total; const low = F + height(wagon.x, wagon.z) + 34 + 22 * wagon.grain;
                for (let i = 0; i < 3; i++) emit(SPARK, a.x + rnd(-3, 3), a.y - Math.random() * Math.max(0, a.y - low), a.z + rnd(-3, 3), { vx: rnd(-6, 6) - Math.cos(wagon.yaw) * b.out * 0.2, vy: -40, vz: rnd(-6, 6) + Math.sin(wagon.yaw) * b.out * 0.2, g: 60, life: 0.3, s0: 3, color: GRAIN });
                if ((pours -= dt) <= 0) { pours = 9; _playFarm('pour'); } if (tank <= 0) { tank = 0; heal(5); _playCollectGreen(); if (!enough()) banner('Empty again', 'Swing the pipe back in with [missile], and mow on.'); }
            }
            if (enough() && !short) { short = 1; crop.rest(); _playKillConfirm(); banner('The field is mown', 'Now the last grain goes on the wagon.'); }
        },
        done: () => enough() && tank <= 0, count: () => tr`${Math.min(pct(crop.grid.share), 100)}% mown · tank ${pct(tank / TANK)}%`,
        goal() { if (wants()) return at(wagon, 90); const i = crop.grid.nearest(farm.t.x, farm.t.z, 60); return i < 0 ? null : at({ x: crop.grid.x(i), z: crop.grid.z(i) }); },
        note: () => (wants() || farm.tool && over() && tank > 0 ? (Math.hypot(wagon.x - farm.t.x, wagon.z - farm.t.z) > 330 || !wagon.there && !wagon.moves ? 'The tank is full. Call the wagon with [fire].' : wagon.moves && !beside() ? 'The wagon is coming along the field road. Drive up to it, so that it stands on your right.' : !beside() && !over() ? 'Drive up beside the wagon, close to it, so that it stands on your right.' : !farm.tool ? 'The wagon stands on your right. Swing out the pipe with [missile].' : over() ? 'The grain is running into the wagon. Stand still until the tank is empty.' : 'The end of the pipe has to be over the wagon. Stop, and drive a little closer to it.') : 'Mow the wheat: drive over it with the combine. The straw stays behind you in rows, and you will need it later.'),
        end() { farm.clear(); farm.blocks.length = 0; wagon.home(); wagon.grain = Math.max(wagon.grain, 0.8); },
    };
}

function press(stage, { run, ride }) {
    const site = siteOf(run); site.sprung(1); const { straw, press: machine, wagon, bales } = site; let told = false, rolled = false; site.now = 'press'; site.storm = 0.5; wagon.home(); site.stand('tractor', false); site.stand('cyclops', true);
    const FIT = { does: 'Bales: small square ones / big round ones', says: 'BALES: small square ones, or big round ones', label: 'BALES' }; hitch(ride, FIT); farm.horn = HORN; farm.onHorn = t => wagon.call(t); farm.ground = height; machine.on(); farm.load = 0.14;
    farm.onTool = round => banner(round ? 'Big round bales' : 'Small square bales', round ? 'Each one counts for three. When the press is full, stop until the bale is tied. On a slope it rolls away.' : 'They drop out by themselves while you drive.');
    return {
        site, machine,
        step(dt) {
            fence(farm, site); machine.step(dt); if (wagon.there && wagon.grain > 0 && wagon.s < 80) wagon.grain = 0; // (tipped out in the barn)
            if (machine.full && !told) { told = true; banner('The press is full', 'Stop and stand still until the bale is tied and drops out.'); } if (!rolled && bales.some(b => b.kind === 'round' && b.went > 60)) { rolled = true; banner('There it goes!', 'A round bale rolls downhill. Drop it so that it rolls towards the road, and you save yourself a trip later.'); }
        },
        done: () => straw.share >= ENOUGH.straw, count: () => tr`${Math.min(100, pct(straw.share / ENOUGH.straw))}% · small ${bales.filter(b => b.kind === 'square').length} · round ${bales.filter(b => b.kind === 'round').length}`,
        goal: () => at(near(straw.left().filter(o => Math.hypot(o.x - farm.t.x, o.z - farm.t.z) > 45), farm.t)),
        note: () => (machine.full ? (machine.tied > 0 ? 'The bale is being tied. Stand still a moment longer.' : 'The press is full. Stop, and stand still until the round bale drops out.') : machine.round ? 'Drive along the rows of straw. The press makes big round bales; [missile] changes to small square ones.' : 'Drive along the rows of straw. The press makes small square bales; [missile] changes to big round ones.'),
        end() { if (machine.chamber > 2) machine.drop('square'); machine.chamber = 0; straw.clear(); farm.clear(); farm.fit = FIT; const n = bales.length; banner(tr`${n} bales lie on the stubble`, 'And over the hills it is getting dark'); },
        linger(dt) { if (site.now === 'press') machine.step(dt); },
    };
}

function load(stage, { run, ride }) {
    const site = siteOf(run); site.sprung(2); const { bales, wagon, fork } = site; const need = Math.min(NEED, bales.worth(() => true) - 3); let over = 0, said = 0; site.storm = 0.8; setMood('boss'); wagon.grain = 0; site.press.off(); if (!wagon.there) wagon.home();
    const on = () => (site.now === 'cyclops' ? arm : farm), id = () => (site.now === 'cyclops' ? 'cyclops' : 'tractor'), other = () => (site.now === 'cyclops' ? 'tractor' : 'cyclops');
    const horn = t => { const o = site.stands[other()]; if (Math.hypot(o.x - t.x, o.z - t.z) < BESIDE && !bales.held.length) { change(); return; } wagon.call(t); };
    const told = where => { if (where !== 'wagon') return; heal(4); const n = Math.min(need, bales.loaded); if (n >= need && !over) { over = 1; wagon.wreath.visible = true; wagon.wreath.position.set(0, (site.top + 2) / WAGON.size, 0); _playKillConfirm(); banner('The last bale is up!', 'The harvest wreath goes on top, and Kasztan is on his way home.'); wagon.home(); site.wet = 0.7; } else if (n > said) said = n; };
    function sit(which) { // into the seat of that machine
        site.now = which === 'cyclops' ? 'cyclops' : 'forks'; site.stand(which, false); site.stand(which === 'cyclops' ? 'tractor' : 'cyclops', true);
        if (which === 'cyclops') {
            fork.off(); farm.clear(); arm.ground = height; arm.onHorn = horn; arm.mark = (x, z) => (arm.full && wagon.over(x, z, 13) ? 'drop' : bales.fits(bales.near(x, z, 24)).length ? 'take' : null);
            arm.over = (x, z) => height(x, z) + (wagon.over(x, z, 8) ? site.top : !arm.full && bales.near(x, z, 20)[0]?.kind === 'round' ? 22 : 2);
            arm.onTake = (x, z) => { if (bales.take(bales.near(x, z, 24))) arm.full = true; else _playEmptyClip(); }; arm.onDrop = (x, z) => { arm.full = false; told(bales.let(x, z)); };
        } else {
            arm.clear(); fork.on(); farm.ground = height; farm.horn = TWO; farm.onHorn = horn;
            farm.onTool = down => { if (!down) { if (bales.held.length) heal(1); return; } if (bales.held.length) { const p = fork.at(_w); told(bales.let(p.x, p.z)); } };
        }
    }
    function change() { const from = on().t, was = id(), to = other(), o = site.stands[was]; o.x = from.x; o.z = from.z; o.a = from.heading; me.at = site.stands[to]; if (to === 'tractor') farm.fit = FIT; sit(to); ride(to); banner(to === 'cyclops' ? 'Into the Cyclops' : 'Back on the tractor', to === 'cyclops' ? 'Turn the arm with the mouse or the arrows, and press [fire] to grab and to let go. [missile] is the horn.' : 'Lower the fork with [missile], drive it under a bale, and lift it with [missile].'); }
    const FIT = { does: 'Fork down / up: lifts bales, and puts them down', says: 'FORK: down and up; lifts bales, and puts them down', label: 'FORK' };
    const me = {
        site, at: { x: PARKED.tractor[0], z: PARKED.tractor[1], a: PARKED.tractor[2] }, change, on, get beside() { const t = on().t, o = site.stands[other()]; return Math.hypot(o.x - t.x, o.z - t.z) < BESIDE; }, get over() { return over > 0; },
        get starts() { const { x, z, a } = me.at; return [[x, F + height(x, z) + 40, z, a]]; },
        step(dt) {
            const rig = on(); fence(rig, site); me.at = { x: rig.t.x, z: rig.t.z, a: rig.t.heading };
            if (site.now === 'cyclops') { const held = bales.held; held.forEach((b, i) => { const a = arm.t.heading + arm.cab, out = (i - (held.length - 1) / 2) * 13; b.x = arm.hand.x + Math.cos(a) * out; b.z = arm.hand.z - Math.sin(a) * out; b.y = arm.hand.y + BALE[b.kind].half * 0.8; b.yaw = a + (b.kind === 'round' ? 0 : Math.PI / 2); }); }
            else { fork.step(dt, plane); if (farm.tool && bales.held.length < FORK.most) { const got = bales.free.filter(b => fork.under(b) && b.up <= 0); if (got.length) bales.take(got); } farm.load = bales.held.length ? 0.1 : 0; }
            // Kasztan knows his trade: he brings the wagon to where the bale hangs
            if (bales.held.length && !(site.now === 'forks' && farm.tool)) { const p = site.now === 'cyclops' ? arm.at : fork.at(_w), q = wagon.local(p.x, p.z); if (!wagon.moves && Math.abs(q.out) < 110 && Math.abs(q.along) < 150 && Math.abs(q.along) > 14) wagon.creep(q.along, dt); }
            if (over) over += dt;
        },
        done: () => over > 170, count: () => tr`Loaded ${Math.min(need, bales.loaded)}/${need}`,
        goal() { if (over) return null; if (bales.held.length) return at(wagon, 90); return at(near(bales.free, on().t), 30); },
        note: () => {
            const held = bales.held.length > 0, t = on().t, far = Math.hypot(wagon.x - t.x, wagon.z - t.z) > 260; if (over) return 'The wagon is full. It is going home, and the rain may come.';
            if (site.now === 'cyclops') return !held ? 'Hold the ring over a bale with the mouse or the arrows, and grab it with [fire].' : bales.fits(bales.free.filter(b => Math.hypot(b.x - t.x, b.z - t.z) < 200)).length ? 'There is room for more: the grab holds three small bales. Take another one with [fire], or bring this one to the wagon.' : far ? 'You have a bale. Call the wagon with [missile].' : 'Hold the ring over the wagon, and let go with [fire].';
            if (held && farm.tool) return 'The bale lies on the fork. Lift it with [missile].'; if (held) return far ? 'You are carrying a bale. Call the wagon with [fire], or drive to it.' : 'Drive up to the side of the wagon until the fork is over it, and lower it with [missile].';
            return me.beside ? 'Lower the fork with [missile] and drive it under a bale. Or honk with [fire]: the Cyclops stands beside you, and you change over to it.' : farm.tool ? 'Drive the fork under a bale. It takes one round bale, or up to three small ones.' : 'Lower the fork with [missile], and drive to a bale.';
        },
        end() { setMood(null); for (const b of bales.held) b.held = false; site.wisps = true; wagon.home(); site.wet = 1; fork.off(); if (site.now === 'forks') site.fork.on(); arm.clear(); farm.clear(); farm.fit = FIT; farm.blocks.length = 0; },
        linger(dt) { if (site.now === 'forks') fork.step(dt, plane); fence(on(), site); },
    };
    hitch(id => { sit('tractor'); farm.fit = FIT; ride(id); }, null); return me;
}

export default { map, build: buildRoztocze, stages: { mow, press, load }, step(dt, s, run) { siteOf(run).step(dt); } };
