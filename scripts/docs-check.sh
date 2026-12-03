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
# docs-check.sh: API documentation gate over lib/*.js and scripts/*.mjs
# (SPEC D18, AC-28). Exit 1 when `jsdoc -X` finds an undocumented function,
# class or top-level constant, or when `tsc --noEmit --checkJs --strict` fails.
#
# Usage: scripts/docs-check.sh
#
# jsdoc 4.0.5 -X lists a doclet for every symbol it parses: also each object
# key, destructured parameter, local variable and export alias, all marked
# undocumented. It also marks the class and constructor doclets it has merged
# into one as undocumented and keeps their comments (lib/jsdoc/src/visitor.js:
# 321-337). A doclet therefore counts when it is marked undocumented, has no
# JSDoc comment, and is a function, a class, or a constant declared outside
# any function (no "~" in its name below the module).
#
# jsdoc's default includePattern skips .mjs files and still exits 0, so the
# configuration below includes them.
set -u
cd "$(dirname "$0")/.." || exit 2
root=$(pwd -P)
bin=node_modules/.bin

set --
for f in lib/*.js scripts/*.mjs; do
  if [ -f "$f" ]; then set -- "$@" "$f"; fi
done
if [ "$#" -eq 0 ]; then
  echo "docs-check: no files under lib/ or scripts/*.mjs" >&2
  exit 1
fi

tmp=$(mktemp -d) || exit 2
trap 'rm -rf "$tmp"' EXIT INT TERM
printf '{ "source": { "includePattern": ".+\\\\.m?js$" } }\n' >"$tmp/jsdoc.json"

if ! "$bin/jsdoc" -X --pedantic -c "$tmp/jsdoc.json" "$@" >"$tmp/doclets.json"; then
  echo "docs-check: jsdoc failed" >&2
  exit 1
fi

# The -X dump is indented by 4 spaces per level: doclets open with "    {",
# their fields sit at 8 spaces and their meta fields at 12.
awk -v root="$root/" '
  /^    \{$/ { und = 0; com = ""; kind = ""; name = ""; dir = ""; file = ""; line = ""; next }
  /^        "undocumented": true/ { und = 1; next }
  /^        "comment": / { com = $0; sub(/^ *"comment": /, "", com); next }
  /^        "kind": / { kind = $0; sub(/^ *"kind": "/, "", kind); sub(/",?$/, "", kind); next }
  /^        "longname": / { name = $0; sub(/^ *"longname": "/, "", name); sub(/",?$/, "", name); next }
  /^            "path": / { dir = $0; sub(/^ *"path": "/, "", dir); sub(/",?$/, "", dir); next }
  /^            "filename": / { file = $0; sub(/^ *"filename": "/, "", file); sub(/",?$/, "", file); next }
  /^            "lineno": / { line = $0; sub(/^ *"lineno": /, "", line); sub(/,$/, "", line); next }
  /^    \},?$/ {
    if (!und || com ~ /^"\/\*\*/) next
    inner = name
    sub(/^module:[^~.#]*[~.#]?/, "", inner)
    if (kind == "function" || kind == "class" || (kind == "constant" && inner !~ /~/)) {
      path = dir "/" file
      if (index(path, root) == 1) path = substr(path, length(root) + 1)
      print "docs-check: undocumented " kind " " name " at " path ":" line
      n++
    }
  }
  END {
    print "docs-check: undocumented: " n + 0
    exit n > 0
  }
' "$tmp/doclets.json" || exit 1

# One declaration shim types the untyped dependencies (D18). --skipLibCheck
# keeps the gate on our files: some bare-* declarations import packages that
# are not installed (bare-events/index.d.ts imports bare-abort-controller).
if ! "$bin/tsc" --noEmit --checkJs --strict --skipLibCheck --module nodenext \
  --target es2022 types/shims.d.ts "$@"; then
  echo "docs-check: tsc failed" >&2
  exit 1
fi
echo "docs-check: clean"
