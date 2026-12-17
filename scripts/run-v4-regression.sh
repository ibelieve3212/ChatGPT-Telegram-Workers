#!/usr/bin/env bash
# Run only the offline regression cases. Leave the v4 review archive untouched.
set -euo pipefail
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
cd -- "$root/packages/lib/core"
mkdir -p -- "$root/update_plan"
log=$(mktemp "$root/update_plan/v4-regression-$(date +%Y%m%d-%H%M%S)-XXXXXX")
printf 'Log: %s\n' "$log"
./node_modules/.bin/jest --runInBand --no-color --verbose --runTestsByPath src/telegram/companion/v4-regression.test.ts 2>&1 | tee "$log"
