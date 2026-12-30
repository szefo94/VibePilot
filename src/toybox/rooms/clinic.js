/**
 * The plush clinic, a Toybox place in files of its own (toybox/rooms.js): an ambulance with no guns, four sneezing plushies,
 * a medical tower defence to guard the clinic tent, and Baron Fever — a sequence-only boss you cure instead of fighting.
 *   triage   rescue four sneezing plush toys around the nursery and bring them to the clinic tent (up to two aboard at once)
 *   ward     a tower defence: five waves on a net of bandages. Aid stations are bought by driving onto their price tags, gates turned by
 *            driving onto levers. PULSE fills stations up, SIREN drives germs back. Lost when the clinic has no health left
 *   boss     Baron Fever (clinicFever.js): three care sequences that bring him from 41.0°C to 36.6°C; the stations help
 * clinicMap.js has the measures, clinicLook.js and clinicRoom.js draw the nursery, clinicModels.js has what moves in it, clinicPlay.js runs the floor.
 */
import { _playClinic, _playKillConfirm } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig } from '../../player/vehicles/ambulance.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { idleFever, spawnFever } from './clinicFever.js';
import { buildClinic } from './clinicLook.js';
import { CLINIC, CLINIC_MAP as map, PADS, PHARMACY } from './clinicMap.js';
import { createSite } from './clinicPlay.js';
import { bossStage } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3();
const far = o => Math.hypot(o.x - rig.t.x, o.z - rig.t.z);
const nearest = list => list.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
const clinicAt = () => _v.set(CLINIC.x, F + 58, CLINIC.z);
const pharmAt = () => _v.set(PHARMACY.x, F + 58, PHARMACY.z);

let current = null;
const siteOf = run => {
    if (!run.room.site) {
        run.room.site = current = createSite();
        current.idle = idleFever(current);
    }
    return run.room.site;
};

// --- Stage 1: Quests — rescue the four sneezing plushies ----------------------------------------------------------------------------
function triage(stage, { run }) {
    const site = siteOf(run);
    site.showStations(false);
    site.to('triage');
    site.setClinicRing(0x52e0a0, true);
    rig.carrying = 0;

    const sick = () => site.patients.filter(o => o.mode === 'sick');
    const aboard = () => site.patients.filter(o => o.mode === 'aboard');

    function tryCare() {
        // First check if Pola is at the clinic drop-off with patients aboard
        if (aboard().length > 0 && Math.hypot(rig.t.x - CLINIC.x, rig.t.z - CLINIC.z) < CLINIC.r + 22) {
            dropOff();
            return;
        }
        // Otherwise pick up nearest sick plushie if room aboard (max 2)
        const p = nearest(sick());
        if (!p || far(p) > 84) return;
        if (aboard().length >= 2) {
            banner('Ambulance is full!', 'Bring these two to the clinic tent first');
            return;
        }
        p.board();
        rig.carrying = aboard().length;
        rig.flashDoor();
        _playClinic('pickup');
        heal(4);
        banner(tr`Picked up ${p.name}!`, aboard().length >= 2 ? 'Full load — drive back to the clinic tent' : 'Take them to the clinic tent, or pick up one more');
    }

    function dropOff() {
        const list = aboard();
        if (!list.length) return;
        for (const o of list) o.deliver();
        rig.carrying = 0;
        rig.flashDoor();
        _playKillConfirm();
        heal(6 * list.length);
        site.ward.supplies = Math.min(120, site.ward.supplies + 8 * list.length);
        const doneCount = site.rescued;
        if (doneCount < 4) banner(tr`Rescued ${doneCount}/4 plushies`, 'Warm tea awaits them inside the tent');
    }

    site.arm({ onCare: tryCare });

    return {
        site, sick, aboard,
        step() {
            // Auto drop-off when driving right onto the clinic cross mat with patients aboard
            if (aboard().length > 0 && Math.hypot(rig.t.x - CLINIC.x, rig.t.z - CLINIC.z) < CLINIC.r - 12) dropOff();
        },
        done: () => site.rescued === 4,
        count: () => `🧸 ${site.rescued}/4 🚑 ${rig.carrying}/2`,
        goal: () => (aboard().length >= 2 || (aboard().length > 0 && !sick().length) ? clinicAt() : nearest(sick())?.at ?? clinicAt()),
        note: () => {
            if (aboard().length >= 2 || (aboard().length > 0 && !sick().length)) {
                return 'Drive back to the red-cross clinic tent in the north to tuck the plushies in.';
            }
            const p = nearest(sick());
            if (p && far(p) < 90) return 'Press [fire] to load the sneezing plushie into the ambulance.';
            return 'Drive up to a sneezing plushie and press [fire] to bring them to the clinic tent.';
        },
        end() {
            rig.clear();
            rig.carrying = 0;
            for (const o of site.patients) if (o.mode !== 'clinic') o.deliver();
        },
    };
}

