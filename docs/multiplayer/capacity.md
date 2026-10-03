# Capacity of the Pi

How many rooms, players and bots the Raspberry Pi 5 holds is measured, not guessed. This page is the runbook for that measurement (phase 2, CAP-01..04). The measured numbers, the caps and the VPS table are added under [Results](#results).

Placeholders only: `<pi-lan>` is the Pi's address on your home network, `<server>` your public multiplayer host name, `<vps>` a rented server's address, `<user>` your login on the Pi. Never write the real values into a file in this repository. The tools print and write `<server>` in their place as well.

## How the numbers are measured

### What "held" means (D-01)

A load **holds** when, over a measure window:

- the p99 of every server tick in the window is at most **25 ms** (half a 20 Hz tick; nearest rank over every tick, not an average of per-second values),
- the mean event-loop utilisation is at most **0.70**,
- the Pi's throttle state is known and shows no under-voltage, frequency cap, throttling or soft temperature limit (`get_throttled` bits `0xF`; the "since boot" bits alone don't count). Unknown counts as a failure,
- and the measurement itself is good: server and swarm rows for at least 80 % of the window's seconds, bots flying in every row, no client rejected or dropped, and no swarm worker busier than 0.70 event-loop utilisation (otherwise the step is **invalid**, never "held": the load generator, not the Pi, was the limit).

A step is reported as `held`, `broke (<rule>)` or `invalid (<reason>)`. Only a **15-minute hold** that held can produce caps.

### The sweeps (D-02)

- **Sweep A (humans):** 10, 20, 30 … simulated players, 2 to a room (`--per-room`), the server's bots filling every room to 5 v 5. Each step: 60 s warm-up (not measured), 4 min measure, 30 s cool-down (the clients leave and the empty rooms time out). The sweep stops by itself after a step whose SNAP inter-arrival p99 on the clients is above 150 ms.
- **The 5-per-room step:** one Sweep A step with 5 players a room, for the cost of a player against a bot.
- **Sweep B (bots):** one room with one player and 10, 20, 40, 80 … bots (the server's test-only `--bench-team-size`), for the cost of one bot.
- **The hold:** the highest Sweep A load that held, run again for 15 minutes. If it breaks, hold the next lower load.

### What comes out (D-03, CAP-03, CAP-04)

`scripts/bench-report.mjs` fits the costs over the held steps: tick time per room and per bot (with a curvature note), the cost of a player against a bot, memory per room and the baseline, and bytes out per room and per player (app bytes and NIC bytes, so WebSocket, TLS and tunnel overhead count). From the 15-minute hold:

| Limit | Formula |
|---|---|
| CPU rooms | 0.8 × the rooms of the held hold |
| Bandwidth rooms | 0.7 × measured upload ÷ per-room NIC egress |
| RAM rooms | (RAM budget − baseline RSS) ÷ per-room RSS |
| **Rooms** | the smallest of the three (the limiting factor is named) |
| Humans | rooms × 10, and no more than the upload allows |
| Bots per room | the highest held Sweep B bot count |

Caps are rounded down. The VPS table (2/4/8/16 GB, x86 and ARM) scales the Pi's CPU rooms by the single-core speed ratio from `tests/sim-bench.mjs` (Pi µs per bot-step ÷ the VPS's), with RAM and bandwidth computed for each tier. These rows are estimates (±20 %). The "sharded" column is a projection for a server that would spread rooms over its cores; today's server uses one core.

### The tools

| Tool | What it does |
|---|---|
| `tests/swarm.mjs` | Real WebSocket clients speaking the real protocol: HELLO, the captured World Manifest, STATE at 20 Hz, PING, shots at the enemy bots, DOWN when shot down. It runs Sweeps A/B and the hold, writes one NDJSON row a second, and polls the server's `/bench` into the same file. Before every step it reads `/rooms` and **stops if any room that isn't the swarm's has players**. |
| `server.mjs --bench <file>` | One load row a second (tick times, event-loop use, CPU, memory, bytes, temperature, throttle bits) and `GET /bench` for direct requests. Set by the bench drop-in only. |
| `server/deploy/vibepilot-mp-bench.conf` | The systemd drop-in for a bench session: LAN bind, no connection caps, bench flags, no 300 MB memory limit, `vcgencmd` access. **Remove it afterwards.** |
| `server/deploy/pi-health.sh` | A 1 Hz `vcgencmd` sampler, only needed if the bench rows show `"throttled":null`. |
| `tests/sim-bench.mjs` | The same seeded bot workload timed on any machine (µs per room-step and bot-step). |
| `scripts/bench-report.mjs` | Verdicts, costs, caps and the VPS table as `capacity-report.md` + `.json`. Refuses caps without a held 15-minute hold (exit 2). |

