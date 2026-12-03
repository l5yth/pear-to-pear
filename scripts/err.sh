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
# err.sh: append a ledger stub for a model error seen in conversation
# (SPEC S10.4, channel 4).
#
# Usage: scripts/err.sh "<claim>" "<truth>"
#
# Inserts an entry with the next E-NNN ID, the UTC time and T+ minutes, the
# claim and the truth before "## Entry template" (or at the end), and prints
# the ID. The other fields stay empty, so ledger-check.sh fails until they are
# filled. LEDGER_ROOT selects the directory (default: the repository root).
set -u
[ $# -eq 2 ] || {
  echo 'usage: scripts/err.sh "<claim>" "<truth>"' >&2
  exit 2
}
root=${LEDGER_ROOT:-"$(dirname "$0")/.."}
cd "$root" || exit 2
LEDGER=MODEL-ERRORS.md
[ -f "$LEDGER" ] || {
  echo "err.sh: $LEDGER not found" >&2
  exit 1
}

# Newlines would break the one-line field format.
claim=$(printf '%s' "$1" | tr '\n' ' ')
truth=$(printf '%s' "$2" | tr '\n' ' ')

# Next ID: highest existing E-NNN plus one, outside the template fence.
# Leading zeros are stripped: $((008)) is an invalid octal number.
last=$(awk '/^```/ { f = !f; next } !f && /^### E-[0-9][0-9][0-9]/ { print substr($0, 7, 3) }' "$LEDGER" |
  sort -n | tail -n 1 | sed 's/^0*//')
next=$(printf 'E-%03d' $((${last:-0} + 1)))

# T+ minutes from the T0 line; GNU date first, BSD date second.
now=$(date -u +%Y-%m-%dT%H:%M:%SZ)
t0=$(sed -n 's/^\*\*T0:\*\* `\([0-9T:Z-]*\)`.*/\1/p' "$LEDGER" | head -n 1)
t0s=$(date -u -d "$t0" +%s 2>/dev/null || date -u -j -f %Y-%m-%dT%H:%M:%SZ "$t0" +%s 2>/dev/null)
if [ -n "$t0s" ]; then
  tplus=$((($(date -u +%s) - t0s) / 60))
else
  tplus='?'
fi

title=$(printf '%s' "$claim" | cut -c 1-60)
tmp=$(mktemp -d) || exit 2
trap 'rm -f "$tmp"/*; rmdir "$tmp"' EXIT
# printf '%s\n' keeps formats free of a leading "-", which some shells
# would read as an option.
{
  printf '### %s stub: %s\n' "$next" "$title"
  printf '%s\n' "- when: $now (T+$tplus)" '- phase:' '- agent:' '- class:' '- predicted:'
  printf '%s\n' "- claim: $claim" "- truth: $truth"
  printf '%s\n' '- evidence:' '- caught_by:' '- landed:' '- cost_min:' '- fix:' '- prevention:'
} >"$tmp/stub"

# Insert before the template heading; append when there is none.
awk -v stub="$tmp/stub" '
  $0 == "## Entry template" && !done {
    while ((getline line < stub) > 0) print line
    print ""
    done = 1
  }
  { print }
  END {
    if (!done) {
      print ""
      while ((getline line < stub) > 0) print line
    }
  }
' "$LEDGER" >"$tmp/ledger" && cat "$tmp/ledger" >"$LEDGER"
echo "$next"
