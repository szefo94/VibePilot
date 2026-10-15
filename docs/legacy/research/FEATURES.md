# Feature Research

**Domain:** Browser 3D arcade flight-combat game (single-player campaign plus bot-filled multiplayer, PC and mobile)
**Researched:** 2026-10-02
**Confidence:** MEDIUM. Genre conventions (CTF rules, match lengths, progression fairness, tilt vs touch) agree across several independent sources. The exact numbers below (match minutes, cadence seconds, radii) are starting points to tune by playtest, not facts.

**Scope note:** This covers the *new* milestone features only: CTF, co-op vs bots, the MP match loop, persistent progression, the SP campaign, mobile controls and PC controls. The game already has TDM 5v5, PvP, co-op Ace Hunt, Freaky bosses, in-session XP and levels, a debrief, difficulty presets (`DIFFICULTY_PRESETS`, `RIVAL_SKILL` in `src/config.js`), tilt plus two touch wheels (`src/ui/touch.js`), and only two persisted keys today (`vibepilot_hs` high score and the MP callsign, through `src/core/storage.js`).

---

## Satisfaction Model: what "satiated" means here

Players feel satisfied when three nested loops each pay out on time. These are the targets the features below are sized against.

| Loop | Timescale | What pays out | VibePilot status |
|------|-----------|---------------|------------------|
| **Moment** | every 30–90 s | kill, combo, hit marker, lock tone, objective tick, wave cleared, flag picked up | Mostly present (combo, close-kill bonus, notifications). CTF and co-op need their own moment beats. |
| **Match / mission** | 5–10 min | clear win or loss, results screen with *your* contribution itemised, a grade or medals | TDM has an end screen; SP has a debrief. No grades, no itemised XP, and no proper end in co-op. |
| **Session / meta** | 20–30 min, then across days | pilot rank up, an unlock, next campaign mission opened, a personal best beaten | **Missing.** Everything resets on reload. This is the biggest gap behind "a reason to come back". |

**Cadence targets (starting values; tune by playtest):**

- **First flight within 60 s** of page load, with no forced tutorial, and the "this is fun" moment within 90 s. Browser players bounce otherwise. *(LOW: industry blog consensus.)*
- **MP match:** 6–10 min, ended by **score limit OR time limit, whichever comes first**. Ace Combat 7 TDM is 5 min (players complain it is too short); War Thunder Air Arcade runs 8–15 min. *(MEDIUM)*
- **Between matches:** 15–20 s of results plus next-mode preview, then auto-start. No lobby wait when bots can fill the room.
- **Campaign mission:** 4–10 min. A chapter of 3–5 missions is about one 20–40 min session.
- **Co-op run:** 8–12 min (5–8 waves plus a boss wave).
- **Session:** about 3 MP matches or 1 campaign chapter, then a natural stop (clean exit, no "one more" guilt trap). Pilot rank-ups should land about every 1–2 sessions early on and slow down later.
- **Effort to reward:** no match ends with zero visible progress. Even a loss pays XP, with a win bonus on top.

**Bot difficulty scaling (opinionated):**

- **Label bots** ([BOT] tag or icon on the roster, scoreboard and kill feed). This is the industry norm (GTFO, CS, Halo Infinite). Passing bots off as humans backfires when players notice.
- **Make backfill bots competent.** Halo Infinite had to raise its backfill bot difficulty because useless bots made the team that lost a player lose the match too.
- **Use a skill spread inside each team, not one flat tier.** For example, in a 5-bot team: 1 ace, 2 average, 2 weak. Humans get kills, and the ace gives a rival to chase. This also addresses the owner's open question that "most kills are bots shooting bots".
- **Spread the aggro.** Bots should not all focus the human. Cap how many bots target the same human at once (about 2), and prefer bots fighting bots when no human is near.
- **Balance by composition, not by cheating.** Put more or stronger bots on the side with fewer or weaker humans. Avoid visible rubber-banding (aim snapping, bots speeding up), which players read as cheating.
- **SP adapts gently and openly.** After 2–3 failures of the same mission, offer "Retry on Easy?". Never silently lower the difficulty mid-mission.
- **Co-op scales by player count:** enemies per wave about base × (0.6 + 0.4 × players), boss HP × players^0.7.

---

## Feature Landscape

### Table Stakes (Users Expect These)

Missing any of these makes the game feel unfinished or makes players leave.

