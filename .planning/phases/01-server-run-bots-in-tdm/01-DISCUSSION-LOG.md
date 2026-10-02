# Phase 1: Server-Run Bots in TDM - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-10-02
**Phase:** 1-Server-Run Bots in TDM
**Areas discussed:** How bots look, Bot gunfire feel, Bot strength & growth (not chosen: Empty rooms & leaving)

---

## How bots look

| Option | Description | Selected |
|--------|-------------|----------|
| BOT badge | Small grey 'BOT' badge after the name | ✓ |
| [BOT] prefix | Classic shooter style | |
| Robot icon | Emoji before the name | |

| Option | Description | Selected |
|--------|-------------|----------|
| Ace only | Only the ace gets a star | |
| All tiers | ★★★ / ★★ / ★ on every bot | ✓ |
| Hidden | No skill shown | |

| Option | Description | Selected |
|--------|-------------|----------|
| Larger pool | Random callsigns from a bigger list each match | ✓ |
| Keep fixed | Current two fixed lists | |

| Option | Description | Selected |
|--------|-------------|----------|
| Mixed by score | One list per team sorted by kills | ✓ |
| Humans first | Players on top, bots below | |

---

## Bot gunfire feel

| Option | Description | Selected |
|--------|-------------|----------|
| Your game | Client flies the real bullets and decides hits | |
| Server dice roll | Skill roll per aimed round | |
| Server simulates | Server flies bullets against the reported position | ✓ |

| Option | Description | Selected |
|--------|-------------|----------|
| Same as guns | (described as client-decided) | first pick |
| Server decides | Server tracks missile and hit; flares reported | ✓ (after clarification: "Server, like guns") |

| Option | Description | Selected |
|--------|-------------|----------|
| Skill roll + tracers | Cheap bot-vs-bot resolution | |
| Full bullets | Server simulates every bot bullet | ✓ |

| Option | Description | Selected |
|--------|-------------|----------|
| Favour the target | Hit must hold across ~100 ms of position history | ✓ |
| Exact server view | Whatever the server sees counts | |

**Notes:** The missile answer first conflicted with the gunfire answer; clarified to server-simulated missiles.

---

## Bot strength & growth

| Option | Description | Selected |
|--------|-------------|----------|
| Map to existing | Ace = hard, average = medium, weak = easy RIVAL_SKILL | ✓ |
| New bot tables | Separate MP tuning | |

| Option | Description | Selected |
|--------|-------------|----------|
| Fixed | Same 1/2/2 spread in every room | ✓ |
| Room option | Room creator shifts all bots a tier | |

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, capped later | Keep rewardAce growth; Phase 3 cap applies | ✓ |
| No growth | Bots stay at their tier | |

| Option | Description | Selected |
|--------|-------------|----------|
| 8 s (current) | Keep BOT_RESPAWN_MS | |
| Same as players | 3 s | ✓ |

---

## Claude's Discretion

- Empty-room handling beyond pausing (BOT-07), max bots chasing one human (BOT-06), which bot leaves when a human joins, protocol v12 shapes, tick structure, World Manifest transport.

## Deferred Ideas

- Room-level bot difficulty option.
