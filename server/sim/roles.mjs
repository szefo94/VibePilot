// The objective layer: how a capture-the-flag room's server bots play the flags (CTF-04, D-07 … D-17).
//
// No sockets, no DOM, no clock and no random draw: everything here is a pure function of the room's state (the flag
// engine's flags, the sim's bots and humans, the score), so one seed still gives one match. The shared brain
// (src/sim/ace.js) is not edited (Pitfall 4): this module only writes the data the brain already reads —
// ace.patrol, ai.waypoint, ai.rally and ai.sinceFix — and filters the list of targets the brain picks from.
//
//   quotas(n)                           how n pilots (the team's ace left out) split: { attack, defend, hunt }
//   inferHumanRole(h, arena, team)      the role a human plays, read from where it is and where it is heading
//   createObjective({ arena, flags, sim })
//     arena   the arena row the room plays in (src/net/arena.js): flag sites, routes (lanes, leash, hunt circle), bounds
//     flags   the room's flag engine (flags.mjs): flags[team] { state, by, p, pole }
//     sim     the room's sim (roomSim.mjs): bots (id order = slot order within a team) and humans
//   → { think(bot, frame), targets(bot, list), onFlagEvent(ev), setScore(score), setStalemate(on), reset(),
//       onBotRemoved(id), drainRadio(), roleOf(botId), groupOf(botId), humanRole(humanId), pathOf(botId), nodeOf(botId) }
//     pathOf / nodeOf   the id of the route a bot flies (or null) and the index of the node it heads for — on a route or
//                       round a loop (tests and tests/ctf-balance.mjs read them; nothing here does)
//
// Roles (D-07). A team's ace (slot 0, the director's spec.role 'hunt') always hunts, outside the ratio. The other pilots —
// bots and humans together — split by quotas(): a third each, the remainder to attack first, then to defence. The bots
// fill what the humans leave open (D-08): every INFER_EVERY frames each living human's role is read (inferHumanRole) and
// counts once it was read CONFIRM times in a row; then the bots are dealt the open roles in slot order — a bot keeps
// its role while it is still wanted; one that has to change must have held its role DWELL_FRAMES, and is never a carrier
// or an attacker about to take the flag. A new role goes to the slot made for it first (the director's spec.role: the
// medium airframes attack, the weak ones defend), so five bots fly hunt, attack, attack, defend, hunt.
// At a two-capture difference (D-15, SCORE_SHIFT) the trailing team's quota moves one defender to attack and the leading
// team's one attacker to defence, from the next reading on, and back when the gap closes. Nothing else here reacts to
// the score, and nothing reacts to how the humans fare (no rubber-banding).
//
// What a role writes, every think (roomSim calls think every THINK_EVERY frames per bot, staggered by the bot's index):
//   every bot  no target held → ai.sinceFix = RIVAL.searchTime, so it patrols at once instead of searching the place it
//              last saw someone for ten seconds (T4); and a rally it has no use for is cleared (T1) — an attacker on its
//              lane or route, a carrier and, in a room with landing spots, a chaser keep theirs
//   carrier    (any role, the bot that carries the enemy flag) rallies home by the straight line, through its own flag
//              (rallyThrough) and round again until it has scored — at full tier speed (D-10), alone (A3), under the
//              stalemate's artillery too (D-16): its list of targets is empty, so it never turns to fight, and a rally
//              comes before the brain's detour to a medkit, so a shelled carrier below half its HP still goes home
//   chase      (D-12) a flag under its parachute or on the ground draws the CHASE_MAX nearest bots of each side within
//              CHASE_R — the flag's enemies among attackers and hunters, its owners' defenders first — straight through it
//              (in a room with landing spots by the spot's marked chain where the flag is low: `landings` below)
//   escort     (D-09, D-13) while a human of the team carries, its attackers and hunters hold a loose formation behind it:
//              ESCORT_OFFSETS turned by the carrier's heading, FORMATION_SPACING apart; defenders stay home
//   defend     circles its own flag (routes.defend.radius) and fights only what comes within routes.defend.leash of it (T6)
//   attack     flies a keep-right lane to the enemy flag as a chain of rally points (T2, T7): first the lane's node beside
//              the middle — to the right of its direction of travel, so the two teams' attackers pass two lane widths
//              apart instead of head-on — then through the flag itself. The brain drops a rally within RIVAL.rallyRadius
//              of it, so every think re-aims it: at the node until that is reached, then at a point beyond the flag on the
//              bot's own line through it (a rally at the flag would end 250 short of it). Inside routes.attack.commitR of
//              a flag that is home it fights nobody and takes the flag (T3)
//   hunt       patrols the middle (routes.hunt) and flies to an enemy carrier while there is one
// Under a stalemate (both flags carried, setStalemate — D-16) the hunters and the defenders have one list of targets: the
// enemy carrier and whoever flies with it.
//
// Targets (D-11). Near an enemy carrier that does not fly alone, a bot's list is that group — the carrier and the enemy
// planes within ESCORT_R of it — so the brain's "nearest seen" is the nearest of the group, usually an escort, and no
// bot forces a path to the carrier through the others. An empty list also switches off the brain's ram avoidance (T3),
// so only two bots ever get one on purpose: the lone carrier and the attacker in its last commitR. The brain keeps a
// target it holds without asking for the list again, so roomSim also asks targets() about that one target (targetById):
// a carrier, a committed attacker and a leashed defender let go of a lock their role no longer allows.
//
// A room with routes of its own (Phase 8: the bedroom, src/sim/bedroom.js — D-10, D-11, D-13, D-23). Every branch below is
// taken only when the arena row carries the field it reads (routes.paths, passages, routes.hunt.nodes,
// routes.defend.nodes), so on the islands the layer runs the instructions it always did.
//   paths      routes.paths, by team: three attack routes and one carry route, each a list of nodes { x, y, z, passage?,
//              gate? }. An attacker flies an attack route node to node instead of the lane's node: its record holds the
//              route (`path`) and the index of the node it heads for (`node`), and the layer owns arrival (the brain's own
//              radii, 250 and 200, would swallow every passage): a node is reached within PATH_NODE_R of it, in three
//              dimensions, at a think; a node in open air also once the bot has been within PATH_PASS_R of it and is
//              flying away again (reached) — turned aside by traffic or a pursuer it would otherwise circle a point
//              inside its own turning circle for the rest of its life; a passage node by the tight radius alone. Each
//              think re-aims a rally on the line from the bot through the node, far enough beyond it that the brain keeps
//              it (flyTo), and writes ai.waypoint = the node. Its first attacker life flies the route of its lane's
//              index, and each life after that the next one (`trips`), so every attacker flies the open route, the blade
//              route and the passage route in turn. A new life, a new role or a return from a chase joins the route at
//              the end of the leg nearest to it (enterPath) — never in the middle of a passage it is not in, never at a
//              gate. A route's last node lies in the flag's cylinder, at the cloth's height; past it — the flag was not
//              home — the bot comes round through that node again (ROUND_AGAIN), as the islands' rally through the
//              flag does (that rally itself cannot be used here: the room's edge is too near a flag for it to hold). The
//              carrier flies its team's carry route home the same way; it ends in its own flag's cylinder.
//              routes.attack.commitR is data as on the islands: the bedroom's is the whole room, so an attacker on its
//              route to a flag that is home fights nobody — indoors a fight means leaving the marked way
//   passage    a leg into a node tagged `passage`, and anywhere inside a passage's box: targets() is empty — the bot
//              fights nothing and does not leave its route inside furniture. The run at a fan gate and the pass through
//              it are flown as quietly; waiting at the gate's hold circle it fights what it sees
//   gate       a node with gate.fan lies in the fan's blade plane (D-11, D-23): the bot times its pass, as a human does —
//              by where it crosses, and by waiting when that fails. Heading for the gate it picks its crossing point on
//              the gate's arc — the node and the points up to gate.arc radians either side of it round the hub, on the
//              same ring: for each, its time of arrival is its distance over its speed, and the fan is asked —
//              sim.world.solids.fanHit at sim.world.toEpoch(sim.clock + that time), FAN_GATE_SAMPLES moments over
//              FAN_GATE_WINDOW_MS round it — whether a blade will be within FAN_GATE_R of that point then. It flies at the
//              free point nearest the one it aimed at last (flyTo; ai.waypoint stays the gate node), so its line hardly
//              turns while the place it pierces the plane moves along it. Within FAN_COMMIT_DROP of the plane, closing at
//              FAN_COMMIT_CLIMB or steeper on a heading that crosses within FAN_GATE_R of that point, its own line is read
//              frame by frame for its whole contact shape (passDue): free, the pass is committed — it flies that line
//              straight until it is FAN_CLEAR beyond the plane, whatever a later think would say (a turn begun under the
//              blades ends in them), and the gate node is behind it the moment it is through the plane. A blade on that
//              line, a blade due at every point of the arc, or FAN_ABORT_DROP from the plane with no line: it holds —
//              ai.rally null, its patrol and ai.waypoint the gate's hold circle beside the disc — until it is at that
//              circle (FAN_HOLD_REACH), and then flies the leg from the node before the gate again. While it heads in and
//              while it passes, its record on the sim says so (bot.throughFan): the room's look-ahead then leaves the
//              blades to this reading instead of pushing the bot off the line it is timing. The layer reads sim.clock
//              and sim.world here only
//   exits      (D-13) a living, posed human inside a passage's box is cut off, not followed in: the bots of the other
//              team that hold it as their target (or hunt within CHASE_R of it) are its chasers — by distance to it, then
//              by index — and stay so while it stays in that box. The nearest takes the exit farther from itself, the
//              next the other one, further ones alternate: ai.rally null, ai.sinceFix = RIVAL.searchTime, its patrol and
//              ai.waypoint the exit; and targets() leaves that human out, so the lock is let go and the brain patrols to
//              the exit instead of hunting the hidden spot. The moment the human leaves the box the roles go on as before
//   loops      hunters with no enemy carrier to fly at cycle routes.hunt.nodes, defenders routes.defend.nodes[team]: the
//              record's `node` advances within LOOP_NODE_R of the node, the patrol and ai.waypoint are the node. No rally:
//              they fight what they see on the way (the stalemate and the leash rule as before)
//   landings   (D-12) arena.landings: the flat spots a flag off its pole comes down on (flags.mjs lets it settle nowhere
//              else), each with an `approach` chain of nodes from open air down to just over the spot. The chase of
//              such a flag (the same chasers as on the islands, CHASE_MAX a side) is flown by flyTo, node by node, the
//              flag's own point — CHASE_LIFT over it — being the last: the islands' waypoint through the flag ends 200 u
//              short in the brain and then patrols 400 u over a flag that lies on the floor. A flag the bot turns to
//              while it is still above the whole chain is in open air: straight at it, and past it without a touch
//              straight round at it again, all the way down. A flag it turns to when that is already under the chain's
//              top is reached by the chain — from its first node, or for a bot beside the chain (PATH_PASS_R) from the
//              end of the leg it is beside — down to the lowest node that is not below the flag, then through the flag
//              (followApproach). Once the flag is under the whole chain, about to land or landed, every further pass
//              begins at the chain's lowest node: the marked way in between the furniture, flown in the direction the
//              data gives it. A chaser has a rally, so it takes no target on the way bar one right on top of it
// The roof and the edge a written point is kept under and inside come from the arena too: its ceiling when it has one,
// and arenaSoftInset — the line the bots turn back at.
//
// Radio (D-17): flag events queue lines as ids — { id, by: a bot's name, team } — that server.mjs sends as RADIO and the
// client renders from its own table. Never text. The queue holds RADIO_QUEUE_MAX lines; older ones are dropped unread.
//
// The same seam carries a second, much smaller layer — the allied bots of a co-op wave run (D-31):
//   createAllyObjective({ sim, run, team?, proxies? }) → { think(bot, frame), targets(bot, list), onBotRemoved(id) }
//     sim      the room's sim; run: () => the room's wave run (waves.mjs) or null; team: the wing's (0)
//     proxies  bot ids that stand in for humans (tests/wave-balance.mjs only): leaders like a human, never led
// Every think of a bot of the wing: it flies a loose formation on the nearest living human — ALLY_OFFSETS turned by that
// human's heading, FORMATION_SPACING apart: its patrol is ALLY_PATROL around its place, and from farther than ALLY_REJOIN
// it is called back to it — and with nobody of the wing's humans in the air it circles the wing's start. It never rallies
// (no flight to TDM's centre pole), fights whatever it sees there — the list of targets is untouched — and gives up the
// place it last saw someone after ALLY_SEARCH frames instead of the brain's ten seconds, so it comes back to its human.
// It bombs nothing but a ground wave's base, only while that base stands and only while its human is within ALLY_BOMB_R of
// a standing unit of it (the sim's farm filter is the base's units, ace.farms is on): never the map's other bases, nothing
// at all in a plain wave, and no base its human has not flown to — the wing bombs together (D-31: never a wave won alone
// from afar). The run's enemies (the other team) are left exactly as waves.mjs made them. Like the layer above it writes
// brain data only and draws nothing.
import { Vector3 } from '../../three.module.min.js';
import { MAP_BOUNDARY, RIVAL, ceilingLevel } from '../../src/config.js';
import { arenaSoftInset } from '../../src/net/arena.js';
import { teamSpawn } from '../../src/net/protocol.js';
import { spotAt } from './flags.mjs';

