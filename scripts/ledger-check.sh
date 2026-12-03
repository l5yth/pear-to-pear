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
# ledger-check.sh: reconcile MODEL-ERRORS.md with tripwire.log and git log
# (SPEC S10.5).
#
# Usage: scripts/ledger-check.sh [--gate Gn] [--summary]
#
# Exits 1 unless all of these hold:
#   1. every line N of tripwire.log is cited by an entry as tripwire.log:N;
#   2. every entry has a known class and non-empty claim, truth, caught_by;
#   3. every entry with "landed: yes" names a fix commit (in fix: or amend:);
#   4. every ID in a Model-Errors: trailer of git log exists in the ledger;
#   5. every entry committed at HEAD is unchanged apart from appended
#      "- amend:" lines, and tripwire.log at HEAD is a prefix of the file;
#   6. with --gate Gn: the gate log row for Gn has a time.
# --summary prints counts by class and caught_by, predicted against
# unpredicted, and total cost_min, after the checks.
#
# LEDGER_ROOT selects the directory to check (default: the repository root);
# the tests point it at fixture repositories.
set -u
root=${LEDGER_ROOT:-"$(dirname "$0")/.."}
cd "$root" || exit 2

LEDGER=MODEL-ERRORS.md
LOG=tripwire.log
gate=''
summary=0
while [ $# -gt 0 ]; do
  case $1 in
  --gate)
    [ $# -ge 2 ] || {
      echo "ledger-check: --gate needs a gate ID such as G2" >&2
      exit 2
    }
    gate=$2
    shift 2
    ;;
  --summary)
    summary=1
    shift
    ;;
  *)
    echo "ledger-check: unknown argument '$1'" >&2
    exit 2
    ;;
  esac
done

[ -f "$LEDGER" ] || {
  echo "ledger-check: $LEDGER not found" >&2
  exit 1
}

tmp=$(mktemp -d) || exit 2
trap 'rm -f "$tmp"/*; rmdir "$tmp"' EXIT
fails=0
fail() {
  echo "ledger-check: $*" >&2
  fails=$((fails + 1))
}

# Parse the ledger into tab-separated "id field value" rows. Code fences
# (the entry template) are skipped; any other heading ends an entry.
parse() {
  awk '
    /^```/ { fence = !fence; next }
    fence { next }
    /^#+ / {
      id = ""
      if ($0 ~ /^### E-[0-9][0-9][0-9]( |$)/) {
        id = substr($0, 5, 5)
        print id "\t_header\t"
      }
      next
    }
    id != "" && /^- [a-z_]+:/ {
      line = $0
      sub(/^- /, "", line)
      field = line
      sub(/:.*/, "", field)
      value = line
      sub(/^[a-z_]+: ?/, "", value)
      print id "\t" field "\t" value
    }
  ' "$1"
}

# Print each entry block of a ledger as "id<TAB>line", trailing blanks cut.
blocks() {
  awk '
    function flush() {
      while (n > 0 && buf[n] ~ /^[ \t]*$/) n--
      for (i = 1; i <= n; i++) print id "\t" buf[i]
      n = 0
    }
    /^```/ { fence = !fence }
    !fence && /^#+ / {
      flush()
      id = ""
      if ($0 ~ /^### E-[0-9][0-9][0-9]( |$)/) id = substr($0, 5, 5)
    }
    id != "" { buf[++n] = $0 }
    END { flush() }
  ' "$1"
}

parse "$LEDGER" >"$tmp/rows"

# Condition 2 and duplicate IDs.
awk -F '\t' '
  BEGIN {
    split("E-API E-FACT E-SPEC E-MEAS E-TEST E-SCOPE E-PROC", c, " ")
    for (i in c) known[c[i]] = 1
  }
  $2 == "_header" {
    if ($1 in ids) print $1 ": duplicate entry"
    ids[$1] = 1
    next
  }
  { value[$1, $2] = $3 }
  END {
    for (id in ids) {
      if (!(value[id, "class"] in known)) print id ": class missing or unknown"
      if (value[id, "claim"] == "") print id ": claim missing"
      if (value[id, "truth"] == "") print id ": truth missing"
      if (value[id, "caught_by"] == "") print id ": caught_by missing"
    }
  }
' "$tmp/rows" >"$tmp/fields"
while IFS= read -r msg; do fail "$msg"; done <"$tmp/fields"

