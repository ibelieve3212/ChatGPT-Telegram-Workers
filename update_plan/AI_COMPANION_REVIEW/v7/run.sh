#!/usr/bin/env bash
# Stage 1-3 offline acceptance. No source changes, builds, deploys or Git writes.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../../.."
out="$here/results"
mkdir -p "$out"
summary="$out/summary.txt"
printf 'HEAD %s | Node %s\n' "$(git rev-parse --short HEAD)" "$(node --version)" | tee "$summary"
total=0
failures=0
check() {
    local label=$1 expected=$2 file="$out/$1.txt" rc=0
    shift 2
    total=$((total + 1))
    { printf '$'; printf ' %q' "$@"; printf '\n'; } | tee -a "$summary"
    "$@" >"$file" 2>&1 || rc=$?
    if (( expected > 0 )); then
        local passed bad
        passed=$(grep -c '^PASS ' "$file" || true)
        bad=$(grep -c '^FAIL ' "$file" || true)
        printf '%s: %s/%s passed, %s failed\n' "$label" "$passed" "$expected" "$bad" | tee -a "$summary"
        if (( passed != expected || bad )); then rc=1; fi
    elif [[ -s $file ]]; then
        tail -n 6 "$file" | tee -a "$summary"
    fi
    if (( rc )); then
        failures=$((failures+1))
        { grep '^FAIL ' "$file" || tail -n 25 "$file"; } | tee -a "$summary"
    fi
    printf '%s exit=%d\n' "$label" "$rc" | tee -a "$summary"
}
review=update_plan/AI_COMPANION_REVIEW
check v7 20 node --import tsx "$review/v7/tests/acceptance.ts"
check v6 16 node --import tsx "$review/v6/tests/acceptance.ts"
for v in v5 v4 v3; do
    check "$v" 18 node --import tsx "$review/$v/tests/acceptance.ts"
done
for pkg in lib/core apps/local; do
    check "types-${pkg##*/}" 0 ./node_modules/.bin/tsc -p "packages/$pkg" --noEmit --composite false --incremental false
done
check demo 0 ./node_modules/.bin/tsx scripts/companion-demo.ts
check jest 0 bash -c 'cd packages/lib/core && ./node_modules/.bin/jest --runInBand --silent --ci --no-color'
printf '%d checks, %d failed\n' "$total" "$failures" | tee -a "$summary"
exit "$((failures != 0))"