/** The roles a pilot can have. */
export const ROLES = Object.freeze(['defend', 'attack', 'hunt']);
/** Frames between two thinks of one bot (≈ 3 Hz at 60 fps), and between two readings of a team's humans (5 s). */
export const THINK_EVERY = 20, INFER_EVERY = 300;
/** A human's role counts after this many equal readings in a row; a bot keeps a role at least DWELL_FRAMES (15 s). */
export const CONFIRM = 2, DWELL_FRAMES = 900;
/** A human this close to its own flag (level distance, inclusive) is defending it. */
export const R_DEF = 350;
/** Enemy planes this close to their carrier fly with it (D-11); the formation's spacing is the brain's own separation. */
export const ESCORT_R = 300, FORMATION_SPACING = RIVAL.separation;
/** Bots of one side that go for a flag off its pole, and how near they must be (the parachute takes about 25 s: 900 is 19 s of flight). */
export const CHASE_MAX = 2, CHASE_R = 900;
/** A bot this close to an enemy carrier picks its targets from the carrier's group; a defender fights a carrier this close to its own flag. */
export const HUNT_CARRIER_R = 1200, DEFEND_CARRIER_R = 900;
/** The capture difference at which one bot of each team changes sides of the field (D-15). */
export const SCORE_SHIFT = 2;
/** A lane node is reached within the brain's rally radius (it drops the rally there); the flag node is a circle inside the pickup cylinder. */
export const LANE_NODE_R = RIVAL.rallyRadius, ATTACK_RADIUS = 30;
/** An attacker this close to the enemy flag is about to take it: its role is not changed under it. */
const HOLD_R = 250;
/** Where the escorts fly, in the carrier's frame [right, up, forward]: two beside its tail, one behind and above, two further back. */
export const ESCORT_OFFSETS = Object.freeze([[FORMATION_SPACING, 0, -80], [-FORMATION_SPACING, 0, -80], [0, 30, -160], [FORMATION_SPACING, 20, -200], [-FORMATION_SPACING, 20, -200]]);
/** A chaser aims this far over a flag off its pole (the middle of its cylinder: 5 below to 40 above), and this far past it once it is close. */
const CHASE_LIFT = 15, CHASE_THROUGH = 230, CHASE_PATROL = 40;
/** A rally through a flag is set this far beyond it: past the brain's rally radius, so it holds until the bot is through. */
const THROUGH = RIVAL.rallyRadius + 10;
/** A route node is reached within this distance of it, in three dimensions, at a think (a think covers 16 u of flight). */
export const PATH_NODE_R = 24;
/** A route node in open air also counts as reached once the bot has been this near it and is PATH_PASS_SLIP farther from it again. */
export const PATH_PASS_R = 80, PATH_PASS_SLIP = 6;
/** A hunt or defend loop node is reached this near: outside the 200 u inside which the brain would swap the leg for a patrol point of its own. */
export const LOOP_NODE_R = 220;
/** The fan gate: a blade within this distance of the gate node at the bot's time of arrival closes it. */
export const FAN_GATE_R = 24;
/** … asked over this window round that time, */
export const FAN_GATE_WINDOW_MS = 500;
/** … at this many moments of it. */
export const FAN_GATE_SAMPLES = 5;
/**
 * The pass itself: within FAN_COMMIT_DROP of the blade plane (measured straight up or down) and closing on it at least
 * this steeply (the vertical part of its unit heading), the bot's own line through the plane is read — and flown straight
 * until it is FAN_CLEAR beyond the plane.
 */
