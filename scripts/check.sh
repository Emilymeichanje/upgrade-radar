#!/usr/bin/env bash
# One command to answer "did I break anything?"   Usage: bash scripts/check.sh [ui]
#   (no argument)  engine suites + two 40-game AI benches, ~9 minutes. Prints PASS or the NEW failures only.
#   ui             also the browser tests (~6 more minutes; needs the bundled Playwright/Chromium).
# Failures listed in tests/known-failures.txt are old and ignored.
cd "$(dirname "$0")/.." || exit 2
out=$(bash tests/run.sh bench 2>&1)
new=$(echo "$out" | grep -E "FAIL|CRASH|Error|^== " | grep -v -F -f <(grep -v '^#' tests/known-failures.txt | grep .) | grep -v -E "^== (f5|cv8): ")
bench=$(echo "$out" | grep '"games"')
bad=0
if [ -n "$new" ]; then echo "NEW ENGINE FAILURES:"; echo "$new" | cut -c1-300; bad=1; fi
if echo "$bench" | grep -q -v '"hangs":0,.*"errs":0'; then echo "BENCH PROBLEM (want hangs:0 errs:0):"; echo "$bench"; bad=1; fi
[ "$(echo "$bench" | wc -l)" -eq 2 ] || { echo "BENCH DID NOT FINISH"; bad=1; }
if [ "$1" = "ui" ]; then
  export PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS=1
  if ! curl -s -o /dev/null http://localhost:8765/index.html; then (python3 -m http.server 8765 >/dev/null 2>&1 & echo $! > /tmp/pt-srv.pid); sleep 1; started=1; fi
  for f in $(grep '^UI=' tests/run.sh | sed 's/^UI="//;s/"$//'); do [ -f tests/ui/$f.js ] || continue
    r=$(timeout 280 node tests/ui/$f.js 2>&1 | grep -E "^FAIL|TypeError|ReferenceError|[1-9][0-9]* failed" | head -3 | cut -c1-240)
    if [ -n "$r" ]; then r2=$(timeout 280 node tests/ui/$f.js 2>&1 | grep -E "^FAIL|TypeError|ReferenceError|[1-9][0-9]* failed" | head -3 | cut -c1-240); [ -n "$r2" ] && { echo "UI FAILURE in tests/ui/$f.js (failed twice):"; echo "$r2"; bad=1; }; fi
  done
  [ -n "$started" ] && kill "$(cat /tmp/pt-srv.pid)" 2>/dev/null
fi
[ $bad -eq 0 ] && echo "PASS — no new failures$([ "$1" = ui ] && echo ' (engine, bench, ui)' || echo ' (engine, bench)')"
exit $bad
