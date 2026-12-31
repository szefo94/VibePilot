/**
 * Grandmother's kitchen, a Toybox place in files of its own (toybox/rooms.js), played against heat:
 *   steam   nobody sees a thing: the kettle's knob, the window's latch, the hood's cord. The hood then pulls at the plane too
 *   soup    four pots on the fire: turn each off before it boils over, or its part of the stove is scalding for good. Out of
 *           each pot jump pierogi, more of them when it has boiled over
 *   boss    the Mixer: its tools, then its plug, then its motor when it opens its head to cool; or, if drawn, the Toaster (kitchenToaster.js)
 * kitchenLook.js draws the room (with kitchenShell.js, kitchenThings.js, kitchenPaint.js and kitchenShine.js), kitchenModels.js has what
 * moves in the mission, kitchenPlay.js says how that behaves.
 */
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { STAGES } from '../stages.js';
import { trigger } from '../triggers.js';
import { buildKitchen, stirKitchen } from './kitchenLook.js';
import { KITCHEN as map, POTS, SPOT } from './kitchenMap.js';
import { createKitchen, mixerFigure, spawnMixer, spawnPierogi } from './kitchenPlay.js';
import { spawnToaster, toasterFigure } from './kitchenToaster.js';

const V = ([x, y, z]) => new THREE.Vector3(x, groundLevel + y, z);
/** A trigger as the pointer and the scripted pilot see a target. */
const asTarget = t => ({ group: { position: t.at }, get hp() { return t.armed ? 1 : 0; }, set hp(v) { if (v <= 0) t.rest(); } });
const nearest = list => list.reduce((a, b) => (a && a.group.position.distanceToSquared(plane.position) <= b.group.position.distanceToSquared(plane.position) ? a : b), null)?.group.position ?? null;
let current = null;
const kitchenOf = run => (current = run.room.kitchen ??= createKitchen(scene));

function steam(stage, { run }) {
    const k = kitchenOf(run), said = { kettle: ['Kettle off', 'It hisses out'], window: ['Window open', 'The steam goes out to the orchard'], hood: ['Hood on', 'It pulls at everything over the stove: at you too'] };
    const spots = [['kettle', SPOT.kettle, 'shot'], ['window', SPOT.latch, 'both'], ['hood', SPOT.cord, 'both']].map(([name, at, by]) => trigger({ at: V(at), r: 40, by, label: name, onSet() { k.vent(name); banner(...said[name]); } })), targets = spots.map(asTarget), left = () => targets.filter(o => o.hp > 0);
    for (const o of spots) o.arm();
    return {
        step(dt) { for (const o of spots) o.step(dt); }, units: () => targets, fight: () => true, done: () => !left().length && k.clear, count: () => `${3 - left().length}/3`,
        goal: () => nearest(left()), note: () => (left().length ? 'Shoot the knob of the kettle, the latch of the window and the cord of the hood. Each takes away a third of the steam.' : 'It clears…'), end() { for (const o of spots) o.dispose(); },
    };
}

function soup(stage, { run }) {
    const k = kitchenOf(run), crew = []; k.light();
    const send = (i, n) => { crew.push(...spawnPierogi(k, i, n)); };
    const knobs = k.pots.map((o, i) => trigger({ at: o.knobAt, r: 32, by: 'shot', label: POTS[i].name, onSet() { k.off(i); send(i, 1); banner('Burner off', left().length ? 'The others get its gas: they boil faster now' : 'All off. Now the pierogi'); } })), targets = knobs.map(asTarget);
    k.onSpill = i => { knobs[i].rest(); send(i, 3); banner('Boiled over!', 'Scalding soup on the stove: keep off it'); };
    for (const o of knobs) o.arm();
    const left = () => knobs.map((o, i) => i).filter(i => k.pots[i].lit), alive = () => crew.filter(u => u.hp > 0), time = i => (1 - k.pots[i].heat) * POTS[i].seconds, next = () => left().sort((a, b) => time(a) - time(b))[0];
    /** The pot comes first when it is near boiling, or when nobody is about. */
    const urgent = () => { const i = next(); return i !== undefined && (time(i) < 14 || !alive().length) ? i : -1; };
    return {
        step(dt) { for (const o of knobs) o.step(dt); }, units: () => (urgent() >= 0 ? [targets[urgent()]] : alive()), fight: () => true, done: () => !left().length && !alive().length, count: () => `${4 - left().length}/4`,
        goal: () => (urgent() >= 0 ? knobs[urgent()].at : nearest(alive())), note() { const i = next(); return i === undefined ? tr`Shoot the pierogi that fly about the kitchen. Left: ${alive().length}.` : time(i) < 6 ? tr`THE ${POTS[i].name.toUpperCase()} POT IS BOILING OVER! Shoot its knob quickly!` : tr`The ${POTS[i].name} pot will boil over next. Shoot its knob on the front of the stove.`; },
        end() { k.onSpill = null; for (const o of knobs) o.dispose(); for (const u of alive()) { u.hp = 0; destroyAirUnit(u, { reward: false }); } },
    };
}

function boss(stage, tools) {
    kitchenOf(tools.run).settle();
    const fight = STAGES.boss(stage, tools);
    return { ...fight, step(dt, s) { fight.step(dt, s); fight.boss.tick(dt); } };
}

export default {
    map, build: buildKitchen, stages: { steam, soup, boss },
    bosses: { mixer: { name: 'THE MIXER', title: 'three speeds, no mercy', make: () => spawnMixer(current), figure: mixerFigure }, toaster: { name: 'THE TOASTER', title: 'set to nine, stuck on ten', make: () => spawnToaster(), figure: toasterFigure } },
    step(dt, s, run) { const k = kitchenOf(run); k.step(s); stirKitchen(s, k.steam); if (!state._playerDown) k.draft(plane.position, s); },
    downs: (p, r, run) => run.room.kitchen?.scalds(p, r) ?? false,
};