Raw runs go to `.planning/phases/02-live-on-the-pi/bench/` (the NDJSON and log files there are git-ignored).

## The bench session, step by step

Plan about 3 hours. Nobody else should be playing on the server: the swarm checks for it before every step and stops if anyone is.

### 0. Before you start (PC)

```bash
npm ci
node tests/swarm.mjs --self-test --report      # every line PASS
node scripts/bench-report.mjs --self-test       # every line PASS
node tests/sim-bench.mjs --json > .planning/phases/02-live-on-the-pi/bench/sim-pc.json
```

The PC should be on Ethernet, with nothing heavy running.

### 1. On the Pi: the idle micro-benchmark

```bash
sudo systemctl stop vibepilot-mp
cd /opt/vibepilot/app
for i in 1 2 3; do node tests/sim-bench.mjs --json; done > ~/sim-pi.json   # the report reads the last line
```

### 2. On the Pi: the bench drop-in and the LAN rule

```bash
sudo install -m 644 -D server/deploy/vibepilot-mp-bench.conf /etc/systemd/system/vibepilot-mp.service.d/bench.conf
sudo ufw allow from <your LAN range> to any port 8787 proto tcp      # e.g. your router's subnet in CIDR form
sudo systemctl daemon-reload && sudo systemctl restart vibepilot-mp
systemctl status vibepilot-mp --no-pager
```

From the PC, check that bench mode answers and look at one row:

```bash
curl -s "http://<pi-lan>:8787/bench?since=0" | head -c 600
```

If the rows show `"throttled":null`, start the sampler on the Pi for the whole session (in a login shell, as a user in group `video`):

```bash
bash /opt/vibepilot/app/server/deploy/pi-health.sh > ~/pi-health.log &
```

### 3. Cloudflare: Bot Fight Mode off

For the internet run only: in the Cloudflare dashboard for your domain, **Security → Bots**, turn **Bot Fight Mode** off. It may challenge scripted clients.

### 4. Rent the VPS pair (the one-hour rental, D-05)

In the Hetzner Cloud console, create one **CX33** (x86, 4 vCPU) and one **CAX11** (ARM, 2 vCPU) with Debian, using your PC's SSH public key. They cost cents per hour, but **Hetzner bills a server until it is deleted**, even when it is switched off. On each:

```bash
ssh root@<vps>
curl -fsSL https://deb.nodesource.com/setup_24.x | bash - && apt install -y nodejs git iperf3
git clone <repo-url> vibepilot && cd vibepilot && npm ci --omit=dev
```

### 5. LAN Sweep A (from the PC)

```bash
node tests/swarm.mjs --url ws://<pi-lan>:8787/ --humans 10,20,30,40,60,80,100 \
  --bench-url http://<pi-lan>:8787/bench --out .planning/phases/02-live-on-the-pi/bench/lan-a.ndjson
```

Each step takes about 5.5 minutes. The sweep ends early when the clients' SNAP p99 passes 150 ms, and exits with code 2 if it stopped because someone else was playing. If a step's swarm rows show `genEluMax` above 0.7, the PC was the limit: run again with more `--procs`, or from the CX33.

### 6. Pick the hold from partial data

```bash
node scripts/bench-report.mjs --in .planning/phases/02-live-on-the-pi/bench/lan-a.ndjson --allow-no-hold
```

The highest Sweep A load whose verdict is `held` is the hold load.

### 7. The 5-per-room step and Sweep B

