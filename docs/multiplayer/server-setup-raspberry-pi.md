# Server setup: Raspberry Pi 5

This guide turns a Raspberry Pi 5 into the VibePilot multiplayer server, reachable from anywhere at a `wss://` address on your own domain. That is test stages 3–4 in the [multiplayer plan](../../MULTIPLAYER.md). Do [test 1](test-1-two-tabs.md) first.

**Result:** friends open `https://mp.<your-domain>/` (or the GitHub Pages link with `?mp=wss://mp.<your-domain>/`) and fly together. The game itself always comes from GitHub Pages, so single-player and multiplayer share one save; the Pi serves only the multiplayer connection, the room list (`/rooms`), `/health` and the map upload (`POST /world`).

**Time:** about 1 hour. **Your hardware:** a Pi 5 with 16 GB, far more than needed.

## What you need

| Item | Notes |
|---|---|
| Raspberry Pi 5 (16 GB) | 2 GB would be enough; the rest leaves room for the server's bots and more rooms |
| Official 27 W USB-C power supply | Under-powered Pi 5s throttle and reboot |
| Active Cooler (or a case with a fan) | The Pi 5 runs hot under load |
| microSD card (32 GB+, A2) or NVMe SSD on an M.2 HAT | An SSD is more robust for a 24/7 server |
| **Ethernet cable** to the router | Wi-Fi works but adds lag spikes |
| A PC with Raspberry Pi Imager | To flash the system |
| **A domain** (~€10/year) on a free Cloudflare account | The permanent address `mp.<your-domain>` (step 7) |

**How the Pi is reached:**

```text
 Player's browser ──https / wss──▶ Cloudflare (TLS) ──named tunnel (outbound from the Pi)──▶ cloudflared ──▶ 127.0.0.1:8787
```

No router ports are opened, your home IP address is never published, and it works even if your ISP shares IP addresses between customers (CGNAT). Cloudflare tells the server each player's real address in the `CF-Connecting-IP` header; the server believes that header only from the local tunnel and uses it to limit connections per player.

## Step 1: Flash the system

1. Install **Raspberry Pi Imager** on your PC and insert the card (or the SSD in a USB adapter).
2. Choose Device **Raspberry Pi 5**, OS **Raspberry Pi OS Lite (64-bit)** (under *Raspberry Pi OS (other)*), and your card.
3. **Edit settings**, then fill in:
   - **General:** hostname `vibepilot`; a username and password (this guide uses `marcin`); your timezone and keyboard layout.
   - **Services:** enable SSH and choose **Allow public-key authentication only**, then paste your public key. On Windows it is `C:\Users\Marcin\.ssh\id_ed25519.pub`; create one with `ssh-keygen -t ed25519` if you don't have it.
4. Write the card. Put it in the Pi, connect Ethernet and power it on. The first boot takes about 2 minutes.

## Step 2: First login and updates

From your PC:

```sh
ssh marcin@vibepilot.local
```

If `vibepilot.local` isn't found, look up the Pi's IP in your router's device list and use `ssh marcin@192.168.x.x`.

On the Pi:

```sh
sudo apt update && sudo apt full-upgrade -y
sudo reboot
```

In your router's admin page, give the Pi a **fixed address** (the setting is usually called DHCP reservation or static lease).

## Step 3: Basic security

```sh
# SSH: keys only, no passwords
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/10-hardening.conf
sudo systemctl restart ssh

# Firewall: only SSH comes in (the tunnel is outbound, the game port stays local)
sudo apt install -y ufw
sudo ufw allow OpenSSH
sudo ufw enable

# Automatic security updates
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades   # answer Yes
```

Log in from a second terminal before closing the first one, to make sure SSH still works.

## Step 4: Node.js 24 and git

Install Node.js **24** from NodeSource's `24.x` line:

```sh
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs git
node -v        # must print v24.x
```

Use `setup_24.x`, not the `lts` alias: the LTS alias moves to Node.js 26 on 2026-10-28, and an unattended upgrade would then switch the server to a Node version it hasn't been tested on. Later `apt` upgrades stay within 24.x.

## Step 5: Install the game server

A dedicated `vibepilot` user runs the server with no login and no sudo rights. Clone the repository's default branch (`master`, which holds the game, the multiplayer client and the server):

```sh
sudo useradd --system --create-home --home-dir /opt/vibepilot --shell /usr/sbin/nologin vibepilot
sudo -u vibepilot git clone https://github.com/szefo94/VibePilot.git /opt/vibepilot/app
sudo -u vibepilot npm ci --omit=dev --prefix /opt/vibepilot/app
```

Try it once by hand on your network (without `--client-url` the server serves the game itself):

```sh
cd /opt/vibepilot/app && sudo -u vibepilot HOST=0.0.0.0 node server/server.mjs --no-geo
```

On your PC, open `http://vibepilot.local:8787/?mp&room=test&name=Alpha` (allow the port first with `sudo ufw allow 8787/tcp`, and remove the rule afterwards with `sudo ufw delete allow 8787/tcp`). **That is test stage 2**: add a second device such as a laptop or phone on the same Wi-Fi. Stop the server with **Ctrl+C** when done.

