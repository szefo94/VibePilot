# Moving VibePilot to the Mac

Written 2026-10-10, when the project left the Windows PC at commit-time state "Phase 6 code done, playtest pending".

## What travels and how

| What | How it gets to the Mac |
|------|------------------------|
| All code, all 370+ unpushed commits, `.planning/`, `CLAUDE.md`, this folder | The file `vibepilot.bundle` (one file holding the whole git history). Do not clone from GitHub: GitHub is missing Phases 1 to 6 |
| Claude's project memory | `.planning/handoff/memory/` in this repo; step 5 puts it in place |
| GSD (the `/gsd-*` commands, agents, hooks) | Reinstalled on the Mac in step 4; the Windows copy has Windows paths in its hooks |
| GSD global defaults | `.planning/handoff/gsd-defaults.json` (optional, step 4) |
| `VibePilot.7z`, `backup/` | Not in git. Copy them by hand if you want them |
| This conversation's history | Stays on the PC. Nothing needed from it: state is in `.planning/`, rules in `.claude/CLAUDE.md`, the rest in memory |

Never copy `C:\Users\Marcin\.claude` as a whole into a repo or onto a shared drive: it contains `.credentials.json` (your Claude login). Sign in again on the Mac instead.

## On the Mac

### 1. Install the tools

- Node.js 24 (`brew install node@24`, or the installer from nodejs.org). Check with `node -v`.
- Google Chrome.
- Claude Code, then sign in.

### 2. Get the project from the bundle

Copy `vibepilot.bundle` to the Mac (USB stick, AirDrop, cloud drive), then:

```bash
cd ~/Projects                      # or wherever you keep code
git clone vibepilot.bundle VibePilot
cd VibePilot
git checkout master
git remote set-url origin https://github.com/szefo94/VibePilot.git
git fetch origin
git status                         # expect: "ahead of 'origin/master' by 370+ commits"
```

Set your git name and email if this Mac has none (`git config user.name`, `git config user.email`).

Nothing has been pushed. Pushing `master` updates the live game, so push only after you have reviewed the commits.

### 3. Install dependencies and check the project

```bash
npm install
npm run lint                       # expect: clean
npm run test:sim                   # expect: 81 PASS, 0 FAIL
```

The browser suites need Chrome's path. On a Mac:

```bash
export BROWSER_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
npm run test:browser               # expect: 78 PASS, 0 FAIL (about 10 minutes)
```

Run one suite at a time on an otherwise idle machine; they fail when the CPU is saturated.

### 4. Install GSD

```bash
npx @opengsd/gsd-core@latest --global
```

The PC ran GSD 1.16.0. If `@latest` is newer and a `/gsd-*` command behaves differently, that is the first thing to suspect.

Optional: `mkdir -p ~/.gsd && cp .planning/handoff/gsd-defaults.json ~/.gsd/defaults.json`. The project's own `.planning/config.json` overrides it, so skipping this is fine.

### 5. Give Claude its memory back

Start Claude Code once in the project folder, then quit it. That creates the project's folder under `~/.claude/projects/`. Then:

```bash
ls ~/.claude/projects | grep -i vibepilot          # shows the folder name for this path
mkdir -p ~/.claude/projects/<that-name>/memory
cp .planning/handoff/memory/*.md ~/.claude/projects/<that-name>/memory/
```

### 6. First message to Claude on the Mac

> We moved this project from the Windows PC to this Mac. Read `.planning/handoff/QUICKSTART-MAC.md` and `.planning/STATE.md`, update your memory files for macOS (paths, Chrome location, how to read CPU load), then tell me where we are.

Notes Claude needs that differ on a Mac:

- `BROWSER_PATH` as in step 3.
- CPU load before a browser suite: `top -l 1 -n 0 | grep "CPU usage"` (the memory notes name a PowerShell command).
- The executor helper scripts from the old session (`next.sh`, `pin-bound.sh`, `exec-rules-p6.md`) were in a temp folder and did not travel. Their content is in the memory note `gsd-executor-dispatch.md`; Claude recreates what it needs.
- `.planning/state.json` and `.planning/milestone.lock` are GSD runtime files and were never committed. GSD writes them again as it runs. If `/gsd-progress` complains about missing state, say so to Claude.

## Where the project stands

- **Phase 6 (controls and first-run polish):** all 10 plans executed, code review done, 10 findings fixed, verification clean. It is held open only by your playtest: 15 checks in `.planning/phases/06-controls-and-first-run-polish/06-UAT.md`.
- **Phase 2 (live on the Pi):** paused at 4 of 8 plans, waiting on your Cloudflare Tunnel.
- **Phases 1 and 3:** complete.

## What to run next

1. `/gsd-verify-work 6` — the playtest. Needs an iPhone, an Android phone, the Steam Deck and your controllers. For tilt on a phone: `npm run mp-server -- --tls --host 0.0.0.0`, then open `https://<this Mac's LAN address>:8787/?sp` on the phone.
2. `/gsd-discuss-phase 4` — capture the flag, co-op waves, mode rotation.
3. Then Phase 7 (standalone app for Steam Deck and Windows), then Phase 5 (campaign).

Still open, your call: `/gsd-secure-phase` for Phases 3 and 6; seven info items left in `06-REVIEW.md`.

## Standing rules (also in `.claude/CLAUDE.md` and memory)

- Commit locally; never push unless you say so.
- Leave `VibePilot.7z` and `backup/` alone.
- No real public IP, domain, tunnel ID or credential in any file.
- Subagent models follow the "Subagent Models" section of `.claude/CLAUDE.md`.