```bash
node tests/swarm.mjs --url ws://<pi-lan>:8787/ --humans <hold load> --per-room 5 \
  --bench-url http://<pi-lan>:8787/bench --out .planning/phases/02-live-on-the-pi/bench/lan-a5.ndjson
node tests/swarm.mjs --url ws://<pi-lan>:8787/ --bots 10,20,40,80,120 \
  --bench-url http://<pi-lan>:8787/bench --out .planning/phases/02-live-on-the-pi/bench/lan-b.ndjson
```

### 8. The 15-minute hold

```bash
node tests/swarm.mjs --url ws://<pi-lan>:8787/ --humans <hold load> --hold-min 15 \
  --bench-url http://<pi-lan>:8787/bench --out .planning/phases/02-live-on-the-pi/bench/lan-hold.ndjson
```

If the report shows the hold `broke`, run it again at the next lower Sweep A load.

### 9. The micro-benchmark on both VMs

```bash
cd vibepilot && for i in 1 2 3; do node tests/sim-bench.mjs --json; done > sim.json
```

Copy them to the PC as `sim-cx33.json` and `sim-cax11.json` in the bench folder (`scp root@<vps>:vibepilot/sim.json …`).

### 10. Internet Sweep A (from the CX33)

On the PC, record the server's rows for the length of the run:

```bash
node tests/swarm.mjs --poll-only --bench-url http://<pi-lan>:8787/bench \
  --out .planning/phases/02-live-on-the-pi/bench/net-server.ndjson        # Ctrl+C when the VPS is done
```

On the CX33, through the tunnel to the public address:

```bash
node tests/swarm.mjs --url wss://<server>/ --humans 10,20,30,40,60 --out net-a.ndjson
```

Copy `net-a.ndjson` to the PC's bench folder. Both machines' clocks must be NTP-synced: the report joins the two files by time.

### 11. Home upload speed

On the CX33: `iperf3 -s`. On the Pi: `iperf3 -c <vps> -t 30`. The sender's Mbit/s is your upload. If you like, cross-check it with an Ookla speedtest on the Pi.

### 12. Copy everything off and delete the VMs

```bash
scp <user>@<pi-lan>:sim-pi.json <user>@<pi-lan>:pi-health.log .planning/phases/02-live-on-the-pi/bench/
```

Then delete **both** servers in the Hetzner console.

## Teardown (the same session)

On the Pi:

```bash
pkill -f server/deploy/pi-health.sh                                   # the sampler, if it ran
sudo rm /etc/systemd/system/vibepilot-mp.service.d/bench.conf
sudo systemctl daemon-reload && sudo systemctl restart vibepilot-mp
sudo ufw delete allow from <your LAN range> to any port 8787 proto tcp
sudo ufw status                                                      # only SSH comes in
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8787/bench  # must print 404: bench mode is off
```

Then: both VMs deleted in the Hetzner console, and Cloudflare Bot Fight Mode back as you prefer it.

## The report

From the PC (LAN runs, Pi health and the micro-benchmarks):

```bash
B=.planning/phases/02-live-on-the-pi/bench
node scripts/bench-report.mjs --in $B/lan-a.ndjson,$B/lan-a5.ndjson,$B/lan-b.ndjson,$B/lan-hold.ndjson \
  --pi-health $B/pi-health.log --sim-bench pi=$B/sim-pi.json,pc=$B/sim-pc.json,x86=$B/sim-cx33.json,arm=$B/sim-cax11.json \
  --upload-mbit <measured upload> --ram-budget-mb <RAM the server may use> --out $B/report
```

And the internet run on its own (the real network path; its bytes per room include the tunnel):

```bash
node scripts/bench-report.mjs --in $B/net-a.ndjson,$B/net-server.ndjson --upload-mbit <measured upload> --allow-no-hold --out $B/report-net
```

The report exits with code 2 and writes no caps if no 15-minute hold held. `capacity-report.md` shows the server as `<server>` and holds no addresses. It is the file that gets committed (02-08); the raw NDJSON stays local.

## Results

02-08 adds the measured numbers here: the step table with verdicts, the per-room and per-bot costs, the caps the server enforces, and the 2/4/8/16 GB VPS table.