## Step 6: Run it as a service

Install the service and the journal limits, then start it. It starts at boot and restarts itself after a crash:

```sh
cd /opt/vibepilot/app
sudo install -m 644 server/deploy/vibepilot-mp.service /etc/systemd/system/vibepilot-mp.service
sudo install -m 644 -D server/deploy/journald-vibepilot.conf /etc/systemd/journald.conf.d/vibepilot.conf
sudo systemctl restart systemd-journald
sudo systemctl daemon-reload
sudo systemctl enable --now vibepilot-mp
systemctl status vibepilot-mp            # should say "active (running)"
curl http://127.0.0.1:8787/health        # {"uptimeS":…,"rooms":[],"players":0,"worldMismatches":0}
journalctl -u vibepilot-mp -f            # live log (Ctrl+C to leave)
```

What the service's command line (`ExecStart` in `vibepilot-mp.service`) does:

| Flag | Effect |
|---|---|
| `--origins https://szefo94.github.io` | Only pages from the GitHub Pages site may open a connection (others get 403) |
| `--trust-proxy cloudflare` | Each player is counted by the `CF-Connecting-IP` the tunnel sets, believed only from `127.0.0.1` |
| `--client-url https://szefo94.github.io/VibePilot/` | The Pi serves no game files: `https://mp.<your-domain>/` redirects to the Pages site with `?mp=wss://mp.<your-domain>/` |
| `--max-per-ip 6` | At most 6 connections from one player address (a family or a phone network sharing one address, a reconnecting tab); the 7th is refused (429) |
| `--no-geo` | Players' IP addresses are never sent to a location lookup service |
| `--no-mem` | No live memory line; the journal gets one memory line a minute |

The unit also sets `HOST=127.0.0.1` (only the tunnel reaches the server), `Restart=always` with `RestartSec=3` and `StartLimitIntervalSec=0` (it never stops retrying), `MemoryMax=300M`, and a sandbox (`ProtectSystem=strict`, `PrivateDevices`, no capabilities, …). Review the sandbox with `systemd-analyze security vibepilot-mp`.

**Check that it comes back by itself:**

```sh
sudo systemctl kill -s KILL vibepilot-mp   # simulate a crash
sleep 5; systemctl status vibepilot-mp     # "active (running)" again, with a new PID
sudo reboot                                # after the reboot:
systemctl is-active vibepilot-mp           # active
```

**Local changes** (another port, a LAN test) go in a drop-in, which `update.sh` never touches: `sudo systemctl edit vibepilot-mp`. For LAN-only play without a tunnel, the drop-in replaces the command line with one that serves the game and trusts no proxy, and listens on the network:

```ini
[Service]
Environment=HOST=0.0.0.0
ExecStart=
ExecStart=/usr/bin/node server/server.mjs --no-geo --no-mem
```

Then `sudo ufw allow 8787/tcp`. Remove the drop-in (`sudo systemctl revert vibepilot-mp`) and the firewall rule when you are done.

## Step 7: The public address (Cloudflare named tunnel)

### Option A: Cloudflare named tunnel with your own domain (the way in)

Preparation, in the browser:

1. Buy a domain from any registrar (or at Cloudflare).
2. Add it to a free Cloudflare account and switch the domain's nameservers to Cloudflare's. The switch can take up to a few hours.

On the Pi:

```sh
# Install cloudflared from Cloudflare's apt repository
sudo mkdir -p --mode=0755 /usr/share/keyrings
curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
echo "deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared $(. /etc/os-release && echo $VERSION_CODENAME) main" \
  | sudo tee /etc/apt/sources.list.d/cloudflared.list
sudo apt update && sudo apt install -y cloudflared

# Log in (prints a link: open it on your PC and choose the domain)
cloudflared tunnel login

# Create the tunnel and its DNS name
cloudflared tunnel create vibepilot            # note the tunnel ID it prints
cloudflared tunnel route dns vibepilot mp.<your-domain>
```

Configure it as a system service, starting from the example in the repo:

```sh
sudo mkdir -p /etc/cloudflared
sudo cp ~/.cloudflared/<TUNNEL-ID>.json /etc/cloudflared/
sudo chmod 600 /etc/cloudflared/<TUNNEL-ID>.json        # the tunnel credentials: root only
sudo install -m 644 /opt/vibepilot/app/server/deploy/cloudflared-config.example.yml /etc/cloudflared/config.yml
sudo nano /etc/cloudflared/config.yml                    # replace <TUNNEL-ID> and <your-domain>
```

The file then reads (with your values, which stay on the Pi):

```yaml
tunnel: <TUNNEL-ID>
credentials-file: /etc/cloudflared/<TUNNEL-ID>.json
ingress:
  - hostname: mp.<your-domain>
    service: http://127.0.0.1:8787
  - service: http_status:404
```

Use `127.0.0.1`, not `localhost`: the server listens on IPv4 only, and `localhost` may resolve to IPv6 `::1` first.

