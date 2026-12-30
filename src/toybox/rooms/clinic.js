/**
 * The plush clinic, a Toybox place in files of its own (toybox/rooms.js): an ambulance with no guns, four sneezing plushies,
 * a medical tower defence to guard the clinic tent, and Baron Fever — a sequence-only boss you cure instead of fighting.
 *   triage   rescue four sneezing plush toys around the nursery and bring them to the clinic tent (up to two aboard at once)
 *   ward     ambulance tower defence: build and upgrade six non-violent aid stations (tea, mint, bell), recharge them with
 *            PULSE, scatter germs with SIREN, and fetch supply crates at the pharmacy. Can be lost if clinic calm drops to 0
 *   boss     Baron Fever (clinicFever.js): three escalating non-combat care sequences that bring his fever from 41.0°C to 36.6°C
 * clinicMap.js has the measures, clinicLook.js draws the nursery, clinicModels.js has what moves in it, clinicPlay.js runs the floor.
 */
import { _playClinic, _playKillConfirm } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig } from '../../player/vehicles/ambulance.js';
import { TOWER_KINDS } from '../../sim/clinic.js';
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
    site.showPads(false);
    site.showStations(false);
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
        site.ward.supplies = Math.min(180, site.ward.supplies + 15 * list.length);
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

// --- Stage 2: Ambulance Tower Defence — guard the clinic ward -----------------------------------------------------------------------
function wardStage(stage, { run, lose }) {
    const site = siteOf(run), { ward } = site;
    let over = false, lastWave = 1;
    // Ensure all 4 plushies rest safely at the clinic when Stage 2 begins (even if skipped via debug)
    for (const o of site.patients) if (o.mode !== 'clinic') o.deliver();
    site.showStations(false);
    site.showPads(true);
    site.setClinicRing(0x52e0a0, true);
    ward.load({ supplies: Math.max(95, ward.supplies), towers: PADS.map(() => ({ level: 0, charge: 100 })) });
    const kept = ward.save();

    function nearPad() {
        let best = -1, bestD = Infinity;
        for (let i = 0; i < PADS.length; i++) {
            const d = far(PADS[i]);
            if (d < PADS[i].r + 30 && d < bestD) { bestD = d; best = i; }
        }
        return best;
    }

    function onCare() {
        if (over) return;
        const idx = nearPad();
        if (idx >= 0) {
            const res = ward.buildOrUpgrade(idx);
            if (res.ok) {
                const names = { tea: 'Tea Dispenser', mint: 'Mint Diffuser', bell: 'Lullaby Bell' };
                if (res.recharged) banner('Station recharged!', 'Fresh bandages and full charge');
                else if (res.level === 1) banner(tr`${names[res.kind]} ready!`, 'Press [missile] nearby to recharge and boost it');
                else banner(tr`${names[res.kind]} upgraded!`, 'Stronger reach and calmer waves');
                return;
            }
            if (res.reason === 'funds') {
                banner('Need more supplies!', 'Drive to the green Pharmacy crate on the east or calm germs');
            }
        }
        // Direct ambulance first-aid pulse: calms nearby germs & mends clinic if close
        ward.careAt(rig.t.x, rig.t.z, 118);
    }

    function onPulse() {
        if (over) return;
        const n = ward.rechargeNear(rig.t.x, rig.t.z, 210);
        if (n > 0) banner(tr`Boosted ${n} station(s)!`, 'They work faster for a few seconds');
    }

    function onSiren() {
        if (over) return;
        ward.sirenAt(rig.t.x, rig.t.z, 175);
    }

    site.arm({ onCare, onPulse, onSiren });

    return {
        site, ward, nearPad,
        step(dt) {
            if (over) return;
            site.stepWard(dt);
            site.setClinicRing(ward.health > 60 ? 0x52e0a0 : ward.health > 30 ? 0xf4b63c : 0xff5a4a, true);
            if (ward.wave > lastWave) {
                lastWave = ward.wave;
                banner(tr`Wave ${ward.wave}/3 incoming!`, ward.wave === 3 ? 'Big fever blobs ahead — upgrade your stations!' : 'Fast sniffles on the side lanes');
            }
            if (ward.lost) {
                over = true;
                _playClinic('cough');
                lose('The clinic caught a cold!', 'Everyone is sneezing again. Let us try the ward once more', () => {
                    ward.load(kept);
                    over = false; lastWave = 1;
                });
            }
        },
        done: () => !over && ward.done,
        count: () => `❤️ ${Math.round(ward.health)}% · 🩹 ${ward.supplies} · 🦠 ${ward.germs.length}`,
        goal: () => {
            const unbuilt = PADS.find((_, i) => ward.towers[i].level === 0 && ward.supplies >= TOWER_KINDS[PADS[i].kind].cost);
            if (unbuilt && ward.builtCount < 4) return _v.set(unbuilt.x, F + 52, unbuilt.z);
            const g = ward.germs.slice().sort((a, b) => b.progress - a.progress)[0];
            if (g) return _v.set(g.x, F + 48, g.z);
            return site.crateReady ? pharmAt() : clinicAt();
        },
        note: () => {
            const idx = nearPad();
            if (idx >= 0) {
                const t = ward.towers[idx], price = t.level === 0 ? TOWER_KINDS[t.kind].cost : TOWER_KINDS[t.kind].upCost;
                if (t.level === 0 && ward.supplies >= price) return 'Press [fire] to set up a medical aid station on this pad.';
                if (t.level === 1 && ward.supplies >= price) return 'Press [fire] to upgrade this station, or [missile] to boost it.';
            }
            if (ward.builtCount < 2) return 'Drive onto a marked pad along the roads and press [fire] to build an aid station.';
            if (ward.towers.some(t => t.level > 0 && t.charge < 45)) return 'A station is low on charge. Drive near it and press [missile] to recharge it.';
            if (ward.germs.length) return 'Keep germs away from the clinic: press [fire] to soothe them, [flares] to scatter them, and [missile] to boost stations.';
            return 'Fetch fresh supplies at the Pharmacy crate on the east before the next wave arrives.';
        },
        end() {
            site.showPads(false);
            rig.clear();
            if (ward.health >= 80) banner('The ward held strong!', 'Now someone big is shivering in the armchair...');
        },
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
            site.showPads(false);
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