#### Multiplayer match loop

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Match lifecycle: warmup, live, results, next | Every arena game (Krunker, AC7, WT) runs this loop. A match that never ends, or ends into a void, feels broken. | MEDIUM | TDM already ends at 25 and restarts after 15 s (protocol 11). **Generalise it** into a server-side mode state machine that CTF and co-op plug into. |
| Score limit **and** time limit | Bot-only stalemates and slow rooms would otherwise run forever. AC7 uses a time limit plus a target score. | LOW | Recommend TDM: first to 30 or 8 min. CTF: first to 3 caps or 10 min. On a tie: sudden death, the next score wins (max 2 min), then a draw. |
| Results screen with your own contribution | Players need to see why they won or lost and what they earned. | MEDIUM | Winner, MVP, top pilots, your K/D, objective score, **itemised XP** (kills, objectives, win bonus, first match of the session) and a filling rank bar. Extends `src/mp/match.js`. |
| Join in progress, with a bot replaced by the joiner | io and drop-in games never make you wait for a round. | MEDIUM | The server swaps a bot out of the weaker team for the joiner. Needs server-side bots so they survive host leave. |
| Bots fill empty slots and leavers | Rooms are rarely full. An empty sky equals a dead game. | HIGH | Depends on the server-authoritative bots item. Already true in TDM via host bots. |
| Team auto-balance | Uneven human splits ruin TDM and CTF. | LOW | Balance by human count first, then by bot composition. |
| Next-mode preview and rotation | Players want variety without menu friction. | LOW | Fixed rotation (TDM, CTF, Co-op) per room, shown on the results screen. A vote is a differentiator, not required. |
| Visible bot labels | Trust and clarity. | LOW | Already have rosters; add a tag. |

#### Capture the flag (planes)

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Fly-through pickup with a generous radius | Air CTF (Crimson Skies Flag Heist, Sky Gamblers, Air Combat) picks up by flying through or near the flag. Precision landing would be anti-fun. | MEDIUM | Pickup radius about 50–80 units at combat speed. The existing hoop-ring and tube geometry can frame the flag as a gate to fly through. |
| Classic rules: enemy flag to own base, own flag must be home | This is the convention players know. | MEDIUM | Touching your own *dropped* flag returns it instantly (air-CTF convention). |
| Dropped flag falls and can be caught mid-air | Air-specific twist that makes CTF feel like a flight game. Used in Air Combat CTF. | MEDIUM | The flag falls under gravity from the kill point. It can be grabbed in the air or on the ground. **Auto-return after 30 s** (TF2 uses 60 s; air moves faster). If it lands in the sea, it returns immediately. |
| Carrier is visible to everyone | Without it, pursuit is impossible in a large 3D sky. | LOW | Carrier icon on the minimap or radar for both teams, plus a trail or smoke. Uses the existing minimap and labels. |
| Carrier handicap | Otherwise a fast carrier is uncatchable. Ground CTF slows carriers. | LOW | No dive boost and throttle capped at about 85 %, guns only (no missiles or flares). The carrier must be catchable by a chaser at full throttle. |
| HUD for flag states | "Our flag taken / dropped / returned / captured" is the core CTF information. | LOW | Two flag status icons, notifications and a voice-style radio line. Base direction arrow when carrying. |
| Bots that play the objective | CTF with deathmatch-only bots is pointless, and bots fill most slots. | **HIGH** | Bots need roles: attacker (go for flag), defender (patrol own base), escort (follow own carrier), and chaser (pursue enemy carrier). Assign roles per team at spawn and rebalance on events. This is the riskiest piece of CTF. |
| Base defences off, or weak | Strong base AA makes caps impossible. | LOW | Bases are landmarks, not fortresses. |

#### Co-op vs bots

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Clear win **and** lose condition | The current shared Ace Hunt has no end. Horde modes (Gears) define both. | MEDIUM | **Win:** survive or clear N waves, then the boss wave. **Lose:** the team respawn pool is used up, OR the defended objective (a friendly base or carrier) is destroyed. |
| Escalating, finite waves | Escalation is the core of horde design. A finite count gives a win. | MEDIUM | 5–8 waves: more planes, then tougher tiers (`RIVAL_SKILL` easy to hard), then mixed ground and sea threats. The final wave is a Freaky boss (reuse `bosses.js`). |
| Breather and resupply between waves | Pacing; horde games give a shop or resupply pause. | LOW | 10–15 s with a "Wave 3/7" banner, ammo and HP refill, and revive of downed players. |
| Scaling by player count | Solo through 4 players must all be beatable. | LOW | See the formula above. |
| End screen with a grade | Players need a "how did we do". AC Infinity co-op ranks the team on total destruction. | LOW | Team grade (S to D) from waves, time and deaths, plus per-player contribution. |

