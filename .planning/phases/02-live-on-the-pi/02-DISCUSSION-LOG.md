# Phase 2: Live on the Pi - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-10-03
**Phase:** 2-Live on the Pi
**Areas discussed:** Capacity targets (not chosen: Way into the Pi, Branch rule after merge, Public exposure limits → Claude's discretion)

---

## Capacity targets

| Option | Description | Selected |
|--------|-------------|----------|
| Smooth | p99 tick ≤ 25 ms, event loop ≤ 70 %, no throttling, 15 min | ✓ |
| Just playable | p99 tick ≤ 50 ms, event loop ≤ 90 % | |
| You decide | Planner picks thresholds | |

| Option | Description | Selected |
|--------|-------------|----------|
| Realistic mix | 1–3 humans + bots per room, some full rooms | |
| Worst case only | Every room full | |
| Both | | |
| Other | "stress test, simulate 10 users, then 20, etc, as well as increasing number of bots" | ✓ |

Follow-up:

| Option | Description | Selected |
|--------|-------------|----------|
| Two sweeps | Humans 10, 20, 30…; bots per room 10, 20, 40, 80…; 3–5 min steps, 15 min hold | ✓ |
| One combined grid | Every humans × bots combination | |

| Option | Description | Selected |
|--------|-------------|----------|
| PC on LAN + upload math | Swarm from PC, bandwidth from measured upload | |
| Also over the internet | Add a run from a rented VPS via the public address | ✓ |

| Option | Description | Selected |
|--------|-------------|----------|
| Same rented VPS | One rental for calibration and the internet swarm | ✓ |
| A friend / phone | Real outside devices | |

| Option | Description | Selected |
|--------|-------------|----------|
| Rent 1 h VPS | Micro-benchmark on an hourly VPS | ✓ |
| Estimate only | Published single-core scores | |

---

## Claude's Discretion

- Way into the Pi (DuckDNS + Caddy vs Cloudflare Tunnel vs Tailscale Funnel) — to be put to the owner as a checkpoint after the first-step facts; the existing Pi guide recommends a tunnel, which also hides the home IP.
- Branch rule after the HOST-04 merge.
- Public exposure limits (per-IP connections, max rooms, public endpoints, logging, IN-03 fix).

## Deferred Ideas

None.
