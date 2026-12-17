#!/usr/bin/env bash
# Run from any working directory using the dependencies installed in this repository.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../../.."
logs="$here/results"
mkdir -p "$logs"
summary="$logs/summary.txt"
failed=0
total=0
printf 'HEAD %s | Node %s\n' "$(git rev-parse --short HEAD)" "$(node --version)" | tee "$summary"
run_check() {
    local name=$1 status=0
    shift
    local log="$logs/$name.txt"
    total=$((total+1))
    { printf '$'; printf ' %q' "$@"; printf '\n'; } | tee -a "$summary"
    "$@" >"$log" 2>&1 || status=$?
    if (( status )); then
        failed=$((failed+1))
        if [[ "$name" == v[345] ]] && grep -q '^FAIL ' "$log"; then
            grep -E '^FAIL |^SQLite closed$|^v[345]: ' "$log" | tee -a "$summary"
            if ! grep -q "^$name: " "$log"; then tail -n 12 "$log"; fi
        else
            tail -n 30 "$log"
        fi
    elif [[ "$name" == v[345] ]]; then
        printf '%s passed: %s\n' "$name" "$(grep -c '^PASS ' "$log" || true)" | tee -a "$summary"
    elif [[ -s "$log" ]]; then
        tail -n 6 "$log"
    fi
    printf '%s exit=%d\n' "$name" "$status" | tee -a "$summary"
}
run_check regression bash scripts/run-v4-regression.sh
for version in v4 v3 v5; do
    run_check "$version" node --import tsx "update_plan/AI_COMPANION_REVIEW/$version/tests/acceptance.ts"
done
for pkg in lib/core apps/local; do
    run_check "types-${pkg##*/}" ./node_modules/.bin/tsc -p "packages/$pkg" --noEmit --composite false --incremental false
done
run_check demo ./node_modules/.bin/tsx scripts/companion-demo.ts
run_check jest bash -c 'cd packages/lib/core && ./node_modules/.bin/jest --runInBand --silent --ci --no-color'
printf '%d checks, %d failed\n' "$total" "$failed" | tee -a "$summary"
exit "$((failed > 0))"
