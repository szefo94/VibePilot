/**
 * Named extension points, so optional systems plug in without editing the core loop.
 *   frame       (rawDelta)   every rendered frame, after the scene is drawn (main.js)
 *   draw        (rawDelta)   just before the scene is drawn: what borrows the renderer goes here (ui/goalModel.js)
 *   step        (dt)         every simulation step (at most one 60 fps frame), after the AI moved (game/simulation.js)
 *   playerDown  ()           the player was shot down or crashed while RULES.respawn is on (game/respawn.js)
 *   feedback    (facts)      a remark is being made: add what you know of where the player is (feedback/window.js; keys: note.js FACTS)
 *   playlog     (view)       a step is being recorded: say what the player is at (playlog/record.js view; toybox/index.js)
 *   missionEnd  (result)     a Toybox mission is over: { stars, points, seconds, times, crashes, losses, toys } (toybox/index.js)
 *   radarBlips  (blips)      push extra minimap blips at each radar sweep (ui/minimap.js)
 *   notification (text, highlight)  a gameplay notification was shown (ui/notifications.js; device-only ones are not)
 *   worldReady  ()           the world is populated: every unit exists (main.js)
 *   menuReady   ()           the start menu can be used (boot.js), long before there is a game; on a page that opens in the air or in a room: after gameReady
 *   gameReady   ()           the game has been fetched and has run (main.js); its world stands, unless that waits for Start (game/worldLoad.js)
 *   worldDrawn  ()           the first frame with the world in it has been drawn (main.js)
 *   unitHit     (target, amount, weapon, shooter)  a unit was damaged here: by the player (shooter null) or an ace (combat/hits.js; not for remote-applied hits)
 *   rivalDown   (ace)        an ace left the sky: shot down or crashed (entities/rival.js)
 *   aceSpawned  (ace)        an Ace Hunt ace launched (entities/rival.js spawnRival); ace.nemesis marks the pilot's nemesis
 *   aceLevelUp  (ace)        an ace gained a level (entities/rival.js rewardAce)
 *   aceDropped  (ace, weapon, pos, velocity)  an ace released a bomb or napalm (entities/rival.js)
 *   aceImpact   (weapon, pos)        an ace's bomb or napalm hit the ground
 *   bossEvent   (event, boss)        Freaky mode: 'spawn' · 'enrage' · 'leaving' · 'escape' · 'defeat' (entities/bosses.js);
 *                                    'part' · 'stage' (with its banner) · 'guard' · 'blocked' (entities/bossPhases.js)
 *   questEvent  (event, quest)       the Plot (game/quests.js): 'start' · 'progress' · 'complete' · 'arcComplete' · 'bossReturn' · 'call' · 'stop';
 *                                    quest.say = what is said, lines [speaker, mood, text]
 *   talk        (event, face)        the comms panel (ui/questHud.js): 'open' a speaker comes on · 'syllable' its mouth opens · 'close';
 *                                    face = a FACES key of ui/portraits.js
 *   playerFired (weapon, detail)  the player fired: 'gun' | 'missile' | 'bomb' | 'napalm' | 'flare' | 'cry' (combat/weapons.js);
 *                            detail holds live/scratch vectors — read them immediately, don't keep them
 *   playerKill  (target, weapon, kind)  a rewarded kill by this player, after it is applied: kind 'unit' | 'ace'
 *                            (combat/hits.js; not for remote-applied hits or an ace's kills) — career stats listen
 *   interceptors (wave, count, elites)  a wave of interceptors was launched at the player (entities/airUnits.js)
 *   baseDown    (base)       the last unit of a base or wing was destroyed by this player (entities/baseLoss.js)
 *   gameOver    ({ victory, aces })  a single-player run ended: shot down or mission complete; aces = aces downed
 *                            on this page so far (game/gameOver.js)
 *   cosmeticsChanged (cosmetics)  the Hangar saved a new look for the pilot (ui/hangar.js, 03-06)
 *   looksChanged ()              the Hangar saved a new look for another machine than the jet, or a trinket (ui/garage.js)
 *   talk        (event, face)  the radio panel: 'open' · 'syllable' (a mouth opens) · 'close' (audio/director.js gives it a voice)
 *   matchPhase  (phase, m)   a multiplayer match changed phase: warmup · live · results (mp/match.js)
 */
const lists = new Map();
export function onHook(name, fn) { if (!lists.has(name)) lists.set(name, []); lists.get(name).push(fn); }
export function runHooks(name, ...args) { const fns = lists.get(name); if (fns) for (const fn of fns) fn(...args); }
