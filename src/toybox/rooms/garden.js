/**
 * The garden on a summer night, a Toybox place in files of its own (toybox/rooms.js): somebody up there likes tea with milk.
 *   call    a star plays a tune, the bottles on the clothes line play it back: three notes, then five
 *   herd    they come for the toy cows, in three phases: teacups; teacups under glass, which only the sprinkler lifts; the teapot.
 *           A cow is saved by shooting who lifts it. Each that is lost becomes one more lamp of the boss
 *   boss    the Mother Saucer: lamps, two gnomes for her beam, the paddling pool, a jam jar
 * gardenLook.js draws the garden (with gardenYard.js, gardenLight.js, gardenLife.js and gardenPaint.js), gardenModels.js has what moves in it, gardenPlay.js says how that behaves.
 */
import { playGlass } from '../../audio.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { trigger } from '../triggers.js';
import { firefly } from '../crafts/firefly.js';
import { buildGarden, stepGarden } from './gardenLook.js';
import { GARDEN, NIGHT_GARDEN as map } from './gardenMap.js';
import { createGarden, spawnMother, spawnSaucers, spawnTeapot } from './gardenPlay.js';
import { V, asTarget, bossStage, clear, nearest } from './spaceKit.js';

let current = null;
const gardenOf = run => (current = run.room.garden ??= createGarden(scene));

const TUNES = [[1, 3, 2], [1, 3, 2, 0, 4]], HINT = 1.8; // seconds until the pointer shows the next bottle
function call(stage, { run }) {
    const garden = gardenOf(run); const before = V([0, 260, -240]); let round = 0, at = 0, last = -1, cue = -1, show = 0, wait = 1.6, idle = 0, over = 0;
    const hits = garden.bottles.map((o, i) => trigger({ at: o.at, r: 40, by: 'both', label: 'bottle', onSet: () => play(i) })), targets = hits.map(asTarget);
    const listen = () => { show = 0; at = 0; last = -1; wait = 0.8; for (const o of hits) o.rest(); };
    function play(i) {
        if (i === last) { hits[i].arm(); return; } // the rest of the same burst: no tune has a note twice in a row
        garden.ring(i); idle = 0; last = i; const tune = TUNES[round];
        if (i !== tune[at]) { playGlass(0.4); banner('Not quite', 'Watch the star: it shows the next colour'); show = tune.length - 1; cue = tune[at]; wait = 0.7; for (const o of hits) o.rest(); return; }
        if (++at < tune.length) { hits[i].arm(); return; }
        for (const o of hits) o.rest();
        if (++round < TUNES.length) { banner('It answers!', 'And it goes on: five notes now'); listen(); } else { over = 0.01; banner('They have understood', 'What did you say to them?'); }
    }
    return {
        step(dt, s) {
            if (over) { over += s; return; }
            if (show < TUNES[round].length) { if ((wait -= s) <= 0) { const n = cue >= 0 ? cue : TUNES[round][show]; cue = -1; garden.ring(n); garden.star(n); wait = 0.72; if (++show === TUNES[round].length) for (const o of hits) o.arm(); } return; }
            idle += s; for (const o of hits) o.step(dt);
        },
        units: () => targets.filter(o => o.hp && (idle < HINT || o === targets[TUNES[round][at]])), fight: () => idle >= HINT, done: () => over > 1.6, count: () => `${Math.min(8, [0, 3, 8][round] + (over ? 0 : at))}/8`,
        goal: () => (!over && idle >= HINT ? hits[TUNES[round][at]].at : before),
        note: () => (over ? 'Your tune has been heard. Something is coming down from the sky…' : show < TUNES[round].length ? 'Listen to the star and remember in which order its colours light up.' : tr`Now it is your turn. Hit the bottles in the same order of colours. Notes to play: ${TUNES[round].length}.`),
        end() { for (const o of hits) o.dispose(); },
    };
}

const WAVES = [
    { title: 'Flying saucers!', sub: 'These saucers are real, and they are after the cows. Shoot whoever lifts one, and the cow falls back on the blanket.' },
    { title: 'Under glass', sub: 'No shot gets through their glass covers. But they cannot stand water: turn on the tap of the sprinkler by the pool.' },
    { title: 'The harvester', sub: 'A teapot has flown in. Its china stops your shots, so hit the burner under its belly. Mind its beam, it pulls at you, too.' },
];
function herd(stage, { run }) {
    const garden = gardenOf(run); let n = -1, pause = 0.6, units = []; const alive = () => units.filter(u => u.hp > 0);
    const tap = trigger({ at: V([GARDEN.tap[0] - 26, GARDEN.tap[1] + 26, GARDEN.tap[2]]), r: 44, by: 'both', label: 'tap', onSet() { garden.water(); banner('Water!', 'It takes their covers off, for as long as they are wet') ; } }), target = asTarget(tap);
    const send = () => { n++; banner(WAVES[n].title, WAVES[n].sub); units = n === 2 ? [spawnTeapot(garden)] : spawnSaucers(garden, 3, n === 1); };
    const dry = () => n === 1 && alive().length > 0 && !alive().some(u => u.bare), safe = () => garden.cows.filter(c => c.state !== 'gone').length;
    return {
        step(dt, s) {
            tap.step(dt); if (dry() && !garden.raining) { if (!tap.armed) tap.arm(); } else if (tap.armed) tap.rest();
            for (const u of units) if (u.hp <= 0 && !u.over) { u.over = true; u.drop?.(); u.end?.(); }
            if (!alive().length && n < 2 && (pause -= s) <= 0) { pause = 2.2; send(); }
        },
        units: () => (tap.armed ? [target] : alive().filter(u => u.bare !== false || garden.raining)), up: 14, fight: () => true, done: () => n === 2 && !alive().length, count: () => tr`cows: ${safe()}/6`,
        goal: () => (tap.armed ? tap.at : nearest(alive()) ?? garden.cows[2].home),
        note: () => (tap.armed ? 'Turn on THE TAP by the pool: shoot it or fly into it.' : n === 1 && garden.raining ? 'They are wet: the covers are off. FIRE!' : n === 2 ? 'Fly under the teapot and shoot the burner at the bottom of it.' : garden.cows.some(c => c.state === 'lift') ? 'A cow is going up in a beam. Shoot whoever lifts it, and it will fall back!' : tr`Shoot down the saucers with the teacups. Left: ${alive().length}.`),
        end() { tap.dispose(); for (const u of units) { u.drop?.(); if (u.end && !u.over) u.end(); } clear(units); garden.beams.length = 0; },
    };
}

export default {
    map, craft: firefly, build: buildGarden, stages: { call, herd, boss: bossStage(run => { gardenOf(run); }) },
    bosses: { mother: { name: 'THE MOTHER SAUCER', title: 'milk, two sugars, six cows', make: () => spawnMother(current) } },
    step(dt, s, run) { const garden = gardenOf(run); stepGarden(s); garden.step(s); if (!state._playerDown) garden.pull(plane.position, s); },
    downs: (p, r, run) => run.room.garden?.drowns(p, r) ?? false,
};
