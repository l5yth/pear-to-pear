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
# tripwire.sh: mechanical detectors for predicted model errors (SPEC S10, Appendix A).
# Exit 1 on any hit. Each new hit is appended once to tripwire.log, which is evidence:
# never edit or delete it. A line carrying "tripwire-allow" is skipped; allowing a
# line requires a ledger entry or a Cause.
set -u
cd "$(dirname "$0")/.." || exit 2

LOG=tripwire.log
CODE="bin.mjs app.js workers lib"
ALL="$CODE scripts test README.md package.json"
hits=0
skip=''
touch "$LOG"

# rule <id> <fact> <ERE> <path>...   ($skip: optional ERE of output lines to ignore)
rule() {
  id=$1 fact=$2 re=$3
  shift 3
  out=$(grep -rnE --exclude-dir=node_modules --exclude-dir=fixtures \
    --exclude=tripwire.sh -- "$re" "$@" 2>/dev/null | grep -v 'tripwire-allow')
  [ -z "$skip" ] || out=$(printf '%s\n' "$out" | grep -vE -- "$skip")
  [ -n "$out" ] || return 0
  while IFS= read -r line; do
    hits=$((hits + 1))
    printf 'TRIPWIRE %s (%s) %s\n' "$id" "$fact" "$line" >&2
    key=$(printf '%s %s' "$id" "$line" | sed 's/^\([^ ]* [^:]*\):[0-9]*:/\1:/')
    grep -qF -- " $key" "$LOG" ||
      printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$key" >>"$LOG"
  done <<EOF
$out
EOF
}

BUILTINS='node:[a-z_/]+|fs|path|os|events|child_process|crypto|net|dgram|http|https|stream|util|timers|worker_threads|buffer|assert|url|zlib|readline|tty'

rule T1 F1 '(^|[^a-z-])pear (run|dev)([^a-z-]|$)' $ALL
rule T2 F1 '(global\.Pear|typeof Pear|(^|[^a-zA-Z.])Pear\.[a-z])' $ALL
rule T3 F20 'random-access-(memory|file|storage)' $ALL
rule T4 F12 '\.flush\(' lib/probe.js workers
skip='^lib/clock\.js:'
rule T5 S4 '(Date\.now\(|new Date\(|performance\.now\()' lib
skip=''
rule T6 F2 "(require\(|from )['\"]($BUILTINS)(/[a-z_]+)?['\"]" $CODE
rule T7 S13 '(jest|vitest|sinon|nock|proxyquire|mock-require)' package.json test
rule T8 AC-8 '(([0-9]{1,3}\.){3}[0-9]{1,3}|([0-9a-fA-F]{1,4}:){3,}[0-9a-fA-F]{1,4}|/home/|/Users/|/root/)' data
rule T9 F13 '\.topics([^a-zA-Z0-9_]|$)' lib workers
rule T10 F10 'dht\.ready\(' $CODE
rule T11 F7 'hello-pear-worker v[0-9]' workers
rule T12 F17 '(toJson\(|remoteAddress|localAddress|remoteHost|remotePort)' lib/record.js
rule T13 S13 '(--no-verify|git push|gh pr )' scripts package.json

if [ "$hits" -gt 0 ]; then
  echo "tripwire: $hits hit(s). File a ledger entry before fixing (SPEC S10)." >&2
  exit 1
fi
echo "tripwire: clean"
