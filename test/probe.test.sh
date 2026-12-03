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
# probe.test.sh: process tests of the seed and probe roles over a local
# testnet, no mocks (AC-3, AC-4, AC-12, AC-27; AC-5 and AC-7 on the ok
# record). Each probe is a new process with a new empty storage directory.
# Output is TAP; exit 1 on any failure.
set -u
here=$(cd "$(dirname "$0")/.." && pwd)
# The platform binary, not node_modules/.bin/bare: that launcher swallows
# SIGTERM and SIGINT without forwarding them, so cleanup could never stop the
# background processes (E-014, API gap G-5).
bare=$(node -p "require('$here/node_modules/bare-runtime')()") || {
  echo 'Bail out! no Bare binary for this platform'
  exit 1
}
bin="$here/bin.mjs"
work=$(mktemp -d) || exit 2
pids=''
n=0
failed=0

cleanup() {
  for p in $pids; do kill "$p" 2>/dev/null; done
  wait 2>/dev/null
  rm -rf "$work"
}
trap cleanup EXIT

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

# result <title> <0|1> [detail file]: one TAP line.
result() {
  n=$((n + 1))
  if [ "$2" -eq 0 ]; then
    echo "ok $n - $1"
  else
    failed=$((failed + 1))
    echo "not ok $n - $1"
    [ -n "${3:-}" ] && sed 's/^/# /' "$3"
  fi
}

# probe <name> <scenario> <target> <env> [flags...]: one probe process with a
# new empty storage directory. <env> is "-" or space-separated VAR=value
# assignments, passed through env(1): assignments in front of a shell function
# are not reliably exported in POSIX sh. Output lands in $work/<name>.*
probe() {
  p_name=$1 p_scenario=$2 p_target=$3 p_env=$4
  shift 4
  [ "$p_env" = - ] && p_env=''
  p_storage=$(mktemp -d "$work/storage.XXXXXX")
  p_spawn=$(date +%s%3N 2>/dev/null)
  case $p_spawn in *[!0-9]* | '') p_spawn='' ;; esac
  # shellcheck disable=SC2086 # $p_env splits into assignments on purpose
  env $p_env TTFP_SPAWN_MS="$p_spawn" TTFP_COMMIT=0000000 "$bare" "$bin" --role probe \
    --target "$p_target" --bootstrap "$bs" --scenario "$p_scenario" --storage "$p_storage" \
    --no-updates "$@" >"$work/$p_name.stdout" 2>"$work/$p_name.stderr"
  echo $? >"$work/$p_name.code"
}

# check <title> <file> <outcome> [error]: schema and outcome of the one record.
check() {
  title=$1
  shift
  "$bare" "$here/test/check-record.js" "$@" >"$work/check.out" 2>&1
  result "$title" $? "$work/check.out"
}

# exits <title> <name> <code>: the probe's exit code.
exits() {
  e_got=$(cat "$work/$2.code")
  e_ok=1
  [ "$e_got" = "$3" ] && e_ok=0
  result "$1 (exit $e_got)" "$e_ok" "$work/$2.stderr"
}

echo 'TAP version 13'

"$bare" "$here/scripts/testnet.mjs" >"$work/testnet.out" 2>&1 &
pids="$pids $!"
wait_for "$work/testnet.out" '^BOOTSTRAP ' 30 || {
  echo 'Bail out! the testnet did not start'
  exit 1
}
bs=$(sed -n 's/^BOOTSTRAP //p' "$work/testnet.out")

mkdir "$work/seed"
"$bare" "$bin" --role seed --bootstrap "$bs" --storage "$work/seed" --no-updates >"$work/seed.out" 2>&1 &
pids="$pids $!"
wait_for "$work/seed.out" '^READY [0-9a-f]{64} ' 60 || {
  echo 'Bail out! the seeder did not report READY'
  sed 's/^/# /' "$work/seed.out"
  exit 1
}
target=$(sed -n 's/^READY \([0-9a-f]*\) .*/\1/p' "$work/seed.out")
grep -qE '^READY [0-9a-f]{64} firewalled=(true|false) randomized=(true|false)$' "$work/seed.out"
result 'AC-2 the seeder prints READY with its key and NAT class only' $? "$work/seed.out"

unseeded=0000000000000000000000000000000000000000000000000000000000000001

probe ok test-ok "$target" - --out "$work/ok.jsonl"
exits 'AC-27 an ok trial exits 0' ok 0
check 'AC-3 an ok trial appends one schema-valid ok record' "$work/ok.jsonl" ok
result 'AC-12 every SPEC S5 flag is accepted' "$(cat "$work/ok.code")" "$work/ok.stderr"
empty=1
[ -s "$work/ok.stdout" ] || empty=0
result 'AC-27 with --out, stdout stays empty' "$empty" "$work/ok.stdout"

