// The sound in a real browser. Run with `npm run test:audio-browser`; BROWSER_PATH as in browser-probes.mjs.
//   checks   the game page: the music starts on the first gesture, follows a fight, a boss and the end of the run, obeys its own
//            volume, Mute and pause; no error on the way
//   --record <folder> [name …]   instead: writes (all, or the named ones) WAV files made by the game's own sequencer, mixer and effects, to listen to and to measure
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { startServer } from '../scripts/serve.mjs';

const at = process.argv.indexOf('--record'), folder = at > 0 ? process.argv[at + 1] : null, named = at > 0 ? process.argv.slice(at + 2) : [];
const chosen = name => !named.length || named.includes(name);
const site = await startServer(0);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=user-gesture-required'] });
const url = path => `http://127.0.0.1:${site.address().port}/${path}`;
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

if (folder) await record(); else await checks();
await browser.close(); site.close();
console.log(failures ? `${failures} failure(s)` : 'done');
process.exit(failures ? 1 : 0);

async function checks() {
    const page = await (await browser.newContext({ viewport: { width: 900, height: 600 } })).newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(90000);
    await page.goto(url('index.html?autostart&seed=5&invulnerable'));
    const status = (on = page) => on.evaluate(async () => (await import('./src/audio/director.js'))._soundDebug.status());
    const until = async (fn, on = page, ms = 40000) => { let s; for (const end = Date.now() + ms; Date.now() < end; await on.waitForTimeout(200)) { s = await status(on); if (fn(s)) return s; } return null; };
    const silent = await status();
    check('silentBeforeAGesture', silent.song === undefined, silent);
    await page.keyboard.press('Shift');
    check('calmMusicStarts', await until(s => s.song === 'islands' && s.section === 'fly' && s.notes > 12), await status());
    const engine = () => page.evaluate(async () => (await import('./src/audio.js')).engineSoundStarted());
    for (let i = 0; i < 60 && !(await engine()); i++) await page.waitForTimeout(200); // (waitForFunction does not await an async check)
    check('engineRuns', await engine());
    await page.evaluate(async () => { const { _soundDebug } = await import('./src/audio/director.js'); _soundDebug.warm(1); });
    check('aFightHasItsMusic', await until(s => s.section === 'fight'), await status());
    await page.evaluate(async () => { const B = await import('./src/entities/bosses.js'); B.setRemoteBossStatus(() => ({ kind: 'kaiju', name: 'x', title: 'x', color: '#fff', hp: 10, maxHp: 100, enraged: true, phase: 'fight', position: new THREE.Vector3() })); });
    check('aBossHasItsMusic', await until(s => s.section === 'boss' && s.level === 2), await status());
    await page.evaluate(async () => { (await import('./src/entities/bosses.js')).setRemoteBossStatus(null); });
    const quiet = async (key, value, back) => { // no new notes while a volume is at zero
        await page.evaluate(async ([k, v]) => { (await import('./src/core/settings.js')).setSetting(k, v); }, [key, value]);
        await page.waitForTimeout(500); const a = await status(); await page.waitForTimeout(1200); const b = await status();
        await page.evaluate(async ([k, v]) => { (await import('./src/core/settings.js')).setSetting(k, v); }, [key, back]);
        return a.notes === b.notes && !!(await until(s => s.notes > b.notes));
    };
    check('musicVolumeZeroStopsTheMusic', await quiet('musicVolume', 0, 0.6));
    check('muteStopsTheMusic', await quiet('muted', true, false));
    await page.evaluate(async () => { (await import('./src/game/gameOver.js')).triggerGameOver({ victory: true }); });
    check('victoryIsPlayed', await until(s => s.section === 'win'), await status());
    check('thenTheMenuMusic', await until(s => s.section === 'menu'), await status());
    await page.close();
    // A place's own variants: under water in the lake, and a boss that has a song to himself
    let place = null;
    const songIn = async (query, kind) => { // a page of its own each time: a place's scene is heavy
        await place?.close(); place = await (await browser.newContext({ viewport: { width: 480, height: 320 } })).newPage(); place.on('pageerror', e => errors.push(e.message)); place.setDefaultTimeout(90000);
        await place.goto(url(`index.html?${query}&autostart&seed=5&invulnerable`)); await place.keyboard.press('Shift');
        if (kind) await place.evaluate(async k => { await import('./src/toybox/index.js'); const B = await import('./src/entities/bosses.js'); B.setRemoteBossStatus(() => ({ kind: k, name: 'x', title: 'x', color: '#fff', hp: 90, maxHp: 100, enraged: false, phase: 'fight', position: new THREE.Vector3() })); }, kind);
    };
    for (const [query, kind, song, section] of [['toybox=lake', null, 'lake', 'under'], ['toybox=deep', null, 'deep', 'fly'], ['toybox=stream', null, 'stream', 'fly'], ['toybox=desert&song=desert', null, 'desert', 'fly'], ['toybox=desert&song=desertWind', null, 'desertWind', 'fly'], ['toybox=desert&song=desert', 'fennec', 'desert', 'boss'], ['toybox=christmas', 'general', 'christmas', 'boss_general'], ['toybox=christmas', 'cat', 'christmas', 'boss'], ['toybox=rug', 'nutcracker', 'rug', 'boss_nutcracker']]) {
        await songIn(query, kind);
        check(`${query}${kind ? ` against ${kind}` : ''} plays ${section}`, await until(s => s.song === song && s.section === section && s.notes > 12, place), await status(place));
        if (song !== 'desert' || kind) continue;
        await place.evaluate(async () => { (await import('./src/audio/director.js'))._soundDebug.warm(1); }); check('toybox=desert in a fight plays fight', await until(s => s.song === 'desert' && s.section === 'fight', place), await status(place));
    }
    check('noErrors', errors.length === 0, errors);
}

