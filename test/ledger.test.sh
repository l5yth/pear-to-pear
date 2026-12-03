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
# ledger.test.sh: AC-18 tests for scripts/ledger-check.sh and scripts/err.sh.
# Each case builds a throwaway git repository with a small ledger, changes
# it, and checks the exit code. Output is TAP; exit 1 on any failure.
#
# Fixtures live under $work/fx and scratch files under $work/tmp, so no
# scratch path can be a fixture directory (E-005). Every mutation case first
# checks that its mutation is in place, so it cannot pass on an unchanged or
# empty ledger.
set -u
here=$(cd "$(dirname "$0")/.." && pwd)
check="$here/scripts/ledger-check.sh"
err="$here/scripts/err.sh"
work=$(mktemp -d) || exit 2
trap 'rm -rf "$work"' EXIT
mkdir "$work/fx" "$work/tmp"
n=0
failed=0
need_file=''
need=''

# expect <file> <fixed string>: the next case fails unless the file holds it.
expect() {
  need_file=$1 need=$2
}

# ok <title> <expected exit> <command...>: run the command, compare its exit.
ok() {
  title=$1 want=$2
  shift 2
  n=$((n + 1))
  if [ -n "$need_file" ] && ! grep -qF -- "$need" "$need_file"; then
    failed=$((failed + 1))
    echo "not ok $n - $title (precondition missing: '$need' in $need_file)"
    need_file=''
    return
  fi
  need_file=''
  "$@" >"$work/tmp/out" 2>&1
  got=$?
  if [ "$got" -eq "$want" ]; then
    echo "ok $n - $title"
  else
    failed=$((failed + 1))
    echo "not ok $n - $title (exit $got, want $want)"
    sed 's/^/# /' "$work/tmp/out"
  fi
}

# entry <id> <class> <landed> <fix>: one complete ledger entry.
entry() {
  printf '%s\n' "### $1 Sample" '- when: 2026-12-03T08:20:00Z (T+2)' '- phase: WP0' \
    '- agent: builder, test' "- class: $2" '- predicted: P5' '- claim: "a sample claim"' \
    '- truth: a sample truth' '- evidence: tripwire.log:1' '- caught_by: tripwire T5' \
    "- landed: $3" '- cost_min: 3' "- fix: $4" '- prevention: none'
}

# ledger: the base ledger with gate rows G0 (timed) and G1 (empty) and E-001.
ledger() {
  printf '%s\n' '# Model error ledger' '' '**T0:** `2026-12-03T08:17:50Z`' '' '## Gate log' '' \
    '| Gate | Time (UTC) | T+ | Decision | `ledger-check.sh` |' '|---|---|---|---|---|' \
    '| G0 Kickoff | 2026-12-03T08:36:47Z | 0:18 | pass | ok |' '| G1 Ground truth | | | | |' \
    '' '## Entries' ''
  entry E-001 E-API no n/a
  printf '%s\n' '' '## Entry template' '' '```' '### E-NNN <short title>' '- class: <class>' '```'
}

# commit <dir> <trailer>: commit everything with a Model-Errors trailer.
commit() {
  git -C "$1" add -A
  git -C "$1" -c user.name=t -c user.email=t@example.invalid -c commit.gpgsign=false \
    -c core.hooksPath=/dev/null commit -q --allow-empty -m 'fixture' -m "Model-Errors: $2"
}

# fixture <name>: a committed repository with the base ledger and tripwire.log.
fixture() {
  d="$work/fx/$1"
  mkdir "$d"
  ledger >"$d/MODEL-ERRORS.md"
  printf '%s\n' '2026-12-03T08:20:00Z T5 lib/a.js:sample' >"$d/tripwire.log"
  git -C "$d" init -q
  commit "$d" E-001
  echo "$d"
}

# check_in <dir> [args...]: run ledger-check.sh against a fixture repository.
check_in() {
  d=$1
  shift
  LEDGER_ROOT=$d sh "$check" "$@"
}

echo 'TAP version 13'

d=$(fixture clean)
ok 'AC-18 a reconciled ledger passes' 0 check_in "$d"
ok 'AC-18 --gate passes for a gate row with a time' 0 check_in "$d" --gate G0
ok 'AC-18 --gate fails for a gate row without a time' 1 check_in "$d" --gate G1

d=$(fixture uncited)
printf '%s\n' '2026-12-03T08:30:00Z T5 lib/b.js:sample' >>"$d/tripwire.log"
expect "$d/tripwire.log" 'lib/b.js:sample'
ok 'AC-18 an uncited tripwire.log line fails' 1 check_in "$d"

