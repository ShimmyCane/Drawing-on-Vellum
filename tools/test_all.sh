#!/usr/bin/env bash
# Runs every logic test, then every browser check, one file at a time.
# Usage: tools/test_all.sh [--logic] [--coverage] [screenshot dir]
#   --coverage  also keeps what each test ran (in $VELLUM_COVERAGE if set, else a new temp folder) and prints
#               tools/coverage.js's table; the summary for a pull request is <that folder>/summary.md
cd "$(dirname "$0")/.." || exit 1
logic_only=0; coverage=0
while [ "$1" = "--logic" ] || [ "$1" = "--coverage" ]; do
  if [ "$1" = "--logic" ]; then logic_only=1; else coverage=1; fi; shift
done
shots=${1:-$(mktemp -d)}
export NODE_PATH=${NODE_PATH:-$(npm root -g)}
if [ $coverage = 1 ]; then
  cov=${VELLUM_COVERAGE:-$(mktemp -d)}; mkdir -p "$cov"; cov=$(cd "$cov" && pwd)
  export VELLUM_COVERAGE="$cov/page"
fi
passed=0; failed=()
run() {
  if out=$(timeout 600 node "$@" 2>&1); then passed=$((passed + 1)); else failed+=("$1"); printf '== FAIL %s\n%s\n' "$1" "$(echo "$out" | tail -40)"; fi
}
[ $coverage = 1 ] && export NODE_V8_COVERAGE="$cov/node"     # node's own record, for the logic tests only (not Playwright's)
for f in tests/test_*.js; do run "$f"; done
[ $coverage = 1 ] && unset NODE_V8_COVERAGE
if [ $logic_only = 0 ]; then for f in tests/smoke*.js; do run "$f" "$shots"; done; fi
if [ $coverage = 1 ]; then
  node tools/coverage.js "$cov/node" "$cov/page" --md "$cov/summary.md" || echo "coverage: the table could not be made"
  echo "coverage kept in $cov"
fi
echo "$passed passed, ${#failed[@]} failed ${failed[*]}"
[ ${#failed[@]} = 0 ]
