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
# coverage-check.sh: exit 1 unless every file in lib/ except seed.js and
# probe.js has 100 % line coverage (SPEC D4, AC-15).
#
# Usage: scripts/coverage-check.sh, after `brittle-bare --coverage`.
#
# brittle 4.6.0 hands --coverage to bare-cov 1.2.3 (cmd.js:81), which prints a
# table and writes coverage/coverage-final.json but has no threshold
# (bare-cov index.js:31-45). v8-to-istanbul 9.3.0 maps every source line to one
# statement (lib/v8-to-istanbul.js:278-287), so statement i is line i + 1 and a
# line is covered when its count is above 0. A file no test loads is missing
# from the map and fails.
#
# COVERAGE_JSON selects another map (default: coverage/coverage-final.json).
set -u
cd "$(dirname "$0")/.." || exit 2
root=$(pwd -P)

json=${COVERAGE_JSON:-coverage/coverage-final.json}
if [ ! -f "$json" ]; then
  echo "coverage-check: $json not found; run brittle-bare --coverage first" >&2
  exit 1
fi

# One line per file: break the single-line JSON before each "path" key.
records=$(sed 's/"path":"/\
"path":"/g' "$json")

fail=0
for f in lib/*.js; do
  case $f in
  lib/seed.js | lib/probe.js) continue ;;
  esac
  # Statement counts of this file, as "0":1,"1":0,...
  counts=$(printf '%s\n' "$records" | grep -F "\"path\":\"$root/$f\"" |
    sed -n 's/.*"s":{\([^}]*\)}.*/\1/p')
  if [ -z "$counts" ]; then
    echo "coverage-check: $f 0 % lines, no test loads it" >&2
    fail=1
    continue
  fi
  total=$(printf '%s\n' "$counts" | tr ',' '\n' | grep -c .)
  missed=$(printf '%s\n' "$counts" | tr ',' '\n' | sed -n 's/^"\([0-9]*\)":0$/\1/p' |
    awk '{ printf "%s%d", sep, $1 + 1; sep = "," }')
  if [ -n "$missed" ]; then
    echo "coverage-check: $f below 100 % lines, uncovered lines $missed" >&2
    fail=1
  else
    echo "coverage-check: $f 100 % lines ($total)"
  fi
done

if [ "$fail" -ne 0 ]; then
  echo "coverage-check: failed (SPEC D4)" >&2
  exit 1
fi
echo "coverage-check: clean"