#### Persistent progression (browser storage)

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Progress survives reload | The core value is "a reason to come back". Today only the high score persists. | LOW | One versioned profile object (`{v, rank, xp, unlocks, campaign, stats, controls}`) in `src/core/storage.js`, with migration on version bump. |
| Persistent pilot rank, separate from in-match level | Players expect account-level XP (Krunker levels, AC rank). | MEDIUM | **Critical design point:** in-match levels give stat power (`addXP` raises damage, HP and ammo). Persisting *that* would wreck MP fairness and SP boss balance. Persistent rank must be cosmetic or horizontal only. The in-match level keeps resetting each match or mission. |
| Unlocks you can see | Rank-ups without a reward feel empty. | MEDIUM | Paint schemes, tail decals, callsign titles, trail colours, maybe alternative plane models (sidegrades). Cosmetics must reach other players (a protocol field) to matter in MP. |
| Lifetime stats page | Cheap, and players love numbers. | LOW | Kills, wins, caps, bosses, flight hours, best combo. |
| Protection against losing progress | **Safari and iOS delete all script-writable storage (localStorage and IndexedDB) after 7 days without interaction on the site.** Other browsers can evict best-effort storage. | LOW | Call `navigator.storage.persist()`, and offer **export and import of a save code** (copy-paste text) in settings. This is the cheap insurance against the "players lose progress" trigger in Out of Scope. |

#### Single-player campaign

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Ordered missions in chapters, with a mission-select map | The Ace Combat structure. | MEDIUM | 3–4 chapters × 3–5 missions. Linear unlocks, and any cleared mission can be replayed. |
| Objective variety per mission | Ten kill-everything missions in a row is the classic failure of arcade flight campaigns. | MEDIUM–HIGH | Mission types built from existing systems: strike (bases or ground units), intercept (air waves), escort or defend (a friendly unit must survive), hoop or tube course (existing rings), ace duel (rival), and a boss (Freaky). A data-driven mission script (spawns, triggers, objectives, win and lose) is the key piece. |
| Briefing plus in-mission radio as the story | A light story fits the "placeholder story" decision. AC tells most of its story through radio chatter. | LOW | Reuse the existing radio comms (`#quest-comms`): 2–4 lines of briefing text, mid-mission radio triggers, and a short line after the mission. No cutscenes. |
| Mission grade (S–D or 1–3 stars) | AC grades on time plus destruction. It gives replay value and a clear "how well". | LOW | 3 stars: completed, under par time, and at most N deaths or HP lost. Saved as the best result. |
| Instant retry, and checkpoints in long missions | Losing 8 minutes of progress drives players away. AC7 has checkpoints. | MEDIUM | Retry button on failure. A checkpoint at each objective phase for missions over about 5 min. |
| Difficulty chosen per mission | The difficulty presets already exist. | LOW | Remember the choice per profile. Optionally a star or medal bonus for Hard. |
| Progress saved | Obvious. | LOW | Part of the profile object. |

#### Mobile controls

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| 2–3 named presets, selectable in one tap | Sky Gamblers ships three: two "sim" presets with on-screen pitch, roll and yaw, and one casual tilt-aim preset. | MEDIUM | Proposed: **"Arcade stick"** (one virtual stick for pitch and roll with auto-coordinated yaw, auto throttle, big fire buttons); **"Tilt"** (tilt for pitch and roll, touch buttons, recentre); **"Pro dual"** (the current two wheels, full axes plus throttle). |
| Sensible default chosen by testing | Research (MacKenzie, York University): touch controls performed best and were preferred overall. Tilt-to-move with touch-to-aim was a close second. Tilt is inaccurate when lying down. | LOW (code) / HIGH (testing) | **Hypothesis to validate on real phones (H3): "Arcade stick" as the default, Tilt as one tap away.** Do not default to tilt: it fails in bed and on buses, and needs the iOS motion permission prompt. |
| Customise: size, position, opacity, sensitivity, invert, deadzone | Standard in mobile shooters. Thumbs and phones differ. | MEDIUM | A drag-to-place layout editor is the costly part. Sliders are cheap. Persist in the profile. |
| Aim assist on touch | Touch players cannot track like a mouse. Every mobile shooter assists. | MEDIUM | Gentle bullet magnetism, or reticle slowdown near targets, touch only. In MP, keep it modest and only for touch input. |
| Readable HUD at phone size | Already audited (P1.4). Keep it that way when the new mode HUDs arrive. | LOW | CTF and co-op HUD elements need the same phone sweep. |
| iOS motion permission handled | iOS Safari requires a user-gesture call to `DeviceMotionEvent.requestPermission()`. | LOW | Verify the existing TILT button flow on iOS. |