probe stdout test-ok "$target" -
exits 'AC-27 an ok trial without --out exits 0' stdout 0
check 'AC-27 without --out, stdout holds exactly the one record' "$work/stdout.stdout" ok

probe timeout test-timeout "$unseeded" TTFP_T_CONN_MS=2000 --out "$work/timeout.jsonl"
exits 'AC-27 a timeout exits 2' timeout 2
check 'AC-3 timeout_conn appends one record' "$work/timeout.jsonl" timeout_conn

probe invalid test-invalid zz - --out "$work/invalid.jsonl"
exits 'AC-27 an error exits 1' invalid 1
check 'AC-3 an invalid target appends one error record' "$work/invalid.jsonl" error INVALID_TARGET

probe watchdog test-watchdog "$unseeded" 'TTFP_WATCHDOG_MS=1500 TTFP_T_CONN_MS=20000' --out "$work/watchdog.jsonl"
exits 'AC-27 a watchdog error exits 1' watchdog 1
check 'AC-3 the watchdog appends one error record' "$work/watchdog.jsonl" error WATCHDOG

probe tuned A-testnet "$unseeded" TTFP_T_CONN_MS=1000 --out "$work/tuned.jsonl"
exits 'AC-3 tuned timeouts outside test-* scenarios are refused' tuned 1
check 'AC-3 the refusal appends one error record' "$work/tuned.jsonl" error TEST_TUNING

probe tsync test-tsync "$target" TTFP_T_SYNC_MS=1 --out "$work/tsync.jsonl"
exits 'AC-27 a timeout_sync exits 2' tsync 2
check 'AC-3 timeout_sync appends one record' "$work/tsync.jsonl" timeout_sync

# A trailing comma leaves an empty bootstrap entry (E-015).
s=$(mktemp -d "$work/storage.XXXXXX")
TTFP_COMMIT=0000000 "$bare" "$bin" --role probe --target "$target" --bootstrap "$bs," \
  --scenario test-badbs --storage "$s" --no-updates --out "$work/badbs.jsonl" \
  >"$work/badbs.stdout" 2>"$work/badbs.stderr"
echo $? >"$work/badbs.code"
exits 'AC-27 a malformed --bootstrap exits 1' badbs 1
check 'AC-3 a malformed --bootstrap appends one error record' "$work/badbs.jsonl" error BAD_BOOTSTRAP

# An --out in a missing directory cannot be written: exit 1 at once, never
# hang (E-018). Bounded at 30 s so a regression cannot stall the suite.
s=$(mktemp -d "$work/storage.XXXXXX")
TTFP_COMMIT=0000000 "$bare" "$bin" --role probe --target "$target" --bootstrap "$bs" \
  --scenario test-noout --storage "$s" --no-updates --out "$work/missing/x.jsonl" \
  >"$work/noout.stdout" 2>"$work/noout.stderr" &
np=$!
i=0
while kill -0 "$np" 2>/dev/null && [ "$i" -lt 300 ]; do
  sleep 0.1
  i=$((i + 1))
done
hung=0
if kill -0 "$np" 2>/dev/null; then
  hung=1
  kill -KILL "$np"
fi
wait "$np"
nocode=$?
noout=1
[ "$hung" -eq 0 ] && [ "$nocode" -eq 1 ] && grep -q 'the record could not be written' "$work/noout.stderr" && noout=0
result "AC-27 an unwritable --out exits 1 at once with a stderr line (exit $nocode)" "$noout" "$work/noout.stderr"

used=$(mktemp -d "$work/used.XXXXXX")
touch "$used/leftover"
"$bare" "$bin" --role probe --target "$target" --bootstrap "$bs" --storage "$used" \
  --no-updates --out "$work/used.jsonl" >"$work/used.stdout" 2>"$work/used.stderr"
code=$?
cold=1
[ "$code" -eq 3 ] && [ ! -s "$work/used.stdout" ] && [ ! -e "$work/used.jsonl" ] &&
  [ "$(wc -l <"$work/used.stderr" | tr -d ' ')" -eq 1 ] && cold=0
result "AC-4 a used storage directory exits 3 with one stderr line and no record (exit $code)" "$cold" "$work/used.stderr"
three=1
[ "$code" -eq 3 ] && three=0
result "AC-27 a used storage directory exits 3 (exit $code)" "$three" "$work/used.stderr"

echo "1..$n"
[ "$failed" -eq 0 ]
