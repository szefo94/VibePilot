/**
 * The Toybox's story, "The Broken Lullaby", over the missions as they are: ?toybox=<place>&story. The places and their stages are untouched;
 * the story chooses among them (route.js, script.js), gives them reasons, lets somebody speak, and hides the way to the next one.
 *
 *   storyOf(place)   → what toybox/index.js asks, or null for a place the story does not know:
 *       draw           the stages the chapter wants, as ?draw= has them · stages: kinds of its own
 *       dress(list)    the flight with the story's titles and reasons (and the first chapter's own first stage)
 *       furnish()      what marks the hidden ways, put into the place (doors.js)
 *       arrives(start) the little scene in which the jet turns into what is driven here, or null
 *       begins(i)      stage i begins: what is said then · ends(): the boss is beaten
 *       step(s)        once a step
 *       search()       after the boss: → { step(dt, s) → the place whose hidden way was entered, or null; goal, count, note }, or null at the end
 *       closing(to)    what the results add: { title, text, lines, next: { name, go }, all }
 *
 * The search. Every way out hums the lullaby: louder and quicker the nearer one is, with only the teeth found so far; the way to a side is an
 * octave higher and heard from near by alone. The riddle is on the HUD. After MOTES_S sparks drift towards the main way, after POINT_S the pointer
 * shows it: nobody has to give up. A side is never pointed at; the results say that there was one.
 */
import { playNote, playRebirth } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { reducedMotion } from '../../core/settings.js';
import { GLOW, emit, sparkle } from '../../effects/particles.js';
import { offBackGuard } from '../../game/session.js';
import { copilot } from '../../player/copilot/mode.js';
import { craft } from '../../player/craft.js';
import { plane } from '../../player/plane.js';
import { vehicle } from '../../player/vehicle.js';
import { state } from '../../state.js';
import { radioStory } from '../../ui/questHud.js';
import { placeOf } from '../catalog.js';
import { bannerUp } from '../hud.js';
import { CAST } from './cast.js';
import { arrive } from './arrive.js';
import { furnish } from './doors.js';
import './faces.js';
import { SNAPS_AT, musicBox } from './lullaby.js';
import { PROLOGUE, lullaby } from './prologue.js';
import { MAIN, PIECES, ROUTE, SIDES, waysOut } from './route.js';
import { finish, go, guestsOf, pieces, saga } from './save.js';
import { CHAPTERS } from './script.js';

const PARAMS = new URLSearchParams(location.search);
const HEAR = 950, HEAR_SIDE = 430, GLINT_SIDE = 260, MOTES_S = 40, POINT_S = 90, KNOWN_S = 6;
const GOLD = [1, 0.84, 0.45], SILVER = [0.78, 0.9, 1];
const _d = new THREE.Vector3();
const spoken = lines => (lines ?? []).map(([who, mood, text]) => [CAST[who], mood, text]);

