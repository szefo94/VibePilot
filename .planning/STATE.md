---
gsd_state_version: "1.0"
current_phase: 1
current_phase_name: Server-Run Bots in TDM
status: executing
stopped_at: Phase 1 context gathered
last_updated: "2026-10-02T15:20:55.546Z"
last_activity: 2026-10-02
last_activity_desc: Roadmap created (6 phases, 52/52 v1 requirements mapped)
state_head: da3b7959232f54283d822be0cab6363f5c99d055
progress:
  total_phases: 6
  completed_phases: 0
  total_plans: 9
  completed_plans: 0
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-10-02)

**Core value:** A player — alone or with others, on PC or phone — always has a full, satisfying match or mission to play, and a reason to come back for the next one.
**Current focus:** Phase 1 — Server-Run Bots in TDM

## Current Position

Phase: 1 (Server-Run Bots in TDM) — READY TO EXECUTE
Plan: 0 of TBD in current phase
Status: Ready to execute
Last activity: 2026-10-02 — Roadmap created (6 phases, 52/52 v1 requirements mapped)

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**
- Total plans completed: 0
- Average duration: -
- Total execution time: 0.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**
- Last 5 plans: -
- Trend: -

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in the PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Init]: Home IP is dynamic → DuckDNS hostname + Caddy provide `wss://` (Phase 2, HOST-02)
- [Init]: The multiplayer client is served from GitHub Pages behind `?mp`, so there is one save for single-player and multiplayer (Phase 2, HOST-04)
- [Init]: The in-match level boost is capped in TDM and CTF (Phase 3, MATCH-06); TDM ends at 30 kills or 8 min (Phase 3, MATCH-02)
- [Roadmap]: Coarse, 6 phases. Sim core + server bots (Phase 1) are split from Pi hosting + capacity (Phase 2): Phase 1 is a playable local slice, Phase 2 the public one
- [Roadmap]: HOST-05 (Node 24 on the dev PC) moved into Phase 1 so every phase's quality gate runs without the playwright-core workaround

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 2]: Unknowns to settle first: Pi RAM, Pi Node version, real upload bandwidth, CGNAT. Behind CGNAT, DuckDNS + Caddy won't work; a tunnel (Cloudflare/Tailscale) would be needed
- [Phase 2]: HOST-04 reverses the one-way master → multiplayer merge; agree the new branch rule before merging multiplayer client code into `master`
- [Phase 2]: CAP-04 needs a short-lived rented VPS for the micro-benchmark (owner action)
- [Phase 1]: The dev PC is on Node 18 until HOST-05 lands; browser suites need the playwright-core workaround until then
- [All]: Commit locally only, never push (pushing `master` updates the live game). Leave `VibePilot.7z` and `backup/` untouched

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Session Continuity

Last session: 2026-10-02T11:07:55.942Z
Stopped at: Phase 1 context gathered
Resume file: .planning/phases/01-server-run-bots-in-tdm/01-CONTEXT.md
