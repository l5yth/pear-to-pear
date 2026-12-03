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
# bench.sh: run n cold probe trials of one scenario, strictly in sequence,
# into <data>/<scenario>.jsonl (SPEC S5 "Runner", S6).
#
# Usage: scripts/bench.sh <scenario> <n> <target> [bootstrap]
#
# - Requires <data>/<scenario>.meta.json (scripts/meta.sh writes it).
# - Refuses an existing <data>/<scenario>.jsonl: a re-run replaces the whole
#   file, removed by the human first, with rerun_reason set (AC-23).
# - Refuses uncommitted changes to the measured code, so every record's
#   commit names the code that produced it (AC-21).
# - Per trial: a new mktemp -d storage, the spawn time in TTFP_SPAWN_MS, one
#   probe process, the directory removed, then a 1 s pause (SPEC S4).
# - Afterwards the line count must equal n (AC-21).
#
# TTFP_DATA overrides the data directory (default: data/ of the repository),
# for runs that must not land in the dataset, such as npm run bench:testnet.
set -u
if [ $# -lt 3 ] || [ $# -gt 4 ]; then
  echo 'usage: scripts/bench.sh <scenario> <n> <target> [bootstrap]' >&2
  exit 2
fi
scenario=$1 n=$2 target=$3 bootstrap=${4:-}
root=$(cd "$(dirname "$0")/.." && pwd)
data=${TTFP_DATA:-"$root/data"}
out="$data/$scenario.jsonl"
meta="$data/$scenario.meta.json"

case $n in
'' | *[!0-9]*)
  echo "bench: n must be a positive integer, not '$n'" >&2
  exit 2
  ;;
esac
if [ "$n" -lt 1 ]; then
  echo 'bench: n must be at least 1' >&2
  exit 2
fi
if [ ! -f "$meta" ]; then
  echo "bench: $meta is missing; write it with scripts/meta.sh first (SPEC S6)" >&2
  exit 2
fi
if [ -e "$out" ]; then
  echo "bench: $out exists; a re-run replaces the whole file (AC-23)" >&2
  exit 2
fi
# Dataset runs only: a temp TTFP_DATA run (bench:testnet) may run on a dirty
# tree. Measured code is what the probe and the seeder execute; lib/stats.js
# and lib/report.js only read the results afterwards.
if [ -z "${TTFP_DATA:-}" ] &&
  [ -n "$(git -C "$root" status --porcelain --untracked-files=no -- bin.mjs app.js workers \
    lib/clock.js lib/config.js lib/marks.js lib/pathclass.js lib/probe.js lib/record.js \
    lib/seed.js package.json package-lock.json)" ]; then
  echo 'bench: the measured code has uncommitted changes; commit first (AC-21)' >&2
  exit 2
fi

# SPEC S6 for a public seeder (no bootstrap list): READY at least 2 min before
# trial 1. TTFP_READY_AT holds the UTC time of the seeder's READY line; the
# run waits out the rest of the 2 min (E-027). Temp runs (TTFP_DATA) skip it.
if [ -z "$bootstrap" ] && [ -z "${TTFP_DATA:-}" ]; then
  if [ -z "${TTFP_READY_AT:-}" ]; then
    echo 'bench: set TTFP_READY_AT to the UTC time of the seeder READY line (SPEC S6)' >&2
    exit 2
  fi
  ready=$(date -u -d "$TTFP_READY_AT" +%s 2>/dev/null ||
    date -u -j -f %Y-%m-%dT%H:%M:%SZ "$TTFP_READY_AT" +%s 2>/dev/null)
  if [ -z "$ready" ]; then
    echo "bench: TTFP_READY_AT '$TTFP_READY_AT' is not a UTC time like 2026-12-03T14:46:00Z" >&2
    exit 2
  fi
  settle=$((ready + 120 - $(date -u +%s)))
  if [ "$settle" -gt 0 ]; then
    echo "bench: the seeder has been READY for less than 2 min; waiting ${settle} s (SPEC S6)" >&2
    sleep "$settle"
  fi
fi

# The platform binary: the npm launcher swallows signals (API gap G-5).
bare=$(node -p "require('$root/node_modules/bare-runtime')()") || exit 2
commit=$(git -C "$root" rev-parse --short HEAD)
# AC-21 compares the line count with n_planned of the meta file (E-031).
planned=$(sed -n 's/^ *"n_planned": *\([0-9]*\).*/\1/p' "$meta")
if [ "$planned" != "$n" ]; then
  echo "bench: n is $n but $meta plans $planned trials (AC-21)" >&2
  exit 2
fi
# The meta file names the commit the records will carry (AC-21, AC-22).
if ! grep -qE "\"commit\": \"$commit\"" "$meta"; then
  echo "bench: $meta names another commit than HEAD $commit; write it again with scripts/meta.sh" >&2
  exit 2
fi
log=$(mktemp) || exit 2
echo "bench: $scenario, $n trials, commit $commit, probe stderr in $log" >&2

i=1
while [ "$i" -le "$n" ]; do
  storage=$(mktemp -d) || exit 2
  # GNU date gives milliseconds; elsewhere spawn stays empty and boot_ms null.
  spawn=$(date +%s%3N 2>/dev/null)
  case $spawn in *[!0-9]* | '') spawn='' ;; esac
  if [ -n "$bootstrap" ]; then
    TTFP_SPAWN_MS=$spawn TTFP_COMMIT=$commit "$bare" "$root/bin.mjs" --role probe \
      --target "$target" --bootstrap "$bootstrap" --scenario "$scenario" \
      --storage "$storage" --no-updates --out "$out" >/dev/null 2>>"$log"
  else
    TTFP_SPAWN_MS=$spawn TTFP_COMMIT=$commit "$bare" "$root/bin.mjs" --role probe \
      --target "$target" --scenario "$scenario" \
      --storage "$storage" --no-updates --out "$out" >/dev/null 2>>"$log"
  fi
  code=$?
  rm -rf "$storage"
  echo "bench: trial $i/$n exit $code" >&2
  i=$((i + 1))
  if [ "$i" -le "$n" ]; then sleep 1; fi
done

lines=$(wc -l <"$out" | tr -d ' ')
if [ "$lines" -ne "$n" ]; then
  echo "bench: $out has $lines lines, expected $n (AC-21)" >&2
  exit 1
fi
echo "bench: $out complete, $lines lines" >&2