async function record() {
    await mkdir(folder, { recursive: true });
    const page = await (await browser.newContext()).newPage();
    page.on('pageerror', e => { failures++; console.log('ERROR', e.message); }); page.on('console', m => { if (m.type() === 'warning') console.log(m.text()); }); page.setDefaultTimeout(0);
    await page.route('**/listen', r => r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>listen</title><button>go</button>' }));
    await page.goto(url('listen'));
    await page.click('button');
    const save = async (name, base64) => { const pcm = Buffer.from(base64, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); await writeFile(join(folder, `${name}.wav`), Buffer.concat([h, pcm])); console.log('wrote', name); };
    await page.evaluate(() => {
        window.encode = (l, r) => { const d = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { d[2 * i] = Math.max(-1, Math.min(1, l[i])) * 32767; d[2 * i + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; } const u = new Uint8Array(d.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
    });
    // The music, offline: each entry is a list of [section, level, bars] played one after the other
    const TOUR = [['fly', 0, 8], ['fly', 1, 16], ['fly', 2, 8], ['boss', 1, 8], ['boss', 2, 8], ['win', 2, 4]];
    const LISTS = { 'islands-menu': [['menu', 1, 16]], 'islands-flight': [['fly', 0, 8], ['fly', 1, 8], ['fly', 1, 16]], 'islands-fight': [['fight', 2, 32]], 'islands-boss': [['boss', 1, 16], ['boss', 2, 8], ['win', 2, 4]],
        room: TOUR, field: TOUR, wheat: TOUR, roztocze: TOUR, railway: TOUR, snow: TOUR, pond: TOUR, fossil: TOUR, camp: TOUR, clinic: TOUR, hillfort: TOUR, billiards: TOUR, snooker: TOUR, hockey: TOUR, scrap: TOUR, yard: TOUR, pastry: TOUR, birthday: TOUR, blocks: TOUR, sandbox: TOUR, playground: TOUR, gamer: TOUR, bathroom: TOUR, attic: TOUR, workshop: TOUR, kitchen: TOUR, treehouse: TOUR, classroom: TOUR, fort: TOUR, garden: TOUR, planetarium: TOUR, christmas: TOUR, lake: [['under', 1, 16], ['under', 2, 4], ...TOUR], deep: TOUR, stream: TOUR, rug: TOUR, barn: TOUR, desertWind: [['fly', 1, 32]], 'desertWind-fight': [['fight', 2, 16]], 'desertWind-boss': [['boss', 1, 8], ['boss', 2, 8], ['win', 2, 4]], desert: [['fly', 1, 24]], 'desert-fight': [['fight', 2, 16]], 'desert-boss': [['boss', 1, 8], ['boss', 2, 8], ['win', 2, 8]], cafe: TOUR, toyshop: TOUR, belfry: TOUR, fair: TOUR, whitebell: TOUR, raid: TOUR, 'christmas-general': [['boss_general', 1, 16], ['boss_general', 2, 16]], 'rug-nutcracker': [['boss_nutcracker', 1, 16], ['boss_nutcracker', 2, 16]] };
    for (const [name, list] of Object.entries(LISTS)) if (chosen(name)) await save(`music-${name}`, await page.evaluate(async ([song, list]) => {
        const { createPlayer, kit } = await import('./src/audio/player.js'), { SONGS } = await import('./src/audio/songs.js'), S = await import('./src/audio/samples.js'), { buildDesk } = await import('./src/audio/mixer.js');
        const secs = list.map(([s, , bars]) => { const { bpm, steps = 16 } = SONGS[song][s]; return bars * steps * 15 / bpm; }), notes = list.flatMap(([s]) => kit(song, s)).concat([['crash', 0]]);
        S.want(notes); while (!S.ready(notes)) await new Promise(r => setTimeout(r, 50));
        const c = new OfflineAudioContext(2, Math.ceil((secs.reduce((a, b) => a + b, 0) + 4) * 44100), 44100), desk = buildDesk(c), p = createPlayer(c, desk.music);
        let t = 0.06;
        list.forEach(([section, level], i) => { if (section === 'win') { p.want(null); p.sting(song, 'win'); } else p.want({ song, section, level }); t += secs[i]; p.run(t - 0.02); });
        const b = await c.startRendering();
        return window.encode(b.getChannelData(0), b.getChannelData(1));
    }, [name.split('-')[0], list]));
    // The effects and a mock flight, in real time through the page's own desk
    for (const take of ['effects', 'flight', 'flight-effects', 'flight-music', 'tank']) if (chosen(take)) await save(take, await page.evaluate(async take => {
        const M = await import('./src/audio/mixer.js'), A = await import('./src/audio.js'), S = await import('./src/audio/samples.js'), { createPlayer, kit } = await import('./src/audio/player.js'), { setSetting } = await import('./src/core/settings.js'), T = await import('./src/audio/tuning.js'), Amb = await import('./src/audio/ambience.js');
        document.querySelector('button').click(); window.dispatchEvent(new Event('pointerdown'));
        setSetting('volume', 1); setSetting('musicVolume', take === 'flight-effects' || take === 'effects' || take === 'tank' ? 0 : 0.6); setSetting('effectsVolume', take === 'flight-music' ? 0 : 1);
        const c = M.ctx, notes = ['fly', 'fight', 'win'].flatMap(s => kit('islands', s)).concat([['turbine', 0], ['roar', 0], ['wind', 0], ['surf', 0], ['crickets', 0], ['crash', 0]]);
        S.want(notes); while (!S.ready(notes) || c.state !== 'running') await new Promise(r => setTimeout(r, 50));
        const code = URL.createObjectURL(new Blob(['registerProcessor("tap", class extends AudioWorkletProcessor { process([i]) { if (i[0]) this.port.postMessage([i[0].slice(), (i[1] ?? i[0]).slice()]); return true; } })'], { type: 'text/javascript' }));
        await c.audioWorklet.addModule(code);
        const tap = new AudioWorkletNode(c, 'tap', { channelCount: 2, channelCountMode: 'explicit' }), L = [], R = [];
        const { output } = M._desk(); output.connect(tap);
        const wait = s => new Promise(r => setTimeout(r, s * 1000));
        tap.port.onmessage = ({ data: [l, r] }) => { L.push(l); R.push(r); };
        let heat = 0, jet = [0.5, 0.4, 0], on = true;
        const player = createPlayer(c, M.music), beat = setInterval(() => {
            if (take !== 'effects' && take !== 'tank') { player.want({ song: 'islands', section: heat ? 'fight' : 'fly', level: heat ? 2 : 1 }); player.run(c.currentTime + 0.35); T.setTuning(player.key()); }
            if (on && take !== 'effects' && take !== 'tank') { A.updateEngineSound(jet[0], true, { power: jet[1], g: jet[2] }); Amb.updateAmbience('islands', true, { low: 0.4, water: 1, night: false }); }
        }, 40);
        const gun = async n => { for (let i = 0; i < n; i++) { A._playGunShot(); await wait(0.07); } };
        if (take === 'effects') {
            for (const f of [() => A.playUi('move'), () => A.playUi('click'), A._playCollectGreen, A._playCollectYellow, A._playCollectCyan, A._playCollectCyan, A._playCollectCyan, () => A._playEnemyShot(0.9, -0.6), () => A._playEnemyShot(0.2, 0.6), A.playHitMark, A.playHitMark, A._playKillConfirm, A._playPlayerHit, () => A.playFanfare('small'), () => A.playFanfare('big'), A.playPullUp, A.playPullUp, A.playHeartbeat, () => A.playFlyby(1, 0.8), () => A.playWhizz(-0.7), A.playRadio]) { f(); await wait(0.9); }
            for (const face of ['cole', 'voss', 'archivist', 'otto', 'rook', 'unknown', 'signal', 'ace']) { for (let i = 0; i < 8; i++) { A.playSyllable(face); await wait(0.13); } await wait(0.4); }
            for (const f of [A.playDown, A.playSiren, A.playBossRoar]) { f(); await wait(3); }
        } else if (take === 'tank') { // each weapon twice, with a pause after it: shell, shell off a wall, mortar, mine, spring, skittles
            const T = A._playTank, boom = () => A.playExplosion(1.8, 60);
            for (let i = 0; i < 4; i++) { T('shell'); await wait(0.45); } await wait(1); for (let i = 0; i < 2; i++) { T('shell'); await wait(0.35); T('bounce'); await wait(0.8); } await wait(1);
            for (let i = 0; i < 2; i++) { T('mortar'); await wait(0.45); T('whistle'); await wait(0.62); T('crump'); boom(); await wait(1.8); }
            for (let i = 0; i < 2; i++) { T('mine'); await wait(0.6); T('armed'); await wait(1); T('mineBlast'); boom(); await wait(1.8); }
            for (let i = 0; i < 2; i++) { T('spring'); await wait(1.2); } for (const s of [0.07, 0.05, 0.11, 0.06, 0.2, 0.09, 1]) { T('skittle'); await wait(s); }
        } else {
            await wait(6); jet = [1, 1.1, 0]; await wait(5); jet = [1.3, 1.1, 0.8]; A.playFlyby(0.8, -0.8); await wait(2); jet = [1, 0.7, 0.2]; heat = 1; await wait(3);
            for (let k = 0; k < 3; k++) { await gun(12); A.playHitMark(); await wait(0.3); A._playEnemyShot(0.7, 0.5); await wait(0.2); A._playEnemyShot(0.5, 0.4); A.playWhizz(0.5); await wait(0.5); await gun(8); A._playKillConfirm(); A.playExplosion(1, 120); await wait(1.6); A._playMissileLaunch(); await wait(1.8); A.playExplosion(1.6, 200); A._playPlayerHit(); await wait(1.5); }
            A._playCollectGreen(); A.playFanfare('big'); await wait(4);
        }
        clearInterval(beat); on = false; A.updateEngineSound(0, false); output.disconnect(tap);
        const join = parts => { const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { all.set(p, i); i += p.length; } return all; };
        let l = join(L), r = join(R);
        if (c.sampleRate !== 44100) { const o = new OfflineAudioContext(2, Math.ceil(l.length * 44100 / c.sampleRate), 44100), b = o.createBuffer(2, l.length, c.sampleRate), s = o.createBufferSource(); b.copyToChannel(l, 0); b.copyToChannel(r, 1); s.buffer = b; s.connect(o.destination); s.start(); const d = await o.startRendering(); l = d.getChannelData(0); r = d.getChannelData(1); }
        return window.encode(l, r);
    }, take));
}
