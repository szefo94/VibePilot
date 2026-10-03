# Multiplayer server: quick start

Run the VibePilot multiplayer server on any port, for yourself, your home network or the internet.
One process serves **both the game and the multiplayer connection**, so players only need one address.

More detail:
- [Test 1: two tabs](test-1-two-tabs.md)
- [Raspberry Pi 5 setup](server-setup-raspberry-pi.md)
- [Multiplayer plan](../../MULTIPLAYER.md)

## 1. Start in 3 steps

**Needs:** Node.js 24 LTS (24 or newer; check with `node -v`) and a copy of the `multiplayer` branch.

```sh
git switch multiplayer      # 1. the multiplayer code
npm ci                      # 2. dependencies (once, and after pulling updates)
npm run mp-server           # 3. start on the default port 8787
```

Open `http://localhost:8787/`. The bare address goes straight into multiplayer: team deathmatch (`?mp=tdm`, room `lobby`), Red against Blue with five pilots a side, where bots fill any place a player hasn't taken. The server itself flies those bots, so they keep fighting when the first player leaves. Other modes are `?mp=pvp` (everyone for themselves), `?mp=coop` and `?mp=skies`; [game-modes.md](game-modes.md) explains each mode and every address. You play under a random callsign such as "Ghost Hornet" (remembered); change it with **Callsign** in the start or pause menu. Stop the server with **Ctrl+C**.

The server window logs every player who joins or leaves, with their IP address and rough location, for example `+ Ghost Hornet#3 → tdm:lobby slot 1 team Blue (2) from 88.1.2.3 (Wroclaw, Lower Silesia, Poland · Vectra S.A)`. The location comes from ip-api.com: each new public IP is sent there once. To log IPs only, start with `--no-geo`. Under the log, a live line shows the server's memory:

```text
MEM  rss 61.2 MB ▁▁▂▂▃▃▃▄▄▅  heap 14.8 MB / 22.1 MB  ext 2.3 MB · 1 room · 3 players · up 12m
```

- **rss:** all the memory the operating system gives the server. The bars are its history over the last two minutes, scaled between the lowest and highest value shown.
- **heap:** JavaScript objects in use, out of the space reserved for them. The line turns yellow above 75% and red above 90%.
- **ext:** buffers outside the heap, such as network data.

**Dashboard:** three animated lines sit above the memory line and are redrawn twice a second. **D** hides them or shows them again.

```text
ROOMS  tdm:lobby ▕██▒▒▒▒▒▒▒·▏ 2+7 @kraken   coop:war ▕█·········▏ 1
NET ⠹  in   1.8 KB/s ▁▁▆████▆   out   2.5 KB/s ▁▇█▇▇▇▇█   · 29 msg/s
TICK ♥  0.53 ms ▅▇▃▅▃▃▄█  max 2.2 ms of 50 ms
```

- **ROOMS:** one bar per room: players `█`, bots `▒` and free places `·`, with any boss in the room. A room's name flashes when someone joins.
- **NET:** traffic in and out, with sparklines of the last few seconds and messages per second. The spinner turns while messages flow.
- **TICK:** how long one server tick takes, against its 50 ms budget. It turns yellow and then red as the load rises. The heart beats with every redraw, showing that the server is alive.
- **Coloured log lines:** kills (`☠ Ghost#3 ➜ Hawk#5 down`), bosses (`@ BOSS KRAKEN appears`, `★ BOSS defeated`) and quests (`☣ quest: Sonar Ghost`, `✔ quest done: …`) appear in the log in colour. Written to a file, they are plain text.

A server whose rss keeps climbing while the player count stays flat is leaking memory. `--no-mem` hides the line. When the output goes to a file, it is written there once a minute instead.

Behind a tunnel or reverse proxy on the same machine, every connection arrives from `127.0.0.1`. Tell the server which header carries the player's real address with `--trust-proxy cloudflare` (Cloudflare Tunnel: `CF-Connecting-IP`) or `--trust-proxy xff` (Caddy, nginx: the last `X-Forwarded-For` entry). The header is believed only when the connection comes from this machine (loopback), so a player can't pick their own address. The per-IP connection limit uses that address. Without the option, everyone behind the tunnel shares one address and the server fills up after `--max-per-ip` connections; the server prints a warning about this at start.

