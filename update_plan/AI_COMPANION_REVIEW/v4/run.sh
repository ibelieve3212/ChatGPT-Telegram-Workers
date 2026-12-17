#!/usr/bin/env bash
# Run from any directory with the repository's installed dependencies.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../../.."
logs="$here/results"
mkdir -p "$logs"
failed=0
count=0
summary="$logs/summary.txt"
printf 'HEAD %s | Node %s\n' "$(git rev-parse --short HEAD)" "$(node --version)" | tee "$summary"
check() {
    local name=$1 status=0
    shift
    count=$((count+1))
    { printf '$'; printf ' %q' "$@"; printf '\n'; } | tee -a "$summary"
    "$@" > "$logs/$name.txt" 2>&1 || status=$?
    if (( status )); then
        failed=$((failed+1))
        if [[ "$name" == v4 || "$name" == v3 ]]; then
            grep -E '^FAIL |^v4: ' "$logs/$name.txt" || tail -n 30 "$logs/$name.txt"
        else
            tail -n 30 "$logs/$name.txt"
        fi
    elif [[ "$name" == v3 || "$name" == v4 ]]; then
        printf '%s passed: %s\n' "$name" "$(grep -c '^PASS ' "$logs/$name.txt")" | tee -a "$summary"
    elif [[ -s "$logs/$name.txt" ]]; then
        tail -n 6 "$logs/$name.txt"
    fi
    printf '%s exit=%d\n' "$name" "$status" | tee -a "$summary"
}
check v3 node --import tsx update_plan/AI_COMPANION_REVIEW/v3/tests/acceptance.ts
check v4 node --import tsx update_plan/AI_COMPANION_REVIEW/v4/tests/acceptance.ts
for pkg in lib/core apps/local; do
    check "types-${pkg##*/}" ./node_modules/.bin/tsc -p "packages/$pkg" --noEmit --composite false --incremental false
done
check demo ./node_modules/.bin/tsx scripts/companion-demo.ts
check jest bash -c 'cd packages/lib/core && ./node_modules/.bin/jest --runInBand --silent --ci --no-color'
printf '%d checks, %d failed\n' "$count" "$failed" | tee -a "$summary"
exit "$((failed > 0))"
