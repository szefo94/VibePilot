#!/usr/bin/env bash
# Pi health sampler for bench runs (CAP-02): once a second, one line from the firmware —
#   <epoch s> <get_throttled value> <temperature> <ARM clock>
#   1791054117 throttled=0x0 temp=52.3'C frequency(0)=2400000000
# Only needed when the server's bench rows show throttled null: the hardened service can't reach vcgencmd (/dev/vcio)
# and this Pi has no sysfs get_throttled. Run it in a login shell of a user in group video, for the length of the run:
#   bash server/deploy/pi-health.sh > ~/pi-health.log &
#   ...the bench run...
#   kill %1
# The capacity report merges the log with the bench rows by time. It prints the firmware's readings only (no host name,
# no addresses).
set -euo pipefail

if ! command -v vcgencmd >/dev/null 2>&1; then
    echo "vcgencmd not found: it ships with Raspberry Pi OS; run this on the Pi" >&2
    exit 1
fi

while true; do
    echo "$(date +%s) $(vcgencmd get_throttled) $(vcgencmd measure_temp) $(vcgencmd measure_clock arm)"
    sleep 1
done
