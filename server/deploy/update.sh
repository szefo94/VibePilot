#!/usr/bin/env bash
# Pull the latest master on the Pi and restart the server (D-07: master is the only branch: game, client and server).
#   sudo bash /opt/vibepilot/app/server/deploy/update.sh
# Deploy order: push master first (GitHub Pages updates the game), then run this at once, so the page and the server speak
# the same protocol. Installs the systemd unit and the journald limits again when the repo's copies changed. Owner drop-ins
# in /etc/systemd/system/vibepilot-mp.service.d/ (a bench, a LAN test) are never touched. Exits non-zero when the server
# doesn't answer /health afterwards.
set -euo pipefail

APP=/opt/vibepilot/app
UNIT_SRC="$APP/server/deploy/vibepilot-mp.service"
UNIT_DST=/etc/systemd/system/vibepilot-mp.service
JOURNAL_SRC="$APP/server/deploy/journald-vibepilot.conf"
JOURNAL_DST=/etc/systemd/journald.conf.d/vibepilot.conf

git_app() { sudo -u vibepilot git -C "$APP" "$@"; }

# The whole script is read before it runs (main is parsed first): `git pull` may replace this very file
main() {
    if [ "$(id -u)" -ne 0 ]; then echo "Run with sudo: sudo bash $0" >&2; exit 1; fi

    # Track master, whichever branch the checkout was on (a clone of the old multiplayer branch switches once)
    git_app fetch --prune origin '+refs/heads/master:refs/remotes/origin/master'
    if [ "$(git_app rev-parse --abbrev-ref HEAD)" != master ]; then
        if git_app show-ref --verify --quiet refs/heads/master; then
            git_app switch master
        else
            git_app switch -c master --track origin/master
        fi
    fi
    git_app pull --ff-only origin master
    sudo -u vibepilot npm ci --omit=dev --prefix "$APP"

    # The unit and the journal limits follow the repo; only files this script owns are replaced
    if ! cmp -s "$UNIT_SRC" "$UNIT_DST"; then
        install -m 644 "$UNIT_SRC" "$UNIT_DST"
        systemctl daemon-reload
        echo "installed $UNIT_DST"
    fi
    if ! cmp -s "$JOURNAL_SRC" "$JOURNAL_DST"; then
        install -m 644 -D "$JOURNAL_SRC" "$JOURNAL_DST"
        systemctl restart systemd-journald
        echo "installed $JOURNAL_DST"
    fi

    systemctl restart vibepilot-mp
    curl -fsS --retry 5 --retry-connrefused --retry-delay 1 http://127.0.0.1:8787/health && echo
}

main "$@"; exit