#### PC controls

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Mouse "point and fly" as the arcade default | War Thunder's mouse-aim instructor is the genre standard: you point where to go, and the plane flies there. | MEDIUM | Check whether the existing "mouse steering" is direct-axis or point-to-fly. If direct, add an instructor mode. This is the biggest PC feel lever. |
| Key rebinding | Expected on PC browser games. | MEDIUM | Stored in the profile. The controls list in the UI is generated from the bindings (fixes P3.2 drift for good). |
| Gamepad with standard layout and sensitivity, deadzone and invert | Already supported. Polish only. | LOW | Same sliders as mobile. Show glyphs matching Xbox or DualSense. |
| One-time controls hint for the active device | Backlog P2.5. No forced tutorial. | LOW | Dismissable, shown once per device type. |

### Differentiators (Competitive Advantage)

These are where VibePilot can stand out against other browser and io flight games. They line up with the core value ("always a full match, and a reason to come back").

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Always-full sky: instant MP with no wait** | Most browser MP games die on empty rooms. With server bots, every room is a full 5v5 the moment you press Play. | (comes from server bots) | Market it on the start screen: "Quick Play: join a battle now". |
| **Freaky bosses as co-op finales and campaign chapter bosses** | Kaiju, dragons and krakens in a flight game are memorable. Competitors are all realistic jets. | LOW–MEDIUM | Reuse the existing 10 bosses. Balance band work (P1.2b) feeds directly into this. |
| **Mid-air flag catch** | A moment unique to air CTF: shoot the carrier, dive and catch the falling flag. Highly clippable. | MEDIUM | Make the falling flag visible (streamer, smoke) and give a "SAVE!" notification and bonus. |
| **Medals and awards per match** | Cheap dopamine with variety ("Flag Runner", "Ace Slayer", "Untouchable", "Close Call" for a close kill). | LOW | 8–12 medal types computed from match events. They also feed lifetime stats. |
| **Touch point-to-fly** | The mobile counterpart of War Thunder's mouse aim: drag anywhere to set the direction and the plane flies there. Very few mobile flight games have it. | MEDIUM | Candidate fourth preset. Possibly the best default. Test on real phones. |
| **Rival ace nemesis** | A named bot ace that remembers you across matches ("Viper has shot you down 3 times"). Persisted locally. | LOW–MEDIUM | Builds on the Ace Hunt rivals. Strong emotional hook for little code. |
| **Daily sortie (local, seeded by date)** | A reason to come back without a server: the same seeded map and mission for everyone that day, with a personal best tracked locally. | LOW | Uses the existing seeded maps. No streak penalties (see anti-features). |
| **Co-op campaign missions** | Campaign missions playable with friends reuse the mission scripts. Ace Combat has rarely offered this. | HIGH | Only once the mission framework and server mission state exist. A v2 candidate. |
| **Mode vote on the results screen** | Krunker-style: players feel ownership of the next match. | LOW | Majority of humans, ties to the rotation default. Skip it if a room has a single human. |
| **Share card** | Results screen with a "copy link and image" (score, medals, map seed). Free virality for a web game. | LOW–MEDIUM | Pairs with P2.6 sharing basics. |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| **Persistent stat upgrades (damage, HP, ammo carried across sessions)** | "Progression should make me stronger." The in-session levels already do this. | It breaks MP fairness: veterans would stomp newcomers in a tiny player pool. It also invalidates SP boss tuning (the 30–70 % HP band), and localStorage is trivially editable, so stat saves equal client-side cheating in MP. | Persistent progression is cosmetic or horizontal (paints, titles, sidegrade planes, campaign content). In-match levels stay per match. |
| **Accounts and logins, cloud saves** | "Don't lose my progress." | Out of scope (no DB on the Pi). It adds friction to the first 60 s. | `navigator.storage.persist()` plus an export and import save code. Revisit if players report losses. |
| **Global leaderboards** | Competition. | Client-side scores cannot be trusted with no server persistence. Cheaters top it on day one. | Local personal bests, the daily sortie personal best, and per-match scoreboards (server-owned score). |
| **Ranked mode and skill matchmaking (MMR)** | "Competitive" players. | Needs a large population and persistent identity. With a few humans per room, bots are the opponents. | Room difficulty setting plus a bot skill spread. |
| **Free text chat** | Social. | Moderation burden, abuse, and minors on a public web game. Painful to type on mobile. | Quick-chat or radio wheel ("Need help", "Going for flag", "Defend!") and pings. |
| **Loot boxes, currency shops, battle pass** | Monetisation and engagement copying. | No monetisation goal, and it reads as manipulative. The FOMO cadence conflicts with "satisfying". | Deterministic unlocks by rank and medals. Every unlock is visible in advance ("next: Shark Mouth paint at Rank 7"). |
| **Login-streak penalties, FOMO timers** | Retention. | Punishes players for having a life and creates guilt instead of satisfaction. | Daily sortie with no streak. Rested bonus at most ("first match today +50 % XP"). |
| **Hiding bots as humans** | "Makes the game look busy." | Players notice (pathing, names), and trust collapses. | Label bots and make them good. |
| **Long matches (over 15 min) or round-based elimination with no respawn** | "Epic" battles. | Browser and mobile sessions are short, and no-respawn means sitting out on a phone. | 6–10 min matches with fast respawn (3–5 s). |
| **Realistic or sim flight mode, stall physics expansion** | Flight-sim fans. | A different audience, and it doubles tuning and controls work. | Keep arcade. "Pro dual" controls already give full axes. |
| **Cutscenes, voiced story, branching narrative** | Story ambition. | Out of scope ("placeholder story"). Large asset cost for a no-build web game. | Radio text plus briefing cards. A story can grow later. |
| **Tech-tree grind of dozens of planes (War Thunder style)** | Depth. | Each plane needs models, balance and MP sync. It is a grind, not satisfaction. | A handful (3–5) of distinct sidegrade airframes at most, or cosmetics only this milestone. |
| **Forced tutorial before first flight** | Onboarding. | Kills the 60 s rule. | One dismissable controls hint (P2.5). The first campaign mission doubles as a soft tutorial. |
| **Large rooms (16+ players)** | "More is better." | The Pi 5 is the capacity limit (measure first), and 10 already makes a busy sky. | Keep at most 10 humans plus bots up to the measured cap. |
| **Friendly fire** | Realism. | Griefing, and bots shooting teammates looks broken. | Off. |
| **Kill cam and replays** | Shooter convention. | Needs a recording and playback system across the network. High cost for low value. | Show the killer's name, plane and HP left on death, and a respawn countdown. |