export function storyOf(place) {
    const chapter = CHAPTERS[place.id], road = ROUTE[place.id];
    if (!chapter) return null;
    const first = saga(), known = first.done.includes(place.id), waiting = [];
    let list = [];
    const say = lines => { if (lines?.length) waiting.push(...lines); };
    /** How the finale leans on the guests: the more of them, the fewer mirrors, and the sooner she is dizzy. */
    const help = () => { const n = guestsOf().length; return { mirrors: Math.max(3, 6 - Math.ceil(n / 4)), turns: 8 - 0.3 * n }; };

    return {
        draw: chapter.draw ?? [], stages: { lullaby },
        dress(drawn) {
            const own = s => ({ ...s, why: chapter.why?.[s.id] ?? chapter.why?.[s.kind] ?? s.why, step: chapter.step?.[s.id] ?? chapter.step?.[s.kind] ?? s.step, ...(s.boss?.kind === 'dancer' && { boss: { ...s.boss, ...help() } }) });
            return list = (place.id === MAIN[0] ? [PROLOGUE] : []).concat(drawn).map(own);
        },
        furnish: () => furnish(waysOut(place.id)),
        /** Fresh out of a hidden way in the jet (&via=<the chapter it left>), and not in the jet any more: how it comes in (arrive.js), or null. */
        arrives: start => (PARAMS.get('via') in ROUTE && vehicle() && !reducedMotion() ? arrive(start, { water: road.water === undefined ? null : groundLevel + road.water }) : null),
        begins(i) { const s = list[i]; if (i === 0) say(chapter.intro); say(chapter.before[s.id] ?? chapter.before[s.kind]); },
        ends() {
            finish(place.id); waiting.length = 0; say(chapter.outro);
            const side = waysOut(place.id).find(w => !w.main); if (side && !saga().found.includes(side.to)) say([['teddy', 'worried', chapter.clues[side.to]]]);
        },
        /** Spoken once the flight is on, not behind the start menu; on a phone after the banner, which is in the same place. */
        step() { if (waiting.length && !(bannerUp() && document.body.classList.contains('touch'))) radioStory(spoken(waiting.splice(0)), chapter.own); },
        search() {
            const ways = waysOut(place.id).map(w => ({ ...w, at: new THREE.Vector3(w.at[0], groundLevel + w.at[1], w.at[2]) }));
            if (!ways.length) return null;
            const main = ways[0], teeth = new Set(pieces().map(k => PIECES[k].note).filter(n => n !== undefined));
            let t = 0, mote = 0, glint = 0, heard = null, far = 1, outside = false;
            const tune = musicBox(playNote, { teeth, to: SNAPS_AT, vol: () => (heard ? (heard.main ? 0.12 : 0.1) + 0.7 * (1 - far) ** 1.6 : 0) });
            const dist = w => w.at.distanceTo(plane.position), points = () => t > (known || copilot() ? KNOWN_S : POINT_S); // (the co-pilot flies where the pointer is)
            return {
                ways, get heard() { return heard; }, title: 'Find the way out', clue: chapter.clues[main.to],
                step(dt, s) {
                    t += s;
                    const side = ways.find(w => !w.main && dist(w) < HEAR_SIDE && dist(w) < dist(main)), now = side ?? (dist(main) < HEAR ? main : null);
                    if (now !== heard) { heard = now; tune.rewind(0); tune.shift = now?.main === false ? 12 : 0; }
                    if (heard) { far = dist(heard) / (heard.main ? HEAR : HEAR_SIDE); tune.beat = 0.2 + 0.36 * far; if (tune.index >= SNAPS_AT) tune.rewind(0); tune.step(s); }
                    if ((glint -= s) <= 0) { // the only thing to be seen of it: a glint now and then
                        glint = 0.22; for (const w of ways) if (w.main ? dist(w) < 700 : dist(w) < GLINT_SIDE) { const a = Math.random() * 6.283, q = Math.random() * w.r * 0.7; emit(GLOW, w.at.x + Math.cos(a) * q, w.at.y + (Math.random() - 0.5) * w.r * 0.8, w.at.z + Math.sin(a) * q, { vy: 8, life: 0.9, s0: w.main ? 5 : 3.6, s1: 0.5, color: w.main ? GOLD : SILVER, glow: 1 }); }
                    }
                    if (t > MOTES_S && !points() && (mote -= s) <= 0 && !state._playerDown) { mote = 0.16; _d.subVectors(main.at, plane.position).normalize(); const p = plane.position; emit(GLOW, p.x + _d.x * 40 + (Math.random() - 0.5) * 34, p.y + _d.y * 40 + (Math.random() - 0.5) * 20, p.z + _d.z * 40 + (Math.random() - 0.5) * 34, { vx: _d.x * 95, vy: _d.y * 95, vz: _d.z * 95, life: 1.2, s0: 4, s1: 1, color: GOLD, glow: 1 }); }
                    const into = state._playerDown ? null : ways.find(w => dist(w) < w.r);
                    if (!into) outside = true; else if (outside || t > 3) { sparkle(into.at, into.main ? GOLD : SILVER, 40); playRebirth(); go(into.to); return into.to; }
                    return null;
                },
                goal: () => (points() ? main.at : null), count: () => (heard ? '♪'.repeat(1 + Math.floor((1 - far) * 3.99)) : ''),
                note: () => (heard?.main === false ? 'Something else is humming here, an octave higher' : chapter.clues[main.to]),
            };
        },
        closing(to) {
            const s = saga(), have = pieces(s.done), lines = [], guests = guestsOf(s.done);
            if (road.gain) lines.push([tr`Found: ${tr(PIECES[road.gain].name)}`, tr`${have.length} of ${Object.keys(PIECES).length} pieces of the music box`]);
            if (road.guest) lines.push([tr`Comes to supper: ${tr(road.guest.name)}`, tr`Brings: ${tr(road.guest.dish)}`]);
            if (!road.next) return {
                title: road.title, next: null,
                lines: [...guests.map(id => [tr(ROUTE[id].guest.name), tr(ROUTE[id].guest.dish)]), [tr('THE DANCER'), tr('the plate that was always there')]],
                text: guests.length === SIDES.filter(id => ROUTE[id].guest).length ? 'Twelve dishes, and nobody missing. The lullaby plays to its end, the lid stays open, and everybody sleeps. Even the bear.' : guests.length ? tr`Dishes on the table: ${guests.length + 1} of 12. The lullaby plays to its end, and the lid stays open. Whoever did not come is still awake somewhere: listen for the ways that hum an octave higher.` : 'The lullaby plays to its end, and the lid stays open. It is a quiet supper: there were others who would have come. Listen for the ways that hum an octave higher.',
            };
            const missed = waysOut(place.id).some(w => !w.main && w.to !== to && !s.found.includes(w.to)), next = placeOf(to);
            return { title: road.title, lines, text: missed ? 'There was another way out of here. It hums an octave higher.' : '', next: { name: next.name, go() {
                const u = new URL(location.href); u.searchParams.set('toybox', to); u.searchParams.set('story', ''); if (vehicle() || craft.now) u.searchParams.delete('via'); else u.searchParams.set('via', place.id); for (const k of ['seed', 'draw']) u.searchParams.delete(k); u.searchParams.set('autostart', '');
                offBackGuard(() => location.replace(u.href));
            } } };
        },
    };
}
