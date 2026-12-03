// SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth)
// SPDX-License-Identifier: Apache-2.0
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

// check-record.js: assert that a JSONL file holds exactly one schema-valid
// record with the expected outcome (AC-3, AC-24); for `ok`, also the join
// delay (AC-5), the stop mark index (AC-7) and the local path class.
// Usage: bare test/check-record.js <file> <outcome> [error]
// Exits 0 and prints "check-record: ok", or exits 1 with the first problem.

const fs = require('bare-fs')
const { validate } = require('../lib/record.js')

const [file, outcome, error] = Bare.argv.slice(2)

/**
 * Print a problem and exit 1.
 * @param {string} message What is wrong.
 * @returns {never}
 */
function fail(message) {
  console.error('check-record: ' + message)
  Bare.exit(1)
  throw new Error(message)
}

const lines = fs.existsSync(file)
  ? fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .filter((line) => line.length > 0)
  : []
if (lines.length !== 1) fail(`expected 1 line, found ${lines.length}`)
const r = JSON.parse(lines[0])
const problems = validate(r)
if (problems.length > 0) fail('schema: ' + problems.join('; '))
if (r.outcome !== outcome) fail(`outcome ${r.outcome}, expected ${outcome}`)
if (error !== undefined && r.error !== error) fail(`error ${r.error}, expected ${error}`)
if (outcome === 'ok') {
  const m = r.marks_ns
  if (m.join - m.swarm > 5e6) fail(`AC-5 join - swarm = ${m.join - m.swarm} ns, over 5 ms`)
  if (r.conn_index !== 0) fail(`AC-7 conn_index ${r.conn_index}, expected 0`)
  if (r.path !== 'local') fail(`path ${r.path}, expected local`)
}
console.log('check-record: ok')