---

## Feature Dependencies

```
[Profile store: versioned localStorage object + persist() + export/import code]
    ├──required by──> [Persistent pilot rank & lifetime stats]
    │                     └──required by──> [Cosmetic unlocks]
    │                                           └──requires──> [Protocol field: cosmetics visible to peers]
    ├──required by──> [Campaign progress & mission grades]
    ├──required by──> [Control presets & customisation persisted]
    └──required by──> [Rival nemesis, daily sortie personal best]

[Server-authoritative bots]   (Active item; HIGH risk)
    ├──required by──> [Bots fill / backfill / survive host leave]
    ├──required by──> [CTF bot roles (attack/defend/escort/chase)]
    ├──required by──> [Co-op waves in MP]
    └──required by──> [Join-in-progress replaces a bot]

[Generic server match state machine (warmup → live → results → next)]
    ├──generalises──> [Existing TDM match end (protocol 11)]
    ├──required by──> [CTF mode]
    ├──required by──> [Co-op waves mode]
    └──required by──> [Mode rotation / vote]

[Match event log (kills, caps, saves, waves, deaths)]
    ├──required by──> [Results screen itemised XP]
    │                     └──feeds──> [Persistent pilot rank]
    └──required by──> [Medals & awards]

[Data-driven mission script (spawns, triggers, objectives, win/lose, par time)]
    ├──required by──> [SP campaign chapters]
    ├──enhances────> [Co-op waves (a wave set = a mission script)]
    └──required by──> [Co-op campaign missions (v2)]

[Control presets]
    ├──requires──> [Real-phone testing (H3) to pick default]
    └──enhanced by──> [Touch point-to-fly preset], [Aim assist (touch)]

[In-match stat levelling (existing addXP)] ──conflicts──> [Persistent power progression]
[In-match stat levelling] ──snowball risk──> [CTF/TDM fairness: consider capping in-match level power in MP modes]
```

### Dependency Notes