```sh
sudo cloudflared service install
sudo systemctl status cloudflared      # active (running)
```

Test from any device on mobile data: `https://mp.<your-domain>/health` shows counts only (`{"uptimeS":…,"rooms":0,"players":0}`; room names and seeds are shown only on the Pi itself), and `https://mp.<your-domain>/` sends you to the Pages site with the server in the link. WebSockets work through the tunnel with no extra settings.

### Option B: Tailscale Funnel — not used

Funnel gives a free `https://….ts.net` address without a domain, but the server can't see the players' real addresses through it, so the per-IP connection limit would count everyone as one player. Use option A.

### Option C: quick temporary test (no account)

```sh
cloudflared tunnel --url http://127.0.0.1:8787
```

This prints a random `https://….trycloudflare.com` address that works until you press Ctrl+C. Only for a short test: the address changes on every start, and quick tunnels allow at most 200 requests in flight. Opening `https://<random>.trycloudflare.com/` redirects to the Pages site connected to it, as with option A.

## Step 8: Play

Share either address with friends:

```text
https://mp.<your-domain>/?room=friday
https://szefo94.github.io/VibePilot/?mp=wss://mp.<your-domain>/&room=friday
```

The first one redirects to the second: the game always loads from GitHub Pages, so a player's single-player progress and multiplayer callsign live in one save. Everyone must use the **same room name** (without `room`, the room picker opens). **That is test stage 3** (you, through the Pi), then **stage 4** (friends).

## Maintenance

**Deploy an update (in this order):**

1. Push `master` to GitHub. GitHub Pages updates the game within a minute or two.
2. At once, run on the Pi:

   ```sh
   sudo bash /opt/vibepilot/app/server/deploy/update.sh
   ```

   It switches the checkout to `master` if needed, pulls, installs dependencies, installs the unit and journal limits again when they changed in the repo, restarts the server and checks `/health` (it fails loudly if the server doesn't come back). Players are disconnected for a few seconds and rejoin by themselves.

Between the two steps, a player whose page is newer or older than the server sees `protocol X ≠ server Y — reload the page` until they reload; keep the gap short.

| Task | Command |
|---|---|
| Live log | `journalctl -u vibepilot-mp -f` |
| Who is playing | `curl -s 127.0.0.1:8787/health` (rooms, seeds and players; only on the Pi) |
| Restart | `sudo systemctl restart vibepilot-mp` |
| Temperature | `vcgencmd measure_temp` (keep under ~70 °C) |
| Journal size | `journalctl --disk-usage` (capped at 200 MB and 14 days by `journald-vibepilot.conf`) |
| System updates | Automatic (step 3); `sudo apt full-upgrade` occasionally, then reboot |

**Logs and privacy:** the log names each player's IP address (never sent anywhere with `--no-geo`). The journal keeps at most 200 MB and 14 days of logs (system-wide on the Pi), so addresses don't stay indefinitely. Refused connections are logged at most once a minute per address.

**Backups:** none needed. The server stores nothing; re-cloning restores it completely. Keep a copy of `/etc/cloudflared/` (the tunnel credentials) somewhere safe and private.

## Troubleshooting

| Symptom | Check |
|---|---|
| `/health` works on the Pi but not from outside | `systemctl status cloudflared`; the `service:` line in `/etc/cloudflared/config.yml` must be `http://127.0.0.1:8787`. Wait a few minutes after creating the DNS name. |
| Page loads, but the roster says `connecting…` | Open the browser console (F12). Use the Pages link form `https://szefo94.github.io/VibePilot/?mp=wss://mp.<your-domain>/` (or `https://mp.<your-domain>/`, which redirects to it); a page from anywhere else is refused by `--origins`. |
| Several players can't connect at the same time | The journal shows `connection refused (… connections from this address) from 127.0.0.1`: the service is missing `--trust-proxy cloudflare`, so everyone counts as one address. |
| `protocol X ≠ server Y` | The browser cached old files: hard refresh (Ctrl+F5). Or the Pi runs an older version than Pages: run `update.sh`. |
| Service keeps restarting | `journalctl -u vibepilot-mp -n 50`. Commonly `npm ci` wasn't run, the path in the unit file is wrong, or `node -v` isn't 24. |
| Lag spikes for everyone | Use Ethernet instead of Wi-Fi; check your upload speed (about 1–2 Mbit/s per full room). |
| The Pi is slow or reboots | Use the official 27 W power supply; check `vcgencmd get_throttled` (it should print `0x0`). |

## Capacity of your Pi 5

- **CPU and RAM:** a relay room of 8 players uses a few percent of one core and about 60 MB of RAM. A Pi 5 handles dozens of rooms.
- **Bandwidth:** your home **upload** speed is the real limit, about 1–2 Mbit/s per full room. A 20 Mbit/s upload covers roughly 10 rooms.
- **Headroom:** 16 GB and 4 cores leave room for running the co-op enemy simulation on the Pi itself later (phase 3, optional).
