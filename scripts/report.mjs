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

/**
 * Report generator (SPEC S5 "Report", AC-10, AC-14). Reads `README.md`,
 * `data/*.jsonl`, `data/*.meta.json` and `MODEL-ERRORS.md`, rewrites the
 * generated README blocks and writes `docs/stages.svg`. The rendering is in
 * lib/report.js; this file does the I/O.
 * Run: `bare scripts/report.mjs [--check] [--table <file.jsonl>]`
 * - no flag: write the files that changed.
 * - `--check`: write nothing; name each file that would change and exit 1 (AC-10).
 * - `--table <file>`: print the plain-text floor table of one JSONL file (AC-14).
 * Exit codes: 0 done or up to date, 1 stale under `--check`, 2 an input error.
 * @module scripts/report
 */

import { command, flag, summary } from 'paparam'
import fs from 'bare-fs'
import path from 'bare-path'
import process from 'bare-process'
import report from '../lib/report.js'

/** Repository root: the parent of this script's directory. */
const ROOT = decodeURIComponent(new URL('..', import.meta.url).pathname)

/** Command line; every flag is declared to paparam (SPEC S13). */
const cmd = command(
  'report',
  summary('Generate the README blocks and docs/stages.svg from data/ and MODEL-ERRORS.md'),
  flag('--check', 'write nothing; name each file that would change and exit 1'),
  flag('--table <file>', 'print the plain-text floor table of one JSONL file')
)

/**
 * Read a file that may be missing.
 * @param {string} file - Path.
 * @returns {string|null} Its contents, or null when it does not exist.
 */
function readOrNull(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null
}

/**
 * Read the data files the report uses.
 * @param {string} dir - The data directory.
 * @returns {Record<string, string>} Contents of `*.jsonl` and `*.meta.json` by
 *   file name; empty when the directory does not exist.
 */
function readData(dir) {
  /** @type {Record<string, string>} */
  const data = {}
  if (!fs.existsSync(dir)) return data
  for (const name of fs.readdirSync(dir).sort()) {
    if (name.endsWith('.jsonl') || name.endsWith('.meta.json')) {
      data[name] = fs.readFileSync(path.join(dir, name), 'utf8')
    }
  }
  return data
}

/**
 * Render the report, then write the files that changed or, with `check`,
 * only name them.
 * @param {boolean} check - True for `--check`.
 * @returns {number} Exit code: 0, or 1 when `check` finds a stale file.
 */
function generate(check) {
  const readme = fs.readFileSync(path.join(ROOT, report.README), 'utf8')
  const next = report.render({
    readme,
    data: readData(path.join(ROOT, 'data')),
    ledger: fs.readFileSync(path.join(ROOT, 'MODEL-ERRORS.md'), 'utf8')
  })
  const current = {
    [report.README]: readme,
    [report.CHART]: readOrNull(path.join(ROOT, report.CHART))
  }
  const changed = report.stale(current, next)
  for (const name of changed) {
    if (check) {
      console.error('report: ' + name + ' is stale; run npm run report')
    } else {
      fs.writeFileSync(path.join(ROOT, name), next[name])
      console.log('report: wrote ' + name)
    }
  }
  if (changed.length === 0) console.log('report: up to date')
  return check && changed.length > 0 ? 1 : 0
}

/**
 * Run the command line.
 * @param {string[]} argv - Arguments after the script path.
 * @returns {number} Exit code: 0, 1 when `--check` finds a stale file, 2 on
 *   an unknown flag or an invalid or unreadable input.
 */
function main(argv) {
  try {
    const parsed = cmd.parse(argv)
    // paparam returns null after it printed the help text.
    if (parsed === null) return 0
    const table = parsed.flags.table
    if (typeof table === 'string') {
      process.stdout.write(report.floorTable(fs.readFileSync(table, 'utf8'), table))
      return 0
    }
    return generate(parsed.flags.check === true)
  } catch (err) {
    console.error('report: ' + (err instanceof Error ? err.message : String(err)))
    return 2
  }
}

process.exitCode = main(Bare.argv.slice(2))