# Condition 3: a landed error names its fix commit (seven or more hex digits;
# no interval expressions, which older mawk lacks).
awk -F '\t' '
  $2 == "landed" && $3 ~ /^yes/ { landed[$1] = 1 }
  ($2 == "fix" || $2 == "amend") && $3 ~ /[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]/ { fixed[$1] = 1 }
  END { for (id in landed) if (!(id in fixed)) print id ": landed: yes but no fix commit" }
' "$tmp/rows" >"$tmp/landed"
while IFS= read -r msg; do fail "$msg"; done <"$tmp/landed"

# Condition 1: every tripwire.log line is cited.
if [ -f "$LOG" ]; then
  total=$(wc -l <"$LOG" | tr -d ' ')
  n=1
  while [ "$n" -le "$total" ]; do
    grep -qE "tripwire\\.log:$n([^0-9]|\$)" "$LEDGER" ||
      fail "tripwire.log:$n is not cited by any entry"
    n=$((n + 1))
  done
fi

# Condition 4 and 5 need git; outside a repository both are skipped.
if git rev-parse --git-dir >/dev/null 2>&1; then
  cut -f 1 "$tmp/rows" | sort -u >"$tmp/ids"
  git log --format='%(trailers:key=Model-Errors,valueonly,separator=%x2C)' 2>/dev/null |
    tr ',' '\n' | tr -d ' ' | grep -E '^E-[0-9]{3}$' | sort -u >"$tmp/trailers"
  while IFS= read -r id; do
    grep -qx "$id" "$tmp/ids" || fail "trailer names $id, which is not in $LEDGER"
  done <"$tmp/trailers"

  if git cat-file -e "HEAD:$LEDGER" 2>/dev/null; then
    git show "HEAD:$LEDGER" >"$tmp/head-ledger"
    blocks "$tmp/head-ledger" >"$tmp/head-blocks"
    blocks "$LEDGER" >"$tmp/work-blocks"
    cut -f 1 "$tmp/head-blocks" | sort -u >"$tmp/head-ids"
    while IFS= read -r id; do
      awk -F '\t' -v id="$id" '$1 == id' "$tmp/head-blocks" >"$tmp/old"
      awk -F '\t' -v id="$id" '$1 == id' "$tmp/work-blocks" >"$tmp/new"
      old=$(wc -l <"$tmp/old" | tr -d ' ')
      head -n "$old" "$tmp/new" | cmp -s - "$tmp/old" ||
        fail "$id changed since HEAD; corrections go in appended '- amend:' lines"
      tail -n "+$((old + 1))" "$tmp/new" | cut -f 2- | grep -v '^- amend:' |
        grep -q . && fail "$id gained lines other than '- amend:' since HEAD"
    done <"$tmp/head-ids"
  fi

  if git cat-file -e "HEAD:$LOG" 2>/dev/null; then
    git show "HEAD:$LOG" >"$tmp/head-log"
    size=$(wc -c <"$tmp/head-log" | tr -d ' ')
    if [ -f "$LOG" ]; then
      head -c "$size" "$LOG" | cmp -s - "$tmp/head-log" ||
        fail "tripwire.log at HEAD is not a prefix of the working copy"
    else
      fail "tripwire.log exists at HEAD but not in the working copy"
    fi
  fi
fi

# Condition 6: the gate row has a time.
if [ -n "$gate" ]; then
  row=$(grep -E "^\\| $gate( |\\|)" "$LEDGER" | head -n 1)
  if [ -z "$row" ]; then
    fail "no gate log row for $gate"
  else
    time=$(printf '%s\n' "$row" | awk -F '|' '{ gsub(/^ +| +$/, "", $3); print $3 }')
    [ -n "$time" ] || fail "gate log row for $gate has no time"
  fi
fi

if [ "$summary" -eq 1 ]; then
  awk -F '\t' '
    $2 == "_header" { entries++ }
    $2 == "class" { cls[$3]++ }
    $2 == "caught_by" { by[$3]++ }
    $2 == "predicted" { if ($3 ~ /^P[0-9]+/) predicted++; else unpredicted++ }
    $2 == "cost_min" { cost += $3 + 0 }
    END {
      print "entries: " entries + 0
      for (k in cls) print "class " k ": " cls[k]
      for (k in by) print "caught_by " k ": " by[k]
      print "predicted: " predicted + 0 ", unpredicted: " unpredicted + 0
      print "cost_min total: " cost + 0
    }
  ' "$tmp/rows" | sort
fi

if [ "$fails" -gt 0 ]; then
  echo "ledger-check: $fails failure(s)" >&2
  exit 1
fi
echo "ledger-check: ok"
