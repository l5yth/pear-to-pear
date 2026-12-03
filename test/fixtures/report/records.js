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

// Data files of the report fixture, by file name, as `data/` would hold them:
// JSONL records built by lib/record.js and meta files (SPEC S6). Kept in a
// module because JSONL has no comment syntax for a licence header.
//
// A-testnet: 20 ok trials, i = 1..20, with ttfp 800 + 10 i, discover
// 700 + 10 i, connect 100, first_block 30 + i, sync 200 + 2 i, bootstrap
// 400 + i, boot 90 + i (ms); then one timeout_conn trial with bootstrap 500 and
// boot 150. C-wan-open: one ok, one timeout_sync, one watchdog error.
// E-rtt-sweep: a meta file without records.

const { build } = require('../../../lib/record')

const NS_PER_MS = 1e6
const SPAWN_MS = 1000
const TS = '2026-12-03T12:00:00.000Z'
const VERSIONS = {
  app: '0.0.0-rc.0',
  bare: 'v1.38.0',
  hyperswarm: '4.17.2',
  hyperdht: '6.35.0',
  hypercore: '11.40.5',
  corestore: '7.16.1',
  'pear-runtime': '1.4.0'
}

/**
 * One JSONL line: a record built from the given facts, with a fixed `ts`.
 *
 * @param {object} facts - Builder input; marks in ms, boot in ms.
 * @param {Record<string, number|null>} facts.marks - Marks in ms since `entry`.
 * @param {number} facts.boot - `entry_wall - spawn` in ms.
 * @returns {string} The record as JSON.
 */
function line({ marks, boot, ...facts }) {
  const record = build({
    commit: 'abc1234',
    conn_index: 0,
    updates: false,
    versions: VERSIONS,
    host: { platform: 'linux', arch: 'x64' },
    spawn_ms: SPAWN_MS,
    entry_wall_ms: SPAWN_MS + boot,
    marks_ns: Object.fromEntries(
      Object.entries(marks).map(([k, v]) => [k, v === null ? null : v * NS_PER_MS])
    ),
    ...facts
  })
  return JSON.stringify({ ...record, ts: TS })
}

/**
 * Contents of a JSONL file.
 *
 * @param {string[]} lines - Records as JSON.
 * @returns {string} One record per line, newline-terminated.
 */
function jsonl(lines) {
  return lines.map((l) => l + '\n').join('')
}

/**
 * Contents of a meta file, formatted as a person writes it.
 *
 * @param {object} meta - Meta fields (SPEC S6).
 * @returns {string} Pretty-printed JSON.
 */
function metaFile(meta) {
  const fields = { scenario: null, date: '2026-12-03', commit: 'abc1234', ...meta }
  return JSON.stringify(fields, null, 2) + '\n'
}

const testnet = Array.from({ length: 20 }, (_, k) => {
  const i = k + 1
  const conn = 850 + 10 * i
  return line({
    scenario: 'A-testnet',
    trial: i,
    outcome: 'ok',
    marks: {
      entry: 0,
      worker: 40,
      swarm: 50,
      join: 50,
      dht: 450 + i,
      seen: conn - 100,
      conn,
      core: conn + 10,
      block: conn + 30 + i,
      sync: conn + 200 + 2 * i
    },
    path: 'local',
    nat: { firewalled: false, randomized: false },
    boot: 90 + i
  })
}).concat(
  line({
    scenario: 'A-testnet',
    trial: 21,
    outcome: 'timeout_conn',
    marks: { entry: 0, worker: 40, swarm: 50, join: 50, dht: 550 },
    nat: { firewalled: false, randomized: false },
    boot: 150
  })
)

const wan = [
  line({
    scenario: 'C-wan-open',
    trial: 1,
    outcome: 'ok',
    marks: {
      entry: 0,
      worker: 40,
      swarm: 50,
      join: 50,
      dht: 1250,
      seen: 1050,
      conn: 1550,
      core: 1560,
      block: 1610,
      sync: 1850
    },
    path: 'punched',
    nat: { firewalled: true, randomized: false },
    boot: 120
  }),
  line({
    scenario: 'C-wan-open',
    trial: 2,
    outcome: 'timeout_sync',
    marks: {
      entry: 0,
      worker: 40,
      swarm: 50,
      join: 50,
      dht: 1350,
      seen: 2050,
      conn: 2550,
      core: 2570,
      block: 2630,
      sync: null
    },
    path: 'unknown',
    nat: { firewalled: true, randomized: false },
    boot: 130
  }),
  line({
    scenario: 'C-wan-open',
    trial: 3,
    outcome: 'error',
    error: 'WATCHDOG',
    marks: { entry: 0 },
    conn_index: null,
    nat: { firewalled: null, randomized: null },
    boot: 140
  })
]

module.exports = {
  'A-testnet.jsonl': jsonl(testnet),
  'A-testnet.meta.json': metaFile({
    scenario: 'A-testnet',
    n_planned: 21,
    probe_uplink: 'loopback',
    seeder_site: 'same host',
    seeder_nat: 'none',
    notes: 'report fixture',
    rerun_reason: null
  }),
  'C-wan-open.jsonl': jsonl(wan),
  'C-wan-open.meta.json': metaFile({
    scenario: 'C-wan-open',
    n_planned: 3,
    probe_uplink: 'residential fibre | DE',
    seeder_site: 'VPS, DE',
    seeder_nat: 'open',
    notes: 'report fixture',
    rerun_reason: null
  }),
  'E-rtt-sweep.meta.json': metaFile({
    scenario: 'E-rtt-sweep',
    n_planned: 30,
    probe_uplink: 'loopback',
    seeder_site: 'same host',
    seeder_nat: 'none',
    notes: 'report fixture: a meta file without records',
    rerun_reason: null
  })
}
