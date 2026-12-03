// SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth)
// SPDX-FileCopyrightText: Holepunch Inc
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

import { command, flag, summary } from 'paparam'
import { persistent } from 'bare-storage'
import process from 'bare-process'
import os from 'bare-os'
import fs from 'bare-fs'
import { isWindows } from 'which-runtime'
import path from 'bare-path'
import pkg from './package.json'
import App from './app.js'
import clock from './lib/clock.js'
import constants from './lib/config.js'
import record from './lib/record.js'

// First statements of the module body: the `entry` mark, mono origin and wall
// time (SPEC S4). The imports above run first and count as boot time.
const entryNs = clock.mono()
const entryWallMs = clock.wall()

const appName = pkg.productName || pkg.name
const isDev = path.basename(Bare.argv[0]) === (isWindows ? 'bare.exe' : 'bare')

const cmd = command(
  appName,
  summary(pkg.description),
  flag('--storage <dir>', 'custom storage directory'),
  flag('--no-updates', 'disable OTA updates for this run'),
  flag('--role <name>', 'seed or probe; absent runs the template app'),
  flag('--target <hex>', 'public key of the measured core (probe)'),
  flag(
    '--bootstrap <list>',
    'DHT bootstrap nodes, host:port comma separated; absent uses the public DHT'
  ),
  flag('--scenario <id>', 'scenario ID copied into the record (probe)'),
  flag('--out <file>', 'JSONL file the probe appends its record to; absent writes to stdout')
)

cmd.parse(Bare.argv.slice(isDev ? 2 : 1))
if (cmd.flags.help) Bare.exit()

const updates = cmd.flags.updates
const storage = cmd.flags.storage || (isDev ? null : path.join(persistent(), appName))
const dir = storage || path.join(os.tmpdir(), 'pear', appName)

const role = cmd.flags.role || null
if (role !== null && role !== 'seed' && role !== 'probe') {
  console.error(`--role must be seed or probe, not ${role}`)
  Bare.exit(1)
}
const probing = role === 'probe'
const bootstrap = cmd.flags.bootstrap ? cmd.flags.bootstrap.split(',') : null
// dht-rpc throws on a node without host:port inside the Hyperswarm
// constructor, in the worker; checked here, before App exists (E-015).
const badBootstrap =
  bootstrap !== null &&
  !bootstrap.every((entry) => {
    const match = /^([^\s:]+):(\d{1,5})$/.exec(entry)
    return match !== null && Number(match[2]) >= 1 && Number(match[2]) <= 65535
  })

// Cold means cold (SPEC S4, AC-4): a probe refuses used storage before App exists.
if (probing && fs.existsSync(dir) && fs.readdirSync(dir).length > 0) {
  console.error('probe: the storage directory is not empty; a cold trial needs a new empty one')
  Bare.exit(3)
}

// In probe role stdout carries the record alone; everything else goes to stderr.
const log = (...args) => (probing ? console.error(...args) : console.log(...args))

log(`${appName} v${pkg.version}`)
log(`Updates: ${updates === false ? 'disabled' : 'enabled'}`)

const env = process.env
const scenario = cmd.flags.scenario || null
// Test-only timeouts (AC-3), honoured only for scenarios named test-*, so a
// measured scenario never runs with tuned timeouts (SPEC S2, S13).
const tuning = {
  t_conn_ms: number(env.TTFP_T_CONN_MS),
  t_sync_ms: number(env.TTFP_T_SYNC_MS),
  watchdog_ms: number(env.TTFP_WATCHDOG_MS)
}
const tuned = Object.values(tuning).some((value) => value !== null)
const testScenario = typeof scenario === 'string' && scenario.startsWith('test-')

let app = null
let written = false
let watchdog = null

/**
 * Parse a number from an environment variable.
 * @param {string | undefined} value The variable's value.
 * @returns {number | null} The number, or null when unset or not a number.
 */