- **The profile store comes first:** four Active items (progression, campaign, control presets, unlocks) all write to it. Build one versioned schema once rather than four ad-hoc localStorage keys.
- **Server bots gate most MP features:** CTF without objective-playing bots, and co-op without survivable bots, are not shippable. The server bot work must come before CTF and co-op, or CTF and co-op are built against host bots first and ported later (double work). Prefer server bots first.
- **Generalise the match state machine before adding modes:** TDM's end and restart logic lives in protocol 11. Extracting it into a mode-agnostic lifecycle (with per-mode win checks) makes CTF and co-op mostly "rules plus HUD".
- **The mission script framework is shared:** co-op waves are just a mission whose objective is "clear wave N". Building the campaign's mission script engine before co-op (or at the same time) avoids two spawn and objective systems. SP campaign code lives on `master`, MP modes on `multiplayer`, so put the framework in shared code on `master`.
- **In-match levelling conflicts with fairness:** the existing per-level damage, HP and ammo gains snowball in long MP matches (and bots level up too). Decide per mode whether in-match levels apply. Recommendation: keep them in SP and co-op (it is power fantasy against AI). In TDM and CTF, cap them or reduce the gains.
- **Cosmetics need networking:** a paint only other humans can see motivates unlocking. Add a cosmetic id to the join and state messages (small protocol change).

---

## MVP Definition (for this milestone)

### Launch With (v1)

- [ ] **Profile store** (versioned, `persist()`, export and import code). The foundation for every "come back" feature.
- [ ] **Generic match lifecycle**, with score plus time limits, sudden death, a results screen with itemised XP, and auto-next with a fixed mode rotation. It makes every MP mode feel complete.
- [ ] **Server bots with a skill spread, labels and aggro spreading.** This underpins the always-full sky and bot difficulty.
- [ ] **CTF**: fly-through pickup, carrier handicap and visibility, falling flag with 30 s auto-return, bot roles, first to 3 or 10 min. An Active requirement.
- [ ] **Co-op waves**: 5–8 waves plus a Freaky boss finale, a team respawn pool as the lose condition, breathers, player-count scaling and a grade. An Active requirement.
- [ ] **Persistent pilot rank** with about 15–20 cosmetic unlocks (paints, decals, titles) and lifetime stats. This gives the reason to come back.
- [ ] **Campaign v1**: 3 chapters × 3–4 missions, mixed objective types, radio-text story, 3-star grades, retry and checkpoints, saved progress. An Active requirement.
- [ ] **Mobile presets** (Arcade stick, Tilt, Pro dual) with sliders and a default picked by real-phone tests. An Active requirement.
- [ ] **PC**: point-and-fly mouse mode if missing, rebinding, gamepad sliders, and a first-flight hint. An Active requirement.
- [ ] **Medals** (8–12 types). Cheap, and they make the results screen feel rewarding.

### Add After Validation (v1.x)

- [ ] Mode vote on the results screen. Add when rooms regularly have 2 or more humans.
- [ ] Touch point-to-fly preset. Add if real-phone testing shows the stick presets frustrate new players.
- [ ] Rival nemesis memory. Add once lifetime stats exist.
- [ ] Daily sortie. Add once the campaign mission framework is stable.
- [ ] Drag-to-place touch layout editor. Add if the slider customisation is not enough (feedback).
- [ ] Quick-chat or radio wheel. Add when co-op and CTF see real human teams.
- [ ] Share card on the results screen. Pairs with P2.6.

### Future Consideration (v2+)

- [ ] Co-op campaign missions. Needs the mission scripts running on the server.
- [ ] Sidegrade airframes (3–5 planes with different handling). Needs models, balance and MP sync.
- [ ] Accounts and cloud save. Only if players report lost progress despite export.
- [ ] Additional modes (Keep Away, Base Defence, FFA). Rotation variety after CTF and co-op prove the lifecycle.

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Profile store + export/import | HIGH | LOW | P1 |
| Generic match lifecycle + results | HIGH | MEDIUM | P1 |
| Server bots (skill spread, labels, backfill) | HIGH | HIGH | P1 |
| CTF with bot roles | HIGH | HIGH | P1 |
| Co-op waves with win/lose | HIGH | MEDIUM | P1 |
| Persistent pilot rank + cosmetic unlocks | HIGH | MEDIUM | P1 |
| Campaign v1 (mission scripts, chapters, stars) | HIGH | HIGH | P1 |
| Mobile presets + sliders + tested default | HIGH | MEDIUM | P1 |
| PC point-and-fly + rebinding | MEDIUM–HIGH | MEDIUM | P1 |
| Medals and awards | MEDIUM | LOW | P1 |
| Aim assist on touch | MEDIUM | MEDIUM | P2 |
| Mode vote | MEDIUM | LOW | P2 |
| Rival nemesis | MEDIUM | LOW | P2 |
| Daily sortie | MEDIUM | LOW | P2 |
| Touch point-to-fly preset | MEDIUM (possibly HIGH) | MEDIUM | P2 |
| Layout drag editor | LOW–MEDIUM | MEDIUM | P3 |
| Quick-chat wheel | LOW–MEDIUM | LOW | P3 |
| Co-op campaign | MEDIUM | HIGH | P3 |
| Sidegrade airframes | MEDIUM | HIGH | P3 |

