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
# meta.sh: write <data>/<scenario>.meta.json for one scenario (SPEC S6, AC-22).
#
# Usage: scripts/meta.sh <scenario> <n_planned> <probe_uplink> <seeder_site>
#                        <seeder_nat> [notes] [rerun_reason]
#
# Free-text fields describe, never identify: "residential fibre, DE", not a
# host name or an address (AC-8). Refuses an existing meta file. TTFP_DATA
# overrides the data directory, as in scripts/bench.sh.
set -u
if [ $# -lt 5 ] || [ $# -gt 7 ]; then
  echo 'usage: scripts/meta.sh <scenario> <n_planned> <probe_uplink> <seeder_site> <seeder_nat> [notes] [rerun_reason]' >&2
  exit 2
fi
root=$(cd "$(dirname "$0")/.." && pwd)
data=${TTFP_DATA:-"$root/data"}
meta="$data/$1.meta.json"
if [ -e "$meta" ]; then
  echo "meta: $meta exists" >&2
  exit 2
fi
# AC-8: no address or home path in data/. The same pattern as tripwire T8,
# checked before anything is written; host names are on the human.
for value in "$3" "$4" "$5" "${6:-}" "${7:-}"; do
  # The second line also catches compressed IPv6 such as 2001:db8::1 (E-032).
  if printf '%s\n' "$value" | grep -qE '([0-9]{1,3}\.){3}[0-9]{1,3}|([0-9a-fA-F]{1,4}:){3,}[0-9a-fA-F]{1,4}|/home/|/Users/|/root/' ||
    printf '%s\n' "$value" | grep -qE '[0-9a-fA-F]{1,4}::|::[0-9a-fA-F]{1,4}'; then
    echo 'meta: free text holds an address or a home path; describe instead, e.g. "residential fibre, DE" (AC-8)' >&2
    exit 2
  fi
done
# The measured commit: HEAD, or TTFP_COMMIT when the records of a running or
# finished bench carry an earlier one (bench.sh compares it with HEAD at start).
commit=${TTFP_COMMIT:-$(git -C "$root" rev-parse --short HEAD)}
case $commit in
'' | *[!0-9a-f]*)
  echo "meta: commit '$commit' is not a hex hash" >&2
  exit 2
  ;;
esac
mkdir -p "$data" || exit 2
# JSON is built by Node from the arguments, so quotes and backslashes in the
# free text are escaped correctly.
node -e '
  const [scenario, n, uplink, site, nat, notes, rerun, commit] = process.argv.slice(1)
  const meta = {
    scenario,
    date: new Date().toISOString().slice(0, 10),
    commit,
    n_planned: Number(n),
    probe_uplink: uplink,
    seeder_site: site,
    seeder_nat: nat,
    notes: notes || "",
    rerun_reason: rerun || null
  }
  process.stdout.write(JSON.stringify(meta, null, 2) + "\n")
' "$1" "$2" "$3" "$4" "$5" "${6:-}" "${7:-}" "$commit" >"$meta" || exit 1
echo "meta: wrote $meta"
