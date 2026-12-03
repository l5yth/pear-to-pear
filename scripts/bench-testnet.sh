#!/bin/sh
# SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth)
# SPDX-License-Identifier: Apache-2.0
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
# bench-testnet.sh: the offline floor on a local ten-node testnet (SPEC S5
# "Runner", S6 scenario A).
#
# Usage: scripts/bench-testnet.sh              20 trials into a temp directory,
#                                              then the floor table (AC-14)
#        scripts/bench-testnet.sh A-testnet 100  the dataset run of scenario A
#                                              into data/, 2 min after READY (S6)
#
# Starts the testnet and a seeder on temp storage, runs scripts/bench.sh,
# prints the table with scripts/report.mjs, and stops every process it
# started, also on failure.
set -u
root=$(cd "$(dirname "$0")/.." && pwd)
# The platform binary: the npm launcher swallows signals (API gap G-5).
bare=$(node -p "require('$root/node_modules/bare-runtime')()") || exit 2
work=$(mktemp -d) || exit 2
pids=''

cleanup() {
  for p in $pids; do kill "$p" 2>/dev/null; done
  wait 2>/dev/null
  rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# wait_for <file> <ERE> <seconds>: poll until a line of the file matches.
wait_for() {
  i=0
  while [ "$i" -lt $(($3 * 10)) ]; do
    grep -qE -- "$2" "$1" 2>/dev/null && return 0
    sleep 0.1
    i=$((i + 1))
  done
  return 1
}

if [ $# -eq 0 ]; then
  scenario=A-testnet-floor n=20 settle=0
  export TTFP_DATA="$work/data"
  sh "$root/scripts/meta.sh" "$scenario" "$n" loopback 'same host' testnet \
    'npm run bench:testnet floor table, not part of the dataset' >/dev/null || exit 1
elif [ $# -eq 2 ]; then
  scenario=$1 n=$2 settle=120
else
  echo 'usage: scripts/bench-testnet.sh [<scenario> <n>]' >&2
  exit 2
fi

"$bare" "$root/scripts/testnet.mjs" >"$work/testnet.out" 2>&1 &
pids="$pids $!"
if ! wait_for "$work/testnet.out" '^BOOTSTRAP ' 30; then
  echo 'bench-testnet: the testnet did not start' >&2
  exit 1
fi
bootstrap=$(sed -n 's/^BOOTSTRAP //p' "$work/testnet.out")

mkdir "$work/seed"
"$bare" "$root/bin.mjs" --role seed --bootstrap "$bootstrap" --storage "$work/seed" \
  --no-updates >"$work/seed.out" 2>&1 &
pids="$pids $!"
if ! wait_for "$work/seed.out" '^READY [0-9a-f]{64} ' 60; then
  echo 'bench-testnet: the seeder did not report READY' >&2
  cat "$work/seed.out" >&2
  exit 1
fi
target=$(sed -n 's/^READY \([0-9a-f]*\) .*/\1/p' "$work/seed.out")

if [ "$settle" -gt 0 ]; then
  # SPEC S6: the seeder is up and READY at least two minutes before trial 1.
  echo "bench-testnet: seeder READY, waiting ${settle} s before trial 1 (SPEC S6)" >&2
  sleep "$settle"
fi

sh "$root/scripts/bench.sh" "$scenario" "$n" "$target" "$bootstrap" || exit 1
"$bare" "$root/scripts/report.mjs" --table "${TTFP_DATA:-$root/data}/$scenario.jsonl"