// --- Stage 2: guard the ward --------------------------------------------------------------------------------------------------------------
const SAID = {
    tea: ['The teapot is up', 'Hot tea for a whole group, and a warm puddle where it lands'],
    mint: ['The mint pot is up', 'Every germ in its circle walks slowly now'],
    bell: ['The bell is up', 'Its note jumps from one germ to the next'],
    plaster: ['The plaster roll is up', 'One strip goes through everything in a straight line'],
    more: ['A stronger station', 'Its circle is wider now, and its remedy works better'],
};
const TAG_NOTES = {
    tea: 'Stay on this tag to put up a teapot. It splashes a whole group and leaves a warm puddle, so it is best at a crossing.',
    mint: 'Stay on this tag to put up a mint pot. It slows down every germ in its circle, so it is best where other stations reach too.',
    bell: 'Stay on this tag to put up a bell. Its note jumps from germ to germ, so it is best where several bandages meet.',
    plaster: 'Stay on this tag to put up a plaster roll. It goes far and through everything in a line, so it is best at the end of a straight bandage.',
    more: 'Stay on this tag to make the station stronger. The dashed circle shows how far it will reach.',
};
const WAVE_NOTES = [
    'Sneezers come in through the door',
    'Quick sniffles from the window slip under a closed gate',
    'A bubble takes four hits before the germ in it feels anything',
    'A cough silences a station, and hot fevers like mint, not tea',
    'The King of Flu himself, with guests from all three sides',
];
function wardStage(stage, { run, lose }) {
    const site = siteOf(run), { ward } = site; let over = false, flips = 0;
    for (const o of site.patients) if (o.mode !== 'clinic') o.deliver(); // (all four are in their beds, also when the first stage was skipped)
    site.showStations(false); site.to('ward'); site.setClinicRing(0x52e0a0, true);
    ward.load({ supplies: Math.max(90, ward.supplies) }); const kept = ward.save();
    site.arm({
        onCare() { if (!over) ward.careAt(rig.t.x, rig.t.z); },
        onPulse() { if (over) return; const n = ward.pulseAt(rig.t.x, rig.t.z); if (n) banner(tr`Filled up ${n} station(s)!`, 'They hurry for a few seconds as well'); },
        onSiren(strong) { if (!over && strong) ward.sirenAt(rig.t.x, rig.t.z); },
    });
    site.bought = ({ kind, level }) => banner(...SAID[level > 1 ? 'more' : kind]);
    site.flipped = () => { if (++flips === 1) banner('The gate has moved', 'What is behind the pencil is closed, the other branch is open'); };
    const front = () => ward.germs.filter(g => !g.hidden).reduce((a, b) => (a && a.left <= b.left ? a : b), null);
    const free = () => PADS.reduce((a, p, i) => (ward.towers[i].level || (a && far(a) <= far(p)) ? a : p), null);
    return {
        site, ward,
        step(dt) {
            if (over) return;
            const events = site.stepWard(dt); site.setClinicRing(ward.health > 60 ? 0x52e0a0 : ward.health > 30 ? 0xf4b63c : 0xff5a4a, true);
            for (const ev of events) if (ev.type === 'wave') banner(tr`Wave ${ev.wave} of ${ward.waves.length}`, WAVE_NOTES[ev.wave - 1]);
            if (!ward.lost) return;
            over = true; _playClinic('cough');
            lose('The clinic caught a cold!', 'Everyone is sneezing again. Put the stations somewhere else this time', () => { ward.load(kept); site.restart(); over = false; });
        },
        done: () => !over && ward.done,
        count: () => `🌊 ${ward.wave}/${ward.waves.length}${ward.next.length && ward.wait < 15.1 * 60 ? ` ⏱️ ${Math.max(0, Math.ceil(ward.wait / 60))}` : ''} · ❤️ ${Math.ceil(ward.health)} · 🩹 ${Math.floor(ward.supplies)}`,
        goal: () => {
            const pad = ward.builtCount < 2 && ward.supplies >= 25 ? free() : null; if (pad) return _v.set(pad.x, F + 52, pad.z);
            const g = front(); if (g) return _v.set(g.x, F + 48, g.z);
            return site.crateReady ? pharmAt() : clinicAt();
        },
        note: () => {
            const { on } = site;
            if (on) return on.need ? tr`You need ${Math.ceil(on.need)} more supplies for this. Soothed germs bring some, and so does the tin by the pharmacy.` : TAG_NOTES[on.what];
            if (ward.builtCount < 2) return 'Drive onto a price tag round one of the crosses on the quilt to put up an aid station. The dashed circle shows how far it reaches.';
            if (ward.towers.some(o => o.hushed > 0)) return 'A cough has silenced a station. Drive near it and press [missile] to wake it up.';
            if (ward.towers.some(o => o.level && o.charge < 25)) return 'A station is running dry. Drive near it and press [missile] to fill it up.';
            if (ward.next.length && ward.wait < 9 * 60) return 'The small arrows show the way of the next germs. Drive onto a red lever plate to close one branch and open the other.';
            if (ward.germs.length) return 'Keep the germs away from the clinic. Press [fire] close to them to soothe them, or [flares] to drive them back.';
            return 'Fetch the supply tin in front of the pharmacy before the next wave comes.';
        },
        end() { site.bought = site.flipped = null; site.to('triage'); rig.clear(); if (ward.health >= 80) banner('The ward held strong!', 'Now someone big is shivering in the armchair...'); },
    };
}

// --- Stage 3: Sequence Boss — Baron Fever -------------------------------------------------------------------------------------------
const fight = bossStage(siteOf);

export default {
    map,
    build: buildClinic,
    stages: {
        triage,
        ward: wardStage,
        boss(stage, tools) {
            const site = siteOf(tools.run);
            site.idle = null;
            site.to('boss');
            const f = fight(stage, tools);
            f.boss.begins();
            return {
                ...f,
                site,
                count: () => f.boss.count(),
                fight: () => false,
                linger: dt => f.boss.rest(dt),
            };
        },
    },
    bosses: {
        fever: {
            name: 'BARON FEVER',
            title: 'shivering under three blankets',
            make: () => spawnFever(current),
            figure: () => new THREE.Group(),
        },
    },
    step(dt, s, run) {
        const site = siteOf(run);
        site.step(dt);
        site.idle?.step(dt);
    },
};