export const FAN_COMMIT_DROP = 60, FAN_COMMIT_CLIMB = 0.3, FAN_CLEAR = 30;
/** Nearer the blade plane than this with no pass committed, it turns away to the hold circle: a turn begun later ends in the blades. */
export const FAN_ABORT_DROP = 35;
/** A bot held at the gate has reached the hold circle within FAN_HOLD_REACH × its radius of its centre (level), and then flies the leg to the gate again. */
export const FAN_HOLD_REACH = 1.5;
/** The crossing points a gate's arc is tried at are this far apart round the hub, in radians. */
export const FAN_ARC_STEP = 0.1;
/**
 * A bot's contact shape as a pass is read for it: its centre's radius, how far out its wingtips are and their radius
 * (roomSim.mjs SOLID_BOT_R, SOLID_WING_OUT, SOLID_WING_R), and the room a blade is given beyond them.
 */
const FAN_PASS_BODY = 5, FAN_PASS_WING = 12, FAN_PASS_TIP = 3, FAN_PASS_MARGIN = 6;
/** A rally that steers a bot along a route is set this far from it, level: beyond the brain's rally radius by more than a think's flight. */
const RALLY_KEEP = RIVAL.rallyRadius + 30;
/** Past a route's last node a bot comes round again from this many nodes back: 1 — through the flag's own node once more. */
const ROUND_AGAIN = 1;
/** Radio lines kept until the room drains them (a flag event brings two at most; a room that never drains keeps no more). */
export const RADIO_QUEUE_MAX = 16;
/** The order open roles are dealt in when a bot's own slot role is not wanted. */
const DEAL = Object.freeze(['attack', 'defend', 'hunt']);
const NONE = Object.freeze([]);

/** How `n` pilots (the ace left out) split: a third each, the remainder to attack first, then to defence (D-07). */
export function quotas(n) {
    const base = Math.floor(n / 3), r = n % 3;
    return { attack: base + (r >= 1 ? 1 : 0), defend: base + (r === 2 ? 1 : 0), hunt: base };
}

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * The role a human of `team` is playing (D-08), from one look: { p: { x, z }, heading: { x, z } | null (level, unit
 * length), carrying } → 'attack' with the flag; 'defend' within R_DEF of its own flag (inclusive); 'attack' when it is
 * no nearer its own flag than the enemy's and heading for the enemy flag (cos > 0.5); else 'hunt'.
 */
export function inferHumanRole({ p, heading, carrying }, arena, team) {
    if (carrying) return 'attack';
    const own = arena.flags[team], enemy = arena.flags[1 - team], dOwn = flat(p, own), dEnemy = flat(p, enemy);
    if (dOwn <= R_DEF) return 'defend';
    if (heading && dEnemy <= dOwn && dEnemy > 0 && ((enemy.x - p.x) * heading.x + (enemy.z - p.z) * heading.z) / dEnemy > 0.5) return 'attack';
    return 'hunt';
}

