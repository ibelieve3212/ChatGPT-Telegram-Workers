#!/usr/bin/env bash
# Offline Stage 1-3 acceptance. Keep all previous review results intact.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../../.."
out="$here/results"
mkdir -p "$out"
exec > >(tee "$out/summary.txt") 2>&1
printf 'HEAD %s | Node %s\n' "$(git rev-parse --short HEAD)" "$(node --version)"
failed=0
total=0
check() {
    local name=$1 status=0 log="$out/$1.txt"
    shift
    total=$((total+1))
    printf '$'; printf ' %q' "$@"; printf '\n'
    "$@" >"$log" 2>&1 || status=$?
    if [[ $name == v[3456] ]]; then
        printf '%s: %s passed, %s failed\n' "$name" "$(grep -c '^PASS ' "$log" || :)" "$(grep -c '^FAIL ' "$log" || :)"
        grep '^FAIL ' "$log" || :
        if ! grep -q '^PASS ' "$log"; then status=1; fi
    elif [[ -s $log ]]; then
        tail -n 6 "$log"
    fi
    if (( status )); then
        failed=$((failed+1))
        if ! grep -q '^FAIL ' "$log"; then tail -n 18 "$log"; fi
    fi
    printf '%s exit=%d\n' "$name" "$status"
}
check regression bash -c 'cd packages/lib/core && ./node_modules/.bin/jest --runInBand --no-color --verbose --runTestsByPath src/telegram/companion/v5-regression.test.ts'
for v in v5 v4 v3 v6; do
    check "$v" node --import tsx "update_plan/AI_COMPANION_REVIEW/$v/tests/acceptance.ts"
done
for pkg in lib/core apps/local; do
    check "types-${pkg##*/}" ./node_modules/.bin/tsc -p "packages/$pkg" --noEmit --composite false --incremental false
done
check demo ./node_modules/.bin/tsx scripts/companion-demo.ts
check jest bash -c 'cd packages/lib/core && ./node_modules/.bin/jest --runInBand --silent --ci --no-color'
printf '%d checks, %d failed\n' "$total" "$failed"
exit "$((failed > 0))"