d=$(fixture rewritten)
printf '%s\n' '2026-12-03T08:20:00Z T5 lib/c.js:other' >"$d/tripwire.log"
expect "$d/tripwire.log" 'lib/c.js:other'
ok 'AC-18 a rewritten tripwire.log fails' 1 check_in "$d"

d=$(fixture edited)
sed 's/a sample claim/an edited claim/' "$d/MODEL-ERRORS.md" >"$work/tmp/edited"
cat "$work/tmp/edited" >"$d/MODEL-ERRORS.md"
expect "$d/MODEL-ERRORS.md" '- claim: "an edited claim"'
ok 'AC-18 an edited committed entry fails' 1 check_in "$d"

d=$(fixture appended)
awk '{ print } $0 == "- prevention: none" && !done { print "- amend: 2026-12-03T09:00:00Z fix 0123abc"; done = 1 }' \
  "$d/MODEL-ERRORS.md" >"$work/tmp/amended"
cat "$work/tmp/amended" >"$d/MODEL-ERRORS.md"
{
  echo
  entry E-002 E-TEST no n/a
} >>"$d/MODEL-ERRORS.md"
expect "$d/MODEL-ERRORS.md" '- amend: 2026-12-03T09:00:00Z fix 0123abc'
ok 'AC-18 an appended amend line and a new entry pass' 0 check_in "$d"

d=$(fixture notruth)
{
  echo
  entry E-002 E-MEAS no n/a | grep -v '^- truth:'
} >>"$d/MODEL-ERRORS.md"
expect "$d/MODEL-ERRORS.md" '### E-002 Sample'
ok 'AC-18 an entry without truth fails' 1 check_in "$d"

d=$(fixture badclass)
{
  echo
  entry E-002 E-WHAT no n/a
} >>"$d/MODEL-ERRORS.md"
expect "$d/MODEL-ERRORS.md" '- class: E-WHAT'
ok 'AC-18 an entry with an unknown class fails' 1 check_in "$d"

d=$(fixture landed)
{
  echo
  entry E-002 E-API 'yes, 0123abc' pending
} >>"$d/MODEL-ERRORS.md"
expect "$d/MODEL-ERRORS.md" '- landed: yes, 0123abc'
ok 'AC-18 landed yes without a fix commit fails' 1 check_in "$d"
printf '%s\n' '- amend: 2026-12-03T09:10:00Z fix commit 4567def' >>"$d/MODEL-ERRORS.md"
expect "$d/MODEL-ERRORS.md" 'fix commit 4567def'
ok 'AC-18 landed yes with a fix commit in an amend line passes' 0 check_in "$d"

d=$(fixture trailer)
commit "$d" E-999
git -C "$d" log -1 --format=%B >"$work/tmp/trailer"
expect "$work/tmp/trailer" 'Model-Errors: E-999'
ok 'AC-18 a trailer naming an unknown ID fails' 1 check_in "$d"

d=$(fixture stub)
id=$(LEDGER_ROOT=$d sh "$err" 'a claim, with "quotes"' 'the truth')
n=$((n + 1))
if [ "$id" = E-002 ] && grep -q '^### E-002 stub: a claim, with "quotes"$' "$d/MODEL-ERRORS.md" &&
  awk '/^### E-002/ { s = NR } /^## Entry template/ { t = NR } END { exit !(s && t && s < t) }' "$d/MODEL-ERRORS.md"; then
  echo "ok $n - AC-18 err.sh inserts the next ID before the template and prints it"
else
  failed=$((failed + 1))
  echo "not ok $n - AC-18 err.sh inserts the next ID before the template and prints it (got '$id')"
fi
expect "$d/MODEL-ERRORS.md" '- truth: the truth'
ok 'AC-18 an err.sh stub fails until its fields are filled' 1 check_in "$d"

d=$(fixture summary)
LEDGER_ROOT=$d sh "$check" --summary >"$work/tmp/summary" 2>&1
n=$((n + 1))
if grep -q '^entries: 1$' "$work/tmp/summary" && grep -q '^class E-API: 1$' "$work/tmp/summary" &&
  grep -q '^predicted: 1, unpredicted: 0$' "$work/tmp/summary" &&
  grep -q '^cost_min total: 3$' "$work/tmp/summary"; then
  echo "ok $n - AC-18 --summary prints counts by class, predicted and cost"
else
  failed=$((failed + 1))
  echo "not ok $n - AC-18 --summary prints counts by class, predicted and cost"
  sed 's/^/# /' "$work/tmp/summary"
fi

echo "1..$n"
[ "$failed" -eq 0 ]