export function createObjective({ arena, flags, sim }) {
    const { routes, bounds } = arena;
    const DEFEND_RADIUS = routes.defend.radius, LEASH = routes.defend.leash, COMMIT_R = routes.attack.commitR;
    const roles = new Map();    // bot id → { role, since, lane, leg, body, group, patrol, applied } and, in a room with routes, { path, node, trips, pass, loop, cut }
    const readings = new Map(); // human id → { raw, streak, role }
    const lastInfer = [-Infinity, -Infinity], dirty = [false, false], covered = [null, null], shift = [0, 0];
    let stalemate = false, radio = [];

    // The field, from the table: a team's direction of travel to the enemy flag, the middle, and how far a written point may lie out
    const site = arena.flags, mid = { x: (site[0].x + site[1].x) / 2, z: (site[0].z + site[1].z) / 2 };
    const axis = [0, 1].map(team => {
        const dx = site[1 - team].x - site[team].x, dz = site[1 - team].z - site[team].z, d = Math.hypot(dx, dz) || 1;
        return { x: dx / d, z: dz / d };
    });
    const edgeX = bounds.x - arenaSoftInset(arena) - 5, edgeZ = bounds.z - arenaSoftInset(arena) - 5; // just inside the line the bots turn back at
    const softX = edgeX - 2 * CHASE_PATROL, softZ = edgeZ - 2 * CHASE_PATROL;                   // and with room for a patrol circle around the point
    const roof = (arena.ceiling ?? ceilingLevel) - RIVAL.ceilingMargin - 10;
    const _own = new Vector3(), _enemy = new Vector3(), _node = new Vector3(), _p = new Vector3(), _h = new Vector3();
    // The room's own routes (Phase 8): absent on the islands, where none of the branches that read them is taken
    const passages = arena.passages ?? null, huntNodes = routes.hunt.nodes ?? null, defendNodes = routes.defend.nodes ?? null;
    const attackPaths = routes.paths ? [0, 1].map(team => routes.paths.filter(p => p.team === team && p.role === 'attack')) : null;
    const carryPaths = routes.paths ? [0, 1].map(team => routes.paths.find(p => p.team === team && p.role === 'carry') ?? null) : null;
    const gateOffsets = Array.from({ length: FAN_GATE_SAMPLES }, (_, k) => (k / (FAN_GATE_SAMPLES - 1) - 0.5) * FAN_GATE_WINDOW_MS);
    // The marked ways down to the room's landing spots (D-12), spot → its approach chain as nodes: absent on the islands
    const approaches = arena.landings ? new Map(arena.landings.map(spot => [spot, (spot.approach ?? []).map(([x, y, z]) => ({ x, y, z }))])) : null;

    /** Where a bot aims at team's flag pole: the height pilots fly at, kept inside the pickup cylinder and clear of the ground under it. */
    function aim(team, out) {
        const pole = flags.flags[team].pole, y = Math.min(roof, Math.max(pole.base + RIVAL.groundMargin + 5, Math.min(arena.starts.y, pole.top + arena.pickup.above - 10)));
        return out.set(pole.x, y, pole.z);
    }
    /** Lane node k of `team`'s attackers: beside the middle, to the right of their direction of travel (+Z forward, +Y up: right is −X). */
    function laneNode(team, k, out) {
        const a = axis[team], lane = routes.attack.lanes[k % routes.attack.lanes.length];
        return out.set(mid.x - a.z * lane, arena.starts.y, mid.z + a.x * lane);
    }
    /** A point a bot is sent to, pulled inside the line the bots turn back at (the soft line is their only brake at the wall). */
    const keepIn = v => { v.x = Math.max(-softX, Math.min(softX, v.x)); v.z = Math.max(-softZ, Math.min(softZ, v.z)); return v; };
    const setWaypoint = (ai, v) => { (ai.waypoint ??= new Vector3()).copy(v); };
    /**
     * Rally `ai` through `at`: to a point THROUGH beyond it on the bot's own line to it. The brain drops a rally within its
     * rally radius and then patrols — random points, and a hurt bot turns away to the nearest medkit — so a rally at the flag
     * itself ends 250 short of it; one beyond it holds until the bot is through the cylinder. Past `at` the next think turns it round.
     */
    function rallyThrough(ai, pos, at) {
        const d = flat(pos, at);
        if (d < 1 && ai.rally) return; // on the axis: the line it came by stands
        const k = d < 1 ? 0 : THROUGH / d;
        (ai.rally ??= new Vector3()).set(Math.max(-edgeX, Math.min(edgeX, at.x + (at.x - pos.x) * k)), at.y, Math.max(-edgeZ, Math.min(edgeZ, at.z + (at.z - pos.z) * k)));
    }

    // --- Routes: nodes, passages, the fan gate, loops (a room with routes.paths; never reached on the islands) ----------

    const far = (p, n) => Math.hypot(p.x - n.x, p.y - n.y, p.z - n.z);
    const inBox = (box, p) => p.x >= box.min[0] && p.x <= box.max[0] && p.y >= box.min[1] && p.y <= box.max[1] && p.z >= box.min[2] && p.z <= box.max[2];
    /** The passage whose box holds point p, or null. */
    function passageAt(p) {
        if (passages) for (const g of passages) if (inBox(g.box, p)) return g;
        return null;
    }
    /**
     * Fly `ai` straight at point `at`, height and all: a rally on the line from the bot through the point, RALLY_KEEP away
     * level — the brain drops a rally within its rally radius (measured level) and then patrols by points of its own, so a
     * rally at a node nearer than that would steer nothing. Re-aimed every think; the waypoint is the point itself.
     */
    function flyTo(ai, pos, at) {
        const dx = at.x - pos.x, dy = at.y - pos.y, dz = at.z - pos.z, level = Math.hypot(dx, dz), k = RALLY_KEEP / Math.max(level, 1);
        const ux = level > 1e-6 ? dx / level : 1, uz = level > 1e-6 ? dz / level : 0; // straight up or down: any level direction will do, a unit of it
        (ai.rally ??= new Vector3()).set(pos.x + ux * RALLY_KEEP, pos.y + dy * k, pos.z + uz * RALLY_KEEP);
        setWaypoint(ai, at);
    }
    /** The distance from point p to the leg a → b. */
    function legDistance(p, a, b) {
        const ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, len = ex * ex + ey * ey + ez * ez;
        const t = len > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey + (p.z - a.z) * ez) / len)) : 0;
        return Math.hypot(p.x - a.x - ex * t, p.y - a.y - ey * t, p.z - a.z - ez * t);
    }
    /**
     * Join `path` from `pos`: the record heads for the end of the leg nearest to it (the first node counts as a leg of no
     * length). A leg into a passage node is joined only from inside that passage's box, a leg into a gate never, and the
     * leg out of a gate only from its far side of the blade plane — so nobody is sent into furniture or through the fan
     * by where it happened to be.
     */
    function enterPath(rec, path, pos) {
        const nodes = path.nodes, inside = passageAt(pos);
        let best = 0, bestD = far(pos, nodes[0]);
        for (let i = 1; i < nodes.length; i++) {
            const n = nodes[i], from = nodes[i - 1];
            if (n.gate || (n.passage && inside?.id !== n.passage)) continue;
            if (from.gate && (pos.y - from.y) * (n.y - from.y) <= 0) continue;
            const d = legDistance(pos, from, n);
            if (d < bestD) { bestD = d; best = i; }
        }
        rec.path = path; rec.node = best; rec.pass = null; rec.hold = null; rec.aim = null; rec.loop = null; rec.chain = null; // on a route it is on no loop and no approach chain: `node` is the route's
    }
    /** Is a blade due within FAN_GATE_R of point `c` in the blade plane when a bot with `d` units to fly to it, at `speed` units a frame, gets there? */
    function bladeDue(c, d, speed) {
        const solids = sim.world.solids, eta = d / (Math.max(speed, 0.05) * 60) * 1000;
        if (!solids?.fanHit) return false;
        for (const off of gateOffsets) if (solids.fanHit(c.x, c.y, c.z, FAN_GATE_R, sim.world.toEpoch(sim.clock + eta + off)) !== 0) return true;
        return false;
    }
    /** Where a gate is crossed `turn` radians round the fan's hub from its node: the same ring of the blade plane, written into `out`. */
    function gatePoint(n, turn, out) {
        const cx = arena.fan.c[0], cz = arena.fan.c[2], a = Math.atan2(n.x - cx, n.z - cz) + turn, rho = Math.hypot(n.x - cx, n.z - cz);
        return out.set(cx + Math.sin(a) * rho, n.y, cz + Math.cos(a) * rho);
    }
    /**
     * Where `rec`'s bot crosses the blade plane at gate node n: the point of the gate's arc — n itself and the points up to
     * gate.arc radians either side of it round the hub — where no blade is due when it gets there, the nearest to the one it
     * aimed at last (the node, at first). Written into `out`; null when a blade is due at every one of them.
     */
    function gateAim(rec, n, pos, speed, out) {
        const arc = arena.fan ? n.gate.arc ?? 0 : 0, steps = Math.ceil(arc / FAN_ARC_STEP), last = rec.aim ?? 0;
        let best = null;
        for (let j = -steps; j <= steps; j++) {
            if (steps) gatePoint(n, j * arc / steps, out); else out.set(n.x, n.y, n.z);
            if (bladeDue(out, far(pos, out), speed)) continue;
            if (best === null || Math.abs(j - last) < Math.abs(best - last)) best = j;
        }
        rec.aim = best;
        if (best === null) return null;
        return steps ? gatePoint(n, best * arc / steps, out) : out.set(n.x, n.y, n.z);
    }
    /**
     * Will the fan touch a bot at `pos` flying straight along unit `dir` at `speed` units a frame, wings level, at any frame
     * from now until it is FAN_CLEAR beyond the blade plane? Its contact shape — the centre and both wingtips, as the
     * room tests them (roomSim.mjs) — is asked with FAN_PASS_MARGIN to spare. `frames`: how long it flies to the plane.
     */
    function passDue(pos, dir, speed, frames) {
        const solids = sim.world.solids, last = frames + FAN_CLEAR / Math.max(Math.abs(dir.y) * speed, 0.05), level = Math.hypot(dir.x, dir.z);
        if (!solids?.fanHit) return false;
        const wx = level > 1e-6 ? dir.z / level * FAN_PASS_WING : FAN_PASS_WING, wz = level > 1e-6 ? -dir.x / level * FAN_PASS_WING : 0; // its right wing: level, across its heading
        for (let t = 0; t <= last; t += 2) {
            const x = pos.x + dir.x * speed * t, y = pos.y + dir.y * speed * t, z = pos.z + dir.z * speed * t, at = sim.world.toEpoch(sim.clock + t * 1000 / 60);
            if (solids.fanHit(x, y, z, FAN_PASS_BODY + FAN_PASS_MARGIN, at) !== 0 || solids.fanHit(x + wx, y, z + wz, FAN_PASS_TIP + FAN_PASS_MARGIN, at) !== 0
                || solids.fanHit(x - wx, y, z - wz, FAN_PASS_TIP + FAN_PASS_MARGIN, at) !== 0) return true;
        }
        return false;
    }
    /**
     * Fly `bot` along its record's route: arrival, the fan gate, the next leg. Past the last node it comes round again.
     * `patrol` is written only for a hold at the gate.
     */
    function followPath(rec, bot, ai, pos, patrol) {
        const nodes = rec.path.nodes, speed = bot.ace.fl.speed;
        /** D-11: wait for the gap beside the disc — no rally, its patrol and its waypoint the gate's hold circle. */
        const holdAt = h => { ai.rally = null; patrol.center.set(h.x, h.y, h.z); patrol.radius = h.r; setWaypoint(ai, patrol.center); };
        if (rec.hold) { // waiting; back to the node before the gate once it is at the hold circle
            const g = rec.hold, h = g.gate.hold;
            if (Math.hypot(pos.x - h.x, pos.z - h.z) > h.r * FAN_HOLD_REACH) { holdAt(h); return; }
            rec.hold = null; rec.node = nodes.indexOf(g) - 1; rec.nearTo = null;
        }
        if (!nodes[rec.node].gate && reached(rec, nodes, pos)) { // a gate node is passed by a committed pass alone
            if (++rec.node >= nodes.length) rec.node = Math.max(0, nodes.length - ROUND_AGAIN);
            rec.nearTo = null; // the node it turns to now is approached afresh — the same one again, past a route's end
        }
        if (rec.pass) { // a committed pass: straight on along the line it was timed on
            const g = rec.pass, through = (pos.y - g.node.y) * g.up;
            if (through >= 0 && nodes[rec.node] === g.node) rec.node++; // through the blade plane: the gate node is behind it
            if (through < FAN_CLEAR) { bot.throughFan = true; flyTo(ai, pos, _p.set(pos.x + g.dx * RALLY_KEEP, pos.y + g.dy * RALLY_KEEP, pos.z + g.dz * RALLY_KEEP)); return; }
            rec.pass = null; // clear of the blades: on to the node beyond, and the room's look-ahead minds them again
        }
        const n = nodes[rec.node];
        if (!n.gate?.fan) { flyTo(ai, pos, n); return; }
        // Heading for the gate (D-11, D-23): where on its arc no blade is due, then — close under the plane — its own line read
        const c = gateAim(rec, n, pos, speed, _node);
        let hold = !c;
        if (c) {
            const up = Math.sign(c.y - pos.y) || 1, drop = Math.abs(c.y - pos.y);
            _h.set(0, 0, 1).applyQuaternion(bot.ace.group.quaternion);
            const closing = _h.y * up, run = closing > 0 ? drop / closing : Infinity; // how steeply it closes on the blade plane, and how far it flies to it on this heading
            const wide = closing > 0 ? Math.hypot(pos.x + _h.x * run - c.x, pos.z + _h.z * run - c.z) : Infinity; // how far from its crossing point that heading crosses
            if (drop <= FAN_COMMIT_DROP && closing >= FAN_COMMIT_CLIMB && wide <= FAN_GATE_R) {
                if (passDue(pos, _h, speed, run / speed)) hold = true; // a blade on its very line: no pass
                else { rec.pass = { node: n, up, dx: _h.x, dy: _h.y, dz: _h.z }; bot.throughFan = true; flyTo(ai, pos, _p.set(pos.x + _h.x * RALLY_KEEP, pos.y + _h.y * RALLY_KEEP, pos.z + _h.z * RALLY_KEEP)); return; }
            } else if (drop <= FAN_ABORT_DROP) hold = true; // under the blades and not on its line: round again
        }
        if (hold) { rec.hold = n; rec.holds++; rec.aim = null; holdAt(n.gate.hold); return; }
        bot.throughFan = true; // on its way in: the room's look-ahead would push it off the line it is timing
        flyTo(ai, pos, c);
        setWaypoint(ai, n);
    }
    /**
     * Has `rec`'s bot, at `pos`, reached the node it heads for? Within PATH_NODE_R of it, always. A node in open air also
     * counts once the bot has been within PATH_PASS_R of it and is flying away again — as near as it was going to get: a
     * bot turned aside on its way (traffic, a fight, the look-ahead, a pursuer on its tail) would otherwise circle a point
     * that lies inside its own turning circle for the rest of its life. A passage node is a gate in the furniture: there
     * the tight radius alone.
     */
    function reached(rec, nodes, pos) { return reachedNode(rec, nodes[rec.node], pos); }
    /** … the same for node `n` itself, whatever list it stands in (a loose flag's point at the end of an approach chain). */
    function reachedNode(rec, n, pos) {
        const d = far(pos, n);
        if (d <= PATH_NODE_R) return true;
        if (n.passage) return false;
        if (rec.nearTo !== n || d < rec.near) { rec.nearTo = n; rec.near = d; return false; } // still closing (or a node it has only now turned to)
        return rec.near <= PATH_PASS_R && d > rec.near + PATH_PASS_SLIP;
    }
    /** Is `bot` on a leg it flies quietly — into a passage node, or through a fan gate? */
    function quietLeg(rec) {
        if (!rec?.path) return false;
        const n = rec.path.nodes[rec.node];
        return !!n && !rec.hold && (!!n.passage || !!n.gate || !!rec.pass); // waiting at the hold circle it fights what it sees
    }
    /** Cycle `rec` round a loop of nodes (hunters, defenders): on to the next within LOOP_NODE_R; the patrol and the waypoint are the node. */
    function flyLoop(rec, ai, pos, nodes, patrol) {
        if (rec.loop !== nodes || !(rec.node < nodes.length)) { // a new role or life, or back from a route: join at the node nearest to it
            rec.loop = nodes; rec.path = null; rec.chain = null; rec.node = 0;
            for (let i = 1; i < nodes.length; i++) if (far(pos, nodes[i]) < far(pos, nodes[rec.node])) rec.node = i;
        }
        if (far(pos, nodes[rec.node]) <= LOOP_NODE_R) rec.node = (rec.node + 1) % nodes.length;
        const n = nodes[rec.node];
        patrol.center.set(n.x, n.y, n.z); patrol.radius = CHASE_PATROL;
        setWaypoint(ai, patrol.center);
    }
    /**
     * D-13: the exit `bot` cuts a hidden human off at, or null. A living, posed human of the other team inside a passage's
     * box has chasers — the bots that hold it as their target, the hunters within CHASE_R of it, and whoever was its
     * chaser at its last think while it stays in that box — ordered by distance to it, then by index. The nearest takes
     * the exit farther from itself, the next the other one, further ones alternate. The record's `cut` names the human.
     */
    function exitFor(bot, rec) {
        if (!passages) return null;
        for (const h of sim.humans.values()) {
            if (h.team === bot.team || !h.alive || !h.posed) continue;
            const g = passageAt(h.position);
            if (!g) continue;
            const mine = b => { const r = roles.get(b.id); return !!r && (b.ace.ai.targetId === h.id || (r.cut?.human === h.id && r.cut.passage === g.id) || (r.role === 'hunt' && far(b.ace.group.position, h.position) <= CHASE_R)); };
            if (!mine(bot)) continue;
            const list = [];
            for (const b of sim.bots.values()) if (b.team === bot.team && b.alive && !carries(b) && mine(b)) list.push(b);
            list.sort((a, b) => far(a.ace.group.position, h.position) - far(b.ace.group.position, h.position) || a.index - b.index);
            const lead = list[0].ace.group.position, farExit = far(lead, g.exits[0]) >= far(lead, g.exits[1]) ? 0 : 1, k = list.indexOf(bot);
            const exit = g.exits[k % 2 === 0 ? farExit : 1 - farExit];
            if (rec.cut?.human !== h.id || rec.cut.passage !== g.id) rec.cut = { human: h.id, passage: g.id };
            return _p.set(exit[0], exit[1], exit[2]);
        }
        rec.cut = null; // nobody it chases hides (any more)
        return null;
    }

    /**
     * D-12: the marked way down to loose flag f — { spot, nodes, last } — or null. A flag off its pole in a room with
     * landing spots falls onto one or lies on one (flags.mjs lets it settle nowhere else), and the spot's approach chain
     * descends from open air to just over the spot. A chaser flies the chain down to the flag's own height: `last` is the
     * lowest node that is not below the flag, −1 while the flag is still above the whole chain. null for a spot without
     * a chain and in a room without landing spots (the islands): there the flag is flown at as it always was.
     */
    function approachTo(f) {
        if (!approaches) return null;
        const spot = spotAt(arena, f.p[0], f.p[2]), nodes = spot ? approaches.get(spot) : null; // a falling flag falls straight: p is over its drop point p0
        if (!nodes?.length) return null;
        let last = -1;
        while (last + 1 < nodes.length && nodes[last + 1].y >= f.p[1]) last++;
        return { spot, nodes, last };
    }
    /**
     * Fly `rec`'s bot at loose flag `way` (approachTo) — `at` is the point it aims at in the flag's cylinder — by its
     * spot's marked chain where the flag is low. Every leg is flown by flyTo (a rally, kept through T1: the brain's own
     * waypoint handling ends a leg 200 u short and then patrols 400 u over the flag), and a node — the flag's point too —
     * is reached as an open node of a route is.
     *   A flag it turns to while that is still above the whole chain is in open air: it flies straight at it, and past it
     *   without a touch straight round at it again, all the way down.
     *   A flag it turns to when that is already under the chain's top is reached by the chain: from its first node — or,
     *   for a bot beside the chain already (PATH_PASS_R from a leg, the stretch from the lowest needed node to the flag
     *   counting as the last one), from the end of that leg — down to the lowest node that is not below the flag, then
     *   through the flag.
     *   Once the flag is under the whole chain — about to land, or landed — every further pass begins at the chain's
     *   lowest node: the marked way in between the furniture.
     */
    function followApproach(rec, ai, pos, way, at) {
        const { nodes, last } = way, target = i => (i <= last ? nodes[i] : at);
        if (rec.chain !== way.spot) { // a flag it has only now turned to (or one that came down somewhere else)
            rec.chain = way.spot; rec.nearTo = null;
            let best = 0, bestD = last < 0 ? 0 : Infinity;
            for (let i = 1; i <= last + 1; i++) { const d = legDistance(pos, nodes[i - 1], target(i)); if (d < bestD) { bestD = d; best = i; } }
            rec.node = bestD <= PATH_PASS_R ? best : 0;
        } else if (rec.node > rec.chainLast) rec.node = last + 1; // it was heading for the flag: it still is, however far that has sunk
        rec.chainLast = last;
        if (reachedNode(rec, target(rec.node), pos)) { rec.node = rec.node <= last ? rec.node + 1 : last === nodes.length - 1 ? last : rec.node; rec.nearTo = null; }
        flyTo(ai, pos, target(rec.node));
    }

    const carries = bot => { const f = flags.flags[1 - bot.team]; return f.state === 'carried' && f.by === bot.id; };
    /** The plane behind a flag key ('p<id>' a human, else a bot's id) while it is alive: { id (as the brain's targets name it), position, quaternion }. */
    function plane(key) {
        if (typeof key !== 'string') return null;
        if (key.startsWith('p')) { const h = sim.humans.get(Number(key.slice(1))); return h && h.alive && h.posed ? h : null; }
        const b = sim.bots.get(key);
        return b && b.alive ? { id: b.id, team: b.team, position: b.ace.group.position, quaternion: b.ace.group.quaternion } : null;
    }
    /** The living enemy plane that carries `team`'s flag, or null. */
    const enemyCarrier = team => (flags.flags[team].state === 'carried' ? plane(flags.flags[team].by) : null);
    /** The living human of `team` that carries the enemy flag, or null (escorts form around humans only, A3). */
    function humanCarrier(team) {
        const f = flags.flags[1 - team];
        if (f.state !== 'carried' || typeof f.by !== 'string' || !f.by.startsWith('p')) return null;
        const h = plane(f.by);
        return h && h.team === team ? h : null;
    }
    /** The level unit heading of a pose, written into `out` (y 0); null when it points straight up or down. */
    function headingOf(q, out) {
        out.set(0, 0, 1).applyQuaternion(q);
        out.y = 0;
        return out.lengthSq() > 1e-6 ? out.normalize() : null;
    }
    const teamBots = team => [...sim.bots.values()].filter(b => b.team === team); // id order: slot order within a team

    // --- Roles ---------------------------------------------------------------------------------------------------

    function setRole(bot, role, frame) {
        const rec = roles.get(bot.id);
        if (rec) { rec.role = role; rec.since = frame; rec.lane = null; rec.leg = 0; rec.applied = false; rec.path = null; rec.loop = null; rec.chain = null; }
        else roles.set(bot.id, { role, since: frame, lane: null, leg: 0, body: null, group: null, patrol: { center: new Vector3(), radius: 0 }, applied: false,
            path: null, node: 0, trips: 0, pass: null, hold: null, holds: 0, aim: null, nearTo: null, near: Infinity, loop: null, cut: null, chain: null, chainLast: -1 }); // the route it flies, the node it heads for, attacker lives begun, a committed fan pass, the gate it waits at (and how often it has), its loop, the human it cuts off, the landing spot whose approach chain it flies
    }
    /** May `bot` be given another role now? Not before it has held this one DWELL_FRAMES, not with the flag, not about to take it. */
    function mayChange(bot, rec, frame) {
        if (frame - rec.since < DWELL_FRAMES || carries(bot)) return false;
        return !(rec.role === 'attack' && bot.alive && flat(bot.ace.group.position, site[1 - bot.team]) < HOLD_R);
    }

    /** Read every living human of `team` once: a role counts from its first reading, and a new one after CONFIRM equal readings. */
    function inferHumans(team) {
        for (const id of readings.keys()) if (!sim.humans.has(id)) readings.delete(id);
        for (const h of sim.humans.values()) {
            if (h.team !== team || !h.alive || !h.posed) continue; // down or not flying yet: its last reading stands
            const f = flags.flags[1 - team];
            const raw = inferHumanRole({ p: h.position, heading: headingOf(h.quaternion, _h), carrying: f.state === 'carried' && f.by === `p${h.id}` }, arena, team);
            const r = readings.get(h.id);
            if (!r) { readings.set(h.id, { raw, streak: 1, role: raw }); continue; }
            r.streak = raw === r.raw ? r.streak + 1 : 1;
            r.raw = raw;
            if (r.streak >= CONFIRM) r.role = raw;
        }
    }

    /**
     * Deal `team`'s bots their roles: a pure function of the slot order, the humans' read roles, the score shift and the
     * roles held (no draw). The ace hunts; the rest fill quotas(bots + humans) less what the humans play.
     */
    function assign(team, frame) {
        const mine = teamBots(team), rest = [];
        for (const b of mine) {
            if (b.spec?.role === 'hunt') { if (roles.get(b.id)?.role !== 'hunt') setRole(b, 'hunt', frame); } else rest.push(b);
        }
        const played = { attack: 0, defend: 0, hunt: 0 };
        let humans = 0;
        for (const h of sim.humans.values()) {
            if (h.team !== team) continue;
            humans++;
            const role = readings.get(h.id)?.role;
            if (role) played[role]++;
        }
        const q = quotas(rest.length + humans);
        if (shift[team] > 0 && q.defend > 0) { q.defend--; q.attack++; }      // trailing by SCORE_SHIFT: one more goes for the flag
        else if (shift[team] < 0 && q.attack > 0) { q.attack--; q.defend++; } // leading by it: one more stays home
        const want = { attack: Math.max(0, q.attack - played.attack), defend: Math.max(0, q.defend - played.defend), hunt: Math.max(0, q.hunt - played.hunt) };
        // More open roles than bots (the humans crowd one role, or were not read yet): the second hunter goes first — the ace
        // hunts anyway — then the fuller of the other two
        for (let over = want.attack + want.defend + want.hunt - rest.length; over > 0; over--) want[want.hunt > 0 ? 'hunt' : want.attack >= want.defend ? 'attack' : 'defend']--;
        // Who keeps its role: first the bots that fly the role their slot is made for, then the others — so when a shifted
        // quota goes back, it is the medium airframe that attacks again and the weak one that stays home
        const kept = new Set();
        for (const natural of [true, false]) {
            for (const b of rest) {
                const rec = roles.get(b.id);
                if (!rec || kept.has(b) || (rec.role === b.spec?.role) !== natural || !(want[rec.role] > 0)) continue;
                want[rec.role]--;
                kept.add(b);
            }
        }
        const free = rest.filter(b => !kept.has(b));
        for (const b of free) {
            const rec = roles.get(b.id), own = b.spec?.role, next = want[own] > 0 ? own : DEAL.find(r => want[r] > 0);
            if (!next || (rec && !mayChange(b, rec, frame))) continue; // it keeps its role for now; the open one waits for the next deal
            want[next]--;
            setRole(b, next, frame);
        }
        // Lanes: an attacker keeps its lane; a new one takes the first that is free
        const used = new Set();
        for (const b of rest) { const rec = roles.get(b.id); if (rec?.role === 'attack' && rec.lane !== null) { if (used.has(rec.lane)) rec.lane = null; else used.add(rec.lane); } }
        for (const b of rest) {
            const rec = roles.get(b.id);
            if (rec?.role !== 'attack' || rec.lane !== null) continue;
            let k = 0;
            while (used.has(k)) k++;
            rec.lane = k;
            used.add(k);
        }
    }

    // --- Groups: who goes for a flag off its pole, who escorts ----------------------------------------------------

    /** The bots of `side` that go for team `flagTeam`'s flag while it falls or lies on the ground: at most CHASE_MAX, by role, then distance. */
    function chasers(flagTeam, side) {
        const f = flags.flags[flagTeam];
        if (f.state !== 'falling' && f.state !== 'ground') return NONE;
        const at = _p.set(f.p[0], 0, f.p[2]), list = [];
        for (const b of sim.bots.values()) {
            if (b.team !== side || !b.alive || carries(b)) continue;
            const role = roles.get(b.id)?.role, d = flat(b.ace.group.position, at);
            if (d > CHASE_R || (side !== flagTeam && role === 'defend')) continue; // the flag's enemies: attackers and hunters only
            list.push({ b, d, first: side === flagTeam && role === 'defend' ? 0 : 1 }); // its owners: the defenders first, then anyone
        }
        list.sort((x, y) => x.first - y.first || x.d - y.d || x.b.index - y.b.index);
        return list.slice(0, CHASE_MAX).map(e => e.b);
    }
    /** The flag `bot` is sent for (its own to return, the enemy's to catch), or null. Its own team's flag comes first. */
    function chaseFlag(bot) {
        for (const flagTeam of [bot.team, 1 - bot.team]) if (chasers(flagTeam, bot.team).includes(bot)) return flags.flags[flagTeam];
        return null;
    }
    /** The escorts of a human carrier of `team`: its living attackers and hunters, in slot order. */
    const escorts = team => teamBots(team).filter(b => b.alive && !carries(b) && roles.get(b.id)?.role !== 'defend');

    // --- The think ---------------------------------------------------------------------------------------------

    function think(bot, frame) {
        const team = bot.team;
        if (frame - lastInfer[team] >= INFER_EVERY) { lastInfer[team] = frame; dirty[team] = false; inferHumans(team); assign(team, frame); }
        else if (dirty[team] || !roles.has(bot.id)) { dirty[team] = false; assign(team, frame); }
        const rec = roles.get(bot.id);
        if (!rec || !bot.alive) return;
        const ace = bot.ace, ai = ace.ai, pos = ace.group.position, role = rec.role;
        if (rec.body !== ace) { // a new life: the lane starts over — and in a room with routes the next route is its turn
            if (rec.body && rec.role === 'attack') rec.trips++;
            rec.body = ace; rec.leg = 0; rec.applied = false; rec.path = null; rec.loop = null; rec.pass = null; rec.hold = null; rec.chain = null;
        }
        if (!rec.applied) { rec.applied = true; ai.waypoint = null; ai.rally = null; } // a new role or life: nothing of the old leg is kept
        if (ai.targetId == null) ai.sinceFix = RIVAL.searchTime; // T4: no ten-second search of the place it last saw someone
        const own = aim(team, _own), enemy = aim(1 - team, _enemy), patrol = ace.patrol = rec.patrol;
        if (attackPaths) bot.throughFan = false; // set again by the route's own branch while a fan pass is committed

        if (carries(bot)) { // the runner: the straight line home, alone, at full speed — under the stalemate's artillery too (D-10, D-16)
            rec.group = null; rec.leg = 0;
            patrol.center.copy(own); patrol.radius = ATTACK_RADIUS;
            rec.cut = null;
            if (carryPaths?.[team]) { // a room with routes: its team's marked way home, into its own flag's cylinder, and round again while that flag is not home
                if (rec.path !== carryPaths[team]) enterPath(rec, carryPaths[team], pos);
                followPath(rec, bot, ai, pos, patrol);
                return;
            }
            rallyThrough(ai, pos, own); // re-aimed every think (T7): through its own flag, and round again while that one is not home
            setWaypoint(ai, own);
            return;
        }
        if (rec.path?.role === 'carry') { rec.path = null; rec.trips++; } // it has scored, or lost the flag: an attacker's next route
        const loose = chaseFlag(bot), carrier = loose || role === 'defend' ? null : humanCarrier(team);
        rec.group = loose ? 'chase' : carrier ? 'escort' : null;
        if (rec.group) { rec.path = null; rec.loop = null; rec.cut = null; } // off its route or its loop: it joins again where it then is
        const way = loose ? approachTo(loose) : null; // D-12: the marked way down to a flag on (or coming down onto) a landing spot
        if (!way) rec.chain = null;
        if ((rec.group && !way) || (!rec.group && role !== 'attack')) ai.rally = null; // T1: only an attacker on its lane, a carrier and a chaser on an approach chain keep a rally

        if (way) { // D-12, a room with landing spots: down the spot's marked chain as far as the flag's own height, then through the flag
            followApproach(rec, ai, pos, way, patrol.center.set(loose.p[0], Math.min(roof, loose.p[1] + CHASE_LIFT), loose.p[2]));
            patrol.radius = CHASE_PATROL;
            return;
        }
        if (loose) { // D-12: through the flag — straight at it from afar, then at a point beyond it, so the brain does not swap the leg for a patrol point
            const at = patrol.center.set(loose.p[0], Math.min(roof, loose.p[1] + CHASE_LIFT), loose.p[2]), d = flat(pos, at);
            patrol.radius = CHASE_PATROL;
            if (d > CHASE_THROUGH || d < 1) setWaypoint(ai, at);
            else setWaypoint(ai, keepIn(_p.set(at.x + (at.x - pos.x) / d * CHASE_THROUGH, at.y, at.z + (at.z - pos.z) / d * CHASE_THROUGH)));
            return;
        }
        if (carrier) { // D-09, D-13: a loose formation behind the human carrier, turned with its heading
            const mates = escorts(team), k = Math.max(0, mates.indexOf(bot)), [right, up, fwd] = ESCORT_OFFSETS[k % ESCORT_OFFSETS.length];
            const h = headingOf(carrier.quaternion, _h) ?? _h.set(axis[1 - team].x, 0, axis[1 - team].z), c = carrier.position;
            keepIn(patrol.center.set(c.x - h.z * right + h.x * fwd, c.y + up, c.z + h.x * right + h.z * fwd));
            patrol.radius = CHASE_PATROL;
            setWaypoint(ai, patrol.center);
            if (covered[team] !== flags.flags[1 - team].by) { covered[team] = flags.flags[1 - team].by; say('covering', bot); }
            return;
        }
        const exit = exitFor(bot, rec);
        if (exit) { // D-13: its target hides in a passage — to that passage's exit, not in after it
            rec.path = null; rec.loop = null;
            ai.rally = null; ai.sinceFix = RIVAL.searchTime;
            patrol.center.copy(exit); patrol.radius = CHASE_PATROL;
            setWaypoint(ai, exit);
            return;
        }
        if (role === 'attack' && attackPaths?.[team].length) { // D-10: a marked route, node to node, in place of the lane
            const list = attackPaths[team];
            if (!rec.path) enterPath(rec, list[((rec.lane ?? 0) + rec.trips) % list.length], pos);
            patrol.center.copy(enemy); patrol.radius = ATTACK_RADIUS;
            followPath(rec, bot, ai, pos, patrol);
            return;
        }
        if (role === 'attack') { // T2, T7: the lane's node, then the flag, as a chain of rally points
            const node = laneNode(team, rec.lane ?? 0, _node), a = axis[team];
            if (rec.leg === 0 && (flat(pos, node) <= LANE_NODE_R || (pos.x - mid.x) * a.x + (pos.z - mid.z) * a.z > 0)) rec.leg = 1; // at the node, or past the middle already
            patrol.center.copy(enemy); patrol.radius = ATTACK_RADIUS;
            if (rec.leg === 0) { if (!ai.rally || flat(ai.rally, node) > 5) (ai.rally ??= new Vector3()).copy(node); } // the chain: re-set whenever the brain dropped it
            else rallyThrough(ai, pos, enemy);
            setWaypoint(ai, rec.leg === 0 ? node : enemy);
            return;
        }
        const foe = enemyCarrier(team);
        if (role === 'defend') {
            patrol.center.copy(own); patrol.radius = DEFEND_RADIUS;
            if (stalemate && foe) { rec.loop = null; setWaypoint(ai, keepIn(_p.copy(foe.position))); } // D-16: nobody can score until a carrier is down
            else if (defendNodes?.[team]) flyLoop(rec, ai, pos, defendNodes[team], patrol); // a room with routes: its ring round the flag
            else if (!ai.waypoint || flat(ai.waypoint, own) > LEASH) { // a first leg on the circle: a point of its own, from its index (no draw)
                const t = bot.index * 2.399963;
                setWaypoint(ai, _p.set(own.x + Math.cos(t) * DEFEND_RADIUS, own.y, own.z + Math.sin(t) * DEFEND_RADIUS));
            }
            return;
        }
        if (huntNodes && !foe) { flyLoop(rec, ai, pos, huntNodes, patrol); return; } // a room with routes: the hunters' loop round the middle
        rec.loop = null;
        patrol.center.set(routes.hunt.center.x, arena.starts.y, routes.hunt.center.z); patrol.radius = routes.hunt.radius; // hunt
        if (foe) setWaypoint(ai, keepIn(_p.copy(foe.position)));
    }

    // --- Targets -----------------------------------------------------------------------------------------------

    /** The list the brain picks `bot`'s target from: `list` is everyone it may hunt (roomSim targetsFor). */
    function targets(bot, list) {
        if (carries(bot)) return NONE; // the lone runner never turns to fight
        const team = bot.team, pos = bot.ace.group.position, rec = roles.get(bot.id), role = rec?.role, home = site[team];
        if (passages) { // a room with passages (D-10, D-13)
            if (quietLeg(rec) || passageAt(pos)) return NONE; // on a passage leg, through the fan, or inside furniture: it fights nothing and keeps to its way
            if (rec?.cut) list = list.filter(t => t.id !== rec.cut.human); // the human it cuts off at an exit is not hunted where it hides
        }
        const foe = enemyCarrier(team), all = stalemate && role !== 'attack'; // D-16: hunters and defenders throw everything at the carrier
        if (role === 'attack' && flags.flags[1 - team].state === 'home' && flat(pos, site[1 - team]) < COMMIT_R) return NONE; // committed to the pickup (T3)
        if (role === 'defend' && !(all && foe)) { // T6: the leash, and a carrier making off with the flag
            return list.filter(t => flat(t.position, home) <= LEASH || (foe && t.id === foe.id && flat(t.position, home) <= DEFEND_CARRIER_R));
        }
        if (foe && (all || flat(foe.position, pos) <= HUNT_CARRIER_R)) { // D-11: the carrier's group; the nearest of it is the brain's pick
            const group = list.filter(t => t.id === foe.id || flat(t.position, foe.position) <= ESCORT_R);
            if (group.length >= (all ? 1 : 2)) return group;
        }
        return list;
    }

    // --- Events, score, radio ----------------------------------------------------------------------------------

    /** Queue radio line `id`, spoken by `bot` (D-17: an id and a name from the roster, never text). */
    function say(id, bot) {
        if (radio.length >= RADIO_QUEUE_MAX) radio.shift();
        radio.push({ id, by: bot.name, team: bot.team });
    }
    /** Who speaks for `team`: its first living defender, else its first living bot other than `not`; null with no bot up. */
    function speaker(team, not = null) {
        const up = teamBots(team).filter(b => b.alive && b.id !== not);
        return up.find(b => roles.get(b.id)?.role === 'defend') ?? up[0] ?? null;
    }

    /** A flag event of the engine (pickup, catch, drop, return, capture, landed): the radio lines it brings. */
    function onFlagEvent(ev) {
        if (!ev || (ev.type !== 'pickup' && ev.type !== 'catch' && ev.type !== 'drop' && ev.type !== 'return' && ev.type !== 'capture')) return;
        const flagTeam = ev.type === 'capture' ? 1 - ev.team : ev.team, bot = typeof ev.by === 'string' ? sim.bots.get(ev.by) ?? null : null;
        covered[1 - flagTeam] = null; // whoever carried it does not any more, or someone new does: the next escort says so again
        if (ev.type === 'pickup' || ev.type === 'catch') {
            if (bot) say('took', bot);
            const loser = speaker(flagTeam);
            if (loser) say('lost', loser);
        } else if (ev.type === 'return') {
            if (bot) say('returned', bot);
        } else if (ev.type === 'drop') {
            const mate = speaker(1 - flagTeam, ev.by);
            if (mate) say('dropped', mate);
        }
    }

    /** The capture score (D-15): at SCORE_SHIFT apart the trailing team attacks with one more and the leader defends with one more, from the next reading. */
    function setScore(score) {
        const a = Number(score?.[0]) || 0, b = Number(score?.[1]) || 0;
        shift[0] = b - a >= SCORE_SHIFT ? 1 : a - b >= SCORE_SHIFT ? -1 : 0;
        shift[1] = -shift[0];
    }
    /** Both flags are carried (the flag engine's stalemate): nobody can score until a carrier is down (D-16). */
    function setStalemate(on) { stalemate = !!on; }
    /** A fresh match: every role is dealt again from the slots, every human is read again, the score is level. */
    function reset() {
        roles.clear(); readings.clear();
        lastInfer[0] = lastInfer[1] = -Infinity;
        dirty[0] = dirty[1] = false;
        covered[0] = covered[1] = null;
        shift[0] = shift[1] = 0;
        stalemate = false; radio = [];
    }
    /** A bot left the room (a human took its slot): its role is open again at its team's next think. */
    function onBotRemoved(id) {
        const bot = sim.bots.get(id);
        if (roles.delete(id) && bot) dirty[bot.team] = true;
    }
    /** The radio lines queued since the last call. */
    function drainRadio() { const out = radio; radio = []; return out; }

    return {
        think, targets, onFlagEvent, setScore, setStalemate, reset, onBotRemoved, drainRadio,
        roleOf: id => roles.get(id)?.role,
        groupOf: id => roles.get(id)?.group ?? null,
        humanRole: id => readings.get(id)?.role,
        pathOf: id => roles.get(id)?.path?.id ?? null,
        nodeOf: id => { const rec = roles.get(id); return rec && (rec.path || rec.loop) ? rec.node : null; },
    };
}

