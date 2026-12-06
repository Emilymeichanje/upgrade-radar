#!/usr/bin/env bash
# Raise the version the browser loads (cache-busting pins in index.html) by one, and print the new number.
# Run it once per deploy, after the tests pass. Then add the note to HANDOVER.md and docs/HISTORY.md, commit, push.
cd "$(dirname "$0")/.." || exit 2
cur=$(grep -o "playtest\.js?v=[0-9]*" index.html | head -1 | sed 's/.*=//'); new=$((cur+1))
sed -i "s/playtest\.js?v=$cur/playtest.js?v=$new/; s/playtest-ui\.js?v=$cur/playtest-ui.js?v=$new/; s/engine:'v$cur'/engine:'v$new'/" index.html
n=$(grep -o "v=$new\|'v$new'" index.html | wc -l)
[ "$n" -eq 3 ] && echo "v$cur → v$new (3 pins updated in index.html)" || { echo "expected 3 pins, found $n — check index.html by hand"; exit 1; }