---

## Competitor Feature Analysis

| Feature | Ace Combat 7 / Infinity | War Thunder Air Arcade | Crimson Skies: HRtR | Sky Gamblers: Storm Raiders 2 | Krunker / io games | **VibePilot approach** |
|---------|-------------------------|------------------------|---------------------|-------------------------------|---------------------|------------------------|
| Match length | TDM 5 min with target score (players find it short) | 8–15 min, ticket drain | Score or time per mode | Short quick-play rounds | About 4 min rounds | 6–10 min, score OR time, sudden death |
| CTF | none (TDM, Battle Royal) | none (Ground Strike, Domination) | Flag Heist, Keep Away, Wild Chicken | CTF, Defend the Base | CTF among many modes | Air CTF with a falling, catchable flag |
| Co-op | Infinity: 4+4 co-op vs AI on a timer, team rank sets the payout | none in Arcade | campaign only | Survival co-op | n/a | Finite waves plus a boss finale, team grade |
| Campaign | Linear missions, S–D rank (time + destruction), checkpoints | none | Story campaign, radio-driven | Short campaign | none | 3 chapters, 3-star grades, radio story, checkpoints |
| Progression | Unlocks planes and parts (stat-affecting) | Huge tech tree, stat grind | Plane unlocks | Plane unlocks | Account level gates social features, cosmetics | **Cosmetic and horizontal only**; in-match levels reset |
| Bots | none in MP | AI ground and air targets | AI in SP | Bots fill quick play | Few bots | Labelled bots with a skill spread, always-full rooms |
| PC controls | Pad-first | Mouse-aim instructor (point and fly) | Pad | Pad, keyboard, mouse, trackpad | Keyboard and mouse | Point-and-fly mouse plus keyboard and pad, rebindable |
| Mobile controls | n/a | n/a (separate mobile titles) | n/a | 3 presets: 2 sim, 1 tilt-aim casual | Virtual sticks | 3 presets plus sliders; default chosen by phone tests |
| Next match | Lobby | Back to hangar | Lobby | Lobby | **Vote for map and mode at match end** | Auto-next with rotation, vote later |

---

## Open Questions for Requirements and Owner

1. **TDM limit** (BACKLOG Review item): recommend first to 30 **or** 8 min rather than a bare 25. Needs the owner's decision.
2. **In-match levels in PvP modes:** keep, cap or disable in TDM and CTF? The recommendation is to cap them.
3. **Default mobile preset:** cannot be decided by research. It needs H3 real-phone tests across the presets (and the point-to-fly candidate).
4. **Does existing mouse steering already work as point-and-fly?** Check `src/input.js` before planning PC work.
5. **Portrait support** (BACKLOG Review): stay landscape-only (recommended) unless phone tests show demand.

## Sources

Confidence tags come from the `classify-confidence` seam: websearch alone is LOW, and MEDIUM where cross-checked.