function number(value) {
  if (value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/**
 * Map an error to an upper-case record code.
 * @param {any} err Anything thrown or rejected.
 * @returns {string} The error's own code when it has the right shape, else UNCAUGHT.
 */
function codeOf(err) {
  const code = err && err.code
  return typeof code === 'string' && /^[A-Z][A-Z0-9_]*$/.test(code) ? code : 'UNCAUGHT'
}

/**
 * Count the records already in a JSONL file.
 * @param {string} file The `--out` file.
 * @returns {number} Non-empty lines, 0 when the file does not exist.
 */
function countLines(file) {
  if (!fs.existsSync(file)) return 0
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.length > 0).length
}

/**
 * Facts for a record the parent writes itself, when the worker sent none.
 * @param {string} code Upper-case error code.
 * @returns {object} Input for record.build with outcome error.
 */
function parentFacts(code) {
  return {
    outcome: 'error',
    error: code,
    marks_ns: Object.fromEntries(
      constants.MARKS.map((name) => [name, name === 'entry' ? 0 : null])
    ),
    conn_index: null,
    path: null,
    nat: { firewalled: null, randomized: null },
    updates: updates !== false,
    payload: { blocks: constants.BLOCKS, bytes: constants.BLOCKS * constants.BLOCK_BYTES },
    versions: {
      app: pkg.version,
      bare: Bare.version,
      hyperswarm: null,
      hyperdht: null,
      hypercore: null,
      corestore: null,
      'pear-runtime': null
    },
    host: { platform: os.platform(), arch: os.arch() }
  }
}

/**
 * Write the trial's one record line, then exit with the outcome's code:
 * 0 ok, 2 timeout, 1 error (SPEC S5 "Parent").
 * @param {object} facts Trial facts from the worker or from parentFacts.
 * @returns {void}
 */
function writeRecord(facts) {
  if (written) return
  written = true
  clearTimeout(watchdog)
  const out = cmd.flags.out || null
  let code = 1
  try {
    const rec = record.build({
      ...facts,
      scenario,
      trial: out ? countLines(out) + 1 : 1,
      commit: env.TTFP_COMMIT || null,
      spawn_ms: number(env.TTFP_SPAWN_MS),
      entry_wall_ms: entryWallMs
    })
    const line = JSON.stringify(rec) + '\n'
    if (out) fs.appendFileSync(out, line)
    else process.stdout.write(line)
    code = rec.outcome === 'ok' ? 0 : rec.outcome.startsWith('timeout') ? 2 : 1
  } catch (err) {
    // No line could be written: say so on stderr and exit 1 through the same
    // close path, since Bare.exit alone waits on the running worker (E-018, E-019).
    console.error(`probe: the record could not be written: ${codeOf(err)}`)
    code = 1
  }
  if (app === null) Bare.exit(code)
  else app.exit(code).finally(() => Bare.exit(code))
}

if (!probing && badBootstrap) {
  console.error('--bootstrap needs host:port entries, comma separated')
  Bare.exit(1)
}

if (probing) {
  if (tuned && !testScenario) writeRecord(parentFacts('TEST_TUNING'))
  if (badBootstrap) writeRecord(parentFacts('BAD_BOOTSTRAP'))
  watchdog = setTimeout(
    () => writeRecord(parentFacts('WATCHDOG')),
    (testScenario && tuning.watchdog_ms) || constants.WATCHDOG_MS
  )
  // A crash would end the process without a record (API gap G-1).
  Bare.on('uncaughtException', (err) => writeRecord(parentFacts(codeOf(err))))
  Bare.on('unhandledRejection', (err) => writeRecord(parentFacts(codeOf(err))))
}

const config =
  role === null
    ? ''
    : JSON.stringify({
        role,
        target: cmd.flags.target || null,
        bootstrap,
        scenario,
        entry: entryNs.toString(),
        updates: updates !== false,
        version: pkg.version,
        t_conn_ms: testScenario ? tuning.t_conn_ms : null,
        t_sync_ms: testScenario ? tuning.t_sync_ms : null
      })

app = new App({
  dir,
  app: isDev ? null : os.execPath(),
  updates,
  version: pkg.version,
  upgrade: pkg.upgrade,
  name: isWindows ? appName + '.exe' : appName,
  config
})

app.on('message', (message) => log(message))
app.on('updating', () => log('[updater] getting new update'))
app.on('updating-delta', (delta) => log('[updater]', delta))
app.on('updated', () => log('[updater] update complete... applying'))
app.on('update-applied', () => log('[updater] applied update, restart to run latest version'))
app.on('error', (err) => {
  console.error('[app:error]', err)
  if (probing) writeRecord(parentFacts(codeOf(err)))
})
app.on('ttfp', (message) => {
  if (message.startsWith('ttfp:record ')) {
    writeRecord(JSON.parse(message.slice('ttfp:record '.length)))
    return
  }
  if (message.startsWith('ttfp:ready ')) {
    const [, key, ...nat] = message.split(' ')
    console.log(`READY ${key} ${nat.join(' ')}`)
  }
})

process.on('SIGHUP', () => app.exit(129))
process.on('SIGINT', () => app.exit(130))
process.on('SIGQUIT', () => app.exit(131))
process.on('SIGTERM', () => app.exit(143))

try {
  await app.ready()
  log('\nCLI ready. Press Ctrl+C to stop.\n')
} catch (err) {
  console.error('[app:error]', err)
  if (probing) writeRecord(parentFacts(codeOf(err)))
  else await app.close().finally(() => Bare.exit(1))
}
