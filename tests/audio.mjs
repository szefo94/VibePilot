// Headless checks of the soundtrack and the instruments (src/audio/synth.js, songs.js, score.js): no browser, no sound card.
// Run with `npm run test:audio`.
import { INSTRUMENTS, render, zoneOf } from '../src/audio/synth.js';
import { SONGS, TAKES, songOf, takeOf } from '../src/audio/songs.js';
import { chordOf, noteOf, score, voicing } from '../src/audio/score.js';
import { inTune, setTuning } from '../src/audio/tuning.js';

let failures = 0;
const check = (name, wrong) => { if (wrong.length) failures++; console.log(`${wrong.length ? 'FAIL' : 'PASS'} ${name}${wrong.length ? ` ${JSON.stringify(wrong.slice(0, 12))}` : ''}`); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// --- Every instrument at its lowest, middle and highest sample ---
const bad = [], uneven = [], seams = [];
for (const [name, inst] of Object.entries(INSTRUMENTS)) {
    const [lo, hi] = inst.zones ?? [0, 0], notes = inst.zones ? [lo, zoneOf(name, (lo + hi) / 2), zoneOf(name, hi)] : [0];
    for (const midi of notes) {
        const { rate, data } = render(name, midi);
        let peak = 0, mean = 0, broken = 0;
        for (const x of data) { if (!Number.isFinite(x)) broken++; peak = Math.max(peak, Math.abs(x)); mean += x / data.length; }
        if (broken || peak > 0.981 || Math.abs(mean) > 0.02 || data.length !== Math.floor(inst.seconds * rate)) bad.push(`${name} ${midi}: peak ${peak.toFixed(2)}, offset ${mean.toFixed(3)}, ${broken} broken`);
        if (peak < 0.2) uneven.push(`${name} ${midi}: peak ${peak.toFixed(2)}`);
        if (inst.loop) { // the step from the end back to the start is no larger than steps inside the loop
            let most = 0; for (let i = 1; i < data.length; i++) most = Math.max(most, Math.abs(data[i] - data[i - 1]));
            if (Math.abs(data[0] - data.at(-1)) > most) seams.push(name);
        }
    }
}
check('instrumentsAreClean', bad);
check('instrumentsAreHeard', uneven);
check('loopsHaveNoSeam', seams);
check('sameSampleEveryTime', same([...render('snare').data.slice(0, 999)], [...render('snare').data.slice(0, 999)]) ? [] : ['snare']);

// --- Every pitched instrument is in tune: the strongest frequency within a quarter tone of the note, in its middle and top sample ---
const off = [];
for (const [name, inst] of Object.entries(INSTRUMENTS)) for (const midi of inst.zones ? [zoneOf(name, (inst.zones[0] + inst.zones[1]) / 2), zoneOf(name, inst.zones[1])] : []) {
    const { rate, data } = render(name, midi), from = Math.floor(rate * 0.03), n = Math.min(Math.floor(rate * 0.25), data.length - from), hz = 440 * 2 ** ((midi - 69) / 12);
    let best = 0, most = -1;
    for (let cents = -48; cents <= 48; cents += 4) {
        const w = 2 * Math.PI * hz * 2 ** (cents / 1200) / rate; let re = 0, im = 0;
        for (let i = 0; i < n; i++) { const x = data[from + i] * (1 - Math.cos(2 * Math.PI * i / n)); re += x * Math.cos(w * i); im += x * Math.sin(w * i); }
        if (re * re + im * im > most) { most = re * re + im * im; best = cents; }
    }
    if (Math.abs(best) > 12) off.push(`${name} ${midi}: ${best} cents`);
}
check('instrumentsAreInTune', off);

// --- Every song: written out in full, in range, and no wrong notes ---
const form = [], range = [], rubs = [], missing = [];
for (const [song, sections] of Object.entries(SONGS)) {
    for (const s of ['fly', 'boss', 'win']) if (!sections[s]) missing.push(`${song}/${s}`);
    for (const [name, sec] of Object.entries(sections)) {
        const steps = sec.steps ?? 16, at = `${song}/${name}`;
        if (sec.dyn && sec.dyn.length !== sec.bars.length) form.push(`${at}: ${sec.dyn.length} loudnesses for ${sec.bars.length} bars`);
        for (const p of sec.parts) {
            if (!INSTRUMENTS[p.i]) { form.push(`${at}: no instrument ${p.i}`); continue; }
            if (p.tune) { const n = p.tune.trim().split(/\s+/).reduce((sum, w) => sum + Number(w.split(':')[1]), 0); if (n !== steps * sec.bars.length) form.push(`${at} ${p.i}: a tune of ${n} steps for ${steps * sec.bars.length}`); }
            else for (const q of [p.drum ?? p.bass ?? p.arp ?? p.chord].flat()) if (q.length !== steps) form.push(`${at} ${p.i}: '${q}'`);
        }
        score(sec).bars.forEach((bar, i) => { for (const e of bar) {
            const z = INSTRUMENTS[e.name].zones;
            if (z && (e.midi < z[0] - 4 || e.midi > z[1] + 4)) range.push(`${at} ${e.name} ${e.midi}`); // bent too far from a sample
            if (e.part.tune && e.len >= 4 && chordOf(sec.bars[i]).tones.some(t => (e.midi - t + 120) % 12 === 1)) rubs.push(`${at} bar ${i + 1} ${sec.bars[i]}: ${e.name} ${e.midi}`); // a long note a semitone over the chord
        } });
    }
}
check('songsHaveTheirSections', missing);
check('songsAreWrittenOut', form);
check('songsStayInRange', range);
check('songsHaveNoWrongNotes', rubs);
check('placesHaveSongs', [['islands', 'islands'], ['gamer', 'gamer'], ['bathroom', 'bathroom'], ['a new room', 'room'], ['toString', 'room']].filter(([p, s]) => songOf(p) !== s));
check('placesWithTwoSongsPlayBoth', [Object.values(TAKES).flat().every(s => Object.hasOwn(SONGS, s)), takeOf('desert', 0) === 'desert', takeOf('desert', 0.99) === 'desertWind', takeOf('desert', 0, 'desertWind') === 'desertWind', takeOf('barn', 0.99) === 'barn', takeOf('barn', 0, 'desertWind') === 'barn'].map((ok, i) => (ok ? null : i)).filter(x => x !== null));
check('notesAndChords', [noteOf('A4') === 69, noteOf('C#5') === 73, noteOf('Bb4') === 70, same(voicing(chordOf('Dm'), 60), [57, 62, 65])].map((ok, i) => (ok ? null : i)).filter(x => x !== null));

// --- Pickups follow the music's chord ---
const plain = inTune(72);
setTuning(chordOf('Dm'));
check('pickupsAreInTune', [plain === 72, [60, 67, 72, 79, 88].every(m => [2, 5, 9].includes(inTune(m) % 12) && Math.abs(inTune(m) - m) <= 3)].map((ok, i) => (ok ? null : i)).filter(x => x !== null));

console.log(failures ? `${failures} failure(s)` : 'all passed');
process.exit(failures ? 1 : 0);