Address options:

| Address | Result |
|---|---|
| `http://<server>:<port>/` | The **room picker**: one room per mode (team deathmatch, PvP, co-op, shared skies) plus any open rooms, with players and bots counted. Click one to join; you can also open a new room by name. |
| `…/?mp=tdm&room=lobby` | Straight into that mode and room, without the picker (`tdm`, `pvp`, `coop`, `skies`) |
| `…/?mp=pvp&room=friday` | Room `friday` (a separate world; opened by the first pilot who joins it) |
| `…/?name=Anna` | Joins as Anna |
| `…/?sp` | The normal single-player game |

## 2. Choose the port

Add options after `--`. They work the same in PowerShell, cmd and bash:

```sh
npm run mp-server -- --port 9000
npm run mp-server -- --port 9000 --host 0.0.0.0
npm run mp-server -- --help
```

| Option | Default | Meaning |
|---|---|---|
| `--port <n>` (`-p`) | `8787` | Port for the game page **and** the multiplayer connection (1–65535) |
| `--host <addr>` | `127.0.0.1` | `127.0.0.1`: only this computer. `0.0.0.0`: every device on your network. |
| `--tls` | off | Serve `https://` with a self-signed certificate (see [HTTPS](#https)) |
| `--public <hosts>` | – | Public IPs or names to include in that certificate, e.g. your public IP such as `203.0.113.7` |
| `--tls-cert <file>` + `--tls-key <file>` | – | Use your own certificate instead |
| `--origins <list>` | any | Extra websites allowed to connect, comma-separated (only needed if the game is served from somewhere else). Any other page is refused (403). |
| `--trust-proxy <mode>` | none | `cloudflare` or `xff`: take the player's IP from the tunnel's / proxy's header, believed only from this machine (see above). Any other value stops the start. |
| `--max-per-ip <n>` | `6` | WebSocket connections from one player address; one more is refused (429). `0` = no limit (e.g. a load test from one machine). |
| `--max-clients <n>` | `384` | WebSocket connections in total, handshakes included (every room full + 20 %). `0` = no limit. |
| `--max-rooms <n>` | `32` | Rooms open at once; a new room past it gets "server full". |
| `--client-url <url>` | – | The game's own site, ending in `/` (e.g. `https://<user>.github.io/VibePilot/`). The server then serves **no game files**: its bare address redirects there with `?mp=wss://<this server>/` in the link, so everyone plays from one site with one save. |
| `--no-geo` | off | Log IP addresses only; don't send them to ip-api.com for a location |
| `--help` (`-h`) | – | Show the options |

**Environment variables** do the same (for services and scripts); command-line options win:

| Shell | Example |
|---|---|
| Any option | `PORT`, `HOST`, `ALLOWED_ORIGINS`, `TRUST_PROXY`, `MAX_PER_IP`, `MAX_CLIENTS`, `MAX_ROOMS`, `CLIENT_URL`, `TLS_CERT` / `TLS_KEY` |
| PowerShell | `$env:PORT=9000; $env:HOST='0.0.0.0'; npm run mp-server` |
| bash | `PORT=9000 HOST=0.0.0.0 npm run mp-server` |
| systemd | `Environment=PORT=9000` in the unit file |

**Players use the same port in the address:** `http://<server>:9000/`. Nothing else needs configuring. The game connects back to the port it was loaded from.

On start the server prints the addresses to use:

```text
VibePilot multiplayer server — port 9000, reachable from your network
  game:    http://localhost:9000/?mp&room=test&name=Alpha
  network: http://192.168.0.16:9000/?mp&room=test&name=Bravo
  health:  http://localhost:9000/health
  origins: any (use --origins to restrict)
Stop with Ctrl+C.
```

## 3. Hosting scenarios

### A. Just this computer (testing)

```sh
npm run mp-server -- --port 8787
```

Open two windows with `http://localhost:8787/?mp&room=test&name=Alpha` and `…name=Bravo`.

### B. Your home network (PC, laptop, phone on the same Wi-Fi)

```sh
npm run mp-server -- --port 8787 --host 0.0.0.0
```

1. Other devices open the **`network:`** address the server prints, e.g. `http://192.168.0.16:8787/?mp&room=home&name=Laptop`.
2. **Windows firewall:** allow the port once. Either accept the prompt the first time the server starts (choose *Private networks*), or run in an **administrator** PowerShell:

   ```powershell
   New-NetFirewallRule -DisplayName "VibePilot MP 8787" -Direction Inbound -Protocol TCP -LocalPort 8787 -Action Allow -Profile Private
   ```

   Linux: `sudo ufw allow 8787/tcp`.

### HTTPS

Plain `http://` works on home networks and most phones. But **VPNs, company networks and security software often allow only encrypted traffic on port 443**, and some browsers insist on `https://`. Serve HTTPS instead:

```sh
npm run mp-server -- --port 8443 --host 0.0.0.0 --tls --public 203.0.113.7   # your public IP
```

- The certificate is generated **once** (including localhost, your LAN IPs and every `--public` address) and reused on later starts. It is stored in `~/.vibepilot/certs/`, outside the repo.
- It is self-signed, so **each browser shows a warning once**: *Advanced → Proceed to … (unsafe)*. After that, the game and its `wss://` connection work.
- For no warning at all, use a real certificate for a domain via `--tls-cert` / `--tls-key`, or a tunnel (setup D or E).

### C. The internet: port forwarding on your router (this PC)

Use this if your router forwards a public port to this PC (e.g. public `203.0.113.7:443` (your public IP) → `192.168.0.16`).

1. **Router:** forward TCP `443` to this PC's address (the `network:` line printed by the server), and give the PC a fixed address (DHCP reservation).
2. **Windows firewall** (once, in an **administrator** PowerShell). It must include the **Public** profile if your Wi-Fi is set to Public:

   ```powershell
   New-NetFirewallRule -DisplayName "VibePilot MP" -Direction Inbound -Protocol TCP -LocalPort 443 -Action Allow -Profile Public,Private -Program (Get-Command node).Source
   ```

   Turn it off and on with `Disable-NetFirewallRule -DisplayName "VibePilot MP"` and `Enable-NetFirewallRule -DisplayName "VibePilot MP"`.
3. **Start** on the **internal** port your router forwards to (check the router: public 443 is often forwarded to e.g. 8443), with HTTPS:

   ```sh
   npm run mp-server -- --port 8443 --host 0.0.0.0 --tls --public <public-ip>
   ```

   The firewall rule in step 2 must use that same internal port.
4. **Test from outside:** use a phone on **mobile data** (Wi-Fi off). Your public IP often doesn't work from inside your own network. Open `https://<public-ip>/health`, accept the warning once, then open `https://<public-ip>/`.
5. **Share** `https://<public-ip>/`. Without `--tls`, share `http://<public-ip>:443/` instead (with `http://` typed explicitly), but that version is blocked by some VPNs and browsers.

Notes:
- Anyone with the address can join. Stop the server and disable the rule when you're not playing.
- A changing public IP means new links. A dynamic DNS name (e.g. DuckDNS) avoids that.
- A connected VPN can break incoming connections; disconnect it while hosting.

### D. The internet: quick temporary address (no account, no router changes)

Keep the server on `127.0.0.1` and put a tunnel in front of it, pointing at **the same port**:

```sh
npm run mp-server -- --port 8787
cloudflared tunnel --url http://localhost:8787      # second terminal
```

`cloudflared` prints `https://<random>.trycloudflare.com`. Friends open that address. The address changes on every start, so it suits a one-evening session. Install `cloudflared` with `winget install Cloudflare.cloudflared` on Windows, or see the Pi guide. Add `--trust-proxy cloudflare` to the server command if more than six people (or tabs) will play, so each player is counted by their own address.

### E. The internet: permanent (Raspberry Pi behind a Cloudflare named tunnel)

The production setup: the server runs as a systemd service on the Pi, bound to `127.0.0.1`, and a **Cloudflare named tunnel** on your own domain carries `wss://mp.<your-domain>/` to it. No router ports are opened and your home IP is never published. The full walkthrough is in [server-setup-raspberry-pi.md](server-setup-raspberry-pi.md); the files are in `server/deploy/`.

The service starts the server with the production flags (from `server/deploy/vibepilot-mp.service`):

```sh
node server/server.mjs --origins https://<user>.github.io --trust-proxy cloudflare \
  --client-url https://<user>.github.io/VibePilot/ --max-per-ip 6 --no-geo --no-mem
```

| Flag | Why |
|---|---|
| `--origins https://<user>.github.io` | Only the Pages site may open a connection |
| `--trust-proxy cloudflare` | Each player is counted by the `CF-Connecting-IP` the tunnel sets, not the tunnel's `127.0.0.1` |
| `--client-url https://<user>.github.io/VibePilot/` | `https://mp.<your-domain>/` redirects to the Pages site with the server in the link; the Pi serves only the WebSocket, `/rooms`, `/health` and `POST /world` |
| `--max-per-ip 6` | One address can't take the whole server |
| `--no-geo` | Players' IPs are not sent to a lookup service |
| `--no-mem` | No live memory line in the journal (a line a minute instead) |

To use a port other than 8787, change it in **both** places:

| Where | Setting |
|---|---|
| `/etc/systemd/system/vibepilot-mp.service` | `Environment=PORT=9000` |
| `/etc/cloudflared/config.yml` | `service: http://127.0.0.1:9000` (the address, not `localhost`, which may resolve to IPv6 `::1`) |

Then run `sudo systemctl daemon-reload && sudo systemctl restart vibepilot-mp cloudflared`.

> Don't expose the port directly with router port forwarding, and don't run a directly reachable server with `--trust-proxy`: the header is only trusted from loopback, so it would do nothing useful there. Browsers on the `https` internet need `wss://`, which the tunnel provides.

## 4. Check that it runs

| Check | Expected |
|---|---|
| `http://localhost:<port>/health` (on the server machine) | `{"uptimeS":…,"rooms":[…],"players":N,"worldMismatches":0}` with each room's name and seed |
| `https://mp.<your-domain>/health` (through the tunnel) | Counts only: `{"uptimeS":…,"rooms":2,"players":5}` |
| Team deathmatch has bots | The first player's browser sends the room's map to the server (`POST /world`, automatic). Only a failure is logged: `⚠ world upload …`. |
| Server terminal | `+ Name#id → skies:room slot n (count)` for each player that joins |
| In the game | The roster panel under Targets says `● SHARED SKIES · ROOM … · N MS` |

## 5. Common problems

| Message / symptom | Fix |
|---|---|
| `Port 8787 is already in use` | Another server is running: close it, or use the suggested `--port`. |
| `No permission to use port 80` | Ports below 1024 need admin rights. Use 8787 (or similar), plus a tunnel for a clean address. |
| `Invalid port "…"` | Use a whole number from 1 to 65535. |
| `Invalid --trust-proxy "…"` / `argument missing` | `--trust-proxy` now takes a mode: `--trust-proxy cloudflare` or `--trust-proxy xff`. |
| Several players get "server busy" / can't connect at once behind a tunnel | The server counts them all as `127.0.0.1`: add `--trust-proxy cloudflare` (the start warning says so). |
| Works on the phone, not on a PC with a VPN | The VPN drops plain HTTP on port 443: start with `--tls` and use `https://`. |
| Other devices can't open the page | Use `--host 0.0.0.0`, the `network:` address (not `localhost`), and the firewall rule from B or C. On Windows, check that the rule exists: `Get-NetFirewallRule -DisplayName "VibePilot MP"`. |
| Roster says `✕ MULTIPLAYER: protocol …` | The browser has old files cached: hard refresh (Ctrl+F5). |
| Roster stuck on `connecting…` | The server stopped, or you opened the game from another port or server (e.g. GitHub Pages or `npm run serve`). Open it from the multiplayer server's own address. |