// --- Co-op: the allied bots of a wave run (D-31) ------------------------------------------------------------------------

/** Where the wing's bots fly around their human, in its frame [right, up, forward]: two beside its tail, one behind and above, two further back. */
export const ALLY_OFFSETS = Object.freeze([[FORMATION_SPACING, 10, -90], [-FORMATION_SPACING, 10, -90], [0, 30, -170], [FORMATION_SPACING, 20, -220], [-FORMATION_SPACING, 20, -220]]);
/** An ally patrols this far around its place in the formation, and is called back to it from farther than ALLY_REJOIN; with no human in the air it circles the wing's start this wide. */
export const ALLY_PATROL = 150, ALLY_REJOIN = 300, ALLY_HOME_PATROL = 250;
/** Frames an ally still searches the place it last saw someone before it returns to its human (the brain's own: RIVAL.searchTime, ten seconds). */
export const ALLY_SEARCH = 180;
/** An ally bombs a ground wave's base while its human is this close (level distance) to a standing unit of it. */
export const ALLY_BOMB_R = 800;

export function createAllyObjective({ sim, run, team = 0, proxies = null }) {
    const recs = new Map(); // bot id → { patrol: { center, radius }, body }
    const start = teamSpawn(team, 2).p, home = new Vector3(start[0], start[1], start[2]);
    const edge = RIVAL.boundaryFrac * MAP_BOUNDARY - 60, roof = ceilingLevel - RIVAL.ceilingMargin - 10; // a formation point stays inside the line the bots turn back at
    const _h = new Vector3();
    let filtered = null; // the objective's unit ids the sim's farm filter is set to (the array itself), or null
    const isProxy = bot => !!proxies && proxies.has(bot.id);

    /** The living pilot of the wing nearest `pos` to form on: a human with a pose, or a bot that stands in for one. → { position, quaternion } or null */
    function leaderFor(pos) {
        let best = null, bestD = Infinity;
        const see = (position, quaternion) => { const d = position.distanceToSquared(pos); if (d < bestD) { bestD = d; best = { position, quaternion }; } };
        for (const h of sim.humans.values()) if (h.team === team && h.alive && h.posed) see(h.position, h.quaternion);
        if (proxies) for (const id of proxies) { const b = sim.bots.get(id); if (b?.alive) see(b.ace.group.position, b.ace.group.quaternion); }
        return best;
    }
    /** The wing's bots that fly in the formation, in id order: a bot's place among them is its place in ALLY_OFFSETS. */
    const mates = () => [...sim.bots.values()].filter(b => b.team === team && !isProxy(b));
    /** Is `p` within ALLY_BOMB_R (level distance) of a standing unit of the base `ids`? */
    function atBase(p, ids) {
        for (const n of ids) { const u = sim.world.unit?.(n); if (u && u.hp > 0 && Math.hypot(u.position.x - p.x, u.position.z - p.z) <= ALLY_BOMB_R) return true; }
        return false;
    }

    function think(bot) {
        if (bot.team !== team || !bot.alive) return; // the run's enemies are waves.mjs's: untouched
        const ace = bot.ace, ai = ace.ai, pos = ace.group.position;
        // The base of a ground wave, while it stands, is the only thing the wing's bots may bomb (D-31, D-19)
        const o = run()?.objective ?? null, ids = o && o.left > 0 ? o.ids : null;
        if (ids !== filtered) { filtered = ids; sim.setFarmFilter(ids ? new Set(ids) : null); }
        if (isProxy(bot)) { ace.farms = !!ids; return; } // a stand-in for a human goes for the base by itself, and flies as its own brain has it
        let rec = recs.get(bot.id);
        if (!rec) recs.set(bot.id, rec = { patrol: { center: new Vector3(), radius: ALLY_PATROL }, body: null });
        if (rec.body !== ace) { rec.body = ace; ai.waypoint = null; } // a new life: no first leg to TDM's pole
        ai.rally = null;
        if (ai.targetId == null && ai.sinceFix < RIVAL.searchTime - ALLY_SEARCH) ai.sinceFix = RIVAL.searchTime - ALLY_SEARCH; // back to its human soon
        const patrol = ace.patrol = rec.patrol, leader = leaderFor(pos);
        ace.farms = !!ids && !!leader && atBase(leader.position, ids); // … and only with its human at the base
        if (!leader) { // nobody of the wing's humans flies: it holds over the wing's start
            patrol.center.copy(home); patrol.radius = ALLY_HOME_PATROL;
            return;
        }
        const list = mates(), [right, up, fwd] = ALLY_OFFSETS[Math.max(0, list.indexOf(bot)) % ALLY_OFFSETS.length];
        const h = _h.set(0, 0, 1).applyQuaternion(leader.quaternion);
        h.y = 0;
        if (h.lengthSq() > 1e-6) h.normalize(); else h.set(0, 0, 1); // a leader flying straight up or down: the formation points north
        const c = leader.position, x = c.x - h.z * right + h.x * fwd, z = c.z + h.x * right + h.z * fwd;
        const cx = Math.max(-edge, Math.min(edge, x)), cz = Math.max(-edge, Math.min(edge, z));
        patrol.center.set(cx, Math.min(roof, Math.max(sim.world.heightAt(cx, cz) + RIVAL.groundMargin + 10, c.y + up)), cz);
        patrol.radius = ALLY_PATROL;
        if (!ai.waypoint || patrol.center.distanceTo(pos) > ALLY_REJOIN) (ai.waypoint ??= new Vector3()).copy(patrol.center); // drifted off (a fight, a turn of the leader): rejoin
    }

    return {
        think,
        targets: (bot, list) => list, // they fight what they see
        onBotRemoved(id) { recs.delete(id); },
    };
}