- War Thunder Air Arcade modes and match length: [War Thunder Wiki: Game modes](https://old-wiki.warthunder.com/Arcade_Battles), [WT forum: Air match times](https://forum.warthunder.com/t/air-match-times-need-work/110834), [Steam guide: Air Arcade](https://steamcommunity.com/sharedfiles/filedetails/?id=2935277289). MEDIUM
- War Thunder mouse-aim instructor: [How the Instructor works](https://old-wiki.warthunder.com/Instructor/How_the_instructor_works), [MouseFlight (WT-style controls)](https://github.com/brihernandez/MouseFlight). MEDIUM
- Air CTF rules: [Air Combat wiki: Capture the Flag](https://aircombat.fandom.com/wiki/Capture_the_Flag), [Crimson Skies: HRtR (Wikipedia)](https://en.wikipedia.org/wiki/Crimson_Skies:_High_Road_to_Revenge). MEDIUM
- CTF return timers and carrier penalties: [TF2 Wiki: Capture the Flag](https://wiki.teamfortress.com/wiki/Capture_the_Flag), [Halopedia: CTF](https://www.halopedia.org/Capture_the_Flag), [Call of Duty wiki: CTF](https://callofduty.fandom.com/wiki/Capture_the_Flag). MEDIUM
- Ace Combat: [AC7 Team Deathmatch](https://acecombat.fandom.com/wiki/Team_Deathmatch), [Steam: AC7 matches longer than 5 min?](https://steamcommunity.com/app/502500/discussions/0/3468352315395862922/), [AC Infinity co-op review](https://www.pushsquare.com/reviews/ps3/ace_combat_infinity), [Online Co-Op Missions](https://acecombat.fandom.com/wiki/Online_Co-Op_Missions), [Clear Rank](https://acecombat.fandom.com/wiki/Clear_Rank), [AC7 S-rank checkpoints](https://gamefaqs.gamespot.com/boards/184015-ace-combat-7-skies-unknown/77471449). MEDIUM
- Sky Gamblers presets and modes: [Pocket Gamer: SR2 review](https://www.pocketgamer.com/sky-gamblers-storm-raiders-2/review/), [Nintendo Everything: SR2 review](https://nintendoeverything.com/sky-gamblers-storm-raiders-2-review-nintendo-switch/). MEDIUM
- Krunker progression and voting: [Krunker game modes](https://krunker.io/guides/game-modes/), [Krunker wiki: Experience](https://krunkerio.fandom.com/wiki/Experience). MEDIUM
- Tilt vs touch: [MacKenzie: Tilt-Touch Synergy](https://www.yorku.ca/mack/ec2017.html), [Comparing Order of Control for Tilt and Touch Games](https://www.yorku.ca/mack/ie2014.html). MEDIUM (academic)
- Backfill bots: [Halo Infinite bot difficulty update](https://comicbook.com/gaming/news/halo-infinite-bots-difficulty-update/), [GTFO wiki: Bots](https://gtfo.fandom.com/wiki/Bots). MEDIUM
- Horde design: [Gears Horde 3.0](https://gearsofwar.fandom.com/wiki/Horde_3.0), [Survival mode (Wikipedia)](https://en.wikipedia.org/wiki/Survival_mode). MEDIUM
- DDA and rubber-banding: [Dynamic game difficulty balancing (Wikipedia)](https://en.wikipedia.org/wiki/Dynamic_game_difficulty_balancing), [Game Developer: secrets of DDA](https://www.gamedeveloper.com/design/more-than-meets-the-eye-the-secrets-of-dynamic-difficulty-adjustment). MEDIUM
- Progression fairness: [Horizontal grind (LevelCap News)](https://levelcapnews.com/horizontal-grind-infinite-sideways-progression-replacing-level-caps/), [ResetEra: multiplayer progression](https://www.resetera.com/threads/how-should-progression-in-a-multiplayer-game-be-designed.949989/). LOW–MEDIUM (opinion, but consistent)
- Session length and first minute: [Game Developer: first session length](https://www.gamedeveloper.com/business/how-first-session-length-impacts-game-performance), [Playio: FTUE metrics](https://blog.playio.co/mobile-game-onboarding-retention). LOW
- Reward cadence and results screens: [Skybreak post-match rewards](https://blowback.itch.io/skybreak/devlog/1544286/post-match-rewards-screen), [Game progression design](https://gtstu.com/game-progression-system-design-keep-players-hooked/). LOW
- Browser storage eviction: [Didomi: Apple 7-day cap on script-writable storage](https://support.didomi.io/apple-adds-a-7-day-cap-on-all-script-writable-storage), [MDN: Storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), [Web game save best practices](https://bugnet.io/blog/game-save-best-practices-web). HIGH (MDN plus WebKit policy, cross-checked)
- Codebase facts: `src/game/progression.js` (`addXP` stat gains), `src/core/storage.js`, `src/core/settings.js`, `src/config.js` (`DIFFICULTY_PRESETS`, `RIVAL_SKILL`), `src/ui/touch.js`, `src/mp/flag.js`, `docs/BACKLOG.md`. HIGH

---
*Feature research for: browser arcade flight-combat (VibePilot, subsequent milestone)*
*Researched: 2026-10-02*
