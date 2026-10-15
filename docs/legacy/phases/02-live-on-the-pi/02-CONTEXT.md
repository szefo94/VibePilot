# Phase 2: Live on the Pi - Context

**Gathered:** 2026-10-03
**Status:** Ready for planning

<domain>
## Phase Boundary

Anyone who opens the GitHub Pages site with `?mp` plays server-bot TDM on the owner's Raspberry Pi 5 over a trusted `wss://` connection, with one shared save for single-player and multiplayer. The Pi runs the server under systemd on Node 24, restarts itself, and caps connections per IP. A stepped stress test measures what the Pi holds (rooms, humans, bots); the server's caps are set from those numbers; a 2/4/8/16 GB VPS table is calibrated against a rented VPS. Requirements: HOST-01..04, CAP-01..04.

Not in this phase: room-creator match rules and the tier-capped player/bot limit UI (Phase 3, MATCH-07/08 — they consume this phase's numbers), CTF/co-op (Phase 4).

</domain>

<decisions>
## Implementation Decisions

### Capacity: what "the Pi holds" means
- **D-01:** A load counts as held only when it is **smooth**: p99 server tick ≤ 25 ms (half a 20 Hz tick), event-loop utilisation ≤ 70 %, and no thermal throttling on the Pi, sustained for 15 minutes.
- **D-02:** The stress test is **stepped, in two sweeps**:
  - Sweep A (humans): 10, 20, 30 … simulated human clients spread over rooms, with bots filling each room to 5 v 5, stepping up until the D-01 limit breaks.
  - Sweep B (bots): one room's bot count 10, 20, 40, 80 … using a test-only cap override, to measure the per-bot cost.
  - Each step runs 3–5 minutes; the highest load that holds is then re-run for 15 minutes to confirm (CAP-03).
- **D-03:** Per-room and per-bot costs (CPU, memory, outgoing bytes) are reported so any room mix can be computed later (Phase 3's MATCH-08 cap uses them).
- **D-04:** Swarm clients run **from the owner's PC over the LAN** (CPU/RAM limits) **and over the internet** from a rented VPS against the public address (real network path). The bandwidth limit also uses the measured home upload speed.
- **D-05:** CPU calibration for the VPS table uses a **real 1-hour rented VPS** (e.g. Hetzner hourly, ARM and/or x86) running the sim micro-benchmark — the **same rental** also runs the internet swarm (one rental). The owner provides the account; this is an owner action / checkpoint.

### Owner decisions after research (2026-10-03)
- **D-06:** Way in = **Cloudflare named Tunnel with the owner's own domain** (~€10/year). No open router ports, works behind CGNAT, home IP never published, real client IP from `CF-Connecting-IP` (trusted only from loopback) for the HOST-03 cap. DuckDNS + Caddy and Tailscale Funnel are rejected. HOST-02 is reworded accordingly. Buying the domain and creating the tunnel are owner actions (checkpoint).
- **D-07:** Branch rule = **single trunk**: fast-forward `master` to include the multiplayer work (master is fully contained in multiplayer), then `master` is the only working branch (SP + MP client + server) and `multiplayer` is retired. Pushing `master` still updates Pages, so the owner reviews and pushes. — **Reversibility:** costly — every later phase and the memory/docs branch rule depend on it.
- **D-08:** No "Multiplayer" button in the single-player menu for now; MP is reached via the `?mp` link. Single-player must stay unchanged (prefer a dynamic import of the MP code only when `?mp` is present).
- **D-09:** Visiting the Pi's own address **redirects to the Pages site** (one save for everyone); the Pi serves only the WebSocket, `/rooms`, `/health` and `POST /world`.

### Owner direction on caps (2026-10-03)
- **D-10:** Production caps are set at **mid consumption**, not at the Pi's maximum: the room/human/bot caps (and MATCH-08's suggested max) are about **50 % of the highest load that held** in the stress test, and outgoing bandwidth is budgeted at about 50 % of the home upload, leaving headroom for the owner's own use. The stress test still runs (it is how "the maximum" is known), but caps never sit at the edge.
- **D-11:** Pi and line facts as given by the owner: **"mid specs" Pi** (exact RAM/Node not provided — treat RAM as not the limiting factor; the plan reads RAM/Node from the Pi itself at go-live) and a **~100 Mbit/s internet line** (assume 100 Mbit/s upload unless the speed test at go-live shows less). Cooler/PSU answers are not required: the throttle flags recorded by bench mode show directly whether the Pi slowed down.

### Claude's Discretion
- **Public exposure limits:** sensible defaults for connections per IP, max rooms, whether `/rooms` and `/health` stay public, and what is logged about players; include the IN-03 `/world` fix (reject untokened uploads before reading the body, global concurrent-upload cap) since this phase exposes the server publicly.
- Swarm tool design (reuse `src/net/protocol.js`), bench-mode metrics plumbing, Pi temperature/throttle source (`vcgencmd`), report format.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope and prior decisions
- `.planning/ROADMAP.md` § Phase 2 — success criteria, first step (Pi RAM, Node, upload, CGNAT), branch note, owner actions
- `.planning/REQUIREMENTS.md` — HOST-01..04, CAP-01..04 (and MATCH-08, which consumes the caps)
- `.planning/PROJECT.md` — constraints (Pi 5 ARM64, dynamic IP, no build step, never push, IP must stay private)
- `.planning/research/STACK.md`, `.planning/research/PITFALLS.md` — Caddy/IP certs/DuckDNS/tunnels, benchmark pitfalls (p99, 15 min, real clients, throttling)

### Phase 1 outputs this phase builds on
- `.planning/phases/01-server-run-bots-in-tdm/01-SECURITY.md` — residuals to handle before going public (IN-03, IN-02, WR-06)
- `.planning/phases/01-server-run-bots-in-tdm/01-05-SUMMARY.md`, `01-06-SUMMARY.md`, `01-07-SUMMARY.md` — RoomSim, bot director, combat costs; BOT-04 parity note
- `MULTIPLAYER.md` — protocol v12, `POST /world`, server constants

### Hosting docs and deploy files
- `docs/multiplayer/server-setup-raspberry-pi.md` — existing Pi guide (systemd, Cloudflare Tunnel / Tailscale Funnel options)
- `docs/multiplayer/server-hosting-quick-start.md` — CLI flags, `--trust-proxy`, `--public`, TLS options
- `server/deploy/vibepilot-mp.service`, `server/deploy/update.sh` — existing systemd unit and update script

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `server/server.mjs`: `stats()`, `debugRoom()`, dashboard memory line, `--trust-proxy`, `--origins`, `--tls*` flags.
- `server/sim/roomSim.mjs` / `botDirector.mjs`: bot caps (`MAX_CHASERS`, TEAM_SIZE fill) — Sweep B needs a test-only override.
- `src/net/protocol.js`: shared message encoding — the swarm reuses it (CAP-01).
- `tests/mp-server.mjs`: in-process server harness pattern for bench mode.
- `src/net/net.js`: how the client picks the server address (`?mp=wss://…`) — HOST-04 wiring.

### Established Patterns
- No build step; Node 24; ESLint + suites before every commit; never push.
- Two branches: master (SP + Pages) and multiplayer; phase 1 kept shared code master-first.

### Integration Points
- Pages (master) ↔ Pi server origin: CORS/`--origins` for the Pages origin, `wss://` URL in the client.
- systemd unit on the Pi, update script.

</code_context>

<specifics>
## Specific Ideas

- Owner wants a real stress ramp ("10 users, then 20, etc., as well as increasing number of bots") rather than only a single realistic mix.
- Owner wants the home public IP kept out of the repo (see the 2026-10-03 placeholder change).

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 02-live-on-the-pi*
